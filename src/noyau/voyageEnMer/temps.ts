import type { PlayerText } from '../../i18n/playerText';
import { bandeDeLaMinuterie } from '../bandesDeJoueurs';
import { etapesDuBilan, preparerLEntretienQuotidien } from '../horloge';
import { jouerLEntretienDesRoundsEcoules } from '../outOfCombatUpkeep';
import type { GroupeExpose } from '../expositionAMaladie';
import type { TravelPlan } from '../devisDeTrajet';
import { WORLD_STEP_OWNER } from '../pendings/cascade';
import type { porteursABord } from '../conseilDeBord';
import { regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../../engine/regimeDesBlessures';
import { MINUTES_PER_DAY, minutesUntilNext, dayIndex } from '../../engine/clock';
import { traverseeCommandee } from '../voyageCadence';
import { comptePorteursDeSuite, confierLaSuite } from '../effets/suites';
import { jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { fireScheduledEffects } from '../effets/effets';
import { diseaseDefs, diseaseHasCapability, maladieDeclaree } from '../../engine/disease';
import { cadenceDeContagion } from '../../engine/expositionDeMaladie';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import { openSequence } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { runCascadeImmediate } from '../piloteDeCascade';
import { checkPartyWiped } from '../partyWipe';
import { t } from '../../i18n';
import { JOURS_DU_MOIS, buildScurvySteps, joursSansFraisABord } from './vivres';
import { patchSea, noteSeaLine } from './journal';
import { millesDuJour } from './jour';

/** LDB 20 l.12-13, l.200 ; MDG 75 l.7 */
export function contagionPossibleABord(porteurs: GroupeExpose, catalogue: Catalogue): boolean {
  return regle('maladie-mode', catalogue) !== 'off' && porteurs.some((source) =>
    source.porteur.diseases?.some((maladie) => cadenceDeContagion(maladie, catalogue) !== undefined));
}

/** Minutes jusqu'au jour où le premier porteur à bord atteint un multiple de `JOURS_DU_MOIS` jours sans vivre
 *  frais (`buildScurvySteps`). MDG 75 l.29 */
export function avantLeProchainMoisSansFrais(porteurs: ReturnType<typeof porteursABord>, debut: number): number {
  const jours = Math.min(...porteurs.map(({ porteur }) => JOURS_DU_MOIS - ((porteur.regimeDeBord?.joursSansVivreFrais ?? 0) % JOURS_DU_MOIS)));
  return (minutesUntilNext(debut, 0) || MINUTES_PER_DAY) + (jours - 1) * MINUTES_PER_DAY;
}

export function prochaineEcheance(s: Jeu, maximum: number): number {
  return s.scheduledEffects.filter((effet) => bandeDeLaMinuterie(s, effet)).reduce((borne, effet) => Math.min(borne, Math.max(0, effet.executeAt - s.gameTime)), maximum + 1);
}

/** LDB 20 l.12-13 ; EDOC 052 l.73 */
export function bornerParLeCycleDeLEquipage(porteurs: ReturnType<typeof porteursABord>, debut: number, maximum: number, catalogue: Catalogue): number {
  const equipage = porteurs.find(({ id }) => id === WORLD_STEP_OWNER)?.porteur;
  for (const maladie of equipage?.diseases ?? []) {
    if (!diseaseHasCapability(maladie, 'contagious', catalogue)) continue;
    const def = diseaseDefs(catalogue)[maladie.id];
    if (maladie.minutesLeft > 0 && (!maladieDeclaree(maladie) || !def?.dureeAuFrais)) {
      const reste = debut + maladie.minutesLeft === debut ? 1 : maladie.minutesLeft;
      maximum = Math.min(maximum, reste);
    }
    if (maladieDeclaree(maladie) && def?.mutation) {
      maximum = Math.min(maximum, minutesUntilNext(debut, 0) || MINUTES_PER_DAY);
    }
  }
  return maximum;
}

/** Joue les étapes d'une phase d'entretien du jour de mer : sous ordres, d'office, les rangées de ses bandes au compte rendu
 *  du jour (`noterAuProcesVerbal`), au journal en traversée rapide, qui n'en a pas ; sinon par sa fenêtre (`openSequence`). #4172 */
export function jouerLesBandesDeSanteEnMer(
  get: Get,
  set: Set,
  steps: BuiltCascadeStep[],
  purpose: 'seaScorbut' | 'seaExposure' | 'seaExhaustion' | 'seaHealth',
  title: PlayerText,
): CascadeStep[] | undefined {
  const sequence = { title, purpose };
  return traverseeCommandee(get())
    ? runCascadeImmediate(get, set, steps, { ...sequence, ...(get().travelPlan?.sea?.fast ? {} : { rowSurface: 'pv' as const }) })
    : openSequence(get, set, { ...sequence, icon: purpose === 'seaExposure' ? 'repos/froid' : 'medical/infection', steps });
}

function suspendreLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number, reste: 'horloge' | 'entretien'): void {
  const temps = get().travelPlan?.sea?.tempsEnMer;
  if (!temps) return;
  patchSea(get, set, { tempsEnMer: { fin: temps.fin, repriseApresEffet: borneDuPas } });
  confierLaSuite(set, [{ verbe: 'reprendreLeTempsEnMer', borneDuPas, minutes, reste }]);
}

/** La journée de mer en cours accoste-t-elle (ses milles achèvent la traversée) ? */
export function accosteAujourdhui(plan: TravelPlan): boolean {
  return plan.km - Math.min(plan.km, plan.kmDone + millesDuJour(plan)) < 1e-9;
}

/** Un pas d'horloge en mer jusqu'à `borneDuPas`, de ses Rounds (LDB 16 l.76, l.105 ; #4855) à son entretien, ou du `reste`
 *  d'un pas suspendu ; rend `false` si le temps en mer ne continue pas d'ici. */
export function jouerLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number, reste?: 'horloge' | 'entretien'): boolean {
  if (!reste && jouerLEntretienDesRoundsEcoules(get, set, minutes, borneDuPas) === MAIN_RENDUE) {
    suspendreLePasEnMer(get, set, borneDuPas, minutes, 'horloge');
    return false;
  }
  if (reste !== 'entretien') {
    const avant = comptePorteursDeSuite(get());
    if (minutes > 0) jouerFlowEntier(get().avancerLHorloge(minutes));
    else fireScheduledEffects(get, set);
    if (comptePorteursDeSuite(get()) > avant) {
      suspendreLePasEnMer(get, set, borneDuPas, minutes, 'entretien');
      return false;
    }
  }
  return terminerLePasEnMer(get, set, borneDuPas, minutes);
}

/** Fin d'un pas d'horloge en mer : en rapide le jour et le scorbut au jour franchi. En détaillé, l’entretien
 *  à bord se joue à minuit sous la récupération en fin de jour, à l’arrivée sinon, avec le scorbut de qui ce repas mène à un multiple de `JOURS_DU_MOIS`. MDG 75 l.29 ; #4453 */
function terminerLePasEnMer(get: Get, set: Set, borneDuPas: number, minutes: number): boolean {
  const jourFranchi = dayIndex(borneDuPas) > dayIndex(borneDuPas - minutes);
  const plan = get().travelPlan;
  const sea = plan?.sea;
  const finDuJour = momentDeLaRecuperation(get().catalogue) === 'finDuJour';
  if (sea?.fast && minutes > 0) {
    const entretien = preparerLEntretienQuotidien(get, set, minutes);
    const steps = [...entretien.steps, ...(jourFranchi ? buildScurvySteps(get, set) : [])];
    if (steps.length
      && !jouerLesBandesDeSanteEnMer(get, set, [...etapesDuBilan(get, entretien.log), ...steps], 'seaHealth', t('sv.fastTitle'))) return false;
  } else if (plan && sea?.tempsEnMer && (finDuJour
    ? jourFranchi
    : borneDuPas >= sea.tempsEnMer.fin && accosteAujourdhui(plan))) {
    const avant = joursSansFraisABord(get, set);
    const entretien = preparerLEntretienQuotidien(get, set, minutes);
    noteSeaLine(get, set, entretien.log);
    const steps = [...entretien.steps, ...buildScurvySteps(get, set, avant)];
    if (steps.length
      && !jouerLesBandesDeSanteEnMer(get, set, steps, 'seaHealth', t('upkeep.quotidien'))) return false;
  }
  return !checkPartyWiped(get, set);
}
