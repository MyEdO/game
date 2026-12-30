import { cielSubiPar } from '../meteoDuLieu';
import type { Get, Set as SetFn } from '../flowTypes';
import { offresDeLActif } from '../verbesDeLaBarre';
import type { Combatant, ConditionInstance } from '../../engine/types';
import { t as tr } from '../../i18n';
import { mDeCroisiere } from '../voyageEnMer/croisiere';
import { perdreLeTempsDuTrajet } from '../voyageEnMer/jour';
import { maneuverEffects } from '../declenchement';
import { flowPorteUneOp, seJoueAuxRoundsDeCombat } from '../../engine/flowCore';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { etatsDesCritiques } from '../../engine/shipCritical';
import { inBattleId, equipageApte } from '../monde/combatants';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { selfManeuversOf } from '../../engine/creatureAttacks';
import { TIME_COST } from '../../engine/timeCost';
import { driftPctOfSpeed } from '../../engine/riverNavigation';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { vehiculeDeBord } from '../monde/shipPostes';
import { prixDeLAllure, traceVers } from '../conduiteDeCoque';
import { auPasEnCombat } from '../problemeDeVehicule';
import { comptePorteursDeSuite } from '../effets/suites';
import { etapeDeRecuperation } from './recover';
import { enginMene } from '../effetsDeManoeuvre';
import { pushStep } from '../cascade';
import { accueilDuMonde } from '../sequenceOuverte';
import type { CascadeStepMeta } from '../pendings/etape';
import { coutureStep } from '../etapesSansTest';
import { idDansLaSequence } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { entreeDeRefus } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { secoursDuRound } from '../reparationEnRoute';
import type { ManeuverDef } from './arme';
import { prixDesPiecesPretes } from './vueIA';

/** L'État `etat` s'aggrave-t-il à chaque fin de Round, au combat comme hors combat. MDG 68 l.24, MDG 70 l.21 */
export const saggrave = (etat: string, cat: Catalogue): boolean =>
  !!entreeDe('etats', etat, cat)?.effects?.some((e) => e.trigger === 'onRoundEnd' && !seJoueAuxRoundsDeCombat(e.flow));

/** L'État `etat` presse-t-il l'équipage au combat, où tout effet de fin de Round se joue. MDG 68 l.24, MDG 70 l.21, l.64 */
const presseAuCombat = (etat: string, cat: Catalogue): boolean => presse(etat, cat) || !!entreeDe('etats', etat, cat)?.effects?.some((e) => e.trigger === 'onRoundEnd');

/** Le mal `id` de `coque`, un État ou un de ses Critiques, presse-t-il son équipage au combat. MDG 68 l.24, MDG 70 l.41 */
const malQuiPresse = (coque: Combatant | undefined, id: string, cat: Catalogue): boolean =>
  (coque?.critEntriesSuffered?.includes(id) ? [...etatsDesCritiques([id], cat).keys()] : [id]).some((etat) => presseAuCombat(etat, cat));

/** L'État `etat` ralentit-il ou arrête-t-il son porteur. MDG 56 l.117-158 ; MSRC 39 l.248-258 */
const ralentit = (etat: string, cat: Catalogue): boolean =>
  !!entreeDe('etats', etat, cat)?.passive?.some((op) => (op.op === 'moveMod' && op.mod < 0) || (op.op === 'moveScale' && op.num < op.den));

/** L'État `etat` s'aggrave, y compris à son échéance, ou retarde le navire jusqu'au Test qui le lève : son équipage le combat
 *  sans attendre. MDG 68 l.24, MDG 70 l.21 ; MDG 56 l.135-154 ; EDOC 044 l.103 */
export const presse = (etat: string, cat: Catalogue): boolean => saggrave(etat, cat) || !!entreeDe('etats', etat, cat)?.aLEcheance || (!!entreeDe('etats', etat, cat)?.recover && ralentit(etat, cat));

/** Les minutes de jeu que dure encore l'État `etat`, à l'heure `now` ; `undefined` : aucune échéance. */
const resteDeLEtat = ({ roundsLeft, untilTime }: ConditionInstance, now: number): number | undefined =>
  roundsLeft !== undefined ? roundsLeft * TIME_COST.combatRound : untilTime === undefined ? undefined : untilTime - now;

/** Le voyage compte `minutes` d'arrêt à la coque `coque`, bornées à l'étape du jour : la part de sa vitesse que ses États passagers
 *  lui ôtent est perdue pour l'étape ; sans État qui la ralentit, rien.
 *  MDG 56 l.117-158 ; MSRC 39 l.248-258 ; MSRC 28 l.22 */
export function compterLArret(get: Get, set: SetFn, coque: Combatant, minutes: number): void {
  const { travelPlan: plan, catalogue: cat, gameTime } = get();
  const passager = (etat: ConditionInstance) => ralentit(etat.id, cat) && (presse(etat.id, cat) || resteDeLEtat(etat, gameTime) !== undefined);
  if (!plan || !coque.conditions.some(passager)) return;
  const vitesse = (conditions: Combatant['conditions']) =>
    mDeCroisiere({ vehicleId: coque.creatureId, upgrades: coque.upgrades, criticals: coque.critEntriesSuffered, conditions }, plan.vehicle?.voie, cat);
  const pleine = vitesse(coque.conditions.filter((etat) => !passager(etat)));
  const derive = plan.river ? pleine * driftPctOfSpeed(cat) / 100 : 0;
  const part = pleine > 0 ? Math.max(0, 1 - Math.max(derive, vitesse(coque.conditions)) / pleine) : 0;
  perdreLeTempsDuTrajet(get, set, minutes, part);
}

/** La manche suivante de l'équipage en voyage (`mancheDeLEquipage`), sous `meta`. */
export const coutureDeLEquipage = (get: Get, meta: CascadeStepMeta): BuiltCascadeStep =>
  coutureStep({ id: idDansLaSequence(get, 'liberation', accueilDuMonde(get())), kind: 'liberation', label: tr('fenetre.recuperation'), icon: 'voyage/reparer', meta });

/** Une manche de l'équipage apte contre les États récupérables de `coque`, en voyage : les Rounds écoulés (`rounds`) passent, où
 *  l'équipage lutte contre ce qui s'aggrave (`secourirAuRound`), puis se joue le Test de l'État `etat` retenu, sinon celui de l'État qui presse le moins long à combattre, après les Rounds
 *  qu'il demande ; aucun ne presse : l'équipage attend l'échéance d'un État qui ralentit la coque, puis un Test de chaque
 *  autre, sauf en `urgence`. Une coque perdue clôt la journée.
 *  MDG 67 l.27, MDG 68 l.24, MDG 70 l.21-25 ; MSRC 29 l.59 ; MDG 56 l.117-158 ; MSRC 39 l.248-258 */
export function mancheDeLEquipage(get: Get, set: SetFn, coque: Combatant, meta: CascadeStepMeta): { stopSequence?: true; insert?: BuiltCascadeStep[]; applique?: EntreeDuJournal[] } {
  const { rounds, etat, ...suite } = meta;
  const reprise = coutureDeLEquipage(get, { ...suite, ...(etat === undefined ? {} : { etat }) });
  const avant = comptePorteursDeSuite(get());
  if (rounds) get().avancerLeTemps(Number(rounds) * TIME_COST.combatRound);
  if (comptePorteursDeSuite(get()) > avant) return { insert: [reprise] };
  const { catalogue, party, gameTime, travelPlan } = get();
  if (isOutOfAction(coque, catalogue)) return { stopSequence: true };
  const equipage = { membres: equipageApte(party), ciel: (h: Combatant) => cielSubiPar(get(), h.id) };
  // LDB 12 l.174
  const epuises = (travelPlan?.arretDuJour?.essais ?? 0) >= regle('voyage-tests-contre-un-etat-par-jour', catalogue);
  const etapeDUnTest = (id: string) => etapeDeRecuperation(get, coque, id, {
    id: idDansLaSequence(get, 'liberation', accueilDuMonde(get())), kind: 'liberation', label: tr('fenetre.recuperation'), icon: 'voyage/reparer', meta: suite,
  }, { equipage });
  const test = (id: string) => (epuises && !saggrave(id, catalogue) && presse(id, catalogue) ? undefined : etapeDUnTest(id));
  const ouvrir = (step: BuiltCascadeStep) => { pushStep(set, step, accueilDuMonde); return {}; };
  const attendre = (manches: number, retenu?: string) => {
    compterLArret(get, set, coque, manches * TIME_COST.combatRound);
    return ouvrir(coutureDeLEquipage(get, { ...suite, ...(retenu === undefined ? {} : { etat: retenu }), rounds: manches }));
  };
  const portes = coque.conditions.flatMap(({ id }) => { const recover = entreeDe('etats', id, catalogue)?.recover; return recover ? [{ id, attente: (recover.rounds ?? 1) - 1 }] : []; });
  const secours = secoursDuRound(get, coque);
  if (secours) return attendre(secours.attente);
  const retenu = portes.find(({ id }) => id === etat);
  if (retenu) { const step = test(retenu.id); if (step) return ouvrir(step); }
  for (const { id, attente } of portes.filter((p) => presse(p.id, catalogue) && !saggrave(p.id, catalogue)).sort((a, b) => a.attente - b.attente)) {
    const step = test(id);
    if (step) return attente ? attendre(attente, id) : ouvrir(step);
  }
  const attentes = coque.conditions.flatMap((x) => (ralentit(x.id, catalogue) ? resteDeLEtat(x, gameTime) ?? [] : []));
  if (attentes.length) return attendre(Math.max(1, Math.ceil(Math.min(...attentes) / TIME_COST.combatRound)));
  // LDB 09 l.30
  const sansPersonne = portes.filter(({ id }) => presse(id, catalogue) && (saggrave(id, catalogue) || !etapeDUnTest(id)));
  // L'étape du jour est faite : ce que nul ne peut plus lever l'arrête jusqu'au soir. MDG 56 l.135-154
  if (travelPlan?.sea?.effMToday !== undefined || travelPlan?.river?.day) compterLArret(get, set, coque, MINUTES_PER_DAY);
  if (!suite.urgence) for (const { id } of portes) {
    const step = presse(id, catalogue) ? undefined : test(id);
    if (step) ouvrir(step);
  }
  return sansPersonne.length ? { applique: sansPersonne.map(({ id }) => entreeDeRefus({ motif: 'recuperationNonTentable', etat: refLabel('etats', { id }, undefined, catalogue) })) } : {};
}

/** Le secours que l'IA joue pour l'actif `active` à son véhicule : le premier offert contre un État qui presse, du marin qui y
 *  travaille déjà d'abord. MDG 68 l.24, MDG 70 l.21-25 */
export function secoursVoulu(get: Get, active: Combatant): { marin: string; etat: string; coque: string } | undefined {
  const s = get();
  const offerts = offresDeLActif({ active, battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s })
    .flatMap(({ gate, args: { crewId, afflictionId, shipId } }) => (gate.ok && crewId && afflictionId && shipId && malQuiPresse(inBattleId(s.battle, shipId), afflictionId, s.catalogue) ? [{ marin: crewId, etat: afflictionId, coque: shipId }] : []));
  return offerts.find((o) => inBattleId(s.battle, o.marin)?.tache?.etat === o.etat) ?? offerts[0];
}

/** La manœuvre offerte par laquelle `conducteur` arrête, sans l'avancer, un véhicule qui paierait son allure plus vive que le
 *  pas ; `undefined` s'il ne la craint pas. EDOC 044 l.99 ; SWC 05 l.107 */
export function arretVoulu(get: Get, conducteur: Combatant): string | undefined {
  const s = get(), { battle, catalogue: cat } = s;
  const coque = conducteur.station && battle ? vehiculeDeBord(battle.combatants, conducteur, cat) : undefined;
  if (!battle || !coque || auPasEnCombat(coque, cat) || !prixDeLAllure(coque, cat).length) return undefined;
  const offertes = offresDeLActif({ active: conducteur, battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).flatMap((o) => (o.gate.ok && o.args.maneuverId ? [o.args.maneuverId] : []));
  const porte = (def: ManeuverDef, pred: (op: GameOp) => boolean): boolean => maneuverEffects(def).some((e) => flowPorteUneOp(e.flow, pred));
  return selfManeuversOf(conducteur, cat)
    .find((def) => offertes.includes(def.id) && porte(def, (o) => o.op === 'conduire' && !!o.arret) && !porte(def, (o) => o.op === 'avancerLaCoque'))?.id;
}

/** La manœuvre offerte par laquelle `conducteur` mène son engin, et le tracé qui l'approche de `cibles` (`traceVers`) en gardant le prix de
 *  ses pièces prêtes (`prixDesPiecesPretes`) ; `undefined` sans route utile. EW 18 l.31-35 ; EW 19 l.7 */
export function marcheVoulue(get: Get, conducteur: Combatant, cibles: readonly Combatant[]): { id: string; trace: string } | undefined {
  const s = get(), { battle, catalogue: cat } = s;
  if (!battle || !conducteur.station) return undefined;
  for (const def of selfManeuversOf(conducteur, cat)) {
    const engin = enginMene(battle, conducteur, def, cat);
    if (!engin || !offresDeLActif({ active: conducteur, battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).some((o) => o.gate.ok && o.args.maneuverId === def.id)) continue;
    const trace = traceVers(s.scene, battle, engin.coque, cibles, engin.marche.points - prixDesPiecesPretes(battle, engin.coque, engin.marche.reserve.id, cat), cat);
    if (trace) return { id: def.id, trace };
  }
  return undefined;
}
