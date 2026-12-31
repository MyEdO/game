// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { apercuDe } from './kit';
import { mention } from './listes';
import { gloserAvec, gloserUneFois, installerLesSurvols } from './survols';

/** La bulle et l'aperçu que ce fichier pose, les derniers de la page (`isolate: false` la partage entre fichiers). */
let bulle: HTMLElement;
let apercu: HTMLElement;
beforeAll(() => {
  installerLesSurvols();
  const derniere = (classe: string) => [...document.querySelectorAll<HTMLElement>(classe)].pop()!;
  bulle = derniere('.bulle-du-jeu');
  apercu = derniere('.apercu-du-jeu');
});
afterAll(() => { bulle.remove(); apercu.remove(); });

/** Le fragment `html` posé dans la page, puis son premier élément survolé. */
const survoler = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  document.body.append(hote);
  hote.firstElementChild!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
};

describe('les survols du kit', () => {
  it('au focus, la bulle suit qui parcourt la page aux touches, jamais le focus rendu après un geste', () => {
    survoler('<p></p>');
    const bouton = document.body.appendChild(Object.assign(document.createElement('button'), { textContent: 'Auberge' }));
    bouton.dataset.bulle = 'Auberge (E)';
    const auFocus = (key: string) => {
      bouton.blur();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      bouton.focus();
      return !bulle.hidden;
    };
    expect([auFocus('e'), auFocus('Tab')]).toEqual([false, true]);
    bouton.remove();
  });

  it('posent la bulle d’un `[data-bulle]` survolé, son texte dedans', () => {
    survoler('<span data-bulle="Bonus de Force">BF</span>');
    expect([bulle.hidden, bulle.textContent, apercu.hidden]).toEqual([false, 'Bonus de Force', true]);
  });

  it('posent l’aperçu d’un `[data-apercu]` survolé : son nom, sa nature, son texte rendu, et la bulle du porteur au pied', () => {
    survoler(`<button data-bulle="Trop cher"${apercuDe({ nom: 'Épée', nature: 'Arme', texte: 'Dégâts **+4** \\*' })}>Acheter</button>`);
    expect([apercu.hidden, bulle.hidden]).toEqual([false, true]);
    expect(apercu.querySelector('.tete .nom-propre')?.textContent).toBe('Épée');
    expect(apercu.querySelector('.tete .sous-titre')?.textContent).toBe('Arme');
    expect(apercu.querySelector('.corps-apercu > p.prose')?.innerHTML, 'son gras rendu, un signe échappé tel quel').toBe('Dégâts <b>+4</b> *');
    expect(apercu.querySelector('.pied')?.textContent).toBe('Trop cher');
  });

  it('ne posent pas l’aperçu d’une chose dont le détail est déjà montré (choisie, pressée, marquée), mais sa bulle de refus', () => {
    const a = apercuDe({ nom: 'Épée', nature: 'Arme', texte: 'Dégâts +4' });
    survoler(`<div class="ligne-de-liste choisie"${a}>Épée</div>`);
    const choisie = [apercu.hidden, bulle.hidden];
    survoler(`<button aria-pressed="true"${a}>Épée</button>`);
    const pressee = [apercu.hidden, bulle.hidden];
    survoler(`<div class="carac marquee"${a}>CC</div>`);
    const marquee = [apercu.hidden, bulle.hidden];
    survoler(`<div class="ligne-de-liste choisie refusee" data-bulle="Trop cher"${a}>Épée</div>`);
    expect([choisie, pressee, marquee, [apercu.hidden, bulle.hidden, bulle.textContent]]).toEqual([[true, true], [true, true], [true, true], [true, false, 'Trop cher']]);
    survoler(`<button aria-pressed="false"${a}>Épée</button>`);
    expect(apercu.hidden, 'non pressée, l’aperçu se pose').toBe(false);
    survoler(mention({ genre: 'talent', nom: 'Seconde vue', choisie: true, apercu: { nom: 'Seconde vue' } }));
    expect(apercu.hidden, 'la mention choisie ne pose pas le sien').toBe(true);
    survoler(mention({ genre: 'talent', nom: 'Seconde vue', refus: 'Maxi atteint', apercu: { nom: 'Seconde vue' } }));
    expect([apercu.hidden, apercu.querySelector('.pied')?.textContent], 'la mention refusée pose le sien, son refus au pied').toEqual([false, 'Maxi atteint']);
  });

  describe('au doigt', () => {
    /** Le fragment `html` posé dans la page : son premier élément, le nombre de ses clics joués. */
    const poser = (html: string) => {
      const hote = document.createElement('div');
      hote.innerHTML = html;
      document.body.append(hote);
      const cible = hote.firstElementChild as HTMLElement;
      const clics = vi.fn();
      cible.addEventListener('click', clics);
      return { cible, clics };
    };
    const pointeur = (cible: Element, type: string, x = 0) => cible.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: x }));
    /** Le toucher de `cible` pendant `duree` ms, puis ce que le navigateur en tire : le survol et le clic, sauf refusée. */
    const toucher = (cible: HTMLElement, duree = 50) => {
      pointeur(cible, 'pointerdown');
      vi.advanceTimersByTime(duree);
      pointeur(cible, 'pointerup');
      if (cible.matches(':disabled')) return;
      cible.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      cible.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    };
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => {
      vi.useRealTimers();
      document.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse' }));
    });

    it('un toucher bref montre un mot et le motif d’un geste refusé ; le toucher suivant cache', () => {
      toucher(poser('<span data-bulle="Bonus de Force">BF</span>').cible);
      expect([bulle.hidden, bulle.textContent]).toEqual([false, 'Bonus de Force']);
      toucher(poser('<p>rien</p>').cible);
      expect(bulle.hidden).toBe(true);
      toucher(poser('<button disabled data-jeu="{}" data-bulle="Hors de portée">Charger</button>').cible);
      expect([bulle.hidden, bulle.textContent]).toEqual([false, 'Hors de portée']);
    });

    it('un toucher bref joue le geste sans rien laisser à l’écran ; un appui long montre son aperçu sans le jouer', () => {
      const { cible, clics } = poser(`<button${apercuDe({ nom: 'Épée' })}>Épée</button>`);
      toucher(cible);
      expect([clics.mock.calls.length, apercu.hidden]).toEqual([1, true]);
      toucher(cible, 500);
      expect([clics.mock.calls.length, apercu.hidden]).toEqual([1, false]);
      toucher(cible);
      expect([clics.mock.calls.length, apercu.hidden]).toEqual([2, true]);
    });

    it('un appui long rend le clic droit de ce qui s’ouvre ainsi (`data-menu`), sans jouer son geste (MyEdO/game#7778)', () => {
      const { cible, clics } = poser('<div data-menu="rapide/0"><button data-bulle="Fléchette">1</button></div>');
      const ouvertures = vi.fn();
      // Chaque fichier de tests qui a posé les survols sur la page partagée (`isolate: false`) y rend son clic droit.
      cible.addEventListener('contextmenu', ouvertures);
      const bouton = cible.querySelector('button')!;
      toucher(bouton);
      expect([clics.mock.calls.length, ouvertures.mock.calls.length > 0]).toEqual([1, false]);
      toucher(bouton, 500);
      expect([clics.mock.calls.length, ouvertures.mock.calls.length > 0]).toEqual([1, true]);
    });

    it('un appui long sur un geste qui n’a rien à montrer le joue ; un doigt qui glisse ne montre rien', () => {
      const { cible, clics } = poser('<button>Continuer</button>');
      toucher(cible, 500);
      expect(clics).toHaveBeenCalledOnce();
      const mot = poser('<span data-bulle="Bonus de Force">BF</span>').cible;
      pointeur(mot, 'pointerdown');
      pointeur(mot, 'pointermove', 30);
      vi.advanceTimersByTime(500);
      pointeur(mot, 'pointerup', 30);
      expect(bulle.hidden).toBe(true);
    });
  });

  it('près d’un bord, la bulle reste dans l’écran et sa pointe montre le porteur sans quitter la bulle', () => {
    const rect = (left: number, top: number, width: number, height: number) => DOMRect.fromRect({ x: left, y: top, width, height });
    const hote = document.createElement('div');
    hote.innerHTML = '<span data-bulle="Fermer ce panneau">x</span>';
    document.body.append(hote);
    const porteur = hote.firstElementChild as HTMLElement;
    const espions = [vi.spyOn(porteur, 'getBoundingClientRect').mockReturnValue(rect(window.innerWidth - 22, 200, 20, 20)), vi.spyOn(bulle, 'getBoundingClientRect').mockReturnValue(rect(0, 0, 200, 24))];
    porteur.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    const gauche = parseFloat(bulle.style.left);
    const pointe = parseFloat(bulle.style.getPropertyValue('--pointe'));
    espions.forEach((e) => e.mockRestore());
    expect(gauche + 200).toBeLessThanOrEqual(window.innerWidth);
    expect(pointe).toBe(Math.min(100 - 10, window.innerWidth - 12 - (gauche + 100)));
  });

  it('se cachent hors de tout porteur', () => {
    survoler('<span>rien</span>');
    expect([bulle.hidden, apercu.hidden]).toEqual([true, true]);
  });

  it('le glossaire pose une bulle sur chaque abréviation des textes, hors des boutons et des saisies', () => {
    const racine = document.createElement('div');
    racine.innerHTML = '<p>BF et Enc. ; ABF</p><button>BF</button><textarea>BF 3</textarea>';
    gloserAvec({ BF: 'Bonus de Force', 'Enc.': 'Encombrement' })(racine);
    expect([...racine.querySelectorAll<HTMLElement>('abbr')].map((a) => [a.textContent, a.dataset.bulle])).toEqual([['BF', 'Bonus de Force'], ['Enc.', 'Encombrement']]);
    expect(racine.querySelector('textarea')!.value).toBe('BF 3');
  });

  it('restent quand autre chose défile, se cachent quand ce qu’ils qualifient bouge', () => {
    survoler('<span data-bulle="Bonus de Force">BF</span>');
    const porteur = document.body.lastElementChild!.firstElementChild!;
    document.dispatchEvent(new Event('scroll'));
    expect(bulle.hidden).toBe(false);
    porteur.getBoundingClientRect = () => new DOMRect(0, -40, 0, 0);
    document.dispatchEvent(new Event('scroll'));
    expect(bulle.hidden).toBe(true);
  });

  it('un texte glosé reste une seule pièce de la boîte flexible qui le porte', () => {
    const racine = document.createElement('div');
    racine.innerHTML = '<b style="display:flex"><i></i>900 CO chacun</b><p>900 CO chacun</p>';
    document.body.append(racine);
    gloserAvec({ CO: 'Couronnes d’or' })(racine);
    expect([...racine.children].map((e) => [...e.childNodes].map((n) => n.textContent))).toEqual([['', '900\u00a0CO chacun'], ['900\u00a0', 'CO', ' chacun']]);
  });

  it('la ponctuation haute et les guillemets d’un texte, d’une bulle et d’un aperçu ne quittent pas leur mot ; une saisie garde les siens', () => {
    const racine = document.createElement('div');
    racine.innerHTML = '<p>La « Gang » : 3 ; sinon ?</p><textarea>a : b</textarea>';
    gloserAvec({})(racine);
    expect([...racine.children].map((e) => e.textContent)).toEqual(['La «\u00a0Gang\u00a0»\u00a0: 3\u00a0; sinon\u00a0?', 'a : b']);
    survoler('<span data-bulle="Finir le tour ?">Fin</span>');
    expect(bulle.textContent).toBe('Finir le tour\u00a0?');
    survoler(`<button${apercuDe({ nom: 'Épée', nature: 'Arme', texte: 'Dégâts : +4' })}>Voir</button>`);
    expect(apercu.querySelector('.corps-apercu > p.prose')?.textContent).toBe('Dégâts\u00a0: +4');
  });

  it('un nombre ne quitte pas la monnaie qu’il compte en toutes lettres (#7951)', () => {
    survoler('<span data-bulle="9 couronnes 1 pistole 9 sous, 2 soupes">Bourse</span>');
    expect(bulle.textContent).toBe('9\u00a0couronnes 1\u00a0pistole 9\u00a0sous, 2 soupes');
  });

  it('un nombre ne quitte pas son unité, ni « CO » la somme qui la suit (#7160)', () => {
    survoler('<span data-bulle="Barge · 3 CO 8 sc, 12 km, 4 j">Barge</span>');
    expect(bulle.textContent).toBe('Barge · 3\u00a0CO\u00a08\u00a0sc, 12\u00a0km, 4\u00a0j');
  });
});

it('une ligne déjà glosée reprend sa glose, sans la refaire', () => {
  const faire = vi.fn((ligne: HTMLElement) => { ligne.innerHTML = `<b>${ligne.innerHTML}</b>`; }), gloser = gloserUneFois(faire);
  const rendues = ['Paré', 'Touché', 'Paré'].map((texte) => { const ligne = document.createElement('p'); ligne.textContent = texte; gloser(ligne); return ligne.innerHTML; });
  expect(rendues).toEqual(['<b>Paré</b>', '<b>Touché</b>', '<b>Paré</b>']);
  expect(faire).toHaveBeenCalledTimes(2);
});
