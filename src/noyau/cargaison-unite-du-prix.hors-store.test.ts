/**
 * Unité du prix de base d'une cargaison, par voie (#3646) : l'offre de l'étal, générée par le geste qui ouvre la
 * halle ou le port, se devise en CO par point d'Enc. MSRC 13 l.91 ; MDG 15 l.436.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type EtatDeJeu, type Partie } from './index';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { emptyScene } from './monde/scene';
import type { CampaignVessel } from './etat';
import type { WorldMap } from './worldMap';
import { findCargoById, type CargoDef } from '../engine/cargo';
import { currentSeason } from '../engine/travelStages';
import { devisDAchatDeCargaison } from './landMarketFlow';
import { devisDAchatEnPort } from './portFlow';
import { CAMPAIGN_VESSEL_CARRIER_ID } from './carriers';
import { composerLeJeu } from '../hote/catalogue';
import { withBourseMoney } from '../engine/bourse';
import { PA_PER_CO, fromBrass, toBrass } from '../engine/money';
import { landDumpingPct, sellOfferPct } from '../engine/landCargo';
import { dumpingPricePct, offerPricePct } from '../engine/seaVoyage';
import { t } from '../i18n';
import { FORMULES_DES_MARCHES } from './cargaison';
import { acheterAuMarche } from './cargaison.testkit';
import { draineCascade } from './cascade.testkit';
import { bulkCarriers } from './carriers';
import { partyMoneyTotal } from './bourseFlow';
import { emptyNarratif } from './monde/campaignNarratif';
import { marcheEnVue } from './marcheEnVue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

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

function marcheDeRecolte(voie: 'terre' | 'mer', regionConnue: boolean) {
  const mer = voie === 'mer';
  const fenetre = mer ? 'port' : 'marcheDeTerre';
  const porteur = mer ? CAMPAIGN_VESSEL_CARRIER_ID : 'convoi';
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
  const ancre = emptyScene('lieu-a', 2, 2);
  const tactique = emptyScene('ancienne-scene', 2, 2);
  const carte: WorldMap = {
    id: 'm', label: 'Carte', routes: [],
    places: [{ id: lieuDeTest('A'), label: 'Marché', pos: { x: 0, y: 0 }, scene: { id: ancre.id }, taille: 4 }],
  };
  const pnj = tousLesHerosDeScenario(idsDeTest)[0];
  const h = withBourseMoney(pnj, fromBrass(1_000 * PA_PER_CO), idsDeTest);
  const reserve = { uid: 'reserve', cargoId: aliment, enc: 10, basePriceGold: offre.basePrice };
  const p = partie(carte, {
    party: [h], scene: tactique,
    campaignDoc: {
      scenes: [ancre, tactique], startSceneId: tactique.id, narratif: emptyNarratif(), projet: null, worldMap: carte,
      regions: { reikland: ['Reikland', [regionConnue ? ancre.id : tactique.id]], ...(regionConnue ? { autre: ['Autre', [tactique.id]] } : {}) },
    },
    modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: 'reikland', prixDesAlimentsPct: 100 }],
    ...(mer ? {
      vessel: { uid: 'navire', vehicleId: 'cogue', morale: { score: 75, lastMoraleWeek: 0, factors: [] }, escale: lieuDeTest('A'), cargo: [reserve] },
      port: { placeId: lieuDeTest('A'), label: 'Marché', port: maritime, offers: [offre, autreOffre].map((o) => ({ ...o, surplus: false })) },
    } : {
      possessions: [{ uid: porteur, ownerId: h.id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [reserve] }],
      landMarket: { placeId: lieuDeTest('A'), label: 'Marché', market: land, offers: [offre, autreOffre].map((o) => ({ ...o, wine: false })) },
    }),
  }, true);
  return { p, fenetre, porteur, offre, autreOffre, reserve, land, maritime } as const;
}

describe('#3646 — unité du prix de base d’une cargaison, par voie', () => {
  it('terre : un lot complet de 10 Enc d’un bien à P CO au livre coûte P CO avant Marchandage (MSRC 13 l.91)', () => {
    const p = partie({
      id: 'm', label: 'Reikland', routes: [],
      places: [{ id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a' }, taille: 4, richesse: 4, market: { produits: ['metal', 'vivres', 'laine-terre'] } }],
    }, { possessions: [{ uid: 'convoi', ownerId: tousLesHerosDeScenario(idsDeTest)[0].id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }] });
    try {
      p.envoyer({ type: 'ouvrirLeMarche', args: [] });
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

  it('mer : un lot de 10 Enc d’un bien à P CO au livre coûte 10·P CO avant Marchandage (MDG 15 l.436)', () => {
    const vessel = { vehicleId: 'cogue', morale: { score: 75, lastMoraleWeek: 0, factors: [] }, escale: 'A' } as unknown as CampaignVessel;
    const p = partie({
      id: 'm', label: 'Mer', routes: [],
      places: [{ id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a' }, port: { taille: 4, richesse: 4, production: ['sel', 'metaux', 'bois-mer'] } as never }],
    }, { vessel });
    try {
      p.envoyer({ type: 'ouvrirLePort', args: [] });
      const offres = p.etat().port?.offers.filter((o) => !o.remisePct && !('dice' in (findCargoById(o.cargoId) as CargoDef).price)) ?? [];
      expect(offres.length, 'port sans offre de bien à prix saisonnier').toBeGreaterThan(0);
      for (const o of offres) {
        const P = prixDuLivre(p, o.cargoId);
        expect(devisDAchatEnPort(p.etat(), CAMPAIGN_VESSEL_CARRIER_ID, o.cargoId, 10).estimationGold, `${o.cargoId} à ${P} CO l’Enc`).toBe(Math.round(10 * P));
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
      expect(acheterAuMarche(p.etat, fenetre, porteur, offre.cargoId, 10)).toBeNull();
      draineCascade(p.etat, 30, undefined, () => 'acheter');
      expect(bourse()).toBe(avant - 2 * base * PA_PER_CO);
      const lot = lots().find((l) => l.uid !== reserve.uid)!;
      expect(lot.basePriceGold).toBe(offre.basePrice);
      expect(toBrass(marcheEnVue(p.etat())!.cargaison.find((c) => c.id === porteur)!.lots.find((l) => l.uid === lot.uid)!.prixParEnc))
        .toBe(toBrass(fromBrass(offre.basePrice * PA_PER_CO)));

      const pctVente = voie === 'mer' ? offerPricePct(maritime, offre.cargoId) : sellOfferPct(land);
      const coVente = 2 * base * pctVente / 100;
      const produit = voie === 'mer' ? Math.round(coVente) * PA_PER_CO : Math.round(coVente * PA_PER_CO);
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'vendre', lot.uid] });
      draineCascade(p.etat, 30, (e) => ['acheteurAuPort', 'acheteurATerre'].includes(e.kind) ? 1 : undefined, () => 'conclure');
      for (const e of p.relever().evenements) if (e.type === 'programme') p.reprendre(e.jeton);
      draineCascade(p.etat, 30, undefined, () => 'conclure');
      expect(bourse()).toBe(avant - 2 * base * PA_PER_CO + produit);
      expect(lots()).toEqual([reserve]);

      const pctBradage = voie === 'mer' ? dumpingPricePct(maritime, offre.cargoId)! : landDumpingPct(land)!;
      const coBradage = 2 * base * pctBradage / 100;
      const bradage = voie === 'mer' ? Math.round(coBradage) * PA_PER_CO : Math.round(coBradage * PA_PER_CO);
      const avantBradage = bourse();
      p.envoyer({ type: 'fenetreChoisir', args: [fenetre, 'jeter', reserve.uid] });
      expect(bourse()).toBe(avantBradage + bradage);
      expect(lots()).toEqual([]);
    } finally {
      p.fermer();
    }
  });

  it.each(['terre', 'mer'] as const)('%s : la région inconnue bloque seulement les cargaisons alimentaires', (voie) => {
    const { p, fenetre, porteur, offre, autreOffre, reserve } = marcheDeRecolte(voie, false);
    try {
      const raison = t('if.prixDesAlimentsRegionInconnue');
      const formule = FORMULES_DES_MARCHES[fenetre];
      const avant = toBrass(partyMoneyTotal(p.etat));
      const lot = marcheEnVue(p.etat())!.cargaison.find((c) => c.id === porteur)!.lots[0];
      expect(lot.vendre.refus).toBe(raison);
      expect(lot.brader.refus).toBe(raison);
      expect(acheterAuMarche(p.etat, fenetre, porteur, offre.cargoId, 10)).toBe(raison);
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
