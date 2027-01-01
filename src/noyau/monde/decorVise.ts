/** Un décor ou une porte de la scène que vise un Sort : son corps parmi les cibles, et la place où il se pose. LDB 47 l.265, l.390 ; VDM 51 l.165 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, entreeDeLaCollection, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { emprisePlanTournee, empriseLocaleM, type PropData } from '../../data/schemas/props.types';
import { inanimateCombatant } from '../../engine/inanimate';
import type { Combatant } from '../../engine/types';
import { entiteFootTiles } from './footprint';
import type { Pt } from './path';
import { emporterLesObjets, normaliserLesAppuis } from './poseDuDecor';
import { reperesDuReleve } from './reperesDuReleve';
import { espaceDeLaScene } from './espaceDeLaScene';
import { apparenceDArete } from './facades';
import type { PorteDuBati } from './bati/portesDuBati';
import {
  isWalkable,
  leFeuBrule,
  porteEnJeu,
  structureIsDown,
  verrousDe,
  verrousDeLArete,
  wallIsOpen,
  type PorteurDeVerrous,
  type Scene,
  type SceneEntity,
  type WallSeg,
} from './scene';
import { porteBatieOuverte } from './gestesDePorte';
import { sceneMetresPerTile } from '../../geometry/grid';
import { idDeLaStructure } from '../../engine/structures';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';

/** L'entité de décor `id` de `scene`. */
export const decorDeLaScene = (scene: Pick<Scene, 'entities'> | null | undefined, id: string): SceneEntity | undefined => scene?.entities.find((e) => e.id === id && e.kind === 'prop');

/** Ce qui s'ouvre et se ferme dans une scène : la porte d'une arête, une porte du bâti, un contenant à verrous ; `ouvert` : sa porte l'est. */
export type Fermeture = { p: PorteurDeVerrous; ouvert?: boolean } & ({ arete: WallSeg } | { batie: PorteDuBati } | { contenant: SceneEntity });

/** La fermeture que nomme `id` (`PorteurDeVerrous.cle`) dans `scene` : porte en jeu et debout, porte du bâti, ou contenant à verrous. */
export function fermetureDe(scene: Scene, id: string, cat: Catalogue): Fermeture | undefined {
  const arete = scene.walls?.find((w) => idDeLaStructure(w) === id && porteEnJeu(scene, w) && !structureIsDown(scene, w));
  if (arete) return { p: verrousDeLArete(arete), ouvert: wallIsOpen(scene, arete), arete };
  const contenant = decorDeLaScene(scene, id), p = contenant && verrousDe(contenant);
  if (contenant && p) return p.verrous.length ? { p, contenant } : undefined;
  const batie = scene.deplacement === 'libre' ? espaceDeLaScene(scene, cat).bati.portes.find((x) => x.id === id) : undefined;
  return batie && { p: verrousDe(batie), ouvert: porteBatieOuverte(scene, batie), batie };
}

/** Le corps inanimé de l'arête `w` de `scene`, sur son arête. VDM 57 l.66 */
export function corpsDeLArete(scene: Scene, w: WallSeg, cat: Catalogue): Combatant {
  const apparence = garanti(entreeDeLaCollection(cat['structureAppearance.json'] ?? [], apparenceDArete(scene, w), cat), idDeLaStructure(w), 'apparence de l’arête');
  return { ...inanimateCombatant({ id: idDeLaStructure(w), label: apparence.label, refId: apparence.id, bodyShape: 'structure' }, cat), pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: w.side, z: w.z ?? 0 } };
}

/** Le corps du décor ou de la porte `id` de `scene` : un objet inanimé à sa place, dérivé à chaque lecture. */
export function decorVise(scene: Scene | null | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const ent = decorDeLaScene(scene, id);
  if (!ent) {
    const porte = scene && fermetureDe(scene, id, cat);
    if (!porte) return undefined;
    if ('arete' in porte) return corpsDeLArete(scene, porte.arete, cat);
    if (!('batie' in porte)) return undefined;
    const { x, z, baseM = 0 } = porte.batie, { enScene } = reperesDuReleve(scene);
    return { ...inanimateCombatant({ id, label: t('decor.porte'), refId: id, bodyShape: 'objet', inert: true }, cat), pos: espaceDeLaScene(scene, cat).pointA(enScene({ x, y: z }), baseM) };
  }
  const label = ent.label ?? entreeDe('props', ent.decor?.id, cat)?.label ?? ent.id;
  return { ...inanimateCombatant({ id, label, refId: ent.decor?.id ?? id, bodyShape: 'objet', inert: true }, cat), pos: { ...ent.pos, z: ent.z ?? 0 } };
}

/** Les cases que couvre `ent` dans `scene`, à son étage. */
export const casesDuDecor = (scene: Scene, ent: SceneEntity, cat: Catalogue): Pt[] => entiteFootTiles(ent, sceneMetresPerTile(scene), cat).map((p) => ({ ...p, z: ent.z ?? 0 }));

/** `scene` où l'entité `id` se tient en `to`, ce qu'elle porte avec elle, ce qui ne tient plus sur rien retombé au sol. PUR. */
export function deplacerLEntite(scene: Scene, id: string, to: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const pose = { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, pos: { x: to.x, y: to.y }, z: to.z ?? e.z } : e)) };
  return normaliserLesAppuis(emporterLesObjets(scene, pose, id, cat), cat);
}

/** `scene` où l'entité `id` ne se cache plus (`combat.hiddenUntilCombat`) : elle entre en scène. PUR. */
export const montrerLEntite = (scene: Scene, id: string): Scene => ({
  ...scene, entities: scene.entities.map((e) => {
    if (e.id !== id || !e.combat?.hiddenUntilCombat) return e;
    const { hiddenUntilCombat: _, ...combat } = e.combat;
    return { ...e, combat };
  }),
});

/** `scene` où l'entité `id` se tient hors de vue. PUR. */
export const cacherLEntite = (scene: Scene, id: string): Scene => ({
  ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, combat: { ...e.combat, hiddenUntilCombat: true } } : e)),
});

/** `scene` hors du décor `id` et de ce qu'il porte. */
export const sansLeDecor = (scene: Scene, id: string): Scene => ({ ...scene, entities: scene.entities.filter((e) => e.id !== id && e.sur !== id) });

/** Le décor `id` tient-il en `to` : chaque case de son empreinte y est praticable, hors de lui-même et de ce qu'il porte ? VDM 51 l.165 */
export function decorTientEn(scene: Scene, id: string, to: Pt, cat: Catalogue): boolean {
  const ent = decorDeLaScene(scene, id);
  if (!ent) return false;
  const sansLui = sansLeDecor(scene, id);
  return casesDuDecor(scene, { ...ent, pos: { x: to.x, y: to.y }, z: to.z ?? ent.z }, cat).every((p) => isWalkable(sansLui, p.x, p.y, p.z ?? 0, undefined, cat));
}

/** Le type du décor `e`, quand c'est un feu nu qui brûle dans `scene`. */
export function propEnFeu(scene: Pick<Scene, 'flags'>, e: SceneEntity, cat: Catalogue): PropData | undefined {
  const prop = e.kind === 'prop' ? entreeDe('props', e.decor?.id, cat) : undefined;
  return prop?.light?.feu && leFeuBrule(scene, e.id) ? prop : undefined;
}

/** La largeur de la flamme du décor `e`, en mètres : celle de la primitive de son type qui émet, à son échelle ; 0 sans elle. VDM 63 l.164-166 */
export function largeurDeLaFlammeM(e: SceneEntity, cat: Catalogue): number {
  const flamme = entreeDe('props', e.decor?.id, cat)?.volume.primitives.find((p) => p.emet);
  if (!flamme) return 0;
  const { x0, x1, y0, y1 } = empriseLocaleM(flamme);
  return Math.max(x1 - x0, y1 - y0) * (e.echelle ?? 1);
}

/** La plus grande dimension du décor `id`, en mètres ; 0 sans corps. CRB 070 l.537 */
export function plusGrandeDimensionM(scene: Pick<Scene, 'entities'>, id: string, cat: Catalogue): number {
  const ent = decorDeLaScene(scene, id), prop = ent && entreeDe('props', ent.decor?.id, cat);
  const plan = prop && emprisePlanTournee(prop, ent, () => true);
  if (!plan) return 0;
  const hauteurs = prop.volume.primitives.map(empriseLocaleM);
  return Math.max(plan.x1 - plan.x0, plan.y1 - plan.y0, Math.max(...hauteurs.map((h) => h.haut)) - Math.min(...hauteurs.map((h) => h.bas))) * (ent?.echelle ?? 1);
}
