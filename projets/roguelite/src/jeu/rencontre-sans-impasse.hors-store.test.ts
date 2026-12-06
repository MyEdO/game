import { beforeAll, describe, expect, it } from 'vitest';
import { poserLesReglesDuRoguelite } from '../noyau';
import { avancerEnAuto, DESTINATIONS, nouvellePartie, partir } from './index';

beforeAll(() => poserLesReglesDuRoguelite());

const LOUP_FUNESTE = DESTINATIONS.find((d) => d.id === 'reikwald')!.boss;

/** La partie de la graine `graine`, partie au Reikwald avec ses quatre premiers héros, sa première salle remplacée par
 *  un combat contre `ennemis`. */
function devantLeCombat(graine: number, ennemis: readonly string[]) {
  const e = nouvellePartie(graine);
  expect(partir(e, 'reikwald', e.roster.slice(0, 4).map((h) => h.c.id))).toBeNull();
  e.modifierContenu((c) => { c.expedition!.salles[0] = { type: 'combat', ennemis: [...ennemis], faite: false }; });
  return e;
}

describe('une rencontre se joue jusqu’à son issue (#5590)', () => {
  // Graine 127 : la défense d'un maillon de balayage s'ouvre derrière la Déroute que le coup primaire a poussée.
  it('graine 127, le Loup funeste : victoire ou défaite, jamais l’impasse ; aucune fenêtre ne tient la main ensuite', () => {
    const e = devantLeCombat(127, LOUP_FUNESTE);
    try {
      const recit = avancerEnAuto(e)!;
      expect(['victoire', 'defaite'], recit.titre).toContain(recit.combat?.issue);
      expect(recit.franchie, 'la salle franchie par la seule victoire').toBe(recit.combat?.issue === 'victoire' ? true : undefined);
      expect([e.etat.pendingCascade, e.etat.suspendedCascades], 'aucune séquence ne survit au combat').toEqual([null, []]);
    } finally { e.session.partie.fermer(); }
  });

  it('la victoire franchit la salle, et son récit le dit', () => {
    const e = devantLeCombat(1, ['snotling']);
    try {
      const recit = avancerEnAuto(e)!;
      expect([recit.combat?.issue, recit.franchie]).toEqual(['victoire', true]);
    } finally { e.session.partie.fermer(); }
  });
});
