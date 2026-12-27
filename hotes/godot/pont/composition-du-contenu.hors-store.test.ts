/**
 * Le pont compose sous la composition du contenu que le jeu lui remet (#5232) : sans partie, son catalogue ; une partie
 * ouverte, le sien, qui garde les modifications du jeu quand une écriture confirmée du Compendium le recompose, et que
 * le Compendium sert, sous le cœur de règles de la partie (#6167).
 * Fixtures : une couleur modifiée par la composition du contenu, un Groupe supprimé au Compendium, un Groupe à variante
 * de cœur.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { suiteDe, table } from './pont.testkit';
import { remplacerLaBibliotheque } from '../../../src/hote/catalogue';
import { BIBLIOTHEQUE } from '../../../src/data/_racines-vivantes.generated';
import type { ZonesDuCompendium } from '../../../src/hote/compendium';
import {
  COULEUR_A_MODIFIER, GROUPE_A_MODIFIER, poserLaCouleurAModifier, poserLeGroupeAModifier, remettreLaDonnee, renommerLaCouleur,
} from '../../../src/hote/catalogue.testkit';
import type { cataloguesDeComposition } from '../../../src/noyau/index';
import { contenu as contenuDeTest } from '../../../src/scenes/fixtures/contenuDuCommun';
import paquetDeTest from '../../../src/scenes/fixtures/paquet-de-test.json';
import { paintHeight } from '../../../src/noyau/sceneEdit/murs';
import { buildScene } from '../../../src/noyau/mapSpec';
import type { CoteDeMarches } from '../../../src/noyau/monde/cotesDeMarches';
import type { Modifications } from '../../../src/data/schemas/catalogue/composition';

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
  }, 120_000);

  it('une partie ouverte sous le cœur 5e, le Compendium s’ouvre sous son catalogue (#6167)', () => {
    const id = 'groupe-a-variante-de-coeur';
    remplacerLaBibliotheque({
      ...BIBLIOTHEQUE,
      'weaponGroups.json': [
        ...(BIBLIOTHEQUE['weaponGroups.json'] as readonly unknown[]),
        { id, type: 'weaponGroups', label: 'Groupe du cœur 4e', kind: 'inventory', source: { book: 'livre-de-base', page: 1 }, variants: [{ when: { coeur: '5e' }, label: 'Groupe du cœur 5e' }] },
      ],
    });
    const { appel } = table();
    const nom = (): string => {
      const r = appel('compendium', { ouvrir: true, categorie: 'weaponGroups', id });
      expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true);
      return (r as unknown as { zones: ZonesDuCompendium }).zones['compendium.fiche'][0].nom;
    };
    expect(nom(), 'témoin : sans partie, le cœur 4e du jeu').toBe('Groupe du cœur 4e');
    suiteDe(appel('ouvrir', { graine: 7, coeur: '5e' }));
    expect(nom(), 'la partie ouverte sous le cœur 5e').toBe('Groupe du cœur 5e');
    appel('quitter');
  });

  it('les côtés de la même volée d’édition portent le kit du catalogue de chaque pont', () => {
    const kitsDeLEdition = (modifications: Modifications) => {
      const { appel, catalogue } = table(undefined, null, { ...contenuDeTest, composition: { regles: {}, modifications } });
      let scene = buildScene({ id: 'volee', label: 'Volée', size: [6, 6], terrain: 'plancher' }, catalogue);
      for (const [y, h] of [[0, 3], [1, 3], [2, 2], [3, 1]] as const) scene = paintHeight(scene, { x: 2, y }, h, 1);
      const ouverte = appel('editer', { ouvrir: paquetDeTest.id, projet: JSON.stringify({ ...paquetDeTest, scenes: [scene, ...paquetDeTest.scenes] }) });
      expect(ouverte.ok, JSON.stringify(ouverte).slice(0, 600)).toBe(true);
      const cotes = (ouverte as unknown as { cotesDeMarches: CoteDeMarches[] }).cotesDeMarches;
      expect(cotes.length).toBeGreaterThan(0);
      return new Set(cotes.map((c) => c.famille));
    };
    expect(kitsDeLEdition({})).toEqual(new Set(['bois']));
    expect(kitsDeLEdition({ terrains: { plancher: { kitDEscalier: 'pierre' } } })).toEqual(new Set(['pierre']));
    expect(kitsDeLEdition({})).toEqual(new Set(['bois']));
  });
});
