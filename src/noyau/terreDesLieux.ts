/**
 * LA TERRE DES LIEUX (`EtatDeJeu.terresDesLieux`) : une récolte garantie, perdue ou stérile, que pose l'op `poserLaTerre` au lieu du groupe, et
 * que lisent le prix des aliments (`modificateursDuMarche`) et les Revenus (`blocageDeRevenus`) de ce lieu.
 * RM 48 l.67 ; LDB 49 l.20 ; ADE3 64 l.21 ; LDB 22 l.64
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { etatDeLaTerreSchema, LIBELLES_DE_LA_TERRE, type EtatDeLaTerre } from '../data/schemas/grammaire/valeurs';
import { minutesDeCalendrier } from '../engine/clock';
import { entreeDeRefus } from '../engine/journal';
import type { OpsCtx } from '../engine/ops';
import { finDeSaison } from '../engine/travelStages';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import { ecrireAuLieu, entreeDeLEtat, lieuDuFret, refusDeLEtatDuLieu } from './etatsDesLieux';
import type { Get, Set } from './flowTypes';

type RangeeDEvenement = ReturnType<typeof rangeesNommees>[number]['rangee'];

/** La rangée d'Événement `rangee` est-elle la récolte manquée d'une région ? LDB 22 l.64 ; CRB 046 l.89 */
const recolteManquee = ({ ops }: RangeeDEvenement): boolean =>
  ops.some((o) => o.op === 'modificateurDuMarche' && o.aLaRegionDuTirage === true && (o.prixDesAlimentsPct ?? 0) > 0);

/** La rangée d'Événement `id` est-elle une récolte manquée ? */
export const estUneRecoltePerdue = (id: string, cat: Catalogue): boolean => rangeesNommees(cat).some(({ rangee }) => rangee.id === id && recolteManquee(rangee));

/** La rangée d'Événement dont une récolte perdue a l'effet, la première récolte manquée du catalogue. LDB 22 l.64 */
export const recoltePerdue = (cat: Catalogue): RangeeDEvenement =>
  garanti(rangeesNommees(cat).map(({ rangee }) => rangee).find(recolteManquee), 'récolte manquée', 'rangée des Événements');

/** Les états en cours de la terre du lieu `lieu`, nommés, et la minute où finit chacun. RM 48 l.67 ; LDB 49 l.20 ; ADE3 64 l.21 */
export const terreDuLieu = ({ terresDesLieux, gameTime }: Pick<Jeu, 'terresDesLieux' | 'gameTime'>, lieu: IdDeLieu): { etat: EtatDeLaTerre; nom: string; jusqua: number }[] =>
  etatDeLaTerreSchema.options.flatMap((etat) => {
    const jusqua = terresDesLieux[lieu]?.[etat] ?? 0;
    return jusqua > gameTime ? [{ etat, nom: LIBELLES_DE_LA_TERRE[etat], jusqua }] : [];
  });

/** Ce que la terre du lieu `lieu` fait de sa récolte : garantie, quoi que la terre ait subi, ou perdue ; `undefined`, rien. RM 48 l.67 */
export function recolteDuLieu(s: Pick<Jeu, 'terresDesLieux' | 'gameTime'>, lieu: IdDeLieu): 'garantie' | 'perdue' | undefined {
  const etats = terreDuLieu(s, lieu);
  if (!etats.length) return undefined;
  return etats.some((e) => e.etat === 'garantie') ? 'garantie' : 'perdue';
}

/** Le crochet d'`applyOps` qui JOUE l'op `poserLaTerre` (`OpsCtx.onTerre`) : la plus longue des échéances d'un même état tient. */
export function crochetDeLaTerre(get: Get, set: Set): Required<Pick<OpsCtx, 'onTerre'>> {
  return {
    onTerre: ({ terre: posee, duree: { unite } }, n) => {
      const { gameTime, catalogue } = get();
      const refus = refusDeLEtatDuLieu(get());
      const lieu = lieuDuFret(get());
      if (refus || lieu === undefined) return refus ? [entreeDeRefus(refus)] : [];
      const jusqua = unite === 'saisons' ? finDeSaison(gameTime, n, catalogue) : gameTime + minutesDeCalendrier(gameTime, 'years', n, catalogue);
      ecrireAuLieu(get, set, 'terresDesLieux', lieu, (terre) => ({ ...terre, [posee]: Math.max(terre?.[posee] ?? 0, jusqua) }));
      return [entreeDeLEtat(get(), `terre.${posee}`, lieu)];
    },
  };
}
