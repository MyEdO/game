/**
 * LES CONSTRUCTIONS D'UN LIEU (MyEdO/game#6075) : ce que font au lieu les établissements debout dont la sorte se bâtit
 * (`lieux-services.json › construction`), ce qui empêche d'en bâtir une, et celle que des penchants préfèrent. PURES.
 */
import type { Construction } from '../data/schemas/grammaire/construction';
import type { ThemesPeses } from '../data/schemas/grammaire/gouvernement';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { etablissementsBatis, tailleEcrite, type EtablissementCompte } from './croissances';
import { accord } from './gouvernement';
import { enPieces, toBrass } from './money';
import type { PosteDuLieu } from './effectifs';
import { garanti } from '../lib/garanti';

type Sorte = EntreeDuDataset<'lieuxServices'>;
/** Une sorte d'établissement que le tenant d'un lieu sait bâtir. */
export type SorteABatir = Sorte & { readonly construction: Construction };
/** Ce qu'une construction lit d'un lieu. */
type LieuBati = Parameters<typeof tailleEcrite>[0] & { readonly services?: readonly EtablissementCompte[]; readonly habitants?: number };

/** Ce que vaut un point d'Encombrement de la cargaison `id` importée, en sous de cuivre. Lustria 86 l.36 */
const fretImporte = (id: string, cat: Catalogue): number => toBrass(enPieces('gold', garanti(entreeDe('cargoes', id, cat)?.importOr, id, 'prix à l’importation')));

const seBatit = (sorte: Sorte | undefined): sorte is SorteABatir => sorte?.construction !== undefined;

/** Les sortes qui se bâtissent, dans l'ordre du catalogue. */
export const sortesABatir = (cat: Catalogue): SorteABatir[] => collectionDuCatalogue('lieuxServices', cat).filter(seBatit);

/** Le prix de la construction `sorte`, en sous de cuivre : le sien, sinon celui de son premier niveau, son fret au prix de l'importation. Lustria 86 l.36, l.44 */
export function prixDeLaConstruction({ id, construction, niveaux }: SorteABatir, cat: Catalogue): number {
  if (construction.price) return toBrass(construction.price);
  const { montant, objets = [] } = garanti(niveaux?.[0]?.price, id, 'prix du premier niveau');
  return (montant && 'brass' in montant && typeof montant.brass === 'number' ? montant.brass : 0) + objets.reduce((n, o) => n + ('cargo' in o ? o.enc * fretImporte(o.cargo.id, cat) : 0), 0);
}

/** Les constructions debout du lieu `place`, une par sorte, qu'on les ait bâties ou que l'auteur les ait posées (`etablissementsBatis`). */
export function constructionsDebout(place: LieuBati, cat: Catalogue): Construction[] {
  const sortes = new Set((place.services ?? []).map((s) => s.kind.id));
  return [...sortes].flatMap((id) => {
    const sorte = entreeDe('lieuxServices', id, cat);
    return seBatit(sorte) && etablissementsBatis(place, [id], cat).length ? [sorte.construction] : [];
  });
}

/** Ce que les constructions debout du lieu `place` ajoutent ensemble : `revenu` en sous de cuivre par jour, `puissance` au siège, `vivres` en jours. */
export const sommeDesConstructions = (place: LieuBati, effet: 'revenu' | 'puissance' | 'vivres', cat: Catalogue): number =>
  constructionsDebout(place, cat).reduce((n, c) => n + (c[effet] ?? 0), 0);

/** Ce qui empêche de bâtir une construction au lieu, hors de son prix. */
export type EmpechementDeBatir = 'dejaBati' | 'lieuTropPetit' | 'sansCoursDEau' | 'sansCeQuIlFaut' | 'sansMurs' | 'dejaClos' | 'murSansPlace' | 'posteSansHommes' | 'sansHabitants';

/** Le site d'un lieu : `clos` d'une enceinte, `peutClore` où la carte en laisse bâtir une, `fleuve` au bord d'un cours d'eau, et les postes qui y comptent des hommes. */
export interface SiteDuChantier { readonly clos: boolean; readonly peutClore: boolean; readonly fleuve: boolean; readonly postes: readonly PosteDuLieu[] }

/** Ce qui empêche de bâtir la sorte `sorte` au lieu `place`, sur son `site` ; `null` : rien. */
export function empechementDeBatir(place: LieuBati, { id, construction: c }: SorteABatir, site: SiteDuChantier, cat: Catalogue): EmpechementDeBatir | null {
  if (etablissementsBatis(place, [id], cat).length) return 'dejaBati';
  if ((c.revenu || c.humeur) && !place.habitants) return 'sansHabitants';
  if (c.taille !== undefined && (tailleEcrite(place) ?? 0) < c.taille) return 'lieuTropPetit';
  if (c.fleuve && !site.fleuve) return 'sansCoursDEau';
  if (c.exige && !etablissementsBatis(place, c.exige, cat).length) return 'sansCeQuIlFaut';
  if (c.puissance !== undefined && !site.clos) return 'sansMurs';
  if (c.hommes && !site.postes.includes(c.hommes.poste)) return 'posteSansHommes';
  if (c.clos && site.clos) return 'dejaClos';
  return c.clos && !site.peutClore ? 'murSansPlace' : null;
}

/** De `sortes`, celle qui s'accorde le mieux aux `penchants` (`accord`), la moins chère à égalité, puis la première ; aucune qui les desserve ou les laisse froids. */
export function constructionPreferee(sortes: readonly SorteABatir[], penchants: ThemesPeses, cat: Catalogue): SorteABatir | undefined {
  const notees = sortes.map((sorte) => ({ sorte, note: accord(penchants, { id: sorte.id, themes: sorte.construction.themes }), prix: prixDeLaConstruction(sorte, cat) })).filter((x) => x.note > 0);
  return notees.sort((a, b) => b.note - a.note || a.prix - b.prix)[0]?.sorte;
}
