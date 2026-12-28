/**
 * Les options de Surincantation d'un Sort lancé, à l'hôte texte : la vue dit, par option, la liste que son choix pose
 * (`fenetreDIncantation.options`). LDB 47 l.17
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../../src/data';
import { drFixe } from '../../src/engine/tests.testkit';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { openCastCascade } from '../../src/noyau/combat/incantation';
import { poserLesSorts, sortDeTest } from '../../src/noyau/sortDeTest.testkit';
import { projeter } from './vue';

const SORT = sortDeTest('a-option', {
  missile: true, damage: 1,
  surincantation: [{ options: [{ id: 'degats', label: 'Brûlure', dr: 2, valeursDuSort: { damage: 4 } }, { id: 'souffle', label: 'Souffle', dr: 1, chaque: true, max: 3, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } } }] }],
} as Partial<SpellData>);

describe('options de Surincantation à l’hôte texte', () => {
  poserLesSorts(SORT);

  it('la vue nomme chaque option, son coût, son effet et la liste qu’elle pose', () => {
    const lanceur = combattantDeTest({ id: 'l', label: 'L', kind: 'heros' });
    const banc = ouvrirLeBanc({ etat: { party: [lanceur] } });
    const lancement = { casterId: 'l', targetId: 'l', spellId: SORT.id, missile: false, result: null };
    banc.setState({ pendingCast: lancement });
    openCastCascade(banc.getState, banc.setState, lanceur);
    banc.setState({ pendingCast: { ...lancement,
      result: { cast: true, roll: 10, target: 60, sl: drFixe(5), isCritical: false, isFumble: false } } });
    const vue = () => projeter(banc.getState(), 0, 10).fenetre?.selection;
    const [degats, souffle] = ['degats', 'souffle'].map((id) => `spells:${SORT.id}:${id}`);
    expect(vue()).toEqual(expect.objectContaining({
      choisies: [], options: [{ valeur: [degats], libelle: 'Brûlure (+2 DR) : Dégâts : 4', refus: null }, expect.objectContaining({ valeur: [souffle], refus: null })],
    }));
    banc.getState().jetRegler('incantation', 'optionsDeSurincantation', [souffle, souffle]);
    expect([vue()?.choisies, vue()?.options.map((o) => o.valeur)]).toEqual([[souffle, souffle], [[souffle, souffle, degats], [souffle, souffle, souffle], [souffle]]]);
  });
});
