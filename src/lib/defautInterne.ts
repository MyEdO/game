/** Dit un défaut interne que la partie peut franchir : jeté en développement, au premier passage du producteur fautif ;
 *  au journal technique ailleurs, et l'appelant décide de sa dégradation. */
export function defautInterne(message: string): void {
  console.error(message);
  if (import.meta.env?.DEV) throw new Error(message);
}
