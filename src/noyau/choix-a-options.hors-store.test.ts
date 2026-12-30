/**
 * Un nœud `choix` offre N options nommées par id, jouées par les deux mêmes exécuteurs (`runFlow`, `runCombatFlow`) :
 * `quand` fermé ôte l'option, la dernière se joue quand les autres se ferment, et l'IA prend la meilleure. #6196
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { runFlow } from './effets/effets';
import { meilleureOption, spellActionValue } from './monde/valeurDUneManoeuvre';
import type { NoeudDeChoix, OptionDuNoeud } from './noeudDeChoix';

const poser = (id: string, cible: object = { on: 'target' }): Flow => ({ kind: 'effet', effet: { type: 'ops', ...cible, ops: [{ op: 'condition', id: { id }, value: 1 }] } } as Flow);
const FERMEE = { when: { kind: 'compare', subject: { who: 'target', etat: 'extenue' }, op: '>=', value: 1 } } as const;
const choix = (...options: OptionDuNoeud[]): NoeudDeChoix => ({ kind: 'choix', invite: 'Choisir', options });

type Executeur = (banc: ReturnType<typeof ouvrirLeBanc>, flow: Flow) => void;
const EXECUTEURS: [string, object, Executeur][] = [
  ['effet', { on: 'target' }, (banc, flow) => { const h = banc.getState().party[0]; runCombatFlow({ get: banc.getState, set: banc.setState, target: h, caster: h, label: 'Fixture' }, flow); }],
  ['scène', { on: 'groupe' }, (banc, flow) => runFlow(banc.getState, banc.setState, flow, 'Fixture', { heroId: 'a' })],
];

describe.each(EXECUTEURS)('un choix à N options, exécuteur %s', (_nom, cible, executer) => {
  const option = (id: string, etat: string, autres: Partial<OptionDuNoeud> = {}): OptionDuNoeud => ({ id, label: `Option ${id}`, flow: poser(etat, cible), ...autres });
  const ouvrir = (flow: Flow) => {
    const banc = ouvrirLeBanc({ graine: 3, desFixes: true, etat: { party: [combattantDeTest({ id: 'a', label: 'A', camp: 'groupe' })] } });
    executer(banc, flow);
    const etape = () => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]; };
    return { banc, etape, etats: () => banc.getState().party[0].conditions.map((c) => c.id) };
  };

  it('offre chaque option sous son id et son libellé, et ne joue que la retenue', () => {
    const { banc, etape, etats } = ouvrir(choix(option('un', 'aveugle'), option('deux', 'sonne'), option('trois', 'a-terre')));
    expect(etape()?.options?.map((o) => [o.key, o.label])).toEqual([['un', 'Option un'], ['deux', 'Option deux'], ['trois', 'Option trois']]);
    expect(etats()).toEqual([]);
    avanceEtapeCascade(banc.getState, undefined, () => 'deux');
    expect(etats()).toEqual(['sonne']);
  });

  it('une option dont `quand` est faux n’est pas offerte', () => {
    const { etape } = ouvrir(choix(option('un', 'aveugle', FERMEE), option('deux', 'sonne'), option('trois', 'a-terre')));
    expect(etape()?.options?.map((o) => o.key)).toEqual(['deux', 'trois']);
  });

  it('toutes les autres fermées, la dernière se joue sans question', () => {
    const { etape, etats } = ouvrir(choix(option('un', 'aveugle', FERMEE), option('deux', 'sonne', FERMEE), option('trois', 'a-terre')));
    expect(etape()).toBeUndefined();
    expect(etats()).toEqual(['a-terre']);
  });
});

describe('l’IA devant un choix', () => {
  const blesser = (id: string, amount: number): OptionDuNoeud => ({ id, label: id, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount }] } } });
  const lanceur = combattantDeTest({ id: 'lanceur', camp: 'ennemis', pos: { x: 0, y: 0, z: 0 } });
  const cible = combattantDeTest({ id: 'cible', camp: 'groupe', pos: { x: 1, y: 0, z: 0 } });
  const ctx = { refEnemy: null, horizon: 3, catalogue: catalogueDuProcessus() };

  it('retient l’option qui vaut le plus, où qu’elle soit dans la liste', () => {
    const options = [blesser('faible', 1), blesser('forte', 6), blesser('moyenne', 3)];
    expect(meilleureOption(lanceur, options, (o) => o.flow, [cible], ctx).id).toBe('forte');
  });

  it('estime un Sort à la valeur de sa meilleure option, jamais à leur somme', () => {
    const valeur = (effects: Flow) => spellActionValue(lanceur, { id: idDeFixture('spell', 'sort-de-test'), label: 'Sort', effects } as SpellData, { kind: 'unit', subject: cible }, { ...ctx, landProb: 1 });
    expect(valeur(choix(blesser('faible', 2), blesser('forte', 6)))).toBe(valeur(blesser('seule', 6).flow!));
  });
});
