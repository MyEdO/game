import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { Jeu } from './etat';
import type { MerchantState } from './etalDuMarchand';
import type { SceneEntity } from './monde/scene';

/** Entité de scène du marchand ouvert (porteuse de ses surcharges de Marché, #93). */
export function entiteDuMarchand(s: Jeu, m: MerchantState): SceneEntity | undefined {
  return s.scene?.entities.find((e) => e.id === m.entityId);
}

/** Ce que l'étal `m` recherche : à sa surcharge de scène, sinon à son archétype. */
export const acheteurDeLEtal = (s: Jeu | undefined, m: MerchantState, cat: Catalogue) => (s && entiteDuMarchand(s, m)?.merchant?.acheteur) ?? entreeDe('merchants', m.archetype, cat)?.acheteur;

/** Combien de fois sa valeur l'étal `m` paie l'objet de fiche `t` : le plus fort facteur de ses métiers, un sans préférence. Lustria 85 l.7 */
export function facteurDePreference(s: Jeu | undefined, m: MerchantState, t: TrappingData | undefined, cat: Catalogue): number {
  const metiers = acheteurDeLEtal(s, m, cat)?.metiers;
  return (t?.acheteursPreferes ?? []).reduce((n, p) => (metiers?.some((x) => x === p.acheteur) ? Math.max(n, p.facteur) : n), 1);
}
