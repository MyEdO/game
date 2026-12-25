/**
 * Schéma de `stations.json` — catalogue des stations à bord de tout véhicule, et seule cible de
 * `ShipCrewHit.crewTarget.stations` (`grammaire/mecanique.ts`).
 *
 * Une entrée par présence que les livres nomment : `pont` (`MDG 13 l.730`, `MSRC 07 l.78`), `greement`
 * (`MDG 13 l.714`), `nid-de-pie` (`MDG 13 l.680`, `MDG 12 l.303`), `avirons` (`MDG 13 l.751`,
 * `MSRC 07 l.82`), `cale` (`MSRC 07 l.94`), `machines` (`MDG 12 l.311`, `MSRC 12 l.255-260`),
 * `conduite` (`SWC 05 l.99`), `attelage` (`SWC 05 l.161`), `locomotion`, `chaudiere` et `tir` (`EW 16 l.17-31`),
 * `trappe` (`EW 19 l.11-15`), `toit` (`EW 16 l.13`). Une station n'est JAMAIS déduite d'un rôle ni d'une
 * Compétence : elle est tenue sur `Combatant.station`.
 *
 * Une station est ouverte à bord du véhicule qui la déclare (`vehicles.json › stations`), ou de celui
 * dont un Trait naval la donne (`requiresTrait`) : `stationOuverte`, `src/engine/shipCritical.ts`.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { passifsDe, refuserLesDes } from '../grammaire/mecanique';
import { ref } from '../grammaire/ref';
import { deckCoverSchema } from '../grammaire/valeurs';

export const file = 'stations.json';
export const famille = 'entite';

const doc = document(
  'stations',
  famille,
  {
    requiresTrait: ref('navalTrait').optional(),
    passive: passifsDe().optional(),
    cover: deckCoverSchema.optional(),
    /** SWC 05 l.161 */
    posee: z.literal(true).optional(),
  },
  {
    requiresTrait: {
      label: 'Trait naval requis',
      hint: 'Le Trait ou l’Amélioration de navire qui donne la station à son bord',
    },
    passive: { label: 'Effets de la station', hint: 'Ce que la station donne à qui la tient en combat, le temps qu’il la tient' },
    cover: { label: 'Couvert', hint: 'Le couvert de qui tient la station contre les tirs' },
    posee: { label: 'Posée d’avance', hint: 'Elle se donne avec le véhicule : en combat, personne ne la prend ni ne la quitte de soi-même' },
  },
  {
    codex: { keys: ['stations'] },
    edit: { dataset: 'stations' },
  },
  { exiges: ['desc'], affinerEntree: (entree) => entree.superRefine((v, ctx) => refuserLesDes((v as { passive?: unknown[] }).passive, ctx, 'passive')) },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
