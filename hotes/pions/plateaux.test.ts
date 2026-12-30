// MyEdO/game#6458 : sous Node, pour lire les paquets par `lireLesPaquets` ; la page se monte dans un document jsdom.
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { PAGES } from '../../scripts/web/accueil/accueil';
import { plateauxDesProjets } from '../../src/hote/plateauxDesProjets';
import { DOSSIER_DES_IMAGES, imagesDesPlateaux, monterLesPlateaux } from './plateaux';
import { lireLesPaquets } from '../../scripts/source/projetLivre.mjs';

const paquets = lireLesPaquets();
const projets = plateauxDesProjets(paquets);

const { window } = new JSDOM();

/** La page montée, en mode « désigner » si `designer` est donné. */
function monter(designer?: Parameters<typeof monterLesPlateaux>[2]) {
  const racine = window.document.createElement('main');
  monterLesPlateaux(racine, projets, designer);
  return racine;
}

describe('la page des plateaux de combat', () => {
  const racine = monter();

  it('lit chaque paquet de projet sur disque', () => {
    expect(paquets.length).toBeGreaterThan(0);
    expect(projets.map((p) => p.id)).toEqual(paquets.map((p) => p.paquet.id));
  });

  const images = new Map(imagesDesPlateaux(projets).map((i) => [`../${DOSSIER_DES_IMAGES}/${i.fichier}`, i.dessiner]));

  it('montre chaque scène de chaque paquet sur sa carte, à l’image de son plateau que le site fabrique, chargée quand elle paraît', () => {
    for (const { fichier, paquet } of paquets) {
      const ids = paquet.scenes.map((s) => (s as { id: string }).id);
      const cartes = [...racine.querySelectorAll<HTMLElement>(`[data-projet="${paquet.id as string}"] .plateau-de-projet`)];
      expect(cartes.map((c) => c.dataset.scene), fichier).toEqual(ids);
      for (const c of cartes) {
        const vue = c.querySelector('img')!;
        expect(images.has(vue.getAttribute('src')!), c.dataset.scene).toBe(true);
        expect(vue.getAttribute('loading')).toBe('lazy');
      }
    }
    expect(images.size).toBe(racine.querySelectorAll('img').length);
  });

  it.each(projets.map((p) => [p.id, p.plateaux] as const))('dessine les plateaux de %s : tous ceux sans maison, et le premier d’une ville', (projet, plateaux) => {
    const ville = plateaux.find((s) => s.scene.emprises?.length);
    for (const { scene } of plateaux.filter((s) => s === ville || !s.scene.emprises?.length)) {
      expect(images.get(`../${DOSSIER_DES_IMAGES}/${projet}--${scene.id}.jpg`)!(), scene.id).toMatch(/^<svg xmlns=/);
    }
  });

  it('n’aligne aucun plateau dessiné : une page n’en porte que les images', () => {
    expect(racine.querySelectorAll('svg.plateau-sol, .case')).toHaveLength(0);
  });

  it('filtre ses cartes par libellé ou id', () => {
    const champ = racine.querySelector<HTMLInputElement>('[data-recherche]')!;
    const cherche = projets[0].plateaux[0].scene.id;
    champ.value = cherche.toUpperCase();
    champ.dispatchEvent(new window.Event('input'));
    const visibles = [...racine.querySelectorAll<HTMLElement>('.plateau-de-projet:not([hidden])')];
    expect(visibles.map((c) => c.dataset.scene)).toContain(cherche);
    expect(visibles.every((c) => c.dataset.cherche!.includes(cherche))).toBe(true);
    expect(visibles.length).toBeLessThan(racine.querySelectorAll('.plateau-de-projet').length);
    const montres = [...racine.querySelectorAll<HTMLElement>('.projet-des-plateaux:not([hidden])')];
    expect(montres.map((p) => Number(p.querySelector('.rub > *')!.textContent)), 'un projet sans carte se cache, le compte est celui des cartes montrées')
      .toEqual(montres.map((p) => p.querySelectorAll('.plateau-de-projet:not([hidden])').length));
    expect([montres.every((p) => p.querySelector('.plateau-de-projet:not([hidden])')), racine.querySelector<HTMLElement>('[data-aucun]')!.hidden]).toEqual([true, true]);
    champ.value = 'xyzzy';
    champ.dispatchEvent(new window.Event('input'));
    expect([racine.querySelectorAll('.projet-des-plateaux:not([hidden])').length, racine.querySelector<HTMLElement>('[data-aucun]')!.hidden]).toEqual([0, false]);
  });

  it('sans mode « désigner », aucune carte n’offre « Choisir » ; en mode « désigner », chacune passe son plateau à la page', () => {
    expect(racine.querySelectorAll('[data-designer]')).toHaveLength(0);
    const designes: string[] = [];
    const designante = monter((p) => designes.push(p.scene.id));
    const cartes = [...designante.querySelectorAll<HTMLElement>('.plateau-de-projet')];
    const nus = projets.flatMap((p) => p.plateaux).filter(({ scene: { layers } }) => layers.length === 1 && new Set(layers[0].tiles).size === 1);
    expect(nus.length, 'des étapes sans terrain').toBeGreaterThan(0);
    expect(cartes).toHaveLength(projets.flatMap((p) => p.plateaux).length - nus.length);
    expect(cartes.every((c) => c.matches('[data-designer]') && c.querySelector('button')!.textContent === 'Choisir')).toBe(true);
    expect(designante.textContent).not.toMatch(/Routes|Lieux/);
    expect([designante.querySelector('code'), designante.querySelector<HTMLInputElement>('[data-recherche]')!.placeholder]).toEqual([null, 'un marché, une cave, un pont…']);
    const visee = cartes[cartes.length - 1];
    visee.querySelector('figcaption b')!.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(designes).toEqual([visee.dataset.scene]);
  });

  it('se publie au site des pages', () => {
    expect(PAGES).toContainEqual(expect.objectContaining({ dossier: 'plateaux', construire: 'hotes/pions/plateaux/construire.mjs' }));
  });
});
