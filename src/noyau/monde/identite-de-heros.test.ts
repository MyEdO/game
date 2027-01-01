/**
 * UN HÉROS ADVERSE RESTE UN PERSONNAGE (#5252, arbitrage du 2026-11-29 au ticket) : l'identité de héros (`estUnHeros`) ne
 * lit pas le camp. Un héros entré en camp ennemi suit les règles de Personnage et échappe à la Mort Subite ; une créature
 * apparue de sa fiche, un allié à fiche, une structure de siège, une coque de trajet, une armée de bataille de masse ne
 * sont pas des héros, et l'allié à fiche du groupe échappe aussi à la Mort Subite.
 * LDB 18 l.46 ; LDB 17 l.9
 */
import { describe, it, expect } from 'vitest';
import { estUnHeros, followsCharacterRules } from '../../engine/relations';
import { usesSuddenDeath } from '../../engine/poseDesEtats';
import { entreeEnRencontre } from '../../engine/persistence';
import { inanimateCombatant } from '../../engine/inanimate';
import { spawnEnemy } from './spawn';
import { heros } from '../herosDeRencontre.testkit';
import type { BodyShape, Combatant } from '../../engine/types';
import { sourceDeLaGraine } from '../rollSeam';

/** Un héros entré dans la rencontre en camp ennemi, comme l'entrée d'un membre adverse (`lancerLeCombat`). */
const herosAdverse = (): Combatant => ({ ...entreeEnRencontre(heros('c1', 40, []), []), camp: 'ennemis' });

/** Ce que l'identité gouverne : héros, Personnage, Mort Subite. */
const identite = (c: Combatant) => ({ heros: estUnHeros(c), personnage: followsCharacterRules(c), mortSubite: usesSuddenDeath(c) });

describe('#5252 — l’identité de héros ne suit pas le camp', () => {
  it('un héros entré en camp ennemi est un Personnage, sans Mort Subite', () => {
    expect(identite(herosAdverse())).toEqual({ heros: true, personnage: true, mortSubite: false });
  });

  it('une créature apparue de sa fiche n’est pas un héros et reste sujette à la Mort Subite', () => {
    const creature = spawnEnemy({ statblock: { type: 'statblock', char: {}, label: 'Brigand' } }, 'e1', { x: 0, y: 0 }, sourceDeLaGraine);
    expect(identite(creature)).toEqual({ heros: false, personnage: false, mortSubite: true });
  });

  it('un allié à fiche du groupe n’est pas un héros et échappe à la Mort Subite', () => {
    const allie = { ...spawnEnemy({ statblock: { type: 'statblock', char: {}, label: 'Mercenaire' } }, 'a1', { x: 0, y: 0 }, sourceDeLaGraine), camp: 'groupe' as const };
    expect(identite(allie)).toEqual({ heros: false, personnage: false, mortSubite: false });
  });

  it('une structure de siège, une coque, une armée ne sont pas des héros', () => {
    const objet = (bodyShape: BodyShape, inert?: true): Combatant =>
      inanimateCombatant({ id: `objet-${bodyShape}`, label: bodyShape, refId: bodyShape, bodyShape, hull: { e: 30, woundsB: 10 }, ...(inert ? { inert } : {}) });
    const objets = [objet('structure'), objet('vehicule'), objet('army', true)];
    expect(objets.map(identite)).toEqual(objets.map(() => ({ heros: false, personnage: false, mortSubite: false })));
  });
});
