/**
 * Le dé de surmenage d'un lancement (`domains.surmenage`) : au-delà de la franchise, chaque DR de Surincantation dépensé
 * donne 1 % de risque ; le d100 se jette après le Sort, et son issue se joue sur le lanceur. HEPG 39 l.13-17
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { lierLesTirages } from '../engine/flowCore';
import { domaineDuLancement } from '../engine/grimoire';
import { franchiseDuSurmenage } from '../engine/surmenage';
import { isDoubleRoll } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { runCombatFlow } from './combat/triggeredTest';
import { drainPendingLog, revealPurpose } from './combatEffects';
import { porteurParId } from './monde/combatants';
import type { Set } from './flowTypes';
import { pushDie } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Pousse le dé de surmenage de `lanceur` pour `depenses` DR de Surincantation à `spell`, au-delà de sa franchise. */
export function risquerLeSurmenage(set: Set, lanceur: Combatant, spell: SpellData, depenses: number, cat: Catalogue): void {
  const domaine = domaineDuLancement(lanceur, spell, cat);
  const chance = depenses - franchiseDuSurmenage(lanceur, domaine, cat);
  if (domaine === undefined || chance <= 0) return;
  pushDie(set, {
    id: `surmenage-${lanceur.id}`, kind: 'surmenage', actorId: lanceur.id, icon: 'magie/puissance', spec: { n: 1, sides: 100 },
    label: t('sort.surmenage', { chance }), meta: { domaineDuSurmenage: domaine, chanceDeSurmenage: chance },
  }, revealPurpose('sequence', false));
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['surmenage'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    surmenage: (get, set, step) => {
      const jet = step.de?.result?.total;
      if (jet === undefined || jet > garanti(step.meta?.chanceDeSurmenage, step.id, 'chance de surmenage')) return;
      const id = garanti(step.meta?.domaineDuSurmenage, step.id, 'Domaine du surmenage');
      const surmenage = garanti(entreeDe('domains', id, catalogueDu(get()))?.surmenage, id, 'surmenage du Domaine');
      const lanceur = garanti(porteurParId(get(), garanti(step.actorId, step.id, 'lanceur')), step.id, 'lanceur surmené');
      const label = t('sort.surmene');
      runCombatFlow(
        { get, set, target: lanceur, caster: lanceur, label, opsCtx: { auteurId: lanceur.id, label, source: { kind: 'domaine', id } } },
        isDoubleRoll(jet) ? surmenage.definitif : lierLesTirages(surmenage.temporaire, () => jet),
      );
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
