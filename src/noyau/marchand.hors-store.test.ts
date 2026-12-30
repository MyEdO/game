/**
 * Prix d'achat jugé par le NOYAU (#3059, lot marchand) : le geste `marchand.payer` débite le total de
 * `devisDuPanier`, que l'écran du marchand affiche. Sous « Tenir les comptes », une ligne au prix listé
 * ≤ Statut du groupe coûte 0 au débit ET au devis. La réparation débite `coutDeReparation`, le Troc
 * refusé dit le refus de `devisDeTroc`. LDB 59 l.9-11 ; LDB 59 l.43 ; LDB 59 l.64-76 ; LDB 62 l.133.
 */
import { degatsSubis } from '../engine/repair';
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type Jeu, type Partie } from './index';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { statutLePlusHaut } from '../engine/statut.testkit';
import { toBrass, priceToMoney, add as moneyAdd, fromBrass } from '../engine/money';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import type { ItemInstance } from '../engine/types';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { choixDuTroc } from './marchand.testkit';
import { reglerUneRegleMaison, remettreUneRegleMaison } from '../hote/reglesMaison';
import { catalogEntryOf } from '../engine/articles';
import { contexteDAchat, devisDuPanier, prixDeLigne } from './etalDuMarchand';
import { coutDeReparation, objetsAReparer } from './inspectionDeLEtal';
import { devisDeVente, sellGain } from './merchantFlow';
import { composerLeJeu } from '../hote/catalogue';
import { devisDeTroc } from './troc';
import { emptyScene } from './monde/sceneNeuve';

const bourseDuGroupe = (p: Partie) => toBrass(p.etat().party.reduce((s, h) => moneyAdd(s, bourseOf(h)), fromBrass(0)));

/** Ouvre l'armurier pour un groupe au Statut le plus haut, bourse de 50 CO, règle `marche-tenir-comptes` posée. L'échoppe
 *  s'ouvre par le geste d'une partie locale (`jouerAction` est `hôte`) ; sous un réseau `net`, la partie reprend cet état. */
function ouvrir(tenirComptes: boolean, objets: ItemInstance[] = [], net?: (heros: string) => Partial<Jeu['net']>): { partie: Partie; budget: number } {
  const { career, careerLevel, budget } = statutLePlusHaut();
  const scene = { ...emptyScene('marche', 4, 4), id: 'marche' };
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', buyMarkup: MAJORATION } } as never);
  const entrees: EntreesDeLaPartie = { graine: 4, catalogue: composerLeJeu({ regles: { 'marche-tenir-comptes': tenirComptes } }), cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
  const partie = creerPartie({
    ...etatInitialDuJeu(),
    screen: 'campaign',
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 1).map((h) => withBourseMoney({ ...h, career, careerLevel, items: [...(h.items ?? []), ...objets] }, { gold: 50, silver: 0, brass: 0 }, idsDeTest)),
    scene,
  }, entrees);
  partie.envoyer({ type: 'jouerAction', args: ['pnj', 'commercer'] });
  if (!net) return { partie, budget };
  const ouverte = partie.etat();
  partie.fermer();
  return { partie: creerPartie({ ...ouverte, net: { ...ouverte.net, ...net(ouverte.party[0].id) } }, entrees), budget };
}

/** Majoration d'achat posée sur le marchand de la fixture (`SceneEntity.merchant.buyMarkup`). */
const MAJORATION = 1.5;

/** Ligne de stock au prix catalogue chiffré ≤ `budget` (sous). */
function ligneDansLeStatut(partie: Partie, budget: number): string {
  // Ligne sans qualité d'artisanat (facteur de prix 1) : son prix est exactement le catalogue.
  const ligne = partie.etat().merchant!.stock.find((l) => {
    const entree = catalogEntryOf(l.id);
    const prix = toBrass(priceToMoney(entree?.price ?? null));
    return l.qty > 0 && prix > 0 && prix <= budget && !(entree?.qualities ?? []).length;
  });
  expect(ligne, 'stock sans ligne dans les moyens du Statut').toBeTruthy();
  return ligne!.id;
}

/** Ajoute `id` au panier puis paie par les gestes du noyau ; rend le devis vu avant paiement et le débit. */
function acheter(partie: Partie, id: string): { devis: ReturnType<typeof devisDuPanier>; unitaire: ReturnType<typeof prixDeLigne>; debit: number } {
  partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', id] });
  const s = partie.etat();
  const ent = s.scene!.entities.find((e) => e.id === 'pnj');
  const devis = devisDuPanier(s.merchant!, contexteDAchat(s, s.merchant!));
  const unitaire = prixDeLigne(s.merchant!, id, ent, s.party[0]);
  const avant = bourseDuGroupe(partie);
  partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });
  return { devis, unitaire, debit: avant - bourseDuGroupe(partie) };
}

describe('#3059 — prix d’achat : une seule fonction pour l’écran et le débit', () => {
  it('Tenir les comptes : la ligne dans les moyens du Statut coûte 0 au devis comme au débit', () => {
    const { partie, budget } = ouvrir(true);
    try {
      const id = ligneDansLeStatut(partie, budget);
      const { devis, unitaire, debit } = acheter(partie, id);
      expect(toBrass(unitaire!)).toBe(0);
      expect(toBrass(devis.total)).toBe(0);
      expect(devis.refus).toBeNull();
      expect(debit).toBe(0);
      expect(partie.etat().merchant!.pendingDistribution?.length, 'le paiement a eu lieu').toBe(1);
    } finally {
      partie.fermer();
    }
  });

  it('option désactivée : le débit est le prix catalogue × la majoration du marchand (1,5)', () => {
    const { partie, budget } = ouvrir(false);
    try {
      const id = ligneDansLeStatut(partie, budget);
      const catalogue = toBrass(priceToMoney(catalogEntryOf(id)!.price));
      const { devis, debit } = acheter(partie, id);
      expect(devis.refus).toBeNull();
      expect(debit).toBe(Math.round(catalogue * 1.5));
      expect(debit).toBe(toBrass(devis.total));
    } finally {
      partie.fermer();
    }
  });
});

describe('#5277 — conditions de cotation du marché', () => {
  const articleId = 'nourriture-courses-journee';

  it('cote une seule unité au rabais du bénéficiaire, distinct du payeur, avant arrondi', () => {
    const { partie } = ouvrir(false);
    try {
      const s = partie.etat();
      const m = {
        ...s.merchant!,
        cart: [{ id: articleId, qty: 2 }, { id: 'lanterne', qty: 1 }, { id: articleId, qty: 1 }],
      };
      const payeur = s.party[0];
      const beneficiaire = tousLesHerosDeScenario(idsDeTest)[1];
      const rabaisDIntermede = { beneficiaireId: beneficiaire.id, articleId };
      const devis = devisDuPanier(m, {
        ...contexteDAchat(s, m),
        party: [payeur, beneficiaire],
        payeur,
        facteurRegional: (id) => id === articleId ? 1.5 : 1,
        rabaisDIntermede,
      });
      expect(beneficiaire.id).not.toBe(payeur.id);
      expect(devis.lignes).toEqual([
        { id: articleId, qty: 2, unitaire: fromBrass(23), uniteEnRabais: fromBrass(11), sousTotal: fromBrass(34) },
        { id: 'lanterne', qty: 1, unitaire: fromBrass(216), sousTotal: fromBrass(216) },
        { id: articleId, qty: 1, unitaire: fromBrass(23), sousTotal: fromBrass(23) },
      ]);
      expect(devis.total).toEqual(fromBrass(273));
      expect(devis.refus).toBeNull();
      expect(devis.rabaisApplique).toEqual(rabaisDIntermede);
    } finally {
      partie.fermer();
    }
  });

  it('ne rend aucun rabais consommable pour un devis refusé', () => {
    const { partie } = ouvrir(false);
    try {
      const s = partie.etat();
      const m = { ...s.merchant!, cart: [{ id: articleId, qty: 1 }] };
      const contexte = contexteDAchat(s, m);
      const devis = devisDuPanier(m, {
        ...contexte,
        porteurs: contexte.porteurs.map((h) => withBourseMoney(h, fromBrass(0), idsDeTest)),
        rabaisDIntermede: { beneficiaireId: s.party[0].id, articleId },
      });
      expect(devis.lignes[0]?.uniteEnRabais).toEqual(fromBrass(8));
      expect(devis.refus).toEqual({ motif: 'bourseInsuffisante', cout: devis.total });
      expect(devis.rabaisApplique).toBeUndefined();
    } finally {
      partie.fermer();
    }
  });

  it('ne réduit pas une ligne sans prix', () => {
    const { partie } = ouvrir(false);
    try {
      const s = partie.etat();
      const id = 'gros-morceau-de-viande';
      const m = { ...s.merchant!, cart: [{ id, qty: 1 }] };
      const contexte = contexteDAchat(s, m);
      const avecRabais = devisDuPanier(m, {
        ...contexte, rabaisDIntermede: { beneficiaireId: s.party[0].id, articleId: id },
      });
      expect(avecRabais).toEqual(devisDuPanier(m, contexte));
      expect(avecRabais.lignes[0]?.unitaire).toBeNull();
    } finally {
      partie.fermer();
    }
  });

  it.each(['chien', 'diligence'])('applique le rabais à une unité de possession (%s)', (id) => {
    const { partie } = ouvrir(false);
    try {
      const s = partie.etat();
      const entree = catalogEntryOf(id)!;
      expect(entree.unit).toBeDefined();
      const m = { ...s.merchant!, cart: [{ id, qty: 2 }] };
      const contexte = contexteDAchat(s, m);
      const prix = toBrass(priceToMoney(entree.price));
      const rabaisDIntermede = { beneficiaireId: s.party[0].id, articleId: id };
      const porteurs = contexte.porteurs.map((h) => withBourseMoney(h, { gold: 1000, silver: 0, brass: 0 }, idsDeTest));
      const devis = devisDuPanier(m, { ...contexte, porteurs, rabaisDIntermede });
      expect(toBrass(devis.total)).toBe(Math.round(prix * 1.5) + Math.round(prix * 0.75));
      expect(devis.rabaisApplique).toEqual(rabaisDIntermede);
    } finally {
      partie.fermer();
    }
  });

  it('ne rend aucun rabais consommable pour un achat déjà gratuit', () => {
    const { partie } = ouvrir(true);
    try {
      const s = partie.etat();
      const m = { ...s.merchant!, cart: [{ id: articleId, qty: 1 }] };
      const devis = devisDuPanier(m, {
        ...contexteDAchat(s, m),
        rabaisDIntermede: { beneficiaireId: s.party[0].id, articleId },
      });
      expect(devis.total).toEqual(fromBrass(0));
      expect(devis.refus).toBeNull();
      expect(devis.rabaisApplique).toBeUndefined();
    } finally {
      partie.fermer();
    }
  });
});


describe('#3059 — réparation et Troc : le geste lit la fonction de l’écran', () => {
  it('réparation : le débit est `coutDeReparation` de l’objet endommagé', () => {
    const hallebarde = { ...itemFromTrappingById('hallebarde', idsDeTest)!, uid: 'abimee', damageTaken: 2, equipped: false };
    const { partie } = ouvrir(false, [hallebarde]);
    try {
      const heros = partie.etat().party[0];
      const abimee = heros.items!.find((i) => i.uid === 'abimee')!;
      // LDB 62 l.133 : 10 % du coût de l'arme par point de Dégâts — hallebarde 2 CO = 480 sous, 2 Dégâts → 96 sous.
      const cout = 96;
      expect(toBrass(coutDeReparation(partie.etat(), abimee, findTrappingById))).toBe(cout);
      const avant = bourseDuGroupe(partie);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'reparer', 'abimee'] });
      expect(avant - bourseDuGroupe(partie)).toBe(cout);
      expect(degatsSubis(partie.etat().party[0].items!.find((i) => i.uid === 'abimee')!)).toBe(0);
    } finally {
      partie.fermer();
    }
  });


  it('le Brise-épée abîmé suit le profil actif pour le devis et le geste de réparation', () => {
    const briseEpee = { ...itemFromTrappingById('brise-epee', idsDeTest)!, damageTaken: 1 };
    const { partie } = ouvrir(false, [briseEpee]);
    try {
      const ligne = () => objetsAReparer(partie.etat(), partie.etat().merchant!, findTrappingById).find(({ item }) => item.uid === briseEpee.uid)!;
      expect(ligne().refus).toBeNull();
      const cout = toBrass(coutDeReparation(partie.etat(), ligne().item, findTrappingById));
      expect(cout).toBeGreaterThan(0);

      reglerUneRegleMaison(null, {}, partie, 'combat-aa-armement', true);
      expect(ligne().refus).toEqual({ motif: 'irreparable', objet: briseEpee.label });
      expect(toBrass(coutDeReparation(partie.etat(), ligne().item, findTrappingById))).toBe(0);
      const avant = bourseDuGroupe(partie);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'reparer', briseEpee.uid] });
      expect(bourseDuGroupe(partie)).toBe(avant);
      expect(ligne().item.damageTaken).toBe(1);

      remettreUneRegleMaison(null, {}, partie, 'combat-aa-armement');
      expect(ligne().refus).toBeNull();
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'reparer', briseEpee.uid] });
      expect(avant - bourseDuGroupe(partie)).toBe(cout);
      expect(degatsSubis(partie.etat().party[0].items!.find((i) => i.uid === briseEpee.uid)!)).toBe(0);
    } finally {
      partie.fermer();
    }
  });

  it('Troc d’une hallebarde contre de la corde, une seule corde à céder : il en faut 5, rien ne bouge', () => {
    // Étal fixé : 3 hallebardes. LDB 59 l.66-76 : Commune contre Commune, 1:1, lots de valeur équivalente —
    // hallebarde 2 CO = 480 sous, corde 8 PA 4 s = 100 sous → ⌈480 / 100⌉ = 5 cordes.
    const { partie: ouverte } = ouvrir(false);
    const base = ouverte.etat();
    const corde = { ...itemFromTrappingById('corde', idsDeTest)!, uid: 'corde', equipped: false };
    const party = base.party.map((h, i) => (i === 0 ? { ...h, items: [...(h.items ?? []), corde] } : h));
    const etat = { ...base, party, merchant: { ...base.merchant!, stock: [{ id: 'hallebarde', qty: 3 }], cart: [] } };
    ouverte.fermer();
    const partie = creerPartie(etat, { graine: 4, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} });
    try {
      const demande = { giveHeroId: etat.party[0].id, giveArticle: 'corde', getStockId: 'hallebarde', getCount: 1 };
      const refus = { motif: 'trocExige', n: 5, objet: 'Corde', dispo: 1 };
      expect(devisDeTroc(etat.merchant, etat, demande, findTrappingById).refus).toEqual(refus);
      for (const args of choixDuTroc(etat, demande)) partie.envoyer({ type: 'fenetreChoisir', args });
      expect(partie.etat().merchant!.stock).toEqual([{ id: 'hallebarde', qty: 3 }]);
      expect(partie.etat().refus?.raison).toEqual(refus);
    } finally {
      partie.fermer();
    }
  });

});

describe('#3059 — vente au panier : le crédit est le total du devis de l’écran', () => {
  it('deux objets au panier de vente : crédit = `devisDeVente(...).total` = somme des `sellGain`', () => {
    const a = { ...itemFromTrappingById('hallebarde', idsDeTest)!, uid: 'v1', equipped: false };
    const b = { ...itemFromTrappingById('hallebarde', idsDeTest)!, uid: 'v2', equipped: false };
    const { partie } = ouvrir(false, [a, b]);
    try {
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterALaVente', 'v1'] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterALaVente', 'v2'] });
      const s = partie.etat();
      const devis = devisDeVente(s.merchant!, s, findTrappingById);
      const somme = s.party[0].items!.filter((i) => i.uid === 'v1' || i.uid === 'v2').reduce((n, i) => n + toBrass(sellGain(i, s.merchant!, findTrappingById)), 0);
      expect(toBrass(devis.total)).toBe(somme);
      expect(somme).toBeGreaterThan(0);
      const avant = bourseDuGroupe(partie);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'vendre', true] });
      expect(bourseDuGroupe(partie) - avant).toBe(toBrass(devis.total));
    } finally {
      partie.fermer();
    }
  });
});


/** Chez l'hôte, le héros du groupe au siège invité 1 ; `gmSeat` : le siège du MJ. */
const chezLHote = (gmSeat?: number) => (heros: string): Partial<Jeu['net']> =>
  ({ mode: 'hote', mySeat: 0, gmSeat, seatNames: { 0: 'Hôte', 1: 'Invité' }, ownership: { [heros]: 1 } });

/** Une ligne de stock que la bourse de 50 CO couvre, majoration 1,5 comprise. */
const ligneAbordable = (partie: Partie) => partie.etat().merchant!.stock.find((l) => {
  const prix = toBrass(priceToMoney(catalogEntryOf(l.id)?.price ?? null));
  return l.qty > 0 && prix > 0 && prix * MAJORATION <= 50 * 240 && !(catalogEntryOf(l.id)?.qualities ?? []).length;
})!;

describe('#3059 — l’échoppe au siège du monde : chez l’hôte, l’intention d’un siège invité suit la route du verbe', () => {
  it('du siège qui ne tient pas le monde : panier, paiement, réparation, vente et Troc refusés, sans écriture', () => {
    const abimee = { ...itemFromTrappingById('hallebarde', idsDeTest)!, uid: 'abimee', damageTaken: 2, equipped: false };
    const avendre = { ...itemFromTrappingById('hallebarde', idsDeTest)!, uid: 'avendre', equipped: false };
    const { partie } = ouvrir(false, [abimee, avendre], chezLHote());
    try {
      const ligne = ligneAbordable(partie);
      const refus = [
        partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ligne.id], siege: 1 }),
        partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true], siege: 1 }),
        partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'reparer', 'abimee'], siege: 1 }),
        partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterALaVente', 'avendre'], siege: 1 }),
        partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'vendre', true], siege: 1 }),
        partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'troquer', true], siege: 1 }),
      ].map((r) => r.refus);
      expect(refus).toEqual(Array(6).fill({ motif: 'jetFerme', fermeture: 'horsSiege' }));
      const apres = partie.etat();
      expect(apres.merchant!.cart).toEqual([]);
      expect(apres.merchant!.sellCart ?? []).toEqual([]);
      expect(apres.party[0].items!.find((i) => i.uid === 'abimee')!.damageTaken).toBe(2);
      expect(apres.party[0].items!.some((i) => i.uid === 'avendre')).toBe(true);
      expect(apres.merchant!.stock.find((l) => l.id === ligne.id)!.qty).toBe(ligne.qty);
    } finally {
      partie.fermer();
    }
  });

  it('du MJ invité, qui tient le monde : il compose le panier', () => {
    const { partie } = ouvrir(false, [], chezLHote(1));
    try {
      const ligne = ligneAbordable(partie);
      expect(partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ligne.id], siege: 1 }).refus).toBeUndefined();
      expect(partie.etat().merchant!.cart).toEqual([{ id: ligne.id, qty: 1 }]);
    } finally {
      partie.fermer();
    }
  });
});
