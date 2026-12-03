/**
 * Registre des Traits de créature (LDB 85) — DÉRIVÉ du catalogue de la partie. La mécanique (passive,
 * effects, grantsManeuvers, capabilities) vit dans `traits.json`, lue PAR ID. `TRAITS` porte seulement le libellé d'affichage
 * (`{ key }`) ; ses ids sont EXACTEMENT ceux de `traits.json` (« traits du registre »).
 * Les helpers de `dispatch.ts` lisent `TRAITS` ; spawn/combat/IA les appellent aux moments de jeu.
 */
import type { TraitDef } from './types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../../lib/memoParIdentite';

export type { TraitDef } from './types';

/** Table des traits. Clé = `id` STABLE (slug du libellé canonique) — indépendant de la langue.
 *  Le `key`/libellé reste pour l'affichage. Dérivée 1:1 de `traits.json`. */
const registreDesTraits = memoParIdentite((cat: Catalogue): Record<string, TraitDef> =>
  Object.fromEntries(collectionDuCatalogue('traits', cat).map((t) => [t.id, { key: t.label }])),
);

export const TRAITS = (cat: Catalogue = catalogueDuProcessus()): Record<string, TraitDef> => registreDesTraits(cat);
