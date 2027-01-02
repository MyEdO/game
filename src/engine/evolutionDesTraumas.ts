/** L’évolution d’un traumatisme : convalescence, séquelles, cumul, aide reçue et aggravation. */
import { decompterUnCritiqueGueri, solderLesCritiques } from './suiviDesCritiques';
import { perdreLaBase } from './perteDeBase';
import { partiePerdue, prosthesisCancels, rachatDeLaProthese } from './bras';
import { regimeDesBlessures } from './regimeDesBlessures';
import {
  Combatant,
  CharKey,
  CHAR_KEYS,
  HitLocation,
  Trauma,
  Difficulty,
  UpkeepDeferTest,
  Weapon,
  locationLabel,
  type BodyShape,
  type Main,
  MAINS,
} from './types';
import { brasDeLaMain, mainDuBras } from './localisations';
import type { CritEscalation } from '../data/schemas/catalogue/criticals';
import { type FlowTestNode } from './flowCore';
import { poserEnjeu } from './enjeuDuTest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { valeurSansTirage } from './formule';
import { t as tr } from '../i18n';
import type { EntreeDuJournal } from './journal';
import { entreeDeFait, type Applique, type EtapeDeConvalescence } from './faits';
import { campOf } from './relations';
import { garanti } from '../lib/garanti';
import {
  avecSequelles,
  entreeDeConvalescence,
  entreeDeGuerison,
  entreeDePose,
  isAmputationTrauma,
  LEG,
  opsOfType,
  plaieDAmputation,
  poserLesSequelles,
  type SequelleNeuve,
  type TraumaFiche,
  traumaFicheById,
  type TraumaKind,
  type TraumaSeverity,
} from './trauma';

/** La convalescence de la séquelle neuve `t`, de sévérité `sev` : ses jours pour une déchirure, le dé que la porte leur doit pour
 *  une fracture. LDB 18 l.200, l.210, l.220, l.229 */
function convalescenceDe(kind: TraumaKind, sev: TraumaSeverity, be: number): Pick<SequelleNeuve, 'recoveryDays' | 'recoveryTotal' | 'joursDus'> {
  if (kind === 'fracture') return { joursDus: { echeance: 'convalescence', de: { n: 1, sides: 10, plus: sev === 'majeur' ? 40 : 30 } } };
  const jours = Math.max(1, 30 - be) * (sev === 'majeur' ? 2 : 1);
  return { recoveryDays: jours, recoveryTotal: jours };
}

/** Écrit sur `t` l'échéance que son dé `joursDus`, tombé à `jours`, lui donne. LDB 18 l.180, l.200 */
export function echeanceTombee(t: SequelleNeuve, jours: number): void {
  const { echeance } = garanti(t.joursDus, t.location, 'dé de jours dû à la séquelle');
  delete t.joursDus;
  if (echeance === 'convalescence') t.recoveryDays = t.recoveryTotal = jours;
  else t.amputateAfterDays = jours;
}

/** La fiche de déchirure ou de fracture (`traumas.json`) d'un `{kind,severity,location}`. */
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
 *  nombre de paliers (`floor(count / taille)`, LDB 18 l.245 « pour chaque paire », l.279 « pour chaque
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
  const ops: OpPassive[] = t.crb ? structuredClone(f.effetCrb?.ops ?? []) : traumaCumulOps(f, count);
  if (t.atteinte === 'doigts' && count >= 4) ops.push({ op: 'maxWeaponHands', hands: 1 });
  if (ops.length) t.ops = ops;
  else delete t.ops;
  return t;
}

/** Le libellé d'une séquelle de fiche `f` : celui de la fiche, avec sa sévérité pour une déchirure ou une fracture. */
export function libelleDeSequelle(f: TraumaFiche): string {
  return f.kind ? `${f.label} (${f.gravite === 'majeur' ? 'Majeure' : 'Mineure'})` : f.label;
}

/** La part commune d'une séquelle POSÉE depuis la fiche `f` (`traumas.json` : mécanique = `ops`, `desc` = canon
 *  DISPLAY-ONLY) à la `location` du coup. La rangée tirée fixe le régime de la séquelle
 *  (Sauvagerie sous AA, LDB 41 l.170). Hors tirage, le catalogue le fournit. Les cumuls
 *  et la convalescence gardent ce choix. CRB 038 l.218-230+272 */
function sequelleDeFiche(f: TraumaFiche, location: HitLocation | undefined, crb: boolean): SequelleNeuve {
  const out: SequelleNeuve = {
    label: f.label,
    traumaId: f.id,
    location: location ?? 'corps',
    desc: f.desc,
    ...(f.ops ? { ops: f.ops } : {}),
    ...(f.prosthesis ? { prosthesis: f.prosthesis } : {}),
  };
  // CRB 038 l.254-302. Les pénalités LDB de ces mêmes fiches ne voyagent pas avec la séquelle.
  if (!f.kind && (f.amputation || f.effetCrb) && crb) {
    out.crb = true;
    delete out.desc;
    if (f.effetCrb?.atteinte) out.atteinte = f.effetCrb.atteinte;
    if (f.effetCrb?.ops) out.ops = structuredClone(f.effetCrb.ops);
    else delete out.ops;
  }
  if (f.cumul) setTraumaCount(out, f, 1); // séquelle cumulative : UNE unité par défaut (LDB 18 l.249/279)
  if (f.needsSurgery) out.needsSurgery = true;
  if (f.cosmetic) out.cosmetic = true;
  if (f.passiveKind) out.passiveKind = f.passiveKind;
  return out;
}

/** Instancie la séquelle SANS convalescence de la fiche `id` (amputation, cicatrice, séquelle cumulative :
 *  LDB 18 l.231-284) à la `location` du coup. Une fiche à `kind` (déchirure, fracture) a une convalescence : elle passe par
 *  `traumaAvecConvalescence`. La donnée qui en nommerait une ici est refusée au chargement (`SANS_CONVALESCENCE` aux
 *  références, `cumul` refusé à une fiche à `kind`) : ce qui lève ici est l'id lu d'une SAUVEGARDE (`amputateSequel`). */
export function traumaById(
  id: string, location: HitLocation | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  crb = regimeDesBlessures(cat).regime === 'crb',
): SequelleNeuve {
  const f = structuredClone(traumaFicheById(id, cat)); // #2097
  if (f.kind) throw new Error(`traumaById : la fiche « ${id} » (${f.kind}) a une convalescence, posée par traumaAvecConvalescence.`);
  return sequelleDeFiche(f, location, crb);
}

/** Instancie la séquelle de la fiche `id` reçue d'un coup, à la `location` du coup. Une fiche à `kind` (déchirure,
 *  fracture : une fiche par localisation et sévérité) prend sa convalescence au Bonus d'Endurance `be` (`convalescenceDe`) ; une
 *  fiche sans `kind` l'ignore. LDB 18 l.200, l.220 */
export function traumaAvecConvalescence(
  id: string,
  be: number,
  location: HitLocation | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  crb = regimeDesBlessures(cat).regime === 'crb',
): SequelleNeuve {
  const f = structuredClone(traumaFicheById(id, cat)); // #2097
  const out = sequelleDeFiche(f, location, crb);
  // Convalescence à étapes (déchirure/fracture seules). Une fracture MAJEURE « fort peu probable qu'il se soigne
  // correctement sans intervention médicale » (l.206) exige la Chirurgie.
  if (f.kind) {
    const sev: TraumaSeverity = f.gravite ?? 'mineur';
    out.kind = f.kind;
    out.severity = sev;
    out.label = libelleDeSequelle(f);
    Object.assign(out, convalescenceDe(f.kind, sev, be));
    if (crb) {
      // CRB 038 l.218-246. Ni Chirurgie ni malus en points du LDB. Les malus de Test
      // se lisent sur le membre atteint et le temps restant, y compris après un repos groupé.
      out.crb = true;
      delete out.desc;
      delete out.ops;
      if (LEG.includes(out.location) || (f.kind === 'fracture' && out.location === 'corps')) out.ops = [{ op: 'moveScale', num: 1, den: 2 }];
      if (f.kind === 'fracture' && mainDuBras(out.location)) out.ops = [{ op: 'maxWeaponHands', hands: 1 }];
    } else if (f.kind === 'fracture' && sev === 'majeur') out.needsSurgery = true;
  }
  return out;
}

/** La PLAIE chirurgicale d'une amputation (LDB 18 l.237) : la séquelle à Chirurgie dont la fiche est une amputation — au
 *  plus UNE par membre. SOURCE UNIQUE du prédicat, partagée par l'op `amputer` (qui la pose) et par
 *  `stampCriticalEscalation` (qui l'échelonne : `perRound`, `amputateAfterDays`). */
export const estPlaieAmputation = (t: SequelleNeuve, cat: Catalogue = catalogueDuProcessus()): boolean => !!t.needsSurgery && isAmputationTrauma(t, cat);

/**
 * Séquelles PERMANENTES d'une amputation (LDB 18 l.231-284) — distinctes de la plaie chirurgicale : elles
 * survivent à la Chirurgie (le membre reste absent). Instanciées depuis les `sequels` (ids de fiche
 * `traumas.json`) portés par l’op `amputer`. La latéralité (brasG/brasD, jambeG/jambeD) provient de la
 * `location` réelle du coup — hypothèse de jeu : **tout le monde est DROITIER** (main principale = brasD).
 * Une séquelle CUMULATIVE (`TraumaFiche.cumul`) reçoit ici le nombre d'unités que la LIGNE de Critique
 * fait perdre (`units` — « Perdez 1d10 dents », « un orteil par DR en dessous de 0 ») ; une séquelle NON
 * cumulative l'ignore (« perdez votre langue ET 1d10 dents »). L'agrégation et les seuils suivent
 * (`consolidateAmputations`). SOURCE UNIQUE.
 */
export function permanentAmputations(
  sequels: string[], location: HitLocation, units = 1, cat: Catalogue = catalogueDuProcessus(),
  crb = regimeDesBlessures(cat).regime === 'crb',
): SequelleNeuve[] {
  return sequels.map((id) => {
    const fiche = traumaFicheById(id, cat);
    const t = traumaById(id, location, cat, crb);
    if (fiche.cumul) setTraumaCount(t, fiche, units);
    return t;
  });
}

/** La rémission partielle de `t`, à `leftDays` jours de son terme : `null` hors de son passage. LDB 18 l.229 ; CRB 038 l.240 */
function downgradeTornMuscle(t: Trauma, leftDays: number): EtapeDeConvalescence | null {
  if (t.crb && t.kind === 'dechirure' && t.severity === 'majeur' && t.recoveryTotal != null) {
    return (t.recoveryDays ?? 0) > t.recoveryTotal / 2 && leftDays <= t.recoveryTotal / 2 ? { etape: 'remission', crb: true } : null;
  }
  const penalite = opsOfType(t.ops ?? [], 'skillMod').find((o) => o.mod === -20);
  if (t.kind !== 'dechirure' || t.severity !== 'majeur' || !penalite || t.recoveryTotal == null) return null;
  if (leftDays > t.recoveryTotal / 2) return null; // pas encore à la mi-durée
  penalite.mod = -10; // rémission partielle (LDB 18 l.229)
  return { etape: 'remission' };
}

/**
 * Séquelle PERMANENTE d'une fracture mal ressoudée (LDB 18 l.200/210) : à la fin de la convalescence, un
 * Test de Résistance raté laisse −5 (mineure) / −10 (majeure) en Agilité (Bras/Jambe/Torse) — la Tête
 * (−5/−10 Langue, compétence) est journalisée sans pénalité chiffrée (hors modèle charPenalty).
 */
function fractureSequela(severity: string, location: HitLocation, shape: BodyShape | undefined, cat: Catalogue, crb: boolean): SequelleNeuve {
  const pen = severity === 'majeur' ? -10 : -5;
  const fiche = traumaFicheById(location === 'tete' ? 'fracture-mal-ressoudee-tete' : 'fracture-mal-ressoudee-membre', cat);
  const pose = { label: tr('tra.fractureSequelaLabel', { loc: locationLabel(location, shape) }), traumaId: fiche.id, location };
  if (crb) {
    // CRB 038 l.222-230. Tête et bras n’affectent que les Tests sollicitant la zone.
    const mod = severity === 'majeur' ? -2 : -1;
    const t: SequelleNeuve = { ...pose, crb: true, fractureMalRessoudee: severity === 'majeur' ? 'majeur' : 'mineur' };
    if (location === 'corps' || LEG.includes(location)) {
      t.passiveKind = 'intrinseque';
      t.ops = [{ op: 'moveMod', mod }];
    }
    return t;
  }
  return { ...pose, desc: fiche.desc, ops: [location === 'tete' ? { op: 'skillMod', skill: { id: 'langue' }, mod: pen } : { op: 'charMod', characteristic: 'agilite', mod: pen }] };
}

/** La Difficulté des Tests de la fracture `t`, que porte sa fiche (`difficulteDeGuerison`). LDB 18 l.200-210 ; CRB 038 l.222-230 */
export function difficulteDeLaFracture(t: Pick<Trauma, 'traumaId' | 'severity' | 'location'>, cat: Catalogue): Difficulty {
  const id = t.traumaId ?? dechirureFractureFicheId('fracture', t.severity ?? 'mineur', t.location ?? 'corps');
  return garanti(traumaFicheById(id, cat).difficulteDeGuerison, id, 'Difficulté de guérison');
}

/**
 * Applique le RÉSULTAT du Test de fin de fracture (séparé du jet pour différer/influencer en cascade) :
 * un échec laisse une SÉQUELLE permanente (−5/−10 Ag, l.200/210), une réussite ressoude proprement.
 * Mute `c.traumas` (ajoute la séquelle) ; rend le fait de sa pose. La fracture résolue a déjà été retirée, et dite guérie,
 * par `tickTraumaRecovery`.
 */
export function applyFractureEnd(
  c: Combatant, success: boolean, severity: string, location: string,
  cat: Catalogue = catalogueDuProcessus(), crb = regimeDesBlessures(cat).regime === 'crb',
): Applique {
  if (success) return [];
  const t = fractureSequela(severity, location as HitLocation, c.bodyShape, cat, crb);
  const log = poserLesSequelles(c, [t], cat);
  if (t.crb && (t.location === 'corps' || LEG.includes(t.location))) perdreLaBase(c, 'agilite', severity === 'majeur' ? 20 : 10, log, cat);
  return log;
}

/**
 * Convalescence : décompte `days` jours sur chaque trauma à durée. Étapes (LDB 18) :
 *  - déchirure majeure → rémission partielle (−20→−10) au passage de la mi-durée (l.229) ;
 *  - fracture atteignant 0 → Test de Résistance de fin (`difficulteDeLaFracture`, l.200/210)
 *    SAUF si la fracture a été « réduite » (bandée, `fractureSet`, l.202) ; un échec laisse une séquelle
 *    permanente (−5/−10 Ag). Sinon le trauma disparaît (pénalités levées) + `criticalWounds`−−.
 * Le Test de fin de fracture n'est PAS roulé ici : il part à la porte (`defer`), qui en calcule la
 * valeur (`testValue` de Résistance, `LDB 18 l.200`) et l'ouvre — #1657 B3-3.
 * Pur ; mute `c`, renvoie le journal.
 */
export function tickTraumaRecovery(c: Combatant, days: number, defer: UpkeepDeferTest, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  if (!c.traumas?.length || days <= 0) return [];
  const log: EntreeDuJournal[] = [];
  const remaining: Trauma[] = [];
  const fractureTests: { severity: string; location: string; label: string; crb: boolean; difficulty: Difficulty }[] = [];
  for (const t of c.traumas) {
    // « Pied écrasé » (AA 46 l.110 / LDB) : perte définitive du membre si la Chirurgie de la plaie n'est pas
    // faite dans le délai (1d10 jours). L'opération réussie retire la plaie AVANT l'échéance (removeSurgicalTrauma)
    // → ce trauma n'existe plus ici → membre sauvé. Sinon, à l'échéance, la séquelle permanente est posée.
    if (t.amputateAfterDays != null) {
      const dLeft = t.amputateAfterDays - days;
      if (dLeft > 0) { remaining.push({ ...t, amputateAfterDays: dLeft }); continue; }
      // Délai expiré sans Chirurgie : le membre est perdu (séquelle permanente `amputateSequel`) ; la plaie
      // reste chirurgicale (le moignon exige toujours une opération), débarrassée de son décompte d'escalade.
      remaining.push({ ...t, amputateAfterDays: undefined, amputateSequel: undefined });
      if (t.amputateSequel) remaining.push(...avecSequelles([...c.traumas, ...remaining], [{ ...traumaById(t.amputateSequel, t.location, cat, t.critiqueId ? true : undefined), ...(t.regenerable ? { regenerable: t.regenerable } : {}) }]).slice(-1));
      if (t.amputateSequel) log.push(entreeDePose(c, [{ fiche: t.amputateSequel, unites: 1 }], t.location ?? 'corps')); // AA 46 l.110
      continue;
    }
    if (t.recoveryDays == null) { remaining.push(t); continue; }
    const left = t.recoveryDays - days;
    if (left > 0) {
      const next = { ...t, recoveryDays: left };
      const remission = downgradeTornMuscle(t, left);
      if (remission) log.push(entreeDeConvalescence(c, t, remission));
      remaining.push(next);
      continue;
    }
    // Résolu : la fracture/déchirure est retirée, la Blessure critique décomptée (LDB 18 l.220).
    if (!t.critiqueId) decompterUnCritiqueGueri(c);
    if (t.kind === 'fracture' && !t.fractureSet) fractureTests.push({ severity: t.severity ?? 'mineur', location: t.location ?? '', label: t.label, crb: !!t.crb, difficulty: difficulteDeLaFracture(t, cat) });
    log.push(entreeDeGuerison(c, t));
  }
  c.traumas = remaining;
  pertesPermanentes(c, log, cat); // pied perdu à échéance, CRB 038 l.195
  log.push(...solderLesCritiques(c, cat));
  // Test de fin de fracture (l.202/212) : le producteur NOMME ce qui est testé (« Test de Résistance »)
  // et DIFFÈRE — la valeur est celle de la porte (`testValue` : États compris), la conséquence est
  // appliquée par l'applier `convalescence-fracture` (`applyFractureEnd`). La porte est EXIGÉE au type : il n'y
  // a pas de chemin où cette fracture se résout dans le dos du joueur.
  for (const f of fractureTests) {
    defer({ kind: 'convalescence-fracture', label: `Convalescence — ${f.label}`, test: { skill: { id: 'resistance' } }, difficulty: f.difficulty,
      meta: { severity: f.severity, location: f.location, ...(f.crb && { crb: true }) } });
  }
  return log;
}

/** Un soin de Blessures critiques guérit-il la séquelle `t` : une convalescence, ou une fiche qui s'y prête (`soinDeCritique`) ?
 *  LDB 43 l.97 ; PDTC 27 l.234 */
export const guerieParUnSoinDeCritique = (t: Trauma, cat: Catalogue): boolean =>
  t.kind != null || (!!t.traumaId && !!entreeDe('traumas', t.traumaId, cat)?.soinDeCritique);

/** Retire à `c` ses séquelles de la fiche `id`. PDTC 27 l.234 */
export function guerirLaSequelle(c: Combatant, id: string): Applique {
  const gueries = (c.traumas ?? []).filter((t) => t.traumaId === id);
  if (gueries.length) c.traumas = c.traumas!.filter((t) => t.traumaId !== id);
  return gueries.map((t) => entreeDeGuerison(c, t));
}

/** Guérit `c` de jusqu'à `n` Blessures critiques de convalescence (déchirures et fractures, à `kind` ; jamais une
 *  amputation), leurs séquelles comprises. Mute `c`, rend chaque séquelle guérie. LDB 43 l.97 */
export function cureCriticalWounds(c: Combatant, n: number, cat: Catalogue = catalogueDuProcessus()): Applique {
  if (!c.traumas?.length || n <= 0) return [];
  const log: Applique = [];
  let left = n;
  const kept: Trauma[] = [];
  // Une même blessure peut avoir causé deux lésions de convalescence.
  const soignees = new Set<string>();
  for (const t of c.traumas) {
    const deja = t.critiqueId && soignees.has(t.critiqueId);
    if ((left > 0 || deja) && guerieParUnSoinDeCritique(t, cat)) {
      if (!deja) left -= 1;
      if (t.critiqueId) soignees.add(t.critiqueId);
      else if (!t.cosmetic) decompterUnCritiqueGueri(c);
      log.push(entreeDeGuerison(c, t));
    } else kept.push(t);
  }
  c.traumas = kept;
  log.push(...solderLesCritiques(c, cat));
  return log;
}

/** Le personnage porte-t-il un trauma exigeant de la Chirurgie (amputation, fracture majeure, l.206/237) ? */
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

/** Doigts perdus (`partiePerdue`) à la Localisation `loc` (brasG/brasD) — comptage cumulé. Source
 *  UNIQUE, lue par `amputationCombatPenalty` et l'escalade de Maladresse par doigt perdu (#144, LDB 18 l.249). */
export function fingersLost(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): number {
  const traumas = c.traumas ?? [];
  return traumas.filter((t) => t.location === loc && partiePerdue(t, cat) === 'doigts').reduce((s, t) => s + (t.count ?? 1), 0);
}

/** Doigts perdus sur la main la PLUS affectée qu'IMPLIQUE `weapon` (`weaponUsesHand`) — 0 si aucune main
 *  impliquée n'a de doigt perdu. Base de l'escalade de Maladresse par doigt perdu (LDB 18 l.249, #144) :
 *  lue par `attackerFumbled`/`defenderFumbled` (combat/oups.ts), jamais un recomptage dupliqué. */
export function maxFingersLostForWeapon(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): number {
  if (c.traumas?.some((t) => t.crb && partiePerdue(t, cat) === 'doigts')) return 0;
  let max = 0;
  for (const main of MAINS) {
    if (weaponUsesHand(weapon, main)) max = Math.max(max, fingersLost(c, brasDeLaMain(main), cat));
  }
  return max;
}

/** Pénalité d'amputation à un JET D'ARME (attaque/parade) — LDB 18 l.249 (Doigts : −5/doigt aux Tests qui
 *  IMPLIQUENT cette main) / l.261 (Main : −20 aux Tests qui UTILISENT cette main). Ne s'applique qu'aux mains que
 *  `weapon` tient (`weaponUsesHand`), au bras de chaque main (`brasDeLaMain`). ≤ 0. Lue par attack/defenseModifiers. */
export function amputationCombatPenalty(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): number {
  const traumas = c.traumas ?? [];
  if (traumas.some((t) => t.crb && ['doigts', 'main'].includes(partiePerdue(t, cat) ?? ''))) return 0;
  const mainPerdue = (loc: HitLocation) => traumas.find((t) => t.location === loc && partiePerdue(t, cat) === 'main');
  let penalty = 0;
  for (const main of MAINS) {
    if (!weaponUsesHand(weapon, main)) continue;
    const bras = brasDeLaMain(main);
    const perdue = mainPerdue(bras);
    if (perdue && !prosthesisCancels(c, perdue, 'all')) penalty -= Math.max(0, 20 - rachatDeLaProthese(c, perdue)); // LDB 73 l.19, l.25
    else penalty -= 5 * fingersLost(c, bras, cat);
  }
  return penalty;
}

// CRB 038 l.210+276+292+298. Le débit suit la perte anatomique et survit à la
// pose d’une prothèse. La consolidation peut être relancée sans redébiter la base.
function pertesPermanentes(c: Combatant, log: Applique, cat: Catalogue): void {
  const traumas = c.traumas?.filter((t) => t.crb && !t.passagere) ?? [];
  const pieds = new Set<HitLocation>();
  for (const t of traumas) {
    if (t.atteinte !== 'pied' || pieds.has(t.location)) continue;
    const orteils = traumas.reduce((n, o) => o.atteinte === 'orteils' && o.location === t.location ? n + (o.perteDejaSubie ?? 0) : n, 0);
    debiter(t, (pieds.size ? 5 : 10) - orteils, ['capacite-de-combat', 'agilite']);
    pieds.add(t.location);
  }
  for (const t of traumas) {
    if (t.atteinte === 'dents') debiter(t, Math.floor((t.count ?? 1) / 2), ['sociabilite']);
    if (t.atteinte === 'orteils' && !pieds.has(t.location)) debiter(t, t.count ?? 1, ['capacite-de-combat', 'agilite']);
  }

  function debiter(t: Trauma, montant: number, cles: CharKey[]): void {
    const delta = montant - (t.perteDejaSubie ?? 0);
    if (delta <= 0) return;
    t.perteDejaSubie = montant;
    for (const cle of cles) (t.pertesDeBase ??= {})[cle] = (t.pertesDeBase[cle] ?? 0) + perdreLaBase(c, cle, delta, log, cat);
  }
}

/** Ce qu'une prothèse portée rend, tant qu'elle l'est, des Caractéristiques que la perte `t` a prises à la base. CRB 098 l.28 */
export const pertesCompensees = (c: Combatant, t: Trauma): OpPassive[] => (t.pertesDeBase && prosthesisCancels(c, t, 'perte')
  ? (Object.entries(t.pertesDeBase) as [CharKey, number][]).map(([characteristic, mod]) => ({ op: 'charMod', characteristic, mod })) : []);

/** Les pertes que réunit la séquelle `t`, chacune à l'occurrence qui la rend. */
export const partsDe = (t: SequelleNeuve): NonNullable<Trauma['parts']> => t.parts ?? [{ unites: t.count ?? 1, ...(t.regenerable ? { regenerable: t.regenerable } : {}) }];

/** Écrit `parts` sur la séquelle cumulative `t` : rien quand aucune ne se régénère. */
export function poserLesParts(t: SequelleNeuve, parts: NonNullable<Trauma['parts']>): void {
  if (parts.some((p) => p.regenerable)) t.parts = parts;
  else delete t.parts;
}

/** Le compte où le cumul de la fiche `f` pose une autre séquelle, `undefined` sans escalade. LDB 18 l.249 ; CRB 038 l.144, l.272 */
export const seuilDuCumul = (f: TraumaFiche, crb: boolean): number | undefined => (crb ? f.effetCrb?.seuilEscalade : undefined) ?? f.cumul?.escalade?.atLeast;

/** Fiches à règle de cumul déclarée (`TraumaFiche['cumul']`) — l'ordre du registre fixe l'ordre de consolidation. */
const cumulFiches = memoParIdentite((cat: Catalogue) => collectionDuCatalogue('traumas', cat).filter((f) => f.cumul));

/** Séquelle cumulative agrégée : `total` unités à `loc`, ops recalculées ; le libellé porte la
 *  Localisation quand le cumul est PAR LOCALISATION (LDB 18 l.249 « cette main »). */
function aggregateCumul(c: Combatant, f: TraumaFiche, loc: HitLocation, total: number, premiere: Trauma, cat: Catalogue): Trauma {
  const t = { ...setTraumaCount(traumaById(f.id, loc, cat, !!premiere.crb), f, total), uid: premiere.uid };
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
  const cumulable = (t: Trauma): boolean => !t.passagere && fiches.some((f) => f.id === t.traumaId);
  if (!traumas.some(cumulable)) { pertesPermanentes(c, log, cat); return log; }
  const kept = traumas.filter((t) => !cumulable(t));
  for (const f of fiches) {
    const grp = traumas.filter((t) => !t.passagere && t.traumaId === f.id);
    if (!grp.length) continue;
    const cumul = f.cumul!;
    const locs = cumul.portee === 'localisation' ? [...new Set(grp.map((t) => t.location))] : [grp[0].location];
    for (const loc of locs) {
      const groupe = cumul.portee === 'localisation' ? grp.filter((t) => t.location === loc) : grp;
      const total = Math.min(cumul.max ?? Infinity, groupe.reduce((s, t) => s + (t.count ?? 1), 0));
      const esc = cumul.escalade;
      // CRB 038 l.144+272. À quatre doigts la main est hors d'usage, au cinquième elle est perdue.
      const seuil = seuilDuCumul(f, !!groupe[0].crb);
      const atteint = !!esc && seuil != null && total >= seuil;
      if (!atteint || esc!.mode === 'ajoute') {
        const agregat = aggregateCumul(c, f, loc, total, groupe[0], cat);
        const perte = groupe.reduce((n, t) => n + (t.perteDejaSubie ?? 0), 0);
        if (perte) agregat.perteDejaSubie = perte;
        for (const t of groupe) for (const cle of CHAR_KEYS) if (t.pertesDeBase?.[cle]) (agregat.pertesDeBase ??= {})[cle] = (agregat.pertesDeBase[cle] ?? 0) + t.pertesDeBase[cle]!;
        poserLesParts(agregat, groupe.flatMap(partsDe));
        kept.push(agregat);
      }
      if (!atteint) continue;
      const cible = traumaFicheById(esc!.versTraumaId, cat);
      const dejaLa = kept.some((t) => t.traumaId === cible.id && (cumul.portee === 'porteur' || t.location === loc));
      if (dejaLa) continue;
      const [posee] = avecSequelles([...traumas, ...kept], [traumaById(cible.id, loc, cat, !!groupe[0].crb)]).slice(-1);
      if (cumul.portee === 'localisation') posee.label = tr('tra.locSuffix', { label: cible.label, loc: locationLabel(loc, c.bodyShape) });
      posee.cumulDe = f.id;
      if (esc!.mode === 'remplace') posee.parts = groupe.flatMap(partsDe);
      kept.push(posee);
      // Seul le passage effectif à la séquelle résultante déclenche l'épreuve, que le
      // seuil soit atteint par la perte initiale ou à une fin de Round. CRB 038 l.144
      const plaies = traumas.filter((t) => t.location === loc && t.awaitingMedicalAid && t.perRound?.versTraumaId === f.id && t.perRound.testAuCumul);
      if (plaies.length) {
        plaies[0].epreuveDuCumul = plaies[0].perRound?.testAuCumul;
        for (const p of plaies) { delete p.perRound; p.awaitingMedicalAid = false; }
      }
      log.push(entreeDePose(c, [{ fiche: cible.id, unites: posee.count ?? 1 }], loc, { nombre: total, de: f.id }));
    }
  }
  c.traumas = kept;
  pertesPermanentes(c, log, cat);
  return log;
}

/** Une seule consommation, par la porte du critique ou celle de fin de Round. CRB 038 l.144 */
export function prendreEpreuvesDuCumul(c: Combatant) {
  const tests: { flow: FlowTestNode; critiqueId?: string; regenerable?: string; location: HitLocation }[] = [];
  for (const t of c.traumas ?? []) {
    if (!t.epreuveDuCumul) continue;
    tests.push({ flow: t.epreuveDuCumul, critiqueId: t.critiqueId, ...(t.regenerable ? { regenerable: t.regenerable } : {}), location: t.location });
    delete t.epreuveDuCumul;
  }
  return tests;
}

/** CRB 038 l.144. Le passage du temps peut aggraver la plaie même hors combat. */
export function escaladeEnCours(t: Trauma, phase: 'combat' | 'horsCombat'): boolean {
  // CRB 038 l.144. L'occurrence CRB survit à un changement de variante. Une
  // plaie AA ou LDB sur le même porteur ne progresse que pendant le combat.
  return !!t.perRound && !!t.awaitingMedicalAid && (phase === 'combat' || !!t.critiqueId);
}

/** Aide Médicale reçue par `c` : ses séquelles en attente ne l'attendent plus, et chaque effet qui durait tant qu'elles
 *  (`tantQue`) en est délié. Rend l'Aide Médicale reçue, rien sans séquelle en attente. LDB 18 l.303-309 ; AA 46 l.57,
 *  AA 46 l.59 ; AA 55 l.19 */
export function receiveMedicalAid(c: Combatant): Applique {
  for (const e of c.activeEffects ?? []) if (e.tantQue && 'sequelles' in e.tantQue) delete e.tantQue;
  const awaiting = (c.traumas ?? []).filter((t) => t.awaitingMedicalAid);
  if (!awaiting.length) return [];
  for (const t of awaiting) t.awaitingMedicalAid = false;
  return [entreeDeFait(c, { genre: 'aideMedicale', cible: c.id, camp: campOf(c), valeur: 1 })];
}

/**
 * Escalade PÉRIODIQUE d'une plaie (« Main ouverte », AA 46 l.59 / LDB) : à CHAQUE fin de Round de combat
 * SANS Aide Médicale (`awaitingMedicalAid`), la plaie ajoute `perRound.unites` unité(s) de la séquelle
 * qu'elle DÉCLARE (`Trauma.perRound`, posée par `stampCriticalEscalation`). `consolidateAmputations`
 * applique ensuite la règle de cumul de cette séquelle (LDB 18 l.249). Mute `c`, renvoie le journal.
 * Appelé par le hook de franchissement de Round (`roundHooks`, machinerie universelle — ne nomme aucune entité).
 */
export function tickTraumaEscalation(c: Combatant, cat: Catalogue = catalogueDuProcessus(), phase: 'combat' | 'horsCombat' = 'combat'): EntreeDuJournal[] {
  const gated = (c.traumas ?? []).filter((t) => escaladeEnCours(t, phase));
  if (!gated.length) return [];
  const log: EntreeDuJournal[] = [];
  for (const t of gated) {
    if (t.perRound?.aPartirDuRoundSuivant) { delete t.perRound.aPartirDuRoundSuivant; continue; }
    const fiche = traumaFicheById(t.perRound!.versTraumaId, cat);
    const ajout = setTraumaCount(traumaById(fiche.id, t.location, cat, t.critiqueId ? true : undefined), fiche, t.perRound!.unites ?? 1);
    log.push(...poserLesSequelles(c, [{ ...ajout, ...(t.regenerable ? { regenerable: t.regenerable } : {}) }], cat));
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
 *  - `perRound` (« Main ouverte », AA 46 l.59) → l'escalade périodique DÉCLARÉE + `awaitingMedicalAid` SUR la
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
  if (esc.perRound) {
    const p = plaieOuCreee();
    const { testAuCumul, ...suite } = esc.perRound;
    p.perRound = testAuCumul ? { ...suite, testAuCumul: { ...testAuCumul, test: poserEnjeu(testAuCumul.test, enjeu) } } : suite;
    p.awaitingMedicalAid = true;
  }
  if (esc.apresDelai) {
    const p = plaieOuCreee();
    const { jours } = esc.apresDelai;
    if (typeof jours === 'object' && 'dice' in jours) p.joursDus = { echeance: 'perteDuMembre', de: jours.dice };
    else p.amputateAfterDays = valeurSansTirage(jours, ref, cat);
    p.amputateSequel = esc.apresDelai.versTraumaId;
  }
  if (esc.medicalAidGate) {
    const g = esc.medicalAidGate;
    traumas.push({
      label: g.label,
      location,
      ops: g.disable.map((o) => ({ ...o })),
      ...(g.membreInutilisable ? { membreInutilisable: g.membreInutilisable, crb: true as const } : {}),
      awaitingMedicalAid: !g.sansAidePrealable,
      drCible: g.drCible,
      recoveryPenalty: g.recoveryPenalty.map((o) => ({ ...o })),
    });
  }
  if (esc.bleedOnReinjury) {
    // Plaie « réouverte » (LDB 18 l.114/118/143/145/148/175 ; AA 46 l.51/78/80/83/105) : séquelle
    // chirurgicale portant `bleedOnReinjury` à `location` — la Chirurgie la retire (`needsSurgery`), le
    // déclencheur `reinjuryBleed` la lit au point d'application des Dégâts localisés.
    const { label, amount, sur } = esc.bleedOnReinjury;
    traumas.push({ label, location, bleedOnReinjury: amount, needsSurgery: true, ...(sur && { reouvertureSur: sur }) });
  }
  if (esc.onHealGrant) {
    // « Une fois que la blessure est guérie… » (LDB 18 l.61/72) : marqueur de la Blessure critique EN COURS de
    // guérison, porteur de la cicatrice à octroyer. La guérison (retrait des États `whenClear`) est détectée par
    // `settleHealedCriticals` au point unique de retrait d'État (`retirerLEtat`).
    const label = tr('tra.healingScar', { label: traumaFicheById(esc.onHealGrant.scar, cat).label });
    traumas.push({ label, location, onHealGrant: { scar: esc.onHealGrant.scar, whenClear: [...esc.onHealGrant.whenClear] } });
  }
  if (esc.onNextCritWhileCondition) {
    // « Commotion cérébrale » (LDB 18 l.74) : séquelle porteuse d'un `critTrigger` — tant que le personnage
    // porte `whileCondition`, un critique subséquent à `location` impose le nœud `test`. Dédupliquée (une
    // même Localisation+État n'arme qu'un seul déclencheur : plusieurs commotions ne multiplient pas le Test).
    const n = esc.onNextCritWhileCondition;
    const same = (t: SequelleNeuve) => t.critTrigger?.whileCondition === n.whileCondition && t.critTrigger?.location === n.localisation;
    if (!existing.some(same) && !traumas.some(same)) {
      const noeud = structuredClone(n.test);
      traumas.push({
        label: n.label,
        location,
        critTrigger: { location: n.localisation, whileCondition: n.whileCondition, test: { ...noeud, test: poserEnjeu(noeud.test, enjeu) } },
      });
    }
  }
}

/**
 * Séquelles POST-guérison (LDB 18 l.61 « Blessure spectaculaire » / l.72 « Nez cassé ») : « Une fois que la
 * blessure est guérie… ». La guérison d'une Blessure critique est définie par le RAW (« Guérir les Blessures
 * critiques », l.302 : « pas gueries tant que tous les États associés n'ont pas été retirés et que tous les
 * modificateurs non permanents n'ont pas été supprimés ») → pour chaque marqueur `onHealGrant` dont AUCUN des
 * États `whenClear` n'est plus porté : retire le marqueur, décompte la Blessure critique (`criticalWounds`) et
 * octroie la cicatrice (fiche `scar`, séquelle PERMANENTE visible/éditable). Appelé au POINT UNIQUE de retrait
 * d'État (`retirerLEtat`) — l'instant où le dernier État associé tombe. Idempotent (le marqueur retiré ne
 * refait pas feu). Mute `c`, rend le fait de chaque cicatrice posée. */
export function settleHealedCriticals(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Applique {
  const carriers = (c.traumas ?? []).filter((t) => t.onHealGrant && !t.critiqueId);
  if (!carriers.length) return [];
  const log: Applique = [];
  for (const t of carriers) {
    const g = t.onHealGrant!;
    if (g.whenClear.some((name) => (c.conditions ?? []).some((x) => x.id === name))) continue; // LDB 18 l.302 : un État associé encore porté ⇒ Blessure critique non guérie
    decompterUnCritiqueGueri(c); // la Blessure critique est guérie (l.302)
    log.push(...poserLesSequelles(c, [traumaById(g.scar, t.location, cat)], cat));
    c.traumas = c.traumas?.filter((x) => x !== t);
  }
  return log;
}
