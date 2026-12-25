/** Les noms `noms` en liste, `lien` devant le dernier : « A », « A et B », « A, B ou C ». */
export const enListe = (noms: readonly string[], lien: 'et' | 'ou' = 'et'): string => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} ${lien} ${noms[noms.length - 1]}`);
