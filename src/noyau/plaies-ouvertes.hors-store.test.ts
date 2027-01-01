import { auxDes, tickDisease } from '../engine/maladie.testkit';
/** CRB 038 l.31, CRB 039 l.63-69+173-175 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { resolveCritique } from '../engine/critical';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { loseWounds } from '../engine/conditions';
import { aucunDe, deFixe } from '../engine/dice.testkit';
import { infectionsActives, issueDeLInfection } from '../engine/cycleDesMaladies';
import { suspendSymptom } from '../engine/disease';
import { applyHealWounds, resolveSoinDEtat, resolveWoundsHeal } from '../engine/healing';
import { entreeEnRencontre, sortieDeRencontre } from '../engine/persistence';
import { traiterUneInfectionDePlaie } from '../engine/plaiesOuvertes';
import type { Combatant, UpkeepDeferTest } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { cloreLesPlaiesDuJour } from './entretien/tests';
import { poserLesBlessures } from '../engine/characteristics';

const cat = catalogueDuJeu5e();
const heros = () => blesseDeTest(7, { id: 'h', camp: 'groupe', progression: '5e', fate: 0, characteristics: { endurance: 20 } });
const perdre = (h: Combatant) => loseWounds(h, 1, null, [], 'sans', cat);
function clore(h: Combatant) {
  const tests: Parameters<UpkeepDeferTest>[0][] = [];
  cloreLesPlaiesDuJour(h, 1, 1, (s) => tests.push(s), cat);
  return tests;
}

describe('Plaies ouvertes', () => {
  it('un seul jet par journée avec perte réelle non traitée, y compris sans critique', () => {
    const h = heros();
    expect(clore(h)).toEqual([]);
    const c = entreeEnRencontre(h, [], cat);
    perdre(c);
    perdre(c);
    expect(h.plaieOuverte).toBeUndefined();
    const sorti = sortieDeRencontre(h, c, [], cat);
    applyHealWounds(sorti, 1, [], {}, cat);
    expect(clore(sorti)).toMatchObject([{ kind: 'plaie-ouverte', difficulty: 'accessible' }]);
    expect(clore(sorti)).toEqual([]);
    perdre(sorti);
    expect(clore(sorti)).toHaveLength(1);
  });

  it('le Bandage, le soin réussi ou la magie effective ne protègent pas des pertes ultérieures', () => {
    const h = heros();
    perdre(h);
    resolveSoinDEtat(h, 'hemorragique', -1, false, { test: 'guerison', bandages: true, roll: 65 }, cat, 2, auxDes(aucunDe, cat), 0);
    expect(clore(h)).toEqual([]);
    perdre(h);
    resolveWoundsHeal(h, 3, 0, true, auxDes(aucunDe, cat), 0, { test: 'soin-aux-animaux', bandages: false }, cat);
    expect(clore(h)).toEqual([]);
    perdre(h);
    applyHealWounds(h, 1, [], { magique: true }, cat);
    expect(clore(h)).toEqual([]);
    resolveWoundsHeal(h, 3, -2, false, auxDes(aucunDe, cat), 0, { test: 'guerison', bandages: true, roll: 99 }, cat, 1);
    expect(clore(h)).toHaveLength(1);
  });

  it('distingue le cœur de la variante des blessures et respecte les maladies optionnelles', () => {
    const { regles: _regles, ...livre } = livreDe(cat);
    for (const [catalogue, risque] of [
      [catalogueDuBanc(), false],
      [composer(livre, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }), true],
      [composer(livre, { coeur: '5e', regles: { 'maladie-mode': 'situational' } }), false],
      [composer(livre, { coeur: '5e', regles: { 'maladie-mode': 'off' } }), false],
    ] as const) {
      const h = heros();
      loseWounds(h, 1, null, [], 'sans', catalogue);
      expect(!!h.plaieOuverte).toBe(risque);
    }
  });

  it('plafonne les PB par Infection sans les retrancher de chaque soin ni effacer le symptôme d’une maladie', () => {
    const h = heros();
    h.infectionsDePlaie = 1;
    h.diseases = [{ id: 'test', phase: 'active', symptoms: [{ symptom: 'blesse' }], minutesLeft: 1, durationMinutes: 1 }];
    const plafond = h.wounds.max - 2;
    expect(infectionsActives(h, cat)).toBe(2);
    expect(applyHealWounds(h, 1, [], {}, cat)).toBe(1);
    applyHealWounds(h, 30, [], {}, cat);
    expect(h.wounds.current).toBe(plafond);
    traiterUneInfectionDePlaie(h);
    traiterUneInfectionDePlaie(h);
    expect(infectionsActives(h, cat)).toBe(1);
    expect(applyHealWounds(h, 30, [], {}, cat)).toBe(1);
  });

  it('Corps 86 contracte une Blessure Purulente à incubation tirée, déjà prise en compte pour le Test quotidien', () => {
    // CRB 038 l.167, CRB 039 l.63-69+173
    const h = heros();
    const critique = resolveCritique('crb', h, 'corps', { forcedRoll: 86 }, cat);
    applyOps(h, critique.ops.filter((op) => op.op === 'contractDisease'), {
      catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 0, onTempsDeMaladie: auxDes(deFixe(3), cat),
    });
    expect(h.diseases).toMatchObject([{ id: 'blessure-purulente', phase: 'incubation', minutesLeft: 3 * MINUTES_PER_DAY }]);
    h.infectionsDePlaie = 1;
    expect(clore(h)).toMatchObject([{ kind: 'infection-plaie', difficulty: 'facile' }]);
  });

  it('un jet par jour pour toutes les Infections, Blessure Purulente immédiate sans échéance puis Infection du Sang', () => {
    const h = heros();
    h.infectionsDePlaie = 2;
    expect(clore(h)).toMatchObject([{ kind: 'infection-plaie', difficulty: 'tresFacile' }]);
    issueDeLInfection(h, auxDes(aucunDe, cat), cat);
    expect(h.infectionsDePlaie).toBe(1);
    tickDisease(h, 12 * MINUTES_PER_DAY, auxDes(aucunDe, cat), () => {}, undefined, cat);
    expect(h.diseases).toMatchObject([{ id: 'blessure-purulente', phase: 'active' }]);
    expect(clore(h)).toMatchObject([{ kind: 'infection-plaie', difficulty: 'facile' }]);
    issueDeLInfection(h, auxDes(deFixe(3), cat), cat);
    expect(h.diseases?.[1]).toMatchObject({ id: 'infection-du-sang', phase: 'active', minutesLeft: 3 * MINUTES_PER_DAY });
    expect(h.infectionsDePlaie).toBe(1);
  });

  it('le malade lance sa durée après reprise et ne la relance pas le lendemain', () => {
    const h = heros();
    // Le lendemain, ni inconscience de la Fièvre grave ni Test de Toxine ne masquent le jet suivi.
    for (const symptome of ['fievre', 'toxine']) suspendSymptom(h, symptome, { scale: 'clock', until: 3 * MINUTES_PER_DAY }, 'Remède');
    h.infectionsDePlaie = 2;
    issueDeLInfection(h, auxDes(aucunDe, cat), cat);
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    set({ party: [h], battle: null, gameTime: 480, lastUpkeepDay: 0 });
    get().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(avanceEtapeCascade(get, () => 100)).toBe('infection-plaie');
    expect(get().party[0].diseases).toMatchObject([{ id: 'blessure-purulente' }, { id: 'infection-du-sang', tempsDus: [{ sur: 'duree' }] }]);
    set({ pendingCascade: structuredClone(get().pendingCascade) });
    const suite = draineEtapes(get, 40, (e) => e.kind === 'temps-de-maladie' ? 7 : e.kind === 'infection-plaie' ? 100 : 1);
    expect(suite.filter((e) => e.kind === 'temps-de-maladie').map((e) => e.actorId)).toEqual([h.id]);
    expect(suite.filter((e) => e.kind === 'infection-plaie')).toHaveLength(1);
    expect(get().party[0].diseases?.[1]).toMatchObject({ id: 'infection-du-sang', durationMinutes: 7 * MINUTES_PER_DAY });
    expect(get().lastUpkeepDay).toBe(2);
  });

  it.each(['laisserPasserLeTemps', 'avancerLeTemps'] as const)('le remède expire à huit heures après le contrôle de minuit par %s', (verbe) => {
    const h = heros();
    h.diseases = [{ id: 'blessure-purulente', phase: 'active', symptoms: [{ symptom: 'blesse' }],
      minutesLeft: 5000, durationMinutes: 5000 }];
    suspendSymptom(h, 'blesse', { scale: 'clock', until: 480 + MINUTES_PER_DAY }, 'Remède');
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    set({ party: [h], battle: null, gameTime: 480, lastUpkeepDay: 0 });
    get()[verbe](MINUTES_PER_DAY);
    const etapes = draineEtapes(get, 40, () => 1);
    expect(etapes.some((e) => e.kind === 'infection-plaie')).toBe(false);
    expect(get().lastUpkeepDay).toBe(1);
    expect(get().gameTime).toBe(480 + MINUTES_PER_DAY);
    expect(infectionsActives(get().party[0], cat)).toBe(1);
  });

  it.each(['laisserPasserLeTemps', 'avancerLeTemps'] as const)('une perte de Faim à minuit expose seulement au minuit suivant par %s', (verbe) => {
    const h = heros();
    h.hunger = { days: 3, tests: 1, failures: 1 };
    poserLesBlessures(h, { ...h.wounds, current: h.wounds.max });
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    set({ party: [h], battle: null, gameTime: 480, lastUpkeepDay: 0 });
    get()[verbe](2 * MINUTES_PER_DAY);
    expect(get().gameTime).toBe(MINUTES_PER_DAY);
    const etapes = draineEtapes(get, 40, (e) => e.kind === 'faim' ? 100 : 1);
    expect(etapes.filter((e) => e.kind === 'plaie-ouverte').map((e) => e.meta?.day)).toEqual([2]);
    expect(get().gameTime).toBe(480 + 2 * MINUTES_PER_DAY);
    expect(get().party[0].plaieOuverte).toBeFalsy();
  });

  it.each([1, 2])('l’évolution précède le prochain entretien en %i avance(s)', (avances) => {
    const h = heros();
    h.infectionsDePlaie = 1;
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    set({ party: [h], battle: null, gameTime: 480, lastUpkeepDay: 0 });
    const jets: string[] = [];
    for (let i = 0; i < avances; i++) {
      get().avancerLeTemps(2 * MINUTES_PER_DAY / avances);
      set({ pendingCascade: structuredClone(get().pendingCascade) });
      jets.push(...draineEtapes(get, 40, (e) => e.kind === 'infection-plaie' ? 100 : 1).map((e) => e.kind));
    }
    expect(jets.filter((k) => k === 'infection-plaie')).toHaveLength(1);
    expect(get().party[0].diseases).toMatchObject([{ id: 'blessure-purulente', activeDaysElapsed: 1 }]);
    expect(get().lastUpkeepDay).toBe(2);
    expect(get().gameTime).toBe(480 + 2 * MINUTES_PER_DAY);
  });

  it('un effet programmé puis deux jets d’entretien rendent la main sans doubler une seule journée', () => {
    const h = heros();
    perdre(h);
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    set({ party: [h], battle: null, gameTime: 480, lastUpkeepDay: 0 });
    const suite = { kind: 'effet', effet: { type: 'setFlag', flag: 'premier-minuit' } } as const;
    applyEffects(get, set, [{ type: 'delayedEffect', afterMinutes: MINUTES_PER_DAY - 480,
      flow: { kind: 'test', test: { characteristic: 'endurance' }, reussite: suite, echec: suite } }]);
    get().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(get().gameTime).toBe(MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(0);
    set({ pendingCascade: structuredClone(get().pendingCascade) });
    const jets = draineEtapes(get, 40, (e) => e.kind === 'plaie-ouverte' ? 100 : 1).map((e) => e.kind);
    expect(jets.filter((k) => ['testDeScene', 'plaie-ouverte', 'infection-plaie'].includes(k)))
      .toEqual(['testDeScene', 'plaie-ouverte', 'infection-plaie']);
    expect(get().flags['premier-minuit']).toBe(true);
    expect(get().lastUpkeepDay).toBe(2);
    expect(get().gameTime).toBe(480 + 2 * MINUTES_PER_DAY);
    expect(get().suspendedCascades).toHaveLength(0);
  });

  it('la 4e conserve son avance en bloc et une avance saine ne crée pas de jet de plaie', () => {
    for (const catalogue of [catalogueDuBanc(), cat]) {
      const h = heros();
      poserLesBlessures(h, { ...h.wounds, current: h.wounds.max });
      h.hunger = { days: 0, tests: 0, failures: 0, coveredDay: true };
      const { getState: get, setState: set } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
      set({ party: [h], battle: null, gameTime: 480, lastUpkeepDay: 0 });
      get().avancerLeTemps(2 * MINUTES_PER_DAY);
      expect(get().gameTime).toBe(480 + 2 * MINUTES_PER_DAY);
      expect(get().lastUpkeepDay).toBe(2);
      expect(get().pendingCascade).toBeNull();
    }
  });

  it('le jet suspendu survit à la copie, ne consomme aucune perte plus récente et évolue dès le lendemain', () => {
    const h = heros();
    perdre(h);
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    set({ party: [h], battle: null, gameTime: 480, lastUpkeepDay: 0 });
    get().avancerLeTemps(2 * MINUTES_PER_DAY);
    const sauvegarde = structuredClone(get().pendingCascade);
    expect(sauvegarde?.participants.some((p) => p.kind === 'plaie-ouverte')).toBe(true);
    set({ pendingCascade: sauvegarde });
    const etapes = draineEtapes(get, 40, (e) => {
      // La perte survient après l'ouverture du dernier entretien, jamais avant le deuxième minuit.
      if (e.kind === 'infection-plaie') perdre(get().party[0]);
      return e.kind === 'plaie-ouverte' ? 100 : 1;
    });
    expect(etapes.filter((e) => e.kind === 'infection-plaie')).toHaveLength(1);
    expect(get().party[0]).toMatchObject({ infectionsDePlaie: 1, plaieOuverte: true });
  });
});
