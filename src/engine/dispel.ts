/**
 * LES SORTS ACTIFS (LDB 46 l.122) et leur DISSIPATION (LDB 46 l.161-165) — partie PURE.
 *
 * Réfs : LDB 46 l.163 (le Test et sa condition d'aboutissement), LDB 46 l.165 (pluralité de
 * dissipateurs).
 *
 * Le CUMUL du DR → NI est porté par `extendedTestStep` (engine/paliersDeTest, mutualisé), le bonus de coopération
 * par `assistedTest`. Ici : ÉNUMÉRER les sorts actifs (`sortsActifs`) et les RETIRER proprement à la dissipation (réversion des octrois via
 * `removeActiveEffects`) en rendant ce qui part, dont le noyau joue la fin (`flowAtExpiry`). Un Sort levé emporte ses
 * effets actifs (buffs/débuffs, traits octroyés, armes invoquées, ops `perRound`, contrecoups d'incantation, États PORTÉS
 * `passive`/`carried` — #1695, LDB 48 l.493) et les pions d'État qu'il a posés (`pionsLies.source`).
 */
import type { ActiveEffect, Combatant, ConditionInstance } from './types';
import type { Applique } from './faits';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { finDEffet, removeActiveEffects } from './conditions';
import { isConditionLocked, isOutOfAction, retirerLesPions } from './poseDesEtats';
import { aUneDuree, aUneDureeDHorloge, type PionLie } from './dureeDesEtats';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isPrayerFamily } from './combatFeatures/types';
import { spellEffectOps, spellOpsVisees } from './flowCore';
import { opIsBeneficial, opIsDamage, opIsHostileControl, spellIsOffensive } from './polariteDesOps';
import type { SpellData } from '../data';
import { garanti } from '../lib/garanti';
import { refLabel } from '../data/schemas/catalogue/libelles';

/** Ce qu'un lancement laisse en jeu et qui le nomme : un effet porté, un pion d'État, une zone. */
type TraceDeLancer = Pick<ActiveEffect, 'spell' | 'source'>;

/** Un Sort ou une Prière en vigueur : son identité, le NI qu'un de ses effets porte, et ses supports. */
export interface SortActif {
  spellId: string;
  casterId: string;
  label: string;
  ni?: number;
  /** ids des combattants qui le portent : l'affecté, la créature invoquée, le lanceur d'une zone. */
  carriers: string[];
}

/** Un Sort actif et dissipable : son NI est le DR à atteindre. LDB 46 l.163 */
export type DispellableSpell = SortActif & { ni: number };

/** Le lancer (sort, lanceur) dont `trace` est l'œuvre. */
export function lancerDe({ spell, source }: TraceDeLancer): Pick<SortActif, 'spellId' | 'casterId'> | undefined {
  if (spell) return spell;
  return source?.lancer && (source.kind === 'sort' || source.kind === 'priere') ? { spellId: source.id, casterId: source.lancer.parId } : undefined;
}

/** Le pion `p` de l'État `etat` posé par le sort `spellId` date-t-il de lui : il porte une échéance, ou dure tant qu'un Sort
 *  « Spéciale », hors d'un État qui est un fait accompli ? LDB 46 l.122, l.163 ; LDB 47 l.275 */
function pionTient(p: PionLie, etat: string, spellId: string, cat: Catalogue): boolean {
  if (aUneDureeDHorloge(p) || p.roundsLeft !== undefined) return true;
  const sort = entreeDe('spells', spellId, cat);
  return sort?.duration?.kind === 'special' && !sort.missile && !entreeDe('etats', etat, cat)?.faitAccompli;
}

/** Les Sorts et Prières actifs, un par (sort, lanceur) : SEULE lecture de « ce Sort de ce lanceur est actif », par les effets
 *  portés de `combatants`, les pions d'État qui datent de lui (`pionTient`), leurs invocations en jeu et `zones`.
 *  LDB 46 l.122 ; LDB 40 l.16-19 */
export function sortsActifs(combatants: readonly Combatant[], zones: readonly (TraceDeLancer & { label: string })[], cat: Catalogue = catalogueDuProcessus()): SortActif[] {
  const actifs = new Map<string, SortActif>();
  const compter = (lancer: Pick<SortActif, 'spellId' | 'casterId'> | undefined, label: string, support: string, ni?: number): void => {
    if (!lancer) return;
    const { spellId, casterId } = lancer;
    const cle = `${spellId}@${casterId}`;
    const actif = actifs.get(cle) ?? { spellId, casterId, label, carriers: [] };
    actifs.set(cle, actif);
    if (ni !== undefined) actif.ni ??= ni;
    if (!actif.carriers.includes(support)) actif.carriers.push(support);
  };
  for (const c of combatants) {
    for (const e of c.activeEffects ?? []) compter(lancerDe(e), e.spell?.label ?? e.label, c.id, e.spell?.ni);
    for (const { id, pionsLies } of c.conditions ?? []) for (const p of pionsLies ?? []) {
      const lancer = lancerDe(p);
      if (lancer && pionTient(p, id, lancer.spellId, cat)) compter(lancer, refLabel('spells', { id: lancer.spellId }, undefined, cat), c.id);
    }
    const { summon } = c;
    if (summon?.spellId && !isOutOfAction(c, cat)) compter({ spellId: summon.spellId, casterId: summon.byId }, summon.label ?? summon.spellId, c.id);
  }
  for (const z of zones) {
    const lancer = lancerDe(z);
    if (lancer) compter(lancer, z.label, lancer.casterId);
  }
  return [...actifs.values()];
}

/** Les Sorts actifs qui se dissipent (`indissipable`) : ceux dont un effet porte le NI, ou à qui `niDe` en donne un. LDB 46 l.163 ; Lustria 35 l.135 */
export function dispellableSpellsOn(
  combatants: readonly Combatant[], zones: Parameters<typeof sortsActifs>[1],
  niDe: (sort: SortActif) => number | undefined, cat: Catalogue = catalogueDuProcessus(),
): DispellableSpell[] {
  return sortsActifs(combatants, zones, cat).flatMap((sort) => {
    const ni = entreeDe('spells', sort.spellId, cat)?.indissipable ? undefined : sort.ni ?? niDe(sort);
    return ni === undefined ? [] : [{ ...sort, ni }];
  });
}

/** Le Sort ou la Prière `spellId`, qui dure, est-il encore actif (`sortsActifs`) sur `porteurs` ou dans `zones` : celui du
 *  lanceur `casterId`, ou de quiconque ? LDB 46 l.122 ; LDB 40 l.16-19 ; VDM 10 l.118 */
export function isSpellActive(spellId: string, casterId: string | undefined, porteurs: readonly Combatant[], zones: Parameters<typeof sortsActifs>[1], cat: Catalogue): boolean {
  const duree = entreeDe('spells', spellId, cat)?.duration;
  if (!duree || duree.kind === 'instant') return false;
  return sortsActifs(porteurs, zones, cat).some((a) => a.spellId === spellId && (casterId === undefined || a.casterId === casterId));
}

/** `trace` est-elle l'œuvre du sort `spellId` de `casterId`, ou, sans lanceur désigné, de ce Sort ou de cette Prière de
 *  quiconque ? */
export function isFromSpell(trace: TraceDeLancer & Pick<ActiveEffect, 'sourceSpellId'>, spellId: string, casterId?: string): boolean {
  const lancer = lancerDe(trace);
  if (casterId !== undefined) return lancer?.spellId === spellId && lancer.casterId === casterId;
  return (lancer?.spellId ?? trace.sourceSpellId ?? (trace.source?.kind === 'priere' ? trace.source.id : undefined)) === spellId;
}

/** Le pion `p` de l'État `inst` part-il avec le sort `spellId` de `casterId` quand il se lève de `c` ? L'État qu'un Sort
 *  Instantané a posé sans échéance, ou qui est un fait accompli sans durée, ne tient plus à lui. LDB 46 l.96, l.163 ; LDB 47 l.275 */
export function pionLeveAvecLeSort(p: PionLie, inst: ConditionInstance, c: Combatant, spellId: string, casterId: string | undefined, cat: Catalogue): boolean {
  if (!isFromSpell(p, spellId, casterId) || isConditionLocked(inst, c, cat)) return false;
  return aUneDureeDHorloge(p) || p.roundsLeft !== undefined
    || (entreeDe('spells', spellId, cat)?.duration?.kind !== 'instant' && (aUneDuree(inst) || !entreeDe('etats', inst.id, cat)?.faitAccompli));
}

/** Les effets qu'un retrait a ôtés à `porteur`, que l'appelant passe au collecteur des fins (`jouerLesFinsDEffet`). */
export interface EffetsRetires {
  porteur: Combatant;
  echus: ActiveEffect[];
}

/** Lève de TOUS les combattants un Sort, celui du lanceur `casterId` ou de quiconque : ses effets actifs (réversion propre
 *  des octrois via `removeActiveEffects`, comme l'expiration naturelle) et ses pions d'État, hors ceux qu'un verrou tient, le sien compris ;
 *  une créature qu'il a invoquée échoit sur l'heure (`purgeExpiredSummons`), et celle qu'il appelle encore ne viendra pas (`appelsEnAttente`).
 *  Couture UNIQUE de la Dissipation et de l'op `leverLEffetDurable{sort}`. Rend, par combattant nettoyé, les effets retirés,
 *  dont l'appelant joue la fin (`flowAtExpiry`) (LDB 46 l.163 ; VDM 51 l.280). `recueil` reçoit, par porteur, la fin de
 *  chaque effet puis ses États qui partent avec le Sort (#1695), que l'appelant verse à son journal. */
export function dissipateSpell(combatants: Combatant[], spellId: string, casterId: string | undefined, recueil: Applique, cat: Catalogue = catalogueDuProcessus()): EffetsRetires[] {
  return combatants.flatMap((porteur) => {
    if (porteur.summon?.spellId === spellId && (casterId === undefined || porteur.summon.byId === casterId)) porteur.summon.expiresAtRound = 0;
    if (porteur.appelsEnAttente && (casterId === undefined || porteur.id === casterId)) porteur.appelsEnAttente = porteur.appelsEnAttente.filter(({ opts }) => opts.spellId !== spellId);
    const tenus = new Set(porteur.conditions.filter((inst) => isConditionLocked(inst, porteur, cat)).map(({ id }) => id)); // LDB 48 l.351
    return retirer(porteur, (e) => isFromSpell(e, spellId, casterId), recueil, cat, (local) => retirerLesPions(porteur, (p, inst) => !tenus.has(inst.id) && pionLeveAvecLeSort(p, inst, porteur, spellId, casterId, cat), local, cat));
  });
}

/** Retire de `porteur` les effets des Bénédictions et Miracles qu'il porte, comme `dissipateSpell` ceux d'un Sort. HEPG 42 l.95 */
export const dissiperLesPrieres = (porteur: Combatant, recueil: Applique, cat: Catalogue): EffetsRetires[] =>
  retirer(porteur, (e) => !!e.sourceSpellId && isPrayerFamily(entreeDe('spells', e.sourceSpellId, cat)?.famille), recueil, cat);

/** Le Sort `sort`, lancé sur autrui sans rien lui donner, lui nuit-il plus tard (`effetsDeclenches`) ? RM 48 l.49-51 */
function nuitApresCoup(sort: SpellData, cat: Catalogue): boolean {
  const subies = spellOpsVisees(sort.effects, 'target');
  return sort.target?.kind !== 'self' && !subies.some((op) => opIsBeneficial(op, cat)) && subies.some((op) =>
    op.op === 'effetsDeclenches' && op.effects.some((e) => e.on === 'soi' && spellEffectOps(e.flow).some((x) => opIsDamage(x) || opIsHostileControl(x, cat))));
}

/** Le Sort `spellId` nuit-il à qui le subit, sur sa personne et non sur un objet ? RM 48 l.49-51 */
export function estUnMalefice(spellId: string, cat: Catalogue): boolean {
  const sort = garanti(entreeDe('spells', spellId, cat), spellId, 'Sort subi');
  return !(sort.target?.kind === 'special' && sort.target.surUnObjet) && (spellIsOffensive(sort, cat) || nuitApresCoup(sort, cat));
}

/** Les Sorts de `cible` que vise l'op `dissiper`. RM 48 l.49-51 ; HEPG 42 l.93, l.151 ; VDM 10 l.196 */
export function sortsQueDissipe({ spells: sorts, domains: domaines, chaos }: Extract<GameOp, { op: 'dissiper' }>, cible: Combatant, cat: Catalogue): DispellableSpell[] {
  const duDomaine = (s: DispellableSpell): boolean => (!domaines && !chaos) || (!!chaos && entreeDe('spells', s.spellId, cat)?.famille === 'chaos')
    || !!cible.activeEffects?.some((e) => isFromSpell(e, s.spellId, s.casterId) && domaines?.some((d) => d === e.spell?.domaine));
  return sorts ? dispellableSpellsOn([cible], [], () => undefined, cat).filter((s) => duDomaine(s) && (sorts === 'tous' || estUnMalefice(s.spellId, cat))) : [];
}

function retirer(porteur: Combatant, vise: (e: ActiveEffect) => boolean, recueil: Applique, cat: Catalogue, ensuite?: (local: Applique) => void): EffetsRetires[] {
  const local: Applique = [];
  const echus = removeActiveEffects(porteur, vise, local, cat);
  ensuite?.(local);
  recueil.push(...echus.map((e) => finDEffet(porteur, e)), ...local);
  return echus.length ? [{ porteur, echus }] : [];
}
