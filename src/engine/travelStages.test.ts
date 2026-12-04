import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { t } from '../i18n';
import {
  seasonOfMonth, isColdSeason, weatherFromRoll, weatherRanges, weatherDie,
  stageCount, stageExposureDifficulty, forageYield, type Weather,
} from './travelStages';
import { weatherTestMods } from './weatherTestMod';

const regles: LivreDeTest['reglesOptionnelles.json'] = [
  {
    id: 'voyage-etapes-supplementaires', type: 'reglesOptionnelles', label: 'Bonus du témoin',
    ref: 'EDOC 08 l.40', group: 'Voyage', kind: 'param', default: 0, min: 0, max: 4, maison: 'Témoin',
  },
  {
    id: 'voyage-etapes-groupe-lent', type: 'reglesOptionnelles', label: 'Groupe lent du témoin',
    ref: 'EDOC 08 l.25', group: 'Voyage', kind: 'param', default: 1, min: 1, max: 2, maison: 'Témoin',
  },
];

const saisonId = 'saison-de-test';
const rangs = [
  { min: 1, max: 2, weather: 'sec' },
  { min: 3, max: 6, weather: 'beau' },
] satisfies { min: number; max: number; weather: Weather }[];
const meteoA = {
  id: 'weather',
  type: 'weather',
  label: 'Météo A',
  maison: 'Témoin',
  seasons: [{ id: saisonId, label: 'Saison A', die: { n: 1, sides: 6 }, entries: rangs }],
  physicalTestChars: ['force'],
  conditions: [{ id: 'pluie', label: 'Bruine A', physicalTestMod: -4 }],
} satisfies NonNullable<LivreDeTest['weather.json']>;
const meteoB = {
  ...meteoA,
  label: 'Météo B',
  seasons: [{
    id: saisonId, label: 'Saison B', die: { n: 1, sides: 8 },
    entries: [{ min: 1, max: 8, weather: 'blizzard' }],
  }],
  physicalTestChars: ['agilite'],
  conditions: [{ id: 'pluie', label: 'Bruine B', physicalTestMod: -7 }],
} satisfies NonNullable<LivreDeTest['weather.json']>;
const catA = catalogueDeTest({ 'weather.json': meteoA, 'reglesOptionnelles.json': regles });
const catB = catalogueDeTest({
  'weather.json': meteoB,
  'reglesOptionnelles.json': regles,
  regles: { 'voyage-etapes-supplementaires': 2, 'voyage-etapes-groupe-lent': 2 },
});

describe('seasonOfMonth (calendrier impérial → table de Météo)', () => {
  it('Jahrdrung/Pflugzeit/Sigmarzeit = printemps ; Sommerzeit = été ; Erntezeit = automne ; Vorhexen/Nachhexen = hiver', () => {
    expect(seasonOfMonth(1)).toBe('printemps'); // Jahrdrung (départ EiS)
    expect(seasonOfMonth(2)).toBe('printemps'); // Pflugzeit
    expect(seasonOfMonth(3)).toBe('printemps'); // Sigmarzeit
    expect(seasonOfMonth(4)).toBe('ete'); // Sommerzeit
    expect(seasonOfMonth(7)).toBe('automne'); // Erntezeit
    expect(seasonOfMonth(10)).toBe('hiver'); // Ulriczeit
    expect(seasonOfMonth(11)).toBe('hiver'); // Vorhexen
    expect(seasonOfMonth(0)).toBe('hiver'); // Nachhexen
  });
  it('jour intercalaire (month null) → printemps par défaut', () => {
    expect(seasonOfMonth(null)).toBe('printemps');
  });
  it('saisons froides (rhume, l.75) = printemps + hiver', () => {
    expect(isColdSeason('printemps')).toBe(true);
    expect(isColdSeason('hiver')).toBe(true);
    expect(isColdSeason('ete')).toBe(false);
    expect(isColdSeason('automne')).toBe(false);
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

describe('stageCount (EDOC 8 l.40) — distance → Étapes ± bonus', () => {
  it('village proche (≤ 25 km) = 1 Étape', () => {
    expect(stageCount(10, undefined, undefined, catA)).toBe(1);
    expect(stageCount(25, undefined, undefined, catA)).toBe(1);
    expect(stageCount(0, undefined, undefined, catA)).toBe(1); // minimum 1 (l.19/22)
  });
  it('ville à ville (26-150 km) = 2 à 4 Étapes', () => {
    expect(stageCount(26, undefined, undefined, catA)).toBe(2);
    expect(stageCount(74, undefined, undefined, catA)).toBe(2);
    expect(stageCount(75, undefined, undefined, catA)).toBe(3);
    expect(stageCount(125, undefined, undefined, catA)).toBe(4);
    expect(stageCount(150, undefined, undefined, catA)).toBe(4); // plafonné à 4 (l.34 « entre 2 et 4 étapes »)
  });
  it('au-delà : +1 Étape par tranche de 50 km', () => {
    expect(stageCount(200, undefined, undefined, catA)).toBe(5);
    expect(stageCount(250, undefined, undefined, catA)).toBe(6);
  });
  it('bonus d’Étapes (règle voyage-etapes-supplementaires) : +N additif', () => {
    expect(stageCount(10, 2, undefined, catA)).toBe(3); // 1 + 2
    expect(stageCount(75, 3, undefined, catA)).toBe(6); // 3 + 3
    expect(stageCount(10, 0, undefined, catA)).toBe(1); // bonus 0 = inerte
  });
  it('bonus négatif ignoré (jamais < base)', () => {
    expect(stageCount(75, -3, undefined, catA)).toBe(3);
  });
  it('le catalogue fixe le bonus absent et préserve un bonus explicite de zéro', () => {
    expect(stageCount(10, undefined, undefined, catA)).toBe(1);
    expect(stageCount(10, undefined, undefined, catB)).toBe(3);
    expect(stageCount(10, 0, undefined, catB)).toBe(1);
  });
});

describe('stageCount — modificateur de Mouvement du groupe (EDOC 8 l.25)', () => {
  it('sans Mouvement de groupe fourni : aucun modificateur (comportement inchangé)', () => {
    expect(stageCount(75, undefined, undefined, catA)).toBe(3);
  });
  it('Mouvement le plus faible ≤ 3 : +N Étapes (règle `voyage-etapes-groupe-lent`, défaut 1)', () => {
    expect(stageCount(75, 0, 3, catA)).toBe(4); // 3 (base) + 1 (défaut de la règle)
    expect(stageCount(10, 0, 1, catA)).toBe(2); // 1 (base) + 1
  });
  it('deux catalogues distinguent les deux règles pour le même groupe lent', () => {
    expect(stageCount(75, undefined, 3, catA)).toBe(4);
    expect(stageCount(75, undefined, 3, catB)).toBe(7);
    expect(stageCount(75, 0, 3, catB)).toBe(5);
  });
  it('Mouvement le plus faible entre 4 et 5 : aucun modificateur (ni bonus ni division)', () => {
    expect(stageCount(75, 0, 4, catA)).toBe(3);
    expect(stageCount(75, 0, 5, catA)).toBe(3);
  });
  it('le moteur divise le nombre d’Étapes par deux si groupMinMovement vaut au moins 6', () => {
    expect(stageCount(200, 0, 6, catA)).toBe(2); // base 5 → 2 (floor)
    expect(stageCount(76, 0, 8, catA)).toBe(1);  // base 3 → 1 (floor)
  });
  it('division par deux : minimum 1 (l.25 « résultat minimum de 1 »)', () => {
    expect(stageCount(10, 0, 6, catA)).toBe(1); // base 1 → floor(0.5) = 0 → plancher 1
  });
  it('bonus d’Étapes (l.34) appliqué AVANT le modificateur de Mouvement (l.25)', () => {
    expect(stageCount(10, 2, 6, catA)).toBe(1); // (1 + 2) = 3 → ÷2 = 1 (floor 1.5)
  });
});

describe('stageExposureDifficulty (EDOC 8 l.90) — difficulté du Test selon équipement', () => {
  it('beau temps / sec : aucun Test', () => {
    expect(stageExposureDifficulty('beau', false, false)).toBeNull();
    expect(stageExposureDifficulty('sec', false, false)).toBeNull();
  });
  it('pluie/neige bien équipé (manteau + tente) : aucun Test', () => {
    expect(stageExposureDifficulty('pluie', true, true)).toBeNull();
    expect(stageExposureDifficulty('neige', true, true)).toBeNull();
  });
  it('pluie/neige, un seul manquant → Complexe (-10) ; les deux → Difficile (-20)', () => {
    expect(stageExposureDifficulty('pluie', true, false)).toBe('complexe');
    expect(stageExposureDifficulty('pluie', false, true)).toBe('complexe');
    expect(stageExposureDifficulty('neige', false, false)).toBe('difficile');
  });
  it('averse (pluie diluvienne) / blizzard : Test TOUJOURS, même manteau + tente (l.73)', () => {
    expect(stageExposureDifficulty('pluie-diluvienne', true, true)).toBe('intermediaire');
    expect(stageExposureDifficulty('blizzard', true, true)).toBe('intermediaire');
    expect(stageExposureDifficulty('blizzard', true, false)).toBe('complexe');
    expect(stageExposureDifficulty('blizzard', false, false)).toBe('difficile');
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
