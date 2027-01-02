/** LDB 59 l.15-34, l.50, l.60-76 */
import { DE_CENT, tirer, type DiceSpec, type LancerUnDe, type QuantiteTiree } from './dice';
import { AVAILABILITIES, type Availability, type TestedAvailability } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dispoPctAvailabilitySchema, type Settlement } from '../data/schemas/grammaire/valeurs/enums';
import { dataLabel } from '../data/schemas/dataLabel';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { garanti } from '../lib/garanti';
import type { Season } from './saisons';
import { memoParIdentite } from '../lib/memoParIdentite';

/** `deRoute` : l'article est une fourniture qu'un voyage consomme chaque jour, ration ou Bandage ; `faconne` : il se vend parfois
 *  défectueux (`estFaconne`). LDB 60 l.42 */
export interface CatalogItem { id: string; label: string; availability: Availability | null; deRoute?: boolean; faconne?: boolean }
interface JetDeDisponibilite { roll: number; target: number }
/** Une ligne d'étal : l'article, sa quantité en stock et le jet de Disponibilité qui l'y a mis. */
/** `defectueux` : l'article sain manquait, le vendeur en tient un qui porte un Défaut. LDB 60 l.42 */
export interface StockLine { id: string; label: string; qty: number; test?: JetDeDisponibilite; defectueux?: true }
/** Résultat négatif conservé avec l’article et sa Disponibilité effective au moment du jet. */
export interface EchecDeDisponibilite extends JetDeDisponibilite { id: string; availability: TestedAvailability }

interface TirageDuStock { stock: StockLine[]; echecs: EchecDeDisponibilite[] }

const pourcentagesParCatalogue = memoParIdentite((cat: Catalogue) => Object.fromEntries(
  cat['disponibilite.json'].dispoPct.map((e) => [e.availability, e.pct]),
) as Record<TestedAvailability, Record<Settlement, number>>);

/** LDB 59 l.25-30 */
export const dispoPct = (cat: Catalogue = catalogueDuProcessus()) => pourcentagesParCatalogue(cat);

/** La Disponibilité `av` d'un objet qui se récolte aux saisons `saisons`, à la saison `saison` : un cran plus rare hors
 *  saison, introuvable (`null`) pour une Exotique ; sans `saisons`, inchangée. MSRC 07 l.9 */
export function disponibiliteEnSaison(av: Availability, saisons: readonly Season[] | undefined, saison: Season): Availability | null {
  if (!saisons || saisons.includes(saison)) return av;
  return AVAILABILITIES[AVAILABILITIES.indexOf(av) + 1] ?? null;
}

/** LDB 59 l.25-34 ; MSRC 40 l.41-47 */
export function colonneDeLaTaille(taille: number, cat: Catalogue = catalogueDuProcessus()): Settlement {
  const { colonneParTaille } = cat['disponibilite.json'];
  return garanti(colonneParTaille[String(taille)], taille, 'Taille de lieu');
}

/** LDB 59 l.34 */
export function baseDuStock(settlement: Settlement, cat: Catalogue = catalogueDuProcessus()): QuantiteTiree {
  if (settlement === 'village') return 1;
  if (settlement === 'ville') return { dice: { n: 1, sides: 10 } };
  const valeur = regle('marche-cite-stock', cat);
  return typeof valeur === 'number' ? valeur : 99;
}

/** LDB 59 l.34 */
function classQty(av: Availability | null, base: number): number {
  if (av === 'commune') return base * 2;
  if (av === 'rare') return Math.ceil(base / 2);
  return base;
}

/** Résout la quantité de l’article à partir de la base déjà déterminée et de sa Disponibilité effective. */
export function quantiteEnStock(av: Availability | null, base: number): number {
  return Math.max(1, classQty(av, base));
}

function tirerLaQuantiteEnStock(av: Availability | null, settlement: Settlement, lancer: LancerUnDe, cat: Catalogue): number {
  return quantiteEnStock(av, tirer(baseDuStock(settlement, cat), lancer));
}

/** La quantité `qty` tirée de l'article `it`, au moins celle du réglage `marche-route-stock` pour une fourniture de route.
 *  LDB 59 l.34 ; MyEdO/game#7616 */
const quantiteALEtal = (it: CatalogItem, qty: number, cat: Catalogue): number =>
  (it.deRoute ? Math.max(qty, regle('marche-route-stock', cat) as number) : qty);

/** LDB 59 l.15 ; LDB 62 l.28, l.31 ; LDB 68 l.11 */
export function isTradable(av: unknown): av is Availability {
  return typeof av === 'string' && (AVAILABILITIES as readonly string[]).includes(av);
}

/** La Disponibilité `av` se joue-t-elle sur un pourcentage ? */
export function estDisponibiliteTestee(av: unknown): av is TestedAvailability {
  return dispoPctAvailabilitySchema.safeParse(av).success;
}

/** Le refus de commerce de l'objet nommé `label` — le refus porte sa cause, jamais un silence. */
export function outOfTradeReason(label: string): RaisonDuRefus {
  return { motif: 'outOfTrade', objet: dataLabel(label) };
}

/** Ce que décide un dé du stock d'un article : sa présence au rayon, ou sa quantité. LDB 59 l.25-34 */
export type DeDuStock = 'disponibilite' | 'quantite';
/** Le dé `de` qui décide `quoi` de l'article `article` du stock. */
export type LancerDuStock = (de: DiceSpec, article: Pick<CatalogItem, 'id' | 'label'>, quoi: DeDuStock) => number;

/** Le stock d'un article de Disponibilité `av` dans le lieu `settlement`, ses dés tirés par `lancer`. */
export function rollAvailability(av: Availability, settlement: Settlement, lancer: (de: DiceSpec, quoi: DeDuStock) => number, pctBonus = 0, cat: Catalogue = catalogueDuProcessus()): { inStock: boolean; qty: number; test?: JetDeDisponibilite } {
  const enStock = () => tirerLaQuantiteEnStock(av, settlement, (de) => lancer(de, 'quantite'), cat);
  if (av === 'commune') return { inStock: true, qty: enStock() };
  if (av === 'exotique') return { inStock: false, qty: 0 };
  // LDB 59 l.50
  const target = Math.min(99, dispoPct(cat)[av][settlement] + Math.max(0, pctBonus));
  const roll = lancer(DE_CENT, 'disponibilite');
  if (roll > target) return { inStock: false, qty: 0, test: { roll, target } };
  return { inStock: true, qty: enStock(), test: { roll, target } };
}

/** LDB 59 l.50 */
export function availabilitySearchBonus(opts: { diligent?: boolean; coherentCareer?: boolean; gossipDay?: boolean }): number {
  const n = (opts.diligent ? 1 : 0) + (opts.coherentCareer ? 1 : 0) + (opts.gossipDay ? 1 : 0);
  return Math.min(2, n) * 10;
}

/** La Disponibilité `av` décalée de `crans` dans l'échelle, bornée à ses extrêmes ; négatif, plus courante. */
export const disponibiliteDecalee = (av: Availability, crans: number): Availability =>
  AVAILABILITIES[Math.max(0, Math.min(AVAILABILITIES.length - 1, AVAILABILITIES.indexOf(av) + crans))];

/** LDB 59 l.60 */
export function priceAfterHalvings(baseBrass: number, halvings: number): number {
  return Math.max(0, Math.floor(baseBrass / 2 ** Math.max(0, Math.floor(halvings))));
}

const ratiosParCatalogue = memoParIdentite((cat: Catalogue) => Object.fromEntries(
  cat['disponibilite.json'].barterRatios.map((row) => [
    row.give,
    Object.fromEntries(Object.entries(row.ratios).map(([get, r]) => [get, [r.give, r.get]])),
  ]),
) as Record<Availability, Record<Availability, [number, number]>>);

/** LDB 59 l.68-76 */
export const barterRatios = (cat: Catalogue = catalogueDuProcessus()) => ratiosParCatalogue(cat);

/** LDB 59 l.66-76 */
export function barterRatio(give: Availability, get: Availability, cat: Catalogue = catalogueDuProcessus()): { give: number; get: number } {
  const [g, a] = barterRatios(cat)[give][get];
  return { give: g, get: a };
}

/** LDB 59 l.15-34 */
export function fullStock(catalog: CatalogItem[], settlement: Settlement, lancer: LancerDuStock, curated: string[] = [], cat: Catalogue = catalogueDuProcessus()): StockLine[] {
  const out: StockLine[] = [];
  for (const it of catalog) {
    const av = it.availability;
    if (curated.includes(it.id)) {
      out.push({ id: it.id, label: it.label, qty: quantiteALEtal(it, tirerLaQuantiteEnStock(av, settlement, (de) => lancer(de, it, 'quantite'), cat), cat) });
      continue;
    }
    if (!isTradable(av) || av === 'exotique') continue;
    out.push({ id: it.id, label: it.label, qty: quantiteALEtal(it, tirerLaQuantiteEnStock(av, settlement, (de) => lancer(de, it, 'quantite'), cat), cat) });
  }
  return out;
}

/** La cible du dé de Disponibilité jusqu'où l'article façonné de Disponibilité `av`, sain jusqu'à `target`, se trouve défectueux :
 *  la part `part` (%) du cran qu'un Défaut rapproche ; jamais un Exotique. LDB 60 l.42-44 */
function cibleDuDefectueux(av: TestedAvailability, settlement: Settlement, target: number, part: number, cat: Catalogue): number {
  const facile = disponibiliteDecalee(av, -1);
  const cran = (facile === 'commune' ? 100 : dispoPct(cat)[facile as TestedAvailability][settlement]) - dispoPct(cat)[av][settlement];
  return Math.min(100, target + Math.round((cran * part) / 100));
}

/** `partDefectueuse` : la part (%) du cran gagné par un Défaut qui met au rayon un article défectueux. LDB 59 l.15-34 ; LDB 60 l.42 */
export function rollStock(catalog: CatalogItem[], settlement: Settlement, lancer: LancerDuStock, curated: string[] = [], pctBonus = 0, cat: Catalogue = catalogueDuProcessus(), partDefectueuse = 0): TirageDuStock {
  const stock: StockLine[] = [];
  const echecs: EchecDeDisponibilite[] = [];
  for (const it of catalog) {
    const av = it.availability;
    if (curated.includes(it.id)) {
      stock.push({ id: it.id, label: it.label, qty: quantiteALEtal(it, tirerLaQuantiteEnStock(av, settlement, (de) => lancer(de, it, 'quantite'), cat), cat) });
      continue;
    }
    if (!isTradable(av)) continue;
    const r = rollAvailability(av, settlement, (de, quoi) => lancer(de, it, quoi), pctBonus, cat); // LDB 59 l.50
    if (r.inStock) stock.push({ id: it.id, label: it.label, qty: quantiteALEtal(it, r.qty, cat), test: r.test });
    else if (r.test && estDisponibiliteTestee(av)) {
      const target = it.faconne && partDefectueuse ? cibleDuDefectueux(av, settlement, r.test.target, partDefectueuse, cat) : 0;
      if (r.test.roll <= target) stock.push({ id: it.id, label: it.label, qty: tirerLaQuantiteEnStock(av, settlement, (de) => lancer(de, it, 'quantite'), cat), test: { roll: r.test.roll, target }, defectueux: true });
      else echecs.push({ id: it.id, availability: av, ...r.test });
    }
  }
  return { stock, echecs };
}
