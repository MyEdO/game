/** LES MOTS D'UN COMBATTANT AU SURVOL : son nom, son état, et ce que lui ferait le geste armé. */
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import {
  activeCombatant, apercuSurLaCible, chancesDuCoupVise, hoverTargeting, nomEnVue, porteurEnVue, porteurParId, pourcentDit,
} from '../noyau/index';
import type { EtatPourLaProjection } from './formesDeLaProjection';

/** Ce que dit un combattant `id` au survol : son nom, ses Blessures en vue, et ce que l'attaque armée fait de lui s'il est
 *  `vise` : ses chances, celles de sa fenêtre (`chancesDuCoupVise`), et ses Dégâts avant le dé ; sous une bordée, son bord et
 *  sa portée. */
export function motsDuCombattant(etat: EtatPourLaProjection, id: string, vise: boolean): string | null {
  const c = porteurEnVue(etat, id) ? porteurParId(etat, id) : null, nom = nomEnVue(etat, id);
  if (!c || !nom) return nom;
  const chances = vise ? chancesDuCoupVise(etat, id) : null, attaque = chances && apercuSurLaCible(() => etat, id);
  const actif = vise && etat.battle?.action === 'bordee' ? activeCombatant(etat.battle) : undefined;
  const bordee = actif && hoverTargeting(() => etat, actif, c);
  return [
    nom,
    ...(c.wounds.max > 0 ? [`${t('ecran.jauge.blessures')} ${t('ecran.jauge', { courant: Math.max(0, c.wounds.current), max: c.wounds.max })}`] : []),
    ...(chances && attaque ? [t('ecran.enScene.chances', { chances: pourcentDit(chances) }), `${t('ecran.degats')} ${avecSigne(attaque.dmg)}`] : []),
    ...(bordee?.kind === 'ok' ? [bordee.title] : []),
  ].join(t('ecran.separateur'));
}
