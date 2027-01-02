/** La dépense d'un Point de Détermination. */
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { GesteFermable } from '../actionsDuNoyau';
import { actorIn } from '../monde/combatants';
import { refusDeDepenserLaDetermination } from '../determinationDuJet';
import type { Combatant } from '../../engine/types';
import { type Applique, type FaitApplique, entreeDeFait } from '../../engine/faits';
import { type Catalogue, actionDuVerbe, depenseOfferteDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import {
  fenetreDetermination,
  debutDEffet,
  poseDeterminationCanceller,
  raisonRefusDetermination,
  removeActiveEffects,
  syncDerivedConditions,
} from '../../engine/conditions';
import { raisonVerrouEtat, retirerLEtat, soinDeDetermination } from '../../engine/poseDesEtats';
import { stacks } from '../../engine/pionsDEtat';
import { applyHealWounds } from '../../engine/healing';
import { applyActiveEffect } from '../../engine/effetsActifs';
import { effetsAgissants, suspendSource } from '../../engine/suspension';
import type { EntreeDuJournal } from '../../engine/journal';
import { entiteDAction } from '../combatLog';
import { spendResolveForPsychImmunity } from '../../engine/psychology';
import { garanti } from '../../lib/garanti';
import { varierLaReserve } from '../../engine/talentEffects';
import { ignorerLIvresse } from '../../engine/drunkenness';
import { t } from '../../i18n';
import { poserLesBlessures } from '../../engine/characteristics';

/** L'offre de dépenser la Détermination du combattant `combattantId` pour `option` (l'État `etat` à retirer) : le geste
 *  `depenserLaDetermination` et son refus ; `null` si le combattant est inconnu. */
export function gesteDeDetermination(s: Jeu & Partial<CatalogueDeLaPartie>, combattantId: string, option: OptionDeDetermination, etat?: string): GesteFermable | null {
  const porteur = actorIn(s, combattantId);
  return porteur ? { geste: { verbe: 'depenserLaDetermination', args: etat === undefined ? [combattantId, option] : [combattantId, option, etat] }, refus: refusDeDepenserLaDetermination(s, porteur, option, etat) } : null;
}

/**
 * « Retirez un État » par Détermination, SOURCE UNIQUE des deux dépenses (l'actif du tour, un porteur par id). Rend
 * `false` quand la dépense n'a rien levé : le point n'est alors pas débité. Un État porté par un canal passif
 * (`derivedFrom`) suspend sa source (`suspendSource`) le temps de la fenêtre (`fenetreDetermination`) ; ce que la
 * suspension n'a pas emporté d'un pion partagé avec une cause native, le retrait l'emporte, verrou compris quand la
 * dépense le dit (`verrouCompris`). Un État natif qui revient si sa cause tient (`EtatData.revientSiSaCauseTient`) et
 * dont le verrou tient est mis de côté sur la même fenêtre (`ActiveEffect.etatMisDeCote`). Le refus
 * (`raisonRefusDetermination`) est évalué d'abord ; le soin que l'État déclare (`EtatData.resolveHeals`) précède le
 * retrait, et se reprend si rien n'est levé. LDB 17 l.61 ; LDB 16 l.115, l.117 ; LDB 18 l.15 ; LDB 72 l.28 ;
 * CRB 025 l.11 ; CRB 042 l.33, l.137
 */
function retireEtatParDetermination(c: Combatant, conditionName: string, now: number, a: Applique, cat: Catalogue): boolean {
  if (raisonRefusDetermination(c, conditionName, cat)) return false;
  const avant = stacks(c, conditionName, cat);
  const soigne = soinDeDetermination(c, conditionName, cat);
  const soin: Applique = [];
  const retrait: Applique = [];
  const pose: Applique = [];
  const avantLeSoin = c.wounds;
  if (soigne > 0) applyHealWounds(c, soigne, soin, { wake: false }, cat);
  const inst = c.conditions.find((x) => x.id === conditionName);
  const src = inst?.derivedFrom?.src;
  const rechute = !src && inst && entreeDe('etats', conditionName, cat)?.revientSiSaCauseTient && raisonVerrouEtat(inst, c, cat);
  const fenetre = src || rechute ? fenetreDetermination(c, conditionName, now, cat) : undefined;
  const miseDeCote = rechute && fenetre && inst ? { label: t('effet.determination.conscience'), bonus: 0, duration: fenetre, effectId: determinationWindowId(conditionName), etatMisDeCote: structuredClone(inst) } : undefined;
  const duree = fenetre && (fenetre.scale === 'clock' ? { minutes: fenetre.until - now } : { rounds: fenetre.left });
  if (miseDeCote && duree) {
    applyActiveEffect(c, miseDeCote, retrait, cat);
    pose.push(debutDEffet(c, miseDeCote, duree));
  }
  if (src && fenetre && duree) {
    // GRANULAIRE (#1695) : « Retirez un État » (LDB 17 l.61) — une source qui en porte PLUSIEURS
    // (Transmutation de Chamon : Aveuglé, Assourdi, Sonné) ne perd que celui que la dépense vise.
    pose.push(debutDEffet(c, suspendSource(c, src, fenetre, t('effet.determination.conscience'), determinationWindowId(conditionName), conditionName), duree));
    retrait.push(...syncDerivedConditions(c, cat));
  }
  // LDB 17 l.61 ; Lustria 86 l.90
  const pions = effetsAgissants(c).some((e) => e.retraitParDetermination === conditionName) ? stacks(c, conditionName, cat) : 1;
  const portee = depenseOfferteDe('determination', 'retirerUnEtat', cat)?.verrouCompris ? 'verrouCompris' : 'natifs';
  if (stacks(c, conditionName, cat) >= avant) retrait.push(...retirerLEtat(c, conditionName, pions, cat, undefined, portee));
  const retire = stacks(c, conditionName, cat) < avant;
  if (!retire && miseDeCote) removeActiveEffects(c, (e) => e === miseDeCote, retrait, cat);
  // ATOMICITÉ : le point n'est pas débité quand rien n'est levé (appelants) — le soin ne doit pas rester
  // non plus. Reste ici le retrait qu'un PLANCHER de pions dérivés refuse (`retireEtat`).
  if (!retire && soigne > 0) {
    poserLesBlessures(c, avantLeSoin);
    syncDerivedConditions(c, cat);
  }
  if (retire) a.push(...soin, ...retrait, ...pose);
  return retire;
}

/** Les options de la dépense d'un Point de Détermination. LDB 17 l.59-61 ; LDB 09 l.485 */
export type OptionDeDetermination = 'immuniserALaPsychologie' | 'ignorerLesCritiques' | 'ignorerLIvresse' | 'retirerUnEtat';

/** Dépense d'un Point de Détermination de `c` pour `option`, l'État `etat` pour le retrait : les lignes du journal, ou
 *  `null` quand rien n'est levé et que le point n'est pas débité. Le verdict (`refusDeDetermination`) précède. */
export function depenseDeDetermination(c: Combatant, option: OptionDeDetermination, etat: string | undefined, now: number, cat: Catalogue, auTestEtendu = false): EntreeDuJournal[] | null {
  const entite = entiteDAction(actionDuVerbe(cat, option));
  const dite = (depense: FaitApplique) => entreeDeFait(c, depense, entite && { entite });
  switch (option) {
    case 'immuniserALaPsychologie': {
      const sortie: Applique = [];
      const depense = spendResolveForPsychImmunity(c, sortie, cat);
      return depense && [dite(depense), ...sortie];
    }
    case 'ignorerLesCritiques': {
      const depense = garanti(varierLaReserve(c, 'determination', -1, cat), c.id, 'Point de Détermination dépensé');
      const sortie: Applique = [];
      if (!auTestEtendu) poseDeterminationCanceller(c, sortie, cat);
      return [dite(depense), ...sortie];
    }
    case 'ignorerLIvresse': {
      const depense = garanti(varierLaReserve(c, 'determination', -1, cat), c.id, 'Point de Détermination dépensé');
      const sortie: Applique = [];
      ignorerLIvresse(c, sortie);
      return [dite(depense), ...sortie];
    }
    case 'retirerUnEtat': {
      const sortie: Applique = [];
      const retire = retireEtatParDetermination(c, garanti(etat, c.id, 'État retiré par Détermination'), now, sortie, cat);
      if (!retire) return null;
      const depense = garanti(varierLaReserve(c, 'determination', -1, cat), c.id, 'Point de Détermination dépensé');
      return [dite(depense), ...sortie];
    }
    default: return option satisfies never;
  }
}

/** `effectId` de la fenêtre ci-dessus — PRÉFIXE commun, que les lecteurs retrouvent par ce nom. */
export const DETERMINATION_CONSCIENCE_ID = 'determination-conscience';

/** IDENTITÉ d'une fenêtre de Détermination : une par ÉTAT visé (#1695). Une nouvelle dépense sur le MÊME
 *  État REMPLACE la sienne ; deux dépenses sur deux États d'une même source (LDB 17 l.61, « Retirez un
 *  État » par point) ouvrent DEUX fenêtres — la seconde n'écrase plus la première. */
export const determinationWindowId = (conditionId: string): string => `${DETERMINATION_CONSCIENCE_ID}:${conditionId}`;
