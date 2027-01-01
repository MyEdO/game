import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { stacks } from '../engine/pionsDEtat';
import { removeSurgicalTrauma } from '../engine/trauma';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Trauma } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { nomDe } from '../engine/nom';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #190 — Réouverture (LDB 18 / AA 42-46) : tant qu'une plaie critique n'est pas recousue par Chirurgie,
 * chaque nouveau Dégât à la MÊME Localisation octroie ses États Hémorragique. Le déclencheur vit au point
 * d'application des Dégâts localisés d'une attaque (`applyAttackResult`) : ici on POSE la plaie
 * (`bleedOnReinjury`) puis on frappe la localisation pour observer les États ajoutés (le coup fondateur
 * du critique est stampé APRÈS son propre Dégât, il ne se déclenche donc pas lui-même — testé au moteur).
 */
describe('#190 — réouverture par Dégât localisé au point d’application (applyAttackResult)', () => {
  beforeEach(() => {
    banc.setState({ battle: null });
  });

  function setup(gate: Trauma) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    poserLesBlessures(H, blessuresDeBase(20, 20, H)); // grande réserve : pas de mort ni Critique d'overkill
    H.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 } as never;
    H.traumas = [gate];
    banc.setState({ battle: { ...banc.getState().battle! } });
    return { H, E };
  }

  /** Touche NON-critique, sans overkill, à la localisation `loc` (2 PB perdus). */
  const hit = (loc: string): AttackResult => (naitreLaTouche({
    attackerRoll: 40, netSL: 1, location: loc as never, damage: 2, woundsLost: 2,
    critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'gardee'));

  it('nouveau Dégât à la MÊME Localisation → +N États Hémorragique', () => {
    const { H, E } = setup({ uid: 't1', label: 'Dégâts artériels', location: 'corps', bleedOnReinjury: 2, needsSurgery: true });
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], hit('corps'), { suite: { passe: PASSE } });
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(stacks(h, 'hemorragique')).toBe(2);
    const hemorragies = banc.getState().battle!.log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === 'etat' && e.entree.fait.id === 'hemorragique' ? [e.entree] : []));
    expect(hemorragies, 'la plaie rouverte dit ses pions par leur fait').toEqual([
      { sorte: 'fait', nom: nomDe(h), fait: { genre: 'etat', cible: H.id, camp: 'groupe', id: 'hemorragique', valeur: 2 } },
    ]);
  });

  it('Dégât à une AUTRE Localisation → aucun État Hémorragique', () => {
    const { H, E } = setup({ uid: 't2', label: 'Dégâts artériels', location: 'corps', bleedOnReinjury: 2, needsSurgery: true });
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], hit('brasD'), { suite: { passe: PASSE } });
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(stacks(h, 'hemorragique')).toBe(0);
  });

  it('après Chirurgie (plaie retirée) → un nouveau Dégât à la Localisation ne rouvre plus rien', () => {
    const { H, E } = setup({ uid: 't3', label: 'Cuisse lacérée', location: 'jambeD', bleedOnReinjury: 1, needsSurgery: true });
    H.criticalWounds = 1;
    removeSurgicalTrauma(H, 't3');
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], hit('jambeD'), { suite: { passe: PASSE } });
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(stacks(h, 'hemorragique')).toBe(0);
  });
});
