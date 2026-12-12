// @vitest-environment jsdom
/** Le compte du négoce, commun à la halle et au port. MyEdO/game#5236 */
import { expect, it } from 'vitest';
import { bouton, puce, type Entite } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { contexteDuMarche, halle } from './halle';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const lot = (id: string, porteur: string, refus: string | null = null): Entite => ({
  type: 'entite', id: 'lot/' + id, nom: 'Laine', ton: 'neutre',
  elements: [
    puce('porteur', porteur, '20 Enc'), puce('quantite', 'Quantité', '20 Enc'),
    puce('prix', 'Prix de base', '2/– / Enc'),
    ...refus ? [] : [puce('estimation', 'Vente', '2 CO'), puce('acheteur', 'Acheteur', 'Cible 60')],
    puce('braderie', 'Braderie', refus ?? '1 CO'),
    bouton('vendre', 'Vendre', { type: 'vendre', args: [id] }, false, refus),
    bouton('brader', 'Brader', { type: 'brader', args: [id] }, false, refus),
    { type: 'formulaire', id: 'deplacer', libelle: 'Déplacer', verbe: 'deplacer', focus: false, refus: null,
      champs: [
        { type: 'fixe', id: 'lot', nom: 'lot', optionnel: false, valeur: id },
        { type: 'saisieChoix', id: 'vers', nom: 'vers', optionnel: false, ton: 'neutre', libelle: 'Vers',
          valeurs: [{ valeur: 'c', libelle: 'Chariot', presse: true, refus: null }] },
        { type: 'saisieNombre', id: 'enc', nom: 'enc', optionnel: false, ton: 'neutre', libelle: 'Enc à déplacer', min: 1, max: 20, pas: 1, valeur: 4 },
      ] },
  ],
});

function afficher(lots: Entite[], choix: string) {
  const z = { 'fenetre.corps': lots, 'fenetre.reglages': [], 'fenetre.gestes': [] };
  const page = document.createElement('main');
  const { centre, detail } = halle(z, dessins, choix);
  page.innerHTML = centre + '<aside>' + detail + '</aside>';
  return { page, clic: (sel: string) => jeuDuClic(page.querySelector(sel)), contexte: contexteDuMarche(z, choix) };
}

it('distingue deux lots identiques par leur porteur et montre les trois voies avant confirmation', () => {
  const { page, clic } = afficher([lot('a', 'Charrette'), lot('b', 'Mule <A>')], 'lot/b');
  expect(page.querySelector('[data-negoce="lot/a"]')?.textContent).toContain('Charrette');
  expect(page.querySelector('[data-negoce="lot/b"][aria-pressed=true]')?.textContent).toContain('Mule <A>');
  expect(page.querySelector('.objet-du-devis')?.textContent).toContain('20 Enc · Mule <A>');
  expect(page.querySelector('aside')?.textContent).toContain('Cible 60');
  expect(page.querySelector('summary')?.textContent).toContain('Brader · 1 CO');
  expect(page.querySelector('details form')).toBeNull();
  expect(clic('[data-id="vendre"]')).toEqual({ type: 'vendre', args: ['b'] });
  expect(clic('[data-id="brader"]')).toEqual({ type: 'brader', args: ['b'] });
  expect(clic('[data-a="formulaire"]')).toEqual({ type: 'deplacer', args: ['b', 'c', 4] });
});

it('garde la vente sur le lot restant et son devis quand le précédent a quitté la cargaison', () => {
  const { page, contexte } = afficher([lot('b', 'Mule')], 'lot/a');
  expect(page.querySelector('[data-negoce="lot/b"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(contexte).toEqual({ lot: 'Laine', estimation: 'Vente 2 CO' });
});

it('rend le motif de refus lisible sans survol et garde le transfert disponible', () => {
  const { page, clic } = afficher([lot('b', 'Mule', 'Marchandise refusée')], 'vente');
  expect(page.querySelector('aside > .glose')?.textContent).toContain('Marchandise refusée');
  expect(page.querySelector('summary')?.textContent).toContain('Marchandise refusée');
  expect(clic('[data-id="vendre"]')).toBeNull();
  expect(clic('[data-id="brader"]')).toBeNull();
  expect(clic('[data-a="formulaire"]')).toEqual({ type: 'deplacer', args: ['b', 'c', 4] });
});
