// @vitest-environment jsdom
/** Le film du jeu devant la page : absent, la suite se joue ; présent, la pression, la touche ou sa fin la rend, une seule fois. MyEdO/game#7875 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { projeterLeFilm } from './film';

describe('le film du jeu (MyEdO/game#7875)', () => {
  let suite: ReturnType<typeof vi.fn<() => void>>;
  const page = (films?: string) => {
    document.body.innerHTML = `<main data-theme="campagne"${films ? ` data-films="${films}"` : ''}></main>`;
    return document.querySelector('main')!;
  };
  const film = () => document.querySelector<HTMLIFrameElement>('.film-du-jeu iframe');
  beforeEach(() => { suite = vi.fn<() => void>(); });

  it.each([['sans film nommé', undefined, 'ouverture'], ['d’une page construite sans ses films', 'ouverture', undefined], ['que la page n’a pas', 'mordheim', 'ouverture']])('%s, la suite se joue sur-le-champ', (_, id, films) => {
    projeterLeFilm(page(films), id, new AbortController().signal, suite);
    expect([film(), suite.mock.calls.length]).toEqual([null, 1]);
  });

  it.each<[string, () => void]>([
    ['« Passer »', () => document.querySelector<HTMLElement>('[data-passer]')!.click()],
    ['Échap', () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))],
    ['Entrée', () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))],
    ['la fin du film', () => window.dispatchEvent(new MessageEvent('message', { source: film()!.contentWindow, data: { film: 'fini' } }))],
  ])('%s rend la main, une fois', (_, geste) => {
    projeterLeFilm(page('ouverture mordheim'), 'mordheim', new AbortController().signal, suite);
    expect(film()!.getAttribute('src')).toBe('films/mordheim/index.html');
    window.dispatchEvent(new MessageEvent('message', { data: { film: 'fini' } }));
    expect(suite, 'un message d’ailleurs ne finit rien').not.toHaveBeenCalled();
    geste();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect([film(), suite.mock.calls.length]).toEqual([null, 1]);
  });

  it('une page qui se ferme retire son film sans jouer la suite', () => {
    const vie = new AbortController();
    projeterLeFilm(page('ouverture'), 'ouverture', vie.signal, suite);
    vie.abort();
    expect([film(), suite.mock.calls.length]).toEqual([null, 0]);
  });
});
