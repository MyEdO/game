/**
 * Entretien QUOTIDIEN du groupe (#T2/#T3) — source unique, anti-double-comptage.
 *
 * « Tout est horodaté » : `runDailyUpkeep` traite les FRANCHISSEMENTS DE JOUR entre `lastUpkeepDay` et le jour
 * courant, et les aubes de la réserve et des bêtes hors du groupe depuis `derniereAubeDeLaReserve`. Ses appelants : le pas
 * d'horloge (`preparerLEntretienQuotidien`, `horloge.ts`), la nuit (`buildNightCascade`) et le sommeil d'office
 * (`sleepParty`, `restFlow.ts`) ; le voyage DIFFÈRE l'entretien à la cascade de nuit (plus bas).
 *
 * Par journée écoulée et par héros (#T3 — cascade RAW) :
 *  1. repas sur le garde-manger du jour, le Talent d'un des siens (`nourrisDuJour`), la cale du navire à bord en mer, le sac (LDB 66 l.20) sinon, ou faim
 *     (LDB 18 l.337-343) — cf. `engine/provisions` ;
 *  2. cycle du minuit des MALADIES, puis leur vie jusqu'au minuit suivant (LDB 20 : temps CALENDAIRE, repos ou pas) —
 *     `dailyDiseaseUpkeep` ; jusqu'à ce minuit, elles ont vécu au pas de l'horloge (`vivreLesMaladiesDuPas`) (+ soins d'un soignant du groupe ou d'un veilleur de la scène où le groupe se tient
 *     depuis le début de la journée soldée, `enSceneDepuis`, `veilleursDeLaScene`, LDB 09 l.265) ;
 *  3. CONVALESCENCE des Blessures critiques (LDB 18 l.222 : « un nombre de jours égal à 30 – votre Bonus d'Endurance »,
 *     calendaire) — `tickTraumaRecovery`.
 *  4. effets du RÉVEIL authorés en DONNÉE (`onWake`, le jour d'une nuit jouée) — `fireWakeTriggers`
 *     (noyau/clockHooks), sans code par KIND de porteur.
 *  5. TRAIN DE VIE : jours comptés et semaines jugées — `jugerLesTrainsDeVie` (noyau/trainDeVie), LDB 08 l.93-101.
 *  6. GAGES : chaque semaine franchie, la solde des membres à gages — `reglerLesGages` (noyau/gages), LDB 75 l.5.
 *  7. EXPLOITATIONS : ce que les biens des héros rapportent et coûtent, noté — `noterLesExploitations` (noyau/exploitations),
 *     Salzenmund 65 l.74-95.
 * Par journée et par bête ou serviteur possédé (`betesEntretenues`), à sa place (`placesDesBetes`) : pour la bête, pitance, écurie
 * (celle d'une Entreprise, `ecuriesDEntreprise`, puis celle du lieu ou de l'auberge), soins ou négligence ; plaies, maladies, récupération.
 * AA 09 l.13-15, l.167 ; LDB 66 l.14 ; LDB 20 l.10-14 ; LSS 41 l.45
 * (Corruption : AUCUN déclencheur temporel dans LDB 19 — rien à câbler, vérifié à la source ; les
 * mutations à cadence quotidienne des suppléments passent par leurs effets `onHorloge`, que joue l'avance de l'horloge.)
 *
 * `purgeClockEffects` (appelé à CHAQUE passage, même sans franchissement de jour) dissipe les effets
 * à durée d'HORLOGE arrivés à échéance : contrecoups d'incantation `castPenalties.untilTime`
 * (LDB 46/40 — « Pensez à vos actes » une semaine, Drain de puissance N minutes…). Sa cadence n'est
 * PAS l'entretien mais la COUTURE du temps (`purgeSurAvanceDHorloge` ← `avancerLHorloge`) :
 * le voyage terrestre et la journée de mer avancent l'horloge et DIFFÈRENT l'entretien à la cascade
 * de nuit.
 *
 * Importe le moteur, les données, l'i18n et, du noyau : `battleRng`, `rollSeam`, le bus d'horloge (`clockHooks`, `bus`,
 * `flowTypes`), les porteurs à bord (`shipCrew`), le train de vie (`trainDeVie`), les gages (`gages`), les exploitations (`exploitations`), le travail des compagnies (`travailDesCompagnies`), la bourse (`bourseFlow`), `pendings` et les PNJ de la scène (`monde/sceneNpc`,
 * `monde/resolveursDuNarratif`).
 */
import { reunirLesBourses } from '../engine/bourse';
import { isWeatherWarded, mettreALAbri, perilDExposition } from '../engine/exposure';
import { fateSaveOrDie } from '../engine/fortune';
import { attendSonDestin } from './combat/hitModifiers';
import { severiteDExposition, type Weather } from '../engine/travelStages';
import { isIndoor } from './monde/scene';
import {
  meteoDuLieu,
  rendreLeCiel,
  tempsSubiPar,
} from './meteoDuLieu';
import { engagerLesRecueillis, porteursABord, reposerLesBlesses, tickCampaignVesselWeek } from './shipCrew';
import { cloreLAventureDesRunes } from './defautsDeRune';
import { jugerLesTrainsDeVie } from './trainDeVie';
import { soignerLesCompagnies } from './medicFlow';
import { reglerLesGages, repasPayes } from './gages';
import { suivreLesAffiches } from './recrutement';
import { noterLesExploitations } from './exploitations';
import { payerLeTravail } from './travailDesCompagnies';
import { WORLD_STEP_OWNER } from './pendings';
import {
  etapeResumee,
  ouSeTient,
  accosteEnToutLieu,
  villeDuLieu,
} from './worldMap';
import { nourrisAuSite } from './milieuxDeLaCarte';
import { baseHoursPerDay } from './travelFlow';
import type { StageContext } from './travelPostes';
import { heuresDuJour, trajetDEtape, voyageursDuHeros } from './voyageursDuTrajet';
import { plaiesOuvertesActives } from '../engine/plaiesOuvertes';
import { avecLesDus } from './maladiesALaPorte';
import { avancerLesMaladies, tempsALEntretien, infectionsActives, aggravationDeLInfection } from '../engine/disease';
import { testDeRegle } from '../engine/reglesChiffrees';
import { aubeApresNuits, dawnMinute, dayIndex, joursParSemaine, MINUTES_PER_DAY, semainesCompletes, toDate } from '../engine/clock';
import { faitsDuRecalcul } from '../engine/faitsDeJauge';
import { desDuRecalcul, type DeDuRecalcul } from './jaugesALaPorte';
import { jaugesTenues, reglerLesJauges, relacherLesTenues, type Jauge } from '../engine/jauges';
import {
  dailyFoodUpkeep,
  dailyWaterUpkeep,
  feedFromMeal,
  jourSansSoins,
  lassitudeDuJour,
  lotPerime,
  noterLeRepas,
  rationsDeCale,
  rationsDeLaCale,
  rationsDuSac,
  rationCount,
  rationsPour,
  testDeFaimHorsDesJours,
  vivresAssuresParmi,
  eauAssureeParmi,
  vivresDuGroupe,
  fourrageDeLEtape,
  type GardeManger,
  type LotDeVivres,
} from '../engine/provisions';
import { coqueVisee, faitsDesVivres, navireVise } from './navireOps';
import { persistHullWounds } from './seaVoyageFlow';
import { rendreLesAvaries } from './reparationEnRoute';
import { peutTenter, testValue } from '../engine/skills';
import { estUnAnimal, HEAL_SKILL, SOIN_AUX_ANIMAUX } from '../engine/healing';
import {
  differerReveilDuDormeur,
  echoirLesEffets,
  echoirPionsLies,
  echuAHorloge,
  pionLieEchu,
  purgerLesEtats,
  removeActiveEffects,
  syncDerivedConditions,
  finDEffet,
  suivreLaSuspension,
} from '../engine/conditions';
import { prisesEntieres, recomputeLoadout, retirerLesUnites } from '../engine/items';
import {
  type CastPenalty,
  type Combatant,
  type ConditionInstance,
  type ContexteDeTest,
  type Difficulty,
  type ItemInstance,
  type UpkeepDeferTest,
  type TestIds,
} from '../engine/types';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { openSequence, rollStep, type LigneMontee } from './rollSeam';
import { compteurDeSequence } from './cascade';
import {
  applyRecoveryDay,
  cureDiseases,
  cloreLEtapeDeRepos,
  reposeDepuisLAube,
  dailyDiseaseUpkeep,
  vivreLesMaladiesDeLaFiche,
  needsRecoveryRoll,
  testDeRecuperation,
  nuitDuDormeur,
} from '../engine/rest';
import type { CycleDeFiche } from '../engine/disease';
import { incubationPendantLeVoyage } from './expositionAMaladie';
import { t } from '../i18n';
import { tickTraumaRecovery } from '../engine/trauma';
import { applyOps } from '../engine/ops';
import { rechargerPourLAventure } from '../engine/recharge';
import { traitCapability } from '../engine/traits/dispatch';
import { coquesHorsBataille, fireWakeTriggers } from './clockHooks';
import { fichesGardees, veilleursDeLaScene } from './monde/sceneNpc';
import { garderLesFichesDesPnj, hebergerLePnjGarde } from './combatPlacement';
import { bus, EVT } from './bus';
import { harmoniserLesBetes } from './dressageDInterlude';
import { apportsEffectifs, entrepriseDe, entrepriseEnFonction, etablissementsDEntreprise } from './entreprises';
import { estALOeuvre, marquesActives } from '../engine/croissances';
import { memeVille } from '../engine/factions';
import { eprouverLaRegion, finitHorsDeSaRegion } from './maladiesDeRegion';
import {
  compagnieAuMonde,
  compagnieParId,
  effectifDesVoyageurs,
  herosPlaces,
  reserveDuGroupe,
  reserveSoumiseALEntretien,
} from './compagnies';
import { bandesDesJoueurs } from './sieges';
import {
  lieuALaBorne,
  membresALaScene,
  membresAuLogement,
  membresNonLoges,
  noteDuService,
  placesDesBetes,
  reserveAuMonde,
  sceneDuGroupeDepuis,
  sceneDuLogement,
  sejourClos,
  sejourEnAttente,
  serviceDuLieu,
  type PlaceDeLaBete,
  type ServiceDuLieu,
} from './lieuDeLaReserve';
import { cotisationDeLaCompagnie, faitsDuMouvement, payFromGroup, refusDuMontant, type Cotisation } from './bourseFlow';
import { eauDuLieu } from './etatsPosesDesLieux';
import { lieuDuFret } from './etatsDesLieux';
import { contagionsDesCouchages, deferredUpkeepSteps, etapesDuCamp, serviceBrass, type PendingRest } from './restFlow';
import { dataLabel } from '../data/schemas/dataLabel';
import { estVivante } from '../engine/possession';
import { touchActors } from './combatOrParty';
import { nightBands } from './nightBands';
import {
  apresLeReport,
  avecLaBataille,
  inBattleId,
  betesEntretenues,
  betesALEntretien,
  ecrireActeur,
  ecrireLePorteur,
  laBeteEnJeu,
  minuteVecue,
  porteurParId,
  possessionEnJeu,
  possessionsDesBetesTouchees,
  estMembreHorsGroupe,
} from './monde/combatants';
import { jouerLesFinsDEffet } from './combat/triggeredTest';
import { etapesDeContagion, type ContagionSpec } from './contagion';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type {
  FicheDePnjGardee,
  Jeu,
  Logement,
  MembreDeLaReserve,
  Compagnie,
} from './etat';
import { sceneDuRegistre } from './monde/registreDesScenes';

import type { Get, Set } from './flowTypes';
import type { BuiltCascadeStep } from './stepBrand';
import type { OpsCtx } from '../engine/ops';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { pitanceDeLaCreature } from '../data/schemas/catalogue/porteurs';
import { entreeDeFait, faitDeLogement, type Applique } from '../engine/faits';
import { fromBrass, fromBrassParCle, toBrass, type Money } from '../engine/money';
import { compteOuvert, compterLaDepense, coutDUnJour, trainDeVieCompte } from '../engine/trainDeVie';
import { garanti } from '../lib/garanti';
import { REGLE_DU_STATUT } from '../engine/ruleRefs';
import type { EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { aDessouler, modificateursDuDessoulage } from '../engine/drunkenness';
import { matinDe, nourrirLesObjets } from '../engine/magieDesObjets';
import { tempsSuspendu } from '../engine/suspension';

/** Un membre de la réserve soumis à l'entretien et ce que lui sert chacun de ses logements ; `membre` se relit après une
 *  note impayée (`sejourClos`). */
interface ServicesDuMembre { membre: MembreDeLaReserve; services: Map<Logement, ServiceDuLieu> }

interface LigneDEntretien {
  entree: EntreeDuJournal;
  /** Le héros, la bête ou la compagnie qui la porte (`JeuDuNoyau.ecrireAuJournal`). */
  actorId?: string;
  /** Un vivre du repas du jour (`FoodUpkeepResult.vivres`). */
  repas?: true;
}

function lignesDEntretien(entrees: readonly EntreeDuJournal[], actorId?: string): LigneDEntretien[] {
  return entrees.map((entree) => ({ entree, actorId }));
}

/** Écrit au journal les `lignes`, chacune portée par son acteur. */
function ecrireLesLignes(get: Get, lignes: readonly LigneDEntretien[]): void {
  for (const { entree, actorId } of lignes) get().ecrireAuJournal(entree, actorId);
}

/** Purge les effets à durée d'HORLOGE arrivés à échéance (`untilTime` ≤ maintenant) : contrecoups
 *  d'incantation (LDB 46/40) ET buffs de sort à durée en minutes/heures/jours (LDB 47 — cascade #T3).
 *  Appelée par la COUTURE du temps (`purgeSurAvanceDHorloge`, tirée par `avancerLHorloge`) ET par
 *  l'entretien quotidien, sur les porteurs que l'horloge suit (`surLesPorteursDHorloge`).
 *  `ecoulees`, les minutes de l'avance, disent le jour franchi (`rendreLePremierDegat`) et les matins passés
 *  (`nourrirLesObjets`).
 *  RENVOIE les dissipations (reprises dans le rapport du jour au franchissement). */
export function purgeClockEffects(get: Get, set: Set, ecoulees = 0): LigneDEntretien[] {
  const { gameTime: now } = get();
  const nouveauJour = dayIndex(now) > dayIndex(now - ecoulees);
  const expiredLog: LigneDEntretien[] = [];
  surLesPorteursDHorloge(get, set, (h) => {
    if (attendSonDestin(get(), h)) return false;
    const purge = purgerLHorlogeDuPorteur(get, set, h, now);
    expiredLog.push(...lignesDEntretien(purge.lignes, h.id));
    const rendu = nouveauJour && rendreLePremierDegat(h);
    const matin: EntreeDuJournal[] = [];
    const nourri = nourrirLesObjets(h, now - ecoulees, now, matin, get().catalogue);
    expiredLog.push(...lignesDEntretien(matin, h.id));
    return purge.mute || rendu || nourri || purge.lignes.length > 0;
  });
  ecrireLesLignes(get, expiredLog);
  return expiredLog;
}

/** Ajoute à l'âge de chaque porteur vivant les Nouvel An passés depuis la minute `depuis` (règle
 *  `vieillissement-au-nouvel-an`). */
export function vieillirAuNouvelAn(get: Get, set: Set, depuis: number): void {
  const { catalogue: cat, gameTime } = get();
  surLesPorteursDHorloge(get, set, (h) => {
    if (h.dead || h.details?.age === undefined) return false;
    const ans = toDate(gameTime, cat).year - toDate(Math.max(depuis, minuteVecue(get(), h.id) ?? depuis), cat).year;
    if (ans <= 0 || !regle('vieillissement-au-nouvel-an', cat)) return false;
    h.details = { ...h.details, age: h.details.age + ans };
    return true;
  });
}

/** Le premier minuit que l'entretien quotidien n'a pas encore joué : aucune fiche ne vit au-delà. */
const minuitNonEntretenu = (s: Pick<Jeu, 'lastUpkeepDay'>): number => (s.lastUpkeepDay + 1) * MINUTES_PER_DAY;

/** Fait vivre aux maladies le pas d'horloge parti de la minute `depuis` : celles d'une fiche suivie jusqu'au minuit que
 *  l'entretien doit encore (`minuitNonEntretenu`), celles de l'équipage collectif jusqu'à l'heure, leurs minuits et ses repas à
 *  l'escale compris. Sous `maladie-mode` éteinte, ou son temps suspendu, une fiche ne vit pas ce temps, qui ne lui sera plus dû. Ce qu'elles doivent
 *  s'ouvre à la porte (`avecLesDus`) ; les lignes attendent le prochain bilan. LDB 20 l.10-14 ; MDG 14 l.39, l.208, l.232 ; ADE3 47 l.57 */
export function vivreLesMaladiesDuPas(get: Get, set: Set, depuis: number): void {
  const { gameTime, vessel, catalogue: cat } = get();
  const jusqua = Math.min(gameTime, minuitNonEntretenu(get()));
  const eteinte = regle('maladie-mode', cat) === 'off';
  const incubation = incubationPendantLeVoyage(get);
  const perdre = crochetsDeBlessure(get, set).onPerteHorsCoup;
  avecLesDus(get, set, (ouvrir, differer) => {
    const lignes: LigneDEntretien[] = [];
    surLesPorteursDHorloge(get, set, (h, { suivi, sceneId }) => {
      if (!suivi || h.dead || attendSonDestin(get(), h) || !(h.diseases?.length || h.finsDeSymptome)) return false;
      if (eteinte || tempsSuspendu(h)) for (const dz of h.diseases ?? []) dz.vecueJusqua = gameTime;
      else {
        const defer = differer(h, sceneId);
        lignes.push(...lignesDEntretien(vivreLesMaladiesDeLaFiche(h, { depuis, jusqua }, tempsALEntretien(defer, cat), defer, incubation && ((id) => incubation(h.id, id)), cat, perdre), h.id));
      }
      return true;
    });
    const equipage = porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER);
    if (equipage) {
      const aTerre = vessel?.escale !== undefined && !accosteEnToutLieu(vessel, cat);
      lignes.push(...lignesDEntretien(avancerLesMaladies(equipage.porteur, depuis, gameTime, ouvrir, cat, () => {
        if (aTerre) noterLeRepas(equipage.porteur, 'repas', cat);
      })));
      equipage.ecrire();
    }
    ecrireLesLignes(get, lignes);
    dissipationsEnAttente(get).push(...lignes);
  });
}

/** Joue `geste` sur chaque porteur que l'horloge suit : le groupe, les réservistes suivis (MyEdO/game#5302), les détenus,
 *  les bêtes et serviteurs suivis (`betesEntretenues`, #6159, #6536, #7726), la coque du trajet et celle du navire de campagne, les combattants
 *  d'une bataille en cours, les fiches de PNJ gardées et, hors d'une bataille, la coque du trajet. `geste` reçoit si l'entretien suit aussi ce porteur (un adversaire n'en
 *  est pas) et la scène qui garde sa fiche ; il rend `true` s'il a touché son porteur ; l'état s'écrit alors. */
function surLesPorteursDHorloge(get: Get, set: Set, geste: (h: Combatant, place: { suivi: boolean; sceneId?: string }) => boolean): void {
  const reserve = reserveSoumiseALEntretien(get()).map((m) => m.heros);
  const detenus = get().detenus.map((d) => d.heros);
  const gardees = fichesGardees(get());
  // Chaque porteur une fois, sur sa copie vivante : un héros ou un PNJ de scène en bataille l'est par sa copie, que la
  // sortie de rencontre reporte sur sa fiche (`REPORT_DE_COMBATTANT`).
  const coques = coquesHorsBataille(get());
  const suivis = [...get().party, ...reserve, ...detenus, ...betesEntretenues(get()).map((b) => b.heros), ...coques, ...gardees.map((g) => g.fiche)];
  const idsSuivis = new Set(suivis.map((h) => h.id));
  let touche = false;
  for (const h of avecLaBataille(get(), suivis)) {
    touche = geste(h, { suivi: idsSuivis.has(h.id), sceneId: gardees.find((g) => g.fiche.id === h.id)?.sceneId }) || touche;
  }
  if (touche) {
    const { travelPlan } = get();
    const { compagnies, detenus: gardes } = ecrireActeur(get(), [...reserve, ...detenus].map((h) => h.id), (h) => h);
    set({ party: [...get().party], compagnies, detenus: gardes, possessions: possessionsDesBetesTouchees(get()), ...(travelPlan?.vehicle && coques.includes(travelPlan.vehicle) ? { travelPlan: { ...travelPlan } } : {}) });
    garderSousLeursScenes(get, set, gardees);
    for (const coque of coques) persistHullWounds(get, set, coque);
  }
}

/** Au jour neuf, les objets de `h` ignorent de nouveau leur premier Dégât ; rend si l'un l'avait fait. ADE II 04 l.349 */
function rendreLePremierDegat(h: Combatant): boolean {
  const uses = (h.items ?? []).filter((it) => it.premierDegatDuJour);
  for (const it of uses) delete it.premierDegatDuJour;
  return uses.length > 0;
}

/** Un contrecoup d'incantation échu à la minute `a`. */
const contrecoupEchu = (a: number) => (p: CastPenalty): boolean => p.untilTime != null && p.untilTime <= a;
/** Un État d'horloge échu à la minute `a`. LDB 72 l.18 */
const etatEchu = (a: number) => (x: ConditionInstance): boolean => x.untilTime != null && x.untilTime <= a;

/** L'objet resté hors du monde à son échéance `jusquA`, passée à la minute `a`. VDM 08 l.484 */
const horsDuMondeEchu = (a: number) => (i: ItemInstance): boolean => i.horsDuMonde?.jusquA !== undefined && i.horsDuMonde.jusquA <= a;

/** L'état qu'un sort a posé sur l'objet (`ItemInstance.etat`) échoit-il à la minute `a` ? LDB 47 l.97 ; ISS 14 l.19 */
const etatDObjetEchu = (a: number) => (i: ItemInstance): boolean => (i.etat?.jusquA ?? Infinity) <= a;

/** Une purge d'horloge est-elle due chez `h` d'ici la minute `a` (`purgerLHorlogeDuPorteur`), lue sur ses prédicats
 *  d'échéance : contrecoup, effet, État ou pion lié échu, objet perdu hors du monde (`horsDuMondeEchu`), ou péril d'exposition à rejuger. #6400 */
export function purgeDHorlogeDue(h: Readonly<Combatant>, a: number): boolean {
  return (h.castPenalties ?? []).some(contrecoupEchu(a))
    || (h.items ?? []).some((i) => horsDuMondeEchu(a)(i) || etatDObjetEchu(a)(i))
    || (h.activeEffects ?? []).some((e) => echuAHorloge(a)(e) || perilDExposition(e))
    || h.conditions.some((x) => etatEchu(a)(x) || !!x.pionsLies?.some(pionLieEchu(a)));
}

/** Ce qui, chez `h`, est échu à la minute `a` : contrecoups, effets (`echoirLesEffets` : le « + » gelé, le reste
 *  retiré, fins jouées), États d'horloge et objets restés hors du monde (`horsDuMondeEchu`), perdus. Rend le journal, et si un gel a muté le porteur sans rien dire. */
function purgerLHorlogeDuPorteur(get: Get, set: Set, h: Combatant, a: number): { lignes: EntreeDuJournal[]; mute: boolean } {
  const { catalogue: cat } = get();
  const lignes: EntreeDuJournal[] = [];
  const repoussees = suivreLaSuspension(h, a);
  const exp = (h.castPenalties ?? []).filter(contrecoupEchu(a));
  const abri: Applique = [];
  if (exp.length) {
    h.castPenalties = h.castPenalties!.filter((p) => !contrecoupEchu(a)(p));
  }
  // CRB 037 l.57-59 ; #6164 c.7652158286. La protection peut elle-même expirer dans le lot.
  const volet = h.activeEffects?.find(perilDExposition)?.perilDExposition;
  if (volet) {
    const { scene, party, battle } = get();
    const ici = party.some((p) => p.id === h.id) || inBattleId(battle, h.id) || betesALEntretien(get()).some((b) => b.id === h.id);
    const { temps } = meteoDuLieu(get());
    if (isWeatherWarded(h, volet, cat) || (ici && ((scene && isIndoor(scene)) || (temps && severiteDExposition(temps, cat) === 'clement')))) {
      abri.push(...mettreALAbri(h, cat));
    }
  }
  for (const p of exp) lignes.push(finDEffet(h, p));
  lignes.push(...abri);
  const porte: Applique = []; // l'effet se dissipe D'ABORD au journal, les États qu'il portait partent ENSUITE (#1695)
  const { echus, geles } = echoirLesEffets(h, echuAHorloge(a), porte, cat);
  for (const e of echus) {
    if (perilDExposition(e)) {
      if (!h.dead) fateSaveOrDie(h, { genre: 'effet', source: e.source }, null, !apresLeReport(get()) && !!inBattleId(get().battle, h.id), lignes, cat);
    } else lignes.push(finDEffet(h, e));
  }
  lignes.push(...jouerLesFinsDEffet(get, set, h, echus), ...porte);
  const echu = etatEchu(a);
  const reveilDiffere = differerReveilDuDormeur(h, echu, cat);
  const sortie: Applique = [];
  echoirPionsLies(h, a, sortie, cat);
  lignes.push(...sortie, ...purgerLesEtats(h, echu, cat));
  // DSLF 018 l.51
  const rendus = (h.items ?? []).filter((i) => i.horsDuMonde?.rendu && horsDuMondeEchu(a)(i));
  for (const it of rendus) delete it.horsDuMonde;
  if (rendus.length) reunirLesBourses(h);
  if (rendus.length) recomputeLoadout(h, cat);
  for (const it of (h.items ?? []).filter(horsDuMondeEchu(a))) {
    if (h.items!.includes(it)) retirerLesUnites(h, prisesEntieres(h, [it]), lignes, { entite: { kind: 'sort', id: it.horsDuMonde!.sort } }, cat);
  }
  const libres = (h.items ?? []).filter(etatDObjetEchu(a));
  for (const it of libres) delete it.etat;
  // LDB 20 l.170
  lignes.push(...syncDerivedConditions(h, cat));
  return { lignes, mute: repoussees || reveilDiffere || geles.length > 0 || rendus.length > 0 || libres.length > 0 };
}

/** La purge d'horloge de `h` à l'instant `a` d'un Round écoulé hors combat (`reprendreEntretienDesRounds`) ou d'une
 *  échéance (`jouerLesEcheances`) : ses
 *  dissipations attendent le prochain bilan comme celles de la couture du temps (`purgeSurAvanceDHorloge`). */
export function purgerLHorlogeAuRound(get: Get, set: Set, h: Combatant, a: number): EntreeDuJournal[] {
  const { lignes } = purgerLHorlogeDuPorteur(get, set, h, a);
  dissipationsEnAttente(get).push(...lignesDEntretien(lignes, h.id));
  return lignes;
}

/** Les fiches gardées `gardees` (`fichesGardees`), chacune écrite sous SA scène (`garderLesFichesDesPnj`). #2333 #5350 */
function garderSousLeursScenes(get: Get, set: Set, gardees: readonly FicheDePnjGardee[]): void {
  for (const sceneId of new Set(gardees.map((g) => g.sceneId))) garderLesFichesDesPnj(get, set, gardees.flatMap((g) => (g.sceneId === sceneId ? [g.fiche] : [])), sceneId);
}

/** Dissipations et effets d'horloge PRODUITS par la couture du temps (`avancerLHorloge`) et pas encore
 *  repris dans un bilan d'entretien, par état (`Get`, #4862) — drainées par `runDailyUpkeep`. */
const dissipationsDHorloge = new WeakMap<Get, LigneDEntretien[]>();

/** Les dissipations d'horloge de l'état `get` qui attendent leur bilan (`dissipationsDHorloge`). */
export function dissipationsEnAttente(get: Get): LigneDEntretien[] {
  const enAttente = dissipationsDHorloge.get(get) ?? [];
  dissipationsDHorloge.set(get, enAttente);
  return enAttente;
}

/** Purge d'horloge tirée par la COUTURE UNIQUE de l'avance du temps : tout chemin qui la signale
 *  (`avancerLHorloge`, écrivain unique de `gameTime` : avancerLeTemps, repos, voyages terrestre, fluvial et en
 *  mer, chantier naval) dissipe ce qui est échu, y compris ceux qui n'appellent PAS `runDailyUpkeep` (le voyage terrestre et la journée de
 *  mer diffèrent l'entretien à la cascade de nuit). Les lignes attendent le prochain bilan. */
export function purgeSurAvanceDHorloge(get: Get, set: Set, minutes: number): void {
  rouvrirLesPremiersDuJour(get, set, minutes);
  rendreLeCiel(get, set);
  dissipationsEnAttente(get).push(
    ...purgeClockEffects(get, set, minutes),
    ...lignesDEntretien(purgerLesEffetsDuNavire(get, set)),
    ...lignesDEntretien(jeterLesVivresPourris(get, set)),
    ...lignesDEntretien(engagerLesRecueillisEchus(get, set)),
  );
  const { vessel, gameTime } = get();
  const jauges = vessel && relacherLesTenues(vessel.jauges, gameTime);
  if (vessel && jauges && jauges !== vessel.jauges) set({ vessel: { ...vessel, jauges } });
}

/** Dissipe les effets échus que porte le navire de campagne hors de la bataille, qui purge sa propre coque. HEPG 46 l.137 */
function purgerLesEffetsDuNavire(get: Get, set: Set): EntreeDuJournal[] {
  const { vessel, gameTime } = get();
  if (!vessel?.effets?.some(echuAHorloge(gameTime))) return [];
  const visee = coqueVisee(get, set);
  if (!visee) return [];
  const { lignes } = purgerLHorlogeDuPorteur(get, set, visee.coque, gameTime);
  visee.persister([]);
  return lignes;
}

/** Au changement de jour, puis à l'aube, ce qui s'évite une fois par période s'évite de nouveau (`eviterLePremier`).
 *  ADE II 04 l.485, l.503 ; RM 48 l.153 */
function rouvrirLesPremiersDuJour(get: Get, set: Set, minutes: number): void {
  const { gameTime: now, catalogue: cat } = get();
  const periodes = [['premiersDuJour', dayIndex], ['premiersDeLAube', (minute: number) => matinDe(minute, cat)]] as const;
  const heros = herosPlaces(get());
  const echus = periodes.flatMap(([champ, periodeDe]) => (heros.some((h) => h[champ]) && periodeDe(now) !== periodeDe(now - minutes) ? [champ] : []));
  const porteurs = heros.filter((h) => echus.some((champ) => h[champ]));
  if (!porteurs.length) return;
  for (const h of porteurs) for (const champ of echus) delete h[champ];
  set(touchActors(get()));
}

/** MDG 15 l.161 */
function engagerLesRecueillisEchus(get: Get, set: Set): EntreeDuJournal[] {
  const lignes = engagerLesRecueillis(get, set, (jusqua) => jusqua !== undefined && jusqua <= get().gameTime);
  get().ecrireAuJournal(lignes);
  return lignes;
}

/** MDG 14 l.238 ; LDB 47 l.93-97 */
function jeterLesVivresPourris(get: Get, set: Set): EntreeDuJournal[] {
  const { vessel, gameTime: now, catalogue: cat } = get();
  if (!vessel?.provisions) return [];
  const pourris = vessel.provisions.filter((l) => lotPerime(l, now, cat));
  if (!pourris.length) return [];
  const provisions = vessel.provisions.filter((l) => !lotPerime(l, now, cat));
  set({ vessel: { ...vessel, provisions } });
  const coque = navireVise(get())?.coque;
  const lignes = coque ? faitsDesVivres(coque, vessel.provisions, provisions, { libelle: t('upkeep.sourceVivresPourris') }, cat) : [];
  get().ecrireAuJournal(lignes);
  return lignes;
}

/** La pièce `it`, ses usages par aventure rendus. */
const rechargee = (it: ItemInstance): ItemInstance => {
  const rendue = structuredClone(it);
  rechargerPourLAventure(rendue);
  return rendue;
};

/** Rend leurs usages par aventure aux objets de chaque héros placé (`herosPlaces`), aux `items` de chaque possession non détruite, à la pièce d'un engin
 *  et à celles du navire de campagne (MyEdO/game#7464 ; #6267), mène à terme les défauts de rune (`cloreLAventureDesRunes`), et purge des héros, des bêtes et des serviteurs les effets d'une aventure (`ActiveEffect.duration.scale === 'adventure'` —
 *  LDB 23 l.209/218/234 : Entraînement au Combat, Observer une cible, Réputation ; l'échange de ravitaillement et le
 *  blocus et le Guet renforcé des lieux, Lustria 86 l.37, Lustria 87 l.75, DSLF 084 l.18 ; les réparations de fortune du navire, DPG 28 l.25) : la borne « fin d'aventure » n'a pas d'échéance chiffrable à la pose — elle est la PROCHAINE
 *  ouverture d'interlude (`ouvrirLInterlude`, seul appelant). RENVOIE les dissipations, déjà au journal. */
export function purgeAdventureEffects(get: Get, set: Set): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  const expiredLog = rendreLesAvaries(get, set);
  if (get().modificateursDuMarcheDIntermede.length || Object.keys(get().ravitaillementEchange).length || Object.keys(get().blocus).length
    || Object.keys(get().guetRenforce).length) {
    set({ modificateursDuMarcheDIntermede: [], ravitaillementEchange: {}, blocus: {}, guetRenforce: {} });
  }
  const betes = get().possessions.flatMap((p) => (estVivante(p) && !p.destroyed ? [laBeteEnJeu(get(), p)] : []));
  const heros = herosPlaces(get());
  for (const h of heros) for (const it of h.items ?? []) rechargerPourLAventure(it);
  for (const h of [...heros, ...betes]) {
    const porte: Applique = [];
    const fx = removeActiveEffects(h, (e) => e.duration.scale === 'adventure', porte, cat);
    const contrecoups = (h.castPenalties ?? []).filter((p) => p.aventure);
    if (contrecoups.length) h.castPenalties = h.castPenalties!.filter((p) => !p.aventure);
    for (const e of [...fx, ...contrecoups]) expiredLog.push(finDEffet(h, e));
    expiredLog.push(...porte);
  }
  set(touchActors(get()));
  set((s) => ecrireLePorteur(s, betes.map((b) => b.id), (c) => c));
  set((s) => ({
    possessions: s.possessions.map((p) => {
      if (p.destroyed) return p;
      const items = p.items.map(rechargee);
      return p.nature === 'engin' ? { ...p, items, exemplaire: rechargee(p.exemplaire) } : { ...p, items };
    }),
    ...(s.vessel?.pieces ? { vessel: { ...s.vessel, pieces: s.vessel.pieces.map((p) => ({ ...p, item: rechargee(p.item) })) } } : {}),
  }));
  expiredLog.push(...cloreLAventureDesRunes(get, set));
  if (expiredLog.length) get().ecrireAuJournal(expiredLog);
  return expiredLog;
}

/** Le couvert d'un jour d'entretien du groupe : `offert` le nourrit, `paye` le nourrit si sa compagnie
 *  (`cotisationDeLaCompagnie`) paie le coût d'un jour de son Statut tenu (`coutDUnJour`), à l'entretien ordinaire sinon. LDB 23 l.15-17 ; LDB 57 l.36 ; MyEdO/game#5225 ;
 *  MyEdO/game#7129 */
export type CouvertDuJour = 'offert' | 'paye';

/** Les notes d'un entretien, par clé : la cotisation qui les paie, le dû cumulé et la part de chaque bénéficiaire, en sous
 *  de cuivre. */
type Carnet = Map<string, { cotisation: Cotisation | undefined; du: number; parts: Record<string, number> }>;

/** Ce sous quoi le journal dit le couvert payé par la compagnie. LDB 57 l.36 */
const sourceDuCouvert = () => ({ entite: { kind: 'regle', id: REGLE_DU_STATUT }, libelle: t('upkeep.couvert') }) as const;

/** Un Test d'entretien, à l'id de son enjeu de nuit (#1117 point 5) : un `kind` inventé ne compile pas. */
type TestDeNuit = Extract<Parameters<UpkeepDeferTest>[0], { difficulty: Difficulty }>;

/** Un dé d'entretien qui n'est pas un Test : table ou dé nu. */
type DeDEntretien<S = Exclude<Parameters<UpkeepDeferTest>[0], TestDeNuit>> = S extends { kind: unknown } ? Pick<S, Extract<keyof S, 'kind' | 'tirage' | 'de' | 'pourcent'>> : never;

/** Un Test de Résistance d'entretien DIFFÉRÉ, prêt à devenir une étape de cascade de nuit, ou un tirage de Localisation
 *  (`tirage`, MSRC 16 l.140 ; LDB 20 l.176). */
export type DeferredUpkeepTest = {
  heroId: string;
  label: string;
  /** JOUR calendaire (`dayIndex`) auquel ce Test est DÛ — l'entretien traite chaque franchissement
   *  (boucle ci-dessous), donc un saut de 3 jours doit 3 Tests de Dessoûlage au MÊME héros. Le jour
   *  entre dans la CLÉ de bande (`noyau/nightBands`) : sans lui, ces 3 jets seraient 3 rangées de
   *  même id dans une seule fenêtre — injoignables. */
  day: number;
  meta?: Record<string, unknown>; // p.ex. { diseaseName, opsEchec: GameOp[] } — porté tel quel jusqu'à l'applier
  /** Contexte du Test (`CascadeStepCore.contexte`). */
  contexte?: ContexteDeTest;
} & (LigneMontee & {
  kind: TestDeNuit['kind'];
  /** Ids du Test (`UpkeepDeferTest.test`) quand le producteur les porte — la base est alors le Niveau
   *  de Compétence NU et le libellé de compétence de l'étape s'en DÉRIVE (`testSkillLabel`). */
  test?: TestIds;
  /** Difficulté DÉCLARÉE du Test (comprise dans `target`) — la ligne de jet la DIT (#1112). */
  difficulty: Difficulty;
  tirage?: never;
  de?: never;
} | DeDEntretien & {
  base?: never; test?: never; difficulty?: never; mods?: never; modsDR?: never; target?: never; clamped?: never;
});

/** Ce qu'une journée d'entretien sert à un héros (`journeeDuHeros`) : son garde-manger, l'eau, ses soins du jour. */
interface ServiceDuJour {
  gardeManger: GardeManger;
  hasWater: boolean;
  soigne: boolean;
  joursEntreLesTestsDeFaim?: number;
  peutDeclarer?: CycleDeFiche['peutDeclarer'];
}

/** La cale où mange le groupe : celle du navire à bord en mer, `undefined` hors d'elle. MDG 14 l.238 */
export function caleDuGroupe(s: Pick<Jeu, 'travelPlan' | 'vessel'>): { lots: LotDeVivres[] } | undefined {
  const provisions = s.travelPlan?.sea != null ? s.vessel?.provisions : undefined;
  return provisions && { lots: provisions };
}

/** Le voyageur `heroId` est-il sur un trajet aux vivres gâtés (`vivresGates`) ? Lustria 83 l.119 */
const vivresGatesPour = (get: Get, heroId: string): boolean => !!trajetDEtape(get(), voyageursDuHeros(get(), heroId))?.vivresGates;

/** L'Étape en cours du voyageur `heroId` qui résume ses journées (`etapeResumee`) ; `undefined` : ses journées se jouent. Lustria 83 l.17 */
const etapeResumeePour = (s: Jeu & { catalogue: Catalogue }, heroId: string): StageContext | undefined => {
  const trajet = trajetDEtape(s, voyageursDuHeros(s, heroId));
  return trajet?.stage?.livingIds.includes(heroId) && etapeResumee(s.worldMap, trajet.routeId, s.catalogue) ? trajet.stage : undefined;
};

/** Les jours entre deux Tests de Faim du voyageur `heroId` : aucun Test du jour sur un trajet aux vivres gâtés ni dans une
 *  Étape qui résume ses journées, que la fin de l'Étape éprouve (`epreuvesDeFaimDeLEtape`, `noyau/travelPostes.ts`) ;
 *  `undefined` : le rythme de la règle. Lustria 83 l.17, l.119 */
const joursEntreLesTestsDeFaim = (get: Get, heroId: string): number | undefined =>
  (vivresGatesPour(get, heroId) || etapeResumeePour(get(), heroId) ? Infinity : undefined);

/** Ceux de `bouches`, des `membres` de la compagnie `compagnie`, que nourrit le jour `jour` le Talent d'un des membres
 *  (`nourrisAuSite`) où elle se tient (`ouSeTient`) ou sur une route qu'elle a finie ce jour-là ou après
 *  (`Compagnie.routesFinies`) ; marche forcée : ses heures à pied du jour passent la base (`baseHoursPerDay`).
 *  LDB 10 l.864, l.915 ; CRB 021 l.270, l.324 ; LDB 51 l.195 */
export function nourrisDuJour(s: Jeu & CatalogueDeLaPartie, compagnie: IdDeCompagnie, membres: readonly Combatant[], jour: number, bouches: readonly Combatant[] = membres): Map<string, Combatant> {
  const trajet = s.tourDeCampagne?.trajets[compagnie];
  const finies = (compagnieParId(s, compagnie)?.routesFinies ?? []).filter((finie) => jour <= finie.jour);
  const heures = Math.max(
    trajet ? heuresDuJour(trajet, jour) : 0,
    ...finies.map((finie) => finie.heures ?? 0),
    compagnie === s.compagnieDuGroupe && s.travelDayHours.day === jour ? s.travelDayHours.foot : 0,
  );
  const sites = [ouSeTient(s, compagnie), ...finies.map(({ route }) => ({ route }))].filter((ou) => ou !== undefined);
  return nourrisAuSite(s.worldMap, sites, membres, { marcheForcee: heures > baseHoursPerDay(s.worldMap) + 1e-9, bouches }, s.catalogue);
}

/** Le garde-manger de qui ne prend rien. */
const AUCUNS_VIVRES: GardeManger = () => null;

/** Le sac du voyageur `h`, puis ce que chacun de sa table (`table`) a de trop, sa part du jour (`due`) gardée, ou le fourrage qui l'a ravitaillé dans une Étape
 *  qui résume ses journées. LDB 66 l.20 ; Lustria 83 l.76 ; MyEdO/game#7827 */
const vivresDuVoyageur = (get: Get, h: Combatant, table: readonly { autre: Combatant; due: number }[], cat: Catalogue): GardeManger => {
  const fourrage = etapeResumeePour(get(), h.id)?.ravitailles[h.id];
  if (fourrage) return fourrageDeLEtape(h, fourrage, cat);
  return (besoin, a) => {
    const repas = rationsDuSac(h, cat)(besoin, a);
    if (repas !== null) return repas;
    const garni = table.find(({ autre, due }) => rationCount(autre) - due >= besoin);
    return garni ? rationsDuSac(garni.autre, cat)(besoin, a) : null;
  };
};

/** Le temps que subit en route le voyageur `heroId` (`tempsSubiPar`), aucun hors d'un trajet. EDOC 08 l.82 ; Lustria 83 l.56 */
const tempsDuVoyageur = (s: Jeu, heroId: string): Weather | undefined => (trajetDEtape(s, voyageursDuHeros(s, heroId)) ? tempsSubiPar(s, heroId) : undefined);

/** Le Test d'entretien `spec` du héros `h` au jour `d` sous le temps `temps` qu'il subit (`tempsDuVoyageur`), prêt à devenir
 *  une étape (`deferredUpkeepSteps`), sa ligne montée par la porte (`rollStep`) au moment où il est dû. */
export function testDEntretien(h: Combatant, d: number, spec: Parameters<UpkeepDeferTest>[0], temps: Weather | undefined, cat: Catalogue): DeferredUpkeepTest {
  const commun = { heroId: h.id, label: spec.label, day: d, meta: spec.meta };
  if (spec.kind === 'temps-de-maladie') return { ...commun, kind: spec.kind, de: spec.de };
  if (spec.kind === 'echeance-de-jauge') return { ...commun, kind: spec.kind, de: spec.de };
  if (spec.kind === 'epreuve-de-maladie') return { ...commun, kind: spec.kind, tirage: spec.tirage };
  if (spec.kind === 'risque-de-maladie') return { ...commun, kind: spec.kind, pourcent: spec.pourcent };
  // MSRC 16 l.140 ; LDB 20 l.176
  if (spec.tirage) return { ...commun, kind: spec.kind, tirage: spec.tirage };
  // Les modificateurs du producteur passent TELS QUELS : ce site ne re-classe rien (famille) et ne perd rien
  // (renvoi Codex) — il transporte.
  const surLaCible = spec.mods ?? [];
  // Le producteur DIT les ids de son Test (`spec.test`) → la valeur est celle de la PORTE (`testValue` : États,
  // Encombrement, séquelles, passifs), décomposée en Niveau de Compétence nu + composantes NOMMÉES. Une `base` déjà
  // calculée par le producteur (Faim/Soif/Dessoûlage) la remplace — `rollLine` vérifie qu'elle se reconstruit. Sans
  // ids : valeur étrangère assumée.
  const decl = !spec.test
    ? { actor: h, valeur: spec.base, valeurEtrangere: true as const, difficulty: spec.difficulty, surLaCible }
    : spec.base !== undefined
      ? { actor: h, test: spec.test, valeur: spec.base, difficulty: spec.difficulty, surLaCible }
      : { actor: h, test: spec.test, difficulty: spec.difficulty, surLaCible };
  return {
    heroId: h.id, kind: spec.kind, label: spec.label, difficulty: spec.difficulty, day: d,
    ...(spec.test ? { test: spec.test } : {}),
    ...rollStep({ ...decl, temps, surLeDR: spec.modsDR, ...(spec.sources?.length ? { sources: spec.sources } : {}) }, cat),
    meta: spec.meta,
  };
}

/** Le Test de Faim du voyageur `h` hors de ses jours sans manger (`testDeFaimHorsDesJours`), dû au jour `d`. Lustria 83 l.119 */
export const testDeFaim = (s: Jeu & { catalogue: Catalogue }, h: Combatant, d: number): DeferredUpkeepTest =>
  testDEntretien(h, d, testDeFaimHorsDesJours(h, testValue(h, RESISTANCE, undefined, s.catalogue), s.catalogue), tempsDuVoyageur(s, h.id), s.catalogue);

/** Met les étapes `etapes` de l'entretien en file jusqu'à la fin de la bataille (`Jeu.deferredUpkeepQueue`). #253 */
export function enfilerLEntretien(get: Get, set: Set, etapes: readonly BuiltCascadeStep[]): void {
  if (etapes.length) set({ deferredUpkeepQueue: [...get().deferredUpkeepQueue, ...etapes] });
}

/** Le Test d'entretien DIFFÉRÉ du héros `h` au jour `d`, sinon à celui de la minute où il est dû (`testDEntretien`), remis à `onDeferTest` (cascade de nuit, pas
 *  d'horloge) au lieu d'être roulé ici (sinon témoin pré-résolu). Le Test
 *  d'un membre hors du groupe, que personne ne voit (`estMembreHorsGroupe`), s'ouvre à son instant par la porte des
 *  jets (`openSequence`) : ses conséquences précèdent les actes qui le suivent dans la boucle. La maladie dont la région est quittée
 *  finit sans son Test (`finitHorsDeSaRegion`). MyEdO/game#5803 ; Lustria 79 l.126 */
export function differe(get: Get, set: Set, h: Combatant, d: number, onDeferTest: (t: DeferredUpkeepTest) => void, cat: Catalogue): UpkeepDeferTest {
  return (spec, minute) => {
    if ((spec.kind === 'epreuve-de-maladie' || spec.kind === 'maladie-fin-de-duree') && finitHorsDeSaRegion(get(), h.id, String(spec.meta?.diseaseName))) {
      const lignes = lignesDEntretien(cureDiseases(h, 1, String(spec.meta?.diseaseName), undefined, cat), h.id);
      set(touchActors(get()));
      ecrireLesLignes(get, lignes);
      dissipationsEnAttente(get).push(...lignes);
      return;
    }
    const test = testDEntretien(h, minute === undefined ? d : dayIndex(minute), spec, tempsDuVoyageur(get(), h.id), cat);
    if (!estMembreHorsGroupe(get(), h.id)) return onDeferTest(test);
    openSequence(get, set, { title: dataLabel(spec.label), purpose: 'upkeep', steps: nightBands(deferredUpkeepSteps(get(), [test], compteurDeSequence(get(), 'upkeep'), cat)) });
  };
}

/** La Contraction `c` remise à `onContagion`, ou ouverte à son instant par la porte des jets pour un membre hors du
 *  groupe (`etapesDeContagion`), comme `differe`. MyEdO/game#5803 */
function contracte(get: Get, set: Set, onContagion: (c: ContagionSpec) => void): (c: ContagionSpec) => void {
  return (c) => {
    if (estMembreHorsGroupe(get(), c.porteurId)) etapesDeContagion(get, set, [c]);
    else onContagion(c);
  };
}

/** Le Test de Résistance de l'entretien quotidien. LDB 18 l.338 ; AA 09 l.15 */
const RESISTANCE = { skill: { id: 'resistance' }, characteristic: 'endurance' } as const;

/** CRB 038 l.31, CRB 039 l.173-175. Un seul jet d'évolution, quel que soit le nombre
 *  d'Infections. Son issue décide si un autre jet est dû le lendemain. */
export function testDeLInfection(c: Combatant, dernierJour: number, cat: Catalogue) {
  const purulente = aggravationDeLInfection(c, cat);
  return {
    kind: 'infection-plaie', label: t('upkeep.infection'), test: RESISTANCE,
    difficulty: purulente ? 'facile' : 'tresFacile', meta: { dernierJour, kind: purulente ? 'aggravation' : 'plaie' },
  } as const;
}

/** CRB 038 l.31. On fige le risque avant les pertes de clôture. L'évolution de
 *  l'Infection nouvelle commence seulement le lendemain. Si deux jets sont dus,
 *  le dernier reprend seul un éventuel saut de plusieurs jours. */
export function cloreLesPlaiesDuJour(c: Combatant, jour: number, dernierJour: number, defer: UpkeepDeferTest, cat: Catalogue): void {
  if (c.dead || !plaiesOuvertesActives(cat)) return;
  const ouverte = c.plaieOuverte;
  if (ouverte) delete c.plaieOuverte;
  if (infectionsActives(c, cat)) defer(testDeLInfection(c, ouverte ? jour : dernierJour, cat));
  if (ouverte) defer({
    kind: 'plaie-ouverte', label: t('upkeep.plaieOuverte'), test: RESISTANCE,
    difficulty: 'accessible', meta: { dernierJour },
  });
}

/** Le Test de la bête dont les soins sont négligés un jour, ou la pitance impayée (`sansPitance`), différé à la cascade de
 *  nuit. AA 09 l.15, l.167 */
export const testDeLaBeteNegligee = (sansPitance = false) => ({ kind: 'animal-neglige', label: t(sansPitance ? 'step.animalSansPitance' : 'step.animalNeglige'), test: { ...RESISTANCE, contexte: 'etat' }, difficulty: 'intermediaire' }) as const;

/** Les bêtes `betes`, réparties entre ceux qui sont auprès d'elles (`aupres`) et les soignent (`peutTenter` Soin aux animaux), au plus
 *  la `capacite` qu'il a pour chacune : ses propres bêtes d'abord, puis les autres dans leur ordre. Rend ce que couvre chaque
 *  soigneur et les bêtes négligées. LDB 09 l.523 ; AA 09 l.15 */
function soinsDesBetes(betes: readonly PlaceDeLaBete[], aupres: (bete: PlaceDeLaBete) => readonly Combatant[], capacite: (bete: PlaceDeLaBete) => number, cat: Catalogue): { soins: Map<Combatant, PlaceDeLaBete[]>; negligees: PlaceDeLaBete[] } {
  const presents = new Map(betes.map((b) => [b, new Set(aupres(b))]));
  const soins = new Map([...new Set([...presents.values()].flatMap((p) => [...p]))].filter((h) => peutTenter(h, { skill: { id: SOIN_AUX_ANIMAUX } }, cat)).map((h) => [h, [] as PlaceDeLaBete[]]));
  let negligees = [...betes];
  for (const siennes of [true, false]) {
    for (const [soigneur, couvertes] of soins) {
      for (const b of negligees) {
        if (presents.get(b)!.has(soigneur) && (!siennes || b.possession.ownerId === soigneur.id) && couvertes.length < capacite(b)) couvertes.push(b);
      }
      negligees = negligees.filter((b) => !couvertes.includes(b));
    }
  }
  return { soins, negligees };
}

/** UNE journée d'entretien du héros vivant `h` (#T3 — cascade RAW), Tests différés par `defer` : nourriture, eau,
 *  dessoûlage, et ce que le jour fait à son corps (`journeeDuCorps`). Rend ses lignes. */
function journeeDuHeros(
  h: Combatant, service: ServiceDuJour, d: number, maintenant: number, defer: UpkeepDeferTest, cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): LigneDEntretien[] {
  // LDB 18 l.337-343
  const r = dailyFoodUpkeep(
    h, service.gardeManger, testValue(h, RESISTANCE, undefined, cat), defer, cat, service.joursEntreLesTestsDeFaim, d,
  );
  const lignes: EntreeDuJournal[] = [...r.log];
  const lassitude = regle('maladie-mode', cat) !== 'off' ? lassitudeDuJour(h, cat) : undefined;
  if (lassitude) defer({ kind: 'risque-de-maladie', label: refLabel('maladies', lassitude.maladie, undefined, cat), pourcent: lassitude.chance, meta: { diseaseName: lassitude.maladie.id } });
  // LDB 18 l.340
  const w = dailyWaterUpkeep(
    h, service.hasWater, testValue(h, RESISTANCE, undefined, cat), defer, cat,
  );
  lignes.push(...w.log);
  // LDB 09 l.485
  if (aDessouler(h)) {
    const alcool = { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' } as const;
    const mods = modificateursDuDessoulage(h, cat);
    defer({ kind: 'dessoulage', label: t('upkeep.sobering'), base: testValue(h, alcool, undefined, cat), test: alcool, difficulty: 'intermediaire', ...(mods.length ? { mods } : {}) });
  }
  lignes.push(...journeeDuCorps(h, d, maintenant, defer, service.soigne, service.peutDeclarer, cat, perdre));
  return [...r.vivres.map((entree) => ({ entree, actorId: h.id, repas: true as const })), ...lignesDEntretien(lignes, h.id)];
}

/** La journée `d` du corps de `c`, héros, bête, détenu ou PNJ gardé : ses protections des jours passés levées, ses doses de la
 *  veille oubliées, ses maladies (`maladiesDuJour`), sa convalescence et le recalcul de ses jauges à cadence. LDB 20 l.10-14 ;
 *  LDB 18 ; CRB 039 l.29, l.201 */
function journeeDuCorps(
  c: Combatant, d: number, maintenant: number, defer: UpkeepDeferTest, soin: boolean, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  if (tempsSuspendu(c)) return []; // ADE3 47 l.57
  delete c.dosesDuJour;
  if (c.protectionsDeMaladie) c.protectionsDeMaladie = c.protectionsDeMaladie.filter((p) => p.jour >= d - 1);
  const lignes = [
    ...maladiesDuJour(c, d, maintenant, defer, soin, peutDeclarer, cat, perdre),
    ...tickTraumaRecovery(c, 1, defer, cat),
  ];
  return [...lignes, ...reglerLesJaugesDe(c, d * MINUTES_PER_DAY, defer, cat)];
}

/** Le minuit `d` des maladies de `c`, puis leur vie jusqu'au minuit suivant ou à la minute `maintenant` (`dailyDiseaseUpkeep`) ;
 *  une maladie sans `vecueJusqua` est née `maintenant`. LDB 20 l.10-14, l.212 */
function maladiesDuJour(
  c: Combatant, d: number, maintenant: number, defer: UpkeepDeferTest, soin: boolean, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): EntreeDuJournal[] {
  if (regle('maladie-mode', cat) === 'off') return [];
  for (const dz of c.diseases ?? []) dz.vecueJusqua ??= maintenant;
  const minuit = d * MINUTES_PER_DAY;
  return dailyDiseaseUpkeep(c, { minuit, jusqua: Math.min(maintenant, minuit + MINUTES_PER_DAY) }, tempsALEntretien(defer, cat), defer, soin, peutDeclarer, cat, perdre);
}

/** Ouvre le recalcul des jauges posées que tient `c` à leurs échéances franchies jusqu'à `now`, ou, à la borne `borne`, une
 *  fois à `now` celles qui s'y revoient (`revueA`), leurs dés à `defer` ; rend leurs faits. HEPG 16 l.15 */
export function reglerLesJaugesDe(c: Combatant, now: number, defer: (de: DeDuRecalcul) => void, cat: Catalogue, borne?: Jauge['revueA']): EntreeDuJournal[] {
  if (!c.jauges) return [];
  const tenues = jaugesTenues(c, cat).filter((j) => !borne || j.revueA === borne);
  const { portees, recalculs } = reglerLesJauges(tenues, c.jauges, now, cat, borne && (() => [now]));
  c.jauges = portees;
  recalculs.flatMap(desDuRecalcul).forEach(defer);
  return recalculs.flatMap((r) => faitsDuRecalcul(c, r));
}

/** Le gîte de la nuit qui finit le jour `jour` est-il payé à `h` par sa compagnie (`Combatant.gitePaye`) ? LDB 57 l.36 */
const auGite = (h: Readonly<Combatant>, jour: number): boolean => h.gitePaye === jour;

/** Le membre `membre` de la réserve d'une compagnie au monde, vivant, sans logement ni gîte payé (`auGite`) à l'aube `aube`, campe. LDB 09 l.554 */
const campe = (s: Jeu, membre: MembreDeLaReserve, aube: number): boolean => !membre.heros.dead && !attendSonDestin(s, membre.heros) && !lieuALaBorne(membre, aube)
  && !auGite(membre.heros, dayIndex(aube));

const compagnieDuGroupe = (s: Jeu): Compagnie => garanti(compagnieParId(s, s.compagnieDuGroupe), s.compagnieDuGroupe, 'compagnie du groupe');

/** Le groupe engagé dort-il où sa compagnie se tient, sous un tour de campagne ? Plan
 *  `docs/plans/2026-12-03-tour-de-campagne.md` § 3.15 ; LDB 18 l.296 ; MyEdO/game#7163 */
const groupeDortAuMonde = (s: Jeu): boolean => !!s.tourDeCampagne && compagnieAuMonde(s, compagnieDuGroupe(s)) && s.party.some((h) => !h.dead);

/** Les réservistes de la compagnie du groupe qui campent à l'aube `aube` (`campe`) ; aucun hors du monde
 *  (`compagnieAuMonde`) ni en mer. LDB 09 l.554 ; MyEdO/game#5859 */
export function reservistesAuCamp(s: Jeu, aube: number): Combatant[] {
  const compagnie = compagnieDuGroupe(s);
  return compagnieAuMonde(s, compagnie) && !s.travelPlan?.sea ? compagnie.reserve.flatMap((m) => (campe(s, m, aube) ? [m.heros] : [])) : [];
}

/** La prochaine aube si un membre de la compagnie du groupe y campe au pas d'horloge (`onCamp`). LDB 09 l.554 ; MyEdO/game#5859 */
export function prochaineAubeDuCamp(s: Jeu & CatalogueDeLaPartie): number | undefined {
  const groupe = groupeDortAuMonde(s);
  if (!groupe && !compagnieDuGroupe(s).reserve.length) return undefined;
  const aube = aubeApresNuits(s.gameTime, 1, s.catalogue);
  return groupe || reservistesAuCamp(s, aube).length ? aube : undefined;
}

/** Traite les journées écoulées depuis le dernier entretien (rations/faim, maladies, convalescence)
 *  + nuits de la réserve et purge des effets d'horloge. Appelé par le pas
 *  d'horloge (`preparerLEntretienQuotidien`), la nuit (`buildNightCascade`) et le sommeil d'office (`sleepParty`).
 *  Le temps passe pour le groupe engagé ET pour les réservistes suivis (`reserveSoumiseALEntretien`), chaque membre
 *  au logement où il se tient (`serviceDuLieu`) : repas, veille, nuit (MyEdO/game#5302), la note de chaque repas et de chaque
 *  nuit payée de sa bourse, sinon il quitte l'établissement (`sejourClos`, MyEdO/game#5906), hors des jours d'une semaine
 *  où il travaille (`Compagnie.travail`), puis les Revenus des semaines travaillées (`payerLeTravail`) ; un membre non logé d'une
 *  compagnie au monde (`compagnieAuMonde`) dort où elle se tient (MyEdO/game#5585), le groupe engagé compris sous un tour
 *  de campagne, hors combat, sa dernière aube dormie posée en `lastNightDay` (MyEdO/game#7163) ; il y campe, les Tests du camp après sa nuit (`etapesDuCamp`,
 *  MyEdO/game#5803, MyEdO/game#6112) : joués d'office dans l'itération de l'aube pour une autre compagnie que celle du groupe, remis à `onCamp` pour
 *  la sienne (MyEdO/game#5859). Les Tests vont à `onDeferTest`, les
 *  Contractions des couchages pris à `onContagion` ; ceux d'un membre hors du groupe s'ouvrent à leur instant (`differe`, `contracte`).
 *  Une bête ou un serviteur du groupe (`betesALEntretien`) dort avec lui ; tout autre que l'entretien suit, à l'aube (LDB 18 l.296, MyEdO/game#7726).
 *  RENVOIE les lignes du bilan : chaque appelant les AFFICHE (révélation témoin / bilan de nuit /
 *  recap de voyage) — le journal seul ne suffit pas (personne ne le lit). Celles d'un membre hors du groupe
 *  (`estMembreHorsGroupe`) ne vont qu'au journal, comme ses Tests se jouent d'office (`jetSurfaced`) ; celles d'un repas
 *  (`repas`) n'ouvrent aucune révélation au pas d'horloge. Une compagnie n'y revit ni le jour ni l'aube qu'elle a vécus chez
 *  son joueur (`Compagnie.vecu`, MyEdO/game#5325). */
export function runDailyUpkeep(
  get: Get, set: Set,
  opts: { fedDaily?: CouvertDuJour; nuitPayee?: Readonly<Record<string, Money>>; reposDepuis?: number; onDeferTest: (t: DeferredUpkeepTest) => void; onContagion: (c: ContagionSpec) => void;
    /** Les membres du groupe dont la nuit à l'auberge s'ouvre à `reposDepuis` : leurs bêtes y sont à l'écurie, jusqu'au
     *  minuit suivant si la nuit n'en franchit aucun (`ecurieJusquAu`). LDB 66 l.14 */
    maitresALAuberge?: readonly string[];
    /** Ceux du groupe qui ont refusé les vivres de leur table au repos ouvert à `reposDepuis` : ils y jeûnent. LDB 18 l.342 ; MyEdO/game#7827 */
    jeuneurs?: ReadonlySet<string>;
    /** Le camp de la compagnie du groupe à l'aube du jour `day` : ses `campeurs`. LDB 09 l.554 ; MyEdO/game#5859 */
    onCamp: (campeurs: Combatant[], day: number) => void },
): LigneDEntretien[] {
  const absent = (c: Readonly<Combatant>): boolean => !!c.dead || tempsSuspendu(c) || attendSonDestin(get(), c); // ADE3 47 l.57
  /** `c` jeûne-t-il (`jeuneurs`) le jour qui finit à `minuit`, pendant le repos ? */
  const jeune = (c: Readonly<Combatant>, minuit: number): boolean => !!opts.jeuneurs?.has(c.id) && minuit > (opts.reposDepuis ?? minuit);
  // Dissipations d'effets d'horloge : au FRANCHISSEMENT de jour, elles font partie du rapport
  // visible (hors franchissement — rythme combat — le journal et les icônes d'État suffisent).
  // Celles déjà dissipées par la COUTURE du temps depuis le dernier entretien (voyage terrestre,
  // journée de mer : ces chemins avancent l'horloge sans entretien) y sont REPRISES, sans quoi elles
  // ne vivraient que dans le journal.
  const purged = [...(dissipationsDHorloge.get(get)?.splice(0) ?? []), ...purgeClockEffects(get, set)];
  if (dayIndex(get().gameTime) > get().lastUpkeepDay) soignerLesCompagnies(get, set);
  const etat = get();
  const { gameTime, lastUpkeepDay: last, derniereAubeDeLaReserve: derniereAube, party, catalogue: cat } = etat;
  const today = dayIndex(gameTime);
  const entretienDu = today > last;
  const nuitSansMinuit = opts.reposDepuis !== undefined && dayIndex(opts.reposDepuis) === today && !!opts.maitresALAuberge?.length;
  // LDB 57 l.36 ; MyEdO/game#7129
  const nuitPayee = opts.nuitPayee;
  if (!entretienDu && nuitPayee) {
    set((s) => ecrireActeur(s, Object.keys(nuitPayee), (h) => (h.dead || !trainDeVieCompte(h, cat) ? h
      : { ...h, trainDeVie: compterLaDepense(compteOuvert(h, last, cat), toBrass(nuitPayee[h.id]!)) })));
  }
  if (!entretienDu && !nuitSansMinuit && today <= derniereAube) return [];
  // CRB 038 l.13, #6164 c.7655114408. La clôture est commune aux deux régimes de blessures.
  const quotidien = momentDeLaRecuperation(cat) === 'finDuJour';
  const bataille = apresLeReport(etat) ? null : etat.battle;
  const recuperations = new Set<string>();
  /** L'Étape en cours est-elle celle de `id` ? */
  const enEtape = (id: string): boolean => !!trajetDEtape(get(), voyageursDuHeros(get(), id))?.stage?.livingIds.includes(id);
  const finirSonEtapeDeRepos = (h: Combatant, jour: number): void => {
    if (!enEtape(h.id)) cloreLEtapeDeRepos(inBattleId(etat.battle, h.id) ?? h, jour);
  };
  const recuperer = (c: Combatant, d: number, defer: UpkeepDeferTest, reposDepuis: number | undefined): void => {
    const cle = `${d}:${c.id}`;
    if (!quotidien || recuperations.has(cle) || !needsRecoveryRoll(c, cat)) return;
    recuperations.add(cle);
    (c.recuperationsEnAttente ??= []).push({ jour: d, manque: c.wounds.max - c.wounds.current });
    defer({ ...testDeRecuperation(c, d - 1), meta: { journee: { jour: d - 1, reposDepuis } } });
  };
  const perdre = crochetsDeBlessure(get, set).onPerteHorsCoup;
  // LDB 09 l.265 ; CRB 039 l.201
  const traitement = entreeDe('regles', 'traitement-des-maladies', cat);
  // CRB 038 l.31. Une chaîne par porteur et par avance, sur la copie vivante du combat.
  const plaiesVues = new Set<string>();
  const entretienDesPlaies = (h: Combatant, d: number, defer: UpkeepDeferTest): void => {
    if (plaiesVues.has(h.id)) return;
    plaiesVues.add(h.id);
    cloreLesPlaiesDuJour(inBattleId(bataille, h.id) ?? h, d, today, defer, cat);
  };
  const reserve = reserveSoumiseALEntretien(etat);
  const idsDeLaReserveDuGroupe = new Set(reserveDuGroupe(etat).map(({ heros }) => heros.id));
  const idsAuMonde = reserveAuMonde(etat);
  const servicesDeLaReserve = reserve.map((membre): ServicesDuMembre => {
    const lieux = membre.heros.dead ? [] : [...(membre.sejoursPasses ?? []), ...(membre.lieu ? [membre.lieu] : [])];
    const services = new Map(lieux.map((lieu) => [lieu, serviceDuLieu(membre.heros, lieu.noeud, etat)] as const));
    return { membre, services };
  });
  const groupeDort = groupeDortAuMonde(etat);
  const nuitDuGroupe = Math.max(etat.lastNightDay, compagnieParId(etat, etat.compagnieDuGroupe)?.vecu?.aube ?? 0);
  const minuteDAube = dawnMinute(cat);
  const jourDeLaDerniereAube = dayIndex(gameTime - minuteDAube);
  if (!entretienDu && !nuitSansMinuit && jourDeLaDerniereAube <= derniereAube) return [];
  const compagnieParHeros = new Map([
    ...party.map((h) => [h.id, etat.compagnieDuGroupe] as const),
    ...etat.compagnies.flatMap((c) => c.reserve.map((m) => [m.heros.id, c.id] as const)),
    ...etat.detenus.map((d) => [d.heros.id, d.compagnie] as const),
  ]);
  const compagniesAuMonde: ReadonlySet<IdDeCompagnie> = new Set(etat.compagnies.filter((c) => compagnieAuMonde(etat, c)).map((c) => c.id));
  const vecu = new Map(etat.compagnies.map((c) => [c.id, c.vecu] as const));
  const vecuParLaCompagnie = (id: IdDeCompagnie) => vecu.get(id) ?? { jour: last, aube: derniereAube };
  /** Le dernier jour, et la dernière aube, que la compagnie du héros `id` a vécus chez son joueur (`Compagnie.vecu`). */
  const vecuDe = (id: string) => vecuParLaCompagnie(garanti(compagnieParHeros.get(id), id, 'compagnie du héros'));
  const autresBandes = bandesDesJoueurs(etat).map((b) => b.compagnie)
    .filter((id) => id !== etat.compagnieDuGroupe && compagnieAuMonde(etat, garanti(compagnieParId(etat, id), id, 'compagnie d’une bande')));
  const enBande = new Set(autresBandes.flatMap((id) => effectifDesVoyageurs(etat, { compagnie: id }).map((h) => h.id)));
  /** Les bandes des joueurs au monde, celle du groupe d'abord : leurs voyageurs. */
  const bandes = [
    { compagnie: etat.compagnieDuGroupe, membres: party },
    ...autresBandes.map((compagnie) => ({ compagnie, membres: effectifDesVoyageurs(etat, { compagnie }) })),
  ];
  const veilleursDuGroupe = veilleursDeLaScene(etat);
  const veilleursDuLieu = (sceneId: string | undefined) => {
    const sceneDuLieu = sceneId === undefined ? undefined : sceneDuRegistre(sceneId);
    return sceneDuLieu ? veilleursDeLaScene({ ...etat, scene: sceneDuLieu }) : [];
  };
  const lines: LigneDEntretien[] = [];
  // LDB 18 l.340 ; MDG 14 l.238, l.242
  const aBord = get().travelPlan?.sea != null;
  const waterLitres = aBord ? get().vessel?.waterLitres : undefined;
  const eauDuPays = regle('penurie-d-eau', cat) !== true;
  /** L'eau que donne le lieu `lieu`, sinon le pays. LDB 48 l.712 ; LDB 49 l.20 */
  const eauAuLieu = (lieu: IdDeLieu | undefined): boolean => (lieu === undefined ? undefined : eauDuLieu(etat, lieu)) ?? eauDuPays;
  // Lustria 88 l.68 ; LSS 36 l.15
  const auMonde = [...party, ...servicesDeLaReserve.map(({ membre }) => membre.heros).filter((h) => idsAuMonde.has(h.id))];
  const compagniesDe = (tient: (h: Combatant) => boolean): ReadonlySet<IdDeCompagnie | undefined> => new Set(auMonde.filter(tient).map((h) => compagnieParHeros.get(h.id)));
  const assurees = compagniesDe((h) => vivresAssuresParmi([h])), abreuvees = compagniesDe((h) => vivresAssuresParmi([h]) || eauAssureeParmi([h]));
  const assure = (h: Combatant): boolean => assurees.has(compagnieParHeros.get(h.id));
  const cale = caleDuGroupe(get());
  const provisions = cale?.lots;
  const incubation = incubationPendantLeVoyage(get);
  const contagion = contracte(get, set, opts.onContagion);
  // LDB 66 l.12-16 ; MyEdO/game#5906
  const notes: Carnet = new Map();
  // LDB 57 l.36 ; MyEdO/game#7129
  const couverts: Carnet = new Map();
  // AA 09 l.167
  const pitances: Carnet = new Map();
  // LDB 66 l.14
  const ecuries: Carnet = new Map();
  /** Le dû cumulé de tous les carnets, par clé, puis par compagnie autre que celle du groupe, notes de ses membres comprises. */
  const dus = new Map<string, number>();
  const dusEnCommun = new Map<IdDeCompagnie, number>();
  /** La dépense de train de vie de chaque héros datée de son jour (`jugerLesTrainsDeVie`), en sous de cuivre. */
  const depensesDatees = new Map<string, Map<number, number>>();
  const dater = (id: string, jour: number, brass: number) => {
    const parJour = depensesDatees.get(id) ?? new Map<number, number>();
    depensesDatees.set(id, parJour.set(jour, (parJour.get(jour) ?? 0) + brass));
  };
  const couvertDuTour: CouvertDuJour | undefined = repasPayes(etat) ? 'paye' : undefined;
  const expulses = new Set<ServicesDuMembre>();
  // LDB 08 l.112 ; MyEdO/game#5906
  const travailDuMembre = new Map(etat.compagnies.flatMap((c) => Object.entries(c.travail?.depuis ?? {})));
  /** Le membre `id` est-il nourri et logé par son travail le jour qui finit à la minute `borne` : il travaille depuis une
   *  semaine que ce jour a atteinte (`Compagnie.travail.depuis`). Règle UNIQUE de la note et de la ration. */
  const nourriParSonTravail = (id: string, borne: number): boolean => {
    const depuis = travailDuMembre.get(id);
    return depuis !== undefined && semainesCompletes(dayIndex(borne) - 1, cat) >= depuis;
  };
  /** Ajoute `prix` sous, au profit de `h`, à la note `cle` du carnet `carnet`, payée par la cotisation `cotisation`, si ses
   *  porteurs couvrent les notes cumulées sous `cle`, et la compagnie de `h` les siennes avec celles de ses membres ; rend le
   *  succès. Les notes se débitent après l'écriture du groupe. */
  const noter = (carnet: Carnet, h: Pick<Combatant, 'id'>, prix: number, cle: string, cotisation: Cotisation | undefined): boolean => {
    if (prix === 0) return true;
    const note = carnet.get(cle) ?? { cotisation, du: 0, parts: {} };
    const du = (dus.get(cle) ?? 0) + prix;
    if (refusDuMontant(get(), fromBrass(du), cotisation)) return false;
    const compagnie = garanti(compagnieParHeros.get(h.id), h.id, 'compagnie du héros');
    if (compagnie !== etat.compagnieDuGroupe) {
      const enCommun = (dusEnCommun.get(compagnie) ?? 0) + prix;
      if ((cle === compagnie || dus.has(compagnie)) && refusDuMontant(get(), fromBrass(enCommun), { compagnie })) return false;
      dusEnCommun.set(compagnie, enCommun);
    }
    dus.set(cle, du);
    carnet.set(cle, { cotisation, du: note.du + prix, parts: { ...note.parts, [h.id]: (note.parts[h.id] ?? 0) + prix } });
    return true;
  };
  /** Le jour `jour` de `h` payé par sa compagnie (`cotisationDeLaCompagnie`), au coût d'un jour de son Statut tenu, daté de
   *  ce jour. LDB 57 l.36 ; LDB 66 ; MyEdO/game#7129 */
  const payeParSaCompagnie = (h: Combatant, jour: number): boolean => {
    const compagnie = garanti(compagnieParHeros.get(h.id), h.id, 'compagnie du héros');
    const cout = coutDUnJour(h, cat);
    if (!noter(couverts, h, cout, compagnie, cotisationDeLaCompagnie(get(), compagnie))) return false;
    dater(h.id, jour, cout);
    h.gitePaye = jour;
    return true;
  };
  const paieLaNote = (entree: ServicesDuMembre, lieu: Logement, prise: PendingRest['perHero'][string], borne: number): boolean => {
    const h = entree.membre.heros;
    if (nourriParSonTravail(h.id, borne)) return true;
    const prix = toBrass(noteDuService(h, garanti(entree.services.get(lieu), h.id, 'service du logement').nuit, prise, cat));
    const quoi = prise.food === 'rien' ? 'couchage' : 'pitance';
    if (noter(notes, h, prix, h.id, { heros: h.id })) {
      if (prix > 0) lines.push({ entree: entreeDeFait(h, faitDeLogement(h, quoi, -prix)), actorId: h.id });
      return true;
    }
    entree.membre = sejourClos(entree.membre, lieu, borne - 1);
    expulses.add(entree);
    lines.push({ entree: entreeDeFait(h, faitDeLogement(h, quoi, 0, true)), actorId: h.id });
    return false;
  };
  /** Ajoute `prix` sous au carnet `carnet` pour la bête de `place`, payés par son propriétaire logé, sinon par la compagnie de
   *  celui-ci (`cotisationDeLaCompagnie`) ; rend le succès. AA 09 l.167 ; LDB 66 l.14 */
  const noterPourLaBete = (carnet: Carnet, { possession: { ownerId: id }, maitreLoge }: PlaceDeLaBete, prix: number): boolean => {
    const compagnie = garanti(compagnieParHeros.get(id), id, 'compagnie du propriétaire');
    return maitreLoge ? noter(carnet, { id }, prix, id, { heros: id }) : noter(carnet, { id }, prix, compagnie, cotisationDeLaCompagnie(get(), compagnie));
  };
  /** Achète pour une semaine la pitance des bêtes `betes` dont la dernière ne couvre plus le jour `jour` (`noterPourLaBete`) ;
   *  rend celles qui restent sans pitance. AA 09 l.167 */
  const acheterLesPitances = (jour: number, betes: readonly PlaceDeLaBete[]): { payees: ReadonlySet<string>; sansPitance: ReadonlySet<string> } => {
    const payees = new Set<string>();
    const sansPitance = new Set<string>();
    for (const bete of betes) {
      const { possession: p } = bete;
      if (p.nature !== 'bete' || jour < (p.pitanceJusquAu ?? jour)) continue;
      const creature = 'id' in p.ref ? entreeDe('creatures', p.ref.id, cat) : undefined;
      const prix = creature && pitanceDeLaCreature(creature, cat);
      if (!creature || !prix) continue;
      (noterPourLaBete(pitances, bete, toBrass(prix)) ? payees : sansPitance).add(p.uid);
    }
    return { payees, sansPitance };
  };
  const dormirLaBete = (b: Combatant, d: number): void => {
    lines.push(...lignesDEntretien(nuitDuDormeur(b, differe(get, set, b, d, opts.onDeferTest, cat), { jour: d - 1 }, cat), b.id));
  };
  const idsDesBetesDuGroupe = (): ReadonlySet<string> => new Set(betesALEntretien(get()).map((b) => b.id));
  /** Les bêtes suivies qui vivent ce jour (`absent`), chacune à sa place à la borne `minute`, la réserve relue. */
  const betesALaBorne = (minute: number): PlaceDeLaBete[] =>
    placesDesBetes(get(), servicesDeLaReserve.map(({ membre }) => membre), minute, opts.reposDepuis !== undefined && minute > opts.reposDepuis ? opts.maitresALAuberge : []).filter(({ heros }) => !absent(heros));
  /** Les écuries des Entreprises en fonction (`entrepriseEnFonction`) : leur nœud, ce qu'y investit chaque héros, les compagnies
   *  de ceux-ci, et ceux du poste qui y soigne, à l'œuvre (`estALOeuvre`) selon la `presence` du patron. AA 09 l.15, l.470 ; ADE3 15 l.21 */
  const ecuriesDEntreprise = etablissementsDEntreprise(etat).flatMap((ref) => {
    const e = entrepriseEnFonction(etat, ref);
    const ouvertes = e ? apportsEffectifs(etat, ref).flatMap(({ apporte }) => apporte.ecurie ?? []) : [];
    if (!e || !ouvertes.length) return [];
    const postes = new Set(ouvertes.map(({ poste }) => poste));
    const investi = entrepriseDe(etat, ref)?.investi ?? {};
    return [{
      ref, investi, compagnies: new Set(Object.keys(investi).map((id) => compagnieParHeros.get(id))),
      palefreniers: (presence: boolean) => marquesActives(e.service)
        .reduce((n, m) => (postes.has(m.id) && estALOeuvre(e.service, m, cat, presence) ? n + (m.compte ?? 1) : n), 0),
    }];
  });
  /** Celui qui se tient au logement `lieu`, sinon avec la compagnie `compagnie`, est-il dans la ville du lieu `la` (`memeVille`) ? */
  const estEnVille = (lieu: Logement | null, compagnie: IdDeCompagnie | undefined, la: IdDeLieu): boolean => {
    const ici = lieu ? lieu.noeud.lieu : compagnie && compagnieParId(etat, compagnie)?.position?.lieu;
    return !!ici && memeVille({ villeDuLieu: (id) => villeDuLieu(etat.worldMap, id) }, ici, la);
  };
  /** Les écuries de sa compagnie dans la ville où se tient la bête de `place`. AA 09 l.15 */
  const ecuriesDeLaBete = ({ lieu, compagnie }: PlaceDeLaBete) =>
    ecuriesDEntreprise.filter((e) => e.compagnies.has(compagnie) && estEnVille(lieu, compagnie, e.ref.lieu));
  /** Celles de `betes` que soignent à la minute `minute` ceux du poste de leurs écuries (`ecuriesDeLaBete`), un investisseur
   *  dans la ville ou non. AA 09 l.15, l.470 */
  const soigneesAuPoste = (betes: readonly PlaceDeLaBete[], minute: number): PlaceDeLaBete[] => {
    const heros = [...party.map((h) => ({ h, lieu: null })), ...servicesDeLaReserve.map(({ membre }) => ({ h: membre.heros, lieu: lieuALaBorne(membre, minute) }))]
      .filter(({ h }) => !absent(inBattleId(bataille, h.id) ?? h));
    return ecuriesDEntreprise.reduce<PlaceDeLaBete[]>((soignees, e) => {
      const presence = heros.some(({ h, lieu }) => e.investi[h.id] !== undefined && estEnVille(lieu, compagnieParHeros.get(h.id), e.ref.lieu));
      return [...soignees, ...betes.filter((b) => !soignees.includes(b) && ecuriesDeLaBete(b).includes(e))
        .slice(0, e.palefreniers(presence) * regle('animaux-par-soigneur-a-l-ecurie', cat))];
    }, []);
  };
  /** La bête de `place` est-elle de celles qui se nourrissent ? LSS 41 l.45 ; VDM 13 l.554 */
  const seNourrit = ({ heros, possession: p }: PlaceDeLaBete): boolean =>
    p.nature === 'bete' && p.convalescente === undefined && !traitCapability(heros.traits, 'sansSubsistance', cat);
  const payerLEcurie = (bete: PlaceDeLaBete): boolean => noterPourLaBete(ecuries, bete, serviceBrass('ecurie-nuit', cat));
  let nuitsManquees = 0;
  let derniereNuitDuGroupe = nuitDuGroupe;
  const vivant = (membre: Combatant): Combatant => inBattleId(bataille, membre.id) ?? membre;
  for (let d = Math.min(last, derniereAube) + 1; d <= today; d++) {
    if (d > last) {
      const minuit = d * MINUTES_PER_DAY;
      const debut = minuit - MINUTES_PER_DAY;
      const reserveDuJour = servicesDeLaReserve.map((entree) => ({
        entree, heros: entree.membre.heros, lieu: lieuALaBorne(entree.membre, minuit), services: entree.services,
      })).filter(({ heros, lieu }) => d > vecuDe(heros.id).jour && (lieu !== null || !enBande.has(heros.id)) && (lieu !== null || idsDeLaReserveDuGroupe.has(heros.id) || idsAuMonde.has(heros.id)));
      const idsLoges = new Set(reserveDuJour.filter(({ lieu }) => lieu).map(({ heros }) => heros.id));
      const bandesDuJour = bandes.filter(({ compagnie }) => d > vecuParLaCompagnie(compagnie).jour).map((b) => ({ ...b, membres: b.membres.filter((h) => !idsLoges.has(h.id)) }));
      const engages = bandesDuJour.flatMap(({ compagnie, membres }) => membres.map((h) => ({ h: vivant(h), compagnie })));
      const sceneDuGroupe = sceneDuGroupeDepuis(etat, debut);
      /** Le jour `d` veillé du `patient` au `lieu` (`auRepos` : il s'est reposé toute la journée), parmi ceux qui sont auprès de
       *  lui ce jour (`presents`) : son soignant porteur de dé (`porteurParId`), celui qui a la meilleure valeur de Guérison,
       *  à égalité le premier de l'ordre (`maison`, `traitement-des-maladies`), diffère le Test qui le protège, avec les
       *  présents que ses DR désignent, des maladies déclarées du patient le jour veillé (`dayIndex(debut)`) ; rend si la
       *  Durée se réduit, tout veilleur compris. LDB 09 l.265 ; CRB 039 l.201 */
      const soigne = (patient: Combatant, lieu: Logement | null | { bande: IdDeCompagnie }, auRepos: boolean): boolean => {
        const memeCompagnie = (h: Combatant) => compagnieParHeros.get(h.id) === compagnieParHeros.get(possessionEnJeu(etat, patient.id)?.ownerId ?? patient.id);
        const loges = (membres: readonly { heros: Combatant }[]) => membres.map(({ heros }) => heros).filter(memeCompagnie);
        const sceneDuLieu = lieu && 'noeud' in lieu ? sceneDuLogement(lieu.noeud, etat) : undefined;
        const presents = lieu && 'bande' in lieu
          ? [...garanti(bandesDuJour.find((b) => b.compagnie === lieu.bande), lieu.bande, 'bande du patient').membres, ...(lieu.bande === etat.compagnieDuGroupe && sceneDuGroupe !== undefined ? [...veilleursDuGroupe, ...loges(membresALaScene(reserveDuJour, debut, sceneDuGroupe, etat))] : [])]
          : !lieu || lieu.depuis > debut ? []
            : [...veilleursDuLieu(sceneDuLieu), ...loges(membresAuLogement(reserveDuJour, debut, lieu.noeud)),
              ...(sceneDuGroupe !== undefined && sceneDuLieu === sceneDuGroupe ? party.filter(memeCompagnie) : [])];
        const candidats = presents.filter((h) => h !== patient && peutTenter(h, { skill: { id: HEAL_SKILL } }, cat));
        const valeur = (h: Combatant) => testValue(h, { skill: { id: HEAL_SKILL } }, undefined, cat);
        const soignant = candidats.filter((h) => porteurParId(get(), h.id)).reduce<Combatant | undefined>((meilleur, h) => (!meilleur || valeur(h) > valeur(meilleur) ? h : meilleur), undefined);
        if (!candidats.length) return false;
        const maladies = (patient.diseases ?? []).filter((dz) => dz.phase === 'active').map((dz) => dz.id);
        if (soignant && maladies.length) {
          const protection = testDeRegle('traitement-des-maladies', 'protection-du-soignant', cat);
          differe(get, set, soignant, d, opts.onDeferTest, cat)({
            kind: 'protection-du-soignant', label: protection.label, test: { skill: protection.skill }, difficulty: protection.difficulty,
            meta: { patientId: patient.id, maladies, jour: dayIndex(debut), presents: presents.map((h) => h.id) },
          });
        }
        return !traitement?.soinAuRepos || auRepos;
      };
      const tables = new Map<IdDeCompagnie, { membres: Combatant[]; bouches: Combatant[] }>();
      const attabler = (h: Combatant, aNourrir: boolean): void => {
        const compagnie = garanti(compagnieParHeros.get(h.id), h.id, 'compagnie du héros');
        const { membres, bouches } = tables.get(compagnie) ?? { membres: [], bouches: [] };
        tables.set(compagnie, { membres: [...membres, h], bouches: aNourrir ? [...bouches, h] : bouches });
      };
      for (const { h, compagnie } of engages) {
        if (absent(h)) continue;
        const couvert = (compagnie === etat.compagnieDuGroupe ? opts.fedDaily : undefined) ?? couvertDuTour;
        // LDB 23 l.17 ; LDB 57 l.36 ; règle `argent-a-gaspiller` ; MyEdO/game#7129
        if (couvert === 'offert' || nourriParSonTravail(h.id, minuit) || (couvert === 'paye' && payeParSaCompagnie(h, d))) {
          lines.push(...lignesDEntretien(feedFromMeal(h), h.id));
        }
        attabler(h, !assure(h) && !jeune(h, minuit));
      }
      for (const heros of membresNonLoges(reserveDuJour, idsAuMonde)) {
        if (absent(heros)) continue;
        if (couvertDuTour && !nourriParSonTravail(heros.id, minuit) && payeParSaCompagnie(heros, d)) lines.push(...lignesDEntretien(feedFromMeal(vivant(heros)), heros.id));
        attabler(vivant(heros), !assure(heros));
      }
      // LDB 10 l.864, l.915 ; CRB 021 l.270, l.324
      const nourris = new Map([...tables].flatMap(([compagnie, { membres, bouches }]) => [...nourrisDuJour(etat, compagnie, membres, d - 1, bouches)]));
      const servis = new Set<Combatant>();
      const tableDe = (h: Combatant) => ([...tables.values()].find(({ membres }) => membres.includes(h))?.membres ?? []).filter((c) => c !== h)
        .map((autre) => ({ autre, due: servis.has(autre) || jeune(autre, minuit) || nourris.has(autre.id) || assure(autre) ? 0 : rationsPour(autre, 1, cat) }));
      for (const porteur of new Set(nourris.values())) {
        const siens = [...tables.values()].flatMap(({ bouches }) => bouches).filter((h) => h !== porteur && nourris.get(h.id) === porteur).map(nomDe);
        lines.push({ entree: { sorte: 'repasDuTalent', porteur: nomDe(porteur), nourri: nourris.has(porteur.id), siens }, actorId: porteur.id, repas: true });
      }
      for (const { h, compagnie } of engages) {
        if (absent(h)) continue;
        const duGroupe = compagnie === etat.compagnieDuGroupe;
        const reposDepuis = duGroupe ? opts.reposDepuis : undefined;
        const defer = differe(get, set, h, d, opts.onDeferTest, cat);
        const lignesDuJour = journeeDuHeros(h, {
          gardeManger: jeune(h, minuit) ? AUCUNS_VIVRES : nourris.has(h.id) || assure(h) ? vivresDuGroupe : cale && duGroupe ? rationsDeLaCale(cale, minuit, cat) : vivresDuVoyageur(get, h, tableDe(h), cat),
          hasWater: abreuvees.has(compagnie) || (duGroupe && waterLitres != null ? waterLitres > 0 : duGroupe ? eauAuLieu(lieuDuFret(etat)) : eauDuPays),
          soigne: soigne(h, { bande: compagnie }, reposeDepuisLAube(d - 1, reposDepuis, cat)),
          joursEntreLesTestsDeFaim: joursEntreLesTestsDeFaim(get, h.id),
          ...(incubation ? { peutDeclarer: (maladieId: string) => incubation(h.id, maladieId) } : {}),
        }, d, gameTime, defer, cat, perdre);
        entretienDesPlaies(h, d, defer);
        finirSonEtapeDeRepos(h, d - 1);
        recuperer(h, d, defer, reposDepuis);
        lines.push(...lignesDuJour);
        servis.add(h);
      }
      for (const { entree, heros, lieu: borne, services } of reserveDuJour) {
        const h = vivant(heros);
        if (absent(h)) continue;
        const defer = differe(get, set, h, d, opts.onDeferTest, cat);
        const service = borne ? services.get(borne) : undefined;
        const prise = service?.pitance ? { lodging: 'dehors', food: service.pitance } as const : null;
        const lieu = borne && prise && !paieLaNote(entree, borne, prise, minuit) ? null : borne;
        if (lieu && prise) {
          lines.push(...lignesDEntretien(feedFromMeal(h), h.id));
          for (const c of contagionsDesCouchages(service!.nuit, prise, h, dayIndex(debut), cat)) contagion(c);
        }
        const lignesDuJour = journeeDuHeros(h, {
          gardeManger: nourris.has(h.id) || (!lieu && assure(h)) ? vivresDuGroupe : vivresDuVoyageur(get, h, tableDe(h), cat), hasWater: eauAuLieu(borne?.noeud.lieu) || (!lieu && assure(h)), soigne: soigne(h, lieu, !nourriParSonTravail(h.id, minuit)),
          joursEntreLesTestsDeFaim: joursEntreLesTestsDeFaim(get, h.id),
        }, d, gameTime, defer, cat, perdre);
        entretienDesPlaies(h, d, defer);
        finirSonEtapeDeRepos(h, d - 1);
        recuperer(h, d, defer, undefined);
        lines.push(...lignesDuJour);
        servis.add(h);
      }
      // Un réserviste sans lieu à ce minuit n'y mange ni n'y est soigné : ses maladies le vivent.
      for (const { membre } of servicesDeLaReserve) {
        const h = vivant(membre.heros);
        if (absent(h) || d <= vecuDe(h.id).jour || engages.some((e) => e.h.id === h.id) || reserveDuJour.some(({ heros }) => heros.id === h.id)) continue;
        lines.push(...lignesDEntretien(maladiesDuJour(h, d, gameTime, differe(get, set, h, d, opts.onDeferTest, cat), false, undefined, cat, perdre), h.id));
      }
      // LDB 09 l.254, l.265, l.521, l.523 ; AA 09 l.13, l.15, l.167 ; LDB 66 l.14 ; LDB 20 l.10-14 ; LSS 41 l.45 ; VDM 13 l.554
      const betes = betesALaBorne(minuit).filter(({ compagnie }) => d > vecuParLaCompagnie(compagnie).jour);
      if (betes.length) {
        const duGroupe = idsDesBetesDuGroupe();
        // Une bête sans lieu à ce minuit n'y mange ni n'y est soignée, comme son maître : ses maladies le vivent.
        const aUnePlace = ({ lieu, compagnie }: PlaceDeLaBete) => lieu !== null || compagnie === etat.compagnieDuGroupe || compagniesAuMonde.has(compagnie);
        const placees = betes.filter(aUnePlace);
        const convalescentes = placees.filter(({ possession: p }) => p.nature === 'bete' && p.convalescente !== undefined);
        const aNourrir = placees.filter(seNourrit);
        const { payees, sansPitance } = acheterLesPitances(d, aNourrir);
        const nourries = aNourrir.filter(({ heros }) => estUnAnimal(heros, cat) && !sansPitance.has(heros.id));
        const dejaTenues = nourries.filter(({ possession: p }) => p.nature === 'bete' && d < (p.ecurieJusquAu ?? d));
        const auPoste = soigneesAuPoste(nourries.filter((b) => !dejaTenues.includes(b)), minuit);
        const aLEcurie = nourries.filter((b) => dejaTenues.includes(b) || auPoste.includes(b) || (b.heberge && payerLEcurie(b)));
        const membresDuSoir = servicesDeLaReserve.map(({ membre }) => ({ heros: vivant(membre.heros), lieu: lieuALaBorne(membre, minuit) })).filter(({ heros }) => !absent(heros));
        const deLaCompagnie = (compagnie: IdDeCompagnie): Combatant[] => [
          ...(compagnie === etat.compagnieDuGroupe ? party.map(vivant).filter((h) => !absent(h)) : []),
          ...membresDuSoir.filter((m) => !m.lieu && compagnieParHeros.get(m.heros.id) === compagnie).map(({ heros }) => heros),
        ];
        const partage = soinsDesBetes(nourries.filter((b) => !aLEcurie.includes(b)), ({ lieu, compagnie }) => [
          ...(lieu ? membresAuLogement(membresDuSoir, minuit, lieu.noeud).map(({ heros }) => heros) : []),
          ...(!lieu || compagnieParId(etat, compagnie)?.position?.lieu === lieu.noeud.lieu ? deLaCompagnie(compagnie) : []),
        ], (b) => regle(ecuriesDeLaBete(b).length ? 'animaux-par-soigneur-a-l-ecurie' : 'animaux-par-soigneur', cat), cat);
        const soignees = new Set([...convalescentes, ...aLEcurie, ...[...partage.soins.values()].flat()].map(({ heros }) => heros.id));
        const negligees = [
          ...partage.negligees, ...aNourrir.filter(({ heros }) => estUnAnimal(heros, cat) && sansPitance.has(heros.id)),
        ].map(({ heros }) => heros);
        for (const { heros } of betes) if (soignees.has(heros.id)) heros.hunger = undefined;
        // LDB 20 l.10-14 ; #7726
        const testsDus: { id: string; du: Parameters<UpkeepDeferTest> }[] = [];
        const garder = (id: string): UpkeepDeferTest => (...du) => { testsDus.push({ id, du }); };
        const laborieux = regle('entretien-des-animaux-laborieux', cat);
        for (const [soigneur, couvertes] of partage.soins) {
          if (laborieux !== 'off' && couvertes.length) {
            garder(soigneur.id)({
              kind: 'soin-des-animaux', label: t('step.soinDesAnimaux'), test: { skill: { id: SOIN_AUX_ANIMAUX } }, difficulty: laborieux,
              meta: { betes: couvertes.map(({ heros }) => heros.id) },
            });
          }
        }
        for (const b of negligees) {
          jourSansSoins(b);
          garder(b.id)(testDeLaBeteNegligee(sansPitance.has(b.id)));
        }
        for (const bete of betes) {
          const { heros: b, lieu, compagnie } = bete;
          const defer = garder(b.id);
          if (!aUnePlace(bete)) {
            lines.push(...lignesDEntretien(maladiesDuJour(b, d, gameTime, defer, false, undefined, cat, perdre), b.id));
            continue;
          }
          const auGroupe = duGroupe.has(b.id);
          const reposDepuis = auGroupe ? opts.reposDepuis : undefined;
          entretienDesPlaies(b, d, defer);
          recuperer(b, d, defer, reposDepuis);
          const avecSaBande = auGroupe || (!lieu && bandesDuJour.some((x) => x.compagnie === compagnie));
          const veillee = avecSaBande ? soigne(b, { bande: compagnie }, reposeDepuisLAube(d - 1, reposDepuis, cat)) : soigne(b, lieu, true);
          lines.push(...lignesDEntretien(journeeDuCorps(b, d, gameTime, defer, veillee || soignees.has(b.id), incubation && ((maladieId) => incubation(b.id, maladieId)), cat, perdre), b.id));
        }
        set({
          possessions: possessionsDesBetesTouchees(get()).map((p) => (p.nature === 'bete' && payees.has(p.uid) ? { ...p, pitanceJusquAu: d + joursParSemaine(cat) } : p)),
        });
        for (const { id, du } of testsDus) {
          const porteur = porteurParId(get(), id);
          if (porteur && !porteur.dead) differe(get, set, porteur, d, opts.onDeferTest, cat)(...du);
        }
      }
      lines.push(...harmoniserLesBetes(get, set));
      if (!quotidien && d === etat.lastNightDay && bandesDuJour[0]?.compagnie === etat.compagnieDuGroupe) lines.push(...fireWakeTriggers(get, set, party));
    }
    if (d <= derniereAube || d > jourDeLaDerniereAube) continue;
    const aube = d * MINUTES_PER_DAY + minuteDAube;
    const dormeurs: Combatant[] = [];
    for (const entree of servicesDeLaReserve) {
      const { heros } = entree.membre;
      const borne = lieuALaBorne(entree.membre, aube);
      if (absent(heros) || d <= vecuDe(heros.id).aube) continue;
      // LDB 18 l.296 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.15
      const service = borne ? entree.services.get(borne) : undefined;
      if (borne && (!service?.couchage || aubeApresNuits(borne.depuis, 1, cat) > aube)) continue;
      const prise = service?.couchage ? { lodging: service.couchage, food: 'rien' } as const : null;
      const lieu = borne && prise && !paieLaNote(entree, borne, prise, aube) ? null : borne;
      if (!lieu && !idsAuMonde.has(heros.id)) continue;
      if (lieu && prise) for (const c of contagionsDesCouchages(service!.nuit, prise, heros, d - 1, cat)) contagion(c);
      lines.push(...lignesDEntretien(nuitDuDormeur(heros, differe(get, set, heros, d, opts.onDeferTest, cat), { jour: d - 1 }, cat), heros.id));
      dormeurs.push(heros);
    }
    if (groupeDort && d > nuitDuGroupe) {
      if (party.some((membre) => inBattleId(bataille, membre.id))) nuitsManquees++;
      else {
        for (const h of party) {
          if (absent(h)) continue;
          lines.push(...lignesDEntretien(nuitDuDormeur(h, differe(get, set, h, d, opts.onDeferTest, cat), { jour: d - 1 }, cat), h.id));
          dormeurs.push(h);
        }
        for (const b of betesALEntretien(get())) if (!absent(b)) dormirLaBete(b, d);
        derniereNuitDuGroupe = d;
      }
    }
    // LDB 18 l.296 ; #7726
    const duGroupe = idsDesBetesDuGroupe();
    for (const { heros, lieu, compagnie } of betesALaBorne(aube)) {
      if (d <= vecuParLaCompagnie(compagnie).aube || duGroupe.has(heros.id) || inBattleId(bataille, heros.id) || !(lieu ? aubeApresNuits(lieu.depuis, 1, cat) <= aube : compagniesAuMonde.has(compagnie))) continue;
      dormirLaBete(heros, d);
    }
    set({ possessions: possessionsDesBetesTouchees(get()) });
    lines.push(...fireWakeTriggers(get, set, dormeurs));
    // LDB 09 l.554 ; Lustria 83 l.17 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.17
    for (const compagnie of compagniesAuMonde) {
      const campeurs = servicesDeLaReserve.flatMap(({ membre }) =>
        (compagnieParHeros.get(membre.heros.id) === compagnie && d > vecuDe(membre.heros.id).aube && campe(get(), membre, aube) && !etapeResumeePour(get(), membre.heros.id) ? [membre.heros] : []));
      if (compagnie === etat.compagnieDuGroupe) {
        if (derniereNuitDuGroupe === d && d > nuitDuGroupe) campeurs.unshift(...party.filter((h) => !absent(h) && !auGite(h, d)));
        if (campeurs.length && !aBord) opts.onCamp(campeurs, d);
      } else if (campeurs.length) {
        openSequence(get, set, { title: t('step.campement'), icon: 'repos/campement', purpose: 'upkeep',
          steps: nightBands(etapesDuCamp(campeurs, { day: d, difficulte: regle('campement-difficulte', cat) }, cat)) });
      }
    }
  }
  // LDB 66 l.14 : le minuit qui suit la nuit, celui du jour `today + 1`.
  if (nuitSansMinuit) {
    const aSoigner = betesALaBorne(gameTime).filter((b) => seNourrit(b) && estUnAnimal(b.heros, cat) && b.possession.nature === 'bete' && today + 1 >= (b.possession.ecurieJusquAu ?? 0));
    const auPoste = soigneesAuPoste(aSoigner, gameTime);
    const tenues = new Set(aSoigner.filter((b) => b.heberge && !b.lieu && (auPoste.includes(b) || payerLEcurie(b))).map(({ heros }) => heros.id));
    set({ possessions: possessionsDesBetesTouchees(get()).map((p) => (p.nature === 'bete' && tenues.has(p.uid) ? { ...p, ecurieJusquAu: today + 2 } : p)) });
  }
  // LDB 16 l.92
  const privation = 'voyage-privation-de-sommeil';
  if (regle(privation, cat) === true) {
    const missed = groupeDort ? nuitsManquees : Math.max(0, today - Math.max(last, get().lastNightDay));
    if (missed > 0) {
      for (const membre of party) {
        const h = quotidien ? inBattleId(bataille, membre.id) ?? membre : membre;
        if (absent(h)) continue;
        const applique = applyOps(h, [{ op: 'condition', id: { id: 'extenue' }, value: missed }], {
          idNeuf: get().forgerUnId, auteurId: null, catalogue: cat, source: { kind: 'regleOptionnelle', id: privation },
        });
        lines.push(...lignesDEntretien(applique, h.id));
      }
    }
  }
  const vessel = get().vessel;
  if (cale && provisions && vessel && rationsDeCale(provisions) > rationsDeCale(cale.lots)) {
    set({ vessel: { ...vessel, provisions: cale.lots } });
    const coque = navireVise(get())?.coque;
    if (coque) lines.unshift(...faitsDesVivres(coque, provisions, cale.lots, { libelle: t('upkeep.sourceRepasALaCale') }, cat).map((entree) => ({ entree })));
  }
  // Un détenu, et la fiche gardée d'un PNJ de scène, chaque jour franchi, où que soit sa geôle ou sa scène : maladies, convalescence et nuit. Ses
  // Tests différés sont ceux d'un héros, joués d'office ; un PNJ qui en doit est hébergé, ses jours vécus, parmi les acteurs en
  // jeu (`hebergerLePnjGarde`). Sous bataille, ils attendent la fin de rencontre, hors la nuit de 4e, sans jet.
  // CRB 038 l.13 ; LDB 20 ; LDB 18 l.296 ; LDB 16 l.92 ; #2333 ; #5350
  const gardees = entretienDu ? fichesGardees(get()) : [];
  const detenus = entretienDu ? get().detenus : [];
  const reposDesGardes: Applique = [];
  const horsBataille = !get().battle;
  const gardes = [
    ...detenus.map(({ heros, compagnie }) => ({ gardee: heros, sceneId: undefined, depuis: vecuParLaCompagnie(compagnie).jour })),
    ...gardees.map(({ sceneId, fiche }) => ({ gardee: fiche, sceneId, depuis: last })),
  ];
  for (const { gardee, sceneId, depuis } of gardes) {
    const fiche = inBattleId(bataille, gardee.id) ?? gardee;
    if (fiche.dead) continue;
    const dusDuPnj: { d: number; du: Parameters<UpkeepDeferTest> }[] = [];
    for (let d = Math.max(last, depuis) + 1; d <= today; d++) {
      const defer: UpkeepDeferTest = sceneId === undefined ? differe(get, set, fiche, d, opts.onDeferTest, cat) : (...du) => { dusDuPnj.push({ d, du }); };
      entretienDesPlaies(fiche, d, defer);
      reposDesGardes.push(...journeeDuCorps(fiche, d, gameTime, defer, false, undefined, cat, perdre));
      if (quotidien) recuperer(fiche, d, defer, undefined);
      else if (horsBataille && needsRecoveryRoll(fiche, cat)) defer({ ...testDeRecuperation(fiche, d - 1), meta: { journee: { jour: d - 1 } } });
      else applyRecoveryDay(fiche, null, reposDesGardes, cat);
    }
    for (const { d, du } of dusDuPnj) differe(get, set, hebergerLePnjGarde(get, set, sceneId, fiche), d, opts.onDeferTest, cat)(...du);
  }
  // Navire de campagne (MDG 14) : PAIE hebdomadaire de l'équipage salarié puis recalcul du Moral, pour
  // CHAQUE semaine franchie depuis le dernier recalcul (`tickCampaignVesselWeek`). #216, #1652.
  // Persiste faim/eau/maladies/convalescence du groupe, de la réserve, des détenus et des PNJ gardés AVANT le débit des gages.
  const aubeTraitee = Math.max(derniereAube, jourDeLaDerniereAube);
  const servicesParMembre = new Map(servicesDeLaReserve.map(({ membre, services }) => [membre.heros.id, services] as const));
  const clos = new Map([...expulses].map(({ membre }) => [membre.heros.id, membre] as const));
  const sejoursDuMembre = (m: MembreDeLaReserve): MembreDeLaReserve => {
    const lu = clos.get(m.heros.id);
    return lu ? { ...m, lieu: lu.lieu, sejoursPasses: lu.sejoursPasses } : m;
  };
  const ecrits = ecrireActeur(get(), [...reserve.map((m) => m.heros.id), ...detenus.map((x) => x.heros.id)], (h) => h);
  const compagnies = ecrits.compagnies
    .map((compagnie) => (compagnie.reserve.some((m) => clos.has(m.heros.id)) ? { ...compagnie, reserve: compagnie.reserve.map(sejoursDuMembre) } : compagnie));
  set({
    ...(entretienDu ? { lastUpkeepDay: today, party: [...party] } : {}),
    derniereAubeDeLaReserve: aubeTraitee,
    detenus: ecrits.detenus,
    ...(derniereNuitDuGroupe > nuitDuGroupe ? { lastNightDay: derniereNuitDuGroupe } : {}),
    compagnies: compagnies.map((compagnie) => (compagnie.reserve.some((m) => m.sejoursPasses && servicesParMembre.has(m.heros.id)) ? {
      ...compagnie,
      reserve: compagnie.reserve.map((membre) => {
        if (!membre.sejoursPasses) return membre;
        const services = servicesParMembre.get(membre.heros.id);
        if (!services) return membre;
        const { sejoursPasses, ...membreCourant } = membre;
        const restants = sejoursPasses.filter((sejour) => sejourEnAttente(
          sejour, Math.max(last, today), aubeTraitee, !membre.heros.dead && !!services?.get(sejour)?.couchage, cat,
        ));
        return restants.length ? { ...membreCourant, sejoursPasses: restants } : membreCourant;
      }),
    } : compagnie)),
  });
  // LDB 66 l.12-16 ; MyEdO/game#5906
  for (const [cle, { cotisation, du, parts }] of notes) {
    const debits = garanti(payFromGroup(get, set, fromBrass(du), { motif: 'auberge', beneficiaires: fromBrassParCle(parts) }, cotisation), cle, 'note de logement couverte');
    const payeurs = Object.keys(debits);
    lines.push(...faitsDuMouvement(get(), debits, -1, { libelle: t('rf.nightInn') }).map((entree, i) => ({ entree, actorId: payeurs[i]! })));
  }
  // LDB 57 l.36 ; MyEdO/game#7129
  for (const [cle, { cotisation, du, parts }] of couverts) {
    const debits = garanti(payFromGroup(get, set, fromBrass(du), { motif: 'trainDeVie', beneficiaires: fromBrassParCle(parts) }, cotisation), cle, 'couvert payé par la compagnie');
    const payeurs = Object.keys(debits);
    lines.push(...faitsDuMouvement(get(), debits, -1, sourceDuCouvert()).map((entree, i) => ({ entree, actorId: payeurs[i]! })));
  }
  // AA 09 l.167 ; LDB 66 l.14. La bourse d'un seul maître paie avant la cotisation où elle entre.
  const frais = [['upkeep.pitanceDesBetes', pitances], ['upkeep.ecurieDesBetes', ecuries]] as const;
  const desBetes = frais.flatMap(([libelle, carnet]) => [...carnet].map(([cle, note]) => ({ libelle, cle, ...note, seul: typeof note.cotisation === 'object' && 'heros' in note.cotisation })));
  for (const { libelle, cle, cotisation, du, parts } of [...desBetes.filter((n) => n.seul), ...desBetes.filter((n) => !n.seul)]) {
    const debits = garanti(payFromGroup(get, set, fromBrass(du), { motif: 'service', beneficiaires: fromBrassParCle(parts) }, cotisation), cle, 'frais des bêtes couverts');
    const payeurs = Object.keys(debits);
    lines.push(...faitsDuMouvement(get(), debits, -1, { libelle: t(libelle) }).map((entree, i) => ({ entree, actorId: payeurs[i]! })));
  }
  if (entretienDu) {
    for (const [id, part] of Object.entries(nuitPayee ?? {})) dater(id, today, toBrass(part));
    garderSousLeursScenes(get, set, gardees);
    if (reposDesGardes.length) get().ecrireAuJournal(reposDesGardes);
    lines.push(...lignesDEntretien(reposerLesBlesses(get, set, today - last)));
    lines.push(...lignesDEntretien(tickCampaignVesselWeek(get, set, today, (de) => opts.onDeferTest({ ...de, heroId: WORLD_STEP_OWNER, day: today }))));
    lines.push(...reglerLesGages(get, set, today).map(({ entree, compagnie }) => ({ entree, actorId: compagnie })));
    suivreLesAffiches(get, set, today);
    noterLesExploitations(get, set, last, today);
    payerLeTravail(get, set);
    lines.push(...jugerLesTrainsDeVie(get, set, bandes.flatMap(({ compagnie, membres }) => membres.map(({ id }) => ({
      id, dernierJour: Math.min(Math.max(last, vecuParLaCompagnie(compagnie).jour), today), nourri: compagnie === etat.compagnieDuGroupe && opts.fedDaily === 'offert',
    }))), today, depensesDatees));
  }
  ecrireLesLignes(get, lines);
  if (entretienDu) for (const id of compagniesAuMonde) eprouverLaRegion(get, set, id);
  if (lines.length) bus.emit(EVT.SCENE_DIRTY);
  // les dissipations du jour font partie du bilan affiché ; MyEdO/game#5585
  return [...(entretienDu ? [...purged, ...(dissipationsDHorloge.get(get)?.splice(0) ?? [])] : []), ...lines].filter(({ actorId }) => actorId === undefined
    || !(compagnieParId(etat, actorId) ? actorId !== etat.compagnieDuGroupe : estMembreHorsGroupe(etat, actorId)));
}
