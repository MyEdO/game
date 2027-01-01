/**
 * L'échéance d'un État cumulable n'appartient qu'aux pions que sa pose ajoute. LDB 16 l.11 ; LDB 18 l.74 ; CRB 042 l.11
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e } from '../noyau/banc.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { echoirPionsLies, poserLEtat, retirerLEtat } from './poseDesEtats';
import { raisonRefusDetermination, tickDurations } from './conditions';
import type { DureeDeLaPose } from './dureeDesEtats';
import { stacks } from './pionsDEtat';
import { faitsDe, type Applique } from './faits';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from './types';

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', () => catalogueDuJeu5e()]];
const libre: GameOp = { op: 'condition', id: { id: 'extenue' }, value: 1 };
const datee = (duree: object): GameOp => ({ ...libre, ...duree }) as GameOp;

describe.each(COEURS)('cœur %s', (_coeur, catalogue) => {
  const cat = catalogue();
  const poser = (...ops: GameOp[]): Combatant => {
    const c = combattantDeTest({ id: 'p' });
    applyOps(c, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 0 });
    return c;
  };
  const extenues = (c: Combatant) => stacks(c, 'extenue', cat);
  const faitsDEtat = (a: Applique) => faitsDe(a).flatMap((f) => (f.genre === 'etat' ? [[f.id, f.valeur, f.tous ?? false]] : []));

  it.each([
    ['le libre d’abord', [libre, datee({ durationHours: 2 })]],
    ['le daté d’abord', [datee({ durationHours: 2 }), libre]],
  ])('horloge, %s : à l’échéance le pion daté part seul, et le journal ne dit que lui', (_ordre, ops) => {
    const c = poser(...ops);
    const journal: Applique = [];
    echoirPionsLies(c, 119, journal, cat);
    expect([extenues(c), journal]).toEqual([2, []]);
    echoirPionsLies(c, 120, journal, cat);
    expect([extenues(c), faitsDEtat(journal)]).toEqual([1, [['extenue', -1, false]]]);
  });

  it.each([
    ['le libre d’abord', [libre, datee({ durationRounds: 2 })]],
    ['le daté d’abord', [datee({ durationRounds: 2 }), libre]],
  ])('Rounds, %s : à l’échéance le pion daté part seul', (_ordre, ops) => {
    const c = poser(...ops);
    tickDurations(c, cat);
    expect(extenues(c)).toBe(2);
    expect(faitsDEtat(tickDurations(c, cat).journal)).toEqual([['extenue', -1, false]]);
    expect(extenues(c)).toBe(1);
  });

  it('deux durées, en Rounds et d’horloge : chaque pion suit la sienne', () => {
    const c = poser(datee({ durationRounds: 1 }), datee({ durationRounds: 2 }), datee({ durationHours: 1 }), datee({ durationHours: 2 }));
    const restants = [() => tickDurations(c, cat), () => tickDurations(c, cat), () => echoirPionsLies(c, 60, [], cat), () => echoirPionsLies(c, 120, [], cat)]
      .map((echeance) => { echeance(); return extenues(c); });
    expect(restants).toEqual([3, 2, 1, 0]);
  });

  it('la Détermination et un remède ôtent encore le pion daté (LDB 17 l.61)', () => {
    const c = poser(datee({ value: 2, durationHours: 24 }));
    expect(raisonRefusDetermination(c, 'extenue', cat)).toBeUndefined();
    retirerLEtat(c, 'extenue', 1, cat);
    expect(extenues(c)).toBe(1);
    applyOps(c, [{ op: 'removeCondition', id: { id: 'extenue' }, all: true }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
    expect(extenues(c)).toBe(0);
  });

  it('Empêtré : la Force d’évasion suit le pion daté, qu’une évasion ou l’échéance ôte', () => {
    const c = combattantDeTest({ id: 'p' });
    poserLEtat(c, 'empetre', 3, cat, { pose: { escapeStrength: 60 }, duree: { roundsLeft: 2 } });
    expect(c.conditions).toMatchObject([{ id: 'empetre', value: 3, pionsLies: [{ rang: 1, entrave: { escapeStrength: 60 } }, { rang: 2, entrave: { escapeStrength: 60 } }, { rang: 3, entrave: { escapeStrength: 60 } }] }]);
    retirerLEtat(c, 'empetre', 2, cat);
    expect(stacks(c, 'empetre', cat)).toBe(1);
    tickDurations(c, cat);
    tickDurations(c, cat);
    expect(c.conditions).toEqual([]);
  });

  const rounds = (roundsLeft: number): DureeDeLaPose => ({ roundsLeft });
  const minutes = (n: number): DureeDeLaPose => ({ depuis: 0, minutes: n });
  it.each<[string, DureeDeLaPose | undefined, DureeDeLaPose | undefined, object]>([
    ['deux Rounds', rounds(2), rounds(5), { roundsLeft: 5 }],
    ['deux horloges', minutes(60), minutes(120), { untilTime: 120 }],
    ['Rounds et horloge', rounds(2), minutes(60), { untilTime: 60 }],
    ['Rounds et rencontre', rounds(2), { finDeRencontre: true }, { finDeRencontre: true }],
    ['horloge et sans durée', minutes(60), undefined, {}],
  ])('non cumulable, %s : un seul pion, à la durée la plus longue dans les deux ordres (LDB 16 l.115)', (_cas, a, b, attendu) => {
    for (const durees of [[a, b], [b, a]]) {
      const c = combattantDeTest({ id: 'p' });
      for (const duree of durees) poserLEtat(c, 'inconscient', 1, cat, { auteur: null, duree });
      expect(c.conditions).toEqual([{ id: 'inconscient', value: 1, ...attendu }]);
    }
  });
});
