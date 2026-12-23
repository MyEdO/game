/**
 * Le `prix` d'un `choix` de flow (MyEdO/game#5468) : non couvert, le choix n'est pas offert et sa branche `non` se
 * joue ; au « oui », le prix est débité avant la branche, sur la bourse de son payeur, au motif des prix, hors du train
 * de vie. Le payeur `heros` est le décideur, seul ; sans héros qui le paie, personne ne paie. Le « Oui » dit son prix
 * (`ouiOuNon`). Les deux exécuteurs du nœud (`runFlow`, `runCombatFlow`) disent la même règle.
 */
import { describe, expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { ouiOuNon } from './rollSeam';
import { carriereAuStatut } from './carriereAuStatut.testkit';
import { composerLeJeu } from '../hote/catalogue';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { ouvrirLeBanc } from './banc.testkit';
import { refusDuMontant } from './bourseFlow';
import { humanizeRefus } from './codex/refus';
import { avanceEtapeCascade } from './cascade.testkit';
import { runFlow } from './combatEffects';
import { runCombatFlow } from './combat/triggeredTest';

const PRIX = 12;
const marque = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const CHOIX = (payeur: 'heros' | 'groupe', oui = marque('oui'), non = marque('non')): Flow => ({
  kind: 'choix', invite: 'Payer', prix: { montant: { brass: PRIX }, payeur }, oui, non,
});
/** Les branches d'un choix d'effet, marquées par la Condition qu'elles posent sur le décideur. */
const poser = (id: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } });
const CHOIX_D_EFFET = CHOIX('heros', poser('a-terre'), poser('sonne'));
const conditionsDe = (banc: ReturnType<typeof auBanc>['banc']) => banc.getState().party[0].conditions.map((c) => c.id);

/** Deux héros, `a` qui porte le flow et `b`, chacun à sa bourse. */
function auBanc(a: number, b: number) {
  const heros = (id: string, brass: number) => withBourseMoney(combattantDeTest({ id, label: id, kind: 'heros' }), fromBrass(brass), idsDeTest);
  const banc = ouvrirLeBanc({ graine: 3, desFixes: true, etat: { party: [heros('a', a), heros('b', b)] } });
  const etape = () => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]; };
  const bourses = () => banc.getState().party.map((h) => toBrass(bourseOf(h)));
  const repondre = (cle: 'oui' | 'non') => avanceEtapeCascade(banc.getState, undefined, () => cle);
  return { banc, etape, bourses, repondre, flags: () => banc.getState().flags };
}

describe('le `prix` d’un choix de flow (MyEdO/game#5468)', () => {
  it('payé par le héros porteur : sa seule bourse ne couvre pas le prix, le choix n’est pas offert et `non` se joue, sans débit', () => {
    const { banc, etape, bourses, flags } = auBanc(PRIX - 1, 100);
    runFlow(banc.getState, banc.setState, CHOIX('heros'), 'Colporteur', undefined, { heroId: 'a' });
    expect(etape()?.kind).not.toBe('choixDeFlux');
    expect(bourses()).toEqual([PRIX - 1, 100]);
    expect(flags()).toMatchObject({ non: true });
    expect(flags().oui).toBeUndefined();
  });

  it('payé par le héros porteur : au « oui », sa bourse seule est débitée, puis la branche se joue', () => {
    const { banc, etape, bourses, repondre, flags } = auBanc(PRIX, 100);
    runFlow(banc.getState, banc.setState, CHOIX('heros'), 'Colporteur', undefined, { heroId: 'a' });
    expect(etape()?.kind).toBe('choixDeFlux');
    expect(bourses()).toEqual([PRIX, 100]);
    repondre('oui');
    expect(bourses()).toEqual([0, 100]);
    expect(flags()).toMatchObject({ oui: true });
  });

  it('payé par le groupe : les bourses du groupe le couvrent ensemble, la branche suit le débit', () => {
    const { banc, bourses, repondre, flags } = auBanc(PRIX - 1, 1);
    runFlow(banc.getState, banc.setState, CHOIX('groupe'), 'Colporteur', undefined, { heroId: 'a' });
    repondre('oui');
    expect(bourses()).toEqual([0, 0]);
    expect(flags()).toMatchObject({ oui: true });
  });

  it('exécuteur d’effet : la seule bourse du décideur ne couvre pas le prix, le nœud n’est pas offert et `non` se joue, sans débit', () => {
    const { banc, etape, bourses } = auBanc(PRIX - 1, 100);
    const a = banc.getState().party[0];
    runCombatFlow({ get: banc.getState, set: banc.setState, target: a, caster: a, label: 'Fixture' }, CHOIX_D_EFFET);
    expect(etape()?.kind).not.toBe('choixDeclenche');
    expect(bourses()).toEqual([PRIX - 1, 100]);
    expect(conditionsDe(banc)).toEqual(['sonne']);
  });

  it('exécuteur d’effet : au « oui », la bourse du décideur seul est débitée, puis la branche se joue', () => {
    const { banc, etape, bourses, repondre } = auBanc(PRIX, 100);
    const a = banc.getState().party[0];
    runCombatFlow({ get: banc.getState, set: banc.setState, target: a, caster: a, label: 'Fixture' }, CHOIX_D_EFFET);
    expect(etape()?.kind).toBe('choixDeclenche');
    expect(bourses()).toEqual([PRIX, 100]);
    repondre('oui');
    expect(bourses()).toEqual([0, 100]);
    expect(conditionsDe(banc)).toEqual(['a-terre']);
  });

  it('sans porteur : le décideur, le meneur, paie seul', () => {
    const { banc, etape, bourses, repondre, flags } = auBanc(PRIX, 100);
    runFlow(banc.getState, banc.setState, CHOIX('heros'), 'Colporteur');
    expect([etape()?.kind, etape()?.actorId]).toEqual(['choixDeFlux', 'a']);
    repondre('oui');
    expect(bourses()).toEqual([0, 100]);
    expect(flags()).toMatchObject({ oui: true });
  });

  it('le « Oui » dit son prix, aux deux exécuteurs', () => {
    const oui = ouiOuNon(formatMoney(fromBrass(PRIX)))[0].label;
    const flux = auBanc(PRIX, 100);
    runFlow(flux.banc.getState, flux.banc.setState, CHOIX('heros'), 'Colporteur', undefined, { heroId: 'a' });
    expect(flux.etape()?.options?.find((o) => o.key === 'oui')?.label).toBe(oui);
    const effet = auBanc(PRIX, 100);
    const a = effet.banc.getState().party[0];
    runCombatFlow({ get: effet.banc.getState, set: effet.banc.setState, target: a, caster: a, label: 'Fixture' }, CHOIX_D_EFFET);
    expect(effet.etape()?.options?.find((o) => o.key === 'oui')?.label).toBe(oui);
  });

  it('un prix payé par le héros, sans héros porteur, se refuse par le noyau', () => {
    const { banc } = auBanc(PRIX, PRIX);
    const refus = refusDuMontant(banc.getState(), fromBrass(PRIX), { heros: undefined });
    expect([refus, refus && humanizeRefus(refus)]).toEqual([{ motif: 'prixSansPayeur' }, 'Aucun héros ne paie ce prix.']);
    expect(refusDuMontant(banc.getState(), fromBrass(PRIX), { heros: 'a' })).toBeNull();
  });
});

/** Une carrière et un niveau au Statut `argent` `standing`, dont le train de vie se compte. */
describe('le prix d’un choix sous Conserver les apparences (MyEdO/game#5468)', () => {
  it('payé au « oui », il ne compte pas au train de vie du héros', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { 'conserver-les-apparences': true } }) });
    const a = withBourseMoney(combattantDeTest({ id: 'a', label: 'a', kind: 'heros', ...carriereAuStatut('argent', 4) }), fromBrass(100), idsDeTest);
    banc.setState({ party: [a], battle: null, mode: 'exploration', gameTime: 0, lastUpkeepDay: -1, lastNightDay: 0, pendingCascade: null, suspendedCascades: [], travelPlan: null });
    runFlow(banc.getState, banc.setState, CHOIX('heros'), 'Colporteur', undefined, { heroId: 'a' });
    avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    const heros = banc.getState().party[0];
    expect([toBrass(bourseOf(heros)), heros.trainDeVie]).toEqual([100 - PRIX, undefined]);
  });
});
