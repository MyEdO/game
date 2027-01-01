/** Le camp : campeurs, exposition, privations, marche forcée et pourvoi. */
import { type Ciel } from '../engine/ciel';
import type { IconId } from '../data/schemas/icons';
import type { Combatant, EffectSource } from '../engine/types';
import { type EntreeDuJournal } from '../engine/journal';
import { infectionsActives } from '../engine/cycleDesMaladies';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { issueDeTest } from '../engine/issueDeTest';
import { testDeLInfection } from './entretien/tests';
import { fixerLEcheanceDExposition, heaviestPossession } from '../engine/exposure';
import { testDeRegle } from '../engine/reglesChiffrees';
import { type NightRowApplier, bandeDeNuit, nextExposureWave } from './nightBands';
import { monoStep, choiceStep } from './rollSeam';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { type BuiltCascadeStep } from './stepBrand';
import type { CascadeStep } from './pendings/cascade';
import { appliquerLeTestDePrivation, type Besoin} from '../engine/provisions';
import { entreeOfferteDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { jouerDesOps } from './effets/ops';
import { appliquerLEchecDePrivation } from './echecDePrivation';
import { appliquerLEchecDExposition } from './echecDExposition';
import { cielSubiPar } from './meteoDuLieu';
import type { Get, Set } from './flowTypes';
import { dataLabel } from '../data/schemas/dataLabel';
import { t, type MsgKey } from '../i18n';
import { SKILL_RESISTANCE } from './nuitAuCamp';
import { garanti } from '../lib/garanti';

/** L'applier commun des routes d'Exposition (`EXPOSURE_BAND_KINDS`). LDB 18 l.328-332 */
export const appliquerLExposition = bandeDeNuit((get, set, band, row, hero) => {
  if (hero.dead) return;
  const volet = band.meta?.kind;
  const kind = garanti(volet === 'froid' || volet === 'chaleur' ? volet : undefined, band.id, 'volet de l’Exposition');
  fixerLEcheanceDExposition(hero, get().gameTime, get().catalogue);
  if (row.result!.success) return { applique: [] };
  const issue = issueDeTest(row.result!, { requis: 0 }, get().catalogue);
  // LDB 18 l.330
  const heavy = kind === 'chaleur' && entreeOfferteDe('stakes', 'exposition-delestage', get().catalogue) ? heaviestPossession(hero, get().catalogue) : undefined;
  const drop = heavy ? choiceStep({
    id: `${band.id}-${row.id}-drop`, kind: 'exposition-delestage', actorId: hero.id, icon: 'objet/divers',
    label: t('step.possessionLourde'),
    options: [{ key: 'jeter', label: t('opt.jeter', { quoi: heavy.label }) }, { key: 'garder', label: t('opt.garderPaquetage') }],
    defaultChoice: 'garder', // consommé par `runCascadeImmediate` (repos multi-jours)
    meta: { issue, ...(band.meta?.temperature ? { temperature: band.meta.temperature } : {}) },
  }) : undefined;
  if (heavy && drop) {
    return { applique: [], insert: [drop] };
  }
  // L'horloge est déjà à l'aube. CRB 037 l.55-59 et #6164 c.7652158286.
  const vagues = band.meta?.waves ?? 1;
  const restantes = vagues - (band.meta?.wave ?? 0) - 1;
  const ecoulees = band.kind === 'exposition-nocturne' && vagues > 1 ? Math.round(8 * 60 * restantes / vagues) : 0;
  return appliquerLEchecDExposition(get, set, hero, kind, band.meta?.temperature, issue, ecoulees);
}, (get, _set, band, _ctx, suites) => suitesPuisVague(get, band, suites));

/** La rangée de la bande de Faim ou de Soif : le Test réussi, ou l'échec et son dé (`appliquerLEchecDePrivation`). LDB 18 l.336-340 */
export function denouerLaPrivationDeLaNuit(besoin: Besoin): NightRowApplier {
  return (get, set, _band, row, hero) => (row.result!.success
    ? { applique: appliquerLeTestDePrivation(hero, besoin, true, null, get().catalogue, crochetsDeBlessure(get, set).onPerteHorsCoup).log }
    : appliquerLEchecDePrivation(get, set, hero, besoin));
}

/** Les étapes `suites` qu'ouvre un échec d'Exposition (délestage, dé de la défaillance), puis la vague suivante de `band` :
 *  elle se construit après elles, la dernière la déclenche (`meta.nextWaveOf`). */
export function suitesPuisVague(get: Get, band: CascadeStep | undefined, suites: readonly BuiltCascadeStep[]): BuiltCascadeStep[] {
  if (!band) return [...suites];
  if (!suites.length) return nextExposureWave(get, band);
  const last = suites[suites.length - 1];
  last.meta = { ...last.meta, nextWaveOf: String(band.id) };
  return [...suites];
}

/** Les ops `ops` de `source` (une maladie, l'origine d'un symptôme octroyé, une règle), jouées à son porteur `hero` : elle est l'entité
 *  SOURCE de ce qu'elles infligent. */
export function opsDeLaSource(get: Get, set: Set, hero: Combatant, ops: readonly GameOp[], source: EffectSource | undefined,
  ctx: Pick<OpsCtx, 'location' | 'issue' | 'onTempsDeMaladie'>): EntreeDuJournal[] {
  const { forgerUnId, catalogue } = get();
  return jouerDesOps(get, set, hero, ops, { idNeuf: forgerUnId, auteurId: null, ...(source ? { source } : {}), catalogue, ...ctx });
}

/** Icône d'étape de cascade par `kind` de Test d'entretien différé. */
export const UPKEEP_STEP_ICON: Record<string, IconId> = {
  'plaie-ouverte': 'medical/infection', 'infection-plaie': 'medical/infection',
  faim: 'repos/repas-fait-maison', 'maladie-test-quotidien': 'medical/infection', 'maladie-perte-localisee': 'medical/infection',
  'localisation-de-maladie': 'medical/infection', 'maladie-persistance': 'medical/infection',
  'maladie-fin-de-duree': 'medical/infection', 'maladie-epreuve-tiree': 'medical/infection', 'maladie-fin-de-symptome': 'medical/infection', 'protection-du-soignant': 'medical/infection',
  'convalescence-fracture': 'medical/bequille', contagion: 'medical/infection', 'risque-de-contagion': 'medical/infection', recuperation: 'repos/lit', cauchemar: 'creature/hurlement', 'extenue-tenace': 'repos/lit',
  'animal-neglige': 'voyage/en-selle', 'soin-des-animaux': 'voyage/en-selle',
};

/** La table des suites de la bête négligée (`tables.json`). AA 66 l.9 */
export const ANIMAL_NEGLIGE_SUITE = 'animal-neglige-suite';
/** La table des voleurs de la chambre commune (`tables.json`), et la règle qui l'ouvre. LDB 66 l.26 */
export const VOLEURS = 'voleurs-de-la-chambre-commune';
/** Le libellé et l'icône de l'étape de chaque table de la nuit (`tirerLaTableDeLaNuit`). */
export const TABLES_DE_LA_NUIT = {
  [ANIMAL_NEGLIGE_SUITE]: { label: 'step.animalNegligeSuite', icon: 'voyage/en-selle' },
  [VOLEURS]: { label: 'step.voleursDeLaChambreCommune', icon: 'ressource/bourse' },
} as const satisfies Record<string, { label: MsgKey; icon: IconId }>;

/** Le Test de marche forcée du marcheur `h` (`testDeRegle`) sous le `ciel` qu'il subit (`cielSubiPar`), étape de
 *  nuit. LDB 51 l.195 ; EDOC 052 l.33 */
export function etapeDeMarcheForcee(h: Combatant, ciel: Ciel | undefined, cat: Catalogue): BuiltCascadeStep | undefined {
  const test = testDeRegle('temps-de-voyage', 'marche-forcee', cat);
  return monoStep({ id: `march-${h.id}`, kind: 'marche-forcee', actor: h, label: dataLabel(test.label), icon: 'voyage/a-pied',
    difficulty: test.difficulty, stake: stakeRef('nuit', 'marche-forcee', undefined, cat), ligne: { test: { skill: test.skill, contexte: 'marcheForcee' }, ciel } }, cat);
}

/** Les Tests de marche forcée des marcheurs `ids` encore en vie du groupe. LDB 51 l.195 */
export const etapesDeLaMarche = (get: Get, ids: readonly string[]): BuiltCascadeStep[] =>
  get().party.flatMap((h) => (ids.includes(h.id) && !h.dead ? etapeDeMarcheForcee(h, cielSubiPar(get(), h.id), get().catalogue) ?? [] : []));

export function lendemainDeLInfection(hero: Combatant, jour: number, fin: number, cat: Catalogue): BuiltCascadeStep[] {
  if (!(jour < fin) || hero.dead || !infectionsActives(hero, cat)) return [];
  const spec = testDeLInfection(hero, fin, cat);
  const etape = monoStep({
    id: `infection-${hero.id}-j${jour + 1}`, kind: spec.kind, actor: hero, label: spec.label,
    icon: 'medical/infection', rollLabel: SKILL_RESISTANCE(cat), difficulty: spec.difficulty,
    stake: stakeRef('nuit', spec.kind, undefined, cat), ligne: { test: spec.test },
    meta: { ...spec.meta, day: jour + 1 },
  }, cat);
  return etape ? [etape] : [];
}
