import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { Disease } from './disease';
import type { PassiveMod } from './ops';
import type { TraitInstance } from './statEntry';
import { diseasePassiveOps } from './passifsDeMaladie';
import { sourceSuspended } from './suspension';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import type { Condition } from './flowCore';
import type { MenaceId } from './menace';
import { DIFFICULTY_LADDER } from './tests';
import type { ActiveEffect, CharKey, Combatant, ContexteDeTest, Difficulty, TalentInstance } from './types';

/** Le Test que juge la ligne « Tests » d'un Talent. LDB 10 l.19 ; CRB 021 l.105, l.612 */
export type SujetDeLaLigneTests = SujetDuJet & { contexte?: ContexteDeTest; menace?: MenaceId };

/** Le `t.times` d'une instance de Talent, borné au Maxi numérique ou par spécialisation de son entrée ; un Maxi lu d'un
 *  Bonus ou d'un Domaine borne l'achat (`talentMaxReached`). CRB 021 l.5, l.13 */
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

/** Ce que lit la porte de possession `effectiveTalents` : les Talents acquis, les Traits portés (octrois),
 *  les effets actifs (octrois, suspensions), les auras reçues (octrois) et les maladies (suspensions passives des symptômes). `T` = la forme
 *  des Talents acquis du porteur. */
export interface PorteurDeTalents<T extends Pick<TalentInstance, 'talentId' | 'spec'> = TalentInstance> {
  talents?: readonly T[];
  traits?: readonly Pick<TraitInstance, 'id'>[];
  activeEffects?: readonly ActiveEffect[];
  diseases?: readonly Disease[];
  auraMods?: readonly PassiveMod[];
}

/** Talents qu'un symptôme déclaré suspend tant qu'il dure (`suppressTalents` passif, lu par `diseasePassiveOps`) :
 *  lecture ciblée d'un passif STRUCTUREL, comme `traitGrantedTalents`. CRB 039 l.187 */
function talentsSuspendusParLesMaladies(c: Pick<PorteurDeTalents, 'diseases' | 'activeEffects'>, cat: Catalogue): Set<string> {
  return new Set(diseasePassiveOps(c, cat).flatMap(({ op }) => (op.op === 'suppressTalents' ? op.talents.map((t) => t.id) : [])));
}

/** Talents STRUCTURELLEMENT possédés via un Trait porté (`TraitData.passive` `grantTalent`, ≠
 *  `grantCareerTalent`). MDG 07 l.250. Lu DIRECT sur
 *  `c.traits` (marche pour un PJ ou une créature, indépendant de `liveTraits`/spawn) — même lecture
 *  ciblée que `passiveCastPenalties` (magic.ts) pour un op STRUCTUREL, jamais un modificateur numérique
 *  foldé par `traitPassiveMods`/`passiveMods`. */
export function traitGrantedTalents(c: Pick<PorteurDeTalents, 'traits'>, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  const out: RefDesignee[] = [];
  for (const tr of c.traits ?? []) {
    for (const op of entreeDe('traits', tr.id, cat)?.passive ?? []) {
      if (op.op !== 'grantTalent') continue;
      out.push({ id: op.talent.id, ...(op.talent.spec ? { spec: op.talent.spec } : {}) });
    }
  }
  return out;
}

/** Talents qu'octroient les Talents `talents`, par leur passif `grantTalent`. VDM 13 l.471 */
const talentGrantedTalents = (talents: readonly Pick<TalentInstance, 'talentId'>[], cat: Catalogue): RefDesignee[] =>
  talents.flatMap((t) => (entreeDe('talents', t.talentId, cat)?.passive ?? []).flatMap((op) => (op.op === 'grantTalent' ? [{ id: op.talent.id, ...(op.talent.spec ? { spec: op.talent.spec } : {}) }] : [])));

/** Talents octroyés par un effet ACTIF porté (`ActiveEffect.grantedTalent`, op `grantTalent` à durée —
 *  Flambeau de Vertu : Sans peur ; Cœurs ardents : Cœur vaillant ; Chanceux d'un événement de bord).
 *  TEMPORAIRES par construction : ils vivent sur l'effet porteur et s'éteignent avec lui, sans jamais
 *  entrer dans `c.talents` (aucune acquisition, aucun coût en PX, rien à l'avancement). Un effet dont
 *  le compte de Rounds est épuisé ne compte plus (le retrait matériel se fait à la frontière de Round) ;
 *  les échelles `clock`/`adventure` sont purgées par leur horloge respective. */
function effectGrantedTalents(c: Pick<PorteurDeTalents, 'activeEffects'>): RefDesignee[] {
  const out: RefDesignee[] = [];
  for (const e of c.activeEffects ?? []) {
    if (!e.grantedTalent) continue;
    if (e.duration.scale === 'rounds' && e.duration.left <= 0) continue;
    out.push({ id: e.grantedTalent.talentId, ...(e.grantedTalent.spec ? { spec: e.grantedTalent.spec } : {}) });
  }
  return out;
}

/** Talents EFFECTIFS d'un combattant : `c.talents` (structurel) + ceux OCTROYÉS par un Trait porté
 *  (`traitGrantedTalents`, ex. Marque de Khorne → Savoir-vivre (Suivants de Khorne), MDG 07 l.250) + ceux
 *  octroyés par un effet ACTIF (`effectGrantedTalents`) + ceux d'une aura reçue (`auraMods`, ADE3 71 l.15) + ceux qu'un
 *  Talent acquis octroie (`talentGrantedTalents`), MOINS ceux qu'un effet actif SUSPEND (op
 *  `suppressTalents`, source `talents` suspendue : `sourceSuspended`, LDB 40 l.80, l.82) ou qu'un symptôme déclaré
 *  suspend (`suppressTalents` passif, CRB 039 l.187) —
 *  PORTE UNIQUE de la POSSESSION effective : tout lecteur qui demande « le porteur a-t-il ce Talent, à
 *  quel niveau ? » (capacités de combat, +DR, passifs, Groupes, Conditions `has`, fiche) passe par elle.
 *  `c.talents` brut reste la source d'ACQUISITION (achat PX, Maxi, avancement, création) : une
 *  suspension n'y touche pas, le Talent revient sans PX à l'échéance de l'effet. Dédoublonne par
 *  `(talentId, spec)` — un porteur qui possède AUSSI le talent en propre n'est compté qu'une fois
 *  (l'entrée structurelle prime sur l'octroi). Seul lieu où le Niveau se lit, borné (`niveauBorne`). */
export function effectiveTalents<T extends Pick<TalentInstance, 'talentId' | 'spec'> = TalentInstance>(
  c: PorteurDeTalents<T>,
  cat: Catalogue = catalogueDuProcessus(),
): (T | TalentInstance)[] {
  const own = c.talents ?? [];
  const granted: RefDesignee[] = [];
  const parLesAuras = (c.auraMods ?? []).flatMap(({ op }): RefDesignee[] => (op.op === 'grantTalent' ? [op.talent] : []));
  const parLesMaladies = talentsSuspendusParLesMaladies(c, cat);
  const suspendu = (id: string): boolean => sourceSuspended(c, { category: 'talents', id }) || parLesMaladies.has(id);
  const parLesTalents = talentGrantedTalents(own.filter((t) => !suspendu(t.talentId)), cat);
  for (const g of [...traitGrantedTalents(c, cat), ...effectGrantedTalents(c), ...parLesAuras, ...parLesTalents]) {
    const already = own.some((t) => t.talentId === g.id && memeSpecialisation(t.spec, g.spec))
      || granted.some((k) => k.id === g.id && memeSpecialisation(k.spec, g.spec));
    if (!already) granted.push(g);
  }
  return [...own, ...granted.map((g) => ({ talentId: g.id, spec: g.spec, times: 1 }))]
    .filter((t) => !suspendu(t.talentId))
    .map((t) => {
      if (!('times' in t)) return t;
      const times = niveauBorne(t, cat);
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
    if (ops) for (let i = 0; i < t.times; i++) for (const op of ops) out.push({ op, kind: 'intrinseque', src: { category: 'talents', id: t.talentId } });
  }
  return out;
}
