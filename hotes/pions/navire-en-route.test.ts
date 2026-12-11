// @vitest-environment jsdom
/**
 * Le navire posé par ses ponts qui se déplace sur le plateau des pions (#6523) : chaque élément du navire (sa coque, les
 * cases et les décors de ses ponts) dans un groupe `data-navire` sans `transform`, au rang de profondeur de
 * l'élément ; au pas où il avance, chacun reposé à son ancienne place par la même translation, qui glisse ; au pas où il
 * vire, posé à son arrivée.
 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import { catalogueAvec } from '../../src/data/catalogueAvec.testkit';
import type { LivreDeTest } from '../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import { coqueDesPonts } from '../../src/data/schemas/grammaire/carte-ascii';
import { cadreDeLaCoque } from '../../src/data/schemas/grammaire/svg';
import { createHero } from '../../src/engine/character';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import type { Pas } from '../../src/hote/combat';
import { plateauEnVue, terrainEnVue } from '../../src/hote/projection';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { buildScene } from '../../src/noyau/mapSpec';
import type { SceneEntity } from '../../src/noyau/monde/scene';
import { BARGE, bargeDuLivreDeTest } from '../../src/noyau/navireDuLivreDeTest.testkit';
import { poserLePas } from './ecranDeCombat';

const DECOR = 'decor-du-livre-de-test';
const PONT = 1;
const ponts = bargeDuLivreDeTest();
const { x, y, largeur, hauteur } = cadreDeLaCoque(coqueDesPonts(ponts.ponts!)!);
const dessin = (cap: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${largeur} ${hauteur}"><path class="coque-${cap}" d="M0,0L10,10"/></svg>`;
const NAVIRE = { ...ponts, dessins: { S: dessin('S'), N: dessin('N') } };
const DECOR_DE_TEST: NonNullable<LivreDeTest['props.json']>[number] = {
  id: DECOR, type: 'props', label: 'Décor du livre de test',
  volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.4 }, size: { xM: 0.8, yM: 0.8, hM: 0.8 }, material: 'bois-chene' }] },
};
const CAT = catalogueAvec({ 'vehicles.json': [NAVIRE], 'props.json': [DECOR_DE_TEST] });

/** Une rade de 20 × 12 cases d'eau, la barge `n` au cap O (son pont principal de (7, 6) à (11, 8), le toit de sa cabine
 *  sur (8, 7) et (9, 7)), le héros et une caisse sur ce pont hors de la cabine, la barge `m` au loin, une bouée sur l'eau. */
const rade = () => buildScene({
  id: 'rade', label: 'Rade', size: [20, 12], terrain: 'eau',
  entities: [
    { id: 'n', kind: 'personnage', vehicule: { id: BARGE }, pos: { x: 8, y: 6 }, facing: 'O' },
    { id: 'm', kind: 'personnage', vehicule: { id: BARGE }, pos: { x: 14, y: 1 }, facing: 'O' },
    { id: 'caisse', kind: 'prop', decor: { id: DECOR }, z: PONT, pos: { x: 10, y: 8 }, facing: 'S' },
    { id: 'bouee', kind: 'prop', decor: { id: DECOR }, pos: { x: 14, y: 10 }, facing: 'S' },
    { id: 'depart', kind: 'heroStart', z: PONT, pos: { x: 11, y: 7 } },
  ] as SceneEntity[],
} as never, CAT);

const pasDe = (etat: Parameters<typeof terrainEnVue>[0]): Pas => ({ journal: [], plateau: plateauEnVue(etat), marques: {}, terrain: terrainEnVue(etat), round: 1, coups: [], etats: [], effets: [], actif: null, ordre: [] });

/** Les groupes du navire `id` posés dans `conteneur`, dans l'ordre du document. */
const groupes = (conteneur: HTMLElement, id: string) => [...conteneur.querySelectorAll<SVGGElement>(`.plateau-sol [data-navire="${id}"]`)];
/** Ce que chaque groupe du navire enveloppe, dans l'ordre du document : la classe de son premier élément, et l'id d'une
 *  coque ou d'un décor. */
const contenus = (conteneur: HTMLElement, id: string) => groupes(conteneur, id).map((g) => {
  const e = g.firstElementChild!;
  return e.classList.contains('coque') || e.classList.contains('decor') ? `${e.getAttribute('class')} ${e.getAttribute('data-cle')}` : e.getAttribute('class');
});

describe('le navire en route sur le plateau des pions (#6523)', () => {
  poserLeDataset('vehicles', (livre) => [...livre, NAVIRE as never]);
  poserLeDataset('props', (livre) => [...livre, DECOR_DE_TEST as never]);

  const auCombat = () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    banc.getState().ensemencerLeTirage(7);
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    const auteur = rade();
    auteur.encounters = [{ id: 'enc', members: [{ entityId: { id: 'n' } }, { entityId: { id: 'm' } }] }];
    banc.getState().lancerLaScene(auteur);
    banc.getState().lancerLeCombat('enc', undefined, { noSurprise: true });
    const conteneur = document.createElement('div');
    const plateau = poserLePas(conteneur, pasDe(banc.getState()));
    return { banc, conteneur, plateau };
  };

  it('chaque élément du navire, et lui seul, dans un groupe sans transform', () => {
    const { conteneur } = auCombat();
    const avant = contenus(conteneur, 'n');
    expect(avant).toEqual(expect.arrayContaining(['coque n', 'decor caisse']));
    expect(avant.filter((c) => c === null || c.startsWith('bloc') || c.startsWith('levee')).length, 'les cases de ses ponts').toBeGreaterThan(0);
    expect(groupes(conteneur, 'n').filter((g) => g.hasAttribute('transform'))).toEqual([]);
    expect(conteneur.querySelector('[data-navire] [data-cle="bouee"]'), 'la bouée sur l’eau, hors du navire').toBeNull();
  });

  it('au pas où il avance : la même translation inverse sur chacun, l’ordre de profondeur inchangé', () => {
    const { banc, conteneur, plateau } = auCombat();
    const avant = contenus(conteneur, 'n');
    const centre = plateau.terrain.coques.find((c) => c.id === 'n')!.centre;
    expect(banc.getState().avancerLeNavire('n', 2)).toBe(2);
    const apres = poserLePas(conteneur, pasDe(banc.getState()));
    const [[ax, ay], [bx, by]] = [apres.pied(...centre, 1), apres.pied(...apres.terrain.coques.find((c) => c.id === 'n')!.centre, 1)];
    expect([ax - bx, ay - by]).not.toEqual([0, 0]);
    expect(contenus(conteneur, 'n')).toEqual(avant);
    expect(new Set(groupes(conteneur, 'n').map((g) => g.style.transform))).toEqual(new Set([`translate(${+(ax - bx).toFixed(2)}px, ${+(ay - by).toFixed(2)}px)`]));
    expect(groupes(conteneur, 'n').filter((g) => g.hasAttribute('transform'))).toEqual([]);
    expect(groupes(conteneur, 'm').map((g) => g.style.transform).filter(Boolean), 'l’autre navire ne bouge pas').toEqual([]);
  });

  it('au pas où il vire puis avance, chacun posé à son arrivée', () => {
    const { banc, conteneur, plateau } = auCombat();
    banc.getState().virerLeNavire('n', 2);
    expect(banc.getState().avancerLeNavire('n', 2)).toBe(2);
    const apres = poserLePas(conteneur, pasDe(banc.getState()));
    const centre = (p: typeof plateau) => p.terrain.coques.find((c) => c.id === 'n')!.centre;
    expect(centre(apres), 'il a changé de place').not.toEqual(centre(plateau));
    expect(groupes(conteneur, 'n').length).toBeGreaterThan(0);
    expect(groupes(conteneur, 'n').map((g) => g.style.transform).filter(Boolean)).toEqual([]);
  });
});
