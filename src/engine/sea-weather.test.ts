import { elanFixe } from './elan.testkit';
import { catalogueDeTest, type LivreDeTest, livreDe, NAVIGATION_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  meteoDeMer, windAspect, windEffect, windAdjustedM,
  visibilityDRPenalty, visibilityTestDRMods, precipitationTestMods, dailyWaterLitres, windForces,
  seaExposureTestsPerDay, precipitationDef,
} from './seaWeather';
import { basculesDeForce } from './forceDuVent';
import { temperatureDef } from './travelStages';
import { lignesDe } from './modLine.testkit';
import { RULE_REF } from './ruleRefs';
import { t } from '../i18n';
import { baseTestModLines } from './combat';
import type { Combatant } from './types';
import { navigationDeTest } from '../data/schemas/catalogue/navigationDeTest.testkit';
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
  'books.json': [{ id: source.book, type: 'books', label: 'Météo de test', abbr: 'TEST', langue: 'VF', folder: null }],
  'sea-navigation.json': navigation,
  'trappings.json': [...navigation.longsVoyages.vivresDeCale, navigation.longsVoyages.tonneauDeCale].map(({ id }) => ({
    id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, source,
  })),
  'reglesOptionnelles.json': [{
    id: 'mer-eau-litres-mediane', type: 'reglesOptionnelles', label: 'Régime médian', citation: 'MDG 76 l.9',
    group: 'Voyage', kind: 'param', default: 3, min: 2, max: 3, source,
  }],
  'weather.json': {
    type: 'weather', id: 'weather', label: 'Météo de test', saisons: [], physicalTestChars: [], conditions: [],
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
    encalmine: { currentM: 0, towEmbarcation: { id: 'embarcation-de-bord' }, towPropulsion: { id: 'avirons' }, towM: 0, towManDR: 0 },
  },
});

/** Somme des lignes du canal Précipitations (MDG 63 l.26-41). */
const precipMod = (precip: string, skill?: Parameters<typeof precipitationTestMods>[1]): number =>
  precipitationTestMods(precip, skill, catMeteo).reduce((s, m) => s + m.value, 0);

it('nomme le document de météo manquant (MDG 63 l.5)', () => {
  const vide = catalogueDeTest({});
  expect(() => meteoDeMer(vide)).toThrow('document sea-weather.json');
  expect(() => windForces(vide)).toThrow('document sea-weather.json');
});

describe('vents — rose, aspect, mise à jour (MDG 63 l.89-108)', () => {
  it('aspect : cap nord + vent du nord = de face ; + vent du sud = arrière ; + vent d’est/ouest = latéral (MDG 63 l.99-107)', () => {
    expect(windAspect('nord', 'nord')).toBe('face');
    expect(windAspect('nord', 'sud')).toBe('arriere');
    expect(windAspect('nord', 'est')).toBe('lateral');
    expect(windAspect('ouest', 'est')).toBe('arriere');
  });

  it('un changement mène d’un cran, plus fort ou plus léger ; un bout de l’échelle ne mène qu’à son voisin (MDG 63 l.108)', () => {
    const forces = windForces(catMeteo);
    expect(forces).toHaveLength(6);
    expect(basculesDeForce(forces, 'vent-modere', [])).toBe('vent-modere');
    expect(basculesDeForce(forces, 'vent-modere', [true])).toBe('vent-violent');
    expect(basculesDeForce(forces, 'vent-modere', [false])).toBe('brise-fraiche');
    expect(basculesDeForce(forces, 'calme-plat', [false])).toBe('legere-brise');
    expect(basculesDeForce(forces, 'violente-tempete', [true])).toBe('vent-violent');
    expect(basculesDeForce(forces, 'violente-tempete', [true, false, true])).toBe('vent-violent');
  });
});

describe('windEffect / windAdjustedM — EFFET DU VENT (MDG 63 l.112-122 ; Clinfoc MDG 56 l.61-69)', () => {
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

  it('brise fraîche latérale : Virement de bord + 10 % (le bonus exige un Test réussi, MDG 63 l.138-140)', () => {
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

  it('Gréement de course (MSRC 39 l.133) : +10 % voiles vent arrière/de côté ; vent contraire malus réduit de 5 %', () => {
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

describe('effets d’ambiance — Précipitations / Température / Visibilité (MDG 63 l.28-83)', () => {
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
    expect(dailyWaterLitres('mediane', catMeteo)).toBe(3); // régime de bord « 2 à 3 litres » (MDG 76 l.9)
  });
  it('règle `mer-eau-litres-mediane` surchargée (borne basse 2 L) : suit la surcharge', () => {
    const deuxLitres = catalogueDeTest({ ...livreDe(catMeteo), regles: { 'mer-eau-litres-mediane': 2 } });
    for (const cat of [deuxLitres, catMeteo, deuxLitres]) {
      expect(dailyWaterLitres('mediane', cat)).toBe(cat === deuxLitres ? 2 : 3);
      expect(dailyWaterLitres('caniculaire', cat)).toBe(4);
    }
  });

  it('seaExposureTestsPerDay : Tests d’Exposition d’une journée en mer par bande de Température (MDG 61 l.68, MDG 63 l.26, l.43-65 ; décision A1 #1595)', () => {
    expect(seaExposureTestsPerDay('caniculaire', catMeteo)).toBe(4); // 8 ÷ 2
    expect(seaExposureTestsPerDay('glaciale', catMeteo)).toBe(4); // 8 ÷ 2
    expect(seaExposureTestsPerDay('chaude', catMeteo)).toBe(2); // 8 ÷ 4
    expect(seaExposureTestsPerDay('froide', catMeteo)).toBe(2); // 8 ÷ 4
    expect(seaExposureTestsPerDay('mediane', catMeteo)).toBe(0);
    const quartsDeDouze = catalogueDeTest({ ...livreDe(catMeteo), 'propulsions.json': catMeteo['propulsions.json'].map((p) => ({ ...p, periodeDeTravail: 12 })) });
    expect(seaExposureTestsPerDay('chaude', quartsDeDouze)).toBe(3); // 12 ÷ 4
  });
});

describe('`baseTestModLines` — les Précipitations lisent la Compétence que l’appelant déclare (MDG 63 l.26, #1936)', () => {
  const surLePont = (): Combatant => (blessuresSurLeProfil({
    id: 'x', label: 'X', camp: 'groupe', characteristics: {}, skills: [], talents: [], traits: [],
    conditions: [], activeEffects: [], liveTraits: [], weapons: [], armour: [],
    wounds: blessuresDeBase(10), advantage: elanFixe(0), envPrecipitation: 'tres-abondantes',
  })) as unknown as Combatant;
  const meteo = (lines: ReturnType<typeof baseTestModLines>) => lignesDe(lines, RULE_REF['meteo-maritime']).map((l) => l.value);

  it('un Test d’Athlétisme porte le −30 de sa Compétence, pas le −10 du Test de Caractéristique', () => {
    expect(meteo(baseTestModLines(surLePont(), 'agilite', { skill: { id: 'athletisme' } }, catMeteo))).toEqual([-30]);
  });

  it('sans Compétence déclarée (Empoignade, Test de Force) : le −10 de « tous les autres Tests »', () => {
    expect(meteo(baseTestModLines(surLePont(), 'force', { movement: true }, catMeteo))).toEqual([-10]);
  });
});
