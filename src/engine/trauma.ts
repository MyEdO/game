/**
 * Traumatismes — Livre de base, « Traumatisme » (LDB 18). Factory unique
 * kind+sévérité+localisation → effets en-combat modélisés, partagée par les Blessures critiques
 * et les Maladresses. On ne modélise que ce qui est quantifié et câblable sans inventer :
 *   - Déchirure musculaire sur Jambe → Mouvement ÷2 (LDB 18 l.218).
 *   - Fracture Torse → Force/Agilité −30 + Mouvement ÷2 (LDB 18 l.198).
 *   - Fracture Jambe → Mouvement ÷2 (règle du Pied, LDB 18 l.283).
 * Fracture/Déchirure de Bras/Tête : latéralité non modélisée (effet journalisé). Amputations de MAIN/DOIGTS :
 * la pénalité (LDB 18 l.249/261) est CONTEXTUELLE À L'ARME — `amputationCombatPenalty`, lue par attack/
 * defenseModifiers — et ne s'applique qu'aux jets d'arme qui IMPLIQUENT la main blessée (jamais un charMod
 * CC/CT global). Le trauma est enregistré (label+note) même sans effet modélisé.
 */
import { collecteDeLaFiche, surFichesFigees } from './fichesFigees';
import { malusAuPlancher } from './characteristics';
import { decompterUnCritiqueGueri, solderLesCritiques } from './suiviDesCritiques';
import { perdreLaBase } from './perteDeBase';
import { pertesDesPieds } from './jambes';
import { mainsDesContenants } from './items/contenants';
import { partieDuBrasInutilisable, partiePerdue, prosthesisCancels, prothesesPortees, rachatDeLaProthese } from './bras';
import { regimeDesBlessures } from './regimeDesBlessures';
import { poolDeNonCumul, retenirParPool } from './characteristics';
import { joursParSemaine, MINUTES_PER_DAY } from './clock';
import type { Duration } from './duration';
import {
  Combatant,
  CharKey,
  CHAR_KEYS,
  HitLocation,
  ItemInstance,
  Trauma,
  Difficulty,
  type EffectSource,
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
import { brasDeLaMain, mainDuBras } from './localisations';
import type { CritEscalation } from '../data/schemas/catalogue/criticals';
import type { CibleEtendue } from '../data/schemas/grammaire/valeurs/plages';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { porteeDuTestMod, type PorteeDuTest } from './conditions';
import { opAvecLArgument, type FlowTestNode } from './flowCore';
import { argumentDeLObjet } from './argumentDeLObjet';
import { poserEnjeu } from './enjeuDuTest';
import { isPainless, traitPassiveMods } from './traits/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { cibleEnVue, entreeDuCodex, libelleDeLaCible } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { CibleEnVue, CodexTarget } from './ruleRefs';
import { refDeRegle } from './reglesChiffrees';
import { pionsIgnores } from './combatFeatures/dispatch';
import { talentPassiveMods, traitsPortes } from './talentsPossedes';
import { diseasePassiveOps } from './passifsDeMaladie';
import { etatsQuiAgissent } from './activeFlags';
import {
  sourceSuspended,
  effetsAgissants,
  passifsSousCondition,
  sequellesAgissantes,
  malusTu,
} from './suspension';
import { hungerCharPenalties, penaliteDEchec, thirstCharPenalties } from './passifsDePrivation';
import { drunkCharPenalties, SOURCE_DE_L_IVRESSE } from './passifsDIvresse';
import { qualityWearMods, horsDeSaTailleMods } from './wearPenalty';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PairedSense } from './ops/contexte';
import type { PassiveKind, PassiveMod } from './ops/passifs';
import { valeurSansTirage, type LectureDeCarac, type Referent } from './formule';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as traumasDef from '../data/schemas/defs/combat/traumas';
import { t as tr } from '../i18n'; // alias : `t` est un identifiant local très fréquent ici (la séquelle courante)
import { hasActiveFlag } from './activeFlags';
import type { EntreeDuJournal } from './journal';
import { passifsDeFicheDesObjets, passifsDesQualitesPortees } from './passifsDObjet';
import { entreeDeFait, type Applique, type EtapeDeConvalescence, type FicheDeSequelle, type PoseDeSequelle } from './faits';
import { passifsDesJaugesDuPersonnage } from './jauges';
import { campOf } from './relations';
import { garanti } from '../lib/garanti';
import { isPsychAfflictionActive, psychologiesMuettes } from './psychology';

export type TraumaKind = NonNullable<TraumaFiche['kind']>;
export type TraumaSeverity = NonNullable<TraumaFiche['gravite']>;

/** Les deux localisations des membres inférieurs, dans l’ordre gauche puis droite. */
export const LEG: readonly HitLocation[] = ['jambeG', 'jambeD'];

/** Une cause d'effet (`ActiveEffect.tantQue`) dure-t-elle encore sur `c` : l'une de ses séquelles encore portée (l'Aide
 *  Médicale reçue délie les séquelles, `receiveMedicalAid`), ou sa main encore gatée ? AA 55 l.15, l.19 */
export function causeDure(c: Combatant, cause: NonNullable<ActiveEffect['tantQue']>): boolean {
  return 'sequelles' in cause
    ? cause.sequelles.some((uid) => (c.traumas ?? []).some((t) => t.uid === uid))
    : (c.handGates ?? []).some((g) => g.main === cause.mainGatee);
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

/** Ce que tout fait de séquelle dit de `c` à `localisation`. */
const surLaLocalisation = (c: Combatant, localisation: HitLocation) =>
  ({ genre: 'sequelle', cible: c.id, camp: campOf(c), localisation, ...(c.bodyShape ? { forme: c.bodyShape } : {}) }) as const;

/** L'entrée des fiches `fiches` posées sur `c` à `localisation` ; `cumul`, l'escalade qui les pose. LDB 18 l.231-283 */
const entreeDePose = (c: Combatant, fiches: PoseDeSequelle['fiches'], localisation: HitLocation, cumul?: PoseDeSequelle['cumul']): EntreeDuJournal =>
  entreeDeFait(c, { ...surLaLocalisation(c, localisation), fiches, valeur: fiches.length, ...(cumul ? { cumul } : {}) });

/** Ce qui nomme la séquelle portée `t` : la fiche de sa pose, ou le libellé de son critique. */
const nomDeLaPortee = (t: Pick<Trauma, 'label' | 'traumaId' | 'count'>) => [t.traumaId ? { fiche: t.traumaId, unites: t.count ?? 1 } : { marque: t.label }] as const;

/** L'entrée de la séquelle ou de l'amputation due `t` de `c`, guérie. LDB 18 l.220 */
export const entreeDeGuerison = (c: Combatant, t: Pick<Trauma, 'label' | 'location' | 'traumaId' | 'count'>): EntreeDuJournal =>
  entreeDeFait(c, { ...surLaLocalisation(c, t.location ?? 'corps'), fiches: nomDeLaPortee(t), valeur: -1 });

/** L'entrée de l'étape `convalescence` de la séquelle `t` de `c`. LDB 18 l.202, l.220, l.229 */
const entreeDeConvalescence = (c: Combatant, t: Trauma, convalescence: EtapeDeConvalescence): EntreeDuJournal =>
  entreeDeFait(c, { ...surLaLocalisation(c, t.location ?? 'corps'), fiches: nomDeLaPortee(t), valeur: 0, convalescence });

/** Pose `recues`, à une même Localisation, sur `c` (`avecSequelles`), sauf celles qu'il ne garde jamais (op `sequelleRefusee`), et rend le fait de la pose : les séquelles qui portent
 *  leur fiche (`traumaId`), dans leur ordre ; rien si aucune n'en porte. Une marque sans fiche n'en
 *  porte pas. */
export function poserLesSequelles(c: Combatant, recues: readonly SequelleNeuve[], cat: Catalogue, critiqueId?: string): Applique {
  const refusees = new Set<string>(opsDuPorteur(c, 'sequelleRefusee', cat).flatMap((o) => o.traumas));
  const neuves = recues.filter((t) => !t.traumaId || !refusees.has(t.traumaId));
  if (!neuves.length) return [];
  // CRB 038 l.76+188+202+252. Les lésions à traiter et la promesse de cicatrice
  // suivent la blessure. La perte définitive du membre ne retient pas la guérison.
  c.traumas = avecSequelles(c.traumas, critiqueId ? neuves.map((t) =>
    t.needsSurgery || t.recoveryDays != null || t.joursDus || t.drCible != null || t.onHealGrant
      ? { ...t, critiqueId } : t) : neuves);
  const [tete, ...reste] = neuves.filter((t): t is SequelleNeuve & { traumaId: string } => !!t.traumaId);
  if (!tete) return [];
  const fiche = (t: SequelleNeuve & { traumaId: string }): FicheDeSequelle => ({ fiche: t.traumaId, unites: t.count ?? 1 });
  return [entreeDePose(c, [fiche(tete), ...reste.map(fiche)], tete.location)];
}

/** Pose sur `c` les séquelles `neuves` que porte un effet de `duree` nommé `label` : elles agissent comme les vraies, sans
 *  soin, convalescence ni perte définitive, et partent avec lui (`leverLesSequellesPassageres`). Une séquelle
 *  sans décompte déjà passagère à la même Localisation se partage ; portée pour de bon, elle n'est pas doublée.
 *  RM 48 l.403-405 ; VDM 57 l.177 ; LDB 18 l.261 */
export function poserDesSequellesPassageres(c: Combatant, neuves: readonly SequelleNeuve[], duree: Duration, label: string, source: EffectSource | undefined, cat: Catalogue): Applique {
  const portee = (n: SequelleNeuve) => (n.traumaId && n.count === undefined ? c.traumas?.find((t) => t.traumaId === n.traumaId && t.location === n.location) : undefined);
  const partagees = neuves.flatMap((n) => { const t = portee(n); return t?.passagere ? [t.uid] : []; });
  const passageres = neuves.filter((n) => !portee(n)).flatMap((t): SequelleNeuve[] => (t.ops?.length || t.kind || t.atteinte ? [{
    label: t.label, location: t.location, passagere: true,
    ...(t.traumaId ? { traumaId: t.traumaId } : {}), ...(t.crb ? { crb: t.crb } : {}), ...(t.atteinte ? { atteinte: t.atteinte } : {}),
    ...(t.kind ? { kind: t.kind, severity: t.severity } : {}), ...(t.recoveryTotal !== undefined ? { recoveryDays: t.recoveryDays, recoveryTotal: t.recoveryTotal } : {}),
    ...(t.count !== undefined ? { count: t.count } : {}), ...(t.ops ? { ops: t.ops } : {}), ...(t.passiveKind ? { passiveKind: t.passiveKind } : {}),
    ...(t.partieDuBras ? { partieDuBras: t.partieDuBras } : {}), ...(t.partieDeJambe ? { partieDeJambe: t.partieDeJambe } : {}), ...(t.membreInutilisable ? { membreInutilisable: t.membreInutilisable } : {}),
  }] : []));
  if (!passageres.length && !partagees.length) return [];
  const avant = new Set((c.traumas ?? []).map((t) => t.uid));
  const lignes = poserLesSequelles(c, passageres, cat);
  const uids = [...partagees, ...garanti(c.traumas, c.id, 'séquelles posées').filter((t) => !avant.has(t.uid)).map((t) => t.uid)];
  c.activeEffects = [...(c.activeEffects ?? []), { label, bonus: 0, duration: duree, sequelles: uids, ...(source ? { source } : {}) }];
  return lignes;
}

/** Retire de `c` les séquelles que portaient les effets `partis` (`poserDesSequellesPassageres`), sauf celles qu'un effet
 *  restant porte encore. RM 48 l.405 ; CRB 070 l.198 */
export function leverLesSequellesPassageres(c: Combatant, partis: readonly Pick<ActiveEffect, 'sequelles'>[]): boolean {
  const tenues = new Set((c.activeEffects ?? []).flatMap((e) => e.sequelles ?? []));
  const uids = new Set(partis.flatMap((e) => e.sequelles ?? []).filter((uid) => !tenues.has(uid)));
  if (!uids.size) return false;
  c.traumas = c.traumas?.filter((t) => !uids.has(t.uid));
  return true;
}

/** La fiche de la plaie chirurgicale d'une amputation. LDB 18 l.237 */
const FICHE_PLAIE = 'amputation-plaie';

/** Texte de la plaie chirurgicale d'une amputation (LDB 18 l.237, DISPLAY-ONLY). */
export function amputationWoundDesc(cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return traumaFicheById(FICHE_PLAIE, cat).desc;
}

/** La PLAIE chirurgicale d'une amputation à `location` (LDB 18 l.237) — SOURCE UNIQUE partagée par l'op `amputer` (ops/blessures.ts)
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
  const esq = opsOfType(t.ops ?? [], 'skillMod').find((o) => o.skill.id === 'esquive');
  if (t.kind !== 'dechirure' || t.severity !== 'majeur' || esq?.mod !== -20 || t.recoveryTotal == null) return null;
  if (leftDays > t.recoveryTotal / 2) return null; // pas encore à la mi-durée
  esq.mod = -10; // rémission partielle (LDB 18 l.229)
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
const pertesCompensees = (c: Combatant, t: Trauma): OpPassive[] => (t.pertesDeBase && prosthesisCancels(c, t, 'perte')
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

/** États Hémorragique octroyés par la RÉOUVERTURE des plaies critiques de `c` (LDB 18 / AA 42-46) lorsqu'il
 *  subit un nouveau Dégât à `location` : somme des `bleedOnReinjury` des plaies encore ouvertes (non
 *  recousues par Chirurgie) À CETTE Localisation. Un Dégât NON localisé (zone, chute) n'en rouvre aucune
 *  (RAW « Dégâts à cette Localisation ») ; plusieurs plaies gatées à la même Localisation CUMULENT (RAW ne
 *  les fusionne pas). Lu au point d'application des Dégâts localisés (`applyAttackResult`/Projectile magique). */
export function reinjuryBleed(c: Combatant, location: HitLocation, atteinte?: { degats: number; blessures: number }): number {
  return (c.traumas ?? []).reduce((n, t) => {
    if (t.location !== location || !t.bleedOnReinjury) return n;
    if (atteinte && t.reouvertureSur && atteinte[t.reouvertureSur] <= 0) return n;
    return n + t.bleedOnReinjury;
  }, 0);
}

/** CRB 038 l.53+72+136+163+169+190. Une fois par coup et par plaie antérieure à ce coup.
 *  Le lieu déjà blessé à l'impact a payé sa réouverture. L'atteinte artérielle (l.166) demande
 *  des Dégâts, jamais les seules Blessures supplémentaires de la table. */
export function plaiesDuCoup(avant: Combatant, dejaBlesse?: HitLocation): Map<HitLocation, number> {
  const plaies = new Map<HitLocation, number>();
  for (const t of avant.traumas ?? []) {
    if (t.reouvertureSur !== 'blessures' || !t.bleedOnReinjury || t.location === dejaBlesse) continue;
    plaies.set(t.location, (plaies.get(t.location) ?? 0) + t.bleedOnReinjury);
  }
  return plaies;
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
 *  d'`uid` donné parmi `recoverableTraumas` et rend ses `recoveryPenalty` (posées par l'appelant via
 *  `applyOps`, avec une durée d'horloge partagée 1d10 jours) + le fait de sa guérison. #193 : un `testMod{characteristic:'capacite-de-combat'}`
 *  de la `recoveryPenalty` (même donnée pour brasD/brasG) est ICI scopé à la main RÉELLE du membre — portée
 *  MEMBRE (« Tests effectués avec ce bras ») au lieu d'un `charMod` global historique. */
export function recoverDisabledLimb(c: Combatant, uid: string): { critiqueId?: string; regenerable?: string; penalty: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[]; log: Applique } {
  const t = garanti(recoverableTraumas(c).find((x) => x.uid === uid), uid, 'membre à rééduquer');
  c.traumas = (c.traumas ?? []).filter((x) => x !== t);
  const hand = mainDuBras(t.location);
  const penalty = (t.recoveryPenalty ?? []).map((o) => (hand && o.op === 'testMod' && (o.duBras || o.characteristic === 'capacite-de-combat') ? { ...o, weaponHand: hand } : { ...o }));
  return { ...(t.critiqueId && { critiqueId: t.critiqueId }), ...(t.regenerable && { regenerable: t.regenerable }), penalty, log: [entreeDeGuerison(c, t)] };
}

/** Le personnage ne peut PAS manier d'arme à deux mains (amputation de main/bras, LDB 18 l.261 ; un sac à la main,
 *  `mainsDesContenants`) — sauf prothèse qui annule tout (Merveille d'ingénierie, LDB 73). Lu par `recomputeLoadout` via `weaponHands`
 *  — le marqueur « (2M) » de la donnée est UNIFORME mêlée ET distance (Arc/Arbalète/Arquebuse/Tromblon),
 *  donc les armes à distance bimanuelles SONT couvertes. */
export function cannotWieldTwoHanded(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (effetsAgissants(c).some((e) => e.membreInutilisable) || mainsDesContenants(c, cat) > 0) return true;
  return pmods(c, 'maxWeaponHands', undefined, cat).some((o) => o.hands < 2);
}

/** La main `hand` est-elle PERDUE (corps sans main d'arme, `maxWeaponHands` à 0, VDM 12 l.168 ; ou amputation non
 *  compensée par une prothèse « tout », Merveille, LDB 73) ?
 *  Son bras : `brasDeLaMain`. Une main perdue ne peut tenir ni arme ni
 *  bouclier → `recomputeLoadout` vide le slot de loadout correspondant. (Un Crochet fournit sa PROPRE arme à
 *  part, dérivée séparément.) */
export function handAmputated(c: Combatant, hand: Main, cat: Catalogue = catalogueDuProcessus()): boolean {
  return pmods(c, 'maxWeaponHands', undefined, cat).some((o) => o.hands === 0) || !!partieDuBrasInutilisable(c, hand) || !!c.traumas?.some((t) => !t.crb && t.location === brasDeLaMain(hand)
    && !prosthesisCancels(c, t, 'all') && opsOfType(traumaOps(t), 'maxWeaponHands').some((o) => o.hands < 2));
}

/** Les Blessures Critiques d'un personnage qui nécessitent la Chirurgie (amputation, fracture majeure). */
export function surgeryTraumas(c: Combatant): Trauma[] {
  return (c.traumas ?? []).filter((t) => t.needsSurgery);
}

/** L'extraction que demande la séquelle `uid` de `c`, `undefined` pour une plaie. RM 31 l.33 */
export function extractionDe(c: Combatant, uid: string | undefined, cat: Catalogue): TraumaFiche['extraction'] {
  const fiche = c.traumas?.find((t) => t.uid === uid)?.traumaId;
  return fiche === undefined ? undefined : traumaFicheById(fiche, cat).extraction;
}

/** Retire le trauma chirurgical d'`uid` donné PARMI les blessures chirurgicales (le joueur choisit
 *  quelle Blessure Critique opérer s'il y en a plusieurs), opération réussie ;
 *  décrémente `criticalWounds`. Mute `c`, rend le fait de sa guérison. Les dégâts et l'Infection de l'opération (LDB 10 l.182)
 *  sont appliqués par l'appelant (`medicFlow`) : ils dépendent de `loseWounds`/`poserLEtat`, hors de ce module pur. */
export function removeSurgicalTrauma(c: Combatant, uid: string, cat: Catalogue = catalogueDuProcessus()): Applique {
  const t = garanti(surgeryTraumas(c).find((x) => x.uid === uid), uid, 'plaie opérée');
  const extraite = extractionDe(c, uid, cat);
  c.traumas = (c.traumas ?? []).filter((x) => x !== t);
  if (!t.critiqueId && !t.cosmetic && !extraite) decompterUnCritiqueGueri(c); // une cicatrice n'est pas une Blessure critique comptée (déjà décomptée à la guérison)
  return [entreeDeGuerison(c, t), ...(t.critiqueId ? solderLesCritiques(c, cat) : [])];
}

/** Le personnage a-t-il un trauma que la Compétence Guérison peut encore traiter ?
 *  Déchirure ou fracture dans sa fenêtre de pose (l.202), dont le jet unique (l.220) n'a pas été employé. */
export function hasTreatableTrauma(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!traumaATraiter(c, cat);
}

/** La fracture se pose-t-elle encore ? LDB 18 l.202 */
const dansLaFenetreDePose = (t: Trauma, cat: Catalogue): boolean =>
  t.kind === 'fracture' && !t.passagere && t.recoveryDays != null && t.recoveryTotal != null && t.recoveryDays > t.recoveryTotal - joursParSemaine(cat);

/** La première fracture de `c` dont un Sort peut encore abréger la convalescence, une seule fois chacune. RM 48 l.35 */
export const fractureAAbreger = (c: Combatant, cat: Catalogue): Trauma | undefined =>
  c.traumas?.find((t) => !t.abregee && dansLaFenetreDePose(t, cat));

/** Abrège de `jours` la convalescence de la fracture de `c`, un jour restant au moins ; sa durée totale suit, la fenêtre
 *  de pose de Guérison reste ouverte. RM 48 l.35 */
export function abregerLaFracture(c: Combatant, jours: number, cat: Catalogue = catalogueDuProcessus()): Applique {
  const t = garanti(fractureAAbreger(c, cat), c.id, 'fracture à abréger');
  const avant = garanti(t.recoveryDays, t.uid, 'jours de convalescence');
  const reste = Math.max(1, avant - jours);
  t.abregee = true;
  t.recoveryDays = reste;
  t.recoveryTotal = garanti(t.recoveryTotal, t.uid, 'durée de convalescence') - (avant - reste);
  return [entreeDeConvalescence(c, t, { etape: 'raccourcie', jours: avant - reste, reste })];
}

/** Même première plaie éligible pour la ligne de soin et la résolution. CRB 038 l.224+230 */
export function traumaATraiter(c: Combatant, cat: Catalogue): Trauma | undefined {
  return c.traumas?.find((t) => eligibleForHeal(t, cat));
}

function eligibleForHeal(t: Trauma, cat: Catalogue): boolean {
  // Un seul jet de Guérison par trauma (l.220 : « une seule fois ») — l'échec consomme aussi le jet.
  if (t.recoveryDays == null || t.healAccelerated || t.passagere) return false;
  if (t.kind === 'dechirure') return true;
  // LDB 18 l.202
  return !t.fractureSet && dansLaFenetreDePose(t, cat);
}

/**
 * Soin assisté d'un trauma par la Compétence Guérison (LDB 18). Le JET est consommé, réussi ou
 * non (l.220 : « vous ne pouvez obtenir cet avantage qu'une seule fois ») — sans quoi, sans MJ,
 * on relancerait gratuitement jusqu'au succès. Sur un succès :
 *  - déchirure MINEURE (l.220) → raccourcit la convalescence de **1 jour + 1 par DR** ;
 *  - déchirure MAJEURE (l.229 : « n'aura d'autre intérêt que de vous informer que vous ne pourrez pas
 *    utiliser la Localisation touchée tant que la rémission ne sera pas complète ») → AUCUNE accélération ;
 *    la Guérison ne fait que DIAGNOSTIQUER le délai restant (jours avant réutilisation du membre) ;
 *  - fracture dans la semaine (l.202) → « réduite » (bandée) ⟹ pas de Test de Résistance de fin.
 */
export function treatTrauma(c: Combatant, dr: number, success = true, cat: Catalogue = catalogueDuProcessus()): Applique {
  const t = garanti(traumaATraiter(c, cat), c.id, 'trauma à traiter');
  if (!t.crb || success) t.healAccelerated = true; // CRB 038 l.240 : le bénéfice est unique
  if (!success) return [entreeDeConvalescence(c, t, { etape: 'soinManque' })];
  if (t.kind === 'fracture') {
    t.fractureSet = true;
    return [entreeDeConvalescence(c, t, { etape: 'reduite' })];
  }
  if (t.severity === 'majeur') { // déchirure majeure : la Guérison n'accélère rien, elle DIAGNOSTIQUE (l.231)
    return [entreeDeConvalescence(c, t, { etape: 'diagnostiquee', reste: t.recoveryDays ?? 0 })];
  }
  const avant = t.recoveryDays ?? 0;
  const reste = Math.max(0, avant - (t.crb ? Math.max(1, dr) : 1 + Math.max(0, dr)));
  t.recoveryDays = reste;
  const log: Applique = [entreeDeConvalescence(c, t, { etape: 'raccourcie', jours: avant - reste, reste })];
  if (t.crb && !t.recoveryDays) {
    c.traumas = c.traumas?.filter((x) => x !== t);
    if (!t.critiqueId) decompterUnCritiqueGueri(c);
    log.push(entreeDeGuerison(c, t), ...(t.critiqueId ? solderLesCritiques(c, cat) : []));
  }
  return log;
}

/** La marque (`ActiveEffect.effectId`) des séquelles passagères d'une lésion, là où elle en laisse : l'articulation remise en
 *  place. LDB 18 l.120, l.179 */
export const MARQUE_DE_CONVALESCENCE = { luxation: 'membre-remis-en-place' } as const satisfies Partial<Record<Lesion, string>>;

/** Les sortes de lésions dont une op abrège la convalescence. */
type Lesion = Extract<GameOp, { op: 'convalescenceAbregee' }>['lesions'][number];

/** Une lésion dont la convalescence court : un trauma, ou les séquelles passagères d'un membre remis en place. */
type LesionEnConvalescence = { trauma: Trauma } | { effets: ActiveEffect[] };

/** La lésion de `c`, de l'une des sortes `lesions`, dont il reste le plus à guérir, au-delà de sa dernière journée pour un
 *  trauma ; un trauma d'abord. MSRC 10 l.23 */
export function lesionAAbreger(c: Combatant, lesions: readonly Lesion[]): LesionEnConvalescence | undefined {
  const trauma = (c.traumas ?? [])
    .filter((t) => t.kind && lesions.includes(t.kind) && (t.recoveryDays ?? 0) > 1)
    .reduce<Trauma | undefined>((a, b) => (!a || b.recoveryDays! > a.recoveryDays! ? b : a), undefined);
  if (trauma) return { trauma };
  const marques = lesions.map((l) => (MARQUE_DE_CONVALESCENCE as Partial<Record<Lesion, string>>)[l]);
  const effets = (c.activeEffects ?? []).filter((e) => e.effectId !== undefined && marques.includes(e.effectId) && e.duration.scale === 'clock');
  return effets.length ? { effets } : undefined;
}

/** Retire `jours` jours à la convalescence de `lesion` (`lesionAAbreger`) de `c`, la dernière journée d'un trauma restant à
 *  vivre. MSRC 10 l.23 */
export function abregerLaConvalescence(c: Combatant, lesion: LesionEnConvalescence, jours: number): Applique {
  if ('trauma' in lesion) {
    const t = lesion.trauma;
    const avant = t.recoveryDays!;
    t.recoveryDays = Math.max(1, avant - jours);
    return [entreeDeConvalescence(c, t, { etape: 'raccourcie', jours: avant - t.recoveryDays, reste: t.recoveryDays })];
  }
  return lesion.effets.map((e) => {
    if (e.duration.scale === 'clock') e.duration = { ...e.duration, until: e.duration.until - jours * MINUTES_PER_DAY };
    return entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'convalescenceAbregee', lesions: ['luxation'], jours }, valeur: 1 }, { libelle: dataLabel(e.label) });
  });
}

/** Palier d'entraînement d'une prothèse, tel que son entrée de catalogue le DÉCLARE (LDB 73). */
export type ProsthesisTier = NonNullable<import('../data').TrappingData['prosthesisTraining']>[number];

/** Ce qu'un palier rachète, dans l'unité de sa prothèse. */
const trancheDe = (tier: ProsthesisTier): number => tier.reduces ?? tier.reduitDR ?? 0;

/** Un palier est-il DÉJÀ acquis sur cet objet ? `grants` → son drapeau ; une tranche seule → elle
 *  est comptée dans le total racheté (`prosthesisReduced`), `cumul` étant le total attendu jusqu'ici. */
function tierAcquis(it: ItemInstance, tier: ProsthesisTier, cumul: number): boolean {
  if (tier.grants) return tier.grants === 'movement' ? !!it.prosthesisMoveTrained : !!it.prosthesisTrained;
  return (it.prosthesisReduced ?? 0) >= cumul;
}

/** PROCHAIN palier d'entraînement ACHETABLE d'une prothèse portée (LDB 73) : le premier palier DÉCLARÉ
 *  (`TrappingData.prosthesisTraining`, dans l'ordre) qui reste à acquérir — un aspect à lever (`grants`)
 *  ou une tranche de pénalité à racheter (`reduces`, l.19 ; `reduitDR`, CRB 098 l.26). `undefined` si l'objet n'est pas une prothèse
 *  entraînable, n'est pas porté, ou est déjà entièrement maîtrisé.
 *  SOURCE UNIQUE partagée par l'écran d'Avancement et `entrainerLaProthese` (noyau/partyFlow.ts). */
export function nextProsthesisTier(it: ItemInstance): ProsthesisTier | undefined {
  if (!it.equipped) return undefined;
  const tiers = it.prosthesisTraining ?? [];
  let cumul = 0;
  for (const tier of tiers) {
    cumul += trancheDe(tier);
    if (!tierAcquis(it, tier, cumul)) return tier;
  }
  return undefined;
}

/** Acquiert un palier sur l'objet (mute) — SOURCE UNIQUE de la projection palier → état de l'objet. */
export function grantProsthesisTier(it: ItemInstance, tier: ProsthesisTier): void {
  const tranche = trancheDe(tier);
  if (tranche) it.prosthesisReduced = (it.prosthesisReduced ?? 0) + tranche;
  if (tier.grants === 'movement') it.prosthesisMoveTrained = true;
  else if (tier.grants === 'all') it.prosthesisTrained = true;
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
    const worn = prothesesPortees(c, t).length > 0;
    if (worn) n += 1;
  }
  return n;
}


/** La séquelle `t` découle-t-elle d'une AMPUTATION/perte de membre-organe (LDB 18 l.237-283) ? Keyée
 *  par `traumaId` STABLE (`TraumaFiche.amputation` en donnée) — jamais par le `label` d'affichage. */
function isAmputationTrauma(t: SequelleNeuve, cat: Catalogue): boolean {
  return entreeDe('traumas', t.traumaId, cat)?.amputation === true;
}

/** Quels « annulateurs » neutralisent chaque `kind` d'effet passif — TABLE de la fondation unifiée
 *  (LDB 17 Détermination / 85 Insensible / 73 prothèse). Le `kind` (flag de typage) → ses annulateurs. */
const PASSIVE_CANCELLERS: Record<PassiveKind, ('determination' | 'painless' | 'prosthesis-all' | 'prosthesis-move' | 'prosthesis-deuxMains')[]> = {
  douleur: ['determination', 'painless', 'prosthesis-all'],
  mobilite: ['determination', 'painless', 'prosthesis-move'],
  structurel: ['prosthesis-deuxMains'],
  sensoriel: [],
  maladie: [], // LDB 17 l.59-61 n'ouvre la Détermination QUE sur Psychologie / modificateurs de Critique / retrait d'UN État — la fenêtre de conscience de LDB 20 l.164 suspend la SOURCE qui porte l'État (`suspendSource`), pas le canal
  faim: [], // annulé par `noHunger` (flag de sort) — géré à la source Faim (P2), pas par une prothèse de séquelle
  magique: [], // effet actif : rien ne l'annule (il expire) ; pool selon sa source (`poolDeNonCumul`)
  etat: [], // État (LDB 16) : annulé NON PAS ici mais par le flag de combat `ignoreStatePenalties` (au consommateur) ; pool des États (LDB 16 l.13)
  ivresse: [], // LDB 09 l.485 : par la suspension de sa source (`sourceSuspended`)
  intrinseque: [],
};

const DETERMINATION_CANCELLER_ID = 'determination-crit';

/** LDB 17 l.60 */
export const annulateurDeSequelles = Object.freeze({
  id: DETERMINATION_CANCELLER_ID,
  designe: (e: Pick<ActiveEffect, 'effectId'>): boolean => e.effectId === DETERMINATION_CANCELLER_ID,
});

/** Le `kind` est-il ADDITIF (sommé dans la BASE : mutation/qualité, corps/équipement permanent) plutôt que
 *  VOLATIL (trauma/maladie/faim/sort, lu par `effectiveChar`) ? Seuls les `charMod` distinguent les deux. */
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
 *  `sequelle` (la séquelle porteuse `t`, et si son porteur est Insensible à la douleur, qui ne garde que les pénalités
 *  d'amputation : LDB 85 l.195 ; CRB 021 l.274) n'est requise que pour les annulateurs liés au porteur (Insensible/prothèse) ;
 *  les sources SANS séquelle (maladie/faim — gating par Détermination seule) l'omettent. */
function modSurvives(c: Combatant, kind: PassiveKind, cat: Catalogue, sequelle?: { t: Trauma; insensible: () => boolean }): boolean {
  for (const canc of PASSIVE_CANCELLERS[kind]) {
    if (canc === 'determination' && effetsAgissants(c).some((e) => e.ignoreCritMods)) return false;
    if (canc === 'painless' && sequelle && !isAmputationTrauma(sequelle.t, cat) && sequelle.insensible()) return false;
    if (canc === 'prosthesis-all' && sequelle && prosthesisCancels(c, sequelle.t, 'all')) return false;
    if (canc === 'prosthesis-deuxMains' && sequelle && prosthesisCancels(c, sequelle.t, 'deuxMains')) return false;
    if (canc === 'prosthesis-move' && sequelle && prosthesisCancels(c, sequelle.t, 'movement')) return false;
  }
  return true;
}

/** Multiplie la magnitude d'une op d'État par le nombre de pions (perStack — Exténué −10/pion) : `testMod`, `moveMod`,
 *  `jaugeSurete` (EW 17 l.28) et ce que l'État donne à l'assaillant, sauf `sansCumul` ou en Avantage de Test, seuls.
 *  LDB 16 l.11, l.29, l.90 ; DPG 21 l.109 */
function scaleEtatOp(op: OpPassive, mult: number): OpPassive {
  if (mult === 1) return op;
  if (op.op === 'incomingAttackMod' && (op.sansCumul || op.unite === 'avantage' || op.unite === 'desavantage')) return op;
  if (op.op === 'testMod' || op.op === 'jaugeSurete' || op.op === 'incomingAttackMod' || op.op === 'incomingAdvantage') return { ...op, amount: op.amount * mult };
  return op.op === 'moveMod' ? { ...op, mod: op.mod * mult } : op;
}

/** Ops PASSIVES des SÉQUELLES seules (`c.traumas`), `kind` résolu (surcharge de fiche > `traumaOpKind`) et
 *  gating `modSurvives` appliqué. Source UNIQUE de la branche trauma de `passiveMods` ET de la source trauma
 *  du collecteur de DR `skillDRBonus` (engine/ops), qui lit les autres sources (traits/auras/effets/objets)
 *  et n'a pas de recouvrement avec celle-ci. */
export function traumaPassiveMods(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = pertesDesPieds(c);
  let lu: boolean | undefined;
  const insensible = (): boolean => (lu ??= isPainless(traitsPortes(c, cat), cat));
  for (const t of sequellesAgissantes(c)) {
    // `label` = LA séquelle porteuse (« Fracture à la jambe ») : elle porte son nom sur le Combattant,
    // donc une composante de jet issue d'elle n'a jamais à se replier sur sa famille. Aucun `src` : les
    // séquelles ne sont pas une catégorie du Codex — le NOM tient, le LIEN n'existe pas.
    for (const o of pertesCompensees(c, t)) out.push({ op: o, kind: 'intrinseque', label: t.label });
    for (const o of traumaOps(t)) { const kind = t.passiveKind ?? traumaOpKind(o); if (modSurvives(c, kind, cat, { t, insensible })) out.push({ op: o, kind, label: t.label }); }
  }
  return out;
}

/** Les passifs que portent les effets de `c` qui agissent (`ActiveEffect.passive`, `effetsAgissants`), chacun au nom de l'effet :
 *  suspendable (`sourceSuspended`), une op `condition` y est un pion dérivé que la réconciliation pose et retire avec lui (#1695). LDB 48 l.493 */
export const passifsDesEffets = (c: Combatant): PassiveMod[] =>
  effetsAgissants(c).flatMap((e) => (e.passive ?? []).map((op): PassiveMod => ({ op, kind: 'magique', src: effectRef(e), label: e.label, duration: e.duration })));

/** Le porteur montre-t-il AU MOINS un passif VISIBLE (`PassiveMod.visible`, posé au site d'émission) ?
 *  DÉRIVÉ du collecteur `passiveMods` — jamais un second balayage des maladies/séquelles : toute source
 *  qui se met à émettre du visible entre ici sans une ligne de plus. Lu par la Condition `visiblePassive`
 *  (apparence qui suscite la sympathie, LDB 09 l.97). PUR. */
export function aPassifVisible(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return passiveMods(c, cat).some((m) => m.visible === true) && !semble(c, 'sansTache', cat);
}

/** `c` porte-t-il l'op `op` : d'un effet actif (`hasActiveFlag`), d'un passif (`passiveMods`) ou d'un Trait porté
 *  (`Combatant.traits`), inhérent compris. LDB 48 l.758 ; LDB 85 l.241 ; CRB 115 l.358 */
export const porteLOp = (c: Readonly<Combatant>, op: 'noHunger' | 'noBreath', cat: Catalogue): boolean =>
  hasActiveFlag(c, op) || [...passiveMods(c, cat), ...traitPassiveMods(c.traits, cat)].some((m) => m.op.op === op);

/** Les ops de PORTEUR des Qualités des objets portés ou tenus (`passifsDesQualitesPortees`). LDB 60 l.54 ;
 *  CRB 084 l.47 ; ADE II 21 l.214 */
function qualitesPorteesMods(c: Combatant, cat: Catalogue): PassiveMod[] {
  return passifsDesQualitesPortees(c, cat).flatMap(({ src, ops }) => ops.map((op): PassiveMod => ({ op, kind: 'intrinseque', src: effectRef({ source: src }) })));
}

/**
 * Collecteur UNIQUE des ops PASSIVES (`charMod`/`skillMod`/`moveScale`/`maxWeaponHands`/`senseLoss`) de TOUTES
 * les sources — POINT DE LECTURE pour effectiveChar/testValue/defenseValue/effectiveMovement/recomputeLoadout
 * (via les helpers ci-dessous), filtré par type d'op. Gating UNIFORME par `kind` (table `PASSIVE_CANCELLERS`) :
 *  - séquelle : `kind` dérivé du type d'op (`traumaOpKind`) ;
 *  - sort (ActiveEffect) : kind `magique` (expire, non annulable).
 * `domaine` : celui du lancement jugé, que prend un objet lié sans Domaine nommé (`argumentDeLObjet`). `etats` : ceux de ses États qui comptent.
 * Le charMod de SORT reste lu par effectiveChar (e.characteristic/e.bonus) → non émis ici (pas de double comptage).
 */
export function passiveMods(
  c: Combatant, cat: Catalogue = catalogueDuProcessus(), domaine?: string, etats: readonly Combatant['conditions'][number][] = etatsQuiAgissent(c),
): PassiveMod[] {
  const collecter = (): PassiveMod[] => surFichesFigees([c], () => collecterLesPassifs(c, cat, domaine, etats));
  return domaine === undefined && etats === c.conditions ? collecteDeLaFiche(c, 'passifs', cat, collecter) : collecter();
}

function collecterLesPassifs(c: Combatant, cat: Catalogue, domaine: string | undefined, etats: readonly Combatant['conditions'][number][]): PassiveMod[] {
  const out: PassiveMod[] = [];
  out.push(...traumaPassiveMods(c, cat));
  // LDB 20 l.151-153 ; LDB 18 l.338, l.340
  if (modSurvives(c, 'maladie', cat)) {
    out.push(...diseasePassiveOps(c, cat));
  }
  const faim = { kind: 'faim' as const, src: refDeRegle('faim-et-soif') };
  if (c.hunger && penaliteDEchec('faim-et-soif', cat) === 'caracteristiques' && modSurvives(c, 'faim', cat)) {
    for (const key of CHAR_KEYS) for (const mod of hungerCharPenalties(c, key)) out.push({ op: { op: 'charMod', characteristic: key, mod }, ...faim });
  }
  if (c.thirst && penaliteDEchec('faim-et-soif', cat) === 'caracteristiques' && modSurvives(c, 'faim', cat)) { // LDB 18 l.338.
    for (const key of CHAR_KEYS) for (const mod of thirstCharPenalties(c, key)) out.push({ op: { op: 'charMod', characteristic: key, mod }, ...faim });
  }
  // LDB 09 l.473, l.485
  for (const key of CHAR_KEYS) for (const mod of drunkCharPenalties(c, key)) out.push({ op: { op: 'charMod', characteristic: key, mod }, kind: 'ivresse', label: tr('tra.kindIvresse'), src: SOURCE_DE_L_IVRESSE });
  // États (LDB 16) : leur `passive: OpPassive[]` (pénalité de Test → `testMod`, bonus à l'attaquant →
  // `incomingAttackMod`, échelle de Mouvement…) émis kind `etat` (pool NON-CUMUL, le pire seul, LDB 16 l.13).
  // La magnitude d'un `testMod` est multipliée par les pions quand l'entrée porte `perStack` (LDB 16 l.11) ;
  // le gate de combat `ignoreStatePenalties` est appliqué au point de LECTURE (combatTestPenalty).
  const sansLesMagiques = new Set<string>((c.activeEffects ?? []).flatMap((e) => (e.passive ?? []).flatMap((op) => (op.op === 'ignoreStatePenalties' && op.saufMagiques && op.etats ? op.etats : []))));
  for (const cond of etats) {
    const ed = entreeDe('etats', cond.id, cat);
    if (!ed?.passive?.length) continue;
    const ignores = pionsIgnores(c, cond.id, 'penalites', cat); // DPG 21 l.187
    const magiques = sansLesMagiques.has(cond.id) ? (cond.pionsLies ?? []).filter((p) => p.magique).length : Infinity; // RM 48 l.167
    const pions = Math.min(Math.max(1, cond.value ?? 1) - ignores, magiques);
    if (pions <= 0) continue;
    const tus = (cond.pionsLies ?? []).filter((p) => p.source && sourceSuspended(c, effectRef(p))).length; // Lustria 83 l.72
    for (const op of ed.passive) {
      const portants = op.op === 'testMod' ? pions - tus : pions;
      if (portants <= 0) continue;
      const mult = ed.perStack ? portants : 1; // Exténué −10/pion (LDB 16 l.90)
      out.push({ op: scaleEtatOp(op, mult), kind: 'etat', src: { category: 'etats', id: cond.id } });
    }
  }
  // États PSYCHOLOGIQUES ACTIFS (LDB 21, `psychology.json`) : leur `passive` émis dans le MÊME pool `etat` que les
  // États, avec la source de l'affliction. LDB 21 l.33 ; CRB 041 l.25
  for (const p of c.psychState ?? []) {
    if (!isPsychAfflictionActive(p, cat)) continue;
    for (const op of entreeDe('psychologies', p.type, cat)?.passive ?? [])
      out.push({ op, kind: 'etat', src: { category: 'psychologies', id: p.type }, ...(p.sourceId != null ? { sourceId: p.sourceId } : {}) });
  }
  // Mutations de Corruption (LDB 19) : modifs PERMANENTES du corps → leur `passive: OpPassive[]` (vocab unifié,
  // `mutations.json`) émis tel quel en kind `intrinseque`, COMME les traits. (L'armure naturelle apAll/
  // apLocations est lue à part par recomputeLoadout.) Lu inline (la donnée `c.mutations` est sur le Combatant).
  // `src` = LA mutation émettrice : c'est elle qui NOMME la chip du jet (« −20 Visage inversé ») et
  // ouvre sa fiche — jamais la famille anonyme (`srcLabel`, patron des États).
  // `label` : une mutation MAISON (hors `mutations.json`) n'a pas de fiche — elle se nomme par son
  // libellé propre plutôt que par son id brut (arbitrage hors-catalogue, cf. `passivePartLine`).
  for (const m of c.mutations ?? []) for (const op of m.passive ?? []) out.push({ op, kind: 'intrinseque', src: { category: 'mutations', id: m.id }, label: m.label });
  out.push(...qualitesPorteesMods(c, cat));
  // LDB 60 l.22, l.58 ; LDB 63 l.12, l.90
  out.push(...qualityWearMods(c, cat));
  out.push(...horsDeSaTailleMods(c, cat)); // ADE II 12 l.108
  // Objets PORTÉS (equipped) ou TENUS (arme du loadout actif `c.weapons`) : leur `passive: OpPassive[]`
  // (skillMod des Bésicles…) émis kind 'intrinseque' — comme les mutations. Les objets RANGÉS (inside) ne
  // comptent pas (ni equipped ni tenus). Lu par `skillModSum` → `testValue`.
  for (const { objet, src, ops } of passifsDeFicheDesObjets(c)) {
    const instance = argumentDeLObjet(objet, entreeDe('trappings', src.id, cat), cat, c, domaine);
    for (const gabarit of ops) {
      const op = opAvecLArgument(gabarit, instance);
      if (op) out.push({ op, kind: 'intrinseque', src: effectRef({ source: src }), label: objet.label });
    }
  }
  // Traits à modificateur de PROFIL appliqués en DIRECT (LDB 85 : Élite/Coriace/Brutal/Rapide… facultatifs,
  // statbloc d'éditeur, traits accordés) — leurs `PassiveMod` (vocab GameOp unifié, `TraitData.passive`) émis
  // TELS QUELS. Les traits INHÉRENTS d'un profil bestiaire FINAL ne sont PAS dans `liveTraits` (déjà cuits dans
  // `characteristics`/`movement`) → zéro double-compte. Les consommateurs (passiveCharSum/passiveMoveMod) somment.
  if (c.liveTraits?.length) out.push(...traitPassiveMods(c.liveTraits, cat));
  // Talents POSSÉDÉS (LDB 10) : leur `passive: OpPassive[]` (Coup puissant, Dur à cuire… ou Frénésie →
  // grantFreeAttack) émis kind `intrinseque`, par niveau — comme les traits. Disjoint → zéro double-compte.
  out.push(...talentPassiveMods(c, cat));
  for (const op of entreeDe('careers', c.career, cat)?.passive ?? []) out.push({ op, kind: 'intrinseque', src: { category: 'careers', id: c.career! } });
  for (const { id, advances } of c.skills) if (advances > 0) for (const op of entreeDe('skills', id, cat)?.passive ?? []) out.push({ op, kind: 'intrinseque', src: { category: 'skills', id } }); // PDT 73 l.11-29
  out.push(...passifsDesJaugesDuPersonnage(c, cat));
  out.push(...passifsDesEffets(c));
  out.push(...(c.passifsProjetes ?? []).filter((m) => m.kind && m.op.op !== 'tantQue'), ...passifsSousCondition(c)); // DPG 21 l.91 ; DPG 34 l.265
  // SUSPENSION d'une source (`engine/suspension.ts`) : tout ce qu'une source suspendue émet est écarté
  // ICI, au collecteur unique — aucun consommateur n'a à connaître le mécanisme. Les séquelles, SANS
  // `src`, se taisent par leur fiche (`sequellesAgissantes`).
  // (#1695) Une fenêtre de Détermination NOMME l'État qu'elle écarte (LDB 17 l.61, « Retirez un État ») :
  // le mod interrogé porte son id quand c'est une op `condition`, et lui seul tombe.
  // Un État ignoré à certains Tests seulement se retire au Test (`gagnantsDesEtats`). HEPG 46 l.72
  const ignores = new Set<string>(out.flatMap(({ op }) => (op.op === 'ignoreStatePenalties' && op.etats && !op.saufMagiques && !op.skills && !op.contexte && (!op.enCombat || c.initiative !== undefined) ? op.etats : [])));
  const jauges = new Set<string>(out.flatMap(({ op }) => (op.op === 'ignoreStatePenalties' && op.jauges ? op.jauges : [])));
  const suspend = !!c.activeEffects?.some((e) => e.suppressedSource);
  const muettes = c.psychState?.length ? psychologiesMuettes([...out, ...(c.passifsProjetes ?? [])], cat) : undefined; // LDB 48 l.804
  // Une mutation physique ne pèse pas sur les pensées. LDB 48 l.327
  const tu = ({ op, src }: PassiveMod): boolean => (op.op === 'charMod' || (op.op === 'testMod' && op.characteristic !== undefined))
    && malusTu(c, op.characteristic, op.op === 'charMod' ? op.mod : op.unite === 'desavantage' ? -1 : op.amount) && !(src?.category === 'mutations' && entreeDe('mutations', src.id, cat)?.kind === 'physique');
  if (!suspend && !ignores.size && !jauges.size && !muettes?.size && !c.activeEffects?.length) return out;
  return out.filter((m) => !tu(m) && !(m.src?.category === 'etats' && ignores.has(m.src.id)) && !(m.src?.category === 'jauges' && jauges.has(m.src.id)) && !(m.src?.category === 'psychologies' && muettes?.has(m.src.id))
    && !(suspend && sourceSuspended(c, m.src, m.op.op === 'condition' ? m.op.id.id : undefined)));
}

/** Les passifs de `c` avec ceux de TOUS ses Traits, inhérents compris (`passiveMods` ne rend que ceux de `liveTraits`), et ceux d'un effet
 *  qu'un Trait a posé (`PassiveMod.duration`) :
 *  pour les ops qu'un profil ne cuit pas dans ses Caractéristiques (source d'Avantage, DR, Compétence de base).
 *  CRB 115 l.11, l.62 */
export function passifsAvecLesTraits(c: Combatant, cat: Catalogue): PassiveMod[] {
  const traits = [...(c.traits ?? []), ...(c.liveTraits ?? []).filter((l) => !c.traits?.some((t) => t.id === l.id))];
  return [...passiveMods(c, cat).filter((m) => m.src?.category !== 'traits' || m.duration !== undefined), ...traitPassiveMods(traits, cat)];
}

/** Les passifs de `c` (`passiveMods`) et ceux qu'une aura ou une zone lui projettent. */
export const passifsSubis = (c: Combatant, cat: Catalogue): PassiveMod[] => [...passiveMods(c, cat), ...(c.passifsProjetes ?? [])];

/** Les passifs qui taisent ou changent les afflictions de `c` : tous ceux qu'il subit, hors de ses États, dont la pénalité dépend
 *  elle-même de ses afflictions (`pionsIgnores`). DPG 21 l.187 */
export const passifsHorsDesEtats = (c: Combatant, cat: Catalogue): PassiveMod[] => [...passiveMods(c, cat, undefined, []), ...(c.passifsProjetes ?? [])];

/** Les ops `nom` des passifs de `c` (`passifsAvecLesTraits`). */
export const opsDuPorteur = <N extends OpPassive['op']>(c: Combatant, nom: N, cat: Catalogue): Extract<OpPassive, { op: N }>[] =>
  passifsAvecLesTraits(c, cat).flatMap(({ op }) => (op.op === nom ? [op as Extract<OpPassive, { op: N }>] : []));

/** `c` prend-il l'apparence `forme` (op `inapercu`) : ordinaire aux sens magiques, sans tache visible, ou sans rien livrer de ses
 *  pensées à qui le contraint ? LDB 47 l.340 ; EDOC 103 l.27 ; HEPG 37 l.71 */
export const semble = (c: Combatant, forme: 'ordinaire' | 'sansTache' | 'secret', cat: Catalogue): boolean => opsDuPorteur(c, 'inapercu', cat).some((o) => o.forme === forme);

/** La hauteur (m) où `c` se tient au-dessus du sol : la plus grande de ses ops `altitude`. VDM 39 l.150 ; VDM 27 l.65 */
export const altitudeDe = (c: Combatant, cat: Catalogue): number => Math.max(0, ...opsDuPorteur(c, 'altitude', cat).map((o) => o.m ?? 0));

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

/** Les fractions du Mouvement de `c` que ses `moveScale` écrivent, sans cumul : la pire qui réduit, la meilleure qui augmente,
 *  1 sans elle. LDB 46 l.122 ; LDB 18 l.218, l.283 ; Lustria 53 l.116 */
export function echelleDeMouvement(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { reduit: number; augmente: number } {
  const fractions = pmods(c, 'moveScale', undefined, cat).filter((o) => !o.subi).map((o) => o.num / o.den);
  return { reduit: Math.min(1, ...fractions), augmente: pmods(c, 'moveMod', undefined, cat).some((o) => o.sansHausse) ? 1 : Math.max(1, ...fractions) };
}

/** La fraction de tout déplacement qu'un autre impose à `c` que lui laissent ses `moveScale` `subi`, 1 sans eux. VDM 51 l.294 ; VDM 69 l.208 */
export const echelleDesDeplacementsSubis = (c: Combatant, cat: Catalogue): number =>
  Math.min(1, ...pmods(c, 'moveScale', undefined, cat).filter((o) => o.subi).map((o) => o.num / o.den));


/** Σ des `attrMod` de l'attribut `attr` parmi `mods`, évalués sur `ref` avant tout jet (#3060). */
export function sommeAttrMods(mods: readonly PassiveMod[], attr: Extract<OpPassive, { op: 'attrMod' }>['attr'], ref: Combatant | LectureDeCarac | Referent, cat: Catalogue = catalogueDuProcessus()): number {
  return mods.reduce((s, m) => s + (m.op.op === 'attrMod' && m.op.attr === attr ? valeurSansTirage(m.op.mod, ref, cat) : 0), 0);
}

/** Le passif de `mods` qui tient à 0 la Caractéristique `key` (op `caracteristiqueNulle`), `undefined` sans lui. EDOC 084 l.20 */
export const caracteristiqueTenueANul = (mods: readonly PassiveMod[], key: CharKey): PassiveMod | undefined =>
  mods.find(({ op }) => op.op === 'caracteristiqueNulle' && op.characteristic === key);

/** Les `charMod` ADDITIFS (mutation/qualité, kind `intrinseque`) pour la Caractéristique `key`, chacun nommé par
 *  son émetteur (`passivePartLine`), ou ce qui la tient à 0 (`caracteristiqueTenueANul`). MyEdO/game#5815 */
export function passiveCharLines(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof passivePartLine>[] {
  const nul = caracteristiqueTenueANul(passiveMods(c, cat), key);
  if (nul) return [passivePartLine(nul, -c.characteristics[key], cat)];
  return charModsAdditifs(passiveMods(c, cat), key).map((m) => passivePartLine(m, (m.op as Extract<OpPassive, { op: 'charMod' }>).mod, cat));
}

/** Les `charMod` ADDITIFS de `mods` pour la Caractéristique `key` (`passiveCharLines`). */
function charModsAdditifs(mods: readonly PassiveMod[], key: CharKey): PassiveMod[] {
  return filtrerPmods(mods, 'charMod', true).filter((m) => m.op.op === 'charMod' && m.op.characteristic === key);
}

/** Σ des `charMod` ADDITIFS (`passiveCharLines`) — sommés dans la BASE par `effectiveChar` (un corps transformé n'est
 *  pas un bonus magique : hors pool des Sorts). */
export function passiveCharSum(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): number {
  return sommeCharModsAdditifs(c, passiveMods(c, cat), key);
}

/** `passiveCharSum` repliée sur la liste `mods` déjà collectée pour le porteur `c` (`passiveMods`). */
export function sommeCharModsAdditifs(c: Pick<Combatant, 'characteristics'>, mods: readonly PassiveMod[], key: CharKey): number {
  if (caracteristiqueTenueANul(mods, key)) return -c.characteristics[key];
  return charModsAdditifs(mods, key).reduce((s, m) => s + (m.op as Extract<OpPassive, { op: 'charMod' }>).mod, 0);
}

/** Σ de TOUS les `moveMod` (modif ADDITIVE de Mouvement — mutation `intrinseque` + sort `magique`), additifs
 *  par nature quel que soit le kind, ceux à `plancher` comptés après les autres et bornés par lui, et les
 *  hausses perdues sous `sansHausse`. Lu par `effectiveMovement` (sommé avant tout demi-Mouvement). DPG 21 l.109 ; EDOC 084 l.52 */
export function passiveMoveMod(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const tous = pmods(c, 'moveMod', undefined, cat);
  const mods = tous.some((o) => o.sansHausse) ? tous.filter((o) => o.mod <= 0) : tous;
  const libres = mods.reduce((s, o) => (o.plancher === undefined ? s + o.mod : s), 0);
  return mods.reduce((s, o) => (o.plancher === undefined ? s : s + malusAuPlancher(o.mod, o.plancher, c.movement + s)), libres);
}

/** Ce qu'il reste des passifs `mods`, de grandeur `montant` : d'un pool de non-cumul (`poolDeNonCumul`) à l'autre, le meilleur
 *  bonus et la pire pénalité ; hors pool, tous. LDB 46 l.122 ; LDB 40 l.19 */
export const sousLesPools = (mods: readonly PassiveMod[], montant: (m: PassiveMod) => number, cat: Catalogue): PassiveMod[] =>
  retenirParPool(mods.map((mod) => ({ mod, value: montant(mod), pool: poolDeNonCumul(mod.src, cat) }))).map(({ mod }) => mod);

/** La grandeur d'un `testMod` de passif. */
export const montantDuTestMod = (m: PassiveMod): number => (m.op as Extract<OpPassive, { op: 'testMod' }>).amount;

/** Le `testMod` `op` se borne-t-il à certains Tests que seul leur contexte désigne (`etatScopeApplies`, conditions.ts) : un sens,
 *  des Compétences, une attaque, une maladie, un déplacement, une Condition, un seul usage ? LDB 16 l.29, l.35, l.52, l.105 ; CRB 036 l.169 */
export const testModRestreint = (op: Extract<GameOp, { op: 'testMod' }>): boolean =>
  !!(op.sense ?? op.contexte ?? op.skills ?? op.exceptSkills ?? op.attaque ?? op.diseases ?? op.when ?? op.usage ?? op.surReussite) || !!op.movementOnly;

/** Modificateurs de TEST char-qualifiés PASSIFS en pourcentage (`testMod{characteristic}` sans `unite` ni autre borne, `testModRestreint`) pour la Caractéristique `charKey` — mutation
 *  (Visage inversé −20 Soc), objet (Laid), symptôme (Fièvre, LDB 20 l.164), séquelle (Cécité, LDB 18 l.271).
 *  N'altèrent PAS la Caractéristique (≠ charMod, donc hors stats dérivées) : sommés au seul Test
 *  (LDB 14 l.93), les Sorts sous leur pool (LDB 46 l.122). Hors le pool des États (LDB 16 l.13). Lus par `testValue` et
 *  `combatValueModParts`. */
export function passiveTestModParts(c: Combatant, charKey: CharKey, ctx: PorteeDuTest = {}, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  return sousLesPools(passiveMods(c, cat).filter((m) => m.op.op === 'testMod' && !m.op.unite && m.op.characteristic === charKey && !testModRestreint(m.op) && m.kind !== 'etat' && porteeDuTestMod(m.op, ctx, cat)), montantDuTestMod, cat);
}

/** Σ de `passiveTestModParts` — SOURCE UNIQUE (l'affichage et le jet lisent les mêmes composantes). */
export function passiveTestMod(c: Combatant, charKey: CharKey, ctx: PorteeDuTest = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return passiveTestModParts(c, charKey, ctx, cat).reduce((s, m) => s + montantDuTestMod(m), 0);
}

/** Les `testMod` GLOBAUX (sans `characteristic`, ou restreints au-delà d'elle, `testModRestreint`) portés par les MALADIES actives (kind `maladie`), UN PAR
 *  symptôme émetteur — pénalité « −N à TOUS les Tests » (Crampes abdominales −20, MSRC 56 l.9) —, et par le corps ou
 *  l'équipement (kind `intrinseque` : pièce portée hors de sa Taille, ADE II 12 l.108 ; Trait imprimé, Lustria 69 l.7-9), et par les passifs d'un effet, leur portée au Test restant à
 *  juger (`etatScopeApplies`, conditions.ts). NON
 *  exprimable en `charMod` (qui fausserait les stats DÉRIVÉES — SB/BE/Mouvement/PB max). Additive et
 *  CUMULATIVE avec les États (LDB 16 l.13).
 *  Lue par les lignes NOMMÉES du détail de jet (`globalTestLines`, conditions.ts) : le `src` de chaque `PassiveMod`
 *  porte le symptôme. */
export function passiveGlobalTestParts(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  return passifsAvecLesTraits(c, cat)
    .filter((m) => (m.kind === 'maladie' || m.kind === 'intrinseque' || m.kind === 'magique') && m.op.op === 'testMod' && !m.op.unite && (m.op.characteristic == null || testModRestreint(m.op)));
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
export function passivePartLine(m: PassiveMod, amount: number, cat: Catalogue = catalogueDuProcessus()): { label: string; value: number; famille: ModFamille; ref?: CibleEnVue } {
  const { src } = m;
  const entree = src && entreeDuCodex(src.category, src.id, cat);
  return { label: m.label ?? (src ? libelleDeLaCible(src, cat) : ''), value: amount, famille: 'jet', ref: entree && cibleEnVue(src) };
}

/** Variante ÉTIQUETÉE de `traumaCharPenalties` : mêmes valeurs, NOMMÉES par leur octroyeur via le
 *  convertisseur UNIQUE `passivePartLine` (une séquelle s'appelle « Fracture », pas « Séquelle » — le
 *  canal `charMod` dit la MÊME chose que le canal `skillMod`, #1153). `ref` accompagne le nom
 *  jusqu'à la modale d'attaque (`volatileCharLines`). Source UNIQUE : `traumaCharPenalties` en dérive. */
export function traumaCharPenaltiesLabeled(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): VolatilDeCarac[] {
  return volatilsDeCarac(passiveMods(c, cat), key, cat);
}

type VolatilDeCarac = { kind: PassiveKind; label: string; mod: number; ref?: CibleEnVue; src?: CodexTarget };

/** `traumaCharPenaltiesLabeled` repliée sur la liste `mods` déjà collectée pour le porteur (`passiveMods`). */
export function volatilsDeCarac(mods: readonly PassiveMod[], key: CharKey, cat: Catalogue): VolatilDeCarac[] {
  return mods
    .filter((m) => m.op.op === 'charMod' && !isAdditiveKind(m.kind) && m.op.characteristic === key)
    .map((m) => {
      const kind = m.kind ?? 'intrinseque';
      const mod = (m.op as Extract<OpPassive, { op: 'charMod' }>).mod;
      const part = passivePartLine(m, mod, cat);
      return { kind, label: part.label || kind, mod, ref: part.ref, src: m.src };
    });
}

/** Modificateurs de Caractéristique PASSIFS non-`intrinseque` (lus par `effectiveChar`) : traumatismes (LDB 18),
 *  maladies (LDB 20), faim (LDB 18 l.340) et passifs d'un effet actif, toutes sources confondues via le collecteur.
 *  Le gating (Détermination/Insensible/prothèse selon le `kind`) est déjà appliqué par `passiveMods`. */
export function traumaCharPenalties(c: Combatant, key: CharKey, cat: Catalogue = catalogueDuProcessus()): number[] {
  return traumaCharPenaltiesLabeled(c, key, cat).map((p) => p.mod);
}

/** Un `skillMod` restreint à un `sense` (Surdité : « Tests de Perception basés sur l'ouïe », LDB 18)
 *  s'applique-t-il à un Test qui sollicite `testSense` ? Sans restriction (`opSense` absent, ex. Cécité —
 *  déjà scopée par compétence nommée) → toujours. Restreint mais le sens du Test COURANT est INCONNU
 *  (`testSense` absent — cas d'un appelant qui ne le précise pas) → s'applique par défaut (le sens précis
 *  d'un Test de Perception est une donnée NARRATIVE que seul l'appelant connaît, cf. Talent Sens aiguisé
 *  `manual:true`). Restreint et CONNU mais différent → exempté (surdité, LDB 18 l.275). */
function senseMatches(opSense: PairedSense | undefined, testSense: PairedSense | undefined): boolean {
  return opSense == null || testSense == null || opSense === testSense;
}

/** Les `skillMod` de `c` au Test de la Compétence `skill`, malus comme bonus, de toute source que `passiveMods` collecte
 *  (séquelles, mutations, port d'armure, objets, effets posés), chacun nommé par sa source ; `testSense` restreint ceux
 *  qui portent un `sense` (`senseMatches`), et un pool de non-cumul, celui des auras subies compris, ne garde que son
 *  meilleur bonus et sa pire pénalité (`retenirParPool`). LDB 14 l.93 ; LDB 85 l.262 ; LDB 18 l.200, l.283 ; LDB 40 l.19 ; LDB 46 l.122 ; LDB 71 l.29 */
export function skillModParts(c: Combatant, skill: RefDesignee | undefined, testSense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), retenu: (m: PassiveMod) => boolean = () => true): ReturnType<typeof passivePartLine>[] {
  if (!skill) return [];
  const auras = (c.passifsProjetes ?? []).filter((m) => !m.kind).map((m) => (m.src ? m : { ...m, label: tr('cond.natureAura') }));
  const duTest = (mods: readonly PassiveMod[], pool: (m: PassiveMod) => string | undefined) => mods.flatMap((m) =>
    (m.op.op === 'skillMod' && retenu(m) && refCouvre(m.op.skill, skill) && senseMatches(m.op.sense, testSense) ? [{ ...passivePartLine(m, m.op.mod, cat), pool: pool(m) }] : []));
  return retenirParPool([...duTest(passiveMods(c, cat), (m) => poolDeNonCumul(m.src, cat)), ...duTest(auras, () => 'aura')])
    .filter((l) => !malusTu(c, entreeDe('skills', skill.id, cat)?.characteristic, l.value))
    .map(({ pool: _pool, ...ligne }) => ligne);
}

/** Σ de `skillModParts`. */
export function skillModSum(c: Combatant, skill: RefDesignee | undefined, testSense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return skillModParts(c, skill, testSense, cat).reduce((s, l) => s + l.value, 0);
}
