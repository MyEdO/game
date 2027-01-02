import { describe, expect, it } from 'vitest';
import { avecLaLisiere, sceneEnJeu, type Lisiere } from './lisiere';
import { terrainDuPourtour } from './lumiereDeLaScene';
import { arena } from './mapSpec';
import { dansLaZoneJouable, isWalkable, startOf, tileAt, type Scene, type SceneEntity } from './monde/scene';
import { entiteFootTiles } from './monde/footprint';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import { paintTiles } from './sceneEdit/terrain';
import { validateScene } from './validateScene';
import { emptyNarratif } from './monde/campaignNarratif';
import { editer } from './edition/gestes';
import { ouvrirLEdition, sceneEditee, vueDeLaScene, type GesteDEdition, type SessionDEdition } from './edition/session';
import { entiteDeLaSelection, type ProjetDEdition } from './sceneEditLecture';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { PropData } from '../data/schemas/props.types';
import { emptyScene } from './monde/sceneNeuve';

const VIDE = catalogueDeTest({});
const boite = (xM: number) => ({ capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM, yM: 1, hM: 1 }, material: 'bois-chene' }] }) as const satisfies PropData['volume'];
const prop = (id: string, xM: number): PropData => ({ id: idDeFixtureSousCatalogue('prop', id, undefined, VIDE), type: 'props', label: id, maison: 'décor d’épreuve', volume: boite(xM) });
/** L'arbre que la lisière sème, sa variante sans poids, le repère et un chariot de plusieurs cases. */
const [ARBRE, SANS_POIDS, REPERE, CHARIOT] = [prop('arbre-de-la-lisiere', 1), prop('decor-sans-poids', 1), prop('repere-de-la-lisiere', 1), prop('chariot-de-la-lisiere', 5)];
poserLeDataset('props', (livre) => [...livre, ARBRE, SANS_POIDS, REPERE, CHARIOT]);

const lisiere = (id: string, densite: number, bandes = [{ min: 1, max: 3, densite, decors: [{ decor: { id: ARBRE.id }, poids: 1 }, { decor: { id: SANS_POIDS.id }, poids: 0 }] }]) =>
  ({ id: idDeFixtureSousCatalogue('lisiere', id, undefined, VIDE), type: 'lisieres' as const, label: id, bords: ['nord' as const, 'ouest' as const], bandes });
/** Une lisière pleine, une à demi, une de deux bandes (la plus loin d'un autre décor) et une de deux décors pesés, toutes au nord et à l'ouest. */
const PLEINE = lisiere('lisiere-pleine', 1);
const DEMIE = lisiere('lisiere-demie', 0.5);
const BANDES = lisiere('lisiere-en-bandes', 1, [{ min: 3, max: 3, densite: 1, decors: [{ decor: { id: REPERE.id }, poids: 1 }] }, { min: 1, max: 1, densite: 1, decors: [{ decor: { id: ARBRE.id }, poids: 1 }] }]);
const MELEE = lisiere('lisiere-melee', 1, [{ min: 1, max: 3, densite: 1, decors: [{ decor: { id: SANS_POIDS.id }, poids: 0 }, { decor: { id: ARBRE.id }, poids: 1 }, { decor: { id: REPERE.id }, poids: 1 }] }]);
poserLeDataset('lisieres', (livre) => [...livre, PLEINE, DEMIE, BANDES, MELEE]);

/** Une arène de 6 × 4 cases, le départ du groupe en (2, 3). */
const ARENE = arena({ id: 'arene-de-la-lisiere', label: 'Arène', w: 6, h: 4, heroStart: { x: 2, y: 3 } });
const entouree = (type: { id: Lisiere['lisiere'] } = PLEINE, scene: Scene = ARENE, reperes: Lisiere['reperes'] = []) => avecLaLisiere(scene, { lisiere: type.id, largeur: 3, reperes });
const semes = (scene: Scene) => scene.entities.filter((e) => e.id.startsWith('lisiere-') && !e.id.startsWith('lisiere-repere'));
const cle = (p: { x: number; y: number }) => `${p.x},${p.y}`;

describe('la lisière d’une scène générée (#6459)', () => {
  it('agrandit la grille de chaque côté, l’arène en zone jouable, sa lisière déclarée et ses repères posés, rien de semé', () => {
    const s = entouree(PLEINE, ARENE, [{ decor: REPERE.id, x: 7, y: -2 }]);
    expect(s.dimensions).toEqual({ w: 12, h: 10 });
    expect(s.zoneJouable).toEqual({ x: 3, y: 3, w: 6, h: 4 });
    expect(s.lisiere).toEqual({ id: PLEINE.id });
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) expect(tileAt(s, x + 3, y + 3)).toBe(tileAt(ARENE, x, y));
    expect(startOf(s)).toEqual({ x: 5, y: 6 });
    expect(s.entities.filter((e) => e.kind === 'prop').map((e) => [e.decor?.id, e.pos])).toEqual([[REPERE.id, { x: 10, y: 1 }]]);
    expect(isWalkable(s, 0, 0)).toBe(false);
    expect(isWalkable(s, 3, 3)).toBe(true);
  });

  it('prolonge au dehors le sol de la case de bord la plus proche, celui du pourtour si elle est opaque', () => {
    const peinte = paintTiles(paintTiles(paintTiles(ARENE, { x: 0, y: 2 }, 'sable', 1), { x: 5, y: 0 }, 'mur', 1), { x: 0, y: 0 }, 'eau', 1);
    const s = entouree(PLEINE, peinte);
    for (const [x, y] of [[0, 5], [2, 5]]) expect(tileAt(s, x, y)).toBe('sable');
    for (const [x, y] of [[0, 0], [2, 1], [1, 3]]) expect(tileAt(s, x, y)).toBe('eau');
    for (const [x, y] of [[11, 0], [10, 3], [9, 1]]) expect(tileAt(s, x, y)).toBe(terrainDuPourtour(peinte));
    expect(tileAt(s, 11, 9)).toBe(tileAt(ARENE, 5, 3));
  });

  it('sans pourtour (en intérieur), prolonge la case de bord telle quelle', () => {
    const dedans = { ...paintTiles(ARENE, { x: 5, y: 0 }, 'mur', 1), ambiance: 'interieur' as const };
    expect(terrainDuPourtour(dedans)).toBeNull();
    expect(tileAt(entouree(PLEINE, dedans), 10, 1)).toBe('mur');
  });
});

describe('la scène en jeu sème sa lisière (#6459)', () => {
  it('sème chaque case au-delà des bords du type, coins compris, et consomme la lisière', () => {
    const s = sceneEnJeu(entouree());
    expect(s.lisiere).toBeUndefined();
    const cases = semes(s);
    expect(cases).toHaveLength(12 * 3 + 7 * 3);
    expect(cases.map((e) => e.pos)).toContainEqual({ x: 0, y: 0 });
    for (const { pos: { x, y } } of cases) {
      expect(dansLaZoneJouable(s, x, y)).toBe(false);
      expect(y < 3 || x < 3, `(${x}, ${y}) n’est ni au nord ni à l’ouest`).toBe(true);
    }
    expect(cases.filter((e) => e.decor?.id === SANS_POIDS.id)).toEqual([]);
  });

  it('dérivée deux fois de la même scène auteur, rend la même référence', () => {
    const ecrite = entouree(DEMIE);
    expect(sceneEnJeu(ecrite)).toBe(sceneEnJeu(ecrite));
  });

  it('sème chaque bande à sa profondeur', () => {
    const s = sceneEnJeu(entouree(BANDES));
    const profondeur = ({ x, y }: { x: number; y: number }) => Math.max(3 - x, 3 - y, x - 8, y - 6);
    expect(new Set(semes(s).filter((e) => e.decor?.id === REPERE.id).map((e) => profondeur(e.pos)))).toEqual(new Set([3]));
    expect(new Set(semes(s).filter((e) => e.decor?.id === ARBRE.id).map((e) => profondeur(e.pos)))).toEqual(new Set([1]));
  });

  it('laisse nues les cases où une entité tient et celles dont le sol ne porte pas', () => {
    const chariot: SceneEntity = { id: 'chariot', kind: 'prop', decor: { id: CHARIOT.id }, pos: { x: 0, y: 1 } };
    const empreinte = entiteFootTiles(chariot, 2).map(cle);
    expect(empreinte.length).toBeGreaterThan(1);
    const base = entouree(PLEINE, ARENE, [{ decor: REPERE.id, x: -1, y: -1 }]);
    const s = sceneEnJeu({ ...paintTiles(base, { x: 1, y: 0 }, 'eau', 1), entities: [...base.entities, chariot] });
    const prises = new Set(semes(s).map((e) => cle(e.pos)));
    for (const c of [...empreinte, '1,0', '2,2']) expect(prises.has(c), c).toBe(false);
    expect(prises.has('0,0')).toBe(true);
  });

  it('laisse nues les cases qu’un toit couvre (#6476)', () => {
    const base = entouree();
    const s = sceneEnJeu({ ...base, architecture: [{ id: 'remise', storeys: [], facades: [], masses: [{ id: 'toit', z: 0, footprint: [{ x: 0, y: 0, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 45, material: { id: 'tuile' } }] }] });
    const prises = new Set(semes(s).map((e) => cle(e.pos)));
    for (const c of ['0,0', '1,0', '0,1', '1,1']) expect(prises.has(c), c).toBe(false);
    expect(prises.has('2,0')).toBe(true);
  });

  it('tire chaque décor de la bande à son poids', () => {
    expect(new Set(semes(sceneEnJeu(entouree(MELEE))).map((e) => e.decor?.id))).toEqual(new Set([ARBRE.id, REPERE.id]));
  });

  it('sème à graine de la scène : la même pour la même scène, une autre pour une autre', () => {
    const poses = (id: string) => semes(sceneEnJeu(entouree(DEMIE, { ...ARENE, id }))).map((e) => [e.decor?.id, e.pos, e.facing]);
    expect(poses('a')).toEqual(poses('a'));
    expect(poses('a')).not.toEqual(poses('b'));
  });
});

describe('une scène écrite qui déclare sa lisière (#6459)', () => {
  /** Une cour de 2 × 2 cases dont seule la case sud-est se joue, sa lisière pleine au nord et à l'ouest. */
  const cour = (): Scene => ({ ...emptyScene('cour-a-lisiere', 2, 2), zoneJouable: { x: 1, y: 1, w: 1, h: 1 }, lisiere: { id: PLEINE.id } });
  const point = (x: number, y: number) => ({ case: { x, y }, f: { x, y } });
  const ouverte = (): SessionDEdition => ouvrirLEdition({ scenes: [cour()], narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false });

  it('entre au registre semée', () => {
    resetSceneRegistry();
    expect(semes(registerScene(cour())).map((e) => e.pos)).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]);
    resetSceneRegistry();
  });

  it('se montre semée à l’éditeur, qui écrit et retire sa lisière', () => {
    const s = ouverte();
    expect(semes(vueDeLaScene(s))).toHaveLength(3);
    const sans = editer(s, { geste: 'scene', patch: { lisiere: null } });
    expect([sceneEditee(sans).lisiere, semes(vueDeLaScene(sans))]).toEqual([undefined, []]);
    expect(sceneEditee(editer(sans, { geste: 'scene', patch: { lisiere: DEMIE.id } })).lisiere).toEqual({ id: DEMIE.id });
  });

  it('à lisière absente du catalogue, entre en jeu nue et l’auteur l’apprend', () => {
    const cassee = { ...cour(), lisiere: { id: 'lisiere-fantome' as Lisiere['lisiere'] } };
    const enJeu = sceneEnJeu(cassee);
    expect([enJeu.lisiere, semes(enJeu)]).toEqual([undefined, []]);
    expect(validateScene([cassee]).map((w) => w.message)).toContainEqual(expect.stringContaining('« lisiere-fantome » est absent du catalogue des lisières'));
  });

  it('laisse la copie d’un décor se poser sur une case semée', () => {
    const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
    const pose = jouer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref: ARBRE.id } }, { geste: 'appui', point: point(1, 1) });
    const copie = jouer(pose, { geste: 'dupliquer' });
    expect(copie).not.toBe(pose);
    expect(entiteDeLaSelection(sceneEditee(copie), copie.sel)?.pos).not.toEqual({ x: 1, y: 1 });
  });
});
