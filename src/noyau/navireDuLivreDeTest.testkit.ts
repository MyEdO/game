/**
 * Le navire à ponts du livre de test (#5070) : une entrée déclarée, sous un id que seul porte le catalogue d'une suite,
 * absent de la base vivante et de l'index des ids. Ses ponts et l'empreinte de sa coque décident de sa pose
 * (`rectangleDesPonts`, `src/data/schemas/catalogue/poseDesPonts.ts`).
 */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { SceneEntity } from './monde/scene';
import { idDeFixture } from '../data/idDeFixture.testkit';

export const NAVIRE = 'navire-a-ponts-du-livre-de-test';

type Vehicule = NonNullable<LivreDeTest['vehicles.json']>[number];

/** Un pont d'une rangée de `w` cases au glyphe `c`, sans arête. */
const pont = (w: number) => ['+' + ' +'.repeat(w), ' ' + 'c '.repeat(w), '+' + ' +'.repeat(w)].join('\n');

/** L'entrée du véhicule `id` sans ponts, à coque maritime d'empreinte 3. */
export const vehiculeDuLivreDeTest = (id: string): Vehicule => ({
  id, type: 'vehicles', label: id, source: { book: 'livre-du-navire-de-test', page: 1 }, enc: 35,
  hull: { char: { endurance: 1, B: 1 }, bodyShape: 'vehicule', footprint: 3 }, voies: [{ voie: { id: 'maritime' } }],
});

/** L'entrée du navire `NAVIRE` : un pont de 17 cases sur une coque d'empreinte 3, posé du bord de la carte quand
 *  le navire est en case 7 au cap O ou E. */
export const navireDuLivreDeTest = (): Vehicule => ({ ...vehiculeDuLivreDeTest(NAVIRE), ponts: [[pont(17)], { c: 0 }] });

/** L'entité `n` du navire au cap `facing`, en (10, 2), et le corps `corps`. */
export const navire = (facing: SceneEntity['facing'], corps: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id: 'n', kind: 'personnage', pos: { x: 10, y: 2 }, vehicule: { id: NAVIRE }, facing, ...corps });

export const NAVIRE_A_PORTE = 'navire-a-porte-du-livre-de-test';

/** L'entrée du navire `NAVIRE_A_PORTE` : un pont de 5 × 3 cases, une porte entre ses deux premières cases de tribord,
 *  sur une coque maritime d'empreinte 3 qui avance aux avirons. */
export const navireAPorteDuLivreDeTest = (): Vehicule => ({
  ...vehiculeDuLivreDeTest(NAVIRE_A_PORTE),
  manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 2 }],
  ponts: [[['+ + + + + +', ' c c:c c c ', '+ + + + + +', ' c c c c c ', '+ + + + + +', ' c c c c c ', '+ + + + + +'].join('\n')], { c: 0 }],
});

export const BARGE = 'barge-du-livre-de-test';
export const PLAT_BORD = 'plat-bord-du-livre-de-test';

/** Une carte de pont de 5 × 3 cases, `rangs` ses trois rangées de cases, sans arête. */
const pontDeBarge = (rangs: readonly [string, string, string]): string =>
  ['+ + + + + +', ...rangs.flatMap((rang) => [rang, '+ + + + + +'])].join('\n');

/** L'entrée de la barge `id` : une cale de trois cases sous un pont principal de 5 × 3 cases à `pont` m, un toit de
 *  cabine de deux cases 1,4 m au-dessus, sur une coque maritime d'empreinte 3 qui avance aux avirons. */
export const bargeDuLivreDeTest = (id = BARGE, pont = 0.8): Vehicule => ({
  ...vehiculeDuLivreDeTest(id),
  manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 2 }],
  ponts: [[
    pontDeBarge(['           ', '   c c c   ', '           ']),
    pontDeBarge([' p p p p p ', ' p p p p p ', ' p p p p p ']),
    pontDeBarge(['           ', '   r r     ', '           ']),
  ], { c: -0.6, p: pont, r: pont + 1.4 }],
});

type LivreDuPlatBord = Pick<LivreDeTest, 'structures.json' | 'naval-traits.json'>;

/** La Structure et l'Amélioration `PLAT_BORD` : une Pénalité de Couvert Difficile, posée au pourtour du pont principal,
 *  franchissable par une allège d'un mètre. */
export const platBordDuLivreDeTest = (): Required<{ [F in keyof LivreDuPlatBord]: NonNullable<LivreDuPlatBord[F]> }> => ({
  'structures.json': [{
    id: PLAT_BORD, type: 'structures', label: 'Plat-bord de test', kind: 'mur', char: { BE: 4, B: 10 }, traits: [], metier: { id: 'metier', spec: 'charpentier' }, couvertPenalty: 'difficile',
    occulte: false, size: 'moyenne', source: { book: 'livre-du-navire-de-test', page: 1 }, maison: 'Opacité et Taille de test.',
  }],
  'naval-traits.json': [{
    id: PLAT_BORD, type: 'naval-traits', label: 'Plat-bord de test', kind: 'amelioration', structure: { id: idDeFixture('structure', PLAT_BORD) }, allegeDuPourtour: 1,
    source: { book: 'livre-du-navire-de-test', page: 1 }, desc: 'Amélioration de test.',
  }],
});
