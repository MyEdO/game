import { shipboardSouls } from '../registresDuBord';
import { chargeDuNavireDeCampagne, nomDuNavire } from '../carriers';
import { estLeNavireDeCampagne, garderLaCoque, lierLaCoqueDeCampagne, reserveDeLaCoque } from '../monde/coqueDeCampagne';
import type { CombattantDeRencontreOuTrajet } from '../monde/coqueDeCampagne';
import type { TravelPlan } from '../devisDeTrajet';
import { WORLD_STEP_OWNER } from '../pendings/cascade';
import { porteursABord } from '../conseilDeBord';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { vehicleCombatant } from '../../engine/vehicle';
import type { OpsCtx } from '../../engine/ops/contexte';
import { damageHull, healHull } from '../monde/shipDamage';
import type { LotDeCoque } from '../monde/shipDamage';
import { hasCondition } from '../../engine/conditions';
import { poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { blessuresPosees, poserLesBlessures } from '../../engine/characteristics';
import { etatDeLaJauge, facteurDeLaJauge, noterLeFacteur, oublierLesFacteurs } from '../../engine/jauges';
import { facteursDuConstat, jaugeDuMoral } from '../../engine/crewMorale';
import { mangerLaCale, noterLeRepas } from '../../engine/provisions';
import { etatsDesCritiques, remettreLaPiece, synchroniserLesEtatsNavals } from '../../engine/shipCritical';
import type { Combatant, LigneDeDR, NavalTraitRef } from '../../engine/types';
import { RULE_REF } from '../../engine/ruleRefs';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel, EtatObserve, Jeu } from '../etat';
import { fixerLUsureDuMateriel } from '../incendieDeCoque';
import { t } from '../../i18n';
import { touchActors } from '../combatOrParty';
import { faitsDesVivres, navireVise } from '../navireOps';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Applique } from '../../engine/faits';
import { hullArmourBonus, hullNavalTraits } from '../../engine/navalTraits';
import { garanti } from '../../lib/garanti';
import { foulingEffects } from '../../engine/seaNavigation';
import { navireIntact, sommeDesModificateurs } from '../../engine/seaVoyage';

/** Notifie les abonnés d'une mutation IN-PLACE d'un membre de `party` (héros/`diseases`) — les
 *  appliers de maladie de mer (Scorbut, Mal de mer, Tonneau d'eau) mutent `hero` par référence
 *  puis appellent CECI pour faire recopier l'array. */
export function touchParty(get: Get, set: Set): void {
  set({ party: [...get().party] });
}

/**
 * VIVRES de l'équipage PNJ sur `days` jour(s) depuis l'heure de jeu, sur `vessel.provisions` (`mangerLaCale`), leurs
 * faits dits sur la coque. Le facteur de Moral du dernier jour (constats `disette`, `famine` et `vivreSeul` de
 * `crew-morale.json`) se note au prochain recalcul, à la place de celui d'un jour précédent ; le repas
 * de chaque jour écrit le régime de bord de l'équipage collectif (`noterLeRepas`). `provisions` absent : aucune
 * consommation. MDG 74 l.13, l.26, l.36, l.41, l.49, MDG 75 l.29-31, MDG 76 l.5, l.29 ; #245 ; #1652 ; #4058 ; #4243
 */
export function consumeCrewProvisions(get: Get, set: Set, days: number): EntreeDuJournal[] {
  const { vessel, gameTime: now, catalogue } = get();
  if (!vessel) return [];
  const { crew, troupe } = shipboardSouls(get());
  const bouches = crew + troupe;
  const need = bouches * Math.max(0, days);
  if (vessel.provisions == null || need <= 0) return [];
  const { lots: provisions, manque, aJeun, repas } = mangerLaCale(vessel.provisions, bouches, days, now, catalogue);
  const vivre = repas[repas.length - 1];
  const constat = facteursDuConstat((fait) => (manque > 0 ? fait === (aJeun ? 'famine' : 'disette') : typeof fait === 'object' && fait.vivreSeul.id === vivre), catalogue);
  const deNourriture = facteursDuConstat((fait) => fait === 'disette' || fait === 'famine' || typeof fait === 'object', catalogue);
  const jauge = jaugeDuMoral(catalogue);
  const moral = constat.reduce((e, id) => noterLeFacteur(e, jauge, facteurDeLaJauge(jauge, id)), oublierLesFacteurs(etatDeLaJauge(vessel.jauges, jauge), deNourriture));
  set({ vessel: { ...vessel, provisions, jauges: { ...vessel.jauges, [jauge.id]: moral } } });
  const equipage = porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER);
  if (equipage) {
    for (const r of repas) noterLeRepas(equipage.porteur, r, catalogue);
    equipage.ecrire();
  }
  const coque = navireVise(get())?.coque;
  return coque ? faitsDesVivres(coque, vessel.provisions, provisions, { libelle: t('sv.sourceRepasDeLEquipage') }, catalogue) : [];
}

/** RECHARGE les Blessures du Combattant-coque de trajet depuis `vessel.wounds` — SOURCE UNIQUE (#296).
 *  Réutilisée au build du plan (`voyageShip`/`riverHull`, coque de trajet REPART de l'état sauvegardé)
 *  et à la reprise d'un voyage interrompu (`reprendreLeVoyage`, ex. combat naval : le writeback de
 *  `finalizeBattle` sur `vessel.wounds` doit se propager à la coque de trajet, sinon le prochain
 *  `persistHullWounds` l'écraserait avec sa valeur PRÉ-combat périmée — c'est le bug caché du #296). */
export function syncHullWoundsFromVessel(hull: Combatant, vessel: Pick<CampaignVessel, 'wounds'>, cat: Catalogue): void {
  if (vessel.wounds) poserLesBlessures(hull, blessuresPosees(hull, vessel.wounds.max, Math.min(vessel.wounds.current, vessel.wounds.max), cat));
}

/** MDG 69 l.15, MDG 70 l.41, l.58-66 ; MSRC 30 l.13 ; DPG 30 l.117 ; SYL 09 l.135 */
export function synchroniserAvariesDuNavire(hull: Combatant, vessel: Pick<CampaignVessel, 'wounds' | 'criticals' | 'conditions' | 'jauges' | 'etatsJusquAuNettoyage'>, cat: Catalogue): void {
  syncHullWoundsFromVessel(hull, vessel, cat);
  hull.critEntriesSuffered = vessel.criticals ? [...vessel.criticals] : undefined;
  synchroniserLesEtatsNavals(hull, { conditions: vessel.conditions ?? [] }, cat);
  for (const etat of vessel.etatsJusquAuNettoyage ?? []) if (!hasCondition(hull, etat, cat)) poserLEtat(hull, etat, 1, cat, { auteur: null });
  const reserve = reserveDeLaCoque(hull, vessel.jauges, cat);
  if (Object.keys(reserve).length) hull.jauges = reserve;
}

export const REPARATION_TEMPORAIRE = 'reparation-temporaire';

export const VOIE_D_EAU = 'voie-d-eau';

/** La coque percée d'un bateau de rivière : ses pions, les Rounds passés sans réparation. MSRC 29 l.57-61 */
export const COQUE_PERCEE = 'coque-percee';

/** Les Blessures critiques `criticals` du navire `vessel`, et sur sa coque les États que posaient les Critiques réparés :
 *  rend leur retrait. MDG 70 l.19-25, l.87-91 ; MDG 80 l.43 */
export function fixerLesCritiquesDuNavire(get: Get, set: Set, vessel: CampaignVessel, criticals: string[]): Applique {
  const pieces = structuredClone(vessel.pieces);
  for (const cle of critiquesReparees(vessel.criticals, criticals)) remettreLaPiece({ postes: pieces }, cle, get().catalogue);
  const prochain = { ...vessel, criticals, reparationsEnCours: ouvragesDesCritiques(vessel.reparationsEnCours, criticals), ...(pieces ? { pieces } : {}) };
  const plan = get().travelPlan;
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  const { catalogue } = get();
  set({ vessel: prochain });
  const hull = coque ? { ...coque, conditions: structuredClone(coque.conditions) } : voyageShip(get)?.hull;
  if (!hull) return [];
  if (coque && plan) {
    synchroniserAvariesDuNavire(hull, prochain, catalogue);
    hull.reparationsEnCours = prochain.reparationsEnCours;
    set({ travelPlan: { ...plan, vehicle: hull } });
  }
  const leves = leverLesEtatsRepares(hull, vessel.criticals, criticals, catalogue);
  persistHullWounds(get, set, hull);
  return leves;
}

/** Les Critiques d'`avant` que le registre `apres` n'a plus, chacun compté. MDG 70 l.41 */
function critiquesReparees(avant: readonly string[] | undefined, apres: readonly string[]): string[] {
  const restent = [...apres];
  return (avant ?? []).filter((cle) => {
    const rang = restent.indexOf(cle);
    if (rang >= 0) restent.splice(rang, 1);
    return rang < 0;
  });
}

/** Ce que garde d'`ouvrages` le registre `criticals` : ceux de ses Critiques. LDB 12 l.170-174 */
const ouvragesDesCritiques = (ouvrages: Combatant['reparationsEnCours'], criticals: readonly string[]): Combatant['reparationsEnCours'] => {
  const gardes = Object.entries(ouvrages ?? {}).filter(([cle]) => criticals.includes(cle));
  return gardes.length ? Object.fromEntries(gardes) : undefined;
};

/** Ôte de `coque` les pions d'État que les Critiques `avant` posaient et que ceux d'`apres` ne posent plus ; un État qui ne se cumule
 *  pas reste tant qu'un d'eux le pose, ou qu'un autre État de `coque` l'emporte (`retireAvec`). MDG 70 l.19-25, l.87-91 ; EDOC 044 l.93, EDOC 047 l.34 */
function leverLesEtatsRepares(coque: Combatant, avant: readonly string[] | undefined, apres: readonly string[], cat: Catalogue): Applique {
  const restants = etatsDesCritiques(apres, cat);
  return [...etatsDesCritiques(avant, cat)].flatMap(([id, pions]) => {
    const { nonCumulable, retireAvec } = entreeDe('etats', id, cat) ?? {};
    if (retireAvec?.some((e) => hasCondition(coque, e, cat))) return [];
    const restent = restants.get(id) ?? 0;
    const n = nonCumulable && restent ? 0 : pions - restent;
    return n > 0 && hasCondition(coque, id, cat) ? retirerLEtat(coque, id, n, cat) : [];
  });
}

/** RECHARGE sur la coque neuve `hull` les avaries du navire `vessel` (`synchroniserAvariesDuNavire`), les effets qu'il porte et ses
 *  Améliorations, leur Blindage posé. HEPG 46 l.137 ; MDG 56 l.41-43 */
export function rechargerLeNavire(hull: Combatant, vessel: CampaignVessel, cat: Catalogue): void {
  synchroniserAvariesDuNavire(hull, vessel, cat);
  if (vessel.effets) hull.activeEffects = structuredClone(vessel.effets);
  hull.upgrades = vessel.upgrades ? [...vessel.upgrades] : undefined;
  hull.armour = blindageDuNavire(hull, vessel, cat);
}

/** Les PA de la coque `hull` du navire `vessel`, son Blindage rouillé quand elle est Salie. MDG 56 l.41-43. PUR. */
const blindageDuNavire = (hull: Combatant, vessel: CampaignVessel, cat: Catalogue): Combatant['armour'] =>
  ({ ...hull.armour, corps: hullArmourBonus(hullNavalTraits(hull, cat), (vessel.fouling?.niveau ?? 0) > 0, cat) });

/** L'Amélioration `id` de la coque en trajet est abîmée, sur le navire de campagne comme sur elle. MSRC 39 l.35 */
export function abimerLAmelioration(get: Get, set: Set, id: string): void {
  const { travelPlan: plan, vessel } = get();
  const coque = garanti(plan?.vehicle, id, 'coque en trajet');
  const abimees = (upgrades: NavalTraitRef[] = []): NavalTraitRef[] =>
    (upgrades.some((u) => u.id === id) ? upgrades.map((u) => (u.id === id ? { ...u, endommagee: true } : u)) : [...upgrades, { id, endommagee: true }]);
  set({
    travelPlan: { ...garanti(plan, id, 'trajet'), vehicle: { ...coque, upgrades: abimees(coque.upgrades) } },
    ...(vessel && coqueDuNavireDeCampagne(plan, vessel) ? { vessel: { ...vessel, upgrades: abimees(vessel.upgrades) } } : {}),
  });
}

/** Le Blindage de la coque en trajet suit les Salissures du navire de campagne. MDG 56 l.43 */
export function accorderLeBlindage(get: Get, set: Set): void {
  const { travelPlan: plan, vessel, catalogue } = get();
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  if (plan && vessel && coque) set({ travelPlan: { ...plan, vehicle: { ...coque, armour: blindageDuNavire(coque, vessel, catalogue) } } });
}

/** Les Blessures critiques `criticals` de `coque`, au combat comme au trajet. MDG 70 l.41 */
export function fixerLesCritiquesDeLaCoque(get: Get, set: Set, coque: Combatant, criticals: string[]): Applique {
  const { battle, vessel, catalogue } = get();
  if (!battle && vessel && estLeNavireDeCampagne(coque, vessel)) return fixerLesCritiquesDuNavire(get, set, vessel, criticals);
  const leves = leverLesEtatsRepares(coque, coque.critEntriesSuffered, criticals, catalogue);
  for (const cle of critiquesReparees(coque.critEntriesSuffered, criticals)) remettreLaPiece(coque, cle, catalogue);
  coque.critEntriesSuffered = criticals;
  coque.reparationsEnCours = ouvragesDesCritiques(coque.reparationsEnCours, criticals);
  set(touchActors(get()));
  if (vessel && estLeNavireDeCampagne(coque, vessel)) fixerLUsureDuMateriel(get, set, { criticals, reparationsEnCours: coque.reparationsEnCours });
  return leves;
}

/** Le navire de campagne, ses données de type et sa COQUE de trajet sur la voie `voie` (Blessures PERSISTÉES, #30). */
export function voyageShip(get: Get<EtatObserve & Partial<CatalogueDeLaPartie>>, voie?: string): { vessel: CampaignVessel; hull: Combatant } | null {
  const s = get();
  const vessel = s.vessel;
  if (!vessel) return null;
  const cat = catalogueDu(s);
  const v = entreeDe('vehicles', vessel.vehicleId, cat);
  if (!v?.ship) return null;
  const hull = vehicleCombatant(v, vessel.uid, voie);
  if (!hull) return null;
  hull.camp = 'groupe';
  lierLaCoqueDeCampagne(hull, vessel);
  hull.label = nomDuNavire(vessel, cat); // #230 — le rendu reste keyé par creatureId
  rechargerLeNavire(hull, vessel, cat);
  hull.saboteurDR = vessel.saboteurDR;
  hull.cargoEnc = chargeDuNavireDeCampagne(s, cat); // #243 — surcharge (cargoOverload) sur la manœuvre de trajet
  return { vessel, hull };
}

/** Ce que la carène du navire `vessel` retire à la minute `now` à son M, à sa Manœuvre et à ses Tests de Navigation : ses Salissures,
 *  et les modificateurs que ses événements de bord y ont posés. MDG 62 l.40-49 ; MDG 79 l.72, l.74, l.91. PUR. */
export function careneDuNavire(vessel: Pick<CampaignVessel, 'fouling' | 'modificateurs'> | null | undefined, now: number, cat: Catalogue): NonNullable<Combatant['carene']> {
  const { mMod, manDR, navDR } = foulingEffects(vessel?.fouling?.niveau ?? 0, cat);
  const pose = (axe: 'm' | 'manDR') => sommeDesModificateurs(vessel?.modificateurs, now, axe);
  return { m: mMod + pose('m'), manDR: manDR + pose('manDR'), navDR };
}

/** Ce que la carène du navire de campagne retire à un Test de Navigation. MDG 62 l.49 */
export const drDeLaCarene = (get: Get): LigneDeDR[] => {
  const { vessel, gameTime, catalogue } = get();
  const { navDR } = careneDuNavire(vessel, gameTime, catalogue);
  return navDR ? [{ label: refLabel('regles', { id: 'salissures-navire' }, undefined, catalogue), famille: 'jet', dr: navDR, ref: RULE_REF['salissures-navire'] }] : [];
};

/** La coque de trajet quand le voyage porte cette instance du navire de campagne. */
export function coqueDuNavireDeCampagne(plan: TravelPlan | null | undefined, vessel: CampaignVessel | null | undefined): Combatant | undefined {
  const coque = plan?.vehicle;
  if (estLeNavireDeCampagne(coque, vessel)) return coque;
}

/** Repèse la charge du navire de campagne sur ses coques de trajet et de bataille. MDG 54 l.69-78 */
export function peserLaCoque(get: Get): void {
  const s = get();
  for (const coque of [s.travelPlan?.vehicle, ...(s.battle?.combatants ?? [])])
    if (coque && estLeNavireDeCampagne(coque, s.vessel)) coque.cargoEnc = chargeDuNavireDeCampagne(s, s.catalogue);
}

function avecBlessuresDeCoque(vessel: CampaignVessel, current: number, max: number): CampaignVessel {
  const usure = Math.min(vessel.usure ?? 0, Math.max(0, max - current));
  return { ...vessel, wounds: { current, max }, ...(vessel.usure === undefined ? {} : { usure: usure || undefined }) };
}

/** Montre au jeu la coque de trajet mutée en place, puis PERSISTE les Blessures, les États persistants et la réserve de `coque`,
 *  celle du trajet par défaut, sur le navire de campagne (#30) — l'UNIQUE écriture `vessel.wounds` (#296), `vessel.conditions` et,
 *  pour une jauge de véhicule, `vessel.jauges`. La coque du trajet reçoit la réserve et les cadences d'une autre `coque`.
 *  La coque mise à l'eau (`TravelPlan.aLEau`) s'écrit à sa possession.
 *  Rien à persister si `coque` n'est pas le navire de campagne (bateau de route fluviale sans navire de campagne). */
export function persistHullWounds(get: Get, set: Set, coque: CombattantDeRencontreOuTrajet | undefined = get().travelPlan?.vehicle): void {
  const { travelPlan, vessel, catalogue } = get();
  const montre = { travelPlan: travelPlan && { ...travelPlan } };
  if (coque && coque === travelPlan?.aLEau)
    return set({ ...montre, possessions: get().possessions.map((p) => (p.uid === coque.id && p.nature === 'vehicule' ? garderLaCoque(p, coque, catalogue) : p)) });
  if (!vessel || !coque || !estLeNavireDeCampagne(coque, vessel)) return set(montre);
  const etats = { conditions: vessel.conditions ?? [] };
  synchroniserLesEtatsNavals(etats, coque, catalogue);
  const reserve = reserveDeLaCoque(coque, coque.jauges, catalogue);
  const trajet = coqueDuNavireDeCampagne(travelPlan, vessel);
  if (trajet && trajet !== coque) {
    if (coque.cadences) trajet.cadences = { ...coque.cadences };
    if (Object.keys(reserve).length) trajet.jauges = { ...reserve };
  }
  set({ ...montre, vessel: {
    ...avecBlessuresDeCoque(vessel, coque.wounds.current, coque.wounds.max), conditions: etats.conditions.length ? etats.conditions : undefined,
    ...(Object.keys(reserve).length ? { jauges: { ...vessel.jauges, ...reserve } } : {}),
  } });
}

const NAUFRAGE = 'naufrage';

/** La coque du trajet a coulé. MDG 70 l.23 ; MSRC 28 l.24, MSRC 29 l.59 */
export const aCoule = (s: Pick<Jeu, 'travelPlan'> & Partial<CatalogueDeLaPartie>): boolean => !!s.travelPlan?.vehicle && hasCondition(s.travelPlan.vehicle, NAUFRAGE, catalogueDu(s));

/** Écrit au navire de campagne, et à sa coque de trajet, les effets à l'horloge que porte la coque `coque`. HEPG 46 l.137 */
export function ecrireLesEffetsDuNavire(get: Get, set: Set, coque: Combatant): void {
  const { vessel, travelPlan: plan } = get();
  if (!vessel) return;
  const { effets: anciens, ...navire } = vessel;
  const effets = structuredClone((coque.activeEffects ?? []).filter((e) => e.duration.scale === 'clock'));
  if (!effets.length && !anciens) return;
  const trajet = coqueDuNavireDeCampagne(plan, vessel);
  set({
    vessel: { ...navire, ...(effets.length ? { effets } : {}) },
    ...(plan && trajet && trajet !== coque ? { travelPlan: { ...plan, vehicle: { ...trajet, activeEffects: structuredClone(effets) } } } : {}),
  });
}

/** Fixe ABSOLUMENT les Blessures de coque du navire de campagne (effet d'auteur `adjustVessel`, #308) —
 *  écrit `vessel.wounds` PUIS resynchronise la copie de travail `travelPlan.vehicle` si un voyage est
 *  actif dessus (sinon la prochaine `persistHullWounds` l'écraserait avec la valeur pré-effet périmée,
 *  même trou que #296 côté delta). */
export function setVesselHull(get: Get, set: Set, current: number, max: number): void {
  const vessel = get().vessel;
  if (!vessel) return;
  const reste = Math.max(0, Math.min(current, max));
  const plan = get().travelPlan;
  const coque = coqueDuNavireDeCampagne(plan, vessel);
  set({
    vessel: avecBlessuresDeCoque(vessel, reste, max),
    ...(plan && coque ? { travelPlan: { ...plan, vehicle: { ...coque, wounds: blessuresPosees(coque, max, reste, get().catalogue) } } } : {}),
  });
}

/** Inflige `amount` Dégâts à la coque de TRAJET (`hull`, `travelPlan.vehicle`) et PERSISTE aussitôt sur
 *  `vessel.wounds` (#296) — UNE écriture, jamais un `damageHull` orphelin de sa persistance (c'était le
 *  double chemin : certains sites persistaient au coup par coup, d'autres seulement en fin de jour, la
 *  fenêtre entre les deux pouvait écraser une valeur plus fraîche écrite ailleurs, ex. fin de combat naval). Aucun à un navire que
 *  rien ne casse (`navireIntact`), hors une réparation qui cède (`sansDeduction`). ISS 14 l.19 */
export function damageVesselHull(get: Get, set: Set, hull: Combatant, amount: number, lot: LotDeCoque): EntreeDuJournal[] {
  if (!lot.sansDeduction && estLeNavireDeCampagne(hull, get().vessel) && navireIntact(get().vessel?.modificateurs, get().gameTime)) return [];
  const j = damageHull(hull, amount, { ...lot, idNeuf: get().forgerUnId });
  persistHullWounds(get, set);
  return j;
}

/** Restaure `amount` Blessures à la coque de TRAJET et PERSISTE aussitôt sur `vessel.wounds` — pendant
 *  de `damageVesselHull` pour les soins. */
export function healVesselHull(get: Get, set: Set, hull: Combatant, amount: number, lot: Pick<OpsCtx, 'label' | 'source'>): EntreeDuJournal[] {
  const j = healHull(hull, amount, { ...lot, idNeuf: get().forgerUnId });
  persistHullWounds(get, set);
  return j;
}

export interface NavireEnRoute {
  vehicleId: string | undefined;
  upgrades?: NavalTraitRef[];
  criticals?: string[];
  conditions?: Combatant['conditions'];
  propulsionVoulue?: string;
}

export function navireDeLaCoque(hull: Combatant): NavireEnRoute {
  return { vehicleId: hull.creatureId, upgrades: hull.upgrades, criticals: hull.critEntriesSuffered, conditions: hull.conditions, propulsionVoulue: hull.propulsionVoulue };
}
