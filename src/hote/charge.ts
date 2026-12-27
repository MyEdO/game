/** LA CHARGE D'UN MEMBRE À L'ÉCRAN (MyEdO/game#7875) : ce qu'il porte, sa limite, et ce que la dépasser lui coûte. LDB 61 l.5, l.35-40 ; CRB 085 l.38-43 */
import {
  chargeSurLeMouvement,
  encumbrancePenalties,
  maxEncumbrance,
  palierDEncombrement,
  totalEncumbrance,
  type Catalogue,
  type Combatant,
} from '../noyau/index';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';

/** `cout` : ce que sa charge lui coûte à présent, `null` sans rien ; `bulle` : ce coût, ou celui du premier palier ; `immobile` : elle l'empêche d'avancer. */
export interface ChargeDuMembre { porte: number; limite: number; cout: string | null; bulle: string; immobile: boolean }

/** Ce que coûte le palier `p`, qui ôte `mouvement` au Mouvement. */
const cout = ({ immobile, agilityPenalty, travelFatigue }: ReturnType<typeof encumbrancePenalties>, mouvement: number): string => [
  ...(immobile ? [t('ecran.charge.immobile')] : mouvement ? [t('ecran.charge.mouvement', { valeur: avecSigne(mouvement) })] : []),
  t('ecran.charge.agilite', { valeur: avecSigne(agilityPenalty) }),
  ...(immobile ? [] : [t('ecran.charge.fatigue', { valeur: avecSigne(travelFatigue) })]),
].join(', ');

/** La charge de `c`. */
export function chargeDuMembre(c: Combatant, cat: Catalogue): ChargeDuMembre {
  const limite = maxEncumbrance(c, cat), palier = encumbrancePenalties(c, cat), premier = palierDEncombrement(1, cat);
  const paye = palier.tier === 0 ? null : cout(palier, chargeSurLeMouvement(c, cat));
  return { porte: totalEncumbrance(c, cat), limite, cout: paye, bulle: paye ?? t('ecran.charge.auDela', { limite, cout: cout(premier, -(premier.movePenalty ?? 0)) }), immobile: palier.immobile };
}
