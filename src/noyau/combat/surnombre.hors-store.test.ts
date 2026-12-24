/**
 * Qui compte au Surnombre subi (#6163) : les adversaires Engagés et debout, la monture libre, le lien de la seule
 * monture, chaque camp à part. LDB 14 l.110 ; LDB 14 l.181-182 ; CRB 115 l.246-256 ; CRB 036 l.246 ; arbitrage #4202.
 */
import { describe, it, expect } from 'vitest';
import { bouclierDuBinome, bouclierDuBinomeEnDefense, surnombreSubi } from './surnombre';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { engage } from '../../engine/engagement';
import { ligneDeRegle } from '../../engine/reglesChiffrees';
import { compteAuSurnombre } from '../../engine/size';
import { mountUp } from '../mount';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant, Weapon } from '../../engine/types';

const CAT_4E = catalogueAvec({}, { regles: {} });
const CAT_5E = catalogueAvec({}, { regles: {}, coeur: '5e' });
const CŒURS = [['4e', CAT_4E], ['5e', CAT_5E]] as const;

const etre = (id: string, kind: Combatant['kind'], over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, kind, size: 'moyenne', ...over });
const heros = (id: string, over: Partial<Combatant> = {}) => etre(id, 'heros', over);
const ennemi = (id: string, over: Partial<Combatant> = {}) => etre(id, 'ennemi', over);
const ko = { wounds: { current: 0, max: 10 }, dead: true } as Partial<Combatant>;
const deuxContreUn = (cat: Catalogue) => ({ attaquants: 2, defenseurs: 1, mod: ligneDeRegle('superiorite-numerique', 'deux-contre-un', undefined, cat) });

describe.each(CŒURS)('au cœur %s, le Surnombre subi compte les adversaires Engagés et debout', (_, cat) => {
  it('deux adversaires surpassent la cible une fois Engagés, pas avant', () => {
    const h = heros('H');
    const e1 = ennemi('E1');
    const e2 = ennemi('E2');
    expect(surnombreSubi([h, e1, e2], h, cat)).toBeNull();
    engage(h, e1);
    engage(h, e2);
    expect(surnombreSubi([h, e1, e2], h, cat)).toEqual(deuxContreUn(cat));
  });

  it('un ennemi hors d’action est écarté du Surnombre', () => {
    const h = heros('H');
    const e1 = ennemi('E1');
    const e2 = ennemi('E2', ko);
    engage(h, e1);
    engage(h, e2);
    expect(surnombreSubi([h, e1, e2], h, cat)).toBeNull();
  });

  it('une monture Engagée compte lorsqu’elle est libre, avec son cavalier une fois montée (arbitrage #4202)', () => {
    const h = heros('H');
    const cavalier = ennemi('E1', { mountId: 'M' });
    const monture = ennemi('M', { riderId: 'E1' });
    engage(h, cavalier);
    engage(h, monture);
    expect(surnombreSubi([h, cavalier, monture], h, cat)).toBeNull();
    delete cavalier.mountId;
    delete monture.riderId;
    expect(surnombreSubi([h, cavalier, monture], h, cat)).toEqual(deuxContreUn(cat));
  });

  it('les camps Engagés se comptent séparément (LDB 14 l.110)', () => {
    const h = heros('H');
    const e = ennemi('E');
    const neutre = etre('N', 'pnj');
    engage(h, e);
    engage(h, neutre);
    expect(surnombreSubi([h, e, neutre], h, cat)).toBeNull();
  });
});

describe('le cavalier subit le Surnombre par le lien de sa seule monture, omis une fois la monture hors d’action', () => {
  function cavalierAssailli(tailleDeLaMonture: Combatant['size']) {
    const cavalier = heros('C');
    const monture = heros('M', { bodyShape: 'quadrupede', size: tailleDeLaMonture });
    const e1 = ennemi('E1');
    const e2 = ennemi('E2');
    mountUp(null, cavalier, monture, []);
    engage(monture, e1);
    engage(monture, e2);
    return { cavalier, monture, combattants: [cavalier, monture, e1, e2] };
  }

  it.each(CŒURS)('au cœur %s, une monture Moyenne : deux adversaires surpassent l’unité', (_, cat) => {
    const { cavalier, monture, combattants } = cavalierAssailli('moyenne');
    expect(surnombreSubi(combattants, cavalier, cat)).toEqual(deuxContreUn(cat));
    monture.dead = true;
    expect(surnombreSubi(combattants, cavalier, cat)).toBeNull();
  });

  it('au cœur 4e, une monture Grande compte pour une (LDB 14 l.110)', () => {
    const { cavalier, combattants } = cavalierAssailli('grande');
    expect(surnombreSubi(combattants, cavalier, CAT_4E)).toEqual(deuxContreUn(CAT_4E));
  });

  it('au cœur 5e, une monture Grande compte à sa Taille : deux humains ne surpassent plus l’unité (CRB 115 l.246-252 ; CRB 036 l.246)', () => {
    const { cavalier, combattants } = cavalierAssailli('grande');
    expect(compteAuSurnombre('grande', CAT_5E)).toBeGreaterThan(1);
    expect(surnombreSubi(combattants, cavalier, CAT_5E)).toBeNull();
  });
});

describe('le bouclier du binôme couvre en défense, sauf quand son porteur vient d’en frapper (ZI 13 l.193 ; CRB 087 l.40)', () => {
  const BOUCLIER: Weapon = { label: 'Bouclier', type: 'melee', shield: true, damage: { plusBF: true, flat: 1 }, qualities: [], trappingId: 'bouclier-du-binome', uid: 'b' };
  const ARME: Weapon = { label: 'Arquebuse', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], bouclierDEquipe: { id: 'bouclier-du-binome' }, uid: 'a' };
  const binome = (porteur: Partial<Combatant> = {}) => {
    const tireur = heros('T', { pos: { x: 5, y: 5 }, weapons: [ARME] });
    const partenaire = heros('P', { pos: { x: 6, y: 5 }, weapons: [BOUCLIER], ...porteur });
    return { tireur, roster: [tireur, partenaire] };
  };

  it('au cœur 5e : le tireur est couvert ; après la frappe au bouclier du partenaire, plus en défense, le lien reste', () => {
    const cat = CAT_5E;
    const avant = binome();
    const apres = binome({ bouclierAFrappe: 'b' });
    expect({
      couvert: bouclierDuBinomeEnDefense(null, avant.roster, avant.tireur, cat)?.uid,
      apresFrappe: bouclierDuBinomeEnDefense(null, apres.roster, apres.tireur, cat)?.uid,
      lien: bouclierDuBinome(null, apres.roster, apres.tireur, cat)?.uid,
    }).toEqual({ couvert: 'b', apresFrappe: undefined, lien: 'b' });
  });
});
