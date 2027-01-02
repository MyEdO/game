/** Égorgeuse, Maille silencieuse, Massue brise-tibias. ADE II 21 l.137-147 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { bypassedAP } from '../engine/armourBypass';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cransPassifs } from '../engine/porteeDUnTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { wornArmourPoints } from '../engine/items/armure';
import { qualityArmourBypasses, severiteDesCritiquesDe } from '../engine/qualities/dispatch';
import type { ItemInstance, QualityInstance } from '../engine/types';
import { penalitesEnVigueur } from '../engine/wearPenalty';

const cat = catalogueDuProcessus();
const objet = (id: string, ...qualites: QualityInstance[]): ItemInstance => {
  const it = itemFromTrappingById(id, idsDeTest)!;
  return { ...it, equipped: true, qualities: [...it.qualities, ...qualites] };
};
/** Les pénalités de Discrétion et de Perception des armures portées. */
const penalites = (...ids: string[]) => penalitesEnVigueur({ items: ids.map((id) => objet(id)) }, cat).map((p) => [p.competence.id, p.value]);

describe('Égorgeuse (ADE II 21 l.139)', () => {
  const perdus = (...pieces: ItemInstance[]) => {
    const c = combattantDeTest({ items: pieces });
    const pa = wornArmourPoints(pieces, undefined, cat).corps;
    return [pa, bypassedAP(c, 'corps', qualityArmourBypasses(objet('egorgeuse'), cat)[0], pa, cat)];
  };
  it('ignore les PA d’une pièce à Points faibles, d’aucune autre', () => {
    expect(objet('plastron').qualities).toContainEqual({ id: 'points-faibles' });
    expect(perdus(objet('plastron'))).toEqual([2, 2]);
    expect(perdus(objet('cotte-de-mailles'))).toEqual([2, 0]);
  });
  it('la maille sous le plastron garde ses PA', () => {
    const [pa, ignores] = perdus(objet('cotte-de-mailles'), objet('plastron'));
    expect(pa - ignores).toBe(2);
  });
  it('sinon, une Rapière', () => {
    const { damage, reach, subType, enc, qualities } = objet('rapiere');
    expect(objet('egorgeuse')).toMatchObject({ damage, reach, subType, enc, qualities });
  });
});

describe('Maille silencieuse (ADE II 21 l.143)', () => {
  const SILENCIEUSE = ['chausses-de-maille-silencieuse', 'cotte-de-maille-silencieuse', 'coiffe-de-maille-silencieuse'];
  it('lève la pénalité de Discrétion de la maille, pas celle de Perception de la coiffe', () => {
    expect(penalites('chausses-de-mailles', 'cotte-de-mailles', 'coiffe-de-mailles')).toEqual(expect.arrayContaining([['discretion', -10], ['perception', -10]]));
    expect(penalites(...SILENCIEUSE)).toEqual([['perception', -10]]);
  });
  it('une autre pièce de maille portée avec elle garde la sienne', () => {
    expect(penalites('cotte-de-maille-silencieuse', 'chausses-de-mailles')).toEqual([['discretion', -10]]);
  });
  it('la coiffe seule fait chuchoter : Langue et Prière d’un cran plus dures', () => {
    const crans = (id: string, skill: string) => cransPassifs(combattantDeTest({ items: [objet(id)] }), { skill: { id: skill } }, 'intermediaire', cat).length;
    expect(['langue', 'priere', 'charme'].map((s) => crans('coiffe-de-maille-silencieuse', s))).toEqual([1, 1, 0]);
    expect(crans('cotte-de-maille-silencieuse', 'langue')).toBe(0);
  });
});

it('Massue brise-tibias : +20 au Tableau des Critiques sur les jambes seules (ADE II 21 l.147)', () => {
  const massue = objet('massue-brise-tibias');
  expect((['jambeG', 'jambeD', 'corps', 'brasD', 'tete'] as const).map((lieu) => severiteDesCritiquesDe(massue, lieu, cat))).toEqual([20, 20, 0, 0, 0]);
  const { damage, reach, subType, enc } = objet('arme-simple');
  expect(massue).toMatchObject({ damage, reach, subType, enc });
});
