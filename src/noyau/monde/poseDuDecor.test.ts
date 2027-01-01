/**
 * La pose d'un décor dans sa case (#3731) : son calage dans le jeu libre de son empreinte, le dessus d'un décor qui en
 * porte un autre, le pied d'un objet posé, les appuis qui ne tiennent plus, et ce que le monde en lit (volume, ligne
 * de vue).
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorsPosesSchema } from '../../data/schemas/grammaire/entiteDeScene';
import type { PropData } from '../../data/schemas/props.types';
import { calageDuDecalage, decalageDuCalage, dessusSous, empriseLocaleM } from '../../data/schemas/props.types';
import { ancreDuDecor } from './footprint';
import { lineOfSightCover } from './lineOfSight';
import { cat as catalogue, enCases, maison, rectangle, rep, sceneDe } from '../../bati.testkit';
import { appuiSous, emporterLesObjets, fauteDAppui, normaliserLesAppuis, piedDuDecor, poseDeLAncre } from './poseDuDecor';
import { type Scene, type SceneEntity } from './scene';
import { volumeDuMonde, type VolumeDuMonde } from './volume/volume';
import { LIVRE_DE_SCENE, decorBoiteDeTest } from './sceneCatalogue.testkit';
import { emptyScene } from './sceneNeuve';

const decor = (id: string, ref: string, x: number, y: number, plus: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id, kind: 'prop', decor: { id: ref }, pos: { x, y }, ...plus });
const scene = (entities: SceneEntity[], metresPerTile?: number): Scene =>
  ({ ...emptyScene('pose-du-decor', 6, 4, cat), entities, ...(metresPerTile ? { metresPerTile } : {}) });

type Primitive = PropData['volume']['primitives'][number];

const boite = (xM: number, yM: number, hauteur: number, centreX = 0): Primitive => ({
  kind: 'box',
  center: { xM: centreX, yM: 0, hM: hauteur / 2 },
  size: { xM, yM, hM: hauteur },
  material: 'bois-chene',
});

const avecVolume = (id: PropData['id'], ...primitives: Primitive[]): PropData => ({
  id,
  type: 'props',
  label: id,
  volume: { capIdentite: 'S', primitives },
});

const coffre = avecVolume('coffre', {
  kind: 'prism',
  center: { xM: 0, yM: 0.01, hM: 0.25 },
  size: { xM: 0.88, yM: 0.66, hM: 0.5 },
  slope: 'x+',
  material: 'bois-chene',
});
const tableHaute = avecVolume('table', boite(1, 0.8, 0.78));
const tableRonde = avecVolume('table-ronde-4-tabourets', {
  kind: 'cylinder',
  axis: 'h',
  center: { xM: 0, yM: 0, hM: 0.39 },
  radiusM: 0.5,
  longueurM: 0.78,
  sides: 16,
  material: 'bois-chene',
});
const lit = avecVolume('lit', boite(2, 0.8, 0.62), boite(0.35, 0.8, 0.66, -0.8));
const lettrePosee = avecVolume('lettre', boite(0.36, 0.28, 0.022));
const cat = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'props.json': [coffre, tableHaute, tableRonde, lit, lettrePosee, decorBoiteDeTest('tonneau'), { ...decorBoiteDeTest('paravent'), opaque: true }],
});

describe('calage d’un décor dans le jeu libre de son empreinte', () => {
  it('à 2 m/case, un coffre plaqué au nord recule de son jeu libre, sa serrure comprise ; centré sans calage', () => {
    // Corps du coffre au cap S : x ∈ [-0,44 ; 0,44] m, y ∈ [-0,32 ; 0,34] m dans une case de 2 m.
    expect(decalageDuCalage(coffre, { facing: 'S' }, 2, undefined)).toEqual({ x: 0, y: 0 });
    const nord = decalageDuCalage(coffre, { facing: 'S' }, 2, { x: 0, y: -1 });
    expect(nord.y).toBeCloseTo(-0.34);
    expect(decalageDuCalage(coffre, { facing: 'S' }, 2, { x: 0, y: 1 }).y).toBeCloseTo(0.33);
    expect(decalageDuCalage(coffre, { facing: 'S' }, 2, { x: 1, y: 0 }).x).toBeCloseTo(0.28);
  });

  it('le calage suit le cap : tourné d’un quart, le même coffre a son jeu libre sur l’autre axe', () => {
    expect(decalageDuCalage(coffre, { facing: 'E' }, 2, { x: 1, y: 0 }).x).toBeCloseTo(decalageDuCalage(coffre, { facing: 'S' }, 2, { x: 0, y: 1 }).y);
  });

  it('à 1 m/case, le jeu libre se resserre et le corps reste dans sa case', () => {
    const est = decalageDuCalage(coffre, { facing: 'S' }, 1, { x: 1, y: 0 });
    expect(est.x).toBeCloseTo(0.06);
  });

  it('le calage et le décalage sont inverses l’un de l’autre, et un décalage au-delà du jeu libre se borne au bord', () => {
    for (const mpt of [1, 2])
      for (const c of [{ x: 0.5, y: -0.25 }, { x: -1, y: 1 }]) {
        const retour = calageDuDecalage(coffre, { facing: 'S' }, mpt, decalageDuCalage(coffre, { facing: 'S' }, mpt, c));
        expect(retour.x).toBeCloseTo(c.x);
        expect(retour.y).toBeCloseTo(c.y);
      }
    expect(calageDuDecalage(coffre, { facing: 'S' }, 2, { x: 3, y: -3 })).toEqual({ x: 1, y: -1 });
  });
});

describe('dessus d’un décor', () => {
  it('le plateau d’une table, à 0,78 m ; rien hors de la table', () => {
    expect(dessusSous(tableHaute, { facing: 'S' }, 0.2, -0.1)).toBeCloseTo(0.78);
    expect(dessusSous(tableHaute, { facing: 'S' }, 0.6, 0)).toBeUndefined();
  });

  it('le plateau rond d’une table ronde, porté par un cylindre debout', () => {
    const rond = dessusSous(tableRonde, { facing: 'S' }, 0.3, 0.3);
    expect(rond).toBeGreaterThan(0.7);
    expect(rond).toBeLessThan(0.9);
  });

  it('le dessus d’un lit est le plus haut de ses épaisseurs à l’aplomb du point', () => {
    expect(dessusSous(lit, { facing: 'S' }, 0.4, 0)).toBeCloseTo(0.62);
    expect(dessusSous(lit, { facing: 'S' }, -0.8, 0)).toBeCloseTo(0.66);
  });

  it('un toit au-dessus des têtes ne porte rien, et laisse porter ce qu’il couvre', () => {
    const stand = avecVolume('coffre', boite(1, 0.5, 0.8, -1), { ...boite(4, 2, 0.2), center: { xM: 0, yM: 0, hM: 2.3 } });
    expect(dessusSous(stand, { facing: 'S' }, 1, 0)).toBeUndefined();
    expect(dessusSous(stand, { facing: 'S' }, -1, 0)).toBeCloseTo(0.8);
  });

  it('un couvercle bombé ne porte rien', () => {
    expect(dessusSous(coffre, { facing: 'S' }, 0, 0)).toBeUndefined();
  });
});

describe('appui d’un décor posé sur un autre', () => {
  const table = decor('table-1', 'table', 2, 1);
  const lettre = decor('lettre-1', 'lettre', 2, 1, { sur: 'table-1' });

  it('à mi-chemin entre deux caps cardinaux, le biais vaut −45° depuis le cap suivant', () => {
    const pose = { id: 'socle', kind: 'prop', pos: { x: 2, y: 1 }, facing: 'E' };
    expect(decorsPosesSchema.safeParse([{ ...pose, biaisDeg: -45 }]).success).toBe(true);
    for (const biaisDeg of [-45.01, 45]) expect(decorsPosesSchema.safeParse([{ ...pose, biaisDeg }]).success).toBe(false);
  });

  it('la surélévation est une distance finie et positive ou nulle, facultative sur la pose', () => {
    const pose = { id: 'socle', kind: 'prop', pos: { x: 2, y: 1 } };
    for (const d of [pose, { ...pose, sureleveM: 0 }, { ...pose, sureleveM: 2.45 }]) expect(decorsPosesSchema.parse([d])).toEqual([d]);
    for (const sureleveM of [-0.1, Infinity, NaN]) expect(decorsPosesSchema.safeParse([{ ...pose, sureleveM }]).success).toBe(false);
  });

  it('chaque surélévation se transmet une seule fois aux objets portés', () => {
    const socle = { ...table, sureleveM: 1.2 }, support = { ...lettre, sureleveM: 0.1 };
    const pile = decor('pile', 'lettre', 2, 1, { sur: support.id });
    const s = scene([socle, support, pile]);
    expect(piedDuDecor(s, socle, cat)).toBeCloseTo(1.2);
    expect(piedDuDecor(s, support, cat)).toBeCloseTo(2.08);
    expect(piedDuDecor(s, pile, cat)).toBeCloseTo(2.102);
  });

  it('le pied d’un objet posé est le dessus de son support ; sans appui, le sol de sa case', () => {
    const s = scene([table, lettre]);
    const autre = catalogueDeTest({ ...livreDe(cat), 'props.json': [avecVolume('table', boite(1, 0.8, 0.53)), lettrePosee] });
    expect(piedDuDecor(s, lettre, cat)).toBeCloseTo(0.78);
    expect(piedDuDecor(s, lettre, autre)).toBeCloseTo(0.53);
    expect(piedDuDecor(s, lettre, cat)).toBeCloseTo(0.78);
    expect(piedDuDecor(s, table, cat)).toBe(0);
    const pile = decor('pile', 'lettre', 2, 1, { sur: 'lettre-1' });
    expect(piedDuDecor(scene([table, lettre, pile]), pile, cat), 'sur le cachet de la première').toBeCloseTo(0.802);
  });

  it('un appui fautif est dit : support absent, autre couche, hors du dessus, chaîne qui revient sur soi', () => {
    expect(fauteDAppui(scene([lettre]), lettre, cat)).toEqual({ faute: 'support', support: 'table-1' });
    expect(fauteDAppui(scene([{ ...table, z: 1 }, lettre]), lettre, cat)?.faute).toBe('couche');
    expect(fauteDAppui(scene([table, { ...lettre, pos: { x: 4, y: 1 } }]), { ...lettre, pos: { x: 4, y: 1 } }, cat)?.faute).toBe('dessus');
    const a = decor('a', 'table', 1, 1, { sur: 'b' });
    const b = decor('b', 'table', 1, 1, { sur: 'a' });
    expect(fauteDAppui(scene([a, b]), a, cat)?.faute).toBe('cycle');
    expect(fauteDAppui(scene([table, lettre]), lettre, cat)).toBeUndefined();
  });

  it('la normalisation retire le seul appui qui ne tient plus, et rend la même scène quand tous tiennent', () => {
    const tient = scene([table, lettre]);
    expect(normaliserLesAppuis(tient, cat)).toBe(tient);
    const orpheline = normaliserLesAppuis(scene([lettre]), cat);
    expect(orpheline.entities[0]).toEqual(decor('lettre-1', 'lettre', 2, 1));
  });

  it('le support sous un point est le dessus le plus haut, jamais le décor posé ni ce qu’il porte', () => {
    const s = scene([table, lettre]);
    expect(appuiSous(s, { x: 2, y: 1 }, 0, { id: 'autre' }, cat)?.id).toBe('lettre-1');
    expect(appuiSous(s, { x: 2, y: 1 }, 0, { id: 'table-1' }, cat)).toBeUndefined();
    expect(appuiSous(s, { x: 2.1, y: 1 }, 0, { id: 'lettre-1' }, cat)?.id).toBe('table-1');
    expect(appuiSous(s, { x: 4, y: 1 }, 0, { id: 'lettre-1' }, cat)).toBeUndefined();
  });

  it('un tapis plus grand que la table reste au sol, et la table se pose dessus', () => {
    const avecTapis = catalogueDeTest({ ...livreDe(cat), 'props.json': [tableHaute, lettrePosee, avecVolume('tapis', boite(4, 4, 0.02))] }), tapis = decor('tapis-1', 'tapis', 2, 1);
    expect(appuiSous(scene([table]), { x: 2, y: 1 }, 0, tapis, avecTapis)).toBeUndefined();
    expect(appuiSous(scene([tapis]), { x: 2, y: 1 }, 0, table, avecTapis)?.id).toBe('tapis-1');
  });

  it('un décor accroché au mur ou au plafond ne repose sur rien, et rien ne repose sur lui', () => {
    const haut = { ...boite(1, 0.8, 0.4), center: { xM: 0, yM: 0, hM: 2.4 } }, avecLustre = catalogueDeTest({ ...livreDe(cat), 'props.json': [tableHaute, lettrePosee, avecVolume('lustre-a-bougies', haut)] });
    const lustre = decor('lustre-1', 'lustre-a-bougies', 2, 1), s = scene([lustre]);
    expect(appuiSous(scene([table]), { x: 2, y: 1 }, 0, lustre, avecLustre)).toBeUndefined();
    expect(appuiSous(s, { x: 2, y: 1 }, 0, lettre, avecLustre)).toBeUndefined();
    expect(appuiSous(scene([table, lustre]), { x: 2, y: 1 }, 0, lettre, avecLustre)?.id).toBe('table-1');
    expect(fauteDAppui(scene([table, { ...lustre, sur: 'table-1' }]), { ...lustre, sur: 'table-1' }, avecLustre)?.faute).toBe('dessus');
  });

  it('un décor qui bouge emporte ce qui repose sur lui, du même déplacement', () => {
    const avant = scene([table, { ...lettre, calage: { x: 0.3, y: 0 } }]);
    const apres = { ...avant, entities: avant.entities.map((e) => (e.id === 'table-1' ? { ...e, pos: { x: 3, y: 2 } } : e)) };
    const emporte = emporterLesObjets(avant, apres, 'table-1', cat);
    const l = emporte.entities.find((e) => e.id === 'lettre-1')!;
    const mpt = 2;
    const de = ancreDuDecor(avant.entities[1], mpt, cat);
    const a = ancreDuDecor(l, mpt, cat);
    expect([a.x - de.x, a.y - de.y]).toEqual([1, 1]);
    expect(l.sur).toBe('table-1');
  });

  it('la pose d’une ancre : la case qui la porte et le calage borné à son jeu libre', () => {
    const s = scene([]);
    expect(poseDeLAncre(s, decor('c', 'coffre', 0, 0), { x: 1, y: 0.5 }, cat)).toEqual({ pos: { x: 1, y: 1 }, calage: { x: 0, y: -1 } });
    expect(poseDeLAncre(s, decor('c', 'coffre', 0, 0), { x: -3, y: 9 }, cat).pos).toEqual({ x: 0, y: 3 });
  });
});

describe('ce que le monde lit d’un décor posé', () => {
  /** Les triangles de `v` en clés de sommets, et leurs hauteurs. */
  const triangles = (v: VolumeDuMonde) => v.morceaux.flatMap((m) => Array.from({ length: m.positions.length / 9 }, (_, t) => {
    const p = Array.from(m.positions.slice(t * 9, t * 9 + 9), (n) => Math.round(n * 1000) / 1000);
    return { cle: p.join(','), ys: [p[1], p[4], p[7]] };
  }));

  it('le volume pose la lettre sur le plateau de la table, à 0,78 m', () => {
    const table = decor('table-1', 'table', 2, 1);
    const seule = new Set(triangles(volumeDuMonde(scene([table]), undefined, cat)).map((t) => t.cle));
    const lettre = triangles(volumeDuMonde(scene([table, decor('lettre-1', 'lettre', 2, 1, { sur: 'table-1' })]), undefined, cat)).filter((t) => !seule.has(t.cle));
    expect(lettre.length).toBeGreaterThan(0);
    expect(Math.min(...lettre.flatMap((t) => t.ys))).toBeCloseTo(0.78);
  });

  it('un décor opaque coupe la vue même quand il n’est pas le premier de sa case', () => {
    const coupee = (...decors: SceneEntity[]) => lineOfSightCover(scene(decors), { x: 0, y: 1 }, { x: 3, y: 1 }, [], undefined, cat).blocked;
    expect(coupee(decor('t', 'tonneau', 1, 1), decor('p', 'paravent', 1, 1))).toBe(true);
    expect(coupee(decor('t', 'tonneau', 1, 1))).toBe(false);
  });
});

describe('un décor qui pend', () => {
  const lustre = (plus: Partial<SceneEntity> = {}) => decor('lustre-1', 'lustre-de-laiton', 4, 4, plus);
  const chaine = Math.max(...catalogue['props.json'].find((p) => p.id === 'lustre-de-laiton')!.volume.primitives.map((p) => empriseLocaleM(p).haut));
  const halle = (story: number) => { const e = maison('halle', rectangle(2, 2, 20, 20)); return { ...e, batisseur: { ...e.batisseur!, story, h: 2 * story + 0.32 } } as typeof e; };
  const haut = (story: number, plus?: Partial<SceneEntity>, batiments?: Parameters<typeof sceneDe>[3]) =>
    piedDuDecor(sceneDe(60, [halle(story)], [], batiments), lustre(plus), catalogue) + chaine;
  it('tient au plafond de sa pièce, basse ou haute, à chaque étage', () => {
    expect([haut(2.8), haut(4.4), haut(4.4, { z: 1 })].map((h) => Math.round(h * 100) / 100)).toEqual([2.65, 4.25, 8.97]);
  });
  it('monte au plafond du dessus par le vide d’un plancher', () => {
    const contour = enCases(rectangle(2, 2, 20, 20)).map(({ x, y }) => ({ x: x * rep.metresPerTile, z: y * rep.metresPerTile })), vide = contour.map(({ x, z }) => ({ x: 3 + (x - 2) / 2, z: 3 + (z - 2) / 2 }));
    expect(haut(3.2, undefined, [{ id: 'halle', emprises: ['halle'], pieces: [{ id: 'haut', label: 'Haut', niveau: 1, contour, vides: [vide] }] }])).toBeCloseTo(6.57);
  });
  it('garde la hauteur de sa chaîne hors d’une maison', () => {
    expect(piedDuDecor(sceneDe(60, []), lustre(), catalogue)).toBe(0);
  });
});
