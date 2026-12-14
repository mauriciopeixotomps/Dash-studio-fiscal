// Recorta a foto do painel de vendas (D) para um período [ini, fim] dentro do mês.
// Usa só o que a foto traz dia a dia: diários por closer e agendador, ganhos,
// FPQs, perdidos, campanhas, mapa de calor e ritmo diário.
window.SFfiltrar = function (D0, ini, fim) {
  const D = JSON.parse(JSON.stringify(D0));
  const mi = D.periodo_inicio, mf = D.periodo_fim;
  if (ini < mi) ini = mi;
  if (fim > mf) fim = mf;
  const em = (s) => { if (!s) return false; const d = String(s).slice(0, 10); return d >= ini && d <= fim; };
  const soma = (o) => Object.keys(o || {}).reduce((t, k) => t + (em(k) ? (Number(o[k]) || 0) : 0), 0);
  const corta = (o) => { const r = {}; Object.keys(o || {}).forEach((k) => { if (em(k)) r[k] = o[k]; }); return r; };
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : null;
  const FOTO = new Set(['contrato_enviado']);
  const KEYS = ['cc1_realizada', 'cc1_futura', 'fpq_realizada', 'cc2_realizada', 'cc2_futura', 'cc3_realizada', 'cc3_futura', 'contrato_enviado', 'leads', 'contratos', 'contratos_franquia', 'contratos_partner', 'no_show'];
  function closer(c) {
    const dia = {};
    Object.keys(c.diario || {}).forEach((k) => { dia[k] = corta(c.diario[k]); });
    Object.keys(c.diario || {}).forEach((k) => { if (k in c && typeof c[k] === 'number' && !FOTO.has(k)) c[k] = soma(c.diario[k]); });
    c.diario = dia;
    c.conversao = {cc1_para_fpq: pct(c.fpq_realizada, c.cc1_realizada), fpq_para_cc2: pct(c.cc2_realizada, c.fpq_realizada), cc2_para_cc3: pct(c.cc3_realizada, c.cc2_realizada)};
    if ('pct_no_show' in c) c.pct_no_show = pct(c.no_show, c.cc1_realizada + c.no_show);
    return c;
  }
  function consol(base, lista) {
    const o = Object.assign({}, base);
    KEYS.forEach((k) => { if (k in o && !FOTO.has(k)) o[k] = lista.reduce((t, c) => t + (Number(c[k]) || 0), 0); });
    o.conversao = {cc1_para_fpq: pct(o.fpq_realizada, o.cc1_realizada), fpq_para_cc2: pct(o.cc2_realizada, o.fpq_realizada), cc2_para_cc3: pct(o.cc3_realizada, o.cc2_realizada)};
    if ('pct_no_show' in o) o.pct_no_show = pct(o.no_show, o.cc1_realizada + o.no_show);
    return o;
  }
  function ranking(det, col) {
    const leads = (det.detalhe_leads || []), cc1 = (det.detalhe_cc1 || []);
    const lc = {}, cc = {};
    leads.forEach((x) => { const v = x[col]; if (v) lc[v] = (lc[v] || 0) + 1; });
    cc1.forEach((x) => { const v = x[col]; if (v) cc[v] = (cc[v] || 0) + 1; });
    const itens = [...new Set([...Object.keys(lc), ...Object.keys(cc)])].map((nome) => {
      const l = lc[nome] || 0, c = cc[nome] || 0;
      return {nome, leads: l, cc1: c, conversao: l ? Math.round(1000 * c / l) / 10 : null};
    });
    const melhores = itens.filter((i) => i.cc1 > 0).sort((a, b) => (b.cc1 - a.cc1) || ((b.conversao || 0) - (a.conversao || 0))).slice(0, 5);
    let piores = itens.filter((i) => i.leads >= 3);
    if (!piores.length) piores = itens.filter((i) => i.leads >= 1);
    piores = piores.sort((a, b) => ((a.conversao ?? 999) - (b.conversao ?? 999)) || (a.cc1 - b.cc1)).slice(0, 5);
    return {melhores, piores};
  }
  function diaAnterior(iso) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
  let leadsTodos = 0;
  D.funis.forEach((f) => {
    const d = f.dados;
    d.closers = (d.closers || []).map(closer);
    if (d.closers_geral) d.closers_geral = d.closers_geral.map(closer);
    // ritmo diário: corta os dias e refaz o ideal só para o período
    const antes = diaAnterior(ini);
    Object.keys(d.pace || {}).forEach((k) => {
      const p = d.pace[k];
      p.daily = corta(p.daily);
      if (p.meta && p.ideal_cumulative) {
        const base = p.ideal_cumulative[antes] || 0, ic = {};
        Object.keys(p.ideal_cumulative).forEach((dd) => { if (em(dd)) ic[dd] = Math.round(10 * (p.ideal_cumulative[dd] - base)) / 10; });
        p.ideal_cumulative = ic;
        p.meta = Math.round(10 * (p.ideal_cumulative[fim] ?? 0)) / 10;
      }
    });
    if (d.pace && d.pace.leads && 'meta_leads' in d && d.meta_leads !== null) d.meta_leads = d.pace.leads.meta;
    if (d.pace && d.pace.contratos && 'meta_contratos' in d && d.meta_contratos !== null) d.meta_contratos = d.pace.contratos.meta;
    const leadsPace = d.pace && d.pace.leads ? soma(d.pace.leads.daily) : 0;
    leadsTodos += leadsPace;
    if (d.consolidado) {
      const c = consol(d.consolidado, d.closers);
      if ('leads' in c && d.pace && d.pace.leads) c.leads = leadsPace;
      if ('leads_atribuidos_closers' in c) c.leads_atribuidos_closers = d.closers.reduce((t, x) => t + (x.leads || 0), 0);
      if ('leads_funil' in c) c.leads_funil = (d.ranking.detalhe_leads || []).filter((x) => em(x.data)).length;
      delete c.leads_qualificados; delete c.cc1_agendado; // só existem para o mês inteiro
      d.consolidado = c;
    }
    if (d.consolidado_geral && d.closers_geral) d.consolidado_geral = consol(d.consolidado_geral, d.closers_geral);
    d.ganhos = (d.ganhos || []).filter((g) => em(g.won_time));
    d.fpqs_recebidas = (d.fpqs_recebidas || []).filter((r) => em(r.data));
    if (d.fpqs_recebidas_geral) d.fpqs_recebidas_geral = d.fpqs_recebidas_geral.filter((r) => em(r.data));
    // perdidos
    const lista = ((d.perdidos && d.perdidos.detalhe) || []).filter((x) => em(x.data));
    const mQ = {}, mE = {};
    lista.forEach((x) => { const k = x.motivo || 'Não informado'; if (x.pela_qualificadora) mQ[k] = (mQ[k] || 0) + 1; else mE[k] = (mE[k] || 0) + 1; });
    const motivos = [...new Set(lista.map((x) => x.motivo || 'Não informado'))];
    const q = lista.filter((x) => x.pela_qualificadora).length;
    d.perdidos = {total: lista.length, pela_qualificadora: q, apos_repasse: lista.length - q, detalhe: lista,
      por_motivo: motivos.map((m) => ({motivo: m, total: (mQ[m] || 0) + (mE[m] || 0), qualificadora: mQ[m] || 0, expansao: mE[m] || 0})).sort((a, b) => b.total - a.total)};
    // campanhas e criativos
    const r = d.ranking || {};
    r.detalhe_leads = (r.detalhe_leads || []).filter((x) => em(x.data));
    r.detalhe_cc1 = (r.detalhe_cc1 || []).filter((x) => em(x.data));
    r.campanhas = ranking(r, 'utm_campanha');
    r.criativos = ranking(r, 'utm_criativo');
    // mapa de calor
    if (d.heatmap_cc1) {
      const h = d.heatmap_cc1;
      h.detalhe = (h.detalhe || []).filter((x) => em(x.data));
      const m = h.dias.map(() => h.horas.map(() => 0));
      h.detalhe.forEach((x) => {
        const wd = (new Date(x.data + 'T12:00:00Z').getUTCDay() + 6) % 7, hi = h.horas.indexOf(x.hora);
        if (wd <= 4 && hi >= 0) m[wd][hi]++;
      });
      h.matriz = m;
    }
    // time de agendamento
    if (d.agendadores) d.agendadores = d.agendadores.map((a) => {
      const di = {}; Object.keys(a.diario || {}).forEach((k) => { di[k] = corta(a.diario[k]); });
      const s = (k) => soma((a.diario || {})[k]);
      const leads = s('leads_recebidos'), ag = s('agendamentos'), real = s('realizadas'), fut = s('a_acontecer'), ns = s('no_show');
      return Object.assign({}, a, {leads_recebidos: leads, agendamentos: ag, realizadas: real, a_acontecer: fut, no_show: ns,
        pct_agendamento: pct(ag, leads), pct_realizada: pct(real, ag), pct_no_show: pct(ns, ag), faltam_agendamentos: 0, faltam_realizadas: 0, diario: di});
    });
    // placar: realizado do período (no Inbound, todos os funis)
    const fonte = d.closers_geral && d.closers_geral.length ? d.closers_geral : d.closers;
    const sm = (k) => fonte.reduce((t, c) => t + soma(((c.diario || {})[k]) ? Object.fromEntries(Object.entries(c.diario[k])) : {}), 0);
    if (d.scoreboard) Object.assign(d.scoreboard, {
      contratos_fechados: sm('contratos'), contratos_fechados_franquia: sm('contratos_franquia'), contratos_fechados_partner: sm('contratos_partner'),
      venda_realizada_total: sm('venda'), caixa_realizado_total: sm('caixa')});
    d.periodo_inicio = ini; d.periodo_fim = fim;
    d._faixa = true;
  });
  D.funis.forEach((f) => { if (f.dados.consolidado_geral && 'leads_total_funil' in f.dados.consolidado_geral) f.dados.consolidado_geral.leads_total_funil = leadsTodos; });
  D.periodo_inicio = ini; D.periodo_fim = fim; D._faixa = true;
  return D;
};
