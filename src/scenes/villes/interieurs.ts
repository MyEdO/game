/**
 * LE JUGEMENT DES INTÉRIEURS D'UN SECTEUR DE VILLE : chaque étage de chaque maison desservi, et toutes les pièces de ses bâtiments
 * entre leurs portes ouvertes, leurs meubles et les maisons voisines ; et l'on atteint, dans chaque maison, d'office ou décrite,
 * le lit de chaque logement où l'on couche et le poste de son atelier. Pur de ses entrées : `scripts/web/interieurs-des-villes.mjs`
 * le joue sur toutes les villes et n'en rejuge que les secteurs changés. MyEdO/game#7260
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { t } from '../../i18n';
import { releverLeBati } from '../../noyau/monde/bati/atelierDuMonde';
import { battantsOuverts } from '../../noyau/monde/bati/charniere';
import { signalementsDesMeubles } from '../../noyau/monde/batiment/meubles';
import { mobilierDecrit, mobilierDOffice } from '../../noyau/monde/batiment/mobilierDOffice';
import type { Point } from '../../noyau/monde/batiment/plan';
import { maisonsVoisines, signalementsDuBatiment } from '../../noyau/monde/batiment/verifications';
import { EYE_H } from '../../noyau/monde/relief';
import type { Scene } from '../../noyau/monde/scene';
import { decorsDuBati, obstaclesDesDecors } from '../../noyau/monde/volume/passagesDuCorps';

/** Ce que lit le jugement d'un secteur : sa scène, et les contours des maisons d'autres secteurs qui la bordent. */
export interface InterieursAJuger { scene: Scene; autour: Point[][] }

const etagesDe = ({ batisseur: b }: NonNullable<Scene['emprises']>[number]) => b?.type === 'maisonMarchande' ? b.floors : 0;

/** Ce que les intérieurs d'un secteur ont à redire, en français ; aucun quand tout s'y dessert. */
export function signalementsDesInterieurs({ scene, autour }: InterieursAJuger, cat: Catalogue): string[] {
  const maisons = (scene.emprises ?? []).filter((e) => etagesDe(e) > 1);
  if (!scene.emprises?.some((e) => etagesDe(e)) && !scene.batiments?.length) return [];
  const { auSol, foyers } = decorsDuBati(scene, cat);
  const { escaliers, batiments, plans, sansAcces, conduits, portes, vitres } = releverLeBati(scene, { auSol: [...auSol, ...autour], foyers });
  const desservies = new Set([...escaliers.map((s) => s.emprise), ...batiments.flatMap((b) => b.emprises)]);
  const isoles = maisons.filter((e) => !desservies.has(e.id) || sansAcces.some((s) => s.emprise === e.id && s.niveaux.some((n) => n < etagesDe(e))));
  const meubles = obstaclesDesDecors(scene, cat, EYE_H), pleins = [...battantsOuverts(portes), ...conduits, ...meubles];
  return [...batiments.flatMap((b) => signalementsDuBatiment(b, b.plan, [...pleins, ...maisonsVoisines(scene, b, portes)])), ...isoles.map((e) => e.id),
    ...signalementsDesMeubles(scene, cat, { portes, conduits, vitres, plans }, (decor) => decor).map(({ dit }) => dit),
    ...mobilierDOffice(scene, { batiments, vitres, conduits, portes }, cat).flatMap((m) => m.manques().map((quoi) => t(`bati.signalement.maison-sans-${quoi}`, { maison: m.emprise }))),
    ...mobilierDecrit(scene, { batiments, conduits }, cat).flatMap((m) => m.manques().map(({ quoi, local }) => t(`bati.signalement.maison-sans-${quoi}`, { maison: local ? `${m.emprise}, ${local}` : m.emprise })))];
}

/** Un appel n'étale jamais une collection de la taille de la ville : ses arguments passent par la pile, courte dans un fil de fond. */
const ARGUMENTS_AU_PLUS = 5_000;
const { push } = Array.prototype;

/** Ce que `juger` rend, où étaler plus de `ARGUMENTS_AU_PLUS` éléments dans un seul `push` échoue. */
export function sansEtalement<T>(juger: () => T): T {
  Array.prototype.push = function (...ajouts: unknown[]) {
    if (ajouts.length === 1) { this[this.length] = ajouts[0]; return this.length; }
    if (ajouts.length > ARGUMENTS_AU_PLUS) throw new RangeError(`${ajouts.length} éléments étalés dans un seul push`);
    return Reflect.apply(push, this, ajouts);
  };
  try { return juger(); } finally { Array.prototype.push = push; }
}
