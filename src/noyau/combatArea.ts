/**
 * RÉSOLVEUR D'AIRE des munitions/armes à effet de zone — SOURCE UNIQUE, appelée par la couture du coup
 * (`combat/toucheDuCoup.applyAttackResult`), bordée comprise, et par le pilonnage indirect. Module FEUILLE
 * n'importe RIEN de combat/toucheDuCoup.
 *
 * Lit GÉNÉRIQUEMENT les capacités d'arme (`resolveQualities` → `caps`) — aucun id d'arme ni chemin naval bespoke :
 *  - Tir de zone (`areaFire`), par bande de portée : AA 49 l.13-19 ; MDG 58 l.31-37 ;
 *  - Explosion (`explosion`), les Dégâts de la touche primaire et les États de l'arme par le chemin générique
 *    `onHit` : LDB 62 l.252 ; CRB 086 l.212.
 *
 * SOURCE DES CIBLES SECONDAIRES — DEUX branches dans `areaTargets`, dispatchées sur la NATURE de la cible primaire :
 *  - cible qui n'est pas un navire : le disque de l'aire (`blastRadiusTiles`) autour du centre, à l'échelle de la scène.
 *    EDOC 047 l.23 ;
 *  - cible = navire (`estNavire`) : de son ÉQUIPAGE EXPOSÉ (`occupantsExposes`), un membre par point d'Indice, comme les Éclats
 *    d'un Critique de coque : à l'échelle Mer (10 m/case), le disque n'attraperait personne. MDG 68 l.20 ; MDG 58 l.31-37 (maison).
 *
 * La coque dont la table dit le souffle (`tables-de-coque.json › souffle`) y expose une station, qui Teste pour l'éviter :
 * une bande à la porte transporte la touche. EER 014 l.85-93
 *
 * APPLIQUE chaque touche secondaire par la porte des Blessures (`crochetsDeBlessure`) et renvoie les lignes de journal.
 */
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { JeuAvecCatalogue } from './combat/arme';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, EffectSource, ItemInstance, Weapon, HitLocation } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { estNavire, isVehicle } from '../engine/coque';
import { degatsAuDR, enJet, coupSansJet } from '../engine/toucheResolue';
import { rangeBandId } from '../engine/modificateursDAttaque';
import { woundsFromHit } from '../engine/combat';
import { immuniteAuCoup } from '../engine/immunites';
import {
  estJete,
  hydrateTR,
  type TestResult,
} from '../engine/tests';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { carreDeLaDistanceAuSegment } from '../geometry/contour';
import { debordDuCorps, rayonDuCorps } from './monde/footprint';
import { memeNiveau } from './monde/espaceDeLaScene';
import { reactionDe } from './combatManeuvers';
import { resoudreOppositionDeCascade } from './jetDeLEtape';
import { conditionsTenues } from './soldeDuJet';
import { touchActors } from './combatOrParty';
import { actorIn, inBattleId } from './monde/combatants';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { pushBand } from './rollSeam';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import { paIgnoresParLaTouche, type JetPourToucher } from '../engine/items/armure';
import { porteeDeTir } from '../engine/items/munitions';
import { resolveQualities, sourceDeSaQualite, type ResolvedQuality } from '../engine/qualities/dispatch';
import { porteeEnCases, rayonDuDisque } from '../engine/grid';
import type { Scene } from './monde/scene';
import { cibleDegagee, makeLosMemo, pointDeVueDe } from './monde/lineOfSight';
import { type IssueDeTest } from '../engine/issueDeTest';
import { isOutOfAction } from '../engine/poseDesEtats';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { tableDeLaCoque } from '../engine/shipBuild';
import { findTableEntry, tableOuverte } from '../engine/tables';
import { entreeDeConsequencePerdue, type EntreeDuJournal } from '../engine/journal';
import { exposedCrew, occupantsExposes } from '../engine/shipCritical';
import { combatantsWithinRadius } from './monde/combatGeometry';
import { stationTenue } from './monde/shipPostes';
import type { LaissezPasser } from '../engine/actesReconnus';
import { voileDuLieu } from './meteoDuLieu';
import { jouerLAgression } from './declenchement';
import { discTiles } from './monde/zones';
import { detruireLesHordes } from './combat/vortex';
import type { Pt } from './monde/path';
import { bordQuiSepare } from './monde/shipPostes';

const SOUFFLE = 'souffleDeCoque';
/** La règle optionnelle du boulet qui traverse. EW 19 l.58 */
const TRAVERSEE = 'boulet-traverse-une-file';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [SOUFFLE, 'esquiveDuJet'] as const;

/** Un tir à juger ou à résoudre en aire — commun au tir individuel, à la bordée ET au pilonnage
 *  INDIRECT (« viser une case », AA 78 l.35/37 : mortier/catapulte à arc élevé visent un POINT au sol). */
export interface TirEnAire {
  attacker: Combatant;
  /** Cible primaire — celle qui a encaissé la touche directe (tir individuel/bordée), EXCLUE de l'aire.
   *  ABSENTE pour le tir INDIRECT visant une CASE : le centre n'est pas forcément un combattant, l'Explosion
   *  frappe alors tout le rayon (aucune primaire à exclure). */
  primaryTarget?: Combatant;
  /** Arme EFFECTIVE (munition + sous-effectif déjà bakés) — porteuse des Atouts d'aire et des effets `onHit`. */
  weapon: Weapon;
  /** L'emplacement de coque visé, ou touché (`AttackResult.emplacement`) ; absent, il reste à tirer. EER 014 l.49 */
  emplacement?: string;
  /** Distance attaquant→cible en CASES (pour la bande de portée). */
  distanceTiles: number;
  /** Point d'impact CHOISI (pilonnage indirect) : l'aire se centre ICI. Absent → centre = `primaryTarget.pos`
   *  (tir direct/bordée — STRICTEMENT inchangé). Présent : l'Explosion frappe tout le rayon autour de la case. */
  center?: Pt;
  /** Cibles de l'Explosion que le tireur a payées d'une munition chacune ; absent, l'Atout ne se paie pas. ADE I 41 l.80 */
  ciblesPayees?: number;
  /** La munition tirée. EW 19 l.58 */
  munition?: ItemInstance;
}

/** Sa touche. */
export interface AreaHit extends TirEnAire {
  /** Ce qui a admis le tir. LDB 40 l.25-31 */
  passe: LaissezPasser;
  /** Dégâts BRUTS du tir (`qualityDamageStep` compris) déjà subis par la cible primaire. */
  damage: number;
  /** Le jet pour toucher, commun à toutes les cibles de l'aire. LDB 62 l.252 ; AA 49 l.17 ; MDG 58 l.36 */
  jet: JetPourToucher;
  /** Localisation de la touche primaire (re-jouée sur les cibles secondaires faute de jet par cible). */
  location: HitLocation;
  /** L'issue du jet de tir, lue par les effets `onHit` des cibles de zone (`ctx.issue`). ADE II 29 l.134 */
  issue: IssueDeTest;
  /** Le Test d'attaque, auquel chaque cible d'un jet oppose une fois son Esquive, et les ids auxquels il s'est déjà comparé.
   *  EW 19 l.66 */
  attaque?: { test: TestResult; compares: ReadonlySet<string> };
}

/**
 * SOURCE des cibles secondaires d'une aire — STRATÉGIE injectée (terrestre vs naval) : renvoie, des plus
 * « proches »/prioritaires aux moins, les cibles candidates EXCLUANT la primaire. `aireDuTirDeZone`
 * applique ensuite le plafond d'Indice (Tir de zone) ou prend toute la liste (Explosion).
 */
export type AreaTargets = (hit: Pick<TirEnAire, 'primaryTarget' | 'center'>, cat: Catalogue) => Combatant[];

/** Rayon (dans l'unité du plan) de l'aire d'une qualité d'aire à l'échelle de la scène, converti comme le disque d'une ZdE
 *  (`formeDeLaZdE`) : l'Indice chiffre le rayon, ou le diamètre que l'Explosion déclare ; le Tir de zone chiffre un rayon.
 *  PUR. LDB 62 l.252 ; CRB 086 l.212 ; AA 49 l.17 ; LDB 47 l.28 */
export function blastRadiusTiles(qualite: ResolvedQuality, echelle: Echelle): number {
  return rayonDuDisque(qualite.caps?.explosion ?? 'radius', qualite.indice ?? 1, echelle);
}

/**
 * SOURCE des cibles secondaires — DEUX branches RAW (cf. en-tête) dispatchées sur la cible primaire :
 *  - autre qu'un navire → les combattants vivants, de tout camp, dans le rayon de l'aire de `qualite` (`blastRadiusTiles`), qu'aucun bord fermé ne sépare de la primaire (`bordQuiSepare`), un véhicule touché l'étant du dehors, du plus proche au plus loin ;
 *  - navire (`estNavire`) → son ÉQUIPAGE EXPOSÉ (`crewOf` → `occupantsExposes`) ; le rayon métrique ne
 *    s'applique pas (10 m/case → < 1 case). Le plafond d'Indice est appliqué par `aireDuTirDeZone` et `aireDeLExplosion`.
 * `crewOf` résout les `crewIds` d'un navire en combattants (le caller le fournit ; combat/ renvoie [] : pas d'équipage en person-scale).
 */
export function areaTargets(scene: Scene | null, combatants: Combatant[], echelle: Echelle, crewOf: (ship: Combatant) => Combatant[] = () => []): (qualite: ResolvedQuality) => AreaTargets {
  return (qualite) => (hit, cat) => {
    if (hit.primaryTarget && estNavire(hit.primaryTarget)) return occupantsExposes(crewOf(hit.primaryTarget), cat); // MDG 68 l.20
    // Centre : le point d'impact CHOISI (pilonnage indirect) sinon la position de la primaire (tir direct/bordée).
    const center = hit.center ?? hit.primaryTarget?.pos;
    if (!center) return [];
    // La primaire (si présente) est exclue ; viser une CASE n'a pas de primaire → l'Explosion frappe tout le rayon. LDB 62 l.252 ; CRB 086 l.212 ; AA 49 l.17
    const deDans = hit.primaryTarget && !isVehicle(hit.primaryTarget) ? hit.primaryTarget : undefined;
    return combatantsWithinRadius(scene, center, hit.center ? 0 : hit.primaryTarget?.altitude, blastRadiusTiles(qualite, echelle), combatants,
      (c) => c.id !== hit.primaryTarget?.id && !isOutOfAction(c, cat) && !bordQuiSepare(combatants, deDans, c, cat));
  };
}

/** Le souffle que dit la table d'une coque (`tables-de-coque.json`). EER 014 l.85-93 */
type Souffle = NonNullable<NonNullable<ReturnType<typeof tableDeLaCoque>>['souffle']>;

/** Ce qu'une cible secondaire prend de la touche. */
type ToucheTransmise = Pick<AreaHit, 'attacker' | 'weapon' | 'jet' | 'location' | 'issue'>;

/** La touche que transporte l'étape `souffleDeCoque`, l'attaquant par son id, et la qualité au nom de laquelle elle blesse.
 *  EER 014 l.85 */
export type SouffleDeCoque = Omit<ToucheTransmise, 'attacker'> & Pick<AreaHit, 'damage'> & { attaquantId: string; qualite: string };

/** Les combattants que le tir de `hit` traverse de `depuis` à `vers`, `aire` déjà prise. EW 19 l.58, l.66 */
function surLeTrajet(scene: Scene, combattants: readonly Combatant[], hit: TirEnAire, aire: readonly Combatant[], cat: Catalogue,
  { depuis = hit.attacker.pos, vers = hit.center ?? hit.primaryTarget?.pos }: { depuis?: Pt; vers?: Pt } = {}): Combatant[] {
  if (!depuis || !vers) return [];
  const mpt = sceneMetresPerTile(scene);
  const demiCase = scene.deplacement === 'libre' ? porteeEnCases(rayonDuCorps({}, mpt, cat), echelleDe(scene)) : 0.5;
  return combattants.filter((c) => c.pos && c.id !== hit.attacker.id && !aire.includes(c) && !isOutOfAction(c, cat)
    && memeNiveau(scene, vers, c.pos) && Math.sqrt(carreDeLaDistanceAuSegment(c.pos, depuis, vers)) - debordDuCorps(scene, c, cat) <= demiCase);
}

/** Le jet pris par `prises` : chacune à qui il ne s'est pas comparé y oppose son Esquive, en une bande (`esquiveDuJet`) ; contre qui ne peut esquiver, l'attaque est un Test simple. EW 19 l.66 ; LDB 16 l.135 */
function prendreDansLeJet(get: Get, set: SetFn, hit: AreaHit, prises: readonly Combatant[], { test: attaque, compares }: NonNullable<AreaHit['attaque']>, qualite: string): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { attacker, weapon } = hit;
  const adverse = { aT: attaque, attackerName: nomDe(attacker), attackerLabel: dataLabel(weapon.label) };
  const reactions = prises.filter(({ id }) => !compares.has(id)).map((cible) => ({ cible, reaction: reactionDe(cible, 'esquive', cat, get().battle?.combatants ?? []) }));
  const porteurs = reactions.flatMap(({ cible, reaction }) => (reaction ? [{ actor: cible, test: reaction.teste }] : []));
  if (porteurs.length) {
    const whenHolds = conditionsTenues(get());
    pushBand(get, set, (index) => ({
      id: `esquiveDuJet-${attacker.id}-${index}`, kind: 'esquiveDuJet', label: adverse.attackerLabel,
      stake: combatStakeRef('esquive-du-jet', {}, cat), difficulty: 'intermediaire',
      porteurs: porteurs.map(({ actor, test }) => ({ actor, ligne: { test, whenHolds, combat: { kind: 'test' } } })),
      meta: {
        opposed: { ...adverse, attackerId: attacker.id },
        esquiveDuJet: { attaquantId: attacker.id, arme: structuredClone(weapon), jet: hit.jet, location: hit.location, qualite, issue: hit.issue },
      },
    }));
  }
  return attaque.success
    ? reactions.flatMap(({ cible, reaction }) => (reaction ? [] : hitSecondary(get, set, hit, cible, degatsAuDR(attacker, weapon, attaque.roll, attaque.sl, cat), sourceDeSaQualite(weapon, qualite, cat))))
    : [];
}

/** Les Blessures que `damage` Dégâts de la touche ôtent à `victim`, au moins `minimum`. LDB 13 l.159 */
const blessuresDeLaTouche = ({ attacker, weapon, location, jet, issue }: ToucheTransmise, victim: Combatant, damage: number, minimum: 0 | 1, cat: Catalogue): number =>
  woundsFromHit(weapon, victim, location, damage, -paIgnoresParLaTouche(victim, location, weapon, jet, cat), minimum, attacker, cat, 0, issue.sl);

/** Ceux qu'atteindrait le boulet de `tir` derrière sa cible, dans l'axe du tir et à portée, du plus proche au plus loin. EW 19 l.58 */
function fileDuBoulet(get: Get<JeuAvecCatalogue>, { attacker, primaryTarget: cible, weapon, munition, ...tir }: TirEnAire): Combatant[] {
  const s = get();
  const { scene, battle, campaignNarratif } = s;
  const cat = catalogueDu(s);
  const depuis = attacker.pos, touche = cible?.pos;
  if (!regle(TRAVERSEE, cat) || !entreeDe('trappings', munition?.trappingId, cat)?.traverse || !scene || !battle || !depuis || !touche) return [];
  const portee = porteeDeTir(objetDuNarratif(campaignNarratif, cat), attacker, weapon, cat);
  const parcouru = Math.hypot(touche.x - depuis.x, touche.y - depuis.y);
  if (portee === null || !parcouru) return [];
  const bout = Math.max(1, porteeEnCases(portee, echelleDe(scene)) / parcouru);
  const vers = { ...touche, x: depuis.x + (touche.x - depuis.x) * bout, y: depuis.y + (touche.y - depuis.y) * bout };
  const voit = makeLosMemo(scene, voileDuLieu(s, attacker), cat).clear, oeil = pointDeVueDe(attacker, depuis);
  const distance = (c: Combatant) => Math.hypot(c.pos!.x - depuis.x, c.pos!.y - depuis.y);
  return surLeTrajet(scene, battle.combatants, { ...tir, attacker, primaryTarget: cible, weapon }, [], cat, { depuis: touche, vers })
    .filter((c) => distance(c) > parcouru && !bordQuiSepare(battle.combatants, undefined, c, cat) && cibleDegagee(scene, oeil, c, voit, cat))
    .sort((a, b) => distance(a) - distance(b));
}

/** Le boulet de `hit` traverse sa file (`fileDuBoulet`) : chacun prend les Dégâts que le précédent n'a pas encaissés, sauf ceux
 *  qu'a déjà pris `aire`, qui les encaissent aussi. EW 19 l.58 */
function traverserLaFile(get: Get, set: SetFn, hit: AreaHit, aire: readonly Combatant[]): EntreeDuJournal[] {
  const { primaryTarget: cible } = hit;
  const { catalogue: cat } = get();
  const file = fileDuBoulet(get, hit);
  if (!cible || !file.length) return [];
  const lines: EntreeDuJournal[] = [];
  let reste = blessuresDeLaTouche(hit, cible, hit.damage, 0, cat);
  for (const c of file) {
    if (reste <= 0) break;
    const suite = blessuresDeLaTouche(hit, c, reste, 0, cat);
    if (!aire.includes(c)) lines.push(...hitSecondary(get, set, hit, c, reste, { kind: 'regleOptionnelle', id: TRAVERSEE }), ...jouerLAgression(get, set, hit.passe, hit.attacker, c));
    reste = suite;
  }
  return lines;
}

/** Porte à une cible SECONDAIRE la touche de Dégâts `damage`, au nom de `entite` qui la prend, et les effets de
 *  touche de l'arme, dus à 0 Blessure compris (ADE II 29 l.134) ; rend leurs faits. LDB 62 l.252 ; AA 49 l.17 */
function hitSecondary(
  get: Get, set: SetFn, hit: ToucheTransmise, victim: Combatant, damage: number, entite: EffectSource,
): EntreeDuJournal[] {
  const { attacker, weapon, location, jet, issue } = hit;
  const cat = get().catalogue;
  const blessures = blessuresDeLaTouche(hit, victim, damage, 'aucun' in weapon.damage || estNavire(victim, cat) ? 0 : 1, cat); // LDB 13 l.159 ; LDB 62 l.76 ; MDG 68 l.41
  const lines: EntreeDuJournal[] = immuniteAuCoup(victim, weapon, cat) // LDB 85 l.174 ; CRB 115 l.142
    ? [coupSansJet(weapon, attacker, victim, location, damage, jet, cat).entree] : [];
  crochetsDeBlessure(get, set).onPerteHorsCoup(victim, {
    blessures, lieu: location, auteur: attacker.id, mitigation: null, source: { entite },
    touche: { arme: weapon, degats: damage, jet, onHit: { issue } },
  }, lines);
  return lines;
}

/** Ceux que le souffle d'une Explosion expose sur la coque visée par `tir`, à la station que dit sa table, et ce `souffle` ; aucun
 *  quand l'emplacement est connu et autre ; `undefined` d'une cible sans souffle, et d'un jet. EER 014 l.85-93 */
function exposesAuSouffle(s: JeuAvecCatalogue, tir: TirEnAire): { souffle: Souffle; exposes: Combatant[] } | undefined {
  const cat = catalogueDu(s);
  const { primaryTarget: coque, weapon, emplacement } = tir;
  const souffle = coque && tableDeLaCoque(coque, cat)?.souffle;
  if (!souffle || enJet(weapon, cat)) return undefined;
  if (emplacement !== undefined && emplacement !== souffle.localisation.id) return { souffle, exposes: [] };
  const combatants = s.battle?.combatants ?? [];
  return { souffle, exposes: exposedCrew(combatants).filter((c) => coque.crewIds?.includes(c.id) && stationTenue(combatants, c, cat)?.id === souffle.station.id) };
}

/** L'Explosion `qualite`, d'Indice `indice`, de `hit` à l'emplacement exposé d'une coque : une bande de Tests pour les `exposes`,
 *  la touche aussitôt pour qui n'est pas en état de Tester. EER 014 l.85-93 */
function souffler(
  get: Get, set: SetFn, hit: AreaHit, { id: qualite, indice, victimes: exposes }: Pick<NonNullable<ReturnType<typeof aireDeLExplosion>>, 'id' | 'indice' | 'victimes'>, { test, bandes }: Souffle,
): EntreeDuJournal[] {
  const { catalogue } = get();
  const inertes = exposes.filter((c) => isOutOfAction(c, catalogue));
  const { attacker, weapon, damage, jet, location, issue } = hit;
  const { difficulty } = findTableEntry(tableOuverte(bandes), indice);
  pushBand(get, set, (index) => ({
    id: `${SOUFFLE}-${index}`, kind: SOUFFLE, icon: 'journal/critique', label: t('step.souffleDeCoque'), difficulty,
    porteurs: exposes.filter((c) => !inertes.includes(c)).map((actor) => ({ actor, ligne: { test, whenHolds: conditionsTenues(get()), combat: { kind: 'test' } } })),
    stake: combatStakeRef('souffle-a-bord', undefined, catalogue),
    meta: { differeLaSuite: true, souffleDeCoque: { attaquantId: attacker.id, weapon, damage, jet, location, qualite, issue } },
  }));
  return inertes.flatMap((c) => hitSecondary(get, set, hit, c, damage, sourceDeSaQualite(weapon, qualite, catalogue)));
}

/** Le Tir de zone de l'arme du tir : son Indice, sa bande de portée, et ceux qu'il prend, la cible primaire à part : aucun à
 *  Bout portant d'une cible, sinon les Indice plus proches VISIBLES du tireur. AA 49 l.13-19 ; MDG 58 l.31-37 */
function aireDuTirDeZone(get: Get<JeuAvecCatalogue>, tir: TirEnAire, targetsFor: (qualite: ResolvedQuality) => AreaTargets): { id: string; indice: number; bande: ReturnType<typeof rangeBandId>; victimes: Combatant[] } | undefined {
  const s = get();
  const { campaignNarratif, scene } = s;
  const cat = catalogueDu(s);
  const { attacker, weapon } = tir;
  const tz = resolveQualities(weapon, cat).find((r) => r.caps?.areaFire);
  if (!tz) return undefined;
  const indice = tz.indice ?? 1;
  const rangeM = porteeDeTir(objetDuNarratif(campaignNarratif, cat), attacker, weapon, cat); // Portée résolue (BF) + modificateur de munition
  const bande = rangeM != null ? rangeBandId(tir.distanceTiles, rangeM, sceneMetresPerTile(scene), attacker, tir.primaryTarget, cat, reglesIgnorees(attacker, weapon, cat)) : 'bout-portant';
  if (bande === 'bout-portant' && tir.primaryTarget) return { id: tz.id, indice, bande, victimes: [] };
  const depuis = attacker.pos && pointDeVueDe(attacker, attacker.pos);
  const voit = scene && depuis ? makeLosMemo(scene, voileDuLieu(s, attacker), cat).clear : undefined;
  return { id: tz.id, indice, bande, victimes: targetsFor(tz)(tir, cat).filter((c) => !voit || !scene || !depuis || cibleDegagee(scene, depuis, c, voit, cat)).slice(0, indice) };
}

/** L'Explosion de l'arme du tir, ceux qu'elle prend, la cible primaire à part, ses cibles payées seules, et ceux que son jet
 *  traverse ; sur une coque à `souffle`, les seuls exposés (`exposesAuSouffle`). LDB 62 l.252 ; CRB 086 l.212 ; ADE I 41 l.80 ;
 *  EW 19 l.66 ; EER 014 l.85 */
function aireDeLExplosion(get: Get<JeuAvecCatalogue>, tir: TirEnAire, targetsFor: (qualite: ResolvedQuality) => AreaTargets): { id: string; indice: number; victimes: Combatant[]; trajet: Combatant[]; souffle?: Souffle } | undefined {
  const s = get();
  const cat = catalogueDu(s);
  const expl = resolveQualities(tir.weapon, cat).find((r) => r.caps?.explosion);
  if (!expl) return undefined;
  const indice = expl.indice ?? 1;
  const abord = exposesAuSouffle(s, tir);
  if (abord) return { id: expl.id, indice, victimes: abord.exposes, trajet: [], souffle: abord.souffle };
  const surUnNavire = !!tir.primaryTarget && estNavire(tir.primaryTarget, cat);
  const victimes = targetsFor(expl)(tir, cat).slice(0, surUnNavire ? indice : tir.ciblesPayees); // MDG 68 l.20 (maison)
  return { id: expl.id, indice, victimes, trajet: s.scene && enJet(tir.weapon, cat) ? surLeTrajet(s.scene, s.battle?.combatants ?? [], tir, victimes, cat) : [] };
}

/** Ceux que les effets d'aire du tir `tir` prendraient, la cible primaire à part, chacun une fois. */
export const victimesDeLAire = (get: Get<JeuAvecCatalogue>, tir: TirEnAire, targetsFor: (qualite: ResolvedQuality) => AreaTargets): Combatant[] =>
  [...new Set([...[aireDuTirDeZone(get, tir, targetsFor), aireDeLExplosion(get, tir, targetsFor)].flatMap((aire) => (aire ? [...aire.victimes, ...('trajet' in aire ? aire.trajet : [])] : [])), ...fileDuBoulet(get, tir)])];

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
  const { catalogue: cat, scene } = get();
  const centre = hit.center ?? target?.pos, aires = resolveQualities(weapon, cat).filter((r) => r.caps?.explosion || r.caps?.areaFire);
  if (centre && aires.length) lines.push(...detruireLesHordes(get, set, aires.flatMap((r) => discTiles(centre, blastRadiusTiles(r, echelleDe(scene)), centre.z, echelleDe(scene)))));
  const agresser = (victimes: readonly Combatant[]): EntreeDuJournal[] =>
    victimes.filter((v) => v.id !== hit.attacker.id).flatMap((v) => jouerLAgression(get, set, hit.passe, hit.attacker, v));

  // Sur une cible, l'arme porte déjà sa bande (`armeALaBandeDuTir`). AA 49 l.17-19 ; MDG 58 l.36-37
  const tz = aireDuTirDeZone(get, hit, targetsFor);
  if (tz) {
    const dmg = tz.bande === 'extreme' && !target ? hit.damage - tz.indice : hit.damage;
    for (const sec of tz.victimes) lines.push(...hitSecondary(get, set, hit, sec, dmg, sourceDeSaQualite(weapon, tz.id, cat)));
    lines.push(...agresser(tz.victimes));
  }

  const expl = aireDeLExplosion(get, hit, targetsFor);
  if (expl?.souffle) {
    if (hit.emplacement !== undefined) lines.push(...souffler(get, set, hit, expl, expl.souffle), ...agresser(expl.victimes));
  } else if (expl && hit.attaque && enJet(weapon, cat)) {
    const pris = [...expl.victimes, ...expl.trajet];
    lines.push(...prendreDansLeJet(get, set, hit, pris, hit.attaque, expl.id), ...agresser(pris));
  } else if (expl) {
    for (const victim of expl.victimes) lines.push(...hitSecondary(get, set, hit, victim, hit.damage, sourceDeSaQualite(weapon, expl.id, cat)));
    lines.push(...agresser(expl.victimes));
  }
  lines.push(...traverserLaFile(get, set, hit, expl?.victimes ?? []));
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
        journal.push(...hitSecondary(get, set, { attacker, weapon: touche.arme, location: touche.location, jet: touche.jet, issue: touche.issue },
          cible, degatsAuDR(attacker, touche.arme, aT.roll, netSL, cat), sourceDeSaQualite(touche.arme, touche.qualite, cat)));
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
        return victim && !victim.dead ? hitSecondary(get, set, { ...touche, attacker }, victim, damage, sourceDeSaQualite(touche.weapon, qualite, get().catalogue)) : [];
      });
      set(touchActors(get()));
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
