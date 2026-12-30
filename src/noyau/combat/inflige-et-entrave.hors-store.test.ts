/** Immobilisante et Inflict (Condition) à la touche, sous chaque cœur, et l'arme qui entrave. LDB 62 l.254-256 ;
 *  CRB 086 l.181, l.200, l.236-238 ; CRB 042 l.79 ; #6968 */
import { issueDeMarge } from '../../engine/issueDeTest';
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { qualiteDeFixture } from '../../engine/bouclierDuCrb.testkit';
import type { AttackResult } from '../../engine/modeDeCombat';
import { hasCondition } from '../../engine/conditions';
import { poserLEtat } from '../../engine/poseDesEtats';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { nomDe } from '../../engine/nom';
import { dataLabel } from '../../data/schemas/dataLabel';
import { issueDuCoupDeTest } from '../../engine/journal.testkit';
import type { Combatant, HitLocation, Weapon } from '../../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { seedBattleRng } from '../battleRng';
import { areaTargets, resolveWeaponArea } from '../combatArea';
import { offresDeLActif } from '../verbesDeLaBarre';
import { applyAttackResult } from './toucheDuCoup';
import { buildAiInput } from './vueIA';
import { firedAttackBlock } from './environnement';
import { chooseEnemyAction } from '../monde/ai';
import { pickAttackWeaponList } from '../mount';
import { appliquerLaRecuperation } from './recover';
import { PASSE } from '../laissezPasser.testkit';
import { emptyScene } from '../monde/sceneNeuve';

type Coeur = '4e' | '5e';
const COEURS: Coeur[] = ['4e', '5e'];

const IMMOBILISANTE = 'immobilisante-de-fixture';
const IMMOBILISANTE_FIXE = 'immobilisante-fixe-de-fixture';
const EXPLOSION = 'explosion-de-fixture';
const BOLAS = 'bolas-de-fixture';
const RELACHER = 'relacher-de-fixture';
const INFLIGE = { 'a-terre': 'inflige-a-terre-de-fixture', assourdi: 'inflige-assourdi-de-fixture', 'en-flammes': 'inflige-en-flammes-de-fixture' } as const;

const touche = (ops: object[]) => [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops } } }];
const qualite = (id: string, champs: object) =>
  ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('4e'), ...champs });
const immobilisante = (id: string, escapeStrength: unknown) =>
  qualite(id, { effects: touche([{ op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength }]), variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e') }] });

const SUR_UNE_JAMBE = { kind: 'any', of: [{ kind: 'location', is: 'jambeG' }, { kind: 'location', is: 'jambeD' }] };
const FIXTURES: Omit<LivreDeTest, 'regles'> = {
  'qualities.json': [
    immobilisante(IMMOBILISANTE, { charOf: 'force' }),
    immobilisante(IMMOBILISANTE_FIXE, '$indice'),
    ...Object.entries(INFLIGE).map(([etat, id]) => qualite(id, { effects: touche([{ op: 'condition', id: { id: etat } }]) })),
    qualiteDeFixture(EXPLOSION, { explosion: 'radius' }, { capabilities: { explosion: 'diameter', sansOpposition: true }, passive: [{ op: 'weaponDamageMod', sansDR: true }] }),
  ] as unknown as NonNullable<LivreDeTest['qualities.json']>,
  'trappings.json': [{
    id: BOLAS, type: 'trappings', label: BOLAS, accord: 'masculin', categorie: 'distance', subType: { id: 'lancer' }, enc: 0, availability: 'rare',
    reach: null, range: { bf: 3 }, localisation: null, pa: null, damage: { plusBF: true, flat: 0, bare: true }, qualities: [], price: null, source: sourceDuCoeur('4e'),
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'si', condition: SUR_UNE_JAMBE, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
      { op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength: 35 }, { op: 'condition', id: { id: 'a-terre' } }] } } } }] }],
  }] as unknown as NonNullable<LivreDeTest['trappings.json']>,
  'actions.json': [{
    id: RELACHER, type: 'actions', label: RELACHER, icon: 'action/se-liberer', surface: 'situation', gate: 'arme-qui-entrave',
    run: 'mettreFinALEntrave', candidates: 'armes-qui-entravent', coutAction: 'gratuit', rendu: null,
  }] as unknown as NonNullable<LivreDeTest['actions.json']>,
};
const CAT: Record<Coeur, Catalogue> = {
  '4e': catalogueAvec(FIXTURES, { regles: SANS_DEROUTE, coeur: '4e' }),
  '5e': catalogueAvec(FIXTURES, { regles: SANS_DEROUTE, coeur: '5e' }),
};

const arme = (uid: string, qualities: Weapon['qualities'], type: Weapon['type'] = 'melee'): Weapon =>
  ({ uid, label: uid, type, damage: { plusBF: true, flat: 0, bare: true }, qualities, hand: 'main', hands: 1, ...(type === 'distance' ? { range: 20 } : {}) });
const combattant = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos: { x, y: 0 }, size: 'moyenne', wounds: blessuresDeBase(30), characteristics: { force: 47 }, ...over } as Partial<Combatant>);

/** Un combat de `porteur` contre `victime` sur le banc du cœur `coeur`. */
function combat(coeur: Coeur, armes: Weapon[], victime: Partial<Combatant> = {}, porteur: Partial<Combatant> = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: CAT[coeur] });
  seedBattleRng(1);
  banc.setState({
    scene: emptyScene('scene-test', 8, 4), gameTime: 12 * 60,
    battle: { combatants: [combattant('porteur', 0, { weapons: armes, ...porteur }), combattant('victime', 1, victime)], order: ['porteur', 'victime'], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, reachable: new Map() } as never,
  });
  return banc;
}
const vivant = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Le refus de frapper avec l'arme `w` qui entrave un adversaire, au nom du porteur. */
const entrave = (banc: Banc, w: Weapon) => ({ motif: 'armeQuiEntrave', qui: nomDe(vivant(banc, 'porteur')), arme: dataLabel(w.label) });
/** Le coup de `w`, réussi ou manqué, à la Localisation `location`, par le flux de la touche (`applyAttackResult`). */
function frapper(banc: Banc, w: Weapon, hit = true, location: HitLocation = 'corps'): void {
  const res = {
    hit, attackerRoll: 30, netSL: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, woundsLost: 0, location,
    attackerDetail: { roll: 30, target: 50, success: hit, sl: 2 }, issue: issueDuCoupDeTest(hit),
  } as unknown as AttackResult;
  applyAttackResult(banc.getState, banc.setState, vivant(banc, 'porteur'), vivant(banc, 'victime'), w, res, { suite: { passe: PASSE } });
}
const empetre = (banc: Banc) => vivant(banc, 'victime').conditions.find((x) => x.id === 'empetre');

describe('Immobilisante à la touche (LDB 62 l.254-256 ; CRB 086 l.236-238)', () => {
  it.each(COEURS)('%s : sans Indice, la Force d’évasion est la Force du porteur', (coeur) => {
    const w = arme('lacet', [{ id: IMMOBILISANTE }]);
    const banc = combat(coeur, [w]);
    frapper(banc, w);
    expect(empetre(banc)?.pionsLies?.[0].entrave?.escapeStrength).toBe(47);
  });
  it.each(COEURS)('%s : à Indice, la Force d’évasion est l’Indice de l’instance', (coeur) => {
    const w = arme('filet', [{ id: IMMOBILISANTE_FIXE, value: coeur === '4e' ? 55 : 50 }], 'distance');
    const banc = combat(coeur, [w]);
    frapper(banc, w);
    expect(empetre(banc)?.pionsLies?.[0].entrave?.escapeStrength).toBe(coeur === '4e' ? 55 : 50);
  });
  it.each(COEURS)('%s : deux touches, deux États Empêtré (LDB 62 l.256, LDB 16 l.11 ; CRB 042 l.79)', (coeur) => {
    const w = arme('lacet', [{ id: IMMOBILISANTE }]);
    const banc = combat(coeur, [w]);
    frapper(banc, w);
    frapper(banc, w);
    expect(empetre(banc)?.value).toBe(2);
  });
});

describe('Inflict (Condition) : l’État à la touche, rien à l’échec (CRB 086 l.236)', () => {
  it.each(Object.entries(INFLIGE))('%s', (etat, id) => {
    const pose = (hit: boolean) => {
      const w = arme('arme', [{ id }]);
      const banc = combat('5e', [w]);
      frapper(banc, w, hit);
      return hasCondition(vivant(banc, 'victime'), etat, CAT['5e']);
    };
    expect({ touche: pose(true), manque: pose(false) }).toEqual({ touche: true, manque: false });
  });
  it('l’État passe aux cibles secondaires d’une Explosion (CRB 086 l.212)', () => {
    const w = arme('bombe', [{ id: EXPLOSION, value: 5 }, { id: INFLIGE.assourdi }], 'distance');
    const banc = combat('5e', [w]);
    const voisin = combattant('voisin', 2);
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants, voisin] } as never });
    const b = banc.getState().battle!;
    resolveWeaponArea(banc.getState, banc.setState, { passe: PASSE, attacker: b.combatants[0], primaryTarget: b.combatants[1], weapon: w, damage: 8, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles: 1 },
      areaTargets(null, b.combatants, 2));
    expect(hasCondition(vivant(banc, 'voisin'), 'assourdi', CAT['5e'])).toBe(true);
  });
});

describe('Bolas : Empêtré 35 et À Terre sur une jambe, sous 5e seulement (CRB 086 l.181, l.200)', () => {
  const bolas = (coeur: Coeur): Weapon => {
    let n = 0;
    const objet = itemFromTrappingById(BOLAS, () => `bolas-${++n}`, undefined, undefined, CAT[coeur])!;
    return { ...arme('bolas', objet.qualities ?? [], 'distance'), ...(objet.onHitEffects ? { onHitEffects: objet.onHitEffects } : {}) };
  };
  const effets = (coeur: Coeur, location: HitLocation) => {
    const w = bolas(coeur);
    const banc = combat(coeur, [w]);
    frapper(banc, w, true, location);
    return { empetre: empetre(banc)?.pionsLies?.[0].entrave?.escapeStrength ?? null, aTerre: hasCondition(vivant(banc, 'victime'), 'a-terre', CAT[coeur]) };
  };
  it('5e : une jambe porte les deux États ; le corps, aucun', () => {
    expect({ jambe: effets('5e', 'jambeD'), corps: effets('5e', 'corps') })
      .toEqual({ jambe: { empetre: 35, aTerre: true }, corps: { empetre: null, aTerre: false } });
  });
  it('4e : aucun de ces effets, même sur une jambe', () => {
    expect(effets('4e', 'jambeG')).toEqual({ empetre: null, aTerre: false });
  });
});

describe('L’arme qui entrave ne frappe pas tant que dure l’entrave (LDB 62 l.256 ; CRB 086 l.238)', () => {
  it.each(COEURS)('%s : refusée après la touche, libérée par l’évasion de la victime ; une autre arme frappe', (coeur) => {
    const lacet = arme('lacet', [{ id: IMMOBILISANTE }]);
    const dague = arme('dague', []);
    const banc = combat(coeur, [lacet, dague]);
    const refus = (w: Weapon) => firedAttackBlock(banc.getState, vivant(banc, 'porteur'), vivant(banc, 'victime'), w.uid);
    frapper(banc, lacet);
    const pendant = { lacet: refus(lacet), dague: refus(dague) };
    appliquerLaRecuperation(banc.getState, banc.setState, vivant(banc, 'victime'), 'empetre', { success: true, netSL: 6 }, undefined);
    expect({ pendant, apres: refus(lacet) }).toEqual({ pendant: { lacet: entrave(banc, lacet), dague: null }, apres: null });
  });
  it('5e : deux armes tiennent chacune leur pion ; l’évasion d’un pion libère sa seule arme (CRB 042 l.79)', () => {
    const lacet = arme('lacet', [{ id: IMMOBILISANTE }]);
    const filet = arme('filet', [{ id: IMMOBILISANTE }]);
    const banc = combat('5e', [lacet, filet]);
    const refus = () => Object.fromEntries([lacet, filet].map((w) => [w.uid, firedAttackBlock(banc.getState, vivant(banc, 'porteur'), vivant(banc, 'victime'), w.uid)]));
    frapper(banc, lacet);
    frapper(banc, filet);
    const tenus = refus();
    appliquerLaRecuperation(banc.getState, banc.setState, vivant(banc, 'victime'), 'empetre', { success: true, netSL: 1 }, undefined);
    const unPion = { pions: empetre(banc)?.value, refus: refus() };
    appliquerLaRecuperation(banc.getState, banc.setState, vivant(banc, 'victime'), 'empetre', { success: true, netSL: 1 }, undefined);
    expect({ tenus, unPion, aucun: refus() }).toEqual({
      tenus: { lacet: entrave(banc, lacet), filet: entrave(banc, filet) },
      unPion: { pions: 1, refus: { lacet: null, filet: entrave(banc, filet) } },
      aucun: { lacet: null, filet: null },
    });
  });
});

describe('Mettre fin à l’entrave à volonté (LDB 62 l.256 ; CRB 086 l.238)', () => {
  const offres = (banc: Banc) => {
    const s = banc.getState();
    return offresDeLActif({ state: s, active: vivant(banc, 'porteur'), battle: s.battle!, scene: s.scene, gameTime: s.gameTime })
      .filter((o) => o.actionId === RELACHER).map((o) => [o.args.weaponUid, o.gate.ok]);
  };
  it('5e : offerte par arme qui entrave ; son jeu ôte les seuls pions de cette arme, sans l’Action', () => {
    const lacet = arme('lacet', [{ id: IMMOBILISANTE }]);
    const filet = arme('filet', [{ id: IMMOBILISANTE }]);
    const banc = combat('5e', [lacet, filet], {}, { camp: 'groupe' } as Partial<Combatant>);
    const refus = (w: Weapon) => firedAttackBlock(banc.getState, vivant(banc, 'porteur'), vivant(banc, 'victime'), w.uid);
    const avant = offres(banc);
    frapper(banc, lacet);
    frapper(banc, filet);
    const tenues = offres(banc);
    const action = banc.getState().battle!.acted;
    banc.jouerLaCase(RELACHER, { weaponUid: 'filet' });
    expect({ avant, tenues, pions: empetre(banc)?.value, filet: refus(filet), lacet: refus(lacet), action: banc.getState().battle!.acted === action, restantes: offres(banc) }).toEqual({
      avant: [], tenues: [['lacet', true], ['filet', true]], pions: 1, filet: null, lacet: entrave(banc, lacet), action: true, restantes: [['lacet', true]],
    });
  });
});

describe('L’IA tient compte de l’arme qui entrave en mêlée (LDB 62 l.256 ; CRB 086 l.238)', () => {
  const HEROS = { camp: 'groupe' } as Partial<Combatant>;
  /** La touche de `w` d'un tour précédent : l'Action du tour courant reste libre. */
  const entraver = (banc: Banc, w: Weapon) => {
    frapper(banc, w);
    banc.setState({ battle: { ...banc.getState().battle!, acted: false } as never });
  };
  it('une arme libre : l’IA frappe la cible au contact, et la frappe prend l’arme libre', () => {
    const lacet = arme('lacet', [{ id: IMMOBILISANTE }]);
    const dague = arme('dague', []);
    const banc = combat('5e', [lacet, dague], HEROS);
    entraver(banc, lacet);
    const porteur = vivant(banc, 'porteur');
    const decision = chooseEnemyAction(buildAiInput(porteur, banc.getState));
    const s = banc.getState();
    expect({ decision: [decision.kind, 'targetId' in decision ? decision.targetId : null], arme: pickAttackWeaponList(s.scene, s.battle!.combatants, porteur, vivant(banc, 'victime')).uid })
      .toEqual({ decision: ['melee', 'victime'], arme: 'dague' });
  });
  it('seule l’arme qui entrave : l’IA ne choisit pas de la frapper', () => {
    const lacet = arme('lacet', [{ id: IMMOBILISANTE }]);
    const banc = combat('5e', [lacet], HEROS);
    entraver(banc, lacet);
    const decision = chooseEnemyAction(buildAiInput(vivant(banc, 'porteur'), banc.getState));
    expect(decision.kind).not.toBe('melee');
  });
});


describe('Un Empêtré minuté s’évade pareil, seul ou à côté d’un pion lié (LDB 16 l.66 ; CRB 042 l.79)', () => {
  it('5e : le pion minuté posé à côté d’un pion lié part à l’évasion, comme le pion minuté seul', () => {
    const lacet = arme('lacet', [{ id: IMMOBILISANTE }]);
    const minute = (banc: Banc) => poserLEtat(vivant(banc, 'victime'), 'empetre', 1, CAT['5e'], { pose: { escapeStrength: 30 }, duree: { roundsLeft: 3 } });
    const seule = combat('5e', [lacet]);
    minute(seule);
    appliquerLaRecuperation(seule.getState, seule.setState, vivant(seule, 'victime'), 'empetre', { success: true, netSL: 1 }, undefined);
    const lie = combat('5e', [lacet]);
    frapper(lie, lacet);
    minute(lie);
    const pions = empetre(lie)?.value;
    appliquerLaRecuperation(lie.getState, lie.setState, vivant(lie, 'victime'), 'empetre', { success: true, netSL: 2 }, undefined);
    expect({ instance: empetre(seule) ?? null, pions, lie: empetre(lie) ?? null }).toEqual({ instance: null, pions: 2, lie: null });
  });
});
