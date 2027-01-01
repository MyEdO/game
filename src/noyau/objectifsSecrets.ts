/** Les OBJECTIFS SECRETS (`Objective.secret`) : qui les voit, et la partie telle que la reçoit un siège de la table. MyEdO/game#5278 */
import { EMPTY_FLOW } from '../engine/flowCore';
import { tableTotale } from '../lib/tableTotale';
import type { Jeu } from './etat';
import type { Objective } from './etatDeBataille';
import type { OptionPortee } from './noeudDeChoix';
import type { PendingCascade } from './pendings/cascade';
import { placeDuHeros } from './compagnies';
import { serieDuVote } from './effets/flux';
import { PORTEURS_DE_GESTE } from './effets/gesteHorsCascade';
import { siegeDuHeros } from './sieges';

/** Le siège du héros `id`, où qu'il soit placé (`placeDuHeros`). PUR. */
const siegeDuPlace = (s: Jeu, id: string): number => siegeDuHeros(s.net, placeDuHeros(s, id)?.heros ?? { id });

/** Les objectifs de `objectifs` que voit le siège `siege` : le secret d'un héros n'est vu que du sien. Lecture UNIQUE du secret. PUR. */
export const objectifsEnVue = <O extends Objective>(s: Jeu, siege: number, objectifs: readonly O[]): O[] =>
  objectifs.filter(({ secret, porteur }) => !secret || !porteur || !('heros' in porteur) || siegeDuPlace(s, porteur.heros) === siege);

/** `v` pose-t-il un objectif secret : l'Effet lui-même, ou le nœud de Flow qui le joue ? PUR. */
const poseUnSecret = (v: object): boolean => {
  const effet = 'kind' in v && v.kind === 'effet' && 'effet' in v ? v.effet : v;
  return !!effet && typeof effet === 'object' && 'type' in effet && effet.type === 'setObjective' && 'secret' in effet && !!effet.secret;
};

/** `v` sans ce qui y pose un objectif secret, les options offertes à tous exceptées (`CascadeStepMeta.optionsDuChoix`) : aucun siège
 *  ne joue la suite de l'hôte. Sans secret, `v` lui-même. PUR. */
function sansLesPoses<T>(v: T): T {
  if (!v || typeof v !== 'object') return v;
  if (Array.isArray(v)) {
    const reste = v.filter((x) => !x || typeof x !== 'object' || !poseUnSecret(x)).map((x) => sansLesPoses(x));
    return reste.length === v.length && reste.every((x, i) => x === v[i]) ? v : reste as T;
  }
  if (poseUnSecret(v)) return EMPTY_FLOW as T;
  const champs = Object.entries(v).map(([cle, x]) => [cle, x, cle === 'optionsDuChoix' ? x : sansLesPoses(x)] as const);
  return champs.every(([, avant, apres]) => avant === apres) ? v : Object.fromEntries(champs.map(([cle, , apres]) => [cle, apres])) as T;
}

/** La séquence `pc` pour le siège `siege` : le choix d'un héros d'un autre siège y est tu quand une option pose un objectif secret. PUR. */
function sequenceEnVue(s: Jeu, siege: number, pc: PendingCascade): PendingCascade {
  const offertes = (e: PendingCascade['participants'][number]): readonly OptionPortee[] =>
    (e.meta?.optionsDuChoix ?? pc.participants.find((x) => x.meta?.optionsDuChoix && x.kind === e.kind && serieDuVote(x) === serieDuVote(e))?.meta?.optionsDuChoix ?? []);
  return {
    ...pc, participants: pc.participants.map((e) => {
      if (e.chosen === undefined || !e.actorId || siegeDuPlace(s, e.actorId) === siege || offertes(e).every(({ flow }) => sansLesPoses(flow) === flow)) return e;
      const { chosen: _tu, ...tue } = e;
      return tue;
    }),
  };
}

/** Ce que l'hôte garde à jouer plus tard, dans une fenêtre, un geste ou une échéance. */
const A_JOUER = ['pendingCascade', 'suspendedCascades', 'serieSubie', 'scheduledEffects', ...PORTEURS_DE_GESTE] as const satisfies readonly (keyof Jeu)[];

/** La partie `etat` telle que la reçoit le siège `siege` de la table : les objectifs qu'il voit (`objectifsEnVue`), à la pile et à
 *  l'archive, les fenêtres sans le choix qui trahirait celui d'un autre, et rien de ce qui en posera un (`sansLesPoses`). PUR. */
export const vueDuSiege = <E extends Jeu>(etat: E, siege: number): E => {
  const vue: E = {
    ...etat,
    objectives: objectifsEnVue(etat, siege, etat.objectives),
    objectifsSoldes: objectifsEnVue(etat, siege, etat.objectifsSoldes),
    pendingCascade: etat.pendingCascade && sequenceEnVue(etat, siege, etat.pendingCascade),
    suspendedCascades: etat.suspendedCascades.map((pc) => sequenceEnVue(etat, siege, pc)),
  };
  return { ...vue, ...tableTotale(A_JOUER, (cle) => sansLesPoses(vue[cle])) };
};
