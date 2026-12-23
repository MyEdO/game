/** Les noms `noms` en liste : « A », « A et B », « A, B et C ». */
export const enListe = (noms: readonly string[]): string => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`);
