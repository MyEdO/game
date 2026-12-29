// @vitest-environment jsdom
/** La mise en page de l'atelier : la saisie sous ses onglets, chacun ses blocs ; « Garder » au premier clic après une
 *  saisie ; « Une fiche vierge » qui ouvre les réglages d'une fiche vierge ; le focus gardé sur la liste après un choix ; l'impression hors
 *  de la vue. MyEdO/game#5814 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { texteDe } from '../../../src/lib/insecables.testkit';
import { profilsDuBestiaire } from '../atelier';
import { choisir, cles, ecrite, garder, gardes, page, POS, presser, ongletOuvert } from './page.testkit';

const profils = profilsDuBestiaire();
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

/** Les intertitres des blocs de la saisie. */
const blocs = (racine: HTMLElement) => [...racine.querySelectorAll('.gs-saisie .gs-corps .bloc > .rub')].map((r) => r.textContent);

describe('la mise en page de l’atelier', () => {
  it('chaque onglet de la saisie ne montre que ses blocs, l’onglet ouvert marqué', () => {
    const racine = page();
    presser(racine, 'modifier');
    expect(blocs(racine), 'les réglages s’ouvrent sur Identité').toEqual([]);
    presser(racine, 'onglet', 'origine');
    expect(blocs(racine)).toEqual(['Profil', 'Variation', 'Aides de création', 'Gabarits de créature']);
    presser(racine, 'onglet', 'caracteristiques');
    expect([racine.querySelector('.gs-onglets [aria-pressed="true"]')!.textContent, blocs(racine)]).toEqual(['Caractéristiques', ['Compétences']]);
    presser(racine, 'onglet', 'equipement');
    expect(blocs(racine)).toEqual(['Bourse']);
    presser(racine, 'mode', 'statbloc');
    presser(racine, 'onglet', 'talents');
    expect(blocs(racine)).toEqual(['Talents', 'Traits', 'Mutations']);
    presser(racine, 'onglet', 'magie');
    expect(blocs(racine)).toEqual([]);
  });

  it('« Voir la fiche » au premier clic, après une saisie que le clic fait quitter', () => {
    const racine = page();
    garder(racine);
    presser(racine, 'onglet', 'identite');
    const terminer = racine.querySelector<HTMLElement>('button[data-a="terminer"]')!;
    const nom = racine.querySelector<HTMLInputElement>('[data-a="nom"]')!;
    nom.focus();
    nom.value = 'Nom de test';
    terminer.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    nom.dispatchEvent(new Event('change', { bubbles: true }));
    expect(racine.contains(terminer), 'le bouton pressé reste en place').toBe(true);
    terminer.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }));
    terminer.click();
    expect([gardes().map((p) => p.entite.label), !!racine.querySelector('button[data-a="modifier"]')]).toEqual([['Nom de test'], true]);
  });

  it('une Augmentation refusée se relit au personnage', () => {
    const racine = page();
    presser(racine, 'mode', 'carriere');
    presser(racine, 'onglet', 'caracteristiques');
    const augm = () => racine.querySelector<HTMLInputElement>('[data-a="augmCar"]')!;
    const avant = augm().value;
    augm().value = '-5';
    augm().dispatchEvent(new Event('change', { bubbles: true }));
    expect([avant, augm().value]).toEqual(['0', '0']);
  });

  it('« Une fiche vierge » ouvre les réglages d’une fiche vierge, sous un id libre, sans rien du précédent', () => {
    const racine = page();
    choisir(racine, 'nom', 'Nom de test');
    choisir(racine, 'notes', 'Note de test');
    choisir(racine, 'ajouterPossession', cles(racine, 'ajouterPossession')[0]);
    garder(racine);
    presser(racine, 'partirDeRien');
    expect(ongletOuvert(racine)).toBe('identite');
    expect(racine.querySelector<HTMLTextAreaElement>('[data-a="notes"]')!.value).toBe('');
    expect(gardes()).toHaveLength(1);
    expect(ecrite(racine)).toEqual({ id: 'pnj-1', kind: 'personnage', pos: POS, label: 'PNJ', statblock: { type: 'statblock', label: 'PNJ', char: {} } });
  });

  it('le focus reste sur la liste après un choix au clavier, qui porte le nom choisi', () => {
    const racine = page();
    presser(racine, 'onglet', 'origine');
    const champ = () => racine.querySelector<HTMLInputElement>('.gs-saisie .gs-corps .liste-a-choisir [data-filtre]')!;
    champ().focus();
    champ().value = profils[1].label;
    champ().dispatchEvent(new Event('input', { bubbles: true }));
    racine.querySelector(`.deroulant button[data-k="${profils[1].id}"]`)!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    champ().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect([document.activeElement === champ(), champ().value]).toEqual([true, profils[1].label]);
    expect(ecrite(racine).creature).toEqual({ id: profils[1].id });
  });

  it('un dialogue garde le focus et le rend au bouton qui l’a ouvert ; une erreur de lecture s’y signale', async () => {
    const racine = page();
    const ouvreur = racine.querySelector<HTMLElement>('[data-a="troupe"]')!;
    const vue = racine.querySelector<HTMLElement>('.vue')!;
    ouvreur.focus();
    ouvreur.click();
    expect(vue.inert).toBe(true);
    expect(document.activeElement).toBe(racine.querySelector('.dialogues .fermer'));
    const fichier = racine.querySelector<HTMLInputElement>('[data-a="importer"]')!;
    Object.defineProperty(fichier, 'files', { value: [{ text: async () => { throw new Error('Lecture impossible'); } }] });
    fichier.dispatchEvent(new Event('change', { bubbles: true }));
    await expect.poll(() => racine.querySelector('[role="dialog"] [role="status"]')?.textContent).toBe('La lecture du fichier a échoué.');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(vue.inert).toBe(false);
    expect(document.activeElement).toBe(ouvreur);
  });

  it('Échap ferme le dialogue même quand l’impression a rendu le focus à la page', () => {
    const racine = page();
    presser(racine, 'imprimer');
    vi.runAllTimers();
    expect(racine.querySelector('[role="dialog"]'), 'témoin : le dialogue est ouvert').not.toBeNull();
    (document.activeElement as HTMLElement).blur();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(racine.querySelector('[role="dialog"]')).toBeNull();
  });

  it('un seul lieu est dessiné à la fois : un paysage caché ne prend pas ses dégradés à celui qui se voit', () => {
    const racine = page();
    const paysages = () => [...racine.querySelectorAll('.gs-gravure')].map((g) => g.closest('.gs-ecran')!.className.includes('gs-rencontre') ? 'rencontres' : 'personnages');
    const vus = [paysages()];
    for (const k of ['rencontres', 'personnages']) {
      presser(racine, 'lieu', k);
      vus.push(paysages());
    }
    expect(vus).toEqual([['personnages'], ['rencontres'], ['personnages']]);
  });

  it('l’impression se pose hors de la vue, que l’impression masque, sur le parchemin de l’atelier qui donne ses encres à la fiche', () => {
    const racine = page();
    presser(racine, 'imprimer');
    expect(racine.querySelectorAll(':scope > .impression.atelier.parchemin > article.fiche')).toHaveLength(1);
    vi.runAllTimers();
    expect(texteDe(racine.querySelector('[role="dialog"]')!), 'sans fenêtre d’impression, la page dit le raccourci').toContain('Faites Ctrl+P');
  });
});
