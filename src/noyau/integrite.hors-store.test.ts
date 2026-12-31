/**
 * L'INTÉGRITÉ d'un lieu en jeu (`regles.json › integrite`), sur une voûte d'égout de fixture que sa seule donnée décrit :
 * les gestes qui la risquent, sa dégradation, l'éboulement, l'effondrement, la fuite au Destin et le dégagement commun.
 * LSS 38 l.78-118
 */
import { describe, it, expect } from 'vitest';
import { applyAttackResult } from './combat/toucheDuCoup';
import { resolveAttack } from './combat/resolution';
import { poserBattleRng } from './battleRng';
import { runCombatFlow } from './combat/triggeredTest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade, type PoseDe } from './cascade.testkit';
import { risquerLeLieu } from './integrite';
import type { BattleState } from './etatDeBataille';
import type { Scene } from './monde/scene';
import { captureMutation, applyMutation } from './monde/sceneInstance';
import { terrainDeTest } from './monde/sceneCatalogue.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Cadence } from '../engine/cadence';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant, Weapon } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { ActeDeRisque } from '../data/schemas/grammaire/valeurs/plages';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';

const source = { book: 'livre-de-base', page: 1 };
const A_TERRE = 'a-terre';
const ORDINAIRE = { id: 'ordinaire-du-banc' as EntreeDuDataset<'regles'>['id'] };
const VOUTE = { id: 'voute-du-banc' as EntreeDuDataset<'regles'>['id'] };
const coup = (amount: number) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [{ op: 'wounds' as const, amount, ignoreTB: true, ignoreAP: true }] } });

/** Une voûte à deux paliers (0, 10) et trois colonnes (à 50, à 100, au-delà) : la secousse l'use, l'éboule, puis l'effondre ;
 *  le geste brusque l'use dès la deuxième colonne ; l'arme lourde du banc l'effondre toujours. */
const CAT = catalogueAvec({
  'qualities.json': [{ id: 'lourde-du-banc', type: 'qualities', label: 'Lourde', kind: 'atout', source, desc: 'Fixture.' } as never],
  'regles.json': [{ id: ORDINAIRE.id, type: 'regles', label: 'Ordinaire', desc: 'Fixture.', source }, {
    id: VOUTE.id, type: 'regles', label: 'Voûte du banc', desc: 'Fixture.', source,
    integrite: {
      paliers: [{ id: 'saine', label: 'Saine', seuil: 0 }, { id: 'lezardee', label: 'Lézardée', seuil: 10 }],
      colonnes: [50, 100],
      risques: [
        { id: 'secousse', label: 'Secousse', actes: ['secousse'], issues: ['degradation', 'eboulement', 'effondrement'] },
        { id: 'lourde', label: 'Arme lourde', actes: ['attaque'], qualities: ['lourde-du-banc' as never], issues: ['effondrement', 'effondrement', 'effondrement'] },
        { id: 'geste', label: 'Geste', actes: ['maladresse', 'course', 'renversement'], sizes: ['moyenne'], issues: ['aucune', 'degradation', 'eboulement'] },
      ],
      eboulement: { radiusM: 2, flow: { kind: 'test', test: { skill: { id: 'esquive' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: coup(5) } },
      effondrement: {
        flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 7, ignoreTB: true, ignoreAP: true }, { op: 'condition', id: { id: A_TERRE }, value: 1 }] } },
        degagement: { voies: [{ skill: { id: 'resistance' }, difficulty: 'accessible' }, { skill: { id: 'savoir', spec: 'geologie' }, difficulty: 'accessible' }], drCible: 6 },
      },
    },
  }],
  'terrains.json': [terrainDeTest('dalle-du-banc')],
}, { regles: {} });

const EPEE = { label: 'epee', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'epee', hand: 'main', hands: 1, reach: 'Moyenne' } as Weapon;
const LOURDE = { ...EPEE, uid: 'lourde', qualities: [{ id: 'lourde-du-banc' }] } as unknown as Weapon;
const mk = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', pos: { x, y: 0 }, movement: 4, weapons: [EPEE], wounds: blessuresDeBase(30),
  characteristics: { 'capacite-de-combat': 40, agilite: 40, endurance: 40, intelligence: 40 }, ...over,
});
const COTE = 12;
const egout = (score: number | null): Scene => ({
  id: 's', label: 's', dimensions: { w: COTE, h: 1 }, ambiance: 'interieur', metresPerTile: 2, ambientLight: 'jour',
  layers: [{ z: 0, tiles: Array<string>(COTE).fill('dalle-du-banc') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {},
  ...(score === null ? {} : { integrite: { rule: VOUTE, score } }),
} as unknown as Scene);

interface Combat { banc: Banc; de: (id: string) => Combatant; score: () => number | undefined; risquer: (acte: ActeDeRisque, de: number, auteur?: string) => void }
/** Le combat de `combattants` dans l'égout au score `score`, au tour du premier. */
function ouvrir(score: number | null, ...combattants: Combatant[]): Combat { return ouvrirSous('manuel', score, ...combattants); }
/** Le même, sous la `cadence`. */
function ouvrirSous(cadence: Cadence, score: number | null, ...combattants: Combatant[]): Combat {
  const banc = ouvrirLeBanc({ catalogue: CAT, cadence });
  const ids = combattants.map((c) => c.id);
  const battle = { combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, acted: false, action: null, movementUsed: 0,
    movedPreAction: false, reachable: new Map(), log: [], over: null, zones: [] } as unknown as BattleState;
  banc.setState({ scene: egout(score), mode: 'battle', party: combattants.filter((c) => c.camp === 'groupe'), pendingCascade: null, battle });
  const de = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  return {
    banc, de, score: () => banc.getState().scene!.integrite?.score,
    risquer: (acte, face, auteur = ids[0]) => {
      des(face);
      risquerLeLieu(banc.getState, banc.setState, de(auteur), { actes: [acte], taille: 'moyenne' });
      avanceEtapeCascade(banc.getState);
    },
  };
}
const des = (...faces: number[]) => poserBattleRng({ ...desEnSuite(faces, { borne: true, ensuite: 50 }), graine: () => 0 });
const perdues = (c: Combatant) => 30 - c.wounds.current;
/** Le dé du dégagement : 1 pour qui creuse, 96 pour les autres. */
const creusent = (...ids: string[]): PoseDe => (_etape, rangee) => (rangee ? (ids.includes(rangee.id) ? 1 : 96) : undefined);

describe('ce qu’un geste fait du lieu (LSS 38 l.96-98)', () => {
  it('le score s’ajoute au d100 : usée, la voûte passe au palier suivant ; au dernier, elle s’éboule', () => {
    const { score, risquer, de } = ouvrir(0, mk('h', 1), mk('e', 8, { camp: 'ennemis', aiControlled: true }));
    risquer('secousse', 50);
    expect(score(), '50 + 0 : première colonne').toBe(10);
    risquer('secousse', 40);
    expect([score(), perdues(de('h'))], '40 + 10 : au dernier palier, l’éboulement attend l’Esquive').toEqual([10, 0]);
  });

  it('deux gestes en file lisent chacun le score du lieu au moment du dé', () => {
    const { banc, de, score } = ouvrir(0, mk('h', 1), mk('v', 9));
    des(50, 41);
    for (const id of ['h', 'v']) risquerLeLieu(banc.getState, banc.setState, de(id), { actes: ['secousse'], taille: 'moyenne' });
    avanceEtapeCascade(banc.getState);
    expect(score()).toBe(10);
    avanceEtapeCascade(banc.getState);
    expect(banc.getState().pendingCascade?.participants.find((e) => e.kind === 'perilDuLieu' && e.actorId === 'v')?.table).toMatchObject({ mod: 10, result: { roll: 41, die: 51, id: 'eboulement' } });
  });

  it('sans Intégrité, rien ne se risque ni ne se tire', () => {
    const { banc, de } = ouvrir(null, mk('h', 1));
    risquerLeLieu(banc.getState, banc.setState, de('h'), { actes: ['secousse'] });
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('le geste d’une Taille que la table ne nomme pas ne risque rien', () => {
    const { banc, de, score } = ouvrir(0, mk('h', 1));
    des(90);
    risquerLeLieu(banc.getState, banc.setState, de('h'), { actes: ['course'], taille: 'petite' });
    expect(banc.getState().pendingCascade).toBeNull();
    risquerLeLieu(banc.getState, banc.setState, de('h'), { actes: ['course'], taille: 'moyenne' });
    expect(avanceEtapeCascade(banc.getState)).toBe('perilDuLieu');
    expect(score()).toBe(10);
  });

  it('la scène quittée garde sa voûte lézardée au retour', () => {
    const { banc, risquer } = ouvrir(0, mk('h', 1));
    risquer('secousse', 1);
    const mutation = captureMutation(banc.getState().scene!, egout(0));
    expect(applyMutation(egout(0), mutation, undefined, CAT).integrite).toEqual({ rule: VOUTE, score: 10 });
  });

  it('la scène quittée garde son plafond tombé, le score inchangé', () => {
    const tombee = { ...egout(0), integrite: { rule: VOUTE, score: 0, effondre: true as const } };
    expect(applyMutation(egout(0), captureMutation(tombee, egout(0)), undefined, CAT).integrite).toEqual(tombee.integrite);
  });
});

describe('les gestes du combat qui risquent le lieu (LSS 38 l.106-114)', () => {
  const frapper = (arme: Weapon, d100: number) => {
    const c = ouvrir(0, mk('a', 1, { weapons: [arme] }), mk('d', 2, { camp: 'ennemis', aiControlled: true }));
    des(d100, 50, 50, 50, 90);
    const { weapon, res } = resolveAttack(c.banc.getState, c.de('a'), c.de('d'), arme, jeterLeD100)!;
    des(90);
    applyAttackResult(c.banc.getState, c.banc.setState, c.de('a'), c.de('d'), weapon, res, { suite: { passe: PASSE } });
    return c;
  };
  it('l’attaque ordinaire ne risque rien ; sa Maladresse, si', () => {
    const genres = (d100: number) => frapper(EPEE, d100).banc.getState().pendingCascade?.participants.map((e) => e.kind) ?? [];
    expect([genres(31).includes('perilDuLieu'), genres(99).includes('perilDuLieu')]).toEqual([false, true]);
  });

  it('l’arme que la table nomme par sa qualité effondre la voûte', () => {
    const { banc } = frapper(LOURDE, 31);
    expect(avanceJusquAuGenre(banc.getState, 'perilChute').kind).toBe('perilChute');
  });

  it('la Course le risque', () => {
    const { banc, score } = ouvrir(0, mk('h', 1));
    des(90, 90, 90);
    banc.getState().ouvrirLaCourse({ x: 8, y: 0 });
    draineCascade(banc.getState, 20, (etape) => (etape.table ? 90 : 1));
    expect(score()).toBe(10);
  });

  it('être mis À Terre le risque, même du fait d’une règle, celle du lieu comprise', () => {
    const coucher = (regle?: string) => {
      const { banc, de, score } = ouvrir(0, mk('h', 1));
      des(90, 90);
      const opsCtx = regle === undefined ? undefined : { source: { kind: 'regle' as const, id: regle } };
      runCombatFlow({ get: banc.getState, set: banc.setState, target: de('h'), caster: de('h'), label: fixtureText('Banc'), opsCtx }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: A_TERRE }, value: 1 }] } });
      avanceEtapeCascade(banc.getState);
      return [hasCondition(de('h'), A_TERRE, CAT), score()];
    };
    expect([coucher(), coucher(ORDINAIRE.id), coucher(VOUTE.id)]).toEqual([[true, 10], [true, 10], [true, 10]]);
  });
});

describe('l’éboulement (LSS 38 l.100)', () => {
  it('tombe sur l’auteur et ceux du rayon, qui esquivent ; pas au-delà', () => {
    const { banc, risquer, de } = ouvrir(10, mk('h', 1), mk('v', 2), mk('loin', 6), mk('e', 0, { camp: 'ennemis', aiControlled: true, characteristics: { agilite: 1 } }));
    risquer('secousse', 80);
    const poser: PoseDe = (_etape, rangee) => (rangee?.id === 'h' ? 1 : 96);
    draineCascade(banc.getState, 20, poser);
    expect(['h', 'v', 'loin', 'e'].map((id) => perdues(de(id)))).toEqual([0, 5, 0, 5]);
  });
});

describe('l’effondrement (LSS 38 l.102-106)', () => {
  it('blesse et couche tous les combattants ; leurs DR réunis les dégagent, le combat continue', () => {
    const { banc, risquer, de } = ouvrir(10, mk('h', 1), mk('v', 9), mk('e', 5, { camp: 'ennemis', aiControlled: true }));
    risquer('secousse', 100);
    const bande = avanceJusquAuGenre(banc.getState, 'perilDegagement');
    expect([['h', 'v', 'e'].map((id) => perdues(de(id))), ['h', 'v', 'e'].map((id) => hasCondition(de(id), A_TERRE, CAT))]).toEqual([[7, 7, 7], [true, true, true]]);
    expect([bande.aggregate, bande.extendedDrTarget, bande.participants?.map((r) => r.id)]).toEqual(['summed-dr', 6, ['h', 'v', 'e']]);
    draineCascade(banc.getState, 20, creusent('h', 'v'));
    expect(['h', 'v'].map((id) => !!de(id).dead)).toEqual([false, false]);
    expect(banc.getState().battle?.over ?? null).toBeNull();
  });

  it('ne se risque pas lui-même, que ses victimes soient déjà À Terre ou tombent à 0 Blessure', () => {
    const { banc, risquer, de } = ouvrir(10, mk('h', 1), mk('v', 9), mk('m', 5, { wounds: { ...blessuresDeBase(30), current: 3 } }), mk('e', 11, { camp: 'ennemis', aiControlled: true }));
    poserLEtat(de('v'), A_TERRE, 1, CAT, { source: { entite: { kind: 'regle', id: ORDINAIRE.id } } });
    draineCascade(banc.getState, 20);
    risquer('secousse', 100);
    const { participants } = avanceJusquAuGenre(banc.getState, 'perilDegagement') && banc.getState().pendingCascade!;
    expect([de('m').wounds.current, participants.filter((e) => e.kind === 'perilDuLieu').map((e) => e.actorId)]).toEqual([0, ['h']]);
  });

  it('manqué, il étouffe les ensevelis ; à qui a du Destin, sa fenêtre s’ouvre', () => {
    const { banc, risquer, de } = ouvrir(10, mk('h', 1), mk('v', 9, { fate: 1 }), mk('e', 5, { camp: 'ennemis', aiControlled: true, characteristics: { endurance: 1 } }));
    risquer('secousse', 100);
    draineCascade(banc.getState, 20, creusent());
    expect([!!de('h').dead, !!de('e').dead, !!de('v').dead]).toEqual([true, true, false]);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: 'v', source: 'immediate', cause: { genre: 'suffocation' } });
  });

  it('un Point de Destin, quand le plafond tombe, met à l’abri : ni blessé ni enseveli', () => {
    const { banc, risquer, de } = ouvrir(10, mk('h', 1, { fate: 2 }), mk('v', 3), mk('e', 5, { camp: 'ennemis', aiControlled: true }));
    risquer('secousse', 100);
    expect(avanceJusquAuGenre(banc.getState, 'perilFuite').actorId).toBe('h');
    avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    const bande = avanceJusquAuGenre(banc.getState, 'perilDegagement');
    expect([de('h').fate, de('h').outOfRencontre ?? null, perdues(de('h'))]).toEqual([1, expect.anything(), 0]);
    expect(bande.participants?.map((r) => r.id)).toEqual(['v', 'e']);
  });

  /** MUTATION : `surfaceDuChoix` égal à `surfaceOf` (`noyau/rollSeam.ts`) — rouge en Rapide. */
  it.each([['rapide', 'perilFuite'], ['auto', undefined]] as const)('cadence %s : la fuite au Destin attend le joueur, sauf en Auto (#7854)', (cadence, attendu) => {
    const { banc, de } = ouvrirSous(cadence, 10, mk('h', 1, { fate: 2 }), mk('v', 3), mk('e', 5, { camp: 'ennemis', aiControlled: true }));
    des(100);
    const vues = new Set<string>();
    const fin = banc.subscribe((s) => s.pendingCascade?.participants.forEach((p) => vues.add(p.kind)));
    risquerLeLieu(banc.getState, banc.setState, de('h'), { actes: ['secousse'], taille: 'moyenne' });
    banc.jusquA((s) => s.pendingCascade?.participants[s.pendingCascade.cursor]?.kind === 'perilFuite' || de('h').wounds.current < 30);
    banc.jusquA(() => false, 5);
    fin();
    const p = banc.getState().pendingCascade;
    if (attendu) expect([p?.participants[p.cursor].kind, p?.participants[p.cursor].chosen]).toEqual([attendu, undefined]);
    else expect([vues.has('perilFuite'), perdues(de('h')) > 0]).toEqual([false, true]);
  });

  it('hors de combat, il tombe sur le groupe', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    banc.setState({ scene: egout(10), mode: 'exploration', party: [mk('h', 1), mk('v', 2)], pendingCascade: null, battle: null });
    des(100);
    risquerLeLieu(banc.getState, banc.setState, banc.getState().party[0], { actes: ['secousse'] });
    avanceEtapeCascade(banc.getState);
    avanceJusquAuGenre(banc.getState, 'perilDegagement');
    expect(banc.getState().party.map(perdues)).toEqual([7, 7]);
    draineCascade(banc.getState, 20, creusent());
    expect(banc.getState().party.every((c) => c.dead)).toBe(true);
  });
});
