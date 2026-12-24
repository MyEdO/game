/**
 * L'escalade en combat et la nage aux deux cœurs, sur des fiches de fixture : mètres gravis, Action, mains
 * libres, prise tenue, redescendue et lâchée ; eau profonde, noyade, Esquive et Course à la nage, sauvetage, à pied et en
 * selle ; rattrapage du saut. LDB 09 l.372-376 ; LDB 15 l.55-57, l.80 ; LDB 18 l.344-346 ; CRB 032 l.13-17, l.21, l.45-53 ; #6977
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { defenseTestOf } from '../engine/combat';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/conditions';
import { elanFixe } from '../engine/elan.testkit';
import { faitsDe } from '../engine/faits';
import type { Coeur } from '../engine/modeleDeProgression';
import { suffocationAuRound } from '../engine/suffocation';
import type { Combatant, Weapon } from '../engine/types';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { drainPendingLog } from './combatEffects';
import { checkBattleOver, computeMoveReach, poserLeRecul } from './combatFlow';
import { cheminMarchable } from './marcheDuGroupe';
import { cheminsDuGroupe } from './monde/exploreNav';
import { emptyScene, type Scene } from './monde/scene';
import { placeCombatant } from './monde/spawn';
import { mountUp, testDuCavalier } from './mount';
import { noyesASecourir } from './nage';
import { sautsDuTour } from './saut';

const COEURS = ['4e', '5e'] as const satisfies readonly Coeur[];
const testDe = (id: string, skill: string, difficulty: string) => ({ id, label: id, source: sourceDuCoeur('4e'), test: { skill: { id: skill }, difficulty } });
const GRIMPER = [testDe('vite', 'escalade', 'accessible'), testDe('paroi', 'escalade', 'intermediaire')];
const NAGE_4E = { competence: { id: 'natation' }, remplace: ['athletisme'], eauxProfondes: ['eau'], coutDuPas: 2 };
/** Des fiches de fixture, de forme libre. */
const fiches = (...f: ({ id: string } & Record<string, unknown>)[]) => f;
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', fiches(
    { id: 'escalade', type: 'regles', label: 'Escalade de fixture', desc: '', source: sourceDuCoeur('4e'), tests: GRIMPER,
      variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), tests: GRIMPER.map((t) => ({ ...t, source: sourceDuCoeur('5e') })) }] },
    { id: 'nage', type: 'regles', label: 'Nage de fixture', desc: '', source: sourceDuCoeur('4e'), nage: NAGE_4E,
      variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), nage: {
        ...NAGE_4E, remplace: ['athletisme', 'esquive'], sauvetage: {
          calme: { test: { skill: { id: 'calme' }, difficulty: 'intermediaire' } }, sauver: { test: { skill: { id: 'natation' }, difficulty: 'complexe' } },
          resister: { test: { characteristic: 'force', difficulty: 'intermediaire' } } } } }] },
  )),
};
const CATALOGUES: Record<Coeur, Catalogue> = { '4e': composer(LIVRE, { regles: {} }), '5e': composer(LIVRE, JEU_DE_TEST_5E.composition) };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const NAGEUR = { skills: [{ id: 'natation', characteristic: 'force', advances: 10 }] };
const C = (kind: 'heros' | 'ennemi', id: string, pos: { x: number; y: number }, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, kind, ...(kind === 'heros' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos, movement: 4, characteristics: CHARS,
  weapons: [], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(20), advantage: elanFixe(0), engagedWith: [], psychState: [], ...over,
}) as unknown as Combatant);

interface Champ { banc: Banc; cat: Catalogue; b: () => NonNullable<ReturnType<Banc['getState']>['battle']>; ici: (id: string) => Combatant }
/** Un combat ouvert au cœur `coeur`, au tour du premier de `combattants`, chacun posé sur `scene`. */
function champ(coeur: Coeur, combattants: Combatant[], scene: Scene): Champ {
  const cat = CATALOGUES[coeur];
  const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true });
  for (const c of combattants) if (c.pos && !c.escalade) placeCombatant(c, scene, c.pos, cat);
  banc.setState({ mode: 'battle', scene, party: combattants.filter((c) => c.kind === 'heros'), pendingCascade: null,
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

const PIED = { x: 2, y: 1 }, SOMMET = { x: 2, y: 0 };
/** Une arête de grimpe au nord de (2,1), `metres` de haut. */
function falaise(metres: number, kind: 'ladder' | 'surface'): Scene {
  const s = emptyScene('falaise', 8, 4);
  s.layers[0].height = Array.from({ length: 32 }, (_, i) => (i === 2 ? metres : 0));
  s.walls = [{ ...PIED, side: 'N', climb: { kind } }];
  return s;
}
const grimper = ({ banc }: Champ): void => banc.getState().franchirLArete(SOMMET, 'escalade');
/** Impose le d100 `de` au Test ouvert et le valide ; rend son DR. */
function tomber({ banc }: Champ, de: number): number {
  banc.getState().jetLancer('test');
  banc.getState().jetImposerLeResultat('test', de);
  const { sl } = banc.getState().pendingTest!;
  banc.getState().jetValider('test');
  return sl;
}

describe.each(COEURS)('L’escalade en combat, au cœur %s (LDB 15 l.55-57 ; CRB 032 l.13-15)', (coeur) => {
  const seul = (metres: number, kind: 'ladder' | 'surface', over: object = {}) => champ(coeur, [C('heros', 'h', PIED, over), C('ennemi', 'e', { x: 7, y: 3 })], falaise(metres, kind));

  it('l’échelle : le Mouvement d’abord, une arme en main, puis l’Action donne le Mouvement et le DR de plus', () => {
    const c = seul(30, 'ladder', { weapons: [EPEE] });
    grimper(c);
    expect(c.ici('h').escalade).toEqual({ vers: SOMMET, metres: 4 });
    expect(c.b().acted).toBe(false);
    grimper(c);
    expect(c.b().acted).toBe(true);
    const dr = tomber(c, 21);
    expect(dr).toBeGreaterThan(0);
    expect(c.ici('h').escalade?.metres).toBe(4 + 4 + dr);
  });
  it.each([[75, 40, true], [97, 10, false]])('l’échelle, le Test raté au d100 %i sous %i de Force : le DR négatif raccourcit le gain, plancher 0, sans chute', (de, force, gagne) => {
    const c = seul(30, 'ladder', { weapons: [EPEE], characteristics: { ...CHARS, force } });
    grimper(c);
    grimper(c);
    const { pendingTest, pendingCascade } = c.banc.getState();
    expect([pendingTest!.escalade?.chute, pendingCascade!.participants[pendingCascade!.cursor].stake]).toMatchObject([undefined, { key: { kind: 'escalade-combat-vite' }, values: { base: 4, reste: 26 } }]);
    const dr = tomber(c, de);
    expect(dr).toBeLessThan(0);
    expect(4 + dr > 0).toBe(gagne);
    expect(c.ici('h').escalade).toEqual({ vers: SOMMET, metres: 4 + Math.max(0, 4 + dr) });
    expect([c.b().acted, c.banc.getState().pendingCascade ?? null, c.ici('h').wounds.current]).toEqual([true, null, 20]);
  });
  it('la paroi : les deux mains libres, l’Action, la moitié du Mouvement et le DR ; le Mouvement reste entier', () => {
    const arme = seul(12, 'surface', { weapons: [EPEE] });
    grimper(arme);
    expect(arme.banc.getState().refus?.raison).toEqual({ motif: 'mainsPrises', qui: 'h' });
    expect(arme.b().acted).toBe(false);
    const c = seul(12, 'surface');
    grimper(c);
    expect(c.b()).toMatchObject({ acted: true, movementUsed: 0 });
    const dr = tomber(c, 21);
    expect(c.ici('h')).toMatchObject({ pos: PIED, escalade: { vers: SOMMET, metres: 2 + dr } });
  });
  it('à mi-paroi il ne marche plus ; il redescend par son geste', () => {
    const c = champ(coeur, [C('heros', 'h', PIED, { escalade: { vers: SOMMET, metres: 3 } }), C('ennemi', 'e', { x: 7, y: 3 })], falaise(12, 'ladder'));
    expect(computeMoveReach(c.banc.getState as never).size).toBe(0);
    c.banc.getState().redescendre();
    expect(c.ici('h').escalade).toBeUndefined();
    expect(c.ici('h').pos).toMatchObject(PIED);
    c.banc.getState().redescendre();
    expect(c.banc.getState().refus?.raison).toEqual({ motif: 'pasEnEscalade', qui: 'h' });
  });
});

describe.each(COEURS)('Lâcher l’arête, au cœur %s (LDB 15 l.80 ; CRB 037 l.45)', (coeur) => {
  /** Le grimpeur `h`, accroché à 8 m d'une paroi de 12 m, au tour de `p`. */
  const accroche = (over: object = {}) => champ(coeur, [C('heros', 'p', { x: 6, y: 3 }), C('heros', 'h', PIED, { escalade: { vers: SOMMET, metres: 8 }, ...over }), C('ennemi', 'e', { x: 7, y: 0 })], falaise(12, 'surface'));

  it.each(['inconscient', 'mort'])('qui n’est plus en état (%s) ne tient plus ; inconscient, il tombe de sa hauteur au pied', (etat) => {
    const c = accroche(etat === 'mort' ? { dead: true } : {});
    if (etat !== 'mort') poserLEtat(c.ici('h'), etat, 1, c.cat, { auteur: null });
    checkBattleOver(c.banc.getState as never, c.banc.setState as never);
    if (etat === 'mort') return void expect(chutesDe(c)).toEqual([]);
    expect(c.ici('h').escalade).toBeUndefined();
    expect(c.ici('h').pos).toMatchObject(PIED);
    expect(chutesDe(c)).toEqual([['h', 8]]);
  });
  it('debout, il tient ; poussé, il tombe de sa hauteur', () => {
    const c = accroche();
    checkBattleOver(c.banc.getState as never, c.banc.setState as never);
    expect(c.ici('h').escalade?.metres).toBe(8);
    poserLeRecul(c.banc.getState as never, c.banc.setState as never, c.ici('h'), { dest: { x: 3, y: 1 }, chemin: [{ x: 3, y: 1 }] });
    expect(c.ici('h').escalade).toBeUndefined();
    expect(chutesDe(c)).toEqual([['h', 8]]);
  });
  it('qui descend et lâche tombe du reste de l’arête, à son pied', () => {
    const c = champ(coeur, [C('heros', 'p', { x: 6, y: 3 }), C('heros', 'h', SOMMET, { escalade: { vers: PIED, metres: 3 } }), C('ennemi', 'e', { x: 7, y: 0 })], falaise(12, 'surface'));
    poserLEtat(c.ici('h'), 'inconscient', 1, c.cat, { auteur: null });
    checkBattleOver(c.banc.getState as never, c.banc.setState as never);
    expect(chutesDe(c)).toEqual([['h', 9]]);
    expect(c.ici('h').pos).toMatchObject(PIED);
  });
  it('à mi-paroi, il ne se met pas en selle', () => {
    const c = champ(coeur, [C('heros', 'h', PIED, { escalade: { vers: SOMMET, metres: 3 } }), C('heros', 'm', { x: 3, y: 1 }, { mountable: true, size: 'grande', movement: 8 }), C('ennemi', 'e', { x: 7, y: 3 })], falaise(12, 'ladder'));
    c.banc.getState().monterEnSelle('m');
    expect([c.ici('h').mountId, c.ici('h').escalade?.metres]).toEqual([undefined, 3]);
    expect(c.banc.getState().refus?.raison).toEqual({ motif: 'enEscalade', qui: 'h' });
  });
});

/** Une rive de 4 colonnes, puis l'eau. */
function rive(): Scene {
  const s = emptyScene('rive', 12, 5);
  s.layers[0].tiles = s.layers[0].tiles.map((t, i) => (i % 12 >= 4 ? 'eau' : t));
  return s;
}

describe.each(COEURS)('La nage, au cœur %s (LDB 09 l.372-376 ; CRB 032 l.45-49)', (coeur) => {
  it('qui sait nager entre dans l’eau, chaque case en coûtant deux ; les autres s’arrêtent à la rive', () => {
    const de = (over: object) => computeMoveReach(champ(coeur, [C('heros', 'h', { x: 3, y: 2 }, over)], rive()).banc.getState as never);
    expect([de(NAGEUR).get('4,2'), de(NAGEUR).get('5,2'), de(NAGEUR).get('2,2')]).toEqual([2, 4, 1]);
    expect(de({}).has('4,2')).toBe(false);
  });
  it('dans l’eau, qui ne sait pas nager se noie, le nageur non, sauf hors de combat', () => {
    const noie = (over: object) => { const c = champ(coeur, [C('heros', 'h', { x: 5, y: 2 }, over)], rive()); return suffocationAuRound(c.ici('h'), c.cat); };
    expect([noie({}), noie(NAGEUR), noie({ ...NAGEUR, conditions: [{ id: 'inconscient', value: 1 }] })]).toEqual([true, false, true]);
  });
  it('dans l’eau, l’Esquive se teste à la Natation au 5e seul', () => {
    const sujet = (x: number) => { const c = champ(coeur, [C('heros', 'h', { x, y: 2 }, NAGEUR)], rive()); return defenseTestOf(c.ici('h'), 'esquive', undefined, undefined, c.cat).skill?.id; };
    expect([sujet(5), sujet(2)]).toEqual([coeur === '5e' ? 'natation' : 'esquive', 'esquive']);
  });
  it('dans l’eau, le Test à l’Athlétisme se fait à la Natation, en selle à Chevaucher', () => {
    const c = champ(coeur, [C('heros', 'h', { x: 5, y: 2 }, NAGEUR), C('heros', 'm', { x: 7, y: 2 }, { mountable: true, size: 'grande' })], rive());
    const sujet = () => testDuCavalier(c.b(), c.ici('h'), { skill: { id: 'athletisme' } }, c.cat).skill?.id;
    expect(sujet()).toBe('natation');
    mountUp(rive(), c.ici('h'), c.ici('m'), [], c.cat);
    expect(sujet()).toBe('chevaucher');
  });
  it('en selle, il prend la place de sa monture : sur la rive, il n’est plus dans l’eau', () => {
    const c = champ(coeur, [C('heros', 'h', { x: 4, y: 2 }), C('heros', 'm', { x: 3, y: 2 }, { mountable: true, size: 'grande', movement: 8 }), C('ennemi', 'e', { x: 0, y: 4 })], rive());
    expect(c.ici('h').dansLEau).toBe(true);
    c.banc.getState().monterEnSelle('m');
    console.log('DBG', coeur, JSON.stringify(c.banc.getState().refus), JSON.stringify(c.ici('h')));
    expect(c.ici('h')).toMatchObject({ mountId: 'm', pos: { x: 3, y: 2 } });
    expect(c.ici('h').dansLEau).toBeUndefined();
  });
  it('le déplacement annulé rend sa place et ce qu’elle vaut : le nageur revenu à terre n’est plus dans l’eau', () => {
    const c = champ(coeur, [C('heros', 'h', { x: 3, y: 2 }, NAGEUR), C('ennemi', 'e', { x: 0, y: 4 })], rive());
    c.banc.getState().cliquerLaCase({ x: 5, y: 2 }, undefined, { confirm: true });
    expect(c.ici('h')).toMatchObject({ pos: { x: 5 }, dansLEau: true });
    c.banc.getState().annulerLeDeplacement();
    expect(c.ici('h').pos).toMatchObject({ x: 3 });
    expect(c.ici('h').dansLEau).toBeUndefined();
  });
});

describe('Le sauvetage d’un noyé (CRB 032 l.49)', () => {
  const NOYE = { x: 4, y: 2 };
  const scene = (noye: object = {}) => champ('5e', [C('heros', 'h', { x: 3, y: 2 }, NAGEUR), C('heros', 'n', NOYE, noye), C('ennemi', 'e', { x: 0, y: 4 })], rive());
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
  it('une victime inconsciente ne se débat pas : le sauveteur nage aussitôt', () => {
    const c = scene({ conditions: [{ id: 'inconscient', value: 1 }] });
    c.banc.getState().secourirUnNoye('n');
    expect(etape(c)?.kind).toBe('sauvetageDuNoye');
  });
  it('en selle, la plus basse de Natation et Chevaucher ; raté, le sauveteur tombe de sa monture, une fois', () => {
    const enSelle = (chevaucher: number) => {
      const c = champ('5e', [C('heros', 'h', { x: 3, y: 2 }, { skills: [...NAGEUR.skills, { id: 'chevaucher', characteristic: 'agilite', advances: chevaucher }] }), C('heros', 'm', { x: 3, y: 2 }, { mountable: true, size: 'grande' }),
        C('heros', 'n', NOYE, { conditions: [{ id: 'inconscient', value: 1 }] }), C('ennemi', 'e', { x: 0, y: 4 })], rive());
      mountUp(rive(), c.ici('h'), c.ici('m'), [], c.cat);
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
    const c = champ('4e', [C('heros', 'h', { x: 3, y: 2 }, NAGEUR), C('heros', 'n', NOYE), C('ennemi', 'e', { x: 0, y: 4 })], rive());
    expect(noyesASecourir(c.banc.getState().scene, c.b(), c.ici('h'), c.cat)).toEqual([]);
    c.banc.getState().secourirUnNoye('n');
    expect(c.b().acted).toBe(false);
  });
  it('hors de l’eau, personne à secourir', () => {
    const c = champ('5e', [C('heros', 'h', { x: 3, y: 2 }, NAGEUR), C('heros', 'n', { x: 2, y: 2 }), C('ennemi', 'e', { x: 0, y: 4 })], rive());
    c.banc.getState().secourirUnNoye('n');
    expect(c.b().acted).toBe(false);
  });
});

describe.each(COEURS)('Le groupe à la nage, au cœur %s (LDB 09 l.374-376 ; CRB 032 l.47)', (coeur) => {
  /** Une rivière de deux colonnes, en 4 et 5, et le groupe `party` au bord, en (3,2). */
  function auBord(party: Combatant[], partyPos = { x: 3, y: 2 }): Banc {
    const s = emptyScene('riviere', 9, 5);
    s.layers[0].tiles = s.layers[0].tiles.map((t, i) => ([4, 5].includes(i % 9) ? 'eau' : t));
    const banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur], desFixes: true });
    banc.setState({ mode: 'exploration', scene: s, party, partyPos, dialogue: null, battle: null } as never);
    return banc;
  }
  const nageur = (id: string) => C('heros', id, { x: 0, y: 0 }, NAGEUR), autre = (id: string, over: object = {}) => C('heros', id, { x: 0, y: 0 }, over);
  const chemin = (banc: Banc) => { const s = banc.getState(); return cheminsDuGroupe(s.scene!, s.partyPos, s.party, s.catalogue).vers({ x: 7, y: 2 }); };

  it('chacun sait nager : le groupe traverse, et y marche pas à pas', () => {
    const banc = auBord([nageur('a'), nageur('b')]);
    const trajet = chemin(banc)!;
    expect(trajet).toHaveLength(5);
    expect(cheminMarchable(banc.getState(), banc.getState().scene!, trajet)).toBe(true);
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
  const ATHLETE = { skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 20 }] };
  const rattrapeur = (coeur: Coeur, ...autres: Combatant[]) => {
    const c = champ(coeur, [C('heros', 'h', { x: 1, y: 1 }, { movement: 8 }), ...autres], gouffre());
    for (const x of c.b().combatants) x.pos = { ...x.pos!, z: 1 };
    const saut = sautsDuTour(c.banc.getState().scene, c.b(), c.ici('h'), c.cat).find((s) => s.arrivee.x === 3 && s.arrivee.y === 1);
    return /"testeur":"(\w+)"/.exec(JSON.stringify((saut!.plan as { flow?: { echec?: unknown } }).flow!.echec))?.[1];
  };
  it('au 5e, un échec à 0 DR ouvre le Test du meilleur allié au contact ; ni un ennemi, ni un allié inconscient, ni au 4e', () => {
    const a = () => C('heros', 'a', { x: 1, y: 0 }), b = () => C('heros', 'b', { x: 3, y: 0 }, ATHLETE);
    expect(rattrapeur('5e', a(), b())).toBe('b');
    expect(rattrapeur('5e', a())).toBe('a');
    expect(rattrapeur('5e', C('ennemi', 'e', { x: 1, y: 0 }, ATHLETE))).toBeUndefined();
    expect(rattrapeur('5e', C('heros', 'k', { x: 1, y: 0 }, { ...ATHLETE, conditions: [{ id: 'inconscient', value: 1 }] }))).toBeUndefined();
    expect(rattrapeur('4e', a(), b())).toBeUndefined();
  });
});
