/**
 * LE NŒUD `choix` HORS COMBAT (#1463 β2) : le lanceur du groupe tranche chaque choix d'un Sort, une fois
 * par lancer ; un choix qui coûte des Avantages n'est pas offert hors combat. LDB 14 l.219.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { runCombatFlow } from './combat/triggeredTest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { drFixe } from '../engine/tests.testkit';

const poser = (id: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } });

/** Un Sort de fixture dont le nœud `choix` suit une première étape, hors de la branche d'un Test ; le `choix` racine se
 *  règle à la fenêtre d'incantation (`effetAuChoix`). */
const SORT_A_CHOIX = {
  id: idDeFixture('spell', 'sort-a-choix'), type: 'spells', label: 'Sort à choix', ecole: 'sort', subType: null, family: 'arcane',
  cn: 0, range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: '',
  source: { book: 'livre-de-base', page: 1 },
  effects: { kind: 'sequence', etapes: [poser('aveugle'), { kind: 'choix', invite: 'Assommer', options: [{ id: 'oui', label: 'Oui', flow: poser('sonne') }, { id: 'non', label: 'Non', flow: poser('a-terre') }] }] },
} as EntreeVivante<SpellData>;
poserLeDataset('spells', (livre) => [...livre, SORT_A_CHOIX]);

describe('choix d’un Sort lancé hors combat', () => {
  it('le lanceur tranche, chaque étape une seule fois', () => {
    const [w, s] = groupeDeScenario(idsDeTest, 'sorcier', 'soldat');
    w.spells = [SORT_A_CHOIX.id];
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [w, s] } });
    banc.getState().incanterLeSort(w.id, SORT_A_CHOIX.id, s.id);
    banc.getState().jetLancer('incantation');
    const pc = banc.getState().pendingCast!;
    banc.setState({ pendingCast: { ...pc, result: { ...pc.result!, cast: true, sl: drFixe(10), isCritical: false, isFumble: false } } });
    banc.getState().jetValider('incantation');
    const vues = draineEtapes(banc.getState, 30);
    expect(banc.getState().pendingCascade, 'la cascade se clôt').toBeNull();
    const choix = vues.filter((v) => v.kind === 'choixDeclenche');
    expect(choix.length, 'le choix est offert une fois').toBe(1);
    expect(choix.every((v) => v.actorId === w.id), 'au lanceur').toBe(true);
    expect(new Set(vues.map((v) => v.id)).size, 'aucune étape jouée deux fois').toBe(vues.length);
  });
});

describe('choix à coût d’Avantage hors combat (LDB 14 l.219)', () => {
  const flux: Flow = { kind: 'sequence', etapes: [
    { kind: 'choix', invite: 'Dépenser un Avantage', options: [{ id: 'oui', label: 'Oui', coutEnAvantage: 1, flow: poser('a-terre') }, { id: 'non', label: 'Non', flow: poser('sonne') }] },
    poser('aveugle'),
  ] };

  it('n’est pas offert : la branche « non » puis la suite se jouent', () => {
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: groupeDeScenario(idsDeTest, 'soldat') } });
    const H = banc.getState().party[0];
    const avantages = H.advantage;
    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Fixture' }, flux);
    expect(banc.getState().pendingCascade).toBeNull();
    const heros = banc.getState().party[0];
    expect(heros.conditions.map((c) => c.id).sort()).toEqual(['aveugle', 'sonne']);
    expect(heros.advantage).toBe(avantages);
  });
});
