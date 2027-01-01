/** Ce qu'un effet NEUF sème avant tout choix d'auteur : la PREMIÈRE entrée offerte par son catalogue, et une entrée qui y EXISTE. #1882 #2404 */
import { creatureSemee } from '../noyau/effets/semis';
import { objetSeme } from './schemas/catalogue/semences';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';
import { describe, expect, it } from 'vitest';
import { creatures, trappingsInstanciables } from './index';

describe('semences d’effet — la réf. semée est la PREMIÈRE offerte par le catalogue (#1882)', () => {
  it('créature : la première du catalogue des créatures, qui y existe', () => {
    expect(creatureSemee(catalogueDuProcessus())).toBe(creatures[0].id);
    expect(entreeDe('creatures', creatureSemee(catalogueDuProcessus()), catalogueDuProcessus())?.id).toBe(creatureSemee(catalogueDuProcessus()));
  });

  it('objet : le premier trapping instanciable par id, qui y existe', () => {
    expect(objetSeme(catalogueDuProcessus())).toBe(trappingsInstanciables()[0].id);
  });
});
