/** Le travail des gens d'un lieu (`mass-battle.json#travaux`, `src/noyau/travauxDuLieu.ts`). */
import { z } from 'zod';
import { facteurDuneJaugeDeLieuSchema } from './jauge';
import { nommerChamps } from './meta';
import { lotDeCargaisonSchema } from './mecanique/valeursDOp';
import { ref } from './ref';
import { idDIconeSchema } from './valeurs/enums';
import { maisonSchema, sourceRefSchema } from './valeurs/source';

/** Ce qu'un travail rapporte au lieu de cette croissance : le fret `cargo` au bout de ses journées, qui recommencent, ou le ravitaillement `ravitaillement` tant qu'une
 *  équipe y fait ses journées chaque semaine (`src/noyau/recoltes.ts`). Lustria 86 l.30 ; Lustria 88 l.19 */
const recolteSchema = nommerChamps(z.strictObject({
  croissance: ref('croissance'),
  cargo: lotDeCargaisonSchema.optional(),
  ravitaillement: z.int().positive().optional(),
}).refine((r) => (r.cargo === undefined) !== (r.ravitaillement === undefined), { message: 'une récolte rapporte `cargo` ou `ravitaillement`, exactement un des deux.' }), {
  croissance: { label: 'croissance du lieu' },
  cargo: { label: 'fret' },
  ravitaillement: { label: 'ravitaillement' },
});

/** Ses journées de travail, le plus de bras qu'il occupe par jour, ce qu'une défense ajoute à la Puissance de qui soutient un siège au lieu et le
 *  facteur d'une jauge de lieu que son achèvement note, ou ce qu'une récolte rapporte. EERC 103 l.11-15, l.39 ; EERC 104 l.25 */
export const travailDuLieuSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  ouvrage: z.string(),
  icon: idDIconeSchema,
  journees: z.int().positive(),
  parJour: z.int().positive().optional(),
  puissance: z.int().optional(),
  mecontente: facteurDuneJaugeDeLieuSchema.optional(),
  recolte: recolteSchema.optional(),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
}).refine((t) => (t.puissance === undefined) !== (t.recolte === undefined), { message: 'un travail porte `puissance` ou `recolte`, exactement un des deux.' }), {
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  ouvrage: { label: 'ouvrage', hint: 'Ce que le travail laisse, entamé ou fini : « Portes condamnées »' },
  icon: { label: 'Icône' },
  journees: { label: 'journées de travail', hint: 'Un homme y fait une journée par jour' },
  parJour: { label: 'bras au plus', hint: 'Vide : autant qu’on veut' },
  puissance: { label: 'Puissance au siège' },
  mecontente: { label: 'mécontentement', hint: 'Ce que son achèvement fait aux habitants' },
  recolte: { label: 'récolte', hint: 'Ce que le travail rapporte à une colonie, semaine après semaine' },
  source: { label: 'source' },
  maison: { label: 'arbitrage maison' },
});
