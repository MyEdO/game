import { elanFixe } from './elan.testkit';
import { catalogueDeTest, type LivreDeTest, livreDe, NAVIGATION_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  rollSeaWeather, rollWindDirection, windAspect, tickWindForce, tickWindForceDay, windEffect, windAdjustedM,
  visibilityDRPenalty, visibilityTestDRMods, precipitationTestMods, dailyWaterLitres, windForces,
  seaExposureTestsPerDay, precipitationDef, VENT_DOMINANT,
} from './seaWeather';
import { temperatureDef } from './travelStages';
import { lignesDe } from './modLine.testkit';
import { RULE_REF } from './ruleRefs';
import { t } from '../i18n';
import type { RNG } from './dice';
import { baseTestModLines } from './combat';
import type { Combatant } from './types';
import { navigationDeTest } from '../data/schemas/catalogue/navigationDeTest.testkit';
import { aucunDe, desEnSuite } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const source = { book: 'livre-meteo-de-test', page: 1 };
const die = { n: 1, sides: 10 };
type EffetsDuVent = NonNullable<LivreDeTest['sea-weather.json']>['vents'][number]['effet'];
const effet: EffetsDuVent = { arriere: {}, lateral: {}, face: {} };
const axe = (id: string) => ({ id, label: id, source });
const force = (id: string, standard: EffetsDuVent, clinfoc = effet) => ({
  ...axe(id), effet: standard, effetClinfoc: clinfoc,
});
const modPhysique = (mod: number) => ({ mod, skills: [{ id: 'athletisme' }, { id: 'escalade' }, { id: 'projectiles', spec: 'poudre-noire' }] });
const modManoeuvre = (mod: number) => ({ mod, skills: ['commandement', 'orientation', 'perception', 'ramer', 'voile'].map((id) => ({ id })) });
const navigation = navigationDeTest(source);
const catMeteo = catalogueDeTest({
  ...NAVIGATION_DE_TEST,
  'books.json': [{ id: source.book, type: 'books', label: 'Météo de test', abbr: 'TEST', language: 'VF', folder: null }],
  'sea-navigation.json': navigation,
  'trappings.json': [...navigation.longsVoyages.vivresDeCale, navigation.longsVoyages.tonneauDeCale].map(({ id }) => ({
    id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, source,
  })),
  'reglesOptionnelles.json': [{
    id: 'mer-eau-litres-mediane', type: 'reglesOptionnelles', label: 'Régime médian', ref: 'MDG 14 l.242',
    group: 'Voyage', kind: 'param', default: 3, min: 2, max: 3, source,
  }],
  'weather.json': {
    type: 'weather', id: 'weather', label: 'Météo de test', seasons: [], physicalTestChars: [], conditions: [],
    temperatures: [
      { ...axe('caniculaire'), testEveryHours: 2, difficulty: 'intermediaire', exposure: 'chaleur', litresParJour: 4 },
      { ...axe('chaude'), testEveryHours: 4, difficulty: 'accessible', exposure: 'chaleur', litresParJour: 3 },
      axe('mediane'),
      { ...axe('froide'), testEveryHours: 4, difficulty: 'accessible', exposure: 'froid' },
      { ...axe('glaciale'), testEveryHours: 2, difficulty: 'intermediaire', exposure: 'froid' },
    ],
  },
  'sea-weather.json': {
    type: 'sea-weather', id: 'meteo-de-test', label: 'Météo de test', source,
    table: { die, entries: [
      { min: 1, max: 1, precipitations: { id: 'aucune' }, temperature: { id: 'caniculaire' }, visibilite: { id: 'degage' }, vent: { id: 'calme-plat' }, source },
      { min: 2, max: 2, precipitations: { id: 'aucune' }, temperature: { id: 'chaude' }, visibilite: { id: 'degage' }, vent: { id: 'legere-brise' }, source },
      { min: 9, max: 9, precipitations: { id: 'legeres' }, temperature: { id: 'froide' }, visibilite: { id: 'brouillard' }, vent: { id: 'violente-tempete' }, source },
      { min: 14, max: 14, precipitations: { id: 'aucune' }, temperature: { id: 'glaciale' }, visibilite: { id: 'degage' }, vent: { id: 'calme-plat' }, source },
    ] },
    seasonMod: { saisons: { printemps: 2, ete: 0, automne: 2, hiver: 4 }, source },
    warmSeaMod: -2,
    precipitations: [
      axe('aucune'),
      { ...axe('legeres'), skillMods: [modPhysique(-10)] },
      { ...axe('abondantes'), skillMods: [modPhysique(-20), modManoeuvre(-10)] },
      { ...axe('tres-abondantes'), skillMods: [modPhysique(-30), modManoeuvre(-20)], otherMod: -10 },
    ],
    visibilites: [
      axe('degage'),
      { ...axe('brume'), drPenalty: -1, beyondM: 20 },
      { ...axe('brouillard'), drPenalty: -2, beyondM: 10 },
      { ...axe('puree-de-pois'), drPenalty: -3, beyondM: 5 },
    ],
    vents: [
      force('calme-plat', { ...effet, arriere: { encalmine: true } }),
      force('legere-brise', { ...effet, arriere: { pctSail: 0, pctOther: 0 }, face: { pctSail: -10 } }, { ...effet, arriere: { pctSail: 10 } }),
      force('brise-fraiche', { ...effet, lateral: { virement: true, pctSail: 10 } }),
      force('vent-modere', { arriere: { pctSail: 25, pctOther: 0 }, lateral: { pctSail: 25, virement: true }, face: { pctSail: -50, pctOther: -10 } }),
      force('vent-violent', { ...effet, lateral: { affaler: true, pctOther: -5 } }, { ...effet, arriere: { pctSail: 50 } }),
      force('violente-tempete', effet),
    ],
    windTickThreshold: 1, windTicksPerDay: 4,
    roseDesVents: { die, entries: [
      { min: 1, max: 6, direction: 'dominant', source },
      { min: 7, max: 7, direction: 'nord', source },
      { min: 10, max: 10, direction: 'est', source },
    ] },
    effetDuVentGreementDelta: { arriere: 10, lateral: 10, face: 5 },
    affaler: { difficulty: 'intermediaire', failCritLocation: { id: 'coque' }, driftPctOfSpeed: 0 },
    encalmine: { currentM: 0, towM: 0, towManDR: 0 },
  },
});

/** Somme des lignes du canal Précipitations (MDG 13 l.185-200). */
const precipMod = (precip: string, skill?: Parameters<typeof precipitationTestMods>[1]): number =>
  precipitationTestMods(precip, skill, catMeteo).reduce((s, m) => s + m.value, 0);

/** RNG scripté : rend la file de valeurs (clampée au domaine demandé). */
const seq = (...vals: number[]): RNG => desEnSuite(vals, { boucle: true, borne: true });

describe('rollSeaWeather — MÉTÉO DE LA MER DES GRIFFES (MDG 13 l.164-181)', () => {
  it('nomme le document manquant avant tout tirage', () => {
    const vide = catalogueDeTest({});
    expect(() => rollSeaWeather('ete', aucunDe, false, vide)).toThrow('document sea-weather.json');
    expect(() => rollWindDirection(aucunDe, VENT_DOMINANT, vide)).toThrow('document sea-weather.json');
    expect(() => tickWindForce('legere-brise', aucunDe, vide)).toThrow('document sea-weather.json');
    expect(() => tickWindForceDay('legere-brise', aucunDe, vide)).toThrow('document sea-weather.json');
    expect(() => windForces(vide)).toThrow('document sea-weather.json');
  });

  it('1d10 par aspect, été sans modificateur : 1 → Aucune/Caniculaire/Dégagé/Calme plat', () => {
    const w = rollSeaWeather('ete', seq(1, 1, 1, 1), false, catMeteo);
    expect(w).toEqual({ precipitations: 'aucune', temperature: 'caniculaire', visibilite: 'degage', vent: 'calme-plat' });
  });

  it('hiver : +4 au résultat (l.164) — un 10 devient 14 (Aucune/Glaciale/Dégagé/Calme plat)', () => {
    const w = rollSeaWeather('hiver', seq(10, 10, 10, 10), false, catMeteo);
    expect(w).toEqual({ precipitations: 'aucune', temperature: 'glaciale', visibilite: 'degage', vent: 'calme-plat' });
  });

  it('automne/printemps : +2 (l.164) — un 7 devient 9 (Légères/Froide/Brouillard/Violente tempête)', () => {
    const w = rollSeaWeather('automne', seq(7, 7, 7, 7), false, catMeteo);
    expect(w).toEqual({ precipitations: 'legeres', temperature: 'froide', visibilite: 'brouillard', vent: 'violente-tempete' });
  });

  it('mer chaude : −2 (min 1) sur Température et Visibilité SEULEMENT (l.166)', () => {
    const w = rollSeaWeather('ete', seq(2, 2, 2, 2), true, catMeteo);
    expect(w.precipitations).toBe('aucune'); // 2 (non modifié)
    expect(w.temperature).toBe('caniculaire'); // 2−2 → min 1
    expect(w.visibilite).toBe('degage');
    expect(w.vent).toBe('legere-brise'); // 2 (non modifié)
  });
});

describe('vents — rose, aspect, mise à jour (MDG 13 l.250-272)', () => {
  it('rose des vents : 1-6 = dominant (ouest sur la Mer des Griffes), 7 nord, 8 sud, 9 ouest, 10 est', () => {
    expect(rollWindDirection(seq(3), VENT_DOMINANT, catMeteo)).toBe('ouest');
    expect(rollWindDirection(seq(7), VENT_DOMINANT, catMeteo)).toBe('nord');
    expect(rollWindDirection(seq(10), VENT_DOMINANT, catMeteo)).toBe('est');
    expect(rollWindDirection(seq(4), 'nord', catMeteo)).toBe('nord'); // dominant paramétrable
  });

  it('aspect : cap nord + vent du nord = de face ; + vent du sud = arrière ; + vent d’est/ouest = latéral (l.262-270)', () => {
    expect(windAspect('nord', 'nord')).toBe('face');
    expect(windAspect('nord', 'sud')).toBe('arriere');
    expect(windAspect('nord', 'est')).toBe('lateral');
    expect(windAspect('ouest', 'est')).toBe('arriere');
  });

  it('tickWindForce : 1 sur 1d10 → ±1 cran ; bornes Calme plat → Légère brise / Tempête → Vent violent (l.272)', () => {
    expect(tickWindForce('vent-modere', seq(5), catMeteo)).toBe('vent-modere'); // pas de 1 → inchangé
    expect(tickWindForce('vent-modere', seq(1, 3), catMeteo)).toBe('vent-violent'); // 1 puis d10 ≤ 5 = forcir
    expect(tickWindForce('vent-modere', seq(1, 8), catMeteo)).toBe('brise-fraiche'); // mollir
    expect(tickWindForce('calme-plat', seq(1, 8), catMeteo)).toBe('legere-brise'); // ne peut que forcir
    expect(tickWindForce('violente-tempete', seq(1, 3), catMeteo)).toBe('vent-violent'); // ne peut que mollir
    expect(windForces(catMeteo)).toHaveLength(6);
  });

  /** RNG scripté STRICT : chaque valeur servie une fois, `consumed` compte les d10 tirés. */
  const file = (...vals: number[]): RNG & { consumed: () => number } => {
    let i = 0;
    return {
      int: (min, max) => { if (i >= vals.length) throw new Error('file épuisée'); return Math.min(max, Math.max(min, vals[i++])); },
      consumed: () => i,
    };
  };

  it('tickWindForceDay : aube, midi, crépuscule, minuit = 4 d10 par jour (l.272)', () => {
    const calme = file(5, 7, 2, 10);
    expect(tickWindForceDay('vent-modere', calme, catMeteo)).toBe('vent-modere');
    expect(calme.consumed()).toBe(4);
    const deuxCrans = file(1, 3, 6, 1, 3, 9);
    expect(tickWindForceDay('brise-fraiche', deuxCrans, catMeteo)).toBe('vent-violent');
    expect(deuxCrans.consumed()).toBe(6);
    const mollit = file(4, 1, 8, 4, 4);
    expect(tickWindForceDay('brise-fraiche', mollit, catMeteo)).toBe('legere-brise');
    expect(mollit.consumed()).toBe(5);
  });

  it('tickWindForceDay : bornes Calme plat et Violente tempête à chaque moment (l.272)', () => {
    expect(tickWindForceDay('calme-plat', file(1, 8, 1, 3, 1, 3, 1, 3), catMeteo)).toBe('vent-violent');
    expect(tickWindForceDay('violente-tempete', file(1, 3, 1, 8, 2, 2), catMeteo)).toBe('vent-modere');
    expect(tickWindForceDay('violente-tempete', file(1, 8, 1, 3, 1, 3, 1, 3), catMeteo)).toBe('violente-tempete');
  });
});

describe('windEffect / windAdjustedM — EFFET DU VENT (MDG 13 l.276-286 ; Clinfoc ch.12 l.256-264)', () => {
  it('vent modéré arrière : +25 % voiles / +0 % autres ; de face : −50 % / −10 %', () => {
    expect(windEffect('vent-modere', 'arriere', 'none', catMeteo)).toMatchObject({ pctSail: 25, pctOther: 0 });
    expect(windEffect('vent-modere', 'face', 'none', catMeteo)).toMatchObject({ pctSail: -50, pctOther: -10 });
    expect(windAdjustedM(6, windEffect('vent-modere', 'arriere', 'none', catMeteo), 'voiles')).toBe(8); // 6 × 1,25 = 7,5 → 8
    expect(windAdjustedM(6, windEffect('vent-modere', 'face', 'none', catMeteo), 'voiles')).toBe(3);
    expect(windAdjustedM(6, windEffect('vent-modere', 'face', 'none', catMeteo), 'autres')).toBe(5); // autres : −10 %
    expect(windAdjustedM(6, windEffect('vent-modere', 'face', 'none', catMeteo), undefined)).toBe(6);
  });

  it('calme plat → Encalminé (voiles) ; vent violent latéral → Affaler les voiles (null pour un voilier)', () => {
    expect(windAdjustedM(6, windEffect('calme-plat', 'arriere', 'none', catMeteo), 'voiles')).toBeNull();
    expect(windEffect('vent-violent', 'lateral', 'none', catMeteo).affaler).toBe(true);
    expect(windAdjustedM(6, windEffect('vent-violent', 'lateral', 'none', catMeteo), 'voiles')).toBeNull();
    expect(windAdjustedM(6, windEffect('vent-violent', 'lateral', 'none', catMeteo), 'autres')).toBe(6); // autres : −5 % → 5,7 → 6
  });

  it('brise fraîche latérale : Virement de bord + 10 % (le bonus exige un Test réussi, l.302-304)', () => {
    const c = windEffect('brise-fraiche', 'lateral', 'none', catMeteo);
    expect(c.virement).toBe(true);
    expect(c.pctSail).toBe(10);
  });

  it('Clinfoc (ch.12) : vent violent arrière +50 % voiles ; légère brise arrière +10 % au lieu de +0', () => {
    expect(windEffect('vent-violent', 'arriere', 'clinfoc', catMeteo).pctSail).toBe(50);
    expect(windEffect('legere-brise', 'arriere', 'clinfoc', catMeteo).pctSail).toBe(10);
    expect(windEffect('legere-brise', 'arriere', 'none', catMeteo).pctSail).toBe(0);
    // La colonne « autres propulsions » reste celle du tableau standard.
    expect(windEffect('legere-brise', 'arriere', 'clinfoc', catMeteo).pctOther).toBe(0);
  });

  it('Gréement de course (MSRC 12 l.137) : +10 % voiles vent arrière/de côté ; vent contraire malus réduit de 5 %', () => {
    // Vent arrière : std +25 % → +35 % ; vent de côté : std +25 % (avec Virement conservé) → +35 %.
    expect(windEffect('vent-modere', 'arriere', 'greement', catMeteo).pctSail).toBe(35);
    const lat = windEffect('vent-modere', 'lateral', 'greement', catMeteo);
    expect(lat.pctSail).toBe(35);
    expect(lat.virement).toBe(true); // le Gréement ne supprime pas la contrainte de Virement de bord
    // Vent contraire : malus réduit de 5 % (std −50 % → −45 %) ; légère brise de face −10 % → −5 %.
    expect(windEffect('vent-modere', 'face', 'greement', catMeteo).pctSail).toBe(-45);
    expect(windEffect('legere-brise', 'face', 'greement', catMeteo).pctSail).toBe(-5);
    // Voiles affalées / Encalminé : le gréement n'aide pas (cellule inchangée).
    expect(windEffect('vent-violent', 'lateral', 'greement', catMeteo).affaler).toBe(true);
    expect(windEffect('calme-plat', 'arriere', 'greement', catMeteo).encalmine).toBe(true);
    // Le % « autres propulsions » n'est pas touché (voiles seulement).
    expect(windEffect('vent-modere', 'face', 'greement', catMeteo).pctOther).toBe(-10);
  });
});

describe('effets d’ambiance — Précipitations / Température / Visibilité (MDG 13 l.187-243)', () => {
  it('Visibilité : Brume −1 DR au-delà de 20 m ; Purée de pois −3 DR au-delà de 5 m ; rien en deçà', () => {
    expect(visibilityDRPenalty('brume', 25, catMeteo)).toBe(-1);
    expect(visibilityDRPenalty('brume', 15, catMeteo)).toBe(0);
    expect(visibilityDRPenalty('puree-de-pois', 6, catMeteo)).toBe(-3);
    expect(visibilityDRPenalty('degage', 500, catMeteo)).toBe(0);
  });

  it('Précipitations : Abondantes = −20 Athlétisme, −10 Voile ; Très abondantes = −10 « tous les autres Tests »', () => {
    expect(precipMod('abondantes', { id: 'athletisme' })).toBe(-20);
    expect(precipMod('abondantes', { id: 'voile' })).toBe(-10);
    expect(precipMod('abondantes', { id: 'charme' })).toBe(0);
    expect(precipMod('tres-abondantes', { id: 'charme' })).toBe(-10);
    expect(precipMod('aucune', { id: 'voile' })).toBe(0);
  });

  it('Précipitations : le canal rend UNE ligne « Météo » de famille circonstance, et frappe le Test de Caractéristique en Très abondantes', () => {
    expect(precipitationTestMods('tres-abondantes', { id: 'voile' }, catMeteo)).toEqual([{ label: t('tp.modWeather', { weather: precipitationDef('tres-abondantes', catMeteo).label }), value: -20, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]);
    expect(precipMod('tres-abondantes')).toBe(-10);
    expect(precipMod('abondantes')).toBe(0);
    expect(precipitationTestMods(undefined, { id: 'voile' }, catMeteo)).toEqual([]);
    expect(precipitationTestMods('aucune', { id: 'voile' }, catMeteo)).toEqual([]);
  });

  it('les malus visibles de pluie et de brume suivent le catalogue passé', () => {
    const meteo = catMeteo['sea-weather.json'];
    const autre = catalogueDeTest({
      'sea-weather.json': {
        ...meteo,
        precipitations: [{ ...axe('abondantes'), label: 'Averse du témoin', skillMods: [modManoeuvre(-5)] }],
        visibilites: [{ ...axe('brume'), label: 'Brume du témoin', drPenalty: -4, beyondM: 20 }],
      },
    });
    expect([catMeteo, autre, catMeteo].map((cat) => ({
      pluie: precipitationTestMods('abondantes', { id: 'voile' }, cat)[0],
      brume: visibilityTestDRMods('brume', 25, cat)[0],
    }))).toMatchObject([
      { pluie: { value: -10 }, brume: { dr: -1 } },
      { pluie: { value: -5, label: t('tp.modWeather', { weather: 'Averse du témoin' }) }, brume: { dr: -4, label: 'Brume du témoin' } },
      { pluie: { value: -10 }, brume: { dr: -1 } },
    ]);
  });

  it('Précipitations : Projectiles ne subit le malus QUE pour Poudre noire (#162)', () => {
    expect(precipMod('legeres', { id: 'projectiles', spec: 'arc' })).toBe(0);
    expect(precipMod('legeres', { id: 'projectiles', spec: 'poudre-noire' })).toBe(-10);
    expect(precipMod('legeres', { id: 'projectiles' })).toBe(0);
    expect(precipMod('abondantes', { id: 'projectiles', spec: 'arc' })).toBe(0);
    expect(precipMod('abondantes', { id: 'projectiles', spec: 'poudre-noire' })).toBe(-20);
    expect(precipMod('tres-abondantes', { id: 'projectiles', spec: 'arc' })).toBe(-10);
    expect(precipMod('tres-abondantes', { id: 'projectiles', spec: 'poudre-noire' })).toBe(-30);
  });

  it('Température : Caniculaire = Test toutes les 2 h Intermédiaire (+0), 4 L/jour ; Glaciale = 2 h, froid', () => {
    expect(temperatureDef('caniculaire', catMeteo)).toMatchObject({ testEveryHours: 2, difficulty: 'intermediaire', exposure: 'chaleur' });
    expect(temperatureDef('glaciale', catMeteo)).toMatchObject({ testEveryHours: 2, exposure: 'froid' });
    expect(temperatureDef('mediane', catMeteo).testEveryHours).toBeUndefined();
    expect(dailyWaterLitres('caniculaire', catMeteo)).toBe(4);
    expect(dailyWaterLitres('chaude', catMeteo)).toBe(3);
    expect(dailyWaterLitres('mediane', catMeteo)).toBe(3); // régime de bord « 2 à 3 litres » (MDG 14 l.242)
  });
  it('règle `mer-eau-litres-mediane` surchargée (borne basse 2 L) : suit la surcharge', () => {
    const deuxLitres = catalogueDeTest({ ...livreDe(catMeteo), regles: { 'mer-eau-litres-mediane': 2 } });
    for (const cat of [deuxLitres, catMeteo, deuxLitres]) {
      expect(dailyWaterLitres('mediane', cat)).toBe(cat === deuxLitres ? 2 : 3);
      expect(dailyWaterLitres('caniculaire', cat)).toBe(4);
    }
  });

  it('seaExposureTestsPerDay : Tests d’Exposition d’une journée en mer par bande de Température (MDG 13 l.107, l.185, l.203-225 ; décision A1 #1595)', () => {
    expect(seaExposureTestsPerDay('caniculaire', catMeteo)).toBe(4); // 8 ÷ 2
    expect(seaExposureTestsPerDay('glaciale', catMeteo)).toBe(4); // 8 ÷ 2
    expect(seaExposureTestsPerDay('chaude', catMeteo)).toBe(2); // 8 ÷ 4
    expect(seaExposureTestsPerDay('froide', catMeteo)).toBe(2); // 8 ÷ 4
    expect(seaExposureTestsPerDay('mediane', catMeteo)).toBe(0);
    const quartsDeDouze = catalogueDeTest({ ...livreDe(catMeteo), 'propulsions.json': catMeteo['propulsions.json'].map((p) => ({ ...p, periodeDeTravail: 12 })) });
    expect(seaExposureTestsPerDay('chaude', quartsDeDouze)).toBe(3); // 12 ÷ 4
  });
});

describe('`baseTestModLines` — les Précipitations lisent la Compétence que l’appelant déclare (MDG 13 l.185, #1936)', () => {
  const surLePont = (): Combatant => (blessuresSurLeProfil({
    id: 'x', label: 'X', kind: 'heros', characteristics: {}, skills: [], talents: [], traits: [],
    conditions: [], activeEffects: [], liveTraits: [], weapons: [], armour: [],
    wounds: blessuresDeBase(10), advantage: elanFixe(0), envPrecipitation: 'tres-abondantes',
  })) as unknown as Combatant;
  const meteo = (lines: ReturnType<typeof baseTestModLines>) => lignesDe(lines, RULE_REF['meteo-maritime']).map((l) => l.value);

  it('un Test d’Athlétisme porte le −30 de sa Compétence, pas le −10 du Test de Caractéristique', () => {
    expect(meteo(baseTestModLines(surLePont(), 'agilite', { skill: 'athletisme' }, catMeteo))).toEqual([-30]);
  });

  it('sans Compétence déclarée (Empoignade, Test de Force) : le −10 de « tous les autres Tests »', () => {
    expect(meteo(baseTestModLines(surLePont(), 'force', { movement: true }, catMeteo))).toEqual([-10]);
  });
});
