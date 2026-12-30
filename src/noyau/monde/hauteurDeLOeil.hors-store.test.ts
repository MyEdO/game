/**
 * LA HAUTEUR DE L'ŒIL SOUS UN PLAFOND (#3808, `hauteurDeLOeil`) : debout à ciel ouvert, abaissée sous le plancher
 * qui couvre sa case et chaque case où un pas la mène, de la marge ; un mur qui barre le pas ne l'abaisse pas. L'œil de
 * la case (`oeilDeLaCase`, #4106) ne lit que le plancher de sa propre case.
 */
import { describe, expect, it } from 'vitest';
import { EYE_H } from './relief';
import { hauteurDeLOeil, MARGE_SOUS_PLAFOND_M, oeilDeLaCase } from './iso';
import { tileAt, type Scene } from './scene';
import { addLayer, paintTiles } from '../sceneEdit/terrain';
import { paintHeight } from '../sceneEdit/murs';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { emptyScene } from './sceneNeuve';

/** Un couloir de quatre cases au rez, la dernière, (3, 0), couverte d'un plancher à `plancher` m sur la couche 1. */
function couloir(plancher: number): Scene {
  const rez = emptyScene('couloir', 4, 1);
  const etage = paintTiles(addLayer(rez, 1), { x: 3, y: 0 }, tileAt(rez, 3, 0, 0), 1, 1);
  return paintHeight(etage, { x: 3, y: 0 }, plancher, 1, 1);
}

describe('hauteurDeLOeil', () => {
  const plancher = 1.8;
  const sous = plancher - MARGE_SOUS_PLAFOND_M;

  it('sous le plancher, l’œil garde la marge ; la case d’avant s’abaisse de même ; plus loin, et sur le plancher, debout', () => {
    const s = couloir(plancher);
    expect([0, 1, 2, 3].map((x) => hauteurDeLOeil(s, { x, y: 0, z: 0 }))).toEqual([EYE_H, EYE_H, sous, sous]);
    expect(hauteurDeLOeil(s, { x: 3, y: 0, z: 1 })).toBe(EYE_H);
  });

  it('au déplacement libre, aucune case voisine ne l’abaisse', () => {
    const s: Scene = { ...couloir(plancher), deplacement: 'libre' };
    expect([0, 1, 2, 3].map((x) => hauteurDeLOeil(s, { x, y: 0, z: 0 }))).toEqual([EYE_H, EYE_H, EYE_H, EYE_H]);
  });

  it('un mur entre la case d’avant et la case couverte ne l’abaisse pas', () => {
    const s = { ...couloir(plancher), walls: [{ x: 2, y: 0, side: 'E' as const }] };
    expect(hauteurDeLOeil(s, { x: 2, y: 0, z: 0 })).toBe(EYE_H);
    expect(hauteurDeLOeil(s, { x: 3, y: 0, z: 0 })).toBe(sous);
  });

  it('l’œil de la case (`oeilDeLaCase`) ne s’abaisse que sous le plancher de sa propre case', () => {
    const s = couloir(plancher);
    expect([0, 1, 2, 3].map((x) => oeilDeLaCase(s, { x, y: 0, z: 0 }))).toEqual([EYE_H, EYE_H, EYE_H, sous]);
    expect(oeilDeLaCase(s, { x: 3, y: 0, z: 1 })).toBe(EYE_H);
  });

  it('le rôle d’absence du catalogue change le plafond visible sans changer la scène', () => {
    const cat = catalogueDuBanc();
    const autre = catalogueDeTest({
      ...livreDe(cat),
      'terrains.json': cat['terrains.json'].map((t) => ({ ...t, absence: t.id === 'eau' ? true : undefined })),
    });
    const scene = paintTiles(couloir(plancher), { x: 3, y: 0 }, 'eau', 1, 1);
    expect(oeilDeLaCase(scene, { x: 3, y: 0 }, cat)).toBe(sous);
    expect(hauteurDeLOeil(scene, { x: 2, y: 0 }, cat)).toBe(sous);
    expect(oeilDeLaCase(scene, { x: 3, y: 0 }, autre)).toBe(EYE_H);
    expect(hauteurDeLOeil(scene, { x: 2, y: 0 }, autre)).toBe(EYE_H);
  });

  it('un plancher assez haut laisse l’œil debout', () => {
    expect(hauteurDeLOeil(couloir(EYE_H + MARGE_SOUS_PLAFOND_M), { x: 3, y: 0, z: 0 })).toBe(EYE_H);
  });
});
