/**
 * LES COMPAGNIES DE PASSAGE DANS LA SCÈNE (MyEdO/game#7827) : celles du lieu auprès de qui le groupe joue un geste, leur
 * meneur debout à une case du sol. La place vient de la compagnie et de la scène : elle ne s'écrit nulle part et ne bouge
 * pas quand une autre s'en va. PUR.
 */
import { compagniesAuLieu, type CompagnieAuLieu } from './lieuEnVue';
import { compagnieParId } from './compagnies';
import { cheminsDepuis, type Pt } from './monde/path';
import { rectJouable, startOf, type Scene } from './monde/scene';
import { memoByRefDeps } from './monde/sceneMemo';
import { sortiesDeLaScene } from './sortiesDeLaScene';
import { lieuDuGroupe } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import { chebyshev } from '../engine/grid';
import { hash32 } from '../lib/hash';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** Une compagnie du lieu, son meneur (son premier membre vivant), le nombre des siens, la case où il attend et celle d'où
 *  on lui parle. */
export interface CompagnieEnScene extends CompagnieAuLieu { meneur: Combatant; effectif: number; pos: Pt; devant: Pt }

/** À combien de pas du départ de la scène une compagnie s'installe. */
const PAS_DU_DEPART = { min: 4, max: 11 };
/** Le plus petit écart, en cases, d'une compagnie à une personne de la scène, à une sortie, à une autre compagnie. */
const ECART = { personne: 3, sortie: 4, compagnie: 3 };

type Place = Pick<CompagnieEnScene, 'pos' | 'devant'>;

const placesParScene = memoByRefDeps<Scene, Place[]>();

/** Les cases de la scène où une compagnie peut attendre : à pied du départ (`PAS_DU_DEPART`), loin de ses personnes. */
const placesDAttente = (scene: Scene, cat: Catalogue): Place[] => placesParScene(scene, [cat], () => {
  const depart = startOf(scene);
  if (!depart) return [];
  const { x, y, w, h } = rectJouable(scene);
  const z = depart.z ?? 0;
  const chemins = cheminsDepuis(scene, depart, { blocked: new Set() }, cat);
  const gens = scene.entities.filter((e) => e.kind === 'personnage');
  return Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w), z })).flatMap((pos) => {
    const chemin = chemins.vers(pos) ?? [];
    return chemin.length >= PAS_DU_DEPART.min && chemin.length <= PAS_DU_DEPART.max && gens.every((e) => chebyshev(e.pos, pos) >= ECART.personne)
      ? [{ pos, devant: chemin[chemin.length - 2] }] : [];
  });
});

/** Les compagnies du lieu dans la scène où se tient le groupe ; aucune ailleurs que dans la scène de son lieu. */
export function compagniesEnScene(s: Jeu & Partial<CatalogueDeLaPartie>): CompagnieEnScene[] {
  const ici = lieuDuGroupe(s);
  if (!ici || !s.scene || s.scene.id !== ici.scene.id || s.site) return [];
  const sorties = sortiesDeLaScene(s);
  const libres = placesDAttente(s.scene, catalogueDu(s)).filter(({ pos }) => sorties.every((x) => chebyshev(x.pos, pos) >= ECART.sortie));
  const posees: CompagnieEnScene[] = [];
  for (const c of compagniesAuLieu(s)) {
    const siens = compagnieParId(s, c.id)?.reserve.filter((m) => !m.heros.dead) ?? [];
    const [meneur] = siens;
    const rang = hash32('compagnieEnScene', c.id, s.scene.id) % Math.max(1, libres.length);
    const place = [...libres.slice(rang), ...libres.slice(0, rang)].find(({ pos }) => posees.every((autre) => chebyshev(autre.pos, pos) >= ECART.compagnie));
    if (meneur && place) posees.push({ ...c, meneur: meneur.heros, effectif: siens.length, ...place });
  }
  return posees;
}
