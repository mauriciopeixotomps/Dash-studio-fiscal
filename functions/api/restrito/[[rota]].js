// Dados restritos do painel (escada de OTE, parceiros e regras), guardados só no
// Cloudflare KV (binding RESTRITO), nunca no GitHub. O _middleware.js já exige a
// senha do Resumo executivo antes de chegar aqui.
//   GET  /api/restrito/dados   -> { ganhos, marcas, regras }
//   GET  /api/restrito/dias    -> { dias } (números do 1-1 por pessoa e dia)
//   POST /api/restrito/marca   -> { id, campos } grava a marcação de um parceiro
//   POST /api/restrito/regras  -> objeto com as regras da escada
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});
const CAMPOS_MARCA = ['parceiro', 'closer', 'mes', 'ganho', 'conta', 'job', 'job_mes', 'origem', 'removido'];

export async function onRequest({ request, env, params }) {
  const kv = env.RESTRITO;
  if (!kv) return json({ erro: 'A área de dados restrita ainda não foi ligada ao site no Cloudflare.' }, 503);
  const rota = (params.rota || []).join('/');
  const ler = async (k, padrao) => { const v = await kv.get(k); if (!v) return padrao; try { return JSON.parse(v); } catch (e) { return padrao; } };

  if (request.method === 'GET' && rota === 'dados') {
    return json({ ganhos: await ler('ganhos', null), marcas: await ler('marcas', {}), regras: await ler('regras', null) });
  }
  if (request.method === 'GET' && rota === 'dias') {
    return json({ dias: await ler('dias', null) });
  }
  if (request.method === 'POST' && rota === 'marca') {
    let corpo; try { corpo = await request.json(); } catch (e) { return json({ erro: 'Pedido inválido.' }, 400); }
    const id = String(corpo.id || '');
    if (!/^[a-z0-9_-]{1,40}$/i.test(id) || typeof corpo.campos !== 'object') return json({ erro: 'Pedido inválido.' }, 400);
    const marcas = await ler('marcas', {});
    const atual = marcas[id] || {};
    for (const k of CAMPOS_MARCA) if (k in corpo.campos) atual[k] = corpo.campos[k];
    atual.salvo_em = new Date().toISOString();
    marcas[id] = atual;
    await kv.put('marcas', JSON.stringify(marcas));
    return json({ ok: true, marca: atual });
  }
  if (request.method === 'POST' && rota === 'regras') {
    let corpo; try { corpo = await request.json(); } catch (e) { return json({ erro: 'Pedido inválido.' }, 400); }
    if (!corpo || typeof corpo !== 'object') return json({ erro: 'Pedido inválido.' }, 400);
    corpo.salvo_em = new Date().toISOString();
    await kv.put('regras', JSON.stringify(corpo));
    return json({ ok: true });
  }
  return json({ erro: 'Caminho não encontrado.' }, 404);
}
