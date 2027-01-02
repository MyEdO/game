/**
 * LES ÉVÉNEMENTS DU NOYAU LUS PAR LA SEULE SURFACE (#4830, #4848) : un hôte anime un coup par `ChargeDAttaque`, et
 * reçoit chaque Test jeté (`TestJete`), dans l'ordre des jets, avec ce qu'il teste ; la Compétence d'un Test
 * d'incantation se lit aussi dans sa ligne de jet (`JetEnVue`), le sort en contexte. L'hôte n'importe que `./index`.
 */
import { type Evenement } from './partie/appels';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import {
  creerPartie,
  etatInitialDuJeu,
  jetsEnVue,
  type ChargeDAttaque,
  type EntreesDeLaPartie,
  type Jeton,
  type ResultatDeLAppel,
  type TestJete,
} from './index';
import { auContact, heroDuDuel } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { groupeDeScenario, herosDeScenario, tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { poserLEtat } from '../engine/poseDesEtats';
import { projeterLesEtats } from '../engine/conditions';
import { SANS_DEROUTE, surUnBancHorsTest } from './banc.testkit';
import { composerLeJeu } from '../hote/catalogue';
import { createHero } from '../engine/character';
import { poserLElan } from '../engine/elan';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { naitreDOffice } from './cascade.testkit';
import { estJete } from '../engine/tests';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque } from './attaque.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { incantationEnCours } from './etapeDIncantation';
import { armerLeCarreau, repondantDuContreSort } from './contre-sort.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: SANS_DEROUTE }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };

/** Les Tests qu'un appel a jetés, dans l'ordre. */
const testsJetes = (r: ResultatDeLAppel): TestJete[] =>
  r.evenements.flatMap((e: Evenement) => (e.type === 'emis' && e.evt === 'test_jete' ? [e.payload] : []));

/** Le combat de `heroDuDuel` contre les mutants de `testScene`, son premier round ouvert, le héros et le premier
 *  ennemi au contact, le tour au héros ; la partie s'ouvre sur `entrees`. */
function duel(entrees: EntreesDeLaPartie) {
  const ouverture = creerPartie(etatInitialDuJeu(), entrees);
  ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
  naitreDOffice(() => ouverture.etat());
  ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
  const garde = ouverture.etat();
  ouverture.fermer();
  const { H, E, patch } = auContact(garde);
  return { H, E, partie: creerPartie({ ...garde, ...patch }, entrees) };
}

describe('événements du noyau — lus par la seule surface', () => {
  it('un Test de Calme de scène : son porteur, sa Compétence et son issue, à son jet', () => {
    const scene = { ...emptyScene('epreuve', 4, 4), id: 'epreuve' };
    scene.entities.push({
      id: 'autel', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Autel',
      usable: { actions: [{ id: 'contempler', label: 'Contempler', flow: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } }] },
    } as never);
    const heros = tousLesHerosDeScenario(idsDeTest).slice(0, 1).map((h) => ({ ...h, pos: { x: 0, y: 0 } }));
    const partie = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: heros, scene }, ENTREES);
    try {
      expect(testsJetes(partie.envoyer({ type: 'jouerAction', args: ['autel', 'contempler'] })), 'ouvrir la fenêtre ne jette rien').toEqual([]);
      const jetes = testsJetes(partie.envoyer({ type: 'jetLancer', args: ['cascade', idDuTest(partie.etat())] }));
      const pose = testOuvert(partie.etat())!;
      expect(jetes).toEqual([{ porteur: heros[0].id, reference: { genre: 'competence', id: 'calme' }, issue: { roll: pose.roll, cible: pose.target, dr: pose.sl, reussi: pose.success } }]);
      expect(JSON.parse(JSON.stringify(jetes)), 'le Test jeté traverse le JSON sans perte').toStrictEqual(jetes);
      expect(testsJetes(partie.envoyer({ type: 'jetValider', args: ['cascade'] })), 'valider ne rejette rien').toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it('un Test d’incantation : sa ligne nomme Langue (Magick), le sort en contexte', () => {
    const sorcier = { ...herosDeScenario(idsDeTest, 'sorcier'), pos: { x: 1, y: 1 }, spells: ['arme-aethyrique'] };
    const scene = { ...emptyScene('cabinet', 4, 4), id: 'cabinet' };
    const partie = creerPartie({ ...etatInitialDuJeu(), party: [sorcier], scene }, ENTREES);
    try {
      partie.envoyer({ type: 'incanterLeSort', args: [sorcier.id, 'arme-aethyrique', sorcier.id] });
      const jetes = testsJetes(partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLIncantation(partie.etat())] }));
      expect(jetes).toMatchObject([{ porteur: sorcier.id, reference: { genre: 'competence', id: 'langue', spec: 'magick' } }]);
      const [jet] = jetsEnVue(partie.etat());
      expect(jet.flux).toBe('cascade');
      expect(jet.lignes[0]).toMatchObject({
        qui: sorcier.id, etat: 'revele', reference: { genre: 'competence', id: 'langue', spec: 'magick' }, sort: { genre: 'sort', id: 'arme-aethyrique' },
      });
    } finally {
      partie.fermer();
    }
  });

  it('une attaque au corps à corps : le coup s’anime par sa charge', () => {
    const { H, E, partie } = duel(ENTREES);
    try {
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(partie.etat())] });
      partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 11, idDeLAttaque(partie.etat())] });
      const appel = partie.envoyer({ type: 'jetValider', args: ['cascade'] });
      const coups = appel.evenements.flatMap((e): ChargeDAttaque[] => (e.type === 'emis' && e.evt === 'anim_attack' ? [e.payload] : []));
      expect(coups).toMatchObject([{ kind: 'melee', from: H.id, to: E.id }]);
    } finally {
      partie.fermer();
    }
  });

  it('une attaque ratée relancée par la Chance : le nouveau jet se dit relancé', () => {
    const { H, E, partie } = duel(ENTREES);
    try {
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(partie.etat())] });
      const impose = testsJetes(partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 96, idDeLAttaque(partie.etat())] }));
      expect(impose, 'le dé imposé est un jet neuf, non relancé').toMatchObject([{ porteur: H.id, issue: { roll: 96, reussi: false } }]);
      expect(impose[0].relance).toBeUndefined();
      const defense = attaqueEnCours(partie.etat())!.result!.defenderDetail;
      expect(defense, 'prémisse : l’ennemi a opposé sa défense').toBeDefined();
      const relance = testsJetes(partie.envoyer({ type: 'jetRelancer', args: ['cascade', idDeLAttaque(partie.etat())] }));
      expect(relance.map(({ issue: _issue, ...jet }) => jet), 'le seul jet de l’attaquant').toEqual([
        { porteur: H.id, reference: impose[0].reference, relance: true },
      ]);
      const { attackerRoll, attackerDetail, defenderDetail } = attaqueEnCours(partie.etat())!.result!;
      expect(relance[0].issue.roll).toBe(attackerRoll);
      expect(attackerDetail!.target, 'la cible du jet posé').toBe(impose[0].issue.cible);
      expect(defenderDetail, 'la défense posée').toEqual(defense);
    } finally {
      partie.fermer();
    }
  });

  it('en cadence auto : chaque coup porté suit le jet de son attaquant, sorti une fois, avec sa Compétence', () => {
    const partie = creerPartie(etatInitialDuJeu(), { ...ENTREES, cadence: 'auto', desFixes: false });
    try {
      const file: Jeton[] = [];
      const appels: ResultatDeLAppel[] = [];
      const suivre = (r: ResultatDeLAppel) => {
        appels.push(r);
        file.push(...r.evenements.flatMap((e) => (e.type === 'programme' ? [e.jeton] : [])));
      };
      suivre(partie.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' }));
      suivre(partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] }));
      for (let pas = 0; file.length && pas < 5000 && !partie.etat().battle?.over; pas++) suivre(partie.reprendre(file.shift()!));
      let coups = 0;
      let depuisLeCoup: TestJete[] = [];
      for (const e of appels.flatMap((r) => r.evenements)) {
        if (e.type !== 'emis') continue;
        if (e.evt === 'test_jete') depuisLeCoup.push(e.payload);
        if (e.evt !== 'anim_attack' || e.payload.kind !== 'melee') continue;
        const { from, result } = e.payload;
        const sien = depuisLeCoup.filter((j) => j.porteur === from && j.reference.genre === 'competence' && j.issue.roll === result.attackerRoll);
        expect(sien, `le coup de ${from} (dé ${result.attackerRoll}) suit un seul jet de son attaquant`).toHaveLength(1);
        coups++;
        depuisLeCoup = [];
      }
      expect(coups, 'aucun coup porté au corps à corps').toBeGreaterThan(0);
    } finally {
      partie.fermer();
    }
  });

  it('un coup ennemi à défendre : son jet figé sort à la défense, avant elle', () => {
    const { H, E, partie } = duel(ENTREES);
    try {
      const file: Jeton[] = [];
      const jetes: TestJete[] = [];
      const suivre = (r: ResultatDeLAppel) => {
        jetes.push(...testsJetes(r));
        file.push(...r.evenements.flatMap((e) => (e.type === 'programme' ? [e.jeton] : [])));
      };
      const round = partie.etat().battle!.round;
      suivre(partie.envoyer({ type: 'terminerLeTour', args: [] }));
      if (partie.etat().battle!.round === round) suivre(partie.envoyer({ type: 'terminerLeTour', args: [] }));
      suivre(partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] }));
      for (let pas = 0; file.length && pas < 200 && !defenseEnCours(partie.etat()); pas++) suivre(partie.reprendre(file.shift()!));
      const pd = defenseEnCours(partie.etat());
      expect(pd?.attackerId, 'l’ennemi n’a pas attaqué le héros').toBe(E.id);
      expect(jetes.filter((j) => j.porteur === E.id && j.reference.genre === 'competence'), 'le coup figé ne sort pas avant la défense').toEqual([]);
      const defense = testsJetes(partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLaDefense(partie.etat())] }));
      expect(defense).toMatchObject([{ porteur: E.id, issue: { roll: pd!.atk.roll } }, { porteur: H.id }]);
    } finally {
      partie.fermer();
    }
  });

  it('une partie rouverte pendant une défense figée : le coup figé sort à la défense, avant elle', () => {
    const { H, E, partie } = duel(ENTREES);
    let rouverte = partie;
    try {
      const file: Jeton[] = [];
      const suivre = (r: ResultatDeLAppel) => file.push(...r.evenements.flatMap((e) => (e.type === 'programme' ? [e.jeton] : [])));
      const round = partie.etat().battle!.round;
      suivre(partie.envoyer({ type: 'terminerLeTour', args: [] }));
      if (partie.etat().battle!.round === round) suivre(partie.envoyer({ type: 'terminerLeTour', args: [] }));
      suivre(partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] }));
      for (let pas = 0; file.length && pas < 200 && !defenseEnCours(partie.etat()); pas++) suivre(partie.reprendre(file.shift()!));
      const garde = partie.etat();
      expect(defenseEnCours(garde)?.attackerId, 'l’ennemi n’a pas attaqué le héros').toBe(E.id);
      partie.fermer();
      rouverte = creerPartie(garde, ENTREES);
      const defense = testsJetes(rouverte.envoyer({ type: 'jetLancer', args: ['cascade', idDeLaDefense(rouverte.etat())] }));
      expect(defense).toMatchObject([{ porteur: E.id, issue: { roll: defenseEnCours(garde)!.atk.roll } }, { porteur: H.id }]);
    } finally {
      rouverte.fermer();
    }
  });

  it.each([
    { geste: 'jetRelancer', origine: { relance: true } },
    { geste: 'jetForcerLaReussite', origine: { forcee: true } },
  ] as const)('une partie rouverte sur une incantation masquée, née de $geste : le jet révélé dit son origine (MyEdO/game#4893)', ({ geste, origine }) => {
    const garde = surUnBancHorsTest((banc) => {
      const get = banc.getState;
      armerLeCarreau(banc, testScene(), () => herosDeScenario(idsDeTest, 'sorcier'));
      banc.setState({ net: { ...get().net, slots: [0, 1, 1, 0], gmSeat: 2 } });
      get().battle!.combatants.find((c) => c.id === incantationEnCours(get())!.casterId)!.resilience = 1;
      imposerLesD100(95, 30);
      jeterLIncantation(get());
      expect(appliquerLIntentionDUnSiege(get, 2, geste, ['cascade', idDeLIncantation(get())])).toBe('appliquee');
      return get();
    });
    const { casterId, result } = incantationEnCours(garde)!;
    const partie = creerPartie(garde, ENTREES);
    try {
      const jetes: TestJete[] = [];
      const declaration = () => { const p = partie.etat().pendingCascade!; return p.participants[p.cursor].id; };
      for (const intention of [
        () => ({ type: 'jetValider', args: ['cascade'], siege: 2 }),
        () => ({ type: 'jetRegler', args: ['cascade', 'choix', 'solo', declaration()], siege: 1 }),
        () => ({ type: 'jetValider', args: ['cascade'], siege: 1 }),
        () => ({ type: 'jetLancer', args: ['cascadeEnBande', repondantDuContreSort], siege: 1 }),
      ]) jetes.push(...testsJetes(partie.envoyer(intention() as Parameters<typeof partie.envoyer>[0])));
      expect(jetes.filter((j) => j.porteur === casterId)).toEqual([expect.objectContaining({ porteur: casterId, issue: expect.objectContaining({ roll: result!.roll }), ...origine })]);
    } finally {
      partie.fermer();
    }
  });

  it('une attaque sur une cible inconsciente : le jet de l’attaquant sort une fois, en réussite forcée', () => {
    const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
    ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
    naitreDOffice(() => ouverture.etat());
    ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
    const garde = ouverture.etat();
    ouverture.fermer();
    const { H, E, patch } = auContact(garde);
    poserLEtat(E, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    const partie = creerPartie({ ...garde, ...patch }, ENTREES);
    try {
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      const jetes = testsJetes(partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(partie.etat())] }));
      expect(jetes).toEqual([{
        porteur: H.id, reference: { genre: 'competence', id: 'corps-a-corps', spec: 'base' }, forcee: true,
        issue: { roll: attaqueEnCours(partie.etat())!.result!.attackerRoll, cible: expect.any(Number), dr: expect.any(Number), reussi: true },
      }]);
    } finally {
      partie.fermer();
    }
  });

  it('la Résilience puis le dé choisi : un seul jet forcé sort', () => {
    const scene = { ...emptyScene('epreuve', 4, 4), id: 'epreuve' };
    scene.entities.push({
      id: 'autel', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Autel',
      usable: { actions: [{ id: 'contempler', label: 'Contempler', flow: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } }] },
    } as never);
    const heros = tousLesHerosDeScenario(idsDeTest).slice(0, 1).map((h) => ({ ...h, pos: { x: 0, y: 0 } }));
    const partie = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: heros, scene }, ENTREES);
    try {
      partie.envoyer({ type: 'jouerAction', args: ['autel', 'contempler'] });
      const jetes = [
        ...testsJetes(partie.envoyer({ type: 'jetForcerLaReussite', args: ['cascade', idDuTest(partie.etat())] })),
        ...testsJetes(partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 5, idDuTest(partie.etat())] })),
        ...testsJetes(partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 3, idDuTest(partie.etat())] })),
      ];
      expect(testOuvert(partie.etat())?.roll, 'le dé choisi réécrit le jet forcé').toBe(3);
      expect(jetes).toMatchObject([{ porteur: heros[0].id, reference: { genre: 'competence', id: 'calme' }, forcee: true }]);
      expect(jetes).toHaveLength(1);
    } finally {
      partie.fermer();
    }
  });

  it.each([
    { geste: 'jetLancer', origine: {} },
    { geste: 'jetImposerLeResultat', origine: {} },
    { geste: 'jetRelancer', origine: { relance: true } },
    { geste: 'jetForcerLaReussite', origine: { forcee: true } },
  ] as const)('un Test combiné, au geste $geste : ses deux Tests sortent sur un seul dé, dans l’ordre, et sa fenêtre lit les deux (ADE II 28 l.46 ; LDB 12 l.206)', ({ geste, origine }) => {
    const party = groupeDeScenario(idsDeTest, ['soldat', 'chasseur']);
    const perHero = Object.fromEntries(party.map((h) => [h.id, { left: 3, revenueBrass: 0 }]));
    const prepa = surUnBancHorsTest((banc) => {
      banc.setState({ party, interlude: { semaines: 3, phase: 'activities', perHero } as never });
      banc.getState().amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3 });
      banc.getState().menerLActionDeBataille(party[0].id, 'reperage');
      return banc.getState();
    });
    const partie = creerPartie(prepa, ENTREES);
    try {
      const id = prepa.pendingCascade!.participants[0].id;
      if (geste !== 'jetLancer') partie.envoyer({ type: 'jetLancer', args: ['cascade', id] });
      if (geste === 'jetRelancer' || geste === 'jetForcerLaReussite') partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 99, id] });
      const jetes = testsJetes(partie.envoyer(geste === 'jetImposerLeResultat' ? { type: geste, args: ['cascade', 30, id] } : { type: geste, args: ['cascade', id] }));
      const roll = jetes[0]?.issue.roll;
      if (geste === 'jetImposerLeResultat') expect(roll).toBe(30);
      const chevaucher = { genre: 'competence', id: 'chevaucher' };
      const perception = { genre: 'competence', id: 'perception' };
      expect(jetes).toEqual([
        { porteur: party[0].id, reference: chevaucher, issue: expect.objectContaining({ roll }), ...origine },
        { porteur: party[0].id, reference: perception, issue: expect.objectContaining({ roll }), ...origine },
      ]);
      expect(jetsEnVue(partie.etat())[0].lignes, 'la ligne de chaque lecture, sur le même dé')
        .toMatchObject([{ reference: chevaucher, jet: { d100: roll } }, { reference: perception, jet: { d100: roll } }]);
    } finally {
      partie.fermer();
    }
  });

  it('la Focalisation forcée avant le jet : son Test sort, forcé', () => {
    const h = herosDeScenario(idsDeTest, 'sorcier');
    h.spells = ['arme-aethyrique'];
    h.skills = [...h.skills.filter((s) => s.id !== 'focalisation'), { id: 'focalisation', characteristic: 'force-mentale', advances: 10 }];
    const partie = creerPartie({ ...etatInitialDuJeu(), party: [h] }, ENTREES);
    try {
      expect(testsJetes(partie.envoyer({ type: 'focaliserLeSort', args: [h.id, 'arme-aethyrique'] })), 'l’ouverture ne jette rien').toEqual([]);
      const etape = partie.etat().pendingCascade!.participants.find((st) => st.kind === 'focalisation')!;
      const jetes = testsJetes(partie.envoyer({ type: 'jetForcerLaReussite', args: ['cascade', etape.id] }));
      expect(jetes).toEqual([expect.objectContaining({ porteur: h.id, reference: expect.objectContaining({ genre: 'competence', id: 'focalisation' }), forcee: true })]);
    } finally {
      partie.fermer();
    }
  });

  it('une manche de Cerevis contre un habitué : son jet tombe seul à l’ouverture, chaque Test combiné sur ses deux lectures (NADJ 61 l.9 ; LDB 12 l.206)', () => {
    const heros = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    const partie = creerPartie({ ...etatInitialDuJeu(), party: heros }, { ...ENTREES, catalogue: composerLeJeu({ regles: { 'jeux-de-taverne': true } }) });
    try {
      const pari = { genre: 'competence', id: 'pari' };
      const initiative = { genre: 'caracteristique', id: 'initiative' };
      const ouverture = testsJetes(partie.envoyer({ type: 'jouerALaTaverne', args: [heros[0].id, { gameId: 'cerevis', opponent: { nature: 'profil', id: 'humain' } }] }));
      const pc = partie.etat().pendingCascade!;
      const habitue = pc.participants[pc.cursor].participants!.find((r) => r.id !== heros[0].id)!;
      const roll = estJete(habitue.result) ? habitue.result.roll : undefined;
      expect(ouverture).toMatchObject([
        { porteur: habitue.id, reference: pari, issue: { roll } }, { porteur: habitue.id, reference: initiative, issue: { roll } },
      ]);
      const jetes = testsJetes(partie.envoyer({ type: 'jetLancer', args: ['cascadeEnBande', heros[0].id] }));
      expect(jetes).toMatchObject([
        { porteur: heros[0].id, reference: pari }, { porteur: heros[0].id, reference: initiative, issue: { roll: jetes[0].issue.roll } },
      ]);
    } finally {
      partie.fermer();
    }
  });

  it('une manche de Cerevis entre deux héros en cadence Auto : chaque rangée jette ses deux lectures sur son dé (NADJ 61 l.9 ; LDB 12 l.206)', () => {
    const heros = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
    const partie = creerPartie({ ...etatInitialDuJeu(), party: heros }, { ...ENTREES, cadence: 'auto', catalogue: composerLeJeu({ regles: { 'jeux-de-taverne': true } }) });
    try {
      const jetes = testsJetes(partie.envoyer({ type: 'jouerALaTaverne', args: [heros[0].id, { gameId: 'cerevis', opponent: { nature: 'heros', id: heros[1].id } }] }));
      const pari = { genre: 'competence', id: 'pari' };
      const initiative = { genre: 'caracteristique', id: 'initiative' };
      expect(jetes.slice(0, 4)).toMatchObject([
        { porteur: heros[0].id, reference: pari }, { porteur: heros[0].id, reference: initiative, issue: { roll: jetes[0].issue.roll } },
        { porteur: heros[1].id, reference: pari }, { porteur: heros[1].id, reference: initiative, issue: { roll: jetes[2].issue.roll } },
      ]);
    } finally {
      partie.fermer();
    }
  });

  it('« Tenez votre position » : le jet du PJ sort, puis celui de l’armée qui s’y oppose, chacun une fois, partie rouverte comprise', () => {
    const party = groupeDeScenario(idsDeTest, ['soldat', 'chasseur']);
    const perHero = Object.fromEntries(party.map((h) => [h.id, { left: 3, revenueBrass: 0 }]));
    const garde = surUnBancHorsTest((banc) => {
      banc.setState({ party, interlude: { semaines: 3, phase: 'activities', perHero } as never });
      banc.getState().amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3, situations: [['tenez-votre-position']] });
      banc.getState().engagerLaBataille();
      return banc.getState();
    });
    const partie = creerPartie({ ...garde, screen: 'massBattle' }, ENTREES);
    let rouverte = partie;
    try {
      partie.envoyer({ type: 'fenetreChoisir', args: ['batailleDeMasse', 'ajouterAuPoste', 'tenez-votre-position', party[0].id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['batailleDeMasse', 'scene', 'tenez-votre-position'] });
      const jeter = (p: typeof partie) => {
        const { participants, cursor } = p.etat().pendingCascade!;
        return testsJetes(p.envoyer({ type: 'jetLancer', args: ['cascade', participants[cursor].id] }));
      };
      expect(jeter(partie)).toMatchObject([{ porteur: party[0].id }]);
      partie.envoyer({ type: 'jetValider', args: ['cascade'] });
      const figee = partie.etat();
      const attendus = [{ porteur: null, reference: { genre: 'puissance' } }];
      const jetes = jeter(partie);
      expect(jetes).toMatchObject(attendus);
      expect(jetes).toHaveLength(1);
      partie.fermer();
      rouverte = creerPartie(figee, ENTREES);
      const jetesRouverte = jeter(rouverte);
      expect(jetesRouverte, 'une partie rouverte ne rejoue pas le jet du PJ').toMatchObject(attendus);
      expect(jetesRouverte).toHaveLength(1);
    } finally {
      rouverte.fermer();
    }
  });

  it('la défense d’un héros contre le Souffle d’une créature : une partie rouverte sur sa fenêtre sort le jet figé de la créature au jet du héros (LDB 85 l.322 ; LDB 12 l.160)', () => {
    const figee = surUnBancHorsTest((banc) => {
      const heros = [1, 2].map((seed) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${seed}`, seed }));
      banc.setState({ party: heros });
      banc.getState().lancerLaScene(testScene());
      naitreDOffice(banc.getState);
      banc.getState().lancerLeCombat('enc-mutants');
      banc.getState().fenetreValider('debutDuRound');
      const b = banc.getState().battle!;
      const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
      for (const e of autres) e.dead = true;
      E.traits = [{ id: 'souffle', value: 14, arg: 'feu' }]; poserLElan(E, 2); E.characteristics['capacite-de-tir'] = 85;
      E.pos = { x: 5, y: 5 };
      b.combatants.filter((c) => c.camp === 'groupe').forEach((h, i) => { projeterLesEtats(h, []); h.pos = { x: 5, y: 8 + i }; });
      banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: true } });
      aiCreatureFreeAttacks(banc.getState, E);
      return banc.getState();
    });
    const etape = figee.pendingCascade!.participants[0];
    const fige = etape.meta!.opposed!;
    const attendus = [
      { porteur: fige.attackerId, reference: { genre: 'competence', id: 'projectiles' }, issue: { roll: fige.aT.roll } },
      { porteur: etape.actorId },
    ];
    const rouverte = creerPartie(figee, ENTREES);
    try {
      expect(testsJetes(rouverte.envoyer({ type: 'jetLancer', args: ['cascade', etape.id] }))).toMatchObject(attendus);
    } finally {
      rouverte.fermer();
    }
  });

  it('un Contre-sort : le Test du lanceur et celui du contre-lanceur sortent une fois chacun, en Langue (Magick)', () => {
    const sorcier = { ...herosDeScenario(idsDeTest, 'sorcier'), spells: ['flechette'] };
    const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
    ouverture.lancer({ party: [sorcier], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
    naitreDOffice(() => ouverture.etat());
    ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
    const garde = ouverture.etat();
    ouverture.fermer();
    const { H, E, patch } = auContact(garde);
    E.skills = [...E.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }];
    const partie = creerPartie({ ...garde, ...patch }, ENTREES);
    try {
      partie.envoyer({ type: 'incanterLeSort', args: [H.id, 'flechette'] });
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      const magick = { genre: 'competence', id: 'langue', spec: 'magick' };
      const jetes = [
        ...testsJetes(partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLIncantation(partie.etat())] })),
        ...testsJetes(partie.envoyer({ type: 'jetValider', args: ['cascade'] })),
      ];
      expect(jetes.map(({ porteur, reference }) => ({ porteur, reference }))).toEqual([{ porteur: H.id, reference: magick }, { porteur: E.id, reference: magick }]);
    } finally {
      partie.fermer();
    }
  });
});
