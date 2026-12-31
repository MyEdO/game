/**
 * Le Destin sacrifié hors bataille (#3892) : les trois issues de `choixDuCombat`, `battle` nul, le héros lu au groupe
 * (`porteurParId`). LDB 17 l.29-32 ; `.claude/rules/moteur-et-flux.md:13`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import type { Banc } from './banc.testkit';
import { frapper, horsBataille } from './coupHorsBataille.testkit';
import { runFlow } from './effets/effets';
import { testScene } from '../scenes/scene.testkit';
import { hasCondition } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import { t as tr } from '../i18n';
import { nomDe } from '../engine/nom';
import { faitsDe } from '../engine/faits';
import { COND } from '../engine/etatsNommes';

afterEach(() => vi.restoreAllMocks());

/** Le héros du groupe, aucune bataille, frappé par l'assaillant par valeur d'un Critique létal sur double : la mort
 *  que le flux suspend au Destin. */
function coupLetalHorsBataille(): { banc: Banc; H: Combatant; assaillantId: string; avant: { wounds: number; crits: number; fate: number } } {
  const { banc, H, E } = horsBataille(testScene());
  const avant = { wounds: H.wounds.current, crits: H.criticalWounds ?? 0, fate: H.fate ?? 0 };
  expect(avant.fate).toBeGreaterThan(0);
  frapper(banc, E, H, [22, 12, 1, 100]);
  draineCascade(banc.getState);
  expect(H.criticalWounds ?? 0).toBe(avant.crits + 1);
  expect(banc.getState().pendingFateSave).toMatchObject({ heroId: H.id, source: 'hit', cause: { genre: 'coup', assaillantId: E.id } });
  expect(H).not.toHaveProperty('deces');
  return { banc, H, assaillantId: E.id, avant };
}

describe('Destin sacrifié hors bataille (#3892) : LDB 17 l.29-32', () => {
  it('« Comment ça a pu rater ? » (l.32) : Blessures restaurées, Critique retiré, un Destin de moins', () => {
    const { banc, H, avant } = coupLetalHorsBataille();
    const groupe = banc.getState().party;
    const j0 = banc.getState().journal.length;
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    const s = banc.getState();
    expect(s.party).not.toBe(groupe);
    expect(s.pendingFateSave).toBeNull();
    expect(H.fate).toBe(avant.fate - 1);
    expect(H.wounds.current).toBe(avant.wounds);
    expect(H.criticalWounds ?? 0).toBe(avant.crits);
    expect(H).not.toHaveProperty('deces');
    expect(H.outOfRencontre).toBeFalsy();
    expect(s.journal.slice(j0), 'EXACTEMENT le Point de Destin sacrifié et la réserve de Chance qu’il réduit (l.7), nommés par son option').toEqual([
      { sorte: 'fait', fait: { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fate', valeur: -1, total: avant.fate - 1 }, nom: nomDe(H), source: { libelle: tr('journal.destin.eviter') } },
      { sorte: 'fait', fait: { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fortune', valeur: -1, total: avant.fate - 1 }, nom: nomDe(H), source: { libelle: tr('journal.destin.eviter') } },
    ]);
  });

  it('« Meurs un autre jour » (l.31) : mis KO, Inconscient, vivant, un Destin de moins, aucune rencontre à quitter', () => {
    const { banc, H, avant } = coupLetalHorsBataille();
    const groupe = banc.getState().party;
    const dit = banc.getState().journal.length;
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    const s = banc.getState();
    expect(s.party).not.toBe(groupe);
    expect(s.pendingFateSave).toBeNull();
    expect(H.fate).toBe(avant.fate - 1);
    expect(hasCondition(H, COND.inconscient)).toBe(true);
    expect(H.dead).toBeFalsy();
    expect(H).not.toHaveProperty('deces');
    expect(H.outOfRencontre).toBeFalsy();
    expect(H.exitReason).toBeUndefined();
    expect(faitsDe(s.journal.slice(dit))).toEqual([
      { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fate', valeur: -1, total: avant.fate - 1 },
      { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fortune', valeur: -1, total: avant.fate - 1 },
      { genre: 'etat', cible: H.id, camp: 'groupe', id: COND.inconscient, valeur: 1 },
      { genre: 'avantage', cible: H.id, camp: 'groupe', unite: 'avantage', valeur: -1, total: 0 },
    ]);
  });

  it('accepter le sort (l.29) : cause du décès conservée, le Destin intact', () => {
    const { banc, H, assaillantId, avant } = coupLetalHorsBataille();
    const groupe = banc.getState().party;
    const dit = banc.getState().journal.length;
    banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
    const s = banc.getState();
    expect(s.party).not.toBe(groupe);
    expect(s.pendingFateSave).toBeNull();
    expect(H.fate).toBe(avant.fate);
    expect(H.dead).toBe(true);
    expect(s.party.find((h) => h.id === H.id)).toMatchObject({
      deces: { genre: 'coup', assaillantId },
    });
    expect(H.outOfRencontre).toBeFalsy();
    expect(faitsDe(s.journal.slice(dit)), 'EXACTEMENT la mort, par le coup').toEqual([{ genre: 'mort', cible: H.id, camp: 'groupe', cause: 'coup', valeur: -1 }]);
  });

  it('ce qui suit la mort dans le même flux attend le choix, et se joue une fois', () => {
    const { banc, H } = horsBataille(testScene());
    const ops = (...liste: unknown[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: H.id, ops: liste } });
    lesDesA(10, 100, () => {
      runFlow(banc.getState, banc.setState, { kind: 'sequence', etapes: [ops({ op: 'wounds', amount: 40, ignoreTB: true, ignoreAP: true }), ops({ op: 'corruption', amount: 1 })] } as never, 'mort suivie');
      for (let i = 0; i < 9 && !banc.getState().pendingFateSave; i++) avanceEtapeCascade(banc.getState);
    });
    expect([banc.getState().pendingFateSave?.heroId, H.corruption ?? 0]).toEqual([H.id, 0]);
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    draineCascade(banc.getState);
    expect([banc.getState().pendingFateSave, H.corruption ?? 0]).toEqual([null, 1]);
  });
});
