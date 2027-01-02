/**
 * État ENGAGÉ + bonus de Charge — Livre de base, « Combat » (13) et « Déplacement » (15).
 *
 * Engagé (LDB 13 l.169-171) : « Quand vous attaquez un adversaire, ou que vous êtes
 * attaqué, en combat au Corps à corps, vous êtes Engagé. … Si vous n'attaquez pas l'autre
 * pendant un Round complet, vous n'êtes plus Engagé. » → relationnel, symétrique, purgé en
 * fin de Round si aucune attaque échangée. Tout vient de la Source (aucune invention).
 */
import type { ActiveEffect, Combatant, Weapon } from './types';
import { CONTACT_DE_L_ALLONGE, REACH_IDS, reachRankOf } from './items/arme';
import { casesDansLaPortee, chebyshev, porteeEnCases } from './grid';
import type { Echelle } from '../geometry/grid';
import { isOutOfAction } from './poseDesEtats';
import { groupesDe, groupMatch } from './groups';
import { epargneDe, peutPrendrePourCible } from './conditions';
import { sizeGap, tailleCourante } from './size';
import { direLElan, perdreLElanDePoste } from './elan';
import type { Applique } from './faits';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effetsAgissants } from './suspension';
import { estLEffet } from './cibleDesignee';
import { hasTrait } from './traits/dispatch';
import { opsDuPorteur, passiveMods } from './trauma';

/** Portée d'ENGAGEMENT / d'attaque d'une arme de MÊLÉE, en CASES à l'échelle de la scène (`echelle`), plancher
 *  d'une case (`casesDansLaPortee`). LDB 62 l.161-162 ; CRB 086 l.42-43 ; LDB 15 l.12 */
export function reachTiles(weapon: Weapon | null | undefined, echelle: Echelle): number {
  const rang = (weapon?.type === 'melee' ? rangAuBenefice(weapon) : null) ?? REACH_IDS.indexOf('personnelle');
  return casesDansLaPortee(CONTACT_DE_L_ALLONGE[REACH_IDS[rang]!], echelle);
}

/** Rang d'Allonge du combat de MÊLÉE d'un combattant, lu sur l'arme de mêlée qu'il emploie, « Personnelle » sans arme
 *  de mêlée ; `null` pour une arme à distance, une Allonge absente ou « Variable ». LDB 62 l.28, l.31, l.156 */
export function meleeReachRank(weapon: Weapon | null | undefined): number | null {
  if (!weapon) return REACH_IDS.indexOf('personnelle');
  return weapon.type === 'melee' ? reachRankOf(weapon.reach) : null;
}

/** Le rang d'Allonge de `weapon` là où il sert son porteur (`Weapon.allongeEnPlus`) : sa portée et la comparaison des armes. EDOC 084 l.34 */
function rangAuBenefice(weapon: Weapon | null | undefined): number | null {
  const rang = meleeReachRank(weapon);
  return rang === null ? null : Math.min(rang + (weapon?.allongeEnPlus ?? 0), REACH_IDS.length - 1);
}

/** `longue` a-t-elle une Allonge supérieure à `courte`, ou égale quand elle seule prime à égalité (`allongeAEgalite`) ? Faux dès qu'un
 *  rang est `null` (`meleeReachRank`). LDB 62 l.170, l.174 ; CRB 086 l.47 ; EDOC 084 l.56 */
export function armePlusLongue(longue: Weapon | null | undefined, courte: Weapon | null | undefined): boolean {
  const a = rangAuBenefice(longue);
  const b = rangAuBenefice(courte);
  return a !== null && b !== null && (a > b || (a === b && !!longue?.allongeAEgalite && !courte?.allongeAEgalite));
}

/** L'arme est-elle plus longue que Courte ? Lu par l'éligibilité de l'action (`refusAuContact`) et la transformation
 *  du profil d'arme (`effectiveWeapon`) ; faux pour un rang `null`. LDB 62 l.174 */
export function longerThanShort(weapon: Weapon | null | undefined): boolean {
  const r = meleeReachRank(weapon ?? undefined);
  return r != null && r > REACH_IDS.indexOf('courte');
}

/** Portée de mêlée d'un combattant = Allonge de son arme de mêlée employée (la 1ʳᵉ, comme `attackWeapon`).
 *  Source UNIQUE de l'éligibilité d'attaque de mêlée (héros, résolution, IA) → symétrie garantie. Pure. */
export function meleeReachTiles(weapons: Weapon[], echelle: Echelle): number {
  return reachTiles(weapons.find((w) => w.type === 'melee'), echelle);
}

/** Les combattants de `roster` avec qui `c` est Engagé et qui sont encore en action : un lien vers un combattant
 *  hors de combat ne se lit pas, quel que soit le chemin qui l'a mis hors de combat (LDB 13 l.169-171). La liste
 *  nue ne se lit ailleurs que pour lever des liens, ou là où les deux parties sont en action (`agressifEnvers`). */
export function engagesDe(c: Combatant, roster: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const ids = c.engagedWith ?? [];
  return ids.length ? roster.filter((o) => ids.includes(o.id) && !isOutOfAction(o, cat)) : [];
}

/** `c` est-il Engagé avec au moins un combattant de `roster` ? */
export function isEngaged(c: Combatant, roster: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  return engagesDe(c, roster, cat).length > 0;
}

/** `a` est-il Engagé avec `b`, encore en action ? LDB 13 l.169-171 */
export function isEngagedWith(a: Combatant, b: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!a.engagedWith?.includes(b.id) && !isOutOfAction(b, cat);
}

/** `a` quitte-t-il ses Engagés `engages` sans se Désengager : Nuée, ou plus grand que chacun. LDB 85 l.253,
 *  l.373-374 */
export function departSansDesengagement(a: Combatant, engages: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!a.swarm || engages.every((f) => sizeGap(tailleCourante(a), tailleCourante(f), cat) >= 1);
}

/** `a` peut-il frapper `cible` au Corps à corps, Allonge à part. LDB 13 l.90, l.114 ; LDB 15 l.47 ; CRB 036 l.5 */
export function cibleDeMeleeOuverte(a: Combatant, cible: Combatant, roster: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!entreeDe('regles', 'attaquer', cat)?.cibleEngageeExigee) return true;
  const engages = engagesDe(a, roster, cat);
  return !engages.length || engages.some((f) => f.id === cible.id) || departSansDesengagement(a, engages, cat);
}

/** `cible` est-elle de celles qu'une `restriction` de `a` n'excepte pas de ses attaques interdites (`sauf`) ? ADE3 56 l.75 */
const horsDeSonPlan = (a: Combatant, cible: Combatant, cat: Catalogue): boolean => opsDuPorteur(a, 'restriction', cat).some(({ sauf }) => sauf !== undefined
  && !sauf.groupes.some((g) => groupMatch(g, groupesDe(cible, cat), cat)) && !sauf.traits.some((id) => hasTrait(cible, id, cat))
  && !(sauf.invisible && opsDuPorteur(cible, 'inapercu', cat).some((o) => o.forme === 'invisible' && !o.objet)));

/** Le passif de `cible` qui la fait oublier devant une autre (`inattaquable.siAutreCible`). ADE3 87 l.11 */
const seFaitOublier = (cible: Combatant, a: Combatant, cat: Catalogue): boolean => passiveMods(cible, cat).some(({ op }) => op.op === 'inattaquable' && op.siAutreCible && epargneDe(op, cible, a, cat));

/** `cible` se fait-elle oublier de `a` devant un autre adversaire de `roster` qu'il peut prendre pour cible, aussi près que `cible` ? ADE3 87 l.11 */
const attirePlusLoin = (a: Combatant, cible: Combatant, roster: readonly Combatant[], cat: Catalogue): boolean => seFaitOublier(cible, a, cat)
  && roster.some((c) => c.id !== a.id && c.id !== cible.id && peutPrendrePourCible(a, c, cat) && !seFaitOublier(c, a, cat) && !!a.pos && !!c.pos && !!cible.pos && chebyshev(a.pos, c.pos) <= chebyshev(a.pos, cible.pos));

/** `a` est-il détourné de `cible` : aucune attaque de sa part ne la vise, tant que l'effet dure et que tient, dans `roster`,
 *  l'adversaire sur qui il s'est reporté (`ActiveEffect.detournement`). Prédicat UNIQUE de l'interdit, joueur comme IA.
 *  Un invoqué à `ciblesDistinctes` l'est de celle qu'un autre de son Sort a attaquée ce Round. `manoeuvre` : celle qu'il jouerait, un
 *  détournement qui n'en nomme qu'une laissant les autres. Hors de l'atteinte d'un corps immatériel (`horsDeSonPlan`), il l'est aussi.
 *  LDB 09 l.219 ; RM 48 l.257-259 ; VDM 63 l.151 ; ZI 47 l.217 */
export function detourneDe(a: Combatant, cible: Combatant, roster: readonly Combatant[], cat: Catalogue = catalogueDuProcessus(), manoeuvre?: string): boolean {
  const s = a.summon;
  if (s?.ciblesDistinctes && roster.some((c) => c.id !== a.id && c.summon?.byId === s.byId && c.summon.spellId === s.spellId && c.attackedThisRound?.includes(cible.id))) return true;
  if (horsDeSonPlan(a, cible, cat) || attirePlusLoin(a, cible, roster, cat)) return true;
  return effetsAgissants(a).some(({ detournement: d }) => d?.de === cible.id && !d.averti && !d.permises && (d.manoeuvre === undefined || d.manoeuvre === manoeuvre)
    && (d.vers === undefined || roster.some((c) => c.id === d.vers && !isOutOfAction(c, cat))));
}

/** Ce qui détourne `a` de `cible` et l'en avertit une fois (`detourneDeLAuteur.avertit`). RM 48 l.373 */
const avertissements = (a: Combatant, cibleId: string): ActiveEffect[] =>
  effetsAgissants(a).filter(({ detournement: d, passive }) => d?.de === cibleId && !d.averti && passive?.some((o) => o.op === 'detourneDeLAuteur' && o.avertit));

/** Le refus d'attaquer `cible` est-il un avertissement, que `a` pourra passer outre ? */
export const seraAverti = (a: Combatant, cible: Pick<Combatant, 'id'>): boolean => avertissements(a, cible.id).length > 0;

/** `a`, refusé devant `cible`, est averti : rien ne l'en détourne plus. MUTE `a`. RM 48 l.373 */
export function avertirLeDetourne(a: Combatant, cible: Pick<Combatant, 'id'>): void {
  for (const { detournement } of avertissements(a, cible.id)) if (detournement) detournement.averti = true;
}

/** `c` a-t-il oublié la personne `id` : un effet « souvenir effacé » le détourne d'elle. LDB 48 l.53 ; LDB 48 l.826 */
export const oublie = (c: Pick<Combatant, 'activeEffects' | 'pos'>, id: string): boolean =>
  effetsAgissants(c).some((e) => estLEffet(e, 'souvenir-efface') && e.detournement?.de === id);

/** Pose Engagé symétriquement ET marque le coup échangé ce Round (les deux côtés).
 *  Idempotent (LDB 13 l.169-171) ; rend l'élan de poste que le lien fait perdre (`setEngaged`). À appeler sur TOUTE attaque de mêlée résolue
 *  (touche ou non : « ou que vous êtes attaqué » LDB 13 l.171). */
export function engage(a: Combatant, b: Combatant): Applique {
  const dits = setEngaged(a, b);
  for (const [x, y] of [[a, b], [b, a]] as const) {
    x.meleeThisRound ??= [];
    if (!x.meleeThisRound.includes(y.id)) x.meleeThisRound.push(y.id);
  }
  return dits;
}

/** Pose le lien Engagé symétriquement, sans marquer de coup échangé, et rend l'élan de poste que chacun y perd (`perdreLElanDePoste`). Idempotent.
 *  LDB 13 l.169-171 ; DPG 34 l.407 */
export function setEngaged(a: Combatant, b: Combatant): Applique {
  return ([[a, b], [b, a]] as const).flatMap(([x, y]) => {
    x.engagedWith ??= [];
    if (!x.engagedWith.includes(y.id)) x.engagedWith.push(y.id);
    return direLElan(x, perdreLElanDePoste(x));
  });
}

/** Trace ORIENTÉE « `a` a attaqué `b` ce Round » — SOURCE UNIQUE, appelée par TOUS les sites de résolution
 *  d'attaque (mêlée/tir `applyAttackResult`, manœuvres de créature `resolveManeuver`, Sort qui s'en prend à
 *  sa cible `applyCast`), touche ou non. Idempotente. À la différence d'`engage` (symétrique, LDB 13 l.169-171),
 *  elle n'écrit QUE le côté attaquant : hors mêlée aucun texte ne pose de réciprocité. Purgée avec
 *  `meleeThisRound` par `decayEngagement`. Une créature détournée jusqu'à la chute de sa nouvelle cible l'y fixe (`detournement.vers`). Lue par `agressifEnvers` (LDB 85 l.383). */
export function markAttacked(a: Combatant, b: Combatant): void {
  a.attackedThisRound ??= [];
  const premiere = a.id !== b.id && !a.attackedThisRound.includes(b.id);
  if (premiere) a.attackedThisRound.push(b.id);
  if (a.id !== b.id && b.observation) b.observation = 'interrompue'; // LDB 09 l.306
  for (const { detournement } of a.activeEffects ?? [])
    if (premiere && detournement?.de === b.id && detournement.permises) detournement.permises -= 1; // ADE3 34 l.37
  for (const { detournement, passive } of a.activeEffects ?? [])
    if (detournement && passive?.some((o) => o.op === 'detourneDeLAuteur' && o.jusquALaChute)) detournement.vers ??= b.id; // RM 48 l.257
}

/** Retire le lien Engagé A↔B des deux côtés (désengagement réussi, ou cible hors d'action). Le lien
 *  « au contact » A↔B (LDB 62 l.174) est un SOUS-ENSEMBLE de l'Engagement → purgé de pair. */
export function disengageFrom(a: Combatant, b: Combatant): void {
  if (a.engagedWith) a.engagedWith = a.engagedWith.filter((id) => id !== b.id);
  if (b.engagedWith) b.engagedWith = b.engagedWith.filter((id) => id !== a.id);
  clearContact(a, b);
}

/** Retire `id` (combattant qui vient d'être neutralisé) de TOUS les liens d'Engagement, des deux côtés.
 *  À appeler DÈS qu'une cible tombe hors d'action : on ne reste pas Engagé avec une cible morte (LDB 13).
 *  Sans cela, l'Engagement avec le cadavre persisterait jusqu'au franchissement de Round (decayEngagement).
 *  Purge AUSSI le lien « au contact » (sous-ensemble de l'Engagement, LDB 62 l.174). `all` restreint aux combattants
 *  d'un camp : ses liens avec les autres demeurent (combattant que l'allégeance y range). */
export function clearEngagementOf(all: Combatant[], id: string): void {
  for (const c of all) {
    if (c.engagedWith?.length) c.engagedWith = c.engagedWith.filter((x) => x !== id);
    if (c.contactWith?.length) c.contactWith = c.contactWith.filter((x) => x !== id);
    // Empoignade (LDB 14 l.157) : une cible hors d'action ne lutte plus → on lève aussi ses liens.
    if (c.grapplingWith?.length) c.grapplingWith = c.grapplingWith.filter((x) => x !== id);
  }
  const self = all.find((c) => c.id === id);
  if (!self) return;
  const leves = new Set(all.map((c) => c.id));
  for (const lien of ['engagedWith', 'contactWith', 'grapplingWith'] as const) self[lien] = (self[lien] ?? []).filter((x) => !leves.has(x));
}

/** Deux combattants sont-ils « au contact » (LDB 62 l.174) ? Relation SYMÉTRIQUE (posée par paire) — un
 *  seul côté suffit donc à la lire. Pure. */
export function areInContact(a: Combatant, b: Combatant): boolean {
  return !!a.contactWith?.includes(b.id) || !!b.contactWith?.includes(a.id);
}

/** Pose « au contact » symétriquement (LDB 62 l.174). Idempotent. À n'appeler qu'entre deux combattants
 *  Engagés (le contact est un sous-ensemble de l'Engagement) — le vainqueur du Test opposé l'a choisi. */
export function setContact(a: Combatant, b: Combatant): void {
  for (const [x, y] of [[a, b], [b, a]] as const) {
    x.contactWith ??= [];
    if (!x.contactWith.includes(y.id)) x.contactWith.push(y.id);
  }
}

/** Retire le lien « au contact » A↔B des deux côtés (le vainqueur a choisi « combat normal », ou
 *  l'Engagement tombe). Idempotent. */
export function clearContact(a: Combatant, b: Combatant): void {
  if (a.contactWith) a.contactWith = a.contactWith.filter((id) => id !== b.id);
  if (b.contactWith) b.contactWith = b.contactWith.filter((id) => id !== a.id);
}

/** LDB 13 l.171 */
export function resteEngageAuRoundSuivant(a: Combatant, b: Combatant): boolean {
  return b.wounds.current > 0 && (!!a.meleeThisRound?.includes(b.id) || !!b.meleeThisRound?.includes(a.id));
}

/** Fin de Round : lève l'Engagement d'une paire si AUCUNE mêlée n'a été échangée ce Round
 *  (LDB 13 l.171), puis vide meleeThisRound. Engagé étant symétrique, un coup dans
 *  UN sens rafraîchit la paire dans les DEUX. Efface les traces une fois toutes les paires lues.
 *  Purge aussi tout lien vers un combattant
 *  hors d'action (Blessures ≤ 0), et la trace d'attaque du Round (`attackedThisRound`, MÊME
 *  cadence : elle ne porte que « ce Round »). Retient les liens qui restent (`engagesDuRoundPasse`). */
export function decayEngagement(all: Combatant[]): void {
  const parId = new Map(all.map((c) => [c.id, c]));
  for (const c of all) {
    if (c.engagedWith?.length) {
      c.engagedWith = c.engagedWith.filter((id) => {
        const autre = parId.get(id);
        return autre !== undefined && resteEngageAuRoundSuivant(c, autre);
      });
    }
    // « Au contact » (LDB 62 l.174) est un SOUS-ENSEMBLE de l'Engagement : un lien dont l'Engagement
    // vient de tomber tombe aussi. On le restreint aux ids encore Engagés.
    if (c.contactWith?.length) {
      const eng = new Set(c.engagedWith ?? []);
      c.contactWith = c.contactWith.filter((id) => eng.has(id));
    }
    c.engagesDuRoundPasse = c.engagedWith?.length ? [...c.engagedWith] : undefined;
  }
  for (const c of all) {
    c.meleeThisRound = [];
    c.attackedThisRound = [];
  }
}

/**
 * Bonus d'Avantage d'une Charge : `distFromCases` = distance départ→cible AVANT déplacement, `budgetDeCharge` = la
 * portée de Charge en cases (`chargeReach`), la case d'arrivée étant adjacente à la cible. LDB 15 l.37
 */
export function chargeAdvantage(movement: number, distFromCases: number, budgetDeCharge: number, echelle: Echelle): 0 | 1 {
  if (distFromCases < 1 || distFromCases > budgetDeCharge + 1) return 0;
  return distFromCases >= porteeEnCases(movement, echelle) ? 1 : 0;
}
