/** Le jeu d'un hôte devient le geste d'édition par une seule porte (`gesteDuJeuDeLEdition`, MyEdO/game#6548) : un
 *  bouton qu'aucune zone ne porte se refuse en `validation`, le formulaire qui nomme la scène rend son geste, un
 *  identifiant déjà porté par une autre scène se refuse en `regle` ; une entité venue d'ailleurs se colle sur la case
 *  pointée, se refuse en `regle` de sa faute, ou sans case pointée sur la couche, du refus du bouton ; le terrain de
 *  l'édition se lit sous le catalogue de la session (MyEdO/game#6549). */
import { describe, expect, it } from 'vitest';
import { editer, emptyNarratif, emptyScene, entiteDeLaSelection, ouvrirLEdition, sceneEditee, type SceneEntity } from '../noyau/index';
import { t } from '../i18n';
import type { ProjetDEdition } from '../noyau/sceneEditLecture';
import { ErreurDeGeste } from './partie';
import { gesteDuJeuDeLEdition, jouerDansLEdition, terrainDeLEdition } from './editeur/gestes';
import { zonesDeLEditeur } from './editeur/vues';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest } from '../noyau/monde/sceneCatalogue.testkit';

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

  it('un familier posé en scène n’offre que les carrières de son espèce de naissance (ADE3 68 l.5)', () => {
    const s = jouerDansLEdition(editer(ouverte(), { geste: 'appui', point: { case: { x: 2, y: 1 }, f: { x: 2, y: 1 } } }), { edition: { geste: 'coller', entite: { id: 'f', kind: 'personnage', creature: { id: 'familier-de-sorts' }, pos: { x: 0, y: 0 } } } });
    const offertes = JSON.stringify(zonesDeLEditeur(s)).match(/"carriere\/ajouter\/[^"]+"/g);
    expect(offertes).toEqual(['"carriere/ajouter/familier-de-sorts"']);
  });

  it('ni Compétence ni Talent interdit à l’espèce du familier (`interditALEspece`)', () => {
    const offertes = (id: string) => {
      const posee = jouerDansLEdition(editer(ouverte(), { geste: 'appui', point: { case: { x: 2, y: 1 }, f: { x: 2, y: 1 } } }), { edition: { geste: 'coller', entite: { id: 'f', kind: 'personnage', creature: { id }, pos: { x: 0, y: 0 } } } });
      const zones = JSON.stringify(zonesDeLEditeur(editer(posee, { geste: 'entite', patch: { parcours: { carrieres: { sorcier: 4, pretre: 4 } } } })));
      return [/"carriere\/[^"]*\/langue\|magick"/, /"carriere\/[^"]*\/focalisation\|feu"/, /"carriere\/[^"]*\/talents\/[^"]*\/magie-mineure"/, /"carriere\/[^"]*\/talents\/[^"]*\/ame-pure"/].map((r) => r.test(zones));
    };
    expect(offertes('humain')).toEqual([true, true, true, true]);
    expect(offertes('familier-de-combat')).toEqual([false, false, false, false]);
    expect(offertes('familier-de-sorts')).toEqual([true, true, true, false]);
  });

  describe('une entité venue d’ailleurs à coller (#6549)', () => {
    const venue: SceneEntity = { id: 'pnj-garde', kind: 'personnage', label: 'Gardé', statblock: { type: 'statblock', label: 'Gardé', char: { M: 4 } }, pos: { x: 0, y: 0 } };
    /** L'édition ouverte, la case (2, 1) de la couche éditée pointée. */
    const pointee = () => editer(ouverte(), { geste: 'appui', point: { case: { x: 2, y: 1 }, f: { x: 2, y: 1 } } });

    it('se colle sur la case pointée, sous un id neuf', () => {
      const s = pointee();
      expect(gesteDuJeuDeLEdition(s, { edition: { geste: 'coller', entite: venue } })).toEqual({ geste: 'coller', entite: venue });
      const collee = jouerDansLEdition(s, { edition: { geste: 'coller', entite: venue } });
      const posee = entiteDeLaSelection(sceneEditee(collee), collee.sel);
      expect(posee).toMatchObject({ kind: 'personnage', statblock: venue.statblock, label: 'Gardé', pos: { x: 2, y: 1 } });
      expect(posee?.id).not.toBe(venue.id);
    });

    it('le ton seul garde le rayon du modèle dans l’inspecteur, puis revient au modèle', () => {
      const entite = { id: 'lampe', kind: 'prop', decor: { id: 'chandelier' }, pos: { x: 0, y: 0 }, light: { tone: { id: 'flamme-argentee' } } };
      const s = jouerDansLEdition(pointee(), { edition: { geste: 'coller', entite } });
      const inspecteur = zonesDeLEditeur(s)['editeur.inspecteur'];
      expect(inspecteur.find((el) => el.id === 'lumiere/rayon')).toMatchObject({ texte: t('ecran.editeur.lumiere.rayon', { m: 10 }) });
      const choix = inspecteur.find((el) => el.id === 'lumiere/ton');
      if (choix?.type !== 'liste') throw new Error('Choix du ton absent');
      const retour = jouerDansLEdition(s, choix.valeurs.find((b) => b.id === 'lumiere/ton/herite')!.jeu);
      expect(entiteDeLaSelection(sceneEditee(retour), retour.sel)?.light).toBeUndefined();
    });

    it('fautive, se refuse en règle de sa faute', () => {
      expect(refus(() => gesteDuJeuDeLEdition(pointee(), { edition: { geste: 'coller', entite: { ...venue, creature: { id: 'creature-absente' } } } })))
        .toEqual({ categorie: 'regle', message: expect.stringContaining('creature') });
    });

    it('sans case pointée sur la couche, se refuse en règle du refus du bouton', () => {
      expect(refus(() => gesteDuJeuDeLEdition(ouverte(), { edition: { geste: 'coller', entite: venue } })))
        .toEqual({ categorie: 'regle', message: t('ecran.editeur.coller.horsCouche') });
    });
  });

  it('le terrain de l’édition se lit sous le catalogue de la session (#6549)', () => {
    const cat = catalogueDeTest({ ...livreDe(catalogueAvec({})), 'props.json': [decorBoiteDeTest('abreuvoir', 1, 1, 3)] });
    const scene = { ...emptyScene('atelier', 4, 4, cat), entities: [{ id: 'caisse', kind: 'prop' as const, pos: { x: 1, y: 1 }, decor: { id: 'abreuvoir' } }] };
    const s = ouvrirLEdition({ scenes: [scene], narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false }, cat);
    const caisse = terrainDeLEdition(s).decors.find((d) => d.id === 'caisse')!;
    expect(Math.max(...caisse.faces!.flatMap((f) => f.sommets.map(([, , h]) => h))), 'la boîte de 3 m du catalogue de la session').toBe(3);
  });
});
