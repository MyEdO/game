import type { SolDuCombat } from './plateau';

/** Chaque navire du plateau `apres` du conteneur `conteneur` que le plateau `avant` dessinait ailleurs au même dessin
 *  (`TerrainEnVue.coques`, son `centre`) : chacun de ses éléments (`data-navire`) reposé d'un coup à son ancienne
 *  place, puis glissé à la nouvelle (`.glisse`, `pions.css`), comme les pions ; un navire qui a viré change de dessin et
 *  se pose à son arrivée. Rien ne glisse sous `prefers-reduced-motion`. */
export function glisserLesNavires(conteneur: HTMLElement, avant: SolDuCombat, apres: SolDuCombat): void {
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  for (const coque of apres.terrain.coques) {
    const ancienne = avant.terrain.coques.find((c) => c.id === coque.id);
    if (!ancienne || ancienne.dessin.svg !== coque.dessin.svg || ancienne.dessin.miroir !== coque.dessin.miroir) continue;
    const [[ax, ay], [bx, by]] = [apres.pied(...ancienne.centre, 1), apres.pied(...coque.centre, 1)];
    if (ax === bx && ay === by) continue;
    const elements = conteneur.querySelectorAll<SVGGElement>(`:scope > .plateau-sol [data-navire="${CSS.escape(coque.id)}"]`);
    for (const g of elements) g.style.transform = `translate(${+(ax - bx).toFixed(2)}px, ${+(ay - by).toFixed(2)}px)`;
    void conteneur.getBoundingClientRect();
    requestAnimationFrame(() => {
      for (const g of elements) {
        g.classList.add('glisse');
        g.style.transform = '';
        g.addEventListener('transitionend', () => g.classList.remove('glisse'), { once: true });
      }
    });
  }
}
