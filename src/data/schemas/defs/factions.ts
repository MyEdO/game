/**
 * Schéma de `factions.json` — les factions du monde (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.4) :
 * ce qu'une faction pense d'une autre (`relations`, lues dans un seul sens), désignées par `ref('faction')`, et les Groupes
 * qu'elle accorde à ses membres (`grantGroups`, `groupesDe`, MyEdO/game#5513).
 */
import { document } from '../grammaire/document';
import { listeCle } from '../grammaire/collection-cle';
import { relationSchema } from '../grammaire/faction';
import { refs } from '../grammaire/ref';
import { DECLARABLE_PAR_UN_PORTEUR } from '../grammaire/sousListes';

export const file = 'factions.json';
export const famille = 'entite';

const doc = document(
  'factions',
  famille,
  {
    relations: listeCle(relationSchema, { nom: 'faction', de: (r) => r.faction?.id }).optional(),
    /** Ids de `groups.json` accordés à tout membre de cette faction (`groupesDe`). Absent = la faction n'ouvre aucun
     *  Groupe d'appartenance. */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
  },
  {
    relations: { label: 'Relations', inverseCodex: true, hint: 'Ce que la faction pense d’autres factions ; une faction absente est neutre' },
    grantGroups: { label: 'Groupes accordés', hint: 'Groupes d’appartenance accordés à tout membre de cette faction' },
  },
  {
    codex: { keys: ['factions'] },
    edit: { dataset: 'factions' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
