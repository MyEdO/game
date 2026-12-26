/**
 * MORAL et TESTS D'ÉQUIPAGE d'un navire. Le Moral est la jauge que désigne `crew-morale.json` (`jaugeDuMoral`, tenue et
 * recalculée par `jauges.ts`), dont ce document dit aussi les paies et les constats du bord. MDG 14 l.133-202
 *
 * Le Test d'équipage additionne les DR de jets distincts, le rôle essentiel doublé, là où le Test Soutenu ajoute à un seul
 * jet (LDB 12) : il a donc son propre additionneur, un `rollTest` par contributeur. MDG 14 l.7-19
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { RNG } from './dice';
import { blessesDUneLigne } from './effectifs';
import { etatDeLaJauge, jaugeDuCatalogue, type Jauge, type JaugesPortees } from './jauges';
import {
  rollTest,
  easeDifficulty,
  bumpSL,
  cibleMesuree,
  drCompte,
  ligneSansJet,
  ECHEC_SANS_JET,
  type JetTente,
  type JetDeTest,
} from './tests';
import { drDuCritiqueDeNavire } from './shipCritical';
import { meilleurTestDe, refusNePeutTenter } from './skills';
import { findTableEntry, tableOuverte } from './tables';
import type { RefusNonTentable } from './journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { priceToMoney, toBrass } from './money';
import { effectRef, type Combatant, type ContexteDEquipage, type Difficulty } from './types';
import type { ModLine } from './combat';
import type { PairedSense } from './ops';
import { precipitationTestMods } from './seaWeather';
import { contagiousDiseases, maladieDeclaree, type PorteurDeMaladies } from './disease';
import { effetsAgissants } from './suspension';

type CrewRoleData = EntreeDuDataset<'crewRoles'>;
type Paie = Catalogue['crew-morale.json']['paies'][number];
/** Ce que le jeu constate à bord et qui suscite un facteur de Moral. MDG 14 l.156, l.160, l.166, l.171, l.172 */
export type ConstatDuBord = Catalogue['crew-morale.json']['circonstances'][number]['fait'];

/** La jauge du Moral d'équipage. MDG 14 l.141-202 */
export const jaugeDuMoral = (cat: Catalogue): Jauge => jaugeDuCatalogue(garanti(cat['crew-morale.json'], 'crew-morale.json', 'Moral d’équipage').jauge.id, cat);

/** Le score de Moral parmi les jauges `portees` d'un navire. */
export const scoreDuMoral = (portees: JaugesPortees | undefined, cat: Catalogue): number => etatDeLaJauge(portees, jaugeDuMoral(cat)).score;

const paies = (cat: Catalogue): readonly Paie[] => cat['crew-morale.json']?.paies ?? [];
const paie = (facteur: string, cat: Catalogue): Paie | undefined => paies(cat).find((p) => p.facteur.id === facteur);

/** Les facteurs de Moral (ids) que suscite chaque constat du bord que retient `retenu`. MDG 14 l.156, l.160, l.166, l.171, l.172 */
export const facteursDuConstat = (retenu: (fait: ConstatDuBord) => boolean, cat: Catalogue): string[] =>
  (cat['crew-morale.json']?.circonstances ?? []).filter((c) => retenu(c.fait)).map((c) => c.facteur.id);

/** Les facteurs de Moral (ids) que suscite le nombre des officiers à bord : les membres d'équipage que mène chacun, parmi les
 *  inscrits `inscrits`, les officiers comptés à part (`encadrement.officier`), les vivants de `personnages` parmi eux sous la règle maison
 *  `mer-moral-heros-officiers` ; sans officier, nul n'en mène assez. Rien sans membre à mener. PUR. MDG 14 l.143, l.154, l.169, l.178 */
export function facteursDeLEncadrement(inscrits: readonly CrewHire[], personnages: readonly Combatant[], cat: Catalogue): string[] {
  const encadrement = cat['crew-morale.json']?.encadrement;
  if (!encadrement) return [];
  const compter = (officier: boolean) => inscrits.reduce((n, h) => n + ((entreeDe('crewRoles', h.roleId, cat)?.profil.id === encadrement.officier.id) === officier ? h.count : 0), 0);
  const membres = compter(false);
  if (!membres) return [];
  const officiers = compter(true) + (regle('mer-moral-heros-officiers', cat) ? personnages.filter((p) => !p.dead).length : 0);
  const chacun = Math.ceil(membres / officiers);
  const { facteur } = findTableEntry(tableOuverte(encadrement.paliers), chacun);
  return facteur ? [facteur.id] : [];
}

/** Un Personnage vivant de `personnages` porte-t-il une maladie contagieuse déclarée (`contagiousDiseases`), sous la règle
 *  maison `mer-moral-maladie-contagieuse-a-bord` ? MDG 14 l.143, l.172, l.208 */
function contagionABord(personnages: readonly Combatant[], cat: Catalogue): boolean {
  return regle('mer-moral-maladie-contagieuse-a-bord', cat) && personnages.some((p) => !p.dead && contagiousDiseases(p, cat).length > 0);
}

/** Une maladie fait-elle rage à bord (constat `maladie`) : une maladie déclarée du porteur collectif de l'équipage
 *  (`porteursABord`), ou la contagion d'un Personnage (`contagionABord`). MDG 14 l.172 */
export function maladieFaitRage(personnages: readonly Combatant[], equipage: PorteurDeMaladies | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (equipage?.diseases ?? []).some(maladieDeclaree) || contagionABord(personnages, cat);
}

/** Un CHOIX de paie du Conseil de bord : le facteur de Moral + son multiplicateur de solde. */
export interface PayChoice {
  factorId: string;
  wageMul: number;
}

/** Les choix de paie offerts au Conseil de bord hebdomadaire (`paies` de `crew-morale.json`), dans l'ordre de la donnée ; le
 *  barème hebdomadaire (`weeklyCrewWageBrass`) vaut la paie régulière (×1). MDG 14 l.151-177 ; #229 */
export function payChoices(cat: Catalogue = catalogueDuProcessus()): PayChoice[] {
  return paies(cat).map((p) => ({ factorId: p.facteur.id, wageMul: p.mul }));
}

/** Un id de facteur est-il un CHOIX de paie du Conseil de bord (#229) ? PUR. */
export function isPayChoice(factorId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return paie(factorId, cat) !== undefined;
}

/** Ce choix de paie est-il GRATUIT (`mul: 0` — l'équipage ne touche rien) ? Dérivé du
 *  registre, jamais d'un id : c'est ce qui rend le choix toujours offrable (0 ≤ toute bourse) et ce
 *  qui fait cumuler la solde due en dette. Un choix inconnu n'est pas gratuit (il n'est pas un choix). PUR. */
export function isFreePayChoice(factorId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return paie(factorId, cat)?.mul === 0;
}

/** Le choix de paie GRATUIT offert par le registre (`mul: 0`) — repli d'un groupe insolvable.
 *  `null` si la donnée n'en offre aucun (le repli n'injecte alors aucun facteur). PUR. */
export function freePayChoiceId(cat: Catalogue = catalogueDuProcessus()): string | null {
  return paies(cat).find((p) => p.mul === 0)?.facteur.id ?? null;
}

/** Le choix de paie RECOMMANDÉ par le registre (`recommandee`) — décision par défaut de la cadence
 *  auto et action principale du Conseil. `null` si la donnée n'en désigne aucun. PUR. */
export function recommendedPayChoiceId(cat: Catalogue = catalogueDuProcessus()): string | null {
  return paies(cat).find((p) => p.recommandee)?.facteur.id ?? null;
}

/** Solde EFFECTIVEMENT versée (sous de cuivre) pour un choix de paie, sur la base du barème hebdomadaire
 *  `wageBrass` (paie régulière) × multiplicateur de la donnée. `pas-de-paie` → 0. Choix inconnu → 0. PUR. #229 */
export function payChoiceCostBrass(wageBrass: number, factorId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.round(Math.max(0, wageBrass) * (paie(factorId, cat)?.mul ?? 0));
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
  drDeCompetence?: number;
}

export interface CrewTestResult {
  /** Détail par contributeur (DR brut puis doublé si essentiel). */
  contributions: { label: string; sl: number; essential: boolean; counted: number; refus?: RefusNonTentable }[];
  /** Somme des DR (rôles essentiels doublés). */
  baseTotal: number;
  /** DR final = somme des contributions + `extraDR`. */
  total: number;
}

/**
 * Résout un TEST D'ÉQUIPAGE (MDG 14) : chaque contributeur lance son Test à `difficulty` et son DR
 * s'ajoute au total (DR du rôle ESSENTIEL doublé), avec les DR plats `extraDR` du navire (`drPlatsDEquipage`, Manque de
 * bras…). PUR (RNG injecté). Ce n'est PAS le Test
 * Soutenu du LDB : on additionne des DR de jets distincts, on n'ajoute pas +10 à un jet unique.
 */
export function resolveCrewTest(
  contributors: CrewContributor[],
  difficulty: Difficulty,
  rng: RNG,
  extraDR = 0,
): CrewTestResult {
  const contributions = contributors.map((c) => {
    const t = c.refus != null ? ECHEC_SANS_JET : rollTest(c.jet, c.value, c.difficulty ?? difficulty, rng, c.modifier ?? 0);
    const sl = t.sl + (c.refus == null ? c.drDeCompetence ?? 0 : 0);
    const counted = c.essential ? sl * 2 : sl;
    return { label: c.label, sl, essential: !!c.essential, counted, ...(c.refus != null ? { refus: c.refus } : {}) };
  });
  const baseTotal = contributions.reduce((s, c) => s + c.counted, 0);
  return { contributions, baseTotal, total: baseTotal + extraDR };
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

/** Un poste d'équipage SALARIÉ embauché (barème `crew-roles.json`) — `count` PNJ payés à ce rôle, et ce qu'il reste de Blessures à
 *  chacun de ses blessés. #216 ; LDB 18 l.294-296 */
export interface CrewHire {
  roleId: string;
  count: number;
  blessures?: number[];
}

/** Une ligne de roster (`CrewHire`), sous le terme `jusqua` (minute de `gameTime`) d'un service sans solde. MDG 15 l.161 */
export type CrewHireATerme = CrewHire & { jusqua?: number };

/** `n` de plus au rôle `roleId` d'un roster, sous le terme `jusqua` (minute de `gameTime`) d'un roster sans solde : une
 *  ligne par couple (rôle, terme). `blesses` : le blessé qui la quitte (`sorti`), ceux qui y entrent. PUR. */
export function ajouterAuRoster(
  roster: readonly CrewHireATerme[] | undefined, roleId: string, n: number, jusqua?: number, blesses: { sorti?: number; entres?: readonly number[] } = {},
): CrewHireATerme[] {
  const lignes = roster ?? [];
  const meme = (h: CrewHireATerme) => h.roleId === roleId && h.jusqua === jusqua;
  const premiere = lignes.findIndex(meme);
  if (premiere < 0) return [...lignes, { roleId, count: n, ...(jusqua === undefined ? {} : { jusqua }), ...blessesDUneLigne(undefined, n, undefined, blesses.entres) }];
  const count = lignes.reduce((total, h) => total + (meme(h) ? h.count : 0), n);
  const blessures = blessesDUneLigne(lignes.flatMap((h) => (meme(h) ? h.blessures ?? [] : [])), count, blesses.sorti, blesses.entres);
  return lignes.flatMap((h, i) => i === premiere ? [{ roleId, count, ...(jusqua === undefined ? {} : { jusqua }), ...blessures }] : meme(h) ? [] : [h]);
}

/** Barème d'embauche du rôle : celui de son profil du bestiaire (`embauche`). MDG 14 l.293-302 #216 */
export function soldeDuRole(role: CrewRoleData, cat: Catalogue = catalogueDuProcessus()): Extract<EntreeDuDataset<'creatures'>['embauche'], { daily: unknown }> | undefined {
  const embauche = entreeDe('creatures', role.profil.id, cat)?.embauche;
  return embauche && 'daily' in embauche ? embauche : undefined;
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

/** `ref` est-elle la Compétence d'une propulsion à équipage du catalogue, Spécialisation comprise quand la propulsion la fixe ?
 *  MDG 13 l.17-19 ; MDG 12 l.313. PUR. */
export const estCompetenceDePropulsion = (ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean =>
  collectionDuCatalogue('propulsions', cat).some((p) => !p.station && refCouvre(p.competence, ref));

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
  const b = meilleurTestDe(crew, skills.map((skill) => ({ skill, contexte: 'equipage' as const })), sense, cat);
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

/** Jet d'UN contributeur à son rôle : Test de la compétence du rôle (MDG 14). PUR (RNG injecté). Rend la LIGNE
 *  de la rangée — le jet, ou `ligneSansJet` avec le refus nommé (LDB 09 l.30 ; #2588 Q1). `null` si le
 *  rôle est inconnu. La valeur suit `crewRoleValue` (meilleure compétence du rôle pour ce marin) ;
 *  la porte lit les DR du marin sous le cadre du Test d'équipage (`CadreDuTest.equipage`). MDG 09 l.54
 *  `sense` (optionnel) : sens narratif du Test précis (Vigie du phare, MDG 13 l.337) — transmis à `crewRoleValue`. */
export function rollCrewRole(
  crew: Combatant, roleId: string, navigation: RefDesignee, rng: RNG, cumul = false, sense: PairedSense | undefined = undefined,
  navire: Pick<Combatant, 'critEntriesSuffered' | 'conditions'> | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  contexte: ContexteDEquipage = 'equipage',
): { result: JetTente; refus?: RefusNonTentable } | null {
  const role = entreeDe('crewRoles', roleId, cat);
  if (!role) return null;
  const rv = crewRoleValue(crew, role, navigation, sense, cat);
  if (rv.refus != null) return ligneSansJet(rv.refus);
  const surCible = crewRoleTestMods(crew, role, navigation, sense, cat).reduce((s, m) => s + m.value, 0);
  const t = rollTest(jetDuRole(crew, rv.used, contexte), rv.value, difficulteDuRole(cumul), rng, surCible);
  const b = bumpSL(t, drCompte(t, drDuCritiqueDeNavire(navire, rv.used, cat)));
  return { result: { roll: b.roll, sl: b.sl, ...cibleMesuree(b) } };
}

/** Difficulté du Test d'un rôle ; `cumul` : marin engagé dans un autre Test d'équipage ce Round — MDG 14 l.53. */
export function difficulteDuRole(cumul: boolean): Difficulty {
  return cumul ? easeDifficulty('intermediaire', -2) : 'intermediaire';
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
  navigation: RefDesignee,
  rng: RNG,
  opts: { understaffed?: boolean; extraDR?: number; drParCompetence?: (skill: RefDesignee) => number } = {},
  cat: Catalogue = catalogueDuProcessus(),
): CrewTestResult {
  const essentialRole = entreeDe('crewTestTypes', testTypeId, cat)?.essential.id;
  const contributors: CrewContributor[] = assignments.map((a) => {
    const role = entreeDe('crewRoles', a.roleId, cat);
    if (!role) throw new Error(`Test d'équipage : rôle inconnu « ${a.roleId} »`);
    const rv = crewRoleValue(a.crew, role, navigation, undefined, cat);
    return {
      ...(rv.refus != null ? { refus: rv.refus } : { value: rv.value, jet: jetDuRole(a.crew, rv.used) }),
      modifier: crewRoleTestMods(a.crew, role, navigation, undefined, cat).reduce((s, m) => s + m.value, 0),
      essential: a.roleId === essentialRole,
      label: role.label,
      difficulty: a.doubleRole ? easeDifficulty(difficulty, -2) : undefined,
      drDeCompetence: rv.used && opts.drParCompetence?.(rv.used),
    };
  });
  const res = resolveCrewTest(contributors, difficulty, rng, (opts.understaffed ? UNDERCREW_DR : 0) + (opts.extraDR ?? 0));
  // MDG 14 l.55 · LDB 12 l.110
  return opts.understaffed ? { ...res, total: capToSuccesMinime(res.total) } : res;
}

/** Le jet de `crew` à son rôle, de Compétence `used`, au contexte `contexte`. MDG 14 l.13 */
export const jetDuRole = (crew: Combatant, used: RefDesignee, contexte: ContexteDEquipage = 'equipage') => ({ porteur: crew.id, teste: { skill: used }, contexte }) as const satisfies JetDeTest;
