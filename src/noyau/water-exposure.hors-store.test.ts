import { projeterLesEtats } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/voyage/water-exposure';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { nomDe } from '../engine/nom';
import { RULE_REF } from '../engine/ruleRefs';
import { deDeLaTableTiree, facesDuDe } from '../engine/tables';
import { autoExposureMods, isWounded, sourceExposureMod, waterExposureDe } from '../engine/waterExposure';
import { t } from '../i18n';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applierDe } from './cascade';
import { appliquerEnChaine } from './cascade.testkit';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import { applyEffects } from './effets/effets';
import { etapesDExpositionHydrique, type WaterExposureKind } from './effets/exposition';
import { worldStep } from './etapesSansTest';
import { nightBands } from './nightBands';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

const immersion = { mode: 'immersion', source: 'eau-du-banc' } as const;
const provenance = { book: 'livre-du-banc', page: 1 } as const;

function catalogueHydrique(version: 'A' | 'B', avecEnjeu = true) {
  const a = version === 'A';
  const sides = a ? 12 : 20;
  const maladieBasse = `maladie-basse-${version.toLowerCase()}`;
  const maladieHaute = `maladie-haute-${version.toLowerCase()}`;
  const heures = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unite: 'hours' } as const);
  const references = catalogueDeTest({
    'books.json': [{ id: provenance.book, type: 'books', label: 'Livre du banc', abbr: 'BANC', langue: 'fr', folder: null }],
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
      contractDifficulty: 'intermediaire', incubation: heures(a ? 2 : 5), duration: heures(a ? 7 : 11), symptoms: [], source: provenance, apresGuerison: 'immunite',
    })),
    'stakes.json': avecEnjeu ? [{
      id: 'exposition-a-l-eau', type: 'stakes', cascade: 'combat', label: 'Enjeu du banc',
      template: 'Maladie du banc', form: 'descripteur', entryCategory: 'maladies', source: provenance,
    }] : [],
  });
  const fiche = {
    id: 'eau-du-banc', type: 'water-exposure', label: `Eau ${version}`, source: provenance,
    test: { skill: { id: 'resistance' }, characteristic: 'force', difficulty: a ? 'intermediaire' : 'complexe' },
    modDuJetParDRNegatif: a ? 2 : 3,
    modificateurs: [
      { id: immersion.source, label: `Source ${version}`, mod: a ? -12 : 5, appliesTo: ['ingestion', 'immersion'], table: 'source-d-eau' },
      { id: 'restantes', label: 'Blessures restantes', mod: a ? -25 : -5, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'woundsRemaining', op: '<=', value: 1 } },
      { id: 'perdues', label: 'Blessures perdues', mod: a ? -15 : -5, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'woundsLost', op: '>=', value: 5 } },
      { id: 'etat-present', label: 'État présent', mod: -4, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'hasCondition', etat: 'hemorragique' } },
      { id: 'pions', label: 'Pions', mod: -3, appliesTo: ['immersion'], table: 'blessures-et-etats', auto: { kind: 'perCondition', etat: 'hemorragique' } },
    ],
    diseases: { die: { n: 1, sides }, entries: [
      { min: 1, max: 4, disease: maladieBasse, rerollUnlessWounded: true },
      { min: 5, max: sides, disease: maladieHaute },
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
    blesseDeTest(1, { id: 'blesse', camp: 'groupe', characteristics: { endurance: 48, intelligence: 67 } }),
    combattantDeTest({ id: 'sain', camp: 'groupe', characteristics: { endurance: 56, intelligence: 71 } }),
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

/** La bande `step`, réduite à la rangée `id` jouée à `result`. */
const jouee = (step: CascadeStep, id: string, result: BatchParticipant['result']): CascadeStep =>
  ({ ...step, participants: step.participants!.filter((r) => r.id === id).map((r) => ({ ...r, result })) });

/** Joue la bande d'exposition `step`, la rangée de `hero` tombée à `result`, puis ses tirages de maladie aux dés `des` ; rend les
 *  tirages `[naturel, retenu, maladie]` et ce que l'exposition a dit. */
function contracter(get: Banc['getState'], step: CascadeStep, hero: Combatant, result: BatchParticipant['result'], des: readonly number[]) {
  const { etapes: jouees, applique } = appliquerEnChaine(get, banc.setState, jouee(step, hero.id, result), desEnSuite([...des]), { hero });
  return { tirages: jouees.flatMap(({ table }) => (table?.result ? [[table.result.roll, table.result.die, table.result.id]] : [])), applique };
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

  it('lit le dé et le bonus par DR négatif, borné au dé, et retire la rangée du blessé à un porteur sain (MSRC 54 l.41-55)', () => {
    for (const { cat, version, sides } of allerRetour) {
      const basse = `maladie-basse-${version.toLowerCase()}`;
      const haute = `maladie-haute-${version.toLowerCase()}`;
      const tirages = (rang: 0 | 1, sl: number, ...des: number[]) => {
        banc.setState({ party: groupe() });
        const get = sousCatalogue(cat);
        const [step] = etapes('expositionHydrique', get);
        return contracter(get, step, banc.getState().party[rang], { ...echec, sl: drFixe(sl) }, des).tirages;
      };
      expect(tirages(0, -1, 2)).toEqual(version === 'A' ? [[2, 4, basse]] : [[2, 5, haute]]);
      expect(tirages(0, -3, 2)).toEqual([[2, version === 'A' ? 8 : 11, haute]]);
      expect(tirages(0, -20, sides)).toEqual([[sides, sides, haute]]);
      expect(tirages(1, 0, 2, 5)).toEqual([[2, 2, basse], [5, 5, haute]]);
    }
  });

  it('un porteur sain retire autant de fois qu’il faut : vingt rangées refusées, puis la première admissible (MSRC 54 l.55, #5432)', () => {
    const get = sousCatalogue(catA);
    const [step] = etapes('expositionHydrique', get);
    const { tirages } = contracter(get, step, banc.getState().party[1], { ...echec, sl: drFixe(0) }, [...Array.from({ length: 20 }, () => 3), 5]);
    expect(tirages.map(([, , maladie]) => maladie)).toEqual([...Array.from({ length: 20 }, () => 'maladie-basse-a'), 'maladie-haute-a']);
    expect(banc.getState().party[1].diseases).toMatchObject([{ id: 'maladie-haute-a' }]);
  });

  it.each(['expositionHydrique', 'fleuveExposition'] as const)('%s monte les deux héros et contracte sous A/B/A', (kind) => {
    for (const { cat, version, source, penalites, paires, incubation, duree } of allerRetour) {
      banc.setState({ party: groupe() });
      const get = sousCatalogue(cat);
      const [bande, ...autres] = etapes(kind, get);
      expect([bande.kind, autres]).toEqual([kind, []]);
      const rangees = bande.participants!;
      expect(rangees.map((s) => [s.base, s.target])).toEqual(paires);
      expect(rangees.map((s) => s.id)).toEqual(['blesse', 'sain']);
      expect(rangees.map((s) => s.clamped)).toEqual([version === 'A' ? 5 : undefined, undefined]);
      const skill = waterExposureDe(cat).test.skill;
      for (const s of rangees) expect(s).toMatchObject({ teste: { skill }, label: `Aptitude ${version}` });
      const ref = RULE_REF['exposition-hydrique'];
      const sourceAttendue = [`Source ${version}`, source, 'jet', ref];
      expect(rangees.map((s) => s.mods?.map((m) => [m.label, m.value, m.famille, m.ref]))).toEqual([
        [sourceAttendue, ['Blessures restantes', penalites[0], 'jet', ref], ['Blessures perdues', penalites[1], 'jet', ref]],
        [sourceAttendue],
      ]);
      const hero = banc.getState().party[0];
      const id = `maladie-haute-${version.toLowerCase()}`;
      expect(entreeDe('maladies', id, banc.getState().catalogue)).toBeUndefined();
      const out = contracter(get, bande, hero, echec, [1]);
      expect(banc.getState().party[0].diseases).toMatchObject([
        { id, phase: 'incubation', minutesLeft: incubation, durationMinutes: duree },
      ]);
      expect(out.applique).toEqual([
        { sorte: 'fait', fait: { genre: 'maladie', cible: hero.id, camp: 'groupe', id, valeur: 1, issue: 'contractee' }, nom: nomDe(hero) },
      ]);
    }
  });

  it('la fabrique des bandes de nuit laisse chaque bande d’exposition à l’eau telle quelle (#4172)', () => {
    const bandes = (['expositionHydrique', 'fleuveExposition'] as const).flatMap((kind) => etapesDExpositionHydrique(sousCatalogue(catA), groupe(), immersion, kind));
    expect(nightBands(bandes)).toEqual(bandes);
  });

  /** MUTATION : faire rendre `'porteur'` en dur par `contractionSansObjet` (`engine/disease.ts`) — la cause ment. */
  it('un immunisé tire sa maladie et ne la contracte pas : l’exposition le dit, sa cause nommée ; la réussite ne dit rien', () => {
    const immunise = { ...groupe()[0], maladiesSurvecues: ['maladie-basse-a', 'maladie-haute-a'] };
    banc.setState({ party: [immunise] });
    const get = sousCatalogue(catA);
    const [step] = etapes('expositionHydrique', get);
    const out = contracter(get, step, immunise, echec, [1]);
    expect(banc.getState().party[0].diseases ?? []).toEqual([]);
    expect(out.applique).toEqual([
      { sorte: 'sansObjet', nom: nomDe(immunise), raison: { op: 'contractDisease', maladie: 'maladie-haute-a', cause: 'immunise' } },
    ]);
    const reussie = jouee(step, immunise.id, reussite);
    expect(applierDe('expositionHydrique')!(get, banc.setState, reussie, undefined, contexte)?.insert).toEqual([]);
    expect(reussie.participants![0].outcome).toEqual([]);
  });

  it('omet les modificateurs en ingestion sans source et refuse un enjeu absent', () => {
    const e = { mode: 'ingestion' } as const;
    const heroes = groupe();
    const [step] = etapesDExpositionHydrique(sousCatalogue(catA), heroes, e, 'expositionHydrique');
    for (const r of step.participants!) expect(r).not.toHaveProperty('mods');
    expect(() => etapesDExpositionHydrique(sousCatalogue(catalogueHydrique('A', false)), heroes, e, 'expositionHydrique'))
      .toThrow("stakeRef('combat/exposition-a-l-eau')");
  });

  it('nomme le document manquant uniquement quand il faut résoudre une exposition', () => {
    const absent = catalogueDeTest({});
    const [hero] = groupe();
    const [step] = etapesDExpositionHydrique(sousCatalogue(catA), [hero], immersion, 'expositionHydrique');
    const get = sousCatalogue(absent);
    const diagnostic = /\[exposition hydrique\].*water-exposure\.json/;
    expect(() => autoExposureMods(hero, 'immersion', absent)).toThrow(diagnostic);
    expect(() => sourceExposureMod(immersion.source, absent)).toThrow(diagnostic);
    expect(etapesDExpositionHydrique(get, [], immersion, 'expositionHydrique')).toEqual([]);
    expect(() => etapesDExpositionHydrique(get, [hero], immersion, 'expositionHydrique')).toThrow(diagnostic);
    expect(tirageFluvial(get, echec)?.insert).toBeUndefined();
    expect(() => tirageFluvial(get)).toThrow(diagnostic);
    const appliquer = applierDe('expositionHydrique')!;
    expect(appliquer(get, banc.setState, jouee(step, hero.id, null), undefined, contexte)?.insert).toEqual([]);
    expect(appliquer(get, banc.setState, jouee(step, 'absent', echec), undefined, contexte)?.insert).toEqual([]);
    expect(appliquer(get, banc.setState, jouee(step, hero.id, reussite), undefined, contexte)?.insert).toEqual([]);
    expect(hero.diseases ?? []).toEqual([]);
    expect(() => appliquer(get, banc.setState, jouee(step, hero.id, echec), undefined, contexte)).toThrow(diagnostic);
  });
});
