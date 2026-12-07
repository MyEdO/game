import { findTalentById, talents } from '../../data';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { RegleOptionnelleId } from '../policy';

/** La variante d'un talent gatée par une règle optionnelle (`when.rule`) ; une variante gatée par le seul cœur de la
 *  partie n'en est pas une (deux variantes co-activables sont refusées par `src/data/variants-integrity.test.ts`). */
const varianteReglee = (id: string) => findTalentById(id)!.variants?.find((v) => v.when.rule !== undefined);

/** Les talents du catalogue qui portent une variante gatée par une règle optionnelle — DÉRIVÉ (une curation qui en
 *  ajoute un entre dans les preuves qui le lisent, quelle que soit sa règle). */
export const PORTEURS_DE_VARIANTE_REGLEE = talents.filter((t) => varianteReglee(t.id)).map((t) => t.id).sort();

/** Règle optionnelle qui gate la variante réglée d'un porteur, LUE dans la donnée — jamais un id de règle écrit en dur
 *  dans la preuve. */
export const ruleOf = (id: string): RegleOptionnelleId => varianteReglee(id)!.when.rule!;

/** Le talent `id` sous sa forme EFFECTIVE, celle que lit le moteur : l'entrée du catalogue du processus (`composer`). */
export const talentEffectif = (id: string) => entreeDe('talents', id, catalogueDuProcessus())!;
