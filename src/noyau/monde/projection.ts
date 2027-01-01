/** La PROJECTION d'un corps, poussé ou tiré, d'un pas forcé après l'autre jusqu'à ce qui l'arrête ou d'où il tombe.
 *  LDB 47 l.477 ; LDB 15 l.80 ; LDB 85 l.213 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { distanceEntre } from '../../engine/grid';
import { echelleDe, estContinue, type Echelle } from '../../geometry/grid';
import { pasDansLeVide } from '../fallMove';
import type { PiedPose } from './espaceDeLaScene';
import { footprintTiles } from './footprint';
import { grilleDesMasses, masseOcculte } from './opacite';
import {
  aDistance, admisSurLaCase, auxCotesTenus, coteEn, coteTenu, eauxDuNageur, flancRelie, footFits, marcheLibre, pointDeCase, pz, relieeAPied, tileKey as key,
  tousLesCorps, walled, wallEdges, type MoveEnv, type Pt,
} from './path';
import { gradeBetween } from './relief';
import { dansLaZoneJouable, heightAt, isWalkable, plancherPresent, tileAt, type Scene } from './scene';
import { entityBlockedAt } from './sceneRules';
import { decorDuTerrain, terrainDeCoque, terrainOpaque } from './terrain';

/** Le corps poussé de la case `de` heurte-t-il la colonne voisine `vers`, où aucune surface ne lui est reliée à pied ? Un mur
 *  ou un garde-corps à l'arête, le bord de la zone jouable, une masse qui le dépasse (`masseOcculte`), une dalle, un décor ou
 *  un terrain plein à sa hauteur, une falaise qui monte. Une eau ou un vide n'en est pas un. LDB 47 l.477 */
function heurteLaColonne(scene: Scene, de: Pt, vers: Pt, cat: Catalogue): boolean {
  if (pasDansLeVide(scene, de, vers, cat).barrent.length || !dansLaZoneJouable(scene, vers.x, vers.y)) return true;
  const pied = heightAt(scene, de.x, de.y, pz(de));
  if (masseOcculte(grilleDesMasses(scene, cat), vers.y * scene.dimensions.w + vers.x, pied)) return true;
  const planchers = scene.layers.filter(({ z }) => plancherPresent(scene, vers.x, vers.y, z, cat)).map(({ z }) => ({ z, h: heightAt(scene, vers.x, vers.y, z) }));
  const aSaHauteur = planchers.filter(({ h }) => gradeBetween(pied, h) !== 'cliff');
  if (!aSaHauteur.length) return planchers.length > 0 && planchers.every(({ h }) => h > pied);
  return aSaHauteur.some(({ z }) => {
    const terrain = tileAt(scene, vers.x, vers.y, z, cat);
    return isWalkable(scene, vers.x, vers.y, z, undefined, cat) || entityBlockedAt(scene, vers.x, vers.y, z, cat)
      || terrainOpaque(terrain, cat) || terrain === terrainDeCoque(cat) || !!decorDuTerrain(terrain, vers.x, vers.y, z, cat);
  });
}

/** Le pas forcé `sens` (poussée, traction) du corps de `env` ancré en `p`, sur les cases qu'il y occupe (`coteTenu`), auquel il reste `reste` cases de
 *  course : la case où il passe, son empreinte entière reliée à pied sur une même couche, la plus proche de sa hauteur ;
 *  sinon celle où il TOMBE, tout entier au pied du bord, et de combien de mètres (`chute`), quand sa course porte son centre
 *  au-delà du bord ; sinon ce qu'il heurte (`heurteLaColonne`, un occupant de la case voisine), `null` quand le bord le
 *  retient, un corps tenant déjà son pied (`blocked`, `noStop`) ou le mover n'y tenant pas (`terrainsFermes`). Une diagonale passe le flanc qui se marche (`flancRelie`) ;
 *  un mur ou une falaise qui monte à l'autre l'arrête, un vide ou un sol plus bas non. LDB 15 l.12, l.80 */
function pasForce(
  scene: Scene, p: Pt, { gx, gy }: { gx: number; gy: number }, reste: number, env: MoveEnv, cat: Catalogue,
): { p: Pt; chute?: number } | { heurte: 'obstacle' | 'occupant' | null } {
  const { blocked, noStop } = env, eaux = eauxDuNageur(scene, p, cat);
  const corps = eaux ? { ...env, swim: new Set([...env.swim ?? [], ...eaux]) } : env, foot = coteEn(scene, p, corps, cat);
  const edges = wallEdges(scene), cases = footprintTiles(p, foot).map((c): Pt => ({ ...c, z: p.z })), pied = heightAt(scene, p.x, p.y, pz(p));
  const apres = ({ x, y }: Pt, pas: number): Pt => ({ x: x + pas * gx, y: y + pas * gy, z: pz(p) });
  const libre = (sur: readonly Pt[], tenues: Set<string>) => sur.every((c) => !tenues.has(key(c.x, c.y, pz(c))));
  const flancsPleins = (c: Pt, n: Pt): Pt[] => (!gx || !gy ? [] : [{ x: n.x, y: c.y }, { x: c.x, y: n.y }].filter((f) => !flancRelie(scene, c, f, n, cat, edges)));
  const falaiseAuCoin = (c: Pt, n: Pt): boolean => flancsPleins(c, n).some((f) => heurteLaColonne(scene, c, f, cat)
    && !scene.layers.some(({ z }) => plancherPresent(scene, f.x, f.y, z, cat) && gradeBetween(heightAt(scene, c.x, c.y, pz(c)), heightAt(scene, f.x, f.y, z)) !== 'cliff'));
  const passe = (c: Pt, z: number): boolean => {
    const n = { ...apres(c, 1), z }, haut = Math.max(pz(p), z);
    return relieeAPied(scene, c, n, edges, cat, eaux) && admisSurLaCase(scene, n.x, n.y, z, env, cat) && !falaiseAuCoin(c, n)
      && flancsPleins(c, n).every((f) => !walled(edges, c.x, c.y, f.x, f.y, haut) && !walled(edges, f.x, f.y, n.x, n.y, haut));
  };
  const ecart = (z: number) => Math.abs(heightAt(scene, p.x + gx, p.y + gy, z) - pied);
  const [couche] = scene.layers.map(({ z }) => z).filter((z) => cases.every((c) => passe(c, z)))
    .sort((a, b) => ecart(a) - ecart(b) || Math.abs(a - pz(p)) - Math.abs(b - pz(p)));
  if (couche !== undefined) {
    const la = pointDeCase(p.x + gx, p.y + gy, couche), cote = coteTenu(scene, la, corps, cat);
    if (footFits(scene, la.x, la.y, couche, corps, cat)) return { p: la };
    return { heurte: cote !== null && !libre(footprintTiles(la, cote).map((c) => ({ ...c, z: couche })), blocked) ? 'occupant' : 'obstacle' };
  }
  const recu = (c: Pt, n: Pt): Pt => {
    const { appui } = pasDansLeVide(scene, c, n, cat);
    return appui.kind === 'surface' ? appui.to : n;
  };
  if (cases.some((c) => !scene.layers.some(({ z }) => passe(c, z))
    && (heurteLaColonne(scene, c, apres(c, 1), cat) || falaiseAuCoin(c, recu(c, apres(c, 1)))))) return { heurte: 'obstacle' };
  if (reste < foot / 2) return { heurte: null };
  const appuis: Pt[] = [];
  for (const c of cases) for (let pas = 1; pas <= foot; pas++) {
    const { appui, barrent } = pasDansLeVide(scene, apres(c, pas - 1), apres(c, pas), cat, heightAt(scene, c.x, c.y, pz(c)));
    if (pas > 1 && barrent.length) return { heurte: 'obstacle' };
    if (pas < foot) continue;
    if (appui.kind !== 'surface' || gradeBetween(pied, appui.hauteur) !== 'cliff' || pz(appui.to) !== pz(appuis[0] ?? appui.to)) return { heurte: null };
    appuis.push(appui.to);
  }
  if (!libre(appuis, blocked) || !appuis.every(({ x, y, z }) => admisSurLaCase(scene, x, y, pz({ x, y, z }), env, cat)) || (noStop && !libre(appuis, noStop))) return { heurte: null };
  const [{ x, y, z }] = appuis;
  if (!footFits(scene, x, y, pz({ x, y, z }), corps, cat)) return { heurte: null };
  return { p: pointDeCase(x, y, z), chute: pied - heightAt(scene, x, y, z) };
}

/** Le sens d'une poussée de `from` vers `target`, nul quand ils se superposent : le pas de grille (signe de dx/dy), sur une
 *  échelle continue le vecteur réel. */
export const sensDepuis = (from: Pt, target: Pt, echelle?: Echelle): { gx: number; gy: number } => {
  const [gx, gy] = [target.x - from.x, target.y - from.y];
  return estContinue(echelle) ? { gx, gy } : { gx: Math.sign(gx), gy: Math.sign(gy) };
};

/** Où s'arrête un corps projeté : sa place, les cases (au déplacement libre les unités) parcourues, ce qu'il heurte, son
 *  chemin tel que le lisent les zones traversées (`priseDeLaTraversee`) : les cases où il entre, étage compris, au déplacement libre
 *  les points de sa ligne, départ compris ; `chute`, les mètres dont il tombe au bout. */
interface Projection { dest: Pt; parcouru: number; heurte: 'obstacle' | 'occupant' | null; chemin: PiedPose[]; chute?: number }

/** La PROJECTION d'un corps posé en `depart` sur `distance` cases du pas de grille `sens`, pas forcé après pas forcé
 *  (`pasForce`) ; au déplacement libre, sa glissade (`MarcheDansLEspace.glisser`) dans cette direction, à l'écart de tous les
 *  corps d'`env`. Seule projection de la poussée et de la traction. LDB 47 l.477 ; LDB 15 l.80 */
function projeter(scene: Scene, depart: Pt, sens: { gx: number; gy: number }, distance: number, env: MoveEnv, cat: Catalogue): Projection {
  if ((!sens.gx && !sens.gy) || distance <= 0) return { dest: { ...depart }, parcouru: 0, heurte: null, chemin: [] };
  if (scene.deplacement === 'libre') {
    const { p, heurte, chute } = marcheLibre(scene, { rayonM: env.rayonM }, cat).glisser(depart, aDistance(depart, sens.gx, sens.gy, distance), tousLesCorps(env));
    const [bord, dest] = [p, chute?.p ?? p].map((q) => pointDeCase(q.x, q.y, pz(q))), parcouru = distanceEntre(echelleDe(scene), depart, dest);
    return { dest, parcouru: distance - parcouru < 1e-6 ? distance : parcouru, heurte, chemin: [{ ...depart }, bord, ...(chute ? [dest] : [])], ...(chute && { chute: chute.metres }) };
  }
  let dest = pointDeCase(depart.x, depart.y, pz(depart));
  const chemin: PiedPose[] = [];
  for (let parcouru = 0; parcouru < distance; parcouru++) {
    const pas = pasForce(scene, dest, sens, distance - parcouru, env, cat);
    if ('heurte' in pas) return { dest, parcouru, heurte: pas.heurte, chemin };
    const bord = dest;
    dest = pas.p;
    chemin.push(...auxCotesTenus(scene, [dest], env, cat));
    if (pas.chute !== undefined) return { dest, parcouru: Math.min(distance, parcouru + coteEn(scene, bord, env, cat)), heurte: null, chemin, chute: pas.chute };
  }
  return { dest, parcouru: distance, heurte: null, chemin };
}

/** POUSSÉE en ligne : la cible recule de `tiles` cases d'un pas de grille `sens` (`sensDepuis`, `DIR8_DELTA`), au
 *  déplacement libre du vecteur `sens` (`projeter`). LDB 47 l.477 */
export function pushAway(
  scene: Scene, sens: { gx: number; gy: number }, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): Omit<Projection, 'parcouru'> & { pushed: number } {
  const { parcouru, ...r } = projeter(scene, target, sens, tiles, env, cat);
  return { ...r, pushed: parcouru };
}

/** Symétrique de `pushAway` : tire `target` VERS `anchor` de `tiles` cases au plus (Langue préhensile, LDB 85 l.213), sans
 *  jamais entrer dans la colonne d'`anchor`. Pur. */
export function pullToward(
  scene: Scene, anchor: Pt, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): Omit<Projection, 'parcouru' | 'heurte'> & { pulled: number } {
  const sens = sensDepuis(target, anchor, echelleDe(scene));
  const libre = scene.deplacement === 'libre', course = libre ? Math.min(tiles, Math.hypot(sens.gx, sens.gy)) : tiles;
  const blocked = libre ? env.blocked : new Set([...env.blocked, ...scene.layers.map(({ z }) => key(anchor.x, anchor.y, z))]);
  const { parcouru, heurte: _, ...r } = projeter(scene, target, sens, course, { ...env, blocked }, cat);
  return { ...r, pulled: parcouru };
}
