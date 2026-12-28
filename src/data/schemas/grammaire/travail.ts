/** Le travail de défense d'un lieu clos (`mass-battle.json#travaux`, `src/noyau/travauxDuLieu.ts`). */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { facteurDuneJaugeDeLieuSchema } from './jauge';
import { nommerChamps } from './meta';
import { idDIconeSchema } from './valeurs/enums';
import { maisonSchema, sourceRefSchema } from './valeurs/source';

/** Ses journées de travail, le plus de bras qu'il occupe par jour, ce qu'il ajoute à la Puissance de qui y soutient un siège, et le
 *  facteur d'une jauge de lieu que son achèvement note. EERC 103 l.11-15, l.39 ; EERC 104 l.25 */
export const travailDeDefenseSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  ouvrage: z.string(),
  icon: idDIconeSchema,
  journees: z.int().positive(),
  parJour: z.int().positive().optional(),
  puissance: z.int(),
  mecontente: facteurDuneJaugeDeLieuSchema.optional(),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
}), {
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  ouvrage: { label: 'ouvrage', hint: 'Ce que le travail laisse, entamé ou fini : « Portes condamnées »' },
  icon: { label: 'Icône' },
  journees: { label: 'journées de travail', hint: 'Un homme y fait une journée par jour' },
  parJour: { label: 'bras au plus', hint: 'Vide : autant qu’on veut' },
  puissance: { label: 'Puissance au siège' },
  mecontente: { label: 'mécontentement', hint: 'Ce que son achèvement fait aux habitants' },
  source: { label: 'source' },
  maison: { label: 'arbitrage maison' },
}), { raison: 'ce qu’un lieu clos bâtit ou abat avant un siège : seul `mass-battle.json` le déclare', ticket: 7672 });
