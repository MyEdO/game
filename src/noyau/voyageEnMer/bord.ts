/**
 * LA SCÈNE DU NAVIRE DE CAMPAGNE : le groupe s'y tient en route avec les gens de son bord (`gensDuBord`), et son pont est le
 * lieu de ce qui s'y joue, rencontres comprises (`abordage.ts`). Un navire à ponts flotte sur l'eau, chacun sur ses ponts ;
 * tout autre pose le plancher de son pont. MDG 56 l.91 ; MDG 77 l.11-20
 */
import type { BattleState } from '../etatDeBataille';
import { rectangleDesPonts, estUnNavireAPonts } from '../../data/schemas/catalogue/poseDesPonts';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { garanti } from '../../lib/garanti';
import { chebyshev } from '../../engine/grid';
import { maxBy } from '../../engine/pick';
import { STEP_MAX_M } from '../monde/relief';
import { heightAt, isWalkable, plafondDe, type Scene, type SceneEntity } from '../monde/scene';
import { dUnPas, walkComponentAt, type Pt } from '../monde/path';
import { provenanceDesNavires } from '../planDeNavire';
import { sceneEnJeu } from '../lisiere';
import { buildScene } from '../mapSpec';
import { addLayer, paintTiles } from '../sceneEdit/terrain';
import { paintHeight } from '../sceneEdit/murs';
import { nomDuNavire } from '../carriers';
import { HEAL_SKILL } from '../../engine/healing';
import { registerScene } from '../monde/registreDesScenes';
import { sequenceEnAttente } from '../effets/suites';
import { MAIN_RENDUE, type SignalDeSuite } from '../effets/marche';
import { coqueDuNavireDeCampagne } from './coque';
import {
  estDuBord,
  estLaSceneDAbordage,
  estLaSceneDuBord,
  gensDuBord,
  idDeLaSceneDuBord,
  nomDuPoste,
  porteurDuPoste,
  type EtatDuBord,
  type MembreEmbarque,
} from '../registresDuBord';
import { freeTilesNear } from '../summonFlow';
import type { Combatant } from '../../engine/types';
import type { CampaignVessel, Jeu, PosteDuBord } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';

/** Les cases d'eau autour des navires d'une scène de bord. */
export const LARGE_DU_BORD = 3;

/** L'entité du navire dans la scène de son bord. */
const NAVIRE = 'navire';

/** Une case où l'on se tient sur les ponts d'un navire posé, sa hauteur, et si elle est à ciel ouvert. */
interface CaseDuPont extends Required<Pt> { hauteur: number; aCiel: boolean }

/** Les cases où l'on se tient sur les ponts de chaque navire posé de `scene`, par l'id du navire. */
const casesDesPonts = memoParIdentite((scene: Scene) => memoParIdentite((cat: Catalogue) => {
  const parNavire = new Map<string, CaseDuPont[]>();
  for (const [cle, navire] of provenanceDesNavires(scene, cat).cases) {
    const [x, y, z] = cle.split(',').map(Number);
    if (!isWalkable(scene, x, y, z, undefined, cat)) continue;
    const liste = parNavire.get(navire) ?? [];
    liste.push({ x, y, z, hauteur: heightAt(scene, x, y, z), aCiel: plafondDe(scene, { x, y, z }, cat) === Infinity });
    parNavire.set(navire, liste);
  }
  return parNavire;
}));

/** LE PONT PRINCIPAL du navire posé `navire` : ses cases à ciel ouvert les plus basses au-dessus de la flottaison, à l'étage qui
 *  en porte le plus ; vide pour un navire dont `scene` ne pose pas les ponts. PUR. MDG 56 l.91 */
export function pontPrincipal(scene: Scene, navire: string, cat: Catalogue): CaseDuPont[] {
  const decouvertes = (casesDesPonts(scene)(cat).get(navire) ?? []).filter((c) => c.aCiel && c.hauteur > 0);
  const basses = decouvertes.filter((c) => c.hauteur === Math.min(...decouvertes.map((d) => d.hauteur)));
  const etages = [...new Set(basses.map((c) => c.z))].map((z) => basses.filter((c) => c.z === z));
  return maxBy(etages, (e) => e.length)?.item ?? [];
}

/** Celle des `cases` la plus proche de leur milieu. */
function milieuDe(cases: readonly CaseDuPont[]): CaseDuPont | undefined {
  const milieu = (axe: 'x' | 'y') => cases.reduce((n, c) => n + c[axe], 0) / cases.length;
  const [mx, my] = [milieu('x'), milieu('y')];
  return maxBy(cases, (c) => -Math.hypot(c.x - mx, c.y - my))?.item;
}

/** La case du pont principal de `navire` la plus proche de son milieu ; `undefined` sans ponts posés. PUR. */
export const milieuDuPont = (scene: Scene, navire: string, cat: Catalogue): CaseDuPont | undefined => milieuDe(pontPrincipal(scene, navire, cat));

/** `n` cases libres au plus, parmi `enPlace`, pour des corps comme `pose` à bord de la coque `navire` : son pont principal, du milieu
 *  de chacune des parts que rien ne relie à pied vers ses bords, ou les cases autour d'elle quand la scène ne pose pas ses ponts. */
export function placesSurLePont(scene: Scene, enPlace: Pick<BattleState, 'combatants' | 'zones'>, navire: Pick<Combatant, 'id' | 'pos'>, n: number, pose: Combatant, cat: Catalogue): Pt[] {
  const pont = pontPrincipal(scene, navire.id, cat);
  if (!pont.length) return navire.pos ? freeTilesNear(scene, enPlace, navire.pos, n, pose, cat) : [];
  const partDe = (c: CaseDuPont) => walkComponentAt(scene, c.x, c.y, c.z, cat);
  const parts = [...new Set(pont.map(partDe))].map((id) => pont.filter((c) => partDe(c) === id)).sort((p, q) => q.length - p.length);
  return parts.reduce<Pt[]>((prises, cases) => (prises.length >= n ? prises
    : [...prises, ...freeTilesNear(scene, enPlace, milieuDe(cases)!, n - prises.length, pose, cat, new Set(cases.map((c) => `${c.x},${c.y},${c.z}`)), 0)]), []);
}

/** L'ancre qui pose les ponts du navire `ref`, au cap est, leur coin nord-ouest en `coin`, et leur étendue. PUR. */
export function poserAuCoin(ref: string, coin: { x: number; y: number }, cat: Catalogue): { pos: { x: number; y: number }; w: number; h: number } {
  const r = garanti(rectangleDesPonts({}, { vehicule: { id: ref }, pos: { x: 0, y: 0 }, facing: 'E' }, cat), ref, 'ponts du navire');
  return { pos: { x: coin.x - r.x, y: coin.y - r.y }, w: r.w, h: r.h };
}

/** Les planches d'abordage jetées entre deux ponts, et leur écart en cases. Valeur maison, MDG 65 l.68 */
const planchesDAbordage = (cat: Catalogue) => garanti(entreeDe('regles', 'planches-d-abordage', cat)?.planchesDAbordage, 'planches-d-abordage', 'planches jetées');

/** Les cases d'où l'on passe d'un navire à l'autre : son pont principal, ou, sans ponts, le plancher de la scène. PUR. */
const abordsDe = (scene: Scene, navire: string, cat: Catalogue): Pick<CaseDuPont, 'x' | 'y' | 'z' | 'hauteur'>[] => {
  if (casesDesPonts(scene)(cat).has(navire)) return pontPrincipal(scene, navire, cat);
  const { cases } = provenanceDesNavires(scene, cat), { w, h } = scene.dimensions;
  return Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w), z: 0 }))
    .filter((p) => !cases.has(`${p.x},${p.y},0`) && isWalkable(scene, p.x, p.y, 0, undefined, cat)).map((p) => ({ ...p, hauteur: heightAt(scene, p.x, p.y, 0) }));
};

/** `scene` où des planches d'abordage mènent du navire `a` (`abordsDe`) à `b`, posé au nord : chacune suit une
 *  colonne, au-dessus de l'eau, sa pente praticable à pied (`STEP_MAX_M`). PUR. MDG 65 l.68 */
export function jeterLesPlanches(scene: Scene, a: string, b: string, cat: Catalogue): Scene {
  const posee = sceneEnJeu(scene, cat);
  const [de, vers] = [abordsDe(posee, a, cat), abordsDe(posee, b, cat)];
  const { cases } = provenanceDesNavires(posee, cat);
  const colonnes = [...new Set(de.map((c) => c.x))].flatMap((x) => {
    const depart = maxBy(de.filter((c) => c.x === x), (c) => -c.y)!.item;
    const arrivee = maxBy(vers.filter((c) => c.x === x), (c) => c.y)?.item;
    if (!arrivee) return [];
    const vide = depart.y - arrivee.y - 1, z = Math.max(depart.z, arrivee.z);
    const pente = (arrivee.hauteur - depart.hauteur) / (vide + 1);
    const pas = Array.from({ length: vide }, (_, i) => ({ x, y: depart.y - 1 - i, z, hauteur: depart.hauteur + pente * (i + 1) }));
    return vide < 1 || Math.abs(pente) > STEP_MAX_M || pas.some((p) => cases.has(`${p.x},${p.y},${z}`)) ? [] : [{ depart, arrivee, pas }];
  });
  const avec = (retenues: typeof colonnes): Scene => retenues.flatMap((c) => c.pas).reduce((s, p) =>
    paintHeight(paintTiles(addLayer(s, p.z, cat), p, cat['defauts-de-compilation.json'].pont.id, 1, p.z), p, p.hauteur, 1, p.z), scene);
  const essai = sceneEnJeu(avec(colonnes), cat);
  const praticables = colonnes.filter(({ depart, arrivee, pas }) =>
    [depart, ...pas, arrivee].every((p, i, chemin) => i === 0 || dUnPas(essai, chemin[i - 1], p, cat)))
    .sort((p, q) => p.pas.length - q.pas.length);
  const { auPlus, ecartCases } = planchesDAbordage(cat);
  const jetees: typeof colonnes = [];
  for (const c of praticables) {
    if (jetees.length < auPlus && jetees.every((j) => Math.abs(j.depart.x - c.depart.x) >= ecartCases)) jetees.push(c);
  }
  return avec(jetees);
}

/** La scène du navire de campagne `vessel`, sans les gens de son bord (`avecLesGensDuBord`). PUR. */
export function sceneDuNavire(vessel: CampaignVessel, cat: Catalogue): Scene {
  const aPonts = estUnNavireAPonts(vessel.vehicleId, cat);
  const { pos, w, h } = aPonts ? poserAuCoin(vessel.vehicleId, { x: LARGE_DU_BORD, y: LARGE_DU_BORD }, cat) : { pos: { x: 8, y: 4 }, w: 12, h: 6 };
  const nom = nomDuNavire(vessel, cat);
  const scene = buildScene({
    id: idDeLaSceneDuBord(vessel),
    label: nom,
    size: [w + 2 * LARGE_DU_BORD, h + 2 * LARGE_DU_BORD],
    terrain: cat['defauts-de-compilation.json'][aPonts ? 'large' : 'pont'].id,
    ambiance: 'exterieur',
    entities: [{
      id: NAVIRE, kind: 'personnage', vehicule: { id: vessel.vehicleId }, pos, facing: 'E', label: nom,
      ...(vessel.upgrades?.length ? { upgrades: structuredClone(vessel.upgrades) } : {}),
    }],
    heroStart: { x: LARGE_DU_BORD, y: LARGE_DU_BORD },
  }, cat);
  const milieu = milieuDuPont(sceneEnJeu(scene, cat), NAVIRE, cat);
  return milieu ? { ...scene, entities: scene.entities.map((e) => (e.kind === 'heroStart' ? { ...e, pos: { x: milieu.x, y: milieu.y }, z: milieu.z } : e)) } : scene;
}

/** Le navire de campagne dans la scène de son bord `scene` : sa coque, ou celle que la rencontre d'un abordage dit la sienne. PUR. */
const navireDuBord = (scene: Scene): SceneEntity | undefined => {
  const sien = scene.encounters.flatMap((e) => e.members ?? []).find((m) => m.navireDeCampagne)?.entityId.id ?? NAVIRE;
  return scene.entities.find((e) => e.id === sien);
};

/** La part des cases du bord que ses gens occupent au plus dans sa scène : les autres sont à fond de cale. */
const PART_DES_CASES = 1 / 3;
/** L'écart en cases que les gens du bord laissent à l'arrivée du groupe, et à la coque d'un navire sans ponts. */
const AUTOUR_DU_GROUPE = 1;
const AUTOUR_D_UNE_COQUE = 4;

/** Les cases que tiennent les gens du bord dans `scene`, la plus grande dispersion d'abord : celles des ponts, hors du haut des
 *  échelles, ou, sans ponts, celles du plancher autour de la coque. PUR. */
const placesDuBord = memoParIdentite((carte: Pick<Scene, 'layers'>) => memoParIdentite((cat: Catalogue) => {
  const scene = carte as Scene, navire = garanti(navireDuBord(scene), scene.id, 'navire de la scène du bord');
  const ponts = casesDesPonts(scene)(cat).get(navire.id);
  const depart = scene.entities.find((e) => e.kind === 'heroStart');
  const loin = (p: Pt, de: Pt, cases: number) => (p.z ?? 0) !== (de.z ?? 0) || chebyshev(p, de) > cases;
  const { w, h } = scene.dimensions;
  const plancher = ponts ? [] : Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w), z: 0 }))
    .filter((p) => !loin(p, navire.pos, AUTOUR_D_UNE_COQUE) && loin(p, navire.pos, 0) && isWalkable(scene, p.x, p.y, 0, undefined, cat));
  const occupees = new Set(scene.entities.filter((e) => !estDuBord(e.id)).map((e) => `${e.pos.x},${e.pos.y},${e.z ?? 0}`));
  const libres = [...(ponts ?? []).filter((c) => !ponts?.some((d) => d.x === c.x && d.y === c.y && d.z === c.z + 1 && d.hauteur === c.hauteur)), ...plancher]
    .filter((c) => !occupees.has(`${c.x},${c.y},${c.z}`) && (!depart || loin(c, { ...depart.pos, z: depart.z }, AUTOUR_DU_GROUPE)));
  return disperses(libres);
}));

/** `liste` réordonnée : tout préfixe s'étend sur son ensemble (suite de Van der Corput, base 2). PUR. */
function disperses<T>(liste: readonly T[]): T[] {
  const bits = Math.ceil(Math.log2(Math.max(1, liste.length)));
  const rang = (i: number) => Array.from({ length: bits }, (_, b) => (i >> b) & 1).reduce((n, bit) => n * 2 + bit, 0);
  return Array.from({ length: 2 ** bits }, (_, i) => rang(i)).flatMap((i) => (i < liste.length ? [liste[i]] : []));
}

/** Le membre du bord `poste` soigne-t-il les malades du bord : son rôle a la Guérison. LDB 09 l.265 ; MDG 77 l.11-20 */
const soigneABord = (poste: PosteDuBord, cat: Catalogue): boolean =>
  !('homme' in poste) && !!entreeDe('crewRoles', poste.role, cat)?.skills.some(({ id }) => id === HEAL_SKILL);

/** `scene` avec les gens du bord à leur place quand c'est celle du navire de campagne, sans eux ailleurs et pendant un combat, où montent ceux qui s'y
 *  battent (`vagueDuBord`) : chacun au profil et au
 *  nom de son poste, les soignants d'abord, autant que ses cases en tiennent (`PART_DES_CASES`) ; qui y est déjà garde sa
 *  case, qui n'est plus du bord en sort. Rend `scene` quand rien n'y change. PUR. #5155 */
export function avecLesGensDuBord<S extends Scene | null>(scene: S, s: EtatDuBord, cat: Catalogue): S {
  if (!scene) return scene;
  if (s.battle || !s.vessel || !(estLaSceneDuBord(s, scene.id) || estLaSceneDAbordage(s, scene.id)) || !navireDuBord(scene)) return sansLesGensDuBord(scene);
  const places = placesDuBord(scene)(cat);
  const gens = gensDuBord(s);
  const soignants = gens.filter(({ poste }) => soigneABord(poste, cat));
  const presents = [...soignants, ...gens.filter((m) => !soignants.includes(m))].slice(0, Math.floor(places.length * PART_DES_CASES));
  const deja = new Map(scene.entities.filter((e) => estDuBord(e.id)).map((e) => [e.id, e]));
  if (presents.length === deja.size && presents.every((m) => deja.has(m.id))) return scene;
  const gardes = presents.flatMap((m) => deja.get(m.id) ?? []);
  const prises = new Set(gardes.map((e) => `${e.pos.x},${e.pos.y},${e.z ?? 0}`));
  const libres = places.filter((p) => !prises.has(`${p.x},${p.y},${p.z}`))[Symbol.iterator]();
  const entites = presents.map((m): SceneEntity => deja.get(m.id) ?? enEntite(m, garanti(libres.next().value, m.id, 'case du bord'), cat));
  return { ...scene, entities: [...scene.entities.filter((e) => !estDuBord(e.id)), ...entites] };
}

/** L'entité de scène du `membre` du bord à la case `p`. PUR. */
function enEntite({ id, poste }: MembreEmbarque, p: Pt, cat: Catalogue): SceneEntity {
  return {
    id, kind: 'personnage', creature: { id: garanti(porteurDuPoste(poste, cat).ref, id, 'profil d’un membre du bord') }, pos: { x: p.x, y: p.y }, ...(p.z ? { z: p.z } : {}), label: nomDuPoste(poste, cat),
    ...(soigneABord(poste, cat) ? { veilleLesMalades: true } : {}),
  };
}

/** `scene` sans les gens du bord, que leur registre tient. PUR. */
export const sansLesGensDuBord = <S extends Pick<Scene, 'entities'>>(scene: S): S =>
  (scene.entities.some((e) => estDuBord(e.id)) ? { ...scene, entities: scene.entities.filter((e) => !estDuBord(e.id)) } : scene);

/** La scène du navire de campagne, où le groupe de `s` se tient, enregistrée : le paquet de campagne ne la porte pas. */
export function reposerLaSceneDuBord(s: Pick<Jeu, 'vessel' | 'scene'>, cat: Catalogue): void {
  if (s.vessel && estLaSceneDuBord(s, s.scene?.id)) registerScene(sceneDuNavire(s.vessel, cat), cat);
}

/** Le groupe en route sur le navire de campagne se tient dans la scène de son navire, tel qu'il est au départ, où il entre s'il n'y est pas : depuis la
 *  minute où il y monte, ou, au retour d'un abordage, celle où il s'y tenait déjà (`Jeu.enSceneDepuis`). Rend `MAIN_RENDUE`
 *  quand son arrivée ouvre une séquence, qui fait attendre la route. MDG 77 l.11-20 ; #5155 */
export function embarquer(get: Get, set: SetFn): SignalDeSuite {
  const { vessel, travelPlan, scene, gameTime, enSceneDepuis, catalogue } = get();
  if (!vessel || !coqueDuNavireDeCampagne(travelPlan, vessel)) return undefined;
  const id = idDeLaSceneDuBord(vessel), dejaABord = scene?.id === id;
  const attendait = sequenceEnAttente(get());
  const neuve = registerScene(sceneDuNavire(vessel, catalogue), catalogue);
  const navire = garanti(navireDuBord(neuve), id, 'navire de la scène du bord');
  if (dejaABord) set({ scene: { ...scene, label: neuve.label, entities: scene.entities.map((e) => (e.id === navire.id ? structuredClone(navire) : e)) } });
  else get().quitterLaScene(id);
  set({ enSceneDepuis: (dejaABord || estLaSceneDAbordage({ vessel }, scene?.id) ? enSceneDepuis : null) ?? gameTime });
  return !attendait && sequenceEnAttente(get()) ? MAIN_RENDUE : undefined;
}
