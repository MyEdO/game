/** Le convertisseur du document de l'Atelier des PNJ de la version 2, où chaque PNJ dit son camp et son nombre dans la
 *  rencontre qui le range (`dansLeCamp`), en document brut de la version 3, où chaque rencontre est une scène, que
 *  `conversion-v3.ts` lit : appelé par la lecture du document (`lireLeDocument`). Chaque rencontre nommée devient une
 *  rencontre neuve (`avecLesRencontresDe`), où chacun de ses PNJ que le noyau admet se pose (`poser`, `pose.ts`), son
 *  entité entière, gabarits compris, au coin nord-ouest (`auCoinNordOuest`), à son camp, ennemi d'office, et à son nombre,
 *  un d'office ; ce qui ne se pose pas va au refus. Un PNJ que le noyau refuse passe tel quel, la lecture l'écarte et le dit.
 *  À retirer le 2027-06-03. MyEdO/game#6549 */
import { z } from 'zod';
import { estObjet } from '../../src/lib/objet.mjs';
import { editionDeLaRencontre, fautesDuPersonnage, sceneEditee, type Equipe, type SceneEntity } from './atelier';
import { avecLesRencontresDe, FORMAT, type Conversion, type RencontreGardee } from './mesPnj';
import { auCoinNordOuest, poser, type APoser } from './pose';

/** La clé du document de la version 2 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V2 = 'atelier-des-pnj-v2';
/** La clé du PNJ en cours de la version 2 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V2 = 'atelier-des-pnj-v2-en-cours';

/** Un PNJ de la version 2 à poser, sa rencontre et son camp. */
interface PnjDeLaV2 extends APoser { rencontre: string; camp: Equipe }

/** La rencontre `r` où chacun de `pnj` est posé (`poser`) au coin nord-ouest, à son camp et à son nombre, et le refus de
 *  chaque pose manquée. */
function remplir(r: RencontreGardee, pnj: readonly PnjDeLaV2[]): { rencontre: RencontreGardee; refus: string[] } {
  let session = editionDeLaRencontre(r.nom, r.scene);
  const refus: string[] = [];
  for (const { camp, ...aPoser } of pnj) {
    const posee = poser(session, [aPoser], { combat: r.combat, camp, ancrage: auCoinNordOuest });
    session = posee.session;
    refus.push(...posee.refus.map((x) => `Rencontre « ${r.nom} » : ${x}`));
  }
  return { rencontre: { ...r, scene: sceneEditee(session) }, refus };
}

/** Le document de la version 2 `brut` en document brut de la version 3 : ses PNJ sans leur camp, chaque rencontre qu'ils
 *  nomment remplie (`remplir`), et ce qui ne se pose pas ; un document qui n'est pas de la version 2 est refusé entier. */
export function convertirLeDocumentV2(brut: unknown): Conversion {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(2), pnj: z.array(z.unknown()) }).safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const dansLeCamp = z.strictObject({ camp: z.enum(['allies', 'ennemis']), fois: z.number().int().positive() }).default({ camp: 'ennemis', fois: 1 });
  const aPoser: PnjDeLaV2[] = [];
  const refus: string[] = [];
  const pnj = doc.data.pnj.flatMap((x, i) => {
    if (!estObjet(x)) return [x];
    const { dansLeCamp: brutDuCamp, ...enveloppe } = x;
    const camp = dansLeCamp.safeParse(brutDuCamp);
    if (!camp.success) {
      refus.push(`PNJ ${i + 1} : ${camp.error.issues[0].message}`);
      return [];
    }
    const { entite, rencontre } = enveloppe;
    if (typeof rencontre === 'string' && !fautesDuPersonnage(entite).length && (entite as SceneEntity).kind === 'personnage') aPoser.push({ entite: entite as SceneEntity, rencontre, camp: camp.data.camp === 'allies' ? 'allie' : 'ennemi', fois: camp.data.fois });
    return [enveloppe];
  });
  const rencontres = avecLesRencontresDe(aPoser, []).map((r) => {
    const posee = remplir(r, aPoser.filter((p) => p.rencontre === r.nom));
    refus.push(...posee.refus);
    return posee.rencontre;
  });
  return { document: { format: FORMAT, version: 3, pnj, rencontres }, refus };
}
