// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { apercuDe, cadre, caseObjet, esc, fondDeCarton, glose, jauge, onglets, plaque } from './kit';

/** Le fragment HTML `html` posé dans un conteneur. */
const poser = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  return hote;
};

describe('les primitives du kit', () => {
  it('la plaque est un bouton : fermée, il ne se presse pas ; armée, elle porte l’appel principal', () => {
    const fermee = poser(plaque('Partir', 'data-a="partir"', { fermee: true })).querySelector('button')!;
    const armee = poser(plaque('Partir', 'data-a="partir"', { armee: true })).querySelector('button')!;
    expect(fermee.disabled).toBe(true);
    expect(fermee.classList.contains('fermee')).toBe(true);
    expect(armee.disabled).toBe(false);
    expect(armee.classList.contains('armee')).toBe(true);
    expect(armee.dataset.a).toBe('partir');
  });

  it('la jauge borne sa part entre vide et pleine', () => {
    const largeur = (part: number) => poser(jauge(part)).querySelector<HTMLElement>('.jauge > i')!.style.width;
    expect([largeur(-1), largeur(0.25), largeur(2)]).toEqual(['0%', '25%', '100%']);
  });

  it('le cadre pose son contenu dans son fond, et son ruban sur lui', () => {
    const c = poser(cadre('<p>corps</p>', { ruban: 'Titre', fond: 'parchemin' })).firstElementChild!;
    expect(c.querySelector(':scope > .fond.parchemin > p')?.textContent).toBe('corps');
    expect(c.querySelector(':scope > .ruban')?.textContent).toBe('Titre');
  });

  it('esc échappe ce que le HTML lirait comme balise, entité ou fin d’attribut', () => {
    expect(esc('<b a="1">&</b>')).toBe('&lt;b a=&quot;1&quot;&gt;&amp;&lt;/b&gt;');
    expect(poser(`<span title="${esc('"><i>')}">${esc('<i>x</i>')}</span>`).querySelector('span')!.textContent).toBe('<i>x</i>');
  });

  it('la glose est une note à sa variante', () => {
    expect(poser(glose('Coûte 20 PX', 'avertissement')).querySelector('.glose.avertissement')?.textContent).toBe('Coûte 20 PX');
  });

  it('l’aperçu d’une chose se relit tel quel sur son porteur', () => {
    const a = { nom: 'Épée « longue »', nature: 'Arme', texte: 'Dégâts +4 & <rapide>' };
    expect(JSON.parse(poser(`<span${apercuDe(a)}></span>`).querySelector('span')!.dataset.apercu!)).toEqual(a);
  });

  it('la case d’objet montre son pictogramme, son compte et son nom ; un `refus` la ferme et se dit en bulle', () => {
    const c = poser(caseObjet({ icone: '<path d="M1 1h2"/>', nom: 'Potion <soin>', apercu: { nom: 'Potion' }, compte: 3, attrs: 'data-a="utiliser"', refus: 'Sac plein' }));
    const boite = c.querySelector<HTMLButtonElement>('.case-objet.petite > button.boite-objet')!;
    expect([boite.disabled, boite.dataset.bulle, boite.dataset.a, boite.querySelector('em')?.textContent]).toEqual([true, 'Sac plein', 'utiliser', '3']);
    expect(c.querySelector('.nom-objet')?.textContent).toBe('Potion <soin>');
    expect(poser(caseObjet({ nom: 'Vide', apercu: { nom: 'Vide' } })).querySelector('.case-objet.vide > span.boite-objet > svg')).toBeNull();
  });

  it('les onglets font de l’actif le ruban, des autres des plaques qui portent leur clé', () => {
    const o = poser(onglets([['talents', 'Talents'], ['sorts', 'Sorts']], 'talents')).querySelector('.onglets')!;
    expect(o.querySelector(':scope > .ruban')?.textContent).toBe('Talents');
    expect([...o.querySelectorAll<HTMLButtonElement>(':scope > button.plaque')].map((b) => b.dataset.k)).toEqual(['sorts']);
  });

  it('le fond du carton pose sa vignette, sa tête, son texte et ses gestes à leurs places', () => {
    const f = poser(fondDeCarton({ vignette: '<svg></svg>', titre: 'Le pont', surTitre: 'Salle 1', texte: '<p>Récit</p>', gestes: '<button>Continuer</button>' }));
    expect([...f.querySelectorAll<HTMLElement>(':scope > .place-carton')].map((p) => p.dataset.place)).toEqual(['vignette', 'tete', 'texte', 'gestes']);
    expect(f.querySelector('[data-place="vignette"] > svg')).not.toBeNull();
    expect(f.querySelector('[data-place="tete"] .nom-propre')?.textContent).toBe('Le pont');
    expect(f.querySelector('[data-place="gestes"] > .gestes > button')?.textContent).toBe('Continuer');
  });
});
