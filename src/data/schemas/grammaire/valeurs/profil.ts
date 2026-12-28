import { nommerChamps, nommerNoeud, libelleDeValeur } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
import { structureDuDomaine } from '../interne/domaine';
import { CHAR_LABELS } from '../../../../engine/types';
import { marquerProduit } from '../interne/produits';
import { enumNomme } from './enums';

/**
 * `CharKey` (`src/engine/types.ts`) — les 10 Caractéristiques. Réf récurrente (Conditions `compare`,
 * `Formula.bonusOf`/`charOf`, `FlowTest.characteristic`, `AdvancementRef`…) — porte UNIQUE des defs qui
 * nomment une Caractéristique (`domains`/`maneuvers`/`qualities`/`talents`/`etats`/`spells`/`species`/
 * `careerLevels`…).
 */
export const charKeySchema = enumNomme(CHAR_LABELS);

/** Une Caractéristique et sa valeur IMPRIMÉE (`OptionalSwap['grant']`, `src/engine/statEntry.ts`) : l'octroi d'une
 *  variante « swap » (ZI 1 l.251). */
export const caracteristiqueChiffreeSchema = nommerChamps(
  z.strictObject({ characteristic: charKeySchema, value: nommerNoeud(z.number(), { nom: 'valeur' }) }),
  { characteristic: { label: 'caractéristique' }, value: { label: 'valeur' } },
);

/**
 * Clés d'un PROFIL chiffré : les 10 Caractéristiques ∪ `M` (Déplacement) ∪ `B` (Blessures) — la
 * graphie de `CustomStatblock.char` (`src/engine/statblock.ts`) et des profils de créature. `M` et `B`
 * ne sont pas des Caractéristiques à jet : ils n'entrent donc pas dans `charKeySchema`, dont ils
 * fausseraient toutes les autres portes (Conditions, `Formula.bonusOf`, `FlowTest`…).
 */
export const charStatKeySchema = enumNomme({ ...CHAR_LABELS, M: 'Mouvement', B: 'Blessures' });

/**
 * Un PROFIL chiffré (`CustomStatblock.char`, `Creature.char`) : clés FERMÉES sur `charStatKeySchema`,
 * chacune facultative. Écrit en objet à champs optionnels, jamais en `z.record` : `z.record(z.enum, …)`
 * est EXHAUSTIF en zod 4 (il exigerait les 12 clés), et `z.record(z.string(), …)` accepterait toute clé.
 */
export function profilChiffreSchema<V extends z.ZodType>(valeur: V) {
  return marquerProduit(nommerChamps(z.strictObject(
    tableTotale(charStatKeySchema.options, () => valeur.optional()),
  ), tableTotale(charStatKeySchema.options, cle => ({ label: libelleDeValeur(charStatKeySchema, cle) }))), 'profilChiffreSchema', 'profil');
}

/** `SizeCategory` (`src/engine/size.ts`) — CANON de la Taille (LDB 85), porte UNIQUE des defs qui
 *  nomment une catégorie (`trappings.sizeFor`, `CustomStatblock.size`). */
export const sizeCategorySchema = enumNomme({
  minuscule: 'Minuscule',
  tresPetite: 'Très petite',
  petite: 'Petite',
  moyenne: 'Moyenne',
  grande: 'Grande',
  enorme: 'Énorme',
  monstrueuse: 'Monstrueuse',
});

/** La VALEUR en PX d'une entrée à Indice : sa `base`, et `parPoint` par point d'Indice (`valeurDuCombattant`,
 *  `noyau/valeurDuCombattant.ts`). MyEdO/game#6609 */
export const valeurParIndiceSchema = structureDuDomaine(nommerChamps(z.strictObject({ base: z.number().int(), parPoint: z.number().int().optional() }), {
  base: { label: 'Base', hint: 'PX de l’entrée portée' },
  parPoint: { label: 'Par point d’Indice', hint: 'PX ajoutés par point d’Indice, au-delà du Bonus de Force pour un Indice BF inclus ; négatif quand un Indice plus bas vaut plus' },
}), { raison: 'la valeur d’un Trait : seuls les Traits portent un Indice qui se chiffre en PX', ticket: 6609 });
