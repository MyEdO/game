import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { qualityRefSchema } from '../data/schemas/grammaire/reference';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { valeurDeLObjet } from '../engine/items/inventaire';
import { fromBrass, toBrass } from '../engine/money';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { AVAILABILITIES } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { catalogEntryOf } from '../engine/articles';
import { garanti } from '../lib/garanti';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { sellGain } from './merchantFlow';
import { prixDAchat, type MerchantState } from './etalDuMarchand';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { barterQuote } from './troc';
import { emptyScene } from './monde/sceneNeuve';

const REGLES_DU_MARCHE: LivreDeTest['reglesOptionnelles.json'] = [
  { type: 'reglesOptionnelles', id: 'marchandage-gagne-pct', label: 'Marchandage gagné', citation: 'LDB 59 l.43', group: 'Marché', kind: 'param', default: 10, min: 0, max: 100 },
  { type: 'reglesOptionnelles', id: 'marchandage-stupefiant-pct', label: 'Marchandage Stupéfiant', citation: 'LDB 59 l.43', group: 'Marché', kind: 'param', default: 10, min: 0, max: 100 },
  { type: 'reglesOptionnelles', id: 'marchandage-negociateur-pct', label: 'Négociateur', citation: 'LDB 10 l.814', group: 'Marché', kind: 'param', default: 10, min: 0, max: 100 },
  { type: 'reglesOptionnelles', id: 'vente-sans-marchandage-pct', label: 'Vente sans Marchandage', citation: 'LDB 59 l.54', group: 'Marché', kind: 'param', default: 50, min: 0, max: 100 },
  { type: 'reglesOptionnelles', id: 'marche-baisses-de-prix-max', label: 'Baisses de prix', citation: 'LDB 59 l.60', group: 'Marché', kind: 'param', default: 4, min: 0, max: 100 },
];
const OBJET_CEDE = 'bien-cede-du-marchand-temoin';
const OBJET_ACQUIS = 'bien-acquis-du-marchand-temoin';
const QUALITE = 'qualite-du-marchand-temoin';
const sourceMarche = { book: 'livre-de-base', page: 291 };
const sourceQualite = { book: 'livre-de-base', page: 292 };
const sourceObjet = { book: 'livre-de-base', page: 306 };

function catalogueDuMarche(prix: number, polarite: 'atout' | 'defaut', rapport: number): Catalogue {
  const qualites: NonNullable<LivreDeTest['qualities.json']> = [{
    type: 'qualities', id: QUALITE, label: 'Qualité du témoin', subType: 'objet', polarite,
    desc: 'Qualité de la fixture.', source: sourceQualite,
  }];
  const livreDesQualites = catalogueDeTest({ 'qualities.json': qualites });
  const qualite = jugerSousCatalogue(livreDesQualites, () => qualityRefSchema.parse({ id: QUALITE }));
  return catalogueDeTest({
    'reglesOptionnelles.json': REGLES_DU_MARCHE,
    'qualities.json': qualites,
    'trappings.json': [
      {
        type: 'trappings', id: OBJET_CEDE, label: 'Objet cédé', accord: 'masculin', categorie: 'trapping', subType: null,
        qualities: [], availability: 'commune', price: { gold: 0, silver: 0, brass: 30 }, source: sourceObjet,
      },
      {
        type: 'trappings', id: OBJET_ACQUIS, label: 'Objet acquis', accord: 'masculin', categorie: 'trapping', subType: null,
        qualities: [qualite], availability: 'limitee', price: { gold: 0, silver: 0, brass: prix }, source: sourceObjet,
      },
    ],
    'disponibilite.json': {
      id: 'disponibilite', type: 'disponibilite', label: 'Disponibilité du témoin',
      dispoPct: [],
      barterRatios: [{
        give: 'commune',
        ratios: tableTotale(AVAILABILITIES, (acquis) => ({ give: acquis === 'limitee' ? rapport : 1, get: 1 })),
        source: sourceMarche,
      }],
      colonneParTaille: { 1: 'village', 2: 'village', 3: 'ville', 4: 'cite' },
      provenanceDeColonneParTaille: { maison: 'Colonnes de la fixture.' },
    },
  });
}

const a = catalogueDuMarche(30, 'atout', 2);
const b = catalogueDuMarche(50, 'defaut', 3);

describe('le commerce sous le catalogue reçu', () => {
  it('ouvre le marchand sur la colonne de la Taille sous le catalogue de sa partie', () => {
    const socle = catalogueDuBanc({ 'marche-mode': 'sans-disponibilite' });
    const catalogueDeColonne = (colonne: 'village' | 'cite') => composer({
      ...bibliothequeDe(socle),
      'disponibilite.json': {
        ...socle['disponibilite.json'],
        colonneParTaille: { ...socle['disponibilite.json'].colonneParTaille, 2: colonne },
      },
    }, socle.composition);
    const village = catalogueDeColonne('village');
    const cite = catalogueDeColonne('cite');
    const scene = emptyScene('echoppe-de-la-suite', 4, 4);
    scene.entities.push({
      id: 'vendeur', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 },
      merchant: { merchantArchetype: { id: 'armurier' } },
    });
    const banc = ouvrirLeBanc({ catalogue: village });
    const ambiant = ouvrirLeBanc({ catalogue: cite });
    banc.setState({ scene, worldMap: {
      id: 'carte-de-la-suite', label: 'Carte', routes: [],
      places: [{ id: lieuDeTest('echoppe-de-la-suite'), label: 'Échoppe', pos: { x: 0, y: 0 }, scene: { id: scene.id }, taille: 2 }],
    } });

    const ouvrir = (cat: Catalogue) => {
      banc.recomposer(cat);
      banc.setState({ merchant: null, merchantStocks: {} });
      expect(banc.getState().catalogue).toBe(cat);
      expect(ambiant.getState().catalogue).toBe(cite);
      banc.getState().ouvrirLeMarchand('vendeur');
      return banc.getState().merchant?.settlement;
    };

    expect([ouvrir(village), ouvrir(cite), ouvrir(village)]).toEqual(['village', 'cite', 'village']);
  });

  it('lit l’article et son prix d’artisanat sous le même catalogue', () => {
    const lire = (cat: Catalogue) => ({
      fiche: catalogEntryOf(OBJET_ACQUIS, cat)?.price,
      achat: prixDAchat(OBJET_ACQUIS, 2, cat),
    });

    expect(lire(a)).toEqual({ fiche: { gold: 0, silver: 0, brass: 30 }, achat: fromBrass(120) });
    expect(lire(b)).toEqual({ fiche: { gold: 0, silver: 0, brass: 50 }, achat: fromBrass(50) });
    expect(lire(a)).toEqual({ fiche: { gold: 0, silver: 0, brass: 30 }, achat: fromBrass(120) });
  });

  it('compose le devis de troc avec les prix et le ratio du catalogue reçu', () => {
    const devis = (cat: Catalogue) =>
      barterQuote(entreeDe('trappings', OBJET_CEDE, cat), entreeDe('trappings', OBJET_ACQUIS, cat), 2, undefined, cat);

    expect(devis(a)).toMatchObject({ ratio: { give: 2, get: 1 }, giveCount: 8 });
    expect(devis(b)).toMatchObject({ ratio: { give: 3, get: 1 }, giveCount: 5 });
    expect(devis(a)).toMatchObject({ ratio: { give: 2, get: 1 }, giveCount: 8 });
  });
});

describe('un lot entamé se vend pour ses unités (LDB 62 l.113, MyEdO/game#5571)', () => {
  const MUNITION = 'munition-du-marchand-temoin';
  const BUTIN = 'butin-du-marchand-temoin';
  const commun = { type: 'trappings' as const, accord: 'masculin' as const, qualities: [], availability: 'commune' as const, source: sourceObjet };
  const cat = catalogueDeTest({
    'reglesOptionnelles.json': REGLES_DU_MARCHE,
    'trappings.json': [
      { ...commun, id: MUNITION, label: 'Munition', categorie: 'ammunition', subType: null, packSize: 12, price: { gold: 0, silver: 0, brass: 120 } },
      { ...commun, id: OBJET_CEDE, label: 'Objet', categorie: 'trapping', subType: null, price: { gold: 0, silver: 0, brass: 120 } },
      { ...commun, id: BUTIN, label: 'Butin', categorie: 'trapping', subType: null, valeurDeRevente: true, price: { gold: 0, silver: 0, brass: 120 } },
    ],
  });
  const etal: MerchantState = {
    entityId: 'p', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', resaleRate: 1, stock: [], cart: [], bargainLocked: false,
  };
  const lot = (id: string, qty?: number) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, (cle) => entreeDe('trappings', cle, cat), undefined, cat), id, 'objet du témoin'), ...(qty === undefined ? {} : { qty }) });
  const gain = (id: string, qty?: number) => toBrass(sellGain(lot(id, qty), etal, (cle) => entreeDe('trappings', cle, cat), undefined, cat));

  it('un paquet de munitions plein se vend à la moitié de son prix, entamé au prorata, réuni à un autre à leur somme', () => {
    expect(lot(MUNITION).qty, 'il naît plein').toBe(12);
    expect([gain(MUNITION), gain(MUNITION, 3), gain(MUNITION, 24)]).toEqual([60, 15, 120]);
  });

  it('une pile d’objets vendus à la pièce vaut chacun d’eux, le butin coté à sa pleine valeur', () => {
    expect([gain(OBJET_CEDE), gain(OBJET_CEDE, 3), gain(BUTIN), gain(BUTIN, 3)]).toEqual([60, 180, 120, 360]);
  });

  it('une valeur propre à l’instance est celle de son lot', () => {
    const cote = { ...lot(BUTIN, 3), valeurDeMarche: fromBrass(90) };
    expect(toBrass(sellGain(cote, etal, (cle) => entreeDe('trappings', cle, cat), undefined, cat))).toBe(90);
  });

  it('le gain sans Marchandage est la moitié de la valeur de l’objet', () => {
    for (const objet of [lot(MUNITION), lot(MUNITION, 5), lot(OBJET_CEDE, 3)]) expect(toBrass(sellGain(objet, etal, (cle) => entreeDe('trappings', cle, cat), undefined, cat))).toBe(valeurDeLObjet(objet, cat) / 2);
  });
});
