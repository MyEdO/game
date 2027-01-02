import { menaceIds } from './menace.testkit';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { issuesOffertes } from './issueDeSeance';
import { prendreLUsageDeSeance } from './usagesDeSeance';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { restoreFortune } from './fortune';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
/** Les spécialisations dont l'usage décide un Test contre `menace`. */
const offertes = (c: Combatant, menace: string, sous = cat) => issuesOffertes(c, { menace }, sous).map((o) => o.de?.spec);

/**
 * Talent « Résistance (Menace) » — LDB 10 l.1012-1016 : « Vous pouvez réussir automatiquement le
 * premier Test pour résister à la menace spécifiée […] à chaque séance de jeu. Si le DR requis est
 * important, utilisez votre Bonus d'Endurance comme DR pour le Test. » Moteur pur : disponibilité de
 * la spec, compteur « 1 par séance », DR = BE, remise à zéro par la couture de début de séance.
 */
const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'H', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 43, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [],
    talents: [{ talentId: 'resistance', spec: 'maladie', times: 1 }],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    fate: 2, fortune: 0,
    ...p,
  }) as Combatant);

describe('Résistance (Menace) — disponibilité de la spec (LDB 10 l.1012-1016)', () => {
  it('spec couvrant la menace → disponible (comparaison stricte par id, plus de pont norm)', () => {
    // La spec du talent ET le tag `menace` sont TOUS DEUX des ids stables ('maladie') :
    // `issuesOffertes` exige une égalité stricte.
    expect(offertes(hero(), 'maladie')).toEqual(['maladie']);
  });

  it('menace non couverte / talent absent / spec absente → indisponible', () => {
    expect(offertes(hero(), 'poison')).toEqual([]);
    expect(offertes(hero({ talents: [] }), 'maladie')).toEqual([]);
    expect(offertes(hero({ talents: [{ talentId: 'resistance', times: 1 }] as never }), 'maladie')).toEqual([]);
  });

  it('deux prises du talent (specs différentes) : chaque spec a SON usage', () => {
    const h = hero({ talents: [
      { talentId: 'resistance', spec: 'maladie', times: 1 },
      { talentId: 'resistance', spec: 'poison', times: 1 },
    ] });
    prendreLUsageDeSeance(h, { id: 'resistance', spec: 'maladie' });
    expect(offertes(h, 'maladie')).toEqual([]); // consommée
    expect(offertes(h, 'poison')).toEqual(['poison']); // l'autre spec reste
  });

  it('« à chaque séance de jeu » : consommé cette séance → indisponible ; la couture de début de séance ré-arme', () => {
    const h = hero();
    prendreLUsageDeSeance(h, { id: 'resistance', spec: 'maladie' });
    expect(offertes(h, 'maladie')).toEqual([]);
    const { heros: fresh } = restoreFortune(h); // couture UNIQUE : Chance (LDB 17 l.41) + compteurs de séance
    expect(fresh.usagesDeSeance).toBeUndefined();
    expect(offertes(fresh, 'maladie')).toEqual(['maladie']);
    expect(fresh.fortune).toBe(2); // la Chance est bien restaurée par la MÊME couture
  });

  it('DR de l’auto-succès = Bonus d’Endurance (« utilisez votre Bonus d’Endurance comme DR »)', () => {
    expect(issuesOffertes(hero(), { menace: 'maladie' }, cat)).toEqual([{ issue: 'reussite', de: { category: 'talents', id: 'resistance', spec: 'maladie' }, avantLeJet: false, dr: 4 }]); // E 43 → BE 4
  });

  it('les Menaces authorées SONT les specs du talent, lues au catalogue (source unique, liste OUVERTE — #1346)', () => {
    const specs = (entreeDe('talents', 'resistance', cat)?.specs ?? []).map((s) => s.id);
    expect(menaceIds(cat)).toEqual(specs);
    expect(specs.length).toBeGreaterThan(0); // le corpus mesuré n'est pas vide
  });
});

it('offre la Résistance du même héros selon les menaces déclarées dans chaque catalogue', () => {
  const h = hero();
  const sansResistance = catalogueDeTest({});

  expect([cat, sansResistance, cat].map((sous) => offertes(h, 'maladie', sous))).toEqual([['maladie'], [], ['maladie']]);
});
