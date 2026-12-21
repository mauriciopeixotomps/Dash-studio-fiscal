// Ritmo da meta dos SDRs (16/12/2026, pedido do Maurício): um quadro por SDR no topo
// da visão geral, refeito a cada atualização do robô, com quanto falta por dia útil
// e se ele está à frente ou atrás do ritmo da meta do mês.
// Meta (Circular 002, config.py): agendar 30% dos leads recebidos e realizar 65% dos
// agendamentos. Como os leads chegam ao longo do mês, a meta do mês usa os leads
// projetados: leads até hoje / dias úteis passados x dias úteis do mês.
// "Ritmo de hoje" = 30% dos leads recebidos até agora (o mesmo "Faltam" da tabela).
window.SFritmoSDR = function (wrap, D0) {
  if (!wrap || !D0 || !D0.ritmo) return null;
  const f = (D0.funis || []).find((x) => x.dados && Array.isArray(x.dados.agendadores) && x.dados.agendadores.length);
  if (!f) return null;
  const gerado = String(D0.gerado_em || '');
  // Só no mês em andamento: em mês fechado não há "por dia" a fazer.
  const hoje = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  if (!gerado || hoje > D0.periodo_fim) return null;
  const futuro = hoje < D0.periodo_inicio; // prévia de um mês que ainda não começou: mostra o dia 1
  const meta = f.dados.agendadores_meta || {};
  const pAg = (meta.meta_agendamento_pct || 30) / 100, pRe = (meta.meta_realizada_pct || 65) / 100;
  const tot = D0.ritmo.dias_uteis_total || 0, pas = futuro ? 1 : (D0.ritmo.dias_uteis_passados || 0);
  if (!tot || !pas) return null;
  // Dias úteis que ainda dá para trabalhar, contando hoje (o dia de hoje está em "passados").
  const resta = Math.max(1, tot - pas + 1);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const plural = (n, s, p) => n + ' ' + (n === 1 ? s : p);

  function conta(feito, metaMes, esperado) {
    const falta = Math.max(0, metaMes - feito);
    const dif = Math.round(feito - esperado);
    return {feito, meta: metaMes, esperado, falta, porDia: Math.ceil(falta / resta), dif};
  }
  function chip(dif, nome) {
    if (dif >= 0) return '<span class="rs-chip rs-ok">' + (dif > 0 ? plural(dif, nome + ' à frente', nome + 's à frente') : 'No ritmo') + '</span>';
    return '<span class="rs-chip rs-atras">' + plural(-dif, nome, nome + 's') + ' atrás do ritmo</span>';
  }
  function barra(c) {
    const max = Math.max(c.meta, c.feito, 1);
    const w = Math.min(100, 100 * c.feito / max), m = Math.min(100, 100 * c.esperado / max);
    const cor = c.feito >= c.esperado ? 'var(--green)' : 'var(--orange)';
    return '<div class="rs-barra"><div class="rs-feito" style="width:' + w.toFixed(1) + '%;background:' + cor + '"></div>' +
      '<div class="rs-marca" style="left:' + m.toFixed(1) + '%" title="Onde deveria estar hoje"></div></div>';
  }

  const blocos = f.dados.agendadores.map((a) => {
    const leads = a.leads_recebidos || 0;
    const proj = leads / pas * tot;
    const metaAg = Math.round(pAg * proj), metaRe = Math.round(pRe * metaAg);
    const ag = conta(a.agendamentos || 0, metaAg, pAg * leads);
    const re = conta(a.realizadas || 0, metaRe, pRe * pAg * leads);
    const fim = ag.falta === 0
      ? '<div class="rs-grande rs-verde">Meta de agendamentos batida</div>'
      : '<div class="rs-grande">' + ag.porDia + '<span> agendamentos por dia</span></div>' +
        '<div class="rs-sub">para bater a meta do mês: faltam ' + ag.falta + ' em ' + plural(resta, 'dia útil', 'dias úteis') + ', contando hoje</div>';
    return '<div class="rs-sdr">' +
      '<div class="rs-topo"><b>' + esc(a.nome) + '</b>' + chip(ag.dif, 'agendamento') + '</div>' +
      fim +
      barra(ag) +
      '<div class="rs-legenda">' + ag.feito + ' de ' + ag.meta + ' agendamentos · a marca é onde deveria estar hoje (' + Math.round(ag.esperado) + ')</div>' +
      '<div class="rs-linha2"><span>Realizadas: ' + re.feito + ' de ' + re.meta + '</span>' +
        (re.falta ? '<span>' + re.porDia + ' por dia</span>' : '<span class="rs-verde">batida</span>') + chip(re.dif, 'realizada') + '</div>' +
      '</div>';
  });

  const hora = gerado.length >= 16 ? gerado.slice(8, 10) + '/' + gerado.slice(5, 7) + ' às ' + gerado.slice(11, 16) : '';
  const card = document.createElement('div');
  card.className = 'card';
  card.id = 'card-ritmo-sdr';
  card.innerHTML = '<h2>Ritmo da meta dos SDRs <span class="hint">— meta: agendar ' + Math.round(pAg * 100) + '% dos leads do mês e realizar ' +
    Math.round(pRe * 100) + '% dos agendamentos. Dia ' + pas + ' de ' + tot + ' dias úteis.</span></h2>' +
    (hora ? '<div class="rs-atual">Atualizado em ' + hora + '</div>' : '') +
    '<div class="rs-grade">' + blocos.join('') + '</div>' +
    '<details class="rs-como"><summary>Como a conta é feita</summary><p>A meta do mês usa os leads projetados: leads recebidos até agora, divididos pelos dias úteis já passados, vezes os dias úteis do mês. ' +
    'A marca na barra é onde o SDR deveria estar hoje (' + Math.round(pAg * 100) + '% dos leads que ele já recebeu). "Por dia" divide o que falta pelos dias úteis que sobram, contando hoje.</p></details>';
  return card;
};
