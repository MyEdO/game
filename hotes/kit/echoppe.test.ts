// @vitest-environment jsdom
/** Le compte du marchand et les gestes de l'échoppe. MyEdO/game#4411, #6506 */
import { expect, it } from 'vitest';
import type { Bouton, Choix, Entite, Jeu } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { echoppe } from './echoppe';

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
const zones: Parameters<typeof echoppe>[0] = {
  'fenetre.titre': [{ type: 'ligne', id: 'titre', texte: 'Échoppe', ton: 'neutre', detail: null, touche: null }],
  'fenetre.etape': [], 'groupe.heros': [],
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
    { type: 'ligne', id: 'cours/eclats', texte: 'Éclat : le prochain se paie 60 %.', ton: 'neutre', detail: null, touche: null },
    bouton('vendre', 'Vendre le lot · 3 CO', geste('vendre', true)),
  ],
  'fenetre.reglages': [
    choix(prix, 'Brader de moitié', [bouton('prix', 'Joyau', geste('baisserLePrix', 'j2'))]),
    choix(repartir, 'Répartition', [bouton('attribuer', 'Anne', geste('repartition', 'lot1'))]),
  ],
  'fenetre.gestes': [bouton('valider', 'Distribuer', { type: 'fenetreValider', args: ['marchand'] })],
};

function afficher(choisi: string) {
  const el = document.createElement('main');
  el.innerHTML = echoppe(zones, d, { choisi });
  return { el, clic: (selecteur: string) => jeuDuClic(el.querySelector(selecteur)) };
}

it('ajoute et ôte un exemplaire avec les gestes distincts de l’étal et du panier', () => {
  const { el, clic } = afficher('ancien-rayon');
  expect(el.querySelector('[data-commerce-choisi="etal/divers"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(clic('.negociants [data-id="corde"] svg')).toEqual(geste('ajouterAuPanier', 'corde'));
  expect(clic('.compte [data-id="corde"]')).toEqual(geste('oterDuPanier', 'corde'));
  expect(clic('[data-id="payer"]')).toEqual(geste('payer', true));
  expect(el.querySelector('.compte')?.textContent).toContain('Corde × 2 · 8/–');
  expect(el.querySelector('.negociants')?.textContent).toContain('Stock épuisé');
  expect(clic('[data-id="or"]')).toBeNull();
});

it('garde le lot de tous les vendeurs, y compris les exemplaires homonymes de deux porteurs', () => {
  const { el, clic } = afficher('vente/b');
  expect(el.querySelector('img')).toBeNull();
  expect(el.querySelector('.negociants')?.textContent).toContain('<img src=x>');
  expect(clic('.negociants [data-id="j2"]')).toEqual(geste('ajouterALaVente', 'j2'));
  expect(clic('.compte [data-id="j1"]')).toEqual(geste('retirerDeLaVente', 'j1'));
  expect(clic('.compte [data-id="vendre"]')).toEqual(geste('vendre', true));
  expect(clic('.compte [data-id="payer"]')).toEqual(geste('payer', true));
  expect(clic('[data-commerce-choisi="vente/a"]')).toBeNull();
});

it('le cours du prochain exemplaire se lit chez les porteurs, pas aux rayons (MyEdO/game#5215)', () => {
  const lu = (choisi: string) => afficher(choisi).el.querySelector('.negociants')?.textContent?.includes('Éclat : le prochain se paie 60 %.');
  expect([lu('vente/a'), lu('etal/divers')]).toEqual([true, false]);
});

it('la négociation conserve le prix, les répartitions et la validation de la fenêtre', () => {
  const { el, clic } = afficher('negoce/baisser');
  expect(el.querySelector('.compte')?.textContent).toContain('8 CO');
  expect(clic('.negociants [data-id="prix"]')).toEqual(geste('baisserLePrix', 'j2'));
  expect(clic('.compte [data-id="attribuer"]')).toEqual(geste('repartition', 'lot1'));
  expect(clic('.compte [data-id="valider"]')).toEqual({ type: 'fenetreValider', args: ['marchand'] });
});

it('un seul bouton du rail mène aux négoces ; la page nomme chacun et dit ce qu’il apporte ; un choix sans valeur n’y paraît pas', () => {
  const el = document.createElement('main');
  const reglages = [...zones['fenetre.reglages']!, choix('fenetreChoisir@marchand#chercher', 'Chercher', []), choix('fenetreChoisir@marchand#trocCeder', 'Céder', [bouton('dague', 'Dague', geste('trocCeder', 'j1'))])];
  el.innerHTML = echoppe({ ...zones, 'fenetre.reglages': reglages }, d, { choisi: 'negoce' });
  expect([...el.querySelectorAll('.services [data-commerce-choisi]')].filter((b) => b.getAttribute('data-commerce-choisi')!.startsWith('negoce')).map((b) => b.getAttribute('aria-pressed'))).toEqual(['true']);
  expect([...el.querySelectorAll('.negociants [data-commerce-choisi]')].map((b) => b.getAttribute('data-commerce-choisi'))).toEqual(['negoce/echanger', 'negoce/baisser']);
  expect(el.querySelector('[data-commerce-choisi="negoce/baisser"]')!.textContent).toMatch(/Baisser mon prix.*moitié moins/s);
});

it('un réglage que rien ne range garde sa page, au nom de son seul geste quand il n’a pas de libellé', () => {
  const el = document.createElement('main');
  el.innerHTML = echoppe({ ...zones, 'fenetre.reglages': [choix('fenetreChoisir@marchand#autre', '', [bouton('autre', 'Autre chose', geste('autre', true))])] }, d, { choisi: 'negoce' });
  expect(el.querySelector('[data-commerce-choisi="fenetreChoisir@marchand#autre"]')?.textContent?.trim()).toBe('Autre chose');
});

it('qui est seul ne répartit rien, ne valide aucun partage et ne choisit pas qui paie', () => {
  const heros = [entite('a', 'Anne', [])];
  const payeur = choix('fenetreChoisir@marchand#payeur', 'Qui paie', [bouton('a', 'Anne', geste('payeur', 'a'))]);
  const page = (groupe: Entite[]) => {
    const el = document.createElement('main');
    el.innerHTML = echoppe({ ...zones, 'groupe.heros': groupe, 'fenetre.reglages': [...zones['fenetre.reglages']!, payeur] }, d, { choisi: 'negoce' });
    return ['[data-id="attribuer"]', '[data-id="valider"]', '[data-commerce-choisi="negoce/payeur"]'].map((s) => !!el.querySelector(s));
  };
  expect([page(heros), page([...heros, entite('b', 'Berte', [])])]).toEqual([[false, false, false], [true, true, true]]);
});

it('un article au panier le dit, au lieu du refus d’en prendre un second', () => {
  const el = document.createElement('main');
  el.innerHTML = echoppe({ ...zones, 'fenetre.corps': [entite('etal/divers', 'Divers', [bouton('corde', 'Corde', geste('ajouterAuPanier', 'corde'), true, 'Pas assez d’argent')])] }, d, { choisi: 'etal/divers' });
  const texte = el.querySelector('.negociants')!.textContent!;
  expect([texte.includes('Au panier'), texte.includes('Pas assez')]).toEqual([true, false]);
});
