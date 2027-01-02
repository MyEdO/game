/** CRB 038 l.76+92+202+252. */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { removeActiveEffects } from './conditions';
import { poserLEtat, retirerLEtat } from './poseDesEtats';
import { jeuDeCritique, prendreAmputationsDifferees } from './critical';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { gelerOpsCtx } from './ops/contexte';
import { carryOverState } from './persistence';
import { faitsDe } from './faits';
import { regenererLesCritiques } from './regeneration';
import { cloreLeCritique, ouvrirLeCritique, solderLesCritiques } from './suiviDesCritiques';
import { cureCriticalWounds, tickTraumaRecovery } from './evolutionDesTraumas';
import { poserLesSequelles, recoverDisabledLimb, removeSurgicalTrauma } from './trauma';
import { TAILLES_DU_BANC } from './tailles.testkit';

const source = { book: 'livre-des-temoins', page: 1 };
const livre = {
  'sizes.json': TAILLES_DU_BANC,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': ['cumulable', 'unique'].map((id) => ({
    id, type: 'etats' as const, label: id, nonCumulable: id === 'unique',
    persistsAfterCombat: true, marqueCouleur: '#6a6a90', source,
  })),
  'traumas.json': [{ id: 'cicatrice-temoin', type: 'traumas', label: 'Trace', desc: 'Trace du test', source }],
} satisfies LivreDeTest;
const cat = composer(livre, { coeur: '5e', regles: {} });
const jeu = jeuDeCritique(false, cat);
const ctx = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Blessure' };
const blesse = () => combattantDeTest({ camp: 'groupe', criticalWounds: 4, roundsAvantMortParCritiques: 2 });

describe('Guérison par occurrence de Blessure critique', () => {
  it('attend la fin de la résolution et conserve le solde de la sauvegarde sans attribution', () => {
    const c = blesse();
    const critiqueId = ouvrirLeCritique(c, 'rang', jeu);
    expect(gelerOpsCtx({ ...ctx, critiqueId }).critiqueId).toBe(critiqueId);
    poserLEtat(c, 'cumulable', 1, cat, { pose: { critiqueId } });
    retirerLEtat(c, 'cumulable', 1, cat);
    expect(c.criticalWounds).toBe(5);
    expect(c.roundsAvantMortParCritiques).toBe(2);
    const reprise = { ...blesse(), ...carryOverState(c, [], cat) };
    cloreLeCritique(reprise, critiqueId, cat);
    cloreLeCritique(reprise, critiqueId, cat);
    expect(reprise.criticalWounds).toBe(4);
    expect(reprise.roundsAvantMortParCritiques).toBeUndefined();
    expect(c.critiquesEnCours?.[0].enResolution).toBe(true);
    const ldb = composer(livre, { coeur: '4e', regles: {} });
    expect(ouvrirLeCritique(reprise, 'rang', jeuDeCritique(false, ldb))).toBeUndefined();
    expect(reprise.criticalWounds).toBe(4);
  });

  it.each(['cumulable', 'unique'])('deux fois la même rangée avec un État %s', (id) => {
    const c = blesse();
    for (let i = 0; i < 2; i++) {
      const critiqueId = ouvrirLeCritique(c, 'meme-rang', jeu);
      applyOps(c, [{ op: 'condition', id: { id } }], { ...ctx, critiqueId });
      cloreLeCritique(c, critiqueId, cat);
    }
    expect(c.criticalWounds).toBe(6);
    expect(c.critiquesEnCours?.[0].id).not.toBe(c.critiquesEnCours?.[1].id);
    retirerLEtat(c, id, 1, cat);
    expect(c.criticalWounds).toBe(id === 'unique' ? 4 : 5);
    retirerLEtat(c, id, 1, cat);
    expect(c.criticalWounds).toBe(4);
  });

  // CRB 038 l.76+188 ; LDB 18 l.171 ; CRB 115 l.202
  it.each([
    ['prise à la fin de la rencontre', (c: ReturnType<typeof blesse>, id: string) => { expect(prendreAmputationsDifferees(c)).toHaveLength(1); cloreLeCritique(c, id, cat); }],
    ['régénérée avec sa blessure', (c: ReturnType<typeof blesse>) => { expect(faitsDe(regenererLesCritiques(c, 1, cat)).map((f) => f.genre)).toEqual(['sequelle']); }],
  ])('une amputation due retient sa blessure sans être une séquelle, jusqu’à ce qu’elle soit %s', (_, lever) => {
    const c = blesse();
    const id = ouvrirLeCritique(c, 'rang', jeu)!;
    c.amputationsDues = [{ label: 'Orteil', location: 'jambeG', flow: { kind: 'sequence', etapes: [] }, critiqueId: id, regenerable: id }];
    cloreLeCritique(c, id, cat);
    expect(cureCriticalWounds(c, 1, cat)).toEqual([]);
    expect([c.criticalWounds, c.traumas ?? []]).toEqual([5, []]);
    expect(carryOverState(c, [], cat).amputationsDues).toEqual(c.amputationsDues);
    lever(c, id);
    expect(c.amputationsDues ?? []).toEqual([]);
    expect(c.criticalWounds).toBe(4);
    expect(c.critiquesEnCours).toBeUndefined();
  });

  it('copie les pions à la sortie, jusque dans leurs rattachements', () => {
    const c = blesse();
    const critiqueId = ouvrirLeCritique(c, 'rang', jeu);
    poserLEtat(c, 'cumulable', 1, cat, { pose: { critiqueId } });
    cloreLeCritique(c, critiqueId, cat);
    const sortie = carryOverState(c, [], cat);
    expect(sortie.conditions?.[0].pionsLies?.[0].critiqueId).toBe(critiqueId);
    expect(sortie.conditions?.[0].pionsLies?.[0]).not.toBe(c.conditions[0].pionsLies?.[0]);
  });

  it('conserve la perte définitive et attend la dernière lésion et le dernier pion', () => {
    const c = blesse();
    const critiqueId = ouvrirLeCritique(c, 'rang', jeu);
    poserLesSequelles(c, [
      { label: 'Plaie', location: 'jambeG', needsSurgery: true },
      { label: 'Perte', location: 'jambeG' },
      { label: 'Fracture', location: 'jambeG', traumaId: 'fracture', kind: 'fracture', recoveryDays: 2, fractureSet: true },
      { label: 'Muscle', location: 'jambeG', traumaId: 'muscle', kind: 'dechirure', recoveryDays: 1 },
    ], cat, critiqueId);
    poserLEtat(c, 'cumulable', 1, cat, { pose: { critiqueId } });
    cloreLeCritique(c, critiqueId, cat);
    removeSurgicalTrauma(c, c.traumas![0].uid, cat);
    tickTraumaRecovery(c, 1, () => { throw new Error('Test inattendu'); }, cat);
    expect(c.criticalWounds).toBe(5);
    retirerLEtat(c, 'cumulable', 1, cat);
    expect(c.roundsAvantMortParCritiques).toBe(2);
    cureCriticalWounds(c, 1, cat);
    expect(c.criticalWounds).toBe(4);
    expect(c.traumas?.map((t) => t.label)).toEqual(['Perte']);
    expect(c.roundsAvantMortParCritiques).toBeUndefined();
  });

  it('transmet la blessure au malus temporaire après la réduction', () => {
    const c = blesse();
    const id = ouvrirLeCritique(c, 'rang', jeu);
    poserLesSequelles(c, [{ label: 'Bras', location: 'brasG', drCible: 2, recoveryPenalty: [{ op: 'testMod', amount: -10 }] }], cat, id);
    cloreLeCritique(c, id, cat);
    const { critiqueId, penalty } = recoverDisabledLimb(c, c.traumas![0].uid);
    applyOps(c, penalty, { ...ctx, critiqueId, defaultDurationRounds: 2 });
    solderLesCritiques(c, cat);
    expect(c.criticalWounds).toBe(5);
    removeActiveEffects(c, (e) => e.critiqueId === id, [], cat);
    expect(c.criticalWounds).toBe(4);
  });

  it('octroie une seule cicatrice malgré deux blessures et un pion anonyme restant', () => {
    const c = blesse();
    for (let i = 0; i < 2; i++) {
      const id = ouvrirLeCritique(c, 'rang', jeu);
      poserLesSequelles(c, [{
        label: 'Promesse', location: 'tete', onHealGrant: { scar: 'cicatrice-temoin', whenClear: ['cumulable'] },
      }], cat, id);
      poserLEtat(c, 'cumulable', 1, cat, { pose: { critiqueId: id } });
      cloreLeCritique(c, id, cat);
    }
    poserLEtat(c, 'cumulable', 1, cat);
    const dits = faitsDe(retirerLEtat(c, 'cumulable', 2, cat)).filter((f) => f.genre === 'sequelle');
    expect(dits, 'la cicatrice laissée se dit, une fois').toEqual([expect.objectContaining({ fiches: [{ fiche: 'cicatrice-temoin', unites: 1 }], localisation: 'tete', valeur: 1 })]);
    expect(c.conditions[0].value).toBe(1);
    expect(c.criticalWounds).toBe(4);
    expect(c.traumas?.map((t) => t.traumaId)).toEqual(['cicatrice-temoin']);
  });
});
