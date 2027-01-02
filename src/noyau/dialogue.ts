/**
 * DIALOGUE — ce qu'une réponse OFFRE et ce qu'elle ANNONCE viennent de sa DONNÉE (#1869).
 *
 * Des fonctions PURES (elles LISENT l'état, n'en écrivent aucun), source UNIQUE des surfaces qui servent
 * une réponse — le choix `dialogue.reponse` (`choixDeFenetre.ts`), ses désignations (`designations.ts`) et la
 * conversation en vue d'un hôte (`conversationEnVue`) :
 *  · `ouvrirDialogue` — la SEULE fabrique d'un état de conversation : tout ouvreur y passe, et la
 *    conversation naît avec sa `session`, l'id MONOTONE qui regroupe SES tours à la relecture ;
 *  · `reponsesDuNoeud` — la liste VISIBLE des réponses : filtre `when`, rang d'affichage 1..n,
 *    verdict d'offre (la bourse du groupe). Le RANG est celui de la liste
 *    visible, l'`id` celui de la donnée (c'est lui que reçoit le choix `dialogue.reponse`) ;
 *  · `testAnnonce` — le Test que le flux d'une réponse DÉCLENCHE, en ids STABLES (jamais un libellé
 *    recopié dans la donnée), que `libelleDuTestAnnonce` résout en libellés au registre pour l'hôte qui
 *    l'affiche.
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { IconId } from '../data/schemas/icons';
import type { CharKey, Difficulty } from '../engine/types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { evalCondition, type ConditionCtx } from '../engine/conditionsDuFlux';
import { opsRetenues, type FlowTest } from '../engine/flowCore';
import { tiragesDuFlow } from '../engine/tiragesDeFlow';
import { resoudreFlowTest, type ContexteDuTest } from '../engine/decisionDuTest';
import { peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { speakerEntity, type Scene, type Dialogue, type DialogueChoice, type DialogueNode, type SceneEntity } from './monde/scene';
import { nomDEntite } from './monde/sceneNpc';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { libelleDeDifficulte } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import type { EtatDialogue } from './pendings/dialogue';
import { condCtx, conditionCtxDe, prixHorsChoix, refusDuPrix, type EtatDesConditions, type PrixResolu } from './bourseFlow';
import { refusDOuvrirLeFlow } from './effets/effets';
import { avisDeLaRencontreDeScene, type AvisDeCombat } from './prevision';
import { voiesDuTestDeFlux } from '../engine/voiesDuTest';
import { engagementDuPersonnage, gagesDeLEngagement } from './creation/engagement';
import { facteurDuPrixDesAliments, refusDuPrixDesAliments } from './opsDIntermede';
import { refusDeLOffreDuService, servicesDuLieu } from './lieuFlow';
import { ownsGroupDecision } from './netOwnership';
import { t } from '../i18n';
import type { NomDeDonnee } from '../i18n/playerText';
import { surfaceTientLaMain } from './modalArbiter';
import type { SujetDeNouvelle } from '../data/schemas/grammaire/valeurs/enums';
import type { Nouvelle } from '../engine/journal';
import { nouvellesDuMonde } from './nouvelles';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeReponseDeDialogue } from './designations';
import { sourceDeLaGraine } from './rollSeam';

/** Les effets qu'une parole produit de loin ; toute autre réponse exige d'être sur place. VDM 45 l.147 */
const EFFETS_DE_LA_PAROLE: ReadonlySet<unknown> = new Set(['setFlag', 'poserEtat', 'setObjective', 'clearObjective', 'revelerLesObjectifs', 'poserAmbition', 'journal', 'document', 'revealClue', 'discreditClue', 'endDialogue']);

/** Le dialogue `d` tel qu'il se tient de loin : les réponses sans prix ni effet sur le lieu ; un nœud qui n'en garde aucune offre de se taire. */
function aDistance(d: Dialogue): Dialogue {
  return { ...d, nodes: d.nodes.map((n) => {
    const choix = n.choix.filter((c) => !c.price && opsRetenues(c.flow, (x) => typeof x.type === 'string' && !EFFETS_DE_LA_PAROLE.has(x.type)).next().done);
    return { ...n, choix: choix.length || !n.choix.length ? choix : [{ id: 'se-taire', label: t('dlg.seTaire') }] };
  }) };
}

/**
 * OUVRE une conversation : l'état de dialogue AVEC sa `session`. Couture UNIQUE de tous les ouvreurs
 * (capacité « parler » d'une entité, Effet `startDialogue`) — un ouvreur qui bâtirait l'objet à la
 * main naîtrait sans session, et ses tours se confondraient avec ceux de la visite précédente.
 *
 * L'id est DÉRIVÉ de l'ARCHIVE, sans aucun état de module : `1 + max(session archivée)`. Il survit
 * donc au rechargement (`dialogueHistory` voyage en save et en snapshot coop) là où un compteur
 * reparti à 1 après un F5 réattribuerait le numéro d'une conversation passée ; et la fenêtre
 * glissante `DIALOGUE_HISTORY_CAP` évince les PLUS VIEUX tours, jamais le max.
 *
 * Deux ouvertures SANS tour archivé entre elles rendent le même id — sans conséquence atteignable :
 * une conversation qu'on quitte sans répondre n'archive rien, donc rien ne porte cet id à la
 * relecture (épinglé par `dialogue.test.ts`).
 * `absent` : la scène d'un interlocuteur à qui l'on parle de loin (`aDistance`).
 */
export function ouvrirDialogue(
  etat: EtatDesConditions & Pick<Jeu, 'dialogueHistory'> & Partial<CatalogueDeLaPartie>,
  dialogue: Dialogue,
  speakerId?: string,
  absent?: string,
): EtatDialogue {
  const { noeud = dialogue.start } = dialogue.reprises?.find((r) => evalCondition(r.when, conditionCtxDe(etat), catalogueDu(etat))) ?? {};
  const session = etat.dialogueHistory.reduce((max, t) => Math.max(max, t.session), 0) + 1;
  return { dialogue: structuredClone(absent === undefined ? dialogue : aDistance(dialogue)), nodeId: noeud.id, ...(speakerId ? { speakerId } : {}), ...(absent === undefined ? {} : { absent }), session }; // #2097
}

/**
 * LA CONVERSATION RÉPOND-ELLE ? Prédicat NOMMÉ, UNIQUE, de toutes les portes par lesquelles une
 * réponse se choisit — le choix `dialogue.reponse`, donc aussi l'intent coop appliqué par l'hôte.
 * Trois termes, aucun recopié ailleurs :
 *  · une conversation est OUVERTE ;
 *  · CE siège décide pour le groupe (décision de groupe, #1262) ;
 *  · aucune surface ne tient la main (`surfaceTientLaMain`, l'arbitre) — la conversation est CE
 *    que le joueur a sous les yeux : la fenêtre de jet qu'une réponse à Test vient d'ouvrir, le
 *    marché qu'une réponse vient d'ouvrir, un écran plein la SUSPENDENT.
 */
export function conversationRepond(s: Jeu): s is Jeu & { dialogue: EtatDialogue } {
  return !!s.dialogue && ownsGroupDecision(s) && !surfaceTientLaMain(s);
}

/** Le Test qu'un flux de réponse DÉCLENCHE, en ids STABLES — `drCible` n'est porté que par un Test
 *  ÉTENDU (le DR CUMULÉ à atteindre, donnée du flux). */
export interface TestAnnonce {
  skill?: RefDesignee;
  characteristic?: CharKey;
  difficulty: Difficulty;
  drCible?: number;
  /** La seconde Compétence que lit le même dé (`FlowTest.combined`). LDB 12 l.202-208 */
  combined?: FlowTest['combined'];
  /** Les chances du plus apte d'obtenir ce qu'il demande, en pour cent, quand réussir n'y suffit pas ou n'y est pas nécessaire. */
  chances?: number;
  /** L'interlocuteur le jette (`FlowTest.interlocuteur`). ADE II 21 l.496 */
  interlocuteur?: true;
  /** Nul du groupe ne peut le tenter (`refusHorsDePortee`). */
  refus?: RaisonDuRefus;
}

/** Le refus du Test `test` que nul du groupe de `ctx` ne peut tenter, ni par sa Compétence ni par une autre voie ; `null` sinon, et pour
 *  le Test que jette l'interlocuteur ou l'équipage, le Test secret et celui de chacun. LDB 09 l.30 ; CRB 020 l.17 */
function refusHorsDePortee(test: FlowTest, ctx: ContexteDuTest): RaisonDuRefus | null {
  if (!test.skill || !ctx.groupe?.length || test.interlocuteur || test.tiers || test.crewTestType || test.secret || test.chacun) return null;
  const voies = voiesDuTestDeFlux(test, ctx.cc.monde?.savoirs() ?? []);
  return ctx.groupe.some((h) => voies.some((v) => peutTenter(h, v, catalogueDu(ctx))) && (!test.combined || peutTenter(h, test.combined, catalogueDu(ctx)))) ? null : refusPersonneNePeutTenter({ skill: test.skill });
}

/** Une réponse VISIBLE du nœud courant. */
export interface ReponseDeDialogue {
  /** Id STABLE de la réponse dans la DONNÉE (`DialogueChoice.id`) — la valeur du choix `dialogue.reponse`. */
  id: IdDeReponseDeDialogue;
  /** Rang 1..n dans la liste VISIBLE — le numéro affiché. */
  rang: number;
  label: string;
  icon?: IconId;
  /** Prix résolu de la réponse payante (affiché, et payé par le choix `dialogue.reponse`). */
  prix?: Money;
  /** Motif de refus affiché et appliqué par `dialogue.reponse`. */
  refus?: RaisonDuRefus;
  test?: TestAnnonce;
  /** Elle ouvre un combat sur-le-champ : ce qu'il vaut (`avisDeLaRencontreDeScene`), `null` sans adversaire en vue. */
  combat?: { avis: AvisDeCombat | null };
  /** Les gages d'une semaine de qui elle engage. */
  gages?: Money;
  /** Ce que le personnage sait d'avance de la réponse (`DialogueChoice.note`). */
  note?: string;
  /** Ce qu'un héros du groupe est, sait ou porte, et qui lui vaut la réponse (`titreDeLaCondition`). MyEdO/game#7827 */
  titre?: NomDeDonnee;
}

/** Les catalogues où une Condition reconnaît un héros par ce qu'il est ou ce qu'il sait. */
const RECONNU_PAR = { career: 'careers', species: 'species', skill: 'skills', talent: 'talents' } as const;

/** Le nom de la première chose que la Condition `when`, vraie, reconnaît à un héros : sa Carrière, son espèce, une
 *  Compétence ou un Talent ; `undefined` sans elle. PUR. MyEdO/game#7827 */
function titreDeLaCondition(when: Condition, ctx: ConditionCtx, cat: Catalogue): NomDeDonnee | undefined {
  if (when.kind === 'all' || when.kind === 'any') {
    for (const c of when.of) {
      const titre = evalCondition(c, ctx, cat) ? titreDeLaCondition(c, ctx, cat) : undefined;
      if (titre) return titre;
    }
    return undefined;
  }
  if (when.kind !== 'career' && when.kind !== 'species' && when.kind !== 'skill' && when.kind !== 'talent') return undefined;
  const nom = entreeDe(RECONNU_PAR[when.kind], when.id, cat)?.label;
  return nom === undefined ? undefined : dataLabel(nom);
}

/** La branche que la Condition de `flow` prend ; `undefined` quand elle attend un dé (`tiragesDuFlow`). PUR. */
function brancheConnue({ condition, alors, sinon }: Extract<Flow, { kind: 'si' }>, ctx: ConditionCtx, cat: Catalogue): Flow | undefined {
  const { definitions, nonLies } = tiragesDuFlow(condition);
  if (definitions.size || nonLies.length) return undefined;
  return evalCondition(condition, ctx, cat) ? alors : sinon;
}

/** La rencontre du combat que le Flow `flow` ouvre avant tout Test ou choix, par les branches que ses Conditions prennent ; `undefined` : aucun. PUR. */
function combatOuvert(flow: Flow, ctx: ConditionCtx, cat: Catalogue): string | undefined {
  if (flow.kind === 'effet') return flow.effet.type === 'startCombat' ? flow.effet.encounter.id : undefined;
  if (flow.kind === 'sequence') return flow.etapes.reduce<string | undefined>((trouve, e) => trouve ?? combatOuvert(e, ctx, cat), undefined);
  const branche = flow.kind === 'si' ? brancheConnue(flow, ctx, cat) : undefined;
  return branche && combatOuvert(branche, ctx, cat);
}

/** Les gages d'une semaine du personnage de la scène que le Flow `flow` engage (`engagerAGages`) ; `undefined` sans lui, ou venu pour sa part du butin. PUR. */
function gagesDeQuiEstEngage(s: Jeu, flow: Flow, cat: Catalogue): Money | undefined {
  if (flow.kind === 'sequence') return flow.etapes.reduce<Money | undefined>((gages, etape) => gages ?? gagesDeQuiEstEngage(s, etape, cat), undefined);
  if (flow.kind !== 'effet' || flow.effet.type !== 'engagerAGages' || flow.effet.personne === 'expert' || !('entite' in flow.effet.personne) || flow.effet.personne.sansGages) return undefined;
  const { id } = flow.effet.personne.entite;
  const personne = s.scene?.entities.find((x) => x.id === id);
  const engagement = personne && engagementDuPersonnage(personne, cat);
  return engagement ? gagesDeLEngagement(engagement, cat) : undefined;
}

/** L'offre d'établissement que la réponse `choix` prend (`DialogueChoice.offre`) ; `undefined` sans elle, ou hors de son lieu. */
const offreDeLaReponse = (s: Jeu, { offre }: DialogueChoice) =>
  offre && servicesDuLieu(s).find((x) => x.id === offre.etablissement.id)?.offres.find((o) => o.id === offre.offre);

// LDB 22 l.64 ; CRB 046 l.5, l.89
export function devisDeReponse(s: Jeu, choix: DialogueChoice): { prix?: PrixResolu; refus?: RaisonDuRefus } {
  if (choix.offre) {
    const offre = offreDeLaReponse(s, choix);
    const refus = refusDeLOffreDuService(s, choix.offre.etablissement.id, choix.offre.offre);
    return { ...(offre?.price ? { prix: prixHorsChoix(s, offre.price) } : {}), ...(refus ? { refus } : {}) };
  }
  if (!choix.price) return {};
  const nominal = prixHorsChoix(s, choix.price);
  const cuivre = toBrass(nominal.montant);
  const alimentPayant = choix.aliment && cuivre > 0;
  const facteur = alimentPayant ? facteurDuPrixDesAliments(s) : 1;
  const prix = facteur === 1 ? nominal : { ...nominal, montant: fromBrass(cuivre * facteur) };
  const refus = (alimentPayant ? refusDuPrixDesAliments(s) : null) ?? refusDuPrix(s, prix);
  return refus ? { prix, refus } : { prix };
}

/**
 * Les réponses VISIBLES du nœud courant, dans l'ordre de la donnée. Une réponse dont le `when` est
 * faux n'est pas rendue et ne consomme PAS de rang : le rang 3 est la 3ᵉ réponse À L'ÉCRAN.
 * Hors dialogue (ou sur un nœud introuvable) : aucune réponse.
 */
export function reponsesDuNoeud(s: Jeu & Partial<CatalogueDeLaPartie>): ReponseDeDialogue[] {
  const etat = s.dialogue;
  if (!etat) return [];
  const node = etat.dialogue.nodes.find((n) => n.id === etat.nodeId);
  if (!node) return [];
  const get = () => s;
  // Contexte de Condition de SCÈNE par la couture canonique (`bourseFlow.condCtx`) : la Condition
  // `money` y lit le total des bourses du groupe, comme les triggers et les `si` de scène.
  const cc = condCtx(get);
  const cat = catalogueDu(s);
  const out: ReponseDeDialogue[] = [];
  node.choix.forEach((c) => {
    if (c.when && !evalCondition(c.when, cc, cat)) return;
    const devis = devisDeReponse(s, c);
    const titre = c.when && titreDeLaCondition(c.when, cc, cat);
    const flow = c.flow ?? offreDeLaReponse(s, c)?.flow;
    const test = testAnnonce(flow, { cc, groupe: s.party, catalogue: cat });
    const combat = flow && combatOuvert(flow, cc, cat);
    const gages = c.flow && gagesDeQuiEstEngage(s, c.flow, cat);
    const refus = devis.refus ?? (c.flow ? refusDOuvrirLeFlow(s, c.flow) : null) ?? test?.refus ?? null;
    out.push({
      id: c.id,
      rang: out.length + 1,
      label: c.label,
      ...(c.icon ? { icon: c.icon } : {}),
      ...(devis.prix ? { prix: devis.prix.montant } : {}),
      ...(refus ? { refus } : {}),
      ...(test ? { test } : {}),
      ...(combat === undefined ? {} : { combat: { avis: avisDeLaRencontreDeScene(s, combat) } }),
      ...(gages ? { gages } : {}),
      ...(c.note === undefined ? {} : { note: c.note }),
      ...(titre ? { titre } : {}),
    });
  });
  return out;
}

/**
 * Le Test que CE flux déclenche, ou rien. Le parcours suit ce qui va RÉELLEMENT s'exécuter : une
 * `sequence` dans l'ordre, un `si` par la branche que sa Condition prend (`brancheConnue`), et il s'arrête au PREMIER jet
 * rencontré — c'est le seul que le joueur déclenche en choisissant la réponse (les branches
 * `reussite`/`echec` d'un `test` sont APRÈS le jet ; ce qu'elles contiennent n'est pas annoncé).
 * Un nœud `test` et un Test étendu s'annoncent par la décision de leur ouvreur (`resoudreFlowTest`, `engine/decisionDuTest`),
 * sur le contexte que l'ouvreur reçoit. Un `choix` est une DÉCISION, pas un jet.
 */
export function testAnnonce(flow: Flow | undefined, ctx: ContexteDuTest): TestAnnonce | undefined {
  if (!flow) return undefined;
  switch (flow.kind) {
    case 'sequence':
      return flow.etapes.reduce<TestAnnonce | undefined>((trouve, step) => trouve ?? testAnnonce(step, ctx), undefined);
    case 'si':
      return testAnnonce(brancheConnue(flow, ctx.cc, catalogueDu(ctx)), ctx);
    case 'test': {
      const decision = resoudreFlowTest(flow.test, ctx);
      if (!decision.joue) return undefined;
      const refus = refusHorsDePortee(flow.test, ctx);
      return { ...decision.sujet, difficulty: decision.difficulty, ...(flow.test.combined ? { combined: flow.test.combined } : {}), ...(flow.test.interlocuteur ? { interlocuteur: true } : {}), ...(refus ? { refus } : {}) };
    }
    case 'effet': {
      const e = flow.effet;
      if (e.type !== 'extendedTest') return undefined;
      const decision = resoudreFlowTest(e, ctx);
      return decision.joue ? { ...decision.sujet, difficulty: decision.difficulty, drCible: e.drCible } : undefined;
    }
    case 'choix':
    case 'repartition':
    case 'pourChaque':
    case 'quantite':
    case 'repeter':
      return undefined;
    default:
      return flow satisfies never;
  }
}

/**
 * Ce que la réponse ANNONCE, en clair : « Compétence — Difficulté », plus le DR CUMULÉ d'un Test ÉTENDU ou le jeteur
 * d'un Test que fait l'interlocuteur. Les ids
 * STABLES viennent du FLUX (`testAnnonce`) ; ici, et ici seulement, ils se résolvent en libellés au registre
 * (`testSkillLabel`, `libelleDeDifficulte`), pour l'hôte qui l'affiche (`hote/ecran/`) — un auteur n'écrit JAMAIS la
 * Compétence dans le libellé de sa réponse (garde `scripts/guards/lib/dialogueLabelTest.mjs`).
 */
export function libelleDuTestAnnonce(test: TestAnnonce, cat: Catalogue = catalogueDuProcessus()): string {
  const quoi = testSkillLabel(test, cat) ?? '';
  const diff = libelleDeDifficulte(test.difficulty, coeurDeLaPartie(cat));
  if (test.drCible != null) return t('dlg.testTagCumul', { quoi, diff, cumul: t('jet.compteDR', { n: test.drCible }) });
  return t(test.interlocuteur ? 'dlg.testTagInterlocuteur' : 'dlg.testTag', { quoi, diff });
}

/** Une réponse en vue : la réponse visible (son Test annoncé, `test`, son coût, son refus) et le geste qui la choisit. */
export interface ReponseEnVue extends ReponseDeDialogue {
  geste: { verbe: 'fenetreChoisir'; args: ['dialogue', 'reponse', IdDeReponseDeDialogue] };
}

/** La conversation en vue, pour un hôte qui la dessine. */
export interface ConversationEnVue {
  /** L'interlocuteur du nœud (`interlocuteur`) : son id d'entité et son nom ; `null` sans interlocuteur nommé. */
  orateur: { id: string; nom: string } | null;
  /** La réplique du nœud, en Markdown verbatim ; `null` sans réplique. */
  replique: string | null;
  /** Les nouvelles du monde qu'il raconte ensuite (`nouvellesDuMonde`), et ce dont il parle d'abord ; `null` : ce nœud n'en demande pas. */
  nouvelles: { sujet: SujetDeNouvelle; faits: Nouvelle[] } | null;
  reponses: ReponseEnVue[];
}

/** La scène où se tient l'interlocuteur : celle en jeu, ou celle d'où il répond à distance (`absent`). */
export const sceneDeLInterlocuteur = (s: Pick<Jeu, 'dialogue' | 'scene'>): Scene | null | undefined =>
  (s.dialogue?.absent === undefined ? s.scene : sceneAuteurDuRegistre(s.dialogue.absent));

/** L'entité qui parle au nœud courant : celle du nœud, à défaut celle de la conversation (`speakerEntity`) ;
 *  `undefined` hors dialogue ou sans interlocuteur. */
export function entiteInterlocutrice(s: Pick<Jeu, 'dialogue' | 'scene'>): SceneEntity | undefined {
  const etat = s.dialogue;
  const node = etat?.dialogue.nodes.find((n) => n.id === etat.nodeId);
  return etat && node ? speakerEntity(sceneDeLInterlocuteur(s)?.entities ?? [], node, etat) : undefined;
}

/** L'interlocuteur du nœud courant (`entiteInterlocutrice`), son id et son nom (`nomDEntite`), ou le héros du groupe que la
 *  conversation désigne ; `undefined` sans interlocuteur nommé. */
function interlocuteur(s: Jeu & Partial<CatalogueDeLaPartie>): { id: string; nom: string } | undefined {
  const locuteur = entiteInterlocutrice(s);
  const heros = locuteur ? undefined : s.party.find((h) => h.id === s.dialogue?.speakerId);
  if (heros) return { id: heros.id, nom: heros.label };
  const nom = locuteur && nomDEntite(locuteur, presetDuNarratif(s.campaignNarratif), sourceDeLaGraine, catalogueDu(s));
  return locuteur && nom ? { id: locuteur.id, nom } : undefined;
}

/** Le nom de l'interlocuteur du nœud courant (`interlocuteur`) ; `undefined` hors dialogue ou sans interlocuteur nommé. */
export const nomDeLInterlocuteur = (s: Jeu): string | undefined => interlocuteur(s)?.nom;

/** Ce que dit le nœud `node` de la conversation ouverte : sa réplique, ou, une fois qu'on y a répondu dans ce dialogue (`dialogueHistory`),
 *  celle qu'il garde pour la suite (`relu`). MyEdO/game#7967 */
export const repliqueDuNoeud = (s: Jeu, node: DialogueNode): string | undefined =>
  (node.relu !== undefined && s.dialogueHistory.some((x) => x.dialogueId === s.dialogue?.dialogue.id && x.nodeText === node.desc) ? node.relu : node.desc);

/** LA CONVERSATION EN VUE : l'interlocuteur et la réplique du nœud courant, et chaque réponse visible
 *  (`reponsesDuNoeud`) avec le geste qui la choisit. `null` hors dialogue. */
export function conversationEnVue(s: Jeu): ConversationEnVue | null {
  const etat = s.dialogue;
  const node = etat?.dialogue.nodes.find((n) => n.id === etat.nodeId);
  if (!etat || !node) return null;
  return {
    orateur: interlocuteur(s) ?? null,
    replique: repliqueDuNoeud(s, node) ?? null,
    nouvelles: node.nouvelles ? { sujet: node.nouvelles[0], faits: nouvellesDuMonde(s, node.nouvelles) } : null,
    reponses: reponsesDuNoeud(s).map((r) => ({ ...r, geste: { verbe: 'fenetreChoisir', args: ['dialogue', 'reponse', r.id] } })),
  };
}
