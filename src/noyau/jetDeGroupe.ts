/** Le JET DE GROUPE et ses voies : ses candidats, son testeur, son soutien et les rangées de son Test étendu. */
import type { Weather } from '../engine/travelStages';
import { difficulteEnversLesFideles } from '../engine/magic';
import { nomOuAbsence } from '../engine/nom';
import type { Jeu } from './etat';
import type { Combatant, Difficulty, ContexteDeTest, LigneDeDR, LigneDeSource } from '../engine/types';
import { modulationDeLaFiche } from '../engine/apportsDeLaFiche';
import type { PairedSense } from '../engine/ops/contexte';
import type { CascadeStep, BatchParticipant } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { CandidatDuTest, JetDuGroupe, LigneDuCran } from './pendings/test';
import { designeDuSujet, type RollLineCombat, type RollLineSpec } from './ligneDeJet';
import type { ModLine } from '../engine/combat';
import { type RaisonDuRefus } from '../engine/journal';
import { sansCibleMesuree, cibleDe, cibleMesuree, type CibleMesuree } from '../engine/tests';
import { garanti } from '../lib/garanti';
import type { IdDeVoie } from './designations';
import {
  cleDuTeste,
  cranDuSoutien,
  peutTenter,
  employesQuiAssistent,
  soutienDe,
  soutienDuMeneurEtendu,
  type OptionsDuGroupe,
  type SujetContextualise,
  type SupportDetail,
  type VoieDuTest,
  contexteDuSujet,
} from '../engine/skills';
import { candidatsDuGroupe } from '../engine/testDeGroupe';
import { maxBy } from '../engine/pick';
import { refDeRegle } from '../engine/reglesChiffrees';
import { memeSource } from '../engine/suspension';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { tenuParUnHumain } from './sieges';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { probabiliteDeReussite } from '../engine/probabilitesDeTest';
import type { MenaceId } from '../engine/menace';
import { type LigneMontee, rollStep } from './jetMonte';
import type { BandRowsSpec } from './bandes';

/** Le groupe qui jette un Test : ses `membres`, qui l'aide (`OptionsDuGroupe`), et les lignes que la valeur de chaque
 *  membre fond (`dansLaValeur`). #6561 */
export interface GroupeDuTest extends Omit<OptionsDuGroupe, 'extraMod' | 'sense' | 'contexte' | 'menace' | 'whenHolds' | 'sources'> {
  membres: readonly Combatant[];
  dansLaValeur?: (actor: Combatant) => ModLine[];
  /** Test étendu : au `5e`, les aidants jettent chacun leur Test au lieu de soutenir (`soutienDuMeneurEtendu`). */
  etendu?: true;
  /** Le Test coûte à chaque participant : le jet proposé est l'acteur seul, les aidants s'ajoutent par le réglage
   *  `participants`. LDB 46 l.163, l.165 ; LDB 12 l.187 */
  sansAidantPropose?: true;
}

/** Le « groupe » du Test que l'acteur `actor` jette seul, sans Soutien, sur la voie que son joueur retient. LDB 12 l.195 */
export const groupeDUnSeul = (actor: Combatant): GroupeDuTest & { sansSoutien: true } => ({ membres: [actor], impose: actor, sansSoutien: true });

/** Ce que la ligne de chaque candidat déclare : sa Difficulté, la même pour tous ou la sienne, le sens sollicité, les
 *  modificateurs du Test et le monde où ils se jugent, son contexte, sa menace, ceux posés sur la cible, ses sources d'Avantage et de Désavantage, le pont et le temps (`RollLineSpec`). */
export interface LigneDuGroupe {
  difficulty: Difficulty | ((actor: Combatant) => Difficulty);
  sources?: (actor: Combatant) => readonly LigneDeSource[];
  surLeDR?: (actor: Combatant) => readonly LigneDeDR[];
  sense?: PairedSense;
  modificateurs?: SujetContextualise['modificateurs'];
  contexte?: ContexteDeTest;
  menace?: MenaceId;
  monde?: SujetContextualise['monde'];
  vsGroups?: SujetContextualise['vsGroups'];
  vsCulte?: SujetContextualise['vsCulte'];
  vsStatus?: SujetContextualise['vsStatus'];
  etat?: SujetContextualise['etat'];
  domaine?: SujetContextualise['domaine'];
  autrePartie?: SujetContextualise['autrePartie'];
  adversaire?: Combatant;
  psychGroups?: SujetContextualise['psychGroups'];
  surLaCible?: ModLine[];
  pont?: string;
  temps?: (actor: Combatant) => Weather | undefined;
  whenHolds?: RollLineSpec['whenHolds'];
  /** Le canal de combat du Test d'un jeteur SEUL : sa valeur suit le canal, qu'aucun Soutien ne fond. */
  combat?: Extract<RollLineCombat, { kind: 'test' }>;
}

/** LA PORTE du Test de groupe (#6561) : les membres qui peuvent jeter `test`, chacun avec sa ligne montée et son
 *  Soutien, et le proposé (`acteur`, sa fiche) ; `null` si personne ne peut tenter. Toute désignation du jeteur d'un
 *  Test du groupe en part. Un Test à plusieurs voies se jette sur une seule : les candidats de chaque voie qu'au moins
 *  un membre peut tenter (`voies`, par `cleDuTeste`), celles que l'imposé peut tenter s'il en est, et la voie retenue
 *  (`voie`), la plus sûre pour son proposé (`probabiliteDeReussite`, chaque voie à sa Difficulté), puis celle de plus
 *  forte chance, dont sont le proposé et les candidats ; l'imposé qui n'en peut tenter
 *  aucune subit le Test sur la seule voie retenue.
 *  LDB 12 l.187-200 ; LDB 12 l.195 ; EDOC 050 l.9 */
export function candidatsDuTest(
  groupe: GroupeDuTest, voies: SujetDuJet | readonly VoieDuTest[] | ((actor: Combatant) => SujetDuJet | readonly VoieDuTest[]), ligne: LigneDuGroupe,
  cat: Catalogue = catalogueDuProcessus(),
): { propose: JetDuGroupe; acteur: Combatant; candidats: CandidatDuTest[]; voie?: IdDeVoie; voies?: CascadeStep['voies'] } | null {
  if (Array.isArray(voies) && voies.length > 1) {
    const { impose } = groupe;
    const tentables = impose ? (voies as readonly VoieDuTest[]).filter((v) => peutTenter(impose, { ...v.test, contexte: ligne.contexte }, cat)) : voies;
    const parVoie = new Map<IdDeVoie, NonNullable<ReturnType<typeof candidatsDuTest>>>();
    // LDB 12 l.195
    for (const v of tentables.length ? tentables : voies) {
      const jeu = candidatsDuTest(groupe, [v], ligne, cat);
      const cle = jeu && cleDuTeste(garanti(jeu.propose.teste, 'voie', 'sujet de la voie du Test'));
      if (jeu && cle !== null && !parVoie.has(cle)) parVoie.set(cle, jeu);
    }
    const chanceDuPropose = (jeu: NonNullable<ReturnType<typeof candidatsDuTest>>): number =>
      garanti(jeu.candidats.find((c) => c.id === jeu.acteur.id), jeu.acteur.id, 'proposé du Test').chance;
    const reussiteDuPropose = ({ propose, acteur }: NonNullable<ReturnType<typeof candidatsDuTest>>): number => {
      const cible = cibleDe(propose);
      const jet = { teste: garanti(propose.teste, 'voie', 'sujet de la voie du Test'), ...contexteDuSujet(ligne, cat) };
      const modulation = modulationDeLaFiche(acteur, jet, cible, cat, { whenHolds: ligne.whenHolds });
      return modulation ? probabiliteDeReussite(cible, undefined, cat, modulation) : 0;
    };
    const parChance = [...parVoie].sort(([, a], [, b]) => chanceDuPropose(b) - chanceDuPropose(a));
    const retenue = maxBy(parChance, ([, jeu]) => reussiteDuPropose(jeu))?.item;
    if (!retenue) return null;
    const [voie, jeu] = retenue;
    const voiesDuJeu = Object.fromEntries([...parVoie].map(([cle, j]) => [cle, { candidats: j.candidats, equipe: [j.propose.id, ...(j.propose.support?.ids ?? [])] }]));
    return parVoie.size > 1 && tentables.length ? { ...jeu, voie, voies: voiesDuJeu } : jeu;
  }
  const { membres, dansLaValeur, etendu, sansAidantPropose, ...options } = groupe;
  const lignes = (c: Combatant): ModLine[] => dansLaValeur?.(c) ?? [];
  const resultat = candidatsDuGroupe(membres, voies, {
    ...options, sense: ligne.sense, contexte: ligne.contexte, menace: ligne.menace, whenHolds: ligne.whenHolds, sources: ligne.sources, ...(dansLaValeur ? { extraMod: (c: Combatant) => lignes(c).reduce((n, l) => n + l.value, 0) } : {}),
  }, cat);
  if (!resultat) return null;
  const monter = ({ actor, voie, valeur, chance, eligibles, support }: (typeof resultat.candidats)[number]): CandidatDuTest => {
    const declaree = voie.difficulty ?? ligne.difficulty;
    // LDB 40 l.83, l.85
    const difficulty = difficulteEnversLesFideles(actor, ligne, cat)?.difficulty ?? (typeof declaree === 'function' ? declaree(actor) : declaree);
    const sources = [...(ligne.sources?.(actor) ?? []), ...(voie.sources ?? [])];
    const surLeDRDe = (c: Combatant) => [...(ligne.surLeDR?.(c) ?? []), ...(voie.surLeDR?.(c) ?? [])];
    const surLeDR = surLeDRDe(actor);
    const fondues = lignes(actor);
    const { test } = voie;
    const sujet = { skill: test.skill, characteristic: test.characteristic, sense: ligne.sense, modificateurs: ligne.modificateurs, contexte: ligne.contexte, menace: ligne.menace, vsGroups: ligne.vsGroups, vsCulte: ligne.vsCulte, vsStatus: ligne.vsStatus, etat: ligne.etat, domaine: ligne.domaine, autrePartie: ligne.autrePartie, psychGroups: ligne.psychGroups, adversaire: ligne.adversaire, monde: ligne.monde };
    const surLaCible = [...(ligne.surLaCible ?? []), ...(voie.surLaCible ?? [])];
    const teste = designeDuSujet(test);
    const auCran = (s: SupportDetail | undefined): LigneDuCran => {
      const soutien = s && etendu ? soutienDuMeneurEtendu(s) : s;
      const value = valeur + (s?.bonus ?? 0);
      const montee = rollStep({
        actor,
        test: sujet,
        difficulty,
        ...(ligne.combat ? { combat: ligne.combat } : {
          valeur: value,
          ...(voie.valeur !== undefined ? { valeurEtrangere: true } : {}),
          ...(soutien ? { soutien } : {}),
          ...(fondues.length ? { dansLaValeur: fondues } : {}),
        }),
        ...(surLaCible.length ? { surLaCible } : {}),
        ...(sources.length ? { sources } : {}),
        ...(surLeDR.length ? { surLeDR } : {}),
        ...(ligne.pont !== undefined ? { pont: ligne.pont } : {}),
        temps: ligne.temps?.(actor),
        whenHolds: ligne.whenHolds,
      }, cat);
      return { value, base: montee.base, ...(montee.mods ? { mods: montee.mods } : {}), ...(montee.modsDR ? { modsDR: montee.modsDR } : {}), ...cibleMesuree(montee), ...(soutien && (soutien.count > 0 || soutien.avantage) ? { support: soutien } : {}) };
    };
    // LDB 12 l.189
    const retenables = eligibles.filter((a) => a.valeur <= valeur).map((a) => a.id);
    const crans: LigneDuCran[] = [];
    // MDG 58 l.27
    for (let k = 0; k <= Math.min(retenables.length, options.aidantsMax ?? Infinity); k++) {
      const s = support && soutienDe(actor, test, retenables.slice(0, k), cat);
      // LDB 12 l.198
      if (s && s.ids.length < k) break;
      crans[s ? cranDuSoutien(s) : 0] ??= auCran(s);
    }
    // CRB 076 l.115
    const employes = employesQuiAssistent(actor, test);
    const aidants = support && etendu && !soutienDuMeneurEtendu(support) ? retenables.filter((id) => !employes.includes(id)).map((id) => {
      const aidant = garanti([...(groupe.soutiens?.(actor, test) ?? membres)].find((c) => c.id === id), id, 'aidant du Test étendu');
      const siennes = ligne.sources?.(aidant) ?? [];
      const sesDR = surLeDRDe(aidant);
      return { id, difficulty, ...rollStep({
        actor: aidant, test: sujet, difficulty, whenHolds: ligne.whenHolds, ...(siennes.length ? { sources: siennes } : {}),
        ...(surLaCible.length ? { surLaCible } : {}), ...(sesDR.length ? { surLeDR: sesDR } : {}),
      }, cat) };
    }) : [];
    return {
      id: actor.id, chance, valeur, difficulty, ...(teste ? { teste } : {}), eligibles, lignes: crans, ...(aidants.length ? { aidants } : {}),
      ...(options.aidantsMax !== undefined ? { aidantsMax: options.aidantsMax } : {}),
    };
  };
  const candidats = resultat.candidats.map(monter);
  const acteur = resultat.propose.actor;
  const proposeLeJet = composerLeJet(candidats, [acteur.id, ...(sansAidantPropose ? [] : resultat.propose.support?.ids ?? [])], (id) => (id === acteur.id ? acteur : undefined));
  if ('refus' in proposeLeJet) throw new Error(`Test de groupe : l'équipe du proposé ${acteur.id} se refuse (${JSON.stringify(proposeLeJet.refus)})`);
  return { propose: proposeLeJet, acteur, candidats };
}

/** Le jet que composent les `participants` d'un Test de groupe parmi ses `candidats` : le jeteur est le participant de
 *  plus forte chance (le premier dans l'ordre du groupe à égalité), ses aidants les autres, et la ligne celle du cran
 *  de leur Soutien, que la porte a montée sur le Test du jeteur, réécrit sur eux ; ou le refus qui dit pourquoi ces
 *  participants ne composent pas le jet. `porteur` nomme un participant. LDB 12 l.189, l.195-198 ; CRB 024 l.144-146 ; CRB 076 l.115 */
export function composerLeJet(
  candidats: readonly CandidatDuTest[], participants: readonly string[], porteur: (id: string) => Combatant | undefined,
): JetDuGroupe | { refus: RaisonDuRefus } {
  const nom = (id: string) => nomOuAbsence(porteur(id), 'heros', id);
  const retenus = new Set(participants);
  if (!retenus.size) return { refus: { motif: 'sansParticipant' } };
  const jeteur = maxBy(candidats.filter((c) => retenus.has(c.id)), (c) => c.chance)?.item;
  if (!jeteur) return { refus: { motif: 'sansJeteur' } };
  const autre = [...retenus].find((id) => id !== jeteur.id && !jeteur.eligibles.some((a) => a.id === id));
  if (autre !== undefined) return { refus: { motif: 'pasAidant', qui: nom(autre), jeteur: nom(jeteur.id) } };
  const aidants = jeteur.eligibles.filter((a) => retenus.has(a.id));
  // LDB 12 l.189
  const plusFort = aidants.find((a) => a.valeur > jeteur.valeur);
  if (plusFort) return { refus: { motif: 'aidantPlusFort', qui: nom(plusFort.id), jeteur: nom(jeteur.id) } };
  const { lignes, eligibles: _eligibles, chance: _chance, valeur: _valeur, aidants: etendus, aidantsMax, ...fiche } = jeteur;
  const ids = aidants.map((a) => a.id);
  // MDG 58 l.27
  if (aidantsMax !== undefined && ids.length > aidantsMax) return { refus: { motif: 'tropDAidants', jeteur: nom(jeteur.id), n: aidantsMax } };
  // CRB 024 l.144 ; CRB 076 l.115
  const aideParAvantage = !!etendus || !!lignes[1]?.support?.avantage;
  const ligneDuCran = lignes[aideParAvantage ? Math.min(ids.length, 1) : ids.length];
  // LDB 12 l.198
  if (!ligneDuCran) return { refus: { motif: 'tropDAidants', jeteur: nom(jeteur.id), n: lignes.length - 1 } };
  const { support: soutienDuCran, ...auCran } = ligneDuCran;
  const mods = auCran.mods?.map((m) => (memeSource(m.ref, refDeRegle('soutien')) ? { ...m, by: ids.map((id) => ({ id })) } : m));
  // CRB 076 l.115
  const avec = etendus && ids.length ? { aidants: etendus.filter((a) => retenus.has(a.id)) } : soutienDuCran ? { support: { ...soutienDuCran, count: ids.length, ids } } : {};
  return { ...fiche, ...auCran, ...(mods ? { mods } : {}), ...avec };
}

/** Les participants d'un jet de groupe posé (l'étape, le Test ou le Test étendu qui le porte) : son jeteur, puis ses
 *  aidants, ceux qui jettent avec lui au Test étendu ou ceux de son Soutien. LDB 12 l.187-200 ; CRB 076 l.115 */
export const participantsDuJet = (porteur: { actorId?: string; support?: SupportDetail; aidants?: readonly { id: string }[] }): string[] =>
  porteur.actorId === undefined ? [] : [porteur.actorId, ...(porteur.aidants?.map((a) => a.id) ?? porteur.support?.ids ?? [])];

/** Plus d'un membre peut-il participer à ce Test de groupe : plusieurs candidats, ou un candidat qu'un aidant peut
 *  soutenir ? Les participants ne se règlent que là. LDB 12 l.189 ; #6561 */
export const plusieursParticipants = (candidats: readonly CandidatDuTest[]): boolean => candidats.length > 1 || candidats.some((c) => c.lignes.length > 1);

/** Les candidats du Test de groupe de l'étape `etape` : ceux de sa voie retenue quand elle porte des `voies`, sinon ceux
 *  qu'elle porte. LDB 12 l.195 ; #6561 */
export const candidatsDeLEtape = (etape: Pick<CascadeStep, 'candidats' | 'voie' | 'voies'> | undefined): CandidatDuTest[] | undefined =>
  (etape?.voies && etape.voie !== undefined ? etape.voies[etape.voie].candidats : etape?.candidats);

/** Les rangées de l'étape courante que leur porteur peut encore mettre sur une autre voie : plusieurs voies, dé non tombé.
 *  LDB 12 l.195 */
export const rangeesAVoies = ({ pendingCascade: pc }: Pick<Jeu, 'pendingCascade'>): (BatchParticipant & Required<Pick<BatchParticipant, 'voie' | 'voies'>>)[] =>
  (pc?.participants[pc.cursor]?.participants ?? []).filter((r): r is ReturnType<typeof rangeesAVoies>[number] => !!r.interactive && !r.result && !!r.voies && r.voie !== undefined);

/** Ce que l'étape d'un Test de groupe porte de son jeu (`candidatsDuTest`) : sa voie retenue et les candidats de chaque
 *  voie, sinon ses candidats là où plus d'un membre peut y participer (`plusieursParticipants`). LDB 12 l.195 ; #6561 */
export const champsDuJeuDeGroupe = (jeu: Pick<CascadeStep, 'candidats' | 'voie' | 'voies'>): Pick<CascadeStep, 'candidats' | 'voie' | 'voies'> => {
  if (jeu.voies && jeu.voie !== undefined) return { voie: jeu.voie, voies: jeu.voies };
  return jeu.candidats && plusieursParticipants(jeu.candidats) ? { candidats: jeu.candidats } : {};
};

declare const SANS_SIEGE: unique symbol;
/** Des membres qu'aucun humain ne tient, tels que `campSansSiege` les trie. #6651 */
export type CampSansSiege = readonly Combatant[] & { readonly [SANS_SIEGE]: true };

/** Ceux des `membres` qu'aucun humain ne tient (`tenuParUnHumain`). #6651 */
export const campSansSiege = (s: Parameters<typeof tenuParUnHumain>[0], membres: readonly Combatant[]): CampSansSiege =>
  // eslint-disable-next-line murs/marques -- #6651 : l'unique cast de ce module pour `CampSansSiege` — trier les membres sans siège EST le corps de métier de `campSansSiege`.
  membres.filter((c) => !tenuParUnHumain(s, c.id)) as readonly Combatant[] as CampSansSiege;

/** Le Soutien de qui n'en reçoit aucun. */
const SANS_SOUTIEN: SupportDetail = { count: 0, bonus: 0, ids: [] };

/** Le proposé du Test de groupe que jetterait l'un des `membres` : son id, sa voie, sa valeur soutenue et son Soutien,
 *  pour qui affiche, estime ou porte la décision d'ouvrir le Test ; `null` si personne ne peut tenter. Le jeteur se
 *  désigne sur l'étape (`GroupeDuTest`). LDB 12 l.189 ; #6651 */
export function testeurPrevu<V extends VoieDuTest = VoieDuTest>(
  groupe: { membres: readonly Combatant[] } & OptionsDuGroupe, voies: SujetDuJet | readonly V[] | ((actor: Combatant) => SujetDuJet | readonly V[]),
  cat: Catalogue = catalogueDuProcessus(),
): { id: string; voie: V; value: number; support: SupportDetail } | null {
  const { membres, ...options } = groupe;
  const c = candidatsDuGroupe(membres, voies, options, cat)?.propose;
  return c ? { id: c.actor.id, voie: c.voie, value: c.soutenue, support: c.support ?? SANS_SOUTIEN } : null;
}

/** Celui d'un camp qu'aucun humain ne tient qui jette le Test du groupe ; `undefined` si personne ne peut tenter.
 *  LDB 12 l.189 ; #6651 */
export function testeurDOffice(groupe: { membres: CampSansSiege } & OptionsDuGroupe, voies: Parameters<typeof testeurPrevu>[1], cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const prevu = testeurPrevu(groupe, voies, cat);
  return groupe.membres.find((c) => c.id === prevu?.id);
}

/** Les champs de la ligne d'un Test que la désignation remplace (`ligneReportee`, sa Difficulté, son Soutien, son outil) : chaque
 *  clé de `CibleMesuree`, ni plus ni moins, sans quoi la liste ne compile pas. */
const CHAMPS_DE_LA_LIGNE: readonly string[] = Object.keys({
  base: true, mods: true, modsDR: true, difficulty: true, support: true, aidants: true, itemUid: true, drSiRate: true,
  target: true, clamped: true, drComptes: true, drDAvantage: true, drDeSequelle: true, drDeReussite: true, echecImpose: true, deNaturel: true, deEcarte: true, soldeDAvantage: true, combat: true, sources: true, plafondDR: true, forcee: true, secondeLecture: true, sansDe: true,
} satisfies Record<keyof CibleMesuree | 'base' | 'mods' | 'modsDR' | 'difficulty' | 'support' | 'aidants' | 'itemUid' | 'drSiRate', true>);

/** La ligne montée du jet `c` : base, lignes et cible mesurée, ses champs absents omis. */
export const ligneReportee = (c: Pick<LigneMontee, 'base' | 'mods' | 'modsDR'> & Parameters<typeof cibleMesuree>[0]): LigneMontee => ({ base: c.base, ...(c.mods ? { mods: c.mods } : {}), ...(c.modsDR ? { modsDR: c.modsDR } : {}), ...cibleMesuree(c) });

/** Le Soutien du jet `c` : ses aidants qui jettent avec lui (Test étendu au `5e`, CRB 076 l.115), sinon son Soutien fondu. */
export const soutienDuCandidat = (c: JetDuGroupe) => (c.aidants ? { aidants: c.aidants } : c.support ? { support: c.support } : {});

/** L'outil du jet `c`, et ce qu'il ajoute à son Test raté. LDB 60 l.22, l.50, l.58 */
export const outilDuCandidat = (c: JetDuGroupe) => ({ ...(c.itemUid !== undefined ? { itemUid: c.itemUid } : {}), ...(c.drSiRate ? { drSiRate: c.drSiRate } : {}) });

/** `porteur` sans les champs de sa ligne. */
const sansLaLigne = (porteur: object) => Object.fromEntries(Object.entries(sansCibleMesuree(porteur)).filter(([k]) => !CHAMPS_DE_LA_LIGNE.includes(k)));

/** `porteur` (l'étape ou le pending qui porte le Test) avec la ligne du jet `c` à la place de la sienne. */
export function avecLaLigneDe<T extends object>(porteur: T, c: JetDuGroupe): T {
  return { ...sansLaLigne(porteur), ...ligneReportee(c), ...soutienDuCandidat(c), ...outilDuCandidat(c), difficulty: c.difficulty } as T;
}

/** Les rangées d'un Round du Test étendu que compose le jet `jet`, au cumul `cumul` : son meneur, puis chacun de ses aidants.
 *  CRB 076 l.115 */
export function rangeesDuTestEtendu(jet: JetDuGroupe, cumul: Required<Pick<BatchParticipant, 'extendedDrTarget' | 'extendedDrDone'>>): Omit<BatchParticipant, 'interactive'>[] {
  const commun = { teste: garanti(jet.teste, jet.id, 'sujet du Test étendu'), result: null, extendedDrPartage: true, ...cumul };
  return [
    { id: jet.id, difficulty: jet.difficulty, ...ligneReportee(jet), ...(jet.support ? { support: jet.support } : {}), ...commun },
    ...(jet.aidants ?? []).map((a) => ({ ...a, ...commun })),
  ];
}
/** Les champs d'une rangée de Test étendu que son Round suivant reprend, son dé et ses influences rendus. */
const CHAMPS_DU_ROUND = ['id', 'teste', 'difficulty', 'base', 'mods', 'modsDR', 'support', 'contexte', 'psych', 'extendedDrTarget', 'extendedDrPartage'] as const;

/** La rangée `r` au Round suivant de son Test étendu, au cumul `cumul`. LDB 12 l.174 */
export const rangeeDuRoundSuivant = (r: BatchParticipant, cumul: number): Omit<BatchParticipant, 'interactive'> => ({
  ...(Object.fromEntries(CHAMPS_DU_ROUND.flatMap((k) => (r[k] === undefined ? [] : [[k, r[k]]]))) as Pick<BatchParticipant, (typeof CHAMPS_DU_ROUND)[number]>),
  ...cibleMesuree({ ...r, forcee: undefined, sansDe: undefined }), extendedDrDone: cumul, result: null,
});

/** La bande `etape` d'un Test étendu, redite avec les rangées `rows`. */
export const bandeDuTestEtendu = ({ id, kind, label, stake, contexte, annulable, aLaMain, candidats, meta }: CascadeStep, rows: Omit<BatchParticipant, 'interactive'>[]): BandRowsSpec & { meta?: CascadeStepMeta } =>
  ({ id, kind, label, stake: garanti(stake, id, 'enjeu de la bande'), contexte, ...(annulable?.par === undefined ? {} : { annulable: { ...annulable, par: annulable.par } }), aLaMain, candidats, meta, rows });
