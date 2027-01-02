/**
 * CE QU'UNE PARTIE CHANGE AUX GENS DE SES VILLES : un écart par personne (`EtatDesPostes.habitants`), tenu au lieu où il fut d'abord posé, chaque chose à sa
 * minute ; la ville s'en relit (`villeA`, `monde/ville/changements.ts`). Qui était en armes quitte l'effectif de son poste dans le même geste. MyEdO/game#8169
 */
import type { ChangementDHabitant } from '../data/schemas/grammaire/mecanique/habitant';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { avecLesHommes, troupesDe } from '../engine/effectifs';
import type { EntreeDuJournal } from '../engine/journal';
import type { IdDeLieu } from '../lib/idDeLieu';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { Jeu } from './etat';
import { ecrireAuLieu, entreeDeLEtat } from './etatsDesLieux';
import type { Get, Set } from './flowTypes';
import { ecrireLEffectif, ecrireLesManquants } from './garde';
import type { EcartsDHabitants } from './monde/ville/changements';
import { lieuDeLaScene, placeById } from './worldMap';

const reunis = memoParIdentite((postes: Jeu['postesDesLieux']): EcartsDHabitants => Object.assign({}, ...Object.values(postes).map((p) => p.habitants)));

/** Les écarts des habitants de tous les lieux, la même référence tant que `postesDesLieux` ne change pas. PUR. */
export const ecartsDesHabitants = ({ postesDesLieux }: Pick<Jeu, 'postesDesLieux'>): EcartsDHabitants => reunis(postesDesLieux);

/** Change l'habitant `id` à la minute de la partie, au lieu qui tient déjà son écart, sinon au lieu `lieu`. Un mort ne change plus ; qui est parti l'est
 *  depuis son départ. SEUL écrivain des écarts. */
export function changerLHabitant(get: Get, set: Set, lieu: IdDeLieu, id: string, { fin, ouvrage, logis }: ChangementDHabitant): void {
  const { gameTime: depuis, postesDesLieux } = get();
  if (ecartsDesHabitants(get())[id]?.fin?.mort) return;
  const tenu = (Object.keys(postesDesLieux) as (keyof typeof postesDesLieux)[]).find((l) => postesDesLieux[l].habitants?.[id]) ?? lieu;
  ecrireAuLieu(get, set, 'postesDesLieux', tenu, (postes) => {
    const ecart = postes?.habitants?.[id];
    return { ...postes, habitants: { ...postes?.habitants, [id]: {
      ...ecart,
      ...(fin && { fin: { depuis: ecart?.fin?.depuis ?? depuis, ...(fin === 'mort' && { mort: true as const }) } }),
      ...(ouvrage && { ouvrage: { ...ouvrage, depuis } }),
      ...(logis && { logis: { depuis, ou: logis } }),
    } } };
  });
}

/** Le personnage `id` de la scène `sceneId`, mort, n'est plus de la ville où elle se tient. */
export function perdreUnHabitant(get: Get, set: Set, id: string, sceneId: string): void {
  const lieu = lieuDeLaScene(get().worldMap, sceneId)?.id;
  if (lieu !== undefined) changerLHabitant(get, set, lieu, id, { fin: 'mort' });
}

/** Joue l'op `changerUnHabitant` au lieu `lieu` ; rend les entrées du journal qui la disent, aucune sans lieu ni pour un mort. */
export function jouerLOpDHabitant(get: Get, set: Set, o: Extract<GameOp, { op: 'changerUnHabitant' }>, lieu: IdDeLieu | undefined): EntreeDuJournal[] {
  if (lieu === undefined || ecartsDesHabitants(get())[o.habitant]?.fin?.mort) return [];
  const { fin, ouvrage, logis, poste } = structuredClone(o), ici = ecartsDesHabitants(get())[o.habitant]?.fin === undefined; // #2097
  const homme = poste && ici ? troupesDe(placeById(get().worldMap!, lieu)?.effectif).find((t) => t.poste === poste) : undefined;
  changerLHabitant(get, set, lieu, o.habitant, { fin, ouvrage, logis });
  if (homme) {
    ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, homme, -1));
    if (fin === 'mort') ecrireLesManquants(get, set, lieu, (morts) => avecLesHommes(morts, homme, 1));
  }
  return [...(fin ? [fin] : []), ...(ouvrage ? ['ouvrage' as const] : []), ...(logis ? ['logis' as const] : [])].map((quoi) => entreeDeLEtat(get(), `habitant.${quoi}`, lieu));
}
