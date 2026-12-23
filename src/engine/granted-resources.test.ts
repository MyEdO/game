import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import { endOfRound } from './conditions';
import { faitsDe } from './faits';
import type { Combatant } from './types';
import { desDuTest } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { issueDeMarge } from './issueDeTest';

/**
 * Op `gainResource` (LDB 47 — Signes d'Amul, Que la chance persiste, Maître du
 * Destin) : grant immédiat de Points de Chance/Destin, retirés à l'expiration de l'effet porteur
 * s'ils n'ont pas été dépensés (engine/grantedResources, même mécanique que les traits accordés).
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'X', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 35, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

describe('op gainResource', () => {
  it('gainResource : incrément immédiat + échelle au DR (perSL), sans effet si non temporaire', () => {
    const c = dummy({ fortune: 1 });
    applyOps(c, [{ op: 'gainResource', resource: 'fortune', amount: 1, perSL: { every: 2, amount: 1 } }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(4) }); // 1 + ⌊4/2⌋ = 3
    expect(c.fortune).toBe(4);
    expect(c.activeEffects ?? []).toHaveLength(0);
  });

  it('gainResource temporary : points NON dépensés retirés à l’expiration de fin de Round', () => {
    const c = dummy({ fortune: 2 });
    applyOps(c, [{ op: 'gainResource', resource: 'fortune', amount: 2, temporary: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: "Premier Signe d'Amul", defaultDurationRounds: 1 });
    expect(c.fortune).toBe(4);
    expect(c.activeEffects?.[0]?.grantedFortune).toBe(2);
    const retraits = faitsDe(endOfRound(c, desDuTest, idsDeTest).journal).filter((f) => f.genre === 'reserve'); // l'effet (1 Round) expire
    expect(retraits, 'le fait du retrait réel').toEqual([{ genre: 'reserve', cible: 'x', camp: 'groupe', champ: 'fortune', valeur: -2, total: 2 }]);
    expect(c.fortune).toBe(2);
    expect(c.activeEffects ?? []).toHaveLength(0);
  });

  it('gainResource temporary : ce qui a déjà été dépensé n’est pas re-déduit (plancher 0)', () => {
    const c = dummy({ fortune: 0 });
    applyOps(c, [{ op: 'gainResource', resource: 'fortune', amount: 2, temporary: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Signe', defaultDurationRounds: 1 });
    c.fortune = 0; // les 2 Points accordés ont été dépensés pendant le Round
    expect(faitsDe(endOfRound(c, desDuTest, idsDeTest).journal).filter((f) => f.genre === 'reserve'), 'rien à retirer, aucun fait').toEqual([]);
    expect(c.fortune).toBe(0);
  });

  it('gainResource temporary : un Point déjà dépensé sur deux, le retrait réel est d’un Point', () => {
    const c = dummy({ fortune: 0 });
    applyOps(c, [{ op: 'gainResource', resource: 'fortune', amount: 2, temporary: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Signe', defaultDurationRounds: 1 });
    c.fortune = 1;
    expect(faitsDe(endOfRound(c, desDuTest, idsDeTest).journal).filter((f) => f.genre === 'reserve')).toEqual([{ genre: 'reserve', cible: 'x', camp: 'groupe', champ: 'fortune', valeur: -1, total: 0 }]);
    expect(c.fortune).toBe(0);
  });

  it('gainResource temporary : +1 Destin retiré s’il n’est pas dépensé', () => {
    const c = dummy({ fate: 1 });
    applyOps(c, [{ op: 'gainResource', resource: 'fate', amount: 1, temporary: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: "Troisième Signe d'Amul", defaultDurationRounds: 1 });
    expect(c.fate).toBe(2);
    endOfRound(c, desDuTest, idsDeTest);
    expect(c.fate).toBe(1);
  });
});
