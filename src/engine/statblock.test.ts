/** `randomizeChars` : les Caractéristiques aléatoires d'un profil, selon le cœur de la partie. LDB 77 l.109 ;
 *  CRB 102 l.19 ; MyEdO/game#5748, MyEdO/game#5883 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { randomizeChars } from './statblock';
import type { Characteristics } from './types';
import { sourceDeLaGraine } from '../noyau/rollSeam';

const PROFIL: Characteristics = {
  'capacite-de-combat': 1, 'capacite-de-tir': 2, force: 3, endurance: 4, initiative: 5,
  agilite: 30, dexterite: 33, intelligence: 0, 'force-mentale': 40, sociabilite: 5,
};
const PLANCHER = 'creation-plancher-des-caracteristiques';
/** Les extrêmes que chaque Caractéristique du profil atteint sur 4 000 individus de la partie `composition`. */
function extremes(composition: Parameters<typeof composerLeJeu>[0]) {
  const cat = composerLeJeu(composition);
  const tirages = Array.from({ length: 4000 }, (_, i) => randomizeChars(PROFIL, `individu-de-la-fixture-${i}`, sourceDeLaGraine, cat));
  return (k: keyof Characteristics) => [Math.min(...tirages.map((t) => t[k])), Math.max(...tirages.map((t) => t[k]))];
}

describe('randomizeChars au cœur 4e (LDB 77 l.109, MyEdO/game#5748)', () => {
  const de = extremes({ regles: {} });

  it('une Caractéristique de 1 à 4 sort inchangée', () => {
    expect([de('capacite-de-combat'), de('capacite-de-tir'), de('force'), de('endurance')]).toEqual([[1, 1], [2, 2], [3, 3], [4, 4]]);
  });

  it('une Caractéristique de 5 suit 1d10', () => {
    expect(de('initiative')).toEqual([1, 10]);
  });

  it('une Caractéristique de 6 ou plus, ronde ou non, suit −10 + 2d10', () => {
    expect([de('agilite'), de('dexterite')]).toEqual([[22, 40], [25, 43]]);
  });

  it('une Caractéristique inexistante (0) ne se tire pas', () => {
    expect(de('intelligence')).toEqual([0, 0]);
  });
});

describe('randomizeChars au cœur 5e, sans clause du 5 (CRB 102 l.19, MyEdO/game#5883)', () => {
  it('toute Caractéristique suit −10 + 2d10, un total négatif ramené à 0', () => {
    const de = extremes({ regles: {}, coeur: '5e' });
    expect([de('capacite-de-combat'), de('initiative'), de('agilite')]).toEqual([[0, 11], [0, 15], [22, 40]]);
    expect(de('intelligence')).toEqual([0, 0]);
  });

  it('sans la règle maison du plancher, le total négatif reste', () => {
    const de = extremes({ regles: { [PLANCHER]: false }, coeur: '5e' });
    expect([de('capacite-de-combat'), de('initiative')]).toEqual([[-7, 11], [-3, 15]]);
  });
});

it('l’individu garde son tirage, un autre a le sien', () => {
  const cat = composerLeJeu({ regles: {} });
  const de = (id: string) => randomizeChars(PROFIL, id, sourceDeLaGraine, cat);
  expect(de('mule-1')).toEqual(de('mule-1'));
  expect(de('mule-1')).not.toEqual(de('mule-2'));
});
