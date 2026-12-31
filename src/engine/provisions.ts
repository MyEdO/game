/**
 * Faim et Soif : Tests de privation, pénalités et dégâts, lus sur la règle `faim-et-soif` (`penaliteDEchec`,
 * `chuteSansCritique`, rangée `test-suivant`) et sur le Talent porteur de `subsisterAvecPeu`. `isDeprived` est lu par
 * `rest.ts`. LDB 18 l.334-340 ; LDB 10 l.137 ; CRB 037 l.61-67
 *
 * La nourriture vient du garde-manger (`GardeManger`) choisi par l'appelant : les objets `isRations` du sac
 * (`rationsDuSac`, LDB 66 l.20), ou la cale du navire à bord en mer (`caleDuGroupe`). L'accès à l'eau aussi (`hasWater`) :
 * à sec en mer (`vessel.waterLitres`, MDG 71-77) ou sous la règle optionnelle `penurie-d-eau`.
 * Manger à nouveau remet les compteurs et les malus de faim à zéro (valeur maison, le canon est muet).
 *
 * Le collecteur `passiveMods` lit les pénalités dans `passifsDePrivation`.
 */
import { Combatant, estLigneDeDR, ItemInstance, UpkeepDeferTest, type TestIds } from './types';
import type { DiceSpec } from './dice';
import { bonus, effectiveChar } from './characteristics';
import { bonusContreLesDegats } from './mitigation';
import { hasActiveFlag } from './activeFlags';
import { effetsAgissants } from './suspension';
import { itemCapability } from './capabilities';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { isOutOfAction } from './poseDesEtats';
import { reconcilierLesBlessures, removeActiveEffects, effetActif, syncDerivedConditions, perteSansCritique } from './conditions';
import { suspendSource } from './suspension';
import { qualitesQuiServent } from './pieceDArmure';
import { valeurSansTirage } from './formule';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { perdreLaBase } from './perteDeBase';
import { fateSaveOrDie } from './fortune';
import { chuteSansCritique, deDePrivation, degatsDePrivation, penaliteDEchec } from './passifsDePrivation';
import { dayIndex, MINUTES_PER_DAY } from './clock';
import { ligneDeRegle } from './reglesChiffrees';
import { momentDeLaRecuperation } from './regimeDesBlessures';
import type { Id } from '../data/schemas/grammaire/ref';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { PorteurDeMaladies } from './disease';
import { t } from '../i18n';
import type { EntreeDuJournal, SourceDuFait } from './journal';
import { passiveMods, porteLOp } from './trauma';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { deLaNatureVisee, isRation, retirerLesUnites, unitesDeLObjet, unitesDuTrapping } from './items/inventaire';
import { itemFromGive } from './items/don';
import { recevoirLesObjets } from './items/reception';
import type { FabriqueDId } from './fabriqueDId';
import { entreeDeFait, faitDeMartyr, faitDePrivation, type Applique } from './faits';

export { hungerCharPenalties, thirstCharPenalties } from './passifsDePrivation';

/** Ids du Test que le RAW nomme pour la Faim comme pour la Soif : `LDB 18 l.336/338/340`. Les DIRE
 *  au lieu de ne transmettre qu'un nombre laisse le monteur de ligne décomposer `resVal` en Niveau
 *  de Compétence nu + composantes nommées (un héros Empoisonné lit « −10 Empoisonné » sur l'étape). */
const RESISTANCE_TEST = Object.freeze({ skill: { id: 'resistance' }, characteristic: 'endurance' } as const satisfies TestIds); // #2097

/** État de faim d'un personnage (absent = nourri normalement). */
export interface HungerState {
  /** Jours consécutifs sans manger. */
  days: number;
  /** Tests de faim déjà tentés (le suivant est à −10 × tests, LDB 18 l.336). */
  tests: number;
  /** Échecs cumulés : 1ᵉʳ → −10 F/E ; 2ᵉ et suivants → −10 autres caracs + 1d10 dégâts (LDB 18 l.340). */
  failures: number;
  /** Journée DÉJÀ couverte : `true` par un repas (`feedFromMeal`) ; sinon par le vivre dit (`RepasDuJour`), la seconde
   *  moitié de la demi-ration de Brouet (LDB 10 l.137), ou par des en-cas, qui n'en disent aucun (TAV 16 l.89). */
  coveredDay?: true | { repas: RepasDuJour };
  /** Journées de suite couvertes par des en-cas. TAV 16 l.89 */
  enCas?: number;
  /** Les portions mangées du jour (`mangerUnePortion`). ADE II 12 l.106 */
  portions?: ('repas' | 'enCas')[];
}

/** État de soif d'un personnage (absent = désaltéré). Miroir de `HungerState` (LDB 18 l.338). */
export interface ThirstState {
  /** Jours consécutifs sans eau. */
  days: number;
  /** Tests de soif déjà tentés (le suivant est à −10 × tests, LDB 18 l.336). */
  tests: number;
  /** Échecs cumulés : 1ᵉʳ → −10 Int/FM/Soc ; 2ᵉ et suivants → −10 autres + 1d10 dégâts (LDB 18 l.338). */
  failures: number;
  /** Après la chute à 0, BE jours pour boire. CRB 037 l.65 */
  joursAvantMort?: number;
}

/** Les facteurs de consommation des Traits de `c` se multiplient. ADE II 12 l.106 */
export function traitConsumptionFactor(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return [...new Set((c.traits ?? []).map((t) => t.id))].reduce((f, id) => f * (entreeDe('traits', id, cat)?.capabilities?.consumptionFactor ?? 1), 1);
}

/** Le facteur de consommation de chaque Qualité des objets de `c` qui en porte un, chacune comptée une fois.
 *  ADE II 21 l.164 */
const facteursDesQualites = (c: Combatant, cat: Catalogue): Map<string, number> =>
  new Map((c.items ?? []).flatMap((it) => qualitesQuiServent(c, it, cat).flatMap(({ id, caps }) => (caps?.consumptionFactor ? [[id, caps.consumptionFactor] as const] : []))));

/** Les parts d'un jour de `c`, en rations : `due`, tous les facteurs de consommation multipliés ; `normale`, ceux de ses
 *  Traits seuls, qui le nourrit. ADE II 21 l.164 ; ADE II 12 l.106 */
function partsDuJour(c: Combatant, facteurs: ReadonlyMap<string, number>, cat: Catalogue): { due: number; normale: number } {
  const normale = traitConsumptionFactor(c, cat);
  return { due: [...facteurs.values()].reduce((n, f) => n * f, normale), normale };
}

/** L'effet qui suspend jusqu'au repas du lendemain ce qu'inflige la Qualité `id`. ADE II 21 l.164 */
const effetDePartEntiere = (id: string): string => `part-entiere:${id}`;

/** Les Qualités `facteurs` de `c` après son repas du jour `jour` : mangée entière, la part due suspend ce qu'elles
 *  infligent ; sinon la suspension tombe. ADE II 21 l.164 */
function solderLaPartDue(c: Combatant, facteurs: ReadonlyMap<string, number>, entiere: boolean, jour: number, log: Applique, cat: Catalogue): void {
  const dues = new Set(entiere ? [...facteurs.keys()].map(effetDePartEntiere) : []);
  const levees = removeActiveEffects(c, (e) => !!e.effectId?.startsWith(effetDePartEntiere('')) && !dues.has(e.effectId), log, cat);
  if (entiere) for (const id of facteurs.keys()) {
    suspendSource(c, { category: 'qualities', id }, { scale: 'clock', until: (jour + 2) * MINUTES_PER_DAY }, t('prov.partEntiere'), effetDePartEntiere(id));
  }
  if (facteurs.size || levees.length) log.push(...syncDerivedConditions(c, cat));
}

/** Nombre de rations portées par un héros, chaque unité de ses paquets. */
export function rationCount(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return (c.items ?? []).filter((i) => isRation(i, cat)).reduce((n, i) => n + unitesDeLObjet(i), 0);
}

/** Donne `n` rations glanées (`ItemInstance.sauvage`), une par une, au membre de `membres` qui en porte le moins (le premier à égalité), sans plafond
 *  par membre ; rend le fait de possession de chaque receveur, avec ses unités de rations, dans l'ordre du premier don,
 *  sous `source`, ce qui les donne. Mute les sacs. LDB 09 l.552, l.556-558 */
export function donnerLesRations(membres: readonly Combatant[], n: number, idNeuf: FabriqueDId, cat: Catalogue, source: SourceDuFait): Applique {
  const recues = new Map<Combatant, ItemInstance[]>();
  const portees = (m: Combatant): number => rationCount(m, cat) + (recues.get(m) ?? []).reduce((u, r) => u + unitesDeLObjet(r), 0);
  for (let i = 0; i < n && membres.length; i++) {
    const h = membres.reduce((moins, m) => (portees(m) < portees(moins) ? m : moins));
    const ration = itemFromGive({ trappingId: 'ration' }, idNeuf, undefined, undefined, contexteDeNaissanceDObjet(h, cat), cat);
    ration.sauvage = true;
    recues.set(h, [...(recues.get(h) ?? []), ration]);
  }
  const a: Applique = [];
  for (const [h, rations] of recues) recevoirLesObjets(h, rations, a, source, cat);
  return a;
}

/** Sans provisions depuis ≥ 1 jour → pas de récupération naturelle (PB/Exténué), LDB 18 l.336. */
export function isStarving(c: Combatant): boolean {
  return (c.hunger?.days ?? 0) >= 1;
}

/** Sans eau depuis ≥ 1 jour (LDB 18 l.338). Comme la faim, bloque la récupération naturelle. */
export function isThirsty(c: Combatant): boolean {
  return (c.thirst?.days ?? 0) >= 1;
}

/** « Ni nourriture ni boisson … ne peuvent pas récupérer » (LDB 18 l.336) : affamé OU assoiffé bloque le repos. */
export function isDeprived(c: Combatant): boolean {
  return isStarving(c) || isThirsty(c);
}

/** Repas pris (auberge, hôte, portions du jour) : nourri pour la journée SANS ration, et les
 *  compteurs/malus de faim se dissipent (choix documenté : manger efface la faim). Mute `c`. */
export const feedFromMeal = (c: Combatant): Applique => rassasier(c, { coveredDay: true });

/** `c` est nourri pour la journée, que `couverte` dit : sa faim tombe. Mute `c`. */
function rassasier(c: Combatant, couverte: Pick<HungerState, 'coveredDay' | 'portions'>): Applique {
  const affame = (c.hunger?.days ?? 0) > 0 || (c.hunger?.failures ?? 0) > 0;
  c.hunger = { days: 0, tests: 0, failures: 0, ...couverte };
  return affame ? [entreeDeFait(c, faitDePrivation(c, 'faim', { valeur: -1 }))] : [];
}

/** `c` mange une portion, repas ou en-cas (`enCas`), jugée non sans objet (`opSansObjet`). La journée se couvre à la
 *  dernière des portions normales (`partsDuJour`) : par un repas si toutes en sont, sinon par des en-cas. Au repas, il
 *  mange encore jusqu'à la part due (`feedFromMeal`). Mute `c`. TAV 16 l.89 ; ADE II 12 l.106 ; ADE II 21 l.164 */
export function mangerUnePortion(c: Combatant, enCas: boolean, cat: Catalogue): Applique {
  if (c.dead) return [];
  const h: HungerState = c.hunger ?? { days: 0, tests: 0, failures: 0 };
  const portions: HungerState['portions'] = [...(h.portions ?? []), enCas ? 'enCas' : 'repas'];
  const { due, normale } = partsDuJour(c, facteursDesQualites(c, cat), cat);
  if (portions.filter((p) => p === 'repas').length >= normale) {
    return portions.length >= due ? feedFromMeal(c) : rassasier(c, { coveredDay: { repas: 'repas' }, portions });
  }
  c.hunger = { ...h, portions, ...(portions.length >= normale && !h.coveredDay ? { coveredDay: { repas: undefined }, enCas: (h.enCas ?? 0) + 1 } : {}) };
  return [];
}

/** `c` se nourrit-il du fourrage que son groupe cherche (`nourriParLeFourrage`) ? CRB 021 l.618-620 */
export const estNourriParLeFourrage = (c: Combatant, cat: Catalogue): boolean => passiveMods(c, cat).some((m) => m.op.op === 'nourriParLeFourrage');

/** Nourrit pour la journée (`feedFromMeal`) ceux de `membres` que le fourrage nourrit (`estNourriParLeFourrage`). */
export function nourrirParLeFourrage(membres: readonly Combatant[], cat: Catalogue): Applique {
  return membres.filter((h) => estNourriParLeFourrage(h, cat)).flatMap((h) => feedFromMeal(h));
}

/** Un jour dont les soins sont négligés : la bête n'est pas nourrie ce jour-là, sans Test de Faim. Mute `c`. AA 66 l.7 ;
 *  LDB 18 l.336 ; valeur maison `animal-neglige` (`stakes.json`) */
export function jourSansSoins(c: Combatant): void {
  c.hunger = { days: (c.hunger?.days ?? 0) + 1, tests: 0, failures: 0 };
}

/** L'op passive d'un Talent qui nourrit son porteur et les siens. */
export type OpDeSubsistance = Extract<OpPassive, { op: 'nourrirLesSiens' }>;

/** Ceux de `bouches` que nourrissent ce jour-là les porteurs valides (`isOutOfAction`) de `nourrirLesSiens` parmi `membres`, là où
 *  `permise` admet l'op, un de ses outils au sac du porteur (`unitesDuTrapping`) : l'id de chacun et le porteur qui le
 *  nourrit. Un porteur se nourrit, puis `autres` personnes par niveau de son Talent, celles qui ont le moins de vivres
 *  d'abord (`joursDeVivres`) ; qui a déjà mangé (`coveredDay`) ou ne connaît pas la faim ne prend aucune place.
 *  LDB 10 l.860, l.911 ; CRB 021 l.270, l.324 */
export function nourrisParLesSiens(membres: readonly Combatant[], bouches: readonly Combatant[], permise: (op: OpDeSubsistance) => boolean, cat: Catalogue): Map<string, Combatant> {
  const sources = membres.filter((c) => !isOutOfAction(c, cat)).flatMap((porteur) => {
    const ops = passiveMods(porteur, cat).flatMap(({ op }) => (op.op === 'nourrirLesSiens' && permise(op) && op.outils.some((id) => unitesDuTrapping([porteur], id)) ? [op] : []));
    return ops.length ? [{ porteur, autres: ops.reduce((n, op) => n + valeurSansTirage(op.autres, porteur, cat), 0) }] : [];
  });
  const nourris = new Map<string, Combatant>();
  if (!sources.length) return nourris;
  const affames = bouches.filter((c) => !c.dead && !hasActiveFlag(c, 'noHunger') && !c.hunger?.coveredDay);
  for (const { porteur } of sources) if (affames.includes(porteur)) nourris.set(porteur.id, porteur);
  const reste = affames.filter((c) => !nourris.has(c.id)).sort((a, b) => joursDeVivres(a, cat) - joursDeVivres(b, cat));
  for (const { porteur, autres } of sources) for (const c of reste.splice(0, autres)) nourris.set(c.id, porteur);
  return nourris;
}

/** Ce qu'un jour de nourriture fait à un personnage. */
export interface FoodUpkeepResult {
  /** A mangé aujourd'hui (ration consommée, ou jour « gratuit » de Brouet). */
  ate: boolean;
  /** Le garde-manger a fourni le repas (et non une journée déjà couverte). */
  rationConsumed: boolean;
  /** Journal (privation quittée). */
  log: EntreeDuJournal[];
  /** Ce que le repas a pris aux biens du héros (`GardeManger`). */
  vivres: Applique;
}

/** Un besoin quotidien qu'une privation touche. */
export type Besoin = 'faim' | 'soif';

/** L'état de privation que `c` porte pour `besoin`. */
const etatDe = (c: Combatant, besoin: Besoin): HungerState | ThirstState | undefined => (besoin === 'faim' ? c.hunger : c.thirst);

/** Soif à zéro. L'eau interrompt le délai en effaçant la privation. CRB 037 l.65 */
function mourirDeSoif(c: Combatant, log: Applique, cat: Catalogue): void {
  fateSaveOrDie(c, { genre: 'effet', source: { kind: 'regle', id: 'faim-et-soif' } }, null, false, log, cat);
}

/** Le dé que le prochain échec de `c` à ce `besoin` demande à la porte, `null` sans dé. LDB 18 l.338, l.340 ; CRB 037 l.65-67 */
export const deDuProchainEchec = (c: Combatant, besoin: Besoin): DiceSpec | null => deDePrivation((etatDe(c, besoin)?.failures ?? 0) + 1);

/** Un Test de `besoin` de `c` à son issue : `true` réussi, `false` raté, `impose` pour l'échec d'un jour que l'aventure
 *  impose. `de` est le dé que l'échec demande (`deDuProchainEchec`), déjà tombé. La pénalité et la chute sont celles de la
 *  Faim et Soif (`penaliteDEchec`, `chuteSansCritique`) ; hors d'elle, `perdre` retire les Blessures, que `martyr` reçoit à la place de `c` (`OpsCtx.martyrDe`). Rend `perdLEndurance` quand la faim fait tomber à zéro : la perte
 *  a son dé (`perdreLEndurance`). LDB 18 l.336-340 ; CRB 037 l.63-67 ; LDB 43 l.107 */
export function appliquerLeTestDePrivation(
  c: Combatant, besoin: Besoin, issue: boolean | 'impose', de: number | null, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
  martyr: ReturnType<NonNullable<OpsCtx['martyrDe']>> = null,
): { log: Applique; perdLEndurance?: true } {
  const log: Applique = [];
  if (c.dead) return { log };
  const be = bonus(effectiveChar(c, 'endurance', cat)), beContreLesDegats = bonusContreLesDegats(c, cat);
  const etat = c[besoin === 'faim' ? 'hunger' : 'thirst'] ??= { days: 0, tests: 0, failures: 0 };
  if (issue === 'impose') etat.days++;
  // Une journée écoulée est une épreuve de soif, même dans un lot différé.
  if (besoin === 'soif' && c.thirst?.joursAvantMort != null && --c.thirst.joursAvantMort <= 0) {
    mourirDeSoif(c, log, cat);
    if (c.dead || c.mortEnSuspens) return { log };
  }
  // Une récupération en fin de jour réserve le rang du Test dès sa mise en file, avant le jour suivant.
  if (momentDeLaRecuperation(cat) !== 'finDuJour' || issue === 'impose') etat.tests++;
  if (issue === true) {
    reconcilierLesBlessures(c, log, cat);
    return { log };
  }
  etat.failures++;
  const degats = deDePrivation(etat.failures) ? degatsDePrivation(martyr ? bonusContreLesDegats(martyr.pretre, cat) + martyr.ajoutAuBE : beContreLesDegats, garanti(de, besoin, 'dé de la privation')) : 0;
  const consequences: Applique = [];
  reconcilierLesBlessures(c, consequences, cat);
  const fait = faitDePrivation(c, besoin, degats ? { valeur: 1, aggrave: true } : { valeur: 1 });
  if (penaliteDEchec('faim-et-soif', cat) === 'desavantage') fait.desavantage = true;
  const sansCritique = chuteSansCritique('faim-et-soif', cat);
  if (martyr && degats) consequences.push(entreeDeFait(c, faitDeMartyr(c, martyr.pretre)));
  const perte = degats ? (sansCritique ? perteSansCritique(cat) : perdre)(martyr?.pretre ?? c, { blessures: degats, lieu: 'corps', auteur: null, mitigation: { pa: 'ignores', be: 'deduit' } }, consequences) : 0;
  const aZero = sansCritique && !martyr && perte > 0 && !c.wounds.current && !c.dead;
  if (aZero && besoin === 'soif' && c.thirst && c.thirst.joursAvantMort == null) {
    fait.joursAvantMort = c.thirst.joursAvantMort = be;
    if (!be) mourirDeSoif(c, consequences, cat);
  }
  log.push(entreeDeFait(c, fait), ...consequences);
  return { log, ...(aZero && besoin === 'faim' ? { perdLEndurance: true as const } : {}) };
}

/** Le dé de l'Endurance que perd un affamé tombé à zéro. CRB 037 l.67 */
export const DE_DE_L_ENDURANCE_PERDUE: DiceSpec = { n: 1, sides: 10 };

/** L'affamé `c` tombé à zéro perd de l'Endurance, au dé `de` déjà tombé. Mute `c`. CRB 037 l.67 */
export function perdreLEndurance(c: Combatant, de: number, cat: Catalogue): Applique {
  const consequences: Applique = [];
  const endurancePerdue = perdreLaBase(c, 'endurance', de, consequences, cat);
  return [entreeDeFait(c, { ...faitDePrivation(c, 'faim', { valeur: 1, aggrave: true }), desavantage: true, endurancePerdue }), ...consequences];
}

/** Le malus du Test de privation suivant d'`etat`, compté ; le malus au DR entre dans la cible avant le verdict du Test.
 *  LDB 18 l.336 ; CRB 037 l.63 */
function malusDePrivation(etat: HungerState | ThirstState, cat: Catalogue) {
  const rang = etat.tests;
  if (momentDeLaRecuperation(cat) === 'finDuJour') etat.tests++;
  const suivant = garanti(ligneDeRegle('faim-et-soif', 'test-suivant', { ajuste: (m) => m * rang }, cat), 'faim-et-soif', 'rangée test-suivant');
  return { suivant, value: 'value' in suivant ? suivant.value || 0 : 0, dr: estLigneDeDR(suivant) ? suivant.dr || 0 : 0 };
}

/** Le Test de privation au malus `m`, tel que le remet l'entretien. LDB 18 l.336 ; CRB 037 l.63 */
const testDePrivation = (besoin: Besoin, base: number, { suivant, value, dr }: ReturnType<typeof malusDePrivation>): Parameters<UpkeepDeferTest>[0] => ({
  kind: besoin, label: t(besoin === 'faim' ? 'prov.faim' : 'prov.soif'), base, test: { ...RESISTANCE_TEST, contexte: besoin }, difficulty: 'intermediaire',
  ...('value' in suivant ? { mods: [{ ...suivant, value }] } : { modsDR: estLigneDeDR(suivant) && dr ? [suivant] : [] }),
});

/** Le Test de Faim de `c` hors de ses jours sans manger. Mute `c`. LDB 18 l.336 ; Lustria 83 l.119 */
export const testDeFaimHorsDesJours = (c: Combatant, base: number, cat: Catalogue): Parameters<UpkeepDeferTest>[0] =>
  testDePrivation('faim', base, malusDePrivation(c.hunger ??= { days: 0, tests: 0, failures: 0 }, cat));

/** Source des vivres d'un repas : prend `besoin` rations, dit dans `a` ce qu'elle prend aux biens d'un héros, et rend le
 *  vivre qui a nourri (`RepasDuJour`), ou `null` sans rien prendre s'il n'y en a pas assez. */
export type GardeManger = (besoin: number, a: Applique) => RepasDuJour | null;

/** Les vivres assurés pour l'aventure (`vivresAssures`) ou pris ce jour-là par un des siens (`nourrisParLesSiens`) : un
 *  repas, sans rien prendre. Lustria 88 l.68 ; LDB 10 l.860, l.911 */
export const vivresDuGroupe: GardeManger = () => 'repas';

/** La ration `it` se mange-t-elle crue (`deLaNatureVisee`) ? DSLF 119 l.9 */
export const estRationCrue = (it: ItemInstance, cat: Catalogue): boolean =>
  isRation(it, cat) && deLaNatureVisee(it, 'cru', cat);

/** Le sac du héros : ses objets `isRation` (`uids` : ceux-là seuls), unité par unité, dans l'ordre de l'inventaire ; sous `auCru`, les
 *  crues (`estRationCrue`) après les autres, et `auCru` appelé quand le repas en prend. LDB 66 l.20 ; DSLF 117 l.13 */
export function rationsDuSac(c: Combatant, cat: Catalogue = catalogueDuProcessus(), uids?: readonly string[], auCru?: () => void): GardeManger {
  return (besoin, a) => {
    let reste = besoin;
    const rations = (c.items ?? []).filter((i) => isRation(i, cat) && (!uids || uids.includes(i.uid)));
    const prises = (auCru ? rations.sort((a, b) => Number(estRationCrue(a, cat)) - Number(estRationCrue(b, cat))) : rations).flatMap((it) => {
      const n = Math.min(reste, unitesDeLObjet(it));
      reste -= n;
      return n ? [{ it, n }] : [];
    });
    if (reste) return null;
    if (auCru && prises.some(({ it }) => estRationCrue(it, cat))) auCru();
    const vivres = new Set(prises.map(({ it }) => it.trappingId));
    const [seul] = vivres;
    retirerLesUnites(c, Object.fromEntries(prises.map(({ it, n }) => [it.uid, n])), a, { entite: { kind: 'regle', id: 'faim-et-soif' } }, cat);
    return vivres.size === 1 && seul !== undefined ? seul as Id<'trapping'> : undefined;
  };
}

/** Le fourrage qui nourrit `c` pour l'Étape : ses rations `uids`, puis un repas chaque jour, sans rien prendre. Lustria 83 l.76 */
export function fourrageDeLEtape(c: Combatant, uids: readonly string[], cat: Catalogue): GardeManger {
  const sac = rationsDuSac(c, cat, uids);
  return (besoin, a) => {
    const repas = sac(besoin, a);
    return repas === null ? 'repas' : repas;
  };
}

/** Les vivres sont-ils assurés à tous ceux de `membres` par l'un d'eux, vivant (`vivresAssures`) ? Lustria 88 l.68 */
export const vivresAssuresParmi = (membres: readonly Combatant[]): boolean => etapesAssurees(membres) > 0;

/** Les vivres assurés que portent les vivants de `membres`. */
const vivresAssuresDe = (membres: readonly Combatant[]) => membres.filter((h) => !h.dead).flatMap((h) => effetsAgissants(h).flatMap((e) => e.vivresAssures ?? []));

/** Les Étapes d'expédition que les vivres assurés de `membres` couvrent encore, chacun les siennes ; `Infinity` : toutes ;
 *  0 : sans vivres assurés. Lustria 88 l.68 */
export const etapesAssurees = (membres: readonly Combatant[]): number => vivresAssuresDe(membres).reduce((n, v) => n + (v.etapes ?? Infinity), 0);

/** Une Étape d'expédition passée, les vivres assurés de `membres` en couvrent une de moins, au premier qui en porte ; à la
 *  dernière, leur effet finit, ce que dit `recueil`. Lustria 88 l.68 */
export function entamerLesVivresAssures(membres: readonly Combatant[], recueil: Applique, cat: Catalogue): void {
  if (!Number.isFinite(etapesAssurees(membres))) return;
  for (const h of membres) {
    const entame = h.dead ? undefined : effetsAgissants(h).find((e) => e.vivresAssures);
    if (!entame) continue;
    const reste = entame.vivresAssures!.etapes! - 1;
    if (reste > 0) h.activeEffects = h.activeEffects!.map((e) => (e === entame ? { ...e, vivresAssures: { etapes: reste } } : e));
    else removeActiveEffects(h, (e) => e === entame, recueil, cat);
    return;
  }
}

/** L'eau est-elle assurée à tous ceux de `membres` par l'un d'eux, vivant (`eauAssuree`) ? LSS 36 l.15 */
export const eauAssureeParmi = (membres: readonly Combatant[]): boolean => membres.some((h) => !h.dead && hasActiveFlag(h, 'eauAssuree'));

/** Les jours que le sac de `c` nourrit (`dailyFoodUpkeep`), sa journée déjà couverte comprise ; `Infinity` : il ne connaît
 *  pas la faim. LDB 10 l.137 ; LDB 48 l.758 ; ADE II 12 l.106 */
export function joursDeVivres(c: Combatant, cat: Catalogue): number {
  if (porteLOp(c, 'noHunger', cat)) return Infinity;
  const { due, normale } = partsDuJour(c, facteursDesQualites(c, cat), cat);
  const rations = rationCount(c, cat);
  return (Math.floor(rations / due) + Math.floor((rations % due) / normale)) * (subsisteAvecPeu(c, cat) ? 2 : 1) + (c.hunger?.coveredDay ? 1 : 0);
}

/** Les rations dont le sac de `c` nourrit `jours` jours, l'inverse de `joursDeVivres` ; 0 : il ne connaît pas la faim.
 *  LDB 10 l.137 ; LDB 48 l.758 ; ADE II 12 l.106 */
export function rationsPour(c: Combatant, jours: number, cat: Catalogue): number {
  if (hasActiveFlag(c, 'noHunger')) return 0;
  const repas = Math.ceil(Math.max(0, jours - (c.hunger?.coveredDay ? 1 : 0)) / (subsisteAvecPeu(c, cat) ? 2 : 1));
  return Math.ceil(repas * traitConsumptionFactor(c, cat));
}

/** Ceux qui mangent sans ration (`nourrisAuSite`), par leur id. */
type Nourris = Pick<ReadonlySet<string>, 'has'>;
const PERSONNE: Nourris = new Set();

/** Les rations qui manquent à chacun des vivants de `membres` pour `jours` jours, ce que les autres sacs ont de trop servi
 *  d'abord à leur table, ceux des `nourris` compris. LDB 18 l.336 ; MyEdO/game#7827 */
export function manquesDeVivres(membres: readonly Combatant[], jours: number, cat: Catalogue, nourris: Nourris = PERSONNE): Map<Combatant, number> {
  const comptes = membres.filter((h) => !h.dead).map((h) => ({ h, manque: (nourris.has(h.id) ? 0 : rationsPour(h, jours, cat)) - rationCount(h) }));
  let enTrop = comptes.reduce((n, { manque }) => n + Math.max(0, -manque), 0);
  return new Map(comptes.flatMap(({ h, manque }) => {
    if (manque <= 0) return [];
    const partage = Math.min(enTrop, manque);
    enTrop -= partage;
    return manque > partage ? [[h, manque - partage] as const] : [];
  }));
}

/** Les jours que les vivants de `membres` tiennent à leur table (`manquesDeVivres`), les `nourris` sans y manger ; `Infinity` : nul n'a faim. LDB 18 l.336 */
export function joursALaTable(membres: readonly Combatant[], cat: Catalogue, nourris: Nourris = PERSONNE): number {
  if (!membres.some((h) => !h.dead && !nourris.has(h.id) && rationsPour(h, 3, cat) > 0)) return Infinity;
  let jours = 0;
  while (!manquesDeVivres(membres, jours + 1, cat, nourris).size) jours++;
  return jours;
}

/** Ceux de `membres` que ni leur sac ni la table ne nourrissent `jours` jours (`manquesDeVivres`). LDB 18 l.336 */
export const aCourtDeVivres = (membres: readonly Combatant[], jours: number, cat: Catalogue): Combatant[] => [...manquesDeVivres(membres, jours, cat).keys()];

/** LDB 10 l.137 */
const subsisteAvecPeu = (c: Combatant, cat: Catalogue): boolean => passiveMods(c, cat).some((m) => m.op.op === 'subsisterAvecPeu');

/** `joursEntreLesTests` : les jours sans manger entre deux Tests de Faim ; `jour` : celui du repas. La part due qui manque
 *  retombe à la part normale. LDB 10 l.137 ; LDB 18 l.336, l.340 ; LDB 48 l.758 ; ADE II 12 l.106 ; ADE II 21 l.164 ;
 *  Lustria 83 l.119 */
export function dailyFoodUpkeep(
  c: Combatant,
  gardeManger: GardeManger,
  resVal: number,
  defer: UpkeepDeferTest,
  cat: Catalogue = catalogueDuProcessus(),
  joursEntreLesTests: number = subsisteAvecPeu(c, cat) ? 3 : 2,
  jour: number = 0,
): FoodUpkeepResult {
  const res: FoodUpkeepResult = { ate: false, rationConsumed: false, log: [], vivres: [] };
  if (c.dead) return res;
  const facteurs = facteursDesQualites(c, cat);
  // LDB 48 l.758
  if (porteLOp(c, 'noHunger', cat)) {
    res.ate = true;
    c.hunger = undefined;
    noterLeRepas(c, undefined, cat);
    solderLaPartDue(c, facteurs, true, jour, res.log, cat);
    return res;
  }
  const avecPeu = subsisteAvecPeu(c, cat);
  const h: HungerState = c.hunger ?? { days: 0, tests: 0, failures: 0 };

  // LDB 10 l.137 ; ADE II 12 l.106
  let repas: RepasDuJour;
  let entiere: boolean;
  if (h.coveredDay) {
    res.ate = true;
    repas = h.coveredDay === true ? 'repas' : h.coveredDay.repas;
    if (h.coveredDay === true) entiere = true;
    else if (h.portions && facteurs.size) {
      entiere = gardeManger(partsDuJour(c, facteurs, cat).due - h.portions.length, res.vivres) !== null;
      res.rationConsumed = entiere;
    } else entiere = [...facteurs.keys()].some((id) => effetActif(c, effetDePartEntiere(id)));
  } else {
    const { due, normale } = partsDuJour(c, facteurs, cat);
    const dejaPris = h.portions?.filter((p) => p === 'repas').length ?? 0;
    let pris = gardeManger(due - dejaPris, res.vivres);
    entiere = pris !== null;
    if (pris === null && due > normale) pris = gardeManger(normale - dejaPris, res.vivres);
    if (pris !== null) {
      repas = pris;
      res.ate = true;
      res.rationConsumed = true;
    }
  }
  noterLeRepas(c, repas, cat);
  solderLaPartDue(c, facteurs, entiere, jour, res.log, cat);

  // TAV 16 l.89
  if (h.coveredDay && h.enCas) {
    c.hunger = { days: h.days, tests: h.tests, failures: h.failures, enCas: h.enCas };
    return res;
  }

  if (res.ate) {
    if (h.days > 0 || h.failures > 0) res.log.push(entreeDeFait(c, faitDePrivation(c, 'faim', { valeur: -1 })));
    // Brouet : demi-ration → le jour suivant est couvert (LDB 10 l.137). Sinon, plus d'état de faim.
    c.hunger = avecPeu && res.rationConsumed ? { days: 0, tests: 0, failures: 0, coveredDay: { repas } } : undefined;
    return res;
  }

  // LDB 18 l.340 ; LDB 10 l.137 ; Lustria 83 l.119
  h.coveredDay = undefined;
  h.portions = undefined;
  h.days += 1;
  c.hunger = h;
  if (h.days % joursEntreLesTests === 0) defer(testDePrivation('faim', resVal, malusDePrivation(h, cat)));
  return res;
}

/** Ce qu'un jour d'eau fait à un personnage. */
export interface WaterUpkeepResult {
  /** A bu aujourd'hui (accès à l'eau). */
  drank: boolean;
  log: EntreeDuJournal[];
}

/** LDB 18 l.338 et CRB 037 l.65. Le premier jour sans eau impose déjà un Test. */
export function dailyWaterUpkeep(
  c: Combatant, hasWater: boolean, resVal: number, defer: UpkeepDeferTest, cat: Catalogue = catalogueDuProcessus(),
): WaterUpkeepResult {
  const res: WaterUpkeepResult = { drank: false, log: [] };
  if (c.dead) return res;
  if (hasWater || porteLOp(c, 'noHunger', cat)) {
    res.drank = true;
    if (c.thirst && (c.thirst.days > 0 || c.thirst.failures > 0)) res.log.push(entreeDeFait(c, faitDePrivation(c, 'soif', { valeur: -1 })));
    c.thirst = undefined;
    return res;
  }
  const s: ThirstState = c.thirst ?? { days: 0, tests: 0, failures: 0 };
  s.days += 1; // chaque JOUR sans eau nécessite un Test (LDB 18 l.338)
  c.thirst = s;
  defer(testDePrivation('soif', resVal, malusDePrivation(s, cat)));
  return res;
}

/** Contenance d'un tonneau d'eau douce, en litres. MDG 76 l.9 */
export const LITRES_PAR_TONNEAU = 145;

/** Les tonneaux d'eau du bord, pleins et vides. MDG 76 l.9 ; MDG 11 l.39 */
export const tonneauxDuBord = ({ waterLitres = 0, tonneauxDEau = 0 }: { waterLitres?: number; tonneauxDEau?: number }): number =>
  Math.max(tonneauxDEau, Math.ceil(waterLitres / LITRES_PAR_TONNEAU));

/** Le tonneau contaminé d'un bord : la maladie qu'il transmet et les litres qu'il lui reste. MDG 75 l.8 */
export interface TonneauContamine { maladie: string; litres: number }

/** L'eau du bord, le tonneau contaminé compris. */
interface EauDuBord { waterLitres: number; tonneauxDEau?: number; tonneauContamine?: TonneauContamine }

/** L'eau du bord une fois `litres` bus : les tonneaux vidés restent, et le contaminé, bu le premier, ne contamine plus une
 *  fois vide (valeur maison, MyEdO/game#4172). MDG 75 l.8 ; MDG 76 l.9 */
export const boireLEauDuBord = (bord: EauDuBord, litres: number): Required<Pick<EauDuBord, 'waterLitres' | 'tonneauxDEau'>> & Pick<EauDuBord, 'tonneauContamine'> => {
  const { tonneauContamine: tonneau } = bord;
  const reste = (tonneau?.litres ?? 0) - litres;
  return { waterLitres: Math.max(0, bord.waterLitres - litres), tonneauxDEau: tonneauxDuBord(bord), tonneauContamine: tonneau && reste > 0 ? { ...tonneau, litres: reste } : undefined };
};

/** Le tonneau en perce de `litres` d'eau à bord, que contamine `maladie` ; aucun à sec. MDG 75 l.8 ; MDG 76 l.9 */
export const contaminerLeTonneau = (litres: number, maladie: TonneauContamine['maladie']): TonneauContamine | undefined =>
  (litres > 0 ? { maladie, litres: litres % LITRES_PAR_TONNEAU || LITRES_PAR_TONNEAU } : undefined);

/** Un lot de la cale : `rations` jours-homme d'un vivre (`sea-navigation.json` `longsVoyages.vivresDeCale`)
 *  embarqués à la minute `entre` (`gameTime`). MDG 76 l.5, l.11-18, l.29 */
export interface LotDeVivres { vivre: Id<'trapping'>; entre: number; rations: number }

/** Quantités demandées à l'avitaillement : jours-homme par vivre, unités par matériel, munition ou pièce d'artillerie.
 *  MDG 76 l.14-18 ; EER 014 l.79 ; MDG 57 l.45-59 */
export type QuantitesDeVivres = Partial<Record<Id<'trapping'> | Id<'engin'>, number>>;

/** Quantités de carburant demandées, en Enc par marchandise (commande d'avitaillement). EER 014 l.43 */
export type QuantitesDeCarburant = Partial<Record<Id<'cargo'>, number>>;

/** Total des rations (jours-homme) de la cale, tous vivres et lots confondus. */
export function rationsDeCale(lots: readonly LotDeVivres[] | undefined): number {
  return (lots ?? []).reduce((s, l) => s + l.rations, 0);
}

/** Rations (jours-homme) de la cale d'un seul vivre, tous lots confondus. */
export function rationsDuVivre(lots: readonly LotDeVivres[] | undefined, vivre: Id<'trapping'>): number {
  return rationsDeCale((lots ?? []).filter((l) => l.vivre === vivre));
}

/** MDG 76 l.5, l.29 */
export function vivrePerissable(vivre: Id<'trapping'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !itemCapability(garanti(entreeDe('trappings', vivre, cat), vivre, 'vivre de la cale'), 'isRations');
}

/** MDG 76 l.5 ; LDB 47 l.93-97 */
export function lotPerime(lot: LotDeVivres, now: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return vivrePerissable(lot.vivre, cat) && dayIndex(now) - dayIndex(lot.entre) >= regle('mer-vivres-frais-peremption-jours', cat);
}

/** Les lots de `lots` restés `minutes` près d'une aura qui multiplie leur garde par `facteur` (op `facteurDeTemps`) : les
 *  périssables en vieillissent d'autant. VDM 37 l.27 */
export const lotsHates = (lots: readonly LotDeVivres[], minutes: number, facteur: number, now: number, cat: Catalogue): LotDeVivres[] =>
  lots.map((l) => (vivrePerissable(l.vivre, cat) ? { ...l, entre: Math.round(l.entre - Math.max(0, Math.min(minutes, now - l.entre)) * (1 / facteur - 1)) } : l));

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

/** Ce que des bouches ont mangé de la cale (`mangerLaCale`) : lots restants, jours-homme manquants, le dernier jour
 *  passé sans une ration (`aJeun`), et le repas de chaque jour, dans l'ordre (`RepasDuJour` : le vivre qui a nourri seul toutes les bouches, absent si mêlé ou à court). */
export interface RepasDeLaCale { lots: LotDeVivres[]; manque: number; aJeun: boolean; repas: (Id<'trapping'> | undefined)[] }

/** Le repas qui fait le jour d'un porteur : le vivre qui l'a nourri en entier, `'repas'` pour un repas pris
 *  (auberge, hôte : `feedFromMeal`), absent s'il n'a pas mangé ou a mêlé plusieurs vivres. */
export type RepasDuJour = Id<'trapping'> | 'repas' | undefined;

/** MDG 75 l.29-31 */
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
    ...(repas !== undefined && repas !== 'repas' && entreeDe('trappings', repas, cat)?.lassitude
      ? { vivreSeul: { vivre: repas, jours: r?.vivreSeul?.vivre === repas ? r.vivreSeul.jours + 1 : 1 } } : {}),
  };
}

/** La lassitude du vivre dont `c` se nourrit seul, le jour où elle le menace ; `undefined` les autres jours. SYL 16 l.72 */
export function lassitudeDuJour(c: Pick<Combatant, 'regimeDeBord'>, cat: Catalogue): TrappingData['lassitude'] {
  const seul = c.regimeDeBord?.vivreSeul;
  const lassitude = seul && entreeDe('trappings', seul.vivre, cat)?.lassitude;
  return lassitude && seul.jours === lassitude.apresJours + 1 ? lassitude : undefined;
}

/** MDG 74 l.36, l.41, l.49, MDG 76 l.5, l.29 */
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
  let aJeun = false;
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
    aJeun = reste > 0 && reste === bouches;
    repas.push(reste === 0 && manges.size === 1 ? [...manges][0] : undefined);
  }
  return { lots: cale.filter((l) => l.rations > 0), manque, aJeun, repas };
}

/** MDG 76 l.5, l.29 */
export function rationsDeLaCale(cale: { lots: LotDeVivres[] }, now: number, cat: Catalogue = catalogueDuProcessus()): GardeManger {
  return (besoin) => {
    const r = mangerLaCale(cale.lots, besoin, 1, now, cat);
    if (r.manque > 0) return null;
    cale.lots = r.lots;
    return r.repas[0];
  };
}
