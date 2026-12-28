// Manda a notificação pro celular da outra pessoa quando uma tarefa é criada.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

async function chaves() {
  const read = async () => (await db.from('segredos').select('valor').eq('nome', 'vapid').maybeSingle()).data?.valor;
  const had = await read(); if (had) return had;
  await db.from('segredos').upsert({ nome: 'vapid', valor: webpush.generateVAPIDKeys() }, { onConflict: 'nome', ignoreDuplicates: true });
  return await read();
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return out({ erro: 'entre de novo' }, 401);
    const { data: m } = await db.from('membros').select('uid').eq('uid', user.id).maybeSingle();
    if (!m) return out({ erro: 'sem acesso' }, 403);
    const b = await req.json(), k = await chaves();

    if (b.acao === 'chave') return out({ chave: k.publicKey });
    if (b.acao === 'ligar') {
      const s = b.sub;
      if (!/^https:\/\//.test(s?.endpoint || '') || !s.keys?.p256dh || !s.keys?.auth) return out({ erro: 'inscrição inválida' }, 400);
      const { error } = await db.from('avisos').upsert({ endpoint: s.endpoint, uid: user.id, sub: { endpoint: s.endpoint, keys: s.keys } });
      return error ? out({ erro: 'não salvou' }, 500) : out({ ok: true });
    }
    if (b.acao === 'desligar') { await db.from('avisos').delete().eq('endpoint', String(b.endpoint)).eq('uid', user.id); return out({ ok: true }) }

    const { data: t } = await db.from('docs').select('data').eq('col', 'tasks').eq('id', String(b.tarefa)).maybeSingle();
    if (!t) return out({ erro: 'tarefa não encontrada' }, 404);
    const { data: gente } = await db.from('docs').select('id,data').eq('col', 'people');
    const { data: conf } = await db.from('docs').select('data').eq('col', 'config').eq('id', 'casa').maybeSingle();
    const eu = gente?.find(p => p.id === user.id)?.data.who;
    if (!eu || t.data.by !== eu) return out({ erro: 'sem acesso' }, 403);
    const pra = (gente || []).filter(p => p.id !== user.id && (t.data.for === 'both' || p.data.who === t.data.for)).map(p => p.id);
    const { data: subs } = await db.from('avisos').select('endpoint,sub').in('uid', pra);
    const [, mes, dia] = String(t.data.date).split('-');
    const texto = JSON.stringify({ titulo: `${conf?.data[eu]?.nome || 'Casa'} pediu uma coisa`, corpo: `${t.data.what}, dia ${dia}/${mes}${t.data.time ? ' às ' + t.data.time : ''}`.slice(0, 300), id: String(b.tarefa) });
    let enviados = 0;
    for (const s of subs || []) {
      try {
        const r = webpush.generateRequestDetails(s.sub, texto, { TTL: 86400, urgency: 'high', vapidDetails: { subject: Deno.env.get('SUPABASE_URL')!, publicKey: k.publicKey, privateKey: k.privateKey } });
        const res = await fetch(r.endpoint, { method: 'POST', headers: r.headers as HeadersInit, body: r.body, signal: AbortSignal.timeout(8000) });
        if (res.ok) enviados++;
        else { console.error('push', res.status, (await res.text()).slice(0, 200)); if (res.status === 404 || res.status === 410) await db.from('avisos').delete().eq('endpoint', s.endpoint) }
      } catch (e) { console.error('push', e) }
    }
    return out({ enviados });
  } catch (e) { console.error(e); return out({ erro: 'não deu certo' }, 500) }
});
