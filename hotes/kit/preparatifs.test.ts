// @vitest-environment jsdom
/** Le départ que le groupe prépare, à la maquette validée `preparer-le-depart` : ce que la route demande et ce qui s'en
 *  achète, qui y fait quoi et qui se recrute, l'argent gardé, le départ. MyEdO/game#5602 */
import { describe, expect, it } from 'vitest';
import type { Bouton, Element, Entite, Ligne, Puce, Ton } from '../../src/hote/elements';
import type { DessinsDeLHote } from './elements';
import { preparatifs } from './preparatifs';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const ligne = (id: string, texte: string, ton: Ton = 'neutre'): Ligne => ({ type: 'ligne', id, ton, texte, detail: null, touche: null });
const bouton = (id: string, libelle: string, refus: string | null = null, focus = false): Bouton =>
  ({ type: 'bouton', id, libelle, jeu: { type: 'fenetreChoisir', args: [id] } as unknown as Bouton['jeu'], presse: false, focus, detail: null, touche: null, refus });
const puce = (id: string, valeur: string): Puce => ({ type: 'puce', id, ton: 'neutre', libelle: id, valeur }) as unknown as Puce;
const entite = (id: string, nom: string, elements: Element[], ton: Ton = 'neutre'): Entite => ({ type: 'entite', id, nom, ton, elements });

const VIVRES = entite('necessaire/vivres', 'Vivres', [ligne('usage', 'Douze rations'), puce('compte', '2 / 12'), bouton('acheter', 'Acheter 10')], 'alerte');
const CARTE = entite('utile/carte', 'Carte', [ligne('usage', '+20 pour s’orienter'), puce('compte', '0 / 1'), ligne('etat', 'Introuvable ici')]);
const POSTES = [entite('poste/chasser', 'Chasser', [ligne('qui', 'Hilda')]), entite('poste/soigner', 'Soigner au camp', [ligne('qui', 'Personne ne sait', 'alerte'), bouton('recruter', 'Recruter')], 'alerte')];
const ARGENT = entite('argent', 'Argent à garder', [puce('bourse', '10 CO'), puce('epargne', '1 CO'), bouton('plus', 'Garder plus')]);

const poser = (corps: Element[], o: Parameters<typeof preparatifs>[2] = {}) => {
  const page = document.createElement('main');
  page.innerHTML = preparatifs({
    'fenetre.titre': [ligne('titre', 'Préparer le départ')], 'fenetre.corps': corps, 'groupe.heros': [],
    'fenetre.gestes': [bouton('valider', 'Partir', null, true), bouton('fermer', 'Renoncer')],
  }, dessins, o);
  return page;
};
const DEPART = [ligne('depart/vers', 'Vers le fort'), ligne('depart/sous', 'Montagne'), VIVRES, CARTE, ...POSTES, ARGENT, bouton('tout', 'Tout acheter')];
const texteDe = (page: HTMLElement, id: string) => page.querySelector(`[data-id="${id}"]`)?.textContent ?? '';

describe('preparatifs', () => {
  it('sans départ, ne montre rien', () => expect(poser([ligne('autre', 'Autre')]).innerHTML).toBe(''));

  it('chaque chose à sa partie, son compte et son achat, ou la raison qui le ferme ; l’argent gardé et les deux gestes du départ', () => {
    const page = poser(DEPART);
    expect(['Vivres', '2 / 12', 'Acheter 10'].every((x) => texteDe(page, 'necessaire/vivres').includes(x))).toBe(true);
    expect(page.querySelector<HTMLButtonElement>('[data-id="utile/carte"] button')?.disabled).toBe(true);
    expect([...page.querySelectorAll('.demandes .rub')].map((r) => r.textContent)).toEqual(['Nécessaire', 'Utile']);
    expect([...page.querySelectorAll<HTMLButtonElement>('.argent button')].map((b) => b.disabled), 'garder moins fermé, garder plus ouvert').toEqual([true, false]);
    expect(['Tout acheter', 'Partir', 'Renoncer'].every((x) => page.textContent!.includes(x))).toBe(true);
  });

  it('le poste que nul ne tient, et lui seul, propose de recruter', () => {
    const page = poser(DEPART);
    expect(['chasser', 'soigner'].map((x) => page.querySelectorAll(`[data-id="poste/${x}"] button`).length)).toEqual([0, 1]);
  });

  it('la cargaison d’un convoi, sa charge et sa valeur ; son poste compte ceux qui le tiennent', () => {
    const page = poser([...DEPART, entite('cargaison', 'Cargaison', [ligne('usage', 'À livrer au fort'), puce('charge', '20 points'), puce('valeur', '6 CO')]),
      entite('poste/escorter', 'Escorter', [puce('compte', '1 / 2'), ligne('qui', 'Hilda'), bouton('recruter', 'Recruter')], 'alerte')]);
    expect(['À livrer au fort', '20 points', '6 CO'].every((x) => texteDe(page, 'cargaison').includes(x))).toBe(true);
    expect(texteDe(page, 'poste/escorter')).toContain('1 / 2');
    expect(poser(DEPART).querySelector('[data-id="cargaison"]')).toBeNull();
  });

  it('au recrutement, ceux qui s’offrent et l’affiche tiennent la place du matériel', () => {
    const page = poser([...DEPART, ligne('recrutement/poste', 'Quelqu’un pour soigner'),
      entite('candidat/ute', 'Ute', [ligne('metier', 'Médecin'), puce('gages', '8/– la semaine'), bouton('engager', 'Engager', 'Bourse trop légère')]),
      entite('affiche', 'On recherche !', [ligne('annonce', 'Vers le fort.'), bouton('gages', 'Gages · 1/–'), bouton('afficher', 'Afficher')]), bouton('retour', 'Retour au matériel')]);
    expect(page.querySelector('[data-id="necessaire/vivres"]')).toBeNull();
    expect(page.querySelector<HTMLButtonElement>('[data-id="candidat/ute"] button')?.disabled).toBe(true);
    expect(page.querySelectorAll('[data-id="affiche"] button')).toHaveLength(2);
    expect(['Quelqu’un pour soigner', 'Retour au matériel'].every((x) => page.textContent!.includes(x))).toBe(true);
  });
});
