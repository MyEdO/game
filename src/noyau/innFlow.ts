/** EDOC 08 l.133, l.151-153 ; MSRC 13 l.180 */
import { positionDuGroupe } from './compagnies';
import { battleRng } from './battleRng';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { activityById } from '../engine/activities';
import { DIFFICULTE_PAR_DEFAUT } from '../engine/types';
import { applyOps, type GameOp } from '../engine/ops';
import { openPartyTest } from './rollSeam';
import { generateTradeRumour } from './landMarketFlow';
import { lieuDuGroupe } from './worldMap';
import { hebergementsDuLieu, refusDuServiceFerme } from './lieuFlow';
import type { Jeu } from './etat';
import { refuserGeste } from './refusVisible';
import { t } from '../i18n';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { type Applique } from '../engine/faits';
import { ligneDeTexte } from '../engine/journal';

const ACTIVITY_ID = 'recueillir-informations';
const INN_GOSSIP_KIND = 'rumeurDAuberge';

export function innGatherInfoMinutes(cat: Catalogue = catalogueDuProcessus()): number {
  return regle('auberge-recueillir-informations-minutes', cat);
}

/** Refus de `recueillirLesRumeurs` : à un lieu de la carte, l'établissement d'hébergement `hebergementId` inconnu
 *  (`hebergementsDuLieu`) ou fermé (`refusDuServiceFerme`) ; `null` : les rumeurs se recueillent. PUR. */
export function refusDesRumeurs(s: Jeu, hebergementId?: string): string | null {
  if (lieuDuGroupe(s) && !hebergementsDuLieu(s).some((svc) => svc.id === hebergementId)) return t('lieu.hebergementInconnu', { service: hebergementId ?? '' });
  return refusDuServiceFerme(s, hebergementId);
}

/** Ouvre le Test de Ragot de l'auberge (activité `recueillir-informations`, contexte `auberge`) ; à un lieu de la
 *  carte, à son établissement d'hébergement `hebergementId`, refusé par `refusDesRumeurs`. Silence attendu si aucun
 *  héros n'a la Compétence (`openRoll` : garde `partyBest` sans candidat, D3). */
export function recueillirLesRumeurs(get: Get, set: Set, hebergementId?: string): void {
  const refus = refusDesRumeurs(get(), hebergementId);
  if (refus) return void refuserGeste(get, set, refus);
  const cat = get().catalogue;
  const def = activityById(ACTIVITY_ID, cat);
  const test = def?.tests?.[0];
  if (!def || !test?.skill) return;
  openPartyTest(get, set, {
    skill: test.skill, assisted: false,
    actionLabel: def.label,
    difficulty: test.difficulty ?? DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('activite', ACTIVITY_ID, undefined, cat),
  }, INN_GOSSIP_KIND, {});
}

export function creerActionsDeLAuberge(get: Get, set: Set) {
  return {
    recueillirLesRumeurs: (hebergementId) => recueillirLesRumeurs(get, set, hebergementId),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [INN_GOSSIP_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [INN_GOSSIP_KIND]: (get, set, step, hero) => {
      const cat = get().catalogue;
      get().avancerLeTemps(innGatherInfoMinutes(cat));
      if (step.result?.success) {
        generateTradeRumour(get, set, positionDuGroupe(get())?.lieu ?? null, battleRng());
        return {};
      }
      const def = activityById(ACTIVITY_ID, cat);
      // EDOC 08 l.153
      const applique: Applique = [ligneDeTexte(t('auberge.rumeurAucune'), { ton: 'echec' })];
      if (def?.failExtenue && hero) {
        const op: GameOp = { op: 'condition', id: { id: 'extenue' }, value: 1 }; // EDOC 08 l.133
        applique.push(...applyOps(hero, [op], {
          idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, catalogue: cat, source: { kind: 'activite', id: ACTIVITY_ID },
        }));
        set({ party: [...get().party] });
      }
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
