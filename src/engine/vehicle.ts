/**
 * Véhicule-à-coque comme `Combatant` (le cœur du modèle unifié terre/fleuve/mer).
 *
 * Un véhicule (`vehicles.json`, facette `hull`) devient une entité À PV : il encaisse des Dégâts
 * exactement comme une créature (langue UNIQUE `GameOp`/`applyOps`). Les montures restent, elles, des
 * créatures (`creatures.json`) ; ce module ne couvre que les coques inertes (chariots, barges, navires).
 *
 * Problème de véhicule : EDOC 7 l.266-286. Tables de Localisation/Critiques de la coque
 * (`hull.locationTable`/`criticalTable`) : lues par `./shipCritical`.
 *
 * Deux formes de retour cohabitent dans ce module : les résolveurs rendent une STRUCTURE nue
 * (`forcedPaceCheck`, `forcedPaceBeastCheck`, `repairVehicleAttempt` — aucun texte), tandis
 * qu'`applyVehicleProblem` rend en plus des `lines`. Ces `lines` sont le rendu d'`applyOps` : une
 * couture d'AFFICHAGE qui traverse le moteur, jamais un second canal de résolution.
 */
import { ligneDeTexte, type EntreeDuJournal } from './journal';
import { t } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { FabriqueDId } from './fabriqueDId';
import {
  Combatant,
  DIFFICULTE_PAR_DEFAUT,
  VehicleData,
  sommeDesModificateursDR,
  verser,
  type Difficulty,
  type LigneDeModificateur,
  type ModificateursDuTest,
} from './types';
import { ligneDeRegle } from './reglesChiffrees';
import { RNG, d10 } from './dice';
import { applyOps } from './ops';
import { inanimateCombatant } from './inanimate';
import { rollVehicleProblem, type ProblemeDeVehicule } from './travelTables';
import { bumpSL, rollTest, isImpressiveFailure, isAstoundingFailure, type JetDeTest, type TestResult } from './tests';
import { COND } from './conditions';
import { getTestPolicy } from './testPolicy';
import type { MilieuDeNavigation } from './shipBuild';
import type { SupportDetail, TestDesigne } from './skills';

export type CombatantAvecMilieuNaval = Combatant & {
  /** MSRC 07 l.48-58, l.72-94 ; MDG 13 l.571-582, l.656-664. */
  milieuNaval?: MilieuDeNavigation;
};

/** Adaptateur de `inanimateCombatant` (builder UNIQUE des objets inanimés) pour une coque de véhicule
 *  depuis sa facette `hull` (Endurance + Blessures). `undefined` si le véhicule n'a pas de profil de coque
 *  (transports sans entité à PV). */
export function vehicleCombatant(
  v: VehicleData, id = `vehicle-${v.id}`, milieuNaval: MilieuDeNavigation | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): CombatantAvecMilieuNaval | undefined {
  if (!v.hull) return undefined;
  const coque = inanimateCombatant({
    id,
    label: v.label,
    refId: v.id,
    bodyShape: v.hull.bodyShape, // 'vehicule' — Tableau de Localisation de coque (data-driven, dalle 2-3)
    hull: { e: v.hull.char.endurance, woundsB: v.hull.char.B },
    footprint: v.hull.footprint, // EMPREINTE de grille (côté N×N) autorée — découplée de la Taille créature
  }, cat);
  return v.ship && milieuNaval ? { ...coque, milieuNaval } : coque;
}

export interface VehicleProblemResult {
  entry: ProblemeDeVehicule;
  lines: EntreeDuJournal[];
}

/** Tire un Problème de véhicule (d100) et APPLIQUE ses Dégâts à la coque (`applyOps`), si la cellule en
 *  porte (`vehicleWounds`). EDOC 07 l.259-264. */
export function applyVehicleProblem(vehicle: Combatant, roll: number, rng: RNG, idNeuf: FabriqueDId,
  cat: Catalogue = catalogueDuProcessus(),
): VehicleProblemResult {
  const entry = rollVehicleProblem(roll, cat);
  const lines: EntreeDuJournal[] = [ligneDeTexte(t('tf.ennuiDeVehicule', { label: entry.label }))];
  if (entry.vehicleWounds) lines.push(...applyOps(vehicle, [{ op: 'wounds', amount: entry.vehicleWounds, ignoreTB: false, ignoreAP: true, min: 1 }], { rng, idNeuf, auteurId: null, catalogue: cat }));
  return { entry, lines };
}

// ── RÉPARATION DES VÉHICULES (EDOC 07 l.349-355) ──────────────────────────────────────

export interface VehicleRepairParams {
  /** Valeur TESTÉE de la Compétence Métier employée (résolue par l'appelant, `skills.testValue`). */
  valeurMetier: number;
  /** Le jet de ce Métier. */
  jet: JetDeTest;
  /** Points de Dégâts actuellement subis par la coque — plafond de ce qu'une passe peut restaurer. */
  degatsSubis: number;
  /** Trois conditions matérielles de EDOC 07 l.351, FAITS fournis par l'appelant (le moteur ne les déduit pas). */
  materiaux: boolean;
  outils: boolean;
  installations: boolean;
  difficulty?: Difficulty;
  rng: RNG;
}

export interface VehicleRepairResult {
  /** Les trois conditions de EDOC 07 l.351 sont-elles réunies ? Sinon aucun jet n'est lancé. */
  possible: boolean;
  test?: TestResult;
  /** Points de Dégâts rendus à la coque (EDOC 07 l.353), bornés par `degatsSubis`. */
  restaure: number;
  /** Heures consommées par la TENTATIVE, réussie ou non — arbitrage MAISON (cf. `repairVehicleAttempt`). */
  heures: number;
  degatsRestants: number;
}

/**
 * Une passe de réparation terrestre — EDOC 07 l.349-353 : « Chaque réparation prend une heure et
 * restaure (1d10 + DR) points de Dégâts. » Le résolveur est PUR : il ne mute pas la coque, il rend les
 * points à rendre ; c'est l'appelant qui les pose (`applyOps`, op `heal`).
 *
 * L'heure est facturée à la TENTATIVE, échec compris — arbitrage MAISON (AGENTS.md règle 7) : le
 * passage emploie « tenter des réparations » et « chaque réparation » pour le même geste, il ne
 * tranche pas le coût d'un jet raté ; l'attacher au seul succès rendrait la réessai gratuite et
 * illimitée, ce qui invente autant. L'absence des trois conditions matérielles (l.351), elle, ne
 * coûte rien : aucun jet n'est lancé.
 */
export function repairVehicleAttempt(p: VehicleRepairParams): VehicleRepairResult {
  if (!p.materiaux || !p.outils || !p.installations) {
    return { possible: false, restaure: 0, heures: 0, degatsRestants: p.degatsSubis };
  }
  const test = rollTest(p.jet, p.valeurMetier, p.difficulty ?? DIFFICULTE_PAR_DEFAUT, p.rng);
  const restaure = test.success ? Math.min(p.degatsSubis, d10(p.rng) + test.sl) : 0;
  return { possible: true, test, restaure, heures: 1, degatsRestants: p.degatsSubis - restaure };
}

// ── COURSE FORCÉE D'UN ATTELAGE (EDOC 07 l.229, l.253) ────────────────────────────────

export interface ForcedPaceAnimal {
  /** Valeur TESTÉE de Résistance de la bête. */
  valeurResistance: number;
  /** Bonus d'Endurance de la bête, réducteur des Blessures de EDOC 07 l.253. */
  be?: number;
}

export interface ForcedPaceAnimalOutcome {
  resistance: TestResult;
  /** États octroyés, par id STABLE (`COND.extenue`) — un élément par pion. */
  etats: string[];
  /** Blessures à infliger à la bête (EDOC 07 l.253), 0 hors Échec Stupéfiant. */
  blessures: number;
}

export interface ForcedPaceResult {
  conduite: TestResult;
  /** Ligne NOMMÉE du modificateur appliqué au Test de Conduite d'attelage ; `null` au premier kilomètre. */
  ligne: LigneDeModificateur | null;
  /** Échec du conducteur : les bêtes repassent au pas (EDOC 07 l.229). */
  retourAuPas: boolean;
  /** Vide tant que le conducteur réussit — les bêtes ne sont éprouvées qu'à son échec. */
  animaux: ForcedPaceAnimalOutcome[];
}

/**
 * Ligne NOMMÉE du modificateur du Test de Conduite d'attelage au kilomètre courant, liée à sa fiche ;
 * `null` au premier kilomètre — EDOC 07 l.229. SOURCE UNIQUE : toute surface qui annonce ou qui roule ce
 * Test passe par ici.
 */
export function ligneAllureForcee(kmDejaCourus: number | undefined = 0, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return kmDejaCourus === 0 ? null : ligneDeRegle('allure-forcee-attelage', 'par-km', { ajuste: (parKm) => parKm * kmDejaCourus }, cat);
}

/** Le jet de Résistance d'une bête de trait, sans fiche de combattant. EDOC 07 l.229 */
export const RESISTANCE_DE_LA_BETE: TestDesigne = { skill: { id: 'resistance' } };
const JET_DE_LA_BETE: JetDeTest = { porteur: null, teste: RESISTANCE_DE_LA_BETE };

/** EDOC 07 l.229 */
export const DIFFICULTE_DE_LA_BETE: Difficulty = 'intermediaire';

/**
 * Le Test de Résistance d'UNE bête de l'attelage, une fois le conducteur en échec — EDOC 07 l.229 :
 * « chacun doit réussir un Test de Résistance Intermédiaire (+0) ou acquérir un État *Exténué* », et
 * EDOC 07 l.253 : « Un Échec Impressionnant ou pire sur n'importe quel Test de Résistance d'un animal
 * impose un État *Exténué* supplémentaire, et un Échec Stupéfiant coûte à la bête 1d10 Blessures en
 * plus (modifié par le Bonus d'Endurance, avec un minimum de 1). »
 *
 * SOURCE UNIQUE du jet de bête : les deux surfaces du voyage (repli synchrone et cascade joueur)
 * l'appellent, aucune ne rejoue le `rollTest` à la main. PUR : RNG injecté, aucun État posé (les ids
 * sont RENDUS, l'appelant les applique).
 */
export function forcedPaceBeastCheck(a: ForcedPaceAnimal, rng: RNG): ForcedPaceAnimalOutcome {
  const resistance = rollTest(JET_DE_LA_BETE, a.valeurResistance, DIFFICULTE_DE_LA_BETE, rng);
  const etats: string[] = [];
  if (!resistance.success) etats.push(COND.extenue);
  const { paliers } = getTestPolicy();
  if (isImpressiveFailure(resistance.success, resistance.sl, paliers)) etats.push(COND.extenue);
  const blessures = isAstoundingFailure(resistance.success, resistance.sl, paliers)
    ? Math.max(1, d10(rng) - (a.be ?? 0))
    : 0;
  return { resistance, etats, blessures };
}

/** La Difficulté du Test de Conduite d'attelage d'un kilomètre au pas de course. EDOC 07 l.229 */
export const DIFFICULTE_DE_L_ALLURE_FORCEE: Difficulty = 'intermediaire';

/**
 * Le kilomètre suivant au pas de course — EDOC 07 l.229 : « Le conducteur doit effectuer un Test de
 * **Conduite d'attelage Intermédiaire (+0)** tous les kilomètres, avec une pénalité de -10 par
 * kilomètre déjà parcouru au pas de course. En cas d'échec, les animaux repasseront au pas, et chacun
 * doit réussir un Test de **Résistance Intermédiaire (+0)** ou acquérir un État *Exténué*. »
 * L'aggravation de l.253 vient de `forcedPaceBeastCheck`. PUR : RNG injecté, aucun État posé.
 */
export function forcedPaceCheck(p: {
  valeurConduite: number;
  /** Le soutien du conducteur, déjà fondu dans `valeurConduite` au `4e`, son aide au `5e`. LDB 12 ; CRB 024 l.144 */
  soutienConduite?: SupportDetail;
  /** Le jet du conducteur. */
  jetConduite: JetDeTest;
  /** Kilomètres DÉJÀ parcourus au pas de course avant celui-ci. */
  kmDejaCourus?: number;
  animaux: ForcedPaceAnimal[];
  rng: RNG;
}, cat: Catalogue = catalogueDuProcessus()): ForcedPaceResult {
  const rng = p.rng;
  const ligne = ligneAllureForcee(p.kmDejaCourus, cat);
  const m: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(m, ligne);
  const conduite = bumpSL(
    rollTest(p.jetConduite, p.valeurConduite, DIFFICULTE_DE_L_ALLURE_FORCEE, rng, m.mods.reduce((n, l) => n + l.value, 0), undefined, cat, p.soutienConduite?.avantage),
    sommeDesModificateursDR(m.modsDR), getTestPolicy(cat),
  );
  if (conduite.success) return { conduite, ligne, retourAuPas: false, animaux: [] };
  return { conduite, ligne, retourAuPas: true, animaux: p.animaux.map((a) => forcedPaceBeastCheck(a, rng)) };
}
