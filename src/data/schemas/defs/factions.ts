/**
 * Schéma de `factions.json` — les factions du monde (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.4) :
 * ce qu'une faction pense d'une autre (`relations`, lues dans un seul sens), désignées par `ref('faction')`, et les Groupes
 * qu'elle accorde à ses membres (`grantGroups`, `groupesDe`, MyEdO/game#5513), son emblème (`embleme`, MyEdO/game#5638) et sa
 * couleur d'affichage (`couleur`, MyEdO/game#5490) ; les espèces et le nombre de membres qu'admet une compagnie de la
 * faction (`especes`, `effectifMax`, `refusDeLaBande`, MyEdO/game#5215).
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { listeCle } from '../grammaire/collection-cle';
import { relationSchema } from '../grammaire/faction';
import { refs } from '../grammaire/ref';
import { DECLARABLE_PAR_UN_PORTEUR } from '../grammaire/sousListes';
import { couleurHexSchema, emblemeSchema } from '../grammaire/valeurs';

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
    /** L'emblème de la faction (`emblemeDe`), porté par ses membres et montré sur la carte. MyEdO/game#5638 */
    embleme: emblemeSchema.optional(),
    /** La couleur d'affichage de la faction : la zone sur la carte d'une région qu'elle tient (`decorDuPlan`). MyEdO/game#5490 */
    couleur: couleurHexSchema.optional(),
    /** Ids de `races.json` admis dans une compagnie de la faction (`admetLEspece`). Absent = toutes. MyEdO/game#5215 */
    especes: refs('race').optional(),
    /** Le nombre de membres vivants d'une compagnie de la faction, réserve comprise (`refusDeLaBande`). Absent = sans
     *  borne. MyEdO/game#5215 */
    effectifMax: z.number().int().positive().optional(),
  },
  {
    relations: { label: 'Relations', inverseCodex: true, hint: 'Ce que la faction pense d’autres factions ; une faction absente est neutre' },
    grantGroups: { label: 'Groupes accordés', hint: 'Groupes d’appartenance accordés à tout membre de cette faction' },
    embleme: { label: 'Emblème', hint: 'Emblème de la garde-robe que portent les membres de la faction' },
    couleur: { label: 'Couleur d’affichage', hint: 'Teinte `#rrggbb` de la zone, sur la carte, de chaque région que tient la faction' },
    especes: { label: 'Espèces admises', hint: 'Peuples qui entrent dans une compagnie de la faction ; absent, tous y entrent' },
    effectifMax: { label: 'Effectif maximal', hint: 'Membres vivants d’une compagnie de la faction, réserve comprise ; absent, sans borne' },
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
