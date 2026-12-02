/**
 * Schéma de `plans-de-carriere.json` — le plan de carrière d'un archétype (MyEdO/game#5600) : par niveau de carrière
 * (CRB 048 l.45), les Talents, Compétences et Caractéristiques qu'un héros de la carrière `carriere` vise. Valeur maison,
 * aucun folio : `maison` exigée, provenance exclusive. Le plan par défaut d'une carrière porte l'id de la carrière.
 *
 * Chaque élément d'une liste est UN PAS du plan : un Talent, un rang de plus (le même Talent deux fois vise le rang 2) ;
 * une Compétence ou une Caractéristique, +5 Augmentations de plus (CRB 045 l.15). La cible d'un achat au niveau n est le
 * cumul de ses occurrences aux niveaux ≤ n. Un Talent ou une Compétence sans `spec` vaut toute spécialisation offerte.
 * Ordre du plan : par niveau croissant, les Talents, puis les Compétences, puis les Caractéristiques, chacun dans
 * l'ordre de sa liste. Un niveau absent d'un record n'y vise rien.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { ref, refOuSpec } from '../grammaire/ref';
import { charKeySchema, enumNomme } from '../grammaire/valeurs';

export const file = 'plans-de-carriere.json';
export const famille = 'entite';

const niveauSchema = enumNomme({ '1': 'Niveau 1', '2': 'Niveau 2', '3': 'Niveau 3', '4': 'Niveau 4' });
const parNiveau = <T extends z.ZodType>(pas: T) => z.partialRecord(niveauSchema, z.array(pas).min(1));

const doc = document(
  'plansDeCarriere',
  famille,
  {
    carriere: ref('career'),
    talents: parNiveau(refOuSpec('talent')),
    competences: parNiveau(refOuSpec('skill')),
    caracteristiques: parNiveau(charKeySchema),
  },
  {
    carriere: { label: 'Carrière', hint: 'Carrière que suit le plan' },
    talents: { label: 'Talents', hint: 'Par niveau, un rang de plus par occurrence ; sans spécialisation : toute spécialisation offerte' },
    competences: { label: 'Compétences', hint: 'Par niveau, +5 Augmentations par occurrence ; sans spécialisation : toute spécialisation offerte' },
    caracteristiques: { label: 'Caractéristiques', hint: 'Par niveau, +5 Augmentations par occurrence' },
  },
  {
    codex: { keys: ['plansDeCarriere'] },
    edit: { dataset: 'plansDeCarriere' },
  },
  {
    exiges: ['maison'],
    provenanceExclusive: true,
    affinerEntree: (entree) =>
      entree.refine(
        (v) => ['talents', 'competences', 'caracteristiques'].some((k) => Object.keys(v[k] as object).length > 0),
        { message: 'plans-de-carriere.json : un plan vise au moins un pas (Talent, Compétence ou Caractéristique).' },
      ),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
