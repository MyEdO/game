/**
 * Ce qu'un Sort fait à un corps : ses Dégâts en Formule, le Projectile qu'émettent son Flow ou un effet déclenché, celui qui
 * traverse, la mort défaite ou évitée. LDB 46 l.104 ; LDB 48 l.43, l.421 ; LDB 50 l.71 ; LRCC 23 l.257, l.301 ; VDM 39 l.27-29 ;
 * VDM 57 l.264 ; VDM 63 l.267, l.301 ; #6255
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { loseWounds } from '../engine/conditions';
import { missileDamage } from '../engine/magic';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { composerLeJeu } from '../hote/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { castCommitZone } from './combat/lancement';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { actionDePlusOfferte } from './endTurnGuard';
import type { BattleState } from './etatDeBataille';
import { mountMovement } from './mount';
import { expectedSpellOutput } from './monde/pesees';
import { actorIn } from './monde/combatants';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const DR = 7;
const BFM = 4;
const BE = 3;
const PA_DES_BRAS = 2;
const JET = 13;
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const sort = (nom: string, champs: object): EntreeVivante<SpellData> => sortDeTest(nom, {
  cn: 2, range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 }, ...champs,
} as Partial<SpellData>);
const projectile = (amount: number, plus: object = {}) => ({ op: 'wounds', amount, ignoreTB: false, ignoreAP: false, projectile: true, ...plus });
const EST_NUL = { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '==', value: 0 };

const FIXE = sort('dard-fixe', { missile: true, damage: 6 });
const FORMULE = sort('dard-formule', { missile: true, damage: { sum: [2, { bonusOf: 'force-mentale' }] } });
const EMIS = sort('dard-emis', { effects: ops('target', projectile(6)) });
const PUIS_ETAT = sort('dard-puis-etat', { effects: { kind: 'sequence', etapes: [ops('target', projectile(6)), {
  kind: 'si', condition: { kind: 'woundsDealt', op: '>', value: 0 }, alors: ops('target', { op: 'condition', id: { id: 'aveugle' } }),
}] } });
const DE_BRANCHE = sort('dard-de-branche', { effects: { kind: 'si', condition: EST_NUL, alors: ops('target', projectile(20)), sinon: ops('target', projectile(6)) } });
const DECLENCHE = sort('dard-declenche', {
  missile: true, damage: 6, effects: ops('target'),
  declenches: [{ trigger: 'onDeath', on: { near: 'soi', radiusM: 4 }, flow: { kind: 'si', condition: { kind: 'parCeSort' }, alors: ops('target', projectile(6, { localisationAuHasard: true })) } }],
});
const TRAVERSE = sort('lance-de-test', { missile: true, damage: 6, effects: ops('caster', { op: 'chain', when: { kind: 'compare', subject: { who: 'target', field: 'blessuresRecues' }, op: '>', value: 0 }, maxBounces: 5, hopM: 40, enLigne: true, degatsParSaut: -1 }) });
const METAL = sort('dard-de-metal', { missile: true, damage: 6, bypass: 'all', bonusFromBypass: true });
const EVEIL = sort('eveil-de-test', { target: { kind: 'area', span: 'radius', metres: 4, morts: true }, effects: ops('target', { op: 'ranimer', depuis: { minutes: 1 }, blessures: 3 }) });
const SORTS = [FIXE, FORMULE, EMIS, PUIS_ETAT, DE_BRANCHE, DECLENCHE, TRAVERSE, METAL, EVEIL];

type Pose = { id: string; x: number; y?: number; plus?: Partial<Combatant> };
/** Un lanceur (Langue 85, Force Mentale 40) en (2, 4) face aux combattants `poses`, cases de 2 m. */
function auCombat(...poses: Pose[]) {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 }, characteristics: { intelligence: 50, 'force-mentale': 10 * BFM },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: SORTS.map((s) => s.id),
  });
  const combatants = [lanceur, ...poses.map(({ id, x, y = 4, plus }) => combattantDeTest({
    id, label: id, camp: 'ennemis', pos: { x, y }, wounds: blessuresDeBase(200), characteristics: { endurance: 10 * BE },
    armour: { tete: 0, corps: 0, brasG: PA_DES_BRAS, brasD: PA_DES_BRAS, jambeG: 0, jambeD: 0 }, ...plus,
  }))];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu({ regles: {} }) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('coups-des-sorts'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.camp === 'groupe') });
  const qui = (id: string) => actorIn(banc.getState(), id)!;
  const perdues = (id: string) => 200 - qui(id).wounds.current;
  return { banc, qui, perdues };
}
/** Lance `s` sur `cible`, le jet à 13 (7 DR, un bras), et joue ses étapes, chaque dé à `de`. */
function lancer({ banc }: { banc: Banc }, s: EntreeVivante<SpellData>, de = 50, centre?: { x: number; y: number }): void {
  const jeu = banc.getState;
  jeu().incanterLeSort('lanceur', s.id);
  if (!centre) cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
  lesDesA(de, de, () => {
    jeterLIncantation(jeu());
    jeu().jetImposerLeResultat('cascade', JET, idDeLIncantation(jeu()));
    expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: DR });
    if (centre) castCommitZone(jeu, banc.setState, centre);
    jeu().jetValider('cascade');
    draineCascade(jeu);
  });
}
const jouer = (banc: Banc, c: Combatant, ...liste: object[]) =>
  applyOps(c, liste as unknown as GameOp[], { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId, now: banc.getState().gameTime, round: banc.getState().battle?.round });

describe('Les Dégâts d’un Projectile magique', () => {
  poserLesSorts(...SORTS);
  /** 6 + le Bonus de Force Mentale + le DR, moins le Bonus d'Endurance et les PA du bras. */
  const AU_BRAS = 6 + BFM + DR - BE - PA_DES_BRAS;

  it('un nombre, une Formule et un Projectile émis par le Flow font les mêmes Dégâts, au même lieu', () => {
    for (const s of [FIXE, FORMULE, EMIS, DE_BRANCHE]) {
      const combat = auCombat({ id: 'cible', x: 5 });
      lancer(combat, s);
      expect(combat.perdues('cible'), s.id).toBe(AU_BRAS);
    }
  });

  it('la même valeur au lancer et au moteur', () => {
    const { banc, qui } = auCombat({ id: 'cible', x: 5 });
    const cat = banc.getState().catalogue;
    expect(missileDamage(FORMULE, qui('lanceur'), cat)?.damage).toBe(6);
    const [fixe, formule, emis, branche] = [FIXE, FORMULE, EMIS, DE_BRANCHE].map((s) => expectedSpellOutput(qui('lanceur'), qui('cible'), s as unknown as SpellData, cat));
    expect(fixe).toBeGreaterThan(0);
    expect([formule, emis, branche]).toEqual([fixe, fixe, fixe]);
  });

  it('un Projectile émis par le Flow ouvre la Blessure critique de sa touche', () => {
    const [auLancer, parLeFlow] = [FIXE, EMIS].map((s) => {
      const combat = auCombat({ id: 'cible', x: 5, plus: { camp: 'groupe', fate: 0, wounds: blessuresDeBase(9), armour: { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 } } });
      lancer(combat, s);
      const c = combat.qui('cible');
      return { blessures: c.wounds.current, critiques: c.critEntriesSuffered };
    });

    expect(auLancer.critiques).toHaveLength(1);
    expect(parLeFlow).toEqual(auLancer);
  });

  it.each<[string, Partial<Combatant>, boolean]>([
    ['sans fenêtre', {}, true],
    ['après la Déviation d’un Critique', { camp: 'groupe', fate: 0, wounds: blessuresDeBase(9) }, true],
    ['après la sauvegarde qui rate', { traits: [{ id: 'demoniaque', value: 11 }] }, true],
    ['après la sauvegarde qui ignore le coup', { traits: [{ id: 'demoniaque', value: 1 }] }, false],
  ])('la suite du Flow lit les Blessures de la touche, %s', (_nom, plus, attendu) => {
    const combat = auCombat({ id: 'cible', x: 5, plus }, { id: 'voisin', x: 9 });
    lancer(combat, PUIS_ETAT, 5);
    expect(combat.qui('cible').conditions.some((c) => c.id === 'aveugle')).toBe(attendu);
  });

  it('un effet déclenché l’émet sur les voisins, du lanceur, au DR du lancer', () => {
    const combat = auCombat({ id: 'cible', x: 5, plus: { wounds: blessuresDeBase(1), characteristics: { endurance: 10 } as Combatant['characteristics'] } }, { id: 'voisin', x: 6 }, { id: 'loin', x: 12 });
    lancer(combat, DECLENCHE, 100);
    const morte = combat.qui('cible');
    if (!morte.dead) { jouer(combat.banc, morte, { op: 'kill' }); morte.deces = { genre: 'coup', assaillantId: 'lanceur', source: { kind: 'sort', id: DECLENCHE.id, lancer: { parId: 'lanceur', dr: DR } } }; }
    lesDesA(50, 50, () => { constaterLesMisesHorsDeCombat(combat.banc.getState, combat.banc.setState); draineCascade(combat.banc.getState); });
    expect(combat.perdues('voisin')).toBe(6 + BFM + DR - BE);
    expect(combat.perdues('loin')).toBe(0);
  });

  it('les PA que le Sort ignore s’ajoutent une fois à ses Dégâts', () => {
    const combat = auCombat({ id: 'cible', x: 5 });
    lancer(combat, METAL);
    expect(combat.perdues('cible')).toBe(6 + BFM + DR - BE + PA_DES_BRAS);
  });
});

describe('Un Projectile qui traverse sa cible', () => {
  poserLesSorts(...SORTS);

  it('touche ceux de la ligne, un Dégât de moins à chacun, et laisse qui en est à côté', () => {
    const combat = auCombat({ id: 'cible', x: 5 }, { id: 'derriere', x: 8 }, { id: 'aCote', x: 5, y: 6 }, { id: 'dernier', x: 11 });
    lancer(combat, TRAVERSE);
    const premier = combat.perdues('cible');
    expect(premier).toBe(6 + BFM + DR - BE - PA_DES_BRAS);
    expect(combat.perdues('aCote')).toBe(0);
    const [a, b] = [combat.perdues('derriere'), combat.perdues('dernier')];
    expect([a, b]).toEqual([premier - 1, premier - 2]);
  });

  it('s’arrête à celui qui ne perd aucune Blessure', () => {
    const combat = auCombat({ id: 'cible', x: 5 }, { id: 'derriere', x: 8, plus: { characteristics: { endurance: 300 } as Combatant['characteristics'] } }, { id: 'dernier', x: 11 });
    lancer(combat, TRAVERSE);
    expect(['cible', 'derriere', 'dernier'].map((id) => combat.perdues(id) > 0)).toEqual([true, false, false]);
  });
});

describe('Un Mouvement accordé (VDM 57 l.264)', () => {
  const MOUVEMENT = { op: 'actionSupplementaire', quoi: 'mouvement', metres: 100 };

  it('porte de 100 m au prochain Tour, sans offrir d’Action', () => {
    const { banc, qui } = auCombat({ id: 'cible', x: 5 });
    const portee = () => mountMovement(banc.getState().battle!, qui('cible'), echelleDe(banc.getState().scene), banc.getState().catalogue);
    const avant = portee();
    jouer(banc, qui('cible'), MOUVEMENT);
    expect(avant).toBeLessThan(50);
    expect(portee()).toBe(50);
    expect(actionDePlusOfferte(qui('cible'), { ...banc.getState().battle!, acted: true }, banc.getState().catalogue)).toBe(false);
    jouer(banc, qui('cible'), { op: 'actionSupplementaire' });
    expect(actionDePlusOfferte(qui('cible'), { ...banc.getState().battle!, acted: true }, banc.getState().catalogue)).toBe(true);
  });
});

describe('Ramener un mort à la vie (VDM 39 l.27-29)', () => {
  poserLesSorts(...SORTS);
  /** `cible` meurt, le balayage constate, puis `minutes` passent. */
  const mourir = (minutes: number, plus: Partial<Combatant> = {}) => {
    const combat = auCombat({ id: 'cible', x: 5, plus }, { id: 'voisin', x: 6 });
    const { banc, qui } = combat;
    const jeu = banc.getState;
    loseWounds(qui('cible'), 500, null, [], null, jeu().catalogue);
    jouer(banc, qui('cible'), { op: 'kill' });
    constaterLesMisesHorsDeCombat(jeu, banc.setState);
    expect(qui('cible').deces?.a).toBe(jeu().gameTime);
    banc.setState({ gameTime: jeu().gameTime + minutes });
    return combat;
  };

  it('à une minute oui, à deux minutes non, jamais un décapité', () => {
    for (const [minutes, plus, revient] of [[1, {}, true], [2, {}, false], [0, { critEntriesSuffered: ['decapitation'] }, false]] as const) {
      const combat = mourir(minutes, plus as Partial<Combatant>);
      jouer(combat.banc, combat.qui('cible'), { op: 'ranimer', depuis: { minutes: 1 }, blessures: 3 });
      expect([!combat.qui('cible').dead, combat.qui('cible').wounds.current]).toEqual(revient ? [true, 3] : [false, 0]);
    }
  });

  it('le Sort de zone atteint le cadavre, et la nouvelle mort se notifie à son heure', () => {
    const combat = mourir(1);
    const { banc, qui } = combat;
    lancer(combat, EVEIL, 50, { x: 5, y: 4 });
    expect(qui('cible').dead).toBeFalsy();
    expect(qui('cible').deces).toBeUndefined();
    banc.setState({ gameTime: banc.getState().gameTime + 5 });
    jouer(banc, qui('cible'), { op: 'kill' });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect([qui('cible').mortNotifiee, qui('cible').deces?.a]).toEqual([true, banc.getState().gameTime]);
  });
});

describe('Mourir d’une Caractéristique à 0 (LRCC 23 l.301)', () => {
  const FLETRIR = [{ op: 'charDamage', characteristic: 'endurance', amount: 90 }, { op: 'kill', survie: { characteristic: 'endurance', value: 1, blessures: 0 } }];

  it.each<[string, Partial<Combatant>, unknown[]]>([
    ['un PNJ meurt', {}, [true, 0]],
    ['un héros sans Destin meurt', { camp: 'groupe', fate: 0 }, [true, 0]],
    ['le Destin laisse 1 d’Endurance et 0 Blessure, dans la rencontre', { camp: 'groupe', fate: 1 }, [false, 1]],
  ])('%s', (_nom, plus, attendu) => {
    const { banc, qui } = auCombat({ id: 'cible', x: 5, plus });
    jouer(banc, qui('cible'), ...FLETRIR);
    if (qui('cible').mortEnSuspens) {
      checkBattleOver(banc.getState, banc.setState);
      banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    }
    const c = qui('cible');
    expect([!!c.dead, c.characteristics.endurance]).toEqual(attendu);
    if (!c.dead) expect([c.fate, c.wounds.current, !!c.outOfRencontre]).toEqual([0, 0, false]);
  });

  it('sans Caractéristique, il ne reste que les Blessures dites, et l’on est debout (EDO 51 l.52)', () => {
    const { banc, qui } = auCombat({ id: 'cible', x: 5, plus: { camp: 'groupe', fate: 1 } }), { endurance } = qui('cible').characteristics;
    jouer(banc, qui('cible'), { op: 'kill', survie: { blessures: 1 } });
    checkBattleOver(banc.getState, banc.setState);
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    const c = qui('cible');
    expect([!!c.dead, c.fate, c.wounds.current, c.characteristics.endurance, c.conditions]).toEqual([false, 0, 1, endurance, []]);
  });
});
