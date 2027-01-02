/**
 * Objets consommables — drogues (LDB 71), herbes et potions (LDB 72), outils (LDB 67). L'effet est un
 * **Flow** (`TrappingData.consumable`, résolu par `consommableDe`) : MÊME structure
 * authorée que les sorts/triggers — feuilles `effet` d'EffectOp, branches `si`, et nœuds `test` pour les
 * Tests au boire (LDB 71 ; LDB 72 ; CRB 031 l.87-98), résolus CADENCE-AWARE par le runner state (`noyau/consumableFlow.runConsumable`) — jamais un jet
 * silencieux de héros. Ce module ne porte que le PUR : prédicat, durée, bake.
 */
import { groupMatch, groupesDe } from './groups';
import type { IssueDeTest } from './issueDeTest';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { Combatant, ItemInstance, type EffectSource } from './types';
import { avecLArgument, reecrireFlow, reecrireLesOps } from './marcheDuFlux';
import {
  EMPTY_FLOW,
  parOption,
  type Condition,
  type Flow,
  type EffectOp,
  walkFlow,
} from './flowCore';
import type { Formula } from './ops/formules';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { ficheDObjetPorte, trappingDuCatalogue } from './items/naissance';
import { isRation, unitesDeLObjet } from './items/inventaire';
import { isWearable } from './items/port';
import { dosageDe } from './size';
import { refusHorsDuMonde } from './items/mecanisme';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { garanti } from '../lib/garanti';
import { nomDe } from './nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { pieceDUneDesCreatures } from './harvest';
import type { TrappingData } from '../data/schemas/trappings.types';
import { argumentDeLObjet } from './argumentDeLObjet';
import { refKey } from './careerSlots';
import { testDeSoinDe } from './healing';
import { preparationSchema, type PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { estCharge, rechargeA, type PouvoirRechargeable } from './recharge';
import {
  objetAgissant,
  passifsDeFicheDesObjets,
} from './passifsDObjet';
import { qualitesQuiServent, type PorteurDObjets } from './pieceDArmure';
import { magieDeFicheEndormie, raisonDuSommeil, resolveQualities, type QualityCarrier, type ResolvedQuality } from './qualities/dispatch';
import { evalCondition } from './conditionsDuFlux';

/** Durée d'HORLOGE des effets durables d'un consommable (LDB 71/72 « Durée : … ») — UNE durée par objet
 *  (une drogue a UNE durée, pas une par op). Liée à la prise (`dureeDeLUsage`), avec dés
 *  (« 2d10 minutes », « 1d10+5 heures ») ou facteur (« 1d10 × 10 minutes » via Formula `times`). */
export interface ConsumableDuration {
  minutes?: Formula;
  heures?: Formula;
  jours?: Formula;
}

/** Un usage de consommable d'un objet : sa préparation, son Flow, sa durée, sa Dose et les doses de l'unité qu'il prend ; sans
 *  `preparation`, l'usage par défaut. MSRC 09 l.7-23 ; ZI 47 l.147 */
export interface UsageDeConsommable {
  preparation?: PreparationId;
  consumable: Flow;
  consumableDuration?: ConsumableDuration;
  dose?: RegimeDeDose;
  dosesParUsage?: number;
}

type FicheDeConsommable = Pick<TrappingData, 'gibier' | 'consumable' | 'consumableDuration' | 'dose' | 'dosesParUsage' | 'preparation' | 'preparations'>;

/** La ration d'un jour que rend chaque jour de nourriture d'un gibier dépecé. DSLF 124 l.7-22 */
export const VIANDE_DE_GIBIER = 'viande-de-gibier';

/** Le dépeçage d'un gibier : sa viande, une ration par jour de nourriture, et sa dépouille. DSLF 124 l.7-24 */
const depecageDe = ({ jours, depouille }: NonNullable<TrappingData['gibier']>): Flow => ({
  kind: 'effet',
  effet: { type: 'ops', ops: [
    { op: 'giveTrapping', objet: { id: VIANDE_DE_GIBIER }, count: jours, provenance: 'nature' },
    ...(depouille ? [{ op: 'giveTrapping' as const, objet: depouille }] : []),
  ] },
});

/** Le Flow que porte `consumable` : le sien, ou celui de l'objet du catalogue qu'il désigne. CRB 031 l.72-83 */
const flowPorte = (consumable: NonNullable<TrappingData['consumable']>, resolveTrapping: TrappingResolver): Flow =>
  ('kind' in consumable ? consumable : flowPorte(garanti(resolveTrapping(consumable.id)?.consumable, consumable.id, 'objet aux mêmes effets'), resolveTrapping));

/** Les usages de consommable de la fiche `t` : le dépeçage d'un gibier (`depecageDe`), sinon celui par défaut,
 *  puis ses autres préparations. DSLF 124 l.7-24 ; MSRC 09 l.7-23 */
export function usagesDe(t: FicheDeConsommable | undefined, resolveTrapping: TrappingResolver): UsageDeConsommable[] {
  if (t?.gibier) return [{ consumable: depecageDe(t.gibier) }];
  if (!t?.consumable) return [];
  const { consumableDuration, dose, dosesParUsage } = t;
  const consumable = flowPorte(t.consumable, resolveTrapping);
  return [
    { consumable, ...(consumableDuration ? { consumableDuration } : {}), ...(dose ? { dose } : {}), ...(dosesParUsage ? { dosesParUsage } : {}) },
    ...(t.preparations ?? []).map(({ id, ...usage }) => ({ ...(usage.consumable ? { ...usage, consumable: usage.consumable } : { consumable, consumableDuration, dose }), preparation: id })),
  ];
}

/** L'usage de la fiche `t` sous la préparation `preparation`, celui par défaut sans elle ou sous la sienne ; `undefined` si
 *  la fiche ne l'offre pas. MSRC 09 l.7-23 */
export function usageDe(t: FicheDeConsommable | undefined, resolveTrapping: TrappingResolver, preparation?: UsageVise): UsageDeConsommable | undefined {
  const visee = preparation === t?.preparation ? undefined : preparation;
  return usagesDe(t, resolveTrapping).find((u) => u.preparation === visee);
}

/** Un usage qu'une pièce récoltée donne sans préparation : celui de l'objet `produit` sous sa forme `preparation`, contre
 *  `unites` pièces. ZI 47 l.27-30 */
export interface UsageBrut { produit: TrappingData['id']; preparation: PreparationId; unites: number; usage: UsageDeConsommable }

/** Ce qui désigne un usage d'un objet : la préparation du sien, ou, d'une pièce récoltée, l'id de l'objet dont elle tient
 *  lieu. MSRC 09 l.7-23 ; ZI 47 l.27-30 */
export type UsageVise = PreparationId | TrappingData['id'];

/** La préparation que désigne `vise`, `undefined` d'un objet dont une pièce tient lieu. */
export const preparationVisee = (vise: UsageVise | undefined): PreparationId | undefined => preparationSchema.options.find((p) => p === vise);

type ObjetAUsage = Pick<ItemInstance, 'trappingId' | 'spec' | 'recolte' | 'etat' | 'preparee'> & Partial<Pick<ItemInstance, 'uid'> & QualityCarrier>;

/** Les usages de la pièce récoltée `item`, telle quelle : un par objet fait d'elle (`fabrication.composant`) dont une forme
 *  sans Métier (`regles.json`, `preparations`) se tire d'un composant dans son état, dans l'ordre du catalogue. ZI 47 l.27-30 */
export function usagesBrutsDe(item: ObjetAUsage, cat: Catalogue): UsageBrut[] {
  const etat = item.recolte?.etat;
  if (!etat || etat === 'perdu') return [];
  const regles = entreeDe('regles', 'preparation-alchimique', cat)?.preparations;
  const formes = preparationSchema.options.filter((p) => regles?.[p] && !regles[p].voies && regles[p].jours[etat] !== undefined);
  return collectionDuCatalogue('trappings', cat).flatMap((t) => {
    const composant = t.fabrication?.composant;
    if (!composant || !pieceDUneDesCreatures(item, composant.creatures, cat)) return [];
    return formes.flatMap((preparation) => {
      const usage = usageDe(t, trappingDuCatalogue(cat), preparation);
      return usage ? [{ produit: t.id, preparation, unites: composant.unites, usage }] : [];
    }).slice(0, 1);
  });
}

/** L'usage brut `vise` de la pièce `item` (`usagesBrutsDe`), le premier sans lui ; `undefined` d'un objet qui n'en donne pas. */
export function usageBrutDe(item: ObjetAUsage, cat: Catalogue, vise?: UsageVise): UsageBrut | undefined {
  const bruts = usagesBrutsDe(item, cat);
  return vise === undefined ? bruts[0] : bruts.find((b) => b.produit === vise);
}

/** L'usage que donne une Qualité (`qualiteDUsage`) : ses effets `onObjetUtilise` le jouent (`utiliserLObjetPorte`). */
export const USAGE_D_UNE_QUALITE: Flow = { kind: 'sequence', etapes: [] };

/** Le pouvoir de la Qualité `id` sur l'exemplaire, ses usages multipliés par ses exemplaires. DPG 34 l.219, l.383 ; LSS 09 l.59 */
function pouvoirDeLaQualite(id: string, qualites: readonly ResolvedQuality[]): PouvoirRechargeable | null {
  const exemplaires = qualites.filter((q) => q.id === id);
  const recharge = exemplaires[0]?.data?.recharge;
  return recharge ? { src: { kind: 'qualite', id }, recharge: { ...recharge, usages: (recharge.usages ?? 1) * exemplaires.length } } : null;
}

/** Le pouvoir que donne à l'usage de `item` une de ses Qualités à `recharge`, par ses effets `onObjetUtilise` ; `null` quand sa
 *  fiche porte l'usage. LSS 09 l.59 */
function qualiteDUsage(item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue): PouvoirRechargeable | null {
  if (!item.qualities || ficheDObjetPorte(item, resolveTrapping)?.consumable) return null;
  const qualites = resolveQualities({ ...item, qualities: item.qualities }, cat);
  const qualite = qualites.find(({ data, instance }) => !instance.tue && data?.recharge && data.effects?.some((e) => e.trigger === 'onObjetUtilise'));
  return qualite ? pouvoirDeLaQualite(qualite.id, qualites) : null;
}

/** L'usage `vise` de l'objet `item`, celui par défaut sans lui, et ce qui le désigne : une préparation de sa fiche (`usageDe`),
 *  l'objet dont la pièce récoltée tient lieu (`usageBrutDe`), ou l'usage d'une de ses Qualités (`qualiteDUsage`) ; `undefined` s'il
 *  ne l'offre pas, comme une ration, que son porteur mange de sa réserve (`isRation`). MSRC 09 l.7-23 ; ZI 47 l.27-30 ; LSS 09 l.59 */
export function usageDeLObjet(item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue, vise?: UsageVise): { usage: UsageDeConsommable; vise?: UsageVise } | undefined {
  if (qualiteDUsage(item, resolveTrapping, cat)) return vise === undefined ? { usage: { consumable: USAGE_D_UNE_QUALITE } } : undefined;
  if (usagesBrutsDe(item, cat).length) {
    const brut = usageBrutDe(item, cat, vise);
    return brut && { usage: brut.usage, vise: brut.produit };
  }
  const fiche = ficheDObjetPorte(item, resolveTrapping);
  if (isRation({ capabilities: fiche?.capabilities, etat: item.etat }, cat)) return undefined;
  const usage = usageDe(fiche, resolveTrapping, vise);
  return usage && { usage, ...(usage.preparation ? { vise: usage.preparation } : {}) };
}

/** Les usages de `item` entre lesquels son porteur choisit, celui par défaut en tête ; aucun quand il n'a pas le choix : les
 *  objets dont la pièce récoltée tient lieu (`usagesBrutsDe`), ou les préparations de sa fiche. MSRC 09 l.7-23 ; ZI 47 l.27-30 */
export function usagesAuChoix(item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue): UsageVise[] {
  const bruts = usagesBrutsDe(item, cat);
  if (bruts.length) return bruts.length > 1 ? bruts.map((b) => b.produit) : [];
  return preparationsDe(ficheDObjetPorte(item, resolveTrapping));
}

/** Les préparations de la fiche `t` entre lesquelles un porteur choisit, celle par défaut en tête ; aucune quand il n'a pas
 *  le choix. MSRC 09 l.7-23 */
const preparationsDe = (t: FicheDeConsommable | undefined): PreparationId[] =>
  t?.preparation && t.preparations ? [t.preparation, ...t.preparations.map((p) => p.id)] : [];

/** Période d'une Dose (`TrappingData.dose`). LDB 72 l.22-30 ; #4839 */
export type PeriodeDeDose = 'rencontre' | 'jour' | 'blessureCritique';

/** Le régime de Dose d'un usage : sa période, ou `comptee`, sans limite, au compte tenu du jour (`Combatant.dosesDuJour`).
 *  MSRC 10 l.55, l.77, l.141 */
export type RegimeDeDose = PeriodeDeDose | 'comptee';

type PorteurDeDoses = Pick<Combatant, 'dosesDeRencontre' | 'marquesDeDose' | 'dosesDuJour' | 'critEntriesSuffered'>;

/** Marque de la période en cours d'une Dose datée : le jour de jeu, ou le compte des Blessures Critiques subies. */
function marqueDeDose(periode: Exclude<PeriodeDeDose, 'rencontre'>, c: PorteurDeDoses, jour: number): number {
  return periode === 'jour' ? jour : (c.critEntriesSuffered ?? []).length;
}

/** La clé de Dose de l'objet `item` sous sa préparation `preparation` (`UsageDeConsommable`) : son objet du catalogue et sa
 *  spécialisation (`refKey`), une Dose par remède de symptôme et par préparation. LDB 72 l.22-30 ; CRB 097 l.37 ; MSRC 09 l.7-23 */
export const cleDeDose = (item: Pick<ItemInstance, 'trappingId' | 'spec'> & { trappingId: string }, preparation?: PreparationId): string =>
  `${refKey(item.trappingId, item.spec)}${preparation ? `#${preparation}` : ''}`;

/** `c` a-t-il déjà pris sa dose de clé `cle` (`cleDeDose`) dans la période en cours ? LDB 72 l.22-30 */
export function doseDejaPrise(c: PorteurDeDoses, cle: string, periode: PeriodeDeDose, jour: number): boolean {
  return periode === 'rencontre'
    ? (c.dosesDeRencontre ?? []).includes(cle)
    : c.marquesDeDose?.[cle] === marqueDeDose(periode, c, jour);
}

/** Consigne sur `c` la dose de clé `cle` (`cleDeDose`) prise dans la période en cours. LDB 72 l.22-30 */
export function prendreLaDose(c: PorteurDeDoses, cle: string, periode: PeriodeDeDose, jour: number): void {
  if (periode === 'rencontre') c.dosesDeRencontre = [...(c.dosesDeRencontre ?? []), cle];
  else c.marquesDeDose = { ...c.marquesDeDose, [cle]: marqueDeDose(periode, c, jour) };
}

/** Le Flow d'une boisson `flow` sous ses `qualites` : ce que chacune ajoute au Test réussi ou raté, et leurs particularités
 *  sur son op `intoxicate`. LSS 42 l.52-73 */
function avecLesParticularites(flow: Flow, qualites: ItemInstance['qualities'] | undefined, cat: Catalogue): Flow {
  const boissons = (qualites ?? []).flatMap(({ id }) => {
    const q = entreeDe('qualities', id, cat);
    return q?.boisson ? [{ id: q.id, boisson: q.boisson }] : [];
  });
  if (!boissons.length) return flow;
  const ids = boissons.map(({ id }) => id);
  const branche = (f: Flow, ops: GameOp[]): Flow => (ops.length ? { kind: 'sequence', etapes: [f, { kind: 'effet', effet: { type: 'ops', ops } }] } : f);
  return reecrireFlow(reecrireLesOps(flow, (op) => (op.op === 'intoxicate' ? { ...op, boissons: ids } : op)), (n) => (n.kind === 'test' ? {
    ...n,
    reussite: branche(n.reussite, boissons.flatMap(({ boisson }) => boisson.reussite ?? [])),
    echec: branche(n.echec, boissons.flatMap(({ boisson }) => boisson.echec ?? [])),
  } : n));
}

/** L'op expose-t-elle celui qui mange à une maladie, sur-le-champ ou par un tirage ? */
const exposeAUneMaladie = (o: GameOp): boolean => o.op === 'exposeDisease' || (o.op === 'rollTable' && !!o.entries?.some((e) => e.ops.some(exposeAUneMaladie)));

/** Les conditions qui se lisent sur la seule issue d'un Test. */
const CONDITIONS_DU_TEST: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['testReussi', 'slThreshold', 'maladresse']);
const surUnTest = (c: Condition): boolean => (c.kind === 'any' || c.kind === 'all' ? c.of.every(surUnTest) : CONDITIONS_DU_TEST.has(c.kind));

/** Le Flow d'usage `flow` d'un objet préparé, ses conditions de tête sur un Test (`surUnTest`) tranchées par l'issue `issue` de celui qui l'a
 *  fait. CRB 031 l.72-83 */
function selonSaPreparation(flow: Flow, issue: IssueDeTest | undefined, cat: Catalogue): Flow {
  if (!issue || flow.kind !== 'si' || !surUnTest(flow.condition)) return flow;
  const tranche = evalCondition(flow.condition, { flags: {}, gameTime: 0, issue }, cat) ? flow.alors : flow.sinon;
  return selonSaPreparation(tranche ?? EMPTY_FLOW, issue, cat);
}

/** Le Flow d'un vivre `flow` sous son état `etat` (`etats-d-objet.json`) : ce que l'état ajoute au repas, sans rien qui rende malade quand il
 *  l'assainit, ni qui nourrisse quand il le pourrit. RM 48 l.119, l.179 ; VDM 63 l.214 ; LRCC 23 l.373 */
function selonSonEtat(flow: Flow, etat: ItemInstance['etat'], cat: Catalogue): Flow {
  const { repas, sansMaladie, neNourritPas } = (etat && entreeDe('etatsDObjet', etat.id, cat)) ?? {};
  const servi = sansMaladie || neNourritPas ? reecrireLesOps(flow, (o) => ((sansMaladie && exposeAUneMaladie(o)) || (neNourritPas && o.op === 'nourrir') ? null : o)) : flow;
  return repas ? { kind: 'sequence', etapes: [servi, repas] } : servi;
}

/** Compte sur `c` un usage par défaut de l'objet de fiche `t`, de clé `cle` (`cleDeDose`), quand ses effets deviennent
 *  permanents. TOS 21 l.23 */
export function compterLUsage(c: Pick<Combatant, 'usagesComptes'>, cle: string, t: Pick<TrappingData, 'permanentAuNiemeUsage'> | undefined): void {
  if (t?.permanentAuNiemeUsage) c.usagesComptes = { ...c.usagesComptes, [cle]: (c.usagesComptes?.[cle] ?? 0) + 1 };
}

/** L'usage de clé `cle` que `c` vient de prendre est-il de ceux dont les effets ne passent plus ? TOS 21 l.23 */
export const usagePermanent = (c: Pick<Combatant, 'usagesComptes'>, cle: string, t: Pick<TrappingData, 'permanentAuNiemeUsage'> | undefined): boolean =>
  t?.permanentAuNiemeUsage !== undefined && (c.usagesComptes?.[cle] ?? 0) >= t.permanentAuNiemeUsage;

/** La famille des drogues et des poisons. LDB 71 l.3 */
const DROGUES_ET_POISONS = 'drogues-et-poisons';

/** Les doses de drogue ou de poison qu'il faut à `c` pour en ressentir l'effet : celles de ses Traits, ou une ; une aussi sous un
 *  cœur qui les compte à la Taille (`dosageDe`). ADE II 12 l.106 ; CRB 040 l.11 */
export const dosesPourUnEffet = (c: Pick<Combatant, 'traits'>, cat: Catalogue): number =>
  (dosageDe(cat) ? 1 : Math.max(1, ...(c.traits ?? []).map((t) => entreeDe('traits', t.id, cat)?.capabilities?.facteurDeDose ?? 1)));

/** Les doses de `item` que prend `buveur` dans son usage `vise`. ADE II 12 l.106 ; ZI 47 l.147 */
export const dosesDeLUsage = (item: ObjetAUsage, resolveTrapping: TrappingResolver, buveur: Pick<Combatant, 'traits'>, cat: Catalogue, vise?: UsageVise): number =>
  (usageDeLObjet(item, resolveTrapping, cat, vise)?.usage.dosesParUsage ?? 1)
    * (ficheDObjetPorte(item, resolveTrapping)?.subType?.id === DROGUES_ET_POISONS ? dosesPourUnEffet(buveur, cat) : 1);

/** Prend `n` doses de `item`, : une unité en est-elle épuisée ? Sans `doses`, un usage l'épuise. HEPG 09 l.150 ; ZI 47 l.147 */
export function prendreDesDoses(item: Pick<ItemInstance, 'trappingId' | 'dosesPrises'>, resolveTrapping: TrappingResolver, n = 1): number {
  const doses = ficheDObjetPorte(item, resolveTrapping)?.doses ?? 1;
  const prises = (item.dosesPrises ?? 0) + n;
  if (prises % doses) item.dosesPrises = prises % doses;
  else delete item.dosesPrises;
  return Math.floor(prises / doses);
}

/** Les doses qui restent au lot `item`, son unité entamée comprise. HEPG 09 l.150 */
export const dosesRestantes = (item: Pick<ItemInstance, 'trappingId' | 'dosesPrises' | 'qty'>, resolveTrapping: TrappingResolver): number =>
  unitesDeLObjet(item) * (ficheDObjetPorte(item, resolveTrapping)?.doses ?? 1) - (item.dosesPrises ?? 0);

/** Compte sur `c` une dose de plus de l'objet `id` ce jour. MSRC 10 l.55, l.77, l.141 */
export function compterLaDose(c: PorteurDeDoses, id: string): void {
  c.dosesDuJour = { ...c.dosesDuJour, [id]: (c.dosesDuJour?.[id] ?? 0) + 1 };
}

/** Flow jouable de l'usage `vise` (`usageDeLObjet`), issu de la fiche courante de l'objet et paramétré par sa spécialisation
 *  (`argumentDeLObjet`) : son sujet en argument, la Difficulté que ce sujet lui fixe (`sujetDeLObjet`), et par l'issue de sa
 *  préparation (`selonSaPreparation`). #2967 ; CRB 097 l.37 ;
 *  CRB 039 l.207-215 */
export function flowDUsage(
  item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(), vise?: UsageVise,
): Flow | undefined {
  const usage = usageDeLObjet(item, resolveTrapping, cat, vise)?.usage.consumable;
  const flow = usage && selonSaPreparation(usage, item.preparee?.issue, cat);
  if (!flow || (flow !== USAGE_D_UNE_QUALITE && flow.kind === 'sequence' && flow.etapes.length === 0)) return undefined;
  if (flow === USAGE_D_UNE_QUALITE) return flow;
  return selonSonEtat(avecLesParticularites(
    avecLArgument(flow, argumentDeLObjet(item, usagesBrutsDe(item, cat).length ? undefined : ficheDObjetPorte(item, resolveTrapping), cat)), item.qualities, cat,
  ), item.etat, cat);
}

/** Le Flow de l'usage `vise` que le porteur PREND lui-même (`flowDUsage`) ; `undefined` pour un objet qui s'ouvre sur
 *  un Test de soin (`testDeSoinDe`) : l'acte de soin `remede` seul le joue. LDB 13 l.106 ; CRB 034 l.37-39 */
export function consommableDe(
  item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(), vise?: UsageVise,
): Flow | undefined {
  const flow = flowDUsage(item, resolveTrapping, cat, vise);
  return flow && !testDeSoinDe(flow) ? flow : undefined;
}

/** Les ops qui soignent aussitôt qui les reçoit. */
const OPS_CURATIVES: ReadonlySet<GameOp['op']> = new Set<GameOp['op']>([
  'heal', 'removeCondition', 'aideMedicale', 'preventInfection', 'cureDisease', 'reduceDiseaseDays', 'suppressSymptom', 'attenuateSymptom', 'remedeDeMaladie', 'leverLEffetDurable',
]);

/** Les usages de la fiche `t` qu'un soigneur administre à un patient, dans l'ordre de la fiche : ceux qui portent une op
 *  curative (`OPS_CURATIVES`). MSRC 07 l.11 */
export const usagesCuratifs = (t: FicheDeConsommable | undefined, resolveTrapping: TrappingResolver): UsageDeConsommable[] =>
  usagesDe(t, resolveTrapping).filter((u) => consumableOps(u.consumable).some((o) => OPS_CURATIVES.has(o.op)));

/** La menace (`FlowTest.menace`) d'un Test de poison. CRB 040 l.11 ; LDB 10 l.1016 */
const MENACE_POISON = 'poison';

/** Le Flow d'usage `usage` est-il celui d'un poison : fait-il résister au poison, sur-le-champ, en différé ou au
 *  déclenchement d'un effet, qui le boit ou qui touche l'arme qu'il enduit ? ZI 47 l.113 ; CRB 040 l.11 */
export function usageDePoison(usage: Flow): boolean {
  const opResiste = (o: GameOp): boolean =>
    o.op === 'augmentWeapon' ? (o.onHitEffects ?? []).some((e) => usageDePoison(e.flow))
      : o.op === 'effetsDeclenches' ? o.effects.some((e) => usageDePoison(e.flow))
        : o.op === 'atExpiry' ? usageDePoison(o.flow)
          : o.op === 'delayed' && o.ops.some(opResiste);
  return !walkFlow(usage, (n) => {
    if (n.kind === 'test') return n.test.menace === MENACE_POISON ? 'stop' : undefined;
    return n.kind === 'effet' && n.effet.ops.some(opResiste) ? 'stop' : undefined;
  });
}

/** L'objet `t` est-il un poison, sous l'une de ses préparations (`usageDePoison`) ? ZI 47 l.113 */
export const estUnPoison = (t: FicheDeConsommable | undefined, resolveTrapping: TrappingResolver): boolean => usagesDe(t, resolveTrapping).some((u) => usageDePoison(u.consumable));

/** L'objet `item` attend-il encore la dose qui en fait l'antidote d'un poison ? ZI 47 l.113-115 */
export function attendUnPoison(item: Pick<ItemInstance, 'trappingId' | 'spec'>, resolveTrapping: TrappingResolver): boolean {
  return item.spec === undefined && ficheDObjetPorte(item, resolveTrapping)?.specsSource === 'poisons';
}

/** L'usage de l'objet le consomme-t-il ? Un objet `reutilisable` ou au pouvoir rechargeable (`pouvoirDeLObjet`) reste à son porteur. LDB 67 l.13 ; MSR 53 l.19 ;
 *  ADE II 21 l.463 */
export function usageConsommeLObjet(item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue): boolean {
  return !ficheDObjetPorte(item, resolveTrapping)?.reutilisable && !pouvoirDeLObjet(item, resolveTrapping, cat);
}

/** Le pouvoir que l'usage de l'objet dépense, celui de sa fiche, compté pour le seul `sort` qu'on y lit quand elle en porte
 *  plusieurs (`lecture.spells`), ou d'une de ses Qualités (`qualiteDUsage`), `null` sans `recharge`. ADE II 21 l.463-466 ; LSS 09 l.59 ;
 *  LRCC 21 l.334 */
export function pouvoirDeLObjet(item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue, sort?: string): PouvoirRechargeable | null {
  const fiche = ficheDObjetPorte(item, resolveTrapping);
  const parSort = sort !== undefined && !!fiche?.lecture && 'sansTest' in fiche.lecture && !!fiche.lecture.spells;
  return fiche?.recharge ? { src: parSort ? { kind: 'sort', id: sort } : { kind: 'objet', id: fiche.id }, recharge: fiche.recharge } : qualiteDUsage(item, resolveTrapping, cat);
}

/** Refus d'user de `item`, ou du `sort` qu'il y lit, par `c` à l'heure `maintenant` : il est hors du monde (`refusHorsDuMonde`), l'objet qui se porte ne l'est pas (ADE II 21 l.463), celui qui exige la
 *  main principale n'y est pas (ADE II 21 l.440), son pouvoir est réservé à d'autres (DPG 34 l.431), son pouvoir se recharge (`rechargeA`, ADE II 21 l.463-466), ou sa magie
 *  dort (`magieDeFicheEndormie`, ADE II 21 l.159-172). */
export function refusDUsage(c: Combatant, item: ItemInstance, maintenant: number, resoudre: TrappingResolver, cat: Catalogue, sort?: string): RaisonDuRefus | null {
  const hors = refusHorsDuMonde(item, cat);
  if (hors) return hors;
  const objet = dataLabel(item.label);
  if (isWearable(item, cat) && !item.equipped) return { motif: 'objetNonPorte', qui: nomDe(c), objet };
  if (item.enMainPrincipale && !objetAgissant(c, item)) return { motif: 'objetHorsDeLaMainPrincipale', qui: nomDe(c), objet };
  const pouvoir = pouvoirDeLObjet(item, resoudre, cat, sort);
  const reserves = pouvoir?.src.kind === 'qualite' ? entreeDe('qualities', pouvoir.src.id, cat)?.reserveeAuxGroupes : undefined;
  if (reserves && !reserves.some((g) => groupMatch(g, groupesDe(c, cat), cat))) return { motif: 'objetReserveAuxGroupes', objet, groupes: reserves };
  const prete = pouvoir && rechargeA(item, pouvoir, maintenant);
  if (prete === Infinity) return { motif: 'objetDepensePourLAventure', objet };
  if (prete !== null) return { motif: 'objetEnRecharge', objet: pouvoir?.src.kind === 'sort' ? dataLabel(t('objet.sortDeLObjet', { objet, sort: refLabel('spells', { id: pouvoir.src.id }, undefined, cat) })) : objet, heures: Math.ceil((prete - maintenant) / 60) };
  if (!magieDeFicheEndormie(item)) return null;
  if (item.identified === false) return { motif: 'objetSansReaction', objet };
  const raison = raisonDuSommeil(item);
  return { motif: 'magieEndormie', objet, raison: raison && 'id' in raison ? raison : null };
}

/** Un objet chargé, l'op passive qu'il donne, et le pouvoir qu'elle dépense. */
export interface OpChargee<N extends OpPassive['op']> { objet: ItemInstance; op: Extract<OpPassive, { op: N }>; pouvoir: PouvoirRechargeable | null }

type OpNommee<N extends OpPassive['op']> = Extract<OpPassive, { op: N }>;

/** L'op passive `nom` que donne à `objet` une de ses `qualites` connues du groupe, chargée à l'heure `maintenant` et que `vise` admet. DPG 34 l.383, l.437 */
export function opChargeeDesQualites<N extends OpPassive['op']>(
  objet: ItemInstance, qualites: readonly ResolvedQuality[], nom: N, maintenant: number, vise: (op: OpNommee<N>) => boolean = () => true,
): OpChargee<N> | undefined {
  for (const { id, passive, instance } of qualites) {
    if (instance.tue) continue;
    const op = passive.find((o): o is OpNommee<N> => o.op === nom && vise(o as OpNommee<N>));
    const pouvoir = pouvoirDeLaQualite(id, qualites);
    if (op && (!pouvoir || estCharge(objet, pouvoir, maintenant))) return { objet, op, pouvoir };
  }
  return undefined;
}

/** L'objet de `c` qui agit sur lui et dont la fiche ou une Qualité, connue du groupe, porte l'op passive `nom` que `vise` admet, chargé à l'heure
 *  `maintenant` ; `undefined` sans un tel objet. ADE II 21 l.440, l.448, l.450 ; DPG 34 l.219 */
export function objetChargeDe<N extends OpPassive['op']>(
  c: PorteurDObjets, nom: N, resolveTrapping: TrappingResolver, maintenant: number, cat: Catalogue, vise: (op: OpNommee<N>) => boolean = () => true,
): OpChargee<N> | undefined {
  for (const { objet, ops } of passifsDeFicheDesObjets(c)) {
    if (objet.nomTu !== undefined) continue;
    const op = ops.find((o): o is OpNommee<N> => o.op === nom && vise(o as OpNommee<N>));
    const pouvoir = pouvoirDeLObjet(objet, resolveTrapping, cat);
    if (op && (!pouvoir || estCharge(objet, pouvoir, maintenant))) return { objet, op, pouvoir };
  }
  for (const objet of c.items ?? []) {
    const charge = opChargeeDesQualites(objet, qualitesQuiServent(c, objet, cat), nom, maintenant, vise);
    if (charge) return charge;
  }
  return undefined;
}

/** L'usage de l'objet se paie-t-il du Mouvement du Tour. DPG 26 l.31 */
export const usagePayeDuMouvement = (item: Pick<ItemInstance, 'trappingId'>, resolveTrapping: TrappingResolver): boolean =>
  !!ficheDObjetPorte(item, resolveTrapping)?.payeDuMouvement;

/** L'objet est-il un gibier, que son usage dépèce ? DSLF 124 l.7-24 */
export const seDepece = (item: Pick<ItemInstance, 'trappingId'>, resolveTrapping: TrappingResolver): boolean =>
  ficheDObjetPorte(item, resolveTrapping)?.gibier !== undefined;

/** Les minutes que prend l'usage de l'objet, `undefined` pour un usage d'un geste. CRB 031 l.50 */
export const minutesDeLUsage = (item: Pick<ItemInstance, 'trappingId'>, resolveTrapping: TrappingResolver): number | undefined =>
  ficheDObjetPorte(item, resolveTrapping)?.minutesDUsage;

/** L'objet offre-t-il un usage de consommable en combat comme hors combat ? Un gibier se dépèce, et un usage de plusieurs minutes
 *  (`minutesDeLUsage`) se joue, hors combat. */
export function isConsumable(item: ObjetAUsage, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !seDepece(item, resolveTrapping) && minutesDeLUsage(item, resolveTrapping) === undefined && consommableDe(item, resolveTrapping, cat) !== undefined;
}

/** La durée en minutes des effets durables d'un consommable, au plus bas nulle, dont les dés se lient à la prise ;
 *  `undefined` sans `consumableDuration`. LDB 71 l.20-35 */
export function dureeDeLUsage({ consumableDuration: d }: { consumableDuration?: ConsumableDuration }): Formula | undefined {
  if (!d) return undefined;
  const en = (f: Formula | undefined, minutes: number): Formula[] => (f === undefined ? [] : [{ times: { of: f, facteur: minutes } }]);
  return { minimum: 0, of: { sum: [...en(d.minutes, 1), ...en(d.heures, 60), ...en(d.jours, 24 * 60)] } };
}

/** BAKE le Flow d'un consommable pour UN buveur : chaque feuille EffectOp est ciblée sur LUI
 *  (`on:'hero'`, `heroId`) et porte l'échéance, le libellé et l'entité source résolus (`untilTime`/`label`/`source`) — ainsi une
 *  branche de `test` SUSPENDUE (sérialisée dans un pending/meta) garde sa durée et sa source quel que
 *  soit l'exécuteur qui la reprend (`leafOpsCtx`). PUR — rend un NOUVEAU Flow, la donnée n'est pas mutée. */
export function bakeConsumableFlow(flow: Flow, heroId: string, untilTime: number | undefined, label: string, source?: EffectSource): Flow {
  const bake = (f: Flow): Flow => {
    switch (f.kind) {
      case 'effet': {
        const e: EffectOp = { ...f.effet, on: 'heros', heroId, label, ...(source ? { source } : {}), ...(untilTime != null ? { untilTime } : {}) };
        return { kind: 'effet', effet: e };
      }
      case 'sequence': return { kind: 'sequence', etapes: f.etapes.map(bake) };
      case 'si': return { kind: 'si', condition: f.condition, alors: bake(f.alors), ...(f.sinon ? { sinon: bake(f.sinon) } : {}) };
      case 'test': return { kind: 'test', test: structuredClone(f.test), reussite: bake(f.reussite), echec: bake(f.echec) };
      case 'choix': return parOption(f, bake);
      case 'pourChaque':
      case 'repeter': return { ...f, faire: bake(f.faire) };
      case 'quantite': return { ...f, puis: bake(f.puis) };
      case 'repartition': return f.effects ? { ...f, effects: bake(f.effects) } : f;
    }
  };
  return bake(flow);
}

/** Toutes les `GameOp` des feuilles d'un Flow de consommable (branches comprises) — pour les tests de
 *  données et les filtres (« cet objet enduit-il une arme ? » → cherche `augmentWeapon`). */
export function consumableOps(flow: Flow | undefined): GameOp[] {
  if (!flow) return [];
  const out: GameOp[] = [];
  walkFlow(flow, (n) => { if (n.kind === 'effet') out.push(...n.effet.ops); });
  return out;
}
