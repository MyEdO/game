/** Un Test sous les États : portée, modificateurs et canaux. */
import { passifsDesObjetsPortes } from './passifsDObjet';
import type { HitLocation } from './localisations';
import {
  Combatant,
  ActiveEffect,
  type LigneDeDR,
  type IssueImposee,
  type LigneDeSource,
  type CharKey,
  ConditionInstance,
  effectRef,
  sommeDesModificateursDR,
  type ModLine,
  type ModificateursDuTest,
  verser,
  type Difficulty,
  type Main,
  modificateurDeDifficulte,
  type ReverseQuery,
  type ContexteDeTest,
  type Weapon,
} from './types';
import { evalCondition, type ActiviteDuTest, type ConditionCtx } from './conditionsDuFlux';
import type { Status } from './money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { cibleEnVue, libelleDeLaCible, refLabel as libelleDeRef } from '../data/schemas/catalogue/libelles';
import type { MenaceId } from './menace';
import { dataLabel } from '../data/schemas/dataLabel';
import type { NomDeDonnee } from '../i18n/playerText';
import type { EnvironnementDeScene, GatingDeStatut, PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { t } from '../i18n';
import { effectPool, poolDeNonCumul, retenirParPool } from './characteristics';
import { trouveDans } from './milieux';
import { passiveMods, passifsSubis, passiveGlobalTestParts, montantDuTestMod, opsDuPorteur, passifsAvecLesTraits } from './trauma';
import { effetsAgissants, malusTu } from './suspension';
import { easeDifficulty } from './tests';
import { POLITIQUES_DU_COEUR } from './politiqueDuCoeur';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PairedSense } from './ops/contexte';
import type { PassiveMod } from './ops/passifs';
import type { CodexTarget } from './ruleRefs';
import { getTestPolicy } from './testPolicy';
import { DIFFICULTY_LADDER, type Cible, type JetDeTest, cibleDuTest, contexteTenu } from './tests';
import { contexteDesEtats, contexteDuTesteur, effectiveSkillCharKey, testValue, type SujetContextualise } from './skills';
import { afflictionsDe, isFrenzied, isFrenzyCapable, isPsychAfflictionActive } from './psychology';
import { etatsQuiAgissent, hasActiveFlag } from './activeFlags';
import { groupMatch } from './groups';
import { etatsSansEffetSurLAttaque } from './combatFeatures/dispatch';
import { passivePartLine } from './trauma';
import { nomDe } from './nom';
import { determinationDe, effectiveTalents } from './talentEffects';
import { matchApplies, type JugeDesConditions, type SujetDeLaLigneTests } from './talentsPossedes';
import { type RaisonDuRefus } from './raisonsDuRefus';
import { hasCondition, raisonRefusDetermination, refusDeReserveDeDetermination } from './conditions';
import { ligneDeLaPosture } from './reglesChiffrees';

/**
 * Verdict UNIQUE d'une dépense de Détermination — `undefined` = ouverte. Lu par le gate `determination-en-reserve`, par
 * le geste `depenserLaDetermination` et par `DeterminationButton`. `conditionId` absent : la réserve et l'effet qui interdit la
 * dépense (`conditionGating`) comptent seuls ; l'offre de la dépense se juge sur sa donnée (`depense-offerte`). LDB 17 l.59-61
 */
export function refusDeDetermination(c: Combatant, conditionId: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  const reserve = refusDeReserveDeDetermination(determinationDe(c));
  if (reserve) return reserve;
  const source = conditionGating(c, cat).determination;
  if (source) return { motif: 'determinationInterdite', qui: nomDe(c), source };
  if (!conditionId) return undefined;
  if (!c.conditions.some((x) => x.id === conditionId) || !entreeDe('etats', conditionId, cat)) return { motif: 'etatNonPorte' };
  return raisonRefusDetermination(c, conditionId, cat);
}

/** Ce qu'un `testMod` lit du Test pour sa portée (`porteeDuTestMod`). */
export type PorteeDuTest = Pick<EtatTestCtx, 'skill' | 'contexte' | 'psych' | 'vsGroups' | 'psychGroups' | 'domaine' | 'menace' | 'auToucher' | 'attaque'>;

/** La portée d'un `testMod`, passif ou effet actif. */
type PorteeDuModificateur = Pick<Extract<GameOp, { op: 'testMod' }>, 'contexte' | 'saufContexte' | 'menace' | 'siVise'> & { skills?: readonly { readonly id: string; readonly spec?: string }[]; psychTypes?: readonly string[]; groupes?: readonly string[]; domains?: readonly string[] };

/** Un `testMod` borné aux Compétences `skills`, au contexte `contexte` ou à tout autre que `saufContexte`, sous le contexte
 *  `psych` aux Traits Psychologiques `psychTypes`, sous le contexte `incantation` aux Domaines `domains`, aux Tests qui résistent
 *  à `menace`, et aux membres de l'un des Groupes `groupes` (l'interlocuteur du Test, la source du Trait sous le contexte
 *  `psych`), porte-t-il sur le Test `ctx` : PRÉDICAT UNIQUE de sa portée, qu'il soit passif ou effet actif ; celui que borne `siVise` se
 *  lit au Contre-sort seul (`drContreLeSortQuiVise`).
 *  LDB 09 l.126 ; CRB 028 l.220 ; DSLF 060 l.49 ; GMB 23 l.23 ; HEPG 16 l.42 ; HEPG 30 l.57 ; MSRC 10 l.35 ; RM 48 l.183 */
export function porteeDuTestMod(portee: PorteeDuModificateur, ctx: PorteeDuTest, cat: Catalogue): boolean {
  return !portee.siVise && (portee.skills == null || portee.skills.some((r) => ctx.skill !== undefined && refCouvre(r, ctx.skill)))
    && (portee.contexte == null || contexteTenu(portee.contexte, ctx, cat))
    && (portee.saufContexte == null || !contexteTenu(portee.saufContexte, ctx, cat))
    && (portee.menace == null || portee.menace === ctx.menace)
    && (portee.domains == null || (ctx.domaine !== undefined && portee.domains.includes(ctx.domaine)))
    && (portee.groupes == null || portee.groupes.some((g) => groupMatch(g, (portee.contexte === 'psych' ? ctx.psychGroups : ctx.vsGroups) ?? [], cat)))
    && (portee.psychTypes == null || (ctx.psych !== undefined && portee.psychTypes.includes(ctx.psych)));
}

/** L'effet `e` porte-t-il sur le Test `ctx` (`porteeDuTestMod`). */
const effetDuTest = (e: ActiveEffect, ctx: PorteeDuTest, cat: Catalogue): boolean =>
  porteeDuTestMod({ skills: e.testModSkills, contexte: e.testModContexte, saufContexte: e.testModSaufContexte, siVise: e.testModSiVise, menace: e.testModMenace as MenaceId | undefined, psychTypes: e.testModPsych, groupes: e.testModGroupes, domains: e.testModDomains }, ctx, cat);

/** Les DR que `c` ajoute à son Contre-sort quand le Sort contré le vise (`testMod.siVise`), de ses passifs et de ses effets. VDM 33 l.39 */
export const drContreLeSortQuiVise = (c: Combatant, cat: Catalogue): LigneDeDR[] => [
  ...effetsAgissants(c).flatMap((e) => (e.testModDR && e.testModSiVise ? [{ label: e.label, dr: e.testModDR, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : [])),
  ...passifsAvecLesTraits(c, cat).flatMap((m) => {
    if (m.op.op !== 'testMod' || !m.op.siVise) return [];
    const { label, value, ref } = passivePartLine(m, montantDuTestMod(m), cat);
    return [{ label, dr: value, famille: 'jet' as const, ref }];
  }),
];

/** Les passifs projetés sur `c` que leur source empêche de cumuler avec ses pareils (`poolDeNonCumul`) : les auras des Sorts. LDB 46 l.122 */
const projetesHorsCumul = (c: Combatant, cat: Catalogue): PassiveMod[] => (c.passifsProjetes ?? []).filter((m) => !m.kind && poolDeNonCumul(m.src, cat) !== undefined);

/** L'effet `e` vaut-il à la Caractéristique du Test `ctx`, et, s'il ne joue qu'en mouvement, à un Test de déplacement ? */
const viseLaCaracDuTest = (e: ActiveEffect, ctx: EtatTestCtx, cat: Catalogue): boolean =>
  (e.testModChar == null || e.testModChar === caracteristiqueDuTest(ctx, cat)) && (!e.testModMovementOnly || impliqueDeplacement(ctx, cat));

/** Les modificateurs de DR que les effets hors d'une main (`testModDR`) et les passifs de `c` hors du
 *  pool des États (`testMod { unite: 'dr' }`) donnent au Test `ctx`, retenus ensemble sous leurs pools (`retenirParPool`),
 *  puis rendus à leur voie : ceux d'un pool et ceux d'un seul usage passent par celle des effets, que la ligne du jet
 *  compose avant son dé, seule à connaître l'autre partie et seule à garder ce que ce dé éteint. LDB 46 l.122 ; LDB 40 l.19 */
function drRetenus(c: Combatant, ctx: EtatTestCtx, cat: Catalogue, milieux: () => readonly string[], surReussite = false): Record<'effets' | 'passifs', LigneDeDR[]> {
  const retenus = retenirParPool([
    ...effetsAgissants(c).flatMap((e) => (!surReussite && e.testModDR && e.testModHand == null && viseLaCaracDuTest(e, ctx, cat) && effetDuTest(e, ctx, cat)
      ? [{ voie: 'effets' as const, label: e.label, value: e.testModDR, ref: cibleEnVue(effectRef(e)), pool: effectPool(e, cat) }] : [])),
    ...drDeCesPassifs(c, [...passifsAvecLesTraits(c, cat), ...projetesHorsCumul(c, cat)], ctx, milieux, cat, surReussite).map((m) => {
      const { label, value, ref } = passivePartLine(m, montantDuTestMod(m), cat);
      const pool = poolDeNonCumul(m.src, cat);
      return { voie: pool !== undefined || (m.op.op === 'testMod' && m.op.usage !== undefined) ? 'effets' as const : 'passifs' as const, label, value, ref, pool };
    }),
  ].filter((l) => !malusTu(c, caracteristiqueDuTest(ctx, cat), l.value)));
  const voie = (v: 'effets' | 'passifs') => retenus.filter((l) => l.voie === v).map(({ label, value, ref }) => ({ label, dr: value, famille: 'jet' as const, ref }));
  return { effets: voie('effets'), passifs: voie('passifs') };
}

/** Les passifs de `mods` qui donnent un DR au Test `ctx` fait parmi les `milieux`, hors du pool des États : ceux de toute
 *  issue, ou de la seule réussite (`surReussite`). LDB 46 l.122 ; ADE3 34 l.55 */
const drDeCesPassifs = (c: Combatant, mods: readonly PassiveMod[], ctx: EtatTestCtx, milieux: () => readonly string[], cat: Catalogue, surReussite = false): PassiveMod[] => mods.filter((m) =>
  m.op.op === 'testMod' && m.op.unite === 'dr' && !!m.op.surReussite === surReussite && m.kind !== 'etat' && etatScopeApplies(c, m.op, ctx, cat) && dansSonTerrain(m.op, milieux, cat));

/** Les modificateurs de DR des effets actifs hors d'une main (`testModDR`) au Test `ctx`, bornés comme
 *  les `testMod` globaux (`effetDuTest`), les Sorts sous leur pool (`drRetenus`). LDB 46 l.122 ; CRB 070 l.51 ; CRB 024 l.58-63 ; CRB 028 l.220 ; CRB 031 l.98 */
export const drDesEffets = (c: Combatant, ctx: EtatTestCtx, cat: Catalogue): LigneDeDR[] => drRetenus(c, ctx, cat, () => []).effets;

/** Le `testMod` GLOBAL porté par UN effet actif — CRITÈRE UNIQUE. EXCLUT les mods char-QUALIFIÉS
 *  (`testModChar` — Mystracine ±10 par Caractéristique), lus par `testValue` pour la seule carac visée. */
function effectGlobalTestMod(e: ActiveEffect): number {
  return e.testModChar == null && e.testModHand == null ? (e.testMod ?? 0) : 0;
}

/** Lignes des `testMod` GLOBAUX d'effets actifs, et de ceux du corps, de l'équipement, des maladies et des passifs d'effet
 *  (`passiveGlobalTestParts`), chacun borné à ses Tests (`effetDuTest`, `etatScopeApplies`) et au nom de son émetteur : les Sorts entre eux (LDB 46 l.122) et une même
 *  Prière (LDB 40 l.19) gardent meilleur bonus et pire pénalité, leurs auras comprises (`projetesHorsCumul`, `retenirParPool`) ; le reste se somme (LDB 14 l.93).
 *  Hors du pool des États (LDB 16 l.13) et du gate `ignoreStatePenalties`. LDB 09 l.126 ; MSRC 56 l.9 ; ADE II 12 l.108 ; ADE II 21 l.481 */
function lignesGlobalesDeTest(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): ModLine[] {
  const lignes: (ModLine & { pool?: string; lancement?: string })[] = effetsAgissants(c).filter((e) => effetDuTest(e, ctx, cat))
    .map((e) => ({ label: e.label, value: effectGlobalTestMod(e), famille: 'jet', ref: cibleEnVue(effectRef(e)), pool: effectPool(e, cat), lancement: e.lancement }));
  for (const m of passiveGlobalTestParts(c, cat)) {
    if (m.op.op === 'testMod' && etatScopeApplies(c, m.op, ctx, cat)) lignes.push({ ...passivePartLine(m, m.op.amount, cat), pool: poolDeNonCumul(m.src, cat) });
  }
  for (const m of projetesHorsCumul(c, cat)) {
    if (m.op.op === 'testMod' && !m.op.unite && m.op.characteristic == null && etatScopeApplies(c, m.op, ctx, cat)) lignes.push({ ...passivePartLine(m, m.op.amount, cat), pool: poolDeNonCumul(m.src, cat) });
  }
  return retenirParPool(lignes.filter((l) => !malusTu(c, caracteristiqueDuTest(ctx, cat), l.value))).map(({ pool: _pool, lancement: _lancement, ...ligne }) => ligne);
}

/** Les `testMod` portés par les États du combattant (kind `etat`), déjà ×pions (perStack) par le
 *  collecteur, AVEC l'identité Codex de l'État/état psy qui les porte (`PassiveMod.src`). Lus en
 *  « PIRE seul » par combatTestPenaltyParts/testStatePenalty (non-cumul, LDB 16 l.13). */
function etatTestMods(c: Combatant, cat: Catalogue): { op: Extract<OpPassive, { op: 'testMod' }>; src?: CodexTarget }[] {
  const out: { op: Extract<OpPassive, { op: 'testMod' }>; src?: CodexTarget }[] = [];
  for (const m of passiveMods(c, cat)) if (m.kind === 'etat' && m.op.op === 'testMod') out.push({ op: m.op, src: m.src });
  return out;
}

/** Nombre d'États dont les pénalités de Test sont IGNORÉES (op `ignoreStatePenalties{count}` — « Les dames
 *  de L'Anguille », MDG 41 l.97 : « peut ignorer un État », UN seul au choix). Σ des effets actifs porteurs. */
function ignoredStatesCount(c: Combatant): number {
  return effetsAgissants(c).reduce((s, e) => s + (e.ignoreStatesCount ?? 0), 0);
}

/** Un candidat du POOL non-cumul (LDB 16 l.13), avec l'identité de ce qui l'octroie. `nature` = la
 *  FAMILLE du candidat (État, aura de trait…), servie à l'affichage quand `src` manque : un candidat
 *  non identifié ne doit pas emprunter le nom d'une AUTRE famille (une aura n'est pas un État). */
interface PoolCandidate { amount: number; nature: string; src?: CodexTarget }

/** Retire les N PIRES candidats (les plus négatifs) du pool de pénalités d'État — « ignorer UN État » :
 *  le pool non-cumul (le pire seul s'applique, LDB 16 l.13) rend rationnel d'ignorer le pire d'abord.
 *  L'ORDRE DE COLLECTE des survivants est préservé (il départage les ex æquo, cf. `poolWinner`). */
function dropWorst(cand: PoolCandidate[], n: number): PoolCandidate[] {
  if (n <= 0) return cand;
  const dropped = new Set([...cand.keys()].sort((a, b) => cand[a].amount - cand[b].amount).slice(0, n));
  return cand.filter((_, i) => !dropped.has(i));
}

/** Le gagnant du POOL (LDB 16 l.13). Deux candidats de même magnitude portent la MÊME pénalité : seule
 *  la SOURCE affichée les distingue, celle du PREMIER dans l'ordre de collecte (États dans l'ordre de
 *  `Combatant.conditions`, puis états psychologiques, puis auras projetées) — comparaison STRICTE, un
 *  ex æquo ne détrône pas le tenant. */
function poolWinner(cand: PoolCandidate[]): PoolCandidate | undefined {
  return cand.reduce<PoolCandidate | undefined>((best, x) => (best == null || x.amount < best.amount ? x : best), undefined);
}

/** L'unité d'un modificateur d'État au Test : `pourcent` quand son op ne porte pas d'`unite` ; l'Avantage et le cran de
 *  Difficulté, qui ne se posent pas en pool, se lisent à `sourcesDAvantage` et à `cransPassifs`. */
type UniteDuPool = 'pourcent' | Exclude<NonNullable<Extract<GameOp, { op: 'testMod' }>['unite']>, 'avantage' | 'cran'>;

/** Les gagnants du pool des États au Test `ctx`, un par unité, les N États ignorés retirés de chaque unité
 *  (`dropWorst`, MDG 41 l.97), ceux qu'il ignore à ce Test (HEPG 46 l.72) ; rien sous `ignoreStatePenalties` (LDB 42). LDB 16 l.11, l.13 ; CRB 042 l.11, l.13 */
function gagnantsDesEtats(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): Partial<Record<UniteDuPool, PoolCandidate>> {
  if (hasActiveFlag(c, 'ignoreStatePenalties')) return {};
  const cand: Record<UniteDuPool, PoolCandidate[]> = { pourcent: [], dr: [], desavantage: [] };
  const sansEffet = ctx.attaque ? etatsSansEffetSurLAttaque(c, cat) : undefined; // DPG 21 l.195
  const ignores = opsDuPorteur(c, 'ignoreStatePenalties', cat).filter((o) => (o.skills || o.contexte) && (!o.enCombat || c.initiative !== undefined) && porteeDuTestMod({ contexte: o.contexte, skills: o.skills }, ctx, cat)).flatMap((o) => o.etats ?? []);
  for (const m of etatTestMods(c, cat)) {
    if (m.src && (sansEffet?.has(m.src.id) || ignores.some((id) => id === m.src?.id))) continue;
    if (m.op.unite === 'avantage' || m.op.unite === 'cran' || !etatScopeApplies(c, m.op, ctx, cat)) continue;
    cand[m.op.unite ?? 'pourcent'].push({ amount: m.op.amount, nature: t('cond.natureEtat'), src: m.src });
  }
  const n = ignoredStatesCount(c);
  return { pourcent: poolWinner(dropWorst(cand.pourcent, n)), dr: poolWinner(dropWorst(cand.dr, n)), desavantage: poolWinner(dropWorst(cand.desavantage, n)) };
}

/** Le modificateur de DR que les États de `c` imposent au Test `ctx`, au nom de l'État gagnant. CRB 042 l.11, l.13 */
export function drDesEtats(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): LigneDeDR[] {
  const g = gagnantsDesEtats(c, ctx, cat).dr;
  return g?.amount ? [{ label: srcLabel(g.src, g.nature, cat), dr: g.amount, famille: 'jet', ref: cibleEnVue(g.src) }] : [];
}

/** La source de Désavantage que les États de `c` imposent au Test `ctx`, une au plus, au nom de l'État gagnant.
 *  CRB 042 l.13 ; CRB 024 l.54 */
export function desavantageDesEtats(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): LigneDeSource[] {
  const g = gagnantsDesEtats(c, ctx, cat).desavantage;
  return g?.src ? [{ label: srcLabel(g.src, g.nature, cat), famille: 'jet', ref: cibleEnVue(g.src), sens: 'desavantage', cause: `${g.src.category}/${g.src.id}` }] : [];
}

/** Le Test que jugent les sources d'Avantage du porteur : ce qu'il teste, et son contexte. */
export type SujetDAvantage = SujetDeLaLigneTests & Omit<EtatTestCtx, 'skill' | 'characteristic'>;

/** Les sources d'Avantage que `c` porte au Test `sujet` : une par modificateur passif (`testMod { unite: 'avantage' }`, ou `'desavantage'` hors des États, `desavantageDesEtats`),
 *  ceux de tous ses Traits compris, un Avantage ne se cuisant pas au profil, et une par Talent dont une ligne « Tests »
 *  donne l'Avantage ou le dé des unités (`matchApplies`, `whenHolds` pour ses Conditions). Seul lieu qui les rend.
 *  CRB 024 l.50-54 ; CRB 115 l.62 ; CRB 021 l.5, l.680 */
export function sourcesDAvantage(c: Combatant, sujet: SujetDAvantage, whenHolds: JugeDesConditions, cat: Catalogue): LigneDeSource[] {
  const ctx: EtatTestCtx = { ...sujet, characteristic: effectiveSkillCharKey(c, sujet, undefined, cat) };
  const sources: { ref: CodexTarget; sens: LigneDeSource['sens'] }[] = [
    ...passifsAvecLesTraits(c, cat).flatMap((m) => (m.op.op === 'testMod' && (m.op.unite === 'avantage' || (m.op.unite === 'desavantage' && m.kind !== 'etat')) && m.src && etatScopeApplies(c, m.op, ctx, cat) ? [{ ref: m.src, sens: m.op.unite }] : [])),
    ...effectiveTalents(c, cat)
      .flatMap((t) => {
        const donne = entreeDe('talents', t.talentId, cat)?.test?.matches
          .filter((m) => matchApplies(m, c, t, sujet, whenHolds, cat)).map((m) => m.donne).find((d) => d === 'avantage' || d === 'unites');
        return donne ? [{ ref: { category: 'talents' as const, id: t.talentId }, sens: donne }] : [];
      }),
  ];
  return sources.map(({ ref, sens }) => ({ label: srcLabel(ref, '', cat), famille: 'jet', ref: cibleEnVue(ref), sens, cause: `${ref.category}/${ref.id}` }));
}

/** L'op `op` vaut-elle parmi les `milieux` présents : sans terrain qui la borne, partout ; bornée, dans un de ceux de son
 *  terrain d'élection. CRB 115 l.292 */
function dansSonTerrain(op: PassiveMod['op'], milieux: () => readonly string[], cat: Catalogue): boolean {
  if (op.op !== 'testMod' || !op.terrain) return true;
  return 'id' in op.terrain && trouveDans(milieux(), entreeDe('terrainsDElection', op.terrain.id, cat)?.milieux ?? [], cat);
}

/** Les modificateurs de DR que les passifs de `c` hors du pool des États (`testMod { unite: 'dr' }` : objet porté, Trait,
 *  mutation, séquelle, maladie, effet durable, passif projeté par un autre porteur) donnent au Test `ctx` fait parmi les
 *  `milieux`, un par passif, au nom de ce qui l'octroie, dans son terrain s'il en a un (`dansSonTerrain`). Ils cumulent, sauf
 *  les Sorts (`drRetenus`) et les auras de Trait (`lignesDAura`). LDB 46 l.122 ; CRB 071 l.507 ; CRB 074 l.39 ; CRB 087 l.15, l.79, l.85 ; CRB 084 l.47 ;
 *  CRB 115 l.11, l.96, l.292 ; `surReussite` : ceux de la seule réussite, Sorts compris. ADE3 34 l.55 */
export function drPassifs(c: Combatant, ctx: EtatTestCtx, cat: Catalogue, milieux: () => readonly string[] = () => [], surReussite = false): LigneDeDR[] {
  const projetes = drDeCesPassifs(c, c.passifsProjetes ?? [], ctx, milieux, cat, surReussite).filter((m) => !m.kind && !estAuraDeTrait(m) && poolDeNonCumul(m.src, cat) === undefined).map((m) => {
    const { label, value, ref } = passivePartLine(m, montantDuTestMod(m), cat);
    return { label, dr: value, famille: 'jet' as const, ref };
  });
  if (surReussite) return [...Object.values(drRetenus(c, ctx, cat, milieux, true)).flat(), ...projetes];
  return [...drRetenus(c, ctx, cat, milieux).passifs, ...projetes, ...lignesDAura(c, 'dr', ctx, cat).map(({ value, ...ligne }) => ({ ...ligne, dr: value }))];
}

/** Le passif projeté `m` vient-il d'une aura de Trait, qui ne se cumule pas ? LDB 85 l.262 ; CRB 115 l.96 */
const estAuraDeTrait = (m: PassiveMod): boolean => m.src?.category === 'traits';

/** Les modificateurs que projettent sur `c` les auras subies (`passifsProjetes`) au Test `ctx`, toutes en pourcentage hors celles des
 *  Sorts (`projetesHorsCumul`), celles des Traits en DR (`estAuraDeTrait`) : la pire pénalité et le meilleur bonus (`retenirParPool`).
 *  LDB 85 l.262 ; CRB 115 l.96 */
function lignesDAura(c: Combatant, unite: 'dr' | undefined, ctx: EtatTestCtx, cat: Catalogue): Extract<ModLine, { value: number }>[] {
  return retenirParPool((c.passifsProjetes ?? []).flatMap((m) =>
    (!m.kind && m.op.op === 'testMod' && m.op.unite === unite && m.op.characteristic == null && (unite ? estAuraDeTrait(m) : poolDeNonCumul(m.src, cat) === undefined) && etatScopeApplies(c, m.op, ctx, cat)
      ? [{ label: srcLabel(m.src, t('cond.natureAura'), cat), value: m.op.amount, famille: 'jet' as const, ref: cibleEnVue(m.src), pool: 'aura' }] : [])))
    .map(({ pool: _pool, ...ligne }) => ligne);
}

/** La Difficulté `atteinte` après `crans` crans (`easeDifficulty`), que `jusqua` arrête sans la ramener en arrière. ISS 15 l.19 */
function apresLesCrans(atteinte: Difficulty, crans: number, jusqua: Difficulty | undefined): Difficulty {
  const suivante = easeDifficulty(atteinte, crans);
  if (!jusqua) return suivante;
  const [de, vers, borne] = [atteinte, suivante, jusqua].map((d) => DIFFICULTY_LADDER.indexOf(d));
  return DIFFICULTY_LADDER[crans > 0 ? Math.max(vers, Math.min(de, borne)) : Math.min(vers, Math.max(de, borne))];
}

/** Les crans de Difficulté que les passifs de `c` (`testMod { unite: 'cran' }`, négatif = plus dur) ajoutent au Test `ctx`
 *  de Difficulté `difficulty`, un par passif, au nom de ce qui l'octroie : ce que l'échelon atteint (`easeDifficulty`) pèse
 *  de plus que le précédent dans la colonne du cœur. ADE II 21 l.160 ; LDB 12 l.92-94 ; CRB 024 l.67-75 */
export function cransPassifs(c: Combatant, ctx: EtatTestCtx, difficulty: Difficulty, cat: Catalogue): (ModLine | LigneDeDR)[] {
  const coeur = coeurDeLaPartie(cat);
  let atteinte = difficulty;
  return passiveMods(c, cat).flatMap((m) => {
    if (m.op.op !== 'testMod' || m.op.unite !== 'cran' || !etatScopeApplies(c, m.op, ctx, cat)) return [];
    const suivante = apresLesCrans(atteinte, m.op.amount, m.op.jusqua);
    const ecart = modificateurDeDifficulte(suivante, coeur) - modificateurDeDifficulte(atteinte, coeur);
    atteinte = suivante;
    if (!ecart) return [];
    const { label, ref } = passivePartLine(m, ecart, cat);
    return [{ label, famille: 'circonstance' as const, ref, ...(POLITIQUES_DU_COEUR[coeur].echelle === 'dr' ? { dr: ecart } : { value: ecart }) }];
  });
}

/** Ce que les effets actifs (`drDesEffets`), les crans de Difficulté des passifs (`cransPassifs`) et, en défense, la posture
 *  (`ligneDeLaPosture`) de `c` ajoutent à son Test `sujet` de Difficulté `difficulty` : lu par la ligne d'un jet et par le dé jeté sans elle. LDB 12 l.92-94 ; CRB 024 l.58-75 */
export function lignesDuTesteur(c: Combatant, sujet: SujetContextualise & Pick<EtatTestCtx, 'sense'>, difficulty: Difficulty, cat: Catalogue): ModificateursDuTest {
  const ctx = contexteDesEtats(c, sujet, sujet.sense, cat);
  const lues: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(lues, ...drDesEffets(c, ctx, cat), ...cransPassifs(c, ctx, difficulty, cat), sujet.enDefense ? ligneDeLaPosture(c, sujet.skill, cat) : null);
  return lues;
}

/** La cible du Test `sujet` de `c`, telle que la lisent son dé et la chance qu'on en annonce : `valeur` et ce que `lignesDuTesteur`
 *  y ajoute, `points` et `dr` de l'appelant en sus. LDB 12 l.92-94 ; CRB 024 l.58-63 */
export function cibleDuTesteur(
  c: Combatant, sujet: Parameters<typeof lignesDuTesteur>[1], difficulty: Difficulty, cat: Catalogue,
  { valeur = testValue(c, sujet, sujet.sense, cat), points = 0, dr = 0 }: { valeur?: number; points?: number; dr?: number } = {},
): Cible {
  const { mods, modsDR } = lignesDuTesteur(c, sujet, difficulty, cat);
  return cibleDuTest(valeur, difficulty, mods.reduce((n, l) => n + l.value, points), getTestPolicy(cat), dr + sommeDesModificateursDR(modsDR));
}

/** Nom d'AFFICHAGE d'un candidat du POOL. RÈGLE GÉNÉRALE (#1153) : une composante se nomme par son
 *  OCTROYEUR, jamais par sa famille — tous les émetteurs d'État/symptôme posent leur `src`, ce chemin
 *  passe donc toujours par `refLabel`. Le repli `nature` ne subsiste que pour la SEULE famille sans
 *  entité identifiable : l'aura PROJETÉE par un tiers (`Combatant.passifsProjetes`, dont le hook d'arène ne
 *  propage pas toujours le trait émetteur) — « Aura » y est un nom de famille assumé, verrouillé par
 *  `etat-test-penalty.test.ts`. Ajouter une famille ici = un ARBITRAGE, pas un défaut technique. */
export function srcLabel(src: CodexTarget | undefined, nature: string, cat: Catalogue): string {
  return src ? libelleDeLaCible(src, cat) : nature;
}

/**
 * Pénalité des États et des effets aux Tests, en combat et hors combat (LDB 16), DÉCOMPOSÉE en lignes nommées — SOURCE
 * UNIQUE du calcul ET de son affichage. Trois familles, jamais fondues sous un même intitulé :
 *  1. le POOL des États (LDB 16 l.13) — États et états psychologiques : UNE ligne, celle du gagnant,
 *     au nom de SON entité (« −30 Brisé ») avec son renvoi Codex ;
 *  2. le POOL des passifs projetés (`lignesDAura`) : aura de trait (LDB 85 l.262, « une seule fois »), passage
 *     étroit (LSS 38 l.23) : la pire pénalité et le meilleur bonus ;
 *  3. les `testMod` globaux d'effet actif et de passif (`lignesGlobalesDeTest`) : une ligne PAR émetteur.
 * Les familles se SOMMENT entre elles (LDB 14 l.93).
 */
export function combatTestPenaltyParts(c: Combatant, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  // Auras de combat (`passifsProjetes`, `aurasDuCombat`) : un trait ou un effet, pas un État — hors du gate
  // `ignoreStatePenalties` (LDB 42) et dans leur PROPRE pool (LDB 85 l.262).
  const best = gagnantsDesEtats(c, ctx, cat).pourcent;
  const out: ModLine[] = best?.amount ? [{ label: srcLabel(best.src, best.nature, cat), value: best.amount, famille: 'jet', ref: cibleEnVue(best.src) }] : [];
  out.push(...lignesDAura(c, undefined, ctx, cat));
  out.push(...lignesGlobalesDeTest(c, ctx, cat));
  return out;
}

/** Σ de `combatTestPenaltyParts` — la VALEUR que roule le résolveur (l'affichage et le jet ne peuvent
 *  pas diverger : ils lisent les mêmes composantes). */
export function combatTestPenalty(c: Combatant, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return combatTestPenaltyParts(c, ctx, cat).reduce((s, p) => s + p.value, 0);
}

// Tests « impliquant un déplacement » (LDB 16 l.35/l.64) — classification DÉRIVÉE de la donnée
// (`SkillData.movement`, éditable au Codex), jamais une liste d'ids en dur. Acrobaties (spé de
// Représentation) non classables à l'id de base → non couvertes.
/** Le Test `skill` est-il classé « déplacement » (`SkillData.movement`) ? Réutilisée par #193
 *  (Épaule luxée/Genou démis : `testMod.movementOnly` = MÊME catégorie que l'État À Terre/Empêtré). */
export function isMovementSkill(skill: string | undefined = undefined, cat: Catalogue): boolean {
  return !!entreeDe('skills', skill, cat)?.movement;
}

/** CONTEXTE d'un Test lu par le pool d'États (LDB 16 l.13) : Compétence testée, sens sollicité,
 *  maladie à laquelle le Test résiste, déplacement déclaré, Caractéristique testée (absente : celle de la Compétence),
 *  portée de l'attaque quand le Test en est une. */
export interface EtatTestCtx { skill?: RefDesignee; sense?: PairedSense; disease?: string; movement?: boolean; characteristic?: CharKey; attaque?: Exclude<PorteeDAssaut, 'all'>; contexte?: ContexteDeTest; psych?: string;
  /** Le Domaine d'une incantation (`JetDeTest.domaine`). */
  domaine?: string;
  /** Il exige de toucher quelqu'un (`JetDeTest.auToucher`). */
  auToucher?: true;
  /** Les Groupes de l'interlocuteur du Test (`FlowTest.vsGroups`). */
  vsGroups?: readonly string[];
  /** Le dieu que sert l'interlocuteur du Test (`culteDe`). LDB 40 l.83 */
  vsCulte?: string;
  /** Les Groupes de la source du Trait Psychologique auquel le Test résiste. GMB 23 l.23 */
  psychGroups?: readonly string[];
  /** L'id de l'autre partie du Test, son Statut et le monde, que lit une Condition `testMod.when`. VDM 51 l.310 ; ADE3 34 l.55 */
  autrePartie?: string;
  vsStatus?: Status;
  /** La Compétence du Test auquel il s'oppose (`JetDeTest.competenceAdverse`). DSLF 024 l.27 */
  competenceAdverse?: string;
  monde?: ConditionCtx['monde'];
  /** La menace à laquelle le Test résiste (`FlowTest.menace`). LDB 10 l.1012-1016 */
  menace?: MenaceId;
  /** L'Activité dont il est le Test (`CadreDuTest.activite`). DSLF 117 l.20 */
  activite?: ActiviteDuTest;
  /** L'État que la réussite du Test retire (`avecLeContexteDEtat`). LDB 48 l.351 */
  etat?: string;
  /** Le `testMod` d'usage `auChoix` que le porteur joue à ce Test ; tout autre s'y tait. PDTC 27 l.363 */
  joue?: GameOp }

/** Le Test implique-t-il un déplacement (LDB 16 l.35, l.64) ? Compétence classée `movement`, ou Test que
 *  l'appelant déclare tel (`movement` — l'Empoignade, LDB 16 l.64). */
function impliqueDeplacement(ctx: EtatTestCtx, cat: Catalogue): boolean {
  return !!ctx.movement || isMovementSkill(ctx.skill?.id, cat);
}

/** La Caractéristique du Test `ctx` : celle qu'il nomme, sinon celle de sa Compétence. */
export const caracteristiqueDuTest = (ctx: PorteeDuTest & Pick<EtatTestCtx, 'characteristic'>, cat: Catalogue): CharKey | undefined => ctx.characteristic ?? entreeDe('skills', ctx.skill?.id, cat)?.characteristic;

/** Une pénalité d'État RESTREINTE pèse-t-elle sur ce Test ? Sens (LDB 16 l.29, l.45) : la Compétence
 *  l'implique (`SkillData.senses`) et le Test, s'il nomme son sens, nomme celui-là. Déplacement (LDB 16 l.35, l.64). Contexte et Trait Psychologique
 *  (`porteeDuTestMod`). Maladie
 *  (LDB 16 l.105) : le Test résiste à l'une des maladies visées. Compétences visées ou exclues (LDB 16 l.52 ;
 *  CRB 042 l.61), Caractéristique (CRB 042 l.47), Test d'attaque (CRB 036 l.169), Condition jugée sur le testeur `c` et l'autre
 *  partie (`contexteDuTesteur`, ADE3 34 l.55). */
export function etatScopeApplies(c: Combatant, op: Extract<OpPassive, { op: 'testMod' }>, ctx: EtatTestCtx, cat: Catalogue): boolean {
  return !(op.usage === 'auChoix' && ctx.joue !== op) && !malusTu(c, caracteristiqueDuTest(ctx, cat), op.unite === 'desavantage' ? -1 : op.amount) && porteeAtteinte(c, op, ctx, cat);
}

/** La portée d'un passif, usage à part : celle d'un `testMod`, dont `issueDuTest` prend une part. */
type PorteeDUnPassif = PorteeDuModificateur & Pick<Extract<GameOp, { op: 'testMod' }>, 'movementOnly' | 'sense' | 'skills' | 'exceptSkills' | 'characteristic' | 'attaque' | 'diseases' | 'when'>;

/** La portée `op` d'un passif de `c` atteint-elle le Test `ctx`. */
function porteeAtteinte(c: Combatant, op: PorteeDUnPassif, ctx: EtatTestCtx, cat: Catalogue): boolean {
  if (!porteeDuTestMod(op, ctx, cat)) return false;
  if (op.movementOnly && !impliqueDeplacement(ctx, cat)) return false;
  if (op.sense && !(entreeDe('skills', ctx.skill?.id, cat)?.senses?.includes(op.sense) && (ctx.sense == null || ctx.sense === op.sense))) return false;
  if (op.exceptSkills?.some((r) => r.id === ctx.skill?.id)) return false;
  if (op.characteristic && op.characteristic !== caracteristiqueDuTest(ctx, cat)) return false;
  if (op.attaque && !(ctx.attaque && (op.attaque === 'all' || op.attaque === ctx.attaque))) return false;
  if (op.diseases && !op.diseases.some((id) => id === ctx.disease)) return false;
  return !op.when || evalCondition(op.when, contexteDuTesteur(c, ctx, cat), cat);
}

/** Ce que la portée d'un `testMod` de `c` lit de son jet `jet` ; `null` : un jet qui n'est pas un Test. */
export function contexteDuJetDe(c: Combatant, jet: Omit<JetDeTest, 'porteur'>, cat: Catalogue, monde?: () => ConditionCtx['monde']): EtatTestCtx | null {
  const { teste, contexte, psych, domaine, menace, attaque, autrePartie, cadre, auToucher } = jet;
  return 'puissance' in teste ? null : {
    skill: teste.skill, characteristic: effectiveSkillCharKey(c, teste, undefined, cat), contexte, psych, domaine, menace, autrePartie, auToucher, activite: cadre?.activite,
    ...(attaque ? { attaque: attaque.mode, autrePartie: attaque.contre } : {}),
    get monde() { return monde?.(); },
  };
}

/** Ce qu'est le jet, hors d'un Test ordinaire : l'attaque d'une Empoignade déclarée, ou la relance que paie un Point de Chance. */
type OccasionDuJet = 'empoignade' | 'relanceDeChance';

/** Les ops `issueDuTest` de portée `ctx` à l'occasion `occasion` ; absente, d'un Test ordinaire. */
const donneLIssue = (c: Combatant, op: GameOp, ctx: EtatTestCtx, occasion: OccasionDuJet | undefined, cat: Catalogue): op is Extract<GameOp, { op: 'issueDuTest' }> => {
  if (op.op !== 'issueDuTest') return false;
  const { attaque, relanceDeChance, ...portee } = op;
  if (occasion !== (relanceDeChance ? 'relanceDeChance' : attaque === 'empoignade' ? 'empoignade' : undefined)) return false;
  return porteeAtteinte(c, attaque === 'empoignade' ? portee : { ...portee, attaque }, ctx, cat);
};

/** L'issue que donne l'op `o`. */
const issueDe = ({ plancher, reussite, echec, rate }: Extract<GameOp, { op: 'issueDuTest' }>): IssueImposee => ({ plancher, reussite, echec, ...(rate ? { rate } : {}) });

/** Les issues que les passifs de `c` donnent à son jet `jet` (`issueDuTest`), hors celles qu'il choisit de jouer
 *  (`modificateurAuChoix`), chacune une source que son dé lit ; `occasion` : celles qui n'y valent que là ; `monde` : celui où il
 *  se jette, que lit leur Condition. LDB 43 l.162, l.204 ; VDM 57 l.125 */
export function issuesDuTest(c: Combatant, jet: Omit<JetDeTest, 'porteur'>, cat: Catalogue, occasion?: OccasionDuJet, monde?: () => ConditionCtx['monde']): LigneDeSource[] {
  const ctx = contexteDuJetDe(c, jet, cat, monde);
  if (!ctx) return [];
  return passifsAvecLesTraits(c, cat).flatMap(({ op, src }) => {
    if (!donneLIssue(c, op, ctx, occasion, cat) || op.usage) return [];
    const label = srcLabel(src, t('ecran.jet.issue'), cat);
    return [{ label, famille: 'jet' as const, ref: cibleEnVue(src), sens: 'issue' as const, cause: `${src ? `${src.category}/${src.id}` : label}/issue/${JSON.stringify(issueDe(op))}`, issue: issueDe(op) }];
  });
}

/** Le Test `jet` de `c` se jette-t-il deux fois, le moins bon dé gardé (op `deuxJets`). VDM 45 l.187 */
export function jetteDeuxFois(c: Combatant, jet: Omit<JetDeTest, 'porteur'>, cat: Catalogue): boolean {
  const ctx = contexteDuJetDe(c, jet, cat);
  return !!ctx && passifsAvecLesTraits(c, cat).some(({ op }) => op.op === 'deuxJets' && porteeAtteinte(c, op, ctx, cat));
}

const OBJET_JOUE = 'objet/';
/** Un objet consommé (`modificateurAuChoix`) a-t-il servi au jet de sources `sources` ? VDM 77 l.26 */
export const objetJoueAuJet = (sources: readonly LigneDeSource[] | undefined): boolean => !!sources?.some((x) => x.cause?.startsWith(OBJET_JOUE));

/** Le meilleur passif d'usage `auChoix` que `c` peut jouer au jet `jet` : son effet, ou l'objet tenu que ce jeu consomme (VDM 77 l.26), et la source qui l'y porte, de ce
 *  que le jet gagne avec un `testMod`, les Sorts sous leur pool, ou, faute d'un tel gain, de l'issue que donne un
 *  `issueDuTest` ; `null` sans l'un ni l'autre ; `tientUnObjet` : une main l'y tient (`bonusAuChoixDuJet`). PDTC 27 l.363 ; DSLF 018 l.51 ; DSLF 019 l.21, l.53 ; LDB 46 l.122 */
export function modificateurAuChoix(c: Combatant, jet: JetDeTest, cat: Catalogue, tientUnObjet: boolean): (({ effet: ActiveEffect } | { objet: string }) & { source: LigneDeSource }) | null {
  const ctx = contexteDuJetDe(c, jet, cat);
  if (!ctx) return null;
  const montants = (joue?: GameOp) => {
    const q = { ...ctx, joue };
    return { valeur: combatTestPenalty(c, q, cat), dr: sommeDesModificateursDR([...drDesEffets(c, q, cat), ...drPassifs(c, q, cat)]) };
  };
  const sans = montants();
  type Offre = ({ effet: ActiveEffect } | { objet: string }) & { gain: number; source: LigneDeSource };
  const desEffets = effetsAgissants(c).flatMap((effet) => (effet.passive ?? []).flatMap((op): Offre[] => {
    const ref = effectRef(effet);
    const nom = { label: effet.label, famille: 'jet' as const, ref: cibleEnVue(ref), cause: `${ref ? `${ref.category}/${ref.id}` : effet.label}/auChoix` };
    if (donneLIssue(c, op, ctx, undefined, cat) && op.usage) return [{ effet, gain: 1, source: { ...nom, sens: 'issue' as const, issue: issueDe(op) } }];
    if (op.op !== 'testMod' || op.usage !== 'auChoix') return [];
    const avec = montants(op);
    const leve = { valeur: sans.valeur - avec.valeur, dr: sans.dr - avec.dr };
    return [{ effet, gain: -leve.valeur - 10 * leve.dr, source: { ...nom, sens: 'modificateur' as const, leve } }];
  }));
  const desObjets = (tientUnObjet ? passifsDesObjetsPortes(c, cat) : []).flatMap(({ objet, ops }) => ops.flatMap((op): Offre[] => {
    if (op.op !== 'testMod' || op.usage !== 'auChoix' || op.unite !== 'dr' || typeof op.amount !== 'number' || !porteeAtteinte(c, op, ctx, cat)) return [];
    const ref = objet.trappingId ? { ref: cibleEnVue({ category: 'trappings', id: objet.trappingId }) } : {};
    return [{ objet: objet.uid, gain: 10 * op.amount, source: { label: dataLabel(objet.label), famille: 'jet', ...ref, cause: `${OBJET_JOUE}${objet.uid}`, sens: 'modificateur', leve: { valeur: 0, dr: -op.amount } } }];
  }));
  return [...desEffets, ...desObjets].reduce<Offre | null>((m, o) => (o.gain > (m?.gain ?? 0) ? o : m), null);
}

/** Les effets de `cible` dont un `incomingAttackMod` ne sert qu'à la prochaine attaque qui la vise, et que celle de
 *  `attaquant` éteint, sous l'environnement `milieu` de la Scène. VDM 45 l.208 */
export function prochainesAttaquesConsommees(cible: Combatant, attaquant: Combatant | null, mode: 'melee' | 'distance', milieu: EnvironnementDeScene | undefined, cat: Catalogue): ActiveEffect[] {
  return effetsAgissants(cible).filter((e) => e.passive?.some((o) => o.op === 'incomingAttackMod' && o.usage === 'prochain' && (o.mode === 'all' || o.mode === mode)
    && (!o.environments || (!!milieu && o.environments.includes(milieu))) && !(o.saufAttaquant && attaquant && hasCondition(attaquant, o.saufAttaquant.id, cat))));
}

/** Ce qu'un effet actif qualifié par Caractéristique lit du Test : la main et le déplacement, que filtrent `testModHand` et
 *  `testModMovementOnly`, et sa portée (`porteeDuTestMod`). */
type ContexteDuTestDeCarac = { deuxMains?: boolean; weaponHand?: Main; movement?: boolean } & PorteeDuTest;

/** Les `testMod` actifs qualifiés par la Caractéristique `ck` (#193), lus par `testValue`, `combatValue` et
 *  `defenseValue`, sous le contexte `ctx` du Test. */
export function activeCharTestModParts(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return effetsDuTestDeCarac(c, ck, ctx, cat).flatMap((e) => (e.testMod ? [{ label: e.label, value: e.testMod, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : []));
}

/** Les effets ACTIFS qualifiés par Caractéristique qui pèsent sur le Test de `ck` dans le contexte `ctx`. */
function effetsDuTestDeCarac(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac, cat: Catalogue): ActiveEffect[] {
  return effetsAgissants(c).filter((e) => (e.testModChar === ck || (e.testModChar == null && e.testModHand != null && e.testModDR != null))
    && (e.testModHand == null || e.testModHand === ctx.weaponHand || (ctx.deuxMains && e.testModChar == null))
    && (!e.testModMovementOnly || !!ctx.movement) && !malusTu(c, ck, e.testMod ?? e.testModDR ?? 0) && effetDuTest(e, ctx, cat));
}

/**
 * Hors attaque et parade, seuls les modificateurs du bras sans Caractéristique
 * s'appliquent aux Tests qui le mobilisent. CRB 038 l.142
 */
export function activeDRDuBras(c: Combatant, ctx: { weaponHand?: Main; deuxMains?: boolean }): LigneDeDR[] {
  return effetsAgissants(c).flatMap((e) => (e.testModDR && e.testModChar == null && e.testModHand != null && (ctx.deuxMains || ctx.weaponHand === e.testModHand)
    ? [{ label: e.label, dr: e.testModDR, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : []));
}

/** DR au Test de la seule Caractéristique, quelle que soit l'issue. CRB 038 l.159 */
export function drDesTestsBruts(c: Combatant, q: ReverseQuery): LigneDeDR[] {
  if (q.skill || !q.characteristic) return [];
  return effetsAgissants(c).flatMap((e) => (e.drBonus ?? []).filter((b) => 'characteristic' in b && b.testBrut && b.characteristic === q.characteristic)
    .map((b) => ({ label: e.label, dr: b.bonus, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) })));
}

/** Le pendant de DR de `activeCharTestModParts`, des seuls effets que borne une main ; les autres se lisent à `drDesEffets`. CRB 024 l.58-75 */
export function activeCharTestDRParts(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac = {}, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  return effetsDuTestDeCarac(c, ck, ctx, cat).flatMap((e) => (e.testModDR && e.testModHand != null ? [{ label: e.label, dr: e.testModDR, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : []));
}

/** Σ de `activeCharTestModParts` — SOURCE UNIQUE (l'affichage et le jet lisent les mêmes composantes). */
export function activeCharTestMod(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return activeCharTestModParts(c, ck, ctx, cat).reduce((s, p) => s + p.value, 0);
}
/** Pénalité aux Tests HORS COMBAT de la Compétence `skill`, en lignes nommées : celles de `combatTestPenaltyParts`, lues au
 *  contexte de ce Test. `testStatePenalty` en est la somme. */
export const testStatePenaltyParts = (c: Combatant, skill: RefDesignee | undefined = undefined, ctx: Omit<EtatTestCtx, 'skill'> = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] =>
  combatTestPenaltyParts(c, { ...ctx, skill }, cat);

/** Σ de `testStatePenaltyParts` — la VALEUR que roule `testValue` (l'affichage et le jet ne peuvent
 *  pas diverger : ils lisent les mêmes composantes), miroir de `combatTestPenalty`. */
export function testStatePenalty(c: Combatant, skill: RefDesignee | undefined = undefined, ctx: Omit<EtatTestCtx, 'skill'> = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return testStatePenaltyParts(c, skill, ctx, cat).reduce((s, p) => s + p.value, 0);
}

/**
 * Avantage(s) GAGNÉ(s) par l'assaillant qui attaque `target` à la portée `attaque` — lu en DONNÉES (`passive`
 * `incomingAdvantage`, kind `etat`). LDB 14 l.202 ; LDB 16 l.13, l.125.
 * Non-cumul : le MEILLEUR seul. ≠ bonus de TOUCHE (`incomingAttackLines`).
 */
export function incomingAdvantage(target: Combatant, attaque: Weapon['type'], cat: Catalogue = catalogueDuProcessus()): number {
  let best = 0;
  for (const m of passiveMods(target, cat)) {
    if (m.kind === 'etat' && m.op.op === 'incomingAdvantage' && (m.op.mode === attaque || m.op.mode === 'all')) {
      best = Math.max(best, m.op.amount);
    }
  }
  return best;
}

/** Ce que les STATUTS portés (États, Psychologie) et les effets portés ou projetés (op `restriction`) ôtent à `c` — lu
 *  en DONNÉES (`gatingDeStatutSchema`), jamais par-nom, une affliction seulement active (`isPsychAfflictionActive`). Seule lecture. Agrégation : `sansCouvertDeStructure`, `rampe`,
 *  `augmentations`, `vol`, `gratuites`, les `ambitions` et les portées `interdit` sont des OU ; `cannotDefend` : `true` d'un seul l'emporte, sinon les
 *  Compétences de chacun s'ajoutent ; `noAction`, `interdit`, `competences`, `elan`, `interlocuteurs` (`evite`), `armure` et `determination` nomment qui les
 *  impose, une attaque interdite à quelques cibles près (`restriction.sauf`) relevant de `detourneDe` ; le Mouvement prend le PIRE
 *  (`none` > `crawl` > `half` > normal). `crawl` (LDB 16 l.35) est une moitié de Mouvement (`effectiveMovement`)
 *  qui ferme en plus la Course (`refusDeCourse`). `sauf` : les États que le lecteur écarte. */
export type MouvementDuStatut = 'normal' | NonNullable<GatingDeStatut['movement']>;
const RANG_DU_MOUVEMENT: Record<MouvementDuStatut, number> = { normal: 0, half: 1, crawl: 2, none: 3 };
/** Ce que les statuts et les restrictions portés ôtent à `c` en une seule agrégation. */
export function conditionGating(c: Combatant, cat: Catalogue, sauf?: (etat: ConditionInstance) => boolean): {
  noAction: NomDeDonnee | undefined; cannotDefend: boolean | readonly RefDesignee[]; sansCouvertDeStructure: boolean; movement: MouvementDuStatut; rampe: boolean;
  interdit: ReadonlyMap<Exclude<PorteeDAssaut, 'all'>, NomDeDonnee>; competences: readonly { skill: RefDesignee; source: NomDeDonnee }[];
  augmentationsIgnorees: boolean; determination: NomDeDonnee | undefined; volInterdit: boolean; ambitions: ReadonlySet<string>;
  elanIntransmissible: NomDeDonnee | undefined; gratuitesPerdues: boolean; evite: NomDeDonnee | undefined;
  armuresInterdites: readonly { lieux?: readonly HitLocation[]; source: NomDeDonnee }[]; indesarmable: boolean;
} {
  let noAction: NomDeDonnee | undefined; let rampe = false; let cannotDefend: boolean | readonly RefDesignee[] = false; let sansCouvertDeStructure = false; let movement: MouvementDuStatut = 'normal';
  const interdit = new Map<Exclude<PorteeDAssaut, 'all'>, NomDeDonnee>();
  const competences: { skill: RefDesignee; source: NomDeDonnee }[] = [];
  let augmentationsIgnorees = false; let determination: NomDeDonnee | undefined; let volInterdit = false;
  const ambitions = new Set<string>(); let elanIntransmissible: NomDeDonnee | undefined; let gratuitesPerdues = false; let evite: NomDeDonnee | undefined; let indesarmable = false;
  const armuresInterdites: { lieux?: readonly HitLocation[]; source: NomDeDonnee }[] = [];
  const apply = (g: GatingDeStatut | undefined, nom: () => string): void => {
    if (!g) return;
    const source = dataLabel(nom());
    if (g.action === 'none') noAction ??= source;
    if (g.movement === 'crawl') rampe = true;
    if (g.cannotDefend && cannotDefend !== true) cannotDefend = g.cannotDefend === true || [...(cannotDefend || []), ...g.cannotDefend];
    if (g.sansCouvertDeStructure) sansCouvertDeStructure = true;
    if (g.movement && RANG_DU_MOUVEMENT[g.movement] > RANG_DU_MOUVEMENT[movement]) movement = g.movement;
    for (const p of g.interdit ?? []) for (const x of p === 'all' ? ['melee', 'distance'] as const : [p]) if (!interdit.has(x)) interdit.set(x, source);
    for (const skill of g.skills ?? []) competences.push({ skill, source });
    if (g.augmentations) augmentationsIgnorees = true;
    if (g.determination) determination ??= source;
    if (g.vol) volInterdit = true;
    for (const id of g.ambitions ?? []) ambitions.add(id);
    if (g.elan) elanIntransmissible ??= source;
    if (g.gratuites) gratuitesPerdues = true;
    if (g.interlocuteurs) evite ??= source;
    if (g.armure) armuresInterdites.push({ ...(g.armure === 'interdite' ? {} : { lieux: g.armure }), source });
    if (g.desarmement) indesarmable = true;
  };
  for (const cond of etatsQuiAgissent(c)) if (!sauf?.(cond)) apply(entreeDe('etats', cond.id, cat)?.gating, () => libelleDeRef('etats', { id: cond.id }, undefined, cat));
  for (const cond of c.conditions) if (cond.pionsLies?.some((p) => p.parole)) apply({ movement: 'none' }, () => libelleDeRef('etats', { id: cond.id }, undefined, cat)); // LDB 10 l.95
  for (const p of afflictionsDe(c, cat)) if (isPsychAfflictionActive(p, cat)) apply(entreeDe('psychologies', p.type, cat)?.gating, () => libelleDeRef('psychologies', { id: p.type }, undefined, cat));
  for (const m of passifsSubis(c, cat)) if (m.op.op === 'restriction') apply(m.op.sauf ? { ...m.op.gating, interdit: undefined } : m.op.gating, () => passivePartLine(m, 0, cat).label);
  return { noAction, cannotDefend, sansCouvertDeStructure, movement, rampe, interdit, competences, augmentationsIgnorees, determination, volInterdit, ambitions, elanIntransmissible, gratuitesPerdues, evite, armuresInterdites, indesarmable };
}

/** Un effet porté tient `c` pour sans défense (op `sansDefense`). CRB 036 l.183 */
export const tenuSansDefense = (c: Combatant, cat: Catalogue): boolean => passiveMods(c, cat).some((m) => m.op.op === 'sansDefense');

/** Ne peut pas se défendre lors d'un Test opposé, lu du `gating.cannotDefend` des statuts portés : par aucune
 *  Compétence (Surpris LDB 16 l.135 ; Inconscient LDB 16 l.113), ou par `competence` (Sonné, LDB 16 l.125). */
export function cannotDefend(c: Combatant, cat: Catalogue, competence?: RefDesignee): boolean {
  if (tenuSansDefense(c, cat)) return true;
  const interdit = conditionGating(c, cat).cannotDefend;
  return typeof interdit === 'boolean' ? interdit : !!competence && interdit.some((r) => refCouvre(r, competence));
}

/** Le porteur perd le couvert de Structure, au tir comme au corps à corps : lu du `gating.sansCouvertDeStructure` des statuts portés. AA 76 l.15 */
export function sansCouvertDeStructure(c: Combatant, cat: Catalogue): boolean {
  return conditionGating(c, cat).sansCouvertDeStructure;
}

/** Le combattant peut-il effectuer son Action ce tour ? Faux si un statut porté déclare `gating.action:
 *  'none'` (Sonné « incapable d'effectuer votre Action », LDB 16 l.125 ; Surpris/Inconscient). Données. */
export function canTakeAction(c: Combatant, cat: Catalogue): boolean {
  return !conditionGating(c, cat).noAction;
}

/** Le combattant peut-il ENTRER en Frénésie : un Test de Force Mentale, donc son Action (`canTakeAction`), capable
 *  et pas déjà en Frénésie. Prédicat du geste `entrerEnFrenesie`, joué par le joueur et par l'IA. LDB 21 l.31 ;
 *  LDB 13 l.106 ; LDB 16 l.125 */
export function peutEntrerEnFrenesie(c: Combatant, cat: Catalogue): boolean {
  return canTakeAction(c, cat) && isFrenzyCapable(c, cat) && !isFrenzied(c);
}
