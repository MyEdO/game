// @vitest-environment jsdom
/** Le carnet en scène, sur les zones `carnet.*` de l'hôte (`src/hote/ecran/carnet.ts`) : ce que le groupe suit rangé à gauche,
 *  l'entrée ouverte à droite, ses gestes au pied. MyEdO/game#7801 */
import { expect, it } from 'vitest';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import { carnetDeScene } from './carnetDeScene';
import type { DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const puce = (id: string, libelle: string, valeur: string | null, ton: 'neutre' | 'reussite' | 'echec' = 'neutre'): Element => ({ type: 'puce', id, ton, libelle, valeur, detail: null, jeu: null });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const ligne = (id: string, texte: string): Element => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
const bouton = (id: string, libelle: string, plus: Partial<Bouton> = {}): Bouton =>
  ({ type: 'bouton', id, ton: 'neutre', libelle, jeu: { type: 'epinglerLObjectif', args: ['garde'] }, refus: null, presse: false, touche: null, focus: false, ...plus }) as Bouton;

const garde = entite('objectif/garde', 'Tenir le poste', [
  ligne('recit', 'Tenir le poste sept jours.'), puce('montant', 'Montant', '2 CO'), puce('etat', 'En cours', null), bouton('suivre', 'Suivre'),
  entite('intrigue', 'Intrigue', [
    puce('cible', 'Cible', 'Dame Elviel'), puce('rivaux', 'Rivaux', '−10'),
    entite('levier/peur', 'Sa peur du scandale', [puce('dr', 'DR', '+2')]), entite('acte/visite', 'Lui rendre visite', [ligne('refus', 'Elle ne reçoit pas ce soir.')]),
  ]),
]);
const choix = entite('choix/courte', 'Choisir une Ambition', [
  entite('ambition/fortune', 'Faire fortune', [ligne('recit', 'Né pauvre.'), entite('etape/une', 'Cent couronnes.', []), bouton('choisir', 'Choisir')]),
]);
const zones = {
  'carnet.titre': [entite('carnet', 'Carnet', [])],
  'carnet.affaires': [
    garde,
    entite('objectif/rendu', 'Rendre la lettre', [puce('etat', 'Réussi', null, 'reussite')]),
    entite('ambition/carte', 'Trouver une carte', [entite('etape/a', 'Une carte en main.', [puce('franchie', 'Franchie', null)]), entite('etape/b', 'La cité trouvée.', [bouton('declarer', 'Déclarer')]), choix]),
    entite('affaire/sosie', 'Le sosie', [entite('indice/lettre', 'La lettre', [puce('nouveau', 'Nouveau', null), ligne('lecture/1', 'Un mort vous ressemble.'), ligne('titre/1', 'Lettre du notaire'), bouton('epingle', 'Épingler')])]),
    entite('rumeur/pont', 'Le pont', [ligne('recit', 'On dit que le pont a cédé.')]),
  ],
  'carnet.documents': [entite('document/affiche', 'Une affiche', [])],
};
const monter = (pressee = '', refus: string | null = null) => {
  document.body.innerHTML = carnetDeScene({ zones, pressee, refus }, dessins);
  const [rail, page] = [...document.querySelectorAll<HTMLElement>('.gs-panneau')];
  return { rail, page };
};
const gestes = (e: HTMLElement) => [...e.querySelectorAll('button')].map((b) => b.textContent!.trim());

it('à gauche, chaque entrée sous sa rubrique, ce qui est fini à part, puis les documents remis ; la première est ouverte', () => {
  const { rail, page } = monter();
  expect([...rail.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Affaires', 'Objectifs', 'Ambitions', 'Rumeurs', 'Terminés', 'Documents remis']);
  for (const nom of ['Le sosie', 'Tenir le poste', 'Rendre la lettre', 'Trouver une carte', 'Le pont', 'Une affiche']) expect(rail.textContent).toContain(nom);
  expect(page.textContent).toContain('Tenir le poste sept jours.');
});

it('un objectif dit son état, son récit, ses termes, son intrigue (un acte fermé dit pourquoi) et se suit au pied', () => {
  const { page } = monter('objectif/garde');
  for (const dit of ['En cours', 'Montant', '2 CO', 'Dame Elviel', 'Sa peur du scandale', '+2', 'Rivaux', 'Lui rendre visite', 'Elle ne reçoit pas ce soir.']) expect(page.textContent, dit).toContain(dit);
  expect(gestes(page)).toContain('Suivre');
});

it('une Ambition compte ses étapes franchies, porte le geste qui déclare la suivante, et son choix s’ouvre à sa place', () => {
  const { page } = monter('ambition/carte');
  expect(page.textContent).toContain('1/2');
  expect(gestes(page)).toEqual(expect.arrayContaining(['Déclarer']));
  const { page: offerte } = monter('choix/courte');
  for (const dit of ['Choisir une Ambition', 'Faire fortune', 'Né pauvre.', 'Cent couronnes.']) expect(offerte.textContent, dit).toContain(dit);
  expect(gestes(offerte)).toContain('Choisir');
});

it('une affaire lit chaque indice, son document et sa lecture, et l’épingle', () => {
  const { page } = monter('affaire/sosie');
  for (const dit of ['1 indice', 'La lettre', 'Nouveau', 'Lettre du notaire', 'Un mort vous ressemble.']) expect(page.textContent, dit).toContain(dit);
  expect(gestes(page)).toContain('Épingler');
});

it('le refus du geste se dit sur la page, et un carnet sans entrée ne se monte pas', () => {
  monter('', 'Pas maintenant.');
  expect(document.body.textContent).toContain('Pas maintenant.');
  expect(carnetDeScene({ zones: { ...zones, 'carnet.affaires': [] }, pressee: '', refus: null }, dessins)).toBe('');
});

/** La page de la seule entrée `entree`. */
const seule = (entree: Entite) => {
  document.body.innerHTML = carnetDeScene({ zones: { ...zones, 'carnet.affaires': [entree], 'carnet.documents': [] }, pressee: '', refus: null }, dessins);
  const [rail, page] = [...document.querySelectorAll<HTMLElement>('.gs-panneau')];
  return { rail, page };
};

it('une jauge de campagne se range sous « Compagnie » ; ouverte, elle dit son palier et ce qu’il change (MyEdO/game#7486)', () => {
  const { rail, page } = seule(entite('jauge/allegeance', 'Allégeance', [puce('palier', 'Neutres', null), ligne('effet/0', '−1 DR envers les Sigmarites'), ligne('effet/1', '−1 DR envers les Ulricains')]));
  expect([rail.querySelector('h3')!.textContent, rail.querySelector('button')!.textContent]).toEqual(['Compagnie', 'Allégeance']);
  for (const dit of ['Allégeance', 'Neutres', 'Ce que cela change', '−1 DR envers les Sigmarites', '−1 DR envers les Ulricains']) expect(page.textContent, dit).toContain(dit);
});

it('l’objectif secret d’un héros dit à qui il est, et qu’il n’est connu que du joueur (MyEdO/game#5278) ; une rumeur, où et quand on l’a entendue (MyEdO/game#7128)', () => {
  const secret = seule(entite('objectif/sceau/gotz', 'Voler le sceau', [puce('porteur', 'Porteur', 'Gotz'), puce('secret', 'Secret', 'connu de vous seul'), puce('etat', 'En cours', null)])).page;
  for (const dit of ['Porteur', 'Gotz', 'connu de vous seul']) expect(secret.textContent, dit).toContain(dit);
  const rumeur = seule(entite('rumeur/ruines', 'Les Ruines', [puce('genre', 'Rumeur', null), ligne('recit', 'Des ruines y attendraient.'), puce('neeA', 'Source', 'Le Poste'), puce('jour', 'Nouvelle du', '23 Pflugzeit 2512 CI')])).page;
  for (const dit of ['Des ruines y attendraient.', 'Le Poste', '23 Pflugzeit 2512 CI']) expect(rumeur.textContent, dit).toContain(dit);
});

it('une Ambition offerte se prend aussi comme une autre sorte, et l’étape que le joueur déclare porte son geste', () => {
  const jeux = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>('[data-jeu]')].map((b) => JSON.parse(b.dataset.jeu!) as { args: unknown[] });
  const prendre = (id: string, args: string[]) => bouton(id, id, { jeu: { type: 'fixerLAmbition', args } });
  const { page } = seule(entite('choix/a1', 'Choisir', [entite('ambition/or/a1', 'Faire fortune', [ligne('recit', 'Riche.'), prendre('choisir', ['or', 'a1']), prendre('choisir/fixe', ['or', 'a1', 'fixe'])])]));
  expect(jeux(page).map((j) => j.args)).toEqual([['or', 'a1'], ['or', 'a1', 'fixe']]);
  const songe = seule(entite('ambition/songe/a1', 'Le songe', [entite('etape/vu', 'Le rêve se réalise.', [bouton('declarer', 'C’est arrivé', { jeu: { type: 'declarerLEtape', args: ['vu', 'a1'] } })])])).page;
  expect(jeux(songe)).toEqual([{ type: 'declarerLEtape', args: ['vu', 'a1'] }]);
});

it('un indice relu montre sa dernière lecture d’abord, chacune sous son document, dont le texte se lit en paragraphes', () => {
  const lettre = { ...ligne('titre/1', 'La lettre'), page: entite('document/lettre', 'La lettre', [ligne('texte', 'Premier paragraphe.\n\nSecond *paragraphe*.')]) } as Element;
  const { page } = seule(entite('affaire/heritage', 'Un héritage', [entite('indice/lettre', 'La lettre', [ligne('lecture/2', 'Un faux.'), ligne('lecture/1', 'Un legs.'), lettre])]));
  expect([...page.querySelectorAll('.gs-indice p')].map((x) => x.innerHTML)).toEqual(['Un faux.', 'Un legs.', 'Premier paragraphe.', 'Second <i>paragraphe</i>.']);
});
