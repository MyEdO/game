/** L'escale : services du port, événement de port et relâche à terre. MDG 79 l.164 */
import { nombreDInscrits } from './registresDuBord';
import { etatDeLaJauge } from '../engine/jauges';
import { jaugeDuMoral } from '../engine/crewMorale';
import { describe, it, expect, beforeEach } from 'vitest';
import { reparerAuPort } from './voyageEnMer/reparationAuPort';
import { installerLAmelioration } from './voyageEnMer/chantier';
import { continueSeaDayAfterCascade, finalizePortArrivalTo } from './voyageEnMer/journee';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { jouerLesClotures } from './effets/suites';
import { avanceEtapeCascade, draineCascade, poseLeMaximum, tomberLesDes } from './cascade.testkit';
import { attendreLEvenementDePort } from './evenementDePort.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { scoreDHumeur } from '../engine/seaVoyage';
import { seatOwns } from './sieges';
import { modalOwnerOf } from './modalArbiter';
import { faitsDe } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { toMoney } from '../engine/money';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe } from '../engine/moralDeTest.testkit';
import { freshState, get, set, mjAuSiege1, poserLeBancDeMer } from '../voyageEnMer.testkit';

poserLeBancDeMer();

/** L'évènement de port tiré, au journal (MDG 79 l.48-50). */
const estLEvenementDePort = (e: EntreeDuJournal): boolean => e.sorte === 'donnee' && e.cible.category === 'effectTableRows';

describe('services portuaires (#30)', () => {
  beforeEach(freshState);

  it('réparation au port : 1 CO par Blessure restaurée (MDG 69 l.7), le temps de chantier passe', () => {
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('A'), wounds: { current: 40, max: 50 } } });
    verserEnBourse(get, set, get().party[0].id, { gold: 20, silver: 0, brass: 0 });
    const t0 = get().gameTime;
    reparerAuPort(get, set);
    draineCascade(get);
    expect(get().vessel!.wounds!.current).toBe(50);
    expect(partyMoneyTotal(get).gold).toBe(10); // 10 Blessures × 1 CO
    expect(get().gameTime).toBeGreaterThan(t0);
    // Bourse insuffisante → refus (il ne reste que 10 CO, la réparation de 40 Blessures en coûte 40).
    set({ vessel: { ...get().vessel!, wounds: { current: 10, max: 50 } } });
    reparerAuPort(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold: 40 }) });
  });

  it('pose d’une Amélioration : coût par bande de Taille (MDG 56) — Nid-de-pie sur une cogue (25 m, Moyenne) = 5 CO', () => {
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('A') } });
    verserEnBourse(get, set, get().party[0].id, { gold: 10, silver: 0, brass: 0 });
    const avant = get().gameTime;
    installerLAmelioration(get, set, 'nid-de-pie');
    expect(faitsDe(get().journal).filter((f) => f.genre === 'amelioration')[0]).toMatchObject({ genre: 'amelioration', amelioration: { id: 'nid-de-pie' }, valeur: 1 });
    expect(partyMoneyTotal(get).gold).toBe(5);
    expect(get().vessel!.upgrades).toEqual([{ id: 'nid-de-pie' }]);
    expect(get().gameTime, 'les jours attendent leur dé').toBe(avant);
    tomberLesDes(get, poseLeMaximum);
    expect(get().gameTime).toBeGreaterThan(avant);
    // Un Trait de CONSTRUCTION ne se pose pas après coup (MDG 55 l.61).
    installerLAmelioration(get, set, 'renforce');
    expect(get().refus?.raison).toEqual({ motif: 'upgradeIsTrait', amelioration: { id: 'renforce' } });
  });
});

/** Joue à quai de « B », Port de Taille `taille`, l'événement de port `id` dont l'heure est venue. */
const vivreAQuai = (id: string, taille: number, relache = true): void => {
  const [depart, arrivee] = carteDeMer.places;
  set({ worldMap: { ...carteDeMer, places: [depart, { ...arrivee, port: { taille, richesse: 1, production: [] } }] }, vessel: { ...get().vessel!, escale: lieuDeTest('B') } });
  jouerLesClotures(get, set, [{ verbe: 'evenementDePort', id, placeId: lieuDeTest('B'), relache }]);
};

describe('Port désert — #150 (l’événement de port survient APRÈS purge de travelPlan)', () => {
  beforeEach(freshState);

  it('Port désert (Taille 1 ou 2) : si le capitaine insiste pour fouiller, le Moral diminue d’1d10 — navire résolu depuis `vessel`, PAS `travelPlan` (déjà `null` ici, cf. accostage) (MDG 79 l.168)', () => {
    expect(get().travelPlan).toBeNull(); // reproduit exactement le contexte du bug : plan déjà purgé
    vivreAQuai('port-desert', 2);
    expect(get().pendingCascade?.participants[0].kind).toBe('choixDeFlux');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(moralDe(get().vessel).score).toBeLessThan(75);
    expect(moralDe(get().vessel).score).toBeGreaterThanOrEqual(65);
  });

  it('Port désert : un port plus grand que Taille 2 n’est pas désert (MDG 79 l.168 « Taille 1 ou 2 »)', () => {
    vivreAQuai('port-desert', 3);
    expect(get().pendingCascade).toBeNull();
    expect(moralDe(get().vessel).score).toBe(75);
  });
});

describe('Relâche à terre — #185 (choix joueur AVANT événement de port, MDG 79 l.164 : « Si vous avez refusé la permission de faire relâche à terre à votre équipage, cet événement [Embrigadement] n\'a pas lieu »)', () => {
  beforeEach(freshState);

  it('sans Port en fonction, l’arrivée ne tire aucun événement de port (MDG 79 l.48)', () => {
    const [, sansPort] = carteDeMer.places;
    finalizePortArrivalTo(get, set, { ...sansPort, port: undefined }, true);
    expect([get().scheduledEffects, get().pendingCascade]).toEqual([[], null]);
  });

  it('relâche REFUSÉE : Embrigadement n\'a pas lieu — aucune perte d\'équipage, l’événement tiré reste sans objet', () => {
    vivreAQuai('embrigadement', 4, false);
    expect(nombreDInscrits(get().vessel!)).toBe(15);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: expect.any(String), raison: { motif: 'evenementDePortEcarte', cause: 'relacheRefusee' } }]);
  });

  it('relâche ACCORDÉE (défaut) : Embrigadement se produit normalement (2d10 marins perdus, MDG 79 l.164)', () => {
    vivreAQuai('embrigadement', 4);
    const enleves = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect([enleves.kind, enleves.de?.spec], 'les 2d10 enlevés tombent à la porte').toEqual(['valeurLieeDe', { n: 2, sides: 10 }]);
    get().jetImposerLeResultat('cascadeTirage', 7, enleves.id);
    get().jetValider('cascade');
    expect(nombreDInscrits(get().vessel!)).toBe(15 - 7);
  });

  it('relâche REFUSÉE : Fête de Manann perd son bonus d\'Humeur (MDG 79 l.178)', () => {
    const drapeaux = get().flags;
    vivreAQuai('fete-de-manann', 4, false);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: 'Fête de Manann', raison: { motif: 'evenementDePortEcarte', cause: 'relacheRefusee' } }]);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBe(0);
    expect(get().flags, 'la relâche se lit sur la rangée, aucun drapeau de monde').toEqual(drapeaux);
  });

  it('relâche ACCORDÉE : Fête de Manann applique bien son bonus d\'Humeur (2d10)', () => {
    vivreAQuai('fete-de-manann', 4);
    tomberLesDes(get);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeGreaterThanOrEqual(2);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeLessThanOrEqual(20);
  });

  it('accostage RÉEL (continueSeaDayAfterCascade) : pendingShoreLeave s\'ouvre AVANT tout tirage d\'événement de port', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, kmDone: plan.km - 5, sea: { ...plan.sea!, milesToday: 5 } } });
    // Clôture directe du jour (équivalent RAW-fidèle de la fin de cascade, sans dépendre du tirage du jour).
    continueSeaDayAfterCascade(get, set);
    draineCascade(get); // Mal de mer du premier jour : sa bande se joue avant l'accostage (#1479)
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().pendingShoreLeave!.to.id).toBe('B');
    expect(get().journal.some((l) => estLEvenementDePort(l))).toBe(false); // pas encore tiré
    get().fenetreChoisir('relacheATerre', 'accorder', true);
    expect(get().pendingShoreLeave).toBeNull();
    draineCascade(get); // les dés de la Désertion, puis ceux de l'événement de port
    attendreLEvenementDePort(get);
    expect(get().journal.some((l) => estLEvenementDePort(l))).toBe(true); // tiré APRÈS le choix
  });

  it.each([[true, 'relache-a-terre-accordee', 'Moral +1d10 au prochain calcul'], [false, 'relache-a-terre-refusee', 'Moral −2d10 au prochain calcul']] as const)(
    'la relâche accordée (%s) dit ce qu’elle vaut au Moral, et le navire le retient (MDG 74 l.29, l.37)', (accordee, facteur, detail) => {
      set({ pendingShoreLeave: { to: get().worldMap!.places.find((l) => l.id === lieuDeTest('B'))! } });
      const valeur = reglageDuChoixDeFenetre(get(), 'relacheATerre', 'accorder').valeurs?.find((v) => v.valeur === accordee);
      expect(valeur?.detail?.split(' · ')[0]).toBe(detail);
      get().fenetreChoisir('relacheATerre', 'accorder', accordee);
      expect(etatDeLaJauge(get().vessel!.jauges, jaugeDuMoral(get().catalogue)).notes).toEqual([facteur]);
    });

  /**
   * #1426 — le dé de Désertion est un dé de MONDE : le siège qui POSSÈDE le monde (ici l'hôte solo,
   * `sieges.worldSeat`) le VOIT et le lance, comme le jet d'un héros. L'option de confort
   * « Dés fixés » n'entre pas dans cette surface : elle n'ajoute que la POSE du dé.
   */
  it('seam de jet — Désertion : SANS siège MJ, le siège du monde tient la fenêtre (la journée reprend quand il l\'a jouée)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, kmDone: plan.km - 5, sea: { ...plan.sea!, milesToday: 5 } } });
    continueSeaDayAfterCascade(get, set);
    draineCascade(get); // Mal de mer du premier jour : sa bande se joue avant l'accostage (#1479)
    get().fenetreChoisir('relacheATerre', 'accorder', true);
    expect(get().pendingCascade, 'le siège local possède le monde : son dé se joue, il ne se tire pas en silence').toBeTruthy();
    expect(get().journal.some((l) => estLEvenementDePort(l)), 'la suite attend le geste').toBe(false);
    draineCascade(get);
    expect(get().scheduledEffects.filter((e) => e.evenementDePort)).toHaveLength(1);
  });

  it('seam de jet (#275 Ronde 1, delta 1) — Désertion : AVEC siège MJ ≠ hôte, l\'étape SURFACE et est OWNÉE par le MJ', () => {
    set({ net: mjAuSiege1(get().net) });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    // daysAtSea non-nul + mer calme : évite le mal de mer (#460, MDG 75 l.10-21 — 1er jour/mauvais
    // temps) de surfacer AVANT la Désertion, seule étape que ce test veut ici.
    set({ travelPlan: { ...plan, kmDone: plan.km - 5, sea: { ...plan.sea!, daysAtSea: 5, milesToday: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    get().fenetreChoisir('relacheATerre', 'accorder', true);
    expect(get().pendingCascade).toBeTruthy(); // 'V' — surfacé au siège MJ, pas résolu d'office
    expect(get().journal.some((l) => estLEvenementDePort(l))).toBe(false); // suspendu AVANT la suite
    const owner = modalOwnerOf(get());
    expect(seatOwns(get(), 1, owner ?? undefined)).toBe(true);
    expect(seatOwns(get(), 0, owner ?? undefined)).toBe(false);
  });
});
