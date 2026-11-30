/**
 * Les outils internes de la boucle de jeu : tirage à graine, journal, recherche d'un héros, appel au noyau, bourse des
 * héros. Jamais exposés hors de `jeu/`, sauf les refus d'un prix (`refusDuPrix`, `refusDeLaBourse`), la bourse d'un
 * groupe (`bourseDe`) et la somme d'une valeur en couronnes (`enCouronnes`), que l'interface dit avant le clic.
 */
import {
  makeRNG, type RNG, auHameau, mouvementDeBourse, totalDesBourses, canAfford, formatMoney, fromBrass, toBrass, HAMEAU, PA_PER_CO,
  type AuComptoir, type Combatant, type Geste, type IssueAuHameau, type Money, type Place,
} from '../noyau';

import { PROFILS, Profil } from './valeurs';
import { Etat, Heros } from './etat';

export const tirer = (e: Etat): RNG => makeRNG(e.graine++);

export const choisir = <T>(rng: RNG, l: readonly T[]): T => l[rng.int(0, l.length - 1)];

/** Le refus d'un prix en PX que `avoir` ne couvre pas, `null` s'il le couvre : l'interface le dit avant le clic, le
 *  geste au clic. */
export const refusDuPrix = (avoir: number, prix: number): string | null => (avoir < prix ? `Il faut ${prix} PX.` : null);
/** Le refus d'un prix en monnaie que la bourse `avoir` ne couvre pas, `null` si elle le couvre (`canAfford`) :
 *  l'interface le dit avant le clic, le geste au clic. */
export const refusDeLaBourse = (avoir: Money, prix: Money): string | null => (canAfford(avoir, prix) ? null : `Il faut ${formatMoney(prix)}.`);
/** `co` couronnes d'or, au sou près : une valeur d'adaptation (`valeurs.ts`) en monnaie. */
export const enCouronnes = (co: number): Money => fromBrass(Math.round(co * PA_PER_CO));
/** Ce que portent ensemble les bourses des héros `groupe` (`totalDesBourses`). */
export const bourseDe = (groupe: readonly Heros[]): Money => totalDesBourses(groupe.map((h) => h.c));

export const noter = (e: Etat, ligne: string) => { e.journal = [`Jour ${e.jour} — ${ligne}`, ...e.journal].slice(0, 40); };

export const heros = (e: Etat, id: string): Heros | undefined => e.roster.find((h) => h.c.id === id);

export const profil = (id: string): Profil | undefined => PROFILS.find((p) => p.id === id);

/** Chaque héros du `groupe` remplacé par ce que le noyau en `rendu`, par id. */
export function remplacer(groupe: readonly Heros[], rendu: readonly Combatant[]): void {
  for (const c of rendu) { const h = groupe.find((x) => x.c.id === c.id); if (h) h.c = c; }
}

/** Joue `gestes` du noyau sur les héros `groupe`, le premier en tête, dans une partie du hameau à la `place`
 *  (`auHameau`), et remplace chacun par ce que la partie rend. */
export function auNoyauSur(e: Etat, groupe: readonly Heros[], gestes: readonly Geste[], place: Place = HAMEAU): IssueAuHameau {
  const r = auHameau(groupe.map((h) => h.c), gestes, e.graine++, place);
  remplacer(groupe, r.groupe);
  return r;
}

/** Joue `gestes` du noyau sur le héros `h` et le remplace par ce que le noyau rend ; rend la dernière ligne écrite. */
export function auNoyau(e: Etat, h: Heros, gestes: Geste[]): string {
  const r = auNoyauSur(e, [h], gestes);
  return r.journal[r.journal.length - 1] ?? '';
}

/** Joue l'action du comptoir `c` sur les héros `groupe` au lieu `label` (`auNoyauSur`). */
export const auComptoir = (e: Etat, groupe: readonly Heros[], c: AuComptoir, label = HAMEAU.label): IssueAuHameau =>
  auNoyauSur(e, groupe, c.gestes, { label, entites: c.entites });

/** Fait passer `somme` par la bourse des héros `groupe` au comptoir du lieu `label` (`mouvementDeBourse`) : un gain
 *  (`signe` 1) réparti par tête, un paiement (`signe` -1) tiré de leurs bourses, que l'appelant a jugé couvert. */
export function mouvoirLaBourse(e: Etat, groupe: readonly Heros[], somme: Money, signe: 1 | -1, label = HAMEAU.label): void {
  const brass = toBrass(somme);
  if (!brass || !groupe.length) return;
  auComptoir(e, groupe, mouvementDeBourse(signe * brass), label);
}

/** Fait payer `prix` à la compagnie, chacun de sa bourse (`mouvementDeBourse`), ou dit pourquoi leurs bourses ne le
 *  couvrent pas (`refusDeLaBourse`). */
export function cotiser(e: Etat, prix: Money): string | null {
  const refus = refusDeLaBourse(bourseDe(e.roster), prix);
  if (!refus) mouvoirLaBourse(e, e.roster, prix, -1);
  return refus;
}
