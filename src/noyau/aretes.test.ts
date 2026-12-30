import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, decorBoiteDeTest, structureDeTest } from './monde/sceneCatalogue.testkit';
import { edgeOf, heightAt, type Scene, type WallSeg } from './monde/scene';
import { escaladeDuPas, type WallClimb } from './monde/escalade';
import type { RoomPortal } from './monde/roomPortals';
import { cloisons, piece } from './pieces.fixture';
import { planFranchissement } from './fallMove';
import {
  aretesUtilisables,
  capacitesDuPas,
  caseOpposee,
  casesADenivele,
  libellePortail,
  type AreteUtilisable,
  type ContexteAretes,
} from './aretes';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'structures.json': [structureDeTest('mur-a-ossature-en-bois', 'mur')],
  'props.json': [{ ...decorBoiteDeTest('brasero'), solid: true }],
});

/** Escalade : une arête grimpable `climb` en (1,1,E) — la case d'en face (2,1) est 4 m plus
 *  haut — et une échelle de plain-pied en (3,3,E). */
function scèneGrimpable(climb: WallClimb = { kind: 'surface' }): Scene {
  const s = emptyScene('scene-test', 5, 4, CAT);
  const h = new Array(5 * 4).fill(0) as number[];
  h[1 * 5 + 2] = 4;
  s.layers[0].height = h;
  s.walls = [
    { x: 1, y: 1, side: 'E', climb },
    { x: 3, y: 3, side: 'E', climb: { kind: 'ladder' } },
  ];
  return s;
}

/** Chute : une CORNICHE — toute la rangée y=0 à 4 m, le reste au sol, sans arête
 *  `climb`. Depuis (2,0), seul le cardinal SUD descend. */
function scèneDeFalaise(): Scene {
  const s = emptyScene('scene-test', 4, 4, CAT);
  const h = new Array(4 * 4).fill(0) as number[];
  for (let x = 0; x < 4; x += 1) h[0 * 4 + x] = 4;
  s.layers[0].height = h;
  return s;
}

/** Deux pièces d'une case, (1,1) et (2,1), reliées par l'arête (1,1,E) — `seuil` absent = passage ;
 *  les trois autres côtés de la première sont murés, son seul accès est donc celui-là. */
function scèneÀDeuxPièces(seuil?: WallSeg): Scene {
  const s = emptyScene('scene-test', 5, 4, CAT);
  s.effectZones = [piece('room-a', 1, 1), piece('room-b', 2, 1)];
  s.walls = [...cloisons(1, 1, ['N', 'S', 'O']), ...(seuil ? [seuil] : [])];
  return s;
}

/** L'accès que `roomPortals` dérive de `scèneÀDeuxPièces()` depuis la pièce (1,1). */
const passage: RoomPortal = {
  id: '0:1,1:E:room-a:room-b',
  z: 0,
  edge: { x: 1, y: 1, side: 'E' },
  fromZoneId: 'room-a',
  toZoneId: 'room-b',
  kind: 'passage',
  exterior: false,
  from: { x: 1, y: 1 },
  to: { x: 2, y: 1 },
};

const VU_11 = new Set(['1,1,0', '2,1,0']);

describe('aretesUtilisables — le dériveur d’arêtes rend ce que les overlays peignent', () => {
  it('ESCALADE : la seule arête grimpable que le contrôleur BORDE, ancrée sur sa case', () => {
    const aretes = aretesUtilisables({
      catalogue: CAT,
      scene: scèneGrimpable(),
      visible: new Set(['1,1,0', '2,1,0', '3,3,0', '4,3,0']),
      controleur: { x: 1, y: 1, z: 0 },
      activeZ: 0,
    });

    expect(aretes, 'l’arête (3,3,E) est grimpable mais aucun mobile ne la borde').toHaveLength(1);
    expect(aretes[0]).toEqual({
      cle: '1,1,E,0',
      x: 1, y: 1, side: 'E', z: 0,
      capacite: 'escalade',
      ancrage: { x: 1, y: 1, z: 0 },
      libelle: 'Escalader',
    });
  });

  it('ESCALADE : depuis la case HAUTE, l’arête grimpable offre la chute à dessein ET la descente en escalade (LDB 15 l.82)', () => {
    // Le haut de la paroi borde le vide de trois côtés, qui offrent la chute ; le quatrième, vers (1,1), porte l'arête
    // grimpable : ses deux gestes déplaçants sortent, au choix du joueur.
    const aretes = aretesUtilisables({
      catalogue: CAT,
      scene: scèneGrimpable(),
      visible: VU_11,
      controleur: { x: 2, y: 1, z: 0 },
      activeZ: 0,
    });

    expect(aretes.filter((a) => a.cle === '1,1,E,0').map((a) => [a.capacite, a.libelle, a.ancrage]))
      .toEqual([['chute', 'Sauter en bas (4 m)', { x: 2, y: 1, z: 0 }], ['escalade', 'Descendre en escalade', { x: 2, y: 1, z: 0 }]]);
    expect(aretes.filter((a) => a.cle !== '1,1,E,0').map((a) => [a.capacite, a.cle]))
      .toEqual([['chute', '2,1,E,0'], ['chute', '2,2,N,0'], ['chute', '2,1,N,0']]);
  });

  it('ESCALADE : un contrôleur qui ne borde aucune arête grimpable n’offre rien', () => {
    expect(aretesUtilisables({
      catalogue: CAT,
      scene: scèneGrimpable(),
      visible: new Set(['1,1,0', '2,1,0', '3,3,0', '4,3,0']),
      controleur: { x: 0, y: 3, z: 0 },
      activeZ: 0,
    })).toEqual([]);
  });

  it('CHUTE : le seul cardinal qui descend, avec sa hauteur au libellé', () => {
    const aretes = aretesUtilisables({
      catalogue: CAT,
      scene: scèneDeFalaise(),
      visible: new Set(['2,0,0', '2,1,0']),
      controleur: { x: 2, y: 0, z: 0 },
      activeZ: 0,
    });

    expect(aretes, 'est et ouest longent la corniche à plat, le nord sort de la carte').toHaveLength(1);
    expect(aretes[0]).toEqual({
      cle: '2,1,N,0',
      x: 2, y: 1, side: 'N', z: 0,
      capacite: 'chute',
      ancrage: { x: 2, y: 0, z: 0 },
      libelle: 'Sauter en bas (4 m)',
    });
  });

  it('PORTE : l’accès de la pièce du contrôleur, ancré sur la case de départ', () => {
    const aretes = aretesUtilisables({
      catalogue: CAT,
      scene: scèneÀDeuxPièces(),
      visible: VU_11,
      controleur: { x: 1, y: 1, z: 0 },
      activeZ: 0,
    });

    expect(aretes).toEqual([{
      cle: '1,1,E,0',
      x: 1, y: 1, side: 'E', z: 0,
      capacite: 'porte',
      ancrage: { x: 1, y: 1, z: 0 },
      libelle: 'Passage vers une autre pièce',
      portail: passage,
    }]);
  });

  it('PORTE : un accès d’une AUTRE couche ne sort pas de la couche active', () => {
    const scene = scèneÀDeuxPièces();
    scene.layers.push({ z: 1, tiles: new Array(20).fill('plancher') });
    scene.effectZones!.push(piece('haut-a', 1, 1, 1, 1, 1), piece('haut-b', 2, 1, 1, 1, 1));
    const ctx = { scene, visible: new Set(['1,1,1', '2,1,1']), controleur: { x: 1, y: 1, z: 1 } };

    expect(aretesUtilisables({ ...ctx, catalogue: CAT, activeZ: 0 })).toEqual([]);
    expect(
      aretesUtilisables({ ...ctx, catalogue: CAT, activeZ: 1 }).filter((a) => a.capacite === 'porte').map((a) => a.cle),
      'sur sa propre couche, le même accès est offert',
    ).toContain('1,1,E,1');
  });

  it('PORTE : sans contrôleur, aucun accès', () => {
    expect(aretesUtilisables({ catalogue: CAT, scene: scèneÀDeuxPièces(), visible: VU_11, controleur: null, activeZ: 0 })).toEqual([]);
  });

  it('les six libellés d’accès, un par nature de portail', () => {
    expect(libellePortail({ ...passage, kind: 'door-closed', exterior: true })).toBe('Porte extérieure fermée');
    expect(libellePortail({ ...passage, kind: 'door-closed' })).toBe('Porte fermée');
    expect(libellePortail({ ...passage, exterior: true, fromZoneId: null })).toBe('Entrée intérieure');
    expect(libellePortail({ ...passage, exterior: true })).toBe('Sortie extérieure');
    expect(libellePortail({ ...passage, kind: 'door-open' })).toBe('Porte ouverte');
    expect(libellePortail(passage)).toBe('Passage vers une autre pièce');
  });

  it('PRIORITÉ : une porte fermée franchissable au bord d’un dénivelé offre la chute, qui masque la porte', () => {
    const scene = emptyScene('scene-test', 4, 3, CAT);
    scene.layers[0].height = Array.from({ length: 12 }, (_, i) => (i === 1 * 4 + 1 ? 4 : 0));
    scene.effectZones = [piece('chambre', 1, 1)];
    scene.walls = [
      { x: 1, y: 1, side: 'E', door: true, closed: true, structure: 'mur-a-ossature-en-bois', crossable: true, allege: 1 },
      ...cloisons(1, 1, ['N', 'S', 'O']),
    ];
    const ctx = { scene, catalogue: CAT, visible: VU_11, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 };

    expect(aretesUtilisables(ctx, ['porte']).map((a) => [a.capacite, a.cle]), 'l’arête porte aussi la porte').toEqual([['porte', '1,1,E,0']]);
    expect(aretesUtilisables(ctx).map((a) => [a.capacite, a.cle])).toEqual([['chute', '1,1,E,0']]);
  });

  it('CAPACITÉS NOMMÉES : la dérivation se borne à celles qu’on lui nomme, dans l’ordre de priorité', () => {
    const scene = scèneÀDeuxPièces();
    scene.walls = [...scene.walls!, { x: 1, y: 1, side: 'N', climb: { kind: 'surface' } }];
    const ctx = { scene, visible: new Set(['1,1,0', '2,1,0', '1,0,0']), controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 };

    expect(aretesUtilisables({ ...ctx, catalogue: CAT }).map((a) => a.capacite)).toEqual(['escalade', 'porte']);
    expect(aretesUtilisables({ ...ctx, catalogue: CAT }, ['porte']).map((a) => a.capacite)).toEqual(['porte']);
    expect(aretesUtilisables({ ...ctx, catalogue: CAT }, ['porte', 'escalade']).map((a) => a.capacite)).toEqual(['escalade', 'porte']);
  });

  it('DÉNIVELÉS : une scène changée (nouvelle référence) rend ses dénivelés, pas ceux de la précédente', () => {
    const avant = scèneGrimpable();
    const ctx = { visible: VU_11, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 };
    expect(aretesUtilisables({ ...ctx, catalogue: CAT, scene: avant }).map((a) => a.capacite)).toEqual(['escalade']);

    const sansEchelle: Scene = { ...avant, walls: [] };
    expect(aretesUtilisables({ ...ctx, catalogue: CAT, scene: sansEchelle }), 'l’arête grimpable ôtée, plus d’escalade').toEqual([]);

    const aplanie: Scene = { ...avant, layers: [{ ...avant.layers[0], height: undefined }] };
    expect(aretesUtilisables({ ...ctx, catalogue: CAT, scene: aplanie }).map((a) => a.libelle), 'le plateau aplani, on ne monte plus').toEqual(['Descendre en escalade']);
    expect(aretesUtilisables({ ...ctx, catalogue: CAT, scene: avant }).map((a) => a.libelle)).toEqual(['Escalader']);
  });

  it('DÉNIVELÉS : sur une même scène, chaque case et chaque couche du contrôleur a les siens', () => {
    const scene = scèneDeFalaise();
    scene.layers = [scene.layers[0], { z: 1, tiles: [...scene.layers[0].tiles] }];
    const visible = new Set([0, 1].flatMap((z) => [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].map((x) => `${x},${y},${z}`))));
    const deniveles = (x: number, y: number, z: number) =>
      aretesUtilisables({ catalogue: CAT, scene, visible, controleur: { x, y, z }, activeZ: z }).map((a) => `${a.libelle} ${a.cle} depuis ${a.ancrage.x},${a.ancrage.y},${a.ancrage.z}`);

    expect(deniveles(2, 0, 0)).toEqual(['Sauter en bas (4 m) 2,1,N,0 depuis 2,0,0']);
    expect(deniveles(1, 0, 0)).toEqual(['Sauter en bas (4 m) 1,1,N,0 depuis 1,0,0']);
    expect(deniveles(2, 2, 0), 'au pied de la corniche, rien ne descend').toEqual([]);
    expect(deniveles(2, 0, 1), 'la couche du dessus est plane').toEqual([]);
    expect(deniveles(2, 0, 0), 'la première case redemandée').toEqual(['Sauter en bas (4 m) 2,1,N,0 depuis 2,0,0']);
  });

  it('DÉNIVELÉS : les cases d’où part un dénivelé se relèvent couche par couche, rangée par rangée', () => {
    const scene = scèneDeFalaise();
    scene.layers = [scene.layers[0], { z: 1, tiles: [...scene.layers[0].tiles] }];

    expect(casesADenivele(scene, 1, CAT), 'la couche du dessus est plane').toEqual([]);
    expect(casesADenivele(scene, 0, CAT), 'le bord de la corniche').toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }]);
  });

  it('DÉNIVELÉS : un décor solide à l’étage n’offre aucune chute à ses voisins, et sa case n’est pas une case à dénivelé (#4576)', () => {
    const scene = emptyScene('scene-test', 4, 3, CAT);
    const tiles = [...scene.layers[0].tiles];
    for (let y = 0; y < 3; y++) tiles[y * 4 + 3] = 'vide';
    scene.layers.push({ z: 1, tiles, height: new Array(12).fill(3) });
    scene.entities = [{ id: 'lit', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 2, y: 1 }, z: 1 }];
    const visible = new Set([0, 1, 2].flatMap((y) => [0, 1, 2, 3].map((x) => `${x},${y},1`)));

    expect(aretesUtilisables({ catalogue: CAT, scene, visible, controleur: { x: 1, y: 1, z: 1 }, activeZ: 1 }), 'le voisin du décor, au milieu du plancher').toEqual([]);
    expect(casesADenivele(scene, 1, CAT), 'le bord du plancher, hors de la case du décor').toEqual([{ x: 2, y: 0 }, { x: 2, y: 2 }]);
  });

  it('BROUILLARD : une arête dont aucune extrémité n’est éclaircie n’existe pas', () => {
    const rien = new Set<string>();
    expect(aretesUtilisables({ catalogue: CAT, scene: scèneGrimpable(), visible: rien, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 })).toEqual([]);
    expect(aretesUtilisables({ catalogue: CAT, scene: scèneDeFalaise(), visible: rien, controleur: { x: 2, y: 0, z: 0 }, activeZ: 0 })).toEqual([]);
    expect(aretesUtilisables({ catalogue: CAT, scene: scèneÀDeuxPièces(), visible: rien, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 })).toEqual([]);
  });
});

/** Un contexte par capacité, bâti des MÊMES fabriques que les bancs ci-dessus : la population
 *  mesurée est celle des dériveurs réels, jamais une arête forgée à la main. */
const CONTEXTES: ReadonlyArray<readonly [string, ContexteAretes]> = [
  ['escalade', { scene: scèneGrimpable(), visible: VU_11, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 }],
  ['chute', { scene: scèneDeFalaise(), visible: new Set(['2,0,0', '2,1,0']), controleur: { x: 2, y: 0, z: 0 }, activeZ: 0 }],
  ['porte', { scene: scèneÀDeuxPièces(), visible: VU_11, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 }],
];

describe('caseOpposee — l’ancrage BORDE l’arête, sur chaque dériveur', () => {
  it.each(CONTEXTES)('%s : l’ancrage et la case d’en face sont les deux cases que l’arête sépare', (capacite, ctx) => {
    const aretes = aretesUtilisables({ ...ctx, catalogue: CAT }).filter((a) => a.capacite === capacite);
    expect(aretes, 'le contexte offre bien cette capacité').toHaveLength(1);

    const [arete] = aretes;
    const vers = caseOpposee(arete);
    expect(vers.z, 'la case d’en face reste sur la couche de l’arête').toBe(arete.z);
    expect(
      edgeOf(arete.ancrage.x, arete.ancrage.y, vers.x, vers.y),
      'ancrage et case d’en face se séparent EXACTEMENT par cette arête',
    ).toEqual({ x: arete.x, y: arete.y, side: arete.side });
  });

  it('un ancrage qui ne borde pas l’arête LÈVE en se nommant — jamais un `null` muet', () => {
    const horsSujet = {
      cle: '1,1,E,0', x: 1, y: 1, side: 'E', z: 0,
      capacite: 'escalade',
      ancrage: { x: 4, y: 3, z: 0 },
      libelle: 'Escalader',
    } as AreteUtilisable;
    expect(() => caseOpposee(horsSujet)).toThrow(/\(4,3\).*1,1,E,0/);
  });
});

/** Le piège de la paroi (géométrie de `combat-naval` (14,4)) : un pont (1,2) à 1,95 m et un château (1,1) à 5,6 m, à la
 *  couche 1, reliés par une échelle ; sous le château, une cale praticable à −2 m, à la couche 0. */
function scèneDuChateau(): Scene {
  const s = emptyScene('scene-test', 3, 3, CAT);
  const plancher = s.layers[0].tiles[0];
  s.layers[0].height = Array.from({ length: 9 }, (_, i) => (i === 1 * 3 + 1 ? -2 : 0));
  s.layers.push({
    z: 1,
    tiles: Array.from({ length: 9 }, (_, i) => (i === 1 * 3 + 1 || i === 2 * 3 + 1 ? plancher : 'vide')),
    height: Array.from({ length: 9 }, (_, i) => (i === 1 * 3 + 1 ? 5.6 : i === 2 * 3 + 1 ? 1.95 : 0)),
  });
  s.walls = [{ x: 1, y: 2, side: 'N', z: 1, climb: { kind: 'ladder' } }];
  return s;
}

describe('capacitesDuPas — du haut d’une escalade, l’escalade ou la chute à dessein ; du bas, l’escalade seule (LDB 15 l.53-57, l.82 ; CRB 032 l.13, l.41-43)', () => {
  const haut = { x: 2, y: 1, z: 0 };
  const bas = { x: 1, y: 1, z: 0 };

  it.each([{ kind: 'ladder' }, { kind: 'surface' }] as WallClimb[])('$kind : en haut [chute, escalade], en bas [escalade]', (climb) => {
    const scene = scèneGrimpable(climb);
    expect(capacitesDuPas(scene, haut, bas)).toEqual(['chute', 'escalade']);
    expect(capacitesDuPas(scene, bas, haut)).toEqual(['escalade']);
  });

  it('la chute atterrit à l’arrivée de l’escalade, de l’écart de leurs sols', () => {
    const scene = scèneGrimpable();
    const arrivee = escaladeDuPas(scene, haut, bas, CAT)!.arrivee;
    expect(planFranchissement(scene, haut, bas, CAT)).toEqual({
      kind: 'fall', to: { ...arrivee, z: arrivee.z ?? 0 }, metres: heightAt(scene, haut.x, haut.y, haut.z) - heightAt(scene, arrivee.x, arrivee.y, arrivee.z ?? 0),
    });
  });

  it('une échelle de plain-pied n’offre que l’escalade', () => {
    const scene = scèneGrimpable();
    expect(capacitesDuPas(scene, { x: 3, y: 3, z: 0 }, { x: 4, y: 3, z: 0 })).toEqual(['escalade']);
    expect(capacitesDuPas(scene, { x: 4, y: 3, z: 0 }, { x: 3, y: 3, z: 0 })).toEqual(['escalade']);
  });

  it('du pont, l’échelle qui monte au château ne s’ouvre jamais sur la cale d’en dessous ; du château, la chute jusqu’au pont', () => {
    const scene = scèneDuChateau();
    const pont = { x: 1, y: 2, z: 1 };
    const chateau = { x: 1, y: 1, z: 1 };
    expect(capacitesDuPas(scene, pont, chateau)).toEqual(['escalade']);
    expect(planFranchissement(scene, pont, chateau, CAT).kind).toBe('none');
    expect(capacitesDuPas(scene, chateau, pont)).toEqual(['chute', 'escalade']);
    const plan = planFranchissement(scene, chateau, pont, CAT);
    expect(plan).toMatchObject({ kind: 'fall', to: pont });
    expect(plan.kind === 'fall' && plan.metres).toBeCloseTo(3.65);
  });
});
