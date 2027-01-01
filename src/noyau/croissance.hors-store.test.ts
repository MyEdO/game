/**
 * LA CROISSANCE D'UN LIEU (MyEdO/game#5480) : une croissance déclare ses paliers (`croissances.json`), chacun relevant la
 * Taille ou la Richesse du lieu dont le prérequis y est vrai ; la valeur en jeu se lit au marché et au port du lieu où se
 * tient le groupe, la valeur écrite reste celle de l'auteur. Les Conditions `etablissements` et `croissance` lisent le
 * lieu évalué. Lustria 86 l.5, l.64, l.98
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { currentMarket } from './landMarketFlow';
import { currentPort } from './portFlow';
import { conditionCtxDe } from './bourseFlow';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { placeServices, type MapPlace, type MarcheDAuteur, type PlaceService } from './worldMap';
import { richesseEcrite, tailleEcrite } from '../engine/croissances';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

const source = { book: 'lustria', page: 211 };
const SORTE = 'structure-de-test';
const LIEU_DE_SPECTACLE = 'spectacle-de-test';
const A_NIVEAUX = 'chantier-a-niveaux-de-test';
const CROISSANCE = 'croissance-de-test';
const PALIER_DE_TAILLE = 'cinq-de-test';
const PALIER_DE_RICHESSE = 'trois-de-test';
const REGLE = 'croissance-partout-de-test';
const LIVRE = {
  'lieux-services.json': [
    { id: SORTE, type: 'lieux-services', label: 'Structure de test' },
    { id: LIEU_DE_SPECTACLE, type: 'lieux-services', label: 'Spectacle de test' },
    { id: A_NIVEAUX, type: 'lieux-services', label: 'Chantier de test', niveaux: [{ price: { montant: { brass: 0 }, payeur: 'groupe' }, source }] },
  ],
  'reglesOptionnelles.json': [{ type: 'reglesOptionnelles', id: REGLE, label: 'Croissance partout de test', citation: 'Lustria 86 l.5', group: 'Activités', kind: 'flag', default: false }],
  'croissances.json': [{
    id: CROISSANCE, type: 'croissances', label: 'Croissance de test', source, partoutSous: { id: REGLE },
    paliers: [
      { id: PALIER_DE_TAILLE, taille: 2, prerequis: { kind: 'etablissements', sortes: [SORTE, LIEU_DE_SPECTACLE, A_NIVEAUX], min: 5 }, source },
      { id: PALIER_DE_RICHESSE, richesse: 2, prerequis: { kind: 'etablissements', sortes: [LIEU_DE_SPECTACLE], min: 3 }, source },
    ],
  }],
} as never;
const CATALOGUE = catalogueAvec(LIVRE);
const PROCESSUS = catalogueDuProcessus().composition;
/** Le catalogue où la règle `partoutSous` de la croissance de test est active. */
const SOUS_LA_REGLE = catalogueAvec(LIVRE, { ...PROCESSUS, regles: { ...PROCESSUS.regles, [REGLE]: true } });

const ICI = lieuDeTest('ici');
const AILLEURS = lieuDeTest('ailleurs');
const MARCHE: MarcheDAuteur = { produits: ['vivres'] };

/** `n` établissements de la sorte `sorte` au niveau `niveau`. */
const etablissements = (sorte: string, n: number, cat: Catalogue = CATALOGUE, niveau?: number): PlaceService[] =>
  Array.from({ length: n }, (_, i) => ({
    id: etablissementDeTest(`${sorte}-${i}`), kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', sorte, undefined, cat) }, ...(niveau === undefined ? {} : { niveau }),
  }));
const croissance = (cat: Catalogue = CATALOGUE) => ({ id: idDeFixtureSousCatalogue('croissance', CROISSANCE, undefined, cat) });
const lieu = (id: typeof ICI, over: Partial<MapPlace>): MapPlace => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, ...over });

/** Le banc sous `cat`, la carte faite de `ici` et d'un lieu vide, le groupe posé à `ou`. */
function monter(ici: MapPlace, cat: Catalogue = CATALOGUE, ou: typeof ICI = ICI): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ worldMap: { id: 'w', label: 'W', routes: [], places: [ici, lieu(AILLEURS, {})] }, ...avecLaPosition(banc.getState(), { lieu: ou }) });
  return banc;
}
const auMarche = (banc: Banc) => {
  const m = currentMarket(() => banc.getState())!.market;
  return [m.taille, m.richesse];
};
const vraie = (banc: Banc, c: Condition) => evalCondition(c, conditionCtxDe(banc.getState()), banc.getState().catalogue);

describe('la Taille et la Richesse en jeu d’un lieu, relevées par les paliers atteints de sa croissance (Lustria 86 l.64)', () => {
  it('cinq établissements des sortes du palier relèvent la Taille 1 à 2 ; quatre la laissent à 1', () => {
    const colonie = (n: number) => lieu(ICI, { taille: 1, richesse: 1, market: MARCHE, croissance: croissance(), services: [...etablissements(SORTE, n - 1), ...etablissements(LIEU_DE_SPECTACLE, 1)] });
    expect([auMarche(monter(colonie(4))), auMarche(monter(colonie(5)))]).toEqual([[1, 1], [2, 1]]);
  });

  it('trois établissements d’une sorte listée, doublons compris, relèvent la Richesse à 2 ; deux la laissent à 1 (Lustria 86 l.98)', () => {
    const colonie = (n: number) => lieu(ICI, { taille: 1, richesse: 1, market: MARCHE, croissance: croissance(), services: etablissements(LIEU_DE_SPECTACLE, n) });
    expect([auMarche(monter(colonie(2))), auMarche(monter(colonie(3)))]).toEqual([[1, 1], [1, 2]]);
  });

  it('un lieu écrit plus haut que ses paliers garde sa valeur : un palier ne fait que relever', () => {
    const ville = lieu(ICI, { taille: 3, richesse: 3, market: MARCHE, croissance: croissance(), services: etablissements(LIEU_DE_SPECTACLE, 5) });
    expect(auMarche(monter(ville))).toEqual([3, 3]);
  });

  it('un établissement d’une sorte à niveaux ne compte bâti qu’à partir du niveau 1', () => {
    const colonie = (niveau: number) => lieu(ICI, { taille: 1, richesse: 1, market: MARCHE, croissance: croissance(), services: [...etablissements(SORTE, 4), ...etablissements(A_NIVEAUX, 1, CATALOGUE, niveau)] });
    expect([auMarche(monter(colonie(0))), auMarche(monter(colonie(1)))]).toEqual([[1, 1], [2, 1]]);
  });

  it('une colonie portuaire relevée rend son profil de port à la Taille et à la Richesse en jeu', () => {
    const port = lieu(ICI, { port: { taille: 1, richesse: 1, production: [] }, croissance: croissance(), services: [...etablissements(SORTE, 2), ...etablissements(LIEU_DE_SPECTACLE, 3)] });
    const profil = currentPort(() => monter(port).getState())!.port;
    expect([profil.taille, profil.richesse]).toEqual([2, 2]);
  });

  it('l’éditeur lit la valeur écrite, et le marché du lieu résolu reste celui de l’auteur', () => {
    const colonie = lieu(ICI, { taille: 1, richesse: 1, market: MARCHE, croissance: croissance(), services: etablissements(LIEU_DE_SPECTACLE, 5) });
    const banc = monter(colonie);
    expect([auMarche(banc), tailleEcrite(colonie), richesseEcrite(colonie)]).toEqual([[2, 2], 1, 1]);
    expect(placeServices(colonie, undefined, CATALOGUE).find((sv) => sv.category === 'marche')?.market).toEqual(MARCHE);
  });
});

describe('la croissance d’un lieu sans croissance déclarée, sous la règle `partoutSous` (Lustria 86 l.5)', () => {
  const laCroissance: Condition = { kind: 'croissance', croissance: croissance(SOUS_LA_REGLE) };
  const bourg = (over: Partial<MapPlace> = {}) => lieu(ICI, { services: etablissements(LIEU_DE_SPECTACLE, 5, SOUS_LA_REGLE), ...over });

  it('règle inactive : une agglomération sans croissance n’en a aucune, sa Taille reste écrite', () => {
    const banc = monter(bourg({ taille: 1, richesse: 1, market: MARCHE }));
    expect([vraie(banc, laCroissance), auMarche(banc)]).toEqual([false, [1, 1]]);
  });

  it('règle active : l’agglomération prend la croissance de la règle ; un lieu hors agglomération, aucune', () => {
    const banc = monter(bourg({ taille: 1, richesse: 1, market: MARCHE }), SOUS_LA_REGLE);
    expect([vraie(banc, laCroissance), auMarche(banc)]).toEqual([true, [2, 2]]);
    expect(vraie(monter(bourg(), SOUS_LA_REGLE), laCroissance)).toBe(false);
  });
});

describe('le commerce d’un lieu, fermé par la croissance qu’il déclare seule (Lustria 86 l.5, l.74)', () => {
  const PORT_BATI = 'port-bati-de-test';
  const COMMERCANTE = 'croissance-commercante-de-test';
  const livre = {
    'lieux-services.json': [{ id: PORT_BATI, type: 'lieux-services', label: 'Port bâti de test', niveaux: [{ price: { montant: { brass: 0 }, payeur: 'groupe' }, source }] }],
    'reglesOptionnelles.json': [{ type: 'reglesOptionnelles', id: REGLE, label: 'Croissance partout de test', citation: 'Lustria 86 l.5', group: 'Activités', kind: 'flag', default: false }],
    'croissances.json': [{
      id: COMMERCANTE, type: 'croissances', label: 'Croissance commerçante de test', source, partoutSous: { id: REGLE }, paliers: [],
      commerce: { kind: 'etablissements', sortes: [PORT_BATI], min: 1, enFonction: true },
    }],
  } as never;
  const sousLaRegle = catalogueAvec(livre, { ...PROCESSUS, regles: { ...PROCESSUS.regles, [REGLE]: true } });
  const declaree = { id: idDeFixtureSousCatalogue('croissance', COMMERCANTE, undefined, sousLaRegle) };
  const commerce = (ici: MapPlace) => {
    const banc = monter(ici, sousLaRegle);
    return [currentMarket(() => banc.getState()) !== null, currentPort(() => banc.getState()) !== null];
  };

  it('sous la règle, un bourg à marché sans port et une ville à port gardent marché et port', () => {
    expect([
      commerce(lieu(ICI, { taille: 1, richesse: 1, market: MARCHE })),
      commerce(lieu(ICI, { taille: 1, richesse: 1, market: MARCHE, port: { taille: 1, richesse: 1, production: [] } })),
    ]).toEqual([[true, false], [true, true]]);
  });

  it('une colonie qui déclare la croissance, sans Port bâti, ne commerce pas ; son Port bâti le lui rend', () => {
    const colonie = (services: PlaceService[]) => lieu(ICI, { taille: 1, richesse: 1, market: MARCHE, port: { taille: 1, richesse: 1, production: [] }, croissance: declaree, services });
    expect([commerce(colonie([])), commerce(colonie(etablissements(PORT_BATI, 1, sousLaRegle, 1)))]).toEqual([[false, false], [true, true]]);
  });
});

describe('les Conditions de lieu `etablissements` et `croissance`', () => {
  const colonie = (n: number) => lieu(ICI, { taille: 1, richesse: 1, croissance: croissance(), services: etablissements(SORTE, n) });
  const auPalier: Condition = { kind: 'croissance', croissance: croissance(), palier: PALIER_DE_TAILLE };
  const cinq: Condition = { kind: 'etablissements', sortes: [idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE)], min: 5 };

  it('`croissance { palier }` est vraie si et seulement si le prérequis du palier l’est au lieu ; un palier inconnu la rend fausse', () => {
    expect([vraie(monter(colonie(4)), auPalier), vraie(monter(colonie(5)), auPalier)]).toEqual([false, true]);
    expect(vraie(monter(colonie(5)), { ...auPalier, palier: 'palier-inconnu-de-test' })).toBe(false);
  });

  it('sans `lieu`, elles lisent le lieu où se tient le groupe ; avec `lieu`, celui-là', () => {
    const ailleurs = monter(colonie(5), CATALOGUE, AILLEURS);
    expect([vraie(monter(colonie(5)), cinq), vraie(ailleurs, cinq), vraie(ailleurs, { ...auPalier, lieu: { lieu: { id: ICI } } })]).toEqual([true, false, true]);
  });
});
