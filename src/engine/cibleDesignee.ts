/** La cible désignée d'un effet (`ActiveEffect.cible`, `JetonDInversion.cible`) : sa clé stable, et ce qui vaut contre elle.
 *  LDB 23 l.218, l.244 ; CRB 048 l.133, l.212 */
import type { CibleDesignee, CibleNommee } from '../data/schemas/grammaire/cibleDesignee';
import type { ActiveEffect } from './types';

/** La clé stable de la cible `c`, valeur de l'axe `cible` de la composition et suite des drapeaux posés contre elle. */
export const cleDeLaCible = (c: CibleDesignee): string =>
  ('personne' in c ? `personne:${c.personne.scene.id}/${c.personne.entite.id}` : 'lieu' in c ? `lieu:${c.lieu.id}` : `faction:${c.faction.id}`);

/** L'effet `e` est-il l'effet durable `effectId`, posé contre `cible` quand elle est dite ? */
export const estLEffet = (e: Pick<ActiveEffect, 'effectId' | 'cible'>, effectId: string, cible?: CibleNommee): boolean =>
  e.effectId === effectId && (cible === undefined || (e.cible !== undefined && cleDeLaCible(e.cible.designee) === cleDeLaCible(cible.designee)));
