/** Ce que valent une cible, une place et un sort dans la décision en cours. */
import { effectivelyHostile } from '../../../engine/relations';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { Combatant } from '../../../engine/types';
import { isWalkable } from '../scene';
import { coteDuSol } from '../espaceDeLaScene';
import { STEP_MAX_M } from '../relief';
import { echelleDe } from '../../../geometry/grid';
import { capEnCombat } from '../../planDeNavire';
import { Pt, tilesBetween } from '../path';
import { distanceEntre } from '../../../engine/grid';
import { corpsDe, directionDesCorps } from '../footprint';
import { poseEn } from '../poseDuCorps';
import { corpsQuiPorte } from '../../mount';
import { cibleDegagee, pointDeVueDe } from '../lineOfSight';
import { COVER_ORDER } from '../../../engine/cover';
import { harmOfOps } from '../aiSpellValue';
import { HORIZON_DE_BENEFICE, type SpellPlacement } from '../pesees';
import { spellActionValue, valeurNetteDeZone, valeurDeLaManoeuvre } from '../valeurDUneManoeuvre';
import { effectSourcesOf } from '../../triggeredEffects';
import { spellIsOffensive } from '../../../engine/polariteDesOps';
import { spellOps } from '../../../engine/flowCore';
import { isOutOfAction } from '../../../engine/poseDesEtats';
import { isEngaged } from '../../../engine/engagement';
import { isFlankOrRear } from '../combatGeometry';
import { estSaProie, sourceCombattant, vise } from '../../../engine/psychology';
import { pechesDeLaPriereRepetee, priereFeraitPecher, type FormeDeZdE } from '../../../engine/magic';
import { casesCouvrent, casesDeLaZdE, type PoseDeZone } from '../zones';
import { meilleurePose } from '../vortex';
import { ancreDeLaZdE, toucheApresSaPose, viseLesMorts } from '../../../engine/spellRange';
import type { Moyens, Arsenal, Marche, Choix, Tour } from './etapes';
import { cleCase, centreSur, couvertureDeLaZdE } from './frappe';
import {
  coupSubi,
  couvertDuTireur,
  distanceDe,
  withinMelee,
  aPorteeDeTir,
  approcheVers,
  gesteVersLaPorte,
  pasVers,
  losAt,
  utiliteSurTous,
  permise,
  aPorteeDuSort,
  visible,
  peser,
  frappableAuContact,
  meleeLibreContre,
  attackUtility,
  threatOf,
  acharnement,
} from './lecture';
import { type Candidate, type Placement, argmax } from './candidats';
import { type CastableSpell, type LancerAbouti, focalisable, suitesDe } from './contrat';

const hatedOf = (ia: Moyens, pool: Combatant[]) =>
  ia.hatedCibles.length ? pool.filter((h) => ia.hatedCibles.some((cb) => vise(cb, sourceCombattant(h), 'appartenance', ia.enemy, ia.cat))) : []; // #3045
/** Restreint un vivier au groupe haï s'il y en a un présent, sinon à ses proies (`estSaProie`), sinon le vivier brut. LSS 55 l.45 */
export const restrict = (ia: Moyens, pool: Combatant[]): Combatant[] =>
  [hatedOf(ia, pool), pool.filter((c) => estSaProie(ia.enemy, c, ia.cat))].find((l) => l.length) ?? pool;
/** Sous l'attaque imposée, la cible est celle que la porte du joueur impose (`cibleImposee`, LDB 21 l.33) — on contraint le
 *  vivier d'énumération à ce seul héros (le scoring ne peut donc choisir personne d'autre). */
export const frenzyPick = (ia: Arsenal): Combatant | null => (ia.frenzied ? ia.heroes.find((h) => h.id === ia.input.cibleImposee?.id) ?? null : null);
// --- HEURISTIQUES de SCORE (Lot 3 + escouade Lot 4) -----------------------

/** DANGER-MAP (Lot 4) : Blessures que les HÉROS nous infligeraient si l'on se tenait sur `to` — Σ sur
 *  les héros de l'espérance de LEUR meilleur coup (mêlée/tir) contre l'ennemi POSÉ sur `to` (réutilise
 *  `expectedDamage`, réciprocité, PUR). Un ennemi évite donc les cases exposées (et, blessé, d'autant
 *  plus, puisque la pénalité s'ajoute à un score offensif moindre). Coût borné aux cases candidates ;
 *  les armes des héros sont mémoïsées hors boucle. Squad/heroes vides → 0 (neutre). */
// Mémos de position par case (`dangerAt`, `couvertDuTireur`) : ces deux grandeurs ne dépendent QUE de la case d'arrivée —
// les héros, l'escouade et la scène ne bougent pas pendant la décision ni ses ré-énumérations (`aiApproachPlan`).
export const dangerAt = (ia: Marche, to: Pt, nue?: true): number => {
  const k = `${cleCase(to)}${nue ? '|nue' : ''}`;
  const vu = ia.memo.dangers.get(k);
  if (vu !== undefined) return vu;
  const v = dangerBrut(ia, to, nue);
  ia.memo.dangers.set(k, v);
  return v;
};
/** La chance qu'a l'acteur de mener au bout une préparation de plusieurs Rounds : le danger de sa case contre ses Blessures. */
export const survieSurPlace = (ia: Marche): number => Math.max(0.1, Math.min(1, 1 - dangerAt(ia, ia.pos, true) / Math.max(1, ia.enemy.wounds.current)));
const dangerBrut = (ia: Marche, to: Pt, nue?: true): number => {
  let total = 0;
  for (const menace of ia.heroThreatWeapons) {
    const { h, melee, ranged } = menace;
    if (!h.pos) continue;
    const dist = distanceDe(ia, to, h);
    const dm = melee ? coupSubi(ia, menace, melee, to, dist, nue) : 0;
    const dr = ranged ? coupSubi(ia, menace, ranged, to, dist, nue) : 0;
    total += Math.max(dm, dr); // le héros joue SON meilleur coup contre nous depuis cette case
  }
  return total;
};
// Meilleur cran de couvert dont la case `from` bénéficie face aux héros qui portent une arme de tir (échelle UNIQUE
// `engine/cover.ts`).
const coverRank = (ia: Marche, from: Pt): number =>
  Math.max(0, ...ia.heroThreatWeapons.map(({ h, ranged }) => (ranged ? COVER_ORDER.indexOf(couvertDuTireur(ia, h, from)) : 0)));
/** Bonus de POSITIONNEMENT d'une case d'arrivée `to` pour attaquer `target` (Lot 3) : flanc/dos + hauteur +
 *  gain de couvert pour soi + respect de la portée préférée (tireur/lanceur reste à distance+LdV ;
 *  mêlée au contact). Lot 4 : − danger-map (cases exposées) + cohésion (ne pas s'isoler de l'escouade). PUR. */
export const positionValue = (ia: Choix, to: Pt, target: Combatant): number => {
  let v = 0;
  // Flanc/dos : le coup au contact d'une cible Engagée, dont l'orientation est connue (`capEnCombat`). LDB 14 l.62
  const tFacing = !ia.isShooterOrCaster && withinMelee(ia, to, target) && isEngaged(target, ia.combattants, ia.cat) ? capEnCombat({ scene: ia.scene, facing: ia.facing }, target.id) : undefined;
  if (tFacing) {
    const versSoi = directionDesCorps(ia.scene, corpsDe(corpsQuiPorte(ia.combattants, target, ia.cat))!, poseEn(ia.scene, ia.corps, to, ia.cat, ia.corps.altitude), ia.cat);
    if (isFlankOrRear(tFacing, versSoi)) v += ia.Weff.flankRear;
  }
  // LDB 14 l.52-86 ; CRB 036 l.169, l.171
  const denivele = coteDuSol(ia.scene, to, ia.cat) - coteDuSol(ia.scene, target.pos!, ia.cat);
  if (Math.abs(denivele) > STEP_MAX_M) v += Math.sign(denivele) * ia.Weff.highGround;
  // Gain de couvert POUR SOI face à la menace la plus proche : un couvert imparfait/moyen/total à
  // l'arrivée réduit les tirs adverses (lineOfSightCover, direction héros→case). Cran gagné vs case actuelle.
  const coverDelta = coverRank(ia, to) - coverRank(ia, ia.pos);
  if (coverDelta > 0) v += ia.Weff.coverGain * coverDelta;
  // Portée préférée : un tireur/lanceur valorise une case d'où il TIRE (cible visible + à portée) sans
  // être au contact ; un combattant de mêlée valorise le contact. Réutilise les gates de portée/LdV.
  const d = distanceDe(ia, to, target);
  const seesFrom = cibleDegagee(ia.scene, pointDeVueDe(ia.enemy, to), target, ia.los.clear, ia.cat);
  if (ia.isShooterOrCaster) {
    const inShootRange = ia.canCast
      ? (ia.castRange == null || d <= ia.castRange)
      : aPorteeDeTir(ia, d, target);
    if (d > ia.mr && seesFrom && inShootRange) v += ia.Weff.preferredRange; // garde la distance ET la ligne de tir
  } else if (withinMelee(ia, to, target)) {
    v += ia.Weff.preferredRange; // mêlée : au contact
  }
  // ÉVITEMENT du DANGER (Lot 4) : pénalise une case exposée à la menace des héros (danger-map). Calibré
  // < 1 → départage de cases, jamais un veto (l'utilité d'attaque, ×1..12, peut l'emporter et faire avancer).
  if (ia.squad.length || ia.heroes.length) v -= ia.Weff.dangerAvoid * dangerAt(ia, to);
  // COHÉSION légère (Lot 4, SOBRE) : malus si la case isole l'ennemi de TOUTE son escouade (aucun allié
  // à portée de soutien ≤ 3 cases) — préfère rester en formation, à utilité d'attaque égale. Si l'escouade
  // est vide, pas de cohésion (un solitaire ne « s'isole » de personne).
  if (ia.squad.length && !ia.squad.some((c) => c.pos && distanceEntre(echelleDe(ia.scene), to, c.pos) <= 3)) v -= ia.Weff.cohesion;
  return v;
};
/** Candidats d'APPROCHE de `target` (Lot 3 : chaque pas d'approche, le scoring arbitre) : utilité d'attaque `atk`
 *  + positionnement − route qui reste jusqu'au contact. Au contact, l'attaque vaut ce qu'elle vaut de cette place ; en route,
 *  jamais plus que de la pire place de contact atteinte. Aucun sans route ; un pas qui ne raccourcit pas la route n'en est un
 *  que vers une place qui vaut mieux que la sienne, et jamais vers une cible au tir retenu (`tirsRetenus`). */
export const approcheDe = (ia: Choix, target: Combatant, atk: (place?: Pt) => number): Candidate[] => {
  const approche = approcheVers(ia, target);
  if (!approche) return [];
  const porte = approche.parLesPortes && gesteVersLaPorte(ia, approche, target);
  if (porte) return [{ action: porte, kind: 'deplacement', utility: atk() - ia.Weff.approachDist * (approche.vers(ia.hereKey) ?? 0), targetId: target.id, coord: porte.kind === 'deplacement' ? porte.to : ia.pos }];
  const ici = approche.vers(ia.hereKey);
  const valeur = (place: Pt, reste: number) => positionValue(ia, place, target) - ia.Weff.approachDist * reste;
  const pas = pasVers(ia, target, approche)
    .map(({ action, arrivee, reste, mouvement }) => ({ action, arrivee, reste, mouvement, vaut: valeur(arrivee, reste) }))
    .filter(({ reste, vaut }) => ici === undefined || reste < ici || (!ia.tirsRetenus.includes(target) && vaut > valeur(ia.pos, ici)))
    .map((p) => ({ ...p, frappe: !ia.isShooterOrCaster && withinMelee(ia, p.arrivee, target) ? atk(p.arrivee) : undefined }));
  const enRoute = Math.min(atk(), ...pas.flatMap(({ frappe }) => frappe ?? []));
  return pas.map(({ action, arrivee, mouvement, vaut, frappe }) => ({ action, kind: 'deplacement', utility: (frappe ?? enRoute) + vaut, targetId: target.id, coord: arrivee, mouvement }));
};
export const tourDesInvocations = (ia: Choix, auteur: Combatant): number => (ia.invocations.length ? effectSourcesOf(auteur, ia.resolveTrapping, undefined, ia.cat) : []).flatMap(({ effects }) => effects.filter((e) => e.on === 'invocation' && e.trigger !== 'onInvocation'))
  .reduce((n, { flow }) => n + ia.invocations.reduce((m, c) => m + valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow }] }, auteur, [c], ia.evaluationDuGeste), 0), 0);
// === SORTS : un seul calcul du meilleur lancer, pour toute forme et toute polarité, lues des OPS (`spellActionValue`). Un
// sort se mesure abouti, une fois par décision et par cible (`MemoDeLaDecision.lancers`) ; sa chance s'y applique, celle de son
// incantation d'un jet ou celle du NI 0 de sa Focalisation. Un frénétique ne lance rien (LDB 21 l.33).
const evaluation = (ia: Choix, sp: CastableSpell) => ({ landProb: 1, refEnemy: ia.refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: ia.input.catalogue, lieu: ia.input.lieu, arrivee: sp.arrivee, corps: sp.corps, combatants: ia.combattants, scene: ia.scene });
/** Ce que vaut `sp` abouti (`mesure`), prix de sa lecture déduit, sur ce que nomme `cle`. */
const abouti = (ia: Tour, sp: CastableSpell, cle: string, mesure: () => LancerAbouti): LancerAbouti => {
  const k = `${sp.id}|${sp.supportUid ?? ''}|${cle}`;
  const vu = ia.memo.lancers.get(k);
  if (vu !== undefined) return vu;
  const mesuree = mesure();
  const v = { ...mesuree, valeur: mesuree.valeur - (sp.prixDeLaLecture ?? 0) };
  ia.memo.lancers.set(k, v);
  return v;
};
/** `sp` peut-il aboutir ainsi, d'un jet ou focalisé ? */
const aboutit = (ia: Choix, sp: CastableSpell, chance: Placement['chance']): boolean => chance(sp.landProb) > 0 || (ia.focaliseEnPaix && focalisable(sp) && chance(sp.focusState.landProbNI0) > 0);
const surLui = (ia: Tour, sp: CastableSpell, c: Combatant): SpellPlacement => (sp.shape === 'self' ? { kind: 'self' } : { kind: 'unit', subject: c, ...(effectivelyHostile(ia.enemy, c) ? suitesDe(sp, c) : {}) });
/** Ce que `sp` abouti fait perdre de Blessures à `c`, sans ce que valent ses autres effets. */
const blessuresDuSort = (ia: Choix, sp: CastableSpell, c: Combatant): number =>
  spellActionValue(ia.enemy, sp.data, { kind: 'unit', subject: c }, { ...evaluation(ia, sp), degatsSeuls: true });
/** L'utilité d'un lancer sur les siens, sa menace comptée à la fin (`compterLesAppuis`). */
const surLesSiens = (ia: Tour) => ({ utilite: (v: number): number => ia.Weff.damageDealt * v, appui: 1 });
/** Les cases du segment qui mène à `h` et qu'on ne foule pas : là où un sol posé ouvre une route. */
const infranchissablesVers = (ia: Arsenal, h: Combatant): Pt[] => tilesBetween(ia.pos, h.pos!).filter((p) => !isWalkable(ia.scene, p.x, p.y, p.z, undefined, ia.cat));
/** Les placements de zone utiles de `sp` : centrée sur son ancre, sinon sur chacun de ceux qu'elle sert ou combat, et, pour un
 *  sol à fouler, sur ce qui barre la route de ceux-ci. Une zone
 *  touche les deux camps (`valeurNetteDeZone`). LDB 47 l.28 */
const zonesDe = (ia: Choix, sp: CastableSpell, forme: FormeDeZdE, sort: { spell: string }): Placement[] => {
  const offensive = spellIsOffensive(sp.data, ia.cat);
  const admis = (c: Combatant): boolean => sp.vise?.(c) !== false;
  const siens = [...ia.auCamp, ...ia.tombes.filter((c) => c.dead && viseLesMorts(sp.data))];
  const zonesPosees = spellOps(sp.data.effects, 'caster').filter((o) => o.op === 'zone');
  const ouvreUnSol = zonesPosees.some((o) => !!entreeDe('terrains', o.sol?.terrain?.id, ia.cat)?.walkable), ouvreUnePorte = zonesPosees.some((o) => o.jumelle);
  const ouvreUneRoute = ouvreUnSol || ouvreUnePorte;
  const auLanceur = sp.pose || ancreDeLaZdE(sp.data) === 'caster';
  const centres: PoseDeZone['centre'][] = auLanceur ? (admis(ia.enemy) ? [sp.pose ?? ia.pos] : [])
    : [...(sp.pourLesDeuxCamps || ouvreUnePorte ? [...siens, ...ia.shootableHeroes] : offensive ? ia.shootableHeroes : siens).filter(admis).map(centreSur), ...(ouvreUnSol ? ia.shootableHeroes.flatMap((h) => infranchissablesVers(ia, h)) : [])].filter((p) => (sp.range == null || distanceEntre(echelleDe(ia.scene), ia.pos, p) <= sp.range) && losAt(ia, p));
  const placement = (centre: PoseDeZone['centre'], adverses: Combatant[], chance: Placement['chance'], valeur: number, seul: (c: Combatant) => number): Placement => ({
    action: { kind: 'incantationDeZone', ...sort, center: centre }, targetId: '', coord: centre, abouti: valeur, chance,
    ...(offensive && adverses.length ? { utilite: (v: number) => utiliteSurTous(ia, adverses, v, seul, v / valeur) } : surLesSiens(ia)),
  });
  // Ses vortex partent du lanceur, ses groupes se désignent à portée. VDM 10 l.78-79 ; VDM 45 l.230
  if (forme.kind === 'disque' && auLanceur && toucheApresSaPose(sp.data.effects)) {
    const chance: Placement['chance'] = (fiabilite) => fiabilite(null);
    if (!aboutit(ia, sp, chance)) return [];
    const presents = [...ia.auCamp, ...ia.shootableHeroes].filter((c) => c.pos);
    const { valeur, cases = [] } = abouti(ia, sp, 'pose', () => meilleurePose({ ...ia.enemy, pos: ia.pos }, sp.data, forme.rayon, presents, (c) => (sp.range == null || distanceEntre(echelleDe(ia.scene), ia.pos, c.pos!) <= sp.range) && losAt(ia, { ...c.pos!, altitude: c.altitude }), ia.scene, evaluation(ia, sp), ia.cat));
    return centres.map((centre) => placement(centre, ia.shootableHeroes.filter((c) => casesCouvrent(cases, c, ia.scene, ia.cat)), chance, valeur, () => 0));
  }
  const nette = (centre: Pt, adverses: Combatant[], proches: Combatant[]): number =>
    abouti(ia, sp, `zone|${[...adverses, ...proches].map((c) => c.id).join()}${ouvreUneRoute ? `|${cleCase(centre)}` : ''}`, () => ({ valeur: valeurNetteDeZone(ia.enemy, sp.data, adverses, proches, { ...evaluation(ia, sp), ...(ouvreUneRoute ? { pose: casesDeLaZdE(forme, ia.pos, centre, centre.z, ia.scene) } : {}) })
      - harmOfOps(ia.enemy, ia.enemy, pechesDeLaPriereRepetee(ia.enemy, sp.id, [...adverses, ...proches].map((c) => c.id), ia.cat), ia.cat, ia.input.lieu) })).valeur;
  const poses = centres.flatMap((centre) => {
    const couverts = couvertureDeLaZdE(ia.scene, forme, ia.pos, centre, ia.cat, viseLesMorts(sp.data) ? (c) => c.dead || !isOutOfAction(c, ia.cat) : undefined);
    const touches = (qui: readonly Combatant[]): Combatant[] => couverts(qui).filter((c) => sp.touche?.(c, centre) !== false);
    if (offensive && !touches(ia.heroes).every((c) => permise(ia, c))) return [];
    const adverses = touches([...ia.shootableHeroes, ...ia.caches]), proches = touches(siens);
    const chance: Placement['chance'] = (fiabilite) => fiabilite(null, [...adverses, ...proches]);
    const tous = [...adverses, ...proches], repetes = tous.filter((c) => priereFeraitPecher(ia.enemy, sp.id, c.id, ia.cat));
    return aboutit(ia, sp, chance) ? [{ centre, adverses, proches, chance, repetes, ...(sp.pourLesDeuxCamps ? { voulus: tous, subis: tous } : offensive ? { voulus: adverses, subis: proches } : { voulus: proches, subis: adverses }) }] : [];
  });
  // Hors d'un sol qu'elle ouvre là où elle tombe, une pose qui n'en atteint pas plus de voulus, ni moins de subis ou de déjà priés, ni plus sûrement qu'une autre ne se mesure pas.
  const parmi = (a: readonly Combatant[], b: readonly Combatant[]): boolean => a.every((c) => b.includes(c));
  const vautAuMoins = (a: typeof poses[number], b: typeof poses[number]): boolean => parmi(b.voulus, a.voulus) && parmi(a.subis, b.subis) && parmi(a.repetes, b.repetes)
    && a.chance(sp.landProb) >= b.chance(sp.landProb) && (!focalisable(sp) || a.chance(sp.focusState.landProbNI0) >= b.chance(sp.focusState.landProbNI0));
  return poses.filter((p, i) => ouvreUneRoute || !poses.some((q, j) => vautAuMoins(q, p) && (j < i || !vautAuMoins(p, q))))
    .map(({ centre, adverses, proches, chance }) => placement(centre, adverses, chance, nette(centre, adverses, proches), (c) => blessuresDuSort(ia, sp, c)));
};
/** Les placements de `sp`, sur lui-même, sur une cible ou en zone, où il vaut quelque chose s'il aboutit. */
export const placementsDe = (ia: Choix, sp: CastableSpell): Placement[] => {
  const sort = { spell: sp.id, ...(sp.supportUid !== undefined ? { supportUid: sp.supportUid } : {}) };
  if (typeof sp.shape === 'object') return zonesDe(ia, sp, sp.shape.area, sort).filter((p) => p.abouti > 0);
  const cibles = sp.shape === 'self' ? [ia.enemy]
    : [...(spellIsOffensive(sp.data, ia.cat) && !sp.pourLesDeuxCamps ? [] : [...ia.auCamp, ...ia.tombes.filter((c) => !c.dead || viseLesMorts(sp.data))]),
      ...(sp.pourLesDeuxCamps || spellIsOffensive(sp.data, ia.cat) ? restrict(ia, ia.shootableHeroes.filter((c) => permise(ia, c))) : [])];
  return cibles.flatMap((c): Placement[] => {
    if (!c.pos || sp.vise?.(c) === false || priereFeraitPecher(ia.enemy, sp.id, c.id, ia.cat)) return [];
    if (c.id !== ia.enemy.id && (!aPorteeDuSort(ia, sp, c) || !visible(ia, c))) return [];
    const chance: Placement['chance'] = (fiabilite) => fiabilite(c);
    if (!aboutit(ia, sp, chance)) return [];
    const { valeur } = abouti(ia, sp, c.id, () => ({ valeur: spellActionValue(ia.enemy, sp.data, surLui(ia, sp, c), evaluation(ia, sp)) }));
    return valeur > 0 ? [{ action: { kind: 'incantation', targetId: c.id, ...sort }, targetId: c.id, coord: c.pos, abouti: valeur, chance, ...(effectivelyHostile(ia.enemy, c) ? { utilite: (v: number) => peser(ia, c, v, () => blessuresDuSort(ia, sp, c), v / valeur) } : surLesSiens(ia)) }] : [];
  });
};
/** Les meilleurs lancers parmi `placements` sous `fiabilite` : sur l'adversaire, et sur les siens. */
export const meilleursLancers = (placements: readonly Placement[], fiabilite: CastableSpell['landProb']): Candidate[] => {
  const lancers = placements.flatMap(({ action, targetId, coord, abouti: valeur, chance, utilite, appui }): Candidate[] => {
    const attendue = chance(fiabilite) * valeur;
    return attendue > 0 ? [{ action, kind: action.kind, targetId, coord, utility: utilite(attendue), appui }] : [];
  });
  return [lancers.filter((c) => !c.appui), lancers.filter((c) => c.appui)].flatMap((groupe) => argmax(groupe) ?? []);
};
// Une cible est ATTAQUABLE ce tour (mêlée au contact, tir, ou sort offensif en portée) → on ne s'en
// APPROCHE pas (on la frappe sur place) — c'est ce qui fait kiter un tireur/lanceur (il n'avance que vers
// l'inatteignable).
export const attackableNow = (ia: Choix, t: Combatant): boolean =>
  (ia.hasMeleeWeapon && !!ia.meleeWeapon && frappableAuContact(ia, t) && meleeLibreContre(ia, t))
  || (ia.canShoot && ia.shootPool.includes(t))
  || ia.ciblesDUnSort.has(t.id);
// Estimation d'attaque pour scorer une cible (utilité d'arme de mêlée si on en a une, sinon menace seule
// — un caster hors de portée qui s'approche n'a pas de dégât d'arme mais score la menace/fragilité).
export const targetUtility = (ia: Choix, t: Combatant, place?: Pt): number =>
  ia.meleeWeapon ? attackUtility(ia, t, { kind: 'melee', weapon: ia.meleeWeapon, place }) : (ia.Weff.threat * threatOf(ia, t) - acharnement(ia, t));
