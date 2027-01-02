/**
 * L'ÉTAL TENU EN CONTREPARTIE ET LE BUT `commercer` (MyEdO/game#7016) : à l'étal qu'une compagnie tient, ou qu'une
 * faction tient par sa compagnie au lieu, la vente fait passer l'instance vendue au receveur de la contrepartie et son
 * prix de la bourse de celle-ci au vendeur ; l'achat, le Troc et la réparation y créditent l'or payé ou y font passer les
 * biens cédés ; l'or de la partie (`orDeLaPartie`) ne bouge pas. L'échoppe d'une faction sans sa compagnie au lieu est
 * fermée ; sans tenant, l'étal reste un marchand de scène. Une contrepartie achète les prises que sa bourse paie. Une
 * compagnie de l'IA qui porte une prise prend le but `commercer` et marche à l'acheteuse ; dont le profil pèse
 * `commercer`, elle vend à l'étal de son lieu avant tout départ, quel que soit son motif. Lustria 85 l.7 ; LDB 59 l.54 ;
 * MyEdO/game#7129 ; MyEdO/game#7346.
 *
 * Carte, scènes, échoppe, articles et prise DÉCLARÉS par la suite.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { resoudreLeTour } from '../bancDeLExpedition.testkit';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import type { IdDeCompagnie } from './designations';
import { avecLaPosition, compagnieParId, effectifDeLaCompagnie, membreParId, placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { isRation, unitesDeLObjet } from '../engine/items/inventaire';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { degatsSubis } from '../engine/repair';
import { jouerPourLIA } from './piloteDeCascade';
import { emplettesDesPreparatifs, faireLesEmplettes, faireReparer } from './achatsALEtal';
import type { Preparatif, SorteDePreparatif } from './preparatifs';
import { patchDuTransfert, porteurDeLObjet } from './monde/carrier';
import { orDeLaPartie } from './bourseFlow';
import { coursDuProchain } from './coursDesBiens';
import {
  acheteurDesPrises,
  debouchesDesPrises,
  devisDeVente,
  refusDeLaBoutique,
} from './merchantFlow';
import { snapshotSave } from './persistance/save';
import { estASolder } from './expeditionFinancee';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { runFlow } from './effets/effets';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { COMBAT_DE_ROUTE, CONQUERANTS, ENTREES, REGLAGE, enVilleSur, jeu, poserSous, sceneDu } from './tourDeCampagne.testkit';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { previsionsDeLIA } from './tourDeCampagne/conduite';
import { joursDuTour } from './tourDeCampagne/reglage';
import { dayIndex, semainesCompletes } from '../engine/clock';
import { gagesHebdo } from '../engine/gages';
import { actorStatus } from '../engine/social';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { JeuOuvert } from '../hote/partie';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Tenant } from '../data/schemas/grammaire/faction';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import type { ItemInstance } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const ARCHETYPE = 'marchand-de-test';
const SORTE = 'echoppe-de-test';
const ARTICLE = 'article-de-test';
const PRISE = 'prise-de-test';
const PRISE_CHERE = 'prise-chere-de-test';
const [ECLAT, RAFFINE] = ['eclat-de-test', 'raffine-de-test'];
const SAC = 'sac-de-test';
const FRANC_TIREUR = 'franc-tireur-de-test';
const ARMURE = 'armure-de-test';
const VIVRES = 'vivres-de-test';
const PELISSE = 'pelisse-de-test';
const source = { book: 'livre-de-base', page: 291 };
const trapping = (id: string, champs: Record<string, unknown>) =>
  ({ type: 'trappings', id, label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source, ...champs });
const LIVRE = {
  'trappings.json': [
    trapping(ARTICLE, {}),
    trapping(VIVRES, { capabilities: { isRations: true } }),
    trapping(PELISSE, { capabilities: { weatherProtection: true }, price: { gold: 2, silver: 0, brass: 0 } }),
    trapping(PRISE, { availability: null, price: { gold: 1, silver: 0, brass: 0 }, valeurDeRevente: true }),
    trapping(PRISE_CHERE, { availability: null, price: { gold: 5, silver: 0, brass: 0 }, valeurDeRevente: true }),
    ...[ECLAT, RAFFINE].map((id) => trapping(id, { availability: null, price: { gold: 3, silver: 0, brass: 0 }, valeurDeRevente: { cours: { marche: 'eclats', parts: [100, 60, 45, 40] } } })),
    trapping(SAC, { container: { capacity: 4 }, price: { gold: 0, silver: 2, brass: 0 } }),
    trapping(ARMURE, { categorie: 'armor', subType: { id: 'cuir-souple' }, enc: 0, localisation: 'Tête', pa: 1, price: { gold: 0, silver: 8, brass: 0 } }),
  ],
  'merchants.json': [{ id: ARCHETYPE, type: 'merchants', label: 'Marchand de test', categorie: { categories: ['trapping'] }, resaleRate: 0.5, curated: [ARTICLE, VIVRES, PELISSE] }],
  'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Échoppe de test', merchantArchetype: { id: ARCHETYPE }, offres: [{ id: 'entrer', label: 'Entrer', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'boutique' } } }] }],
  'creatures.json': [{ ...entreeDe('creatures', 'chevalier', catalogueDuProcessus()), id: FRANC_TIREUR, embauche: { semaines: 4, refuse: [] } }],
  ...LIVRE_DES_FACTIONS,
};
const CATALOGUE = catalogueAvec(LIVRE as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const X = lieuDeTest('bourg');
const Y = lieuDeTest('hameau');
const Z = lieuDeTest('rive');
const ECHOPPE = etablissementDeTest('echoppe');
const NORD = regionDeTest('nord');
const echoppe = (tenue: boolean) => ({
  id: ECHOPPE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'L’échoppe',
  ...(tenue ? { tenant: { faction: { id: GUILDE } } } : {}),
});

/** Le Bourg et son échoppe (tenue par la guilde si `tenue`), le Hameau, sans route. */
const carte = (tenue: boolean): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [], regions: [{ id: NORD, label: 'Nord' }],
  places: [
    { id: X, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' }, taille: 3, region: { id: NORD }, services: [echoppe(tenue)] },
    { id: Y, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-hameau' }, region: { id: NORD } },
  ],
} as never);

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
const or = () => orDeLaPartie(g());
const objet = (id: string, uid: string, champs: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, CATALOGUE), id, 'objet de fixture'), uid, ...champs });
const donner = (heroId: string, ...items: ItemInstance[]) => banc.setState((s) => ecrireActeur(s, heroId, (h) => ({ ...h, items: [...(h.items ?? []), ...items] })));
const argent = (heroId: string, gold: number) => banc.setState((s) => ecrireActeur(s, heroId, (h) => withBourseMoney(h, { gold, silver: 0, brass: 0 }, idsDeTest)));
/** Joue les ops du monde `ops` par un Flow. */
const ops = (...o: GameOp[]) => runFlow(g, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: o } });
/** Pose le tenant `tenant` de l'échoppe du Bourg, comme le pose la partie (`Jeu.tenants`) : l'op `changerDeTenant` ne
 *  désigne d'autre compagnie que celle du groupe (`tenantDesigne`). */
const tenir = (tenant: Tenant) => banc.setState((s) => ({ tenants: { ...s.tenants, [cleDuNoeud({ lieu: X, etablissement: ECHOPPE })]: tenant } }));
const rallier = (compagnie: IdDeCompagnie) => ops({ op: 'changerDeFaction', compagnie: { id: compagnie }, faction: { id: GUILDE } } as GameOp);
const deplacer = (compagnie: IdDeCompagnie, lieu: string) => ops({ op: 'deplacerCompagnie', compagnie: { id: compagnie }, vers: { lieu: { id: lieu } } } as GameOp);

/** Le groupe `a1` au Hameau ; la vendeuse B (`b1`) et l'acheteuse C (`c1`, `c2`) au Bourg, chacun à 100 CO ; `b1` porte la
 *  prise `butin`. */
function ouvrir(tenue = false): { B: IdDeCompagnie; C: IdDeCompagnie } {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const derniere = (): IdDeCompagnie => { const cs = g().compagnies; return cs[cs.length - 1]!.id; };
  g().chargerLeProjet({ scenes: [scene('scene-bourg'), scene('scene-hameau')], entryId: 'scene-bourg', worldMap: carte(tenue), projet: null });
  g().recruterLeHeros(engage('a1'));
  g().creerLaCompagnie('Vendeurs');
  const B = derniere();
  g().recruterLeHeros(engage('b1'), B);
  g().creerLaCompagnie('Maisonnée');
  const C = derniere();
  g().recruterLeHeros(engage('c1'), C);
  g().recruterLeHeros(engage('c2'), C);
  for (const id of ['a1', 'b1', 'c1', 'c2']) argent(id, 100);
  donner('b1', objet(PRISE, 'butin'));
  banc.setState((s) => avecLaPosition(s, { lieu: Y }));
  return { B, C };
}

/** La compagnie `B` vend les objets `uids` à l'échoppe du Bourg, par les verbes du joueur sous l'IA, au nom de son premier
 *  membre ; l'étal fermé. */
function vendre(B: IdDeCompagnie, ...uids: string[]): void {
  jouerPourLIA(g, effectifDeLaCompagnie(g(), B)[0].id, (a) => {
    a.ouvrirLaBoutique(ECHOPPE, B);
    for (const uid of uids) a.fenetreChoisir('marchand', 'ajouterALaVente', uid);
    a.fenetreChoisir('marchand', 'vendre', true);
    a.fenetreFermer('marchand');
  });
}

/** Les bourses des héros `ids` et l'or de la partie. */
const releve = (...ids: string[]) => ({ ...tableTotale(ids, bourse), or: or() });
const ecart = (avant: Record<string, number>, apres: Record<string, number>) => tableTotale(Object.keys(avant), (k) => apres[k] - avant[k]);

describe('la vente à l’étal tenu en contrepartie (MyEdO/game#7016)', () => {
  it('tenu par une compagnie : la prise passe à un membre de l’acheteuse, son prix de la bourse de l’acheteuse au vendeur, or de la partie inchangé', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    const avant = releve('b1', 'c1', 'c2');
    vendre(B, 'butin');
    expect(porteurDeLObjet(g(), 'butin')).toBe('c1');
    expect(ecart(avant, releve('b1', 'c1', 'c2'))).toEqual({ b1: 240, c1: -120, c2: -120, or: 0 });
  });

  it.each([false, true])('ce que porte un franc-tireur se vend au profit de ses compagnons, étal tenu : %s (MyEdO/game#5215)', (tenue) => {
    const { B, C } = ouvrir();
    if (tenue) tenir({ compagnie: { id: C } });
    for (const id of ['b2', 'b3']) g().recruterLeHeros(engage(id), B);
    banc.setState((s) => ecrireActeur(s, 'b1', (h) => ({ ...h, creatureId: FRANC_TIREUR })));
    const avant = releve('b1', 'b2', 'b3');
    vendre(B, 'butin');
    expect(ecart(avant, releve('b1', 'b2', 'b3'))).toMatchObject({ b1: 0, b2: 120, b3: 120 });
  });

  it('l’acheteuse insolvable refuse : le devis le dit, rien ne bouge', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    for (const id of ['c1', 'c2']) argent(id, 0);
    g().ouvrirLaBoutique(ECHOPPE, B);
    g().fenetreChoisir('marchand', 'ajouterALaVente', 'butin');
    expect(devisDeVente(g().merchant!, g(), objetDuNarratif(g().campaignNarratif, CATALOGUE), CATALOGUE).refus)
      .toEqual({ motif: 'contrepartieInsolvable', compagnie: 'Maisonnée', montant: fromBrass(240) });
    g().fenetreFermer('marchand');
    const avant = releve('b1', 'c1');
    vendre(B, 'butin');
    expect(porteurDeLObjet(g(), 'butin')).toBe('b1');
    expect(ecart(avant, releve('b1', 'c1'))).toEqual({ b1: 0, c1: 0, or: 0 });
  });

  it('un contenant plein : le contenant seul passe à l’acheteuse, son contenu reste au vendeur', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    donner('b1', objet(SAC, 'sac'), objet(ARTICLE, 'dedans', { inside: 'sac' }));
    vendre(B, 'sac');
    expect([porteurDeLObjet(g(), 'sac'), porteurDeLObjet(g(), 'dedans')]).toEqual(['c1', 'b1']);
  });

  it('tenue par une faction : sa compagnie au lieu achète ; absente du lieu, l’échoppe est fermée et la vente refusée ; or de la partie inchangé (MyEdO/game#7129)', () => {
    let { B, C } = ouvrir(true);
    rallier(C);
    let avant = releve('b1', 'c1', 'c2');
    vendre(B, 'butin');
    expect(porteurDeLObjet(g(), 'butin'), 'la compagnie de la faction au lieu achète').toBe('c1');
    expect(ecart(avant, releve('b1', 'c1', 'c2'))).toEqual({ b1: 240, c1: -120, c2: -120, or: 0 });
    ({ B, C } = ouvrir(true));
    rallier(C);
    deplacer(C, Y);
    expect(refusDeLaBoutique(g(), ECHOPPE, B), 'l’échoppe fermée').toEqual({ motif: 'echoppeFermee', qui: fixtureText('L’échoppe') });
    avant = releve('b1', 'c1');
    vendre(B, 'butin');
    expect(porteurDeLObjet(g(), 'butin'), 'invendue').toBe('b1');
    expect(ecart(avant, releve('b1', 'c1'))).toEqual({ b1: 0, c1: 0, or: 0 });
  });

  it('la vendeuse de la faction tenante vend à l’étal comme à un marchand de scène, même quand une autre compagnie de la faction s’y tient avant elle', () => {
    const { B, C } = ouvrir(true);
    rallier(B);
    rallier(C);
    donner('c1', objet(PRISE, 'butin-de-c'));
    const avant = releve('b1', 'c1');
    vendre(C, 'butin-de-c');
    expect(porteurDeLObjet(g(), 'butin-de-c')).toBeUndefined();
    expect(ecart(avant, releve('b1', 'c1'))).toEqual({ b1: 0, c1: 240, or: 240 });
  });

  it('le receveur : le héros tenant debout, sinon le premier membre debout ; personne debout, la vente est refusée', () => {
    let { B } = ouvrir();
    tenir({ heros: { id: 'c2' } });
    vendre(B, 'butin');
    expect(porteurDeLObjet(g(), 'butin'), 'le héros tenant').toBe('c2');
    let C;
    ({ B, C } = ouvrir());
    tenir({ compagnie: { id: C } });
    banc.setState((s) => ecrireActeur(s, 'c1', (h) => ({ ...h, dead: true })));
    vendre(B, 'butin');
    expect(porteurDeLObjet(g(), 'butin'), 'le premier membre debout').toBe('c2');
    ({ B, C } = ouvrir());
    tenir({ compagnie: { id: C } });
    banc.setState((s) => ecrireActeur(s, ['c1', 'c2'], (h) => ({ ...h, dead: true })));
    const avant = releve('b1');
    vendre(B, 'butin');
    expect(porteurDeLObjet(g(), 'butin'), 'personne debout : refus').toBe('b1');
    expect(ecart(avant, releve('b1'))).toEqual({ b1: 0, or: 0 });
  });
});

describe('l’achat, le Troc et la réparation à l’étal tenu (MyEdO/game#7016)', () => {
  it('l’achat laisse au receveur sa marge, le reste au fournisseur de l’étal : l’or de la partie en baisse d’autant (LDB 59 l.54 ; MyEdO/game#7616)', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    const avant = releve('b1', 'c1');
    jouerPourLIA(g, 'b1', (a) => {
      a.ouvrirLaBoutique(ECHOPPE, B);
      a.fenetreChoisir('marchand', 'payeur', 'b1');
      a.fenetreChoisir('marchand', 'ajouterAuPanier', ARTICLE);
      a.fenetreChoisir('marchand', 'payer', true);
      a.fenetreFermer('marchand');
    });
    const e = ecart(avant, releve('b1', 'c1'));
    expect(e, 'une pièce d’argent, à la moitié du prix chez le fournisseur').toEqual({ b1: -12, c1: 6, or: -6 });
  });

  it('le Troc fait passer le bien cédé au receveur : or de la partie inchangé', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    donner('b1', objet(ARTICLE, 'cede'));
    const avant = releve('b1', 'c1');
    jouerPourLIA(g, 'b1', (a) => {
      a.ouvrirLaBoutique(ECHOPPE, B);
      a.fenetreChoisir('marchand', 'trocCeder', 'cede');
      a.fenetreChoisir('marchand', 'trocRecevoir', ARTICLE);
      a.fenetreChoisir('marchand', 'troquer', true);
      a.fenetreFermer('marchand');
    });
    expect(porteurDeLObjet(g(), 'cede')).toBe('c1');
    expect(ecart(avant, releve('b1', 'c1'))).toEqual({ b1: 0, c1: 0, or: 0 });
  });

  it('le Troc de munitions n’emporte du paquet que les unités dues, à leur receveur (MyEdO/game#5571)', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    donner('b1', { ...objet('fleche', 'carquois'), qty: 100 });
    const fleches = (id: string) => (membreParId(g(), id)!.items ?? []).filter((i) => i.trappingId === 'fleche').reduce((n, i) => n + unitesDeLObjet(i), 0);
    const [avant, avantC] = [fleches('b1'), fleches('c1')];
    jouerPourLIA(g, 'b1', (a) => {
      a.ouvrirLaBoutique(ECHOPPE, B);
      a.fenetreChoisir('marchand', 'trocCeder', 'carquois');
      a.fenetreChoisir('marchand', 'trocRecevoir', ARTICLE);
      a.fenetreChoisir('marchand', 'troquer', true);
      a.fenetreFermer('marchand');
    });
    const cedees = avant - fleches('b1');
    expect(cedees).toBeGreaterThan(0);
    expect([cedees < 100, fleches('c1') - avantC, porteurDeLObjet(g(), 'carquois')]).toEqual([true, cedees, 'b1']);
  });

  it('la réparation crédite au receveur son coût : or de la partie inchangé', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    donner('b1', objet(ARMURE, 'abimee', { usure: { tete: 1 } } as never));
    const avant = releve('b1', 'c1');
    jouerPourLIA(g, 'b1', (a) => {
      a.ouvrirLaBoutique(ECHOPPE, B);
      a.fenetreChoisir('marchand', 'reparer', 'abimee');
      a.fenetreFermer('marchand');
    });
    const e = ecart(avant, releve('b1', 'c1'));
    expect(e.b1, 'la réparation a coûté').toBeLessThan(0);
    expect(e).toEqual({ b1: e.b1, c1: -e.b1, or: 0 });
  });
});

describe('l’or de la partie (MyEdO/game#7016)', () => {
  it('compte une Bourse rangée dans une possession, une Bourse au sol, les dépôts et ce qui est investi, la dette exclue', () => {
    ouvrir();
    const depart = or();
    banc.setState((s) => ({ possessions: [...s.possessions, { uid: 'coffre', ownerId: 'b1', nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] }] } as never));
    const bourseDeB1 = garanti(heros('b1').items!.find((i) => i.trappingId === 'bourse'), 'bourse', 'bourse de b1');
    banc.setState(patchDuTransfert(g(), [{ de: 'b1', vers: 'coffre', lot: [bourseDeB1] }], CATALOGUE, { libelle: fixtureText('essai') }).patch as never);
    expect(or(), 'une Bourse dans une possession').toBe(depart);
    const bourseDeC1 = garanti(heros('c1').items!.find((i) => i.trappingId === 'bourse'), 'bourse', 'bourse de c1');
    banc.setState((s) => ({ ...ecrireActeur(s, 'c1', (h) => ({ ...h, items: h.items!.filter((i) => i.uid !== bourseDeC1.uid) })), objetsAuSol: { sol: [bourseDeC1] } }));
    expect(or(), 'une Bourse au sol').toBe(depart);
    banc.setState({
      bank: [{ uid: 'depot', heroId: 'a1', kind: 'depot', brass: 50, rate: 1 }],
      entreprises: { echoppe: { investi: { a1: 70 }, dette: { montant: 1000 } } },
    } as never);
    expect(or(), 'le dépôt et l’investi, sans la dette').toBe(depart + 120);
  });

  it('compte la mise d’une expédition à 240 sous la couronne', () => {
    ouvrir();
    const depart = or();
    banc.setState({ pendingOrders: [{ genre: 'expedition', heroId: 'a1', table: 'table', mise: 5 }] });
    expect(or()).toBe(depart + 1200);
  });
});

describe('les préparatifs achetés à l’étal du lieu (MyEdO/game#5602)', () => {
  /** Un préparatif de `sorte` où chacun porte le sien, à qui `manques` le dit. */
  const preparatif = (sorte: SorteDePreparatif, id: string, manques: Record<string, number>): Preparatif =>
    ({ sorte, voies: [[{ id }]], requis: 4, present: 0, duGroupe: false, manques });
  const acheter = (C: IdDeCompagnie, ...liste: Preparatif[]) =>
    jouerPourLIA(g, 'c1', (actions) => faireLesEmplettes(actions, g, C, emplettesDesPreparatifs(g(), C, ['c1', 'c2'], liste).emplettes));
  const unites = (heroId: string, id: string) => (heros(heroId).items ?? []).filter((i) => i.trappingId === id).length;

  it('à chacun ce qui lui manque, payé de la cotisation de la compagnie, l’étal refermé ; rien de plus à qui est prêt', () => {
    const { C } = ouvrir();
    const avant = or();
    acheter(C, preparatif('vivres', VIVRES, { c1: 1, c2: 3 }), { ...preparatif('vetement', PELISSE, {}), present: 4 });
    expect([unites('c1', VIVRES), unites('c2', VIVRES), unites('c1', PELISSE)]).toEqual([1, 3, 0]);
    expect(avant - or(), 'quatre unités à 1 pa').toBe(48);
    expect(g().merchant).toBeNull();
  });

  it('dans l’ordre de la liste, jusqu’où va la bourse : le plus indispensable d’abord, une unité par tête à chaque ronde', () => {
    const { C } = ouvrir();
    argent('c1', 0);
    argent('c2', 0);
    donner('c1', objet(SAC, 'sac'));
    banc.setState((s) => ecrireActeur(s, 'c1', (h) => withBourseMoney(h, { gold: 0, silver: 3, brass: 0 }, idsDeTest)));
    acheter(C, preparatif('vivres', VIVRES, { c1: 4, c2: 4 }), preparatif('vetement', PELISSE, { c1: 1 }));
    expect([unites('c1', VIVRES), unites('c2', VIVRES), unites('c1', PELISSE)]).toEqual([2, 1, 0]);
  });

  it('la voie la moins chère, puis la suivante quand l’étal en est vidé', () => {
    const { C } = ouvrir();
    argent('c1', 1000);
    g().prendreLOffre(ECHOPPE, 'entrer', C);
    const reste = garanti(g().merchant, C, 'étal').stock.find((l) => l.id === ARTICLE)!.qty;
    g().fenetreFermer('marchand');
    acheter(C, { ...preparatif('vivres', ARTICLE, { c1: reste + 1 }), voies: [[{ id: PELISSE }], [{ id: ARTICLE }]] });
    expect([unites('c1', ARTICLE), unites('c1', PELISSE)]).toEqual([reste, 1]);
  });

  it('la voie la moins chère que l’étal porte en entier ; un seul porteur pour le groupe', () => {
    const { C } = ouvrir();
    acheter(C, { ...preparatif('activite', PELISSE, {}), requis: 1, duGroupe: true, voies: [[{ id: PELISSE }], [{ id: ARTICLE }, { id: 'introuvable' }], [{ id: ARTICLE }, { id: VIVRES }]] });
    expect(['c1', 'c2'].map((id) => [PELISSE, ARTICLE, VIVRES].map((o) => unites(id, o)))).toEqual([[0, 1, 1], [0, 0, 0]]);
  });
});

describe('la réparation à l’étal du lieu (MyEdO/game#5602)', () => {
  it('chaque objet abîmé que sa cotisation paie, la réserve gardée ; rien quand rien n’est abîmé, l’étal refermé', () => {
    const { C } = ouvrir();
    const reparer = (reserve: number) => jouerPourLIA(g, 'c1', (actions) => faireReparer(actions, g, C, reserve));
    const abimes = () => ['c1', 'c2'].map((id) => (heros(id).items ?? []).filter((i) => degatsSubis(i) > 0).length);
    reparer(0);
    expect(g().merchant).toBeNull();
    donner('c1', objet(ARMURE, 'abimee-1', { usure: { tete: 1 } } as never));
    donner('c2', objet(ARMURE, 'abimee-2', { usure: { tete: 1 } } as never));
    const avant = bourse('c1') + bourse('c2');
    reparer(avant);
    expect([abimes(), bourse('c1') + bourse('c2')], 'la réserve ne laisse rien').toEqual([[1, 1], avant]);
    reparer(0);
    expect(abimes()).toEqual([0, 0]);
    expect(bourse('c1') + bourse('c2')).toBeLessThan(avant);
    expect(g().merchant).toBeNull();
  });
});

describe('l’acheteuse d’un objet à un lieu (MyEdO/game#7016)', () => {
  it('l’étal du lieu qui prend toutes les prises de la compagnie, lu d’ailleurs ; aucun quand l’acheteuse ne paie pas', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    deplacer(B, Y);
    expect(acheteurDesPrises(g(), B, X)).toEqual({ etal: expect.objectContaining({ id: ECHOPPE }), aContrepartie: true, lots: [{ uid: 'butin', heroId: 'b1' }] });
    for (const id of ['c1', 'c2']) argent(id, 0);
    expect(acheteurDesPrises(g(), B, X)).toBeUndefined();
  });

  it('rentrée d’une expédition financée, elle ne la solde qu’une fois ses trouvailles vendues, ou quand personne ne les achète (MyEdO/game#7026)', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    argent('b1', 0);
    const suivi = (trouvailles: number) => ({ compagnie: { id: B, nom: 'B' }, avant: 0, trouvailles });
    expect([estASolder(g(), suivi(0)), estASolder(g(), suivi(1))]).toEqual([true, false]);
    for (const id of ['c1', 'c2']) argent(id, 0);
    expect(estASolder(g(), suivi(1))).toBe(true);
  });

  it('une contrepartie prend les prises par gain décroissant que sa cotisation paie, la trop chère sautée ; la vente les passe à un membre de l’acheteuse, or de la partie inchangé (MyEdO/game#7129)', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    donner('b1', objet(PRISE_CHERE, 'chere'), objet(PRISE, 'butin-2'));
    argent('c1', 3);
    argent('c2', 0);
    const vente = acheteurDesPrises(g(), B, X);
    expect(vente, 'la chère, en tête du devis, sautée ; les deux suivantes prises').toEqual({ etal: expect.objectContaining({ id: ECHOPPE }), aContrepartie: true, lots: [{ uid: 'butin', heroId: 'b1' }, { uid: 'butin-2', heroId: 'b1' }] });
    const avant = releve('b1', 'c1', 'c2');
    vendre(B, ...garanti(vente, 'vente', 'prises achetées').lots.map((l) => l.uid));
    expect(['chere', 'butin', 'butin-2'].map((uid) => porteurDeLObjet(g(), uid))).toEqual(['b1', 'c1', 'c1']);
    expect(ecart(avant, releve('b1', 'c1', 'c2'))).toEqual({ b1: 480, c1: -480, c2: 0, or: 0 });
  });

  it('un marchand de scène prend les prises que sa caisse paie, la trop chère sautée ; à sec, aucune (LDB 59 l.54)', () => {
    const { B } = ouvrir();
    donner('b1', objet(PRISE_CHERE, 'chere'), objet(PRISE, 'butin-2'));
    g().ouvrirLaBoutique(ECHOPPE, B);
    const cle = garanti(g().merchant, ECHOPPE, 'échoppe ouverte').entityId;
    g().fenetreFermer('marchand');
    const aLaCaisse = (sous: number) => banc.setState((s) => ({ merchantStocks: { ...s.merchantStocks, [cle]: { ...s.merchantStocks[cle], caisse: sous } } }));
    const prises = () => acheteurDesPrises(g(), B, X)?.lots.map((l) => l.uid).sort();
    aLaCaisse(1e6);
    expect(prises()).toEqual(['butin', 'butin-2', 'chere']);
    aLaCaisse(480);
    expect(prises()).toEqual(['butin', 'butin-2']);
    aLaCaisse(479);
    expect(prises()).toHaveLength(1);
    aLaCaisse(0);
    expect(prises()).toBeUndefined();
  });

  it('une acheteuse à contrepartie passe avant un marchand de scène qui la précède au lieu ; sans elle, le marchand de scène', () => {
    const { B, C } = ouvrir();
    const ETAL_DE_SCENE = etablissementDeTest('etal-de-scene');
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === X ? { ...p, services: [{ ...echoppe(false), id: ETAL_DE_SCENE }, ...(p.services ?? [])] } : p)) } }));
    tenir({ compagnie: { id: C } });
    expect(acheteurDesPrises(g(), B, X)?.etal.id).toBe(ECHOPPE);
    for (const id of ['c1', 'c2']) argent(id, 0);
    expect(acheteurDesPrises(g(), B, X)?.etal.id).toBe(ETAL_DE_SCENE);
  });
});

describe('un bien à cours : chaque exemplaire vendu dans la semaine se paie moins (MyEdO/game#5215)', () => {
  const resoudre = () => objetDuNarratif(g().campaignNarratif, CATALOGUE);
  const devis = () => devisDeVente(g().merchant!, g(), resoudre(), CATALOGUE);
  const cours = () => coursDuProchain(g(), g().merchant!, resoudre()).map(({ marche, part }) => [marche, part]);
  const auPanier = (B: IdDeCompagnie, ...uids: string[]) => {
    g().ouvrirLaBoutique(ECHOPPE, B);
    for (const uid of uids) g().fenetreChoisir('marchand', 'ajouterALaVente', uid);
  };
  const semaine = () => banc.setState((s) => ({ gameTime: s.gameTime + 10 * 1440 }));

  it('au panier, chaque exemplaire à la part de son rang, brut et raffiné comptés ensemble, un bien sans cours à sa valeur ; retiré, le reste se rechiffre ; le crédit est le total du devis', () => {
    const { B } = ouvrir();
    donner('b1', ...[ECLAT, RAFFINE, ECLAT, RAFFINE, ECLAT, ECLAT].map((id, i) => objet(id, `e${i}`)));
    auPanier(B);
    expect(cours()).toEqual([['eclats', 100]]);
    for (const uid of ['e0', 'butin', 'e1', 'e2', 'e3', 'e4']) g().fenetreChoisir('marchand', 'ajouterALaVente', uid);
    expect(devis().lignes.map((l) => toBrass(l.gain))).toEqual([720, 240, 432, 324, 288, 288]);
    expect([toBrass(devis().total), cours()]).toEqual([2292, [['eclats', 40]]]);
    g().fenetreChoisir('marchand', 'retirerDeLaVente', 'e0');
    expect(devis().lignes.map((l) => toBrass(l.gain))).toEqual([240, 720, 432, 324, 288]);
    g().fenetreFermer('marchand');
    expect(compagnieParId(g(), B)?.ventes, 'fermer sans vendre ne compte rien').toBeUndefined();
    const avant = releve('b1');
    vendre(B, 'e0', 'e1', 'e2', 'e3', 'e4');
    expect([ecart(avant, releve('b1')).b1, compagnieParId(g(), B)?.ventes?.nombres]).toEqual([720 + 432 + 324 + 288 + 288, { eclats: 5 }]);
  });

  it('une pile paie chaque unité à la part de son rang, et compte pour autant de ventes (MyEdO/game#5571)', () => {
    const { B } = ouvrir();
    donner('b1', { ...objet(ECLAT, 'pile'), qty: 3 }, objet(ECLAT, 'seul'));
    auPanier(B, 'pile', 'seul');
    expect(devis().lignes.map((l) => toBrass(l.gain))).toEqual([720 + 432 + 324, 288]);
    g().fenetreFermer('marchand');
    vendre(B, 'pile');
    expect(compagnieParId(g(), B)?.ventes?.nombres).toEqual({ eclats: 3 });
  });

  it('deux ventes de la semaine valent une seule ; la semaine suivante repart à la première part ; une autre compagnie a son compte ; la sauvegarde le garde', () => {
    const { B, C } = ouvrir();
    donner('b1', ...['e0', 'e1', 'e2'].map((uid) => objet(ECLAT, uid)));
    donner('c1', objet(ECLAT, 'c0'));
    const avant = releve('b1', 'c1');
    vendre(B, 'e0');
    vendre(B, 'e1');
    vendre(C, 'c0');
    expect(ecart(avant, releve('b1', 'c1'))).toMatchObject({ b1: 720 + 432, c1: 720 });
    const lue = JSON.parse(JSON.stringify(snapshotSave(g(), '2026-12-23T00:00:00.000Z')));
    expect(lue.data.compagnies.find((c: { id: string }) => c.id === B).ventes.nombres).toEqual({ eclats: 2 });
    semaine();
    auPanier(B);
    expect(cours()).toEqual([['eclats', 100]]);
    g().fenetreFermer('marchand');
    vendre(B, 'e2');
    expect([ecart(avant, releve('b1')).b1, compagnieParId(g(), B)?.ventes?.nombres]).toEqual([720 + 432 + 720, { eclats: 1 }]);
  });

  it('une acheteuse à contrepartie prend les exemplaires que sa bourse paie à leur rang, le reste sauté ; elle paie exactement le devis', () => {
    const { B, C } = ouvrir();
    tenir({ compagnie: { id: C } });
    donner('b1', ...['e0', 'e1', 'e2'].map((uid) => objet(ECLAT, uid)));
    argent('c1', 5);
    argent('c2', 0);
    const lots = garanti(acheteurDesPrises(g(), B, X), 'vente', 'prises achetées').lots.map((l) => l.uid);
    expect(lots, '720 + 432, puis 48 sous de reste').toEqual(['e0', 'e1']);
    const avant = releve('b1', 'c1');
    vendre(B, ...lots);
    expect(ecart(avant, releve('b1', 'c1'))).toEqual({ b1: 1152, c1: -1152, or: 0 });
  });
});

/** LE TOUR : le Bourg (échoppe tenue par la guilde, dont les marchands s'y tiennent) et le Hameau, à 4 km à pied. */
describe('le but `commercer` d’une compagnie de l’IA (MyEdO/game#7016)', () => {
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    const docs: Record<string, unknown> = { ...BIBLIOTHEQUE };
    for (const [fichier, ajout] of Object.entries(LIVRE)) docs[fichier] = fichier === 'factions.json' ? ajout : [...(BIBLIOTHEQUE[fichier] as unknown[]), ...ajout];
    remplacerLaBibliotheque(docs as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));

  const ROUTE = 'route-du-hameau';
  const carteDuTour: WorldMap = {
    ...carte(true), routes: [{ id: ROUTE, a: { id: X }, b: { id: Y }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE }],
  } as never;
  const enVille = enVilleSur(carteDuTour);
  /** `carteDuTour`, ses deux lieux dans une même ville à plan (`marcheSurLeChamp`). */
  const villeDuTour: WorldMap = { ...enVille, regions: enVille.regions!.map((r) => ({ ...r, plan: { pos: { x: 5, y: 0 } } })) };
  /** Les marchands : ils tiennent. Les vendeurs : au seul but `commercer`. Les gardiens : au seul but `defendre`. */
  const MARCHANDS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { defendre: 1 }, portee: 10 } };
  const VENDEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { commercer: 1 }, portee: 10 } };
  /** Les prévoyants : au seul but `defendre`, les vivres du chemin jugés indispensables ; les économes, comme eux, gardent toute leur bourse. */
  const PREVOYANTS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { defendre: 1 }, portee: 10, preparation: ['vivres'] } };
  const ECONOMES: ProfilDeCompagnie = { ...PREVOYANTS, ordres: { ...PREVOYANTS.ordres!, reserve: 1_000_000 } };
  const jeuDuCommerce = { ...jeu(REGLAGE), profilsDeCompagnie: { marchands: MARCHANDS, vendeurs: VENDEURS, gardiens: MARCHANDS, prevoyants: PREVOYANTS, economes: ECONOMES } } as JeuOuvert;
  /** L'Ambition de groupe dont l'étape, qui ne se solde pas, conduit à défendre le Hameau. */
  const GARDER_LE_HAMEAU: Ambition = {
    id: 'garder-le-hameau', titre: 'Garder le Hameau.', desc: 'Le récit.', sorte: { id: 'ambition-de-groupe-longue' },
    etapes: [{ id: 'hameau-garde', desc: 'Garder le Hameau.', when: { kind: 'flag', expr: 'jamais' }, conduite: { but: 'defendre', lieu: { id: Y } } }],
  };

  const GARDER_LA_RIVE: Ambition = {
    ...GARDER_LE_HAMEAU, id: 'garder-la-rive', titre: 'Garder la Rive.',
    etapes: [{ id: 'rive-gardee', desc: 'Garder la Rive.', when: { kind: 'flag', expr: 'jamais' }, conduite: { but: 'defendre', lieu: { id: Z } } }],
  };
  /** `carteDuTour`, et la Rive au bout de la route du Hameau, sans échoppe. */
  const carteDeLaRive: WorldMap = {
    ...carteDuTour,
    places: [...carteDuTour.places, { id: Z, label: 'Rive', pos: { x: 20, y: 0 }, scene: { id: 'scene-rive' }, region: { id: NORD } }],
    routes: [...carteDuTour.routes, { ...carteDuTour.routes[0], id: 'route-de-la-rive', a: { id: Y }, b: { id: Z } }],
  } as never;

  /** `carteDeLaRive`, le Bourg et le Hameau dans une même ville à plan, la Rive hors d'elle. */
  const villeDeLaRive: WorldMap = {
    ...carteDeLaRive,
    regions: [...villeDuTour.regions!, { id: regionDeTest('campagne'), label: 'Campagne' }],
    places: [...villeDuTour.places, { ...carteDeLaRive.places[2], region: { id: regionDeTest('campagne') } }],
  } as never;

  function lancer(worldMap: WorldMap = carteDuTour): PartieAuGroupe {
    const scenes = [...worldMap.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
    return ouvrirLeLancement({ ...ENTREES } as typeof ENTREES, jeuDuCommerce, () => lancementDuProjet({ scenes, worldMap, narratif: { ...emptyNarratif(), ambitions: [GARDER_LE_HAMEAU, ...(worldMap.places.some((p) => p.id === Z) ? [GARDER_LA_RIVE] : [])] } }, [], scenes[0].id, null), () => {});
  }
  /** Pose les marchands de la guilde au Bourg, à 100 CO chacun, et les vendeurs, sous le profil `profil`, à `depuis`, la
   *  prise chez leur membre. */
  function poser(o: PartieAuGroupe, depuis: string, profil = 'vendeurs'): IdDeCompagnie {
    const marchands = poserSous(o, 'Marchands', ['m1'], X, GUILDE, 'marchands');
    const vendeurs = poserSous(o, 'Vendeurs', ['v1'], depuis, null, profil);
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'm1', ops: [{ op: 'money', montant: { brass: 24_000 } } as GameOp] } } });
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'giveTrapping', objet: { id: PRISE } } as GameOp] } } });
    expect(compagnieParId(o.partie.etat(), marchands)?.position?.lieu).toBe(X);
    return vendeurs;
  }
  const prisesDe = (o: PartieAuGroupe, c: IdDeCompagnie) => effectifDeLaCompagnie(o.partie.etat(), c).flatMap((h) => (h.items ?? []).filter((i) => i.trappingId === PRISE));
  const leFait = (o: PartieAuGroupe, genre: string) => o.partie.etat().faitsDuTour.filter(({ fait }) => fait.genre === genre).map(({ fait }) => fait);

  it('déjà au lieu de l’acheteuse, elle vend au tour : la prise passe aux marchands, l’étal se ferme et le tour reprend', () => {
    const o = lancer();
    try {
      const vendeurs = poser(o, X);
      const avant = orDeLaPartie(o.partie.etat());
      resoudreLeTour(o);
      const s = o.partie.etat();
      expect(leFait(o, 'ordre')).toContainEqual(expect.objectContaining({ compagnie: expect.objectContaining({ id: vendeurs }), but: 'commercer', vers: null }));
      expect(prisesDe(o, vendeurs), 'la prise vendue').toEqual([]);
      expect(porteurDeLObjet(s, garanti(placeDuHeros(s, 'm1')?.heros.items?.find((i) => i.trappingId === PRISE), PRISE, 'prise achetée').uid)).toBe('m1');
      expect(s.merchant, 'l’étal fermé').toBeNull();
      expect(leFait(o, 'cloture'), 'le tour reprend jusqu’à sa clôture').toHaveLength(1);
      expect(orDeLaPartie(s)).toBe(avant);
    } finally { o.partie.fermer(); }
  }, 60_000);

  it('au tour, elle vend exactement les prises que la bourse des marchands paie : la trop chère reste chez elle (MyEdO/game#7129)', () => {
    const o = lancer();
    try {
      const vendeurs = poser(o, X);
      const surM1 = (brass: number) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'm1', ops: [{ op: 'money', montant: { brass } } as GameOp] } } });
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'giveTrapping', objet: { id: PRISE_CHERE } } as GameOp] } } });
      surM1(-1_000_000);
      surM1(500);
      const avant = orDeLaPartie(o.partie.etat());
      resoudreLeTour(o);
      const s = o.partie.etat();
      const chez = (c: IdDeCompagnie, id: string) => effectifDeLaCompagnie(s, c).flatMap((h) => (h.items ?? []).filter((i) => i.trappingId === id).map(() => h.id));
      expect([chez(vendeurs, PRISE), chez(vendeurs, PRISE_CHERE)], 'la prise vendue, la chère gardée').toEqual([[], ['v1']]);
      expect(garanti(placeDuHeros(s, 'm1'), 'm1', 'marchand').heros.items?.filter((i) => i.trappingId === PRISE), 'chez le marchand').toHaveLength(1);
      expect(orDeLaPartie(s)).toBe(avant);
    } finally { o.partie.fermer(); }
  }, 60_000);

  it('ailleurs, elle marche à l’acheteuse au but `commercer`, puis vend au tour où elle tient à son lieu', () => {
    const o = lancer();
    try {
      const vendeurs = poser(o, Y);
      resoudreLeTour(o);
      expect(leFait(o, 'ordre')).toContainEqual(expect.objectContaining({ compagnie: expect.objectContaining({ id: vendeurs }), but: 'commercer', cible: expect.objectContaining({ id: X }) }));
      expect(compagnieParId(o.partie.etat(), vendeurs)?.position?.lieu).toBe(X);
      expect(prisesDe(o, vendeurs), 'pas encore vendue').toHaveLength(1);
      resoudreLeTour(o);
      expect(prisesDe(o, vendeurs), 'vendue au tour suivant').toEqual([]);
    } finally { o.partie.fermer(); }
  }, 60_000);

  it('devant un marchand de scène, elle garde sa prise pour l’acheteuse et y marche ; que personne ne paie à l’étal de l’acheteuse, elle vend où elle est (MyEdO/game#8005)', () => {
    const auHameau = { ...echoppe(false), id: etablissementDeTest('etal-du-hameau') };
    const deuxEtals = { ...carteDuTour, places: carteDuTour.places.map((p) => (p.id === Y ? { ...p, taille: 3, services: [auHameau] } : p)) } as WorldMap;
    for (const [solvable, lieu, prises] of [[true, X, 1], [false, Y, 0]] as const) {
      const o = lancer(deuxEtals);
      try {
        const vendeurs = poser(o, Y);
        if (!solvable) o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'm1', ops: [{ op: 'money', montant: { brass: -1_000_000 } } as GameOp] } } });
        expect(debouchesDesPrises(o.partie.etat(), vendeurs, [X, Y])).toEqual([lieu]);
        resoudreLeTour(o);
        expect([compagnieParId(o.partie.etat(), vendeurs)?.position?.lieu, prisesDe(o, vendeurs).length], `solvable : ${solvable}`).toEqual([lieu, prises]);
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('à l’étal de son lieu, une Ambition la fait partir défendre le Hameau : elle vend avant de partir, par la route comme à travers sa ville, son motif celui de l’étape ; au profil qui ne pèse pas `commercer`, elle part sans vendre (MyEdO/game#7346, MyEdO/game#7402)', () => {
    for (const [profil, vendue, worldMap] of [['vendeurs', true, carteDuTour], ['gardiens', false, carteDuTour], ['vendeurs', true, villeDuTour], ['gardiens', false, villeDuTour]] as const) {
      const o = lancer(worldMap);
      try {
        const vendeurs = poser(o, X, profil);
        expect(o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'poserAmbition', ambitionId: GARDER_LE_HAMEAU.id, heroId: 'v1' } } }).issue).toBe('appliquee');
        resoudreLeTour(o);
        expect(leFait(o, 'ordre'), profil).toContainEqual(expect.objectContaining({ compagnie: expect.objectContaining({ id: vendeurs }), vers: expect.objectContaining({ id: Y }), but: 'defendre', cible: expect.objectContaining({ id: Y }) }));
        expect(compagnieParId(o.partie.etat(), vendeurs)?.position?.lieu, `${profil} : partie`).toBe(Y);
        expect(prisesDe(o, vendeurs), `${profil} : la prise ${vendue ? 'vendue' : 'gardée'}`).toHaveLength(vendue ? 0 : 1);
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('sur le départ d’une route sans auberge, un profil qui juge les vivres indispensables les achète à l’étal de son lieu, leur marge aux marchands ; sans ce jugement, elle part les mains vides (MyEdO/game#5602)', () => {
    for (const [profil, vendus] of [['prevoyants', 3], ['gardiens', 0]] as const) {
      const o = lancer();
      try {
        const voyageuse = poser(o, X, profil);
        o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass: 24_000 } } as GameOp] } } });
        o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'poserAmbition', ambitionId: GARDER_LE_HAMEAU.id, heroId: 'v1' } } });
        const bourseDuMarchand = () => toBrass(bourseOf(garanti(placeDuHeros(o.partie.etat(), 'm1'), 'm1', 'marchand').heros));
        const [total, chezM1] = [orDeLaPartie(o.partie.etat()), bourseDuMarchand()];
        resoudreLeTour(o);
        const s = o.partie.etat();
        expect(compagnieParId(s, voyageuse)?.position?.lieu, `${profil} : partie`).toBe(Y);
        const rations = (placeDuHeros(s, 'v1')?.heros.items ?? []).filter((i) => isRation(i)).reduce((n, i) => n + (i.qty ?? 1), 0);
        expect(rations, `${profil} : au sac, avec celle reçue en route`).toBeGreaterThanOrEqual(vendus);
        expect(bourseDuMarchand() - chezM1, `${profil} : l’aller, le tour sur place et le retour, à 1 pa le jour`).toBe(vendus * 6);
        expect(orDeLaPartie(s)).toBe(total - vendus * 6);
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('sous la réserve que son profil garde, ou sans le sou, elle travaille à son lieu pour payer ses vivres au lieu de partir, son motif gardé ; ses sacs pleins, elle part (MyEdO/game#7616)', () => {
    for (const [profil, brass, rations, verbe] of [['economes', 24_000, 0, 'travailler'], ['prevoyants', 0, 0, 'travailler'], ['prevoyants', 0, 60, 'deplacer']] as const) {
      const o = lancer();
      try {
        const voyageuse = poser(o, X, profil);
        const effet = (e: object) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: e } } as never);
        effet({ type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass: -1_000_000 } }] });
        if (brass) effet({ type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass } }] });
        if (rations) effet({ type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'giveTrapping', objet: { id: VIVRES }, count: rations }] });
        effet({ type: 'poserAmbition', ambitionId: GARDER_LE_HAMEAU.id, heroId: 'v1' });
        const { ordre, motif } = ordreDeLIA(o.partie.etat() as never, voyageuse);
        expect({ verbe: ordre.verbe, motif }, `${profil}, ${brass} sous, ${rations} rations`).toEqual({ verbe, motif: { but: 'defendre', cible: { lieu: Y } } });
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('elle garde les gages de ses gens avant d’acheter ses vivres (MyEdO/game#7026)', () => {
    const o = lancer();
    try {
      const voyageuse = poser(o, X, 'prevoyants');
      const s = o.partie.etat();
      const semaine = semainesCompletes(dayIndex(s.gameTime), s.catalogue);
      const aGages = (dus: number) => ({
        ...s, compagnies: s.compagnies.map((c) => (c.id === voyageuse ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, gages: { payeeJusqua: semaine - dus } } })) } : c)),
      });
      const but = { but: 'defendre', cible: { lieu: Y } } as never;
      const frais = (dus?: number) => previsionsDeLIA(dus === undefined ? s : aGages(dus), voyageuse, but)!.frais;
      const gens = effectifDeLaCompagnie(s, voyageuse).reduce((n, h) => n + toBrass(gagesHebdo(actorStatus(h, s.catalogue), s.catalogue)), 0);
      expect(gens, 'des gages à payer').toBeGreaterThan(0);
      expect(frais(1) - frais(0), 'une semaine de retard').toBe(gens);
      expect(frais(0) - frais()).toBe(gens * (semainesCompletes(dayIndex(s.gameTime) + joursDuTour(s), s.catalogue) - semaine));
    } finally { o.partie.fermer(); }
  });

  it('à court de vivres là où rien n’en vend, elle repasse d’abord par l’étal qui en vend, son motif gardé ; sans de quoi les payer ni travail à son lieu, elle part (MyEdO/game#7616)', () => {
    for (const [brass, vers] of [[24_000, X], [0, Z]] as const) {
      const o = lancer(carteDeLaRive);
      try {
        const voyageuse = poser(o, Y, 'prevoyants');
        const effet = (e: object) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: e } } as never);
        effet({ type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass: -1_000_000 } }] });
        if (brass) effet({ type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass } }] });
        effet({ type: 'poserAmbition', ambitionId: GARDER_LA_RIVE.id, heroId: 'v1' });
        expect(ordreDeLIA(o.partie.etat() as never, voyageuse, [X]).ordre, 'l’étal quitté ce tour-ci ne la rappelle pas').toMatchObject({ vers: { lieu: Z } });
        resoudreLeTour(o);
        expect(leFait(o, 'ordre')).toContainEqual(expect.objectContaining({ compagnie: expect.objectContaining({ id: voyageuse }), but: 'defendre', cible: expect.objectContaining({ id: Z }), vers: expect.objectContaining({ id: vers }) }));
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('tenue à un lieu qui ne la nourrit pas, elle va refaire ses vivres quand ses sacs ne couvrent plus un tour, son motif gardé ; un profil qui ne s’en procure pas tient sa place (MyEdO/game#7616)', () => {
    for (const [profil, rations, vers] of [['prevoyants', 0, X], ['prevoyants', 60, null], ['gardiens', 0, null]] as const) {
      const o = lancer();
      try {
        const tenante = poser(o, Y, profil);
        const effet = (e: object) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: e } } as never);
        effet({ type: 'poserAmbition', ambitionId: GARDER_LE_HAMEAU.id, heroId: 'v1' });
        if (rations) effet({ type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'giveTrapping', objet: { id: VIVRES }, count: rations }] });
        const { ordre, motif } = ordreDeLIA(o.partie.etat() as never, tenante);
        expect({ vers: ordre.verbe === 'deplacer' ? ordre.vers.lieu : null, motif }, `${profil}, ${rations} rations`).toEqual({ vers, motif: { but: 'defendre', cible: { lieu: Y } } });
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('dans sa ville, elle ne s’équipe pas pour la traverser ; partie par elle vers la Rive, elle achète à l’étal du Bourg avant de quitter la ville (MyEdO/game#7616)', () => {
    for (const [ambition, arrivee, equipee] of [[GARDER_LE_HAMEAU, Y, false], [GARDER_LA_RIVE, Z, true]] as const) {
      const o = lancer(villeDeLaRive);
      try {
        const voyageuse = poser(o, X, 'prevoyants');
        const effet = (e: object) => o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: e } } as never);
        effet({ type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass: 24_000 } }] });
        effet({ type: 'poserAmbition', ambitionId: ambition.id, heroId: 'v1' });
        const total = orDeLaPartie(o.partie.etat());
        resoudreLeTour(o);
        expect(compagnieParId(o.partie.etat(), voyageuse)?.position?.lieu, ambition.id).toBe(arrivee);
        expect(orDeLaPartie(o.partie.etat()) < total, `${ambition.id} : des vivres payés`).toBe(equipee);
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('un lieu dont l’acheteuse ne paie pas n’est pas candidat : elle tient sans motif', () => {
    const o = lancer();
    try {
      const vendeurs = poser(o, Y);
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'm1', ops: [{ op: 'money', montant: { brass: -1_000_000 } } as GameOp] } } });
      resoudreLeTour(o);
      expect(leFait(o, 'ordre')).toContainEqual(expect.objectContaining({ compagnie: expect.objectContaining({ id: vendeurs }), vers: null }));
      expect(leFait(o, 'ordre').find((f) => 'compagnie' in f && f.compagnie.id === vendeurs)).not.toHaveProperty('but');
    } finally { o.partie.fermer(); }
  }, 60_000);
});
