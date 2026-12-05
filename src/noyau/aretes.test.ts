import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, decorBoiteDeTest, structureDeTest } from './monde/sceneCatalogue.testkit';
import { edgeOf, emptyScene, type Scene, type WallSeg } from './monde/scene';
import type { RoomPortal } from './monde/roomPortals';
import { cloisons, piece } from './pieces.fixture';
import type { BattleState } from './etat';
import type { Combatant } from '../engine/types';
import {
  aretesUtilisables,
  caseOpposee,
  casesADenivele,
  libellePortail,
  LARGEUR_PRISE_ARETE,
  PRIORITE_ARETES,
  type AreteUtilisable,
  type ContexteAretes,
} from './aretes';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'structures.json': [structureDeTest('mur-a-ossature-en-bois', 'mur')],
  'props.json': [{ ...decorBoiteDeTest('brasero'), solid: true }],
});

/**
 * PARITÉ DÉRIVEUR ⇄ PEINTRE (#1687, lot 1b-1) — chaque banc reprend la scène du banc de rendu
 * correspondant (`escalade-et-chute-par-l-arete.test.tsx`, `structure-par-l-arete.test.tsx`,
 * `AreteOverlay.test.tsx` : leurs fabriques sont locales, elles sont donc reconstruites ici à
 * l'identique) et exige du dériveur la MÊME sélection, sans aucune géométrie d'écran : aucun rendu
 * dans ce fichier.
 */

/** Escalade : une arête grimpable en (1,1,E) — la case d'en face (2,1) est 4 m plus
 *  haut — et une seconde en (3,3,E), que rien ne borde. */
function scèneGrimpable(): Scene {
  const s = emptyScene('scene-test', 5, 4, CAT);
  const h = new Array(5 * 4).fill(0) as number[];
  h[1 * 5 + 2] = 4;
  s.layers[0].height = h;
  s.walls = [
    { x: 1, y: 1, side: 'E', climb: { kind: 'surface' } },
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

/** `structure-par-l-arete.test.tsx` : une fortification d'arête en (1,1,E). */
function scèneFortifiée(): Scene {
  const s = emptyScene('scene-test', 5, 4, CAT);
  s.walls = [{ x: 1, y: 1, side: 'E', structure: 'mur-a-ossature-en-bois' }];
  return s;
}

const ID_MUR = 'structure-1-1-E-0';
const mur = { id: ID_MUR, label: 'Mur à ossature en bois' } as unknown as Combatant;
const bataille = (combatants: Combatant[]): BattleState =>
  ({ combatants, order: [], turn: 0 } as unknown as BattleState);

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
      largeurPrise: 9,
      libelle: 'Escalader',
    });
  });

  it('ESCALADE : depuis la case HAUTE, le même geste descend — et le libellé le dit', () => {
    // Le haut de la paroi borde le vide de trois côtés : ces cardinaux descendants offrent une CHUTE
    // (le quatrième, vers (1,1), porte l'arête grimpable — `planFranchissement` s'y refuse). Gestes distincts
    // sur arêtes distinctes : la priorité n'a rien à départager ici.
    const aretes = aretesUtilisables({
      catalogue: CAT,
      scene: scèneGrimpable(),
      visible: VU_11,
      controleur: { x: 2, y: 1, z: 0 },
      activeZ: 0,
    });
    const arete = aretes.find((a) => a.capacite === 'escalade')!;

    expect(arete.libelle).toBe('Descendre en escalade');
    expect(arete.ancrage).toEqual({ x: 2, y: 1, z: 0 });
    expect(aretes.filter((a) => a.capacite === 'chute').map((a) => a.cle))
      .toEqual(['2,1,E,0', '2,2,N,0', '2,1,N,0']);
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
      largeurPrise: 9,
      libelle: 'Sauter en bas (4 m)',
    });
  });

  it('STRUCTURE : l’arête fortifiée ENRÔLÉE en combat, nommée par son Combattant et ancrée sur la case du MUR', () => {
    const aretes = aretesUtilisables({
      catalogue: CAT,
      scene: scèneFortifiée(),
      visible: VU_11,
      controleur: { x: 0, y: 1, z: 0 },
      activeZ: 0,
      battle: bataille([mur]),
    });

    expect(aretes).toEqual([{
      cle: '1,1,E,0',
      x: 1, y: 1, side: 'E', z: 0,
      capacite: 'structure',
      // La case du mur (`Combatant.pos` de la Structure), jamais celle du frappeur en (0,1) : le geste
      // est le clic du jeton, et la prise se projette au lift du mur.
      ancrage: { x: 1, y: 1, z: 0 },
      largeurPrise: 16,
      libelle: 'Mur à ossature en bois',
      cid: ID_MUR,
    }]);
  });

  it('STRUCTURE : aucune arête sans Combattant qui la tienne, hors combat, ou hors de mon tour', () => {
    const ctx = { scene: scèneFortifiée(), visible: VU_11, controleur: { x: 0, y: 1, z: 0 }, activeZ: 0 };
    expect(aretesUtilisables({ ...ctx, catalogue: CAT, battle: bataille([]) })).toEqual([]);
    expect(aretesUtilisables({ ...ctx, catalogue: CAT }), 'hors combat, la structure n’est pas une cible').toEqual([]);
    expect(
      aretesUtilisables({ ...ctx, catalogue: CAT, controleur: null, battle: bataille([mur]) }),
      'sans héros en main (hors de mon tour), une enceinte ne se frappe pas',
    ).toEqual([]);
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
      largeurPrise: 28,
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

  it('PRIORITÉ : une arête à la fois porte et fortification enrôlée sort UNE fois, en structure', () => {
    const ctx = {
      scene: scèneÀDeuxPièces({ x: 1, y: 1, side: 'E', door: true, closed: false, structure: 'mur-a-ossature-en-bois' }),
      visible: VU_11,
      controleur: { x: 1, y: 1, z: 0 },
      activeZ: 0,
    };
    expect(aretesUtilisables({ ...ctx, catalogue: CAT }).map((a) => a.capacite), 'hors combat, la même arête est une porte').toEqual(['porte']);

    const aretes = aretesUtilisables({ ...ctx, catalogue: CAT, battle: bataille([mur]) });
    expect(aretes, 'la même arête ne peut offrir qu’un geste').toHaveLength(1);
    expect(aretes[0].capacite).toBe('structure');
    expect(aretes[0].cid).toBe(ID_MUR);
  });

  it('PRIORITÉ : deux arêtes DISTINCTES sortent dans l’ordre déclaré, la plus forte d’abord', () => {
    const scene = scèneGrimpable();
    scene.walls = [...scene.walls!, { x: 1, y: 1, side: 'N', structure: 'mur-a-ossature-en-bois' }];

    const aretes = aretesUtilisables({
      catalogue: CAT,
      scene,
      visible: new Set(['1,1,0', '2,1,0', '1,0,0']),
      controleur: { x: 1, y: 1, z: 0 },
      activeZ: 0,
      battle: bataille([{ id: 'structure-1-1-N-0', label: 'Mur à ossature en bois' } as unknown as Combatant]),
    });

    expect(aretes.map((a) => a.capacite)).toEqual(['structure', 'escalade']);
    expect(PRIORITE_ARETES.indexOf('structure')).toBeLessThan(PRIORITE_ARETES.indexOf('escalade'));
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
    expect(aretesUtilisables({ catalogue: CAT, scene: scèneFortifiée(), visible: rien, controleur: null, activeZ: 0, battle: bataille([mur]) })).toEqual([]);
    expect(aretesUtilisables({ catalogue: CAT, scene: scèneÀDeuxPièces(), visible: rien, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 })).toEqual([]);
  });

  it('la largeur de prise est PAR capacité — jamais un trait uniforme', () => {
    expect(LARGEUR_PRISE_ARETE).toEqual({ structure: 16, chute: 9, fenetre: 9, escalade: 9, porte: 28 });
    expect(new Set(Object.values(LARGEUR_PRISE_ARETE)).size, 'trois largeurs distinctes').toBe(3);
  });
});

/** Un contexte par capacité, bâti des MÊMES fabriques que les bancs ci-dessus : la population
 *  mesurée est celle des quatre dériveurs réels, jamais une arête forgée à la main. */
const CONTEXTES: ReadonlyArray<readonly [string, ContexteAretes]> = [
  ['escalade', { scene: scèneGrimpable(), visible: VU_11, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 }],
  ['chute', { scene: scèneDeFalaise(), visible: new Set(['2,0,0', '2,1,0']), controleur: { x: 2, y: 0, z: 0 }, activeZ: 0 }],
  ['structure', { scene: scèneFortifiée(), visible: VU_11, controleur: { x: 0, y: 1, z: 0 }, activeZ: 0, battle: bataille([mur]) }],
  ['porte', { scene: scèneÀDeuxPièces(), visible: VU_11, controleur: { x: 1, y: 1, z: 0 }, activeZ: 0 }],
];

describe('caseOpposee — l’ancrage BORDE l’arête, sur les quatre dériveurs', () => {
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
      largeurPrise: LARGEUR_PRISE_ARETE.escalade,
      libelle: 'Escalader',
    } as AreteUtilisable;
    expect(() => caseOpposee(horsSujet)).toThrow(/\(4,3\).*1,1,E,0/);
  });
});
