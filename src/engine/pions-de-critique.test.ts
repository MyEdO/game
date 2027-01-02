import { describe, expect, it } from 'vitest';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { catalogueDesCritiquesHauts } from './catalogueDesCritiquesHauts.testkit';
import { carryOverState, entreeEnRencontre } from './persistence';
import { ouvrirLeCritique, cloreLeCritique, porteUnPionDuCritique } from './suiviDesCritiques';
import { tickDurations } from './conditions';
import { pionsRetirables, releaseConditionLocks, echoirPionsLies, retirerLEtat } from './poseDesEtats';
import { stacks } from './pionsDEtat';
import { aUnVerrouLevePar } from './verrousDEtat';

const cat = catalogueDesCritiquesHauts('5e');

describe('Pions de critique (CRB 038 l.111-117+132)', () => {
  const ctx = () => ({ catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 0 });
  it('libère la main au retrait de son pion, entre deux autres saignements', () => {
    const c = combattantDeTest();
    const h = { op: 'condition', id: { id: 'hemorragique' }, value: 1 } as const;
    applyOps(c, [h, h, { op: 'handGate', tantQue: { id: 'hemorragique' }, dernierSaignement: true }, h], { ...ctx(), location: 'brasG' });
    retirerLEtat(c, 'hemorragique', 1, cat);
    expect(c.handGates).toEqual([{ main: 'secondaire', tantQue: 'hemorragique' }]);
    retirerLEtat(c, 'hemorragique', 1, cat);
    expect(c.handGates).toBeUndefined();
    expect(stacks(c, 'hemorragique', cat)).toBe(1);
  });
  it('conserve les autres verrous et déverrouille le pion de vue à l’aide, sans le retirer', () => {
    const c = combattantDeTest();
    const v = { op: 'condition', id: { id: 'aveugle' }, value: 1 } as const;
    applyOps(c, [v, { ...v, pionDistinct: true, unlockBy: 'medicalAid', deverrouillerSeulement: true },
      { op: 'condition', id: { id: 'hemorragique' }, value: 2 },
      { ...v, pionDistinct: true, lockedUntil: { kind: 'compare', subject: { who: 'target', etat: 'hemorragique' }, op: '==', value: 0 } }], ctx());
    retirerLEtat(c, 'aveugle', 3, cat);
    expect(stacks(c, 'aveugle', cat)).toBe(2);
    expect(aUnVerrouLevePar(c, 'medicalAid')).toBe(true);
    releaseConditionLocks(c, 'medicalAid', cat);
    expect(stacks(c, 'aveugle', cat)).toBe(2);
    expect(pionsRetirables(c, 'aveugle', false, cat)).toBe(1);
    retirerLEtat(c, 'hemorragique', 2, cat);
    expect(pionsRetirables(c, 'aveugle', false, cat)).toBe(2);
  });
  it('réserve la chirurgie au pion du critique désigné', () => {
    const c = combattantDeTest();
    const h = { op: 'condition', id: { id: 'hemorragique' }, value: 1, pionDistinct: true, unlockBy: 'surgery' } as const;
    for (const critiqueId of ['a', 'b']) applyOps(c, [h], { ...ctx(), critiqueId });
    releaseConditionLocks(c, 'surgery', cat, { critiqueId: 'b' });
    expect(stacks(c, 'hemorragique', cat)).toBe(1);
    expect(porteUnPionDuCritique(c, 'b')).toBe(false);
    expect(porteUnPionDuCritique(c, 'a')).toBe(true);
    expect(pionsRetirables(c, 'hemorragique', false, cat)).toBe(0);
  });
  it('sans sélection n’opère que la première plaie en attente', () => {
    const c = combattantDeTest();
    const h = { op: 'condition', id: { id: 'hemorragique' }, value: 1, pionDistinct: true, unlockBy: 'surgery' } as const;
    for (const critiqueId of ['a', 'b']) applyOps(c, [h], { ...ctx(), critiqueId });
    releaseConditionLocks(c, 'surgery', cat, { critiqueId: null });
    expect(stacks(c, 'hemorragique', cat)).toBe(2);
    releaseConditionLocks(c, 'surgery', cat);
    expect(stacks(c, 'hemorragique', cat)).toBe(1);
    expect(porteUnPionDuCritique(c, 'a')).toBe(false);
    expect(porteUnPionDuCritique(c, 'b')).toBe(true);
  });
  it('lie le pion non cumulable partagé à toutes ses origines', () => {
    const c = combattantDeTest();
    for (const critiqueId of ['a', 'b']) applyOps(c, [{ op: 'condition', id: { id: 'a-terre' }, value: 1 }], { ...ctx(), critiqueId });
    expect(stacks(c, 'a-terre', cat)).toBe(1);
    for (const id of ['a', 'b']) expect(porteUnPionDuCritique(c, id)).toBe(true);
    retirerLEtat(c, 'a-terre', 1, cat);
    for (const id of ['a', 'b']) expect(porteUnPionDuCritique(c, id)).toBe(false);
  });
  it('décompte chaque Sonné du critique en Rounds sans expirer le pion antérieur (CRB 038 l.155)', () => {
    const c = combattantDeTest();
    const s = { op: 'condition', id: { id: 'sonne' }, value: 1 } as const;
    applyOps(c, [s], ctx());
    applyOps(c, [{ ...s, durationRounds: 1 }], { ...ctx(), critiqueId: 'bref' });
    applyOps(c, [{ ...s, durationRounds: 2 }], { ...ctx(), critiqueId: 'long' });
    expect(stacks(c, 'sonne', cat)).toBe(3);
    tickDurations(c, cat);
    expect(stacks(c, 'sonne', cat)).toBe(2);
    expect(porteUnPionDuCritique(c, 'bref')).toBe(false);
    expect(porteUnPionDuCritique(c, 'long')).toBe(true);
    tickDurations(c, cat);
    expect(stacks(c, 'sonne', cat)).toBe(1);
    expect(pionsRetirables(c, 'sonne', false, cat)).toBe(1);
  });

  it.each([true, false])('sépare le décompte du sort et du critique, sort en premier = %s (CRB 042 l.5)', (sortEnPremier) => {
    const c = combattantDeTest();
    const sort = { op: 'condition', id: { id: 'sonne' }, durationRounds: 2 } as const;
    const critique = { ...sort, durationRounds: 1 } as const;
    applyOps(c, sortEnPremier ? [sort, critique] : [critique, sort], ctx());
    tickDurations(c, cat);
    expect(stacks(c, 'sonne', cat)).toBe(1);
    tickDurations(c, cat);
    expect(stacks(c, 'sonne', cat)).toBe(0);
  });

  it.each(['aveugle', 'sonne'] as const)('conserve le pion %s protégé entre deux rencontres (CRB 038 l.114+170)', (id) => {
    const c = combattantDeTest({ criticalWounds: 0 });
    const libre = { op: 'condition', id: { id }, value: 1 } as const;
    applyOps(c, [libre], ctx());
    const critiqueId = ouvrirLeCritique(c, 'temoin', 'crb');
    applyOps(c, [{ ...libre, pionDistinct: true, unlockBy: 'medicalAid',
      ...(id === 'aveugle' && { deverrouillerSeulement: true as const }) }], { ...ctx(), critiqueId });
    cloreLeCritique(c, critiqueId, cat);
    const retour = { ...c, ...carryOverState(c, [], cat) };
    expect(stacks(c, id, cat)).toBe(2);
    expect(stacks(retour, id, cat)).toBe(1);
    expect(retour.conditions[0]?.pionsLies).toMatchObject([{ rang: 1, critiqueId, unlockBy: 'medicalAid' }]);
    expect(retour.criticalWounds).toBe(1);
    applyOps(retour, [libre], ctx());
    const reprise = entreeEnRencontre(retour, [], cat);
    expect(stacks(reprise, id, cat)).toBe(1);
    retirerLEtat(reprise, id, 1, cat);
    expect(reprise.criticalWounds).toBe(1);
    releaseConditionLocks(reprise, 'medicalAid', cat);
    if (id === 'aveugle') {
      expect(reprise.criticalWounds).toBe(1);
      expect(pionsRetirables(reprise, id, false, cat)).toBe(1);
      retirerLEtat(reprise, id, 1, cat);
    }
    expect(stacks(reprise, id, cat)).toBe(0);
    expect(reprise.criticalWounds).toBe(0);
  });

  it('ne fait expirer que le pion de la commotion concernée', () => {
    const c = combattantDeTest();
    const e = { op: 'condition', id: { id: 'extenue' }, value: 1 } as const;
    applyOps(c, [e], ctx());
    applyOps(c, [{ ...e, durationHours: 24 }], { ...ctx(), critiqueId: 'brève' });
    applyOps(c, [{ ...e, durationHours: 48 }], { ...ctx(), critiqueId: 'longue' });
    expect(pionsRetirables(c, 'extenue', false, cat)).toBe(1);
    echoirPionsLies(c, 1440, [], cat);
    expect(stacks(c, 'extenue', cat)).toBe(2);
    retirerLEtat(c, 'extenue', 2, cat);
    expect(stacks(c, 'extenue', cat)).toBe(1);
    echoirPionsLies(c, 2880, [], cat);
    expect(stacks(c, 'extenue', cat)).toBe(0);
  });
});
