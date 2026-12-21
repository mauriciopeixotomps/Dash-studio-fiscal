// Uso: node scripts/painel-v2.js <pasta do site>
// Roda depois de cada atualização do robô (ver .github/workflows/publicar-painel.yml)
// e antes de cada publicação no Cloudflare (publicar-cloudflare.yml), porque o robô
// regera as páginas inteiras a cada 30 minutos.
// Aplica o "painel v2" (aprovado por Maurício em 14/12/2026) em todas as páginas de mês:
//  - menu "Ver" no topo para abrir uma parte de cada vez (visão geral ou um funil);
//  - período no topo (hoje, ontem, esta semana, semana passada ou datas) que recorta a página;
//  - tabela "Time de agendamento (SDRs)" também na visão geral;
//  - quadro "Ritmo da meta dos SDRs" na visão geral (16/12/2026);
//  - sem o card do treinamento de dezembro;
//  - relatório por closer sem "(c/ valor)" e "(grátis)" nos títulos;
//  - tabelas sem rolagem lateral;
//  - Exportar PDF e Exportar imagem saem só com o que está na tela.
// Não mexe na linha de dados (const D) além de trocar o nome da variável.
const fs = require('fs');
const path = require('path');
const site = process.argv[2] || '.';
// Todas as páginas de mês do painel (atual e fechados, unificado, outbound e rebarba).
const FORA = new Set(['densidade.html', 'personalizado.html', 'resumo.html', 'equipe.html', 'metas.html']);
const PAGINAS = fs.existsSync(site) ? fs.readdirSync(site).filter((f) => f.endsWith('.html') && !FORA.has(f)) : [];
const dir = path.join(__dirname, 'painel-v2');
const ler = (f) => fs.readFileSync(path.join(dir, f), 'utf8');

// Páginas que já tinham o painel v2 antes de 16/12/2026: acrescenta o quadro
// "Ritmo da meta dos SDRs" (script, estilo e o runtime novo que o chama).
function atualizarRitmo(html) {
  if (html.includes('window.SFritmoSDR')) return atualizarRuntime(html);
  const tag = '<script id="painel-v2">';
  const i = html.indexOf(tag);
  const j = i < 0 ? -1 : html.indexOf('</script>', i);
  const e = html.indexOf('</style>');
  if (i < 0 || j < 0 || e < 0) return null;
  let s = html.slice(0, i) + '<script>\n' + ler('ritmo-sdr.js') + '\n</script>\n' + tag + '\n' + ler('runtime.js') + '\n' + html.slice(j);
  s = s.slice(0, e) + '\n' + ler('ritmo-sdr.css') + s.slice(e);
  return s;
}

// Páginas que já têm o painel v2 completo: troca o código do painel v2 pela versão
// atual de runtime.js, se mudou (ex.: Ritmo por indicador e Mapa de calor na visão geral, 16/12/2026).
function atualizarRuntime(html) {
  const tag = '<script id="painel-v2">';
  const i = html.indexOf(tag);
  const j = i < 0 ? -1 : html.indexOf('</script>', i);
  if (i < 0 || j < 0) return null;
  const novo = html.slice(0, i) + tag + '\n' + ler('runtime.js') + '\n' + html.slice(j);
  return novo === html ? null : novo;
}

// Quadro "Metas da Expansão 2027" (21/12/2026): script e estilo próprios, trocados
// sempre que mudam. O script só desenha o quadro nas páginas de jan/2027 em diante.
function atualizarMetas(html) {
  const js = '<script id="metas-2027">\n' + ler('metas-2027.js') + '\n</script>\n';
  const css = '/* metas-2027:inicio */\n' + ler('metas-2027.css') + '\n/* metas-2027:fim */\n';
  let s = html;
  const i = s.indexOf('<script id="metas-2027">');
  if (i >= 0) {
    const j = s.indexOf('</script>', i);
    if (j < 0) return null;
    s = s.slice(0, i) + js + s.slice(j + '</script>\n'.length);
  } else {
    const k = s.indexOf('<script id="painel-v2">');
    if (k < 0) return null;
    s = s.slice(0, k) + js + s.slice(k);
  }
  const a = s.indexOf('/* metas-2027:inicio */');
  if (a >= 0) {
    const fim = '/* metas-2027:fim */\n';
    const b = s.indexOf(fim, a);
    if (b < 0) return null;
    s = s.slice(0, a) + css + s.slice(b + fim.length);
  } else {
    const e = s.indexOf('</style>');
    if (e < 0) return null;
    s = s.slice(0, e) + css + s.slice(e);
  }
  return s === html ? null : s;
}

function aplicar(html) {
  if (html.includes('id="painel-v2"')) return atualizarRitmo(html); // já aplicado: só acrescenta o ritmo dos SDRs
  let s = html;
  const troca = (a, b, n = 1) => {
    const k = s.split(a).length - 1;
    if (n === 0 ? k < 1 : k !== n) throw new Error(`esperava ${n} ocorrência(s) de: ${a.slice(0, 80)} (achei ${k})`);
    s = s.split(a).join(b);
  };
  // 1. código principal vira a função sfRender(D), chamada pelo painel v2
  const ini = s.indexOf('\nconst D = ');
  if (ini < 0) throw new Error('linha "const D = " não encontrada');
  const fimLinha = s.indexOf('\n', ini + 1);
  const fimScript = s.indexOf('</script>', fimLinha);
  if (fimScript < 0) throw new Error('fim do script principal não encontrado');
  // A linha "const D = ..." fica igual: o personalizado.html lê e troca essa linha.
  s = s.slice(0, fimLinha) + '\nwindow.SF_D0 = D;\nfunction sfRender(D) {' + s.slice(fimLinha, fimScript) + '\n}\n' + s.slice(fimScript);
  // 2. números do período escolhido (mesmos ajustes da versão teste)
  troca('renderScoreboard(D.scoreboard, sufixo, false);', 'renderScoreboard(D.scoreboard, sufixo, !!D._faixa);', 0);
  troca("renderScoreboard(_dadosGeral.scoreboard, 'geral', false)", "renderScoreboard(_dadosGeral.scoreboard, 'geral', !!_dadosGeral._faixa)", 0);
  troca('renderMetas(false);', '(D._faixa ? renderMetas(true, D.consolidado) : renderMetas(false));', 0);
  troca('renderAgendadores(D.agendadores, false)', 'renderAgendadores(D.agendadores, !!D._faixa)', 0);
  troca("marcarBadgesDia('');", "marcarBadgesDia(window.SF_FAIXA ? '— ' + window.SF_FAIXA.rotulo : '');");
  // 3. impressão e imagem: só o que está na tela
  troca("window.addEventListener('beforeprint', () => {\n  void document.body.offsetWidth;\n  paceCharts.forEach(c => c.resize());\n});",
        "window.__sfBeforePrint = () => {\n  void document.body.offsetWidth;\n  paceCharts.forEach(c => c.resize());\n};");
  troca("    wrap.style.width = 'max-content';\n", "    wrap.style.width = wrap.offsetWidth + 'px';\n");
  troca("scrollEls.forEach(el => { el.style.maxHeight = 'none'; el.style.overflowX = 'visible'; el.style.width = 'max-content'; });",
        "scrollEls.forEach(el => { el.style.maxHeight = 'none'; el.style.overflowX = 'visible'; });");
  troca('const fullWidth = Math.max(1400, wrap.scrollWidth + 80);', 'const fullWidth = Math.max(1280, wrap.scrollWidth + 48);');
  troca("a.download = `${(D.pagina_titulo || 'dashboard').replace(/[^a-zA-Z0-9]+/g, '_')}_${D.mes_label.replace(/\\s+/g, '_')}.png`;",
        "a.download = `${(D.pagina_titulo || 'dashboard').replace(/[^a-zA-Z0-9]+/g, '_')}_${(document.querySelector('#sel-pag') || {}).value || 'pagina'}_${(window.SF_FAIXA ? window.SF_FAIXA.ini + '_' + window.SF_FAIXA.fim : D.mes_label).replace(/[^a-zA-Z0-9]+/g, '_')}.png`;");
  // 4. estilo, menu e código do painel v2
  const fimEstilo = s.indexOf('</style>');
  if (fimEstilo < 0) throw new Error('</style> não encontrado');
  s = s.slice(0, fimEstilo) + '\n' + ler('estilo.css') + '\n' + ler('ritmo-sdr.css') + s.slice(fimEstilo);
  troca('<body>\n<div class="wrap">', '<body>\n' + ler('nav.html') + '<div class="wrap">');
  const fimBody = s.lastIndexOf('</body>');
  if (fimBody < 0) throw new Error('</body> não encontrado');
  s = s.slice(0, fimBody) + '<script>\n' + ler('filtrar.js') + '\n</script>\n<script>\n' + ler('ritmo-sdr.js') + '\n</script>\n<script id="painel-v2">\n' + ler('runtime.js') + '\n</script>\n' + s.slice(fimBody);
  return s;
}

// Meses antigos foram gerados com um modelo de página anterior. Para ficarem com o
// layout atual, usam a página atual do mesmo funil como modelo, com os próprios dados.
const linhaD = (html) => { const i = html.indexOf('\nconst D = '); if (i < 0) return null; const j = html.indexOf('\n', i + 1); return [i, j]; };
const MODELOS = {};
for (const [prefixo, atual] of [['', 'index.html'], ['outbound-', 'outbound.html'], ['rebarba-', 'rebarba.html']]) {
  const p = path.join(site, atual);
  if (!fs.existsSync(p)) continue;
  const html = fs.readFileSync(p, 'utf8');
  if (linhaD(html) && !html.includes('id="painel-v2"')) MODELOS[prefixo] = html;
}
function modeloPara(f) {
  const prefixo = f.startsWith('outbound') ? 'outbound-' : f.startsWith('rebarba') ? 'rebarba-' : '';
  return MODELOS[prefixo] || null;
}
function comModelo(html, f) {
  const modelo = modeloPara(f), a = linhaD(html), b = modelo && linhaD(modelo);
  if (!modelo || !a || !b) return null;
  return modelo.slice(0, b[0]) + html.slice(a[0], a[1]) + modelo.slice(b[1]);
}

let n = 0;
for (const f of PAGINAS) {
  const p = path.join(site, f);
  if (!fs.existsSync(p)) continue;
  try {
    const html = fs.readFileSync(p, 'utf8');
    if (!html.includes('\nconst D = ') && !html.includes('id="painel-v2"')) continue; // não é página do painel
    let novo;
    try {
      novo = aplicar(html);
    } catch (e) {
      const refeita = comModelo(html, f);
      if (!refeita) throw e;
      novo = aplicar(refeita); // mês antigo, no modelo atual
    }
    const comMetas = atualizarMetas(novo ?? html);
    if (comMetas) novo = comMetas;
    if (novo === null) continue;
    fs.writeFileSync(p, novo);
    n++;
  } catch (e) {
    // Se o robô mudar o modelo da página, deixa a página como veio em vez de quebrar.
    console.log(`Painel v2 não aplicado em ${f}: ${e.message}`);
  }
}
console.log(`Painel v2 aplicado em ${n} página(s).`);
