/** Le jeu d'un hôte devient le geste d'édition par une seule porte (`gesteDuJeuDeLEdition`, MyEdO/game#6548) : un
 *  bouton qu'aucune zone ne porte se refuse en `validation`, le formulaire qui nomme la scène rend son geste, un
 *  identifiant déjà porté par une autre scène se refuse en `regle`. */
import { describe, expect, it } from 'vitest';
import { emptyNarratif, emptyScene, ouvrirLEdition } from '../noyau/index';
import type { ProjetDEdition } from '../noyau/sceneEditLecture';
import { ErreurDeGeste } from './partie';
import { gesteDuJeuDeLEdition } from './editeur';

/** L'édition de la scène `atelier`, à côté de la scène `autre`. */
const ouverte = () => ouvrirLEdition({ scenes: [emptyScene('atelier', 4, 4), emptyScene('autre', 4, 4)], narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false });

/** La catégorie et le message de l'erreur que lève `jouer`, `null` sans erreur. */
function refus(jouer: () => unknown): { categorie: string; message: string } | null {
  try {
    jouer();
    return null;
  } catch (e) {
    if (!(e instanceof ErreurDeGeste)) throw e;
    return { categorie: e.categorie, message: e.message };
  }
}

describe('le geste d’édition du jeu d’un hôte (`gesteDuJeuDeLEdition`, #6548)', () => {
  it('un bouton qu’aucune zone ne porte se refuse en validation', () => {
    expect(refus(() => gesteDuJeuDeLEdition(ouverte(), { edition: { geste: 'outil', outil: { mode: 'inconnu' } } }))?.categorie).toBe('validation');
  });

  it('le formulaire qui nomme la scène rend le geste qui la nomme', () => {
    expect(gesteDuJeuDeLEdition(ouverte(), { type: 'nommer', args: ['Relais'] })).toEqual({ geste: 'nommer', nom: 'Relais' });
  });

  it('identifier la scène d’un identifiant que porte une autre scène se refuse en règle, avec sa raison', () => {
    expect(refus(() => gesteDuJeuDeLEdition(ouverte(), { type: 'identifier', args: ['autre'] }))).toEqual({ categorie: 'regle', message: expect.stringContaining('autre') });
  });
});
