/**
 * CE QU'UN COUP FAIT AUX AUTRES, tant que le Destin de sa victime peut l'éviter (LDB 17 l.32) : ses effets (`EffetDuCoup`)
 * se retiennent pendant que ses Blessures critiques se jouent, puis se livrent dans leur ordre ; ils attendent, la mort du
 * porteur mise en suspens, son choix sur sa fenêtre (`pendingFateSave.effets`), et la Blessure critique qui lui reste à subir,
 * sur son étape (`critiquesSuspendus`). Un coup se nomme par l'instantané de sa victime (`instantaneAvantLeCoup`).
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { fateSaveOptions } from '../../engine/fortune';
import { etapesDeLaFenetre } from '../sequenceOuverte';
import type { CritiqueSuspendu } from '../etatDeBataille';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { EffetDuCoup } from '../pendings/suiteDuCoup';

type Fenetre = NonNullable<Jeu['pendingFateSave']>;
export type FenetreDuCoup = Extract<Fenetre, { source: 'hit' }>;

const retenus = new WeakMap<Combatant, EffetDuCoup[]>();
let perteEnCours: Combatant | null = null;

/** Le coup pris à `avantLeCoup` peut-il encore être évité ? LDB 17 l.32 */
const evitable = (avantLeCoup: Combatant, cat: Catalogue): boolean => (avantLeCoup.fate ?? 0) > 0 && fateSaveOptions('hit', cat).includes('eviter');

/** `a` et `b` nomment-ils le même coup ? Une sauvegarde en sépare les copies. */
export const memeCoup = (a: Combatant, b: Combatant): boolean => a === b || (a.id === b.id && JSON.stringify(a) === JSON.stringify(b));

/** Les étapes d'une Blessure critique qui reste à subir. LDB 18 l.53 ; LDB 63 l.30 */
const CRITIQUE_A_SUBIR: ReadonlySet<string> = new Set(['localisationDuCritiqueSansTouche', 'deviation']);

/** L'étape de `c` est-elle celle d'une Blessure critique qui reste à subir ? */
export const critiqueASubir = (s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>, c: CritiqueSuspendu): boolean =>
  [s.pendingCascade?.participants ?? [], ...s.suspendedCascades.map((p) => p.participants), etapesDeLaFenetre()]
    .some((etapes) => etapes.some((e) => e.id === c.etapeId && CRITIQUE_A_SUBIR.has(e.kind)));

/** Retient les effets du coup pris à `avantLeCoup` jusqu'à `livrerLesEffets`, à la suite de `effets`, déjà confiés. */
export function retenirLesEffets(avantLeCoup: Combatant, cat: Catalogue, effets: readonly EffetDuCoup[] = []): void {
  if (evitable(avantLeCoup, cat) && !retenus.has(avantLeCoup)) retenus.set(avantLeCoup, [...effets]);
}

/** Les effets retenus du coup, à jouer dans leur ordre ; aucun quand sa victime attend son Destin ou une Blessure critique : ils
 *  y passent, ou qu'il est en train de lui infliger une perte (`sousLeCoup`) : il les livre à sa fin. */
export function livrerLesEffets(get: Get, set: SetFn, avantLeCoup: Combatant): readonly EffetDuCoup[] {
  if (perteEnCours === avantLeCoup) return [];
  const effets = retenus.get(avantLeCoup) ?? [];
  retenus.delete(avantLeCoup);
  return effets.filter((e) => !confierAuCoup(get, set, avantLeCoup, e));
}

/** Confie `effet` au coup pris à `avantLeCoup` : à la fenêtre de Destin qu'il a ouverte, sinon aux effets qu'il retient, sinon
 *  à ce qu'il peut encore infliger, une Blessure critique ou le recompte du dé d'une pièce ; `false` quand rien ne le retient,
 *  et l'appelant le joue. */
export function confierAuCoup(get: Get, set: SetFn, avantLeCoup: Combatant, effet: EffetDuCoup): boolean {
  if (confierALaFenetre(get, set, (p) => memeCoup(p.avantLeCoup, avantLeCoup), effet)) return true;
  if (retenus.get(avantLeCoup)?.push(effet)) return true;
  const s = get();
  if (!evitable(avantLeCoup, s.catalogue)) return false;
  const attendu = s.critiquesSuspendus.find((c) => memeCoup(c.avantLeCoup, avantLeCoup) && (!!c.ctx || critiqueASubir(s, c)));
  if (!attendu) return false;
  set({ critiquesSuspendus: s.critiquesSuspendus.map((c) => (c === attendu ? { ...c, effets: [...(c.effets ?? []), effet] } : c)) });
  return true;
}

/** La fenêtre de Destin `p`, ouverte ou en file, devient `neuve`. */
export function remplacerLaFenetre(get: Get, set: SetFn, p: Fenetre, neuve: Fenetre): void {
  const { pendingFateSave: tete, fateSaveQueue: file } = get();
  set({ pendingFateSave: tete === p ? neuve : tete, fateSaveQueue: file.map((x) => (x === p ? neuve : x)) });
}

/** Confie `effet` à la fenêtre de Destin d'un coup que `duCoup` reconnaît, si son porteur peut encore l'éviter. */
export function confierALaFenetre(get: Get, set: SetFn, duCoup: (p: FenetreDuCoup) => boolean, effet: EffetDuCoup): boolean {
  const { pendingFateSave: tete, fateSaveQueue: file, catalogue } = get();
  const porte = (p: Fenetre | null): p is FenetreDuCoup => p?.source === 'hit' && !p.tranchee && evitable(p.avantLeCoup, catalogue) && duCoup(p);
  const recue = [tete, ...file].find(porte);
  if (!recue) return false;
  remplacerLaFenetre(get, set, recue, { ...recue, effets: [...(recue.effets ?? []), effet] });
  return true;
}

/** `a` et `b` sont-elles la même fenêtre de Destin, l'une d'avant un effet confié à l'autre ? */
export const memeFenetre = (a: Fenetre | null, b: Fenetre | null): boolean =>
  a === b || (a?.source === 'hit' && b?.source === 'hit' && memeCoup(a.avantLeCoup, b.avantLeCoup));

/** Joue `perdre`, une perte de Blessures du coup pris à `avantLeCoup` : ce qu'elle déclenche est un effet de ce coup. */
export function sousLeCoup<T>(avantLeCoup: Combatant, perdre: () => T): T {
  const precedente = perteEnCours;
  perteEnCours = avantLeCoup;
  try {
    return perdre();
  } finally {
    perteEnCours = precedente;
  }
}

/** Le coup qui inflige à `c` la perte en cours, par l'instantané de `c`. */
export const coupDeLaPerte = (c: Combatant): Combatant | undefined => (perteEnCours?.id === c.id ? perteEnCours : undefined);

/** Les effets du coup pris à `avantLeCoup` sont-ils retenus ? */
export const coupRetenu = (avantLeCoup: Combatant): boolean => retenus.has(avantLeCoup);

/** Confie `effet` au coup dont la perte de `c` est en cours (`sousLeCoup`). */
export const confierALaPerte = (get: Get, set: SetFn, c: Combatant, effet: EffetDuCoup): boolean =>
  perteEnCours?.id === c.id && confierAuCoup(get, set, perteEnCours, effet);
