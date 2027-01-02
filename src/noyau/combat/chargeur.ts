/** Le chargeur d'une arme dont la munition jette son nombre de tirs au premier. LRCC 21 l.278, l.288 */
import { pushDie } from '../etapesSansTest';
import { t as tr } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { DiceSpec } from '../../engine/dice';
import type { Applique } from '../../engine/faits';
import { consumeAmmo } from '../../engine/items/inventaire';
import { loadedAmmo, regarnirLeChargeur } from '../../engine/items/munitions';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant, Weapon } from '../../engine/types';
import { revealPurpose } from '../effets/journal';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { dechargerApresUsage } from '../monde/shipPostes';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';

/** Les tirs que contenait le chargeur de l'arme de `step`, son premier tir parti : il lui en reste ce que dit le dé, moins un, ou il est vide, dépensé. LRCC 21 l.288 */
export function remplirLeChargeurTire(get: Get, tireur: Combatant | undefined, step: Pick<CascadeStep, 'meta' | 'de'>): Applique {
  const weapon = tireur?.weapons.find((w) => w.uid === step.meta?.armeDuChargeur), tirs = step.de?.result?.total;
  if (!tireur || !weapon || tirs === undefined) return [];
  if (tirs > 1) {
    regarnirLeChargeur(tireur, weapon, tirs - 1);
    return [];
  }
  const { catalogue: cat, campaignNarratif, battle } = get();
  const resoudre = objetDuNarratif(campaignNarratif, cat);
  const log: EntreeDuJournal[] = [];
  const chargeur = loadedAmmo(resoudre, tireur, weapon, cat);
  dechargerApresUsage(resoudre, tireur, weapon, undefined, battle?.combatants, cat);
  if (chargeur) consumeAmmo(tireur, chargeur, log, { libelle: dataLabel(weapon.label) }, cat);
  return log;
}

/** Pousse le dé `spec` des tirs que contient le chargeur de `weapon`, que son tireur jette. LRCC 21 l.288 */
export const jeterLeChargeur = (set: SetFn, tireur: Combatant, weapon: Weapon, spec: DiceSpec): void => pushDie(set, {
  id: `tirsDuChargeur-${tireur.id}`, kind: 'tirsDuChargeur', label: tr('step.tirsDuChargeur', { weapon: weapon.label }), icon: 'navigation/des',
  spec: { ...spec }, actorId: tireur.id, meta: { armeDuChargeur: weapon.uid },
}, revealPurpose('sequence', false));
