/**
 * La suite du tour de l'IA après un geste (#5179, #5185) : le geste qui prend l'Action laisse le Mouvement, que la
 * re-décision dépense par la porte du joueur (`refusDuMouvement`, LDB 13 l.14) ; arrivée au contact après une Course, l'IA
 * porte l'attaque gratuite que l'offre du joueur garde ouverte (`frappeDArmeJouable`, LDB 15 l.41 ; LDB 21 l.33).
 * Fixtures : le duel de `heroFaceAUnEnnemi`, une manœuvre sur soi qui prend l'Action et un État psychologique qui
 * accorde une attaque d'Arme gratuite, déclarés au seam des datasets.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { deDeCombat, jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { testScene } from '../scenes/test-fixture';
import { chebyshev } from '../engine/grid';
import { refusDeCharge } from './refusDuTour';

const FORME = 'forme-de-test';
const MANOEUVRE = {
  id: 'manoeuvre-de-test', type: 'maneuvers', label: 'Manœuvre de test', kind: 'hurlement', activation: 'action', coutEnAvantage: 0,
  ciblage: 'soi',
  effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
    { op: 'transform', tag: FORME, ops: [
      { op: 'charMod', characteristic: 'capacite-de-combat', mod: 60 }, { op: 'charMod', characteristic: 'force', mod: 60 },
      { op: 'charMod', characteristic: 'endurance', mod: 60 }, { op: 'charMod', characteristic: 'initiative', mod: 60 },
      { op: 'charMod', characteristic: 'agilite', mod: 60 },
    ] },
  ] } } }],
  source: { book: 'LDB', page: 0 },
} as never;
const TRAIT = { id: 'trait-de-forme-de-test', type: 'traits', label: 'Forme de test', grantsManeuvers: [{ id: 'manoeuvre-de-test' }], source: { book: 'LDB', page: 0 } } as never;
const GRATUITE = {
  id: 'gratuite-de-test', type: 'psychology', label: 'Gratuite de test', source: { book: 'LDB', page: 0 },
  passive: [{ op: 'grantFreeAttack', weapon: 'held', when: 'available' }],
} as never;
poserLeDataset('maneuvers', (livre) => [...livre, MANOEUVRE]);
poserLeDataset('psychologies', (livre) => [...livre, GRATUITE]);
poserLeDataset('traits', (livre) => [...livre, TRAIT]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
const g = () => banc.getState();

describe('IA — la suite du tour sur son budget vivant (#5179, #5185)', () => {
  it('le geste qui prend l’Action laisse le Mouvement : l’IA s’approche ensuite par la porte du joueur', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.pos = { x: 4, y: 8 };
    E.pos = { x: 10, y: 8 };
    E.traits = [{ id: 'trait-de-forme-de-test' }];
    banc.setState({ battle: { ...g().battle! } });
    jouerLeTourDeLIA(banc, H.id, E.id);
    const e = reluDans(g, E);
    expect((e.activeEffects ?? []).some((x) => x.effectId === FORME), 'la manœuvre a pris l’Action').toBe(true);
    expect(chebyshev(e.pos!, H.pos), 'puis son Mouvement l’a rapproché du héros').toBeLessThan(6);
  });

  it('une attaque gratuite qui reste : il Court au contact et la porte', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.pos = { x: 4, y: 8 };
    E.pos = { x: 14, y: 8 };
    E.psychState = [{ type: 'gratuite-de-test' }] as never;
    banc.setState({ battle: { ...g().battle! } });
    deDeCombat(1);
    jouerLeTourDeLIA(banc, H.id, E.id);
    const e = reluDans(g, E);
    expect(chebyshev(e.pos!, H.pos), 'la Course l’a mené au contact').toBe(1);
    expect(g().battle!.acted, 'la Course a pris l’Action').toBe(true);
    expect(g().pendingDefense?.attackerId, 'sa frappe gratuite attend la défense du héros').toBe(E.id);
  });

  it('la Charge est la porte du joueur : refusée l’Action prise sans attaque gratuite, ouverte avec une attaque gratuite qui reste (LDB 15 l.35)', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.pos = { x: 4, y: 8 };
    E.pos = { x: 10, y: 8 };
    const b = { ...g().battle!, acted: true };
    expect(refusDeCharge(g().scene, b, E, g().catalogue), 'l’Action prise').not.toBeNull();
    E.psychState = [{ type: 'gratuite-de-test' }] as never;
    expect(refusDeCharge(g().scene, b, E, g().catalogue), 'l’attaque gratuite reste').toBeNull();
  });
});
