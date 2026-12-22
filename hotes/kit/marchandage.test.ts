// @vitest-environment jsdom
/** Le jet de Marchandage dans les trois commerces (#4411, #5236). */
import { expect, it } from 'vitest';
import { bouton, ligne, puce, type Bouton, type Jet } from '../../src/hote/elements';
import { CADRES } from './ecran';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { marchandage } from './marchandage';

const d: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-portrait="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const jet: Jet = {
  type: 'jet', id: 'jets/0/1', ton: 'neutre', combattant: 'soldat-de-test', qui: 'Soldat', libelle: 'Marchandage',
  cible: '≤ 23', resultat: null, verdict: null, dr: null, modificateurs: [], detail: null,
};
const marchand: Jet = {
  ...jet, id: 'jets/0/0', qui: null, combattant: null, cible: null, resultat: 'jet caché', libelle: 'Le marchand — Marchandage',
};
const action = (type: string, texte: string, ...args: string[]) =>
  bouton(type + '@cascade', texte, { type, args: ['cascade', ...args] });
const zones = (gestes: Bouton[]) => ({
  'fenetre.titre': [ligne('titre', 'Achat')], 'fenetre.etape': [ligne('etape', 'Achat (Marchandage)')],
  'fenetre.corps': [marchand, jet], 'fenetre.reglages': [], 'fenetre.gestes': gestes,
});
function poser(html: string) {
  const page = document.createElement('div');
  page.innerHTML = html;
  return page;
}

it.each(['port-achat', 'port-vente', 'halle-achat', 'halle-vente', 'marchand'])('le jet %s conserve les décisions du noyau avant le dé', (origine) => {
  const id = origine + '-marchandage-1';
  const gestes = [
    { ...action('jetLancer', 'Lancer', id), focus: true },
    action('jetForcerLaReussite', 'Résilience', id), action('jetAnnuler', 'Annuler'),
  ];
  const page = poser(marchandage(zones(gestes), d));
  expect(page.querySelector('#jet')?.getAttribute('data-rect')).toBe(CADRES.fenetre.join(' '));
  expect(page.querySelector('[data-place="fenetre/gauche"] [data-portrait="soldat-de-test"]')).not.toBeNull();
  const droite = page.querySelector('[data-place="fenetre/droite"]');
  expect(droite?.textContent).toContain('jet caché');
  expect(droite?.querySelector('.des-du-jet')?.textContent).toBe('');
  expect([...page.querySelectorAll('#suites [data-jeu]')].map(jeuDuClic)).toEqual(gestes.map((g) => g.jeu));
});

it('le marchand peut réussir son jet sans que le panneau tranche le duel, et le refus reste un geste distinct', () => {
  const id = 'halle-achat-marchandage-1';
  const gestes = [
    action('jetAjouterUnDR', 'Chance', id), action('jetPactiser', 'Pacte', id),
    { ...action('jetValider', 'Conclure'), focus: true }, action('jetRegler', 'Refuser le marché', 'issue', 'refuser', id),
  ];
  const z = zones(gestes);
  const adversaire: Jet = { ...marchand, resultat: '23', dr: 'DR +1', ton: 'reussite', verdict: 'Réussite' };
  const testeur: Jet = { ...jet, resultat: '05', dr: 'DR +2', ton: 'reussite', verdict: 'Réussite', modificateurs: [puce('aide', 'Soutien', '+1')] };
  const page = poser(marchandage({
    ...z, 'fenetre.corps': [adversaire, testeur, ligne('jets/0/drNet', 'DR net +1')],
  }, d, { lot: 'Laine <fine>', prix: '2 CO' }));
  expect(page.textContent).toContain('Laine <fine>');
  expect(page.querySelector('.seuil-du-jet [data-bulle]')?.getAttribute('data-bulle')).toBe('Soutien +1');
  expect(page.querySelector('[data-place="fenetre/centre"]')?.textContent).toContain('DR net +1');
  expect([...page.querySelectorAll('[data-primitive="sceau"]')].map((e) => e.textContent)).toEqual(['05', '23']);
  expect([...page.querySelectorAll('#suites [data-jeu]')].map(jeuDuClic)).toEqual(gestes.map((g) => g.jeu));
});

it('les autres oppositions et les fenêtres de composition du lot conservent leur propre écran', () => {
  expect(marchandage(zones([action('jetLancer', 'Lancer', 'halle-achat-choix-1')]), d)).toBe('');
  expect(marchandage(zones([]), d)).toBe('');
});

it('à la reprise les rôles et les termes du pont priment sur le dernier lot sélectionné', () => {
  const z = zones([]);
  const camps: Jet[] = [{ ...jet, id: 'jets/0/reponse', marchandage: true }, { ...marchand, id: 'jets/0/fige' }];
  const contexte = { lot: 'ancien lot', prix: 'ancien prix', enjeux: ['ancienne remise'] };
  const avant = poser(marchandage({ ...z, 'fenetre.corps': [
    ...camps, ligne('jets/0/estimation', 'Bois · 10 CO'),
    { ...ligne('jets/0/enjeu/0', 'Gagné −10 %', 'reussite'), enjeu: { issue: 'Gagné', pourcent: -10, enPlus: false } },
  ] }, d, contexte));
  expect(avant.querySelector('[data-place="fenetre/gauche"]')?.textContent).toContain('Soldat');
  expect(avant.querySelector('[data-enjeu]')?.textContent).toBe('Gagné −10 %');
  expect(avant.textContent).not.toContain('ancien');
  const apres = poser(marchandage({ ...z, 'fenetre.corps': [
    ...camps, ligne('jets/0/issue', 'Marchandage gagné'),
    { ...ligne('jets/0/consequence/0', 'Achat · 10 CO → 9 CO'), libellePrix: 'Achat', prix: { de: '10 CO', vers: '9 CO' } },
  ] }, d, contexte));
  expect(apres.querySelector('del')?.textContent).toBe('10 CO');
  expect(apres.querySelector('del + strong')?.textContent).toBe('9 CO');
  expect(apres.textContent?.match(/10 CO/g)).toHaveLength(1);
  expect(apres.textContent).not.toContain('ancien');
});
