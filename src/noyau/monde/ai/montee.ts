/** Les étapes de la décision, chacune bâtie sur la précédente. */
import { apercoit } from '../../../engine/perception';
import { campOf, effectivelyHostile } from '../../../engine/relations';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { Combatant, Weapon } from '../../../engine/types';
import { echelleDe, sceneMetresPerTile } from '../../../geometry/grid';
import { bordQuiSepare } from '../shipPostes';
import { porteeFiltree, reachable, flyReachable, cheminsDepuis, tileKey, tileFromKey, trajetDroit, type Pt } from '../path';
import { distanceEntre } from '../../../engine/grid';
import { attackGeomOfList, combatGeomOfList, meleeWeaponInRangeList, sourcesDeMonture } from '../../mount';
import { cibleDegagee, makeLosMemo, pointDeVueDe } from '../lineOfSight';
import { canFireWhileEngaged } from '../../../engine/combat';
import { munitionQuiManque, porteeDeTir } from '../../../engine/items/munitions';
import { weaponLoaded } from '../../../engine/weaponLoad';
import { seLargue } from '../../../engine/weaponGroup';
import { structureImmune } from '../../../engine/structures';
import { doctrineDe, pickDoctrine } from '../aiDoctrine';
import { spellIsOffensive } from '../../../engine/polariteDesOps';
import { isActionLocked } from '../../../engine/conditions';
import { isOutOfAction } from '../../../engine/poseDesEtats';
import { isEngagedWith, meleeReachTiles } from '../../../engine/engagement';
import { traitCapability } from '../../../engine/traits/dispatch';
import { ciblesAPulsion, isFrenzied } from '../../../engine/psychology';
import { prayerForActionBy } from '../../../engine/canauxDeMagie';
import { zoneTraversee } from '../zones';
import { type EnemyTurnInput, nouveauMemoDeLaDecision, aUnSortOffensif, gardeSaDistance } from './contrat';
import type { Situation, Tour, Arsenal, AssautDeStructure, Viviers, Marche, Moyens, Choix } from './etapes';
import {
  adversairesDe,
  cleCase,
  combattantsDeLaDecision,
  pousseeVersStructure,
  tirRetenu,
} from './frappe';
import { malDuPassage, malDuTrajet, mortelPour, zonesEnVue, type Mal } from './perils';
import {
  percu,
  threatOf,
  inMelee,
  visible,
  aPorteeDeTir,
  fpDist,
  engage,
  valeurDuBut,
  permise,
  evaluationDe,
  gestesDArete,
  contexteDuCoup,
} from './lecture';
import type { Candidate } from './candidats';
import { frenzyPick } from './valeurs';
import { catalogueDu } from '../../../engine/catalogueDu';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';

/** Le tour de l'entrée `input`, et ceux qu'il y perçoit. */
export function situationDe(input: EnemyTurnInput): Situation {
  const cat = input.catalogue ?? catalogueDuProcessus();
  const { enemy, scene, voile, flying, facing, env: envDeMarche, meleeDeStructure } = input;
  const squad = input.squad ?? [];
  const adversaires = adversairesDe(input);
  const combattants = combattantsDeLaDecision(input);
  const { poids: Weff, retreatBelow } = doctrineDe(pickDoctrine(enemy, input.heroes, cat), cat);
  const tour: Tour = {
    input, cat, enemy, scene, voile, flying, facing, envDeMarche, squad, adversaires, combattants, Weff, retreatBelow, meleeDeStructure,
    resolveTrapping: input.resolveTrapping ?? ((id) => entreeDe('trappings', id, cat)),
    movement: input.holdsFormation ? 0 : input.movement,
    spells: input.spells ?? [], // absent (tests purs / fixtures sans sort) → aucun candidat de sort
    corps: attackGeomOfList([...combattants], enemy, null, cat),
    los: input.losMemo ?? makeLosMemo(scene, voile, cat),
    memo: input.memoDeLaDecision ?? nouveauMemoDeLaDecision(),
    structuresDeMelee: meleeDeStructure?.cibles ?? input.structures ?? [],
  };
  const heroes = input.perceived ? adversaires.filter((h) => h.pos && (percu(tour, h) || h.id === input.cibleImposee?.id || isEngagedWith(enemy, h, catalogueDu(input)))) : adversaires;
  return { ...tour, heroes, menaceEnJeu: Weff.threat * Math.max(0, ...heroes.map((h) => threatOf(tour, h))) };
}
export function arsenalDe(ia: Situation): Arsenal {
  const { input, enemy, scene, cat } = ia;
  const pos = enemy.pos!;
  // Possède-t-il un sort OFFENSIF jouable (data-driven : Projectile ou op de dégât/contrôle hostile) ? Si
  // oui, il LANCE plutôt que de tirer (parité avec l'ancien `offensiveSpell == null` du gate de tir).
  const hasAnyOffensiveSpell = aUnSortOffensif(ia.spells, catalogueDu(input));
  // #537 : `banRanged` (duel judiciaire, NADJ 21 l.131) ne vise QUE les armes, jamais les sorts offensifs.
  const armesPourvues = enemy.weapons.filter((w) => w.type === 'distance' && munitionQuiManque(ia.resolveTrapping, enemy, w, cat) === undefined);
  const hasRanged = !hasAnyOffensiveSpell && !input.banRanged && armesPourvues.length > 0;
  const armesDeTir = hasRanged ? armesPourvues.filter((w) => !seLargue(w, cat)) : [];
  const armesPretes = armesDeTir.filter((w) => weaponLoaded(enemy, w));
  return {
    ...ia, pos, hasRanged, armesDeTir, armesPretes,
    priereImposee: prayerForActionBy(enemy) !== null,
    frenzied: isFrenzied(enemy) || !!input.cibleImposee,
    mpt: sceneMetresPerTile(scene),
    mr: meleeReachTiles(enemy.weapons, echelleDe(scene)),
    regard: pointDeVueDe(enemy, pos),
    hasMeleeWeapon: enemy.weapons.some((w) => w.type === 'melee'),
    armesAPortee: armesPourvues.filter((w) => (porteeDeTir(ia.resolveTrapping, enemy, w, cat) ?? 0) > 0),
  };
}
/** La plus longue portée des sorts offensifs que l'acteur lance sur autrui ; `null` : l'un d'eux n'a pas de portée chiffrée. */
function porteeDesSortsOffensifs(ia: Tour): number | null {
  let portee = 0;
  for (const sp of ia.spells) {
    if (sp.pose || sp.shape === 'self' || sp.landProb(null) <= 0 || !spellIsOffensive(sp.data, catalogueDu(ia.input))) continue;
    if (sp.range == null) return null;
    portee = Math.max(portee, sp.range);
  }
  return portee;
}
/** Les structures que l'acteur attaque, pousse à bout ou rejoint. Au contact d'une structure qu'il abîme, l'assaillant la
 *  frappe, son Action prise il l'attend : il n'en gagne pas une autre. */
function assautsDesStructures(ia: Arsenal): AssautDeStructure[] {
  if (ia.frenzied) return [];
  const { input, enemy, scene, cat, meleeDeStructure } = ia;
  const posteUid = enemy.mannedPoste?.item.uid;
  const combattants = meleeDeStructure?.combattants ?? [];
  const mesures = ia.structuresDeMelee.filter((cible) => cible.pos).map((cible) => {
    const armes = (meleeDeStructure?.profils(cible) ?? enemy.weapons)
      .filter((arme) => arme.type === 'melee' && !structureImmune(arme, cible, cat));
    const armeServie = posteUid ? armes.find((arme) => arme.uid === posteUid) : undefined;
    const auContact = (liste: Weapon[]) => meleeWeaponInRangeList(scene, combattants, enemy, cible, liste, cat);
    const enPortee = (liste: Weapon[]) => (!ia.priereImposee && !input.sansAction ? auContact(liste) : undefined);
    const parLaPiece = armeServie && enPortee([armeServie]);
    const poussee = meleeDeStructure?.poussee;
    const vers = !parLaPiece && armeServie && poussee && input.movement > 0
      ? pousseeVersStructure(scene, enemy, combatGeomOfList(combattants, cible, cat), armeServie, poussee, cat) : null;
    // Sa pièce avant son arme : au contact, le chef frappe avec elle ; hors de portée, il la pousse d'abord. MyEdO/game#7632
    const attaque = parLaPiece ?? (vers ? undefined : enPortee(armes));
    return {
      tenue: !vers && !!auContact(armes),
      assaut: {
        cible, attaque,
        approche: meleeDeStructure?.laisseLaPlace ? undefined : armes.find((arme) => !posteUid || arme.uid !== posteUid),
        poussee: vers && armeServie ? { to: vers.to, arme: armeServie } : null,
      },
    };
  });
  const auContactDeLUne = mesures.some(({ tenue }) => tenue);
  return mesures.map(({ assaut }) => (auContactDeLUne ? { ...assaut, approche: undefined } : assaut));
}
function viviersDe(ia: Arsenal): Viviers {
  const { input, enemy, scene, cat, heroes, frenzied, armesDeTir } = ia;
  const adjacentFoes = heroes.filter((h) => inMelee(ia, h) && !bordQuiSepare(input.combatants ?? heroes, enemy, h, cat)); // EW 19 l.11-15
  const shootableHeroes = heroes.filter((h) => visible(ia, h));
  const aPortee = shootableHeroes.filter((h) => aPorteeDeTir(ia, fpDist(ia, h), h));
  const dIci = contexteDuCoup(ia, ia.pos);
  const visees = (armes: readonly Weapon[], refuse?: EnemyTurnInput['attaqueRefusee']) => aPortee.filter((h) => armes.some((w) => !refuse?.(w, h) && !tirRetenu(dIci, enemy, h, w, fpDist(ia, h), cat)));
  const shootPool = armesDeTir.length ? visees(armesDeTir) : aPortee;
  const armesTirables = engage(ia) ? ia.armesPretes.filter((w) => canFireWhileEngaged(w, cat)) : ia.armesPretes;
  const tirPossible = armesTirables.length > 0 && !(adjacentFoes.length > 0 && ia.hasMeleeWeapon);
  const shootableStructures = !frenzied && armesDeTir.length > 0
    ? (input.structures ?? []).filter((st) => st.pos
      && cibleDegagee(scene, ia.regard, st, ia.los.clear, cat)
      && armesDeTir.some((w) => !structureImmune(w, st, cat))
      && aPorteeDeTir(ia, fpDist(ia, st), st))
    : [];
  return {
    ...ia, adjacentFoes, shootableHeroes, shootPool, tirsRetenus: aPortee.filter((h) => !shootPool.includes(h)), armesTirables, tirPossible, shootableStructures,
    castRange: porteeDesSortsOffensifs(ia),
    canShoot: !frenzied && tirPossible && visees(armesTirables).length > 0,
    reloadNeeded: armesDeTir.length > ia.armesPretes.length && (ia.armesPretes.length === 0 || (shootPool.length > 0 && !visees(ia.armesPretes, input.attaqueRefusee).length)),
    attaquesDeStructure: assautsDesStructures(ia),
  };
}
/** Le chemin de l'acteur jusqu'à une case. */
function cheminsDe(ia: Viviers): (k: string) => readonly Pt[] {
  const chemins = ia.flying ? null : cheminsDepuis(ia.scene, ia.pos, ia.envDeMarche, ia.cat);
  return (k) => (chemins ? chemins.vers(tileFromKey(k)) ?? [] : trajetDroit(ia.scene, ia.pos, tileFromKey(k)));
}
function marcheDe(ia: Viviers): Marche {
  const { input, enemy, pos, movement } = ia;
  const portee = movement > 0 && input.zonePosee ? input.zonePosee : (ia.flying ? flyReachable : reachable)(ia.scene, pos, movement, ia.envDeMarche, catalogueDu(input));
  const hereKey = tileKey(pos.x, pos.y, pos.z ?? 0);
  const { deplacementRetenu, portes = [] } = input;
  const portesOuvertes = portes.filter(({ dedans }) => !dedans);
  const zones = zonesEnVue(ia);
  const chemin = portesOuvertes.length || zones.length ? cheminsDe(ia) : () => [];
  const malVers = (k: string): Mal => malDuTrajet(ia, zones, k === hereKey ? [] : chemin(k), k === hereKey ? pos : tileFromKey(k));
  const emporte = (k: string): boolean => portesOuvertes.some(({ entree }) => zoneTraversee(entree, ia.enemy, chemin(k), ia.scene, ia.cat));
  return {
    ...ia, hereKey, portee, portes, portesOuvertes, malVers,
    perils: zones.filter((z) => malDuPassage(ia, z) > 0),
    reach: deplacementRetenu || portesOuvertes.length || zones.length
      ? porteeFiltree(portee, (k) => k === hereKey || (!deplacementRetenu?.(tileFromKey(k)) && !emporte(k) && !mortelPour(ia, malVers(k)))) : portee,
    isShooterOrCaster: !(ia.tirsRetenus.length && !ia.shootPool.length && ia.hasMeleeWeapon) && gardeSaDistance(enemy, ia.spells, input.banRanged, catalogueDu(input)),
    bestial: traitCapability(enemy, 'bestial', ia.cat),
    placesDesSiens: new Set<unknown>(ia.squad.flatMap((c) => c.pos ?? [])),
    heroThreatWeapons: ia.heroes.map((h) => ({
      h, monture: sourcesDeMonture(ia.combattants, h, catalogueDu(input)), melee: h.weapons?.find((w) => w.type === 'melee'), ranged: h.weapons?.find((w) => w.type === 'distance'),
    })),
  };
}
/** Les cases atteignables et les gestes d'arête qui rapprochent du but, chacun suivi de l'adversaire le plus proche. */
const marchesVersLeBut = (ia: Marche): Candidate[] => [
  ...[...ia.reach].filter(([k]) => k !== ia.hereKey).map(([k, mouvement]) => ({ action: { kind: 'deplacement' as const, to: tileFromKey(k), versLeBut: true as const }, arrivee: tileFromKey(k), mouvement })),
  ...gestesDArete(ia),
].flatMap(({ action, arrivee, mouvement }): Candidate[] => {
  const utility = valeurDuBut(ia, cleCase(arrivee));
  if (utility === null) return [];
  const ecart = (c: Combatant): number => distanceEntre(echelleDe(ia.scene), arrivee, c.pos!);
  const proche = ia.adversaires.filter((c) => c.pos).reduce((a, b) => (ecart(b) < ecart(a) ? b : a));
  return [{ action: { ...action, thenTargetId: proche.id }, kind: 'deplacement', utility, targetId: proche.id, coord: arrivee, mouvement }];
});
export function moyensDe(arsenal: Arsenal): Moyens {
  const ia = marcheDe(viviersDe(arsenal));
  const { input, enemy, cat } = ia;
  const vaAuBut = !!input.but && ia.adversaires.length > 0 && !ia.frenzied && !isActionLocked(enemy, cat);
  return {
    ...ia,
    tenirLeBut: vaAuBut ? valeurDuBut(ia, ia.hereKey) : null,
    auBut: input.but?.ramasser && !input.sansAction ? { kind: 'ramassage', ...input.but.ramasser } : { kind: 'fin' },
    versLeBut: vaAuBut && !engage(ia) ? marchesVersLeBut(ia) : [],
    hatedCibles: ciblesAPulsion(enemy, cat),
  };
}
export function choixDe(ia: Moyens): Choix {
  const { input, enemy, cat } = ia;
  const refEnemy = ia.shootableHeroes.filter((h) => permise(ia, h)).sort((a, b) => threatOf(ia, b) - threatOf(ia, a))[0]
    ?? ia.heroes.find((h) => permise(ia, h)) ?? null;
  const reserveAboutie = ia.spells.some((sp) => sp.focusState === 'ready');
  return {
    ...ia, refEnemy,
    candidates: [], fpick: frenzyPick(ia), evaluationDuGeste: evaluationDe(ia, refEnemy),
    invocations: (input.combatants ?? []).filter((c) => c.summon?.byId === enemy.id && !isOutOfAction(c, cat)),
    focaliseEnPaix: !reserveAboutie && !(ia.adjacentFoes.length > 0 && (ia.hasMeleeWeapon || ia.canShoot)),
    auCamp: [enemy, ...ia.squad],
    tombes: ia.combattants.filter((c) => c.pos && c.id !== enemy.id && !c.outOfRencontre && campOf(c) === campOf(enemy) && isOutOfAction(c, cat)),
    caches: ia.combattants.filter((c) => enemy.engagedWith?.includes(c.id) && effectivelyHostile(enemy, c) && !isOutOfAction(c, cat) && !apercoit(enemy, c, cat, 'adversaire')),
    meleeWeapon: enemy.weapons.find((w) => w.type === 'melee') ?? enemy.weapons[0],
    committingPrep: false, canCast: false, ciblesDUnSort: new Set(),
  };
}
