import { nommerChamps, nommerNoeud, libelleDeValeur } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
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
 *  variante « swap » (ZI 08 l.33). */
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

/** Une valeur d'un profil chiffré. */
export const valeurDeProfilSchema = z.number();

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
export const valeurParIndiceSchema = nommerChamps(z.strictObject({ base: z.number().int(), parPoint: z.number().int().optional() }), {
  base: { label: 'Base', hint: 'PX de l’entrée portée' },
  parPoint: { label: 'Par point d’Indice', hint: 'PX ajoutés par point d’Indice, au-delà du Bonus de Force pour un Indice BF inclus ; négatif quand un Indice plus bas vaut plus' },
});

/** Ce qu'une chose oppose à qui la brise : son Bonus d'Endurance et ses Blessures. LDB 09 l.170-176 ; ADE II 26-29 */
export const soliditeSchema = nommerChamps(z.strictObject({ BE: z.int().min(0), B: z.int().min(1) }), { BE: { label: 'Bonus d’Endurance' }, B: { label: 'Blessures' } });
