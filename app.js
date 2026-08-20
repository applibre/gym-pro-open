/* ===========================================================
   GYM PRO Open · aplicación
   Perfiles locales + rutina generada + registro de sesiones.
   Todos los datos viven en este dispositivo (localStorage).
   =========================================================== */
(function () {
  'use strict';

  const KEY = 'gympro-open-v1';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const nf = new Intl.NumberFormat('es-ES');
  const secs = r => { const m = String(r).match(/\d+/); return m ? +m[0] : 60; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clean = n => (n.startsWith('★ ') ? n.slice(2) : n);
  const today = () => new Date().toISOString().slice(0, 10);

  function mondayOf(iso) {
    const d = new Date(iso + 'T00:00:00');
    const w = d.getDay();
    d.setDate(d.getDate() + (w === 0 ? 1 : 1 - w));
    return d;
  }
  const fD = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
  const fL = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const noDot = s => s.replace(/\./g, '');
  function weekRange(w) {
    const mon = mondayOf(w.creada), sat = new Date(mon);
    sat.setDate(mon.getDate() + 5);
    return mon.getMonth() === sat.getMonth()
      ? `${mon.getDate()} – ${noDot(fD.format(sat))}`
      : `${noDot(fD.format(mon))} – ${noDot(fD.format(sat))}`;
  }
  const weekStart = w => fL.format(mondayOf(w.creada));

  /* ---------------- estado ---------------- */
  let db = load() || { perfiles: [], activo: null };

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; }
  }
  let saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(db)), 250);
  }

  const P = () => db.perfiles.find(p => p.id === db.activo);
  const PLAN = () => P().plan;

  function emptyWeek(plan) {
    return {
      creada: today(),
      days: plan.map(d => ({
        fecha: '', peso: '', notas: '',
        ex: d.ex.map(e => ({ s: Array.from({ length: e.sets }, () => ({ kg: '', reps: '', done: false })) })),
      })),
    };
  }

  let curW = 0, curD = 0, view = 'hoy', openEx = -1;

  const week = () => P().weeks[curW];
  const day = (di = curD, wi = curW) => P().weeks[wi].days[di];
  const prevDay = di => (curW > 0 ? P().weeks[curW - 1].days[di] : null);

  /* ---------------- cálculos ---------------- */
  const setsDone = (di = curD, wi = curW) =>
    day(di, wi).ex.reduce((a, e) => a + e.s.filter(s => s.done).length, 0);
  const setsTotal = di => PLAN()[di].ex.reduce((a, e) => a + e.sets, 0);
  function volume(di = curD, wi = curW) {
    return day(di, wi).ex.reduce((a, e) =>
      a + e.s.reduce((b, s) => b + (s.done ? (+s.kg || 0) * (+s.reps || 0) : 0), 0), 0);
  }
  const weekVolume = wi => PLAN().reduce((a, _, di) => a + volume(di, wi), 0);

  function bestBefore(di, ei, wi) {
    let best = 0;
    for (let w = 0; w < wi; w++)
      P().weeks[w].days[di].ex[ei].s.forEach(s => { if (s.done && +s.kg > best) best = +s.kg; });
    return best;
  }
  const bestNow = (di, ei) => day(di).ex[ei].s.reduce((m, s) => (s.done && +s.kg > m ? +s.kg : m), 0);

  function status(di, ei) {
    const def = PLAN()[di].ex[ei], entry = day(di).ex[ei], prev = prevDay(di);
    const done = entry.s.filter(s => s.done);
    const pr = bestBefore(di, ei, curW) > 0 && bestNow(di, ei) > bestBefore(di, ei, curW);
    if (!done.length) {
      const p = prev ? prev.ex[ei].s.filter(s => s.kg !== '') : [];
      return p.length
        ? { cls: '', txt: 'La semana pasada: ' + p.map(s => `${s.kg}×${s.reps || '?'}`).join('  ·  ') }
        : { cls: '', txt: 'Sin registro previo. Empieza con un peso que te deje a 1-2 reps del fallo.' };
    }
    if (done.length < def.sets) return { cls: '', txt: `${done.length} de ${def.sets} series registradas`, pr };
    if (def.max == null) return { cls: 'done', txt: 'Ejercicio completado', pr };
    const reps = done.map(s => +s.reps);
    if (reps.every(r => r >= def.max))
      return { cls: 'up', txt: `Tope logrado — sube a ${(bestNow(di, ei) + 2.5).toFixed(1).replace('.0', '')} kg la próxima`, pr };
    if (reps.some(r => r < def.min)) return { cls: 'down', txt: 'Por debajo del rango — repite este peso o baja un poco', pr };
    return { cls: 'done', txt: `Repite ${bestNow(di, ei)} kg y busca ${def.max} reps en todas`, pr };
  }
  const readyCount = di => PLAN()[di].ex.reduce((a, _, ei) => a + (status(di, ei).cls === 'up' ? 1 : 0), 0);

  /* ---------------- interfaz base ---------------- */
  let toastT = null;
  function toast(msg, gold) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (gold ? ' gold' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.className = 'toast', 2200);
  }
  const buzz = ms => { if (P() && P().settings.vibrate && navigator.vibrate) navigator.vibrate(ms); };

  let actx = null;
  function beep() {
    if (!P().settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18].forEach((t, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.frequency.value = i ? 1046 : 784; o.type = 'sine';
        g.gain.setValueAtTime(0.0001, actx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.22, actx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t + 0.15);
        o.connect(g); g.connect(actx.destination);
        o.start(actx.currentTime + t); o.stop(actx.currentTime + t + 0.16);
      });
    } catch (_) { /* sin audio */ }
  }

  const icon = {
    chev: '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    check: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5.2 5.2L20 7"/></svg>',
    copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/></svg>',
  };
  const ic = p => `<span class="ico"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg></span>`;

  /* ===========================================================
     ALTA DE PERFIL
     =========================================================== */
  const Q = [
    { k: 'nombre', t: '¿Cómo te llamas?', s: 'Solo se guarda en este dispositivo.', tipo: 'texto', ph: 'Tu nombre' },
    { k: 'sexo', t: '¿Cuál es tu sexo biológico?', s: 'Cambia el cálculo de calorías y el énfasis del plan.', tipo: 'opciones',
      ops: [{ v: 'hombre', l: 'Hombre' }, { v: 'mujer', l: 'Mujer' }] },
    { k: 'edad', t: '¿Qué edad tienes?', s: 'Exacta. A partir de 45 el plan alarga los descansos.', tipo: 'numero', ph: '30', min: 14, max: 90, un: 'años' },
    { k: 'talla', t: '¿Cuánto mides?', s: 'En centímetros.', tipo: 'numero', ph: '173', min: 130, max: 230, un: 'cm' },
    { k: 'peso', t: '¿Cuánto pesas ahora?', s: 'En kilos. Con decimales si quieres.', tipo: 'numero', ph: '72', min: 35, max: 250, un: 'kg', paso: 0.1 },
    { k: 'objetivo', t: '¿Cuál es tu objetivo?', s: 'Define tus calorías y el ritmo esperado.', tipo: 'opciones', ops: [
      { v: 'ganar', l: 'Ganar músculo', d: 'Superávit ligero. Subes de peso poco a poco.' },
      { v: 'recomp', l: 'Recomposición', d: 'Músculo arriba, grasa abajo, peso estable.' },
      { v: 'perder', l: 'Perder grasa', d: 'Déficit moderado manteniendo la masa muscular.' }] },
    { k: 'enfasis', t: '¿Qué quieres destacar?', s: 'Añade trabajo extra en esa zona.', tipo: 'opciones', ops: [
      { v: 'equilibrio', l: 'Todo equilibrado', d: 'Reparto clásico del cuerpo completo.' },
      { v: 'superior', l: 'Tren superior', d: 'Más espalda, hombro y brazos: espalda en "V".' },
      { v: 'inferior', l: 'Glúteo y pierna', d: 'Añade hip thrust y trabajo de glúteo medio.' }] },
    { k: 'experiencia', t: '¿Cuánto llevas entrenando?', s: 'Ajusta el número de series por ejercicio.', tipo: 'opciones', ops: [
      { v: 'novato', l: 'Empiezo ahora', d: 'Menos de 6 meses. 3 series por ejercicio.' },
      { v: 'intermedio', l: 'Tengo experiencia', d: 'Más de 6 meses seguidos. 4 series.' },
      { v: 'avanzado', l: 'Varios años', d: 'Entreno constante. 4 series y más carga.' }] },
    { k: 'dias', t: '¿Cuántos días puedes entrenar?', s: 'Sé realista: es mejor cumplir 3 que fallar 6.', tipo: 'opciones', ops: [
      { v: 3, l: '3 días', d: 'Cuerpo completo. Cada músculo 3 veces por semana.' },
      { v: 4, l: '4 días', d: 'Torso / Pierna. El mejor equilibrio tiempo-resultado.' },
      { v: 5, l: '5 días', d: 'Híbrido torso-pierna con día extra de empuje y tirón.' },
      { v: 6, l: '6 días', d: 'Empuje / Tirón / Pierna, dos vueltas. Máximo volumen.' }] },
    { k: 'equipo', t: '¿Con qué entrenas?', s: 'Cambia los ejercicios, no la estructura del plan.', tipo: 'opciones', ops: [
      { v: 'gym', l: 'Gimnasio completo', d: 'Barras, mancuernas, máquinas y poleas.' },
      { v: 'maq', l: 'Solo máquinas y poleas', d: 'Más seguro y fácil de progresar.' },
      { v: 'casa', l: 'En casa', d: 'Mancuernas, bandas y peso corporal.' }] },
  ];
  let qi = 0, draft = {};

  function renderAlta() {
    const q = Q[qi];
    const val = draft[q.k];
    let campo = '';
    if (q.tipo === 'texto')
      campo = `<input class="bigin" id="qin" type="text" autocomplete="name" placeholder="${q.ph}" value="${val ? esc(val) : ''}" maxlength="24">`;
    else if (q.tipo === 'numero')
      campo = `<div class="bignum"><input class="bigin" id="qin" type="number" inputmode="decimal"
        step="${q.paso || 1}" min="${q.min}" max="${q.max}" placeholder="${q.ph}" value="${val != null ? val : ''}">
        <span class="un">${q.un}</span></div>`;
    else
      campo = `<div class="opts">${q.ops.map(o => `<button class="opt${val === o.v ? ' on' : ''}" data-v="${o.v}">
        <span class="ol">${o.l}</span>${o.d ? `<span class="od">${o.d}</span>` : ''}</button>`).join('')}</div>`;

    $('#main').innerHTML = `
      <div class="wiz">
        <div class="prog"><i style="width:${(qi / Q.length) * 100}%"></i></div>
        <p class="step">Paso ${qi + 1} de ${Q.length}</p>
        <h1>${q.t}</h1>
        <p class="sub">${q.s}</p>
        ${campo}
        <div class="wizact">
          ${qi > 0 ? '<button class="mini" id="qback">Atrás</button>' : ''}
          <button class="cta" id="qnext">${qi === Q.length - 1 ? 'Crear mi rutina' : 'Siguiente'}</button>
        </div>
      </div>`;

    const nx = $('#qnext');
    const take = () => {
      const q2 = Q[qi];
      if (q2.tipo === 'opciones') return draft[q2.k] != null;
      const v = $('#qin').value.trim();
      if (!v) return false;
      draft[q2.k] = q2.tipo === 'numero' ? Math.min(q2.max, Math.max(q2.min, +v)) : v;
      return true;
    };
    nx.onclick = () => {
      if (!take()) { toast('Completa este paso para seguir'); return; }
      if (qi === Q.length - 1) crearPerfil();
      else { qi++; renderAlta(); }
    };
    const bk = $('#qback'); if (bk) bk.onclick = () => { qi--; renderAlta(); };
    $$('.opt').forEach(b => b.onclick = () => {
      const raw = b.dataset.v;
      draft[q.k] = isNaN(+raw) ? raw : +raw;
      $$('.opt').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      setTimeout(() => nx.click(), 160);
    });
    const inp = $('#qin');
    if (inp) inp.onkeydown = e => { if (e.key === 'Enter') nx.click(); };
  }

  function crearPerfil() {
    const p = Object.assign({}, draft);
    p.id = 'p' + Date.now();
    p.creado = today();
    p.plan = genPlan(p);
    p.nutri = genNutricion(p);
    p.settings = { rest: true, vibrate: true, sound: true };
    p.weeks = [emptyWeek(p.plan)];
    db.perfiles.push(p);
    db.activo = p.id;
    qi = 0; draft = {};
    curW = 0; curD = diaDeHoy(); view = 'hoy'; openEx = 0;
    save(); render();
    toast('¡Rutina lista, ' + p.nombre + '!', true);
  }

  function regenerar() {
    const p = P();
    p.plan = genPlan(p);
    p.nutri = genNutricion(p);
    p.weeks.forEach(w => {
      w.days = p.plan.map((d, di) => {
        const old = w.days[di] || { fecha: '', peso: '', notas: '', ex: [] };
        return {
          fecha: old.fecha || '', peso: old.peso || '', notas: old.notas || '',
          ex: d.ex.map((e, ei) => {
            const s = (old.ex[ei] && old.ex[ei].s) || [];
            while (s.length < e.sets) s.push({ kg: '', reps: '', done: false });
            s.length = e.sets;
            return { s };
          }),
        };
      });
    });
    curD = Math.min(curD, p.plan.length - 1);
    openEx = 0; save(); render();
  }

  const diaDeHoy = () => Math.min(Math.max(new Date().getDay() - 1, 0), PLAN().length - 1);

  /* ===========================================================
     VISTAS
     =========================================================== */
  function render() {
    const hayPerfil = !!P();
    $('#topbar').style.display = hayPerfil ? '' : 'none';
    $('#nav').style.display = hayPerfil ? '' : 'none';
    document.body.classList.toggle('nonav', !hayPerfil);

    if (!hayPerfil) {
      if (db.perfiles.length) { renderElegir(); return; }
      renderAlta(); return;
    }
    $('#whoName').textContent = P().nombre;
    $('#weekNum').textContent = curW + 1;
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.view === view));

    const m = $('#main');
    if (view === 'hoy') m.innerHTML = viewHoy();
    else if (view === 'semana') m.innerHTML = viewSemana();
    else if (view === 'progreso') m.innerHTML = viewProgreso();
    else m.innerHTML = viewPlanView();
    bind();
    window.scrollTo({ top: 0 });
  }

  function renderElegir() {
    $('#main').innerHTML = `
      <div class="wiz">
        <h1 style="margin-top:26px">¿Quién entrena?</h1>
        <p class="sub">Cada perfil guarda su propia rutina y su historial.</p>
        <div class="opts">
          ${db.perfiles.map(p => `<button class="opt" data-p="${p.id}">
            <span class="ol">${esc(p.nombre)}</span>
            <span class="od">${p.plan.length} días · ${p.objetivo === 'ganar' ? 'ganar músculo' : p.objetivo === 'perder' ? 'perder grasa' : 'recomposición'} · desde ${p.creado}</span>
          </button>`).join('')}
        </div>
        <div class="wizact"><button class="cta" id="nuevoP">+ Crear otro perfil</button></div>
      </div>`;
    $$('[data-p]').forEach(b => b.onclick = () => {
      db.activo = b.dataset.p;
      curW = P().weeks.length - 1; curD = diaDeHoy(); openEx = 0;
      save(); render();
    });
    $('#nuevoP').onclick = () => { qi = 0; draft = {}; renderAlta(); };
  }

  /* ---- HOY ---- */
  function viewHoy() {
    const plan = PLAN(), def = plan[curD], d = day();
    const done = setsDone(), total = setsTotal(curD);
    const pct = total ? Math.round(done / total * 100) : 0;
    const C = 2 * Math.PI * 25;

    const strip = plan.map((p, i) => {
      const dn = setsDone(i), tt = setsTotal(i), pc = tt ? dn / tt * 100 : 0;
      return `<button class="dchip${i === curD ? ' on' : ''}" data-k="${p.kind}" data-day="${i}"
        ${i === curD ? 'aria-current="true"' : ''}>
        <span class="dow">Día ${i + 1}</span>
        <span class="nm">${p.title}</span>
        <span class="${pc >= 100 ? 'dot full' : pc > 0 ? 'dot part' : 'dot'}" style="--p:${pc}%"></span></button>`;
    }).join('');

    return `
      <nav class="daystrip" aria-label="Días del plan">${strip}</nav>
      <section class="dayhero" data-k="${def.kind}">
        <div class="txt">
          <p class="kicker">${def.num} · Semana ${curW + 1}</p>
          <h1>${def.title}</h1>
          <p class="tag">${esc(def.tag)}</p>
        </div>
        <div class="ring" role="img" aria-label="${pct} por ciento completado">
          <svg width="60" height="60" viewBox="0 0 60 60">
            <circle cx="30" cy="30" r="25" fill="none" stroke="#242932" stroke-width="6"/>
            <circle cx="30" cy="30" r="25" fill="none" stroke="${pct >= 100 ? '#34d399' : '#ffc53d'}"
              stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}"
              stroke-dashoffset="${C * (1 - pct / 100)}" style="transition:stroke-dashoffset .5s ease"/>
          </svg><span class="val" id="ringVal">${pct}%</span>
        </div>
      </section>
      <div class="metrics" id="metrics">${metricsHTML()}</div>
      <div class="exlist">${def.ex.map((e, ei) => exCard(e, ei)).join('')}</div>
      <div class="rows" style="margin-top:14px">
        <div class="field"><label for="fecha">Fecha de la sesión</label><input type="date" id="fecha" value="${d.fecha}"></div>
        <div class="field" style="border-radius:0 0 14px 14px"><label for="peso">Peso corporal</label>
          <input type="number" id="peso" step="0.1" min="0" inputmode="decimal" placeholder="${P().peso}" value="${d.peso}"></div>
      </div>
      <textarea class="note" id="notas" placeholder="Notas del día: energía, molestias, ajustes…">${esc(d.notas)}</textarea>`;
  }

  function metricsHTML() {
    return `
      <div class="metric"><div class="k">Series</div><div class="v">${setsDone()}<small>/${setsTotal(curD)}</small></div></div>
      <div class="metric"><div class="k">Volumen</div><div class="v">${nf.format(Math.round(volume()))}<small>kg</small></div></div>
      <div class="metric${readyCount(curD) ? ' hot' : ''}"><div class="k">Suben peso</div><div class="v">${readyCount(curD)}</div></div>`;
  }

  function exCard(e, ei) {
    const entry = day().ex[ei], prev = prevDay(curD);
    const dn = entry.s.filter(s => s.done).length;
    const st = status(curD, ei), open = ei === openEx;
    const nextIdx = entry.s.findIndex(s => !s.done);

    const head = `<span class="setrow head"><span></span><span>Anterior</span><span>kg</span><span>Reps</span><span></span></span>`;
    const rows = entry.s.map((s, si) => {
      const p = prev ? prev.ex[ei].s[si] : null;
      const ptxt = p && p.kg !== '' ? `${p.kg}×${p.reps || '?'}` : '—';
      return `<div class="setrow${s.done ? ' ok' : si === nextIdx ? ' next' : ''}" data-ei="${ei}" data-si="${si}">
        <span class="sn">${si + 1}</span>
        <button class="prev${p && p.kg !== '' ? ' tap' : ''}" data-act="usePrev" ${p && p.kg !== '' ? '' : 'disabled'}
          aria-label="Usar los valores de la semana pasada en la serie ${si + 1}">${ptxt}</button>
        <input type="number" inputmode="decimal" step="0.5" min="0" class="kg" value="${s.kg}"
          placeholder="${p && p.kg !== '' ? p.kg : 'kg'}" autocomplete="off"
          aria-label="${esc(clean(e.n))}, serie ${si + 1}, kilos">
        <input type="number" inputmode="numeric" min="0" class="reps" value="${s.reps}"
          placeholder="${e.min || ''}" autocomplete="off"
          aria-label="${esc(clean(e.n))}, serie ${si + 1}, repeticiones">
        <button class="tick" data-act="tick" aria-pressed="${s.done}"
          aria-label="Marcar serie ${si + 1} como completada">${icon.check}</button>
      </div>`;
    }).join('');

    return `<article class="ex${open ? ' open' : ''}${dn === e.sets ? ' done' : ''}${e.star ? ' star' : ''}" data-ex="${ei}">
      <button class="exhead" data-act="toggle" aria-expanded="${open}">
        <span class="idx">${ei + 1}</span>
        <span><span class="nm">${esc(clean(e.n))}</span>
          <span class="sub"><span class="obj">${e.obj}</span> · descanso ${e.rest}${e.star ? ' · <b style="color:var(--gold)">prioridad</b>' : ''}</span></span>
        <span class="right"><span class="counter"><b>${dn}</b>/${e.sets}</span>${icon.chev}</span>
      </button>
      <div class="exbody">
        <div class="setgrid">${head}${rows}</div>
        <div class="exacts">
          <button class="mini" data-act="fillPrev" ${prev ? '' : 'disabled'}>${icon.copy} Copiar semana pasada</button>
          <button class="mini" data-act="fillAll">Completar todas</button>
          <button class="mini" data-act="detail">Historial y récords</button>
        </div>
        <div class="status ${st.cls}">${st.pr ? '<span class="pr">RÉCORD</span>' : ''}<span>${esc(st.txt)}</span></div>
      </div>
    </article>`;
  }

  /* ---- SEMANA ---- */
  function viewSemana() {
    const plan = PLAN();
    const cards = plan.map((p, i) => {
      const dn = setsDone(i), tt = setsTotal(i), pc = tt ? Math.round(dn / tt * 100) : 0;
      const d = day(i);
      const sub = [d.fecha || `Día ${i + 1}`, `${p.ex.length} ejercicios`,
        volume(i) ? nf.format(Math.round(volume(i))) + ' kg' : null].filter(Boolean).join(' · ');
      return `<button class="wkcard${pc === 100 ? ' full' : ''}" data-k="${p.kind}" data-goday="${i}">
        <span class="bar"></span>
        <span><span class="t">${p.title}</span><span class="s">${esc(sub)}</span></span>
        <span class="pct">${pc}%</span></button>`;
    }).join('');
    const totalSets = plan.reduce((a, _, i) => a + setsTotal(i), 0);
    const doneSets = plan.reduce((a, _, i) => a + setsDone(i), 0);
    const fullDays = plan.reduce((a, _, i) => a + (setsTotal(i) && setsDone(i) === setsTotal(i) ? 1 : 0), 0);

    return `
      <div class="vhead"><h1>Semana ${curW + 1}</h1>
        <p>Del ${weekStart(week())} · ${doneSets} de ${totalSets} series</p></div>
      <div class="tiles">
        <div class="tile ok"><div class="k">Días cerrados</div><div class="v">${fullDays}<small>/${plan.length}</small></div>
          <div class="d">Los días libres son de descanso</div></div>
        <div class="tile gold"><div class="k">Volumen semanal</div><div class="v">${nf.format(Math.round(weekVolume(curW)))}<small> kg</small></div>
          <div class="d">Peso × repeticiones</div></div>
      </div>
      <div class="wklist">${cards}</div>
      <div class="card">
        <h3>Cómo progresar</h3>
        <p class="cap">La regla que decide el peso de la próxima semana.</p>
        <div class="rows" style="margin:0">
          <div class="row2"><span class="l">Llegaste al tope de reps en todas las series<small>Con buena técnica</small></span><span class="r gold">Sube 2,5-5 kg</span></div>
          <div class="row2"><span class="l">Te quedaste dentro del rango<small>Ej. 10-11 reps en un 10-12</small></span><span class="r">Repite peso</span></div>
          <div class="row2"><span class="l">Bajaste del mínimo<small>Ej. 8 reps en un 10-12</small></span><span class="r">Baja un poco</span></div>
        </div>
      </div>`;
  }

  /* ---- PROGRESO ---- */
  function viewProgreso() {
    const plan = PLAN(), n = P().weeks.length;
    const vols = P().weeks.map((_, i) => weekVolume(i));
    const pesos = [];
    P().weeks.forEach((w, wi) => w.days.forEach(d => {
      if (d.peso !== '' && !isNaN(+d.peso)) pesos.push({ w: wi + 1, v: +d.peso });
    }));
    const prs = [];
    plan.forEach((p, di) => p.ex.forEach((e, ei) => {
      let best = 0, bw = 0, reps = 0;
      P().weeks.forEach((_, wi) => P().weeks[wi].days[di].ex[ei].s.forEach(s => {
        if (s.done && +s.kg > best) { best = +s.kg; bw = wi + 1; reps = +s.reps; }
      }));
      if (best) prs.push({ n: clean(e.n), kg: best, w: bw, reps, day: p.title });
    }));
    prs.sort((a, b) => b.kg - a.kg);

    const totalVol = vols.reduce((a, b) => a + b, 0);
    const totalSets = P().weeks.reduce((a, _, wi) => a + plan.reduce((b, _, di) => b + setsDone(di, wi), 0), 0);
    const fullDays = P().weeks.reduce((a, _, wi) =>
      a + plan.reduce((b, _, di) => b + (setsTotal(di) && setsDone(di, wi) === setsTotal(di) ? 1 : 0), 0), 0);

    return `
      <div class="vhead"><h1>Progreso</h1><p>${n} ${n === 1 ? 'semana registrada' : 'semanas registradas'}</p></div>
      <div class="tiles">
        <div class="tile gold"><div class="k">Volumen total</div><div class="v">${totalVol >= 10000
          ? (Math.round(totalVol / 100) / 10).toFixed(1).replace('.', ',') + '<small> t</small>'
          : nf.format(Math.round(totalVol)) + '<small> kg</small>'}</div><div class="d">Peso × reps acumulado</div></div>
        <div class="tile"><div class="k">Series hechas</div><div class="v">${totalSets}</div><div class="d">Desde la semana 1</div></div>
        <div class="tile ok"><div class="k">Sesiones cerradas</div><div class="v">${fullDays}</div><div class="d">Días al 100%</div></div>
        <div class="tile"><div class="k">Récords</div><div class="v">${prs.length}</div><div class="d">Ejercicios con marca</div></div>
      </div>
      <div class="card"><h3>Volumen por semana</h3>
        <p class="cap">Suma de peso × repeticiones de las series completadas.</p>
        ${vols.some(v => v > 0) ? barChart(vols) : '<p class="empty">Aún no hay series completadas.<br>Marca tus series en Hoy y aparecerán aquí.</p>'}</div>
      <div class="card"><h3>Peso corporal</h3>
        <p class="cap">${esc(P().nutri.ritmo)}</p>
        ${pesos.length > 1 ? lineChart(pesos) : '<p class="empty">Registra tu peso al menos dos veces<br>para ver la evolución.</p>'}</div>
      <div class="card"><h3>Tus mejores marcas</h3>
        <p class="cap">El peso más alto que has movido en cada ejercicio.</p>
        ${prs.length ? `<div class="rows" style="margin-top:10px">${prs.slice(0, 12).map(p => `
          <div class="row2"><span class="l">${esc(p.n)}<small>${p.day} · semana ${p.w}</small></span>
          <span class="r gold">${p.kg} kg × ${p.reps}</span></div>`).join('')}</div>`
        : '<p class="empty">Todavía sin marcas.<br>Completa series para registrarlas.</p>'}</div>`;
  }

  function barChart(vals) {
    const W = 320, H = 120, pad = 18, n = vals.length;
    const max = Math.max(...vals, 1), bw = Math.min(34, (W - pad * 2) / n - 6), step = (W - pad * 2) / n;
    const bars = vals.map((v, i) => {
      const h = Math.max(2, v / max * (H - 34)), x = pad + i * step + (step - bw) / 2, last = i === n - 1;
      return `<rect x="${x.toFixed(1)}" y="${(H - 20 - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4"
        fill="${last ? '#ffc53d' : 'rgba(255,197,61,.32)'}"/>
        <text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="#6b7280">S${i + 1}</text>
        ${v > 0 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(H - 25 - h).toFixed(1)}" text-anchor="middle" font-size="9"
          font-weight="700" fill="${last ? '#ffc53d' : '#6b7280'}">${Math.round(v / 1000 * 10) / 10}t</text>` : ''}`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Volumen por semana">
      <line x1="${pad}" y1="${H - 20}" x2="${W - pad}" y2="${H - 20}" stroke="#242932"/>${bars}</svg>`;
  }

  function lineChart(pts) {
    const W = 320, H = 120, pad = 26;
    const vs = pts.map(p => p.v), min = Math.min(...vs) - 0.6, max = Math.max(...vs) + 0.6;
    const x = i => pad + i * ((W - pad * 2) / Math.max(1, pts.length - 1));
    const y = v => 18 + (1 - (v - min) / (max - min || 1)) * (H - 46);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const area = `${d} L${x(pts.length - 1).toFixed(1)},${H - 22} L${x(0).toFixed(1)},${H - 22} Z`;
    const dots = pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${i === pts.length - 1 ? 4 : 2.6}"
      fill="${i === pts.length - 1 ? '#ffc53d' : '#57c7ff'}"/>`).join('');
    const first = pts[0].v, last = pts[pts.length - 1].v, diff = (last - first).toFixed(1);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso corporal">
      <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#57c7ff" stop-opacity=".22"/><stop offset="1" stop-color="#57c7ff" stop-opacity="0"/></linearGradient></defs>
      <path d="${area}" fill="url(#g1)"/>
      <path d="${d}" fill="none" stroke="#57c7ff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${dots}
      <text x="${pad}" y="12" font-size="9.5" fill="#6b7280">${first} kg</text>
      <text x="${W - pad}" y="12" text-anchor="end" font-size="9.5" font-weight="700"
        fill="${diff >= 0 ? '#34d399' : '#fb7185'}">${last} kg (${diff >= 0 ? '+' : ''}${diff})</text></svg>`;
  }

  /* ---- PLAN ---- */
  function viewPlanView() {
    const p = P(), nu = p.nutri;
    const obj = { ganar: 'Ganar músculo', recomp: 'Recomposición', perder: 'Perder grasa' }[p.objetivo];
    const days = p.plan.map((d, i) => `
      <div class="card"><h3>Día ${i + 1} · ${d.title}</h3><p class="cap">${esc(d.tag)}</p>
        <div class="rows" style="margin-top:8px">
          ${d.ex.map(e => `<div class="row2"><span class="l">${esc(clean(e.n))}<small>descanso ${e.rest}</small></span>
            <span class="r">${e.obj}</span></div>`).join('')}
        </div></div>`).join('');

    return `
      <div class="vhead"><h1>Tu plan</h1><p>${esc(p.nombre)} · ${p.edad} años · ${p.talla} cm · ${p.peso} kg · ${obj}</p></div>
      <div class="tiles">
        <div class="tile gold"><div class="k">Calorías al día</div><div class="v">${nf.format(nu.kcal)}</div>
          <div class="d">Días de entrenamiento</div></div>
        <div class="tile ok"><div class="k">Proteína</div><div class="v">${nu.prot}<small> g</small></div>
          <div class="d">Repartida en 3-4 comidas</div></div>
      </div>
      <div class="card"><h3>Tus números</h3>
        <div class="rows" style="margin-top:10px">
          <div class="row2"><span class="l">Ritmo esperado<small>Pésate 1 vez por semana, en ayunas</small></span><span class="r">${esc(nu.ritmo)}</span></div>
          <div class="row2"><span class="l">Agua<small>Más si entrenas con calor</small></span><span class="r">${nu.agua} L/día</span></div>
          <div class="row2"><span class="l">Pasos diarios<small>Lo que más ayuda con la grasa</small></span><span class="r">8.000-10.000</span></div>
          <div class="row2"><span class="l">Sueño<small>Es la mitad del resultado</small></span><span class="r">7-8 h</span></div>
          <div class="row2"><span class="l">Intensidad<small>Las últimas 2-3 reps deben costar</small></span><span class="r">1-2 del fallo</span></div>
        </div>
        <p class="cap" style="margin-top:12px">Calorías estimadas con la fórmula de Mifflin-St Jeor a partir de tu edad,
        talla, peso y sexo. Son un punto de partida: ajústalas según cómo evolucione tu peso.</p>
      </div>
      ${days}
      <div class="card"><h3>Cambiar tus datos</h3>
        <p class="cap">Si cambia tu peso, tus días disponibles o tu objetivo, la rutina se recalcula. Tu historial se conserva.</p>
        <div class="wizact" style="margin-top:12px"><button class="cta" id="editar">Editar perfil y rutina</button></div></div>`;
  }

  /* ===========================================================
     EVENTOS
     =========================================================== */
  function bind() {
    $$('.dchip').forEach(b => b.onclick = () => { curD = +b.dataset.day; openEx = firstOpen(); render(); });
    $$('[data-goday]').forEach(b => b.onclick = () => { curD = +b.dataset.goday; view = 'hoy'; openEx = firstOpen(); render(); });

    const ed = $('#editar'); if (ed) ed.onclick = () => editarSheet();
    const f = $('#fecha'); if (f) f.onchange = () => { day().fecha = f.value; save(); };
    const pw = $('#peso'); if (pw) pw.oninput = () => { day().peso = pw.value; save(); };
    const nt = $('#notas'); if (nt) nt.oninput = () => { day().notas = nt.value; save(); };

    $$('.ex').forEach(card => {
      const ei = +card.dataset.ex;
      $('[data-act="toggle"]', card).onclick = () => {
        openEx = openEx === ei ? -1 : ei;
        $$('.ex').forEach(c => {
          const on = +c.dataset.ex === openEx;
          c.classList.toggle('open', on);
          $('[data-act="toggle"]', c).setAttribute('aria-expanded', on);
        });
        if (openEx === ei) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };

      $$('.setrow[data-si]', card).forEach(row => {
        const si = +row.dataset.si, s = day().ex[ei].s[si];
        const kg = $('.kg', row), reps = $('.reps', row);
        const write = () => { s.kg = kg.value; s.reps = reps.value; save(); refresh(ei); };
        kg.oninput = write; reps.oninput = write;

        $('[data-act="usePrev"]', row).onclick = () => {
          const pv = prevDay(curD).ex[ei].s[si];
          kg.value = pv.kg; reps.value = pv.reps; write();
        };
        $('[data-act="tick"]', row).onclick = () => {
          if (!s.done && (s.kg === '' || s.reps === '')) {
            const pv = prevDay(curD) ? prevDay(curD).ex[ei].s[si] : null;
            if (s.kg === '' && pv && pv.kg !== '') s.kg = pv.kg;
            if (s.reps === '') s.reps = String(PLAN()[curD].ex[ei].min || (pv && pv.reps) || '');
            if (s.kg === '' || s.reps === '') { kg.focus(); toast('Anota kg y reps primero'); return; }
            kg.value = s.kg; reps.value = s.reps;
          }
          s.done = !s.done;
          row.classList.toggle('ok', s.done);
          $('[data-act="tick"]', row).setAttribute('aria-pressed', s.done);
          if (s.done) {
            buzz(18); keepAwake();
            const next = day().ex[ei].s[si + 1];
            if (next && next.kg === '') {
              next.kg = s.kg;
              const ni = $(`.setrow[data-ei="${ei}"][data-si="${si + 1}"] .kg`, card);
              if (ni) ni.value = s.kg;
            }
            const before = bestBefore(curD, ei, curW);
            if (before && +s.kg > before) toast('¡Récord personal! ' + s.kg + ' kg', true);
            startRest(PLAN()[curD].ex[ei], ei, si);
            advance(ei);
          }
          save(); refresh(ei);
        };
      });

      const fp = $('[data-act="fillPrev"]', card);
      if (fp) fp.onclick = () => {
        const pv = prevDay(curD); if (!pv) return;
        day().ex[ei].s.forEach((s, si) => {
          const q = pv.ex[ei].s[si];
          if (q && q.kg !== '') { s.kg = q.kg; s.reps = q.reps; }
        });
        save(); rerenderCard(ei); toast('Valores de la semana pasada copiados');
      };
      $('[data-act="detail"]', card).onclick = () => exerciseSheet(ei);
      $('[data-act="fillAll"]', card).onclick = () => {
        const def = PLAN()[curD].ex[ei];
        let ref = day().ex[ei].s.find(s => s.kg !== '');
        const pv = prevDay(curD);
        if (!ref && pv) ref = pv.ex[ei].s.find(s => s.kg !== '');
        if (!ref) { toast('Anota al menos una serie primero'); return; }
        day().ex[ei].s.forEach(s => {
          if (s.kg === '') s.kg = ref.kg;
          if (s.reps === '') s.reps = String(def.min || ref.reps || '');
          s.done = true;
        });
        save(); rerenderCard(ei); buzz(18);
      };
    });
  }

  const firstOpen = () => {
    const i = PLAN()[curD].ex.findIndex((e, ei) => day().ex[ei].s.some(s => !s.done));
    return i === -1 ? 0 : i;
  };

  function advance(ei) {
    if (day().ex[ei].s.some(s => !s.done)) return;
    const next = PLAN()[curD].ex.findIndex((_, i) => i > ei && day().ex[i].s.some(s => !s.done));
    if (next === -1) { toast('Sesión completa. Buen trabajo.', true); return; }
    openEx = next;
    $$('.ex').forEach(c => {
      const on = +c.dataset.ex === next;
      c.classList.toggle('open', on);
      $('[data-act="toggle"]', c).setAttribute('aria-expanded', on);
      if (on) setTimeout(() => c.scrollIntoView({ block: 'center', behavior: 'smooth' }), 220);
    });
  }

  function refresh(ei) {
    const card = $(`.ex[data-ex="${ei}"]`); if (!card) return;
    const e = PLAN()[curD].ex[ei], entry = day().ex[ei];
    const dn = entry.s.filter(s => s.done).length;
    $('.counter', card).innerHTML = `<b>${dn}</b>/${e.sets}`;
    card.classList.toggle('done', dn === e.sets);
    const nextIdx = entry.s.findIndex(s => !s.done);
    $$('.setrow[data-si]', card).forEach((row, si) => {
      row.classList.toggle('ok', entry.s[si].done);
      row.classList.toggle('next', !entry.s[si].done && si === nextIdx);
    });
    const st = status(curD, ei);
    $('.status', card).className = 'status ' + st.cls;
    $('.status', card).innerHTML = (st.pr ? '<span class="pr">RÉCORD</span>' : '') + `<span>${esc(st.txt)}</span>`;

    const mt = $('#metrics'); if (mt) mt.innerHTML = metricsHTML();
    const total = setsTotal(curD), pct = total ? Math.round(setsDone() / total * 100) : 0;
    const rv = $('#ringVal');
    if (rv) {
      rv.textContent = pct + '%';
      const c = $('.ring circle:last-child'), C = 2 * Math.PI * 25;
      c.setAttribute('stroke-dashoffset', C * (1 - pct / 100));
      c.setAttribute('stroke', pct >= 100 ? '#34d399' : '#ffc53d');
    }
    const chip = $(`.dchip[data-day="${curD}"] .dot`);
    if (chip) {
      chip.className = pct >= 100 ? 'dot full' : pct > 0 ? 'dot part' : 'dot';
      chip.style.setProperty('--p', pct + '%');
    }
  }

  function rerenderCard(ei) {
    const card = $(`.ex[data-ex="${ei}"]`); if (!card) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = exCard(PLAN()[curD].ex[ei], ei);
    card.replaceWith(wrap.firstElementChild);
    bind(); refresh(ei);
  }

  /* ---------------- pantalla encendida ---------------- */
  let wake = null;
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator && !wake) {
        wake = await navigator.wakeLock.request('screen');
        wake.addEventListener('release', () => { wake = null; });
      }
    } catch (_) { /* opcional */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !wake && P() && setsDone() > 0) keepAwake();
  });

  /* ---------------- barra sobre el teclado ---------------- */
  let accInput = null;
  const accBar = $('#accbar');
  function showAcc(input) {
    accInput = input;
    const isKg = input.classList.contains('kg');
    $('#accLbl').textContent = isKg ? 'kg' : 'reps';
    $$('#accbar [data-step]').forEach((b, i) => {
      const step = isKg ? 2.5 : 1;
      b.dataset.step = (i === 0 ? -step : step);
      b.textContent = (i === 0 ? '−' : '+') + step;
    });
    accBar.classList.add('show'); placeAcc();
  }
  const hideAcc = () => { accBar.classList.remove('show'); accInput = null; };
  function placeAcc() {
    const vv = window.visualViewport; if (!vv) return;
    accBar.style.transform = `translateY(${-Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px)`;
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => { if (accInput) placeAcc(); });
    window.visualViewport.addEventListener('scroll', () => { if (accInput) placeAcc(); });
  }
  document.addEventListener('focusin', e => { if (e.target.matches('.setrow input')) showAcc(e.target); });
  document.addEventListener('focusout', e => {
    if (!e.target.matches('.setrow input')) return;
    setTimeout(() => { const a = document.activeElement; if (!a || !a.matches('.setrow input')) hideAcc(); }, 80);
  });
  $$('#accbar [data-step]').forEach(b => {
    b.addEventListener('pointerdown', ev => ev.preventDefault());
    b.onclick = () => {
      if (!accInput) return;
      const v = Math.max(0, Math.round(((+accInput.value || 0) + +b.dataset.step) * 100) / 100);
      accInput.value = v || '';
      accInput.dispatchEvent(new Event('input', { bubbles: true }));
      buzz(8);
    };
  });
  $('#accDone').addEventListener('pointerdown', ev => ev.preventDefault());
  $('#accDone').onclick = () => { if (accInput) accInput.blur(); hideAcc(); };

  /* ---------------- descanso ---------------- */
  let restEnd = 0, restTotal = 0, restTick = null;
  function startRest(def, ei, si) {
    if (!P().settings.rest) return;
    if (si + 1 >= def.sets && ei + 1 >= PLAN()[curD].ex.length) return;
    const total = secs(def.rest);
    restTotal = total; restEnd = Date.now() + total * 1000;
    $('#restTitle').textContent = 'Descanso';
    $('#restSub').textContent = si + 1 < def.sets
      ? `Luego: serie ${si + 2} de ${clean(def.n)}` : 'Siguiente ejercicio';
    $('#rest').classList.add('show'); $('#rest').classList.remove('over', 'warn');
    const line = $('#restLine');
    line.style.transition = 'none'; line.style.width = '100%';
    void line.offsetWidth;
    line.style.transition = `width ${total * 1000}ms linear`; line.style.width = '0%';
    clearInterval(restTick); restTick = setInterval(tickRest, 250); tickRest();
  }
  function tickRest() {
    const left = Math.max(0, Math.round((restEnd - Date.now()) / 1000));
    $('#restClock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('#rest').classList.toggle('warn', left > 0 && left <= 10);
    if (left <= 0) {
      clearInterval(restTick); restTick = null;
      $('#rest').classList.remove('warn'); $('#rest').classList.add('over');
      $('#restTitle').textContent = '¡A darle!';
      beep(); buzz([90, 60, 90]);
      setTimeout(() => $('#rest').classList.remove('show'), 4000);
    }
  }
  const addRest = d => {
    if (!restTick && !$('#rest').classList.contains('show')) return;
    restEnd += d * 1000;
    const left = Math.max(0, restEnd - Date.now()), line = $('#restLine');
    line.style.transition = 'none';
    line.style.width = Math.min(100, left / (restTotal * 1000) * 100) + '%';
    void line.offsetWidth;
    line.style.transition = `width ${left}ms linear`; line.style.width = '0%';
    if (!restTick) { $('#rest').classList.remove('over'); restTick = setInterval(tickRest, 250); }
    tickRest();
  };
  $('#restPlus').onclick = () => addRest(15);
  $('#restMinus').onclick = () => addRest(-15);
  $('#restSkip').onclick = () => {
    clearInterval(restTick); restTick = null;
    $('#rest').classList.remove('show', 'over', 'warn');
  };

  /* ---------------- hojas ---------------- */
  function openSheet(title, html) {
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = html;
    $('#sheet').classList.add('show'); $('#scrim').classList.add('show');
  }
  const closeSheet = () => { $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); };
  $('#scrim').onclick = closeSheet;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  function exerciseSheet(ei) {
    const def = PLAN()[curD].ex[ei];
    const hist = [], byReps = {};
    let best = 0, bestReps = 0;
    P().weeks.forEach((w, wi) => {
      const sets = w.days[curD].ex[ei].s.filter(s => s.done && s.kg !== '');
      if (!sets.length) return;
      hist.push({ w: wi + 1, txt: sets.map(s => `${s.kg}×${s.reps}`).join('  ·  '),
        vol: sets.reduce((a, s) => a + (+s.kg) * (+s.reps), 0) });
      sets.forEach(s => {
        const r = +s.reps, kg = +s.kg;
        if (!byReps[r] || kg > byReps[r]) byReps[r] = kg;
        const e1 = kg * (1 + r / 30);
        if (e1 > best) { best = e1; bestReps = r; }
      });
    });
    const reps = Object.keys(byReps).map(Number).sort((a, b) => a - b);
    openSheet(clean(def.n), `
      <div style="padding:0 12px 4px">
        <p style="color:var(--tx3);font-size:12.5px;margin:0 0 14px">Objetivo ${def.obj} · descanso ${def.rest}</p>
        ${best ? `<div class="tiles" style="margin:0 0 6px">
          <div class="tile gold"><div class="k">1RM estimado</div><div class="v">${Math.round(best)}<small> kg</small></div>
            <div class="d">Epley, con tu mejor serie de ${bestReps} reps</div></div>
          <div class="tile"><div class="k">Sesiones</div><div class="v">${hist.length}</div><div class="d">Con series registradas</div></div></div>` : ''}
        ${reps.length ? `<h3 style="font-size:12.5px;margin:18px 0 8px;color:var(--tx2)">Mejor peso por repeticiones</h3>
          <div class="rows" style="margin:0">${reps.map(r =>
            `<div class="row2"><span class="l">${r} repeticiones</span><span class="r gold">${byReps[r]} kg</span></div>`).join('')}</div>` : ''}
        ${hist.length ? `<h3 style="font-size:12.5px;margin:18px 0 8px;color:var(--tx2)">Historial</h3>
          <div class="rows" style="margin:0">${hist.slice().reverse().map(h =>
            `<div class="row2"><span class="l">Semana ${h.w}<small>${esc(h.txt)}</small></span>
             <span class="r">${nf.format(Math.round(h.vol))} kg</span></div>`).join('')}</div>`
          : '<p class="empty">Todavía sin series completadas de este ejercicio.</p>'}
      </div>`);
  }

  function editarSheet() {
    const p = P();
    const campos = [
      { k: 'peso', l: 'Peso actual', t: 'number', un: 'kg', paso: 0.1 },
      { k: 'edad', l: 'Edad', t: 'number', un: 'años', paso: 1 },
      { k: 'talla', l: 'Altura', t: 'number', un: 'cm', paso: 1 },
    ];
    openSheet('Editar perfil', `
      <div style="padding:0 4px">
        <div class="rows" style="margin:0 0 12px">
          ${campos.map(c => `<div class="field"><label for="e-${c.k}">${c.l}</label>
            <input id="e-${c.k}" type="number" step="${c.paso}" inputmode="decimal" value="${p[c.k]}"></div>`).join('')}
        </div>
        <p class="cap" style="margin:0 0 6px">Objetivo</p>
        <div class="opts mini2">${[['ganar', 'Ganar músculo'], ['recomp', 'Recomposición'], ['perder', 'Perder grasa']]
          .map(([v, l]) => `<button class="opt${p.objetivo === v ? ' on' : ''}" data-o="${v}"><span class="ol">${l}</span></button>`).join('')}</div>
        <p class="cap" style="margin:14px 0 6px">Días por semana</p>
        <div class="opts mini2">${[3, 4, 5, 6].map(v =>
          `<button class="opt${p.dias === v ? ' on' : ''}" data-d="${v}"><span class="ol">${v} días</span></button>`).join('')}</div>
        <p class="cap" style="margin:14px 0 6px">Equipo</p>
        <div class="opts mini2">${[['gym', 'Gimnasio'], ['maq', 'Máquinas'], ['casa', 'En casa']]
          .map(([v, l]) => `<button class="opt${p.equipo === v ? ' on' : ''}" data-q="${v}"><span class="ol">${l}</span></button>`).join('')}</div>
        <div class="wizact" style="margin-top:18px"><button class="cta" id="guardarP">Guardar y recalcular</button></div>
        <p class="cap" style="margin-top:10px">Tu historial se conserva. Si cambian los ejercicios, las series nuevas empiezan vacías.</p>
      </div>`);

    let sel = { objetivo: p.objetivo, dias: p.dias, equipo: p.equipo };
    const pick = (attr, key, cast) => $$(`#sheetBody [data-${attr}]`).forEach(b => b.onclick = () => {
      sel[key] = cast(b.dataset[attr]);
      $$(`#sheetBody [data-${attr}]`).forEach(x => x.classList.remove('on'));
      b.classList.add('on');
    });
    pick('o', 'objetivo', String); pick('d', 'dias', Number); pick('q', 'equipo', String);

    $('#guardarP').onclick = () => {
      campos.forEach(c => {
        const v = +$('#e-' + c.k).value;
        if (v > 0) p[c.k] = v;
      });
      Object.assign(p, sel);
      closeSheet(); regenerar(); toast('Rutina actualizada');
    };
  }

  $('#weekBtn').onclick = () => {
    const list = P().weeks.map((w, i) => {
      const vol = weekVolume(i);
      return `<button data-w="${i}" class="${i === curW ? 'on' : ''}">
        ${ic('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18"/>')}
        <span>Semana ${i + 1}<small>${weekRange(w)} · ${vol ? nf.format(Math.round(vol)) + ' kg' : 'sin registros'}</small></span></button>`;
    }).join('');
    openSheet('Semanas', list + `
      <button data-act="newWeek" style="color:var(--gold)">
        ${ic('<path d="M12 5v14M5 12h14"/>')}<span>Nueva semana<small>Con los pesos de esta como referencia</small></span></button>
      ${P().weeks.length > 1 ? `<button data-act="delWeek" style="color:var(--bad)">
        ${ic('<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>')}<span>Borrar semana ${curW + 1}<small>No se puede deshacer</small></span></button>` : ''}`);

    $$('#sheetBody [data-w]').forEach(b => b.onclick = () => { curW = +b.dataset.w; openEx = firstOpen(); closeSheet(); render(); });
    $('#sheetBody [data-act="newWeek"]').onclick = () => {
      P().weeks.push(emptyWeek(PLAN())); curW = P().weeks.length - 1; openEx = 0;
      save(); closeSheet(); render(); toast('Semana ' + (curW + 1) + ' creada');
    };
    const del = $('#sheetBody [data-act="delWeek"]');
    if (del) del.onclick = () => {
      if (!confirm(`¿Borrar la semana ${curW + 1} y todos sus registros?`)) return;
      P().weeks.splice(curW, 1); curW = Math.min(curW, P().weeks.length - 1);
      save(); closeSheet(); render(); toast('Semana borrada');
    };
  };

  $('#menuBtn').onclick = () => {
    const s = P().settings;
    openSheet('Ajustes y datos', `
      <label class="${s.rest ? 'on' : ''}" data-set="rest">
        ${ic('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>')}
        <span style="flex:1">Temporizador de descanso<small>Arranca al marcar una serie</small></span>
        <span class="sw ${s.rest ? 'on' : ''}"></span></label>
      <label class="${s.vibrate ? 'on' : ''}" data-set="vibrate">
        ${ic('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M4 9v6M20 9v6"/>')}
        <span style="flex:1">Vibración<small>No disponible en iPhone</small></span>
        <span class="sw ${s.vibrate ? 'on' : ''}"></span></label>
      <label class="${s.sound ? 'on' : ''}" data-set="sound">
        ${ic('<path d="M11 5L6 9H3v6h3l5 4zM16 9a4 4 0 010 6"/>')}
        <span style="flex:1">Aviso sonoro<small>Dos tonos al terminar el descanso</small></span>
        <span class="sw ${s.sound ? 'on' : ''}"></span></label>
      <button data-act="print">${ic('<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/>')}
        <span>Imprimir o guardar en PDF<small>La semana ${curW + 1} completa</small></span></button>
      <button data-act="export">${ic('<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>')}
        <span>Descargar respaldo<small>Archivo .json con todos los perfiles</small></span></button>
      <button data-act="import">${ic('<path d="M12 15V3M7 8l5-5 5 5M4 19h16"/>')}
        <span>Importar respaldo<small>Reemplaza los datos de este dispositivo</small></span></button>
      <button data-act="switch">${ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>')}
        <span>Cambiar de perfil<small>${db.perfiles.length} ${db.perfiles.length === 1 ? 'perfil' : 'perfiles'} en este dispositivo</small></span></button>`);

    $$('#sheetBody [data-set]').forEach(l => l.onclick = e => {
      e.preventDefault();
      const k = l.dataset.set;
      P().settings[k] = !P().settings[k];
      l.classList.toggle('on', P().settings[k]);
      $('.sw', l).classList.toggle('on', P().settings[k]);
      if (k === 'sound' && P().settings[k]) beep();
      save();
    });
    $('#sheetBody [data-act="print"]').onclick = () => { closeSheet(); printWeek(); };
    $('#sheetBody [data-act="export"]').onclick = () => { closeSheet(); exportJSON(); };
    $('#sheetBody [data-act="import"]').onclick = () => { closeSheet(); $('#importInput').click(); };
    $('#sheetBody [data-act="switch"]').onclick = () => { db.activo = null; save(); closeSheet(); render(); };
  };

  /* ---------------- datos ---------------- */
  function exportJSON() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gympro-open-${today()}.json`;
    a.click(); URL.revokeObjectURL(a.href);
    toast('Respaldo descargado');
  }
  $('#importInput').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.perfiles)) throw new Error('formato');
        db = d;
        if (!P()) db.activo = db.perfiles.length ? db.perfiles[0].id : null;
        curW = P() ? P().weeks.length - 1 : 0; curD = P() ? diaDeHoy() : 0; openEx = 0;
        save(); render(); toast('Respaldo importado');
      } catch (_) { toast('Ese archivo no es un respaldo válido'); }
    };
    r.readAsText(f); e.target.value = '';
  };

  function printWeek() {
    const p = P(), w = week();
    const secciones = p.plan.map((pl, di) => {
      const d = w.days[di];
      const filas = pl.ex.map((e, ei) => {
        const cells = d.ex[ei].s.map(s =>
          `<td${s.done ? ' class="ok"' : ''}>${s.kg !== '' || s.reps !== '' ? `${s.kg || '?'}&times;${s.reps || '?'}` : '·'}</td>`).join('');
        return `<tr><td class="l">${esc(clean(e.n))}</td><td class="o">${e.obj}</td>${cells}</tr>`;
      }).join('');
      const cols = Math.max(...pl.ex.map(e => e.sets));
      const th = Array.from({ length: cols }, (_, i) => `<th>S${i + 1}</th>`).join('');
      const meta = [d.fecha, d.peso ? d.peso + ' kg' : ''].filter(Boolean).join(' · ');
      return `<section><h2>Día ${di + 1} — ${pl.title} <small>${esc(pl.tag)}</small></h2>
        ${meta ? `<p class="m">${esc(meta)}</p>` : ''}
        <table><thead><tr><th class="l">Ejercicio</th><th>Objetivo</th>${th}</tr></thead><tbody>${filas}</tbody></table>
        ${d.notas ? `<p class="n">${esc(d.notas)}</p>` : ''}</section>`;
    }).join('');

    const win = window.open('', '_blank');
    if (!win) { toast('Permite las ventanas emergentes para imprimir'); return; }
    win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
      <title>GYM PRO Open · ${esc(p.nombre)} · Semana ${curW + 1}</title><style>
      body{font:11px/1.45 system-ui,sans-serif;color:#16181d;margin:22px;font-variant-numeric:tabular-nums}
      h1{font-size:19px;margin:0 0 2px;letter-spacing:-.02em} h1 i{font-style:normal;color:#b98700}
      .sub{color:#6a7080;margin:0 0 16px}
      h2{font-size:12.5px;margin:15px 0 4px;border-bottom:2px solid #ffc53d;padding-bottom:3px}
      h2 small{color:#6a7080;font-weight:400;font-size:10px}
      .m{color:#444;margin:3px 0 5px} .n{color:#555;font-size:10px;margin:4px 0 0;font-style:italic}
      table{border-collapse:collapse;width:100%} th,td{border:1px solid #ccd0d8;padding:4px 7px;text-align:center}
      th{background:#f1f2f5;font-size:9px;text-transform:uppercase;letter-spacing:.05em}
      .l{text-align:left} .o{white-space:nowrap;font-weight:600} td.ok{background:#eefaf3;font-weight:700}
      section{break-inside:avoid} @media print{@page{margin:13mm}}</style></head><body>
      <h1>GYM <i>PRO</i> — ${esc(p.nombre)}</h1>
      <p class="sub">Semana ${curW + 1} · del ${weekStart(w)} · volumen ${nf.format(Math.round(weekVolume(curW)))} kg</p>
      ${secciones}</body></html>`);
    win.document.close();
    setTimeout(() => { win.focus(); win.print(); }, 400);
  }

  /* ---------------- arranque ---------------- */
  $$('#nav button').forEach(b => b.onclick = () => { view = b.dataset.view; render(); });
  $('#whoBtn').onclick = () => { db.activo = null; save(); render(); };

  if (P()) { curW = P().weeks.length - 1; curD = diaDeHoy(); openEx = firstOpen(); }
  render();
})();
