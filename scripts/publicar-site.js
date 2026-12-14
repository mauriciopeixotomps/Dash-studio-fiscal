// Uso: node scripts/publicar-site.js <pasta do site>
// Roda no GitHub Actions antes de publicar o painel (ver .github/workflows/publicar-painel.yml).
// 1. Acrescenta os botões "Resumo executivo" e "1-1 e escada" nas páginas do painel geradas pelo robô.
// 2. Gera reunioes/index.json com as notas de reunião publicadas (reunioes/AAAA-MM-DD*.md).
const fs = require('fs');
const path = require('path');
const site = process.argv[2] || '_site';

const ancora = /(<a class="page-nav-link" href="personalizado\.html">[^<]*<\/a>)/;
const botao = '<a class="page-nav-link" href="resumo.html">📋 Resumo executivo</a>';
let n = 0;
for (const f of fs.readdirSync(site)) {
  if (!f.endsWith('.html') || f === 'resumo.html' || f === 'personalizado.html') continue;
  const p = path.join(site, f);
  const html = fs.readFileSync(p, 'utf8');
  if (html.includes('href="resumo.html"') || !ancora.test(html)) continue;
  fs.writeFileSync(p, html.replace(ancora, '$1\n      ' + botao));
  n++;
}
console.log(`Botão do resumo incluído em ${n} página(s).`);

// Botão "1-1 e escada" (equipe.html, só com a senha do resumo) ao lado do Resumo executivo.
const ancoraEquipe = /(<a class="page-nav-link" href="resumo\.html">[^<]*<\/a>)/;
const botaoEquipe = '<a class="page-nav-link" href="equipe.html">👥 1-1 e escada</a>';
let ne = 0;
for (const f of fs.readdirSync(site)) {
  if (!f.endsWith('.html') || ['resumo.html', 'personalizado.html', 'equipe.html', 'densidade.html'].includes(f)) continue;
  const p = path.join(site, f);
  const html = fs.readFileSync(p, 'utf8');
  if (html.includes('href="equipe.html"') || !ancoraEquipe.test(html)) continue;
  fs.writeFileSync(p, html.replace(ancoraEquipe, '$1\n      ' + botaoEquipe));
  ne++;
}
console.log(`Botão do 1-1 e escada incluído em ${ne} página(s).`);

// Enquanto o robô não gerar dezembro, aponta o painel para a página parcial
// (retrato do Pipedrive). Sai sozinho quando o arquivo parcial for removido.
const parcial = 'dezembro-2026-parcial.html';
const ancoraResumo = /(<a class="page-nav-link" href="resumo\.html">[^<]*<\/a>)/;
const botaoDez = `<a class="page-nav-link" href="${parcial}" style="color:#1f1f1f;background:#d5ae77;">Dezembro 2026 (parcial) →</a>`;
let nd = 0;
for (const f of fs.readdirSync(site)) {
  if (!f.endsWith('.html') || f === parcial || f === 'resumo.html' || f === 'personalizado.html') continue;
  const p = path.join(site, f);
  let html = fs.readFileSync(p, 'utf8');
  const tem = html.includes(`href="${parcial}"`);
  if (!fs.existsSync(path.join(site, parcial))) {
    if (tem) { fs.writeFileSync(p, html.replace(/\n?\s*<a class="page-nav-link" href="dezembro-2026-parcial\.html"[^>]*>[^<]*<\/a>/, '')); nd++; }
    continue;
  }
  if (tem || !ancoraResumo.test(html)) continue;
  fs.writeFileSync(p, html.replace(ancoraResumo, '$1\n      ' + botaoDez));
  nd++;
}
console.log(`Botão de dezembro parcial ajustado em ${nd} página(s).`);

const dir = path.join(site, 'reunioes');
fs.mkdirSync(dir, { recursive: true });
const notas = fs.readdirSync(dir)
  .filter(f => /^\d{4}-\d{2}-\d{2}.*\.md$/.test(f))
  .sort().reverse()
  .map(f => ({ arquivo: f, data: f.slice(0, 10) }));
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(notas, null, 1));
console.log(`${notas.length} nota(s) de reunião no índice.`);
