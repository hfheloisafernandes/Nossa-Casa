// Primeiro acesso (ou senha esquecida): troca um convite de uso único por um login.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { codigo, email, senha } = await req.json();
    if (typeof codigo !== 'string' || codigo.length < 20 || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) return out({ erro: 'Confira o e-mail.' });
    if (typeof senha !== 'string' || senha.length < 8) return out({ erro: 'A senha precisa de pelo menos 8 letras ou números.' });
    // Apagar primeiro garante que o convite só vale uma vez; se algo falhar, ele volta.
    const nome = 'convite:' + await hash(codigo);
    const { data: c } = await db.from('segredos').delete().eq('nome', nome).select('valor').maybeSingle();
    if (!c) return out({ erro: 'Este convite já foi usado. Entre com seu e-mail e senha.' });
    const who = c.valor.who, volta = async (erro: string) => { await db.from('segredos').insert({ nome, valor: c.valor }); return out({ erro }) };
    const { data: gente } = await db.from('docs').select('id,data').eq('col', 'people');
    const antes = gente?.find(p => p.data.who === who)?.id;
    const login = { email, password: senha, email_confirm: true };
    const { data, error } = antes ? await db.auth.admin.updateUserById(antes, login) : await db.auth.admin.createUser(login);
    if (error || !data.user) { console.error(error); return await volta(error?.code === 'email_exists' ? 'Este e-mail já é usado pela outra pessoa.' : error?.code === 'weak_password' ? 'Escolha uma senha mais forte.' : 'Não deu certo. Tente de novo.') }
    const m = await db.from('membros').upsert({ uid: data.user.id });
    const p = antes ? m : await db.from('docs').upsert({ col: 'people', id: data.user.id, data: { who, email: '' } }, { onConflict: 'col,id' });
    if (m.error || p.error) { console.error(m.error, p.error); if (!antes) await db.auth.admin.deleteUser(data.user.id); return await volta('Não deu certo. Tente de novo.') }
    return out({ ok: true });
  } catch (e) { console.error(e); return out({ erro: 'Não deu certo. Tente de novo.' }) }
});
