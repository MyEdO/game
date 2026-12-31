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
/** Les décors d'une planche du test : tous ensemble, ils tiennent un gigaoctet. #8108 */
const DECORS_PAR_PLANCHE = 50;
/** Les pions de la section `s` de la galerie. */
const pionsDe = (s: (typeof sections)[number]) => s.groupes.flatMap((g) => g.pions);

/** Les cartes de la planche des seuls `dePions` et `deDecors`, chacune par sa clé. */
function cartesDe(dePions: typeof sections, deDecors: typeof decors): Map<string, HTMLElement> {
  const racine = document.createElement('main');
  monterLaPlanche(racine, dePions, deDecors);
  return new Map([...racine.querySelectorAll<HTMLElement>('.carte-avant-apres')].map((c) => [c.dataset.cle!, c]));
}

/** L'avant de la carte `carte` de clé `cle` est la case de la `planche` qui porte cette clé, ou se dit absent. */
function jugerLAvant(carte: HTMLElement, cle: string, nom: 'pions' | 'decors'): void {
  const planche = AVANT[nom], i = planche.ids.indexOf(cle), c = carte.querySelector<HTMLElement>(`.case-d-avant.${nom}`)!;
  if (i < 0) expect(c.textContent, cle).toContain(AVANT.commit);
  else expect(c.style.backgroundPosition, cle).toBe(`${-(i % planche.colonnes) * planche.largeur}px ${-Math.floor(i / planche.colonnes) * planche.hauteur}px`);
}

describe('la planche avant/après des pions et des décors', () => {
  it.each(sections)('section $titre : une carte par pion sous sa clé, son avant découpé de la capture ou dit absent, son après s’il a une apparence', (s) => {
    const cartes = cartesDe([s], []);
    expect([...cartes.keys()]).toEqual(pionsDe(s).map((p) => `${s.id}:${p.id}`));
    for (const p of pionsDe(s)) {
      const cle = `${s.id}:${p.id}`, carte = cartes.get(cle)!;
      jugerLAvant(carte, cle, 'pions');
      expect(carte.querySelectorAll('.case-d-apres svg.figurine').length, p.id).toBe(p.apparence ? 1 : 0);
    }
  });

  it('décors : une carte par décor du catalogue sous sa clé, son avant découpé de la capture ou dit absent, son après sur sa case', () => {
    for (let k = 0; k < decors.length; k += DECORS_PAR_PLANCHE) {
      const lot = decors.slice(k, k + DECORS_PAR_PLANCHE), cartes = cartesDe([], lot);
      expect([...cartes.keys()]).toEqual(lot.map((d) => d.id));
      for (const [cle, carte] of cartes) {
        jugerLAvant(carte, cle, 'decors');
        expect(carte.querySelector('.case-d-apres svg.plateau-sol .case'), cle).not.toBeNull();
      }
    }
  });

  it('montre chaque décor de jour, à l’heure où commence une partie, et non dans la nuit de l’heure 0', () => {
    const jour = terrainDeLaScene({ ...arena({ id: 'jour', label: 'Jour', w: 1, h: 1 }), ambientLight: 'jour' }).palier;
    for (const d of decors) expect(d.terrain.palier, d.id).toBe(jour);
  });

  it('est une page du site', () => {
    expect(PAGES.map((p) => [p.dossier, p.construire])).toContainEqual(['pions-avant-apres', 'hotes/pions/avant-apres/construire.mjs']);
  });
});
