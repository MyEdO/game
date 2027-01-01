/**
 * CONSTRUIRE UN NAVIRE (MDG 55 l.3-59) + INSTALLATION D'AMÉLIORATIONS (MDG 56 l.3-170) + RÉPARATIONS
 * (MDG 69 l.5-15) — couche PURE, données verbatim dans `ship-construction.json` / `naval-traits.json`
 * (`install`) / `sea-navigation.json` (`reparation`).
 *
 * Construction en 4 étapes (MDG 55 l.5) : « la Taille du bateau ; son mode de propulsion ; si son style
 * affecte ou non la manœuvrabilité, la vitesse ou l'espace pour la cargaison ; et si des Traits ou des
 * Améliorations s'appliquent au navire. »
 *  1. Taille (MDG 55 l.7-22) : le tableau CARACTÉRISTIQUES DE BATEAU STANDARD donne coût/équipage/M/E/B/Contenance.
 *  2. Propulsion (MDG 55 l.28) : « Choisissez la méthode de propulsion principale et réduisez le Mouvement
 *     de l'autre méthode de 2 (jusqu'à un minimum de 3). À noter que les plus grandes catégories de
 *     vaisseaux ne peuvent pas être propulsés à la rame. »
 *  3. Manœuvrabilité (MDG 55 l.28-36) : −2 DR → −40 % ; −1 DR → −20 % ; +1 DR → +20 %.
 *  4. Vitesse (MDG 55 l.38-57) : Escargot… Foudroyant (M ±, Contenance ±%, Man, coût ±%).
 *  Traits de construction (MDG 55 l.60-85) : Peu maniable (−10 %/niveau), Renforcé (+10 E, −10 % Contenance,
 *  +10 %/niveau), Robuste (+10 %), Solide (+30 % B, −10 % Contenance, +20 %/niveau).
 *
 * Améliorations : les six barèmes MSRC 39 l.53-131 indexent le coût et le poids sur le type de bateau.
 * MDG 56 l.3-170 porte les barèmes de longueur et les taux par tranche de 5 m ou par cabine.
 * La Coque de course prend ses tranches de 10 m sur le gabarit fluvial (MSRC 39 l.21-25).
 *
 * Réparations (MDG 69 l.5-15) : constructeur naval au port — « 1 CO par Blessure restaurée. Chaque
 * Test réussi prend 1d10 heures de travail et restaure 1d10 Blessures » ; Métier (Charpentier) à −10
 * (MDG 69 l.7) ; réparations TEMPORAIRES (MDG 69 l.13-15) : Complexe (−10) à Très Difficile (−30), 1 h et 1d10
 * Blessures par réparation, puis Test d'Endurance par jour de voyage et à chaque Manœuvre — chaque
 * échec inflige 1d10−4 Dégâts. Lissage : réparation +50 % sinon perte du bénéfice (MDG 56 l.99).
 */
import { findTableEntry } from './tables';
import { reverseRoll } from './tests';
import { reparationMaritime } from './seaNavigation';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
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

/** Une propulsion d'un navire sur une voie : son entrée, M, Compétence de Navigation, gréement (colonne de
 *  Localisation, MDG 59-70), équipage minimum (É), carburant. */
export interface PropulsionDuNavire {
  propulsion: EntreeDuDataset<'propulsions'>;
  m: number;
  competence: RefDesignee;
  rig: ShipRig | null;
  /** MDG 54 l.43 ; apportée par un Trait : celui de la première de conception (#2853, lecture 2). */
  crew: number;
  /** DPG 29 l.58 */
  pointe?: number;
  /** EER 014 l.43 ; DPG 29 l.52, l.66 */
  carburant?: Extract<NonNullable<VehicleData['propulsions']>[number], { carburant?: unknown }>['carburant'];
}

/** Gréement des propulsions de CONCEPTION d'un véhicule, deux colonnes ensemble = `mixte` (MDG 68 l.4-18) ; `null` =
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
 *  première voie. Une table sans colonne de gréement ne se lit qu'à une voie du véhicule. MSRC 29 l.7-51 ; MDG 68 l.4-18, MDG 70 l.5-102 ;
 *  EDOC 047 l.25 ; EER 014 l.49-58. PUR. */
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

/** Ce que la coque `coque` laisse réparer en route et au chantier : ce que dit sa fiche, sinon sa table. EER 014 l.115 ; EDOC 047 l.42-46 ; #7491. PUR. */
export const reparationsDeLaCoque = (coque: CoqueEnVoie, cat: Catalogue) =>
  entreeDe('vehicles', coque.creatureId, cat)?.reparations ?? tableDeLaCoque(coque, cat)?.reparations;

/** Le DR que compte sans jeter un véhicule attaqué au corps à corps, et sa table (`tables-de-coque.json › drDuDefenseurImmobile`). DPG 28 l.23 ; EW 19 l.116. PUR. */
export function defenseurImmobile(defender: Pick<Combatant, 'bodyShape'> & CoqueEnVoie, cat: Catalogue): { dr: number; table: string } | undefined {
  const table = isVehicle(defender) ? tableDeLaCoque(defender, cat) : undefined;
  return table?.drDuDefenseurImmobile === undefined ? undefined : { dr: table.drDuDefenseurImmobile, table: table.id };
}

/** L'État que la table de `coque` pose à 0 Blessure (`etatAZero`), quand elle le porte. EW 19 l.122. PUR. */
export function etatAZeroTenu(coque: CoqueEnVoie & Pick<Combatant, 'conditions'>, cat: Catalogue): string | undefined {
  const etat = coque.conditions.length ? tableDeLaCoque(coque, cat)?.etatAZero?.id : undefined;
  return etat !== undefined && coque.conditions.some((c) => c.id === etat) ? etat : undefined;
}

/** La Localisation que lit sur `coque` le d100 `jet` inversé d'un coup venu du côté `cote`, à une table qui se tire selon le
 *  côté ; `undefined` pour une autre table ou un autre corps. EDOC 047 l.25 ; EER 014 l.49-58. PUR. */
export function localisationDeLaCoque(coque: Pick<Combatant, 'bodyShape'> & CoqueEnVoie, jet: number, cote: DerivationDeTouche['cote'], cat: Catalogue = catalogueDuProcessus()) {
  const tirage = isVehicle(coque) ? tableDeLaCoque(coque, cat)?.tirage : undefined;
  return tirage?.selon === 'cote' ? findTableEntry(tirage.entries, reverseRoll(jet))[cote ?? 'cote'].id : undefined;
}

/** L'emplacement que lit sur la coque `coque` le d100 `jet` inversé d'un coup, à la colonne de sa propulsion, de son côté `cote` ou à la seule
 *  qu'elle a ; `undefined` sans table ou pour un autre corps. MDG 68 l.7-18 ; MSRC 29 l.7-17 ; EER 014 l.49-58. PUR. */
export function emplacementDuJet(coque: Pick<Combatant, 'bodyShape'> & CoqueEnVoie, jet: number, cote: DerivationDeTouche['cote'], cat: Catalogue): string | undefined {
  const tirage = isVehicle(coque) ? tableDeLaCoque(coque, cat)?.tirage : undefined;
  if (!tirage) return undefined;
  const lu = reverseRoll(jet);
  if (tirage.selon === 'cote') return localisationDeLaCoque(coque, jet, cote, cat);
  if (tirage.selon === 'aucun') return findTableEntry(tirage.entries, lu).localisation.id;
  const vehicule = entreeDe('vehicles', coque.creatureId, cat);
  const greement = vehicule ? rigDuNavire(vehicule, cat) : null;
  return greement ? findTableEntry(tirage.entries, lu)[greement].id : undefined;
}

/** La `propulsion` porte-t-elle la Localisation : une des siennes, ou son moteur ? MDG 70 l.49-102 ; MDG 56 l.117 */
export const porteLaLocalisation = ({ moteur, localisations }: Pick<PropulsionDuNavire['propulsion'], 'moteur' | 'localisations'>, localisation: string): boolean =>
  moteur?.id === localisation || localisations.some((l) => l === localisation);

/** La Localisation existe-t-elle sur `coque` : celle qu'une propulsion porte veut une telle propulsion à bord. MDG 68 l.7-18.
 *  PUR. */
export function localisationApplicable(coque: Pick<Combatant, 'creatureId' | 'upgrades'>, localisation: string, cat: Catalogue): boolean {
  const porteuses = collectionDuCatalogue('propulsions', cat).filter((p) => porteLaLocalisation(p, localisation));
  if (!porteuses.length) return true;
  const aBord = [
    ...(entreeDe('vehicles', coque.creatureId, cat)?.propulsions ?? []).map((p) => p.propulsion.id),
    ...navalTraitsDe(coque.creatureId, coque.upgrades, undefined, cat).flatMap(({ id }) => entreeDe('navalTraits', id, cat)?.apporte?.propulsion.id ?? []),
  ];
  return porteuses.some((p) => aBord.some((id) => id === p.id));
}

/** Les propulsions d'un navire, désigné par son couple (id de véhicule, améliorations) comme `navalTraitsDe`, sur la voie
 *  `voie` : celles que ses Traits apportent, puis celles de sa conception, dans leur ordre. MDG 55 l.26-28, MDG 56 l.115 ;
 *  MSRC 39 l.248 ; MDG 60 l.7-14 ; MSRC 32 l.21-27. PUR. */
export function propulsionsDuNavire(
  vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(),
): PropulsionDuNavire[] {
  const vehicule = entreeDe('vehicles', vehicleId, cat);
  if (!vehicule?.propulsions) return [];
  const rig = rigDuNavire(vehicule, cat);
  const mDeLaVoie = vehicule.voies.find((v) => v.voie.id === voie)?.m;
  const conception = vehicule.propulsions.flatMap((p): PropulsionDuNavire[] => {
    const { propulsion: { id }, m, crew, spec } = p;
    const pointe = 'pointe' in p ? p.pointe : undefined;
    const carburant = 'carburant' in p ? p.carburant : undefined;
    if (m === undefined || crew === undefined) return [];
    const propulsion = garanti(entreeDe('propulsions', id, cat), id, 'propulsion');
    return [{ propulsion, m: mDeLaVoie ?? m, competence: { ...propulsion.skill, ...(spec ? { spec } : {}) }, rig, crew, ...(pointe === undefined ? {} : { pointe }), ...(carburant ? { carburant } : {}) }];
  });
  const apportees = navalTraitsDe(vehicleId, upgrades, undefined, cat).flatMap((ref): PropulsionDuNavire[] => {
    const apport = entreeDe('navalTraits', ref.id, cat)?.apporte;
    if (!apport) return [];
    const propulsion = garanti(entreeDe('propulsions', apport.propulsion.id, cat), apport.propulsion.id, 'propulsion');
    return [{ propulsion, m: Object.entries(apport.m ?? {}).find(([id]) => id === voie)?.[1] ?? conception[0].m, competence: { ...propulsion.skill }, rig, crew: conception[0].crew }];
  });
  return [...apportees, ...conception];
}

export interface ShipBuildSpec {
  size: ShipSize;
  /** Id de la propulsion PRINCIPALE (MDG 55 l.28) ; les autres sont réduites de 2, min 3. */
  primary: string;
  /** Garder les propulsions secondaires ? */
  secondary?: boolean;
  /** Modificateur de Manœuvre choisi (−2/−1/0/+1 DR, MDG 55 l.32-36). */
  manDR?: number;
  /** Trait de vitesse (MDG 55 l.42-57), défaut « moyen ». */
  speedTraitId?: string;
  /** Traits de construction (MDG 55 l.60-85) : id (catalogue `naval-traits.json`) → niveau. */
  traits?: { id: string; level: number }[];
}

export interface ShipBuildResult {
  size: ShipSize;
  /** La principale en tête. */
  propulsions: EntreeDuDataset<'shipHullSizes'>['propulsions'];
  manDR: number;
  e: number;
  b: number;
  capacity: number;
  crew: number;
  /** Coût FINAL en couronnes d'or (base × Σ des modificateurs de %). */
  costGold: number;
  traits: { id: string; level: number }[];
}

/** Construit un navire par les 4 étapes RAW (MDG 55 l.3-57) + Traits de construction (MDG 55 l.60-85).
 *  Les % de coût s'appliquent tous AU COÛT DE BASE (« ajoutez 10 % au coût de base ») → additifs. PUR. */
export function buildShip(spec: ShipBuildSpec, cat: Catalogue = catalogueDuProcessus()): ShipBuildResult {
  const shipConstruction = garanti(cat['ship-construction.json'], spec.size, 'document ship-construction.json');
  const std = garanti(shipConstruction.standard.find((r) => r.size === spec.size), spec.size, 'Taille de bateau');
  const speed = shipConstruction.speedTraits.find((s) => s.id === (spec.speedTraitId ?? 'moyen')) ?? shipConstruction.speedTraits[3];
  const manChoice = shipConstruction.manoeuvrability.find((m) => m.manDR === (spec.manDR ?? 0)) ?? { manDR: 0, costPct: 0 };

  // Étapes 2 et 4 — MDG 55 l.26-28, l.42.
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

// ── Installation d'Améliorations (MDG 56 l.3-170, `NavalInstall`) ───────────────────────────

type CoqueAEquiper = { id: string; voies: VehicleData['voies']; ship?: Pick<NonNullable<VehicleData['ship']>, 'longueurM'> };

/** La valeur de la bande qui nomme le véhicule `vehicleId`, sinon de celle de sa longueur ; `null` d'un véhicule sans longueur, ou d'un barème qui n'en dit aucune.
 *  MDG 56 l.3-170 ; MSRC 39 l.53-131 ; EW 20 */
function bandValue(bands: InstallBand[], longueurM: number | undefined, vehicleId: string | undefined, cat: Catalogue): number | null {
  const parLongueur = longueurM === undefined ? [] : bands.filter((b) => b.maxLengthM !== undefined);
  const bande = bands.find((b) => b.vehicules?.some((id) => id === vehicleId))
    ?? parLongueur.find((b) => b.maxLengthM != null && longueurM! <= b.maxLengthM)
    ?? parLongueur[parLongueur.length - 1];
  return bande ? dureeEnJours(bande.value, cat) : null;
}

/** Coût (CO), poids (Enc) ou durée de pose (jours) : bande du type ou de la longueur, × multiplicateur
 *  `per:'5m'` (« par tranche de 5 mètres de Taille », MDG 56 l.33/93 — tranches ENTAMÉES comptées) ou
 *  `per:'unite'` (× `units`). `'modele'` (Embarcation de bord) → `null` : le prix est celui du modèle
 *  embarqué, résolu par l'appelant ; `null` aussi d'un barème muet sur cette coque ; sur la durée, l'appelant lit `joursDePose` sous son catalogue. PUR. */
export function installAmount(
  part: InstallBareme,
  coque: CoqueAEquiper | number,
  units = 1,
  voie: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): number | null {
  if (part === 'modele') return null;
  const { id, longueurM } = typeof coque === 'number'
    ? { id: undefined, longueurM: coque }
    : { id: coque.id, longueurM: coque.voies.find((v) => v.voie.id === voie)?.longueurM ?? coque.ship?.longueurM };
  const base = bandValue(part.bands, longueurM, id, cat);
  if (base === null) return null;
  if (part.per === '5m') return base * Math.max(1, Math.ceil((longueurM ?? 0) / 5));
  if (part.per === '10m') return base * Math.max(1, Math.ceil((longueurM ?? 0) / 10)); // MSRC 39 « pour 10 mètres » (Coque de course MSRC 39 l.23)
  if (part.per === 'unite') return base * Math.max(1, units);
  return base;
}

/** Coût et poids de pose d'une Amélioration navale. MDG 56 l.3-170 ; MSRC 39 l.21-25, l.53-131. PUR. */
export function installCost(install: NavalInstall, coque: CoqueAEquiper | number, units = 1, cat: Catalogue = catalogueDuProcessus()): { gold: number | null; enc: number | null } {
  return {
    gold: installAmount(install.installation, coque, units, install.voie?.id, cat),
    enc: install.weightEnc ? installAmount(install.weightEnc, coque, units, install.voie?.id, cat) : 0,
  };
}

// ── Réparations (MDG 69 l.3-15) ────────────────────────────────────────────────────────────

/** Prix au port de `wounds` Blessures restaurées, sous le facteur `facteur` de la coque (`facteurDeReparation`). MDG 69 l.7 ; MDG 56 l.99 */
export const prixDeLaReparation = (wounds: number, facteur: number, cat: Catalogue = catalogueDuProcessus()): number =>
  wounds * reparationMaritime(cat).portCostGoldPerWound * facteur;

/** Enc de pièces détachées de navire que coûtent `wounds` Blessures restaurées, tranche entamée comptée, arrondi
 *  au-dessus, sous le facteur `facteur` de la coque (`facteurDeReparation`). MDG 80 l.43 ; MDG 56 l.99 */
export function piecesDeLaReparation(wounds: number, facteur: number, cat: Catalogue = catalogueDuProcessus()): number {
  const { piecesEncParTranche: encParTranche, piecesBlessuresParTranche: blessuresParTranche } = reparationMaritime(cat);
  return Math.ceil(Math.ceil(wounds / blessuresParTranche) * encParTranche * facteur);
}

/** Prix (CO) des matériaux que `nombre` Critiques prennent au chantier d'un navire de `longueurM` : sa Taille en Enc chacun, au tarif des
 *  Blessures que ces pièces rendraient (maison, #4438). MDG 80 l.43 ; MDG 69 l.7 */
export const prixDesCritiquesAuChantier = (nombre: number, longueurM: number, cat: Catalogue): number =>
  nombre * prixDeLaReparation(blessuresPayeesParLesPieces(longueurM, 1, cat), 1, cat);

/** Blessures que `enc` Enc de pièces détachées de navire paient au plus, en tranches entières (réciproque de
 *  `piecesDeLaReparation`). MDG 80 l.43 ; MDG 56 l.99 */
export function blessuresPayeesParLesPieces(enc: number, facteur: number, cat: Catalogue = catalogueDuProcessus()): number {
  const { piecesEncParTranche: encParTranche, piecesBlessuresParTranche: blessuresParTranche } = reparationMaritime(cat);
  return blessuresParTranche * Math.floor(enc / (encParTranche * facteur));
}
