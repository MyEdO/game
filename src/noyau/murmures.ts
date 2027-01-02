/**
 * LES SOMBRES MURMURES (règle optionnelle `sombres-murmures`) : la Corruption d'un héros lui souffle une trahison, et qui la commet
 * s'en allège d'un Point. Trois occasions : un tir manqué (`combat/murmuresDuTir.ts`), le guet du camp (`campDuTrajet.ts`), des fuyards
 * (`poursuiteDuCombat.ts`). LDB 19 l.99-105
 */
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Applique } from '../engine/faits';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import { jetSurfaced } from './sieges';

/** La règle optionnelle des murmures, et ce que retient d'eux le jour de qui les a entendus (`Combatant.premiersDuJour`). */
export const SOMBRES_MURMURES = 'sombres-murmures';

/** Ce que coûte à sa Corruption la trahison d'un héros. LDB 19 l.99 */
const POINTS_DE_LA_TRAHISON = 1;

/** Les murmures parlent-ils à `c` : corrompu, tenu par un joueur, et aucun entendu de ce jour. Valeur maison. PUR. LDB 19 l.99 */
export const entendLesMurmures = (s: Jeu & { catalogue: Catalogue }, c: Combatant): boolean =>
  regleActive(SOMBRES_MURMURES, s.catalogue) === true && (c.corruption ?? 0) > 0 && !c.premiersDuJour?.includes(SOMBRES_MURMURES) && jetSurfaced(s, c);

/** `c` a entendu les murmures de ce jour, qu'il leur cède ou non. */
export function entendre(c: Combatant): void {
  c.premiersDuJour = [...(c.premiersDuJour ?? []), SOMBRES_MURMURES];
}

/** `c` cède à la voix : sa trahison lui ôte un Point de Corruption. LDB 19 l.99 */
export function cederAuxMurmures(get: Get, c: Combatant): Applique {
  return applyOps(c, [{ op: 'corruption', amount: -POINTS_DE_LA_TRAHISON }], {
    catalogue: get().catalogue, idNeuf: get().forgerUnId, auteurId: c.id, source: { kind: 'regle', id: SOMBRES_MURMURES },
  });
}
