// @vitest-environment jsdom
// MyEdO/game#5236, #5742, #5209
import { describe, expect, it } from 'vitest';
import type { Bouton, Jet, Ligne } from '../../src/hote/elements';
import { CADRES } from './ecran';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { monterLeGabarit } from './gabarits';
import { attenteDuTour } from './tour';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-portrait="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const jet: Jet = {
  type: 'jet', id: 'jet', ton: 'reussite', combattant: 'mira', qui: 'Mira', libelle: 'Corps à corps',
  cible: '≤ 45', resultat: '37', verdict: 'Réussite', dr: 'DR +1', modificateurs: [], detail: 'Difficulté & modificateurs',
};
const titre: Ligne = { type: 'ligne', id: 'titre', ton: 'neutre', texte: 'Attaque', detail: null, touche: null };
const geste: Bouton = {
  type: 'bouton', id: 'confirmer', libelle: 'Appliquer', jeu: { suite: [] }, presse: false, focus: true, detail: null, touche: null, refus: null,
};
const zones = {
  'fenetre.titre': [titre], 'fenetre.etape': [], 'fenetre.corps': [jet],
  'fenetre.reglages': [{ ...geste, id: 'regler', focus: false }], 'fenetre.gestes': [geste],
  'combat.avis': [], 'combat.apercu': [], 'combat.offres': [], 'combat.rapides': [],
} satisfies Parameters<typeof monterLeGabarit<'fenetreDeCombat'>>[1];

function poser(html: string) {
  const page = document.createElement('div');
  page.innerHTML = html;
  return page;
}

describe('la fenêtre de combat du kit', () => {
  it('porte chaque jet du duel dans son camp, les réglages au centre et les gestes jouables au pied', () => {
    const adverse: Jet = { ...jet, id: 'defense', combattant: 'kurt', qui: 'Kurt', resultat: '05' };
    const page = poser(monterLeGabarit('fenetreDeCombat', { ...zones, 'fenetre.corps': [jet, adverse] }, dessins));
    expect(page.querySelector('#jet')?.getAttribute('data-rect')).toBe(CADRES.fenetre.join(' '));
    expect(page.querySelector('[data-place="fenetre/gauche"] [data-portrait="mira"]')).not.toBeNull();
    expect(page.querySelector('[data-place="fenetre/droite"] [data-portrait="kurt"]')).not.toBeNull();
    expect(page.querySelector('[data-place="fenetre/centre"] [data-id="regler"]')).not.toBeNull();
    expect([...page.querySelectorAll('[data-primitive="d10"]')].map((e) => e.textContent)).toEqual(['3', '7', '0', '5']);
    expect(page.querySelector('[data-id="jet"]')?.getAttribute('data-bulle')).toBe(jet.detail);
    expect(jeuDuClic(page.querySelector('#suites [data-zone="fenetre.gestes"] .plaque.armee')!)).toEqual(geste.jeu);
  });

  it('laisse le jet masqué sans dé ni portrait, conserve les sept décisions et le refus', () => {
    const cache: Jet = { ...jet, qui: null, combattant: null, cible: null, resultat: 'Jet caché', verdict: null, dr: null };
    const gestes = Array.from({ length: 7 }, (_, i) => ({ ...geste, id: String(i), refus: i === 6 ? 'Indisponible' : null }));
    const page = poser(monterLeGabarit('fenetreDeCombat', { ...zones, 'fenetre.corps': [cache], 'fenetre.gestes': gestes }, dessins));
    expect(page.querySelector('[data-primitive="d10"], [data-portrait]')).toBeNull();
    expect(page.querySelector('[data-place="fenetre/gauche"]')?.textContent).toContain('Jet caché');
    expect(page.querySelectorAll('[data-zone="fenetre.gestes"] [data-jeu]')).toHaveLength(7);
    expect(page.querySelector('[data-id="6"]:disabled')?.getAttribute('data-bulle')).toBe('Indisponible');
  });

  it('avant le premier jet, les décisions de round restent à côté du plateau', () => {
    const page = poser(monterLeGabarit('fenetreDeCombat', { ...zones, 'fenetre.corps': [] }, dessins));
    expect(page.querySelector('#jet')).toBeNull();
    expect(page.querySelector('[data-zone="fenetre.gestes"] [data-id="confirmer"]')).not.toBeNull();
  });

  it('le pas adverse affiche le combattant et ses blessures sans aucun geste actif', () => {
    const page = poser(attenteDuTour({ nom: 'Orc', portrait: dessins.portrait('orc'), pv: 3, max: 14, annonce: 'Tour adverse', attente: dessins.icone('interface/attendre'), fin: 'Fin du tour' }));
    expect(page.querySelector('[data-portrait="orc"]')).not.toBeNull();
    expect(page.textContent).toContain('3 / 14');
    expect(page.querySelector('[data-jeu], button:enabled')).toBeNull();
    expect(page.querySelector('#fin button:disabled')).not.toBeNull();
  });
});
