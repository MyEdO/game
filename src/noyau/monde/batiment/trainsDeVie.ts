/** Ce que dit le nom d'une maison de son métier, et ce qui la meuble selon lui et le train de vie de ses habitants, pièce par pièce, lu au catalogue. PUR. MyEdO/game#7949 */
import { type Catalogue, collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../../../data/schemas/catalogue/catalogue';
import { DRAPEAUX_DU_MOTIF } from '../../../data/schemas/defs/scene/metiers-de-maison';
import type { GenreDeMaison } from '../../../data/schemas/grammaire/bati';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';

export type TrainDeVie = EntreeDuDataset<'trainsDeVie'>;
/** Ce que sert une pièce ; `arriere`, celle du rez-de-chaussée où la rue n'entre pas. */
export type Usage = keyof TrainDeVie['besoins'];
/** Un besoin d'une pièce : le décor s'y tire parmi `choix`, contre un mur, n'importe où et de tout cap (`auSol`), ou `autour` fois au bord du dernier meuble posé, tourné vers lui ; `une` fois par pièce, si grande soit-elle. */
export type Besoin = TrainDeVie['besoins']['rez'][number];
/** Un meuble au catalogue. */
type Meuble = Besoin['choix'][number];
/** La découpe d'une maison que personne n'a décrite, le sol de son métier, et celui (m²) d'un foyer là où plusieurs la partagent. */
export type DecoupeDOffice = TrainDeVie['decoupe'] & Pick<TrainDeVie, 'foyerM2'> & { dallage?: true };
/** Un métier de maison, logis compris. */
export type MetierTenu = EntreeDuDataset<'metiersDeMaison'>['id'];

/** Ce qui dit le dedans d'une maison que personne n'a décrite : le genre de sa rue, et son métier. */
export interface Tenue { genre: GenreDeMaison; metier?: MetierTenu }

export const metierDe = (id: MetierTenu, cat: Catalogue) => garanti(entreeDe('metiersDeMaison', id, cat), id, 'métier de maison');
/** Les métiers que dit un motif, dans l'ordre où un nom s'y lit, celui des maisons qu'aucun ne dit, et le nom d'une maison où l'on habite. */
const motifsDesMetiers = memoParIdentite((cat: Catalogue) => {
  const metiers = collectionDuCatalogue('metiersDeMaison', cat), motif = (dits: string) => new RegExp(dits, DRAPEAUX_DU_MOTIF), sinon = garanti(metiers.find((m) => m.dits === undefined), 'sans motif', 'métier de maison');
  return { dits: metiers.flatMap(({ id, dits, auLogis }) => (dits === undefined ? [] : [{ id, auLogis, motif: motif(dits) }])), sinon: sinon.id, domicile: sinon.domicile === undefined ? undefined : motif(sinon.domicile) };
});
/** Le métier que dit le nom `nom` d'une maison, ou celui des maisons qu'aucun motif ne dit ; on habite un domicile, quel que soit le métier de qui y loge. */
export function metierDuNom(nom = '', cat: Catalogue): MetierTenu {
  const { dits, sinon, domicile } = motifsDesMetiers(cat), tenu = dits.find(({ motif }) => motif.test(nom));
  return !tenu || (!tenu.auLogis && domicile?.test(nom)) ? sinon : tenu.id;
}
/** Vrai d'une maison où nul métier ne se tient. */
export const estUnLogis = ({ metier }: Tenue, cat: Catalogue): boolean => metier === undefined || metierDe(metier, cat).dits === undefined;

/** Le train de vie d'id `id`. */
export const trainDeVie = (id: TrainDeVie['id'], cat: Catalogue): TrainDeVie => garanti(entreeDe('trainsDeVie', id, cat), id, 'train de vie');
/** Ce que le train de vie d'une rue dit de ses maisons de genre `genre`. */
export const genreDansSonTrain = (genre: GenreDeMaison, cat: Catalogue) =>
  garanti(collectionDuCatalogue('trainsDeVie', cat).flatMap((train) => (train.genres ?? []).map((g) => ({ ...g, train }))).find((g) => g.genre === genre), genre, 'train de vie du genre');
/** Le train de vie d'un bâtiment tenu ainsi : celui de son métier, à défaut celui de sa rue. */
export function trainDuBati({ genre, metier }: Tenue, cat: Catalogue): TrainDeVie {
  const train = metier && metierDe(metier, cat).train;
  return train ? trainDeVie(train.id, cat) : genreDansSonTrain(genre, cat).train;
}

/** Comment se coupe et se dalle une maison tenue ainsi, que personne n'a décrite. */
export function decoupeDOffice(tenue: Tenue, cat: Catalogue): DecoupeDOffice {
  const { decoupe, foyerM2 } = trainDuBati(tenue, cat);
  return { ...decoupe, ...(foyerM2 && estUnLogis(tenue, cat) && { foyerM2 }), ...(tenue.metier && metierDe(tenue.metier, cat).dallage && { dallage: true }) };
}

/** Le train de vie d'une maison que personne n'a décrite : les `couchages` de ses habitants, la `table` et les sièges où ils s'attablent, et le reste de ses besoins, sans lit. */
export interface TrainDOffice extends Pick<TrainDeVie, 'part' | 'parTeteM2' | 'besoins'> { couchages: readonly Meuble[]; table: readonly [Besoin, Besoin] }
/** La table d'un train de vie et ses sièges, dressés une fois. */
const tableDe = ({ besoins: { rez } }: TrainDeVie): readonly [Besoin, Besoin] | undefined => { const n = rez.findIndex(({ une, autour }) => une && autour); return n > 0 ? [rez[n - 1], rez[n]] : undefined; };
/** Ce qui meuble une maison que personne n'a décrite : le train de vie de sa rue, et au rez-de-chaussée l'atelier ou la boutique de son métier, qu'éclaire
 *  la lumière de son logis, la table dans l'arrière-boutique ; `onYDort` dit un décor où l'on se couche. */
export function trainDOffice(tenue: Tenue, onYDort: (prop: Meuble) => boolean, cat: Catalogue): TrainDOffice {
  const train = trainDuBati(tenue, cat), { comble } = train.besoins, tous = Object.values(train.besoins).flatMap((l) => l.flatMap(({ choix }) => choix));
  const sansLit = (liste: readonly Besoin[]) => liste.flatMap((b) => { const choix = b.choix.filter((id) => !onYDort(id)); return !choix.length ? [] : choix.length < b.choix.length ? [{ ...b, choix }] : [b]; });
  const rez = sansLit(train.besoins.rez), etage = sansLit(train.besoins.etage), arriere = train.besoins.arriere && sansLit(train.besoins.arriere);
  const dit = { ...train, couchages: [...new Set(tous.filter(onYDort))], table: tableDe(train) ?? tableDe(genreDansSonTrain(tenue.genre, cat).train) ?? tableDe(trainDeVie('modeste', cat))! };
  if (!tenue.metier || estUnLogis(tenue, cat)) return { ...dit, besoins: { rez, etage, comble, arriere: etage } };
  const { dedans, devant } = metierDe(tenue.metier, cat);
  // Les lits d'une salle où l'on entre de la rue sont ceux de ses malades.
  if (!dedans) return { ...dit, besoins: { rez: train.besoins.rez, etage, comble, ...(arriere && { arriere }) } };
  const lumiere = rez.find(({ une, autour }) => !une && !autour);
  return { ...dit, besoins: { etage, comble, rez: [...dedans.map((id) => ({ choix: [id] })), ...(devant ? [{ choix: devant }] : []), ...(lumiere ? [lumiere] : [])], arriere: rez } };
}
/** Les types de décor que demandent les trains de vie et les métiers. */
export const meublesDOffice = memoParIdentite((cat: Catalogue): ReadonlySet<string> => new Set<string>([
  ...collectionDuCatalogue('trainsDeVie', cat).flatMap(({ besoins }) => Object.values(besoins).flatMap((l) => l.flatMap(({ choix }) => choix))),
  ...collectionDuCatalogue('metiersDeMaison', cat).flatMap(({ devant = [], dedans = [] }) => [...devant, ...dedans]),
]));
