/**
 * Les effets actifs d'une bête possédée et l'état qu'ils accordent la suivent d'une rencontre à l'autre et expirent à
 * l'horloge hors combat, comme ceux d'un héros (#4804, « Comme un héros » ; `REPORT_DE_COMBATTANT`). LDB 46 l.93 ;
 * CRB 070 l.27 ; #6159
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { finalizeBattle } from './combatFlow';
import { testScene } from '../scenes/test-fixture';
import { betesHorsRencontre, inBattleId } from './monde/combatants';
import { projeterLaBete } from './monde/spawn';
import { beteDeTest, catalogueDeLaBete, TRAIT_ARME_DE_LA_FIXTURE } from './monde/beteDeTest.testkit';

describe('effets actifs d’une bête possédée hors rencontre (#6159)', () => {
  it('un Trait accordé pendant le combat revient à la rencontre suivante, puis expire à l’horloge', () => {
    const catalogue = catalogueDeLaBete();
    const banc = ouvrirLeBanc({ catalogue });
    const { getState: get, setState: set } = banc;
    const w = combattantDeTest({ id: 'w', label: 'W', kind: 'heros' });
    const p = beteDeTest(w.id);
    set({ party: [w] });
    get().lancerLaScene(testScene());
    set({ possessions: [p] });
    get().lancerLeCombat('enc-mutants');
    const enCombat = inBattleId(get().battle!, p.uid)!;
    applyOps(enCombat, [{ op: 'grantTrait', trait: { id: TRAIT_ARME_DE_LA_FIXTURE, value: 5 } }], {
      auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Effet de la fixture', defaultUntilTime: get().gameTime + 60, catalogue,
    });
    finalizeBattle(get, set);
    set({ battle: null });

    const ids = (c: Combatant) => (c.traits ?? []).map((t) => t.id);
    const accorde = (c: Combatant) => ({
      effet: c.activeEffects?.some((e) => e.grantedTrait?.id === TRAIT_ARME_DE_LA_FIXTURE), trait: ids(c).includes(TRAIT_ARME_DE_LA_FIXTURE),
    });
    const auRepos = () => betesHorsRencontre(get()).find((c) => c.id === p.uid)!;
    expect(accorde(auRepos()), 'hors rencontre').toEqual({ effet: true, trait: true });

    get().lancerLeCombat('enc-mutants');
    expect(accorde(inBattleId(get().battle!, p.uid)!), 'à la rencontre suivante').toEqual({ effet: true, trait: true });
    finalizeBattle(get, set);
    set({ battle: null });

    get().avancerLHorloge(61);
    const possession = get().possessions.find((x) => x.uid === p.uid);
    expect(possession?.nature === 'bete' && possession.corps?.activeEffects, 'l’effet a expiré').toBeFalsy();
    expect(ids(auRepos())).toEqual(ids(projeterLaBete(beteDeTest(w.id), undefined, catalogue)));
  });
});
