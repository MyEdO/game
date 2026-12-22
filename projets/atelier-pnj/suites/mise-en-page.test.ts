// @vitest-environment jsdom
/** La mise en page de l'atelier : la saisie sous ses onglets, chacun ses blocs ; « Garder » au premier clic après une
 *  saisie ; « Vider la saisie » qui repart d'un PNJ vierge ; le focus gardé sur la liste après un choix ; l'impression hors
 *  de la vue. MyEdO/game#5814 */
import { beforeEach, describe, expect, it } from 'vitest';
import { profilsDuBestiaire } from '../atelier';
import { auNomDuNoyau, choisir, cles, ecrite, gardes, page, POS, presser } from './page.testkit';

const profils = profilsDuBestiaire();
beforeEach(() => localStorage.clear());

/** Les intertitres des blocs de la saisie. */
const blocs = (racine: HTMLElement) => [...racine.querySelectorAll('.saisie .bloc > .rub')].map((r) => r.textContent);

describe('la mise en page de l’atelier', () => {
  it('chaque onglet de la saisie ne montre que ses blocs, l’onglet ouvert en ruban', () => {
    const racine = page();
    expect(blocs(racine)).toEqual(['Profil', 'Aides de création', 'Gabarits de créature']);
    presser(racine, 'onglet', 'identite');
    expect(blocs(racine)).toEqual(['Identité']);
    presser(racine, 'onglet', 'caracteristiques');
    expect([racine.querySelector('.saisie .onglets .ruban')!.textContent, blocs(racine)]).toEqual(['Caractéristiques', ['Caractéristiques', 'Variation', 'Compétences']]);
    presser(racine, 'onglet', 'equipement');
    expect(blocs(racine)).toEqual(['Possessions', 'Bourse']);
    presser(racine, 'mode', 'statbloc');
    presser(racine, 'onglet', 'talents');
    expect(blocs(racine)).toEqual(['Talents', 'Traits', 'Mutations']);
    presser(racine, 'onglet', 'magie');
    expect(blocs(racine)).toEqual(['Magie et foi']);
  });

  it('« Garder » au premier clic, après une saisie que le clic fait quitter', () => {
    const racine = page();
    presser(racine, 'onglet', 'identite');
    const garder = racine.querySelector<HTMLElement>('button[data-a="garder"]')!;
    const nom = racine.querySelector<HTMLInputElement>('[data-a="nom"]')!;
    nom.focus();
    nom.value = 'Nom de test';
    nom.dispatchEvent(new Event('change', { bubbles: true }));
    garder.click();
    expect(gardes().map((p) => p.entite.label)).toEqual(['Nom de test']);
  });

  it('« Vider la saisie » repart d’un PNJ vierge, sous un id libre, sans nom, notes ni possessions', () => {
    const racine = page();
    choisir(racine, 'profil', profils[1].id);
    choisir(racine, 'nom', 'Nom de test');
    choisir(racine, 'notes', 'Note de test');
    choisir(racine, 'ajouterPossession', cles(racine, 'ajouterPossession')[0]);
    presser(racine, 'garder');
    presser(racine, 'nouveau');
    presser(racine, 'onglet', 'identite');
    expect([racine.querySelector<HTMLInputElement>('[data-a="nom"]')!.value, racine.querySelector<HTMLTextAreaElement>('[data-a="notes"]')!.value]).toEqual(['', '']);
    expect(ecrite(racine)).toEqual(auNomDuNoyau({ id: 'pnj-1', kind: 'personnage', pos: POS, creature: { id: profils[0].id } }));
  });

  it('le focus reste sur la liste après un choix au clavier, qui porte le nom choisi', () => {
    const racine = page();
    const champ = () => racine.querySelector<HTMLInputElement>('.atelier-corps .liste-a-choisir [data-filtre]')!;
    champ().focus();
    champ().value = profils[1].label;
    champ().dispatchEvent(new Event('input', { bubbles: true }));
    racine.querySelector(`.deroulant button[data-k="${profils[1].id}"]`)!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    champ().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect([document.activeElement === champ(), champ().value]).toEqual([true, profils[1].label]);
    expect(ecrite(racine).creature).toEqual({ id: profils[1].id });
  });

  it('Mes PNJ garde le focus et signale une erreur de lecture dans le dialogue ouvert', async () => {
    const racine = page();
    const bouton = racine.querySelector<HTMLButtonElement>('[data-a="voirMesPnj"]')!;
    const vue = racine.querySelector<HTMLElement>('.vue')!;
    bouton.focus();
    bouton.click();
    expect(vue.inert).toBe(true);
    expect(document.activeElement).toBe(racine.querySelector('[data-a="fermerDialogue"]'));
    const fichier = racine.querySelector<HTMLInputElement>('[data-a="importer"]')!;
    Object.defineProperty(fichier, 'files', { value: [{ text: async () => { throw new Error('Lecture impossible'); } }] });
    fichier.dispatchEvent(new Event('change', { bubbles: true }));
    await expect.poll(() => racine.querySelector('[role="dialog"] [role="status"]')?.textContent).toBe('La lecture du fichier a échoué.');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(vue.inert).toBe(false);
    expect(document.activeElement).toBe(bouton);
  });

  it('l’impression se pose hors de la vue, que l’impression masque, sur le parchemin de l’atelier qui donne ses encres à la fiche', () => {
    const racine = page();
    presser(racine, 'imprimer');
    expect(racine.querySelectorAll(':scope > .impression.atelier.parchemin > article.fiche')).toHaveLength(1);
  });
});
