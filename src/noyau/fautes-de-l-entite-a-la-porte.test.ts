/**
 * La porte dit la faute d'une entité de scène et les carrières ouvertes à une espèce, sous un catalogue passé
 * (MyEdO/game#5745).
 */
import { cheminLisible } from '../data/schemas/validate';
import { careersForSpecies } from '../data/schemas/catalogue/carrieresAleatoires';
import { describe, expect, it } from 'vitest';
import { entreeDe, fautesDeLEntite, type Faute } from './index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { FICHE_DE_HEROS_DE_TEST } from '../data/schemas/grammaire/ficheDeHeros.testkit';

const cat = catalogueDuProcessus();
const heros = { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, heros: FICHE_DE_HEROS_DE_TEST };
const fautes = (ent: object) => fautesDeLEntite(ent, cat).map((f: Faute) => [f.chemin.join('.'), f.message]);

describe('fautes d’une entité de scène à la porte', () => {
  it('une entité admise n’a aucune faute', () => {
    expect(fautesDeLEntite(heros, cat)).toEqual([]);
  });

  it('un Talent au-delà de son Maxi est dit à la fiche de héros', () => {
    expect(fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, talents: [{ id: 'magie-mineure', times: 2 }] } }))
      .toEqual([['heros', expect.stringMatching(/« magie-mineure » au-delà de son Maxi/)]]);
  });

  it('une carrière inconnue est dite à sa clé du parcours', () => {
    expect(fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, carrieres: { 'carriere-inconnue': 1 } } }).map(([chemin]) => chemin))
      .toContain('heros.carrieres.carriere-inconnue');
  });

  it('le lieu d’une faute se lit par la porte (`cheminLisible`)', () => {
    const [faute] = fautesDeLEntite({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, carrieres: { 'carriere-inconnue': 1 } } }, cat);
    expect(cheminLisible(faute.lieu)).toMatch(/^fiche de héros › Parcours de carrière/);
  });
});

describe('carrières d’une espèce à la porte, sous le catalogue passé', () => {
  const source = { book: 'livre-de-base' as const, page: 1 };
  const carriere = (id: 'agitateur' | 'artisan') => ({ id, type: 'careers' as const, label: id, class: { id: 'citadins' as const }, source });
  const livre = catalogueDeTest({
    'carrieres-aleatoires.json': [{ id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne', source, tableauDuLdb: true,
      die: { n: 1, sides: 10 }, entries: [{ id: 'agitateur', min: 1, max: 5 }, { id: 'artisan', min: 6, max: 10 }] }],
    'careers.json': [carriere('agitateur'), carriere('artisan')],
    'species.json': [{
      id: 'humains-reiklander', type: 'species', label: 'Espèce', source, refChar: { id: 'humain' }, refCareer: { id: 'humain' },
      movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: [],
      baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0,
        dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
    }],
  });
  const espece = entreeDe('species', 'humains-reiklander', livre)!;

  it('suivent la table du catalogue passé, qui diffère de celle du processus', () => {
    const ids = (c: typeof cat) => careersForSpecies(espece, false, c).map((x) => x.id);
    expect(ids(livre)).toEqual(['agitateur', 'artisan']);
    expect(ids(cat)).not.toEqual(ids(livre));
  });
});
