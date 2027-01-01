/** CRB 038 l.76+92 ; LDB 18 l.34 ; AA 46 l.7 ; ISS 14 l.31 ; #6164 */
import { describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import {
  deDAgonie,
  endOfRound,
  inDeathCondition,
  lireLeDeDAgonie,
  poserInconscientDeSaignement,
  tickDeath,
  tickDurations,
  purgerLesEtats,
  projeterLesEtats,
} from '../../engine/conditions';
import { poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { survivreParLeDestin } from '../../engine/fortune';
import { applyHealWounds } from '../../engine/healing';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { applyOps } from '../../engine/ops';
import type { OpsCtx } from '../../engine/ops/contexte';
import { carryOverState, entreeEnRencontre } from '../../engine/persistence';
import { cureCriticalWounds } from '../../engine/evolutionDesTraumas';
import { removeSurgicalTrauma } from '../../engine/trauma';
import type { Combatant } from '../../engine/types';
import { ouvrirLeBanc } from '../banc.testkit';
import { purgerLHorlogeAuRound } from '../entretien/horloge';
import { applyTriggeredEffects } from '../declenchement';
import { TAILLES_DU_BANC } from '../../engine/tailles.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { COND } from '../../engine/etatsNommes';

const livre = {
  'sizes.json': TAILLES_DU_BANC,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': [COND.inconscient, COND.hemorragique, 'munition-logee'].map((id) => ({
    id, type: 'etats' as const, label: id, nonCumulable: id === COND.inconscient, persistsAfterCombat: true,
    marqueCouleur: '#6a6a90', source: { book: 'livre-de-base', page: 1 },
  })),
} satisfies LivreDeTest;
const crb = composer(livre, { coeur: '5e', regles: {} });
const ldb = composer(livre, { coeur: '4e', regles: {} });
const aa = composer({ ...livre, ...AUX_ARMES_DE_TEST }, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
const blesse = (criticalWounds = 5, pb = 2) => blesseDeTest(pb, { camp: 'groupe', id: 'h', criticalWounds, characteristics: { endurance: 30 } });
const ctx = { catalogue: crb, auteurId: null, idNeuf: idsDeTest };
function assommer(c: Combatant, origine: Pick<OpsCtx, 'origineDuCoup' | 'source'> = { origineDuCoup: 'critique' }, catalogue: Catalogue = crb) {
  applyOps(c, [{ op: 'condition', id: { id: COND.inconscient } }], { ...ctx, ...origine, catalogue });
}

describe('Agonie à la pose d’Inconscient', () => {
  it.each(['onHit', 'onCrit'] as const)('le déclencheur %s engage le délai à PB positifs', (trigger) => {
    const banc = ouvrirLeBanc({ catalogue: crb });
    const victim = blesse();
    applyTriggeredEffects(banc.getState, combattantDeTest({ id: 'a' }), [{
      trigger, on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: COND.inconscient } }] } },
    }], trigger, { victim});
    expect(victim.roundsAvantMortParCritiques).toBe(3);
  });

  it('un sort fixe le BE à la pose, le gain de PB seul ne sauve pas et la lecture ne consomme aucun Round', () => {
    const c = blesse();
    assommer(c, { source: { kind: 'sort', id: 'sort-de-test' } });
    c.characteristics.endurance = 60;
    applyHealWounds(c, 1, [], { wake: false }, crb);
    expect(c.wounds.current).toBe(3);
    for (const reste of [3, 2, 1, 0]) {
      expect(c.roundsAvantMortParCritiques).toBe(reste);
      expect(inDeathCondition(c, crb)).toBe(reste === 0);
      expect(inDeathCondition(c, crb)).toBe(reste === 0);
      tickDeath(c, [], crb);
    }
    expect(inDeathCondition(c, crb)).toBe(true);
  });

  it('le saignement engage le délai, conservé en sortie puis en entrée de rencontre', () => {
    const c = blesse(4, 0);
    projeterLesEtats(c, [...c.conditions, { id: COND.hemorragique, value: 1 }]);
    poserInconscientDeSaignement(c, null, crb);
    tickDeath(c, [], crb);
    const sorti = { ...blesse(), ...carryOverState(c, [], crb) };
    expect(sorti.roundsAvantMortParCritiques).toBe(2);
    tickDeath(sorti, [], crb);
    const revenu = entreeEnRencontre(sorti, [], crb);
    expect(revenu.roundsAvantMortParCritiques).toBe(1);
    tickDeath(revenu, [], crb);
    expect(inDeathCondition(revenu, crb)).toBe(true);
  });

  it('un Inconscient ordinaire ou de prière ne suffit pas, même à zéro et au-dessus du seuil', () => {
    for (const cause of ['ordinaire', 'priere']) {
      const c = blesse(4, 0);
      if (cause === 'ordinaire') poserLEtat(c, COND.inconscient, 1, crb, { auteur: null });
      else assommer(c, { source: { kind: 'priere', id: 'priere-de-test' } });
      for (let i = 0; i < 4; i++) tickDeath(c, [], crb);
      expect(inDeathCondition(c, crb)).toBe(false);
    }
  });

  it('le seuil est strict à la pose, un critique ultérieur ne réarme pas un pion déjà porté', () => {
    const c = blesse(3, 0);
    assommer(c);
    c.criticalWounds = 4;
    assommer(c);
    tickDeath(c, [], crb);
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
    retirerLEtat(c, COND.inconscient, 1, crb);
    assommer(c);
    tickDeath(c, [], crb);
    assommer(c);
    expect(c.roundsAvantMortParCritiques).toBe(2);
    purgerLesEtats(c, (x) => x.id === COND.inconscient, crb);
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
    assommer(c);
    retirerLEtat(c, COND.inconscient, 1, crb);
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
  });

  it.each(['convalescence', 'chirurgie'])('un seul critique guéri (%s) interrompt malgré le seuil et un nouveau critique dans le Round', (soin) => {
    const c = blesse();
    c.traumas = [{ uid: 'trauma', location: 'corps', label: 'Trauma', kind: 'dechirure', needsSurgery: soin === 'chirurgie' }];
    assommer(c);
    expect(c.roundsAvantMortParCritiques).toBe(3);
    if (soin === 'chirurgie') removeSurgicalTrauma(c, 'trauma');
    else cureCriticalWounds(c, 1);
    expect(c.criticalWounds).toBe(4);
    c.criticalWounds = 5;
    for (let i = 0; i < 4; i++) tickDeath(c, [], crb);
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
    expect(inDeathCondition(c, crb)).toBe(false);
  });

  it('une pose récurrente conserve l’origine de l’attaque', () => {
    const c = blesse();
    applyOps(c, [{ op: 'condition', id: { id: COND.inconscient }, perRound: true, durationRounds: 2 }], { ...ctx, origineDuCoup: 'attaque' });
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
    endOfRound(c, idsDeTest, undefined, crb);
    expect(c.roundsAvantMortParCritiques).toBe(3);
  });

  it('la mort suspendue protège à échéance et un sauvetage par Destin éteint le délai', () => {
    const c = blesse();
    c.fate = 1;
    assommer(c);
    applyOps(c, [{ op: 'deathWard' }], { ...ctx, label: 'Protection', defaultDurationRounds: 4 });
    for (let i = 0; i < 3; i++) tickDeath(c, [], crb);
    expect(c.roundsAvantMortParCritiques).toBe(0);
    expect(inDeathCondition(c, crb)).toBe(false);
    c.activeEffects = [];
    expect(inDeathCondition(c, crb)).toBe(true);
    expect(survivreParLeDestin(c, { genre: 'agonie' }, null, false, [], crb)).toBe(true);
    tickDeath(c, [], crb);
    expect(inDeathCondition(c, crb)).toBe(false);
  });

  it('le LDB et Aux Armes en 5e gardent la conjonction à zéro sans délai', () => {
    for (const catalogue of [ldb, aa]) {
      const c = blesse();
      assommer(c, { origineDuCoup: 'attaque' }, catalogue);
      expect(c.roundsAvantMortParCritiques).toBeUndefined();
      expect(inDeathCondition(c, catalogue)).toBe(false);
      poserLesBlessures(c, { ...c.wounds, current: 0 });
      expect(inDeathCondition(c, catalogue)).toBe(true);
    }
  });
});

// CRB 042 l.55+135-137, CRB 038 l.92
describe('Réveil à la fin du saignement', () => {
  function saigne(pb: number, pions = 1) {
    const c = blesse(4, pb);
    poserLEtat(c, COND.hemorragique, pions, crb, { auteur: null });
    return c;
  }

  it('le 10 au d10 réveille à zéro PB et interrompt l’agonie', () => {
    const c = saigne(0);
    poserInconscientDeSaignement(c, null, crb);
    expect(c.roundsAvantMortParCritiques).toBe(3);
    const { applique } = lireLeDeDAgonie(c, 10, deDAgonie(c, crb)!.seuil, crb);
    expect(c.conditions).toEqual([]);
    expect(applique).toContainEqual(expect.objectContaining({ fait: expect.objectContaining({ id: COND.inconscient, valeur: -1 }) }));
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
    for (let i = 0; i < 3; i++) tickDeath(c, [], crb);
    expect(inDeathCondition(c, crb)).toBe(false);
  });

  it.each(['round', 'horloge'] as const)('le sommeil échu (%s) attend le dernier pion, même après une sortie de combat', (mode) => {
    const c = saigne(4, 2);
    poserLEtat(c, COND.inconscient, 1, crb, { auteur: null, pose: { causeDInconscience: 'sort' }, duree: mode === 'round' ? { roundsLeft: 1 } : { depuis: 0, minutes: 50 } });
    const b = ouvrirLeBanc({ catalogue: crb });
    const journal = mode === 'round' ? tickDurations(c, crb).journal : purgerLHorlogeAuRound(b.getState, b.setState, c, 50);
    expect(journal).toEqual([]);
    expect(c.roundsAvantMortParCritiques).toBe(3);
    tickDeath(c, [], crb);
    const hors = { ...blesse(), ...carryOverState(c, [], crb) };
    retirerLEtat(hors, COND.hemorragique, 1, crb);
    expect(hors.roundsAvantMortParCritiques).toBe(2);
    expect(hors.conditions.some((x) => x.id === COND.inconscient)).toBe(true);
    retirerLEtat(hors, COND.hemorragique, 1, crb);
    expect(hors.conditions).toEqual([]);
    expect(hors.roundsAvantMortParCritiques).toBeUndefined();
  });

  it.each([false, true])('un soin arrête le saignement sans abréger le sort (évanouissement préalable = %s)', (evanoui) => {
    const c = saigne(4);
    if (evanoui) poserInconscientDeSaignement(c, null, crb);
    poserLEtat(c, COND.inconscient, 1, crb, { auteur: null, pose: { causeDInconscience: 'sort' }, duree: { roundsLeft: 1 } });
    applyHealWounds(c, 1, [], {}, crb);
    expect(c.conditions).toMatchObject([{ id: COND.inconscient, roundsLeft: 1 }]);
    expect(c.roundsAvantMortParCritiques).toBe(3);
    tickDurations(c, crb);
    expect(c.conditions).toEqual([]);
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
  });

  it('un retrait explicite peut lever Inconscient malgré le saignement', () => {
    const c = saigne(0);
    poserInconscientDeSaignement(c, null, crb);
    purgerLesEtats(c, (x) => x.id === COND.inconscient, crb);
    expect(c.conditions).toMatchObject([{ id: COND.hemorragique }]);
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
  });

  it.each([ldb, aa])('hors régime CRB, la seule fin du saignement ne réveille pas', (catalogue) => {
    const c = blesse(4, 0);
    poserLEtat(c, COND.hemorragique, 1, catalogue, { auteur: null });
    poserInconscientDeSaignement(c, null, catalogue);
    retirerLEtat(c, COND.hemorragique, 1, catalogue);
    expect(c.conditions).toMatchObject([{ id: COND.inconscient }]);
  });
});
