// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Element, Formulaire } from '../../src/hote/elements';
import { appelDuFormulaire, brancherLesElements, type DessinsDeLHote } from './elements';
import { aLaSuite } from './elementsDeScene';

const DESSINS: DessinsDeLHote = {
  icone: (id) => ({ trace: `<path data-icone="${id}"/>` }), fond: (id) => `<i data-fond="${id}"></i>`, paysage: (c) => `<i data-paysage="${c.join(' ')}"></i>`,
  portrait: (id) => `<b data-portrait="${id}"></b>`, motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 100, hauteur: 50 },
};
const commun = { ton: 'neutre', detail: null } as const;
const monter = (els: readonly Element[]): HTMLElement => Object.assign(document.createElement('div'), { innerHTML: aLaSuite(els, DESSINS) });

const FORMULAIRE: Formulaire = {
  ...commun, type: 'formulaire', id: 'nommer', libelle: 'Nommer', verbe: 'nommer', refus: null, focus: false, principal: false, champs: [
    { type: 'fixe', id: 'qui', nom: 'qui', valeur: { id: 7 }, optionnel: false },
    { type: 'saisieChoix', id: 'camp', nom: 'camp', libelle: 'Camp', optionnel: false, attente: 'Choisissez un camp.', valeurs: [
      { libelle: 'Bourg', valeur: 'bourg', refus: null, detail: 'Au nord', presse: false }, { libelle: 'Port', valeur: 'port', refus: 'Déjà pris', detail: null, presse: false }] },
    { type: 'saisieNombre', id: 'age', nom: 'age', libelle: 'Âge', optionnel: false, valeur: 20, min: 16, max: 90, pas: 1 },
    { type: 'saisieMultiligne', id: 'note', nom: 'note', libelle: 'Note', optionnel: true, valeur: '' },
  ],
} as unknown as Formulaire;

describe('les éléments de l’hôte en scène (MyEdO/game#7875)', () => {
  it('un formulaire attend sa saisie à choix requise, puis joue ses valeurs dans l’ordre ; une valeur fermée ne se prend pas et dit pourquoi', () => {
    const page = monter([FORMULAIRE]), joues: unknown[] = [];
    document.body.replaceChildren(page);
    brancherLesElements(page, (jeu) => joues.push(jeu));
    const jouer = page.querySelector<HTMLElement>('[data-a="formulaire"]')!, [bourg, port] = [...page.querySelectorAll<HTMLElement>('.gs-puces button')];
    expect([jouer.getAttribute('aria-disabled'), jouer.dataset.bulle, port.dataset.bulle, bourg.dataset.bulle]).toEqual(['true', 'Choisissez un camp.', 'Déjà pris', 'Au nord']);
    jouer.click();
    port.click();
    expect([joues, port.getAttribute('aria-pressed')]).toEqual([[], 'false']);
    bourg.click();
    expect([bourg.getAttribute('aria-pressed'), jouer.getAttribute('aria-disabled')]).toEqual(['true', null]);
    jouer.click();
    expect(joues).toEqual([{ type: 'nommer', args: [{ id: 7 }, 'bourg', 20] }]);
    expect(appelDuFormulaire(page.querySelector('form')!)).toEqual(joues[0]);
  });

  it('chaque sorte d’élément a sa pièce, et aucune n’emprunte celles d’un autre kit', () => {
    const page = monter([
      { ...commun, type: 'puce', id: 'a', libelle: 'Force', valeur: '3', jeu: null }, { ...commun, type: 'puce', id: 'b', libelle: 'Ruse', valeur: null, jeu: null },
      { ...commun, type: 'jauge', id: 'charge', libelle: 'Charge', courant: 9, max: 6, texte: '9 sur 6' },
      { ...commun, type: 'curseur', id: 'volume', libelle: 'Volume', verbe: 'regler', arguments: ['volume'], valeur: 4, min: 0, max: 10, pas: 1, refus: null },
      { type: 'portrait', id: 'p', combattant: 'karl' }, { type: 'icone', id: 'i', icone: 'action/attaquer' }, { type: 'fond', id: 'f', fond: 'rue' }, { type: 'paysage', id: 'y', paysage: ['ciel', 'ville'] },
    ] as unknown as Element[]);
    expect([...page.querySelectorAll('.gs-puces')].map((p) => p.children.length)).toEqual([2]);
    expect([page.querySelector('.gs-mesure')!.textContent!.includes('9 sur 6'), page.querySelector<HTMLElement>('[data-curseur]')!.dataset.curseur]).toEqual([true, '{"type":"regler","args":["volume"]}']);
    expect(['[data-portrait="karl"]', '[data-icone="action/attaquer"]', '[data-fond="rue"]', '[data-paysage="ciel ville"]'].map((s) => page.querySelectorAll(s).length)).toEqual([1, 1, 1, 1]);
  });
});
