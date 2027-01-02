/** Ce qui meuble une maison selon le train de vie de ses habitants et leur métier, pièce par pièce, lu au catalogue. PUR. MyEdO/game#7949 */
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../../data/schemas/catalogue/catalogue';
import type { GenreDeMaison } from '../../../data/schemas/grammaire/bati';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';

export type TrainDeVie = EntreeDuDataset<'trainsDeVie'>;
/** Ce que sert une pièce ; `arriere`, celle du rez-de-chaussée où la rue n'entre pas. */
export type Usage = keyof TrainDeVie['besoins'];
/** La découpe d'une maison que personne n'a décrite, et le sol de son métier. */
export type DecoupeDOffice = TrainDeVie['decoupe'] & { dallage?: true };

/** Ce qui dit le dedans d'une maison que personne n'a décrite : le genre de sa rue, et son métier. */
export interface Tenue { genre: GenreDeMaison; metier?: EntreeDuDataset<'metiersDeMaison'>['id'] }

/** Le train de vie d'id `id`. */
export const trainDeVie = (id: TrainDeVie['id'], cat: Catalogue): TrainDeVie => garanti(entreeDe('trainsDeVie', id, cat), id, 'train de vie');
/** Ce que le train de vie d'une rue dit de ses maisons de genre `genre`. */
export const genreDansSonTrain = (genre: GenreDeMaison, cat: Catalogue) =>
  garanti(collectionDuCatalogue('trainsDeVie', cat).flatMap((train) => (train.genres ?? []).map((g) => ({ ...g, train }))).find((g) => g.genre === genre), genre, 'train de vie du genre');
/** Le métier tenu, et le train de vie du bâtiment : celui de son métier, à défaut celui de sa rue. */
function metierEtTrain({ genre, metier }: Tenue, cat: Catalogue) {
  const tenu = metier === undefined ? undefined : garanti(entreeDe('metiersDeMaison', metier, cat), metier, 'métier de maison');
  return { tenu, train: tenu?.train ? trainDeVie(tenu.train.id, cat) : genreDansSonTrain(genre, cat).train };
}

/** Comment se coupe et se dalle une maison tenue ainsi, que personne n'a décrite. */
export function decoupeDOffice(tenue: Tenue, cat: Catalogue): DecoupeDOffice {
  const { tenu, train } = metierEtTrain(tenue, cat);
  return { ...train.decoupe, ...(tenu?.dallage && { dallage: true }) };
}
/** Ce qui meuble une maison que personne n'a décrite : le train de vie de sa rue, et au rez-de-chaussée l'atelier ou la boutique de son métier, qu'éclaire
 *  la lumière de son logis, la table dans l'arrière-boutique ; si la maison n'a que lui (`dUnNiveau`), on y dort. */
export function trainDOffice(tenue: Tenue, dUnNiveau: boolean, cat: Catalogue): Pick<TrainDeVie, 'part' | 'besoins'> {
  const { tenu, train } = metierEtTrain(tenue, cat), { rez, etage } = train.besoins;
  if (tenu?.train) return train;
  const logis = dUnNiveau ? [etage[0], ...rez] : rez;
  if (!tenu?.dedans) return { ...train, besoins: { ...train.besoins, rez: logis, arriere: etage } };
  const lumiere = rez.find(({ une, autour }) => !une && !autour);
  return { ...train, besoins: { ...train.besoins, rez: [...tenu.dedans.map((id) => ({ choix: [id] })), ...(tenu.devant ? [{ choix: tenu.devant }] : []), ...(lumiere ? [lumiere] : [])], arriere: logis } };
}
/** Les types de décor que demandent les trains de vie et les métiers. */
export const meublesDOffice = memoParIdentite((cat: Catalogue): ReadonlySet<string> => new Set<string>([
  ...collectionDuCatalogue('trainsDeVie', cat).flatMap(({ besoins }) => Object.values(besoins).flatMap((l) => l.flatMap(({ choix }) => choix))),
  ...collectionDuCatalogue('metiersDeMaison', cat).flatMap(({ devant = [], dedans = [] }) => [...devant, ...dedans]),
]));
