// Porta do robô (GitHub Actions do studio-fiscal-automation) para a área restrita (KV RESTRITO).
// Sem senha nem token guardado: o robô manda o token OIDC que o próprio GitHub emite para a
// execução, e aqui conferimos a assinatura do GitHub e que veio do workflow do main desse repo.
//   GET  /api/robo/ler?chave=dias
//   POST /api/robo/gravar  { chave: 'ganhos' | 'dias', valor }
const EMISSOR = 'https://token.actions.githubusercontent.com';
const PUBLICO = 'dash-studio-fiscal-restrito';
const REPO = 'mauriciopeixotomps/studio-fiscal-automation';
const CHAVES = ['ganhos', 'dias'];
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});
const b64u = (s) => {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
};
const texto = (s) => JSON.parse(new TextDecoder().decode(b64u(s)));

async function confere(request) {
  const cab = request.headers.get('Authorization') || '';
  if (!cab.startsWith('Bearer ')) return null;
  const partes = cab.slice(7).split('.');
  if (partes.length !== 3) return null;
  let h, p;
  try { h = texto(partes[0]); p = texto(partes[1]); } catch (e) { return null; }
  if (h.alg !== 'RS256' || !h.kid) return null;
  const agora = Math.floor(Date.now() / 1000);
  const aud = Array.isArray(p.aud) ? p.aud : [p.aud];
  if (p.iss !== EMISSOR || !aud.includes(PUBLICO) || p.repository !== REPO || p.ref !== 'refs/heads/main') return null;
  if (!(p.exp > agora) || (p.nbf && p.nbf > agora + 60)) return null;
  const r = await fetch(EMISSOR + '/.well-known/jwks', { cf: { cacheTtl: 3600 } });
  if (!r.ok) return null;
  const jwk = ((await r.json()).keys || []).find((k) => k.kid === h.kid);
  if (!jwk) return null;
  const chave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, b64u(partes[2]), new TextEncoder().encode(partes[0] + '.' + partes[1]));
  return ok ? p : null;
}

export async function onRequest({ request, env, params }) {
  const kv = env.RESTRITO;
  if (!kv) return json({ erro: 'area_nao_ligada' }, 503);
  if (!(await confere(request))) return json({ erro: 'nao_autorizado' }, 401);
  const rota = (params.rota || []).join('/');
  if (request.method === 'GET' && rota === 'ler') {
    const k = new URL(request.url).searchParams.get('chave');
    if (!CHAVES.includes(k)) return json({ erro: 'chave' }, 400);
    const v = await kv.get(k);
    return new Response(v || 'null', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  if (request.method === 'POST' && rota === 'gravar') {
    let corpo; try { corpo = await request.json(); } catch (e) { return json({ erro: 'pedido' }, 400); }
    if (!CHAVES.includes(corpo.chave) || corpo.valor === undefined) return json({ erro: 'pedido' }, 400);
    await kv.put(corpo.chave, JSON.stringify(corpo.valor));
    return json({ ok: true });
  }
  return json({ erro: 'caminho' }, 404);
}
