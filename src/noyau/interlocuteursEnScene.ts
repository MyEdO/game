/**
 * À QUI LE GROUPE PARLE DANS LA SCÈNE SANS QU'ELLE LE POSE (MyEdO/game#7827 ; MyEdO/game#7712) : les compagnies de passage auprès de qui il joue un
 * geste, leur meneur debout à une case du sol, et les porte-parole du lieu (`porteParoleAuLieu`). La place vient de qui parle et de la
 * scène : elle ne s'écrit nulle part et ne bouge pas quand un autre s'en va. PUR.
 */
import { compagniesAuLieu, type CompagnieAuLieu } from './lieuEnVue';
import { porteParoleAuLieu, type PorteParole } from './porteParole';
import { compagnieParId } from './compagnies';
import { cheminsDepuis, type Pt } from './monde/path';
import { rectJouable, startOf, type Scene } from './monde/scene';
import { memoByRefDeps } from './monde/sceneMemo';
import { sortiesDeLaScene } from './sortiesDeLaScene';
import { chefDeLaCompagnie } from './viesDesChefs';
import { lieuDuGroupe } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import { nombreDHommes } from '../engine/effectifs';
import { chebyshev } from '../engine/grid';
import { nomDe } from '../engine/nom';
import { hash32 } from '../lib/hash';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** Qui parle dans la scène : le meneur d'une compagnie du lieu (son premier membre vivant ; d'une compagnie franche, son capitaine, sous son nom), ce qu'elle fait et le nombre des siens, ou un porte-parole et ce qu'il dit (`PorteParole`) ;
 *  ses gestes, la case où il attend et celle d'où on lui parle. */
export interface InterlocuteurEnScene extends Pick<PorteParole, 'id' | 'nom' | 'role' | 'heros' | 'gestes'> {
  parole: PorteParole['parole'] | { de: 'compagnie'; but: CompagnieAuLieu['but']; accord: string | null; effectif: number };
  pos: Pt;
  devant: Pt;
}

/** À combien de pas du départ de la scène un interlocuteur s'installe. */
const PAS_DU_DEPART = { min: 4, max: 11 };
/** Le plus petit écart, en cases, d'un interlocuteur à une personne de la scène, à une sortie, à un autre. */
const ECART = { personne: 3, sortie: 4, autre: 3 };

/** Une case où attendre, celle d'où on lui parle, et ses pas depuis le départ. */
type Place = Pick<InterlocuteurEnScene, 'pos' | 'devant'> & { pas: number };

const placesParScene = memoByRefDeps<Scene, Place[]>();

/** Les cases de la scène où un interlocuteur peut attendre : à pied du départ (`PAS_DU_DEPART`), loin de ses personnes. */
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
      ? [{ pos, devant: chemin[chemin.length - 2], pas: chemin.length }] : [];
  });
});

/** Les compagnies du lieu et ses porte-parole dans la scène où se tient le groupe, un envoyé au plus près du départ : c'est lui qui vient au groupe ; aucun ailleurs que dans la scène de son lieu. */
export function interlocuteursEnScene(s: Jeu & Partial<CatalogueDeLaPartie>): InterlocuteurEnScene[] {
  const ici = lieuDuGroupe(s);
  if (!ici || !s.scene || s.scene.id !== ici.scene.id || s.site) return [];
  const sorties = sortiesDeLaScene(s);
  const libres = placesDAttente(s.scene, catalogueDu(s)).filter(({ pos }) => sorties.every((x) => chebyshev(x.pos, pos) >= ECART.sortie));
  const compagnies = compagniesAuLieu(s).flatMap(({ id, nom, but, accord, gestes }): Omit<InterlocuteurEnScene, 'pos' | 'devant'>[] => {
    const c = compagnieParId(s, id);
    const siens = c?.reserve.filter((m) => !m.heros.dead) ?? [];
    const capitaine = c?.franche && chefDeLaCompagnie(c);
    return siens.length ? [{ id, nom: capitaine ? nomDe(capitaine) : nom, role: nom, heros: capitaine ?? siens[0].heros, gestes, parole: { de: 'compagnie', but, accord, effectif: siens.length + nombreDHommes(c?.effectif) } }] : [];
  });
  const poses: InterlocuteurEnScene[] = [];
  const auPlusPres = [...libres].sort((a, b) => a.pas - b.pas);
  for (const x of [...porteParoleAuLieu({ ...s, catalogue: catalogueDu(s) }), ...compagnies]) {
    const rang = hash32('compagnieEnScene', x.id, s.scene.id) % Math.max(1, libres.length);
    const cases = x.parole.de === 'envoye' ? auPlusPres : [...libres.slice(rang), ...libres.slice(0, rang)];
    const place = cases.find(({ pos }) => poses.every((autre) => chebyshev(autre.pos, pos) >= ECART.autre));
    if (place) poses.push({ ...x, pos: place.pos, devant: place.devant });
  }
  return poses;
}
