/** Dés, journal, lecteur de héros et opérations de comptoir du roguelite. */
import {
  agirAuComptoir, agirAuHameau, carriereSousLEdition, argentAuGroupe, makeRNG, opsSurUnMembre, totalDesBourses, fromBrass, toBrass, HAMEAU, PA_PER_CO,
  type Catalogue, type FlowDeScene, type Geste, type IssueAuHameau, type Money, type Place, type Prix, type RNG,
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
export const enCouronnes = (co: number): Money => fromBrass(Math.round(co * PA_PER_CO));
export const bourseDe = (groupe: readonly Heros[]): Money => totalDesBourses(groupe.map((h) => h.c));

export function noter(e: PartieDuRoguelite, ligne: string): void {
  const jour = e.jour;
  e.modifierContenu((contenu) => { contenu.journal = [`Jour ${jour} — ${ligne}`, ...contenu.journal].slice(0, 40); });
}

export const heros = (e: PartieDuRoguelite, id: string): Heros | undefined => e.roster.find((h) => h.c.id === id);
/** Le profil dont la carrière, sous l'édition de `cat` (`carriereSousLEdition`), est `carriere`. */
export const profil = (carriere: string | undefined, cat: Catalogue): Profil | undefined => PROFILS.find((p) => carriereSousLEdition(p.id, cat) === carriere);

/** Joue des gestes dans la partie ouverte, dans la scène courante ou celle qu'auteur indique. */
export const jouerDesGestes = (e: PartieDuRoguelite, gestes: readonly Geste[], place?: Place): IssueAuHameau => agirAuHameau(e.session, gestes, place);

/** Le geste hors scène sait déjà quel membre reçoit l'action. */
export function auNoyau(e: PartieDuRoguelite, _h: Heros, gestes: Geste[]): string {
  const r = jouerDesGestes(e, gestes);
  return r.journal[r.journal.length - 1] ?? '';
}

/** Joue l'action authorée du comptoir dans la même partie, son `prix` payé avant elle. */
export const auComptoir = (e: PartieDuRoguelite, flow: FlowDeScene, label?: string, prix?: Prix): IssueAuHameau =>
  agirAuComptoir(e.session, flow, label, prix);

/** Un gain ou une perte sur les vraies bourses du groupe ou de la compagnie, au comptoir (`argentAuGroupe`) : la perte
 *  se prend sur ce qu'elles tiennent. */
export function mouvoirLaBourse(e: PartieDuRoguelite, groupe: readonly Heros[], somme: Money, signe: 1 | -1, label = HAMEAU.label): void {
  const brass = toBrass(somme);
  if (!brass || !groupe.length) return;
  const ids = new Set(groupe.map((h) => h.c.id));
  if (e.roster.every((h) => ids.has(h.c.id))) {
    auComptoir(e, argentAuGroupe(signe * brass, 'compagnie'), label);
    return;
  }
  if (ids.size === e.engages.length && e.engages.every((h) => ids.has(h.c.id))) {
    auComptoir(e, argentAuGroupe(signe * brass), label);
    return;
  }
  let reste = brass;
  const part = Math.floor(brass / groupe.length);
  groupe.forEach((h, i) => {
    const montant = signe > 0 ? part + (i ? 0 : brass % groupe.length) : Math.min(reste, toBrass(bourseDe([h])));
    if (montant) auComptoir(e, opsSurUnMembre(h.c.id, [{ op: 'money', montant: { brass: signe * montant } }]), label);
    reste -= montant;
  });
}

