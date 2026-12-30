/**
 * Traits de créature TEMPORISÉS accordés par un sort (Jalon 2.6 — op `grantTrait`) :
 * Envol (Vol), Effrayant (Peur), Terrifiant (Terreur), Protection (9+), Perturbant,
 * Sang corrosif, Vision dans l'obscurité (Infravision), Vaincre les impies (Haine)…
 *
 * Principe : le trait (`TraitInstance` structuré — `{ id:'peur', value:2 }`) est POSÉ dans `c.traits`
 * → tous les consommateurs EXISTANTS (dispatch `engine/traits/`, psychologie, IA, déplacement) le voient
 * comme un trait natif ; il est RETIRÉ (une instance) à l'expiration de l'`ActiveEffect` porteur
 * (`grantedTrait`) — fin de Round (`endOfRound`) OU échéance d'horloge (cascade #T3).
 *
 * Les champs psy dérivés au spawn (`causesPeur`/`causesTerreur`/`psychImmune`/`psychTraits`)
 * sont re-synchronisés : les SCALAIRES sont re-dérivés du parse complet de `c.traits` (ils ne
 * viennent que des traits) ; `psychTraits` est ajusté ADDITIVEMENT (on n'y retire que la
 * contribution du trait accordé) car des entrées peuvent venir d'ailleurs (mutations).
 */
import { Combatant, effectRef, type EffectSource } from './types';
import type { CodexTarget } from './ruleRefs';
import { effetsAgissants, memeSource as memeEntite } from './suspension';
import type { PsychTrait } from './psychology';
import { parsePsychTraits } from './psych/registry';
import { identiteDeCiblage, type CiblePsy } from './psych/ciblage';
import { traitsPsyProjetes } from './psych/opsPsy';
import type { TraitInstance } from './statEntry';
import type { FabriqueDId } from './fabriqueDId';
import { estUnTraitDArmure } from './armourBypass';
import { armesDUnTrait, synchroniserArmesDuProfil } from './creatureEquip';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Re-dérive les scalaires psy depuis les traits courants (Peur/Terreur/Immunité). */
function resyncPsychScalars(c: Combatant, cat: Catalogue): void {
  const p = parsePsychTraits(c.traits ?? [], cat);
  c.causesPeur = p.causesPeur;
  c.causesTerreur = p.causesTerreur;
  c.psychImmune = p.psychImmune;
}

/** Deux PROVENANCES désignent-elles la même source ? Absente = aucune source (Trait natif). */
const memeSource = (a: EffectSource | undefined, b: EffectSource | undefined): boolean =>
  (a?.kind ?? '') === (b?.kind ?? '') && (a?.id ?? '') === (b?.id ?? '');

/** Égalité STRUCTURELLE de deux `TraitInstance` (la même instance accordée doit être retrouvée). */
export const sameInstance = (a: TraitInstance, b: TraitInstance): boolean =>
  a.uid !== undefined || b.uid !== undefined ? a.uid !== undefined && a.uid === b.uid :
    a.id === b.id && (a.value ?? null) === (b.value ?? null) && (a.arg ?? '') === (b.arg ?? '')
  && (a.count ?? null) === (b.count ?? null) && (a.range ?? null) === (b.range ?? null)
  // PROVENANCE comprise : deux instances identiques de sources différentes (Haine (Elfes) d'une
  // mutation et d'une prière) ne sont pas la même — sans elle, le retrait tirerait au hasard.
  && memeSource(a.src, b.src) && a.donneur === b.donneur;

/** L'instance `t` de `c` se tait-elle, un effet accordant le même Trait à sa place (`ActiveEffect.traitRemplace`) ? TT 11 l.176 */
export const traitTu = (c: Combatant, t: TraitInstance): boolean =>
  effetsAgissants(c).some((e) => e.traitRemplace && e.grantedTrait?.id === t.id && !sameInstance(e.grantedTrait, t));

/** Index du DERNIER élément de `list` qui satisfait `pred` (l'instance accordée suit la native), ou -1. */
export function dernierIndex<T>(list: readonly T[], pred: (x: T) => boolean): number {
  for (let k = list.length - 1; k >= 0; k--) if (pred(list[k])) return k;
  return -1;
}

/** Traits psy que l'instance `t` contribue, chacun à la PROVENANCE de l'instance. */
export const contributionPsy = (t: TraitInstance, cat: Catalogue): PsychTrait[] =>
  (parsePsychTraits([t], cat).psychTraits ?? []).map((p) => (t.src ? { ...p, src: t.src } : p));

/** Joue `geste` sur `c` dont chaque Trait porte son Indice propre, puis rejoue dans leur ordre de pose les effets
 *  `indiceMod` que le geste laisse : la pose, l'octroi et le retrait y passent, l'Indice rendu ne dépend ni de leur ordre ni
 *  de la borne qui les a coupés. Mute `c`. LDB 85 l.98 */
export function surLesIndicesPropres<T>(c: Combatant, cat: Catalogue, geste: () => T): T {
  const mods = () => (c.activeEffects ?? []).flatMap((e) => e.indiceMod ?? []);
  const ecrire = (ecarts: ReadonlyMap<number, number>): void => {
    if (!ecarts.size) return;
    const avant = c.traits!;
    const apres = avant.map((t, i) => (ecarts.has(i) ? { ...t, value: t.value! + ecarts.get(i)! } : t));
    const vus = new Set<number>();
    c.liveTraits = c.liveTraits?.map((l) => {
      const i = avant.findIndex((t, k) => !vus.has(k) && (t === l || sameInstance(t, l)));
      if (i < 0) return l;
      vus.add(i);
      return ecarts.has(i) ? apres[i] : l;
    });
    c.traits = apres;
    if ([...ecarts.keys()].some((i) => armesDUnTrait(apres[i], c.size, undefined, cat).length)) synchroniserArmesDuProfil(c, undefined, cat);
    resyncPsychScalars(c, cat);
  };
  const defaire = (): void => {
    for (const m of mods().reverse()) {
      const rendus = new Map<number, number>();
      for (const { instance, ecart } of m.ecarts ?? []) {
        const i = (c.traits ?? []).findIndex((t, k) => !rendus.has(k) && sameInstance(t, instance));
        if (i >= 0) rendus.set(i, -ecart);
      }
      ecrire(rendus);
      delete m.ecarts;
    }
  };
  defaire();
  const rendu = geste();
  defaire();
  for (const m of mods()) {
    const ecarts = new Map((c.traits ?? []).flatMap(({ id, value: v }, i): [number, number][] => {
      if (id !== m.trait || v === undefined) return [];
      const vise = v + m.amount;
      const borne = m.amount > 0 ? Math.max(v, Math.min(vise, m.max ?? vise)) : Math.min(v, Math.max(vise, m.min ?? 0));
      return [[i, borne - v]];
    }));
    ecrire(ecarts);
    m.ecarts = Array.from(ecarts, ([i, ecart]) => ({ instance: structuredClone(c.traits![i]), ecart }));
  }
  return rendu;
}

/** Accorde le `TraitInstance` (structuré — `{ id:'vol', value:35 }`, `{ id:'haine', arg:'mort-vivant' }`) :
 *  posé en COPIE, psychologie re-synchronisée. Mute `c`. */
export function grantTrait(
  c: Combatant, accorde: TraitInstance, idNeuf: FabriqueDId | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): TraitInstance {
  const t = structuredClone(accorde); // #2097, #379
  const arme = armesDUnTrait(t, c.size, undefined, cat).length > 0;
  if (idNeuf && (arme || estUnTraitDArmure(t, cat))) t.uid = idNeuf('trait');
  surLesIndicesPropres(c, cat, () => {
    c.traits = [...(c.traits ?? []), t];
    if (arme) synchroniserArmesDuProfil(c, undefined, cat);
    c.liveTraits = [...(c.liveTraits ?? []), t];
  });
  resyncPsychScalars(c, cat);
  const contrib = contributionPsy(t, cat);
  if (contrib.length) c.psychTraits = [...(c.psychTraits ?? []), ...contrib];
  return t;
}

/** Accorde un Trait PSYCHOLOGIQUE (≠ état de combat) dans `c.psychTraits` — noyau PARTAGÉ par l'op
 *  `grantPsychTrait` (`ops/esprit.ts`, effet temporisé) et `attachMutation` (`corruption.ts`, permanent :
 *  Colère impie → Frénésie, mutation → Haine). `src` = PROVENANCE de l'instance, comme `TraitInstance.src`
 *  de `grantTrait`. Mute `c`. */
export function grantPsychTrait(c: Combatant, type: string, cible?: CiblePsy, src?: EffectSource): PsychTrait {
  const pose: PsychTrait = { type, ...(cible ? { cible } : {}), ...(src ? { src: structuredClone(src) } : {}) }; // #2097
  c.psychTraits = [...(c.psychTraits ?? []), pose];
  return structuredClone(pose);
}

/** Accorde à `c` le Trait `acquis.type` envers `cible` à la place de ceux qu'il `remplace` (`traitOuRemplacant`) : ils quittent sa
 *  fiche comme les suspensions de ses effets, et leur affliction se désactive. Mute `c`. ADE II 09 l.15 ; HEPG 49 l.45 */
export function remplacerParLeTraitPsy(c: Combatant, acquis: { type: string; remplace: readonly PsychTrait[] }, cible?: CiblePsy, src?: EffectSource): PsychTrait {
  if (acquis.remplace.length) {
    const garder = (l: readonly PsychTrait[]) => l.filter((p) => !acquis.remplace.includes(p));
    c.psychTraits = garder(c.psychTraits ?? []);
    for (const e of c.activeEffects ?? []) if (e.suppressedPsych) e.suppressedPsych = garder(e.suppressedPsych);
    for (const p of acquis.remplace) desactiverLAfflictionSansTrait(c, p);
  }
  return grantPsychTrait(c, acquis.type, cible, src);
}

/** `x` est-il l'instance accordée `pt` (même identité de ciblage, même provenance) ? */
export const memeTraitPsy = (pt: PsychTrait) => (x: PsychTrait): boolean =>
  identiteDeCiblage(x.type, x.cible) === identiteDeCiblage(pt.type, pt.cible) && memeSource(x.src, pt.src);

/** Retire UNE instance du Trait psy accordé `pt` (la dernière occurrence) de `list`, ou `undefined` si
 *  elle n'y est pas. */
export function sansLeTraitPsy(list: readonly PsychTrait[], pt: PsychTrait): PsychTrait[] | undefined {
  const j = dernierIndex(list, memeTraitPsy(pt));
  return j < 0 ? undefined : [...list.slice(0, j), ...list.slice(j + 1)];
}

/** Reprend l'instance accordée `pt` à `c` : elle quitte `c.psychTraits`, ou la suspension d'un effet actif
 *  (`suppressedPsych`) qui la restituerait. VDM 10 l.325 ; LDB 43 l.70. Mute `c`. */
function reprendreLeTraitPsy(c: Combatant, pt: PsychTrait): void {
  const reste = sansLeTraitPsy(c.psychTraits ?? [], pt);
  if (reste?.length) c.psychTraits = reste;
  else if (reste) delete c.psychTraits;
  else {
    const suspendant = (c.activeEffects ?? []).find((a) => a.suppressedPsych?.some(memeTraitPsy(pt)));
    if (suspendant) c.activeEffects = c.activeEffects!.map((a) => (a === suspendant ? { ...a, suppressedPsych: sansLeTraitPsy(a.suppressedPsych!, pt) } : a));
  }
}

/** Retire les Traits psy accordés par les effets actifs EXPIRÉS (`grantedPsychTrait`), à appeler APRÈS la
 *  restitution des Traits suspendus (`restoreSuppressedPsych`) : l'instance est reprise (`reprendreLeTraitPsy`), puis l'affliction de
 *  même identité est désactivée quand plus aucun Trait ne la porte. VDM 10 l.325 ; LDB 43 l.70. Mute `c`. */
export function dropExpiredGrantedPsych(c: Combatant, expired: readonly { grantedPsychTrait?: PsychTrait }[]): void {
  for (const e of expired) {
    const pt = e.grantedPsychTrait;
    if (!pt) continue;
    reprendreLeTraitPsy(c, pt);
    desactiverLAfflictionSansTrait(c, pt);
  }
}

/** Désactive l'affliction de même identité de ciblage que `pt` quand plus aucun Trait de la fiche de `c`, ni d'une aura qu'il subit, ne la
 *  porte. Mute `c`. */
export function desactiverLAfflictionSansTrait(c: Combatant, pt: Pick<PsychTrait, 'type' | 'cible'>): void {
  const identite = identiteDeCiblage(pt.type, pt.cible);
  if ([...(c.psychTraits ?? []), ...traitsPsyProjetes(c.passifsProjetes)].some((x) => identiteDeCiblage(x.type, x.cible) === identite)) return;
  for (const a of c.psychState ?? []) if (a.active === true && identiteDeCiblage(a.type, a.cible) === identite) a.active = false;
}

/** Retire UNE instance du trait accordé (jamais un natif en double : la dernière occurrence — celle
 *  posée par le sort) et synchronise la psychologie dérivée. Mute `c`. */
export function removeGrantedTrait(c: Combatant, t: TraitInstance, cat: Catalogue = catalogueDuProcessus()): void {
  const traitsAvant = c.traits ?? [];
  const i = dernierIndex(traitsAvant, (x) => sameInstance(x, t));
  if (i < 0) return;
  c.traits = [...traitsAvant.slice(0, i), ...traitsAvant.slice(i + 1)];
  if (armesDUnTrait(traitsAvant[i], c.size, undefined, cat).length) synchroniserArmesDuProfil(c, traitsAvant, cat);
  const li = dernierIndex(c.liveTraits ?? [], (x) => sameInstance(x, t)); // retire l'occurrence accordée des modificateurs de profil en direct
  if (li >= 0) c.liveTraits = [...c.liveTraits!.slice(0, li), ...c.liveTraits!.slice(li + 1)];
  resyncPsychScalars(c, cat);
  for (const pt of contributionPsy(t, cat)) reprendreLeTraitPsy(c, pt);
}

/** Les instances du trait `traitId` que la source `src` a accordées à `c` (aucune sans source). */
export function traitsAccordesPar(c: Combatant, traitId: string, src?: EffectSource): TraitInstance[] {
  return src ? (c.traits ?? []).filter((t) => t.id === traitId && t.src?.kind === src.kind && t.src?.id === src.id) : [];
}

/** Les Traits que les effets de `source` accordent à `c`. */
const octroisDe = (c: Combatant, source: CodexTarget): TraitInstance[] =>
  (c.activeEffects ?? []).flatMap((e) => (e.grantedTrait && memeEntite(effectRef(e), source) ? [e.grantedTrait] : []));

/** Les Traits accordés à `c` par `source` le quittent le temps qu'elle est suspendue ; l'effet qui les accorde reste, et court. HEPG 42 l.79 */
export function suspendreLesOctrois(c: Combatant, source: CodexTarget, cat: Catalogue): void {
  for (const t of octroisDe(c, source)) removeGrantedTrait(c, t, cat);
}

/** Réciproque de `suspendreLesOctrois`. */
export function rendreLesOctrois(c: Combatant, source: CodexTarget, cat: Catalogue): void {
  for (const t of octroisDe(c, source)) grantTrait(c, t, undefined, cat);
}

/** Retire les traits accordés par les effets actifs EXPIRÉS d'une liste (helper partagé
 *  fin-de-Round / purge d'horloge). Mute `c`. */
export function dropExpiredGrantedTraits(c: Combatant, expired: { grantedTrait?: TraitInstance }[], cat: Catalogue = catalogueDuProcessus()): void {
  for (const e of expired) if (e.grantedTrait) removeGrantedTrait(c, e.grantedTrait, cat);
}
