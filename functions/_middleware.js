// Senhas simples (HTTP Basic Auth), guardadas como "Secret" no projeto Cloudflare
// Pages (Settings > Variables and secrets), nunca no código:
//  - RESUMO_SENHA: resumo.html, /insights/*, /reunioes/*, equipe.html (1-1 e escada), metas.html (metas 2027) e
//    /api/restrito/* (só a senha do resumo abre);
//  - PAINEL_SENHA: todo o resto do painel. Também abre com a senha do resumo.
//    Enquanto PAINEL_SENHA não existir no Cloudflare, o painel continua aberto como antes.
const RESUMO = [/^\/resumo(\.html)?$/, /^\/insights\//, /^\/reunioes\//, /^\/equipe(\.html)?$/, /^\/metas(\.html)?$/, /^\/api\/restrito\//];

function senhaDigitada(request) {
  const cabecalho = request.headers.get('Authorization') || '';
  if (!cabecalho.startsWith('Basic ')) return null;
  try {
    const decodificado = atob(cabecalho.slice(6));
    return decodificado.slice(decodificado.indexOf(':') + 1);
  } catch (e) {
    return null; // credencial malformada
  }
}

function pedeSenha(texto, realm) {
  return new Response(texto, {
    status: 401,
    headers: { 'WWW-Authenticate': `Basic realm="${realm}"` },
  });
}

export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  // Porta do robô: confere o token do GitHub dentro de functions/api/robo, sem senha.
  if (/^\/api\/robo\//.test(url.pathname)) return next();
  const senha = senhaDigitada(request);

  if (RESUMO.some((re) => re.test(url.pathname))) {
    if (env.RESUMO_SENHA && senha === env.RESUMO_SENHA) return next();
    return pedeSenha('Acesso restrito ao Resumo executivo.', 'Resumo executivo');
  }

  if (!env.PAINEL_SENHA) return next();
  if (senha !== null && (senha === env.PAINEL_SENHA || (env.RESUMO_SENHA && senha === env.RESUMO_SENHA))) return next();
  return pedeSenha('Acesso restrito ao painel do time.', 'Painel Studio Fiscal');
}
