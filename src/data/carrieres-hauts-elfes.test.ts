/** Les Carrières de Haut elfe : les six qu'un royaume d'Ulthuan offre, menées au Niveau 4, et les trois que le Mage prolonge.
 *  HEPG 27-28, HEPG 31-33, HEPG 43, HEPG 44 l.207 */
import { describe, expect, it } from 'vitest';
import { careers, species } from '.';
import { careersForSpecies } from './schemas/catalogue/carrieresAleatoires';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { niveauAcheve } from '../engine/advancement';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';

const DU_LIVRE = careers.filter((c) => c.source.book === 'guide-des-hauts-elfes');
const CARRIERES = DU_LIVRE.filter((c) => !c.prolonge).map((c) => c.id);
const ROYAUMES = species.filter((e) => e.source?.book === 'guide-des-hauts-elfes');

describe('Carrières de Haut elfe', () => {
  it('le livre en donne six, offertes à ses onze origines et refusées à un Humain', () => {
    expect([...CARRIERES].sort()).toEqual(['esthete', 'garde-maritime', 'guerrier-fantome', 'mage', 'maitre-des-epees', 'marchand-aventurier']);
    expect(DU_LIVRE.flatMap((c) => (c.prolonge ? [[c.id, c.prolonge.id]] : [])).sort()).toEqual([['maitre-du-savoir-de-hoeth', 'mage'], ['pretre-forgeron-de-vaul', 'mage'], ['tisseur-de-tempetes', 'mage']]);
    expect(ROYAUMES).toHaveLength(11);
    for (const e of ROYAUMES) expect(careersForSpecies(e, false, catalogueDuProcessus()).map((c) => c.id), e.id).toEqual(expect.arrayContaining(CARRIERES));
    const humain = careersForSpecies(species.find((e) => e.id === 'humains-reiklander')!, false, catalogueDuProcessus()).map((c) => c.id);
    expect(CARRIERES.filter((c) => humain.includes(c))).toEqual([]);
  });

  it.each(CARRIERES)('%s se crée au Niveau 1 et atteint le Niveau 4, chaque Niveau quitté achevé (LDB 07 l.124)', (careerId) => {
    const recrue = createHero({ idNeuf: idsDeTest, speciesId: 'hauts-elfes-eataine', careerId, label: 'Asur', seed: 7 });
    expect([recrue.careerLevel, recrue.items!.length > 0, recrue.talents.length > 0]).toEqual([1, true, true]);
    const accompli = createHero({ idNeuf: idsDeTest, speciesId: 'hauts-elfes-des-mers', careerId, label: 'Uranai', seed: 7, careerLevel: 4 });
    expect([1, 2, 3].map((n) => niveauAcheve(accompli, careerId, n))).toEqual([true, true, true]);
    expect(accompli.careerLevel).toBe(4);
  });

  it('le maître des épées tient la grande épée de Hoeth à son Niveau 2, au profil du livre (HEPG 28 l.29 ; HEPG 09 l.40)', () => {
    const maitre = createHero({ idNeuf: idsDeTest, speciesId: 'hauts-elfes-saphery', careerId: 'maitre-des-epees', label: 'Asur', seed: 7, careerLevel: 2 });
    const epee = maitre.items!.find((i) => i.trappingId === 'grande-epee-de-hoeth')!;
    expect([epee.enc, epee.damage, epee.qualities.filter((q) => q.id === 'raffine').length, epee.qualities.find((q) => q.id === 'solide')?.value]).toEqual([2, { plusBF: true, flat: 6 }, 3, 3]);
  });
});
