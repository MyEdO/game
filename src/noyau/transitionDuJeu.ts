/** Transition du jeu (#2817 D7) : ce que le propriétaire de l'état applique après CHAQUE écriture,
 *  par sa seule observation de l'état avant/après. */
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { blessuresReconciliees, poserLesBlessures } from '../engine/characteristics';
import { synchroniserLesPiecesRecoltees } from '../engine/harvest';
import { synchroniserLaChanceDesObjets } from '../engine/fortune';
import { runesReveilleesDe } from '../engine/defautDeRune';
import { porteUneRuneSous, jugerLesRunesVoisines, synchroniserLaMagieDesObjets, type ObjetPresent } from '../engine/magieDesObjets';
import {
  combattantsMutes,
  combattantsReecrits,
  ECRIT_EN_PLACE,
  type ChampAuxCombattants,
} from './combattantsDeLEtat';
import { faitsDuLieu } from './faitsDuLieu';
import { combatConditionCtx } from './combat/flowEval';
import { evalCondition } from '../engine/conditionsDuFlux';
import { surFichesFigees, relireLaFiche } from '../engine/fichesFigees';
import { syncDerivedConditions } from '../engine/conditions';
import { altitudeDe, passifsAvecLesTraits } from '../engine/trauma';
import { synchroniserLesTraitsConferes } from '../engine/traitsConferes';
import { circonstancesDuGroupe } from './meteoDuLieu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { releaseRecomposedRanks } from './monde/seating';
import { computeStateVisible, exploreAvec } from './visionState';
import { memoriserLesPersonnesVues } from './visionDuGroupe';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type {
  EtatDeJeu,
  EtatObserve,
  Compagnie,
} from './etat';
import type { PorteurDObjectif, BattleState } from './etatDeBataille';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import {
  aurasDuCombat,
  passifsDesZones,
  objetsPoses,
} from './monde/auras';
import { avecLesZonesPosees, sansLesSortis, sceneApresLeCombat, zonesEnJeu } from './monde/zones';
import { poseEn } from './monde/poseDuCorps';
import { coteEntier, porteParLaScene } from './monde/footprint';
import { isStructure } from '../engine/structures';
import { effectiveSize, tailleCourante } from '../engine/size';
import { caseLibreAutourDe, occupantsDeLArrivee } from './combatPlacement';
import { placerLeCouple } from './monde/spawn';
import { mountOf } from './mount';
import { passifsDesPassages } from './monde/passages';
import { avecLesGensDuBord } from './voyageEnMer/bord';
import { passifsDuSeulPorteur } from './tenebres';
import { passifsDeLAlea } from './aleaDeBataille';
import { passifsDesPhenomenes } from './magieDuLieu';
import {
  avecLaCompagnie,
  effectifDeLaCompagnie,
  herosPlaces,
  hommesDeMainDe,
  membresDeLaCompagnieDuGroupe,
  placeDuHeros,
  possessionLaOuEstLeGroupe,
} from './compagnies';
import { chefDeBande, destinGarde, horsDesRangs, lieutenantsDe, sansCommandement } from './lieutenants';
import { idDuMetier } from '../data/schemas/catalogue/libelles';
import { maxBy } from '../engine/pick';
import { acquerirTalent } from '../engine/acquisitionTalents';
import { sansSesGages } from '../engine/gages';
import { testValue } from '../engine/skills';
import {
  estLieeAuMaitre,
  possessionLabel,
  exemplairesDeLaPossession,
  type Possession,
} from '../engine/possession';
import {
  apresLeReport,
  ecrireActeur,
  inBattleId,
  surLeTerrain,
} from './monde/combatants';
import { tablesPosees } from './tablesPosees';
import { bandeDuCombattant, siegeDuHeros } from './sieges';
import { memoireDeLaCompagnie } from './partDesCles';
import { passifsDeLaCampagne } from './jaugesDeCampagne';
import type { IdDeCompagnie } from './designations';
import { passifsDesCoques, passifsDesRolesABord } from './shipCrew';
import { passifsDuVoyage } from './voyageursDuTrajet';
import type { PassiveMod } from '../engine/ops/passifs';
import { solsDesZones } from './monde/zones';
import { traitsPsyProjetes } from '../engine/psych/opsPsy';
import { desactiverLAfflictionSansTrait } from '../engine/grantedTraits';
import { passifsDesAvantages, passifsDuPersonnel } from './entreprises';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { rederiverLArmeTenue } from '../engine/items/lacher';
import { nomDe } from '../engine/nom';
import type { EntreeDuJournal } from '../engine/journal';
import type {
  Combatant,
  ItemInstance,
} from '../engine/types';
import { sceneMetresPerTile } from '../geometry/grid';
import { distanceDeCombat, type CibleVisee } from './monde/lineOfSight';
import type { Pt } from './monde/path';

/**
 * Rend l'écriture que la transition de `prev` à `s` appelle, ou `null` ; ce qu'elle dit au journal va dans `dits`. Elle compose dix
 * observations de la même écriture : l'état des objets portés (`objetsSuivis`), le sommeil des runes voisines
 * (`runesSuivies`), les Blessures des combattants touchés
 * (`blessuresSuivies`),
 * l'occupation des sièges (`chaisesLevees`), les zones d'un combat fini (`zonesDuCombatRendues`) et les sols qu'elles tiennent (`solsRendus`), le meneur désigné qui a quitté le groupe (`meneurParti`), le payeur désigné
 * du panier qui l'a quitté (`payeurParti`), le patron qui a quitté sa place ou qui est mort (`patronsTombes`, sur les
 * Blessures réconciliées), le Destin et la Chance des gradés (`destinDesGrades`, `chanceDesGrades`), les Talents de chaque place (`talentsDeLaBande`), les Ambitions prises par un héros sorti (`prisesSansPorteur`), les passifs projetés (`passifsProjetesSuivis`) sur le combat et les héros que ces écritures rendent, puis les objets que ces passifs endorment (`objetsSuivis`, ADE3 47 l.67),
 * puis la mémoire de la vue (`memoireDeLaVue`), lue sur l'état que les neuf premières rendent : la vision qu'elles changent est celle que le
 * propriétaire va poser. Hors combat, les fiches que l'écriture remplace ne se collectent qu'une fois d'ici aux passifs projetés, sauf celle qu'une observation écrit (`relireLaFiche`).
 */
export function transitionDuJeu(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>, dits: EntreeDuJournal[] = []): Partial<EtatDeJeu> | null {
  const objets = objetsSuivis(prev, s);
  Object.assign(objets, runesSuivies(prev, { ...s, ...objets }, dits));
  const scene = avecLesGensDuBord(solsRendus({ ...s, scene: zonesDuCombatRendues(prev, chaisesLevees(prev, s), s) ?? s.scene }), s, catalogueDu(s));
  const fiches: Combatant[] = [];
  if (!s.battle) combattantsReecrits({ ...s, ...objets }, (c) => { fiches.push(c); return c; }, prev);
  const { ecriture, projetes } = surFichesFigees(fiches, () => {
    const ecriture = { ...objets, ...blessuresSuivies(prev, { ...s, ...objets }), ...(scene !== s.scene ? { scene } : {}), ...meneurParti(prev, s), ...payeurParti(prev, s), ...prisesSansPorteur(prev, s) };
    Object.assign(ecriture, patronsTombes(prev, { ...s, ...ecriture }));
    Object.assign(ecriture, destinDesGrades(prev, { ...s, ...ecriture }));
    Object.assign(ecriture, chanceDesGrades(prev, { ...s, ...ecriture }));
    Object.assign(ecriture, talentsDeLaBande(prev, { ...s, ...ecriture }));
    return { ecriture, projetes: passifsProjetesSuivis(prev, { ...s, ...ecriture }) };
  });
  Object.assign(ecriture, projetes);
  if (Object.keys(projetes).length) Object.assign(ecriture, objetsSuivis(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, memoireDeLaVue(prev, { ...s, ...ecriture }));
  return Object.keys(ecriture).length ? ecriture : null;
}

/** LES ZONES POSÉES PASSENT AU COMBAT QUI S'ENGAGE (`BattleState.zones`), CELLES D'UN COMBAT FINI RESTENT EN SCÈNE (`sceneApresLeCombat`), quelle que soit l'écriture qui le finit ; `scene`, déjà réécrite par la
 *  même transition, sinon. #6255 */
function zonesDuCombatRendues(prev: EtatDeJeu, scene: EtatDeJeu['scene'], s: EtatDeJeu): EtatDeJeu['scene'] {
  const enJeu = scene ?? s.scene;
  if (s.battle?.zones && enJeu?.zonesPosees) return avecLesZonesPosees(enJeu, []);
  if (!prev.battle?.zones || s.battle || !enJeu || enJeu.id !== prev.scene?.id) return scene;
  const rendue = sceneApresLeCombat(enJeu, prev.battle, s.gameTime);
  return rendue === enJeu ? scene : rendue;
}

/** Repose le corps `c` où il est : à la hauteur que ses passifs lui donnent, ou l'en redescend, et au côté que le lieu lui laisse
 *  (`serreEn`) ; grandi sur un autre, à la place libre la plus proche (`caseLibreAutourDe`) ; rend s'il a bougé. VDM 39 l.150 ; LDB 15 l.12 ; LDB 85 l.342-344 */
function reposerLeCorps(scene: EtatDeJeu['scene'], battle: BattleState, c: Combatant, cat: Catalogue): boolean {
  const { pos } = c, altitude = altitudeDe(c, cat);
  if (!scene || !pos || isStructure(c) || porteParLaScene(c, cat) || (altitude === 0 && !pos.h && coteEntier(c, cat) === 1)) return false;
  const libre = tailleCourante(c) !== effectiveSize(c.size) && occupantsDeLArrivee(scene, battle, c, pos, cat).length ? caseLibreAutourDe(scene, battle, mountOf(battle, c) ?? c, pos, cat) : undefined;
  if (libre) {
    placerLeCouple(battle, scene, c, libre, cat);
    return true;
  }
  const voulue = poseEn(scene, c, pos, cat, altitude).pos;
  if (Math.abs((voulue.h ?? 0) - (pos.h ?? 0)) < 1e-9 && voulue.cote === pos.cote) return false;
  c.pos = voulue;
  return true;
}

/** Les entrées de la vision du groupe (`VisionInput`, `visionState.ts`). */
const ENTREES_DE_LA_VISION = ['scene', 'battle', 'party', 'meneurChoisi', 'partyPos', 'gameTime', 'lightLevel', 'travelPlan', 'tourDeCampagne', 'compagnieDuGroupe', 'facing'] as const satisfies readonly (keyof EtatDeJeu)[];

/** Les champs qui gardent la fiche d'un PNJ hors d'une rencontre. */
const CHAMPS_DES_PNJ = ['fichesDesPnj', 'pnjsHeberges'] as const satisfies readonly ChampAuxCombattants[];

/** Ce que lit la projection des passifs (`passifsProjetesSuivis`), le lieu où un `tantQue` se juge compris (`faitsDuLieu`). */
const ENTREES_DES_PASSIFS = [...ENTREES_DE_LA_VISION, 'compagnies', 'compagnieDuGroupe', 'possessions', 'vessel', 'travelPlan', 'tourDeCampagne', 'worldMap', 'regionsCorrompues', 'enSceneDepuis', 'travelRecap', 'entreprises', 'interlude', 'ravitaillementEchange', 'jauges', 'detenus', 'objetsAuSol', ...CHAMPS_DES_PNJ, 'massBattle', 'meteosDuCiel'] as const satisfies readonly (keyof EtatDeJeu)[];

/** Les champs `cles` de `s` sont-ils ceux de `prev`, le tour de campagne lu à ses trajets (`EtatObserve`) ? */
const memesEntrees = (prev: EtatObserve, s: EtatObserve, cles: readonly (keyof EtatDeJeu)[]): boolean =>
  cles.every((k) => (k === 'tourDeCampagne' ? s.tourDeCampagne?.trajets === prev.tourDeCampagne?.trajets : s[k] === prev[k]));

/**
 * LA MAGIE D'UN OBJET SUIT LE LIEU, L'HEURE ET SON PORTEUR (ADE II 21 l.159-172, l.291), L'ÉTAT D'UNE PIÈCE RÉCOLTÉE SON ÂGE (ZI 46 l.121-131), LA CHANCE LE PORT (DPG 34 l.207) : une écriture qui change l'heure,
 * la scène, le combat ou le voyage juge les objets de tout combattant de l'état ; une autre, ceux des champs qu'elle a
 * remplacés. Objet reçu, équipé, identifié ou enchanté, Péché, repos, rechargement : aucun écrivain n'a à le dire. Le
 * jugement (`synchroniserLaMagieDesObjets`, `synchroniserLesPiecesRecoltees`, `synchroniserLaChanceDesObjets`) écrit EN PLACE, comme les auras : un flux qui tient un combattant le garde ;
 * seul le champ qui le porte est rendu, son conteneur neuf. Rejouée sans changement, l'observation ne rend rien.
 */
function objetsSuivis(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> {
  const ou = circonstancesDuGroupe(s);
  const avant = circonstancesDuGroupe(prev);
  const cat = catalogueDu(s);
  return combattantsMutes(s, (c) => {
    const recoltees = synchroniserLesPiecesRecoltees(c, ou.gameTime, cat);
    const magie = synchroniserLaMagieDesObjets(c, ou, cat);
    return synchroniserLaChanceDesObjets(c, cat) || magie || recoltees;
  }, ou.gameTime === avant.gameTime && ou.pleinAir === avant.pleinAir ? prev : undefined);
}

/** Les champs dont dépendent les objets runiques présents et leurs écarts. */
const PLACES_DES_OBJETS = ['battle', 'scene', 'party', 'partyPos', 'objetsAuSol', 'possessions', 'compagnies', 'detenus'] as const satisfies readonly (keyof EtatDeJeu)[];

/** Chaque objet runique de `s` (`porteUneRuneSous`) et le corps auprès duquel il est, `null` loin de tous : ceux des combattants et leurs engins en poste, des
 *  héros placés, des possessions, puis du sol ; la Chance est celle du porteur, d'un engin en poste celle de qui le sert. Hors
 *  combat, le groupe et ce qui le suit sont à sa case. DPG 33 l.37, l.43, l.60 */
function objetsPresents(s: EtatDeJeu & Partial<CatalogueDeLaPartie>): ObjetPresent<CibleVisee | null>[] {
  const { battle, party, scene, objetsAuSol } = s;
  const cat = catalogueDu(s);
  const estRunique = porteUneRuneSous(cat);
  const groupe: CibleVisee = { pos: s.partyPos, footprint: 1 };
  const enJeu = (id: string): CibleVisee | undefined => inBattleId(battle, id);
  const de = (objets: readonly ItemInstance[] | undefined, ou: CibleVisee | null, porteur?: () => string, chance?: number) =>
    (!objets?.some(estRunique) ? [] : objets.filter(estRunique)).map((objet) => ({ objet, ou, ...(porteur === undefined ? {} : { porteur }), ...(chance === undefined ? {} : { chance }) }));
  const combattants = battle?.combatants ?? [];
  const auSol = Object.values(objetsAuSol).flatMap((objets) => objets.filter(estRunique));
  return [
    ...combattants.flatMap((c) => [...de(c.items, c, () => nomDe(c), c.fortune), ...de(c.postes?.map((p) => p.item), c, () => nomDe(c))]),
    ...combattants.flatMap((c) => de(c.mannedPoste && [c.mannedPoste.item], c, () => nomDe(c), c.fortune)),
    ...herosPlaces(s).flatMap((h) => de(h.items, battle ? enJeu(h.id) ?? null : party.includes(h) ? groupe : null, () => nomDe(h), h.fortune)),
    ...s.possessions.flatMap((p) => {
      const exemplaires = exemplairesDeLaPossession(p);
      if (!exemplaires.some(estRunique)) return [];
      const proprietaire = enJeu(p.ownerId);
      const suit = possessionLaOuEstLeGroupe(s, p) || (!p.destroyed && !!proprietaire && p.location.kind === 'avec-son-proprietaire');
      return de(exemplaires, enJeu(p.uid) ?? (suit ? proprietaire ?? groupe : null), () => possessionLabel(p, cat));
    }),
    ...(auSol.length ? objetsPoses(scene, objetsAuSol, cat).filter(({ objet }) => auSol.includes(objet)) : []).map(({ objet, pos }) => ({ objet, ou: { pos, footprint: 1 } })),
    ...de(auSol, null),
  ];
}

/**
 * LES RUNES VOISINES SE TAISENT (DPG 33 l.35-43) : toute écriture qui déplace un porteur ou change ce qu'il porte, le sol ou une
 * possession rejuge les objets runiques présents (`jugerLesRunesVoisines`, EN PLACE), et re-dérive les armes de leurs porteurs.
 * Rejouée sans changement, l'observation ne rend rien.
 */
function runesSuivies(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>, dits: EntreeDuJournal[]): Partial<EtatDeJeu> {
  if (PLACES_DES_OBJETS.every((k) => s[k] === prev[k])) return {};
  const cat = catalogueDu(s);
  const { battle, scene, party, objetsAuSol, possessions, compagnies, detenus } = s;
  const ecart = (a: CibleVisee | null, b: CibleVisee | null): number => (!a || !b ? Infinity : a === b ? 0 : distanceDeCombat(scene, a, b, cat) * sceneMetresPerTile(scene));
  const juges = jugerLesRunesVoisines(objetsPresents(s), runesReveilleesDe(battle), ecart, cat);
  if (!juges.touches.size) return {};
  dits.push(...juges.dits);
  for (const c of [...(battle?.combatants ?? []), ...herosPlaces(s)]) {
    if (c.items?.some((it) => juges.touches.has(it))) recomputeLoadout(c, cat);
    const piece = c.mannedPoste && juges.touches.has(c.mannedPoste.item) ? c.weapons.find((w) => w.uid === c.mannedPoste!.item.uid) : undefined;
    if (piece) rederiverLArmeTenue(c, piece, cat);
  }
  return { ...(battle ? { battle: { ...battle } } : {}), party: [...party], objetsAuSol: { ...objetsAuSol }, possessions: [...possessions], compagnies: [...compagnies], detenus: [...detenus] };
}

/**
 * LE PASSIF PROJETÉ SUIT SON PORTEUR : toute écriture qui remplace une de ses entrées (`ENTREES_DES_PASSIFS`) reprojette
 * les auras (`aurasDuCombat` ; LDB 85 l.262 ; LRCC 23 l.409 ; DPG 34 l.265) sur la position, les États et les effets qu'elle rend, sans s'accrocher à aucun écrivain
 * (déplacement, lancer, dissipation, fin de Round), et les passifs des rôles à bord (`passifsDesRolesABord` ; MDG 74 l.56-71),
 * du voyage (`passifsDuVoyage` ; LSS 35 l.55), des jauges de campagne de sa compagnie (`passifsDeLaCampagne` ; EER 007 l.226-240), du porteur de la seule lumière (`passifsDuSeulPorteur` ; LSS 38 l.76), des
 * passages (`passifsDesPassages` ; LSS 38 l.13-27), du facteur environnemental d'une bataille de masse (`passifsDeLAlea` ; ADE II 29 l.202-213), des phénomènes arcaniques du lieu (`passifsDesPhenomenes` ; VDM 87 l.75), de la coque qui porte (`passifsDesCoques` ; DPG 29 l.66) et des avantages d'une Entreprise (`passifsDesAvantages` ; ADE3 10 à 19). Les `passifsProjetes` se posent EN PLACE sur le combattant : un flux qui tient
 * un combattant le garde, l'aura changeant à chaque pas près d'une source. Le combat n'est rendu, copié en surface sans
 * copier son tableau `combatants` (à la différence de `touchActors`), que si un passif a bougé ; rejouée sans changement,
 * l'observation ne rend rien (réentrance structurelle).
 * Chaque héros placé hors de la file, ou reporté d'elle (`apresLeReport`), reçoit l'aura de ses bêtes liées qui sont avec
 * lui (`avec-son-proprietaire`, comme `compagnonsDuHeros`), ceux du groupe, à sa case hors combat, celles qu'ils émettent et celles des objets au sol, et l'aide des employés de son Entreprise
 * (`passifsDuPersonnel`). ADE3 70 l.25 ; ADE3 71 l.15 ; ADE3 11 l.21
 * Un `tantQue` se juge là où se tient qui le reçoit : reçu d'autrui et tenu, il se projette déplié ; du porteur lui-même et tenu, il se
 * projette tel quel, et `passifsSousCondition` en sert les passifs ; ceux d'une zone (`passifsDesZones`) aussi, sous un `tantQue` toujours tenu. Les Traits prêtés suivent (`synchroniserLesTraitsConferes`), et en combat les États dérivés (`syncDerivedConditions`).
 * La bête d'un héros placé, hors de la file, et la fiche gardée d'un PNJ (`CHAMPS_DES_PNJ`) reçoivent les leurs de même.
 * LRCC 23 l.427 ; LDB 48 l.593-601 ; VDM 51 l.21-34
 */
function passifsProjetesSuivis(prev: EtatObserve & Partial<CatalogueDeLaPartie>, s: EtatObserve & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> {
  const memeCatalogue = catalogueDu(s) === catalogueDu(prev);
  if (memeCatalogue && memesEntrees(prev, s, ENTREES_DES_PASSIFS)) return {};
  const { battle, possessions, scene, partyPos } = s;
  const cat = catalogueDu(s);
  const poses = objetsPoses(scene, s.objetsAuSol, cat);
  const desAvantages = passifsDesAvantages(s);
  const portes = [passifsDesRolesABord(s), passifsDuVoyage(s), passifsDuSeulPorteur(s), passifsDeLAlea(s), passifsDesPhenomenes(s), passifsDeLaCampagne(s), desAvantages];
  const lieu = faitsDuLieu(() => s);
  const tenu = (c: Combatant, { op, de }: PassiveMod): boolean => op.op === 'tantQue'
    && evalCondition(op.when, combatConditionCtx(c, { caster: inBattleId(battle, de) ?? c, now: s.gameTime, catalogue: cat }, lieu), cat);
  const surPlace = surLeTerrain(s).map((c) => (battle ? c : { ...c, pos: s.partyPos }));
  const enJeu = zonesEnJeu(s), zones = sansLesSortis(enJeu, surPlace, s.scene, cat);
  const suivies = zones === enJeu ? {} : battle ? { battle: { ...battle, zones } } : s.scene ? { scene: avecLesZonesPosees(s.scene, zones) } : {};
  const desZones = passifsDesZones(s.scene, surPlace, zones, cat);
  const voulusPour = (c: Combatant, ...places: readonly Pick<ReadonlyMap<string, PassiveMod[]>, 'get'>[]): Combatant['passifsProjetes'] => surFichesFigees([c], () => {
    const recus = [...places, ...portes].flatMap((x) => x.get(c.id) ?? []);
    const projetes = [
      ...recus.flatMap((m) => (m.op.op !== 'tantQue' ? [m] : tenu(c, m) ? m.op.passive.map((op) => ({ ...m, op })) : [])),
      ...(desZones.get(c.id) ?? []).flatMap((m): PassiveMod[] => (m.op.op !== 'tantQue' ? [{ ...m, op: { op: 'tantQue', when: { kind: 'always' }, passive: [m.op] } }] : tenu(c, m) ? [m] : [])),
      ...passifsAvecLesTraits(c, cat).filter((m) => tenu(c, m)),
    ];
    return projetes.length ? projetes : undefined;
  });
  const memes = (c: Combatant, voulus: Combatant['passifsProjetes']): boolean => (!voulus && !c.passifsProjetes) || memeJsonCanonique(voulus, c.passifsProjetes);
  const sansPret = (c: Combatant): boolean => !c.traits?.some((t) => t.donneur !== undefined);
  let change = false;
  const etats: EtatDeJeu['pendingLogQueue'] = [];
  if (battle) {
    const auras = aurasDuCombat(scene, battle.combatants, possessions, poses, cat);
    const desPassages = passifsDesPassages(scene, battle.combatants, cat);
    const desCoques = passifsDesCoques(battle.combatants, cat);
    for (const c of battle.combatants) {
      const voulus = voulusPour(c, auras, desPassages, desCoques);
      const inchange = memes(c, voulus);
      const quittes = traitsPsyProjetes(c.passifsProjetes);
      if (!inchange) c.passifsProjetes = structuredClone(voulus); // #2097
      for (const pt of quittes) desactiverLAfflictionSansTrait(c, pt);
      change = reposerLeCorps(s.scene, battle, c, cat) || change;
      if (inchange && sansPret(c)) continue;
      if (!synchroniserLesTraitsConferes(c, cat) && inchange) continue;
      etats.push(...syncDerivedConditions(c, cat, s.gameTime).map((entree) => ({ entree, cid: c.id })));
      change = true;
    }
  }
  const enCombat = battle !== null && !apresLeReport(s);
  const enFile = new Set(enCombat ? battle.combatants.map((c) => c.id) : []);
  const duPersonnel = passifsDuPersonnel(s);
  const memeProjection = (a: ReadonlyMap<string, PassiveMod[]>, b: ReadonlyMap<string, PassiveMod[]>): boolean => memeJsonCanonique([...a], [...b]);
  const memeAide = memeProjection(duPersonnel, passifsDuPersonnel(prev)) && memeProjection(desAvantages, passifsDesAvantages(prev));
  const libres = new Set(herosPlaces(s).filter((h) => !enFile.has(h.id)).map((h) => h.id));
  /** Les bêtes liées de `possedees` qui sont avec leur maître, un héros de `maitres`, à la case `pos`. */
  const betesDe = (possedees: readonly Possession[], maitres: ReadonlySet<string>, pos: Pt | undefined): Combatant[] => possedees.flatMap((p) =>
    (maitres.has(p.ownerId) && !enFile.has(p.uid) && !p.destroyed && p.location.kind === 'avec-son-proprietaire' && estLieeAuMaitre(p, cat)
      ? [{ ...tablesPosees().projeterLaBeteHorsRencontre(p, cat), pos }] : []));
  const membres = enCombat ? [] : s.party;
  const groupe = new Set(membres.map((h) => h.id));
  const auGroupe = aurasDuCombat(scene, [...membres.map((c) => ({ ...c, pos: partyPos })), ...betesDe(possessions, groupe, partyPos)], possessions, poses, cat);
  /** Loin du groupe, une aura n'unit qu'un maître et ses bêtes liées (`aurasDuCombat`) : un héros se projette sans les autres. */
  const seul = (c: Combatant): ReturnType<typeof aurasDuCombat> => {
    const siennes = possessions.filter((p) => p.ownerId === c.id);
    const betes = betesDe(siennes, new Set([c.id]), undefined);
    return aurasDuCombat(null, betes.length ? [{ ...c, pos: undefined }, ...betes] : [c], siennes, [], cat);
  };
  const poser = (c: Combatant, voulus: Combatant['passifsProjetes']): boolean => {
    const inchange = memes(c, voulus);
    if (inchange && sansPret(c)) return false;
    if (!inchange) c.passifsProjetes = structuredClone(voulus); // #2097
    relireLaFiche(c);
    const ecrite = synchroniserLesTraitsConferes(c, cat) || !inchange;
    relireLaFiche(c);
    return ecrite;
  };
  // Qui n'est pas de la bataille ne reçoit rien d'elle, tant que le groupe entier y est.
  const memeFile = !battle || (enCombat && !!prev.battle && !apresLeReport(prev) && !s.massBattle && s.party.every((h) => enFile.has(h.id)) && prev.battle.combatants.every((c) => enFile.has(c.id)));
  const suivisDuMonde = ENTREES_DES_PASSIFS.filter((k) => k !== 'party' && k !== 'compagnies' && !(battle && k === 'battle'));
  // Sans navire et à même aide des Entreprises, l'écriture d'un héros ou d'une compagnie ne touche que les passifs du groupe ou de ceux qu'elle remplace.
  const { battle: _file, ...ecriture } = combattantsReecrits({ ...s, battle: null }, (c, champ) => {
    if (CHAMPS_DES_PNJ.some((x) => x === champ) && !enFile.has(c.id)) return poser(c, voulusPour(c)) ? ECRIT_EN_PLACE : c;
    if (!libres.has(c.id)) return c;
    const voulus = surFichesFigees([c], () => {
      const auras = groupe.has(c.id) ? auGroupe : seul(c);
      // La projection d'une bête est une par version de sa possession (`laBeteHorsRencontre`) : ses passifs s'y posent en place.
      for (const p of possessions) {
        if (p.ownerId !== c.id || p.nature !== 'bete' || p.destroyed || enFile.has(p.uid) || p.location.kind !== 'avec-son-proprietaire') continue;
        const bete = tablesPosees().projeterLaBeteHorsRencontre(p, cat);
        poser(bete, voulusPour(bete, auras));
      }
      return voulusPour(c, auras, duPersonnel);
    });
    return poser(c, voulus) ? ECRIT_EN_PLACE : c;
  }, memeFile && !s.vessel && memeCatalogue && memeAide && memesEntrees(prev, s, suivisDuMonde) ? prev : undefined);
  return { ...ecriture, ...suivies, ...(change ? { battle: { ...battle!, ...suivies.battle } } : {}), ...(etats.length ? { pendingLogQueue: [...s.pendingLogQueue, ...etats] } : {}) };
}

/**
 * LE MAXIMUM DES BLESSURES SUIT SES PORTEURS (LDB 06 l.682, LDB 48 l.23, LDB 48 l.27). Tout champ de
 * premier niveau que l'écriture a remplacé voit chaque combattant qu'il porte réconcilié par
 * `blessuresReconciliees`, à chaque chemin de `CHEMINS_DES_COMBATTANTS` — dérivé du type `EtatDeJeu`
 * (`scripts/gen-combattants-de-l-etat.mjs`), aucune collection nommée ici —, hors ceux d'un élément de tableau
 * intermédiaire identique à celui de `prev` : un élément gardé dit que rien sous lui n'a changé. Un acteur muté
 * EN PLACE garde son objet (`touchActors`) : c'est le champ remplacé qui dit qu'il a pu changer, jamais
 * l'identité du combattant. Les Blessures s'écrivent EN PLACE : un flux qui tient un combattant
 * le garde. Seuls les conteneurs de celui dont elles bougent sont copiés ; tout autre objet rendu est celui reçu, et une écriture déjà réconciliée ne rend rien
 * (réentrance structurelle).
 */
function blessuresSuivies(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> {
  return combattantsReecrits(s, (c) => {
    const wounds = surFichesFigees([c], () => blessuresReconciliees(c, catalogueDu(s)));
    if (wounds === c.wounds) return c;
    poserLesBlessures(c, wounds);
    relireLaFiche(c);
    return ECRIT_EN_PLACE;
  }, prev);
}

/**
 * OCCUPATION AU RUNTIME — LA CHAISE SUIT LE CORPS. COUTURE UNIQUE, et PAR CONSTRUCTION : elle ne
 * s'accroche pas aux écrivains de `party` (un seul oublié rouvrirait le défaut), elle observe la
 * TRANSITION d'état. Tout ce qui recompose le groupe — `recruterLeHeros`/`renvoyerLeHeros`/
 * `remplacerLeHeros`, `fixerLeGroupe` en bloc, devtools, un écran de test, un snapshot coop, une permutation
 * écrite à la main — y passe sans le savoir : le corps présent à chaque emplacement ASSIS est comparé
 * avant/après, et l'emplacement dont le corps a changé (ou disparu) se lève.
 * Ce qui décide n'est PAS la scène (une scène patchée dans la même écriture reste la même partie),
 * c'est l'OCCUPATION EN VIGUEUR : on réconcilie quand l'écriture n'a pas apporté une occupation
 * NEUVE. Une occupation neuve — chargement de save, `lancerLaScene`, `quitterLaScene`, snapshot coop,
 * élagage, geste d'assise — arrive avec sa propre vérité, déjà élaguée à sa source ; il n'y a alors
 * rien à réconcilier. C'est aussi ce qui rend la réentrance structurelle : l'écriture de libération
 * rendue ici produit une occupation neuve, donc ne se rejoue pas. Les ids du groupe ne bougent pas
 * avec ses Blessures : la chaise se lit sur `s`, dans la même transition.
 * Rend la scène aux chaises levées, ou `null` quand aucune ne se lève.
 */
function chaisesLevees(prev: EtatDeJeu, s: EtatDeJeu): EtatDeJeu['scene'] {
  const scene = s.scene;
  if (s.party === prev.party || !scene?.seatAssignments || scene.seatAssignments !== prev.scene?.seatAssignments) return null;
  const debout = releaseRecomposedRanks(scene, prev.party, s.party);
  return debout === scene ? null : debout;
}

/** LE SOL D'UNE ZONE PART AVEC ELLE : hors combat, la scène ne garde que les sols de ses zones posées et ceux d'aucune zone
 *  (`solsDesZones`). VDM 27 l.78 */
const solsRendus = ({ scene, battle }: Pick<EtatDeJeu, 'scene' | 'battle'>): EtatDeJeu['scene'] => (scene && (scene.solsPoses || scene.zonesPosees) && !battle ? solsDesZones(scene, scene.zonesPosees) : scene);

/**
 * LE MENEUR DÉSIGNÉ QUI QUITTE LE GROUPE N'EN EST PLUS LE MENEUR (#4530), par la même observation de transition que
 * `chaisesLevees` : tout écrivain de `party` y passe. Un héros à terre reste du groupe et garde sa désignation.
 */
function meneurParti(prev: EtatDeJeu, s: EtatDeJeu): Pick<EtatDeJeu, 'meneurChoisi'> | null {
  const { meneurChoisi } = s;
  return s.party === prev.party || meneurChoisi === null || s.party.some((h) => h.id === meneurChoisi) ? null : { meneurChoisi: null };
}

/** LE PAYEUR DÉSIGNÉ DU PANIER QUI QUITTE LA COMPAGNIE DU GROUPE N'EN EST PLUS LE PAYEUR (#5219, MyEdO/game#5251) : le
 *  panier revient à la cotisation du groupe, par la même observation que `meneurParti`, sur les membres
 *  (`membresDeLaCompagnieDuGroupe`). */
function payeurParti(prev: EtatDeJeu, s: EtatDeJeu): Pick<EtatDeJeu, 'merchant'> | null {
  const m = s.merchant;
  const memes = s.party === prev.party && s.compagnies === prev.compagnies && s.compagnieDuGroupe === prev.compagnieDuGroupe;
  return memes || !m?.payeur || membresDeLaCompagnieDuGroupe(s).some((h) => h.id === m.payeur) ? null : { merchant: { ...m, payeur: undefined } };
}

/** L'AMBITION PRISE PAR UN HÉROS QUI N'A PLUS DE PLACE (`placeDuHeros`) S'OUBLIE (`Jeu.ambitionsPrises`), comme la place
 *  d'Ambition qu'il a reçue (`Jeu.placesDAmbition`), par la même observation que `meneurParti` : renvoyé, remplacé, à la
 *  retraite. MyEdO/game#7318 */
function prisesSansPorteur(prev: EtatDeJeu, s: EtatDeJeu): Partial<Pick<EtatDeJeu, 'ambitionsPrises' | 'placesDAmbition'>> | null {
  if (s.party === prev.party && s.compagnies === prev.compagnies && s.detenus === prev.detenus) return null;
  const tenue = ({ porteur }: { porteur?: PorteurDObjectif }): boolean => !porteur || !('heros' in porteur) || !!placeDuHeros(s, porteur.heros);
  return {
    ...(s.ambitionsPrises.every(tenue) ? {} : { ambitionsPrises: s.ambitionsPrises.filter(tenue) }),
    ...(s.placesDAmbition.every(tenue) ? {} : { placesDAmbition: s.placesDAmbition.filter(tenue) }),
  };
}

/** Le Destin que le jeu garde au chef et aux lieutenants vivants des bandes de joueurs (`ReglageDesLieutenants.destin`), rendu à chaque copie qui
 *  en a moins. MyEdO/game#5215 */
function destinDesGrades(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> | null {
  const garde = s.reglageDuTour?.lieutenants?.destin;
  if (!garde || (s.party === prev.party && s.compagnies === prev.compagnies && s.battle === prev.battle)) return null;
  const manque = (h: Combatant): boolean => !h.dead && (h.fate ?? 0) < garde && destinGarde(s, h.id) > 0;
  const ids = [...herosPlaces(s), ...s.battle?.combatants ?? []].filter(manque).map((h) => h.id);
  return ids.length ? ecrireActeur(s, ids, (h) => (manque(h) ? { ...h, fate: garde } : h)) : null;
}

/** Les Talents que vaut à `h` sa place dans la bande `c` : celui que le jeu donne à qui la mène (`ReglageDesLieutenants.talentDuChef`), et ceux de sa faction
 *  (`FactionData.atouts`), à qui a une carrière. MyEdO/game#5215 */
function atoutsDuMembre(s: EtatDeJeu, c: Compagnie, h: Combatant, meneur: boolean, cat: Catalogue): readonly RefDesignee[] {
  const duJeu = s.reglageDuTour?.lieutenants?.talentDuChef;
  const metier = idDuMetier(h, cat);
  const deLaFaction = h.career ? entreeDe('factions', c.faction, cat)?.atouts ?? [] : [];
  return [
    ...(meneur && duJeu ? [{ id: duJeu }] : []),
    ...deLaFaction.flatMap((a) => ((!a.chef || meneur) && (!a.plans || a.plans.some((p) => p === metier)) ? a.talents : [])),
  ];
}

/** Les bandes que l'écriture change : leur compagnie réécrite, ou celle du groupe quand ses membres le sont. */
const bandesReecrites = (prev: EtatDeJeu, s: EtatDeJeu): readonly Compagnie[] =>
  s.compagnies.filter((c) => !prev.compagnies.includes(c) || (s.party !== prev.party && c.id === s.compagnieDuGroupe));

/** Les Talents que vaut à chacun sa place dans sa bande (`atoutsDuMembre`), acquis par chaque membre vivant qui ne les a pas. MyEdO/game#5215 */
function talentsDeLaBande(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> | null {
  if (!s.reglageDuTour?.lieutenants || (s.party === prev.party && s.compagnies === prev.compagnies)) return null;
  const cat = catalogueDu(s);
  const promus = new Map(bandesReecrites(prev, s).flatMap((c) => {
    const meneur = chefDeBande(s, c.id)?.id;
    return effectifDeLaCompagnie(s, c.id).flatMap((h) => {
      const manquent = h.dead ? [] : atoutsDuMembre(s, c, h, h.id === meneur, cat).filter((ref) => !h.talents?.some((x) => x.talentId === ref.id && x.spec === ref.spec));
      const promu = { ...h };
      return manquent.filter((ref) => acquerirTalent(promu, ref, cat)).length ? [[h.id, promu.talents ?? []] as const] : [];
    });
  }));
  return promus.size ? ecrireActeur(s, [...promus.keys()], (h) => ({ ...h, talents: promus.get(h.id) ?? [] })) : null;
}

/** La Chance que le jeu donne au chef et aux lieutenants vivants de chaque bande (`ReglageDesLieutenants.chance`), pleine à qui en a moins de
 *  base, et qu'un homme de main n'a pas. MyEdO/game#5215 */
function chanceDesGrades(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> | null {
  const chance = s.reglageDuTour?.lieutenants?.chance;
  if (!chance || (s.party === prev.party && s.compagnies === prev.compagnies)) return null;
  const bases = new Map(bandesReecrites(prev, s).flatMap(({ id }) => {
    const grades = new Set([chefDeBande(s, id), ...lieutenantsDe(s, id)].flatMap((h) => h?.id ?? []));
    return effectifDeLaCompagnie(s, id).flatMap((h) => {
      const base = grades.has(h.id) ? Math.max(h.fortuneDeBase ?? 0, chance) : h.patron === undefined ? h.fortuneDeBase ?? 0 : 0;
      return h.dead || base === (h.fortuneDeBase ?? 0) ? [] : [[h.id, base] as const];
    });
  }));
  return bases.size ? ecrireActeur(s, [...bases.keys()], (h) => {
    const base = bases.get(h.id) ?? 0;
    return { ...h, fortuneDeBase: base, fortune: Math.max(0, (h.fortune ?? 0) + base - (h.fortuneDeBase ?? 0)) };
  }) : null;
}

/** LES HOMMES DE MAIN D'UN PATRON TOMBÉ, par la même observation que `meneurParti`, sur les héros placés
 *  (`placeDuHeros`) :
 *  - le patron qui a quitté sa place (renvoyé, remplacé sous un autre id) n'a plus d'Hommes de main : chacun reprend le
 *    siège que son patron tenait (`net.ownership` de `prev`) ;
 *  - sous la succession que le jeu déclare (`successionDuPatron`), le patron mort n'en a plus : son meilleur Homme de
 *    main vivant et capable de commander (`sansCommandement`), qui peut avoir un rang d'abord (`horsDesRangs`), le meilleur pour ce critère (`testValue`, l'ordre des héros placés départageant) lui succède à son siège, son contrat
 *    fini (`sansSesGages`), et les autres le prennent pour patron. Sans déclaration, le patron mort garde ses Hommes de main.
 *  - la compagnie qui a des lieutenants (`Compagnie.lieutenants`) et plus de chef vivant, ni captif, passe d'abord au premier d'eux nommé, vivant et
 *    capable de commander, au siège de l'ancien (MyEdO/game#7875).
 *  La succession se lit sur l'état, jamais sur la différence avec `prev` : une mort s'écrit en place sur le héros placé
 *  (`touchActors`), que `prev` porte déjà. LDB 75 l.11 ; MyEdO/game#5276 */
function patronsTombes(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> | null {
  if (s.party === prev.party && s.compagnies === prev.compagnies && s.detenus === prev.detenus) return null;
  const places = herosPlaces(s);
  const ownership = { ...s.net.ownership };
  const patrons = new Map<string, string | undefined>();
  const successeurs = new Set<string>();
  for (const h of places.filter((x) => x.patron !== undefined && !placeDuHeros(s, x.patron))) {
    ownership[h.id] = siegeDuHeros(prev.net, h);
    patrons.set(h.id, undefined);
  }
  const nommees = new Map<IdDeCompagnie, string>();
  for (const { id, lieutenants } of s.compagnies) {
    const membres = lieutenants?.length ? effectifDeLaCompagnie(s, id) : [];
    const mene = (h: Combatant) => !h.dead && h.patron === undefined && !patrons.has(h.id) && !lieutenants!.includes(h.id);
    if (!membres.length || membres.some(mene) || s.detenus.some((d) => d.compagnie === id && !d.heros.dead && !lieutenants!.includes(d.heros.id) && d.heros.patron === undefined)) continue;
    const successeur = lieutenantsDe(s, id).find((h) => !horsDesRangs(h, catalogueDu(s)));
    if (!successeur) continue;
    const chef = membres.flatMap((h) => h.patron ?? [])[0];
    const mort = chef === undefined ? undefined : placeDuHeros(s, chef)?.heros;
    ownership[successeur.id] = siegeDuHeros(prev.net, mort ?? successeur);
    for (const h of membres) if (h.patron !== undefined) patrons.set(h.id, successeur.id);
    patrons.set(successeur.id, undefined);
    successeurs.add(successeur.id);
    nommees.set(id, successeur.id);
  }
  const critere = s.successionDuPatron;
  for (const mort of critere === null ? [] : places.filter((p) => p.dead)) {
    const hommes = hommesDeMainDe(s, mort.id).filter((h) => !patrons.has(h.id));
    const commandent = hommes.filter((h) => !h.dead && !sansCommandement(h, catalogueDu(s))), gradables = commandent.filter((h) => !horsDesRangs(h, catalogueDu(s)));
    const successeur = maxBy(gradables.length ? gradables : commandent, (h) => testValue(h, critere!, undefined, catalogueDu(s)))?.item;
    if (!successeur) continue;
    ownership[successeur.id] = siegeDuHeros(s.net, mort);
    for (const h of hommes) patrons.set(h.id, h === successeur ? undefined : successeur.id);
    successeurs.add(successeur.id);
  }
  if (!patrons.size) return null;
  const ecrit = ecrireActeur(s, [...patrons.keys()], ({ patron: _ancien, ...h }) => {
    const patron = patrons.get(h.id);
    const place = successeurs.has(h.id) ? sansSesGages(h) : h;
    return patron === undefined ? place : { ...place, patron };
  });
  return {
    ...ecrit,
    ...(nommees.size ? { compagnies: ecrit.compagnies.map((c) => (nommees.has(c.id) ? { ...c, lieutenants: c.lieutenants!.filter((l) => l !== nommees.get(c.id)) } : c)) } : {}),
    net: { ...s.net, ownership },
  };
}

/**
 * LES CASES VUES S'AJOUTENT À LA MÉMOIRE DE CARTE, quelle que soit l'écriture qui a changé la vision : un
 * pas (chacun des pas d'une marche passe par sa propre écriture), une heure, une lumière, un combat, une
 * entrée en scène, un chargement, un instantané coop. La vision ne se calcule que si une de ses entrées
 * (`ENTREES_DE_LA_VISION`) a changé de RÉFÉRENCE, et par le calcul mémoïsé que le rendu lit aussi
 * (`computeStateVisibleAndLight`). La mémoire des personnes vues relève de la même transition (#4017).
 * L'écriture des deux mémoires ne change aucune entrée de la vision. En bataille, chaque bande qu'un joueur mène hors du
 * groupe (`bandeDuCombattant`) garde de même les siennes (`Compagnie.memoire`), sauf chez un invité, qui les reçoit. MyEdO/game#6358
 */
function memoireDeLaVue(prev: EtatObserve, s: EtatObserve): Partial<EtatDeJeu> {
  if (memesEntrees(prev, s, ENTREES_DE_LA_VISION)) return {};
  const compagnies = bandesHorsDuGroupe(s).reduce((toutes, [id, party]) => {
    const memoire = memoireDeLaCompagnie(s, id);
    const vues = souvenirsDe({ ...s, ...memoire, party });
    return vues ? avecLaCompagnie(toutes, id, (c) => ({ ...c, memoire: { ...memoire, ...vues } })) : toutes;
  }, s.compagnies);
  return { ...souvenirsDe(s), ...(compagnies === s.compagnies ? {} : { compagnies }) };
}

/** Les deux mémoires de la vue de `s` que cette vue change ; `null` : aucune. */
function souvenirsDe(s: EtatObserve): Partial<Pick<EtatDeJeu, 'explored' | 'personnesVues'>> | null {
  const [explored, personnesVues] = surFichesFigees([...(s.party ?? []), ...(s.battle?.combatants ?? [])], () => [exploreAvec(s, computeStateVisible(s)), memoriserLesPersonnesVues(s)] as const);
  return explored || personnesVues ? { ...(explored ? { explored } : {}), ...(personnesVues ? { personnesVues } : {}) } : null;
}

/** Les combattants de chaque bande de la bataille de `s` qu'un joueur mène hors du groupe (`bandeDuCombattant`), par compagnie. */
function bandesHorsDuGroupe(s: EtatObserve): [IdDeCompagnie, Combatant[]][] {
  const bandes = new Map<IdDeCompagnie, Combatant[]>();
  if (s.net.mode !== 'invite') for (const c of s.battle?.combatants ?? []) {
    const bande = bandeDuCombattant(s, c);
    if (bande) bandes.set(bande.id, [...(bandes.get(bande.id) ?? []), c]);
  }
  return [...bandes];
}
