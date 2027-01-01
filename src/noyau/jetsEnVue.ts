/**
 * LES JETS EN VUE — ce que la fenêtre qui tient la main (`fenetreDuJeu`) montre de ses jets : par ligne, qui
 * jette, le Test (ou la table, ou le dé nu), la cible, le d100, le DR et le verdict ; pour un Test opposé, la
 * ligne gagnante et le DR net. Lecteur PUR, partagé par l'écran web (libellés de ligne, graphie du dé nu et du
 * seuil) et par tout hôte qui lit la partie sans écran.
 *
 * Une ligne sépare la cible annoncée, le résultat du dé et son état de présentation. Le calendrier de révélation
 * `netOwnership.jetFigeRevele` sur `JET_FIGE` gouverne les faits du dé figé et de l'opposition (#990).
 */
import type { PlayerText } from '../i18n/playerText';
import { categorieDeLEntreeDeLEnjeu, interpolerLEnjeu } from '../data/schemas/catalogue/enjeux';
import { voileDuLieu } from './meteoDuLieu';
import type { Jeu } from './etat';
import { marchandageEnVue } from './marchandageEnVue';
import { activityById } from '../engine/activities';
import { soinSansTest, type HealMode, type TestDeSoin } from '../engine/healing';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { FlowKey } from './flowVerbs';
import type { BatchParticipant, CascadeRoll, CascadeStep } from './pendings/cascade';
import type { DefenseDue } from './pendings/defense';
import type { LotDeDes } from './pendings/lotDeDes';
import { attackTestOf, defenseTestOf, type AttackResult, type RollBreakdown, type RollMask } from '../engine/modeDeCombat';
import type { CharKey, Combatant, ContexteDeTest, Difficulty, LigneDeDR, LigneDeSource, ModLine, Weapon } from '../engine/types';
import { locationLabel, sommeDesModificateursDR } from '../engine/types';
import { localisationTouchee } from '../engine/localisationDuCoup';
import { garanti } from '../lib/garanti';
import { getTestPolicy } from '../engine/testPolicy';
import {
  avecModificateur,
  avecSource,
  cibleDe,
  cibleDuTest,
  clampTarget,
  estJete,
  evaluateTest,
  hydrateTR,
  type EchecSansJet,
  type CeQueTeste,
  type JetDeTest,
  auDRRequis,
  type OrigineDuJet,
  type TestResult,
  reverseRoll,
  bumpSL,
  sommeDesDRComptes,
  cibleBrute,
  cibleMesuree,
  lignesAuDe,
  type CibleMesuree,
  verdictNaturel,
  type CadreDuTest,
  origineDuTest,
} from '../engine/tests';
import { type OpposedResult } from '../engine/testOppose';
import { palierDuJet } from '../engine/paliersDeTest';
import { seuilDeReussite, seuilModule } from '../engine/probabilitesDeTest';
import type { TestJete } from './bus';
import { castInfo, type SpellLike } from '../engine/canauxDeMagie';
import { castTestOf, incantationCritique } from '../engine/testDeMagie';
import { formatDice, totalDuDe } from '../engine/dice';
import {
  formatWardSave,
  signeDuSeuil,
  type SeuilDeSauvegarde,
} from '../engine/traits/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { accorder, t } from '../i18n';
import { attackWeaponOf } from './combat/arme';
import { contreSortAttendu } from './combat/contreSort';
import { effectiveSpellOf } from './combat/surincantation';
import { faitsPrevusDuCritique } from './combat/critique';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { fenetreDuJeu } from './combatAuto';
import { incantationDeLEtape } from './etapeDIncantation';
import { ditDeLaRangee, faitsAnnonces, tableStepDef } from './tableDEtape';
import { resoudreOppositionDeCascade, secondReadOf, stepOpposedFreeze } from './jetDeLEtape';
import { tablesPosees } from './tablesPosees';
import { opposedAttackerLabel } from './libellesDeJet';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { SupportDetail } from '../engine/skills';
import { FLOWS } from './rollFlowSpecs';
import { defenseDeLEtape, parryWeaponOf } from './combat/oppositionDuCoup';
import { cadenceDeTable, JET_FIGE, jetFigeRevele, ownsLocal } from './netOwnership';
import { estLeMJ } from './sieges';
import { tonDuFait } from './recapLine';
import { type FaitApplique } from '../engine/faits';
import { faitsPrevusDeLaRangee } from './corruptionFlow';
import { actorIn, porteurParId } from './monde/combatants';
import { ventsAnnonces } from './combatOrParty';
import { RULE_REF } from '../engine/ruleRefs';
import { nomEnVue, porteurEnVue } from './visionDuGroupe';
import { drDuPorteur } from '../engine/apportsDeLaFiche';
import { drDeLaDifficulte } from './ligneDeJet';
import { partieDuPorteur, porteurDuJet } from './soldeDuJet';
import type { MenaceId } from '../engine/menace';
import { mancheOpposeeDeTaverneEnVue } from './tavernFlow';
import { fenetreDAttaque } from './fenetreDAttaque';
import { fenetreDeDefense } from './fenetreDeDefense';
import { fenetreDIncantation } from './fenetreDIncantation';
import { attaqueDeLEtape } from './etapeDAttaque';
import type {
  CompositionDeJet,
  ConsequenceEnVue,
  JetEnVue,
  LigneDeJet,
  LigneLue,
  OppositionEnVue,
  ReferenceDeJet,
  ReferenceDeSort,
  SorteDeJet,
  CumulEnVue,
} from './detailsDeJet';
import type { CascadeRollStep } from './pendings/etape';

type JetLuEnVue = Omit<JetEnVue, 'lignes'> & { lignes: LigneLue[] };

const LIBELLES_DU_SOIN: Record<TestDeSoin, (cat: Catalogue) => PlayerText> = {
  guerison: (cat) => refLabel('skills', { id: 'guerison' }, undefined, cat),
  'soin-aux-animaux': (cat) => refLabel('skills', { id: 'soin-aux-animaux' }, undefined, cat),
  'metier-empoisonneur': (cat) => refLabel('skills', { id: 'metier', spec: 'empoisonneur' }, undefined, cat),
  dexterite: (cat) => refLabel('characteristics', { id: 'dexterite' }, undefined, cat),
};

/** Le libellé de ligne du Test d'un soin. */
export const libelleDeTest = (test: TestDeSoin, cat: Catalogue = catalogueDuProcessus()): PlayerText => LIBELLES_DU_SOIN[test](cat);

/** CRB 042 l.57 ; MSRC 07 l.11 */
export const libelleDuSoin = (test: TestDeSoin, cat: Catalogue, mode?: HealMode): PlayerText =>
  (soinSansTest(test, cat, null, mode) ? t(mode === 'remede' ? 'heal.remedeSansTest' : 'heal.bandageSeul') : libelleDeTest(test, cat));

/** Ce que nomme la ligne du Test d'incantation du `sort` d'id `spellId` : la Compétence testée (`castInfo`), et le sort. LDB 40 l.13 ; LDB 46 l.22-24 */
const referencesDIncantation = (sort: SpellLike | undefined, spellId: string): { reference: ReferenceDeJet | null; sort: ReferenceDeSort } =>
  ({ reference: sort ? referenceDeCompetence(castInfo(sort).skill) : null, sort: { genre: 'sort', id: spellId } });

/** Le libellé de ligne d'une rangée de Test d'équipage : le rôle tenu, étoilé s'il est essentiel. */
export function libelleDeRole(part: { roleId: string; essential?: boolean }, cat: Catalogue = catalogueDuProcessus()): string {
  const role = entreeDe('crewRoles', part.roleId, cat);
  return role ? `${role.label}${part.essential ? ' ★' : ''}` : '';
}

/** Le libellé de ligne d'une rangée-participant : la Compétence qu'elle déclare (aucune : `undefined`, la
 *  rangée garde le sien). */
export const libelleDeRangee = (part: { skill?: RefDesignee }, cat: Catalogue = catalogueDuProcessus()): string | undefined =>
  part.skill ? refLabel('skills', part.skill, undefined, cat) : undefined;

/** Le libellé de ligne du jet FIGÉ d'un Test opposé d'étape : l'adversaire, et ce qu'il teste. */
export function libelleDuJetFige(opp: NonNullable<Parameters<typeof opposedAttackerLabel>[0]> & { attackerName: string }, cat: Catalogue = catalogueDuProcessus()): string {
  const teste = opposedAttackerLabel(opp, cat);
  return teste ? `${opp.attackerName} — ${teste}` : opp.attackerName;
}

/** Le libellé de ligne de l'attaque FIGÉE d'une Défense : l'arme d'une attaque gratuite de créature (#1858), sinon
 *  l'Attaque. */
export const libelleDeLAttaqueFigee = (pd: Pick<DefenseDue, 'suite' | 'weapon'>): string =>
  (pd.suite.mode === 'machine' && pd.suite.coup.manoeuvre ? pd.weapon.label : t('jet.attaque'));

/** Le jet d'attaque figé tel qu'il se lit avant la réponse de la Défense. */
export function lectureDeLAttaqueFigee(pd: Pick<DefenseDue, 'atk' | 'atkCompo'>, cat: Catalogue) {
  const modsDR = pd.atkCompo?.modsDR;
  return { jet: bumpSL(pd.atk, sommeDesDRComptes(pd.atk, modsDR), getTestPolicy(cat)), modsDR };
}

/** La graphie du seuil d'un dé (#1508). */
export const libelleDuSeuil = (seuil: SeuilDeSauvegarde, cat: Catalogue = catalogueDuProcessus()): string =>
  `${formatWardSave(seuil, cat)}${seuil.dome ? t('cf.sauvegardeDuDome') : ''}`;

/** Ce qui se tire d'un dé nu, et ses dés (« Hauteur de chute (2d10) »). */
export const libelleDuDe = (s: CascadeStep): string => `${s.label ?? ''} (${s.de ? formatDice(s.de.spec) : ''})`.trim();

/** Le total d'un dé nu, dans la lecture de l'étape : avec son unité, ou confronté à son seuil. */
export function lectureDuTotal(de: { unite?: string; seuil?: SeuilDeSauvegarde }, total: number, cat: Catalogue = catalogueDuProcessus()): string {
  if (de.seuil) return `${total} ${signeDuSeuil(de.seuil, total)} ${libelleDuSeuil(de.seuil, cat)}`;
  return de.unite ? accorder(`${total} ${de.unite}`) : String(total);
}

/** Le nom de la rencontre que lit l'étape à table `s`, une fois son dé tombé : celui de sa rangée. MyEdO/game#7827 */
function rencontreTiree({ table }: CascadeStep, cat: Catalogue): string | undefined {
  const tiree = table?.result && entreeDe('effectTables', table.tableId, cat);
  return tiree && tiree.nature === 'rencontre' ? tiree.entries.find(({ id }) => id === table.result!.id)?.label : undefined;
}

/** Le nom de la table d'une étape à table, celui que sa définition porte. */
export const libelleDeTable = (s: CascadeStep, cat: Catalogue = catalogueDuProcessus()): string | undefined => (s.table ? tableStepDef(s.table.tableId, cat)?.label : undefined);

type JetLu = ({ roll: number; sl?: number; success?: boolean } & Partial<CibleMesuree>) | null | undefined;
type ReglagesDeLigne = {
  id?: string;
  reference?: ReferenceDeJet | null;
  sort?: ReferenceDeSort;
  masque?: RollMask;
  composition?: CompositionDeJet;
  seuil?: RollBreakdown['seuil'];
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  sources?: readonly LigneDeSource[];
  /** Le Soutien du Test, dont la source d'Avantage nomme les aidants. CRB 024 l.144 */
  support?: SupportDetail;
  forcee?: boolean;
  critique?: boolean;
};

const referenceDeCompetence = (ref: RefDesignee): ReferenceDeJet => ({ genre: 'competence', ...ref });

/** Ce qu'un Test teste : la Puissance d'une armée, sa Compétence, à défaut sa Caractéristique. */
export function referenceDuSujet(sujet: CeQueTeste | { skill?: RefDesignee; characteristic?: CharKey } | undefined): ReferenceDeJet | null {
  if (sujet && 'puissance' in sujet) return { genre: 'puissance' };
  if (sujet?.skill) return referenceDeCompetence(sujet.skill);
  return sujet?.characteristic ? { genre: 'caracteristique', id: sujet.characteristic } : null;
}

/** La cible qu'une ligne annonce avant le jet : sa valeur bornée et les modificateurs de DR qu'elle compte. */
type CibleAnnoncee = { target?: number; drComptes?: number } | null | undefined;

/** La ligne du Test `test` de `qui` : sa `cible` est le plus haut dé qui réussit (`seuilDeReussite`), ses sources sont celles du jet posé `r`, la porte des jets comprise (`jeterLeDe`),
 *  à défaut celles qu'annonce `options` avant le jet. CRB 024 l.50-54 */
function ligne(qui: string | null | undefined, test: string, r: JetLu, annonce: CibleAnnoncee, options: ReglagesDeLigne = {}, cat: Catalogue): LigneLue {
  const { id, reference, sort, masque, composition, seuil, mods, modsDR, forcee, critique } = options;
  const aide = options.support?.avantage?.[0].cause;
  const sources = (r?.sources ?? options.sources)?.map((x) => (x.cause === aide ? { ...x, by: options.support!.ids.map((qui) => ({ id: qui })) } : x));
  const c = r?.target ?? annonce?.target ?? null;
  const drComptes = r?.drComptes ?? (modsDR ? sommeDesModificateursDR(modsDR) : annonce?.drComptes) ?? 0;
  const seuilDuDe = c === null ? null : seuilDeReussite({ target: c, drComptes }, getTestPolicy(cat), cat);
  const reussi = r?.success ?? (r != null && c != null && evaluateTest(r.roll, cibleBrute({ ...r, target: c }), undefined, getTestPolicy(cat)).success);
  const dr = r ? r.sl ?? 0 : null;
  return {
    genre: 'test', id, qui: qui ?? null, test, reference, ...(sort ? { sort } : {}),
    cible: masque ? null : seuilDuDe,
    ...(!r && c !== null ? { annonce: { target: c, drComptes } } : {}),
    jet: r && masque !== 'roll' ? {
      d100: r.roll, ...(r.deEcarte ? { ecarte: r.deEcarte } : {}), dr, reussi, verdict: reussi ? 'reussite' : 'echec',
      ...(dr !== null && !seuil && palierDuJet(dr, r.roll, cat) === 'stupefiant' ? { stupefiant: true } : {}),
      ...(forcee ? { forcee: true } : {}),
      ...(r.sansDe ? { sansDe: true } : {}),
      ...(critique ? { critique: true } : {}),
    } : null,
    ...(r && masque === 'roll' ? { masque: true, ...(reference ? { jete: { porteur: qui ?? null, reference, issue: { roll: r.roll, cible: seuilDuDe, dr: r.sl ?? 0, reussi }, ...origineDuTest(r) } } : {}) } : {}),
    ...(!masque && composition ? { composition } : {}),
    ...(!masque && seuil ? { seuil } : {}),
    ...(!masque && mods?.length ? { mods } : {}),
    ...(!masque && modsDR?.length ? { modsDR } : {}),
    ...(!masque && sources?.length ? { sources } : {}),
  };
}

type TestEnVue = { teste?: CeQueTeste; contexte?: ContexteDeTest; psych?: string; domaine?: string; chaosMagic?: true; menace?: MenaceId; combat?: true; cadreDuTest?: CadreDuTest; composeSonDR?: true };

/** Les DR que la fiche de `qui` ajoute à son Test `x` (`drDuPorteur`). */
function partsDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, qui: string | null | undefined, x: TestEnVue, cat: Catalogue): ReturnType<typeof drDuPorteur> {
  const c = porteurDuJet(s, { porteur: qui ?? null });
  const jet = x.teste && !('puissance' in x.teste) ? { ...x, teste: x.teste, cadre: x.cadreDuTest } : null;
  return c && jet ? drDuPorteur(c, jet, !!x.combat, partieDuPorteur(s, c, jet), cat) : { toute: [], reussite: [] };
}

/** Ce qui pèse sur le DR du Test `x` de `qui`, chaque part nommée : sa Difficulté au cœur qui la compte au DR, ses modificateurs
 *  déclarés (`modsDR`) tels que le dé les lit (`lignesAuDe`), ceux de l'outil d'un Test raté (`drSiRate`), puis ceux de la fiche du porteur (`drDuPorteur`) ; le jet posé `r` en garde les
 *  sommes : celle de toute issue (`drDeSequelle`), seule dite quand le porteur a changé depuis, et celle de sa réussite (`drDeReussite`).
 *  CRB 024 l.58-63 ; CRB 042 l.13 ; LDB 10 l.19 ; MyEdO/game#7024 */
function surLeDR(
  s: Jeu & Partial<CatalogueDeLaPartie>, qui: string | null | undefined,
  x: TestEnVue & { difficulty?: Difficulty; modsDR?: LigneDeDR[]; drSiRate?: LigneDeDR[] },
  r: Pick<CascadeRoll, 'roll' | 'drDeSequelle' | 'drDeReussite' | 'drSiRate' | keyof CibleMesuree> | null, cat: Catalogue,
): LigneDeDR[] {
  const { toute: duPorteur, reussite } = partsDuPorteur(s, qui, x, cat);
  const compte = r ? r.drDeSequelle ?? 0 : null;
  return [
    ...drDeLaDifficulte(x.difficulty, cat),
    ...lignesAuDe(x.modsDR ?? [], r?.roll),
    ...(r?.drSiRate ? x.drSiRate ?? [] : []),
    ...(compte === null || compte === sommeDesModificateursDR(duPorteur) ? duPorteur : compte === 0 ? [] : [{ label: t('jet.duPorteur'), dr: compte, famille: 'jet' as const, ref: RULE_REF['difficulte-et-modificateurs-du-personnage'] }]),
    ...(r?.drDeReussite && verdictNaturel(r) && sommeDesModificateursDR(reussite) === r.drDeReussite ? reussite : []),
  ];
}

function compositionDuJet(d: CompositionDeJet): CompositionDeJet {
  return { base: d.base, difficulty: d.difficulty, difficultyCombined: d.difficultyCombined,
    difficultyParts: d.difficultyParts, clamped: d.clamped };
}

function referenceDeLAttaque(attaquant: Combatant | undefined, arme: Weapon | undefined, cat: Catalogue): ReferenceDeJet | null {
  return attaquant && arme ? referenceDuSujet(attackTestOf(attaquant, arme, arme.type === 'distance' ? 'distance' : 'melee', { cat })) : null;
}

const ligneDuDetail = (id: 'attaquant' | 'defenseur', qui: string, d: RollBreakdown, reference: ReferenceDeJet | null, cat: Catalogue): LigneLue =>
  ligne(qui, d.label, d, undefined, { id, reference, mods: d.mods,
    modsDR: d.modsDR, composition: compositionDuJet(d), seuil: d.seuil }, cat);

const jete = <T extends object>(r: T | EchecSansJet | null | undefined): T | null => (estJete(r) ? r : null);

/** Le cumul que porte l'étape ou la rangée `x` d'un Test étendu, avant son jet. LDB 12 l.174 */
const cumulDe = ({ extendedDrTarget: cible, extendedDrDone: total = 0 }: Pick<CascadeStep, 'extendedDrTarget' | 'extendedDrDone'>): { cumul?: CumulEnVue } => (cible ? { cumul: { total, cible } } : {});

/** Une étape est un Test étendu quand elle, ou l'une de ses rangées, porte sa valeur cible. LDB 12 l.174 */
const estEtendue = (step: CascadeStep): boolean => step.extendedDrTarget != null || !!step.participants?.some((p) => p.extendedDrTarget != null);

function sorteDe(lignes: LigneLue[], oppose: OppositionEnVue | null): SorteDeJet {
  if (oppose) return 'oppose';
  if (lignes.every((l) => l.genre === 'de')) return 'de';
  if (lignes.every((l) => l.genre === 'table')) return 'table';
  return lignes.length > 1 ? 'multiple' : 'simple';
}

const vue = (flux: FlowKey, lignes: LigneLue[], oppose: OppositionEnVue | null = null, modsDR?: LigneDeDR[], sorte = sorteDe(lignes, oppose)): JetLuEnVue =>
  ({ flux, sorte, lignes, oppose, ...(modsDR?.length ? { modsDR } : {}) });

const oppositionEnVue = (o: Pick<OpposedResult, 'winner' | 'netSL'>): OppositionEnVue =>
  ({ gagnante: o.winner === 'egalite' ? null : o.winner === 'attaquant' ? 0 : 1, drNet: o.netSL });

/** Le Test opposé d'un coup tranché : la ligne 0 (l'attaquant) gagne quand le coup touche ; `null` sans jet de
 *  défense. Lu par `lireCoup` et par la fenêtre d'attaque (`fenetreDAttaque`). */
export function oppositionDuCoup(res: AttackResult): OppositionEnVue | null {
  return res.defenderDetail ? { gagnante: res.advantageTo === 'attaquant' ? 0 : res.advantageTo === 'defenseur' ? 1 : null, drNet: res.netSL } : null;
}

/** Coup d'attaque : la ligne de l'attaquant, qui porte les faits du coup (`faits`), celle du défenseur au Test opposé ;
 *  `slot` : l'étape qui joue l'un des deux jets, posée sur sa ligne. */
function lireCoup(flux: FlowKey, de: string, contre: string, res: AttackResult, attaque: ReferenceDeJet | null, defense: ReferenceDeJet | null, faits: FaitApplique[] = [], slot: { attaquant?: string; defenseur?: string }, cat: Catalogue): JetLuEnVue | null {
  if (!res.attackerDetail) return null;
  const lignes: LigneLue[] = [{ ...ligneDuDetail('attaquant', de, res.attackerDetail, attaque, cat), ...(slot.attaquant ? { slot: slot.attaquant } : {}), ...(faits.length ? { faits } : {}) }];
  if (res.defenderDetail) lignes.push({ ...ligneDuDetail('defenseur', contre, res.defenderDetail, defense, cat), ...(slot.defenseur ? { slot: slot.defenseur } : {}) });
  const oppose = lignes.some((l) => l.masque || (l.genre === 'test' && l.jet?.dr === null)) ? null : oppositionDuCoup(res);
  return vue(flux, lignes, oppose, undefined, res.defenderDetail ? 'oppose' : 'simple');
}

/** Les rangées d'un flux multi dont le dé est jeté ou à jeter (une rangée refusée n'a pas de dé). */
function rangees<P extends { id: string; result?: unknown; refus?: unknown }>(parts: readonly P[], lire: (p: P) => LigneLue | LigneLue[]): LigneLue[] {
  return parts.filter((p) => p.refus == null).flatMap(lire);
}

/** Les dés d'un lot, ceux du MJ tus à qui ne tient pas son siège. */
const vueDuLot = (s: Jeu, lot: LotDeDes): JetLuEnVue => vue('lotDeDes', lot.participants.map((r) => {
  const total = totalDuDe(r.spec, r.value);
  return { genre: 'de', id: r.id, qui: null, de: r.label, jet: r.auMJ && s.net.gmSeat != null && !estLeMJ(s) ? null : { naturel: r.value, total, lecture: String(total) } };
}));

/** Les faits d'une étape : ceux qu'elle a appliqués (`step.faits`), sinon, tant qu'elle attend sa validation, ceux que
 *  son annonce prévoit (`faitsAnnonces`). Deux prévisions n'en sont pas, faute d'être ce que « Continuer » applique sans
 *  dé : la fenêtre de Déviation prévoit la Blessure critique de l'option « Subir » quel que soit le choix posé
 *  (`faitsPrevusDuCritique`) ; la Maladresse tirée, ce que son application pose sans dé (`faitsPrevusDeLOups`), quand
 *  d'autres Oups en tirent un. Un fait stocké est un fait appliqué. */
export function faitsDeLEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep): FaitApplique[] {
  if (step.faits || step.committed) return step.faits ?? [];
  if (step.deviation && step.options) return faitsPrevusDuCritique(s, step.deviation);
  return faitsAnnonces(s, step, catalogueDu(s));
}

/** Les faits qu'une étape publie : aucun tant que le jet figé d'une étape opposée n'est pas révélé
 *  (`jetFigeRevele`). */
function faitsPublies(s: Jeu, step: CascadeStep, faits: FaitApplique[] | undefined): { faits?: FaitApplique[] } {
  if (!faits?.length) return {};
  const masquee = !!step.meta?.opposed && !!stepOpposedFreeze(step) && !jetFigeRevele(s, JET_FIGE.cascade(step));
  return masquee ? {} : { faits };
}

function posteDeLEtape(ref: CascadeStep['stake'], cat: Catalogue) {
  if (!ref || !('key' in ref)) return undefined;
  if (ref.key.dataset === 'activite') return posteDeLActivite(ref.key.kind, cat);
  if (!ref.key.entryId || categorieDeLEntreeDeLEnjeu(ref.key, cat) !== 'psychologies') return undefined;
  const psy = entreeDe('psychologies', ref.key.entryId, cat);
  if (!psy?.stake || typeof psy.stake === 'string') return undefined;
  return { nom: psy.label, enjeux: psy.stake.map((issue) => ({
    ...issue, effet: interpolerLEnjeu(ref, issue.effet) ?? issue.effet,
  })) };
}

/** Le poste de l'Activité `id` et ses enjeux ; au `gibier` visé, il le nomme, et sa réussite est une prise. DSLF 121 l.15 */
function posteDeLActivite(id: string, cat: Catalogue, gibier?: string) {
  const activite = activityById(id, cat);
  if (!activite) return undefined;
  const enjeu = activite.stake;
  const enjeux = typeof enjeu === 'string' ? [{ genre: 'regle' as const, titre: '', effet: enjeu }] : enjeu;
  const vise = gibier === undefined ? undefined : entreeDe('trappings', gibier, cat);
  if (!vise?.gibier) return { nom: activite.label, enjeux };
  const { jours } = vise.gibier;
  return {
    nom: t('tp.postePrecise', { activite: activite.label, precision: vise.label }),
    enjeux: enjeux?.map((e) => (e.genre === 'reussite' ? { ...e, effet: t('tp.enjeuDePrise', { gibier: vise.label, jours }) } : e)),
  };
}

/** Les lignes d'une rangée de bande (`BatchParticipant`), avec les faits que son étape publie : appliqués, sinon, tant
 *  que sa bande attend sa validation, prévus (`faitsPrevusDeLaRangee`). Un Test combiné y ajoute sa seconde lecture
 *  (`secondReadOf`). LDB 12 l.206 */
function ligneDeBande(s: Jeu, step: CascadeStep, part: BatchParticipant, cat: Catalogue): LigneLue[] {
  const r = jete(part.result);
  const libelle = libelleDeRangee(part.teste, cat) ?? (porteurEnVue(s, part.id) ? part.label : undefined) ?? nomEnVue(s, part.id);
  const faits = part.faits ?? (step.committed ? undefined : faitsPrevusDeLaRangee(s, step, part));
  // L'activité qui motive le test est celle de cette rangée, y compris en activité supplémentaire.
  const visible = porteurEnVue(s, part.id);
  const activite = visible && typeof part.meta?.activityId === 'string' ? posteDeLActivite(part.meta.activityId, cat, typeof part.meta.gibier === 'string' ? part.meta.gibier : undefined) : undefined;
  const role = visible && part.roleId ? libelleDeRole({ roleId: part.roleId, essential: part.essential }, cat) : '';
  const poste = activite ?? (role ? { nom: role } : undefined);
  return [{ ...(poste ? { poste } : {}), ...(part.porteurDuMonde ? { porteur: part.porteurDuMonde } : {}),
    ...ligne(part.id, libelle ?? '', r, part, { reference: referenceDuSujet(part.teste), mods: part.mods, modsDR: surLeDR(s, part.id, part, r, cat), sources: cibleMesuree(part).sources, support: part.support, forcee: part.forcee }, cat), ...faitsPublies(s, step, faits) },
    ...(part.second ? [ligne(part.id, part.second.label, secondReadOf(part.second, r) ?? null, part.second, { reference: referenceDuSujet(part.second.teste), forcee: part.forcee }, cat)] : [])];
}

/** Le jet FIGÉ d'une étape opposée (`meta.opposed`) face à une réponse (sa ligne, puis celle de sa seconde lecture),
 *  révélé selon le calendrier (`jetFigeRevele`). */
function opposeDEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, [reponse, ...seconde]: LigneLue[], r: CascadeRoll | null, base: number | undefined, cat: Catalogue): JetLuEnVue {
  const flux = step.participants ? 'cascadeEnBande' : 'cascade';
  const opp = step.meta?.opposed;
  const fige = stepOpposedFreeze(step);
  if (!opp || !fige) return vue(flux, [reponse, ...seconde], null, undefined, estEtendue(step) ? 'etendu' : undefined);
  const revele = jetFigeRevele(s, JET_FIGE.cascade(step));
  const auteur = opp.attackerId && !porteurEnVue(s, opp.attackerId)
    ? { ...opp, attackerName: nomEnVue(s, opp.attackerId) ?? '' }
    : opp;
  const adversaire = ligne(opp.attackerId, libelleDuJetFige(auteur, cat), opp.aT, undefined, { id: 'adversaire', masque: revele ? opp.masque : 'roll', reference: referenceDuSujet(opp.test), modsDR: opp.modsDR }, cat);
  const jetDeReponse = reponse.genre === 'test' && reponse.jet;
  const naturel = r && jetDeReponse && jetPropre(r, true, jetDeReponse.forcee, cat);
  const test = naturel && hydrateTR({ ...naturel, base });
  const opposition = revele && test && !jetDeReponse.forcee ? oppositionEnVue(resoudreOppositionDeCascade(test, fige, base)) : null;
  const duel = vue(flux, [adversaire, reponse, ...seconde], opposition, undefined, estEtendue(step) ? 'etendu' : 'oppose');
  if (s.pendingCascade?.participants[s.pendingCascade.cursor] === step && !step.participants) {
    const marchandage = marchandageEnVue(s, step, revele && !!r, cat);
    if (marchandage) duel.marchandage = marchandage;
  }
  return duel;
}

function jetPropre(r: CascadeRoll | null, oppose: boolean, forcee: boolean | undefined, cat: Catalogue): CascadeRoll | null {
  return r && oppose ? { ...r, success: verdictNaturel(forcee ? { ...r, forcee: true } : r, getTestPolicy(cat)) } : r;
}

/** L'étape `step` telle qu'elle s'annonce avant son dé : sans les Vents Tourbillonnants que son porteur n'a pas perçus.
 *  LDB 46 l.184 */
function etapeAnnoncee(s: Jeu, step: CascadeStep, cat: Catalogue): CascadeStep {
  const vents = step.mods?.find((m) => m.ref?.category === 'ventsTourbillonnants');
  const lanceur = porteurParId(s, step.actorId ?? '');
  const sort = entreeDe('spells', String(step.meta?.sort), cat);
  if (!vents || step.result || step.target == null || (lanceur && sort && ventsAnnonces(s.battle?.windsOfMagic, lanceur, sort, false))) return step;
  const cible = avecModificateur(cibleDe({ ...step, target: step.target }), -vents.value);
  return { ...step, mods: step.mods!.filter((m) => m !== vents), ...cibleMesuree(clampTarget(cible, getTestPolicy(cat), cat)) };
}

/** Le jet que joue l'étape d'attaque `step`, annoncé puis tombé (`lireCoup`), en face de la défense attendue. */
function lireLAttaque(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, cat: Catalogue): JetLuEnVue | null {
  const pa = garanti(attaqueDeLEtape(step), step.id, 'attaque de l’étape');
  const attaquant = actorIn(s, pa.attackerId);
  const cible = actorIn(s, pa.targetId);
  const arme = s.battle && attaquant && cible
    ? attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, s.battle, attaquant, cible, pa, cat, voileDuLieu(s, attaquant))
    : pa.weapon;
  const referenceAttaque = referenceDeLAttaque(attaquant, arme, cat);
  if (pa.result) {
    const mode = pa.result.defenderDetail?.mode;
    const test = cible && mode ? defenseTestOf(cible, mode, pa.result.parryWeapon, pa.result.defenderDetail?.competenceSubstituee, cat) : undefined;
    return lireCoup('cascade', pa.attackerId, pa.result.opposant ?? pa.targetId, pa.result, referenceAttaque, referenceDuSujet(test), fenetreDAttaque(s)?.issue?.faits, { attaquant: step.id }, cat);
  }
  const annonce = fenetreDAttaque(s);
  if (!annonce?.jet || !('pending' in annonce.jet)) return null;
  const attaque = annonce.jet.pending;
  const lignes: LigneLue[] = [{ slot: step.id, ...ligne(pa.attackerId, attaque.label, null, attaque, {
    id: 'attaquant', reference: referenceAttaque, mods: attaque.mods, modsDR: attaque.modsDR, sources: attaque.sources,
    composition: compositionDuJet(attaque),
  }, cat) }];
  const defense = annonce.defense;
  if (defense && 'pending' in defense) lignes.push(ligne(defense.pending.opposant ?? pa.targetId, defense.pending.label, null, null, {
    id: 'defenseur', reference: referenceDuSujet(defense.pending.test), mods: defense.pending.mods, modsDR: defense.pending.modsDR, sources: defense.pending.sources, composition: compositionDuJet({ ...defense.pending, base: null }),
  }, cat));
  return vue('cascade', lignes, null, undefined, defense ? 'oppose' : 'simple');
}

/** Le jet que joue l'étape d'incantation `step`, annoncé puis tombé, son dé masqué tant qu'un Contre-sort peut lui répondre ; un
 *  Projectile sans Test n'a que sa Localisation à tirer. LDB 46 l.159 ; ADE II 21 l.463 */
function lireLIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, cat: Catalogue): JetLuEnVue | null {
  const pc = garanti(incantationDeLEtape(step), step.id, 'incantation de l’étape');
  const r = pc.result;
  const revele = jetFigeRevele(s, JET_FIGE.incantation(pc, contreSortAttendu(s, pc)));
  const fenetre = fenetreDIncantation(s);
  if (!fenetre) return null;
  const sort = effectiveSpellOf(pc, actorIn(s, pc.casterId), cat);
  if (!fenetre.ligne) {
    if (!pc.missile) return vue('cascade', []);
    const cible = garanti(actorIn(s, pc.targetId), pc.targetId, 'cible du Projectile');
    const effectif = r && reverseRoll(r.roll);
    return vue('cascade', [{ genre: 'table', qui: pc.casterId, table: t('step.localisation'),
      jet: r && effectif ? { d100: r.roll, effectif, ligne: locationLabel(localisationTouchee(effectif, cible, cat), cible.bodyShape) } : null }]);
  }
  const annonce = !r || revele ? fenetre.ligne : undefined;
  return vue('cascade', [{ slot: step.id, ...ligne(pc.casterId, fenetre.ligne.label, r && { ...castTestOf(r, cat), sl: r.slPropre ?? r.sl }, annonce, {
    masque: revele ? undefined : 'roll',
    critique: !!r && !!sort && incantationCritique(r, sort, cat),
    ...referencesDIncantation(sort, pc.spellId),
    mods: annonce?.mods,
    sources: annonce?.sources,
    modsDR: annonce && [...drDeLaDifficulte(annonce.difficulty, cat), ...(annonce.modsDR ?? [])],
    composition: annonce ? compositionDuJet(annonce) : undefined,
  }, cat) }]);
}

/** Le duel que joue l'étape `step` d'une défense : l'attaque figée, son dé masqué tant que la réponse est due, et le jet du
 *  défenseur, annoncé puis tombé (`lireCoup`). MyEdO/game#990 */
function lireLaDefense(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, cat: Catalogue): JetLuEnVue | null {
  const d = defenseDeLEtape(s, step);
  const defenseur = actorIn(s, d.defenderId);
  const referenceAttaque = referenceDeLAttaque(actorIn(s, d.attackerId), d.weapon, cat);
  const test = defenseur && defenseTestOf(defenseur, d.result?.defenderDetail?.mode ?? d.mode,
    d.result?.parryWeapon ?? parryWeaponOf(defenseur, d, cat), d.competenceSubstituee, cat);
  const referenceDefense = referenceDuSujet(test || undefined);
  const annonce = fenetreDeDefense(s);
  if (d.result) return lireCoup('cascade', d.attackerId, d.defenderId, d.result, referenceAttaque, referenceDefense, annonce?.issue?.faits, { defenseur: step.id }, cat);
  const attaque = lectureDeLAttaqueFigee(d, cat);
  const lignes: LigneLue[] = [ligne(d.attackerId, libelleDeLAttaqueFigee(d), attaque.jet, undefined, { id: 'attaquant', reference: referenceAttaque, masque: jetFigeRevele(s, JET_FIGE.defense(d)) ? undefined : 'roll', modsDR: attaque.modsDR }, cat)];
  if (annonce?.jet) {
    lignes.push({ slot: step.id, ...ligne(d.defenderId, annonce.test, null, annonce.jet, {
      id: 'defenseur', reference: referenceDefense, mods: annonce.jet.mods, modsDR: annonce.jet.modsDR, sources: annonce.jet.sources, composition: compositionDuJet(annonce.jet),
    }, cat) });
  }
  return vue('cascade', lignes, null, undefined, d.renonce ? 'simple' : 'oppose');
}

/** Le Test d'une étape, précisé du DR qu'il exige. ZI 13 l.51 */
const libelleDuTest = ({ rollLabel, requireSL }: CascadeRollStep): string => (requireSL ? t('step.sujetPrecision', { sujet: rollLabel, precision: t('step.auDR', { n: requireSL }) }) : rollLabel);

/** Les jets d'une étape de cascade, courante puis au bilan. */
function lireEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, courante: boolean, cat: Catalogue): JetLuEnVue[] {
  if (step.meta?.defense) return [lireLaDefense(s, step, cat)].flatMap((v) => v ?? []);
  if (step.meta?.coup) return [lireLAttaque(s, step, cat)].flatMap((v) => v ?? []);
  if (step.meta?.incantation) return [lireLIncantation(s, step, cat)].flatMap((v) => v ?? []);
  if (step.participants) {
    if (step.meta?.opposed) return step.participants.filter((p) => p.refus == null).map((p) => opposeDEtape(s, step,
      ligneDeBande(s, step, { ...p, result: jetPropre(jete(p.result), true, p.forcee, cat) }, cat), jete(p.result), p.base, cat));
    const tete = step.participants.find((p) => p.refus == null);
    const lignes = rangees(step.participants, (p) => {
      const [sienne, ...seconde] = ligneDeBande(s, step, p, cat);
      return [{ ...sienne, ...(p === tete && step.extendedDrTarget != null ? cumulDe(step) : p === tete || !p.extendedDrPartage ? cumulDe(p) : {}) }, ...seconde];
    });
    const taverne = mancheOpposeeDeTaverneEnVue(s, step, cat);
    const issue = taverne?.issue;
    const gagnant = issue?.gagnant === 'joueur' ? taverne?.joueurId : issue?.gagnant === 'adversaire' ? taverne?.adversaireId : null;
    const indexGagnant = lignes.findIndex((l) => l.qui === gagnant);
    const opposition = issue ? { gagnante: indexGagnant >= 0 ? indexGagnant : null, drNet: issue.drNet } : null;
    const sorte = estEtendue(step) ? 'etendu' : taverne ? 'oppose' : 'multiple';
    return [vue('cascadeEnBande', lignes, opposition, step.meta?.aggregateDRMods, sorte)];
  }
  if (step.refus != null) return [];
  if (step.target != null) {
    const r = step.meta?.opposed?.auMJ && !estLeMJ(s) && !ownsLocal(s, garanti(step.actorId, step.id, 'jeteur du Test opposé')) ? null : jete(step.result);
    const reussi = r && { ...r, success: auDRRequis(r, step.requireSL ?? 0) };
    const annoncee = etapeAnnoncee(s, step, cat);
    const poste = step.actorId && porteurEnVue(s, step.actorId) ? posteDeLEtape(step.stake, cat) : undefined;
    const reponse = [{ slot: step.id, ...(poste ? { poste } : {}), ...(step.porteurDuMonde ? { porteur: step.porteurDuMonde } : {}), ...ligne(step.actorId, libelleDuTest(step), jetPropre(reussi, !!step.meta?.opposed, step.forcee, cat), annoncee, { reference: referenceDuSujet(step.teste), ...(step.evaluation === 'seuil' ? { seuil: step.verdict } : {}), mods: annoncee.mods, modsDR: surLeDR(s, step.actorId, step, r, cat), sources: cibleMesuree(step).sources, support: step.support, forcee: step.forcee, ...(annoncee.difficultyParts ? { composition: compositionDuJet({ ...annoncee, base: annoncee.base ?? null }) } : {}), critique: !!r && tablesPosees().critiques[step.kind]?.(s, step, cat) }, cat), ...cumulDe(step), ...faitsPublies(s, step, faitsDeLEtape(s, step)) },
      ...(step.second ? [ligne(step.actorId, step.second.label, secondReadOf(step.second, r) ?? null, step.second, { reference: referenceDuSujet(step.second.teste), forcee: step.forcee }, cat)] : [])];
    const { jetSubi } = step.meta ?? {};
    if (jetSubi) reponse.push(ligneDuDetail('attaquant', jetSubi.qui, jetSubi.detail, null, cat));
    return [courante || step.meta?.opposed ? opposeDEtape(s, step, reponse, r, step.base, cat) : vue('cascade', reponse, null, undefined, estEtendue(step) ? 'etendu' : undefined)];
  }
  if (step.table) {
    const r = step.table.auMJ && !estLeMJ(s) ? null : step.table.result;
    const reference = { genre: 'table', id: step.table.tableId } as const;
    return [vue('cascadeTirage', [{ genre: 'table', qui: step.actorId ?? null, table: rencontreTiree(step, cat) ?? libelleDeTable(step, cat) ?? step.label ?? step.id,
      reference, jet: r ? { d100: r.roll, effectif: r.die, ligne: ditDeLaRangee(tableStepDef(step.table.tableId, cat), r.id, r.lines), ...(r.issueDuPot ? { issueDuPot: r.issueDuPot } : {}) } : null, ...faitsPublies(s, step, faitsDeLEtape(s, step)) }])];
  }
  if (step.lot) return [vueDuLot(s, step.lot)];
  if (step.de) {
    const r = step.de.auMJ && !estLeMJ(s) ? null : step.de.result;
    return [vue('cascadeTirage', [{ genre: 'de', qui: step.actorId ?? null, de: libelleDuDe(step), jet: r ? { naturel: r.roll, total: r.total, lecture: lectureDuTotal(step.de, r.total, cat) } : null,
      ...faitsPublies(s, step, faitsDeLEtape(s, step)) }])];
  }
  return [];
}

/** Les conséquences de l'étape `step` quand elle ne porte aucune ligne de jet (`lireEtape`), par la même porte que les
 *  rangées (`faitsPublies`) : une étape sans jet les publie sur elle-même. */
export function consequencesDeLEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep): ConsequenceEnVue[] {
  if (lireEtape(s, step, true, catalogueDu(s)).length) return [];
  return (faitsPublies(s, step, faitsDeLEtape(s, step)).faits ?? []).map((f) => consequenceEnVue(s, f));
}

/** Le jet `j` de l'étape `st`, chaque ligne dite de ce qui la met en jeu. */
const avecSonObjet = (j: JetLuEnVue, st: CascadeStep): JetLuEnVue => ({
  ...j, lignes: j.lignes.map((l) => (l.genre === 'test' && st.label && st.label !== l.test ? { ...l, objet: st.label } : l)),
});

/** Les jets de la séquence ouverte : ceux de l'étape courante, tous à son bilan ; à la fin d'un combat que joue « L'essentiel », les bandes déjà jetées se lisent sous
 *  la courante, d'un seul écran (`toutResoudre`). MyEdO/game#7875 */
function jetsDeLaCascade(s: Jeu & Partial<CatalogueDeLaPartie>, cat: Catalogue): JetLuEnVue[] {
  const p = s.pendingCascade;
  if (!p) return [];
  if (p.cursor >= p.participants.length) return p.participants.filter(({ meta }) => !meta?.defense && !meta?.coup && !meta?.incantation).flatMap((st) => lireEtape(s, st, false, cat).map((j) => avecSonObjet(j, st)));
  const cur = p.participants[p.cursor];
  if (!cur) return [];
  const autres = p.combatEndBoundary && cur.participants && cadenceDeTable(s) === 'essentiel' ? p.participants.filter((st) => st !== cur && st.participants?.every((r) => r.result || r.refus != null)) : [];
  return [...(autres.length ? lireEtape(s, cur, true, cat).map((j) => avecSonObjet(j, cur)) : lireEtape(s, cur, true, cat)), ...autres.flatMap((st) => lireEtape(s, st, false, cat).map((j) => avecSonObjet(j, st)))];
}

/** Un fait appliqué tel que le groupe le voit : son porteur hors de vue n'est pas nommé, le ton suit son camp. */
function consequenceEnVue(s: Jeu, f: FaitApplique): ConsequenceEnVue {
  const { cible, camp: _camp, genre, valeur, ...detail } = f;
  const horsDeVue = !porteurEnVue(s, cible);
  return {
    genre, valeur, qui: horsDeVue ? null : cible, ...(horsDeVue ? { porteurHorsDeVue: true } : {}), ton: tonDuFait(f),
    ...(Object.keys(detail).length ? { detail } : {}),
  };
}

/** La ligne `m` d'un jet, chacun de ceux qui l'octroient (`by`) nommé tel que le groupe le connaît (`nomEnVue`). */
const auteursNommes = <M extends Pick<ModLine, 'by'>>(s: Jeu, m: M): M =>
  (m.by ? { ...m, by: m.by.map((a) => ({ ...a, label: a.label ?? (a.id === undefined ? undefined : nomEnVue(s, a.id) ?? undefined) })) } : m);

/** Le libellé de la ligne `m` d'un jet en vue, suivi de ceux qui l'octroient (`ModLine.by`), un nom que plusieurs portent dit
 *  une fois : « Soutien (Rex) ». */
export function libelleDeLaLigne(m: Pick<ModLine, 'label' | 'by'>): string {
  const noms = [...new Set((m.by ?? []).flatMap((a) => a.label ?? []))];
  return noms.length ? t('ecran.jet.octroyePar', { libelle: m.label, noms: noms.join(', ') }) : m.label;
}

/** LES JETS EN VUE de la fenêtre qui tient la main (`fenetreDuJeu`), dans l'ordre où elle les range, chacun avec au
 *  moins une ligne. Vide : aucune fenêtre, ou une fenêtre sans jet. */
export function jetsEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): JetEnVue[] {
  return jetsLus(s).filter((j) => j.lignes.length).map((lu) => ({ ...lu, lignes: lignesSousLesPrises(s, lu) })).map((j) => ({
    ...j,
    lignes: j.lignes.map(({ id, masque, reference, faits, jete: _jete, annonce: _annonce, slot: _slot, ...l }, i): LigneDeJet => {
      const porteurHorsDeVue = l.qui !== null && !porteurEnVue(s, l.qui);
      const qui = porteurHorsDeVue ? null : l.qui;
      const quiUnique = qui && j.lignes.filter((r) => r.qui === qui).length === 1 ? qui : null;
      return {
        ...l, ...(l.genre === 'test' && l.mods ? { mods: l.mods.map((m) => auteursNommes(s, m)) } : {}), ...(l.genre === 'test' && l.sources ? { sources: l.sources.map((m) => auteursNommes(s, m)) } : {}),
        qui, id: id ?? quiUnique ?? `${j.flux}/${i}`, reference: reference ?? null, etat: masque ? 'masque' : l.jet ? 'revele' : 'aJouer',
        ...(porteurHorsDeVue ? { porteurHorsDeVue: true } : {}),
        ...(faits?.length ? { consequences: faits.map((f) => consequenceEnVue(s, f)) } : {}),
      };
    }),
  }));
}

/** Les lignes du jet `j`, celle où son porteur a pris une source avant le dé montrée telle que ce dé la comptera
 *  (`prisesEnAttente`) : ses malus levés, le bonus joué, l'Avantage de sa Chance, chaque source dite. CRB 021 l.652 ; CRB 025 l.9 ;
 *  PDTC 27 l.363 */
function lignesSousLesPrises(s: Jeu & Partial<CatalogueDeLaPartie>, j: JetLuEnVue): LigneLue[] {
  const vues = new Set<string>();
  return j.lignes.map((l) => {
    if (l.genre !== 'test' || l.jet || l.masque || l.qui === null || !l.annonce || vues.has(l.qui)) return l;
    vues.add(l.qui);
    const prises = FLOWS[j.flux].prisesEnAttente(() => s, l.slot ?? l.id ?? l.qui);
    if (prises?.porteur !== l.qui || !prises.sources.length) return l;
    const cat = catalogueDu(s);
    const policy = getTestPolicy(cat);
    const { target, drComptes } = l.annonce;
    const cible = prises.sources.reduce(avecSource, cibleDuTest(target - (l.composition?.clamped ?? 0), 'intermediaire', 0, policy, drComptes));
    return { ...l, cible: seuilModule(cible, { solde: 0, dr: 0 }, policy, cat), sources: [...(l.sources ?? []), ...prises.sources] };
  });
}

function jetsLus(s: Jeu & Partial<CatalogueDeLaPartie>): JetLuEnVue[] {
  return fenetreDuJeu(s)?.cle === 'cascade' ? jetsDeLaCascade(s, catalogueDu(s)) : [];
}

/** La charge du Test jeté `jet`, d'issue `r` (#4848), avant ce que le groupe en voit (`testJeteEnVue`). */
export function chargeDuJet(jet: JetDeTest, r: TestResult, origine: OrigineDuJet): TestJete {
  return {
    porteur: jet.porteur,
    reference: referenceDuSujet(jet.teste)!,
    issue: { roll: r.roll, cible: seuilDeReussite(r), dr: r.sl, reussi: r.success },
    ...origine,
  };
}

/** Les Tests jetés que `s` masque au groupe (jets figés), dans l'ordre de leurs lignes : une partie ouverte sur `s` les
 *  retient jusqu'à l'appel qui les révèle (`creerPartie`). */
export function testsJetesMasques(s: Jeu & Partial<CatalogueDeLaPartie>): TestJete[] {
  return jetsLus(s).flatMap((j) => j.lignes.flatMap((l) => (l.jete ? [l.jete] : [])));
}

/** Le Test jeté `jet` tel que le groupe le voit en `s` (#4848), `null` tant qu'une ligne ouverte de son porteur en masque
 *  le dé (jet figé). Un porteur hors de vue sort `null` ; une valeur que la ligne masque (marchand) sort masquée. */
export function testJeteEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, jet: TestJete): TestJete | null {
  const masquante = jetsLus(s).flatMap((j) => j.lignes)
    .find((l) => l.genre === 'test' && l.qui === jet.porteur && (l.masque || l.jet?.dr === null));
  if (masquante?.masque) return null;
  const porteur = jet.porteur !== null && !porteurEnVue(s, jet.porteur) ? null : jet.porteur;
  return { ...jet, porteur, ...(masquante ? { issue: { ...jet.issue, cible: null, dr: null } } : {}) };
}
