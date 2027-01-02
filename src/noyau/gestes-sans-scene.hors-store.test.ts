/**
 * LES GESTES D'EXPLORATION SANS SCÈNE (#5292). Question tenue ici : en exploration sans scène, quels gestes le groupe
 * peut-il jouer ? Ceux dont le corps ne lit pas la scène : la carte du monde, l'écran du lieu et la désignation du
 * meneur, refusés à l'écran hors du siège du monde ; aucun geste spatial. La projection les sert hors du plateau (`gestes`), qui
 * reste nul sans scène.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { type Scene } from './monde/scene';
import { gestesDExploration } from './gestesDExploration';
import { initialNet, type NetState } from './etat';
import { projeter } from '../hote/projection';
import { refusDesGestesDExploration } from '../hote/ecran.testkit';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { scenario as fluvial } from '../scenes/test-scenarios/15-commerce-fluvial';
import type { Combatant } from '../engine/types';
import { avecLaPosition } from './compagnies';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const A = idDuPretire('a');
const B = idDuPretire('b');
const hero = (id: string): Combatant =>
  combattantDeTest({ id, label: id.toUpperCase(), camp: 'groupe', species: 'humains-reiklander', xp: 0, wounds: blessuresDeBase(12, 12), conditions: [], movement: 4 });

/** Une salle dont la sortie en (8,5) offre un geste de marche, le groupe en (5,5). */
function salleASortie(): Scene {
  const s = emptyScene('salle', 12, 12);
  s.entities = [{ id: 'hs', kind: 'heroStart', pos: { x: 5, y: 5 } }];
  return { ...s, triggers: [{ id: 'sortie', rect: { x: 8, y: 5, w: 1, h: 1 }, flow: { kind: 'effet', effet: { type: 'transition', scene: { id: 'ailleurs' } } } }] } as Scene;
}

/** Le groupe A, B en exploration à un lieu de la carte fluviale, sur `scene` (`null` : sans scène), à la session `net`. */
function poser(scene: Scene | null, net: Partial<NetState> = {}) {
  const carte = fluvial.construire(idsDeTest, CAT).worldMap!;
  banc.setState({ party: [hero(A), hero(B)], scene: null, mode: 'exploration', battle: null, dialogue: null, travelPlan: null });
  if (scene) banc.getState().lancerLaScene(scene);
  banc.setState({ worldMap: carte, ...avecLaPosition(banc.getState(), { lieu: carte.routes[0].a.id }), net: { ...initialNet(), seatNames: { 0: 'Hôte', 1: 'Meneuse' }, ...net } });
}

const SANS_SCENE = [{ verbe: 'ouvrirLaCarte', args: [] }, { verbe: 'ouvrirLeLieu', args: [] }, { verbe: 'designerLeMeneur', args: [B] }];
const verbes = () => gestesDExploration(banc.getState()).map((g) => g.gestes[0]);
const BORNES = { autres: 9, offres: 9, cibles: 9, gestes: 99, entites: 9 };

describe('#5292 — les gestes d’exploration sans scène', () => {
  it('sans scène : la carte, le lieu et le meneur, sans refus en solo, aucun geste spatial', () => {
    poser(null);
    expect(verbes()).toEqual(SANS_SCENE);
    expect(gestesDExploration(banc.getState()).every((g) => g.refus === undefined)).toBe(true);
  });

  it('sans scène, un siège MJ invité tenant le monde : chez l’hôte, l’écran refuse chacun en nommant le siège MJ (#5298)', () => {
    poser(null, { mode: 'hote', mySeat: 0, gmSeat: 1, roomCode: 'ABCDEF' });
    const s = banc.getState();
    expect(SANS_SCENE.map((g) => refusDesGestesDExploration(s, g.verbe))).toEqual(SANS_SCENE.map(() => ['Meneuse décide pour le groupe.']));
  });

  it('avec scène : les mêmes, au même rang, après les gestes spatiaux', () => {
    poser(salleASortie());
    const v = verbes();
    expect(v[0]?.verbe, 'la sortie de la salle, un geste de marche').toBe('cliquerLaCase');
    expect(v.slice(-SANS_SCENE.length)).toEqual(SANS_SCENE);
  });

  it('la projection sans scène : le plateau nul, les gestes servis', () => {
    poser(null);
    const p = projeter(banc.getState(), 0, 0, BORNES);
    expect(p.exploration).toBeNull();
    expect(p.gestes?.liste.map((g) => g.gestes[0])).toEqual(SANS_SCENE);
  });
});
