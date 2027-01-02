/**
 * #2534 — le billet de la diligence du chapitre 1, sur le paquet RÉEL committé.
 *
 * EDO 09 l.65, LDB 51 l.178, LDB 10 l.814
 * Arbitrage #2547 (2026-10-09).
 */
import { devisDeTrajet } from '../../../src/noyau/devisDeTrajet';
import {
  idsDeTest,
  prixParPassager,
  resetRule,
  setRule,
  skillBaseValue,
  transportCost,
  type BargainOutcome,
  type TarifDePassage,
} from '../../../src/noyau/moteur.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { imposerLesD100 } from '../../../src/noyau/battleRng.testkit';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { diligenceCampaign } from '../campagnes';
import { carteDuPaquet, refusDeLaPorte } from './carteDuPaquet.testkit';
import { poserLaCampagneLivree } from '../../../src/noyau/campagne.testkit';
import { paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { groupeVitrineDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
import { verserEnBourse } from '../../../src/noyau/bourse.testkit';
import { toBrass } from '../../../src/noyau/index';
import { billetApresDepart, offreDePassage } from '../../../src/noyau/billetFlow';
import { cleDeBillet } from '../../../src/noyau/worldMap';
import type { ProjectDoc } from '../../../src/noyau/documentDeProjet';
import { pnjAuPreset } from '../../../src/noyau/monde/sceneNpc';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { etapeDuGenre } from '../../../src/noyau/cargaison.testkit';
import { presetDuNarratif } from '../../../src/noyau/monde/resolveursDuNarratif';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { nomDe } from '../../../src/engine/nom';
import { membreParId, positionDuGroupe } from '../../../src/noyau/compagnies';
import { sourceSansDe } from '../../../src/noyau/rollSeam';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';

const CAT = catalogueDuProcessus();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le résolveur de preset du narratif chargé sur le banc. */
const presetPnjById = (id: string) => presetDuNarratif(banc.getState().campaignNarratif)(id);

const paquet = paquetDuJeu(diligenceCampaign);
const map = paquet.worldMap!;
const T1 = 'route-la-diligence-croisee';
const T1B = 'route-croisee-route-principale';
const T2 = 'route-route-principale-sept-rayons';
const T3 = 'route-sept-rayons-altdorf';
const get = () => banc.getState();
const bourse = () => toBrass(partyMoneyTotal(get));

const BOURSE_DE_FIXTURE = { gold: 0, silver: 3, brass: 4 };

/** Lance le chapitre 1 avec le groupe showcase et sa bourse, au moment où la voiture part (`edo-ch1-depart`, joué par `edo-ch1-soiree`). */
function aBord(): void {
  const groupe = groupeVitrineDeScenario(idsDeTest);
  banc.setState({ party: groupe });
  expect(poserLaCampagneLivree(banc.getState, diligenceCampaign, paquet.scenes[0].id)).toBeNull();
  for (const h of groupe) verserEnBourse(get, banc.setState, h.id, BOURSE_DE_FIXTURE);
  get().fenetreValider('ouverture');
  banc.setState({ flags: { ...get().flags, 'edo-ch1-depart': true } });
}

/** Laisse le trajet en cours s'achever — étapes de la journée de voyage jouées (`draineCascade`),
 *  récapitulatif acquitté —, vérifie l'arrivée à `lieu`, puis entre dans sa scène (« Explorer »). */
function arriver(lieu: string): void {
  draineCascade(get);
  if (get().travelRecap) get().fenetreFermer('recitDeVoyage');
  expect(get().travelPlan).toBeNull();
  expect(positionDuGroupe(get())?.lieu, `arrivée à ${lieu}`).toBe(lieu);
  get().fenetreFermer('ecranDuLieu');
  draineCascade(get);
}

/** La halte à la croisée jouée (`edo-ch1-reparti`, dit par `edo-ch1-soiree`), le billet mène jusqu'au virage sans rien débiter. */
function repartirDeLaCroisee(): void {
  arriver('croisee-des-chemins');
  banc.setState({ dialogue: null, flags: { ...get().flags, 'edo-ch1-reparti': true } });
  const avant = bourse();
  get().partirEnVoyage(T1B, 'diligence', { classeId: 'exterieur' });
  expect(bourse(), 'le billet couvre la route après la croisée').toBe(avant);
  arriver('route-principale');
}

/** Au virage, la route dégagée et le convoi formé (`edo-ch2-convoi`, joué par `edo-ch2-embuscade`) ouvrent le tronçon 2. */
function formerLeConvoi(): void {
  banc.setState({ dialogue: null });
  banc.setState({ flags: { ...get().flags, 'edo-ch2-convoi': true } });
}

/** La compagnie du groupe, qui tient son billet et ses Marchandages. */
const maCompagnie = () => get().compagnies.find((c) => c.id === get().compagnieDuGroupe)!;

/** Le tarif d'auteur du billet, tel que l'offre de départ le lit. */
function tarifDuBillet(): TarifDePassage {
  const offre = offreDePassage(map, map.routes.find((r) => r.id === T1)!, 'diligence', lieuDeTest('la-diligence'));
  if (!offre || offre.couvert) throw new Error('aucune offre d’achat au départ de La Diligence');
  return offre.tarif;
}

/** L'étape de Marchandage du billet que la cascade tient ouverte. */
const etapeDuMarchandage = () => etapeDuGenre(get, 'marchand-marchandage');

/** Ouvre le Marchandage du billet, Gunnar et Hultz tombant au d100 `vendeur` ; rend son étape. */
function ouvrirLeMarchandage(vendeur: number) {
  imposerLesD100(vendeur);
  get().marchanderLeBillet(T1, 'diligence');
  vi.restoreAllMocks();
  const etape = etapeDuMarchandage()!;
  expect(etape.meta).toMatchObject({ routeId: T1, vehicule: 'diligence', depuis: 'la-diligence' });
  expect(etape.vsGroups, 'face à la fiche du vendeur').toContain('humain');
  return etape;
}

/** « Marchander » le billet puis « Conclure » : le joueur jette `joueur`, Gunnar et Hultz `vendeur`. */
function marchander(joueur: (cible: number) => number, vendeur: number): BargainOutcome {
  const etape = ouvrirLeMarchandage(vendeur);
  imposerLesD100(joueur(etape.target!));
  get().jetLancer('cascade', etape.id);
  vi.restoreAllMocks();
  get().jetValider('cascade');
  return maCompagnie().marchandagesDeBillet![cleDeBillet(T1, 'diligence', 'la-diligence')];
}
/** Victoire nette de 1 à 5 DR : le joueur réussit d'un Degré (cible − 10), le vendeur fait 27 sur 27 (DR 0). */
const gagneDeUnPeu = (): BargainOutcome => marchander((cible) => cible - 10, 27);

beforeEach(() => setRule('test-bandes-auto', 'off'));
afterEach(() => { resetRule('test-bandes-auto'); vi.restoreAllMocks(); });

describe('(a) le billet La Diligence → Sept Rayons se paie UNE fois, au départ', () => {
  it('sans marchandage, 4 × 4/- au toit (192 sous) dépasse la bourse tirée du groupe showcase (160 sous) : départ refusé', () => {
    aBord();
    const avant = bourse();
    expect(avant).toBe(160); // 96 + 18 + 25 + 21 : Richesses tirées des 4 piliers
    get().partirEnVoyage(T1, 'diligence', { classeId: 'exterieur' });
    expect(bourse(), '4 × 48 = 192 sous > 160 : passage refusé, rien débité').toBe(avant);
    expect(get().travelPlan).toBeNull();
    expect(maCompagnie().billet).toBeUndefined();
  });

  it('marchandé à 3/- : 4 × 36 = 144 débités au départ, le tronçon 2 ne débite rien, le billet s’efface aux Sept Rayons', () => {
    aBord();
    const issue = gagneDeUnPeu();
    expect(issue.won && issue.drNet >= 0 && issue.drNet < 6).toBe(true);
    const avant = bourse();
    get().partirEnVoyage(T1, 'diligence', { classeId: 'exterieur' });
    expect(avant - bourse()).toBe(4 * 36);
    expect(maCompagnie().billet).toEqual({ routeId: T1, vehicule: 'diligence', classeId: 'exterieur', routesRestantes: [T1B, T2] });
    repartirDeLaCroisee();
    formerLeConvoi();
    const auVirage = bourse();
    get().partirEnVoyage(T2, 'diligence', { classeId: 'exterieur' });
    expect(bourse(), 'le billet couvre le tronçon 2 : aucun débit').toBe(auVirage);
    arriver('auberge-des-sept-rayons');
    expect(maCompagnie().billet).toBeUndefined();
  });
});

describe('(b) prix des paliers par passager (EDO 09 l.65 ; LDB 59 l.43 ; LDB 10 l.814)', () => {
  const tarif = tarifDuBillet();
  const issue = (won: boolean, drNet: number, negotiator = false): BargainOutcome => ({ won, drNet, negotiator });
  it('perdu → 4/- au toit', () => {
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(false, 3))).toBe(48);
    expect(prixParPassager(tarif, 'exterieur', CAT)).toBe(48);
  });
  it('gagné → 3/-', () => {
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(true, 0))).toBe(36);
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(true, 5))).toBe(36);
  });
  it('gagné avec au moins 6 DR net → 2/-', () => {
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(true, 6))).toBe(24);
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(true, 9))).toBe(24);
  });
  it('intérieur → le double à chaque palier', () => {
    expect(prixParPassager(tarif, 'interieur', CAT, issue(false, 0))).toBe(96);
    expect(prixParPassager(tarif, 'interieur', CAT, issue(true, 1))).toBe(72);
    expect(prixParPassager(tarif, 'interieur', CAT, issue(true, 6))).toBe(48);
  });
  it('Négociateur, gagné → −10 % sur le prix du palier atteint, au sou supérieur ; perdu → sans effet (arbitrage #2547)', () => {
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(true, 1, true)), '3/- × 0,9 = 32,4').toBe(33);
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(true, 7, true)), '2/- × 0,9 = 21,6').toBe(22);
    expect(prixParPassager(tarif, 'interieur', CAT, issue(true, 0, true)), '6/- × 0,9 = 64,8').toBe(65);
    expect(prixParPassager(tarif, 'interieur', CAT, issue(true, 6, true)), '4/- × 0,9 = 43,2').toBe(44);
    expect(prixParPassager(tarif, 'exterieur', CAT, issue(false, 1, true))).toBe(48);
  });
  it('le total = prix par passager × passagers', () => {
    expect(toBrass(transportCost(tarif, 'exterieur', [100, 100, 100, 100], CAT, issue(true, 1)))).toBe(144);
  });
});

describe('(c) un seul Test de Marchandage par billet', () => {
  it('le vendeur est Gunnar et Hultz, au Marchandage de leur fiche ; après conclusion, le billet ne se remarchande plus', () => {
    aBord();
    const gunnar = pnjAuPreset('edo-gunnar-et-hultz', 'probe', presetPnjById, sourceSansDe)!;
    const etape = ouvrirLeMarchandage(1);
    const vendeur = etape.meta?.opposed;
    expect(vendeur?.attackerName).toBe('Gunnar et Hultz');
    expect(vendeur?.aT.base).toBe(skillBaseValue(gunnar, { skill: { id: 'marchandage' } }));
    expect(vendeur?.aT.base).toBe(27); // Sociabilité 27, sans Augmentation en Marchandage
    imposerLesD100(99);
    get().jetLancer('cascade', etape.id);
    vi.restoreAllMocks();
    get().jetValider('cascade');
    expect(etapeDuMarchandage()).toBeUndefined();
    expect(maCompagnie().marchandagesDeBillet?.[cleDeBillet(T1, 'diligence', 'la-diligence')]?.won).toBe(false);
    get().marchanderLeBillet(T1, 'diligence');
    expect(etapeDuMarchandage(), 'le billet est déjà marchandé').toBeUndefined();
  });

  it('gagné d’au moins 6 DR : 4 × 2/- débités au départ', () => {
    aBord();
    const issue = marchander(() => 1, 99);
    expect(issue.won && issue.drNet >= 6).toBe(true);
    const avant = bourse();
    get().partirEnVoyage(T1, 'diligence', { classeId: 'exterieur' });
    expect(avant - bourse()).toBe(4 * 24);
  });
});

describe('le billet d’une autre compagnie (MyEdO/game#6406)', () => {
  it('elle marchande au lieu où elle se tient, par un des siens : son issue et son prix sont à elle, le groupe garde les siens', () => {
    aBord();
    const [premier, second, ...autres] = get().party;
    banc.setState((s) => ({
      party: autres,
      compagnies: [...s.compagnies, { id: 'bande', label: 'Bande', position: { lieu: lieuDeTest('la-diligence') }, reserve: [premier, second].map((heros) => ({ heros, lieu: null })) }],
    }));
    const bande = () => get().compagnies.find((c) => c.id === 'bande')!;
    const prix = (voyageurs: 'groupe' | { compagnie: string }) => toBrass(devisDeTrajet(get(), voyageurs, map.routes.find((r) => r.id === T1)!, lieuDeTest('la-diligence'), 'diligence').passage!.cost!);
    expect(prix({ compagnie: 'bande' }), 'deux places au toit').toBe(2 * 48);
    imposerLesD100(99, 1);
    get().marchanderLeBillet(T1, 'diligence', 'bande');
    vi.restoreAllMocks();
    const jet = get().journal.find((e) => e.sorte === 'opposition');
    expect([premier.id, second.id].map((id) => nomDe(membreParId(get(), id)!)), 'un des siens').toContain(jet?.sorte === 'opposition' && jet.defenseur.nom);
    const cle = cleDeBillet(T1, 'diligence', 'la-diligence');
    expect(bande().marchandagesDeBillet?.[cle]?.won).toBe(true);
    expect(maCompagnie().marchandagesDeBillet).toBeUndefined();
    expect([prix({ compagnie: 'bande' }) < 2 * 48, prix('groupe')], 'le groupe paie le plein prix').toEqual([true, autres.length * 48]);
    const { lignesAuJournal } = get();
    get().marchanderLeBillet(T1, 'diligence', 'bande');
    expect(get().lignesAuJournal, 'un Test par billet').toBe(lignesAuJournal);
  });
});

describe('(d) billet abandonné quand le groupe quitte la diligence', () => {
  it('à pied sur la route couverte : rien n’est débité et le billet en main s’efface', () => {
    aBord();
    gagneDeUnPeu();
    get().partirEnVoyage(T1, 'diligence', { classeId: 'exterieur' });
    repartirDeLaCroisee();
    formerLeConvoi();
    expect(maCompagnie().billet?.routesRestantes).toEqual([T2]);
    const avant = bourse();
    get().partirEnVoyage(T2, 'pied');
    expect(bourse()).toBe(avant);
    expect(maCompagnie().billet).toBeUndefined();
  });

  it('sur une autre route, ou la même dans un autre mode, le billet est abandonné ; sur sa route en tête, il avance', () => {
    const enMain = { routeId: T1, vehicule: 'diligence', classeId: 'exterieur', routesRestantes: [T2, T3] };
    const apres = (route: string, mode: string, depuis: string) => billetApresDepart(enMain, offreDePassage(map, map.routes.find((r) => r.id === route)!, mode, lieuDeTest(depuis), { billet: enMain }), route, mode, 'exterieur');
    expect(apres(T3, 'diligence', 'auberge-des-sept-rayons')).toBeUndefined();
    expect(apres(T2, 'pied', 'route-principale')).toBeUndefined();
    expect(apres(T2, 'diligence', 'route-principale')).toEqual({ ...enMain, routesRestantes: [T3] });
  });
});

describe('(e) tronçon sans billet d’auteur : tarif au km (LDB 51 l.178)', () => {
  it('Sept Rayons → Altdorf : 115 km × 1 sou au toit, × 2 en intérieur, par passager', () => {
    const offre = offreDePassage(map, map.routes.find((r) => r.id === T3)!, 'diligence', lieuDeTest('auberge-des-sept-rayons'));
    if (!offre || offre.couvert) throw new Error('aucune offre au départ des Sept Rayons');
    expect(offre.vendeurPresetId).toBeUndefined();
    expect(offre.suite).toEqual([]);
    expect(toBrass(transportCost(offre.tarif, 'exterieur', [100, 100, 100, 100], CAT))).toBe(4 * 115);
    expect(toBrass(transportCost(offre.tarif, 'interieur', [100, 100, 100, 100], CAT))).toBe(4 * 230);
  });
});

describe('(f) validation du billet au chargement', () => {
  const doc = () => carteDuPaquet(diligenceCampaign);
  const billet = (d: ProjectDoc) => d.worldMap!.routes.find((r) => r.id === T1)!.billets!.diligence!;

  it('la carte du paquet commité passe la porte', () => {
    expect(refusDeLaPorte(doc())).toBe('');
  });
  it('une suite NON contiguë est refusée', () => {
    const d = doc();
    billet(d).suite = [T3];
    expect(refusDeLaPorte(d)).toMatch(/pas contiguë/);
  });
  it('une route que la suite d’un billet couvre déjà, dans le même sens, ne porte pas son propre billet', () => {
    const d = doc();
    const t2 = d.worldMap!.routes.find((r) => r.id === T2)!;
    t2.billets = { diligence: { price: { exterieur: 10 }, maison: 'second billet' } };
    expect(refusDeLaPorte(d)).toMatch(/par deux billets/);
    delete t2.from;
    t2.billets.diligence!.depuis = { id: lieuDeTest('auberge-des-sept-rayons') };
    expect(refusDeLaPorte(d), 'le sens inverse est un autre tronçon').toBe('');
  });
  it('une suite vers une route inconnue est refusée', () => {
    const d = doc();
    billet(d).suite = ['route-fantome'];
    expect(refusDeLaPorte(d)).toMatch(/« route-fantome » est absent du catalogue des routes de la carte/);
  });
  it('« depuis » exigé sur une route à double sens', () => {
    const d = doc();
    delete d.worldMap!.routes.find((r) => r.id === T1)!.from;
    expect(refusDeLaPorte(d)).toMatch(/double sens/);
    billet(d).depuis = { id: lieuDeTest('la-diligence') };
    expect(refusDeLaPorte(d)).toBe('');
  });
  it('un vendeur qui n’est pas un preset du narratif est refusé', () => {
    const d = doc();
    billet(d).marchandage!.presetId = 'pnj-fantome';
    expect(refusDeLaPorte(d)).toMatch(/preset de PNJ inconnu/);
  });
  it('une classe que le véhicule n’a pas est refusée', () => {
    const d = doc();
    billet(d).price = { ...billet(d).price, cabine: 10 };
    expect(refusDeLaPorte(d)).toMatch(/classe « cabine » inconnue/);
  });
});
