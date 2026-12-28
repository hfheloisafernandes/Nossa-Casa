// Liga o app ao banco: login, leitura e gravação, cotação do dia e avisos no celular.
window.Casa = (() => {
  const $ = id => document.getElementById(id), sb = supabase.createClient(CASA.url, CASA.key);
  const cache = new Map(), subs = []; // cache: coleção -> Map(id -> dados)
  let uid, loaded = false, writes = 0, busy = null, again = false, timer;
  const split = path => { const i = path.lastIndexOf('/'); return [path.slice(0, i), path.slice(i + 1)] };
  const ok = ({ data, error }) => { if (error) throw error; return data };

  const snap = col => ({ docs: [...(cache.get(col) || new Map())].map(([id, d]) => ({ id, data: () => d })), metadata: { fromCache: false } });
  const tell = col => subs.forEach(s => { if (loaded && (!col || s.col === col)) s.fn(snap(s.col)) });
  const put = (col, id, d) => { writes++; if (!cache.has(col)) cache.set(col, new Map()); d ? cache.get(col).set(id, d) : cache.get(col).delete(id); tell(col); refresh() };

  async function readAll() {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const part = ok(await sb.from('docs').select('col,id,data').order('chave').range(from, from + 999)); rows.push(...part); if (part.length < 1000) break;
    }
    return rows;
  }
  // Busca tudo de novo. Se algo foi salvo no meio, repete, pra não mostrar dado velho.
  function load() {
    if (busy) { again = true; return busy }
    return busy = (async () => {
      try {
        let rows, w; do { again = false; w = writes; rows = await readAll() } while (again || w !== writes);
        cache.clear(); for (const r of rows) { if (!cache.has(r.col)) cache.set(r.col, new Map()); cache.get(r.col).set(r.id, r.data) }
        loaded = true; tell(); subs.forEach(s => s.up?.());
      } finally { busy = null }
    })();
  }
  const refresh = () => { clearTimeout(timer); timer = setTimeout(() => load().catch(() => subs[0]?.down?.()), 200) };

  const doc = path => {
    const [col, id] = split(path);
    return {
      id,
      set: async d => { ok(await sb.from('docs').upsert({ col, id, data: d, mudou: new Date().toISOString() }, { onConflict: 'col,id' })); put(col, id, JSON.parse(JSON.stringify(d))) },
      update: async d => put(col, id, ok(await sb.rpc('mudar_doc', { c: col, i: id, parte: d }))),
      delete: async () => { ok(await sb.from('docs').delete().eq('col', col).eq('id', id)); put(col, id, null) },
    };
  };
  const db = { doc, collection: col => ({ doc: id => doc(col + '/' + id), onSnapshot: (fn, down, up) => { subs.push({ col, fn, down, up }); if (loaded) fn(snap(col)) } }) };

  /* login */
  const invite = new URLSearchParams(location.hash.slice(1)).get('convite');
  const signIn = () => new Promise(done => {
    $('gmsg').hidden = true; $('lf').hidden = false;
    if (invite) { $('lm').textContent = 'Escolha o e-mail e a senha que você vai usar pra entrar.'; $('lp').autocomplete = 'new-password'; $('lp').minLength = 8; $('lf').querySelector('.go').textContent = 'Criar meu acesso' }
    let created = !invite;
    $('lf').onsubmit = async e => {
      e.preventDefault(); const b = $('lf').querySelector('.go'), email = $('le').value.trim(), password = $('lp').value; b.disabled = true; $('lm').textContent = '';
      try {
        if (!created) {
          const { data, error } = await sb.functions.invoke('convite', { body: { codigo: invite, email, senha: password } });
          if (error) { $('lm').textContent = 'Sem conexão. Tente de novo.'; return }
          if (data.ok || /já foi usado/.test(data.erro)) { created = true; history.replaceState(null, '', location.pathname); b.textContent = 'Entrar' }
          if (data.erro) { $('lm').textContent = data.erro; return }
        }
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) { $('lm').textContent = error.status === 400 ? 'E-mail ou senha não conferem.' : 'Não consegui entrar. Confira a internet e tente de novo.'; return }
        $('lp').value = ''; $('lf').hidden = true; $('gmsg').hidden = false; done(data.session);
      } finally { b.disabled = false }
    };
  });
  const out = async () => { await quiet().catch(() => { }); await sb.auth.signOut({ scope: 'local' }); location.reload() };
  const password = async p => ok(await sb.auth.updateUser({ password: p }));

  const ready = (async () => {
    const session = (await sb.auth.getSession()).data.session || await signIn(); uid = session.user.id;
    if (invite) history.replaceState(null, '', location.pathname);
    sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT') location.reload() });
    for (; ;) { try { await load(); break } catch { $('gmsg').textContent = 'Sem conexão. Tentando de novo…'; await new Promise(r => setTimeout(r, 4000)) } }
    const names = cache.get('config')?.get('casa');
    if (!names) { $('gmsg').textContent = 'Esta conta ainda não foi liberada.'; const b = document.createElement('button'); b.className = 'line'; b.textContent = 'Sair'; b.onclick = out; $('gmsg').after(b); return null }
    sb.channel('casa').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, refresh).subscribe(s => { if (s === 'SUBSCRIBED') refresh() });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { refresh(); quote() } }); addEventListener('online', refresh);
    quote(); return { db, uid, names };
  })();

  /* cotação do dia: o primeiro celular que abre o app no dia busca e salva pros dois */
  let tried = 0;
  async function quote() {
    const old = cache.get('rates')?.get('day'), today = new Date().toISOString().slice(0, 10);
    if (old?.date >= today || Date.now() - tried < 3600000) return; tried = Date.now();
    const get = async v => {
      for (const u of [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${v}/v1/currencies/usd.min.json`, `https://${v}.currency-api.pages.dev/v1/currencies/usd.min.json`]) {
        try { const r = await fetch(u); if (!r.ok) continue; const { date, usd } = await r.json(); if (usd.brl > 1 && usd.brl < 50 && usd.uyu > 20 && usd.uyu < 200) return { date, uyu: +(usd.uyu / usd.brl).toFixed(4), usd: +usd.brl.toFixed(4) } } catch { }
      }
    };
    const now = await get('latest'); if (!now || old && now.date <= old.date) return;
    const eve = new Date(now.date + 'T12:00:00Z'); eve.setUTCDate(eve.getUTCDate() - 1); const prev = await get(eve.toISOString().slice(0, 10));
    await doc('rates/day').set({ ...now, ...(prev && { prev }), src: 'currency-api', at: Date.now() }).catch(() => { });
  }

  /* avisos no celular */
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  const call = async body => ok(await sb.functions.invoke('avisar', { body }));
  const current = async () => canPush && (await navigator.serviceWorker.ready).pushManager.getSubscription();
  async function loud() { // precisa ser chamado por um toque
    if (await Notification.requestPermission() !== 'granted') return false;
    const { chave } = await call({ acao: 'chave' }), raw = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const s = await current() || await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await call({ acao: 'ligar', sub: s.toJSON() }); return true;
  }
  async function quiet() { const s = await current(); if (s) { await call({ acao: 'desligar', endpoint: s.endpoint }); await s.unsubscribe() } }
  const isLoud = async () => canPush && Notification.permission === 'granted' && !!await current();
  const notify = async id => { try { return (await call({ tarefa: id })).enviados || 0 } catch { return 0 } };

  return { ready, out, password, canPush, loud, quiet, isLoud, notify };
})();
