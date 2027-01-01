import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { marchanderChezLeMarchand, validerLeMarchandage } from './cargaison.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { setRule } from '../engine/policy';
import { testValue } from '../engine/skills';
import { faitDePrix } from '../engine/faits';
import type { Combatant, SkillInstance } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #2547 — Marchandage de VENTE gagné par un Négociateur, par la couture du jeu (`marchand.marchander` → l'étape de
 * Marchandage de la cascade → `jetValider('cascade')`) : LDB 59 l.54, LDB 10 l.814 ; arbitrage #2547 (2026-10-09).
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const reprendre = () => { banc.reprendreLesEnAttente(); };

/** Meneur Négociateur à exactement 80 en Marchandage. */
function negociateur(): Combatant {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.talents = [...h.talents.filter((t) => t.talentId !== 'negociateur'), { talentId: 'negociateur', times: 1 }];
  h.skills = h.skills.filter((s) => s.id !== 'marchandage');
  h.skills.push({ id: 'marchandage', advances: 0 } as SkillInstance);
  h.skills[h.skills.length - 1].advances = 80 - testValue(h, { skill: { id: 'marchandage' } });
  return h;
}

/** Ouvre l'armurier ambulant (Marchandage 45) et marchande la VENTE, d100 imposés (joueur, marchand) ; rend les faits de
 *  prix que le journal reçoit. */
function marchanderLaVente(joueur: number, marchand: number) {
  const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  set({ party: [negociateur()], scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null } as never);
  get().ouvrirLeMarchand('pnj');
  marchanderChezLeMarchand(get, 'vente', marchand);
  return validerLeMarchandage(get, reprendre, joueur).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait] : []));
}

describe('#2547 — vente marchandée par un Négociateur (LDB 59 l.54, LDB 10 l.814)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('gagnée sans Stupéfiant : ½ du listé, +10 % — le prix journalisé et l’issue retenue', () => {
    expect(marchanderLaVente(70, 40)).toEqual([faitDePrix(get().party[0], 120, 'vente')]); // 70 sur 80 → DR 1 ; 40 sur 45 → DR 0
    expect(get().merchant!.bargainSell).toMatchObject({ won: true, negotiator: true });
  });

  it('gagnée de 6 DR ou plus : ½ du listé, +20 %', () => {
    expect(marchanderLaVente(5, 95)).toEqual([faitDePrix(get().party[0], 140, 'vente')]); // 5 sur 80 → DR 7 ; 95 sur 45 → DR −5
    expect(get().merchant!.bargainSell!.drNet).toBeGreaterThanOrEqual(6);
  });
});
