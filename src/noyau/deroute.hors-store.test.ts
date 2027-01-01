/**
 * La déroute d'une bande (MyEdO/game#5539) : au quart des pertes (tués ou réduits à 0 Blessure), puis à chaque perte et à
 * chaque sort qui la vise, le chef teste son Commandement Facile ; l'échec, ou plus de la moitié tuée ou hors de combat,
 * la fait fuir, et elle perd la rencontre. L'immunisé à la Psychologie reste.
 * MSRC 43 l.72-74 ; AU1 24 l.74 ; LDB 13 l.19 ; LDB 85 l.179
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { ouvrirLaFenetreDuDestin } from './combat/hitModifiers';
import { inBattleId } from './monde/combatants';
import {
  draineCascade,
  naitreDOffice,
  avanceJusquAuGenre,
  tirerLesLocalisations,
  draineEtapes,
  poseSurDeNonTombe,
  subirLaSeverite,
} from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { INCANTATION_CRITIQUE, SORT_A_DEGATS } from './combatDeTest.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { testScene } from '../scenes/scene.testkit';
import { campOf } from '../engine/relations';
import { isOutOfAction } from '../engine/poseDesEtats';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { SpellData } from '../data';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import type { CascadeStep } from './pendings/cascade';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { drFixe } from '../engine/tests.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { naitreLaTouche } from '../engine/modeDeCombat';

const GRIFFES = { label: 'Griffes', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
const EXPLOSION = 'explosion-de-test';
const BOMBE = { label: 'Bombe', type: 'distance', damage: { flat: 30 }, qualities: [{ id: EXPLOSION, value: 30 }] } as unknown as Weapon;
/** Un sort sans effet : seul compte qu'il vise. */
const SORT = { id: 'sort-de-test', label: 'Sort de test', cn: 0, range: 'Toucher', target: '1', duration: 'Instantanée', effects: { kind: 'sequence', etapes: [] } } as unknown as SpellData;
/** La Mort subite d'Aux Armes : un figurant à 0 Blessure est hors de combat. AA 42-46 */
const MORT_SUBITE: Composition['regles'] = { 'combat-aa-blessures': 'aa' };

/** Un Talent de banc : qui le porte ne pèse que la moitié d'un homme. MyEdO/game#5215 */
const DEMI = 'demi-homme-de-banc';

/** Le groupe `heros` contre les trois Mutants de la scène de banc, sous les règles `regles`, le combat ouvert. */
function rencontre(regles: Composition['regles'] = {}, heros = ['b1', 'b2', 'b3', 'b4'], scene = testScene()): Banc {
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: catalogueAvec({
    'qualities.json': [qualiteDeFixture(EXPLOSION, { explosion: 'radius' })] as never,
    'talents.json': [{ id: DEMI, type: 'talents', label: 'Demi-homme', source: { book: 'core-rulebook-5e', page: 1 }, max: 1, combat: { demiPerte: true } }],
  }, { regles }), etat: { tailleDuGroupe: heros.length } });
  banc.getState().lancerLaScene(scene);
  naitreDOffice(banc.getState);
  for (const id of heros) banc.getState().recruterLeHeros(engage(id));
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  return banc;
}

const combattant = (banc: Banc, id: string): Combatant => inBattleId(banc.getState().battle, id)!;
const mutants = (banc: Banc): string[] => banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id);
const adversaireDebout = (banc: Banc, c: Combatant): Combatant =>
  banc.getState().battle!.combatants.find((x) => campOf(x) !== campOf(c) && !isOutOfAction(x))!;

/** Une touche réelle qui ôte à `id` toutes ses Blessures, portée par un adversaire debout. */
function abattre(banc: Banc, id: string): void {
  const cible = combattant(banc, id);
  const n = cible.wounds!.current;
  applyAttackResult(banc.getState, banc.setState, adversaireDebout(banc, cible), cible, GRIFFES, naitreLaTouche({
    attackerRoll: 30, netSL: 0, location: 'corps', damage: n, woundsLost: n, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'gardee'), { suite: { passe: PASSE } });
}

/** Une touche réelle sur `id` qui ne lui ôte aucune Blessure : la résolution franchit `checkBattleOver`. */
function frolerSansPerte(banc: Banc, id: string): void {
  const cible = combattant(banc, id);
  applyAttackResult(banc.getState, banc.setState, adversaireDebout(banc, cible), cible, GRIFFES, naitreLaTouche({
    attackerRoll: 30, netSL: 0, location: 'corps', damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'gardee'), { suite: { passe: PASSE } });
}

/** Un sort lancé par un adversaire de `id` sur lui, réussi ou raté selon `lance`. */
function ensorceler(banc: Banc, id: string, lance = true): void {
  const cible = combattant(banc, id);
  applyCast(banc.getState, banc.setState, PASSE, adversaireDebout(banc, cible), [cible], SORT, { cast: lance, roll: lance ? 44 : 87, target: 60, sl: drFixe(lance ? 0 : -4), isCritical: false, isFumble: false }, false);
}

/** L'étape de déroute qui attend sa validation, ouverte ou suspendue. */
const etapeDeDeroute = (banc: Banc): CascadeStep | undefined =>
  [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].flatMap((c) => c?.participants.slice(c.cursor) ?? []).find((e) => e.kind === 'deroute');

/** Joue au dé `de` le Test de déroute ouvert, qui doit être Facile. */
function jouerLaDeroute(banc: Banc, de: number, jet: { difficulty: string; skill: string } = { difficulty: 'facile', skill: 'commandement' }): CascadeStep {
  const etape = etapeDeDeroute(banc)!;
  expect(etape).toMatchObject({ difficulty: jet.difficulty, teste: { skill: { id: jet.skill } } });
  if (!etape.result) banc.getState().jetLancer('cascade', etape.id);
  banc.getState().jetImposerLeResultat('cascade', de, etape.id);
  banc.getState().jetValider('cascade');
  return etape;
}

const fuyards = (banc: Banc): string[] => banc.getState().battle!.combatants.filter((c) => c.exitReason === 'fuite').map((c) => c.id);
const retraits = (banc: Banc) => faitsDuJournal(banc.getState().battle!.log, 'presence');

describe('la déroute d’une bande adverse (MSRC 43 l.72-74 ; AU1 24 l.74)', () => {
  it('un quart tombé, Test raté : la bande fuit, à 0 Blessure comprise, et perd', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual(ids);
    expect(retraits(banc).map((r) => r.fait), 'un retrait par fuyard').toEqual(ids.map((cible) => ({ genre: 'presence', cible, camp: 'ennemis', raison: 'fuite', valeur: -1 })));
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it('le Test dit d’avance ce que coûte son échec (MyEdO/game#7875)', () => {
    const banc = rencontre();
    abattre(banc, mutants(banc)[0]!);
    const s = banc.getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
    expect(JSON.stringify(zonesDeLEcran(s, p, fenetre, null, null, [])['fenetre.corps'])).toContain('la bande prend la fuite et perd le combat');
  });

  it('Test réussi : la bande reste', () => {
    const banc = rencontre();
    abattre(banc, mutants(banc)[0]!);
    jouerLaDeroute(banc, 1);
    expect(fuyards(banc)).toEqual([]);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over).toBeNull();
  });

  it('plus de la moitié hors de combat : les membres debout fuient sans Test', () => {
    const banc = rencontre(MORT_SUBITE);
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 1);
    abattre(banc, ids[1]!);
    expect(etapeDeDeroute(banc)).toBeUndefined();
    expect(fuyards(banc)).toEqual([ids[2]]);
    expect(retraits(banc), 'le retrait du fuyard, au kind fuite').toEqual([{ kind: 'fuite', fait: { genre: 'presence', cible: ids[2], camp: 'ennemis', raison: 'fuite', valeur: -1 } }]);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it('un demi-homme ne pèse que la moitié : perdu, il ne fait pas tester la bande que la même perte d’un homme entier ébranle (MyEdO/game#5215)', () => {
    const banc = rencontre({}, ['b1', 'b2', 'b3']);
    const ids = mutants(banc);
    combattant(banc, ids[0]!).talents.push({ talentId: idDeFixtureSousCatalogue('talent', DEMI, undefined, banc.getState().catalogue), times: 1 });
    abattre(banc, ids[0]!);
    expect(etapeDeDeroute(banc), 'un demi sur deux et demi, sous le quart').toBeUndefined();
    abattre(banc, ids[1]!);
    expect(etapeDeDeroute(banc), 'un et demi sur deux et demi').toBeDefined();
  });

  it('le chef hors de combat est remplacé par le membre debout au meilleur Commandement', () => {
    const banc = rencontre(MORT_SUBITE);
    const ids = mutants(banc);
    ids.forEach((id, i) => combattant(banc, id).skills.push({ id: 'commandement', characteristic: 'sociabilite', advances: [40, 0, 20][i]! }));
    abattre(banc, ids[0]!);
    expect(etapeDeDeroute(banc)).toMatchObject({ actorId: ids[2] });
  });

  it('l’éclat d’une Explosion qui met des membres à 0 Blessure éprouve chaque bande qu’il atteint : celle du lanceur teste, le Mutant resté seul debout fuit (LDB 18 l.46)', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    const [m0] = ids;
    applyAttackResult(banc.getState, banc.setState, combattant(banc, 'b1'), combattant(banc, m0!), BOMBE, naitreLaTouche({
      attackerRoll: 30, netSL: 0, location: 'corps', damage: 40, woundsLost: 1, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee'), { suite: { passe: PASSE } });
    expect(combattant(banc, m0!).wounds!.current).toBeGreaterThan(0);
    const bandes = draineEtapes(banc.getState, 200, (e) => (e.kind === 'deroute' ? 1 : poseSurDeNonTombe(1)(e))).filter((e) => e.kind === 'deroute').map((e) => e.meta?.bande);
    expect([...new Set(bandes)]).toEqual(['groupe']);
    expect(fuyards(banc).filter((id) => ids.includes(id))).toEqual([m0]);
  });

  it('un sort qui vise un membre, le quart tombé, fait refaire le Test', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 1);
    ensorceler(banc, ids[1]!);
    expect(etapeDeDeroute(banc)).toMatchObject({ meta: { bande: 'ennemis' } });
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual(ids);
  });

  it('un sort raté, le quart tombé, ne fait aucun Test', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 1);
    ensorceler(banc, ids[1]!, false);
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('un sort avant le quart ne fait aucun Test', () => {
    const banc = rencontre();
    ensorceler(banc, mutants(banc)[0]!);
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('l’immunisé à la Psychologie reste quand sa bande fuit (LDB 85 l.179)', () => {
    const banc = rencontre();
    const ids = mutants(banc);
    combattant(banc, ids[2]!).psychImmune = true;
    abattre(banc, ids[0]!);
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual([ids[0], ids[1]]);
  });
});

describe('la morale qui teste le Calme (`skill`, `pertesParCran` ; EDO, page 106)', () => {
  it('à chaque perte, le plus calme teste, un rang plus dur toutes les deux pertes ; le premier échec les fait tous fuir', () => {
    const scene = testScene();
    const deroute = { premierTest: 0, difficulty: 'tresFacile', skill: { id: 'calme' }, pertesParCran: 2 } as const;
    const banc = rencontre({}, undefined, { ...scene, encounters: scene.encounters!.map((e) => ({ ...e, deroute })) } as typeof scene);
    const ids = mutants(banc);
    combattant(banc, ids[2]!).skills.push({ id: 'calme', characteristic: 'force-mentale', advances: 40 });
    abattre(banc, ids[0]!);
    expect(jouerLaDeroute(banc, 1, { difficulty: 'tresFacile', skill: 'calme' }).actorId).toBe(ids[2]);
    expect(fuyards(banc)).toEqual([]);
    abattre(banc, ids[1]!);
    expect(jouerLaDeroute(banc, 100, { difficulty: 'facile', skill: 'calme' }).actorId).toBe(ids[2]);
    expect(fuyards(banc)).toContain(ids[2]);
  });
});

// EDO 36 l.27
describe('la première Blessure d’un homme de la bande (`aLaBlessure`)', () => {
  const BRISE = { premierTest: 100, difficulty: 'facile', fuite: 49, aLaBlessure: { difficulty: 'facile', etat: { id: 'brise' } } } as const;
  const rencontreBrisable = (): Banc => {
    const scene = testScene();
    const banc = rencontre({}, ['b1', 'b2'], { ...scene, encounters: scene.encounters!.map((e) => ({ ...e, deroute: BRISE })) } as typeof scene);
    combattant(banc, mutants(banc)[0]!).skills.push({ id: 'commandement', characteristic: 'sociabilite', advances: 40 });
    return banc;
  };
  const brises = (banc: Banc): string[] => mutants(banc).filter((id) => combattant(banc, id).conditions.some((c) => c.id === 'brise'));
  const blesser = (banc: Banc, id: string): void => {
    poserLesBlessures(combattant(banc, id), { ...combattant(banc, id).wounds, current: combattant(banc, id).wounds.current - 1 });
    frolerSansPerte(banc, id);
  };

  it('Test raté : chacun de ses hommes prend l’État, le chef non, et la bande reste', () => {
    const banc = rencontreBrisable();
    const ids = mutants(banc);
    blesser(banc, ids[1]!);
    expect(jouerLaDeroute(banc, 100).actorId).toBe(ids[0]);
    expect(brises(banc)).toEqual(ids.slice(1));
    expect(fuyards(banc)).toEqual([]);
  });

  it('Test réussi : personne ne le prend, et le même blessé ne fait plus tester', () => {
    const banc = rencontreBrisable();
    const ids = mutants(banc);
    blesser(banc, ids[1]!);
    jouerLaDeroute(banc, 1);
    blesser(banc, ids[1]!);
    expect([brises(banc), etapeDeDeroute(banc)]).toEqual([[], undefined]);
  });

  it('sans cette morale, une Blessure ne fait aucun Test', () => {
    const banc = rencontre();
    blesser(banc, mutants(banc)[1]!);
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });
});

describe('la bande du groupe', () => {
  describe('un héros dont le Destin attend n’est pas encore une perte (LDB 17 l.29-32)', () => {
    /** Le même Sort, qui rend d'abord sa cible Inconsciente. */
    const SORT_ASSOMMANT = { ...(SORT_A_DEGATS as object), effects: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'inconscient' } }] } },
      ...(SORT_A_DEGATS as { effects: { etapes: object[] } }).effects.etapes,
    ] } } as never;
    /** Le Sort à Dégâts critique d'un Mutant sur `id`, qui le met à 0 Blessure, la mort suspendue au Destin. */
    const sortLetal = (banc: Banc, ids: string[], sort = SORT_A_DEGATS): void => {
      const cibles = ids.map((id) => combattant(banc, id));
      for (const c of cibles) poserLesBlessures(c, { ...c.wounds, current: 3 });
      const lanceur = adversaireDebout(banc, cibles[0]!);
      lanceur.talents = [...lanceur.talents, { talentId: 'diction-instinctive', times: 1 }];
      imposerLesD100(...ids.map(() => 100));
      applyCast(banc.getState, banc.setState, PASSE, lanceur, cibles, sort, INCANTATION_CRITIQUE, false, 'critique');
      tirerLesLocalisations(banc.getState, 1);
      subirLaSeverite(banc.getState, 100);
      expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: ids[0], source: 'hit' });
      expect(cibles.map((c) => c.wounds.current), 'chemin : des pertes, le Destin mis à part').toEqual(ids.map(() => 0));
    };
    const trancher = (banc: Banc, issue: 'eviter' | 'survivre' | 'accepter') => banc.getState().fenetreChoisir('destin', 'issue', issue);
    const deroutes = (banc: Banc): number => [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].flatMap((c) => c?.participants ?? []).filter((e) => e.kind === 'deroute').length;
    const SANS_DEVIATION: Composition['regles'] = { 'combat-deviation-critique': false };

    it('seul de sa bande, le coup évité ne laisse aucun Test', () => {
      const banc = rencontre(SANS_DEVIATION, ['b1']);
      sortLetal(banc, ['b1']);
      expect(deroutes(banc)).toBe(0);
      trancher(banc, 'eviter');
      expect([deroutes(banc), fuyards(banc)]).toEqual([0, []]);
    });

    it('deux de la bande, la seconde Blessure critique à venir : les deux coups évités ne laissent aucun Test', () => {
      const banc = rencontre(SANS_DEVIATION);
      sortLetal(banc, ['b1', 'b2']);
      trancher(banc, 'eviter');
      expect([deroutes(banc), fuyards(banc)], 'b2 à 0 Blessure, son Critique à venir').toEqual([0, []]);
      avanceJusquAuGenre(banc.getState, 'localisationDuCritiqueSansTouche');
      tirerLesLocalisations(banc.getState, 1);
      subirLaSeverite(banc.getState, 100);
      expect(banc.getState().pendingFateSave, 'chemin : la seconde mort suspendue').toMatchObject({ heroId: 'b2', source: 'hit' });
      trancher(banc, 'eviter');
      expect([banc.getState().pendingFateSave, deroutes(banc), fuyards(banc)]).toEqual([null, 0, []]);
    });

    it('la perte d’un autre membre pèse pendant que le Destin attend', () => {
      const banc = rencontre(SANS_DEVIATION);
      abattre(banc, 'b2');
      jouerLaDeroute(banc, 1);
      draineCascade(banc.getState);
      sortLetal(banc, ['b1']);
      expect(deroutes(banc)).toBe(1);
    });

    it('0 Blessure, le Critique survécu sans Destin : la perte se pèse une fois ce Critique subi', () => {
      const banc = rencontre(SANS_DEVIATION);
      const cible = combattant(banc, 'b1');
      poserLesBlessures(cible, { ...cible.wounds, current: 3 });
      const lanceur = adversaireDebout(banc, cible);
      lanceur.talents = [...lanceur.talents, { talentId: 'diction-instinctive', times: 1 }];
      imposerLesD100(1);
      applyCast(banc.getState, banc.setState, PASSE, lanceur, [cible], SORT_A_DEGATS, INCANTATION_CRITIQUE, false, 'critique');
      expect([cible.wounds.current, deroutes(banc)], 'chemin : à 0 Blessure, le Critique à venir').toEqual([0, 0]);
      tirerLesLocalisations(banc.getState, 1);
      subirLaSeverite(banc.getState, 1);
      expect([banc.getState().pendingFateSave, deroutes(banc)]).toEqual([null, 1]);
    });

    it('un sur deux, la part de fuite passée : le coup évité ne fait pas fuir', () => {
      const banc = rencontre({ ...SANS_DEVIATION, 'deroute-seuil-fuite': 25 }, ['b1', 'b2']);
      sortLetal(banc, ['b1'], SORT_ASSOMMANT);
      expect(isOutOfAction(combattant(banc, 'b1')), 'chemin : hors de combat').toBe(true);
      trancher(banc, 'eviter');
      expect([deroutes(banc), fuyards(banc)]).toEqual([0, []]);
    });

    for (const issue of ['survivre', 'accepter'] as const) {
      it(`\`${issue}\` : la perte se pèse après le choix, un seul Test`, () => {
        const banc = rencontre(SANS_DEVIATION);
        sortLetal(banc, ['b1']);
        expect(deroutes(banc), 'aucun avant le choix').toBe(0);
        trancher(banc, issue);
        expect(deroutes(banc)).toBe(1);
        expect(etapeDeDeroute(banc)).toMatchObject({ meta: { bande: 'groupe' } });
      });
    }

    it('déjà à 0 Blessure avant le coup, il reste compté : le sort fait tester, coup évité compris', () => {
      const banc = rencontre(SANS_DEVIATION);
      abattre(banc, 'b1');
      jouerLaDeroute(banc, 1);
      draineCascade(banc.getState);
      const cible = combattant(banc, 'b1');
      ouvrirLaFenetreDuDestin(banc.getState, banc.setState, { heroId: 'b1', source: 'hit', avantLeCoup: structuredClone(cible), cause: { genre: 'coup' } });
      ensorceler(banc, 'b2');
      expect(deroutes(banc)).toBe(1);
    });
  });

  it('un membre à 0 Blessure resté conscient est une perte : le meneur teste', () => {
    const banc = rencontre();
    banc.setState({ meneurChoisi: 'b3' });
    abattre(banc, 'b2');
    expect(isOutOfAction(combattant(banc, 'b2'))).toBe(false);
    expect(etapeDeDeroute(banc)).toMatchObject({ actorId: 'b3', meta: { bande: 'groupe' } });
  });

  it('un membre déjà à 0 Blessure à l’ouverture n’est pas une perte neuve : un coup sans perte ne fait aucun Test', () => {
    const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: catalogueDuBanc(), etat: { tailleDuGroupe: 4 } });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    for (const id of ['b1', 'b2', 'b3', 'b4']) banc.getState().recruterLeHeros(engage(id));
    poserLesBlessures(banc.getState().party.find((h) => h.id === 'b2')!, { ...banc.getState().party.find((h) => h.id === 'b2')!.wounds, current: 0 });
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    frolerSansPerte(banc, 'b1');
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('la moitié tuée, sans plus : la bande teste et ne fuit pas', () => {
    const banc = rencontre();
    combattant(banc, 'b1').dead = true;
    frolerSansPerte(banc, 'b3');
    jouerLaDeroute(banc, 1);
    combattant(banc, 'b2').dead = true;
    frolerSansPerte(banc, 'b3');
    expect(fuyards(banc)).toEqual([]);
    expect(etapeDeDeroute(banc)).toMatchObject({ meta: { bande: 'groupe' } });
  });

  it('une perte sur cinq, sous le quart : aucun Test', () => {
    const banc = rencontre({}, ['b1', 'b2', 'b3', 'b4', 'b5']);
    abattre(banc, 'b2');
    expect(etapeDeDeroute(banc)).toBeUndefined();
  });

  it('Test raté : le groupe fuit, devant des adversaires qui ne courent pas', () => {
    const banc = rencontre();
    for (const id of mutants(banc)) combattant(banc, id).movement = 0;
    abattre(banc, 'b2');
    jouerLaDeroute(banc, 100);
    expect(fuyards(banc)).toEqual(['b1', 'b2', 'b3', 'b4']);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over?.groupe).toBe('fuite');
  });
});
