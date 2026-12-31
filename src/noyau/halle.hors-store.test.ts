/**
 * Achat de cargaison terrestre jugé par le NOYAU (#3059, lot marchand) : `devisDAchatDeCargaison` rend le
 * refus que le choix `acheter` applique à la halle et que l'écran du marché affiche — lot sous le minimum, sans porteur,
 * contenance dépassée. MSRC 40 l.126-128.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { partyCarriers } from './carriers';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type Intention, type Partie } from './index';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { minCargoEnc } from '../engine/landCargo';
import type { Possession } from '../engine/possession';
import { marcheDuLieu, type WorldMap } from './worldMap';
import { conditionCtx } from '../engine/flowCore';
import { devisDAchatDeCargaison } from './marcheTerrestre/achat';
import { ditParLAppel, refusAuSiegeDuMonde } from './banc.testkit';
import { boutonsDuVerbe, choixOuFormulaire } from '../hote/ecran.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { hasBargainBonus } from '../engine/combatFeatures/dispatch';
import type { CargoLot } from '../engine/cargo';
import { acheterAuMarche } from './cargaison.testkit';
import { draineCascade } from './cascade.testkit';
import { composerLeJeu } from '../hote/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { emptyScene } from './monde/sceneNeuve';

/** Achète par les choix de la halle, chacun envoyé comme un hôte l'envoie. */
const acheter = (partie: Partie, porteur: string, cargoId: string, enc: number) =>
  acheterAuMarche(partie.etat, 'marcheDeTerre', porteur, cargoId, enc, (args) => partie.envoyer({ type: 'fenetreChoisir', args }));

const carte: WorldMap = {
  id: 'm', label: 'Reikland',
  places: [{ id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'ville-a' }, taille: 4, richesse: 4, market: { produits: ['vivres', 'vin-eau-de-vie', 'metal', 'commerce-terre'] } }],
  routes: [],
};

/** Ouvre la halle par le geste du noyau, le groupe menant une diligence (Chargement 80) si `avecPorteur`. */
function ouvrir(avecPorteur: boolean, bourseDuMeneur = 0): Partie {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, 3).map((h, i) => (i === 0 ? withBourseMoney(h, { gold: bourseDuMeneur, silver: 0, brass: 0 }, idsDeTest) : h));
  const possessions: Possession[] = avecPorteur
    ? [{ uid: 'convoi', ownerId: party[0].id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }]
    : [];
  const entrees: EntreesDeLaPartie = { graine: 3, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
  const partie = creerPartie({
    ...etatInitialDuJeu(),
    party, possessions, worldMap: carte, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }), gameTime: 8 * 60,
    scene: { ...emptyScene('ville-a', 2, 2), label: 'Ville', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
  }, entrees);
  partie.envoyer({ type: 'ouvrirLeMarche', args: [] });
  draineCascade(partie.etat);
  return partie;
}

/** Offre d'au moins `enc` Enc à la halle ouverte. */
function offre(partie: Partie, enc: number): string {
  const o = partie.etat().landMarket?.offers.find((x) => x.enc >= enc);
  expect(o, 'halle sans offre assez grande').toBeTruthy();
  return o!.cargoId;
}

/** Le refus du dernier geste de `partie`, dit à l’écran (`refuserGeste`). */
const refusPose = (partie: Partie) => partie.etat().refus?.raison;

describe('#3059 — achat de cargaison : un seul refus pour l’écran et le geste', () => {
  it('lot sous le minimum : refusé par le devis, et le geste ne charge rien en le disant', () => {
    const partie = ouvrir(true);
    try {
      const cargoId = offre(partie, minCargoEnc());
      const devis = devisDAchatDeCargaison(partie.etat(), 'convoi', cargoId, minCargoEnc() - 1);
      expect(devis.refus).toEqual({ motif: 'lotMinimal', min: minCargoEnc() });
      acheter(partie, 'convoi', cargoId, minCargoEnc() - 1);
      expect(partyCarriers(partie.etat(), catalogueDuProcessus()).find((c) => c.id === 'convoi')!.cargo).toEqual([]);
      expect(refusPose(partie)).toEqual({ motif: 'lotMinimal', min: minCargoEnc() });
    } finally {
      partie.fermer();
    }
  });

  it('lot au minimum, porteur libre, bourse pleine : aucun refus avant Marchandage, estimation au lot partiel', () => {
    const partie = ouvrir(true, 5000);
    try {
      const cargoId = offre(partie, minCargoEnc() + 1);
      const devis = devisDAchatDeCargaison(partie.etat(), 'convoi', cargoId, minCargoEnc());
      expect(devis.refus).toBeNull();
      expect(devis.plancherGold).toBeLessThanOrEqual(devis.estimationGold);
      expect(devis.partiel).toBe(true);
    } finally {
      partie.fermer();
    }
  });

  it('sans porteur : refus nommé, quel que soit le lot', () => {
    const partie = ouvrir(false);
    try {
      const cargoId = offre(partie, minCargoEnc());
      expect(devisDAchatDeCargaison(partie.etat(), 'convoi', cargoId, minCargoEnc()).refus).toEqual({ motif: 'sansPorteur' });
    } finally {
      partie.fermer();
    }
  });
});

/** Halle FIXÉE : une offre de 20 Enc de métal à 10 CO, une diligence vide, un seul héros sans Négociateur,
 *  qui mène donc le Marchandage du groupe (`testeurPrevu`). `mode` : siège local ou invité. */
function halleFixee(mode: 'local' | 'invite', cargo: CargoLot[] = [], produits = carte.places[0].market!.produits): Partie {
  const heros = { ...tousLesHerosDeScenario(idsDeTest)[0], talents: [] };
  const entrees: EntreesDeLaPartie = { graine: 3, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
  return creerPartie({
    ...etatInitialDuJeu(),
    party: [heros], worldMap: carte, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }), gameTime: 8 * 60,
    possessions: [{ uid: 'convoi', ownerId: heros.id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [], cargo }],
    scene: { ...emptyScene('ville-a', 2, 2), label: 'Ville', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    landMarket: { placeId: lieuDeTest('A'), label: 'Grünburg', market: { ...marcheDuLieu(carte.places[0], conditionCtx({ flags: {}, gameTime: 8 * 60 }))!, produits: [...produits] }, offers: [{ id: 'metal', cargoId: 'metal', label: 'Métal', enc: 20, basePrice: 10, wine: false }] },
    net: { ...etatInitialDuJeu().net, mode, mySeat: mode === 'invite' ? 1 : 0 },
  }, entrees);
}

describe('#3059 — achat de cargaison : bourse sous le prix plancher au meilleur Marchandage (MSRC 40 l.124 ; LDB 59 l.43)', () => {
  it('bourse vide, lot partiel de 10 Enc : plancher 88 CO (110 CO × 0,8 : la base majorée, puis la remise ; MSRC 40 l.128, l.124), refus avant le jet, rien de chargé', () => {
    const partie = halleFixee('local');
    try {
      expect(hasBargainBonus(partie.etat().party[0]), 'fixture : le meneur n’est pas Négociateur').toBe(false);
      const fenetres = () => Object.entries(partie.etat()).filter(([k, v]) => k.startsWith('pending') && v).map(([k]) => k);
      const avant = fenetres();
      acheter(partie, 'convoi', 'metal', 10);
      expect(fenetres()).toEqual(avant);
      expect(partyCarriers(partie.etat(), catalogueDuProcessus()).find((c) => c.id === 'convoi')!.cargo).toEqual([]);
      const refus = { motif: 'bourseSousPlancher', plancher: { gold: 88, silver: 0, brass: 0 } };
      expect(refusPose(partie)).toEqual(refus);
      expect(devisDAchatDeCargaison(partie.etat(), 'convoi', 'metal', 10)).toMatchObject({ estimationGold: 110, plancherGold: 88, refus });
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — siège invité : les gestes de la halle sur la bourse et la cale sont au siège du monde', () => {
  it('vente, bradage, évaluation du vin et transfert refusés au siège qui ne tient pas le monde, cargaison intacte ; l’écran dit le même refus', () => {
    const lot: CargoLot = { uid: 'lot-1', cargoId: 'metal', enc: 12, basePriceGold: 10 };
    const partie = halleFixee('invite', [lot]);
    try {
      const dits = ([
        { type: 'fenetreChoisir', args: ['marcheDeTerre', 'vendre', 'lot-1'] },
        { type: 'fenetreChoisir', args: ['marcheDeTerre', 'jeter', 'lot-1'] },
        { type: 'evaluerLeVin', args: ['metal'] },
        { type: 'deplacerLaCargaison', args: ['lot-1', 'convoi', 5] },
      ] satisfies Intention[]).map((intention) => ditParLAppel(partie, partie.envoyer(intention)));
      expect(partyCarriers(partie.etat(), catalogueDuProcessus()).find((c) => c.id === 'convoi')!.cargo).toEqual([lot]);
      const refus = refusAuSiegeDuMonde(partie.etat());
      expect(dits, 'vente, bradage, évaluation et transfert').toEqual(Array(4).fill({ journal: [], refus }));
      const s = partie.etat();
      const choixDuLot = boutonsDuVerbe(s, 'fenetreChoisir').filter((b) => 'args' in b.jeu && b.jeu.args[2] === 'lot-1');
      expect([...choixDuLot.map((b) => b.refus), choixOuFormulaire(s, 'deplacer')?.refus], 'le refus que lit l’écran : vente, bradage, transfert').toEqual(Array(3).fill('Hôte décide pour le groupe.'));
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — bradage à la halle : refusé hors d’un Lieu ayant le Commerce en Produits (MSRC 40 l.156)', () => {
  it('siège local, Produits sans « commerce » : le geste dit le refus, la cargaison reste, la bourse aussi', () => {
    const lot: CargoLot = { uid: 'lot-2', cargoId: 'metal', enc: 12, basePriceGold: 10 };
    const partie = halleFixee('local', [lot], ['vivres', 'vin-eau-de-vie', 'metal']);
    try {
      const bourse = bourseOf(partie.etat().party[0]);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marcheDeTerre', 'jeter', 'lot-2'] });
      expect(partyCarriers(partie.etat(), catalogueDuProcessus()).find((c) => c.id === 'convoi')!.cargo).toEqual([lot]);
      expect(bourseOf(partie.etat().party[0])).toEqual(bourse);
      expect(refusPose(partie)).toEqual({ motif: 'bradageRefuse', cargaison: { id: 'metal' } });
    } finally {
      partie.fermer();
    }
  });
});
