/** Un film du jeu devant la page (`scripts/web/films.mjs`) : il part seul, se passe d'une pression, d'Échap ou d'Entrée, et rend la main à sa fin. MyEdO/game#7875 */
import { monterLeGabarit } from '../kit/gabarits';
import { poserLEcran } from '../kit/pose';
import { dessinsSansPartie } from './page';

/** Montre sous `racine` le film `id`, puis joue `suite` ; sur-le-champ si le jeu n'en a pas, ou si la page a été construite sans lui (`data-films`). */
export function projeterLeFilm(racine: HTMLElement, id: string | undefined, vie: AbortSignal, suite: () => void): void {
  if (!id || !racine.closest<HTMLElement>('[data-films]')?.dataset.films?.split(' ').includes(id)) return suite();
  const controle = new AbortController(), signal = AbortSignal.any([vie, controle.signal]);
  const ecran = Object.assign(document.createElement('section'), { className: 'film-du-jeu' });
  const image = Object.assign(document.createElement('iframe'), { src: `films/${id}/index.html`, title: 'Film', allow: 'autoplay', tabIndex: -1 });
  const barre = document.createElement('div');
  barre.className = 'en-scene gs-commandes';
  ecran.append(image, barre);
  racine.append(ecran);
  poserLEcran(barre, monterLeGabarit('film', { passer: 'Passer' }, dessinsSansPartie()));
  const finir = () => {
    if (signal.aborted) return;
    controle.abort();
    ecran.remove();
    suite();
  };
  vie.addEventListener('abort', () => ecran.remove(), { signal: controle.signal });
  barre.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-passer]')) finir(); }, { signal });
  addEventListener('message', ({ source, data }: MessageEvent<{ film?: unknown } | null>) => { if (source === image.contentWindow && data?.film === 'fini') finir(); }, { signal });
  addEventListener('keydown', (e) => {
    e.stopImmediatePropagation();
    if (e.key !== 'Escape' && e.key !== 'Enter') return;
    e.preventDefault();
    finir();
  }, { signal, capture: true });
  barre.querySelector<HTMLElement>('[data-passer]')!.focus();
}
