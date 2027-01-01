/**
 * NORD DE LA CARTE (`Scene.northDeg`, #1176 P2-5) — le champ neuf du schéma de scène : ses BORNES et sa
 * survie à la sauvegarde.
 *
 * Bornes : `northDeg` est un CAP, donc un angle de `[0,360[` — `setNorthDeg` y ramène toute valeur
 * (450° = 90°, −90° = 270°) et REFUSE ce qui n'est pas un angle (NaN/Infini → champ retiré, donc nord
 * implicite). Il n'y a PAS de schéma Zod pour `Scene` dans ce dépôt (les schémas Zod de `src/data/schemas`
 * couvrent les datasets `*.json`, pas le document de scène) : le setter EST la porte de validation, comme
 * pour `metresPerTile`/`ambientLight`.
 *
 * Sauvegarde : champ OPTIONNEL, absent = 0 = le nord implicite. Ce qui se teste ici, c'est que la valeur
 * authorée SURVIT au round-trip et qu'une scène qui ne le porte pas se sauve et se relit.
 */
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE } from './sceneCatalogue.testkit';
import { describe, expect, it } from 'vitest';
import { type Scene } from './scene';
import { setNorthDeg } from '../sceneEdit/racine';
import { exporterLaSauvegarde, lireSave, snapshotSave } from '../persistance/save';
import { FORMAT_SAVE } from '../persistance/formats.generated';
import { etatInitialDuJeu } from '../etatInitial';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest(LIVRE_DE_SCENE);

describe('setNorthDeg — un cap, pas un compteur', () => {
  const base = () => emptyScene('scene-test', 6, 6, CAT);

  it('ramène toute valeur dans [0,360[ et retire le champ pour ce qui n’est pas un angle', () => {
    const nord = (v: number | undefined) => setNorthDeg(base(), v).northDeg;
    expect([nord(0), nord(90), nord(359.5), nord(360), nord(450), nord(-90), nord(-360)])
      .toEqual([0, 90, 359.5, 0, 90, 270, 0]);
    expect(nord(undefined)).toBeUndefined();
    expect(nord(Number.NaN)).toBeUndefined();
    expect(nord(Number.POSITIVE_INFINITY)).toBeUndefined();
  });

  it('une scène neuve n’en porte PAS (le champ est optionnel, son absence = nord implicite)', () => {
    expect(base().northDeg).toBeUndefined();
    expect('northDeg' in setNorthDeg(setNorthDeg(base(), 120), undefined)).toBe(false);
  });

  it('est PUR : la scène d’entrée n’est jamais mutée', () => {
    const avant = base();
    setNorthDeg(avant, 200);
    expect(avant.northDeg).toBeUndefined();
  });
});

describe('Sauvegarde — le nord authoré voyage, son absence ne casse rien', () => {
  /** L'état initial du jeu, porteur de la scène. */
  const etat = (scene: Scene) => ({ ...etatInitialDuJeu(9 * 60), scene, catalogue: CAT });

  it('round-trip export → import : `northDeg` survit à l’octet près', () => {
    const scene = setNorthDeg(emptyScene('scene-test', 5, 5, CAT), 90);
    const save = snapshotSave(etat(scene), '2512-01-01T00:00:00Z');
    const relu = lireSave(exporterLaSauvegarde(save), null, CAT);
    if (typeof relu === 'string') throw new Error(`save refusée : ${relu}`);
    expect(relu.version).toBe(FORMAT_SAVE);
    expect(relu.data.scene).toMatchObject({ northDeg: 90 });
  });

  it('une scène SANS le champ se sauve et se relit, nord implicite', () => {
    const scene = emptyScene('scene-test', 5, 5, CAT);
    const save = snapshotSave(etat(scene), '2512-01-01T00:00:00Z');
    const relu = lireSave(exporterLaSauvegarde(save), null, CAT);
    if (typeof relu === 'string') throw new Error(`save refusée : ${relu}`);
    expect((relu.data.scene as Scene).northDeg).toBeUndefined();
  });
});
