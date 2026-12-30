/** Marcher un flux : ses ops, ses participants, son argument. */
import { valeurDeLExemplaire } from './dice';
import { ARG_TEMPLATE, INDICE_TEMPLATE } from './indiceDeLInstance';
import type { ArbreDeFlow, FormesDeFlow } from '../data/schemas/grammaire/mecanique/fabrique';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { metalOuGemmeSchema } from '../data/schemas/grammaire/valeurs/armure';
import { idDeLieuSchema } from '../data/schemas/grammaire/lieu';
import { type Difficulty } from './types';
import { ciblePsy } from './psych/ciblage';
import { estNomDAttaqueGratuite } from './famillesDOps';
import { estAuDR, type DrsDuCtx } from './formule';
import { t } from '../i18n';
import type { Formula } from './ops/formules';
import { type Id } from '../data/schemas/grammaire/ref';
import { estObjet } from '../lib/objet.mjs';
import {
  type CheminDeFlow,
  conditionsDuNoeud,
  type EffectOp,
  EMPTY_FLOW,
  type Flow,
  flowPorteUneOp,
  type FlowTest,
  isEffectOp,
  isFlowNode,
  joueUneOpACrochet,
  opsDuSort,
  parOption,
  refuseLAdversaire,
  spellFlowFor,
  spellOps,
  spellOpsVisees,
  walkConditionLeaves,
  walkFlow,
} from './flowCore';
import { designeLArgument } from './conditionsDuFlux';

/** Le Flow d'un sort a-t-il quelque chose à jouer dans la passe du lanceur (`spellFlowFor`) : une op de sa cible `caster`, ou une
 *  répartition à effets propres ? */
export function aUnePasseDuLanceur<E = EffectOp>(flow: Flow<E> | undefined): boolean {
  const passe = spellFlowFor(flow, 'caster');
  return spellOps(passe, 'caster').length > 0 || !walkFlow(passe, (n) => (n.kind === 'repartition' ? 'stop' : undefined));
}

/** Celles de `spellOpsVisees` à la cible, hors des branches qu'aucun adversaire n'ouvre : une op hostile n'y rend pas le
 *  sort offensif. LDB 42 l.94 ; CRB 067 l.107. Celles que ses zones jouent sur qui les voit (`quiLaVoit`) en sont, sauf d'une zone qui
 *  trie qui elle gêne (`barriere`, `qui`). VDM 51 l.136 ; EDOC 103 l.64 */
export function opsContreUnAdversaire(flow: Flow | undefined): GameOp[] {
  if (!flow) return [];
  const ouvert = reecrireFlow(flow, (n) => (n.kind === 'si' && refuseLAdversaire(n.condition) ? n.sinon ?? EMPTY_FLOW : n));
  return [...spellOpsVisees(ouvert, 'target'), ...spellOps(ouvert, 'caster').flatMap((o) => (o.op === 'zone' && !o.barriere && !o.who ? opsContreUnAdversaire(o.quiLaVoit) : []))];
}

/** Les ops d'un sort au navire (feuilles `on: navire`), hors celles d'une option à source (`parmi`), que l'absence de navire ferme seule.
 *  MDG 50 l.55 ; HEPG 46 l.123 ; ISS 14 l.19 */
export const opsDuSortAuNavire = (flow: Flow | undefined): GameOp[] =>
  opsDuSort(flow && reecrireFlow(flow, (n) => (n.kind === 'choix' ? { ...n, options: n.options.filter((o) => !o.parmi) } : n)), 'navire', false);

/**
 * OPS CERTAINES d'un Flow (#1117) — la liste des `GameOp` qu'il appliquera À COUP SÛR, lue par le lancer d'un sort
 * pour dire un effet certain sans objet sur sa cible (`reussiteSansObjet`).
 *
 * FAIL-CLOSED : rend `undefined` dès qu'un nœud rend l'issue INCERTAINE — un `si` (la branche dépend d'une
 * Condition), un `test` imbriqué (un second jet), un `choix` (une décision à venir), ou une feuille qui n'est pas une
 * liste d'ops (transition, dialogue). Un Flow vide rend `[]` (« rien ne se produit »), qui est une réponse. PURE.
 *
 * PORTÉE de la certitude : elle est STRUCTURELLE — elle porte sur la FORME du Flow, jamais sur le contenu d'une op.
 * Une feuille du navire (`on: 'navire'`) n'y entre pas : la cible du sort n'est pas sa coque.
 * Une op dont l'effet est conditionné EN INTERNE (garde dans son propre payload) est rendue comme certaine : sa
 * certitude relève de son exécuteur, `applyOps`.
 */
export function certainFlowOps<E = EffectOp>(flow: Flow<E> | undefined): GameOp[] | undefined {
  if (!flow) return undefined;
  const out: GameOp[] = [];
  const complet = walkFlow(flow, (noeud) => {
    switch (noeud.kind) {
      case 'sequence': return;
      case 'effet':
        if (!isEffectOp(noeud.effet) || noeud.effet.on === 'navire') return 'stop';
        out.push(...noeud.effet.ops);
        return;
      case 'si':
      case 'test':
      case 'choix':
      case 'repartition':
      case 'pourChaque':
      case 'quantite':
      case 'repeter':
        return 'stop';
      default:
        noeud satisfies never;
        return 'stop';
    }
  });
  return complet ? out : undefined;
}

/** Un `si`, une option de `choix` ou une `repartition` du Flow lit-il, à quelque profondeur, la Condition de `kind` ? */
export function flowLitLaCondition<E = EffectOp>(flow: Flow<E>, kind: Condition['kind']): boolean {
  let lu = false;
  walkFlow(flow, (n) => {
    for (const condition of conditionsDuNoeud(n))
      walkConditionLeaves(condition, (c) => { lu ||= c.kind === kind; });
    return lu ? 'stop' : undefined;
  });
  return lu;
}

/** Le premier Test de `flow` que jette son auteur (`FlowTest.jeteur`). #7491 */
export function testDeLAuteur<E = EffectOp>(flow: Flow<E>): FlowTest | undefined {
  let test: FlowTest | undefined;
  walkFlow(flow, (n) => (n.kind === 'test' && n.test.jeteur ? (test = n.test, 'stop') : undefined));
  return test;
}

/** Le Flow porte-t-il un Test où son auteur jette, à la place de la cible ou contre elle ? TOS 28 l.107 */
export const flowOuJetteLAuteur = <E = EffectOp>(flow: Flow<E>): boolean =>
  !walkFlow(flow, (n) => (n.kind === 'test' && (n.test.jeteur || n.test.opposed) ? 'stop' : undefined));

/** Le Flow porte-t-il un Test que jette son auteur ? #7491 */
export const flowJeteParLAuteur = <E = EffectOp>(flow: Flow<E>): boolean => !!testDeLAuteur(flow);

/** Le Flow porte-t-il une op À CROCHET (`estNomDOpACrochet`, `engine/famillesDOps.ts`) ? Si oui, son exécution ne passe
 *  jamais par `runPureFlowLines`, qui l'avalerait : seul le walker de combat (`runCombatFlow` → `applyLeafOps`) a les
 *  crochets, rangées d'une table écrite sur place comprises (`joueUneOpACrochet`). Une famille n'admet ces ops qu'au
 *  régime de leur classe (`data/schemas/grammaire/mecanique/typesDesOps.ts`) ; `sauf` : celles que l'émetteur joue. #5676 */
export const flowHasImpureOp = <E = EffectOp>(flow: Flow<E>, sauf: readonly GameOp['op'][] = []): boolean => flowSeRejoue(flow) || flowPorteUneOp(flow, (o) => !sauf.includes(o.op) && joueUneOpACrochet(o));

/** Le Flow se rejoue-t-il, à quelque profondeur, contre chaque adversaire Engagé ou un nombre de fois ? Seul le walker de
 *  combat a la grille qui dit les premiers et le contexte du lancer qui chiffre le second. #7491 #6231 */
function flowSeRejoue<E>(flow: Flow<E>): boolean {
  return !walkFlow(flow, (n) => (n.kind === 'pourChaque' || n.kind === 'repeter' ? 'stop' : undefined));
}

/** Le Flow accorde-t-il une ATTAQUE GRATUITE (op `grantFreeAttack`, à quelque profondeur) ? Un tel Flow
 *  cible un TIERS (le chargeur/la victime) et exige le contexte `freeAttack` → il est joué par le
 *  résolveur d'attaques gratuites (`resolveFreeAttacks`), ou par la manœuvre qui l'accorde ; le dispatcher générique le
 *  saute sinon. `horsDeLaBrique` : ne lit que les frappes hors de tout `pourChaque`, contre la cible de l'effet. #7491 */
export function flowHasFreeAttack<E = EffectOp>(flow: Flow<E>, horsDeLaBrique = false): boolean {
  return !walkFlow(flow, (n) => (horsDeLaBrique && n.kind === 'pourChaque' ? 'ignorer'
    : n.kind === 'effet' && flowPorteUneOp(n, (o) => estNomDAttaqueGratuite(o.op)) ? 'stop' : undefined));
}

/** Genre du porteur d'une racine de Flow de scène — les portées de `Warning` de `validateScene`. */
export type GenreDeRacineDeFlow = 'trigger' | 'entity' | 'dialogue' | 'encounter';

/** Une racine de Flow d'une scène : l'arbre (non vérifié), son chemin depuis la scène, son porteur. */
export interface RacineDeFlow {
  readonly flow: unknown;
  readonly chemin: CheminDeFlow;
  readonly porteur: { readonly genre: GenreDeRacineDeFlow; readonly id: string };
}

const listeDe = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const objetDe = (v: unknown): Record<string, unknown> =>
  estObjet(v) ? v : {};
const idDe = (v: Record<string, unknown>): string => (typeof v.id === 'string' ? v.id : '?');

/**
 * Les RACINES de Flow authoré d'une scène, dans l'ordre du document : déclencheurs, actions d'entité
 * (`usable.actions`), choix de dialogue, `onVictory` et évènements de Round (`auRound`) de rencontre. Une racine absente n'est pas rendue.
 * Tolère un document brut (avant `normalizeScene`, collections optionnelles) ; la FORME de chaque
 * `flow` rendu n'est pas vérifiée. Les Flows PORTÉS par une feuille sont ceux de `carriedFlows`. PURE.
 */
export function racinesDeFlow(scene: unknown): RacineDeFlow[] {
  const sc = objetDe(scene);
  const out: RacineDeFlow[] = [];
  const pousse = (flow: unknown, chemin: CheminDeFlow, genre: GenreDeRacineDeFlow, id: string) => {
    if (flow !== undefined) out.push({ flow, chemin, porteur: { genre, id } });
  };
  listeDe(sc.triggers).forEach((t, i) => pousse(objetDe(t).flow, ['triggers', i, 'flow'], 'trigger', idDe(objetDe(t))));
  listeDe(sc.entities).forEach((e, i) =>
    listeDe(objetDe(objetDe(e).usable).actions).forEach((a, j) =>
      pousse(objetDe(a).flow, ['entities', i, 'usable', 'actions', j, 'flow'], 'entity', `${idDe(objetDe(e))}›${idDe(objetDe(a))}`),
    ),
  );
  listeDe(sc.dialogues).forEach((d, i) =>
    listeDe(objetDe(d).nodes).forEach((n, j) =>
      listeDe(objetDe(n).choix).forEach((c, k) =>
        pousse(objetDe(c).flow, ['dialogues', i, 'nodes', j, 'choix', k, 'flow'], 'dialogue', idDe(objetDe(d))),
      ),
    ),
  );
  listeDe(sc.encounters).forEach((e, i) => {
    pousse(objetDe(e).onVictory, ['encounters', i, 'onVictory'], 'encounter', idDe(objetDe(e)));
    listeDe(objetDe(e).auRound).forEach((x, j) => pousse(objetDe(x).flow, ['encounters', i, 'auRound', j, 'flow'], 'encounter', idDe(objetDe(e))));
  });
  return out;
}
/** La branche `flow` d'un Test que les héros `participants` ont jeté, chaque feuille `on:'participants'` cuite en une
 *  `sequence` d'une feuille `on:'heros'` par participant ; les branches d'un `test` imbriqué cuisent à leur propre
 *  résolution, sur leurs participants. Immuable. LDB 12 l.189, l.200 ; #4834 ; #6561 */
export function avecLesParticipants<E, T, C, D>(flow: ArbreDeFlow<E, T, C, D>, participants: readonly string[]): ArbreDeFlow<E, T, C, D> {
  switch (flow.kind) {
    case 'sequence': return { ...flow, etapes: flow.etapes.map((s) => avecLesParticipants(s, participants)) };
    case 'si': return { ...flow, alors: avecLesParticipants(flow.alors, participants), ...(flow.sinon ? { sinon: avecLesParticipants(flow.sinon, participants) } : {}) };
    case 'choix': return parOption(flow, (f) => avecLesParticipants(f, participants));
    case 'repartition': return flow.effects ? { ...flow, effects: avecLesParticipants(flow.effects, participants) } : flow;
    case 'pourChaque':
    case 'repeter': return { ...flow, faire: avecLesParticipants(flow.faire, participants) };
    case 'quantite': return { ...flow, puis: avecLesParticipants(flow.puis, participants) };
    case 'test': return flow;
    case 'effet': {
      const { effet } = flow;
      return isEffectOp(effet) && effet.on === 'participants'
        ? { kind: 'sequence', etapes: participants.map((heroId) => ({ ...flow, effet: { ...effet, on: 'heros', heroId } })) }
        : flow;
    }
  }
}

/** Les chemins des feuilles `on:'participants'` de `flow` qu'aucun Test à jeteur unique ne porte : le nœud `test` le
 *  plus proche au-dessus d'elles manque, ou c'est un Test d'équipage (`crewTestType`, N marins) ou un Test que chaque
 *  héros fait (`chacun`, N héros). #4834 ; EDOC 054 l.48 */
export function participantsHorsDeLeurTest<E, T extends { crewTestType?: unknown; chacun?: unknown }, C, D>(
  flow: ArbreDeFlow<E, T, C, D>,
  chemin: CheminDeFlow = [],
  sousSonTest = false,
): CheminDeFlow[] {
  const dans = (f: ArbreDeFlow<E, T, C, D> | undefined, cle: string | CheminDeFlow, sous = sousSonTest): CheminDeFlow[] =>
    f ? participantsHorsDeLeurTest(f, chemin.concat(cle), sous) : [];
  switch (flow.kind) {
    case 'sequence': return flow.etapes.flatMap((s, i) => participantsHorsDeLeurTest(s, [...chemin, 'etapes', i], sousSonTest));
    case 'si': return [...dans(flow.alors, 'alors'), ...dans(flow.sinon, 'sinon')];
    case 'choix': return flow.options.flatMap((o, i) => dans(o.flow, ['options', i, 'flow']));
    case 'repartition': return dans(flow.effects, 'effects');
    case 'pourChaque':
    case 'repeter': return dans(flow.faire, 'faire');
    case 'quantite': return dans(flow.puis, 'puis');
    case 'test': {
      const unique = flow.test.crewTestType === undefined && !flow.test.chacun;
      return [...dans(flow.reussite, 'reussite', unique), ...dans(flow.echec, 'echec', unique)];
    }
    case 'effet': return !sousSonTest && isEffectOp(flow.effet) && flow.effet.on === 'participants' ? [chemin] : [];
  }
}

/** RÉÉCRITURE d'un Flow, des feuilles vers la racine : `f` reçoit chaque nœud, ses branches déjà réécrites.
 *  Immuable (copie). */
export function reecrireFlow<E, T, C, D, N extends FormesDeFlow>(
  flow: ArbreDeFlow<E, T, C, D, N>,
  f: (node: ArbreDeFlow<E, T, C, D, N>) => ArbreDeFlow<E, T, C, D, N>,
): ArbreDeFlow<E, T, C, D, N>;
/** RÉÉCRITURE d'un Flow aux formes de nœud communes. */
export function reecrireFlow<E, T, C, D>(
  flow: ArbreDeFlow<E, T, C, D>,
  f: (node: ArbreDeFlow<E, T, C, D>) => ArbreDeFlow<E, T, C, D>,
): ArbreDeFlow<E, T, C, D> {
  switch (flow.kind) {
    case 'sequence': return f({ ...flow, etapes: flow.etapes.map((s) => reecrireFlow(s, f)) });
    case 'si': return f({ ...flow, alors: reecrireFlow(flow.alors, f), ...(flow.sinon ? { sinon: reecrireFlow(flow.sinon, f) } : {}) });
    case 'test': return f({ ...flow, reussite: reecrireFlow(flow.reussite, f), echec: reecrireFlow(flow.echec, f) });
    case 'choix': return f(parOption(flow, (n) => reecrireFlow(n, f)));
    case 'repartition': return f(flow.effects ? { ...flow, effects: reecrireFlow(flow.effects, f) } : flow);
    case 'pourChaque':
    case 'repeter': return f({ ...flow, faire: reecrireFlow(flow.faire, f) });
    case 'quantite': return f({ ...flow, puis: reecrireFlow(flow.puis, f) });
    case 'effet': return f(flow);
  }
}

/** Les ops des feuilles EffectOp d'un Flow, réécrites par `f` ; une op rendue `null` tombe, une liste prend
 *  sa place. Immuable. */
export function reecrireLesOps<E = EffectOp>(flow: Flow<E>, f: (op: GameOp) => GameOp | GameOp[] | null): Flow<E> {
  return reecrireFlow(flow, (n) => (n.kind === 'effet' && isEffectOp(n.effet)
    ? { ...n, effet: { ...n.effet, ops: n.effet.ops.flatMap((o) => f(o) ?? []) } }
    : n));
}

/** Le paramètre d'INSTANCE d'une entité porteuse que lisent ses gabarits : son argument (`ARG_TEMPLATE`), son Indice
 *  (`INDICE_TEMPLATE`), le Trait posé que son option propose et la Difficulté que son porteur résout pour son argument (`argDifficulty`). */
export interface ArgumentDInstance {
  readonly arg?: string;
  readonly valeur?: number;
  readonly difficulty?: Difficulty;
  /** Le Domaine de Magie que désigne l'argument (Condition `domaineDeLObjet`), `undefined` sans Domaine. */
  readonly domaine?: string;
  /** L'objet porteur (`uid`), dont un dé tiré une fois pour toutes garde sa valeur (`fouleComptee.count`). TT 11 l.112 */
  readonly exemplaire?: string;
}

/** L'op `op` paramétrée par l'instance : chaque gabarit reçoit l'argument ou l'Indice, un État `argDifficulty` la
 *  Difficulté résolue ; `null` quand un gabarit requis reste sans valeur. Immuable. LDB 85 l.423-425 ; VDM 73 l.11 */
export function opAvecLArgument<O extends GameOp>(op: O, instance: ArgumentDInstance): O | null;
export function opAvecLArgument(op: GameOp, instance: ArgumentDInstance): GameOp | null {
  const { arg, valeur, difficulty: difficulte } = instance;
  const remplir = <I extends string>(ids: readonly I[]): I[] => ids.flatMap((id) => (id !== ARG_TEMPLATE ? [id] : arg === undefined ? [] : [arg as I]));
  if (op.op === 'condition' && Object.is(op.escapeStrength, INDICE_TEMPLATE)) {
    return valeur === undefined ? null : opAvecLArgument({ ...op, escapeStrength: valeur }, instance);
  }
  if (op.op === 'condition' && op.argDifficulty) {
    const pose = { ...op };
    delete pose.argDifficulty;
    return difficulte ? { ...pose, difficulty: difficulte } : pose;
  }
  if (op.op === 'grantTrait' && op.indice) {
    if (valeur === undefined) return null;
    const { indice: _gabarit, ...octroi } = op;
    return { ...octroi, trait: { ...op.trait, value: valeur } };
  }
  if (op.op === 'exposeDisease' && 'id' in op.disease && designeLArgument(op.disease)) {
    return arg === undefined ? null : { ...op, disease: { id: arg } };
  }
  if ((op.op === 'multiplieLesBlessures' || op.op === 'confereDesQualites' || op.op === 'avantageCompte' || op.op === 'weaponDamageMod' || op.op === 'weaponRollMod') && typeof op.envers === 'object' && designeLArgument(op.envers)) {
    return arg === undefined ? null : { ...op, envers: { id: arg } };
  }
  if (op.op === 'suppressSymptom' && designeLArgument(op.symptom)) {
    return arg === undefined ? null : { ...op, symptom: { id: arg } };
  }
  if ((op.op === 'effetDurable' || (op.op === 'leverLEffetDurable' && op.effet)) && op.groupe && designeLArgument(op.groupe)) {
    return arg === undefined ? null : { ...op, groupe: { id: arg } };
  }
  if (op.op === 'leverLEffetDurable' && op.origine && designeLArgument(op.origine)) {
    return arg === undefined ? null : { ...op, origine: { id: arg } };
  }
  if (op.op === 'mitigateIncoming' && op.mode === 'diviser' && designeLArgument(op.groupe)) {
    return arg === undefined ? null : { ...op, groupe: { id: arg } };
  }
  if ('when' in op && typeof op.when === 'object' && attendSonArgument(op.when)) return arg === undefined ? null : { ...op, when: conditionRemplie(op.when, arg) } as GameOp;
  if (op.op === 'castingNumberMod' && op.modificateur.scope?.domains?.includes(ARG_TEMPLATE)) {
    if (arg === undefined) return null;
    return { ...op, modificateur: { ...op.modificateur, scope: { ...op.modificateur.scope, domains: op.modificateur.scope.domains.map((d) => (d === ARG_TEMPLATE ? arg : d)) } } };
  }
  if (op.op === 'fouleComptee' && instance.exemplaire !== undefined && typeof op.count === 'object' && 'dice' in op.count && !estAuDR(op.count.dice)) {
    return { ...op, count: valeurDeLExemplaire(op.count.dice, instance.exemplaire) };
  }
  if (op.op === 'aura' && op.groupes?.includes(ARG_TEMPLATE)) {
    return arg === undefined ? null : { ...op, groupes: op.groupes.map((g) => (g === ARG_TEMPLATE ? arg as Id<'groupe'> : g)) };
  }
  if (op.op === 'sentinelle' && op.metalOuGemme === ARG_TEMPLATE) return arg === undefined ? null : { ...op, metalOuGemme: metalOuGemmeSchema.parse(arg) };
  if (op.op === 'aura' && op.passive.some((p) => p.op === 'sentinelle' && p.metalOuGemme === ARG_TEMPLATE)) {
    return arg === undefined ? null : { ...op, passive: op.passive.map((p) => (p.op === 'sentinelle' ? opAvecLArgument(p, instance) as typeof p : p)) };
  }
  if (op.op === 'freeReroll' && op.skills?.includes(ARG_TEMPLATE)) return arg === undefined ? null : { ...op, skills: remplir(op.skills) };
  if (op.op === 'deplacerCompagnie' && op.vers === ARG_TEMPLATE) return arg === undefined ? op : { ...op, vers: { lieu: { id: idDeLieuSchema.parse(arg) } } };
  if (op.op === 'aura' && op.objet === ARG_TEMPLATE && arg !== undefined) {
    return { ...op, objet: arg, passive: op.passive.map((p) => (p.op === 'effetsDeclenches' ? opAvecLArgument(p, instance) as typeof p : p)) };
  }
  if (op.op === 'rollTable' && op.table && op.rangee === ARG_TEMPLATE) return arg === undefined ? op : { ...op, rangee: arg };
  if ('objet' in op && op.objet === ARG_TEMPLATE) return arg === undefined ? op : { ...op, objet: arg } as GameOp;
  if (op.op === 'effetsDeclenches' && arg !== undefined) return { ...op, effects: op.effects.map((e) => ({ ...e, flow: avecLArgument(e.flow, instance) })) } as GameOp;
  if (op.op === 'giveTrapping' && op.aChoisir && arg !== undefined) {
    const { aChoisir: _choisi, ...don } = op;
    return { ...don, objet: { id: arg } };
  }
  if ((op.op === 'reveler' || op.op === 'detourneDeLAuteur' || (op.op === 'tourImpose' && op.geste === 'attaquer')) && op.connu === ARG_TEMPLATE) return arg === undefined ? op : { ...op, connu: arg };
  if (op.op === 'augmentWeapon' && attendUnArgument(op)) {
    return { ...op, ...(op.addQualities ? { addQualities: remplir(op.addQualities) } : {}), ...(op.removeQualities ? { removeQualities: remplir(op.removeQualities) } : {}) };
  }
  if (op.op === 'testMod' && attendUnArgument(op)) {
    if (arg === undefined) return null;
    return { ...op, ...(op.skills ? { skills: remplir(op.skills.map((r) => r.id)).map((id) => ({ id })) } : {}), ...(op.domains ? { domains: remplir(op.domains) } : {}) };
  }
  if (op.op === 'grantTalent' && op.talent.choix === true && arg !== undefined) {
    const { envers, ...octroi } = op;
    return { ...octroi, talent: { id: op.talent.id, spec: envers ? ciblePsy.individu(arg) : arg } };
  }
  if (op.op === 'topUpAdvantage' && Object.is(op.amount, INDICE_TEMPLATE)) {
    return valeur === undefined ? null : { ...op, amount: valeur };
  }
  return op;
}

/** La Condition `cond`, ses `domaineDeLObjet` tranchées sur le Domaine de l'instance. Immuable. */
function conditionAvecLeDomaine(cond: Condition, domaine: string | undefined): Condition {
  switch (cond.kind) {
    case 'all': case 'any': return { ...cond, of: cond.of.map((c) => conditionAvecLeDomaine(c, domaine)) };
    case 'not': return { ...cond, of: conditionAvecLeDomaine(cond.of, domaine) };
    case 'domaineDeLObjet': return domaine !== undefined && cond.parmi.some((d) => d === domaine) ? { kind: 'always' } : { kind: 'not', of: { kind: 'always' } };
    default: return cond;
  }
}

/** La Condition `cond` attend-elle l'argument d'une option : le Talent de `has` à la spécialisation au choix, le Groupe d'un effet durable, l'interlocuteur ou l'objet posé que désigne `ARG_TEMPLATE` ? LDB 43 l.200 ; VDM 51 l.296 */
function attendSonArgument(cond: Condition): boolean {
  let attend = false;
  walkConditionLeaves(cond, (c) => { attend ||= (c.kind === 'has' && c.what === 'talent' && c.ref.choix !== undefined) || (c.kind === 'interlocuteur' && c.cibleDuSort === ARG_TEMPLATE) || (c.kind === 'has' && c.what === 'effet' && !!c.groupe && designeLArgument(c.groupe)) || (c.kind === 'eclairage' && c.objet === ARG_TEMPLATE); });
  return attend;
}

/** L'op attend-elle l'argument d'une option : le gabarit `ARG_TEMPLATE`, ou la spécialisation au choix d'un Talent ? */
export const attendUnArgument = (op: GameOp): boolean =>
  ('when' in op && typeof op.when === 'object' && attendSonArgument(op.when)) || ('objet' in op && op.objet === ARG_TEMPLATE) || (op.op === 'freeReroll' ? !!op.skills?.includes(ARG_TEMPLATE)
      : op.op === 'augmentWeapon' ? [op.addQualities, op.removeQualities].some((ids) => ids?.includes(ARG_TEMPLATE))
      : op.op === 'reveler' || op.op === 'detourneDeLAuteur' || (op.op === 'tourImpose' && op.geste === 'attaquer') ? op.connu === ARG_TEMPLATE
      : op.op === 'testMod' ? !!op.skills?.some(designeLArgument) || !!op.domains?.includes(ARG_TEMPLATE)
      : op.op === 'giveTrapping' ? op.aChoisir === true
        : op.op === 'grantTalent' && op.talent.choix === true);

/** Une Condition du nœud `n` attend-elle l'argument d'une option (`attendSonArgument`) ? */
export const conditionAttendUnArgument = <E>(n: Flow<E>): boolean => conditionsDuNoeud(n).some(attendSonArgument);

/** La Condition `c`, son argument (`attendSonArgument`) rempli par `arg`. Immuable. */
export function conditionRemplie(c: Condition, arg: string): Condition {
  switch (c.kind) {
    case 'all': case 'any': return { ...c, of: c.of.map((x) => conditionRemplie(x, arg)) };
    case 'not': return { ...c, of: conditionRemplie(c.of, arg) };
    case 'has':
      if (c.what === 'effet' && c.groupe && designeLArgument(c.groupe)) return { ...c, groupe: { id: arg } };
      return c.what === 'talent' && c.ref.choix === true ? { ...c, ref: { id: c.ref.id, spec: arg } } : c;
    case 'interlocuteur': return c.cibleDuSort === ARG_TEMPLATE ? { ...c, cibleDuSort: arg } : c;
    case 'eclairage': return c.objet === ARG_TEMPLATE ? { ...c, objet: arg } : c;
    default: return c;
  }
}

/** Le Flow `flow` paramétré par l'instance `p` : chaque gabarit d'op ou de Condition reçoit l'argument ou l'Indice de l'instance, chaque
 *  Test et État `argDifficulty` la Difficulté résolue, chaque Test `argGroup` le Groupe qui le tente ; un gabarit de champ requis sans sa valeur omet son op. Immuable.
 *  LDB 85 l.423-425 ; AA 49 l.11 ; CRB 097 l.37 ; ADE II 21 l.243, l.265 */
export function avecLArgument<E = EffectOp>(flow: Flow<E>, instance: ArgumentDInstance): Flow<E> {
  const { arg, valeur, difficulty: difficulte, domaine } = instance;
  const visit = (f: Flow<E>): Flow<E> => {
    if (f.kind === 'test') {
      const parDifficulte = f.test.argDifficulty && difficulte ? { difficulty: difficulte } : undefined;
      const parGroupe = f.test.argGroup && arg !== undefined ? { onlyGroups: [arg as Id<'groupe'>] } : undefined;
      return parDifficulte || parGroupe ? { ...f, test: { ...f.test, ...parDifficulte, ...parGroupe } } : f;
    }
    if (f.kind === 'si') return { ...f, condition: conditionAvecLeDomaine(arg === undefined ? f.condition : conditionRemplie(f.condition, arg), domaine) };
    if (f.kind === 'repartition') return arg === undefined || !f.parmi ? f : { ...f, parmi: conditionRemplie(f.parmi, arg) };
    if (f.kind === 'choix') return { ...f, options: f.options.map((o) => ({
      ...o,
      ...(valeur !== undefined && o.cout?.points === INDICE_TEMPLATE ? { cout: { ...o.cout, points: valeur } } : {}),
      ...(arg !== undefined && o.when ? { when: conditionRemplie(o.when, arg) } : {}),
    })) };
    return f;
  };
  return reecrireLesOps(reecrireFlow(flow, visit), (op) => opAvecLArgument(op, instance));
}

/** `v` est-il un nœud `quantite`, dont `tire` nomme la valeur choisie ? */
const estUneQuantite = (v: object): v is Extract<Flow, { kind: 'quantite' }> => 'kind' in v && v.kind === 'quantite' && isFlowNode(v);

/** Le corps d'un nœud `repeter`, qui tire ses valeurs liées à chaque passage (`passagesDuFlow`) ; `undefined` ailleurs. */
const corpsRepete = (o: unknown): unknown => (isFlowNode(o) && o.kind === 'repeter' ? o.faire : undefined);

/** Les valeurs LIÉES d'un Flow (`TermeLie`, `engine/ops/formules.ts`) : leurs définitions `{tire, de}` par nom, et les
 *  noms relus `{tire}` sans définition ; un nœud `quantite` définit son nom dans son `puis`, lié quand le Flow l'atteint. Une
 *  définition en double lève ; celles du corps d'un `repeter` sont à ses passages. PUR. */
export function tiragesDuFlow(flow: unknown): { definitions: Map<string, Formula>; nonLies: string[] } {
  const definitions = new Map<string, Formula>();
  const lus = new Set<string>();
  const desPassages = new Set<string>();
  const enDouble = (nom: string): never => { throw new Error(`#1652 — valeur liée « ${nom} » définie deux fois dans le même Flow.`); };
  const visiter = (v: unknown, choisies: readonly string[]): void => {
    if (Array.isArray(v)) { v.forEach((x) => visiter(x, choisies)); return; }
    if (!v || typeof v !== 'object') return;
    if (estUneQuantite(v)) {
      if (choisies.includes(v.tire)) enDouble(v.tire);
      [v.min, v.max, v.defaut].forEach((x) => visiter(x, choisies));
      visiter(v.puis, [...choisies, v.tire]);
      return;
    }
    const o = v as Record<string, unknown>;
    if (typeof o.tire === 'string') {
      if (o.de === undefined) { if (!choisies.includes(o.tire)) lus.add(o.tire); return; }
      if (definitions.has(o.tire) || choisies.includes(o.tire)) enDouble(o.tire);
      definitions.set(o.tire, o.de as Formula);
      return;
    }
    const corps = corpsRepete(o);
    if (corps !== undefined) {
      const passage = tiragesDuFlow(corps);
      passage.nonLies.forEach((n) => lus.add(n));
      passage.definitions.forEach((_de, n) => desPassages.add(n));
      return;
    }
    Object.values(o).forEach((x) => visiter(x, choisies));
  };
  visiter(flow, []);
  for (const n of desPassages) if (definitions.has(n)) throw new Error(`#1652 — valeur liée « ${n} » définie deux fois dans le même Flow.`);
  return { definitions, nonLies: [...lus].filter((n) => !definitions.has(n)) };
}

/** LIE les valeurs tirées d'un Flow : chaque définition `{tire, de}` vaut `valeurDe(de, nom)`, demandée UNE fois et
 *  dans l'ordre du document, puis chaque `{tire}` (définition ou relecture) devient sa valeur.
 *  Un Flow sans valeur liée ressort tel quel ; une relecture sans définition lève. Immuable. MDG 79 l.164 */
export function lierLesTirages<F>(flow: F, valeurDe: (de: Formula, nom: string) => Formula): F {
  const { definitions, nonLies } = tiragesDuFlow(flow);
  if (nonLies.length) throw new Error(`#1652 — valeur(s) liée(s) relue(s) sans définition dans le Flow : ${nonLies.join(', ')}.`);
  if (!definitions.size) return flow;
  const valeurs = new Map([...definitions].map(([nom, de]) => [nom, valeurDe(de, nom)]));
  const lier = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(lier);
    if (!v || typeof v !== 'object') return v;
    const o = v as Record<string, unknown>;
    if (typeof o.tire === 'string' && !estUneQuantite(v)) {
      const valeur = valeurs.get(o.tire);
      return typeof valeur === 'number' ? valeur * (typeof o.facteur === 'number' ? o.facteur : 1) : valeur ?? v;
    }
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, lier(x)]));
  };
  return lier(flow) as F;
}

/** Les passages d'un nœud `repeter`, au plus : ceux qu'il écrit en nombre comme ceux que sa formule rend. #6231 */
export const PASSAGES_AU_PLUS = 20;

/** Les `fois` passages du nœud `repeter`, en Flows ordinaires joués l'un après l'autre : chacun tire ses valeurs liées sous
 *  un nom à lui, et l'invite de ses choix dit son rang. PURE. #6231 */
export function passagesDuFlow<E, T, C, D, N extends FormesDeFlow>({ faire }: { faire: ArbreDeFlow<E, T, C, D, N> }, fois: number): ArbreDeFlow<E, T, C, D, N>[] {
  const total = Math.min(PASSAGES_AU_PLUS, Math.max(0, Math.trunc(fois)));
  const { definitions } = tiragesDuFlow(faire);
  return Array.from({ length: total }, (_, i) => {
    const renommer = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(renommer);
      if (!v || typeof v !== 'object') return v;
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, k === 'tire' && typeof x === 'string' && definitions.has(x) ? `${x}#${i + 1}` : renommer(x)]));
    };
    const passage = renommer(faire) as ArbreDeFlow<E, T, C, D, N>;
    return total === 1 ? passage : reecrireFlow(passage, (n) => (n.kind === 'choix' ? { ...n, invite: t('flow.passage', { invite: (n as unknown as { invite: string }).invite, n: i + 1, total }) } : n));
  });
}

/** Le DR qui bat un Test d'Incantation à `dr` DR. CRB 071 l.527, l.565-571 */
export const drQuiBatLIncantation = (dr: number): number => dr + 1;

/** Le Test `ft` au DR qui bat l'Incantation de `drDIncantation` DR quand il s'y oppose (`contre`). CRB 071 l.527 */
export const contreLIncantation = (ft: FlowTest, { drDIncantation: dr }: Pick<DrsDuCtx, 'drDIncantation'> = {}): FlowTest =>
  (ft.contre && dr !== undefined ? { ...ft, drRequis: drQuiBatLIncantation(dr) } : ft);
