// @vitest-environment jsdom
// MyEdO/game#5205, MyEdO/game#5236
import { describe, expect, it } from 'vitest';
import type { Formulaire, Saisie } from '../../src/hote/elements';
import { appelDuFormulaire, dessinerLesElements, type DessinsDeLHote } from './elements';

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

describe('les saisies d’un formulaire lues comme Godot les lit (`saisie.gd`)', () => {
  it('une saisie objet : un champ optionnel vide en est absent, un champ requis vide vaut null', () => {
    const objet: Saisie = { type: 'saisieObjet', id: 'o', ton: 'neutre', nom: 'patch', optionnel: false, libelle: 'patch', champs: [texte('libre', true), texte('requis', false), texte('dit', true, 'oui')] };
    expect(appelDuFormulaire(formulaireRendu('verbe', [objet]))).toEqual({ type: 'verbe', args: [{ requis: null, dit: 'oui' }] });
  });

  it('une saisie JSON illisible part null', () => {
    const json: Saisie = { type: 'saisieJson', id: 'j', ton: 'neutre', nom: 'roll', optionnel: false, libelle: 'roll', valeur: '' };
    const form = formulaireRendu('verbe', [json, texte('dit', false, 'oui')]);
    form.querySelector<HTMLInputElement>('[data-saisie="saisieJson"] input')!.value = '{illisible';
    expect(appelDuFormulaire(form)).toEqual({ type: 'verbe', args: [null, 'oui'] });
  });
});
