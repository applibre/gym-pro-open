/* ===========================================================
   GYM PRO Open · motor de rutinas
   Genera un plan de entrenamiento y objetivos de nutrición a
   partir del perfil. Todo son reglas editables: si haces fork,
   este es el archivo que quieres personalizar.
   =========================================================== */

/* ---------- catálogo de ejercicios ----------
   Cada movimiento tiene tres variantes según el equipo:
   gym  = gimnasio completo (barras, mancuernas, máquinas, poleas)
   maq  = solo máquinas y poleas
   casa = en casa (mancuernas, bandas y peso corporal)          */
const DB = {
  jalonAncho:      { gym: 'Jalón al pecho agarre ancho', maq: 'Jalón al pecho agarre ancho', casa: 'Dominadas (o remo invertido bajo una mesa)' },
  jalonNeutro:     { gym: 'Jalón al pecho agarre neutro/estrecho', maq: 'Jalón al pecho agarre neutro/estrecho', casa: 'Dominadas agarre neutro (o con banda)' },
  remoPecho:       { gym: 'Remo con barra', maq: 'Remo en máquina con pecho apoyado', casa: 'Remo con mancuerna a una mano' },
  remoMaquina:     { gym: 'Remo en máquina agarre ancho', maq: 'Remo en máquina agarre ancho', casa: 'Remo con mancuernas a dos manos inclinado' },
  remoBajo:        { gym: 'Remo en polea baja agarre estrecho', maq: 'Remo en polea baja agarre estrecho', casa: 'Remo con banda sentado' },
  pullover:        { gym: 'Jalón con brazos rectos (cuerda)', maq: 'Jalón con brazos rectos (cuerda)', casa: 'Pull-over con mancuerna' },
  pajaros:         { gym: 'Pájaros en máquina (reverse pec deck)', maq: 'Pájaros en máquina (reverse pec deck)', casa: 'Pájaros con mancuernas inclinado' },
  laterales:       { gym: 'Elevaciones laterales en polea', maq: 'Elevaciones laterales en máquina o polea', casa: 'Elevaciones laterales con mancuernas' },
  lateralesMan:    { gym: 'Elevaciones laterales con mancuernas', maq: 'Elevaciones laterales en polea a una mano', casa: 'Elevaciones laterales con mancuernas' },
  curlBarra:       { gym: 'Curl de bíceps con barra', maq: 'Curl de bíceps en polea con barra', casa: 'Curl de bíceps con mancuernas' },
  curlMartillo:    { gym: 'Curl martillo con mancuernas', maq: 'Curl martillo en polea con cuerda', casa: 'Curl martillo con mancuernas' },
  curlPred:        { gym: 'Curl predicador en máquina o banco', maq: 'Curl predicador en máquina', casa: 'Curl concentrado con mancuerna' },
  pressPlano:      { gym: 'Press de banca con barra', maq: 'Press plano en máquina', casa: 'Flexiones lastradas (o press de suelo con mancuernas)' },
  pressInclinado:  { gym: 'Press inclinado con mancuernas', maq: 'Press inclinado en máquina', casa: 'Flexiones con pies elevados' },
  aperturas:       { gym: 'Aperturas en pec deck', maq: 'Aperturas en pec deck', casa: 'Aperturas con mancuernas en el suelo' },
  cruces:          { gym: 'Cruces en polea de alto a bajo', maq: 'Cruces en polea de alto a bajo', casa: 'Aperturas con banda' },
  pressHombro:     { gym: 'Press militar con barra o mancuernas', maq: 'Press de hombro en máquina', casa: 'Press de hombro con mancuernas' },
  fondos:          { gym: 'Fondos en paralelas (o máquina asistida)', maq: 'Fondos en máquina asistida', casa: 'Fondos entre dos sillas' },
  extTriceps:      { gym: 'Extensión de tríceps en polea (cuerda)', maq: 'Extensión de tríceps en polea (cuerda)', casa: 'Extensión de tríceps con banda' },
  extSobreCabeza:  { gym: 'Extensión de tríceps sobre la cabeza (cuerda)', maq: 'Extensión de tríceps sobre la cabeza (cuerda)', casa: 'Extensión trasnuca con mancuerna' },
  sentadilla:      { gym: 'Sentadilla con barra', maq: 'Sentadilla hack o máquina pendular', casa: 'Sentadilla goblet con mancuerna' },
  prensa:          { gym: 'Prensa de piernas', maq: 'Prensa de piernas', casa: 'Sentadilla búlgara con mancuernas' },
  prensaAlta:      { gym: 'Prensa con pies altos y juntos', maq: 'Prensa con pies altos y juntos', casa: 'Zancada inversa con mancuernas' },
  extCuadriceps:   { gym: 'Extensión de cuádriceps', maq: 'Extensión de cuádriceps', casa: 'Sentadilla sissy (o zancada estática)' },
  curlFemSentado:  { gym: 'Curl femoral sentado', maq: 'Curl femoral sentado', casa: 'Curl femoral con banda tumbado' },
  curlFemAcostado: { gym: 'Curl femoral acostado', maq: 'Curl femoral acostado', casa: 'Curl nórdico asistido' },
  rumano:          { gym: 'Peso muerto rumano con barra', maq: 'Hiperextensiones 45° con disco', casa: 'Peso muerto rumano con mancuernas' },
  hipthrust:       { gym: 'Hip thrust con barra', maq: 'Máquina de glúteo (hip thrust o patada)', casa: 'Hip thrust a una pierna con mancuerna' },
  abductores:      { gym: 'Abductores en máquina', maq: 'Abductores en máquina', casa: 'Abducción de cadera con banda, de lado' },
  zancadas:        { gym: 'Zancadas con mancuernas', maq: 'Prensa a una pierna', casa: 'Zancadas caminando' },
  gemeloPie:       { gym: 'Elevación de talones de pie', maq: 'Elevación de talones de pie', casa: 'Elevación de talones a una pierna en un escalón' },
  gemeloSentado:   { gym: 'Elevación de talones sentado', maq: 'Elevación de talones sentado', casa: 'Elevación de talones sentado con peso en las rodillas' },
  crunch:          { gym: 'Crunch en polea', maq: 'Crunch en máquina', casa: 'Crunch en el suelo' },
  plancha:         { gym: 'Plancha abdominal', maq: 'Plancha abdominal', casa: 'Plancha abdominal' },
  elevPiernas:     { gym: 'Elevación de piernas en silla romana', maq: 'Elevación de piernas en silla romana', casa: 'Elevación de piernas tumbado' },
};

/* ---------- generador ---------- */
function genPlan(p) {
  const sets = p.experiencia === 'novato' ? 3 : 4;
  const extra = p.edad >= 45 ? 15 : 0;              // más descanso a partir de 45
  const eq = p.equipo;

  // mk('clave', min, max, descansoBase, estrella)
  const mk = (key, min, max, rest, star) => {
    const def = { n: DB[key][eq], sets, min, max, rest: (rest + extra) + 's' };
    def.obj = min === max ? `${sets} × ${min}` : `${sets} × ${min}-${max}`;
    if (star) { def.star = true; def.n = '★ ' + def.n; }
    if (key === 'plancha') { def.min = null; def.max = null; def.obj = `${sets} × 30-45s`; }
    return def;
  };
  const day = (id, num, title, kind, tag, ex) => ({ id, num, title, kind, tag, ex });
  const inf = p.enfasis === 'inferior', sup = p.enfasis === 'superior';

  /* ----- bloques reutilizables ----- */
  const pullA = n => day('pullA', n, 'TIRÓN A', 'pull', 'Espalda ancha + Bíceps + Hombro', [
    mk('jalonAncho', 10, 12, 90), mk('remoPecho', 10, 12, 90), mk('remoBajo', 12, 15, 75),
    mk('pullover', 12, 15, 60), mk('pajaros', 15, 20, 60), mk('laterales', 12, 20, 45, true),
    mk('curlBarra', 10, 12, 60), mk('curlMartillo', 12, 15, 60), mk('crunch', 15, 20, 45),
  ]);
  const pullB = n => day('pullB', n, 'TIRÓN B', 'pull', 'Espalda grosor + Bíceps + Hombro', [
    mk('jalonNeutro', 10, 12, 90), mk('remoMaquina', 10, 12, 90), mk('pullover', 13, 15, 60),
    mk('pajaros', 15, 20, 60), mk('laterales', 12, 20, 45, true), mk('curlPred', 10, 12, 60),
    mk('curlMartillo', 12, 15, 60), mk('elevPiernas', 12, 15, 45),
  ]);
  const pushA = n => day('pushA', n, 'EMPUJE A', 'push', 'Pecho + Hombro + Tríceps', [
    mk('pressPlano', 8, 10, 120), mk('pressInclinado', 10, 12, 90), mk('aperturas', 12, 15, 60),
    mk('pressHombro', 10, 12, 90), mk('lateralesMan', 12, 20, 45, true),
    mk('extTriceps', 10, 12, 60), mk('extSobreCabeza', 12, 15, 60), mk('plancha', 0, 0, 45),
  ]);
  const pushB = n => day('pushB', n, 'EMPUJE B', 'push', 'Pecho superior + Hombro + Tríceps', [
    mk('pressInclinado', 8, 10, 120), mk('pressPlano', 10, 12, 90), mk('cruces', 12, 15, 60),
    mk('pressHombro', 10, 12, 90), mk('lateralesMan', 12, 20, 45, true),
    mk('fondos', 10, 12, 75), mk('extTriceps', 12, 15, 60), mk('crunch', 15, 20, 45),
  ]);
  const legsA = n => day('legsA', n, 'PIERNA A', 'legs', 'Énfasis Cuádriceps', [
    mk('sentadilla', 8, 10, 120), mk('prensa', 10, 12, 90), mk('extCuadriceps', 12, 15, 60),
    mk('curlFemSentado', 10, 12, 75), ...(inf ? [mk('hipthrust', 10, 12, 90, true)] : []),
    mk('gemeloPie', 12, 15, 45), mk('crunch', 15, 20, 45),
  ]);
  const legsB = n => day('legsB', n, 'PIERNA B', 'legs', 'Énfasis Femoral + Glúteo', [
    mk('prensaAlta', 10, 12, 120), mk('curlFemAcostado', 10, 12, 75), mk('rumano', 10, 12, 90),
    ...(inf ? [mk('hipthrust', 10, 12, 90, true)] : []), mk('abductores', 15, 20, 45, inf),
    mk('gemeloSentado', 15, 20, 45), mk('elevPiernas', 12, 15, 45),
  ]);
  const torsoA = n => day('torsoA', n, 'TORSO A', 'torso', 'Pecho y espalda pesados + hombro', [
    mk('pressPlano', 8, 10, 120), mk('remoPecho', 8, 10, 120), mk('pressInclinado', 10, 12, 90),
    mk('jalonAncho', 10, 12, 90), mk('laterales', 12, 20, 45, true),
    mk('curlBarra', 10, 12, 60), mk('extTriceps', 10, 12, 60),
  ]);
  const torsoB = n => day('torsoB', n, 'TORSO B', 'torso', 'Ángulos distintos + brazos', [
    mk('pressInclinado', 8, 10, 120), mk('jalonNeutro', 10, 12, 90), mk('remoBajo', 12, 15, 75),
    mk('aperturas', 12, 15, 60), mk('pajaros', 15, 20, 60), mk('lateralesMan', 12, 20, 45, true),
    ...(sup ? [mk('curlMartillo', 12, 15, 60), mk('extSobreCabeza', 12, 15, 60)]
            : [mk('curlMartillo', 12, 15, 60)]),
  ]);
  const full = (v, n) => day('full' + v, n, 'CUERPO COMPLETO ' + v, 'full',
    'Todo el cuerpo · principal ' + (v === 'A' ? 'empuje' : v === 'B' ? 'tirón' : 'pierna'), [
    ...(v === 'A' ? [mk('pressPlano', 8, 10, 120), mk('sentadilla', 8, 10, 120), mk('jalonAncho', 10, 12, 90)]
      : v === 'B' ? [mk('remoPecho', 8, 10, 120), mk('prensa', 10, 12, 90), mk('pressInclinado', 10, 12, 90)]
      : [mk('sentadilla', 8, 10, 120), mk('rumano', 10, 12, 90), mk('pressHombro', 10, 12, 90)]),
    ...(v === 'C' ? [mk('jalonNeutro', 10, 12, 75)] : [mk('curlFemSentado', 10, 12, 75)]),
    mk('laterales', 12, 20, 45, true),
    ...(inf ? [mk('hipthrust', 10, 12, 75, true)] : []),
    v === 'A' ? mk('curlBarra', 10, 12, 60) : v === 'B' ? mk('extTriceps', 10, 12, 60) : mk('curlMartillo', 12, 15, 60),
    v === 'B' ? mk('gemeloPie', 12, 15, 45) : mk('crunch', 15, 20, 45),
  ]);

  /* ----- plantilla según días disponibles ----- */
  let days;
  if (p.dias === 3) days = [full('A', 1), full('B', 2), full('C', 3)];
  else if (p.dias === 4) days = [torsoA(1), legsA(2), torsoB(3), legsB(4)];
  else if (p.dias === 5) days = [torsoA(1), legsA(2), pushA(3), pullA(4), legsB(5)];
  else days = [pullA(1), pushA(2), legsA(3), pullB(4), pushB(5), legsB(6)];

  days.forEach((d, i) => { d.num = `DÍA ${i + 1} de ${days.length}`; });
  return days;
}

/* ---------- nutrición (Mifflin-St Jeor) ---------- */
function genNutricion(p) {
  const bmr = 10 * p.peso + 6.25 * p.talla - 5 * p.edad + (p.sexo === 'hombre' ? 5 : -161);
  const factor = { 3: 1.45, 4: 1.5, 5: 1.55, 6: 1.6 }[p.dias] || 1.5;
  const tdee = bmr * factor;
  const ajuste = p.objetivo === 'ganar' ? 250 : p.objetivo === 'perder' ? -400 : 0;
  const kcal = Math.round((tdee + ajuste) / 10) * 10;
  const prot = Math.round(p.peso * (p.objetivo === 'perder' ? 2.2 : 2.0));
  const ritmo = p.objetivo === 'ganar'
    ? `+${(p.peso * 0.0035).toFixed(1)} kg/semana aprox — músculo sin acumular grasa`
    : p.objetivo === 'perder'
      ? `−${(p.peso * 0.006).toFixed(1)} kg/semana aprox — grasa sin perder músculo`
      : 'Peso estable — el espejo y los pesos marcan el progreso';
  return { kcal, prot, agua: Math.round(p.peso * 35 / 100) / 10, ritmo };
}
