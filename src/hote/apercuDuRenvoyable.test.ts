/** L'aperçu d'une entrée du Compendium, quelle que soit l'entrée : un service sans objet à posséder a le sien. MyEdO/game#6587 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { CODEX } from '../noyau/codex/registry';
import { apercuDuRenvoyable } from './ficheDePnj';

describe('l’aperçu d’une entrée du Compendium', () => {
  it('chaque entrée de chaque catégorie a le sien, un objet et un service avec son dessin', () => {
    const cat = catalogueDuProcessus();
    const apercus = CODEX.map((c) => ({ categorie: c.key, lus: c.items.map((i) => apercuDuRenvoyable({ libelle: i.label, renvoi: { categorie: c.key, id: i.id } }, cat)) }));
    expect(apercus.filter((a) => a.lus.some((x) => !x)).map((a) => a.categorie)).toEqual([]);
    expect(apercus.find((a) => a.categorie === 'trappings')!.lus.every((a) => a?.icone)).toBe(true);
  });
});
