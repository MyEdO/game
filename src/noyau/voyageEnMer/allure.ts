import { cielSubiPar } from '../meteoDuLieu';
import { propulsionEnJeu } from '../conseilDeBord';
import { navigationDuNavire } from '../shipCrew';
import { regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { peutTenter, refusPersonneNePeutTenter } from '../../engine/skills';
import { dayIndex, termineUneSemaine } from '../../engine/clock';
import { forcePaceDifficulty, overspeedRow } from '../../engine/seaNavigation';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { mApresAvarie, drDuCritiqueDeNavire } from '../../engine/shipCritical';
import type { Combatant } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { composeRollLabel } from '../libellesDeJet';
import { monoStep } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import { entreeDeRefus } from '../../engine/journal';
import type { RefusNonTentable } from '../../engine/raisonsDuRefus';
import { tell } from './journal';
import { drDeLaCarene } from './coque';
import { drDuDetroit } from './detroit';
import { ligneDuVaisseau } from './avaries';

/** Refus NOMMÉ de Forcer le rythme quand personne ne peut tenter son Test (MDG 61 l.60, LDB 09 l.30) ; `null`
 *  sinon. */
function forcePaceRefus(party: Combatant[], competence: RefDesignee, cat: Catalogue = catalogueDuProcessus()): RefusNonTentable | null {
  return party.some((h) => peutTenter(h, { skill: competence }, cat)) ? null : refusPersonneNePeutTenter({ skill: competence });
}

/** Étape MONO « Forcer le rythme » (MDG 61 l.58-68, `mer-forcer-le-rythme`, applier ci-dessous) : le meilleur
 *  PJ soutenu (LDB 12) tente le Test de Voile/Ramer du jour. `undefined` = pas demandé, déjà tranché
 *  aujourd'hui, propulsion que rien ne force, ou personne qui puisse tenter (refus nommé au
 *  journal ; MDG 61 l.60, LDB 09 l.30). */
export function buildForcePaceStep(get: Get, set: Set): BuiltCascadeStep | undefined {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  if (!sea.forcePace || sea.paceToday != null) return undefined;
  const propulsion = propulsionEnJeu(get, plan.vehicle!);
  if (propulsion.remorque) return undefined;
  const diff = forcePaceDifficulty(sea.forcePace, propulsion.propulsion);
  if (!diff) return undefined;
  const refus = forcePaceRefus(get().party, propulsion.competence, get().catalogue);
  if (refus) { tell(get, set, [entreeDeRefus(refus)]); return undefined; }
  const skill = propulsion.competence;
  const modificateurDR = drDuCritiqueDeNavire(plan.vehicle, skill, get().catalogue);
  return monoStep({
    id: 'mer-forcer-le-rythme', kind: 'mer-forcer-le-rythme', icon: 'voyage/navire-a-voile',
    label: composeRollLabel(undefined, t('sv.forcePace'), { skill }, get().catalogue),
    difficulty: diff,
    // LDB 12 l.187-200
    groupe: { membres: get().party }, test: { skill }, ligne: { ciel: (h) => cielSubiPar(get(), h.id) },
    stake: stakeRef('voyage', 'mer-forcer-le-rythme', { values: { paceM: sea.forcePace ?? 0 } }, get().catalogue),
    meta: { hullId: garanti(get().travelPlan?.vehicle, 'mer', 'navire du voyage').id, ...(modificateurDR ? { modificateurDR } : {}) },
  }, get().catalogue);
}

/** Compétence des Tests de Navigation du navire du voyage (MDG 60 l.8-9, l.22). */
export function helmSkill(get: Get): RefDesignee {
  return navigationDuNavire(get, get().travelPlan!.vehicle!);
}

/** Étape MONO « Test de Navigation » de PROGRESSION (MDG 60 l.8-9, l.22, MDG 61 l.28-30 ; `helmSkill`), DR lu par
 *  `applySeaProgress`. `undefined` = aucun PJ éligible. */
export function buildNavProgressionStep(get: Get): BuiltCascadeStep | undefined {
  const skill = helmSkill(get);
  const modificateurDR = drDuCritiqueDeNavire(get().travelPlan?.vehicle, skill, get().catalogue);
  return monoStep({
    id: 'merProgressionNavigation', kind: 'merProgressionNavigation', icon: 'voyage/ancre',
    label: composeRollLabel(undefined, t('sv.progression'), { skill }, get().catalogue),
    difficulty: 'intermediaire',
    groupe: { membres: get().party }, test: { skill }, ligne: { ciel: (h) => cielSubiPar(get(), h.id), surLeDR: () => [...drDuDetroit(get), ...drDeLaCarene(get)] },
    stake: stakeRef('voyage', 'progression-navigation', undefined, get().catalogue),
    meta: { hullId: garanti(get().travelPlan?.vehicle, 'mer', 'navire du voyage').id, ...(modificateurDR ? { modificateurDR } : {}) },
  }, get().catalogue);
}

/** Étape MONO « Ça va lâcher, capitaine ! » (MDG 62 l.11-32, `mer-survitesse`, applier ci-dessous),
 *  Test du vaisseau. `undefined` = pas de survitesse ce jour. */
function buildOverspeedStep(get: Get, index: number): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  if (!sea.milesToday || sea.effMToday == null) return undefined; // aucune Progression ce jour → rien à sanctionner (Encalminé/Affalé/Échoué)
  const hull = garanti(plan.vehicle, plan.routeId, 'navire du voyage');
  // Référent M = la propulsion PERSISTÉE du jour (`modeToday`, #524).
  const { m, avarie } = propulsionEnJeu(get, hull);
  if (plan.arretDuJour && avarie.bloque) return undefined; // MDG 56 l.135
  const baseM = mApresAvarie(m, avarie);
  const row = overspeedRow(baseM, sea.effMToday, cat);
  if (!row) return undefined;
  return monoStep({
    id: `mer-survitesse-${index}`, kind: 'mer-survitesse', monde: nomDe(hull), icon: 'voyage/navire-a-voile',
    label: composeRollLabel(hull, t('sv.overspeed'), { characteristic: 'endurance' }, cat),
    difficulty: row.difficulty,
    ligne: ligneDuVaisseau(hull, cat),
    // SURPLUS de M du jour (`effMToday − M de conception`) : c'est ce qui choisit la bande du tableau
    // (MDG 55 l.14-35). Il se LIT sur l'étape par sa NOTE d'enjeu (`stake`, zone d'accueil de ce que le jet
    // met en jeu) — le libellé d'action reste le NOM de l'action (docs/ajouter-un-flux-de-jet.md).
    stake: stakeRef('voyage', 'mer-survitesse', { values: { overM: sea.effMToday - baseM, damage: row.damage } }, cat),
    meta: { overspeedDamage: row.damage },
  }, cat);
}

/** Cadence infra-journalière du tableau (1 Test par heure/minute/Round selon la bande, MDG 62 l.19-30) mappée
 *  sur le grain JOUR de la boucle de voyage (règle maison éditable `mer-survitesse-tests-par-jour`, #443,
 *  même patron que `exposition-tests-nuit-*`). `n − 1` Tests supplémentaires réutilisent le MÊME meneur
 *  (composition figée au début du jour, comme les autres étapes de tronc). Exportée pour test direct
 *  (#524) : le référent M lit `sea.modeToday`, jamais recalculable depuis le seul `apply('equipage-progression')`
 *  qui écrase ce champ à sa propre politique. */
export function buildOverspeedSteps(get: Get): BuiltCascadeStep[] {
  const n = Math.max(1, Math.round(regle('mer-survitesse-tests-par-jour', get().catalogue)));
  const out: BuiltCascadeStep[] = [];
  for (let i = 0; i < n; i++) {
    const st = buildOverspeedStep(get, i);
    if (!st) break;
    out.push(st);
  }
  return out;
}

/** MDG 62 l.34-49 */
export function buildFoulingStep(get: Get): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const vessel = get().vessel;
  const sea = get().travelPlan?.sea;
  if (!vessel || !sea) return undefined;
  const foulingDay = dayIndex(get().gameTime);
  if (!termineUneSemaine(sea.daysAtSea + 1, cat) || foulingDay === vessel.fouling?.lastTestDay) return undefined;
  const plan = get().travelPlan!;
  const hull = garanti(plan.vehicle, plan.routeId, 'navire du voyage');
  return monoStep({
    id: 'mer-salissures', kind: 'mer-salissures', monde: nomDe(hull), icon: 'voyage/navire-a-voile',
    label: composeRollLabel(hull, t('sv.foulingTest'), { characteristic: 'endurance' }, cat),
    difficulty: regle('mer-salissures-difficulte', cat),
    ligne: ligneDuVaisseau(hull, cat),
    stake: stakeRef('voyage', 'mer-salissures', undefined, cat),
    meta: { foulingDay },
  }, cat);
}
