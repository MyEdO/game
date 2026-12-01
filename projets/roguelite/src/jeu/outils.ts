/** Dés, journal, lecteur de héros et opérations de comptoir du roguelite. */
import {
  agirAuComptoir, agirAuHameau, makeRNG, mouvementDeBourse, opsSurUnMembre, totalDesBourses, canAfford, formatMoney, fromBrass, toBrass, HAMEAU, PA_PER_CO,
  type FlowDeScene, type Geste, type IssueAuHameau, type Money, type Place, type RNG,
} from '../noyau';
import { PROFILS, type Profil } from './valeurs';
import type { PartieDuRoguelite, Heros } from './etat';

export function prendreUneGraine(e: PartieDuRoguelite): number {
  const graine = e.contenu.graine;
  e.modifierContenu((contenu) => { contenu.graine += 1; });
  return graine;
}

export const tirer = (e: PartieDuRoguelite): RNG => makeRNG(prendreUneGraine(e));
export const choisir = <T>(rng: RNG, l: readonly T[]): T => l[rng.int(0, l.length - 1)];

export const refusDuPrix = (avoir: number, prix: number): string | null => (avoir < prix ? `Il faut ${prix} PX.` : null);
export const refusDeLaBourse = (avoir: Money, prix: Money): string | null => (canAfford(avoir, prix) ? null : `Il faut ${formatMoney(prix)}.`);
export const enCouronnes = (co: number): Money => fromBrass(Math.round(co * PA_PER_CO));
export const bourseDe = (groupe: readonly Heros[]): Money => totalDesBourses(groupe.map((h) => h.c));

export function noter(e: PartieDuRoguelite, ligne: string): void {
  const jour = e.jour;
  e.modifierContenu((contenu) => { contenu.journal = [`Jour ${jour} — ${ligne}`, ...contenu.journal].slice(0, 40); });
}

export const heros = (e: PartieDuRoguelite, id: string): Heros | undefined => e.roster.find((h) => h.c.id === id);
export const profil = (id: string | undefined): Profil | undefined => PROFILS.find((p) => p.id === id);

/** Joue des gestes dans la partie ouverte, dans la scène courante ou celle qu'auteur indique. */
export const jouerDesGestes = (e: PartieDuRoguelite, gestes: readonly Geste[], place?: Place): IssueAuHameau => agirAuHameau(e.session, gestes, place);

/** Le geste hors scène sait déjà quel membre reçoit l'action. */
export function auNoyau(e: PartieDuRoguelite, _h: Heros, gestes: Geste[]): string {
  const r = jouerDesGestes(e, gestes);
  return r.journal[r.journal.length - 1] ?? '';
}

/** Joue l'action authorée du comptoir dans la même partie. */
export const auComptoir = (e: PartieDuRoguelite, flow: FlowDeScene, label?: string): IssueAuHameau =>
  agirAuComptoir(e.session, flow, label);

/** Mouvement sur la véritable bourse du groupe ou de la compagnie, au comptoir. */
export function mouvoirLaBourse(e: PartieDuRoguelite, groupe: readonly Heros[], somme: Money, signe: 1 | -1, label = HAMEAU.label): void {
  const brass = toBrass(somme);
  if (!brass || !groupe.length) return;
  const ids = new Set(groupe.map((h) => h.c.id));
  if (e.roster.every((h) => ids.has(h.c.id))) {
    auComptoir(e, mouvementDeBourse(signe * brass, 'compagnie'), label);
    return;
  }
  if (ids.size === e.engages.length && e.engages.every((h) => ids.has(h.c.id))) {
    auComptoir(e, mouvementDeBourse(signe * brass), label);
    return;
  }
  if (signe < 0 && !canAfford(bourseDe(groupe), somme)) return;
  let reste = brass;
  const part = Math.floor(brass / groupe.length);
  groupe.forEach((h, i) => {
    const montant = signe > 0 ? part + (i ? 0 : brass % groupe.length) : Math.min(reste, toBrass(bourseDe([h])));
    if (montant) auComptoir(e, opsSurUnMembre(h.c.id, [{ op: 'money', montant: { brass: signe * montant } }]), label);
    reste -= montant;
  });
}

export function cotiser(e: PartieDuRoguelite, prix: Money): string | null {
  const refus = refusDeLaBourse(bourseDe(e.roster), prix);
  if (!refus) mouvoirLaBourse(e, e.roster, prix, -1);
  return refus;
}
