/**
 * Schéma de `accords.json` — les ACCORDS que deux factions, ou une faction et la compagnie d'un joueur, passent entre elles
 * (MyEdO/game#7712) : le cran qu'un accord tient, celui où sa trahison fait tomber, l'entente qu'il demande, ce qu'il coûte et ce
 * qu'il ouvre (`engine/accords.ts`, `noyau/accords.ts`). LDB 54 l.84-86 ; MCLB 06 l.34 ; ACE 03 l.11 ; MSR 10 l.243
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { direSchema, mariageSchema, redevableSchema, scoreDEntente } from '../../grammaire/accord';
import { attitudeSchema } from '../../grammaire/faction';
import { favorLevelSchema } from '../../grammaire/valeurs/recolte';

export const file = 'accords.json';
export const famille = 'entite';

const doc = document(
  'accords',
  famille,
  {
    dit: direSchema,
    cran: attitudeSchema,
    rupture: attitudeSchema,
    entente: scoreDEntente,
    semaines: z.number().int().min(1).optional(),
    troupes: z.literal(true).optional(),
    faveur: favorLevelSchema.optional(),
    redevable: redevableSchema.optional(),
    loue: z.literal(true).optional(),
    mariage: mariageSchema.optional(),
    fief: z.literal(true).optional(),
  },
  {
    dit: { label: 'Se dit' },
    cran: { label: 'Relation', hint: 'Ce que chacune est pour l’autre tant que l’accord court, au moins' },
    rupture: { label: 'Trahi', hint: 'Ce que chacune devient pour l’autre, au plus, quand l’une trahit' },
    entente: { label: 'Entente demandée', hint: 'Ce que doit penser de l’autre celle à qui on le propose' },
    semaines: { label: 'Durée (semaines)', hint: 'Vide : sans terme' },
    troupes: { label: 'Entre gens de guerre', hint: 'Une compagnie ne le passe que si elle mène des hommes en nombre' },
    faveur: { label: 'Faveur', hint: 'Celle qu’on peut promettre à qui vient de le refuser ; vide : rien ne l’y décide' },
    redevable: { label: 'Dû', hint: 'Vide : ni l’une ni l’autre ne doit rien' },
    loue: { label: 'Louage', hint: 'La première, en guerre, paie la solde de la seconde, qui se bat pour elle' },
    mariage: { label: 'Mariage', hint: 'Unit deux maisons, ou une maison et un aventurier' },
    fief: { label: 'Fief', hint: 'La première entre au service de la seconde, qui lui remet un lieu' },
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
