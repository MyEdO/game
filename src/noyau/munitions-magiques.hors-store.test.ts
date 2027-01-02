/** Les munitions magiques : la volée qui se divise en vol, et la munition retrouvée après un tir manqué.
 *  ADE II 21 l.276, l.285 ; MyEdO/game#739 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deSelonLaPlage } from '../engine/dice.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponWithAmmo } from '../engine/items/munitions';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { avanceJusquAuGenre, draineEtapes } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { etatDeTourNeuf } from './combat/tour';
import { fenetreDAttaque } from './fenetreDAttaque';
import { type Scene } from './monde/scene';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const qualite = (id: string, capabilities: object) => ({ ...qualiteDeFixture(id, {}), subType: 'arme', capabilities });
const livre = {
  'qualities.json': [
    qualite('volee-fx', { objetMagique: true, volee: { count: { n: 1, sides: 10 }, radiusM: 1.5 } }),
    qualite('magique-fx', { objetMagique: true }),
  ],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const COEURS = (['4e', '5e'] as const).map((coeur): [string, Catalogue] => [coeur, catalogueAvec(livre, { regles: SANS_DEROUTE, coeur })]);

const rngAvant = battleRng();
afterEach(() => poserBattleRng(rngAvant));

const arc = { uid: 'arc', label: 'Arc', kind: 'distance', qualities: [], enc: 1, damage: { plusBF: false, flat: 4 }, hands: 2, subType: 'arc', range: 50 } as unknown as ItemInstance;
const fleches = (...ids: string[]) => ({ uid: 'fleches', label: 'Flèche', kind: 'ammo', subType: 'arc', qty: 3, enc: 0, qualities: ids.map((id) => ({ id })) }) as unknown as ItemInstance;
const touche: AttackResult = naitreLaTouche({ attackerRoll: 21, netSL: 1, location: 'corps', damage: 6, woundsLost: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
const manque: AttackResult = { ...touche, hit: false, attackerRoll: 98, netSL: -5, damage: undefined, woundsLost: undefined, advantageTo: null } as AttackResult;

const RANGEES = 9;
/** Le tireur `h` (ses flèches de qualités `ids`) vise `cible` ; `voisin` est au contact d'elle, `loin` à quatre cases. */
function tirer(cat: Catalogue, ids: string[], res: AttackResult, { machine = false, sol, seule = false, d10 = 3, d100 = 12, tirImmobile = false }: { tirImmobile?: boolean;  machine?: boolean; sol?: string; seule?: boolean; d10?: number; d100?: number } = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', pos: { x: 1, y: 1 }, items: [structuredClone(arc), fleches(...ids)], loadouts: [{ id: 'main', main: 'arc' }] as Combatant['loadouts'], activeLoadoutId: 'main' });
  recomputeLoadout(h, cat);
  if (machine) h.camp = 'neutre';
  const e = (id: string, x: number, y: number) => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, wounds: blessuresDeBase(90) });
  const vide = emptyScene('s', RANGEES, RANGEES, cat);
  const scene: Scene = sol ? { ...vide, layers: vide.layers.map((l) => ({ ...l, tiles: l.tiles.map(() => sol) })) } as Scene : vide;
  const combatants = [h, e('cible', 4, 1), ...(seule ? [] : [e('voisin', 4, 2)]), e('loin', 8, 8)];
  const ordre = combatants.map((c) => c.id);
  banc.setState({
    battle: { combatants, order: ordre, baseOrder: ordre, turn: 0, round: 1, log: [], zones: [], ...etatDeTourNeuf() } as never,
    mode: 'battle', scene, party: machine ? [] : [h],
  });
  poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 10 ? d10 : max === 100 ? d100 : min))));
  const [tireur, cible] = banc.getState().battle!.combatants;
  applyAttackResult(banc.getState, banc.setState, tireur, cible, weaponWithAmmo(tireur.weapons[0], fleches(...ids), cat), res, { suite: { passe: PASSE, ...(tirImmobile ? { tirImmobile } : {}) } });
  return banc;
}
const de = (banc: Banc, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const tirs = (banc: Banc) => banc.getState().battle!.log.filter((l) => l.kind === 'tir').map((l) => l.targetId);
const munitions = (banc: Banc) => de(banc, 'h').items!.find((i) => i.uid === 'fleches')?.qty;

describe.each(COEURS)('la volée (ADE II 21 l.285), cœur %s', (nom, cat) => {
  it('le dé dit le nombre des projectiles, le tir compris ; une seule munition part', () => {
    const banc = tirer(cat, ['volee-fx'], touche, { seule: true });
    expect(tirs(banc)).toEqual(['cible']);
    draineEtapes(banc.getState, 60);
    expect(tirs(banc)).toEqual(['cible', 'cible', 'cible']);
    expect([munitions(banc), de(banc, 'h').shotsThisTurn]).toEqual([2, 1]);
  });

  it('une munition sans volée ne tire qu’une fois', () => {
    const banc = tirer(cat, ['magique-fx'], touche);
    draineEtapes(banc.getState, 60);
    expect(tirs(banc)).toEqual(['cible']);
  });

  it('le tireur désigne la cible de chaque projectile, parmi la principale et les adversaires à 1,5 mètre d’elle', () => {
    const banc = tirer(cat, ['volee-fx'], touche);
    const choix = avanceJusquAuGenre(banc.getState, 'cibleDeLaVolee');
    expect([choix.actorId, choix.options?.map((o) => o.key), choix.defaultChoice]).toEqual(['h', ['cible', 'voisin'], 'cible']);
    draineEtapes(banc.getState, 60, undefined, (e) => (e.kind === 'cibleDeLaVolee' ? 'voisin' : undefined));
    expect(tirs(banc)).toEqual(['cible', 'voisin', 'voisin']);
  });

  it('chaque projectile suivant se jette, et se relance, dans la fenêtre du tireur tenu (#1474)', () => {
    const banc = tirer(cat, ['volee-fx'], touche, { seule: true });
    const enAttente = () => attaqueEnCours(banc.getState());
    avanceJusquAuGenre(banc.getState, 'jetDAttaque');
    expect([enAttente()?.targetId, enAttente()?.result, tirs(banc).length], 'un seul tir porté').toEqual(['cible', null, 1]);
    de(banc, 'h').fortune = 1;
    lesDesA(3, 96, () => lancerLAttaque(banc.getState()));
    expect(enAttente()?.result?.hit).toBe(false);
    lesDesA(3, 12, () => banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState())));
    expect([enAttente()?.rerolled, enAttente()?.result?.attackerRoll]).toEqual([true, 12]);
    banc.getState().jetValider('cascade');
    expect(tirs(banc)).toEqual(['cible', 'cible']);
    draineEtapes(banc.getState, 60);
    expect(tirs(banc)).toEqual(['cible', 'cible', 'cible']);
  });

  it('la volée d’un tir immobile reste immobile (LDB 14 l.70 ; CRB 036 l.161)', () => {
    const cible = (tirImmobile: boolean): number => {
      const banc = tirer(cat, ['volee-fx'], touche, { seule: true, tirImmobile });
      avanceJusquAuGenre(banc.getState, 'jetDAttaque');
      const jet = fenetreDAttaque(banc.getState())!.jet;
      return jet && 'pending' in jet ? jet.pending.target : NaN;
    };
    expect(cible(true) - cible(false)).toBe(nom === '4e' ? 10 : 0);
  });

  it('un tir manqué se divise aussi, et la machine garde la cible principale', () => {
    const banc = tirer(cat, ['volee-fx'], manque, { machine: true });
    draineEtapes(banc.getState, 60);
    expect(tirs(banc)).toEqual(['cible', 'cible', 'cible']);
  });

  it('la cible principale tombée, les projectiles restants vont à un adversaire proche d’elle', () => {
    const banc = tirer(cat, ['volee-fx'], { ...touche, autoKill: true }, { machine: true });
    draineEtapes(banc.getState, 60);
    expect(tirs(banc)).toEqual(['voisin', 'voisin']);
  });

  it('l’adversaire invisible n’est pas une cible de la volée', () => {
    const cache = (banc: Banc) => { de(banc, 'voisin').activeEffects = [{ label: 'invisible', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'inapercu', forme: 'invisible' }] }]; return banc; };
    const seule = cache(tirer(cat, ['volee-fx'], touche));
    draineEtapes(seule.getState, 60, undefined, (e) => (e.kind === 'cibleDeLaVolee' ? 'voisin' : undefined));
    expect(tirs(seule)).toEqual(['cible', 'cible', 'cible']);
    const tombee = cache(tirer(cat, ['volee-fx'], { ...touche, autoKill: true }, { machine: true }));
    draineEtapes(tombee.getState, 60);
    expect(tirs(tombee)).toEqual([]);
  });
});

describe.each(COEURS)('la munition magique qui manque sa cible (ADE II 21 l.276), cœur %s', (_nom, cat) => {
  const seuil = (banc: Banc) => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'recuperationDeMunition')?.target;
  const auSol = (banc: Banc) => (banc.getState().scene?.entities ?? []).filter((e) => e.pos.x === 4 && e.pos.y === 1).length;

  it('se retrouve à 90 %, à 50 % sur la roche, la boue ou la tourbe', () => {
    expect([undefined, 'roche', 'boue', 'tourbe'].map((sol) => seuil(tirer(cat, ['magique-fx'], manque, { sol })))).toEqual([90, 50, 50, 50]);
  });

  it('retrouvée, elle gît à la case de la cible ; perdue, rien', () => {
    const [trouvee, perdue] = [12, 95].map((d100) => { const b = tirer(cat, ['magique-fx'], manque, { d100 }); draineEtapes(b.getState, 60); return b; });
    expect([trouvee, perdue].map((b) => [auSol(b), munitions(b)])).toEqual([[1, 2], [0, 2]]);
  });

  it('ni celle qui touche, ni la munition ordinaire n’ouvrent ce dé', () => {
    expect([tirer(cat, ['magique-fx'], touche), tirer(cat, [], manque)].map(seuil)).toEqual([undefined, undefined]);
  });
});
