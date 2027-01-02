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
import { lotOuvert } from './cargaison.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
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
import { contexteDAchat, lignesDAchat } from './etalDuMarchand';
import { devisDeVente, selectionDuLieu } from './merchantFlow';
import { refusDeLOffreDuService } from './lieuFlow';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { porteurDeLObjet } from './monde/carrier';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { trappingsEnVente } from '../data/schemas/catalogue/objets';
import { fromBrass } from '../engine/money';
import { testValue } from '../engine/skills';
import { MARCHANDAGE } from '../engine/bargain';
import { applyActiveEffect, EFFET_DU_RABAIS_D_INTERMEDE } from '../engine/effetsActifs';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { ModificateurDuMarcheDIntermede } from './opsDIntermede';
import { marchandEnVue } from './marchandEnVue';
import { jouerPourLIA } from './piloteDeCascade';
import { emptyScene } from './monde/sceneNeuve';
import { premierTour } from './tourDeCampagne/reglage';
import { MINUTES_PER_DAY } from '../engine/clock';

const ARCHETYPE = 'marchand-de-test';
const SORTE = 'echoppe-de-test';
const COMPTOIR = 'comptoir-de-test';
const ARTICLE = 'article-de-test';
const PAIN = 'pain-de-test';
const RARE = 'rare-de-test';
const LICENCE = 'licence-guilde-des-medecins';
const source = { book: 'livre-de-base', page: 291 };
const poser = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag } }) as const;
const PRIX = { montant: { brass: 2400 }, payeur: 'groupe' } as const;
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
    id: ARCHETYPE, type: 'merchants', label: 'Marchand de test', categorie: { categories: ['trapping'] }, resaleRate: 0.5, curated: [ARTICLE, PAIN],
    licencesDeGuilde: [{ id: LICENCE }],
  }],
  'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Échoppe de test', merchantArchetype: { id: ARCHETYPE }, offres: [{ id: 'entrer', label: 'Entrer', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'boutique' } } }] }, {
    id: COMPTOIR, type: 'lieux-services', label: 'Comptoir de test', offres: [
      { id: 'a-prix-groupe', label: 'À prix du groupe', temps: { minutes: 0 }, price: PRIX, flow: poser('pris') },
      { id: 'a-marchander', label: 'À marchander', negoce: 'achat', temps: { minutes: 0 }, price: PRIX, flow: poser('pris') },
      { id: 'a-prix-heros', label: 'À prix du héros', temps: { minutes: 0 }, price: { ...PRIX, payeur: 'heros' }, flow: poser('pris') },
      { id: 'choix-a-prix', label: 'Choix à prix', temps: { minutes: 0 }, flow: { kind: 'choix', invite: 'Payer ?', options: [{ id: 'oui', label: 'Oui', price: PRIX, flow: poser('paye') }, { id: 'non', label: 'Non' }] } },
      { id: 'recette', label: 'Recette', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 120 }, groupe: true }] } } },
      { id: 'recette-de-force', label: 'Recette de force', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: { charOf: 'force' } }, groupe: true }] } } },
      { id: 'cadeau', label: 'Cadeau', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'giveTrapping', objet: { id: ARTICLE } }] } } },
      { id: 'px', label: 'PX', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] } } },
      { id: 'par-chance', label: 'Par chance', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'parChance', chance: 99, ops: [{ op: 'px', amount: 5 }] }] } } },
      { id: 'faim', label: 'Faim', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'inflictHunger', jours: 1, target: 'groupe' } } },
      { id: 'reservee', label: 'Réservée', temps: { minutes: 0 }, when: { kind: 'flag', expr: 'cle' }, refus: { texte: 'Réservée aux porteurs de la clé.' }, flow: poser('pris') },
      { id: 'test-garde', label: 'Test gardé', temps: { minutes: 0 }, flow: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'facile', when: { kind: 'flag', expr: 'cle' } }, reussite: poser('joue'), echec: poser('joue') } },
      { id: 'chacun', label: 'Chacun', temps: { minutes: 0 }, flow: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'facile', chacun: 'tous' }, reussite: poser('joue'), echec: poser('joue') } },
      { id: 'volontaires', label: 'Volontaires', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ops', on: { volontaires: 'Qui donne ?' }, ops: [{ op: 'giveTrapping', objet: { id: ARTICLE } }] } } },
      { id: 'verbe-du-lieu', label: 'Verbe du lieu', prendLeTour: true, flow: poser('joue') },
      { id: 'effacer', label: 'Effacer', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'clearObjective', id: 'x' } } },
      { id: 'tout-effacer', label: 'Tout effacer', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'clearObjective' } } },
    ],
  }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const X = lieuDeTest('bourg');
const Y = lieuDeTest('hameau');
const ECHOPPE = etablissementDeTest('echoppe');
const GUICHET = etablissementDeTest('guichet');
const NORD = regionDeTest('nord');
const SUD = regionDeTest('sud');
const ETAL = placeServiceMerchantId({ lieu: X, etablissement: ECHOPPE });

/** La carte de la suite : le Bourg au Nord, le Hameau au Sud ; l'échoppe du Bourg, `reservee`, n'ouvre qu'à qui se tient
 *  au Bourg ; le guichet du Bourg tient les offres du comptoir. */
const carte = (reservee: boolean): WorldMap => {
  const echoppe = { id: ECHOPPE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'L’échoppe' };
  return {
    id: 'carte', label: 'Carte', routes: [],
    regions: [{ id: NORD, label: 'Nord' }, { id: SUD, label: 'Sud' }],
    places: [
      {
        id: X, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' }, taille: 3, region: { id: NORD },
        services: [
          reservee ? { ...echoppe, when: { kind: 'position', lieu: { lieu: { id: X } } }, refus: { texte: 'Réservée' } } : echoppe,
          { id: GUICHET, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', COMPTOIR, undefined, CATALOGUE) }, label: 'Le guichet' },
        ],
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
  banc = ouvrirLeBanc({ catalogue: CATALOGUE });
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

  it.each(['marchand', 'receleur-5e'])('la Disponibilité de l’étal se lit sur les porteurs de la compagnie qui le visite, dont un %s', (carriere) => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    const sans = g().merchantStocks[ETAL]?.echecs ?? [];
    ouvrir({ b1: carriere });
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

  it('une ouverture menée par le pilote IA tire le stock en ligne sous un siège MJ ; hors pilote, elle montre le lot de dés au MJ', () => {
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    jouerPourLIA(g, 'b1', (a) => a.ouvrirLaBoutique(ECHOPPE, B));
    expect([g().merchant?.entityId, g().pendingCascade], 'pilote IA').toEqual([ETAL, null]);
    B = ouvrir();
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    g().ouvrirLaBoutique(ECHOPPE, B);
    expect([g().merchant, lotOuvert(g())?.lot.cible], 'hors pilote').toEqual([null, 'reassort']);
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

  it('la compagnie qui visite cherche une journée par jour : le meilleur des siens jette le Ragot, l’étal se réassortit, l’heure du groupe ne bouge pas (LDB 59 l.50, MyEdO/game#5685)', () => {
    g().recruterLeHeros(engage('b2'), B);
    const sociable = (id: string, valeur: number) => banc.setState((s) => ecrireActeur(s, id, (h) => ({ ...h, dead: false, characteristics: { ...h.characteristics, sociabilite: valeur } })));
    sociable('a1', 99);
    sociable('b1', 30);
    sociable('b2', 90);
    g().ouvrirLaBoutique(ECHOPPE, B);
    const [heure, avant] = [g().gameTime, g().merchantStocks[ETAL]];
    const ecrites = capterLesEntrees(banc);
    g().fenetreChoisir('marchand', 'chercher', true);
    expect(ecrites.flatMap((e) => (e.sorte === 'jet' && 'teste' in e.camp.sujet && e.camp.sujet.teste.skill?.id === 'ragot' ? [e.camp.nom] : []))).toEqual([nomDe(heros('b2'))]);
    expect(g().gameTime).toBe(heure);
    expect(g().merchantStocks[ETAL]).toMatchObject({ recherche: { heure, compagnie: B }, arrivages: expect.any(Array) });
    expect(g().merchantStocks[ETAL]!.stock, 'un stock neuf').not.toBe(avant!.stock);
    const refus = () => reglageDuChoixDeFenetre(g(), 'marchand', 'chercher').valeurs?.map((v) => v.refus);
    expect(refus(), 'sa journée est passée').toEqual([{ motif: 'journeeDeRecherchePassee' }]);
    banc.setState({ gameTime: heure + MINUTES_PER_DAY });
    expect(refus()).toEqual([null]);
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

/** Les drapeaux de la compagnie `B`. */
const drapeauxDe = (B: IdDeCompagnie) => garanti(g().compagnies.find((c) => c.id === B), B, 'compagnie').flags ?? {};
/** Les bourses du groupe (`a1`) et de `b1`, en sous de cuivre. */
const bourses = () => ({ a1: bourse('a1'), b1: bourse('b1') });
/** `b1` prend pour `B`, sous le pilote IA, l'offre `offre` du guichet ; rend le refus. */
const prendre = (B: IdDeCompagnie, offre: string) => jouerPourLIA(g, 'b1', (a) => a.prendreLOffre(GUICHET, offre, B));
/** Les drapeaux d'une clé posée chez `B` seul, puis chez le groupe seul. */
const cleChez = (B: IdDeCompagnie, chez: 'B' | 'groupe') => banc.setState((s) => ({
  compagnies: s.compagnies.map((c) => (c.id === B ? { ...c, flags: chez === 'B' ? { cle: true } : {} } : c)),
  flags: chez === 'groupe' ? { ...s.flags, cle: true } : {},
}));

describe('un Flow porté par une compagnie hors du groupe paie, encaisse et se juge chez elle (MyEdO/game#7105)', () => {
  let B: IdDeCompagnie;
  beforeEach(() => { B = ouvrir(); });

  it('un prix `groupe` ou `heros` d’une offre prise par la compagnie se paie de sa bourse, le groupe intact', () => {
    for (const offre of ['a-prix-groupe', 'a-prix-heros']) {
      B = ouvrir();
      const avant = bourses();
      expect(prendre(B, offre), offre).toBeNull();
      expect([bourses().a1 - avant.a1, bourses().b1 - avant.b1, drapeauxDe(B).pris], offre).toEqual([0, -2400, true]);
    }
  });

  it('le Marchandage d’une offre est soutenu par la compagnie qui la prend, jamais par le groupe (LDB 12 l.187-200 ; MyEdO/game#6534)', () => {
    const cibleDuMarchandeur = (...renforts: string[]): number | undefined => {
      B = ouvrir();
      for (const id of ['a2', 'a3']) g().recruterLeHeros(engage(id));
      for (const id of renforts) g().recruterLeHeros(engage(id), B);
      expect(prendre(B, 'a-marchander')).toBeNull();
      return g().journal.flatMap((l) => ('sorte' in l && l.sorte === 'opposition' ? [l.defenseur.cible] : [])).pop();
    };
    const seul = garanti(cibleDuMarchandeur(), 'b1', 'Marchandage joué');
    expect(seul).toBe(testValue(heros('b1'), MARCHANDAGE, undefined, CATALOGUE));
    expect(cibleDuMarchandeur('b2')).toBe(seul + 10);
  });

  it('le refus du prix se juge sur la bourse de la compagnie qui prend, non sur celle du groupe', () => {
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => withBourseMoney(h, fromBrass(0), idsDeTest)));
    expect(refusDeLOffreDuService(g(), GUICHET, 'a-prix-groupe', B), 'groupe fauché, compagnie solvable').toBeNull();
    banc.setState((s) => ecrireActeur(s, ['a1', 'b1'], (h) => withBourseMoney(h, fromBrass(h.id === 'a1' ? 100_000 : 0), idsDeTest)));
    expect(refusDeLOffreDuService(g(), GUICHET, 'a-prix-groupe', B), 'compagnie fauchée, groupe solvable').toEqual({ motif: 'bourseInsuffisante', cout: fromBrass(2400) });
  });

  it('le prix d’un nœud `choix` du Flow de la compagnie se paie de sa bourse', () => {
    const avant = bourses();
    expect(prendre(B, 'choix-a-prix')).toBeNull();
    expect([bourses().a1 - avant.a1, bourses().b1 - avant.b1, drapeauxDe(B).paye]).toEqual([0, -2400, true]);
  });

  it('l’op `money` à `groupe` du Flow de la compagnie crédite sa bourse, son montant lu sur son membre', () => {
    const avant = bourses();
    expect(prendre(B, 'recette')).toBeNull();
    expect([bourses().a1 - avant.a1, bourses().b1 - avant.b1]).toEqual([0, 120]);
    banc.setState((s) => ecrireActeur(s, ['a1', 'b1'], (h) => ({ ...h, characteristics: { ...h.characteristics, force: h.id === 'a1' ? 30 : 50 } })));
    const avantForce = bourses();
    expect(prendre(B, 'recette-de-force')).toBeNull();
    expect([bourses().a1 - avantForce.a1, bourses().b1 - avantForce.b1], 'la Force de son membre, non du meneur du groupe').toEqual([0, 50]);
  });

  it('les ops de feuille, les PX et la Faim à `groupe` du Flow de la compagnie visent ses membres', () => {
    expect(prendre(B, 'cadeau')).toBeNull();
    expect([unites('a1', ARTICLE), unites('b1', ARTICLE)], 'objet').toEqual([0, 1]);
    const px = { a1: heros('a1').xp ?? 0, b1: heros('b1').xp ?? 0 };
    expect(prendre(B, 'px')).toBeNull();
    expect([(heros('a1').xp ?? 0) - px.a1, (heros('b1').xp ?? 0) - px.b1], 'PX').toEqual([0, 10]);
    const fiches = { a1: JSON.stringify(heros('a1')), b1: JSON.stringify(heros('b1')) };
    expect(prendre(B, 'faim')).toBeNull();
    expect([JSON.stringify(heros('a1')) === fiches.a1, JSON.stringify(heros('b1')) === fiches.b1], 'Faim').toEqual([true, false]);
  });

  it('les ops d’une op du monde à chance du Flow de la compagnie se jouent sur ses membres', () => {
    const px = { a1: heros('a1').xp ?? 0, b1: heros('b1').xp ?? 0 };
    expect(prendre(B, 'par-chance')).toBeNull();
    const p = garanti(g().pendingCascade, 'par-chance', 'dé du monde');
    g().jetImposerLeResultat('cascadeTirage', 1, p.participants[p.cursor].id);
    g().jetValider('cascade');
    expect([(heros('a1').xp ?? 0) - px.a1, (heros('b1').xp ?? 0) - px.b1]).toEqual([0, 5]);
  });

  it('l’accès `when` d’une offre se juge sur les drapeaux de la compagnie qui la prend', () => {
    cleChez(B, 'B');
    expect(refusDeLOffreDuService(g(), GUICHET, 'reservee', B), 'clé chez la compagnie').toBeNull();
    cleChez(B, 'groupe');
    expect(refusDeLOffreDuService(g(), GUICHET, 'reservee', B), 'clé chez le groupe').toEqual({ motif: 'accesReserve', texte: 'Réservée aux porteurs de la clé.' });
  });

  it('le `when` d’un Test du Flow de la compagnie se juge sur son porteur, et le Test se joue chez elle', () => {
    cleChez(B, 'B');
    expect(prendre(B, 'test-garde')).toBeNull();
    expect([drapeauxDe(B).joue, g().flags.joue ?? null], 'clé chez la compagnie').toEqual([true, null]);
    B = ouvrir();
    cleChez(B, 'groupe');
    expect(prendre(B, 'test-garde')).toBeNull();
    expect([drapeauxDe(B).joue ?? null, g().flags.joue ?? null], 'clé chez le groupe').toEqual([null, null]);
  });

  it('le Test de chacun et les volontaires du Flow de la compagnie se décident chez ses membres, sans le siège du groupe', () => {
    g().prendreLOffre(GUICHET, 'chacun', B);
    expect([g().pendingCascade, drapeauxDe(B).joue, g().flags.joue ?? null], 'Test de chacun').toEqual([null, true, null]);
    B = ouvrir();
    g().prendreLOffre(GUICHET, 'volontaires', B);
    expect([g().pendingCascade, g().journal[g().journal.length - 1]], 'volontaires : le membre de l’IA renonce').toEqual([null, expect.objectContaining({ sorte: 'sansObjet', raison: { motif: 'sansVolontaire' } })]);
  });

  it('une offre déclarée en ordre de tour (`prendLeTour`) prend celui de la compagnie, l’horloge en place, une seule fois ; hors d’un tour, elle se refuse (MyEdO/game#5755)', () => {
    expect(refusDeLOffreDuService(g(), GUICHET, 'verbe-du-lieu', B), 'hors d’un tour').toMatchObject({ motif: 'aucunTour' });
    banc.setState((s) => ({ reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(s.gameTime, 1) }));
    const { gameTime } = g();
    expect(prendre(B, 'verbe-du-lieu')).toBeNull();
    expect([g().tourDeCampagne!.ordres[B], drapeauxDe(B).joue, g().gameTime]).toEqual([{ verbe: 'tenir', occupee: true }, true, gameTime]);
    expect(refusDeLOffreDuService(g(), GUICHET, 'verbe-du-lieu', B), 'une prise par tour').toMatchObject({ motif: 'compagnieOccupee' });
  });

  it('`clearObjective` du Flow de la compagnie solde ses objectifs, jamais ceux de la partie', () => {
    const pile = [{ id: 'x', titre: 'x', texte: 'de la partie' }, { id: 'x', titre: 'x', texte: 'de B', porteur: { compagnie: B } }, { id: 'y', titre: 'y', texte: 'de B', porteur: { compagnie: B } }];
    const restants = () => g().objectives.map((o) => o.texte);
    banc.setState({ objectives: pile });
    expect(prendre(B, 'effacer')).toBeNull();
    expect(restants(), 'par id').toEqual(['de la partie', 'de B']);
    banc.setState({ objectives: pile });
    expect(prendre(B, 'tout-effacer')).toBeNull();
    expect(restants(), 'sans id').toEqual(['de la partie']);
  });
});
