/** CRB 037 l.63-67 et CRB 038 l.210, LDB 18 l.336-340 */
import { resolution } from '../engine/resolution.testkit';
import { garanti } from '../lib/garanti';
import { describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { livreDe, REGLES_DE_FAIM_ET_SOIF, REGLES_DE_GUERISON, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { deSelonLaPlage } from '../engine/dice.testkit';
import { effectiveMovement } from '../engine/encumbrance';
import { effectiveChar } from '../engine/characteristics';
import { jourDEau, jourDeVivres, testDePrivation } from '../engine/privation.testkit';
import {
  dailyWaterUpkeep,
  isDeprived,
  rationCount,
  joursDeVivres,
} from '../engine/provisions';
import { passiveMods } from '../engine/trauma';
import type { Combatant, UpkeepDeferTest } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applierDe } from './cascade';
import { rollBatchParticipant } from './jetDeLEtape';
import { buildStageSteps } from './travelPostes';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { nightBands } from './nightBands';
import { deferredUpkeepSteps } from './restFlow';
import { openSequence } from './rollSeam';
import { rollStep } from './jetMonte';
import type { DeferredUpkeepTest } from './entretien/tests';
import { TAILLES_DU_BANC } from '../engine/tailles.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { etapesDuCamp } from './nuitAuCamp';

const source = { book: 'core-rulebook-5e', page: 170 };
/** LDB 10 l.137 ; CRB 021 l.620 */
const BROUET = {
  id: 'brouet', type: 'talents', label: 'Brouet de test', source: { book: 'livre-de-base', page: 133 }, max: 1, specs: [],
  passive: [{ op: 'subsisterAvecPeu' }],
  variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 126 }, test: null, passive: [{ op: 'nourriParLeFourrage' }] }],
} satisfies NonNullable<LivreDeTest['talents.json']>[number];
const livre = {
  'sizes.json': TAILLES_DU_BANC,
  'etats.json': ['inconscient', 'a-terre', 'extenue'].map((id) => ({ id, type: 'etats' as const, label: id, marqueCouleur: '#6a6a90', source })),
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_FAIM_ET_SOIF],
  'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance de test', characteristic: 'endurance', acces: 'base', source }],
  'talents.json': [BROUET],
  'stakes.json': ['faim', 'soif'].map((id) => ({
    id, type: 'stakes' as const, label: id, cascade: 'nuit' as const, template: 'Résister.', form: 'descripteur' as const, source,
  })),
} satisfies LivreDeTest;
const cat = composer(livre, { coeur: '5e', regles: {} });
const des = (d100: number, d10 = 10) => deSelonLaPlage((_min, max) => max === 100 ? d100 : d10);
const heros = (endurance = 30) => blesseDeTest(2, { camp: 'groupe', fate: 0, characteristics: { endurance } });

describe('Faim et soif au cœur 5e', () => {
  it('trois jours sans eau en un lot gardent les rangs de Test sur la bande, sans baisser le seuil', () => {
    const h = heros();
    const banc = ouvrirLeBanc({ catalogue: cat });
    banc.setState({ party: [h] });
    const differes: DeferredUpkeepTest[] = [];
    const defer: UpkeepDeferTest = (spec) => {
      if (!spec.test) return;
      const difficulty = garanti(spec.difficulty, spec.kind, 'Difficulté du Test de soif');
      differes.push({ ...spec, heroId: h.id, day: differes.length + 1, difficulty, tirage: undefined,
        ...rollStep({ actor: h, test: spec.test, difficulty, surLaCible: spec.mods, surLeDR: spec.modsDR }, cat) });
    };
    for (let i = 0; i < 3; i++) dailyWaterUpkeep(h, false, 30, defer, cat);
    const bandes = nightBands(deferredUpkeepSteps(banc.getState(), differes, 0, cat));
    const lignes = bandes.map((b) => b.participants![0]);
    expect(lignes.map((l) => l.modsDR?.[0]?.dr ?? 0)).toEqual([0, -1, -2]);
    expect(lignes.map((l) => rollBatchParticipant(l, des(30)))).toMatchObject([
      { target: 30, success: true, sl: 0 }, { target: 30, success: false, sl: -1 }, { target: 30, success: false, sl: -2 },
    ]);
  });

  it('une réussite compte aussi et le second Test à 30 sur 30 échoue au DR', () => {
    const h = heros();
    jourDEau(h, false, 30, des(30), cat);
    const r = jourDEau(h, false, 30, des(30), cat);
    expect(r.test).toEqual({ besoin: 'soif', cible: 30, reussi: false });
    expect(h.thirst).toMatchObject({ tests: 2, failures: 1 });
    expect(effectiveChar(h, 'intelligence', cat)).toBe(30);
  });

  it('à zéro par soif, le Mouvement tombe à 1 et boire le dernier jour lève la menace', () => {
    const h = heros();
    testDePrivation(h, 'soif', { echecs: 2 }, des(95), cat);
    expect(h.wounds.current).toBe(0);
    expect(h.criticalWounds ?? 0).toBe(0);
    expect(effectiveMovement(h, cat)).toBe(1);
    expect(isDeprived(h)).toBe(true);
    for (const eau of [false, false, true]) jourDEau(h, eau, 30, des(1), cat);
    expect(h.dead).toBeFalsy();
    expect(effectiveMovement(h, cat)).toBe(4);
    expect(isDeprived(h)).toBe(false);
  });

  it('sans eau la troisième journée tue, sans nouveau délai aux échecs suivants', () => {
    const h = heros();
    for (let i = 0; i < 4; i++) jourDEau(h, false, 30, des(95), cat);
    expect(h.thirst?.joursAvantMort).toBe(1);
    expect(h.dead).toBeFalsy();
    jourDEau(h, false, 30, des(1), cat);
    expect(h.dead).toBe(true);
  });

  it('même Brouet consomme chaque jour, puis le jeûne impose un Test tous les deux jours', () => {
    const h = heros();
    h.talents = [{ talentId: 'brouet', times: 1 }];
    jourDeVivres(h, () => 'repas', 30, des(95), cat);
    const jours = Array.from({ length: 4 }, () => jourDeVivres(h, () => null, 30, des(95), cat));
    expect(jours.map((j) => j.test !== undefined)).toEqual([false, true, false, true]);
    expect(h.hunger).toMatchObject({ tests: 2, failures: 2 });
    expect(h.characteristics.endurance).toBe(20);
    expect(h.criticalWounds ?? 0).toBe(0);
  });

  it.each([[16, 6, 5], [15, 0, 0]])('à zéro par faim avec %i en Endurance dont 5 Avances', (e, reste, avances) => {
    const h = heros(e);
    h.charAdvances = { endurance: 5 };
    testDePrivation(h, 'faim', { echecs: 3 }, des(95), cat);
    expect(h.characteristics.endurance).toBe(reste);
    expect(h.charAdvances.endurance).toBe(avances);
  });
});

describe('Brouet sous chaque cœur (LDB 10 l.137 ; CRB 021 l.620)', () => {
  const livreDuBanc = livreDe(catalogueDuBanc());
  /** EDOC 053 l.19 ; LDB 09 l.558 */
  const FOURRAGE = {
    id: 'fourrage-de-test', type: 'activities', label: 'Fourrage de test', icon: 'action/consommer', contexts: ['voyage'],
    source: { book: 'livre-de-base', page: 131 }, resolution: resolution({ skill: { id: 'survie-en-exterieur' }, difficulty: 'intermediaire' }), fourrage: 'recherche',
  } satisfies NonNullable<LivreDeTest['activities.json']>[number];
  const sous = (coeur: '4e' | '5e') => composer({
    ...livreDuBanc, 'talents.json': [BROUET], 'activities.json': [...(livreDuBanc['activities.json'] ?? []), FOURRAGE],
    'profils-de-voyage.json': livreDuBanc['profils-de-voyage.json']?.map((p) => ({ ...p, activites: undefined })),
  }, { coeur, regles: {} });
  const porteur = () => {
    const h = blesseDeTest(0, { id: 'b', camp: 'groupe', fate: 0, characteristics: { endurance: 30 } });
    h.talents = [{ talentId: 'brouet', times: 1 }];
    return h;
  };
  const ops = (coeur: '4e' | '5e') => passiveMods(porteur(), sous(coeur)).map((m) => m.op.op);
  const vivres = (h: Combatant, catalogue: Catalogue) => ({ rations: rationCount(h), jours: joursDeVivres(h, catalogue) });
  const apresUnCampRate = (coeur: '4e' | '5e') => {
    const catalogue = sous(coeur);
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
    set({ party: [porteur()], battle: null, scene: null });
    openSequence(get, set, { title: fixtureText('Camp'), purpose: 'upkeep', steps: nightBands(etapesDuCamp(get().party, { day: 1, rudesse: 'clement', cueilleurs: [], milieux: [] }, catalogue)) });
    expect(draineCascade(get, 10, () => 99)).toContain('campement');
    return vivres(get().party[0], catalogue);
  };
  const apresUneEtapeRatee = (coeur: '4e' | '5e') => {
    const catalogue = sous(coeur);
    const banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
    banc.setState({
      party: [porteur()], battle: null, scene: null, worldMap: { places: [], routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' } }] } as never,
      travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { b: { activityId: FOURRAGE.id } } } as never,
    });
    const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
    const postes = steps.find((st) => st.kind === 'etapePosteEnBande')!;
    for (const r of postes.participants!) r.result = { roll: 99, target: r.target, sl: drFixe(-3), success: verdictFixe(false) };
    applierDe('etapePosteEnBande')!(banc.getState, banc.setState, postes, undefined, { steps: [postes], index: 0 });
    const bilan = steps.find((st) => st.kind === 'etapeBilan')!;
    applierDe('etapeBilan')!(banc.getState, banc.setState, bilan, undefined, { steps, index: steps.indexOf(bilan) });
    return vivres(banc.getState().party[0], catalogue);
  };

  it('cœur 4e : Brouet subsiste avec peu, et un fourrage raté ne le nourrit pas', () => {
    expect(ops('4e')).toEqual(['subsisterAvecPeu']);
    expect(apresUnCampRate('4e')).toEqual({ rations: 0, jours: 0 });
    expect(apresUneEtapeRatee('4e')).toEqual({ rations: 0, jours: 0 });
  });

  it('cœur 5e : plus de subsistance avec peu ; un fourrage raté du groupe nourrit le porteur ce jour-là, sans rien ajouter à son sac', () => {
    expect(ops('5e')).toEqual(['nourriParLeFourrage']);
    expect(apresUnCampRate('5e')).toEqual({ rations: 0, jours: 1 });
    expect(apresUneEtapeRatee('5e')).toEqual({ rations: 0, jours: 1 });
  });
});
