import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { offresDeLActif } from './verbesDeLaBarre';
import { fenetreDeDefense } from './fenetreDeDefense';

import type { BattleState } from './etatDeBataille';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import type { Combatant } from '../engine/types';
import { combatValue } from '../engine/modeDeCombat';
import { skillBaseValue } from '../engine/skills';
import { skillAdvantageCap } from '../engine/skillCombatApps';
import { markAttacked } from '../engine/engagement';
import { voileDuLieu } from './meteoDuLieu';
import { refusDeLElanDeCompetence } from './visee';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { testAvec, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, monterLaDefense } from './defenseReactive.testkit';
import { emptyScene } from './monde/sceneNeuve';

const documents = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(documents);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

function combat(heroOver: Partial<Combatant> = {}) {
  const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 }, banc.getState().catalogue);
  H.fortune = 0; H.resolve = 0; H.resilience = 0; poserLElan(H, 0);
  Object.assign(H, heroOver);
  const E: Combatant = JSON.parse(JSON.stringify(H));
  E.id = 'enemy-0'; E.label = 'Brigand'; E.camp = 'ennemis'; E.fortune = 0; poserLElan(E, 0); E.psychState = [];
  const battle: BattleState = {
    combatants: [H, E], order: [H.id, E.id], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8) });
  return { H, E };
}

describe('Substitution sociale en défense LIVE (LDB 09 l.287)', () => {
  beforeEach(() => { banc.setState({ screen: 'campaign' }); });

  function setDefense(H: Combatant, E: Combatant) {
    monterLaDefense(banc.getState, banc.setState, {
      attackerId: E.id, defenderId: H.id, weapon: E.weapons[0], location: null,
      atk: { roll: 55, target: 40, base: 40, success: verdictFixe(false), sl: drFixe(-1), isDouble: false },
      mode: 'parade', suite: { mode: 'machine', coup: { passe: PASSE } },
    });
  }

  it('l’option sociale se RÉSOUT : base + libellé = la Compétence substituée', () => {
    const { H, E } = combat();
    H.skills.push({ id: 'intimidation', advances: 6 } as never);
    E.psychState = [{ type: 'peur', sourceId: H.id, indice: 2, calmeDR: 0 } as never]; // l'attaquant a peur de H
    seedBattleRng(1);
    setDefense(H, E);
    banc.getState().jetRegler('cascade', 'reaction', 'substituee:intimidation', idDeLaDefense(banc.getState()));
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    const dd = defenseEnCours(banc.getState())!.result!.defenderDetail!;
    expect(dd.mode).toBe('substituee');
    expect(dd.label).toBe('Intimidation');
    expect(dd.base).toBe(skillBaseValue(H, { skill: { id: 'intimidation' } }, cat));
  });

  it('l’offre et le jet de substitution lisent la même caractéristique sous le catalogue privé', () => {
    const catalogue = catalogueDeTest({ ...documents, regles: { 'test-intimidation-carac': 'FM' } });
    banc.recomposer(catalogue);
    const { H, E } = combat();
    H.characteristics.force = 30;
    H.characteristics['force-mentale'] = 60;
    H.skills = [{ id: 'intimidation', characteristic: 'force', advances: 6 }];
    E.psychState = [{ type: 'peur', sourceId: H.id, indice: 2, calmeDR: 0 } as never];
    seedBattleRng(1);
    setDefense(H, E);

    const fenetre = fenetreDeDefense(banc.getState())!;
    expect(fenetre.reaction?.options.find((option) => option.valeur === 'substituee:intimidation')?.cible).toBe(66);
    banc.getState().jetRegler('cascade', 'reaction', 'substituee:intimidation', idDeLaDefense(banc.getState()));
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    expect(defenseEnCours(banc.getState())?.result?.defenderDetail?.base).toBe(66);
  });

  it('la substitution NE casse PAS la Parade (Corps à corps intact)', () => {
    const { H, E } = combat();
    H.skills.push({ id: 'intimidation', advances: 6 } as never);
    E.psychState = [{ type: 'peur', sourceId: H.id, indice: 2, calmeDR: 0 } as never];
    seedBattleRng(1);
    setDefense(H, E);
    banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    const dd = defenseEnCours(banc.getState())!.result!.defenderDetail!;
    expect(dd.mode).toBe('parade');
    expect(dd.base).toBe(combatValue(H, 'melee', H.weapons[0]));
  });
});

describe('Cumuler l’Avantage par une Compétence LIVE (LDB 09 l.303-306)', () => {
  beforeEach(() => { banc.setState({ screen: 'campaign' }); });

  it('Intuition réussie → +1 Avantage (plafonné au Bonus d’Int) et Action consommée', () => {
    const { H } = combat();
    const cap = skillAdvantageCap(H, 'intuition', cat); // = Bonus d'Intelligence, > 0 (Intuition possédée)
    expect(cap).toBeGreaterThan(0);
    banc.getState().gagnerLAvantage('intuition');
    const pt = testOuvert(banc.getState())!;
    expect(pt.combatAdvantage).toEqual({ combatantId: H.id, cap });
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 5, success: verdictFixe(true), sl: drFixe(2) }) });
    banc.getState().jetValider('cascade');
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.advantage).toBe(1);
    expect(b.acted).toBe(true);
  });

  it('Intuition ratée → aucun gain, mais l’Action est tout de même consommée', () => {
    const { H } = combat();
    banc.getState().gagnerLAvantage('intuition');
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 99, success: verdictFixe(false), sl: drFixe(-3) }) });
    banc.getState().jetValider('cascade');
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === H.id)!.advantage).toBe(0);
    expect(b.acted).toBe(true);
  });

  it('déjà au plafond de la méthode → l’action ne s’ouvre pas', () => {
    const { H } = combat();
    poserLElan(H, skillAdvantageCap(H, 'intuition', cat)); // = Bonus d'Int (plafond de la méthode)
    banc.getState().gagnerLAvantage('intuition');
    expect(testOuvert(banc.getState())).toBeNull();
  });

  describe('le renfort des tours suivants (LDB 09 l.306, l.417, l.491)', () => {
    const gagner = (id: string) => {
      banc.getState().gagnerLAvantage(id);
      if (!testOuvert(banc.getState())) return false;
      banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 5, success: verdictFixe(true), sl: drFixe(2) }) });
      banc.getState().jetValider('cascade');
      return true;
    };
    const enPlace = (skill?: string) => {
      const { H, E } = combat({ pos: { x: 1, y: 1 }, ...(skill ? { skills: [{ id: skill, characteristic: 'intelligence', advances: 6 }] } : {}) } as Partial<Combatant>);
      E.pos = { x: 4, y: 1 };
      banc.setState((s) => ({ battle: { ...s.battle! } }));
      return { H, E };
    };
    const refus = (id: string) => {
      const s = banc.getState(), b = s.battle!, c = b.combatants[0];
      return refusDeLElanDeCompetence(b, s.scene, () => voileDuLieu(s, c), c, id, cat);
    };
    const rouvrir = () => banc.setState((s) => ({ battle: { ...s.battle!, acted: false } }));

    it('un premier gain ne demande rien ; ensuite une attaque reçue l’interrompt', () => {
      const { H, E } = enPlace();
      markAttacked(E, H);
      expect([refus('intuition'), gagner('intuition')]).toEqual([null, true]);
      rouvrir();
      expect(refus('intuition')).toBeNull();
      markAttacked(E, H);
      expect([refus('intuition'), gagner('intuition')]).toEqual([{ motif: 'observationInterrompue' }, false]);
    });
    it('il lui faut un adversaire en vue', () => {
      const { E } = enPlace();
      expect(gagner('intuition')).toBe(true);
      rouvrir();
      E.pos = undefined;
      banc.setState((s) => ({ battle: { ...s.battle! } }));
      expect([refus('intuition'), gagner('intuition')]).toEqual([{ motif: 'noObservedTarget' }, false]);
    });
    it('la Prière se poursuit malgré l’attaque', () => {
      const { H, E } = enPlace('priere');
      expect(gagner('priere')).toBe(true);
      rouvrir();
      markAttacked(E, H);
      expect([H.observation, refus('priere')]).toEqual(['interrompue', null]);
    });
  });

  it('Compétence sans application « Avantage » (Corps à corps) → aucune action ouverte', () => {
    combat();
    banc.getState().gagnerLAvantage('corps-a-corps');
    expect(testOuvert(banc.getState())).toBeNull();
  });
});

/** LDB 09 l.303-306 ; CRB 020 l.147-213 ; #6168 */
describe('Cumuler l’Avantage par une Compétence suit le cœur de la partie', () => {
  beforeEach(() => { banc.setState({ screen: 'campaign' }); });

  /** Les offres de l'action `avantage` à l'actif `H`, sous le catalogue du banc. */
  const offresDAvantage = (H: Combatant) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: H, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s })
      .filter((o) => o.actionId === 'avantage').map((o) => o.porteurId);
  };

  it('sous cœur 4e, Intuition s’offre et ouvre son Test d’Avantage', () => {
    const { H } = combat();
    expect(offresDAvantage(H)).toContain('intuition');
    banc.getState().gagnerLAvantage('intuition');
    expect(testOuvert(banc.getState())?.combatAdvantage?.combatantId).toBe(H.id);
  });

  it('sous cœur 5e, aucune Compétence ne s’offre ni n’ouvre de Test d’Avantage', () => {
    banc.recomposer(composer(bibliothequeDe(cat), { regles: {}, coeur: '5e' }));
    const { H } = combat();
    expect(offresDAvantage(H)).toEqual([]);
    for (const id of ['intuition', 'savoir', 'survie-en-exterieur', 'priere']) {
      banc.getState().gagnerLAvantage(id);
      expect(testOuvert(banc.getState()), id).toBeNull();
    }
  });
});
