/** « Tenir les comptes » (`marche-tenir-comptes`) : ce que l'acheteur s'offre à son Statut, et au-dessus. LDB 59 l.11 */
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { applyActiveEffect } from '../engine/effetsActifs';
import { effetActif } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { nomDe } from '../engine/nom';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { statusBudgetBrass } from '../engine/money';
import { actorStatus } from '../engine/social';
import { easeDifficulty } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../engine/types';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';

/** L'achat au-dessus de son Statut que l'acheteur a fait dans la journée. LDB 59 l.11 */
const EFFET_DE_L_ACHAT_DU_JOUR = 'achat-du-jour';

/** Le prix que couvre le Statut de `h`, en sous de cuivre. LDB 59 l.11 */
const budgetDe = (h: Combatant, cat: Catalogue): number => {
  const { tier, standing } = actorStatus(h, cat);
  return statusBudgetBrass(tier, standing);
};

/** Celui dont se lit le Statut : le payeur, sinon le plus haut Statut des porteurs qui cotisent. MyEdO/game#5307 */
export const acheteurDe = ({ payeur, porteurs }: { payeur: Combatant | null; porteurs: readonly Combatant[] }, cat: Catalogue): Combatant | undefined =>
  payeur ?? porteurs.reduce<Combatant | undefined>((haut, h) => (haut && budgetDe(haut, cat) >= budgetDe(h, cat) ? haut : h), undefined);

/** Le prix listé `sous` tient-il dans le Statut de l'`acheteur` ? LDB 59 l.11 */
export const auStatutDe = (acheteur: Combatant | undefined, sous: number, cat: Catalogue): boolean =>
  !!acheteur && sous > 0 && sous <= budgetDe(acheteur, cat);

/** La Difficulté du Marchandage d'un objet au prix listé `sous` : un cran de plus chaque fois que ce prix dépasse encore le
 *  Statut de l'`acheteur` multiplié par la règle `marche-tenir-comptes-cran`, `marche-tenir-comptes-crans-max` au plus. LDB 59 l.11 ; MyEdO/game#8017 */
export function difficulteAuDessusDuStatut(acheteur: Combatant, sous: number, cat: Catalogue): Difficulty {
  const facteur = regle('marche-tenir-comptes-cran', cat);
  const auPlus = regle('marche-tenir-comptes-crans-max', cat);
  let crans = 0;
  for (let seuil = Math.max(1, budgetDe(acheteur, cat)) * facteur; sous > seuil && crans < auPlus; seuil *= facteur) crans++;
  return easeDifficulty(DIFFICULTE_PAR_DEFAUT, -crans);
}

/** Ce qui refuse à l'`acheteur` les `n` unités d'un panier au-dessus de son Statut : une par jour, sur un Marchandage gagné
 *  (`gagne`). LDB 59 l.11 ; MyEdO/game#8017 */
export function refusAuDessusDuStatut(acheteur: Combatant | undefined, n: number, gagne: boolean): RaisonDuRefus | null {
  if (!acheteur || !n) return null;
  const qui = nomDe(acheteur);
  if (n > 1 || effetActif(acheteur, EFFET_DE_L_ACHAT_DU_JOUR)) return { motif: 'unAchatAuDessusDuStatut', qui };
  return gagne ? null : { motif: 'marchandageAuDessusDuStatut', qui };
}

/** `h`, son achat au-dessus de son Statut compté jusqu'à la fin du jour de `gameTime` ; ce que l'effet dit va dans `a`. LDB 59 l.11 */
export function avecLAchatDuJour(h: Combatant, gameTime: number, a: Applique, cat: Catalogue): Combatant {
  const acheteur = structuredClone(h);
  applyActiveEffect(acheteur, {
    label: t('mf.achatDuJour'), effectId: EFFET_DE_L_ACHAT_DU_JOUR, bonus: 0,
    duration: { scale: 'clock', until: (dayIndex(gameTime) + 1) * MINUTES_PER_DAY },
  }, a, cat);
  return acheteur;
}
