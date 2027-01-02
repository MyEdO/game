/** LDB 64 l.11 */
import type { FabriqueDId } from './fabriqueDId';
import type { Combatant, ItemInstance, MentionDuPorteur } from './types';
import { contexteDeNaissanceDObjet, type ContexteDeNaissanceDObjet } from './items/naissance';
import { poserLInventaire } from './items/pose';
import { inventaireDesDotations } from './items/armesDuPorteur';
import { itemFromTrappingById, objetDuTrapping, objetsDuTrapping } from './items/gabarit';
import { type resoudreLesDotations } from './items/dotations';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { objetsAuMonde } from './capabilities';
import { add, fromBrass, toBrass, type Money } from './money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';

/** Id de trapping de la Bourse (`trappings.json`) — la seule graphie de cette référence. */
export const BOURSE_TRAPPING_ID = 'bourse';

const ZERO_MONEY: Money = Object.freeze({ gold: 0, silver: 0, brass: 0 }); // #2097

/** Instance `ItemInstance` de la Bourse d'un héros, ou `undefined` s'il n'en a pas au monde (`objetsAuMonde`). DSLF 018 l.49 */
export function bourseInstanceOf(hero: Pick<Combatant, 'items'>): ItemInstance | undefined {
  return objetDuTrapping({ items: objetsAuMonde(hero) }, BOURSE_TRAPPING_ID);
}

/** Verse dans la Bourse de `c` ce que contiennent ses autres Bourses au monde, qu'il n'a plus : une seule se lit (`bourseOf`). Mute `c`. DSLF 018 l.49 ; LDB 61 l.29 */
export function reunirLesBourses(c: Pick<Combatant, 'items'>): void {
  const [bourse, ...autres] = objetsDuTrapping({ items: objetsAuMonde(c) }, BOURSE_TRAPPING_ID);
  if (!autres.length) return;
  bourse.money = autres.reduce((somme, i) => add(somme, i.money ?? ZERO_MONEY), bourse.money ?? ZERO_MONEY);
  poserLInventaire(c, c.items!.filter((i) => !autres.includes(i)).map((i) => (autres.some((b) => b.uid === i.inside) ? { ...i, inside: bourse.uid } : i)));
}

/** Montant porté par la Bourse d'un héros — `0` s'il n'en a pas (encore). */
export function bourseOf(hero: Combatant): Money {
  return bourseInstanceOf(hero)?.money ?? ZERO_MONEY;
}

/** Garantit l'instance Bourse SUR LE PORTEUR (mutation en place — régime `applyOps`) et la rend.
 *  `undefined` si le catalogue ne résout pas le trapping (donnée absente : l'appelant le nomme). */
export function ensureBourseInstance(
  hero: Combatant, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | undefined {
  return garantirLaBourse(hero, idNeuf, contexteDeNaissanceDObjet(hero, cat), cat);
}

/** `ensureBourseInstance` sur les `items` de `porteur`, la Bourse née au `contexte` donné. */
function garantirLaBourse(
  porteur: Pick<Combatant, 'items'>, idNeuf: FabriqueDId, contexte: ContexteDeNaissanceDObjet | undefined, cat: Catalogue,
): ItemInstance | undefined {
  const existing = bourseInstanceOf(porteur);
  if (existing) return existing;
  const it = itemFromTrappingById(BOURSE_TRAPPING_ID, idNeuf, undefined, contexte, cat);
  if (!it) return undefined;
  const inst: ItemInstance = { ...it, money: { ...ZERO_MONEY } };
  poserLInventaire(porteur, [...(porteur.items ?? []), inst]);
  return inst;
}

/** Les possessions des dotations résolues (`resoudreLesDotations`), sans tirage : les objets (`inventaireDesDotations`), les
 *  `sommes` créditées à la Bourse, les `mentions` (absentes si aucune). Le geste du bâtisseur du héros et de
 *  `porterAuParcours`. LDB 06 l.256 ; EDO 79 l.15 ; EDO 79 l.38 */
export function doterLePorteur(
  { objets, sommes, mentions }: ReturnType<typeof resoudreLesDotations>,
  idNeuf: FabriqueDId,
  contexte: ContexteDeNaissanceDObjet | undefined,
  resolveTrapping: TrappingResolver | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { items: ItemInstance[]; mentions?: MentionDuPorteur[] } {
  const porteur = { items: inventaireDesDotations(objets, idNeuf, contexte, resolveTrapping, cat) };
  if (sommes.length) {
    const bourse = garanti(garantirLaBourse(porteur, idNeuf, contexte, cat), BOURSE_TRAPPING_ID, 'Bourse du catalogue');
    bourse.money = sommes.reduce(add, bourse.money ?? ZERO_MONEY);
  }
  return { items: porteur.items, ...(mentions.length ? { mentions } : {}) };
}

/** Garantit une instance Bourse SUR UN CLONE du héros, créée ici (`itemFromTrappingById`) —
 *  no-op (retourne `hero` tel quel) si déjà présente. Money initialisée à 0. */
export function ensureBourse(
  hero: Combatant, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus(),
): Combatant {
  if (bourseInstanceOf(hero)) return hero;
  const it = itemFromTrappingById(BOURSE_TRAPPING_ID, idNeuf, undefined, contexteDeNaissanceDObjet(hero, cat), cat);
  if (!it) return hero;
  return { ...structuredClone(hero), items: [...structuredClone(hero.items ?? []), { ...it, money: { ...ZERO_MONEY } }] };
}

/** Pose un montant FIGÉ sur la Bourse d'un héros, en garantissant l'instance au passage — clone pur. */
export function withBourseMoney(
  hero: Combatant, money: Money, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus(),
): Combatant {
  const ensured = ensureBourse(hero, idNeuf, cat);
  const clone: Combatant = ensured === hero ? structuredClone(hero) : ensured;
  const it = garanti(bourseInstanceOf(clone), BOURSE_TRAPPING_ID, 'Bourse du catalogue');
  it.money = money;
  return clone;
}

/** Porte le solde de la Bourse du porteur à `brass` sous de cuivre, PLANCHER 0 — mutation en place.
 *  Rend le solde RÉELLEMENT posé (0 si le trapping ne résout pas, aucune bourse n'ayant été créée). */
export function setBourseBrass(
  hero: Combatant, brass: number, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus(),
): number {
  const inst = ensureBourseInstance(hero, idNeuf, cat);
  if (!inst) return 0;
  const pose = Math.max(0, Math.round(brass));
  inst.money = fromBrass(pose);
  return pose;
}

/** Solde de la Bourse en sous de cuivre — unité de compte UNIQUE des ops et des seuils. */
export function bourseBrass(hero: Combatant): number {
  return toBrass(bourseOf(hero));
}
