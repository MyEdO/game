import { relireLaPartie } from './partie.testkit';
import { expect } from 'vitest';
import {
  avancer,
  herosDuGroupe,
  nouvellePartie,
  partir,
  recrue,
  PROFILS,
  type PartieDuRoguelite,
  type RecitDeSalle,
  type Salle,
  type TypeDeSalle,
  type Coeur,
} from './index';

/** Une partie à la graine `graine`, sous le cœur `coeur` (absent : celui du jeu), partie au Reikwald avec ses `renforts`
 *  (carrières du roster), ses premières salles remplacées par `premieres`, puis rechargée (aller-retour JSON, comme
 *  `sauver` et `charger`) ; aucune salle n'est encore ouverte. */
export function enRoute(graine: number, premieres: Salle[], renforts: string[] = [], coeur?: Coeur): PartieDuRoguelite {
  const e = nouvellePartie(graine, coeur);
  const titulaires = e.roster.slice(0, 4 - renforts.length);
  const venus = renforts.map((id) => recrue(e, PROFILS.find((p) => p.id === id)!));
  expect(partir(e, 'reikwald', [...titulaires, ...venus].map((h) => h.c.id))).toBeNull();
  e.modifierContenu((contenu) => { contenu.expedition!.salles.splice(0, premieres.length, ...premieres); });
  return relireLaPartie(e);
}

/** `enRoute` avec une première salle du type `type`, posée comme `partir` pose une salle à choix, ouverte par
 *  `avancer`. */
export function devant(type: TypeDeSalle, graine: number, renforts: string[] = [], coeur?: Coeur): PartieDuRoguelite {
  const e = enRoute(graine, [{ type, ennemis: [], faite: false }], renforts, coeur);
  expect(avancer(e)).toBeNull();
  return e;
}

/** Le récit d'une action jouée ; un refus fait échouer le test. */
export const recit = <R extends RecitDeSalle>(r: R | string): R => { if (typeof r === 'string') throw new Error(r); return r; };

/** Les Blessures courantes de chaque héros du groupe, par id. */
export const blessures = (e: PartieDuRoguelite) => new Map(herosDuGroupe(e).map((h) => [h.c.id, h.c.wounds.current]));
