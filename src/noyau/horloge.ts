/** Horloge de jeu : l'avance du temps et ce qui la suit hors combat (#668, #T2, #T3). */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { drainPendingLog, pushReveal } from './effets/journal';
import { fireScheduledEffects } from './effets/effets';
import { jouerFlowEntier, MAIN_RENDUE, type SignalDeSuite } from './effets/marche';
import {
  echeancesDuPas,
  type EcheanceDHorloge,
  type ExpositionRetenue,
  jouerLEcheance,
  jouerLesExpositions,
  pasDeLaReserve,
  porteurDeLEcheance,
  releverLesCadences,
  reserveEpuisee,
} from './clockHooks';
import { persistHullWounds } from './voyageEnMer/coque';
import { touchActors } from './combatOrParty';
import {
  daterLesPosesSansHeure,
  garderPourLeBilan,
  purgerLHorlogeAuRound,
  purgeSurAvanceDHorloge,
  vieillirAuNouvelAn,
  vivreLesMaladiesDuPas,
} from './entretien/horloge';
import { enfilerLEntretien, type DeferredUpkeepTest } from './entretien/tests';
import { prochaineAubeDuCamp } from './entretien/journee';
import { runDailyUpkeep } from './upkeep';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { isWeatherWarded } from '../engine/exposure';
import { degreDuCiel, temperatureDuCiel } from '../engine/ciel';
import { DIFFICULTE_PAR_DEFAUT } from '../engine/types';
import { meteoDuLieu } from './meteoDuLieu';
import { tenirLExpositionDesEtapes } from './voyageursDuTrajet';
import { groupeEnJeu } from './monde/combatants';
import type { Cloture } from './pendings/cloture';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { compteurDeSequence } from './sequenceOuverte';
import { ouvertureAuSlotLibre } from './piloteDeCascade';
import { libererLesPnjsHeberges } from './cascade';
import { TIME_COST } from '../engine/timeCost';
import { tempsSuspendu } from '../engine/suspension';
import { jouerLEntretienDesRoundsEcoules, reprendreEntretienDesRounds } from './outOfCombatUpkeep';
import { ouvrirLesContagions } from './combat/contagionsDeFin';
import { releaseSeatsOfDowned } from './combat/finDeCombat';
import { nightBands } from './nightBands';
import { etapesDeContagion, type ContagionSpec } from './contagion';
import { attendLaFinDuJour, calculerLesTestsDExposition, groupeAuMemeLieu, incubationPendantLeVoyage } from './expositionAMaladie';
import * as restFlow from './restFlow';
import { buildExposureBand, etapesDuCampDuGroupe } from './nuitAuCamp';
import { openSequence } from './rollSeam';
import { revealToStep } from './revealStep';
import type { BuiltCascadeStep } from './stepBrand';
import { etapesDuTrainDeVie, offrirLeTrainDeVie } from './trainDeVie';
import { attendSonDestin } from './combat/hitModifiers';
import { checkPartyWiped } from './partyWipe';
import { toursDesCompagnies } from './piloteDesCompagnies';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { jusquAuBout } from '../lib/jusquAuBout';
import { t } from '../i18n';
import { purgerLesZonesPosees } from './combatPlacement';
import { doublerLaVieDesInvoques, purgerLesInvocationsEnScene } from './summonFlow';
import { arreterLesDefautsEchus } from './defautsDeRune';
import type { EntreeDuJournal } from '../engine/journal';
import type { FaitDeJauge } from '../engine/faits';
import type { Jeu } from './etat';
import type { GesteFermable } from './actionsDuNoyau';
import type { Get, Set, SetDesClesReservees } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables } from './tablesPosees';
import { eprouverLesRegions } from './corruptionDesRegions';
import type { GestesDe } from './classesDesActions';

/** L'UNIQUE écrivain de l'avance d'horloge (#668, #1599, #2817 D7) : tout chemin qui fait passer le temps
 *  (avancerLeTemps, repos, voyages terrestre, fluvial et en mer, chantier naval) l'appelle. */
export function creerActionsDAvanceeDHorloge(get: Get, set: SetDesClesReservees) {
  return {
    avancerLHorloge: (minutes, campeurs) => {
      const aLEntree = comptePorteursDeSuite(get());
      doublerLaVieDesInvoques(get, set, minutes);
      daterLesPosesSansHeure(get, set);
      const echeances = echeancesDuPas(get, minutes, campeurs);
      const depuis = get().gameTime;
      arreterLesDefautsEchus(get, set, depuis + minutes);
      tenirLExpositionDesEtapes(get(), depuis + minutes);
      set({ gameTime: depuis + minutes });
      vieillirAuNouvelAn(get, set, depuis);
      purgerLesInvocationsEnScene(get, set);
      vivreLesMaladiesDuPas(get, set, depuis);
      eprouverLesRegions(get, set, depuis);
      purgerLesZonesPosees(get, set);
      const avant = comptePorteursDeSuite(get());
      fireScheduledEffects(get, set);
      if (echeances.length && comptePorteursDeSuite(get()) > avant) confierLaSuite(set, [{ verbe: 'echeancesDHorloge', restantes: echeances, minutes, retenues: [] }]);
      else jouerLesEcheances(get, set, echeances, minutes, []);
      return comptePorteursDeSuite(get()) > aLEntree ? MAIN_RENDUE : undefined;
    },
  } satisfies FabriqueDuNoyau;
}

/** `b` à la suite de `a` en une entrée, la même jauge du même porteur poursuivie sans changer de palier entre elles ; `undefined` sinon. */
function fondreLesJauges(a: EntreeDuJournal, b: EntreeDuJournal): EntreeDuJournal | undefined {
  if (a.sorte !== 'fait' || b.sorte !== 'fait' || a.fait.genre !== 'jauge' || b.fait.genre !== 'jauge') return undefined;
  const id = ({ jauge }: FaitDeJauge) => (typeof jauge === 'string' ? jauge : jauge.id);
  const memes = a.fait.cible === b.fait.cible && id(a.fait) === id(b.fait) && !a.fait.facteur && !b.fait.facteur && !a.fait.bande;
  return memes ? { ...b, fait: { ...b.fait, valeur: a.fait.valeur + b.fait.valeur } } : undefined;
}

/** Joue les échéances d'un pas d'horloge de `minutes`, l'une après l'autre, puis sa purge. Avant chacune, son porteur perd ce
 *  qui a échu avant elle ; l'effet qui échoit à sa minute la joue encore. La dernière de sa minute joue les
 *  Influences corruptrices `retenues` de tous leurs porteurs (`jouerLesExpositions`), et les personnes de la scène qu'elles ont atteintes y
 *  rentrent (`libererLesPnjsHeberges`). Une fenêtre ouverte emporte le reste, purge comprise. */
function jouerLesEcheances(get: Get, set: Set, echeances: EcheanceDHorloge[], minutes: number, dejaRetenues: readonly ExpositionRetenue[]): void {
  let retenues = [...dejaRetenues];
  // Une jauge que l'horloge déplace de minute en minute se dit en une ligne (`fondreLesJauges`).
  let enCours: { entree: EntreeDuJournal; actorId: string } | undefined;
  const ecrire = (): void => {
    if (!enCours) return;
    get().ecrireAuJournal([enCours.entree]);
    garderPourLeBilan(set, [enCours]);
    enCours = undefined;
  };
  // Une échéance qui ne dit rien se montre avec la suivante qui parle.
  let aMontrer = false;
  const coques: Combatant[] = [];
  const montrer = (): void => {
    if (!aMontrer) return;
    aMontrer = false;
    set(touchActors(get()));
    for (const coque of coques.splice(0)) persistHullWounds(get, set, coque);
  };
  for (const [i, echeance] of echeances.entries()) {
    const { h, coque } = porteurDeLEcheance(get, echeance.porteur);
    const suivante: EcheanceDHorloge | undefined = echeances[i + 1];
    const derniere = suivante?.minute !== echeance.minute;
    const avant = comptePorteursDeSuite(get());
    const exposer = (): EntreeDuJournal[] => {
      const dues = retenues;
      retenues = [];
      return jouerLesExpositions(get, set, dues);
    };
    if (!h || h.dead || attendSonDestin(get(), h)) {
      if (derniere) get().ecrireAuJournal(exposer());
      if (comptePorteursDeSuite(get()) === avant) continue;
      montrer();
      ecrire();
      confierLaSuite(set, [{ verbe: 'echeancesDHorloge', restantes: echeances.slice(i + 1), minutes, retenues }]);
      return;
    }
    const purge = purgerLHorlogeAuRound(get, set, h, echeance.minute - 1);
    if (purge.length) {
      ecrire();
      get().ecrireAuJournal(purge);
    }
    const purgeSuspendue = comptePorteursDeSuite(get()) > avant;
    let dites = purge.length;
    if (!purgeSuspendue && !h.dead && !attendSonDestin(get(), h)) {
      const lignes = [...jouerLEcheance(get, set, h, echeance, retenues), ...(derniere ? exposer() : []), ...drainPendingLog(get, set).map((e) => e.entree)];
      if (!get().battle) ouvrirLesContagions(get, set, [h.id]); // LRCC 23 l.399
      dites += lignes.length;
      for (const entree of lignes) {
        const suite = enCours && fondreLesJauges(enCours.entree, entree);
        if (!suite) ecrire();
        enCours = { entree: suite ?? entree, actorId: h.id };
      }
    } else if (derniere && !purgeSuspendue) get().ecrireAuJournal(exposer());
    aMontrer = true;
    if (coque && !coques.includes(coque)) coques.push(coque);
    // La coque au mouillage se rebâtit à chaque lecture (`navireVise`).
    if (dites || comptePorteursDeSuite(get()) > avant || (coque && coque !== get().travelPlan?.vehicle)) montrer();
    if (comptePorteursDeSuite(get()) > avant) {
      ecrire();
      confierLaSuite(set, [{ verbe: 'echeancesDHorloge', restantes: echeances.slice(purgeSuspendue ? i : i + 1), minutes, retenues }]);
      return;
    }
  }
  montrer();
  ecrire();
  purgeSurAvanceDHorloge(get, set, minutes);
  libererLesPnjsHeberges(get, set);
  releverLesCadences(get);
}

/** Prépare l'entretien quotidien du pas d'horloge après les Rounds, et les Tests d'`exposition` que le pas a fait devoir. */
export function preparerLEntretienQuotidien(get: Get, set: Set, minutes: number, exposition: readonly ContagionSpec[] = []) {
  if (!get().battle && minutes >= TIME_COST.combatRound) releaseSeatsOfDowned(get, set);
  const deferred: DeferredUpkeepTest[] = [];
  const contagion = [...exposition];
  const camps: BuiltCascadeStep[] = [];
  const log = runDailyUpkeep(get, set, { onDeferTest: (t) => deferred.push(t), onContagion: (c) => contagion.push(c),
    onCamp: (campeurs, day) => camps.push(...etapesDuCampDuGroupe(get, campeurs, day)) }).flatMap(({ entree, repas }) => repas ? [] : [entree]);
  const s = get();
  return { steps: [...nightBands([...restFlow.deferredUpkeepSteps(s, deferred, 0, s.catalogue), ...camps], get), ...etapesDeContagion(get, set, contagion)], log };
}

const bilanDuJour = (lines: EntreeDuJournal[]) => ({ kind: 'round', title: t('upkeep.quotidien'), lines }) as const;

/** Le bilan de la journée écoulée (`preparerLEntretienQuotidien`), montré en tête de la séquence qui en joue les Tests ; rien
 *  sans ligne, ni dans un jeu qui joue l'entretien d'office. MyEdO/game#5819 */
export const etapesDuBilan = (get: Get, log: EntreeDuJournal[]): BuiltCascadeStep[] =>
  (log.length && !get().reglageDuTour?.entretienDOffice ? [revealToStep(bilanDuJour(log), compteurDeSequence(get()), { icon: 'temps/nuit' })] : []);

/** CRB 038 l.13+31, CRB 039 l.173-175. Une avance directe (chantier naval, par
 *  exemple) ne doit pas préparer deux clôtures sur la même fiche. Les Rounds,
 *  puis les effets programmés, peuvent rendre la main avant l'entretien du jour.
 *  La reprise distingue les minutes déjà avancées de celles encore à jouer. La séquence qu'un pas ouvre et qu'aucun
 *  siège ne tient se joue d'office (`ouvertureAuSlotLibre`) ; son terme reprend l'avance. Cède après chaque tour de
 *  compagnie (`avancerAvecEntretien` avance d'une traite). MyEdO/game#5982 */
export function* avanceAvecEntretien(get: Get, set: Set, restantes: number, reprise?: Extract<Cloture, { verbe: 'reprendreEntretienDeLHorloge' }>): Generator<void, void> {
  yield* ouvertureAuSlotLibre(get, set, pasDHorloge(get, set, restantes, reprise));
}

function* pasDHorloge(get: Get, set: Set, restantes: number, reprise?: Extract<Cloture, { verbe: 'reprendreEntretienDeLHorloge' }>): Generator<void, void> {
  while (reprise || restantes > 0) {
    const s = get();
    const avant = comptePorteursDeSuite(s);
    const entretien = compteurDeSequence(s, 'upkeep');
    const jour = dayIndex(s.gameTime);
    // Un remède encore actif à minuit peut expirer avant l’arrivée, même en une journée ; le camp d'une aube nourrit le
    // minuit suivant (LDB 09 l.552 ; MyEdO/game#5859) ; la fin du jour éprouve ceux qu'une maladie y expose (LRCC 65 l.59).
    const minuit = (jour + 1) * MINUTES_PER_DAY;
    const aube = prochaineAubeDuCamp(s);
    const coupes = s.battle ? [] : [
      ...(momentDeLaRecuperation(s.catalogue) === 'finDuJour' || s.party.some(tempsSuspendu) || attendLaFinDuJour(get, set) ? [minuit] : []), ...(aube === undefined ? [] : [aube]),
    ];
    const minutes = reprise?.minutes ?? pasDeLaReserve(get, Math.min(restantes, ...coupes.map((coupe) => coupe - s.gameTime)));
    // LDB 20 l.200 ; MSR 53 l.21
    const contagion = reprise ? reprise.contagion ?? [] : calculerLesTestsDExposition(get, set, minutes, [groupeAuMemeLieu(get, set)], incubationPendantLeVoyage(get));
    const suite = { verbe: 'reprendreEntretienDeLHorloge', minutes, ...(contagion.length ? { contagion } : {}) } as const;
    if (!reprise) {
      restantes -= minutes;
      if (jouerLEntretienDesRoundsEcoules(get, set, minutes, s.gameTime + minutes) === MAIN_RENDUE) {
        confierLaSuite(set, [{ ...suite, ...(restantes ? { restantes } : {}) }]);
        return;
      }
    }
    if (!reprise?.apresLHorloge) {
      if (get().avancerLHorloge(minutes) === MAIN_RENDUE) {
        confierLaSuite(set, [{ ...suite, apresLHorloge: true, ...(restantes ? { restantes } : {}) }]);
        return;
      }
    }
    reprise = undefined;
    terminerLePasDHorloge(get, set, minutes, contagion);
    yield* toursDesCompagnies(get, set);
    if (restantes > 0 && (comptePorteursDeSuite(get()) > avant || compteurDeSequence(get(), 'upkeep') > entretien)) {
      confierLaSuite(set, [{ verbe: 'avancerHorloge', minutes: restantes }]);
      return;
    }
  }
}

function avancerAvecEntretien(get: Get, ...suite: Parameters<typeof avanceAvecEntretien> extends [Get, ...infer S] ? S : never): SignalDeSuite {
  const avant = comptePorteursDeSuite(get());
  jusquAuBout(avanceAvecEntretien(get, ...suite));
  return comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined;
}

function terminerLePasDHorloge(get: Get, set: Set, minutes: number, contagion: readonly ContagionSpec[]): void {
  const { steps, log } = preparerLEntretienQuotidien(get, set, minutes, contagion);
  if (get().battle) {
    // #253
    if (log.length) pushReveal(get, set, bilanDuJour(log));
    enfilerLEntretien(get, set, steps);
  } else {
    if (steps.length) openSequence(get, set, { title: t('upkeep.quotidien'), icon: 'temps/nuit', purpose: 'upkeep', steps: [...etapesDuBilan(get, log), ...steps, ...etapesDuTrainDeVie(get)] });
    else {
      if (log.length && !get().reglageDuTour?.entretienDOffice) pushReveal(get, set, bilanDuJour(log), { purpose: 'upkeep' });
      offrirLeTrainDeVie(get, set);
    }
  }
  checkPartyWiped(get, set);
}

/** Refus du verbe `laisserPasserLeTemps` : en combat (le temps s'y compte en Rounds), sous un tour de campagne (le temps
 *  y passe par `resoudreLeTour`, plan § 3.12), sous une fenêtre qui tient la main (`surfaceTientLaMain`), ou une durée qui
 *  n'est pas un nombre entier de minutes, au moins une ; `null` : le temps passe. Verdict UNIQUE du verbe, de son offre
 *  (`gesteDeLaisserPasserLeTemps`) et de la réparation par un héros (`refusDeReparerParLeMetier`). PUR. */
export function refusDeLaisserPasserLeTemps(s: Jeu, minutes: number): RaisonDuRefus | null {
  if (s.battle) return { motif: 'tempsEnRounds' };
  if (s.tourDeCampagne) return { motif: 'tempsParLeTour' };
  if (surfaceTientLaMain(s)) return { motif: 'mainTenue' };
  return Number.isInteger(minutes) && minutes > 0 ? null : { motif: 'dureeNonEntiere' };
}

/** L'offre de laisser passer `minutes` minutes (`laisserPasserLeTemps`) : son refus, `refusDeLaisserPasserLeTemps`. PUR. */
export function gesteDeLaisserPasserLeTemps(s: Jeu, minutes: number): GesteFermable {
  return { geste: { verbe: 'laisserPasserLeTemps', args: [minutes] }, refus: refusDeLaisserPasserLeTemps(s, minutes) };
}

type EcheanceDExposition = Extract<Cloture, { verbe: 'poursuivreLAttente' }>['echeance'];

/** CRB 037 l.55. Le voyage et le repos tiennent leur propre calendrier. Une autre avance
 *  d'horloge rompt la continuité d'une attente, comme un abri ou un changement de cadence. */
function pasDeLAttente(get: Get, minutes: number): { duree: number; echeance?: EcheanceDExposition } {
  const s = get();
  if (s.travelPlan) return { duree: minutes };
  const id = temperatureDuCiel(meteoDuLieu(s), s.catalogue);
  const def = id && degreDuCiel('temperature', id, s.catalogue);
  // CRB 038 l.13+31. Même à l'abri, laisser la validation de la Faim ou de la Soif
  // exposer une plaie pour le jour suivant avant d'en préparer la clôture.
  const borne = momentDeLaRecuperation(s.catalogue) === 'finDuJour'
    ? Math.min(s.gameTime + minutes, (dayIndex(s.gameTime) + 1) * MINUTES_PER_DAY) : s.gameTime + minutes;
  if (!id || !def || !def.exposure || !def.testEveryHours) return { duree: borne - s.gameTime };
  const intervalle = def.testEveryHours * 60;
  const groupe = groupeEnJeu(s);
  // L'entretien du jour précède le prochain Test d'Exposition, même à heure égale.
  let fin = borne;
  for (const h of groupe) {
    if (isWeatherWarded(h, def.exposure, s.catalogue) || tempsSuspendu(h)) {
      delete h.attenteExposee;
      for (const e of h.activeEffects ?? []) {
        if (e.weatherImmune && e.duration.scale === 'clock' && e.duration.until > s.gameTime) fin = Math.min(fin, e.duration.until);
      }
      continue;
    }
    let a = h.attenteExposee;
    if (!a || a.jusqua !== s.gameTime || a.volet !== def.exposure || a.intervalle !== intervalle) {
      h.attenteExposee = a = { volet: def.exposure, intervalle, jusqua: s.gameTime, prochainTest: s.gameTime + intervalle };
    }
    fin = Math.min(fin, a.prochainTest);
  }
  const heros: string[] = [];
  for (const h of groupe) {
    const a = h.attenteExposee;
    if (!a) continue;
    if (a.prochainTest === fin) {
      heros.push(h.id);
      delete h.attenteExposee;
    } else a.jusqua = fin;
  }
  const temperature = { id, volet: def.exposure, difficulte: def.difficulty ?? DIFFICULTE_PAR_DEFAUT };
  return { duree: fin - s.gameTime, ...(heros.length ? { echeance: { heros, temperature } } : {}) };
}

/** CRB 037 l.55-59. Résoudre chaque bande à son heure, avant de courir le délai mortel. L'attente s'arrête à la minute où la
 *  réserve d'une coque s'épuise (`pasDeLaReserve`) : le reste n'est pas joué. DPG 30 l.117 */
function poursuivreLAttente(get: Get, set: Set, minutes: number, echeance?: EcheanceDExposition): void {
  while (minutes > 0 || echeance) {
    const avant = comptePorteursDeSuite(get());
    const entretien = compteurDeSequence(get(), 'upkeep');
    if (echeance) {
      const { heros } = echeance;
      const vivants = groupeEnJeu(get()).filter((h) => heros.includes(h.id));
      const { bande, applique } = buildExposureBand(get, vivants.map((h) => h.id), echeance, 1, { attente: true });
      for (const ligne of applique) get().ecrireAuJournal(ligne);
      const titre = echeance.temperature.volet === 'froid' ? 'eff.expoFroidTitre' : 'eff.expoChaleurTitre';
      openSequence(get, set, { title: t(titre), icon: 'repos/froid', purpose: 'upkeep', steps: bande });
      echeance = undefined;
    } else {
      const sure = reserveEpuisee(get()) ? minutes : pasDeLaReserve(get, minutes);
      const pas = pasDeLAttente(get, sure);
      minutes = sure < minutes && pas.duree === sure ? 0 : minutes - pas.duree;
      echeance = pas.echeance;
      jouerFlowEntier(get().avancerLeTemps(pas.duree));
    }
    // Une bande d'entretien peut tenir la main sans porter de suite elle-même.
    if (comptePorteursDeSuite(get()) > avant || compteurDeSequence(get(), 'upkeep') > entretien) {
      if (minutes > 0 || echeance) confierLaSuite(set, [{ verbe: 'poursuivreLAttente', minutes, echeance }]);
      return;
    }
  }
}

/** Les actions que `creerActionsDHorloge` joue. */
export interface ActionsDHorloge {
  /** Le TEMPS PASSE hors combat de `minutes` minutes (noyau/horloge) : l'horloge avance, puis l'entretien de chaque
   *  jour franchi (`avancerLeTemps`). Refus DIT en combat, sous un tour de campagne (le temps y passe par
   *  `resoudreLeTour`), sous une fenêtre qui tient la main, et d'une durée qui n'est pas un nombre entier de minutes, au
   *  moins une (`refusDeLaisserPasserLeTemps`). */
  laisserPasserLeTemps: (minutes: number) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  laisserPasserLeTemps: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDHorloge>;

export function creerActionsDHorloge(get: Get, set: Set) {
  return {
    laisserPasserLeTemps: (minutes) => {
      const refus = refusDeLaisserPasserLeTemps(get(), minutes);
      if (refus) return void refuserGeste(get, set, refus);
      poursuivreLAttente(get, set, minutes);
    },
    avancerLeTemps: (minutes) => avancerAvecEntretien(get, set, minutes),
  } satisfies FabriqueDuNoyau;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** L'horloge avance APRÈS le Flow de son site — verbe de CLÔTURE (#1508). */
    avancerHorloge: (get, _set, c) => { jouerFlowEntier(get().avancerLeTemps(c.minutes)); },
    echeancesDHorloge: (get, set, c) => jouerLesEcheances(get, set, c.restantes, c.minutes, c.retenues),
    reprendreEntretienDesRounds: (get, set, { reprise }) => { reprendreEntretienDesRounds(get, set, reprise); },
    poursuivreLAttente: (get, set, c) => poursuivreLAttente(get, set, c.minutes, c.echeance),
    reprendreEntretienDeLHorloge: (get, set, c) => { jouerFlowEntier(avancerAvecEntretien(get, set, c.restantes ?? 0, c)); },
  },
} satisfies FragmentDeTables;
