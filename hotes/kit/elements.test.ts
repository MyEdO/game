// @vitest-environment jsdom
// MyEdO/game#5205, MyEdO/game#5236, MyEdO/game#5742
import { describe, expect, it, vi } from 'vitest';
import type { Bouton, Choix, Formulaire, Saisie } from '../../src/hote/elements';
import { appelDuFormulaire, brancherLesElements, dessinerLesElements, eprouve, jeuDuClic, type DessinsDeLHote } from './elements';

/** Les dessins de l'hôte de test : chaque dessin vide, un plan sans motif. */
const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }),
  fond: () => '',
  paysage: () => '',
  portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} },
  decor: { largeur: 100, hauteur: 64 },
};

/** Le formulaire du verbe `verbe` sur les saisies `champs`, rendu dans un conteneur. */
function formulaireRendu(verbe: string, champs: Saisie[]): HTMLElement {
  const f: Formulaire = { type: 'formulaire', id: 'f', libelle: 'Jouer', verbe, champs, focus: false, refus: null };
  const racine = document.createElement('div');
  racine.innerHTML = dessinerLesElements([f], DESSINS);
  return racine.querySelector<HTMLElement>('form')!;
}

/** Une saisie de texte `nom`, optionnelle ou requise, à la valeur `valeur`. */
const texte = (nom: string, optionnel: boolean, valeur = ''): Saisie => ({ type: 'saisieTexte', id: nom, ton: 'neutre', nom, optionnel, libelle: nom, valeur });

describe('une ligne', () => {
  it('rend le gras et l’italique d’une prose en Markdown, et montre tel quel tout autre texte (#6744)', () => {
    const rendue = (markdown?: true) => dessinerLesElements([{
      type: 'ligne', id: 'journal/0', ton: 'neutre', texte: '**Lueur :** la lame <b>luit</b>.', detail: null, touche: null, ...(markdown ? { markdown } : {}),
    }], DESSINS);
    expect(rendue(true)).toContain('<b>Lueur :</b> la lame &lt;b&gt;luit&lt;/b&gt;.');
    expect(rendue()).toContain('**Lueur :** la lame &lt;b&gt;luit&lt;/b&gt;.');
  });
});

describe('les saisies d’un formulaire', () => {
  it('une saisie objet : un champ optionnel vide en est absent, un champ requis vide vaut null', () => {
    const objet: Saisie = { type: 'saisieObjet', id: 'o', ton: 'neutre', nom: 'patch', optionnel: false, libelle: 'patch', champs: [texte('libre', true), texte('requis', false), texte('dit', true, 'oui')] };
    expect(appelDuFormulaire(formulaireRendu('verbe', [objet]))).toEqual({ type: 'verbe', args: [{ requis: null, dit: 'oui' }] });
  });

  it('une saisie objet d’un seul champ du même nom ne l’écrit qu’une fois ; de plusieurs, elle les coiffe de sa rubrique (#7160)', () => {
    const objet = (champs: Saisie[]): Saisie => ({ type: 'saisieObjet', id: 'o', ton: 'neutre', nom: 'patch', optionnel: false, libelle: 'Prédiction', champs });
    const dits = (champs: Saisie[]) => formulaireRendu('verbe', [objet(champs)]).textContent!.split('Prédiction').length - 1;
    expect([dits([texte('Prédiction', false)]), dits([texte('Prédiction', false), texte('dit', false)])]).toEqual([1, 2]);
  });

  it('une saisie JSON illisible part null', () => {
    const json: Saisie = { type: 'saisieJson', id: 'j', ton: 'neutre', nom: 'roll', optionnel: false, libelle: 'roll', valeur: '' };
    const form = formulaireRendu('verbe', [json, texte('dit', false, 'oui')]);
    form.querySelector<HTMLInputElement>('[data-saisie="saisieJson"] input')!.value = '{illisible';
    expect(appelDuFormulaire(form)).toEqual({ type: 'verbe', args: [null, 'oui'] });
  });
});

/** Une saisie à choix `nom`, optionnelle ou requise, entre les valeurs `valeurs`, aucune pressée. */
const aChoisir = (nom: string, optionnel: boolean, valeurs: string[]): Saisie => ({
  type: 'saisieChoix', id: nom, ton: 'neutre', nom, optionnel, libelle: nom, attente: `À choisir : ${nom}`,
  valeurs: valeurs.map((v) => ({ libelle: v, valeur: v, presse: false, refus: null })),
});

describe('un formulaire attend chaque saisie à choix requise', () => {
  it('sa plaque reste fermée par l’attente de la première sans valeur, puis s’ouvre quand chacune en a une', () => {
    const form = formulaireRendu('verbe', [aChoisir('ration', false, ['a', 'b']), aChoisir('heros', false, ['x']), aChoisir('libre', true, ['z'])]);
    const plaque = form.querySelector<HTMLButtonElement>('[data-a="formulaire"]')!;
    const presser = (nom: string, k: number) => jeuDuClic(form.querySelector(`[data-nom="${nom}"] [data-k="${k}"]`));
    expect([plaque.disabled, plaque.dataset.bulle]).toEqual([true, 'À choisir : ration']);
    expect(jeuDuClic(plaque)).toBeNull();
    presser('ration', 1);
    expect([plaque.disabled, plaque.dataset.bulle]).toEqual([true, 'À choisir : heros']);
    presser('heros', 0);
    expect([plaque.disabled, plaque.dataset.bulle]).toEqual([false, undefined]);
    expect(jeuDuClic(plaque)).toEqual({ type: 'verbe', args: ['b', 'x'] });
  });
});

describe('la valeur tenue d’un choix se distingue d’une valeur libre', () => {
  it('sa plaque se dit pressée (`aria-pressed`, que `plaques.css` tient armée) ; une libre, non', () => {
    const valeur = (id: string, presse: boolean): Bouton => ({ type: 'bouton', id, libelle: id, jeu: { type: 'verbe', args: [id] }, focus: false, presse, refus: null, detail: null, touche: null });
    const choix: Choix = { type: 'choix', id: 'dotations', ton: 'neutre', libelle: 'Dotations (2 au choix)', focus: false, refus: null, valeurs: [valeur('arc', true), valeur('tente', false)] };
    const racine = document.createElement('div');
    racine.innerHTML = dessinerLesElements([choix], DESSINS);
    const plaques = [...racine.querySelectorAll<HTMLElement>('.plaque')];
    expect(plaques.map((b) => [b.dataset.id, b.getAttribute('aria-pressed')])).toEqual([['arc', 'true'], ['tente', 'false']]);
  });
});

describe('ce qu’un jet éprouve', () => {
  it('dit le poste puis le Test, une seule fois quand ils portent le même nom', () => {
    expect([eprouve({ poste: { nom: 'Vigie' }, libelle: 'Perception' }), eprouve({ poste: { nom: 'Vigie' }, libelle: 'Vigie' }), eprouve({ libelle: 'Vigie' })])
      .toEqual([['Vigie', 'Perception'], ['Vigie'], ['Vigie']]);
  });
});

it('un bouton qui fait perdre quelque chose le dit d’abord à sa bulle, un second clic le joue, quel que soit le geste qu’il porte (#7827)', () => {
  const racine = document.createElement('div');
  const prendre = Object.assign(document.createElement('button'), { type: 'button' });
  prendre.dataset.confirme = 'Votre personnage est perdu.';
  racine.append(prendre);
  const geste = vi.fn();
  brancherLesElements(racine, vi.fn());
  racine.addEventListener('click', geste);
  prendre.click();
  expect([geste.mock.calls.length, prendre.dataset.bulle]).toEqual([0, 'Votre personnage est perdu.']);
  prendre.click();
  expect(geste).toHaveBeenCalledTimes(1);
});
