/**
 * CONSTRUIRE UN NAVIRE (MDG 12 l.110-166) + INSTALLATION D'AMÉLIORATIONS (l.197-366) + RÉPARATIONS
 * (ch.13 l.639-651) — couche PURE, données verbatim dans `ship-construction.json` / `naval-traits.json`
 * (`install`) / `sea-navigation.json` (`reparation`).
 *
 * Construction en 4 étapes (l.110) : « la Taille du bateau ; son mode de propulsion ; si son style
 * affecte ou non la manœuvrabilité, la vitesse ou l'espace pour la cargaison ; et si des Traits ou des
 * Améliorations s'appliquent au navire. »
 *  1. Taille (l.114-129) : le tableau CARACTÉRISTIQUES DE BATEAU STANDARD donne coût/équipage/M/E/B/Contenance.
 *  2. Propulsion (l.131-133) : « Choisissez la méthode de propulsion principale et réduisez le Mouvement
 *     de l'autre méthode de 2 (jusqu'à un minimum de 3). À noter que les plus grandes catégories de
 *     vaisseaux ne peuvent pas être propulsés à la rame. »
 *  3. Manœuvrabilité (l.135-143) : −2 DR → −40 % ; −1 DR → −20 % ; +1 DR → +20 %.
 *  4. Vitesse (l.145-164) : Escargot… Foudroyant (M ±, Contenance ±%, Man, coût ±%).
 *  Traits de construction (l.167-193) : Peu maniable (−10 %/niveau), Renforcé (+10 E, −10 % Contenance,
 *  +10 %/niveau), Robuste (+10 %), Solide (+30 % B, −10 % Contenance, +20 %/niveau).
 *
 * Améliorations : les six barèmes MSRC 12 l.54-135 indexent le coût et le poids sur le type de bateau.
 * MDG 12 l.197-366 porte les barèmes de longueur et les taux par tranche de 5 m ou par cabine.
 * La Coque de course prend ses tranches de 10 m sur le gabarit fluvial (MSRC 12 l.21-25).
 *
 * Réparations (ch.13 l.639-651) : constructeur naval au port — « 1 CO par Blessure restaurée. Chaque
 * Test réussi prend 1d10 heures de travail et restaure 1d10 Blessures » ; Métier (Charpentier) à −10
 * (l.641) ; réparations TEMPORAIRES (l.647-651) : Complexe (−10) à Très Difficile (−30), 1 h et 1d10
 * Blessures par réparation, puis Test d'Endurance par jour de voyage et à chaque Manœuvre — chaque
 * échec inflige 1d10−4 Dégâts. Lissage : réparation +50 % sinon perte du bénéfice (ch.12 l.295).
 */
import { findTableEntry } from './tables';
import { reverseRoll } from './tests';
import { reparationMaritime } from './seaNavigation';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { datasetDe } from '../data/schemas/datasets';
import type * as steamBreakdown from '../data/schemas/defs/steam-breakdown';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { getTestPolicy } from './testPolicy';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Combatant, NavalTraitRef, VehicleData } from './types';
import type { DerivationDeTouche, ShipRig } from './combat';
import { navalTraitsDe } from './navalTraits';
import { isVehicle, premiereVoie, type CoqueEnVoie } from './coque';
import { dureeEnJours } from './clock';

export { hullShipSize, shipSizeOfLength } from './coque';

type ShipSize = Catalogue['ship-construction.json']['standard'][number]['size'];
type NavalInstall = NonNullable<EntreeDuDataset<'navalTraits'>['install']>;
type InstallBareme = NavalInstall['installation'];
type InstallBand = Exclude<InstallBareme, 'modele'>['bands'][number];

/** Compétence de la personne au moteur (MDG 12 l.315-328). */
export const STEAM_SKILL = { id: 'metier', spec: 'ingenieur' } as const;

/** Une propulsion d'un navire sur une voie : son entrée, M, Compétence de Navigation, gréement (colonne de
 *  Localisation, MDG 13), équipage minimum (É), carburant. */
export interface PropulsionDuNavire {
  propulsion: EntreeDuDataset<'propulsions'>;
  m: number;
  competence: RefDesignee;
  rig: ShipRig | null;
  /** MDG 12 l.43 ; apportée par un Trait : celui de la première de conception (#2853, lecture 2). */
  crew: number;
  /** DPG 29 l.58 */
  pointe?: number;
  /** EER 014 l.43 ; DPG 29 l.52, l.66 */
  carburant?: NonNullable<VehicleData['propulsions']>[number]['carburant'];
}

/** Gréement des propulsions de CONCEPTION d'un véhicule, deux colonnes ensemble = `mixte` (MDG 13 l.568-582) ; `null` =
 *  aucune propulsion à colonne. PUR. */
export function rigDuNavire(vehicule: Pick<VehicleData, 'propulsions'>, cat: Catalogue = catalogueDuProcessus()): ShipRig | null {
  const colonnes = new Set((vehicule.propulsions ?? []).flatMap((p) => entreeDe('propulsions', p.propulsion.id, cat)?.colonne ?? []));
  return colonnes.size > 1 ? 'mixte' : [...colonnes][0] ?? null;
}

/** La coque `c` porte-t-elle des voiles, seules ou avec des avirons (`rigDuNavire`) ? LDB 42 l.17, l.51 */
export function estAVoiles(c: Pick<Combatant, 'creatureId'>, cat: Catalogue): boolean {
  const vehicule = entreeDe('vehicles', c.creatureId, cat);
  const rig = vehicule && rigDuNavire(vehicule, cat);
  return rig === 'voile' || rig === 'mixte';
}

/** La table de coque d'un véhicule : la sienne, sinon celle de la voie qu'il fait quand il sait la lire, sinon celle de sa
 *  première voie. Une table sans colonne de gréement ne se lit qu'à une voie du véhicule. MSRC 07 l.48-94 ; MDG 13 l.568-582, l.656-756 ;
 *  EDOC 07 l.334 ; EER 014 l.49-58. PUR. */
export function tableDeLaCoque(coque: CoqueEnVoie, cat: Catalogue = catalogueDuProcessus()): EntreeDuDataset<'tablesDeCoque'> | undefined {
  const vehicule = entreeDe('vehicles', coque.creatureId, cat);
  if (vehicule?.tableDeCoque) return entreeDe('tablesDeCoque', vehicule.tableDeCoque.id, cat);
  const deLaVoie = (voie: string | undefined) => entreeDe('tablesDeCoque', entreeDe('voiesDeDeplacement', voie, cat)?.tableDeCoque?.id, cat);
  const enVoie = deLaVoie(coque.voie);
  const lisible = enVoie?.tirage?.selon === 'propulsion'
    ? !!vehicule && rigDuNavire(vehicule, cat) !== null
    : !!vehicule?.voies.some((v) => v.voie.id === coque.voie);
  return (lisible ? enVoie : undefined) ?? deLaVoie(premiereVoie(coque.creatureId, cat));
}

/** La Localisation que lit sur `coque` le d100 `jet` inversé d'un coup venu du côté `cote`, à une table qui se tire selon le
 *  côté ; `undefined` pour une autre table ou un autre corps. EDOC 07 l.334 ; EER 014 l.49-58. PUR. */
export function localisationDeLaCoque(coque: Pick<Combatant, 'bodyShape'> & CoqueEnVoie, jet: number, cote: DerivationDeTouche['cote'], cat: Catalogue = catalogueDuProcessus()) {
  const tirage = isVehicle(coque) ? tableDeLaCoque(coque, cat)?.tirage : undefined;
  return tirage?.selon === 'cote' ? findTableEntry(tirage.entries, reverseRoll(jet))[cote ?? 'cote'].id : undefined;
}

/** Les propulsions d'un navire, désigné par son couple (id de véhicule, améliorations) comme `navalTraitsDe`, sur la voie
 *  `voie` : celles que ses Traits apportent, puis celles de sa conception, dans leur ordre. MDG 12 l.133-135, l.313 ;
 *  MSRC 12 l.255 ; MDG 13 l.17-24 ; MSRC 07 l.172-178. PUR. */
export function propulsionsDuNavire(
  vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(),
): PropulsionDuNavire[] {
  const vehicule = entreeDe('vehicles', vehicleId, cat);
  if (!vehicule?.propulsions) return [];
  const rig = rigDuNavire(vehicule, cat);
  const mDeLaVoie = vehicule.voies.find((v) => v.voie.id === voie)?.m;
  const conception = vehicule.propulsions.map(({ propulsion: { id }, m, crew, spec, pointe, carburant }): PropulsionDuNavire => {
    const propulsion = garanti(entreeDe('propulsions', id, cat), id, 'propulsion');
    return { propulsion, m: mDeLaVoie ?? m, competence: { ...propulsion.competence, ...(spec ? { spec } : {}) }, rig, crew, ...(pointe === undefined ? {} : { pointe }), ...(carburant ? { carburant } : {}) };
  });
  const apportees = navalTraitsDe(vehicleId, upgrades, cat).flatMap((ref): PropulsionDuNavire[] => {
    const apport = entreeDe('navalTraits', ref.id, cat)?.apporte;
    if (!apport) return [];
    const propulsion = garanti(entreeDe('propulsions', apport.propulsion.id, cat), apport.propulsion.id, 'propulsion');
    return [{ propulsion, m: Object.entries(apport.m ?? {}).find(([id]) => id === voie)?.[1] ?? conception[0].m, competence: { ...propulsion.competence }, rig, crew: conception[0].crew }];
  });
  return [...apportees, ...conception];
}

export interface ShipBuildSpec {
  size: ShipSize;
  /** Id de la propulsion PRINCIPALE (l.131) ; les autres sont réduites de 2, min 3. */
  primary: string;
  /** Garder les propulsions secondaires ? */
  secondary?: boolean;
  /** Modificateur de Manœuvre choisi (−2/−1/0/+1 DR, l.139-143). */
  manDR?: number;
  /** Trait de vitesse (l.149-164), défaut « moyen ». */
  speedTraitId?: string;
  /** Traits de construction (l.167-193) : id (catalogue `naval-traits.json`) → niveau. */
  traits?: { id: string; level: number }[];
}

export interface ShipBuildResult {
  size: ShipSize;
  /** La principale en tête. */
  propulsions: NonNullable<VehicleData['propulsions']>;
  manDR: number;
  e: number;
  b: number;
  capacity: number;
  crew: number;
  /** Coût FINAL en couronnes d'or (base × Σ des modificateurs de %). */
  costGold: number;
  traits: { id: string; level: number }[];
}

/** Construit un navire par les 4 étapes RAW (ch.12 l.108-164) + Traits de construction (l.167-193).
 *  Les % de coût s'appliquent tous AU COÛT DE BASE (« ajoutez 10 % au coût de base ») → additifs. PUR. */
export function buildShip(spec: ShipBuildSpec, cat: Catalogue = catalogueDuProcessus()): ShipBuildResult {
  const shipConstruction = garanti(cat['ship-construction.json'], spec.size, 'document ship-construction.json');
  const std = garanti(shipConstruction.standard.find((r) => r.size === spec.size), spec.size, 'Taille de bateau');
  const speed = shipConstruction.speedTraits.find((s) => s.id === (spec.speedTraitId ?? 'moyen')) ?? shipConstruction.speedTraits[3];
  const manChoice = shipConstruction.manoeuvrability.find((m) => m.manDR === (spec.manDR ?? 0)) ?? { manDR: 0, costPct: 0 };

  // Étapes 2 et 4 — MDG 12 l.133-135, l.149.
  const { secondaryMinM, secondaryMalus } = shipConstruction.propulsion;
  const principale = garanti(std.propulsions.find((p) => p.propulsion.id === spec.primary), spec.primary, 'propulsion de cette Taille de bateau');
  const propulsions = [
    { ...principale, m: principale.m + speed.mMod },
    ...(spec.secondary ? std.propulsions.filter((p) => p !== principale).map((p) => ({ ...p, m: Math.max(secondaryMinM, p.m - secondaryMalus) })) : []),
  ];

  let capacityPct = speed.capacityPct;
  let costPct = manChoice.costPct + speed.costPct;
  let e = std.e;
  let bPct = 0;

  const traits = (spec.traits ?? []).filter((t) => t.level > 0);
  for (const t of traits) {
    const rule = shipConstruction.constructionTraits.find((r) => r.id === t.id);
    if (!rule) continue;
    const level = Math.min(t.level, rule.maxLevel);
    costPct += rule.costPctPerLevel * level;
    if (rule.ePerLevel) e += rule.ePerLevel * level;
    if (rule.bPctPerLevel) bPct += rule.bPctPerLevel * level;
    if (rule.capacityPctPerLevel) capacityPct += rule.capacityPctPerLevel * level;
  }

  return {
    size: spec.size,
    propulsions,
    manDR: manChoice.manDR + speed.manDR,
    e,
    b: Math.round(std.b * (1 + bPct / 100)),
    capacity: Math.max(0, Math.round(std.capacity * (1 + capacityPct / 100))),
    crew: std.crew,
    costGold: Math.round(std.costGold * (1 + costPct / 100)),
    traits: traits.map((t) => ({ id: t.id, level: Math.min(t.level, shipConstruction.constructionTraits.find((r) => r.id === t.id)?.maxLevel ?? t.level) })),
  };
}

// ── Installation d'Améliorations (MDG 12 l.197-366, `NavalInstall`) ───────────────────────────

type CoqueAEquiper = { id: string; voies: VehicleData['voies']; ship: Pick<NonNullable<VehicleData['ship']>, 'lengthM'> };

/** MDG 12 l.197-366 ; MSRC 12 l.54-135 */
function bandValue(bands: InstallBand[], lengthM: number, vehicleId: string | undefined, cat: Catalogue): number {
  const bande = bands.find((b) => b.vehicules?.some((id) => id === vehicleId))
    ?? bands.find((b) => b.maxLengthM != null && lengthM <= b.maxLengthM)
    ?? bands[bands.length - 1];
  return dureeEnJours(bande?.value ?? 0, cat);
}

/** Coût (CO), poids (Enc) ou durée de pose (jours) : bande du type ou de la longueur, × multiplicateur
 *  `per:'5m'` (« par tranche de 5 mètres de Taille », l.225/289 — tranches ENTAMÉES comptées) ou
 *  `per:'unite'` (× `units`). `'modele'` (Embarcation de bord) → `null` : le prix est celui du modèle
 *  embarqué, résolu par l'appelant ; sur la durée, l'appelant lit `joursDePose` sous son catalogue. PUR. */
export function installAmount(
  part: InstallBareme,
  coque: CoqueAEquiper | number,
  units = 1,
  voie: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): number | null {
  if (part === 'modele') return null;
  const { id, lengthM } = typeof coque === 'number'
    ? { id: undefined, lengthM: coque }
    : { id: coque.id, lengthM: coque.voies.find((v) => v.voie.id === voie)?.lengthM ?? coque.ship.lengthM };
  const base = bandValue(part.bands, lengthM, id, cat);
  if (part.per === '5m') return base * Math.max(1, Math.ceil(lengthM / 5));
  if (part.per === '10m') return base * Math.max(1, Math.ceil(lengthM / 10)); // MSRC 12 « pour 10 mètres » (Coque de course l.23)
  if (part.per === 'unite') return base * Math.max(1, units);
  return base;
}

/** Coût et poids de pose d'une Amélioration navale. MDG 12 l.197-366 ; MSRC 12 l.21-25, l.54-135. PUR. */
export function installCost(install: NavalInstall, coque: CoqueAEquiper | number, units = 1, cat: Catalogue = catalogueDuProcessus()): { gold: number | null; enc: number | null } {
  return {
    gold: installAmount(install.installation, coque, units, install.voie?.id, cat),
    enc: install.weightEnc ? installAmount(install.weightEnc, coque, units, install.voie?.id, cat) : 0,
  };
}

// ── Réparations (MDG 13 l.639-651) ────────────────────────────────────────────────────────────

/** Facteur du coût de réparation d'une coque lissée ou non. MDG 12 l.297 */
const facteurDeLissage = (lissage: boolean, cat: Catalogue): number =>
  lissage ? 1 + reparationMaritime(cat).lissageRepairSurcoutPct / 100 : 1;

/** Prix au port de `wounds` Blessures restaurées, coque lissée ou non. MDG 13 l.643 ; MDG 12 l.297 */
export const prixDeLaReparation = (wounds: number, lissage: boolean, cat: Catalogue = catalogueDuProcessus()): number =>
  wounds * reparationMaritime(cat).portCostGoldPerWound * facteurDeLissage(lissage, cat);

/** Enc de pièces détachées de navire que coûtent `wounds` Blessures restaurées, tranche entamée comptée, arrondi
 *  au-dessus, coque lissée ou non. MDG 15 l.306 ; MDG 12 l.297 */
export function piecesDeLaReparation(wounds: number, lissage: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  const { piecesEncParTranche: encParTranche, piecesBlessuresParTranche: blessuresParTranche } = reparationMaritime(cat);
  return Math.ceil(Math.ceil(wounds / blessuresParTranche) * encParTranche * facteurDeLissage(lissage, cat));
}

/** Blessures que `enc` Enc de pièces détachées de navire paient au plus, en tranches entières (réciproque de
 *  `piecesDeLaReparation`). MDG 15 l.306 ; MDG 12 l.297 */
export function blessuresPayeesParLesPieces(enc: number, lissage: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  const { piecesEncParTranche: encParTranche, piecesBlessuresParTranche: blessuresParTranche } = reparationMaritime(cat);
  return blessuresParTranche * Math.floor(enc / (encParTranche * facteurDeLissage(lissage, cat)));
}

// ── Panne de Vapeur (MDG 12 l.315-354) ────────────────────────────────────────────────────────

type SteamBreakdownEntry = Catalogue['steam-breakdown.json']['entries'][number];

/** La table des Pannes de Vapeur : son dé, ses rangées et le plafond des Rounds de redémarrage. MDG 12 l.315-354 */
export const pannesDeVapeur = (cat: Catalogue) =>
  datasetDe<typeof steamBreakdown>(garanti(cat['steam-breakdown.json'], 'steam-breakdown', 'document steam-breakdown.json'));

/** MDG 12 l.315-354 */
export function steamBreakdownFor(roll: number, cat: Catalogue = catalogueDuProcessus()): SteamBreakdownEntry {
  return findTableEntry(pannesDeVapeur(cat).entries, roll);
}

/** Le Test de Métier (Ingénieur) déclenche-t-il une Panne de Vapeur (ch.12 l.313) ? Paliers du cœur, CRB 024 l.97-108. */
export function steamBreakdownTriggered(t: { success: boolean; sl: number; isDouble?: boolean }, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !t.success && (!!t.isDouble || t.sl <= -getTestPolicy(cat).paliers.stupefiant);
}
