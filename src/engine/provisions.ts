/**
 * Provisions & Faim — Livre de base, « Faim et Soif » (LDB 18 l.337-343).
 *
 * CRB 037 l.63-67 : le malus progressif porte sur le DR. Les échecs donnent le Désavantage
 *  sans altérer les Caractéristiques. Seul le passage à zéro atteint le Mouvement ou l’Endurance.
 *
 * Règles du Livre de base :
 *  - « Les Tests de Résistance pour supporter la faim … sont de plus en plus difficiles
 *    (-10 % de plus pour chaque Test) » (LDB 18 l.338) → modificateur −10 × (Tests déjà tentés).
 *  - « Les Personnages qui n'ont ni nourriture ni boisson ne peuvent pas récupérer de Points
 *    de Blessure ou se débarrasser de l'État Exténué de manière naturelle » (LDB 18 l.338) → `isStarving`
 *    est lu par `rest.ts` (lève la dette documentée là-bas).
 *  - Nourriture (LDB 18 l.342) : « lorsque vous n'avez plus de nourriture, vous devez effectuer un Test
 *    de Résistance tous les deux jours. Sur un premier échec, vous subissez une pénalité de –10 en
 *    Force et Endurance. À partir du deuxième échec, toutes les autres Caractéristiques sont
 *    réduites de -10 et vous subissez 1d10 Dégâts, qui ignore les PA, avec un minimum de 1
 *    Blessure. » Lecture : les Dégâts ignorent les PA mais restent réduits par le Bonus
 *    d'Endurance (le « minimum de 1 » serait sinon sans objet — même formulation que l'Exposition).
 *  - Talent « Brouet » (LDB 10 l.139) : « subsister avec la moitié de la nourriture
 *    nécessaire » (1 ration / 2 jours) et « Test concernant la faim tous les 3 jours et pas 2 ».
 *  - SOIF / privation d'eau (LDB 18 l.340) : « chaque jour sans eau nécessite un Test de Résistance. Sur un
 *    premier échec, vous subissez une pénalité de −10 en Intelligence, Force Mentale et Sociabilité.
 *    À partir du deuxième échec, toutes les autres Caractéristiques sont réduites de −10 et vous
 *    subissez 1d10 Dégâts, qui ignore les PA, avec un minimum de 1 Blessure. » Modélisée par
 *    `dailyWaterUpkeep`, sur le MÊME patron que la Faim (Tests de plus en plus durs LDB 18 l.338, dégâts
 *    réduits du BE min 1). L'accès à l'eau est décidé par l'APPELANT (`hasWater`) : abondante par
 *    défaut au Reikland (rivières/puits/auberges) ; à sec en mer (`vessel.waterLitres` épuisé, MDG
 *    ch.14) ou sous la règle optionnelle `penurie-d-eau` (siège, désert, souterrain). « Ni nourriture
 *    ni boisson … ne peuvent pas récupérer » (LDB 18 l.338) → `isDeprived` = affamé OU assoiffé, lu par `rest.ts`.
 *
 * La nourriture vient du garde-manger (`GardeManger`) choisi par l'appelant : les objets `isRations` du sac
 * (`rationsDuSac`, LDB 66 l.20), ou la cale du navire à bord en mer (`upkeep.ts`).
 * CHOIX documenté (canon muet sur la résorption) : manger à nouveau remet les compteurs ET les
 * malus de faim à zéro.
 *
 * Le collecteur `passiveMods` lit les pénalités dans `passifsDePrivation`.
 */
import { nomDe } from './nom';
import { Combatant, estLigneDeDR, ItemInstance, UpkeepDeferTest, type TestIds } from './types';
import { RNG, d10 } from './dice';
import { rollTest, type TestResult } from './tests';
import { hasActiveFlag } from './activeFlags';
import { itemCapability } from './capabilities';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { loseWounds, reconcilierLesBlessures } from './conditions';
import { perdreLaBase } from './perteDeBase';
import { fateSaveOrDie } from './fortune';
import { chuteSansCritique, degatsDePrivation, penaliteDEchec } from './passifsDePrivation';
import { dayIndex, MINUTES_PER_DAY } from './clock';
import { ligneDeRegle } from './reglesChiffrees';
import { momentDeLaRecuperation } from './regimeDesBlessures';
import type { Id } from '../data/schemas/grammaire/ref';
import type { PorteurDeMaladies } from './disease';
import { t } from '../i18n';
import { campDuJet, type ContexteDuJet, type EntreeDuJournal, type SourceDuFait, type SujetDuCamp } from './journal';
import { passiveMods } from './trauma';
import { contexteDeNaissanceDObjet, itemFromGive, recevoirLObjet, retirerLesUnites, unitesDeLObjet } from './items';
import type { FabriqueDId } from './fabriqueDId';
import { entreeDeFait, faitDePossession, faitDePrivation, objetPossede, type Applique } from './faits';

export { hungerCharPenalties, thirstCharPenalties } from './passifsDePrivation';

/** Ids du Test que le RAW nomme pour la Faim comme pour la Soif : `LDB 18 l.338/340/342`. Les DIRE
 *  au lieu de ne transmettre qu'un nombre laisse le monteur de ligne décomposer `resVal` en Niveau
 *  de Compétence nu + composantes nommées (un héros Empoisonné lit « −10 Empoisonné » sur l'étape). */
const RESISTANCE_TEST = Object.freeze({ skill: { id: 'resistance' }, characteristic: 'endurance' } as const satisfies TestIds); // #2097
/** Le Test d'un jour sans vivres ou sans eau, résolu sans fenêtre. LDB 18 l.338 */
const TEST_D_ENTRETIEN = { teste: { skill: RESISTANCE_TEST.skill }, difficulte: 'intermediaire' } as const satisfies SujetDuCamp;

/** L'entrée du Test d'entretien de `c` dans sa situation `contexte`. */
const jetDEntretien = (c: Combatant, jet: TestResult, contexte: Extract<ContexteDuJet, { id: 'faim' | 'soif' }>): EntreeDuJournal => ({
  sorte: 'jet', camp: campDuJet(nomDe(c), TEST_D_ENTRETIEN, jet), reussi: jet.success, contexte,
});

/** État de faim d'un personnage (absent = nourri normalement). */
export interface HungerState {
  /** Jours consécutifs sans manger. */
  days: number;
  /** Tests de faim déjà tentés (le suivant est à −10 × tests, LDB 18 l.338). */
  tests: number;
  /** Échecs cumulés : 1ᵉʳ → −10 F/E ; 2ᵉ et suivants → −10 autres caracs + 1d10 dégâts (LDB 18 l.342). */
  failures: number;
  /** Journée DÉJÀ couverte : `true` pour un repas pris (effet `mealParty`), la seconde moitié de la demi-ration
   *  de Brouet sinon (LDB 10 l.139), avec le vivre qui la fait (`RepasDuJour`). */
  coveredDay?: true | { repas: RepasDuJour };
}

/** État de soif d'un personnage (absent = désaltéré). Miroir de `HungerState` (LDB 18 l.340). */
export interface ThirstState {
  /** Jours consécutifs sans eau. */
  days: number;
  /** Tests de soif déjà tentés (le suivant est à −10 × tests, LDB 18 l.338). */
  tests: number;
  /** Échecs cumulés : 1ᵉʳ → −10 Int/FM/Soc ; 2ᵉ et suivants → −10 autres + 1d10 dégâts (LDB 18 l.340). */
  failures: number;
  /** Après la chute à 0, BE jours pour boire. CRB 037 l.65 */
  joursAvantMort?: number;
}

/** ADE II 02 l.751 */
export function traitConsumptionFactor(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return (c.traits ?? []).reduce((f, t) => Math.max(f, entreeDe('traits', t.id, cat)?.capabilities?.consumptionFactor ?? 1), 1);
}

/** L'objet est-il une ration de voyage (LDB 66 l.20) ? Capacité par-OBJET `isRations`,
 *  NON gatée sur le port (on mange depuis le sac) — lue PAR ID dans le catalogue (≠ nom — multilangue-safe). */
export function isRation(it: ItemInstance): boolean {
  return itemCapability(it, 'isRations');
}

/** Nombre de rations portées par un héros. */
export function rationCount(c: Combatant): number {
  return (c.items ?? []).filter(isRation).length;
}

/** Donne `n` rations, une par une, au membre de `membres` qui en porte le moins (le premier à égalité), sans plafond
 *  par membre ; rend le fait de possession de chaque receveur, avec ses unités de rations, dans l'ordre du premier don,
 *  sous `source`, ce qui les donne. Mute les sacs. LDB 09 l.554, l.558-560 */
export function donnerLesRations(membres: readonly Combatant[], n: number, idNeuf: FabriqueDId, cat: Catalogue, source: SourceDuFait): Applique {
  const recues = new Map<Combatant, ItemInstance[]>();
  for (let i = 0; i < n && membres.length; i++) {
    const h = membres.reduce((moins, m) => (rationCount(m) < rationCount(moins) ? m : moins));
    const ration = itemFromGive({ trappingId: 'ration' }, idNeuf, undefined, undefined, contexteDeNaissanceDObjet(h, cat), cat);
    recevoirLObjet(h, ration, cat);
    recues.set(h, [...(recues.get(h) ?? []), ration]);
  }
  return [...recues].map(([h, rations]) => entreeDeFait(h, faitDePossession(h, objetPossede(rations[0]), rations.reduce((u, r) => u + unitesDeLObjet(r), 0)), source));
}

/** Sans provisions depuis ≥ 1 jour → pas de récupération naturelle (PB/Exténué), LDB 18 l.338. */
export function isStarving(c: Combatant): boolean {
  return (c.hunger?.days ?? 0) >= 1;
}

/** Sans eau depuis ≥ 1 jour (LDB 18 l.340). Comme la faim, bloque la récupération naturelle. */
export function isThirsty(c: Combatant): boolean {
  return (c.thirst?.days ?? 0) >= 1;
}

/** « Ni nourriture ni boisson … ne peuvent pas récupérer » (LDB 18 l.338) : affamé OU assoiffé bloque le repos. */
export function isDeprived(c: Combatant): boolean {
  return isStarving(c) || isThirsty(c);
}

/** Repas pris (auberge, hôte — effet `mealParty`) : nourri pour la journée SANS ration, et les
 *  compteurs/malus de faim se dissipent (choix documenté : manger efface la faim). Mute `c`. */
export function feedFromMeal(c: Combatant): Applique {
  const affame = (c.hunger?.days ?? 0) > 0 || (c.hunger?.failures ?? 0) > 0;
  c.hunger = { days: 0, tests: 0, failures: 0, coveredDay: true };
  return affame ? [entreeDeFait(c, faitDePrivation(c, 'faim', { valeur: -1 }))] : [];
}

/** Un jour dont les soins sont négligés : la bête n'est pas nourrie ce jour-là, sans Test de Faim. Mute `c`. AA 09 l.13 ;
 *  LDB 18 l.338 ; valeur maison `animal-neglige` (`stakes.json`) */
export function jourSansSoins(c: Combatant): void {
  c.hunger = { days: (c.hunger?.days ?? 0) + 1, tests: 0, failures: 0 };
}

export interface FoodUpkeepResult {
  /** A mangé aujourd'hui (ration consommée, ou jour « gratuit » de Brouet). */
  ate: boolean;
  /** Le garde-manger a fourni le repas (et non une journée déjà couverte). */
  rationConsumed: boolean;
  /** Dégâts nets déjà appliqués par `loseWounds`. */
  damage: number;
  /** Journal (Tests de faim, malus — la consommation silencieuse est agrégée par l'appelant). */
  log: EntreeDuJournal[];
}

type Besoin = 'faim' | 'soif';
type IssueDuTest = { log: Applique; damage: number };

/** Soif à zéro. L'eau interrompt le délai en effaçant la privation. CRB 037 l.65 */
function mourirDeSoif(c: Combatant, log: Applique, cat: Catalogue): void {
  fateSaveOrDie(c, { genre: 'effet', source: { kind: 'regle', id: 'faim-et-soif' } }, null, false, log, cat);
}

/** Test résolu immédiatement, à la validation de la nuit ou échecs imposés par l'aventure, selon la pénalité et la chute
 *  que déclare la Faim et Soif (`penaliteDEchec`, `chuteSansCritique`). LDB 18 l.338-342 ; CRB 037 l.63-67 */
function appliquerLaPrivation(
  c: Combatant, besoin: Besoin, issue: boolean | { echecs: number }, be: number, rng: RNG, cat: Catalogue,
): IssueDuTest {
  const log: Applique = [];
  if (c.dead) return { log, damage: 0 };
  const sansCritique = chuteSansCritique('faim-et-soif', cat);
  const rangALaFile = momentDeLaRecuperation(cat) === 'finDuJour';
  const etat = c[besoin === 'faim' ? 'hunger' : 'thirst'] ??= { days: 0, tests: 0, failures: 0 };
  const impose = typeof issue !== 'boolean';
  const nombre = impose ? issue.echecs : 1;
  if (impose) etat.days += nombre;
  let damage = 0;
  for (let i = 0; i < nombre && !c.dead; i++) {
    // Une journée écoulée est une épreuve de soif, même dans un lot différé.
    if (besoin === 'soif' && c.thirst?.joursAvantMort != null && --c.thirst.joursAvantMort <= 0) {
      mourirDeSoif(c, log, cat);
      if (c.dead) break;
    }
    // Une récupération en fin de jour réserve le rang du Test dès sa mise en file, avant le jour suivant.
    if (!rangALaFile || impose) etat.tests++;
    if (issue === true) {
      reconcilierLesBlessures(c, log, cat);
      continue;
    }
    etat.failures++;
    const degats = etat.failures > 1 ? degatsDePrivation(be, rng) : 0;
    damage += degats;
    const consequences: Applique = [];
    reconcilierLesBlessures(c, consequences, cat);
    const fait = faitDePrivation(c, besoin, degats ? { valeur: 1, aggrave: true } : { valeur: 1 });
    if (penaliteDEchec('faim-et-soif', cat) === 'desavantage') fait.desavantage = true;
    if (sansCritique) {
      const perte = loseWounds(c, degats, null, consequences, { pa: 'ignores', be: 'deduit' }, cat);
      if (perte && !c.wounds.current && !c.dead) {
        if (besoin === 'faim') fait.endurancePerdue = perdreLaBase(c, 'endurance', d10(rng), consequences, cat);
        else if (c.thirst && c.thirst.joursAvantMort == null) {
          fait.joursAvantMort = c.thirst.joursAvantMort = be;
          if (!be) mourirDeSoif(c, consequences, cat);
        }
      }
    }
    log.push(entreeDeFait(c, fait), ...consequences);
  }
  if (!sansCritique) loseWounds(c, damage, null, log, { pa: 'ignores', be: 'deduit' }, cat);
  return { log, damage };
}

/** Résolution de la rangée différée de Faim, ou échecs imposés. LDB 18 l.342, CRB 037 l.67 */
export function applyFaimTest(
  c: Combatant, issue: boolean | { echecs: number }, be: number, rng: RNG, cat: Catalogue = catalogueDuProcessus(),
): IssueDuTest {
  return appliquerLaPrivation(c, 'faim', issue, be, rng, cat);
}

/** Résolution de la rangée différée de Soif, ou échecs imposés. LDB 18 l.340, CRB 037 l.65 */
export function applySoifTest(
  c: Combatant, issue: boolean | { echecs: number }, be: number, rng: RNG, cat: Catalogue = catalogueDuProcessus(),
): IssueDuTest {
  return appliquerLaPrivation(c, 'soif', issue, be, rng, cat);
}

/** LDB 18 l.338 et CRB 037 l.63. Le malus au DR entre dans la cible avant le verdict du Test. */
function eprouverLaPrivation(
  c: Combatant, besoin: Besoin, etat: HungerState | ThirstState, base: number, be: number, rng: RNG,
  defer: UpkeepDeferTest | undefined, cat: Catalogue,
): IssueDuTest {
  const rang = etat.tests;
  if (momentDeLaRecuperation(cat) === 'finDuJour') etat.tests++;
  const suivant = garanti(ligneDeRegle('faim-et-soif', 'test-suivant', { ajuste: (m) => m * rang }, cat), 'faim-et-soif', 'rangée test-suivant');
  const value = 'value' in suivant ? suivant.value || 0 : 0;
  const dr = estLigneDeDR(suivant) ? suivant.dr || 0 : 0;
  const difficulty = TEST_D_ENTRETIEN.difficulte;
  if (defer) {
    defer({ kind: besoin, label: t(besoin === 'faim' ? 'prov.faim' : 'prov.soif'), base, test: RESISTANCE_TEST, difficulty,
      ...('value' in suivant ? { mods: [{ ...suivant, value }] } : { modsDR: estLigneDeDR(suivant) && dr ? [suivant] : [] }) });
    return { log: [], damage: 0 };
  }
  const jet = rollTest({ porteur: c.id, teste: TEST_D_ENTRETIEN.teste }, base, difficulty, rng, value, undefined, cat, [], dr);
  const ligne = jetDEntretien(c, jet, { id: besoin, malus: Math.abs(value || dr), ...(dr ? { enDR: true } : {}) });
  const issue = appliquerLaPrivation(c, besoin, jet.success, be, rng, cat);
  return { log: [ligne, ...issue.log], damage: issue.damage };
}

/** Source des vivres d'un repas : prend `besoin` rations, dit dans `a` ce qu'elle prend aux biens d'un héros, et rend le
 *  vivre qui a nourri (`RepasDuJour`), ou `null` sans rien prendre s'il n'y en a pas assez. */
export type GardeManger = (besoin: number, a: Applique) => RepasDuJour | null;

/** Les vivres assurés pour l'aventure (`vivresAssures`) : un repas chaque jour, sans rien prendre. Lustria 88 l.68 */
export const vivresDuGroupe: GardeManger = () => 'repas';

/** Le sac du héros : ses objets `isRations`, dans l'ordre de l'inventaire. LDB 66 l.20 */
export function rationsDuSac(c: Combatant, cat: Catalogue = catalogueDuProcessus()): GardeManger {
  return (besoin, a) => {
    const prises = (c.items ?? []).filter(isRation).slice(0, besoin);
    if (prises.length < besoin) return null;
    const vivres = new Set(prises.map((it) => it.trappingId));
    const [seul] = vivres;
    retirerLesUnites(c, Object.fromEntries(prises.map((it) => [it.uid, unitesDeLObjet(it)])), a, { entite: { kind: 'regle', id: 'faim-et-soif' } }, cat);
    return vivres.size === 1 && seul !== undefined ? seul as Id<'trapping'> : undefined;
  };
}

/** LDB 10 l.139 ; LDB 18 l.338, l.342 ; LDB 48 l.762 ; ADE II 02 l.751 */
export function dailyFoodUpkeep(
  c: Combatant,
  gardeManger: GardeManger,
  resVal: number,
  be: number,
  rng: RNG,
  deferTest: UpkeepDeferTest | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): FoodUpkeepResult {
  const res: FoodUpkeepResult = { ate: false, rationConsumed: false, damage: 0, log: [] };
  if (c.dead) return res;
  // LDB 48 l.762
  if (hasActiveFlag(c, 'noHunger')) {
    res.ate = true;
    c.hunger = undefined;
    noterLeRepas(c, undefined, cat);
    return res;
  }
  const avecPeu = passiveMods(c, cat).some((m) => m.op.op === 'subsisterAvecPeu'); // LDB 10 l.139
  const h: HungerState = c.hunger ?? { days: 0, tests: 0, failures: 0 };

  // LDB 10 l.139 ; ADE II 02 l.751
  let repas: RepasDuJour;
  if (h.coveredDay) {
    res.ate = true;
    repas = h.coveredDay === true ? 'repas' : h.coveredDay.repas;
  } else {
    const pris = gardeManger(traitConsumptionFactor(c, cat), res.log);
    if (pris !== null) {
      repas = pris;
      res.ate = true;
      res.rationConsumed = true;
    }
  }
  noterLeRepas(c, repas, cat);

  if (res.ate) {
    if (h.days > 0 || h.failures > 0) res.log.push(entreeDeFait(c, faitDePrivation(c, 'faim', { valeur: -1 })));
    // Brouet : demi-ration → le jour suivant est couvert (LDB 10 l.139). Sinon, plus d'état de faim.
    c.hunger = avecPeu && res.rationConsumed ? { days: 0, tests: 0, failures: 0, coveredDay: { repas } } : undefined;
    return res;
  }

  // 2. Pas de nourriture : la faim s'installe (LDB 18 l.342 — Test tous les 2 jours ; Brouet : 3).
  h.coveredDay = undefined;
  h.days += 1;
  const interval = avecPeu ? 3 : 2;
  c.hunger = h;
  if (h.days % interval === 0) return { ...res, ...eprouverLaPrivation(c, 'faim', h, resVal, be, rng, deferTest, cat) };
  return res;
}

export interface WaterUpkeepResult {
  /** A bu aujourd'hui (accès à l'eau). */
  drank: boolean;
  /** Dégâts nets déjà appliqués par `loseWounds`. */
  damage: number;
  log: EntreeDuJournal[];
}

/** LDB 18 l.340 et CRB 037 l.65. Le premier jour sans eau impose déjà un Test. */
export function dailyWaterUpkeep(
  c: Combatant, hasWater: boolean, resVal: number, be: number, rng: RNG, deferTest?: UpkeepDeferTest, cat: Catalogue = catalogueDuProcessus(),
): WaterUpkeepResult {
  const res: WaterUpkeepResult = { drank: false, damage: 0, log: [] };
  if (c.dead) return res;
  // Sustentation magique (Graisse de la terre, LDB 48 : « n'a pas besoin de manger ou de BOIRE ») :
  // la Soif est suspendue au même titre que la Faim (drapeau `noHunger`), compteurs purgés.
  if (hasWater || hasActiveFlag(c, 'noHunger')) {
    res.drank = true;
    if (c.thirst && (c.thirst.days > 0 || c.thirst.failures > 0)) res.log.push(entreeDeFait(c, faitDePrivation(c, 'soif', { valeur: -1 })));
    c.thirst = undefined;
    return res;
  }
  const s: ThirstState = c.thirst ?? { days: 0, tests: 0, failures: 0 };
  s.days += 1; // chaque JOUR sans eau nécessite un Test (LDB 18 l.340)
  c.thirst = s;
  return { ...res, ...eprouverLaPrivation(c, 'soif', s, resVal, be, rng, deferTest, cat) };
}

/** Contenance d'un tonneau d'eau douce, en litres. MDG 14 l.242 */
export const LITRES_PAR_TONNEAU = 145;

/** Un lot de la cale : `rations` jours-homme d'un vivre (`sea-navigation.json` `longsVoyages.vivresDeCale`)
 *  embarqués à la minute `entre` (`gameTime`). MDG 14 l.238, l.245-252, l.263 */
export interface LotDeVivres { vivre: Id<'trapping'>; entre: number; rations: number }

/** Quantités de vivres demandées, en jours-homme par vivre (commande d'avitaillement). MDG 14 l.248-252 */
export type QuantitesDeVivres = Partial<Record<Id<'trapping'>, number>>;

/** Total des rations (jours-homme) de la cale, tous vivres et lots confondus. */
export function rationsDeCale(lots: readonly LotDeVivres[] | undefined): number {
  return (lots ?? []).reduce((s, l) => s + l.rations, 0);
}

/** Rations (jours-homme) de la cale d'un seul vivre, tous lots confondus. */
export function rationsDuVivre(lots: readonly LotDeVivres[] | undefined, vivre: Id<'trapping'>): number {
  return rationsDeCale((lots ?? []).filter((l) => l.vivre === vivre));
}

/** MDG 14 l.238, l.263 */
export function vivrePerissable(vivre: Id<'trapping'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !itemCapability(garanti(entreeDe('trappings', vivre, cat), vivre, 'vivre de la cale'), 'isRations');
}

/** MDG 14 l.238 ; LDB 47 l.93-97 */
export function lotPerime(lot: LotDeVivres, now: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return vivrePerissable(lot.vivre, cat) && dayIndex(now) - dayIndex(lot.entre) >= regle('mer-vivres-frais-peremption-jours', cat);
}

/** Embarque `rations` jours-homme de `vivre` à la minute `now` : le lot rejoint celui du même vivre embarqué le même jour. */
export function embarquerDesVivres(lots: readonly LotDeVivres[], vivre: Id<'trapping'>, rations: number, now: number): LotDeVivres[] {
  if (rations <= 0) return [...lots];
  const i = lots.findIndex((l) => l.vivre === vivre && dayIndex(l.entre) === dayIndex(now));
  if (i < 0) return [...lots, { vivre, entre: now, rations }];
  return lots.map((l, j) => j === i ? { ...l, rations: l.rations + rations } : l);
}

/** Retire `n` jours-homme de `vivre`, du lot le plus vieux au plus jeune ; un lot vidé sort de la cale. */
export function retirerDuVivre(lots: readonly LotDeVivres[], vivre: Id<'trapping'>, n: number): LotDeVivres[] {
  let reste = Math.max(0, n);
  const pris = new Map<LotDeVivres, number>();
  for (const l of [...lots].filter((x) => x.vivre === vivre).sort((a, b) => a.entre - b.entre)) {
    const m = Math.min(reste, l.rations);
    pris.set(l, m);
    reste -= m;
  }
  return lots.map((l) => ({ ...l, rations: l.rations - (pris.get(l) ?? 0) })).filter((l) => l.rations > 0);
}

/** Ce que des bouches ont mangé de la cale (`mangerLaCale`) : lots restants, jours-homme manquants, et le repas de
 *  chaque jour, dans l'ordre (`RepasDuJour` : le vivre qui a nourri seul toutes les bouches, absent si mêlé ou à court). */
export interface RepasDeLaCale { lots: LotDeVivres[]; manque: number; repas: (Id<'trapping'> | undefined)[] }

/** Le repas qui fait le jour d'un porteur : le vivre qui l'a nourri en entier, `'repas'` pour un repas pris
 *  (auberge, hôte : `feedFromMeal`), absent s'il n'a pas mangé ou a mêlé plusieurs vivres. */
export type RepasDuJour = Id<'trapping'> | 'repas' | undefined;

/** MDG 14 l.230-232 */
export function noterLeRepas(
  p: Pick<PorteurDeMaladies, 'regimeDeBord' | 'diseases'>,
  repas: RepasDuJour,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  const frais = repas === 'repas' || (repas !== undefined && vivrePerissable(repas, cat));
  const soupe = !frais && repas !== undefined && itemCapability(garanti(entreeDe('trappings', repas, cat), repas, 'vivre mangé'), 'scurvyGuard');
  const r = p.regimeDeBord;
  const auFrais = (p.diseases ?? []).some((d) => entreeDe('maladies', d.id, cat)?.dureeAuFrais)
    ? (r?.minutesAuFrais ?? 0) + (frais ? MINUTES_PER_DAY : 0)
    : 0;
  p.regimeDeBord = {
    joursSansVivreFrais: frais ? 0 : (r?.joursSansVivreFrais ?? 0) + 1,
    joursDeSoupe: frais ? 0 : (r?.joursDeSoupe ?? 0) + (soupe ? 1 : 0),
    ...(auFrais ? { minutesAuFrais: auFrais } : {}),
  };
}

/** MDG 14 l.166, l.171, l.238, l.263 */
export function mangerLaCale(
  lots: readonly LotDeVivres[],
  bouches: number,
  jours: number,
  now: number,
  cat: Catalogue = catalogueDuProcessus(),
): RepasDeLaCale {
  const vivres = cat['sea-navigation.json']?.longsVoyages.vivresDeCale ?? [];
  const rang = (l: LotDeVivres) => vivres.findIndex(({ id }) => id === l.vivre);
  const cale = [...lots].sort((a, b) => rang(a) - rang(b) || a.entre - b.entre).map((l) => ({ ...l }));
  let manque = 0;
  const repas: RepasDeLaCale['repas'] = [];
  for (let k = 0; k < jours; k++) {
    const jour = now + k * MINUTES_PER_DAY;
    let reste = bouches;
    const manges = new Set<Id<'trapping'>>();
    for (const l of cale) {
      if (reste === 0) break;
      if (l.rations === 0 || lotPerime(l, jour, cat)) continue;
      const m = Math.min(reste, l.rations);
      l.rations -= m;
      reste -= m;
      manges.add(l.vivre);
    }
    manque += reste;
    repas.push(reste === 0 && manges.size === 1 ? [...manges][0] : undefined);
  }
  return { lots: cale.filter((l) => l.rations > 0), manque, repas };
}

/** MDG 14 l.238, l.263 */
export function rationsDeLaCale(cale: { lots: LotDeVivres[] }, now: number, cat: Catalogue = catalogueDuProcessus()): GardeManger {
  return (besoin) => {
    const r = mangerLaCale(cale.lots, besoin, 1, now, cat);
    if (r.manque > 0) return null;
    cale.lots = r.lots;
    return r.repas[0];
  };
}
