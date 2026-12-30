import { elanFixe } from '../engine/elan.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  partyMoneyTotal,
  creditBourse,
  debitBourse,
  payWithAllocation,
  payFromGroup,
  distributeCredit,
  soloPayer,
  perHead,
  canDebitBourse,
  condCtx,
  drainGroup,
  faitsDuMouvement,
} from './bourseFlow';
import { SOURCE_DE_TEST } from './bourse.testkit';
import { entreeDeFait } from '../engine/faits';
import { campOf } from '../engine/relations';
import { bourseInstanceOf, ensureBourse, bourseOf } from '../engine/bourse';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { Combatant } from '../engine/types';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import { subtract, type Money } from '../engine/money';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { etatInitialDuJeu } from './etatInitial';

const { compagnies, compagnieDuGroupe, detenus } = etatInitialDuJeu();

// LDB 64 l.11
const CAT = catalogueDeTest({
  'trappings.json': [{
    id: 'bourse', type: 'trappings', label: 'Bourse de la partie', accord: 'feminin', categorie: 'trapping', subType: null,
    availability: null, price: null, qualities: [], source: { book: 'livre-de-base', page: 301 },
  }],
});

function makeHarness(party: Combatant[]): { get: Get; set: Set } {
  let state = { catalogue: CAT, party, possessions: [], compagnies, compagnieDuGroupe, detenus, flags: {}, gameTime: 0, ecrireAuJournal: () => {}, forgerUnId: idsDeTest } as unknown as JeuDuNoyau;
  const get: Get = () => state;
  const set: Set = (p) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; };
  return { get, set };
}

function makeHero(id: string): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp: 'groupe',
    characteristics: { force: 30, endurance: 30 } as Combatant['characteristics'],
    items: [], talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
  }) as unknown as Combatant;
}

const M = (gold: number, silver: number, brass: number): Money => ({ gold, silver, brass });

/** Le fait d'argent de `valeur` sous de cuivre à la bourse de `heros`. */
const argentDe = (heros: Combatant, valeur: number) => entreeDeFait(heros, { genre: 'argent', cible: heros.id, camp: campOf(heros), valeur }, SOURCE_DE_TEST);

describe('bourseFlow — bourse PERSONNELLE par héros (#531 SOCLE POSSESSIONS §8)', () => {
  it('un héros neuf n’a pas de Bourse ; bourseOf renvoie 0', () => {
    const hero = makeHero('h1');
    expect(bourseInstanceOf(hero)).toBeUndefined();
    expect(bourseOf(hero)).toEqual(M(0, 0, 0));
  });

  it('ensureBourse crée l’instance (trappingId "bourse", money à 0) — no-op si déjà présente', () => {
    const hero = makeHero('h1');
    const withBourse = ensureBourse(hero, idsDeTest, CAT);
    expect(withBourse).not.toBe(hero); // clone
    const it = bourseInstanceOf(withBourse);
    expect(it?.trappingId).toBe('bourse');
    expect(it?.money).toEqual(M(0, 0, 0));
    const again = ensureBourse(withBourse, idsDeTest, CAT);
    expect(again).toBe(withBourse); // déjà présente : no-op
  });

  it('creditBourse crédite la Bourse d’UN héros (crée l’instance au passage)', () => {
    const hero = makeHero('h1');
    const { get, set } = makeHarness([hero]);
    expect(creditBourse(get, set, 'h1', M(0, 5, 0), SOURCE_DE_TEST)).toEqual([argentDe(get().party[0], 60)]);
    expect(bourseInstanceOf(get().party[0])?.label).toBe('Bourse de la partie');
    expect(bourseOf(get().party[0])).toEqual(M(0, 5, 0));
  });

  it('debitBourse débite si solvable, refuse (sans mutation) si insolvable', () => {
    const hero = ensureBourse(makeHero('h1'), idsDeTest, CAT);
    bourseInstanceOf(hero)!.money = M(0, 5, 0);
    const { get, set } = makeHarness([hero]);
    expect(debitBourse(get, set, 'h1', M(0, 3, 0), { motif: 'achat', source: SOURCE_DE_TEST })).toEqual([argentDe(get().party[0], -36)]);
    expect(bourseOf(get().party[0])).toEqual(M(0, 2, 0));
    expect(debitBourse(get, set, 'h1', M(0, 10, 0), { motif: 'achat', source: SOURCE_DE_TEST })).toBeNull();
    expect(bourseOf(get().party[0])).toEqual(M(0, 2, 0)); // inchangé
  });

  it('partyMoneyTotal = somme des bourses du groupe', () => {
    const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(1, 0, 0);
    const b = ensureBourse(makeHero('b'), idsDeTest, CAT); bourseInstanceOf(b)!.money = M(0, 5, 0);
    const c = makeHero('c'); // pas de bourse : compte pour 0
    const { get } = makeHarness([a, b, c]);
    expect(partyMoneyTotal(get)).toEqual(M(1, 5, 0));
  });

  describe('payWithAllocation — cotisation ATOMIQUE (tout ou rien)', () => {
    it('cotisation {A:5,B:10} : A ET B débités quand les deux sont solvables', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 10, 0);
      const b = ensureBourse(makeHero('b'), idsDeTest, CAT); bourseInstanceOf(b)!.money = M(0, 20, 0);
      const { get, set } = makeHarness([a, b]);
      const faits = payWithAllocation(get, set, {
        debits: { a: M(0, 5, 0), b: M(0, 10, 0) },
        motif: 'achat',
        source: SOURCE_DE_TEST,
        beneficiaires: { a: M(0, 15, 0) },
      });
      expect(faits).toEqual([argentDe(get().party[0], -60), argentDe(get().party[1], -120)]);
      expect(bourseOf(get().party[0])).toEqual(M(0, 5, 0));
      expect(bourseOf(get().party[1])).toEqual(M(0, 10, 0));
    });

    it('B insolvable : AUCUNE bourse débitée, renvoie false', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 10, 0);
      const b = ensureBourse(makeHero('b'), idsDeTest, CAT); bourseInstanceOf(b)!.money = M(0, 2, 0);
      const { get, set } = makeHarness([a, b]);
      const faits = payWithAllocation(get, set, { debits: { a: M(0, 5, 0), b: M(0, 10, 0) }, motif: 'achat', source: SOURCE_DE_TEST });
      expect(faits).toBeNull();
      expect(bourseOf(get().party[0])).toEqual(M(0, 10, 0)); // A INTACT malgré sa solvabilité
      expect(bourseOf(get().party[1])).toEqual(M(0, 2, 0));
    });

    it('consent refusé pour un siège (seam coop) : AUCUNE bourse débitée même solvable', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 10, 0);
      const b = ensureBourse(makeHero('b'), idsDeTest, CAT); bourseInstanceOf(b)!.money = M(0, 10, 0);
      const { get, set } = makeHarness([a, b]);
      const faits = payWithAllocation(get, set, {
        debits: { a: M(0, 5, 0), b: M(0, 5, 0) },
        motif: 'achat',
        source: SOURCE_DE_TEST,
        consent: (id) => id !== 'b',
      });
      expect(faits).toBeNull();
      expect(bourseOf(get().party[0])).toEqual(M(0, 10, 0)); // a INTACT malgré sa solvabilité
      expect(bourseOf(get().party[1])).toEqual(M(0, 10, 0)); // b INTACT
    });

    it('sans `consent` : défaut `canDebitBourse` (toujours accordé en solo) laisse passer', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 10, 0);
      const b = ensureBourse(makeHero('b'), idsDeTest, CAT); bourseInstanceOf(b)!.money = M(0, 10, 0);
      const { get, set } = makeHarness([a, b]);
      expect(canDebitBourse('b')).toBe(true);
      const faits = payWithAllocation(get, set, { debits: { a: M(0, 5, 0), b: M(0, 5, 0) }, motif: 'achat', source: SOURCE_DE_TEST });
      expect(faits).toEqual([argentDe(get().party[0], -60), argentDe(get().party[1], -60)]);
      expect(bourseOf(get().party[0])).toEqual(M(0, 5, 0));
      expect(bourseOf(get().party[1])).toEqual(M(0, 5, 0));
    });
  });

  describe('payFromGroup — DÉPENSE DE GROUPE gloutonne (succès ssi le TOTAL suffit)', () => {
    it('total suffisant réparti sur 3 bourses (dont une à 0) → son allocation, somme débitée = cost', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 5, 0); // 60 sc
      const b = makeHero('b');                                                        // 0 sc (pas de bourse)
      const c = ensureBourse(makeHero('c'), idsDeTest, CAT); bourseInstanceOf(c)!.money = M(0, 3, 0); // 36 sc
      const { get, set } = makeHarness([a, b, c]);
      const before = partyMoneyTotal(get); // 96 sc = M(0,8,0)
      const cost = M(0, 6, 0);              // 72 sc
      const paye = payFromGroup(get, set, cost, { motif: 'passage', source: SOURCE_DE_TEST });
      expect(paye, 'l’allocation débitée, payeur par payeur').toEqual({
        sommes: { a: M(0, 5, 0), c: M(0, 1, 0) },
        faits: [argentDe(get().party[0], -60), argentDe(get().party[2], -12)],
      });
      // Glouton dans l'ordre : a vidé (60), b sauté (0), c ponctionné du reste (12 = 1 pistole).
      expect(bourseOf(get().party[0])).toEqual(M(0, 0, 0)); // a
      expect(bourseOf(get().party[1])).toEqual(M(0, 0, 0)); // b (jamais de bourse créée)
      expect(bourseInstanceOf(get().party[1])).toBeUndefined();
      expect(bourseOf(get().party[2])).toEqual(M(0, 2, 0)); // c : 36 − 12 = 24 sc
      // Somme débitée = cost : total avant − total après.
      const after = partyMoneyTotal(get);
      expect(subtract(before, after)).toEqual(cost);
    });

    it('total insuffisant → null, AUCUNE bourse débitée', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 2, 0); // 24 sc
      const b = makeHero('b');                                                        // 0 sc
      const c = ensureBourse(makeHero('c'), idsDeTest, CAT); bourseInstanceOf(c)!.money = M(0, 1, 0); // 12 sc
      const { get, set } = makeHarness([a, b, c]);                                    // total 36 sc
      const paye = payFromGroup(get, set, M(0, 5, 0), { motif: 'cargaison', source: SOURCE_DE_TEST });    // 60 sc > 36
      expect(paye).toBeNull();
      expect(bourseOf(get().party[0])).toEqual(M(0, 2, 0)); // intact
      expect(bourseOf(get().party[1])).toEqual(M(0, 0, 0));
      expect(bourseOf(get().party[2])).toEqual(M(0, 1, 0)); // intact
    });
  });

  describe('distributeCredit — répartition PAR TÊTE par défaut, reste au doyen', () => {
    it('3 héros, 10 sous : chacun 3, le doyen (1er) prend le reste (1)', () => {
      const heroes = [makeHero('a'), makeHero('b'), makeHero('c')];
      const { get, set } = makeHarness(heroes);
      expect(distributeCredit(get, set, M(0, 0, 10), SOURCE_DE_TEST)).toEqual([4, 3, 3].map((sous, i) => argentDe(get().party[i], sous)));
      expect(bourseOf(get().party[0])).toEqual(M(0, 0, 4)); // doyen : 3 + reste 1
      expect(bourseOf(get().party[1])).toEqual(M(0, 0, 3));
      expect(bourseOf(get().party[2])).toEqual(M(0, 0, 3));
    });

    it('allocation explicite : répartit exactement comme fourni', () => {
      const heroes = [makeHero('a'), makeHero('b')];
      const { get, set } = makeHarness(heroes);
      distributeCredit(get, set, M(0, 0, 0), SOURCE_DE_TEST, soloPayer('b', M(1, 0, 0)));
      expect(bourseOf(get().party[0])).toEqual(M(0, 0, 0));
      expect(bourseOf(get().party[1])).toEqual(M(1, 0, 0));
    });
  });

  it('perHead : division entière en sous de cuivre, reste au doyen ; groupe vide → allocation vide', () => {
    const heroes = [makeHero('a'), makeHero('b'), makeHero('c')];
    const alloc = perHead(heroes, M(0, 0, 10));
    expect(alloc.a).toEqual(M(0, 0, 4)); // 10/3 = 3 reste 1 → doyen 3+1=4
    expect(alloc.b).toEqual(M(0, 0, 3));
    expect(alloc.c).toEqual(M(0, 0, 3));
    expect(perHead([], M(0, 0, 10))).toEqual({});
  });

  it('soloPayer : allocation à un seul héros', () => {
    expect(soloPayer('h1', M(0, 2, 0))).toEqual({ h1: M(0, 2, 0) });
  });

  describe('condCtx — Condition {kind:"money"} routée sur la bourse du groupe (régression flowCore.ts:328)', () => {
    it('une bourse du groupe couvrant le seuil → TRUE', () => {
      const hero = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(hero)!.money = M(1, 0, 0);
      const { get } = makeHarness([hero]);
      expect(evalCondition({ kind: 'money', atLeast: { gold: 1 } }, condCtx(get))).toBe(true);
    });

    it('bourses du groupe sous le seuil → FALSE', () => {
      const hero = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(hero)!.money = M(0, 5, 0);
      const { get } = makeHarness([hero]);
      expect(evalCondition({ kind: 'money', atLeast: { gold: 1 } }, condCtx(get))).toBe(false);
    });
  });

  describe('drainGroup — PERTE SCRIPTÉE gloutonne PLAFONNÉE (op `money` à `groupe` négative, ne s’esquive jamais)', () => {
    it('perte > total du groupe : TOUTES les bourses tombent à 0 (jamais négatif)', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 2, 0); // 24 sc
      const b = ensureBourse(makeHero('b'), idsDeTest, CAT); bourseInstanceOf(b)!.money = M(0, 1, 0); // 12 sc
      const { get, set } = makeHarness([a, b]); // total 36 sc
      expect(drainGroup(get, set, M(0, 5, 0), SOURCE_DE_TEST)).toEqual([argentDe(get().party[0], -24), argentDe(get().party[1], -12)]); // 60 sc > 36
      expect(bourseOf(get().party[0])).toEqual(M(0, 0, 0));
      expect(bourseOf(get().party[1])).toEqual(M(0, 0, 0));
    });

    it('perte couverte par le total : débite gloutonnement dans l’ordre, reste intact au-delà', () => {
      const a = ensureBourse(makeHero('a'), idsDeTest, CAT); bourseInstanceOf(a)!.money = M(0, 5, 0); // 60 sc
      const b = ensureBourse(makeHero('b'), idsDeTest, CAT); bourseInstanceOf(b)!.money = M(0, 3, 0); // 36 sc
      const { get, set } = makeHarness([a, b]);
      expect(drainGroup(get, set, M(0, 6, 0), SOURCE_DE_TEST)).toEqual([argentDe(get().party[0], -60), argentDe(get().party[1], -12)]); // 72 sc : a vidé (60), b ponctionné de 12 (1 pistole)
      expect(bourseOf(get().party[0])).toEqual(M(0, 0, 0));
      expect(bourseOf(get().party[1])).toEqual(M(0, 2, 0)); // 36 − 12 = 24 sc
    });
  });
});

describe('faitsDuMouvement — le fait d’argent de chaque part d’une allocation', () => {
  it('un débit d’une couronne d’or sur A : EXACTEMENT un fait argent de −240 sous, à la source donnée', () => {
    const A = makeHero('A');
    const { get } = makeHarness([A]);
    const source = { libelle: fixtureText('Péage') };
    expect(faitsDuMouvement(get(), { A: M(1, 0, 0) }, -1, source)).toEqual([
      entreeDeFait(A, { genre: 'argent', cible: 'A', camp: campOf(A), valeur: -240 }, source),
    ]);
  });
});
