/** Les coups que l'IA propose, par famille. */
import { Combatant, Weapon, type EffectSource } from '../../../engine/types';
import { aLaNage, Pt, tileFromKey } from '../path';
import { chebyshev } from '../../../engine/grid';
import { structureImmune } from '../../../engine/structures';
import { harmOfOps, opValue } from '../aiSpellValue';
import { valeurDeLaManoeuvre } from '../valeurDUneManoeuvre';
import { cloneSousLesOps } from '../pesees';
import { finite, hitProbability } from '../chanceDeToucher';
import { opIsDamage, spellIsOffensive } from '../../../engine/polariteDesOps';
import { type Flow, spellOps, spellOpsVisees } from '../../../engine/flowCore';
import { gestesDesEffets } from '../../../engine/gesteOffert';
import type { GameOp } from '../../../data/schemas/grammaire/mecanique/typesDesOps';
import { garanti } from '../../../lib/garanti';
import type { Choix, Tour } from './etapes';
import {
  capacitesSurSoi,
  auSeulAuteur,
  surLesCiblesDuSort,
  attackUtility,
  contexteDuCoup,
  utiliteSurTous,
  aPorteeDe,
  fpDist,
  permise,
  meleeReachableNow,
  acharnement,
  frappableAuContact,
  meleeLibreContre,
  engage,
} from './lecture';
import {
  tourDesInvocations,
  placementsDe,
  meilleursLancers,
  dangerAt,
  restrict,
  attackableNow,
  approcheDe,
  targetUtility,
  positionValue,
  survieSurPlace,
} from './valeurs';
import { CASES_AU_DELA_DU_SURVOL, type Candidate, QUITTENT_LA_CASE } from './candidats';
import { focalisable } from './contrat';
import { degatsDeLaFrappe, optionsDeLaFrappe, tirRetenu } from './frappe';

// === CANDIDATS : chaque fonction pousse les siens, à l'échelle de `Weff`.

/** Capacité SUR SOI octroyée par un trait (Métamorphose lycanthrope,
 *  Middenheim p.116). La forme alternative est un buff PERSISTANT : utilité = `valeurDeLaManoeuvre` (le
 *  `transform` mesure le gain de combat réel du clone transformé), à l'unité d'`attackUtility`. Seules les manœuvres que la barre du joueur
 *  offre ouvertes et qui prennent l'Action concourent (`manoeuvresSurSoiOffertes`) ; l'argmax décide vs frapper. Une
 *  gratuite ne remplace aucune Action : la boucle de dépense de `deciderLeTour` la joue. */
export function proposerSesCapacites(ia: Choix): void {
  for (const { action, valeur } of capacitesSurSoi(ia, ia.refEnemy)) {
    ia.candidates.push({ action, kind: 'manoeuvreSurSoi', utility: ia.Weff.damageDealt * valeur, appui: 1, targetId: ia.enemy.id, coord: ia.pos });
  }
}
/** Ce que les ops visées de `flow`, celles que garde `garde`, font de mal à `c`. */
const malDuFlow = (ia: Tour, c: Combatant, flow: Flow, garde: (op: GameOp) => boolean = () => true): number =>
  harmOfOps(ia.enemy, c, spellOpsVisees(flow, 'target').filter(garde), ia.cat, ia.input.lieu);
type GenreDeSource = EffectSource['kind'] | undefined;
/** Ce que gagne l'ennemi au geste `flow`, offert par une source de genre `genre` : ce qu'il en reçoit de `cible`, ou, sur soi, chaque issue à sa chance
 *  (`valeurDeLaManoeuvre`) et ce que ses invocations y gagnent. */
function gainDuGeste(ia: Choix, flow: Flow, cible: Combatant | undefined, genre: GenreDeSource): number {
  if (cible) return valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: auSeulAuteur(flow) }] }, ia.enemy, [cible], { ...ia.evaluationDuGeste, genre, refEnemy: cible });
  return valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'soi', flow }] }, ia.enemy, [ia.enemy], { ...ia.evaluationDuGeste, genre })
    + tourDesInvocations(ia, cloneSousLesOps(ia.enemy, spellOps(flow, 'caster'), undefined, ia.cat)) - tourDesInvocations(ia, ia.enemy);
}
/** L'utilité du geste `flow` sur les cibles du Sort qui l'offre, son Test à l'ennemi. LDB 49 l.43 */
const utiliteParLeSort = (ia: Choix, flow: Flow, cibles: readonly string[] | undefined, genre: GenreDeSource): number => ia.adversaires.filter((c) => cibles?.includes(c.id)).reduce((somme, c) => {
  const surElle = (degatsSeuls?: true): number => valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: surLesCiblesDuSort(flow) }] }, ia.enemy, [c], { ...ia.evaluationDuGeste, genre, degatsSeuls });
  const subi = surElle();
  return somme + (subi > 0 ? attackUtility(ia, c, { kind: 'spell', value: subi, blessures: () => surElle(true) }) : 0);
}, 0);
/** Les gestes offerts par ses effets (op `gesteOffert`) : ce que l'adversaire choisi en subit, compté comme un coup, et ce
 *  que l'ennemi y gagne. Celui qui lui prend l'Action sans gain mesuré ne se joue que faute de mieux. MSRC 10 l.113 ; VDM 33 l.165 */
export function proposerLesGestesOfferts(ia: Choix): void {
  for (const { gesteId, cibleId, zone } of ia.input.gestesOfferts ?? []) {
    if (zone && !zone.couverts.length) continue;
    const { source, gesteOffert: { flow, cout, cibles } } = garanti(gestesDesEffets(ia.enemy).find((g) => g.id === gesteId), gesteId, 'geste offert à l’ennemi').effet;
    const cible = cibleId === undefined ? undefined : ia.adversaires.find((c) => c.id === cibleId);
    if (cibleId !== undefined && !cible) continue;
    const mal = cible ? malDuFlow(ia, cible, flow) : 0;
    const parLaZone = zone ? ia.adversaires.filter((c) => zone.couverts.includes(c.id)).reduce((somme, c) =>
      somme + attackUtility(ia, c, { kind: 'spell', value: Math.max(1, zone.flow ? malDuFlow(ia, c, zone.flow) : 0), blessures: () => (zone.flow ? malDuFlow(ia, c, zone.flow, opIsDamage) : 0) }), 0) : 0;
    const v = gainDuGeste(ia, flow, cible, source?.kind) + parLaZone + utiliteParLeSort(ia, flow, cibles, source?.kind)
      + (cible && mal > 0 ? attackUtility(ia, cible, { kind: 'spell', value: mal, blessures: () => malDuFlow(ia, cible, flow, opIsDamage) }) : 0);
    if (v > 0) ia.candidates.push({ action: { kind: 'gesteOffert', gesteId, ...(cible ? { cibleId: cible.id } : {}) }, kind: 'gesteOffert', utility: v, targetId: (cible ?? ia.enemy).id, coord: ia.pos });
    else if (v === 0 && !cible && !cout) ia.fauteDeMieux ??= { kind: 'gesteOffert', gesteId };
  }
}
/** Les attaques immédiates (`attaquesDeZone`) : leur valeur sur ceux qu'elles atteignent d'ici, et, `surLeTrajet`, la
 *  meilleure place où se poser au-delà d'un adversaire. SWC 06 l.83 */
export function proposerLesAttaquesDeZone(ia: Choix): void {
  if (ia.frenzied || ia.input.sansAction) return;
  for (const { id, def, indice, cibles } of ia.input.attaquesDeZone ?? []) {
    const valeurSur = (atteints: readonly Combatant[], degatsSeuls?: true): number => (atteints.length
      ? valeurDeLaManoeuvre(def, ia.enemy, atteints, { ...ia.evaluationDuGeste, degatsSeuls, indice }) : 0);
    const utiliteSur = (valeur: number, atteints: readonly Combatant[]): number => utiliteSurTous(ia, atteints.filter((c) => ia.heroes.includes(c)), valeur, (c) => valeurSur([c], true));
    const ici = valeurSur(cibles());
    if (ici > 0) ia.candidates.push({ action: { kind: 'attaqueDeZone', attaqueId: id }, kind: 'attaqueDeZone', utility: utiliteSur(ici, cibles()), targetId: '', coord: ia.pos });
    if (def.ciblage !== 'surLeTrajet') continue;
    let meilleure: { to: Pt; valeur: number; pas: number } | undefined;
    for (const [k, pas] of ia.reach) {
      const to = tileFromKey(k);
      if (k === ia.hereKey || !ia.shootableHeroes.some((h) => chebyshev(h.pos!, to) <= CASES_AU_DELA_DU_SURVOL)) continue;
      const valeur = valeurSur(cibles(to));
      if (valeur > ici && (!meilleure || valeur > meilleure.valeur || (valeur === meilleure.valeur && pas < meilleure.pas))) meilleure = { to, valeur, pas };
    }
    if (meilleure) ia.candidates.push({ action: { kind: 'survol', to: meilleure.to }, kind: 'survol', utility: utiliteSur(meilleure.valeur, cibles(meilleure.to)), targetId: '', coord: meilleure.to });
  }
}
/** `c`, dont l'issue ne vient qu'à la `part` des siens. */
const aLaPart = (c: Candidate, part: number): Candidate => ({ ...c, utility: c.utility * part, appui: (c.appui ?? 0) * part });
/** Tenir la prière commencée, hors du contact : ce qu'elle rendra, partagé entre les Actions qui lui restent. LDB 43 l.97 */
export function proposerSaPriere(ia: Choix): void {
  if (ia.frenzied || ia.adjacentFoes.length) return;
  const valeur = (ia.input.prieresTenues ?? []).reduce((n, { cibleId, ops, rounds }) => {
    const cible = ia.combattants.find((c) => c.id === cibleId);
    return cible ? n + ops.reduce((m, op) => m + opValue(op, ia.enemy, cible, ia.evaluationDuGeste), 0) / Math.max(1, rounds) : n;
  }, 0);
  if (valeur > 0) ia.candidates.push(aLaPart({ action: { kind: 'prier' }, kind: 'prier', utility: ia.Weff.damageDealt * valeur, appui: 1, targetId: '', coord: null }, survieSurPlace(ia)));
}
/** Les meilleurs lancers de chaque sort, une prière de plusieurs Rounds hors du contact seulement, et sa Focalisation (LDB 46 l.131-135) :
 *  l'utilité de son meilleur lancer au NI 0, répartie sur ses Rounds et celui de l'incantation. L'une et l'autre s'escomptent par la
 *  survie du lanceur (`survieSurPlace`). */
export function proposerLesSorts(ia: Choix): void {
  if (ia.frenzied) return;
  for (const sp of ia.spells) {
    const enPriere = spellOps(sp.data.effects, 'target').some((o) => o.op === 'delayed' && o.interruptible === 'priere');
    if (enPriere && ia.adjacentFoes.length) continue;
    const placements = placementsDe(ia, sp);
    const lancers = meilleursLancers(placements, sp.landProb).map((c) => (enPriere ? aLaPart(c, survieSurPlace(ia)) : c));
    const offensif = spellIsOffensive(sp.data, ia.cat);
    ia.candidates.push(...lancers);
    if (lancers.length && offensif && !sp.pose) {
      ia.canCast = true;
      for (const p of placements) if (p.targetId && p.chance(sp.landProb) > 0) ia.ciblesDUnSort.add(p.targetId);
    }
    if (!focalisable(sp) || !ia.focaliseEnPaix) continue;
    const focalises = meilleursLancers(placements, sp.focusState.landProbNI0).filter((c) => c.utility > 0);
    if (!focalises.length) continue;
    const part = survieSurPlace(ia) / (sp.focusState.rounds + 1);
    ia.candidates.push(...focalises.map((c) => aLaPart({ ...c, action: { kind: 'focalisation', spell: sp.id }, kind: 'focalisation', targetId: '', coord: null }, part)));
    ia.committingPrep ||= offensif;
  }
}
/** Une arme de tir à recharger (`reloadNeeded`), une cible en vue ou à portée (héros ou structure), sans mêlée justifiée ; utilité
 *  neutre, préférée faute de tir ou de mêlée meilleurs. LDB 62 l.333 ; CRB 086 l.296 ; LDB 21 l.33 */
export function proposerLaRecharge(ia: Choix): void {
  if (ia.frenzied || !ia.reloadNeeded || (ia.shootPool.length === 0 && ia.shootableStructures.length === 0 && (!ia.tirsRetenus.length || ia.hasMeleeWeapon)) || (ia.adjacentFoes.length > 0 && ia.hasMeleeWeapon)) return;
  ia.candidates.push({ action: { kind: 'rechargement' }, kind: 'rechargement', utility: 0, targetId: '', coord: null });
  ia.committingPrep = true; // un tireur recharge sur place plutôt que de foncer en mêlée
}
/** Un candidat par arme prête et par cible de `cibles` à sa portée, hors des tirs retenus (`tirRetenu`) : l'argmax départage les mains (LDB 14 l.78). */
export function proposerLesTirs(ia: Choix, cibles: readonly Combatant[]): void {
  for (const w of ia.armesTirables) for (const t of cibles) {
    if (structureImmune(w, t, ia.cat) || !aPorteeDe(ia, w, t) || ia.input.attaqueRefusee?.(w, t) || tirRetenu(contexteDuCoup(ia, ia.pos), ia.enemy, t, w, fpDist(ia, t), ia.cat)) continue;
    ia.candidates.push({ action: { kind: 'tir', targetId: t.id, ...(w.uid ? { weaponUid: w.uid } : {}) }, kind: 'tir', utility: attackUtility(ia, t, { kind: 'distance', weapon: w, dist: fpDist(ia, t), place: ia.pos }), targetId: t.id, coord: t.pos ?? null });
  }
}
/** Rien à gagner, pour le tireur, à approcher `t` dont il retient son tir : il tire sur une autre, ou le retiendrait au plus près. */
const approcheVaine = (ia: Choix, t: Combatant): boolean => ia.isShooterOrCaster && ia.tirsRetenus.includes(t)
  && (ia.canShoot || ia.armesDeTir.every((w) => tirRetenu(contexteDuCoup(ia, ia.pos), ia.enemy, t, w, ia.mr, ia.cat)));
/** Mêlée et approche, sur un vivier hate-restreint (LDB 21). Aucun gate `!canCast && !canShoot` : un lanceur/tireur peut
 *  AUSSI frapper au contact (acculé). Le biais `TIER` (cast < shoot < melee < move) garantit qu'un coup jouable
 *  prime à utilité comparable. L'APPROCHE, des cibles non attaquables ce tour, est suspendue en PRÉPARATION. */
export function proposerLaMelee(ia: Choix): void {
  const permises = (pool: Combatant[]): Combatant[] => pool.filter((t) => permise(ia, t));
  const heldInMelee = ia.hasRanged && ia.adjacentFoes.length > 0;
  const here = permises(heldInMelee ? ia.adjacentFoes : ia.heroes.filter((h) => meleeReachableNow(ia, h)));
  const vivier = restrict(ia, ia.fpick ? [ia.fpick] : here.some((h) => !acharnement(ia, h)) ? here : permises(ia.heroes));
  for (const t of vivier) {
    if (ia.hasMeleeWeapon && ia.meleeWeapon && frappableAuContact(ia, t) && meleeLibreContre(ia, t)) {
      // Cible déjà au contact → frappe (position déjà acquise, pas de bonus de déplacement).
      ia.candidates.push({ action: { kind: 'melee', targetId: t.id }, kind: 'melee', utility: attackUtility(ia, t, { kind: 'melee', weapon: ia.meleeWeapon, place: ia.pos }), targetId: t.id, coord: t.pos ?? null });
    } else if (!ia.committingPrep && !attackableNow(ia, t) && !approcheVaine(ia, t)) {
      ia.candidates.push(...approcheDe(ia, t, (place) => targetUtility(ia, t, place)));
    }
  }
}
/** AA 77 l.3-7, AA 78 l.5 ; ADE II 29 l.140, l.149, l.183, l.187-191. */
export function proposerLesAssauts(ia: Choix): void {
  for (const { cible, attaque, approche, poussee } of ia.attaquesDeStructure) {
    const targetId = cible.id;
    if (attaque) {
      ia.candidates.push({
        action: { kind: 'melee', targetId, ...(attaque.uid ? { weaponUid: attaque.uid } : {}) },
        kind: 'melee', utility: attackUtility(ia, cible, { kind: 'melee', weapon: attaque, place: ia.pos }), targetId, coord: cible.pos!,
      });
    } else if (poussee && !ia.committingPrep) {
      ia.candidates.push({
        action: { kind: 'poussee', targetId, to: poussee.to },
        kind: 'poussee', utility: attackUtility(ia, cible, { kind: 'melee', weapon: poussee.arme }),
        targetId, coord: poussee.to,
      });
    } else if (approche && !ia.committingPrep) {
      ia.candidates.push(...approcheDe(ia, cible, (place) => attackUtility(ia, cible, { kind: 'melee', weapon: approche, place })));
    }
  }
}
/** LDB 10 l.763-769 : la 2ᵉ frappe espérée (touche de la 1ʳᵉ × meilleure cible de la secondaire) moins le coût du
 *  −10 aux défenses, poids d'ingénierie. */
export function proposerLesDeuxArmes(ia: Choix): void {
  const paire = ia.input.paireDesDeuxArmes;
  if (!paire) return;
  const { principale, secondaire } = paire;
  const ciblesSecondaire = secondaire.type === 'distance'
    ? ia.shootPool.filter((t) => aPorteeDe(ia, secondaire, t))
    : ia.heroes.filter((h) => frappableAuContact(ia, h));
  if (!principale.uid || !ciblesSecondaire.length) return;
  const dIci = contexteDuCoup(ia, ia.pos);
  const tirDe = (w: Weapon, t: Combatant) => (w.type === 'distance' ? { dist: fpDist(ia, t) } : undefined);
  const seconde = Math.max(...ciblesSecondaire.map((t) => ia.Weff.damageDealt * degatsDeLaFrappe(dIci, ia.enemy, t, secondaire, tirDe(secondaire, t), ia.cat, true)));
  const coutDefensif = dangerAt(ia, ia.pos) * 0.1;
  for (const c of [...ia.candidates]) {
    if (c.action.kind !== 'tir' && c.action.kind !== 'melee') continue;
    if ((c.action.weaponUid ?? (c.action.kind === 'melee' ? ia.meleeWeapon?.uid : undefined)) !== principale.uid) continue;
    const cible = [...ia.heroes, ...ia.structuresDeMelee].find((t) => t.id === c.targetId);
    if (!cible) continue;
    const touche = finite(hitProbability(ia.enemy, cible, principale, optionsDeLaFrappe(dIci, ia.enemy, cible, principale, tirDe(principale, cible), ia.cat), ia.cat), 0);
    ia.candidates.push({ ...c, action: { ...c.action, deuxArmes: true }, utility: c.utility + touche * seconde - coutDefensif });
  }
}
/** REPOSITION (kiting/repli) : un lanceur/tireur se replace pour une MEILLEURE ligne de tir, un couvert, ou pour fuir le
 *  danger (LDB 15-Dépl), seulement à amélioration STRICTE sur rester en place : `positionValue` mêle de l'absolu (portée
 *  préférée, flanc) et du delta (couvert, déjà relatif à `pos`) ; le DELTA `to − pos` annule l'absolu commun → 0 en scène
 *  neutre.
 *  GARDE « un coup jouable prime » (plan §6) : elle ne fait FEU sur RIEN ce tour. Son utilité est une échelle de POSITION
 *  (couvert/danger), incommensurable avec l'échelle Blessures d'une attaque ; le seul biais `TIER` ne suffit pas (il ne
 *  départage qu'à utilité ÉGALE). Elle attend donc qu'aucune attaque jouable d'utilité > 0 n'existe : un Carreau à 29 %
 *  vaut mieux qu'un repli pour un cran de couvert. Son Action prise, plus rien ne l'attend : il se replace, arme vide comprise.
 *  Nul ne se jette à l'eau pour une meilleure place : hors de combat, il s'y noierait. CRB 032 l.47 */
export function proposerLaReposition(ia: Choix): void {
  const { refEnemy, input: { sansAction } } = ia;
  const hasPlayableAttack = !sansAction && ia.candidates.some(
    (c) => (c.kind === 'incantation' || c.kind === 'incantationDeZone' || c.kind === 'attaqueDeZone' || c.kind === 'tir' || c.kind === 'melee') && c.utility > 0,
  );
  const libre = sansAction ? (ia.hasRanged || ia.canCast) && !engage(ia) : (ia.canCast || ia.canShoot) && !ia.committingPrep;
  if (!libre || ia.frenzied || hasPlayableAttack || !refEnemy) return;
  const posHere = positionValue(ia, ia.pos, refEnemy);
  for (const k of ia.reach.keys()) {
    if (k === ia.hereKey) continue;
    const to = tileFromKey(k);
    if (aLaNage(ia.scene, to, ia.envDeMarche, ia.cat)) continue;
    const gain = positionValue(ia, to, refEnemy) - posHere;
    if (gain > 0) ia.candidates.push({ action: { kind: 'deplacement', to, thenTargetId: refEnemy.id }, kind: 'deplacement', utility: gain, targetId: refEnemy.id, coord: to });
  }
}
/** SERVIR UNE PIÈCE DE SIÈGE (MDG 54-58) : un combattant adjacent à un emplacement/coque portant un poste NON
 *  servi peut en devenir le chef (l'arme de siège lui est octroyée ; Action gratuite, LDB 13 l.106, puis l'IA re-décide).
 *  Utilité NEUTRE (0) : c'est une PRÉPARATION (comme Recharger), choisie SEULEMENT faute d'attaque/approche jouable ce
 *  tour. Un frénétique ne sert pas (LDB 21 l.33). */
export function proposerLesPostes(ia: Choix): void {
  if (ia.frenzied) return;
  for (const posteUid of ia.input.servablePostes ?? [])
    ia.candidates.push({ action: { kind: 'servirLePoste', posteUid }, kind: 'servirLePoste', utility: 0, targetId: posteUid, coord: null });
}
/** Le but de l'objectif : y ramasser, le tenir en agissant sur place, ou y marcher. */
export function proposerLeBut(ia: Choix): void {
  if (ia.tenirLeBut !== null && ia.auBut.kind === 'ramassage') {
    ia.candidates.push({ action: ia.auBut, kind: 'ramassage', utility: ia.tenirLeBut, targetId: '', coord: null });
  } else if (ia.tenirLeBut !== null) {
    for (const c of ia.candidates) if (!QUITTENT_LA_CASE.has(c.kind)) c.utility += ia.tenirLeBut;
    ia.candidates.push({ action: { kind: 'fin' }, kind: 'tenir', utility: ia.tenirLeBut, targetId: '', coord: null });
  }
  ia.candidates.push(...ia.versLeBut);
}
