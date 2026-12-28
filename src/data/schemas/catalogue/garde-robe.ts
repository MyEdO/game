/**
 * LECTURES de la GARDE-ROBE sous un catalogue (#5070) : la variante, l'ensemble qui habille un objet ou une tenue, et
 * les pièces que revêt un objet porté (#3456), et la tenue d'une carrière ou de son culte (#5408).
 */
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import { cleDHabille, type HabilleDEnsemble, type PieceId } from '../defs/apparence/garde-robe';
import { localisationsDeLoc } from '../../../engine/classementDeTrait';
import type { HitLocation } from '../../../engine/types';
import { memoParIdentiteEtDeps } from '../../../lib/memoParIdentite';

/** Une ligne de la garde-robe de nature `K`. */
type LigneDeNature<K extends EntreeDuDataset<'gardeRobe'>['kind']> = Extract<EntreeDuDataset<'gardeRobe'>, { kind: K }>;

/** La variante `id` de la garde-robe de `cat` ; une ligne d'une autre nature n'en est pas une. */
export function varianteDePiece(id: string | null | undefined, cat: Catalogue): LigneDeNature<'variante'> | undefined {
  const ligne = entreeDe('gardeRobe', id, cat);
  return ligne?.kind === 'variante' ? ligne : undefined;
}

/** L'index des ensembles par `cleDHabille`, mémoïsé par l'identité de la collection et par celle du catalogue. */
const ensemblesParHabille = memoParIdentiteEtDeps<readonly EntreeDuDataset<'gardeRobe'>[], ReadonlyMap<string, LigneDeNature<'ensemble'>>>();

/** L'ensemble de la garde-robe de `cat` qui habille `habille` (égalité de `{ id, type }`), `undefined` si aucun. */
export function ensembleDe(habille: HabilleDEnsemble, cat: Catalogue): LigneDeNature<'ensemble'> | undefined {
  const collection = collectionDuCatalogue('gardeRobe', cat);
  const index = ensemblesParHabille(collection, [cat], () =>
    new Map(collection.flatMap((e) => (e.kind === 'ensemble' ? [[cleDHabille(e.habille), e] as const] : []))));
  return index.get(cleDHabille(habille));
}

/** L'index des tenues par carrière, dans l'ordre de la garde-robe, mémoïsé comme `ensemblesParHabille`. */
const tenuesParCarriere = memoParIdentiteEtDeps<readonly EntreeDuDataset<'gardeRobe'>[], ReadonlyMap<string, readonly LigneDeNature<'tenue'>[]>>();

/** La tenue de la carrière pour son culte, à défaut sa tenue de base. */
export function tenueDeLaCarriere(carriere: string | null | undefined, dieu: string | undefined, cat: Catalogue): LigneDeNature<'tenue'> | undefined {
  if (carriere == null) return undefined;
  const collection = collectionDuCatalogue('gardeRobe', cat);
  const index = tenuesParCarriere(collection, [cat], () => {
    const parCarriere = new Map<string, LigneDeNature<'tenue'>[]>();
    for (const e of collection) {
      if (e.kind !== 'tenue') continue;
      for (const id of new Set(e.carrieres)) parCarriere.set(id, [...(parCarriere.get(id) ?? []), e]);
    }
    return parCarriere;
  });
  const tenues = index.get(carriere) ?? [];
  return tenues.find((e) => e.dieux?.some((id) => id === dieu)) ?? tenues.find((e) => e.dieux === undefined);
}

/** La tenue `parDefaut` de la garde-robe de `cat`, celle du pion d'un humanoïde sans tenue (#6455). */
export const tenueParDefaut = (cat: Catalogue): LigneDeNature<'tenue'> | undefined =>
  collectionDuCatalogue('gardeRobe', cat).find((e): e is LigneDeNature<'tenue'> => e.kind === 'tenue' && e.parDefaut === true);

/** Les pièces d'armure de la garde-robe par clé de leurs localisations couvertes (`locs` jointes), remplies à la
 *  première lecture de chaque clé, mémoïsées comme `ensemblesParHabille`. */
const piecesParLocalisations = memoParIdentiteEtDeps<readonly EntreeDuDataset<'gardeRobe'>[], Map<string, readonly PieceId[]>>();

/** Les pièces d'armure de la garde-robe de `cat` qui couvrent une des localisations `locs` (`localisations`, #3456),
 *  dans l'ordre de la garde-robe. */
function piecesCouvrant(locs: readonly HitLocation[], cat: Catalogue): readonly PieceId[] {
  const collection = collectionDuCatalogue('gardeRobe', cat);
  const parLocs = piecesParLocalisations(collection, [cat], () => new Map());
  const cle = locs.join();
  const retenues = parLocs.get(cle);
  if (retenues) return retenues;
  const pieces = collection.flatMap((e) => (e.kind === 'piece' && e.localisations?.some((l) => locs.includes(l)) ? [e.id] : []));
  parLocs.set(cle, pieces);
  return pieces;
}

/** Les pièces que revêt un objet porté sous `cat` : celles de l'ensemble qui habille son trapping `trappingId`, à défaut
 *  celles qui couvrent ses localisations, `locs`, à défaut celles de son trapping (`localisationsDeLoc`). #3456 */
export function piecesDeLObjet(trappingId: string | undefined, locs: readonly HitLocation[] | undefined, cat: Catalogue): readonly PieceId[] {
  const ensemble = trappingId === undefined ? undefined : ensembleDe({ type: 'trapping', id: trappingId }, cat);
  return ensemble?.pieces ?? piecesCouvrant(locs ?? localisationsDeLoc(entreeDe('trappings', trappingId, cat)?.localisation), cat);
}
