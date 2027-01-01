import { findTableEntry } from './tables';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { t } from '../i18n';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { EPOCH_YEAR, fromDate, MINUTES_PER_DAY } from './clock';
import {
  lignesDeContractionDuTemps,
  stageCount,
  forageYield,
  tempsPenalise,
  type GroupeEnRoute,
  type Weather,
} from './travelStages';
import { currentSeason, type Season } from './saisons';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { deDuCiel, lignesDuCiel, rangeesDuCiel, severiteDExposition } from './ciel';
import { evalCondition } from './conditionsDuFlux';
import { type Condition } from './flowCore';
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
import { saisonSchema } from '../data/schemas/grammaire/valeurs/meteo';
import { idDeFixture } from '../data/idDeFixture.testkit';

const regles: LivreDeTest['reglesOptionnelles.json'] = [
  {
    id: 'voyage-etapes-supplementaires', type: 'reglesOptionnelles', label: 'Bonus du témoin',
    citation: 'EDOC 050 l.22', group: 'Voyage', kind: 'flag', default: false, maison: 'Témoin',
  },
  {
    id: 'voyage-etapes-supplementaires-nombre', type: 'reglesOptionnelles', label: 'Nombre du bonus du témoin',
    citation: 'EDOC 050 l.22', group: 'Voyage', kind: 'param', default: 2, min: 2, max: 4, maison: 'Témoin',
  },
  {
    id: 'voyage-etapes-groupe-lent', type: 'reglesOptionnelles', label: 'Groupe lent du témoin',
    citation: 'EDOC 050 l.7', group: 'Voyage', kind: 'param', default: 1, min: 1, max: 2, maison: 'Témoin',
  },
  {
    id: 'voyage-etapes-km-par-etape', type: 'reglesOptionnelles', label: 'Kilomètres par Étape du témoin',
    citation: 'EDOC 050 l.22', group: 'Voyage', kind: 'param', default: 50, min: 10, max: 200, maison: 'Témoin',
  },
];

const saisonId = 'saison-de-test';
const rangs = [
  { min: 1, max: 2, temps: { id: 'sec' } },
  { min: 3, max: 6, temps: { id: 'beau' } },
] satisfies { min: number; max: number; temps: { id: Weather } }[];
const debut = { debut: { mois: 'jahrdrung', jour: 1 }, provenanceDuDebut: { maison: 'Témoin' } };
const meteoA = {
  id: 'weather',
  type: 'weather',
  label: 'Météo A',
  maison: 'Témoin',
  saisons: [{ id: saisonId, label: 'Saison A', ...debut, die: { n: 1, sides: 6 }, entries: rangs }],
  physicalTestChars: ['force'],
  conditions: [{ id: 'pluie', label: 'Bruine A', icon: 'meteo/beau', mods: [{ physiques: true, mod: -4 }] }],
  temperatures: [], precipitations: [], visibilites: [], vents: [],
} satisfies NonNullable<LivreDeTest['weather.json']>;
const meteoB = {
  ...meteoA,
  label: 'Météo B',
  saisons: [{
    id: saisonId, label: 'Saison B', ...debut, die: { n: 1, sides: 8 },
    entries: [{ min: 1, max: 8, temps: { id: 'blizzard' } }],
  }],
  physicalTestChars: ['agilite'],
  conditions: [{ id: 'pluie', label: 'Bruine B', icon: 'meteo/beau', mods: [{ physiques: true, mod: -7 }] }],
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
  const le = (j: { mois: string; jour: number }) => fromDate({ annee: EPOCH_YEAR + 1, mois: j.mois, jour: j.jour, heure: 12, minute: 0 }, cat);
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
      const t = fromDate({ annee: EPOCH_YEAR + 1, intercalaire: i.id, heure: 12, minute: 0 }, cat);
      return [i.id, currentSeason(t, cat), currentSeason(t - MINUTES_PER_DAY, cat)];
    });
    expect(intercalaires.length, 'prémisse : le calendrier a des jours intercalaires').toBeGreaterThan(0);
    expect(intercalaires.filter(([, saison, veille]) => saison !== veille)).toEqual([]);
  });
});

describe('Tables et modificateurs sous le catalogue', () => {
  it('le même id de saison authoré hors calendrier livre son dé et ses rangs dans chaque catalogue', () => {
    expect(deDuCiel(saisonId, catA)).toEqual({ n: 1, sides: 6 });
    expect(deDuCiel(saisonId, catB)).toEqual({ n: 1, sides: 8 });
    expect(findTableEntry(rangeesDuCiel(saisonId, 'temps', catA), 2).id).toBe('sec');
    expect(findTableEntry(rangeesDuCiel(saisonId, 'temps', catB), 2).id).toBe('blizzard');
    expect(findTableEntry(rangeesDuCiel(saisonId, 'temps', catA), 3).id).toBe('beau');
  });

  it('le tirage reste identique quand le catalogue contient les rangs dans un autre ordre', () => {
    const inverse = catalogueDeTest({
      'weather.json': {
        ...meteoA,
        saisons: [{ ...meteoA.saisons[0], entries: [...rangs].reverse() }],
      },
    });
    for (let jet = 1; jet <= 6; jet++) {
      expect(findTableEntry(rangeesDuCiel(saisonId, 'temps', inverse), jet).id).toBe(findTableEntry(rangeesDuCiel(saisonId, 'temps', catA), jet).id);
    }
  });

  it('un id de table absent se nomme, à ses rangées comme à son dé', () => {
    expect(() => rangeesDuCiel('printemps', 'temps', catA)).toThrow('printemps');
    expect(() => deDuCiel('printemps', catA)).toThrow('printemps');
  });

  it('le modificateur, son libellé et sa caractéristique partagent le catalogue passé', () => {
    expect(lignesDuCiel({ temps: 'pluie' }, { ck: 'force' }, catA)).toEqual([{
      label: t('tp.modWeather', { weather: 'Bruine A' }), value: -4, famille: 'circonstance',
      ref: { category: 'weatherConditions', id: 'pluie' },
    }]);
    expect(lignesDuCiel({ temps: 'pluie' }, { ck: 'force' }, catB)).toEqual([]);
    expect(lignesDuCiel({ temps: 'pluie' }, { ck: 'agilite' }, catB)).toEqual([{
      label: t('tp.modWeather', { weather: 'Bruine B' }), value: -7, famille: 'circonstance',
      ref: { category: 'weatherConditions', id: 'pluie' },
    }]);
  });
});

/** Le nombre d'Étapes du `trajet` pour le `groupe` sous le profil de fixture `profil`, lu dans `cat`. */
const etapes = (trajet: { km: number; etapes?: number }, groupe: GroupeEnRoute | undefined, cat: Catalogue, profil: string = EMPIRE) =>
  stageCount(trajet, groupe, profilDe(profil, cat), cat);

describe('ce qu’un temps ajoute aux Tests de contraction, et ses heures (Lustria 83 l.48, l.52, l.56)', () => {
  const sous = (champs: Partial<(typeof meteoB)['conditions'][number]> & Record<string, unknown>) =>
    catalogueDeTest({ 'weather.json': { ...meteoB, conditions: [{ id: 'pluie', label: 'Bruine', ...champs }] } as typeof meteoB });
  const ligne = (cat: Catalogue) => { const { mods, modsDR } = lignesDeContractionDuTemps('pluie', cat); return [mods.map((m) => [m.value, m.ref]), modsDR.map((m) => [m.dr, m.ref])]; };
  const ref = { category: 'weatherConditions', id: 'pluie' };

  it('sur la cible, au DR, ou rien', () => {
    expect([ligne(sous({ contraction: { target: -10 } })), ligne(sous({ contraction: { dr: -1 } })), ligne(sous({}))]).toEqual([[[[-10, ref]], []], [[], [[-1, ref]]], [[], []]]);
    expect(lignesDeContractionDuTemps(undefined, sous({}))).toEqual({ mods: [], modsDR: [] });
  });

  it('un temps à créneau ne pénalise que ses heures, un autre tout le jour', () => {
    const a = (hour: number, cat: Catalogue) => tempsPenalise('pluie', fromDate({ annee: EPOCH_YEAR, mois: 'nachhexen', jour: 1, heure: hour, minute: 0 }, cat), cat);
    const matin = sous({ creneau: { afterHour: 5, beforeHour: 9 } });
    expect([4, 5, 8, 9].map((h) => a(h, matin))).toEqual([false, true, true, false]);
    expect(a(12, sous({}))).toBe(true);
  });
});

describe('stageCount : la base du trajet (EDOC 050 l.5, l.22)', () => {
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
  it('sans base de route : au plus 4 Étapes, quelle que soit la distance (EDOC 050 l.22 « entre 2 et 4 étapes »)', () => {
    expect(etapes({ km: 151 }, undefined, catA)).toBe(4);
    expect(etapes({ km: 1000 }, undefined, catA)).toBe(4);
  });
  it('le catalogue règle la tranche de km et les Étapes supplémentaires', () => {
    expect(etapes({ km: 41 }, undefined, catA)).toBe(1);
    expect(etapes({ km: 41 }, undefined, catB)).toBe(5); // ceil(41 / 20) = 3, + 2
    expect(etapes({ km: 10, etapes: 1 }, undefined, catB)).toBe(3);
  });
  it('les Étapes supplémentaires ne s’ajoutent qu’actives, à leur nombre (EDOC 050 l.22 « de 2 ou plus »)', () => {
    expect(etapes({ km: 10, etapes: 1 }, undefined, catBAvec(false, 3))).toBe(1);
    expect(etapes({ km: 10, etapes: 1 }, undefined, catBAvec(true, 3))).toBe(4);
  });
});

const aPied = (mouvementMin: number): GroupeEnRoute => ({ mouvementMin, enSelle: false });
const enSelle = (mouvementMin: number): GroupeEnRoute => ({ mouvementMin, enSelle: true });

describe('stageCount : les modificateurs du profil de voyage (EDOC 050 l.7 ; Lustria 83 l.15)', () => {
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

describe('les Conditions du groupe en route (EDOC 050 l.7 ; contrat de `ConditionCtx.enRoute`)', () => {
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
        { id: 'pluie', label: 'Bruine de test', icon: 'meteo/beau', temperature: FRISQUET },
        { id: 'neige', label: 'Neige de test', icon: 'meteo/beau', temperature: FRISQUET },
        { id: 'pluie-diluvienne', label: 'Déluge de test', icon: 'meteo/beau', temperature: MORDANT },
        { id: 'blizzard', label: 'Blizzard de test', icon: 'meteo/beau', temperature: MORDANT },
        { id: 'sec', label: 'Sec de test', icon: 'meteo/beau', temperature: TIEDE },
        { id: 'beau', label: 'Beau de test', icon: 'meteo/beau' },
      ],
      temperatures: [
        { id: 'frisquet', label: 'Frisquet de test', testEveryHours: 4, difficulty: 'intermediaire', exposure: 'froid', source },
        { id: 'mordant', label: 'Mordant de test', testEveryHours: 2, difficulty: 'intermediaire', exposure: 'froid', source },
        { id: 'tiede', label: 'Tiède de test', source },
      ],
    },
  });
})();

describe('severiteDExposition (LDB 18 l.326) — la sévérité se dérive de la cadence de Test de la température du temps', () => {
  it('4 h → difficile, 2 h → extrême, sans cadence ou sans température → clément', () => {
    const temps: Weather[] = ['pluie', 'blizzard', 'sec', 'beau'];
    expect(temps.map((w) => severiteDExposition({ temps: w }, sousLesTemperatures))).toEqual(['difficile', 'extreme', 'clement', 'clement']);
  });
});

/** La règle du fourrage de fixture : les rendements du livre de base, et la variante du cœur 5e. LDB 09 l.560-562 ; CRB 030 l.25 */
const sousLeFourrage = (coeur: '4e' | '5e'): Catalogue => {
  const fixture = { book: 'livre-du-fourrage', page: 1 };
  const parLeCrb = { aLaReussite: 1, parDR: { every: 1, amount: 1, apresLePremier: true as const } };
  const deuxParDr = { aLaReussite: 2, parDR: { every: 1, amount: 2 } };
  return catalogueDeTest({
    coeur,
    'books.json': [{ id: fixture.book, type: 'books', label: 'Le livre du fourrage', abbr: 'TEST', langue: 'VF', folder: null }],
    'regles.json': [{
      id: 'trouver-de-la-nourriture', type: 'regles', label: 'Fourrage de fixture', desc: 'Fourrage de fixture.', source: fixture,
      fourrage: { recherche: { aLaReussite: 1, parDR: { every: 1, amount: 1 } }, chasse: deuxParDr, piegeage: deuxParDr },
      variants: [{ when: { coeur: '5e' }, fourrage: { recherche: parLeCrb, chasse: parLeCrb, piegeage: parLeCrb } }],
    }],
  });
};

describe('forageYield : les personnes nourries par méthode, sous chaque cœur (LDB 09 l.560-562 ; CRB 030 l.25)', () => {
  const DRS = [-2, 0, 1, 2, 4];
  const TABLEAU = {
    '4e': { recherche: [1, 1, 2, 3, 5], chasse: [2, 2, 4, 6, 10], piegeage: [2, 2, 4, 6, 10] },
    '5e': { recherche: [1, 1, 1, 2, 4], chasse: [1, 1, 1, 2, 4], piegeage: [1, 1, 1, 2, 4] },
  } as const;
  for (const coeur of ['4e', '5e'] as const) for (const methode of ['recherche', 'chasse', 'piegeage'] as const) it(`cœur ${coeur}, ${methode} : un succès à DR négatif garde la part de la réussite, un échec ne nourrit personne`, () => {
    const cat = sousLeFourrage(coeur);
    expect(DRS.map((sl) => forageYield({ success: true, sl }, { fourrage: methode }, cat)), `DR ${DRS.join(', ')}`).toEqual(TABLEAU[coeur][methode]);
    expect([-1, 3].map((sl) => forageYield({ success: false, sl }, { fourrage: methode }, cat))).toEqual([0, 0]);
  });
});
