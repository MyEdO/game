/**
 * LES ÉTATS POSÉS AUX LIEUX (`EtatDeJeu.etatsPosesDesLieux`) par l'op `poserLEtatDuLieu`, au lieu du groupe : la récolte, garantie, perdue ou stérile,
 * que lisent le prix des aliments (`modificateursDuMarche`) et les Revenus (`blocageDeRevenus`) ; l'eau, saine ou croupie, que lit l'entretien du jour
 * (`runDailyUpkeep`) ; les vivres gâtés des auberges, que lisent les nuits (`ouvrirLeRepos`, `nuitDuLogement`).
 * RM 48 l.67 ; LDB 48 l.708 ; LDB 49 l.20 ; CRB 072 l.91 ; ADE3 64 l.21 ; LDB 22 l.64
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { etatPoseAuLieuSchema, LIBELLES_DES_ETATS_POSES, type EtatPoseAuLieu } from '../data/schemas/grammaire/valeurs/enums';
import { MINUTES_PER_DAY, minutesDeCalendrier } from '../engine/clock';
import { entreeDeRefus } from '../engine/journal';
import type { OpsCtx } from '../engine/ops/contexte';
import { finDeSaison } from '../engine/travelStages';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import { porteurDuFlow } from './compagnies';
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

/** Les états en cours du lieu `lieu`, nommés, et la minute où finit chacun. RM 48 l.67 ; LDB 48 l.708 ; LDB 49 l.20 ; ADE3 64 l.21 */
export const etatsPosesDuLieu = ({ etatsPosesDesLieux, gameTime }: Pick<Jeu, 'etatsPosesDesLieux' | 'gameTime'>, lieu: IdDeLieu): { etat: EtatPoseAuLieu; nom: string; jusqua: number }[] =>
  etatPoseAuLieuSchema.options.flatMap((etat) => {
    const jusqua = etatsPosesDesLieux[lieu]?.[etat] ?? 0;
    return jusqua > gameTime ? [{ etat, nom: LIBELLES_DES_ETATS_POSES[etat], jusqua }] : [];
  });

/** L'état `etat` tient-il au lieu `lieu` (`etatsPosesDuLieu`) ? */
export const estPose = (s: Pick<Jeu, 'etatsPosesDesLieux' | 'gameTime'>, lieu: IdDeLieu, etat: EtatPoseAuLieu): boolean =>
  etatsPosesDuLieu(s, lieu).some((e) => e.etat === etat);

/** Les états que `etat` lève en se posant. LDB 48 l.708 ; LDB 49 l.20 */
const LEVE: Partial<Record<EtatPoseAuLieu, EtatPoseAuLieu>> = { 'eau-saine': 'eau-croupie', 'eau-croupie': 'eau-saine' };

/** Ce que la terre du lieu `lieu` fait de sa récolte : garantie, quoi que la terre ait subi, ou perdue ; `undefined`, rien. RM 48 l.67 */
export function recolteDuLieu(s: Pick<Jeu, 'etatsPosesDesLieux' | 'gameTime'>, lieu: IdDeLieu): 'garantie' | 'perdue' | undefined {
  if (estPose(s, lieu, 'garantie')) return 'garantie';
  return estPose(s, lieu, 'pourrie') || estPose(s, lieu, 'sterile') ? 'perdue' : undefined;
}

/** L'eau du lieu `lieu` se boit-elle : saine, quoi qu'il en manque au pays, ou croupie ; `undefined`, rien de posé. LDB 48 l.708 ; LDB 49 l.20 */
export const eauDuLieu = (s: Pick<Jeu, 'etatsPosesDesLieux' | 'gameTime'>, lieu: IdDeLieu): boolean | undefined =>
  (estPose(s, lieu, 'eau-saine') ? true : estPose(s, lieu, 'eau-croupie') ? false : undefined);

/** Le crochet d'`applyOps` qui JOUE l'op `poserLEtatDuLieu` (`OpsCtx.onEtatDuLieu`), au lieu de la compagnie de sa cible (`porteurDuFlow`) : la plus longue des échéances d'un même état tient, et l'état
 *  contraire se lève (`LEVE`). */
export function crochetDeLEtatDuLieu(get: Get, set: Set): Required<Pick<OpsCtx, 'onEtatDuLieu'>> {
  return {
    onEtatDuLieu: ({ etatDuLieu: posee, duration: { unite } }, n, cible) => {
      const { gameTime, catalogue } = get();
      const compagnie = porteurDuFlow(get(), cible.id)?.compagnie;
      const refus = refusDeLEtatDuLieu(get(), compagnie);
      const lieu = lieuDuFret(get(), compagnie);
      if (refus || lieu === undefined) return refus ? [entreeDeRefus(refus)] : [];
      const jusqua = unite === 'saisons' ? finDeSaison(gameTime, n, catalogue) : gameTime + (unite === 'jours' ? n * MINUTES_PER_DAY : minutesDeCalendrier(gameTime, 'years', n, catalogue));
      ecrireAuLieu(get, set, 'etatsPosesDesLieux', lieu, (etats) => {
        const { [LEVE[posee] ?? posee]: _leve, ...autres } = etats ?? {};
        return { ...autres, [posee]: Math.max(etats?.[posee] ?? 0, jusqua) };
      });
      return [entreeDeLEtat(get(), `pose.${posee}`, lieu)];
    },
  };
}
