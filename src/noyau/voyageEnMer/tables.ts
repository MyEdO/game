import { journaliser } from '../combatLog';
import { avecLesDus } from '../maladiesALaPorte';
import { faitsDeCargaison } from '../carriers';
import type { WorldMap } from '../worldMap';
import {
  deserter,
  contracterABord,
} from '../shipCrew';
import { porteursABord } from '../conseilDeBord';
import { deDesPostesPerdus } from '../registresDuBord';
import { applyPerilEffectsNow } from '../authorPerils';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { cargoTotalEnc, spoilCargoByPct } from '../../engine/cargo';
import { contaminerLeTonneau } from '../../engine/seaNavigation';
import { findTableEntry } from '../../engine/tables';
import { entreeSansObjet } from '../../engine/ops/sansObjet';
import { dayIndex } from '../../engine/clock';
import type { WindDirection } from '../../engine/navigationAuVent';
import {
  orientationOutcome,
  coteDeLaDerive,
  rangeesDuChangementDeCap,
  weeklyFoulingLevel,
  lighthouseOrientationDR,
  zoneDeMer,
  repereDeLaZone,
  reparationMaritime,
  overspeedDamage,
} from '../../engine/seaNavigation';
import { hasCondition } from '../../engine/conditions';
import { poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { heuresAvantLEvenementDePort } from '../../engine/seaVoyage';
import { rangeeDeVoyage } from '../../engine/travelTables';
import { figerLeCielDuJour } from '../meteoDuLieu';
import { facteurDeLaJauge, jaugeDuCatalogue } from '../../engine/jauges';
import { crewTestSuccess } from '../../engine/crewMorale';
import { issueDeLEtape } from '../combat/jetDuTestDeclenche';
import { jouerFlowEntier } from '../effets/marche';
import { jouerLaBranche, runFlow } from '../effets/effets';
import { applyContraction } from '../../engine/disease';
import type { CampaignVessel } from '../etat';
import { refusDeGesteAQuai } from '../portFlow';
import { coutureStep, dieStep } from '../etapesSansTest';
import { tableStep } from '../etapesATable';
import { choiceStep, idDansLaSequence } from '../rollSeam';
import { progresDeLEtape } from '../progresEtendu';
import { accueilDuMonde } from '../sequenceOuverte';
import { issueEntiere } from '../jetDeLEtape';
import { pushStep } from '../cascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { coqueParId, porteurParId } from '../monde/combatants';
import { touchActors } from '../combatOrParty';
import { garanti } from '../../lib/garanti';
import { appliquerAuNavire, lierLesRetoursDesMarins, navireVise } from '../navireOps';
import { tablesPosees } from '../tablesPosees';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { entreeDeCompte, entreeDeConsequencePerdue, entreeDeDonnee, entreeDeGeste, entreeDeRefus, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { entreeDeFait, faitDeJauge } from '../../engine/faits';
import { applyTriggeredEffects } from '../declenchement';
import {
  METEO_EN_MER,
  METEO_QUI_EMPIRE,
  DIRECTION_DU_VENT,
  FACTEUR_DU_BORD,
  CALCUL_DE_L_HUMEUR,
  SEA_BOARD_EVENT_KIND,
  PROCHAIN_EVENEMENT,
  PALIER_RAPIDE,
  EVENEMENT_DE_PORT,
  DUREE_AVANT_L_EVENEMENT_DE_PORT,
  CHANGEMENT_DE_CAP,
  DIRECTION_DE_LA_DERIVE,
  REPERAGE_DU_PERIL,
  EVITEMENT_DU_PERIL,
  CHANCE_D_EMPETREMENT,
  CHANCE_D_ECHOUAGE,
  BLESSURES_DE_L_ENTRETIEN,
  RENONCER,
} from './tirages';
import {
  TEST_DE_REPARATION_PERMANENTE,
  DEGATS_DE_REPARATION_PERMANENTE,
  DUREE_DE_REPARATION_PERMANENTE,
  artisanDe,
  minutesDeLaReparation,
  chantierDeLaReparation,
  acheverLaReparationPermanente,
} from './reparationPermanente';
import {
  REPARATION_AU_PORT,
  BLESSURES_REPAREES_AU_PORT,
  DUREE_DE_LA_REPARATION_AU_PORT,
  poursuivreLaReparationAuPort,
  conclureLaReparationAuPort,
} from './reparationAuPort';
import {
  TEST_DE_LA_ZONE,
  PREALABLE_DE_LA_ZONE,
  ATTENTE_DANS_LA_ZONE,
  ECART_DE_LA_ZONE,
  signalDuPortDArrivee,
  noterDansLaZone,
  etapeDeLaZoneDeMer,
  deDeLaZone,
} from './orientation';
import {
  VOILE_ADVERSE,
  LEVER_L_ANCRE,
  tournerLeCabestan,
  affalerConsequence,
  rompreEnMer,
  issueDeCrise,
  voileDuPoursuivantDeLaManche,
  jouerLaMancheDePoursuite,
  jouerLaMancheDeTourbillon,
  seaDecider,
  startSeaPursuit,
  ANCRE_OU_DERIVE,
} from './poursuite';
import { ETATS_DU_JOUR, etapesDeLaCrise, phaseDeProgressionDuJour, resteDuJour, etatsDuJour, faitRoute, buildPostProgressionSteps } from './jour';
import { CREW_TEST_SUCCESS_RULE, SEA_PERIL_INTERRUPT } from './etat';
import { cloreLesTravaux, compterLUsure, resolveBoardEvent, subirLePeril, passerLesTravaux } from './perils';
import { ECHOUE, EMPETRE_NAVIRE } from './etatDePeril';
import { jouerLeReperage, jouerLEvitement } from './gestionDesPerils';
import { accompagneALaBarre } from '../testDeBarre';
import { jouerLEvenementDePort } from './escale';
import {
  acheverLeVoyageRapide,
  ouvrirLaTraverseeRapide,
  passerLaNuitEnMer,
  finirLAccostage,
  reprendreLeTempsEnMerApresEffet,
  ouvrirLaJournee,
  etapesDuBord,
  calculDeLHumeur,
  noteManieurs,
  applySeaProgress,
  construireLaProgressionDuJour,
} from './journee';
import { patchSea, noteSeaLine } from './journal';
import { poserLaDeriveSousLeVent } from './detroit';
import { meteoTiree, feuilleDuFacteur, baseDuFacteur, tablesDuVoyageEnMer } from './meteo';
import { finalizeFastVoyage, moralDuTestDEquipage } from './traversee';
import { accorderLeBlindage, touchParty, damageVesselHull, persistHullWounds, healVesselHull } from './coque';
import { plafondDeLaReparationDuGroupe, desDeReparation, reparerLaCoqueParLeGroupe } from './reparationDuGroupe';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { leverLaReparationTemporaire, appliquerLaReparationTemporaire, poserLaReparationTemporaire } from './reparationTemporaire';
import { openAuthoredSeaAmbush, startChaseBoarding } from './abordage';
import { buildNavProgressionStep } from './allure';
import { buildVoyageCrewStep } from './equipage';
import { livrerLeTribut } from './actions';
import { issuesDeTestEtendu } from './chantier';
import { entrepris } from '../gardesDuTest';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  METEO_EN_MER, METEO_QUI_EMPIRE, DIRECTION_DU_VENT, FACTEUR_DU_BORD, CALCUL_DE_L_HUMEUR, SEA_BOARD_EVENT_KIND, PROCHAIN_EVENEMENT, PALIER_RAPIDE, EVENEMENT_DE_PORT, DUREE_AVANT_L_EVENEMENT_DE_PORT, CHANGEMENT_DE_CAP,
  DIRECTION_DE_LA_DERIVE, REPERAGE_DU_PERIL, EVITEMENT_DU_PERIL, CHANCE_D_EMPETREMENT, CHANCE_D_ECHOUAGE, BLESSURES_DE_L_ENTRETIEN, 'equipage-extermination-duree', 'mer-forcer-le-rythme', 'mer-scorbut', 'mer-mal-de-mer',
  TEST_DE_REPARATION_PERMANENTE, DEGATS_DE_REPARATION_PERMANENTE, DUREE_DE_REPARATION_PERMANENTE,
  'mer-tonneau-expose', 'mer-tonneau-contamine', 'mer-epuisement', 'equipage-progression', 'mer-survitesse',
  'mer-salissures', REPARATION_AU_PORT, BLESSURES_REPAREES_AU_PORT, DUREE_DE_LA_REPARATION_AU_PORT, 'mer-reparation-du-groupe', 'mer-reparation-du-groupe-blessures', 'mer-reparation-du-groupe-duree', 'mer-reparation-temporaire', 'reparation-temporaire-degats', 'equipage-affaler', 'testDEquipage', 'equipage-orientation', TEST_DE_LA_ZONE, PREALABLE_DE_LA_ZONE, ATTENTE_DANS_LA_ZONE, ECART_DE_LA_ZONE, 'equipage-phare', 'equipage-embuscade',
  ANCRE_OU_DERIVE, 'merProgressionChoix', 'merProgressionNavigation', 'equipage-poursuite', VOILE_ADVERSE, LEVER_L_ANCRE, 'equipage-tourbillon', 'equipage-extermination',
  'mer-degagement', 'equipage-voyage-rapide', 'equipage-entretien', 'merPiratesSommation',
  'merPiratesTribut', 'merPiratesMarin', 'merDesertion', ETATS_DU_JOUR,
] as const;
/** Les règles de succès que ce module déclare (table `reglesDeSucces`). */
export const REGLES_DE_SUCCES = [CREW_TEST_SUCCESS_RULE] as const;
/** Les interruptions de péril que ce module déclare (table `interruptionsDePeril`). */
export const INTERRUPTIONS_DE_PERIL = [SEA_PERIL_INTERRUPT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  issuesDeTestEtendu,
  clotures: {
    passerLesTravaux: cloreLesTravaux,
    compterLUsure: (get, set, { avant }) => compterLUsure(get, set, avant),
    evenementDePort: (get, set, { verbe: _verbe, ...evenement }) => jouerLEvenementDePort(get, set, evenement),
    acheverLeVoyageRapide: (get, set) => acheverLeVoyageRapide(get, set),
    ouvrirLaTraverseeRapide,
    passerLaNuitEnMer,
    finirLAccostage,
    poursuivreLeJourEnMer: (get, set) => pushStep(set, coutureStep({
      id: idDansLaSequence(get, 'mer-suite-du-jour', 'travelDay'), kind: 'merProgressionChoix', label: t('sv.progression'), icon: 'voyage/ancre', meta: { suiteDuJour: true },
    }), accueilDuMonde),
    reprendreLeTempsEnMer: (get, set, { borneDuPas, minutes, reste }) => reprendreLeTempsEnMerApresEffet(get, set, borneDuPas, minutes, reste),
    ramenerLesMarins: (get, set, { cle, suite, avant, label }) =>
      jouerFlowEntier(runFlow(get, set, lierLesRetoursDesMarins(suite, cle, avant, get().vessel, get().gameTime, get().catalogue), label)),
  },
  appliers: {
    [SEA_BOARD_EVENT_KIND]: (get, set, step, _hero, { steps }) => {
      // La rangée tirée, ou à défaut l'événement nommé d'avance (étape d'affichage, `buildSeaBoardEventStep`).
      const tiree = step.table?.result;
      const id = tiree?.id ?? get().travelPlan?.sea?.forcedEventId;
      if (!id) return {};
      const event = rangeeDeVoyage('bord', id, get().catalogue);
      // Avant la conséquence, qui peut ouvrir une autre séquence : le délai suivant se tire au jour suivant.
      const { daysToEvent: _ecoule, ...navire } = get().vessel ?? {};
      if (get().vessel) set({ vessel: navire as CampaignVessel });
      if (!tiree) patchSea(get, set, { forcedEventId: undefined });
      if (!event) return {};
      // MDG 79 l.54
      const etapesPrepareesDavance = get().travelPlan?.sea
        && !steps.some((etape) => etape.meta?.construireLaProgression === true);
      if (etapesPrepareesDavance) patchSea(get, set, { sailsDown: false, milesToday: 0, effMToday: undefined, modeToday: undefined, causeDuJour: undefined });
      const entree = entreeDeDonnee({ category: 'effectTableRows', id: event.id }, { nature: 'prose' });
      journaliser(get, set, [entree], 'information');
      resolveBoardEvent(get, set, event, tiree);
      if (etapesPrepareesDavance) pushStep(set, phaseDeProgressionDuJour(), 'travelDay');
      return { applique: [entree], dejaDites: true, ...(etapesPrepareesDavance ? { stopSequence: true as const } : {}) };
    },
    [METEO_EN_MER]: () => {},
    [METEO_QUI_EMPIRE]: () => {},
    /** Le dernier dé de l'aube : la météo du jour se pose, la journée s'ouvre. MDG 63 l.5, l.89-108 */
    [DIRECTION_DU_VENT]: (get, set, _step, _hero, ctx) => {
      patchSea(get, set, { ...meteoTiree(get, ctx.steps), meteoDue: undefined });
      figerLeCielDuJour(get, set);
      return { insert: ouvrirLaJournee(get, set) };
    },
    /** Le dé d'un facteur que remplissent les occupants du bord ; la journée s'ouvre après lui, ou la traversée rapide poursuit. SWC 03 l.408 ; HEPG 46 l.83 */
    [FACTEUR_DU_BORD]: (get, set, step) => {
      const { jaugeRecalculee, facteurDeJauge, opsDeCle } = step.meta ?? {};
      if (!step.de?.result || jaugeRecalculee === undefined || facteurDeJauge === undefined || opsDeCle === undefined) return;
      const jauge = jaugeDuCatalogue(jaugeRecalculee, get().catalogue);
      const f = facteurDeLaJauge(jauge, facteurDeJauge);
      const applique = appliquerAuNavire(get, set, feuilleDuFacteur(jauge.id, facteurDeJauge), baseDuFacteur(get, f), {
        des: new Map<string, number>([[opsDeCle, step.de.result.total]]),
        ouvrir: ({ cle }) => { throw new Error(`[${FACTEUR_DU_BORD}] « ${facteurDeJauge} » attend encore le dé « ${cle} »`); },
      });
      return get().travelPlan?.sea?.fast ? { applique } : { applique, insert: etapesDuBord(get, set) };
    },
    /** Le Miracle retenu s'incante, puis le calcul reprend : au héros suivant, ou au dé. MDG 50 l.55 */
    [CALCUL_DE_L_HUMEUR]: (get, set, step) => {
      const { tirage, sollicites, ...meta } = step.meta ?? {};
      const lanceur = step.chosen === RENONCER ? undefined : get().party.find((h) => h.id === step.actorId);
      const { vessel } = get();
      const coque = navireVise(get())?.coque;
      if (step.chosen !== undefined && lanceur && vessel && coque) {
        set({ vessel: { ...vessel, humeurACalculer: true } });
        tablesPosees().lancerLeSort(get, set, lanceur, coque, step.chosen);
        return { insert: [coutureStep({ id: `${step.id}-suite`, kind: CALCUL_DE_L_HUMEUR, icon: 'voyage/vague', label: t('step.seaHumeur'), meta: step.meta })] };
      }
      if (vessel?.humeurACalculer) { const { humeurACalculer: _faite, ...reste } = vessel; set({ vessel: reste }); }
      return { insert: [calculDeLHumeur(get, garanti(tirage, step.id, 'tirage de l’Humeur'), meta, sollicites)] };
    },
    /** Le délai du prochain événement de bord, ce jour compté. MDG 79 l.11 */
    [PROCHAIN_EVENEMENT]: (get, set, step) => {
      const { vessel } = get();
      if (!step.de?.result || !vessel) return;
      const daysToEvent = step.de.result.total - 1;
      set({ vessel: { ...vessel, daysToEvent } });
      return daysToEvent > 0 ? undefined : { insert: [calculDeLHumeur(get, SEA_BOARD_EVENT_KIND)] };
    },
    /** Le palier de la traversée rapide, appliqué après une embuscade ancrée éventuelle (`finalizeFastVoyage`,
     *  RÉ-ENTRANT). MDG 78 l.28-37 */
    [PALIER_RAPIDE]: (get, set, step) => {
      const fast = get().travelPlan?.sea?.fast;
      if (!step.table?.result || !fast) return;
      patchSea(get, set, { fast: { ...fast, palierId: step.table.result.id, pendingFinalize: true } });
      finalizeFastVoyage(get, set);
    },
    [EVENEMENT_DE_PORT]: (get, _set, step) => {
      if (!step.table?.result) return;
      return { insert: [garanti(dieStep({
        id: DUREE_AVANT_L_EVENEMENT_DE_PORT, kind: DUREE_AVANT_L_EVENEMENT_DE_PORT, worldOwner: true, icon: 'voyage/ancre', label: t('step.seaPortEventDelay'),
        spec: { ...heuresAvantLEvenementDePort(get().catalogue) }, unite: 'h', meta: { ...step.meta, evenementId: step.table.result.id },
      }), step.id, 'dé des heures avant l’événement de port')] };
    },
    /** L'événement de port attend son heure ; une escale n'en a qu'un. MDG 79 l.50 */
    [DUREE_AVANT_L_EVENEMENT_DE_PORT]: (get, set, step) => {
      const { vessel, scheduledEffects, gameTime } = get();
      if (!step.de?.result || !vessel?.escale) return;
      const evenementDePort = { id: garanti(step.meta?.evenementId, step.id, 'événement de port'), placeId: vessel.escale, relache: step.meta?.relache === true };
      set({ scheduledEffects: [...scheduledEffects.filter((e) => !e.evenementDePort), { executeAt: gameTime + step.de.result.total * 60, evenementDePort }] });
    },
    [REPERAGE_DU_PERIL]: jouerLeReperage,
    [EVITEMENT_DU_PERIL]: accompagneALaBarre(jouerLEvitement),
    [CHANCE_D_EMPETREMENT]: (get, set, step) => subirLePeril(get, set, step, EMPETRE_NAVIRE),
    [CHANCE_D_ECHOUAGE]: (get, set, step) => subirLePeril(get, set, step, ECHOUE),
    /** Forcer le rythme (MDG 61 l.58-68) : pose `paceToday`, le +M du jour se lit ensuite par
     *  `effectiveSeaM`. Étape du TRONC de la cascade du jour (`buildForcePaceStep`, avant Progression) —
     *  `tell()` (pas `{journal}`) : la ligne rejoint le RECAP du jour (`sea.lines` → `TravelRecapDay.lines`). */
    'mer-forcer-le-rythme': entrepris((get, set, step) => {
      if (!step.result) return;
      patchSea(get, set, { paceToday: step.result.success ? 'reussite' : 'echec' });
      noteManieurs(get, set, step);
      if (!step.result.success) return;
      const applique = [entreeDeCompte({ flux: 'voyage', quoi: 'rythmeForce', m: garanti(get().travelPlan?.sea?.forcePace, step.id, 'rythme forcé') })];
      noteSeaLine(get, set, applique);
      return { applique };
    }),
    /** Scorbut (MDG 75 l.29) : BANDE — le verdict se lit RANGÉE PAR RANGÉE (patron Mal de mer ci-dessous) ;
     *  chaque rangée retrouve son porteur à bord (`porteursABord`), dont le mois de soupe repart à zéro. */
    'mer-scorbut': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      const { catalogue } = get();
      const aBord = porteursABord(get, set);
      for (const row of step.participants ?? []) {
        const aLui = aBord.find((p) => p.id === row.id);
        if (!aLui || !row.result) continue;
        const { porteur } = aLui;
        if (porteur.regimeDeBord) porteur.regimeDeBord = { ...porteur.regimeDeBord, joursDeSoupe: 0 };
        const { success } = row.result;
        avecLesDus(get, set, (ouvrir) => {
          lignes.push(...applyContraction(porteur, 'scorbut', success, ouvrir, dayIndex(get().gameTime), undefined, catalogue));
          aLui.ecrire();
        });
      }
      return { applique: lignes };
    },
    /** Mal de mer : le Test de Contraction de la maladie de la bande (`meta.diseaseId`). MDG 75 l.16-19 */
    'mer-mal-de-mer': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      const { catalogue } = get();
      const diseaseId = step.meta?.diseaseId ?? '';
      // BANDE : le verdict se lit RANGÉE PAR RANGÉE, dans l'ordre de la partie — le dé de contraction
      // d'un porteur qui échoue tombe au rang de SA rangée.
      for (const row of step.participants ?? []) {
        const hero = porteurParId(get(), row.id);
        if (!hero || !row.result) continue;
        const { success } = row.result;
        lignes.push(...avecLesDus(get, set, (ouvrir) => applyContraction(hero, diseaseId, success, ouvrir, dayIndex(get().gameTime), undefined, catalogue)));
      }
      touchParty(get, set);
      return { applique: lignes };
    },
    /** Tonneau d'eau — EXPOSITION (MDG 75 l.8) : BANDE, verdict lu rangée par rangée sur le porteur à bord
     *  (`contracterABord`) ; l'échec contracte la maladie qui a contaminé le tonneau. */
    'mer-tonneau-expose': (get, set, step) => {
      const diseaseId = step.meta?.diseaseId ?? '';
      return { applique: (step.participants ?? []).flatMap((row) => contracterABord(get, set, row, diseaseId, dayIndex(get().gameTime))) };
    },
    /** Tonneau d'eau — CONTAMINATION (MDG 75 l.8) : BANDE ; la première rangée en échec contamine le tonneau de SA
     *  maladie (`meta.diseaseId` de la rangée), le tonneau en perce le reste jusqu'à ce qu'on l'ait bu (`CampaignVessel.tonneauContamine`, `buildBarrelSteps`). */
    'mer-tonneau-contamine': (get, set, step) => {
      const echec = (step.participants ?? []).find((row) => row.result && !row.result.success);
      const { vessel } = get();
      if (!echec || !vessel || vessel.tonneauContamine) return { applique: [] };
      set({ vessel: { ...vessel, tonneauContamine: contaminerLeTonneau(vessel.waterLitres ?? 0, garanti(echec.meta?.diseaseId, echec.id, 'maladie'), get().catalogue) } });
      return { applique: [] };
    },
    /** Épuisement (MDG 61 l.72) : BANDE, verdict lu rangée par rangée (patron Scorbut ci-dessus). */
    'mer-epuisement': (get, set, step) => {
      const lignes: EntreeDuJournal[] = [];
      for (const row of step.participants ?? []) {
        const hero = porteurParId(get(), row.id);
        // Succès sans effet (rien à ajouter) → aucune conséquence.
        if (!hero || !row.result || row.result.success) continue;
        lignes.push(...poserLEtat(hero, 'extenue', 1, get().catalogue));
      }
      set({ party: [...get().party] });
      return { applique: lignes };
    },
    /** Progression du jour (MDG 73 l.7-11 ; ±10 %/DR MDG 78 l.77), puis le reste de la journée (`resteDuJour`), une fois
     *  `sea.milesToday` connu. */
    'equipage-progression': entrepris((get, set, step) => {
      if (!step.result) return;
      applySeaProgress(get, set, step.result.sl);
      return resteDuJour(get, step);
    }),
    /** « Ça va lâcher, capitaine ! » (MDG 62 l.11-32, #443) : Dégâts de coque (`overspeedDamage`)
     *  routés par `damageVesselHull`. */
    'mer-survitesse': (get, set, step) => {
      if (!step.result || step.result.success) return;
      const dmg = overspeedDamage(step.meta?.overspeedDamage ?? 0, step.result.sl);
      const hull = get().travelPlan?.vehicle;
      // MDG 62 l.32
      const j = hull ? damageVesselHull(get, set, hull, dmg, { label: String(step.label) }) : [];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** MDG 62 l.38 */
    'mer-salissures': (get, set, step) => {
      const vessel = get().vessel;
      if (!step.result || !vessel) return;
      const before = vessel.fouling?.niveau ?? 0;
      const r = weeklyFoulingLevel(before, step.result.success, get().catalogue);
      const lastTestDay = garanti(step.meta?.foulingDay, step.id, 'jour du Test de Salissures');
      set({ vessel: { ...vessel, fouling: { niveau: r.level, lastTestDay } } });
      accorderLeBlindage(get, set);
      if (step.result.success) return { applique: [] };
      const coque = garanti(navireVise(get())?.coque, step.id, 'coque du navire aux Salissures');
      const j = [r.gained ? entreeDeFait(coque, faitDeJauge(coque, 'salissures', r.level - before, r.level)) : entreeSansObjet(coque, { motif: 'salissuresAuPire', niveau: r.level })];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** Un Test du constructeur naval du port : réussi, il ouvre le dé de ses Blessures. MDG 69 l.7 */
    [REPARATION_AU_PORT]: (get, set, step, _hero, { steps, index }) => {
      if (!step.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      if (!step.result.success) return poursuivreLaReparationAuPort(get, set, steps, index);
      const { woundsPerTest } = reparationMaritime(get().catalogue);
      return { insert: [garanti(dieStep({
        id: `${step.id}-blessures`, kind: BLESSURES_REPAREES_AU_PORT, worldOwner: true, icon: 'voyage/reparer', label: t('sv.reparationDuGroupeBlessures'), spec: { ...woundsPerTest.dice },
      }), step.id, 'dé des Blessures réparées au port')] };
    },
    [BLESSURES_REPAREES_AU_PORT]: (get, set, _step, _hero, { steps, index }) => poursuivreLaReparationAuPort(get, set, steps, index),
    [DUREE_DE_LA_REPARATION_AU_PORT]: (get, set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      const { applique, payee, minutes } = conclureLaReparationAuPort(get, set);
      if (payee) jouerFlowEntier(get().avancerLeTemps(step.de.result.total * 60 + minutes));
      return { applique };
    },
    /** Réparation par le groupe au chantier, navire à quai (`refusDeGesteAQuai`) : l'issue du Test ouvre ses dés, celui des
     *  Blessures si les pièces du groupe en paient (`plafondDeLaReparationDuGroupe`) ; une réussite sur une coque sans
     *  Blessure perdue lève le seul marqueur de réparation temporaire. MDG 69 l.5-7 */
    'mer-reparation-du-groupe': entrepris((get, set, step) => {
      if (!step.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      const vessel = garanti(get().vessel, 'navire', 'navire réparé au chantier');
      const cat = get().catalogue;
      const reparation = reparationMaritime(cat);
      const blessures = step.result.success && plafondDeLaReparationDuGroupe(vessel, get().party, cat) > 0;
      const levee = step.result.success && blessuresDeCoqueARestaurer(vessel, cat).missing <= 0
        ? leverLaReparationTemporaire(get, set, { libelle: t('sv.reparationDuGroupe') }) : [];
      return { applique: levee, insert: desDeReparation(
        { ...step, meta: { ...step.meta, ...artisanDe(step) } }, { kind: 'mer-reparation-du-groupe-duree', tirage: reparation.testHours },
        blessures ? { kind: 'mer-reparation-du-groupe-blessures', tirage: reparation.woundsPerTest, label: t('sv.reparationDuGroupeBlessures') } : undefined,
      ) };
    }),
    'mer-reparation-du-groupe-blessures': (get, set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      return { applique: reparerLaCoqueParLeGroupe(get, set, step.de.result.total) };
    },
    /** Durée d'un Test de réparation au chantier : MDG 69 l.7 pour un Test réussi ; un Test raté, valeur maison
     *  (`sea-navigation.json`, `reparation.maison`). */
    'mer-reparation-du-groupe-duree': (get, _set, step) => {
      if (!step.de?.result) return;
      const horsQuai = refusDeGesteAQuai(get());
      if (horsQuai) return { applique: [entreeDeRefus(horsQuai)] };
      jouerFlowEntier(get().avancerLeTemps(minutesDeLaReparation(get(), step, step.de.result.total * 60, get().catalogue)));
      return { applique: [] };
    },
    [TEST_DE_REPARATION_PERMANENTE]: entrepris((get, _set, step) => {
      if (!step.result) return;
      const s = get();
      // L'artisan est le testeur désigné, et sa spécialité le Test qu'il a pris : les dés de la réparation les portent.
      const artisan = step.meta?.constructeur === undefined ? artisanDe(step) : {};
      const jete = { ...step, meta: { ...step.meta, ...artisan } };
      const chantier = chantierDeLaReparation(s, jete, s.catalogue);
      if (!chantier) return { applique: [entreeDeRefus({ motif: 'chantierInterrompu' })] };
      const { degats, plusLesDR, duree } = chantier.bareme;
      if (!step.result.success) return 'minutes' in duree ? { applique: [passerLesTravaux(get, minutesDeLaReparation(s, jete, duree.minutes, s.catalogue))] } : {};
      return { insert: desDeReparation(
        jete, 'minutes' in duree ? undefined : { kind: DUREE_DE_REPARATION_PERMANENTE, tirage: duree },
        { kind: DEGATS_DE_REPARATION_PERMANENTE, tirage: degats, label: t('chantier.degats'), ...(plusLesDR ? { mod: step.result.sl } : {}) },
      ) };
    }),
    [DEGATS_DE_REPARATION_PERMANENTE]: (get, set, step, hero, ctx) =>
      (ctx.steps[ctx.index + 1]?.kind === DUREE_DE_REPARATION_PERMANENTE ? undefined : acheverLaReparationPermanente(get, set, step, hero, ctx)),
    [DUREE_DE_REPARATION_PERMANENTE]: acheverLaReparationPermanente,
    'mer-reparation-temporaire': entrepris((get, _set, step) => appliquerLaReparationTemporaire(step, reparationMaritime(get().catalogue).temporaire.failDamage)),
    /** Dégâts de la réparation temporaire qui cède, à la coque qui a joué le Test, planchés à 0. MDG 69 l.15 ; MSRC 30 l.13 */
    'reparation-temporaire-degats': (get, set, step) => {
      if (!step.de?.result) return;
      const hull = coqueParId(get(), garanti(step.meta?.hullId, step.id, 'coque de l’étape'));
      if (!hull) return { applique: [entreeDeConsequencePerdue({ libelle: t('sv.reparationTemporaireDegats') }, 'cible')] };
      const n = Math.max(0, step.de.result.total);
      const faits = damageVesselHull(get, set, hull, n, { label: String(step.label), sansDeduction: true });
      set(touchActors(get()));
      noteSeaLine(get, set, faits);
      return { applique: faits };
    },
    'equipage-affaler': entrepris(affalerConsequence),
    /** Test d'équipage d'un nœud `test` de Flow (`navireOps.ouvrirLeTestDEquipage`) : cascade AUTONOME
     *  (`purpose:'test'`), dont la branche du verdict se joue ici ; la suite du Flow est celle confiée à l'étape. MDG 72 l.9 */
    testDEquipage: accompagneALaBarre((get, set, step) => {
      if (!step.result) return;
      moralDuTestDEquipage(get, set, step);
      jouerLaBranche(get, set, step.meta, issueDeLEtape(step, step.result, get().catalogue));
      return { applique: rompreEnMer(get, set, step) };
    }),
    /** Orientation quotidienne (« un Test par jour de voyage », MDG 64 l.7) → Repères / Changement de cap. */
    'equipage-orientation': entrepris((get, set, step) => {
      if (!step.result) return;
      const sea = get().travelPlan?.sea;
      if (!sea) return;
      const cat = get().catalogue;
      const signal = sea.signalPercu ? signalDuPortDArrivee(get) : undefined;
      // MDG 64 l.31, l.47
      const navigateur = step.participants?.find((r) => r.essential);
      const drDuSignal = signal ? lighthouseOrientationDR(navigateur && porteurParId(get(), navigateur.id), signal === 'clocher', cat) : 0;
      const dr = step.result.sl + drDuSignal;
      const out = orientationOutcome(dr, !!sea.minorDrift, cat);
      const navigation = { category: 'seaNavigation', id: 'sea-navigation' } as const;
      const j = [entreeDeDonnee(navigation, { nature: 'reperes', dr, ...(drDuSignal && signal ? { phare: { signal, dr: drDuSignal } } : {}), repere: dataLabel(out.desc) })];
      if (out.outcome === 'derive-mineure') patchSea(get, set, { minorDrift: true });
      noteSeaLine(get, set, j);
      if (!out.changeDeCap) return { applique: j };
      return { applique: j, insert: [garanti(tableStep({
        id: CHANGEMENT_DE_CAP, kind: CHANGEMENT_DE_CAP, worldOwner: true, icon: 'voyage/boussole', label: t('step.seaCourseChange'),
        table: { tableId: CHANGEMENT_DE_CAP, mod: out.courseChangeBonus }, stake: stakeRef('voyage', 'equipage-orientation', undefined, cat),
      }), step.id, 'tirage du changement de cap')] };
    }),
    /** Le Test préalable d'un modificateur de la zone de mer, puis son Test du jour. SWC 02 l.43, l.54 */
    [PREALABLE_DE_LA_ZONE]: entrepris((get, set, step) => {
      const issue = issueEntiere(step);
      if (!issue) return;
      noterDansLaZone(get, set, { prealable: [garanti(step.meta?.modificateurDeZone, step.id, 'modificateur de la zone'), issue.success] });
      return { insert: [etapeDeLaZoneDeMer(get)] };
    }),
    /** Le Test du jour dans la zone de mer, lu à sa table. SWC 02 l.49, l.63-67 */
    [TEST_DE_LA_ZONE]: entrepris((get, set, step) => {
      const plan = get().travelPlan;
      if (!plan?.sea?.zone) return;
      const { sea, sea: { zone: bande } } = plan;
      const zone = zoneDeMer(bande.id, get().catalogue);
      const issue = issueDeCrise(step, get().catalogue);
      const repere = repereDeLaZone(zone, issue);
      const j = [entreeDeDonnee({ category: 'seaNavigation', id: 'sea-navigation' }, { nature: 'zoneDeMer', dr: issue.sl, zone: dataLabel(zone.label), repere: dataLabel(repere.label) })];
      noteSeaLine(get, set, j);
      switch (repere.issue.kind) {
        case 'avance': {
          const reste = Math.max(0, plan.km - plan.kmDone - sea.milesToday);
          patchSea(get, set, { milesToday: sea.milesToday + Math.round(reste * (1 - 1 / repere.issue.diviseur)), zone: undefined });
          return { applique: j };
        }
        case 'demi-tour': patchSea(get, set, { milesToday: bande.de - plan.kmDone }); return { applique: j };
        case 'attente': return { applique: j, insert: [deDeLaZone(get, ATTENTE_DANS_LA_ZONE, repere.issue.heures.dice, repere.label)] };
        case 'derive': return { applique: j, insert: [deDeLaZone(get, ECART_DE_LA_ZONE, repere.issue.milles.dice, repere.label)] };
        case 'traverse': return { applique: j };
      }
    }),
    /** L'attente rogne la Progression du jour ; ce qu'il en reste se joue à un nouveau Test. SWC 02 l.65 */
    [ATTENTE_DANS_LA_ZONE]: (get, set, step) => {
      if (!step.de?.result) return;
      const { heures, milles } = noterDansLaZone(get, set, { heures: step.de.result.total });
      const reste = Math.max(0, 1 - heures / 24);
      patchSea(get, set, { milesToday: Math.round(milles * reste) });
      return reste > 0 ? { insert: [etapeDeLaZoneDeMer(get)] } : { applique: [] };
    },
    /** Le navire sort de la zone, sa route allongée de l'écart. SWC 02 l.66 */
    [ECART_DE_LA_ZONE]: (get, set, step) => {
      const plan = get().travelPlan;
      if (!step.de?.result || !plan?.sea?.zone) return;
      const { total } = step.de.result;
      const { sea, sea: { zone } } = plan;
      set({ travelPlan: { ...plan, km: plan.km + total, sea: { ...sea, milesToday: zone.de - plan.kmDone, zone: { ...zone, de: zone.de + total, a: zone.a + total } } } });
      return { applique: [] };
    },
    /** MDG 70 l.64, l.108 */
    [ETATS_DU_JOUR]: (get, set) => {
      const coque = get().travelPlan?.vehicle;
      if (!coque) return;
      const applique = etatsDuJour(coque, get().catalogue).flatMap(({ effects, stacks }) => applyTriggeredEffects(get, coque, effects, 'onRoundEnd', { set, stacks, round: 0 }));
      noteSeaLine(get, set, applique);
      persistHullWounds(get, set, coque);
      return { applique };
    },
    /** Changement de cap : un quart de tour tire encore son bord. MDG 64 l.18-27 */
    [CHANGEMENT_DE_CAP]: (get, set, step) => {
      const plan = get().travelPlan;
      if (!step.table?.result || !plan?.sea || !faitRoute(plan.sea)) return;
      const { issue: outcome, delayPct, desc } = findTableEntry(rangeesDuChangementDeCap(get().catalogue), step.table.result.die);
      if (outcome === 'quart-de-tour') {
        return { insert: [garanti(dieStep({
          id: DIRECTION_DE_LA_DERIVE, kind: DIRECTION_DE_LA_DERIVE, worldOwner: true, icon: 'voyage/boussole', label: t('step.seaDriftSide'),
          spec: { n: 1, sides: 10 }, meta: { rangee: desc },
        }), step.id, 'dé du bord de la dérive')] };
      }
      let dejaCompte = false;
      if (outcome === 'retard') {
        const tire = garanti(delayPct, step.id, 'retard du changement de cap');
        const compte = regle('mer-retards-de-cap-cumules', get().catalogue) ? 0 : plan.sea.retardDeCap ?? 0; // MDG 64 l.24-25
        dejaCompte = tire <= compte;
        if (!dejaCompte) {
          const allonge = (borne: number) => (borne <= plan.kmDone ? borne : plan.kmDone + (borne - plan.kmDone) * (100 + tire) / (100 + compte));
          const { zone } = plan.sea;
          set({ travelPlan: { ...plan, km: allonge(plan.km), sea: { ...plan.sea, retardDeCap: tire, ...(zone ? { zone: { ...zone, de: allonge(zone.de), a: allonge(zone.a) } } : {}) } } });
        }
      }
      if (outcome === 'demi-tour' && (plan.sea.causeDuJour?.cause === 'test' || plan.sea.causeDuJour?.cause === 'manqueDeBras')) patchSea(get, set, { milesToday: Math.max(-plan.kmDone, -plan.sea.milesToday) }); // MDG 63 l.130, MDG 64 l.27
      const j = [entreeDeDonnee({ category: 'seaNavigation', id: 'sea-navigation' }, { nature: 'changementDeCap', ...(dejaCompte ? { dejaCompte: true as const } : {}), rangee: dataLabel(desc) })];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    [DIRECTION_DE_LA_DERIVE]: (get, set, step) => {
      const sea = get().travelPlan?.sea;
      if (!step.de?.result || !sea) return;
      const cote = coteDeLaDerive(step.de.result.total, get().catalogue);
      const turn: Record<WindDirection, WindDirection> = { nord: cote === 'tribord' ? 'est' : 'ouest', sud: cote === 'tribord' ? 'ouest' : 'est', est: cote === 'tribord' ? 'sud' : 'nord', ouest: cote === 'tribord' ? 'nord' : 'sud' };
      patchSea(get, set, { heading: turn[sea.heading] });
      const j = [entreeDeDonnee({ category: 'seaNavigation', id: 'sea-navigation' }, { nature: 'changementDeCap', cote, rangee: dataLabel(step.meta?.rangee) })];
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** MDG 64 l.33, l.47 */
    'equipage-phare': entrepris((get, set, step) => {
      if (!step.result) return;
      patchSea(get, set, { signalPercu: step.result.success });
    }),
    /** Embuscade authorée à ancrage déterministe (#212) : réussite = préparés (pas de Surprise) ; une étape
     *  sans issue (aucune vigie, `etapeDEquipageOuDuMonde`) se lit comme un échec. */
    'equipage-embuscade': (get, set, step) => {
      const plan = get().travelPlan;
      const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan?.routeId);
      openAuthoredSeaAmbush(get, set, route, step.result?.success ?? false);
    },
    /** Le choix de Progression (MDG 73 l.9) n'a pas d'issue propre : il INSÈRE la voie retenue. */
    'merProgressionChoix': (get, set, step) => {
      if (step.meta?.construireLaProgression === true) return { insert: construireLaProgressionDuJour(get, set) };
      if (step.meta?.suiteDuJour === true) return { insert: buildPostProgressionSteps(get) };
      const nav = step.chosen === 'nav';
      const next = nav ? buildNavProgressionStep(get) : buildVoyageCrewStep(get, 'progression', 'equipage-progression');
      return next ? { insert: [next] } : undefined;
    },
    /** L'Ancre jetée ou la dérive, puis le reste du jour. MDG 63 l.130 */
    [ANCRE_OU_DERIVE]: (get, set, step) => {
      poserLaDeriveSousLeVent(get, set, step.chosen !== 'derive');
      return { insert: buildPostProgressionSteps(get) };
    },
    /** Voie NAVIGATION de la Progression (MDG 61 l.30) : le DR se lit au MÊME tableau que la voie
     *  d'équipage — même `applySeaProgress`, même suite de journée. */
    'merProgressionNavigation': entrepris((get, set, step) => {
      if (!step.result) return;
      noteManieurs(get, set, step);
      applySeaProgress(get, set, step.result.sl);
      return resteDuJour(get, step);
    }),
    /** Manche de Poursuite : l'équipage, puis le navire hostile, puis la manche suivante jusqu'à l'issue. MDG 65 l.5-50 */
    'equipage-poursuite': (get, _set, step) => {
      const voile = voileDuPoursuivantDeLaManche(get, issueDeCrise(step, get().catalogue));
      return voile && { insert: [voile] };
    },
    [LEVER_L_ANCRE]: tournerLeCabestan,
    [VOILE_ADVERSE]: (get, set, step) => (step.result
      ? { applique: jouerLaMancheDePoursuite(get, set, { equipage: { dr: garanti(step.meta?.drDeLEquipage, step.id, 'DR de l’équipage'), rate: step.meta?.equipageRate === true, arrete: step.meta?.navireArrete === true }, poursuivant: { dr: step.result.sl, rate: !step.result.success } }), insert: etapesDeLaCrise(get) } : undefined),
    /** Manche d'Évasion du Tourbillon (MDG 67 l.57-71) : chaque manche coûte des Dégâts de collision. */
    'equipage-tourbillon': accompagneALaBarre((get, set, step) => ({ applique: [...rompreEnMer(get, set, step), ...jouerLaMancheDeTourbillon(get, set, issueDeCrise(step, get().catalogue))] })),
    /** Extermination des nuisibles : MDG 73 l.43-49 ; MDG 79 l.65, l.69 */
    'equipage-extermination': entrepris((get, set, step) => {
      if (!step.result) return;
      const vessel = get().vessel;
      const inf = vessel?.infestation;
      if (!vessel || !inf) return;
      const need = garanti(step.extendedDrTarget, step.id, 'total DR de l\'extermination');
      const { heuresParTest } = garanti(entreeDe('crewTestTypes', inf.crewTestType, get().catalogue), inf.crewTestType, 'type de Test d’extermination');
      const { total: progres, done, echoue, sl } = progresDeLEtape(step.result, inf.progres, need, get().catalogue);
      const { infestation: _exterminee, ...sansInfestation } = vessel;
      set({ vessel: done ? sansInfestation : { ...vessel, infestation: { ...inf, progres, ...(sl < 0 ? { assaillie: true as const } : {}) } } });
      const extermination = { sorte: 'etendu', test: 'extermination', objet: dataLabel(inf.label), cumul: progres, cible: need } as const;
      const j: EntreeDuJournal[] = [echoue ? { ...extermination, echoue: true } : extermination];
      noteSeaLine(get, set, j);
      const duree = garanti(heuresParTest, inf.crewTestType, 'heures par Test d’extermination');
      return { applique: j, insert: [garanti(dieStep({
        id: `${step.id}-duree`, kind: 'equipage-extermination-duree', worldOwner: true, label: t('sv.exterminationDuree'), spec: { ...duree.dice }, unite: 'h', meta: step.meta,
      }), step.id, 'dé des heures d’extermination')] };
    }),
    /** Les heures que l'équipage consacre à purger la vermine. MDG 73 l.45 */
    'equipage-extermination-duree': (get, _set, step) => {
      if (step.de?.result) jouerFlowEntier(get().avancerLeTemps(step.de.result.total * 60));
    },
    /** Renflouage d'un ÉCHOUAGE (#444). MDG 67 l.7-9 */
    'mer-degagement': entrepris((get, set, step) => {
      const coque = get().travelPlan?.vehicle;
      // MDG 67 l.9
      if (!step.result?.success || !coque || !hasCondition(coque, ECHOUE, get().catalogue)) return;
      const j = retirerLEtat(coque, ECHOUE, 'tous', get().catalogue, { libelle: t('sv.degagement') });
      persistHullWounds(get, set);
      noteSeaLine(get, set, j);
      return { applique: j };
    }),
    /** Voyage rapide : les DR vont au tirage du palier. MDG 78 l.28 */
    'equipage-voyage-rapide': entrepris((get, set, step) => {
      if (!step.result) return;
      moralDuTestDEquipage(get, set, step);
      return { insert: [calculDeLHumeur(get, PALIER_RAPIDE, { crewDR: step.result.sl })] };
    }),
    /** Entretien du soir (remplace le Métier à −2 DR, MDG 73 l.61-69 ; réparation TEMPORAIRE MDG 69 l.11). */
    'equipage-entretien': entrepris((get, set, step) => {
      if (!step.result) return;
      if (!step.result.success) return;
      const { wounds } = get().travelPlan!.vehicle!;
      // MDG 69 l.15 ; MDG 73 l.67
      const j = poserLaReparationTemporaire(get, set, { libelle: t('sv.juryRepairsSource') });
      noteSeaLine(get, set, j);
      if (wounds.current >= wounds.max) return { applique: j };
      return { applique: j, insert: [garanti(dieStep({
        id: `${step.id}-blessures`, kind: BLESSURES_DE_L_ENTRETIEN, worldOwner: true, icon: 'voyage/reparer', label: t('sv.juryRepairsSource'),
        spec: { ...reparationMaritime(get().catalogue).temporaire.woundsPerRepair.dice }, unite: t('jet.unite.blessures'),
      }), step.id, 'dé des Blessures réparées à bord')] };
    }),
    [BLESSURES_DE_L_ENTRETIEN]: (get, set, step) => {
      const hull = get().travelPlan?.vehicle;
      if (!step.de?.result || !hull) return;
      const j = healVesselHull(get, set, hull, Math.min(hull.wounds.max - hull.wounds.current, step.de.result.total), { label: t('sv.juryRepairsSource') });
      noteSeaLine(get, set, j);
      return { applique: j };
    },
    /** CHOIX face au navire hostile (A5.3 #327). fuir → Poursuite ; combattre → abordage immédiat ;
     *  se soumettre → pillage `pirate-pillage-pct` de la cale + CHOIX du tribut (étape insérée). */
    'merPiratesSommation': (get, set, step) => {
      const j: EntreeDuJournal[] = [];
      if (step.chosen === 'combattre') {
        startChaseBoarding(get, set); // abordage immédiat (rencontre AUTHORÉE de la route)
      } else if (step.chosen === 'soumettre') {
        const pct = regle('pirate-pillage-pct', get().catalogue);
        const vessel = get().vessel;
        if (vessel?.cargo?.length) {
          const r = spoilCargoByPct(vessel.cargo, pct);
          if (r.pertes.length) set({ vessel: { ...get().vessel!, cargo: r.lots } });
          j.push(...faitsDeCargaison(get(), vessel.uid, r.pertes.map((p) => ({ ...p, enc: -p.enc })), cargoTotalEnc(r.lots), { libelle: t('sv.sourcePillage') }));
        } else j.push(entreeDeSansObjet(dataLabel(garanti(get().travelPlan?.sea?.boarding, 'merPiratesSommation', 'navire hostile en vue').label), { motif: 'pillageSansCargaison' }));
        const tribut = choiceStep({
          id: 'merPiratesTribut', kind: 'merPiratesTribut', icon: 'nautique/vent', actorId: seaDecider(get),
          label: t('step.seaTribut'), defaultChoice: 'livrer',
          options: [
            { key: 'livrer', label: t('opt.livrerEquipage'), detail: t('sv.detailLivrer') },
            { key: 'refuser', label: t('opt.refuser'), detail: t('sv.detailRefuser') },
          ],
        });
        return { applique: j, ...(tribut ? { insert: [tribut] } : {}) };
      } else {
        startSeaPursuit(get, set, garanti(get().travelPlan?.sea?.boarding, 'merPiratesSommation', 'navire hostile en vue'));
      }
      // La reprise du jour à la fermeture de cette séquence : la pile (`reprendreLaPile`).
      return { applique: j };
    },
    /** TRIBUT à Stromfels (A5.3 #327) : livrer un marin (`livrerLeTribut`) que désigne un dé (`merPiratesMarin`) ; refuser = abordage immédiat. MDG 74 l.13, l.40 */
    'merPiratesTribut': (get, set, step) => {
      const j: EntreeDuJournal[] = [];
      if (step.chosen === 'refuser') {
        j.push(entreeDeGeste(null, { verbe: 'refuserLeTribut' }));
        startChaseBoarding(get, set);
      } else {
        const spec = deDesPostesPerdus(get(), 1);
        const de = spec && dieStep({ id: 'merPiratesMarin', kind: 'merPiratesMarin', worldOwner: true, icon: 'nautique/vent', label: t('step.seaPiratesMarin'), spec });
        if (de) return { insert: [de] };
        j.push(...livrerLeTribut(get, set, undefined));
      }
      return { applique: j };
    },
    // MDG 74 l.13, l.40
    'merPiratesMarin': (get, set, step) => {
      if (step.de?.result) return { applique: livrerLeTribut(get, set, step.de.result.total) };
    },
    /** Désertion (MDG 74 l.61-71) : l'étape `merDesertion` porte un d100 par membre d'équipage (`desDeLaDesertion`,
     *  `shipCrew.ts`), que `trancherLaRelache` ouvre ; ceux qui tombent sous le nombre désertent.
     *  L'accostage se finalise chez `trancherLaRelache` quand l'étape se résout sur place, sinon à la clôture de la
     *  séquence (`finirLAccostage`). #387 */
    'merDesertion': (get, set, step) => {
      if (step.de?.result?.rangs) return { applique: deserter(get, set, step.de.result.rangs) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  reglesDeSucces: {
    [CREW_TEST_SUCCESS_RULE]: crewTestSuccess,
  } satisfies PartDeTable<'reglesDeSucces', typeof REGLES_DE_SUCCES>,
  famillesTirables: [
    tablesDuVoyageEnMer,
  ],
  interruptionsDePeril: {
    /** Périls d'AUTEUR de la route (`route.perils`) lus JOUR PAR JOUR — MÊME patron que le terrestre
     *  (travelFlow) : tirage à `chance` %, effets appliqués (butin attribué hors combat) ; un effet
     *  `startCombat`/`transition` INTERROMPT la traversée (reprise via `reprendreLeVoyage`). Renvoie `true` si
     *  la traversée s'est arrêtée là (combat/transition d'auteur). */
    // PROTOCOLE DE REPRISE MARITIME : les effets d'un péril interrompant s'appliquent SUR-LE-CHAMP —
    // `reprendreLeVoyage` rejoue la traversée après le combat/la transition. Déclaré au flux ; la chance de
    // chaque péril, elle, est une étape de MONDE construite par la source unique (`authorPerils.ts`).
    [SEA_PERIL_INTERRUPT]: applyPerilEffectsNow,
  } satisfies PartDeTable<'interruptionsDePeril', typeof INTERRUPTIONS_DE_PERIL>,
} satisfies FragmentDeTables;
