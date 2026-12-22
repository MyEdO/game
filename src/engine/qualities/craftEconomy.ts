import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { qualitesDArtisanat } from '../../data/schemas/catalogue/objets';
import type { ClasseDeQualite } from '../../data/schemas/grammaire/reference';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { resolveQualities, type QualityCarrier } from './dispatch';
import { AVAILABILITIES, type Availability, type QualityInstance } from '../types';
import { fromBrass, priceToMoney, toBrass, type Money } from '../money';

const craftDefs = (c: QualityCarrier | undefined, cat: Catalogue) =>
  resolveQualities(c, cat).filter((r) => r.data?.subType === 'objet');

/** LDB 60 l.11, l.30-32 */
export function craftAtoutCount(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return craftDefs(c, cat).filter((r) => r.data?.polarite === 'atout').reduce((n, r) => n + (r.data?.indice ? (r.indice ?? 1) : 1), 0);
}
/** LDB 60 l.42 */
export function craftDefautCount(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return craftDefs(c, cat).filter((r) => r.data?.polarite === 'defaut').length;
}

/** LDB 60 l.11, l.42 */
export function craftPriceFactor(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return 2 ** craftAtoutCount(c, cat) * 0.5 ** craftDefautCount(c, cat);
}

/** Prix de la fiche `t` (son prix × sa qualité d'artisanat, `craftPriceFactor`) × le facteur `facteur`, arrondi au sou
 *  une seule fois ; `null` : prix non chiffré (« ND », LDB 62 l.28). SEULE formule du prix d'un objet du commerce, à l'achat
 *  comme à la vente, et du prix cumulé des composants d'une invention. LDB 60 l.11, l.42 ; CRB 048 l.169-170 */
export function prixDeLaFiche(t: { price: Partial<Money> | 'ND' | null; qualities?: QualityInstance[] }, facteur = 1, cat: Catalogue = catalogueDuProcessus()): Money | null {
  if (!t.price || typeof t.price !== 'object') return null;
  const brass = toBrass(priceToMoney(t.price)) * craftPriceFactor({ qualities: t.qualities ?? [] }, cat) * facteur;
  return Number.isFinite(brass) ? fromBrass(Math.round(brass)) : null;
}

/** LDB 60 l.11, l.36-38, l.42-44 */
export function shiftAvailability(
  base: Availability,
  c: QualityCarrier | undefined,
  opts: { guild?: boolean } = {},
  cat: Catalogue = catalogueDuProcessus(),
): Availability {
  const atouts = craftAtoutCount(c, cat);
  const defauts = craftDefautCount(c, cat);
  let idx = AVAILABILITIES.indexOf(base);
  if (idx < 0) return base;
  if (opts.guild) {
    idx += Math.max(0, atouts - 1);
    idx -= defauts;
  } else {
    idx += atouts;
    if (base !== 'exotique') idx -= defauts;
  }
  return AVAILABILITIES[Math.max(0, Math.min(AVAILABILITIES.length - 1, idx))];
}

/** Le genre d'artefact (`artefacts.json`) dont relève l'objet `t` : le sien, ou celui qui le couvre quand on l'enchante
 *  (`categories`, `shield`) ; `undefined` : aucun. ADE II 04 l.25-36 */
export const genreDArtefactDe = (t: Pick<TrappingData, 'categorie' | 'shield' | 'artefact'>, cat: Catalogue = catalogueDuProcessus()): EntreeDuDataset<'artefacts'> | undefined =>
  collectionDuCatalogue('artefacts', cat).find(({ id, categories, shield }) =>
    (t.artefact ? t.artefact.id === id : t.shield ? shield : categories?.includes(t.categorie)));

/** Les Qualités de polarité `polarite` qu'on peut encore choisir pour l'objet `c` : celles d'un ouvrage d'Artisanat
 *  (`qualitesDArtisanat`) qu'il n'a pas. ADE II 04 l.109, l.113 */
export function qualitesAuChoix(polarite: 'atout' | 'defaut', c: QualityCarrier, cat: Catalogue = catalogueDuProcessus()): string[] {
  const { atouts, defauts } = qualitesDArtisanat(cat);
  const portees = new Set(resolveQualities(c, cat).map((r) => r.id));
  return (polarite === 'atout' ? atouts : defauts).filter((id) => !portees.has(id));
}

/** Le nombre minimal d'Atouts de Fabrication d'une Possession de la classe `classe` et d'Encombrement `enc`.
 *  LDB 60 l.7 ; LDB 60 l.11 */
export function atoutsMinimaux(classe: 'qualite'): number;
export function atoutsMinimaux(classe: ClasseDeQualite, enc: number): number;
export function atoutsMinimaux(classe: ClasseDeQualite, enc = 0): number {
  return classe === 'haute' ? enc + 1 : 1;
}
