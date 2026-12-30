// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { DessinsDeLHote } from './elements';
import * as pieces from './piecesDeScene';
import { planche } from './planche';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '<path d="M4 4h16"/>' }), fond: () => '', paysage: () => '', portrait: () => '<i></i>',
  motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 },
};

/** Ce que `piecesDeScene.ts` exporte sans en faire une pièce : ce qu'une autre pièce emploie, et les fonds et la page qui tiennent l'écran entier. */
const HORS_DE_LA_PLANCHE = new Set(['gesteDuBoutonDeScene', 'auSurvol', 'peinture', 'signeDeScene', 'piedDeScene', 'gravureDeScene', 'fondDeLEmpire', 'troupeDeScene', 'pageDeScene']);

describe('la planche du kit', () => {
  const page = document.createElement('div');
  page.innerHTML = planche(DESSINS);

  it.each(Object.keys(pieces).filter((n) => !HORS_DE_LA_PLANCHE.has(n)))('montre la pièce %s sous son appel', (n) => {
    expect(page.querySelector(`[data-primitive="${n}"]`)?.textContent).toContain(n);
  });
});
