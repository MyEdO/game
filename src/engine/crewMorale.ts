/**
 * MORAL d'un équipage de navire — MDG 14 « Navigation à bord de grands vaisseaux ». CODE GÉNÉRIQUE
 * lisant la DONNÉE verbatim (`crew-morale.json`). Système PROPRE à la Mer des Griffes : ni le LDB ni
 * Aux Armes ne définissent de score de Moral numérique (AA n'a qu'une « Loyauté »/« Désertion »
 * narrative) — aucune mécanique parallèle à réutiliser ici.
 *
 * Le Moral débute à 75 (nouveau capitaine / nouvel équipage) et est RECALCULÉ une fois par semaine :
 * chaque facteur ACTIF fait monter ou descendre le score. Sa bande détermine les bonus/malus de DR aux
 * Tests d'équipage et de Commandement, et le seuil de désertion en cas de relâche à terre.
 *
 * Le **Test d'équipage** (MDG 14) est un mécanisme PROPRE : « le total cumulé de ces Tests individuels »
 * (somme des DR de chaque contributeur, le DR du rôle ESSENTIEL étant DOUBLÉ) — ce n'est PAS le Test Soutenu
 * du LDB (+10 par soutien à UN seul jet) : on le résout donc avec son propre additionneur, en réutilisant
 * `rollTest` (un jet par contributeur) et la bande de Moral (`crewTestDR`). `tirerSigne` roule les
 * modificateurs de Moral ; `findTableEntry` classe le score dans sa bande.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { findTableEntry, tableOuverte } from './tables';
import { tirerSigne, type RNG } from './dice';
import { rollTest, easeDifficulty, ECHEC_SANS_JET, type JetDeTest } from './tests';
import { meilleurTestDe, refusNePeutTenter } from './skills';
import type { RefusNonTentable } from './journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { talentTestSLBonus } from './magic';
import { skillDRBonus } from './ops';
import { priceToMoney, toBrass } from './money';
import { effectRef, type Combatant, type Difficulty } from './types';
import type { ModLine } from './combat';
import type { PairedSense } from './ops';
import { precipitationTestMods } from './seaWeather';
import { contagiousDiseases, maladieDeclaree, type PorteurDeMaladies } from './disease';
import { effetsAgissants } from './suspension';

type CrewRoleData = EntreeDuDataset<'crewRoles'>;
export type MoraleFactor = Catalogue['crew-morale.json']['factors'][number];
export type MoraleBand = Catalogue['crew-morale.json']['bands'][number];

/** MDG 14 l.141 */
export const moraleBase = (cat: Catalogue = catalogueDuProcessus()): number =>
  garanti(cat['crew-morale.json']?.base, 'crew-morale.json', 'score de Moral de départ');

const facteursDuMoral = (cat: Catalogue): readonly MoraleFactor[] => collectionDuCatalogue('crewMoraleFactors', cat);

/** Les bandes telles que `findTableEntry` les lit (`tableOuverte`) : « 101 ou plus » et « 50 ou moins »
 *  (MDG 14 l.188, l.199) sont ouvertes. */
const bandesDuMoral = memoParIdentite((cat: Catalogue) => tableOuverte(collectionDuCatalogue('crewMoraleBands', cat)));

/** Bande d'effet du Moral courant (DR aux Tests, seuil de désertion). PUR. */
export function moraleBand(score: number, cat: Catalogue = catalogueDuProcessus()): MoraleBand {
  return findTableEntry(bandesDuMoral(cat), score);
}

export interface MoraleRecalc {
  /** Variation totale appliquée ce recalcul (somme des dés signés des facteurs actifs). */
  delta: number;
  /** Nouveau score (`current + delta`). */
  score: number;
  /** Un jet PAR facteur appliqué (id/label/valeur signée) — surface le recalcul en procès-verbal (#229). */
  rolls: { id: string; label: string; rolled: number }[];
}

/**
 * Recalcul HEBDOMADAIRE du Moral (MDG 14) : chaque facteur ACTIF (référencé par `id`) roule son
 * effet en dés signés et fait MONTER ou DESCENDRE le Moral courant. PUR (RNG injecté pour le déterminisme).
 */
export function recalcMorale(current: number, activeFactorIds: string[], rng: RNG, cat: Catalogue = catalogueDuProcessus()): MoraleRecalc {
  let delta = 0;
  const rolls: { id: string; label: string; rolled: number }[] = [];
  for (const id of activeFactorIds) {
    const f = findMoraleFactor(id, cat);
    if (!f) continue;
    const rolled = tirerSigne(f.effect, rng);
    delta += rolled;
    rolls.push({ id: f.id, label: f.label, rolled });
  }
  return { delta, score: current + delta, rolls };
}

/** MDG 14 l.147-179 */
export function findMoraleFactor(id: string, cat: Catalogue = catalogueDuProcessus()): MoraleFactor | undefined {
  return entreeDe('crewMoraleFactors', id, cat);
}

/** Le facteur de Moral d'une nourriture faite du seul vivre `vivre` (`vivreSeul`), s'il en est un. MDG 14 l.156, l.166 */
export function facteurDuVivreSeul(vivre: string, cat: Catalogue = catalogueDuProcessus()): MoraleFactor | undefined {
  return facteursDuMoral(cat).find((f) => f.vivreSeul?.id === vivre);
}

/** Les ids des facteurs de Moral d'une nourriture faite d'un seul vivre (`vivreSeul`). MDG 14 l.156, l.166 */
export function facteursDeVivreSeul(cat: Catalogue = catalogueDuProcessus()): string[] {
  return facteursDuMoral(cat).filter((f) => f.vivreSeul).map((f) => f.id);
}

/** Les ids des facteurs de Moral que pose une maladie qui fait rage à bord (`maladieFaitRage`). MDG 14 l.172 */
export function facteursDeMaladieFaitRage(cat: Catalogue = catalogueDuProcessus()): string[] {
  return facteursDuMoral(cat).filter((f) => f.maladieFaitRage).map((f) => f.id);
}

/** Un Personnage vivant de `personnages` porte-t-il une maladie contagieuse déclarée (`contagiousDiseases`), sous la règle
 *  maison `mer-moral-maladie-contagieuse-a-bord` ? MDG 14 l.143, l.172, l.208 */
function contagionABord(personnages: readonly Combatant[], cat: Catalogue): boolean {
  return regle('mer-moral-maladie-contagieuse-a-bord', cat) && personnages.some((p) => !p.dead && contagiousDiseases(p, cat).length > 0);
}

/** Les facteurs `maladieFaitRage` comptent-ils cette semaine : une maladie déclarée du porteur collectif de l'équipage
 *  (`porteursABord`), ou la contagion d'un Personnage (`contagionABord`). MDG 14 l.172 */
export function maladieFaitRage(personnages: readonly Combatant[], equipage: PorteurDeMaladies | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (equipage?.diseases ?? []).some(maladieDeclaree) || contagionABord(personnages, cat);
}

/** Un CHOIX de paie du Conseil de bord : le facteur de Moral + son multiplicateur de solde. */
export interface PayChoice {
  factorId: string;
  wageMul: number;
}

/**
 * CHOIX de paie offerts au Conseil de bord hebdomadaire (#229) : les facteurs de Moral de
 * crew-morale.json portant un `wageMul` (les lignes « La paie … » du tableau MDG 14 l.151-177). Le
 * tableau ne donne que l'effet de MORAL, jamais le montant de « généreuse »/« chiche » : le
 * multiplicateur est une valeur MAISON, en DONNÉE éditable (`crewMoraleFactors` au Codex), le barème
 * hebdomadaire (`weeklyCrewWageBrass`) valant la paie RÉGULIÈRE (×1). L'ORDRE d'affichage = celui de
 * la donnée. Ajouter/retirer un choix de paie = ajouter/retirer un `wageMul`, zéro ligne de code.
 */
export function payChoices(cat: Catalogue = catalogueDuProcessus()): PayChoice[] {
  return facteursDuMoral(cat).filter((f) => f.wageMul != null).map((f) => ({ factorId: f.id, wageMul: f.wageMul! }));
}

/** Un id de facteur est-il un CHOIX de paie du Conseil de bord (#229) ? PUR. */
export function isPayChoice(factorId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return findMoraleFactor(factorId, cat)?.wageMul != null;
}

/** Ce choix de paie est-il GRATUIT (barème `wageMul: 0` — l'équipage ne touche rien) ? Dérivé du
 *  registre, jamais d'un id : c'est ce qui rend le choix toujours offrable (0 ≤ toute bourse) et ce
 *  qui fait cumuler la solde due en dette. Un choix inconnu n'est pas gratuit (il n'est pas un choix). PUR. */
export function isFreePayChoice(factorId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return findMoraleFactor(factorId, cat)?.wageMul === 0;
}

/** Le choix de paie GRATUIT offert par le registre (`wageMul: 0`) — repli d'un groupe insolvable.
 *  `null` si la donnée n'en offre aucun (le repli n'injecte alors aucun facteur). PUR. */
export function freePayChoiceId(cat: Catalogue = catalogueDuProcessus()): string | null {
  return facteursDuMoral(cat).find((f) => f.wageMul === 0)?.id ?? null;
}

/** Le choix de paie RECOMMANDÉ par le registre (`recommendedPay`) — décision par défaut de la cadence
 *  auto et action principale du Conseil. `null` si la donnée n'en désigne aucun. PUR. */
export function recommendedPayChoiceId(cat: Catalogue = catalogueDuProcessus()): string | null {
  return facteursDuMoral(cat).find((f) => f.recommendedPay && f.wageMul != null)?.id ?? null;
}

/** Solde EFFECTIVEMENT versée (sous de cuivre) pour un choix de paie, sur la base du barème hebdomadaire
 *  `wageBrass` (paie régulière) × multiplicateur de la donnée. `pas-de-paie` → 0. Choix inconnu → 0. PUR. #229 */
export function payChoiceCostBrass(wageBrass: number, factorId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.round(Math.max(0, wageBrass) * (findMoraleFactor(factorId, cat)?.wageMul ?? 0));
}

/** Un contributeur à un Test d'équipage (un rôle tenu par un Personnage). `essential` → son DR compte DOUBLE. */
export type CrewContributor = CrewContributorBase & (
  /** Valeur de Compétence effective du contributeur pour ce Test, et son jet. */
  | { value: number; jet: JetDeTest; refus?: undefined }
  /** Contributeur qui ne peut pas tenter son Test (`crewRoleValue().refus`) : aucun jet, `ECHEC_SANS_JET`. */
  | { value?: undefined; refus: RefusNonTentable }
);
interface CrewContributorBase {
  /** Rôle ESSENTIEL (MDG 14) : « Tout DR, ou DR négatif, qu'il génère est alors doublé. » */
  essential?: boolean;
  /** Étiquette d'affichage (journal) — le rôle tenu. */
  label: string;
  /** Difficulté PROPRE à ce contributeur (sinon celle du Test) — sert au double-rôle « Manque de bras » (+2 crans). */
  difficulty?: Difficulty;
  /** Modificateurs SUR LA CIBLE de SON jet (`crewRoleTestMods`). */
  modifier?: number;
  /** +DR de Talent sur SON jet RÉUSSI (règle LDB 10 l.19, contexte Test d'équipage — Commandant émérite,
   *  MDG 09 l.54 : « Ce bonus s'applique aux Tests d'équipage »). Ajouté AVANT le doublement essentiel. */
  successDR?: number;
  drDeCompetence?: number;
}

export interface CrewTestResult {
  /** Détail par contributeur (DR brut puis doublé si essentiel). */
  contributions: { label: string; sl: number; essential: boolean; counted: number; refus?: RefusNonTentable }[];
  /** Somme des DR (rôles essentiels doublés). */
  baseTotal: number;
  /** ±DR de la bande de Moral courante (MDG 14, EFFETS DU MORAL). */
  moraleDR: number;
  /** DR final = somme des contributions + DR de Moral + `extraDR` (ex. Manque de bras). */
  total: number;
}

/**
 * Résout un TEST D'ÉQUIPAGE (MDG 14) : chaque contributeur lance son Test à `difficulty` et son DR
 * s'ajoute au total (DR du rôle ESSENTIEL doublé). Le DR de la bande de Moral courante s'applique au total,
 * ainsi qu'un `extraDR` optionnel (Manque de bras, sabotage…). PUR (RNG injecté). Ce n'est PAS le Test
 * Soutenu du LDB : on additionne des DR de jets distincts, on n'ajoute pas +10 à un jet unique.
 */
export function resolveCrewTest(
  contributors: CrewContributor[],
  difficulty: Difficulty,
  moraleScore: number,
  rng: RNG,
  extraDR = 0,
  cat: Catalogue = catalogueDuProcessus(),
): CrewTestResult {
  const contributions = contributors.map((c) => {
    const t = c.refus != null ? ECHEC_SANS_JET : rollTest(c.jet, c.value, c.difficulty ?? difficulty, rng, c.modifier ?? 0);
    const sl = t.sl + (c.refus == null ? c.drDeCompetence ?? 0 : 0) + (t.success ? c.successDR ?? 0 : 0); // +DR de Talent sur un jet RÉUSSI (Commandant émérite)
    const counted = c.essential ? sl * 2 : sl;
    return { label: c.label, sl, essential: !!c.essential, counted, ...(c.refus != null ? { refus: c.refus } : {}) };
  });
  const baseTotal = contributions.reduce((s, c) => s + c.counted, 0);
  const moraleDR = moraleBand(moraleScore, cat).crewTestDR;
  const total = baseTotal + moraleDR + extraDR;
  return { contributions, baseTotal, moraleDR, total };
}

/** Pénalité de MANQUE DE BRAS d'un navire (MDG 14 l.55). */
export interface UndercrewPenalty {
  /** Tranches de 10 % d'équipage manquantes d'un grand navire ; 1 pour un petit équipage à qui il manque un bras. */
  tranches: number;
  /** `UNDERCREW_DR` par tranche, appliqué au total du Test d'équipage. */
  dr: number;
  /** Vrai dès la 1re tranche : plafond au Succès Minime (`capToSuccesMinime`). */
  capSuccesMinime: boolean;
}

/** DR d'un Test d'équipage joué SOUS l'effectif minimal (MDG 14 l.55) : −2 DR. */
export const UNDERCREW_DR = -2;
/** Plafonne un total de DR d'équipage au Succès Minime — MDG 14 l.55, bande LDB 12 l.110 (« 0 ou 1 |
 *  Succès Minime ») : le plafond est le HAUT de la bande, 1 DR (arbitrage utilisateur [entériné 2026-08-03], #1019).
 *  SOURCE UNIQUE : aucun `total > 0 ? 0` en dur ailleurs. PUR. */
export const SUCCES_MINIME_CAP = 1;
export function capToSuccesMinime(total: number): number { return Math.min(SUCCES_MINIME_CAP, total); }

/**
 * SUCCÈS d'un Test d'équipage à partir de son total de DR (MDG 14 l.13) — SOURCE UNIQUE : aucun
 * `total >= 1` en dur ailleurs (moteur, flux de voyage, combat, modale). La règle optionnelle
 * `equipage-zero-dr-succes` (l.13, seconde phrase) abaisse le seuil à 0. PUR.
 */
export function crewTestSuccess(total: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return total >= (regle('equipage-zero-dr-succes', cat) ? 0 : 1);
}

/** Manque de bras d'un navire dont `present` gens tiennent un minimum requis de `minimum` : une tranche dès le premier
 *  bras manquant d'un petit équipage, une par tranche de 10 % manquante d'un `grandNavire`. MDG 14 l.55 ; PUR. */
export function undercrewPenalty(minimum: number, present: number, grandNavire: boolean): UndercrewPenalty {
  const manquants = Math.max(0, minimum - present);
  const tranches = !manquants ? 0 : grandNavire ? Math.floor((manquants * 10) / minimum) : 1;
  return tranches ? { tranches, dr: UNDERCREW_DR * tranches, capSuccesMinime: true } : { tranches: 0, dr: 0, capSuccesMinime: false };
}

/** Un poste d'équipage SALARIÉ embauché (barème `crew-roles.json`) — `count` PNJ payés à ce rôle. #216 */
export interface CrewHire {
  roleId: string;
  count: number;
}

/** Une ligne de roster (`CrewHire`), sous le terme `jusqua` (minute de `gameTime`) d'un service sans solde. MDG 15 l.202-204 */
export type CrewHireATerme = CrewHire & { jusqua?: number };

/** `n` de plus au rôle `roleId` d'un roster, sous le terme `jusqua` (minute de `gameTime`) d'un roster sans solde : une
 *  ligne par couple (rôle, terme). PUR. */
export function ajouterAuRoster(roster: readonly CrewHireATerme[] | undefined, roleId: string, n: number, jusqua?: number): CrewHireATerme[] {
  const lignes = roster ?? [];
  const meme = (h: CrewHireATerme) => h.roleId === roleId && h.jusqua === jusqua;
  const premiere = lignes.findIndex(meme);
  if (premiere < 0) return [...lignes, { roleId, count: n, ...(jusqua === undefined ? {} : { jusqua }) }];
  const count = lignes.reduce((total, h) => total + (meme(h) ? h.count : 0), n);
  return lignes.flatMap((h, i) => i === premiere ? [{ ...h, count }] : meme(h) ? [] : [h]);
}

/** Barème d'embauche du rôle : celui de son profil du bestiaire (`embauche`). MDG 14 l.293-302 #216 */
export function soldeDuRole(role: CrewRoleData, cat: Catalogue = catalogueDuProcessus()): EntreeDuDataset<'creatures'>['embauche'] {
  return entreeDe('creatures', role.profil.id, cat)?.embauche;
}

/** Solde HEBDOMADAIRE due par un roster salarié (Σ count × coût hebdomadaire du rôle), en sous de
 *  cuivre (MDG 14 l.293-302). Un rôle sans barème ne coûte rien. PUR. #216 */
export function weeklyCrewWageBrass(crew: CrewHire[] | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return (crew ?? []).reduce((s, h) => {
    const role = entreeDe('crewRoles', h.roleId, cat);
    const w = role && soldeDuRole(role, cat)?.weekly;
    return s + (w ? toBrass(priceToMoney(w)) * Math.max(0, h.count) : 0);
  }, 0);
}

/** État de Moral PERSISTANT d'un navire (porté par l'instance de navire en campagne ; recalc hebdomadaire). */
export interface ShipMoraleState {
  score: number;
  /** Dernière semaine d’entretien réglée depuis l’époque de l’horloge. */
  lastMoraleWeek: number;
  /** Facteurs de Moral ACTIFS cette semaine (ids), édités par le MJ / l'éditeur. */
  factors: string[];
  /** Facteurs de Moral (ids) qu'une circonstance a suscités : ils jouent une fois, au prochain recalcul. MDG 14 l.143 */
  ponctuels?: string[];
}

/** Delta de MORAL d'un Test d'équipage de RUDE ÉPREUVE (MDG 14 l.110 : « Si le total de ce Test donne
 *  un ou plusieurs DR négatifs, réduisez le Moral d'un nombre égal au nombre de ces DR ») — un total
 *  négatif RETIRE autant de Moral ; un total ≥ 0 n'en rend PAS. PUR. */
export function rudeEpreuveMoraleDelta(total: number): number {
  return total < 0 ? total : 0;
}

/** Assignation d'un membre d'équipage à un rôle, pour un Test d'équipage piloté par les rôles (MDG 14). */
export interface CrewAssignment {
  /** Le Combattant d'équipage qui tient le rôle. */
  crew: Combatant;
  /** id du rôle tenu (crew-roles.json). */
  roleId: string;
  /** Le membre cumule DEUX rôles (Manque de bras, MDG 14 l.53) : CE jet subit +2 crans de difficulté. */
  doubleRole?: boolean;
}

/** COMPOSANTES du modificateur « Test d'équipage » porté par les effets ACTIFS du marin (op
 *  `crewTestMod` — chanson « Naviguons tous ensemble », MDG 09 l.224 : « un modificateur de +10 sur
 *  les Tests individuels de chaque membre d'équipage impliqué dans un Test d'équipage »). Chaque part
 *  tire son NOM de l'effet émetteur (`ActiveEffect.label`) et sa fiche de `effectRef` : la rangée
 *  d'équipage nomme la chanson, elle n'affiche pas un +10 anonyme. PUR. */
export function crewTestModParts(c: Combatant): ModLine[] {
  return effetsAgissants(c)
    .filter((e) => !!e.crewTestMod)
    .map((e) => ({ label: e.label, value: e.crewTestMod!, famille: 'jet' as const, ref: effectRef(e) }));
}

/** Σ de `crewTestModParts` — SOURCE UNIQUE du montant (le jet et l'affichage lisent les MÊMES parts). */
export function crewTestModOf(c: Combatant): number {
  return crewTestModParts(c).reduce((s, m) => s + m.value, 0);
}

/** `ref` est-elle la Compétence d'une propulsion du catalogue, Spécialisation comprise quand la propulsion la fixe ?
 *  MDG 13 l.17-19 ; MDG 12 l.311. PUR. */
export const estCompetenceDePropulsion = (ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean =>
  collectionDuCatalogue('propulsions', cat).some((p) => refCouvre(p.competence, ref));

/** Compétences du rôle `role` à bord d'un navire de Compétence de Navigation `navigation`
 *  (`PropulsionDuNavire.competence`) : un rôle à une seule Compétence de propulsion teste `navigation` ; un rôle qui en a
 *  plusieurs garde son choix, celle du navire à sa Spécialisation (MDG 13 l.17-19, l.97 ; MDG 14 l.24-32). PUR. */
export function competencesDuRole(role: CrewRoleData, navigation: RefDesignee, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  const deNavigation = (role.skills ?? []).filter((s) => estCompetenceDePropulsion(s, cat));
  if (deNavigation.length === 1) return role.skills.map((s) => (s === deNavigation[0] ? navigation : s));
  return (role.skills ?? []).map((s) => (s.id === navigation.id && !s.spec && navigation.spec ? { ...s, spec: navigation.spec } : s));
}

/** Valeur de Compétence d'un membre pour un rôle : la MEILLEURE de ses compétences (Mousse = Voile/Ramer),
 *  PLUS le modificateur « Test d'équipage » de ses effets actifs (`crewTestModOf` — chansons de marin).
 *  SEUL point de valeur des Tests d'équipage (manœuvre, bordée, générique, fiche du navire). `sense`
 *  (optionnel) : sens NARRATIVEMENT sollicité par CE Test précis (ex. Vigie qui « voit la lumière d'un
 *  phare », MDG 13 l.337 — visuel, transmis par l'appelant) ; restreint les `skillMod` sense-scopés
 *  (Surdité, LDB 18) via `testValue`. Absent = comportement historique. PUR. */
export function crewRoleValue(
  crew: Combatant, role: CrewRoleData, navigation: RefDesignee,
  sense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): CrewRoleValue {
  const skills = competencesDuRole(role, navigation, cat);
  const b = meilleurTestDe(crew, skills.map((skill) => ({ skill })), sense, cat);
  if (!b) {
    const sk = skills[0];
    return {
      ...(sk ? { used: { id: sk.id, ...(sk.spec ? { spec: sk.spec } : {}) } } : {}),
      refus: refusNePeutTenter(crew, sk ? { skill: sk } : { action: dataLabel(role.label) }),
    };
  }
  return { value: b.value + crewTestModOf(crew), used: b.test.skill };
}

/** Valeur d'un membre à son rôle : la Compétence tenue et sa valeur, OU — quand il ne peut tenter
 *  aucune des Compétences du rôle (`peutTenter`, LDB 09 l.30) — la Compétence du rôle et son refus
 *  NOMMÉ, sans valeur : ce Test ne se lance pas (`ECHEC_SANS_JET`, #2588 Q1). */
export type CrewRoleValue =
  | { value: number; used: RefDesignee; refus?: undefined }
  | { value?: undefined; used?: RefDesignee; refus: RefusNonTentable };

/** Modificateurs SUR LA CIBLE du jet d'un rôle d'équipage en combat : Précipitations sur le pont
 *  (MDG 13 l.185, `Combatant.envPrecipitation`), keyées par la Compétence que le rôle tient. SOURCE UNIQUE du jet
 *  (`rollCrewRole`/`forceCrewRole`, `resolveCrewTestByRoles`) et de l'affichage des modales d'équipage. PUR. */
export function crewRoleTestMods(
  crew: Combatant, role: CrewRoleData, navigation: RefDesignee,
  sense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): ModLine[] {
  const used = crewRoleValue(crew, role, navigation, sense, cat).used;
  return precipitationTestMods(crew.envPrecipitation, used, cat);
}

/** +DR de TALENT d'un membre sur SON jet de rôle RÉUSSI, en contexte TEST D'ÉQUIPAGE — règle UNIVERSELLE
 *  `talentTestSLBonus` (LDB 10 l.19) évaluée avec le contexte `crewTest` VRAI : Commandant émérite
 *  (MDG 09 l.50-54, `when {crewTest}`) s'applique « aux Tests d'équipage comme aux Tests de Commandement
 *  individuels » — ici la moitié Tests d'équipage. Compétence = celle que le rôle utilise (`crewRoleValue.used`).
 *  S'y AJOUTE le +DR d'effet/trait/objet par Compétence (`skillDRBonus` — Boussole : +1 DR Orientation,
 *  MDG 14 l.275 ; MÊME règle d'application « sur un jet réussi » que dans le combat, combat.ts). PUR. */
export function crewTalentDR(crew: Combatant, role: CrewRoleData, navigation: RefDesignee, cat: Catalogue = catalogueDuProcessus()): number {
  const rv = crewRoleValue(crew, role, navigation, undefined, cat);
  const used = rv.used;
  if (!used || rv.refus) return 0;
  return talentTestSLBonus(crew, { skill: used }, (cond) => cond.kind === 'crewTest', cat)
    + skillDRBonus(crew, used, undefined, cat);
}

/**
 * Test d'équipage PILOTÉ PAR LES RÔLES (MDG 14) — système PROPRE à la Mer des Griffes (vérifié ABSENT du
 * Compagnon de Mort sur le Reik, qui s'en tient au Personnage à la barre + Soutien LDB, déjà au moteur via
 * `candidatsDuGroupe`, et d'Aux Armes qui n'apporte que l'Atout « Arme d'équipe »). Pour chaque membre assigné à
 * un rôle, on lit sa VRAIE valeur de Compétence (la meilleure du rôle) ; le rôle désigné ESSENTIEL par le type
 * de Test voit son DR doublé ; on additionne via `resolveCrewTest`. Manque de bras : double rôle → +2 crans
 * sur SON jet (l.53) ; sous-effectif (`understaffed`) → −2 DR et jamais mieux qu'un Succès Minime (DR total
 * plafonné à 0, l.55). `extraDR` : modificateur PLAT au total — SABOTAGE (MDG 14 l.45-47 : le saboteur
 * « n'effectue pas ce Test… le MJ pourra imposer de -1 à -5 DR sur le Test d'équipage ») et tout « bonus ou
 * pénalité … en masse » (l.13). PUR (RNG injecté). NB : le bonus de chant du Chansonnier (l.32) n'est PAS
 * chiffré par le RAW (« des bonus ») — l'effet mécanisé vient des CHANSONS DE MARIN (MDG 09, `crewTestMod`).
 */
export function resolveCrewTestByRoles(
  assignments: CrewAssignment[],
  testTypeId: string,
  difficulty: Difficulty,
  moraleScore: number,
  navigation: RefDesignee,
  rng: RNG,
  opts: { understaffed?: boolean; extraDR?: number; drParCompetence?: (id: string) => number } = {},
  cat: Catalogue = catalogueDuProcessus(),
): CrewTestResult {
  const essentialRole = entreeDe('crewTestTypes', testTypeId, cat)?.essential.id;
  const contributors: CrewContributor[] = assignments.map((a) => {
    const role = entreeDe('crewRoles', a.roleId, cat);
    if (!role) throw new Error(`Test d'équipage : rôle inconnu « ${a.roleId} »`);
    const rv = crewRoleValue(a.crew, role, navigation, undefined, cat);
    return {
      ...(rv.refus != null ? { refus: rv.refus } : { value: rv.value, jet: { porteur: a.crew.id, teste: { skill: rv.used } } }),
      modifier: crewRoleTestMods(a.crew, role, navigation, undefined, cat).reduce((s, m) => s + m.value, 0),
      essential: a.roleId === essentialRole,
      label: role.label,
      difficulty: a.doubleRole ? easeDifficulty(difficulty, -2) : undefined,
      drDeCompetence: rv.used && opts.drParCompetence?.(rv.used.id),
      successDR: crewTalentDR(a.crew, role, navigation, cat), // Commandant émérite (MDG 09 l.54)
    };
  });
  const res = resolveCrewTest(contributors, difficulty, moraleScore, rng, (opts.understaffed ? UNDERCREW_DR : 0) + (opts.extraDR ?? 0), cat);
  // MDG 14 l.55 · LDB 12 l.110
  return opts.understaffed ? { ...res, total: capToSuccesMinime(res.total) } : res;
}
