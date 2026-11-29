/**
 * Le Marchandage d'une cargaison, au port et à la halle : l'opposition du marchand figée à l'ouverture de l'étape,
 * l'issue de l'étape jetée et le prix qu'elle fait. MSRC 13 l.127, l.158 ; MDG 15 l.335, l.385 ; LDB 59 l.43.
 */
import { variationDuNegoce, type SensDuPrix } from '../engine/bargain';
import { hasBargainBonus } from '../engine/combatFeatures/dispatch';
import { faitDePrix, type Applique, type FaitDePrix } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { estJete, hydrateTR, type TestResult, type VainqueurOppose } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { resoudreOppositionDeCascade, stepOpposedFreeze } from './cascade';
import type { Jeu } from './etat';
import { actorIn } from './monde/combatants';
import type { CascadeStep, OpposedFreeze } from './pendings';

/** L'opposition du marchand, à l'achat, ou de l'acheteur, à la vente, figée à l'ouverture de l'étape : son jet `aT`,
 *  et `drDuGroupe` ajouté au DR du groupe. MSRC 13 l.127, l.158 ; MDG 15 l.385-397 */
export function oppositionDuMarchand(aT: TestResult, sens: SensDuPrix, drDuGroupe = 0): OpposedFreeze {
  return {
    aT,
    attackerName: t(sens === 'achat' ? 'cargo.leMarchand' : 'cargo.lAcheteur'),
    test: { skill: { id: 'marchandage' } },
    difficulty: 'intermediaire',
    ...(drDuGroupe ? { bonusSL: drDuGroupe } : {}),
  };
}

/** L'issue d'un Marchandage de cargaison : la variation signée du prix, le marchandeur du groupe (`null` sans
 *  marchandeur) et la ligne qui la dit. */
export interface IssueDuNegoce {
  pct: number;
  negociateur: Combatant | null;
  ligne: PlayerText;
}

const VAINQUEUR_DU_GROUPE: Readonly<Record<VainqueurOppose, VainqueurOppose>> = { attaquant: 'defenseur', defenseur: 'attaquant', egalite: 'egalite' };

/** L'issue du Marchandage de l'étape jetée `step`, le groupe défendant contre le jet figé de son `meta.opposed` ;
 *  `marchandNegociateur` : le marchand porte le Talent Négociateur ; `vendeur` : le fragment du DR de camp. LDB 12
 *  l.160 ; MSRC 13 l.127, l.158 */
export function issueDuNegoce(s: Jeu, step: CascadeStep, sens: SensDuPrix, marchandNegociateur: boolean, vendeur: PlayerText | '' = ''): IssueDuNegoce {
  const jet = garanti(estJete(step.result) ? step.result : undefined, step.id, 'jet du Marchandage');
  const fige = garanti(stepOpposedFreeze(step), step.id, 'opposition figée du Marchandage');
  const acteur = garanti(step.actorId ? actorIn(s, step.actorId) : undefined, step.actorId, 'marchandeur du groupe');
  const opp = resoudreOppositionDeCascade(hydrateTR({ ...jet, base: step.base }), fige, step.base);
  const pct = variationDuNegoce({ winner: VAINQUEUR_DU_GROUPE[opp.winner], netSL: opp.netSL }, sens, { joueur: hasBargainBonus(acteur), marchand: marchandNegociateur });
  const effet = sens === 'achat'
    ? pct === 0 ? t('port.priceUnchanged') : pct < 0 ? t('port.discount', { pct: -pct }) : t('port.surcharge', { pct })
    : pct === 0 ? t('port.noEffect') : t('port.pctPlain', { pct: `${pct > 0 ? '+' : ''}${pct}` });
  return { pct, negociateur: acteur, ligne: t('port.bargainLine', { name: nomDe(acteur), roll: jet.roll, opp: fige.aT.roll, seller: vendeur, issue: effet }) };
}

/** L'issue sans marchandeur dans le groupe : le prix tel quel, dit par `ligne`. */
export const sansMarchandeur = (ligne: PlayerText): IssueDuNegoce => ({ pct: 0, negociateur: null, ligne });

/** Le prix qu'un négoce conclu a fait dans le sens `sens` : aucun sans marchandeur, ni pour une variation nulle. */
export const faitsDuNegoce = (issue: IssueDuNegoce, sens: SensDuPrix): FaitDePrix[] =>
  (issue.negociateur && issue.pct ? [faitDePrix(issue.negociateur, issue.pct, sens)] : []);

/** Le dénouement d'un négoce, que son annonce prévoit et que son application écrit : son `applique`, et hors refus ce
 *  que l'application écrit. */
export type DecisionDuNegoce<T> = { applique: Applique } & ({ refus: true } | ({ refus: false } & T));

/** Le dénouement refusé, dit par `lignes` : rien n'est prévu ni appliqué. */
export const refusDuNegoce = (lignes: EntreeDuJournal[]): { refus: true; applique: Applique } => ({ refus: true, applique: { lignes, faits: [] } });
