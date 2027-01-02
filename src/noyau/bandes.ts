/** Les BANDES : une étape, une rangée par porteur, et la voie que chacun y choisit. */
import type { IconId } from '../data/schemas/icons';
import type { Get } from './flowTypes';
import type { Combatant, Difficulty, ContexteDeTest } from '../engine/types';
import type { CascadeStep, BatchParticipant, PendingCascade } from './pendings/cascade';
import type { JetDuGroupe } from './pendings/test';
import type { BuiltCascadeStep } from './stepBrand';
import type { PlayerText } from '../i18n/playerText';
import { designeDuSujet, designeGaranti, type RollLineSpec } from './ligneDeJet';
import { type GenreDeCascade } from './tablesPosees';
import {
  type CadreDuTest,
  cibleBrute,
  evaluateTest,
  isDoubleRoll,
  type JetPose,
  type TestResult,
  cibleMesuree,
  refusSansJet,
  type CibleMesuree,
} from '../engine/tests';
import { garanti } from '../lib/garanti';
import type { IdDeVoie } from './designations';
import { peutTenter, refusNePeutTenter, type VoieDuTest, contexteDuSujet } from '../engine/skills';
import { porteurParId } from './monde/combatants';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import type { MenaceId } from '../engine/menace';
import { type BandLigne, type LigneMonde, type PorteurDuMonde, refusePorte, refusSansSujet, type RollAggregate, rollStep, type StakeRef } from './jetMonte';
import {
  avecLaLigneDe,
  bandeDuTestEtendu,
  candidatsDuTest,
  composerLeJet,
  type GroupeDuTest,
  type LigneDuGroupe,
  ligneReportee,
  rangeesDuTestEtendu,
} from './jetDeGroupe';
import { surfaceRow } from './surfaceDesJets';
import { type CascadeStepMeta } from './pendings/metaDEtape';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Qui a déclaré une bande annulable (`CascadeStep.annulable`). */
export type BandeAnnulable = NonNullable<CascadeStep['annulable']> & { par: string };

/** DÉCLARATION d'une bande : ce que l'appelant sait de la SITUATION (l'entrée de règle mise en jeu).
 *  La POSSESSION (`groupOwner`) n'y est pas — c'est `bandStep` qui la pose. */
export interface BandSpec extends Pick<CascadeStep, 'aLaMain' | 'candidats' | 'decideur'> {
  /** Une bande annulable nomme qui l'a déclarée (`CascadeStep.annulable`). */
  annulable?: BandeAnnulable;
  /** Id de l'étape. Dédoublé en `#n` par `bandStepId` quand la même clé revient dans une séquence. */
  id: string;
  kind: GenreDeCascade;
  /** Intitulé de la SITUATION. Absent : l'étape n'en porte pas, et la fenêtre qui l'accueille prend
   *  son repli (`cascade.ts` : « Conséquences »). Une chaîne VIDE, elle, s'affiche vide. */
  label?: PlayerText;
  icon?: IconId;
  /** Défaut `'none'` : les rangées d'une bande sont des jets INDÉPENDANTS (#351). */
  aggregate?: RollAggregate;
  stake: StakeRef;
  menace?: MenaceId;
  /** CHARGES d'applier — l'entrée de règle affrontée (type, source, cible, Indice) dont chaque rangée
   *  joue le Test : « Psychologie de combat » (`combat/`) et « Psychologie de rencontre »
   *  (`encounterPsychFlow`). Recopiées telles quelles — une charge n'est pas une forme : elle ne rend
   *  rien et ne change pas l'interaction de la bande, elle est ce que l'applier LIT pour chaque rangée
   *  résolue. */
  psychologieDeCombat?: CascadeStep['psychologieDeCombat'];
  psychologieDeRencontre?: CascadeStep['psychologieDeRencontre'];
  /** Contexte du Test des rangées (`CascadeStepCore.contexte`), porté par chacune qui n'en dit pas un autre. */
  contexte?: ContexteDeTest;
  /** Le DR exigé du Test des rangées (`CascadeStepCore.requireSL`). */
  requireSL?: number;
  /** Les dés se lancent à la naissance de la bande, qui que soit le siège de chaque rangée. */
  dOffice?: boolean;
  meta?: CascadeStepMeta;
}

/**
 * CONSTRUCTEUR DE BANDE (#1262) — UNE fenêtre, une RANGÉE par porteur, et la POSSESSION posée ICI.
 *
 * L'arbitre (`modalArbiter`, entrée `cascade`) prend l'owner de l'étape : `'*'` si `groupOwner`, sinon
 * son `actorId`, sinon `undefined` — et `undefined` rend la fenêtre au SIÈGE DU MONDE SEUL
 * (`sieges.siegeDe`). Une bande doit donc TOUJOURS dire à qui elle appartient :
 *  - plus d'UN porteur (seul cas où plus d'un siège peut être concerné) → `groupOwner` ;
 *  - un SEUL porteur → `actorId` = ce porteur (une bande d'un seul porteur EST son porteur) ; sans
 *    lui, le siège qui possède ce porteur ne voit jamais la fenêtre où se tient sa rangée.
 * L'influence reste routée rangée par rangée (`netOwnership.seatInfluences`) : un siège ne dépense
 * jamais les ressources d'autrui, même sous owner `'*'`.
 *
 * `groupOwner` ne se DÉCLARE que sur un moment PARTAGÉ, une incantation (`incantationStep`) ou un dé (`dieStep`) ; partout ailleurs il
 * se DÉDUIT des rangées, ici.
 *
 * `undefined` sans rangée : il n'y a pas de fenêtre à ouvrir sur zéro jet.
 */
export function bandStep(spec: BandSpec, rows: readonly BatchParticipant[]): BuiltCascadeStep | undefined {
  if (!rows.length) return undefined;
  const porteurs = new Set(rows.map((r) => r.id));
  return {
    id: spec.id,
    kind: spec.kind,
    ...(spec.label !== undefined ? { label: spec.label } : {}),
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(porteurs.size > 1 ? { groupOwner: true } : { actorId: rows[0].id }),
    aggregate: spec.aggregate ?? 'none',
    participants: rows.map((r) => temoinSiSansJet(spec.contexte && !r.contexte ? { ...r, contexte: spec.contexte } : r)),
    stake: spec.stake,
    ...(spec.menace ? { menace: spec.menace } : {}),
    ...(spec.psychologieDeCombat ? { psychologieDeCombat: spec.psychologieDeCombat } : {}),
    ...(spec.psychologieDeRencontre ? { psychologieDeRencontre: spec.psychologieDeRencontre } : {}),
    ...(spec.contexte ? { contexte: spec.contexte } : {}),
    ...(spec.requireSL ? { requireSL: spec.requireSL } : {}),
    ...(spec.annulable ? { annulable: spec.annulable } : {}),
    ...(spec.aLaMain ? { aLaMain: spec.aLaMain } : {}),
    ...(spec.candidats ? { candidats: spec.candidats } : {}),
    ...(spec.decideur ? { decideur: spec.decideur } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `bandStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** Une rangée née RÉSOLUE sans dé (ligne non tentable, `ligneSansJet`) est un TÉMOIN : ni Lancer ni
 *  influence. Source UNIQUE de « non tentable ⇒ témoin » (bandes du seam, Test d'équipage de combat). */
export function temoinSiSansJet<R extends { result?: object | null; refus?: unknown; interactive?: boolean }>(r: R): R {
  return refusSansJet(r) != null ? { ...r, interactive: false } : r;
}

/**
 * DÉDOUBLEMENT de CLÉ de bande (#1262) — pli commun des fabriques (calque `nightBands`) : deux jets de
 * MÊME clé pour le MÊME porteur (deux Convalescences échéant le même jour) ne peuvent pas cohabiter
 * dans une bande, les surfaces de rangée keyant par id NU — ils ouvrent une bande de PLUS.
 * Rend la clé libre pour ce porteur (`clé`, `clé#2`, `clé#3`…) ; `bandes` est la Map en cours de
 * construction, keyée par cette même clé.
 *
 * PORTÉE : la clé de REGROUPEMENT, pas l'`id` de l'étape produite. Ce qu'une fabrique fait du rang de
 * dédoublement lui appartient — et si elle le remplace par un autre discriminant (`nightBands` pose le
 * JOUR quand il existe), deux bandes distinctes peuvent ressortir sous le MÊME id.
 *
 * DETTE OUVERTE, mesurable : l'unicité des ids dans une séquence n'est tenue par AUCUN type ni aucune
 * garde générale — la classe #1277 n'est fermée que pour la clé de regroupement des bandes de NUIT
 * (`nightBands.ts`, deux espaces de noms séparés, mesuré par `night-bands.hors-store.test.ts`). Toute autre
 * fabrique qui dérive un id de cette clé reste libre de produire une collision.
 */
export function bandStepId<T extends { readonly rows: readonly BatchParticipant[] }>(
  bandes: ReadonlyMap<string, T>,
  cle: string,
  porteurId: string,
): string {
  let key = cle;
  let n = 1;
  while (bandes.get(key)?.rows.some((r) => r.id === porteurId)) key = `${cle}#${++n}`;
  return key;
}

/**
 * `meta` COMMUN à N rangées d'une bande (#1262) — second pli des fabriques, jumeau de `bandStepId` :
 * l'entrée de RÈGLE mise en jeu (ce que TOUTES les rangées partagent) remonte sur la bande, ce qui
 * DIVERGE d'un porteur à l'autre reste sur la rangée. `undefined` quand rien n'est commun.
 *
 * Comparaison par forme sérialisée : le `meta` d'une étape est JSON-sûr par contrat (`CascadeStepMeta`
 * — un pending est snapshoté), donc deux valeurs de même JSON sont la même charge.
 */
export function bandCommonMeta(metas: readonly (CascadeStepMeta | undefined)[]): CascadeStepMeta | undefined {
  const first = metas[0];
  if (!first) return undefined;
  const out: Record<string, unknown> = {};
  const valeurs = metas.map((m) => m && new Map<string, unknown>(Object.entries(m)));
  for (const [k, v] of Object.entries(first)) {
    const j = JSON.stringify(v);
    if (valeurs.every((m) => m && JSON.stringify(m.get(k)) === j)) out[k] = v;
  }
  return Object.keys(out).length ? (out as CascadeStepMeta) : undefined;
}

/** Champs du jet MONO qui DESCENDENT sur la rangée quand une bande regroupe des étapes déjà montées —
 *  le reste (icône, enjeu, libellé de situation) appartient à la bande : c'est l'entrée de règle qui
 *  les porte. Les champs de JEU DÉJÀ POSÉ (influences, issue) descendent aussi : vides sur une étape
 *  fraîchement construite, peuplés sur une étape venue d'une sauvegarde. */
const ROW_DEPUIS_ETAPE = [
  'base', 'target', 'mods', 'modsDR', 'clamped', 'difficulty', 'menace', 'teste',
  'contexte', 'psych', 'domaine', 'chaosMagic', 'cadreDuTest', 'extendedDrTarget', 'rerolled', 'relanceTenue', 'forcee', 'fixed', 'outcome',
] as const;

/** RANGÉE dérivée d'une étape MONO — le jet descend, la situation reste à la bande. Le `meta` ENTIER
 *  voyage sur la rangée : ce qui diverge d'un porteur à l'autre n'est lisible que là. SOURCE UNIQUE
 *  des fabriques qui bandifient des étapes (nuit, fin de combat, poursuite). */
export function bandRowOfStep(step: CascadeStep): BatchParticipant {
  const row: Record<string, unknown> = { id: step.actorId, interactive: true, result: step.result ?? null, label: step.rollLabel };
  for (const f of ROW_DEPUIS_ETAPE) if (step[f] !== undefined) row[f] = step[f];
  if (step.target != null) Object.assign(row, cibleMesuree(step));
  if (step.meta) row.meta = step.meta;
  return row as unknown as BatchParticipant;
}

/** Le Test PROPRE d'une rangée jetée : le verdict du d100 (`evaluateTest`, LDB 12 l.25-28), jamais
 *  l'issue d'opposition déjà portée par la rangée (`CascadeRoll.success`). */
export function asTest(r: Pick<JetPose, 'roll' | 'sl'> & CibleMesuree, base?: number, cat: Catalogue = catalogueDuProcessus()): TestResult {
  return { roll: r.roll, ...cibleMesuree(r), ...(base != null ? { base } : {}), success: evaluateTest(r.roll, cibleBrute(r), undefined, undefined, cat).success, sl: r.sl, isDouble: isDoubleRoll(r.roll) };
}

/** DÉCLARATION d'une FABRIQUE DE BANDES (#1262) — ce qu'une famille sait de son regroupement. */
export interface BandFactoryDecl<I> {
  /** Item HORS périmètre : l'étape à rendre TELLE QUELLE, à sa place (identité préservée — une
   *  migration de sauvegarde compare les références pour savoir si rien n'a bougé). `null` = l'item
   *  entre en bande. Absent : tous les items entrent (la fabrique ne reçoit que du dû). */
  passe?: (item: I) => BuiltCascadeStep | null;
  /** CLÉ de regroupement — l'ENTRÉE DE RÈGLE mise en jeu : deux items de même clé font UNE fenêtre. */
  cle: (item: I) => string;
  /** RANGÉE de cet item (son porteur = `row.id`, qui sert aussi au dédoublement de clé). */
  rangee: (item: I) => BatchParticipant;
  /** SITUATION de la bande, DÉCLARÉE par le premier item de sa clé. `rang` = rang de dédoublement de
   *  la clé (`bandStepId` : 1, 2, 3…), `index` = ordinal de la bande dans la sortie. */
  situation: (item: I, rangs: { rang: number; index: number }) => BandSpec;
  /** `meta` de la bande dérivé de TOUS ses items (typiquement `bandCommonMeta`). Absent : la situation
   *  porte le sien. */
  meta?: (items: readonly I[]) => CascadeStepMeta | undefined;
}

/**
 * FABRIQUE DE BANDES (#1262) — le pli que CINQ familles réécrivaient (nuit, fin de combat, poursuite,
 * Psychologie de rencontre, Psychologie de combat) : la Map keyée par entrée de règle, le
 * DÉDOUBLEMENT de clé (`bandStepId` : deux jets de même clé pour le même porteur ouvrent une bande de
 * PLUS — deux rangées de même id seraient injoignables, les surfaces keyant par id nu), l'ORDRE de
 * PREMIÈRE émission (place réservée), et la SORTIE par le mint (`bandStep`, qui pose la POSSESSION).
 *
 * Chaque famille DÉCLARE seulement ce qui lui est propre (clé, rangée, situation, `meta` commun) :
 * la possession et l'invariant d'unicité de rangée ne sont plus refaits à la main, donc plus
 * oubliables — c'est ce qui manquait à la Psychologie de rencontre et aux manches de poursuite
 * restaurées (fenêtres HÔTE SEUL, classe #1268).
 */
export function makeBandFactory<I>(decl: BandFactoryDecl<I>): (items: readonly I[]) => BuiltCascadeStep[] {
  return (items: readonly I[]): BuiltCascadeStep[] => {
    const out: (BuiltCascadeStep | undefined)[] = [];
    const bandes = new Map<string, { spec: BandSpec; rows: BatchParticipant[]; items: I[]; at: number }>();
    for (const item of items) {
      const intacte = decl.passe?.(item) ?? null;
      if (intacte) { out.push(intacte); continue; }
      const row = decl.rangee(item);
      const cle = decl.cle(item);
      const key = bandStepId(bandes, cle, row.id);
      const tenue = bandes.get(key);
      if (tenue) { tenue.rows.push(row); tenue.items.push(item); continue; }
      const rang = key === cle ? 1 : Number(key.slice(cle.length + 1));
      bandes.set(key, { spec: decl.situation(item, { rang, index: bandes.size }), rows: [row], items: [item], at: out.length });
      out.push(undefined); // place RÉSERVÉE : la bande la prend une fois toutes ses rangées connues
    }
    for (const { spec, rows, items: siens, at } of bandes.values()) {
      const meta = decl.meta?.(siens);
      out[at] = bandStep(meta ? { ...spec, meta } : spec, rows);
    }
    return out.filter((s): s is BuiltCascadeStep => !!s);
  };
}

/** Ajoute une étape SI son mint l'a acceptée (#1262) — une déclaration REFUSÉE (`refusePorte` a déjà
 *  crié) ne laisse pas de trou dans la journée, et l'idiome ne se réécrit pas d'un flux à l'autre. */
export function pousseSi(out: BuiltCascadeStep[], st: BuiltCascadeStep | undefined): void {
  if (st) out.push(st);
}

/** La bande `etape` d'un Test étendu que jette `jet` ; la rangée dont la ligne ne change pas garde son dé de témoin.
 *  LDB 12 l.187-200 ; CRB 076 l.115 */
export function avecLesRangeesDe(get: Get, etape: CascadeStep, jet: JetDuGroupe): CascadeStep {
  const { participants = [] } = etape;
  const { extendedDrTarget = 0, extendedDrDone = 0 } = garanti(participants[0], etape.id, 'meneur du Test étendu');
  const rows = rangeesDuTestEtendu(jet, { extendedDrTarget, extendedDrDone }).map((r) => ({ ...r, result: participants.find((p) => p.id === r.id && p.target === r.target)?.result ?? null }));
  return garanti(buildBand(get, bandeDuTestEtendu(etape, rows)), etape.id, 'bande du Test étendu');
}

/** UN porteur d'une bande : qui teste, et la LIGNE de son jet — deux régimes EXCLUSIFS, calqués sur
 *  `MonoSpec` :
 *  - `actor` : le porteur à fiche — la rangée prend son id, et sa SURFACE se déduit de lui (`surfaceRow`) ;
 *  - `monde` : un porteur SANS fiche (l'équipage collectif, `shipCrew.porteursABord`) qui teste à une
 *    valeur POSÉE (`LigneMonde`) — la rangée prend l'id `WORLD_STEP_OWNER`, que le socle résout déjà
 *    (`sieges.tenuParUnHumain`, `netOwnership.seatInfluences`, `cascade.porteurDe`). */
export type BandPorteur = BandPorteurBase & (
  /** Ligne du jet — le porteur NOMME ce qu'il teste (`test`) ou pose sa valeur (`valeur`). Omise sur
   *  une rangée à jet, la porte REFUSE : elle jouerait sur une valeur de 0 (#1657 B3-3). */
  | { actor: Combatant; monde?: never; voies?: never; ligne?: BandLigne }
  | { monde: PorteurDuMonde; actor?: never; voies?: never; ligne: LigneMonde }
  | PorteurAVoies
);

/** Le porteur d'une rangée qui jette sur la voie de son Test que son joueur retient (réglage `voie` de `cascadeEnBande`), la
 *  plus sûre présélectionnée ; `groupe` : qui l'aide, personne par défaut. LDB 12 l.195 ; EDOC 050 l.9 */
export interface PorteurAVoies {
  actor: Combatant;
  monde?: never;
  voies: readonly VoieDuTest[];
  ligne?: Omit<LigneDuGroupe, 'difficulty'>;
  groupe?: Omit<GroupeDuTest, 'membres' | 'impose'>;
}

interface BandPorteurBase {
  /** Difficulté de CETTE rangée, quand elle diverge de celle de la bande (allègement porté par un
   *  Talent du seul porteur). Absente : celle de la bande. */
  difficulty?: Difficulty;
  /** Libellé de rangée. Absent : la Compétence DÉRIVÉE du catalogue (`testSkillLabel`). */
  label?: string;
  /** Tag de DONNÉE `menace` — la rangée offre l'auto-succès du talent Résistance (Menace), LDB 10. */
  menace?: MenaceId;
  /** Contribue DOUBLE à l'agrégat sommé (MDG 72 l.15). */
  essential?: boolean;
  /** Le cadre du Test de CETTE rangée (`RollParticipant.cadreDuTest`). */
  cadreDuTest?: CadreDuTest;
  /** Le Test de CETTE rangée défend son porteur (`RollParticipant.enDefense`). */
  enDefense?: true;
  /** Paramètres sérialisables de la conséquence PROPRE à cette rangée (jumeau du `meta` d'étape). */
  meta?: CascadeStepMeta;
}

/** La ligne d'une rangée à voies : le jet que la porte compose sur la voie proposée, et les voies que son porteur peut
 *  retenir ; celui qui n'en peut tenter aucune naît refusé. LDB 09 l.30 ; LDB 12 l.195 */
function ligneAVoies({ actor, voies, ligne = {}, groupe = { sansSoutien: true } }: PorteurAVoies, difficulty: Difficulty, cat: Catalogue) {
  const [premiere] = voies;
  if (!voies.some(({ test }) => peutTenter(actor, { ...test, contexte: ligne.contexte }, cat))) {
    const propre = typeof premiere.difficulty === 'function' ? premiere.difficulty(actor) : premiere.difficulty ?? difficulty;
    const teste = designeGaranti(premiere.test, actor.id);
    return {
      teste, difficulty: propre, ...contexteDuSujet(ligne, cat),
      ...rollStep({ actor, test: { ...premiere.test, contexte: ligne.contexte }, difficulty: propre, refus: refusNePeutTenter(actor, teste, cat) }, cat),
    };
  }
  const jeu = garanti(candidatsDuTest({ ...groupe, membres: [actor], impose: actor }, voies, { ...ligne, difficulty }, cat), actor.id, 'jet de la rangée');
  const { propose } = jeu;
  return {
    teste: garanti(propose.teste, actor.id, 'sujet de la rangée'), difficulty: propose.difficulty, ...contexteDuSujet(ligne, cat),
    ...ligneReportee(propose), ...(propose.support ? { support: propose.support } : {}), ...(jeu.voies ? { voie: jeu.voie, voies: jeu.voies } : {}),
  };
}

/** La rangée `rangee` sur la voie `voie` de son Test : le jet que la porte y compose remplace sa ligne, ce que son porteur a
 *  pris avant son dé lui reste ; `null` : elle n'offre pas cette voie. LDB 12 l.195 */
export function rangeeSurLaVoie(rangee: BatchParticipant, voie: IdDeVoie, porteur: (id: string) => Combatant | undefined): BatchParticipant | null {
  const lue = rangee.voies?.[voie];
  const jet = lue && composerLeJet(lue.candidats, lue.equipe, porteur);
  if (!jet || 'refus' in jet) return null;
  return avecLaLigneDe({ ...rangee, voie, teste: garanti(jet.teste, rangee.id, 'sujet de la voie') }, jet);
}

/** Monte la rangée d'un porteur — ligne par le monteur canonique (`rollStep`), Compétence dérivée du
 *  catalogue. `interactive` est posé par `surfaceRow`, jamais ici. */
export function rangeeDuPorteur(p: BandPorteur, difficulty: Difficulty, cat: Catalogue): BatchParticipant | undefined {
  const diff = p.difficulty ?? difficulty;
  const propre = {
    ...(p.essential ? { essential: true } : {}),
    ...(p.cadreDuTest ? { cadreDuTest: p.cadreDuTest } : {}),
    ...(p.enDefense ? { enDefense: p.enDefense } : {}),
    ...(p.meta ? { meta: p.meta } : {}),
  };
  if (p.voies) {
    return {
      id: p.actor.id, result: null, interactive: true, ...ligneAVoies({ ...p, ligne: { ...p.ligne, enDefense: p.enDefense } }, diff, cat),
      ...(p.label ? { label: p.label } : {}), ...(p.menace ? { menace: p.menace } : {}), ...propre,
    };
  }
  const test = p.ligne?.test;
  const teste = designeDuSujet(test);
  const id = p.monde === undefined ? p.actor.id : WORLD_STEP_OWNER;
  if (!teste) return refusSansSujet(`rangée « ${id} »`);
  const label = p.label ?? testSkillLabel(test ?? {}, cat);
  const menace = p.menace ?? (test && 'menace' in test ? test.menace : undefined);
  return {
    id,
    result: null,
    interactive: true,
    difficulty: diff,
    ...rollStep({ ...(p.ligne ?? {}), test: { ...test, menace, enDefense: p.enDefense }, actor: p.actor, difficulty: diff } as RollLineSpec, cat),
    ...(p.monde === undefined ? {} : { porteurDuMonde: p.monde }),
    ...(label ? { label } : {}),
    ...(menace ? { menace } : {}),
    teste,
    ...propre,
  };
}

/** DÉCLARATION d'une bande : la situation (`BandSpec`) et ses rangées — DÉCLARÉES par porteur (la
 *  porte les monte) ou DÉJÀ montées par un producteur qui possède l'arithmétique de sa ligne
 *  (opposition figée, agrégat naval). `interactive` est absent des deux entrées : c'est la porte qui
 *  l'établit. Sans titre ni finalisation : une bande APPENDUE (`pushBand`) rejoint la fenêtre en
 *  place, seule une bande OUVRANTE (`BandOpenSpec`) en nomme une. */
export type BandRowsSpec = BandSpec & (
  | { porteurs: readonly BandPorteur[]; difficulty: Difficulty; rows?: never }
  | { rows: readonly Omit<BatchParticipant, 'interactive'>[]; porteurs?: never; difficulty?: never }
);

/** La même déclaration, plus la fenêtre qu'elle ouvre (titre + finalisation). */
export type BandOpenSpec = BandRowsSpec & { title: PlayerText; purpose: PendingCascade['purpose'] };

/**
 * ÉTAT d'une rangée DÉJÀ montée. L'entrée `rows` sert des rangées NEUVES (dé non tombé) ou
 * FIGÉES par leur producteur (témoin roulé à la construction, `coureurs.rangeeDeCourse`) — JAMAIS une
 * rangée MI-JOUÉE : une reprise (`resumeSuspendedCascade`, restauration de sauvegarde) réinstalle son
 * `pendingCascade` en direct, elle ne repasse pas par la porte. C'est cette borne qui rend la règle
 * « `result` ⇒ close » exacte : ailleurs dans le cycle, un dé tombé reste influençable pour son
 * porteur (Chance/Pacte s'appliquent APRÈS le `result`, `rollFlowSpecs.cascadeBatch`) et la rangée y
 * garde `interactive:true`. Le jour où un appelant voudrait ROUVRIR une bande en vol, ce n'est pas
 * cette règle qu'il faut assouplir : c'est une entrée à part.
 *
 * Rangée ORPHELINE (un `id` qu'aucun combattant ne porte, sans `porteurDuMonde`) : refusée. Surfacée, elle nommerait un
 * propriétaire fantôme ; en témoin, elle roulerait un dé pour personne.
 */
function rowSurfacee(get: Get, r: Omit<BatchParticipant, 'interactive'>, cle: string, bande: Pick<BandSpec, 'meta' | 'aLaMain' | 'dOffice'>): BatchParticipant | undefined {
  if (!porteurParId(get(), r.id) && r.porteurDuMonde === undefined) {
    refusePorte(`bande « ${cle} » : rangée « ${r.id} » sans combattant — ni jet, ni propriétaire à lui donner. Rangée écartée.`);
    return undefined;
  }
  if (r.result) return { ...r, interactive: false };
  return surfaceRow(get, r.id, { ...r, interactive: true }, bande);
}

/**
 * CONSTRUCTEUR DE BANDE COMPLET (#1262) — la porte monte chaque rangée, la SURFACE (rangée à jouer
 * chez le siège qui tient son porteur, TÉMOIN né roulé sinon, contre le jet figé de `spec.meta`) puis pose la POSSESSION de l'étape
 * (`bandStep`). Partagé par l'ouverture (`openBand`) et l'append (`pushBand`) : la surface et la
 * possession d'une bande ne dépendent pas de la fenêtre qui l'accueille.
 *
 * Zéro rangée : `undefined` — rien n'est mis en jeu.
 */
export function buildBand(get: Get, spec: BandRowsSpec): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const rows = spec.porteurs
    ? spec.porteurs.flatMap((p) => { const row = rangeeDuPorteur(p, spec.difficulty, cat); return row ? [surfaceRow(get, row.id, row, spec)] : []; })
    : (spec.rows ?? []).flatMap((r) => rowSurfacee(get, r, spec.id, spec) ?? []);
  return bandStep(spec, rows);
}
