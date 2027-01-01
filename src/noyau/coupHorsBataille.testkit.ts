/**
 * Le coup encaissé hors bataille (#3892) : le héros du groupe, scène lancée, aucune bataille ; l'assaillant par
 * valeur ; le coup résolu par le moteur aux d100 imposés, puis appliqué par le flux réel `applyAttackResult`.
 */
import { expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc, type EntreesDuBanc } from './banc.testkit';
import { heroDuDuel } from './combatDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { battleRng } from './battleRng';
import { applyAttackResult } from './combat/toucheDuCoup';
import { faitsAuJet } from './combat/deroulementDesCritiques';
import { porteurParId } from './monde/combatants';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { resolveMelee } from '../engine/toucheResolue';
import type { Combatant, Weapon } from '../engine/types';
import type { Scene } from './monde/scene';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { desDe } from '../engine/dice.testkit';
import { PASSE } from './laissezPasser.testkit';

export function catalogueDeCibleInconsciente(regime: 'critique' | 'mort-auto', regles: Composition['regles'] = {}) {
  return catalogueDeTest({ ...livreDe(catalogueDuBanc()), regles: { ...regles, 'combat-cible-inconsciente': regime } });
}

/** Le héros du groupe, `scene` lancée (la scène de fixture, que le noyau n'importe pas), aucune bataille ; l'assaillant,
 *  un combattant par valeur. `catalogue` : le catalogue de la partie du banc, à défaut celui de `ENTREES_DU_BANC`. */
export function horsBataille(scene: Scene, catalogue?: EntreesDuBanc['catalogue']): { banc: Banc; H: Combatant; E: Combatant } {
  const banc = ouvrirLeBanc({ catalogue });
  banc.setState({ party: [heroDuDuel()] });
  banc.getState().lancerLaScene(scene);
  expect(banc.getState().battle).toBeNull();
  return { banc, H: banc.getState().party[0], E: combattantDeTest({ id: 'assaillant', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, label: 'Assaillant' }) };
}

/** Le coup de `attaquant` sur `cible`, résolu par le moteur aux d100 imposés, puis appliqué ; l'arme, celle du héros par défaut. */
export function frapper(banc: Banc, attaquant: Combatant, cible: Combatant, des: number[], arme: Weapon = banc.getState().party[0].weapons[0]) {
  return frapperEnPrevoyant(banc, attaquant, cible, des, arme).res;
}

/** `frapper`, avec les faits que la rangée du jet prévoit (`faitsAuJet`) avant l'application. Hors bataille, l'assaillant
 *  par valeur est celui de la série subie : une étape du coup le relit par son id (`combattantsDeLaSerie`). */
export function frapperEnPrevoyant(banc: Banc, attaquant: Combatant, cible: Combatant, des: number[], arme: Weapon = banc.getState().party[0].weapons[0]) {
  const s = banc.getState();
  if (!s.battle && !s.serieSubie && !porteurParId(s, attaquant.id)) banc.setState({ serieSubie: { assaillant: attaquant, cibleId: cible.id, restantes: 1, avant: cible } });
  imposerLesD100(...des);
  const res = resolveMelee(attaquant, cible, arme, desDe(battleRng()), {}, banc.getState().catalogue);
  const prevu = faitsAuJet(banc.getState(), res, arme, attaquant, cible, undefined, false);
  applyAttackResult(banc.getState, banc.setState, attaquant, cible, arme, res, { suite: { passe: PASSE } });
  return { res, prevu };
}
