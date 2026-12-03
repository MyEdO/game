/**
 * L'ACHAT AU LIEU D'UNE COMPAGNIE HORS DU GROUPE (MyEdO/game#5214, D1) : une compagnie qui se tient à un lieu à échoppe,
 * le groupe ailleurs, ouvre la boutique de ce lieu par le verbe du joueur (`ouvrirLaBoutique(echoppe, compagnie)`) et y
 * achète par les choix de l'échoppe : ses porteurs paient, reçoivent et font la Disponibilité de l'étal, dont le stock
 * s'épuise. Le lecteur des achats au lieu (`selectionDuLieu`) lit le stock en vigueur, celui d'un lieu jamais visité
 * compris. Pendant la visite, chaque acteur de l'étal (négociateur, vendeur, troqueur, réparé) et l'accès du service se
 * lisent sur la compagnie qui visite, jamais sur le groupe.
 *
 * Carte, scènes, échoppe et article DÉCLARÉS par la suite.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene, type Scene } from './monde/scene';
import { placeServiceMerchantId, type WorldMap } from './worldMap';
import type { IdDeCompagnie } from './designations';
import { avecLaPosition, placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { availabilitySearchBonus } from '../engine/disponibilite';
import { lignesDAchat, selectionDuLieu } from './merchantFlow';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { porteurDeLObjet } from './monde/carrier';
import { itemFromTrappingById } from '../engine/items';
import { trappingsEnVente } from '../data/schemas/catalogue/objets';

const ARCHETYPE = 'marchand-de-test';
const SORTE = 'echoppe-de-test';
const ARTICLE = 'article-de-test';
const source = { book: 'livre-de-base', page: 291 };
const CATALOGUE = catalogueAvec({
  'trappings.json': [{
    type: 'trappings', id: ARTICLE, label: 'Article de test', categorie: 'trapping', subType: null, qualities: [],
    availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source,
  }],
  'merchants.json': [{ id: ARCHETYPE, type: 'merchants', label: 'Marchand de test', category: { categories: ['trapping'] }, resaleRate: 0.5, curated: [ARTICLE] }],
  'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Échoppe de test', merchantArchetype: { id: ARCHETYPE } }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const X = lieuDeTest('bourg');
const Y = lieuDeTest('hameau');
const ECHOPPE = etablissementDeTest('echoppe');
const ETAL = placeServiceMerchantId({ lieu: X, etablissement: ECHOPPE });

/** La carte de la suite ; l'échoppe du Bourg, `reservee`, n'ouvre qu'à qui se tient au Bourg. */
const carte = (reservee: boolean): WorldMap => {
  const echoppe = { id: ECHOPPE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'L’échoppe' };
  return {
    id: 'carte', label: 'Carte', routes: [],
    places: [
      {
        id: X, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' }, taille: 3,
        services: [reservee ? { ...echoppe, when: { kind: 'position', lieu: { lieu: { id: X } } }, refus: { texte: 'Réservée' } } : echoppe],
      },
      { id: Y, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-hameau' } },
    ],
  };
};

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 6, 6);
  s.id = id;
  s.label = id;
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
}

let banc: Banc;
const g = () => banc.getState();
const heros = (id: string) => garanti(placeDuHeros(g(), id), id, 'héros placé').heros;
const bourse = (id: string) => toBrass(bourseOf(heros(id)));
/** L'achat de l'objet `id` du catalogue de la suite. */
const objet = (id: string) => ({ genre: 'objet', ref: { id: idDeFixtureSousCatalogue('trapping', id, undefined, CATALOGUE) } } as const);
const unites = (id: string, article: string) => (heros(id).items ?? []).filter((it) => it.trappingId === article).length;

/** Le groupe `a1` et la compagnie `B` formée au Bourg avec `b1` en réserve ; le groupe passe au Hameau. Chaque héros
 *  tient 100 CO et la carrière `carrieres[id]`, sinon une carrière sans rapport avec le commerce. */
function ouvrir(carrieres: Record<string, string> = {}, reservee = false): IdDeCompagnie {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tientUneReserve: true } });
  g().chargerLeProjet({ scenes: [scene('scene-bourg'), scene('scene-hameau')], entryId: 'scene-bourg', worldMap: carte(reservee), projet: null });
  g().recruterLeHeros(engage('a1'));
  g().creerLaCompagnie('Bande du bourg');
  const B = g().compagnies[g().compagnies.length - 1].id;
  g().recruterLeHeros(engage('b1'), B);
  banc.setState((s) => ecrireActeur(s, ['a1', 'b1'], (h) => withBourseMoney({ ...h, career: carrieres[h.id] ?? 'soldat' }, { gold: 100, silver: 0, brass: 0 }, idsDeTest)));
  banc.setState((s) => avecLaPosition(s, { lieu: Y }));
  return B;
}

describe('une compagnie hors du groupe achète à l’échoppe de son lieu (MyEdO/game#5214)', () => {
  let B: IdDeCompagnie;
  beforeEach(() => { B = ouvrir(); });

  it('ouvre l’étal de SON lieu, paie de la bourse de son membre, range l’objet chez lui et épuise le stock', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect([g().merchant?.entityId, g().merchant?.compagnie]).toEqual([ETAL, B]);
    const enStock = garanti(g().merchant!.stock.find((l) => l.id === ARTICLE), ARTICLE, 'article en stock').qty;
    const [avantB, avantA] = [bourse('b1'), bourse('a1')];
    g().fenetreChoisir('marchand', 'payeur', 'b1');
    expect(g().merchant?.payeur).toBe('b1');
    expect(reglageDuChoixDeFenetre(g(), 'marchand', 'payeur').valeurs?.map((v) => v.valeur)).toEqual([null, 'b1']);
    g().fenetreChoisir('marchand', 'ajouterAuPanier', ARTICLE);
    g().fenetreChoisir('marchand', 'payer', true);
    g().fenetreFermer('marchand');
    expect(g().merchant, 'l’échoppe se ferme').toBeNull();
    expect(unites('b1', ARTICLE), 'l’objet va à son héros').toBe(1);
    expect(bourse('b1')).toBeLessThan(avantB);
    expect(bourse('a1'), 'le groupe ne paie rien').toBe(avantA);
    expect(g().merchantStocks[ETAL]?.stock.find((l) => l.id === ARTICLE)?.qty).toBe(enStock - 1);
  });

  it('la Disponibilité de l’étal se lit sur les porteurs de la compagnie qui le visite', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    const sans = g().merchantStocks[ETAL]?.echecs ?? [];
    ouvrir({ b1: 'marchand' });
    g().ouvrirLaBoutique(ECHOPPE, B);
    const avec = g().merchantStocks[ETAL]?.echecs ?? [];
    const ecarts = avec.flatMap((e) => sans.filter((x) => x.id === e.id).map((x) => e.target - x.target));
    expect(ecarts.length, 'un même article raté aux deux tirages').toBeGreaterThan(0);
    expect(new Set(ecarts)).toEqual(new Set([availabilitySearchBonus({ coherentCareer: true })]));
  });

  it('`selectionDuLieu` lit le stock d’un lieu jamais visité : l’étal que l’ouverture tire en accepte les mêmes objets', () => {
    banc.setState((s) => ecrireActeur(s, 'b1', (h) => withBourseMoney(h, { gold: 100_000, silver: 0, brass: 0 }, idsDeTest)));
    expect(g().merchantStocks[ETAL]).toBeUndefined();
    const selection = selectionDuLieu(g(), 'b1');
    expect(g().merchantStocks[ETAL], 'la lecture ne tire rien').toBeUndefined();
    g().ouvrirLaBoutique(ECHOPPE, B);
    const lignes = lignesDAchat(g(), g().merchant!, g().catalogue);
    expect(lignes.length).toBeGreaterThan(0);
    for (const l of lignes) expect(selection(objet(l.id)), l.id).toBe(l.refus === null);
    const ouverts = new Set(lignes.map((l) => l.id));
    const absents = trappingsEnVente(CATALOGUE).filter((t) => t.categorie === 'trapping' && !ouverts.has(t.id));
    expect(absents.length, 'un objet du catalogue de l’archétype hors du stock ouvert').toBeGreaterThan(0);
    for (const t of absents) expect(selection(objet(t.id)), t.id).toBe(false);
  });

  it('`selectionDuLieu` saute l’objet hors stock et retient le suivant en stock', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    const enStock = garanti(g().merchant!.stock.find((l) => l.id === ARTICLE), ARTICLE, 'article en stock').qty;
    g().fenetreChoisir('marchand', 'payeur', 'b1');
    for (let i = 0; i < enStock; i++) g().fenetreChoisir('marchand', 'ajouterAuPanier', ARTICLE);
    g().fenetreChoisir('marchand', 'payer', true);
    g().fenetreFermer('marchand');
    const suivant = garanti(g().merchantStocks[ETAL]?.stock.find((l) => l.id !== ARTICLE && l.qty > 0), ETAL, 'autre article en stock').id;
    const selection = selectionDuLieu(g(), 'b1');
    expect([selection(objet(ARTICLE)), selection(objet(suivant))]).toEqual([false, true]);
  });

  it('`selectionDuLieu` écarte l’objet que la bourse du héros ne paie pas', () => {
    banc.setState((s) => ecrireActeur(s, 'b1', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    expect(selectionDuLieu(g(), 'b1')(objet(ARTICLE))).toBe(false);
  });
});

/** Les porteurs des objets que le choix `axe` de l'échoppe ouverte propose. */
const porteursProposes = (axe: 'ajouterALaVente' | 'trocCeder' | 'reparer') =>
  new Set((reglageDuChoixDeFenetre(g(), 'marchand', axe).valeurs ?? []).map((v) => porteurDeLObjet(g(), String(v.valeur))));

describe('pendant la visite d’une compagnie hors du groupe, l’étal lit ses acteurs sur elle (MyEdO/game#5214)', () => {
  let B: IdDeCompagnie;
  beforeEach(() => {
    B = ouvrir();
    banc.setState((s) => ecrireActeur(s, ['a1', 'b1'], (h) => ({
      ...h, items: [...(h.items ?? []), { ...itemFromTrappingById(ARTICLE, idsDeTest, undefined, undefined, CATALOGUE)!, uid: `objet-${h.id}`, damageTaken: 1 }],
    })));
  });

  it('le négociateur du Marchandage est un membre de la compagnie qui visite', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    g().fenetreChoisir('marchand', 'marchander', 'achat');
    expect(g().pendingBargain?.playerId).toBe('b1');
  });

  it('la vente, le Troc et la réparation proposent les objets des membres de la compagnie qui visite', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect([porteursProposes('ajouterALaVente'), porteursProposes('trocCeder'), porteursProposes('reparer')]).toEqual([new Set(['b1']), new Set(['b1']), new Set(['b1'])]);
  });

  it('l’accès réservé du service se juge sur la compagnie qui visite', () => {
    B = ouvrir({}, true);
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect(g().merchant?.compagnie).toBe(B);
  });
});
