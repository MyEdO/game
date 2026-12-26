/** Le convertisseur du document de l'Atelier des PNJ de la version 5, où un brouillon ne garde que ses Sorts de Magie
 *  mineure (`pettySpells`), en document brut de la version 6, où il garde tous ses Sorts et Prières au choix
 *  (`sortsChoisis`) : appelé par la lecture du document (`lireLeDocument`). À retirer le 2027-06-03. MyEdO/game#7680 */
import { z } from 'zod';
import { estObjet } from '../../src/lib/objet.mjs';
import { FORMAT, type Conversion } from './mesPnj';

/** La clé du document de la version 5 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V5 = 'atelier-des-pnj-v5';
/** La clé du PNJ en cours de la version 5 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V5 = 'atelier-des-pnj-v5-en-cours';

/** Le document de la version 5 `brut` en document brut de la version 6 : le champ `pettySpells` de chaque brouillon y
 *  devient `sortsChoisis`, le reste tel quel ; un document qui n'est pas de la version 5 est refusé entier. */
export function convertirLeDocumentV5(brut: unknown): Conversion {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(5), pnj: z.array(z.unknown()), rencontres: z.array(z.unknown()) }).safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const pnj = doc.data.pnj.map((x) => {
    if (!estObjet(x) || !estObjet(x.brouillon) || !('pettySpells' in x.brouillon)) return x;
    const { pettySpells: sortsChoisis, ...brouillon } = x.brouillon;
    return { ...x, brouillon: { ...brouillon, sortsChoisis } };
  });
  return { document: { ...doc.data, version: 6, pnj }, refus: [] };
}
