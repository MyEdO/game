/**
 * L13 — Redirections (LDB 42/47) :
 *  - Martyr : « Vous recevez tous les Dégâts subis en principe par vos cibles […] votre BE est
 *    doublé pour le calcul des PB subis à cause de ces Dégâts. »
 *  - Attaques en chaîne : « S'il réduit la cible à 0 Blessure, il rebondit […] max BFM fois. »
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { applyAttackResult } from './combat/toucheDuCoup';
import { createHero } from '../engine/character';
import { findSpellById } from '../data';
import { testScene } from '../scenes/scene.testkit';
import type { Weapon } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import type { CastResult } from '../engine/magic';
import type { MissileResult } from '../engine/testDeMagie';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe } from '../engine/tests.testkit';
import { nomDe } from '../engine/nom';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('L13 — redirections', () => {
  function setup() {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const P = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'P', seed: 2 });
    banc.setState({ party: [H, P] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.getState().ensemencerLeTirage(7);
    const b = banc.getState().battle!;
    const hero = b.combatants.find((c) => c.label === 'H')!;
    const priest = b.combatants.find((c) => c.label === 'P')!;
    const foes = b.combatants.filter((c) => c.camp === 'ennemis');
    hero.pos = { x: 10, y: 10 };
    priest.pos = { x: 9, y: 10 };
    foes.forEach((f, i) => { f.pos = { x: 11 + i, y: 10 }; });
    return { hero, priest, foes };
  }

  it('Martyr : le prêtre encaisse les Dégâts bruts à 2×BE, la cible ne perd rien', () => {
    const { hero, priest, foes } = setup();
    const E = foes[0];
    hero.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: priest.id, ajoutAuBE: { bonusOf: 'endurance' } } }];
    priest.characteristics.endurance = 30; // BE 3 → doublé 6
    priest.armour.corps = 0;
    poserLesBlessures(priest, blessuresDeBase(12, 12, priest));
    const heroBefore = hero.wounds.current;
    const res = { hit: true, damage: 10, woundsLost: 7, location: 'corps', critical: false, issue: TOUCHE_DE_TEST } as unknown as AttackResult;
    const weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
    applyAttackResult(banc.getState, banc.setState, E, hero, weapon, res, { suite: { passe: PASSE } });
    expect(hero.wounds.current).toBe(heroBefore); // la cible reste indemne (dégâts renvoyés au Martyr)
    expect(priest.wounds.current).toBe(12 - Math.max(0, 10 - 6)); // 10 bruts − 2×BE(3) = 4
  });

  it('Attaques en chaîne : la cible tombe à 0 → le Projectile rebondit sur l’ennemi voisin', () => {
    const { hero, foes } = setup();
    const E1 = foes[0]; // cible principale, mourante
    const E2 = foes[1]; // voisin — receveur du rebond
    if (!E2) return; // garde : la rencontre doit fournir ≥ 2 ennemis
    hero.characteristics['force-mentale'] = 40; // BFM 4 → 4 rebonds max, saut 4 m
    hero.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 });
    poserLesBlessures(E1, blessuresDeBase(8, 1, E1));
    E2.pos = { x: 12, y: 10 }; // à 1 case d'E1 (11,10)
    const e2Before = E2.wounds.current;
    const res: CastResult & Partial<MissileResult> = {
      cast: true, roll: 30, target: 70, sl: drFixe(2), isCritical: false, isFumble: false,
      hit: true, woundsLost: 5, damage: 10, location: 'corps', defenderDefeated: false, issue: { ...TOUCHE_DE_TEST, sort: { id: 'attaques-en-chaine' } },
    };
    applyCast(banc.getState, banc.setState, PASSE, hero, [E1], findSpellById('attaques-en-chaine')!, res, true);
    const etapes = banc.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'etapeDuSort' ? [e.etape] : []));
    expect(E1.wounds.current).toBe(0);
    expect(etapes[0], 'LDB 47 l.338').toEqual({ etape: 'rebond', sort: { id: 'attaques-en-chaine' }, cible: { id: E2.id, nom: nomDe(E2) } });
    expect(E2.wounds.current).toBeLessThan(e2Before); // le rebond a frappé
  });
});
