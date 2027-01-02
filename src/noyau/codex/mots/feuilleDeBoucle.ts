/** Les feuilles que joue la boucle d'une Activité, en mots. */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { refLabel } from '../../../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { stageOutcomeSchema } from '../../../data/schemas/grammaire/mecanique/valeursDOp';
import {
  battleOutcomeScaleSchema,
  battleOutcomeTargetSchema,
  feuilleDeBoucleSchema,
  type FeuilleDeBoucle,
} from '../../../data/schemas/grammaire/resolutionDActivite';
import type { Effect } from '../../../data/schemas/defs-scenes/effets';
import type { Flow } from '../../../engine/flowCore';
import { equipeSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { formatMoney, priceToMoney } from '../../../engine/money';
import { libelleDeDifficulte } from '../../../engine/types';
import { coeurDeLaPartie } from '../../../data/schemas/catalogue/catalogue';
import { t } from '../../../i18n';
import { avecSigne } from '../../../lib/avecSigne';
import { humanizeOp } from '../humanize';
import { assertNever } from './nombres';

/** Un Flow que le Codex dit : celui du monde, ou la branche d'une Activité. */
export type FlowADire = Flow<Effect | FeuilleDeBoucle>;

const TYPES: ReadonlySet<string> = new Set(feuilleDeBoucleSchema.options.map((o) => o.shape.type.value));

/** La feuille est de celles que seule la boucle d'une Activité joue. */
export const estDeBoucle = (e: { type: string }): e is FeuilleDeBoucle => TYPES.has(e.type);

/** La feuille `e` en mots. */
export function feuilleDeBoucleDite(e: FeuilleDeBoucle, cat: Catalogue): string {
  switch (e.type) {
    case 'compterALEtape': return t('codex.boucle.compterALEtape', { issue: libelleDeValeur(stageOutcomeSchema, e.issue) });
    case 'peserSurLaBataille': return t(e.side ? 'codex.boucle.peserSurLArmee' : 'codex.boucle.peserSurLaBataille', {
      montant: avecSigne(e.amount), echelle: e.echelle === 'fixed' ? '' : ` ${libelleDeValeur(battleOutcomeScaleSchema, e.echelle)}`,
      cible: libelleDeValeur(battleOutcomeTargetSchema, e.target), ...(e.side ? { camp: libelleDeValeur(equipeSchema, e.side) } : {}),
    });
    case 'enchainerLesScenes': return t('codex.boucle.enchainerLesScenes', { scenes: e.scenes.map((s) => refLabel('activities', { id: s }, undefined, cat)).join(', ') });
    case 'surLesCreateurs': return t('codex.boucle.surLesCreateurs', { ops: e.ops.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'entrainerLEquipage': return t('codex.boucle.entrainerLEquipage', { prix: formatMoney(priceToMoney(e.prixParMarin)), difficulte: libelleDeDifficulte(e.difficulty, coeurDeLaPartie(cat)) });
    case 'commerceDOpportunite': return t('codex.boucle.commerceDOpportunite');
    case 'cartographierLaMer': return t('codex.boucle.cartographierLaMer');
    case 'entretenirLeNavire': return t('codex.boucle.entretenirLeNavire');
  }
  return assertNever(e);
}
