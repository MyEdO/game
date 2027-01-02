import { placeAPrendre, stationsAPrendre } from '../stationABord';
import { partsDuSort } from '../../engine/grimoire';
import type { StationAPrendre } from '../stationABord';
import { traitsPortes } from '../../engine/talentsPossedes';
import type { BattleState } from '../etatDeBataille';
import { tourEnCoursDe } from '../etatDeBataille';
import type { Get } from '../flowTypes';
import { offresDeLActif } from '../verbesDeLaBarre';
import { refusDeFocalisation } from '../refusDeFocalisation';
import { attaqueVoulue } from '../gestesDeLIA';
import type { Combatant, ShipPoste, LigneDeSource } from '../../engine/types';
import { sommeDesModificateursDR } from '../../engine/types';
import { cibleImposee, refusActionIndisponible, refusDeMagieDuTour, doitFuir, refusDeLaMontureEmportee } from '../refusDuTour';
import { adversaireDeReference, departLibre, voieDeDepartLibre, peutFuir, peutSacrifierLAvantage, refusDEsquiveDeDesengagement } from './desengagement';
import { adversairesEngages } from './surnombre';
import { maneuverEffects } from '../declenchement';
import { portDe } from '../../engine/actesReconnus';
import { agressionDe, enfreint } from '../infraction';
import { attackModesFor } from '../../engine/combatFeatures/dispatch';
import { toucheParLIncantation, formeDeLaZdE, porteeDeLaVisee, focalisationAboutie, niSansFocalisation, focalisationTestee } from '../../engine/magic';
import { lignesDeResistance, isDispellableSpell, castLandProbability } from '../../engine/testDeMagie';
import { testDuLancement } from '../../engine/canauxDeMagie';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { spellOps, flowPorteUneOp } from '../../engine/flowCore';
import { combatConditionCtx } from './flowEval';
import { faitsDuLieu } from '../faitsDuLieu';
import { prieresTenues } from '../effets/soins';
import { opsDeLUsage } from '../verdictDeConsommation';
import { effetsDeLaLecture, parcheminsSus } from '../../engine/lecture';
import { SANS_TEST, sortsAussiSansTest, sortsDisponibles, sortSansTest } from '../../engine/sortsDuPnj';
import { cibleDuTest } from '../../engine/tests';
import type { JetDeTest } from '../../engine/tests';
import type { TestDesigne } from '../../engine/skills';
import { isStructure } from '../../engine/structures';
import { inBattleId } from '../monde/combatants';
import { butDeLIA } from '../objectifDeBataille';
import { filtreDeCiblesDuSort } from '../reglagesDIncantation';
import { garanti } from '../../lib/garanti';
import { roundsDeFocalisationAttendus } from '../progresEtendu';
import { campOf, effectivelyHostile, seCombattent } from '../../engine/relations';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { etatDeLaJauge, jaugeDuCatalogue } from '../../engine/jauges';
import { mouvementDeVol } from '../../engine/encumbrance';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { attaqueDeCle, selfManeuversOf } from '../../engine/creatureAttacks';
import { portesMagiquesPour, zonesEnJeu, type PoseDeZone } from '../monde/zones';
import { placeDArrivee } from '../combatPlacement';
import { surFichesFigees } from '../../engine/fichesFigees';
import { effectiveWeapon } from '../../engine/weaponDamage';
import { lancerDe, isSpellActive } from '../../engine/dispel';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import { echelleDe } from '../../geometry/grid';
import { horsDuTirEnSelle, peutTournerSaMonture, mountOf, echelleDeMarche, movementRemaining, refusDuMouvement, moveDeFuiteDe } from '../mount';
import { makeLosMemo } from '../monde/lineOfSight';
import {
  stationTenue,
  vehiculeDeBord,
  servablePostes,
  equipeComplete,
  crewPosteOf,
  bordQuiSepare, quiConduit,
  motifDeSeparation,
  isPosteManned,
} from '../monde/shipPostes';
import { isVehicle, seDeplace } from '../../engine/coque';
import { machineEnMarche, machineSansEmploi } from '../siegePush';
import { preparerPoussee } from '../pousseeDeCombat';
import { ciblesDePulsion } from '../../engine/psychology';
import { voileDuLieu } from '../meteoDuLieu';
import { magieDuLieu } from '../magieDuLieu';
import { tileKey, traverseeDuSaut } from '../monde/path';
import type { Pt } from '../monde/path';
import { decisionNotee } from '../monde/ai';
import { nouveauMemoDeLaDecision } from '../monde/ai/contrat';
import type { EnemyTurnInput, CastableSpell } from '../monde/ai/contrat';
import { expectedDamage, harmOfOps, bestAttackEV } from '../monde/aiSpellValue';
import { chanceDuTest, drsMedians } from '../monde/chanceDuTest';
import { spellIsOffensive, sortDansSaZone, spellAffinity } from '../../engine/polariteDesOps';
import { mouvementDeSaut } from '../../engine/movement';
import { ancreDeLaZdE } from '../../engine/spellRange';
import { sautsDeLaScene } from '../monde/jumpMove';
import { moveEnv } from '../monde/combatGeometry';
import { combatAdvanceBlocked } from '../combatGate';
import { perceivedTiles } from '../visionState';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { gestesAuGreDe } from '../visee';
import { aiDriven } from '../netOwnership';
import { gratuiteDeLaPrise, OFFRE_D_EMPOIGNADE_PAR_TENTACULE, availableAttacks, attaqueImmediate, refusDeLaPiece, enginMene } from '../effetsDeManoeuvre';
import { ciblesDeManoeuvre, refusDeCibleDeManoeuvre, valeurDeLaZone } from '../combatManeuvers';
import { tempsSuspendu } from '../../engine/suspension';
import { modulationDuJet } from '../soldeDuJet';
import { activeCombatant, assiege, resolveSpell, refusDeLArmeSansCible, paireDeLaDoubleFrappe, firedWeapon, weaponContextOf, banRangedActive } from './arme';
import { empoignerParLeGeste, jouerLeGesteVoulu, jouerSousLePiloteIA, jouerLOffre, frappePiloteeEnAttente, offreDuGeste } from './tourPilote';
import { poserLaFileDesGratuites, cibleDeLaGratuite, conduiteAuChoixDuJoueur } from './gratuites';
import type { ManeuverDef } from './arme';
import {
  casesDuMouvement,
  sortSansVoirSaCible,
  sautVersLaCase,
  resteAussiLoinDe,
  fearedSourcesTowards,
  cheminDuDeplacement,
  estPrudent,
  refusDuPrudent,
} from './deplacement';
import { contreLanceurPrevu, passeLeContreSortDe } from './dissipation';
import {
  refusDIncanter,
  autrePart,
  sortAuSupport,
  jetNaturelDIncantation,
  soutienDeLaFocalisation,
  SANS_PALIER,
  porteePropreDuSort,
  refusDeLaCibleNommee,
  refusSelonLaCible,
  zonesDuLancer,
} from './incantation';
import { runesAPortee, refusDuSupport } from './supportDuSort';
import { voisinsDeLaZone } from './apresLeLancer';
import { meilleureZone } from './poseDuSort';
import { counterspellCandidates } from './contreSort';
import { jetNaturelDeFocalisation } from './etapes';
import { opDeChaine, centreDirectDeLaZone, prochainRebond, mesuresDuRebond } from './lancer';
import { arriveeEsperee, estDisparu } from './crochets';
import { corpsDuSort } from '../summonFlow';
import { valeurDuSouffleDuSort } from './contexteDuSort';
import { atteintsDuCoup } from './critique';
import { attackEnv, firedAttackBlock } from './environnement';
import type { ContexteDeLaFrappe } from '../monde/ai/frappe';
import { getTestPolicy } from '../../engine/testPolicy';

/** L'IA enchaîne ses attaques gratuites de créature après l'attaque principale (chacune 1 Avantage,
 *  OPPOSÉE). File initialisée au 1er appel (Morsure/Attaque caudale des traits, PUIS Piétinement de
 *  Taille — les Indices d'abord), puis poursuivie après chaque modale de défense résolue. Retourne
 *  true si une modale s'est ouverte (tour SUSPENDU). */
export function aiCreatureFreeAttacks(get: Get, enemy: Combatant): boolean {
  if (!aiDriven(get(), enemy) || isOutOfAction(enemy, get().catalogue)) { enemy.pendingFreeAttacks = undefined; return false; }
  const battle = get().battle;
  if (!battle || battle.over) { enemy.pendingFreeAttacks = undefined; return false; }
  if (activeCombatant(battle)?.id !== enemy.id) return false; // LDB 13 l.14 ; LDB 85 l.43
  let moi = enemy;
  if (enemy.pendingFreeAttacks === undefined) {
    // L'Empoignade que tient un Tentacule se résout par sa gratuite, au geste du joueur (`empoignerParLeGeste`). LDB 85 l.405
    for (const fid of [...(enemy.grapplingWith ?? [])]) {
      const b = get().battle!;
      const foe = inBattleId(b, fid);
      if (!foe || isOutOfAction(foe, get().catalogue) || !gratuiteDeLaPrise(get().scene, b, moi, foe, get().catalogue)) continue;
      empoignerParLeGeste(get, moi, foe, OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
      moi = inBattleId(get().battle!, enemy.id) ?? moi; // le geste a pu réécrire l'acteur (`ecrireActeur`)
      if (combatAdvanceBlocked(get())) { poserLaFileDesGratuites(get, moi); return true; }
      if (get().battle?.over) break;
    }
    poserLaFileDesGratuites(get, moi);
  }
  for (;;) {
    const b2 = get().battle; if (!b2 || b2.over) break;
    // Son tour a fini sous la gratuite précédente (mis hors de combat par la défense, #5992) : `advanceTurn` a levé sa file.
    if (activeCombatant(b2)?.id !== moi.id) return true;
    // L'unité se joue par le GESTE du joueur sur son offre (`availableAttacks` : prix, plafond, Avantage minimal) ;
    // sans offre ni cible, ou de zone quand elle ne vaut pas son prix (`attaqueVoulue`), elle est sautée. LDB 85 l.387 ; LDB 85 l.314
    const maneuverId = moi.pendingFreeAttacks?.shift();
    if (!maneuverId) break;
    const offre = availableAttacks(get().scene, moi, b2, get().catalogue).find((o) => o.def?.id === maneuverId && !o.refus);
    if (!offre) continue;
    if (offre.def?.ciblage === 'zone' || attaqueImmediate(offre)) {
      const input = buildAiInput(moi, get);
      const geste = attaqueVoulue({ get, moi, input, decision: decisionNotee(input) }, offre.id);
      if (!geste) continue;
      jouerLeGesteVoulu(get, moi, geste);
    } else {
      const cible = cibleDeLaGratuite(get, b2, voileDuLieu(get(), moi), get().possessions, moi, offre);
      if (!cible?.pos) continue;
      jouerSousLePiloteIA(get, moi, () => jouerLOffre(get, offre, cible), cible.id);
    }
    // Une fenêtre ouverte (défense, cascade de manœuvre) : la reprise rappelle la file à sa fermeture.
    if (!get().battle!.over && (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, moi.id))) return true;
  }
  moi.pendingFreeAttacks = []; // file épuisée : posée pour ce tour, elle ne se repose qu'au suivant (`advanceTurn`)
  return false;
}

/**
 * Construit l'entrée de l'IA pour `enemy` : la LISTE complète de ses sorts, connus ou lus sur ses objets, RÉSOLUS + enrichis
 * (`CastableSpell[]` — portée/forme/fiabilité d'incantation/Focalisation/Unicité), plus le contexte
 * tactique partagé (escouade/orientation/perception/mouvement/blocage/fumée/vol). MUTUALISÉ par
 * `runEnemyAI`, le frais d'`aiApproachPlan` et les replans de budget (qui surchargent juste `movement`).
 * Couche IMPURE : a les DONNÉES de sort + le `battle`. Le `movement` n'inclut PAS le cas « vient
 * d'enfourcher » (Mouvement consommé) — l'appelant le force à 0 le cas échéant.
 */
export function ciblesDeStructureIA(battle: BattleState, acteur: Combatant, cat: Catalogue): Combatant[] {
  return assiege(battle, acteur) ? battle.combatants.filter((cible) => isStructure(cible) && !isOutOfAction(cible, cat) && !!cible.pos) : [];
}

/** `c`, à bord d'un véhicule sans ponts où ni pièce ni station ne l'occupe, ou à pied, libre de tout adversaire, contre un
 *  véhicule en marche de son camp, y prend par le geste du joueur une place vide qui sert : une pièce que l'équipe et la
 *  réserve permettent de tirer (`refusDeLaPiece`), sinon une station qui donne un geste, sinon il aborde l'engin qu'il combat
 *  (`abordageVoulu`). Il ne saute que s'il a au moins une chance sur deux (`maison`). EW 16 l.29-31 ; EDOC 047 l.19-21 */
export function prendreUnePlaceUtile(get: Get, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  const coque = battle && vehiculeDeBord(battle.combatants, c, cat);
  if (!battle || battle.movementUsed > 0 || c.mannedPoste || (!coque && adversairesEngages({ active: c, battle }, cat).some((x) => !isVehicle(x))) || stationTenue(battle.combatants, c, cat)?.passive?.length) return;
  const libre = (vehicule: Combatant, station: StationAPrendre['station'] | undefined, piece?: ShipPoste): boolean => {
    const place = station && (coque ? vehicule === coque : seDeplace(vehicule)) && placeAPrendre(get(), battle, scene, c, { vehicule, station }, cat, piece);
    if (!place || 'refus' in place || place.avec) return false;
    return !place.saut || chanceDuTest(place.saut.test, c, c, place.saut.test.difficulty, cat) >= 0.5;
  };
  const piece = servablePostes(scene, c, battle.combatants, cat).find(({ hull, poste }) => !equipeComplete(poste, battle.combatants, cat)
    && !refusDeLaPiece(battle.combatants, poste.item.uid, cat) && !enfreint(c, [portDe([poste.item])], get().gameTime, cat) && libre(hull, entreeDe('stations', poste.station?.id, cat), poste));
  if (piece) {
    jouerSousLePiloteIA(get, c, (a) => a.servirLePoste(piece.poste.item.uid));
    return;
  }
  const offertes = stationsAPrendre(battle, scene, c, cat);
  const vide = offertes.find(({ vehicule, station }) => station.passive?.length && libre(vehicule, station)
    && !battle.combatants.some((x) => vehicule.crewIds?.includes(x.id) && x.station === station.id && !isOutOfAction(x, cat)));
  const prise = vide ?? offertes.find(({ vehicule, station }) => {
    const place = effectivelyHostile(vehicule, c) && abordageVoulu(battle, c, vehicule, station.id, cat) && placeAPrendre(get(), battle, scene, c, { vehicule, station }, cat);
    return place && !('refus' in place) && (!place.saut || chanceDuTest(place.saut.test, c, c, place.saut.test.difficulty, cat) >= 0.5);
  });
  if (prise) jouerSousLePiloteIA(get, c, (a) => a.prendreLaStation(prise.vehicule.id, prise.station.id));
}

/** `c` gagne-t-il à monter en `station` sur `vehicule` ? Sa meilleure arme de mêlée y attend de l'engin ou de ses gens, trappe ouverte comprise,
 *  plus que sa meilleure arme n'attend de ceux qu'elle atteint à pied, ou autant de l'engin que son conducteur ne défendra plus (`quiConduit`).
 *  EW 19 l.13, l.116 */
function abordageVoulu({ combatants }: BattleState, c: Combatant, vehicule: Combatant, station: string, cat: Catalogue): boolean {
  const monte = { ...c, station }, abordes = combatants.map((x) => (x === c ? monte : x === vehicule ? { ...x, crewIds: [...(x.crewIds ?? []), c.id] } : x));
  const vises = (corps: readonly Combatant[], de: Combatant) => corps.filter((x) => (x.id === vehicule.id || vehicule.crewIds?.includes(x.id)) && effectivelyHostile(x, c) && !isOutOfAction(x, cat) && !bordQuiSepare(corps, de, x, cat));
  const espere = Math.max(0, ...vises(abordes, monte).flatMap((x) => c.weapons.filter((w) => w.type === 'melee').map((w) => expectedDamage(monte, x, w, { kind: 'melee' }, cat) || 0)));
  const defendu = !!quiConduit(combatants, vehicule, cat);
  return espere > 0 && vises(combatants, c).every((x) => { const aPied = bestAttackEV(c, x, cat); return espere > aPied || (defendu && x === vehicule && espere === aPied); });
}

/** Le prix que les pièces prêtes et servies de `coque` prendront à sa réserve `jauge` en tirant ce Round. EW 16 l.17-31 */
export const prixDesPiecesPretes = ({ combatants }: BattleState, coque: Combatant, jauge: string, cat: Catalogue): number =>
  (coque.postes ?? []).filter((p) => p.cout?.en.id === jauge && p.loaded !== false && isPosteManned(p, combatants, cat) && !refusDeLaPiece(combatants, p.item.uid, cat))
    .reduce((n, p) => n + p.cout!.points, 0);

/** Le geste `def` de `c` laisse-t-il à la réserve de son véhicule de quoi tirer ses pièces prêtes et servies ? EW 16 l.17-31 */
function laisseDeQuoiTirer(battle: BattleState, c: Combatant, { cout }: ManeuverDef, cat: Catalogue): boolean {
  const coque = cout && vehiculeDeBord(battle.combatants, c, cat);
  const prix = cout && coque ? prixDesPiecesPretes(battle, coque, cout.en.id, cat) : 0;
  return !cout || !coque || !prix || etatDeLaJauge(coque.jauges, jaugeDuCatalogue(cout.en.id, cat)).score - cout.points >= prix;
}

/** La zone que le Désengagement réussi de `enemy`, Engagé, lui ouvrira avec son Move de fuite (`moveDeFuiteDe`) ; aucune
 *  sans lui, ni par un départ sans Désengagement. CRB 021 l.278 */
function zoneDuDesengagementAVenir(scene: Scene, battle: BattleState, enemy: Combatant, cat: Catalogue): Pick<EnemyTurnInput, 'zonePosee'> {
  const ctx = { active: enemy, battle, scene };
  if (voieDeDepartLibre(ctx, cat) === 'sans-desengagement') return {};
  const moveDeFuite = moveDeFuiteDe(battle, enemy, adversaireDeReference(ctx, cat), echelleDe(scene), cat);
  return moveDeFuite ? { zonePosee: casesDuMouvement(scene, { ...battle, moveDeFuite }, enemy, cat) } : {};
}

/** Les adversaires que le dieu de `c`, que nul joueur ne tient, lui interdit, tant qu'une autre cible lui reste, et ceux que
 *  sa prudence refuse (`refusDuPrudent`) ; jamais celle que son tour lui impose (`cibleImposee`). LDB 40 l.25-31 ; LDB 21 l.33 ;
 *  VDM 51 l.310 */
export function ciblesInterdites(get: Get, c: Combatant): ReadonlySet<string> {
  const { battle, gameTime, catalogue: cat } = get();
  const adversaires = (battle?.combatants ?? []).filter((x) => seCombattent(campOf(c), campOf(x)) && !isOutOfAction(x, cat));
  const imposee = cibleImposee(get(), () => voileDuLieu(get(), c), c, cat);
  const libres = adversaires.filter((x) => x.id !== imposee?.id);
  const reprouvees = libres.filter((x) => enfreint(c, [agressionDe(x)], gameTime, cat));
  return new Set([...(reprouvees.length < adversaires.length ? reprouvees : []), ...libres.filter((x) => refusDuPrudent(get, c, { cible: x }))].map((x) => x.id));
}

/** Ce que lit l'estimation d'un coup de la partie en cours : l'environnement que lirait sa résolution (`attackEnv`) sous les
 *  `opts` du geste. */
export const contexteDesCoups = (get: Get, opts?: Parameters<typeof attackEnv>[4]): Required<ContexteDeLaFrappe> => ({
  combattants: get().battle?.combatants ?? [], scene: get().scene, resolveTrapping: objetDuNarratif(get().campaignNarratif, get().catalogue),
  environ: (attaquant, cible, arme) => attackEnv(get, attaquant, cible, arme, opts),
});

export const buildAiInput = (enemy: Combatant, get: Get): EntreeDeLIA => surFichesFigees([enemy, ...get().battle!.combatants], () => entreeDeLIA(enemy, get));

type EntreeDeLIA = EnemyTurnInput & { resolveTrapping: TrappingResolver };

function entreeDeLIA(enemy: Combatant, get: Get): EntreeDeLIA {
  const resolveTrapping = objetDuNarratif(get().campaignNarratif, get().catalogue);
  const battle = get().battle!;
  const scene = get().scene!;
  const heroes = battle.combatants.filter((c) => seCombattent(campOf(enemy), campOf(c)) && !isOutOfAction(c, get().catalogue) && !motifDeSeparation(battle.combatants, enemy, c, get().catalogue, enemy.mannedPoste?.item.uid));
  const squad = battle.combatants.filter((c) => campOf(c) === campOf(enemy) && !isOutOfAction(c, get().catalogue) && c.pos && c.id !== enemy.id);
  const pulsion = ciblesDePulsion(enemy, battle.combatants, get().catalogue); // #3045
  // Sans manœuvre sur soi ni geste offert, rien à demander à la barre.
  const gestes = gestesAuGreDe(get(), enemy, get().catalogue);
  const ouvertes = selfManeuversOf(enemy, get().catalogue).length || gestes.some((g) => !g.ferme)
    ? offresDeLActif({ active: enemy, battle, scene, netMode: get().net.mode, gameTime: get().gameTime, state: get() }).filter((o) => o.gate.ok)
    : [];
  const surSoi = ouvertes.flatMap(({ args: { maneuverId } }) => {
    if (!maneuverId) return [];
    const def = garanti(entreeDe('maneuvers', maneuverId, get().catalogue), maneuverId, 'manœuvre offerte');
    return conduiteAuChoixDuJoueur(def) || enginMene(battle, enemy, def, get().catalogue) || !laisseDeQuoiTirer(battle, enemy, def, get().catalogue) ? [] : [maneuverId];
  });
  // Géométrie porteuse (Combat monté, LDB 14) → empreinte + Mouvement + cases bloquées.
  const geom = mountOf(battle, enemy) ?? enemy;
  const engages = adversairesEngages({ active: enemy, battle }, get().catalogue);
  const auContact = engages.length > 0;
  const imposee = cibleImposee(get(), () => voileDuLieu(get(), enemy), enemy, get().catalogue);
  const interdites = ciblesInterdites(get, enemy);
  // Engagé sans départ libre ni Avantage à sacrifier : « cloué sur place » (LDB 15 l.49), sauf l'État qui le force à
  // fuir (LDB 16 l.52) tant que l'Esquive ou la Fuite lui reste ouverte, ou l'Esquive devant les seules cibles interdites. Le départ se joue au geste de déplacement,
  // par l'étape de Désengagement (`voieDuDesengagement`).
  const ctxDuContact = { active: enemy, battle, scene };
  const cloue = auContact && !departLibre(ctxDuContact, get().catalogue) && !peutSacrifierLAvantage(ctxDuContact, get().catalogue)
    && !(doitFuir(battle, enemy, get().catalogue) && (!refusDEsquiveDeDesengagement(ctxDuContact, get().catalogue) || peutFuir(ctxDuContact, get().catalogue)))
    && !(engages.every((c) => interdites.has(c.id)) && !refusDEsquiveDeDesengagement(ctxDuContact, get().catalogue));
  // Le budget et la géométrie du geste du joueur (`mountMovement`, `moveEnv`) : Marche ou Vol sous les États, monture.
  const movement = cloue || refusDeLaMontureEmportee(battle, enemy, get().catalogue) || refusDuMouvement(battle, enemy, echelleDe(scene), get().catalogue) ? 0 : movementRemaining(battle, enemy, echelleDe(scene), get().catalogue);
  const tour = tourEnCoursDe(battle, enemy.id);
  const refuses = new Set(tour?.casesRefusees ?? []);
  const ciblesRefusees = new Set(tour?.ciblesRefusees ?? []);
  const prudent = estPrudent(enemy);
  const perceived = (altitude?: number) => perceivedTiles(get(), enemy, altitude);
  // Aucune source ne vient du sort : la cible du Test n'apporte rien à la modulation de son porteur.
  const modulationMagique = (jet: { teste: TestDesigne } & Partial<Pick<JetDeTest, 'contexte' | 'domaine'>>, sources: readonly LigneDeSource[] = []) => modulationDuJet(get(), { porteur: enemy.id, ...jet, composeSonDR: true }, { ...cibleDuTest(0, undefined, 0, getTestPolicy(get().catalogue)), sources });
  // Sorts connus, puis ceux qu'il lit sur ses objets (`parcheminsSus`), résolus + enrichis (portée en cases, forme, fiabilité d'incantation, Focalisation, Unicité).
  const lieu = magieDuLieu(get(), enemy);
  const vusPourUnSort = new Map<string, boolean>();
  const voitPourSonSort = (c: Combatant): boolean => {
    if (!vusPourUnSort.has(c.id)) vusPourUnSort.set(c.id, !sortSansVoirSaCible(get(), enemy, c));
    return vusPourUnSort.get(c.id)!;
  };
  // Qui contrerait d'office l'incantation sur chaque cible (`contreLanceurPrevu`), et les chances de ses Tests. LDB 46 l.159
  const contreurs = new Map<string, Combatant | undefined>();
  const contreurSur = (cible: Combatant): Combatant | undefined => {
    if (!contreurs.has(cible.id)) contreurs.set(cible.id, contreLanceurPrevu(get(), counterspellCandidates(battle, scene, (c) => voileDuLieu(get(), c), enemy, cible, get().catalogue)));
    return contreurs.get(cible.id);
  };
  const chancesDuContreSort = new Map<string, number>();
  const spells: CastableSpell[] = [];
  const lances: { id: string; supportUid?: string; prixDeLaLecture?: number; pose?: PoseDeZone['centre'] }[] = [
    ...sortsDisponibles(enemy, get().catalogue).map((id) => ({ id })),
    ...sortsAussiSansTest(enemy, get().catalogue).map((id) => ({ id, supportUid: SANS_TEST })),
    ...parcheminsSus(enemy, resolveTrapping).map(({ item, sort }) => {
      const effets = effetsDeLaLecture(item, resolveTrapping, get().catalogue);
      return { id: sort, supportUid: item.uid, prixDeLaLecture: harmOfOps(enemy, enemy, (effets && opsDeLUsage(get(), enemy, effets, 'toutes')) ?? [], get().catalogue, faitsDuLieu(get)) };
    }),
    ...runesAPortee(get(), enemy).map(({ item, sort, pos }) => ({ id: sort, supportUid: item.uid, pose: { ...pos, altitude: enemy.altitude } })),
  ];
  for (const { id, supportUid, prixDeLaLecture, pose } of lances) {
    const spell = resolveSpell(id, get().catalogue);
    if (!spell || spell.isRitual || (refusDeMagieDuTour(battle, spell) ?? refusDIncanter(get(), enemy, spell, supportUid) ?? refusDuSupport(get(), enemy, spell, supportUid))) continue; // `refusDuRituel`
    if (partsDuSort(spell, get().catalogue).length && !autrePart(get(), enemy, spell, get().catalogue)) continue; // seule, sa part reste sans effet. VDM 98 l.37
    const sansTest = !!sortSansTest(enemy, id, supportUid, get().catalogue);
    const data = supportUid === undefined && !sansTest ? spell : sortAuSupport(get(), enemy, spell, supportUid);
    const affects = filtreDeCiblesDuSort(data.target, undefined);
    const offensif = spellIsOffensive(data, get().catalogue);
    const ready = supportUid === undefined && focalisationAboutie(enemy, data, lieu, get().catalogue);
    const missile = toucheParLIncantation(data);
    const recue = modulationMagique(testDuLancement(enemy, data, get().catalogue));
    const chancesContre = (lanceur: Combatant): CastableSpell['landProb'] => {
      const parModificateur = new Map<string, number>();
      return (cible, occupants = []) => {
        const { difficulty, extraMod, soutien, sea, env: envDuJet } = jetNaturelDIncantation(get(), cible ? { missile } : { missile, zone: { center: null } }, lanceur, cible ?? lanceur, data, get().catalogue, false);
        const env = occupants.length ? { ...envDuJet, resistance: lignesDeResistance(occupants, data, get().catalogue) } : envDuJet;
        const contreur = isDispellableSpell(data) ? contreurSur(cible ?? enemy) : undefined;
        const cle = `${extraMod}|${sommeDesModificateursDR(env.resistance)}|${contreur?.id ?? ''}`;
        const chance = parModificateur.get(cle) ?? castLandProbability(lanceur, data, { difficulty, extraMod: extraMod - (soutien?.bonus ?? 0), sea, env, ...(soutien ? { soutien } : {}), ...(contreur ? { passeLeContreSort: passeLeContreSortDe(get(), contreur, data, envDuJet, chancesDuContreSort) } : {}) }, get().catalogue, recue);
        parModificateur.set(cle, chance);
        return chance;
      };
    };
    const landProb = chancesContre(enemy);
    // Un sort dont le payload est une INVOCATION alliée (`op:summon on:caster`), hors de celui qui vise un navire, est routé 'self' AVANT toute logique de zone — la machinerie
    // `castArea` = zone de DÉGÂTS (centre sur un paquet d'ennemis) ne convient pas (un summon sans ennemi dans
    // la zone ne se résout pas, tour gâché). En 'self', le chemin `cast` normal déclenche le summon (`applyCast`)
    // et pose `spell.id` sur le lien → Unicité (plus de re-invocation en boucle). La zone d'un tel sort (Réanimation)
    // se centre alors sur le lanceur, d'où ses invoqués sortent (`applySummon`).
    const hasAllySummon = data.target?.kind !== 'navire' && spellOps(data.effects, 'caster').some((o) => o.op === 'summon' && (o.camp ?? 'lanceur') === 'lanceur');
    const focalisee = !ready && supportUid === undefined && !sansTest && !refusDeFocalisation(enemy, data, get().catalogue) ? focalisationTestee(enemy, data, get().catalogue) : undefined;
    const naturel = focalisee ? jetNaturelDeFocalisation(get(), enemy, data, get().catalogue, false) : undefined;
    const rounds = focalisee && naturel
      ? roundsDeFocalisationAttendus(enemy, data, { ...naturel, soutien: soutienDeLaFocalisation(get(), enemy, data, get().catalogue) }, get().catalogue, modulationMagique({ teste: { skill: focalisee } }, naturel.sources)) : null;
    const focusState: CastableSpell['focusState'] = ready ? 'ready'
      : rounds !== null ? { rounds, landProbNI0: chancesContre({ ...enemy, focus: { spell: data.id, dr: garanti(niSansFocalisation(data, enemy, lieu, get().catalogue), data.id, 'NI du Sort focalisable') } }) }
        : 'none';
    const chaine = opDeChaine(data);
    const forme = hasAllySummon || ancreDeLaZdE(data) === 'target' ? null : formeDeLaZdE(data, enemy, SANS_PALIER, echelleDe(scene), get().catalogue);
    const shape: CastableSpell['shape'] = hasAllySummon ? 'self'
      : forme ? { area: forme }
        : (data.range?.kind === 'self' || data.target?.kind === 'self') ? 'self'
          : 'single';
    spells.push({
      id: data.id, ...(supportUid !== undefined ? { supportUid } : {}), ...(prixDeLaLecture ? { prixDeLaLecture } : {}), data: typeof shape === 'object' ? sortDansSaZone(data) : data, range: porteePropreDuSort(enemy, data, echelleDe(scene), get().catalogue) ?? porteeDeLaVisee(forme, data, enemy, 0, echelleDe(scene), get().catalogue), shape, landProb, focusState,
      ...arriveeEsperee(get, enemy, spellOps(data.effects, 'caster')), ...corpsDuSort(get, enemy, data), ...(spellAffinity(data, get().catalogue) === 'tout' ? { pourLesDeuxCamps: true as const } : {}),
      ...(data.voisins ? { voisins: (t: Combatant) => voisinsDeLaZone(get, enemy, data, centreDirectDeLaZone(get, data, enemy, t), [t], 0) } : {}),
      ...(data.breathAttack ? { souffle: valeurDuSouffleDuSort(get, enemy, data, data.breathAttack) } : {}),
      ...(chaine ? { rebond: (de: Combatant, touchees: readonly string[]) => prochainRebond(get, enemy, de, touchees, mesuresDuRebond(get, enemy, data, chaine, inBattleId(battle, touchees[0])), data) } : {}),
      vise: (c) => voitPourSonSort(c) && !estDisparu(battle, c.id) && !refusDeLaCibleNommee(get(), enemy, data, c) && !refusSelonLaCible(get(), enemy, data, c)
        && (typeof shape === 'object' || offensif || !isSpellActive(data.id, undefined, [c], [], get().catalogue)),
      // Ce que retiendra `occupantsVises`, hors de ceux qu'un sort bénéfique sert déjà.
      touche: (c, centre) => !(data.target?.kind === 'area' && data.target.excludesCaster && c.id === enemy.id) && !tempsSuspendu(c)
        && (offensif || !isSpellActive(data.id, undefined, [c], [], get().catalogue))
        && (!affects || evalCondition(affects, combatConditionCtx(c, { ...drsMedians(get().catalogue), caster: enemy, now: get().gameTime, centreDeZone: centre, catalogue: get().catalogue }, faitsDuLieu(get)), get().catalogue)),
      ...(pose ? { pose } : {}),
    });
  }
  const offres = () => offresDeLActif({ active: enemy, battle, scene, netMode: get().net.mode, gameTime: get().gameTime, state: get() });
  const cibles = ciblesDeStructureIA(battle, enemy, get().catalogue);
  const poussee = cibles.length && enemy.mannedPoste?.item.kind === 'melee' ? preparerPoussee(battle, scene, enemy, get().catalogue) : null;
  const armesDeMelee = cibles.length ? enemy.weapons.filter((arme) => arme.type === 'melee' && !refusDeLArmeSansCible(get, enemy, arme)) : [];
  const voile = voileDuLieu(get(), enemy);
  // Une attaque qui atteindrait une cible interdite n'en atteint aucune. LDB 40 l.25-31
  const epargnerLesInterdites = (atteints: Combatant[]) => (atteints.some((c) => interdites.has(c.id)) ? [] : atteints);
  const paire = attackModesFor(enemy, get().catalogue).includes('dual-wield') ? paireDeLaDoubleFrappe(get, enemy) : undefined; // LDB 10 l.763-769
  const env = moveEnv(scene, battle, geom, get().catalogue);
  return {
    lieu: faitsDuLieu(get), echelleDeMarche: echelleDeMarche(battle, enemy, echelleDe(scene), get().catalogue), enemy, heroes, resolveTrapping, catalogue: get().catalogue, but: butDeLIA(get(), battle, scene, enemy, get().catalogue), ...(doitFuir(battle, enemy, get().catalogue) ? { doitFuir: true as const } : {}), ...(paire ? { paireDesDeuxArmes: paire } : {}), ...(pulsion.length ? { ciblesDePulsion: pulsion } : {}), scene, env, movement, spells,
    ...(mouvementDeVol(geom, get().catalogue) == null ? { sauts: sautsDeLaScene(scene, mouvementDeSaut(geom, get().catalogue), { ...env, traverse: traverseeDuSaut(geom, get().catalogue) }, get().catalogue), sautOuvert: (arrivee: Pt) => !prudent && !('refus' in sautVersLaCase(get, enemy, arrivee)) } : {}),
    zones: zonesEnJeu(get(), get().catalogue), prieresTenues: prieresTenues(get(), enemy.id),
    portes: portesMagiquesPour(battle.zones ?? [], enemy).map((p) => ({ ...p, arrivee: placeDArrivee(scene, battle, enemy, p.arrivee, get().catalogue) })),
    ...(battle.action === null && battle.reachable.size > 0 ? { zonePosee: battle.reachable } : auContact && movement > 0 ? zoneDuDesengagementAVenir(scene, battle, enemy, get().catalogue) : {}),
    // La case que le geste a refusée à une décision de ce tour, qui n'approche pas de la cible imposée, ou qui
    // rapproche d'une source de Peur après l'échec du Test (`retenuParLaPeur`, LDB 21 l.27), ou que sa prudence refuse (VDM 51 l.310).
    deplacementRetenu: (to) => refuses.has(tileKey(to.x, to.y, to.z ?? 0)) || resteAussiLoinDe(scene, enemy, to, imposee) || (battle.fearGate === 'failed' && fearedSourcesTowards(get, battle, enemy, to).length > 0)
      || (prudent && !!refusDuPrudent(get, enemy, { chemin: cheminDuDeplacement(scene, battle, geom, geom.pos!, to, get().catalogue) ?? [] })),
    attaqueRetenue: (id) => ciblesRefusees.has(id),
    ...(interdites.size ? { cibleInterdite: (id) => interdites.has(id), defensiveOuverte: engages.some((c) => interdites.has(c.id)) && offres().some((o) => o.def.run === 'prendreLaDefensive' && o.gate.ok) } : {}),
    // Ce que la porte du joueur imposera au geste : l'attaque qu'elle refuse sur l'arme qu'elle teste pour l'offre que le
    // geste arme (`offreDuGeste`), et sur l'arme décidée ; la cible imposée (LDB 21 l.33).
    // Une pièce qui souffle ne tire pas là où elle ferait plus de mal aux siens (`valeurDeLaZone`). EW 19 l.66
    attaqueRefusee: (w, cible) => {
      const offre = offreDuGeste(get, enemy, w.uid);
      const piece = offre?.def?.arme === undefined ? undefined : attaqueDeCle(traitsPortes(enemy, get().catalogue), offre.id, get().catalogue, enemy);
      return (interdites.size > 0 && !epargnerLesInterdites(atteintsDuCoup(get, enemy, cible, w)).length) || !!firedAttackBlock(get, enemy, cible, offre?.weaponUid) || !!firedAttackBlock(get, enemy, cible, w.uid)
      || (!!piece && (!!refusDeCibleDeManoeuvre(scene, battle, voile, get().possessions, enemy, piece.def, cible, get().catalogue) || (valeurDeLaZone(get(), enemy, piece.def, piece.indice, cible, faitsDuLieu(get)) ?? -1) < 0))
      || (w.type === 'distance' && horsDuTirEnSelle(get(), battle, enemy, cible, w, get().catalogue) && !peutTournerSaMonture(battle, enemy, echelleDe(scene), false, get().catalogue));
    },
    cibleImposee: imposee,
    sansAction: !!refusActionIndisponible(battle, enemy, get().catalogue),
    voile, flying: mouvementDeVol(geom, get().catalogue) != null, perceived, facing: get().facing, squad,
    combatants: battle.combatants,
    // Mémo de Ligne de Vue de CETTE décision : posé ici parce que c'est ici que la scène et le voile de
    // la décision sont fixées, et repassé tel quel aux ré-énumérations d'`aiApproachPlan`.
    losMemo: makeLosMemo(scene, voile, get().catalogue),
    memoDeLaDecision: nouveauMemoDeLaDecision(),
    environDuCoup: contexteDesCoups(get).environ,
    // « Servir cette pièce » (MDG 54-58) : postes de siège adjacents à l'équipe incomplète (`equipeComplete`) — KIND-AGNOSTIQUE (l'appelant
    // impur a la liste complète des combattants). Vide en scène sans emplacement → aucun candidat (parité golden).
    servablePostes: servablePostes(get().scene, enemy, battle.combatants, get().catalogue).filter(({ hull, poste }) => !poste.station && !equipeComplete(poste, battle.combatants, get().catalogue)
      && !enfreint(enemy, [portDe([poste.item])], get().gameTime, get().catalogue)
      && !(poste.item.kind === 'melee' && assiege(battle, enemy) && machineSansEmploi(battle, scene, hull.pos!, heroes, get().catalogue))).map(({ poste }) => poste.item.uid),
    // Les manœuvres sur soi et les gestes de ses effets que la barre du joueur lui offre ouverts, désignés par leur argument
    // (`maneuverId`, `gesteOffertId`) (#5042).
    manoeuvresSurSoiOffertes: surSoi,
    arriveesDesManoeuvres: Object.fromEntries(selfManeuversOf(enemy, get().catalogue).filter((m) => surSoi.includes(m.id)).map((m) =>
      [m.id, arriveeEsperee(get, enemy, maneuverEffects(m).flatMap((e) => spellOps(e.flow, 'caster'))).arrivee])),
    gestesOfferts: ouvertes.flatMap(({ args: { gesteOffertId, targetId } }) => {
      const geste = gesteOffertId && gestes.find((g) => g.id === gesteOffertId);
      if (!geste) return [];
      const lancer = flowPorteUneOp(geste.effet.gesteOffert.flow, (o) => o.op === 'deplacerLaZone') ? lancerDe(geste.effet) : undefined;
      const zone = lancer && { couverts: meilleureZone(get, lancer)?.couverts.map((c) => c.id) ?? [], flow: zonesDuLancer(battle, lancer, get().catalogue)[0]?.perRound };
      return [{ gesteId: geste.id, geste: geste.effet.gesteOffert, genre: geste.effet.source?.kind, ...(targetId ? { cibleId: targetId } : {}), ...(zone ? { zone } : {}) }];
    }),
    // Une attaque `surLeTrajet` que seul le trajet lui ferme se juge aussi d'où un Mouvement la mènerait. SWC 06 l.83
    attaquesDeZone: availableAttacks(scene, enemy, battle, get().catalogue).flatMap((o) => {
      const { def } = o;
      if (!def || !o.cost.action || !attaqueImmediate(o) || (o.refus && o.refus.motif !== 'sansCandidatDuContexte')) return [];
      return [{ id: o.id, def, indice: attaqueDeCle(traitsPortes(enemy, get().catalogue), o.id, get().catalogue, enemy)?.indice ?? 0, cibles: (vers?: Pt) => epargnerLesInterdites(ciblesDeManoeuvre(scene, vers
        ? { ...battle, trajetDuTour: [...(battle.trajetDuTour ?? []), ...(cheminDuDeplacement(scene, battle, geom, geom.pos!, vers, get().catalogue) ?? [])] } : battle, voile, get().possessions, enemy, def, undefined, get().catalogue).affected) }];
    }),
    structures: assiege(battle, enemy) ? cibles : undefined,
    ...(cibles.length ? {
      meleeDeStructure: {
        cibles, combattants: battle.combatants,
        profils: (cible) => armesDeMelee.map((arme) => arme.uid
          ? firedWeapon(resolveTrapping, scene, enemy, cible, arme.uid, battle.combatants, undefined, undefined, get().catalogue, false, voile)
          : effectiveWeapon(arme, weaponContextOf(enemy, arme, cible, undefined, get().catalogue), get().catalogue)),
        ...(poussee ? { poussee: { coque: poussee.hull, arrivees: poussee.reachable } } : {}),
        ...(machineEnMarche(battle, scene, enemy, cibles, get().catalogue) ? { laisseLaPlace: true as const } : {}),
      },
    } : {}),
    // Tenue de FORMATION (#196) : crew d'un poste d'engin ACTIF (bélier, batterie de siège) → il ne charge
    // pas seul, c'est le poste qui le déplace (naval : le passager suit `shipOfCrew`, cas déjà distinct).
    holdsFormation: !!crewPosteOf(enemy.id, battle.combatants, get().catalogue),
    // Restriction d'armes à distance de la rencontre (#537) — MÊME résolution que le gate joueur (`firedAttackBlock`),
    // aucune 2ᵉ source : `banRangedActive` reste l'unique point de vérité.
    banRanged: banRangedActive(battle),
  };
}
