import { buildBand } from '../bandes';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { memoParIdentite } from '../../lib/memoParIdentite';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, ModLine } from '../../engine/types';
import { RULE_REF } from '../../engine/ruleRefs';
import { avecLesDus } from '../maladiesALaPorte';
import { applyContraction } from '../../engine/disease';
import { expositionSansObjet } from '../../engine/expositionDeMaladie';
import { dayIndex } from '../../engine/clock';
import type { CascadeApplier } from '../cascade';
import type { TableStepDef } from '../tableDEtape';
import { openSequence } from '../rollSeam';
import { bandeDeNuit } from '../nightBands';
import { tableStep } from '../etapesATable';
import type { BuiltCascadeStep } from '../stepBrand';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { waterExposureDe, sourceExposureMod, autoExposureMods, seRetire } from '../../engine/waterExposure';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { nomDe } from '../../engine/nom';
import { entreeDeSansObjet } from '../../engine/journal';
import type { WaterExposureMode } from './contratDesEffets';

// MSRC 54 l.5
export const WATER_EXPOSURE_KINDS = ['expositionHydrique', 'fleuveExposition'] as const;
export type WaterExposureKind = (typeof WATER_EXPOSURE_KINDS)[number];

/** La bande des Tests d'exposition à l'eau de `heroes`, chacun à ses modificateurs ; rien sans porteur. MSRC 54 l.5-41 */
export function etapesDExpositionHydrique(get: Get, heroes: readonly Combatant[], e: { mode: WaterExposureMode; source?: string }, kind: WaterExposureKind): BuiltCascadeStep[] {
  if (!heroes.length) return [];
  const { catalogue: cat } = get();
  const { test } = waterExposureDe(cat);
  const src = sourceExposureMod(e.source, cat);
  const bande = buildBand(get, {
    id: kind, kind, icon: 'voyage/vague',
    label: t('eff.expositionHydrique', { mode: e.mode === 'immersion' ? 'immersion' : 'ingestion' }),
    stake: combatStakeRef('exposition-a-l-eau', undefined, cat),
    difficulty: test.difficulty,
    porteurs: heroes.map((actor) => ({
      actor,
      ligne: {
        test: { skill: test.skill, contexte: 'toxineAmbiante' },
        surLaCible: [...(src ? [src] : []), ...autoExposureMods(actor, e.mode, cat)].map((m): ModLine => ({
          label: m.label, value: m.mod, famille: 'jet', ref: RULE_REF['exposition-hydrique'],
        })),
      },
    })),
  });
  return bande ? [bande] : [];
}

export function openWaterExposure(get: Get, set: SetFn, heroes: readonly Combatant[], e: { mode: WaterExposureMode; source?: string }): void {
  const steps = etapesDExpositionHydrique(get, heroes, e, 'expositionHydrique');
  if (steps.length) openSequence(get, set, { title: t('eff.titreDeLEau'), icon: 'voyage/vague', purpose: 'test', steps });
}

export const MALADIE_DE_L_EAU = 'maladie-hydrique';

/** La table des maladies transmises par l'eau. MSRC 54 l.43-55 */
export const tableDesMaladiesDeLEau = memoParIdentite((cat: Catalogue): ReadonlyMap<string, TableStepDef> => {
  const diseases = cat['water-exposure.json']?.diseases;
  if (!diseases) return new Map();
  return new Map([[MALADIE_DE_L_EAU, {
    label: t('eff.maladieDeLEau'),
    die: deDeLaTableTiree(diseases),
    rows: diseases.entries.map(({ min, max, disease }) => ({ id: disease, min, max })),
    lines: (die) => [refLabel('maladies', { id: findTableEntry(diseases.entries, die).disease }, undefined, cat)],
    entryCategory: 'maladies',
  }]]);
});

/** Le tirage `rang` de la maladie que `hero` tient de l'eau, au modificateur `mod`. MSRC 54 l.41-55 */
const etapeDeMaladieDeLEau = (hero: Combatant, exposition: string, mod: number, rang: number, cat: Catalogue): BuiltCascadeStep => garanti(tableStep({
  id: `${exposition}-maladie-${rang}`, kind: MALADIE_DE_L_EAU, actorId: hero.id, icon: 'medical/infection', label: t('eff.maladieDeLEau'),
  table: { tableId: MALADIE_DE_L_EAU, clamp: 'plage', ...(mod ? { mod } : {}) },
  stake: combatStakeRef('exposition-a-l-eau', undefined, cat), meta: { exposition, mod, rang },
}), exposition, 'tirage de la maladie de l’eau');

// MSRC 54 l.41
export const appliquerLExpositionHydrique = bandeDeNuit((get, _set, bande, { id, result }, hero) => {
  if (!result || result.success) return;
  const cat = get().catalogue;
  const mod = waterExposureDe(cat).modDuJetParDRNegatif * Math.max(0, -result.sl);
  return { insert: [etapeDeMaladieDeLEau(hero, `${bande.id}-${id}`, mod, 0, cat)] };
});

/** La maladie tirée : retirée quand la rangée ne prend qu'un blessé, contractée sinon. MSRC 54 l.41-55 */
export const appliquerLaMaladieDeLEau: CascadeApplier = (get, set, step, hero) => {
  if (!hero || !step.table?.result) return;
  const cat = get().catalogue;
  const { id: maladie } = step.table.result;
  if (seRetire(hero, maladie, cat)) return { insert: [etapeDeMaladieDeLEau(hero, garanti(step.meta?.exposition, step.id, 'tirage de la maladie'), garanti(step.meta?.mod, step.id, 'modificateur du tirage'), garanti(step.meta?.rang, step.id, 'rang de l’étape') + 1, cat)] };
  const jour = dayIndex(get().gameTime);
  const sans = expositionSansObjet(hero, maladie, jour, cat);
  return { applique: sans ? [entreeDeSansObjet(nomDe(hero), sans)] : avecLesDus(get, set, (ouvrir) => applyContraction(hero, maladie, false, ouvrir, jour, undefined, cat)) };
};
