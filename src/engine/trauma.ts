/**
 * Traumatismes — Livre de base, « Traumatisme » (LDB 18). Factory unique
 * kind+sévérité+localisation → effets en-combat modélisés, partagée par les Blessures critiques
 * et les Maladresses. On ne modélise que ce qui est quantifié et câblable sans inventer :
 *   - Déchirure musculaire sur Jambe → Mouvement ÷2 (LDB 18 l.220).
 *   - Fracture Torse → Force/Agilité −30 + Mouvement ÷2 (LDB 18 l.200).
 *   - Fracture Jambe → Mouvement ÷2 (règle du Pied, LDB 18 l.285).
 * Fracture/Déchirure de Bras/Tête : latéralité non modélisée (effet journalisé). Amputations de MAIN/DOIGTS :
 * la pénalité (LDB 18 l.251/263) est CONTEXTUELLE À L'ARME — `amputationCombatPenalty`, lue par attack/
 * defenseModifiers — et ne s'applique qu'aux jets d'arme qui IMPLIQUENT la main blessée (jamais un charMod
 * CC/CT global). Le trauma est enregistré (label+note) même sans effet modélisé.
 */
import { joursParSemaine } from './clock';
import {
  Combatant,
  CharKey,
  CHAR_KEYS,
  HitLocation,
  ItemInstance,
  Trauma,
  Difficulty,
  UpkeepDeferTest,
  Weapon,
  effectRef,
  locationLabel,
  type ActiveEffect,
  type BodyShape,
  type ModFamille,
  type Main,
  MAINS,
} from './types';
import { RNG } from './dice';
import { brasDeLaMain, mainDuBras } from './localisations';
import type { CritEscalation } from '../data/schemas/catalogue/criticals';
import type { CibleEtendue } from '../data/schemas/grammaire/valeurs';
import type { FlowTestNode } from './flowCore';
import { poserEnjeu } from './enjeuDuTest';
import { isPainless, traitPassiveMods } from './traits/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { entreeDuCodex, refLabel as libelleDeRef } from '../data/schemas/catalogue/libelles';
import { RULE_REF, type CodexTarget } from './ruleRefs';
import { talentPassiveMods } from './talentsPossedes';
import { diseasePassiveOps } from './passifsDeMaladie';
import { sourceSuspended } from './suspension';
import { hungerCharPenalties, thirstCharPenalties } from './passifsDePrivation';
import { drunkCharPenalties } from './passifsDIvresse';
import { hasActiveFlag } from './activeFlags';
import { wornSocialMods, qualityWearMods } from './wearPenalty';
import type { GameOp, OpPassive, PairedSense, PassiveKind, PassiveMod } from './ops';
import { resolveFormula, valeurSansTirage, type LectureDeCarac, type Referent } from './formule';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as traumasDef from '../data/schemas/defs/traumas';
import { t as tr } from '../i18n'; // alias : `t` est un identifiant local très fréquent ici (la séquelle courante)
import { isHeld } from './weaponLoad';
import { nomDe } from './nom';
import { ligneDeTexte, type EntreeDuJournal } from './journal';
import { entreeDeFait, type Applique, type FaitDeSequelle, type FicheDeSequelle } from './faits';
import { campOf } from './relations';
import { garanti } from '../lib/garanti';

export type TraumaKind = NonNullable<TraumaFiche['kind']>;
export type TraumaSeverity = NonNullable<TraumaFiche['severity']>;

const LEG: HitLocation[] = ['jambeG', 'jambeD'];

/** Une cause d'effet (`ActiveEffect.tantQue`) dure-t-elle encore sur `c` : l'une de ses séquelles encore portée (l'Aide
 *  Médicale reçue délie les séquelles, `receiveMedicalAid`), ou sa main encore gatée ? AA 08 l.236, l.240 */
export function causeDure(c: Combatant, cause: NonNullable<ActiveEffect['tantQue']>): boolean {
  return 'sequelles' in cause
    ? cause.sequelles.some((uid) => (c.traumas ?? []).some((t) => t.uid === uid))
    : (c.handGates ?? []).includes(cause.mainGatee);
}

/** Une séquelle avant sa pose : son identité (`Trauma.uid`) lui vient de son porteur (`avecSequelles`). */
export type SequelleNeuve = Omit<Trauma, 'uid'>;

const UID_DE_SEQUELLE = /^trauma-(\d+)$/;

/** Les séquelles `portees` d'un porteur, suivies de `neuves` POSÉES : chacune reçoit `trauma-N`, N le suivant du plus grand
 *  que le porteur porte déjà. PURE : l'uid se dérive des seules séquelles du porteur, il ne heurte donc jamais une séquelle
 *  chargée et se rejoue à l'identique. La SEULE pose d'une séquelle sur un porteur. */
export function avecSequelles(portees: readonly Trauma[] | undefined, neuves: readonly SequelleNeuve[]): Trauma[] {
  const deja = portees ?? [];
  const max = deja.reduce((m, t) => Math.max(m, Number(UID_DE_SEQUELLE.exec(t.uid)?.[1] ?? 0)), 0);
  return [...deja, ...neuves.map((t, i) => ({ ...t, uid: `trauma-${max + i + 1}` }))];
}

/** Le fait des fiches `fiches` posées (`valeur` +) ou guéries (−) sur `c` à `localisation` ; `cumul`, l'escalade qui les
 *  pose. LDB 18 l.233-285 */
function faitDeSequelle(c: Combatant, fiches: FaitDeSequelle['fiches'], localisation: HitLocation, valeur: number, cumul?: FaitDeSequelle['cumul']): FaitDeSequelle {
  return { genre: 'sequelle', cible: c.id, camp: campOf(c), fiches, localisation, ...(c.bodyShape ? { forme: c.bodyShape } : {}), valeur, ...(cumul ? { cumul } : {}) };
}

/** L'entrée de la séquelle `t` de `c` guérie, sa fiche celle que sa pose a nommée. LDB 18 l.222 */
const entreeDeGuerison = (c: Combatant, t: Trauma): EntreeDuJournal =>
  entreeDeFait(c, faitDeSequelle(c, [{ fiche: garanti(t.traumaId, t.uid, 'fiche de la séquelle guérie'), unites: t.count ?? 1 }], t.location ?? 'corps', -1));

/** Pose `neuves`, à une même Localisation, sur `c` (`avecSequelles`) et rend le fait de la pose : les séquelles qui portent
 *  leur fiche (`traumaId`), dans leur ordre ; rien si aucune n'en porte. Une marque sans fiche et une amputation en attente
 *  (`pendingAmputation`) n'en portent pas. */
export function poserLesSequelles(c: Combatant, neuves: readonly SequelleNeuve[]): Applique {
  if (!neuves.length) return [];
  c.traumas = avecSequelles(c.traumas, neuves);
  const [tete, ...reste] = neuves.filter((t): t is SequelleNeuve & { traumaId: string } => !!t.traumaId);
  if (!tete) return [];
  const fiche = (t: SequelleNeuve & { traumaId: string }): FicheDeSequelle => ({ fiche: t.traumaId, unites: t.count ?? 1 });
  const fiches: FaitDeSequelle['fiches'] = [fiche(tete), ...reste.map(fiche)];
  return [entreeDeFait(c, faitDeSequelle(c, fiches, tete.location, fiches.length))];
}

/** La fiche de la plaie chirurgicale d'une amputation. LDB 18 l.239 */
const FICHE_PLAIE = 'amputation-plaie';

/** Texte de la plaie chirurgicale d'une amputation (LDB 18 l.239, DISPLAY-ONLY). */
export function amputationWoundDesc(cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return traumaFicheById(FICHE_PLAIE, cat).desc;
}

/** La PLAIE chirurgicale d'une amputation à `location` (LDB 18 l.239) — SOURCE UNIQUE partagée par l'op `amputer` (ops.ts)
 *  et `stampCriticalEscalation` (« Pied écrasé »). */
export function plaieDAmputation(location: HitLocation, cat: Catalogue = catalogueDuProcessus()): SequelleNeuve {
  const { label, desc } = traumaFicheById(FICHE_PLAIE, cat);
  return { label, traumaId: FICHE_PLAIE, location, needsSurgery: true, desc };
}

/**
 * Fiche de Traumatisme (registre `traumas.json`, app-owned) : mécanique = `ops` (OpPassive[]), `desc` =
 * texte canon LDB 18 VERBATIM (DISPLAY-ONLY, jamais parsé). Couvre déchirures/fractures par localisation
 * et toutes les séquelles permanentes d'amputation (+ Cécité/Surdité agrégées). `kind`/`severity` portés
 * pour la convalescence à étapes ; `prosthesis` = annulateurs (LDB 73).
 */
export type TraumaFiche = EntreeDe<typeof traumasDef>;

/** Fiche de Traumatisme par id STABLE (`traumas.json`). Lève si l'id est inconnu (réf cassée = bug data). */
export function traumaFicheById(id: string, cat: Catalogue = catalogueDuProcessus()): TraumaFiche {
  const f = entreeDe('traumas', id, cat);
  if (!f) throw new Error(`Trauma fiche inconnue : ${id}`);
  return f;
}


/** Ops PASSIVES d'une séquelle (lecteur UNIQUE de `t.ops` — vocab GameOp partagé). */
function traumaOps(t: Trauma): OpPassive[] {
  return t.ops ?? [];
}
/** Filtre typé d'une liste d'ops par type d'op (narrowing — `.characteristic`/`.skill`/`.hands` accessibles). */
function opsOfType<K extends GameOp['op']>(ops: GameOp[], op: K): Extract<GameOp, { op: K }>[] {
  return ops.filter((o): o is Extract<GameOp, { op: K }> => o.op === op);
}

/** Ce dont dépend la convalescence d'une déchirure ou d'une fracture : `be`, le Bonus d'Endurance, et `d10`, le 1d10
 *  tiré pour une fracture, `undefined` pour une déchirure. LDB 18 l.202, l.222 */
export interface Convalescence {
  readonly be: number;
  readonly d10: number | undefined;
}

/**
 * Durée de convalescence d'un trauma en JOURS (LDB 18) : déchirure mineure 30−BE (l.222) ; déchirure
 * majeure 2×(30−BE), deux périodes (l.231) ; fracture 30+1d10 (l.202), +10 jours si majeure (l.212).
 * Plancher 1 jour.
 */
export function traumaRecoveryDays(kind: TraumaKind, severity: TraumaSeverity, { be, d10 }: Convalescence): number {
  if (kind === 'dechirure') {
    const base = Math.max(1, 30 - be);
    return severity === 'majeur' ? base * 2 : base;
  }
  if (d10 === undefined) throw new Error('traumaRecoveryDays : une fracture sans son 1d10.');
  return 30 + d10 + (severity === 'majeur' ? 10 : 0);
}

/** Résout la fiche de déchirure/fracture (`traumas.json`) pour un `{kind,severity,location}` — utilisé
 *  par `resolveCritique` (refs déjà résolues dans `criticals.json`) et l'éditeur (`inflictTrauma`). */
export function dechirureFractureFicheId(kind: TraumaKind, severity: TraumaSeverity, location: HitLocation): string {
  const onLeg = LEG.includes(location);
  const sevW = severity === 'majeur' ? 'majeure' : 'mineure';
  if (kind === 'dechirure') return onLeg ? `dechirure-jambe-${sevW}` : `dechirure-autre-${sevW}`;
  const zone = location === 'corps' ? 'torse' : onLeg ? 'jambe' : location === 'tete' ? 'tete' : 'bras';
  return `fracture-${zone}-${sevW}`;
}

/** Amplitude d'une op de palier multipliée par le nombre de paliers atteints (`mod` : `charMod`,
 *  `skillMod`, `moveMod`…). Une op sans amplitude chiffrée est émise TELLE QUELLE dès le 1ᵉʳ palier. */
function scalePalierOp(o: OpPassive, paliers: number): OpPassive {
  if (o.op === 'testMod') return { ...o, amount: o.amount * paliers };
  return 'mod' in o && typeof o.mod === 'number' ? { ...o, mod: o.mod * paliers } : { ...o };
}

/** Ops d'une séquelle pour `count` unités perdues : ops de base + `cumul.parPalier` mises à l'échelle du
 *  nombre de paliers (`floor(count / taille)`, LDB 18 l.247 « pour chaque paire », l.281 « pour chaque
 *  orteil »). SOURCE UNIQUE lue par `sequelleDeFiche`, `permanentAmputations` et `consolidateAmputations`. */
export function traumaCumulOps(f: TraumaFiche, count: number): OpPassive[] {
  const base = f.ops ?? [];
  const p = f.cumul?.parPalier;
  const paliers = p ? Math.floor(count / Math.max(1, p.taille)) : 0;
  return structuredClone(p && paliers > 0 ? [...base, ...p.ops.map((o) => scalePalierOp(o, paliers))] : base); // #2097
}

/** Pose `count` unités sur une séquelle cumulative et recalcule ses ops (`traumaCumulOps`). Mute `t`. */
export function setTraumaCount<T extends SequelleNeuve>(t: T, f: TraumaFiche, count: number): T {
  t.count = count;
  const ops = traumaCumulOps(f, count);
  if (ops.length) t.ops = ops;
  else delete t.ops;
  return t;
}

/** Le libellé d'une séquelle de fiche `f` : celui de la fiche, avec sa sévérité pour une déchirure ou une fracture. */
export function libelleDeSequelle(f: TraumaFiche): string {
  return f.kind ? `${f.label} (${f.severity === 'majeur' ? 'Majeure' : 'Mineure'})` : f.label;
}

/** La part commune d'une séquelle POSÉE depuis la fiche `f` (`traumas.json` : mécanique = `ops`, `desc` = canon
 *  DISPLAY-ONLY) à la `location` du coup. */
function sequelleDeFiche(f: TraumaFiche, location: HitLocation | undefined): SequelleNeuve {
  const out: SequelleNeuve = {
    label: f.label,
    traumaId: f.id,
    location: location ?? 'corps',
    desc: f.desc,
    ...(f.ops ? { ops: f.ops } : {}),
    ...(f.prosthesis ? { prosthesis: f.prosthesis } : {}),
  };
  if (f.cumul) setTraumaCount(out, f, 1); // séquelle cumulative : UNE unité par défaut (LDB 18 l.251/281)
  if (f.needsSurgery) out.needsSurgery = true;
  if (f.cosmetic) out.cosmetic = true;
  if (f.passiveKind) out.passiveKind = f.passiveKind;
  return out;
}

/** Instancie la séquelle SANS convalescence de la fiche `id` (amputation, cicatrice, séquelle cumulative : LDB 18
 *  l.233-286) à la `location` du coup. Une fiche à `kind` (déchirure, fracture) a une convalescence : elle passe par
 *  `traumaAvecConvalescence`. La donnée qui en nommerait une ici est refusée au chargement (`SANS_CONVALESCENCE` aux
 *  références, `cumul` refusé à une fiche à `kind`) : ce qui lève ici est l'id lu d'une SAUVEGARDE (`amputateSequel`). */
export function traumaById(id: string, location: HitLocation | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): SequelleNeuve {
  const f = structuredClone(traumaFicheById(id, cat)); // #2097
  if (f.kind) throw new Error(`traumaById : la fiche « ${id} » (${f.kind}) a une convalescence, posée par traumaAvecConvalescence.`);
  return sequelleDeFiche(f, location);
}

/** Instancie la séquelle de la fiche `id` reçue d'un coup, à la `location` du coup. Une fiche à `kind` (déchirure,
 *  fracture : une fiche par localisation et sévérité) prend sa durée de convalescence `recoveryDays`, COMPUTÉE par
 *  `traumaRecoveryDays` depuis `convalescence` ; une fiche sans `kind` l'ignore. LDB 18 l.202, l.222 */
export function traumaAvecConvalescence(
  id: string,
  convalescence: Convalescence,
  location: HitLocation | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): SequelleNeuve {
  const f = structuredClone(traumaFicheById(id, cat)); // #2097
  const out = sequelleDeFiche(f, location);
  // Convalescence à étapes (déchirure/fracture seules). Une fracture MAJEURE « fort peu probable qu'il se soigne
  // correctement sans intervention médicale » (l.208) exige la Chirurgie ; la formule garde le 1d10 seedé chez l'appelant.
  if (f.kind) {
    const sev: TraumaSeverity = f.severity ?? 'mineur';
    const recoveryDays = traumaRecoveryDays(f.kind, sev, convalescence);
    out.kind = f.kind;
    out.severity = sev;
    out.label = libelleDeSequelle(f);
    out.recoveryDays = recoveryDays;
    out.recoveryTotal = recoveryDays;
    if (f.kind === 'fracture' && sev === 'majeur') out.needsSurgery = true;
  }
  return out;
}

/** La PLAIE chirurgicale d'une amputation (LDB 18 l.239) : la séquelle à Chirurgie dont la fiche est une amputation — au
 *  plus UNE par membre. SOURCE UNIQUE du prédicat, partagée par l'op `amputer` (qui la pose) et par
 *  `stampCriticalEscalation` (qui l'échelonne : `perRound`, `amputateAfterDays`). */
export const estPlaieAmputation = (t: SequelleNeuve, cat: Catalogue = catalogueDuProcessus()): boolean => !!t.needsSurgery && isAmputationTrauma(t, cat);

/**
 * Séquelles PERMANENTES d'une amputation (LDB 18 l.233-286) — distinctes de la plaie chirurgicale : elles
 * survivent à la Chirurgie (le membre reste absent). Instanciées depuis les `sequels` (ids de fiche
 * `traumas.json`) portés par l’op `amputer`. La latéralité (brasG/brasD, jambeG/jambeD) provient de la
 * `location` réelle du coup — hypothèse de jeu : **tout le monde est DROITIER** (main principale = brasD).
 * Une séquelle CUMULATIVE (`TraumaFiche.cumul`) reçoit ici le nombre d'unités que la LIGNE de Critique
 * fait perdre (`units` — « Perdez 1d10 dents », « un orteil par DR en dessous de 0 ») ; une séquelle NON
 * cumulative l'ignore (« perdez votre langue ET 1d10 dents »). L'agrégation et les seuils suivent
 * (`consolidateAmputations`). SOURCE UNIQUE.
 */
export function permanentAmputations(sequels: string[], location: HitLocation, units = 1, cat: Catalogue = catalogueDuProcessus()): SequelleNeuve[] {
  return sequels.map((id) => {
    const fiche = traumaFicheById(id, cat);
    const t = traumaById(id, location, cat);
    if (fiche.cumul) setTraumaCount(t, fiche, units);
    return t;
  });
}

/** Une déchirure musculaire MAJEURE de jambe guérit en DEUX temps (LDB 18 l.231) : après la 1ʳᵉ moitié
 *  (recoveryTotal/2), la pénalité de mobilité passe de −20 à −10 ; la 2ᵉ moitié achève la guérison. */
function downgradeTornMuscle(t: Trauma, leftDays: number, shape?: BodyShape): string | null {
  const esq = opsOfType(t.ops ?? [], 'skillMod').find((o) => o.skill.id === 'esquive');
  if (t.kind !== 'dechirure' || t.severity !== 'majeur' || esq?.mod !== -20 || t.recoveryTotal == null) return null;
  if (leftDays > t.recoveryTotal / 2) return null; // pas encore à la mi-durée
  esq.mod = -10; // rémission partielle (LDB 18 l.231)
  return tr('tra.tornRemission', { loc: locationLabel(t.location ?? 'corps', shape) });
}

/**
 * Séquelle PERMANENTE d'une fracture mal ressoudée (LDB 18 l.202/212) : à la fin de la convalescence, un
 * Test de Résistance raté laisse −5 (mineure) / −10 (majeure) en Agilité (Bras/Jambe/Torse) — la Tête
 * (−5/−10 Langue, compétence) est journalisée sans pénalité chiffrée (hors modèle charPenalty).
 */
function fractureSequela(severity: string, location: HitLocation, shape: BodyShape | undefined, cat: Catalogue): SequelleNeuve {
  const pen = severity === 'majeur' ? -10 : -5;
  const label = tr('tra.fractureSequelaLabel', { loc: locationLabel(location, shape) });
  if (location === 'tete') return { label, location, ops: [{ op: 'skillMod', skill: { id: 'langue' }, mod: pen }], desc: traumaFicheById('fracture-mal-ressoudee-tete', cat).desc };
  return { label, location, ops: [{ op: 'charMod', characteristic: 'agilite', mod: pen }], desc: traumaFicheById('fracture-mal-ressoudee-membre', cat).desc };
}

/** Difficulté du Test de fin de fracture (LDB 18 l.202/212) selon la sévérité. */
export function fractureEndDifficulty(severity: string): Difficulty {
  return severity === 'majeur' ? 'intermediaire' : 'accessible';
}

/**
 * Applique le RÉSULTAT du Test de fin de fracture (séparé du jet pour différer/influencer en cascade) :
 * un échec laisse une SÉQUELLE permanente (−5/−10 Ag, l.202/212), une réussite ressoude proprement.
 * Mute `c.traumas` (ajoute la séquelle) ; renvoie le journal. La fracture résolue a déjà été retirée
 * (et `criticalWounds` décrémenté) par `tickTraumaRecovery`. Partagé eager ⊥ cascade — zéro duplication.
 */
export function applyFractureEnd(c: Combatant, success: boolean, severity: string, location: string, label: string, cat: Catalogue = catalogueDuProcessus()): string[] {
  if (success) return [tr('tra.fractureHealed', { name: nomDe(c), label })];
  c.traumas = avecSequelles(c.traumas, [fractureSequela(severity, location as HitLocation, c.bodyShape, cat)]);
  return [tr('tra.fractureSequela', { name: nomDe(c), label })];
}

/**
 * Convalescence : décompte `days` jours sur chaque trauma à durée. Étapes (LDB 18) :
 *  - déchirure majeure → rémission partielle (−20→−10) au passage de la mi-durée (l.231) ;
 *  - fracture atteignant 0 → Test de Résistance de fin (Accessible mineure / Intermédiaire majeure, l.202/212)
 *    SAUF si la fracture a été « réduite » (bandée, `fractureSet`, l.204) ; un échec laisse une séquelle
 *    permanente (−5/−10 Ag). Sinon le trauma disparaît (pénalités levées) + `criticalWounds`−−.
 * Le Test de fin de fracture n'est PAS roulé ici : il part à la porte (`defer`), qui en calcule la
 * valeur (`testValue` de Résistance, `LDB 18 l.202`) et l'ouvre — #1657 B3-3.
 * Pur ; mute `c`, renvoie le journal.
 */
export function tickTraumaRecovery(c: Combatant, days: number, defer: UpkeepDeferTest, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  if (!c.traumas?.length || days <= 0) return [];
  const log: EntreeDuJournal[] = [];
  const remaining: Trauma[] = [];
  const fractureTests: { severity: string; location: string; label: string }[] = [];
  for (const t of c.traumas) {
    // « Pied écrasé » (AA 07 l.180 / LDB) : perte définitive du membre si la Chirurgie de la plaie n'est pas
    // faite dans le délai (1d10 jours). L'opération réussie retire la plaie AVANT l'échéance (removeSurgicalTrauma)
    // → ce trauma n'existe plus ici → membre sauvé. Sinon, à l'échéance, la séquelle permanente est posée.
    if (t.amputateAfterDays != null) {
      const dLeft = t.amputateAfterDays - days;
      if (dLeft > 0) { remaining.push({ ...t, amputateAfterDays: dLeft }); continue; }
      // Délai expiré sans Chirurgie : le membre est perdu (séquelle permanente `amputateSequel`) ; la plaie
      // reste chirurgicale (le moignon exige toujours une opération), débarrassée de son décompte d'escalade.
      remaining.push({ ...t, amputateAfterDays: undefined, amputateSequel: undefined });
      if (t.amputateSequel) remaining.push(...avecSequelles([...c.traumas, ...remaining], [traumaById(t.amputateSequel, t.location, cat)]).slice(-1));
      log.push(ligneDeTexte(tr('tra.limbLostNoSurgery', { name: nomDe(c), label: t.label, loc: locationLabel(t.location ?? 'corps', c.bodyShape) })));
      continue;
    }
    if (t.recoveryDays == null) { remaining.push(t); continue; }
    const left = t.recoveryDays - days;
    if (left > 0) {
      const next = { ...t, recoveryDays: left };
      const msg = downgradeTornMuscle(next, left, c.bodyShape);
      if (msg) log.push(ligneDeTexte(tr('tra.tornRemissionLine', { name: nomDe(c), msg })));
      remaining.push(next);
      continue;
    }
    // Résolu : la fracture/déchirure est retirée, la Blessure critique décomptée (l.222).
    if (c.criticalWounds) c.criticalWounds = Math.max(0, c.criticalWounds - 1);
    if (t.kind === 'fracture' && !t.fractureSet) fractureTests.push({ severity: t.severity ?? 'mineur', location: t.location ?? '', label: t.label });
    else log.push(entreeDeGuerison(c, t));
  }
  c.traumas = remaining;
  // Test de fin de fracture (l.202/212) : le producteur NOMME ce qui est testé (« Test de Résistance »)
  // et DIFFÈRE — la valeur est celle de la porte (`testValue` : États compris), la conséquence est
  // appliquée par l'applier `convalescence-fracture` (`applyFractureEnd`). La porte est EXIGÉE au type : il n'y
  // a pas de chemin où cette fracture se résout dans le dos du joueur.
  for (const f of fractureTests) {
    defer({ kind: 'convalescence-fracture', label: `Convalescence — ${f.label}`, test: { skill: { id: 'resistance' } }, difficulty: fractureEndDifficulty(f.severity),
      meta: { severity: f.severity, location: f.location, traumaLabel: f.label } });
  }
  return log;
}

/** Guérit `c` de jusqu'à `n` Blessures critiques de convalescence (déchirures et fractures, à `kind` ; jamais une
 *  amputation), leurs séquelles comprises. Mute `c`, rend chaque séquelle guérie. LDB 43 l.97 ; LDB 85 l.296 */
export function cureCriticalWounds(c: Combatant, n: number): Applique {
  if (!c.traumas?.length || n <= 0) return [];
  const log: Applique = [];
  let left = n;
  const kept: Trauma[] = [];
  for (const t of c.traumas) {
    if (left > 0 && t.kind != null) {
      left -= 1;
      if (c.criticalWounds) c.criticalWounds = Math.max(0, c.criticalWounds - 1);
      log.push(entreeDeGuerison(c, t));
    } else kept.push(t);
  }
  c.traumas = kept;
  return log;
}

/** Le personnage porte-t-il un trauma exigeant de la Chirurgie (amputation, fracture majeure, l.208/239) ? */
export function hasSurgeryTrauma(c: Combatant): boolean {
  return (c.traumas ?? []).some((t) => t.needsSurgery);
}

/** Une arme IMPLIQUE-t-elle la main `main` (LDB 18) ? Arme à 2 mains → les DEUX ; arme à 1 main → sa main de
 *  tenue seulement (`hand`, la main directrice par défaut). Base de la pénalité d'amputation
 *  CONTEXTUELLE : une amputation ne grève un jet d'arme que si l'arme tient la main blessée. Pur. */
export function weaponUsesHand(weapon: Weapon, main: Main): boolean {
  if ((weapon.hands ?? 1) >= 2) return true;
  return (weapon.hand ?? 'main') === main;
}

/** Doigts perdus (trauma `doigt-ampute`) à la Localisation `loc` (brasG/brasD) — comptage cumulé. Source
 *  UNIQUE, lue par `amputationCombatPenalty` et l'escalade de Maladresse par doigt perdu (#144, LDB 18 l.251). */
export function fingersLost(c: Combatant, loc: HitLocation): number {
  const traumas = c.traumas ?? [];
  return traumas.filter((t) => t.traumaId === 'doigt-ampute' && t.location === loc).reduce((s, t) => s + (t.count ?? 1), 0);
}

/** Doigts perdus sur la main la PLUS affectée qu'IMPLIQUE `weapon` (`weaponUsesHand`) — 0 si aucune main
 *  impliquée n'a de doigt perdu. Base de l'escalade de Maladresse par doigt perdu (LDB 18 l.251, #144) :
 *  lue par `attackerFumbled`/`defenderFumbled` (combatFlow.ts), jamais un recomptage dupliqué. */
export function maxFingersLostForWeapon(c: Combatant, weapon: Weapon): number {
  let max = 0;
  for (const main of MAINS) {
    if (weaponUsesHand(weapon, main)) max = Math.max(max, fingersLost(c, brasDeLaMain(main)));
  }
  return max;
}

/** Pénalité d'amputation à un JET D'ARME (attaque/parade) — LDB 18 l.251 (Doigts : −5/doigt aux Tests qui
 *  IMPLIQUENT cette main) / l.263 (Main : −20 aux Tests qui UTILISENT cette main ; + −20 additionnel aux Tests
 *  d'Arme de la main SECONDAIRE si la main PRINCIPALE est perdue). Ne s'applique qu'aux mains que `weapon` tient
 *  (`weaponUsesHand`), au bras de chaque main (`brasDeLaMain`). ≤ 0. Lue par attack/defenseModifiers. */
export function amputationCombatPenalty(c: Combatant, weapon: Weapon): number {
  const traumas = c.traumas ?? [];
  const handAmputated = (loc: HitLocation) => traumas.some((t) => t.traumaId === 'main-bras-ampute' && t.location === loc);
  // Rachat GRADUÉ par prothèse entraînée (LDB 73 l.19) : chaque tranche acquise se SOUSTRAIT de la
  // pénalité de main perdue, jusqu'à l'annuler entièrement (400 PX). Déclaré en donnée, jamais ici.
  const rachat = prosthesisPenaltyBuyback(c);
  const mainPerdue = Math.max(0, 20 - rachat);
  let penalty = 0;
  for (const main of MAINS) {
    if (!weaponUsesHand(weapon, main)) continue;
    const bras = brasDeLaMain(main);
    if (handAmputated(bras)) penalty -= mainPerdue;
    else penalty -= 5 * fingersLost(c, bras);
  }
  if (handAmputated(brasDeLaMain('main')) && weaponUsesHand(weapon, 'secondaire')) penalty -= mainPerdue; // clause l.263 : main principale perdue → main secondaire à −20
  return penalty;
}

/** Fiches à règle de cumul déclarée (`TraumaFiche['cumul']`) — l'ordre du registre fixe l'ordre de consolidation. */
const cumulFiches = memoParIdentite((cat: Catalogue) => collectionDuCatalogue('traumas', cat).filter((f) => f.cumul));

/** Séquelle cumulative agrégée : `total` unités à `loc`, ops recalculées ; le libellé porte la
 *  Localisation quand le cumul est PAR LOCALISATION (LDB 18 l.251 « cette main »). */
function aggregateCumul(c: Combatant, f: TraumaFiche, loc: HitLocation, total: number, uid: string, cat: Catalogue): Trauma {
  const t = { ...setTraumaCount(traumaById(f.id, loc, cat), f, total), uid };
  if (f.cumul!.portee === 'localisation') t.label = tr('tra.locSuffix', { label: f.label, loc: locationLabel(loc, c.bodyShape) });
  return t;
}

/**
 * Fusionne les séquelles CUMULATIVES par comptage (LDB 18) en UN trauma agrégé par groupe (≠ modèle
 * non-cumul : ici le RAW est explicitement cumulatif). La RÈGLE est portée par l'entrée `traumas.json`
 * (`cumul` : portée, unité, effet par palier, escalade) — ce moteur l'applique sans nommer aucune
 * séquelle. Mute `c.traumas`, rend le fait de chaque séquelle que l'escalade pose. Idempotent. Appelé après l'ajout d'une séquelle
 * d'amputation (combat) et après chaque escalade. Latéralité portée par `location` ; DROITIER (main
 * principale = brasD). La pénalité −5/doigt (et −20/main) reste CONTEXTUELLE À L'ARME
 * (`amputationCombatPenalty`), jamais un charMod posé ici.
 */
export function consolidateAmputations(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Applique {
  const log: Applique = [];
  const traumas = c.traumas ?? [];
  const fiches = cumulFiches(cat);
  const cumulable = (t: Trauma): boolean => fiches.some((f) => f.id === t.traumaId);
  if (!traumas.some(cumulable)) return log;
  const kept = traumas.filter((t) => !cumulable(t));
  for (const f of fiches) {
    const grp = traumas.filter((t) => t.traumaId === f.id);
    if (!grp.length) continue;
    const cumul = f.cumul!;
    const locs = cumul.portee === 'localisation' ? [...new Set(grp.map((t) => t.location))] : [grp[0].location];
    for (const loc of locs) {
      const groupe = cumul.portee === 'localisation' ? grp.filter((t) => t.location === loc) : grp;
      const total = groupe.reduce((s, t) => s + (t.count ?? 1), 0);
      const esc = cumul.escalade;
      const atteint = !!esc && total >= esc.atLeast;
      if (!atteint || esc!.mode === 'ajoute') kept.push(aggregateCumul(c, f, loc, total, groupe[0].uid, cat));
      if (!atteint) continue;
      const cible = traumaFicheById(esc!.versTraumaId, cat);
      const dejaLa = kept.some((t) => t.traumaId === cible.id && (cumul.portee === 'porteur' || t.location === loc));
      if (dejaLa) continue;
      const [posee] = avecSequelles([...traumas, ...kept], [traumaById(cible.id, loc, cat)]).slice(-1);
      if (cumul.portee === 'localisation') posee.label = tr('tra.locSuffix', { label: cible.label, loc: locationLabel(loc, c.bodyShape) });
      kept.push(posee);
      log.push(entreeDeFait(c, faitDeSequelle(c, [{ fiche: cible.id, unites: posee.count ?? 1 }], loc, 1, { nombre: total, de: f.id })));
    }
  }
  c.traumas = kept;
  return log;
}

/** Aide Médicale reçue par `c` : ses séquelles en attente ne l'attendent plus, et chaque effet qui durait tant qu'elles
 *  (`tantQue`) en est délié. Rend l'Aide Médicale reçue, rien sans séquelle en attente. LDB 18 l.305-311 ; AA 07 l.125,
 *  l.127 ; AA 08 l.240 */
export function receiveMedicalAid(c: Combatant): Applique {
  for (const e of c.activeEffects ?? []) if (e.tantQue && 'sequelles' in e.tantQue) delete e.tantQue;
  const awaiting = (c.traumas ?? []).filter((t) => t.awaitingMedicalAid);
  if (!awaiting.length) return [];
  for (const t of awaiting) t.awaitingMedicalAid = false;
  return [entreeDeFait(c, { genre: 'aideMedicale', cible: c.id, camp: campOf(c), valeur: 1 })];
}

/**
 * Escalade PÉRIODIQUE d'une plaie (« Main ouverte », AA 07 l.127 / LDB) : à CHAQUE fin de Round de combat
 * SANS Aide Médicale (`awaitingMedicalAid`), la plaie ajoute `perRound.unites` unité(s) de la séquelle
 * qu'elle DÉCLARE (`Trauma.perRound`, posée par `stampCriticalEscalation`). `consolidateAmputations`
 * applique ensuite la règle de cumul de cette séquelle (LDB 18 l.251). Mute `c`, renvoie le journal.
 * Appelé par le hook de franchissement de Round (`roundHooks`, machinerie universelle — ne nomme aucune entité).
 */
export function tickTraumaEscalation(c: Combatant, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  const gated = (c.traumas ?? []).filter((t) => t.perRound && t.awaitingMedicalAid);
  if (!gated.length) return [];
  const log: EntreeDuJournal[] = [];
  for (const t of gated) {
    const fiche = traumaFicheById(t.perRound!.versTraumaId, cat);
    const ajout = setTraumaCount(traumaById(fiche.id, t.location, cat), fiche, t.perRound!.unites ?? 1);
    c.traumas = avecSequelles(c.traumas, [ajout]);
    log.push(ligneDeTexte(tr('tra.escalationTick', { name: nomDe(c), label: fiche.label, loc: locationLabel(t.location ?? 'corps', c.bodyShape) })));
  }
  const cons = consolidateAmputations(c, cat);
  // Seuil d'escalade de la séquelle FRANCHI (« Si vous perdez tous vos doigts, vous perdez votre main ») :
  // la plaie n'a plus de quoi s'aggraver, son escalade s'éteint. Vérifié PAR LOCALISATION — une escalade en
  // cours sur l'AUTRE membre n'est pas coupée par un franchissement voisin.
  for (const t of c.traumas ?? []) {
    const seuil = t.perRound && traumaFicheById(t.perRound.versTraumaId, cat).cumul?.escalade;
    if (seuil && (c.traumas ?? []).some((x) => x.traumaId === seuil.versTraumaId && x.location === t.location)) {
      t.perRound = undefined;
      t.awaitingMedicalAid = false;
    }
  }
  return [...log, ...cons];
}

/**
 * Instancie l'escalade GATÉE d'un critique (`CritEscalation`, LDB / Aux Armes) — SOURCE UNIQUE partagée par
 * `resolveCritique` (les deux jeux) :
 *  - `perRound` (« Main ouverte », l.127) → l'escalade périodique DÉCLARÉE + `awaitingMedicalAid` SUR la
 *    plaie chirurgicale (jouée à chaque fin de Round par `tickTraumaEscalation`) ;
 *  - `apresDelai` (« Pied écrasé », l.180) → `amputateAfterDays` (délai résolu) + `amputateSequel` SUR la
 *    plaie (séquelle posée si pas de Chirurgie à temps ; décompté à l'entretien par `tickTraumaRecovery`) ;
 *  - « Épaule luxée »/« Genou démis » (`medicalAidGate`) → POUSSE une NOUVELLE séquelle « membre désactivé » à
 *    `location` (pas de plaie chirurgicale : le membre n'est pas amputé mais inutilisable), porteuse de
 *    `drCible`/`recoveryPenalty`/`awaitingMedicalAid`.
 * Mute `traumas` en place. No-op si l'entrée ne déclare pas d'escalade (ou, pour finger/pied, pas de plaie).
 */
export function stampCriticalEscalation(
  traumas: SequelleNeuve[],
  esc: CritEscalation | undefined,
  location: HitLocation,
  ref: Combatant,
  rng: RNG,
  existing: Trauma[] = [],
  /** ENJEU (#1117) POSÉ sur le nœud `critTrigger` à l'armement — la rangée qui arme EST le foyer, et
   *  seul ce point la connaît (la séquelle, elle, ne porte que son nœud). Il voyage avec le Trauma. */
  enjeu: FlowTestNode['test']['stake'] = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  if (!esc) return;
  // La PLAIE chirurgicale est le PORTEUR de l'escalade — `perRound` (« Main ouverte », LDB 18 l.122) comme
  // `apresDelai` (« Pied écrasé », l.180) vivent SUR elle. L’op `amputer` la pose à la porte, APRÈS
  // ce point : l'escalade la CRÉE donc elle-même. UNE écriture de cette création, partagée par les deux
  // escalades ; l'op `amputer` dédoublonne par membre (`estPlaieAmputation`), la plaie reste unique.
  let plaie = traumas.find((t) => estPlaieAmputation(t, cat));
  const plaieOuCreee = (): SequelleNeuve => {
    if (!plaie) { plaie = plaieDAmputation(location, cat); traumas.push(plaie); }
    return plaie;
  };
  if (esc.perRound) { const p = plaieOuCreee(); p.perRound = { ...esc.perRound }; p.awaitingMedicalAid = true; }
  if (esc.apresDelai) {
    const p = plaieOuCreee();
    p.amputateAfterDays = resolveFormula(esc.apresDelai.jours, ref, rng, undefined, undefined, undefined, undefined, undefined, undefined, cat);
    p.amputateSequel = esc.apresDelai.versTraumaId;
  }
  if (esc.medicalAidGate) {
    const g = esc.medicalAidGate;
    traumas.push({
      label: g.label,
      location,
      ops: g.disable.map((o) => ({ ...o })),
      awaitingMedicalAid: true,
      drCible: g.drCible,
      recoveryPenalty: g.recoveryPenalty.map((o) => ({ ...o })),
    });
  }
  if (esc.bleedOnReinjury) {
    // Plaie « réouverte » (LDB 18 l.101/118/143/145/148/175 ; AA 07 l.119/147/149/152/175) : séquelle
    // chirurgicale portant `bleedOnReinjury` à `location` — la Chirurgie la retire (`needsSurgery`), le
    // déclencheur `reinjuryBleed` la lit au point d'application des Dégâts localisés.
    traumas.push({ label: esc.bleedOnReinjury.label, location, bleedOnReinjury: esc.bleedOnReinjury.amount, needsSurgery: true });
  }
  if (esc.onHealGrant) {
    // « Une fois que la blessure est guérie… » (LDB 18 l.61/72) : marqueur de la Blessure critique EN COURS de
    // guérison, porteur de la cicatrice à octroyer. La guérison (retrait des États `whenClear`) est détectée par
    // `settleHealedCriticals` au point unique de retrait d'État (`removeCondition`).
    const label = tr('tra.healingScar', { label: traumaFicheById(esc.onHealGrant.scar, cat).label });
    traumas.push({ label, location, onHealGrant: { scar: esc.onHealGrant.scar, whenClear: [...esc.onHealGrant.whenClear] } });
  }
  if (esc.onNextCritWhileCondition) {
    // « Commotion cérébrale » (LDB 18 l.74) : séquelle porteuse d'un `critTrigger` — tant que le personnage
    // porte `whileCondition`, un critique subséquent à `location` impose le nœud `test`. Dédupliquée (une
    // même Localisation+État n'arme qu'un seul déclencheur : plusieurs commotions ne multiplient pas le Test).
    const n = esc.onNextCritWhileCondition;
    const same = (t: SequelleNeuve) => t.critTrigger?.whileCondition === n.whileCondition && t.critTrigger?.location === n.location;
    if (!existing.some(same) && !traumas.some(same)) {
      const noeud = structuredClone(n.test);
      traumas.push({
        label: n.label,
        location,
        critTrigger: { location: n.location, whileCondition: n.whileCondition, test: { ...noeud, test: poserEnjeu(noeud.test, enjeu) } },
      });
    }
  }
}

/**
 * Séquelles POST-guérison (LDB 18 l.61 « Blessure spectaculaire » / l.72 « Nez cassé ») : « Une fois que la
 * blessure est guérie… ». La guérison d'une Blessure critique est définie par le RAW (« Guérir les Blessures
 * critiques », l.304 : « pas guéries tant que tous les États associés n'ont pas été retirés et que tous les
 * modificateurs non permanents n'ont pas été supprimés ») → pour chaque marqueur `onHealGrant` dont AUCUN des
 * États `whenClear` n'est plus porté : retire le marqueur, décompte la Blessure critique (`criticalWounds`) et
 * octroie la cicatrice (fiche `scar`, séquelle PERMANENTE visible/éditable). Appelé au POINT UNIQUE de retrait
 * d'État (`removeCondition`) — l'instant où le dernier État associé tombe. Idempotent (le marqueur retiré ne
 * refait pas feu). Mute `c`, renvoie le journal. */
export function settleHealedCriticals(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const carriers = (c.traumas ?? []).filter((t) => t.onHealGrant);
  if (!carriers.length) return [];
  const log: string[] = [];
  for (const t of carriers) {
    const g = t.onHealGrant!;
    if (g.whenClear.some((name) => (c.conditions ?? []).some((x) => x.id === name))) continue; // LDB 18 l.304 : un État associé encore porté ⇒ Blessure critique non guérie
    if (c.criticalWounds) c.criticalWounds = Math.max(0, c.criticalWounds - 1); // la Blessure critique est guérie (l.304)
    const scar = traumaById(g.scar, t.location, cat);
    c.traumas = avecSequelles(c.traumas, [scar]).filter((x) => x !== t);
    log.push(tr('tra.scarLeft', { name: nomDe(c), label: scar.label }));
  }
  return log;
}

/** Déclencheurs d'escalade (« Commotion cérébrale » : autre critique à la tête pendant Exténué → Test de
 *  Résistance ou Inconscient, LDB 18 l.74) armés sur `target` (`Trauma.critTrigger`) que le critique COURANT
 *  (à `location`) fait feu : pour chaque signature DISTINCTE dont le personnage porte l'État `whileCondition`
 *  et dont la `location` correspond (ou est absente), le nœud `test` de sauvegarde est RENDU — jamais roulé :
 *  l'appelant (`noyau`) l'ouvre par la porte, dans le geste du critique qui l'a fait feu. Lu au point unique de
 *  résolution (`resolveCritique`) ; PUR, aucun RNG. */
export function fireCritTriggers(target: Combatant, location: HitLocation): FlowTestNode[] {
  const out: FlowTestNode[] = [];
  const seen = new Set<string>();
  for (const t of target.traumas ?? []) {
    const trig = t.critTrigger;
    if (!trig) continue;
    if (trig.location && trig.location !== location) continue;
    if (!(target.conditions ?? []).some((c) => c.id === trig.whileCondition)) continue;
    const key = `${trig.location ?? ''}|${trig.whileCondition}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trig.test);
  }
  return out;
}

/** États Hémorragique octroyés par la RÉOUVERTURE des plaies critiques de `c` (LDB 18 / AA 07) lorsqu'il
 *  subit un nouveau Dégât à `location` : somme des `bleedOnReinjury` des plaies encore ouvertes (non
 *  recousues par Chirurgie) À CETTE Localisation. Un Dégât NON localisé (zone, chute) n'en rouvre aucune
 *  (RAW « Dégâts à cette Localisation ») ; plusieurs plaies gatées à la même Localisation CUMULENT (RAW ne
 *  les fusionne pas). Lu au point d'application des Dégâts localisés (`applyAttackResult`/Projectile magique). */
export function reinjuryBleed(c: Combatant, location: HitLocation): number {
  return (c.traumas ?? []).reduce((n, t) => n + (t.location === location ? (t.bleedOnReinjury ?? 0) : 0), 0);
}

/** Séquelles « membre désactivé » (`medicalAidGate`) dont l'Aide Médicale a été reçue et qui attendent le Test
 *  étendu de Guérison de récupération (acte « Guérison » de l'Infirmerie). */
export function recoverableTraumas(c: Combatant): (Trauma & CibleEtendue)[] {
  return (c.traumas ?? []).filter((t): t is Trauma & CibleEtendue => t.drCible != null && !t.awaitingMedicalAid);
}
/** Le personnage a-t-il un membre désactivé prêt à récupérer son usage (Aide Médicale reçue) ? */
export function hasRecoverableTrauma(c: Combatant): boolean {
  return recoverableTraumas(c).length > 0;
}
/** Un membre désactivé attend-il ENCORE l'Aide Médicale (le Test de récupération est bloqué tant qu'elle
 *  n'est pas donnée, LDB 18 l.120/179 : « Après application de cette Aide… ») ? */
export function hasLimbAwaitingAid(c: Combatant): boolean {
  return (c.traumas ?? []).some((t) => t.drCible != null && t.awaitingMedicalAid);
}
/** Usage du membre RÉCUPÉRÉ (Test étendu de Guérison atteint) : retire la séquelle « membre désactivé »
 *  d'`uid` donné parmi `recoverableTraumas` (sans `uid` : la première) et renvoie ses `recoveryPenalty` (posées par l'appelant via
 *  `applyOps`, avec une durée d'horloge partagée 1d10 jours) + le journal. #193 : un `testMod{characteristic:'capacite-de-combat'}`
 *  de la `recoveryPenalty` (même donnée pour brasD/brasG) est ICI scopé à la main RÉELLE du membre — portée
 *  MEMBRE (« Tests effectués avec ce bras ») au lieu d'un `charMod` global historique. */
export function recoverDisabledLimb(c: Combatant, uid?: string): { penalty: import('./ops').GameOp[]; log: string[] } {
  const pool = recoverableTraumas(c);
  const t = uid === undefined ? pool[0] : pool.find((x) => x.uid === uid);
  if (!t) return { penalty: [], log: [tr('tra.noLimbToRehab', { name: nomDe(c) })] };
  c.traumas = (c.traumas ?? []).filter((x) => x !== t);
  const hand = mainDuBras(t.location);
  const penalty = (t.recoveryPenalty ?? []).map((o) => (hand && o.op === 'testMod' && o.characteristic === 'capacite-de-combat' ? { ...o, weaponHand: hand } : { ...o }));
  return { penalty, log: [tr('tra.limbRestored', { name: nomDe(c), label: t.label, loc: locationLabel(t.location ?? 'corps', c.bodyShape) })] };
}

/** Le personnage ne peut PAS manier d'arme à deux mains (amputation de main/bras, LDB 18 l.263) — sauf
 *  prothèse qui annule tout (Merveille d'ingénierie, LDB 73). Lu par `recomputeLoadout` via `weaponHands`
 *  — le marqueur « (2M) » de la donnée est UNIFORME mêlée ET distance (Arc/Arbalète/Arquebuse/Tromblon),
 *  donc les armes à distance bimanuelles SONT couvertes. */
export function cannotWieldTwoHanded(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  // Crochet PORTÉ et ENTRAÎNÉ (400 PX, LDB 73) : rachète entièrement la pénalité « deux mains ».
  if ((c.items ?? []).some((i) => i.trappingId === 'crochet' && i.equipped && i.prosthesisTrained)) return false;
  return pmods(c, 'maxWeaponHands', undefined, cat).some((o) => o.hands < 2);
}

/** La main `hand` est-elle PERDUE (amputation non compensée par une prothèse « tout », Merveille, LDB 73) ?
 *  Son bras : `brasDeLaMain`. Une main perdue ne peut tenir ni arme ni
 *  bouclier → `recomputeLoadout` vide le slot de loadout correspondant. (Un Crochet fournit sa PROPRE arme à
 *  part, dérivée séparément.) */
export function handAmputated(c: Combatant, hand: Main): boolean {
  const loc = brasDeLaMain(hand);
  return (c.traumas ?? []).some((t) => t.location === loc && !prosthesisCancels(c, t, 'all') && opsOfType(traumaOps(t), 'maxWeaponHands').some((o) => o.hands < 2));
}

/** Les Blessures Critiques d'un personnage qui nécessitent la Chirurgie (amputation, fracture majeure). */
export function surgeryTraumas(c: Combatant): Trauma[] {
  return (c.traumas ?? []).filter((t) => t.needsSurgery);
}

/** Retire le trauma chirurgical d'`uid` donné PARMI les blessures chirurgicales (le joueur choisit
 *  quelle Blessure Critique opérer s'il y en a plusieurs ; sans `uid` : la première), opération réussie ;
 *  décrémente `criticalWounds`. Mute `c`, renvoie le journal. Les dégâts et l'Infection de l'opération (LDB 10 l.184)
 *  sont appliqués par l'appelant (`medicFlow`) : ils dépendent de `loseWounds`/`addCondition`, hors de ce module pur. */
export function removeSurgicalTrauma(c: Combatant, uid?: string): string[] {
  const surg = surgeryTraumas(c);
  const t = uid === undefined ? surg[0] : surg.find((x) => x.uid === uid);
  if (!t) return [tr('tra.noSurgicalWound', { name: nomDe(c) })];
  c.traumas = (c.traumas ?? []).filter((x) => x !== t);
  if (!t.cosmetic && c.criticalWounds) c.criticalWounds = Math.max(0, c.criticalWounds - 1); // une cicatrice n'est pas une Blessure critique comptée (déjà décomptée à la guérison)
  return [tr('tra.surgeryDone', { name: nomDe(c), label: t.label, loc: locationLabel(t.location ?? 'corps', c.bodyShape) })];
}

/** Le personnage a-t-il un trauma que la Compétence Guérison peut encore traiter ?
 *  Déchirure ou fracture dans sa fenêtre de pose (l.204), dont le jet unique (l.222) n'a pas été employé. */
export function hasTreatableTrauma(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (c.traumas ?? []).some((t) => eligibleForHeal(t, cat));
}

function eligibleForHeal(t: Trauma, cat: Catalogue): boolean {
  // Un seul jet de Guérison par trauma (l.222 : « une seule fois ») — l'échec consomme aussi le jet.
  if (t.recoveryDays == null || t.healAccelerated) return false;
  if (t.kind === 'dechirure') return true;
  // LDB 18 l.204
  return t.kind === 'fracture' && !t.fractureSet && t.recoveryTotal != null && t.recoveryDays > t.recoveryTotal - joursParSemaine(cat);
}

/**
 * Soin assisté d'un trauma par la Compétence Guérison (LDB 18). Le JET est consommé, réussi ou
 * non (l.222 : « vous ne pouvez obtenir cet avantage qu'une seule fois ») — sans quoi, sans MJ,
 * on relancerait gratuitement jusqu'au succès. Sur un succès :
 *  - déchirure MINEURE (l.222) → raccourcit la convalescence de **1 jour + 1 par DR** ;
 *  - déchirure MAJEURE (l.231 : « n'aura d'autre intérêt que de vous informer que vous ne pourrez pas
 *    utiliser la Localisation touchée tant que la rémission ne sera pas complète ») → AUCUNE accélération ;
 *    la Guérison ne fait que DIAGNOSTIQUER le délai restant (jours avant réutilisation du membre) ;
 *  - fracture dans la semaine (l.204) → « réduite » (bandée) ⟹ pas de Test de Résistance de fin.
 */
export function treatTrauma(c: Combatant, dr: number, success = true, cat: Catalogue = catalogueDuProcessus()): string[] {
  const t = (c.traumas ?? []).find((t) => eligibleForHeal(t, cat));
  if (!t) return [tr('tra.nothingTreatable', { name: nomDe(c) })];
  t.healAccelerated = true; // ce trauma a eu son jet de Guérison (l.222)
  if (!success) return [tr('tra.treatFailed', { name: nomDe(c), label: t.label })];
  if (t.kind === 'fracture') {
    t.fractureSet = true;
    return [tr('tra.fractureSet', { name: nomDe(c), loc: locationLabel(t.location ?? 'corps', c.bodyShape) })];
  }
  if (t.severity === 'majeur') { // déchirure majeure : la Guérison n'accélère rien, elle DIAGNOSTIQUE (l.231)
    return [tr('tra.tornDiagnosed', { name: nomDe(c), loc: locationLabel(t.location ?? 'corps', c.bodyShape), days: t.recoveryDays ?? 0 })];
  }
  const cut = 1 + Math.max(0, dr);
  t.recoveryDays = Math.max(0, (t.recoveryDays ?? 0) - cut);
  return [tr('tra.recoveryShortened', { name: nomDe(c), label: t.label, cut, left: t.recoveryDays })];
}

/** Une prothèse ÉQUIPÉE (portée — `items` avec `equipped`, LDB 73 « Enc 0 quand portées ») annule-t-elle
 *  l'`aspect` de la séquelle `t` ? Une prothèse `cancels:'all'` (Merveille d'ingénierie, Nez doré…) annule
 *  tout dès le PORT, sans entraînement (LDB 73 : « ignorer complètement »). Une prothèse `cancels:'movement'`
 *  (Fausse jambe) est PALIÈRE (l.23) : le simple port ne lève RIEN ici (il n'ignore que 1 PM, restauré
 *  POST-halving par `prosthesisMoveRestore`/`effectiveMovement`) ; il faut l'entraînement 100 PX
 *  (`prosthesisMoveTrained`) pour lever le ÷2, et 200 PX (`prosthesisTrained`) pour lever AUSSI l'Esquive.
 *  La simple POSSESSION (objet au sac, non porté) ne suffit jamais. */
function prosthesisCancels(c: Combatant, t: Trauma, aspect: 'movement' | 'all'): boolean {
  if (!t.prosthesis?.length) return false;
  return t.prosthesis.some((p) => {
    const worn = (c.items ?? []).find((i) => i.trappingId === p.id && i.equipped);
    if (!worn) return false;
    if (p.cancels === 'all') return true;
    if (worn.prosthesisTrained) return true; // 200 PX : mouvement + Esquive (Fausse jambe, LDB 73)
    return aspect === 'movement' && !!worn.prosthesisMoveTrained; // 100 PX : mouvement seul
  });
}

/** Palier d'entraînement d'une prothèse, tel que son entrée de catalogue le DÉCLARE (LDB 73). */
export type ProsthesisTier = NonNullable<import('../data').TrappingData['prosthesisTraining']>[number];

/** Un palier est-il DÉJÀ acquis sur cet objet ? `grants` → son drapeau ; `reduces` seul → la tranche
 *  est comptée dans le total racheté (`prosthesisReduced`), `cumul` étant le total attendu jusqu'ici. */
function tierAcquis(it: ItemInstance, tier: ProsthesisTier, cumul: number): boolean {
  if (tier.grants) return tier.grants === 'movement' ? !!it.prosthesisMoveTrained : !!it.prosthesisTrained;
  return (it.prosthesisReduced ?? 0) >= cumul;
}

/** PROCHAIN palier d'entraînement ACHETABLE d'une prothèse portée (LDB 73) : le premier palier DÉCLARÉ
 *  (`TrappingData.prosthesisTraining`, dans l'ordre) qui reste à acquérir — un aspect à lever (`grants`)
 *  ou une tranche de pénalité à racheter (`reduces`, l.19). `undefined` si l'objet n'est pas une prothèse
 *  entraînable, n'est pas porté, ou est déjà entièrement maîtrisé.
 *  SOURCE UNIQUE partagée par l'écran d'Avancement et `entrainerLaProthese` (noyau/partyFlow.ts). */
export function nextProsthesisTier(it: ItemInstance): ProsthesisTier | undefined {
  if (!it.equipped) return undefined;
  const tiers = it.prosthesisTraining ?? [];
  let cumul = 0;
  for (const tier of tiers) {
    cumul += tier.reduces ?? 0;
    if (!tierAcquis(it, tier, cumul)) return tier;
  }
  return undefined;
}

/** Acquiert un palier sur l'objet (mute) — SOURCE UNIQUE de la projection palier → état de l'objet. */
export function grantProsthesisTier(it: ItemInstance, tier: ProsthesisTier): void {
  if (tier.reduces) it.prosthesisReduced = (it.prosthesisReduced ?? 0) + tier.reduces;
  if (tier.grants === 'movement') it.prosthesisMoveTrained = true;
  else if (tier.grants === 'all') it.prosthesisTrained = true;
}

/** Points de pénalité de combat RACHETÉS par les prothèses PORTÉES (LDB 73 l.19 — Crochet : « racheter
 *  la pénalité de -20 à tous les Tests impliquant deux mains pour 100 PX pour chaque tranche de 5 »).
 *  Somme les tranches acquises ; lu par `amputationCombatPenalty`, qui la soustrait de la pénalité de
 *  main perdue. ANGLE MORT ASSUMÉ : la prothèse n'a pas de Localisation propre — deux mains perdues et
 *  un seul crochet réduiraient les DEUX pénalités. */
export function prosthesisPenaltyBuyback(c: Combatant): number {
  return (c.items ?? []).reduce((s, i) => s + (i.equipped ? (i.prosthesisReduced ?? 0) : 0), 0);
}

/** Fausse jambe (ou faux pied) PORTÉE mais PAS entraînée au Mouvement (100 PX) : le port de BASE (gratuit)
 *  « permet d'ignorer 1 Point de Mouvement perdu par la perte de votre membre » (LDB 73 l.23) — restauré
 *  POST-halving par `effectiveMovement`, puisque le ÷2 de la séquelle SURVIT tant que les 100 PX ne sont
 *  pas dépensés (`prosthesisCancels`). +1 par trauma de jambe concerné (une prothèse par membre perdu). */
export function prosthesisMoveRestore(c: Combatant): number {
  let n = 0;
  for (const t of c.traumas ?? []) {
    if (!t.prosthesis?.length || !traumaOps(t).some((o) => o.op === 'moveScale')) continue;
    if (prosthesisCancels(c, t, 'movement')) continue; // ÷2 déjà levé (100/200 PX) : rien à restaurer en plus
    const worn = t.prosthesis.some((p) => (c.items ?? []).find((i) => i.trappingId === p.id && i.equipped));
    if (worn) n += 1;
  }
  return n;
}


/** La séquelle `t` découle-t-elle d'une AMPUTATION/perte de membre-organe (LDB 18 l.239-285) ? Keyée
 *  par `traumaId` STABLE (`TraumaFiche.amputation` en donnée) — jamais par le `label` d'affichage. */
function isAmputationTrauma(t: SequelleNeuve, cat: Catalogue): boolean {
  return entreeDe('traumas', t.traumaId, cat)?.amputation === true;
}

/** Insensible à la douleur (LDB 85 l.195) : les pénalités de Blessures Critiques NE DÉCOULANT PAS
 *  d'amputations sont ignorées (les États restent subis). Pur — lit le trait sur `c.traits`. */
function painlessIgnores(c: Combatant, t: Trauma, cat: Catalogue): boolean {
  return isPainless(c.traits, cat) && !isAmputationTrauma(t, cat);
}

/** Quels « annulateurs » neutralisent chaque `kind` d'effet passif — TABLE de la fondation unifiée
 *  (LDB 17 Détermination / 85 Insensible / 73 prothèse). Le `kind` (flag de typage) → ses annulateurs. */
const PASSIVE_CANCELLERS: Record<PassiveKind, ('determination' | 'painless' | 'prosthesis-all' | 'prosthesis-move')[]> = {
  douleur: ['determination', 'painless', 'prosthesis-all'],
  mobilite: ['determination', 'painless', 'prosthesis-move'],
  structurel: ['prosthesis-all'],
  sensoriel: [],
  maladie: [], // LDB 17 l.59-61 n'ouvre la Détermination QUE sur Psychologie / modificateurs de Critique / retrait d'UN État — la fenêtre de conscience de LDB 20 l.170 suspend la SOURCE qui porte l'État (`suspendSource`), pas le canal
  faim: [], // annulé par `noHunger` (flag de sort) — géré à la source Faim (P2), pas par une prothèse de séquelle
  magique: [], // effet actif : rien ne l'annule (il expire) ; pool selon sa source (`poolDeNonCumul`)
  etat: [], // État (LDB 16) : annulé NON PAS ici mais par le flag de combat `ignoreStatePenalties` (au consommateur) ; pool des États (LDB 16 l.13)
  ivresse: [], // Ivresse (LDB 09) : gaté à la SOURCE par le flag `drunkIgnore` (Détermination, 1 Round)
  intrinseque: [],
};

const DETERMINATION_CANCELLER_ID = 'determination-crit';

/** LDB 17 l.60 */
export const annulateurDeSequelles = Object.freeze({
  id: DETERMINATION_CANCELLER_ID,
  designe: (e: Pick<ActiveEffect, 'effectId'>): boolean => e.effectId === DETERMINATION_CANCELLER_ID,
});

/** Le `kind` est-il ADDITIF (sommé dans la BASE : mutation/qualité, corps/équipement permanent) plutôt que
 *  VOLATIL (trauma/maladie/faim/sort, lu par `effectiveChar`/`traumaSkillPenalty`) ? Seuls les
 *  `charMod`/`skillMod` distinguent les deux. */
function isAdditiveKind(kind: PassiveKind | undefined): boolean {
  return (kind ?? 'intrinseque') === 'intrinseque';
}

/** `kind` DÉRIVÉ d'une op de séquelle (P0 : par type d'op ; la donnée pourra le surcharger plus tard). */
function traumaOpKind(op: GameOp): PassiveKind {
  if (op.op === 'maxWeaponHands') return 'structurel';
  if (op.op === 'senseLoss') return 'sensoriel';
  if (op.op === 'moveScale') return 'mobilite';
  return 'douleur'; // charMod / skillMod
}

/** Un effet passif SURVIT-il à l'état du combattant (Détermination/Insensible/prothèse), selon son `kind` ?
 *  `t` (la séquelle porteuse) n'est requis que pour les annulateurs liés au porteur (Insensible/prothèse) ;
 *  les sources SANS séquelle (maladie/faim — gating par Détermination seule) l'omettent. */
function modSurvives(c: Combatant, kind: PassiveKind, cat: Catalogue, t?: Trauma): boolean {
  for (const canc of PASSIVE_CANCELLERS[kind]) {
    if (canc === 'determination' && (c.activeEffects ?? []).some((e) => e.ignoreCritMods)) return false;
    if (canc === 'painless' && t && painlessIgnores(c, t, cat)) return false;
    if (canc === 'prosthesis-all' && t && prosthesisCancels(c, t, 'all')) return false;
    if (canc === 'prosthesis-move' && t && prosthesisCancels(c, t, 'movement')) return false;
  }
  return true;
}

/** Multiplie la magnitude d'une op d'État par le nombre de pions (perStack — Exténué −10/pion). Seul
 *  `testMod` (la pénalité par pion) est mis à l'échelle ; les autres ops d'État ne sont pas perStack. */
function scaleEtatOp(op: OpPassive, mult: number): OpPassive {
  if (mult === 1 || op.op !== 'testMod') return op;
  return { ...op, amount: op.amount * mult };
}

/** Ops PASSIVES des SÉQUELLES seules (`c.traumas`), `kind` résolu (surcharge de fiche > `traumaOpKind`) et
 *  gating `modSurvives` appliqué. Source UNIQUE de la branche trauma de `passiveMods` ET de la source trauma
 *  du collecteur de DR `skillDRBonus` (engine/ops), qui lit les autres sources (traits/auras/effets/objets)
 *  et n'a pas de recouvrement avec celle-ci. */
export function traumaPassiveMods(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = [];
  for (const t of c.traumas ?? []) {
    // `label` = LA séquelle porteuse (« Fracture à la jambe ») : elle porte son nom sur le Combattant,
    // donc une composante de jet issue d'elle n'a jamais à se replier sur sa famille. Aucun `src` : les
    // séquelles ne sont pas une catégorie du Codex — le NOM tient, le LIEN n'existe pas.
    for (const o of traumaOps(t)) { const kind = t.passiveKind ?? traumaOpKind(o); if (modSurvives(c, kind, cat, t)) out.push({ op: o, kind, label: t.label }); }
  }
  return out;
}

/** Le porteur montre-t-il AU MOINS un passif VISIBLE (`PassiveMod.visible`, posé au site d'émission) ?
 *  DÉRIVÉ du collecteur `passiveMods` — jamais un second balayage des maladies/séquelles : toute source
 *  qui se met à émettre du visible entre ici sans une ligne de plus. Lu par la Condition `visiblePassive`
 *  (apparence qui suscite la sympathie, LDB 09 l.97). PUR. */
export function aPassifVisible(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return passiveMods(c, cat).some((m) => m.visible === true);
}

/**
 * Collecteur UNIQUE des ops PASSIVES (`charMod`/`skillMod`/`moveScale`/`maxWeaponHands`/`senseLoss`) de TOUTES
 * les sources — POINT DE LECTURE pour effectiveChar/testValue/defenseValue/effectiveMovement/recomputeLoadout
 * (via les helpers ci-dessous), filtré par type d'op. Gating UNIFORME par `kind` (table `PASSIVE_CANCELLERS`) :
 *  - séquelle : `kind` dérivé du type d'op (`traumaOpKind`) ;
 *  - sort (ActiveEffect) : kind `magique` (expire, non annulable).
 * Le charMod de SORT reste lu par effectiveChar (e.characteristic/e.bonus) → non émis ici (pas de double comptage).
 */
export function passiveMods(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = [];
  out.push(...traumaPassiveMods(c, cat));
  // LDB 20 l.157-159 ; LDB 18 l.340, l.342
  if (c.diseases?.length && modSurvives(c, 'maladie', cat)) {
    out.push(...diseasePassiveOps(c, cat));
  }
  const faim = { kind: 'faim' as const, src: RULE_REF['faim-et-soif'] };
  if (c.hunger && modSurvives(c, 'faim', cat)) {
    for (const key of CHAR_KEYS) for (const mod of hungerCharPenalties(c, key)) out.push({ op: { op: 'charMod', characteristic: key, mod }, ...faim });
  }
  if (c.thirst && modSurvives(c, 'faim', cat)) { // LDB 18 l.340.
    for (const key of CHAR_KEYS) for (const mod of thirstCharPenalties(c, key)) out.push({ op: { op: 'charMod', characteristic: key, mod }, ...faim });
  }
  // Ivresse (LDB 09 l.475) : kind `ivresse`. Gaté à la
  // SOURCE par la Détermination : « ignorer les modificateurs négatifs de l'ivresse » (flag `drunkIgnore`).
  if (c.drunk && !hasActiveFlag(c, 'drunkIgnore')) {
    for (const key of CHAR_KEYS) for (const mod of drunkCharPenalties(c, key)) out.push({ op: { op: 'charMod', characteristic: key, mod }, kind: 'ivresse', label: tr('tra.kindIvresse'), src: { category: 'skills', id: 'resistance-a-l-alcool' } });
  }
  // États (LDB 16) : leur `passive: OpPassive[]` (pénalité de Test → `testMod`, bonus à l'attaquant →
  // `incomingAttackMod`, échelle de Mouvement…) émis kind `etat` (pool NON-CUMUL, le pire seul, LDB 16 l.13).
  // La magnitude d'un `testMod` est multipliée par les pions quand l'entrée porte `perStack` (LDB 16 l.11) ;
  // le gate de combat `ignoreStatePenalties` est appliqué au point de LECTURE (combatTestPenalty).
  for (const cond of c.conditions ?? []) {
    const ed = entreeDe('etats', cond.id, cat);
    if (!ed?.passive?.length) continue;
    const mult = ed.perStack ? Math.max(1, cond.value ?? 1) : 1; // Exténué −10/pion (LDB 16 l.90)
    for (const op of ed.passive) out.push({ op: scaleEtatOp(op, mult), kind: 'etat', src: { category: 'etats', id: cond.id } });
  }
  // États PSYCHOLOGIQUES (LDB 21, `psychology.json`) : leur `passive` (Frénésie → `sbBonus +1`) émis dans le
  // MÊME pool `etat` que les États — MÊME folding générique, zéro chemin parallèle. Inerte sans `passive`.
  for (const p of c.psychState ?? [])
    for (const op of entreeDe('psychologies', p.type, cat)?.passive ?? []) out.push({ op, kind: 'etat', src: { category: 'psychologies', id: p.type } });
  // Mutations de Corruption (LDB 19) : modifs PERMANENTES du corps → leur `passive: OpPassive[]` (vocab unifié,
  // `mutations.json`) émis tel quel en kind `intrinseque`, COMME les traits. (L'armure naturelle apAll/
  // apLocations est lue à part par recomputeLoadout.) Lu inline (la donnée `c.mutations` est sur le Combatant).
  // `src` = LA mutation émettrice : c'est elle qui NOMME la chip du jet (« −20 Visage inversé ») et
  // ouvre sa fiche — jamais la famille anonyme (`srcLabel`, patron des États).
  // `label` : une mutation MAISON (hors `mutations.json`) n'a pas de fiche — elle se nomme par son
  // libellé propre plutôt que par son id brut (arbitrage hors-catalogue, cf. `passivePartLine`).
  for (const m of c.mutations ?? []) for (const op of m.passive ?? []) out.push({ op, kind: 'intrinseque', src: { category: 'mutations', id: m.id }, label: m.label });
  // Qualités d'objet équipées (LDB 60), producteurs sans cycle (wearPenalty est une feuille) : objet Laid →
  // −Soc aux Tests sociaux (testMod char-qualifié) ; port d'armure → −N% par compétence (skillMod, intrinsèque).
  out.push(...wornSocialMods(c)); // une entrée PAR qualité émettrice (`src` = la qualité : « −10 Laid »)
  out.push(...qualityWearMods(c));
  // Objets PORTÉS (equipped) ou TENUS (arme du loadout actif `c.weapons`) : leur `passive: OpPassive[]`
  // (skillMod des Bésicles…) émis kind 'intrinseque' — comme les mutations. Les objets RANGÉS (inside) ne
  // comptent pas (ni equipped ni tenus). Lu par `passiveSkillSum` → `testValue`.
  for (const it of c.items ?? []) {
    if (!isHeld(c, it) || !it.trappingId) continue;
    for (const op of it.passive ?? []) out.push({ op, kind: 'intrinseque', src: { category: 'trappings', id: it.trappingId }, label: it.label });
  }
  // Traits à modificateur de PROFIL appliqués en DIRECT (LDB 85 : Élite/Coriace/Brutal/Rapide… facultatifs,
  // statbloc d'éditeur, traits accordés) — leurs `PassiveMod` (vocab GameOp unifié, `TraitData.passive`) émis
  // TELS QUELS. Les traits INHÉRENTS d'un profil bestiaire FINAL ne sont PAS dans `liveTraits` (déjà cuits dans
  // `characteristics`/`movement`) → zéro double-compte. Les consommateurs (passiveCharSum/passiveMoveMod) somment.
  if (c.liveTraits?.length) out.push(...traitPassiveMods(c.liveTraits, cat));
  // Talents POSSÉDÉS (LDB 10) : leur `passive: OpPassive[]` (Coup puissant, Dur à cuire… ou Frénésie →
  // grantFreeAttack) émis kind `intrinseque`, par niveau — comme les traits. Disjoint → zéro double-compte.
  out.push(...talentPassiveMods(c, cat));
  for (const e of c.activeEffects ?? []) {
    // `src`/`label` = L'EFFET émetteur : un `skillMod` de SORT doit s'annoncer au nom de son sort, pas
    // au repli de famille de son seau (`kind:'magique'` tombe côté volatil, donc « Séquelle » —
    // un sort temporaire s'y annonçait comme une mutilation permanente).
    // Canal UNIQUE des passifs d'effet (#1695, `ActiveEffect.passive`) : toute op qu'un effet porte
    // s'annonce ICI au nom de l'effet, donc suspendable (`sourceSuspended`). Une op `condition` y devient
    // un pion DÉRIVÉ que la réconciliation pose et retire AVEC l'effet (LDB 48 l.495).
    for (const op of e.passive ?? []) out.push({ op, kind: 'magique', src: effectRef(e), label: e.label, duration: e.duration });
  }
  // SUSPENSION d'une source (`engine/suspension.ts`) : tout ce qu'une source suspendue émet est écarté
  // ICI, au collecteur unique — aucun consommateur n'a à connaître le mécanisme. Les émetteurs SANS
  // `src` (séquelles) ne sont pas suspendables : rien ne les nomme.
  // (#1695) Une fenêtre de Détermination NOMME l'État qu'elle écarte (LDB 17 l.61, « Retirez un État ») :
  // le mod interrogé porte son id quand c'est une op `condition`, et lui seul tombe.
  return out.filter((m) => !sourceSuspended(c, m.src, m.op.op === 'condition' ? m.op.id.id : undefined));
}

/** Ops PASSIVES de type `op` collectées (kind aplati), filtrées par mode de combinaison quand il importe :
 *  `additive===false` → volatil (trauma/maladie/sort) ; `additive===true` → Σ dans la base (mutation/qualité) ;
 *  absent → toutes (pour les op-types dont la combinaison ne dépend pas du kind : moveScale/maxWeaponHands). */
function pmodsFull(c: Combatant, op: OpPassive['op'], additive: boolean | undefined, cat: Catalogue): PassiveMod[] {
  return filtrerPmods(passiveMods(c, cat), op, additive);
}

/** `pmodsFull` repliée sur la liste `mods` déjà collectée. */
function filtrerPmods(mods: readonly PassiveMod[], op: OpPassive['op'], additive: boolean | undefined): PassiveMod[] {
  return mods.filter((m) => m.op.op === op && (additive == null || isAdditiveKind(m.kind) === additive));
}

/** Idem, réduit aux OPS seules — pour les lectures qui n'ont que faire de la provenance (`src`). */
function pmods<K extends OpPassive['op']>(c: Combatant, op: K, additive: boolean | undefined, cat: Catalogue): Extract<OpPassive, { op: K }>[] {
  return pmodsFull(c, op, additive, cat).map((m) => m.op as Extract<OpPassive, { op: K }>);
}

/** Le Mouvement est-il réduit de moitié (séquelle de jambe ou autre source `moveScale`) ? Lu par `effectiveMovement`. */
export function traumaMovementHalved(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return pmods(c, 'moveScale', undefined, cat).length > 0;
}


/** Σ des `attrMod` de l'attribut `attr` parmi `mods`, évalués sur `ref` avant tout jet (#3060). */
export function sommeAttrMods(mods: readonly PassiveMod[], attr: 'wounds' | 'fortune' | 'resolve', ref: Combatant | LectureDeCarac | Referent, cat: Catalogue = catalogueDuProcessus()): number {
  return mods.reduce((s, m) => s + (m.op.op === 'attrMod' && m.op.attr === attr ? valeurSansTirage(m.op.mod, ref, cat) : 0), 0);
}

/** Les `charMod` ADDITIFS (mutation/qualité, kind `intrinseque`) pour la Caractéristique `key`, chacun nommé par
 *  son émetteur (`passivePartLine`). MyEdO/game#5815 */
export function passiveCharLines(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof passivePartLine>[] {
  return charModsAdditifs(passiveMods(c, cat), key).map((m) => passivePartLine(m, (m.op as Extract<GameOp, { op: 'charMod' }>).mod, cat));
}

/** Les `charMod` ADDITIFS de `mods` pour la Caractéristique `key` (`passiveCharLines`). */
function charModsAdditifs(mods: readonly PassiveMod[], key: CharKey): PassiveMod[] {
  return filtrerPmods(mods, 'charMod', true).filter((m) => m.op.op === 'charMod' && m.op.characteristic === key);
}

/** Σ des `charMod` ADDITIFS (`passiveCharLines`) — sommés dans la BASE par `effectiveChar` (un corps transformé n'est
 *  pas un bonus magique : hors pool des Sorts). */
export function passiveCharSum(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): number {
  return sommeCharModsAdditifs(passiveMods(c, cat), key);
}

/** `passiveCharSum` repliée sur la liste `mods` déjà collectée pour le porteur (`passiveMods`). */
export function sommeCharModsAdditifs(mods: readonly PassiveMod[], key: CharKey): number {
  return charModsAdditifs(mods, key).reduce((s, m) => s + (m.op as Extract<GameOp, { op: 'charMod' }>).mod, 0);
}

/** Σ de TOUS les `moveMod` (modif ADDITIVE de Mouvement — mutation `intrinseque` + sort `magique`), additifs
 *  par nature quel que soit le kind. Lu par `effectiveMovement` (sommé avant tout demi-Mouvement). */
export function passiveMoveMod(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return pmods(c, 'moveMod', undefined, cat).reduce((s, o) => s + o.mod, 0);
}

/** Σ des `skillMod` ADDITIFS (mutation/qualité/port d'armure, kind `intrinseque`) s'appliquant au Test `skill`
 *  (skillId STABLE) — match EXACT par id. Lu par `testValue` ; distinct des pénalités de séquelles
 *  (`traumaSkillPenalty`). */
export function passiveSkillParts(c: Combatant, skill: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  if (!skill) return [];
  return pmodsFull(c, 'skillMod', true, cat).filter((m) => (m.op as Extract<GameOp, { op: 'skillMod' }>).skill.id === skill);
}

/** Σ de `passiveSkillParts` — SOURCE UNIQUE (l'affichage et le jet lisent les mêmes composantes). */
export function passiveSkillSum(c: Combatant, skill: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return passiveSkillParts(c, skill, cat).reduce((s, m) => s + (m.op as Extract<GameOp, { op: 'skillMod' }>).mod, 0);
}

/** Modificateurs de TEST char-qualifiés PASSIFS (`testMod{characteristic}`) pour la Caractéristique `charKey` — mutation
 *  (Visage inversé −20 Soc), objet (Laid), symptôme (Fièvre, LDB 20 l.170), séquelle (Cécité, LDB 18 l.273).
 *  N'altèrent PAS la Caractéristique (≠ charMod, donc hors stats dérivées) : sommés au seul Test
 *  (LDB 14 l.95). Hors les pools États (LDB 16 l.13) et Sorts (LDB 46 l.119). Lus par `testValue` et
 *  `combatValueModParts`. */
export function passiveTestModParts(c: Combatant, charKey: CharKey, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  return passiveMods(c, cat).filter((m) => m.op.op === 'testMod' && m.op.characteristic === charKey && m.kind !== 'etat' && m.kind !== 'magique');
}

/** Σ de `passiveTestModParts` — SOURCE UNIQUE (l'affichage et le jet lisent les mêmes composantes). */
export function passiveTestMod(c: Combatant, charKey: CharKey, cat: Catalogue = catalogueDuProcessus()): number {
  return passiveTestModParts(c, charKey, cat).reduce((s, m) => s + (m.op as Extract<GameOp, { op: 'testMod' }>).amount, 0);
}

/** Les `testMod` GLOBAUX (sans `characteristic`) portés par les MALADIES actives (kind `maladie`), UN PAR
 *  symptôme émetteur — pénalité « −N à TOUS les Tests » (Crampes abdominales −20, MSRC 16 l.152). NON
 *  exprimable en `charMod` (qui fausserait les stats DÉRIVÉES — SB/BE/Mouvement/PB max). Additive et
 *  CUMULATIVE avec les États (LDB 16 l.13).
 *  SOURCE UNIQUE de la Σ (`passiveGlobalTestMod`) ET des lignes NOMMÉES du détail de jet
 *  (`combatTestPenaltyParts`, conditions.ts) : le `src` de chaque `PassiveMod` porte le symptôme. */
export function passiveGlobalTestParts(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  return passiveMods(c, cat)
    .filter((m) => m.kind === 'maladie' && m.op.op === 'testMod' && (m.op as Extract<GameOp, { op: 'testMod' }>).characteristic == null);
}

/** Σ de `passiveGlobalTestParts`. Consommée par `testStatePenalty`/`combatTestPenalty` (conditions.ts),
 *  à côté des `testMod` GLOBAUX des effets actifs (modificateur de Sort). */
export function passiveGlobalTestMod(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return passiveGlobalTestParts(c, cat).reduce((s, m) => s + (m.op as Extract<GameOp, { op: 'testMod' }>).amount, 0);
}

/**
 * Un `PassiveMod` du collecteur rendu en composante NOMMÉE — CONVERTISSEUR UNIQUE `PassiveMod` →
 * composante, partagé par TOUS les canaux (`skillMod`/`testMod` → `skills.testValueParts` ;
 * `charMod` → `traumaCharPenaltiesLabeled` → modale d'attaque). #1153.
 *  - le NOM vient de l'ENTITÉ ATTACHÉE, qui le porte toujours (`Combatant.mutations` stocke l'objet
 *    COMPLET, `ItemInstance` et `Trauma` portent leur `label`…) ; le catalogue n'est interrogé
 *    (`refLabel`) que lorsque l'émetteur n'a fourni QUE son id.
 *  - le LIEN Codex vient du CATALOGUE, qui peut ne pas l'avoir (id absent du
 *    catalogue) : `ref` n'est posée que si l'id RÉSOUT, pour ne jamais offrir une chip morte. Elle
 *    est TOUJOURS déclarée (`undefined` sinon) : le producteur affirme avoir cherché le lien, il ne
 *    l'omet pas en silence (cliquet #1078, `rule-refs.test.ts`).
 * `amount` : la magnitude de l'op, que le lecteur connaît (les op-types la nomment différemment —
 * `mod` pour `skillMod`/`charMod`, `amount` pour `testMod`). Libellé VIDE = l'émetteur n'a ni entité
 * ni id.
 */
export function passivePartLine(m: PassiveMod, amount: number, cat: Catalogue = catalogueDuProcessus()): { label: string; value: number; famille: ModFamille; ref?: CodexTarget } {
  const { src } = m;
  const entree = src && entreeDuCodex(src.category, src.id, cat);
  const ref = entree ? src : undefined;
  return { label: m.label ?? (src ? libelleDeRef(src.category, { id: src.id }, undefined, cat) : ''), value: amount, famille: 'jet', ref };
}

/** Variante ÉTIQUETÉE de `traumaCharPenalties` : mêmes valeurs, NOMMÉES par leur octroyeur via le
 *  convertisseur UNIQUE `passivePartLine` (une séquelle s'appelle « Fracture », pas « Séquelle » — le
 *  canal `charMod` dit la MÊME chose que le canal `skillMod`, #1153). `ref` accompagne le nom
 *  jusqu'à la modale d'attaque (`volatileCharLines`). Source UNIQUE : `traumaCharPenalties` en dérive. */
export function traumaCharPenaltiesLabeled(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): PenaliteDeCarac[] {
  return penalitesDeCarac(passiveMods(c, cat), key, cat);
}

type PenaliteDeCarac = { kind: PassiveKind; label: string; mod: number; ref?: CodexTarget; src?: CodexTarget };

/** `traumaCharPenaltiesLabeled` repliée sur la liste `mods` déjà collectée pour le porteur (`passiveMods`). */
export function penalitesDeCarac(mods: readonly PassiveMod[], key: CharKey, cat: Catalogue): PenaliteDeCarac[] {
  return mods
    .filter((m) => m.op.op === 'charMod' && !isAdditiveKind(m.kind) && m.op.characteristic === key && m.op.mod < 0)
    .map((m) => {
      const kind = m.kind ?? 'intrinseque';
      const mod = (m.op as Extract<GameOp, { op: 'charMod' }>).mod;
      const part = passivePartLine(m, mod, cat);
      return { kind, label: part.label || kind, mod, ref: part.ref, src: m.src };
    });
}

/** Pénalités de Caractéristique PASSIVES non-`intrinseque` (valeurs négatives, lues par `effectiveChar`) :
 *  traumatismes (LDB 18), maladies (LDB 20) et faim (LDB 18 l.342), toutes sources confondues via le collecteur.
 *  Le gating (Détermination/Insensible/prothèse selon le `kind`) est déjà appliqué par `passiveMods`. */
export function traumaCharPenalties(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): number[] {
  return traumaCharPenaltiesLabeled(c, key, cat).map((p) => p.mod);
}

/** Pénalité de mobilité/Esquive due aux traumatismes de jambe (≤ 0 ; sommée, LDB 14 l.95). Une prothèse
 *  qui annule TOUT (Merveille d'ingénierie, LDB 73) lève aussi l'Esquive ; la Fausse jambe SEULE laisse le
 *  −20 subsister tant qu'elle n'est pas ENTRAÎNÉE (200 PX, `ItemInstance.prosthesisTrained` — `entrainerLaProthese`,
 *  noyau/partyFlow.ts) : entraînée, `prosthesisCancels` l'élève à `'all'` et lève aussi l'Esquive. */
export function traumaDodgePenaltyParts(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  return pmodsFull(c, 'skillMod', false, cat).filter((m) => {
    const o = m.op as Extract<GameOp, { op: 'skillMod' }>;
    return o.skill.id === 'esquive' && o.mod < 0;
  });
}

/** Σ de `traumaDodgePenaltyParts` — SOURCE UNIQUE. */
export function traumaDodgePenalty(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return traumaDodgePenaltyParts(c, cat).reduce((s, m) => s + (m.op as Extract<GameOp, { op: 'skillMod' }>).mod, 0);
}

/** Un `skillMod` restreint à un `sense` (Surdité : « Tests de Perception basés sur l'ouïe », LDB 18)
 *  s'applique-t-il à un Test qui sollicite `testSense` ? Sans restriction (`opSense` absent, ex. Cécité —
 *  déjà scopée par compétence nommée) → toujours. Restreint mais le sens du Test COURANT est INCONNU
 *  (`testSense` absent — cas d'un appelant qui ne le précise pas) → s'applique par défaut (le sens précis
 *  d'un Test de Perception est une donnée NARRATIVE que seul l'appelant connaît, cf. Talent Sens aiguisé
 *  `manual:true`). Restreint et CONNU mais différent → exempté (surdité, LDB 18 l.277). */
function senseMatches(opSense: PairedSense | undefined, testSense: PairedSense | undefined): boolean {
  return opSense == null || testSense == null || opSense === testSense;
}

/** Pénalités permanentes à une Compétence nommée dues aux traumatismes (séquelle de fracture,
 *  LDB 18 l.202/212 — ex. −5/−10 « Langue » après une fracture à la Tête). `testSense` restreint les `skillMod`
 *  qui portent un `sense` (Surdité, LDB 18 : Perception auditive seulement — `senseMatches`) au Test COURANT ;
 *  transmis par `testValue`. Sommées (LDB 14 l.95) ; ≤ 0. */
export function traumaSkillPenaltyParts(c: Combatant, skill: string | undefined = undefined, testSense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  if (!skill) return [];
  // Esquive est porté par traumaDodgePenalty (defenseValue) → EXCLU ici.
  return pmodsFull(c, 'skillMod', false, cat).filter((m) => {
    const o = m.op as Extract<GameOp, { op: 'skillMod' }>;
    return o.skill.id !== 'esquive' && o.skill.id === skill && o.mod < 0 && senseMatches(o.sense, testSense);
  });
}

/** Σ de `traumaSkillPenaltyParts` — SOURCE UNIQUE. */
export function traumaSkillPenalty(c: Combatant, skill: string | undefined = undefined, testSense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return traumaSkillPenaltyParts(c, skill, testSense, cat).reduce((s, m) => s + (m.op as Extract<GameOp, { op: 'skillMod' }>).mod, 0);
}
