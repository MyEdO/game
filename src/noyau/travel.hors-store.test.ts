/**
 * #T2 Voyage — flux du noyau : trajets sur la carte du monde (temps, rations, paiement, péripéties
 * d'auteur, interruption/reprise). RAW : section « Voyage » du LDB (`51 - Magie du Chaos.md`).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemsEncumbrance, maxEncumbrance } from '../engine/items/charge';
import { catalogueDuJeu5e } from './banc.testkit';
import type { MapRouteTrace, WorldMap } from './worldMap';
import { campaignStart } from '../engine/clock';
import { toBrass } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { rationCount } from '../engine/provisions';
import type { Combatant, ItemInstance } from '../engine/types';
import { draineCascade, avanceJusquAuGenre, draineEtapes } from './cascade.testkit';
import { devisDeTrajet } from './devisDeTrajet';
import { refusDOuvrirLaCarte } from './avanceeDuTrajet';
import { nomDe } from '../engine/nom';
import { ECRAN_DE_LA_CARTE_DU_MONDE } from './miseEnPageDuPlan';
import { planDepuis, trajetsDepuis } from './carteEnVue';
import { TRAVEL_DEFAULTS } from '../engine/travel';
import { placeById } from './worldMap';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { recitEnVue } from './recitEnVue';
import { jetsDeCompetence } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { entreeDeJalon } from '../engine/journal';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { banc, BOURG_B, hero, jalonsDe, map, poserLeBanc, ration, rouvrirEnManuel, setup, sleepThroughHalt } from './voyage.testkit';

poserLeBanc();

describe('partirEnVoyage — à pied', () => {
  it('C8 — le départ à pied puis l’arrivée sont deux jalons : destination, distance et moyen, puis le lieu atteint (#7051)', () => {
    setup(map());
    const j0 = banc.getState().journal.length;
    banc.getState().partirEnVoyage('r1', 'pied');
    expect(jalonsDe(banc.getState().journal.slice(j0))).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: BOURG_B, distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'pied' } }),
      entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: BOURG_B }),
    ]);
  });

  it('court trajet (12 km à M4, 3 h) : arrive le jour même, horloge avancée, transition vers la scène du lieu', () => {
    setup(map());
    const t0 = banc.getState().gameTime;
    expect(t0).toBe(campaignStart());
    banc.getState().partirEnVoyage('r1', 'pied');
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.gameTime - t0).toBe(180); // 12 km ÷ 4 km/h = 3 h (l.222)
    expect(st.journal).toContainEqual(entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('pb'), nom: 'Bourg B' } }));
  });

  it('trajet multi-jours (30 km à M4) : 6 h/jour (LDB 51 l.195), HALTE de nuit (modale de Repos), rations consommées', () => {
    setup(map({ km: 30 }));
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'pied');
    // Nuit 1 : le voyage se SUSPEND sur la modale de Repos (campement — pas d'auberge sur la route).
    let st = banc.getState();
    expect(st.scene?.id).toBe('lieu-a-scene'); // toujours en route
    expect(st.pendingRest?.phase).toBe('setup');
    expect(st.pendingRest?.places.auberge).toBeFalsy();
    sleepThroughHalt(); // « Dormir » → cascade (ou reprise directe) → la route repart au matin
    st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    // Jour 1 : 6 h de marche (24 km) + nuit jusqu'à l'aube ; jour 2 : 1 h 30 (6 km) → > 17 h au total.
    expect(st.gameTime - t0).toBeGreaterThan(17 * 60);
    expect(st.journal.filter((l) => l.sorte === 'jalon' && l.jalon.flux === 'repos')).toEqual([{ sorte: 'jalon', jalon: { flux: 'repos', moment: 'ouverture', jours: 1 } }]);
    // L'entretien quotidien a consommé une ration au franchissement de jour.
    expect(rationCount(st.party[0])).toBe(2);
  });

  it('marche forcée (allure > 6 h/jour) : les jets ouvrent la cascade INFLUENÇABLE de la halte de nuit', () => {
    setup(map({ km: 60 })); // assez long pour une halte de nuit après le 1er jour
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 8 }); // > 6 h → marche forcée (LDB 51 l.195)
    const p = banc.getState().pendingRest!;
    expect(p.phase).toBe('setup');
    expect((p.travelMarch ?? []).length).toBeGreaterThan(0); // héros à tester en marche forcée
    banc.getState().fenetreValider('repos');
    const cas = banc.getState().pendingCascade!;
    // Le jet de marche forcée du jour est une ÉTAPE influençable de la cascade de nuit.
    expect(cas.participants[0].kind).toBe('marche-forcee');
    expect(cas.participants.filter((s) => s.kind === 'marche-forcee').length).toBe(1); // 1 héros
  });

  it('route à RELAIS (inns) : la halte de nuit propose l’auberge — chambre privée débitée, puis arrivée', () => {
    setup(map({ km: 30, inns: true }));
    verserEnBourse(banc.getState, banc.setState, 'h', { gold: 2, silver: 0, brass: 0 }); // la nuitée est débitée de la bourse (restFlow → payFromGroup)
    banc.getState().partirEnVoyage('r1', 'pied');
    const p = banc.getState().pendingRest!;
    expect(p.places.auberge).toBe(true);
    expect(p.perHero[banc.getState().party[0].id].lodging).toBe('chambre-1'); // défaut auberge
    const before = toBrass(partyMoneyTotal(banc.getState));
    sleepThroughHalt();
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(before - 120 - 12); // chambre 10 pa + repas 1 pa
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
  });

  it('la vitesse est celle du PLUS LENT (LDB 51 l.193) : M3 dans le groupe → 4 h pour 12 km', () => {
    setup(map(), [hero(), hero({ id: 'h2', label: 'Nain', movement: 3 })]);
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'pied');
    expect(banc.getState().gameTime - t0).toBe(240);
  });

  it('marche forcée : une allure de 10 h/jour évite la nuit de camp sur 30 km', () => {
    setup(map({ km: 30 }));
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 10 });
    const jouees = draineEtapes(banc.getState, 40);
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.gameTime - t0).toBe(450); // 30 km ÷ 4 km/h = 7 h 30, d'une traite
    expect(jouees.filter((e) => e.kind === 'marche-forcee'), 'le Test de marche forcée du marcheur (LDB 51 l.195)').toHaveLength(1);
  });

  it.each([
    { de: 100, reussi: false },
    { de: 1, reussi: true },
  ])('marche forcée d’un jour sans halte : le dé du marcheur, posé à $de, s’ouvre avant l’arrivée, puis le fait de son échec (LDB 51 l.195)', ({ de, reussi }) => {
    rouvrirEnManuel();
    const h = hero({ items: [ration('r1')] });
    setup(map({ km: 30 }), [h]);
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 10 });
    const marche = avanceJusquAuGenre(banc.getState, 'marche-forcee');
    expect([marche.participants?.map((r) => r.id), positionDuGroupe(banc.getState())?.lieu === 'pb']).toEqual([[h.id], false]);
    draineEtapes(banc.getState, 40, () => de);
    const { journal } = banc.getState();
    const extenue = journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'extenue' ? [[e.fait.cible, e.fait.valeur]] : []));
    expect(extenue).toEqual(reussi ? [] : [[h.id, 1]]);
    expect(positionDuGroupe(banc.getState())?.lieu, 'la journée se clôt une fois le Test tombé').toBe('pb');
  });

  it('cœur 5e : l’allure de 10 h/jour ne recense aucune marche forcée, règle du seul LDB (LDB 51 l.195 ; #1816)', () => {
    banc.recomposer(catalogueDuJeu5e());
    setup(map({ km: 30 }));
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 10 });
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(jetsDeCompetence('resistance', st.journal)).toEqual([]);
  });
});

describe('partirEnVoyage — transports payants (LDB 51 l.178-189)', () => {
  it('diligence : débite prix/km × km × passagers et voyage à M6', () => {
    setup(map({ modes: ['pied', 'diligence'] })); // 12 km — bourse de départ : 5 SC = 60 PA
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur' }); // 1 sou/km × 12 × 1 passager
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(toBrass(partyMoneyTotal(() => st))).toBe(48); // 60 − 12
    expect(st.gameTime - t0).toBe(120); // 12 km ÷ 6 km/h = 2 h
  });

  it('bourse insuffisante → voyage refusé', () => {
    setup(map({ km: 600, modes: ['diligence'] })); // Intérieur 2 sous/km × 600 km = 1200 PA ≫ 60 PA
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'interieur' });
    const st = banc.getState();
    expect(st.scene?.id).toBe('lieu-a-scene'); // pas parti
    expect(st.travelPlan).toBeNull();
    expect(toBrass(partyMoneyTotal(() => st))).toBe(60); // rien débité
    expect(st.refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout: { gold: 5, silver: 0, brass: 0 } });
  });

  it('vitesse d’auteur sur la route (EiS ch.1 : diligence à 3 km/h) respectée', () => {
    setup(map({ modes: ['diligence'], speed: { diligence: 3 } }));
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur' });
    expect(banc.getState().gameTime - t0).toBe(240); // 12 km ÷ 3 km/h = 4 h
  });
});

describe('péripéties d’auteur — interruption et reprise', () => {
  it('C10 — la péripétie qui interrompt dit l’interruption vers la destination ; la reprise s’ouvre sur son jalon (#7051)', () => {
    setup(map({ km: 30, perils: [{ label: 'Brigands sur la route !', chance: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }));
    const j0 = banc.getState().journal.length;
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState);
    expect(jalonsDe(banc.getState().journal.slice(j0))).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: BOURG_B, distance: { valeur: 30, unite: 'km' }, moyen: { mode: 'pied' } }),
      entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: BOURG_B }),
    ]);
    banc.getState().fenetreFermer('recitDeVoyage');
    const wm = banc.getState().worldMap!;
    banc.setState({ worldMap: { ...wm, routes: wm.routes.map((r) => ({ ...r, perils: [] })) } });
    const j1 = banc.getState().journal.length;
    banc.getState().reprendreLeVoyage();
    expect(banc.getState().journal[j1]).toEqual(entreeDeJalon({ flux: 'voyage', moment: 'reprise' }));
  });

  it('C11a — repris au dernier kilomètre, le voyage arrive : le jalon d’arrivée ouvre la tranche de la reprise (#7051)', () => {
    setup(map({ perils: [{ label: 'Toujours là !', chance: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState);
    banc.getState().fenetreFermer('recitDeVoyage');
    const j1 = banc.getState().journal.length;
    banc.getState().reprendreLeVoyage();
    expect(jalonsDe(banc.getState().journal.slice(j1))).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'reprise' }),
      entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: BOURG_B }),
    ]);
  });

  it('péripétie à 100 % qui mène à une autre scène : le RÉCIT s’affiche AVANT — la transition part à l’acquittement', () => {
    setup(map({
      km: 30,
      perils: [{ label: 'Brigands sur la route !', chance: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }],
    }));
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // la péripétie du jour est une étape de la cascade travelDay → la drainer
    let st = banc.getState();
    // DIFFÉRÉ derrière le récit : la scène ne change pas tant que le recap n'est pas acquitté.
    expect(st.scene?.id).toBe('lieu-a-scene');
    expect(st.travelRecap?.then?.kind).toBe('effects');
    expect(st.travelPlan?.interrupted).toBe(true);
    expect(st.travelPlan!.kmDone).toBeGreaterThan(0);
    // Pas d'esquive : la reprise est REFUSÉE tant que l'embuscade attend son acquittement.
    banc.getState().reprendreLeVoyage();
    expect(banc.getState().travelRecap?.then).toBeTruthy();
    expect(banc.getState().travelPlan?.interrupted).toBe(true);
    // « Faire face » : l'acquittement applique la transition.
    banc.getState().fenetreFermer('recitDeVoyage');
    st = banc.getState();
    expect(st.scene?.id).toBe('lieu-b-scene');
    expect(st.travelRecap).toBeNull();
    // Reprise (la péripétie est neutralisée pour ne pas re-déclencher).
    const wm = banc.getState().worldMap!;
    banc.setState({ worldMap: { ...wm, routes: wm.routes.map((r) => ({ ...r, perils: [] })) } });
    banc.getState().reprendreLeVoyage();
    // Les 6 h du jour sont déjà marchées (LDB 51 l.195) : le groupe fait halte, il repart au matin.
    expect(banc.getState().pendingRest?.travelHalt).toBe(true);
    sleepThroughHalt();
    st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
  });

  it('interrompu sur le DERNIER kilomètre (kmDone = km) : la reprise arrive sans rejouer la journée', () => {
    // 12 km à M4 = 3 h → la péripétie tombe le jour de l'arrivée ; la reprise ne doit PAS re-tirer
    // la péripétie (sinon une péripétie à 100 % boucle indéfiniment).
    setup(map({ perils: [{ label: 'Toujours là !', chance: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // péripétie du jour en cascade → drainer pour l'interruption
    expect(banc.getState().travelPlan?.interrupted).toBe(true);
    expect(banc.getState().travelPlan?.kmDone).toBeCloseTo(12);
    banc.getState().fenetreFermer('recitDeVoyage'); // « Faire face » → la transition part
    expect(banc.getState().scene?.id).toBe('lieu-b-scene');
    banc.getState().reprendreLeVoyage(); // péripétie TOUJOURS à 100 % — ne doit plus se déclencher
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
  });

  it('« Attaqués ! » (table d10) configuré : l’acquittement transitionne et lance la rencontre (noSurprise)', () => {
    setup(map());
    banc.setState({
      travelRecap: {
        depart: lieuDeTest('pa'), arrivee: lieuDeTest('pb'), route: 'r1', mode: 'pied', status: 'interrupted', km: 12, kmDone: 6, days: [],
        then: { kind: 'ambush', scene: 'lieu-a-scene', encounter: 'enc-test', noSurprise: true },
      },
    });
    banc.getState().fenetreFermer('recitDeVoyage');
    const st = banc.getState();
    expect(st.battle).toBeTruthy();
    expect(st.travelRecap).toBeNull();
  });

  it('péripétie purement narrative (journal) : le voyage continue', () => {
    setup(map({ perils: [{ label: 'Un colporteur partage la route.', chance: 100, effects: [{ type: 'journal', desc: 'Il vend des amulettes.' }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // péripétie narrative en cascade travelDay → drainer, puis arrivée
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb'); // arrivé malgré la péripétie
    expect(st.journal.some((l) => texteRedige(l).includes('Il vend des amulettes.'))).toBe(true);
  });
});

describe('nourriture en voyage (LDB 18 l.335-341)', () => {
  it('sans rations, un long voyage affame le groupe (compteur de faim) et bloque la récup nocturne', () => {
    setup(map({ km: 72 }), [hero({ items: [], wounds: blessuresDeBase(12, 5) })]); // 3 jours pleins à M4
    banc.getState().partirEnVoyage('r1', 'pied');
    // Chaque nuit : halte (modale de Repos) → dormir (cascade) → reprendre la route au matin.
    for (let n = 0; n < 6 && banc.getState().pendingRest; n++) {
      sleepThroughHalt();
    }
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    const h = st.party[0];
    expect(h.hunger?.days).toBeGreaterThanOrEqual(2); // plusieurs jours sans manger
    expect(st.journal, 'la nuit dit la récupération refusée (LDB 18 l.336)').toContainEqual({ sorte: 'sansObjet', nom: nomDe(h), raison: { motif: 'sansRecuperation', cause: 'prive' } });
  });

  it('ouvrirLaCarte et sa sortie : overlay piloté par le store (pas en combat)', () => {
    setup(map());
    banc.getState().ouvrirLaCarte();
    expect(banc.getState().worldMapOpen).toBe(true);
    banc.getState().fenetreFermer('carteDuMonde');
    expect(banc.getState().worldMapOpen).toBe(false);
  });

  it('ouvrirLaCarte refuse et ne propose pas la carte quand le groupe ne se tient à aucun lieu ni en route (MyEdO/game#5474)', () => {
    setup(map());
    banc.setState(avecLaPosition(banc.getState(), null));
    expect(refusDOuvrirLaCarte(banc.getState())).toEqual({ motif: 'niLieuNiRoute' });
    banc.getState().ouvrirLaCarte();
    expect(banc.getState().worldMapOpen).toBe(false);
  });
});

describe('récapitulatif de voyage (audit M4) — modale à l’arrivée/interruption', () => {
  it('arrivée : recap « arrived » avec ses journées', () => {
    setup(map({ perils: [{ label: 'Un colporteur partage la route.', chance: 100, effects: [{ type: 'journal', desc: 'Il vend des amulettes.' }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // péripétie du jour en cascade travelDay → drainer, puis recap d'arrivée
    const r = banc.getState().travelRecap!;
    expect(r.status).toBe('arrived');
    expect([r.depart, r.arrivee, r.route]).toEqual(['pa', 'pb', 'r1']);
    expect(r.kmDone).toBeCloseTo(12);
    expect(r.days.length).toBe(1); // 12 km à M4 = 3 h
    expect(recitEnVue(banc.getState()), 'le récit en données : les lieux par id et par nom, le mode, la distance, la durée, chaque journée').toEqual({
      issue: 'arrivee', depart: 'pa', arrivee: 'pb', route: 'r1', de: 'Village A', vers: 'Bourg B', mode: { id: 'pied', nom: 'À pied', icone: 'voyage/a-pied' },
      distance: { valeur: 12, unite: 'km' }, reste: null, dureeMin: 180,
      journees: [{
        depuis: 0, jusqua: r.days[0].kmTo, heures: r.days[0].hours, meteo: null, lignes: r.days[0].lines, evenements: [], entrees: r.days[0].entries ?? [], mer: null, fleuve: null, air: null,
      }],
    });
    banc.getState().fenetreFermer('recitDeVoyage');
    expect(banc.getState().travelRecap).toBeNull();
  });

  it('interruption par péripétie de transition : recap « interrupted » avec km restants ; la reprise produit SON recap', () => {
    setup(map({
      km: 30,
      perils: [{ label: 'Brigands sur la route !', chance: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }],
    }));
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // péripétie du jour en cascade travelDay → drainer pour l'interruption
    let r = banc.getState().travelRecap!;
    expect(r.status).toBe('interrupted');
    expect(r.kmDone).toBeLessThan(30);
    // « Faire face » : la transition différée part à l'acquittement du recap.
    banc.getState().fenetreFermer('recitDeVoyage');
    expect(banc.getState().scene?.id).toBe('lieu-b-scene');
    // reprise : nouveau segment, nouveau recap
    const wm = banc.getState().worldMap!;
    banc.setState({ worldMap: { ...wm, routes: wm.routes.map((x) => ({ ...x, perils: [] })) } });
    banc.getState().reprendreLeVoyage();
    sleepThroughHalt(); // budget du jour épuisé (LDB 51 l.195) : halte, puis la route au matin
    r = banc.getState().travelRecap!;
    expect(r.status).toBe('arrived');
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
  });

  it('surcharge EN ROUTE (le groupe se charge à la halte) : le refus `surcharge` au journal, recap « stalled »', () => {
    setup(map({ km: 30 }));
    banc.getState().partirEnVoyage('r1', 'pied');
    expect(banc.getState().pendingRest?.phase).toBe('setup');
    // Huit hallebardes (Enc 3) : 24 > 3 × (BF 3 + BE 4) — immobilisé (LDB 61 l.40).
    const h = banc.getState().party[0];
    const hallebardes = Array.from({ length: 8 }, (_, i): ItemInstance => ({ ...itemFromTrappingById('hallebarde', idsDeTest)!, uid: `hb${i}`, enc: 3 }));
    banc.setState({ party: [{ ...h, items: [...(h.items ?? []), ...hallebardes] }] });
    const avant = banc.getState().journal.length;
    sleepThroughHalt();
    expect(banc.getState().journal.slice(avant).filter((e) => e.sorte === 'refus'), 'l’arrêt dit son refus typé (#6719)').toEqual([{ sorte: 'refus', raison: { motif: 'surcharge' } }]);
    expect(banc.getState().travelRecap?.status).toBe('stalled');
    expect(banc.getState().travelPlan?.interrupted).toBe(true);
  });
});

describe('refus de départ (#3059) — `partirEnVoyage` refuse en le disant', () => {
  it('vitesse nulle au départ : aucun voyage, aucun recap, le refus au journal', () => {
    setup(map({ speed: { pied: 0 } }));
    banc.getState().partirEnVoyage('r1', 'pied');
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(st.travelRecap).toBeNull();
    expect(st.refus?.raison).toEqual({ motif: 'groupeTropCharge' });
  });

  it('un membre que son sac immobilise : le refus le nomme, ce qu’il porte et ce qu’il peut porter', () => {
    setup(map({}));
    const [h] = banc.getState().party;
    banc.setState({ party: [{ ...h, items: Array.from({ length: 40 }, () => itemFromTrappingById('hallebarde', idsDeTest)!) }] });
    banc.getState().partirEnVoyage('r1', 'pied');
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(st.refus?.raison).toEqual({ motif: 'membresTropCharges', membres: [{ qui: nomDe(h), porte: itemsEncumbrance(st.party[0].items!), max: maxEncumbrance(h) }] });
  });

  it('bourse insuffisante : rien débité, le refus de la bourse dit le prix', () => {
    setup(map({ km: 600, modes: ['diligence'] }));
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'interieur' });
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(toBrass(partyMoneyTotal(() => st))).toBe(60);
    expect(st.refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout: { gold: 5, silver: 0, brass: 0 } });
  });

  it('offre absente (véhicule sans tarif) : aucun voyage, le refus au journal', () => {
    setup(map({ modes: ['charrette'], speed: { charrette: 4 } }));
    banc.getState().partirEnVoyage('r1', 'charrette');
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(st.scene?.id).toBe('lieu-a-scene');
    expect(st.refus?.raison).toEqual({ motif: 'passageSansTarif' });
  });
});

describe('le trajet hors-piste (`MapRoute.horsPiste`), MyEdO/game#5702', () => {
  /** Le plan et les trajets de la carte `carte` vus du lieu de départ `pa`. */
  const vu = (carte: WorldMap) => {
    setup(carte);
    const st = banc.getState();
    const ici = placeById(st.worldMap!, lieuDeTest('pa'))!;
    const trajets = trajetsDepuis(st, st.worldMap!, ici);
    return { dessinees: planDepuis(st, st.worldMap!, ici, ECRAN_DE_LA_CARTE_DU_MONDE, null).routes.map((r) => r.route), offerts: trajets.map((tr) => tr.route) };
  };
  /** La durée en minutes du trajet `r1` à pied depuis `pa`, sur la carte `carte`. */
  const duree = (carte: WorldMap) => {
    setup(carte);
    const st = banc.getState();
    return devisDeTrajet(st, 'groupe', st.worldMap!.routes[0], lieuDeTest('pa'), 'pied').plan!.travelMinutes;
  };

  it('n’est pas tracé sur le plan de la carte, mais reste offert parmi les trajets', () => {
    const points = [{ x: 45, y: 45 }];
    expect(vu(map({ points }))).toEqual({ dessinees: ['r1'], offerts: ['r1'] });
    expect(vu(map({ points, horsPiste: true }))).toEqual({ dessinees: [], offerts: ['r1'] });
  });

  it('dure ce que dure le même trajet sur route, divisé par le facteur hors-piste de la carte (défaut maison)', () => {
    const surRoute = duree(map());
    expect(duree(map({ horsPiste: true }))).toBeCloseTo(surRoute / TRAVEL_DEFAULTS.offRoadSpeedFactor);
    expect(duree({ ...map({ horsPiste: true }), params: { offRoadSpeedFactor: 0.25 } })).toBeCloseTo(surRoute / 0.25);
  });
});

describe('rations des nuits en route — les haltes consomment (LDB 66 l.20)', () => {
  const dixRations = () => Array.from({ length: 10 }, (_, i) => ration(`r${i}`));
  const nuitsConsommees = (h: Combatant): number => {
    setup(map({ km: 90 }), [h]);
    const st = banc.getState();
    const devis = devisDeTrajet(st, 'groupe', st.worldMap!.routes[0], lieuDeTest('pa'), 'pied');
    expect(devis.plan?.days).toBe(4); // 24 + 24 + 24 + 18 km : trois nuits en route
    banc.getState().partirEnVoyage('r1', 'pied');
    let garde = 0;
    while (banc.getState().pendingRest && garde++ < 10) sleepThroughHalt();
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
    return 10 - rationCount(banc.getState().party[0]);
  };

  it('le départ dit les jours de vivres du groupe, partagés, quand ils ne couvrent pas la route (MyEdO/game#7288)', () => {
    /** Les jours de route et de vivres du trajet `r1` à pied, pour les héros `party`. */
    const vus = (party: Combatant[], route: Partial<MapRouteTrace> = {}) => {
      setup(map({ km: 90, ...route }), party);
      const st = banc.getState();
      const [{ jours, vivres }] = trajetsDepuis(st, st.worldMap!, placeById(st.worldMap!, lieuDeTest('pa'))!)[0].modes;
      return { jours, vivres };
    };
    const sac = (n: number) => dixRations().slice(0, n);
    expect(vus([hero({ items: sac(1) }), hero({ id: 'h2', items: sac(6) })]), 'sept rations pour deux, quatre jours').toEqual({ jours: 4, vivres: 3 });
    expect(vus([hero({ items: sac(4) })]), 'quatre rations suffisent').toEqual({ jours: 4, vivres: null });
    expect(vus([hero({ items: sac(6), traits: [{ id: 'ogre' }] })]), 'ADE II 12 l.106').toEqual({ jours: 4, vivres: 3 });
    expect(vus([hero({ items: sac(2), talents: [{ talentId: 'brouet', times: 1 }] })]), 'LDB 10 l.137').toEqual({ jours: 4, vivres: null });
    expect(vus([hero({ items: [] })], { inns: true }), 'une route à auberges').toEqual({ jours: 4, vivres: null });
    expect(vus([hero({ items: [] }), hero({ id: 'h2', activeEffects: [{ label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: {} }] })]), 'Lustria 88 l.68').toEqual({ jours: 4, vivres: null });
  });

  it('Ogre (ADE II 12 l.106) : 3 nuits × 2 = 6 rations', () => {
    expect(nuitsConsommees(hero({ items: dixRations(), traits: [{ id: 'ogre' }] }))).toBe(6);
  });

  it('Brouet (LDB 10 l.137) : 3 nuits à demi-ration = 2 rations', () => {
    expect(nuitsConsommees(hero({ items: dixRations(), talents: [{ talentId: 'brouet', times: 1 }] }))).toBe(2);
  });
});
