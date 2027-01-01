import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { qualitesDArtisanat } from '../../data/schemas/catalogue/objets';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { PartDeMalediction, factureSchema } from '../../data/schemas/grammaire/valeurs/enums';
import type { ClasseDeQualite, ClasseDeRune } from '../../data/schemas/grammaire/reference';
import { encDeLObjet, qualitesDeLObjet, vaALObjet, type QualityCarrier } from './dispatch';
import { AVAILABILITIES, type Availability, type ItemInstance, type LigneDeDR, type QualityInstance } from '../types';
import { fromBrass, priceToMoney, toBrass, type Money } from '../money';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { groupMatch } from '../groups';

type Facture = (typeof factureSchema.options)[number];

/** La Qualité `id` est-elle celle d'une matière, dont le prix (`facteurDePrix`) compte déjà ce qu'elle confère. DPG 23 l.107 */
const prixDUneMatiere = (id: string, cat: Catalogue): boolean => {
  const q = entreeDe('qualities', id, cat);
  return !!q?.matiere || q?.capabilities?.facteurDePrix !== undefined;
};

/** Les Qualités d'artisanat de `c`. LDB 60 l.11 */
export const qualitesDArtisanatDe = (c: QualityCarrier, cat: Catalogue) => qualitesDeLObjet(c, cat).filter((r) => r.data?.subType === 'objet');

/** Les Qualités d'artisanat de `c` qui ont un prix, sans celles que lui confère une matière, qui a son prix, ni sa malédiction.
 *  LDB 60 l.11 ; ZI 48 l.63, l.101 ; VDM 78 l.13 */
const craftDefs = (c: QualityCarrier | undefined, cat: Catalogue) =>
  c ? qualitesDArtisanatDe({ ...c, qualities: (c.qualities ?? []).filter((q) => !prixDUneMatiere(q.id, cat) && !entreeDe('qualities', q.id, cat)?.malediction) }, cat) : [];

/** LDB 60 l.11, l.30-32 */
export function craftAtoutCount(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return craftDefs(c, cat).filter((r) => r.data?.polarite === 'atout').reduce((n, r) => n + (r.data?.indice ? (r.indice ?? 1) : 1), 0);
}
/** LDB 60 l.42 */
export function craftDefautCount(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return craftDefs(c, cat).filter((r) => r.data?.polarite === 'defaut').length;
}

/** La facture de `c` : `defectueuse` avec un Défaut, `soignee` avec un Atout, `ordinaire` sinon. LDB 60 l.11, l.42 */
export const factureDe = (c: QualityCarrier | undefined, cat: Catalogue): Facture =>
  (craftDefautCount(c, cat) > 0 ? 'defectueuse' : craftAtoutCount(c, cat) > 0 ? 'soignee' : 'ordinaire');

/** LDB 60 l.11, l.42 ; HEPG 09 l.76, l.89 */
export function craftPriceFactor(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return qualitesDeLObjet(c, cat).reduce((f, r) => f * (r.caps?.facteurDePrix ?? 1), 1) * 2 ** craftAtoutCount(c, cat) * 0.5 ** craftDefautCount(c, cat);
}

/** Prix de la fiche `t` (son prix × sa qualité d'artisanat, `craftPriceFactor`) × le facteur `facteur`, arrondi au sou
 *  une seule fois ; `null` : prix non chiffré (« ND », LDB 62 l.28). SEULE formule du prix d'un objet du commerce, à l'achat
 *  comme à la vente, et du prix cumulé des composants d'une invention. LDB 60 l.11, l.42 ; CRB 048 l.169-170 */
export function prixDeLaFiche(t: { price: Partial<Money> | 'ND' | null; qualities?: QualityInstance[] }, facteur = 1, cat: Catalogue = catalogueDuProcessus()): Money | null {
  if (!t.price || typeof t.price !== 'object') return null;
  const brass = toBrass(priceToMoney(t.price)) * craftPriceFactor({ qualities: t.qualities ?? [] }, cat) * facteur;
  return Number.isFinite(brass) ? fromBrass(Math.round(brass)) : null;
}

/** Ce dont se tire une matière d'ouvrage : des pièces d'une des créatures, ou un objet. ZI 48 l.11-21 ; HEPG 09 l.186 */
export type OrigineDeLaMatiere = { creatures: Id<'creature'>[]; objet?: undefined } | { objet: { id: Id<'trapping'> }; creatures?: undefined };

/** Les DR nommés que les matières `qualites` d'un ouvrage ajoutent à chacun de ses Tests. HEPG 09 l.186 */
export const drDesMatieres = (qualites: readonly string[], cat: Catalogue): LigneDeDR[] =>
  qualites.flatMap((id) => {
    const qualite = entreeDe('qualities', id, cat);
    return qualite?.matiere?.dr ? [{ label: qualite.label, dr: qualite.matiere.dr, famille: 'jet', ref: { category: 'qualities', id } }] : [];
  });

/** Les matières employées à l'objet `i` (`qualities.json`, `matiere`), chacune aux unités que demande son Encombrement, une au
 *  moins, ou un exemplaire de l'objet dont elle se tire, et leur prix en sous de cuivre. ZI 48 l.11-21, l.55-65, l.101 */
export function matieresEmployees(i: Parameters<typeof encDeLObjet>[0], cat: Catalogue): (OrigineDeLaMatiere & { unites: number; prix: number })[] {
  const unites = Math.max(1, encDeLObjet(i, cat));
  return (i.qualities ?? []).flatMap((q) => {
    const m = entreeDe('qualities', q.id, cat)?.matiere;
    return m ? [{ ...(m.objet ? { objet: m.objet, unites: 1 } : { creatures: m.creatures ?? [], unites }), prix: m.prixParEnc ? toBrass(m.prixParEnc) * unites : 0 }] : [];
  });
}

/** Les familles d'objets qui sortent d'un atelier, hors des armes et des armures. */
const FAMILLES_FACONNEES: ReadonlySet<string> = new Set(['outils-et-necessaires', 'outils-professionnels-et-ateliers', 'sacs-et-contenants', 'vetements-et-accessoires']);

/** L'objet `t` sort-il d'un atelier, où il a pu naître défectueux : une arme, une armure, un outil, un sac ou un vêtement. LDB 60 l.3, l.42 */
export const estFaconne = (t: Pick<TrappingData, 'categorie' | 'subType' | 'service'>): boolean =>
  !t.service && (t.categorie === 'melee' || t.categorie === 'distance' || t.categorie === 'armor' || (t.subType != null && FAMILLES_FACONNEES.has(t.subType.id)));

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

/** Un artisan des groupes `groupes` sait-il forger toutes les Qualités `qualites` (`forgeeParGroupes`) ? ADE II 21 l.341, l.345 ; HEPG 09 l.68-89 */
export const saitForger = (groupes: readonly string[], qualites: readonly { id: string }[], cat: Catalogue): boolean =>
  qualites.every(({ id }) => entreeDe('qualities', id, cat)?.forgeeParGroupes?.some((g) => groupMatch(g, groupes, cat)) ?? true);

/** Les Qualités de polarité `polarite` qu'on peut encore choisir pour l'objet `c` : celles d'un ouvrage d'Artisanat
 *  (`qualitesDArtisanat`) qu'il n'a pas. ADE II 21 l.109, l.113 */
export function qualitesAuChoix(polarite: 'atout' | 'defaut', c: QualityCarrier, cat: Catalogue = catalogueDuProcessus()): string[] {
  const { atouts, defauts } = qualitesDArtisanat(cat);
  const portees = new Set(qualitesDeLObjet(c, cat).map((r) => r.id));
  return (polarite === 'atout' ? atouts : defauts).filter((id) => !portees.has(id));
}

/** Les Bienfaits ou les Méfaits (`part`) qui vont à l'objet `it` (`vaALObjet`), une fois par valeur que l'Indice propose.
 *  VDM 12 l.52 ; VDM 78 l.13 */
export const partsAuChoix = (part: PartDeMalediction, it: ItemInstance, cat: Catalogue): QualityInstance[] =>
  collectionDuCatalogue('qualities', cat)
    .filter((q) => q.malediction === part)
    .flatMap((q): QualityInstance[] => (q.indice?.valeurs ? q.indice.valeurs.map((value) => ({ id: q.id, value })) : [{ id: q.id }]))
    .filter((q) => vaALObjet(it, q, cat));

/** Le nombre minimal d'Atouts de Fabrication d'une Possession de la classe `classe` et d'Encombrement `enc`.
 *  LDB 60 l.7 ; LDB 60 l.11 */
export function atoutsMinimaux(classe: 'qualite'): number;
export function atoutsMinimaux(classe: Exclude<ClasseDeQualite, ClasseDeRune>, enc: number): number;
export function atoutsMinimaux(classe: Exclude<ClasseDeQualite, ClasseDeRune>, enc = 0): number {
  return classe === 'haute' ? enc + 1 : 1;
}
