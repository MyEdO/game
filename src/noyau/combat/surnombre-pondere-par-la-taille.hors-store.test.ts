/**
 * Le Surnombre pondéré par la Taille (#6163) : chaque camp compte ses unités par leur Taille au cœur `5e`, une au `4e`.
 * CRB 115 l.246-256 ; CRB 115 l.308 ; CRB 021 l.137 ; CRB 036 l.191, l.246 ; LDB 14 l.108 ; LDB 10 l.761 ; arbitrage #4202.
 */
import { describe, it, expect } from 'vitest';
import { surnombreDeLAttaque, surnombreSubi } from './surnombre';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { setEngaged } from '../../engine/engagement';
import { ligneDeRegle } from '../../engine/reglesChiffrees';
import { compteAuSurnombre, type SizeCategory } from '../../engine/size';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

/** Un Talent du témoin aux camps et au Maxi de la Maîtrise du combat : en défense au 4e, des deux côtés au 5e. */
const ID_MAITRISE = 'maitrise-du-temoin-de-surnombre';
const source = { book: 'livre-de-base', page: 141 };
const LIVRE: Omit<LivreDeTest, 'regles'> = {
  'talents.json': [{
    id: ID_MAITRISE, type: 'talents', label: 'Maîtrise du témoin', max: { bonusOf: 'agilite' }, test: null, source,
    combat: { outnumberCount: ['defense'] },
    variants: [{ when: { coeur: '5e' }, source, max: 1, combat: { outnumberCount: ['attaque', 'defense'] } }],
  }],
};
const CAT_5E = catalogueAvec(LIVRE, { regles: {}, coeur: '5e' });
const CAT_4E = catalogueAvec(LIVRE, { regles: {} });
const maitrise = (times: number) => [{ talentId: ID_MAITRISE, times }];
const MAITRISE = maitrise(1);

let numero = 0;
const etre = (camp: Combatant['camp'], size: SizeCategory, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id: `${camp}-${size}-${numero++}`, camp, size, ...over });
const heros = (size: SizeCategory = 'moyenne', over: Partial<Combatant> = {}) => etre('groupe', size, over);
const ennemis = (n: number, size: SizeCategory = 'moyenne', over: Partial<Combatant> = {}) =>
  Array.from({ length: n }, () => etre('ennemis', size, over));

/** `cible` Engagée avec chacun de ses `adversaires`. */
function melee(cible: Combatant, adversaires: readonly Combatant[]): Combatant[] {
  for (const a of adversaires) setEngaged(cible, a);
  return [cible, ...adversaires];
}
const ligne = (cat: Catalogue, id: 'deux-contre-un' | 'trois-contre-un') => ligneDeRegle('superiorite-numerique', id, undefined, cat);

describe('au cœur 5e, chaque camp compte ses unités par leur Taille (CRB 115 l.246-256)', () => {
  it('un Ogre n’est pas surpassé par deux humains, il l’est par quatre (CRB 115 l.254)', () => {
    const ogre = heros('grande');
    expect(surnombreSubi(melee(ogre, ennemis(2)), ogre, CAT_5E)).toBeNull();
    const autreOgre = heros('grande');
    expect(surnombreSubi(melee(autreOgre, ennemis(4)), autreOgre, CAT_5E)).toEqual({
      attaquants: 4 * compteAuSurnombre('moyenne', CAT_5E), defenseurs: compteAuSurnombre('grande', CAT_5E), mod: ligne(CAT_5E, 'deux-contre-un'),
    });
  });

  it('quatre Grandes surpassent une Monstrueuse à 2 contre 1 (CRB 115 l.254)', () => {
    const monstre = heros('monstrueuse');
    expect(surnombreSubi(melee(monstre, ennemis(4, 'grande')), monstre, CAT_5E)).toEqual({
      attaquants: 4 * compteAuSurnombre('grande', CAT_5E), defenseurs: compteAuSurnombre('monstrueuse', CAT_5E), mod: ligne(CAT_5E, 'deux-contre-un'),
    });
  });

  it('deux Ogres surpassent un Ogre, chacun compté à sa Taille', () => {
    const ogre = heros('grande');
    expect(surnombreSubi(melee(ogre, ennemis(2, 'grande')), ogre, CAT_5E)).toEqual({
      attaquants: 2 * compteAuSurnombre('grande', CAT_5E), defenseurs: compteAuSurnombre('grande', CAT_5E), mod: ligne(CAT_5E, 'deux-contre-un'),
    });
  });

  it('deux Ogres surpassent un humain à 2 contre 1, pas 4 contre 1 (CRB 115 l.256)', () => {
    const humain = heros();
    expect(surnombreSubi(melee(humain, ennemis(2, 'grande')), humain, CAT_5E)?.attaquants).toBe(2);
  });

  it('un cavalier sur un cheval Grand compte par sa monture (CRB 036 l.246 ; arbitrage #4202)', () => {
    const cavalier = heros();
    const cheval = heros('grande', { riderId: cavalier.id });
    const monte = compteAuSurnombre('grande', CAT_5E);
    expect(surnombreSubi([cheval, ...melee(cavalier, ennemis(2 * monte - 1))], cavalier, CAT_5E)).toBeNull();
    const autreCavalier = heros();
    const autreCheval = heros('grande', { riderId: autreCavalier.id });
    expect(surnombreSubi([autreCheval, ...melee(autreCavalier, ennemis(2 * monte))], autreCavalier, CAT_5E)?.defenseurs).toBe(monte);
  });

  it('une Nuée compte pour une, en défense comme à l’attaque (CRB 115 l.308)', () => {
    const nuee = heros('grande', { swarm: true });
    expect(surnombreSubi(melee(nuee, ennemis(2)), nuee, CAT_5E)?.defenseurs, 'en défense').toBe(1);
    const ogre = heros('grande');
    expect(surnombreSubi(melee(ogre, ennemis(2, 'grande', { swarm: true })), ogre, CAT_5E), 'à l’attaque').toBeNull();
  });

  it('la Maîtrise du combat compte aussi à l’attaque (CRB 021 l.137)', () => {
    const maitre = heros('moyenne', { talents: MAITRISE });
    const cible = ennemis(1)[0];
    setEngaged(maitre, cible);
    expect(surnombreDeLAttaque(null, [maitre, cible], maitre, cible, CAT_5E)).toEqual(ligne(CAT_5E, 'deux-contre-un'));
    expect(surnombreDeLAttaque(null, [maitre, cible], maitre, cible, CAT_4E), 'au 4e, seulement dépassé (LDB 10 l.761)').toBeNull();
  });

  it('un Ogre maître du combat compte pour sa Taille plus un en défense', () => {
    const ogreMaitre = compteAuSurnombre('grande', CAT_5E) + 1;
    const ogre = heros('grande', { talents: MAITRISE });
    expect(surnombreSubi(melee(ogre, ennemis(2 * ogreMaitre - 1)), ogre, CAT_5E)).toBeNull();
    const autre = heros('grande', { talents: MAITRISE });
    expect(surnombreSubi(melee(autre, ennemis(2 * ogreMaitre)), autre, CAT_5E)?.defenseurs).toBe(ogreMaitre);
  });

  it('la Maîtrise du combat prise quatre fois compte pour deux, au Maxi 1 (CRB 021 l.5, l.137)', () => {
    const maitre = heros('moyenne', { talents: maitrise(4) });
    expect(surnombreSubi(melee(maitre, ennemis(3)), maitre, CAT_5E)).toBeNull();
    const autre = heros('moyenne', { talents: maitrise(4) });
    expect(surnombreSubi(melee(autre, ennemis(4)), autre, CAT_5E)?.defenseurs).toBe(compteAuSurnombre('moyenne', CAT_5E) + 1);
  });
});

describe('au cœur 4e, toute Taille compte pour une (LDB 14 l.108)', () => {
  it('deux humains surpassent un Ogre, quatre Grandes une Monstrueuse à 4 contre 1', () => {
    const ogre = heros('grande');
    expect(surnombreSubi(melee(ogre, ennemis(2)), ogre, CAT_4E)).toEqual({ attaquants: 2, defenseurs: 1, mod: ligne(CAT_4E, 'deux-contre-un') });
    const monstre = heros('monstrueuse');
    expect(surnombreSubi(melee(monstre, ennemis(4, 'grande')), monstre, CAT_4E)).toEqual({ attaquants: 4, defenseurs: 1, mod: ligne(CAT_4E, 'trois-contre-un') });
  });

  it('la Maîtrise du combat prise trois fois compte trois personnes de plus (LDB 10 l.761)', () => {
    const maitre = heros('moyenne', { talents: maitrise(3) });
    expect(surnombreSubi(melee(maitre, ennemis(7)), maitre, CAT_4E)).toBeNull();
    const autre = heros('moyenne', { talents: maitrise(3) });
    expect(surnombreSubi(melee(autre, ennemis(8)), autre, CAT_4E)?.defenseurs).toBe(4);
  });

  it('un cavalier compte pour un, deux adversaires le surpassent (arbitrage #4202)', () => {
    const cavalier = heros();
    const cheval = heros('grande', { riderId: cavalier.id });
    expect(surnombreSubi([cheval, ...melee(cavalier, ennemis(2))], cavalier, CAT_4E)?.defenseurs).toBe(1);
  });
});
