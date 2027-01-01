/**
 * Un refus de la porte HORS schéma, dit à l'auteur (`refusDeLaPorteDuProjet`, `refusDeLaPorte.ts`) : contrat déclaré, le
 * terme du document d'un autre format sous le verbe du geste et la conséquence qu'il énonce s'il en a une ; toute autre
 * erreur remonte telle quelle.
 */
import { describe, it, expect } from 'vitest';
import { refusDeLaPorteDuProjet } from './refusDeLaPorte';
import { ProjetRefuse } from '../documentDeProjet';

const formeDisque = new ProjetRefuse('prose-non-materialisee', [], 'prose adressée');

describe('refusDeLaPorteDuProjet — cause hors schéma', () => {
  it('geste qui énonce sa conséquence : verbe, conséquence, puis le terme de l’autre format', () => {
    expect(refusDeLaPorteDuProjet(formeDisque, 'export'))
      .toBe('Export refusé : ce fichier ne pourrait plus être rouvert. Projet d’un autre format, ou mal formé.');
  });

  it('geste qui relit (sans conséquence) : le verbe, puis la cause en une phrase', () => {
    expect(refusDeLaPorteDuProjet(formeDisque, 'ouverture')).toBe('Ouverture refusée : projet d’un autre format, ou mal formé.');
  });

  it('une erreur qui n’est pas un refus de la porte remonte', () => {
    const autre = new TypeError('panne');
    expect(() => refusDeLaPorteDuProjet(autre, 'export')).toThrow(autre);
  });
});
