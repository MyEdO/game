import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { qualityRefSchema } from '../data/schemas/grammaire/reference';
import { fromBrass } from '../engine/money';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { AVAILABILITIES } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { catalogEntryOf } from '../engine/articles';
import { barterQuote, prixDAchat } from './merchantFlow';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { emptyScene } from './monde/scene';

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
