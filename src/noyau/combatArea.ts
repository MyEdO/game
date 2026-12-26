/**
 * RÉSOLVEUR D'AIRE des munitions/armes à effet de zone — SOURCE UNIQUE, appelée par la couture du coup
 * (`combatFlow.applyAttackResult`), bordée comprise, et par le pilonnage indirect. Module FEUILLE
 * n'importe RIEN de combatFlow.
 *
 * Lit GÉNÉRIQUEMENT les capacités d'arme (`resolveQualities` → `caps`) — aucun id d'arme ni chemin naval bespoke :
 *  - Tir de zone (`areaFire`), par bande de portée : AA 08 l.89-95 ; MDG 12 l.466-472 ;
 *  - Explosion (`explosion`), les Dégâts de la touche primaire et les États de l'arme par le chemin générique
 *    `onHit` : LDB 62 l.254 ; CRB 086 l.212.
 *
 * SOURCE DES CIBLES SECONDAIRES — DEUX branches dans `areaTargets`, dispatchées sur la NATURE de la cible primaire :
 *  - cible qui n'est pas un navire : le disque de l'aire (`blastRadiusTiles`) autour du centre, à l'échelle de la scène.
 *    EDOC 07 l.332 ;
 *  - cible = navire (`estNavire`) : son ÉQUIPAGE EXPOSÉ (`exposedCrew`, même précédent que les Éclats d'un Critique de
 *    coque), car à l'échelle Mer (10 m/case) le disque n'attraperait personne. MDG 13 l.584 ; MDG 12 l.466-472.
 *
 * La coque dont la table dit le souffle (`tables-de-coque.json › souffle`) y expose une station, qui Teste pour l'éviter :
 * une bande à la porte transporte la touche. EER 014 l.85-93
 *
 * APPLIQUE chaque touche secondaire par la porte des Blessures (`crochetsDeBlessure`) et renvoie les lignes de journal.
 */
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, EffectSource, ItemInstance, Weapon, HitLocation } from '../engine/types';
import { estNavire, isVehicle } from '../engine/coque';
import { degatsAuDR, enJet, rangeBandId, woundsFromHit } from '../engine/combat';
import { estJete, hydrateTR, type TestResult } from '../engine/tests';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { carreDeLaDistanceAuSegment } from '../geometry/contour';
import { debordDuCorps, rayonDuCorps } from './monde/footprint';
import { memeNiveau } from './monde/espaceDeLaScene';
import { reagirSansFenetre } from './testSansFenetre';
import { reactionDe } from './combatManeuvers';
import { resoudreOppositionDeCascade } from './cascade';
import { defenseSurfaced } from './netOwnership';
import { conditionsTenues } from './soldeDuJet';
import { touchActors } from './combatOrParty';
import { actorIn, inBattleId } from './monde/combatants';
import { battleRng } from './battleRng';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDOppositionFigee, pushBand } from './rollSeam';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import { paIgnoresParLaTouche, porteeDeTir, type JetPourToucher } from '../engine/items';
import { resolveQualities, type ResolvedQuality } from '../engine/qualities/dispatch';
import { porteeEnCases, rayonDuDisque } from '../engine/grid';
import type { Scene } from './monde/scene';
import { cibleDegagee, makeLosMemo, pointDeVueDe } from './monde/lineOfSight';
import { isOutOfAction } from '../engine/conditions';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { tableDeLaCoque } from '../engine/shipBuild';
import { findTableEntry, tableOuverte } from '../engine/tables';
import { campDuJet, entreeDeConsequencePerdue, type EntreeDuJournal } from '../engine/journal';
import { exposedCrew, occupantsExposes } from '../engine/shipCritical';
import { combatantsWithinRadius } from './monde/combatGeometry';
import { stationTenue } from './monde/shipPostes';
import { voileDuLieu } from './meteoDuLieu';
import type { Pt } from './monde/path';
import { bordQuiSepare } from './monde/shipPostes';

const SOUFFLE = 'souffleDeCoque';
/** La règle optionnelle du boulet qui traverse. EW 19 l.58 */
const TRAVERSEE = 'boulet-traverse-une-file';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [SOUFFLE, 'esquiveDuJet'] as const;

/** Contexte d'une touche à résoudre en aire — commun au tir individuel, à la bordée ET au pilonnage
 *  INDIRECT (« viser une case », AA 10 l.169/171 : mortier/catapulte à arc élevé visent un POINT au sol). */
export interface AreaHit {
  attacker: Combatant;
  /** Cible primaire — celle qui a encaissé la touche directe (tir individuel/bordée), EXCLUE de l'aire.
   *  ABSENTE pour le tir INDIRECT visant une CASE : le centre n'est pas forcément un combattant, l'Explosion
   *  frappe alors tout le rayon (aucune primaire à exclure). */
  primaryTarget?: Combatant;
  /** Arme EFFECTIVE (munition + sous-effectif déjà bakés) — porteuse des Atouts d'aire et des effets `onHit`. */
  weapon: Weapon;
  /** Dégâts BRUTS du tir (`qualityDamageStep` compris) déjà subis par la cible primaire. */
  damage: number;
  /** Le jet pour toucher, commun à toutes les cibles de l'aire. LDB 62 l.254 ; AA 08 l.93 ; MDG 12 l.471 */
  jet: JetPourToucher;
  /** Localisation de la touche primaire (re-jouée sur les cibles secondaires faute de jet par cible). */
  location: HitLocation;
  /** L'emplacement de coque touché (`AttackResult.emplacement`). EER 014 l.49 */
  emplacement?: string;
  /** Distance attaquant→cible en CASES (pour la bande de portée). */
  distanceTiles: number;
  /** Point d'impact CHOISI (pilonnage indirect) : l'aire se centre ICI. Absent → centre = `primaryTarget.pos`
   *  (tir direct/bordée — STRICTEMENT inchangé). Présent : l'Explosion frappe tout le rayon autour de la case. */
  center?: Pt;
  /** Cibles de l'Explosion que le tireur a payées d'une munition chacune ; absent, l'Atout ne se paie pas. ADE I 08 l.80 */
  ciblesPayees?: number;
  /** DR (Degrés de Réussite) du jet de tir — propagé aux effets `onHit` des cibles de zone (`ctx.issue`) pour
   *  les échelles `valuePerSL` (Canon à flammes nain : « 2 + DR En flammes », ADE II 8 l.243). Absent → 0. */
  margin?: number;
  /** La munition tirée. EW 19 l.58 */
  munition?: ItemInstance;
  /** Le Test d'attaque, auquel chaque cible d'un jet oppose son Esquive. EW 19 l.66 */
  attaque?: TestResult;
}

/**
 * SOURCE des cibles secondaires d'une aire — STRATÉGIE injectée (terrestre vs naval) : renvoie, des plus
 * « proches »/prioritaires aux moins, les cibles candidates EXCLUANT la primaire. `resolveWeaponArea`
 * applique ensuite le plafond d'Indice (Tir de zone) ou prend toute la liste (Explosion).
 */
export type AreaTargets = (hit: Pick<AreaHit, 'primaryTarget' | 'center'>, cat: Catalogue) => Combatant[];

/** Rayon (dans l'unité du plan) de l'aire d'une qualité d'aire à l'échelle de la scène, converti comme le disque d'une ZdE
 *  (`formeDeLaZdE`) : l'Indice chiffre le rayon, ou le diamètre que l'Explosion déclare ; le Tir de zone chiffre un rayon.
 *  PUR. LDB 62 l.254 ; CRB 086 l.212 ; AA 08 l.93 ; LDB 47 l.28 */
export function blastRadiusTiles(qualite: ResolvedQuality, echelle: Echelle): number {
  return rayonDuDisque(qualite.caps?.explosion ?? 'radius', qualite.indice ?? 1, echelle);
}

/**
 * SOURCE des cibles secondaires — DEUX branches RAW (cf. en-tête) dispatchées sur la cible primaire :
 *  - autre qu'un navire → les combattants vivants, de tout camp, dans le rayon de l'aire de `qualite` (`blastRadiusTiles`), qu'aucun bord fermé ne sépare de la primaire (`bordQuiSepare`), un véhicule touché l'étant du dehors, du plus proche au plus loin ;
 *  - navire (`estNavire`) → son ÉQUIPAGE EXPOSÉ (`crewOf` → `exposedCrew`) ; le rayon métrique ne
 *    s'applique pas (10 m/case → < 1 case). Le plafond d'Indice (Tir de zone) est appliqué par `resolveWeaponArea`.
 * `crewOf` résout les `crewIds` d'un navire en combattants (le caller le fournit ; combatFlow renvoie [] : pas d'équipage en person-scale).
 */
export function areaTargets(scene: Scene | null, combatants: Combatant[], echelle: Echelle, crewOf: (ship: Combatant) => Combatant[] = () => []): (qualite: ResolvedQuality) => AreaTargets {
  return (qualite) => (hit, cat) => {
    if (hit.primaryTarget && estNavire(hit.primaryTarget)) return occupantsExposes(crewOf(hit.primaryTarget), cat); // MDG 13 l.584
    // Centre : le point d'impact CHOISI (pilonnage indirect) sinon la position de la primaire (tir direct/bordée).
    const center = hit.center ?? hit.primaryTarget?.pos;
    if (!center) return [];
    // La primaire (si présente) est exclue ; viser une CASE n'a pas de primaire → l'Explosion frappe tout le rayon. LDB 62 l.254 ; CRB 086 l.212 ; AA 08 l.93
    const deDans = hit.primaryTarget && !isVehicle(hit.primaryTarget) ? hit.primaryTarget : undefined;
    return combatantsWithinRadius(scene, center, hit.center ? 0 : hit.primaryTarget?.altitude, blastRadiusTiles(qualite, echelle), combatants,
      (c) => c.id !== hit.primaryTarget?.id && !isOutOfAction(c, cat) && !bordQuiSepare(combatants, deDans, c, cat));
  };
}

/** Ce qu'une cible secondaire prend de la touche. */
type ToucheTransmise = Pick<AreaHit, 'attacker' | 'weapon' | 'jet' | 'location' | 'margin'>;

/** La touche que transporte l'étape `souffleDeCoque`, l'attaquant par son id, et la qualité au nom de laquelle elle blesse.
 *  EER 014 l.85 */
export type SouffleDeCoque = Omit<ToucheTransmise, 'attacker'> & Pick<AreaHit, 'damage'> & { attaquantId: string; qualite: string };

/** Les combattants que le tir de `hit` traverse de `depuis` à `vers`, `aire` déjà prise. EW 19 l.58, l.66 */
function surLeTrajet(scene: Scene, combattants: readonly Combatant[], hit: AreaHit, aire: readonly Combatant[], cat: Catalogue,
  { depuis = hit.attacker.pos, vers = hit.center ?? hit.primaryTarget?.pos }: { depuis?: Pt; vers?: Pt } = {}): Combatant[] {
  if (!depuis || !vers) return [];
  const mpt = sceneMetresPerTile(scene);
  const demiCase = scene.deplacement === 'libre' ? porteeEnCases(rayonDuCorps({}, mpt, cat), echelleDe(scene)) : 0.5;
  return combattants.filter((c) => c.pos && c.id !== hit.attacker.id && c.id !== hit.primaryTarget?.id && !aire.includes(c) && !isOutOfAction(c, cat)
    && memeNiveau(scene, vers, c.pos) && Math.sqrt(carreDeLaDistanceAuSegment(c.pos, depuis, vers)) - debordDuCorps(scene, c, cat) <= demiCase);
}

/** Le jet pris par `cibles` : chacune y oppose son Esquive, en une bande pour celles qu'un siège tient (`esquiveDuJet`),
 *  sans fenêtre pour les autres ; contre qui ne peut esquiver, l'attaque est un Test simple. EW 19 l.66 ; LDB 16 l.135 */
function prendreDansLeJet(get: Get, set: SetFn, hit: AreaHit, cibles: readonly Combatant[], attaque: TestResult, qualite: string): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { attacker, weapon } = hit;
  const adverse = { aT: attaque, attackerName: nomDe(attacker), attackerLabel: dataLabel(weapon.label) };
  const reactions = cibles.map((cible) => ({ cible, reaction: reactionDe(cible, 'esquive', cat) }));
  const tenues = reactions.flatMap(({ cible, reaction }) => (reaction && defenseSurfaced(get(), cible) ? [{ cible, test: reaction.teste }] : []));
  if (tenues.length) {
    const whenHolds = conditionsTenues(get());
    pushBand(get, set, (index) => ({
      id: `esquiveDuJet-${attacker.id}-${index}`, kind: 'esquiveDuJet', label: adverse.attackerLabel,
      stake: combatStakeRef('esquive-du-jet', {}, cat), difficulty: 'intermediaire',
      porteurs: tenues.map(({ cible, test }) => ({ actor: cible, ligne: { test, whenHolds, combat: { kind: 'test' } } })),
      meta: {
        opposed: { ...adverse, attackerId: attacker.id },
        esquiveDuJet: { attaquantId: attacker.id, arme: structuredClone(weapon), jet: hit.jet, location: hit.location, qualite, ...(hit.margin != null ? { margin: hit.margin } : {}) },
      },
    }));
  }
  const toucher = (cible: Combatant, dr: number): EntreeDuJournal[] => hitSecondary(get, set, hit, cible, degatsAuDR(attacker, weapon, attaque.roll, dr, cat), parLaQualite(qualite));
  return reactions.flatMap(({ cible, reaction }) => {
    if (!reaction) return attaque.success ? toucher(cible, attaque.sl) : [];
    if (tenues.some((c) => c.cible === cible)) return [];
    return reagirSansFenetre(get, set, cible, reaction, attaque, battleRng(), (jet, opposition) => [
      entreeDOppositionFigee(adverse, campDuJet(nomDe(cible), { teste: reaction.teste, difficulte: 'intermediaire' }, jet), opposition.winner, cat),
      ...(opposition.attackerWins ? toucher(cible, opposition.netSL) : []),
    ]);
  });
}

/** Les Blessures que `damage` Dégâts de la touche ôtent à `victim`, au moins `minimum`. LDB 13 l.159 */
const blessuresDeLaTouche = ({ attacker, weapon, location, jet }: ToucheTransmise, victim: Combatant, damage: number, minimum: 0 | 1, cat: Catalogue): number =>
  woundsFromHit(weapon, victim, location, damage, -paIgnoresParLaTouche(victim, location, weapon, jet, cat), minimum, attacker, cat);

/** Le boulet de `hit` continue derrière sa cible, dans l'axe du tir et à portée : chacun prend les Dégâts que le précédent n'a pas
 *  encaissés, sauf ceux qu'a déjà pris `aire`, qui les encaissent aussi. EW 19 l.58 */
function traverserLaFile(get: Get, set: SetFn, hit: AreaHit, aire: readonly Combatant[]): EntreeDuJournal[] {
  const { catalogue: cat, scene, battle, campaignNarratif } = get();
  const { attacker, primaryTarget: cible, weapon, munition } = hit;
  const depuis = attacker.pos, touche = cible?.pos;
  const portee = porteeDeTir(objetDuNarratif(campaignNarratif, cat), attacker, weapon, cat);
  if (!regle(TRAVERSEE, cat) || !entreeDe('trappings', munition?.trappingId, cat)?.traverse || !scene || !battle || !depuis || !cible || !touche || portee === null) return [];
  const parcouru = Math.hypot(touche.x - depuis.x, touche.y - depuis.y);
  if (!parcouru) return [];
  const bout = Math.max(1, porteeEnCases(portee, echelleDe(scene)) / parcouru);
  const vers = { ...touche, x: depuis.x + (touche.x - depuis.x) * bout, y: depuis.y + (touche.y - depuis.y) * bout };
  const voit = makeLosMemo(scene, voileDuLieu(get(), attacker), cat).clear, oeil = pointDeVueDe(attacker, depuis);
  const distance = (c: Combatant) => Math.hypot(c.pos!.x - depuis.x, c.pos!.y - depuis.y);
  const file = surLeTrajet(scene, battle.combatants, hit, [], cat, { depuis: touche, vers })
    .filter((c) => distance(c) > parcouru && !bordQuiSepare(battle.combatants, undefined, c, cat) && cibleDegagee(scene, oeil, c, voit, cat))
    .sort((a, b) => distance(a) - distance(b));
  const lines: EntreeDuJournal[] = [];
  let reste = blessuresDeLaTouche(hit, cible, hit.damage, 0, cat);
  for (const c of file) {
    if (reste <= 0) break;
    const suite = blessuresDeLaTouche(hit, c, reste, 0, cat);
    if (!aire.includes(c)) lines.push(...hitSecondary(get, set, hit, c, reste, { kind: 'regleOptionnelle', id: TRAVERSEE }));
    reste = suite;
  }
  return lines;
}

const parLaQualite = (id: string): EffectSource => ({ kind: 'qualite', id });

/** Porte à une cible SECONDAIRE la touche de Dégâts `damage`, au nom de `entite` qui la prend, et les effets de
 *  touche de l'arme, dus à 0 Blessure compris (ADE II 08 l.243) ; rend leurs faits. LDB 62 l.254 ; AA 08 l.93 */
function hitSecondary(
  get: Get, set: SetFn, hit: ToucheTransmise, victim: Combatant, damage: number, entite: EffectSource,
): EntreeDuJournal[] {
  const { attacker, weapon, location, jet, margin } = hit;
  const cat = get().catalogue;
  const blessures = blessuresDeLaTouche(hit, victim, damage, 'aucun' in weapon.damage || estNavire(victim, cat) ? 0 : 1, cat); // LDB 13 l.159 ; LDB 62 l.76 ; MDG 13 l.605
  const lines: EntreeDuJournal[] = [];
  crochetsDeBlessure(get, set).onPerteHorsCoup(victim, {
    blessures, lieu: location, auteur: attacker.id, mitigation: null, source: { entite },
    touche: { arme: weapon, degats: damage, jet, onHit: { margin } },
  }, lines);
  return lines;
}

/** L'Explosion `expl` de `hit` sur la `coque` dont la table dit le `souffle` : à l'emplacement exposé, une bande de Tests pour
 *  qui tient la station, la touche aussitôt pour qui n'est pas en état de Tester ; ailleurs, personne. EER 014 l.85-93 */
function souffler(
  get: Get, set: SetFn, hit: AreaHit, coque: Combatant, expl: ResolvedQuality,
  { localisation, station, test, bandes }: NonNullable<NonNullable<ReturnType<typeof tableDeLaCoque>>['souffle']>,
): EntreeDuJournal[] {
  if (hit.emplacement !== localisation.id) return [];
  const { battle, catalogue } = get();
  const combatants = battle?.combatants ?? [];
  const exposes = exposedCrew(combatants).filter((c) => coque.crewIds?.includes(c.id) && stationTenue(combatants, c, catalogue)?.id === station.id);
  const inertes = exposes.filter((c) => isOutOfAction(c, catalogue));
  const { attacker, weapon, damage, jet, location, margin } = hit;
  const { difficulty } = findTableEntry(tableOuverte(bandes), expl.indice ?? 1);
  pushBand(get, set, (index) => ({
    id: `${SOUFFLE}-${index}`, kind: SOUFFLE, icon: 'journal/critique', label: t('step.souffleDeCoque'), difficulty,
    porteurs: exposes.filter((c) => !inertes.includes(c)).map((actor) => ({ actor, ligne: { test, whenHolds: conditionsTenues(get()), combat: { kind: 'test' } } })),
    stake: combatStakeRef('souffle-a-bord', undefined, catalogue),
    meta: { differeLaSuite: true, souffleDeCoque: { attaquantId: attacker.id, weapon, damage, jet, location, qualite: expl.id, ...(margin === undefined ? {} : { margin }) } },
  }));
  return inertes.flatMap((c) => hitSecondary(get, set, hit, c, damage, parLaQualite(expl.id)));
}

/**
 * Résout TOUS les effets d'aire d'une touche (Tir de zone ET Explosion cumulables), mutant les cibles et
 * renvoyant les entrées de journal. `targetsFor(qualite)` = STRATÉGIE de cibles secondaires (terrestre/naval).
 * NE re-jette AUCUN jet de toucher (RAW : un nuage de projectiles / un souffle ne re-teste pas).
 */
export function resolveWeaponArea(
  get: Get, set: SetFn, hit: AreaHit, targetsFor: (qualite: ResolvedQuality) => AreaTargets,
): { lines: EntreeDuJournal[] } {
  const lines: EntreeDuJournal[] = [];
  const { primaryTarget: target, weapon } = hit;
  const { catalogue: cat, campaignNarratif, scene } = get();
  const quals = resolveQualities(weapon, cat);

  // ── Tir de zone (Aux Armes p.89 / MDG 12) ──────────────────────────────────────────────────────────
  const tz = quals.find((r) => r.caps?.areaFire);
  if (tz) {
    const indice = tz.indice ?? 1;
    const rangeM = porteeDeTir(objetDuNarratif(campaignNarratif, cat), hit.attacker, weapon, cat); // Portée résolue (BF) + modificateur de munition
    const band = rangeM != null ? rangeBandId(hit.distanceTiles, rangeM, sceneMetresPerTile(scene), hit.attacker, target, cat, reglesIgnorees(hit.attacker, weapon, cat)) : 'bout-portant';
    // Bout portant : la cible seule. AA 08 l.91 ; MDG 12 l.470
    if (band !== 'bout-portant' || !target) {
      // Les Indice plus proches VISIBLES du tireur ; sur une cible, l'arme porte déjà sa bande (`armeALaBandeDuTir`). AA 08 l.93-95 ; MDG 12 l.471-472
      const dmg = band === 'extreme' && !target ? hit.damage - indice : hit.damage;
      const depuis = hit.attacker.pos && pointDeVueDe(hit.attacker, hit.attacker.pos);
      const voit = scene && depuis ? makeLosMemo(scene, voileDuLieu(get(), hit.attacker), cat).clear : undefined;
      const visibles = targetsFor(tz)(hit, cat).filter((c) => !voit || !scene || !depuis || cibleDegagee(scene, depuis, c, voit, cat));
      for (const sec of visibles.slice(0, indice))
        lines.push(...hitSecondary(get, set, hit, sec, dmg, parLaQualite(tz.id)));
    }
  }

  // ── Explosion : toutes les cibles candidates, sans plafond d'Indice. LDB 62 l.254 ; CRB 086 l.212 ──
  const expl = quals.find((r) => r.caps?.explosion);
  const souffle = target && tableDeLaCoque(target, cat)?.souffle;
  if (expl && souffle && !hit.attaque) lines.push(...souffler(get, set, hit, target, expl, souffle));
  else if (expl) {
    const aire = targetsFor(expl)(hit, cat).slice(0, hit.ciblesPayees);
    if (hit.attaque && enJet(weapon, cat)) {
      lines.push(...prendreDansLeJet(get, set, hit, [...aire, ...(scene ? surLeTrajet(scene, get().battle?.combatants ?? [], hit, aire, cat) : [])], hit.attaque, expl.id));
      return { lines };
    }
    for (const victim of aire)
      lines.push(...hitSecondary(get, set, hit, victim, hit.damage, parLaQualite(expl.id)));
  }
  lines.push(...traverserLaFile(get, set, hit, expl ? targetsFor(expl)(hit, cat) : []));

  return { lines };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Chaque rangée qui n'esquive pas prend les Dégâts du jet à la marge de son opposition. EW 19 l.66 */
    esquiveDuJet: (get, set, step) => {
      const touche = garanti(step.meta?.esquiveDuJet, step.id, 'touche du jet');
      const { aT } = garanti(step.meta?.opposed, step.id, 'jet d’attaque figé');
      const attacker = inBattleId(get().battle, touche.attaquantId);
      if (!attacker) return;
      const cat = get().catalogue;
      const journal: EntreeDuJournal[] = [];
      for (const rangee of step.participants ?? []) {
        const cible = inBattleId(get().battle, rangee.id);
        if (!cible || !estJete(rangee.result) || rangee.result.success) continue;
        const { netSL } = resoudreOppositionDeCascade(hydrateTR({ ...rangee.result, base: rangee.base }, cat), { aT }, rangee.base);
        journal.push(...hitSecondary(get, set, { attacker, weapon: touche.arme, location: touche.location, jet: touche.jet, ...(touche.margin != null ? { margin: touche.margin } : {}) },
          cible, degatsAuDR(attacker, touche.arme, aT.roll, netSL, cat), parLaQualite(touche.qualite)));
      }
      set(touchActors(get()));
      return { applique: journal };
    },
    /** EER 014 l.85 */
    [SOUFFLE]: (get, set, step) => {
      const { attaquantId, damage, qualite, ...touche } = garanti(step.meta?.souffleDeCoque, step.id, 'touche du souffle');
      const attacker = actorIn(get(), attaquantId);
      if (!attacker) return { applique: [entreeDeConsequencePerdue({ libelle: t('step.souffleDeCoque') }, 'cible')] };
      const applique = (step.participants ?? []).flatMap(({ id, result }) => {
        const victim = result?.success ? undefined : actorIn(get(), id);
        return victim && !victim.dead ? hitSecondary(get, set, { ...touche, attacker }, victim, damage, parLaQualite(qualite)) : [];
      });
      set(touchActors(get()));
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
