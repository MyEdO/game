// @vitest-environment jsdom
/** Les écrans hors de la partie : le titre, l'annonce, le salon et la table. MyEdO/game#7875 */
import { describe, expect, it } from 'vitest';
import type { Bouton, Element, Entite, Formulaire, Ligne } from '../../src/hote/elements';
import { accueilDeScene, annonceDeScene } from './accueilDeScene';
import { brancherLesElements, jeuDuClic, type DessinsDeLHote } from './elements';
import { salonDeScene, tableDeScene } from './enLigneDeScene';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: (couches) => `<g data-couches="${couches}"></g>`, portrait: () => '', motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 },
};
const bouton = (id: string, libelle: string, jeu: Bouton['jeu'], refus: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu, presse: false, focus: false, detail: null, touche: null, refus });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const ligne = (id: string, texte: string, ton: Ligne['ton'] = 'neutre'): Ligne => ({ type: 'ligne', id, ton, texte, detail: null, touche: null });
const lire = (html: string): HTMLElement => {
  document.body.innerHTML = `<main>${html}</main>`;
  return document.querySelector('main')!;
};
const ferme = (b: Element | HTMLElement | null) => (b as HTMLElement).getAttribute('aria-disabled') === 'true';

describe('l’écran titre', () => {
  const ZONES = {
    'accueil.titre': [entite('titre', 'Malepierre', [ligne('sur', 'Warhammer Fantasy'), ligne('campagne', 'La campagne')])],
    'accueil.reprise': [{ ...bouton('continuer', 'Continuer', { charger: 'auto' }), page: entite('reprise', 'Steinbruck', [ligne('date', '14 Pflugzeit 2512 CI'), ligne('heure', '18:20')]) }],
    'accueil.gestes': [bouton('jouer', 'Jouer', { accueil: 'jouer' }), bouton('salon', 'Jouer en ligne', { accueil: 'salon' }, 'Aucun réseau'),
      { ...bouton('reglages', 'Options', { reglages: true }), icone: 'interface/reglages', place: 'outils' as const }],
  };

  it('« Continuer » au grand bouton, l’instant qu’il reprend dessous, puis les entrées, la refusée fermée de sa raison ; les outils à la barre', () => {
    const page = lire(accueilDeScene({ zones: ZONES, refus: null }, DESSINS));
    expect(['small', 'h1', 'p'].map((s) => page.querySelector(`header ${s}`)!.lastChild!.textContent)).toEqual(['Warhammer Fantasy', 'Malepierre', 'La campagne']);
    const entrees = [...page.querySelectorAll<HTMLElement>('.gs-au-menu > button')];
    expect(entrees.map((b) => [b.dataset.id, b.matches('.gs-appel'), ferme(b)])).toEqual([['continuer', true, false], ['jouer', false, false], ['salon', false, true]]);
    expect([entrees[0], entrees[2]].map((b) => b.querySelector('small')!.textContent)).toEqual(['Steinbruck · 14 Pflugzeit 2512 CI · 18:20', 'Aucun réseau']);
    expect(jeuDuClic(entrees[0])).toEqual({ charger: 'auto' });
    expect(page.querySelector('.gs-au-menu [data-id="reglages"]')).toBeNull();
    expect(jeuDuClic(page.querySelector('[data-id="reglages"]')!)).toEqual({ reglages: true });
  });

  it('sans reprise, la première entrée prend le grand bouton ; le décor du jeu derrière elle, le soir sans lui', () => {
    const couches = (html: string) => lire(html).querySelector('[data-couches]')!.getAttribute('data-couches');
    const [titre] = ZONES['accueil.titre'];
    expect(couches(accueilDeScene({ zones: { ...ZONES, 'accueil.titre': [{ ...titre, elements: [...titre.elements, { type: 'paysage', id: 'decor', paysage: ['ruine-corrompue'] }] }] }, refus: null }, DESSINS))).toBe('ruine-corrompue');
    expect(couches(accueilDeScene({ zones: { ...ZONES, 'accueil.reprise': [] }, refus: null }, DESSINS))).toBe('accueil-couchant');
    expect(document.querySelector<HTMLElement>('.gs-appel')!.dataset.id).toBe('jouer');
  });
});

it('l’annonce : ses réponses, la première au grand bouton ; une attente sans réponse montre qu’elle attend', () => {
  const page = lire(annonceDeScene({ titre: 'Reprendre ?', texte: 'Une partie attend.', reponses: [{ nom: 'Reprendre', attrs: 'data-oui' }, { nom: 'Retour', attrs: 'data-non' }] }, DESSINS));
  expect([page.querySelector('.gs-appel')!.matches('[data-oui]'), page.querySelector('[data-non]') !== null, page.querySelector('.gs-attente')]).toEqual([true, true, null]);
  expect(lire(annonceDeScene({ titre: 'Chargement', texte: 'La cité s’éveille.', role: 'status', reponses: [] }, DESSINS)).querySelector('[role="status"] .gs-attente')).not.toBeNull();
});

describe('le salon', () => {
  const formulaire = (verbe: string, refus: string | null, champs: string[]): Formulaire => ({
    type: 'formulaire', id: verbe, libelle: verbe, verbe, focus: false, refus,
    champs: champs.map((nom) => ({ type: 'saisieTexte', id: `${verbe}/${nom}`, ton: 'neutre', nom, optionnel: false, libelle: nom, valeur: '' })),
  });
  it('rejoindre et héberger, celui qui se refuse fermé de sa raison ; « Rejoindre » joue le code et le nom', () => {
    const zones = { 'salon.etat': [], 'salon.gestes': [formulaire('heberger', 'Aucun réseau.', ['nom']), formulaire('rejoindre', null, ['code', 'nom']), bouton('fermer', 'Fermer', { salon: false })] };
    const page = lire(salonDeScene({ zones, aide: 'Chacun sur son écran.', refus: null, decor: [] }, DESSINS));
    const heberger = page.querySelector<HTMLElement>('[data-verbe="heberger"] [data-a="formulaire"], [data-verbe="heberger"] .gs-appel')!;
    expect([ferme(heberger), heberger.querySelector('small')!.textContent]).toEqual([true, 'Aucun réseau.']);
    const joues: unknown[] = [];
    brancherLesElements(page, (jeu) => joues.push(jeu));
    const [code, nom] = [...page.querySelectorAll<HTMLInputElement>('[data-verbe="rejoindre"] input')];
    [code.value, nom.value] = ['k7m2qx', 'Lena'];
    page.querySelector<HTMLButtonElement>('[data-verbe="rejoindre"] [data-a="formulaire"]')!.click();
    expect(joues).toEqual([{ type: 'rejoindre', args: ['k7m2qx', 'Lena'] }]);
    expect(jeuDuClic(page.querySelector('[data-id="fermer"]')!)).toEqual({ salon: false });
  });
});

it('la table : son code, un siège par joueur, le mien nommé, une place libre dite, l’appel au bout', () => {
  const siege = (nom: string, etat: Ligne, ...plus: Element[]) => ({ ...entite(`siege/${nom}`, nom, [ligne('faction', 'Répurgateurs'), etat, ...plus]), blason: {} });
  const page = lire(tableDeScene({
    zones: {
      'table.titre': [entite('table', 'La table', [ligne('attend', 'On attend Marc')])], 'table.code': [ligne('code', 'K7M2QX')],
      'table.joueurs': [siege('Anna', ligne('etat', 'Prête', 'reussite'), { type: 'puce', id: 'vous', ton: 'neutre', libelle: 'Vous', valeur: null } as Element), siege('Marc', ligne('etat', 'Parti', 'alerte')), entite('libre/0', 'Place libre', [ligne('faction', 'Donnez le code')])],
      'table.gestes': [bouton('carte', 'Voir la carte', { quitter: true }), { ...bouton('entrer', 'Entrer', { quitter: true }, 'Marc fonde encore'), focus: true }],
    }, decor: [], retour: { id: 'quitter', libelle: 'Quitter', refus: null }, refus: null,
  }, DESSINS));
  expect(page.querySelector('.gs-code')!.textContent).toBe('K7M2QX');
  expect([...page.querySelectorAll<HTMLElement>('.gs-sieges > li')].map((s) => [s.querySelector('b')!.textContent, s.dataset.ton, s.getAttribute('aria-current'), s.classList.contains('libre')]))
    .toEqual([['Anna', 'reussite', 'true', false], ['Marc', 'alerte', null, false], ['Place libre', undefined, null, true]]);
  const appel = page.querySelector<HTMLElement>('footer > .gs-appel')!;
  expect([appel.dataset.id, ferme(appel), appel.querySelector('small')!.textContent]).toEqual(['entrer', true, 'Marc fonde encore']);
});
