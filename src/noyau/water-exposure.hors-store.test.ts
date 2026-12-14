import { projeterLesEtats } from '../engine/conditions';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/water-exposure';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deMax, desEnSuite } from '../engine/dice.testkit';
import { nomDe } from '../engine/nom';
import { RULE_REF } from '../engine/ruleRefs';
import { deDeLaTableTiree, facesDuDe } from '../engine/tables';
import { autoExposureMods, drawWaterDisease, isWounded, sourceExposureMod, waterExposureDe } from '../engine/waterExposure';
import { t } from '../i18n';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { entreeDeMaladie } from '../engine/journal.testkit';
import { applierDe } from './cascade';
import { applyEffects, etapesDExpositionHydrique, type WaterExposureKind } from './combatEffects';
import { worldStep } from './rollSeam';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

const immersion = { mode: 'immersion', source: 'eau-du-banc' } as const;
const provenance = { book: 'livre-du-banc', page: 1 } as const;

function catalogueHydrique(version: 'A' | 'B', avecEnjeu = true) {
  const a = version === 'A';
  const sides = a ? 12 : 20;
  const maladieBasse = `maladie-basse-${version.toLowerCase()}`;
  const maladieHaute = `maladie-haute-${version.toLowerCase()}`;
  const heures = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unit: 'hours' } as const);
  const references = catalogueDeTest({
    'books.json': [{ id: provenance.book, type: 'books', label: 'Livre du banc', abbr: 'BANC', language: 'fr', folder: null }],
    'skills.json': [{
      id: 'resistance', type: 'skills', label: `Aptitude ${version}`, desc: 'Compétence du banc',
      characteristic: a ? 'endurance' : 'intelligence', acces: 'base', source: provenance,
    }],
    'etats.json': [{
      id: 'hemorragique', type: 'etats', label: 'État du banc', desc: 'État du banc',
      marqueCouleur: '#aa1100', source: provenance,
    }],
    'maladies.json': [maladieBasse, maladieHaute].map((id) => ({
      id, type: 'maladies', label: `Maladie du banc ${id}`, desc: 'Maladie du banc',
      contractDifficulty: 'intermediaire', incubation: heures(a ? 2 : 5), duration: heures(a ? 7 : 11), symptoms: [], source: provenance,
    })),
    'stakes.json': avecEnjeu ? [{
      id: 'exposition-a-l-eau', type: 'stakes', cascade: 'combat', label: 'Enjeu du banc',
      template: 'Maladie du banc', form: 'descripteur', entryCategory: 'maladies', source: provenance,
    }] : [],
  });
  const fiche = {
    id: 'eau-du-banc', type: 'water-exposure', label: `Eau ${version}`, maison: 'Fixture du banc hydrique',
    test: { skill: { id: 'resistance' }, characteristic: 'force', difficulty: a ? 'intermediaire' : 'complexe' },
    rollModPerNegativeSL: a ? 2 : 3,
    modifiers: [
      { id: immersion.source, label: `Source ${version}`, mod: a ? -12 : 5, appliesTo: ['ingestion', 'immersion'], table: 'source-d-eau' },
      { id: 'restantes', label: 'Blessures restantes', mod: a ? -25 : -5, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'woundsRemaining', op: '<=', value: 1 } },
      { id: 'perdues', label: 'Blessures perdues', mod: a ? -15 : -5, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'woundsLost', op: '>=', value: 5 } },
      { id: 'etat-present', label: 'État présent', mod: -4, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'hasCondition', condition: 'hemorragique' } },
      { id: 'pions', label: 'Pions', mod: -3, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'perCondition', condition: 'hemorragique' } },
    ],
    diseases: { die: { n: 1, sides }, entries: [
      { min: 1, max: 4, disease: maladieBasse },
      { min: 5, max: sides, disease: maladieHaute, rerollUnlessWounded: true },
    ] },
  };
  const parse = parserSousCatalogue(schema, fiche, references);
  if (!parse.success) throw parse.error;
  return catalogueDeTest({
    ...livreDe(references),
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    'water-exposure.json': parse.data,
  });
}

const catA = catalogueHydrique('A');
const catB = catalogueHydrique('B');
const temoins = [
  { cat: catA, version: 'A', sides: 12, source: -12, paires: [[48, 1], [56, 44]], penalites: [-25, -15], incubation: 120, duree: 420 },
  { cat: catB, version: 'B', sides: 20, source: 5, paires: [[67, 52], [71, 66]], penalites: [-5, -5], incubation: 300, duree: 660 },
] as const;
const allerRetour = [temoins[0], temoins[1], temoins[0]];

function groupe() {
  return [
    blesseDeTest(1, { id: 'blesse', kind: 'heros', characteristics: { endurance: 48, intelligence: 67 } }),
    combattantDeTest({ id: 'sain', kind: 'heros', characteristics: { endurance: 56, intelligence: 71 } }),
  ];
}

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ battle: null, scene: null, mode: 'exploration', pendingCascade: null, party: groupe() });
});

const echec = { roll: 99, target: 40, sl: drFixe(-20), success: verdictFixe(false) };
const reussite = { roll: 1, target: 40, sl: drFixe(3), success: verdictFixe(true) };
const contexte = { steps: [], index: 0 };

function sousCatalogue(catCourant: Catalogue): Banc['getState'] {
  return () => ({ ...banc.getState(), catalogue: catCourant });
}

function tirageFluvial(get: Banc['getState'], result = reussite) {
  const kind = 'fleuveExpositionTirage';
  const step = worldStep({
    kind, id: kind, worldOwner: true, label: t('eff.titreDeLEau'), cible: 40,
    verdict: { reussite: t('seuil.expose'), echec: t('seuil.nonExpose') },
    meta: { exposureMode: immersion.mode, exposureSource: immersion.source },
  });
  return applierDe(kind)!(get, banc.setState, { ...step, result }, undefined, contexte);
}

function etapes(kind: WaterExposureKind, get: Banc['getState']) {
  if (kind === 'fleuveExposition') return tirageFluvial(get)?.insert ?? [];
  banc.setState({ pendingCascade: null });
  applyEffects(get, banc.setState, [{ type: 'waterExposure', ...immersion, target: 'groupe' }]);
  return banc.getState().pendingCascade!.participants;
}

describe('exposition hydrique', () => {
  it('la table livrée partitionne toutes les faces de son dé', () => {
    const { diseases } = waterExposureDe(banc.getState().catalogue);
    let next = 1;
    for (const e of diseases.entries) {
      expect(e.min).toBe(next);
      expect(e.max).toBeGreaterThanOrEqual(e.min);
      next = e.max + 1;
    }
    expect(next).toBe(facesDuDe(deDeLaTableTiree(diseases)) + 1);
  });

  it('cumule les blessures et les pions en immersion sous A/B/A', () => {
    const [blesse, sain] = groupe();
    projeterLesEtats(blesse, [...blesse.conditions, { id: 'hemorragique', value: 2 }]);
    expect([isWounded(blesse), isWounded(sain)]).toEqual([true, false]);
    for (const { cat, version, source, penalites } of allerRetour) {
      expect(autoExposureMods(blesse, 'immersion', cat)).toEqual([
        { label: 'Blessures restantes', mod: penalites[0] }, { label: 'Blessures perdues', mod: penalites[1] },
        { label: 'État présent', mod: -4 }, { label: 'Pions ×2', mod: -6 },
      ]);
      expect(autoExposureMods(sain, 'immersion', cat)).toEqual([]);
      expect(autoExposureMods(blesse, 'ingestion', cat)).toEqual([]);
      expect(sourceExposureMod(immersion.source, cat)).toEqual({ label: `Source ${version}`, mod: source });
      expect(sourceExposureMod('source-inconnue', cat)).toBeNull();
      expect(sourceExposureMod(undefined, cat)).toBeNull();
    }
  });

  it('lit le dé et le bonus par DR, plafonne le jet modifié et relance sans blessure', () => {
    for (const { cat, version, sides } of allerRetour) {
      const basse = `maladie-basse-${version.toLowerCase()}`;
      const haute = `maladie-haute-${version.toLowerCase()}`;
      expect(drawWaterDisease(1, true, desEnSuite([2]), cat)).toEqual(version === 'A'
        ? { roll: 2, modified: 4, disease: basse, rerolled: 0 }
        : { roll: 2, modified: 5, disease: haute, rerolled: 0 });
      expect(drawWaterDisease(3, true, desEnSuite([2]), cat)).toEqual({
        roll: 2, modified: version === 'A' ? 8 : 11, disease: haute, rerolled: 0,
      });
      expect(drawWaterDisease(20, true, deMax, cat)).toEqual({ roll: sides, modified: sides, disease: haute, rerolled: 0 });
      expect(drawWaterDisease(0, false, desEnSuite([5, 2]), cat)).toEqual({ roll: 2, modified: 2, disease: basse, rerolled: 1 });
    }
  });

  it.each(['expositionHydrique', 'fleuveExposition'] as const)('%s monte les deux héros et contracte sous A/B/A', (kind) => {
    for (const { cat, version, source, penalites, paires, incubation, duree } of allerRetour) {
      banc.setState({ party: groupe() });
      const get = sousCatalogue(cat);
      const steps = etapes(kind, get);
      expect(steps.map((s) => [s.base, s.target])).toEqual(paires);
      expect(steps.map((s) => s.actorId)).toEqual(['blesse', 'sain']);
      expect(steps.map((s) => s.clamped)).toEqual([version === 'A' ? 5 : undefined, undefined]);
      const skill = waterExposureDe(cat).test.skill;
      for (const s of steps) {
        expect(s).toMatchObject({ kind, teste: { skill }, rollLabel: `Aptitude ${version}` });
        expect(s.teste?.skill).not.toBe(skill);
      }
      const ref = RULE_REF['exposition-hydrique'];
      const sourceAttendue = [`Source ${version}`, source, 'jet', ref];
      expect(steps.map((s) => s.mods?.map((m) => [m.label, m.value, m.famille, m.ref]))).toEqual([
        [sourceAttendue, ['Blessures restantes', penalites[0], 'jet', ref], ['Blessures perdues', penalites[1], 'jet', ref]],
        [sourceAttendue],
      ]);
      const hero = banc.getState().party[0];
      const id = `maladie-haute-${version.toLowerCase()}`;
      const libelle = `Maladie du banc ${id}`;
      expect(entreeDe('maladies', id, banc.getState().catalogue)).toBeUndefined();
      const out = applierDe(kind)!(get, banc.setState, { ...steps[0], result: echec }, hero, contexte);
      expect(banc.getState().party[0].diseases).toMatchObject([
        { id, phase: 'incubation', minutesLeft: incubation, durationMinutes: duree },
      ]);
      expect(out?.applique).toEqual([
        { sorte: 'ligne', texte: expect.stringContaining(libelle) },
        entreeDeMaladie(hero.id, id, nomDe(hero)),
      ]);
    }
  });

  /** MUTATION : faire rendre `'porteur'` en dur par `contractionSansObjet` (`engine/disease.ts`) — la cause ment. */
  it('un immunisé tire sa maladie et ne la contracte pas : l’exposition le dit, sa cause nommée ; la réussite ne dit rien', () => {
    const immunise = { ...groupe()[0], diseaseImmunities: ['maladie-basse-a', 'maladie-haute-a'] };
    banc.setState({ party: [immunise] });
    const get = sousCatalogue(catA);
    const [step] = etapes('expositionHydrique', get);
    const out = applierDe('expositionHydrique')!(get, banc.setState, { ...step, result: echec }, immunise, contexte);
    expect(banc.getState().party[0].diseases ?? []).toEqual([]);
    expect(out?.applique).toEqual([
      { sorte: 'ligne', texte: expect.stringContaining('Maladie du banc maladie-haute-a') },
      { sorte: 'sansObjet', nom: nomDe(immunise), raison: { op: 'contractDisease', maladie: 'maladie-haute-a', cause: 'immunise' } },
    ]);
    expect(applierDe('expositionHydrique')!(get, banc.setState, { ...step, result: reussite }, immunise, contexte)?.applique).toEqual([]);
  });

  it('omet les modificateurs en ingestion sans source et refuse un enjeu absent', () => {
    const e = { mode: 'ingestion' } as const;
    const heroes = groupe();
    const [step] = etapesDExpositionHydrique(heroes, e, 'expositionHydrique', catA);
    expect(step).not.toHaveProperty('mods');
    expect(() => etapesDExpositionHydrique(heroes, e, 'expositionHydrique', catalogueHydrique('A', false)))
      .toThrow("stakeRef('combat/exposition-a-l-eau')");
  });

  it('nomme le document manquant uniquement quand il faut résoudre une exposition', () => {
    const absent = catalogueDeTest({});
    const [hero] = groupe();
    const [step] = etapesDExpositionHydrique([hero], immersion, 'expositionHydrique', catA);
    const get = sousCatalogue(absent);
    const diagnostic = /\[exposition hydrique\].*water-exposure\.json/;
    expect(() => autoExposureMods(hero, 'immersion', absent)).toThrow(diagnostic);
    expect(() => sourceExposureMod(immersion.source, absent)).toThrow(diagnostic);
    expect(() => drawWaterDisease(0, true, deMax, absent)).toThrow(diagnostic);
    expect(etapesDExpositionHydrique([], immersion, 'expositionHydrique', absent)).toEqual([]);
    expect(() => etapesDExpositionHydrique([hero], immersion, 'expositionHydrique', absent)).toThrow(diagnostic);
    expect(tirageFluvial(get, echec)?.insert).toBeUndefined();
    expect(() => tirageFluvial(get)).toThrow(diagnostic);
    const appliquer = applierDe('expositionHydrique')!;
    expect(appliquer(get, banc.setState, step, hero, contexte)).toBeUndefined();
    expect(appliquer(get, banc.setState, { ...step, result: echec }, undefined, contexte)).toBeUndefined();
    expect(appliquer(get, banc.setState, { ...step, result: reussite }, hero, contexte)?.applique).toEqual([]);
    expect(hero.diseases ?? []).toEqual([]);
    expect(() => appliquer(get, banc.setState, { ...step, result: echec }, hero, contexte)).toThrow(diagnostic);
  });
});
