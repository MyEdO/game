/** LES LOCAUX D'UNE VILLE : ce que chaque maison couche, assoit et fait travailler, et la place de chaque meuble où l'on dort, s'assoit ou travaille. PUR. MyEdO/game#8165 */
import { type Catalogue, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { type PropData, type PropPlace, rotationDuDecor } from '../../../data/schemas/props.types';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../../geometry/contour';
import { DIR8_DELTA } from '../../../geometry/dir8';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import type { BatiDUnMorceau } from '../bati/atelierDuMonde';
import { logementsDe } from '../batiment/logements';
import { metierDuNom } from '../batiment/metiers';
import { type MeubleDuPlan, milieuDe } from '../batiment/mobilier';
import { type MeubleDOffice, mobilierDOffice } from '../batiment/mobilierDOffice';
import type { Point } from '../batiment/plan';
import { trainDuBati } from '../batiment/trainsDeVie';
import { ancreDuDecor } from '../footprint';
import { piedDuDecor } from '../poseDuDecor';
import { reperesDuReleve } from '../reperesDuReleve';
import type { Scene } from '../scene';
import type { LocalDeVille, PointDeVille, UsageDePlace } from './gens';

/** Une place d'un local : où se tient le corps au relevé (m), la cote `solM` de son plancher, la hauteur `hautM` du siège ou du lit qui l'y porte, et le cap qu'il regarde, en degrés horaires du nord. */
export interface PlacePosee extends PointDeVille { usage: UsageDePlace; niveau: number; solM: number; hautM: number; lacet: number }

const MAILLE_M = 20;
/** Ceux qui se tiennent debout dans un local, leur écart, et leur recul d'un meuble (m). */
const DEBOUT = { auPlus: 6, ecartM: 1, duMeubleM: 0.3 };
/** Les places de `prop`, posé en `pied` et tourné par `tourner`. */
const placesDe = (prop: PropData | undefined, pied: PointDeVille & Pick<PlacePosee, 'solM' | 'niveau'>, tourner: (x: number, y: number) => readonly [number, number]): PlacePosee[] => (prop?.places ?? []).map(({ usage, anchor, facing }: PropPlace) => {
  const [dx, dz] = tourner(anchor.xM, anchor.yM), { gx, gy } = DIR8_DELTA[facing], [u, v] = tourner(gx, gy);
  return { usage, niveau: pied.niveau, x: pied.x + dx, z: pied.z + dz, solM: pied.solM, hautM: anchor.hM, lacet: Math.round(Math.atan2(u, -v) * 180 / Math.PI + 360) % 360 };
});

/** Les places des meubles d'office `meubles`. */
export const placesDesMeubles = (meubles: readonly MeubleDuPlan[], cat: Catalogue): PlacePosee[] => meubles.flatMap(({ prop, x, z, lacet, niveau, sol }) => {
  const angle = lacet * Math.PI / 180, nx = Math.sin(angle), nz = -Math.cos(angle);
  return placesDe(entreeDe('props', prop, cat), { x, z, solM: sol, niveau }, (u, v) => [nz * u + nx * v, nz * v - nx * u]);
});

/** Les places des décors posés dans `scene`. */
function placesDesDecors(scene: Scene, cat: Catalogue): PlacePosee[] {
  const { enReleve } = reperesDuReleve(scene), mpt = sceneMetresPerTile(scene);
  return scene.entities.flatMap((e) => {
    const prop = e.kind === 'prop' ? entreeDe('props', e.decor?.id, cat) : undefined;
    if (!prop?.places) return [];
    const { x, y: z } = enReleve(ancreDuDecor(e, mpt, cat));
    return placesDe(prop, { x, z, solM: piedDuDecor(scene, e, cat), niveau: e.z ?? 0 }, rotationDuDecor(e));
  });
}

/** L'artisan que le nom d'une maison y dit : « tisserande Paula » pour « Atelier de la tisserande Paula ». */
export const tenantDuNom = (label: string): string | undefined => /^\S+ (?:du|de la|des|de l’|d’) ?(\p{Ll}.*? \p{Lu}[\p{L}-]+)$/u.exec(label)?.[1];

/** Où l'on se tient debout sur les `sols` d'un local, au milieu d'abord, hors des `meubles`, tourné vers lui. */
function placesDebout(sols: readonly { niveau: number; contour: readonly Point[] }[], meubles: readonly MeubleDOffice[], solSous: VilleADecrire['solSous']): PlacePosee[] {
  const places: PlacePosee[] = [];
  for (const { niveau, contour } of sols) {
    const milieu = milieuDe(contour), { x0, y0, x1, y1 } = boiteDe(contour), essais: Point[] = [];
    for (let x = x0 + DEBOUT.ecartM / 2; x < x1; x += DEBOUT.ecartM) for (let y = y0 + DEBOUT.ecartM / 2; y < y1; y += DEBOUT.ecartM) essais.push({ x, y });
    const loin = (p: Point) => Math.hypot(p.x - milieu.x, p.y - milieu.y), ici = meubles.filter((m) => m.niveau === niveau);
    for (const p of essais.filter((q) => dansLeContour(q, contour)).sort((a, b) => loin(a) - loin(b))) {
      if (places.length >= DEBOUT.auPlus) return places;
      if (ici.some((m) => dansLeContour(p, m.contour) || m.contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, m.contour[(i + 1) % m.contour.length]) < DEBOUT.duMeubleM ** 2))) continue;
      const solM = solSous({ x: p.x, z: p.y }, niveau);
      if (solM !== null) places.push({ usage: 'debout', x: p.x, z: p.y, niveau, solM, hautM: 0, lacet: Math.round(Math.atan2(milieu.x - p.x, p.y - milieu.y) * 180 / Math.PI + 360) % 360 });
    }
  }
  return places;
}

/** Ce qu'une ville dit de ses bâtiments : le quartier de chaque emprise, les adresses du guide, au point du relevé qu'elles nomment, et la cote du plancher où un corps tient en un point d'un niveau, `null` s'il n'y tient pas. */
export interface VilleADecrire { scene: Scene; bati: Pick<BatiDUnMorceau, 'batiments' | 'vitres' | 'conduits' | 'portes'>; cat: Catalogue; quartierDe: (emprise: string) => string | undefined; adresses: readonly { id: string; position: PointDeVille }[]; solSous: (p: PointDeVille, niveau: number) => number | null }

/** Chaque local de la ville et ses places. */
export function locauxDeLaVille({ scene, bati, cat, quartierDe, adresses, solSous }: VilleADecrire): { local: LocalDeVille; places: PlacePosee[] }[] {
  const emprises = new Map((scene.emprises ?? []).map((e) => [e.id, e])), { enReleve } = reperesDuReleve(scene), office = new Map(mobilierDOffice(scene, bati, cat).map((m) => [m.emprise, m]));
  const surPlan = <T extends PointDeVille>(points: readonly T[]) => indexDeBoites(points.map((p) => [{ x0: p.x, y0: p.z, x1: p.x, y1: p.z }, p] as const), MAILLE_M);
  const decors = surPlan(placesDesDecors(scene, cat)), lieux = surPlan(adresses.map(({ id, position }) => ({ id, ...position })));
  const dans = <T extends PointDeVille>(index: ReturnType<typeof surPlan<T>>, contours: readonly (readonly { x: number; y: number }[])[]) => {
    const { x0, y0, x1, y1 } = boiteDe(contours.flat()), ici = new Set<T>();
    index({ x: x0, y: y0 }, { x: x1, y: y1 }, (p) => { if (contours.some((c) => dansLeContour({ x: p.x, y: p.z }, c))) ici.add(p); return false; });
    return [...ici];
  };
  const entrees = new Map<string, PointDeVille>();
  for (const { emprise, cote, x, z } of bati.portes) if (cote >= 0 && !entrees.has(emprise)) entrees.set(emprise, { x, z });
  return bati.batiments.flatMap((b) => {
    const [maison] = b.emprises, e = emprises.get(maison), quartier = quartierDe(maison), batisseur = e?.batisseur;
    if (!e || quartier === undefined || batisseur?.type !== 'maisonMarchande') return [];
    const murs = b.emprises.flatMap((id) => emprises.get(id) ?? []).map(({ contour }) => contour.map(enReleve)), logements = logementsDe(b, batisseur), meubles = office.get(maison)?.meubles();
    const places = meubles ? placesDesMeubles(meubles, cat) : dans(decors, murs), adresse = dans(lieux, murs)[0]?.id, tenant = e.label === undefined ? undefined : tenantDuNom(e.label), milieu = milieuDe(murs[0]);
    return logements.map(({ id, niveaux, sols, personnes }) => {
      const siennes = logements.length < 2 ? places : places.filter((p) => sols.some((s) => s.niveau === p.niveau && dansLeContour({ x: p.x, y: p.z }, s.contour))), compter = (usage: UsageDePlace) => siennes.filter((p) => p.usage === usage).length;
      return {
        local: {
          id, maison, ...(adresse !== undefined && { adresse }), ...(tenant !== undefined && { tenant }), quartier, metier: batisseur.metier ?? (adresse === undefined ? metierDuNom(e.label) : 'logis'), train: trainDuBati(batisseur),
          personnes: Math.min(compter('dormir'), meubles ? personnes : Infinity), assises: compter('asseoir'), postes: compter('travailler'), acces: entrees.get(maison) ?? { x: milieu.x, z: milieu.y }, niveau: Math.min(...niveaux),
        },
        places: [...siennes, ...placesDebout(sols, meubles ?? [], solSous)],
      };
    });
  });
}
