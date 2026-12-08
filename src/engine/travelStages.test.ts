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
  regles: { 'voyage-etapes-supplementaires': true, 'voyage-etapes-supplementaires-nombre': 2, 'voyage-etapes-groupe-lent': 2, 'voyage-etapes-km-par-etape': 20 },
});
/** Le catalogue B, ses Étapes supplémentaires au nombre `nombre` mais éteintes ou actives. */
const catBAvec = (actives: boolean, nombre: number) => catalogueDeTest({
  'weather.json': meteoB,
  'reglesOptionnelles.json': regles,
  regles: { 'voyage-etapes-supplementaires': actives, 'voyage-etapes-supplementaires-nombre': nombre, 'voyage-etapes-groupe-lent': 2, 'voyage-etapes-km-par-etape': 20 },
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

describe('stageCount : la base du trajet (EDOC 8 l.23, l.40)', () => {
  it('la route fixe sa base, quelle que soit sa distance', () => {
    expect(stageCount({ km: 10, etapes: 3 }, undefined, catA)).toBe(3);
    expect(stageCount({ km: 900, etapes: 2 }, undefined, catA)).toBe(2);
  });
  it('sans base de route : une Étape par tranche de `voyage-etapes-km-par-etape` km, au moins 1', () => {
    expect(stageCount({ km: 0 }, undefined, catA)).toBe(1);
    expect(stageCount({ km: 50 }, undefined, catA)).toBe(1);
    expect(stageCount({ km: 51 }, undefined, catA)).toBe(2);
    expect(stageCount({ km: 150 }, undefined, catA)).toBe(3);
  });
  it('sans base de route : au plus 4 Étapes, quelle que soit la distance (EDOC 8 l.40 « entre 2 et 4 étapes »)', () => {
    expect(stageCount({ km: 151 }, undefined, catA)).toBe(4);
    expect(stageCount({ km: 1000 }, undefined, catA)).toBe(4);
  });
  it('le catalogue règle la tranche de km et les Étapes supplémentaires', () => {
    expect(stageCount({ km: 41 }, undefined, catA)).toBe(1);
    expect(stageCount({ km: 41 }, undefined, catB)).toBe(5); // ceil(41 / 20) = 3, + 2
    expect(stageCount({ km: 10, etapes: 1 }, undefined, catB)).toBe(3);
  });
  it('les Étapes supplémentaires ne s’ajoutent qu’actives, à leur nombre (EDOC 8 l.40 « de 2 ou plus »)', () => {
    expect(stageCount({ km: 10, etapes: 1 }, undefined, catBAvec(false, 3))).toBe(1);
    expect(stageCount({ km: 10, etapes: 1 }, undefined, catBAvec(true, 3))).toBe(4);
  });
});

describe('stageCount : le Mouvement le plus faible du groupe (EDOC 8 l.25)', () => {
  const aPied = (mouvementMin: number) => ({ mouvementMin, enSelle: false });
  const enSelle = (mouvementMin: number) => ({ mouvementMin, enSelle: true });
  it('Mouvement ≤ 3, à pied, en selle ou en véhicule : + `voyage-etapes-groupe-lent` Étapes', () => {
    expect(stageCount({ km: 0, etapes: 3 }, aPied(3), catA)).toBe(4);
    expect(stageCount({ km: 0, etapes: 3 }, enSelle(3), catA)).toBe(4);
    expect(stageCount({ km: 0, etapes: 3 }, aPied(3), catB)).toBe(7); // 3 + 2 supplémentaires + 2 groupe lent
  });
  it('Mouvement entre 4 et 5 : aucun modificateur', () => {
    expect(stageCount({ km: 0, etapes: 3 }, enSelle(4), catA)).toBe(3);
    expect(stageCount({ km: 0, etapes: 3 }, aPied(5), catA)).toBe(3);
  });
  it('tous en selle à Mouvement ≥ 6 : moitié, minimum 1', () => {
    expect(stageCount({ km: 0, etapes: 4 }, enSelle(6), catA)).toBe(2);
    expect(stageCount({ km: 0, etapes: 3 }, enSelle(8), catA)).toBe(1);
    expect(stageCount({ km: 0, etapes: 1 }, enSelle(6), catA)).toBe(1);
  });
  it('un véhicule à Mouvement ≥ 6 ne divise pas : la moitié ne vaut que pour des montures', () => {
    expect(stageCount({ km: 0, etapes: 4 }, aPied(8), catA)).toBe(4);
  });
  it('les Étapes supplémentaires entrent avant la moitié', () => {
    expect(stageCount({ km: 0, etapes: 1 }, enSelle(6), catB)).toBe(1); // (1 + 2) / 2
    expect(stageCount({ km: 0, etapes: 4 }, enSelle(6), catB)).toBe(3); // (4 + 2) / 2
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
