// @vitest-environment jsdom
// MyEdO/game#6435
import { describe, expect, it } from 'vitest';
import { careers, creatures, planDeBestiaire, raceAppearance } from '../../src/data';
import { sectionsDeLaGalerie } from '../../src/hote/galerieDesPions';
import { PAGES } from '../../scripts/web/accueil/accueil';
import { monterLaGalerie } from './galerie';

const sections = sectionsDeLaGalerie();
const racine = document.createElement('main');
monterLaGalerie(racine, sections);

/** Les ids des cartes de la section `id` qui portent une figurine. */
const avecFigurine = (id: string) => [...racine.querySelectorAll(`[data-section="${id}"] .pion-de-galerie`)]
  .filter((carte) => carte.querySelectorAll('svg.figurine').length === 2)
  .map((carte) => carte.querySelector('code')!.textContent);

describe('la galerie des pions', () => {
  it('montre chaque race de rendu en homme et en femme', () => {
    expect(avecFigurine('races')).toEqual(raceAppearance.flatMap((r) => [`${r.id}-homme`, `${r.id}-femme`]));
  });

  it('montre chaque carrière sur un humain', () => {
    expect(avecFigurine('carrieres').sort()).toEqual(careers.map((c) => c.id).sort());
  });

  it('montre chaque espèce du plan qui a une créature', () => {
    const especesACreature = planDeBestiaire.filter((e) => creatures.some((c) => c.appearance?.species === e.id)).map((e) => e.id);
    expect(avecFigurine('especes').sort()).toEqual(especesACreature.sort());
  });

  it('filtre ses cartes par libellé ou id', () => {
    const champ = racine.querySelector<HTMLInputElement>('[data-recherche]')!;
    const cherche = careers[0].id;
    champ.value = cherche.toUpperCase();
    champ.dispatchEvent(new Event('input'));
    const visibles = [...racine.querySelectorAll<HTMLElement>('.pion-de-galerie:not([hidden])')];
    expect(visibles.map((c) => c.querySelector('code')!.textContent)).toContain(cherche);
    expect(visibles.every((c) => c.dataset.cherche!.includes(cherche))).toBe(true);
    expect(visibles.length).toBeLessThan(racine.querySelectorAll('.pion-de-galerie').length);
  });

  it('se publie au site des pages', () => {
    expect(PAGES).toContainEqual(expect.objectContaining({ dossier: 'pions', construire: 'hotes/pions/galerie/construire.mjs' }));
  });
});
