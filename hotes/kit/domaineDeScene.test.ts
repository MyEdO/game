// @vitest-environment jsdom
/** Le domaine du groupe en scène, sur un domaine typé : ses services, ceux qu'il montre debout, sa feuille, la voie prise et son geste. MyEdO/game#7801 */
import { describe, expect, it } from 'vitest';
import { fixtureText } from '../../src/i18n/fixtureText';
import type { DomaineEnScene, FeuilleDuDomaine, FigureDuDomaine } from '../../src/hote/domaineEnScene';
import { bouton, choix, ligne, puce, type Bouton, type Jeu } from '../../src/hote/elements';
import { domaineDeScene, type VueDuDomaine } from './domaineDeScene';
import type { DessinsDeLHote } from './elements';

const DESSINS = {
  icone: (id: string) => ({ trace: `<path id="${id}"/>` }), portrait: () => '', figurine: (id: string) => `<svg class="figurine" data-qui="${id}"></svg>`,
} as unknown as DessinsDeLHote;
const RIEN: Jeu = { fiche: null };
const voie = (id: string, refus: string | null = null, presse = false): Bouton => bouton(id, `Voie ${id}`, RIEN, presse, refus && fixtureText(refus));
const figure = (id: string, figures: string[], tenu: boolean | null = false): FigureDuDomaine => ({ id, nom: `Le ${id}`, sous: 'Au repos', figures, tenu });
const feuille = (voies: Bouton[], reste: Partial<FeuilleDuDomaine> = {}): FeuilleDuDomaine => ({ titre: 'La feuille', sous: '', blocs: [choix('voies', 'Que faire ?', voies)], ...reste });
const DOMAINE: DomaineEnScene = {
  titre: 'La tour', faits: ['Tenue par la bande', '', 'Haute ville'],
  services: [{ id: 'hommes', nom: 'Les hommes', tenu: true }, { id: 'travaux', nom: 'Les travaux', tenu: false }],
  debout: [figure('un', ['a']), figure('deux', ['b'])], feuille: feuille([voie('a')]),
};
const lire = (domaine: Partial<DomaineEnScene> = {}, v: Partial<VueDuDomaine> = {}): HTMLElement =>
  Object.assign(document.createElement('div'), { innerHTML: domaineDeScene({ domaine: { ...DOMAINE, ...domaine }, voie: undefined, outils: [], refus: null, ...v }, DESSINS) });
const texte = (e: ParentNode, sel: string) => [...e.querySelectorAll(sel)].map((x) => x.textContent!.trim());
const appel = (e: ParentNode) => texte(e, '.gs-appel b, .gs-appel')[0];
const tenues = (e: ParentNode) => [...e.querySelectorAll<HTMLElement>('[data-commerce-voie][aria-pressed="true"]')].map((x) => x.dataset.commerceVoie);

describe('le domaine en scène', () => {
  it('dit le lieu, ses faits, et ses services dont un seul est ouvert ; un service seul ne se choisit pas', () => {
    const page = lire();
    expect([texte(page, 'h1')[0], texte(page, 'header p')[0]]).toEqual(['La tour', 'Tenue par la bande · Haute ville']);
    expect([...page.querySelectorAll<HTMLElement>('[data-commerce-service]')].map((x) => [x.dataset.commerceService, x.getAttribute('aria-pressed')])).toEqual([['hommes', 'true'], ['travaux', 'false']]);
    expect(lire({ services: DOMAINE.services.slice(0, 1) }).querySelector('.gs-services')).toBeNull();
  });

  it('pose chacun debout, ou troupe par troupe dès que l’une compte plusieurs figures ; qui ne se choisit pas ne se presse pas', () => {
    const seuls = lire({ debout: [figure('un', ['a'], true), figure('deux', [], null)] });
    expect([...seuls.querySelectorAll('.gs-compagnon')].map((x) => [x.tagName, x.getAttribute('aria-pressed'), x.classList.contains('gs-libre')])).toEqual([['BUTTON', 'true', false], ['DIV', null, true]]);
    const troupes = lire({ debout: [figure('un', ['a', 'b', 'c']), figure('deux', ['d'])] });
    expect([...troupes.querySelectorAll('.gs-troupe')].map((x) => x.querySelectorAll('.figurine').length)).toEqual([3, 1]);
    expect(troupes.querySelector('.gs-compagnon')).toBeNull();
  });

  it('prend la voie du joueur, à défaut celle que la page met en avant, à défaut la première ouverte ; Entrée la joue', () => {
    const voies = [voie('fermee', 'Il manque du bois.'), voie('ouverte'), voie('avant', null, true)];
    expect([tenues(lire({ feuille: feuille(voies) })), appel(lire({ feuille: feuille(voies) }))]).toEqual([['avant'], expect.stringContaining('Voie avant')]);
    expect(tenues(lire({ feuille: feuille(voies) }, { voie: 'ouverte' }))).toEqual(['ouverte']);
    expect(tenues(lire({ feuille: feuille(voies) }, { voie: 'fermee' })), 'une voie qui s’est fermée').toEqual(['avant']);
    expect(tenues(lire({ feuille: feuille(voies.slice(0, 2)) }))).toEqual(['ouverte']);
    const fermee = [...lire({ feuille: feuille(voies) }).querySelectorAll<HTMLElement>('.gs-panneau .gs-ligne')].find((x) => x.textContent!.includes('Voie fermee'))!;
    expect([fermee.getAttribute('aria-disabled') ?? fermee.querySelector('[aria-disabled]')?.getAttribute('aria-disabled'), fermee.dataset.bulle]).toEqual(['true', 'Il manque du bois.']);
  });

  it('sans voie : ses rubriques, ce qui alerte, et sa note au survol de son titre', () => {
    const page = lire({ feuille: { titre: 'Les comptes', sous: '', note: 'Rien à payer.', blocs: [puce('solde', 'Solde', '6 CO'), { ...ligne('retard', 'Deux semaines dues'), ton: 'alerte' }] } });
    expect([texte(page, '.gs-panneau .mal'), page.querySelector<HTMLElement>('.gs-panneau h2')!.dataset.bulle, page.querySelector('.gs-appel')]).toEqual([['Deux semaines dues'], 'Rien à payer.', null]);
  });
});
