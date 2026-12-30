/**
 * L'Initiative de combat du cœur 4e, par la porte : l'ordre se lit sur l'Initiative, ses méthodes optionnelles jettent un
 * d10 ou un Test, et le Test d'Agilité opposé tranche l'égalité exacte. LDB 13 l.29, l.31, l.35-43 ; LDB 12 l.160
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { battleRng, poserBattleRng } from '../battleRng';
import { draineEtapes } from '../cascade.testkit';
import { projeterLesEtats } from '../../engine/conditions';
import type { Combatant } from '../../engine/types';
import { faireEntrer, ouvrirLaPhaseDe, pnj } from './initiativeDeCombat.testkit';

let banc: Banc;
const g = () => banc.getState();
const rngAvant = battleRng();
afterEach(() => poserBattleRng(rngAvant));

const sous = (methode: 'fixed-i' | 'test-i' | 'roll-i' | 'roll-bi') =>
  ouvrirLeBanc({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'combat-methode-initiative': methode }), desFixes: true });
/** Un combattant d'Initiative et d'Agilité données. */
const de = (id: string, initiative: number, agilite: number, over: Partial<Combatant> = {}): Combatant => {
  const c = pnj(id, initiative, over);
  return { ...c, characteristics: { ...c.characteristics, agilite } };
};
const ordre = () => g().battle!.order;
const initiatives = () => Object.fromEntries(g().battle!.combatants.map((c) => [c.id, c.initiative]));

describe('la méthode du livre : l’Initiative, sans dé (LDB 13 l.29)', () => {
  it('se pose sans étape ni tirage', () => {
    banc = sous('fixed-i');
    const phase = ouvrirLaPhaseDe(banc, [pnj('a', 30), pnj('b', 45)], []);
    expect([phase.prise, phase.d100(), initiatives(), ordre()]).toEqual([false, 0, { a: 30, b: 45 }, ['b', 'a']]);
  });
});

describe('les méthodes optionnelles (LDB 13 l.35-43)', () => {
  it.each([['roll-i', 45 + 6], ['roll-bi', 6 + 4 + 3]] as const)('%s : le d10 de la porte, plus son modificateur', (methode, attendue) => {
    banc = sous(methode);
    ouvrirLaPhaseDe(banc, [de('a', 45, 30), pnj('h', 90, { camp: 'groupe' })], [6, 1]);
    draineEtapes(g);
    expect(initiatives().a).toBe(attendue);
  });

  it('test-i : le DR de chacun le classe, une rangée par combattant', () => {
    banc = sous('test-i');
    ouvrirLaPhaseDe(banc, [de('a', 40, 30), de('b', 40, 31), pnj('h', 90, { camp: 'groupe' })], [72, 11, 5]);
    expect(g().pendingCascade!.participants[0]!.participants!.map((r) => r.id)).toEqual(['a', 'b', 'h']);
    draineEtapes(g);
    expect([initiatives(), ordre()]).toEqual([{ a: -3, b: 3, h: 9 }, ['h', 'b', 'a']]);
  });

  it('le dé qu’un joueur tient attend sa face : la face posée décide', () => {
    banc = sous('roll-i');
    ouvrirLaPhaseDe(banc, [pnj('a', 40), pnj('h', 40, { camp: 'groupe' })], [2]);
    draineEtapes(g, 20, (e) => (e.actorId === 'h' ? 9 : undefined));
    expect([initiatives().h, ordre()[0]]).toEqual([49, 'h']);
  });
});

describe('l’égalité (LDB 13 l.31)', () => {
  beforeEach(() => { banc = sous('fixed-i'); });
  /** L'ordre de `combatants` sous les dés `faces`, et ses d100. */
  const departager = (combatants: Combatant[], faces: readonly number[]) => {
    const { d100 } = ouvrirLaPhaseDe(banc, combatants, faces);
    draineEtapes(g, 20);
    return { d100: d100(), ordre: ordre() };
  };

  it('l’Agilité la plus haute passe devant, sans dé', () => {
    expect(departager([de('a', 40, 50), de('b', 40, 30)], [])).toEqual({ d100: 0, ordre: ['a', 'b'] });
  });

  it('à Agilité égale, le Test opposé : le meilleur DR passe devant, le reste de l’ordre ne bouge pas', () => {
    expect(departager([de('tete', 60, 30), de('a', 40, 30), de('b', 40, 30), de('c', 40, 30), de('queue', 20, 30), de('h', 90, 30, { camp: 'groupe' })], [72, 5, 41]))
      .toEqual({ d100: 3, ordre: ['h', 'tete', 'b', 'c', 'a', 'queue'] });
  });

  it('ceux qu’une égalité parfaite laisse ensemble rejettent, les autres gardent leur place', () => {
    expect(departager([de('a', 40, 30), de('b', 40, 30), de('c', 40, 30), de('h', 90, 30, { camp: 'groupe' })], [22, 22, 5, 90, 10]))
      .toEqual({ d100: 5, ordre: ['h', 'c', 'b', 'a'] });
  });

  it.each([['devant qui il bat', [5, 72, 41], ['h', 'b', 'r', 'a']], ['derrière qui le bat', [72, 5, 41], ['h', 'r', 'b', 'a']]] as const)('un renfort à égalité se range %s, sans reclasser les autres (MyEdO/game#5211)', (_, faces, attendu) => {
    // b l'emporte sur a à l'ouverture ; le Test du renfort `r` se jette dans l'ordre b, a, r.
    departager([de('a', 40, 30), de('b', 40, 30), de('queue', 20, 30), de('h', 90, 30, { camp: 'groupe' })], [72, 5, ...faces]);
    faireEntrer(banc, [de('r', 40, 30)]);
    draineEtapes(g, 20);
    expect(ordre()).toEqual([...attendu, 'queue']);
  });

  it('un renfort sans égal prend son rang sans dé (MyEdO/game#5211)', () => {
    const { d100 } = ouvrirLaPhaseDe(banc, [de('a', 40, 30), de('h', 90, 30, { camp: 'groupe' })], []);
    faireEntrer(banc, [de('r', 60, 30)]);
    expect([ordre(), g().battle!.baseOrder, d100()]).toEqual([['h', 'r', 'a'], ['h', 'r', 'a'], 0]);
  });

  it('le Test se jette sur la valeur de Test, États compris (LDB 16 l.125)', () => {
    const a = de('a', 40, 40);
    projeterLesEtats(a, [{ id: 'sonne', value: 3 }]);
    expect(departager([a, de('b', 40, 40), de('h', 90, 30, { camp: 'groupe' })], [30, 30]).ordre).toEqual(['h', 'b', 'a']);
  });
});
