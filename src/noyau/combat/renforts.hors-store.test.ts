/**
 * Les déclencheurs de scène et les évènements de Round jouent en combat, et une rencontre y entre en renfort
 * (MyEdO/game#5211) : enrôlée comme à l'ouverture, elle prend son rang d'Initiative. Pratique des livres : « Un zombie arrive
 * en renfort dès le deuxième Round de combat, un autre arrive au troisième Round » (MSR 21 l.39). Rang et égalités : LDB 13 l.21-31 ; CRB 033 l.21-29.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { draineEtapes } from '../cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel, ouvrirLeCombat } from '../combatDeTest.testkit';
import { applyZoneCrossings } from '../combatPlacement';
import { checkTriggers } from '../effets/declencheurs';
import { refusDOuvrirLeFlow } from '../effets/effets';
import { refusDEngagerLaRencontre } from '../effets/refus';
import { marqueDuDeclencheur } from '../monde/decouvertePorteSecrete';
import { buildEncounter, type AuthoredEnemy } from '../monde/encounterAuthoring';
import type { EncounterDef, Scene, Trigger } from '../monde/scene';
import { testScene } from '../../scenes/scene.testkit';
import { isOutOfAction } from '../../engine/poseDesEtats';
import type { Combatant } from '../../engine/types';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import { checkBattleOver } from './finDeCombat';
import { gravir } from './paroi';
import { jouerLaFinDuRound } from './passageDuTour';

let banc: Banc;
const g = () => banc.getState();
const bataille = () => g().battle!;
const qui = (id: string): Combatant => bataille().combatants.find((c) => c.id === id)!;
const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
const engager = (...ids: string[]): FlowDeScene => ({ kind: 'sequence', etapes: ids.map((id) => ({ kind: 'effet', effet: { type: 'startCombat', encounter: { id } } })) });
const mutant = (x: number, y: number, reste: Partial<AuthoredEnemy> = {}): AuthoredEnemy => ({ creature: { id: 'mutant' }, pos: { x, y }, ...reste } as AuthoredEnemy);

/** La scène du banc, ses rencontres `renforts` en plus, ses déclencheurs `triggers`, et `enc-mutants` complétée de `principale`. */
function scene({ renforts = [], triggers = [], principale = {} }: { renforts?: Parameters<typeof buildEncounter>[0][]; triggers?: Trigger[]; principale?: Partial<EncounterDef> } = {}): Scene {
  const base = testScene();
  const faites = renforts.map(buildEncounter);
  return {
    ...base, triggers, entities: [...base.entities, ...faites.flatMap((f) => f.entities)],
    encounters: [{ ...base.encounters[0], ...principale }, ...faites.map((f) => f.encounter)],
  };
}

/** Le combat `enc-mutants` de `sc`, le héros `h` en (6,10) à son tour, les trois mutants au loin. */
function combattre(sc: Scene): string {
  const h = heroDuDuel();
  ouvrirLeCombat(banc, sc, [h], 'enc-mutants');
  donnerUnTourNeuf(banc, h.id, { movedPreAction: false });
  return h.id;
}
/** Ouvre le Round `round`, ses fenêtres résolues. */
function ouvrirLeRound(round: number): void {
  jouerLaFinDuRound(g, banc.setState, { round, lignes: [] });
  draineEtapes(g, 60);
}
const marcher = (x: number, y: number): void => { g().cliquerLaCase({ x, y }); g().cliquerLaCase({ x, y }); };
const zone = (id: string, camp: Trigger['camp'], flow: FlowDeScene, reste: Partial<Trigger> = {}): Trigger => ({ id, rect: { x: 4, y: 9, w: 1, h: 3 }, flow, ...(camp ? { camp } : {}), ...reste });

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true }); });

describe('un déclencheur de zone en combat', () => {
  it('joue à l’entrée d’un combattant de son camp, une fois s’il le dit, et jamais sans camp', () => {
    combattre(scene({ triggers: [zone('groupe', 'groupe', drapeau('g'), { once: true }), zone('ennemis', 'ennemis', drapeau('e')), zone('exploration', undefined, drapeau('x'))] }));
    marcher(3, 10);
    expect(g().flags).toMatchObject({ g: true, [marqueDuDeclencheur('groupe')]: true });
    expect([g().flags.e, g().flags.x]).toEqual([undefined, undefined]);
  });

  it('le camp des ennemis joue le sien, sous sa condition', () => {
    combattre(scene({ triggers: [zone('ennemis', 'ennemis', drapeau('e')), zone('fermee', 'ennemis', drapeau('f'), { when: { kind: 'flag', expr: 'jamais' } }), zone('groupe', 'groupe', drapeau('g'))] }));
    const e = bataille().combatants.find((c) => c.camp === 'ennemis')!;
    e.pos = { x: 4, y: 10 };
    expect(applyZoneCrossings(g, banc.setState, e, { x: 5, y: 10 }, [e.pos])).toBe(true);
    expect([g().flags.e, g().flags.f, g().flags.g]).toEqual([true, undefined, undefined]);
  });

  it('en exploration, celui du camp des ennemis se tait', () => {
    banc.setState({ screen: 'campaign', party: [heroDuDuel()] });
    g().lancerLaScene(scene({ triggers: [zone('ennemis', 'ennemis', drapeau('e')), zone('groupe', 'groupe', drapeau('g')), zone('exploration', undefined, drapeau('x'))] }));
    banc.setState({ partyPos: { x: 4, y: 10 } });
    checkTriggers(g, banc.setState, { x: 5, y: 10 });
    expect([g().flags.e, g().flags.g, g().flags.x]).toEqual([undefined, true, true]);
  });

  it('le déplacement qui l’a joué ne s’annule plus', () => {
    const h = combattre(scene({ triggers: [zone('groupe', 'groupe', drapeau('g'))] }));
    marcher(3, 10);
    g().annulerLeDeplacement();
    expect(qui(h).pos).toMatchObject({ x: 3, y: 10 });
  });

  it('un dialogue ne s’ouvre pas en plein combat', () => {
    const dialogue: FlowDeScene = { kind: 'effet', effet: { type: 'startDialogue', dialogue: { id: 'halte' } } };
    combattre({ ...scene({ triggers: [zone('groupe', 'groupe', dialogue)] }), dialogues: [{ id: 'halte', start: { id: 'n1' }, nodes: [{ id: 'n1', choix: [] }] }] });
    expect(refusDOuvrirLeFlow(g(), dialogue)).toEqual({ motif: 'enCombat', effet: 'startDialogue' });
    marcher(3, 10);
    expect(g().dialogue).toBeNull();
  });

  it('une paroi gravie jusqu’à lui le joue', () => {
    const h = combattre(scene({ triggers: [zone('groupe', 'groupe', drapeau('g'))] }));
    gravir(g, banc.setState, qui(h), { x: 4, y: 10 }, 99);
    expect(g().flags.g).toBe(true);
  });
});

describe('un évènement de Round', () => {
  const auRound: EncounterDef['auRound'] = [
    { round: 1, flow: drapeau('r1') }, { round: 2, flow: drapeau('r2') },
    { round: 2, when: { kind: 'flag', expr: 'jamais' }, flow: drapeau('ferme') }, { round: 3, when: { kind: 'flag', expr: 'r2' }, flow: drapeau('r3') },
  ];
  const poses = () => ['r1', 'r2', 'ferme', 'r3'].filter((f) => g().flags[f]);

  it('joue à l’ouverture du sien, sous sa condition, une seule fois', () => {
    combattre(scene({ principale: { auRound } }));
    expect(poses()).toEqual(['r1']);
    ouvrirLeRound(2);
    expect(poses()).toEqual(['r1', 'r2']);
    banc.setState({ flags: { jamais: true, r2: true } });
    ouvrirLeRound(3);
    expect([poses(), bataille().auRound]).toEqual([['r2', 'r3'], []]);
  });

  it('annonce celui qui survient, sous sa condition, à l’écran et au journal ; le dernier reste dit (MyEdO/game#5215)', () => {
    const annonce = (label: string) => ({ label, icone: 'etat/a-terre' as const, texte: `${label} survient.` });
    combattre(scene({ principale: { auRound: [
      { round: 2, annonce: annonce('Séisme'), flow: drapeau('s') }, { round: 2, when: { kind: 'flag', expr: 'jamais' }, annonce: annonce('Déluge'), flow: drapeau('d') },
    ] } }));
    expect(bataille().evenement).toBeUndefined();
    ouvrirLeRound(2);
    expect(bataille().evenement).toEqual({ ...annonce('Séisme'), round: 2 });
    ouvrirLeRound(3);
    expect(bataille().evenement?.label).toBe('Séisme');
    const dits = bataille().log.flatMap((e) => ('entree' in e && e.entree.sorte === 'jalon' && 'moment' in e.entree.jalon && e.entree.jalon.moment === 'evenement' ? [e.entree.jalon] : []));
    expect(dits).toEqual([{ flux: 'combat', moment: 'evenement', nom: 'Séisme', texte: 'Séisme survient.' }]);
  });

  it('touche qui se bat encore, de tout camp : tous, ou un seul tiré au dé ; la créature qu’il appelle s’en prend au camp tiré (MyEdO/game#5215)', () => {
    const ops = (on: 'combattants' | 'combattantAuHasard', ...liste: GameOp[]): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } } as FlowDeScene);
    const h = combattre(scene({ principale: { auRound: [
      { round: 2, flow: ops('combattants', { op: 'condition', id: { id: 'a-terre' } }) },
      { round: 3, flow: ops('combattantAuHasard', { op: 'condition', id: { id: 'assourdi' }, durationRounds: 3 }) },
      { round: 4, flow: ops('combattantAuHasard', { op: 'summon', creature: { id: 'chien' }, count: 2, camp: 'adverse', conduite: 'soi', surLaCible: true, demeure: true }) },
    ] } }));
    const [tombe, ...debout] = bataille().combatants.filter((c) => c.camp === 'ennemis');
    tombe.dead = true;
    const porteurs = (etat: string) => bataille().combatants.filter((c) => c.conditions.some((x) => x.id === etat)).map((c) => c.id).sort();
    ouvrirLeRound(2);
    expect(porteurs('a-terre')).toEqual([h, ...debout.map((c) => c.id)].sort());
    ouvrirLeRound(3);
    expect(porteurs('assourdi')).toHaveLength(1);
    expect(porteurs('assourdi')[0]).not.toBe(tombe.id);
    const avant = bataille().combatants.length;
    ouvrirLeRound(4);
    const chiens = bataille().combatants.slice(avant);
    expect(chiens).toHaveLength(2);
    expect(new Set(chiens.map((c) => c.camp)).size, 'd’un même camp').toBe(1);
  });
});

describe('une rencontre entre en renfort', () => {
  it('par une zone : ses membres absents prennent leur rang et agissent au Round suivant', () => {
    combattre(scene({ triggers: [zone('embuscade', 'groupe', engager('renfort'))], renforts: [{ id: 'renfort', enemies: [mutant(12, 3), mutant(13, 3)] }] }));
    const actif = bataille().order[bataille().turn];
    marcher(3, 10);
    draineEtapes(g, 40);
    const [a, b] = ['enemy-renfort-0', 'enemy-renfort-1'];
    expect([qui(a).pos, qui(b).pos]).toMatchObject([{ x: 12, y: 3 }, { x: 13, y: 3 }]);
    expect(bataille().order[bataille().turn], 'l’actif garde la main').toBe(actif);
    expect([...bataille().order].sort()).toEqual(bataille().combatants.map((c) => c.id).sort());
    expect(bataille().order.map((id) => qui(id).initiative!)).toEqual(bataille().combatants.map((c) => c.initiative!).sort((x, y) => y - x));
    expect(new Set(bataille().combatants.map((c) => c.label)).size, 'un nom chacun').toBe(bataille().combatants.length);
    ouvrirLeRound(2);
    expect(bataille().order).toEqual(expect.arrayContaining([a, b]));
    expect(refusDEngagerLaRencontre(g(), 'renfort'), 'plus personne à faire entrer').toEqual({ motif: 'rencontreEnLice', id: 'renfort' });
  });

  it('un allié combat pour le groupe ; l’issue de sa rencontre s’ajoute à celle de la bataille', () => {
    combattre(scene({ principale: { onVictory: drapeau('v1'), auRound: [{ round: 2, flow: engager('garde') }] }, renforts: [{ id: 'garde', enemies: [mutant(8, 3, { camp: 'groupe' })], onVictory: drapeau('v2') }] }));
    ouvrirLeRound(2);
    expect(qui('enemy-garde-0').camp).toBe('groupe');
    expect(bataille().onVictory).toEqual({ kind: 'sequence', etapes: [drapeau('v1'), drapeau('v2')] });
    expect(bataille().bandes!.groupe!.effectif).toContain('enemy-garde-0');
  });

  it('un renfort par Round, chacun une fois (MSR 21 l.39)', () => {
    const rounds = [2, 3, 4];
    combattre(scene({
      principale: { auRound: rounds.map((round) => ({ round, flow: engager(`z${round}`) })) },
      renforts: rounds.map((round) => ({ id: `z${round}`, enemies: [mutant(10 + round, 3)] })),
    }));
    const venus = rounds.map((round) => { ouvrirLeRound(round); return bataille().combatants.filter((c) => c.id.startsWith('enemy-z')).length; });
    expect(venus).toEqual([1, 2, 3]);
  });

  it('un renfort à venir tient son camp ouvert, sauf si sa condition est fausse', () => {
    const attendu = (when?: Trigger['when']) => scene({ principale: { auRound: [{ round: 2, ...(when ? { when } : {}), flow: { kind: 'si', condition: { kind: 'flag', expr: '!jamais' }, alors: engager('renfort') } }] }, renforts: [{ id: 'renfort', enemies: [mutant(12, 3)] }] });
    const abattre = () => { for (const c of bataille().combatants) if (c.camp === 'ennemis') c.dead = true; return checkBattleOver(g, banc.setState); };
    combattre(attendu());
    expect(abattre(), 'la bataille attend le renfort').toBe(false);
    ouvrirLeRound(2);
    expect(isOutOfAction(qui('enemy-renfort-0'))).toBe(false);
    expect(abattre(), 'le renfort tombé, elle est gagnée').toBe(true);
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
    combattre(attendu({ kind: 'flag', expr: 'jamais' }));
    expect(abattre()).toBe(true);
  });

  it('une case déjà tenue le pose à côté', () => {
    const h = combattre(scene({ renforts: [{ id: 'renfort', enemies: [mutant(6, 10)] }] }));
    g().faireEntrerLaRencontre('renfort');
    expect(qui('enemy-renfort-0').pos).not.toMatchObject({ x: qui(h).pos!.x, y: qui(h).pos!.y });
  });

  it('il entre sous le ciel du lieu, comme les présents (EDOC 052 l.33)', () => {
    const h = combattre({ ...scene({ renforts: [{ id: 'renfort', enemies: [mutant(12, 3)] }] }), ambiance: 'exterieur', meteo: { temps: { id: 'pluie' } } });
    g().faireEntrerLaRencontre('renfort');
    expect([qui(h).ciel, qui('enemy-renfort-0').ciel]).toEqual([{ temps: 'pluie' }, { temps: 'pluie' }]);
  });

  it('au cœur 5e, il jette son d10 avant que le Round ne s’ouvre, puis agit dans ce Round', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(SANS_DEROUTE), desFixes: true });
    const h = heroDuDuel();
    banc.setState({ screen: 'campaign', party: [h] });
    g().lancerLaScene(scene({ principale: { auRound: [{ round: 2, flow: engager('un', 'deux') }] }, renforts: [{ id: 'un', enemies: [mutant(12, 3)] }, { id: 'deux', enemies: [mutant(14, 3)] }] }));
    g().lancerLeCombat('enc-mutants');
    draineEtapes(g, 60);
    jouerLaFinDuRound(g, banc.setState, { round: 2, lignes: [] });
    draineEtapes(g, 60);
    expect(bataille().round).toBe(2);
    expect(g().pendingRoundStart).toEqual({ round: 2 });
    const { order } = bataille();
    expect(order).toEqual(expect.arrayContaining(['enemy-un-0', 'enemy-deux-0']));
    expect(new Set(order).size).toBe(order.length);
    expect(order.map((id) => qui(id).initiative!)).toEqual(order.map((id) => qui(id).initiative!).sort((x, y) => y - x));
  });
});
