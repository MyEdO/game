// @vitest-environment jsdom
// MyEdO/game#6428
import { describe, expect, it } from 'vitest';
import { decorsDeLaGalerie, sectionsDeLaGalerie } from '../../src/hote/galerieDesPions';
import { terrainDeLaScene } from '../../src/hote/projection';
import { arena } from '../../src/noyau/index';
import { PAGES } from '../../scripts/web/accueil/accueil';
import AVANT from './avant-apres/avant/index.json';
import { monterLaPlanche } from './avantApres';

const sections = sectionsDeLaGalerie();
const decors = decorsDeLaGalerie();
const racine = document.createElement('main');
monterLaPlanche(racine, sections, decors);

/** Les cartes de la section `id`, chacune par sa clé. */
const cartes = (id: string) => [...racine.querySelectorAll<HTMLElement>(`[data-section="${id}"] .carte-avant-apres`)];

describe('la planche avant/après des pions et des décors', () => {
  it('montre une carte par pion de chaque section de la galerie, par décor du catalogue, sous sa clé', () => {
    for (const s of sections) expect(cartes(s.id).map((c) => c.dataset.cle)).toEqual(s.groupes.flatMap((g) => g.pions.map((p) => `${s.id}:${p.id}`)));
    expect(cartes('decors').map((c) => c.dataset.cle)).toEqual(decors.map((d) => d.id));
  });

  it('dessine l’après de chaque pion qui a une apparence, et de chaque décor sur sa case', () => {
    for (const s of sections) {
      const parCle = new Map(cartes(s.id).map((c) => [c.dataset.cle, c]));
      for (const p of s.groupes.flatMap((g) => g.pions)) expect(parCle.get(`${s.id}:${p.id}`)!.querySelectorAll('.case-d-apres svg.figurine').length, p.id).toBe(p.apparence ? 1 : 0);
    }
    for (const c of cartes('decors')) expect(c.querySelector('.case-d-apres svg.plateau-sol .case'), c.dataset.cle).not.toBeNull();
  });

  it('montre chaque décor de jour, à l’heure où commence une partie, et non dans la nuit de l’heure 0', () => {
    const jour = terrainDeLaScene({ ...arena({ id: 'jour', label: 'Jour', w: 1, h: 1 }), ambientLight: 'jour' }).palier;
    for (const d of decors) expect(d.terrain.palier, d.id).toBe(jour);
  });

  it('découpe l’avant de la case de la capture qui porte sa clé, et le dit absent sinon', () => {
    for (const [nom, planche] of [['pions', AVANT.pions], ['decors', AVANT.decors]] as const) {
      for (const c of [...racine.querySelectorAll<HTMLElement>(`.case-d-avant.${nom}`)]) {
        const cle = c.closest<HTMLElement>('[data-cle]')!.dataset.cle!;
        const i = planche.ids.indexOf(cle);
        if (i < 0) expect(c.textContent, cle).toContain(AVANT.commit);
        else expect(c.style.backgroundPosition, cle).toBe(`${-(i % planche.colonnes) * planche.largeur}px ${-Math.floor(i / planche.colonnes) * planche.hauteur}px`);
      }
    }
  });

  it('est une page du site', () => {
    expect(PAGES.map((p) => [p.dossier, p.construire])).toContainEqual(['pions-avant-apres', 'hotes/pions/avant-apres/construire.mjs']);
  });
});
