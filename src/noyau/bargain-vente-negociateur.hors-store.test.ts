import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { imposerLesD100 } from './battleRng.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { setRule } from '../engine/policy';
import { emptyScene } from './monde/scene';
import { testValue } from '../engine/skills';
import { faitDePrix } from '../engine/faits';
import type { Combatant, SkillInstance } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #2547 — Marchandage de VENTE gagné par un Négociateur, par la couture du jeu (`marchand.marchander` →
 * `jetLancer('marchandage')` → `jetValider('marchandage')`) : LDB 59 l.54, LDB 10 l.818 ; arbitrage #2547 (2026-10-09).
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Meneur Négociateur à exactement 80 en Marchandage. */
function negociateur(): Combatant {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.talents = [...h.talents.filter((t) => t.talentId !== 'negociateur'), { talentId: 'negociateur', times: 1 }];
  h.skills = h.skills.filter((s) => s.id !== 'marchandage');
  h.skills.push({ id: 'marchandage', advances: 0 } as SkillInstance);
  h.skills[h.skills.length - 1].advances = 80 - testValue(h, { skill: { id: 'marchandage' } });
  return h;
}

/** Ouvre l'armurier ambulant (Marchandage 45) et marchande la VENTE, d100 imposés (joueur, marchand). */
function marchanderLaVente(joueur: number, marchand: number): void {
  const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  set({ party: [negociateur()], scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null, pendingBargain: null } as never);
  get().ouvrirLeMarchand('pnj');
  get().fenetreChoisir('marchand', 'marchander', 'vente');
  imposerLesD100(joueur, marchand);
  get().jetLancer('marchandage');
}

describe('#2547 — vente marchandée par un Négociateur (LDB 59 l.54, LDB 10 l.818)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));
  afterEach(() => { vi.restoreAllMocks(); });

  it('gagnée sans Stupéfiant : ½ du listé, +10 % — le prix journalisé et l’issue retenue', () => {
    marchanderLaVente(70, 40); // 70 sur 80 → DR 1 ; 40 sur 45 → DR 0
    const pb = get().pendingBargain!;
    expect(pb.negotiator).toBe(true);
    expect(pb.result!.attackerWins).toBe(true);
    const j0 = get().journal.length;
    get().jetValider('marchandage');
    expect(get().journal.slice(j0).map((e) => (e.sorte === 'fait' ? e.fait : e))).toEqual([faitDePrix(get().party[0], 120, 'vente')]);
    expect(get().merchant!.bargainSell).toMatchObject({ won: true, negotiator: true });
  });

  it('gagnée de 6 DR ou plus : ½ du listé, +20 %', () => {
    marchanderLaVente(5, 95); // 5 sur 80 → DR 7 ; 95 sur 45 → DR −5
    expect(get().pendingBargain!.result!.netSL).toBeGreaterThanOrEqual(6);
    const j0 = get().journal.length;
    get().jetValider('marchandage');
    expect(get().journal.slice(j0).map((e) => (e.sorte === 'fait' ? e.fait : e))).toEqual([faitDePrix(get().party[0], 140, 'vente')]);
  });
});
