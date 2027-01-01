/**
 * Le dé de surmenage d'un lancement (`domains.surmenage`) : au-delà de la franchise, chaque DR de Surincantation dépensé
 * donne 1 % de risque ; le d100 se jette après le Sort, et son issue se joue sur le lanceur. HEPG 39 l.13-17
 */
import { lierLesTirages } from '../engine/tiragesDeFlow';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { consommerLaRelance, relanceGratuite } from '../engine/activeFlags';
import { catalogueDu } from '../engine/catalogueDu';
import { finDEffet } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { domaineDuLancement } from '../engine/grimoire';
import { chanceDeSurmenage } from '../engine/surmenage';
import { relanceTenueDe } from '../engine/relanceTenue';
import { isDoubleRoll } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { runCombatFlow } from './combat/triggeredTest';
import { drainPendingLog, revealPurpose } from './effets/journal';
import { porteurParId } from './monde/combatants';
import type { Get, Set } from './flowTypes';
import type { CascadeStep } from './pendings/cascade';
import { choiceStep, type ChoiceSpec } from './rollSeam';
import { dieStep, pushDie, type DieStepSpec } from './etapesSansTest';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Pousse le dé de surmenage de `lanceur` pour `depenses` DR de Surincantation à `spell`, au-delà de sa franchise. */
export function risquerLeSurmenage(set: Set, lanceur: Combatant, spell: SpellData, depenses: number, cat: Catalogue): void {
  const domaine = domaineDuLancement(lanceur, spell, cat);
  const chance = chanceDeSurmenage(lanceur, domaine, depenses, cat);
  if (domaine === undefined || !chance) return;
  pushDie(set, deDuSurmenage(lanceur, domaine, chance, `surmenage-${lanceur.id}`), revealPurpose('sequence', false));
}

const deDuSurmenage = (lanceur: Combatant, domaine: string, chance: number, id: string): DieStepSpec => ({
  id, kind: 'surmenage', actorId: lanceur.id, icon: 'magie/puissance', spec: { n: 1, sides: 100 },
  label: t('sort.surmenage', { chance }), meta: { domaineDuSurmenage: domaine, chanceDeSurmenage: chance },
});

/** Le choix de relancer un tirage du lancer d'un Sort de `domaine`, quand une relance gratuite de `lanceur` le sert, ou celle
 *  qu'il garde sur ses Imparfaites (`relanceTenueDe`) ; `undefined` sinon. HEPG 40 l.9-13 ; TT 11 l.294 */
export function choixDeRelance(lanceur: Combatant, domaine: string | undefined, spec: Pick<ChoiceSpec, 'id' | 'kind' | 'meta' | 'incantationImparfaite'> & { tirage: PlayerText }, cat: Catalogue): BuiltCascadeStep | undefined {
  const { tirage, ...etape } = spec;
  const rune = domaine === undefined ? undefined : relanceGratuite(lanceur, undefined, true, { domaine }, cat);
  const relance = (spec.kind === 'imparfaiteARelancer' ? relanceTenueDe(lanceur, 'imparfaite', undefined, cat)?.label : undefined) ?? (rune?.domainesDeRelance && dataLabel(rune.label));
  return relance === undefined ? undefined : choiceStep({
    ...etape, actorId: lanceur.id, icon: 'magie/puissance', label: t('step.tirageARelancer', { tirage, relance }),
    options: [{ key: 'relancer', label: t('step.tirageARelancer.relancer') }, { key: 'garder', label: t('step.tirageARelancer.garder') }], defaultChoice: 'relancer',
  });
}

const lanceurDuDe = (get: Get, step: CascadeStep): Combatant => garanti(porteurParId(get(), garanti(step.actorId, step.id, 'lanceur')), step.id, 'lanceur surmené');

/** Joue sur `lanceur` le surmenage que donne le dé `jet`. HEPG 39 l.17 */
function surmener(get: Get, set: Set, step: CascadeStep, lanceur: Combatant, jet: number): Applique {
  const id = garanti(step.meta?.domaineDuSurmenage, step.id, 'Domaine du surmenage');
  const surmenage = garanti(entreeDe('domains', id, catalogueDu(get()))?.surmenage, id, 'surmenage du Domaine');
  const label = t('sort.surmene');
  runCombatFlow(
    { get, set, target: lanceur, caster: lanceur, label, opsCtx: { auteurId: lanceur.id, label, source: { kind: 'domaine', id } } },
    isDoubleRoll(jet) ? surmenage.definitif : lierLesTirages(surmenage.temporaire, () => jet),
  );
  return drainPendingLog(get, set).map((e) => e.entree);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['surmenage', 'surmenageARelancer'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    surmenage: (get, set, step) => {
      const jet = step.de?.result?.total;
      if (jet === undefined || jet > garanti(step.meta?.chanceDeSurmenage, step.id, 'chance de surmenage')) return;
      const lanceur = lanceurDuDe(get, step);
      const choix = choixDeRelance(lanceur, garanti(step.meta?.domaineDuSurmenage, step.id, 'Domaine du surmenage'), {
        id: `${step.id}-relance`, kind: 'surmenageARelancer', tirage: garanti(step.label, step.id, 'libellé du tirage'), meta: { ...step.meta, jetDuSurmenage: jet },
      }, catalogueDu(get()));
      return choix ? { applique: [], insert: [choix] } : { applique: surmener(get, set, step, lanceur, jet) };
    },
    surmenageARelancer: (get, set, step) => {
      const lanceur = lanceurDuDe(get, step);
      const domaine = garanti(step.meta?.domaineDuSurmenage, step.id, 'Domaine du surmenage');
      if (step.chosen !== 'relancer') return { applique: surmener(get, set, step, lanceur, garanti(step.meta?.jetDuSurmenage, step.id, 'jet de surmenage')) };
      const rune = garanti(relanceGratuite(lanceur, undefined, true, { domaine }, catalogueDu(get())), step.id, 'relance du surmenage');
      const de = dieStep(deDuSurmenage(lanceur, domaine, garanti(step.meta?.chanceDeSurmenage, step.id, 'chance de surmenage'), `${step.id}-de`));
      return { applique: consommerLaRelance(lanceur, rune) ? [finDEffet(lanceur, rune)] : [], insert: de ? [de] : [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
