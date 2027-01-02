import { collecteDeLaFiche } from './fichesFigees';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { libelleDeTalent } from './psych/ciblage';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { Disease } from './disease';
import { usagesDeSeancePris } from './usagesDeSeance';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from './ops/passifs';
import type { TraitInstance } from './statEntry';
import { diseasePassiveOps } from './passifsDeMaladie';
import { talentsDesObjetsPortes, type PassifsDObjet } from './passifsDObjet';
import { memoParIdentite } from '../lib/memoParIdentite';
import {
  sourceSuspended,
  effetsAgissants,
  parLancement,
  passifsRecus,
  acquisSuspendus, traitsAgissants,
} from './suspension';
import { groupMatch } from './groups';
import { isShieldItem } from './items/arme';
import { crewedTeamIndice, resolveQualities } from './qualities/dispatch';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { TestVise } from '../data/schemas/grammaire/mecanique/tests';
import type { Condition } from './flowCore';
import type { TestDesigne } from './skills';
import { contexteTenu, DIFFICULTY_LADDER, type JetDeTest } from './tests';
import type {
  ActiveEffect,
  CharKey,
  Combatant,
  CirconstanceDuTest,
  Difficulty,
  HitLocation,
  LigneDeDR,
  TalentInstance,
  ItemInstance,
  Weapon,
  WeaponLoadout,
} from './types';

/** Le Test que juge la ligne « Tests » d'un Talent. LDB 10 l.19 ; CRB 021 l.105, l.612 */
export type SujetDeLaLigneTests = SujetDuJet & { value?: number }
  & Pick<JetDeTest, 'contexte' | 'menace' | 'sense' | 'vsGroups' | 'vsStatus' | 'psychGroups' | 'competenceAdverse' | 'etat' | 'enDefense' | 'autrePartie' | 'arme' | 'etendu'> & { visee?: HitLocation; auLoin?: true };

/** Le Test que la ligne « Tests » d'un Talent juge dans le jet `jet`. LDB 10 l.19 */
export const sujetDuJet = ({ teste, attaque, contexte, menace, sense, vsGroups, vsStatus, psychGroups, competenceAdverse, etat, enDefense, autrePartie, arme, etendu }: Omit<JetDeTest, 'porteur' | 'teste'> & { teste: TestDesigne }): SujetDeLaLigneTests =>
  ({ ...teste, contexte, menace, sense, vsGroups, vsStatus, psychGroups, competenceAdverse, etat, enDefense, arme, etendu, autrePartie: attaque?.contre ?? autrePartie, visee: attaque?.visee, auLoin: attaque?.auLoin });

/** Le Maxi numérique ou par spécialisation de chaque Talent qui en a un, par id ; un Maxi lu d'un Bonus ou d'un Domaine
 *  borne l'achat (`refusDeLaPrise`). CRB 021 l.5, l.13 */
const maxisDesTalents = memoParIdentite((cat: Catalogue): ReadonlyMap<string, number> =>
  new Map(collectionDuCatalogue('talents', cat).flatMap(({ id, max }): [string, number][] => {
    if (typeof max === 'number') return [[id, max]];
    return max != null && typeof max === 'object' && 'parSpecialisation' in max ? [[id, max.parSpecialisation]] : [];
  })));

/** Le `t.times` d'une instance de Talent, borné au Maxi de son entrée (`maxisDesTalents`). CRB 021 l.5, l.13 */
const niveauBorne = (t: Pick<TalentInstance, 'talentId' | 'times'>, cat: Catalogue): number =>
  Math.min(t.times, maxisDesTalents(cat).get(t.talentId) ?? Infinity);

/** Un Talent octroyé ; `enPlus`, les niveaux gagnés, qu'il soit possédé ou non ; `sAjoute`, un niveau en plus de ceux qu'il a,
 *  octroyé à qui n'en a aucun, chaque octroi compté ; `lancement`, le lancer qui l'octroie. LDB 42 l.136 ; LSS 41 l.77 ; DPG 34 l.45 */
type Octroi = RefDesignee & { enPlus?: number; sAjoute?: true; lancement?: string } & Pick<TalentInstance, 'contexte'>;

/** Ce que les Talents `talents`, au niveau borné (`niveauBorne`), ajoutent au profil de leur porteur : la somme de leurs
 *  `charMod` et celle de leurs `moveMod` passifs. LDB 10 l.18 ; EDO 79 l.11 */
export function apportsDesTalents(
  talents: readonly Pick<TalentInstance, 'talentId' | 'times'>[], cat: Catalogue,
): { caracteristiques: Partial<Record<CharKey, number>>; mouvement: number } {
  const caracteristiques: Partial<Record<CharKey, number>> = {};
  let mouvement = 0;
  for (const t of talents) {
    const niveau = niveauBorne(t, cat);
    for (const op of entreeDe('talents', t.talentId, cat)?.passive ?? []) {
      if (op.op === 'charMod') caracteristiques[op.characteristic] = (caracteristiques[op.characteristic] ?? 0) + op.mod * niveau;
      else if (op.op === 'moveMod') mouvement += op.mod * niveau;
    }
  }
  return { caracteristiques, mouvement };
}

/** Ce que lit la porte de possession `effectiveTalents` : les Talents acquis, les Traits portés et les objets
 *  portés ou tenus (octrois), les effets actifs (octrois, suspensions), les auras reçues (octrois) et les maladies
 *  (suspensions passives des symptômes). `T` = la forme
 *  des Talents acquis du porteur. */
export interface PorteurDeTalents<T extends Pick<TalentInstance, 'talentId' | 'spec'> = TalentInstance> {
  talents?: readonly T[];
  traits?: readonly Pick<TraitInstance, 'id'>[];
  items?: readonly ItemInstance[];
  weapons?: readonly Pick<Weapon, 'uid'>[];
  loadouts?: readonly WeaponLoadout[];
  activeEffects?: readonly ActiveEffect[];
  diseases?: readonly Disease[];
  passifsProjetes?: readonly PassiveMod[];
}

const AUCUN_TALENT: ReadonlySet<string> = new Set();

/** Talents qu'un symptôme déclaré suspend tant qu'il dure (`diseasePassiveOps`), ou qu'un des passifs `desObjets` portés ou
 *  tenus suspend, par `suppressTalents` passif : lecture ciblée d'un passif STRUCTUREL, comme
 *  `talentsOctroyes`. CRB 039 l.187 ; ZI 49 l.45 */
function talentsSuspendusParUnPassif(c: Pick<PorteurDeTalents, 'diseases' | 'activeEffects'>, desObjets: readonly PassifsDObjet[], cat: Catalogue): ReadonlySet<string> {
  if (!desObjets.length && !c.diseases?.length && !c.activeEffects?.length) return AUCUN_TALENT;
  const suspendus = new Set<string>();
  const lire = (op: OpPassive): void => { if (op.op === 'suppressTalents') for (const t of op.talents) suspendus.add(t.id); };
  for (const { op } of diseasePassiveOps(c, cat)) lire(op);
  for (const { ops } of desObjets) ops.forEach(lire);
  return suspendus;
}

/** Les Talents que des ops passives octroient par `grantTalent`. */
const octroisDesOps = (ops: readonly OpPassive[]): Octroi[] => ops.flatMap((op) => (op.op === 'grantTalent'
  ? [{ id: op.talent.id, ...(op.talent.spec ? { spec: op.talent.spec } : {}), ...(typeof op.enPlus === 'number' ? { enPlus: op.enPlus } : {}), ...('sAjoute' in op && op.sAjoute ? { sAjoute: true as const } : {}), ...(op.contexte ? { contexte: op.contexte } : {}) }] : []));

/** Les entrées du dataset `cle` dont le passif octroie un Talent, par catalogue : leurs octrois, par id. */
const octroisDuDataset = (cle: 'traits' | 'talents') => memoParIdentite((cat: Catalogue): ReadonlyMap<string, readonly Octroi[]> =>
  new Map(collectionDuCatalogue(cle, cat).flatMap((e): [string, Octroi[]][] => {
    const octrois = octroisDesOps(e.passive ?? []);
    return octrois.length ? [[e.id, octrois]] : [];
  })));
const octroisDesTraits = octroisDuDataset('traits');
/** VDM 83 l.112 */
const octroisDesTalents = octroisDuDataset('talents');

/** Talents possédés par l'op passive STRUCTURELLE `grantTalent` (≠ `grantCareerTalent`) d'un Trait porté, lu
 *  DIRECT (`traitsAgissants`), ou d'un objet porté ou tenu, par sa fiche ou ses Qualités (`talentsDesObjetsPortes`). MDG 34 l.56 ; ADE II 21 l.226 ; DPG 34 l.45 */
export function talentsOctroyes(c: Pick<PorteurDeTalents, 'traits' | 'activeEffects' | 'items' | 'weapons' | 'loadouts'>, cat: Catalogue = catalogueDuProcessus(), desObjets = talentsDesObjetsPortes(c, cat)): Octroi[] {
  const desTraits = octroisDesTraits(cat);
  return [...traitsAgissants(c).flatMap((tr) => desTraits.get(tr.id) ?? []), ...desObjets.flatMap((p) => octroisDesOps(p.ops))];
}

/** Talents octroyés par un effet ACTIF porté (`ActiveEffect.grantedTalent`, op `grantTalent` à durée —
 *  Flambeau de Vertu : Sans peur ; Cœurs ardents : Cœur vaillant ; Chanceux d'un événement de bord).
 *  TEMPORAIRES par construction : ils vivent sur l'effet porteur et s'éteignent avec lui, sans jamais
 *  entrer dans `c.talents` (aucune acquisition, aucun coût en PX, rien à l'avancement). Un effet dont
 *  le compte de Rounds est épuisé ne compte plus (le retrait matériel se fait à la frontière de Round) ;
 *  les échelles `clock`/`adventure` sont purgées par leur horloge respective. */
function effectGrantedTalents(c: Pick<PorteurDeTalents, 'activeEffects'>): Octroi[] {
  const out: Octroi[] = [];
  for (const e of effetsAgissants(c)) {
    if (!e.grantedTalent) continue;
    if (e.duration.scale === 'rounds' && e.duration.left <= 0) continue;
    const { talentId, ...octroi } = e.grantedTalent;
    out.push({ id: talentId, ...octroi, ...(e.lancement ? { lancement: e.lancement } : {}) });
  }
  return out;
}

/** Talents EFFECTIFS d'un combattant : `c.talents` (structurel) + ceux OCTROYÉS par un Trait porté ou
 *  un objet porté ou tenu (`talentsOctroyes`, MDG 34 l.56 ; ADE II 21 l.226) + ceux
 *  octroyés par un effet ACTIF (`effectGrantedTalents`) + ceux d'une aura reçue ou tenus sous Condition (`passifsProjetes`, ADE3 71 l.15) + ceux qu'un
 *  Talent acquis octroie (`octroisDesTalents`), MOINS ceux qu'un effet actif SUSPEND (op
 *  `suppressTalents`, source `talents` suspendue : `sourceSuspended`, LDB 40 l.77, l.79) ou qu'un symptôme déclaré ou
 *  un objet porté suspend (`suppressTalents` passif, CRB 039 l.187 ; ZI 49 l.45) —
 *  PORTE UNIQUE de la POSSESSION effective : tout lecteur qui demande « le porteur a-t-il ce Talent, à
 *  quel niveau ? » (capacités de combat, +DR, passifs, Groupes, Conditions `has`, fiche) passe par elle.
 *  `c.talents` brut reste la source d'ACQUISITION (achat PX, Maxi, avancement, création) : une
 *  suspension n'y touche pas, le Talent revient sans PX à l'échéance de l'effet. Dédoublonne par
 *  `(talentId, spec)` — un porteur qui possède AUSSI le talent en propre n'est compté qu'une fois
 *  (l'entrée structurelle prime sur l'octroi). Seul lieu où le Niveau se lit, borné (`niveauBorne`) ; le plus haut
 *  `enPlus` d'un Talent, sommé sur son lancer (`parLancement`), s'ajoute au Niveau borné, nul à qui n'a pas le Talent, et chaque
 *  octroi `sAjoute` au-delà du premier. LDB 40 l.19 ; LDB 46 l.122 ; LDB 47 l.17 ; DPG 34 l.45. Aucun quand les
 *  acquis du porteur sont suspendus (`acquisSuspendus`). AA 85 l.30 */
export function effectiveTalents<T extends Pick<TalentInstance, 'talentId' | 'spec'> = TalentInstance>(
  c: PorteurDeTalents<T>,
  cat: Catalogue = catalogueDuProcessus(),
): (T | TalentInstance)[] {
  return collecteDeLaFiche(c, 'talents', cat, () => collecterLesTalents(c, cat));
}

function collecterLesTalents<T extends Pick<TalentInstance, 'talentId' | 'spec'>>(c: PorteurDeTalents<T>, cat: Catalogue): (T | TalentInstance)[] {
  if (acquisSuspendus(c)) return [];
  const own = effetsAgissants(c).some((e) => e.formeEntiere) ? [] : c.talents ?? []; // VDM 69 l.221
  const desObjets = talentsDesObjetsPortes(c, cat);
  const parUnPassif = talentsSuspendusParUnPassif(c, desObjets, cat);
  const parUnEffet = !!c.activeEffects?.some((e) => e.suppressedSource);
  const suspendu = (id: string): boolean => parUnPassif.has(id) || (parUnEffet && sourceSuspended(c, { category: 'talents', id }));
  const desTalents = octroisDesTalents(cat);
  const octrois = [
    ...talentsOctroyes(c, cat, desObjets), ...effectGrantedTalents(c),
    ...passifsRecus(c).flatMap(({ op }) => octroisDesOps([op])),
    ...own.filter((t) => desTalents.has(t.talentId) && !suspendu(t.talentId)).flatMap((t) => desTalents.get(t.talentId)!),
  ];
  const plus = octrois.filter((o) => o.enPlus), simples = octrois.filter((o) => !o.enPlus), enSus: Octroi[] = [];
  const portes: (T | TalentInstance)[] = [...own];
  const [bornes, entiers] = [true, false].map((borne) => simples.filter(({ sAjoute, contexte }) => !sAjoute && !!contexte === borne));
  for (const o of [...entiers, ...bornes, ...simples.filter(({ sAjoute }) => sAjoute), ...plus]) {
    if (!portes.some((t) => t.talentId === o.id && memeSpecialisation(t.spec, o.spec))) portes.push({ talentId: o.id, spec: o.spec, times: o.enPlus ? 0 : 1, ...(o.contexte ? { contexte: o.contexte } : {}) });
    else if (o.sAjoute) enSus.push(o);
  }
  if (!plus.length && !enSus.length && !parUnEffet && !parUnPassif.size) {
    return portes.map((t) => ('times' in t && niveauBorne(t, cat) < t.times ? { ...t, times: niveauBorne(t, cat) } : t));
  }
  return portes.flatMap((t): (T | TalentInstance)[] => {
    if (suspendu(t.talentId)) return [];
    const siens = (o: Octroi): boolean => o.id === t.talentId && memeSpecialisation(t.spec, o.spec);
    const n = Math.max(0, ...parLancement(plus.filter(siens)).map((lancer) => lancer.reduce((s, o) => s + (o.enPlus ?? 0), 0))) + enSus.filter(siens).length;
    if (!('times' in t)) return [n ? { ...t, times: 1 + n } : t];
    const times = niveauBorne(t, cat) + n;
    return [times === t.times ? t : { ...t, times }];
  });
}

/** Le niveau auquel `c` porte le Talent `id`, toutes ses spécialisations comprises ; 0 sans lui. DPG 21 l.55, l.79 */
export function niveauDuTalent(c: Combatant, id: string, cat: Catalogue): number {
  return effectiveTalents(c, cat).reduce((n, t) => n + (t.talentId === id ? t.times ?? 1 : 0), 0);
}

/** Le juge des Conditions `when` d'une ligne « Tests », pour le porteur du Talent. */
export type JugeDesConditions = (cond: Condition, porteur: Combatant, q: SujetDeLaLigneTests) => boolean;

/** Le Test visé `m` couvre-t-il le Test joué `q` ? `voulue` : la spécialisation demandée, celle que `m` nomme par défaut.
 *  CRB 021 l.105, l.366, l.612 */
export function viseLeTest(m: TestVise, q: SujetDeLaLigneTests, cat: Catalogue, voulue: string | undefined = m.skill?.spec): boolean {
  if (m.skill) {
    if (m.skill.id !== q.skill?.id) return false;
    const meme = voulue === q.skill.spec;
    if (m.sauf ? meme : voulue != null && !meme) return false;
  }
  if (m.characteristic && m.characteristic !== q.characteristic) return false;
  if (m.menace && m.menace !== q.menace) return false;
  return !m.contexte || contexteTenu(m.contexte, q, cat);
}

/** Le Test `q` de `c` se fait-il dans la circonstance `k` ? LDB 10 l.28, l.76, l.164, l.220, l.477, l.901, l.968 ; LDB 11 l.81, l.99 */
const circonstanceTenue: Record<CirconstanceDuTest, (c: Combatant, q: SujetDeLaLigneTests, cat: Catalogue) => boolean> = {
  defense: (_c, q) => !!q.enDefense,
  charge: (c, q) => !!c.chargedThisTurn || !!q.arme?.enCharge,
  auContact: (c, q) => !!c.contactWith?.some((id) => id === q.autrePartie),
  attaqueSupplementaire: (_c, q) => q.arme?.horsDeLAction === 'attaqueSupplementaire',
  tirRapide: (_c, q) => q.arme?.horsDeLAction === 'tirRapide',
  viseLaTete: (_c, q) => q.visee === 'tete',
  armeDEquipe: (_c, q, cat) => !!q.arme && (!!q.arme.servieEnEquipe || crewedTeamIndice(q.arme, cat) > 0),
  enSelle: (c) => c.mountId !== undefined,
  testEtendu: (_c, q) => !!q.etendu,
  pareAuBouclier: (_c, q) => !!q.enDefense && !!q.arme && isShieldItem(q.arme),
  porteeLointaine: (_c, q) => !!q.auLoin,
};

/** Le `match` de la ligne « Tests » d'un Talent porté à la spécialisation `spec` vise-t-il le Test `q` ? Seul juge :
 *  `niveauxAuDR`, `sourcesDAvantage` et `talentQuiDispense` le lisent. `whenHolds` évalue la Condition `when` pour le porteur `c`, que le moteur
 *  ne résout pas (règle 3 d'AGENTS.md). `c` porte le Talent `t`, dont il compte l'usage de séance (`apresLUsage`), et dont le
 *  `contexte` tient lieu du leur à tous ses matchs. VDM 31 l.27 ; LDB 10 l.19 ; CRB 021 l.105, l.366, l.514, l.612, l.688 */
export function matchApplies(
  m: NonNullable<EntreeDuDataset<'talents'>['test']>['matches'][number], c: Combatant, t: Pick<TalentInstance, 'talentId' | 'spec' | 'contexte'>,
  q: SujetDeLaLigneTests, whenHolds: JugeDesConditions, cat: Catalogue,
): boolean {
  if (t.contexte && !contexteTenu(t.contexte, q, cat)) return false;
  if (m.apresLUsage && usagesDeSeancePris(c, { id: t.talentId, spec: t.spec }) === 0) return false;
  if (m.menaceDeLInstance && (q.menace === undefined || t.spec !== q.menace)) return false;
  if (m.siAugmentee && !c.skills.some((s) => s.advances > 0 && q.skill !== undefined && refCouvre(q.skill, s))) return false;
  if (m.sensDeLInstance && (q.sense === undefined || t.spec !== q.sense)) return false;
  if (m.groupeDeLInstance && !(t.spec !== undefined && groupMatch(t.spec, [...(q.vsGroups ?? []), ...(q.psychGroups ?? [])], cat))) return false;
  if (m.contre && m.contre.id !== q.competenceAdverse) return false;
  if (m.etat && m.etat.id !== q.etat) return false;
  if (m.arme && !(q.arme && (!m.arme.objet || m.arme.objet.id === q.arme.trappingId) && (!m.arme.qualite || resolveQualities(q.arme, cat).some((r) => r.id === m.arme?.qualite?.id)))) return false;
  if (m.circonstance && !circonstanceTenue[m.circonstance](c, q, cat)) return false;
  if (!viseLeTest(t.contexte ? { ...m, contexte: undefined } : m, q, cat, m.specFromInstance ? t.spec : m.skill?.spec)) return false;
  return m.when ? whenHolds(m.when, c, q) : true;
}

/** Le DR qu'un Niveau de Talent donne au Test réussi que vise sa ligne « Tests ». LDB 10 l.19 ; CRB 021 l.5 */
const drParNiveauDeTalent = (cat: Catalogue): number => entreeDe('regles', 'niveaux-de-talent', cat)?.drParNiveau ?? 0;

/** La ligne « Tests » du Talent `def` à montrer sous `cat` ; `undefined` quand rien n'y joue : aucun match n'y donne quoi que ce
 *  soit, et le Niveau n'y vaut aucun DR. LDB 10 l.19 ; CRB 021 l.5 */
export function ligneTestsEnVigueur(def: EntreeDuDataset<'talents'>, cat: Catalogue): EntreeDuDataset<'talents'>['test'] {
  const matches = def.test?.matches ?? [];
  const joue = matches.length === 0 || matches.some((m) => m.donne) || drParNiveauDeTalent(cat) > 0;
  return joue ? def.test : undefined;
}

/** Le DR que les Niveaux des Talents possédés de `c` donnent au Test `q`, chacun au nom de son Talent : par Niveau, celui de
 *  la règle `niveaux-de-talent` pour un match sans `donne`, +1 pour un match dont le texte du Talent l'imprime
 *  (`donne: 'drParNiveau'`). Un Talent acquis (`c.talents`) qu'une aura octroie aussi vaut un Niveau de plus.
 *  LDB 10 l.19 ; CRB 021 l.5 ; MDG 39 l.54 ; ADE3 71 l.15 */
export function niveauxAuDR(c: Combatant, q: SujetDeLaLigneTests, whenHolds: JugeDesConditions, cat: Catalogue): LigneDeDR[] {
  const parNiveau = drParNiveauDeTalent(cat);
  const acquis = (t: TalentInstance): boolean => (c.talents ?? []).some((a) => a.talentId === t.talentId && memeSpecialisation(a.spec, t.spec));
  const octroyeParUneAura = (t: TalentInstance): boolean =>
    passifsRecus(c).some(({ op }) => op.op === 'grantTalent' && op.talent.id === t.talentId && memeSpecialisation(op.talent.spec, t.spec));
  return effectiveTalents(c, cat).flatMap((t) => {
    const drDuNiveau = Math.max(0, ...(entreeDe('talents', t.talentId, cat)?.test?.matches ?? [])
      .filter((m) => (!m.donne || m.donne === 'drParNiveau') && matchApplies(m, c, t, q, whenHolds, cat))
      .map((m) => (m.donne ? 1 : parNiveau)));
    if (drDuNiveau === 0) return [];
    const niveaux = t.times + (acquis(t) && octroyeParUneAura(t) ? 1 : 0);
    return [{ label: libelleDeTalent({ id: t.talentId, spec: t.spec }, undefined, cat), dr: niveaux * drDuNiveau, famille: 'jet', ref: { category: 'talents', id: t.talentId } }];
  });
}

/** Le Talent de `c` qui le dispense du Test `q` de Difficulté `difficulty` (`donne: 'dispense'`, jusqu'à `jusqua`
 *  comprise), par son id. CRB 021 l.530, l.562 */
export function talentQuiDispense(
  c: Combatant, q: SujetDeLaLigneTests, difficulty: Difficulty, whenHolds: JugeDesConditions, cat: Catalogue,
): string | undefined {
  return effectiveTalents(c, cat).find((t) => entreeDe('talents', t.talentId, cat)?.test?.matches.some((m) => m.donne === 'dispense'
    && (!m.jusqua || DIFFICULTY_LADDER.indexOf(difficulty) <= DIFFICULTY_LADDER.indexOf(m.jusqua))
    && matchApplies(m, c, t, q, whenHolds, cat)))?.talentId;
}

/** Les Talents de `c` qui ôtent au Test `q` ses pénalités : toutes celles de sa situation (`sansMalus`), ou celles du temps
 *  qu'il fait (`sansMalusDuTemps`). LDB 10 l.526, l.663, l.777, l.954 */
export const malusLeves = (c: Combatant, q: SujetDeLaLigneTests, whenHolds: JugeDesConditions, cat: Catalogue): { id: string; leve: 'sansMalus' | 'sansMalusDuTemps' }[] =>
  effectiveTalents(c, cat).flatMap((t) => {
    const leve = entreeDe('talents', t.talentId, cat)?.test?.matches.filter((m) => m.donne?.startsWith('sansMalus') && matchApplies(m, c, t, q, whenHolds, cat)).map((m) => m.donne)[0];
    return leve === 'sansMalus' || leve === 'sansMalusDuTemps' ? [{ id: t.talentId, leve }] : [];
  });

/** Un Talent de `c` ôte-t-il à qui l'écoute de s'opposer à son Test `q` (`donne: 'sansOpposition'`) ? LDB 10 l.792 */
export const testSansOpposition = (c: Combatant, q: SujetDeLaLigneTests, whenHolds: JugeDesConditions, cat: Catalogue): boolean =>
  effectiveTalents(c, cat).some((t) => entreeDe('talents', t.talentId, cat)?.test?.matches.some((m) => m.donne === 'sansOpposition' && matchApplies(m, c, t, q, whenHolds, cat)));

/** Traits de créature que confèrent les Talents possédés de `c` (`TalentData.confereTrait`), la
 *  spécialisation de l'instance en argument : dérivés à la lecture, jamais posés. LDB 10 l.504, l.546 */
function traitsConferes(c: Combatant, cat: Catalogue = catalogueDuProcessus()): TraitInstance[] {
  return effectiveTalents(c, cat).flatMap((t) => {
    const id = entreeDe('talents', t.talentId, cat)?.confereTrait?.id;
    if (!id) return [];
    return [t.spec ? { id, arg: t.spec } : { id }];
  });
}

/** Traits de créature qui agissent chez `c` (`traitsAgissants`) : les siens, dont ceux de ses objets (`synchroniserLesTraitsDesObjets`), puis ceux que
 *  confèrent ses Talents (`traitsConferes`), dérivés à la lecture ; un Trait dérivé que `c` porte déjà n'est pas répété.
 *  LDB 10 l.504, l.546 */
export function traitsPortes(c: Combatant, cat: Catalogue = catalogueDuProcessus()): TraitInstance[] {
  const traits = traitsConferes(c, cat).reduce<TraitInstance[]>((portes, t) => (
    portes.some((p) => p.id === t.id && memeSpecialisation(p.arg, t.arg) && p.value === t.value) ? portes : [...portes, t]), [...(c.traits ?? [])]);
  return [...traitsAgissants({ traits, activeEffects: c.activeEffects, passifsProjetes: c.passifsProjetes })];
}

/** Modificateurs PASSIFS continus des talents POSSÉDÉS (`TalentData.passive` : Coup puissant, Dur à cuire… ; `passiveParSpec` de sa spécialisation)
 *  en `OpPassive[]`, émis kind `intrinseque` et RÉPÉTÉS par niveau (`t.times`).
 *  Lus par le collecteur `passiveMods` (trauma) EXACTEMENT comme `traitPassiveMods` pour les traits — le
 *  talent (instance = id seul) est résolu dans le catalogue. Disjoint des traits → zéro double-comptage. */
export function talentPassiveMods(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = [];
  for (const t of effectiveTalents(c, cat)) {
    const def = entreeDe('talents', t.talentId, cat);
    const ops = [...(def?.passive ?? []), ...(def?.passiveParSpec ?? []).flatMap((p) => (t.spec !== undefined && p.specs.includes(t.spec) ? p.passive : []))];
    // `src` = LE talent émetteur : il NOMME la composante d'un détail de jet et ouvre sa fiche
    // (patron des traits/mutations) — jamais le repli de famille (`passivePartLine`).
    for (let i = 0; i < t.times; i++) for (const op of ops) out.push({ op, kind: 'intrinseque', src: { category: 'talents', id: t.talentId }, ...(t.spec ? { spec: t.spec } : {}) });
  }
  return out;
}
