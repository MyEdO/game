import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { Disease } from './disease';
import type { PassiveMod } from './ops';
import type { TraitInstance } from './statEntry';
import { diseasePassiveOps } from './passifsDeMaladie';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { sourceSuspended, effetsAgissants } from './suspension';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import type { Condition } from './flowCore';
import type { MenaceId } from './menace';
import { DIFFICULTY_LADDER } from './tests';
import type { ActiveEffect, CharKey, Combatant, ContexteDeTest, Difficulty, ItemInstance, TalentInstance, Weapon, WeaponLoadout } from './types';

/** Le Test que juge la ligne « Tests » d'un Talent. LDB 10 l.19 ; CRB 021 l.105, l.612 */
export type SujetDeLaLigneTests = SujetDuJet & { contexte?: ContexteDeTest; menace?: MenaceId };

/** Le `t.times` d'une instance de Talent, borné au Maxi numérique ou par spécialisation de son entrée ; un Maxi lu d'un
 *  Bonus ou d'un Domaine borne l'achat (`talentFerme`). CRB 021 l.5, l.13 */
function niveauBorne(t: Pick<TalentInstance, 'talentId' | 'times'>, cat: Catalogue): number {
  const max = entreeDe('talents', t.talentId, cat)?.max;
  if (typeof max === 'number') return Math.min(t.times, max);
  return max != null && typeof max === 'object' && 'parSpecialisation' in max ? Math.min(t.times, max.parSpecialisation) : t.times;
}

/**
 * Valeur « base + bonus permanents de talents » pour une CharKey, SANS les modificateurs
 * de mutations/traumas/sorts/maladies. Utilisé par les lecteurs BRUTS hors-combat
 * (affichage de fiche, calcul PX) qui ont besoin du « vrai départ »
 * incluant les bonus passifs des Talents.
 * Lecture LOCALE des seuls passifs de talents : `passiveCharSum` (trauma.ts) somme les `charMod` additifs
 * de tous les porteurs.
 */
export function baseWithTalents(
  c: Pick<Combatant, 'characteristics'> & Partial<Pick<Combatant, 'talents'>>,
  key: CharKey,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  let val = c.characteristics[key] ?? 0;
  for (const t of c.talents ?? []) {
    const niveau = niveauBorne(t, cat);
    for (const op of entreeDe('talents', t.talentId, cat)?.passive ?? []) {
      if (op.op === 'charMod' && op.characteristic === key) val += op.mod * niveau;
    }
  }
  return val;
}

/** Ce que lit la porte de possession `effectiveTalents` : les Talents acquis, les Traits portés et les objets
 *  portés ou tenus (octrois), les effets actifs (octrois, suspensions) et les maladies (suspensions passives des symptômes). `T` = la forme
 *  des Talents acquis du porteur. */
export interface PorteurDeTalents<T extends Pick<TalentInstance, 'talentId' | 'spec'> = TalentInstance> {
  talents?: readonly T[];
  traits?: readonly Pick<TraitInstance, 'id'>[];
  items?: readonly ItemInstance[];
  weapons?: readonly Pick<Weapon, 'uid'>[];
  loadouts?: readonly WeaponLoadout[];
  activeEffects?: readonly ActiveEffect[];
  diseases?: readonly Disease[];
}

/** Talents qu'un symptôme déclaré suspend tant qu'il dure (`diseasePassiveOps`), ou qu'un objet porté ou tenu suspend
 *  (`passifsDesObjetsPortes`), par `suppressTalents` passif : lecture ciblée d'un passif STRUCTUREL, comme
 *  `talentsOctroyes`. CRB 039 l.187 ; ZI 13 l.907 */
function talentsSuspendusParUnPassif(c: Omit<PorteurDeTalents, 'talents' | 'traits'>, cat: Catalogue): Set<string> {
  const ops = [...diseasePassiveOps(c, cat).map(({ op }) => op), ...passifsDesObjetsPortes(c, cat).flatMap((p) => p.ops)];
  return new Set(ops.flatMap((op) => (op.op === 'suppressTalents' ? op.talents.map((t) => t.id) : [])));
}

/** Un Talent octroyé ; `sAjoute`, un niveau en plus de celui que le porteur a, au-delà du Maxi. DPG 34 l.45 */
type TalentOctroye = RefDesignee & { sAjoute?: true };

/** Talents possédés par l'op passive STRUCTURELLE `grantTalent` (≠ `grantCareerTalent`) d'un Trait porté, lu DIRECT sur
 *  `c.traits`, ou d'un objet porté ou tenu, par sa fiche ou ses Qualités (`passifsDesObjetsPortes`) ; `sAjoute`, un niveau de
 *  plus à qui l'a déjà. MDG 07 l.250 ; ADE II 04 l.228 ; DPG 34 l.45 */
export function talentsOctroyes(c: Pick<PorteurDeTalents, 'traits' | 'items' | 'weapons' | 'loadouts'>, cat: Catalogue = catalogueDuProcessus()): TalentOctroye[] {
  const passifs = [
    ...(c.traits ?? []).map((tr) => entreeDe('traits', tr.id, cat)?.passive),
    ...passifsDesObjetsPortes(c, cat).map((p) => p.ops),
  ];
  return passifs.flatMap((ops) => (ops ?? []).flatMap((op) => (op.op === 'grantTalent' ? [{ id: op.talent.id, ...(op.talent.spec ? { spec: op.talent.spec } : {}), ...('sAjoute' in op && op.sAjoute ? { sAjoute: true as const } : {}) }] : [])));
}

/** Talents octroyés par un effet ACTIF porté (`ActiveEffect.grantedTalent`, op `grantTalent` à durée —
 *  Flambeau de Vertu : Sans peur ; Cœurs ardents : Cœur vaillant ; Chanceux d'un événement de bord).
 *  TEMPORAIRES par construction : ils vivent sur l'effet porteur et s'éteignent avec lui, sans jamais
 *  entrer dans `c.talents` (aucune acquisition, aucun coût en PX, rien à l'avancement). Un effet dont
 *  le compte de Rounds est épuisé ne compte plus (le retrait matériel se fait à la frontière de Round) ;
 *  les échelles `clock`/`adventure` sont purgées par leur horloge respective. */
function effectGrantedTalents(c: Pick<PorteurDeTalents, 'activeEffects'>): RefDesignee[] {
  const out: RefDesignee[] = [];
  for (const e of effetsAgissants(c)) {
    if (!e.grantedTalent) continue;
    if (e.duration.scale === 'rounds' && e.duration.left <= 0) continue;
    out.push({ id: e.grantedTalent.talentId, ...(e.grantedTalent.spec ? { spec: e.grantedTalent.spec } : {}) });
  }
  return out;
}

/** Talents EFFECTIFS d'un combattant : `c.talents` (structurel) + ceux OCTROYÉS par un Trait porté ou
 *  un objet porté ou tenu (`talentsOctroyes`, MDG 07 l.250 ; ADE II 04 l.228) + ceux
 *  octroyés par un effet ACTIF (`effectGrantedTalents`), MOINS ceux qu'un effet actif SUSPEND (op
 *  `suppressTalents`, source `talents` suspendue : `sourceSuspended`, LDB 40 l.80, l.82) ou qu'un symptôme déclaré ou
 *  un objet porté suspend (`suppressTalents` passif, CRB 039 l.187 ; ZI 13 l.907) —
 *  PORTE UNIQUE de la POSSESSION effective : tout lecteur qui demande « le porteur a-t-il ce Talent, à
 *  quel niveau ? » (capacités de combat, +DR, passifs, Groupes, Conditions `has`, fiche) passe par elle.
 *  `c.talents` brut reste la source d'ACQUISITION (achat PX, Maxi, avancement, création) : une
 *  suspension n'y touche pas, le Talent revient sans PX à l'échéance de l'effet. Dédoublonne par
 *  `(talentId, spec)` — un porteur qui possède AUSSI le talent en propre n'est compté qu'une fois
 *  (l'entrée structurelle prime sur l'octroi), sauf un octroi qui s'ajoute (`TalentOctroye.sAjoute`).
 *  Seul lieu où le Niveau se lit, borné (`niveauBorne`), les octrois qui s'ajoutent en sus. */
export function effectiveTalents<T extends Pick<TalentInstance, 'talentId' | 'spec'> = TalentInstance>(
  c: PorteurDeTalents<T>,
  cat: Catalogue = catalogueDuProcessus(),
): (T | TalentInstance)[] {
  const own = c.talents ?? [];
  const granted: TalentOctroye[] = [];
  const enSus: TalentOctroye[] = [];
  const octroyes: TalentOctroye[] = [...talentsOctroyes(c, cat), ...effectGrantedTalents(c)];
  for (const g of [...octroyes.filter((o) => !o.sAjoute), ...octroyes.filter((o) => o.sAjoute)]) {
    const already = own.some((t) => t.talentId === g.id && memeSpecialisation(t.spec, g.spec))
      || granted.some((k) => k.id === g.id && memeSpecialisation(k.spec, g.spec));
    if (!already) granted.push(g);
    else if (g.sAjoute) enSus.push(g);
  }
  const parUnPassif = talentsSuspendusParUnPassif(c, cat);
  return [...own, ...granted.map((g) => ({ talentId: g.id, spec: g.spec, times: 1 }))]
    .filter((t) => !sourceSuspended(c, { category: 'talents', id: t.talentId }) && !parUnPassif.has(t.talentId))
    .map((t) => {
      if (!('times' in t)) return t;
      const times = niveauBorne(t, cat) + enSus.filter((g) => g.id === t.talentId && memeSpecialisation(t.spec, g.spec)).length;
      return times === t.times ? t : { ...t, times };
    });
}

/** Le `match` de la ligne « Tests » d'un Talent porté à la spécialisation `spec` vise-t-il le Test `q` ? Seul juge :
 *  `talentTestSLBonus`, `sourcesDAvantage` et `talentQuiDispense` le lisent. `whenHolds` évalue la Condition `when`, que le moteur ne résout
 *  pas (règle 3 d'AGENTS.md). LDB 10 l.19 ; CRB 021 l.105, l.366, l.612 */
export function matchApplies(
  m: NonNullable<EntreeDuDataset<'talents'>['test']>['matches'][number], spec: string | undefined, q: SujetDeLaLigneTests, whenHolds: (cond: Condition) => boolean,
): boolean {
  if (m.manual) return false;
  if (m.skill) {
    if (m.skill.id !== q.skill?.id) return false;
    const voulue = m.specFromInstance ? spec : m.skill.spec;
    const meme = voulue === q.skill.spec;
    if (m.sauf ? meme : voulue != null && !meme) return false;
  }
  if (m.characteristic && m.characteristic !== q.characteristic) return false;
  if (m.menace && m.menace !== q.menace) return false;
  if (m.contexte && m.contexte !== q.contexte) return false;
  return m.when ? whenHolds(m.when) : true;
}

/**
 * LDB 10 l.19 (Schéma des Talents, « Tests ») : « pour chaque acquisition de ce Talent, vous gagnez +1 DR
 * pour toute utilisation RÉUSSIE de la Compétence liée au Talent. » SOURCE UNIQUE du bonus de DR de Talent
 * (incantation ET Tests de compétence) : Σ des Niveaux des Talents dont un match structuré
 * sans `donne` (`talent.test.matches`, lu sur l'entrée EFFECTIVE — la variante réglée active peut republier la ligne
 * « Tests » du Talent, #563/#564) correspond au Test (`matchApplies`) ; aucun match par libellé.
 * `whenHolds` évalue les contextes `when` (injecté par la couche state ; défaut conservateur = un `when`
 * non vérifiable ne s'applique pas — p.ex. au casting, sans vue de combat).
 */
export function talentTestSLBonus(
  c: Combatant,
  q: SujetDeLaLigneTests,
  whenHolds: (cond: Condition) => boolean = () => false,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  let n = 0;
  for (const inst of effectiveTalents(c, cat)) {
    const matches = entreeDe('talents', inst.talentId, cat)?.test?.matches;
    if (matches?.some((m) => !m.donne && matchApplies(m, inst.spec, q, whenHolds))) n += inst.times;
  }
  return n;
}

/** Le Talent de `c` qui le dispense du Test `q` de Difficulté `difficulty` (`donne: 'dispense'`, jusqu'à `jusqua`
 *  comprise), par son id. CRB 021 l.530, l.562 */
export function talentQuiDispense(
  c: PorteurDeTalents, q: SujetDeLaLigneTests, difficulty: Difficulty, whenHolds: (cond: Condition) => boolean, cat: Catalogue,
): string | undefined {
  return effectiveTalents(c, cat).find((t) => entreeDe('talents', t.talentId, cat)?.test?.matches.some((m) => m.donne === 'dispense'
    && (!m.jusqua || DIFFICULTY_LADDER.indexOf(difficulty) <= DIFFICULTY_LADDER.indexOf(m.jusqua)) && matchApplies(m, t.spec, q, whenHolds)))?.talentId;
}

/** Traits de créature que confèrent les Talents possédés de `c` (`TalentData.confereTrait`), la
 *  spécialisation de l'instance en argument : dérivés à la lecture, jamais posés. LDB 10 l.506, l.548 */
export function traitsConferes(c: Combatant, cat: Catalogue = catalogueDuProcessus()): TraitInstance[] {
  return effectiveTalents(c, cat).flatMap((t) => {
    const id = entreeDe('talents', t.talentId, cat)?.confereTrait?.id;
    if (!id) return [];
    return [t.spec ? { id, arg: t.spec } : { id }];
  });
}

/** Modificateurs PASSIFS continus des talents POSSÉDÉS (`TalentData.passive` : Coup puissant, Dur à cuire…)
 *  en `OpPassive[]`, émis kind `intrinseque` et RÉPÉTÉS par niveau (`t.times`).
 *  Lus par le collecteur `passiveMods` (trauma) EXACTEMENT comme `traitPassiveMods` pour les traits — le
 *  talent (instance = id seul) est résolu dans le catalogue. Disjoint des traits → zéro double-comptage. */
export function talentPassiveMods(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = [];
  for (const t of effectiveTalents(c, cat)) {
    const ops = entreeDe('talents', t.talentId, cat)?.passive;
    // `src` = LE talent émetteur : il NOMME la composante d'un détail de jet et ouvre sa fiche
    // (patron des traits/mutations) — jamais le repli de famille (`passivePartLine`).
    if (ops) for (let i = 0; i < t.times; i++) for (const op of ops) out.push({ op, kind: 'intrinseque', src: { category: 'talents', id: t.talentId }, ...(t.spec ? { spec: t.spec } : {}) });
  }
  return out;
}
