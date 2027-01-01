import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { nomDe } from '../engine/nom';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { naitreLaTouche } from '../engine/modeDeCombat';

const SYMPTOME = 'nausee-du-banc';

/** Un banc dont la bibliothèque porte un symptôme à la capacité `nausea`. */
function bancDeLaNausee() {
  const base = livreDe(catalogueDuBanc());
  const symptome = { id: SYMPTOME, type: 'symptoms', label: 'Haut-le-cœur du banc', source: { book: 'livre-de-base', page: 1 }, capabilities: { nausea: true } } as const;
  return ouvrirLeBanc({ catalogue: catalogueDeTest({ ...base, 'symptoms.json': [...(base['symptoms.json'] ?? []), symptome] }) });
}

describe('Nausée : l’Esquive ratée pose le Sonné, dit par son fait à la source du symptôme (LDB 20 l.188)', () => {
  it('le journal du coup dit EXACTEMENT un Sonné, à la source du symptôme', () => {
    const banc = bancDeLaNausee();
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    poserLesBlessures(H, blessuresDeBase(20, 20, H));
    H.diseases = [{ id: 'maladie-du-banc', phase: 'active', minutesLeft: 100, durationMinutes: 100, symptoms: [{ symptom: SYMPTOME }] }];
    banc.setState({ battle: { ...b } });
    const esquiveRatee: AttackResult = naitreLaTouche({
      attackerRoll: 40, netSL: 1, location: 'corps', damage: 2, woundsLost: 2,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
      defenderDetail: { label: 'Esquive', mode: 'esquive', success: false, roll: 80, target: 30, sl: -5, difficulty: 'intermediaire', mods: [] } as never,
    }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], esquiveRatee, { suite: { passe: PASSE } });
    const sonnes = banc.getState().battle!.log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === 'etat' && e.entree.fait.id === 'sonne' ? [e.entree] : []));
    expect(sonnes).toEqual([{
      sorte: 'fait', nom: nomDe(H), source: { entite: { kind: 'symptome', id: SYMPTOME } },
      fait: { genre: 'etat', cible: H.id, camp: 'groupe', id: 'sonne', valeur: 1 },
    }]);
  });

  it('chaque Esquive ratée en pose un de plus : un Sonné déjà porté ne l’empêche pas', () => {
    const banc = bancDeLaNausee();
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    poserLesBlessures(H, blessuresDeBase(20, 20, H));
    H.diseases = [{ id: 'maladie-du-banc', phase: 'active', minutesLeft: 100, durationMinutes: 100, symptoms: [{ symptom: SYMPTOME }] }];
    banc.setState({ battle: { ...b } });
    const esquiveRatee: AttackResult = naitreLaTouche({
      attackerRoll: 40, netSL: 1, location: 'corps', damage: 2, woundsLost: 2,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
      defenderDetail: { label: 'Esquive', mode: 'esquive', success: false, roll: 80, target: 30, sl: -5, difficulty: 'intermediaire', mods: [] } as never,
    }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], esquiveRatee, { suite: { passe: PASSE } });
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], esquiveRatee, { suite: { passe: PASSE } });
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.conditions.find((x) => x.id === 'sonne')?.value).toBe(2);
  });
});
