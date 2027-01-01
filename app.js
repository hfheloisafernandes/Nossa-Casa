{
const $ = id => document.getElementById(id), NAME = {}, FEM = {};
// Os nomes vêm do banco, depois do login. of('d', w) dá "da Ana" ou "do João".
const of = (pre, w) => pre + (FEM[w] ? 'a ' : 'o ') + NAME[w];
const h = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false)); return e;
};
// Troca o conteúdo de um bloco sem perder o foco do teclado.
const paint = (id, ...kids) => { const f = document.activeElement?.id, box = $(id); const had = f && box.contains(document.activeElement); box.replaceChildren(...kids.flat().filter(k => k != null && k !== false)); if (had) $(f)?.focus({ preventScroll: true }) };

/* dinheiro e datas */
const money = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const plain = c => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2, useGrouping: false });
const cents = s => {
  s = String(s).replace(/r\$|\s/gi, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d{1,8}(\.\d*)?$/.test(s) ? Math.round(parseFloat(s) * 100) : 0;
};

/* moedas: tudo é somado em centavos de real; o valor digitado fica guardado na moeda original */
const CUR = { BRL: ['R$', 'Real'], UYU: ['$U', 'Peso'], USD: ['US$', 'Dólar'] };
const amt = (v, cur) => cur === 'BRL' ? money(v) : CUR[cur][0] + '\u00a0' + (v / 100).toLocaleString('pt-BR', cur === 'UYU' && Math.abs(v) >= 10000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rate = () => S.rates.find(x => x.id === 'mine') || S.rates.find(x => x.id === 'day');
const unitBRL = cur => { const q = rate(); return cur === 'BRL' ? 1 : !q ? 0 : cur === 'UYU' ? 1 / q.uyu : q.usd }; // quantos reais vale 1
const toBRL = (v, cur) => Math.round(v * unitBRL(cur || 'BRL'));
const fromBRL = (c, cur) => cur === 'BRL' ? c : unitBRL(cur) ? Math.round(c / unitBRL(cur)) : 0;
const also = (c, skip = 'BRL') => rate() ? '≈ ' + Object.keys(CUR).filter(k => k !== skip).map(k => amt(fromBRL(c, k), k)).join(' ou ') : '';
const pocket = (() => { try { return JSON.parse(localStorage.getItem('casa-moedas')) || {} } catch { return {} } })();
const curOf = k => CUR[pocket[k]] ? pocket[k] : 'BRL';
const setCur = (k, v) => { pocket[k] = v; try { localStorage.setItem('casa-moedas', JSON.stringify(pocket)) } catch { } };
// Botões de moeda ao lado de um campo de valor.
const curChips = (id, field, get, set) => { const v = get(); $(field).placeholder = CUR[v][0] + ' 0'; chips(id, Object.keys(CUR).map(k => [k, CUR[k][1]]), k => k === v, k => { if (!unitBRL(k)) return toast('A cotação ainda não carregou.'); set(k) });
  let out = $(id + '-v'); if (!out) { out = h('p', { class: 's', id: id + '-v', 'aria-live': 'polite' }); $(id).after(out); $(field).addEventListener('input', () => out.show()) }
  out.show = () => { const n = cents($(field).value); out.hidden = !n || !rate(); out.textContent = n ? also(toBRL(n, get()), get()) : '' }; out.show() };
// O que vai pro banco: centavos de real e, se for outra moeda, o valor original e o câmbio usado.
const worth = (v, cur) => cur === 'BRL' ? { c: v, cur, v, fx: 1 } : { c: toBRL(v, cur), cur, v, fx: unitBRL(cur) };
const original = e => e.cur && e.cur !== 'BRL' ? amt(e.v, e.cur) : '';
const p2 = n => String(n).padStart(2, '0');
const iso = (d = new Date()) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1) };
const plus = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d) };
const moveMonth = (m, n) => { const d = dt(m); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7) };
const monthName = m => { const d = dt(m), s = d.toLocaleDateString('pt-BR', { month: 'long' }); return s[0].toUpperCase() + s.slice(1) + (d.getFullYear() === new Date().getFullYear() ? '' : ' de ' + d.getFullYear()) };
const dayName = s => { const t = iso(); if (s === t) return 'Hoje'; if (s === plus(t, 1)) return 'Amanhã'; if (s === plus(t, -1)) return 'Ontem'; const x = dt(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return x[0].toUpperCase() + x.slice(1) };
const shortDay = s => dt(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

// Trocar de aba usa botões: o visualizador segura o toque em links internos (#aba).
const go = v => () => { location.hash = v };

/* estado */
let db, uid, me, other, started = false;
const S = { people: [], expenses: [], groceries: [], wishes: [], tasks: [], meals: [], prices: [], spend: [], bills: [], gifts: [], contas: [], extrato: [], rates: [], savings: [], contacts: [] };
const ui = { split: 'half', month: iso().slice(0, 7), wish: null, calM: iso().slice(0, 7), day: iso(), who: null, edit: null };
const food = { days: 7, meals: ['a', 'j'], people: 2, groups: ['frango', 'carne', 'peixe', 'ovo', 'graos', 'leite'], equip: ['forno', 'micro'] };
let foodTouched = false;
const mine = x => db.collection('data/users/' + uid + '/lists/' + x);
// Preço de cada ingrediente, por embalagem, em centavos de real pela cotação atual.
const priceMap = () => Object.fromEntries(Object.keys(FOOD.ING).map(i => { const p = S.prices.find(x => x.id === i); return [i, { off: p?.off, c: p?.v ? toBRL(p.v, p.cur) / (FOOD.perKg(i) ? 10 : 1) : p?.c || toBRL(FOOD.ING[i][3] * 100, 'UYU') / (FOOD.perKg(i) ? 10 : 1) }] }));
const thePlan = () => S.meals.find(x => x.id === 'plan');
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const strip = ({ id, ...rest }) => rest;

let toastT;
function toast(msg, undo) {
  const T = $('toast'); T.hidden = false; T.classList.toggle('up', !!document.querySelector('dialog[open]')); if (T.showPopover) { if (T.matches(':popover-open')) T.hidePopover(); T.showPopover() } // por cima de qualquer painel aberto
  T.firstChild.textContent = msg; const b = $('toast').lastChild; b.hidden = !undo;
  b.onclick = () => { $('toast').hidden = true; undo() };
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, undo ? 8000 : 4000);
}
async function save(fn, msg, undo) {
  try { await fn(); if (msg) toast(msg, undo); return true }
  catch (e) { toast(e?.code === 'quota_exceeded' ? 'O espaço do app encheu. Apague itens antigos.' : 'Não consegui salvar. Confira a internet e tente de novo.'); return false }
}
const remove = (col, x, msg) => save(() => col.doc(x.id).delete(), msg, () => save(() => col.doc(x.id).set(strip(x)), 'Voltou.'));
// Liga um formulário: trava o botão enquanto salva e só limpa os campos se deu certo.
function form(id, fn) {
  $(id).addEventListener('submit', async e => {
    e.preventDefault(); const b = $(id).querySelector('.go,button:not([type=button])'); if (b.disabled) return;
    b.disabled = true; try { if (await fn()) { $(id).querySelectorAll('input:not([type=date]):not([data-keep])').forEach(i => i.value = ''); shut(id) } } finally { b.disabled = false; draw() }
  });
}
// Os formulários abrem num painel por cima da tela e fecham sozinhos quando salvam.
const sheet = id => { drawForms(); $('dl-' + id).showModal(); if (id !== 'pf') $(id).querySelector('input').focus(); $('dl-' + id).scrollTop = 0 };
const shut = id => { const d = $('dl-' + id); if (d?.open) { d.close(); $('toast').classList.remove('up') } };
const need = (id, msg) => { toast(msg); $(id).focus(); return false };
const chips = (id, opts, on, pick) => paint(id, opts.map(([v, t]) => h('button', { type: 'button', id: id + '-' + v, 'aria-pressed': String(on(v)), onclick: () => { pick(v); draw() } }, t)));
const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];

/* desenhos */
const IC = {
  casa: 'M4 11 12 4l8 7v9H4zM10 20v-6h4v6', dois: 'M12 3v18M16 7H10a2.5 2.5 0 0 0 0 5h4a2.5 2.5 0 0 1 0 5H8', eu: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-9 16-9 16 0', mes: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5M9 15.5l2 2 4-4', cofre: 'M4 7h16v12H4zM4 11h16M15 15h2M7 7V4h10v3',
  carro: 'M3 4h3l2 11h10l2-8H7M9 18v2M17 18v2', preco: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500v.1', presente: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C7 9 7 4 9.500 4S12 9 12 9s0-5 2.500-5S17 9 12 9', garfo: 'M7 3v18M4 3v6h6V3M17 21V3c-3 2-3 8 0 10', onibus: 'M5 5h14v12H5zM5 11h14M8 17v3M16 17v3', celular: 'M7 3h10v18H7zM11 18h2', play: 'M4 5h16v14H4zM10 9v6l5-3z', saude: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z', troca: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', nota: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', tarefa: 'M4 4h16v16H4zM8 12l3 3 5-6', luz: 'M13 3 5 14h6l-1 7 8-11h-6z'
};
const ic = k => { const n = 'http://www.w3.org/2000/svg', s = document.createElementNS(n, 'svg'), q = document.createElementNS(n, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); q.setAttribute('d', IC[k] || k); s.append(q); return s };
const box = k => h('span', { class: 'ib' }, ic(k));
// Escolhe o desenho pelo nome do gasto.
const KIND = [['carro', /mercado|super|feira|hortifr|acougue|compra/], ['garfo', /padaria|pizza|lanche|restaur|almoco|jantar|cafe|ifood|pedidos|comida|bar\b|sorvete|hamb|mcdonald|burger|sushi/], ['onibus', /uber|onibus|taxi|passagem|gasolina|transporte|viagem|99/], ['play', /spotify|netflix|google|amazon|prime|disney|hbo|max\b|youtube|adobe|claude|icloud|apple|steam|jogo|assinatura/], ['celular', /celular|internet|antel|claro|vivo|tim\b|telefone|chip/], ['luz', /luz|energia|\bute\b|gas\b|agua|\bose\b/], ['saude', /farmacia|remedio|medic|dentista|saude/], ['casa', /aluguel|casa|condominio|movel|limpeza/], ['presente', /presente|festa|flor/]];
const kindOf = t => (KIND.find(k => k[1].test(norm(t || ''))) || ['nota'])[0];

/* contas da casa */
const owed = e => e.split === 'half' ? Math.floor(e.c / 2) : e.c;
const share = (e, w) => e.kind === 'pay' ? 0 : e.by === w ? e.c - owed(e) : owed(e);
const balance = () => S.expenses.reduce((t, e) => t + (e.by === me ? 1 : -1) * owed(e), 0); // positivo: a outra pessoa me deve
const recent = (a, b) => b.date.localeCompare(a.date) || b.at - a.at;
const addExpense = (w, what) => db.collection('expenses').doc(newId()).set({ ...w, what, split: 'half', kind: 'exp', by: me, date: iso(), at: Date.now() });

function drawBalance(id, full) {
  const b = balance();
  paint(id, b === 0 && box('tarefa'), h('h2', {}, b === 0 ? 'Vocês estão quites' : b > 0 ? NAME[other] + ' te deve' : 'Você deve ' + of('pr', other)),
    b !== 0 && h('p', { class: 'sum' }, money(Math.abs(b))), h('p', { class: 's' }, b === 0 ? 'Ninguém deve nada pra ninguém.' : also(Math.abs(b))),
    full && b !== 0 && h('button', { class: 'go', id: 'settle', onclick: e => { e.currentTarget.disabled = true; settle() } }, b > 0 ? NAME[other] + ' já me pagou' : 'Já paguei ' + of('', other)),
    !full && h('button', { class: 'line', id: 'toHouse', onclick: go('casa') }, 'Ver contas da casa'));
}
function settle() {
  const b = balance(), id = newId(), ref = db.collection('expenses').doc(id);
  if (b) save(() => ref.set({ c: Math.abs(b), what: 'Acerto', split: 'other', kind: 'pay', by: b > 0 ? other : me, date: iso(), at: Date.now() }), 'Acerto anotado.', () => save(() => ref.delete(), 'Acerto desfeito.')).then(ok => ok || draw());
}
function drawHouse() {
  drawBalance('cBal', true);
  const byM = {}; for (const e of [...S.expenses].sort(recent)) (byM[e.date.slice(0, 7)] ||= []).push(e);
  const ms = Object.keys(byM);
  paint('cList', ms.length ? ms.map(m => h('div', { style: 'display:grid;gap:8px;margin-bottom:18px' },
    h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px' }, h('h2', {}, monthName(m)), h('b', {}, money(byM[m].reduce((t, e) => t + (e.kind === 'pay' ? 0 : e.c), 0)))),
    h('div', { class: 'list' }, byM[m].map(e => h('button', { class: 'it', id: 'e-' + e.id, onclick: () => openEdit(e, 'expenses') },
      box(e.kind === 'pay' ? 'troca' : kindOf(e.what)), h('span', { class: 'g' }, h('b', {}, e.what || (e.kind === 'pay' ? 'Pagamento' : 'Gasto')), h('span', { class: 's' }, (e.by === me ? 'Você pagou' : NAME[e.by] + ' pagou') + (e.kind === 'pay' ? e.by === me ? ' pra ' + NAME[other] : ' pra você' : '') + ', ' + shortDay(e.date) + (original(e) ? ', ' + original(e) : ''))),
      h('span', { class: 'v' }, money(e.c), e.kind !== 'pay' && h('span', { class: 's' }, share(e, me) ? 'sua parte ' + money(share(e, me)) : 'tudo ' + of('d', other))))))))
    : [h('h2', {}, 'Nenhuma conta dividida ainda'), h('p', {}, 'Toque em Adicionar gasto, digite o valor, e o app divide.')]);
}

/* editar um gasto */
function openEdit(x, where) {
  ui.edit = { x, where, by: x.by, split: x.split, cur: x.cur || 'BRL' };
  $('xv').value = plain(x.v ?? x.c); $('xd').value = x.what || ''; $('xt').value = x.date; $('xShared').hidden = where !== 'expenses' || x.kind === 'pay'; drawEdit(); $('dx').showModal();
}
function drawEdit() {
  const e = ui.edit; if (!e) return;
  curChips('xCur', 'xv', () => e.cur, k => e.cur = k);
  chips('xBy', [['h', NAME.h], ['c', NAME.c]], v => e.by === v, v => e.by = v);
  const o = e.by === 'h' ? 'c' : 'h'; chips('xSp', [['half', 'Metade cada'], ['other', 'Tudo ' + of('d', o)]], v => e.split === v, v => e.split = v);
}
const editCol = () => ui.edit.where === 'expenses' ? db.collection('expenses') : mine('spend');

/* só minhas */
const billIn = (b, m) => b.from <= m && (!b.until || m <= b.until);
const billC = (b, m) => b.paid?.[m] || (b.cur && b.cur !== 'BRL' && toBRL(b.v, b.cur)) || b.c;
function drawMine() {
  const m = ui.month, bills = S.bills.filter(b => billIn(b, m)).sort((a, b) => a.day - b.day), sp = S.spend.filter(s => s.date.startsWith(m)).sort(recent);
  const parts = [['Contas fixas', bills.reduce((t, b) => t + billC(b, m), 0), '#421115'], ['Gastos só meus', sp.reduce((t, s) => t + s.c, 0), '#8c6b70'], ['Minha parte da casa', S.expenses.filter(e => e.date.startsWith(m)).reduce((t, e) => t + share(e, me), 0), '#e1e1bd']];
  const tot = parts.reduce((t, p) => t + p[1], 0);
  $('mName').textContent = monthName(m);
  paint('mSum', h('p', { class: 'sum' }, money(tot)), h('p', { class: 's' }, tot > 0 ? also(tot) : ''), h('div', { class: 'meter', style: 'margin:12px 0', 'aria-hidden': 'true' }, tot > 0 && parts.map(p => h('i', { style: `width:${p[1] / tot * 100}%;background:${p[2]}` }))),
    h('div', { class: 'key' }, parts.map(p => h('div', {}, h('i', { style: 'background:' + p[2] }), h('span', {}, p[0]), h('span', {}, money(p[1]))))));
  paint('mSpend', sp.length ? h('div', { class: 'list' }, sp.map(s => h('button', { class: 'it', id: 's-' + s.id, onclick: () => openEdit(s, 'spend') }, box(kindOf(s.what)), h('span', { class: 'g' }, h('b', {}, s.what || 'Gasto'), h('span', { class: 's' }, (original(s) ? original(s) + ', ' : '') + shortDay(s.date))), h('span', { class: 'v' }, money(s.c))))) : h('p', { class: 'none' }, 'Nada anotado neste mês.'));
  drawBank(m);
}
// Pagamentos de todo mês: S.bills são só meus; S.contas são da casa, os dois veem e, quando pagas, viram gasto dividido por 2.
const paysOf = m => [...S.contas.map(b => ({ ...b, casa: true })), ...S.bills].filter(b => billIn(b, m)).sort((a, b) => a.day - b.day);
const payRef = b => b.casa ? db.collection('contas').doc(b.id) : mine('bills').doc(b.id);
const payDoc = ({ id, casa, ...rest }) => rest;
const dueDate = (b, m) => m + '-' + String(Math.min(b.day, new Date(+m.slice(0, 4), +m.slice(5), 0).getDate())).padStart(2, '0');
async function payBill(b, m, on) {
  const c = billC(b, m), exp = db.collection('expenses').doc('conta-' + b.id + '-' + m);
  if (b.casa) { if (on) await exp.set({ c, cur: b.cur, v: b.v, fx: b.cur === 'BRL' ? 1 : unitBRL(b.cur) || b.fx, what: b.name, split: 'half', kind: 'exp', by: me, date: m === iso().slice(0, 7) ? iso() : dueDate(b, m), at: Date.now() }); else await exp.delete() }
  await payRef(b).update({ paid: { [m]: on ? c : 0 }, ...(b.casa && { quem: { [m]: on ? me : '' } }) });
}
function drawPays() {
  const m = ui.month, all = paysOf(m), due = all.filter(b => !b.paid?.[m]), paid = all.filter(b => b.paid?.[m]), sum = l => l.reduce((t, b) => t + billC(b, m), 0), today = iso();
  const row = b => {
    const on = !!b.paid?.[m], d = dueDate(b, m), late = !on && d < today, when = on ? 'paga' + (b.casa && b.quem?.[m] ? b.quem[m] === me ? ' por você' : ' por ' + NAME[b.quem[m]] : '') : late ? 'venceu dia ' + b.day : d === today ? 'vence hoje' : 'vence dia ' + b.day;
    return h('div', { class: 'it' + (on ? ' off' : '') },
      h('button', { class: 'ck', id: 'b-' + b.id, role: 'checkbox', 'aria-checked': String(on), 'aria-label': b.name + ' paga', onclick: () => save(() => payBill(b, m, !on), on ? 'Voltou pra lista de contas a pagar.' : b.casa ? 'Paga e dividida por 2.' : 'Paga.', () => save(() => payBill(b, m, on))) }),
      h('span', { class: 'g' }, h('b', {}, b.name), h('span', { class: 's' }, (b.casa ? 'Da casa, ' : '') + (original(b) ? original(b) + ', ' : ''), late ? h('b', {}, when) : when)), h('span', { class: 'v' }, money(billC(b, m))),
      h('button', { class: 'x', 'aria-label': 'Tirar ' + b.name, onclick: () => {
        const until = moveMonth(m, -1), put = () => save(() => payRef(b).set(payDoc(b)), 'Voltou.');
        until < b.from ? save(() => payRef(b).delete(), 'Conta apagada.', put) : save(() => payRef(b).update({ until }), 'Não aparece mais a partir deste mês.', put);
      } }, '×'));
  };
  $('yName').textContent = monthName(m);
  paint('ySum', h('p', { class: 'sum' }, money(sum(due))), h('p', { class: 's' }, due.length ? `Falta pagar. Já foram ${money(sum(paid))} de ${money(sum(all))}.` : all.length ? `Tudo pago: ${money(sum(all))}.` : 'Nenhuma conta neste mês.'));
  paint('yDue', due.length ? h('div', { class: 'list' }, due.map(row)) : h('p', { class: 'none' }, all.length ? 'Nada pra pagar.' : 'Internet, celular, assinaturas: adicione uma vez e ela volta todo mês.'));
  $('yPaidBox').hidden = !paid.length; paint('yPaid', h('div', { class: 'list' }, paid.map(row)));
}
// Extrato do banco, um documento por ano: lanc = [dia, nome, centavos, tipo]. Fica fora da soma de cima, pra não contar duas vezes.
// Com o campo opcional grupos = [{ nome, tipos: [[tipo, rótulo]] }], os gastos aparecem em seções; aí só o tipo 'ent' conta como entrada, e o que não está em nenhum grupo (fora = [[tipo, rótulo]]) não conta como gasto.
const BANK = { ent: 'Recebido de outras pessoas', eu: 'Da minha outra conta', par: 'Entre nós dois', conv: 'Trocado pra gastar em peso e dólar', ass: 'Assinaturas e apps', cel: 'Celular', env: 'Outros pagamentos' };
function drawBank(m) {
  const x = S.extrato.find(e => e.id === m.slice(0, 4)); for (const i of ['mBank', 'mYear', 'mPlan']) $(i).hidden = !x; if (!x) return;
  const of = k => x.lanc.filter(l => l[0].startsWith(k)), sum = l => l.reduce((t, i) => t + i[2], 0), G = x.grupos, kinds = G && new Set(G.flatMap(g => g.tipos.map(t => t[0]))), l = of(m);
  const inn = l => sum(l.filter(i => G ? i[3] === 'ent' : i[2] > 0 && i[3] !== 'conv' && i[3] !== 'ass')), out = l => G ? -sum(l.filter(i => kinds.has(i[3]))) : inn(l) - sum(l);
  const row = (a, b, c) => h('div', { class: 'it' }, h('span', { class: 'g' }, h('b', {}, a), b && h('span', { class: 's' }, b)), h('span', { class: 'v' }, c)), sign = c => (c > 0 ? '+ ' : c < 0 ? '− ' : '') + money(Math.abs(c));
  const lines = (l, ts, f) => ts.map(k => [k[1], sum(l.filter(i => i[3] === k[0])), l.filter(i => i[3] === k[0]).length]).filter(t => t[2]).map(t => row(t[0], t[2] === 1 ? '1 vez' : t[2] + ' vezes', f(t[1])));
  const groups = l => { const all = out(l) || 1; return G.map(g => { const v = -sum(l.filter(i => g.tipos.some(t => t[0] === i[3]))); return v ? [h('h3', { style: 'margin-top:18px' }, `${g.nome}: ${money(v)} (${Math.round(v / all * 100)}%)`), h('div', { class: 'list' }, lines(l, g.tipos, c => c > 0 ? sign(c) : money(-c)))] : null }) };
  const aside = l => { const r = lines(l, x.fora || [], sign); return r.length ? [h('h3', { style: 'margin-top:18px' }, 'Fora da conta de gastos'), h('div', { class: 'list' }, r)] : null };
  const open = $('mBank').querySelector('details')?.open, det = x.peso?.[m];
  paint('mBank', h('h2', {}, 'Extrato da ' + x.banco), l.length ? h('div', {}, h('div', { class: 'list' }, row('Entrou', '', money(inn(l))), row(G ? 'Gastou' : 'Saiu', '', money(out(l)))),
    G ? [groups(l), aside(l)].flat(9) : [h('h3', { style: 'margin-top:18px' }, 'Por tipo'), h('div', { class: 'list' }, lines(l, Object.entries(BANK), sign))],
    det && [h('h3', { style: 'margin-top:18px' }, 'No que foram os pesos'), h('div', { class: 'list' }, det.map(t => row(t[0], t[2] === 1 ? '1 vez' : t[2] + ' vezes', money(t[1]))))],
    h('details', { style: 'margin-top:14px', open: open || null }, h('summary', {}, 'Ver as ' + l.length + ' movimentações'), h('div', { class: 'list' }, l.map(i => row(i[1], shortDay(i[0]), sign(i[2])))))) : h('p', { class: 'none' }, 'Sem movimentações neste mês.'));
  const ms = Array.from({ length: 12 }, (_, i) => x.id + '-' + String(i + 1).padStart(2, '0')).map(k => { return [k, inn(of(k)), out(of(k))] }), top = Math.max(1, ...ms.flatMap(a => [a[1], a[2]]));
  paint('mYear', h('h2', {}, 'O ano de ' + x.id), h('p', { class: 's' }, `Entrou ${money(ms.reduce((t, a) => t + a[1], 0))} e ${G ? 'você gastou' : 'saiu'} ${money(ms.reduce((t, a) => t + a[2], 0))}.`),
    h('div', { class: 'key', style: 'margin:10px 0' }, [['#8c6b70', 'Entrou'], ['#421115', G ? 'Gastou' : 'Saiu']].map(k => h('div', {}, h('i', { style: 'background:' + k[0] }), h('span', {}, k[1])))),
    h('div', { class: 'ano' }, ms.map(a => h('button', { 'aria-label': `${monthName(a[0])}: entrou ${money(a[1])}, ${G ? 'gastou' : 'saiu'} ${money(a[2])}`, 'aria-pressed': String(a[0] === m), onclick: () => { ui.month = a[0]; draw() } }, h('span', { class: 'bs' }, h('i', { style: `height:${a[1] / top * 100}%;background:#8c6b70` }), h('i', { style: `height:${a[2] / top * 100}%;background:#421115` })), monthName(a[0]).slice(0, 3)))),
    G && [groups(x.lanc), aside(x.lanc)].flat(9), x.notas?.length > 0 && G && h('h3', { style: 'margin-top:18px' }, 'Onde dá pra economizar'),
    (x.notas || []).map(n => h('p', { style: 'margin-top:10px' }, n)));
  const p = x.plano; $('mPlan').hidden = !p; if (p) paint('mPlan', h('h2', {}, 'Como separar o dinheiro'), h('p', { class: 's' }, `Pra um mês de ${money(p.base)}. Se entrar mais ou menos, vale a porcentagem.`),
    h('div', { class: 'list' }, p.partes.map(t => row(t[0], t[2], t[1] + '% · ' + money(Math.round(p.base * t[1] / 100))))));
}

/* mercado */
function drawMarket() {
  const g = [...S.groceries].sort((a, b) => a.done - b.done || a.at - b.at), done = g.filter(x => x.done).length;
  paint('gList', g.length ? [h('h2', {}, g.length === done ? 'Tudo no carrinho' : 'Falta pegar ' + (g.length - done)), h('div', { class: 'list' }, g.map(x => h('div', { class: 'it' + (x.done ? ' off' : '') },
    h('button', { class: 'ck', id: 'g-' + x.id, role: 'checkbox', 'aria-checked': String(!!x.done), 'aria-label': x.name, onclick: () => save(() => db.collection('groceries').doc(x.id).update({ done: !x.done })) }),
    h('span', { class: 'g' }, h('b', {}, x.name), h('span', { class: 's' }, x.plan ? 'Do cardápio' : x.by === me ? 'Você pediu' : NAME[x.by] + ' pediu')),
    h('button', { class: 'x', 'aria-label': 'Tirar ' + x.name, onclick: () => remove(db.collection('groceries'), x, 'Tirei da lista.') }, '×'))))]
    : [h('h2', {}, 'A lista está vazia'), h('p', {}, 'Escreva vários itens de uma vez, separados por vírgula.')]);
  // Quanto a lista deve custar: itens do cardápio pela quantidade, os outros por uma unidade do preço com o mesmo nome.
  const P = priceMap(), plan = thePlan(), b = plan ? FOOD.basket(plan.slots, plan.people) : {}, mk = market(); let est = 0, miss = 0;
  for (const x of g.filter(x => !x.done)) { const i = x.plan && x.id.slice(5), m = !i && mk.find(m => norm(m.name) === norm(x.name)); if (i && b[i]) est += FOOD.packs(i, b[i]) * P[i].c; else if (m) est += toBRL(m.raw || m.v, 'UYU'); else miss++ }
  est = Math.round(est); $('gEst').hidden = !est || !rate();
  if (est) paint('gEst', h('h2', {}, 'A lista deve dar'), h('p', { class: 'sum' }, amt(fromBRL(est, 'UYU'), 'UYU')), h('p', { class: 'mid' }, money(est) + ' ou ' + amt(fromBRL(est, 'USD'), 'USD')), miss > 0 && h('p', { class: 's' }, miss === 1 ? 'Falta somar 1 item sem preço na aba Preços.' : `Falta somar ${miss} itens sem preço na aba Preços.`));
  $('gc2').hidden = !done; curChips('gCur', 'gt', () => curOf('g'), k => setCur('g', k));
}
const clearDone = async () => { for (const x of S.groceries.filter(x => x.done)) await db.collection('groceries').doc(x.id).delete() };

/* desejos */
function drawWishes() {
  const t = ui.wish || me, ws = S.wishes.filter(w => w.for === t).sort((a, b) => (a.got ? 1 : 0) - (b.got ? 1 : 0) || b.at - a.at), theirs = t === other, col = db.collection('wishes');
  chips('wTabs', [[me, 'Meus'], [other, of('D', other)], ['casa', 'Pra casa']], v => v === t, v => ui.wish = v);
  $('wAdd').hidden = theirs;
  paint('wList', theirs && h('p', { class: 's' }, 'Marcar “Vou dar” é segredo: só você vê.'), ws.length ? h('div', { class: 'list' }, ws.map(w => {
    let link; try { const u = new URL(w.url); if (u.protocol === 'https:') link = u } catch { }
    const gift = S.gifts.some(g => g.id === w.id);
    return h('div', { class: 'it' + (w.got ? ' off' : '') }, h('span', { class: 'g' }, h('b', {}, w.name), h('span', { class: 's' }, [w.c && (original(w) ? original(w) + ' (' + money(toBRL(w.v, w.cur)) + ')' : money(w.c)), w.note].filter(Boolean).join(', ')),
      !w.got && w.promo?.pct > 0 && h('b', { class: 's' }, `Em promoção: −${w.promo.pct}%, ` + (w.v ? amt(Math.round(w.v * (100 - w.promo.pct) / 100), w.cur || 'BRL') : amt(w.promo.por, CUR[w.promo.cur] ? w.promo.cur : 'UYU'))),
      link && h('div', { class: 's' }, h('a', { href: link.href, target: '_blank', rel: 'noopener' }, link.hostname.replace(/^www\./, '')))),
      theirs ? !w.got && h('button', { id: 'w-' + w.id, class: gift ? 'go' : 'line', style: 'width:auto;flex:none', 'aria-pressed': String(gift), onclick: () => save(() => gift ? mine('gifts').doc(w.id).delete() : mine('gifts').doc(w.id).set({ at: Date.now() }), gift ? 'Desmarcado.' : 'Guardado em segredo.') }, gift ? 'Vou dar ✓' : 'Vou dar')
        : [h('button', { id: 'w-' + w.id, class: 'line', style: 'flex:none', onclick: () => save(() => col.doc(w.id).update({ got: !w.got })) }, w.got ? 'Voltar' : 'Já tenho'), h('button', { class: 'x', 'aria-label': 'Tirar ' + w.name, onclick: () => remove(col, w, 'Tirei da lista.') }, '×')]);
  })) : h('h2', {}, theirs ? NAME[other] + ' ainda não adicionou nada aqui' : 'Nada por aqui ainda'));
}

/* agenda */
const isFor = (t, w) => t.for === w || t.for === 'both';
const isNew = t => t.by !== me && isFor(t, me) && !t.seen?.[me] && !t.done?.[me];
const finished = t => t.for === 'both' ? t.done?.h && t.done?.c : t.done?.[t.for];
const byTime = (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || a.at - b.at;
const emailOf = w => S.people.find(p => p.who === w)?.email || '';
function gcal(t) {
  const d = t.date.replace(/-/g, ''); let dates = d + '/' + plus(t.date, 1).replace(/-/g, '');
  if (t.time) { const [H, M] = t.time.split(':').map(Number), e = dt(t.date); e.setHours(H, M + 30); dates = d + 'T' + p2(H) + p2(M) + '00/' + iso(e).replace(/-/g, '') + 'T' + p2(e.getHours()) + p2(e.getMinutes()) + '00' }
  const q = new URLSearchParams({ action: 'TEMPLATE', text: t.what, dates, ctz: 'America/Montevideo' }), mail = isFor(t, other) && emailOf(other); if (mail) q.set('add', mail);
  return 'https://calendar.google.com/calendar/render?' + q;
}
const phoneOf = w => S.contacts.find(x => x.id === w)?.phone || '';
// Aceita número do Uruguai (09x xxx xxx) e do Brasil (DDD + número), com ou sem o código do país.
const phone = s => { const d = s.replace(/\D/g, ''); return /^09\d{7}$/.test(d) ? '598' + d.slice(1) : /^598\d{8}$/.test(d) || /^55\d{10,11}$/.test(d) ? d : /^[1-9]\d{9,10}$/.test(d) ? '55' + d : '' };
const zapText = t => (`${NAME[other]}, tem uma coisa pra você: ${t.what}, dia ${shortDay(t.date)}${t.time ? ' às ' + t.time : ''}. Está na agenda do nosso app.`);
const zap = t => 'https://wa.me/' + phoneOf(other) + '?text=' + encodeURIComponent(zapText(t));
function openZap(t) { ui.zap = t; $('dwT').textContent = 'Avisar ' + of('', other) + '?'; $('dwM').textContent = zapText(t); $('dwL').href = zap(t); $('dwP').hidden = !!phoneOf(other); $('dwN').textContent = `WhatsApp ${of('d', other)}, só na primeira vez`; if (!$('dw').open) $('dw').showModal() }
function taskRow(t, full) {
  const mineT = isFor(t, me), key = mineT ? me : other, done = !!t.done?.[key], col = db.collection('tasks');
  const who = t.for === 'both' ? 'Vocês dois' : t.for === me ? 'Você' : NAME[t.for];
  return h('div', { class: 'it' + (finished(t) ? ' off' : ''), style: full && 'align-items:start' },
    h('button', { class: 'ck', id: (full ? 't-' : 'ht-') + t.id, role: 'checkbox', 'aria-checked': String(done), 'aria-label': t.what + ' feito', onclick: () => save(() => col.doc(t.id).update({ done: { [key]: !done }, ...(mineT ? { seen: { [me]: true } } : {}) })) }),
    h('span', { class: 'g' }, h('b', {}, t.what), h('span', { class: 's' }, [who, t.time, t.for === 'both' && t.done?.[other] && !finished(t) && NAME[other] + ' já fez'].filter(Boolean).join(', ')),
      full && !finished(t) && h('div', { class: 'links' }, isFor(t, other) && h('a', { href: zap(t), target: '_blank', rel: 'noopener' }, 'Avisar no WhatsApp'), h('a', { href: gcal(t), target: '_blank', rel: 'noopener' }, 'Google Agenda'))),
    full && h('button', { class: 'x', 'aria-label': 'Tirar ' + t.what, onclick: () => remove(col, t, 'Tirei da agenda.') }, '×'));
}
function drawAgenda() {
  const m = ui.calM, first = dt(m), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), cells = [];
  $('aName').textContent = monthName(m);
  for (const d of ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']) cells.push(h('span', { 'aria-hidden': 'true' }, d));
  for (let i = 0; i < first.getDay(); i++) cells.push(h('span'));
  for (let i = 1; i <= n; i++) {
    const day = m + '-' + p2(i), ts = S.tasks.filter(t => t.date === day && !finished(t));
    cells.push(h('button', { id: 'c-' + day, class: day === iso() ? 'now' : '', 'aria-pressed': String(day === ui.day), 'aria-label': dayName(day) + (ts.length ? ', ' + ts.length + (ts.length > 1 ? ' tarefas' : ' tarefa') : ''), onclick: () => { ui.day = day; $('td').value = day; draw() } }, String(i),
      h('u', {}, ts.some(t => isFor(t, 'h')) && h('i'), ts.some(t => isFor(t, 'c')) && h('i', { class: 'k' }))));
  }
  paint('aCal', cells);
  const here = S.tasks.filter(t => t.date === ui.day).sort(byTime); $('aDay').textContent = dayName(ui.day);
  paint('aList', here.length ? h('div', { class: 'list' }, here.map(t => taskRow(t, true))) : h('p', { class: 'none' }, 'Nada marcado.'));
  const next = S.tasks.filter(t => t.date > iso() && t.date !== ui.day && !finished(t)).sort(byTime).slice(0, 12), late = S.tasks.filter(t => t.date < iso() && t.date !== ui.day && !finished(t)).sort(byTime);
  const group = (a, name) => { const g = {}; for (const t of a) (g[t.date] ||= []).push(t); return Object.keys(g).map(d => h('div', { class: 'day' }, h('h3', {}, name + dayName(d)), g[d].map(t => taskRow(t, true)))) };
  paint('aNextL', next.length + late.length ? [group(late, 'Atrasado: '), group(next, '')].flat() : h('p', { class: 'none' }, 'Nada nos próximos dias.'), h('div', { class: 'key s', style: 'margin-top:14px' }, h('div', {}, h('i', { class: 'w' }), NAME.h), h('div', {}, h('i', { class: 'w k' }), NAME.c)));
}

/* refeições */
const budgetOf = p => p.cur && p.cur !== 'BRL' ? toBRL(p.v, p.cur) : p.budget;
const MEAL = { c: 'Café', a: 'Almoço', j: 'Jantar' };
function drawFood() {
  const p = thePlan(), P = priceMap();
  if (p && !foodTouched) { for (const k of ['days', 'people']) food[k] = p[k]; for (const k of ['meals', 'groups', 'equip']) food[k] = [...p[k]] }
  const set = (k, v) => { foodTouched = true; food[k] = v };
  chips('pDays', [[1, 'Hoje'], [7, 'Semana'], [30, 'Mês']], v => food.days === v, v => set('days', v));
  chips('pMeals', Object.entries(MEAL), v => food.meals.includes(v), v => { const n = toggle(food.meals, v); set('meals', ['c', 'a', 'j'].filter(x => n.includes(x))) });
  chips('pPeople', [[1, 'Uma pessoa'], [2, 'Nós dois']], v => food.people === v, v => set('people', v));
  chips('pGroups', Object.entries(FOOD.GROUPS), v => food.groups.includes(v), v => set('groups', toggle(food.groups, v)));
  chips('pEquip', Object.entries(FOOD.EQUIP), v => food.equip.includes(v), v => set('equip', toggle(food.equip, v)));
  if (p?.cur && !pocket.p) pocket.p = p.cur; curChips('pCur', 'pb', () => curOf('p'), k => setCur('p', k)); const ok = p && rate();
  $('pAdd').className = (ok ? 'line' : 'go') + ' add'; $('pAdd').textContent = ok ? 'Montar outro cardápio' : 'Montar cardápio'; $('pNone').hidden = ok;
  if (!ok) paint('pNone', h('h2', {}, 'Nenhum cardápio ainda'), h('p', {}, 'Diga quanto dá pra gastar e o que pode ter. O app escolhe as receitas e manda os ingredientes pra lista de mercado.'));
  $('pOut').hidden = !ok; if (!ok) return;
  const b = FOOD.basket(p.slots, p.people), c = FOOD.cost(b, P), pc = p.cur || 'BRL', lim = budgetOf(p), over = c > lim, inCur = x => amt(fromBRL(x, pc), pc), open = new Set([...document.querySelectorAll('#pOut details[open]')].map(d => d.id));
  const days = {}; p.slots.forEach((s, k) => (days[plus(p.start, s.d)] ||= []).push([s, k]));
  const row = ([s, k]) => { const r = FOOD.byId[s.r]; if (!r) return null; return h('div', { class: 'it', style: 'align-items:start' },
    h('details', { class: 'g', id: 'd-' + k, open: open.has('d-' + k) }, h('summary', {}, r.name, h('span', { class: 's', style: 'display:block' }, MEAL[s.m] + ', ' + r.min + ' min')), h('ul', {}, Object.keys(r.ing).map(i => { const q = r.ing[i] * p.people, u = FOOD.ING[i][1]; return h('li', {}, FOOD.ING[i][0] + ': ' + (q === 0.5 ? 'meia' : String(+q.toFixed(2)).replace('.', ',')) + ' ' + u) })), h('p', {}, r.how)),
    h('button', { class: 'txt', id: 'sw-' + k, 'aria-label': 'Trocar ' + r.name, onclick: () => { const n = FOOD.swap({ ...p, budget: lim }, k, P); if (!n) return toast('Não há outra receita com o que está marcado.'); save(() => db.doc('meals/plan').update({ slots: p.slots.map((x, i) => i === k ? { ...x, r: n } : x) })) } }, 'Trocar')) };
  const ds = Object.keys(days), today = iso(), ahead = ds.filter(d => d >= today), past = ds.filter(d => d < today);
  const block = d => h('div', { class: 'day' }, h('h3', {}, dayName(d)), days[d].map(row));
  paint('pOut', h('h2', {}, over ? 'Passou ' + inCur(c - lim) + ' do orçamento' : 'Cabe no orçamento'), h('p', { class: 'sum' }, inCur(c)), h('p', { class: 's' }, also(c, pc)),
    h('div', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, c / lim * 100)}%;background:var(--ink)` })),
    h('p', { class: 's' }, `De ${inCur(lim)} pra ${p.days === 1 ? 'um dia' : p.days === 7 ? 'uma semana' : '30 dias'}, com os preços da aba Preços e embalagens inteiras. Sal, óleo, alho e temperos ficam por fora.`),
    h('button', { class: 'go', id: 'toList', onclick: async e => { const t = e.currentTarget; t.disabled = true; await planToList(b); t.disabled = false } }, 'Adicionar ingredientes na lista de mercado'),
    ahead.map(block), past.length > 0 && h('details', { id: 'd-past', open: open.has('d-past') }, h('summary', {}, 'Dias que já passaram'), past.map(block)));
}
async function planToList(b) {
  const col = db.collection('groceries'), ids = Object.keys(b);
  await save(async () => {
    for (const x of S.groceries.filter(x => x.plan && !x.done && !ids.includes(x.id.slice(5)))) await col.doc(x.id).delete();
    let at = Date.now(); for (const i of ids) await col.doc('plan-' + i).set({ name: FOOD.ING[i][0] + ', ' + FOOD.amount(i, FOOD.packs(i, b[i])), by: me, done: false, plan: true, at: at++ });
  }, ids.length + ' itens na lista de mercado.');
}
function openPrices() {
  const P = priceMap();
  $('dpL').replaceChildren(...Object.entries(FOOD.ING).sort((a, b) => a[1][0].localeCompare(b[1][0], 'pt-BR')).map(([i, [n]]) => {
    const ck = h('button', { type: 'button', class: 'ck', role: 'checkbox', 'aria-checked': String(!P[i].off), 'aria-label': 'Usar ' + n, onclick: () => { const on = ck.getAttribute('aria-checked') === 'true'; ck.setAttribute('aria-checked', String(!on)); putPrice(i, { off: on }) } });
    return h('div', { class: 'it' }, ck, h('span', { class: 'g' }, n));
  }));
  $('dp').showModal();
}

/* preços do mercado */
const putPrice = (i, x) => save(() => db.doc('prices/' + i).set({ ...strip(S.prices.find(p => p.id === i) || {}), ...x }));
function market() {
  const own = S.prices.filter(p => p.name).map(p => ({ id: p.id, name: p.name, unit: p.unit || '', own: true }));
  return [...Object.entries(FOOD.ING).map(([id, [name, , , ars, , src]]) => ({ id, name, unit: FOOD.perKg(id) ? '1 kg' : FOOD.amount(id, 1), ars, src })), ...Object.entries(FOOD.MORE).map(([id, [name, unit, ars]]) => ({ id, name, unit, ars, src: 1 })), ...own]
    .map(x => { const p = S.prices.find(p => p.id === x.id), kg = p?.c && !p.v && FOOD.ING[x.id] && FOOD.perKg(x.id) ? 10 : 1; return { ...x, mine: !!(p?.v || p?.c), v: p?.v ? fromBRL(toBRL(p.v, p.cur), 'UYU') : p?.c ? fromBRL(p.c * kg, 'UYU') : x.ars * 100, raw: p?.cur === 'UYU' ? p.v : 0 } }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function drawPrices(force) {
  if (!force && $('mkL').contains(document.activeElement)) return; // não mexe no campo que está sendo digitado
  const q = norm($('ps').value.trim()), list = market().filter(x => norm(x.name).includes(q));
  const conv = v => rate() ? money(toBRL(v, 'UYU')) + ', ' + amt(fromBRL(toBRL(v, 'UYU'), 'USD'), 'USD') : '';
  $('mkL').replaceChildren(...(list.length ? list.map(x => {
    const v = x.raw || x.v, out = h('span', { class: 's' }, conv(v)), src = h('span', { class: 's src' }, x.mine ? 'preço de vocês' : x.src ? 'SIPC' : 'estimativa');
    return h('div', { class: 'pr' }, h('span', {}, h('b', {}, x.name), ' ', h('span', { class: 's' }, x.unit), h('br'), out, h('br'), src),
      h('label', { class: 's' }, '$U', h('input', { inputmode: 'decimal', 'aria-label': 'Preço em pesos: ' + x.name, value: v >= 10000 ? String(Math.round(v / 100)) : plain(v), oninput: e => { const n = cents(e.target.value); out.textContent = n ? conv(n) : '' }, onchange: async e => { const n = cents(e.target.value); if (!n) { e.target.value = plain(v); out.textContent = conv(v); return } if (await putPrice(x.id, { v: n, cur: 'UYU' })) src.textContent = 'preço de vocês' } })),
      h('button', { class: 'x', 'aria-label': x.own ? 'Tirar ' + x.name : 'Adicionar ' + x.name + ' na lista de mercado', onclick: () => x.own ? remove(db.collection('prices'), S.prices.find(p => p.id === x.id), 'Tirei dos preços.').then(() => drawPrices(true)) : save(() => db.collection('groceries').doc(newId()).set({ name: x.name, by: me, done: false, at: Date.now() }), x.name + ' na lista de mercado.') }, x.own ? '×' : ic('carro')));
  }) : [h('p', { class: 'none' }, 'Nenhum produto com esse nome. Dá pra adicionar no botão abaixo.')]));
}

/* economias: as duas pessoas veem tudo */
const signed = x => x.kind === 'out' ? -x.v : x.v;
function drawSavings() {
  const all = S.savings, m = iso().slice(0, 7), total = a => a.reduce((t, x) => t + toBRL(signed(x), x.cur), 0), month = a => a.filter(x => x.date.startsWith(m));
  const by = a => Object.keys(CUR).map(k => [k, a.filter(x => x.cur === k).reduce((t, x) => t + signed(x), 0)]).filter(x => x[1]);
  paint('vSum', h('h2', {}, 'Nós dois temos'), h('p', { class: 'sum' }, money(total(all))), h('p', { class: 's' }, also(total(all))),
    h('p', {}, h('b', {}, money(total(month(all)))), ' neste mês'),
    h('div', { class: 'two' }, [me, other].map(w => { const a = all.filter(x => x.by === w); return h('div', {}, h('h3', {}, w === me ? 'Você' : NAME[w]), h('p', { class: 'mid' }, money(total(a))), h('p', { class: 's' }, money(total(month(a))) + ' neste mês'), by(a).some(x => x[0] !== 'BRL') && h('p', { class: 's' }, 'Em ' + by(a).map(x => amt(x[1], x[0])).join(' + '))) })));
  const g = {}; for (const x of [...all].sort(recent)) (g[x.date.slice(0, 7)] ||= []).push(x);
  paint('vList', Object.keys(g).map(k => h('div', { style: 'display:grid;gap:8px;margin-bottom:18px' }, h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px' }, h('h2', {}, monthName(k)), h('b', {}, money(total(g[k])))),
    h('div', { class: 'list' }, g[k].map(x => h('div', { class: 'it' }, h('span', { class: 'g' }, h('b', {}, x.note || (x.kind === 'out' ? 'Retirada' : 'Guardado')), h('span', { class: 's' }, shortDay(x.date) + ', ' + (x.by === me ? 'você' : NAME[x.by]) + (x.kind === 'out' ? ' tirou' : ' guardou'))), h('span', { class: 'v' }, (x.kind === 'out' ? '−' : '') + amt(x.v, x.cur)),
      x.by === me ? h('button', { class: 'x', 'aria-label': 'Apagar', onclick: () => remove(db.collection('savings'), x, 'Apagado.') }, '×') : null))))));
}

/* cotação */
function drawRate() {
  const q = rate(); $('fx').hidden = !q; if (!q) return;
  const n = (x, d = 2) => x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const y = q.prev, move = (a, b) => { if (!y) return ''; const x = Math.round((a / b - 1) * 1000) / 10; return x > 0 ? '▲ ' + n(x, 1) + '%' : x < 0 ? '▼ ' + n(-x, 1) + '%' : 'estável' };
  paint('fx', h('button', { id: 'fxB', onclick: openRate }, [['1 real', n(q.uyu) + ' pesos', move(q.uyu, y?.uyu)], ['1 dólar', 'R$ ' + n(q.usd), move(q.usd, y?.usd)], ['1 dólar', n(q.uyu * q.usd) + ' pesos', move(q.uyu * q.usd, y?.uyu * y?.usd)]].map(([a, b, d]) => h('span', {}, a, h('b', {}, b), d)), h('small', {}, (q.id === 'mine' ? 'Cotação de vocês' : 'Cotação de ' + shortDay(q.date) + (y ? ', comparada com ' + shortDay(y.date) : '')) + '. Toque pra converter.')));
}
function openRate() { const q = rate(); $('ra').value = plain(Math.round(q.uyu * 100)); $('ru').value = plain(Math.round(q.usd * 100)); $('rDay').hidden = q.id !== 'mine'; drawConv(); $('dq').showModal() }
function drawConv() {
  const k = curOf('q2'), v = cents($('cv').value) || 100; curChips('cCur', 'cv', () => curOf('q2'), x => { setCur('q2', x); drawConv() }); $('cCur-v').remove(); $('cv').placeholder = CUR[k][0] + ' 1';
  paint('cOut', Object.keys(CUR).filter(x => x !== k).map(x => h('p', { class: 'mid' }, amt(Math.round(v * unitBRL(k) / unitBRL(x)), x))));
}

/* formulários dos painéis */
function drawForms() {
  curChips('qCur', 'qv', () => curOf('q'), k => setCur('q', k));
  chips('qs', [['half', 'Metade cada'], ['other', 'Tudo ' + of('d', other)]], v => ui.split === v, v => ui.split = v); preview();
  curChips('sCur', 'sv', () => curOf('s'), k => setCur('s', k));
  curChips('bCur', 'bv', () => curOf('b'), k => setCur('b', k));
  chips('bWho', [['me', 'Só minha'], ['casa', 'Da casa']], v => v === (ui.payFor || 'me'), v => ui.payFor = v);
  $('bWhoP').textContent = ui.payFor === 'casa' ? 'Os dois veem. Quem marcar como paga divide por 2 com ' + of('', other) + '.'  : 'Só você vê esta conta.';
  curChips('vCur', 'vv', () => curOf('v'), k => setCur('v', k)); chips('vKind', [['in', 'Guardei'], ['out', 'Tirei']], k => (ui.kind || 'in') === k, k => ui.kind = k);
  const t = ui.wish || me; curChips('wCur', 'wp', () => curOf('w'), k => setCur('w', k)); $('wp').placeholder = 'Preço em ' + CUR[curOf('w')][1].toLowerCase(); $('wfT').textContent = t === 'casa' ? 'Pra nossa casa' : 'Eu quero';
  chips('tWho', [[other, of('Pr', other)], [me, 'Pra mim'], ['both', 'Pra nós dois']], v => (ui.who || other) === v, v => ui.who = v);
}

/* início */
function drawHome() {
  drawRate(); $('hFx').hidden = !rate();
  $('hi').textContent = 'Oi, ' + NAME[me]; $('today').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
  const news = S.tasks.filter(isNew).sort(byTime); $('hNew').hidden = !news.length;
  paint('hNew', news.map(t => h('div', { class: 'new' }, h('div', {}, h('h2', {}, t.what), h('p', {}, NAME[t.by] + ' pediu pra ' + (t.for === 'both' ? 'vocês dois' : 'você') + ', ' + dayName(t.date).toLowerCase() + (t.time ? ' às ' + t.time : ''))), h('button', { class: 'go', id: 'n-' + t.id, onclick: () => save(() => db.collection('tasks').doc(t.id).update({ seen: { [me]: true } })) }, 'Ok, vi'))));
  drawBalance('hBal', false);
  const t = S.tasks.filter(t => isFor(t, me) && !(t.date < iso() && t.done?.[me]) && t.date <= iso()).sort(byTime), p = thePlan(), P = priceMap();
  const eat = p ? p.slots.filter(s => plus(p.start, s.d) === iso()) : [];
  paint('hToday', t.length || eat.length ? h('div', { class: 'list' }, t.map(x => taskRow(x)),
    eat.map(s => h('button', { class: 'it', onclick: go('comida') }, box('garfo'), h('span', { class: 'g' }, h('b', {}, FOOD.byId[s.r]?.name || ''), h('span', { class: 's' }, MEAL[s.m]))))) : h('p', { class: 'none' }, 'Nenhuma tarefa pra hoje.'));
  const m = iso().slice(0, 7), due = paysOf(m).filter(b => !b.paid?.[m]);
  paint('hPay', due.length ? [h('p', { class: 'mid', style: 'margin-bottom:10px' }, money(due.reduce((t, b) => t + billC(b, m), 0)) + ' neste mês'), h('div', { class: 'list' }, due.slice(0, 3).map(b => { const d = dueDate(b, m); return h('button', { class: 'it', onclick: () => { ui.month = m; location.hash = 'pagamentos' } }, box(kindOf(b.name)), h('span', { class: 'g' }, h('b', {}, b.name), h('span', { class: 's' }, d < iso() ? h('b', {}, 'Venceu dia ' + b.day) : d === iso() ? 'Vence hoje' : 'Vence dia ' + b.day)), h('span', { class: 'v' }, money(billC(b, m)))) })), due.length > 3 && h('button', { class: 'txt', onclick: go('pagamentos') }, `Ver as ${due.length}`)] : h('p', { class: 'none' }, 'Tudo pago neste mês.'));
  paint('hAdd', [['dois', 'Gasto', 'Dividir com ' + NAME[other], () => sheet('qf')], ['carro', 'Mercado', 'O que falta em casa', () => { location.hash = 'mercado'; setTimeout(() => $('gn').focus(), 60) }], ['tarefa', 'Tarefa', 'Pra você ou ' + NAME[other], () => { ui.day = iso(); $('td').value = ui.day; sheet('tf') }], ['mes', 'Conta do mês', 'Internet, assinaturas', () => { ui.month = m; sheet('bf') }]].map(([k, a, b, f]) => h('button', { id: 'q-' + k, onclick: f }, ic(k), h('b', {}, a), h('span', {}, b))));
}
function preview() { const v = cents($('qv').value), k = curOf('q'), c = toBRL(v, k), e = { c, split: ui.split }; $('qp').textContent = c ? `${NAME[other]} te deve ${money(owed(e))} deste valor` : ui.split === 'half' ? 'Dividido por 2 ' + 'com ' + of('', other) : 'Você pagou, mas a conta é toda ' + of('d', other) }

/* navegação */
const VIEWS = ['inicio', 'casa', 'minhas', 'pagamentos', 'economias', 'mercado', 'precos', 'desejos', 'comida', 'agenda'];
const NAV = [['inicio', 'Início', 'M4 11 12 4l8 7v9H4z'], ['casa', 'Contas', 'M4 5h16v14H4zM4 12h16M12 5v14'], ['mercado', 'Listas', 'M4 6h3v3H4zM10 7h10M4 15h3v3H4zM10 16h10'], ['comida', 'Refeições', 'M7 3v18M4 3v6h6V3M17 21V3c-3 2-3 8 0 10'], ['agenda', 'Agenda', 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5']];
const TABS = [['casa', 'minhas', 'pagamentos', 'economias'], ['mercado', 'precos', 'desejos']], SUB = Object.fromEntries(TABS.flatMap(t => t.map(x => [x, t])));
const SUBN = { casa: 'Da casa', minhas: 'Só minhas', pagamentos: 'Pagamentos', economias: 'Economias', mercado: 'Mercado', precos: 'Preços', desejos: 'Desejos' };
const SUBI = { casa: 'casa', minhas: 'eu', pagamentos: 'mes', economias: 'cofre', mercado: 'carro', precos: 'preco', desejos: 'presente' };
const view = () => { const v = location.hash.slice(1); return VIEWS.includes(v) ? v : 'inicio' };
const DRAW = { inicio: drawHome, casa: drawHouse, minhas: drawMine, pagamentos: drawPays, economias: drawSavings, mercado: drawMarket, precos: () => drawPrices(), desejos: drawWishes, comida: drawFood, agenda: drawAgenda };
function draw() {
  if (!started) return; const v = view(), n = S.tasks.filter(isNew).length;
  for (const x of VIEWS) $('v-' + x).hidden = x !== v;
  paint('navs', NAV.map(([id, t, d]) => { const a = h('button', { onclick: go(id), id: 'nav-' + id, 'aria-current': (SUB[id] || [id]).includes(v) ? 'page' : null }); const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); q.setAttribute('d', d); s.append(q); a.append(s, t); if (id === 'agenda' && n) a.append(h('em', { 'aria-label': n + ' novas' }, String(n))); return a }));
  const sub = $('v-' + v).querySelector('.subnav'); if (sub && SUB[v]) sub.replaceChildren(...SUB[v].map(x => h('button', { id: 'tab-' + v + '-' + x, 'aria-pressed': String(x === v), onclick: () => location.hash = x }, ic(SUBI[x]), SUBN[x])));
  $('meBtn').textContent = NAME[me]; drawForms(); DRAW[v]();
}
addEventListener('hashchange', () => { scrollTo(0, 0); draw() });

/* ligar formulários */
$('qv').addEventListener('input', preview);
form('qf', async () => { const w = worth(cents($('qv').value), curOf('q')), c = w.c; if (!c) return need('qv', 'Digite o valor que você pagou.'); const sp = ui.split, id = newId(), ref = db.collection('expenses').doc(id); const ok = await save(() => ref.set({ ...w, what: $('qd').value.trim(), split: sp, kind: 'exp', by: me, date: iso(), at: Date.now() }), `Adicionado: ${NAME[other]} te deve ${money(owed({ c, split: sp }))} deste valor.`, () => save(() => ref.delete(), 'Desfeito.')); if (ok) ui.split = 'half'; return ok });
form('sf', async () => { const w = worth(cents($('sv').value), curOf('s')); if (!w.c) return need('sv', 'Digite o valor.'); const now = iso(); ui.month = now.slice(0, 7); return save(() => mine('spend').doc(newId()).set({ ...w, what: $('sd').value.trim(), date: now, at: Date.now() }), 'Adicionado só pra você.') });
form('bf', async () => { const name = $('bn').value.trim(), w = worth(cents($('bv').value), curOf('b')), c = w.c, day = parseInt($('bd').value, 10); if (!name) return need('bn', 'Dê um nome pra conta.'); if (!c) return need('bv', 'Digite o valor.'); if (!(day >= 1 && day <= 31)) return need('bd', 'O dia vai de 1 a 31.'); const casa = ui.payFor === 'casa'; return save(() => (casa ? db.collection('contas') : mine('bills')).doc(newId()).set({ name, ...w, day, from: ui.month, paid: {}, ...(casa && { by: me, quem: {} }) }), casa ? 'Conta da casa adicionada.' : 'Conta adicionada só pra você.') });
form('gf', async () => { const names = $('gn').value.split(/\s*(?:[;\n]|,(?!\d))\s*/).map(s => s.trim()).filter(Boolean); if (!names.length) return need('gn', 'Escreva o que falta.'); let at = Date.now(); return save(async () => { for (const name of names) await db.collection('groceries').doc(newId()).set({ name, by: me, done: false, at: at++ }) }) });
form('gc2', async () => { const w = worth(cents($('gt').value), curOf('g')), c = w.c; if (!c) return need('gt', 'Digite quanto deu a compra.'); return save(async () => { await addExpense(w, 'Mercado') }, `Mercado dividido: ${money(Math.floor(c / 2))} pra ${NAME[other]}.`).then(async ok => { if (ok) await save(clearDone); return ok }) });
$('gclr').onclick = () => { const old = S.groceries.filter(x => x.done); save(clearDone, 'Lista limpa.', () => save(async () => { for (const x of old) await db.collection('groceries').doc(x.id).set(strip(x)) }, 'Voltou.')) };
form('wf', async () => { const name = $('wn').value.trim(); let url = $('wu').value.trim(); if (!name) return need('wn', 'O que você quer?'); if (url) { url = url.replace(/^http:\/\//i, 'https://'); if (!/^https:\/\//i.test(url)) url = 'https://' + url } return save(() => db.collection('wishes').doc(newId()).set({ name, url, ...worth(cents($('wp').value), curOf('w')), note: $('wo').value.trim(), for: ui.wish || me, by: me, got: false, at: Date.now() }), 'Desejo adicionado.') });
form('tf', async () => { const what = $('tn').value.trim(), date = $('td').value; if (!what) return need('tn', 'O que tem que ser feito?'); if (!date) return need('td', 'Escolha o dia.'); const w = ui.who || other, t = { what, date, time: $('th').value, for: w, by: me, done: {}, seen: {}, at: Date.now() }; const id = newId(), ok = await save(() => db.collection('tasks').doc(id).set(t), 'Adicionado na agenda.'); if (ok) { if (w !== me) Casa.notify(id).then(n => n ? toast('O celular ' + of('d', other) + ' foi avisado.') : openZap(t)); ui.day = date; ui.calM = date.slice(0, 7) } return ok });
form('pf', async () => {
  const w = worth(cents($('pb').value), curOf('p')), budget = w.c; if (!rate()) { toast('A cotação ainda não carregou.'); return false } if (!budget) { need('pb', 'Quanto dá pra gastar?'); return false } if (!food.meals.length) { toast('Marque pelo menos uma refeição.'); return false }
  const cfg = { budget, cur: w.cur, v: w.v, days: food.days, meals: food.meals, people: food.people, groups: food.groups, equip: food.equip }, r = FOOD.plan(cfg, priceMap());
  if (r.empty) { toast(`Nenhuma receita de ${MEAL[r.empty].toLowerCase()} serve com o que está marcado. Marque mais opções.`); return false }
  const old = thePlan(), ok = await save(() => db.doc('meals/plan').set({ ...cfg, slots: r.slots, start: iso(), by: me, at: Date.now() }), r.fits ? 'Cardápio pronto.' : `Não coube: com alguma variedade, dá ${amt(fromBRL(r.c, w.cur), w.cur)}.`, old && (() => save(() => db.doc('meals/plan').set(strip(old)), 'Voltou o cardápio anterior.')));
  if (ok) { foodTouched = false; shut('pf'); scrollTo(0, 0) } return false;
});
$('pPrice').onclick = openPrices;
form('vf', async () => { const v = cents($('vv').value), cur = curOf('v'), kind = ui.kind || 'in'; if (!v) return need('vv', 'Digite o valor.'); const ref = db.collection('savings').doc(newId()), ok = await save(() => ref.set({ v, cur, kind, note: $('vn').value.trim(), by: me, date: iso(), at: Date.now() }), kind === 'in' ? 'Guardado nas economias.' : 'Retirada anotada.', () => save(() => ref.delete(), 'Desfeito.')); if (ok) ui.kind = 'in'; return ok });
form('nf', async () => { const name = $('nn').value.trim(), v = cents($('nv').value); if (!name) return need('nn', 'Qual é o produto?'); if (!v) return need('nv', 'Digite o preço em pesos.'); const ok = await save(() => db.doc('prices/x' + newId()).set({ name, unit: '', v, cur: 'UYU' }), name + ' adicionado.'); if (ok) $('ps').value = ''; return ok });
$('ps').addEventListener('input', () => drawPrices(true)); $('ps').form.addEventListener('submit', e => e.preventDefault());
$('cv').addEventListener('input', drawConv);
form('rf', async () => { const ars = cents($('ra').value) / 100, usd = cents($('ru').value) / 100; if (!ars) return need('ra', 'Quantos pesos vale 1 real?'); if (!usd) return need('ru', 'Quantos reais vale 1 dólar?'); if (await save(() => db.doc('rates/mine').set({ uyu: ars, usd, at: Date.now() }), 'Agora o app usa a cotação de vocês.')) $('dq').close(); return false });
$('rDay').onclick = async () => { if (await save(() => db.doc('rates/mine').delete(), 'Voltou pra cotação do dia.')) $('dq').close() };
form('xf', async () => { const c = cents($('xv').value), date = $('xt').value; if (!c) return need('xv', 'Digite o valor.'); if (!date) return need('xt', 'Escolha o dia.'); const e = ui.edit, w = e.cur === (e.x.cur || 'BRL') ? { c: Math.round(c * (e.x.fx || 1)), cur: e.cur, v: c, fx: e.x.fx || 1 } : worth(c, e.cur), ok = await save(() => editCol().doc(e.x.id).update({ ...w, what: $('xd').value.trim(), date, ...(e.where === 'expenses' && e.x.kind !== 'pay' ? { by: e.by, split: e.split } : {}) }), 'Salvo.'); if (ok) $('dx').close(); return ok });
$('xDel').onclick = () => { remove(editCol(), ui.edit.x, 'Apagado.'); $('dx').close() };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('dx').addEventListener('click', drawEdit); $('dx').addEventListener('close', () => ui.edit = null); $('dp').addEventListener('close', draw);
$('mPrev').onclick = () => { ui.month = moveMonth(ui.month, -1); draw() }; $('mNext').onclick = () => { ui.month = moveMonth(ui.month, 1); draw() };
$('yPrev').onclick = $('mPrev').onclick; $('yNext').onclick = $('mNext').onclick;
$('aPrev').onclick = () => { ui.calM = moveMonth(ui.calM, -1); draw() }; $('aNext').onclick = () => { ui.calM = moveMonth(ui.calM, 1); draw() };
$('meBtn').onclick = () => { $('dmT').textContent = NAME[me]; $('me2').value = emailOf(me); $('mz').value = phoneOf(me) && '+' + phoneOf(me); drawLoud(); $('dm').showModal() };
// Avisos neste celular: no iPhone só existem com o app salvo na tela de início.
const drawLoud = async () => { const on = await Casa.isLoud(); $('mPush').hidden = !Casa.canPush; $('mPush').textContent = on ? 'Desligar avisos neste celular' : 'Ligar avisos neste celular'; $('mPushP').textContent = Casa.canPush ? 'O celular avisa quando a outra pessoa adicionar alguma coisa ou pedir algo pra você.' : 'Pra receber avisos, abra o app pelo ícone salvo na tela de início.'; $('mPush').dataset.on = on ? '1' : '' };
// Na primeira tela, oferece os avisos até a pessoa ligar, ou diz por que ainda não dá.
const offerLoud = async () => {
  const blocked = Casa.canPush && Notification.permission === 'denied';
  $('hPushB').hidden = !Casa.canPush || blocked;
  $('hPushP').textContent = blocked ? 'Os avisos estão bloqueados neste celular. Nos Ajustes, entre em Notificações, toque no app e permita.' : Casa.canPush ? 'Quer que este celular avise quando a outra pessoa adicionar alguma coisa?' : 'Este celular ainda não consegue receber avisos. Abra o app pelo ícone da tela de início e confira se o iOS está atualizado (16.4 ou mais novo).';
  $('hPush').hidden = await Casa.isLoud();
};
$('hPushB').onclick = async () => { const b = $('hPushB'); b.disabled = true; try { toast(await Casa.loud() ? 'Avisos ligados.' : 'Os avisos estão bloqueados nos ajustes do celular.') } catch { toast('Não consegui ligar os avisos. Tente de novo.') } b.disabled = false; offerLoud() };
$('mPush').onclick = async () => { const b = $('mPush'); b.disabled = true; try { if (b.dataset.on) { await Casa.quiet(); toast('Avisos desligados.') } else toast(await Casa.loud() ? 'Avisos ligados.' : 'Os avisos estão bloqueados nos ajustes do celular.') } catch { toast('Não consegui mudar os avisos. Tente de novo.') } b.disabled = false; drawLoud(); offerLoud() };
$('mOut').onclick = () => Casa.out();
form('kf', async () => { const p = $('kp').value; if (p.length < 8) return need('kp', 'Use pelo menos 8 letras ou números.'); try { await Casa.password(p); toast('Senha trocada.'); return true } catch { return need('kp', 'Não consegui trocar a senha. Tente outra.') } });
form('mf', async () => { const z = $('mz').value.trim(), n = phone(z); if (z && !n) return need('mz', 'Confira o número, com DDD ou código do país.'); if (n !== phoneOf(me) && !await save(() => db.doc('contacts/' + me).set({ phone: n }))) return false; const ok = await save(() => db.doc('people/' + uid).set({ who: me, email: $('me2').value.trim() }), 'Salvo.'); if (ok) $('dm').close(); return false });
$('dwL').addEventListener('click', () => setTimeout(() => $('dw').close(), 300));
form('zf', async () => { const n = phone($('zn').value); if (!n) return need('zn', 'Confira o número, com DDD ou código do país.'); const ok = await save(() => db.doc('contacts/' + other).set({ phone: n }), 'Número salvo.'); if (ok) { $('dwL').href = 'https://wa.me/' + n + '?text=' + encodeURIComponent(zapText(ui.zap)); $('dwP').hidden = true } return ok });
document.querySelectorAll('[data-sheet]').forEach(b => b.onclick = () => sheet(b.dataset.sheet));
document.querySelectorAll('.sheet').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close() }));
$('howB').onclick = () => { paint('dhL', [['dois', 'Contas', 'Quem pagou, adiciona o valor. O app divide e mostra quem deve pra quem.'], ['mes', 'Pagamentos', 'Contas e assinaturas de todo mês. Pagou, é só marcar o quadradinho.'], ['carro', 'Listas', 'Mercado, preços e o que cada um quer.'], ['garfo', 'Refeições', 'Diga quanto dá pra gastar e o app monta o cardápio.'], ['tarefa', 'Agenda', 'Peça uma coisa pro outro com dia e hora.'], ['eu', 'Só minhas', 'Fica dentro de Contas. Ninguém além de você vê.']].map(([k, a, b]) => h('div', { class: 'it' }, box(k), h('span', { class: 'g' }, h('b', {}, a), h('span', { class: 's' }, b))))); $('dh').showModal(); $('dh').scrollTop = 0 };
// Ver ou esconder a senha; ao enviar, ela volta a ficar escondida.
document.querySelectorAll('[data-eye]').forEach(b => {
  const i = $(b.dataset.eye), put = on => { i.type = on ? 'text' : 'password'; b.textContent = on ? 'Ocultar' : 'Mostrar'; b.setAttribute('aria-label', b.textContent + ' a senha') };
  for (const k of ['autocapitalize', 'autocorrect', 'spellcheck']) i.setAttribute(k, k === 'spellcheck' ? 'false' : 'off');
  put(false); b.onclick = () => put(i.type === 'password'); i.form.addEventListener('submit', () => put(false));
});
$('back').onclick = () => choose();
$('td').value = iso(); if (!$('pb').value) $('pb').value = '150';

/* quem é quem */
// O app sempre abre na escolha da pessoa; também volta pra ela depois de 5 minutos em segundo plano.
let choosing = true, hiddenAt = 0;
const choose = () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); choosing = true; scrollTo(0, 0); whoAmI(true) };
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (started && Date.now() - hiddenAt > 300000) choose() });
function whoAmI(sure) {
  const mineP = S.people.find(p => p.id === uid);
  if (mineP && !choosing) { me = mineP.who; other = me === 'h' ? 'c' : 'h'; $('gate').hidden = true; $('app').hidden = false; started = true; draw(); return }
  if (!sure && !mineP) return; started = false; $('app').hidden = true; $('gate').hidden = false; $('gwho').hidden = false; $('gmsg').hidden = true;
  for (const [b, w] of [['gh', 'h'], ['gc', 'c']]) {
    $(b).textContent = NAME[w];
    // Cada conta é de uma pessoa só; tocar no outro nome troca de conta.
    $(b).onclick = () => { if (mineP?.who === w) { choosing = false; location.hash = 'inicio'; whoAmI(true) } else if (confirm('Sair desta conta e entrar com a ' + of('d', w) + '?')) Casa.out() };
  }
}
const say = m => { $('warn').textContent = m; $('warn').hidden = !m; if (!started && $('gwho').hidden) $('gmsg').textContent = m || 'Abrindo…' };
(async () => {
  const home = await Casa.ready; if (!home) return;
  ({ db, uid } = home); for (const w of ['h', 'c']) { NAME[w] = home.names[w].nome; FEM[w] = home.names[w].fem }
  const waiting = new Set(Object.keys(S));
  const sub = (key, ref) => ref.onSnapshot(s => {
    S[key] = s.docs.map(x => ({ ...x.data(), id: x.id })); if (!s.metadata.fromCache) { waiting.delete(key); if (!waiting.size) say('') }
    key === 'people' ? whoAmI(!s.metadata.fromCache) : draw();
  }, () => say('Sem conexão. O que aparece pode estar desatualizado.'), () => say(''));
  for (const k of ['people', 'expenses', 'groceries', 'wishes', 'tasks', 'meals', 'prices', 'rates', 'savings', 'contacts', 'contas']) sub(k, db.collection(k));
  for (const k of ['spend', 'bills', 'gifts', 'extrato']) sub(k, mine(k));
  offerLoud();
  let last = iso(); setInterval(() => { if (iso() !== last) { last = iso(); draw() } }, 60000);
})();
}
