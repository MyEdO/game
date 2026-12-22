/**
 * Le banc d'essai des modèles de bâtiment (`modeles-de-batiment.json`), face à face avec sa conversion :
 * - `exemplaireDe` translate des emprises tracées à la main en pièces d'exemplaire, l'origine commune au coin
 *   (min x, min y) de leurs contours ;
 * - `variantesDuBanc` nomme les variantes d'une entrée, modèle de base puis déclinaisons, et l'exemplaire de chacune ;
 * - `villeDEssai` pose l'exemplaire de chaque variante du catalogue dans une ville plate, par la translation
 *   inverse jusqu'à sa case de grille.
 * La conversion et la pose ne font que translater : contour et tourelles en cases, repère en mètres du relevé ;
 * l'angle, les cotes du repère, les pans du toit et les ajouts, locaux au repère, restent tels quels.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { champsDesValeursDeMaison, pieceDExemplaireSchema, type Exemplaire, type PieceDExemplaire } from '../../data/schemas/grammaire/bati';
import { sceneMetresPerTile } from '../../geometry/grid';
import { hash32 } from '../../lib/hash';
import type { Emprise } from '../../noyau/monde/scene';
import type { PointTrace, RepereTrace } from '../../noyau/monde/bati/tracerEmprise';
import type { lireVille } from './ville';

type Point = PointTrace;

/** Le coin (min x, min y) et l'étendue des contours de `pieces`, en cases. */
function boite(contours: Point[][]) {
  const xs = contours.flat().map((p) => p.x), ys = contours.flat().map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

const translater = <P extends Point>(p: P, dx: number, dy: number): P => ({ ...p, x: p.x + dx, y: p.y + dy });

/** Les pièces d'exemplaire des emprises `ids` de `emprises` (dans cet ordre), relevées au repère `rep` : contours et
 *  tourelles ramenés au coin commun, repère ramené à l'origine de ce coin ; leurs valeurs de maison et leur identité
 *  retirées, validées sous le catalogue `cat`. Lève, en le nommant, sur un id absent, une emprise qui n'est pas une
 *  maison marchande, ou une clé qu'une pièce ne porte pas (une liaison à une autre emprise ou à un ouvrage de la
 *  ville). */
export function exemplaireDe(emprises: Emprise[], ids: string[], { origineDuReleve: o, metresPerTile: m }: RepereTrace, cat: Catalogue): PieceDExemplaire[] {
  const choisies = ids.map((id) => {
    const e = emprises.find((x) => x.id === id);
    if (!e) throw new Error(`Emprise absente du fichier lu : ${id}`);
    return e;
  });
  const coin = boite(choisies.map((e) => e.contour));
  return choisies.map(({ id, label: _label, lieu: _lieu, style: _style, graine: _graine, batisseur, contour, repere, ...reste }) => {
    if (batisseur?.type !== 'maisonMarchande') throw new Error(`L’emprise « ${id} » n’est pas une maison marchande.`);
    const { type: _type, ...champs } = batisseur;
    const duContour: Record<string, unknown> = Object.fromEntries(Object.entries(champs).filter(([cle]) => !(cle in champsDesValeursDeMaison)));
    if (batisseur.tourelles) duContour.tourelles = batisseur.tourelles.map((t) => translater(t, -coin.x, -coin.y));
    const piece = {
      ...reste,
      contour: contour.map((p) => translater(p, -coin.x, -coin.y)),
      ...(repere && { repere: { ...repere, x: repere.x - (o.x + m * coin.x), z: repere.z - (o.z + m * coin.y) } }),
      batisseur: duContour,
    };
    const lue = parserSousCatalogue(pieceDExemplaireSchema, piece, cat);
    if (!lue.success) throw new Error(`L’emprise « ${id} » ne fait pas une pièce d’exemplaire : ${lue.error.issues.map((i) => `${i.path.join('.') || '(pièce)'} : ${i.message}`).join(' ; ')}`);
    return lue.data;
  });
}

/** Marge autour de chaque exemplaire posé, en cases. */
const MARGE = 4;
export const ID_DU_BANC = 'banc-des-modeles';

type Entree = Catalogue['modeles-de-batiment.json'][number];
type Declinaison = NonNullable<Entree['declinaisons']>[number];
type Ville = ReturnType<typeof lireVille>;

/** Les variantes de `entree` qui ont un exemplaire, chacune sous l'id de son secteur du banc : le modèle de base, puis
 *  chaque déclinaison, par son propre exemplaire ou par celui du modèle. */
export function variantesDuBanc(entree: Entree): { id: string; declinaison?: Declinaison; exemplaire: Exemplaire }[] {
  return [undefined, ...(entree.declinaisons ?? [])].flatMap((declinaison) => {
    const exemplaire = declinaison?.exemplaire ?? entree.exemplaire;
    return exemplaire ? [{ id: [entree.id, ...(declinaison ? [declinaison.id] : [])].join('--'), declinaison, exemplaire }] : [];
  });
}

/** L'emprise de la pièce `piece`, `rang`-ième de l'exemplaire de `entree` sous la déclinaison `declinaison`, translatée
 *  de `(dx, dy)` cases au repère du banc `rep`. */
function empriseDuBanc(entree: Entree, declinaison: Declinaison | undefined, piece: PieceDExemplaire, rang: number, dx: number, dy: number, rep: RepereTrace): Emprise {
  const id = [entree.id, String(rang), ...(declinaison ? [declinaison.id] : [])].join('--');
  const { contour, repere, batisseur, ...reste } = piece;
  return {
    id,
    style: { id: 'maison' },
    graine: hash32(id),
    contour: contour.map((p) => translater(p, dx, dy)),
    repere: { ...repere, x: repere.x + rep.origineDuReleve.x + rep.metresPerTile * dx, z: repere.z + rep.origineDuReleve.z + rep.metresPerTile * dy },
    batisseur: {
      type: 'maisonMarchande',
      ...entree.valeurs,
      ...declinaison?.valeurs,
      ...batisseur,
      ...(batisseur.tourelles && { tourelles: batisseur.tourelles.map((t) => translater(t, dx, dy)) }),
    },
    ...reste,
  };
}

/** La ville du banc : un sol plat de la semence de scène du catalogue `cat`, et pour chaque entrée (celles
 *  d'`ids`, toutes sans), un secteur par variante qui a un exemplaire, une rangée de la grille par entrée. */
export function villeDEssai(cat: Catalogue, ids?: string[]): Ville {
  const semence = cat['semences-de-scene.json'];
  const rep: RepereTrace = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: sceneMetresPerTile(semence) };
  const secteurs: Ville['secteurs'] = [];
  let largeur = MARGE, y = MARGE;
  for (const entree of cat['modeles-de-batiment.json']) {
    const variantes = variantesDuBanc(entree);
    if (!variantes.length || (ids && !ids.includes(entree.id))) continue;
    let x = MARGE, profondeur = 0;
    for (const { id, declinaison, exemplaire } of variantes) {
      const b = boite(exemplaire.pieces.map((p) => p.contour));
      secteurs.push({
        id,
        emprises: exemplaire.pieces.map((p, rang) => empriseDuBanc(entree, declinaison, p, rang, x - b.x, y - b.y, rep)),
        decors: [],
      });
      x += Math.ceil(b.w) + MARGE;
      profondeur = Math.max(profondeur, Math.ceil(b.h));
    }
    largeur = Math.max(largeur, x);
    y += profondeur + MARGE;
  }
  return {
    type: 'ville',
    id: ID_DU_BANC,
    label: 'Banc des modèles',
    maison: 'banc d’essai du catalogue des modèles — aucun livre ne publie cette ville',
    scene: {
      id: ID_DU_BANC,
      label: 'Banc des modèles',
      desc: 'Les modèles de bâtiment du catalogue, chacun posé par son exemplaire.',
      dimensions: { w: largeur, h: y },
      terrain: semence.terrain.id,
      ambiance: semence.ambiance,
      northDeg: 0,
      origineDuReleve: rep.origineDuReleve,
      heroStart: { x: 0, y: 0 },
    },
    secteurs,
  };
}
