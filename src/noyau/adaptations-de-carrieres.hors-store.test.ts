/** Les Niveaux de Carrière qu'adapte l'origine d'un personnage, par la donnée du dépôt : du choix de la création au plan
 *  d'avancement. HEPG 26 ; VDM 15 l.102 */
import { describe, expect, it } from 'vitest';
import raceSource from '../data/races.json';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as schemaDesRaces } from '../data/schemas/defs/personnages/races';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { statutTenu } from '../engine/social';
import { dotationsDuHeros, dotationsDuPnj } from '../engine/trappingChoices';
import { catalogueDuBanc } from './banc.testkit';
import { niveauxDeLaCarriere } from './monde/advancement';

const cat = catalogueDuBanc();
const sansLaRegle = catalogueDuBanc({ 'carrieres-d-ulthuan-hepg': false });
const niveau = (species: string, carriere: string, n: number, c: Catalogue = cat) => ligneDuHeros({ species }, carriere, c).find((l) => l.niveau === n)!;
const imprime = (carriere: string, n: number) => niveau('humains-reiklander', carriere, n);
const asur = (speciesId: string, careerId: string, careerLevel = 1, c: Catalogue = cat) =>
  createHero({ idNeuf: idsDeTest, speciesId, careerId, careerLevel, label: 'A', seed: 7 }, c);

describe('Les Carrières adaptées à Ulthuan (HEPG 26)', () => {
  it('un Humain, un Haut elfe du Vieux Monde, un Elfe des mers et la règle fermée gardent les Niveaux du livre', () => {
    for (const carriere of ['soldat', 'artisan', 'marin', 'saltimbanque', 'intendant']) for (const n of [1, 2, 3, 4]) {
      for (const espece of ['hauts-elfes', 'hauts-elfes-des-mers']) expect(niveau(espece, carriere, n), `${espece} ${carriere} ${n}`).toEqual(imprime(carriere, n));
      expect(niveau('hauts-elfes-chrace', carriere, n, sansLaRegle)).toEqual(imprime(carriere, n));
    }
  });

  it('le Standing monte d’un point pour l’Intendant des royaumes extérieurs seuls, et pour tout Saltimbanque d’Ulthuan', () => {
    const ecart = (espece: string, carriere: string) => [1, 2, 3, 4].map((n) => niveau(espece, carriere, n).statut.standing - imprime(carriere, n).statut.standing);
    expect(['chrace', 'yvresse', 'caledor'].map((r) => ecart(`hauts-elfes-${r}`, 'intendant'))).toEqual([[1, 1, 1, 1], [1, 1, 1, 1], [0, 0, 0, 0]]);
    expect(ecart('hauts-elfes-caledor', 'saltimbanque')).toEqual([1, 1, 1, 1]);
    const standing = (espece: string) => statutTenu(asur(espece, 'intendant'), cat).standing;
    expect(standing('hauts-elfes-chrace') - standing('hauts-elfes-caledor')).toBe(1);
  });

  it('l’Artisan change d’étiquette, de secrets, de titres et finit Maître exalté', () => {
    const cle = (refs: readonly unknown[]) => refs.map((r) => JSON.stringify(r));
    const ecart = (n: number, champ: 'skills' | 'talents' | 'trappings') => {
      const [avant, apres] = [cle(imprime('artisan', n)[champ]), cle(niveau('hauts-elfes-saphery', 'artisan', n)[champ])];
      expect(apres).toHaveLength(avant.length);
      return apres.filter((r) => !avant.includes(r)).map((r) => JSON.parse(r) as unknown);
    };
    expect(ecart(2, 'talents')).toEqual([{ id: 'savoir-vivre', spec: 'nobles' }]);
    expect(ecart(2, 'trappings')).toEqual([{ label: 'Patronage de haut lignage', nature: 'titre' }]);
    expect(ecart(3, 'skills')).toEqual([{ id: 'savoir', spec: 'magie' }]);
    expect(ecart(4, 'trappings')).toEqual([{ label: 'Position à la cour', nature: 'titre' }]);
    expect(niveauxDeLaCarriere(asur('hauts-elfes-saphery', 'artisan'), 'artisan', cat).find((l) => l.level === 4)!.label).toMatch(/^Maître(sse)? exaltée?$/);
  });

  it('le Sorcier perd sa licence ; le Cavalier troque sa poudre contre le Pistage, un arc elfique et ses flèches', () => {
    const ids = (espece: string, carriere: string, n: number) => dotationsDuHeros({ species: espece }, carriere, n, cat).flatMap((r) => ('id' in r ? [r.id] : []));
    expect(ids('hauts-elfes-avelorn', 'sorcier', 2)).not.toContain('licence-magique');
    expect(ids('hauts-elfes', 'sorcier', 2)).toContain('licence-magique');
    const objets = asur('hauts-elfes-ellyrion', 'cavalier', 2).items!.map((i) => i.trappingId);
    expect([objets.includes('arc-elfique'), objets.includes('fleche'), objets.includes('pistolet'), objets.includes('balle-et-poudre')]).toEqual([true, true, false, false]);
    expect(niveau('hauts-elfes-ellyrion', 'cavalier', 2).skills).toContainEqual({ id: 'pistage' });
  });

  it('le Soldat ne se voit plus offrir la Poudre noire, le Spadassin tire l’épée au poing', () => {
    const offerts = niveau('hauts-elfes-tiranoc', 'soldat', 2).skills.find((r) => 'choix' in r && r.id === 'projectiles')!;
    expect('choix' in offerts && offerts.choix).toEqual(expect.arrayContaining(['arc', 'lancer']));
    expect('choix' in offerts && offerts.choix).not.toContain('poudre-noire');
    const objets = asur('hauts-elfes-tiranoc', 'spadassin').items!.map((i) => i.trappingId);
    expect([objets.includes('epee'), objets.includes('coup-de-poing')]).toEqual([true, false]);
  });

  it('le Marin des beaux navires choisit entre l’alcool et l’Athlétisme, la bagarre et l’épée', () => {
    const choix = niveau('hauts-elfes-eataine', 'marin', 1).skills.flatMap((r) => ('of' in r ? [r.of] : []));
    expect(choix).toEqual(expect.arrayContaining([
      [{ id: 'resistance-a-l-alcool' }, { id: 'athletisme' }],
      [{ id: 'corps-a-corps', spec: 'bagarre' }, { id: 'corps-a-corps', spec: 'base' }],
    ]));
  });

  it('le chargement refuse une adaptation qui remplace ce que le Niveau ne porte pas', () => {
    const races = structuredClone(raceSource) as { adaptations?: { lignes: { niveaux: string[] }[] }[] }[];
    expect(parserSousCatalogue(schemaDesRaces, races, cat).success).toBe(true);
    races.flatMap((r) => r.adaptations ?? []).flatMap((b) => b.lignes).find((l) => l.niveaux[0] === 'sorcier-2')!.niveaux = ['sorcier-3'];
    expect(JSON.stringify(parserSousCatalogue(schemaDesRaces, races, cat).error?.issues)).toContain('« sorcier-3 » n\'a pas');
  });

  it('la dotation d’un PNJ de carrière reste celle du livre', () => {
    expect(dotationsDuPnj('sorcier', 2, cat).flatMap((r) => ('id' in r ? [r.id] : []))).toContain('licence-magique');
  });
});

describe('L’Alchimiste ordinaire nain ou halfling (VDM 15 l.102)', () => {
  const magie = (espece: string) => [3, 4].flatMap((n) => niveau(espece, 'alchimiste-ordinaire', n).talents).filter((r) => 'id' in r && ['magie-mineure', 'magie-des-arcanes'].includes(r.id));

  it('ne se voit offrir aucun Talent de magie, que garde un Humain', () => {
    expect(['nains', 'nains-norse', 'halflings'].map(magie)).toEqual([[], [], []]);
    expect(magie('humains-reiklander')).toEqual([{ id: 'magie-mineure' }, { id: 'magie-des-arcanes', spec: 'metal' }]);
  });

  it('garde ses autres Talents', () => {
    expect(niveau('nains', 'alchimiste-ordinaire', 3).talents).toHaveLength(imprime('alchimiste-ordinaire', 3).talents.length - 1);
  });
});
