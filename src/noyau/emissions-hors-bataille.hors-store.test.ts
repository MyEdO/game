/**
 * Les émissions du coup encaissé hors bataille (#3984) : le flux EXISTANT `applyAttackResult`, `battle` nul, émet sur le
 * bus (`emitCombatEvent`) ; les triggers de DONNÉES des entités y jouent, la mise hors de combat au balayage de fin de
 * verbe de la partie (`appeler`, #5347). `.claude/rules/moteur-et-flux.md:13`.
 */
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { ENTREES_DU_BANC } from './banc.testkit';
import { BANNI_A_ZERO, poserLesTraitsDuBannissement } from './bannissement.testkit';
import { creerPartie } from './partie';
import { resolveRecoverTest } from './combat/recover';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { heroDuDuel } from './combatDeTest.testkit';
import { frapper, horsBataille } from './coupHorsBataille.testkit';
import { testScene } from '../scenes/scene.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { nomDe } from '../engine/nom';

afterEach(() => {
  vi.restoreAllMocks();
});

poserLesTraitsDuBannissement();

describe('émissions du coup encaissé hors bataille (#3984)', () => {
  it('arme Immobilisante (Fouet) : la touche pose Empêtré (`onHit`) : LDB 62 l.256', () => {
    const { banc, H, E } = horsBataille(testScene());
    const res = frapper(banc, E, H, [23, 95], armeDeTest('fouet'));
    expect(res.hit).toBe(true);
    expect(banc.getState().battle).toBeNull();
    expect(hasCondition(H, 'empetre')).toBe(true);
  });

  it('l’Empêtré posé par le Fouet a l’assaillant pour source : le Test opposé pour se libérer la nomme : LDB 16 l.66 ; #5347', () => {
    const { banc, H, E } = horsBataille(testScene());
    frapper(banc, E, H, [23, 95], armeDeTest('fouet'));
    expect(H.conditions.find((c) => c.id === 'empetre')?.pionsLies?.[0].entrave?.sourceId).toBe(E.id);
    expect(resolveRecoverTest(H, 'empetre', { combatants: [E] })?.opposition?.label).toBe(nomDe(E));
  });

  it('Venin : la touche qui blesse pose Empoisonné (`onHit`) : LDB 85 l.425', () => {
    const { banc, H, E } = horsBataille(testScene());
    E.traits = [...(E.traits ?? []), { id: 'venin' }];
    const res = frapper(banc, E, H, [23, 95]);
    expect(res.hit && !!res.woundsLost).toBe(true);
    expect(hasCondition(H, 'empoisonne')).toBe(true);
  });

  it('porteur d’un retrait du jeu réduit à 0 PB et Inconscient par un verbe de la partie : banni (`onZeroWounds`) : LDB 85 l.98', () => {
    const { banc, H } = horsBataille(testScene());
    const demon = heroDuDuel();
    demon.id = 'demon';
    demon.label = 'Démon';
    demon.traits = [...(demon.traits ?? []), { id: BANNI_A_ZERO }];
    banc.setState({ party: [H, demon] });
    const partie = creerPartie(banc.getState(), ENTREES_DU_BANC);
    onTestFinished(() => partie.fermer());
    const effet = { type: 'ops', on: 'heros', heroId: demon.id, ops: [{ op: 'reduceToZero' }, { op: 'condition', id: { id: 'inconscient' } }] } as Effect;
    const { journal, refus } = partie.jouerLeFlowDeScene({ flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet }] } });
    expect(refus).toBeUndefined();
    const s = partie.etat();
    expect(s.battle).toBeNull();
    expect(s.party.find((c) => c.id === demon.id)).toMatchObject({ dead: true, deces: { genre: 'bannissement' } });
    expect(journal.flatMap((l) => (l.de === 'journal' && l.entree.sorte === 'fait' && l.entree.fait.genre === 'mort' ? [l.entree] : []))).toEqual([
      { sorte: 'fait', nom: 'Démon', fait: { genre: 'mort', cible: 'demon', camp: 'groupe', cause: 'bannissement', valeur: -1 } },
    ]);
  });
});
