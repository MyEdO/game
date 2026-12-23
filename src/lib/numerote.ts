/** Le premier `<base> <n>` que `noms` ne porte pas, `n` compté depuis `depuis` : le nom d'un homonyme.
 *  MyEdO/game#5817 ; MyEdO/game#7576 */
export function numerote(base: string, noms: ReadonlySet<string>, depuis = 1): string {
  let n = depuis;
  while (noms.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}
