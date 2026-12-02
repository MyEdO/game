/**
 * Le pont compose sous la composition du contenu que le jeu lui remet (#5232) : sans partie, son catalogue ; une partie
 * ouverte, le sien, qui garde les modifications du jeu quand une écriture confirmée du Compendium le recompose.
 * Fixtures : une couleur modifiée par la composition du contenu, un Groupe supprimé au Compendium.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { suiteDe, table } from './pont.testkit';
import {
  COULEUR_A_MODIFIER, GROUPE_A_MODIFIER, poserLaCouleurAModifier, poserLeGroupeAModifier, remettreLaDonnee, renommerLaCouleur,
} from '../../../src/hote/catalogue.testkit';
import type { cataloguesDeComposition } from '../../../src/noyau/index';
import { contenu as contenuDeTest } from '../../../src/scenes/fixtures/contenuDuCommun';

afterEach(remettreLaDonnee);

type Appel = ReturnType<typeof table>['appel'];

/** Le libellé de la couleur de fixture au nuancier que sert le pont (`catalogues`). */
const couleurDe = (appel: Appel): string | undefined =>
  (appel('catalogues') as unknown as ReturnType<typeof cataloguesDeComposition>).nuancier.find((c) => c.id === COULEUR_A_MODIFIER)?.label;

/** Le Groupe de fixture supprimé au Compendium, l'écriture confirmée au dépôt. */
function supprimerLeGroupe(appel: Appel): void {
  expect(appel('compendium', { ouvrir: true, categorie: 'weaponGroups', id: GROUPE_A_MODIFIER }).ok).toBe(true);
  expect(appel('compendium', { compendium: { geste: 'modifier' } }).ok).toBe(true);
  const r = appel('compendium', { compendium: { geste: 'supprimer' } });
  expect(r, JSON.stringify(r).slice(0, 400)).toMatchObject({ ok: true, donnees: { fichier: 'weaponGroups.json' } });
  expect(appel('compendium', { compendium: { geste: 'enregistrement', reussi: true } }).ok).toBe(true);
}

describe('le pont sous la composition du contenu du jeu', () => {
  it('sans partie, puis la partie ouverte et recomposée par une écriture du Compendium, la couleur reste modifiée', () => {
    poserLeGroupeAModifier();
    poserLaCouleurAModifier();
    const { appel } = table(undefined, null, { ...contenuDeTest, composition: { regles: {}, modifications: renommerLaCouleur('Couleur renommée') } });
    expect(couleurDe(appel), 'sans partie').toBe('Couleur renommée');
    suiteDe(appel('ouvrir', { graine: 7 }));
    expect(couleurDe(appel), 'la partie ouverte').toBe('Couleur renommée');
    supprimerLeGroupe(appel);
    expect(couleurDe(appel), 'la partie recomposée après l’écriture du Compendium').toBe('Couleur renommée');
    appel('quitter');
  });
});
