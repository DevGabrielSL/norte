'use strict';
// Dados e contas do Norte, sem tela. Rotina, estudo e metas ficam em "norte-v1" (localStorage).
// Treino e finanças continuam nos formatos dos apps de origem, em bancos próprios do Norte.
(function (root) {
  const C = root.ContasCore, P = root.ContasProjection, S = root.ContasSchema, J = root.ContasMerge;
  const CHAVE = 'norte-v1', FIN = 'norte-financas', DB = 'norte-treino';
  const ORIGEM = { fin: 'contas-v2', db: 'treino-evolucao-local-android-v1' }; // só leitura, sempre
  const FORMATO_TREINO = 'treino-evolucao-android-v1';

  // ---------- datas (texto AAAA-MM-DD, hora local) ----------
  const chaveDia = C.dateKey;
  const hoje = () => chaveDia(new Date());
  const data = (d) => new Date(d + 'T12:00:00');
  const soma = (d, n) => { const x = data(d); x.setDate(x.getDate() + n); return chaveDia(x); };
  const semana = (d) => soma(d, -((data(d).getDay() + 6) % 7)); // segunda-feira
  const dias = (a, b) => Math.round((data(b) - data(a)) / 864e5);
  const novoId = () => crypto.randomUUID();

  // ---------- estado próprio ----------
  const vazio = () => ({ version: 1, habitos: [], feitos: {}, materias: [], estudos: [], cronometro: null, metas: [] });
  // rascunho: meta ainda sem número ou prazo; aparece no app, mas não conta como atraso
  const metaOk = (m) => typeof m.nome === 'string' && (m.rascunho
    ? [m.inicio, m.fim].every((d) => d == null || C.isDate(d)) && (m.alvo == null || Number.isFinite(m.alvo))
    : C.isDate(m.inicio) && C.isDate(m.fim) && Number.isFinite(m.alvo)) && (m.marcos == null || (Array.isArray(m.marcos) && m.marcos.every((x) => C.isDate(x?.dia) && Number.isFinite(x.valor))));
  function conferir(e) {
    if (!e || e.version !== 1 || !e.feitos || typeof e.feitos !== 'object') throw new Error('formato não reconhecido');
    for (const l of ['habitos', 'materias', 'estudos', 'metas']) {
      if (!Array.isArray(e[l]) || e[l].some((x) => !x || typeof x.id !== 'string')) throw new Error(`lista “${l}” inválida`);
    }
    if (e.habitos.some((h) => typeof h.nome !== 'string' || !Array.isArray(h.dias) || !C.isDate(h.desde) || (h.vezes != null && !(h.vezes >= 1 && h.vezes <= 7)) || (h.mes != null && !(h.mes >= 1 && h.mes <= 4)))) throw new Error('hábito inválido');
    if (e.estudos.some((x) => !C.isDate(x.dia) || !(x.min > 0))) throw new Error('registro de estudo inválido');
    if (e.metas.some((m) => !metaOk(m))) throw new Error('meta inválida');
    if ((e.horasSemana != null && !(e.horasSemana >= 0)) || (e.horasDesde != null && !C.isDate(e.horasDesde))) throw new Error('alvo de estudo inválido');
    return e;
  }
  let aviso = null;
  function carregar() {
    aviso = null;
    const t = localStorage.getItem(CHAVE);
    if (t == null) return vazio();
    try { return conferir(JSON.parse(t)); } catch (err) {
      localStorage.setItem(CHAVE + '-danificado', t);
      aviso = `Não consegui abrir a rotina, os estudos e as metas (${err instanceof SyntaxError ? 'arquivo danificado' : err.message}). Guardei uma cópia do que havia; restaure um backup em Ajustes.`;
      return vazio();
    }
  }
  const gravar = (e) => localStorage.setItem(CHAVE, JSON.stringify(e));

  // ---------- banco do treino ----------
  const pedido = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  // criar=false: se o banco não existe, desiste sem criar nada
  function abrir(nome, criar) {
    return new Promise((ok, erro) => {
      const r = indexedDB.open(nome, criar ? 1 : undefined);
      let novo = false;
      r.onupgradeneeded = () => {
        if (criar) r.result.createObjectStore('documents', { keyPath: 'id' });
        else { novo = true; r.transaction.abort(); }
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => (novo ? ok(null) : erro(r.error));
      r.onblocked = () => erro(new Error('feche as outras abas do app'));
    });
  }
  async function lerTreino(nome = DB) {
    const db = await abrir(nome, nome === DB);
    if (!db) return null;
    try {
      if (!db.objectStoreNames.contains('documents')) return null;
      return (await pedido(db.transaction('documents', 'readonly').objectStore('documents').get('primary')))?.value ?? null;
    } finally { db.close(); }
  }
  async function gravarTreino(doc) {
    const db = await abrir(DB, true);
    try {
      await new Promise((ok, erro) => {
        const tx = db.transaction('documents', 'readwrite'), os = tx.objectStore('documents');
        tx.oncomplete = ok; tx.onerror = tx.onabort = () => erro(tx.error);
        os.get('primary').onsuccess = (ev) => {
          const antes = ev.target.result;
          if (antes?.value) os.put({ id: 'recovery-before-import', value: antes.value, created_at: new Date().toISOString() });
          os.put({ id: 'primary', generation: (antes?.generation ?? 0) + 1, value: doc });
          os.delete(ANCESTRAL); // veio um conjunto inteiro de fora: a nuvem junta tudo de novo, sem apagar nada
        };
      });
    } finally { db.close(); }
  }
  // usados só pela sincronização (nuvem.js): a gravação só vale se ninguém mexeu nos treinos desde a leitura
  const ANCESTRAL = 'norte-ancestral';
  const treinoVazio = () => ({ format: FORMATO_TREINO, version: 1, base: null, overlay: { exercises: [], exercise_variants: [], sessions: [], sets: [], weigh_ins: [] }, settings: { weekly_goal: 4, templates: [] }, revision: 0, updated_at: null, last_backup_revision: 0, last_backup_at: null });
  async function lerTreinoReg() {
    const db = await abrir(DB, true);
    try {
      const os = db.transaction('documents', 'readonly').objectStore('documents');
      const [p, a] = await Promise.all([pedido(os.get('primary')), pedido(os.get(ANCESTRAL))]);
      return { doc: p?.value ?? null, geracao: p?.generation ?? 0, ancestral: a?.value ?? null };
    } finally { db.close(); }
  }
  async function trocarTreino(doc, geracao, ancestral, guardarAntes) {
    const db = await abrir(DB, true);
    try {
      return await new Promise((ok, erro) => {
        const tx = db.transaction('documents', 'readwrite'), os = tx.objectStore('documents');
        let feito = true;
        tx.oncomplete = () => ok(feito); tx.onerror = tx.onabort = () => erro(tx.error);
        os.get('primary').onsuccess = (ev) => {
          const antes = ev.target.result;
          if (doc) {
            if ((antes?.generation ?? 0) !== geracao) { feito = false; return; }
            if (guardarAntes && antes?.value) os.put({ id: 'recovery-before-import', value: antes.value, created_at: new Date().toISOString() });
            os.put({ id: 'primary', generation: geracao + 1, value: doc });
          }
          os.put({ id: ANCESTRAL, value: ancestral });
        };
      });
    } finally { db.close(); }
  }
  function conferirTreino(doc) {
    if (doc?.format !== FORMATO_TREINO || doc.version !== 1 || !doc.settings || !['sessions', 'sets', 'weigh_ins', 'exercises', 'exercise_variants'].every((k) => Array.isArray(doc.overlay?.[k]))) throw new Error('os dados de treino não estão no formato esperado');
    const d = structuredClone(doc);
    // a cópia nunca fala com a planilha do app original
    if (d.settings.sheet_sync) d.settings.sheet_sync = { ...d.settings.sheet_sync, auto: false, auto_pause_reason: null };
    return d;
  }
  const linhas = (doc, k) => [...(doc?.base?.entities?.[k] || []), ...(doc?.overlay?.[k] || [])];
  function resumoTreino(doc) {
    const s = linhas(doc, 'sessions');
    return {
      sessoes: s.filter((x) => x.status === 'completed').map((x) => ({ dia: x.date, nome: x.name })).sort((a, b) => (a.dia < b.dia ? -1 : 1)),
      aberto: s.find((x) => x.status === 'in_progress') ?? null,
      pesos: linhas(doc, 'weigh_ins').map((w) => ({ dia: w.date, kg: w.weight_kg })).sort((a, b) => (a.dia < b.dia ? -1 : 1)),
      metaSemana: doc?.settings?.weekly_goal || 4,
    };
  }

  // ---------- finanças ----------
  function lerFin(chave = FIN) {
    const t = localStorage.getItem(chave);
    if (t == null) return null;
    const d = JSON.parse(t), v = S.validate(d);
    if (v.errors.length) throw new Error('finanças: ' + v.errors[0]);
    return d;
  }
  function gravarFin(d) {
    const antes = localStorage.getItem(FIN);
    if (antes) localStorage.setItem(FIN + '-bak', antes);
    localStorage.setItem(FIN, JSON.stringify(d));
  }
  // ---------- ligação com o Contas do Mês ----------
  // Só recebe. Lê os dados do original neste aparelho e na nuvem dele e junta campo a campo:
  // vale a alteração mais recente. Nada é gravado no original, nem aqui nem no GitHub.
  const LIGA = 'norte-ligacao', NUVEM = { chave: 'contas-sync-v2', arquivo: 'contas-v2.json' };
  const lerJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const ligacao = () => lerJSON(LIGA);
  const ligar = (v) => (v ? localStorage.setItem(LIGA, JSON.stringify(v)) : localStorage.removeItem(LIGA));
  // usa o acesso que o original já tem neste aparelho; senão, o que foi informado no Norte
  const acesso = () => { const c = lerJSON(NUVEM.chave); return c?.token ? c : ligacao()?.acesso ?? null; };
  const temOriginal = () => localStorage.getItem(ORIGEM.fin) != null;
  function juntarFin(outro, aberta) {
    const tela = aberta?.(); // com a tela Finanças aberta, quem junta é ela, para não perder o que está sendo editado
    if (tela) return tela(outro);
    const meu = lerFin(), junto = meu ? J.mergeData(meu, outro) : outro;
    if (meu && J.canon(junto) === J.canon(meu)) return false;
    gravarFin(junto);
    return true;
  }
  async function daNuvem(cfg) {
    const r = await root.ContasSync.client(cfg, (...a) => fetch(...a)).pull(NUVEM.arquivo);
    if (!r) throw new Error('não achei os dados na nuvem');
    const v = S.validate(r.data);
    if (v.errors.length) throw new Error(v.future ? 'o Contas do Mês tem uma versão mais nova que esta cópia' : 'os dados da nuvem não passaram na conferência');
    return r.data;
  }
  async function receber(aberta, comNuvem) {
    let mudou = false, erro = null, em = ligacao()?.em ?? null;
    try { const d = lerFin(ORIGEM.fin); if (d) { mudou = juntarFin(d, aberta); em = Date.now(); } } catch (err) { erro = err.message; }
    const cfg = acesso();
    if (comNuvem && cfg) {
      try { const d = await daNuvem(cfg); if (!ligacao()) return { mudou }; mudou = juntarFin(d, aberta) || mudou; em = Date.now(); } catch (err) { erro = err.message; }
    } else if (!erro && !comNuvem) erro = ligacao()?.erro ?? null;
    if (!cfg && !temOriginal()) erro = 'não encontrei os dados neste aparelho';
    const l = ligacao();
    if (l) ligar({ ...l, em, erro });
    return { mudou, erro };
  }
  function resumoFin(d, dia = hoje()) {
    if (!d || !C.alive(d.bills).length) return null;
    const mk = dia.slice(0, 7), st = C.monthStats(d, mk, data(dia));
    // mesmo número da tela Contas: inclui o que ainda falta gastar dos orçamentos
    const falta = st.left + P.projectMonth(d, mk, { hypotheses: false }).complement;
    const limite = soma(dia, 7), contas = [];
    for (const m of [mk, C.shiftMonth(mk, 1)]) {
      for (const b of C.activeBills(d, m)) {
        if (C.isIncome(b) || !b.due || C.occ(d, m, b.id).paid) continue;
        const vence = `${m}-${C.pad(Math.min(b.due, C.daysIn(m)))}`;
        if (vence <= limite) contas.push({ nome: b.name, vence, cents: C.plannedCents(d, b, m) });
      }
    }
    contas.sort((a, b) => (a.vence < b.vence ? -1 : 1));
    return { mk, falta, pagas: st.nPaid, total: st.nExp, contas, reserva: P.reserve(d, data(dia)).current };
  }

  // ---------- rotina ----------
  const minutosNoDia = (e, dia) => C.sum(e.estudos.filter((x) => x.dia === dia), (x) => x.min);
  const valeNoDia = (h, dia) => h.desde <= dia && (!h.ate || dia < h.ate) && h.dias.includes(data(dia).getDay()) && (!h.mes || Math.ceil(Number(dia.slice(8)) / 7) === h.mes);
  function feito(e, h, dia, treino) {
    if (h.tipo === 'treino') return treino.sessoes.some((s) => s.dia === dia);
    if (h.tipo === 'estudo') return minutosNoDia(e, dia) >= h.min;
    return !!e.feitos[dia]?.[h.id];
  }
  // hábito de X vezes por semana: só vira obrigação quando os dias que restam são a conta exata
  function daSemana(e, h, dia, treino) {
    const ini = semana(dia);
    return [0, 1, 2, 3, 4, 5, 6].filter((i) => { const d = soma(ini, i); return valeNoDia(h, d) && feito(e, h, d, treino); }).length;
  }
  const doDia = (e, dia, treino) => e.habitos.filter((h) => valeNoDia(h, dia)).map((h) => {
    const ok = feito(e, h, dia, treino);
    if (!h.vezes) return { h, ok };
    const n = daSemana(e, h, dia, treino);
    return { h, ok, n, opcional: !ok && h.vezes - n <= 6 - dias(semana(dia), dia) };
  });
  function sequencia(e, h, treino, ref = hoje()) {
    let n = 0;
    for (let d = ref; d >= h.desde; d = soma(d, -1)) {
      if (!valeNoDia(h, d)) continue;
      if (feito(e, h, d, treino)) n++;
      else if (d !== ref) break; // o dia de hoje ainda pode ser cumprido
    }
    return n;
  }

  // ---------- metas ----------
  const FONTES = {
    manual: { nome: 'Eu atualizo o número', unidade: '' },
    treinos: { nome: 'Treinos concluídos', unidade: 'treinos' },
    estudo: { nome: 'Horas de estudo', unidade: 'h' },
    rotina: { nome: 'Vezes que cumpri um hábito', unidade: 'vezes' },
    peso: { nome: 'Peso do corpo', unidade: 'kg' },
    reserva: { nome: 'Dinheiro guardado na reserva', unidade: 'R$' },
  };
  function valorMeta(m, { e, treino, fin }) {
    const dentro = (d) => d >= m.inicio && d <= m.fim;
    switch (m.fonte) {
      case 'treinos': return treino.sessoes.filter((s) => dentro(s.dia)).length;
      case 'estudo': return C.sum(e.estudos.filter((x) => dentro(x.dia) && (!m.ref || x.materia === m.ref)), (x) => x.min) / 60;
      case 'rotina': {
        const h = e.habitos.find((x) => x.id === m.ref);
        if (!h) return 0;
        let n = 0;
        for (let d = m.inicio > h.desde ? m.inicio : h.desde; d <= m.fim && d <= hoje(); d = soma(d, 1)) if (valeNoDia(h, d) && feito(e, h, d, treino)) n++;
        return n;
      }
      case 'peso': return treino.pesos.at(-1)?.kg ?? null;
      case 'reserva': return fin ? fin.reserva / 100 : null;
      default: return m.valor ?? m.base ?? 0;
    }
  }
  function andamento(m, ctx, dia = hoje()) {
    if (m.rascunho) return { valor: null, pct: 0, tempo: 0, estado: 'rascunho' };
    const valor = valorMeta(m, ctx), base = m.base ?? 0, vao = m.alvo - base;
    if (valor == null) return { valor, pct: 0, tempo: 0, estado: dia < m.inicio ? 'futura' : 'sem-dados', proximo: m.marcos?.find((x) => x.dia >= dia) };
    const pct = vao ? Math.max(0, Math.min(1, (valor - base) / vao)) : valor >= m.alvo ? 1 : 0;
    // com marcos, o esperado é o último marco vencido; sem marcos, cresce igual todo dia
    const passou = m.marcos?.filter((x) => x.dia < dia).at(-1), proximo = m.marcos?.find((x) => x.dia >= dia);
    const tempo = m.marcos?.length ? (passou ? Math.max(0, Math.min(1, (passou.valor - base) / vao)) : 0)
      : Math.max(0, Math.min(1, (dias(m.inicio, dia) + 1) / (dias(m.inicio, m.fim) + 1)));
    const estado = pct >= 1 ? 'concluida' : dia < m.inicio ? 'futura' : dia > m.fim ? 'encerrada' : pct >= tempo ? 'ritmo' : 'atras';
    return { valor, pct, tempo, estado, proximo, esperado: base + vao * tempo };
  }

  // ---------- trazer dos apps originais e backup ----------
  async function originais() {
    let fin = null, treino = null;
    const erros = [];
    try { fin = lerFin(ORIGEM.fin); } catch (err) { erros.push(err.message); }
    try { const d = await lerTreino(ORIGEM.db); treino = d && conferirTreino(d); } catch (err) { erros.push(err.message); }
    return { fin, treino, erros };
  }
  async function backup(e) {
    return { app: 'norte', version: 1, criado: new Date().toISOString(), norte: e, treino: await lerTreino(), financas: lerFin() };
  }
  // Plano: uma lista de metas, hábitos e matérias para escolher. Só acrescenta, nunca substitui.
  function conferirPlano(p) {
    const texto = (s) => typeof s === 'string' && s.trim() && s.length <= 80;
    for (const l of ['metas', 'habitos', 'materias']) if (!Array.isArray(p[l]) || p[l].some((x) => !x || !texto(x.nome))) throw new Error(`lista “${l}” do plano inválida`);
    if (p.metas.some((m) => !metaOk(m) || !FONTES[m.fonte])) throw new Error('o plano tem uma meta inválida');
    if (p.habitos.some((h) => !Array.isArray(h.dias) || !h.dias.length || h.dias.some((d) => !(d >= 0 && d <= 6)) || !['manual', 'treino', 'estudo'].includes(h.tipo))) throw new Error('o plano tem um hábito inválido');
    if (p.horasSemana != null && !(p.horasSemana > 0 && p.horasSemana <= 100)) throw new Error('as horas de estudo do plano são inválidas');
    if (p.inicio != null && !C.isDate(p.inicio)) throw new Error('a data de início do plano é inválida');
    return p;
  }
  // Reconhece um backup do Norte ou de um dos apps originais. Confere tudo antes de devolver.
  function lerArquivo(j) {
    if (j?.app === 'norte-plano') {
      if (j.version !== 1) throw new Error('feito por uma versão mais nova do Norte');
      return { plano: conferirPlano(j) };
    }
    if (j?.app === 'norte') {
      if (j.version !== 1) throw new Error('feito por uma versão mais nova do Norte');
      return { norte: conferir(j.norte), treino: j.treino && conferirTreino(j.treino), fin: j.financas && S.read(j.financas).data };
    }
    if (j?.format === FORMATO_TREINO) return { treino: conferirTreino(j) };
    if (typeof j?.format === 'string' && j.format.includes('encrypted')) throw new Error('esse backup do treino tem senha. Abra Treino → Celular → Backup e restaure por lá');
    if (Array.isArray(j?.bills)) return { fin: S.read(j).data };
    throw new Error('não reconheci esse arquivo');
  }

  root.Norte = {
    CHAVE, FIN, FONTES, hoje, data, soma, semana, dias, novoId, vazio, carregar, gravar, aviso: () => aviso,
    lerTreino, gravarTreino, lerTreinoReg, trocarTreino, treinoVazio, resumoTreino, linhas, lerFin, gravarFin, resumoFin, ligacao, ligar, acesso, temOriginal, daNuvem, receber,
    minutosNoDia, doDia, sequencia, valorMeta, andamento, originais, backup, lerArquivo,
  };
})(window);
