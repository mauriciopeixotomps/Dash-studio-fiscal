// Painel v2 (14/12/2026): menu "Ver" para abrir uma parte de cada vez, período no
// topo (hoje, ontem, esta semana, semana passada ou datas) que recorta a página
// inteira, tabela dos SDRs na visão geral, títulos do relatório sem "(c/ valor)"
// e "(grátis)", e exportar só o que está na tela.
(function () {
  const wrap = document.querySelector('.wrap');
  if (!wrap || typeof window.sfRender !== 'function' || !window.SF_D0) return;
  const SHELL = wrap.innerHTML;
  // Meses até outubro/2026 guardavam um funil por página, sem a lista "funis":
  // monta essa lista para desenharem no layout atual.
  if (window.SF_D0 && !Array.isArray(window.SF_D0.funis)) {
    const v = window.SF_D0, t = v.pagina_titulo || '';
    const suf = /outbound/i.test(t) ? 'outbound' : /rebarba/i.test(t) ? 'rebarba' : 'inbound';
    const cor = {inbound: '#a855f7', outbound: '#f97316', rebarba: '#22c55e'}[suf];
    window.SF_D0 = Object.assign({}, v, {funis: [{sufixo: suf, cor, titulo: suf.toUpperCase(), badge: '', dados: v}]});
  }
  const D0 = window.SF_D0;

  // ---------- Ver ----------
  const selPag = document.querySelector('#sel-pag');
  const cap = (s) => String(s || '').charAt(0) + String(s || '').slice(1).toLowerCase();
  const partes = [['geral', 'Visão geral']].concat((D0.funis || []).map((f) => [f.sufixo, cap(f.titulo)])).concat([['tudo', 'Tudo na mesma página']]);
  if (selPag) selPag.replaceChildren(...partes.map(([v, l]) => new Option(l, v)));
  let atual = (D0.funis || []).length > 1 ? 'geral' : 'tudo';
  if ((D0.funis || []).length <= 1 && selPag) { // página de um funil só: não há partes para escolher
    selPag.hidden = true;
    const lb = document.querySelector('label[for="sel-pag"]'); if (lb) lb.hidden = true;
  }
  function aplicarPag() {
    wrap.querySelectorAll('[data-pag]').forEach((el) => { el.hidden = atual !== 'tudo' && !el.getAttribute('data-pag').split(' ').includes(atual); });
    if (selPag) selPag.value = atual;
  }
  if (selPag) selPag.addEventListener('change', () => { atual = selPag.value; aplicarPag(); window.scrollTo(0, 0); });

  // ---------- Período ----------
  const dt = (s) => new Date(s + 'T12:00:00Z');
  const iso = (d) => d.toISOString().slice(0, 10);
  const add = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const hoje = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  const ddmm = (s) => s.slice(8, 10) + '/' + s.slice(5, 7);
  const valida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  function faixaDe(v) {
    const h = hoje(), seg = add(h, -((dt(h).getUTCDay() + 6) % 7));
    if (v === 'hoje') return {ini: h, fim: h, nome: 'Hoje'};
    if (v === 'ontem') { const o = add(h, -1); return {ini: o, fim: o, nome: 'Ontem'}; }
    if (v === 'esta') return {ini: seg, fim: h, nome: 'Esta semana'};
    if (v === 'passada') return {ini: add(seg, -7), fim: add(seg, -1), nome: 'Semana passada'};
    return null;
  }
  const rotulo = (f) => { const r = f.ini === f.fim ? ddmm(f.ini) : ddmm(f.ini) + ' a ' + ddmm(f.fim); return f.nome ? f.nome + ' (' + r + ')' : r; };
  const sel = document.querySelector('#sel-faixa'), box = document.querySelector('#faixa-datas');
  const ei = document.querySelector('#faixa-ini'), ef = document.querySelector('#faixa-fim'), ok = document.querySelector('#faixa-ok');
  const aviso = document.querySelector('#faixa-aviso');
  // Mês fechado: hoje e semanas recentes ficam fora dele, então só sobram mês inteiro e datas.
  if (sel) ['hoje', 'ontem', 'esta', 'passada'].forEach((v) => {
    const f = faixaDe(v), o = sel.querySelector('option[value="' + v + '"]');
    if (o && (f.fim < D0.periodo_inicio || f.ini > D0.periodo_fim)) o.remove();
  });
  if (ei) { ei.min = D0.periodo_inicio; ei.max = D0.periodo_fim; }
  if (ef) { ef.min = D0.periodo_inicio; ef.max = D0.periodo_fim; }
  function datasDigitadas() {
    const a = ei.value, b = ef.value;
    const bom = valida(a) && valida(b) && a <= b;
    ei.className = bom || !a ? '' : 'sf-ruim'; ef.className = bom || !b ? '' : 'sf-ruim';
    return bom ? {ini: a, fim: b, nome: ''} : null;
  }
  function aplicarFaixa(f) {
    window.SF_FAIXA = f ? {ini: f.ini, fim: f.fim, rotulo: rotulo(f)} : null;
    render();
  }
  if (sel) sel.addEventListener('change', () => {
    const v = sel.value;
    if (box) box.hidden = v !== 'pers';
    if (v === 'pers') {
      if (!ei.value && !ef.value) { const f = faixaDe('passada'); ei.value = f.ini < D0.periodo_inicio ? D0.periodo_inicio : f.ini; ef.value = f.fim < D0.periodo_inicio ? D0.periodo_inicio : f.fim; }
      const f = datasDigitadas(); if (f) aplicarFaixa(f);
      return;
    }
    aplicarFaixa(v === 'mes' ? null : faixaDe(v));
  });
  if (ok) ok.addEventListener('click', () => { const f = datasDigitadas(); if (f) aplicarFaixa(f); else (ei.value ? ef : ei).focus(); });
  [ei, ef].forEach((x) => x && x.addEventListener('change', datasDigitadas));

  // ---------- Desenho ----------
  function limparRotulos(D) {
    (D.funis || []).forEach((f) => ['relatorio_metrics', 'relatorio_metrics_geral'].forEach((k) => {
      if (Array.isArray(f.dados && f.dados[k])) f.dados[k].forEach((m) => { if (typeof m[1] === 'string') m[1] = m[1].replace(/\s*\((c\/ valor|grátis)\)/, ''); });
    }));
    ['relatorio_metrics', 'relatorio_metrics_geral'].forEach((k) => {
      if (Array.isArray(D[k])) D[k].forEach((m) => { if (typeof m[1] === 'string') m[1] = m[1].replace(/\s*\((c\/ valor|grátis)\)/, ''); });
    });
  }
  function copiaParaGeral(orig, novoId) {
    const c = orig.cloneNode(true);
    c.id = novoId;
    c.removeAttribute('data-pag');
    c.querySelectorAll('[id]').forEach((x) => { x.id = x.id.replace(/-inbound$/, '-geral'); });
    const h2 = c.querySelector('h2');
    if (h2 && h2.firstChild && h2.firstChild.nodeType === 3) h2.firstChild.textContent = h2.firstChild.textContent.replace(/\s*$/, '') + ' (Inbound) ';
    return c;
  }
  const graficosGeral = [];
  function redesenharGraficos(box) {
    if (!window.Chart) return;
    box.querySelectorAll('canvas').forEach((cv) => {
      const orig = document.getElementById(cv.id.replace(/-geral$/, '-inbound'));
      const ch = orig && window.Chart.getChart(orig);
      if (!ch) return;
      const novo = document.createElement('canvas');
      novo.id = cv.id;
      cv.replaceWith(novo);
      try {
        graficosGeral.push(new window.Chart(novo, { type: ch.config.type, data: ch.config.data, options: ch.config.options, plugins: ch.config.plugins }));
      } catch (e) { console.error(e); }
    });
  }
  function render() {
    const F = window.SF_FAIXA;
    let D = JSON.parse(JSON.stringify(D0));
    limparRotulos(D);
    const fora = !!F && (F.fim < D.periodo_inicio || F.ini > D.periodo_fim);
    if (F && !fora && window.SFfiltrar) { try { D = window.SFfiltrar(D, F.ini, F.fim); } catch (e) { console.error(e); } }
    graficosGeral.splice(0).forEach((g) => { try { g.destroy(); } catch (e) {} });
    wrap.innerHTML = SHELL;
    try { window.sfRender(D); } catch (e) { console.error(e); }
    const geral = wrap.querySelector('#geral-container'), funis = wrap.querySelector('#funis-container');
    if (fora) {
      const msg = '<div class="card" data-pag="' + partes.map((p) => p[0]).join(' ') + '"><h2>Período fora deste mês</h2><p style="color:var(--text-dim)">Esta página mostra ' + D.mes_label + '. Para outros meses, use o Histórico ou o Período personalizado no topo.</p></div>';
      if (geral) geral.innerHTML = msg;
      if (funis) funis.innerHTML = '';
    }
    if (F && !fora) wrap.querySelectorAll('.dia-badge').forEach((x) => { x.textContent = '— ' + F.rotulo; });
    if (geral) geral.setAttribute('data-pag', 'geral');
    const secs = wrap.querySelectorAll('#funis-container > section');
    if (!fora) (D.funis || []).forEach((f, i) => { if (secs[i]) secs[i].setAttribute('data-pag', f.sufixo); });
    // Time de agendamento (SDRs) também na visão geral, logo abaixo do Placar
    const agIn = wrap.querySelector('#card-agendadores-inbound'), plG = wrap.querySelector('#card-placar-geral');
    if (!fora && agIn && plG) {
      const ag = agIn.cloneNode(true);
      ag.id = 'card-agendadores-geral';
      ag.querySelectorAll('[id]').forEach((x) => { x.id = x.id.replace(/-inbound$/, '-geral'); });
      const h2 = ag.querySelector('h2');
      if (h2 && h2.firstChild && h2.firstChild.nodeType === 3) h2.firstChild.textContent = 'Time de agendamento (SDRs) ';
      plG.after(ag);
    }
    // Ritmo da meta dos SDRs (mês inteiro, não muda com o período escolhido), logo abaixo do Placar
    if (!fora && plG && window.SFritmoSDR) {
      try { const rs = window.SFritmoSDR(wrap, D0); if (rs) plG.after(rs); } catch (e) { console.error(e); }
    }
    // Metas da Expansão 2027 (mês, trimestre e ano), fechado por padrão, logo abaixo do Placar.
    // Só aparece de jan/2027 em diante; os números só abrem com a senha do Resumo executivo.
    if (!fora && plG && window.SFmetas2027) {
      try { const mt = window.SFmetas2027(wrap, D0); if (mt) plG.after(mt); } catch (e) { console.error(e); }
    }
    // Ritmo por indicador e Mapa de calor do Inbound também na visão geral (16/12/2026):
    // cópia dos quadros do funil Inbound, com os gráficos redesenhados na cópia.
    if (!fora && plG) {
      const ondeRitmo = wrap.querySelector('#card-agendadores-geral') || plG;
      const ritIn = wrap.querySelector('#card-ritmo-inbound');
      if (ritIn) {
        const rc = copiaParaGeral(ritIn, 'card-ritmo-geral');
        ondeRitmo.after(rc);
        redesenharGraficos(rc);
        // Metas da Expansão 2027: com o quadro aberto, os gráficos seguem a Meta 1, 2 ou 3 escolhida.
        if (window.__SFmetas && window.__SFmetas.ritmo) { try { window.__SFmetas.ritmo(); } catch (e) { console.error(e); } }
      }
      const hmIn = wrap.querySelector('#heatmap-cc1-inbound');
      const hmCard = hmIn && hmIn.closest('.card');
      const geralBox = wrap.querySelector('#geral-container');
      if (hmCard && geralBox) {
        const hc = copiaParaGeral(hmCard, 'card-heatmap-geral');
        hc.style.removeProperty('flex');
        geralBox.appendChild(hc);
      }
    }
    const st = wrap.querySelector('#subtitle');
    if (st && F) st.textContent += ' · vendo ' + F.rotulo;
    if (aviso) aviso.textContent = F ? 'Mostrando ' + F.rotulo + '. Metas aparecem proporcionais ao período; leads qualificados e agendados só no mês inteiro.' : '';
    aplicarPag();
  }
  window.SFrender = render;
  window.addEventListener('beforeprint', () => { if (window.__sfBeforePrint) window.__sfBeforePrint(); graficosGeral.forEach((g) => g.resize()); });
  render();
})();
