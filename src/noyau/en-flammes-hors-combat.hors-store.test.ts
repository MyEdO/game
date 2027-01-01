/**
 * Hors combat, qui brûle et peut agir donne son Action du Round au Test qui éteint ses flammes, avant la perte de fin de
 * Round : dans sa fenêtre quand un siège le tient, d'office sinon. LDB 16 l.84 ; LDB 17 l.61 ; CRB 042 l.43
 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { TIME_COST } from '../engine/timeCost';
import type { Combatant } from '../engine/types';
import { capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { garderLesFichesDesPnj } from './combatPlacement';
import { fenetreDeDetermination } from './determinationDuJet';

const enFeu = (id: string, camp: Combatant['camp'], pions: number, plus: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, wounds: blessuresDeBase(200), conditions: [{ id: 'en-flammes', value: pions }], ...plus });

const adroit = { characteristics: { agilite: 95 } } as unknown as Partial<Combatant>;
const inapte = { characteristics: { agilite: 1 } } as unknown as Partial<Combatant>;

describe.each([['4e', () => catalogueDuBanc({})], ['5e', () => catalogueDuJeu5e()]] as const)('En flammes hors combat, au cœur %s', (_coeur, catalogue) => {
  const decor = (party: Combatant[], gardees: Combatant[] = []): Banc => {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true, catalogue: catalogue(), etat: { party } });
    if (gardees.length) garderLesFichesDesPnj(banc.getState, banc.setState, gardees, 'ailleurs');
    return banc;
  };
  const passer = (banc: Banc, rounds: number) => banc.getState().avancerLeTemps(rounds * TIME_COST.combatRound);
  const heros = (banc: Banc) => banc.getState().party[0];
  const pnj = (banc: Banc) => banc.getState().fichesDesPnj[0].fiche;
  const etape = (banc: Banc) => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };

  it('le héros tenu tente son Test dans sa fenêtre ; réussi, le Round ne le brûle pas et l’horloge finit', () => {
    const banc = decor([enFeu('h', 'groupe', 1)]);
    passer(banc, 5);
    expect(etape(banc)).toMatchObject({ kind: 'liberation', actorId: 'h', teste: { skill: { id: 'athletisme' } } });
    avanceEtapeCascade(banc.getState, () => 1);
    expect(hasCondition(heros(banc), 'en-flammes')).toBe(false);
    expect(heros(banc).wounds.current).toBe(200);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('raté, le Round le brûle, et le Round suivant offre un nouveau Test, un seul par Round', () => {
    const banc = decor([enFeu('h', 'groupe', 1, inapte)]);
    passer(banc, 3);
    const genres = draineCascade(banc.getState, 50, () => 98);
    expect(genres.filter((g) => g === 'liberation')).toHaveLength(3);
    expect(heros(banc).wounds.current).toBeLessThan(200);
    expect(stacks(heros(banc), 'en-flammes')).toBe(1);
  });

  it('dans sa fenêtre, la Détermination retire l’État sans dé', () => {
    const banc = decor([enFeu('h', 'groupe', 1, { resolve: 1 } as Partial<Combatant>)]);
    passer(banc, 1);
    const offre = fenetreDeDetermination(banc.getState());
    expect(offre?.etat.choisie).toBe('en-flammes');
    expect(offre?.porteur.options).toMatchObject([{ valeur: 'h', refus: null }]);
    banc.getState().depenserLaDetermination('h', 'retirerUnEtat', 'en-flammes');
    expect(hasCondition(heros(banc), 'en-flammes')).toBe(false);
    expect(heros(banc).wounds.current).toBe(200);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('le PNJ que personne ne tient s’éteint d’office, son jet au journal, sans fenêtre', () => {
    const banc = decor([], [enFeu('p', 'neutre', 1, adroit)]);
    const journal = capterLesEntrees(banc);
    passer(banc, 40);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(hasCondition(pnj(banc), 'en-flammes')).toBe(false);
    expect(JSON.stringify(journal)).toContain('athletisme');
  });

  it('le héros tenu et le PNJ brûlent ensemble : la fenêtre du héros ne montre jamais le Test du PNJ', () => {
    const banc = decor([enFeu('h', 'groupe', 1, inapte)], [enFeu('p', 'neutre', 1, adroit)]);
    passer(banc, 6);
    const acteurs = new Set<string | undefined>();
    for (let i = 0; i < 60 && banc.getState().pendingCascade; i++) { acteurs.add(etape(banc)?.actorId); avanceEtapeCascade(banc.getState, () => 98); }
    expect(banc.getState().pendingCascade).toBeNull();
    expect([...acteurs]).toEqual(['h']);
    expect(hasCondition(pnj(banc), 'en-flammes')).toBe(false);
  });

  it('l’Inconscient ne tente rien et brûle', () => {
    const banc = decor([], [enFeu('p', 'neutre', 1, { ...adroit, conditions: [{ id: 'en-flammes', value: 1 }, { id: 'inconscient', value: 1 }] })]);
    passer(banc, 5);
    expect(draineCascade(banc.getState)).not.toContain('liberation');
    expect(stacks(pnj(banc), 'en-flammes')).toBe(1);
    expect(pnj(banc).wounds.current).toBeLessThan(200);
  });
});
