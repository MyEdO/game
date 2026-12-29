/**
 * MÉTÉO DE VOYAGE — la DONNÉE est la seule vérité du libellé (#1580).
 *
 * Deux contrats, aux deux bouts de la chaîne :
 *  1. SCHÉMA — le document passe sa porte réelle (`validateDataset`), celle que les deux portes du projet empruntent
 *     (CI `schema-contract`, `validerMutation` du Compendium) ; la météo que tire une saison est une
 *     `ref('weatherCondition')`, qu'une condition supprimée laisse morte au parse.
 *  2. CANAL — éditer le `label` d'une condition au Codex se voit à la PORTE (`weatherCondition`) ET
 *     sur un site RÉEL (la `ModLine` « Météo : … » du canal `weatherTestMods`, EDOC 052 l.35). Sans ce
 *     second bout, une carte FR pourrait renaître ailleurs sans qu'aucun test ne la voie.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateDataset } from './schemas/validate';
import { setDataset } from './overrides';
import { weather, weatherConditions, weatherTemperatures } from './index';
import { activityById } from '../engine/activities';
import { totalDuDe } from '../engine/dice';
import {
  weatherCondition,
  weatherDie,
  weatherFromRoll,
  weatherLightningNervous,
  weatherMovementWalkOnly,
  weatherPowderUseless,
  weatherRanges,
  weatherRangedUseless,
  weatherVisibiliteM,
  temperatureDef,
  weatherAttackLine,
} from '../engine/travelStages';
import { dailyWaterLitres } from '../engine/seaWeather';
import { saisonSchema } from './schemas/grammaire/valeurs/meteo';
import { t } from '../i18n';
import { weatherTestMods } from '../engine/weatherTestMod';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const DIR = __dirname;
/** Le document tel qu'il vit SUR DISQUE — immunisé aux mutations en mémoire d'un test antérieur du
 *  worker (`isolate: false`), qui rendraient le clone déjà amputé. */
function disque(): { conditions: { id: string }[] } {
  return JSON.parse(readFileSync(join(DIR, 'weather.json'), 'utf8'));
}

describe('weather.json — les conditions au SCHÉMA', () => {
  it('le document du disque passe son schéma', () => {
    expect(validateDataset('weather.json', disque(), catalogueDuProcessus())).toBeNull();
  });

  it('un `label` VIDÉ est refusé — la chaîne vide n’est pas un nom de météo', () => {
    // `label` est devenu l'unique source du nom à l'écran : avant, l'i18n garantissait le non-vide par
    // construction (une clé absente du catalogue ne rend pas ''). `.min(1)` reprend cette garantie —
    // patron de l'enveloppe (`grammaire/document.ts`, `label: z.string().min(1)`).
    const vide = disque();
    vide.conditions = vide.conditions.map((c) => (c.id === 'pluie' ? { ...c, label: '' } : c));
    const err = validateDataset('weather.json', vide, catalogueDuProcessus());
    expect(err, 'label vide accepté — la tuile Météo afficherait une chaîne nue').toBeTruthy();
    expect(err).toContain('Conditions météo « pluie » › Libellé');
  });

  it('un id EN DOUBLE est refusé, l’id dupliqué NOMMÉ', () => {
    const double = disque();
    double.conditions = [...double.conditions, { ...double.conditions[0] }];
    const err = validateDataset('weather.json', double, catalogueDuProcessus());
    expect(err, 'doublon accepté — une fiche inerte, sans un mot').toBeTruthy();
    expect(err).toContain('Conditions météo « sec »');
    expect(err).toContain('« sec » dupliqué');
    expect(err!.split('\n').filter((l) => l.startsWith('  - ')), 'un doublon, une faute').toHaveLength(1);
  });
});

describe('weather.json — le LIBELLÉ est la donnée, jusqu’au site affiché', () => {
  it('éditer un `label` au Codex change la porte ET la ModLine « Météo : … »', () => {
    const orig = weatherConditions.map((c) => structuredClone(c));
    try {
      setDataset(
        'weatherConditions',
        weatherConditions.map((c) =>
          c.id === 'pluie' ? { ...c, label: 'Bruine de Reikland' }
            : c.id === 'pluie-diluvienne' ? { ...c, label: 'Déluge de Morrslieb' }
              : c,
        ),
      );
      expect(weatherCondition('pluie', catalogueDuProcessus()).label).toBe('Bruine de Reikland');
      // SITE RÉEL : la pénalité -10 aux Tests physiques (EDOC 052 l.35) sous pluie diluvienne, sur une
      // carac physique (`force`) — la ligne porte le libellé de la DONNÉE, pas une carte FR.
      const mods = weatherTestMods('pluie-diluvienne', 'force', catalogueDuProcessus());
      expect(mods).toHaveLength(1);
      expect(mods[0].label).toBe(t('tp.modWeather', { weather: 'Déluge de Morrslieb' }));
      expect(mods[0].value).toBe(-10);
    } finally {
      setDataset('weatherConditions', orig);
    }
    expect(weatherCondition('pluie', catalogueDuProcessus()).label).toBe(orig.find((c) => c.id === 'pluie')!.label);
    expect(weatherTestMods('pluie-diluvienne', 'force', catalogueDuProcessus())[0].label).toBe(t('tp.modWeather', { weather: weatherCondition('pluie-diluvienne', catalogueDuProcessus()).label }));
  });

  it('CEINTURE : une condition absente de la donnée fait ÉCHOUER la porte en NOMMANT l’id', () => {
    const orig = weatherConditions.map((c) => structuredClone(c));
    try {
      setDataset('weatherConditions', weatherConditions.filter((c) => c.id !== 'neige'));
      expect(() => weatherCondition('neige', catalogueDuProcessus())).toThrow(/neige/);
    } finally {
      setDataset('weatherConditions', orig);
    }
    expect(weatherCondition('neige', catalogueDuProcessus()).label).toBe('Neige');
  });
});

describe('table de Météo VERBATIM (EDOC 052 l.5-14)', () => {
  // Plages bornes (max inclus) — lit la table telle que transcrite.
  it('printemps : 01-10 sec, 11-30 beau, 31-90 pluie, 91-95 diluvienne, 96-00 neige', () => {
    const cat = catalogueDuProcessus();
    expect(weatherFromRoll(1, 'printemps', cat)).toBe('sec');
    expect(weatherFromRoll(10, 'printemps', cat)).toBe('sec');
    expect(weatherFromRoll(11, 'printemps', cat)).toBe('beau');
    expect(weatherFromRoll(30, 'printemps', cat)).toBe('beau');
    expect(weatherFromRoll(31, 'printemps', cat)).toBe('pluie');
    expect(weatherFromRoll(90, 'printemps', cat)).toBe('pluie');
    expect(weatherFromRoll(91, 'printemps', cat)).toBe('pluie-diluvienne');
    expect(weatherFromRoll(95, 'printemps', cat)).toBe('pluie-diluvienne');
    expect(weatherFromRoll(96, 'printemps', cat)).toBe('neige');
    expect(weatherFromRoll(100, 'printemps', cat)).toBe('neige');
  });
  it('été : pas de neige ni blizzard (01-40 sec, 41-70 beau, 71-95 pluie, 96-00 diluvienne)', () => {
    const cat = catalogueDuProcessus();
    expect(weatherFromRoll(40, 'ete', cat)).toBe('sec');
    expect(weatherFromRoll(70, 'ete', cat)).toBe('beau');
    expect(weatherFromRoll(95, 'ete', cat)).toBe('pluie');
    expect(weatherFromRoll(96, 'ete', cat)).toBe('pluie-diluvienne');
    expect(weatherFromRoll(100, 'ete', cat)).toBe('pluie-diluvienne');
    const weathers = weatherRanges('ete', cat).map((r) => r.weather);
    expect(weathers).not.toContain('neige');
    expect(weathers).not.toContain('blizzard');
  });
  it('automne : 01-30 sec, 31-60 beau, 61-90 pluie, 91-98 diluvienne, 99-00 neige', () => {
    const cat = catalogueDuProcessus();
    expect(weatherFromRoll(30, 'automne', cat)).toBe('sec');
    expect(weatherFromRoll(60, 'automne', cat)).toBe('beau');
    expect(weatherFromRoll(90, 'automne', cat)).toBe('pluie');
    expect(weatherFromRoll(98, 'automne', cat)).toBe('pluie-diluvienne');
    expect(weatherFromRoll(99, 'automne', cat)).toBe('neige');
    expect(weatherFromRoll(100, 'automne', cat)).toBe('neige');
  });
  it('hiver : pas de temps sec (01-10 beau, 11-60 pluie, 61-65 diluvienne, 66-90 neige, 91-00 blizzard)', () => {
    const cat = catalogueDuProcessus();
    expect(weatherFromRoll(10, 'hiver', cat)).toBe('beau');
    expect(weatherFromRoll(60, 'hiver', cat)).toBe('pluie');
    expect(weatherFromRoll(65, 'hiver', cat)).toBe('pluie-diluvienne');
    expect(weatherFromRoll(90, 'hiver', cat)).toBe('neige');
    expect(weatherFromRoll(91, 'hiver', cat)).toBe('blizzard');
    expect(weatherFromRoll(100, 'hiver', cat)).toBe('blizzard');
    expect(weatherRanges('hiver', cat).map((r) => r.weather)).not.toContain('sec');
  });
  it('une édition de la table se relit pour le même id de saison et le même jet', () => {
    const saison = 'printemps';
    const jet = 50;
    const originale = structuredClone(weather);
    const avant = weatherFromRoll(jet, saison);
    expect(avant).toBe('pluie');
    try {
      setDataset('weather', originale.map((s) =>
        s.id === saison ? { ...s, entries: [{ min: 1, max: null, weather: { id: 'blizzard' } }] } : s,
      ));
      expect(weatherFromRoll(jet, saison)).toBe('blizzard');
    } finally {
      setDataset('weather', originale);
    }
    expect(weatherFromRoll(jet, saison)).toBe(avant);
  });
  it('chaque saison couvre son dé EXACTEMENT une fois — aucun trou, aucun chevauchement', () => {
    const cat = catalogueDuProcessus();
    // Le comptage des rangées révèle aussi les chevauchements : `weatherFromRoll` lit la
    // première rangée qui contient le jet.
    for (const s of saisonSchema.options) {
      const ranges = weatherRanges(s, cat);
      const de = weatherDie(s, cat);
      const fautifs = Array.from({ length: de.n * (de.sides - 1) + 1 }, (_, i) => totalDuDe(de, de.n + i))
        .map((jet) => ({ jet, couvert: ranges.filter((r) => jet >= r.min && jet <= r.max).length }))
        .filter((c) => c.couvert !== 1);
      expect(fautifs, `saison ${s} : des jets couverts 0 fois (trou) ou 2 fois (chevauchement)`).toEqual([]);
    }
  });
});

describe('modificateurs météo d’Activité — DONNÉE (ActivityDef.weatherMod, EDOC 053 l.15/EDOC 052 l.23)', () => {
  it('Plein Air : -10 par degré de temps éloigné de Beau temps', () => {
    const wm = activityById('plein-air')!.weatherMod!;
    expect(wm.beau).toBe(0);
    expect(wm.pluie).toBe(-10);
    expect(wm.neige).toBe(-20);
    expect(wm.blizzard).toBe(-30);
  });
  it('Approvisionnement : -10 par temps sec (eau plus rare), 0 sinon', () => {
    const wm = activityById('approvisionnement')!.weatherMod!;
    expect(wm.sec).toBe(-10);
    expect(wm.beau).toBeUndefined();
    expect(wm.pluie).toBeUndefined();
  });
});

describe('effets météo TERRESTRES en DONNÉE (EDOC 052 « conditions »)', () => {
  it('Pluie : visibilité 25 m, tir -10, aucune poudre/mouvement/Résistance', () => {
    const cat = catalogueDuProcessus();
    expect(weatherVisibiliteM('pluie', cat)).toBe(25);
    expect(weatherAttackLine('pluie', 'distance', cat)).toMatchObject({ value: -10 });
    expect(weatherPowderUseless('pluie', cat)).toBe(false);
    expect(weatherMovementWalkOnly('pluie', cat)).toBe(false);
    expect(weatherCondition('pluie', cat).epreuve).toBeUndefined();
  });
  it('Pluie diluvienne : visibilité ~0, tir -20, poudre morte, Tests physiques -10, éclairs Nerveux', () => {
    const cat = catalogueDuProcessus();
    expect(weatherVisibiliteM('pluie-diluvienne', cat)).toBeLessThan(weatherVisibiliteM('pluie', cat)!);
    expect(weatherAttackLine('pluie-diluvienne', 'distance', cat)).toMatchObject({ value: -20 });
    expect(weatherPowderUseless('pluie-diluvienne', cat)).toBe(true);
    expect(weatherLightningNervous('pluie-diluvienne', cat)).toBe(true);
    expect(weatherTestMods('pluie-diluvienne', 'force', cat).map((l) => l.value)).toEqual([-10]);
    expect(weatherTestMods('pluie-diluvienne', 'capacite-de-tir', cat).map((l) => l.value)).toEqual([-10]);
    // I / FM / Soc ne sont PAS physiques (liste maison) → aucun malus.
    expect(weatherTestMods('pluie-diluvienne', 'intelligence', cat).map((l) => l.value)).toEqual([]);
    expect(weatherTestMods('pluie-diluvienne', 'sociabilite', cat).map((l) => l.value)).toEqual([]);
  });
  it('Neige : visibilité 45 m, marche seule, Résistance Accessible ou Exténué', () => {
    const cat = catalogueDuProcessus();
    expect(weatherVisibiliteM('neige', cat)).toBe(45);
    expect(weatherMovementWalkOnly('neige', cat)).toBe(true);
    expect(weatherCondition('neige', cat).epreuve).toMatchObject({ kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible', chacun: 'pourSoi' }, echec: { effet: { ops: [{ op: 'condition', id: { id: 'extenue' } }] } } });
    expect(weatherCondition('neige', cat).stake).toContain('Résistance Accessible (+20)'); // enjeu verbatim EDOC 052 l.39
  });
  it('Blizzard : visibilité ~0, tir inutile, marche seule, Résistance Intermédiaire ou Exténué', () => {
    const cat = catalogueDuProcessus();
    expect(weatherVisibiliteM('blizzard', cat)).toBeLessThan(weatherVisibiliteM('neige', cat)!);
    expect(weatherRangedUseless('blizzard', cat)).toBe(true);
    expect(weatherMovementWalkOnly('blizzard', cat)).toBe(true);
    expect(weatherCondition('blizzard', cat).epreuve).toMatchObject({ kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', chacun: 'pourSoi' }, echec: { effet: { ops: [{ op: 'condition', id: { id: 'extenue' } }] } } });
    expect(weatherCondition('blizzard', cat).stake).toContain('Résistance Intermédiaire (+0)'); // enjeu verbatim EDOC 052 l.80
  });
  it('Temps sec / beau : aucun effet de combat/mouvement', () => {
    const cat = catalogueDuProcessus();
    expect(weatherAttackLine('sec', 'distance', cat)).toBeNull();
    expect(weatherAttackLine('beau', 'distance', cat)).toBeNull();
    expect(weatherTestMods('pluie', 'force', cat).map((l) => l.value)).toEqual([]);
  });
});

describe('weather.json › temperatures — la température s’édite par sa route (`weatherTemperatures`)', () => {
  it('une entrée écrite par la route se lit à la porte (`temperatureDef`) ET au site réel (eau du jour en mer)', () => {
    const orig = weatherTemperatures.map((t) => structuredClone(t));
    const ecrite = { id: 'temperature-ecrite', label: 'Température écrite', litresParJour: 7, source: { book: 'livre-meteo-de-test', page: 1 } };
    try {
      setDataset('weatherTemperatures', [...orig, ecrite]);
      expect(temperatureDef(ecrite.id, catalogueDuProcessus())).toMatchObject({ label: 'Température écrite', litresParJour: 7 });
      expect(dailyWaterLitres(ecrite.id, catalogueDuProcessus())).toBe(7);
    } finally {
      setDataset('weatherTemperatures', orig);
    }
    expect(() => temperatureDef(ecrite.id, catalogueDuProcessus())).toThrow(/temperature-ecrite/);
  });
});
