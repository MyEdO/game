/** CRB 038 l.92+144+195+252. */
import { expect, it } from 'vitest';
import { bibliothequeDe, collectionDuCatalogue, composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDesCritiquesHauts } from '../engine/catalogueDesCritiquesHauts.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { cloreLeCritique, ouvrirLeCritique, porteUnPionDuCritique } from '../engine/suiviDesCritiques';
import { poserLesSequelles, removeSurgicalTrauma, surgeryTraumas, type SequelleNeuve } from '../engine/trauma';
import { receiveMedicalAid, stampCriticalEscalation } from '../engine/evolutionDesTraumas';
import { TIME_COST } from '../engine/timeCost';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';

const base = bibliothequeDe(catalogueDuJeu5e());
const fiches = collectionDuCatalogue('traumas', catalogueDesCritiquesHauts('5e'));
const catalogue = composer({
  ...base, 'traumas.json': [...fiches, {
    id: 'pied-du-temoin', type: 'traumas', label: 'Pied du témoin', desc: 'Perte du pied',
    source: { book: 'livre-des-temoins', page: 1 }, amputation: true,
  }],
}, { coeur: '5e', regles: {} });

function mainOuverte() {
  const { getState: get, setState: set, recomposer } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const c = combattantDeTest({ id: 'h', camp: 'groupe', progression: '5e', fate: 0, characteristics: { endurance: 30 }, criticalWounds: 3 });
  const rng = makeRNG(12);
  const poses: SequelleNeuve[] = [];
  stampCriticalEscalation(poses, { perRound: {
    versTraumaId: 'doigt-ampute', aPartirDuRoundSuivant: true,
    testAuCumul: {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'complexe', stake: { authored: 'Rester conscient.' } },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }] } },
    },
  } }, 'brasG', c, [], undefined, catalogue);
  const critiqueId = ouvrirLeCritique(c, 'main-ouverte', 'crb')!;
  poserLesSequelles(c, poses, catalogue, critiqueId);
  opsAuxDes(c, [{ op: 'amputer', sequels: ['doigt-ampute'], unites: 4, localisation: 'brasG' }], { catalogue, auteurId: null, idNeuf: idsDeTest, critiqueId }, rng);
  cloreLeCritique(c, critiqueId, catalogue);
  set({ party: [c], battle: null, scene: null, gameTime: 540 });
  return { get, set, recomposer, critiqueId, porteur: () => get().party[0] };
}

it.each([2, 3])('au cinquième doigt, le Test à la reprise tient la suite de %i Rounds', (rounds) => {
  const { get, set, critiqueId, porteur } = mainOuverte();
  get().avancerLeTemps(rounds * TIME_COST.combatRound);
  const etape = get().pendingCascade?.participants[0];
  expect(etape?.meta?.opsDeCtx?.gele).toMatchObject({ critiqueId, origineDuCoup: 'critique', location: 'brasG' });
  set({ pendingCascade: structuredClone(get().pendingCascade) });
  expect(draineEtapes(get, 16, () => 99).filter((e) => e.kind === 'testDeclenche')).toHaveLength(1);
  expect(porteur().roundsAvantMortParCritiques).toBe(5 - rounds);
  expect(porteUnPionDuCritique(porteur(), critiqueId)).toBe(true);
  removeSurgicalTrauma(porteur(), surgeryTraumas(porteur())[0].uid, catalogue);
  expect(porteur().criticalWounds).toBe(4);
});

it('une Aide médicale après le premier Round empêche la perte suivante', () => {
  const { get, porteur } = mainOuverte();
  get().avancerLeTemps(TIME_COST.combatRound);
  expect(get().pendingCascade).toBeFalsy();
  receiveMedicalAid(porteur());
  get().avancerLeTemps(3 * TIME_COST.combatRound);
  expect(porteur().traumas?.find((t) => t.traumaId === 'doigt-ampute')?.count).toBe(4);
  expect(get().pendingCascade).toBeFalsy();
});

it('le délai de la plaie au pied résout la séquelle dans le catalogue de la partie', () => {
  const { getState: get, setState: set } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const c = combattantDeTest({ id: 'h', camp: 'groupe', progression: '5e' });
  poserLesSequelles(c, [{ label: 'Pied écrasé', location: 'jambeG', needsSurgery: true, amputateAfterDays: 1, amputateSequel: 'pied-du-temoin' }], catalogue);
  set({ party: [c], scene: null, battle: null, gameTime: 1439, lastUpkeepDay: 0, derniereAubeDeLaReserve: 0 });
  get().avancerLeTemps(1);
  expect(get().party[0].traumas).toContainEqual(expect.objectContaining({ traumaId: 'pied-du-temoin', location: 'jambeG' }));
});

// CRB 038 l.144. Le jeu du critique suit la plaie même si la variante change.
it('hors combat sous AA, seule la Main ouverte CRB poursuit son escalade', () => {
  const { get, recomposer, critiqueId, porteur } = mainOuverte();
  const poses: SequelleNeuve[] = [];
  stampCriticalEscalation(poses, { perRound: { versTraumaId: 'doigt-ampute' } },
    'brasD', porteur(), [], undefined, catalogue);
  poserLesSequelles(porteur(), poses, catalogue);
  recomposer(composer(bibliothequeDe(catalogue), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }));
  get().avancerLeTemps(2 * TIME_COST.combatRound);
  const etape = get().pendingCascade?.participants[0];
  expect(etape?.meta?.opsDeCtx?.gele).toMatchObject({ critiqueId, origineDuCoup: 'critique', location: 'brasG' });
  expect(porteur().traumas).toContainEqual(expect.objectContaining({ traumaId: 'main-bras-ampute', crb: true, atteinte: 'main' }));
  expect(porteur().traumas?.some((t) => t.location === 'brasD' && t.traumaId === 'doigt-ampute')).toBe(false);
});

// CRB 038 l.144+272. Le seuil appartient à la séquelle, y compris au regroupement.
it.each([true, false])('sous AA, le seuil de perte de la main suit la rangée CRB %s', (crb) => {
  const cat = composer(bibliothequeDe(catalogue), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
  const c = combattantDeTest({ camp: 'groupe' });
  const critiqueId = ouvrirLeCritique(c, 'rang', crb ? 'crb' : 'aa');
  const contexte = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, critiqueId };
  const perdre = (unites: number) => applyOps(c, [{ op: 'amputer', sequels: ['doigt-ampute'], unites, localisation: 'brasG' }], contexte);
  perdre(2);
  perdre(2);
  if (crb) {
    expect(c.traumas).toContainEqual(expect.objectContaining({ traumaId: 'doigt-ampute', crb: true, count: 4 }));
    expect(c.traumas?.some((t) => t.traumaId === 'main-bras-ampute')).toBe(false);
    perdre(1);
  }
  expect(!!c.traumas?.find((t) => t.traumaId === 'main-bras-ampute')?.crb).toBe(crb);
  expect(c.traumas?.some((t) => t.traumaId === 'main-bras-ampute')).toBe(true);
});
