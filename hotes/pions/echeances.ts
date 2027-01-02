/**
 * LES ÉCHÉANCES : ce qui se joue à son heure, au plus tard à l'image qui la suit. Les minuteurs d'une page chargée prennent
 * du retard sur ses images : l'arme attendrait sur sa cible l'éclat de son choc. MyEdO/game#7981
 */
export interface Echeances {
  /** Combien attendent leur heure. */
  readonly nombre: number;
  /** `faire` jouée dans `ms` millisecondes ; rend son rang. */
  poser(faire: () => void, ms: number): number;
  /** Celle de ce `rang` n'aura pas lieu. */
  lever(rang: number): void;
  /** Aucune n'aura lieu. */
  vider(): void;
}

export function tenirLesEcheances(): Echeances {
  const dues = new Map<number, { a: number; faire: () => void }>();
  let image = 0;
  const lever = (rang: number) => {
    clearTimeout(rang);
    dues.delete(rang);
    if (dues.size) return;
    cancelAnimationFrame(image);
    image = 0;
  };
  const jouer = (rang: number) => {
    const due = dues.get(rang);
    lever(rang);
    due?.faire();
  };
  const regarder = () => {
    image = 0;
    const maintenant = performance.now();
    [...dues].filter(([, { a }]) => a <= maintenant).sort(([, a], [, b]) => a.a - b.a).forEach(([rang]) => jouer(rang));
    if (dues.size) image ||= requestAnimationFrame(regarder);
  };
  return {
    get nombre() {
      return dues.size;
    },
    poser(faire, ms) {
      const rang = window.setTimeout(() => jouer(rang), ms);
      dues.set(rang, { a: performance.now() + ms, faire });
      image ||= requestAnimationFrame(regarder);
      return rang;
    },
    lever,
    vider: () => [...dues.keys()].forEach(lever),
  };
}
