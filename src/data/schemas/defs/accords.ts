/**
 * Schéma de `accords.json` — les ACCORDS que deux factions, ou une faction et la compagnie d'un joueur, passent entre elles
 * (MyEdO/game#7712) : le cran qu'un accord tient, celui où sa trahison fait tomber, l'entente qu'il demande, ce qu'il coûte et ce
 * qu'il ouvre (`engine/accords.ts`, `noyau/accords.ts`). LDB 54 l.84-86 ; MCLB 06 l.34 ; ACE 03 l.11 ; MSR 10 l.243
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { fiefSchema, mariageSchema, redevableSchema, scoreDEntente } from '../grammaire/accord';
import { attitudeSchema } from '../grammaire/faction';

export const file = 'accords.json';
export const famille = 'entite';

const doc = document(
  'accords',
  famille,
  {
    cran: attitudeSchema,
    rupture: attitudeSchema,
    entente: scoreDEntente,
    semaines: z.number().int().min(1).optional(),
    redevable: redevableSchema.optional(),
    mariage: mariageSchema.optional(),
    fief: fiefSchema.optional(),
  },
  {
    cran: { label: 'Relation', hint: 'Ce que chacune est pour l’autre tant que l’accord court, au moins' },
    rupture: { label: 'Trahi', hint: 'Ce que chacune devient pour l’autre, au plus, quand l’une trahit' },
    entente: { label: 'Entente demandée', hint: 'Ce que doit penser de l’autre celle à qui on le propose' },
    semaines: { label: 'Durée (semaines)', hint: 'Vide : sans terme' },
    redevable: { label: 'Dû', hint: 'Vide : ni l’une ni l’autre ne doit rien' },
    mariage: { label: 'Mariage', hint: 'Unit deux maisons, ou une maison et un aventurier' },
    fief: { label: 'Fief', hint: 'La redevable entre au service de l’autre, qui peut lui remettre un lieu' },
  },
  {
    codex: { keys: ['accords'] },
    edit: { dataset: 'accords' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
