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
  ligne('metier', 'Soldat'), portraitDe(id), puce('profil/CC', 'CC', '45'), ligne('faits', 'Blessures 12'), ligne('talents', 'Discret'), bouton(`recruter/${id}`, 'Prendre la tête', RIEN)]);
const SIEN = entite('chef/creation', 'Le vôtre', [ligne('metier', 'Son peuple, sa carrière, son nom'), bouton('creation', 'Créer mon chef', RIEN)]);
const membre = (id: string, refus: string | null = null): Entite => entite(`membre/${id}`, `Le ${id}`, [
  ligne('metier', 'Voleur'), ligne('gages', '6 pistoles la semaine'), portraitDe(id), puce('profil/CC', 'CC', '30'), ligne('faits', 'Blessures 9'),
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
    expect([texte(page, '.gs-panneau h2'), texte(page, '.gs-scores > *'), texte(page, '.gs-corps p')]).toEqual([['Le un'], ['45CC'], ['Blessures 12', 'Discret']]);
    expect(gestes(page, '.gs-appel[data-touche="Entrée"]')).toEqual(['recruter/un']);
    expect(gestes(lire(chefs, { regardee: 'chef/deux' }), '.gs-appel')).toEqual(['recruter/deux']);
  });

  it('avec son chef : la bourse et ses gages en tête, les recrues à leur prix, la raison qui en ferme une ; la bande part d’Entrée', () => {
    const page = lire({ 'fondation.membres': [membre('chef'), membre('second')], 'fondation.recrues': [recrue('r'), recrue('cher', 'Il vous manque 2 CO.')] }, {
      comptes: { argent: { gold: 40, silver: 0, brass: 0 }, gages: { texte: fixtureText('6 pistoles de gages'), manque: false }, effectif: { membres: 2, max: 15 } }, geste: { ...VUE.geste, refus: fixtureText('Il en faut trois.') },
    });
    expect([texte(page, '.gs-devise'), texte(page, '.gs-bourse small'), page.querySelectorAll('.gs-compagnon .chef').length]).toEqual([['Les A · 2 sur 15'], ['6 pistoles de gages'], 1]);
    expect([...page.querySelectorAll('.gs-panneau .gs-ligne')].map((l) => [texte(l, 'b')[0], texte(l, 'em')[0], texte(l, 'small')[0], l.getAttribute('aria-disabled')])).toEqual([
      ['Le r', '8 CO', '2 à recruter, puis 6 pistoles la semaine', null], ['Le cher', '8 CO', 'Il vous manque 2 CO.', 'true'],
    ]);
    const partir = page.querySelector<HTMLElement>('.gs-appel')!;
    expect([partir.dataset.id, partir.dataset.touche, partir.getAttribute('aria-disabled'), texte(partir, 'small')]).toEqual(['commencer', 'Entrée', 'true', ['Il en faut trois.']]);
  });

  it('un membre regardé montre ce qu’il vaut, sa fiche, son renvoi et le retour aux recrues ; un renvoi impossible dit pourquoi', () => {
    const page = lire({ 'fondation.membres': [membre('chef', 'Il mène.'), membre('second')], 'fondation.recrues': [recrue('r')] }, { regardee: 'membre/chef' });
    expect([texte(page, '.gs-panneau h2'), texte(page, '.gs-sous-titre'), gestes(page, '.gs-panneau footer button')]).toEqual([
      ['Le chef'], ['Voleur · 6 pistoles la semaine'], ['fiche/chef', 'renvoyer/chef', '', 'commencer'],
    ]);
    const renvoi = page.querySelector<HTMLElement>('[data-id="renvoyer/chef"]')!;
    expect([renvoi.getAttribute('aria-disabled'), renvoi.dataset.bulle]).toEqual(['true', 'Il mène.']);
  });
});
