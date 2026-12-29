/**
 * LES PALIERS D'UNE CROISSANCE (MyEdO/game#5480, `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : ce que déclare une
 * croissance de `croissances.json`, chaque palier relevant la Taille ou la Richesse du lieu qui l'atteint, son prérequis
 * évalué au lieu (`tailleDuLieu`, `richesseDuLieu`, `src/noyau/worldMap.ts`). Lustria 86 l.64
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { conditionCondCtxSchema } from './campagne';
import { sourceRefSchema } from './valeurs/source';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { richesseDuLieuSchema } from '../defs-scenes/worldmap';
import { tailleDuLieuSchema } from './lieu';

/** L'admission du palier : `croissances.json` seul le compose. */
const ADMISSION = { raison: 'les paliers d’une croissance : seul le catalogue des croissances (`croissances.json`) les déclare', ticket: 5480 };

/** Un palier d'une croissance : la Taille ou la Richesse, exactement l'une des deux, que prend le lieu dont le prérequis
 *  est vrai, et sa provenance. */
const palierDeCroissanceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  taille: tailleDuLieuSchema.optional(),
  richesse: richesseDuLieuSchema.optional(),
  prerequis: conditionCondCtxSchema,
  source: sourceRefSchema,
}).superRefine((palier, ctx) => {
  if ((palier.taille === undefined) === (palier.richesse === undefined))
    ctx.addIssue({ code: 'custom', path: ['taille'], message: 'un palier relève la taille ou la richesse du lieu : posez exactement l’une des deux.' });
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, taille: { label: 'taille' }, richesse: { label: 'richesse' }, prerequis: { label: 'prérequis' }, source: { label: 'source' } }), ADMISSION);
export type PalierDeCroissance = z.output<typeof palierDeCroissanceSchema>;

/** Les paliers d'une croissance, au moins un. */
export const paliersDeCroissanceSchema = listeCle(palierDeCroissanceSchema, 'id', { min: { taille: 1, message: 'une croissance déclare au moins un palier.' } });
