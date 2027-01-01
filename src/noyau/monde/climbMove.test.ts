import { describe, it, expect } from 'vitest';
import { type Scene } from './scene';
import { type WallClimb } from './escalade';
import { chuteSurEchecDEscalade, planClimb } from './climbMove';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from '../../engine/policy';
import { LIVRE_DE_SCENE, terrainDeTest } from './sceneCatalogue.testkit';
import { terrainAbsent } from './terrain';
import { emptyScene } from './sceneNeuve';

const source = { book: 'livre-de-base', page: 165, note: 'LDB 15 l.53-57' } as const;
const appui = 'appui-de-l-escalade';
const cat = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], terrainDeTest(appui)],
  'regles.json': [{ type: 'regles', id: 'escalade', label: 'Escalade', desc: '', source, drDeChute: -4 }],
  'reglesOptionnelles.json': [
    ...REGLES_DES_FLUX,
    { type: 'reglesOptionnelles', id: 'escalade-chute-sur-echec', label: 'Chute sur échec d’escalade', citation: 'LDB 15 l.53-57, l.80-84', group: 'Combat', kind: 'flag', default: true },
  ],
  'stakes.json': [
    { type: 'stakes', id: 'escalade-test', label: 'Escalade', cascade: 'combat', source },
    { type: 'stakes', id: 'escalade-test-sans-chute', label: 'Escalade sans chute', cascade: 'combat', source },
  ],
});

// Scène 4×4 : falaise de 4 m entre le pied (2,1) à 0 m et le sommet (2,0) à 4 m ; l'arête N de (2,1)
// porte la grimpe. `climb` paramétré par test.
function cliffScene(climb: WallClimb): Scene {
  const s = emptyScene('scene-test', 4, 4, cat);
  const w = 4;
  const h = new Array(w * 4).fill(0) as number[];
  h[0 * w + 2] = 4; // (2,0) sommet à 4 m
  s.layers[0].height = h;
  s.walls = [{ x: 2, y: 1, side: 'N', climb }];
  return s;
}

const from = { x: 2, y: 1 }; // pied
const to = { x: 2, y: 0 }; // sommet

describe('planClimb', () => {
  it('échelle → franchissement d’office (pas de Test)', () => {
    const plan = planClimb(cliffScene({ kind: 'ladder' }), from, to, false, {}, cat);
    expect(plan).toEqual({ kind: 'free' });
  });

  it('en montée, le départ au pied ne risque aucune chute', () => {
    const plan = planClimb(cliffScene({ kind: 'surface' }), from, to, false, {}, cat);
    expect(plan).toMatchObject({
      kind: 'test',
      flow: { test: { skill: { id: 'escalade' }, difficulty: 'intermediaire', stake: { key: { kind: 'escalade-test-sans-chute' } } } },
      escalade: { arrivee: to },
    });
    if (plan?.kind !== 'test') throw new Error('attendu Test');
    expect(plan.escalade.chute).toBeUndefined();
  });

  it('en descente, la chute possible rejoint le pied depuis l’appui de départ', () => {
    const plan = planClimb(cliffScene({ kind: 'surface' }), to, from, false, {}, cat);
    expect(plan).toMatchObject({
      kind: 'test',
      flow: { test: { stake: { key: { kind: 'escalade-test' }, values: { metres: 4 } } } },
      escalade: { arrivee: from, chute: { type: 'fall', target: 'groupe', metres: 4, to: { ...from, z: 0 } } },
    });
  });

  it('l’appui au pied de la paroi suit le catalogue de l’escalade', () => {
    const scene = cliffScene({ kind: 'surface' });
    scene.layers[0].tiles[from.y * scene.dimensions.w + from.x] = appui;
    const livre = livreDe(cat);
    const sansAppui = catalogueDeTest({
      ...livre,
      'terrains.json': livre['terrains.json']?.map((t) => t.id === appui ? { ...t, walkable: false } : t),
    });
    const avant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      const resultats = [cat, sansAppui, cat].map((catalogue) => {
        const plan = planClimb(scene, to, from, false, {}, catalogue);
        if (plan?.kind !== 'test') throw new Error('attendu Test');
        return { kind: plan.kind, stake: plan.flow.test.stake, escalade: plan.escalade };
      });
      const avecChute = {
        kind: 'test', stake: { key: { dataset: 'combat', kind: 'escalade-test' }, values: { metres: 4 } },
        escalade: { arrivee: from, chute: { type: 'fall', target: 'groupe', metres: 4, to: { ...from, z: 0 } } },
      };
      const sansChute = {
        kind: 'test', stake: { key: { dataset: 'combat', kind: 'escalade-test-sans-chute' } },
        escalade: { arrivee: from },
      };
      expect(resultats).toEqual([avecChute, sansChute, avecChute]);
    } finally {
      brancherLeCatalogue(avant ? () => avant : null);
    }
  });

  it('la chute et la Maladresse lisent les règles du catalogue passé', () => {
    const scene = cliffScene({ kind: 'surface' });
    const sansChute = catalogueDeTest({ ...livreDe(cat), regles: { 'escalade-chute-sur-echec': false } });
    const avecDoubles = catalogueDeTest({ ...livreDe(cat), regles: { 'test-critiques-doubles': true } });
    expect(planClimb(scene, to, from, false, {}, sansChute)).toMatchObject({
      flow: { test: { stake: { key: { kind: 'escalade-test-sans-chute' } } } },
      escalade: { arrivee: from },
    });
    const plan = planClimb(scene, to, from, false, {}, cat);
    if (plan?.kind !== 'test') throw new Error('attendu Test');
    expect(chuteSurEchecDEscalade(plan.escalade, -1, 44, undefined, cat)).toBeUndefined();
    expect(chuteSurEchecDEscalade(plan.escalade, -1, 44, undefined, avecDoubles)).toBe(plan.escalade.chute);
    const doigts = catalogueDeTest({ ...livreDe(cat), 'traumas.json': [{ id: 'doigts-de-fixture', type: 'traumas', label: 'Doigts', amputation: true, effetCrb: { atteinte: 'doigts' }, desc: '', source: { book: 'livre-de-base', page: 180 } }] });
    const grimpeur = combattantDeTest({ traumas: [{ uid: 'd', label: 'Doigts', traumaId: 'doigts-de-fixture', location: 'brasG', count: 2 }] });
    expect([42, 43].map((de) => chuteSurEchecDEscalade(plan.escalade, -1, de, grimpeur, doigts))).toEqual([plan.escalade.chute, undefined]);
  });

  it('un enjeu absent du catalogue passé est refusé', () => {
    const sansEnjeu = catalogueDeTest({ ...livreDe(cat), 'stakes.json': [] });
    expect(() => planClimb(cliffScene({ kind: 'surface' }), from, to, false, {}, sansEnjeu)).toThrow('combat/escalade-test-sans-chute');
  });

  it('la chute rejoint le premier palier sous le départ et ignore les étages à niveau ou au-dessus', () => {
    const scene = cliffScene({ kind: 'surface' });
    for (const [z, hauteur] of [[1, 2], [2, 4], [3, 5]]) {
      scene.layers.push({ z, tiles: new Array(16).fill('plancher'), height: new Array(16).fill(hauteur) });
    }
    const plan = planClimb(scene, to, from, false, { fallerId: 'hero-7' }, cat);
    expect(plan).toMatchObject({
      kind: 'test',
      escalade: { chute: { type: 'fall', target: 'heros', heroId: 'hero-7', metres: 2, to: { ...from, z: 1 } } },
    });
  });

  it('la chute ignore un palier occupé et rejoint le premier appui libre en dessous', () => {
    const scene = cliffScene({ kind: 'surface' });
    scene.layers.push({ z: 1, tiles: new Array(16).fill('plancher'), height: new Array(16).fill(2) });
    const plan = planClimb(scene, to, from, false, { fallerId: 'hero-7', appuiAdmissible: (appui) => appui.z !== 1 }, cat);
    expect(plan).toMatchObject({
      kind: 'test',
      flow: { test: { stake: { key: { kind: 'escalade-test' }, values: { metres: 4 } } } },
      escalade: { chute: { metres: 4, to: { ...from, z: 0 } } },
    });
  });

  it('en montée depuis un palier, la chute part de l’appui occupé et atteint celui dessous', () => {
    const scene = cliffScene({ kind: 'surface' });
    // Le palier (couche 1, 2 m) porte le pied (2,1) et s'arrête au sommet (2,0), que porte la couche 2 (4 m), ouverte
    // au-dessus du pied ; le sol du sommet est à 1 m : l'escalade mène du palier à la couche 2 (#6633).
    scene.layers[0].height![0 * 4 + 2] = 1;
    for (const [z, hauteur, ouverte] of [[1, 2, 0 * 4 + 2], [2, 4, 1 * 4 + 2]]) {
      scene.layers.push({ z, tiles: Array.from({ length: 16 }, (_, i) => (i === ouverte ? terrainAbsent(cat) : 'plancher')), height: new Array(16).fill(hauteur) });
    }
    scene.walls = [{ ...from, z: 1, side: 'N', climb: { kind: 'surface' } }];
    const plan = planClimb(scene, { ...from, z: 1 }, { ...to, z: 2 }, false, {}, cat);
    expect(plan).toMatchObject({
      kind: 'test',
      flow: { test: { stake: { key: { kind: 'escalade-test' }, values: { metres: 2 } } } },
      escalade: { chute: { type: 'fall', metres: 2, to: { ...from, z: 0 } } },
    });
  });

  it('paroi à difficulté éditée → le Test porte cette difficulté', () => {
    const plan = planClimb(cliffScene({ kind: 'surface', difficulty: 'difficile' }), from, to, false, {}, cat);
    if (plan?.kind !== 'test') throw new Error('attendu Test');
    expect(plan.flow.test.difficulty).toBe('difficile');
  });

  it('paroi exigeant Grimpeur, Talent absent → impossible', () => {
    const plan = planClimb(cliffScene({ kind: 'surface', requiresGrimpeur: true }), from, to, false, {}, cat);
    expect(plan).toEqual({ kind: 'impossible' });
  });

  it('paroi exigeant Grimpeur, Talent présent → Test jouable', () => {
    const plan = planClimb(cliffScene({ kind: 'surface', requiresGrimpeur: true }), from, to, true, {}, cat);
    expect(plan?.kind).toBe('test');
  });

  it('arête sans grimpe → null (le geste ne s’applique pas)', () => {
    const s = cliffScene({ kind: 'surface' });
    s.walls = [{ x: 2, y: 1, side: 'N' }]; // mur nu, pas de climb
    expect(planClimb(s, from, to, false, {}, cat)).toBeNull();
  });

  // Grimpant (LDB 85 l.160-162) : `autoSucceed` — aucun jet, même sur une paroi exigeant le Talent Grimpeur.
  it('autoSucceed (Grimpant) : paroi sans Talent → free, marquée `auto`, pas de Test', () => {
    const plan = planClimb(cliffScene({ kind: 'surface', requiresGrimpeur: true }), from, to, false, { autoSucceed: true }, cat);
    expect(plan).toEqual({ kind: 'free', auto: true });
  });

  it('autoSucceed (Grimpant) : échelle → free SANS le flag `auto` (franchissement d’office générique)', () => {
    const plan = planClimb(cliffScene({ kind: 'ladder' }), from, to, false, { autoSucceed: true }, cat);
    expect(plan).toEqual({ kind: 'free' });
  });
});
