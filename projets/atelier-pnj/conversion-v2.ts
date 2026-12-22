/** Le convertisseur du document de l'Atelier des PNJ de la version 2, où chaque PNJ dit son camp et son nombre dans la
 *  rencontre qui le range (`dansLeCamp`), en version courante, où chaque rencontre est une scène : appelé par le chargement sur
 *  une clé de la version 2 et par l'import d'un fichier de la version 2. Chaque PNJ, son brouillon
 *  converti (`auxJetsDesTalents`), est lu comme à l'import (`lireUnPnj`) ; chaque rencontre nommée devient une rencontre neuve (`avecLesRencontresDe`), où chacun de ses PNJ se
 *  pose par la porte de l'édition (`jouerDansLEdition`) sur la première case libre : collé (`coller`, son entité entière,
 *  gabarits compris), enrôlé (`membre`) à son camp, ennemi d'office, puis dupliqué (`dupliquer`) jusqu'à son nombre, un
 *  d'office ; ce qui ne se pose pas va au refus.
 *  À retirer le 2027-06-03. MyEdO/game#6549 */
import { z } from 'zod';
import { jouerDansLEdition } from '../../src/hote/editeur';
import { estObjet } from '../../src/lib/objet.mjs';
import { editionDeLaRencontre, sceneEditee, type SessionDEdition } from './atelier';
import { auxJetsDesTalents } from './conversion-v3';
import { avecLesRencontresDe, FORMAT, lireUnPnj, type Lecture, type PnjGarde, type RencontreGardee } from './mesPnj';

/** La clé du document de la version 2 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V2 = 'atelier-des-pnj-v2';
/** La clé du PNJ en cours de la version 2 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V2 = 'atelier-des-pnj-v2-en-cours';

/** Le camp d'un PNJ de la version 2 dans sa rencontre, et combien de fois il y entre. */
type DansLeCamp = { camp: 'allies' | 'ennemis'; fois: number };

/** La première case de la scène de la session `s` qu'aucune entité, départ des héros compris, ne tient, en lisant ses
 *  rangées du nord au sud ; `undefined` si toutes le sont. */
function caseLibre(s: SessionDEdition): { x: number; y: number } | undefined {
  const scene = sceneEditee(s);
  const tenues = new Set(scene.entities.map((e) => `${e.pos.x},${e.pos.y}`));
  for (let y = 0; y < scene.dimensions.h; y++) for (let x = 0; x < scene.dimensions.w; x++) if (!tenues.has(`${x},${y}`)) return { x, y };
  return undefined;
}

/** La rencontre `r` où chacun de `pnj` est posé à son camp et à son nombre (`camps`), et le refus de chaque pose
 *  manquée. */
function poser(r: RencontreGardee, pnj: readonly PnjGarde[], camps: ReadonlyMap<PnjGarde, DansLeCamp>): { rencontre: RencontreGardee; refus: string[] } {
  let s = editionDeLaRencontre(r.nom, r.scene);
  const refus: string[] = [];
  const membre = (patch: object) => { s = jouerDansLEdition(s, { edition: { geste: 'membre', patch: { rencontre: r.combat, ...patch } } }); };
  for (const p of pnj) {
    const { camp, fois } = camps.get(p)!;
    const libre = caseLibre(s);
    if (!libre) {
      refus.push(`${p.entite.label ?? p.entite.id} : aucune case libre dans la rencontre « ${r.nom} »`);
      continue;
    }
    for (const geste of ['appui', 'relache']) s = jouerDansLEdition(s, { edition: { geste, point: { case: libre, f: libre } } });
    s = jouerDansLEdition(s, { edition: { geste: 'coller', entite: p.entite } });
    membre({ enrole: true });
    if (camp === 'allies') membre({ camp: 'allie' });
    for (let k = 1; k < fois; k++) {
      const avant = s;
      s = jouerDansLEdition(s, { edition: { geste: 'dupliquer' } });
      if (s === avant) {
        refus.push(`${p.entite.label ?? p.entite.id} : posé ${k} fois sur ${fois} dans la rencontre « ${r.nom} », faute de place`);
        break;
      }
    }
  }
  return { rencontre: { ...r, scene: sceneEditee(s) }, refus };
}

/** Le document de la version 2 `brut` en lecture de la version courante : ses PNJ admis, chaque rencontre qu'ils nomment
 *  posée (`poser`), et le refus de chaque écarté ; un document qui n'est pas de la version 2 est refusé entier. */
export function convertirLeDocumentV2(brut: unknown): Lecture | { erreur: string } {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(2), pnj: z.array(z.unknown()) }).safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const dansLeCamp = z.strictObject({ camp: z.enum(['allies', 'ennemis']), fois: z.number().int().positive() }).optional();
  const pnj: PnjGarde[] = [];
  const camps = new Map<PnjGarde, DansLeCamp>();
  const refus: string[] = [];
  doc.data.pnj.forEach((x, i) => {
    const { dansLeCamp: brutDuCamp, ...enveloppe } = estObjet(x) ? x : {};
    const camp = dansLeCamp.safeParse(brutDuCamp);
    if (!camp.success) return void refus.push(`PNJ ${i + 1} : ${camp.error.issues[0].message}`);
    const lu = lireUnPnj(estObjet(x) ? auxJetsDesTalents(enveloppe) : x, i + 1);
    if ('refus' in lu) return void refus.push(lu.refus);
    pnj.push(lu);
    camps.set(lu, camp.data ?? { camp: 'ennemis', fois: 1 });
  });
  const rencontres = avecLesRencontresDe(pnj, []).map((r) => {
    const posee = poser(r, pnj.filter((p) => p.rencontre === r.nom), camps);
    refus.push(...posee.refus);
    return posee.rencontre;
  });
  return { pnj, rencontres, refus };
}
