/** Les formules des opérations et leur catalogue. */
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { applyOps } from './ops';
import { isValidFormula, formulaExpectation, type Formula } from './ops/formules';
import { opSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { combattantDeTest, FICHE_DE_TEST } from './combattantDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { faitsDe } from './faits';
import { valeurAuxDes, resolveFormula } from './formule';
import { cat, hero } from './ops.testkit';

describe('immunité psychologique sous le catalogue de l’opération', () => {
  it('partage le verdict entre l’aperçu et l’application sous deux catalogues opposés', () => {
    const immunite = 'veille-immunisante-du-temoin';
    const choc = 'choc-du-temoin';
    const source = { book: 'livre-de-base' as const, page: 21 };
    const catalogue = (psychImmune: boolean) => catalogueDeTest({
      'psychology.json': [
        { id: immunite, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Veille immunisante du témoin', source, psychImmune },
        { id: choc, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Choc du témoin', targets: ['individu'], source },
      ],
    });
    const avec = catalogue(true);
    const sans = catalogue(false);
    expect(entreeDe('psychologies', immunite, cat)).toBeUndefined();
    expect(entreeDe('psychologies', choc, cat)).toBeUndefined();

    const op: Extract<GameOp, { op: 'beginPsych' }> = {
      op: 'beginPsych',
      psychType: { id: idDeFixtureSousCatalogue('psychology', choc, undefined, avec) },
      target: { personnage: 'interlocuteur-du-temoin' },
    };
    const jouer = (cat: Catalogue) => {
      const cible = hero({ psychState: [{ type: immunite }] });
      const contexte = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Épreuve' };
      const refus = opSansObjet(cible, op, contexte);
      const journal = faitsDe(applyOps(cible, [op], contexte));
      return { refus, journal, etats: cible.psychState?.map(({ type }) => type) };
    };
    const a = jouer(avec);
    expect(a.refus).toEqual({ op: 'beginPsych', psych: op.psychType.id, immunisePar: immunite });
    expect(a.journal).toEqual([]);
    expect(a.etats).toEqual([immunite]);

    const b = jouer(sans);
    expect(b.refus).toBeNull();
    expect(b.journal).toMatchObject([{ genre: 'psychologie', id: choc, valeur: 1 }]);
    expect(b.etats).toEqual([immunite, choc]);
    expect(jouer(avec)).toEqual(a);
  });
});

describe('corruptionExposure ramenée à rien par l’abri : le fait de Corruption écarté par une protection (LDB 19 l.29 ; VDM 33 l.39)', () => {
  const ABRI = [{ label: 'Abri', bonus: 0, duration: { scale: 'permanent' }, corruptionEase: 5 }] as Combatant['activeEffects'];
  const exposer = (c: Combatant) => applyOps(c, [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });

  it('qui reçoit la Corruption : exactement le fait écarté, aucune ligne, la Corruption inchangée', () => {
    const c = hero({ activeEffects: ABRI, corruption: 2 });
    expect(exposer(c)).toEqual([{ sorte: 'fait', nom: 'Cobaye', fait: { genre: 'corruption', cible: 'h', camp: 'groupe', valeur: 0, contre: 'protection' } }]);
    expect(c.corruption).toBe(2);
  });

  it('qui ne reçoit pas la Corruption : rien n’est dit', () => {
    expect(exposer(combattantDeTest({ kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, activeEffects: ABRI }))).toEqual([]);
  });
});

describe('formules des opérations sous le catalogue de la partie', () => {
  it('emploie la même règle pour estimer la durée et la poser dans un effet actif', () => {
    const regle = 'test-largeur-bandes-auto';
    const catalogue = (valeur: number) => catalogueDeTest({
      'reglesOptionnelles.json': REGLES_DES_FLUX,
      regles: { [regle]: valeur },
    });
    const duree = { rule: regle } satisfies Formula;
    const jouer = (catalogue: Catalogue) => {
      const cible = hero();
      applyOps(cible, [{ op: 'charMod', characteristic: 'force', mod: 10, durationRounds: duree }],
        { catalogue, auteurId: null, idNeuf: idsDeTest });
      return { estimee: formulaExpectation(duree, cible, catalogue), posee: cible.activeEffects?.[0]?.duration };
    };
    const a = catalogue(2);
    const b = catalogue(7);
    expect(jouer(a)).toEqual({ estimee: 2, posee: { scale: 'rounds', left: 2 } });
    expect(jouer(b)).toEqual({ estimee: 7, posee: { scale: 'rounds', left: 7 } });
    expect(jouer(a)).toEqual({ estimee: 2, posee: { scale: 'rounds', left: 2 } });
  });
});

describe('amputation sous le catalogue de l’opération', () => {
  it('pose la séquelle que le catalogue de l’op déclare, avec sa plaie', () => {
    const source = { book: 'livre-de-base' as const, page: 180 };
    const catalogue = catalogueDeTest({
      'traumas.json': [
        { id: 'amputation-plaie', type: 'traumas', label: 'Plaie du témoin', desc: 'Plaie du témoin.', needsSurgery: true, amputation: true, source },
        { id: 'moignon-du-temoin', type: 'traumas', label: 'Moignon du témoin', desc: 'Moignon du témoin.', amputation: true, source },
      ],
    });
    const moignon = idDeFixtureSousCatalogue('trauma', 'moignon-du-temoin', undefined, catalogue);
    expect(entreeDe('traumas', moignon, cat)).toBeUndefined();
    const c = hero();
    applyOps(c, [{ op: 'amputer', sequels: [moignon], localisation: 'brasD' }], { catalogue, auteurId: null, idNeuf: idsDeTest });
    expect(c.traumas?.map((t) => [t.traumaId, t.label, t.location])).toEqual([
      ['amputation-plaie', 'Plaie du témoin', 'brasD'],
      ['moignon-du-temoin', 'Moignon du témoin', 'brasD'],
    ]);
  });
});

describe('resolveFormula', () => {
  it('littéral, (Bonus de X), (X) pleine ; un dé qui n’est pas tombé à la porte lève (#7587)', () => {
    const c = hero(); // FM 38 → BFM 3 ; E 45 → BE 4
    expect(resolveFormula(7, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(7);
    expect(resolveFormula({ bonusOf: 'force-mentale' }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(3);
    expect(resolveFormula({ bonusOf: 'endurance' }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(4);
    expect(resolveFormula({ charOf: 'force-mentale' }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(38);
    expect(() => resolveFormula({ dice: { n: 1, sides: 10, plus: 2 } }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toThrow(/dé 1d10\+2 non tombé/);
  });

  it('(Bonus de X) se résout contre la caractéristique EFFECTIVE (buffs compris)', () => {
    const c = hero({ activeEffects: [{ label: 'Buff', characteristic: 'force-mentale', bonus: 10, duration: { scale: 'rounds', left: 3 } }] });
    expect(resolveFormula({ bonusOf: 'force-mentale' }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(4); // 38+10 → 48 → bonus 4
  });
});

describe('`{minimum, of}` — la borne basse est un terme de la formule (AA 46 l.45, LDB 18 l.110)', () => {
  /** « inutilisable pour 1d10 – (Bonus d'Endurance) Rounds (minimum de 1) ». */
  const CHOC_AU_BRAS: Formula = { minimum: 1, of: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { bonusOf: 'endurance' }, facteur: -1 } }] } };

  it('BE 10 : la borne mord — 1 Round, jamais 0 ni négatif', () => {
    const c = hero({ characteristics: { ...hero().characteristics, endurance: 100 } }); // BE 10
    expect(valeurAuxDes(CHOC_AU_BRAS, c, () => 1, cat)).toBe(1); // 1 − 10 = −9 → 1
    expect(valeurAuxDes(CHOC_AU_BRAS, c, () => 10, cat)).toBe(1); // 10 − 10 = 0 → 1
  });

  it('BE 4 : la borne ne touche pas une durée déjà au-dessus', () => {
    const c = hero(); // E 45 → BE 4
    expect(valeurAuxDes(CHOC_AU_BRAS, c, () => 10, cat)).toBe(6); // 10 − 4
    expect(valeurAuxDes(CHOC_AU_BRAS, c, () => 5, cat)).toBe(1); // 5 − 4 = 1 : la borne n’ajoute rien
  });

  it('`isValidFormula` accepte la borne, refuse une borne non numérique ou un `of` absent', () => {
    expect(isValidFormula(CHOC_AU_BRAS)).toBe(true);
    expect(isValidFormula({ minimum: 'x', of: 3 })).toBe(false);
    expect(isValidFormula({ minimum: 1 })).toBe(false);
  });

  it('`formulaExpectation` n’est jamais sous la borne', () => {
    const c = hero({ characteristics: { ...hero().characteristics, endurance: 100 } });
    expect(formulaExpectation(CHOC_AU_BRAS, c, cat)).toBe(1); // E[1d10] 5,5 − 10 = −4,5 → 1
    expect(formulaExpectation({ minimum: 1, of: 7 }, c, cat)).toBe(7);
  });
});

/** LDB 85 l.324 */
describe('`{parTranche, of}` — le nombre de tranches entières d’une valeur', () => {
  it('compte les tranches entières, borné par `{minimum}` quand la règle le dit', () => {
    const c = hero();
    expect(resolveFormula({ parTranche: 5, of: 15 }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(3);
    expect(resolveFormula({ parTranche: 5, of: 14 }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(2);
    expect(resolveFormula({ minimum: 1, of: { parTranche: 5, of: 4 } }, c, undefined, undefined, undefined, undefined, undefined, undefined, cat)).toBe(1);
    expect(formulaExpectation({ parTranche: 5, of: 12 }, c, cat)).toBe(2);
  });
  it('lit les Blessures infligées du contexte', () => {
    const c = hero();
    expect(resolveFormula({ parTranche: 5, of: { woundsDealt: true } }, c, undefined, undefined, undefined, undefined, 11, undefined, cat)).toBe(2);
  });
  it('`isValidFormula` refuse une tranche nulle, négative ou non entière', () => {
    expect(isValidFormula({ parTranche: 5, of: 3 })).toBe(true);
    expect(isValidFormula({ parTranche: 0, of: 3 })).toBe(false);
    expect(isValidFormula({ parTranche: -5, of: 3 })).toBe(false);
    expect(isValidFormula({ parTranche: 2.5, of: 3 })).toBe(false);
    expect(isValidFormula({ parTranche: 5 })).toBe(false);
  });
});

describe('AUCUN plancher de durée au moteur — toute échelle rend ce que la formule dit', () => {
  it('horloge d’une op (`durationMinutes`/`durationHours`) : l’échéance est `now`, pas `now + 1`', () => {
    const c = hero();
    applyOps(c, [{ op: 'charMod', characteristic: 'agilite', mod: -10, durationMinutes: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Écorce', now: 100 });
    expect(c.activeEffects![0].duration).toEqual({ scale: 'clock', until: 100 });
  });

  it('État posé par une op `condition` : 0 Round et échéance nue, en Rounds comme à l’horloge', () => {
    const rounds = hero();
    applyOps(rounds, [{ op: 'condition', id: { id: 'sonne' }, durationRounds: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Sort' });
    expect(rounds.conditions[0]).toMatchObject({ id: 'sonne', pionsLies: [{ rang: 1, roundsLeft: 0 }] });

    const horloge = hero();
    applyOps(horloge, [{ op: 'condition', id: { id: 'sonne' }, durationMinutes: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Sort', now: 100 });
    expect(horloge.conditions[0]).toMatchObject({ id: 'sonne', pionsLies: [{ rang: 1, jusquA: 100 }] });
  });

  it('`castPenalty` : Rounds, minutes, heures et jours rendent la formule nue', () => {
    const c = hero();
    applyOps(c, [{ op: 'castPenalty', mod: -10, rounds: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Contrecoup' });
    expect(c.castPenalties![0].roundsLeft).toBe(0);
    applyOps(c, [{ op: 'castPenalty', mod: -10, minutes: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Contrecoup', now: 100 });
    expect(c.castPenalties![1].untilTime).toBe(100);
    applyOps(c, [{ op: 'castPenalty', mod: -10, heures: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Contrecoup', now: 100 });
    expect(c.castPenalties![2].untilTime).toBe(100);
    applyOps(c, [{ op: 'castPenalty', mod: -10, jours: 0 }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Contrecoup', now: 100 });
    expect(c.castPenalties![3].untilTime).toBe(100);
  });
});
