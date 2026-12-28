/**
 * Schéma de `croissances.json` — les CROISSANCES d'un lieu (MyEdO/game#5480, plan `docs/plans/2026-12-01-lieu-unique.md`
 * § 3.3) : les paliers où une agglomération relève sa Taille ou sa Richesse, chacun à son prérequis évalué au lieu.
 * Désignée par `ref('croissance')` depuis un lieu de la carte (`MapPlace.croissance`) et la Condition `croissance` ;
 * `partoutSous` : la règle optionnelle sous laquelle elle vaut pour toute agglomération qui n'en déclare aucune
 * (`croissanceDuLieu`) ; `commerce` : la Condition, évaluée au lieu qui la déclare, sans laquelle il ne commerce pas avec
 * l'extérieur (`commerceDuLieu`). Un livre de projet y ajoute ses croissances. Lustria 86 l.5, l.64, l.74
 */
import { document } from '../../grammaire/document';
import { ref } from '../../grammaire/ref';
import { paliersDeCroissanceSchema } from '../../grammaire/croissance';
import { conditionCondCtxSchema } from '../../grammaire/campagne';

export const file = 'croissances.json';
export const famille = 'entite';

const doc = document(
  'croissances',
  famille,
  {
    paliers: paliersDeCroissanceSchema,
    partoutSous: ref('regleOptionnelle').optional(),
    commerce: conditionCondCtxSchema.optional(),
  },
  {
    paliers: { label: 'Paliers', hint: 'La Taille ou la Richesse que prend le lieu quand le prérequis du palier y est vrai' },
    partoutSous: { label: 'Partout sous la règle', hint: 'Sous cette règle optionnelle active, la croissance vaut pour toute agglomération qui n’en déclare aucune' },
    commerce: { label: 'Commerce extérieur', hint: 'La condition, évaluée au lieu qui déclare la croissance, sans laquelle son port et sa halle ne commercent pas ; absente, rien ne les restreint' },
  },
  {
    codex: { keys: ['croissances'] },
    edit: { dataset: 'croissances' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
