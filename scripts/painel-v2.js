// Uso: node scripts/painel-v2.js <pasta do site>
// Roda depois de cada atualização do robô (ver .github/workflows/publicar-painel.yml)
// e antes de cada publicação no Cloudflare (publicar-cloudflare.yml), porque o robô
// regera as páginas inteiras a cada 30 minutos.
// Aplica o "painel v2" (aprovado por Maurício em 14/12/2026) na página atual (index.html):
//  - menu "Ver" no topo para abrir uma parte de cada vez (visão geral ou um funil);
//  - período no topo (hoje, ontem, esta semana, semana passada ou datas) que recorta a página;
//  - tabela "Time de agendamento (SDRs)" também na visão geral;
//  - sem o card do treinamento de dezembro;
//  - relatório por closer sem "(c/ valor)" e "(grátis)" nos títulos;
//  - tabelas sem rolagem lateral;
//  - Exportar PDF e Exportar imagem saem só com o que está na tela.
// Não mexe na linha de dados (const D) além de trocar o nome da variável.
const fs = require('fs');
const path = require('path');
const site = process.argv[2] || '.';
const PAGINAS = ['index.html'];
const dir = path.join(__dirname, 'painel-v2');
const ler = (f) => fs.readFileSync(path.join(dir, f), 'utf8');

function aplicar(html) {
  if (html.includes('id="painel-v2"')) return null; // já aplicado
  let s = html;
  const troca = (a, b, n = 1) => {
    const k = s.split(a).length - 1;
    if (k !== n) throw new Error(`esperava ${n} ocorrência(s) de: ${a.slice(0, 80)} (achei ${k})`);
    s = s.split(a).join(b);
  };
  // 1. código principal vira a função sfRender(D), chamada pelo painel v2
  const ini = s.indexOf('\nconst D = ');
  if (ini < 0) throw new Error('linha "const D = " não encontrada');
  const fimLinha = s.indexOf('\n', ini + 1);
  const fimScript = s.indexOf('</script>', fimLinha);
  if (fimScript < 0) throw new Error('fim do script principal não encontrado');
  s = s.slice(0, ini) + '\nwindow.SF_D0 = ' + s.slice(ini + '\nconst D = '.length, fimLinha) +
      '\nfunction sfRender(D) {' + s.slice(fimLinha, fimScript) + '\n}\n' + s.slice(fimScript);
  // 2. números do período escolhido (mesmos ajustes da versão teste)
  troca('renderScoreboard(D.scoreboard, sufixo, false);', 'renderScoreboard(D.scoreboard, sufixo, !!D._faixa);', 2);
  troca("renderScoreboard(_dadosGeral.scoreboard, 'geral', false)", "renderScoreboard(_dadosGeral.scoreboard, 'geral', !!_dadosGeral._faixa)");
  troca('renderMetas(false);', '(D._faixa ? renderMetas(true, D.consolidado) : renderMetas(false));', 2);
  troca('renderAgendadores(D.agendadores, false)', 'renderAgendadores(D.agendadores, !!D._faixa)', 2);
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
  s = s.slice(0, fimEstilo) + '\n' + ler('estilo.css') + s.slice(fimEstilo);
  troca('<body>\n<div class="wrap">', '<body>\n' + ler('nav.html') + '<div class="wrap">');
  const fimBody = s.lastIndexOf('</body>');
  if (fimBody < 0) throw new Error('</body> não encontrado');
  s = s.slice(0, fimBody) + '<script>\n' + ler('filtrar.js') + '\n</script>\n<script id="painel-v2">\n' + ler('runtime.js') + '\n</script>\n' + s.slice(fimBody);
  return s;
}

let n = 0;
for (const f of PAGINAS) {
  const p = path.join(site, f);
  if (!fs.existsSync(p)) continue;
  try {
    const novo = aplicar(fs.readFileSync(p, 'utf8'));
    if (novo === null) continue;
    fs.writeFileSync(p, novo);
    n++;
  } catch (e) {
    // Se o robô mudar o modelo da página, deixa a página como veio em vez de quebrar.
    console.log(`Painel v2 não aplicado em ${f}: ${e.message}`);
  }
}
console.log(`Painel v2 aplicado em ${n} página(s).`);
