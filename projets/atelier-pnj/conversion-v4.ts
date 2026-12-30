/** Le convertisseur du document de l'Atelier des PNJ de la version 4, où un PNJ nomme la rencontre qui le range, en
 *  document brut de la version 5, où une rencontre est sa scène seule : appelé par la lecture du document
 *  (`lireLeDocument`). Un PNJ rangé dont la rencontre ne tient aucun pion (`tientDeja`) s'y pose (`poserLesRanges`),
 *  ennemi, une fois ; ce qui ne se pose pas va au refus. Un PNJ que le noyau refuse passe sans sa rencontre, la lecture
 *  l'écarte et le dit. À retirer le 2027-06-03. MyEdO/game#7507 */
import { z } from 'zod';
import { estObjet } from '../../src/lib/objet.mjs';
import { editionDeLaRencontre, fautesDuPersonnage, sceneEditee, type CampDeLAtelier, type SceneEntity } from './atelier';
import { FORMAT, lireLesRencontres, rencontreNeuve, type Conversion, type RencontreGardee } from './mesPnj';
import { auCoinNordOuest, poser, type APoser } from './pose';
import { tientDeja, type Resultat } from './rencontres';

/** La clé du document de la version 4 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V4 = 'atelier-des-pnj-v4';
/** La clé du PNJ en cours de la version 4 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V4 = 'atelier-des-pnj-v4-en-cours';

/** Un PNJ rangé à poser, sa rencontre et son camp. */
export interface PnjRange extends APoser { rencontre: string; camp: CampDeLAtelier }

/** L'enveloppe brute `x` sans la rencontre qu'elle nomme, et son PNJ à poser au camp `camp`, `fois` fois, s'il est
 *  rangé et que le noyau l'admet. */
export function sansSaRencontre(x: Record<string, unknown>, camp: CampDeLAtelier, fois: number): { enveloppe: Record<string, unknown>; range: PnjRange[] } {
  const { rencontre, ...enveloppe } = x;
  if (typeof rencontre !== 'string') return { enveloppe: x, range: [] };
  const entite = enveloppe.entite as SceneEntity;
  const admis = rencontre && !fautesDuPersonnage(entite).length && entite.kind === 'personnage';
  return { enveloppe, range: admis ? [{ entite, rencontre, camp, fois }] : [] };
}

/** La rencontre `r` où chacun de `ranges` est posé (`poser`) au coin nord-ouest, à son camp et à son nombre, et le refus
 *  de chaque pose manquée. */
function remplir(r: RencontreGardee, ranges: readonly PnjRange[]): Resultat {
  let session = editionDeLaRencontre(r.nom, r.scene);
  let { combat } = r;
  const refus: string[] = [];
  for (const { camp, rencontre: _r, ...aPoser } of ranges) {
    const posee = poser(session, [aPoser], { combat, camp, ancrage: auCoinNordOuest });
    ({ session, combat } = posee);
    refus.push(...posee.refus.map((x) => `Rencontre « ${r.nom} » : ${x}`));
  }
  return { rencontre: { ...r, scene: sceneEditee(session), combat }, refus };
}

/** `rencontres`, et une neuve (`rencontreNeuve`) pour chaque rencontre que `ranges` nomme sans elle, chacune remplie des
 *  siens (`remplir`) ; et le refus de chaque pose manquée. */
export function poserLesRanges(rencontres: readonly RencontreGardee[], ranges: readonly PnjRange[]): { rencontres: RencontreGardee[]; refus: string[] } {
  const noms = new Set(rencontres.map((r) => r.nom));
  const neuves = [...new Set(ranges.map((p) => p.rencontre))].filter((nom) => !noms.has(nom)).map(rencontreNeuve);
  const remplies = [...rencontres, ...neuves].map((r): Resultat => {
    const siens = ranges.filter((p) => p.rencontre === r.nom);
    return siens.length ? remplir(r, siens) : { rencontre: r, refus: [] };
  });
  return { rencontres: remplies.map((x) => x.rencontre), refus: remplies.flatMap((x) => x.refus) };
}

/** Le document de la version 4 `brut` en document brut de la version 5 : ses PNJ sans leur rencontre, ses rencontres
 *  admises (`lireLesRencontres`) et celles que ses PNJ nomment, où se pose chaque rangé qu'elles ne tiennent pas, ce
 *  que la conversion dit et les rencontres qu'elle écarte ; un document qui n'est pas de la version 4 est refusé entier. */
export function convertirLeDocumentV4(brut: unknown): Conversion {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(4), pnj: z.array(z.unknown()), rencontres: z.array(z.unknown()) }).safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const lues = lireLesRencontres(doc.data.rencontres);
  const ranges: PnjRange[] = [];
  const pnj = doc.data.pnj.map((x) => {
    if (!estObjet(x)) return x;
    const { enveloppe, range } = sansSaRencontre(x, 'ennemis', 1);
    ranges.push(...range);
    return enveloppe;
  });
  const { rencontres, refus } = poserLesRanges(lues.rencontres, ranges.filter((p) => !lues.rencontres.some((r) => r.nom === p.rencontre && tientDeja(r, p.entite))));
  return { document: { format: FORMAT, version: 5, pnj, rencontres }, refus: [...lues.refus, ...refus], ecartes: { pnj: [], rencontres: lues.ecartees } };
}
