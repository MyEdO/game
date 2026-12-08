// @vitest-environment jsdom
/**
 * La pierre bâtie du plateau des pions (MyEdO/game#6518) : la projection sert les crêtes crénelées de la scène
 * (`cretesDePerimetre`) et l'appareil des flancs de chaque case, celui de l'apparence de sa crénelure ou celui que
 * nomme son terrain ; le plateau dresse les merlons sur le seul périmètre d'un bloc crénelé et couvre ses flancs des
 * assises de sa pierre.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { cleDeLaCase, terrainDeLaScene, type AppareilEnVue } from '../../src/hote/projection';
import { emptyScene, type Scene } from '../../src/noyau';
import { dessinerLePlateau } from './plateau';
import { terrainDeTest } from './plateau.testkit';

/** Une apparence à couronne et à assises du catalogue, et un terrain qui nomme l'appareil de ses flancs. */
const crenelable = () => catalogueDuProcessus()['structureAppearance.json'].find((a) => a.parapet && a.detail?.courses)!;
const terrainAppareille = () => catalogueDuProcessus()['terrains.json'].find((t) => t.appareil)!;

/** Le premier terrain à bloc plein du catalogue (`TerrainDef.solidHeightM`). */
const plein = () => catalogueDuProcessus()['terrains.json'].find((t) => t.solidHeightM !== undefined)!;

/** Une scène de 6 × 5 cases : un bloc de 2 × 2 cases en (1, 1), levé de 4 m, crénelé de `apparence` s'il y en a une ;
 *  une case levée de 4 m en (4, 3), sans crénelure ; le bloc et la case au terrain `terrain` s'il est dit. */
function scene(apparence: string | null, terrain?: string): Scene {
  const vide = emptyScene('pierre-d-epreuve', 6, 5);
  const bloc = [7, 8, 13, 14];
  const seule = 3 * 6 + 4;
  return {
    ...vide,
    layers: vide.layers.map((l) => ({
      ...l,
      tiles: l.tiles.map((t, i) => ((bloc.includes(i) || i === seule) && terrain ? terrain : t)),
      height: l.tiles.map((_, i) => (bloc.includes(i) || i === seule ? 4 : 0)),
      ...(apparence ? { crenellated: l.tiles.map((_, i) => (bloc.includes(i) ? apparence : null)) } : {}),
    })),
  };
}

const dessine = (s: Scene) => {
  const el = document.createElement('div');
  el.innerHTML = dessinerLePlateau(terrainDeLaScene(s)).svg;
  return el;
};

describe('la crénelure d’un bloc (#6518)', () => {
  const apparence = crenelable();
  const el = dessine(scene(apparence.id));
  const cotes = (plateau: Element) => [...plateau.querySelectorAll('.crete')].map((g) => `${g.getAttribute('data-cle')}/${g.getAttribute('data-cote')}`).sort();
  const perimetre = [
    `${cleDeLaCase(1, 1, 0)}/N`, `${cleDeLaCase(1, 1, 0)}/O`, `${cleDeLaCase(2, 1, 0)}/N`, `${cleDeLaCase(2, 1, 0)}/E`,
    `${cleDeLaCase(1, 2, 0)}/S`, `${cleDeLaCase(1, 2, 0)}/O`, `${cleDeLaCase(2, 2, 0)}/S`, `${cleDeLaCase(2, 2, 0)}/E`,
  ].sort();

  it('dresse une crête sur chaque côté du périmètre du bloc, aucune entre deux de ses cases', () => {
    expect(cotes(el)).toEqual(perimetre);
  });

  it('ne dresse aucune crête entre deux cases d’un bloc plein crénelé, où l’on ne marche pas', () => {
    expect(cotes(dessine(scene(apparence.id, plein().id)))).toEqual(perimetre);
  });

  it('donne à chaque crête les merlons de son apparence, un sur `merlonStep` des `merlonCount` tronçons de son arête', () => {
    const { merlonCount, merlonStep } = apparence.parapet!;
    for (const crete of el.querySelectorAll('.crete')) expect(crete.querySelectorAll('.merlon')).toHaveLength(Math.ceil(merlonCount / merlonStep));
  });

  it('pose la crête d’une case après son bloc', () => {
    const ordre = [...el.querySelectorAll('.bloc, .crete')];
    const cle = cleDeLaCase(2, 2, 0);
    expect(ordre.indexOf(el.querySelector(`.bloc[data-cle="${cle}"]`)!)).toBeLessThan(ordre.indexOf(el.querySelector(`.crete[data-cle="${cle}"]`)!));
  });

  it('assoit la crête d’un bloc plein crénelé sur son dessus, la hauteur de son bloc comprise', () => {
    const bloc = plein();
    const base = scene(null, bloc.id);
    const vue = terrainDeLaScene({ ...base, layers: base.layers.map((l) => ({ ...l, crenellated: l.tiles.map((_, i) => (i === 3 * 6 + 4 ? apparence.id : null)) })) });
    const dessus = vue.cases[3 * 6 + 4]!.hauteurM;
    expect(dessus).toBe(4 + bloc.solidHeightM!);
    expect(vue.cretes).toHaveLength(4);
    for (const crete of vue.cretes) expect(Math.min(...crete.faces.flatMap((f) => f.sommets.map(([, , hM]) => hM)))).toBe(dessus);
  });

  it('ne dresse aucun merlon sur un bloc sans crénelure', () => {
    const nu = dessine(scene(null));
    expect(nu.querySelectorAll('.bloc').length).toBeGreaterThan(0);
    expect(nu.querySelectorAll('.crete, .merlon')).toHaveLength(0);
  });
});

describe('l’appareil d’un flanc de pierre (#6518)', () => {
  it('sert à une case crénelée l’appareil de l’apparence de sa crénelure, à une case nue celui que nomme son terrain, aucun sinon', () => {
    const apparence = crenelable();
    const terrain = terrainAppareille();
    const vue = terrainDeLaScene(scene(apparence.id, terrain.id));
    expect(vue.cases[7]!.appareil).toBe(apparence.id);
    expect(vue.cases[3 * 6 + 4]!.appareil).toBe(terrain.appareil!.id);
    expect(vue.cases[0]!.appareil).toBeNull();
    expect(vue.appareils[apparence.id]).toEqual({ ...apparence.detail!.courses, face: apparence.face });
    expect(terrainDeLaScene(scene(null)).cases[3 * 6 + 4]!.appareil).toBeNull();
  });

  const appareil: AppareilEnVue = { hM: 0.5, joint: '#101010', jointW: 0.04, stagger: 0.5, blockWM: [0.5, 1], face: '#808080' };
  const cases = (nom: string | null) => [0, 4].map((hauteurM) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM, vue: 2 as const, appareil: nom }));
  const plateau = (nom: string | null) => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], aretes: [], decors: [],
      cases: cases(nom), appareils: { pierre: appareil },
    })).svg;
    return el;
  };

  it('couvre les deux flancs d’un bloc appareillé d’un motif d’assises par axe, à la face et au joint de sa pierre', () => {
    const el = plateau('pierre');
    const pans = [...el.querySelectorAll('.bloc .appareille')];
    expect(pans).toHaveLength(2);
    const motifs = pans.map((p) => el.querySelector(p.getAttribute('fill')!.slice(4, -1))!);
    expect(motifs.map((m) => m.tagName)).toEqual(['pattern', 'pattern']);
    expect(motifs.map((m) => m.getAttribute('data-axe')).sort()).toEqual(['x', 'y']);
    for (const motif of motifs) {
      expect(motif.querySelector('.face')!.getAttribute('fill')).toBe(appareil.face);
      const joints = motif.querySelector('.joints')!;
      expect(joints.getAttribute('stroke')).toBe(appareil.joint);
      expect(Number(joints.getAttribute('stroke-width'))).toBeCloseTo(appareil.jointW * 100, 3);
      const assises = new Set([...motif.querySelectorAll('rect:not(.face)')].map((r) => r.getAttribute('y')));
      expect(assises.size).toBe(Number(motif.getAttribute('height')) / (appareil.hM * 100));
      for (const bloc of motif.querySelectorAll('rect:not(.face)')) expect(Number(bloc.getAttribute('height'))).toBeCloseTo(appareil.hM * 100, 3);
    }
  });

  it('monte les assises à l’échelle du plateau : une assise de `hM` mètres tient `hM` fois la hauteur d’un mètre de flanc', () => {
    const el = plateau('pierre');
    const motif = el.querySelector('pattern.appareil')!;
    const [, , , parCentimetre] = /matrix\(([^)]+)\)/.exec(motif.getAttribute('patternTransform')!)![1].split(' ').map(Number);
    const bloc = el.querySelector('.bloc .appareille')!;
    const ys = [...bloc.getAttribute('d')!.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    const hauteurDuFlanc = Math.max(...ys) - Math.min(...ys) - 16;
    expect(parCentimetre * 100 * 4).toBeCloseTo(hauteurDuFlanc, 1);
  });

  it('laisse sans assises d’appareil le flanc d’un bloc qui n’en porte pas', () => {
    const el = plateau(null);
    expect(el.querySelectorAll('.bloc')).toHaveLength(1);
    expect(el.querySelectorAll('.appareille, pattern.appareil')).toHaveLength(0);
  });
});
