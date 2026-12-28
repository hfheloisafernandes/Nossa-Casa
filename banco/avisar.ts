// Manda notificações pro celular: tarefa nova pra outra pessoa e, uma vez por dia, promoção na Steam
// de jogos que estão nos desejos dela.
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

// Manda o texto pra todos os celulares ligados dessas pessoas e diz quantos receberam.
async function enviar(pra: string[], texto: Record<string, string>) {
  if (!pra.length) return 0;
  const k = await chaves(), { data: subs } = await db.from('avisos').select('endpoint,sub').in('uid', pra);
  let n = 0;
  for (const s of subs || []) {
    try {
      const r = webpush.generateRequestDetails(s.sub, JSON.stringify(texto), { TTL: 86400, urgency: 'high', vapidDetails: { subject: Deno.env.get('SUPABASE_URL')!, publicKey: k.publicKey, privateKey: k.privateKey } });
      const res = await fetch(r.endpoint, { method: 'POST', headers: r.headers as HeadersInit, body: r.body, signal: AbortSignal.timeout(8000) });
      if (res.ok) n++;
      else { console.error('push', res.status, (await res.text()).slice(0, 200)); if (res.status === 404 || res.status === 410) await db.from('avisos').delete().eq('endpoint', s.endpoint) }
    } catch (e) { console.error('push', e) }
  }
  return n;
}

// Confere na Steam do Uruguai os desejos que têm link de jogo. Avisa uma vez por promoção,
// e só conta como avisado quando algum celular recebeu.
async function promocoes() {
  const { data } = await db.from('docs').select('id,data').eq('col', 'wishes');
  const jogos = (data || []).filter(w => !w.data.got).map(w => ({ ...w, app: String(w.data.url || '').match(/^https:\/\/store\.steampowered\.com\/app\/(\d+)/)?.[1] })).filter(w => w.app);
  if (!jogos.length) return { jogos: 0 };
  const ids = [...new Set(jogos.map(w => w.app))].slice(0, 100);
  const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${ids.join(',')}&cc=uy&filters=price_overview`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('steam ' + res.status);
  const steam = await res.json(), novos: typeof jogos = [];
  const guarda = (w: typeof jogos[0], promo: unknown) => db.rpc('mudar_doc', { c: 'wishes', i: w.id, parte: { promo } });
  for (const w of jogos) {
    const p = steam[w.app!]?.success && steam[w.app!].data?.price_overview; if (!p) continue;
    const pct = p.discount_percent || 0, avisado = pct > 0 && !!w.data.promo?.avisado;
    const { error } = await guarda(w, { pct, por: p.final, cur: p.currency, avisado, em: new Date().toISOString().slice(0, 10) });
    if (error) console.error(error); else if (pct && !avisado) { w.data.promo = { pct }; novos.push(w) }
  }
  const { data: gente } = await db.from('docs').select('id,data').eq('col', 'people');
  const { data: conf } = await db.from('docs').select('data').eq('col', 'config').eq('id', 'casa').maybeSingle();
  let enviados = 0;
  for (const dono of ['h', 'c', 'casa']) {
    const l = novos.filter(w => w.data.for === dono); if (!l.length) continue;
    const pra = (gente || []).filter(p => p.data.who !== dono).map(p => p.id), nome = conf?.data[dono]?.nome;
    const n = await enviar(pra, { titulo: 'Promoção na Steam', corpo: ((nome ? `Desejos de ${nome}: ` : 'Desejos da casa: ') + l.map(w => `${w.data.name} −${w.data.promo.pct}%`).join(', ')).slice(0, 300), id: 'steam-' + dono });
    enviados += n; if (n) for (const w of l) await guarda(w, { avisado: true });
  }
  return { jogos: jogos.length, novos: novos.length, enviados };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    // Chamada diária do próprio banco, com uma senha que só ele conhece.
    const cron = req.headers.get('x-cron');
    if (cron) {
      const { data: s } = await db.from('segredos').select('valor').eq('nome', 'cron').maybeSingle();
      return s && cron === s.valor.senha ? out(await promocoes()) : out({ erro: 'sem acesso' }, 403);
    }
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return out({ erro: 'entre de novo' }, 401);
    const { data: m } = await db.from('membros').select('uid').eq('uid', user.id).maybeSingle();
    if (!m) return out({ erro: 'sem acesso' }, 403);
    const b = await req.json();

    if (b.acao === 'chave') return out({ chave: (await chaves()).publicKey });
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
    const [, mes, dia] = String(t.data.date).split('-');
    const enviados = await enviar(pra, { titulo: `${conf?.data[eu]?.nome || 'Casa'} pediu uma coisa`, corpo: `${t.data.what}, dia ${dia}/${mes}${t.data.time ? ' às ' + t.data.time : ''}`.slice(0, 300), id: String(b.tarefa) });
    return out({ enviados });
  } catch (e) { console.error(e); return out({ erro: 'não deu certo' }, 500) }
});
