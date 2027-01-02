/**
 * L'OFFRE DES RÉGLAGES DE L'INCANTATION EN ATTENTE (#3328, #3368) : dans sa phase, un réglage de l'étape d'incantation ne s'offre
 * que là où il change le Sort, au siège qui pilote le lanceur (`DeclarationDuReglage.offre`, `DE_L_INCANTATION`). Lu
 * par le verbe qui règle un jet (`fermetureDuReglage`), par la fenêtre qui tient la main (`fermeturesDeLaFenetre`) et
 * par la fenêtre d'incantation (`fenetreDIncantation`).
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { FermetureDuJet } from '../engine/raisonsDuRefus';
import type { ReglageDu } from './reglagesDuJet';
import type { IncantationEnCours } from './pendings/incantation';
import { incantationCourante } from './etapeDIncantation';
import type { SortJoue } from './pendings/coup';
import { effectiveSpellOf, surincantationFermee } from './combat/surincantation';
import { actorIn } from './monde/combatants';
import { aiDriven, influencesLocally } from './netOwnership';
import { choixDuLancement } from '../engine/spellRange';
import { optionsAdmises } from './combat/flowEval';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { castInfoIsPrayer } from '../engine/canauxDeMagie';
import { canauxDeFocalisation } from '../engine/magic';
import { incantationCritique, issueDuJetDIncantation } from '../engine/testDeMagie';
import { domainesDuLancement } from '../engine/grimoire';
import { garanti } from '../lib/garanti';
import { objetChargeDe } from '../engine/consumables';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { spellEffectOps, type Condition } from '../engine/flowCore';
import { formesAuChoix, type FormeAuChoix } from '../engine/formesAuChoix';
import { optionsDuLancement, type GroupeDuLancement } from '../engine/optionsDuLancement';
import { jetsSurLeTableauPermis, overcastSourceOf, spellHasOvercastTableRoll } from '../engine/overcast';
import { getTestPolicy } from '../engine/testPolicy';
import { t } from '../i18n';
import { faitsDuLieu } from './faitsDuLieu';
import { DIR8_ORDER } from '../geometry/dir8';

type SpellData = EntreeDuDataset<'spells'>;

const SUR_SOI = { kind: 'self' } as const;

/** Le Sort `spell` qui s'inscrit sur l'écrit `uid` : son Test et ses contrecoups, sans cible, opposition, durée ni effet. VDM 74 l.27 */
export const sortInscrit = (spell: SpellData, uid: string): SortJoue => ({
  ...spell, inscription: uid, effects: undefined, echec: undefined, conditionDeLancement: undefined, once: undefined, opposed: undefined, missile: undefined, breathAttack: undefined, range: SUR_SOI, target: SUR_SOI, duration: null, surincantation: undefined,
});

/** Le Sort de l'incantation `pc` avant les choix de son lanceur : son entrée, au Domaine choisi (`pc.domaine`), ou elle
 *  qui s'inscrit (`sortInscrit`). */
export function sortARegler(pc: Pick<IncantationEnCours, 'spellId' | 'support' | 'domaine'> | null, cat: Catalogue): SortJoue | undefined {
  const imprime = pc ? entreeDe('spells', pc.spellId, cat) : undefined;
  const sort: SortJoue | undefined = imprime && pc?.domaine ? { ...imprime, domain: { id: pc.domaine } as SpellData['domain'] } : imprime;
  return sort && pc?.support && 'inscription' in pc.support ? sortInscrit(sort, pc.support.uid) : sort;
}

/** VDM 57 l.109-117 */
const CAMPS_AU_CHOIX = [
  { id: 'allies', affects: { kind: 'relation', who: 'target', is: 'allie' } },
  {
    id: 'ennemis',
    affects: {
      kind: 'all',
      of: [
        { kind: 'relation', who: 'target', is: 'adversaire' },
        { kind: 'not', of: { kind: 'relation', who: 'target', is: 'neutre' } },
      ],
    },
  },
] satisfies readonly { id: 'allies' | 'ennemis'; affects: Condition }[];

/** RM 48 l.19 */
const LANCEUR_AU_CHOIX = [
  { id: 'sansLanceur', affects: { kind: 'not', of: { kind: 'relation', who: 'target', is: 'soi' } } },
  { id: 'tous', affects: undefined },
] satisfies readonly { id: 'sansLanceur' | 'tous'; affects: Condition | undefined }[];

/** HEPG 36 l.61 */
const UNE_OU_ZONE = [
  { id: 'zone', affects: undefined },
  { id: 'une', affects: undefined, auCentre: true },
] satisfies readonly { id: 'zone' | 'une'; affects: undefined; auCentre?: true }[];

const CHOIX_DE_CIBLES: Record<NonNullable<Extract<SpellData['target'], { kind: 'area' }>['choixDeCibles']>, readonly { id: 'allies' | 'ennemis' | 'sansLanceur' | 'tous' | 'zone' | 'une'; affects: Condition | undefined; auCentre?: true }[]> = {
  camp: CAMPS_AU_CHOIX, lanceur: LANCEUR_AU_CHOIX, uneOuZone: UNE_OU_ZONE,
};

/** Les choix de cibles que propose une Zone d'Effet (`choixDeCibles`) ; `auCentre` : celui seul qui se tient sur la case visée. */
export function choixDeCiblesDuSort(cible: SpellData['target']) {
  if (cible?.kind !== 'area' || !cible.choixDeCibles) return [];
  return CHOIX_DE_CIBLES[cible.choixDeCibles].map(({ id, ...choix }) => ({ id, label: t(`incantation.choixDeCibles.${id}`), ...choix }));
}

/** Options désignables de l'incantation en combat. */
export function choixDeCiblesEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const pc = incantationCourante(s);
  return s.battle && pc?.zone ? choixDeCiblesDuSort(sortARegler(pc, catalogueDu(s))?.target ?? null) : [];
}

/** L'option retenue pour le lancement, la première par défaut. */
export function choixDeCiblesRetenu(options: ReturnType<typeof choixDeCiblesDuSort>, id?: string) {
  return options.find((option) => option.id === id) ?? options[0];
}

/** Le filtre de la Zone d'Effet et celui de l'option retenue, ou celui des cibles désignées. */
export function filtreDeCiblesDuSort(cible: SpellData['target'], choix?: string): Condition | undefined {
  if (cible?.kind === 'count') return cible.affects;
  if (cible?.kind !== 'area') return undefined;
  const filtreDuChoix = choixDeCiblesRetenu(choixDeCiblesDuSort(cible), choix)?.affects;
  if (cible.affects && filtreDuChoix) return { kind: 'all', of: [cible.affects, filtreDuChoix] };
  return filtreDuChoix ?? cible.affects;
}

/** Les options du `choix` de lancement (`choixDuLancement`) du sort en attente, jugées sur le lanceur et sa cible, vides quand il n'en a pas.
 *  VDM 57 l.74 */
export function optionsDuSortEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const pc = incantationCourante(s);
  const cat = catalogueDu(s);
  const choix = choixDuLancement(sortARegler(pc, cat)?.effects);
  return choix ? optionsAdmises(choix.noeud.options, actorIn(s, pc!.casterId), actorIn(s, pc!.targetId), cat, faitsDuLieu(() => s)) : [];
}

/** Les caps d'une poussée au choix : à l'opposé du lanceur, puis les huit caps de la grille. VDM 39 l.186 */
const CAPS_DE_POUSSEE = ['loin', ...DIR8_ORDER] as const;
export type CapDePoussee = (typeof CAPS_DE_POUSSEE)[number];
export const estCapDePoussee = (id: string): id is CapDePoussee => (CAPS_DE_POUSSEE as readonly string[]).includes(id);

/** Les caps offerts aux poussées au choix du Sort en attente, vides quand il n'en porte aucune. */
export function capsDePousseeEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const sort = sortARegler(incantationCourante(s), catalogueDu(s));
  const auChoix = !!sort && spellEffectOps(sort.effects).some((o) => o.op === 'push' && o.direction === 'auChoix');
  return auChoix ? CAPS_DE_POUSSEE.map((id) => ({ id, label: t(`incantation.direction.${id}`) })) : [];
}

/** Les Domaines offerts au sort en attente : ceux où son lanceur peut le lancer (`domainesDuLancement`), ou, à l'étape
 *  courante d'une Focalisation, ceux où il peut le focaliser et les Vents qu'un effet lui ouvre (`canauxDeFocalisation`).
 *  HEPG 35 l.29 ; HEPG 37 l.11 ; EDOC 104 l.25 */
export function domainesEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>): { id: string; label: string }[] {
  const cat = catalogueDu(s);
  const pc = incantationCourante(s);
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  const lanceur = actorIn(s, pc?.casterId ?? etape?.actorId ?? '');
  const sort = entreeDe('spells', pc?.spellId ?? (etape?.kind === 'focalisation' ? garanti(etape.meta?.sort, etape.id, 'Sort de l’étape') : undefined), cat);
  if (!lanceur || !sort) return [];
  const offerts = pc ? domainesDuLancement(lanceur, sort, cat) : canauxDeFocalisation(lanceur, sort, cat);
  return offerts.map((id) => ({ id, label: garanti(entreeDe('domains', id, cat), id, 'Domaine du lancement').label }));
}

/** L'objet chargé par lequel le lanceur d'un Sort échoué peut perdre des Blessures contre des DR, et combien au plus ;
 *  `undefined` quand il n'y peut rien : Sort lancé ou dissipé, ou Test raté qu'aucun DR ne réussit (`TestPolicy.verdict`).
 *  ADE II 21 l.450 ; LDB 46 l.159 */
export function blessuresContreDREnAttente(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const cat = catalogueDu(s);
  const pc = incantationCourante(s);
  const sort = sortARegler(pc, cat);
  const lanceur = pc && actorIn(s, pc.casterId);
  if (!pc?.result || pc.result.dispelled || !sort || !lanceur || castInfoIsPrayer(sort)) return undefined;
  const charge = objetChargeDe(lanceur, 'blessuresContreDR', objetDuNarratif(s.campaignNarratif, cat), s.gameTime, cat);
  if (!charge) return undefined;
  const issue = issueDuJetDIncantation(sort, pc.result, undefined, cat).genre;
  if (!(issue === 'sousLeNi' || (issue === 'echec' && getTestPolicy(cat).verdict === 'dr'))) return undefined;
  const max = Math.min(charge.op.plafond, lanceur.wounds.current);
  return max > 0 ? { ...charge, max } : undefined;
}

/** Les groupes d'options de Surincantation offerts au sort en attente (`optionsDuLancement`), aucun à celui qui
 *  s'inscrit. LDB 47 l.17 ; VDM 74 l.27 */
export function optionsDeSurincantationEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>): GroupeDuLancement[] {
  const cat = catalogueDu(s);
  const pc = incantationCourante(s);
  const sort = sortARegler(pc, cat);
  const lanceur = pc && actorIn(s, pc.casterId);
  return pc && sort && sort.inscription === undefined && lanceur && !surincantationFermee(pc, cat) ? optionsDuLancement(lanceur, sort, cat, pc.formeChoisie, actorIn(s, pc.targetId)) : [];
}

/** Les formes que le sort en attente laisse au choix de son lanceur (`formesAuChoix`). LDB 47 l.319 ; LDB 48 l.23 */
export function formesEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>): FormeAuChoix[] {
  const cat = catalogueDu(s);
  const pc = incantationCourante(s);
  const sort = pc && entreeDe('spells', pc.spellId, cat);
  const lanceur = pc && actorIn(s, pc.casterId);
  return sort && lanceur ? formesAuChoix(sort, lanceur, cat) : [];
}

/** Les réglages de l'incantation qu'une offre ferme. */
export type ReglageOffertDeLIncantation = Extract<
  ReglageDu<'cascade'>, 'effetCritique' | 'domaine' | 'formeConjuree' | 'choixDeCibles' | 'effetAuChoix' | 'directionDePoussee' | 'discret' | 'jetsDeTable' | 'blessuresContreDR'
>;

/** Ce qui ferme le réglage `reglage` de l'incantation en attente là où il ne change rien au Sort ou que le moteur règle
 *  seul (`nonOffert`), au siège qui ne pilote pas le lanceur (`rangeeTemoin`), et l'effet du Critique sur le jet figé
 *  (`jetFige`) ; `null` : il s'offre. Sans incantation, aucun ne s'offre. */
export function offreDeLIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, reglage: ReglageOffertDeLIncantation): FermetureDuJet | null {
  const cat = catalogueDu(s);
  const pc = incantationCourante(s);
  const sort = sortARegler(pc, cat);
  const lanceur = pc && actorIn(s, pc.casterId);
  if (!pc || !sort || !lanceur) return 'nonOffert';
  const jet = pc.result;
  // Le moteur règle seul le lanceur qu'il conduit (`aiDriven`) ; le réglage offert se refuse au siège qui ne pilote pas
  // le lanceur (`influencesLocally`) : la possession tranche, jamais le genre du lanceur.
  const ici = (offert: boolean): FermetureDuJet | null => (!offert || aiDriven(s, lanceur) ? 'nonOffert' : influencesLocally(s, lanceur.id) ? null : 'rangeeTemoin');
  const ops = spellEffectOps(effectiveSpellOf(pc, lanceur, cat)?.effects);
  const offert = {
    // LDB 46 l.26-32
    effetCritique: () => !!jet && incantationCritique(jet, sort, cat),
    // HEPG 35 l.29 ; HEPG 37 l.11
    domaine: () => domainesEnAttente(s).length > 1,
    // LDB 47
    formeConjuree: () => formesEnAttente(s).length > 0,
    choixDeCibles: () => choixDeCiblesEnAttente(s).length > 0,
    // VDM 57 l.74
    effetAuChoix: () => optionsDuSortEnAttente(s).length > 1,
    // VDM 39 l.186
    directionDePoussee: () => capsDePousseeEnAttente(s).length > 0,
    // LDB 40 l.42
    discret: () => castInfoIsPrayer(sort) && !!regle('priere-conviction', cat),
    // ADE II 21 l.450
    blessuresContreDR: () => blessuresContreDREnAttente(s) !== undefined,
    // EDOC 103 l.15
    jetsDeTable: () => !!jet?.cast && jetsSurLeTableauPermis(overcastSourceOf(sort), pc.overcast?.duration ?? 0, cat) > 0 && spellHasOvercastTableRoll(ops),
  } satisfies Record<ReglageOffertDeLIncantation, () => boolean>;
  const fermeture = ici(offert[reglage]());
  // `RollFlowSpec.jetFige` ; la clôture `choixCritiqueDu` précède la cession au Contre-sort (`contreSortAttendu`)
  return reglage === 'effetCritique' && fermeture !== 'nonOffert' && pc.counterspellRouted ? 'jetFige' : fermeture;
}
