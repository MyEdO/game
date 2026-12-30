/** Le convertisseur du document de l'Atelier des PNJ de la version 2, où chaque PNJ dit son camp et son nombre dans la
 *  rencontre qui le range (`dansLeCamp`), en document brut de la version 3, où chaque rencontre est une scène, que
 *  `conversion-v3.ts` lit : appelé par la lecture du document (`lireLeDocument`). Chaque rencontre nommée naît remplie
 *  (`poserLesRanges`, `conversion-v4.ts`) de ses PNJ que le noyau admet, leur entité entière, gabarits compris, à leur
 *  camp, ennemi d'office, et à leur nombre, un d'office ; ce qui ne se pose pas va au refus. Aucun PNJ ne garde sa
 *  rencontre : la suite de la chaîne n'a plus à le poser. À retirer le 2027-06-03. MyEdO/game#6549 */
import { z } from 'zod';
import { estObjet } from '../../src/lib/objet.mjs';
import { poserLesRanges, sansSaRencontre, type PnjRange } from './conversion-v4';
import { FORMAT, type Conversion } from './mesPnj';

/** La clé du document de la version 2 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V2 = 'atelier-des-pnj-v2';
/** La clé du PNJ en cours de la version 2 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V2 = 'atelier-des-pnj-v2-en-cours';

/** Le document de la version 2 `brut` en document brut de la version 3 : ses PNJ sans leur camp ni leur rencontre, chaque
 *  rencontre qu'ils nomment remplie (`poserLesRanges`), ce qui ne se pose pas et les PNJ écartés ; un document qui n'est pas de la
 *  version 2 est refusé entier. */
export function convertirLeDocumentV2(brut: unknown): Conversion {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(2), pnj: z.array(z.unknown()) }).safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const dansLeCamp = z.strictObject({ camp: z.enum(['allies', 'ennemis']), fois: z.number().int().positive() }).default({ camp: 'ennemis', fois: 1 });
  const ranges: PnjRange[] = [];
  const refus: string[] = [];
  const ecartes: unknown[] = [];
  const pnj = doc.data.pnj.flatMap((x, i) => {
    if (!estObjet(x)) return [x];
    const { dansLeCamp: brutDuCamp, ...enveloppe } = x;
    const camp = dansLeCamp.safeParse(brutDuCamp);
    if (!camp.success) {
      refus.push(`PNJ ${i + 1} : ${camp.error.issues[0].message}`);
      ecartes.push(x);
      return [];
    }
    const { enveloppe: sansRencontre, range } = sansSaRencontre(enveloppe, camp.data.camp === 'allies' ? 'groupe' : 'ennemis', camp.data.fois);
    ranges.push(...range);
    return [sansRencontre];
  });
  const posees = poserLesRanges([], ranges);
  return { document: { format: FORMAT, version: 3, pnj, rencontres: posees.rencontres }, refus: [...refus, ...posees.refus], ecartes: { pnj: ecartes, rencontres: [] } };
}
