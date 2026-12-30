/** Un dé se tire d'un objet (`diceSpecSchema`), jamais d'une chaîne « 1d10 » : aucune donnée n'en porte. MyEdO/game#1652 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RACINE_DEPOT, fichiersJson } from '../../scripts/source/adresses.mjs';

const DE_EN_CHAINE = /^\d{0,2}d\d{1,3}(\s*[-+x×*]\s*\d+)?$/i;

const desEnChaine = (valeur: unknown, chemin: string): string[] =>
  typeof valeur === 'string' ? (DE_EN_CHAINE.test(valeur.trim()) ? [`${chemin} : ${valeur}`] : [])
    : valeur && typeof valeur === 'object' ? Object.entries(valeur).flatMap(([cle, v]) => desEnChaine(v, `${chemin}.${cle}`)) : [];

describe('les dés de la donnée', () => {
  it('aucun dé en chaîne dans la base ni les scènes', () => {
    const fichiers = fichiersJson();
    expect(fichiers.flatMap((f) => desEnChaine(JSON.parse(readFileSync(`${RACINE_DEPOT}/${f}`, 'utf8')), f))).toEqual([]);
  });
  it.each(['1d10', 'd100', '2d10-4', '1d10 x 10'])('le relevé voit « %s »', (de) => {
    expect(desEnChaine({ perte: [de] }, 'f')).toEqual([`f.perte.0 : ${de}`]);
  });
});
