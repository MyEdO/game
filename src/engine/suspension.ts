/**
 * SUSPENSION d'une SOURCE passive — mécanisme GÉNÉRAL, module FEUILLE (types + durée seuls).
 *
 * Une source (entité Codex : symptôme, État, mutation, trait, objet, talent…) portée par un
 * `ActiveEffect` à durée voit TOUT ce qu'elle émet ignoré tant que l'effet dure : ses `PassiveMod`
 * sont écartés par le collecteur unique (`passiveMods`), donc les États qu'elle porte tombent à la
 * réconciliation (`syncDerivedConditions`) et reviennent d'office à l'expiration (l'effet quitte la
 * liste ; `LDB 16 l.117`).
 *
 * Un seul mécanisme : le délai entre deux emplois d'une manœuvre (`ManeuverDef.delaiHeures`, `CRB 115 l.374`), les ops `suppressSymptom` (`LDB 72 l.28`), `suppressTalents` (`LDB 40 l.77`, `l.79`) et
 * `suspendreLObjet` (`MSRC 10 l.113`, `VDM 75 l.379`), et la dépense de Détermination contre l'ivresse (`LDB 09 l.485`), qui suspendent la
 * source ENTIÈRE — un Talent suspendu manque aussi à la porte de possession `effectiveTalents` —, et celle sur un État
 * porté (`LDB 17 l.61`, fenêtre `ResolveWindow`), qui ne suspend que l'ÉTAT nommé (`suppressedCondition`).
 *
 * Une séquelle, qui n'annonce aucune source (`PassiveMod.src`), se tait par sa fiche (`sequellesAgissantes`).
 */
import { effectRef, type Combatant, type ActiveEffect, type CharKey, type ConditionInstance, type Trauma } from './types';
import type { Duration } from './duration';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from './ops/passifs';
import type { CodexTarget } from './ruleRefs';
import type { TraitList, TraitsDesignes } from './statEntry';

/** Deux identités Codex désignent-elles la MÊME entité ? (comparaison par ids STABLES). */
export function memeSource(a: CodexTarget | undefined, b: CodexTarget | undefined): boolean {
  return !!a && !!b && a.category === b.category && a.id === b.id;
}

/**
 * La source `src` est-elle SUSPENDUE chez `c` par un effet actif ? `conditionId` = l'État que le mod interrogé porte,
 * quand c'en est un. Une suspension GRANULAIRE (`suppressedCondition`) n'écarte que l'État qu'elle nomme, tout autre mod
 * de la source reste émis ; une suspension PLEINE (`suppressedCondition` absent, op `suppressSymptom`) écarte tout ce
 * que la source émet ; une suspension sans `id` vaut pour toute sa catégorie (LDB 51 l.49). LDB 17 l.61 ; LDB 20 l.164 ; LDB 72 l.28 ; CRB 042 l.137
 */
export function sourceSuspended(c: { readonly activeEffects?: readonly EffetSuspendable[] }, src: CodexTarget | undefined, conditionId?: string): boolean {
  return !!suspensionDe(c, src, conditionId);
}

/** L'effet qui suspend `src` chez `c` (`sourceSuspended`) : son échéance dit quand elle revient. */
export function suspensionDe<E extends EffetSuspendable>(c: { readonly activeEffects?: readonly E[] }, src: CodexTarget | undefined, conditionId?: string): E | undefined {
  if (!src) return undefined;
  return c.activeEffects?.find((e) => e.suppressedSource?.category === src.category && (e.suppressedSource.id === undefined || e.suppressedSource.id === src.id)
    && (e.suppressedCondition == null || e.suppressedCondition === conditionId));
}

/** Les passifs que `c` tient sous Condition : ceux de chaque `tantQue` que la projection lui dit tenu (`passifsProjetes`,
 *  `src/noyau/transitionDuJeu.ts`), chacun à la source du `tantQue`. */
export const passifsSousCondition = (c: { readonly passifsProjetes?: readonly PassiveMod[] }): PassiveMod[] =>
  (c.passifsProjetes ?? []).flatMap((m) => (m.op.op === 'tantQue' ? m.op.passive.map((op) => ({ ...m, op })) : []));

/** Tous les passifs que la projection sert à `c`, ceux d'un `tantQue` tenu compris : pour qui ne lit pas `passiveMods`, qui porte
 *  déjà ces derniers. */
export const passifsRecus = (c: { readonly passifsProjetes?: readonly PassiveMod[] }): PassiveMod[] =>
  [...(c.passifsProjetes ?? []).filter((m) => m.op.op !== 'tantQue'), ...passifsSousCondition(c)];

/** De combien les auras reçues par `c` multiplient le temps `de` (op `facteurDeTemps`). VDM 37 l.27 */
export const facteurDeTemps = (c: { readonly passifsProjetes?: readonly PassiveMod[] }, de: Extract<GameOp, { op: 'facteurDeTemps' }>['de']): number =>
  passifsRecus(c).reduce((f, { op }) => (op.op === 'facteurDeTemps' && op.de === de ? f * op.facteur : f), 1);

/** Ce qu'un effet actif dit de sa source et de celle qu'il suspend. */
export type EffetSuspendable = Partial<Pick<ActiveEffect, 'suppressedSource' | 'suppressedCondition' | 'source' | 'spell' | 'sourceSpellId' | 'surPlace' | 'effectId' | 'passive'>>;

/** L'effet `e` agit-il où se tient `c` : partout, ou sur la seule case où il fut posé (`surPlace`). DPG 26 l.31 */
const effetEnPlace = (c: { readonly pos?: ActiveEffect['surPlace'] }, e: Pick<ActiveEffect, 'surPlace'>): boolean =>
  !e.surPlace || (!!c.pos && c.pos.x === e.surPlace.x && c.pos.y === e.surPlace.y && (c.pos.z ?? 0) === (e.surPlace.z ?? 0));

/** Les Caractéristiques des pensées. LDB 48 l.327 (maison) */
const DES_PENSEES: readonly CharKey[] = ['intelligence', 'force-mentale', 'sociabilite'];

/** Un effet de `c` tait-il le modificateur `valeur` au Test de la Caractéristique `key` : un malus, sur ses pensées (op
 *  `ignoreStatePenalties.pensees`) ? LDB 48 l.327 */
export const malusTu = (c: Pick<Combatant, 'activeEffects' | 'pos'>, key: CharKey | undefined, valeur: number): boolean =>
  valeur < 0 && key !== undefined && DES_PENSEES.includes(key)
  && effetsAgissants(c).some((e) => e.passive?.some((o) => o.op === 'ignoreStatePenalties' && o.pensees));

/** Ce que les effets `effets` font disparaître de leur porteur (op `suspendreLObjet`, `quoi`). VDM 75 l.379 */
function disparus(effets: readonly EffetSuspendable[], quoi: 'effetsDurables' | 'sequels'): readonly string[] {
  let genres: readonly string[] = [];
  for (const { passive } of effets) for (const o of passive ?? []) if (o.op === 'suspendreLObjet' && o[quoi]) genres = [...genres, ...o[quoi]];
  return genres;
}

/** Les effets actifs de `c` qui agissent : tous, hors ceux qui ne sont plus en place (`effetEnPlace`), ceux dont la
 *  source est suspendue (`sourceSuspended`) et ceux d'un genre disparu (op `suspendreLObjet`, `effetsDurables`) ; l'effet qui porte la suspension agit. Porte UNIQUE de ce qu'un effet donne au porteur, chiffre, État ou capacité ; seuls les lecteurs de
 *  sa vie (échéance, retrait, identité, pastille) lisent `activeEffects`. MSRC 10 l.113 ; LDB 40 l.77 ; VDM 75 l.379 */
export function effetsAgissants<E extends EffetSuspendable>(c: { readonly activeEffects?: readonly E[]; readonly pos?: ActiveEffect['surPlace'] }): readonly E[] {
  const poses = c.activeEffects ?? [];
  const effets = poses.some((e) => e.surPlace) ? poses.filter((e) => effetEnPlace(c, e)) : poses;
  const actifs = effets.some((e) => e.suppressedSource) ? effets.filter((e) => e.suppressedSource || !sourceSuspended(c, effectRef(e))) : effets;
  const genres = disparus(actifs, 'effetsDurables');
  return genres.length ? actifs.filter((e) => e.effectId === undefined || !genres.includes(e.effectId)) : actifs;
}

/** Les séquelles de `c` qui agissent : toutes, hors celles qu'un de ses effets fait disparaître (op `suspendreLObjet`, `sequels`) ;
 *  seuls les lecteurs de leur vie (pose, guérison, soin) lisent `traumas`. VDM 75 l.379 */
export function sequellesAgissantes(c: Pick<Combatant, 'activeEffects' | 'pos' | 'traumas'>): readonly Trauma[] {
  const portees = c.traumas ?? [];
  if (portees.length && sourceSuspended(c, { category: 'traumas', id: '' })) return []; // ADE3 86 l.15
  const tues = portees.length ? disparus(effetsAgissants(c), 'sequels') : [];
  return tues.length ? portees.filter((s) => s.traumaId === undefined || !tues.includes(s.traumaId)) : portees;
}

/** Les `poses` groupées par lancer (`ActiveEffect.lancement`), une pose hors d'un lancer seule dans le sien : celles d'un
 *  même lancer se somment, les lancers entre eux se comparent. LDB 47 l.17 ; LDB 46 l.122 */
export function parLancement<T extends { lancement?: string }>(poses: readonly T[]): T[][] {
  const groupes = new Map<string | T, T[]>();
  for (const p of poses) groupes.set(p.lancement ?? p, [...(groupes.get(p.lancement ?? p) ?? []), p]);
  return [...groupes.values()];
}

/** L'effet d'id `effectId` qui agit chez `c` (`effetsAgissants`), celui qui désigne le Sort `surLeSort` quand il est dit. */
export const effetAgissant = <E extends EffetSuspendable & Pick<ActiveEffect, 'effectId' | 'surLeSort'>>(c: { readonly activeEffects?: readonly E[]; readonly pos?: ActiveEffect['surPlace'] }, effectId: string, surLeSort?: string): E | undefined =>
  effetsAgissants(c).find((e) => e.effectId === effectId && (!surLeSort || e.surLeSort === surLeSort));

/** Un effet d'id `effectId` agit-il chez `c` (`effetAgissant`) ? */
export const effetAgit = (c: Parameters<typeof effetAgissant>[0], effectId: string, surLeSort?: string): boolean => effetAgissant(c, effectId, surLeSort) !== undefined;

/** POSEUR UNIQUE de la suspension — miroir de `sourceSuspended`. `effectId` (facultatif) REMPLACE
 *  l'effet de même id : un porteur qui ne doit jamais empiler deux fenêtres concurrentes le nomme.
 *  `conditionId` (facultatif) RESTREINT la suspension à cet État (LDB 17 l.61, un pion à la fois). */
export function suspendSource(c: Combatant, src: NonNullable<ActiveEffect['suppressedSource']>, duration: Duration, label: string, effectId?: string, conditionId?: string): ActiveEffect {
  const garde = (c.activeEffects ?? []).filter((e) => !effectId || e.effectId !== effectId);
  const effet: ActiveEffect = { label, bonus: 0, duration, suppressedSource: src, ...(effectId ? { effectId } : {}), ...(conditionId ? { suppressedCondition: conditionId } : {}) };
  c.activeEffects = [...garde, effet];
  return effet;
}

/** L'effet `e` suspend-il le temps de son porteur (op `tempsSuspendu`) ? */
export const suspendLeTemps = (e: Pick<ActiveEffect, 'passive'>): boolean => !!e.passive?.some((o) => o.op === 'tempsSuspendu');

/** Le temps de `c` est-il suspendu : garde UNIQUE de tous les sites d'échéance (Rounds, déclencheurs, horloge, entretien) et des
 *  coups qui le visent. LDB 42 l.94 ; ADE3 47 l.57 */
export const tempsSuspendu = (c: Pick<Combatant, 'activeEffects'>): boolean => effetsAgissants(c).some(suspendLeTemps);

/** Ce qui, chez `c`, s'écoule encore : tout, ou, son temps suspendu, ce que tient la source de la suspension (`source`, `spell`)
 *  et elle seule. ADE3 47 l.57 */
export function quiSEcoule(c: Pick<Combatant, 'activeEffects'>): { effet: (e: ActiveEffect) => boolean; etat: (x: ConditionInstance) => boolean } {
  const tenants = effetsAgissants(c).filter(suspendLeTemps);
  if (!tenants.length) return { effet: () => true, etat: () => true };
  const provenances = tenants.map(effectRef);
  const tenu = (src: CodexTarget | undefined): boolean => provenances.some((p) => memeSource(p, src));
  return {
    effet: (e) => tenants.includes(e) || tenu(effectRef(e)),
    etat: (x) => !!x.pionsLies?.some((p) => tenu(effectRef(p))),
  };
}

/** La minute jusqu'où l'horloge a déjà repoussé les échéances de `c` suspendu (`suivreLaSuspension`), absente hors suspension
 *  ou sans horloge à la pose. */
export const suiviDeLaSuspension = (c: Pick<Combatant, 'activeEffects'>): number | undefined =>
  effetsAgissants(c).flatMap((e) => (suspendLeTemps(e) && e.suspenduJusqua !== undefined ? [e.suspenduJusqua] : [])).reduce<number | undefined>((a, b) => Math.max(a ?? b, b), undefined);

/** `c` est-il privé de ses Talents et de ses Augmentations de Compétence ? AA 85 l.30 */
export const acquisSuspendus = (c: { readonly activeEffects?: readonly Partial<Pick<ActiveEffect, 'acquisSuspendus'>>[] }): boolean => !!c.activeEffects?.some((e) => e.acquisSuspendus);

/** `c` privé de ses acquis par la manœuvre `manoeuvre`, jusqu'à `avecSesAcquis`, au plus tard à la fin du Round. AA 85 l.30 */
export function sansSesAcquis<C extends Pick<Combatant, 'activeEffects'>>(c: C, manoeuvre: { id: string; label: string }): C {
  return { ...c, activeEffects: [...avecSesAcquis(c).activeEffects ?? [], { label: manoeuvre.label, bonus: 0, duration: { scale: 'rounds', left: 1 }, acquisSuspendus: true, source: { kind: 'manoeuvre', id: manoeuvre.id } }] };
}

/** `c` rendu à ses acquis. AA 85 l.30 */
export const avecSesAcquis = <C extends Pick<Combatant, 'activeEffects'>>(c: C): C => (acquisSuspendus(c) ? { ...c, activeEffects: c.activeEffects?.filter((e) => !e.acquisSuspendus) } : c);

/** Lève la suspension que `suspendSource` a posée sous l'identité `effectId`. */
export function leverLaSuspension(c: Combatant, effectId: string): void {
  c.activeEffects = c.activeEffects?.filter((e) => e.effectId !== effectId);
}

type PorteurDePassifsPoses = { readonly [K in 'activeEffects' | 'passifsProjetes' | 'pos']?: Readonly<Combatant[K]> };

/** Qui porte des Traits, et ce qui peut les suspendre ; un profil sans vie n'a que `traits`. */
export type PorteurDeTraits = PorteurDePassifsPoses & { readonly traits?: Readonly<TraitList> };
/** `PorteurDeTraits` dont les Traits ne se lisent que par leur désignation. */
export type PorteurDeTraitsDesignes = PorteurDePassifsPoses & { readonly traits?: TraitsDesignes };

/** Les Traits de `porteur` qui agissent : les siens, hors ceux que tait un passif qu'il porte ou qu'un autre lui projette (op
 *  `traitSuspendu`), ou une suspension de la source (`sourceSuspended`). Porte unique des capacités d'un Trait (`traitCapability` et
 *  ses pairs). HEPG 47 l.99 ; TNP 23 l.25 ; FOB 23 l.15 ; TOS 28 l.73 */
export function traitsAgissants<T extends { readonly id: string }>(porteur: PorteurDePassifsPoses & { readonly traits?: readonly T[] } | undefined): readonly T[] {
  const traits = porteur?.traits ?? [];
  if (!porteur || !traits.length || !(porteur.activeEffects?.length || porteur.passifsProjetes?.length)) return traits;
  const tus = passifsPosesSur(porteur).flatMap((o): string[] => (o.op === 'traitSuspendu' ? [o.trait.id] : []));
  if (!tus.length && !porteur.activeEffects?.some((e) => e.suppressedSource)) return traits;
  return traits.filter((t) => !tus.includes(t.id) && !sourceSuspended(porteur, { category: 'traits', id: t.id }));
}

/** Les ops passives que posent sur `c` les effets qu'il porte (`ActiveEffect.passive`) et d'autres porteurs
 *  (`passifsProjetes`). Salzenmund 65 l.90 ; ADE3 17 l.19 */
export const passifsPosesSur = (c: PorteurDePassifsPoses): GameOp[] =>
  [...effetsAgissants(c).flatMap((e) => e.passive ?? []), ...passifsRecus(c).map((m) => m.op)];

const suspendLesObjets = (o: GameOp, quoi: 'magiques' | 'armure' | 'enMain'): boolean => o.op === 'suspendreLObjet' && !!o[quoi] && !o.qualities;

/** `c` a-t-il ôté l'armure qu'il porte (op `suspendreLObjet`, `armure`) ? VDM 63 l.202 */
export const armureOtee = (c: PorteurDePassifsPoses): boolean =>
  passifsPosesSur(c).some((o) => suspendLesObjets(o, 'armure'));

/** L'exemplaire `uid` de `c` est-il hors de sa main, par un effet qu'il a lui-même posé (op `suspendreLObjet`, `enMain`) ? VDM 78 l.76 */
export const armeSuspendue = (c: { readonly activeEffects?: readonly ActiveEffect[] }, uid: string): boolean =>
  effetsAgissants(c).some((e) => e.source?.exemplaire === uid && !!e.passive?.some((o) => suspendLesObjets(o, 'enMain')));

/** Ce qui endort la magie de tous les objets de `c` (op `suspendreLObjet`, `magiques`), porté par lui ou reçu d'une zone. ADE3 47 l.67 */
export const sommeilDesObjetsMagiques = (c: Pick<Combatant, 'activeEffects' | 'passifsProjetes'>): CodexTarget | undefined =>
  effetsAgissants(c).filter((e) => e.passive?.some((o) => suspendLesObjets(o, 'magiques'))).map(effectRef)
    .concat(passifsRecus(c).filter(({ op }) => suspendLesObjets(op, 'magiques')).map((m) => m.src)).find((src) => src !== undefined);
