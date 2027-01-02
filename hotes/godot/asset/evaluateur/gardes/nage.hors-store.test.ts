import { describe, expect, it } from 'vitest';
import { empreinte } from '../../empreinte.ts';
import { ecrireGlb } from '../../glb.ts';
import { validerManifesteDeBase } from '../../manifesteDeBase.ts';
import { baseDeTest, GLB_DE_BASE } from '../../modeles.testkit.ts';
import type { PoseDuPied } from './appuis.ts';
import { mesurerNage } from './nage.ts';

function cycle(): PoseDuPied[] {
  return [0, .08, 0, -.07, 0].map((x, i) => ({
    t: i / 4, clip: 'walk', pied: 'bout', racine: [0, 0, i / 4],
    os: [x, .2, i / 4 - .3], sommets: [[x, .3, i / 4 - .5]],
  }));
}

describe('nage propulsée par la caudale', () => {
  it('mesure la vitesse et la plus petite des deux excursions latérales', () => {
    expect(mesurerNage(cycle(), 1)).toEqual({
      ecarts: [], mesures: [{ clip: 'walk', vitesseDeclaree: 1, vitesseAuSol: 1, direction: [0, 1], pieds: [],
        nage: { os: 'bout', battement: .07, derive: 0, raccord: 0 } }],
    });
  });
  it('accepte une course transversale et une origine décalée', () => {
    const transformer = ([x, y, z]: readonly number[]) => [z + 1, y, 4 - x] as const;
    const poses = cycle().map(p => ({ ...p, racine: transformer(p.racine), os: transformer(p.os), sommets: p.sommets.map(transformer) }));
    expect(mesurerNage(poses, 1).ecarts).toEqual([]);
  });
  it('refuse la dérive, la caudale sans peau, la rupture en fin de cycle et la vitesse inexacte', () => {
    const poses = cycle();
    poses[2] = { ...poses[2], racine: [.015, 0, .5] };
    poses[4] = { ...poses[4], sommets: [[0, .32, .5]] };
    expect(mesurerNage(poses, 2).ecarts.map(e => e.code)).toEqual(['vitesse-declaree', 'derive-de-nage', 'nage-discontinue']);
    expect(mesurerNage(cycle().map(p => ({ ...p, sommets: [] })), 1).ecarts[0].code).toBe('nage-sans-surface');
  });
  it('refuse la translation rigide, le mouvement unilatéral et la nage stationnaire', () => {
    const poses = cycle();
    expect(mesurerNage(poses.map(p => ({ ...p, sommets: [[0, .3, p.t - .5]] })), 1).ecarts[0].code).toBe('caudale-immobile');
    for (const x of [0, .04]) {
      expect(mesurerNage(poses.map(p => ({ ...p, os: [x, .2, 0] })), 1).ecarts[0].code).toBe('battement-absent');
    }
    expect(mesurerNage(poses.map(p => ({ ...p, racine: [0, 0, 0] })), 1).ecarts[0].code).toBe('nage-indetectable');
  });
});

describe('déclaration d’un nageur', () => {
  const glb = ecrireGlb({
    asset: { version: '2.0' }, animations: [{ name: 'walk' }],
    nodes: [{ name: 'root', children: [1] }, { name: 'queue', children: [2] }, { name: 'bout' },
      { name: 'voile', mesh: 0, skin: 0, extras: { zone: 'Nageoires' } }],
    meshes: [{ primitives: [] }], skins: [{ joints: [0, 1, 2] }],
  }, null);
  const base = baseDeTest('nageur');
  const bornes = base.bornesArticulaires.root;
  const nageur = {
    ...base, gabarit: undefined, prises: undefined, porteur: { espece: 'nageur', taille: 'moyenne', echelleDArt: 1 },
    os: ['root', 'queue', 'bout'], bornesArticulaires: { root: bornes, queue: bornes, bout: bornes },
    zones: ['Nageoires'], chaines: { caudale: ['queue', 'bout'] }, glb: empreinte(glb),
    appuis: { ...base.appuis, pieds: [], chaineDeNage: 'caudale' },
  };
  it('conserve les obligations des marcheurs et accepte explicitement une chaîne de nage', () => {
    expect(validerManifesteDeBase(nageur, glb)).toMatchObject({ ok: true, manifeste: { appuis: { chaineDeNage: 'caudale' } } });
    expect(validerManifesteDeBase(base, GLB_DE_BASE).ok).toBe(true);
    expect(validerManifesteDeBase({ ...base, appuis: { ...base.appuis, pieds: [] } }, GLB_DE_BASE).ok).toBe(false);
  });
  it('rejette les modes mixtes et une chaîne absente, tronquée ou répétée', () => {
    for (const modif of [{ zones: [] }, { zones: ['Nageoires', 'Pieds'] }, { gabarit: base.gabarit },
      { appuis: { ...nageur.appuis, pieds: ['root'] } }, { chaines: {} },
      { chaines: { caudale: ['bout'] } }, { chaines: { caudale: ['bout', 'bout'] } }]) {
      expect(validerManifesteDeBase({ ...nageur, ...modif }, glb)).toMatchObject({
        ok: false, ecarts: expect.arrayContaining([expect.objectContaining({ ou: 'appuis.chaineDeNage' })]),
      });
    }
  });
});
