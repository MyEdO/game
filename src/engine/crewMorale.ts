/**
 * MORAL et TESTS D'ÉQUIPAGE d'un navire. Le Moral est la jauge que désigne `crew-morale.json` (`jaugeDuMoral`, tenue et
 * recalculée par `jauges.ts`), dont ce document dit aussi les paies et les constats du bord. MDG 74 l.3-71
 *
 * Le Test d'équipage additionne les DR de jets distincts, le rôle essentiel doublé, là où le Test Soutenu ajoute à un seul
 * jet (LDB 12) : il a donc son propre additionneur, un `rollTest` par contributeur. MDG 72 l.3-15
 */
import { cibleEnVue } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { blessesDUneLigne } from './effectifs';
import { etatDeLaJauge, jaugeDuCatalogue, scoreLu, type Jauge, type JaugesPortees } from './jauges';
import {
  easeDifficulty,
} from './tests';
import { meilleurTestDe, refusNePeutTenter } from './skills';
import { findTableEntry, tableOuverte } from './tables';
import type { RefusNonTentable } from './raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { priceToMoney, toBrass } from './money';
import { effectRef, type Combatant, type Difficulty } from './types';
import type { ModLine } from './combat';
import type { PairedSense } from './ops/contexte';
import { contagiousDiseases, maladieDeclaree, type PorteurDeMaladies } from './disease';
import { effetsAgissants } from './suspension';

type CrewRoleData = EntreeDuDataset<'crewRoles'>;
type Paie = Catalogue['crew-morale.json']['paies'][number];
/** Ce que le jeu constate à bord et qui suscite un facteur de Moral. MDG 74 l.26, l.30, l.36, l.41, l.42 */
export type ConstatDuBord = Catalogue['crew-morale.json']['circonstances'][number]['constatDuBord'];

/** La jauge du Moral d'équipage. MDG 74 l.11-71 */
export const jaugeDuMoral = (cat: Catalogue): Jauge => jaugeDuCatalogue(garanti(cat['crew-morale.json'], 'crew-morale.json', 'Moral d’équipage').jauge.id, cat);

/** Le score de Moral parmi les jauges `portees` d'un navire. */
export const scoreDuMoral = (portees: JaugesPortees | undefined, cat: Catalogue): number => scoreLu(etatDeLaJauge(portees, jaugeDuMoral(cat)));

const paies = (cat: Catalogue): readonly Paie[] => cat['crew-morale.json']?.paies ?? [];
const paie = (facteur: string, cat: Catalogue): Paie | undefined => paies(cat).find((p) => p.facteur.id === facteur);

/** Les facteurs de Moral (ids) que suscite chaque constat du bord que retient `retenu`. MDG 74 l.26, l.30, l.36, l.41, l.42 */
export const facteursDuConstat = (retenu: (fait: ConstatDuBord) => boolean, cat: Catalogue): string[] =>
  (cat['crew-morale.json']?.circonstances ?? []).filter((c) => retenu(c.constatDuBord)).map((c) => c.facteur.id);

/** Les facteurs de Moral (ids) que suscite le nombre des officiers à bord : les membres d'équipage que mène chacun, parmi les
 *  inscrits `inscrits`, les officiers comptés à part (`encadrement.officier`), les vivants de `personnages` parmi eux sous la règle maison
 *  `mer-moral-heros-officiers` ; sans officier, nul n'en mène assez. Rien sans membre à mener. PUR. MDG 74 l.13, l.24, l.39, l.48 */
export function facteursDeLEncadrement(inscrits: readonly CrewHire[], personnages: readonly Combatant[], cat: Catalogue): string[] {
  const encadrement = cat['crew-morale.json']?.encadrement;
  if (!encadrement) return [];
  const compter = (officier: boolean) => inscrits.reduce((n, h) => n + ((entreeDe('crewRoles', h.role, cat)?.profil.id === encadrement.officier.id) === officier ? h.count : 0), 0);
  const membres = compter(false);
  if (!membres) return [];
  const officiers = compter(true) + (regle('mer-moral-heros-officiers', cat) ? personnages.filter((p) => !p.dead).length : 0);
  const chacun = Math.ceil(membres / officiers);
  const { facteur } = findTableEntry(tableOuverte(encadrement.paliers), chacun);
  return facteur ? [facteur.id] : [];
}

/** Un Personnage vivant de `personnages` porte-t-il une maladie contagieuse déclarée (`contagiousDiseases`), sous la règle
 *  maison `mer-moral-maladie-contagieuse-a-bord` ? MDG 74 l.13, l.42, MDG 75 l.7 */
function contagionABord(personnages: readonly Combatant[], cat: Catalogue): boolean {
  return regle('mer-moral-maladie-contagieuse-a-bord', cat) && personnages.some((p) => !p.dead && contagiousDiseases(p, cat).length > 0);
}

/** Une maladie fait-elle rage à bord (constat `maladie`) : une maladie déclarée du porteur collectif de l'équipage
 *  (`porteursABord`), ou la contagion d'un Personnage (`contagionABord`). MDG 74 l.42 */
export function maladieFaitRage(personnages: readonly Combatant[], equipage: PorteurDeMaladies | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (equipage?.diseases ?? []).some(maladieDeclaree) || contagionABord(personnages, cat);
}

/** Un CHOIX de paie du Conseil de bord : le facteur de Moral + son multiplicateur de solde. */
export interface PayChoice {
  factorId: string;
  wageMul: number;
}

/** Les choix de paie offerts au Conseil de bord hebdomadaire (`paies` de `crew-morale.json`), dans l'ordre de la donnée ; le
 *  barème hebdomadaire (`weeklyCrewWageBrass`) vaut la paie régulière (×1). MDG 74 l.21-47 ; #229 */
export function payChoices(cat: Catalogue = catalogueDuProcessus()): PayChoice[] {
  return paies(cat).map((p) => ({ factorId: p.facteur.id, wageMul: p.foisLaSolde }));
}

/** Un id de facteur est-il un CHOIX de paie du Conseil de bord (#229) ? PUR. */
export function isPayChoice(factorId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return paie(factorId, cat) !== undefined;
}

/** Ce choix de paie est-il GRATUIT (`foisLaSolde: 0` — l'équipage ne touche rien) ? Dérivé du
 *  registre, jamais d'un id : c'est ce qui rend le choix toujours offrable (0 ≤ toute bourse) et ce
 *  qui fait cumuler la solde due en dette. Un choix inconnu n'est pas gratuit (il n'est pas un choix). PUR. */
export function isFreePayChoice(factorId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return paie(factorId, cat)?.foisLaSolde === 0;
}

/** Le choix de paie GRATUIT offert par le registre (`foisLaSolde: 0`) — repli d'un groupe insolvable.
 *  `null` si la donnée n'en offre aucun (le repli n'injecte alors aucun facteur). PUR. */
export function freePayChoiceId(cat: Catalogue = catalogueDuProcessus()): string | null {
  return paies(cat).find((p) => p.foisLaSolde === 0)?.facteur.id ?? null;
}

/** Le choix de paie RECOMMANDÉ par le registre (`recommandee`) — décision par défaut de la cadence
 *  auto et action principale du Conseil. `null` si la donnée n'en désigne aucun. PUR. */
export function recommendedPayChoiceId(cat: Catalogue = catalogueDuProcessus()): string | null {
  return paies(cat).find((p) => p.recommandee)?.facteur.id ?? null;
}

/** Solde EFFECTIVEMENT versée (sous de cuivre) pour un choix de paie, sur la base du barème hebdomadaire
 *  `wageBrass` (paie régulière) × multiplicateur de la donnée. `pas-de-paie` → 0. Choix inconnu → 0. PUR. #229 */
export function payChoiceCostBrass(wageBrass: number, factorId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.round(Math.max(0, wageBrass) * (paie(factorId, cat)?.foisLaSolde ?? 0));
}

/** Pénalité de MANQUE DE BRAS d'un navire (MDG 72 l.50). */
export interface UndercrewPenalty {
  /** Tranches d'équipage manquantes d'un grand navire ; 1 pour un petit équipage à qui il manque un bras. */
  tranches: number;
  /** Le DR du manque de bras (`crew-test-types.json`) par tranche, appliqué au total du Test d'équipage. */
  dr: number;
  /** Vrai dès la 1re tranche : plafond au Succès Minime (`capToSuccesMinime`). */
  capSuccesMinime: boolean;
}

/** Ce que coûte un équipage sous l'effectif minimal. MDG 72 l.50 */
const manqueDeBras = (cat: Catalogue) => garanti(cat['crew-test-types.json'], 'crew-test-types.json', 'Tests d’équipage').manqueDeBras;
/** Le total d'un Test d'équipage que personne ne tient, sous l'effectif minimal. MDG 72 l.50 */
export const drSansBras = (cat: Catalogue): number => capToSuccesMinime(manqueDeBras(cat).dr);
/** Plafonne un total de DR d'équipage au Succès Minime — MDG 72 l.50, bande LDB 12 l.110 (« 0 ou 1 |
 *  Succès Minime ») : le plafond est le HAUT de la bande, 1 DR (arbitrage utilisateur [entériné 2026-08-03], #1019).
 *  SOURCE UNIQUE : aucun `total > 0 ? 0` en dur ailleurs. PUR. */
export const SUCCES_MINIME_CAP = 1;
/** Le total de DR `total`, ramené au plafond `SUCCES_MINIME_CAP`. */
export function capToSuccesMinime(total: number): number { return Math.min(SUCCES_MINIME_CAP, total); }

/**
 * SUCCÈS d'un Test d'équipage à partir de son total de DR (MDG 72 l.9) — SOURCE UNIQUE : aucun
 * `total >= 1` en dur ailleurs (moteur, flux de voyage, combat, modale). La règle optionnelle
 * `equipage-zero-dr-succes` (MDG 72 l.9, seconde phrase) abaisse le seuil à 0. PUR.
 */
export function crewTestSuccess(total: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return total >= (regle('equipage-zero-dr-succes', cat) ? 0 : 1);
}

/** Manque de bras d'un navire dont `present` gens tiennent un minimum requis de `minimum` : une tranche dès le premier
 *  bras manquant d'un petit équipage, une par tranche manquante d'un `grandNavire`. MDG 72 l.50 ; PUR. */
export function undercrewPenalty(minimum: number, present: number, grandNavire: boolean, cat: Catalogue): UndercrewPenalty {
  const { dr, tranchePct } = manqueDeBras(cat);
  const manquants = Math.max(0, minimum - present);
  const tranches = !manquants ? 0 : grandNavire ? Math.floor((manquants * 100) / (minimum * tranchePct)) : 1;
  return tranches ? { tranches, dr: dr * tranches, capSuccesMinime: true } : { tranches: 0, dr: 0, capSuccesMinime: false };
}

/** Un poste d'équipage SALARIÉ embauché (barème `crew-roles.json`) — `count` PNJ payés à ce rôle, et ce qu'il reste de Blessures à
 *  chacun de ses blessés. #216 ; LDB 18 l.292-294 */
export interface CrewHire {
  role: string;
  count: number;
  blessures?: number[];
}

/** Une ligne de roster (`CrewHire`), sous le terme `jusqua` (minute de `gameTime`) d'un service sans solde. MDG 79 l.81 */
export type CrewHireATerme = CrewHire & { jusqua?: number };

/** `n` de plus au rôle `roleId` d'un roster, sous le terme `jusqua` (minute de `gameTime`) d'un roster sans solde : une
 *  ligne par couple (rôle, terme). `blesses` : le blessé qui la quitte (`sorti`), ceux qui y entrent. PUR. */
export function ajouterAuRoster(
  roster: readonly CrewHireATerme[] | undefined, roleId: string, n: number, jusqua?: number, blesses: { sorti?: number; entres?: readonly number[] } = {},
): CrewHireATerme[] {
  const lignes = roster ?? [];
  const meme = (h: CrewHireATerme) => h.role === roleId && h.jusqua === jusqua;
  const premiere = lignes.findIndex(meme);
  if (premiere < 0) return [...lignes, { role: roleId, count: n, ...(jusqua === undefined ? {} : { jusqua }), ...blessesDUneLigne(undefined, n, undefined, blesses.entres) }];
  const count = lignes.reduce((total, h) => total + (meme(h) ? h.count : 0), n);
  const blessures = blessesDUneLigne(lignes.flatMap((h) => (meme(h) ? h.blessures ?? [] : [])), count, blesses.sorti, blesses.entres);
  return lignes.flatMap((h, i) => i === premiere ? [{ role: roleId, count, ...(jusqua === undefined ? {} : { jusqua }), ...blessures }] : meme(h) ? [] : [h]);
}

/** Barème d'embauche du rôle : celui de son profil du bestiaire (`embauche`). MDG 77 l.11-20 #216 */
export function soldeDuRole(role: CrewRoleData, cat: Catalogue = catalogueDuProcessus()): Extract<EntreeDuDataset<'creatures'>['embauche'], { daily: unknown }> | undefined {
  const embauche = entreeDe('creatures', role.profil.id, cat)?.embauche;
  return embauche && 'daily' in embauche ? embauche : undefined;
}

/** Solde HEBDOMADAIRE due par un roster salarié (Σ count × coût hebdomadaire du rôle), en sous de
 *  cuivre (MDG 77 l.11-20). Un rôle sans barème ne coûte rien. PUR. #216 */
export function weeklyCrewWageBrass(crew: CrewHire[] | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return (crew ?? []).reduce((s, h) => {
    const role = entreeDe('crewRoles', h.role, cat);
    const w = role && soldeDuRole(role, cat)?.weekly;
    return s + (w ? toBrass(priceToMoney(w)) * Math.max(0, h.count) : 0);
  }, 0);
}

/** Delta de MORAL d'un Test d'équipage de RUDE ÉPREUVE (MDG 73 l.55 : « Si le total de ce Test donne
 *  un ou plusieurs DR négatifs, réduisez le Moral d'un nombre égal au nombre de ces DR ») — un total
 *  négatif RETIRE autant de Moral ; un total ≥ 0 n'en rend PAS. PUR. */
export function rudeEpreuveMoraleDelta(total: number): number {
  return total < 0 ? total : 0;
}

/** Assignation d'un membre d'équipage à un rôle, pour un Test d'équipage piloté par les rôles (MDG 71-77). */
export interface CrewAssignment {
  /** Le Combattant d'équipage qui tient le rôle. */
  crew: Combatant;
  /** id du rôle tenu (crew-roles.json). */
  roleId: string;
}

/** COMPOSANTES du modificateur « Test d'équipage » porté par les effets ACTIFS du marin (op
 *  `crewTestMod` — chanson « Naviguons tous ensemble », MDG 41 l.77 : « un modificateur de +10 sur
 *  les Tests individuels de chaque membre d'équipage impliqué dans un Test d'équipage »). Chaque part
 *  tire son NOM de l'effet émetteur (`ActiveEffect.label`) et sa fiche de `effectRef` : la rangée
 *  d'équipage nomme la chanson, elle n'affiche pas un +10 anonyme. PUR. */
export function crewTestModParts(c: Combatant): ModLine[] {
  return effetsAgissants(c)
    .filter((e) => !!e.crewTestMod)
    .map((e) => ({ label: e.label, value: e.crewTestMod!, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }));
}

/** Σ de `crewTestModParts` — SOURCE UNIQUE du montant (le jet et l'affichage lisent les MÊMES parts). */
export function crewTestModOf(c: Combatant): number {
  return crewTestModParts(c).reduce((s, m) => s + m.value, 0);
}

/** `ref` est-elle la Compétence d'une propulsion à équipage du catalogue, Spécialisation comprise quand la propulsion la fixe ?
 *  MDG 60 l.7-9 ; MDG 56 l.115. PUR. */
export const estCompetenceDePropulsion = (ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean =>
  collectionDuCatalogue('propulsions', cat).some((p) => !p.station && refCouvre(p.skill, ref));

/** Compétences du rôle `role` à bord d'un navire de Compétence de Navigation `navigation`
 *  (`PropulsionDuNavire.skill`) : un rôle à une seule Compétence de propulsion teste `navigation` ; un rôle qui en a
 *  plusieurs garde son choix, celle du navire à sa Spécialisation (MDG 60 l.7-9, MDG 61 l.60 ; MDG 72 l.20-28). PUR. */
export function competencesDuRole(role: CrewRoleData, navigation: RefDesignee, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  const deNavigation = (role.skills ?? []).filter((s) => estCompetenceDePropulsion(s, cat));
  if (deNavigation.length === 1) return role.skills.map((s) => (s === deNavigation[0] ? navigation : s));
  return (role.skills ?? []).map((s) => (s.id === navigation.id && !s.spec && navigation.spec ? { ...s, spec: navigation.spec } : s));
}

/** Valeur de Compétence d'un membre pour un rôle : la MEILLEURE de ses compétences (Mousse = Voile/Ramer),
 *  PLUS le modificateur « Test d'équipage » de ses effets actifs (`crewTestModOf` — chansons de marin).
 *  SEUL point de valeur des Tests d'équipage (manœuvre, bordée, générique, fiche du navire). `sense`
 *  (optionnel) : sens NARRATIVEMENT sollicité par CE Test précis (ex. Vigie qui « voit la lumière d'un
 *  phare », MDG 64 l.33 — visuel, transmis par l'appelant) ; restreint les `skillMod` sense-scopés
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
      refus: refusNePeutTenter(crew, sk ? { skill: sk } : { action: dataLabel(role.label) }, cat),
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

/** Difficulté du Test d'un rôle ; `cumul` : marin engagé dans un autre Test d'équipage ce Round — MDG 72 l.48. */
export function difficulteDuRole(cumul: boolean): Difficulty {
  return cumul ? easeDifficulty('intermediaire', -2) : 'intermediaire';
}
