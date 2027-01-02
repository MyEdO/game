/**
 * LES TABLES DU JEU (#2889) — chaque table du jeu rassemblée depuis les modules qui en déclarent les
 * entrées (`TABLES` de chaque module), dans l'ordre d'évaluation des modules : c'est l'ordre de lecture
 * des tables où l'ordre compte (hooks de combat et modificateurs de touche à `order` égal).
 * Le propriétaire de l'état la pose par `brancherLeJeu` ; le socle ne lit jamais ce module.
 *
 * Rassemblées au PREMIER APPEL de `tablesDuJeu()`, jamais au chargement : aucun code de premier niveau
 * ne lit une table, ce qui évite la zone morte des `const` en cycle. Ce qui est mémorisé est le
 * conteneur de fonctions et d'accesseurs : une famille de tables tirables reste un accesseur vivant
 * (#1692), si bien qu'une donnée éditée au Codex se relit à chaque tirage.
 */
import type { Cloture } from './pendings/cloture';
import type { CombatHook } from './combatHooks';
import type { HitModifier } from './combat/hitModifiers';
import type { ClotureApplier, TablesDuJeu } from './tablesPosees';
import { TABLES as authorPerils } from './authorPerils';
import { laBeteHorsRencontre } from './monde/spawn';
import { TABLES as inspectionDeLEtal } from './inspectionDeLEtal';
import { TABLES as merchantFlow } from './merchantFlow';
import { TABLES as massBattleFlow } from './massBattleFlow';
import { TABLES as travelPostes } from './travelPostes';
import { TABLES as triggeredTest } from './combat/testsSubis';
import { TABLES as possessionsFlow } from './possessionsFlow';
import { TABLES as riverVoyageFlow } from './riverVoyageFlow';
import { TABLES as enginsAmorces } from './enginsAmorces';
import { TABLES as airVoyageFlow } from './altitudeDuVol';
import { TABLES as pieceCoincee } from './pieceCoincee';
import { TABLES as plongee } from './plongee';
import { TABLES as rumeursDeCommerce } from './rumeursDeCommerce';
import { TABLES as travelFlow } from './avanceeDuTrajet';
import { TABLES as etapesDuJour } from './etapesDuJour';
import { TABLES as meteoPrevue } from './meteoPrevue';
import { TABLES as campDuTrajet } from './campDuTrajet';
import { TABLES as journeeEnSelle } from './journeeEnSelle';
import { TABLES as planificationDuVoyage } from './planificationDuVoyage';
import { TABLES as rencontresDeVoyage } from './rencontresDeVoyage';
import { TABLES as restFlow } from './ouvertureDuRepos';
import { TABLES as rituelFlow } from './rituelFlow';
import { TABLES as voyageEnMer } from './voyageEnMer/tables';
import { TABLES as combatArea } from './combatArea';
import { TABLES as combatManeuvers } from './combatManeuvers';
import { TABLES as influenceAuCombat } from './influenceAuCombat';
import { TABLES as coupsDAvantage } from './combat/coupsDAvantage';
import { TABLES as testOppose } from './combat/testOppose';
import { TABLES as protection } from './combat/protection';
import { TABLES as encounterPsychFlow } from './encounterPsychFlow';
import { TABLES as tavernFlow } from './tavernFlow';
import { TABLES as pursuitFlow } from './pursuitFlow';
import { TABLES as poursuiteDuCombat } from './poursuiteDuCombat';
import { TABLES as rompreLeContact } from './rompreLeContact';
import { TABLES as poursuiteComplexe } from './poursuiteComplexe';
import { TABLES as poursuiteDuDesengage } from './poursuiteDuDesengage';
import { TABLES as poursuiteParObstacles } from './poursuiteParObstacles';
import { TABLES as effets } from './effets/etapes';
import { TABLES as corruptionFlow } from './corruptionFlow';
import { TABLES as rollSeam } from './etapesATable';
import { TABLES as bordee } from './combat/bordee';
import { TABLES as manoeuvreDuNavire } from './combat/manoeuvreDuNavire';
import { TABLES as conduiteDeCoque } from './conduiteDeCoque';
import { TABLES as shipManeuver } from './shipManeuver';
import { TABLES as shipwreck } from './shipwreck';
import { TABLES as prolongations } from './combat/prolongations';
import { TABLES as roundHooks } from './combat/roundHooks';
import { TABLES as initiativeDeCombat } from './combat/initiativeDeCombat';
import { TABLES as turnHooks } from './combat/turnHooks';
import { TABLES as tourbillon } from './combat/tourbillon';
import { TABLES as tiragesDuLancement } from './combat/tiragesDuLancement';
import { TABLES as vortex } from './combat/vortex';
import { TABLES as agonie } from './combat/agonie';
import { TABLES as reponseAuCritique } from './combat/reponseAuCritique';
import { TABLES as murmuresDuTir } from './combat/murmuresDuTir';
import { TABLES as cibleAcquise } from './cibleAcquise';
import { TABLES as hitModifiers } from './combat/hitModifiers';
import { TABLES as combatFlow } from './combat/registre';
import { TABLES as reparationFlow } from './reparationFlow';
import { TABLES as ecritureDeParchemin } from './ecritureDeParchemin';
import { TABLES as prismeDePouvoir } from './prismeDePouvoir';
import { TABLES as critiqueDeNavire } from './critiqueDeNavire';
import { TABLES as problemeDeVehicule } from './problemeDeVehicule';
import { TABLES as machineEnRoute } from './machineEnRoute';
import { TABLES as ventVariable } from './ventVariable';
import { TABLES as corruptionDesRegions } from './corruptionDesRegions';
import { TABLES as jaugesALaPorte } from './jaugesALaPorte';
import { TABLES as maladiesALaPorte } from './maladiesALaPorte';
import { TABLES as noyade } from './noyade';
import { TABLES as testDeBarre } from './testDeBarre';
import { TABLES as evasionFlow } from './evasionFlow';
import { TABLES as verrous } from './verrous';
import { TABLES as seaActivities } from './seaActivities';
import { TABLES as entrainementDEquipage } from './entrainementDEquipage';
import { TABLES as interlude } from './interlude/cloture';
import { TABLES as instructionDeDestinee } from './instructionDeDestinee';
import { TABLES as paieDesAmbitions } from './paieDesAmbitions';
import { TABLES as portFlow } from './portFlow';
import { TABLES as landMarketFlow } from './landMarketFlow';
import { TABLES as innFlow } from './innFlow';
import { TABLES as rumeursFlow } from './rumeursFlow';
import { TABLES as trainDeVie } from './trainDeVie';
import { TABLES as conscience } from './conscience';
import { TABLES as defautsDeRune } from './defautsDeRune';
import { TABLES as amenagements } from './amenagements';
import { TABLES as surmenage } from './surmenage';
import { TABLES as personnel } from './personnel';
import { TABLES as gages } from './gages';
import { TABLES as travailDesCompagnies } from './travailDesCompagnies';
import { TABLES as gainDesRevenus } from './gainDesRevenus';
import { TABLES as objetsEnCombat } from './combat/objetsEnCombat';
import { jouerLOccupant } from './combat/occupant';
import { TABLES as deroute } from './deroute';
import { TABLES as ecrasement } from './ecrasement';
import { TABLES as incendieDeCoque } from './incendieDeCoque';
import { TABLES as reparationEnRoute } from './reparationEnRoute';
import { TABLES as reparationDesStructures } from './reparationDesStructures';
import { TABLES as infraction } from './infraction';
import { TABLES as integrite } from './integrite';
import { TABLES as grappins } from './grappins';
import { TABLES as navireOps } from './navireOps';
import { TABLES as sequenceCore } from './sequenceCore';
import { TABLES as conversation } from './conversation';
import { TABLES as horloge } from './horloge';
import { TABLES as siegerEnVille } from './siegerEnVille';
import { TABLES as chefs } from './chefs';
import { TABLES as accords } from './accords';
import { TABLES as siegesDuTour } from './siegesDuTour';
import { TABLES as sortDesCaptifs } from './sortDesCaptifs';
import { TABLES as tourDeCampagne } from './tourDeCampagne/actions';
import { TABLES as interactionsDExploration } from './interactionsDExploration';
import { TABLES as lienDeLaBete } from './lienDeLaBete';
import { TABLES as lieuFlow } from './lieuFlow';
import { TABLES as controleDeCargaison } from './controleDeCargaison';
import { TABLES as issueDeCombat } from './issueDeCombat';
import { TABLES as clotureDeLaCascade } from './combat/clotureDeLaCascade';
import { TABLES as testsDeScene } from './testsDeScene';
import { TABLES as medicFlow } from './medicFlow';
import { TABLES as etalLotFlow } from './etalLotFlow';
import { TABLES as consumableFlow } from './consumableFlow';
import { TABLES as enfants } from './enfants';
import { TABLES as nage } from './nage';
import { TABLES as sites } from './sites';
import { TABLES as summonFlow } from './summonFlow';
import { TABLES as naissances } from './naissances';
import { TABLES as delegationDuPlan } from './delegationDuPlan';
import { TABLES as entreeEnScene } from './entreeEnScene';
import { TABLES as chargeDeChoc } from './combat/chargeDeChoc';
import { TABLES as contactDuSort } from './contactDuSort';
import { TABLES as engendrer } from './engendrer';
import { TABLES as intrigueFlow } from './intrigueFlow';
import { TABLES as creationEnCours } from './creation/creationEnCours';
import { TABLES as gesteDArete } from './gesteDArete';
import { TABLES as partyFlow } from './compositionDuGroupe';
import { TABLES as usureDArmure } from './usureDArmure';
import { gestes as gestesCombatGestesAttaque } from './combat/gestes/attaque';
import { gestes as gestesCombatGestesEquipement } from './combat/gestes/equipement';
import { gestes as gestesCombatGestesTour } from './combat/gestes/tour';
import { gestes as gestesCombatGestesChamp } from './combat/gestes/champ';
import { gestes as gestesCombatGestesMonture } from './combat/gestes/monture';
import { gestes as gestesCombatGestesEquipage } from './combat/gestes/equipage';
import { gestes as gestesCombatGestesMeneur } from './combat/gestes/meneur';
import { gestes as gestesCombatGestesMagie } from './combat/gestes/magie';
import { gestes as gestesVerbesDeLaBarre } from './verbesDeLaBarre';
import { gestes as gestesSortieDeFenetre } from './sortieDeFenetre';
import { gestes as gestesValidationDeFenetre } from './validationDeFenetre';
import { gestes as gestesCampagne } from './campagne';
import { gestes as gestesFavorFlow } from './favorFlow';
import { gestes as gestesActionsDuGroupe } from './actionsDuGroupe';
import { gestes as gestesMassBattleFlow } from './massBattleFlow';
import { gestes as gestesInterludeCloture } from './interlude/cloture';
import { gestes as gestesCreationCreationEnCours } from './creation/creationEnCours';
import { gestes as gestesOffreDeRecrues } from './offreDeRecrues';
import { gestes as gestesMarcheDuGroupe } from './marcheDuGroupe';
import { gestes as gestesLieutenantsFlow } from './lieutenantsFlow';
import { gestes as gestesPrime } from './prime';
import { gestes as gestesDeploiement } from './deploiement';
import { gestes as gestesDesPieges } from './pieges';
import { gestes as gestesProgressionDOffice } from './progressionDOffice';
import { gestes as gestesReseau } from './reseau';
import { gestes as gestesContenuDuProjet } from './contenuDuProjet';
import { gestes as gestesEcritureDeParchemin } from './ecritureDeParchemin';
import { gestes as gestesPrismeDePouvoir } from './prismeDePouvoir';
import { gestes as gestesRepartitionDeLaCharge } from './repartitionDeLaCharge';
import { gestes as gestesObjetPrevu } from './objetPrevu';
import { gestes as gestesDelegationDuPlan } from './delegationDuPlan';
import { gestes as gestesInteractionsDExploration } from './interactionsDExploration';
import { gestes as gestesGesteDArete } from './gesteDArete';
import { gestes as gestesSites } from './sites';
import { gestes as gestesInspectionDeLEtal } from './inspectionDeLEtal';
import { gestes as gestesTavernFlow } from './tavernFlow';
import { gestes as gestesReparationFlow } from './reparationFlow';
import { gestes as gestesUsureDArmure } from './usureDArmure';
import { gestes as gestesMedicFlow } from './medicFlow';
import { gestes as gestesOuvertureDuRepos } from './ouvertureDuRepos';
import { gestes as gestesHorloge } from './horloge';
import { gestes as gestesTourDeCampagneActions } from './tourDeCampagne/actions';
import { gestes as gestesGarde } from './garde';
import { gestes as gestesChantierDuLieu } from './chantierDuLieu';
import { gestes as gestesChefsDePoste } from './chefsDePoste';
import { gestes as gestesSiegerEnVille } from './siegerEnVille';
import { gestes as gestesSortDesCaptifs } from './sortDesCaptifs';
import { gestes as gestesAffairesDuCoffre } from './affairesDuCoffre';
import { gestes as gestesAccords } from './accords';
import { gestes as gestesChefs } from './chefs';
import { gestes as gestesSiegesDuTour } from './siegesDuTour';
import { gestes as gestesSoldeDesTroupes } from './soldeDesTroupes';
import { gestes as gestesHumeurDesLieux } from './humeurDesLieux';
import { gestes as gestesAvanceeDuTrajet } from './avanceeDuTrajet';
import { gestes as gestesSecours } from './secours';
import { gestes as gestesSuiteDeLaPartie } from './suiteDeLaPartie';
import { gestes as gestesPreparerLeDepart } from './preparerLeDepart';
import { gestes as gestesLieuFlow } from './lieuFlow';
import { gestes as gestesBilletFlow } from './billetFlow';
import { gestes as gestesRolesDeMarche } from './rolesDeMarche';
import { gestes as gestesShipCrew } from './shipCrew';
import { gestes as gestesPossessionsFlow } from './possessionsFlow';
import { gestes as gestesNavireDeCampagne } from './navireDeCampagne';
import { gestes as gestesEchangeDePiece } from './echangeDePiece';
import { gestes as gestesPortFlow } from './portFlow';
import { gestes as gestesSeaActivities } from './seaActivities';
import { gestes as gestesPlongee } from './plongee';
import { gestes as gestesVoyageEnMerActions } from './voyageEnMer/actions';
import { gestes as gestesLandMarketFlow } from './landMarketFlow';
import { gestes as gestesRollFlowSpecs } from './rollFlowSpecs';
import { gestes as gestesChoixDeFenetre } from './choixDeFenetre';

type Fusion<T extends readonly object[], Acquis = unknown> = T extends readonly [infer A, ...infer R extends readonly object[]] ? Fusion<R, Acquis & A> : Acquis;

/** Fusionne des tables à clés DISJOINTES : une entrée déclarée deux fois lève (H3, jamais deux
 *  implémentations d'une même règle). */
function disjointes<const T extends readonly object[]>(table: string, ...parts: T): Fusion<T> {
  const out: Record<string, unknown> = {};
  for (const part of parts) {
    for (const [cle, v] of Object.entries(part)) {
      if (cle in out) throw new Error(`[tablesDuJeu] « ${cle} » déclaré deux fois dans \`${table}\``);
      out[cle] = v;
    }
  }
  return out as Fusion<T>;
}

type Doublons<T extends readonly object[], Vus = never, D = never> =
  T extends readonly [infer A, ...infer R extends readonly object[]] ? Doublons<R, Vus | keyof A, D | (keyof A & Vus)> : D;

/** Les gestes de tous les modules : une action déclarée deux fois ne compile pas. */
export const gestesDisjoints = <const T extends readonly object[]>(
  ...parts: T & ([Doublons<T>] extends [never] ? unknown : { doublon: Doublons<T> })
): Fusion<T> => disjointes<T>('gestes', ...parts);

/** Une liste dont chaque entrée porte un id déclaré une seule fois (par phase pour les hooks). */
function uniques<T extends CombatHook | HitModifier>(table: string, liste: readonly T[]): readonly T[] {
  const vus = new Set<string>();
  for (const e of liste) {
    const cle = 'phase' in e ? `${e.phase}:${e.id}` : e.id;
    if (vus.has(cle)) throw new Error(`[tablesDuJeu] « ${cle} » déclaré deux fois dans \`${table}\``);
    vus.add(cle);
  }
  return liste;
}

/** Chaque action manuscrite du noyau, déclarée par le module qui la joue. */
const gestesDuJeu = () => gestesDisjoints(
  gestesCombatGestesAttaque,
  gestesCombatGestesEquipement,
  gestesCombatGestesTour,
  gestesCombatGestesChamp,
  gestesCombatGestesMonture,
  gestesCombatGestesEquipage,
  gestesCombatGestesMeneur,
  gestesCombatGestesMagie,
  gestesVerbesDeLaBarre,
  gestesSortieDeFenetre,
  gestesValidationDeFenetre,
  gestesCampagne,
  gestesFavorFlow,
  gestesActionsDuGroupe,
  gestesMassBattleFlow,
  gestesInterludeCloture,
  gestesCreationCreationEnCours,
  gestesOffreDeRecrues,
  gestesMarcheDuGroupe,
  gestesLieutenantsFlow,
  gestesPrime,
  gestesDeploiement,
  gestesDesPieges,
  gestesProgressionDOffice,
  gestesReseau,
  gestesContenuDuProjet,
  gestesEcritureDeParchemin,
  gestesPrismeDePouvoir,
  gestesRepartitionDeLaCharge,
  gestesObjetPrevu,
  gestesDelegationDuPlan,
  gestesInteractionsDExploration,
  gestesGesteDArete,
  gestesSites,
  gestesInspectionDeLEtal,
  gestesTavernFlow,
  gestesReparationFlow,
  gestesUsureDArmure,
  gestesMedicFlow,
  gestesOuvertureDuRepos,
  gestesHorloge,
  gestesTourDeCampagneActions,
  gestesGarde,
  gestesChantierDuLieu,
  gestesChefsDePoste,
  gestesSiegerEnVille,
  gestesSortDesCaptifs,
  gestesAffairesDuCoffre,
  gestesAccords,
  gestesChefs,
  gestesSiegesDuTour,
  gestesSoldeDesTroupes,
  gestesHumeurDesLieux,
  gestesAvanceeDuTrajet,
  gestesSecours,
  gestesSuiteDeLaPartie,
  gestesPreparerLeDepart,
  gestesLieuFlow,
  gestesBilletFlow,
  gestesRolesDeMarche,
  gestesShipCrew,
  gestesPossessionsFlow,
  gestesNavireDeCampagne,
  gestesEchangeDePiece,
  gestesPortFlow,
  gestesSeaActivities,
  gestesPlongee,
  gestesVoyageEnMerActions,
  gestesLandMarketFlow,
  gestesRollFlowSpecs,
  gestesChoixDeFenetre,
);
export type GestesDuJeu = ReturnType<typeof gestesDuJeu>;

function assembler() {
  const appliers = disjointes('appliers',
    agonie.appliers,
    reponseAuCritique.appliers,
    murmuresDuTir.appliers,
    testsDeScene.appliers,
    airVoyageFlow.appliers,
    pieceCoincee.appliers,
    enginsAmorces.appliers,
    plongee.appliers,
    authorPerils.appliers,
    chargeDeChoc.appliers,
    cibleAcquise.appliers,
    combatArea.appliers,
    effets.appliers,
    combatFlow.appliers,
    combatManeuvers.appliers,
    influenceAuCombat.appliers,
    coupsDAvantage.appliers,
    testOppose.appliers,
    protection.appliers,
    bordee.appliers,
    conduiteDeCoque.appliers,
    manoeuvreDuNavire.appliers,
    clotureDeLaCascade.appliers,
    conscience.appliers,
    surmenage.appliers,
    contactDuSort.appliers,
    corruptionFlow.appliers,
    creationEnCours.appliers,
    critiqueDeNavire.appliers,
    defautsDeRune.appliers,
    delegationDuPlan.appliers,
    deroute.appliers,
    encounterPsychFlow.appliers,
    engendrer.appliers,
    gages.appliers,
    gesteDArete.appliers,
    infraction.appliers,
    initiativeDeCombat.appliers,
    innFlow.appliers,
    rumeursFlow.appliers,
    instructionDeDestinee.appliers,
    integrite.appliers,
    ecrasement.appliers,
    incendieDeCoque.appliers,
    reparationEnRoute.appliers,
    reparationDesStructures.appliers,
    interlude.appliers,
    intrigueFlow.appliers,
    corruptionDesRegions.appliers,
    jaugesALaPorte.appliers,
    journeeEnSelle.appliers,
    landMarketFlow.appliers,
    lienDeLaBete.appliers,
    lieuFlow.appliers,
    maladiesALaPorte.appliers,
    noyade.appliers,
    testDeBarre.appliers,
    massBattleFlow.appliers,
    medicFlow.appliers,
    etalLotFlow.appliers,
    inspectionDeLEtal.appliers,
    naissances.appliers,
    paieDesAmbitions.appliers,
    partyFlow.appliers,
    amenagements.appliers,
    personnel.appliers,
    portFlow.appliers,
    poursuiteComplexe.appliers,
    poursuiteDuCombat.appliers,
    rompreLeContact.appliers,
    poursuiteDuDesengage.appliers,
    poursuiteParObstacles.appliers,
    problemeDeVehicule.appliers,
    machineEnRoute.appliers,
    pursuitFlow.appliers,
    planificationDuVoyage.appliers,
    rencontresDeVoyage.appliers,
    restFlow.appliers,
    rituelFlow.appliers,
    riverVoyageFlow.appliers,
    rollSeam.appliers,
    prolongations.appliers,
    roundHooks.appliers,
    seaActivities.appliers,
    entrainementDEquipage.appliers,
    voyageEnMer.appliers,
    shipManeuver.appliers,
    shipwreck.appliers,
    nage.appliers,
    sites.appliers,
    tavernFlow.appliers,
    siegerEnVille.appliers,
    chefs.appliers,
    accords.appliers,
    siegesDuTour.appliers,
    sortDesCaptifs.appliers,
    tourbillon.appliers,
    tourDeCampagne.appliers,
    trainDeVie.appliers,
    gainDesRevenus.appliers,
    rumeursDeCommerce.appliers,
    travailDesCompagnies.appliers,
    travelFlow.appliers,
    travelPostes.appliers,
    campDuTrajet.appliers,
    etapesDuJour.appliers,
    meteoPrevue.appliers,
    triggeredTest.appliers,
    turnHooks.appliers,
    usureDArmure.appliers,
    ventVariable.appliers,
    tiragesDuLancement.appliers,
    vortex.appliers,
  );
  const clotures = disjointes('clotures',
    airVoyageFlow.clotures,
    effets.clotures,
    combatFlow.clotures,
    combatManeuvers.clotures,
    clotureDeLaCascade.clotures,
    conduiteDeCoque.clotures,
    consumableFlow.clotures,
    encounterPsychFlow.clotures,
    enfants.clotures,
    controleDeCargaison.clotures,
    critiqueDeNavire.clotures,
    conversation.clotures,
    delegationDuPlan.clotures,
    entreeEnScene.clotures,
    horloge.clotures,
    initiativeDeCombat.clotures,
    interactionsDExploration.clotures,
    interlude.clotures,
    intrigueFlow.clotures,
    issueDeCombat.clotures,
    landMarketFlow.clotures,
    lienDeLaBete.clotures,
    medicFlow.clotures,
    merchantFlow.clotures,
    partyFlow.clotures,
    poursuiteComplexe.clotures,
    poursuiteDuCombat.clotures,
    rompreLeContact.clotures,
    problemeDeVehicule.clotures,
    machineEnRoute.clotures,
    pursuitFlow.clotures,
    restFlow.clotures,
    rituelFlow.clotures,
    voyageEnMer.clotures,
    sites.clotures,
    siegesDuTour.clotures,
    sortDesCaptifs.clotures,
    summonFlow.clotures,
    testsDeScene.clotures,
    tourDeCampagne.clotures,
    travailDesCompagnies.clotures,
    travelFlow.clotures,
  ) satisfies { readonly [K in Cloture['verbe']]: ClotureApplier<K> };
  const generateursDEtal = disjointes('generateursDEtal', portFlow.generateursDEtal, landMarketFlow.generateursDEtal, inspectionDeLEtal.generateursDEtal, lieuFlow.generateursDEtal, possessionsFlow.generateursDEtal) satisfies TablesDuJeu['generateursDEtal'];
  return {
    appliers,
    annonces: disjointes('annonces', combatFlow.annonces, interlude.annonces, inspectionDeLEtal.annonces, portFlow.annonces, landMarketFlow.annonces, lieuFlow.annonces),
    plis: disjointes('plis', combatFlow.plis),
    critiques: disjointes('critiques', combatFlow.critiques),
    tempsForts: disjointes('tempsForts', combatFlow.tempsForts),
    politiquesDeGarde: disjointes('politiquesDeGarde', combatFlow.politiquesDeGarde, corruptionFlow.politiquesDeGarde),
    reglesDeSucces: disjointes('reglesDeSucces', voyageEnMer.reglesDeSucces),
    issuesDeTestEtendu: disjointes('issuesDeTestEtendu', seaActivities.issuesDeTestEtendu, voyageEnMer.issuesDeTestEtendu, reparationFlow.issuesDeTestEtendu, ecritureDeParchemin.issuesDeTestEtendu, prismeDePouvoir.issuesDeTestEtendu, evasionFlow.issuesDeTestEtendu, effets.issuesDeTestEtendu, verrous.issuesDeTestEtendu, rituelFlow.issuesDeTestEtendu),
    tablesTirables: disjointes('tablesTirables', combatFlow.tablesTirables),
    famillesTirables: [
      ...airVoyageFlow.famillesTirables,
      ...effets.famillesTirables,
      ...combatFlow.famillesTirables,
      ...corruptionFlow.famillesTirables,
      ...creationEnCours.famillesTirables,
      ...critiqueDeNavire.famillesTirables,
      ...incendieDeCoque.famillesTirables,
      ...integrite.famillesTirables,
      ...interlude.famillesTirables,
      ...intrigueFlow.famillesTirables,
      ...maladiesALaPorte.famillesTirables,
      ...massBattleFlow.famillesTirables,
      ...partyFlow.famillesTirables,
      ...rencontresDeVoyage.famillesTirables,
      ...restFlow.famillesTirables,
      ...riverVoyageFlow.famillesTirables,
      ...rumeursDeCommerce.famillesTirables,
      ...voyageEnMer.famillesTirables,
      ...sites.famillesTirables,
      ...tavernFlow.famillesTirables,
      ...etapesDuJour.famillesTirables,
      ...usureDArmure.famillesTirables,
    ],
    crochetsDeCombat: uniques('crochetsDeCombat', [...roundHooks.crochetsDeCombat, ...gages.crochetsDeCombat, ...deroute.crochetsDeCombat, ...integrite.crochetsDeCombat, ...grappins.crochetsDeCombat, ...plongee.crochetsDeCombat, ...pieceCoincee.crochetsDeCombat, ...navireOps.crochetsDeCombat, ...incendieDeCoque.crochetsDeCombat, ...objetsEnCombat.crochetsDeCombat]),
    modificateursDeTouche: uniques('modificateursDeTouche', hitModifiers.modificateursDeTouche),
    clotures,
    lancerLeSort: combatFlow.lancerLeSort,
    lancerLeSortGaranti: combatFlow.lancerLeSortGaranti,
    jouerLOccupant,
    jouerLaColereDuTest: combatFlow.jouerLaColereDuTest,
    jouerLeDeAuLieu: combatFlow.jouerLeDeAuLieu,
    projeterLaBeteHorsRencontre: laBeteHorsRencontre,
    apresToucheDeManoeuvre: combatFlow.apresToucheDeManoeuvre,
    sequences: disjointes('sequences', tavernFlow.sequences, poursuiteComplexe.sequences, poursuiteParObstacles.sequences, pursuitFlow.sequences) satisfies TablesDuJeu['sequences'],
    scoresDeSequence: sequenceCore.scoresDeSequence,
    departages: sequenceCore.departages,
    effetsDePot: sequenceCore.effetsDePot,
    lancers: sequenceCore.lancers,
    interruptionsDePeril: disjointes('interruptionsDePeril', travelFlow.interruptionsDePeril, voyageEnMer.interruptionsDePeril),
    generateursDEtal,
    gestes: gestesDuJeu(),
  } satisfies TablesDuJeu;
}

/** Gèle chaque table et leur conteneur : une table posée ne se mute jamais en place (une fixture de test
 *  se pose par `avecLesTables`). */
function gelees<T extends object>(tables: T): Readonly<T> {
  for (const table of Object.values(tables)) if (typeof table === 'object' && table) Object.freeze(table);
  return Object.freeze(tables);
}

let memo: TablesDuJeu | null = null;

/** Les tables du jeu, rassemblées et gelées à leur premier appel. */
export function tablesDuJeu(): TablesDuJeu {
  return (memo ??= gelees(assembler()));
}
