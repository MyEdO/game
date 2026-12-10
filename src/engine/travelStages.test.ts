import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { t } from '../i18n';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { EPOCH_YEAR, fromDate, MINUTES_PER_DAY } from './clock';
import {
  currentSeason, weatherFromRoll, weatherRanges, weatherDie,
  stageCount, stageExposureDifficulty, severiteDExposition, forageYield, type GroupeEnRoute, type Season, type Weather,
} from './travelStages';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { weatherTestMods } from './weatherTestMod';
import { evalCondition, type Condition } from './flowCore';
import {
  EMPIRE,
  JUNGLE,
  LIVRE_DES_PROFILS,
  MOITIE_D_ABORD,
  AJOUT_D_ABORD,
  profilDe,
  avecLeCalendrierDeFixture,
  CALENDRIER_DE_FIXTURE,
} from './profilsDeVoyageDeTest.testkit';
import { saisonSchema } from '../data/schemas/grammaire/valeurs';
import { idDeFixture } from '../data/idDeFixture.testkit';

const regles: LivreDeTest['reglesOptionnelles.json'] = [
  {
    id: 'voyage-etapes-supplementaires', type: 'reglesOptionnelles', label: 'Bonus du témoin',
    ref: 'EDOC 08 l.40', group: 'Voyage', kind: 'flag', default: false, maison: 'Témoin',
  },
  {
    id: 'voyage-etapes-supplementaires-nombre', type: 'reglesOptionnelles', label: 'Nombre du bonus du témoin',
    ref: 'EDOC 08 l.40', group: 'Voyage', kind: 'param', default: 2, min: 2, max: 4, maison: 'Témoin',
  },
  {
    id: 'voyage-etapes-groupe-lent', type: 'reglesOptionnelles', label: 'Groupe lent du témoin',
    ref: 'EDOC 08 l.25', group: 'Voyage', kind: 'param', default: 1, min: 1, max: 2, maison: 'Témoin',
  },
  {
    id: 'voyage-etapes-km-par-etape', type: 'reglesOptionnelles', label: 'Kilomètres par Étape du témoin',
    ref: 'EDOC 08 l.40', group: 'Voyage', kind: 'param', default: 50, min: 10, max: 200, maison: 'Témoin',
  },
];

const saisonId = 'saison-de-test';
const rangs = [
  { min: 1, max: 2, weather: { id: 'sec' } },
  { min: 3, max: 6, weather: { id: 'beau' } },
] satisfies { min: number; max: number; weather: { id: Weather } }[];
const debut = { debut: { month: 1, day: 1 }, provenanceDuDebut: { maison: 'Témoin' } };
const meteoA = {
  id: 'weather',
  type: 'weather',
  label: 'Météo A',
  maison: 'Témoin',
  seasons: [{ id: saisonId, label: 'Saison A', ...debut, die: { n: 1, sides: 6 }, entries: rangs }],
  physicalTestChars: ['force'],
  conditions: [{ id: 'pluie', label: 'Bruine A', physicalTestMod: -4 }],
  temperatures: [],
} satisfies NonNullable<LivreDeTest['weather.json']>;
const meteoB = {
  ...meteoA,
  label: 'Météo B',
  seasons: [{
    id: saisonId, label: 'Saison B', ...debut, die: { n: 1, sides: 8 },
    entries: [{ min: 1, max: 8, weather: { id: 'blizzard' } }],
  }],
  physicalTestChars: ['agilite'],
  conditions: [{ id: 'pluie', label: 'Bruine B', physicalTestMod: -7 }],
} satisfies NonNullable<LivreDeTest['weather.json']>;
const catA = catalogueDeTest({ 'weather.json': meteoA, 'reglesOptionnelles.json': regles, ...LIVRE_DES_PROFILS });
const catB = catalogueDeTest({
  ...LIVRE_DES_PROFILS,
  'weather.json': meteoB,
  'reglesOptionnelles.json': regles,
  regles: { 'voyage-etapes-supplementaires': true, 'voyage-etapes-supplementaires-nombre': 2, 'voyage-etapes-groupe-lent': 2, 'voyage-etapes-km-par-etape': 20 },
});
/** Le catalogue B, ses Étapes supplémentaires au nombre `nombre` mais éteintes ou actives. */
const catBAvec = (actives: boolean, nombre: number) => catalogueDeTest({
  ...LIVRE_DES_PROFILS,
  'weather.json': meteoB,
  'reglesOptionnelles.json': regles,
  regles: { 'voyage-etapes-supplementaires': actives, 'voyage-etapes-supplementaires-nombre': nombre, 'voyage-etapes-groupe-lent': 2, 'voyage-etapes-km-par-etape': 20 },
});

describe('currentSeason : la saison du calendrier, celle dont le début (`weather.json`) est le plus récent', () => {
  const cat = avecLeCalendrierDeFixture(catalogueDuProcessus());
  const le = (j: { month: number; day: number }) => fromDate({ year: EPOCH_YEAR + 1, mois: j.month, day: j.day, hour: 12, minute: 0 }, cat);
  const saisons = saisonSchema.options;
  /** La saison qui précède `saison` dans l'ordre des débuts sur l'année. */
  const precedente = (saison: Season): Season => {
    const ordre = [...saisons].sort((a, b) => le(CALENDRIER_DE_FIXTURE[a].debut) - le(CALENDRIER_DE_FIXTURE[b].debut));
    return ordre[(ordre.indexOf(saison) + ordre.length - 1) % ordre.length]!;
  };

  it('chaque saison s’ouvre au jour de son début et la veille reste à la précédente, cyclique sur l’année', () => {
    expect(saisons.map((s) => currentSeason(le(CALENDRIER_DE_FIXTURE[s].debut), cat))).toEqual(saisons);
    expect(saisons.map((s) => currentSeason(le(CALENDRIER_DE_FIXTURE[s].debut) - MINUTES_PER_DAY, cat))).toEqual(saisons.map(precedente));
  });

  it('un jour intercalaire tombe dans la saison du jour qui le précède', () => {
    const intercalaires = collectionDuCatalogue('calendarIntercalary', cat).map((i) => {
      const t = fromDate({ year: EPOCH_YEAR + 1, intercalaire: i.id, hour: 12, minute: 0 }, cat);
      return [i.id, currentSeason(t, cat), currentSeason(t - MINUTES_PER_DAY, cat)];
    });
    expect(intercalaires.length, 'prémisse : le calendrier a des jours intercalaires').toBeGreaterThan(0);
    expect(intercalaires.filter(([, saison, veille]) => saison !== veille)).toEqual([]);
  });
});

describe('Tables et modificateurs sous le catalogue', () => {
  it('le même id de saison authoré hors calendrier livre son dé et ses rangs dans chaque catalogue', () => {
    expect(weatherDie(saisonId, catA)).toEqual({ n: 1, sides: 6 });
    expect(weatherDie(saisonId, catB)).toEqual({ n: 1, sides: 8 });
    expect(weatherFromRoll(2, saisonId, catA)).toBe('sec');
    expect(weatherFromRoll(2, saisonId, catB)).toBe('blizzard');
    expect(weatherFromRoll(3, saisonId, catA)).toBe('beau');
  });

  it('le tirage reste identique quand le catalogue contient les rangs dans un autre ordre', () => {
    const inverse = catalogueDeTest({
      'weather.json': {
        ...meteoA,
        seasons: [{ ...meteoA.seasons[0], entries: [...rangs].reverse() }],
      },
    });
    for (let jet = 1; jet <= 6; jet++) {
      expect(weatherFromRoll(jet, saisonId, inverse)).toBe(weatherFromRoll(jet, saisonId, catA));
    }
  });

  it('un id de table absent donne des rangs vides et une erreur de dé nominative', () => {
    expect(weatherRanges('printemps', catA)).toEqual([]);
    expect(() => weatherDie('printemps', catA)).toThrow('aucune saison « printemps »');
  });

  it('le modificateur, son libellé et sa caractéristique partagent le catalogue passé', () => {
    expect(weatherTestMods('pluie', 'force', catA)).toEqual([{
      label: t('tp.modWeather', { weather: 'Bruine A' }), value: -4, famille: 'circonstance',
      ref: { category: 'weatherConditions', id: 'pluie' },
    }]);
    expect(weatherTestMods('pluie', 'force', catB)).toEqual([]);
    expect(weatherTestMods('pluie', 'agilite', catB)).toEqual([{
      label: t('tp.modWeather', { weather: 'Bruine B' }), value: -7, famille: 'circonstance',
      ref: { category: 'weatherConditions', id: 'pluie' },
    }]);
  });
});

/** Le nombre d'Étapes du `trajet` pour le `groupe` sous le profil de fixture `profil`, lu dans `cat`. */
const etapes = (trajet: { km: number; etapes?: number }, groupe: GroupeEnRoute | undefined, cat: Catalogue, profil: string = EMPIRE) =>
  stageCount(trajet, groupe, profilDe(profil, cat), cat);

describe('stageCount : la base du trajet (EDOC 8 l.23, l.40)', () => {
  it('la route fixe sa base, quelle que soit sa distance', () => {
    expect(etapes({ km: 10, etapes: 3 }, undefined, catA)).toBe(3);
    expect(etapes({ km: 900, etapes: 2 }, undefined, catA)).toBe(2);
  });
  it('sans base de route : une Étape par tranche de `voyage-etapes-km-par-etape` km, au moins 1', () => {
    expect(etapes({ km: 0 }, undefined, catA)).toBe(1);
    expect(etapes({ km: 50 }, undefined, catA)).toBe(1);
    expect(etapes({ km: 51 }, undefined, catA)).toBe(2);
    expect(etapes({ km: 150 }, undefined, catA)).toBe(3);
  });
  it('sans base de route : au plus 4 Étapes, quelle que soit la distance (EDOC 8 l.40 « entre 2 et 4 étapes »)', () => {
    expect(etapes({ km: 151 }, undefined, catA)).toBe(4);
    expect(etapes({ km: 1000 }, undefined, catA)).toBe(4);
  });
  it('le catalogue règle la tranche de km et les Étapes supplémentaires', () => {
    expect(etapes({ km: 41 }, undefined, catA)).toBe(1);
    expect(etapes({ km: 41 }, undefined, catB)).toBe(5); // ceil(41 / 20) = 3, + 2
    expect(etapes({ km: 10, etapes: 1 }, undefined, catB)).toBe(3);
  });
  it('les Étapes supplémentaires ne s’ajoutent qu’actives, à leur nombre (EDOC 8 l.40 « de 2 ou plus »)', () => {
    expect(etapes({ km: 10, etapes: 1 }, undefined, catBAvec(false, 3))).toBe(1);
    expect(etapes({ km: 10, etapes: 1 }, undefined, catBAvec(true, 3))).toBe(4);
  });
});

const aPied = (mouvementMin: number): GroupeEnRoute => ({ mouvementMin, enSelle: false });
const enSelle = (mouvementMin: number): GroupeEnRoute => ({ mouvementMin, enSelle: true });

describe('stageCount : les modificateurs du profil de voyage (EDOC 8 l.25 ; Lustria 83 l.15)', () => {
  it('Mouvement ≤ 3, à pied ou en selle : le profil ajoute la règle `voyage-etapes-groupe-lent`, et la règle changée change le total', () => {
    expect(etapes({ km: 0, etapes: 3 }, aPied(3), catA)).toBe(4);
    expect(etapes({ km: 0, etapes: 3 }, enSelle(3), catA)).toBe(4);
    expect(etapes({ km: 0, etapes: 3 }, aPied(3), catBAvec(false, 2))).toBe(5); // règle à 2
  });
  it('Mouvement entre 4 et 5 : aucun modificateur', () => {
    expect(etapes({ km: 0, etapes: 3 }, enSelle(4), catA)).toBe(3);
    expect(etapes({ km: 0, etapes: 3 }, aPied(5), catA)).toBe(3);
  });
  it('tous en selle à Mouvement ≥ 6 : moitié arrondie à l’inférieur (maison), minimum 1', () => {
    expect(etapes({ km: 0, etapes: 4 }, enSelle(6), catA)).toBe(2);
    expect(etapes({ km: 0, etapes: 3 }, enSelle(8), catA)).toBe(1);
    expect(etapes({ km: 0, etapes: 1 }, enSelle(6), catA)).toBe(1);
  });
  it('un véhicule à Mouvement ≥ 6 ne divise pas : la moitié ne vaut que pour des montures', () => {
    expect(etapes({ km: 0, etapes: 4 }, aPied(8), catA)).toBe(4);
  });
  it('les Étapes supplémentaires entrent avant les modificateurs', () => {
    expect(etapes({ km: 0, etapes: 1 }, enSelle(6), catB)).toBe(1); // (1 + 2) / 2
    expect(etapes({ km: 0, etapes: 4 }, enSelle(6), catB)).toBe(3); // (4 + 2) / 2
  });
  it('les modificateurs s’appliquent dans l’ordre du profil, sur le total courant', () => {
    expect(etapes({ km: 0, etapes: 4 }, enSelle(6), catA, AJOUT_D_ABORD)).toBe(2); // (4 + 1) / 2
    expect(etapes({ km: 0, etapes: 4 }, enSelle(6), catA, MOITIE_D_ABORD)).toBe(3); // 4 / 2 + 1
  });
  it('un ajout négatif retire des Étapes, minimum 1 (la forme de Lustria 83 l.15)', () => {
    expect(etapes({ km: 0, etapes: 3 }, aPied(6), catA, JUNGLE)).toBe(2);
    expect(etapes({ km: 0, etapes: 1 }, enSelle(8), catA, JUNGLE)).toBe(1);
    expect(etapes({ km: 0, etapes: 3 }, aPied(3), catA, JUNGLE)).toBe(4);
  });
  it('sans groupe en route déterminé, aucun modificateur ne joue', () => {
    expect(etapes({ km: 0, etapes: 4 }, undefined, catA)).toBe(4);
  });
});

describe('les Conditions du groupe en route (EDOC 8 l.25 ; contrat de `ConditionCtx.enRoute`)', () => {
  const lent: Condition = { kind: 'mouvementDuGroupe', op: '<=', value: 3 };
  const selle: Condition = { kind: 'groupeEnSelle' };
  const sous = (c: Condition, groupe?: GroupeEnRoute) => evalCondition(c, { flags: {}, gameTime: 0, ...(groupe ? { enRoute: { groupe } } : {}) }, catA);
  it('vraies sur le groupe qui les remplit, fausses sur un autre', () => {
    expect([sous(lent, aPied(3)), sous(lent, aPied(4)), sous(selle, enSelle(4)), sous(selle, aPied(4))]).toEqual([true, false, true, false]);
  });
  it('fausses hors voyage (`enRoute` absent)', () => {
    expect([sous(lent), sous(selle)]).toEqual([false, false]);
  });
});

/** Des temps de fixture sous des températures de fixture : une cadence de 4 h, de 2 h, aucune cadence, aucune température. */
const sousLesTemperatures = (() => {
  const source = { book: 'livre-meteo-de-test', page: 1 };
  const [FRISQUET, MORDANT, TIEDE] = (['frisquet', 'mordant', 'tiede'] as const).map((id) => ({ id: idDeFixture('temperature', id) }));
  return catalogueDeTest({
    'weather.json': {
      ...meteoA,
      conditions: [
        { id: 'pluie', label: 'Bruine de test', temperature: FRISQUET },
        { id: 'neige', label: 'Neige de test', temperature: FRISQUET },
        { id: 'pluie-diluvienne', label: 'Déluge de test', temperature: MORDANT },
        { id: 'blizzard', label: 'Blizzard de test', temperature: MORDANT },
        { id: 'sec', label: 'Sec de test', temperature: TIEDE },
        { id: 'beau', label: 'Beau de test' },
      ],
      temperatures: [
        { id: 'frisquet', label: 'Frisquet de test', testEveryHours: 4, difficulty: 'intermediaire', exposure: 'froid', source },
        { id: 'mordant', label: 'Mordant de test', testEveryHours: 2, difficulty: 'intermediaire', exposure: 'froid', source },
        { id: 'tiede', label: 'Tiède de test', source },
      ],
    },
  });
})();

describe('severiteDExposition (LDB 18 l.328) — la sévérité se dérive de la cadence de Test de la température du temps', () => {
  it('4 h → difficile, 2 h → extrême, sans cadence ou sans température → clément', () => {
    const temps: Weather[] = ['pluie', 'blizzard', 'sec', 'beau'];
    expect(temps.map((w) => severiteDExposition(w, sousLesTemperatures))).toEqual(['difficile', 'extreme', 'clement', 'clement']);
  });
});

describe('stageExposureDifficulty (EDOC 8 l.90) — difficulté du Test selon équipement', () => {
  const diff = (w: Weather, manteau: boolean, tente: boolean) => stageExposureDifficulty(w, manteau, tente, sousLesTemperatures);
  it('temps clément : aucun Test', () => {
    expect(diff('beau', false, false)).toBeNull();
    expect(diff('sec', false, false)).toBeNull();
  });
  it('pluie/neige bien équipé (manteau + tente) : aucun Test', () => {
    expect(diff('pluie', true, true)).toBeNull();
    expect(diff('neige', true, true)).toBeNull();
  });
  it('pluie/neige, un seul manquant → Complexe (-10) ; les deux → Difficile (-20)', () => {
    expect(diff('pluie', true, false)).toBe('complexe');
    expect(diff('pluie', false, true)).toBe('complexe');
    expect(diff('neige', false, false)).toBe('difficile');
  });
  it('averse (pluie diluvienne) / blizzard : Test TOUJOURS, même manteau + tente', () => {
    expect(diff('pluie-diluvienne', true, true)).toBe('intermediaire');
    expect(diff('blizzard', true, true)).toBe('intermediaire');
    expect(diff('blizzard', true, false)).toBe('complexe');
    expect(diff('blizzard', false, false)).toBe('difficile');
  });
});

describe('forageYield (LDB 09 l.562-564)', () => {
  const reussi = (sl: number) => ({ success: true, sl });
  it('Recherche de nourriture : 1 + DR personnes nourries', () => {
    expect(forageYield(reussi(0), 'recherche')).toBe(1);
    expect(forageYield(reussi(2), 'recherche')).toBe(3);
  });
  it('Chasse / pêche : 2 + 2×DR', () => {
    expect(forageYield(reussi(0), 'chasse')).toBe(2);
    expect(forageYield(reussi(2), 'chasse')).toBe(6);
  });
  it('Piégeage : même rendement que la chasse', () => {
    expect(forageYield(reussi(3), 'piegeage')).toBe(forageYield(reussi(3), 'chasse'));
  });
  it('un succès à DR négatif nourrit un Personnage ; un échec, personne', () => {
    expect(forageYield(reussi(-1), 'recherche')).toBe(1);
    expect(forageYield(reussi(-2), 'chasse')).toBe(2);
    expect(forageYield({ success: false, sl: -1 }, 'recherche')).toBe(0);
  });
  it('défaut = recherche', () => {
    expect(forageYield(reussi(1))).toBe(forageYield(reussi(1), 'recherche'));
  });
});
