/** Le Sort qu'un effet ouvre sans Test (op `sortOuvert.sansTest`) : une dépense de Chance, +0 DR, puis une Incantation Imparfaite
 *  mineure. EDOC 084 l.36. #8033 */
import { emptyScene } from './monde/sceneNeuve';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { attachMutation, type Mutation } from '../engine/corruption';
import { SANS_TEST, sortsAussiSansTest, sortsDisponibles } from '../engine/sortsDuPnj';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { refusDIncanter } from './combat/incantation';
import { etatDeTourNeuf } from './combat/tour';
import { buildAiInput } from './combat/vueIA';
import { entreeDe } from '../data/schemas/catalogue/catalogue';

const SORT = 'sort-du-mutant-de-test';
const CAT = catalogueAvec({
  'spells.json': [{ ...SORT_COMMUN, id: SORT, label: 'Sort du mutant', commun: undefined, domain: undefined, cn: 6, range: { kind: 'self' }, target: { kind: 'self' }, effects: { kind: 'sequence', etapes: [] } } as never],
});
const OEIL = { id: 'oeil-de-test', label: 'Œil', kind: 'physique', passive: [{ op: 'sortOuvert', spell: { id: SORT }, sansTest: { fortune: 1, imparfaite: 'mineure' } }] } as unknown as Mutation;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
const etat = () => banc.getState();
const heros = (): Combatant => etat().party[0];
const poser = (fortune: number, plus: Partial<Combatant> = {}, mute = true) => {
  const h = combattantDeTest({ id: 'h', camp: 'groupe', fortune, ...plus });
  if (mute) attachMutation(h, OEIL, [], CAT);
  banc.setState({ party: [h] });
};
const refus = () => refusDIncanter(etat(), heros(), entreeDe('spells', SORT, CAT)!);

describe('le Sort ouvert sans Test', () => {
  it('se lance sans rien jeter, coûte 1 Chance et appelle une Incantation Imparfaite mineure', () => {
    poser(2);
    expect(sortsDisponibles(heros(), CAT)).toContain(SORT);
    etat().incanterLeSort('h', SORT, 'h');
    expect(incantationEnCours(etat())!.result).toMatchObject({ cast: true, sansTest: true, sl: 0 });
    expect(heros().fortune, 'rien n’est dépensé avant la validation').toBe(2);
    etat().jetValider('cascade');
    expect(heros().fortune).toBe(1);
    expect(etat().pendingCascade?.participants.map((p) => p.kind)).toEqual(['incantation', 'tableDIncantationImparfaite']);
  });

  it('sans Point de Chance, il est refusé', () => {
    poser(0);
    expect(refus()).toEqual({ motif: 'jetFerme', fermeture: 'sansChance' });
    etat().incanterLeSort('h', SORT, 'h');
    expect(incantationEnCours(etat())).toBeNull();
  });

  it('qui le connaît choisit : son propre art, un Test sans Chance, ou la voie sans Test', () => {
    poser(2, { spells: [SORT] });
    expect(sortsAussiSansTest(heros(), CAT)).toEqual([SORT]);
    etat().incanterLeSort('h', SORT, 'h');
    expect(incantationEnCours(etat())?.result ?? null).toBeNull();
    banc = ouvrirLeBanc({ catalogue: CAT });
    poser(2, { spells: [SORT] });
    etat().incanterLeSort('h', SORT, 'h', SANS_TEST);
    expect(incantationEnCours(etat())!.result).toMatchObject({ cast: true, sansTest: true });
    etat().jetValider('cascade');
    expect(heros().fortune).toBe(1);
  });

  it('qui ne le connaît pas n’a que cette voie, et le mutant seul la nomme', () => {
    poser(2);
    expect(sortsAussiSansTest(heros(), CAT)).toEqual([]);
    poser(2, { spells: [SORT] }, false);
    etat().incanterLeSort('h', SORT, 'h', SANS_TEST);
    expect(incantationEnCours(etat())).toBeNull();
  });

  it('le mutant que le moteur conduit l’envisage par les deux voies', () => {
    const voies = (spells?: string[]) => {
      const c = combattantDeTest({ id: 'e', camp: 'ennemis', fortune: 1, pos: { x: 5, y: 5 }, ...(spells ? { spells } : {}) });
      attachMutation(c, OEIL, [], CAT);
      const b = ouvrirLeBanc({ catalogue: CAT });
      b.setState({ mode: 'battle', scene: { ...emptyScene('s', 12, 12), metresPerTile: 1 }, battle: { ...etatDeTourNeuf(), combatants: [c, combattantDeTest({ id: 'x', camp: 'groupe', pos: { x: 9, y: 5 } })], order: ['e', 'x'], baseOrder: ['e', 'x'], turn: 0, round: 1, log: [], over: null } });
      return buildAiInput(c, b.getState).spells.filter((s) => s.id === SORT).map((s) => s.supportUid ?? null);
    };
    expect(voies()).toEqual([null]);
    expect(voies([SORT])).toContain(SANS_TEST);
  });

  it('la mutation seule l’ouvre', () => {
    poser(2, {}, false);
    expect(sortsDisponibles(heros(), CAT)).not.toContain(SORT);
  });
});
