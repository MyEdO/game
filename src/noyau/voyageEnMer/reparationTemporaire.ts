import { regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { procedureDeLaVoie, voieEnVigueur } from '../../engine/coque';
import { formatDice } from '../../engine/dice';
import type { Tirage } from '../../engine/dice';
import { reparationMaritime } from '../../engine/seaNavigation';
import { hasCondition } from '../../engine/conditions';
import { poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { navigationFluviale } from '../../engine/riverNavigation';
import type { Combatant, Difficulty } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel } from '../etat';
import { composeRollLabel } from '../libellesDeJet';
import { monoStep } from '../rollSeam';
import { dieStep } from '../etapesSansTest';
import type { BuiltCascadeStep } from '../stepBrand';
import { pushStep } from '../cascade';
import type { CascadeApplier } from '../cascade';
import { t } from '../../i18n';
import { nomDe } from '../../engine/nom';
import type { SourceDuFait } from '../../engine/journal';
import type { Applique } from '../../engine/faits';
import { REPARATION_TEMPORAIRE, coqueDuNavireDeCampagne, voyageShip, persistHullWounds } from './coque';
import { ligneDuVaisseau } from './avaries';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** La coque de `navire` est tenue par une réparation temporaire. MDG 69 l.15 ; MSRC 30 l.13 */
export function reparationTemporaireTient(navire: Pick<CampaignVessel, 'conditions'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return hasCondition({ conditions: navire.conditions ?? [] }, REPARATION_TEMPORAIRE, cat);
}

/** Pose la réparation temporaire sur la coque de trajet sous la `source`, et sur le navire de campagne qu'elle porte.
 *  MDG 69 l.15 ; MSRC 30 l.13 */
export function poserLaReparationTemporaire(get: Get, set: Set, source: SourceDuFait): Applique {
  return ecrireLaReparationTemporaire(get, set, (coque, cat) => poserLEtat(coque, REPARATION_TEMPORAIRE, 1, cat, { source }));
}

/** Lève la réparation temporaire de la coque de trajet, ou de la coque bâtie du navire de campagne hors voyage, sous la
 *  `source` ; rien si elle n'en porte pas. MDG 69 l.5-15 ; MSRC 30 l.5-13 */
export function leverLaReparationTemporaire(get: Get, set: Set, source: SourceDuFait): Applique {
  return ecrireLaReparationTemporaire(get, set, (coque, cat) =>
    (reparationTemporaireTient(coque, cat) ? retirerLEtat(coque, REPARATION_TEMPORAIRE, 'tous', cat, source) : []));
}

/** Le `geste` sur la réparation temporaire de la coque tenue : celle du trajet, sinon la coque bâtie du navire de
 *  campagne. MDG 69 l.15 ; MSRC 30 l.13 */
function ecrireLaReparationTemporaire(get: Get, set: Set, geste: (coque: Combatant, cat: Catalogue) => Applique): Applique {
  const { travelPlan: plan, vessel, catalogue } = get();
  const enVoyage = coqueDuNavireDeCampagne(plan, vessel) ?? (plan?.river ? plan.vehicle : undefined);
  const coque = enVoyage ? { ...enVoyage, conditions: structuredClone(enVoyage.conditions) } : voyageShip(get)?.hull;
  if (!coque) return [];
  const faits = geste(coque, catalogue);
  if (plan && enVoyage) set({ travelPlan: { ...plan, vehicle: coque } });
  persistHullWounds(get, set, coque);
  return faits;
}

/** Étape MONO du Test d'Endurance de la coque `hull` tenue par une réparation temporaire, tenue par le MONDE :
 *  `kind` et enjeu de même id, `id` = son adresse dans la séquence, `meta.hullId` = la coque qui le joue.
 *  `undefined` si la coque n'est pas tenue par une réparation temporaire. MDG 69 l.15 ; MSRC 30 l.13 */
export function etapeDeLaReparationTemporaire(
  get: Get, hull: Combatant, id: string, kind: 'mer-reparation-temporaire' | 'fleuve-reparation-temporaire', difficulty: Difficulty, failDamage: Tirage,
): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  if (!reparationTemporaireTient(hull, cat)) return undefined;
  return monoStep({
    id, kind, monde: nomDe(hull), icon: 'voyage/reparer',
    label: composeRollLabel(hull, t('sv.reparationTemporaire'), { characteristic: 'endurance' }, cat),
    difficulty,
    ligne: ligneDuVaisseau(hull, cat),
    stake: stakeRef('voyage', kind, { values: { degats: formatDice(failDamage.dice) } }, cat),
    meta: { hullId: hull.id },
  }, cat);
}

/** Issue du Test d'Endurance d'une réparation temporaire : l'échec ouvre le dé `failDamage` des Dégâts de la
 *  coque qui a joué le Test (`reparation-temporaire-degats`). MDG 69 l.15 ; MSRC 30 l.13 */
export function appliquerLaReparationTemporaire(step: CascadeStep, failDamage: Tirage): ReturnType<CascadeApplier> {
  if (!step.result || step.result.success) return;
  const degats = dieStep({
    id: `${step.id}-degats`, kind: 'reparation-temporaire-degats', worldOwner: true, icon: 'voyage/reparer',
    label: t('sv.reparationTemporaireDegats'), spec: failDamage.dice, meta: { hullId: garanti(step.meta?.hullId, step.id, 'coque de l’étape') },
  });
  return degats && { insert: [degats] };
}

/** Le Test d'Endurance de la coque `hull` tenue par une réparation temporaire, après le Test `apres` du jour ou de
 *  Manœuvre ; Difficulté : règle maison `mer-reparation-temporaire-difficulte`. MDG 69 l.15 */
export function reparationTemporaireDuNavire(get: Get, hull: Combatant | undefined, apres: string): BuiltCascadeStep | undefined {
  return hull && etapeDeLaReparationTemporaire(get, hull, `${apres}-reparation-temporaire`, 'mer-reparation-temporaire',
    regle('mer-reparation-temporaire-difficulte', get().catalogue), reparationMaritime(get().catalogue).temporaire.failDamage);
}

/** Le Test d'Endurance de la coque `hull` tenue par une réparation temporaire, après le Test `apres`
 *  du barreur ou les Dégâts du fleuve. MSRC 30 l.13 */
export function reparationTemporaireFluviale(get: Get, hull: Combatant, apres: string): BuiltCascadeStep | undefined {
  const { enduranceDifficulty, failDamage } = navigationFluviale(get().catalogue).temporaryRepair;
  return etapeDeLaReparationTemporaire(get, hull, `${apres}-reparation-temporaire`, 'fleuve-reparation-temporaire',
    enduranceDifficulty, failDamage);
}

/** Le Test d'Endurance de la coque `ship` après sa Manœuvre de combat, appendu à la séquence de combat, au régime du
 *  sa voie en vigueur (fluvial : règle maison `fleuve-reparation-temporaire-navigation`). MDG 69 l.15 ; MSRC 30 l.13 */
export function reparationTemporaireApresLaManoeuvre(get: Get, set: Set, ship: Combatant): void {
  const { catalogue, travelPlan } = get();
  const fluvial = procedureDeLaVoie(voieEnVigueur(ship, travelPlan, catalogue), catalogue) === 'fleuve';
  if (fluvial && !regle('fleuve-reparation-temporaire-navigation', catalogue)) return;
  pushStep(set, (index) => (fluvial ? reparationTemporaireFluviale : reparationTemporaireDuNavire)(get, ship, `manoeuvre-${ship.id}-${index}`), 'combat');
}
