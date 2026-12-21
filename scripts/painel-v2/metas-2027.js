// Metas da Expansão 2027 (21/12/2026, pedido do Maurício): quadro recolhível logo abaixo do
// Placar do mês, só nas páginas unificadas a partir de janeiro/2027. Mostra novos franqueados
// no mês, no trimestre e no ano contra as Metas 1, 2 e 3, com piso de segurança (Meta 1 + 10%),
// e uma tabela por closer. As metas e os ganhos vêm da área restrita (/api/restrito, senha do
// Resumo executivo); nada da carta fica nesta página nem no GitHub. Só busca os dados quando
// alguém abre o quadro, então quem não tem a senha vê apenas o título fechado.
// Mesma regra de franquia do 1-1 e escada: valor >= franquia_min e sem "parceria" no título.
window.SFmetas2027 = function (wrap, D0) {
  if (!wrap || !D0 || !D0.periodo_inicio) return null;
  if (D0.periodo_inicio < '2027-01-01') return null;
  if (!Array.isArray(D0.funis) || D0.funis.length < 2) return null; // só no painel unificado
  const API = '/api/restrito/', PISO = 1.10;
  // Conversões reais ago-dez/2026 por franquia paga e meta dos SDRs (leads -> CC1 realizada).
  const POR_FRANQUIA = {cc1: 288 / 21, fpq: 114 / 21, cc2: 73 / 21}, LEAD_CC1 = 0.30 * 0.65;
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const mesPag = D0.periodo_inicio.slice(0, 7), ano = mesPag.slice(0, 4), nMes = Number(mesPag.slice(5, 7));
  const triPag = Math.ceil(nMes / 3);
  const st = window.__SFmetas || (window.__SFmetas = {aberto: false, ref: 'm3', dados: null, erro: null, carregando: null});
  const nf = (v) => v == null ? '—' : Number(v).toLocaleString('pt-BR', {maximumFractionDigits: 0});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const hoje = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  const emAndamento = hoje >= D0.periodo_inicio && hoje <= D0.periodo_fim;
  const futuro = hoje < D0.periodo_inicio, aberto = emAndamento || futuro; // futuro: prévia de um mês que ainda não começou

  const card = document.createElement('details');
  card.className = 'card mt-card';
  card.id = 'card-metas-2027';
  card.setAttribute('data-pag', 'geral');
  card.innerHTML = '<summary><h2>🎯 Metas da Expansão ' + ano + ' <span class="hint">— novos franqueados no mês, no trimestre e no ano · restrito</span></h2>' +
    '<span class="mt-seta"><span class="mt-seta-abrir">▸ abrir</span><span class="mt-seta-fechar">▾ recolher</span></span></summary><div class="mt-corpo"></div>';
  const corpo = card.querySelector('.mt-corpo');
  if (st.aberto) card.open = true;

  function nomeCloser(D, id) { const c = (D.closers || []).find((x) => x.id === id); return c ? c.nome : 'Outros'; }
  function calcular(J) {
    const D = J.ganhos || {}, R = J.regras || {}, marcas = J.marcas || {}, metas = J.metas || {};
    const min = Number(R.franquia_min) || 10000, desde = R.parceria_desde || '0000';
    const fr = (D.ganhos || []).filter((g) => g.ganho && g.ganho.startsWith(ano) && g.valor >= min && !/parceria/i.test(g.titulo))
      .map((g) => ({mes: g.ganho.slice(0, 7), closer: nomeCloser(D, g.closer_id), valor: Number(g.valor) || 0}));
    const pa = [], vistos = new Set();
    (D.ganhos || []).forEach((g) => {
      if (g.pipeline_id !== D.pipeline_parceiros || g.ganho < desde || g.valor >= min) return;
      const id = 'd' + g.id, m = marcas[id] || {};
      if (m.removido) return;
      vistos.add(id);
      const pelaRegra = /parceria/i.test(g.titulo) || (g.labels || []).includes(135) || g.valor > 0;
      if (m.conta === undefined ? pelaRegra : m.conta !== false) pa.push({closer: m.closer || nomeCloser(D, g.closer_id), mes: m.mes || g.ganho.slice(0, 7), job: m.job === true, job_mes: m.job_mes || null});
    });
    Object.keys(marcas).forEach((id) => {
      const m = marcas[id];
      if (vistos.has(id) || /^d\d+$/.test(id) || m.removido || m.conta === false) return;
      pa.push({closer: m.closer || '—', mes: m.mes || null, job: m.job === true, job_mes: m.job_mes || null});
    });
    const mm = (i) => ano + '-' + String(i).padStart(2, '0');
    const meta = (i, k) => { const v = metas[mm(i)]; return v && v[k] != null ? Number(v[k]) : null; };
    const soma = (de, ate, k) => { let t = 0, tem = false; for (let i = de; i <= ate; i++) { const v = meta(i, k); if (v != null) { t += v; tem = true; } } return tem ? t : null; };
    const real = (de, ate) => fr.filter((f) => f.mes >= mm(de) && f.mes <= mm(ate)).length;
    const bloco = (de, ate) => ({m1: soma(de, ate, 'm1'), m2: soma(de, ate, 'm2'), m3: soma(de, ate, 'm3'), real: real(de, ate)});
    const triIni = (triPag - 1) * 3 + 1;
    return {temMetas: Object.keys(metas).length > 0, fr, pa,
      mes: bloco(nMes, nMes), tri: Object.assign(bloco(triIni, triIni + 2), {mesesRestantes: triIni + 2 - nMes + (aberto ? 1 : 0)}),
      ano: Object.assign(bloco(1, 12), {ateAgora: {m1: soma(1, nMes, 'm1'), m2: soma(1, nMes, 'm2'), m3: soma(1, nMes, 'm3')}}),
      parceirosAno: pa.filter((p) => (p.mes || '').startsWith(ano)).length, jobsAno: pa.filter((p) => p.job && (p.job_mes || '').startsWith(ano)).length};
  }

  function classe(real, alvo, piso) { return alvo == null ? '' : real >= alvo ? 'ok' : piso != null && real >= piso ? 'warn' : 'bad'; }
  function quadro(rot, b, extra) {
    const alvo = b[st.ref], piso = b.m1 == null ? null : Math.ceil(b.m1 * PISO), top = Math.max(b.m3 || 0, b.m2 || 0, b.m1 || 0, b.real, 1);
    const c = classe(b.real, alvo, piso);
    const tag = alvo == null ? '' : futuro && !b.real ? '<span class="mt-tag" style="color:var(--text-dim);background:var(--card)">ainda não começou</span>' : b.real >= alvo ? '<span class="mt-tag mt-ok">meta batida</span>' : piso != null && b.real >= piso ? '<span class="mt-tag mt-warn">acima do piso</span>' : '<span class="mt-tag mt-bad">abaixo do piso</span>';
    const pos = (v) => Math.min(99.5, v / top * 100).toFixed(1) + '%';
    const cor = {ok: 'var(--green)', warn: 'var(--orange)', bad: 'var(--red)', '': 'var(--accent)'}[c];
    const mk = (v, n, cls) => v == null ? '' : '<div class="mt-mk ' + (cls || '') + '" style="left:' + pos(v) + '"><span>' + n + ' ' + nf(v) + '</span></div>';
    return '<div class="mt-item"><div class="mt-lbl">' + esc(rot) + '</div><div class="mt-val" style="color:' + cor + '">' + nf(b.real) + ' <small>de ' + nf(alvo) + '</small>' + tag + '</div>' +
      '<div class="mt-bar"><div class="mt-fill" style="width:' + pos(b.real) + ';background:' + cor + '"></div>' + mk(b.m1, 'M1') + mk(piso, 'piso', 'mt-piso') + mk(b.m2, 'M2') + mk(b.m3, 'M3') + '</div>' +
      '<div class="mt-s">' + extra + '</div></div>';
  }
  function desenhar() {
    if (st.erro) { corpo.innerHTML = '<p class="mt-msg">' + esc(st.erro) + '</p>'; return; }
    if (!st.dados) { corpo.innerHTML = '<p class="mt-msg">Carregando… (pede a senha do Resumo executivo)</p>'; return; }
    const C = calcular(st.dados), ref = st.ref, nomeRef = 'Meta ' + ref.slice(1);
    if (!C.temMetas) { corpo.innerHTML = '<p class="mt-msg">Faltam as metas. Cadastre em <a href="metas.html" style="color:var(--accent)">metas.html</a> (área restrita).</p>'; return; }
    const tot = (D0.ritmo && D0.ritmo.dias_uteis_total) || 0, pas = (D0.ritmo && D0.ritmo.dias_uteis_passados) || 0;
    const resta = Math.max(1, tot - pas + 1);
    const fMes = Math.max(0, (C.mes[ref] || 0) - C.mes.real), fTri = Math.max(0, (C.tri[ref] || 0) - C.tri.real);
    const pisoTri = C.tri.m1 == null ? null : Math.ceil(C.tri.m1 * PISO);
    const extraMes = aberto && tot ? (futuro ? 'Mês ainda não começou · ' + tot + ' dias úteis' : 'Dia ' + pas + ' de ' + tot + ' dias úteis') + ' · faltam <b>' + nf(fMes) + '</b> (<b>' + nf(Math.ceil(fMes / resta)) + ' por dia útil</b>) para a ' + nomeRef
      : 'Mês fechado · diferença para a ' + nomeRef + ': <b>' + nf(C.mes.real - (C.mes[ref] || 0)) + '</b>';
    const extraTri = 'Faltam <b>' + nf(pisoTri == null ? null : Math.max(0, pisoTri - C.tri.real)) + '</b> para o piso e <b>' + nf(fTri) + '</b> para a ' + nomeRef +
      (C.tri.mesesRestantes > 0 ? ' · ritmo necessário: <b>' + nf(Math.ceil(fTri / C.tri.mesesRestantes)) + ' por mês</b>' : '');
    const at = C.ano.ateAgora;
    const extraAno = nomeRef + ' até ' + MESES[nMes - 1].toLowerCase() + ': <b>' + nf(at[ref]) + '</b> (' + (C.ano.real - (at[ref] || 0) >= 0 ? '+' : '') + nf(C.ano.real - (at[ref] || 0)) + ')' +
      ' · parceiros fechados: <b>' + nf(C.parceirosAno) + '</b> · 1º job: <b>' + nf(C.jobsAno) + '</b>';
    const nomes = [...new Set([...((st.dados.ganhos && st.dados.ganhos.closers) || []).map((c) => c.nome), ...C.fr.map((f) => f.closer)])];
    const triIni = ano + '-' + String((triPag - 1) * 3 + 1).padStart(2, '0'), triFim = ano + '-' + String(triPag * 3).padStart(2, '0');
    const linhas = nomes.map((n) => {
      const f = C.fr.filter((x) => x.closer === n), p = C.pa.filter((x) => x.closer === n && (x.mes || '').startsWith(ano));
      return {n, mes: f.filter((x) => x.mes === mesPag).length, tri: f.filter((x) => x.mes >= triIni && x.mes <= triFim).length, ano: f.length,
        parc: p.length, jobs: p.filter((x) => x.job).length, venda: f.reduce((t, x) => t + x.valor, 0)};
    }).filter((r) => r.ano || r.parc).sort((a, b) => b.ano - a.ano || b.mes - a.mes);
    // Ritmo por indicador para a meta escolhida: de trás para frente, pelas conversões reais
    // de ago a dez/2026 (288 CC1 -> 114 FPQ -> 73 CC2 -> 21 franquias pagas) e pela meta dos SDRs
    // (30% dos leads agendados x 65% realizados). Realizado = todos os funis da Fiscal no mês.
    const cg = ((D0.funis || [])[0] || {}).dados ? (D0.funis[0].dados.consolidado_geral || {}) : (D0.consolidado_geral || {});
    const alvoMes = C.mes[ref];
    const fracao = futuro ? 0 : emAndamento && tot ? Math.min(1, pas / tot) : 1;
    const ind = [
      ['Leads (negócios no funil)', POR_FRANQUIA.cc1 / LEAD_CC1, cg.leads_total_funil != null ? cg.leads_total_funil : cg.leads],
      ['CC1 realizada', POR_FRANQUIA.cc1, cg.cc1_realizada],
      ['FPQ recebida', POR_FRANQUIA.fpq, cg.fpq_realizada],
      ['CC2 realizada', POR_FRANQUIA.cc2, cg.cc2_realizada],
      ['Franquias pagas', 1, C.mes.real],
    ].map(([n, k, real]) => {
      const meta = alvoMes == null ? null : Math.ceil(alvoMes * k), ideal = meta == null ? null : Math.round(meta * fracao);
      const r = Number(real) || 0, dif = ideal == null ? null : r - ideal;
      const dia = meta == null || !aberto ? null : Math.ceil(Math.max(0, meta - r) / resta);
      const c = dif == null ? '' : dif >= 0 ? 'var(--green)' : r >= ideal * 0.8 ? 'var(--orange)' : 'var(--red)';
      return '<tr><td>' + esc(n) + '</td><td>' + nf(meta) + '</td><td>' + nf(ideal) + '</td><td style="color:' + c + ';font-weight:700">' + nf(r) + '</td><td style="color:' + c + '">' + (dif == null ? '—' : (dif >= 0 ? '+' : '') + nf(dif)) + '</td><td>' + (dia == null ? '—' : nf(dia)) + '</td></tr>';
    }).join('');
    const ritmo = '<h3 class="mt-h3">Ritmo por indicador para a ' + nomeRef + '</h3>' +
      '<table class="mt-tb"><thead><tr><th>Indicador (todos os funis da Fiscal)</th><th>Meta do mês</th><th>Ideal até hoje</th><th>Realizado</th><th>Diferença</th><th>Por dia útil até o fim</th></tr></thead><tbody>' + ind + '</tbody></table>' +
      '<p class="mt-nota">Metas dos indicadores calculadas de trás para frente: cada franquia paga precisou, de ago a dez/2026, de ~14 CC1, ~5 FPQ e ~3,5 CC2. Leads supõem os SDRs na meta (30% agendados e 65% realizados).</p>';
    corpo.innerHTML = '<div class="mt-ctl">Meta de referência <select class="mt-ref"><option value="m1">Meta 1</option><option value="m2">Meta 2</option><option value="m3">Meta 3</option></select>' +
      '<span>· piso de segurança = Meta 1 + 10% · mês inteiro, não muda com o período do topo · reposição de saídas não entra</span></div>' +
      '<div class="mt-grid">' + quadro(MESES[nMes - 1] + ' · mês', C.mes, extraMes) + quadro(triPag + 'º trimestre', C.tri, extraTri) + quadro('Ano ' + ano, C.ano, extraAno) + '</div>' +
      ritmo + '<table class="mt-tb"><thead><tr><th>Closer</th><th>No mês</th><th>No trimestre</th><th>No ano</th><th>Parceiros no ano</th><th>1º job</th><th>Venda no ano</th></tr></thead><tbody>' +
      (linhas.length ? linhas.map((r) => '<tr><td>' + esc(r.n) + '</td><td>' + nf(r.mes) + '</td><td>' + nf(r.tri) + '</td><td>' + nf(r.ano) + '</td><td>' + nf(r.parc) + '</td><td>' + nf(r.jobs) + '</td><td>R$ ' + nf(r.venda) + '</td></tr>').join('')
        : '<tr><td colspan="7" style="color:var(--text-dim)">Nenhum ganho em ' + ano + ' ainda.</td></tr>') + '</tbody></table>';
    const s = corpo.querySelector('.mt-ref');
    s.value = ref;
    s.addEventListener('change', () => { st.ref = s.value; desenhar(); });
  }
  async function carregar() {
    if (st.dados || st.erro) return desenhar();
    desenhar();
    if (!st.carregando) st.carregando = (async () => {
      try {
        const [r1, r2] = await Promise.all([fetch(API + 'dados', {cache: 'no-store'}), fetch(API + 'metas', {cache: 'no-store'})]);
        if (r1.status === 401 || r2.status === 401) { st.erro = 'Quadro restrito: abre com a senha do Resumo executivo.'; return; }
        const j1 = await r1.json(), j2 = await r2.json();
        if (!r1.ok) { st.erro = j1.erro || 'Não foi possível carregar os dados.'; return; }
        st.dados = Object.assign({}, j1, {metas: (r2.ok && j2.metas) || {}});
      } catch (e) { st.erro = 'Não foi possível carregar os dados.'; }
    })();
    await st.carregando;
    desenhar();
  }
  card.addEventListener('toggle', () => { st.aberto = card.open; if (card.open) carregar(); });
  if (card.open) carregar();
  return card;
};
