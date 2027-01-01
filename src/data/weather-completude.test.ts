/**
 * MÉTÉO DE VOYAGE — la DONNÉE est la seule vérité du libellé (#1580).
 *
 * Deux contrats, aux deux bouts de la chaîne :
 *  1. SCHÉMA — le document passe sa porte réelle (`validateDataset`), celle que les deux portes du projet empruntent
 *     (CI `schema-contract`, `validerMutation` du Compendium) ; la météo que tire une saison est une
 *     `ref('weatherCondition')`, qu'une condition supprimée laisse morte au parse.
 *  2. CANAL — éditer le `label` d'une condition au Codex se voit à la PORTE (`weatherCondition`) ET
 *     sur un site RÉEL (la `ModLine` « Météo : … » du canal `lignesDuCiel`, EDOC 052 l.33). Sans ce
 *     second bout, une carte FR pourrait renaître ailleurs sans qu'aucun test ne la voie.
 */
import { findTableEntry } from '../engine/tables';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateDataset } from './schemas/validate';
import { setDataset } from './overrides';
import { weather, weatherConditions, weatherTemperatures } from './index';
import { activityById } from '../engine/activities';
import { totalDuDe } from '../engine/dice';
import {
  weatherLightningNervous,
  weatherMovementWalkOnly,
  weatherPowderUseless,
  weatherRangedUseless,
  weatherVisibiliteM,
} from '../engine/travelStages';
import { dailyWaterLitres } from '../engine/navigationAuVent';
import { saisonSchema } from './schemas/grammaire/valeurs/meteo';
import { t } from '../i18n';
import { deDuCiel, degreDuCiel, ligneDAttaqueDuCiel, lignesDuCiel, rangeesDuCiel } from '../engine/ciel';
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
      expect(degreDuCiel('temps', 'pluie', catalogueDuProcessus()).label).toBe('Bruine de Reikland');
      // SITE RÉEL : la pénalité -10 aux Tests physiques (EDOC 052 l.33) sous pluie diluvienne, sur une
      // carac physique (`force`) — la ligne porte le libellé de la DONNÉE, pas une carte FR.
      const mods = lignesDuCiel({ temps: 'pluie-diluvienne' }, { ck: 'force' }, catalogueDuProcessus());
      expect(mods).toHaveLength(1);
      expect(mods[0].label).toBe(t('tp.modWeather', { weather: 'Déluge de Morrslieb' }));
      expect(mods[0].value).toBe(-10);
    } finally {
      setDataset('weatherConditions', orig);
    }
    expect(degreDuCiel('temps', 'pluie', catalogueDuProcessus()).label).toBe(orig.find((c) => c.id === 'pluie')!.label);
    expect(lignesDuCiel({ temps: 'pluie-diluvienne' }, { ck: 'force' }, catalogueDuProcessus())[0].label).toBe(t('tp.modWeather', { weather: degreDuCiel('temps', 'pluie-diluvienne', catalogueDuProcessus()).label }));
  });

  it('CEINTURE : une condition absente de la donnée fait ÉCHOUER la porte en NOMMANT l’id', () => {
    const orig = weatherConditions.map((c) => structuredClone(c));
    try {
      setDataset('weatherConditions', weatherConditions.filter((c) => c.id !== 'neige'));
      expect(() => degreDuCiel('temps', 'neige', catalogueDuProcessus())).toThrow(/neige/);
    } finally {
      setDataset('weatherConditions', orig);
    }
    expect(degreDuCiel('temps', 'neige', catalogueDuProcessus()).label).toBe('Neige');
  });
});

describe('table de Météo VERBATIM (EDOC 052 l.5-14)', () => {
  // Plages bornes (max inclus) — lit la table telle que transcrite.
  it('printemps : 01-10 sec, 11-30 beau, 31-90 pluie, 91-95 diluvienne, 96-00 neige', () => {
    const cat = catalogueDuProcessus();
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 1).id).toBe('sec');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 10).id).toBe('sec');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 11).id).toBe('beau');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 30).id).toBe('beau');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 31).id).toBe('pluie');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 90).id).toBe('pluie');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 91).id).toBe('pluie-diluvienne');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 95).id).toBe('pluie-diluvienne');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 96).id).toBe('neige');
    expect(findTableEntry(rangeesDuCiel('printemps', 'temps', cat), 100).id).toBe('neige');
  });
  it('été : pas de neige ni blizzard (01-40 sec, 41-70 beau, 71-95 pluie, 96-00 diluvienne)', () => {
    const cat = catalogueDuProcessus();
    expect(findTableEntry(rangeesDuCiel('ete', 'temps', cat), 40).id).toBe('sec');
    expect(findTableEntry(rangeesDuCiel('ete', 'temps', cat), 70).id).toBe('beau');
    expect(findTableEntry(rangeesDuCiel('ete', 'temps', cat), 95).id).toBe('pluie');
    expect(findTableEntry(rangeesDuCiel('ete', 'temps', cat), 96).id).toBe('pluie-diluvienne');
    expect(findTableEntry(rangeesDuCiel('ete', 'temps', cat), 100).id).toBe('pluie-diluvienne');
    const weathers = rangeesDuCiel('ete', 'temps', cat).map((r) => r.id);
    expect(weathers).not.toContain('neige');
    expect(weathers).not.toContain('blizzard');
  });
  it('automne : 01-30 sec, 31-60 beau, 61-90 pluie, 91-98 diluvienne, 99-00 neige', () => {
    const cat = catalogueDuProcessus();
    expect(findTableEntry(rangeesDuCiel('automne', 'temps', cat), 30).id).toBe('sec');
    expect(findTableEntry(rangeesDuCiel('automne', 'temps', cat), 60).id).toBe('beau');
    expect(findTableEntry(rangeesDuCiel('automne', 'temps', cat), 90).id).toBe('pluie');
    expect(findTableEntry(rangeesDuCiel('automne', 'temps', cat), 98).id).toBe('pluie-diluvienne');
    expect(findTableEntry(rangeesDuCiel('automne', 'temps', cat), 99).id).toBe('neige');
    expect(findTableEntry(rangeesDuCiel('automne', 'temps', cat), 100).id).toBe('neige');
  });
  it('hiver : pas de temps sec (01-10 beau, 11-60 pluie, 61-65 diluvienne, 66-90 neige, 91-00 blizzard)', () => {
    const cat = catalogueDuProcessus();
    expect(findTableEntry(rangeesDuCiel('hiver', 'temps', cat), 10).id).toBe('beau');
    expect(findTableEntry(rangeesDuCiel('hiver', 'temps', cat), 60).id).toBe('pluie');
    expect(findTableEntry(rangeesDuCiel('hiver', 'temps', cat), 65).id).toBe('pluie-diluvienne');
    expect(findTableEntry(rangeesDuCiel('hiver', 'temps', cat), 90).id).toBe('neige');
    expect(findTableEntry(rangeesDuCiel('hiver', 'temps', cat), 91).id).toBe('blizzard');
    expect(findTableEntry(rangeesDuCiel('hiver', 'temps', cat), 100).id).toBe('blizzard');
    expect(rangeesDuCiel('hiver', 'temps', cat).map((r) => r.id)).not.toContain('sec');
  });
  it('une édition de la table se relit pour le même id de saison et le même jet', () => {
    const saison = 'printemps';
    const jet = 50;
    const originale = structuredClone(weather);
    const avant = findTableEntry(rangeesDuCiel(saison, 'temps', catalogueDuProcessus()), jet).id;
    expect(avant).toBe('pluie');
    try {
      setDataset('weather', originale.map((s) =>
        s.id === saison ? { ...s, entries: [{ min: 1, max: null, temps: { id: 'blizzard' } }] } : s,
      ));
      expect(findTableEntry(rangeesDuCiel(saison, 'temps', catalogueDuProcessus()), jet).id).toBe('blizzard');
    } finally {
      setDataset('weather', originale);
    }
    expect(findTableEntry(rangeesDuCiel(saison, 'temps', catalogueDuProcessus()), jet).id).toBe(avant);
  });
  it('chaque saison couvre son dé EXACTEMENT une fois — aucun trou, aucun chevauchement', () => {
    const cat = catalogueDuProcessus();
    // Le comptage des rangées révèle aussi les chevauchements : `weatherFromRoll` lit la
    // première rangée qui contient le jet.
    for (const s of saisonSchema.options) {
      const ranges = rangeesDuCiel(s, 'temps', cat);
      const de = deDuCiel(s, cat);
      const fautifs = Array.from({ length: de.n * (de.sides - 1) + 1 }, (_, i) => totalDuDe(de, de.n + i))
        .map((jet) => ({ jet, couvert: ranges.filter((r) => jet >= r.min && jet <= r.max).length }))
        .filter((c) => c.couvert !== 1);
      expect(fautifs, `saison ${s} : des jets couverts 0 fois (trou) ou 2 fois (chevauchement)`).toEqual([]);
    }
  });
});

describe('modificateurs météo d’Activité — DONNÉE (ActivityDef.weatherMod, EDOC 053 l.15/EDOC 052 l.21)', () => {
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
    expect(ligneDAttaqueDuCiel({ temps: 'pluie' }, 'distance', cat)).toMatchObject({ value: -10 });
    expect(weatherPowderUseless('pluie', cat)).toBe(false);
    expect(weatherMovementWalkOnly('pluie', cat)).toBe(false);
    expect(degreDuCiel('temps', 'pluie', cat).epreuve).toBeUndefined();
  });
  it('Pluie diluvienne : visibilité ~0, tir -20, poudre morte, Tests physiques -10, éclairs Nerveux', () => {
    const cat = catalogueDuProcessus();
    expect(weatherVisibiliteM('pluie-diluvienne', cat)).toBeLessThan(weatherVisibiliteM('pluie', cat)!);
    expect(ligneDAttaqueDuCiel({ temps: 'pluie-diluvienne' }, 'distance', cat)).toMatchObject({ value: -20 });
    expect(weatherPowderUseless('pluie-diluvienne', cat)).toBe(true);
    expect(weatherLightningNervous('pluie-diluvienne', cat)).toBe(true);
    expect(lignesDuCiel({ temps: 'pluie-diluvienne' }, { ck: 'force' }, cat).map((l) => l.value)).toEqual([-10]);
    expect(lignesDuCiel({ temps: 'pluie-diluvienne' }, { ck: 'capacite-de-tir' }, cat).map((l) => l.value)).toEqual([-10]);
    // La pluie battante en mêlée : LDB 14 l.68, par les Tests physiques d'EDOC 052 l.33.
    expect(lignesDuCiel({ temps: 'pluie-diluvienne' }, { ck: 'capacite-de-combat' }, cat).map((l) => l.value)).toEqual([-10]);
    expect(ligneDAttaqueDuCiel({ temps: 'pluie-diluvienne' }, 'melee', cat), 'le malus de mêlée ne se compte qu’une fois').toBeNull();
    // I / FM / Soc ne sont PAS physiques (liste maison) → aucun malus.
    expect(lignesDuCiel({ temps: 'pluie-diluvienne' }, { ck: 'intelligence' }, cat).map((l) => l.value)).toEqual([]);
    expect(lignesDuCiel({ temps: 'pluie-diluvienne' }, { ck: 'sociabilite' }, cat).map((l) => l.value)).toEqual([]);
  });
  it('Neige : visibilité 45 m, marche seule, Résistance Accessible ou Exténué', () => {
    const cat = catalogueDuProcessus();
    expect(weatherVisibiliteM('neige', cat)).toBe(45);
    expect(weatherMovementWalkOnly('neige', cat)).toBe(true);
    expect(degreDuCiel('temps', 'neige', cat).epreuve).toMatchObject({ kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible', chacun: 'pourSoi' }, echec: { effet: { ops: [{ op: 'condition', id: { id: 'extenue' } }] } } });
    expect(degreDuCiel('temps', 'neige', cat).stake).toContain('Résistance Accessible (+20)'); // enjeu verbatim EDOC 052 l.37
  });
  it('Blizzard : visibilité ~0, tir inutile, marche seule, Résistance Intermédiaire ou Exténué', () => {
    const cat = catalogueDuProcessus();
    expect(weatherVisibiliteM('blizzard', cat)).toBeLessThan(weatherVisibiliteM('neige', cat)!);
    expect(weatherRangedUseless('blizzard', cat)).toBe(true);
    expect(weatherMovementWalkOnly('blizzard', cat)).toBe(true);
    expect(degreDuCiel('temps', 'blizzard', cat).epreuve).toMatchObject({ kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', chacun: 'pourSoi' }, echec: { effet: { ops: [{ op: 'condition', id: { id: 'extenue' } }] } } });
    expect(degreDuCiel('temps', 'blizzard', cat).stake).toContain('Résistance Intermédiaire (+0)'); // enjeu verbatim EDOC 052 l.78
  });
  it('Temps sec / beau : aucun effet de combat/mouvement', () => {
    const cat = catalogueDuProcessus();
    expect(ligneDAttaqueDuCiel({ temps: 'sec' }, 'distance', cat)).toBeNull();
    expect(ligneDAttaqueDuCiel({ temps: 'beau' }, 'distance', cat)).toBeNull();
    expect(lignesDuCiel({ temps: 'pluie' }, { ck: 'force' }, cat).map((l) => l.value)).toEqual([]);
  });
});

describe('weather.json › temperatures — la température s’édite par sa route (`weatherTemperatures`)', () => {
  it('une entrée écrite par la route se lit à la porte (`temperatureDef`) ET au site réel (eau du jour en mer)', () => {
    const orig = weatherTemperatures.map((t) => structuredClone(t));
    const ecrite = { id: 'temperature-ecrite', label: 'Température écrite', litresParJour: 7, source: { book: 'livre-meteo-de-test', page: 1 } };
    try {
      setDataset('weatherTemperatures', [...orig, ecrite]);
      expect(degreDuCiel('temperature', ecrite.id, catalogueDuProcessus())).toMatchObject({ label: 'Température écrite', litresParJour: 7 });
      expect(dailyWaterLitres(ecrite.id, catalogueDuProcessus())).toBe(7);
    } finally {
      setDataset('weatherTemperatures', orig);
    }
    expect(() => degreDuCiel('temperature', ecrite.id, catalogueDuProcessus())).toThrow(/temperature-ecrite/);
  });
});
