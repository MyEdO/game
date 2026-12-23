/** LDB 64 l.11 */
import type { FabriqueDId } from './fabriqueDId';
import type { Combatant, ItemInstance, MentionDuPorteur } from './types';
import {
  buildInventory,
  contexteDeNaissanceDObjet,
  itemFromTrappingById,
  objetDuTrapping,
  type ContexteDeNaissanceDObjet,
  type TrappingResolver,
} from './items';
import { add, fromBrass, toBrass, type Money } from './money';
import { compteDeLaDotation, sommeTiree } from './possessionGrants';
import { rollDice, type RNG } from './dice';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { estDotationDArgent, estMention } from '../data/schemas/catalogue/objets';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { garanti } from '../lib/garanti';

/** Id de trapping de la Bourse (`trappings.json`) — la seule graphie de cette référence. */
export const BOURSE_TRAPPING_ID = 'bourse';

const ZERO_MONEY: Money = Object.freeze({ gold: 0, silver: 0, brass: 0 }); // #2097

/** Instance `ItemInstance` de la Bourse d'un héros, ou `undefined` s'il n'en a pas. */
export function bourseInstanceOf(hero: Combatant): ItemInstance | undefined {
  return objetDuTrapping(hero, BOURSE_TRAPPING_ID);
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
  const existing = objetDuTrapping(porteur, BOURSE_TRAPPING_ID);
  if (existing) return existing;
  const it = itemFromTrappingById(BOURSE_TRAPPING_ID, idNeuf, undefined, contexte, cat);
  if (!it) return undefined;
  const inst: ItemInstance = { ...it, money: { ...ZERO_MONEY } };
  porteur.items = [...(porteur.items ?? []), inst];
  return inst;
}

/** Les possessions des dotations RÉSOLUES `refs` (`resolveTrappingChoices`), tirées sur `rng` dans cet ordre : les objets
 *  (`buildInventory`), la somme des dotations d'argent créditée à la Bourse, chaque mention avec sa sorte d'établissement
 *  et son nombre (`mentions`, absent si aucune). Le geste de `createHero` et de `porterAuParcours`. LDB 05 l.572 ; EDO 11 l.19 ; EDO 11 l.44 */
export function doterLePorteur(
  refs: TrappingRef[],
  rng: RNG,
  idNeuf: FabriqueDId,
  contexte: ContexteDeNaissanceDObjet | undefined,
  resolveTrapping: TrappingResolver | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { items: ItemInstance[]; mentions?: MentionDuPorteur[] } {
  const porteur = { items: buildInventory(refs, rng, idNeuf, contexte, resolveTrapping, cat) };
  const argent = refs.filter(estDotationDArgent).map((s) => sommeTiree(s, rng));
  const mentions: MentionDuPorteur[] = refs.filter(estMention).map((m) => ({ nature: m.nature, label: m.label, ...(m.sorte ? { sorte: { id: m.sorte.id } } : {}), ...(m.contact ? { contact: { id: m.contact.id } } : {}), nombre: compteDeLaDotation(m, (de) => rollDice(de, rng)) }));
  if (argent.length) {
    const bourse = garanti(garantirLaBourse(porteur, idNeuf, contexte, cat), BOURSE_TRAPPING_ID, 'Bourse du catalogue');
    bourse.money = argent.reduce(add, bourse.money ?? ZERO_MONEY);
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
  const clone: Combatant = structuredClone(hero);
  clone.items = [...(clone.items ?? []), { ...it, money: { ...ZERO_MONEY } }];
  return clone;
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
