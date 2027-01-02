/**
 * Activités « Entre deux aventures » — calculs PURS.
 *  - Artisanat : LDB 23 l.72-100
 *  - Apprentissage particulier : LDB 23 l.64-70
 *  - Opérations bancaires : LDB 23 l.162-174
 *  - Revenus : LDB 08 l.105-120 (`gainDeStatut`, `engine/money`)
 */
import { voiesDuTestAuChoix } from './voiesDuTest';
import { issueAnnoncee, issueDActivite, testDeclare, type BattleOutcome } from './resolutionDActivite';
import type { FaitDeBataille } from '../data/schemas/grammaire/valeurs/enums';
import { totalDuDe, type LancerUnDe } from './dice';
import { Money, fromBrass, toBrass, priceToMoney, gainDeStatut, enPieces, type StatusTier } from './money';
import type { Combatant, Difficulty, ItemInstance, Availability, OuvrageEnCours } from './types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { uniteAchetableSchema } from '../data/schemas/grammaire/offreDuMarchand';
import { evalCondition } from './conditionsDuFlux';
import { reecrireFlow } from './marcheDuFlux';
import { walkConditionLeaves, walkFlow, type FlowTest } from './flowCore';
import { testsDActiviteDuFlow } from './testDActivite';
import type { ModLine } from './combat';
import type { TestDesigne } from './skills';
import type { Equipe } from './relations';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { easeDifficulty, estJete, ECHEC_SANS_JET, type EchecSansJet, type JetPose, DIFFICULTY_LADDER } from './tests';
import { issueDeTest, type IssueDeTest } from './issueDeTest';
import type { TrappingData } from '../data/schemas/trappings.types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import {
  capacitesMagiques,
  genreDArtefactDe,
  groupeDeLArme,
  matieresDeLObjet,
  matieresDOuvrage,
  qualityInstance,
  trappingsEnVente,
  findTrappingEnVente,
} from '../data/schemas/catalogue/objets';
import { parseRefKey } from './careerSlots';
import { DIFFICULTE_PAR_DEFAUT } from './types';
import { isTradable } from './disponibilite';
import { sortDeLaFiche } from './lecture';
import { conservationSchema } from '../data/schemas/grammaire/valeurs/recolte';
import { type PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import { pieceDUneDesCreatures, rareteDeLaPiece, type EtatDeRecolte } from './harvest';
import type { FabriqueDId } from './fabriqueDId';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { itemFromTrappingRef } from './items/gabarit';
import { prisesDesObjets, unitesDeLObjet } from './items/inventaire';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { baremeDArtisanat, coteDeLOuvrage, drDeLaGamme } from './ouvrages';
import { craftAtoutCount, matieresEmployees, prixDeLaFiche, type OrigineDeLaMatiere } from './qualities/craftEconomy';
import { catalogEntryOf, clesDeLObjet, unitIdsOfKind } from './articles';
import { facteurDePrixALaNaissance, type SizeCategory } from './size';

import { garanti } from '../lib/garanti';
import { parLibelle } from '../lib/ordre.mjs';
import {
  type ActivityDef,
  type TravelActivityResult,
  type TravelActivitySpec,
  type VoieDActivite,
  voiesDeclarees,
} from './equipageDEtape';

// ─────────────────────────────────────────────────────────────────────────────────────────────
// CATALOGUE d'ACTIVITÉS data-driven (`src/data/activities.json`) — FOYER UNIQUE des Activités, tous
// contextes confondus : « Entre deux aventures » (LDB 23), « Activités de voyage » (EDOC 053),
// « Activités en mer » (MDG 80). Remplace l'énumération en dur (union `kind` + `switch`).
// ─────────────────────────────────────────────────────────────────────────────────────────────

/** Contexte où une Activité est proposable. `bataille` = Activité de PRÉPARATION avant la bataille de
 *  masse (ADE II 28 l.15-54 : Discours/Planification/Infiltration/Repérage/Sabotage/Rassembler des
 *  forces) ; `bataille-round` = Scène cinématique d'un Round de bataille (ADE II 29 l.28-116 : Charge/Motivation/
 *  Ligne de mire/Survol/Duel/Tenez votre position/… + Rassemblement ADE II 29 l.13) ; `auberge` = Activité jouée
 *  HORS voyage, au comptoir d'une auberge du hub de ville (#352 : `recueillir-informations` s'y ouvre
 *  à la demande, un jet indépendant d'une Étape). */
export type ActivityContext = 'interlude' | 'voyage' | 'depart' | 'mer' | 'bataille' | 'bataille-round' | 'auberge' | 'convoi';

/** Une préparation qu'une Activité de bataille exige réussie. ADE II 28 l.17, l.48 */
export type PrerequisDeBataille = NonNullable<ActivityDef['requires']>[number];
/** MESURE d'armée dont l'ÉCART (allié − ennemi) peut porter une difficulté dérivée (`difficultyFrom`).
 *  `armyMight` = Puissance courante des deux armées (ADE II 28 l.15). Une mesure de plus s'ajoute ici et
 *  dans son résolveur, jamais un mot-clef par Activité. */
export type BattleMeasure = 'armyMight';
/** Résolution d'une Scène/Activité de BATAILLE (ADE II 26-29) : issue du Test/Combat + compteurs qui
 *  alimentent les échelles (`perHit`/`perKill`/`perDR`) et les faits (`faitsDeLaScene`). `hits`/`kills` =
 *  touches portées / ennemis neutralisés d'une Scène de COMBAT (ADE II 29 l.30/36) ; `generalDown` = le
 *  capitaine/général ennemi est tombé (ADE II 29 l.99/108) ; `intervention` = un AUTRE PJ a frappé (Duel ADE II 29 l.116) ;
 *  `combat` = la résolution vient d'une Scène de COMBAT tactique (distingue `combatWon`/`combatLost`). */
export interface BattleResolution {
  /** L'issue du Test ; d'une Scène de COMBAT ou d'une tenue opposée, celle de son verdict, sans jet (`ECHEC_SANS_JET`). */
  issue: IssueDeTest;
  /** Le d100 du Test ; `null` pour une Scène de COMBAT. */
  roll: number | null;
  hits: number;
  kills: number;
  generalDown: boolean;
  intervention: boolean;
  combat: boolean;
}

/** Les faits de la Scène que lit sa résolution (Condition `faitDeBataille`). PURE. */
export const faitsDeLaScene = (r: BattleResolution): FaitDeBataille[] => [
  ...(r.generalDown ? ['generalDown' as const] : []),
  r.intervention ? 'intervention' : 'noIntervention',
  ...(r.combat ? [r.issue.reussi ? 'combatWon' as const : 'combatLost' as const] : []),
];

/** Montant SIGNÉ d'une issue de bataille pour une résolution (l'échelle multiplie le compteur adéquat). PURE. */
export function battleOutcomeAmount(o: BattleOutcome, r: BattleResolution): number {
  switch (o.echelle) {
    case 'fixed': return o.amount;
    case 'perDR': return o.amount * Math.max(0, r.issue.sl);
    case 'perHit': return o.amount * Math.max(0, r.hits);
    case 'perKill': return o.amount * Math.max(0, r.kills);
  }
}

/** Le camp que vise une issue de bataille : le sien, sinon l'ennemi pour la Puissance courante, l'allié pour tout le reste. PURE. */
export function campDeLIssue(o: BattleOutcome): Equipe {
  return o.side ?? (o.target === 'might' ? 'ennemi' : 'allie');
}

/** Gate GÉOGRAPHIQUE : l'Activité est-elle proposable au lieu courant (`MapPlace.id`, null = hors carte) ?
 *  Sans `where`, partout ; avec, il faut ÊTRE au lieu (les Activités d'ACE Annexe I sont « à Altdorf »). */
export function activityAvailableAt(def: ActivityDef, placeId: string | null): boolean {
  return !def.where?.length || def.where.some((lieu) => lieu === placeId);
}

/** Le Test que le jet de l'Activité confronte aussi (`combine`), à sa Difficulté ou à celle du Test ; `undefined` : il n'est pas combiné. PUR.
 *  ADE II 28 l.19 ; LDB 12 l.202-206 */
export function testCombine(def: Pick<ActivityDef, 'resolution'>) {
  const test = testDeclare(def);
  return test?.combine && voiesDuTestAuChoix({ ...test.combine, difficulty: test.combine.difficulty ?? test.difficulty })[0];
}

/** L'Activité LANCE-t-elle un Test ? Entrée d'offre : un nœud `test` dans son Flow, ou un Effet qui les enchaîne (`chasser`, `sEvader`, `extendedTest`, `testDActivite`) ; entrée
 *  à résolution : le Test qui en est la racine. Une Activité sans Test (Récupérer, Entraînement, Raise Reputation CRB 048 l.188, Scènes de COMBAT
 *  tactique d'une bataille) n'a rien à mettre en jeu. PURE. @internal */
export function activityRolls(def: Pick<ActivityDef, 'resolution' | 'flow'>): boolean {
  if (def.flow) return !walkFlow(def.flow, (n) => (n.kind === 'test' || (n.kind === 'effet' && (n.effet.type === 'chasser' || n.effet.type === 'sEvader' || n.effet.type === 'extendedTest')) ? 'stop' : undefined)) || testsDActiviteDuFlow(def.flow).length > 0;
  return def.resolution?.kind === 'test';
}

/** Ligne de mod du modificateur de SITUATION d'un Test d'Activité, à la fiche `ref` de ce qui le donne (Menace `ADE II 29 l.110`,
 *  Planification ADE II 28 l.19) — SOURCE UNIQUE, partagée par le CALCUL de la cible (`massBattleFlow`,
 *  `rollFlowSpecs`) et par son RENDU : trois littéraux du même fait
 *  divergeaient sinon. Aucun mod ⇒ aucune ligne (jamais un « Modificateur +0 » inventé). PURE. */
export function activityModLines(value: number, label: string, ref: ModLine['ref']): ModLine[] {
  return value ? [{ label, value, famille: 'jet', ref }] : [];
}

/** L'entrée `d` de `difficultyBy` durcit-elle le Test pour la seule Classe de l'acteur ? */
function durcitHorsClasse(d: NonNullable<FlowTest['difficultyBy']>[number]): boolean {
  const lues = new Set<string>();
  walkConditionLeaves(d.when, (c) => { lues.add(c.kind); });
  return lues.size === 1 && lues.has('classeDeCarriere') && 'crans' in d && d.crans < 0;
}

/** La Classe du héros `hero` durcit-elle un Test du Flow de l'Activité `def` ? PURE.
 *  DSLF 060 l.37 */
export function subitLeMalusDeClasse(def: ActivityDef, hero: Combatant, cat: Catalogue): boolean {
  let subi = false;
  if (def.flow) walkFlow(def.flow, (n) => {
    // lecture déclarée : la donnée de l'Activité, dont le malus de Classe se lit avant la décision du Test
    if (n.kind === 'test') subi ||= (n.test.difficultyBy ?? []).some((d) => durcitHorsClasse(d) && evalCondition(d.when, { flags: {}, gameTime: 0, party: [hero] }, cat));
  });
  return subi;
}

/** L'Activité `def` sans la Difficulté que la Classe du héros durcit à un Test de son Flow (`durcitHorsClasse`). PURE. DSLF 060 l.37 */
export function sansMalusDeClasse(def: ActivityDef): ActivityDef {
  return !def.flow ? def : { ...def, flow: reecrireFlow(def.flow, (n) => {
    if (n.kind !== 'test') return n;
    // lecture déclarée : la donnée de l'Activité, dont le malus de Classe se retire avant la décision du Test
    const { difficultyBy = [], ...test } = n.test;
    return { ...n, test: { ...test, difficultyBy: difficultyBy.filter((d) => !durcitHorsClasse(d)) } };
  }) };
}

/** Plafond des revenus d'une semaine par Statut (« le maximum de vos revenus standards », Réputation
 *  LDB 23 l.226-232) : la grille de `gainDeStatut` à ses bornes hautes, sans tirage. PURE. */
export function statusIncomeMax(tier: StatusTier, standing: number): Money {
  const { de, unite } = gainDeStatut(tier, standing);
  return fromBrass(toBrass(enPieces(unite, de.n * de.sides + (de.plus ?? 0))));
}

/** Activité par `id` STABLE. */
export const activityById = (id: string, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined => entreeDe('activities', id, cat);
/** Activités proposables dans un contexte donné (interlude / voyage / mer) — porte UNIQUE des
 *  catalogues jouables : les Activités à dette `blocked`, ou que leur règle ferme (`ouvertParSaRegle`), en sont retirées. */
export function activitiesFor(context: ActivityContext, cat: Catalogue = catalogueDuProcessus()): ActivityDef[] {
  return collectionDuCatalogue('activities', cat).filter((a) => a.contexts.includes(context) && !a.blocked && ouvertParSaRegle(a, cat));
}

/** La spec d'une Activité à Test. */
export type SpecAuTest = Extract<TravelActivitySpec, { test: TestDesigne }>;

/** Les specs d'une Activité que l'acteur tient par un Test qu'il peut tenter ; aucune sans. PUR. */
export const specsAuTest = (specs: readonly TravelActivitySpec[]): SpecAuTest[] => specs.filter((s): s is SpecAuTest => s.target !== null && !s.refus);

/** Les voies du Test de l'Activité `def` qui vise le gibier `gibier` : les siennes, leur Difficulté décalée des crans qui
 *  séparent `DIFFICULTE_PAR_DEFAUT` de celle du gibier, `facilite` crans plus facile ; `undefined`, celles de la donnée, sans gibier. PUR.
 *  DSLF 121 l.15 ; DSLF 124 l.30-39 */
export function voiesDuGibier(def: Pick<ActivityDef, 'resolution'>, gibier: string | undefined, cat: Catalogue, facilite = 0): VoieDActivite[] | undefined {
  if (gibier === undefined) return undefined;
  const { difficulty } = garanti(entreeDe('trappings', gibier, cat)?.gibier, gibier, 'gibier');
  const crans = DIFFICULTY_LADDER.indexOf(DIFFICULTE_PAR_DEFAUT) - DIFFICULTY_LADDER.indexOf(difficulty) + facilite;
  return voiesDeclarees(def).map(({ test, difficulty }) => ({ test, difficulty: easeDifficulty(difficulty, crans) }));
}

/** Issue d'une Activité de voyage à partir d'un JET DÉJÀ résolu par la cascade : `success`/`sl` viennent
 *  de l'étape. `roll==null` (Activité sans Test) → issue directe (Récupérer), sauf spec FERMÉE (`refus`).
 *  Un Test que le héros ne peut pas tenter (`EchecSansJet`) est un échec : ni dé ni cible, conséquence
 *  d'échec (LDB 09 l.30 ; #2588 Q1). PUR. */
export function applyTravelActivityResult(
  spec: TravelActivitySpec,
  def: ActivityDef,
  roll: JetPose | EchecSansJet | null,
  cat: Catalogue = catalogueDuProcessus(),
): TravelActivityResult {
  const jet = roll ?? (spec.refus != null ? ECHEC_SANS_JET : null);
  const issue = jet ? issueDeTest(jet, { requis: 0 }, cat) : undefined;
  const { ops, auNavire, etape, suites } = issue ? issueDActivite(def, { issue, roll: jet?.roll ?? null }, cat) : issueAnnoncee(def, cat);
  return {
    activityId: def.id, actorId: spec.actorId, sl: issue?.sl ?? 0, success: issue?.reussi ?? true, ops, auNavire,
    stageOutcome: etape, drTarget: spec.drTarget,
    ...(jet ? { value: spec.value } : {}),
    ...(jet && estJete(jet) ? { roll: jet.roll, target: jet.target } : {}),
    ...(suites.length ? { consequences: suites } : {}),
    ...(def.camp ? { camp: { drOffert: def.camp.drOffert, soigne: !!spec.test?.skill && refCouvre(def.camp.soinPar, spec.test.skill) } } : {}),
  };
}

type FormesDeLObjet = Pick<TrappingData, 'preparation' | 'preparations' | 'subType' | 'weaponGroup'>;
/** Une forme de préparation (`regles.json`, `preparations`), et l'un de ses Métiers. ZI 47 l.11-35 */
type FormeDePreparation = NonNullable<NonNullable<EntreeDuDataset<'regles'>['preparations']>['potion']>;
type VoieDePreparation = NonNullable<FormeDePreparation['voies']>[number];

/** Ce que la règle dit de la forme `forme`, `undefined` hors de sa table. ZI 47 l.11-35 */
export const formeDePreparation = (forme: PreparationId, cat: Catalogue): FormeDePreparation | undefined =>
  garanti(entreeDe('regles', 'preparation-alchimique', cat)?.preparations, 'preparation-alchimique', 'formes des préparations')[forme];

/** Les formes que déclare l'objet `t`, aux règles de chacune. ZI 47 l.11-35 */
const formesDeLObjet = (t: FormesDeLObjet, cat: Catalogue): FormeDePreparation[] =>
  [...(t.preparation ? [t.preparation] : []), ...(t.preparations ?? []).map((p) => p.id)].flatMap((id) => formeDePreparation(id, cat) ?? []);

/** Les Métiers qui font l'ouvrage `t` et le modificateur de leur Test : ceux de ses formes de préparation, sinon ceux de son
 *  Groupe ; `undefined` : tout Métier. LDB 23 l.74 ; ZI 47 l.15, l.25, l.35 */
export function metiersDeLOuvrage(t: FormesDeLObjet | undefined, cat: Catalogue): VoieDePreparation[] | undefined {
  if (!t) return undefined;
  const voies = formesDeLObjet(t, cat).flatMap((f) => f.voies ?? []).filter((v) => !v.subType || v.subType.id === t.subType?.id);
  return voies.length ? voies : entreeDe('weaponGroups', groupeDeLArme(t, cat), cat)?.metiers?.map((metier) => ({ metier }));
}

/** Le composant essentiel d'un ouvrage, en pièces de créature ou en exemplaires d'un objet (HEPG 09 l.184), aux seuls états `etats` quand il en exige. ZI 47 l.15-33, ZI 48 l.9 */
export type ComposantEssentiel = OrigineDeLaMatiere & { unites: number; etats?: readonly EtatDeRecolte[] };

/** Les composants que fournit qui commande l'ouvrage `t` ; une préparation s'achète toute faite. ZI 48 l.9 */
export const composantsACommander = (t: Pick<TrappingData, 'fabrication' | 'preparation'>): ComposantEssentiel[] =>
  (t.preparation || !t.fabrication?.composant ? [] : [{ ...t.fabrication.composant, etats: ETATS_UTILISABLES }]);
/** Les états d'une pièce qui sert encore à un ouvrage. ZI 46 l.121-131 */
const ETATS_UTILISABLES: readonly EtatDeRecolte[] = conservationSchema.options;

/** Les matières de l'ouvrage `t` parmi ses Qualités visées (`matieresEmployees`). ZI 48 l.11-19, l.53-63 */
function matieresDeLOuvrage(t: ObjetDOuvrage, visees: readonly string[], cat: Catalogue) {
  const retenues = new Set<string>(matieresDeLObjet(t, cat));
  const ajoutees = visees.filter((id) => retenues.has(id) || !entreeDe('qualities', id, cat)?.matiere).map((id) => ({ id }));
  return matieresEmployees({ trappingId: t.id, enc: typeof t.enc === 'number' ? t.enc : 0, qualities: [...t.qualities.map(qualityInstance), ...ajoutees] }, cat);
}
type ObjetDOuvrage = Pick<TrappingData, 'id' | 'categorie' | 'subType' | 'weaponGroup' | 'matiere' | 'enc' | 'qualities'>;

/** Les composants qu'exige l'ouvrage `t` aux Qualités `visees` : celui de sa fiche, puis ses matières. ZI 48 l.9-19, l.53-63 */
export function composantsDeLOuvrage(t: ObjetDOuvrage & FormesDeLObjet & Pick<TrappingData, 'fabrication'>, visees: readonly string[], cat: Catalogue): ComposantEssentiel[] {
  const formes = formesDeLObjet(t, cat);
  const etats = formes.length ? ETATS_UTILISABLES.filter((e) => e !== 'perdu' && formes.some((f) => f.jours[e] !== undefined)) : ETATS_UTILISABLES;
  return [
    ...(t.fabrication?.composant ? [{ ...t.fabrication.composant, etats }] : []),
    ...matieresDeLOuvrage(t, visees, cat).map(({ prix: _prix, ...matiere }) => ({ ...matiere, etats: ETATS_UTILISABLES })),
  ];
}

/** Les unités des pièces de `h` que consomment les `composants` d'un ouvrage, ou le premier dont il ne porte pas assez.
 *  SEULE lecture des composants dans un sac. ZI 48 l.9 */
export function prisesDesComposants(h: Pick<Combatant, 'id' | 'items'>, composants: readonly ComposantEssentiel[], cat: Catalogue): { prises: Record<string, number> } | { manque: ComposantEssentiel } {
  const prises: Record<string, number> = {};
  for (const composant of composants) {
    const restants = (h.items ?? []).map((i) => ({ ...i, qty: unitesDeLObjet(i) - (prises[i.uid] ?? 0) }));
    const lot = prisesDesObjets([{ id: h.id, items: restants }], (i) => i.qty !== 0 && !i.destroyed && (composant.objet ? i.trappingId === composant.objet.id : pieceDUneDesCreatures(i, composant.creatures, cat)) && (!i.recolte || !composant.etats || composant.etats.includes(i.recolte.etat)), composant.unites)[h.id] ?? {};
    if (Object.values(lot).reduce((n, m) => n + m, 0) < composant.unites) return { manque: composant };
    for (const [uid, m] of Object.entries(lot)) prises[uid] = (prises[uid] ?? 0) + m;
  }
  return { prises };
}

/** Les crans dont l'objet `it` allège le Savoir (Magie) d'une séance : ceux de sa fiche, ou ceux de la rareté de récolte
 *  d'une pièce de créature ; `undefined` : il n'y sert pas. ADE II 21 l.98 ; ZI 46 l.34 ; HEPG 45 l.169 */
export function cransDeLIngredient(it: ItemInstance, cat: Catalogue): number | undefined {
  const { crans, parSeance } = creationDArtefact(cat).ingredient;
  if (it.destroyed || unitesDeLObjet(it) < parSeance) return undefined;
  const rarete = rareteDeLaPiece(it, cat);
  const fiche: Pick<TrappingData, 'ingredientDArtefact'> | undefined = entreeDe('trappings', it.trappingId, cat);
  return fiche?.ingredientDArtefact ?? (rarete && crans[rarete]);
}

/** Prix listé en sous de cuivre (`priceToMoney` = SOURCE UNIQUE de la conversion, marques comprises). */
const listedBrass = (p: TrappingData['price']): number => toBrass(priceToMoney(p));

/** Ce que coûtent les matériaux d'un ouvrage au prix `brass`, en sous de cuivre. LDB 23 l.74 ; CRB 048 l.100 */
const partDuPrix = (brass: number, cat: Catalogue): number => Math.floor((brass * baremeDArtisanat(cat).partDuPrix) / 100);

/** Dérivation Artisanat d'un équipement : gamme de prix, Disponibilité jouable et matériaux
 *  (« un quart du prix de l'équipement », LDB 23 l.74), au prix de la version de Taille où il naît (facteur `facteurDePrix`,
 *  ADE II 12 l.106), et les Atouts de Fabrication que porte la fiche (`atouts`, LDB 23 l.93). `null` = objet NON FABRICABLE : sans
 *  Disponibilité, le barème (`baremeDArtisanat`) n'a pas de Difficulté à donner et le RAW ne fournit aucune classe de
 *  repli (LDB 59 l.15, `isTradable`) — l'appelant refuse en le disant, il ne devine pas. */
export function craftSpecOf(t: Pick<TrappingData, 'price' | 'availability'> & Partial<Pick<TrappingData, 'qualities'>>, facteurDePrix = 1, cat: Catalogue = catalogueDuProcessus()): {
  tier: StatusTier; avail: Availability; priceBrass: number; materialsBrass: number; atouts: number;
} | null {
  const avail = t.availability;
  if (!isTradable(avail)) return null;
  const price = prixDeLaFiche(t, 1, cat) ?? fromBrass(0);
  const priceBrass = toBrass(prixDeLaFiche(t, facteurDePrix, cat) ?? fromBrass(0));
  return {
    tier: price.gold > 0 ? 'or' : price.silver > 0 ? 'argent' : 'bronze',
    avail,
    priceBrass,
    materialsBrass: Math.max(1, partDuPrix(priceBrass, cat)),
    atouts: craftAtoutCount({ qualities: t.qualities ?? [] }, cat),
  };
}

/** Les valeurs de la création d'un artefact (fiche `creation-d-artefact`). ADE II 21 l.92-115 */
export const creationDArtefact = (cat: Catalogue = catalogueDuProcessus()) =>
  garanti(entreeDe('regles', 'creation-d-artefact', cat)?.creationDArtefact, 'creation-d-artefact', 'création d’un artefact');

/** Ce que désigne un ouvrage d'Artisanat : son objet, ses Atouts et Défauts, le Sort qu'il porte, et ses
 *  matériaux `offerts` ou non. LDB 23 l.74-93 ; ADE3 11 l.19 */
export interface OuvrageVise { atouts: readonly string[]; defauts: readonly string[]; sort?: string; offerts?: boolean }

/** Les Atouts `atouts` font-ils de l'ouvrage `t` un artefact : il en est un par sa fiche, ou par une capacité magique ?
 *  ADE II 21 l.25-36, l.92-94 */
export const estUnArtefact = (t: Pick<TrappingData, 'artefact'> | undefined, atouts: readonly string[], cat: Catalogue): boolean =>
  !!t?.artefact || capacitesMagiques(cat).some((q) => atouts.includes(q));

type OpDeLOuvrage = Extract<GameOp, { op: 'ouvrageEnCours' }>;
type CauseDuRefus = 'aucun' | 'dejaAmeliore' | 'horsDeSaCible';

/** Pourquoi l'op `o` ne change rien à l'objet `objet` d'un ouvrage ; `null` : elle joue. HEPG 45 l.87, l.99, l.123, l.195 */
function refusDeLObjet(objet: NonNullable<OuvrageEnCours['objet']>, o: OpDeLOuvrage, cat: Catalogue): CauseDuRefus | null {
  if (o.rouvre) return objet.sort === 'pris' ? null : 'horsDeSaCible';
  if (objet.sort === 'pris') return 'dejaAmeliore';
  const t = entreeDe('trappings', objet.id, cat);
  if (o.categories && !(t && o.categories.some((c) => c === t.categorie))) return 'horsDeSaCible';
  return objet.sort === 'rouvert' || estUnArtefact(t, objet.atouts, cat) === (o.sur === 'magique') ? null : 'horsDeSaCible';
}

/** Le premier engagé des ouvrages de `h` que change l'op `o`, ou la cause qu'elle n'en change aucun. PUR. HEPG 45 l.87-215 */
export function ouvrageAAmeliorer(h: Pick<Combatant, 'ouvrages'>, o: OpDeLOuvrage, cat: Catalogue): { uid: string } | { cause: CauseDuRefus } {
  const juges = (h.ouvrages ?? []).flatMap(({ uid, objet }) => (objet ? [{ uid, cause: refusDeLObjet(objet, o, cat) }] : []));
  const admis = juges.find((j) => !j.cause);
  return admis ? { uid: admis.uid } : { cause: juges[0]?.cause ?? 'aucun' };
}

/** L'ouvrage `ouvrage` sous l'op `o`, que `ouvrageAAmeliorer` a choisi. PUR. HEPG 45 l.87-215 */
export function ouvrageAmeliore(ouvrage: OuvrageEnCours, o: OpDeLOuvrage): OuvrageEnCours {
  const { objet } = ouvrage;
  if (!objet) return ouvrage;
  if (o.rouvre) return { ...ouvrage, objet: { ...objet, sort: 'rouvert' } };
  return {
    ...ouvrage, ...(o.drDivise ? { cible: Math.ceil(ouvrage.cible / o.drDivise) } : {}),
    objet: {
      ...objet, sort: 'pris',
      atouts: [...new Set([...objet.atouts, ...(o.qualities ?? [])])],
      ...(o.enc ? { enc: (objet.enc ?? 0) + o.enc } : {}),
      ...(o.sansAleas ? { sansAleas: true } : {}),
    },
  };
}

/** L'ouvrage `t` porte-t-il un Sort que choisit son créateur ? ADE II 21 l.398 */
export const porteUnSort = (t: Pick<TrappingData, 'specsSource'> | undefined): boolean => t?.specsSource === 'sorts';

/** L'artefact `t` vise-t-il un Groupe que choisit son créateur ? ADE II 21 l.466 */
export const viseUnGroupe = (t: Pick<TrappingData, 'specsSource' | 'artefact'> | undefined): boolean => !!t?.artefact && t.specsSource === 'creaturesVisees';

/** L'objet que rend la création de l'ouvrage `ref` par ou pour `h` : l'objet du catalogue, et d'un artefact les unités qu'elle
 *  produit, celles de sa fiche ou de son genre. ADE II 21 l.28, l.495 */
export function objetDeLOuvrage(ref: Extract<TrappingRef, { id: string; type?: never }>, h: Combatant, idNeuf: FabriqueDId, cat: Catalogue): ItemInstance | null {
  const objet = itemFromTrappingRef(ref, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat);
  const t = entreeDe('trappings', ref.id, cat);
  const unites = t && estUnArtefact(t, (ref.qualities ?? []).map((q) => q.id), cat) ? t.fabrication?.unites ?? genreDArtefactDe(t, cat)?.unites : undefined;
  return objet && unites !== undefined ? { ...objet, qty: unites } : objet;
}

/** L'ouvrage `t` à ce qu'il vise, coté pour l'artisan de Taille `artisan` (`craftSpecOf`, `coteDeLOuvrage`) ; `null` : non
 *  fabricable. D'un artefact (`estUnArtefact`), les DR sont ceux de la fiche, et le prix, celui de l'objet ou le NI du Sort
 *  en couronnes, est multiplié par le coût de son genre ; ses capacités magiques et ses matières ne comptent pas parmi les Atouts
 *  d'objet, et le prix d'une matière s'ajoute au sien.
 *  Un prix, une Disponibilité que sa fiche n'imprime pas sont ceux de son objet ordinaire (`fabrication.modele`) ; les DR d'un artefact, ceux de sa fiche d'abord.
 *  Le Sort est celui de sa fiche (`sortDeLaFiche`), ou celui que choisit son créateur (`porteUnSort`), sans lequel il n'a pas encore de prix (`null`).
 *  Des matériaux offerts (`offerts`) ne coûtent rien, sauf ceux d'un artefact. LDB 23 l.74-93 ; ADE II 21 l.25-36, l.94 ; ADE3 11 l.19 ; ZI 48 l.53-63, l.99, ZI 49 l.23 */
export function ouvrageDArtisanat(
  t: ObjetDOuvrage & Partial<Pick<TrappingData, 'qualities'>> & Pick<TrappingData, 'price' | 'availability' | 'shield' | 'sizeFor' | 'artefact' | 'specsSource' | 'lecture' | 'fabrication'>, { atouts, defauts, sort, offerts }: OuvrageVise,
  artisan?: SizeCategory, cat: Catalogue = catalogueDuProcessus(),
) {
  const genre = genreDArtefactDe(t, cat);
  const capacites = genre ? atouts.filter((id) => capacitesMagiques(cat, genre.id).some((x) => x === id)) : [];
  const artefact = !!t.artefact || capacites.length > 0;
  const cout = artefact ? genre?.cout : undefined;
  const parNI = cout?.base === 'ni';
  const porte = porteUnSort(t) ? sort : sortDeLaFiche(t);
  const niDuSort = entreeDe('spells', porte, cat)?.cn ?? null;
  const ni = porteUnSort(t) || porte ? niDuSort === null ? null : Math.max(niDuSort, cout?.niMin ?? 0) : cout?.ni ?? null;
  const modele = entreeDe('trappings', t.fabrication?.modele?.id, cat);
  const fiche = {
    price: parNI ? { gold: ni ?? 0, silver: 0, brass: 0 } : t.price ?? modele?.price ?? null,
    qualities: t.qualities,
    availability: t.availability ?? modele?.availability ?? (artefact ? genre?.availability : undefined) ?? null,
  };
  const facteur = (parNI ? 1 : facteurDePrixALaNaissance(t, artisan, cat)) * (cout ? cout.facteur * (cout.parCapacite ? Math.max(1, capacites.length) : 1) : 1);
  const cote = craftSpecOf(fiche, facteur, cat);
  const matieres = matieresDeLOuvrage(t, [...atouts, ...defauts], cat).reduce((n, m) => n + m.prix, 0);
  const spec = cote && { ...cote, priceBrass: cote.priceBrass + matieres, materialsBrass: cote.materialsBrass + partDuPrix(matieres, cat) };
  const bareme = baremeDArtisanat(cat);
  const horsDesDR = [...capacites, ...matieresDOuvrage(cat)];
  return spec && {
    ...spec,
    ...(parNI && ni === null ? { priceBrass: null, materialsBrass: null } : {}),
    ...(offerts && !artefact ? { materialsBrass: 0 } : {}),
    dr: coteDeLOuvrage(artefact ? t.fabrication?.dr ?? creationDArtefact(cat).dr : drDeLaGamme(spec.tier, cat), [
      ...defauts.map(() => ({ moitie: true as const })),
      ...Array.from({ length: spec.atouts + atouts.filter((id) => !horsDesDR.some((x) => x === id)).length }, () => ({ dr: bareme.drParAtout })),
    ]),
    difficulty: bareme.difficulties[spec.avail],
  };
}

/** Un ouvrage que l'Artisanat propose, coté en prix, en matériaux et en Test. */
export interface CraftOption {
  /** `id` du trapping (`TrappingData.id`) — réf passée à `engagerLOuvrage`/`commanderLObjet`. */
  id: string;
  label: string;
  /** CATÉGORIE de catalogue (`TrappingData.categorie` : melee/ranged/armor/trapping…) — groupe le sélecteur. */
  categorie: string;
  tier: StatusTier;
  avail: Availability;
  /** `null` : le prix attend le Sort que portera l'ouvrage (`porteUnSort`). */
  priceBrass: number | null;
  materialsBrass: number | null;
  /** Cible du Test étendu aux Atouts et Défauts visés. */
  dr: number;
  difficulty: Difficulty;
}

/** Catalogue d'Artisanat : « créer de l'équipement du Chapitre 11 » (LDB 23 l.74) = tout
 *  équipement de la base à prix chiffré ET dans le commerce ordinaire (`craftSpecOf` → null sinon) ;
 *  les Métiers de chacun : `metiersDeLOuvrage`. Trié par famille puis prix croissant. Lit `trappingsEnVente`. Chaque ouvrage est coté à la
 *  version de Taille où il naît chez l'artisan de Taille `artisan`, aux Atouts et Défauts visés, ses matériaux `offerts`
 *  ou non (`ouvrageDArtisanat`). ADE II 12 l.106 ; ADE II 21 l.94 ; ADE3 11 l.19 */
export function craftCatalog(cat: Catalogue = catalogueDuProcessus(), artisan?: SizeCategory, vise: Omit<OuvrageVise, 'offerts'> = { atouts: [], defauts: [] }, offerts: (id: string) => boolean = () => false): CraftOption[] {
  return trappingsEnVente(cat)
    .filter((t) => t.artefact || listedBrass(t.price) > 0)
    .flatMap((t) => {
      const ouvrage = ouvrageDArtisanat(t, { ...vise, offerts: offerts(t.id) }, artisan, cat);
      return ouvrage ? [{ id: t.id, label: t.label, categorie: t.categorie, ...ouvrage }] : [];
    })
    .sort((a, b) => (a.categorie === b.categorie ? (a.priceBrass ?? 0) - (b.priceBrass ?? 0) : parLibelle(a.categorie, b.categorie)));
}

/** Ce qui interdit « Passer commande » sur un équipement, ou `null` s'il est commandable. Porte
 *  d'entrée = la MARCHANDISE CHIFFRÉE que le commerce ordinaire ne tient pas : l'Activité sert à
 *  « acquérir des objets peu communs ou hautement spécialisés qui ne sont jamais simplement “en
 *  stock” dans les boutiques de l'Empire » (LDB 23 l.178).
 *  - `'hors-commerce'` : un objet qui ne se vend pas (`horsCommerce`, HEPG 09 l.17-21) ;
 *  - `'sans-prix'` : rien à payer à la commande, donc rien à commander (« Les licences de Guilde ne
 *    s'achètent pas », LDB 68 l.25), prix qui n'est qu'une revente (`valeurDeRevente`) compris ;
 *  - `'stock-ordinaire'` : Commune/Limitée/Rare — celles-là se tiennent en stock (LDB 59 l.17-19),
 *    elles passent par le marchand, sauf l'ouvrage dont qui commande fournit le composant (`composantsACommander`, ZI 48 l.9).
 *  Restent donc les Exotiques (« seulement disponibles si le MJ le dit, ou si vous passez commande »,
 *  LDB 59 l.21) ET les objets chiffrés hors des quatre classes, que `isTradable` exclut justement du
 *  stock ordinaire — cas imprimé : le bâton enchanté, qui « nécessite l'Activité Passer commande et
 *  coûte 15 CO » (VDM 73 l.5) sans porter de Disponibilité. */
export function orderBlockOf(t: Pick<TrappingData, 'price' | 'availability' | 'valeurDeRevente' | 'fabrication' | 'preparation' | 'horsCommerce'>): 'hors-commerce' | 'sans-prix' | 'stock-ordinaire' | null {
  if (t.horsCommerce) return 'hors-commerce';
  if (t.valeurDeRevente || listedBrass(t.price) <= 0) return 'sans-prix';
  if (isTradable(t.availability) && t.availability !== 'exotique' && !composantsACommander(t).length) return 'stock-ordinaire';
  return null;
}

/** L'article `cle` (`refKey`) que « Passer commande » juge : un objet en vente (`trappingsEnVente`), sous l'une de ses clés
 *  (`clesDeLObjet`), ou une unité vendue, bête, véhicule, navire ou engin de siège (`catalogEntryOf`) ; `undefined` hors du commerce.
 *  LDB 23 l.176-182 ; VDM 73 l.5 ; ADE3 69 l.13 */
export function articleACommander(cle: string, cat: Catalogue = catalogueDuProcessus()): Pick<TrappingData, 'label' | 'price' | 'availability' | 'fabrication' | 'preparation' | 'horsCommerce' | 'qualities'> | undefined {
  const objet = findTrappingEnVente(parseRefKey(cle).id, cat);
  const entree = catalogEntryOf(cle, cat);
  if (objet && entree) return clesDeLObjet(objet, cat).includes(cle) ? { ...objet, label: entree.label, price: objet.price ?? (entree.price && priceToMoney(entree.price)) } : undefined;
  return entree?.unit && { label: entree.label, price: priceToMoney(entree.price), availability: entree.availability, qualities: [] };
}

/** Catalogue de « Passer commande » (LDB 23 l.176-182), payé à la commande — porte d'entrée `orderBlockOf` (partagée avec
 *  `commanderLObjet`), sur les objets en vente et les unités vendues (`articleACommander`). */
export function orderCatalog(cat: Catalogue = catalogueDuProcessus()): { id: string; label: string; priceBrass: number }[] {
  return [...trappingsEnVente(cat).flatMap((t) => clesDeLObjet(t, cat)), ...uniteAchetableSchema.options.flatMap((kind) => unitIdsOfKind(kind, cat))]
    .flatMap((id) => {
      const a = articleACommander(id, cat);
      return a && orderBlockOf(a) === null ? [{ id, label: a.label, priceBrass: toBrass(prixDeLaFiche(a, 1, cat) ?? fromBrass(0)) }] : [];
    })
    .sort((a, b) => a.priceBrass - b.priceBrass);
}

/** Les objets en vente qu'aucun marchand ne tient en stock (`orderBlockOf`), à leur prix. DSLF 040 l.9-11 */
export const objetsIntrouvables = (cat: Catalogue): { id: string; label: string; priceBrass: number }[] =>
  trappingsEnVente(cat).flatMap((t) => (orderBlockOf(t) === null ? [{ id: t.id, label: t.label, priceBrass: listedBrass(t.price) }] : []));

/** La part `pct` pour cent de `de` pièces de `unite` que tire `lancer`, arrondie à l'inférieur ; un compte certain ne se tire
 *  pas. LDB 08 l.105-120 ; CRB 048 l.145-153 */
export const partDuGain = ({ de, unite }: ReturnType<typeof gainDeStatut>, lancer: LancerUnDe, pct = 100): Money =>
  fromBrass(Math.floor((toBrass(enPieces(unite, de.n ? lancer(de) : totalDuDe(de, 0))) * pct) / 100));

/** Revenus d'une semaine de travail par Statut, `pct` pour cent du tirage (`partDuGain`). LDB 08 l.105-120 ; CRB 048 l.145-153 */
export const statusIncome = (tier: StatusTier, standing: number, lancer: LancerUnDe, pct?: number): Money => partDuGain(gainDeStatut(tier, standing), lancer, pct);
