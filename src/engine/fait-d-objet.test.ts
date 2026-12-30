/**
 * CONTRAT DU FAIT `objet` (#4574) : la pièce d'armure à sa Localisation s'use ou se brise, jamais ne se lâche ; l'objet
 * tenu porte son id et son nom de naissance. LDB 63 l.19, l.21 ; LDB 62 l.280
 */
import { describe, expect, it } from 'vitest';
import { faitDObjet, type FaitDObjet } from './faits';
import { fixtureText } from '../i18n/fixtureText';

const cible = { id: 'h', camp: 'groupe' } as const;

/** La forme du fait : l'objet tenu admet toute issue, la pièce d'armure ni le lâcher ni une issue sans changement. */
const temoinsDuFaitDObjet: FaitDObjet[] = [
  faitDObjet(cible, { id: 'epee', nom: fixtureText('Épée') }, 'lachee'),
  faitDObjet(cible, { armure: 'corps' }, 'brisee'),
  // @ts-expect-error — une pièce d'armure lâchée
  faitDObjet(cible, { armure: 'corps' }, 'lachee'),
  // @ts-expect-error — une pièce d'armure sans changement
  { genre: 'objet', cible: 'h', camp: 'groupe', objet: { armure: 'corps' }, valeur: 0, issue: 'intacte' },
];
void temoinsDuFaitDObjet;

describe('le fait `objet`', () => {
  it('la pièce d’armure porte la silhouette de sa cible, qui nomme sa Localisation ; l’objet tenu n’en porte aucune', () => {
    const loup = { id: 'l', camp: 'ennemis', bodyShape: 'quadrupede' } as const;
    expect([faitDObjet(loup, { armure: 'brasG' }, 'usee'), faitDObjet(loup, { id: 'croc', nom: fixtureText('Croc') }, 'lachee')]).toEqual([
      { genre: 'objet', cible: 'l', camp: 'ennemis', objet: { armure: 'brasG' }, forme: 'quadrupede', valeur: -1, issue: 'usee' },
      { genre: 'objet', cible: 'l', camp: 'ennemis', objet: { id: 'croc', nom: 'Croc' }, valeur: 0, issue: 'lachee' },
    ]);
  });

  it('rend −1 pour un point perdu ou l’objet brisé, 0 sinon', () => {
    expect([faitDObjet(cible, { armure: 'tete' }, 'usee'), faitDObjet(cible, { id: 'epee', nom: fixtureText('Épée') }, 'sauvee')]).toEqual([
      { genre: 'objet', cible: 'h', camp: 'groupe', objet: { armure: 'tete' }, valeur: -1, issue: 'usee' },
      { genre: 'objet', cible: 'h', camp: 'groupe', objet: { id: 'epee', nom: 'Épée' }, valeur: 0, issue: 'sauvee' },
    ]);
  });
});
