/** La désignation d'un acteur dans une donnée d'auteur (`ActeurDeScene`) : ses constructeurs, et sa lecture dans la partie. #5403 */
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import type { ActeurDeScene, EmplacementDuGroupe } from '../../data/schemas/defs-scenes/communs';
import type { SceneEntity } from './scene';

/** Les personnages de la scène `ids`, désignés. */
export const personnagesDeScene = (...ids: readonly string[]): ActeurDeScene[] => ids.map((id) => ({ kind: 'entite', entityId: { id } }));

/** Les emplacements du groupe `rangs`, désignés. */
export const emplacementsDuGroupe = (...rangs: readonly number[]): EmplacementDuGroupe[] => rangs.map((rang) => ({ kind: 'groupe', rang }));

/** Le héros de `groupe` à l'emplacement `rang`, `undefined` si nul ne le tient : LA lecture d'un emplacement. */
export const herosALEmplacement = <H>(groupe: readonly H[], { rang }: EmplacementDuGroupe): H | undefined => groupe[rang - 1];

/** L'id en jeu de l'acteur `a`, `undefined` à un emplacement que nul ne tient dans `groupe`. */
export const idDeLActeur = (groupe: readonly { id: string }[], a: ActeurDeScene): string | undefined =>
  (a.kind === 'groupe' ? herosALEmplacement(groupe, a)?.id : a.entityId.id);

/** Les ids en jeu des `acteurs`, dans leur ordre, les emplacements que nul ne tient dans `groupe` laissés. */
export const idsDesActeurs = (groupe: readonly { id: string }[], acteurs: readonly ActeurDeScene[] = []): string[] => acteurs.flatMap((a) => idDeLActeur(groupe, a) ?? []);

/** `a` et `b` désignent-ils le même acteur ? */
export const memeActeur = (a: ActeurDeScene, b: ActeurDeScene): boolean =>
  (a.kind === 'groupe' ? b.kind === 'groupe' && a.rang === b.rang : b.kind === 'entite' && a.entityId.id === b.entityId.id);

/** Libellé d'AFFICHAGE d'un emplacement du groupe — un seul, partagé par le champ d'authoring et
 *  par les messages du validateur : l'auteur lit le même mot des deux côtés. */
export const labelEmplacement = (rang: number): PlayerText => t('compo.emplacementDuGroupe', { rang });

/** Les acteurs qu'un document offre à désigner, chacun à son nom : les `personnages`, nommés par `nommer`, puis les emplacements
 *  du groupe, de « Héros 1 » au rang qui suit le plus haut que `tenus` désigne : le document ne connaît pas le jeu qui le
 *  jouera (#5250). */
export const acteursOfferts = <E extends { id: string }, N>(personnages: readonly E[], tenus: readonly ActeurDeScene[], nommer: (e: E) => N): { acteur: ActeurDeScene; nom: N | PlayerText }[] => [
  ...personnages.map((e) => ({ acteur: personnagesDeScene(e.id)[0], nom: nommer(e) })),
  ...emplacementsDuGroupe(...Array.from({ length: Math.max(0, ...tenus.map((a) => (a.kind === 'groupe' ? a.rang : 0))) + 1 }, (_, i) => i + 1))
    .map((acteur) => ({ acteur, nom: labelEmplacement(acteur.rang) })),
];

/** L'entité `e`, son équipage et ses servants sans les personnages que `absent` désigne. PURE. MyEdO/game#5403 */
export function sansLesAbsents(e: SceneEntity, absent: (id: string) => boolean): SceneEntity {
  const restent = (acteurs: readonly ActeurDeScene[]) => acteurs.filter((a) => a.kind === 'groupe' || !absent(a.entityId.id));
  return e.equipage || e.postes ? {
    ...e,
    ...(e.equipage && { equipage: restent(e.equipage) }),
    ...(e.postes && { postes: e.postes.map((p) => (p.servants ? { ...p, servants: restent(p.servants) } : p)) }),
  } : e;
}
