/**
 * Les pertes du combat à l'écran de victoire (`BattleState.pertes`, `pertesDuCombat`) : par membre touché, dans
 * l'ordre du groupe, sa mort, sa mise hors de combat, ses critiques et ses séquelles reçus pendant la bataille. #5742
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant, Trauma } from '../engine/types';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

const FICHE = 'main-bras-ampute';
const sequelle = (uid: string, traumaId?: string): Trauma => ({ uid, label: `Séquelle ${uid}`, location: 'tete', traumaId });

describe('#5742 — les pertes de la victoire', () => {
  it('une entrée par membre touché, dans l’ordre du groupe ; un critique d’avant la bataille n’en est pas une, ni la séquelle sans fiche d’un critique déjà compté', () => {
    const banc = ouvrirLeBanc({ desFixes: true });
    const membre = (id: string, over: Partial<Combatant> = {}) => combattantDeTest({ id, label: id, camp: 'groupe', ...over });
    const avant = { critEntriesSuffered: ['critique-ancien'], traumas: [sequelle('t-ancienne', FICHE)] };
    const groupe = [membre('tombe'), membre('blesse', avant), membre('assomme'), membre('epargne', avant)];
    // L'état de fin de bataille, posé sur les combattants que `finalizeBattle` reporte au groupe.
    const enBataille: Combatant[] = [
      { ...structuredClone(groupe[0]), dead: true },
      { ...structuredClone(groupe[1]), critEntriesSuffered: ['critique-ancien', 'critique-a', 'critique-a'], traumas: [sequelle('t-ancienne', FICHE), sequelle('t-neuve', FICHE), sequelle('t-du-critique')] },
      { ...structuredClone(groupe[2]), conditions: [{ id: COND.inconscient, value: 1 }] },
      structuredClone(groupe[3]),
      combattantDeTest({ id: 'vaincu', label: 'Vaincu', camp: 'ennemis', dead: true }),
    ];
    // Un héros d'une autre compagnie, dressé en adversaire : ses pertes sont celles du camp vaincu.
    const adverse = membre('adverse');
    enBataille.push({ ...structuredClone(adverse), camp: 'ennemis', dead: true, critEntriesSuffered: ['critique-a'] });
    const ordre = enBataille.map((c) => c.id);
    banc.setState({
      scene: emptyScene('arene', 12, 12),
      party: groupe,
      compagnies: [...banc.getState().compagnies, { id: 'bande-adverse', label: 'Bande adverse', reserve: [{ heros: adverse }], position: null } as never],
      battle: { combatants: enBataille, order: ordre, baseOrder: ordre, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
    });
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
    expect(banc.getState().battle?.pertes).toEqual({ groupe: [
      { heroId: 'tombe', pertes: [{ genre: 'mort' }] },
      { heroId: 'blesse', pertes: [{ genre: 'critique', critId: 'critique-a' }, { genre: 'critique', critId: 'critique-a' }, { genre: 'sequelle', traumaId: FICHE }] },
      { heroId: 'assomme', pertes: [{ genre: 'horsDeCombat' }] },
    ] });
  });
});
