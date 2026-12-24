// @vitest-environment jsdom
/** Le volet « Intérieur » de l'Atelier des villes (#7260) : pièces, porte et escalier d'une maison sans bâtiment, tracés
 *  aux coordonnées du plan, écrits au relevé, et ce que le plan en dit. */
import { beforeEach, describe, expect, it } from 'vitest';
import { monterLInterieur, VOLET_DE_L_INTERIEUR } from '../../../hotes/pions/atelierInterieur';
import type { Batiment, Emprise } from '../../../hotes/pions/documentEmprises';
import { dessinsDeLaPage } from '../../../hotes/pions/page';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { formulaire, trace } from '../atelier';

const catalogue = catalogueDuProcessus();
const repere = { origineDuReleve: { x: 100, z: 200 }, metresPerTile: 2 };
/** Une maison de 8 m sur 6, de deux niveaux, sa porte au milieu du côté bas ; en cases du plan. */
const angles = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }];
const tracee = trace.creerEmprise('maison', angles, repere, formulaire.empriseNeuve(catalogue));
const maison = {
  ...tracee, batisseur: { ...tracee.batisseur!, floors: 2, story: 3, h: 6.2 },
  ajouts: [{ type: 'porteDeFacade', modele: 'cintree', cote: 2, x: 0, largeur: 1, hauteur: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' }],
} as Emprise;

function monte() {
  document.body.innerHTML = `<div id="cadre">${VOLET_DE_L_INTERIEUR((id, texte) => `<button data-outil="${id}">${texte}</button>`)}</div>`;
  const cadre = document.querySelector<HTMLElement>('#cadre')!;
  let batiments: Batiment[] = [];
  const interieur = monterLInterieur({
    cadre, repere, catalogue, trace, formulaire,
    dessins: dessinsDeLaPage(() => { throw new Error('aucun combattant'); }),
    emprises: () => [maison], batiments: () => batiments,
    ecrire: (b, suite) => {
      const refus = suite && interieur.refus(suite, [maison]);
      if (refus) throw new Error(refus);
      batiments = [...batiments.filter((x) => x !== b), ...(suite ? [suite] : [])];
    },
    rafraichir: () => interieur.montrer(maison, false), tenter: (action) => action(),
  });
  cadre.querySelector<HTMLDetailsElement>('[data-interieur]')!.open = true;
  interieur.montrer(maison, false);
  const textes = (selecteur: string) => [...cadre.querySelectorAll(selecteur)].map((li) => li.textContent);
  return { cadre, interieur, batiments: () => batiments, revoir: () => interieur.montrer(maison, false), signalements: () => textes('[data-signalements] li'), dedans: () => textes('[data-dedans] li') };
}

describe('volet « Intérieur » de l’Atelier des villes', () => {
  let m: ReturnType<typeof monte>;
  beforeEach(() => { m = monte(); });
  /** La porte de la rue donne dans la pièce de gauche. */
  const deuxPieces = () => {
    m.interieur.terminer('piece', [angles[0], { x: 2.5, y: 0 }, { x: 2.5, y: 3 }, angles[3]]);
    m.interieur.terminer('piece', [{ x: 2.5, y: 0 }, angles[1], angles[2], { x: 2.5, y: 3 }]);
  };

  it('une maison sans bâtiment montre l’escalier calculé, que « Reprendre » écrit', () => {
    expect(m.dedans()).toEqual(['Escalier vers étage 1 · calculé']);
    expect(m.batiments()).toEqual([]);
    m.cadre.querySelector<HTMLButtonElement>('[data-fixer-les-volees]')!.click();
    expect(m.batiments()).toMatchObject([{ id: 'maison', emprises: ['maison'], passages: [{ type: 'volee', niveau: 0 }] }]);
  });

  it('une pièce et un escalier s’écrivent au relevé ; une pièce qu’on n’atteint pas se signale jusqu’à sa porte', () => {
    deuxPieces();
    m.interieur.terminer('volee', [{ x: 0.5, y: 2.6 }, { x: 0.5, y: 0.9 }]);
    m.revoir();
    expect(m.batiments()[0].pieces?.map((p) => p.contour[1])).toEqual([{ x: 105, z: 200 }, { x: 108, z: 200 }]);
    expect(m.batiments()[0].passages).toMatchObject([{ type: 'volee', trajet: [{ x: 101, z: 205.2 }, { x: 101, z: 201.8 }] }]);
    const isolee = m.signalements().filter((s) => s?.includes('ne s’atteint pas depuis la rue'));
    expect(isolee).toHaveLength(1);
    m.interieur.cliquer('ouverture', { x: 2.6, y: 1.5 });
    m.revoir();
    expect(m.batiments()[0].passages?.[1], 'posée sur l’axe du mur visé').toMatchObject({ type: 'baie', x: 105, z: 203, battant: 'ferme' });
    expect(m.signalements().filter((s) => s?.includes('ne s’atteint pas depuis la rue'))).toEqual([]);
  });

  it('tirer l’angle commun de deux pièces les garde jointes ; retirer tout rend la maison sans bâtiment', () => {
    deuxPieces();
    m.revoir();
    const rang = m.interieur.poignees().findIndex((p) => p.x === 2.5 && p.y === 0);
    m.interieur.tirer(rang, { x: 3, y: 0 });
    expect(m.batiments()[0].pieces?.map((p) => p.contour.filter((q) => q.x === 106 && q.z === 200).length)).toEqual([1, 1]);
    for (let n = 0; n < 2; n++) {
      m.revoir();
      if (m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.hidden) m.cadre.querySelector<HTMLButtonElement>('[data-dedans-id]')!.click();
      m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.click();
    }
    expect(m.batiments()).toEqual([]);
  });

  it('un contour qui se croise se refuse, et rien ne s’écrit', () => {
    expect(() => m.interieur.terminer('piece', [angles[0], angles[2], angles[1], angles[3]])).toThrow('Le contour se croise.');
    expect(m.batiments()).toEqual([]);
  });
});
