// @vitest-environment jsdom
/** Le compte du marchand et les gestes de l'échoppe. MyEdO/game#4411, #6506 */
import { expect, it } from 'vitest';
import type { Bouton, Choix, Entite, Jeu } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { pagesDeLEchoppe } from './echoppe';

const d: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const bouton = (id: string, libelle: string, jeu: Jeu, presse = false, refus: string | null = null): Bouton => ({
  type: 'bouton', id, libelle, jeu, presse, refus, focus: false, detail: null, touche: null,
});
const choix = (id: string, libelle: string, valeurs: Bouton[]): Choix => ({
  type: 'choix', id, libelle, valeurs, ton: 'neutre', refus: null, focus: false,
});
const geste = (axe: string, valeur: string | boolean) => ({ type: 'fenetreChoisir', args: ['marchand', axe, valeur] });
const entite = (id: string, nom: string, elements: Entite['elements']): Entite => ({ type: 'entite', id, nom, elements, ton: 'neutre' });
const prix = 'fenetreChoisir@marchand#baisserLePrix';
const repartir = 'fenetreChoisir@marchand#repartition';
const zones: Parameters<typeof pagesDeLEchoppe>[0] = {
  'fenetre.titre': [{ type: 'ligne', id: 'titre', texte: 'Échoppe', ton: 'neutre', detail: null, touche: null }],
  'fenetre.corps': [
    { type: 'puce', id: 'bourse', libelle: 'Bourse', valeur: '8 CO', ton: 'neutre', detail: null, jeu: null },
    entite('etal/divers', 'Divers', [
      bouton('corde', 'Corde · 4/–', geste('ajouterAuPanier', 'corde'), true),
      bouton('or', 'Or', geste('ajouterAuPanier', 'or'), false, 'Stock épuisé'),
    ]),
    entite('panier', 'Panier', [
      bouton('corde', 'Corde × 2 · 8/–', geste('oterDuPanier', 'corde')),
      bouton('payer', 'Payer · 8/–', geste('payer', true)),
    ]),
    entite('vente/a', 'Anne', [bouton('j1', 'Joyau · 3 CO', geste('retirerDeLaVente', 'j1'), true)]),
    entite('vente/b', '<img src=x>', [bouton('j2', 'Joyau · 3 CO', geste('ajouterALaVente', 'j2'))]),
    bouton('vendre', 'Vendre le lot · 3 CO', geste('vendre', true)),
  ],
  'fenetre.reglages': [
    choix(prix, 'Brader de moitié', [bouton('prix', 'Joyau', geste('baisserLePrix', 'j2'))]),
    choix(repartir, 'Répartition', [bouton('attribuer', 'Anne', geste('repartition', 'lot1'))]),
  ],
  'fenetre.gestes': [bouton('valider', 'Distribuer', { type: 'fenetreValider', args: ['marchand'] })],
};

function afficher(selection: string) {
  const { rail, centre, detail } = pagesDeLEchoppe(zones, d, selection);
  const el = document.createElement('main');
  el.innerHTML = `<nav>${rail}</nav><section>${centre}</section><aside>${detail}</aside>`;
  return { el, clic: (selecteur: string) => jeuDuClic(el.querySelector(selecteur)) };
}

it('ajoute et ôte un exemplaire avec les gestes distincts de l’étal et du panier', () => {
  const { el, clic } = afficher('ancien-rayon');
  expect(el.querySelector('[data-negoce="etal/divers"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(clic('section [data-id="corde"] svg')).toEqual(geste('ajouterAuPanier', 'corde'));
  expect(clic('aside [data-id="corde"]')).toEqual(geste('oterDuPanier', 'corde'));
  expect(clic('[data-id="payer"]')).toEqual(geste('payer', true));
  expect(el.querySelector('aside')?.textContent).toContain('Corde × 2 · 8/–');
  expect(el.querySelector('section')?.textContent).toContain('Stock épuisé');
  expect(clic('[data-id="or"]')).toBeNull();
});

it('garde le lot de tous les vendeurs, y compris les exemplaires homonymes de deux porteurs', () => {
  const { el, clic } = afficher('vente/b');
  expect(el.querySelector('img')).toBeNull();
  expect(el.querySelector('section')?.textContent).toContain('<img src=x>');
  expect(clic('section [data-id="j2"]')).toEqual(geste('ajouterALaVente', 'j2'));
  expect(el.querySelector('aside [data-id="j1"]')?.getAttribute('aria-label')).toContain('Anne');
  expect(el.querySelector('aside .precision')?.textContent).toBe('Anne');
  expect(clic('aside [data-id="j1"]')).toEqual(geste('retirerDeLaVente', 'j1'));
  expect(clic('aside [data-id="vendre"]')).toEqual(geste('vendre', true));
  expect(clic('aside [data-id="payer"]')).toEqual(geste('payer', true));
  expect(clic('[data-negoce="vente/a"]')).toBeNull();
});

it('la négociation conserve le prix, les répartitions et la validation de la fenêtre', () => {
  const { el, clic } = afficher(prix);
  expect(el.querySelector('aside')?.textContent).toContain('8 CO');
  expect(clic('section [data-id="prix"]')).toEqual(geste('baisserLePrix', 'j2'));
  expect(clic('aside [data-id="attribuer"]')).toEqual(geste('repartition', 'lot1'));
  expect(clic('aside [data-id="valider"]')).toEqual({ type: 'fenetreValider', args: ['marchand'] });
});
