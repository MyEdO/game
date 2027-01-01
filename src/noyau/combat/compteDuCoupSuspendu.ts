/**
 * LE COMPTE d'un coup suspendu, PUR : arme, Projectile magique ou touche sans jet propre, relu sur la cible intacte. Lu par
 * l'application (`combat/`) et par la décision de l'automate (`combatAuto`, module feuille qui n'importe rien de
 * `combat/`).
 */
import { apresDeviations, compteDuCoup, sansLesCritiquesIgnores } from '../../engine/toucheResolue';
import { blessuresApresAbsorption, localisationRelanceeDe, type CompteDuCoup } from '../../engine/combat';
import { critiquesDuCoup, estUnCoupCritique, jeuDeCritique, type CauseCoupCritique } from '../../engine/critical';
import { evaluateMissile } from '../../engine/testDeMagie';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import type { CoupSuspendu } from '../pendings/critique';
import type { SauvegardeSuite, ToucheDeProjectile } from '../pendings/coup';

/** Cause du Coup Critique d'une touche de Projectile. LDB 46 l.30. */
export const causeDuProjectile = (t: Pick<ToucheDeProjectile, 'critWound'>): CauseCoupCritique | null => (t.critWound ? 'incantation-critique' : null);

/** Le compte d'une touche de Projectile sur la cible après `n` Déviations, ses Blessures relues à PA−n à sa
 *  Localisation : LDB 63 l.30, l.32 ; LDB 18 l.53 ; LDB 63 l.76. */
function compterLesCritiquesDuProjectile(touche: ToucheDeProjectile, caster: Combatant, cible: Combatant, n: number, cat: Catalogue, usee: boolean): CompteDuCoup {
  const { mres, spell, overcastDamageSteps } = touche;
  // CRB 070 l.15+31
  const relancee = jeuDeCritique(false, cat) === 'crb' ? undefined : localisationRelanceeDe({ hit: !!mres.hit, critLocation: touche.critLocation });
  const relance = relancee !== undefined;
  const loc = relancee ?? mres.location ?? 'corps';
  const aPleinesPA = (): number => evaluateMissile(caster, cible, spell, mres, loc, overcastDamageSteps, cat).woundsLost ?? 0;
  let blessures = relance && !mres.degatsTransferes ? aPleinesPA() : (mres.woundsLost ?? 0);
  if ((n !== 0 || relance) && !mres.degatsTransferes) {
    const devie = apresDeviations(cible, loc, n, { casse: relance, usee }, cat);
    const recalculees = evaluateMissile(caster, devie, spell, mres, loc, overcastDamageSteps, cat).woundsLost ?? 0;
    blessures += Math.max(0, recalculees - aPleinesPA());
  }
  blessures = blessuresApresAbsorption(blessures, touche);
  const compte = critiquesDuCoup(cible, {
    coupCritique: causeDuProjectile(touche), prise: true, current: cible.wounds.current, touche: true, relance, blessures,
  }, undefined, cat);
  const devie = apresDeviations(cible, loc, n, { usee }, cat);
  return {
    compte: sansLesCritiquesIgnores(compte, mres.roll ?? 0, () => ({ cible: devie, lieu: loc }), cat),
    lieu: loc, coupCritique: compte.critiques.some((c) => estUnCoupCritique(c.origine)),
  };
}

/** Le compte d'un coup suspendu après `n` Déviations, relu sur la cible intacte : arme, Projectile, ou touche sans jet propre,
 *  sans `attaquant` quand elle n'a pas d'auteur (MDG 68 l.20 ; MDG 56 l.155-158). Sous `usee`, chacune a usé sa pièce (`apresDeviations`). */
export function recompteurDuCoup(attaquant: Combatant | undefined, cible: Combatant, coup: CoupSuspendu, cat: Catalogue): (n: number, usee?: boolean) => CompteDuCoup {
  const touche = coup.mode === 'sansJet' ? coup.sansJet : coup;
  return touche.mode === 'melee'
    ? (n, usee) => compteDuCoup(touche.res, touche.weapon, attaquant, cible, n, cat, usee)
    : (n, usee = false) => compterLesCritiquesDuProjectile(touche.touche, garanti(attaquant, cible.id, 'lanceur du Projectile magique'), cible, n, cat, usee);
}

/** Le compte de l'attaque `suite` arrêtée avant ses Dégâts ; `null` d'un sort ou d'une manœuvre, dont les dés restent à lancer. */
export const compteAvantLesDegats = (assaillant: Combatant, cible: Combatant, suite: SauvegardeSuite, cat: Catalogue): CompteDuCoup['compte'] | null =>
  (suite.mode === 'sort' || suite.mode === 'manoeuvre' ? null : recompteurDuCoup(assaillant, cible, suite, cat)(0).compte);
