import { describe, it, expect } from 'vitest';
import {
  areteDessinee, aretesDeLaCouche, aretesDeLaScene, cleDInstance, masqueDuRegard, paletteDeLApparence,
  oeilsSousPlafond, plateauDeLaScene, regardDuJeu, REGARDS, type AreteDessinee, type Regard,
} from './aretes';
import { aretesDesEmprises } from './volume/emprises';
import { edgeKey } from './facades';
import type { Pt } from './path';
import { emptyScene, heightAt, isWalkable, setDoorOpen, setDoorRevealed, setStructureDown, setTileCollapsed, type Scene, type WallSeg } from './scene';
import { blocDeLaCase, volumeDepuis, volumeDuMonde } from './volume/volume';
import { casesMontrees } from './volume/volume.testkit';
import { depuisBase64 } from '../../lib/base64';
import { METRES_PER_LEVEL, EYE_H } from './relief';
import { collectionDuCatalogue, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { estAbsent, terrainAbsent } from './terrain';
import { BARGE, bargeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { poserLesNavires, provenanceDesNavires } from '../planDeNavire';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { addLayer } from '../sceneEdit/terrain';
import { paintHeight } from '../sceneEdit/murs';
import { setSceneEmprises } from '../sceneEdit/racine';
import { meteoDuLieu } from '../meteoDuLieu';
import { voyageSous } from '../meteoDuLieu.testkit';
import type { Jeu } from '../etat';
import { LIVRE_D_AMBIANCE } from './ambianceCatalogue.testkit';
import { LIVRE_DE_SCENE, structureDeTest, terrainDeTest } from './sceneCatalogue.testkit';

const BOIS = { inset: '#806546', frame: '#503a35', cap: '#67412e', skirt: '#73543a', rubble: '#735a48', rubbleHi: '#9a7b64' };
const COURSES = { hauteurM: 0.31, jointW: 0.03, joint: '#392e29' };
const PASSERELLE = idDeFixtureSousCatalogue('terrain', 'terrain-de-la-passerelle', undefined, catalogueDeTest({}));
const barge = bargeDuLivreDeTest();
const [[cale, pont, cabine], cotes] = garanti(barge.ponts, BARGE, 'ponts du navire de test');
const CAT = catalogueDeTest({
  ...LIVRE_D_AMBIANCE,
  'terrains.json': [
    ...LIVRE_D_AMBIANCE['terrains.json'].filter((t) => t.id !== 'plancher' && t.id !== 'eau'),
    terrainDeTest('plancher', { built: true, ascii: '=', kitDEscalier: 'bois' }),
    terrainDeTest('eau', { walkable: false, ascii: '~' }),
    terrainDeTest('coque-sous-pont', { walkable: false, coqueDeNavire: true }),
    terrainDeTest(PASSERELLE, { built: true, kitDEscalier: 'bois' }),
  ],
  'structures.json': [
    ...LIVRE_D_AMBIANCE['structures.json'],
    structureDeTest('mur-en-pierre', 'mur'),
    structureDeTest('mur-de-pierre-aa', 'mur'),
    structureDeTest('mur-en-pierres-seches', 'mur'),
    structureDeTest('porte-de-ville', 'porte'),
  ],
  'structureAppearance.json': [
    { id: 'plain', type: 'structureAppearance', label: 'Mur nu du banc', kit: 'colombage', face: '#927755', post: '#382319',
      wood: BOIS, detail: { courses: COURSES }, window: { glass: '#92aeb7', mullion: '#403d36' } },
    { id: 'porte', type: 'structureAppearance', label: 'Porte du banc', kit: 'colombage', face: '#69604e', post: '#514330',
      wood: BOIS, detail: { courses: COURSES }, door: { openingFrac: 0.5, leaf: '#916b42', handle: '#3d3f48', plank: '#78573d' } },
    { id: 'solide-porte-en-bois', type: 'structureAppearance', label: 'Porte renforcée du banc', kit: 'colombage', face: '#684f3c', post: '#463925',
      wallHeightM: 3.2, door: { openingFrac: 0.5, leaf: '#967942', handle: '#434953', plank: '#785936' } },
    { id: 'porte-de-ville', type: 'structureAppearance', label: 'Porterie du banc', kit: 'porterie', face: '#73604e', post: '#493b32',
      detail: { courses: COURSES }, door: { openingFrac: 0.7, herse: { bars: 5, topFrac: 0.8, traverseFracs: [0.5], traverseColor: '#443a3e' } } },
    { id: 'mur-a-ossature-en-bois', type: 'structureAppearance', label: 'Ossature du banc', kit: 'colombage', face: '#77614e', post: '#574235' },
    { id: 'mur-de-facade-du-banc', type: 'structureAppearance', label: 'Façade du banc', kit: 'enduit', face: '#ad8a64', post: '#523626' },
    { id: 'mur-en-pierre', type: 'structureAppearance', label: 'Mur de pierre du banc', kit: 'moellons', face: '#827560', post: '#645645',
      window: { frame: '#603e32' }, parapet: { heightLevelFrac: 0.25, epaisseurM: 0.4, merlonM: 1.2, creneauM: 0.8,
        merlonHeightPx: 15, cordonM: 0.15, cordonSaillieM: 0.05, arasePx: 2 } },
    { id: 'mur-de-pierre-aa', type: 'structureAppearance', label: 'Moellons du banc', kit: 'moellons', face: '#6c756a', post: '#405247',
      detail: { courses: { ...COURSES, joint: '#33443a' } }, rubble: '#59645b' },
    { id: 'mur-en-pierres-seches', type: 'structureAppearance', label: 'Muret du banc', kit: 'pierres-seches', face: '#9b8970', post: '#5b5244', wallHeightM: 1.25 },
    { id: 'mur-de-chateau', type: 'structureAppearance', label: 'Courtine du banc', kit: 'moellons', face: '#676564', post: '#403942' },
    { id: 'cloture-en-clayonnage', type: 'structureAppearance', label: 'Clayonnage du banc', kit: 'cloture', face: '#715632', post: '#523b24' },
  ],
  'vehicles.json': [{ ...barge, ponts: [[cale, pont, cabine.replace('   r r     ', '   r       ')], cotes] }],
});
const structureAppearances = CAT['structureAppearance.json'];
const terrains = collectionDuCatalogue('terrains', CAT);

/** Une scène dont `walls` sont les murs, et dont un corps de bâtiment porte une façade d'auberge sur l'arête nord de (1, 1). */
function scene(walls: WallSeg[]): Scene {
  return {
    ...emptyScene('aretes', 4, 4, CAT),
    walls,
    architecture: [{ id: 'auberge', storeys: [], masses: [], facades: [{ id: 'devanture', z: 0, edges: [{ x: 1, y: 1, side: 'N' }], appearance: 'mur-de-facade-du-banc' }] }],
  };
}

describe('les arêtes sous le catalogue du plateau', () => {
  it('la même scène présente son mur et le pourtour de sa porte sous deux palettes privées', () => {
    const mur = { ...structureAppearances.find((a) => a.id === 'plain')!, id: 'mur-du-livre-prive' };
    const catalogue = (kit: typeof mur.kit, face: string) => catalogueDeTest({
      ...livreDe(CAT),
      'structureAppearance.json': [...structureAppearances, { ...mur, kit, face }],
    });
    const a = catalogue('colombage', '#256237');
    const b = catalogue('moellons', '#9f1732');
    const cote: WallSeg = { x: 0, y: 0, side: 'N', appearance: mur.id };
    const porte: WallSeg = { x: 1, y: 0, side: 'N', door: true, closed: true };
    const s = scene([cote, porte]);
    const premiere = aretesDeLaScene(s, a);
    const seconde = aretesDeLaScene(s, b);
    const teintes = (aretes: AreteDessinee[]) => aretes.map(({ famille, palette }) => [famille, palette.corps]);
    expect(teintes(premiere)).toEqual([['colombage', '#256237'], ['colombage', '#256237']]);
    expect(teintes(seconde)).toEqual([['moellons', '#9f1732'], ['moellons', '#9f1732']]);
    expect(teintes(aretesDeLaScene(s, a))).toEqual(teintes(premiere));
    expect(plateauDeLaScene(s, {}, [], 'immersion', a).cleDesAretes).not.toBe(plateauDeLaScene(s, {}, [], 'immersion', b).cleDesAretes);
  });
});

describe('areteDessinee — la pièce', () => {
  const piece = (s: Scene, seg: WallSeg) => areteDessinee(s, seg, CAT).piece;
  it('un mur plein, une fenêtre aux volets ouverts ou clos', () => {
    expect(piece(scene([]), { x: 0, y: 0, side: 'N' })).toBe('mur');
    expect(piece(scene([]), { x: 0, y: 0, side: 'N', window: true })).toBe('fenetre');
    expect(piece(scene([]), { x: 0, y: 0, side: 'N', window: true, shuttered: true })).toBe('fenetre-close');
  });
  it('une porte fermée, puis ouverte en jeu', () => {
    const porte: WallSeg = { x: 0, y: 0, side: 'E', door: true, closed: true };
    const s = scene([porte]);
    expect(piece(s, porte)).toBe('porte-fermee');
    expect(piece(setDoorOpen(s, 0, 0, 'E', 0, true), porte)).toBe('porte-ouverte');
  });
  it('une porte secrète est un mur tant qu’elle n’est pas révélée', () => {
    const secrete: WallSeg = { x: 0, y: 0, side: 'E', door: true, closed: true, secret: { difficulty: 'complexe', face: 'les-deux' } };
    const s = scene([secrete]);
    expect(piece(s, secrete)).toBe('mur');
    expect(piece(setDoorRevealed(s, 0, 0, 'E', 0, true), secrete)).toBe('porte-fermee');
  });
  it('une structure abattue est une brèche', () => {
    const mur: WallSeg = { x: 0, y: 0, side: 'N', structure: 'mur-en-pierre' };
    expect(piece(setStructureDown(scene([mur]), 0, 0, 'N', 0, true), mur)).toBe('breche');
  });
  it('une échelle (LDB 15 l.55), haute du dénivelé des deux cases qu’elle sépare, dressée de la plus basse', () => {
    const echelle: WallSeg = { x: 1, y: 2, side: 'N', climb: { kind: 'ladder' } };
    const s = paintHeight(scene([echelle]), { x: 1, y: 1 }, 3, 1);
    expect(areteDessinee(s, echelle, CAT)).toMatchObject({ piece: 'echelle', hauteurM: 3, pied: 0 });
    const paroi: WallSeg = { ...echelle, climb: { kind: 'surface' } };
    expect(areteDessinee(paintHeight(scene([paroi]), { x: 1, y: 1 }, 3, 1), paroi, CAT), 'une paroi à escalader reste un mur, de la même étendue').toMatchObject({ piece: 'mur', hauteurM: 3, pied: 0, escaladee: true });
    expect(areteDessinee(scene([paroi]), paroi, CAT), 'sans pas qui monte, rien ne s’y escalade').not.toHaveProperty('escaladee');
  });
  it('une échelle qui monte à l’étage au-dessus d’une case du rez où l’on ne se tient pas (#6633), haute de la cote de la case de l’étage où elle mène moins son pied', () => {
    const echelle: WallSeg = { x: 1, y: 2, side: 'N', climb: { kind: 'ladder' } };
    const plat = scene([echelle]);
    const base: Scene = { ...plat, layers: [{ ...plat.layers[0], tiles: plat.layers[0].tiles.map((t, i) => (i === 4 + 1 ? terrainAbsent(CAT) : t)) }] };
    const etage = 3.5;
    const s: Scene = { ...base, layers: [...base.layers, {
      z: 1, tiles: plat.layers[0].tiles.map((t, i) => (i === 4 + 1 ? t : terrainAbsent(CAT))), height: plat.layers[0].tiles.map(() => etage),
    }] };
    const { sens, ...dessinee } = areteDessinee(s, echelle, CAT);
    expect(dessinee).toMatchObject({ piece: 'echelle', pied: 0, hauteurM: etage });
    expect({ x: -sens.y + 0, y: sens.x + 0 }, 'dehors vers le pied, au sud').toEqual({ x: 0, y: 1 });
  });
  it('le dehors d’une échelle, à (-sens.y, sens.x), va vers la plus basse des deux cases, d’où on la monte', () => {
    const echelle: WallSeg = { x: 1, y: 2, side: 'N', climb: { kind: 'ladder' } };
    const dehors = (haussee: Pt) => { const { sens } = areteDessinee(paintHeight(scene([echelle]), haussee, 3, 1), echelle, CAT); return { x: -sens.y + 0, y: sens.x + 0 }; };
    expect(dehors({ x: 1, y: 1 }), 'la case du nord haussée : vers le sud').toEqual({ x: 0, y: 1 });
    expect(dehors({ x: 1, y: 2 }), 'la case du sud haussée : vers le nord').toEqual({ x: 0, y: -1 });
  });
});

describe('areteDessinee — la famille du kit et la hauteur', () => {
  const apparence = (id: string) => structureAppearances.find((a) => a.id === id)!;
  it('la famille de l’apparence du segment : la sienne, sinon celle de sa structure, sinon celle du mur nu', () => {
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N', structure: 'mur-en-pierres-seches' }, CAT).famille).toBe(apparence('mur-en-pierres-seches').kit);
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N', structure: 'mur-en-pierres-seches', appearance: 'cloture-en-clayonnage' }, CAT).famille).toBe(apparence('cloture-en-clayonnage').kit);
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N' }, CAT).famille).toBe(apparence('plain').kit);
  });
  it('sur une façade authorée, celle du mur de la façade, tant que le segment ne pose ni structure ni apparence', () => {
    expect(areteDessinee(scene([]), { x: 1, y: 1, side: 'N' }, CAT).famille).toBe(apparence('mur-de-facade-du-banc').kit);
    expect(areteDessinee(scene([]), { x: 1, y: 1, side: 'N', structure: 'mur-en-pierre' }, CAT).famille)
      .toBe(apparence('mur-en-pierre').kit);
  });
  it('aucune famille pour une apparence hors du catalogue', () => {
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N', appearance: 'inconnue' }, CAT).famille).toBeNull();
  });
  it('la hauteur du mur de l’apparence, sinon un étage', () => {
    const basse = structureAppearances.find((a) => a.wallHeightM !== undefined)!;
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N', appearance: basse.id }, CAT).hauteurM).toBe(basse.wallHeightM);
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N' }, CAT).hauteurM).toBe(METRES_PER_LEVEL);
  });
});

describe('areteDessinee — la palette de l’apparence (#4471)', () => {
  const apparence = (id: string) => structureAppearances.find((a) => a.id === id)!;
  /** Une apparence qui déclare chaque couleur que lit la palette, toutes distinctes, d'après `porte-de-ville`. */
  const declaree = (base: string, teinte: (rang: number) => string) => {
    const ville = apparence(base);
    return {
      ...ville,
      face: teinte(1), post: teinte(2), band: teinte(3), rubble: teinte(4),
      detail: { ...ville.detail!, courses: { ...ville.detail!.courses!, joint: teinte(5) } },
      door: { ...ville.door!, leaf: teinte(6), plank: teinte(7), handle: teinte(8), herse: { ...ville.door!.herse!, traverseColor: teinte(9) } },
      window: { glass: teinte(10), frame: teinte(12), mullion: teinte(13) },
    };
  };
  it('une apparence qui les déclare sert les onze emplacements, chacun de sa couleur', () => {
    const a = declaree('porte-de-ville', (rang) => `#0000${rang.toString(16).padStart(2, '0')}`);
    expect(paletteDeLApparence(a, undefined, CAT)).toEqual({
      corps: a.face, bois: a.post, joint: a.detail.courses.joint, gravats: a.rubble,
      accent: a.door.leaf, vet1: a.window.mullion, metal: a.door.handle, planche: a.door.plank,
      vitre: a.window.glass, barreau: a.band, traverse: a.door.herse.traverseColor,
    });
  });
  it('le mur qui porte fournit le corps, le bois, le joint et les gravats ; l’arête, sa menuiserie', () => {
    const arete = declaree('porte-de-ville', (rang) => `#0000${rang.toString(16).padStart(2, '0')}`);
    const porteur = declaree('porte-de-ville', (rang) => `#00ff${rang.toString(16).padStart(2, '0')}`);
    expect(paletteDeLApparence(arete, porteur, CAT)).toEqual({
      corps: porteur.face, bois: porteur.post, joint: porteur.detail.courses.joint, gravats: porteur.rubble,
      accent: arete.door.leaf, vet1: arete.window.mullion, metal: arete.door.handle, planche: arete.door.plank,
      vitre: arete.window.glass, barreau: arete.band, traverse: arete.door.herse.traverseColor,
    });
  });
  it('les replis d’une apparence qui ne les déclare pas, le cadre de sa croisée au vantail d’un mur sans bois', () => {
    const porte = apparence('porte');
    const nu = apparence('plain');
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N', appearance: 'porte' }, CAT).palette).toEqual({
      corps: porte.face,
      bois: porte.post,
      joint: porte.detail!.courses!.joint,
      gravats: porte.wood!.rubble,
      accent: porte.door!.leaf,
      vet1: porte.wood!.frame,
      metal: porte.door!.handle,
      planche: porte.door!.plank,
      vitre: nu.window!.glass,
      barreau: porte.face,
      traverse: porte.face,
    });
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N' }, CAT).palette).toEqual({
      corps: nu.face,
      bois: nu.post,
      joint: nu.detail!.courses!.joint,
      gravats: nu.wood!.rubble,
      accent: nu.wood!.inset,
      vet1: nu.window!.mullion,
      metal: nu.wood!.cap,
      planche: nu.wood!.skirt,
      vitre: nu.window!.glass,
      barreau: nu.face,
      traverse: nu.face,
    });
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N', appearance: 'mur-en-pierre' }, CAT).palette.accent)
      .toBe(apparence('mur-en-pierre').window!.frame);
  });
  it('une croisée qui ne déclare que son bois le donne aux vantaux, sa vitre et son meneau pris aux replis', () => {
    const { door: _porte, wood: _bois, ...pierre } = apparence('mur-de-chateau');
    const croisee = { ...pierre, window: { frame: '#000001' } };
    expect(paletteDeLApparence(croisee, undefined, CAT)).toMatchObject({
      accent: '#000001',
      vitre: apparence('plain').window!.glass,
      vet1: croisee.post,
    });
  });
  it('aucune couleur pour une apparence hors du catalogue', () => {
    expect(areteDessinee(scene([]), { x: 0, y: 0, side: 'N', appearance: 'inconnue' }, CAT).palette).toEqual({});
  });
});

describe('areteDessinee — l’ouverture et le mur qui la porte (#4471)', () => {
  const apparence = (id: string) => structureAppearances.find((a) => a.id === id)!;
  const PORTE = 'solide-porte-en-bois';
  const porte = (x: number, y: number): WallSeg => ({ x, y, side: 'N', door: true, closed: true, structure: PORTE });
  /** `n` portes fermées bout à bout sur la ligne nord de la rangée 1, de (1, 1) à (n, 1), entre le mur `avant` en
   *  (0, 1) et le mur `apres` en (n + 1, 1), chacun omis sans apparence ; en terrain ouvert, le dehors au nord. */
  const rangee = (n: number, avant?: string, apres?: string): Scene => ({
    ...emptyScene('ouverture', n + 3, 3, CAT),
    walls: [
      ...(avant ? [{ x: 0, y: 1, side: 'N' as const, structure: avant }] : []),
      ...Array.from({ length: n }, (_, i) => porte(i + 1, 1)),
      ...(apres ? [{ x: n + 1, y: 1, side: 'N' as const, structure: apres }] : []),
    ],
  });
  const portes = (s: Scene) => aretesDeLaScene(s, CAT).filter((a) => a.piece === 'porte-fermee');
  const tenue = ({ famille, palette }: AreteDessinee) => ({ famille, palette });
  it.each([
    [1, ['seule']],
    [2, ['droite', 'gauche']],
    [3, ['droite', 'milieu', 'gauche']],
    [4, ['droite', 'milieu', 'milieu', 'gauche']],
  ])('une ouverture de %i arêtes : de -X à +X le long de leur sens commun', (n, positions) => {
    const dessinees = portes(rangee(n));
    expect(dessinees.map((a) => a.position)).toEqual(positions);
    for (const a of dessinees) expect(a.sens).toEqual(dessinees[0].sens);
    const bout = (position: string) => dessinees.find((a) => a.position === position || a.position === 'seule')!;
    const [gauche, droite] = [bout('gauche'), bout('droite')];
    const { sens } = gauche;
    expect((droite.milieu.x - gauche.milieu.x) * sens.x + (droite.milieu.y - gauche.milieu.y) * sens.y).toBe(n - 1);
  });
  it('le sens de l’ouverture est celui de sa première arête qui a un dehors', () => {
    const piece: WallSeg[] = [{ x: 1, y: 1, side: 'N' }, { x: 0, y: 1, side: 'E' }, { x: 1, y: 1, side: 'E' }];
    const [dedans, libre] = [porte(1, 2), porte(2, 2)];
    const seule = areteDessinee({ ...emptyScene('ouverture', 4, 4, CAT), walls: [...piece, dedans] }, dedans, CAT);
    const s: Scene = { ...emptyScene('ouverture', 4, 4, CAT), walls: [...piece, dedans, libre] };
    expect(areteDessinee(s, libre, CAT).sens).not.toEqual(areteDessinee({ ...s, walls: [libre] }, libre, CAT).sens);
    expect([dedans, libre].map((seg) => areteDessinee(s, seg, CAT)).map(({ sens, position }) => ({ sens, position })))
      .toEqual([{ sens: seule.sens, position: 'gauche' }, { sens: seule.sens, position: 'droite' }]);
  });
  it('une autre apparence, un mur entre elles ou une autre couche séparent deux ouvertures', () => {
    const s = rangee(2);
    const position = (walls: WallSeg[]) => aretesDeLaScene({ ...s, walls }, CAT).map((a) => a.position);
    const [une, deux] = s.walls!;
    expect(position([une, { ...deux, structure: 'porte' }])).toEqual(['seule', 'seule']);
    expect(position([une, { ...deux, x: 3 }, { x: 2, y: 1, side: 'N' }])).toEqual(['seule', 'seule', 'seule']);
    expect(position([une, { ...deux, z: 1 }])).toEqual(['seule', 'seule']);
  });
  it('une porte prend la famille et les teintes de mur du mur qui la porte, au bout -X, sinon +X', () => {
    const [mur, autre] = [apparence('mur-de-pierre-aa'), apparence('mur-a-ossature-en-bois')];
    const deLaPorte = paletteDeLApparence(apparence(PORTE), undefined, CAT);
    const melee = (de: typeof mur) => {
      const { corps, bois, joint, gravats } = paletteDeLApparence(de, undefined, CAT);
      const { accent, vet1, metal, planche, vitre, barreau, traverse } = deLaPorte;
      return { corps, bois, joint, gravats, accent, vet1, metal, planche, vitre, barreau, traverse };
    };
    expect(mur.kit).not.toBe(apparence(PORTE).kit);
    for (const s of [rangee(2, undefined, mur.id), rangee(2, autre.id, mur.id)])
      for (const a of portes(s)) expect(tenue(a)).toEqual({ famille: mur.kit, palette: melee(mur) });
    for (const a of portes(rangee(1, autre.id)))
      expect(tenue(a)).toEqual({ famille: autre.kit, palette: melee(autre) });
  });
  it('sans mur sur sa ligne, une porte prend la famille et la hauteur du mur qui la rejoint en coin (#6658)', () => {
    const [mur, muret] = [apparence('mur-de-pierre-aa'), apparence('mur-en-pierres-seches')];
    const s = rangee(1);
    const enCoin = (bout: WallSeg) => portes({ ...s, walls: [...s.walls!, bout] });
    for (const a of enCoin({ x: 0, y: 1, side: 'E', structure: mur.id })) expect(a.famille).toBe(mur.kit);
    for (const a of enCoin({ x: 1, y: 0, side: 'E', structure: muret.id })) expect(a.hauteurM).toBe(muret.wallHeightM);
  });
  it('une porte prend la hauteur du mur qui la porte, la pièce de son kit étant un pan de ce mur', () => {
    const muret = apparence('mur-en-pierres-seches');
    expect(muret.wallHeightM).not.toBe(apparence(PORTE).wallHeightM);
    for (const a of portes(rangee(2, undefined, muret.id))) expect(a.hauteurM).toBe(muret.wallHeightM);
  });
  it('sans mur qui la porte, une porte garde sa famille ; une porte de ville garde la sienne dans son mur', () => {
    const propre = { famille: apparence(PORTE).kit, palette: paletteDeLApparence(apparence(PORTE), undefined, CAT) };
    for (const a of portes(rangee(2))) expect(tenue(a)).toEqual(propre);
    const ville: WallSeg[] = [
      { x: 1, y: 1, side: 'N', structure: 'porte-de-ville' }, { x: 2, y: 1, side: 'N', structure: 'porte-de-ville' },
      { x: 3, y: 1, side: 'N', structure: 'mur-de-pierre-aa' },
    ];
    const dessinees = aretesDeLaScene({ ...emptyScene('ouverture', 5, 3, CAT), walls: ville }, CAT).slice(0, 2);
    const kit = apparence('porte-de-ville').kit;
    expect(dessinees.map(({ position, famille }) => ({ position, famille })))
      .toEqual([{ position: 'droite', famille: kit }, { position: 'gauche', famille: kit }]);
  });
});

describe('areteDessinee — le sens tourné vers le dehors (#4471)', () => {
  it('chaque mur d’une pièce close a son dehors à (-sens.y, sens.x)', () => {
    const murs: WallSeg[] = [
      { x: 1, y: 1, side: 'N' }, { x: 1, y: 1, side: 'E' }, { x: 1, y: 2, side: 'N' }, { x: 0, y: 1, side: 'E' },
    ];
    const s = scene(murs);
    const centre = { x: 1, y: 1 };
    for (const seg of murs) {
      const { milieu, sens } = areteDessinee(s, seg, CAT);
      const versLeDehors = (milieu.x - centre.x) * -sens.y + (milieu.y - centre.y) * sens.x;
      expect(versLeDehors, `${seg.x},${seg.y},${seg.side}`).toBeGreaterThan(0);
    }
  });
});

describe('aretesDeLaCouche', () => {
  it('les arêtes de la couche, au milieu de leur côté, dehors au nord ou à l’est quand les deux le sont', () => {
    const s = scene([{ x: 1, y: 2, side: 'N' }, { x: 1, y: 2, side: 'E', z: 1 }]);
    const poses = (z: number) => aretesDeLaCouche(s, z, CAT).map(({ milieu, sens }) => ({ milieu, sens }));
    expect(poses(0)).toEqual([{ milieu: { x: 1, y: 1.5 }, sens: { x: -1, y: 0 } }]);
    expect(poses(1)).toEqual([{ milieu: { x: 1.5, y: 2 }, sens: { x: 0, y: -1 } }]);
  });
});

describe('aretesDeLaScene — les arêtes de toutes les couches (#3476)', () => {
  it('le mur de l’étage est au plateau, dressé du plancher de l’étage', () => {
    const s = scene([{ x: 0, y: 0, side: 'N' }, { x: 1, y: 1, side: 'E', z: 1 }]);
    s.layers.push({ z: 1, tiles: new Array(16).fill('plancher'), height: new Array(16).fill(METRES_PER_LEVEL) });
    const aretes = aretesDeLaScene(s, CAT);
    expect(aretes.map((a) => [a.cle, a.pied])).toEqual([['0,0,N,0', 0], ['1,1,E,1', METRES_PER_LEVEL]]);
  });
});

describe('areteDessinee — les cases qu’elle sépare (#3950)', () => {
  const cases = (s: Scene, seg: WallSeg) => areteDessinee(s, seg, CAT).cases;
  it('la case du segment puis sa voisine à travers son côté, à la couche du segment', () => {
    expect(cases(scene([]), { x: 1, y: 2, side: 'N' })).toEqual([{ x: 1, y: 2, z: 0 }, { x: 1, y: 1, z: 0 }]);
    expect(cases(scene([]), { x: 1, y: 2, side: 'E', z: 1 })).toEqual([{ x: 1, y: 2, z: 1 }, { x: 2, y: 2, z: 1 }]);
  });
  it('au bord de la carte, la seule case dans la carte', () => {
    expect(cases(scene([]), { x: 2, y: 0, side: 'N' })).toEqual([{ x: 2, y: 0, z: 0 }]);
    expect(cases(scene([]), { x: 3, y: 1, side: 'E' })).toEqual([{ x: 3, y: 1, z: 0 }]);
  });
});

describe('areteDessinee — le bloc (#3948)', () => {
  it('le bloc de la case du segment à sa couche, celui du morceau du monde de la même case', () => {
    const s: Scene = { ...emptyScene('blocs', 12, 12, CAT), walls: [{ x: 1, y: 2, side: 'N' }, { x: 9, y: 3, side: 'E' }, { x: 2, y: 10, side: 'N', z: 1 }] };
    s.layers.push({ z: 1, tiles: new Array(144).fill('plancher'), height: new Array(144).fill(METRES_PER_LEVEL) });
    const aretes = aretesDeLaScene(s, CAT);
    expect(aretes.map((a) => a.bloc)).toEqual(['0/0/0', '0/1/0', '1/0/1']);
    const cles = new Set(volumeDuMonde(s, undefined, CAT).morceaux.map((m) => m.cle));
    for (const a of aretes) expect(cles, a.cle).toContain(`sol/${a.bloc}`);
  });
});

it('la clé du monde suit le sol de son catalogue et se retrouve sous un livre équivalent recomposé', () => {
  const { 'terrains.json': terrainsDuBanc, ...livreSansTerrain } = LIVRE_DE_SCENE;
  const sol = terrainDeTest('herbe', { swatch: '#2a6142' });
  const avecSol = (terrain: typeof sol) => terrainsDuBanc.map((t) => (t.id === terrain.id ? terrain : t));
  const a = catalogueDeTest({ ...livreSansTerrain, 'terrains.json': avecSol(sol) });
  const b = catalogueDeTest({ ...livreSansTerrain, 'terrains.json': avecSol({ ...sol, swatch: '#95613a' }) });
  const { swatch, ...champsDuSol } = sol;
  const recompose = catalogueDeTest(structuredClone({ 'terrains.json': avecSol({ swatch, ...champsDuSol }), ...livreSansTerrain }));
  const s = emptyScene('sol-sous-catalogue', 4, 4, a);
  const lire = (cat: Catalogue) => {
    const morceau = garanti(
      volumeDuMonde(s, undefined, cat).morceaux.find((m) => m.cle === 'sol/0/0/0'),
      'sol/0/0/0', 'morceau du sol de la scène',
    );
    return {
      teinte: morceau.couleurs.slice(0, 4), empreinte: morceau.empreinte,
      cleDuMonde: plateauDeLaScene(s, {}, [], 'immersion', cat).cleDuMonde,
    };
  };

  expect(a.composition).toStrictEqual(b.composition);
  expect(recompose).not.toBe(a);
  const avant = lire(a);
  const edite = lire(b);
  expect(edite.teinte).not.toEqual(avant.teinte);
  expect(edite.empreinte).not.toBe(avant.empreinte);
  expect(edite.cleDuMonde).not.toBe(avant.cleDuMonde);
  expect(lire(a)).toEqual(avant);
  expect(lire(recompose)).toEqual(avant);
});

describe('plateauDeLaScene — la chute d’une structure (#3476, #6528)', () => {
  it('la clé du monde suit les structures abattues : l’hôte redemande le monde, ses couronnes recalculées ; une porte ouverte la laisse', () => {
    const rempart: WallSeg = { x: 0, y: 0, side: 'N', structure: 'mur-en-pierre' };
    const porte: WallSeg = { x: 1, y: 0, side: 'N', door: true };
    const cle = (s: Scene) => plateauDeLaScene(s, {}, [], 'tactique', CAT).cleDuMonde;
    const debout = scene([rempart, porte]);
    expect(cle(setStructureDown(debout, 0, 0, 'N', 0, true))).not.toBe(cle(debout));
    expect(cle(setStructureDown(setStructureDown(debout, 0, 0, 'N', 0, true), 0, 0, 'N', 0, false)), 'relevée').toBe(cle(debout));
    expect(cle(setDoorOpen(debout, 1, 0, 'N', 0, true))).toBe(cle(debout));
  });
});


describe('plateauDeLaScene — les arêtes que le groupe dégage (#3476)', () => {
  /** Une salle (1..2, 1..2) close de quatre murs, sur une scène sans façade authorée. */
  const salle = (): Scene => ({
    ...emptyScene('salle', 4, 4, CAT),
    walls: [{ x: 1, y: 1, side: 'N' }, { x: 2, y: 3, side: 'N' }, { x: 0, y: 1, side: 'E' }, { x: 2, y: 2, side: 'E' }, { x: 3, y: 3, side: 'E' }],
    effectZones: [{ id: 'salle', label: 'Salle', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 2, h: 2 } }],
  });
  it('un mur qui borde la pièce du groupe, sous les crans de caméra qui le voient du dehors', () => {
    expect(plateauDeLaScene(salle(), {}, [{ x: 1, y: 1 }], 'tactique', CAT).aretesDegagees).toEqual([
      { cle: '1,1,N,0', abattueSous: [2, 3] },
      { cle: '2,3,N,0', abattueSous: [0, 1] },
      { cle: '0,1,E,0', abattueSous: [1, 2] },
      { cle: '2,2,E,0', abattueSous: [0, 3] },
    ]);
  });
  it('aucune hors de la pièce, ni sans groupe', () => {
    expect(plateauDeLaScene(salle(), {}, [{ x: 3, y: 0 }], 'tactique', CAT).aretesDegagees).toEqual([]);
    expect(plateauDeLaScene(salle(), {}, [], 'tactique', CAT).aretesDegagees).toEqual([]);
  });
  it('sur une même scène, le plateau suit la case du groupe', () => {
    const s = salle();
    const dedans = plateauDeLaScene(s, {}, [{ x: 1, y: 1 }], 'tactique', CAT).aretesDegagees;
    expect(dedans).toHaveLength(4);
    expect(plateauDeLaScene(s, {}, [{ x: 3, y: 0 }], 'tactique', CAT).aretesDegagees).toEqual([]);
    expect(plateauDeLaScene(s, {}, [{ x: 1, y: 1 }], 'tactique', CAT).aretesDegagees).toEqual(dedans);
    expect(plateauDeLaScene(s, {}, [{ x: 3, y: 0 }, { x: 1, y: 1 }], 'tactique', CAT).aretesDegagees, 'un second allié dans la pièce').toEqual(dedans);
  });
  it('relu sans que la scène ni les cases du groupe aient changé, le plateau est celui déjà rendu', () => {
    const s = salle();
    expect(plateauDeLaScene(s, {}, [{ x: 1, y: 1 }], 'tactique', CAT)).toBe(plateauDeLaScene(s, {}, [{ x: 1, y: 1 }], 'tactique', CAT));
  });
});

describe('plateauDeLaScene — le couvercle d’une pièce sous un étage (#3476)', () => {
  /** La salle (1..2, 1..2) du rez, sous un étage dont le plancher couvre (1..2, 1..2) et dont un mur borde (2, 1). */
  const salleSousEtage = (): Scene => {
    const s = emptyScene('etage', 4, 4, CAT);
    s.layers.push({ z: 1, tiles: s.layers[0].tiles.map(() => 'plancher'), height: s.layers[0].tiles.map(() => 4) });
    return {
      ...s,
      walls: [{ x: 2, y: 1, side: 'E', z: 1 }, { x: 0, y: 0, side: 'N', z: 1 }],
      effectZones: [{ id: 'salle', label: 'Salle', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 2, h: 2 } }],
    };
  };
  /** Les cases du volume que le masque du regard laisse montrées, `x,y,z`. */
  const cases = (allies: Pt[], regard: Regard) => {
    const s = salleSousEtage();
    return casesMontrees(volumeDuMonde(s, undefined, CAT), masqueDuRegard(s, allies, regard, CAT));
  };
  it('l’emprise de la pièce à l’étage est retirée, et le mur d’étage qui la borde tombe sous tout cran', () => {
    const etage = cases([{ x: 1, y: 1 }], 'tactique');
    expect(['1,1,1', '2,1,1', '1,2,1', '2,2,1'].filter((c) => etage.has(c))).toEqual([]);
    expect(etage.has('0,0,1') && etage.has('1,1,0')).toBe(true);
    const plateau = plateauDeLaScene(salleSousEtage(), {}, [{ x: 1, y: 1 }], 'tactique', CAT);
    expect(plateau.aretesDegagees.filter((a) => a.cle.endsWith(',1'))).toEqual([{ cle: '2,1,E,1', abattueSous: [0, 1, 2, 3] }]);
    expect(plateau.cleDuRetrait).not.toBe(plateauDeLaScene(salleSousEtage(), {}, [{ x: 3, y: 3 }], 'tactique', CAT).cleDuRetrait);
  });
  it('rien n’est retiré pour le groupe à l’étage ou dehors', () => {
    const entier = cases([], 'immersion');
    expect(cases([{ x: 1, y: 1, z: 1 }], 'tactique')).toEqual(entier);
    expect(cases([{ x: 3, y: 3 }], 'tactique')).toEqual(entier);
  });
  it('un pion hors du groupe, dans la salle, découvre l’étage au-dessus de lui, et rien quand le groupe s’y tient (#6953)', () => {
    const s = salleSousEtage();
    const montrees = (groupe: Pt) => casesMontrees(volumeDuMonde(s, undefined, CAT), masqueDuRegard(s, [groupe], 'tactique', CAT, [{ x: 1, y: 1 }]));
    expect(['1,1,1', '2,1,1', '1,2,1', '2,2,1'].filter((c) => montrees({ x: 3, y: 3 }).has(c))).toEqual([]);
    expect(montrees({ x: 3, y: 3, z: 1 })).toEqual(cases([], 'immersion'));
  });
});

describe('plateauDeLaScene — ce que chaque regard retire (#3476)', () => {
  /** Une salle au rez, bordée d'un mur, sous un étage dont un mur borde (2, 1). */
  const maison = (): Scene => {
    const s = emptyScene('maison', 4, 4, CAT);
    s.layers.push({ z: 1, tiles: s.layers[0].tiles.map(() => 'plancher'), height: s.layers[0].tiles.map(() => 4) });
    return {
      ...s,
      walls: [{ x: 1, y: 1, side: 'N' }, { x: 2, y: 1, side: 'E', z: 1 }],
      effectZones: [{ id: 'salle', label: 'Salle', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 2, h: 2 } }],
    };
  };
  it('au plateau, rien au-dessus de la couche du groupe : ni case du volume, ni arête, sous tout cran', () => {
    const plateau = plateauDeLaScene(maison(), {}, [{ x: 3, y: 3 }], 'plateau', CAT);
    expect(plateau.aretesDegagees).toEqual([{ cle: '2,1,E,1', abattueSous: [0, 1, 2, 3] }]);
    const s = maison();
    expect([...casesMontrees(volumeDuMonde(s, undefined, CAT), masqueDuRegard(s, [{ x: 3, y: 3 }], 'plateau', CAT))].every((c) => c.endsWith(',0'))).toBe(true);
    expect(plateauDeLaScene(maison(), {}, [{ x: 3, y: 3, z: 1 }], 'plateau', CAT).aretesDegagees).toEqual([]);
  });
  it('sur une même scène, le plateau suit la couche du groupe', () => {
    const s = maison();
    expect(plateauDeLaScene(s, {}, [{ x: 3, y: 3 }], 'plateau', CAT).aretesDegagees).toEqual([{ cle: '2,1,E,1', abattueSous: [0, 1, 2, 3] }]);
    expect(plateauDeLaScene(s, {}, [{ x: 3, y: 3, z: 1 }], 'plateau', CAT).aretesDegagees).toEqual([]);
  });
  it('en immersion, rien ne tombe ni n’est retiré, même sous un étage', () => {
    const plateau = plateauDeLaScene(maison(), {}, [{ x: 1, y: 1 }], 'immersion', CAT);
    expect([plateau.aretesDegagees, plateau.toitsLeves]).toEqual([[], []]);
    expect(depuisBase64(masqueDuRegard(maison(), [{ x: 1, y: 1 }], 'immersion', CAT).masque).every((o) => o === 0)).toBe(true);
  });
  it('la clé du monde suit les tuiles effondrées, pas la couche du groupe ; la clé du retrait suit la couche du groupe', () => {
    const rez = plateauDeLaScene(maison(), {}, [{ x: 3, y: 3 }], 'plateau', CAT);
    const etage = plateauDeLaScene(maison(), {}, [{ x: 3, y: 3, z: 1 }], 'plateau', CAT);
    expect(etage.cleDuMonde).toBe(rez.cleDuMonde);
    expect(etage.cleDuRetrait).not.toBe(rez.cleDuRetrait);
    expect(plateauDeLaScene(setTileCollapsed(maison(), 2, 2, 1), {}, [{ x: 3, y: 3 }], 'plateau', CAT).cleDuMonde).not.toBe(rez.cleDuMonde);
  });
  it('le regard publié et l’œil à hauteur d’homme', () => {
    const plateaux = REGARDS.map((r) => plateauDeLaScene(maison(), {}, [{ x: 1, y: 1 }], r, CAT));
    expect(plateaux.map((p) => p.regard)).toEqual(REGARDS);
    expect(plateaux.map((p) => p.regardSuivant)).toEqual(['plateau', 'immersion', 'tactique']);
    expect(plateaux[0].oeilM).toBe(EYE_H);
  });
  it('la clé du monde suit la météo du lieu que le regard montre, et elle seule : ni le regard ni la météo d’un intérieur ne la changent', () => {
    const cle = (s: Scene, r: Regard, travelPlan: unknown = null) =>
      plateauDeLaScene(s, meteoDuLieu({ scene: s, travelPlan, gameTime: 0 } as Pick<Jeu, 'scene' | 'travelPlan' | 'gameTime'>), [{ x: 1, y: 1 }], r, CAT).cleDuMonde;
    const sec = cle(maison(), 'tactique');
    expect(REGARDS.map((r) => cle(maison(), r)), 'sans météo, le regard ne la change pas').toEqual(REGARDS.map(() => sec));
    const enInterieur: Scene = { ...maison(), ambiance: 'interieur', meteo: { temps: { id: 'pluie' }, visibilite: { id: 'brouillard' } } };
    expect(REGARDS.map((r) => cle(enInterieur, r)), 'temps et visibilité en intérieur').toEqual(REGARDS.map(() => sec));
    const pluie: Scene = { ...maison(), meteo: { temps: { id: 'pluie' } } };
    expect(cle(pluie, 'tactique'), 'la pluie montrée').not.toBe(sec);
    expect(cle(pluie, 'plateau'), 'au plateau, la pluie ne tombe pas').not.toBe(cle(pluie, 'tactique'));
    expect(cle(pluie, 'immersion'), 'la même pluie montrée, la même clé').toBe(cle(pluie, 'tactique'));
    expect(cle({ ...maison(), meteo: { visibilite: { id: 'brouillard' } } }, 'tactique'), 'une visibilité montrée').not.toBe(sec);
    expect(cle(pluie, 'tactique', voyageSous('neige')), 'la MÊME scène sous un autre jour de voyage').not.toBe(cle(pluie, 'tactique'));
  });
  it('la clé du même plateau garde la météo du catalogue de la partie', () => {
    const avec = CAT;
    const ambiance = avec['ambiance.json'];
    const sans = catalogueDeTest({ ...livreDe(avec), 'ambiance.json': { ...ambiance, iso: { ...ambiance.iso, weather: {} } } });
    const lieu = maison();
    const a = plateauDeLaScene(lieu, { temps: 'pluie' }, [], 'tactique', avec);
    const b = plateauDeLaScene(lieu, { temps: 'pluie' }, [], 'tactique', sans);
    expect(b.cleDuMonde).not.toBe(a.cleDuMonde);
    expect(plateauDeLaScene(lieu, { temps: 'pluie' }, [], 'tactique', avec).cleDuMonde).toBe(a.cleDuMonde);
  });

  it('l’immersion cède à la tactique en combat', () => {
    expect(regardDuJeu('immersion', true)).toBe('tactique');
    expect(regardDuJeu('immersion', false)).toBe('immersion');
    expect(regardDuJeu('plateau', true)).toBe('plateau');
  });
});

describe('les arêtes dessinées suivent le catalogue des terrains édité (#4040)', () => {
  it('une case de face devenue absente ne porte plus le pied de l’arête : la clé des arêtes change, puis revient', () => {
    const base = emptyScene('pied', 4, 4, CAT);
    const sol = base.layers[0].tiles[0];
    const autre = garanti(terrains.find((t) => t.id !== sol && !t.absence && !t.bordDuMonde), 'terrain', 'autre que la semence').id;
    const bas = 2 * 4 + 1;
    const s: Scene = {
      ...base,
      layers: [{ ...base.layers[0], tiles: base.layers[0].tiles.map((t, i) => (i === bas ? autre : t)), height: base.layers[0].tiles.map((_, i) => (i === bas ? 0 : 2)) }],
      walls: [{ x: 1, y: 2, side: 'N' }],
    };
    const lu = (cat = CAT) => plateauDeLaScene(s, {}, [{ x: 3, y: 3, z: 0 }], 'tactique', cat);
    expect(s.layers[0].tiles.filter((t) => t === autre), `seule la case (1, 2) porte « ${autre} »`).toHaveLength(1);
    const avant = lu(CAT);
    expect(areteDessinee(s, { x: 1, y: 2, side: 'N' }, CAT).pied, `la case (1, 2) de « ${autre} », au sol 0, porte le pied`).toBe(0);
    const vide = terrainAbsent(CAT);
    const edite = catalogueDeTest({
      ...livreDe(CAT),
      'terrains.json': terrains.map((t) => (t.id === autre ? { ...t, absence: true } : t.id === vide ? { ...t, absence: undefined } : t)),
    });
    expect(lu(edite).cleDesAretes, `« ${autre} » absent : la clé des arêtes change`).not.toBe(avant.cleDesAretes);
    expect(aretesDeLaScene(s, edite).map((a) => a.pied), `« ${autre} » absent : le pied passe à la case (1, 1), au sol 2`).toEqual([2]);
    expect(lu(CAT).cleDesAretes, 'catalogue restauré : la clé des arêtes d’avant').toBe(avant.cleDesAretes);
  });
});

describe('plateau d’un navire privé — édition des terrains', () => {
  it('la coupe, le masque, la clé du retrait et l’œil suivent l’absence du sol sous le toit du navire, puis se rétablissent (#4040)', () => {
    const bassin = emptyScene('bassin-du-banc', 16, 8, CAT);
    bassin.layers[0].tiles.fill('eau');
    bassin.entities = [{ id: 'barge', kind: 'personnage', vehicule: { id: BARGE }, pos: { x: 10, y: 2 }, facing: 'O' }];
    const pose = poserLesNavires(bassin, CAT);
    const passerelle = { x: 10, y: 3, z: 3 };
    const hune = { ...passerelle, z: 2 };
    const cleHune = `${hune.x},${hune.y},${hune.z}`;
    const clePasserelle = `${passerelle.x},${passerelle.y},${passerelle.z}`;
    const n = paintHeight(addLayer(pose, passerelle.z, CAT), passerelle, 1.2, 1, passerelle.z);
    n.layers.find((l) => l.z === passerelle.z)!.tiles[passerelle.y * n.dimensions.w + passerelle.x] = PASSERELLE;
    const hauteurHune = heightAt(n, hune.x, hune.y, hune.z);
    expect(provenanceDesNavires(n, CAT).cases.get(cleHune)).toBe('barge');
    expect(hauteurHune).toBeGreaterThan(heightAt(n, passerelle.x, passerelle.y, passerelle.z));
    expect(n.layers.flatMap((l) => l.tiles).filter((t) => t === PASSERELLE)).toHaveLength(1);
    expect(isWalkable(n, passerelle.x, passerelle.y, passerelle.z, undefined, CAT)).toBe(true);

    const lu = (cat: Catalogue) => {
      const plateau = plateauDeLaScene(n, {}, [passerelle], 'plateau', cat);
      const masque = masqueDuRegard(n, [passerelle], 'plateau', cat);
      return { plateau, masque, hune: casesMontrees(volumeDepuis(n, null, undefined, cat).volume, masque).has(cleHune) };
    };
    const avant = lu(CAT);
    expect(avant.hune, 'la hune couvrant la passerelle est retirée').toBe(false);
    expect(avant.plateau.coupesDesNavires).toEqual({ barge: hauteurHune });
    expect(avant.plateau.oeilsSousPlafond[clePasserelle]).toBeLessThan(EYE_H);
    expect(oeilsSousPlafond({ ...n, deplacement: 'libre' }, CAT)).toEqual({});
    expect(lu(CAT).plateau).toBe(avant.plateau);
    const vide = terrainAbsent(CAT);
    const sansPasserelle = catalogueDeTest({
      ...livreDe(CAT),
      'terrains.json': terrains.map((t) => (t.id === PASSERELLE ? { ...t, absence: true, walkable: false } : t.id === vide ? { ...t, absence: undefined } : t)),
    });
    expect(estAbsent(PASSERELLE, sansPasserelle)).toBe(true);
    const edite = lu(sansPasserelle);
    expect(edite.hune, 'sans passerelle sous la hune, elle est montrée').toBe(true);
    expect(edite.plateau.coupesDesNavires.barge).not.toBe(hauteurHune);
    expect(edite.masque).not.toEqual(avant.masque);
    expect(edite.plateau.cleDuRetrait).not.toBe(avant.plateau.cleDuRetrait);
    expect(edite.plateau.oeilsSousPlafond[clePasserelle]).toBeUndefined();
    expect(lu(CAT)).toEqual(avant);
  });
});

describe('plateauDeLaScene — le regard tactique coupe le navire qui surplombe un allié (#6615)', () => {
  /** Le bassin où la barge est posée en (10, 2) au cap O, sous le catalogue `cat`. */
  const bassinDeLaBarge = (cat: Catalogue): Scene => {
    const bassin = emptyScene('bassin-de-la-barge', 16, 8, cat);
    bassin.layers[0].tiles.fill('eau');
    bassin.entities = [{ id: 'barge', kind: 'personnage', vehicule: { id: BARGE }, pos: { x: 10, y: 2 }, facing: 'O' }];
    return poserLesNavires(bassin, cat);
  };
  const n = bassinDeLaBarge(CAT);
  const toit = { x: 10, y: 3, z: 2 };
  const cleToit = `${toit.x},${toit.y},${toit.z}`;
  const lu = (allies: readonly Pt[], s = n, cat = CAT) => ({
    coupes: plateauDeLaScene(s, {}, allies, 'tactique', cat).coupesDesNavires,
    montrees: casesMontrees(volumeDepuis(s, null, undefined, cat).volume, masqueDuRegard(s, allies, 'tactique', cat)),
  });

  it('la barge pose sa cale, son pont et le toit de sa cabine', () => {
    const pose = provenanceDesNavires(n, CAT).cases;
    expect(pose.get(cleToit)).toBe('barge');
    expect(heightAt(n, toit.x, toit.y, toit.z)).toBe(2.2);
    expect(pose.get('10,3,1')).toBe('barge');
    expect(heightAt(n, 10, 3, 1)).toBe(0.8);
    expect(pose.get('12,3,0')).toBe('barge');
  });

  it('un allié sous le toit de la cabine coupe la barge à 2,2 m et retire le toit', () => {
    const { coupes, montrees } = lu([{ x: 10, y: 3, z: 1 }]);
    expect(coupes).toEqual({ barge: 2.2 });
    expect(montrees.has(cleToit), 'le toit au-dessus de sa tête est retiré').toBe(false);
  });

  it('un allié dans la cale coupe la barge à son pont, 0,8 m', () => {
    const { coupes, montrees } = lu([{ x: 12, y: 3, z: 0 }]);
    expect(coupes).toEqual({ barge: 0.8 });
    expect(montrees.has('12,3,1'), 'le pont au-dessus de sa tête est retiré').toBe(false);
    expect(montrees.has(cleToit), 'le toit de la cabine est retiré').toBe(false);
  });

  it('un allié sur le pont à ciel ouvert ne coupe rien', () => {
    const { coupes, montrees } = lu([{ x: 13, y: 3, z: 1 }]);
    expect(coupes).toEqual({});
    expect(montrees.has(cleToit)).toBe(true);
  });

  it('un allié sur le toit de la cabine ne coupe rien', () => {
    expect(lu([toit]).coupes).toEqual({});
  });

  it('un allié dans la cale et un allié sur le toit : le pont au-dessus du premier est retiré, la case du second gardée (#6953)', () => {
    const { coupes, montrees } = lu([{ x: 12, y: 3, z: 0 }, toit]);
    expect(coupes).toEqual({ barge: 0.8 });
    expect(montrees.has('12,3,1'), 'le pont au-dessus de l’allié de la cale est retiré').toBe(false);
    expect(montrees.has(cleToit), 'la case où se tient l’allié du toit est gardée').toBe(true);
  });

  it('un pion hors du groupe, dans la cale sous le groupe sur le pont, ne retire rien du pont (#6953)', () => {
    const groupe = [{ x: 13, y: 3, z: 1 }, { x: 14, y: 3, z: 1 }];
    const montrees = casesMontrees(volumeDepuis(n, null, undefined, CAT).volume, masqueDuRegard(n, groupe, 'tactique', CAT, [{ x: 12, y: 3, z: 0 }]));
    const pontEtToit = [...provenanceDesNavires(n, CAT).cases.keys()].filter((cle) => !cle.endsWith(',0'));
    expect(pontEtToit.filter((cle) => !montrees.has(cle))).toEqual([]);
  });

  it('un allié sous le plus haut de deux sols au-dessus du pont coupe la barge au plus bas des deux', () => {
    const vigie = { x: 12, y: 3, z: 2 };
    const deuxSols = catalogueDeTest({
      ...livreDe(CAT),
      'vehicles.json': [{ ...barge, ponts: [[cale, pont, cabine.replace('   r r     ', '   r   v   ')], { ...cotes, v: 3 }] }],
    });
    const s = bassinDeLaBarge(deuxSols);
    expect(provenanceDesNavires(s, deuxSols).cases.get(`${vigie.x},${vigie.y},${vigie.z}`)).toBe('barge');
    expect(heightAt(s, vigie.x, vigie.y, vigie.z)).toBe(3);
    const { coupes, montrees } = lu([{ x: 12, y: 3, z: 1 }], s, deuxSols);
    expect(coupes).toEqual({ barge: 2.2 });
    expect(montrees.has(cleToit), 'le toit de la cabine, hors de sa colonne, est retiré').toBe(false);
  });
});

describe('aretesDeLaScene — les arêtes des emprises (#7142)', () => {
  const CAT_DES_EMPRISES = catalogueDeTest({
    ...livreDe(CAT),
    'buildings.json': [...(livreDe(CAT)['buildings.json'] ?? []), {
      id: 'maison-a-etages', type: 'buildings', label: 'Maison à étages du banc', maison: 'Type à recette de test.',
      etages: { min: 2, max: 2 }, hauteurDEtageM: 3, apparenceDuRez: { id: 'mur-en-pierre' },
      apparencesDesEtages: ['mur-a-ossature-en-bois'], pitchDeg: { min: 40, max: 50 },
    }],
  });
  /** Le rectangle de cases de (`x0`, `y0`) à (`x1`, `y1`), coins aux bords des cases. */
  const rect = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  /** Deux maisons à étages accolées, sur une scène de 14 × 10 cases de 2 m que borde un mur au nord-ouest. */
  const quartier = (): Scene => setSceneEmprises({
    ...emptyScene('quartier', 14, 10, CAT_DES_EMPRISES), metresPerTile: 2,
    walls: [{ x: 0, y: 0, side: 'N', structure: 'mur-en-pierre' }],
  }, [
    { id: 'a', style: { id: 'maison-a-etages' }, graine: 3, contour: rect(1.5, 2.5, 5.5, 6.5) },
    { id: 'b', style: { id: 'maison-a-etages' }, graine: 4, contour: rect(5.5, 2.5, 9.5, 6.5) },
  ]);

  it('suivent celles des segments, chacune sans son apparence ni son dehors, de la palette de son apparence, du bloc de son dehors et de sa pose sur la masse : sa menuiserie, le bois d’un colombage, la porte à la hauteur de son modèle', () => {
    const s = quartier();
    const aretes = aretesDeLaScene(s, CAT_DES_EMPRISES);
    const desEmprises = aretesDesEmprises(s, CAT_DES_EMPRISES);
    expect(desEmprises.length, 'des arêtes d’emprise').toBeGreaterThan(0);
    expect(aretes.map((a) => a.cle)).toEqual([edgeKey(s.walls![0]), ...desEmprises.map((a) => a.cle)]);
    const apparences = new Set(desEmprises.map((a) => a.apparence));
    expect([...apparences].sort(), 'le rez et l’étage').toEqual(['mur-a-ossature-en-bois', 'mur-en-pierre']);
    expect(new Set(desEmprises.map((a) => a.piece)), 'des portes et d’autres pièces').toContain('porte-fermee');
    const duMur = ['corps', 'bois', 'joint', 'gravats'];
    desEmprises.forEach(({ apparence, dehors, ...arete }, i) => {
      const { surLaMasse, ...dessinee } = aretes[i + 1];
      const palette = paletteDeLApparence(livreDe(CAT_DES_EMPRISES)['structureAppearance.json']?.find((a) => a.id === apparence), undefined, CAT_DES_EMPRISES);
      expect(Object.keys(palette).length, arete.cle).toBeGreaterThan(0);
      expect(dessinee, arete.cle).toEqual({ ...arete, palette, bloc: blocDeLaCase(dehors) });
      const gardes = Object.keys(palette).filter((emplacement) => !duMur.includes(emplacement) || (emplacement === 'bois' && arete.famille === 'colombage'));
      expect([...surLaMasse!.emplacements].sort(), arete.cle).toEqual(gardes.sort());
      expect(surLaMasse!.aLaHauteurDuModele, arete.cle).toBe(arete.piece === 'porte-fermee');
    });
  });

  it('entrent dans l’empreinte des arêtes : une emprise posée change la clé des arêtes', () => {
    const avec = quartier();
    const sans = setSceneEmprises(avec, []);
    const cle = (s: Scene) => plateauDeLaScene(s, {}, [], 'immersion', CAT_DES_EMPRISES).cleDesAretes;
    expect(cle(avec)).not.toBe(cle(sans));
  });
});

describe('cleDInstance (#7142)', () => {
  const pan = (sens: Pt, champs: Partial<AreteDessinee> = {}) => ({
    catalogue: 'aretes', famille: 'colombage' as const, piece: 'fenetre' as const, position: 'seule' as const,
    sens, hauteurM: 3, ecart: 0, palette: { corps: '#776655', bois: '#554433' }, ...champs,
  });

  it('deux pans de même kit et de même longueur, de sens opposés, ont la même clé ; ni la place ni le bloc n’y entrent', () => {
    expect(cleDInstance(pan({ x: 0.6, y: 0.8 }), 2)).toBe(cleDInstance(pan({ x: -0.6, y: -0.8 }), 2));
    expect(cleDInstance(pan({ x: 1, y: 0 }), 2)).toBe(cleDInstance(pan({ x: 0, y: -1 }), 2));
  });

  it('l’étirement, la longueur du pan sur `LONGUEUR_DE_PAN_M`, se quantifie au seizième', () => {
    const cle = (longueurM: number) => cleDInstance(pan({ x: longueurM / 2, y: 0 }), 2);
    expect(cle(2), 'à 1,5 % près, le même groupe').toBe(cle(2 * 1.015));
    expect(cle(2), 'au-delà d’un demi-seizième, un autre').not.toBe(cle(2 * 1.04));
    expect(cle(2)).toBe(cleDInstance(pan({ x: 2 / 1.5, y: 0 }), 1.5));
  });

  it('l’étirement vertical, la hauteur sur `METRES_PER_LEVEL`, se quantifie au seizième', () => {
    const cle = (hauteurM: number) => cleDInstance(pan({ x: 1, y: 0 }, { hauteurM }), 2);
    expect(cle(3), 'à un huitième de mètre près, le même groupe').toBe(cle(3 + METRES_PER_LEVEL / 40));
    expect(cle(3), 'au-delà d’un demi-seizième d’étage, un autre').not.toBe(cle(3 + METRES_PER_LEVEL / 24));
  });

  it('la palette, la hauteur, l’écart, la pièce et le catalogue séparent les groupes ; l’ordre des teintes, non', () => {
    const base = cleDInstance(pan({ x: 1, y: 0 }), 2);
    expect(cleDInstance(pan({ x: 1, y: 0 }, { palette: { bois: '#554433', corps: '#776655' } }), 2)).toBe(base);
    for (const autre of [
      pan({ x: 1, y: 0 }, { palette: { corps: '#000000', bois: '#554433' } }), pan({ x: 1, y: 0 }, { hauteurM: 3.2 }),
      { ...pan({ x: 1, y: 0 }), ecart: 0.5 }, pan({ x: 1, y: 0 }, { piece: 'mur' }), { ...pan({ x: 1, y: 0 }), catalogue: 'toits' },
    ]) expect(cleDInstance(autre, 2)).not.toBe(base);
  });
});
