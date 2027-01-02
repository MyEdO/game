/**
 * Schéma de `stations.json` — catalogue des stations à bord de tout véhicule, et seule cible de
 * `ShipCrewHit.crewTarget.stations` (`grammaire/mecanique/`).
 *
 * Une entrée par présence que les livres nomment : `pont` (`MDG 70 l.77`, `MSRC 29 l.35`), `greement`
 * (`MDG 70 l.62`), `nid-de-pie` (`MDG 70 l.29`, `MDG 56 l.107`), `avirons` (`MDG 70 l.97`,
 * `MSRC 29 l.39`), `cale` (`MSRC 29 l.51`), `machines` (`MDG 56 l.115`, `MSRC 39 l.248-253`),
 * `conduite` (`SWC 05 l.99`), `attelage` (`SWC 05 l.161`), `locomotion`, `chaudiere` et `tir` (`EW 16 l.17-31`), `tourelle` (`EW 19 l.5-9`),
 * `trappe` (`EW 19 l.11-15`), `toit` (`EW 16 l.13`), `plate-forme` (`SWC 05 l.153-157`),
 * `passager` (`EDOC 044 l.23`). Une station n'est JAMAIS déduite d'un rôle ni d'une Compétence : elle est tenue sur
 * `Combatant.station`.
 *
 * Une station est ouverte à bord du véhicule qui la déclare (`vehicles.json › stations`), ou de celui
 * dont un Trait naval la donne (`requiresTrait`) : `stationOuverte`, `src/engine/shipCritical.ts`.
 */
import { z } from 'zod';
import { estRegleAUneRangee } from '../../../../engine/ruleRefs';
import { document } from '../../grammaire/document';
import { passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { refuserLesDes } from '../../grammaire/mecanique/valeursDOp';
import { ref, refs } from '../../grammaire/ref';
import { deckCoverSchema } from '../../grammaire/valeurs/combat';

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
    /** SWC 05 l.157 */
    rule: ref('regle').optional(),
    /** SWC 05 l.95, l.165 */
    perdueSous: refs('etat', { min: 1 }).optional(),
  },
  {
    requiresTrait: {
      label: 'Trait naval requis',
      hint: 'Le Trait ou l’Amélioration de navire qui donne la station à son bord',
    },
    passive: { label: 'Effets de la station', hint: 'Ce que la station donne à qui la tient en combat, le temps qu’il la tient' },
    cover: { label: 'Couvert', hint: 'Le couvert de qui tient la station contre les tirs' },
    posee: { label: 'Posée d’avance', hint: 'Elle se donne avec le véhicule : en combat, personne ne la prend ni ne la quitte de soi-même' },
    rule: { label: 'Règle donnée à bord', hint: 'La règle chiffrée, à une seule rangée, que la station donne à tous les gens du véhicule en mêlée contre plus petit que lui', inverseCodex: true },
    perdueSous: { label: 'Perdue sous', hint: 'Les États, de qui est à bord ou de la coque, sous lesquels la règle ne joue plus', inverseCodex: true },
  },
  {
    codex: { keys: ['stations'] },
    edit: { dataset: 'stations' },
  },
  {
    exiges: ['desc'],
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const { passive, rule: regle, perdueSous } = v as { passive?: unknown[]; rule?: { id: string }; perdueSous?: string[] };
      refuserLesDes(passive, ctx, 'passive');
      if (regle && !estRegleAUneRangee(regle.id)) ctx.addIssue({ code: 'custom', path: ['rule'], message: `la règle « ${regle.id} » doit être une règle chiffrée à une seule rangée (RANGEES_DE_REGLE).` });
      if (perdueSous && !regle) ctx.addIssue({ code: 'custom', path: ['perdueSous'], message: 'aucune règle à perdre : `perdueSous` accompagne `rule`.' });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
