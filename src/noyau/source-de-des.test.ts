import { describe, expect, it } from 'vitest';
import { cleDeDe } from '../engine/faitsDOp';
import { hashSeed, makeRNG, roll } from '../engine/dice';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc } from './banc.testkit';
import { spawnEnemy } from './monde/spawn';
import { DeSansPorte, sourceAuxFaces, sourceDeLaGraine, sourceSansDe } from './rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const QUOI = fixtureText('ce que le dé décide');
const DEUX_D10 = { n: 2, sides: 10 };

describe('SourceDeDes — les trois frappes de la porte (#7589)', () => {
  it('la graine : un jet est un DiceSpec entier, son total naturel celui du flux semé sur sa clé', () => {
    const rng = makeRNG(hashSeed('flux'));
    const flux = sourceDeLaGraine('flux');
    expect([flux({ ...DEUX_D10, plus: 20 }, QUOI), flux({ n: 1, sides: 6 }, QUOI)]).toEqual([roll(2, 10, rng), roll(1, 6, rng)]);
    expect(flux.parmi(['a', 'b', 'c'], QUOI)).toBe(['a', 'b', 'c'][rng.int(0, 2)]);
    expect(flux.suite.int(1, 1000), 'la suite reprend après les jets').toBe(rng.int(1, 1000));
    expect(flux.parmi([], QUOI)).toBeUndefined();
  });

  it('une face posée se rend, et la suite du flux reste celle de la graine', () => {
    const graine = sourceDeLaGraine('flux');
    const [premier, second] = [graine(DEUX_D10, QUOI), graine(DEUX_D10, QUOI)];
    const posee = premier === 20 ? 2 : premier + 1;
    const { des } = sourceAuxFaces(new Map([[cleDeDe(0, 'flux'), posee]]));
    const flux = des('flux');
    expect([flux(DEUX_D10, QUOI), flux(DEUX_D10, QUOI)]).toEqual([posee, second]);
    expect(flux.suite.int(1, 1000)).toBe(graine.suite.int(1, 1000));
  });

  it('la liste des jets demandés : chacun une fois, dans l’ordre, sa face de la graine gardée sous une face posée, qui le dit tombé', () => {
    const { des, jets } = sourceAuxFaces(new Map([[cleDeDe(0, 'a'), 3]]));
    des('a')({ n: 1, sides: 6 }, QUOI);
    des('b')(DEUX_D10, QUOI);
    des('a')({ n: 1, sides: 6 }, QUOI);
    expect(jets()).toEqual([
      { flux: 'a', cle: cleDeDe(0, 'a'), tombe: true, spec: { n: 1, sides: 6 }, libelle: QUOI, graine: sourceDeLaGraine('a')({ n: 1, sides: 6 }, QUOI) },
      { flux: 'b', cle: cleDeDe(0, 'b'), tombe: false, spec: DEUX_D10, libelle: QUOI, graine: sourceDeLaGraine('b')(DEUX_D10, QUOI) },
    ]);
  });

  it('un dé d’un seul résultat ne se demande pas, et avance le flux', () => {
    const { des, jets } = sourceAuxFaces(new Map());
    const flux = des('flux');
    expect(flux.parmi(['seul'], QUOI)).toBe('seul');
    expect(jets()).toEqual([]);
    const rng = makeRNG(hashSeed('flux'));
    rng.int(1, 1);
    expect(flux.suite.int(1, 1000)).toBe(rng.int(1, 1000));
    expect(sourceSansDe('flux').parmi(['seul'], QUOI)).toBe('seul');
  });

  it('sans dé : le premier dé demandé lève, jet ou suite du flux', () => {
    expect(() => sourceSansDe('flux')(DEUX_D10, QUOI)).toThrow(DeSansPorte);
    expect(() => sourceSansDe('flux').suite.int(1, 2)).toThrow(DeSansPorte);
  });

  it('une fiche aux Caractéristiques aléatoires demande un 2d10 par Caractéristique, et lit la face posée', () => {
    const naitre = (des: typeof sourceDeLaGraine) => spawnEnemy({ ref: 'humain' }, 'individu', undefined, des, { randomChars: true }, cat);
    const graine = naitre(sourceDeLaGraine);
    const { des, jets } = sourceAuxFaces(new Map());
    expect(naitre(des)).toEqual(graine);
    const [premier] = jets().filter((j) => j.cle.endsWith('rand:individu'));
    expect(premier.spec).toEqual(DEUX_D10);
    const posee = premier.graine === 20 ? 19 : premier.graine + 1;
    const autre = naitre(sourceAuxFaces(new Map([[premier.cle, posee]])).des);
    expect(autre.characteristics).toEqual({ ...graine.characteristics, 'capacite-de-combat': graine.characteristics['capacite-de-combat'] + posee - premier.graine });
    expect(() => naitre(sourceSansDe)).toThrow(DeSansPorte);
  });
});
