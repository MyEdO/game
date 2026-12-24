// @vitest-environment jsdom
// MyEdO/game#7507
import { afterEach, describe, expect, it } from 'vitest';
import { ATELIER, type VueDeLAtelier } from './atelier';
import { ajusterLaScene, CADRES, ecran } from './ecran';
import { GABARITS, monterLeGabarit, type EcranMonte } from './gabarits';

const DESSINS = { icone: () => ({ trace: '' }) };
const VUE: VueDeLAtelier = {
  titre: 'Atelier', montre: 'gauche',
  lieux: [{ id: 'personnages', nom: 'Personnages', compte: 2, ouvert: true }, { id: 'rencontres', nom: 'Rencontres', compte: 0 }],
  fichiers: { nom: 'Fichiers', gestes: [{ a: 'exporterTout', libelle: 'Exporter tout', fermee: true, titre: 'Rien à exporter' }] },
  gauche: { corps: { cle: 'liste', html: '<p class="liste">Ma liste</p>' } },
  droite: { corps: { cle: 'greta', html: '<p class="fiche">Greta</p>' } },
};
const poser = (vue: VueDeLAtelier) => {
  document.body.innerHTML = monterLeGabarit('atelier', vue, DESSINS);
  return document.body;
};
const zone = (nom: string) => document.querySelector<HTMLElement>(`[data-zone-posee="${nom}"]`)!;
const vue = (largeur: number, hauteur: number) => Object.assign(window, { innerWidth: largeur, innerHeight: hauteur });
afterEach(() => { document.body.innerHTML = ''; });

describe('le gabarit d’atelier', () => {
  it('sa table est sérialisable, et chaque cadre se pose à son rôle', () => {
    expect(JSON.parse(JSON.stringify(GABARITS.atelier))).toEqual(ATELIER);
    const page = poser(VUE);
    expect([...page.querySelectorAll<HTMLElement>('.place-cadre')].map((c) => c.dataset.rect)).toEqual(ATELIER.cadres.map(({ role }) => CADRES[role].join(' ')));
  });

  it('la barre porte ses lieux à leur compte, l’ouvert en ruban, et le menu des fichiers ; aucun dialogue', () => {
    const page = poser(VUE);
    expect(zone('barre-d-outils/lieux').querySelector('.ruban')!.textContent).toBe('Personnages 2');
    const autre = zone('barre-d-outils/lieux').querySelector<HTMLElement>('[data-a="lieu"]')!;
    expect([autre.dataset.k, autre.textContent]).toEqual(['rencontres', 'Rencontres 0']);
    const exporter = zone('barre-d-outils/fichiers').querySelector<HTMLButtonElement>('details [data-a="exporterTout"]')!;
    expect([exporter.disabled, exporter.dataset.bulle]).toEqual([true, 'Rien à exporter']);
    expect(page.querySelector('[role="dialog"]')).toBeNull();
  });

  it('un menu porte son réglage sous ses gestes, la valeur tenue marquée', () => {
    poser({ ...VUE, fichiers: { nom: 'Fichiers', gestes: [], reglage: { nom: 'Thème', a: 'theme', valeurs: [['clair', 'Clair'], ['sombre', 'Sombre'], ['bois', 'Bois']], tenue: 'sombre' } } });
    const choix = zone('barre-d-outils/fichiers').querySelector<HTMLElement>('details .choix')!;
    expect(choix.textContent).toBe('Sombre');
    expect([...choix.querySelectorAll<HTMLElement>('[data-a="theme"]')].map((v) => [v.dataset.k, v.ariaLabel])).toEqual([['clair', 'Clair'], ['bois', 'Bois']]);
  });

  it('les réglages ont leur tête et leurs onglets ; la fiche, son retour, ses gestes, son menu et son pied', () => {
    poser({
      ...VUE, montre: 'droite',
      gauche: { ...VUE.gauche, tete: { retour: { a: 'terminer', libelle: 'Terminé' }, titre: 'Modifier <Greta>', geste: { a: 'annuler', libelle: 'Annuler' }, onglets: [{ id: 'identite', nom: 'Identité' }, { id: 'magie', nom: 'Magie', ouvert: true }] } },
      droite: { ...VUE.droite, retour: { a: 'liste', libelle: 'Liste' }, gestes: [{ a: 'creer', k: 'pnj', libelle: 'Garder', armee: true }], menu: { nom: 'Autres gestes', gestes: [{ a: 'imprimer', libelle: 'Imprimer' }] }, pied: { texte: 'Deux PNJ', gestes: [{ a: 'jouer', libelle: 'Jouer' }] } },
    });
    expect([...zone('atelier-gauche/tete').querySelectorAll('[data-a]')].map((e) => e.getAttribute('data-a'))).toEqual(['terminer', 'annuler']);
    expect(zone('atelier-gauche/tete').querySelector('.nom-propre')!.textContent).toBe('Modifier <Greta>');
    expect(zone('atelier-gauche/onglets').querySelector('.ruban')!.textContent).toBe('Magie');
    expect([...zone('atelier-droite/gestes').querySelectorAll('[data-a]')].map((e) => e.getAttribute('data-a'))).toEqual(['liste', 'creer', 'imprimer']);
    expect(zone('atelier-droite/gestes').querySelector<HTMLElement>('.armee')!.dataset.k).toBe('pnj');
    expect(zone('atelier-droite/pied').textContent).toBe('Deux PNJJouer');
  });

  it('garde la taille réelle : la vue entière fait le cadre, la droite prend la largeur, les deux la hauteur gagnée ou perdue', () => {
    const page = poser(VUE);
    for (const [l, h] of [[1280, 720], [1707, 780], [1366, 650], [1024, 768]]) {
      vue(l, h);
      ajusterLaScene(720);
      const [barre, gauche, droite] = [...page.querySelectorAll<HTMLElement>('.place-cadre')].map((e) => ['left', 'top', 'width', 'height'].map((c) => parseFloat(e.style.getPropertyValue(c))));
      expect(page.querySelector<HTMLElement>('.scene-fixe')!.style.transform).toBe('scale(1)');
      expect(document.documentElement.style.getPropertyValue('--echelle')).toBe('1');
      expect(barre[0] + barre[2]).toBe(l - 12);
      expect([gauche[0], gauche[2], droite[0], droite[0] + droite[2]]).toEqual([12, 492, 520, l - 12]);
      expect([gauche[1] + gauche[3], droite[1] + droite[3]]).toEqual([h - 12, h - 12]);
    }
  });

  it('un écran de jeu garde l’échelle de sa scène', () => {
    document.body.innerHTML = ecran({ nom: 'Fiche', cadres: '' });
    vue(1366, 540);
    ajusterLaScene(720);
    expect(document.querySelector<HTMLElement>('.scene-fixe')!.style.transform).toBe('scale(0.75)');
  });

  it('un écran monté se lit comme une chaîne ; ni une chaîne ni le retour d’`ecran` n’en est un', () => {
    const monte: EcranMonte = monterLeGabarit('atelier', VUE, DESSINS);
    const chaine: string = monte;
    // @ts-expect-error — une chaîne n'est pas un écran monté
    const libre: EcranMonte = '<div></div>';
    // @ts-expect-error — `ecran` ne monte aucun gabarit
    const nu: EcranMonte = ecran({ nom: 'Libre', cadres: '' });
    expect([chaine, libre, nu].every((x) => typeof x === 'string')).toBe(true);
  });
});
