/**
 * Flux de combat (tour par tour) — module à part du store.
 * Fonctions (get,set) : combat, magie, IA, desengagement, effets. RNG via ./battleRng.
 */
import { libelleDeLEntite } from '../codex/mots/noms';
import { bandeDeFinDeCombat } from '../combatEndBands';
import { avecSigne } from '../../lib/avecSigne';
import { traitsPortes } from '../../engine/talentsPossedes';
import { nomDe } from '../../engine/nom';
import { chainStep } from '../enchainerEtape';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { PendingDeviation } from '../pendings/critique';
import type { BladeTrapFreeze } from '../pendings/gels';
import type { PendingMiscastStep } from '../pendings/incident';
import type { CascadeStep } from '../pendings/cascade';
import type { PendingCasseDArme } from '../pendings/suiteDuCoup';
import { CATEGORY_BY_SOURCE_KIND, type Combatant } from '../../engine/types';
import { journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait, type Applique } from '../../engine/faits';
import { DELTA_DIR8 } from '../../geometry/dir8';
import { persistHullWounds } from '../voyageEnMer/coque';
import { amortirLeCoup, toucheATrancher, armeADesarmer } from '../../engine/combat';
import { armePlusLongue } from '../../engine/engagement';
import { cleDeLaPriseResolue, clearGrapple, type IssueDEmpoignade } from '../../engine/grapple';
import { groupAdvantage } from '../../engine/advantagePool';
import { gagnerALOppose, spendableAdvantage } from './advantagePool';
import { dir8Schema } from '../../data/schemas/grammaire/valeurs/enums';
import { critTableSchema } from '../../data/schemas/grammaire/valeurs/plages';
import { hasBladeTrap } from '../../engine/qualities/dispatch';
import { jouerLAgression } from '../triggeredEffects';
import { consentir, rejouer } from '../infraction';
import { seuilAtteint } from '../../engine/traits/dispatch';
import { resolveFormula } from '../../engine/formule';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import { ouvrirLInvocation, purgeExpiredSummons } from '../summonFlow';
import { payerLaCharge, payerLUsage } from '../consumableFlow';
import { findArcaneTableById } from '../../data/schemas/catalogue/arcanePhenomena';
import { deDesVents, documentDesVents } from '../../data/schemas/catalogue/vents-tourbillonnants';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { critiqueDie } from '../../data/schemas/catalogue/criticals';
import { surmenageEncouru } from '../../engine/surmenage';
import { choixDeRelance } from '../surmenage';
import { rollMiscast, contrecoupALier, componentDowngrade, miscastTableRows, miscastDie, miscastTables } from '../../engine/miscast';
import { hydrateTR, estJete } from '../../engine/tests';
import { libelleDeLaCible } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { isStructure } from '../../engine/structures';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE } from '../../engine/structureCritical';
import { appliquerLeCritiqueDeStructure, debrisDeStructure, STRUCTURE_CRIT_TABLE } from './critiqueDeStructure';
import { structureCriticalsDie, tableDesCritiquesDeStructure } from '../../data/schemas/catalogue/structureCriticals';
import { actorIn, entreesDesFaits, inBattleId, porteurParId, coqueParId } from '../monde/combatants';
import { detruireLaPossession } from '../possessionsFlow';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { crochetDuSol, lacherAuSol } from '../objetsAuSol';
import { crochetsDeBlessure } from './perteHorsCoup';
import { isOutOfAction, retirerLEtat, COND, sansReactionAuxEtats, sortirDeLaRencontre, finDEffet } from '../../engine/conditions';
import { attaqueDeCle } from '../../engine/creatureAttacks';
import { relanceTenueDe } from '../../engine/relanceTenue';
import { consommerLaRelance, relanceGratuite } from '../../engine/activeFlags';
import { decorVise } from '../monde/decorVise';
import { varierLIndice } from '../../engine/talentEffects';
import { applyContraction } from '../../engine/disease';
import { resolveCritique, jeuDeCritique, critEntryCodexCategory, critTableRows } from '../../engine/critical';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { documentDesOups, oupsDie, oupsTable, tablesDIncidentDeTir } from '../../data/schemas/catalogue/oups';
import { issueDeTest } from '../../engine/issueDeTest';
import { TABLE_SALVE_MISFIRE } from '../../engine/artilleryMisfire';
import { artilleryMisfireDie } from '../../data/schemas/catalogue/artilleryMisfire';
import { rangeeADistance, rangeeDeDispersion } from '../../engine/scatter';
import { TIME_COST } from '../../engine/timeCost';
import { dayIndex } from '../../engine/clock';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { localisationTiree } from '../tablesDeLocalisation';
import { documentDesCritiquesDeStructure, porteLesIncidentsDeSalve, documentsDesCritiques } from '../../data/schemas/catalogue/documentsDeCombat';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { toBrass, fromBrass } from '../../engine/money';
import { partyMoneyTotal } from '../bourseFlow';
import { opPsy } from '../../engine/psych/opsPsy';
import { objetChargeDe, pouvoirDeLObjet } from '../../engine/consumables';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { drainPendingLog, revealPurpose } from '../effets/journal';
import { ctxRepris, lierLaSuite } from '../effets/ops';
import { nePeutPasDifferer, jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { appliquerLaRecuperation, issueDeLaRecuperation } from './recover';
import { runCombatFlow, issueDeLEtape } from './triggeredTest';
import { pousserSauvegarde } from './hitModifiers';
import { gratuiteDeLaPrise, payerLaGratuiteDeLaPrise, ciblesGagnees, resolveDistraire, resolveBattement } from '../combatManeuvers';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { pushStep, denouerLaRangee, oppositionDeLEtape, accueilDuMonde } from '../cascade';
import type { TableStepDef, CascadeApplier } from '../cascade';
import { idDansLaSequence, plusBas, choiceStep, pushDie, tableStep, stepDetail, participantsDuJet } from '../rollSeam';
import { avecLesDus } from '../maladiesALaPorte';
import type { BuiltCascadeStep } from '../stepBrand';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { entreeDeConsequencePerdue, entreeDEtapeDuSort, entreeDeGeste, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { herosPlaces } from '../compagnies';
import { armeDeLaCasse, demandesDeLaCasse, applyOups, CLE_INCIDENT_EVITE, INCIDENT_EVITE_KIND, faitsPrevusDeLOups } from './oups';
import { applyBladeTrap } from './piege';
import { jouerLApresCoup, tirerDeLaVolee } from './apresLeCoup';
import { appliquerLaFocalisation } from './tourDeLIA';
import { appliquerLaPerte } from './tirsPreventifs';
import { jouerLeDesarmer, faireTomber, saisirEnLAir, desarmer } from './desarmement';
import { lancerLeSortGaranti } from './lancement';
import { denouerLeCoupRetenu, commencerLaSerieSubie } from './porterLeCoup';
import {
  conclureLaConscience,
  reprendreApresSauvegarde,
  renvoyerLeCoup,
  solderLeCoup,
  infligerLeCritiqueSansTouche,
  imposerLeCritique,
  apresLeCritiqueDe,
  applyCoupCritiqueSec,
} from './critiquesDuCoup';
import { reprendreLeCoup, jouerLesTirsDeBordee, resolveDeviation } from './suiteDuCoup';
import { guiderLImpact, porterLImpact } from './impacts';
import { denouerLeContrecoup, jouerLaColereDuTest } from './contrecoupDuSort';
import {
  VISEE_KIND,
  RECHARGE_KIND,
  DISSIPATION_KIND,
  FRENESIE_KIND,
  FOCALISATION_KIND,
  APPROCHE_KIND,
  COURSE_KIND,
  appliquerLaRecharge,
  viser,
  appliquerLaFrenesie,
  appliquerLApproche,
  appliquerLaCourse,
  payerLesActions,
  reprendreLeClic,
  critiqueDeLaFocalisation,
} from './etapes';
import { appliquerLaChanson } from './chansonDeMarin';
import { CHANSON_KIND } from '../shipCrew';
import { PERTE_DE_FOCALISATION_KIND } from './focalisation';
import {
  CORPS_A_FRAPPER_KIND,
  RENONCER_A_LA_FRAPPE,
  porterLaFrappe,
  etapeDEmpoignade,
  GRAPPLE_SOURCE,
  resolveGrappleWin,
  laFuite,
  poserLeBrise,
  DONS_TUS,
} from './deplacement';
import {
  DECLARATION_DE_CONTRE_SORT_KIND,
  CONTRE_SORT_KIND,
  appliquerLaDissipation,
  appliquerLaDeclarationDeContreSort,
  appliquerLeContreSort,
  deImposeALaDissipation,
} from './contreSort';
import { mancheDeLEquipage, presse, compterLArret, saggrave, coutureDeLEquipage } from './equipage';
import {
  departagerLElan,
  ouvrirLaDispersion,
  etapeDeLArrivee,
  teleporterLeBatiment,
  teleporterLeDecor,
  choixDuDesarmer,
  directionsQuiDecalent,
  directionQuiEloigne,
} from './crochets';
import { jouerLInfluence, opsDeLAction, opDeLaSource, ecartsDeLEsquive, ecarterLEsquiveur } from './coup';
import { immuniseALaPeurDe, journaliserPsy, resolveCombatPsychRow, psychRowMeta } from './psychologie';
import { perdreToutLElan, applyAuContact } from './tourPilote';
import { glisseDeLaMain, confierLaSuiteDeLEtape, ouvrirLaSerieSubie, sortirDeLaSerieSubie } from './attaque';
import { manquerLActeHostile } from './protection';
import { castSpell, rendreLaTouche, etapeDeDissipation, poserLIncantationRetenue } from './incantation';
import { jouerLaManoeuvre, annulationDeMaladresse } from './passive';
import { jouerLeSouffle, checkBattleOver, completeFlee, cloreLaReprise } from './finDeCombat';
import { SUITES_DE_LA_LANGUE, jouerLaSuiteDeLaLangue, poursuivreLesFrappes, acheverLaTraction, jouerLApresToucheDeManoeuvre } from './gratuites';
import { remplirLeChargeurTire } from './chargeur';
import type { SuiteDeLaLangue } from './gratuites';
import { coupEnCours } from './defense';
import { refusDuDetourne } from './arme';
import {
  avecLaTouche,
  corpsDuRenvoi,
  coupDeLAmorti,
  toucheLocalisee,
  reprendreLeCritiqueSuspendu,
  instantaneAvantLeCoup,
  recueillirLaReprise,
  previewCritEntry,
  tableDeSeverite,
  finirLeCritique,
} from './critique';
import { METRES_PAR_UNITE, zoneAImpact, faitsDuGuidage, frappesParLImpact } from './zoneDuSort';
import {
  domaineDuContrecoup,
  miscastTableSpec,
  autresSujets,
  etapeDImparfaite,
  emitMiscastTriggered,
  reductionDImparfaite,
  pecheDuTirage,
  rangeeReduite,
  corruptionDuTirage,
} from './imparfaite';
import { conclureLInscription } from './lancer';
import { gonflerLeSort, retenirLAxe } from './tempeteDuSort';
import { windsModFromRoll } from '../../engine/windsOfMagic';
import type { CibleDeLaSerie } from './attaque';
import { reglerLIncantation } from '../etapeDIncantation';
import { traitsAgissants } from '../../engine/suspension';

/**
 * APPLIER d'une étape de la grappe d'une Maladresse ou d'une CASSE D'ARME (#1508 T3b-4) : le dé est tombé (lancé ou POSÉ),
 * qu'il soit lu en SEUIL (Sauvegarde Solide) ou en TABLE (Oups !, Incidents). Le dé rejoint les dés
 * de la grappe et le point d'application est RE-JOUÉ avec eux — c'est lui qui ouvre le dé suivant s'il
 * en reste un (patron de l'applier `operationsDe`), ou qui applique enfin la Maladresse / le Piège-lame.
 */
const appliquerLeDeDeLaCasse: CascadeApplier = (get, set, step, porteur) => {
  const casse = step.casse;
  if (!casse) return;
  const tirage = step.de?.result?.total ?? step.table?.result?.die;
  if (tirage == null) return; // aucun résultat sur l'étape : elle est ouverte, le goulot repassera
  // Porteur introuvable = conséquence PERDUE : elle se DIT (patron `sauvegarde`/`operationsDe`).
  if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  if (!armeDeLaCasse(get, casse)) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const des = new Map(casse.des);
  const [demande] = demandesDeLaCasse(get, casse);
  if (!demande) return; // la grappe a changé sous le dé : rien n'est appliqué au hasard
  des.set(demande.cle, tirage);
  if (casse.reprise.mode === 'piegeALame') {
    const defenseur = porteurParId(get(), casse.reprise.defenderId);
    if (!defenseur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    // Le seul dé du Piège-lame vient de tomber : l'application n'a plus rien à ouvrir — et si elle le
    // faisait, le fail-fast le dirait plutôt que de laisser la conséquence jouer devant un dé.
    nePeutPasDifferer(applyBladeTrap(get, set, defenseur, casse.reprise.bt, casse.reprise.net, des), 'reprise du dé de Sauvegarde Solide (Piège-lame)');
    return;
  }
  return reprendreLesOups(get, set, step, casse.reprise, des);
};

/** Rejoue la Maladresse `reprise` avec les dés `des` de sa grappe, puis, appliquée, l'après-coup du coup. LDB 14 l.21-34 */
function reprendreLesOups(get: Get, set: SetFn, step: CascadeStep, reprise: Extract<PendingCasseDArme['reprise'], { mode: 'oups' }>, des: Map<string, number>): ReturnType<CascadeApplier> {
  const c = porteurParId(get(), reprise.actorId);
  if (!c) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const issue = applyOups(get, set, c, reprise.weapon, reprise.maladresse, des, reprise.coup);
  // Les faits se nomment avant l'après-coup : il clôt parfois la série, et son membre d'équipage avec elle.
  const applique = issue === MAIN_RENDUE ? [] : entreesDesFaits(get(), issue.faits);
  // La Maladresse appliquée, l'APRÈS-COUP du coup reprend au temps que le dé avait suspendu.
  // Rien ne suit que la conclusion du dé de casse : un après-coup qui tient la main emporte sa queue.
  if (issue !== MAIN_RENDUE && reprise.coup) jouerFlowEntier(jouerLApresCoup(get, set, reprise.coup) ? MAIN_RENDUE : undefined);
  // La reprise a journalisé ces faits à son application (`applyOups`) : `dejaDites`.
  return applique.length ? { applique, dejaDites: true } : undefined;
}

/** Le Test qui ignore un Incident de tir est jeté : la Maladresse se rejoue avec son issue. VDM 21 l.96 */
const appliquerLIncidentEvite: CascadeApplier = (get, set, step) => {
  if (step.casse?.reprise.mode !== 'oups' || !estJete(step.result)) return;
  return reprendreLesOups(get, set, step, step.casse.reprise, new Map(step.casse.des).set(CLE_INCIDENT_EVITE, step.result.success ? 1 : 0));
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'mouvementDeFuite', 'sauvegarde', 'absorption', 'amortiDuCoup', 'cibleDuRenvoi', 'casseDArme', 'jetDeMaladresse', 'toucheDeMaladresse', INCIDENT_EVITE_KIND, 'deDuSort', 'sortAuHasard', 'epreuveDOption', 'deviation', 'tableDIncantationImparfaite', 'ventsDuLancement', 'deDuLieuAuLancement', 'axeDeLaTempete', 'drDeLaTempete', 'maladieDeFinDeCombat',
  'issueDuPiegeALame', 'piegeALame', 'psychologieDeCombat', 'nombreDAttaquesSubies', 'dispersionDe',
  'nombreDeLaVolee', 'tirsDuChargeur', 'cibleDeLaVolee', 'recuperationDeMunition', 'jetDeSecondeFrappe', 'deDePiece', 'critiqueDeStructure', 'debrisDeStructure',
  'localisationDuCoup', 'localisationDuCritiqueSansTouche', 'souffleDeSort', 'localisationDeCritique', 'imparfaiteAIgnorer', 'imparfaiteARelancer', 'maladresseAAnnuler', 'dissipationAImposer', 'reductionDImparfaite', 'saisieEnLAir', 'arriveeDuDecor', 'ecartDeLEsquive', VISEE_KIND, RECHARGE_KIND, DISSIPATION_KIND, FRENESIE_KIND, CHANSON_KIND, FOCALISATION_KIND, PERTE_DE_FOCALISATION_KIND, APPROCHE_KIND, COURSE_KIND, 'liberation', 'distraire', 'intimider', 'desarmer', 'issueDuDesarmer', 'directionDuDesarmer', 'guidageDeLImpact', 'pointDImpact', 'battement', 'protection', 'mainEnsanglantee', 'pointage', 'manoeuvre', 'auContact', 'issueDAuContact', 'suiteDeLaLangue', CORPS_A_FRAPPER_KIND, 'ouvertureDEmpoignade', 'empoignade', 'issueDEmpoignade', DECLARATION_DE_CONTRE_SORT_KIND, CONTRE_SORT_KIND, 'destinDeLaSurvivante',
] as const;
/** Les genres d'étape à pli que ce module déclare (table `plis`). */
export const PLIS = ['deviation'] as const satisfies readonly (typeof GENRES_D_ETAPE)[number][];
/** Les genres d'étape dont le jet peut être critique que ce module déclare (table `critiques`). */
export const CRITIQUES = [FOCALISATION_KIND] as const satisfies readonly (typeof GENRES_D_ETAPE)[number][];
/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['incantation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [RECHARGE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaRecharge(get, set, { ...step, result: step.result }) } : {}),
    // CRB 036 l.175
    [VISEE_KIND]: (get, set, step, tireur) => {
      const cible = tireur && step.chosen !== undefined ? inBattleId(get().battle, String(step.chosen)) : undefined;
      if (tireur && cible) viser(get, set, tireur, cible);
    },
    [DISSIPATION_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaDissipation(get, set, { ...step, result: step.result }) } : {}),
    [FRENESIE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaFrenesie(get, set, { ...step, result: step.result }) } : {}),
    [CHANSON_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaChanson(get, set, { ...step, result: step.result }) } : {}),
    [FOCALISATION_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaFocalisation(get, set, { ...step, result: step.result }) } : {}),
    [PERTE_DE_FOCALISATION_KIND]: (get, set, step) => (step.de?.result ? { applique: appliquerLaPerte(get, set, step, step.de.result.total) } : {}),
    [APPROCHE_KIND]: (get, set, step) => {
      if (estJete(step.result)) appliquerLApproche(get, set, { ...step, result: step.result });
      return {};
    },
    [COURSE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaCourse(get, set, { ...step, result: step.result }), dejaDites: true } : {}),
    // L'État `meta.etat` retiré (`issueDeLaRecuperation`), puis l'Action du testeur (`payerLesActions`). LDB 16 l.66, l.84 ;
    // ZI 13 l.51. L'État d'un véhicule (`meta.hullId`) est levé par son équipage ; en voyage, une manche suit l'autre.
    liberation: (get, set, step, hero) => {
      const coqueId = step.meta?.hullId;
      const porteur = garanti(coqueId === undefined ? hero : coqueParId(get(), coqueId), step.id, 'porteur de la récupération');
      if (step.couture) return mancheDeLEquipage(get, set, porteur, step.meta ?? {});
      const etat = garanti(step.meta?.etat, step.id, 'État de l’étape');
      if (!get().battle && !step.meta?.auRound && presse(etat, get().catalogue)) compterLArret(get, set, porteur, TIME_COST.combatRound);
      const bande = step.participants?.flatMap((p) => (p.result ? appliquerLaRecuperation(get, set, porteur, etat, { success: p.result.success, netSL: Math.max(0, p.result.sl) * (p.meta?.hommes ?? 1) }, step.meta?.source) : []));
      if (!bande && !estJete(step.result)) return {};
      const applique = bande ?? issueDeLaRecuperation(get, set, porteur, { ...step, result: garanti(estJete(step.result) ? step.result : undefined, step.id, 'jet de la récupération') });
      if (get().battle || coqueId === undefined) return { applique: [...applique, ...payerLesActions(get, set, [garanti(step.actorId, step.id, 'testeur'), ...participantsDuJet(step)], step.meta?.source)] };
      persistHullWounds(get, set);
      const { catalogue, travelPlan } = get();
      if (step.meta?.auRound || !presse(etat, catalogue)) return { applique };
      const { arretDuJour = { minutes: 0, perdues: 0, essais: 0 } } = travelPlan ?? {};
      if (travelPlan && !saggrave(etat, catalogue)) set({ travelPlan: { ...travelPlan, arretDuJour: { ...arretDuJour, essais: arretDuJour.essais + 1 } } });
      const { apresSuite, ...meta } = step.meta ?? {};
      return { applique, suite: [{ verbe: 'secourirLaCoque', meta: { ...meta, etat: undefined, rounds: 1 } }, ...(apresSuite ?? [])] };
    },
    // `resolveDistraire` sur le verdict de l'opposition figée (`meta.opposed`), puis le coût de l'action (`payerLesActions`).
    // LDB 10 l.362 ; CRB 021 l.199
    distraire: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du Distraire');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur du Distraire');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire du Distraire');
      const sortie = resolveDistraire(get, set, mover, foe, step.result.success);
      set(touchActors(get()));
      return { applique: [...sortie, ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)] };
    },
    // L'élan au verdict de l'opposition figée (`departagerLElan`), la conséquence d'une victoire (`jouerLeDesarmer`), puis
    // le coût de l'action (`payerLesActions`). LDB 10 l.304 ; LDB 12 l.160 ; LDB 14 l.206, l.217
    desarmer: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du Désarmer');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur du Désarmer');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire du Désarmer');
      const elan = departagerLElan(get, mover, foe, step.result).map((e) => e.entree);
      const arme = step.result.success ? armeADesarmer(foe, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue) : undefined;
      const marge = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition du Désarmer').netSL;
      const issue = arme ? jouerLeDesarmer(get, set, mover, foe, arme, marge) : { applique: [] };
      return { applique: [...elan, ...issue.applique, ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)], ...(issue.insert ? { insert: issue.insert } : {}) };
    },
    epreuveDOption: (_get, set, step) => {
      const cle = step.meta?.optionDuSort;
      const { result } = step;
      if (!cle || !estJete(result)) return;
      reglerLIncantation(set, (pc) => ({ epreuvesDesOptions: { ...pc.epreuvesDesOptions, [cle]: result.success } }));
      return { applique: [] };
    },
    // Un dé d'un Sort (`pousserLeDeDuSort`) : l'incantation figée le retient, le lancer garanti reprend. VDM 33 l.72 ; HEPG 42 l.163
    deDuSort: (get, set, step) => {
      const de = step.de?.result?.total;
      const cle = step.meta?.cleDuDe;
      if (de === undefined || cle === undefined) return;
      const lancer = step.meta?.sortGaranti;
      if (!lancer) {
        reglerLIncantation(set, (pc) => ({ desDuSort: { ...pc.desDuSort, [cle]: de } }));
        return { applique: [] };
      }
      const caster = garanti(porteurParId(get(), lancer.casterId), step.id, 'lanceur du Sort garanti');
      const target = garanti(porteurParId(get(), lancer.targetId), step.id, 'cible du Sort garanti');
      return { applique: lancerLeSortGaranti(get, set, caster, target, lancer.spellId, { ...lancer.des, [cle]: de }) };
    },
    // TT 11 l.70
    sortAuHasard: (get, set, step, caster) => {
      const de = step.de?.result?.total;
      if (de === undefined || !caster) return;
      const cible = actorIn(get(), garanti(step.meta?.candidats?.[de - 1], step.id, 'cible tirée'));
      if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      return { applique: lancerLeSortGaranti(get, set, caster, cible, garanti(step.meta?.sort, step.id, 'Sort de l’étape')) };
    },
    // L'issue de la règle de l'action (`rule`) au DR net de l'opposition figée, sur les cibles qu'il gagne (`ciblesGagnees`) :
    // la Peur (`peurInfligee`), de sa cause, de qui ne l'ignore pas (`immuniseALaPeurDe`), ou l'influence
    // (`ciblesDetournees`, `jouerLInfluence`) ; l'Avantage du gagnant et les pertes du perdant ; puis l'Action
    // (`payerLesActions`). LDB 09 l.105-108, l.204, l.217-219, l.273, l.287 ; LDB 12 l.160 ; LDB 14 l.206, l.217 ; LDB 85 l.179 ; CRB 037 l.33-35 ; CRB 041 l.17
    intimider: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat d’Intimider');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur d’Intimider');
      const opposant = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'opposant d’Intimider');
      const cat = get().catalogue;
      const net = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition d’Intimider').netSL;
      const action = garanti(entreeDe('actions', garanti(step.meta?.source, step.id, 'action d’Intimider').id, cat), step.id, 'action d’Intimider');
      const regle = garanti(entreeDe('regles', garanti(action.rule, action.id, 'règle de l’action').id, cat), step.id, 'règle d’Intimider');
      const visees = garanti(step.meta?.cibles, step.id, 'cibles d’Intimider').flatMap((id) => inBattleId(battle, id) ?? []);
      const { statuQuo, success } = step.result;
      const cibles = success ? ciblesGagnees(action.id, visees, mover, net, cat) : [];
      const poses = regle.ciblesDetournees ? jouerLInfluence(get, battle, mover, action.id, cibles, statuQuo ? 'statuQuo' : success ? 'gagne' : 'perdu')
        : opsDeLAction(get, battle, cibles.filter((c) => !immuniseALaPeurDe(battle, c, mover, cat)),
          opPsy.peurInfligee(garanti(regle.peurInfligee, step.id, 'Peur d’Intimider'), mover.id, net, action.id), mover, action.id);
      const [gagnant, perdant] = success ? [mover, opposant] : [opposant, mover];
      const gain = statuQuo ? null : gagnerALOppose(get, gagnant, mover, 'testOpposeGagne');
      const pertes = statuQuo || groupAdvantage(cat) ? [] : perdreToutLElan(perdant, 'opposeDeMeleePerdu', cat);
      set(touchActors(get()));
      return { applique: [...poses, ...(gain ? [entreeDeFait(gagnant, gain, { entite: { kind: 'action', id: action.id } })] : []), ...pertes.map((e) => e.entree), ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)] };
    },
    // `resolveBattement` au Test jeté, puis l'Action (`payerLesActions`). LDB 10 l.103 ; AA 86 l.17
    battement: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du Battement');
      const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant du Battement');
      const foe = garanti(inBattleId(battle, step.meta?.adversaire), step.id, 'adversaire du Battement');
      const issue = resolveBattement(get, foe, step.result);
      set(touchActors(get()));
      return { applique: [...issue, ...payerLesActions(get, set, [attaquant.id, ...participantsDuJet(step)], step.meta?.source)] };
    },
    // AA 46 l.49
    mainEnsanglantee: (get, set, step) => {
      const { mainGatee, coupRetenu } = step.meta ?? {};
      if (!mainGatee || !coupRetenu || !estJete(step.result)) return {};
      const porteur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'porteur de la main ensanglantée');
      const glisse = step.result.success ? undefined : glisseDeLaMain(get, set, porteur, mainGatee);
      if (glisse) {
        journaliser(get, set, glisse.lignes, 'detail', { actorId: porteur.id });
        set(touchActors(get()));
        bus.emit(EVT.SCENE_DIRTY);
      }
      const suite = denouerLeCoupRetenu(get, set, step, porteur, !glisse || glisse.tient);
      return glisse ? { applique: glisse.lignes, dejaDites: true, ...suite } : suite;
    },
    // DPG 27 l.133
    pointage: (get, set, step) => {
      const { armePointee, malusParDR, coupRetenu } = step.meta ?? {};
      if (!armePointee || malusParDR === undefined || !coupRetenu || !estJete(step.result)) return {};
      const tireur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'tireur qui pointe');
      const { success, sl } = step.result;
      tireur.pointage = success || sl >= 0 ? undefined : { arme: armePointee, mod: malusParDR * -sl };
      return denouerLeCoupRetenu(get, set, step, tireur, true);
    },
    // Réussi, le coup retenu part (`rendreLeCoup`), ou l'attaque déclarée sur la cible bénie reprend par son clic, au
    // siège de l'attaquant, la garde franchie (`wardCleared`), une fois l'étape close (`chainStep`) ; raté, rien n'est
    // consommé. LDB 41 l.142
    protection: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const { success } = step.result;
      if (step.meta?.consentements) {
        const { geste, coupRetenu } = step.meta;
        const auteur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'auteur du geste gardé');
        conclureLaConscience(get, set, auteur, step.meta, success);
        const suite = coupRetenu ? denouerLeCoupRetenu(get, set, step, auteur, success) : {};
        if (geste && success) chainStep(get, () => rejouer(get, set, auteur.id, geste));
        return { applique: drainPendingLog(get, set).map((e) => e.entree), ...suite };
      }
      const applique = success ? [] : manquerLActeHostile(get, set, step);
      if (step.meta?.coupRetenu) {
        const assaillant = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'assaillant de la Protection');
        return { applique, ...denouerLeCoupRetenu(get, set, step, assaillant, success) };
      }
      const battle = garanti(get().battle, step.id, 'combat de la Protection');
      const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant de la Protection');
      const cible = garanti(inBattleId(battle, step.meta?.adversaire), step.id, 'cible de la Protection');
      const intentionId = step.meta?.intentionId;
      const sort = step.meta?.sortRetenu;
      if (sort?.enZone) {
        reglerLIncantation(set, (pc) => ({ gardes: { ...pc.gardes, [cible.id]: success } }));
        return { applique };
      }
      const opts = { confirm: true, skipMountChoice: true, wardCleared: true, ...(intentionId === undefined ? {} : { intentionId }) };
      if (success) reprendreLeClic(get, attaquant.id, () => (sort ? castSpell(get, set, attaquant, cible, sort.spellId, null, sort.supportUid, undefined, sort.libre, true) : get().cliquerLeCombattant(cible.id, opts)));
      return { applique };
    },
    // La manœuvre au Test jeté de l'attaquant, l'Avantage `meta.avantage` dépensé. LDB 85 l.290, l.318 ; CRB 115 l.374
    manoeuvre: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const cat = get().catalogue;
      const battle = garanti(get().battle, step.id, 'combat de la manœuvre');
      const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant de la manœuvre');
      const a = garanti(attaqueDeCle(traitsPortes(attaquant, cat), garanti(step.meta?.attaque, step.id, 'manœuvre'), cat, attaquant), step.id, 'manœuvre de l’attaquant');
      jouerLaManoeuvre(get, set, garanti(step.meta?.passe, step.id, 'laissez-passer de la manœuvre'), attaquant, a, hydrateTR(step.result, cat), garanti(step.meta?.avantage, step.id, 'Avantage engagé'), typeof step.meta?.cible === 'string' ? inBattleId(battle, step.meta.cible) : undefined);
      return {};
    },
    // LDB 47 l.505 ; LDB 51 l.17 ; LDB 85 l.318
    souffleDeSort: (get, set, step) => {
      const souffle = step.meta?.souffleDeSort;
      if (!souffle || !estJete(step.result)) return {};
      const cat = get().catalogue;
      const battle = garanti(get().battle, step.id, 'combat du Sort Souffle');
      const lanceur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'lanceur du Sort Souffle');
      jouerLeSouffle(get, set, lanceur, souffle, hydrateTR(step.result, cat));
      return {};
    },
    // L'Avantage du vainqueur et les pertes du vaincu, l'Action (`payerLesActions`), puis l'issue : la réussite insère le
    // choix du vainqueur, l'échec le laisse à l'adversaire (`armePlusLongue`), l'égalité ne change rien. LDB 62 l.174 ;
    // LDB 12 l.160 ; LDB 14 l.206, l.217 ; CRB 037 l.11, l.17 ; AA 84 l.41-43
    auContact: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat d’Au contact');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur d’Au contact');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire d’Au contact');
      const ok = step.result.success;
      const [armeDuMeneur, armeAdverse] = [mover, foe].map((c) => c.weapons.find((w) => w.type === 'melee'));
      const applique = [...departagerLElan(get, mover, foe, step.result).map((e) => e.entree), ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source), ...jouerLAgression(get, set, garanti(step.meta?.passe, step.id, 'laissez-passer d’Au contact'), mover, foe)];
      if (step.result.statuQuo) return { applique: [...applique, applyAuContact(get, set, mover, foe, null)] };
      if (!ok) return { applique: [...applique, applyAuContact(get, set, foe, mover, armePlusLongue(armeDuMeneur, armeAdverse) ? 'contact' : 'normal')] };
      const choix = choiceStep({
        id: idDansLaSequence(get, 'issueDAuContact'), kind: 'issueDAuContact', label: tr('fenetre.auContact'), actorId: mover.id,
        options: (['normal', 'contact'] as const).map((key) => ({ key, label: tr(`valeur.${key}`) })),
        defaultChoice: armePlusLongue(armeAdverse, armeDuMeneur) ? 'contact' : 'normal',
        stakeRule: { category: 'regles', id: 'au-contact' }, meta: { source: step.meta?.source, adversaire: foe.id },
      });
      return { applique, ...(choix ? { insert: [choix] } : {}) };
    },
    // Le choix du vainqueur d'Au contact. LDB 62 l.174
    issueDAuContact: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat d’Au contact');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'vainqueur d’Au contact');
      const foe = garanti(inBattleId(battle, step.meta?.adversaire), step.id, 'adversaire d’Au contact');
      return { applique: [applyAuContact(get, set, mover, foe, step.chosen === 'contact' ? 'contact' : 'normal')] };
    },
    // La suite que la créature choisit après la touche de sa Langue. LDB 85 l.213 ; CRB 115 l.328
    suiteDeLaLangue: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat de la Langue préhensile');
      const porteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'créature à la Langue préhensile');
      const cible = garanti(inBattleId(battle, String(step.meta?.cible)), step.id, 'cible de la Langue préhensile');
      const suite = SUITES_DE_LA_LANGUE.find((s) => s === step.chosen) ?? garanti(step.defaultChoice as SuiteDeLaLangue | undefined, step.id, 'suite de la Langue préhensile');
      return { applique: jouerLaSuiteDeLaLangue(get, set, porteur, String(step.meta?.membre), cible, suite) };
    },
    // Le corps que frappe son auteur, ou rien. SWC 05 l.141
    [CORPS_A_FRAPPER_KIND]: (get, set, step) => {
      const frappeur = garanti(inBattleId(garanti(get().battle, step.id, 'combat de la frappe accordée'), step.actorId ?? ''), step.id, 'frappeur');
      const choisi = garanti(step.chosen ?? step.defaultChoice, step.id, 'corps à frapper');
      if (choisi !== RENONCER_A_LA_FRAPPE) porterLaFrappe(get, set, frappeur, garanti(step.meta?.frappe, step.id, 'frappe accordée'), choisi);
      return { applique: drainPendingLog(get, set).map((e) => e.entree), ...confierLaSuiteDeLEtape(set, step, coupEnCours(get()) ? MAIN_RENDUE : undefined) };
    },
    // Le choix d'ouverture : le Test inséré, ou briser, sans l'Action. LDB 14 l.159
    ouvertureDEmpoignade: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
      const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'Empoigné qui agit');
      const foe = garanti(inBattleId(battle, step.meta?.adversaire), step.id, 'partenaire d’Empoignade');
      if (step.chosen === 'tester') {
        const test = etapeDEmpoignade(get, garanti(step.meta?.passe, step.id, 'laissez-passer d’Empoignade'), actor, foe, typeof step.meta?.membre === 'string' ? step.meta.membre : undefined);
        return test ? { insert: [test] } : {};
      }
      clearGrapple(actor, foe);
      const sortie = retirerLEtat(actor, COND.empetre, 'tous', get().catalogue);
      sortie.push(...purgeExpiredSummons(get, set, battle, battle.round));
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      return { applique: [entreeDeGeste({ id: actor.id, nom: nomDe(actor) }, { verbe: 'briserLEmpoignade', cible: { id: foe.id, nom: nomDe(foe) } }), ...sortie] };
    },
    // Le prix du Test (la gratuite `membre`, sinon `payerLesActions`), la prise résolue ce tour (`cleDeLaPriseResolue`),
    // l'Avantage du vainqueur et les pertes du vaincu, puis l'issue : la réussite insère le choix du vainqueur, l'égalité ne change rien. LDB 14 l.159, l.165, l.206,
    // l.217 ; LDB 12 l.160 ; LDB 85 l.405 ; AA 84 l.41-43 ; CRB 037 l.11
    empoignade: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const cat = get().catalogue;
      const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
      const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'Empoigné qui agit');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'partenaire d’Empoignade');
      const membre = step.meta?.membre;
      const gratuite = membre ? gratuiteDeLaPrise(get().scene, battle, actor, foe, cat) : undefined;
      if (gratuite) payerLaGratuiteDeLaPrise(get, set, actor, gratuite);
      const applique: Applique = membre ? [] : payerLesActions(get, set, [actor.id, ...participantsDuJet(step)], step.meta?.source);
      if (membre) set({ battle: { ...get().battle!, action: null } });
      actor.freeAttacksThisTurn = { ...actor.freeAttacksThisTurn, [cleDeLaPriseResolue(foe)]: 1 };
      const { statuQuo, success } = step.result;
      const [gagnant, perdant] = success ? [actor, foe] : [foe, actor];
      const gain = statuQuo ? null : gagnerALOppose(get, gagnant, actor, 'testOpposeGagne');
      const pertes = statuQuo || groupAdvantage(cat) ? [] : perdreToutLElan(perdant, 'opposeDeMeleePerdu', cat);
      const paye = [...applique, ...jouerLAgression(get, set, garanti(step.meta?.passe, step.id, 'laissez-passer d’Empoignade'), actor, foe), ...(gain ? [entreeDeFait(gagnant, gain, { entite: GRAPPLE_SOURCE })] : []), ...pertes.map((e) => e.entree)];
      if (statuQuo || !success) return { applique: paye };
      const detourne = refusDuDetourne(get, actor, foe); // LDB 09 l.219
      const duTrait = detourne ? [] : traitsAgissants(actor).flatMap((t) => entreeDe('traits', t.id, cat)?.capabilities?.issuesDEmpoignade ?? []);
      const issues: readonly IssueDEmpoignade[] = duTrait.length ? duTrait : ['degats', 'empetrer', 'liberer'];
      const choix = choiceStep({
        id: idDansLaSequence(get, 'issueDEmpoignade'), kind: 'issueDEmpoignade', label: tr('fenetre.empoignade'), actorId: actor.id,
        options: issues.map((key) => ({ key, label: tr(`valeur.${key}`), ...(detourne && key !== 'liberer' ? { refus: detourne } : {}) })),
        defaultChoice: detourne ? 'liberer' : issues[0],
        stakeRule: { category: 'regles', id: GRAPPLE_SOURCE.id },
        meta: { source: GRAPPLE_SOURCE, adversaire: foe.id, issue: issueDeLEtape(step, step.result, cat), jetDeForce: step.result.roll },
      });
      return { applique: paye, ...(choix ? { insert: [choix] } : {}) };
    },
    // L'issue choisie par le vainqueur (`resolveGrappleWin`). LDB 14 l.159
    issueDEmpoignade: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
      const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'vainqueur d’Empoignade');
      const foe = garanti(inBattleId(battle, step.meta?.adversaire), step.id, 'partenaire d’Empoignade');
      const mode = garanti(step.chosen, step.id, 'issue d’Empoignade') as IssueDEmpoignade; // `key ∈ options` : `setCascadeChoice`
      const applique = resolveGrappleWin(actor, foe, mode, garanti(step.meta?.issue, step.id, 'issue du Test d’Empoignade'), garanti(step.meta?.jetDeForce, step.id, 'jet de l’Empoignade'), get().forgerUnId, get().catalogue, { ...crochetsDeBlessure(get, set), ...crochetDuSol(get, set) });
      applique.push(...purgeExpiredSummons(get, set, battle, battle.round));
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      checkBattleOver(get, set);
      return { applique };
    },
    [DECLARATION_DE_CONTRE_SORT_KIND]: (get, set, step) => {
      appliquerLaDeclarationDeContreSort(get, set, step);
      return {};
    },
    [CONTRE_SORT_KIND]: (get, set, step) => {
      appliquerLeContreSort(get, set, step);
      return {};
    },
    /** Étape de reprise « fuite » : la Déviation Critique du coup dans le dos a SUSPENDU l'application ; une
     *  fois le Critique tranché (Dévier/Subir), la fuite se complète ICI — jamais avant (LDB 15 l.68). */
    mouvementDeFuite: (get, set, step) => {
      const f = step.fuite;
      const brise = f ? completeFlee(get, set, f.moverId, f.foeId, f.broken) : [];
      return brise.length ? { applique: brise, dejaDites: true } : undefined;
    },
    /**
     * APPLIER de l'étape de SAUVEGARDE (#1508) : le dé est tombé (lancé ou POSÉ), lu par `seuilAtteint`.
     *  - RATÉ et un seuil reste → le dé suivant de la grappe s'ouvre (patron `ouvrirDesDOps`) ;
     *  - sinon → la suite du coup RÉ-ENTRE à son site d'origine avec la sauvegarde décidée, jamais une
     *    application parallèle (patron de l'applier `deviation`, qui rejoue `applyAttackResult`).
     */
    sauvegarde: (get, set, step, porteur) => {
      const ws = step.wardSave;
      if (!ws || !step.de?.result) return;
      // Porteur introuvable = conséquence PERDUE : elle se DIT (patron `operationsDe`/`chuteDe`).
      if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const sauve = seuilAtteint(ws.seuils[0], step.de.result.total);
      const reste = ws.seuils.slice(1);
      if (!sauve && reste.length) {
        pousserSauvegarde(set, porteur.id, reste, ws.suite);
        return;
      }
      const suites: EntreeDuJournal[] = [];
      if (sauve) emitCombatEvent('onSauvegarde', { get, set, battle: get().battle, self: porteur, audience: [porteur], sink: (e) => suites.push(e) }); // LDB 48 l.432
      return rendreLaTouche(step, () => ({ applique: [...suites, ...reprendreApresSauvegarde(get, set, ws.suite, { sauvegarde: { sauve } })] }));
    },
    /** L'objet qui absorbe se décharge, et la suite du coup RÉ-ENTRE à son site d'origine avec les Blessures retranchées.
     *  ADE II 21 l.479 */
    absorption: (get, set, step, porteur) => {
      const a = step.absorption;
      const total = step.de?.result?.total;
      if (!a || total == null) return;
      const objet = porteur?.items?.find((it) => it.uid === a.objet);
      if (!porteur || !objet) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const pouvoir = pouvoirDeLObjet(objet, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue);
      const suites = pouvoir ? payerLUsage(get, set, porteur, objet).suites : [];
      return rendreLaTouche(step, () => ({ applique: [...suites, ...reprendreApresSauvegarde(get, set, a.suite, { absorption: total })] }));
    },
    /** Le Test tombé amortit le coup, qui RÉ-ENTRE à son site d'origine ; réduit à 0 Dégât par lui, il est renvoyé
     *  (`renvoyerLeCoup`), sur un corps que tire un dé quand plusieurs s'offrent. VDM 69 l.50 */
    amortiDuCoup: (get, set, step, porteur) => {
      const a = step.meta?.amortiDuCoup;
      if (!a || !estJete(step.result)) return;
      const { op, suite } = a;
      const { attackerId, res, weapon } = coupDeLAmorti(suite);
      const assaillant = attackerId === null ? undefined : porteurParId(get(), attackerId);
      if (!porteur || !assaillant) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const cat = get().catalogue;
      const issue = issueDeTest(step.result, { requis: 0 }, cat);
      const retires = issue.reussi ? resolveFormula(op.amount, porteur, undefined, undefined, undefined, undefined, undefined, { issue }, cat) : 0;
      const amorti = amortirLeCoup(res, retires, weapon, assaillant, porteur, cat);
      if (!op.renvoi || amorti.damage) return { applique: reprendreApresSauvegarde(get, set, avecLaTouche(suite, amorti), {}) };
      const corps = corpsDuRenvoi(get(), porteur, assaillant, weapon);
      if (corps.length < 2) return { applique: renvoyerLeCoup(get, set, { suite, amorti }, assaillant, corps[0]) };
      pushDie(set, {
        id: `cibleDuRenvoi-${porteur.id}`, kind: 'cibleDuRenvoi', icon: 'journal/critique', label: tr('step.cibleDuRenvoi'), spec: { n: 1, sides: corps.length }, actorId: porteur.id,
        meta: { renvoiDuCoup: { suite, amorti, corps: corps.map((c) => c.id) } },
      }, revealPurpose('sequence', false));
      return { applique: [] };
    },
    cibleDuRenvoi: (get, set, step) => {
      const r = step.meta?.renvoiDuCoup;
      if (!r || !step.de?.result) return;
      const { attackerId } = coupDeLAmorti(r.suite);
      const assaillant = attackerId === null ? undefined : porteurParId(get(), attackerId);
      if (!assaillant) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      return { applique: renvoyerLeCoup(get, set, r, assaillant, porteurParId(get(), r.corps[step.de.result.total - 1])) };
    },
    casseDArme: appliquerLeDeDeLaCasse,
    toucheDeMaladresse: appliquerLeDeDeLaCasse,
    jetDeMaladresse: appliquerLeDeDeLaCasse,
    [INCIDENT_EVITE_KIND]: appliquerLIncidentEvite,
    /** Le dé de direction de la Dispersion est tombé : la rangée qui décale ouvre le dé de distance, sinon ce qui tombe se
     *  pose ; le dé de distance tombé, borné au plafond, pose ce qui tombe. LDB 14 l.140-149 ; CRB 021 l.195 */
    dispersionDe: (get, set, step) => {
      const d = step.meta?.dispersion;
      if (!d || !step.de?.result) return;
      const total = step.de.result.total;
      if (d.direction !== undefined) faireTomber(get, set, d, d.direction, Math.min(total * METRES_PAR_UNITE[d.unite], d.plafondM ?? Infinity));
      else if (!rangeeADistance(rangeeDeDispersion(total, get().catalogue))) {
        // Un impact dévie toujours, un occupant est toujours rejeté, un errant marche : la rangée sans direction se rejette. CRB 071 l.239, l.319 ; VDM 51 l.107
        if (d.chute.genre === 'impact' || d.chute.genre === 'eruption' || d.chute.genre === 'errance') ouvrirLaDispersion(set, d, get().catalogue);
        else faireTomber(get, set, d, total, 0);
      }
      else if (d.distancePosee !== undefined) faireTomber(get, set, d, total, d.distancePosee * METRES_PAR_UNITE[d.unite]);
      else ouvrirLaDispersion(set, { ...d, direction: total }, get().catalogue);
      return { applique: [] };
    },
    /** L'Imparfaite Mineure est ignorée, et l'objet qui la piège se décharge ; sinon, ou l'objet perdu à la décision, elle se
     *  tire. L'écrit où le Sort s'inscrivait est achevé ou perdu avec elle. ADE II 21 l.448 ; VDM 74 l.27 */
    imparfaiteARelancer: (get, _set, step, caster) => {
      const ctx = step.incantationImparfaite;
      if (!ctx || !caster) return;
      const { catalogue } = get();
      const tenue = step.chosen === 'relancer' && !!relanceTenueDe(caster, 'imparfaite', undefined, catalogue);
      const rune = step.chosen === 'relancer' && !tenue ? relanceGratuite(caster, undefined, true, { domaine: domaineDuContrecoup(caster, ctx, catalogue) }) : undefined;
      const { jetImpose: _jet, tirageGarde: _garde, ...aNeuf } = ctx;
      const tirage = tableStep({ ...miscastTableSpec(caster, tenue ? { ...aNeuf, tirageGarde: true } : rune ? aNeuf : ctx, `${step.id}-table`, catalogue), meta: step.meta });
      return { ...(tirage ? { insert: [tirage], suite: [] } : {}), applique: rune && consommerLaRelance(caster, rune) ? [finDEffet(caster, rune)] : [] };
    },
    imparfaiteAIgnorer: (get, set, step, caster) => {
      const ctx = step.incantationImparfaite;
      if (!ctx || !caster || (step.chosen !== 'ignorer' && step.chosen !== 'subir')) return;
      const { catalogue, gameTime, campaignNarratif } = get();
      const charge = step.chosen === 'ignorer' ? objetChargeDe(caster, 'imparfaiteMineureIgnoree', objetDuNarratif(campaignNarratif, catalogue), gameTime, catalogue) : undefined;
      if (charge) {
        const suites = payerLaCharge(get, set, caster, charge);
        const applique: EntreeDuJournal[] = [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', ...(charge.pouvoir ? { par: charge.pouvoir.src } : {}) }), ...suites];
        if (ctx.inscription) conclureLInscription(caster, ctx.inscription, true, applique, catalogue);
        const sujets = autresSujets(caster, ctx.sujets);
        const pourEux = sujets?.length ? tableStep({ ...miscastTableSpec(caster, { ...ctx, sujets }, `${step.id}-table`, catalogue), meta: step.meta }) : undefined;
        return { applique, ...(pourEux ? { insert: [pourEux], suite: [] } : {}) };
      }
      const tirage = ctx.sortSubi ? undefined : etapeDImparfaite(get, caster, { ...miscastTableSpec(caster, ctx, `${step.id}-table`, catalogue), meta: step.meta });
      const applique = emitMiscastTriggered(get, set, caster, ctx.sort);
      if (ctx.sortSubi) applique.push(...lancerLeSortGaranti(get, set, caster, caster, ctx.sortSubi.id));
      if (ctx.inscription) conclureLInscription(caster, ctx.inscription, false, applique, catalogue);
      return { ...(tirage ? { insert: [tirage], suite: [] } : {}), applique };
    },
    /** La Maladresse est annulée contre la charge de l'arme, ou subie : la queue du coup reprend son temps. DPG 34 l.383 */
    maladresseAAnnuler: (get, set, step, porteur) => {
      const objet = [...(porteur?.items ?? []), porteur?.mannedPoste?.item].find((i) => i?.uid === step.meta?.objetMaladroit);
      const charge = step.chosen === 'annuler' && objet ? annulationDeMaladresse(get(), objet) : undefined;
      if (!charge || !porteur) return { applique: [] };
      const suites = payerLaCharge(get, set, porteur, charge);
      return { applique: [...suites, ...opDeLaSource(get, get().battle, [porteur], { op: 'maladresseIgnoree' }, porteur, charge.pouvoir?.src)] };
    },
    /** Le dé de la dissipation est imposé ou jeté : son Test s'insère. DPG 34 l.219, l.361 */
    dissipationAImposer: (get, _set, step, porteur) => {
      if (!porteur || (step.chosen !== 'jeter' && step.chosen !== 'imposer')) return;
      const impose = step.chosen === 'imposer' ? deImposeALaDissipation(get(), porteur, true)?.op.de : undefined;
      const { sort, lanceurDuSort, libelle, ni } = step.meta ?? {};
      const test = etapeDeDissipation(get, porteur, {
        spellId: garanti(sort, step.id, 'Sort à dissiper'), casterId: garanti(lanceurDuSort, step.id, 'lanceur du Sort'), label: garanti(libelle, step.id, 'libellé du Sort'), ni: garanti(ni, step.id, 'NI du Sort'),
      }, impose === undefined ? undefined : { impose });
      return test ? { insert: [test] } : undefined;
    },
    /** Le résultat de l'Imparfaite Mineure est réduit, ou gardé : son tirage se rejoue au même dé. CRB 021 l.342 */
    reductionDImparfaite: (get, _set, step, caster) => {
      const ctx = step.incantationImparfaite;
      if (!ctx || !caster || (step.chosen !== 'reduire' && step.chosen !== 'garder')) return;
      const { catalogue } = get();
      const reduction = step.chosen === 'reduire' ? reductionDImparfaite(caster, catalogue)?.valeur ?? 0 : 0;
      const tirage = tableStep({ ...miscastTableSpec(caster, { ...ctx, mod: (ctx.mod ?? 0) + reduction }, `${step.id}-table`, catalogue), meta: step.meta });
      return tirage ? { insert: [tirage], suite: [] } : {};
    },
    /** La saisie au vol de l'arme désarmée est décidée : saisie, l'arme va à l'attaquant contre son Momentum ; sinon, ou
     *  sans Momentum à la décision, elle vole. CRB 021 l.195 */
    saisieEnLAir: (get, set, step) => {
      const dz = step.meta?.desarmement;
      if (!dz || (step.chosen !== 'saisir' && step.chosen !== 'laisser')) return;
      const attaquant = porteurParId(get(), dz.attaquantId);
      const porteur = porteurParId(get(), dz.porteurId);
      if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const saisit = step.chosen === 'saisir' && spendableAdvantage(get().battle, attaquant) > 0;
      return { applique: saisit ? saisirEnLAir(get, set, attaquant, porteur, dz.arme) : desarmer(get, set, attaquant, porteur, dz.arme, 'chute') };
    },
    // VDM 51 l.165
    arriveeDuDecor: (get, set, step) => {
      const a = step.meta?.arriveeDuDecor, n = Number(step.chosen), { scene, catalogue: cat } = get();
      if (!a || !scene || step.chosen == null) return;
      if (a.dx === undefined) {
        const suite = etapeDeLArrivee(scene, `${step.id}-nord-sud`, garanti(step.actorId, step.id, 'lanceur qui place le décor'), { ...a, dx: n, ecarts: a.ecarts.filter(([dx]) => dx === n) });
        return { applique: [], ...(suite ? { insert: [suite] } : {}) };
      }
      const c = decorVise(scene, a.decorId, cat);
      if (c?.pos && a.ecarts.some(([, dy]) => dy === n)) (isStructure(c) ? teleporterLeBatiment : teleporterLeDecor)(get, set, c, { ...c.pos, x: c.pos.x + a.dx, y: c.pos.y + n });
      bus.emit(EVT.SCENE_DIRTY);
      return { applique: [] };
    },
    // LDB 18 l.53, l.55 ; AA 45 l.11
    localisationDuCoup: (get, set, step) => {
      const coup = step.meta?.coupALocaliser;
      if (!coup) return;
      const lieu = localisationTiree(step.table?.result?.id);
      // Le tirage qui tranche une touche de Projectile précède ses sauvegardes (`appliquerToucheDeProjectile`).
      const cible = porteurParId(get(), coup.targetId);
      const avantSauvegardes = coup.mode === 'projectile' && !!cible && toucheATrancher({ hit: !!coup.touche.mres.hit, critLocation: coup.touche.critLocation }, cible, get().catalogue);
      return rendreLaTouche(step, () => { reprendreLeCoup(get, set, coup.mode === 'sansJet' ? { ...coup, sansJet: toucheLocalisee(coup.sansJet, lieu) } : toucheLocalisee(coup, lieu), avantSauvegardes ? undefined : []); });
    },
    // LDB 14 l.3 ; LDB 18 l.53 ; LDB 46 l.30 ; CRB 038 l.51
    localisationDuCritiqueSansTouche: (get, set, step) => {
      const sec = step.meta?.critiqueSansTouche;
      if (!sec) return;
      const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
      const porteur = porteurParId(get(), step.actorId ?? '');
      const log: EntreeDuJournal[] = [];
      if (!porteur || porteur.dead) {
        solderLeCoup(get, set, avantLeCoup, log);
        return { applique: [...(porteur ? [] : [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')]), ...log] };
      }
      const auteur = sec.attackerId ? porteurParId(get(), sec.attackerId) : undefined;
      const issue = infligerLeCritiqueSansTouche(get, set, porteur, sec, localisationTiree(step.table?.result?.id), log, auteur, avantLeCoup);
      solderLeCoup(get, set, avantLeCoup, log);
      if (issue === MAIN_RENDUE) journaliser(get, set, log, 'critique', { actorId: sec.attackerId ?? '', targetId: porteur.id });
      else cloreLaReprise(get, set, porteur, log, sec.attackerId ?? '');
    },
    /** L'écart de l'Esquive est décidé : la case du sens choisi, relue à la décision. CRB 021 l.616 */
    ecartDeLEsquive: (get, set, step, esquiveur) => {
      const id = step.meta?.esquiveContreId;
      if (id === undefined || step.chosen === undefined) return;
      const attaquant = porteurParId(get(), id);
      if (!attaquant || !esquiveur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const choisi = ecartsDeLEsquive(get, attaquant, esquiveur).find(({ sens }) => sens === step.chosen);
      if (choisi) ecarterLEsquiveur(get, set, attaquant, esquiveur, choisi);
      return { applique: [] };
    },
    /** La distance de l'arme désarmée est choisie, ou sa saisie : saisie, elle va au vainqueur ; sinon, au palier de la
     *  direction, l'étape `directionDuDesarmer` la suit, et sans lui elle vole à cette distance dans une direction de la
     *  Dispersion. LDB 10 l.304 */
    // CRB 037 l.45 ; AA 85 l.56
    localisationDeCritique: (get, set, step) => {
      const porteur = porteurParId(get(), step.actorId ?? '');
      if (!porteur || porteur.dead) return {};
      const lieu = localisationTiree(step.table?.result?.id);
      const applique: Applique = [];
      imposerLeCritique(get, set, porteur, lieu, { severite: step.meta?.severite, entree: step.meta?.entree, sansFracture: step.meta?.sansFracture, illusion: step.meta?.illusion }, applique);
      return { applique };
    },
    /** La distance de l'arme désarmée est choisie, ou sa saisie : saisie, elle va au vainqueur ; sinon, au palier de la
     *  direction, l'étape `directionDuDesarmer` la suit, et sans lui elle vole à cette distance dans une direction de la
     *  Dispersion. LDB 10 l.304 */
    issueDuDesarmer: (get, set, step) => {
      const dz = step.meta?.desarmement;
      if (!dz || step.chosen === undefined) return;
      const attaquant = porteurParId(get(), dz.attaquantId);
      const porteur = porteurParId(get(), dz.porteurId);
      if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      if (step.chosen === 'saisir') return { applique: saisirEnLAir(get, set, attaquant, porteur, dz.arme) };
      const distance = Number(step.chosen);
      if (!choixDuDesarmer(attaquant, porteur, dz.arme, dz.marge ?? 0, get().catalogue).direction) return { applique: desarmer(get, set, attaquant, porteur, dz.arme, 'chute', { distancePosee: distance }) };
      const cat = get().catalogue;
      const direction = choiceStep({
        id: idDansLaSequence(get, 'directionDuDesarmer'), kind: 'directionDuDesarmer', label: tr('step.directionDuDesarmer', { item: dz.arme.label }), actorId: attaquant.id,
        options: directionsQuiDecalent(cat).map((n) => {
          const r = rangeeDeDispersion(n, cat);
          return { key: String(n), label: dataLabel(libelleDeValeur(dir8Schema, DELTA_DIR8[`${r.dx},${r.dy}`])) };
        }),
        defaultChoice: String(directionQuiEloigne(get, attaquant, porteur, distance)),
        meta: { desarmement: { ...dz, distance } },
      });
      return direction ? { insert: [direction] } : undefined;
    },
    // LDB 48 l.147-149 ; CRB 071 l.237-239
    guidageDeLImpact: (get, set, step) => {
      const zoneId = step.meta?.zoneDImpact;
      if (!zoneId || !estJete(step.result)) return;
      return { applique: [], ...guiderLImpact(get, set, step, zoneId, step.result.sl) };
    },
    // LDB 48 l.147 ; CRB 071 l.239
    pointDImpact: (get, set, step) => {
      const zone = zoneAImpact(get, step.meta?.zoneDImpact ?? '');
      if (!zone || step.chosen === undefined) return;
      const [x, y] = String(step.chosen).split(',').map(Number);
      const caster = inBattleId(get().battle, zone.impact.lancer.casterId);
      if (caster) consentir(caster, faitsDuGuidage(get, caster, zone, { x, y }, frappesParLImpact(get, zone, { x, y })), get().gameTime, get().catalogue);
      const signal = porterLImpact(get, set, zone.id, { x, y });
      return { applique: [], ...confierLaSuiteDeLEtape(set, step, signal) };
    },
    /** La direction de l'arme désarmée est choisie : elle tombe à la distance et dans la direction choisies. LDB 10 l.304 */
    directionDuDesarmer: (get, set, step) => {
      const dz = step.meta?.desarmement;
      if (!dz || dz.distance === undefined || step.chosen === undefined) return;
      const attaquant = porteurParId(get(), dz.attaquantId);
      const porteur = porteurParId(get(), dz.porteurId);
      if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      return { applique: desarmer(get, set, attaquant, porteur, dz.arme, 'chute', { distancePosee: dz.distance, direction: Number(step.chosen) }) };
    },
    /** Le dé `nombre` de l'op `attaquesSubies` est tombé (lancé ou POSÉ) : la série s'ouvre sur le héros de l'étape ou
     *  le membre de l'équipage de son `meta` (`ouvrirLaSerieSubie`) et garde la suite de l'étape. Héros
     *  introuvable = conséquence PERDUE : elle se DIT (patron `chuteDe`). */
    nombreDAttaquesSubies: (get, set, step, heros) => {
      const op = step.meta?.attaquesSubies?.[0];
      if (!op || !step.de?.result) return;
      const poste = step.meta?.posteDuMembre;
      const cible: CibleDeLaSerie | undefined = poste ? { poste } : heros && { heros };
      if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      ouvrirLaSerieSubie(get, set, cible, op, step.de.result.total, step.meta?.apresSuite);
      return { applique: [], suite: [] };
    },
    tirsDuChargeur: (get, _set, step, tireur) => ({ applique: remplirLeChargeurTire(get, tireur, step) }),
    /** Le nombre de projectiles de la volée est tombé, le tir compris : les autres se résolvent. ADE II 21 l.285 */
    nombreDeLaVolee: (get, set, step) => {
      const q = step.meta?.volee;
      if (!q || !step.de?.result) return;
      jouerFlowEntier(jouerLApresCoup(get, set, { ...q, suite: { ...q.suite, volee: { restantes: step.de.result.total - 1 } } }) ? MAIN_RENDUE : undefined);
      return { applique: [] };
    },
    /** Le jet de la 2ᵉ frappe est tombé : elle s'ouvre. LDB 10 l.769 */
    jetDeSecondeFrappe: (get, set, step) => {
      const { suite, ...q } = garanti(step.meta?.secondeFrappe, step.id, 'coup de la première frappe');
      const dualMain = { ...garanti(suite?.dualMain, step.id, 'seconde frappe déclarée'), jet: garanti(step.de?.result, step.id, 'jet de la seconde frappe').total };
      jouerFlowEntier(jouerLApresCoup(get, set, { ...q, suite: { ...suite, dualMain } }) ? MAIN_RENDUE : undefined);
      return { applique: [] };
    },
    /** Le dé de la première pièce est tombé : son coup part, les autres suivent. MDG 73 l.73 */
    deDePiece: (get, set, step) => {
      const { tirs: [tir, ...tirs], ...bordee } = garanti(step.meta?.bordee, step.id, 'bordée');
      jouerFlowEntier(jouerLesTirsDeBordee(get, set, { ...bordee, tirs: [{ ...tir, de: garanti(step.de?.result, step.id, 'dé de la pièce').total }, ...tirs] }) ? MAIN_RENDUE : undefined);
      return { applique: [] };
    },
    /** AA 77 l.20-35 */
    critiqueDeStructure: (get, set, step) => {
      const { structureId, auteurId, coup } = garanti(step.meta?.critiqueDeStructure, step.id, 'Critique de Structure');
      const structure = inBattleId(get().battle, structureId);
      if (!structure) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const avantLeCoup = instantaneAvantLeCoup(structure);
      const applique = appliquerLeCritiqueDeStructure(get, set, structure, garanti(step.table?.result, step.id, 'Critique tiré').die, auteurId ?? null);
      if (coup) apresLeCritiqueDe({ get, set, auteur: porteurParId(get(), auteurId ?? ''), cible: structure, lieu: coup.lieu, log: applique, ctx: coup.ctx, avantLeCoup })('subie', coup.origine);
      cloreLaReprise(get, set, structure, applique, auteurId ?? '');
      return { applique, dejaDites: true };
    },
    debrisDeStructure,
    /** La cible du projectile suivant de la volée est désignée. ADE II 21 l.285 */
    cibleDeLaVolee: (get, set, step) => {
      const q = step.meta?.volee;
      if (!q || step.chosen === undefined) return;
      const tireur = porteurParId(get(), q.attackerId);
      const cible = porteurParId(get(), step.chosen);
      if (!tireur || !cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      jouerFlowEntier(tirerDeLaVolee(get, set, tireur, cible, q) ? MAIN_RENDUE : undefined);
      return { applique: [] };
    },
    /** La munition retrouvée intacte gît à la case de la cible manquée. ADE II 21 l.276 */
    recuperationDeMunition: (get, set, step) => {
      const perdue = step.meta?.munitionPerdue;
      if (perdue && step.result?.success) lacherAuSol(get, set, perdue.objet, perdue.pos);
      return { applique: [] };
    },
    /** Applier UNIQUE de l'étape « Blessure critique » (#1426) : le Critique est celui que le PLI post-dé a
     *  posé (ou celui du mint quand aucune table n'est déclarée). L'étape offrait-elle ses voies ?
     *   · OUI — « Subir » applique le Critique montré, « Dévier » l'ignore (−1 PA) : `resolveDeviation` ;
     *   · NON — le Critique est subi, et sa RÉVÉLATION reste DUE (aucune fenêtre ne l'a montrée) : la
     *     reprise part sans `deviation` tranchée, ce qui laisse le chemin normal la produire.
     *  `resume:false` → la reprise de l'IA part de la FERMETURE de séquence (`jetValider('cascade')`, la sortie du bilan
     *  → `resumeSuspendedAI`). Le reste de l'attaque re-déclenché APPEND ses conséquences à la séquence
     *  (préservées par le liveMerge de commitStep). */
    deviation: (get, set, step) => rendreLaTouche(step, () => {
      const dev = step.deviation;
      // Le pli n'a pas posé le Critique : sa cible est introuvable, la conséquence se DIT (patron `sauvegarde`).
      if (!dev) return step.critSeverity ? { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] } : undefined;
      // Les faits de la Blessure critique de rang k vont à l'étape de la fenêtre k, que sa prévision annonçait
      // (`faitsPrevusDuCritique`) : celle-ci, ou une fenêtre d'avant, validée sans rien appliquer.
      const parRang = recueillirLaReprise(() => {
        if (!step.options && dev.mode !== 'self') reprendreLeCoup(get, set, dev, [...dev.decides, { crit: dev.crit, etape: step.id }]);
        else resolveDeviation(get, set, step.id, dev, step.chosen === 'devier', !!step.options);
      });
      const rang = dev.mode === 'self' ? 0 : dev.decides.length;
      const faits = parRang[rang] ?? [];
      const avant = dev.mode === 'self' ? [] : dev.decides.flatMap((d, k) => (d.etape && parRang[k]?.length ? [[d.etape, parRang[k]] as const] : []));
      if (!faits.length && !avant.length) return undefined;
      // La reprise a journalisé ses faits à leur application : l'étape les montre.
      return {
        ...(faits.length ? { applique: entreesDesFaits(get(), faits), dejaDites: true as const } : {}),
        ...(avant.length ? { faitsDesEtapesValidees: Object.fromEntries(avant) } : {}),
      };
    }),
    ventsDuLancement: (get, set, step) => {
      const { roll } = garanti(step.table?.result, step.id, 'Vents tirés');
      poserLIncantationRetenue(get, set, step, { vents: { roll, mod: windsModFromRoll(roll, get().catalogue) } });
      return undefined;
    },
    // VDM 87 l.63, l.69
    deDuLieuAuLancement: (get, set, step) => {
      const de = garanti(step.de?.result, step.id, 'dé du lieu').total;
      poserLIncantationRetenue(get, set, step, { desDuLieu: { [garanti(step.meta?.phenomene, step.id, 'phénomène')]: de } });
      return undefined;
    },
    // VDM 85 l.103
    axeDeLaTempete: (get, set, step) => {
      const de = step.de?.result?.total;
      return de === undefined ? undefined : void retenirLAxe(get, set, de);
    },
    drDeLaTempete: (get, set, step) => {
      const de = step.de?.result?.total;
      return de === undefined ? undefined : { applique: gonflerLeSort(get, set, de) };
    },
    /**
     * La LIGNE tirée (`result.id` via le dé posé, jamais un re-lookup local) résout le contrecoup. Une
     * ligne à RELANCE n'applique RIEN : elle INSÈRE les étapes des lancers suivants (`relance`), pilotables à leur
     * tour, chez qui un dé effectif d'au moins `relancerDes` insère une étape de plus sur la même table ; la table qui
     * relance `sansRemplacement` n'en remplace plus aucune pour toute la descendance. LDB 46 l.56-57 ; EERC 022 l.48-60
     */
    tableDIncantationImparfaite: (get, set, step, caster) => {
      const ctx = step.incantationImparfaite;
      const table = step.table;
      const rolled = table?.result;
      if (!ctx || !table || !rolled || !caster) return;
      const catalogue = get().catalogue;
      // CRB 072 l.81
      if (ctx.composantJusqua !== undefined && ctx.severity !== 'colere') {
        const { composantJusqua, ...sansComposant } = ctx;
        const due = rolled.roll <= composantJusqua ? componentDowngrade(ctx.severity) : ctx.severity;
        if (due === null) return { applique: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee' })] };
        if (due !== ctx.severity) {
          const etape = tableStep(miscastTableSpec(caster, { ...sansComposant, severity: due, jetImpose: rolled.roll, reductionTranchee: true }, `${step.id}-composant`, catalogue));
          return { ...(etape ? { insert: [etape] } : {}), applique: [entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: caster.id, nom: nomDe(caster) } })] };
        }
      }
      const domaine = domaineDuContrecoup(caster, ctx, catalogue);
      const m = rollMiscast(ctx.severity, pecheDuTirage(caster, ctx), domaine, { tableId: table.tableId, roll: rolled.roll, mod: ctx.mod }, catalogue, surmenageEncouru(caster, domaine, catalogue));
      // GARDE DE LIGNE : le moteur doit retomber sur la ligne AFFICHÉE par le résolveur d'étape. Les deux
      // lisent le même compteur vivant ; s'il bougeait entre le dé et la validation, on appliquerait une
      // autre ligne que celle montrée — ça s'arrête ici, ça ne se subit pas en silence.
      if (m.tirage.rangee.id !== rolled.id) {
        throw new Error(`Imparfaite : la ligne appliquée (« ${m.tirage.rangee.id} ») n'est pas celle affichée (« ${rolled.id} », dé ${rolled.roll}→${rolled.die}) — le modificateur a bougé entre le jet et sa validation.`);
      }
      const relance = ctx.tirageGarde ? undefined : choixDeRelance(caster, domaine, {
        id: `${step.id}-relance`, kind: 'imparfaiteARelancer', tirage: libelleDeLaCible(m.tirage.rangee, catalogue), incantationImparfaite: { ...ctx, jetImpose: rolled.roll, tirageGarde: true }, meta: step.meta,
      }, catalogue);
      if (relance) return { insert: [relance], suite: [] };
      const reduite = rangeeReduite(caster, ctx, table, catalogue);
      if (reduite === null) return { applique: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par: reductionDImparfaite(caster, catalogue)!.source })] };
      if (reduite && reduite !== rolled.id) {
        const { source, valeur } = reductionDImparfaite(caster, catalogue)!;
        const ligne = (id: string) => libelleDeLaCible({ ...m.tirage.rangee, id }, catalogue);
        const choix = choiceStep({
          id: `${step.id}-reduction`, kind: 'reductionDImparfaite', actorId: caster.id, icon: 'feu/explosif',
          label: tr('step.reductionDImparfaite', { talent: libelleDeLEntite(source, catalogue), reduction: avecSigne(valeur) }),
          options: [{ key: 'reduire', label: tr('step.reductionDImparfaite.reduire', { ligne: ligne(reduite) }) }, { key: 'garder', label: tr('step.reductionDImparfaite.garder', { ligne: ligne(rolled.id) }) }],
          defaultChoice: 'reduire', incantationImparfaite: { ...ctx, jetImpose: rolled.roll, reductionTranchee: true }, meta: step.meta,
        });
        if (choix) return { insert: [choix], suite: [] };
      }
      const aRelancer = ctx.relancerDes !== undefined && rolled.die >= ctx.relancerDes;
      if (aRelancer || m.relance) {
        const corruption = corruptionDuTirage(get, set, caster, ctx);
        set(touchActors(get()));
        // Les lancers d'une relance ne portent ni le +10 de Péché (la Colère ne relance jamais), ni le modificateur de l'étape. CRB 070 l.184
        const { mod: _mod, tirageGarde: _garde, ...sansMod } = ctx;
        // La suite de l'étape passe au dernier lancer de sa relance.
        const relance = (over: Partial<PendingMiscastStep>, suffixe: string, meta = step.meta) =>
          etapeDImparfaite(get, caster, { ...miscastTableSpec(caster, { ...sansMod, ...over, reductionTranchee: true }, `${step.id}-${suffixe}`, catalogue), meta });
        // Un mint qui REFUSE n'insère rien (politique de la porte : DEV throw, PROD dégradé) — le canal
        // `insert` ne porte donc que les étapes réellement montées.
        const sortie = (insert: readonly (BuiltCascadeStep | undefined)[]) =>
          ({ insert: insert.filter((s): s is BuiltCascadeStep => !!s), suite: [], ...(corruption.length ? { applique: corruption } : {}) });
        if (aRelancer || !m.relance) return sortie([relance({}, 'relance')]);
        const { gravite = ctx.severity, fois = 1, relancerDes, sansRemplacement } = m.relance;
        // CRB 070 l.184
        const exces = ctx.mod && gravite !== ctx.severity ? rolled.die - 100 : 0;
        const over: Partial<PendingMiscastStep> = {
          severity: gravite, relancerDes, ...(exces > 0 ? { jetImpose: Math.min(100, exces) } : {}),
          ...(sansRemplacement ? { sansRemplacement: [...(ctx.sansRemplacement ?? []), table.tableId] } : {}),
        };
        return sortie(Array.from({ length: fois }, (_, k) => relance(over, fois === 1 ? gravite : `${gravite}-${k}`, k < fois - 1 ? { differeLaSuite: true } : step.meta)));
      }
      const lie = lierLaSuite(get, set, { verbe: 'denouerLeContrecoup', contrecoup: ctx, resultat: contrecoupALier(m), label: libelleDeLaCible(m.tirage.rangee, catalogue) });
      if (lie === MAIN_RENDUE) return;
      const fin = denouerLeContrecoup(get, set, lie);
      // Le dénouement est au journal (`finishMiscast`) ; l'étape de révélation le montre quand elle est poussée.
      return fin.affichee ? undefined : { applique: fin.applique, dejaDites: true };
    },
    /** Conséquence d'une RANGÉE de bande `maladieDeFinDeCombat` (LDB 18/20) : Test de Contraction RÉSOLU →
     *  échec = contracte la maladie (`applyContraction`). La maladie et l'incubation « Instantanée »
     *  (Contagieux) sont lues dans la charge de rangée, la bande portant l'entrée de règle commune. */
    maladieDeFinDeCombat: bandeDeFinDeCombat((get, set, _band, row, hero, meta) => {
      const disease = meta.disease;
      if (!disease) return [];
      return avecLesDus(get, set, (ouvrir) => applyContraction(hero, disease, row.result!.success, ouvrir, dayIndex(get().gameTime), { ...(meta.instant === true ? { instant: true } : {}), ...(meta.transmetteur ? { transmetteur: meta.transmetteur } : {}) }, get().catalogue));
    }),
    /** Applier muet de l'étape d'affichage du Piège-lame : `applyBladeTrap` a appliqué et journalisé la conséquence,
     *  que l'étape montre. */
    issueDuPiegeALame: () => {},
    /** Applier de l'étape de CHOIX « piège-lame ». « Coup Critique » inflige le critique normal sur sa défense. Piéger
     *  sous `opposeDeForce` route un Test opposé de Force (le défenseur jette, l'attaquant oppose sa Force, le DR de la
     *  défense `defSL` s'ajoute au jet du défenseur), dont la victoire porte l'op `breakBlade`. Piéger sous `arrachement`
     *  arrache la lame sans Test (`applyBladeTrap`), saisie au vol si l'option le dit ; l'option qui tente la brisure route
     *  d'abord un Test de Force Très difficile, `defSL` en bonus de DR, dont les deux branches portent `breakBlade` et
     *  dont l'issue fait la brisure. Les Tests sont CADENCE-AWARE (`runCombatFlow`). LDB 62 l.276-278 ; LDB 14 l.3 ;
     *  CRB 086 l.270-272 */
    piegeALame: (get, set, step) => {
      const pbt = step.piegeLame;
      if (!pbt) return;
      const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
      const defender = porteurParId(get(), pbt.defenderId);
      const attacker = porteurParId(get(), pbt.attackerId);
      if (!defender || !attacker) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const parade = defender.weapons.find((w) => w.uid === pbt.parryWeaponUid);
      if (step.chosen === 'critique') {
        const lines = [entreeDeGeste({ id: defender.id, nom: nomDe(defender) }, { verbe: 'placerUnCritique', cible: { id: attacker.id, nom: nomDe(attacker) }, circonstance: 'enDefense' })];
        applyCoupCritiqueSec(get, set, attacker, pbt.roll, 'double', { attackerId: defender.id, weapon: parade?.label ?? 'arme', weaponObj: parade }, lines, defender, avantLeCoup);
        journaliser(get, set, lines, 'information', { actorId: defender.id, targetId: attacker.id });
        set(touchActors(get()));
        bus.emit(EVT.SCENE_DIRTY);
        checkBattleOver(get, set);
        return;
      }
      if (isOutOfAction(attacker, get().catalogue)) return;
      const cat = get().catalogue;
      const stake = combatStakeRef('piege-lame-force', undefined, cat);
      const drDuPiege = pbt.defSL ? { drAjoutes: [{ dr: pbt.defSL }] } : {};
      const breakBlade: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'breakBlade' }] } };
      if (hasBladeTrap(parade, cat) === 'arrachement') {
        const saisie = step.chosen === 'saisir' || step.chosen === 'saisirEtBriser';
        const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'arrachement', saisie, brisure: false } };
        if (step.chosen === 'briser' || step.chosen === 'saisirEtBriser') {
          runCombatFlow({ get, set, target: defender, caster: attacker, label: 'Piège-lame', piegeALame: bt },
            testFlow<Effect>({ characteristic: 'force', difficulty: 'tresDifficile', label: 'Piège-lame', stake, ...drDuPiege }, breakBlade, breakBlade));
          return;
        }
        nePeutPasDifferer(applyBladeTrap(get, set, defender, bt, 0), 'Piège-lame sans Test de brisure');
        return;
      }
      const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'opposeDeForce' } };
      // `defenderMustWin` : le piégeur est le jeteur de ce Test, la lame ne s'arrache qu'à SA victoire. LDB 62 l.278
      runCombatFlow({ get, set, target: defender, caster: attacker, label: 'Piège-lame', piegeALame: bt },
        testFlow<Effect>({ characteristic: 'force', label: 'Piège-lame', stake, ...drDuPiege, opposed: { attacker: 'force', defenderMustWin: true } }, breakBlade, EMPTY_FLOW));
    },
    /** Applier de BANDE de Psychologie de combat : la déclaration de règle est celle de l'ÉTAPE, la
     *  conséquence se joue RANGÉE PAR RANGÉE (résultat, charge utile et Détermination du porteur), et
     *  chaque verdict reste SUR SA rangée (le portrait attribue) — jamais un agrégat (`aggregate:'none'`). */
    psychologieDeCombat: (get, set, step) => {
      const cp = step.psychologieDeCombat;
      if (!cp || !step.participants) return;
      for (const part of step.participants) {
        const hero = porteurParId(get(), part.id);
        if (!hero || !part.result) { part.outcome = []; continue; }
        journaliserPsy(get, set, hero, cp.kind, denouerLaRangee(part, resolveCombatPsychRow(get, set, hero, cp, psychRowMeta(part), part.result, !!part.immune)).map((l) => l.entree));
      }
      set(touchActors(get()));
      return {};
    },
    /** ADE3 70 l.49 : la bête qui survit à son maître dépense un Point de Destin, sort de la rencontre et quitte le groupe. */
    destinDeLaSurvivante: (get, set, step, bete) => {
      if (!bete || bete.dead || step.chosen !== 'esprit') return;
      const depense = varierLIndice(bete, 'fate', -1, get().catalogue);
      if (!depense.length) return;
      const applique: Applique = depense.map((fait) => entreeDeFait(bete, fait));
      if (inBattleId(get().battle, bete.id)) sortirDeLaRencontre(bete, 'destin', null, applique, get().catalogue);
      set(touchActors(get()));
      applique.push(...detruireLaPossession(get, set, bete.id, { libelle: tr('opt.espritDeLaNature') }));
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  plis: {
    /**
     * PLI POST-DÉ de l'étape « Blessure critique » (#1426) : le dé de l'étape EST le dé naturel du Critique, dont le
     * moteur fait la ligne (`resolveCritique`), et le résultat est POSÉ sur l'étape. La révélation riche n'est portée
     * par l'étape QUE si une décision y est offerte (le Critique s'y lit pour choisir) ; sans options, elle reste due au
     * chemin normal, après application.
     */
    deviation: (step, get) => {
      const p = step.critSeverity;
      const rolled = step.table?.result;
      if (!p || !rolled) return step;
      const s = get();
      const target = porteurParId(s, p.targetId);
      if (!target) return step;
      const { location, overkill, origine, ctx, ...coup } = p;
      const crit = resolveCritique(jeuDeCritique(!!ctx.critTwice, s.catalogue), target, location, { overkill, severite: ctx.severite, forcedRoll: rolled.roll }, s.catalogue);
      const reveal = previewCritEntry(target, crit, origine, ctx);
      const dev: PendingDeviation = coup.mode === 'self'
        ? { ...coup, location, overkill, origine, ctx, crit, reveal, resumeAfter: true }
        : { ...coup, crit, reveal, resumeAfter: true };
      return { ...step, deviation: dev, ...(step.options ? { reveal } : {}) };
    },
  } satisfies PartDeTable<'plis', typeof PLIS>,
  critiques: {
    [FOCALISATION_KIND]: (s, step, cat) => estJete(step.result) && critiqueDeLaFocalisation(s, { ...step, result: step.result }, cat).isCritical,
  } satisfies PartDeTable<'critiques', typeof CRITIQUES>,
  annonces: {
    /** La reprise de la Fuite, puis les États Brisés qu'elle pose (`completeFlee`), joués sur une copie du fuyard. */
    mouvementDeFuite: (s, step, cat) => {
      const f = step.fuite;
      const fuite = f && laFuite(s, f.moverId, f.foeId);
      if (!fuite) return [];
      const brise = sansReactionAuxEtats(() => poserLeBrise(structuredClone(fuite.mover), f.broken, cat));
      return [entreeDeGeste({ id: fuite.mover.id, nom: nomDe(fuite.mover) }, { verbe: 'seDesengager', voie: 'fuite', cible: { id: fuite.foe.id, nom: nomDe(fuite.foe) } }), ...brise];
    },
    jetDeMaladresse: faitsPrevusDeLOups,
  } satisfies PartDeTable<'annonces', readonly ['mouvementDeFuite', 'jetDeMaladresse']>,
  tablesTirables: {},
  famillesTirables: [
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      documentsDesCritiques(cat).map(({ localisation: key, jeu }) => {
        const rows = critTableRows(jeu, key, cat);
        return [tableDeSeverite(jeu, key, cat), {
          label: stepDetail(tr('step.blessuresCritiques'), dataLabel(libelleDeValeur(critTableSchema, key))),
          get die() { return critiqueDie(jeu, key, cat); },
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: critEntryCodexCategory(key, jeu, cat),
        }];
      }),
    )),
    memoParIdentite((cat: Catalogue) => {
      const tables = new Map<string, TableStepDef>();
      const structure = documentDesCritiquesDeStructure(cat);
      if (structure) {
        const rows = tableDesCritiquesDeStructure(cat);
        tables.set(STRUCTURE_CRIT_TABLE, {
          label: dataLabel(structure.label),
          die: structureCriticalsDie(cat),
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE,
        });
      }
      if (porteLesIncidentsDeSalve(cat)) {
        const rows = collectionDuCatalogue('artilleryMisfire', cat);
        tables.set(TABLE_SALVE_MISFIRE, {
          label: tr('step.salveMisfire'),
          get die() { return artilleryMisfireDie(cat); },
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: 'artilleryMisfire',
        });
      }
      if (cat['oups.json']) {
        const rows = oupsTable(cat);
        tables.set('oups', { label: dataLabel(documentDesOups(cat).label), die: oupsDie(cat), rows, lines: (jet) => [findTableEntry(rows, jet).label], entryCategory: 'oups', seLit: true });
      }
      for (const [id, table] of tablesDIncidentDeTir(cat)) {
        const rows = [...table.entries];
        tables.set(id, { label: tr('step.incidentDeTir'), die: deDeLaTableTiree(table), rows, lines: (jet) => [findTableEntry(rows, jet).label], entryCategory: 'issuesDIncidentDeTir', seLit: true });
      }
      return tables;
    }),
    memoParIdentite((cat: Catalogue) => {
      const vents = documentDesVents(cat);
      if (!vents) return new Map<string, TableStepDef>();
      const { id, label } = vents;
      const rows = collectionDuCatalogue('ventsTourbillonnants', cat);
      return new Map<string, TableStepDef>([[id, {
        label: dataLabel(label), die: deDesVents(cat), rows, lines: (die) => [findTableEntry(rows, die).label], entryCategory: 'ventsTourbillonnants',
      }]]);
    }),
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      (cat['arcane-phenomena.json']?.phenomena ?? []).flatMap(({ fluxTableId }) => {
        if (!fluxTableId) return [];
        const table = findArcaneTableById(fluxTableId.id, cat), { id, label, entries } = table;
        const rows = entries.map(({ min, max, label: rangee }) => ({ min, max, id: `${id}-${min}`, label: rangee }));
        return [[id, { label: dataLabel(label), die: deDeLaTableTiree(table), rows, lines: (de: number) => [findTableEntry(rows, de).label] }] as const];
      }),
    )),
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      miscastTables(cat).map((table) => {
        const rows = miscastTableRows(table.id, cat);
        return [table.id, {
          label: table.label,
          die: miscastDie(table.id, cat),
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          ...(table.gravite === 'colere' ? { modVivant: (_s: Jeu, lanceur: Combatant, { incantationImparfaite }: CascadeStep) => pecheDuTirage(lanceur, { severity: 'colere', peche: incantationImparfaite?.peche }) * 10 } : {}),
          entryCategory: CATEGORY_BY_SOURCE_KIND.imparfaite,
        }];
      }),
    )),
  ],
  clotures: {
    /** La manche de l'équipage du navire en voyage (`mancheDeLEquipage`). MDG 70 l.21-25 ; MDG 56 l.135-154 */
    secourirLaCoque: (get, set, { meta }) => pushStep(set, coutureDeLEquipage(get, meta), accueilDuMonde),
    apresCoup: (get, set, c) => { jouerFlowEntier(jouerLApresCoup(get, set, c.queue) ? MAIN_RENDUE : undefined); },
    commencerLaSerieSubie: (get, set, c) => jouerFlowEntier(commencerLaSerieSubie(get, set, c)),
    poursuivreLesFrappes: (get, set, c) => poursuivreLesFrappes(get, set, c.file),
    denouerLeContrecoup: (get, set, c) => { denouerLeContrecoup(get, set, c); },
    rendreLesDons: (get, set, { frappeurs }) => {
      for (const id of frappeurs) {
        const c = porteurParId(get(), id);
        if (c) c.activeEffects = (c.activeEffects ?? []).filter((e) => !e.effectId?.startsWith(DONS_TUS));
      }
      set(touchActors(get()));
    },
    completerLaFuite: (get, set, c) => { completeFlee(get, set, c.moverId, c.foeId, c.brises); },
    acheverLaTraction: (get, set, { attackerId, cibleId, def }) => {
      const attacker = porteurParId(get(), attackerId), cible = porteurParId(get(), cibleId);
      if (!attacker || !cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(def.label) }, 'cible')], 'information'); return; }
      journaliser(get, set, acheverLaTraction(get, set, attacker, def, cible), 'attaque', { actorId: attacker.id });
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
    },
    ouvrirLInvocation,
    // Clôture `reprendreFlowDeCombat` (#2689) : `effets/` ne peut pas importer `combat/triggeredTest`
    // (cycle) ; elle s'enregistre donc ICI, où `effets/` est entièrement initialisé.
    reprendreFlowDeCombat: (get, set, c) => {
      const { label } = c;
      // Cible ou coque disparue : CE maillon est perdu et se DIT (applier `operationsDe`) ; les suivants jouent.
      const cible = porteurParId(get(), c.cibleId);
      if (!cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'cible')], 'information'); return; }
      const opsCtx = ctxRepris(get, set, c.ctx);
      if (!opsCtx) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'navire')], 'information'); return; }
      runCombatFlow({ get, set, target: cible, caster: opsCtx.caster ?? cible, label, opsCtx, ...(c.freeAttack ? { freeAttack: c.freeAttack } : {}) }, c.flow);
    },
    sortirDeLaSerieSubie: (get, set) => sortirDeLaSerieSubie(get, set),
    cloreLeCritique: (get, set, c) => {
      const cible = porteurParId(get(), c.cibleId);
      if (!cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(c.label) }, 'cible')], 'information'); return; }
      const log: EntreeDuJournal[] = [];
      finirLeCritique(get, set, cible, c, log);
      journaliser(get, set, log, 'information');
      set(touchActors(get()));
    },
    ouvrirEcranDeVictoire: (get, set, c) => {
      set({
        pendingVictory: {
          ...c.ecran,
          xp: Object.fromEntries(herosPlaces(get()).flatMap((h) => {
            const avant = c.xpAvant[h.id];
            const gain = avant === undefined ? 0 : (h.xp ?? 0) - avant;
            return gain > 0 ? [[h.id, gain]] : [];
          })),
          gold: fromBrass(Math.max(0, toBrass(partyMoneyTotal(get)) - c.laitonAvant)),
        },
      });
    },
  },
  // Effet d'auteur `castSpell` (#98, scene.ts) : EN COMBAT, route par CE flux standard — enregistré ici
  // (pas dans effets/, module FEUILLE qui n'importe rien de combat/incantation).
  lancerLeSort: (get, set, caster, target, spellId) => castSpell(get, set, caster, target, spellId, null),
  lancerLeSortGaranti,
  jouerLaColereDuTest,
  // Câble la conséquence POST-TOUCHE (entraînement de la Langue) dans le résolveur feuille (inversion de
  // dépendance : combatManeuvers reste sans import de combat/gratuites). Enregistré à l'import, comme les appliers.
  apresToucheDeManoeuvre: jouerLApresToucheDeManoeuvre,
  politiquesDeGarde: {
    /** CRB 021 l.17 */
    tableDIncantationImparfaite: plusBas,
  } satisfies PartDeTable<'politiquesDeGarde', readonly ['tableDIncantationImparfaite']>,
} satisfies FragmentDeTables;
