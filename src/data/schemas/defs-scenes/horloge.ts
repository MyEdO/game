/** L'effet de scène qui avance l'horloge du monde ; l'union `Effect` le compose (`effets.ts`). */
import { z } from 'zod';
import { nommerChamps } from '../grammaire/meta';
import { idDe } from '../grammaire/ref';

/** Règle l'horloge par SAUT EN AVANT (le temps ne recule jamais) : sur une `phase` de la journée
 *  (« passe à l'aube/…/nuit »), sur une heure précise (`heure`[`:minute`]), ou d'une durée (`dans`, en
 *  minutes) — une seule des trois. Le choix est porté ici : `minute` n'a de sens qu'avec `heure`. */
export const setTimeSchema = nommerChamps(z
  .strictObject({
    type: z.literal('setTime'),
    phase: idDe('phaseDuJour').optional(),
    heure: z.number().optional(),
    minute: z.number().optional(),
    dans: z.int().min(1).optional(),
  })
  .superRefine((v, ctx) => {
    const parPhase = v.phase !== undefined;
    const parHeure = v.heure !== undefined;
    if ([parPhase, parHeure, v.dans !== undefined].filter(Boolean).length !== 1) {
      ctx.addIssue({
        code: 'custom',
        message: "setTime : exactement l'un de `phase`, `heure` ou `dans`",
        path: parPhase ? ['heure'] : ['phase'],
      });
    }
    if (v.minute !== undefined && !parHeure) {
      ctx.addIssue({ code: 'custom', message: 'setTime : `minute` ne se pose qu\'avec `heure`', path: ['minute'] });
    }
  }), { type: { label: "type"  }, phase: { label: "phase", texte: { regime: "technique" } }, heure: { label: "heure" }, minute: { label: "minute" }, dans: { label: "durée en minutes" } });
