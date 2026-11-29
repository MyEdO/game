/**
 * La bourse de la compagnie dans les tests : posée par le chemin du jeu (`mouvoirLaBourse`, l'op `money` du noyau au
 * groupe), jamais écrite dans les objets d'un héros ; lue en CO.
 */
import { fromBrass, toBrass, PA_PER_CO } from '../noyau';
import type { Etat, Heros } from './etat';
import { bourseDe, enCouronnes, mouvoirLaBourse } from './outils';
import { gainDeLExpedition, herosDuGroupe } from './expedition';

/** Ce que portent ensemble les bourses des héros `groupe`, en CO. */
export const couronnes = (groupe: readonly Heros[]): number => toBrass(bourseDe(groupe)) / PA_PER_CO;

/** Porte à `co` CO ce que les bourses des héros `groupe` (la compagnie, par défaut) portent ensemble : l'écart se
 *  gagne par tête ou se paie, au comptoir du hameau. */
export function poserLaBourse(e: Etat, co: number, groupe: readonly Heros[] = e.roster): void {
  const ecart = toBrass(enCouronnes(co)) - toBrass(bourseDe(groupe));
  mouvoirLaBourse(e, groupe, fromBrass(Math.abs(ecart)), ecart > 0 ? 1 : -1);
}

/** Le gain de l'expédition en cours (`gainDeLExpedition`), en CO. */
export const gainEnCouronnes = (e: Etat): number => toBrass(gainDeLExpedition(e)) / PA_PER_CO;

/** Fait gagner `co` CO au groupe de l'expédition, par tête, au comptoir de sa destination. */
export function gagnerEnRoute(e: Etat, co: number): void {
  poserLaBourse(e, couronnes(herosDuGroupe(e)) + co, herosDuGroupe(e));
}
