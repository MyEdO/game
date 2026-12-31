/**
 * La préparation de la compagnie au dé de la table de sites qu'elle ouvre : chaque modificateur de la table compte une fois,
 * quand sa Condition est vraie d'elle au lieu du site ou par une route qui y mène, au réglage qu'il lit.
 * Lustria 84 l.11 ; MyEdO/game#6500.
 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { siteIci } from './sites';
import { OBJETS, RANGEES, ROUTE, RUINES, carteAuSite, poserLaTableDesSites } from './sites.testkit';

const [ACTIVE, INACTIVE, BONUS] = ['preparation-active-de-fixture', 'preparation-inactive-de-fixture', 'bonus-de-fixture'];
const COMMUN = { type: 'reglesOptionnelles', citation: 'LDB 12 l.127', group: 'Voyage', hint: 'Règle de fixture.' };

poserLaTableDesSites();
poserLeDataset('reglesOptionnelles', (livre) => [...livre,
  { ...COMMUN, id: ACTIVE, label: 'Active', kind: 'flag', default: true },
  { ...COMMUN, id: INACTIVE, label: 'Inactive', kind: 'flag', default: false },
  { ...COMMUN, id: BONUS, label: 'Bonus', kind: 'param', default: 25, min: 0, max: 50, step: 5 },
] as typeof livre);
const modificateur = (regle: string, condition: object) => ({ when: { kind: 'all', of: [{ kind: 'regle', rule: { id: regle }, value: true }, condition] }, mod: { rule: BONUS }, label: 'Préparation' });
poserLeDataset('tablesDeSites', (tables) => tables.map((table) => ({ ...table, modificateurs: [
  modificateur(ACTIVE, { kind: 'hasItem', objet: { id: OBJETS.or }, duTrajet: true }),
  modificateur(ACTIVE, { kind: 'career', id: 'soldat' }),
  modificateur(INACTIVE, { kind: 'career', id: 'soldat' }),
] })) as typeof tables);

/** La région où se tiennent les ruines, et elles seules. */
const REGION = 'region-des-ruines';

/** La rangée que tire le dé `de` au groupe aux ruines, deux héros de la carrière `carriere`, chacun porteur d'une carte au sujet `sujet`. */
function rangeeTiree(de: number, carriere: string, sujet?: string): string | undefined {
  const party = [1, 2].map((seed) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: carriere, label: 'A', seed }), id: `h${seed}` }))
    .map((h) => (sujet === undefined ? h : { ...h, items: [...h.items ?? [], { ...itemFromTrappingById(OBJETS.or, idsDeTest)!, spec: sujet }] }));
  const b = ouvrirLeBanc({ etat: { party, flags: {} } });
  const carte = carteAuSite();
  const worldMap = { ...carte, regions: [{ id: REGION, label: 'Région' }], places: carte.places.map((p) => (p.id === RUINES ? { ...p, region: { id: REGION } } : p)) } as typeof carte;
  b.setState((s) => ({ worldMap, ...avecLaPosition(s, { lieu: RUINES }) }));
  b.actions.entrerAuSite();
  draineCascade(b.getState, 5, poseSurDeNonTombe(de));
  return siteIci(b.getState())?.rangee;
}

describe('la préparation au dé du site (Lustria 84 l.11)', () => {
  it.each<[string, string, string | undefined, string]>([
    ['sans rien, le dé seul', 'apothicaire', undefined, RANGEES.profanee],
    ['une carte d’ailleurs ne vaut rien', 'apothicaire', 'route-d-ailleurs', RANGEES.profanee],
    ['deux cartes de la route qui y mène comptent une fois', 'apothicaire', ROUTE, RANGEES.ensevelie],
    ['une carte de la région du site vaut autant', 'apothicaire', REGION, RANGEES.ensevelie],
    ['deux préparations s’ajoutent, la règle éteinte ne donne rien', 'soldat', ROUTE, RANGEES.piste],
  ])('%s', (_cas, carriere, sujet, rangee) => {
    expect(rangeeTiree(10, carriere, sujet)).toBe(rangee);
  });
});
