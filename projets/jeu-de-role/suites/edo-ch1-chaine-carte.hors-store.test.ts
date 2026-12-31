/**
 * Chapitre 1 de jeu (EDO 06-28) sur le paquet RÉEL : gating de la carte (anti-spoiler), sens unique de
 * la chaîne (anti-backtracking), et producteurs des drapeaux que la carte et la clôture lisent.
 * Aucune donnée de fixture — la campagne committée est le sujet.
 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { idsDeTest, type ConditionCtx } from '../../../src/noyau/moteur.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { creerPartie } from '../../../src/noyau/partie';
import { tousLesHerosDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { routesEtat, routesFrom, visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { reachableCells } from '../../../src/noyau/mapQC';
import { aPorteeDe } from '../../../src/noyau/monde/exploreNav';
import { startOf } from '../../../src/noyau/monde/scene';
import { tableTotale } from '../../../src/lib/tableTotale';
import { diligenceCampaign } from '../campagnes';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { verserEnBourse } from '../../../src/noyau/bourse.testkit';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from '../../../src/noyau/compagnies';

let banc: Banc;
// Le groupe qui part : un pré-tiré (un groupe vide ne se lance pas, `refusDeLancer`).
beforeEach(() => { banc = ouvrirLeBanc({ etat: { party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) } }); });

/** La voiture attelée (EDO 10 l.9), le groupe attend Hultz et part (EDO 10 l.58), l'entretien d'une nuit sans sommeil lu. */
const attendreEtPartir = (): void => { for (const id of ['attendre', 'partir']) banc.getState().fenetreChoisir('dialogue', 'reponse', id); draineCascade(banc.getState); };
const atteler = (): void => banc.setState((s) => ({ dialogue: null, flags: { ...s.flags, 'edo-ch1-attele': true } }));
/** Désigne le sosie (EDO 16 l.17) puis ferme chaque document remis (EDO 16 l.19-21), comme le joueur : la suite du
 *  geste se joue après. */
const lireLesDocuments = (): void => {
  if (banc.getState().pendingDesignationHeros) banc.getState().fenetreChoisir('designationHeros', 'heros', banc.getState().party[0].id);
  while (banc.getState().document) banc.getState().fenetreFermer('document');
};

const paquet = paquetDuJeu(diligenceCampaign);
const map = paquet.worldMap!;
const DEPART = 'edo-ch1-depart';
const CORPS = 'edo-ch1-corps-kastor-fouille';
const CONVOI = 'edo-ch2-convoi';
const CLOS = 'edo-ch1-clos';
/** Ordre AVAL de la chaîne : `EDO 10 l.92`, `EDO 14 l.5`, `EDO 16 l.104`. */
const AVAL = ['la-diligence', 'croisee-des-chemins', 'route-principale', 'auberge-des-sept-rayons', 'altdorf'];
const T1 = 'route-la-diligence-croisee';
const T1B = 'route-croisee-route-principale';
const T2 = 'route-route-principale-sept-rayons';
const T3 = 'route-sept-rayons-altdorf';
const PORTE_DU_LOUP = 'altdorf-porte-du-loup';

const ctx = (...flags: string[]): ConditionCtx => ({ flags: tableTotale(flags, () => true), gameTime: 0 });
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);
const etat = (placeId: string, c?: ConditionCtx) => routesEtat(map, lieuDeTest(placeId), c).map((e) => [e.route.id, e.ouverte]);
const refus = (placeId: string, c: ConditionCtx) => routesEtat(map, lieuDeTest(placeId), c).map((e) => e.route.refus?.texte);
const REFUS_T1 = 'La diligence attend dans la remise : montez à bord pour prendre la route.';
const REFUS_T2 = 'La diligence renversée barre la route. Rien ne passera avant qu’elle soit remise sur ses roues.';

describe('carte du ch.1 — anti-spoiler, état de drapeaux par état de drapeaux', () => {
  // EDO 07 l.7
  it('aucun drapeau : le relais, la croisée et la route principale existent, le tronçon 1 est OFFERT fermé, avec sa raison', () => {
    expect(ids(visiblePlaces(map, ctx()))).toEqual(['la-diligence', 'croisee-des-chemins', 'route-principale']);
    expect(ids(routesFrom(map, lieuDeTest('la-diligence'), ctx()))).toEqual([]);
    expect(etat('la-diligence', ctx())).toEqual([[T1, false]]);
    expect(refus('la-diligence', ctx())).toEqual([REFUS_T1]);
  });

  it(`\`${DEPART}\` : les lieux aval paraissent, seul le premier tronçon s'ouvre`, () => {
    const c = ctx(DEPART);
    expect(ids(visiblePlaces(map, c))).toEqual(AVAL);
    expect(ids(routesFrom(map, lieuDeTest('la-diligence'), c))).toEqual([T1]);
    expect(ids(routesFrom(map, lieuDeTest('route-principale'), c))).toEqual([]);
    expect(ids(routesFrom(map, lieuDeTest('auberge-des-sept-rayons'), c))).toEqual([T3]);
    expect(ids(routesFrom(map, lieuDeTest('altdorf'), c))).toEqual([]);
  });

  it(`\`${DEPART}\` sans \`${CONVOI}\` : le tronçon 2 est OFFERT fermé avec sa raison, pas caché en silence`, () => {
    const c = ctx(DEPART);
    expect(etat('route-principale', c)).toEqual([[T2, false]]);
    expect(refus('route-principale', c)).toEqual([REFUS_T2]);
  });

  it(`\`${DEPART}\` + \`${CONVOI}\` : le tronçon 2 s'ouvre`, () => {
    const c = ctx(DEPART, CONVOI);
    expect(ids(visiblePlaces(map, c))).toEqual(AVAL);
    expect(ids(routesFrom(map, lieuDeTest('la-diligence'), c))).toEqual([T1]);
    expect(ids(routesFrom(map, lieuDeTest('route-principale'), c))).toEqual([T2]);
    expect(ids(routesFrom(map, lieuDeTest('auberge-des-sept-rayons'), c))).toEqual([T3]);
    expect(ids(routesFrom(map, lieuDeTest('altdorf'), c))).toEqual([]);
  });
});

describe('carte du ch.1 — sens unique : aucune route ne remonte vers l’amont', () => {
  it('chaque route part de son amont (`from`) vers le lieu SUIVANT de la chaîne', () => {
    expect(map.routes.map((r) => [r.id, r.from?.id, AVAL.indexOf(r.b.id) - AVAL.indexOf(r.a.id)]))
      .toEqual([[T1, 'la-diligence', 1], [T1B, 'croisee-des-chemins', 1], [T2, 'route-principale', 1], [T3, 'auberge-des-sept-rayons', 1]]);
  });

  it('depuis chaque lieu aval, la vue n’offre (même fermée) que la route vers l’aval', () => {
    // `ctx` absent : AUCUN gating, toutes les routes reliées et initiables sont rendues — seul le sens filtre.
    expect(etat('croisee-des-chemins')).toEqual([[T1B, true]]);
    expect(etat('route-principale')).toEqual([[T2, true]]);
    expect(etat('auberge-des-sept-rayons')).toEqual([[T3, true]]);
    expect(etat('altdorf')).toEqual([]);
  });
});

describe(`ch.1 — la clôture se lit sur \`${CLOS}\`, posé à l'entrée d'Altdorf`, () => {
  const get = () => banc.getState();

  it('le `when` de la clôture est le drapeau du producteur', () => {
    expect(paquet.narratif?.clotures.map((c) => c.when)).toEqual([{ kind: 'flag', expr: CLOS }]);
  });

  it('du relais à la porte du Loup, les gestes du groupe posent les drapeaux et la clôture solde les deux objectifs', () => {
    const objectifs = () => get().objectives.map((o) => o.id);
    expect(poserLaCampagne(banc.getState, campagneDuJeu(diligenceCampaign), paquet.scenes[0].id)).toBeNull();
    banc.getState().fenetreValider('ouverture');
    expect(get().scene?.id).toBe('la-diligence');

    poserLeGroupe(banc.getState, banc.setState, { x: 25, y: 9 });
    expect(objectifs()).toEqual(['edo-ch1-place-a-bord']);

    atteler();
    poserLeGroupe(banc.getState, banc.setState, { x: 23, y: 30 });
    expect(get().flags[DEPART], 'marcher près de la diligence ne fait pas monter à bord').toBeFalsy();

    banc.getState().jouerAction('diligence-cour-diligence', 'monter-a-bord');
    attendreEtPartir();
    expect(get().flags[DEPART]).toBe(true);
    expect(get().worldMapOpen).toBe(true);
    expect(objectifs()).toEqual(['edo-ch1-route']);
    banc.getState().fenetreFermer('carteDuMonde');

    const drapeauxAvantVirage = { ...get().flags };
    banc.getState().quitterLaScene('route-principale-virage');
    poserLeGroupe(banc.getState, banc.setState, { x: 36, y: 3 });
    expect(get().flags, 'l’arrivée au virage ne pose que sa marque `once`')
      .toEqual({ ...drapeauxAvantVirage, '__trigger_edo-ch2-sang-sur-la-route': true });
    expect(get().dialogue?.dialogue.id).toBe('edo-ch2-sang');
    banc.setState({ dialogue: null });
    banc.getState().jouerAction('cadavre-kastor-lieberung', 'fouiller');
    lireLesDocuments();
    expect(get().flags[CORPS]).toBe(true);
    expect(get().dialogue?.dialogue.id).toBe('edo-ch2-visage');
    banc.setState({ dialogue: null });
    expect(objectifs()).toEqual(['edo-ch1-route']);

    banc.setState(avecLaPosition(banc.getState(), { lieu: lieuDeTest('auberge-des-sept-rayons') }));
    verserEnBourse(get, banc.setState, get().party[0].id, { gold: 1, silver: 0, brass: 0 });
    get().partirEnVoyage(T3, 'diligence', { classeId: 'exterieur' });
    draineCascade(get);
    expect(get().pendingRest?.travelHalt).toBe(true);
    get().fenetreChoisir('repos', 'couchage', 'dehors', get().party[0].id);
    get().fenetreChoisir('repos', 'pitance', 'rien', get().party[0].id);
    get().fenetreValider('repos');
    expect(get().pendingRest).toBeNull();
    draineCascade(get);
    banc.reprendreTout();
    draineCascade(get);
    expect(get().travelPlan).toBeNull();
    expect(positionDuGroupe(get())?.lieu).toBe('altdorf');
    if (get().travelRecap) get().fenetreFermer('recitDeVoyage');
    expect(get().lieuOuvert).toBe(true);
    expect(get().flags[CLOS]).toBeFalsy();

    // Entrer dans le lieu est un verbe de la partie : la clôture se relit à sa fin (`relireLesConditionsDEtat`).
    const partie = creerPartie(get(), ENTREES_DU_BANC);
    try {
      partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      const s = partie.etat();
      expect(s.scene).toMatchObject({ id: PORTE_DU_LOUP, label: 'Altdorf — la porte du Loup' });
      expect(s.flags[CLOS]).toBe(true);
      expect(s.pendingChapterRecap?.titre).toBe(paquet.narratif!.clotures[0].titre);
      expect(s.pendingChapterRecap?.objectifs)
        .toEqual(['Trouver une place à bord d’une diligence pour Altdorf.', 'Rejoindre Altdorf par la grand-route.'].map((texte) => ({ texte })));
    } finally {
      partie.fermer();
    }
  });
});

/**
 * Producteurs JOUÉS au store, chacun sur des cases ATTEIGNABLES à pied depuis l'arrivée du groupe
 * (`reachableCells`, hors des murs) : le GESTE authoré d'un décor se joue depuis l'un de ses abords
 * (`aPorteeDe`, la portée de `jouerAction`), le rect d'un déclencheur se franchit d'un pas.
 */
describe('ch.1 — chaque producteur se joue au geste ou au pas du groupe, sur des cases atteignables', () => {
  const get = () => banc.getState();
  beforeEach(() => {
    expect(poserLaCampagne(banc.getState, campagneDuJeu(diligenceCampaign), paquet.scenes[0].id)).toBeNull();
    banc.getState().fenetreValider('ouverture');
  });
  const entrer = (id: string) => {
    if (get().scene?.id !== id) banc.getState().quitterLaScene(id);
    const scene = get().scene!;
    expect(scene.id).toBe(id);
    return scene;
  };

  const GESTES = [
    { scene: 'la-diligence', entite: 'diligence-cour-diligence', action: 'monter-a-bord', flag: DEPART, avant: atteler, suite: attendreEtPartir },
    { scene: 'route-principale-virage', entite: 'cadavre-kastor-lieberung', action: 'fouiller', flag: CORPS, avant: () => banc.setState({ dialogue: null }), suite: lireLesDocuments },
  ];

  for (const p of GESTES)
    it(`${p.scene} › ${p.entite} › ${p.action} pose \`${p.flag}\``, () => {
      const scene = entrer(p.scene);
      const ent = scene.entities.find((e) => e.id === p.entite);
      expect(ent, `entité « ${p.entite} » absente de ${p.scene}`).toBeTruthy();
      expect(ent!.usable?.actions?.map((a) => a.id), `« ${p.entite} » ne porte pas le geste « ${p.action} »`).toContain(p.action);

      const depart = startOf(scene)!;
      expect(aPorteeDe(null, depart, ent!), `l'arrivée (${depart.x},${depart.y}) ne doit pas être à portée de « ${p.entite} »`).toBe(false);
      const atteint = reachableCells(scene, depart);
      const abords = [...atteint].map((k) => k.split(',').map(Number)).filter(([x, y, z]) => aPorteeDe(null, { x, y, z }, ent!));
      expect(abords.length, `aucun abord de « ${p.entite} » atteignable depuis l'arrivée`).toBeGreaterThan(0);

      expect(get().flags[p.flag]).toBeFalsy();
      banc.getState().jouerAction(p.entite, p.action);
      expect(get().flags[p.flag], 'le geste joué hors de portée ne pose rien').toBeFalsy();
      const [x, y] = abords[0];
      poserLeGroupe(banc.getState, banc.setState, { x, y });
      expect(get().flags[p.flag], 'le pas seul ne pose rien').toBeFalsy();
      p.avant();
      banc.getState().jouerAction(p.entite, p.action);
      p.suite();
      expect(get().flags[p.flag]).toBe(true);
    });

  const PAS = [{ scene: PORTE_DU_LOUP, trigger: 'edo-ch1-entree-altdorf', flag: CLOS, arriveeDedans: true }];

  for (const p of PAS)
    it(`${p.scene} › ${p.trigger} pose \`${p.flag}\``, () => {
      const scene = entrer(p.scene);
      const trig = scene.triggers.find((t) => t.id === p.trigger);
      expect(trig, `déclencheur « ${p.trigger} » absent de ${p.scene}`).toBeTruthy();
      expect(trig!.once).toBe(true);

      const depart = startOf(scene)!;
      const atteint = reachableCells(scene, depart);
      const cases: string[] = [];
      for (let y = trig!.rect.y; y < trig!.rect.y + trig!.rect.h; y++)
        for (let x = trig!.rect.x; x < trig!.rect.x + trig!.rect.w; x++) cases.push(`${x},${y},0`);
      expect(cases.filter((k) => !atteint.has(k)), `case(s) du rect ${JSON.stringify(trig!.rect)} inatteignable(s)`).toEqual([]);
      const dedans = cases.includes(`${depart.x},${depart.y},0`);
      expect(dedans, `l'arrivée (${depart.x},${depart.y}) ${p.arriveeDedans ? 'doit' : 'ne doit pas'} être dans le rect`)
        .toBe(p.arriveeDedans);

      expect(get().flags[p.flag]).toBeFalsy();
      const [x, y] = cases[0].split(',').map(Number);
      poserLeGroupe(banc.getState, banc.setState, { x, y });
      expect(get().flags[p.flag]).toBe(true);
    });
});
