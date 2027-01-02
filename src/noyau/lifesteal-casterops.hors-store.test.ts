import { projeterLesEtats } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { herosDeScenario, groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { findSpellById } from '../data';
import { applyOps } from '../engine/ops';
import type { CastResult } from '../engine/magic';
import type { MissileResult } from '../engine/testDeMagie';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Champs de SpellSpec B4 : `lifeSteal` (Projectile drainant — le lanceur récupère une fraction des
 * Blessures infligées), `casterOps` (effets sur le LANCEUR — Vol de vie retire son Exténué) et la
 * zone de soin récurrente (`op:'heal'` appliqué par `applyOps` — Sang de la Terre).
 */
const ok = (sl: number): CastResult => ({ cast: true, roll: 21, target: 70, sl: drFixe(sl), isCritical: false, isFumble: false });

beforeEach(() => {
  banc.getState().ensemencerLeTirage(7);
});

describe('Vol de vie — lifeSteal + casterOps', () => {
  it('le lanceur draine ⌈dégâts/2⌉ Blessures et perd son propre État Exténué', () => {
    const [w, cible] = groupeDeScenario(idsDeTest, ['sorcier', 'soldat']);
    poserLesBlessures(w, { ...w.wounds, current: w.wounds.max - 6 });
    projeterLesEtats(w, [{ id: 'extenue', value: 1 }]);
    banc.setState({ party: [w, cible] as Combatant[] });
    const res: CastResult & Partial<MissileResult> = { ...ok(2), hit: true, location: 'corps', damage: 7, woundsLost: 5, defenderDefeated: false, issue: TOUCHE_DE_TEST };
    const before = w.wounds.current;
    applyCast(banc.getState, banc.setState, PASSE, w, [cible], findSpellById('vol-de-vie')!, res, true);
    const wAfter = banc.getState().party.find((h) => h.id === w.id)!;
    expect(wAfter.wounds.current).toBe(before + Math.ceil(5 / 2)); // vol de vie : +3
    expect(wAfter.conditions.find((c) => c.id === 'extenue')).toBeUndefined(); // casterOps a purgé l'Exténué du lanceur
  });
});

describe('Caresse de Laniph — lifeSteal ⌊dégâts/2⌋', () => {
  it('le lanceur récupère la moitié (arrondie au plancher) des Blessures infligées', () => {
    const [w, cible] = groupeDeScenario(idsDeTest, ['sorcier', 'soldat']);
    poserLesBlessures(w, { ...w.wounds, current: w.wounds.max - 4 });
    banc.setState({ party: [w, cible] as Combatant[] });
    const res: CastResult & Partial<MissileResult> = { ...ok(1), hit: true, location: 'corps', damage: 6, woundsLost: 5, defenderDefeated: false, issue: TOUCHE_DE_TEST };
    const before = w.wounds.current;
    applyCast(banc.getState, banc.setState, PASSE, w, [cible], findSpellById('caresse-de-laniph')!, res, true);
    expect(banc.getState().party.find((h) => h.id === w.id)!.wounds.current).toBe(before + Math.floor(5 / 2)); // +2
  });
});

describe('zone de soin (op:heal) — Sang de la Terre', () => {
  it('rend (BFM) Blessures à qui stationne dans la zone, sans dépasser le max', () => {
    const caster = herosDeScenario(idsDeTest, 'sorcier'); // BFM connu via ses caracs
    const victim = blessuresSurLeProfil({ ...caster, id: 'v', label: 'V', wounds: blessuresDeBase(30, 5) }) as Combatant;
    const bfm = Math.floor(caster.characteristics['force-mentale'] / 10);
    const log = applyOps(victim, [{ op: 'heal', amount: { bonusOf: 'force-mentale' } }], { auteurId: caster.id, idNeuf: idsDeTest, caster, label: 'Sang de la Terre' });
    expect(victim.wounds.current).toBe(5 + bfm);
    expect(faitsDe(log)).toContainEqual(expect.objectContaining({ genre: 'blessures', cible: 'v', valeur: bfm }));
  });
});
