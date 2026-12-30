// @vitest-environment jsdom
/** La bande qui se fonde, en scène, sur des zones typées : ses chefs possibles, puis ses membres et ses recrues. MyEdO/game#5215, MyEdO/game#7875 */
import { describe, expect, it } from 'vitest';
import { fixtureText } from '../../src/i18n/fixtureText';
import { bouton, entite, ligne, portraitDe, puce, type Entite, type Jeu } from '../../src/hote/elements';
import type { DessinsDeLHote } from './elements';
import { fondationDeScene, type VueDeLaFondation } from './fondationDeScene';

const DESSINS = {
  icone: (id: string) => ({ trace: `<path id="${id}"/>` }), portrait: () => '', figurine: (id: string) => `<svg class="figurine" data-qui="${id}"></svg>`,
} as unknown as DessinsDeLHote;
const RIEN: Jeu = { fiche: null };
const chef = (id: string): Entite => entite(`chef/${id}`, `Le ${id}`, [
  ligne('metier', 'Soldat'), portraitDe(id), puce('profil/CC', 'CC', '45'), puce('talent/0', 'Discret', null), bouton(`recruter/${id}`, 'Prendre la tête', RIEN)]);
const SIEN = entite('chef/creation', 'Le vôtre', [ligne('metier', 'Son peuple, sa carrière, son nom'), bouton('creation', 'Créer mon chef', RIEN)]);
const membre = (id: string, refus: string | null = null): Entite => entite(`membre/${id}`, `Le ${id}`, [
  ligne('metier', 'Voleur'), ligne('gages', '6 pistoles la semaine'), portraitDe(id), puce('profil/CC', 'CC', '30'),
  bouton(`fiche/${id}`, 'Ouvrir la fiche', { fiche: { porteur: id } }), bouton(`renvoyer/${id}`, 'Renvoyer', RIEN, false, refus)]);
const recrue = (id: string, refus: string | null = null): Entite => entite(`recrue/${id}`, `Le ${id}`, [
  ligne('reste', '2 à recruter'), ligne('prix', '8 CO'), ligne('gages', 'puis 6 pistoles la semaine'), portraitDe(id), bouton(`engager/${id}`, 'Engager', RIEN, false, refus)]);
const VUE: VueDeLaFondation = {
  zones: { 'fondation.monde': [], 'fondation.titre': [entite('compagnie', 'Les A', [ligne('etape', 'Qui la mène ?')])], 'fondation.chefs': [], 'fondation.membres': [], 'fondation.recrues': [] },
  comptes: { argent: { gold: 100, silver: 0, brass: 0 }, gages: null, effectif: null }, regardee: undefined, refus: null,
  geste: { id: 'commencer', libelle: 'Entrer', refus: null }, retour: { id: 'factions', libelle: 'Changer de faction', refus: null },
};
const lire = (zones: Partial<VueDeLaFondation['zones']>, v: Partial<VueDeLaFondation> = {}): HTMLElement =>
  Object.assign(document.createElement('div'), { innerHTML: fondationDeScene({ ...VUE, ...v, zones: { ...VUE.zones, ...zones } }, DESSINS) });
const texte = (e: ParentNode, sel: string) => [...e.querySelectorAll(sel)].map((x) => x.textContent!.trim());
const gestes = (e: ParentNode, sel: string) => [...e.querySelectorAll<HTMLElement>(sel)].map((x) => x.dataset.id ?? x.dataset.geste ?? x.dataset.regarde);

describe('la bande qui se fonde, en scène', () => {
  it('sans chef : ceux qui peuvent la mener debout, le premier à droite avec ce qu’il vaut, à prendre d’Entrée ; en regarder un autre le montre ; rien ne part encore', () => {
    const chefs = { 'fondation.chefs': [chef('un'), chef('deux'), SIEN] };
    const page = lire(chefs);
    expect([texte(page, 'h1')[0], gestes(page, '.gs-rang > button'), page.querySelector('[data-geste="commencer"]')]).toEqual(['Qui la mène ?', ['chef/un', 'chef/deux', 'creation'], null]);
    expect([texte(page, '.gs-panneau h2'), texte(page, '.gs-scores > *'), texte(page, '.gs-corps .gs-puces > *')]).toEqual([['Le un'], ['45CC'], ['Discret']]);
    expect(gestes(page, '.gs-appel[data-touche="Entrée"]')).toEqual(['recruter/un']);
    expect(gestes(lire(chefs, { regardee: 'chef/deux' }), '.gs-appel')).toEqual(['recruter/deux']);
  });

  it('avec son chef : la bourse et ses gages en tête, les recrues debout à leur prix, celle qu’on peut prendre à droite, prise d’Entrée ; la bande part de E', () => {
    const page = lire({ 'fondation.membres': [membre('chef'), membre('second')], 'fondation.recrues': [recrue('r'), recrue('cher', 'Il vous manque 2 CO.')] }, {
      comptes: { argent: { gold: 40, silver: 0, brass: 0 }, gages: { texte: fixtureText('6 pistoles de gages'), manque: false }, effectif: { membres: 2, max: 15 } }, geste: { ...VUE.geste!, refus: fixtureText('Il en faut trois.') },
    });
    expect([texte(page, '.gs-devise'), page.querySelector<HTMLElement>('.gs-bourse')!.dataset.bulle]).toEqual([['Les A · 2 sur 15'], '6 pistoles de gages']);
    expect([...page.querySelectorAll('.gs-compagnon')].map((l) => [texte(l, 'b')[0], texte(l, ':scope > span:not(.gs-pied)')[0], l.getAttribute('aria-pressed')])).toEqual([['Le r', '8 CO', 'true'], ['Le cher', '8 CO', 'false']]);
    expect([texte(page, '.gs-panneau h2'), texte(page, '.gs-sous-titre'), gestes(page, '.gs-appel[data-touche="Entrée"]')]).toEqual([['Le r'], ['2 à recruter · 8 CO, puis 6 pistoles la semaine'], ['engager/r']]);
    const partir = page.querySelector<HTMLElement>('[data-id="commencer"]')!;
    expect([partir.dataset.touche, partir.getAttribute('aria-disabled'), partir.dataset.bulle]).toEqual(['E', 'true', 'Il en faut trois.']);
  });

  it('un membre regardé montre ce qu’il vaut, sa fiche et son renvoi ; un renvoi impossible dit pourquoi', () => {
    const page = lire({ 'fondation.membres': [membre('chef', 'Il mène.'), membre('second')], 'fondation.recrues': [recrue('r')] }, { regardee: 'membre/chef' });
    expect([texte(page, '.gs-panneau h2'), texte(page, '.gs-sous-titre'), gestes(page, '.gs-panneau footer button')]).toEqual([
      ['Le chef'], ['Voleur · 6 pistoles la semaine'], ['fiche/chef', 'renvoyer/chef', 'commencer'],
    ]);
    const renvoi = page.querySelector<HTMLElement>('[data-id="renvoyer/chef"]')!;
    expect([renvoi.getAttribute('aria-disabled'), renvoi.dataset.bulle]).toEqual(['true', 'Il mène.']);
  });

  it('le rang de chacun se lit sous son pied et s’explique au survol, à droite ; un lieutenant à nommer se dit à l’onglet', () => {
    const rang = (id: string, nom: string) => puce(`rang-de-bande/${id}`, nom, null, `Ce que vaut un ${nom}.`);
    const avec = (e: Entite, ...elements: Entite['elements']): Entite => ({ ...e, elements: [...e.elements, ...elements] });
    const zones = (refus: string | null) => ({
      'fondation.membres': [avec(membre('chef'), rang('chef', 'Chef')), avec(membre('bas'), rang('homme', 'Homme de main'), bouton('lieutenant', 'Nommer lieutenant', RIEN, false, refus))],
      'fondation.recrues': [recrue('r')],
    });
    const page = lire(zones(null), { regardee: 'membre/bas' });
    expect([texte(page, '.gs-compagnon > span:not(.gs-pied)'), texte(page, '.gs-corps .gs-ligne')[0], page.querySelector<HTMLElement>('.gs-corps .gs-ligne')!.dataset.bulle]).toEqual([['Chef', 'Voleur'], 'Homme de main', 'Ce que vaut un Homme de main.']);
    expect([texte(page, '.gs-modes em'), texte(lire(zones('Au complet.')), '.gs-modes em')]).toEqual([['lieutenant à nommer'], []]);
  });

  it('au camp, la même page sans geste qui fasse partir la bande', () => {
    const page = lire({ 'fondation.membres': [membre('chef')], 'fondation.recrues': [recrue('r')] }, { geste: null });
    expect([gestes(page, '.gs-appel'), page.querySelector('[data-geste="commencer"]')]).toEqual([['engager/r'], null]);
  });

  it('le groupe qui se compose : le choix de la page tant que nul n’est pris, le nom de son équipe, les autres gestes d’une recrue ; au complet, Entrée fait partir', () => {
    const choix = [{ nom: 'Règles 4e', attrs: 'data-edition="4e"', tenue: true }, { nom: 'Règles 5e', attrs: 'data-edition="5e"', tenue: false }];
    const seul = lire({ 'fondation.recrues': [recrue('r')] }, { equipe: 'Votre groupe', choix });
    expect([texte(seul, '.gs-modes button'), gestes(seul, '.gs-appel')]).toEqual([['Règles 4e', 'Règles 5e'], ['engager/r']]);
    const avec = { 'fondation.membres': [membre('un')], 'fondation.recrues': [{ ...recrue('r'), elements: [bouton('retirer', 'Le retirer', RIEN), ...recrue('r').elements] }] };
    const page = lire(avec, { equipe: 'Votre groupe', choix, comptes: { ...VUE.comptes, effectif: { membres: 1, max: 2 } } });
    expect([texte(page, '.gs-modes button')[1], gestes(page, '.gs-panneau footer button')]).toEqual(['Votre groupe', ['retirer', 'commencer', 'engager/r']]);
    expect(gestes(lire(avec, { comptes: { ...VUE.comptes, effectif: { membres: 2, max: 2 } } }), '.gs-appel')).toEqual(['commencer']);
  });

  it('une demande tient seule la main ; sous les dés d’un engagé, la fiche s’efface', () => {
    const zones = { 'fondation.membres': [membre('un')], 'fondation.recrues': [recrue('r')] };
    const demandee = lire(zones, { demande: { question: 'Quitter ce groupe ?', oui: { nom: 'Quitter', attrs: 'data-geste="quitter"' }, non: { nom: 'Rester', attrs: 'data-geste="rester"' } } });
    expect([texte(demandee, '.gs-demande > p'), demandee.querySelector('[data-geste="factions"]'), gestes(demandee, '.gs-panneau footer button')]).toEqual([['Quitter ce groupe ?'], null, ['rester', 'quitter']]);
    expect(lire(zones, { sousLesDes: true }).querySelector('.gs-panneau')).toBeNull();
  });
});
