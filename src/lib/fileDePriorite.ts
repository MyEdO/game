/** Une file rendue par clé croissante. */
export function fileDePriorite<T>() {
  const tas: { cle: number; valeur: T }[] = [];
  const echanger = (i: number, j: number) => { [tas[i], tas[j]] = [tas[j], tas[i]]; };
  return {
    premiere: () => tas[0]?.cle ?? Infinity,
    poser(cle: number, valeur: T) {
      let i = tas.push({ cle, valeur }) - 1;
      for (let p = (i - 1) >> 1; i > 0 && tas[p].cle > tas[i].cle; i = p, p = (i - 1) >> 1) echanger(p, i);
    },
    tirer(): T | undefined {
      if (!tas.length) return;
      echanger(0, tas.length - 1);
      const { valeur } = tas.pop()!;
      for (let i = 0; ;) {
        const g = 2 * i + 1, d = g + 1, f = d < tas.length && tas[d].cle < tas[g].cle ? d : g;
        if (f >= tas.length || tas[f].cle >= tas[i].cle) return valeur;
        echanger(f, i);
        i = f;
      }
    },
  };
}
