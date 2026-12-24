// @vitest-environment jsdom
// MyEdO/game#6435
import { describe, expect, it } from 'vitest';
import { careers, creatures, planDeBestiaire, raceAppearance } from '../../src/data';
import { sectionsDeLaGalerie, type PionDeLaGalerie } from '../../src/hote/galerieDesPions';
import { PAGES } from '../../scripts/web/accueil/accueil';
import { galerie, monterLaGalerie } from './galerie';

const sections = sectionsDeLaGalerie();
const racine = document.createElement('main');
monterLaGalerie(racine, sections);

/** Les ids des cartes de la section `id` qui portent une figurine. */
const avecFigurine = (id: string) => [...racine.querySelectorAll(`[data-section="${id}"] .pion-de-galerie`)]
  .filter((carte) => carte.querySelectorAll('svg.figurine').length === 2)
  .map((carte) => carte.querySelector('code')!.textContent);

describe('la galerie des pions', () => {
  it('montre chaque race de rendu en homme et en femme, puis en soldat', () => {
    expect(avecFigurine('races')).toEqual([...raceAppearance.flatMap((r) => [`${r.id}-homme`, `${r.id}-femme`]), ...raceAppearance.map((r) => `${r.id}-soldat`)]);
  });

  it('montre chaque carrière sur un humain', () => {
    expect(avecFigurine('carrieres').sort()).toEqual(careers.map((c) => c.id).sort());
  });

  it('montre chaque espèce du plan qui a une créature', () => {
    const especesACreature = planDeBestiaire.filter((e) => creatures.some((c) => c.appearance?.species === e.id)).map((e) => e.id);
    expect(avecFigurine('especes').sort()).toEqual(especesACreature.sort());
  });

  it('réserve à chaque figurine la case de son emprise, à son échelle, et garde son cadre à une figurine d’échelle 1', () => {
    const pionA = (id: string, echelle: number): PionDeLaGalerie => ({
      id, libelle: id,
      apparence: { camp: 'ennemi', portee: { portees: [], rapport: [], sex: 'M', facteurs: { sl: 1, st: 1, legs: 1, arms: 1, head: 1 } }, forme: { echelle } },
    });
    const page = document.createElement('main');
    page.innerHTML = galerie([{ id: 'especes', titre: 'Espèces', camp: 'ennemi', groupes: [{ titre: 'Tailles', pions: [pionA('grand', 2.5), pionA('commun', 1)] }] }]);
    const cases = (id: string) => [...page.querySelectorAll<HTMLElement>(`[data-cherche="${id} ${id}"] .pose`)]
      .map((pose) => ({ s: Number(pose.style.getPropertyValue('--s')), l: Number(pose.style.getPropertyValue('--l')), h: Number(pose.style.getPropertyValue('--h')) }));
    const [grand, commun] = [cases('grand'), cases('commun')];
    expect(grand).toHaveLength(2);
    expect(grand.every(({ l, h }) => l === 250 && h > 150)).toBe(true);
    expect(commun.map(({ s }) => s)).toEqual(grand.map(({ s }) => s));
    expect(commun.every(({ l, h }) => l === 100 && h === 150)).toBe(true);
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
