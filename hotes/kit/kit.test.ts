// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { apercuDe, esc, moinsPlus, portrait, reposerLesRondsDuZoom, rond, rondsDuZoom } from './kit';
import { ligneDeListe, plierLesLignes, defilerAuBesoin, montrerLesCochees } from './listes';
import { defile } from './pages';
import { reglette, sceau } from './marques';
import { champ, segments } from './saisies';
import { glose } from './textes';

/** Le fragment HTML `html` posé dans un conteneur. */
const poser = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  return hote;
};

describe('les primitives du kit', () => {
  it('la réglette borne sa part entre vide et pleine', () => {
    const curseur = (part: number) => poser(reglette(part)).querySelector<HTMLElement>('.reglette > i')!.style.left;
    expect([curseur(-1), curseur(0.5), curseur(3)]).toEqual(['0%', '50%', '100%']);
  });

  it('le rond est un bouton nommé : fermé, il ne se presse pas ; il porte un pictogramme ou un chiffre', () => {
    const ferme = poser(rond({ trace: '<path d="M1 1h2"/>' }, 'Journal', 'data-a="journal"', 'moyen', { ferme: true })).querySelector('button')!;
    expect([ferme.disabled, ferme.getAttribute('aria-label'), ferme.dataset.a]).toEqual([true, 'Journal', 'journal']);
    expect(poser(rond(2, 'Deux', '')).querySelector('button > div > b')?.textContent).toBe('2');
  });

  it('le rond en marque est une image nommée à l’habit du rond, qui ne se presse pas', () => {
    const r = poser(rond({ trace: '<path d="M1 1h2"/>' }, 'Fait', '', 'menu', { arme: true, marque: true }));
    const m = r.querySelector<HTMLElement>('.bouton-rond')!;
    expect([r.querySelector('button'), m.tagName, m.getAttribute('role'), m.getAttribute('aria-label'), m.dataset.bulle]).toEqual([null, 'SPAN', 'img', 'Fait', undefined]);
    expect(m.className).toBe(poser(rond({ trace: '<path d="M1 1h2"/>' }, 'Fait', '', 'menu', { arme: true })).querySelector('button')!.className);
  });

  it('les ronds du zoom reposés gardent le focus sur le rond qui le tenait, sauf fermé à sa borne (#6549)', () => {
    const dessins = { zoomAvant: { trace: '<path/>' }, zoomArriere: { trace: '<path/>' } };
    const hote = poser(rondsDuZoom(dessins));
    document.body.append(hote);
    /** Le rond de la pile posée qui tient le focus. */
    const focus = () => [...hote.querySelectorAll<HTMLElement>('[data-zoom]')].find((b) => b === document.activeElement)?.dataset.zoom ?? null;
    hote.querySelector<HTMLButtonElement>('[data-zoom="1"]')!.focus();
    reposerLesRondsDuZoom(hote.querySelector('.ronds-du-zoom')!, rondsDuZoom(dessins, { eloigner: false }));
    expect([hote.querySelectorAll('.ronds-du-zoom').length, focus()]).toEqual([1, '1']);
    reposerLesRondsDuZoom(hote.querySelector('.ronds-du-zoom')!, rondsDuZoom(dessins, { rapprocher: false }));
    expect([hote.querySelector<HTMLButtonElement>('[data-zoom="1"]')!.disabled, focus()]).toEqual([true, null]);
    hote.remove();
  });

  it('le −/+ ferme le rond du bord atteint', () => {
    const r = poser(moinsPlus('<b>0</b>', { dessins: { moins: { trace: '<path/>' }, plus: { trace: '<path/>' } }, attrsMoins: 'data-a="moins"', attrsPlus: 'data-a="plus"', moins: false }));
    expect([...r.querySelectorAll('button')].map((b) => [b.dataset.a, b.disabled])).toEqual([['moins', true], ['plus', false]]);
  });

  it('les segments font de chaque valeur un bouton à sa clé, la tenue pressée', () => {
    const s = poser(segments([['fer', 'Fer'], ['bois', 'Bois']], 'bois', 'data-a="matiere"'));
    expect([...s.querySelectorAll('button')].map((b) => [b.dataset.a, b.dataset.k, b.getAttribute('aria-pressed')])).toEqual([['matiere', 'fer', 'false'], ['matiere', 'bois', 'true']]);
  });

  it('le champ est une saisie de texte qui garde sa valeur ou son attente, échappées', () => {
    const c = poser(champ('Nom', 'data-a="nom"', { valeur: 'Bjorn "le Roux"', attente: 'Un nom…' }));
    const saisie = c.querySelector<HTMLInputElement>('label.champ > input')!;
    expect([saisie.value, saisie.placeholder, saisie.dataset.a, c.querySelector('.rubrique')?.textContent]).toEqual(['Bjorn "le Roux"', 'Un nom…', 'nom', 'Nom']);
    expect(c.querySelector('.curseur-texte')).toBeNull();
  });

  it('le champ en saisie garde sa saisie et dessine sa valeur, échappée, suivie d’un curseur fixe, cachée aux lecteurs d’écran', () => {
    const c = poser(champ('Nom', '', { valeur: 'Bjorn <le Roux>', enSaisie: true }));
    const dessin = c.querySelector<HTMLElement>('label.champ.en-saisie > .valeur-saisie')!;
    expect([c.querySelector<HTMLInputElement>('label.champ > input')!.value, dessin.textContent, dessin.lastElementChild?.className, dessin.getAttribute('aria-hidden')])
      .toEqual(['Bjorn <le Roux>', 'Bjorn <le Roux>', 'curseur-texte', 'true']);
  });

  it('la ligne de liste dit son choix, son refus en bulle, et porte son aperçu', () => {
    const l = poser(ligneDeListe({ nom: 'Lettrés', choisie: true, refus: 'Maxi atteint', apercu: { nom: 'Lettrés' } })).querySelector<HTMLElement>('.ligne-de-liste')!;
    expect([l.classList.contains('choisie'), l.classList.contains('refusee'), l.dataset.bulle, JSON.parse(l.dataset.apercu!).nom]).toEqual([true, true, 'Maxi atteint', 'Lettrés']);
  });

  it('plierLesLignes passe sur deux lignes le nom qui en prend deux une fois libre de se couper, pas celui qui tient ni la ligne à précision', () => {
    const racine = poser(`<div>${ligneDeListe({ nom: 'Métier (Imprimerie)' })}${ligneDeListe({ nom: 'Calme' })}${ligneDeListe({ nom: 'Art', precision: 'Peinture' })}</div>`);
    const noms = [...racine.querySelectorAll<HTMLElement>('.ligne-de-liste > .n')];
    document.body.append(racine);
    noms.forEach((n, k) => { n.style.lineHeight = '19px'; Object.defineProperty(n, 'offsetHeight', { value: k === 1 ? 19 : 38 }); });
    plierLesLignes(racine);
    expect(noms.map((n) => n.parentElement!.classList.contains('a-deux-lignes'))).toEqual([true, false, false]);
  });

  it('defilerAuBesoin fait défiler la liste au besoin qui dépasse sa hauteur, et laisse celle qui y tient', () => {
    const racine = poser('<div class="defile-au-besoin"></div><div class="defile-au-besoin"></div>');
    const listes = [...racine.querySelectorAll<HTMLElement>('.defile-au-besoin')];
    listes.forEach((l, i) => Object.defineProperties(l, { clientHeight: { value: 100 }, scrollHeight: { value: [140, 100][i] } }));
    defilerAuBesoin(racine);
    expect(listes.map((l) => [l.classList.contains('defile'), l.dataset.defile])).toEqual([[true, 'liste'], [false, undefined]]);
  });

  it('montrerLesCochees amène au plus court la ligne cochée de chaque liste défilante en vue, à l’échelle de la scène ; une liste sans cochée ou qui la montre ne bouge pas', () => {
    const lignes = (cochee: number) => Array.from({ length: 10 }, (_, k) => ligneDeListe({ nom: `L${k}`, choisie: k === cochee })).join('');
    const racine = poser(`${defile(lignes(7), { liste: true })}${defile(lignes(1), { liste: true })}${defile(lignes(2), { liste: true })}${defile(lignes(-1), { liste: true })}`);
    const echelle = 2;
    const listes = [...racine.querySelectorAll<HTMLElement>('[data-defile="liste"]')];
    listes.forEach((l, i) => {
      l.scrollTop = [0, 80, 20, 0][i];
      Object.defineProperties(l, { offsetHeight: { value: 100 }, clientHeight: { value: 100 } });
      l.getBoundingClientRect = () => ({ top: 0, height: 100 * echelle }) as DOMRect;
      l.querySelectorAll<HTMLElement>('.ligne-de-liste').forEach((x, k) => {
        x.getBoundingClientRect = () => ({ top: (k * 20 - l.scrollTop) * echelle, height: 20 * echelle }) as DOMRect;
      });
    });
    montrerLesCochees(racine);
    expect(listes.map((l) => l.scrollTop)).toEqual([60, 20, 20, 0]);
  });

  it('le sceau écrit un chiffre, nombre ou chiffres écrits, et grave un pictogramme', () => {
    const contenu = (c: Parameters<typeof sceau>[0]) => poser(sceau(c, 'grand')).querySelector('.sceau')!;
    expect([contenu(7), contenu('05')].map((e) => e.querySelector('b')?.textContent)).toEqual(['7', '05']);
    expect(contenu({ trace: '<path d="M0 0"/>' }).querySelector('svg[data-primitive="picto"]')).not.toBeNull();
    expect(contenu('').children.length).toBe(0);
  });

  it('le portrait d’une place libre est de fer, vide ; choisi, il porte son halo', () => {
    expect(poser(portrait('<svg></svg>', 'libre', { taille: 'grand' })).querySelector('.portrait.fer.vide')).not.toBeNull();
    expect(poser(portrait('<svg></svg>', 'groupe', { taille: 'grand', choisi: true })).querySelector('.portrait.laiton.groupe.choisi')).not.toBeNull();
  });

  it('esc échappe ce que le HTML lirait comme balise, entité ou fin d’attribut', () => {
    expect(esc('<b a="1">&</b>')).toBe('&lt;b a=&quot;1&quot;&gt;&amp;&lt;/b&gt;');
    expect(poser(`<span title="${esc('"><i>')}">${esc('<i>x</i>')}</span>`).querySelector('span')!.textContent).toBe('<i>x</i>');
  });

  it('la glose est une note à sa variante', () => {
    expect(poser(glose({ texte: 'Coûte 20 PX', variante: 'avertissement' })).querySelector('.glose.avertissement')?.textContent).toBe('Coûte 20 PX');
  });

  it('l’aperçu d’une chose se relit tel quel sur son porteur', () => {
    const a = { nom: 'Épée « longue »', nature: 'Arme', texte: 'Dégâts +4 & <rapide>' };
    expect(JSON.parse(poser(`<span${apercuDe(a)}></span>`).querySelector('span')!.dataset.apercu!)).toEqual(a);
  });
});
