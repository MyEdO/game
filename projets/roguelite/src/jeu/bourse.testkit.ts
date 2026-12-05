/**
 * La bourse de la compagnie dans les tests : posée par le chemin du jeu (`mouvoirLaBourse`, l'op `money` du noyau au
 * groupe), jamais écrite dans les objets d'un héros ; lue en CO.
 */
import { fromBrass, toBrass, PA_PER_CO, opsSurUnMembre, TROPHEE } from '../noyau';
import type { PartieDuRoguelite, Heros } from './etat';
import { auComptoir, bourseDe, enCouronnes, mouvoirLaBourse } from './outils';
import { gainDeLExpedition, herosDuGroupe } from './expedition';

/** Ce que portent ensemble les bourses des héros `groupe`, en CO. */
export const couronnes = (groupe: readonly Heros[]): number => toBrass(bourseDe(groupe)) / PA_PER_CO;

/** Porte à `co` CO ce que les bourses des héros `groupe` (la compagnie, par défaut) portent ensemble : l'écart se
 *  gagne par tête ou se paie, au comptoir du hameau. */
export function poserLaBourse(e: PartieDuRoguelite, co: number, groupe: readonly Heros[] = e.roster): void {
  const ecart = toBrass(enCouronnes(co)) - toBrass(bourseDe(groupe));
  mouvoirLaBourse(e, groupe, fromBrass(Math.abs(ecart)), ecart > 0 ? 1 : -1);
}

/** Le gain de l'expédition en cours (`gainDeLExpedition`), en CO. */
export const gainEnCouronnes = (e: PartieDuRoguelite): number => toBrass(gainDeLExpedition(e)) / PA_PER_CO;

/** Fait gagner `co` CO au groupe de l'expédition, par tête. */
export function gagnerEnRoute(e: PartieDuRoguelite, co: number): void {
  poserLaBourse(e, couronnes(herosDuGroupe(e)) + co, herosDuGroupe(e));
}

/** Pose le nombre de trophées des scénarios de test par le même comptoir que le jeu. */
export function poserLesTrophees(e: PartieDuRoguelite, nombre: number): void {
  const delta = nombre - e.trophees;
  if (delta > 0) auComptoir(e, opsSurUnMembre(e.roster[0].c.id, [{ op: 'giveTrapping', objet: { id: TROPHEE }, count: delta }]));
  if (delta < 0) auComptoir(e, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'payerEnObjets', objet: { id: TROPHEE }, count: -delta, portee: 'compagnie' }] } });
}
