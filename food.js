// Ingredientes, receitas e o gerador de cardápio. Sem acesso à página: só dados e contas.
const FOOD = (() => {
  const GROUPS = { frango: 'Frango', carne: 'Carne de boi', peixe: 'Peixe', ovo: 'Ovo', porco: 'Porco', graos: 'Feijão e grãos', leite: 'Queijo e leite' };
  const EQUIP = { forno: 'Forno', micro: 'Micro-ondas', fogao: 'Fogão' };
  // id: [nome, unidade, tamanho da embalagem, preço em pesos uruguaios, grupo, fonte]
  // O preço é por quilo quando o item é vendido por peso (embalagem de 100 g) e por embalagem nos outros.
  // Fonte 1 = SIPC (precios.uy), Ministério da Economia do Uruguai, novembro e dezembro de 2026. Sem fonte = estimativa.
  const ING = {
    peito: ['Peito de frango', 'g', 100, 439, 'frango'], coxa: ['Sobrecoxa de frango', 'g', 100, 250, 'frango'],
    moida: ['Carne moída', 'g', 100, 379, 'carne', 1], bife: ['Bife (paleta)', 'g', 100, 412, 'carne', 1],
    peixe: ['Filé de merluza', 'g', 100, 420, 'peixe'], sardinha: ['Sardinha em lata', 'lata', 1, 90, 'peixe'], atum: ['Atum em lata', 'lata', 1, 95, 'peixe'],
    ovo: ['Ovos', 'un', 12, 230, 'ovo', 1], lombo: ['Lombo de porco', 'g', 100, 380, 'porco'], linguica: ['Linguiça', 'g', 100, 658, 'porco', 1],
    feijao: ['Feijão pronto', 'lata', 1, 65, 'graos'], grao: ['Grão-de-bico em lata', 'lata', 1, 70, 'graos'], lentilha: ['Lentilha', 'g', 500, 90, 'graos'],
    queijo: ['Queijo cremoso', 'g', 100, 480, 'leite'], leite: ['Leite', 'ml', 1000, 50, 'leite'], creme: ['Creme de leite', 'g', 200, 75, 'leite'], iogurte: ['Iogurte', 'pote', 1, 35, 'leite'],
    arroz: ['Arroz', 'g', 1000, 74, , 1], macarrao: ['Macarrão', 'g', 500, 62, , 1], molho: ['Molho de tomate', 'g', 1000, 79, , 1], farinha: ['Farinha de trigo', 'g', 1000, 51, , 1], aveia: ['Aveia', 'g', 500, 85], tapioca: ['Goma de tapioca', 'g', 500, 180],
    pao: ['Pão francês', 'un', 1, 18], wrap: ['Massa de wrap', 'un', 6, 130], milho: ['Milho em lata', 'g', 170, 50],
    batata: ['Batata', 'g', 100, 77, , 1], doce: ['Batata-doce', 'g', 100, 80], cenoura: ['Cenoura', 'g', 100, 70], cebola: ['Cebola', 'g', 100, 75], tomate: ['Tomate', 'g', 100, 218, , 1], abobrinha: ['Abobrinha', 'g', 100, 130], repolho: ['Repolho', 'g', 100, 60],
    brocolis: ['Brócolis', 'g', 300, 100], couve: ['Couve', 'g', 200, 60], alface: ['Alface', 'pé', 1, 43, , 1], banana: ['Banana', 'g', 100, 69, , 1], limao: ['Limão', 'un', 1, 12]
  };
  // Outros produtos do mercado, só para consulta: [nome, medida, pesos]. Todos do SIPC.
  const MORE = { cafe: ['Café', '250 g', 341], acucar: ['Açúcar', '1 kg', 52], oleo: ['Óleo de girassol', '900 ml', 110], manteiga: ['Manteiga', '200 g', 114], sal: ['Sal fino', '500 g', 56], mate: ['Erva-mate', '1 kg', 197], maca: ['Maçã', '1 kg', 119], laranja: ['Laranja', '1 kg', 57], presunto: ['Presunto cozido', '1 kg', 648], doceleite: ['Doce de leite', '1 kg', 205], papelhig: ['Papel higiênico', '4 rolos', 119], sabaopo: ['Sabão em pó', '800 g', 194], detergente: ['Detergente', '1,25 L', 148], sanitaria: ['Água sanitária', '1 L', 94], xampu: ['Xampu', '400 ml', 493], sabonete: ['Sabonete', '90 g', 78], dental: ['Pasta de dente', '90 g', 45] };
  const perKg = i => ING[i][1] === 'g' && ING[i][2] === 100;
  // [id, nome, c = café | m = almoço/jantar, preparo ("a+b" precisa dos dois, "a|b" serve qualquer um), minutos, ingredientes por pessoa, como fazer]
  const R = [
    ['fr1', 'Sobrecoxa assada com batata e cenoura', 'm', 'forno', 60, { coxa: 250, batata: 250, cenoura: 80, cebola: 50 }, 'Tempere tudo com sal, alho e óleo. Asse a 200 °C por uns 50 minutos, até o frango dourar e não ter parte rosada.'],
    ['fr2', 'Frango com brócolis e arroz', 'm', 'forno+micro|fogao', 40, { peito: 150, brocolis: 100, arroz: 80 }, 'Asse o frango em cubos a 200 °C por 25 minutos, até não ter parte rosada, com o brócolis nos 10 finais. Faça o arroz no micro-ondas com o dobro de água. No fogão, grelhe o frango e refogue o brócolis.'],
    ['fr3', 'Escondidinho de frango', 'm', 'forno+micro|forno+fogao', 55, { peito: 130, batata: 250, cebola: 40, molho: 60 }, 'Cozinhe a batata e amasse. Cozinhe o frango, desfie e misture com molho e cebola. Cubra com o purê e doure no forno por 20 minutos.'],
    ['fr4', 'Frango de forno com batata-doce', 'm', 'forno', 45, { peito: 150, doce: 220, cebola: 50 }, 'Corte tudo em cubos, tempere e asse a 200 °C por 35 minutos, mexendo uma vez, até o frango não ter parte rosada.'],
    ['fr5', 'Macarrão de forno com frango', 'm', 'forno', 55, { peito: 110, macarrao: 90, molho: 150, queijo: 30 }, 'Misture o macarrão cru, o frango em cubos pequenos, o molho e água até cobrir. Asse coberto a 200 °C por 40 minutos, até o frango cozinhar por inteiro. Ponha o queijo e gratine.'],
    ['fr6', 'Estrogonofe de frango', 'm', 'micro|fogao', 30, { peito: 140, creme: 60, molho: 60, arroz: 80 }, 'Cozinhe o frango em cubos pequenos, tampado, de 6 a 8 minutos no micro-ondas, mexendo na metade, até não ter parte rosada. Junte molho e creme e aqueça mais 2. Sirva com arroz.'],
    ['fr7', 'Wrap de frango', 'm', 'micro|fogao', 20, { peito: 120, wrap: 2, alface: 0.25, tomate: 60 }, 'Cozinhe o frango até não ter parte rosada, desfie e tempere. Recheie os wraps com alface e tomate.'],
    ['fr8', 'Sopa de frango com legumes', 'm', 'fogao', 40, { peito: 110, batata: 150, cenoura: 80, cebola: 40 }, 'Refogue cebola e frango, junte os legumes, cubra de água e cozinhe por 25 minutos.'],
    ['ca1', 'Carne moída com batata de forno', 'm', 'forno', 50, { moida: 130, batata: 250, molho: 80, cebola: 40 }, 'Fatie a batata bem fina. Monte camadas com a carne temperada e o molho. Asse coberto a 200 °C por 40 minutos.'],
    ['ca2', 'Arroz com carne moída e milho', 'm', 'micro|fogao', 30, { moida: 120, arroz: 80, milho: 50, cebola: 40 }, 'Cozinhe a carne com a cebola, tampada, de 5 a 7 minutos no micro-ondas, soltando com um garfo na metade. Misture ao arroz pronto e ao milho.'],
    ['ca3', 'Almôndega de forno com arroz', 'm', 'forno+micro|forno+fogao', 40, { moida: 140, molho: 120, arroz: 80 }, 'Faça bolinhas com a carne temperada. Asse a 200 °C por 20 minutos, cubra com molho e asse mais 10. Sirva com arroz.'],
    ['ca4', 'Abobrinha recheada com carne', 'm', 'forno', 45, { moida: 130, abobrinha: 250, molho: 60, cebola: 40 }, 'Corte a abobrinha ao meio e tire o miolo. Recheie com carne temperada, miolo e molho. Asse a 200 °C por 35 minutos.'],
    ['ca5', 'Macarrão à bolonhesa', 'm', 'micro|fogao', 30, { moida: 110, macarrao: 90, molho: 120, cebola: 40 }, 'No micro-ondas, cozinhe o macarrão coberto de água por uns 3 minutos além do pacote. Cozinhe a carne com cebola por 6 minutos, junte o molho e aqueça.'],
    ['ca6', 'Bife acebolado com arroz e feijão', 'm', 'fogao', 30, { bife: 140, cebola: 80, arroz: 80, feijao: 0.5 }, 'Grelhe o bife em fogo alto e doure a cebola na mesma panela. Sirva com arroz e feijão.'],
    ['pe1', 'Peixe assado com batata e tomate', 'm', 'forno', 45, { peixe: 150, batata: 220, tomate: 90, cebola: 40 }, 'Asse a batata fatiada por 20 minutos a 200 °C. Ponha o peixe, o tomate e a cebola por cima e asse mais 18.'],
    ['pe2', 'Peixe no limão com arroz', 'm', 'micro|fogao', 25, { peixe: 150, limao: 0.5, arroz: 80, cenoura: 60 }, 'Tempere o peixe com limão e sal. Cozinhe tampado de 4 a 5 minutos no micro-ondas, até soltar em lascas. Sirva com arroz e cenoura ralada.'],
    ['pe3', 'Batata recheada com atum', 'm', 'micro|forno', 25, { batata: 300, atum: 0.5, tomate: 60, cebola: 30 }, 'Fure a batata e cozinhe de 8 a 10 minutos no micro-ondas ou 1 hora no forno. Abra e recheie com atum, tomate e cebola.'],
    ['pe4', 'Macarrão com sardinha e tomate', 'm', 'micro|fogao', 20, { macarrao: 90, sardinha: 0.5, tomate: 120, cebola: 40 }, 'Cozinhe o macarrão. Aqueça tomate, cebola e sardinha por 4 minutos e misture.'],
    ['pe5', 'Torta de sardinha', 'm', 'forno', 50, { sardinha: 0.5, farinha: 70, ovo: 1, leite: 100, tomate: 60, cebola: 30 }, 'Bata farinha, ovo, leite, um fio de óleo e fermento. Misture sardinha, tomate e cebola. Asse a 180 °C por 40 minutos.'],
    ['ov1', 'Omelete de forno com legumes', 'm', 'forno|fogao', 30, { ovo: 3, tomate: 70, cebola: 40, abobrinha: 100 }, 'Bata os ovos, misture os legumes picados e asse em forma untada a 200 °C por 22 minutos, até firmar.'],
    ['ov2', 'Ovos no molho de tomate com pão', 'm', 'micro|fogao', 15, { ovo: 2, molho: 150, cebola: 40, pao: 2 }, 'Aqueça o molho com cebola. Quebre os ovos dentro, fure as gemas e cozinhe tampado de 2 a 3 minutos, até firmarem.'],
    ['ov3', 'Batata assada com ovo', 'm', 'forno', 45, { batata: 300, ovo: 2, cebola: 50 }, 'Asse a batata em cubos com cebola a 200 °C por 30 minutos. Abra espaço, quebre os ovos e asse mais 8.'],
    ['ov4', 'Arroz com ovo e couve', 'm', 'micro|fogao', 20, { arroz: 90, ovo: 2, couve: 60 }, 'Faça o arroz. Cozinhe os ovos mexidos em pulsos de 30 segundos. Misture com a couve bem fininha.'],
    ['gr1', 'Arroz, feijão e couve', 'm', 'micro|fogao', 20, { arroz: 90, feijao: 0.5, couve: 60, cebola: 30 }, 'Faça o arroz, aqueça o feijão com alho e cebola e refogue ou aqueça a couve por 1 minuto.'],
    ['gr2', 'Grão-de-bico assado com legumes', 'm', 'forno', 40, { grao: 0.5, abobrinha: 120, cenoura: 80, cebola: 50, tomate: 60 }, 'Misture tudo com óleo e temperos. Asse a 210 °C por 30 minutos, mexendo na metade.'],
    ['gr3', 'Batata-doce recheada com feijão', 'm', 'micro|forno', 20, { doce: 300, feijao: 0.5, tomate: 60, cebola: 30 }, 'Cozinhe a batata furada de 8 a 10 minutos no micro-ondas ou 50 no forno. Abra e recheie com feijão quente e tomate.'],
    ['gr4', 'Salada de grão-de-bico com pão', 'm', '', 10, { grao: 0.5, tomate: 100, cebola: 30, alface: 0.25, pao: 1, limao: 0.5 }, 'Escorra o grão-de-bico, misture com os legumes picados e tempere com limão.'],
    ['gr5', 'Sopa de lentilha', 'm', 'fogao', 40, { lentilha: 80, cenoura: 80, batata: 100, cebola: 40 }, 'Refogue a cebola, junte o resto, cubra de água e cozinhe por 30 minutos.'],
    ['qu1', 'Macarrão ao molho com queijo', 'm', 'micro|fogao', 20, { macarrao: 100, molho: 150, queijo: 40 }, 'Cozinhe o macarrão, misture o molho quente e ponha o queijo por cima.'],
    ['qu2', 'Abobrinha à parmegiana', 'm', 'forno', 40, { abobrinha: 300, molho: 150, queijo: 60, pao: 1 }, 'Monte camadas de abobrinha, molho e queijo. Asse a 200 °C por 30 minutos e sirva com pão.'],
    ['qu3', 'Batata gratinada', 'm', 'forno', 55, { batata: 300, creme: 80, queijo: 40, cebola: 40 }, 'Fatie a batata bem fina, regue com creme temperado, cubra com queijo e asse a 190 °C por 45 minutos.'],
    ['po1', 'Lombo assado com batata', 'm', 'forno', 60, { lombo: 160, batata: 250, cebola: 50 }, 'Tempere, corte em medalhões e asse com a batata a 200 °C por 45 minutos.'],
    ['po2', 'Linguiça de forno com legumes', 'm', 'forno', 45, { linguica: 140, batata: 220, cebola: 60, cenoura: 60 }, 'Asse tudo junto a 200 °C por 40 minutos, virando na metade, até a linguiça cozinhar por dentro.'],
    ['po3', 'Arroz com linguiça e couve', 'm', 'fogao', 30, { linguica: 110, arroz: 80, couve: 60, cebola: 40 }, 'Doure a linguiça fatiada, junte cebola e arroz, cozinhe com água e finalize com a couve.'],
    ['ve1', 'Legumes assados com arroz', 'm', 'forno+micro|forno+fogao', 40, { batata: 150, cenoura: 100, abobrinha: 150, cebola: 50, arroz: 70 }, 'Asse os legumes em cubos a 210 °C por 35 minutos e sirva com arroz.'],
    ['ve2', 'Macarrão com repolho e tomate', 'm', 'micro|fogao', 20, { macarrao: 100, repolho: 120, tomate: 100, cebola: 40 }, 'Cozinhe o macarrão. Cozinhe o repolho fininho com tomate e cebola por 5 minutos e misture.'],
    ['cf1', 'Pão com ovo mexido', 'c', 'micro|fogao', 6, { ovo: 2, pao: 1 }, 'Mexa os ovos em pulsos de 30 segundos no micro-ondas até firmar.'],
    ['cf2', 'Mingau de aveia com banana', 'c', 'micro|fogao', 6, { aveia: 40, leite: 200, banana: 100 }, 'Aqueça aveia e leite por 2 minutos, mexendo na metade. Banana por cima.'],
    ['cf3', 'Iogurte com banana e aveia', 'c', '', 3, { iogurte: 1, banana: 100, aveia: 25 }, 'Só misturar.'],
    ['cf4', 'Tapioca com queijo', 'c', 'fogao', 8, { tapioca: 70, queijo: 40 }, 'Espalhe a goma na frigideira quente, recheie e dobre.'],
    ['cf5', 'Pão quente com queijo', 'c', 'forno|fogao', 8, { pao: 1, queijo: 40 }, 'Aqueça até o queijo derreter.'],
    ['cf6', 'Banana quente com aveia', 'c', 'micro|forno', 5, { banana: 150, aveia: 40 }, 'Aqueça a banana fatiada com aveia e canela por 1 minuto e meio no micro-ondas ou 12 no forno.'],
    ['cf7', 'Pão com tomate', 'c', '', 5, { pao: 2, tomate: 80 }, 'Esfregue o tomate no pão, com sal e um fio de óleo ou azeite.']
  ].map(([id, name, kind, eq, min, ing, how]) => ({ id, name, kind, min, ing, how, eq: eq ? eq.split('|').map(x => x.split('+')) : [[]], groups: [...new Set(Object.keys(ing).map(i => ING[i][4]).filter(Boolean))] }));
  const byId = Object.fromEntries(R.map(r => [r.id, r]));
  const price = (i, P) => P[i].c; // centavos de real por embalagem
  const packs = (i, q) => Math.ceil(q / ING[i][2] - 1e-9);
  const pool = (cfg, P, kind) => R.filter(r => r.kind === kind && r.groups.every(g => cfg.groups.includes(g)) && r.eq.some(e => e.every(x => cfg.equip.includes(x))) && Object.keys(r.ing).every(i => !P[i]?.off));
  const kindOf = m => m === 'c' ? 'c' : 'm';
  const basket = (slots, people) => { const b = {}; for (const s of slots) { const r = byId[s.r]; if (r) for (const i in r.ing) b[i] = (b[i] || 0) + r.ing[i] * people } return b };
  const cost = (b, P) => Math.round(Object.keys(b).reduce((t, i) => t + packs(i, b[i]) * price(i, P), 0));
  const extra = (b, r, n, P) => { let t = 0; for (const i in r.ing) t += (packs(i, (b[i] || 0) + r.ing[i] * n) - packs(i, b[i] || 0)) * price(i, P); return t };
  // Monta várias versões e fica com a mais variada que cabe no orçamento; se nenhuma cabe, uma barata que ainda varie um pouco.
  function plan(cfg, P, rnd = Math.random) {
    const pools = { c: pool(cfg, P, 'c'), m: pool(cfg, P, 'm') };
    const empty = cfg.meals.find(m => !pools[kindOf(m)].length);
    if (!cfg.meals.length || empty) return { empty: empty || 'a' };
    let best = null;
    for (let t = 0; t < 60; t++) {
      const w = t < 40 ? t / 10 : 4 + (t - 40) * 2, b = {}, used = {}, slots = []; let rep = 0;
      for (let d = 0; d < cfg.days; d++) for (const m of cfg.meals) {
        let pick, low = Infinity;
        for (const r of pools[kindOf(m)]) {
          const near = slots.slice(-3).some(s => s.r === r.id) ? 900 : 0;
          const s = extra(b, r, cfg.people, P) * w + (used[r.id] || 0) * 500 + near + rnd() * 700;
          if (s < low) { low = s; pick = r }
        }
        rep += used[pick.id] || 0; used[pick.id] = (used[pick.id] || 0) + 1;
        slots.push({ d, m, r: pick.id }); for (const i in pick.ing) b[i] = (b[i] || 0) + pick.ing[i] * cfg.people;
      }
      const c = cost(b, P), fits = c <= cfg.budget;
      if (!best || (fits && (!best.fits || rep < best.rep)) || (!fits && !best.fits && c + rep * 100 < best.c + best.rep * 100)) best = { slots, c, fits, rep };
    }
    // Refina: troca receitas repetidas por outras menos usadas enquanto couber no orçamento.
    for (let t = 0; best.fits && t < 1500; t++) {
      const k = Math.floor(rnd() * best.slots.length), s = best.slots[k], n = id => best.slots.filter(x => x.r === id).length, opts = pools[kindOf(s.m)], r = opts[Math.floor(rnd() * opts.length)];
      if (n(r.id) >= n(s.r) - 1) continue;
      const slots = best.slots.map((x, i) => i === k ? { ...x, r: r.id } : x), c = cost(basket(slots, cfg.people), P);
      if (c <= cfg.budget) best = { ...best, slots, c };
    }
    return best;
  }
  function swap(p, k, P, rnd = Math.random) {
    const cur = p.slots[k], rest = p.slots.filter((_, i) => i !== k), b = basket(rest, p.people), base = cost(b, P), near = p.slots.slice(Math.max(0, k - 2), k + 3).map(s => s.r);
    let c = pool(p, P, kindOf(cur.m)).filter(r => r.id !== cur.r).map(r => ({ r, t: base + extra(b, r, p.people, P) })).sort((x, y) => x.t - y.t);
    if (!c.length) return null;
    const fit = c.filter(x => x.t <= p.budget); if (fit.length) c = fit; else c = c.slice(0, 1);
    const far = c.filter(x => !near.includes(x.r.id)); if (far.length) c = far;
    return c[Math.floor(rnd() * c.length)].r.id;
  }
  const amount = (i, n) => { const [, u, size] = ING[i], q = n * size; return u === 'g' ? (q >= 1000 ? String(q / 1000).replace('.', ',') + ' kg' : q + ' g') : u === 'ml' ? q / 1000 + ' L' : u === 'un' ? q + ' un' : q + ' ' + u + (q > 1 && u !== 'pé' ? 's' : q > 1 ? 's' : '') };
  return { GROUPS, EQUIP, ING, MORE, perKg, R, byId, price, packs, pool, basket, cost, plan, swap, amount };
})();
if (typeof module !== 'undefined') module.exports = FOOD;
