/** La bataille rangée, ses Scènes de combat, ses Activités et son Rassemblement. */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { lancerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { bonus, effectiveChar } from '../engine/characteristics';
import { armyMight } from './chocDeBataille';
import { refusDuChoixNomme } from './choixDeFenetre';
import { fenetreDuJeu } from './combatAuto';
import { batailleEnVue } from './batailleEnVue';
import type { Combatant } from '../engine/types';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { poserLEtat } from '../engine/poseDesEtats';
import { blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { refusDeSoins } from './medicFlow';
import { pratiquer, activiteOuverte, issueDActivite } from './interlude.testkit';
import { buildScene } from './mapSpec';
import { fixtureText } from '../i18n/fixtureText';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { retenirLesParticipants } from './cascade.testkit';
import { candidatsDeLEtape, participantsDuJet } from './jetDeGroupe';
import { garanti } from '../lib/garanti';
import {
  A,
  aguerri,
  auRound,
  banc,
  C,
  choquer,
  comptes,
  derniereLigne,
  engager,
  etape,
  finir,
  groupeDeBataille,
  jeter,
  jeterAuDR,
  leftOf,
  mbState,
  meneurCapable,
  partyWithWarLore,
  poster,
  prep,
  rouvrirLeBanc,
  start,
} from './batailleRangee.testkit';

beforeEach(() => rouvrirLeBanc());
/** Retient les participants de l'étape courante (`retenirLesParticipants`). */
const retenir = (...ids: string[]) => retenirLesParticipants(banc.getState, ids);

describe('Duel (ADE II 29 l.116) — vraie Scène de combat + intervention', () => {
  it('solo (1 frappeur) : ennemi −20', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 3, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Général'), count: 1, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(armyMight(mbState().ennemi)).toBe(55 - 20);
    expect(mbState().imposed).not.toContain('charge');
  });

  it('intervention (≥ 2 frappeurs) : ennemi −10 + Scène de Charge enchaînée', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 4, hitters: ['h1', 'h2'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Général'), count: 1, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(armyMight(mbState().ennemi)).toBe(55 - 10);
    expect(mbState().imposed).toContain('charge');
  });

  it('DÉFAITE du duel (le champion allié perd) → ALLIÉ −20 et la bataille CONTINUE (ADE II 29 l.114)', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 2, hitters: ['h1'] } },
      mode: 'battle', battle: { over: { groupe: 'defaite' }, combatants: [] } as any,
    });
    banc.getState().fenetreFermer('repli');
    const after = mbState();
    expect(armyMight(after.allie)).toBe(50 - 20);
    expect(armyMight(after.ennemi)).toBe(55);
    expect(after.phase).toBe('round');
    expect(after.combatScene).toBeUndefined();
    expect(after.resolvedScenes).toContain('duel');
    expect(banc.getState().screen).toBe('massBattle');
    expect(banc.getState().party.every((h) => !h.dead)).toBe(true);
  });

  it('le repli dit chaque État de chaque héros repoussé, tout entier (#6842)', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    const h = banc.getState().party[0];
    poserLEtat(h, 'munition-logee', 2, banc.getState().catalogue);
    poserLEtat(h, 'inconscient', 1, banc.getState().catalogue, { auteur: null });
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 2, hitters: [h.id] } },
      mode: 'battle', battle: { over: { groupe: 'defaite' }, combatants: [] } as any,
    });
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreFermer('repli');
    expect(faitsDe(entrees).filter((f) => f.genre === 'etat' && f.cible === h.id)).toEqual([
      { genre: 'etat', cible: h.id, camp: 'groupe', id: 'munition-logee', valeur: -2, tous: true },
      { genre: 'etat', cible: h.id, camp: 'groupe', id: 'inconscient', valeur: -1, tous: true },
    ]);
  });
});

describe('combat tactique d’une bataille de masse (#4235)', () => {
  it('lance la rencontre explicitement désignée', () => {
    const party = groupeDeBataille();
    banc.getState().fixerLeGroupe(party);
    banc.getState().lancerLaScene(buildScene({
      id: 'champ-de-bataille',
      label: 'Champ de bataille',
      size: [12, 8],
      heroStart: [1, 2],
      encounters: [
        { id: 'enc-duel', enemies: [{ creature: { id: 'mutant' }, pos: { x: 7, y: 2 } }] },
        { id: 'enc-champion', enemies: [{ creature: { id: 'troll' }, pos: { x: 8, y: 4 } }] },
      ],
    }, banc.getState().catalogue));
    start({ situations: [['duel']], sceneEncounters: { duel: { id: 'enc-champion' } } }, party);
    auRound();
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'duel');

    const { battle, massBattle, screen } = banc.getState();
    expect(battle?.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.creatureId)).toEqual(['troll']);
    expect(massBattle?.combatScene?.sceneId).toBe('duel');
    expect(screen).toBe('campaign');
  });
});

describe('jalons de la bataille de masse (C18, #7051)', () => {
  const jalonsDe = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
  const DUEL = { category: 'activities', id: 'duel' } as const;

  it('la Scène de combat engagée s’ouvre sur son jalon, puis le combat de sa rencontre', () => {
    const party = groupeDeBataille();
    banc.getState().fixerLeGroupe(party);
    banc.getState().lancerLaScene(buildScene({
      id: 'champ-de-bataille', label: 'Champ de bataille', size: [12, 8], heroStart: [1, 2],
      encounters: [{ id: 'enc-champion', enemies: [{ creature: { id: 'troll' }, pos: { x: 8, y: 4 } }] }],
    }, banc.getState().catalogue));
    start({ situations: [['duel']], sceneEncounters: { duel: { id: 'enc-champion' } } }, party);
    auRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'duel');
    expect({ jalons: jalonsDe(entrees), combat: !!banc.getState().battle }).toEqual({ jalons: [entreeDeJalon({ flux: 'sceneDeBataille', moment: 'ouverture', scene: DUEL })], combat: true });
  });

  it('la reprise en victoire dit les touches et les neutralisés ; en défaite, les seules touches', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 3, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Général'), count: 2, enVue: true }] } as any,
      battle: null,
    });
    const victoire = capterLesEntrees(banc);
    banc.getState().fenetreFermer('victoire');
    expect(jalonsDe(victoire)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: DUEL, issue: 'victoire', touches: 3, neutralises: 2 })]);
    banc.setState({
      massBattle: { ...mbState(), combatScene: { sceneId: 'duel', hits: 3, hitters: ['h1'] } },
      mode: 'battle', battle: { over: { groupe: 'defaite' }, combatants: [] } as any,
    });
    const defaite = capterLesEntrees(banc);
    banc.getState().fenetreFermer('repli');
    expect(jalonsDe(defaite)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: DUEL, issue: 'defaite', touches: 3 })]);
  });

  it('le dernier Test spectaculaire clôt la bataille : l’issue, les deux armées et la destruction', () => {
    start({ plannedRounds: 5, puissanceEnnemie: 5 });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    const mb = mbState();
    expect(jalonsDe(entrees)).toEqual([entreeDeJalon({
      flux: 'batailleDeMasse', moment: 'cloture', issue: 'allie',
      allie: { id: mb.allie.combatant.id, nom: mb.allie.label }, ennemi: { id: mb.ennemi.combatant.id, nom: mb.ennemi.label }, detruite: true,
    })]);
  });
});

describe('Percée (ADE II 29 l.64) — vraie Scène de COMBAT + enchaînement sur DÉFAITE', () => {
  it('VICTOIRE : allié +10 (plafonné au départ), pas de Charge imposée', () => {
    start({ situations: [['percee']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'percee', hits: 4, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Garde'), count: 3, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(armyMight(mbState().allie)).toBe(Math.min(50 + 10, 50)); // plafonné à la Puissance de départ (ADE II 29 l.26)
    expect(mbState().imposed).not.toContain('charge');
  });

  it('DÉFAITE : Scène de Charge imposée au Round suivant (combatLost), bataille continue', () => {
    start({ situations: [['percee'], ['motivation']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'percee', hits: 1, hitters: ['h1'] } },
      mode: 'battle', battle: { over: { groupe: 'defaite' }, combatants: [] } as any,
    });
    banc.getState().fenetreFermer('repli');
    expect(mbState().imposed).toContain('charge');
    expect(armyMight(mbState().allie)).toBe(50);
    expect(mbState().phase).toBe('round');
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().situation).toContain('charge');
  });
});

describe('les gardes d’un Test de bataille (VDM 75 l.211)', () => {
  const genres = {
    'bataille-preparation': () => { start(); prep('inspire'); },
    'bataille-scene': () => { start({ situations: [['compte-a-rebours']] }); auRound(); engager('compte-a-rebours'); },
    'bataille-rassemblement': () => {
      start({ situations: [['motivation']] });
      banc.setState({ party: banc.getState().party.map((h) => ({ ...h, wounds: { ...h.wounds, current: 1 } })), massBattle: { ...mbState(), phase: 'round', awaitingNext: true }, screen: 'massBattle' });
      banc.getState().fenetreChoisir('batailleDeMasse', 'rallier', true);
    },
  };
  /** Ce que laisse le Test du genre `genre` : le bonus du premier Round, les Scènes imposées, les Blessures du groupe. */
  const issue = (genre: keyof typeof genres, dr: number, calme?: number) => {
    rouvrirLeBanc();
    genres[genre]();
    const e = etape()!;
    expect(e.kind).toBe(genre);
    if (calme !== undefined) for (const h of banc.getState().party) applyOps(h, [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    jeterAuDR(dr);
    if (calme !== undefined) {
      expect(etape()?.teste).toEqual({ skill: { id: 'calme' } });
      jeter(calme);
    }
    const { firstRoundBonus, imposed } = mbState();
    return { firstRoundBonus, imposed, blessures: banc.getState().party.map((h) => h.wounds.current) };
  };

  /** MUTATION : `entrepris` ôté de `[BATTLE_PREP_KIND]`, de `[BATTLE_SCENE_KIND]` ou de `[BATTLE_RALLY_KIND]` (`massBattleFlow.ts`) : rouge. */
  it.each(Object.keys(genres) as (keyof typeof genres)[])('%s : le Calme réussi laisse le Test, le Calme manqué le fait manquer', (genre) => {
    expect(issue(genre, 2, 1)).toEqual(issue(genre, 2));
    expect(issue(genre, 2, 98)).toEqual(issue(genre, -2));
    expect(issue(genre, 2)).not.toEqual(issue(genre, -2));
  });
});

describe('Tenez votre position (ADE II 29 l.52) — Point de rupture + bonus cumulatif', () => {
  /** Ouvre la tenue après `heldRounds` Rounds déjà tenus, au Point de rupture `breakpoint`, tenue par les `postes` premiers PJ,
   *  aguerris au Corps à corps. L'armée ennemie porte le solde de ces Rounds (ADE II 29 l.54). */
  function openHold(heldRounds = 0, breakpoint = 0, postes = 1) {
    start({ situations: [['tenez-votre-position']], puissanceEnnemie: 55 - 2 * heldRounds }, groupeDeBataille().map((h) => aguerri(h, 'corps-a-corps', 40, 'base')));
    auRound();
    banc.setState({ massBattle: { ...mbState(), sceneState: { 'tenez-votre-position': { breakpoint, held: heldRounds, broken: false } } } });
    engager('tenez-votre-position', ...banc.getState().party.slice(0, postes).map((h) => h.id));
  }
  /** Le PJ jette à DR 1, puis l'armée à `net` DR de plus. */
  const opposer = (net: number) => { jeterAuDR(1); jeterAuDR(1 + net); };

  it('les PJ jettent d’abord ; l’armée s’oppose à eux à sa Puissance nue, bonifiée de +10 par Round tenu (ADE II 29 l.52-54)', () => {
    openHold(2);
    const pj = etape()!;
    expect(pj.kind).toBe('bataille-tenue');
    expect(pj.meta?.opposed, 'le jet des PJ ne sait rien de celui de l’armée').toBeUndefined();
    jeterAuDR(1);
    const ennemi = etape()!;
    expect(ennemi).toMatchObject({ kind: 'bataille-tenue-ennemi', worldOwner: true, teste: { puissance: true }, base: 51, target: 51 + 20 });
    expect(ennemi.meta?.opposed).toMatchObject({ attackerId: pj.actorId, test: pj.teste, aT: { sl: 1, base: pj.base, target: pj.target }, defenderMustWin: true });
    expect(mbState().resolvedScenes, 'rien ne se conclut avant le jet de l’armée').toEqual([]);
  });

  /** MUTATION : `entrepris` ôté de `[BATTLE_HOLD_KIND]`, ou `sansLesGardes` de `[BATTLE_ENEMY_HOLD_KIND]` (`massBattleFlow.ts`) : rouge. */
  it.each([[1, true, 1], [-1, false, 0]] as const)('aux Vapeurs, le PJ passe un Calme à %i DR avant de tenir : réussi %s, à %i DR (VDM 75 l.211)', (calme, success, sl) => {
    openHold(0, 0, 2);
    const [a, b] = banc.getState().party.map((h) => h.id);
    retenir(a, b);
    for (const h of banc.getState().party) applyOps(h, [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    jeterAuDR(1);
    expect(etape()?.teste).toEqual({ skill: { id: 'calme' } });
    jeterAuDR(calme);
    expect(etape()).toMatchObject({ kind: 'bataille-tenue-ennemi', meta: { opposed: { aT: { success, sl } } } });
    jeterAuDR(0);
    expect(mbState().sceneState['tenez-votre-position']).toMatchObject({ held: 1 });
    expect([...mbState().actedHeroes].sort()).toEqual([a, b].sort());
  });

  it('tenir un Round : le PJ l’emporte → Puissance ennemie −2, Scène réimposée', () => {
    openHold();
    opposer(-1);
    const mb = mbState();
    expect(armyMight(mb.ennemi)).toBe(55 - 2);
    expect(mb.sceneState['tenez-votre-position']).toMatchObject({ held: 1, breakpoint: 0 });
    expect(mb.imposed).toContain('tenez-votre-position');
    expect(mb.resolvedScenes).toContain('tenez-votre-position');
    expect(mb.actedHeroes).toEqual([banc.getState().party[0].id]);
  });

  it('l’ennemi l’emporte de 3 DR → Point de rupture +3, la position tient sous le seuil', () => {
    openHold();
    opposer(3);
    const mb = mbState();
    expect(mb.sceneState['tenez-votre-position']).toMatchObject({ held: 1, breakpoint: 3, broken: false });
    expect(mb.imposed).toContain('tenez-votre-position');
  });

  it('le Point de rupture ≥ 10 conclut la Scène par une déroute (plus de réimposition)', () => {
    openHold(2, 8);
    opposer(4); // breakpoint 12 ≥ 10 → rupture
    const mb = mbState();
    expect(mb.sceneState['tenez-votre-position']).toMatchObject({ breakpoint: 12, broken: true });
    expect(mb.imposed).not.toContain('tenez-votre-position');
    expect(armyMight(mb.ennemi)).toBe(51); // pas de −2 : la position n'a pas tenu
  });

  it('une tenue dit l’effet appliqué et la relance du Round suivant, sans le Point de rupture', () => {
    openHold();
    const entrees = capterLesEntrees(banc);
    opposer(3);
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'tenue', scene: A('tenez-votre-position'), effets: [{ target: 'might', side: 'ennemi', amount: -2 }], bonus: 10,
    })]);
  });

  it('une rupture dit le Point de rupture et son seuil', () => {
    openHold(2, 8);
    const entrees = capterLesEntrees(banc);
    opposer(4);
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'rupture', scene: A('tenez-votre-position'), pointDeRupture: 12, seuil: 10 })]);
  });

  it('le 5e Round tenu vaut −2, puis la déroute, sans relance promise (ADE II 29 l.54)', () => {
    openHold(4, 0);
    const entrees = capterLesEntrees(banc);
    opposer(3);
    expect(comptes(entrees)).toEqual([
      C({ flux: 'batailleDeMasse', quoi: 'tenue', scene: A('tenez-votre-position'), effets: [{ target: 'might', side: 'ennemi', amount: -2 }] }),
      C({ flux: 'batailleDeMasse', quoi: 'rupture', scene: A('tenez-votre-position'), pointDeRupture: 3, seuil: 10 }),
    ]);
  });
});

describe('Les postés d’une action en sont les participants, réglés par les joueurs (LDB 12 l.187-200 ; ADE II 29 l.9)', () => {
  it('un seul PJ posté → CE PJ jette la Scène, seul', () => {
    start({ situations: [['ligne-de-mire']] });
    auRound();
    const [, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', b);
    expect(etape()).toMatchObject({ actorId: b });
    expect(participantsDuJet(etape()!)).toEqual([b]);
  });

  it('deux postés retenus : le plus fort jette avec le Soutien de l’autre, et les DEUX ont agi', () => {
    start({ situations: [['ligne-de-mire']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a, b);
    retenir(a, b);
    const e = etape()!;
    const autre = e.actorId === a ? b : a;
    expect(candidatsDeLEtape(e)?.map((c) => c.id)).toEqual(expect.arrayContaining([a, b]));
    expect(e.support).toMatchObject({ ids: [autre], count: 1 });
    jeterAuDR(2);
    expect(mbState().actedHeroes).toEqual(expect.arrayContaining([a, b]));
    expect(mbState().actedHeroes).toHaveLength(2);
  });

  it('un posté retenu sur deux : l’autre n’a pas agi et reste libre', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a, b);
    retenir(a);
    expect(etape()).toMatchObject({ actorId: a });
    jeterAuDR(2);
    expect(mbState().actedHeroes).toEqual([a]);
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'compte-a-rebours', b)).toBeNull();
  });

  it('poster un PJ qui a déjà agi est refusé', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a);
    jeterAuDR(2);
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'compte-a-rebours', a)).toEqual({ motif: 'choixFerme' });
    poster('compte-a-rebours', a);
    expect(mbState().assignment['compte-a-rebours']).toBeUndefined();
    engager('compte-a-rebours', b);
    expect(etape()).toMatchObject({ actorId: b });
  });

  it('une Activité combinée n’est pas un poste, et le héros NOMMÉ la mène seul', () => {
    start();
    const [a, b] = banc.getState().party.map((h) => h.id);
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'reperage', a)).toEqual({ motif: 'choixFerme' });
    poster('reperage', a);
    expect(mbState().assignment).toEqual({});
    prep('reperage', b);
    const e = etape()!;
    expect(e.actorId).toBe(b);
    expect(e.second?.target).toBeGreaterThan(0); // Test combiné
    expect(e.support).toBeUndefined();
  });

  it('un nouveau Round efface les affectations', () => {
    start({ plannedRounds: 2, situations: [['motivation'], ['ligne-de-mire']] });
    auRound();
    poster('motivation', banc.getState().party[0].id);
    expect(Object.keys(mbState().assignment)).toHaveLength(1);
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().assignment).toEqual({});
  });
});

describe('Activité SOUTENABLE — Planification (ADE II 28 l.25 : « peut aider au Test »)', () => {
  /** Le soldat à `fort` Augmentations en Savoir (Guerre), le chasseur à `faible`. */
  const savants = (fort: number, faible: number): Combatant[] => {
    const [soldat, chasseur] = groupeDeBataille();
    return [aguerri(soldat, 'savoir', fort, 'guerre'), aguerri(chasseur, 'savoir', faible, 'guerre')];
  };

  it('le meneur NOMMÉ et un PJ posté en sont les participants', () => {
    start({}, partyWithWarLore());
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', a, b);
    prep('planification', b);
    retenir(a, b);
    const e = etape()!;
    expect(participantsDuJet(e)).toEqual(expect.arrayContaining([a, b]));
    expect(participantsDuJet(e)).toHaveLength(2);
    expect(e.support?.bonus).toBeGreaterThanOrEqual(10);
    expect(e.second).toBeUndefined(); // Test simple (pas combiné)
  });

  it('en préparation, l’interlude tient la main : la fenêtre de la bataille y poste le Soutien, mais ne s’y termine pas', () => {
    start({}, partyWithWarLore());
    const [a, b] = banc.getState().party.map((h) => h.id);
    expect(fenetreDuJeu(banc.getState())?.cle).toBe('interlude');
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'planification', a)).toBeNull();
    poster('planification', a);
    banc.getState().fenetreChoisir('batailleDeMasse', 'retirerDuPoste', 'planification', a);
    poster('planification', b);
    expect(mbState().assignment).toEqual({ planification: [b] });
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(banc.getState().massBattle).not.toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'jetFerme', fermeture: 'preparationDeBataille' });
    banc.getState().fenetreValider('batailleDeMasse');
    expect([mbState().phase, derniereLigne()]).toEqual(['prep', { motif: 'jetFerme', fermeture: 'preparationDeBataille' }]);
  });

  it('aucun autre PJ posté → meneur SEUL', () => {
    start({}, partyWithWarLore());
    const [a] = banc.getState().party.map((h) => h.id);
    prep('planification', a);
    const e = etape()!;
    expect(e.actorId).toBe(a);
    expect(participantsDuJet(e)).toEqual([a]);
  });

  it('une Activité SOLO (Repérage) n’est pas un poste et reste solo — pas de Soutien', () => {
    start();
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('reperage', a, b);
    expect(mbState().assignment).toEqual({});
    const meneur = meneurCapable('reperage');
    prep('reperage', meneur);
    const e = etape()!;
    expect(e.meta?.activite).toBe('reperage');
    expect(e.support).toBeUndefined();
    expect(e.actorId).toBe(meneur);
  });

  // #257 ; ADE II 28 l.9, l.25
  it('le meneur jette avec le Soutien d’un posté : CHACUN dépense son Activité', () => {
    start({}, savants(40, 5));
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', b);
    prep('planification', a);
    retenir(a, b);
    expect(etape()).toMatchObject({ actorId: a, support: { ids: [b] } });
    jeterAuDR(2);
    expect([leftOf(a), leftOf(b)]).toEqual([2, 2]);
  });

  it('le meneur qui ne jette pas, le posté plus fort jetant pour lui, dépense quand même son Activité', () => {
    start({}, savants(40, 5));
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', a);
    prep('planification', b);
    retenir(a, b);
    expect(etape()).toMatchObject({ actorId: a, support: { ids: [b] } });
    jeterAuDR(2);
    expect([leftOf(a), leftOf(b)]).toEqual([2, 2]);
  });

  it('la règle de la partie éteinte : seul le meneur dépense son Activité', () => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'interlude-assister-coute-un-creneau': false },
    }));
    start({}, savants(40, 5));
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', b);
    prep('planification', a);
    retenir(a, b);
    jeterAuDR(2);
    expect([leftOf(a), leftOf(b)]).toEqual([2, 3]);
  });
});

describe('Rassemblement (ADE II 29 l.13)', () => {
  /** Ouvre un Round avec le premier PJ à `pb` Blessures (et ses `conditions`), puis déclenche le Rassemblement. */
  function rallyBlesse(pb = 1, conditions: Combatant['conditions'] = []) {
    start({ situations: [['motivation']] });
    const party = banc.getState().party.map((h, i) => i === 0 ? blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: pb }, conditions: [...h.conditions, ...conditions] }) : h);
    banc.setState({ party });
    banc.setState({ massBattle: { ...mbState(), phase: 'round', awaitingNext: true }, screen: 'massBattle' });
    banc.getState().fenetreChoisir('batailleDeMasse', 'rallier', true);
    const e = etape()!;
    expect(e).toMatchObject({ kind: 'bataille-rassemblement', meta: { activite: 'rassemblement' } });
    const hero = banc.getState().party.find((h) => h.id === e.actorId)!;
    return { heroId: hero.id, hero, be: bonus(effectiveChar(hero, 'endurance', banc.getState().catalogue)) };
  }
  const blessuresDe = (id: string) => banc.getState().party.find((h) => h.id === id)!.wounds.current;

  it('Test réussi : le PJ regagne EXACTEMENT DR + Bonus d’Endurance Blessures', () => {
    const { heroId, hero, be } = rallyBlesse();
    const sl = 3;
    expect(be).toBeGreaterThan(0); // le héros a bien un BE — sinon la somme ne mesurerait que le DR
    expect(1 + sl + be).toBeLessThanOrEqual(hero.wounds.max); // sous le plafond : la somme est lisible telle quelle
    jeterAuDR(sl);
    expect(blessuresDe(heroId)).toBe(1 + sl + be);
    expect(mbState().ralliedHeroes).toContain(heroId);
  });

  it('un PJ Inconscient qui regagne des Blessures reprend connaissance, dans l’état comme au journal (LDB 18 l.15)', () => {
    const { heroId } = rallyBlesse(0, [{ id: 'inconscient', value: 1 }]);
    jeterAuDR(1);
    const apres = banc.getState().party.find((h) => h.id === heroId)!;
    expect(apres.conditions.some((c) => c.id === 'inconscient')).toBe(false);
    expect(faitsDe(banc.getState().journal)).toContainEqual({ genre: 'etat', cible: heroId, camp: campOf(apres), id: 'inconscient', valeur: -1 });
  });

  it('Test échoué : aucune Blessure regagnée, et le PJ a consommé son Rassemblement du Round', () => {
    const { heroId } = rallyBlesse();
    jeterAuDR(-2);
    expect(blessuresDe(heroId)).toBe(1);
    expect(mbState().ralliedHeroes).toContain(heroId);
  });

  it('le soin est BORNÉ par le maximum de Blessures', () => {
    const max = groupeDeBataille()[0].wounds.max;
    const { heroId, hero } = rallyBlesse(max - 1);
    jeterAuDR(2); // max − 1 + 2 + BE dépasse le plafond
    expect(blessuresDe(heroId)).toBe(hero.wounds.max);
  });

  it('entre deux Rounds, un héros déjà soigné à une rencontre passée l’est encore, une fois par Round', () => {
    start({ plannedRounds: 3, situations: [['motivation']] });
    auRound();
    const [blesse, soigneur] = banc.getState().party;
    const blesser = (h: Combatant) => blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: 1 } });
    banc.setState({ party: [blesser({ ...blesse, soinRencontreUtilise: true }), aguerri(soigneur, 'guerison', 60)] });
    choquer();
    banc.getState().ouvrirLeMedecin(blesse.id);
    expect(soinTenu(banc.getState())).toMatchObject({ mode: 'blessures', healerId: soigneur.id, targetId: blesse.id });
    seedBattleRng(1234);
    lancerLeSoin(banc); validerLeSoin(banc);
    expect(blessuresDe(blesse.id)).toBeGreaterThan(1);
    banc.getState().fenetreFermer('infirmerie');
    banc.setState({ party: banc.getState().party.map((h) => (h.id === blesse.id ? blesser(h) : h)) });
    expect(refusDeSoins(banc.getState(), blesse.id)).toMatchObject({ motif: 'soinDejaRecu' });
    banc.getState().fenetreValider('batailleDeMasse');
    choquer();
    expect(refusDeSoins(banc.getState(), blesse.id)).toBeNull();
  });

  it('entre deux Rounds, un héros boit une potion de son sac, et une autre au Round suivant', () => {
    start({ plannedRounds: 3, situations: [['motivation']] });
    auRound();
    const [blesse, autre] = banc.getState().party;
    const potion = (uid: string) => ({ ...itemFromTrappingById('potion-du-banc', idsDeTest, undefined, undefined, banc.getState().catalogue)!, uid });
    banc.setState({ party: [
      blessuresSurLeProfil({ ...blesse, wounds: { ...blesse.wounds, current: 1 }, items: [potion('p1'), potion('p2')] }), autre,
    ] });
    const sac = () => banc.getState().party[0].items!.map((o) => o.uid);
    choquer();
    banc.getState().utiliserLObjet('p1');
    banc.getState().utiliserLObjet('p2');
    expect([blessuresDe(blesse.id), sac()]).toEqual([1 + bonus(blesse.characteristics.endurance!), ['p2']]);
    banc.getState().fenetreValider('batailleDeMasse');
    choquer();
    banc.getState().utiliserLObjet('p2');
    expect(sac()).toEqual([]);
  });

  it('« tous les Personnages » (ADE II 29 l.13) : un PJ NON blessé ouvre aussi son Rassemblement', () => {
    start({ situations: [['motivation']] });
    banc.setState({ massBattle: { ...mbState(), phase: 'round', awaitingNext: true }, screen: 'massBattle' });
    const premier = banc.getState().party[0];
    expect(premier.wounds.current).toBe(premier.wounds.max);
    banc.getState().fenetreChoisir('batailleDeMasse', 'rallier', true);
    expect(etape()).toMatchObject({ actorId: premier.id, meta: { activite: 'rassemblement' } });
  });
});

describe('Budget PARTAGÉ (C2b) — ADE II 28 l.9 : « comme à l\'accoutumée, ils ne peuvent participer qu\'à un maximum de trois Activités »', () => {
  it('une préparation de bataille DÉCRÉMENTE `interlude.perHero.left` (budget UNIQUE)', () => {
    start({}, partyWithWarLore());
    const hero = banc.getState().party[0].id;
    expect(leftOf(hero)).toBe(3);
    prep('planification', hero);
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(2); // une Activité de préparation = une Activité d'interlude
  });

  it('un héros ne peut faire que 3 Activités AU TOTAL (mix prépa bataille + interlude normale) — la 4ᵉ est REFUSÉE', () => {
    // GROUPE À UN SEUL HÉROS : son budget d'interlude (3) est le SEUL budget de préparation → l'épuiser
    // épuise toute la préparation (le budget est UNIQUE, ADE II 28 l.9). Repérage réussi débloque le Sabotage.
    start({}, partyWithWarLore(groupeDeBataille().slice(0, 1)));
    const [hero] = banc.getState().party.map((h) => h.id);
    expect(leftOf(hero)).toBe(3);

    prep('planification');
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(2);

    prep('reperage');
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(1);
    expect(mbState().scouted).toBe(true);

    pratiquer(banc.getState, hero, 'exercice-au-camp');
    banc.setState((s) => issueDActivite(s, { roll: 50, success: verdictFixe(true), sl: drFixe(1) }));
    banc.getState().jetValider('cascade');
    expect(leftOf(hero)).toBe(0);

    prep('sabotage');
    expect(etape()).toBeNull();
    pratiquer(banc.getState, hero, 'exercice-au-camp');
    expect(activiteOuverte(banc.getState())).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'noActivityLeft', qui: banc.getState().party[0].label });
  });

  it('les Scènes de Round ne consomment PAS le budget d\'interlude', () => {
    start({ situations: [['ligne-de-mire']] });
    const hero = banc.getState().party[0].id;
    auRound();
    engager('ligne-de-mire', hero);
    expect(etape()?.kind).toBe('bataille-scene');
    const before = leftOf(hero);
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(before); // Scène de Round hors budget downtime (illimitée par Round)
  });
});

describe('Test spectaculaire, avancement & issue (ADE II 29 l.11/15)', () => {
  it('chaque armée jette sa Puissance courante et retire à l’autre 10 + son DR, 5 au moins, sans faire avancer le Round', () => {
    start({ plannedRounds: 3, puissanceAlliee: 60, puissanceEnnemie: 40 });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer(34, 55);
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'choc', round: 1, pertes: { allie: 10 - 1, ennemi: 10 + 3 } })]);
    const mb = mbState();
    expect({ allie: armyMight(mb.allie), ennemi: armyMight(mb.ennemi) }).toEqual({ allie: 60 - 9, ennemi: 40 - 13 });
    expect(mb.awaitingNext).toBe(true);
    expect(mb.round).toBe(1);
    const vue = batailleEnVue(banc.getState())!;
    expect(vue.armees.map((a) => a.choc), 'chaque Test se lit à la Puissance d’avant le choc').toEqual([
      { puissance: 60, bonus: 0, jet: 34, dr: 3, reussi: true, ote: 13 }, { puissance: 40, bonus: 0, jet: 55, dr: -1, reussi: false, ote: 9 },
    ]);
    expect(vue.gestes[0].heros, 'le Rassemblement nomme qui le tente').toBe(banc.getState().party[0].id);
  });

  it('l’armée alliée jette sous sa préparation, celle du Discours inspirant au premier Round seul (ADE II 28 l.15, ADE II 28 l.25)', () => {
    start({ plannedRounds: 3, modificateurAllie: 20 });
    banc.setState({ massBattle: { ...mbState(), firstRoundBonus: 10 } });
    auRound();
    const cibles = () => {
      banc.getState().fenetreChoisir('batailleDeMasse', 'engager', true);
      return banc.getState().pendingCascade!.participants.map((e) => [e.worldOwner, e.teste, garanti(e.target, e.id, 'cible') - garanti(e.base, e.id, 'Puissance')]);
    };
    expect(cibles()).toEqual([[true, { puissance: true }, 30], [true, { puissance: true }, 0]]);
    jeter(50);
    jeter(50);
    banc.getState().fenetreValider('batailleDeMasse');
    expect(cibles().map(([, , mod]) => mod)).toEqual([20, 0]);
  });

  it('la validation de la bataille passe au Round suivant et réinitialise l\'état par-Round', () => {
    start({ plannedRounds: 2, situations: [['motivation'], ['ligne-de-mire']] });
    auRound();
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    const mb = mbState();
    expect(mb.round).toBe(2);
    expect(mb.awaitingNext).toBe(false);
    expect(batailleEnVue(banc.getState())!.armees.map((a) => a.choc)).toEqual([null, null]);
    expect(mb.resolvedScenes).toEqual([]);
    expect(mb.actedHeroes).toEqual([]);
    expect(mb.situation).toEqual(['ligne-de-mire']);
    choquer();
    finir();
    expect(mbState().phase).toBe('over');
  });

  it('une armée réduite à 0 est détruite, sans jouer les Rounds suivants', () => {
    start({ plannedRounds: 5, puissanceEnnemie: 5 });
    auRound();
    choquer();
    finir();
    const mb = mbState();
    expect(armyMight(mb.ennemi)).toBe(0);
    expect(mb.phase).toBe('over');
    expect(mb.outcome).toBe('allie');
  });
});
