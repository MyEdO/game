/**
 * L'ACHAT AU LIEU D'UNE COMPAGNIE HORS DU GROUPE (MyEdO/game#5214, D1) : une compagnie qui se tient à un lieu à échoppe,
 * le groupe ailleurs, ouvre la boutique de ce lieu par le verbe du joueur (`ouvrirLaBoutique(echoppe, compagnie)`) et y
 * achète par les choix de l'échoppe : ses porteurs paient, reçoivent et font la Disponibilité de l'étal, dont le stock
 * s'épuise. Le lecteur des achats au lieu (`selectionDuLieu`) lit le stock en vigueur, celui d'un lieu jamais visité
 * compris. Pendant la visite, chaque acteur de l'étal (négociateur, vendeur, troqueur, réparé, titulaire du rabais),
 * l'accès du service, le marché de la région (prix des aliments, routes favorables) et la vue de la vente se lisent sur
 * la compagnie qui visite, jamais sur le groupe. Une ouverture menée par le pilote IA tire le stock en ligne, même sous
 * un siège MJ.
 *
 * Carte, scènes, échoppe et article DÉCLARÉS par la suite.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene, type Scene } from './monde/scene';
import { placeServiceMerchantId, type WorldMap } from './worldMap';
import type { IdDeCompagnie } from './designations';
import type { IdDeRegion } from '../lib/idDeLieu';
import { avecLaPosition, placeDuHeros } from './compagnies';
import { nomDe } from '../engine/nom';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { availabilitySearchBonus } from '../engine/disponibilite';
import { contexteDAchat, devisDeVente, lignesDAchat, selectionDuLieu } from './merchantFlow';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { porteurDeLObjet } from './monde/carrier';
import { itemFromTrappingById } from '../engine/items';
import { trappingsEnVente } from '../data/schemas/catalogue/objets';
import { fromBrass } from '../engine/money';
import { applyActiveEffect, EFFET_DU_RABAIS_D_INTERMEDE } from '../engine/effetsActifs';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { ModificateurDuMarcheDIntermede } from './opsDIntermede';
import { marchandEnVue } from './marchandEnVue';
import { jouerPourLIA } from './cascade';
import { t } from '../i18n';

const ARCHETYPE = 'marchand-de-test';
const SORTE = 'echoppe-de-test';
const ARTICLE = 'article-de-test';
const PAIN = 'pain-de-test';
const RARE = 'rare-de-test';
const LICENCE = 'licence-guilde-des-medecins';
const source = { book: 'livre-de-base', page: 291 };
const CATALOGUE = catalogueAvec({
  'trappings.json': [{
    type: 'trappings', id: ARTICLE, label: 'Article de test', accord: 'masculin', categorie: 'trapping', subType: null, qualities: [],
    availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source,
  }, {
    type: 'trappings', id: PAIN, label: 'Pain de test', accord: 'masculin', categorie: 'trapping', subType: null, qualities: [],
    availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, aliment: true, source,
  }, {
    type: 'trappings', id: RARE, label: 'Rare de test', accord: 'masculin', categorie: 'trapping', subType: null, qualities: [],
    availability: 'rare', price: { gold: 0, silver: 1, brass: 0 }, source,
  }],
  'merchants.json': [{
    id: ARCHETYPE, type: 'merchants', label: 'Marchand de test', category: { categories: ['trapping'] }, resaleRate: 0.5, curated: [ARTICLE, PAIN],
    licencesDeGuilde: [{ id: LICENCE }],
  }],
  'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Échoppe de test', merchantArchetype: { id: ARCHETYPE }, offres: [{ id: 'entrer', label: 'Entrer', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'boutique' } } }] }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const X = lieuDeTest('bourg');
const Y = lieuDeTest('hameau');
const ECHOPPE = etablissementDeTest('echoppe');
const NORD = regionDeTest('nord');
const SUD = regionDeTest('sud');
const ETAL = placeServiceMerchantId({ lieu: X, etablissement: ECHOPPE });

/** La carte de la suite : le Bourg au Nord, le Hameau au Sud ; l'échoppe du Bourg, `reservee`, n'ouvre qu'à qui se tient
 *  au Bourg. */
const carte = (reservee: boolean): WorldMap => {
  const echoppe = { id: ECHOPPE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'L’échoppe' };
  return {
    id: 'carte', label: 'Carte', routes: [],
    regions: [{ id: NORD, label: 'Nord' }, { id: SUD, label: 'Sud' }],
    places: [
      {
        id: X, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' }, taille: 3, region: { id: NORD },
        services: [reservee ? { ...echoppe, when: { kind: 'position', lieu: { lieu: { id: X } } }, refus: { texte: 'Réservée' } } : echoppe],
      },
      { id: Y, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-hameau' }, region: { id: SUD } },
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
    g().fenetreChoisir('marchand', 'payeur', 'b1');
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

  it('`selectionDuLieu` écarte l’objet hors stock que seule la Guilde fournit', () => {
    banc.recomposer(catalogueDeTest({ ...livreDe(CATALOGUE), regles: { ...CATALOGUE.composition.regles, 'marche-membres-de-guildes': true } }));
    banc.setState((s) => avecLaPosition(s, { lieu: X }));
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, items: [...(h.items ?? []), { ...itemFromTrappingById(LICENCE, idsDeTest, undefined, undefined, CATALOGUE)!, uid: 'licence-a1' }] })));
    banc.setState((s) => ({ merchantStocks: { ...s.merchantStocks, [ETAL]: {
      stock: [{ id: ARTICLE, label: 'Article de test', qty: 3 }], rolledAt: s.gameTime, echecs: [{ id: RARE, availability: 'rare', roll: 90, target: 25 }],
    } } } as never));
    g().ouvrirLaBoutique(ECHOPPE);
    const ligne = lignesDAchat(g(), g().merchant!, g().catalogue).find((l) => l.id === RARE);
    expect([ligne?.qty, ligne?.refus, !!ligne?.demandeALaGuilde], 'la ligne de Guilde de l’étal').toEqual([0, null, true]);
    g().fenetreFermer('marchand');
    expect(selectionDuLieu(g(), 'a1')(objet(RARE))).toBe(false);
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
    // L'étape de Marchandage, qu'aucun siège ne tient ici, se jette d'office (`ouvrirLEtape`) : son opposition au journal.
    expect(g().journal.find((e) => e.sorte === 'opposition')).toMatchObject({ defenseur: { nom: nomDe(heros('b1')) } });
  });

  it('la vente, le Troc et la réparation proposent les objets des membres de la compagnie qui visite', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect([porteursProposes('ajouterALaVente'), porteursProposes('trocCeder'), porteursProposes('reparer')]).toEqual([new Set(['b1']), new Set(['b1']), new Set(['b1'])]);
  });

  it('la vue de la vente liste les membres de la compagnie qui visite', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect(marchandEnVue(g(), CATALOGUE)?.vente.heros.map((h) => h.id)).toEqual(['b1']);
  });

  it('une ouverture menée par le pilote IA tire le stock en ligne sous un siège MJ ; hors pilote, elle ouvre la cascade', () => {
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    jouerPourLIA(g, 'b1', (a) => a.ouvrirLaBoutique(ECHOPPE, B));
    expect([g().merchant?.entityId, g().pendingCascade], 'pilote IA').toEqual([ETAL, null]);
    B = ouvrir();
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    g().ouvrirLaBoutique(ECHOPPE, B);
    const p = g().pendingCascade;
    expect([g().merchant, p?.participants[p.cursor]?.kind], 'hors pilote').toEqual([null, 'stockDuMarchand']);
  });

  it('l’accès réservé du service se juge sur la compagnie qui visite', () => {
    B = ouvrir({}, true);
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect(g().merchant?.compagnie).toBe(B);
  });
});

/** Le Bourg, où se tient `B`, est au Nord ; le Hameau, où se tient le groupe, au Sud. Le marché d'intermède porte
 *  `effets`. */
const marcheDesRegions = (...effets: ModificateurDuMarcheDIntermede[]) => banc.setState({ modificateursDuMarcheDIntermede: effets });
const hausse = (region: IdDeRegion): ModificateurDuMarcheDIntermede => ({ source: 'hausse', region, prixDesAlimentsPct: 100 });
const routes = (region: IdDeRegion): ModificateurDuMarcheDIntermede => ({ source: 'routes', region, disponibiliteNonExotique: true });

describe('pendant la visite d’une compagnie hors du groupe, l’étal lit le marché de SA région (MyEdO/game#5214)', () => {
  let B: IdDeCompagnie;
  beforeEach(() => { B = ouvrir(); });

  it('le prix des aliments suit la hausse de la région de la compagnie qui visite, non celle du groupe', () => {
    marcheDesRegions(hausse(SUD));
    g().ouvrirLaBoutique(ECHOPPE, B);
    const facteur = () => contexteDAchat(g(), g().merchant!, g().catalogue).facteurRegional?.(PAIN) ?? 1;
    expect(facteur()).toBe(1);
    marcheDesRegions(hausse(NORD));
    expect(facteur()).toBe(2);
  });

  it('la Disponibilité de l’étal suit les routes favorables de la région de la compagnie qui visite', () => {
    const tirage = (...effets: ModificateurDuMarcheDIntermede[]) => {
      B = ouvrir();
      marcheDesRegions(...effets);
      g().ouvrirLaBoutique(ECHOPPE, B);
      return g().merchantStocks[ETAL];
    };
    const sans = tirage();
    expect(tirage(routes(SUD)), 'les routes du groupe').toEqual(sans);
    expect(tirage(routes(NORD)), 'les routes de la compagnie qui visite').not.toEqual(sans);
  });

  it('la vente se cote à la région de la compagnie qui visite', () => {
    banc.setState((s) => ecrireActeur(s, 'b1', (h) => ({
      ...h, items: [...(h.items ?? []), { ...itemFromTrappingById(PAIN, idsDeTest, undefined, undefined, CATALOGUE)!, uid: 'pain-b1' }],
    })));
    const gain = (...effets: ModificateurDuMarcheDIntermede[]) => {
      marcheDesRegions(...effets);
      return toBrass(devisDeVente(g().merchant!, g(), objetDuNarratif(g().campaignNarratif, CATALOGUE), CATALOGUE).total);
    };
    g().ouvrirLaBoutique(ECHOPPE, B);
    g().fenetreChoisir('marchand', 'ajouterALaVente', 'pain-b1');
    const sans = gain();
    expect(sans).toBeGreaterThan(0);
    expect([gain(hausse(SUD)), gain(hausse(NORD))]).toEqual([sans, 2 * sans]);
  });

  it('`selectionDuLieu` écarte l’aliment que la hausse de la région de la compagnie rend trop cher', () => {
    marcheDesRegions();
    g().ouvrirLaBoutique(ECHOPPE, B);
    const prix = toBrass(garanti(lignesDAchat(g(), g().merchant!, CATALOGUE).find((l) => l.id === PAIN && l.qty > 0)?.prix, PAIN, 'pain en stock'));
    banc.setState((s) => ecrireActeur(s, 'b1', (h) => withBourseMoney(h, fromBrass(Math.ceil(prix * 1.5)), idsDeTest)));
    const achetable = (...effets: ModificateurDuMarcheDIntermede[]) => { marcheDesRegions(...effets); return selectionDuLieu(g(), 'b1')(objet(PAIN)); };
    expect([achetable(hausse(SUD)), achetable(hausse(NORD))]).toEqual([true, false]);
  });

  it('la recherche active est refusée à la compagnie qui visite', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect(reglageDuChoixDeFenetre(g(), 'marchand', 'chercher').valeurs?.map((v) => v.refus)).toEqual([t('mf.rechercheHorsDuGroupe')]);
  });

  it('le rabais d’intermède se propose aux seuls membres de la compagnie qui visite', () => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    banc.setState((s) => ({
      interlude: { ...s.interlude, phase: 'achats' } as never,
      ...ecrireActeur(s, ['a1', 'b1'], (h) => {
        const heros = structuredClone(h);
        applyActiveEffect(heros, { label: 'Rabais', effectId: EFFET_DU_RABAIS_D_INTERMEDE, bonus: 0, duration: { scale: 'permanent' } }, []);
        return heros;
      }),
    }));
    expect(reglageDuChoixDeFenetre(g(), 'marchand', 'beneficiaireDuRabais').valeurs?.map((v) => v.valeur)).toEqual([null, 'b1']);
  });
});
