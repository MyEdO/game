import { afterEach, describe, expect, it } from 'vitest';
import { distinguerLesHomonymes, nomDe, nomDuCorps, poserLeNommeur, type Nommeur } from './nom';
import type { Combatant } from './types';

const gobelin = { id: 'g1', label: 'Gobelin' };
/** Un nom frappé par le minteur, sans nommeur posé : le `label`. */
const silhouette = nomDe({ id: 's1', label: 'Silhouette' });

describe('nomDe — le nom d’un combattant dans un texte du moteur (#4017)', () => {
  let pose: Nommeur | undefined;
  afterEach(() => { poserLeNommeur(pose); });

  it('sans nommeur, son `label`', () => {
    pose = poserLeNommeur(undefined);
    expect(nomDe(gobelin)).toBe('Gobelin');
  });

  it('nommeur posé, sa réponse pour l’id du combattant', () => {
    pose = poserLeNommeur((id) => (id === 'g1' ? silhouette : null));
    expect(nomDe(gobelin)).toBe('Silhouette');
  });

  it('nommeur qui rend `null`, son `label`', () => {
    pose = poserLeNommeur(() => null);
    expect(nomDe(gobelin)).toBe('Gobelin');
  });

  it('`poserLeNommeur` rend le nommeur précédent', () => {
    const premier: Nommeur = () => silhouette;
    pose = poserLeNommeur(premier);
    expect(poserLeNommeur(undefined)).toBe(premier);
    expect(poserLeNommeur(undefined)).toBeUndefined();
  });
});

describe('chaque corps d’un combat a son nom (MyEdO/game#7976)', () => {
  const corps = (...noms: string[]) => noms.map((label) => ({ label }) as Combatant);
  const nommes = (deja: Combatant[], arrivants: Combatant[]) => {
    distinguerLesHomonymes(deja, arrivants);
    return arrivants.map((c) => c.label);
  };

  it.each([
    ['ceux qui partagent un nom se numérotent tous, le seul de son nom reste tel quel', [], ['Gobelin', 'Loup', 'Gobelin'], ['Gobelin 1', 'Loup', 'Gobelin 2']],
    ['un nom que porte déjà un combattant prend la suite', ['Gobelin'], ['Gobelin'], ['Gobelin 2']],
    ['un renfort suit les numéros déjà pris', ['Gobelin 1', 'Gobelin 2'], ['Gobelin'], ['Gobelin 3']],
    ['un numéro gardé d’un combat passé ne se donne pas deux fois', [], ['Gobelin', 'Gobelin 1', 'Gobelin'], ['Gobelin 2', 'Gobelin 1', 'Gobelin 3']],
  ])('%s', (_cas, deja, arrivants, attendus) => {
    expect(nommes(corps(...deja), corps(...arrivants))).toEqual(attendus);
  });

  it('une fiche titrée au pluriel nomme son corps au singulier', () => {
    expect([nomDuCorps({ label: 'Gobelins', individu: 'Gobelin' }), nomDuCorps({ label: 'Ours' })]).toEqual(['Gobelin', 'Ours']);
  });
});
