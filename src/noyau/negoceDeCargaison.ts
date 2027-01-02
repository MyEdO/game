/**
 * Le Marchandage d'une cargaison, au port et à la halle : l'opposition du marchand figée à l'ouverture de l'achat ou
 * de la vente, l'étape de Marchandage, l'issue de l'étape jetée, le prix qu'elle fait, et les étapes de choix qui
 * marchandent, achètent, concluent ou refusent la vente, ou proposent la moitié du lot. MSRC 40 l.122, l.140, l.152 ;
 * MDG 81 l.29, l.55, l.78 ; LDB 59 l.43.
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import { MARCHANDAGE, variationDuNegoce, type SensDuPrix, type TermesDuNegoce } from '../engine/bargain';
import { hasBargainBonus } from '../engine/combatFeatures/dispatch';
import type { StakeRef } from '../data';
import { entreeDeFait, faitDePrix, type Applique } from '../engine/faits';
import { entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { formatMoney, type Money, canAfford } from '../engine/money';
import { avecSource, cibleDuTest, estJete, jeterLeDe, relireContre, type Cible, type TestResult } from '../engine/tests';
import { type VainqueurOppose } from '../engine/testOppose';
import { getTestPolicy } from '../engine/testPolicy';
import { DE_CENT } from '../engine/dice';
import { DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR, type Combatant, type Difficulty, type ModificateursDuTest } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { compteurDeSequence, idDeLEtapeEnValidation } from './sequenceOuverte';
import { oppositionDeLEtape } from './jetDeLEtape';
import { programmer } from './plateforme';
import type { Jeu } from './etat';
import { meneurDuMonde, porteurParId } from './monde/combatants';
import type { TirerAuLot } from './etalLotFlow';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { OpposantDeMarchandage } from './pendings/test';
import type { OpposedFreeze } from './pendings/gels';
import { recapDe } from './recapLine';
import type { GenreDEtape } from './tablesPosees';
import { choiceStep, monoStep, openSequence } from './rollSeam';
import { composeRollLabel } from './libellesDeJet';
import { testeurPrevu } from './jetDeGroupe';
import { tenuParUnHumain } from './sieges';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get, Set } from './flowTypes';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { findCargoById } from '../engine/cargo';
import { rollMerchantSkill } from '../engine/seaVoyage';
import { facteurDuPrixDesAliments, motifDuRefusDuPrixDesAliments } from './opsDIntermede';
import { placeById, regionDe } from './worldMap';
import { bourseDeLaCotisation } from './bourseFlow';

/** Qui marchanderait le mieux parmi `membres`, et sa valeur. */
export const marchandeurPrevu = (membres: readonly Combatant[], cat: Catalogue) => testeurPrevu({ membres, sansSoutien: true }, MARCHANDAGE, cat);

/** Celui des `membres` qui porte le choix de marchander ou non ; `undefined` : personne ne le peut. */
export const marchandeurDuGroupe = (membres: readonly Combatant[], cat: Catalogue): Combatant | undefined => {
  const prevu = marchandeurPrevu(membres, cat);
  return membres.find((h) => h.id === prevu?.id);
};

/** L'Encombrement entier qu'un achat propose : le plus grand de `min` à `max` que la bourse du groupe paie au prix `prixAu`, qui peut
 *  coûter plus en partie qu'entier ; `max`, que son devis refuse, si elle n'en paie aucun. PUR. MSRC 40 l.128 */
export function encPayable(s: Jeu, min: number, max: number, prixAu: (enc: number) => Money): number {
  const bourse = bourseDeLaCotisation(s);
  for (let enc = Math.floor(max); enc >= min; enc--) if (canAfford(bourse, prixAu(enc))) return enc;
  return Math.floor(max);
}

/** LDB 22 l.64 ; CRB 046 l.89 ; MSRC 40 l.122, l.142-154 ; MDG 81 l.29, l.76-92 */
export function prixDeCargaisonLocale(s: Jeu, placeId: IdDeLieu | undefined, cargoId: string, cat: Catalogue = catalogueDuProcessus()) {
  if (!findCargoById(cargoId, cat)?.aliment) return { facteur: 1, refus: null };
  const position = { region: regionDe(s.worldMap, placeId === undefined ? undefined : { lieu: placeId }), lieu: placeId };
  return { facteur: facteurDuPrixDesAliments(s, position), refus: motifDuRefusDuPrixDesAliments(s, position) };
}

/** La cargaison `cargoId` vendue au lieu `placeId` : le facteur de ce que le vendeur en reçoit, la taxe de la ville déduite
 *  (`MapPlace.port`), cette taxe en pourcents, nulle sans elle, et le refus. PUR. MDG 10 l.21 */
export function prixDeVenteLocal(s: Jeu, placeId: IdDeLieu | undefined, cargoId: string, cat: Catalogue) {
  const { facteur, refus } = prixDeCargaisonLocale(s, placeId, cargoId, cat);
  const taxePct = (s.worldMap && placeId !== undefined && placeById(s.worldMap, placeId)?.port?.taxeDesVentesPct) || 0;
  return { facteur: facteur * (1 - taxePct / 100), taxePct, refus };
}

/** La source au journal d'une vente `geste` de cargaison, avec la taxe `taxePct` déduite. MDG 10 l.21 */
export const sourceDeVente = (geste: PlayerText, taxePct: number): { libelle: PlayerText } =>
  ({ libelle: taxePct ? t('cargo.venteTaxee', { geste, pct: taxePct }) : geste });

/** Les termes du bradage d'un lot : son pourcentage du prix de base (`null` : le lieu n'en brade pas), le facteur du prix
 *  local, la taxe qu'il déduit, et son refus. MSRC 40 l.154 ; MDG 81 l.92 */
export interface TermesDeBradage { pct: number | null; facteur: number; taxePct: number; refus: RaisonDuRefus | null }

/** L'étape de Marchandage du genre `kind` : le marchandeur que les `marchandeurs` désignent, soutenu par les
 *  `soutiens`, eux-mêmes par défaut, face à l'`adversaire` à fiche, s'il en est un, contre l'opposition figée de `meta.opposed` ; `actionLabel` nomme l'achat ou la vente. Ses issues après le dé :
 *  « Conclure », son défaut, ou « Refuser le marché » (`step.chosen`) ; avant le dé, elle s'annule (`annulable`).
 *  MSRC 40 l.122, l.152 ; MDG 81 l.29, l.78 ; LDB 12 l.187-200 ; CRB 028 l.182 */
export function etapeDeMarchandage(
  s: Jeu, marchandeurs: readonly Combatant[], kind: GenreDEtape, actionLabel: PlayerText, stake: StakeRef, meta: CascadeStepMeta,
  annulable: NonNullable<CascadeStep['annulable']>, cat: Catalogue = catalogueDuProcessus(), soutiens: readonly Combatant[] = marchandeurs, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT, adversaire?: Combatant,
): BuiltCascadeStep {
  return garanti(monoStep({
    id: `${kind}-${compteurDeSequence(s, 'test')}`,
    kind,
    label: composeRollLabel(undefined, actionLabel, MARCHANDAGE, cat),
    groupe: { membres: marchandeurs, soutiens: () => soutiens },
    test: MARCHANDAGE,
    difficulty,
    stake,
    meta,
    ligne: { adversaire },
    issues: [{ key: 'conclure', label: t('cargo.conclureLeMarche') }, { key: 'refuser', label: t('cargo.refuserLeMarche') }],
    annulable,
  }, cat), kind, 'étape de Marchandage');
}

/** La cible du Marchandage de l'opposant de valeur nue `valeur`, sous ce que ses Psychologies y pèsent (`envers`). LDB 21 l.19 */
function cibleDeLOpposant(valeur: number, envers: ModificateursDuTest | undefined, cat: Catalogue): Cible {
  const { mods = [], modsDR = [], sources = [] } = envers ?? {};
  return sources.reduce(avecSource, cibleDuTest(valeur, 'intermediaire', mods.reduce((n, m) => n + m.value, 0), getTestPolicy(cat), sommeDesModificateursDR(modsDR)));
}

/** Le jet de Marchandage de l'`opposant`, sans fiche, à sa valeur nue, son d100 au lot (`tirer`), `envers` : ce que ses
 *  Psychologies pèsent envers le marchandeur (`modificateursSociauxPsy`). LDB 59 l.43 ; LDB 12 l.160 ; LDB 21 l.19 */
export function jetDeLOpposant(opposant: OpposantDeMarchandage, tirer: TirerAuLot, cat: Catalogue, envers?: ModificateursDuTest): TestResult {
  const de = tirer({ id: 'opposition', label: t('cargo.de.opposition', { qui: opposant.label }), spec: DE_CENT, auMJ: true });
  return { ...jeterLeDe({ porteur: null, teste: MARCHANDAGE }, de, cibleDeLOpposant(opposant.valeur, envers, cat), undefined, getTestPolicy(cat), cat), base: opposant.valeur };
}

/** Le jet `aT` de l'opposant de valeur nue `valeur` (`jetDeLOpposant`), son dé gardé, envers un autre négociateur. LDB 21 l.19 */
export const oppositionEnvers = (aT: TestResult, valeur: number, envers: ModificateursDuTest, cat: Catalogue): TestResult =>
  relireContre(aT, cibleDeLOpposant(valeur, envers, cat), valeur, cat);

/** Le marchand d'un port ou d'un lieu, nommé `label` : ses dés de Marchandage au lot, son jet, et s'il est Négociateur.
 *  MDG 81 l.29, l.31 */
export function opposantMaritime(cosmopolite: boolean, label: PlayerText, tirer: TirerAuLot, cat: Catalogue): { label: PlayerText; jet: TestResult; negociateur: boolean } {
  const { value, negotiator } = rollMerchantSkill(cosmopolite, (spec, n) => tirer({ id: `competence-${n}`, label: t('cargo.de.competenceAuRang', { n }), spec, auMJ: true }), cat);
  return { label, jet: jetDeLOpposant({ label, valeur: value }, tirer, cat), negociateur: negotiator };
}

/** L'opposition de l'opposant `nom` d'un Marchandage (le marchand, l'acheteur, le vendeur d'un billet), figée à
 *  l'ouverture de l'étape : son jet `aT`, et `drDuGroupe` ajouté au DR du groupe. MSRC 40 l.122, l.152 ;
 *  MDG 81 l.78-90 ; LDB 59 l.43 */
export function oppositionDuMarchand(aT: TestResult, nom: PlayerText, drDuGroupe = 0): OpposedFreeze {
  return {
    aT,
    attackerName: nom,
    test: MARCHANDAGE,
    difficulty: 'intermediaire',
    defenderMustWin: true,
    masque: 'value',
    ...(drDuGroupe ? { bonusSL: drDuGroupe } : {}),
  };
}

/** L'issue d'un Marchandage de cargaison : la variation signée du prix, le marchandeur du groupe (`null` sans
 *  marchandeur, ou pour un prix consigné), et `sansMarchandeur` quand personne dans le groupe ne peut tenter le Test ;
 *  le prix marchandé se dit par son fait (`entreesDuNegoce`). */
export interface IssueDuNegoce {
  pct: number;
  negociateur: Combatant | null;
  sansMarchandeur?: true;
}

/** Le vainqueur d'un Marchandage vu du groupe, qui défend contre le jet figé de l'opposant. LDB 12 l.160 */
export const VAINQUEUR_DU_GROUPE: Readonly<Record<VainqueurOppose, VainqueurOppose>> = { attaquant: 'defenseur', defenseur: 'attaquant', egalite: 'egalite' };

/** L'issue du Marchandage de l'étape jetée `step`, le groupe défendant contre le jet figé de son `meta.opposed` ;
 *  `marchandNegociateur` : le marchand porte le Talent Négociateur ; `termes` : ceux du négoce (`variationDuNegoce`). LDB 12 l.160 ; MSRC 40 l.122, l.152 */
export function issueDuNegoce(
  s: Jeu, step: CascadeStep, sens: SensDuPrix, marchandNegociateur: boolean, cat: Catalogue = catalogueDuProcessus(),
  termes?: TermesDuNegoce,
): IssueDuNegoce {
  const jet = garanti(estJete(step.result) ? step.result : undefined, step.id, 'jet du Marchandage');
  const opp = garanti(oppositionDeLEtape(step, jet, cat), step.id, 'opposition figée du Marchandage');
  const acteur = garanti(step.actorId ? porteurParId(s, step.actorId) : undefined, step.actorId, 'marchandeur du groupe');
  const pct = variationDuNegoce({ winner: VAINQUEUR_DU_GROUPE[opp.winner], netSL: opp.netSL }, sens, {
    joueur: hasBargainBonus(acteur, cat), marchand: marchandNegociateur,
  }, cat, termes);
  return { pct, negociateur: acteur };
}

/** L'issue qu'une vente rejoue à sa conclusion : la variation du prix, et l'absence de marchandeur dans le groupe. */
export type IssueConclue = Pick<IssueDuNegoce, 'pct' | 'sansMarchandeur'>;

/** Le refus d'un prix tel quel faute de marchandeur dans le groupe ; aucune entrée sinon. */
export const entreesDuPrixTelQuel = (issue: IssueConclue): EntreeDuJournal[] =>
  (issue.sansMarchandeur ? [entreeDeRefus(refusPersonneNePeutTenter(MARCHANDAGE))] : []);

/** L'issue sans marchandeur dans le groupe : le prix tel quel. */
export const sansMarchandeur = (): IssueDuNegoce => ({ pct: 0, negociateur: null, sansMarchandeur: true });

/** Le porteur de l'étape de choix de négoce `step`, qui y tranche. */
export const porteurDuChoix = (s: Jeu, step: CascadeStep): Combatant =>
  garanti(step.actorId ? porteurParId(s, step.actorId) : undefined, step.actorId, 'porteur du choix de négoce');

/** L'issue sans Marchandage du marchandeur `negociateur`, qui ne marchande pas : le prix tel quel. */
export const sansMarchander = (negociateur: Combatant): IssueDuNegoce => ({ pct: 0, negociateur });

/** Le résolveur de prix d'un négoce : le prix du lot à la variation `pct` du Marchandage. */
export type PrixAu = (pct: number) => Money;

/** Le prix qu'un négoce conclu a fait dans le sens `sens`, du prix sans Marchandage au prix conclu, tous deux lus du
 *  résolveur `prixAu` que la décision applique : aucun sans marchandeur, ni pour une variation nulle. */
export const entreesDuNegoce = (issue: IssueDuNegoce, sens: SensDuPrix, prixAu: PrixAu): EntreeDuJournal[] =>
  (issue.negociateur && issue.pct ? [entreeDeFait(issue.negociateur, faitDePrix(issue.negociateur, issue.pct, sens, { de: prixAu(0), vers: prixAu(issue.pct) }))] : []);

/** Le prix que l'étape de Marchandage de vente jetée fait au lot, que `prixAu` résout, avant la ligne de la vente
 *  qu'elle conclut. */
export const appliqueDuMarchandageDeVente = (issue: IssueDuNegoce, prixAu: PrixAu): Applique =>
  entreesDuNegoce(issue, 'vente', prixAu);

/** Le dénouement d'un négoce, que son étape montre (annonce de l'achat, `outcome` de la conclusion de vente) et que son
 *  application écrit : son `applique`, et hors refus ce que l'application écrit. */
export type DecisionDuNegoce<T> = { applique: Applique } & ({ refus: true } | ({ refus: false } & T));

/** Le dénouement refusé, dit par `lignes` : rien n'est prévu ni appliqué. */
export const refusDuNegoce = (lignes: EntreeDuJournal[]): { refus: true; applique: Applique } => ({ refus: true, applique: lignes });

/** L'option « Marchander » d'une étape de choix de négoce. */
const optionMarchander = () => ({ key: 'marchander', label: t('cargo.marchander') });

/** L'étape de conclusion d'une vente de cargaison, du genre `kind` : « Conclure » au prix de `decision`, lot présent,
 *  ou « Refuser le marché » ; avec l'`opposition` figée du Marchandage pas encore joué, « Marchander » aussi, son
 *  défaut, et, `charme`, « Charmer, puis marchander » (Salzenmund 71 l.59). Son `meta` porte la `transaction`, l'issue figée (`issueFigee`), que la conclusion rejoue sans rouvrir
 *  l'opposition, et l'`opposition`. Son porteur : le marchandeur, à défaut le meneur. MSRC 40 l.152 ; MDG 81 l.78 */
export function etapeDeConclusion(
  s: Jeu, kind: GenreDEtape, transaction: CascadeStepMeta, issue: IssueDuNegoce, decision: DecisionDuNegoce<{ prix: Money }>,
  opposition?: CascadeStepMeta, charme = false, cat: Catalogue = catalogueDuProcessus()
): BuiltCascadeStep {
  const porteur = issue.negociateur ?? garanti(meneurDuMonde(s, cat), kind, 'meneur qui conclut la vente');
  const vente = garanti(decision.refus && !decision.applique.length ? undefined : decision, kind, 'lot de la vente à conclure');
  const renoncer = { key: 'renoncer', label: t('cargo.refuserLeMarche') };
  if (vente.refus) return garanti(choiceStep({
    id: kind, kind, label: t('cargo.conclusionDeVente'), actorId: porteur.id,
    outcome: recapDe(vente.applique), options: [renoncer], defaultChoice: renoncer.key, meta: transaction,
  }), kind, 'vente refusée');
  const conclure = { key: 'conclure', label: t('cargo.conclure', { prix: formatMoney(vente.prix) }) };
  const meta = { ...transaction, pct: issue.pct, ...(issue.sansMarchandeur ? { sansMarchandeur: true } : {}) };
  const marchander = optionMarchander();
  return garanti(choiceStep({
    kind,
    label: t('cargo.conclusionDeVente'),
    actorId: porteur.id,
    outcome: recapDe(vente.applique),
    ...(opposition
      ? { id: `${kind}:${marchander.key}`, options: [conclure, marchander, ...(charme ? [{ key: 'charmer', label: t('cargo.charmer') }] : []), renoncer], defaultChoice: marchander.key, meta: { ...meta, ...opposition } }
      : { id: kind, options: [conclure, renoncer], defaultChoice: conclure.key, meta }),
  }), kind, 'étape de conclusion');
}

/** L'étape de choix d'un ACHAT de cargaison, du genre `kind`, au marchandeur `porteur` : « Marchander », son défaut, ou
 *  « Acheter » au `prix` plein de la `decision`, qu'elle montre ; `dejaMarchande`, « Acheter » à ce prix, son défaut, ou
 *  « Refuser le marché ». Son `meta` porte la `transaction` et l'opposition figée du Marchandage. MSRC 40 l.122 ;
 *  MDG 81 l.29 ; CRB 028 l.182 */
export function etapeDAchat(kind: GenreDEtape, porteur: Combatant, transaction: CascadeStepMeta, decision: { prix: Money; applique: Applique }, dejaMarchande = false): BuiltCascadeStep {
  const acheter = { key: 'acheter', label: t('cargo.acheterA', { prix: formatMoney(decision.prix) }) };
  const options = dejaMarchande ? [acheter, { key: 'renoncer', label: t('cargo.refuserLeMarche') }] : [optionMarchander(), acheter];
  return garanti(choiceStep({
    id: kind,
    kind,
    label: t('cargo.achatDeCargaison'),
    actorId: porteur.id,
    options,
    defaultChoice: options[0].key,
    outcome: recapDe(decision.applique),
    meta: transaction,
  }), kind, 'étape d’achat');
}

/** L'étape de choix du genre `kind` qui suit un acheteur introuvable pour le lot `lotId` : « Proposer la moitié »,
 *  `enc` Enc, son défaut, ou « Renoncer ». Son porteur : le meneur. MSRC 40 l.140 ; MDG 81 l.55 */
export function etapeDeLaMoitie(s: Jeu, kind: GenreDEtape, lotId: string, enc: number, cat: Catalogue = catalogueDuProcessus()): BuiltCascadeStep {
  const meneur = garanti(meneurDuMonde(s, cat), kind, 'meneur qui propose la moitié du lot');
  return garanti(choiceStep({
    id: kind,
    kind,
    label: t('cargo.moitieDuLot'),
    actorId: meneur.id,
    options: [{ key: 'moitie', label: t('cargo.proposerLaMoitie', { enc }) }, { key: 'renoncer', label: t('opt.renoncer') }],
    defaultChoice: 'moitie',
    meta: { lotId, sellEnc: enc },
  }), kind, 'choix de la moitié du lot');
}

/** Ouvre seule, sous le titre `titre`, l'étape de choix de négoce `etape` (`etapeDAchat`, `etapeDeConclusion`,
 *  `etapeDeLaMoitie`) : sa fenêtre ne dépend pas de la cadence (`openSequence`), et suit l'étape en cours de validation
 *  (`idDeLEtapeEnValidation`) au lieu d'entrer dans sa séquence, quand un siège tient son porteur (`tenuParUnHumain`).
 *  MyEdO/game#7103 */
export function ouvrirLeChoixDeNegoce(get: Get, set: Set, etape: BuiltCascadeStep, titre: PlayerText): void {
  const ouvrir = () => { openSequence(get, set, { title: titre, purpose: 'test', steps: [etape] }); };
  if (idDeLEtapeEnValidation() === null || !tenuParUnHumain(get(), etape.actorId)) ouvrir();
  else programmer(ouvrir, 0);
}

/** L'issue figée sur l'étape de conclusion `step` par `etapeDeConclusion`. */
export const issueFigee = (step: CascadeStep): IssueConclue => ({ pct: step.meta?.pct ?? 0, ...(step.meta?.sansMarchandeur === true ? { sansMarchandeur: true } : {}) });

/** L'application de l'étape de choix de négoce validée `step` : « Marchander » insère l'étape de `marchandage` sur son
 *  `meta`, « Charmer » celle du Test de Charme qui le précède ; l'option `cle` (« Conclure », « Acheter ») applique `appliquer` ; toute autre
 *  option, rien. MSRC 40 l.122, l.152 ; MDG 81 l.29, l.78 */
export function appliqueDuChoixDeNegoce(
  step: CascadeStep, cle: 'conclure' | 'acheter', appliquer: () => Applique, marchandage: (meta: CascadeStepMeta) => BuiltCascadeStep,
  charme?: (meta: CascadeStepMeta) => BuiltCascadeStep,
): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const rien: Applique = [];
  if (step.chosen === 'charmer' && charme) return { applique: rien, insert: [charme(step.meta ?? {})] };
  if (step.chosen !== 'marchander') return { applique: step.chosen === cle ? appliquer() : rien };
  return { applique: rien, insert: [marchandage(step.meta ?? {})] };
}
