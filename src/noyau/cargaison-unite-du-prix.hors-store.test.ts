/**
 * Unité du prix de base d'une cargaison, par voie (#3646) : l'offre de l'étal, générée par le geste qui ouvre la
 * halle ou le port, se devise en CO par point d'Enc. MSRC 40 l.87 ; MDG 81 l.128.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type EtatDeJeu, type Partie } from './index';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import type { CampaignVessel } from './etat';
import type { WorldMap } from './worldMap';
import { findCargoById, type CargoDef } from '../engine/cargo';
import { currentSeason } from '../engine/saisons';
import { devisDAchatDeCargaison } from './marcheTerrestre/achat';
import { devisDAchatEnPort } from './portFlow';
import { composerLeJeu } from '../hote/catalogue';
import { withBourseMoney } from '../engine/bourse';
import { PA_PER_CO, fromBrass, toBrass } from '../engine/money';
import { landDumpingPct, sellOfferPct } from '../engine/landCargo';
import { dumpingPricePct, offerPricePct } from '../engine/seaVoyage';
import { FORMULES_DES_MARCHES } from './cargaison';
import { acheterAuMarche, validerLeLotDeDes } from './cargaison.testkit';
import { draineCascade } from './cascade.testkit';
import { bulkCarriers } from './carriers';
import { partyMoneyTotal } from './bourseFlow';
import { marcheEnVue } from './marcheEnVue';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

const entrees: EntreesDeLaPartie = { graine: 3, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };

function partie(carte: WorldMap, etat: Partial<EtatDeJeu>, desFixes = false): Partie {
  return creerPartie({
    ...etatInitialDuJeu(),
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), worldMap: carte, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }), gameTime: 8 * 60,
    scene: { ...emptyScene('lieu-a', 2, 2), label: 'Lieu', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    ...etat,
  }, { ...entrees, desFixes });
}

/** Le prix du LIVRE de la cargaison à la saison de la partie (colonne saisonnière, hors prix à dés). */
function prixDuLivre(p: Partie, cargoId: string): number {
  const prix = (findCargoById(cargoId) as CargoDef).price;
  if ('dice' in prix) throw new Error(`${cargoId} : prix à dés`);
  return prix[currentSeason(p.etat().gameTime)];
}

function marcheDeRecolte(voie: 'terre' | 'mer', regionConnue: boolean, taxeDesVentesPct?: number) {
  const mer = voie === 'mer';
  const fenetre = mer ? 'port' : 'marcheDeTerre';
  const porteur = mer ? 'navire' : 'convoi';
  const aliment = mer ? 'cereales' : 'vivres';
  const nonAliment = mer ? 'sel' : 'metal';
  const offreDe = (cargoId: string) => {
    const cargo = findCargoById(cargoId)!;
    if ('dice' in cargo.price) throw new Error(cargoId);
    return { cargoId, label: cargo.label, enc: 10, basePrice: cargo.price[currentSeason(8 * 60)] / (mer ? 1 : 10) };
  };
  const offre = offreDe(aliment);
  const autreOffre = offreDe(nonAliment);
  const land = { taille: 4, richesse: 3, produits: ['commerce-terre', 'vivres', 'metal'] };
  const maritime = { taille: 4, richesse: 4, production: ['commerce-mer', 'cereales', 'sel'] };
  const reikland = regionDeTest('reikland');
  const carte: WorldMap = {
    id: 'm', label: 'Carte', routes: [], regions: [{ id: reikland, label: 'Reikland' }],
    places: [{ id: lieuDeTest('A'), label: 'Marché', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a' }, taille: 4, ...(regionConnue ? { region: { id: reikland } } : {}), ...(taxeDesVentesPct ? { port: { ...maritime, taxeDesVentesPct } } : {}) }],
  };
  const pnj = tousLesHerosDeScenario(idsDeTest)[0];
  const h = withBourseMoney(pnj, fromBrass(1_000 * PA_PER_CO), idsDeTest);
  const reserve = { uid: 'reserve', cargoId: aliment, enc: 10, basePriceGold: offre.basePrice };
  const p = partie(carte, {
    party: [h],
    modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: reikland, prixDesAlimentsPct: 100 }],
    ...(mer ? {
      vessel: { uid: porteur, vehicleId: 'cogue', jauges: moralDeTest(), escale: lieuDeTest('A'), cargo: [reserve] },
      port: { placeId: lieuDeTest('A'), label: 'Marché', port: maritime, offers: [offre, autreOffre].map((o) => ({ ...o, surplus: false })) },
    } : {
      possessions: [{ uid: porteur, ownerId: h.id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [reserve] }],
      landMarket: { placeId: lieuDeTest('A'), label: 'Marché', market: land, offers: [offre, autreOffre].map((o) => ({ ...o, id: o.cargoId, wine: false })) },
    }),
  }, true);
  return { p, fenetre, porteur, offre, autreOffre, reserve, land, maritime } as const;
}

describe('#3646 — unité du prix de base d’une cargaison, par voie', () => {
  it('terre : un lot complet de 10 Enc d’un bien à P CO au livre coûte P CO avant Marchandage (MSRC 40 l.87)', () => {
    const p = partie({
      id: 'm', label: 'Reikland', routes: [],
      places: [{ id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a' }, taille: 4, richesse: 4, market: { produits: ['metal', 'vivres', 'laine-terre'] } }],
    }, { possessions: [{ uid: 'convoi', ownerId: tousLesHerosDeScenario(idsDeTest)[0].id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }] });
    try {
      p.envoyer({ type: 'ouvrirLeMarche', args: [] });
      validerLeLotDeDes(p.etat);
      const offres = p.etat().landMarket?.offers.filter((o) => !o.wine) ?? [];
      expect(offres.length, 'halle sans offre de bien à prix saisonnier').toBeGreaterThan(0);
      for (const o of offres) {
        const P = prixDuLivre(p, o.cargoId);
        const devis = devisDAchatDeCargaison(p.etat(), 'convoi', o.cargoId, o.enc);
        expect(devis.partiel, o.cargoId).toBe(false);
        expect(devis.estimationGold, `${o.cargoId} : ${o.enc} Enc à ${P} CO les 10 Enc`).toBe((o.enc / 10) * P);
      }
    } finally {
      p.fermer();
    }
  });

  it('mer : un lot de 10 Enc d’un bien à P CO au livre coûte 10·P CO avant Marchandage (MDG 81 l.128)', () => {
    const vessel = { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), escale: 'A' } as unknown as CampaignVessel;
    const p = partie({
      id: 'm', label: 'Mer', routes: [],
      places: [{ id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a' }, port: { taille: 4, richesse: 4, production: ['sel', 'metaux', 'bois-mer'] } as never }],
    }, { vessel });
    try {
      p.envoyer({ type: 'ouvrirLePort', args: [] });
      validerLeLotDeDes(p.etat);
      const offres = p.etat().port?.offers.filter((o) => !o.remisePct && !('dice' in (findCargoById(o.cargoId) as CargoDef).price)) ?? [];
      expect(offres.length, 'port sans offre de bien à prix saisonnier').toBeGreaterThan(0);
      for (const o of offres) {
        const P = prixDuLivre(p, o.cargoId);
        expect(devisDAchatEnPort(p.etat(), 'navire-1', o.cargoId, 10).estimationGold, `${o.cargoId} à ${P} CO l’Enc`).toBeCloseTo(10 * P, 2);
      }
    } finally {
      p.fermer();
    }
  });

  it.each(['terre', 'mer'] as const)('%s : la récolte tarife localement achat, vente et bradage sans changer la base du lot', (voie) => {
    const { p, fenetre, porteur, offre, reserve, land, maritime } = marcheDeRecolte(voie, true);
    try {
      const formule = FORMULES_DES_MARCHES[fenetre];
      const bourse = () => toBrass(partyMoneyTotal(p.etat));
      const lots = () => bulkCarriers(p.etat()).find((c) => c.id === porteur)!.cargo;
      const base = (voie === 'mer' ? 10 : 1) * prixDuLivre(p, offre.cargoId);
      const etat = p.etat();
      const devis = formule.devis(etat, porteur, offre.cargoId, 10, etat.catalogue);
      expect(devis.refus).toBeNull();
      expect(devis.estimationGold).toBe(2 * base);
      const avant = bourse();
      const reprendre = () => { for (const e of p.relever().evenements) if (e.type === 'programme') p.reprendre(e.jeton); };
      const valider = () => { p.etat().jetValider('cascade'); reprendre(); };
      expect(acheterAuMarche(p.etat, fenetre, porteur, offre.cargoId, 10, undefined, valider)).toBeNull();
      draineCascade(p.etat, 30, undefined, () => 'acheter');
      expect(bourse()).toBe(avant - 2 * base * PA_PER_CO);
      const lot = lots().find((l) => l.uid !== reserve.uid)!;
      expect(lot.basePriceGold).toBe(offre.basePrice);
      const vueDuLot = (uid: string) => marcheEnVue(p.etat())!.cargaison.find((c) => c.id === porteur)!.lots.find((l) => l.uid === uid)!;
      expect(toBrass(vueDuLot(lot.uid).prixParEnc)).toBe(toBrass(fromBrass(offre.basePrice * PA_PER_CO)));

      const pctVente = voie === 'mer' ? offerPricePct(maritime, offre.cargoId) : sellOfferPct(land);
      const coVente = 2 * base * pctVente / 100;
      const produit = Math.round(coVente * PA_PER_CO);
      expect(vueDuLot(reserve.uid).devis?.estimation).toEqual(fromBrass(produit));
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'vendre', reserve.uid] });
      draineCascade(p.etat, 30, (e) => ['acheteurAuPort', 'acheteurATerre'].includes(e.kind) ? 1 : undefined, () => 'conclure');
      reprendre();
      validerLeLotDeDes(p.etat, valider);
      draineCascade(p.etat, 30, undefined, () => 'conclure');
      expect(bourse()).toBe(avant - 2 * base * PA_PER_CO + produit);
      expect(lots()).toEqual([lot]);

      const pctBradage = voie === 'mer' ? dumpingPricePct(maritime, offre.cargoId)! : landDumpingPct(land)!;
      const coBradage = 2 * base * pctBradage / 100;
      const bradage = Math.round(coBradage * PA_PER_CO);
      expect(vueDuLot(lot.uid).devis?.braderie).toEqual(fromBrass(bradage));
      const avantBradage = bourse();
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'jeter', lot.uid] });
      expect(bourse()).toBe(avantBradage + bradage);
      expect(lots()).toEqual([]);
    } finally {
      p.fermer();
    }
  });

  it.each(['terre', 'mer'] as const)('%s : 1 Enc à 0,3 CO s’achète, se vend et se brade au sou près (LDB 57 l.11)', (voie) => {
    const { p, fenetre, porteur, autreOffre, reserve, land, maritime } = marcheDeRecolte(voie, true);
    try {
      const etat = p.etat();
      const { cargoId } = autreOffre;
      const petits = (offers: readonly object[]) => offers.map((o) => ({ ...o, enc: 1, basePrice: 0.3 }));
      const cargo = [{ ...reserve, cargoId, enc: 1, basePriceGold: 0.3 }];
      const petit = {
        ...etat,
        ...(etat.port ? { port: { ...etat.port, offers: petits(etat.port.offers) } } : {}),
        ...(etat.landMarket ? { landMarket: { ...etat.landMarket, offers: petits(etat.landMarket.offers) } } : {}),
        ...(etat.vessel ? { vessel: { ...etat.vessel, cargo } } : {}),
        possessions: etat.possessions.map((x) => (x.uid === porteur ? { ...x, cargo } : x)),
      } as typeof etat;
      const auSou = (pct: number) => fromBrass(Math.round(0.3 * PA_PER_CO * pct / 100));
      expect(FORMULES_DES_MARCHES[fenetre].devis(petit, porteur, cargoId, 1, petit.catalogue).estimationGold * PA_PER_CO).toBeCloseTo(72, 6);
      const { devis } = marcheEnVue(petit)!.cargaison.find((c) => c.id === porteur)!.lots[0];
      const [vente, bradage] = voie === 'mer' ? [offerPricePct(maritime, cargoId), dumpingPricePct(maritime, cargoId)!] : [sellOfferPct(land), landDumpingPct(land)!];
      expect([devis?.estimation, devis?.braderie]).toEqual([auSou(vente), auSou(bradage)]);
    } finally {
      p.fermer();
    }
  });

  it.each(['terre', 'mer'] as const)('%s : la taxe de la ville se prend sur la vente et le bradage, jamais sur l’achat (MDG 10 l.21)', (voie) => {
    const cent = marcheDeRecolte(voie, true);
    const taxee = marcheDeRecolte(voie, true, 10);
    try {
      const devisDe = ({ p, fenetre, porteur, offre }: typeof cent) => {
        const etat = p.etat();
        const lot = marcheEnVue(etat)!.cargaison.find((c) => c.id === porteur)!.lots[0].devis!;
        return { achat: FORMULES_DES_MARCHES[fenetre].devis(etat, porteur, offre.cargoId, 10, etat.catalogue).estimationGold, vente: toBrass(lot.estimation), braderie: toBrass(lot.braderie!), taxe: lot.taxePct };
      };
      const sans = devisDe(cent);
      const avec = devisDe(taxee);
      expect([sans.taxe, avec.taxe]).toEqual([0, 10]);
      expect(avec).toEqual({ achat: sans.achat, vente: Math.round(sans.vente * 0.9), braderie: Math.round(sans.braderie * 0.9), taxe: 10 });

      const { p, fenetre, reserve } = taxee;
      const libelles = () => JSON.stringify(p.etat().journal);
      const bourse = () => toBrass(partyMoneyTotal(p.etat));
      const avant = bourse();
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'jeter', reserve.uid] });
      expect(bourse() - avant).toBe(avec.braderie);
      expect(libelles()).toContain('taxe de 10 % déduite');
    } finally {
      cent.p.fermer();
      taxee.p.fermer();
    }
  });

  it.each(['terre', 'mer'] as const)('%s : la vente conclue dans une ville qui taxe rend le prix du devis (MDG 10 l.21)', (voie) => {
    const { p, fenetre, porteur, reserve } = marcheDeRecolte(voie, true, 10);
    try {
      const bourse = () => toBrass(partyMoneyTotal(p.etat));
      const reprendre = () => { for (const e of p.relever().evenements) if (e.type === 'programme') p.reprendre(e.jeton); };
      const net = toBrass(marcheEnVue(p.etat())!.cargaison.find((c) => c.id === porteur)!.lots[0].devis!.estimation);
      const avant = bourse();
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'vendre', reserve.uid] });
      draineCascade(p.etat, 30, (e) => ['acheteurAuPort', 'acheteurATerre'].includes(e.kind) ? 1 : undefined, () => 'conclure');
      reprendre();
      validerLeLotDeDes(p.etat, () => { p.etat().jetValider('cascade'); reprendre(); });
      draineCascade(p.etat, 30, undefined, () => 'conclure');
      expect(bourse() - avant).toBe(net);
    } finally {
      p.fermer();
    }
  });

  it.each(['terre', 'mer'] as const)('%s : la région inconnue bloque seulement les cargaisons alimentaires', (voie) => {
    const { p, fenetre, porteur, offre, autreOffre, reserve } = marcheDeRecolte(voie, false);
    try {
      const raison = { motif: 'prixDesAlimentsRegionInconnue' };
      const formule = FORMULES_DES_MARCHES[fenetre];
      const avant = toBrass(partyMoneyTotal(p.etat));
      const lot = marcheEnVue(p.etat())!.cargaison.find((c) => c.id === porteur)!.lots[0];
      expect(lot.vendre.refus).toEqual(raison);
      expect(lot.brader.refus).toEqual(raison);
      expect(acheterAuMarche(p.etat, fenetre, porteur, offre.cargoId, 10)).toEqual(raison);
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'vendre', reserve.uid] });
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'jeter', reserve.uid] });
      expect(p.etat().pendingCascade).toBeNull();
      expect(bulkCarriers(p.etat()).find((c) => c.id === porteur)!.cargo).toEqual([reserve]);
      expect(toBrass(partyMoneyTotal(p.etat))).toBe(avant);
      const etat = p.etat();
      const devis = formule.devis(etat, porteur, autreOffre.cargoId, 10, etat.catalogue);
      expect(devis.refus).toBeNull();
      expect(devis.estimationGold).toBe(autreOffre.basePrice * 10);
    } finally {
      p.fermer();
    }
  });
});
