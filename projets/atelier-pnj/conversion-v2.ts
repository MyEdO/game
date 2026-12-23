/** Le convertisseur du document de l'Atelier des PNJ de la version 2, où chaque PNJ dit son camp et son nombre dans la
 *  rencontre qui le range (`dansLeCamp`), en document brut de la version 3, où chaque rencontre est une scène, que
 *  `conversion-v3.ts` lit : appelé par la lecture du document (`lireLeDocument`). Chaque rencontre nommée devient une
 *  rencontre neuve (`avecLesRencontresDe`), où chacun de ses PNJ que le noyau admet se pose par la porte de l'édition
 *  (`jouerDansLEdition`) sur la première case libre : collé (`coller`, son entité entière, gabarits compris), enrôlé
 *  (`membre`) à son camp, ennemi d'office, puis dupliqué (`dupliquer`) jusqu'à son nombre, un d'office ; ce qui ne se
 *  pose pas va au refus. Un PNJ que le noyau refuse passe tel quel, la lecture l'écarte et le dit.
 *  À retirer le 2027-06-03. MyEdO/game#6549 */
import { z } from 'zod';
import { jouerDansLEdition } from '../../src/hote/editeur';
import { estObjet } from '../../src/lib/objet.mjs';
import { editionDeLaRencontre, fautesDuPersonnage, sceneEditee, type SceneEntity, type SessionDEdition } from './atelier';
import { avecLesRencontresDe, FORMAT, type Conversion, type RencontreGardee } from './mesPnj';

/** La clé du document de la version 2 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V2 = 'atelier-des-pnj-v2';
/** La clé du PNJ en cours de la version 2 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V2 = 'atelier-des-pnj-v2-en-cours';

/** Un PNJ de la version 2 à poser : son entité, sa rencontre, son camp et combien de fois il y entre. */
interface APoser { entite: SceneEntity; rencontre: string; camp: 'allies' | 'ennemis'; fois: number }

/** La première case de la scène de la session `s` qu'aucune entité, départ des héros compris, ne tient, en lisant ses
 *  rangées du nord au sud ; `undefined` si toutes le sont. */
function caseLibre(s: SessionDEdition): { x: number; y: number } | undefined {
  const scene = sceneEditee(s);
  const tenues = new Set(scene.entities.map((e) => `${e.pos.x},${e.pos.y}`));
  for (let y = 0; y < scene.dimensions.h; y++) for (let x = 0; x < scene.dimensions.w; x++) if (!tenues.has(`${x},${y}`)) return { x, y };
  return undefined;
}

/** La rencontre `r` où chacun de `pnj` est posé à son camp et à son nombre, et le refus de chaque pose manquée. */
function poser(r: RencontreGardee, pnj: readonly APoser[]): { rencontre: RencontreGardee; refus: string[] } {
  let s = editionDeLaRencontre(r.nom, r.scene);
  const refus: string[] = [];
  const membre = (patch: object) => { s = jouerDansLEdition(s, { edition: { geste: 'membre', patch: { rencontre: r.combat, ...patch } } }); };
  for (const { entite, camp, fois } of pnj) {
    const libre = caseLibre(s);
    if (!libre) {
      refus.push(`${entite.label ?? entite.id} : aucune case libre dans la rencontre « ${r.nom} »`);
      continue;
    }
    for (const geste of ['appui', 'relache']) s = jouerDansLEdition(s, { edition: { geste, point: { case: libre, f: libre } } });
    s = jouerDansLEdition(s, { edition: { geste: 'coller', entite } });
    membre({ enrole: true });
    if (camp === 'allies') membre({ camp: 'allie' });
    for (let k = 1; k < fois; k++) {
      const avant = s;
      s = jouerDansLEdition(s, { edition: { geste: 'dupliquer' } });
      if (s === avant) {
        refus.push(`${entite.label ?? entite.id} : posé ${k} fois sur ${fois} dans la rencontre « ${r.nom} », faute de place`);
        break;
      }
    }
  }
  return { rencontre: { ...r, scene: sceneEditee(s) }, refus };
}

/** Le document de la version 2 `brut` en document brut de la version 3 : ses PNJ sans leur camp, chaque rencontre qu'ils
 *  nomment posée (`poser`), et ce qui ne se pose pas ; un document qui n'est pas de la version 2 est refusé entier. */
export function convertirLeDocumentV2(brut: unknown): Conversion {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(2), pnj: z.array(z.unknown()) }).safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const dansLeCamp = z.strictObject({ camp: z.enum(['allies', 'ennemis']), fois: z.number().int().positive() }).default({ camp: 'ennemis', fois: 1 });
  const aPoser: APoser[] = [];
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
    if (typeof rencontre === 'string' && !fautesDuPersonnage(entite).length && (entite as SceneEntity).kind === 'personnage') aPoser.push({ entite: entite as SceneEntity, rencontre, ...camp.data });
    return [enveloppe];
  });
  const rencontres = avecLesRencontresDe(aPoser, []).map((r) => {
    const posee = poser(r, aPoser.filter((p) => p.rencontre === r.nom));
    refus.push(...posee.refus);
    return posee.rencontre;
  });
  return { document: { format: FORMAT, version: 3, pnj, rencontres }, refus };
}
