/**
 * NAVIGATION MARITIME — couche PURE de MDG 61 l.3-72, MDG 62 l.3-49, MDG 63 l.3-140, MDG 64 l.3-47 + « Longs voyages » MDG 78 l.52-77,
 * données verbatim dans `src/data/sea-navigation.json`. Complète `shipNavigation.ts` (Progression /
 * Manœuvre, déjà en place) : ici Périodes de travail, Forcer le rythme, Épuisement, Vitesses maximum
 * (« Ça va lâcher, capitaine ! »), Salissures, Orientation (Repères / Changement de cap), Phares &
 * clochers, milles/jour des longs voyages et Course-poursuite.
 *
 * RAW :
 *  - Savoir (Océans) : « bonus sur les Tests de Navigation égal au premier chiffre de leur score de
 *    Compétence … Ce bonus ne s'applique que sur l'océan » (MDG 60 l.10) ; idem sur l'Orientation en vue
 *    d'un phare (MDG 64 l.31). NOTE : « ce Test [Forcer le rythme] n'est pas un Test de Navigation et
 *    Savoir (Océans) ne donne donc pas de bonus dessus » (MDG 61 l.60).
 *  - Périodes de travail (MDG 61 l.26) : rameurs 2 h, voiles/barre 8 h ; Épuisement (MDG 61 l.70-72) : fin de
 *    Période, selon que le rythme a été forcé ou non.
 *  - Forcer le rythme : MDG 61 l.58-68.
 *  - Vitesses maximum (MDG 62 l.11-32) : « jusqu'à M+4 sans risquer de subir des Dégâts » ; au-delà,
 *    Test d'Endurance du NAVIRE sinon Dégâts « 1+X … 8+X », X = DR négatifs du Test raté.
 *  - Salissures (MDG 62 l.34-49) : « Pour chaque semaine qu'un navire passe en mer sans l'entretien
 *    approprié, effectuez un Test de Résistance pour le vaisseau. Pour chaque Test raté, ajoutez un
 *    niveau de Salissures » (max 5, tableau verbatim).
 *  - Orientation (MDG 64 l.3-27) : « un Test par jour de voyage » → tableau Repères ; dérive → tableau
 *    Changement de cap (au dé de sa table ; « –5 ou moins » y ajoute 2) ; côté de dérive 1-5 tribord / 6-10 bâbord.
 *  - Phares (MDG 64 l.29-47) : Perception par distance (≤5 milles Facile +40 ; 5-10 Intermédiaire ;
 *    10-15 Difficile) ; +20 pour repérer un danger proche du phare ; clochers = +2 DR d'Orientation,
 *    distances divisées par 2.
 *  - Longs voyages (MDG 78 l.56-77) : 18 milles/jour par point de M ; « voguer de nuit » sinon ÷2 ;
 *    Test d'équipage de Progression : « tout DR obtenu peut augmenter la progression du jour
 *    d'environ 10 % ».
 *  - Course-poursuite (MDG 65 l.3-68) : Distance en points de 10 m ; Tests de Navigation → Distance
 *    parcourue = mètres ÷ 10 (min 1) ±1/−2 selon la bande de DR ; M 3/2/1 → −1/−2/−3 DR.
 */
import type { ShipSize } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, entreeDeLaCollection, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { shipSizeSchema } from '../data/schemas/grammaire/valeurs/plan';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { deDeLaTableTiree, findTableEntry, tableOuverte, type DeDeTable } from './tables';
import { progressionMovement } from './shipNavigation';
import type { Combatant, Difficulty } from './types';
import { estSousLeCiel, libelleDuCiel, type CielDeMer } from './ciel';
import { hasSkillAdvance, testValue } from './skills';

type FicheDeNavigation = Catalogue['sea-navigation.json'];

/** Le document de navigation maritime du catalogue `cat`. */
export const navigationMaritime = (cat: Catalogue): FicheDeNavigation =>
  garanti(cat['sea-navigation.json'], 'sea-navigation', 'document sea-navigation.json');

/** Contenance d'un tonneau d'eau douce, en litres. MDG 76 l.9 */
export const litresParTonneau = (cat: Catalogue): number => navigationMaritime(cat).longsVoyages.litresParTonneau;

/** Les tonneaux d'eau du bord, pleins et vides. MDG 76 l.9 ; MDG 11 l.39 */
export const tonneauxDuBord = ({ waterLitres = 0, tonneauxDEau = 0 }: { waterLitres?: number; tonneauxDEau?: number }, cat: Catalogue): number =>
  Math.max(tonneauxDEau, Math.ceil(waterLitres / litresParTonneau(cat)));

/** Le tonneau contaminé d'un bord : la maladie qu'il transmet et les litres qu'il lui reste. MDG 75 l.8 */
export interface TonneauContamine { maladie: string; litres: number }

/** L'eau du bord, le tonneau contaminé compris. */
interface EauDuBord { waterLitres: number; tonneauxDEau?: number; tonneauContamine?: TonneauContamine }

/** L'eau du bord une fois `litres` bus : les tonneaux vidés restent, et le contaminé, bu le premier, ne contamine plus une
 *  fois vide (valeur maison, MyEdO/game#4172). MDG 75 l.8 ; MDG 76 l.9 */
export const boireLEauDuBord = (bord: EauDuBord, litres: number, cat: Catalogue): Required<Pick<EauDuBord, 'waterLitres' | 'tonneauxDEau'>> & Pick<EauDuBord, 'tonneauContamine'> => {
  const { tonneauContamine: tonneau } = bord;
  const reste = (tonneau?.litres ?? 0) - litres;
  return { waterLitres: Math.max(0, bord.waterLitres - litres), tonneauxDEau: tonneauxDuBord(bord, cat), tonneauContamine: tonneau && reste > 0 ? { ...tonneau, litres: reste } : undefined };
};

/** Le tonneau en perce de `litres` d'eau à bord, que contamine `maladie` ; aucun à sec. MDG 75 l.8 ; MDG 76 l.9 */
export const contaminerLeTonneau = (litres: number, maladie: TonneauContamine['maladie'], cat: Catalogue): TonneauContamine | undefined =>
  (litres > 0 ? { maladie, litres: litres % litresParTonneau(cat) || litresParTonneau(cat) } : undefined);

/** MDG 62 l.17-30, MDG 64 l.9-16, l.20-27, l.35-41, MDG 65 l.27-46 */
const tables = memoParIdentite((seaNavigation: FicheDeNavigation) => ({
  vitesseMax: tableOuverte(seaNavigation.vitesseMax.table),
  reperes: tableOuverte(seaNavigation.orientation.reperes),
  changementDeCap: tableOuverte(seaNavigation.orientation.changementDeCap.entries),
  voirLaLumiere: tableOuverte(seaNavigation.phares.voirLaLumiere),
  drDeltas: tableOuverte(seaNavigation.poursuite.drDeltas),
}));

/** MDG 69 l.3-15 ; MDG 80 l.43 ; MDG 56 l.99 */
export const reparationMaritime = (cat: Catalogue): FicheDeNavigation['reparation'] => navigationMaritime(cat).reparation;

/** Bonus de Savoir (Océans) aux Tests de NAVIGATION en mer (MDG 60 l.10) : « le premier chiffre de leur score
 *  de Compétence » (36 → +3). 0 si la Compétence n'est pas ACQUISE (le bonus récompense une formation,
 *  pas une Int nue — un score sans avance ne « possède » pas la Compétence). PUR. */
export function savoirOceansBonus(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const skill = { id: 'savoir', spec: 'oceans' } as const;
  return hasSkillAdvance(c, skill, cat) ? Math.floor(testValue(c, { skill }, undefined, cat) / 10) : 0;
}

// ── Forcer le rythme & Épuisement (MDG 61 l.58-72) ─────────────────────────────────────────────────────

/** Difficulté du Test qui gagne `bonusM` à la `propulsion`, `null` si elle ne l'admet pas. MDG 61 l.58-68. PUR. */
export function forcePaceDifficulty(bonusM: number, propulsion: Pick<EntreeDuDataset<'propulsions'>, 'forcerLeRythme'>): Difficulty | null {
  return propulsion.forcerLeRythme?.find((r) => r.bonusM === bonusM)?.difficulty ?? null;
}

/** Difficulté du Test d'Épuisement, `forced` = rythme forcé (MDG 61 l.72). PUR. */
export function exhaustionDifficulty(forced: boolean, cat: Catalogue = catalogueDuProcessus()): Difficulty {
  const epuisement = navigationMaritime(cat).epuisement;
  return forced ? epuisement.forcedDifficulty : epuisement.difficulty;
}

// ── Vitesses maximum — « Ça va lâcher, capitaine ! » (MDG 62 l.11-32) ─────────────────────────────────

/** Ce que coûte une vitesse au-delà de celle de conception. MDG 62 l.11-32 */
export type OverspeedRow = Pick<FicheDeNavigation['vitesseMax']['table'][number], 'difficulty' | 'per' | 'damage'>;

/** Ligne du tableau « Ça va lâcher, capitaine ! » pour une vitesse de `m` quand le M de conception est
 *  `baseM` (MDG 62 l.15 : « jusqu'à M+4 sans risquer de subir des Dégâts ») — `null` sous le seuil. PUR. */
export function overspeedRow(baseM: number, m: number, cat: Catalogue = catalogueDuProcessus()): OverspeedRow | null {
  const plus = m - baseM;
  const seaNavigation = navigationMaritime(cat);
  if (plus <= seaNavigation.vitesseMax.safeBonus) return null;
  const row = findTableEntry(tables(seaNavigation).vitesseMax, plus);
  return { difficulty: row.difficulty, per: row.per, damage: row.damage };
}

/** Dégâts d'un ÉCHEC du Test de survitesse (MDG 62 l.32), sur le résultat d'un Test résolu par la
 *  porte des jets (`voyageEnMer/`). PUR. */
export function overspeedDamage(baseDamage: number, sl: number): number {
  return baseDamage + Math.max(0, -sl);
}

// ── Salissures (MDG 62 l.34-49) ───────────────────────────────────────────────────────────────────────

/** Un niveau de salissures de la coque, avec ses effets. */
export type FoulingLevel = Omit<FicheDeNavigation['salissures']['niveaux'][number], 'source'>;

/** Effets du niveau de Salissures courant (0 = coque propre → tout à 0). PUR. */
export function foulingEffects(level: number, cat: Catalogue = catalogueDuProcessus()): FoulingLevel {
  if (level <= 0) return { niveau: 0, manDR: 0, mMod: 0, navDR: 0, repairPctOfBase: 0, desc: '' };
  const niveaux = navigationMaritime(cat).salissures.niveaux;
  const capped = Math.min(level, niveaux.length);
  return niveaux.find((l) => l.niveau === capped)!;
}

/** Prix en couronnes du carénage du navire `vehicleId` au niveau `niveau` de Salissures. MDG 62 l.40-49. PUR. */
export const prixDuCarenage = (vehicleId: string, niveau: number, cat: Catalogue = catalogueDuProcessus()): number =>
  Math.ceil((entreeDe('vehicles', vehicleId, cat)?.purchase?.price?.gold ?? 0) * (foulingEffects(niveau, cat).repairPctOfBase / 100));

/** Niveau de Salissures après le Test HEBDOMADAIRE (MDG 62 l.38), plafonné au dernier niveau du
 *  tableau. PUR. */
export function weeklyFoulingLevel(level: number, success: boolean, cat: Catalogue = catalogueDuProcessus()): { level: number; gained: boolean } {
  const gained = !success && level < navigationMaritime(cat).salissures.niveaux.length;
  return { level: gained ? level + 1 : level, gained };
}

// ── Orientation : Repères & Changement de cap (MDG 64 l.3-27) ────────────────────────────────────────

/** La tenue du cap que donne un Test d'orientation. */
export type OrientationOutcome = FicheDeNavigation['orientation']['reperes'][number]['tenueDuCap'];

/** Le résultat d'un Test d'orientation en mer. */
export interface OrientationResult {
  outcome: OrientationOutcome;
  desc: string;
  /** Le tableau Changement de cap doit être tiré (dérive avérée — `derive-mineure` répété inclus). */
  changeDeCap: boolean;
  /** Bonus au d10 de Changement de cap (« –5 ou moins … ajoutez 2 au résultat », MDG 64 l.16). */
  courseChangeBonus: number;
}

/** Issue du Test d'ORIENTATION quotidien (tableau Repères, MDG 64 l.9-16). `minorDriftBefore` = une dérive
 *  mineure a DÉJÀ eu lieu (« ce résultat n'a aucun effet la première fois, mais s'il se reproduit,
 *  lancez le dé », MDG 64 l.14). PUR. */
export function orientationOutcome(dr: number, minorDriftBefore: boolean, cat: Catalogue = catalogueDuProcessus()): OrientationResult {
  const seaNavigation = navigationMaritime(cat);
  const row = findTableEntry(tables(seaNavigation).reperes, dr);
  const changeDeCap = row.tenueDuCap === 'derive' || row.tenueDuCap === 'derive-majeure' || (row.tenueDuCap === 'derive-mineure' && minorDriftBefore);
  return { outcome: row.tenueDuCap, desc: garanti(row.desc, row.tenueDuCap, 'texte du repère matérialisé'), changeDeCap, courseChangeBonus: row.tenueDuCap === 'derive-majeure' ? seaNavigation.orientation.bonusDeDeriveMajeure : 0 };
}

/** Une zone de mer de la fiche de navigation. SWC 02 l.35-67 */
export type ZoneDeMer = FicheDeNavigation['zones'][number];

/** La zone de mer `id`. SWC 02 l.35-67 */
export const zoneDeMer = (id: string, cat: Catalogue): ZoneDeMer =>
  garanti(entreeDeLaCollection(navigationMaritime(cat).zones, id, cat), id, 'zone de mer');

/** La zone que passe une traversée de `milles` entre deux ports, un seul derrière elle, et ses bornes en milles depuis le
 *  départ. SWC 02 l.37-43 */
export function zoneDeLaTraversee(depart: string | undefined, arrivee: string | undefined, milles: number, cat: Catalogue): { id: string; de: number; a: number } | undefined {
  const derriere = (zone: ZoneDeMer, port: string | undefined) => zone.ports.some((p) => p === port);
  const zone = navigationMaritime(cat).zones.find((z) => derriere(z, depart) !== derriere(z, arrivee));
  if (!zone) return undefined;
  const largeur = Math.min(zone.largeur, milles);
  return derriere(zone, arrivee) ? { id: zone.id, de: milles - largeur, a: milles } : { id: zone.id, de: 0, a: largeur };
}

const reperesOuverts = memoParIdentite((zone: ZoneDeMer) => tableOuverte(zone.reperes));

/** Le Repère de la `zone` au DR `sl` d'un Test, un échec à 0 DR lu avec les échecs. SWC 02 l.63-67 */
export const repereDeLaZone = (zone: ZoneDeMer, { success, sl }: { success: boolean; sl: number }): ZoneDeMer['reperes'][number] =>
  findTableEntry(reperesOuverts(zone), sl === 0 && !success ? -1 : sl);

/** Le dé du tableau CHANGEMENT DE CAP, lu à l'appel. */
export const deDuChangementDeCap = (cat: Catalogue = catalogueDuProcessus()): DeDeTable =>
  deDeLaTableTiree(navigationMaritime(cat).orientation.changementDeCap);

/** Les rangées du tableau CHANGEMENT DE CAP. MDG 64 l.20-27 */
export const rangeesDuChangementDeCap = (cat: Catalogue) => tables(navigationMaritime(cat)).changementDeCap;

/** Le bord où dérive le navire au dé `roll`. MDG 64 l.18 */
export const coteDeLaDerive = (roll: number, cat: Catalogue): 'tribord' | 'babord' =>
  (roll <= navigationMaritime(cat).orientation.coteDeLaDerive.tribordMax ? 'tribord' : 'babord');

// ── Phares & clochers (MDG 64 l.29-47) ────────────────────────────────────────────────────────────────

/** Difficulté du Test de PERCEPTION pour voir la lumière d'un phare à `milles` (tableau VOIR LA
 *  LUMIÈRE, MDG 64 l.35-42) — `null` au-delà de 15 milles (hors tableau : invisible). `clocher` → toutes
 *  les distances divisées par 2 (MDG 64 l.47), arrondi APRÈS la division : une distance fractionnaire
 *  au-delà d'une borne tombe dans la bande suivante. PUR. */
export function lighthouseSpotDifficulty(milles: number, clocher: boolean, cat: Catalogue = catalogueDuProcessus()): Difficulty | null {
  const seaNavigation = navigationMaritime(cat);
  const d = Math.ceil(clocher ? milles * seaNavigation.phares.clocher.distanceDiviseur : milles);
  return d > 15 ? null : findTableEntry(tables(seaNavigation).voirLaLumiere, d).difficulty;
}

/** Bonus d'ORIENTATION une fois le repère perçu : phare → « premier chiffre » de Savoir (Océans)
 *  (MDG 64 l.31, via `savoirOceansBonus`) ; clocher → +2 DR forfaitaires (MDG 64 l.47). PUR. */
export function lighthouseOrientationDR(navigator: Combatant | undefined, clocher: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  return clocher ? navigationMaritime(cat).phares.clocher.orientationDR : navigator ? savoirOceansBonus(navigator, cat) : 0;
}

// ── Longs voyages : milles par jour (MDG 78 l.52-77) ──────────────────────────────────────────────

/** Milles parcourus en un JOUR de long voyage (MDG 78 l.56-69 : 18 milles/jour par point de M) ;
 *  « voguer de nuit » impossible → ÷2 (MDG 78 l.75) ; `progressionDR` = total du Test d'équipage de
 *  Progression, ±10 %/DR (MDG 78 l.77). Plancher 0. PUR. */
export function seaMilesPerDay(m: number, nightSailing: boolean, progressionDR = 0, cat: Catalogue = catalogueDuProcessus()): number {
  const { millesParJourParM, sansVoguerDeNuitDiviseur, progressionPctParDR } = navigationMaritime(cat).longsVoyages;
  // Produit entier, une seule division : 31,5 milles et non 31,499999999999996, que l'arrondi des appelants ferait tomber à 31.
  const centiemes = Math.max(0, m) * millesParJourParM * (100 + progressionPctParDR * progressionDR);
  return Math.max(0, centiemes / (100 * (nightSailing ? 1 : sansVoguerDeNuitDiviseur)));
}

/** `presents` paires de bras font-elles voguer de nuit un navire qu'en meuvent `minimum` : ses installations (`mer-voguer-de-nuit`), et de
 *  quoi relayer ce minimum (`bordeesDeNuit`), au plus sa Caractéristique Équipage `equipage`. MDG 54 l.21, l.41-43 ; MDG 78 l.75. PUR. */
export const relaieSesBordees = (minimum: number, presents: number, equipage: number | undefined, cat: Catalogue): boolean =>
  regle('mer-voguer-de-nuit', cat) && presents >= Math.min(minimum * navigationMaritime(cat).longsVoyages.bordeesDeNuit, equipage ?? minimum);

// ── Course-poursuite (MDG 65 l.3-68) ─────────────────────────────────────────────────────────────────

/** Voile du Test de Navigation d'un Poursuivant dont aucun profil du bord ne porte Voile (donnée maison). MDG 65 l.25 */
export function voileSansProfil(cat: Catalogue = catalogueDuProcessus()): number {
  return navigationMaritime(cat).poursuite.voileSansProfil;
}

/** Le M d'une manche des voiles que le vent du jour ne meut pas, d'un bord comme de l'autre (donnée maison). MDG 63 l.112-122 */
export function voilesSansVent(cat: Catalogue = catalogueDuProcessus()): number {
  return navigationMaritime(cat).poursuite.voilesSansVent;
}

/** Pénalité de Poursuite des bateaux lents (MDG 65 l.48 : M 3 → −1 DR ; M 2 → −2 ; M 1 → −3). PUR. */
export function pursuitLowMPenalty(m: number, cat: Catalogue = catalogueDuProcessus()): number {
  const penalites = navigationMaritime(cat).poursuite.lowMPenalty;
  return penalites.find((r) => r.m === m)?.dr ?? (m >= 4 ? 0 : penalites[penalites.length - 1].dr);
}

/** Les mètres d'un Round de Poursuite : la Progression du navire × `metresParPoint` de sa voie, puis ce que le DR y change ;
 *  négatif, il perd du terrain. PUR. MDG 61 l.11-24, MDG 65 l.27-46 */
export function pursuitDistanceGain(baseM: number, dr: number, metresParPoint: number, cat: Catalogue = catalogueDuProcessus()): number {
  const seaNavigation = navigationMaritime(cat);
  const metres = progressionMovement(baseM, dr) * metresParPoint;
  const base = Math.max(1, Math.floor(metres / seaNavigation.poursuite.distanceUnitM));
  return base + findTableEntry(tables(seaNavigation).drDeltas, dr).delta;
}

/** Un bord d'une Poursuite à une manche : le Mouvement de son navire, le DR net de son Test de Navigation, `rate` s'il est manqué (à 0 DR, la
 *  rangée « –0 à –3 ») ; `arrete`, il n'avance pas. MDG 65 l.27-46 */
export interface BordEnPoursuite { m: number; dr: number; rate: boolean; arrete?: boolean }

/** Ce qu'une manche, de `roundsParManche` Rounds, change à la Distance qui sépare la `cible` du `poursuivant` : ce que l'une avance, moins ce
 *  qu'avance l'autre. PUR. MDG 65 l.5, l.25-50 */
export function ecartDeLaManche(cible: BordEnPoursuite, poursuivant: BordEnPoursuite, metresParPoint: number, cat: Catalogue = catalogueDuProcessus()): number {
  const avance = ({ m, dr, rate, arrete }: BordEnPoursuite) => {
    const net = dr + pursuitLowMPenalty(m, cat);
    return arrete ? 0 : pursuitDistanceGain(m, rate ? Math.min(net, -1) : net, metresParPoint, cat);
  };
  return navigationMaritime(cat).poursuite.roundsParManche * (avance(cible) - avance(poursuivant));
}

/** La Difficulté du Test de Force qui lève l'Ancre d'un navire de Taille `taille`. PUR. MDG 56 l.21 */
export function difficulteDeLAncre(taille: ShipSize, cat: Catalogue = catalogueDuProcessus()): Difficulty {
  const rang = (t: ShipSize) => shipSizeSchema.options.indexOf(t);
  const { difficulties } = navigationMaritime(cat).poursuite.ancre;
  return garanti(difficulties.find(({ maxSize }) => maxSize === undefined || rang(taille) <= rang(maxSize)), taille, 'Difficulté de l’Ancre').difficulty;
}

/** La Distance où un navire sème son Poursuivant au large, sous `ciel`. PUR. MDG 65 l.11-19 */
export function echappementAuLarge(ciel: CielDeMer, cat: Catalogue = catalogueDuProcessus()): number {
  const rangees = navigationMaritime(cat).poursuite.escapeDistances.filter(({ auLarge }) => auLarge?.some((ecrit) => estSousLeCiel(ciel, ecrit)));
  if (!rangees.length) throw new Error(`sea-navigation.json › poursuite.escapeDistances : aucune rangée au large sous « ${libelleDuCiel(ciel, cat)} ».`);
  return Math.max(...rangees.map(({ distance }) => distance));
}
