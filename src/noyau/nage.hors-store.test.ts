/**
 * La nage aux deux cœurs, sur des fiches de fixture : eau profonde, noyade, Esquive et Course à la nage, sauvetage, à pied et
 * en selle ; rattrapage du saut. LDB 09 l.370-374 ; LDB 18 l.342-344 ; CRB 032 l.21, l.45-53 ; #6977
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { faitsDe } from '../engine/faits';
import type { Coeur } from '../engine/modeleDeProgression';
import { suffocationAuRound } from '../engine/suffocation';
import type { Combatant } from '../engine/types';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { drainPendingLog } from './effets/journal';
import { computeMoveReach } from './combat/deplacement';
import { cheminMarchable } from './marcheDuGroupe';
import { cheminsDuGroupe, solsDuGroupe } from './monde/exploreNav';
import { type Scene } from './monde/scene';
import { placeCombatant } from './monde/spawn';
import { mountUp, testDuCavalier } from './mount';
import { noyesASecourir } from './nage';
import { sautsDuTour } from './saut';
import { defenseTestOf } from '../engine/modeDeCombat';
import { emptyScene } from './monde/sceneNeuve';

const COEURS = ['4e', '5e'] as const satisfies readonly Coeur[];
const NAGE_4E = { skill: { id: 'natation' }, remplace: ['athletisme'], coutDuPas: 2 };
/** Des fiches de fixture, de forme libre. */
const fiches = (...f: ({ id: string } & Record<string, unknown>)[]) => f;
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', fiches(
    { id: 'nage', type: 'regles', label: 'Nage de fixture', desc: '', source: sourceDuCoeur('4e'), nage: NAGE_4E,
      variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), nage: {
        ...NAGE_4E, remplace: ['athletisme', 'esquive'], sauvetage: {
          calme: { test: { skill: { id: 'calme' }, difficulty: 'intermediaire' } }, sauver: { test: { skill: { id: 'natation' }, difficulty: 'complexe' } },
          resister: { test: { characteristic: 'force', difficulty: 'intermediaire' } } } } }] },
  )),
};
const CATALOGUES: Record<Coeur, Catalogue> = { '4e': composer(LIVRE, { regles: {} }), '5e': composer(LIVRE, JEU_DE_TEST_5E.composition) };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
const NAGEUR = { skills: [{ id: 'natation', characteristic: 'force', advances: 10 }] } satisfies SurchargeDeCombattant;
const C = (camp: 'groupe' | 'ennemis', id: string, pos: { x: number; y: number }, over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos, movement: 4, characteristics: CHARS,
  weapons: [], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(20), advantage: elanFixe(0), engagedWith: [], psychState: [], ...over,
});

interface Champ { banc: Banc; cat: Catalogue; b: () => NonNullable<ReturnType<Banc['getState']>['battle']>; ici: (id: string) => Combatant }
/** Un combat ouvert au cœur `coeur`, au tour du premier de `combattants`, chacun posé sur `scene`. */
function champ(coeur: Coeur, combattants: Combatant[], scene: Scene): Champ {
  const cat = CATALOGUES[coeur];
  const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true });
  for (const c of combattants) if (c.pos) placeCombatant(c, scene, c.pos, cat);
  banc.setState({ mode: 'battle', scene, party: combattants.filter((c) => c.camp === 'groupe'), pendingCascade: null,
    battle: { combatants: combattants, order: combattants.map((c) => c.id), baseOrder: combattants.map((c) => c.id), turn: 0, round: 1, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false, zones: [] } as never });
  seedBattleRng(3);
  const b = () => banc.getState().battle!;
  return { banc, cat, b, ici: (id) => b().combatants.find((c) => c.id === id)! };
}

/** Les chutes dites de la rencontre, leurs dés joués : qui, et de combien de mètres. */
function chutesDe({ banc, b }: Champ): (string | number)[][] {
  const file = () => drainPendingLog(banc.getState, banc.setState).map((e) => e.entree);
  const avant = file();
  draineCascade(banc.getState);
  return faitsDe([...b().log.map((l) => l.entree), ...avant, ...file()]).flatMap((f) => (f.genre === 'chute' ? [[f.cible, f.valeur as number]] : []));
}

/** Une rive de 4 colonnes, puis l'eau. */
function rive(): Scene {
  const s = emptyScene('rive', 12, 5);
  s.layers[0].tiles = s.layers[0].tiles.map((t, i) => (i % 12 >= 4 ? 'eau' : t));
  return s;
}

describe.each(COEURS)('La nage, au cœur %s (LDB 09 l.370-374 ; CRB 032 l.45-49)', (coeur) => {
  it('qui sait nager entre dans l’eau, chaque case en coûtant deux ; les autres s’arrêtent à la rive', () => {
    const de = (over: object) => computeMoveReach(champ(coeur, [C('groupe', 'h', { x: 3, y: 2 }, over)], rive()).banc.getState as never);
    expect([de(NAGEUR).get('4,2'), de(NAGEUR).get('5,2'), de(NAGEUR).get('2,2')]).toEqual([2, 4, 1]);
    expect(de({}).has('4,2')).toBe(false);
  });
  it('dans l’eau, qui ne sait pas nager se noie, le nageur non, sauf hors de combat', () => {
    const noie = (over: object) => { const c = champ(coeur, [C('groupe', 'h', { x: 5, y: 2 }, over)], rive()); return suffocationAuRound(c.ici('h'), c.cat); };
    expect([noie({}), noie(NAGEUR), noie({ ...NAGEUR, conditions: [{ id: 'inconscient', value: 1 }] })]).toEqual([true, false, true]);
  });
  it('dans l’eau, l’Esquive se teste à la Natation au 5e seul', () => {
    const sujet = (x: number) => { const c = champ(coeur, [C('groupe', 'h', { x, y: 2 }, NAGEUR)], rive()); return defenseTestOf(c.ici('h'), 'esquive', undefined, undefined, c.cat).skill?.id; };
    expect([sujet(5), sujet(2)]).toEqual([coeur === '5e' ? 'natation' : 'esquive', 'esquive']);
  });
  it('dans l’eau, le Test à l’Athlétisme se fait à la Natation, en selle à Chevaucher', () => {
    const c = champ(coeur, [C('groupe', 'h', { x: 5, y: 2 }, NAGEUR), C('groupe', 'm', { x: 7, y: 2 }, { mountable: true, size: 'grande' })], rive());
    const sujet = () => testDuCavalier(c.b(), c.ici('h'), { skill: { id: 'athletisme' } }, c.cat).skill?.id;
    expect(sujet()).toBe('natation');
    mountUp(c.ici('h'), c.ici('m'), [], c.cat);
    expect(sujet()).toBe('chevaucher');
  });
  it('en selle, il prend la place de sa monture : sur la rive, il n’est plus dans l’eau', () => {
    const c = champ(coeur, [C('groupe', 'h', { x: 4, y: 2 }), C('groupe', 'm', { x: 3, y: 2 }, { mountable: true, size: 'grande', movement: 8, traits: [{ id: 'dresse-monture' }] }), C('ennemis', 'e', { x: 0, y: 4 })], rive());
    expect(c.ici('h').dansLEau).toBe(true);
    c.banc.getState().monterEnSelle('m');
    expect(c.ici('h')).toMatchObject({ mountId: 'm', pos: { x: 3, y: 2 } });
    expect(c.ici('h').dansLEau).toBeUndefined();
  });
  it('le déplacement annulé rend sa place et ce qu’elle vaut : le nageur revenu à terre n’est plus dans l’eau', () => {
    const c = champ(coeur, [C('groupe', 'h', { x: 3, y: 2 }, NAGEUR), C('ennemis', 'e', { x: 0, y: 4 })], rive());
    c.banc.getState().cliquerLaCase({ x: 5, y: 2 }, undefined, { confirm: true });
    expect(c.ici('h')).toMatchObject({ pos: { x: 5 }, dansLEau: true });
    c.banc.getState().annulerLeDeplacement();
    expect(c.ici('h').pos).toMatchObject({ x: 3 });
    expect(c.ici('h').dansLEau).toBeUndefined();
  });
});

describe('Le sauvetage d’un noyé (CRB 032 l.49)', () => {
  const NOYE = { x: 4, y: 2 };
  const scene = (noye: object = {}) => champ('5e', [C('groupe', 'h', { x: 3, y: 2 }, NAGEUR), C('groupe', 'n', NOYE, noye), C('ennemis', 'e', { x: 0, y: 4 })], rive());
  const etape = (c: Champ) => { const pc = c.banc.getState().pendingCascade; return pc?.participants[pc.cursor]; };
  /** Joue l'étape ouverte au d100 `de`. */
  function jouer(c: Champ, de: number): void {
    const { id } = etape(c)!;
    c.banc.getState().jetLancer('cascade', id);
    c.banc.getState().jetImposerLeResultat('cascade', de, id);
    c.banc.getState().jetValider('cascade');
  }

  it('la victime calme, le sauveteur nage : elle gagne la rive et ne se noie plus', () => {
    const c = scene();
    expect(noyesASecourir(c.banc.getState().scene, c.b(), c.ici('h'), c.cat).map((x) => x.id)).toEqual(['n']);
    c.banc.getState().secourirUnNoye('n');
    expect([c.b().acted, etape(c)?.kind, etape(c)?.actorId]).toEqual([true, 'calmeDuNoye', 'n']);
    jouer(c, 11);
    expect([etape(c)?.kind, etape(c)?.actorId, etape(c)?.difficulty, etape(c)?.meta?.opposed]).toEqual(['sauvetageDuNoye', 'h', 'complexe', undefined]);
    jouer(c, 11);
    expect(c.ici('n').dansLEau).toBeUndefined();
    expect(c.ici('n').pos!.x).toBeLessThan(4);
  });
  it('la victime se débat : le sauvetage s’oppose à sa Force ; raté, elle reste dans l’eau', () => {
    const c = scene();
    c.banc.getState().secourirUnNoye('n');
    jouer(c, 95);
    expect(etape(c)?.meta?.opposed?.test).toEqual({ characteristic: 'force' });
    jouer(c, 95);
    expect(c.ici('n')).toMatchObject({ dansLEau: true, pos: NOYE });
  });
  it.each([[95, 11, 2], [5, 95, 1]])('la Force de la victime, tombée à %i contre la Natation à %i, joue son issue propre, une fois (LDB 12 l.160)', (de, natation, attendu) => {
    const c = scene({ activeEffects: [{ label: 'Dépit de fixture', bonus: 0, duration: { scale: 'permanent' }, effects: [{ trigger: 'onOwnTestFailed', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' } }] } } }] } as never] });
    c.banc.getState().secourirUnNoye('n');
    imposerLesD100(de, de);
    jouer(c, 95);
    jouer(c, natation);
    expect(c.ici('n').conditions.find((x) => x.id === 'aveugle')?.value, 'un pour son Calme raté').toBe(attendu);
  });
  it('une victime inconsciente ne se débat pas : le sauveteur nage aussitôt', () => {
    const c = scene({ conditions: [{ id: 'inconscient', value: 1 }] });
    c.banc.getState().secourirUnNoye('n');
    expect(etape(c)?.kind).toBe('sauvetageDuNoye');
  });
  it('en selle, la plus basse de Natation et Chevaucher ; raté, le sauveteur tombe de sa monture, une fois', () => {
    const enSelle = (chevaucher: number) => {
      const c = champ('5e', [C('groupe', 'h', { x: 3, y: 2 }, { skills: [...NAGEUR.skills, { id: 'chevaucher', characteristic: 'agilite', advances: chevaucher }] }), C('groupe', 'm', { x: 3, y: 2 }, { mountable: true, size: 'grande' }),
        C('groupe', 'n', NOYE, { conditions: [{ id: 'inconscient', value: 1 }] }), C('ennemis', 'e', { x: 0, y: 4 })], rive());
      mountUp(c.ici('h'), c.ici('m'), [], c.cat);
      c.banc.getState().secourirUnNoye('n');
      return c;
    };
    const teste = (c: Champ) => JSON.stringify(etape(c)?.teste ?? etape(c)?.candidats);
    expect(teste(enSelle(5))).toContain('chevaucher');
    expect(teste(enSelle(30))).toContain('natation');
    const c = enSelle(5);
    jouer(c, 98);
    expect(c.ici('h').mountId).toBeUndefined();
    expect(chutesDe(c)).toEqual([['h', 2]]);
  });
  it('au 4e, aucun sauvetage n’est réglé', () => {
    const c = champ('4e', [C('groupe', 'h', { x: 3, y: 2 }, NAGEUR), C('groupe', 'n', NOYE), C('ennemis', 'e', { x: 0, y: 4 })], rive());
    expect(noyesASecourir(c.banc.getState().scene, c.b(), c.ici('h'), c.cat)).toEqual([]);
    c.banc.getState().secourirUnNoye('n');
    expect(c.b().acted).toBe(false);
  });
  it('hors de l’eau, personne à secourir', () => {
    const c = champ('5e', [C('groupe', 'h', { x: 3, y: 2 }, NAGEUR), C('groupe', 'n', { x: 2, y: 2 }), C('ennemis', 'e', { x: 0, y: 4 })], rive());
    c.banc.getState().secourirUnNoye('n');
    expect(c.b().acted).toBe(false);
  });
});

describe.each(COEURS)('Le groupe à la nage, au cœur %s (LDB 09 l.372-374 ; CRB 032 l.47)', (coeur) => {
  /** Une rivière de deux colonnes, en 4 et 5, et le groupe `party` au bord, en (3,2). */
  function auBord(party: Combatant[], partyPos = { x: 3, y: 2 }): Banc {
    const s = emptyScene('riviere', 9, 5);
    s.layers[0].tiles = s.layers[0].tiles.map((t, i) => ([4, 5].includes(i % 9) ? 'eau' : t));
    const banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur], desFixes: true });
    banc.setState({ mode: 'exploration', scene: s, party, partyPos, dialogue: null, battle: null } as never);
    return banc;
  }
  const nageur = (id: string) => C('groupe', id, { x: 0, y: 0 }, NAGEUR), autre = (id: string, over: object = {}) => C('groupe', id, { x: 0, y: 0 }, over);
  const chemin = (banc: Banc) => { const s = banc.getState(); return cheminsDuGroupe(s.scene!, s.partyPos, s.party, s.catalogue).vers({ x: 7, y: 2 }); };

  it('chacun sait nager : le groupe traverse, et y marche pas à pas', () => {
    const banc = auBord([nageur('a'), nageur('b')]);
    const trajet = chemin(banc)!;
    expect(trajet).toHaveLength(5);
    const { scene, party, partyPos, catalogue } = banc.getState();
    expect(cheminMarchable(scene!, trajet, catalogue, solsDuGroupe(scene!, partyPos, party, catalogue))).toBe(true);
    for (const p of trajet.slice(1)) banc.getState().deplacerLeGroupe(p);
    expect(banc.getState().partyPos).toMatchObject({ x: 7, y: 2 });
  });
  it('un seul ne sait pas : la rivière arrête le groupe ; à terre, il ne compte pas', () => {
    const banc = auBord([nageur('a'), autre('b')]);
    expect(chemin(banc)).toBeNull();
    banc.getState().deplacerLeGroupe({ x: 4, y: 2 });
    expect([banc.getState().partyPos, banc.getState().refus?.raison]).toEqual([{ x: 3, y: 2 }, { motif: 'horsDePas' }]);
    expect(chemin(auBord([nageur('a'), autre('b', { wounds: { current: 0, max: 20 } })]))).not.toBeNull();
    expect(chemin(auBord([]))).toBeNull();
  });
  it('déjà dans l’eau, le groupe en sort', () => {
    expect(chemin(auBord([autre('a')], { x: 4, y: 2 }))).not.toBeNull();
  });
});

describe('Rattraper le sauteur (CRB 032 l.21)', () => {
  /** Deux plateformes à 4 m, un gouffre d'une case entre (1,1) et (3,1). */
  function gouffre(): Scene {
    const s = emptyScene('gouffre', 5, 3);
    const vide = (i: number) => i % 5 === 2;
    s.layers.push({ z: 1, tiles: Array.from({ length: 15 }, (_, i) => (vide(i) ? 'vide' : 'plancher')), height: Array.from({ length: 15 }, (_, i) => (vide(i) ? 0 : 4)) });
    return s;
  }
  const ATHLETE: SurchargeDeCombattant = { skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 20 }] };
  const rattrapeur = (coeur: Coeur, ...autres: Combatant[]) => {
    const c = champ(coeur, [C('groupe', 'h', { x: 1, y: 1 }, { movement: 8 }), ...autres], gouffre());
    for (const x of c.b().combatants) x.pos = { ...x.pos!, z: 1, h: 4 };
    const saut = sautsDuTour(c.banc.getState().scene, c.b(), c.ici('h'), c.cat).find((s) => s.arrivee.x === 3 && s.arrivee.y === 1);
    return /"testeur":"(\w+)"/.exec(JSON.stringify((saut!.plan as { flow?: { echec?: unknown } }).flow!.echec))?.[1];
  };
  it('au 5e, un échec à 0 DR ouvre le Test du meilleur allié au contact ; ni un ennemi, ni un allié inconscient, ni au 4e', () => {
    const a = () => C('groupe', 'a', { x: 1, y: 0 }), b = () => C('groupe', 'b', { x: 3, y: 0 }, ATHLETE);
    expect(rattrapeur('5e', a(), b())).toBe('b');
    expect(rattrapeur('5e', a())).toBe('a');
    expect(rattrapeur('5e', C('ennemis', 'e', { x: 1, y: 0 }, ATHLETE))).toBeUndefined();
    expect(rattrapeur('5e', C('groupe', 'k', { x: 1, y: 0 }, { ...ATHLETE, conditions: [{ id: 'inconscient', value: 1 }] }))).toBeUndefined();
    expect(rattrapeur('4e', a(), b())).toBeUndefined();
  });
});
