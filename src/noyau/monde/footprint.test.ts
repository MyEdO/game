import { describe, it, expect } from 'vitest';
import { BLESSURES_DU_BANC } from '../../engine/tailles.testkit';
import {
  sizeFootprint,
  footprintN,
  footprintTiles,
  occupiesTile,
  directionDesCorps,
  footprintChebyshev,
  footprintsOverlap,
  decorFootGeometry,
  propFootTiles,
} from './footprint';
import { distanceDeCombat } from './lineOfSight';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { PropData } from '../../data/schemas/props.types';
import { entityBlockedAt } from './sceneRules';
import { type Scene, type SceneEntity } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { chebyshev } from '../../engine/grid';
import { facingToward, secteurDe } from '../../geometry/dir8';
import type { Combatant } from '../../engine/types';
import type { SizeCategory } from '../../engine/size';
import { LIVRE_DE_SCENE } from './sceneCatalogue.testkit';
import { emptyScene } from './sceneNeuve';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';

const C = (x: number, y: number, size?: SizeCategory): Combatant => combattantDeTest({ pos: { x, y }, size });

const cotes = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
const catalogueDesEmpreintes = (footprintSide = cotes) => catalogueDeTest({
  'sizes.json': { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du banc', blessures: BLESSURES_DU_BANC, cranCRB: cotes, compteAuSurnombre: cotes, shipboardEnc: cotes, vehicleEnc: cotes, footprintSide },
});
const catTailles = catalogueDesEmpreintes();

const decorDeTest = (id: PropData['id'], xM: number, yM: number): PropData => ({
  id,
  type: 'props',
  label: id,
  volume: {
    capIdentite: 'S',
    primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.4 }, size: { xM, yM, hM: 0.8 }, material: 'bois-chene' }],
  },
});
const catDecors = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'props.json': [
    decorDeTest('abreuvoir', 3, 1),
    decorDeTest('tente', 3, 3),
    decorDeTest('tonneau', 1, 1),
    decorDeTest('table-2x1', 3, 1),
  ],
});

// Empreinte de grille par Taille — LDB 15 l.12 (« 2, 4 ou même plus de cases ») ne donne AUCUN barème
// par catégorie : les 7 valeurs sont MAISON, en donnée éditable (`sizes.json::footprintSide`).
describe('footprint — empreinte N×N par Taille (donnée `sizes.json::footprintSide`)', () => {
  it('côté N (défaut de donnée) : Minuscule→Moyenne 1, Grande 2, Énorme 3, Monstrueuse 4', () => {
    expect(sizeFootprint('minuscule', catTailles)).toBe(1);
    expect(sizeFootprint('moyenne', catTailles)).toBe(1);
    expect(sizeFootprint(undefined, catTailles)).toBe(1); // défaut Moyenne
    expect(sizeFootprint('grande', catTailles)).toBe(2); // = les « 4 cases » du texte canon
    expect(sizeFootprint('enorme', catTailles)).toBe(3);
    expect(sizeFootprint('monstrueuse', catTailles)).toBe(4);
  });

  it('footprintN : empreinte autorée (NAVIRE) ⊥ Taille créature — `footprint` prime sur `size`', () => {
    expect(footprintN({ size: 'grande' }, catTailles)).toBe(2); // dérivée de la Taille créature
    expect(footprintN({}, catTailles)).toBe(1); // défaut Moyenne
    expect(footprintN({ footprint: 3 }, catTailles)).toBe(3); // empreinte AUTORÉE (un navire) — SANS Taille créature
    expect(footprintN({ size: 'monstrueuse', footprint: 2 }, catTailles)).toBe(2); // `footprint` explicite prime sur `size`
  });

  it('lit le côté déclaré par chaque catalogue pour la même Taille', () => {
    const autre = catalogueDesEmpreintes({ ...cotes, grande: 5, monstrueuse: 1 });
    expect(footprintN({ size: 'grande' }, catTailles)).toBe(2);
    expect(footprintN({ size: 'grande' }, autre)).toBe(5);
    expect(footprintTiles({ x: 0, y: 0 }, sizeFootprint('grande', autre))).toHaveLength(25);
    expect(sizeFootprint('monstrueuse', autre)).toBe(1);
    expect(sizeFootprint('monstrueuse', catTailles)).toBe(4);
  });

  it('footprintTiles : côté 1 = la tuile ; côté 2 = bloc 2×2 ancré au coin NO', () => {
    expect(footprintTiles({ x: 3, y: 7 }, 1)).toEqual([{ x: 3, y: 7 }]);
    expect(footprintTiles({ x: 5, y: 5 }, 2)).toEqual([
      { x: 5, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 },
    ]);
    expect(footprintTiles({ x: 0, y: 0 }, 3)).toHaveLength(9);
    expect(footprintTiles({ x: 0, y: 0 }, 4)).toHaveLength(16);
  });

  it('occupiesTile : couvre les N×N tuiles à partir du coin NO', () => {
    const p = { x: 5, y: 5 };
    expect(occupiesTile(p, 2, 6, 6)).toBe(true);
    expect(occupiesTile(p, 2, 5, 5)).toBe(true);
    expect(occupiesTile(p, 2, 7, 5)).toBe(false); // hors du 2×2
    expect(occupiesTile(p, 1, 6, 5)).toBe(false);
  });

  it('footprintChebyshev coïncide avec chebyshev pour deux empreintes 1×1', () => {
    const a = { x: 2, y: 3 }, b = { x: 6, y: 5 };
    expect(footprintChebyshev(a, 1, b, 1)).toBe(chebyshev(a, b));
  });

  it('adjacence par empreinte : un bloc 2×2 est « au contact » si UNE tuile touche la cible', () => {
    const big = { x: 5, y: 5 }; // occupe 5..6 × 5..6
    expect(footprintChebyshev(big, 2, { x: 7, y: 6 }, 1)).toBe(1); // colle au bord est → distance 1 (adjacent)
    expect(footprintChebyshev(big, 2, { x: 8, y: 6 }, 1)).toBe(2); // une tuile de marge → distance 2
    expect(footprintChebyshev(big, 2, { x: 6, y: 6 }, 1)).toBe(0); // dans l'empreinte → 0 (chevauchement)
  });

  it('footprintsOverlap : détecte la collision de placement', () => {
    expect(footprintsOverlap({ x: 5, y: 5 }, 2, { x: 6, y: 6 }, 1)).toBe(true);
    expect(footprintsOverlap({ x: 5, y: 5 }, 2, { x: 7, y: 7 }, 1)).toBe(false);
  });

  it('distanceDeCombat : coïncide avec chebyshev pour le 1×1, mais un grand est au contact par son bord', () => {
    expect(distanceDeCombat(null, C(0, 0), C(3, 0), catTailles)).toBe(3); // deux 1×1 → identique à chebyshev
    expect(distanceDeCombat(null, C(5, 5, 'grande'), C(7, 6), catTailles)).toBe(1); // 2×2 adjacent au bord est
    expect(distanceDeCombat(null, C(5, 5, 'grande'), C(8, 6), catTailles)).toBe(2); // une tuile de marge
    expect(distanceDeCombat(null, C(0, 0), {} as Combatant, catTailles)).toBe(Infinity); // cible non posée
  });
});

// LDB 14 l.62 ; EER 014 l.49
describe('directionDesCorps — de quel côté d’une empreinte se tient une autre', () => {
  const corps = (x: number, y: number, footprint?: number) => ({ pos: { x, y }, footprint });
  const vers = (de: ReturnType<typeof corps>, a: ReturnType<typeof corps>, scene: Parameters<typeof directionDesCorps>[0] = null) => directionDesCorps(scene, de, a, catTailles);
  const coque = corps(5, 5, 3);

  it('grille : en face de chaque colonne, le nord ; de chaque rangée, l’est ; au-delà du coin, la diagonale', () => {
    expect([4, 5, 6, 7, 8].map((x) => secteurDe(vers(coque, corps(x, 1))))).toEqual(['NO', 'N', 'N', 'N', 'NE']);
    expect([4, 5, 6, 7, 8].map((y) => secteurDe(vers(coque, corps(12, y))))).toEqual(['NE', 'E', 'E', 'E', 'SE']);
    expect([4, 5, 6, 7, 8].map((x) => secteurDe(vers(corps(x, 1), coque)))).toEqual(['SE', 'S', 'S', 'S', 'SO']);
    expect(secteurDe(vers(coque, corps(3, 1, 3)))).toBe('N');
  });

  it('deux corps d’une case : le cap de case à case', () => {
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) expect(secteurDe(vers(corps(2, 2), corps(x, y))), `${x},${y}`).toBe(facingToward({ x: 2, y: 2 }, { x, y }));
  });

  it('deux empreintes qui se chevauchent : la case de l’autre', () => {
    expect([corps(5, 5), corps(7, 5), corps(6, 7), corps(7, 7)].map((c) => secteurDe(vers(coque, c)))).toEqual(['S', 'E', 'SE', 'SE']);
  });

  it('déplacement libre : le vecteur de centre à centre', () => {
    expect(vers(coque, corps(6, 1), { deplacement: 'libre', metresPerTile: 2 })).toEqual({ x: 1, y: -4 });
  });
});

describe('propFootTiles — l’empreinte d’un décor vient du CATALOGUE', () => {
  /** L'échelle est lue dans la scène créée avec la semence du catalogue de test. */
  const MPT = sceneMetresPerTile(emptyScene('scene-test', 4, 4, catDecors));

  it('cases couvertes : le rectangle du corps ancré au coin NO ; la seule case pour une ref hors catalogue', () => {
    expect(propFootTiles('abreuvoir', { x: 3, y: 2 }, { facing: 'S' }, MPT, catDecors)).toEqual([{ x: 3, y: 2 }, { x: 4, y: 2 }]);
    expect(propFootTiles('tente', { x: 0, y: 0 }, { facing: 'S' }, MPT, catDecors)).toHaveLength(4);
    expect(propFootTiles('tonneau', { x: 7, y: 1 }, { facing: 'S' }, MPT, catDecors)).toEqual([{ x: 7, y: 1 }]);
    expect(propFootTiles('decor-hors-catalogue', { x: 7, y: 1 }, { facing: 'S' }, MPT, catDecors)).toEqual([{ x: 7, y: 1 }]);
    expect(propFootTiles(undefined, { x: 7, y: 1 }, { facing: 'S' }, MPT, catDecors)).toEqual([{ x: 7, y: 1 }]);
  });

  /**
   * L'EMPREINTE TOURNE AVEC LE CAP pour un décor à RECETTE (#1509) : ses cases sont celles de son
   * CORPS tourné. `table-2x1` est la première recette multi-case du catalogue — 2×1 aux caps N/S,
   * 1×2 aux caps E/O.
   */
  it('un décor à RECETTE couvre les cases de son corps tourné (table-2x1 : 2×1 en N/S, 1×2 en E/O)', () => {
    expect(propFootTiles('table-2x1', { x: 3, y: 2 }, { facing: 'S' }, MPT, catDecors)).toEqual([{ x: 3, y: 2 }, { x: 4, y: 2 }]);
    expect(propFootTiles('table-2x1', { x: 3, y: 2 }, { facing: 'N' }, MPT, catDecors)).toEqual([{ x: 3, y: 2 }, { x: 4, y: 2 }]);
    expect(propFootTiles('table-2x1', { x: 3, y: 2 }, { facing: 'E' }, MPT, catDecors)).toEqual([{ x: 3, y: 2 }, { x: 3, y: 3 }]);
    expect(propFootTiles('table-2x1', { x: 3, y: 2 }, { facing: 'O' }, MPT, catDecors)).toEqual([{ x: 3, y: 2 }, { x: 3, y: 3 }]);
  });

  it('la même recette couvre d’autant plus de cases que l’échelle de la scène est fine', () => {
    const cases = (mParCase: number) => propFootTiles('table-2x1', { x: 0, y: 0 }, { facing: 'S' }, mParCase, catDecors).length;
    expect([3, 2, 1].map(cases)).toEqual([1, 2, 3]);
  });

  it('un décor posé couvre les cases de son type : ses deux cases bloquent, la troisième non', () => {
    const cat = catalogueDeTest({ ...LIVRE_DE_SCENE, 'props.json': [{ ...decorDeTest('charrette', 3, 1), solid: true }] });
    const scene: Scene = { ...emptyScene('scene-test', 8, 8, cat), entities: [{ id: 'c', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'charrette' } }] };
    expect([2, 3, 4].map((x) => entityBlockedAt(scene, x, 2, 0, cat))).toEqual([true, true, false]);
  });

  /**
   * L'ÉTENDUE N'EST PAS LA PORTE. La dérivation (#1509) alimente les CASES d'un décor ; ce qui décide
   * qu'un décor BLOQUE reste `entityBlockedAt` (`sceneRules.ts`) : interaction ou solidité. Ces
   * quatre recettes ne sont pas `solid` — elles ne doivent PAS se mettre à murer
   * leur case du seul fait que leur corps a une empreinte. Liste NOMINATIVE : un
   * cinquième décor de cette famille se déclare ici, ou il passe sans preuve.
   */
  const TRAVERSABLES_A_RECETTE = ['cheminee', 'enseigne', 'clocheton', 'applique-murale'] as const;

  const catPassage = catalogueDeTest({
    ...LIVRE_DE_SCENE,
    'props.json': [
      ...TRAVERSABLES_A_RECETTE.map((id) => decorDeTest(id, 1, 1)),
      { ...decorDeTest('tonneau', 1, 1), solid: true },
    ],
  });

  it.each(TRAVERSABLES_A_RECETTE)('%s : recette NON solide — sa case reste traversable', (ref) => {
    const scene: Scene = { ...emptyScene('scene-test', 8, 8, catPassage), entities: [{ id: 'd-1', kind: 'prop', decor: { id: ref }, pos: { x: 3, y: 3 } }] as SceneEntity[] };
    expect(entityBlockedAt(scene, 3, 3, 0, catPassage)).toBe(false);
  });

  it('témoin : un décor à recette SOLIDE, lui, bloque bien sa case (sans quoi le contrat ci-dessus passerait sur du vide)', () => {
    const scene: Scene = { ...emptyScene('scene-test', 8, 8, catPassage), entities: [{ id: 'd-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 3, y: 3 } }] as SceneEntity[] };
    expect(entityBlockedAt(scene, 3, 3, 0, catPassage)).toBe(true);
  });
});

describe('decorFootGeometry — empreinte rectangulaire des décors (`PropData.foot`)', () => {
  it('absent ou 1×1 → identité (le décor historique ne bouge pas)', () => {
    expect(decorFootGeometry(undefined)).toEqual({ offX: 0, offY: 0, sx: 1, sy: 1, scale: 1 });
    expect(decorFootGeometry({ w: 1, h: 1 })).toEqual({ offX: 0, offY: 0, sx: 1, sy: 1, scale: 1 });
  });
  it('tente 2×2 → centre du bloc (+0.5,+0.5), échelle ×2', () => {
    expect(decorFootGeometry({ w: 2, h: 2 })).toEqual({ offX: 0.5, offY: 0.5, sx: 2, sy: 2, scale: 2 });
  });
  /**
   * DEUX grandeurs, deux emplois (#1509 L9′) : `sx`/`sy` est l'étendue AXE PAR AXE — ce que suit toute
   * figure posée au sol sur l'empreinte (le halo d'interaction) — quand `scale` reste l'échelle du
   * DESSIN, isotrope, celle d'une vignette de billboard qui s'agrandit sans se déformer.
   */
  it('tribune 3×1 → centre (+1,0), étendue 3×1, échelle de dessin = côté max (×3)', () => {
    expect(decorFootGeometry({ w: 3, h: 1 })).toEqual({ offX: 1, offY: 0, sx: 3, sy: 1, scale: 3 });
  });
  it('table murale 1×2 → l’étendue distingue les axes là où l’échelle de dessin les confond', () => {
    expect(decorFootGeometry({ w: 1, h: 2 })).toEqual({ offX: 0, offY: 0.5, sx: 1, sy: 2, scale: 2 });
  });
  it('valeurs dégénérées (0/négatives) ramenées à 1', () => {
    expect(decorFootGeometry({ w: 0, h: -2 })).toEqual({ offX: 0, offY: 0, sx: 1, sy: 1, scale: 1 });
  });
});
