/**
 * Le rechargement au cœur 5e (#6163) : autant d'Actions que le Reload Rating, sans Test, une de moins à coups restants et
 * sous Rapid Reload, l'Arme d'équipe doublée (maison), ni interruption ni aidant ; le cœur 4e garde son Test étendu.
 * CRB 086 l.264-266, l.294-296 ; CRB 021 l.498 ; AA 79 l.11-16 ; LDB 62 l.333
 */
import { describe, it, expect } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { catalogueDuJeu5e, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { bibliothequeDe, composer, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { applyAttackResult } from './combat/toucheDuCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { applyShipPostes, rechargeDuTour } from './monde/shipPostes';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { actionsDeRecharge } from '../engine/combatFeatures/dispatch';
import { loadRegister, reloadProgressOf, weaponLoaded } from '../engine/weaponLoad';
import { redigerLEntree } from '../hote/journal';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { EntreeDuJournal } from '../engine/journal';
import type { BattleState } from './etatDeBataille';
import type { Combatant, ItemInstance, ShipPoste, Weapon } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

/** Le talent de fixture qui réduit la Recharge (`reduitLaRecharge`). */
const TALENT_RR = 'talent-de-test-recharge-reduite';

/** Le catalogue du jeu des tests sous `composition`, augmenté du talent de fixture `TALENT_RR`. */
function catalogueAvecLeTalent(composition: Parameters<typeof composer>[1]): Catalogue {
  const bib = bibliothequeDe(catalogueDuJeu5e());
  const talent = { id: TALENT_RR, type: 'talents', label: 'Recharge réduite (test)', max: 1, desc: 'Fixture.', specs: [], source: { book: 'livre-de-base', page: 0 }, combat: { reduitLaRecharge: true } };
  return composer({ ...bib, 'talents.json': [...(bib['talents.json'] as unknown[]), talent] }, composition);
}
const CAT_5E = catalogueAvecLeTalent(JEU_DE_TEST_5E.composition);
const CAT_4E = catalogueAvecLeTalent({ regles: {} });

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 60, force: 35, endurance: 35, initiative: 35, agilite: 35, dexterite: 35, intelligence: 35, 'force-mentale': 35, sociabilite: 35 };

/** Une arme à distance à Recharge `indice`, `over` en plus. */
const arme = (indice: number, over: Partial<Weapon> = {}): Weapon => ({
  uid: 'w-arb', label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, reload: indice,
  qualities: [{ id: 'recharge', value: indice }], ...over,
});

function tireur(id: string, camp: 'groupe' | 'ennemis', weapons: Weapon[], over: Partial<Combatant> = {}): Combatant {
  return combattantDeTest({
    id, label: id, camp, characteristics: CHARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    skills: [], talents: [], traits: [], engagedWith: [], size: 'moyenne', weapons, items: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over,
  });
}

const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] };
const TOUCHE: AttackResult = naitreLaTouche({
  attackerRoll: 40, netSL: 2, location: 'corps', damage: 5, woundsLost: 5,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee');

/** Un banc sous `cat`, au tour de `premier` face à `second`, hors contact. */
function auTour(cat: Catalogue, premier: Combatant, second: Combatant): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat });
  premier.pos = { x: 5, y: 5 };
  second.pos = { x: 1, y: 1 };
  const battle = {
    combatants: [premier, second], order: [premier.id, second.id], baseOrder: [premier.id, second.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, scene: emptyScene('scene-test', 16, 16), party: [], partyPos: { x: 0, y: 0 }, mode: 'battle' });
  return banc;
}

const enJeu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const recharges = (banc: Banc): EntreeDuJournal[] => banc.getState().battle!.log.map((e) => e.entree).filter((e) => e.sorte === 'etendu');
const tourSuivant = (banc: Banc) => banc.setState({ battle: { ...banc.getState().battle!, acted: false } });

describe('Rechargement au cœur 5e : autant d’Actions que la Recharge, sans Test (CRB 086 l.296)', () => {
  it('Recharge 2 : deux gestes, deux Actions, chargée au second, sans jet ni étape ; la visée levée', () => {
    const H = tireur('h', 'groupe', [arme(2, { loaded: false })], { aiming: true });
    const banc = auTour(CAT_5E, H, tireur('e', 'ennemis', [EPEE]));
    banc.getState().rechargerLArme();
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle!.acted).toBe(true);
    expect(enJeu(banc, 'h').aiming).toBe(false);
    expect(reloadProgressOf(enJeu(banc, 'h'), enJeu(banc, 'h').weapons[0])).toBe(1);
    expect(weaponLoaded(enJeu(banc, 'h'), enJeu(banc, 'h').weapons[0])).toBe(false);
    tourSuivant(banc);
    banc.getState().rechargerLArme();
    expect(weaponLoaded(enJeu(banc, 'h'), enJeu(banc, 'h').weapons[0])).toBe(true);
    expect(banc.getState().battle!.log.some((e) => e.entree.sorte === 'jet')).toBe(false);
    expect(recharges(banc)).toEqual([
      { sorte: 'etendu', test: 'rechargeEnActions', porteur: 'h', objet: 'Arbalète', cumul: 1, cible: 2 },
      { sorte: 'etendu', test: 'rechargeEnActions', porteur: 'h', objet: 'Arbalète', cumul: 2, cible: 2 },
    ]);
    expect(recharges(banc).map(redigerLEntree)).toEqual(['h recharge Arbalète (1/2 Actions).', 'h a rechargé Arbalète.']);
  });

  it('Rapid Reload (`reduitLaRecharge`) : Recharge 2 en un geste (CRB 021 l.498)', () => {
    const H = tireur('h', 'groupe', [arme(2, { loaded: false })], { talents: [{ talentId: TALENT_RR, times: 1 }] as never });
    const banc = auTour(CAT_5E, H, tireur('e', 'ennemis', [EPEE]));
    banc.getState().rechargerLArme();
    expect(weaponLoaded(enJeu(banc, 'h'), enJeu(banc, 'h').weapons[0])).toBe(true);
    expect(recharges(banc)).toEqual([{ sorte: 'etendu', test: 'rechargeEnActions', porteur: 'h', objet: 'Arbalète', cumul: 1, cible: 1 }]);
  });

  it('Recharge 1 et Rapid Reload : toujours prête, deux tirs sur deux tours sans recharger ; sans le talent, déchargée', () => {
    const avec = tireur('h', 'groupe', [arme(1, { loaded: true })], { talents: [{ talentId: TALENT_RR, times: 1 }] as never });
    const banc = auTour(CAT_5E, avec, tireur('e', 'ennemis', [EPEE]));
    for (let tir = 0; tir < 2; tir++) {
      applyAttackResult(banc.getState, banc.setState, enJeu(banc, 'h'), enJeu(banc, 'e'), enJeu(banc, 'h').weapons[0], TOUCHE, { suite: { passe: PASSE } });
      expect(weaponLoaded(enJeu(banc, 'h'), enJeu(banc, 'h').weapons[0])).toBe(true);
      tourSuivant(banc);
    }
    const sans = auTour(CAT_5E, tireur('h', 'groupe', [arme(1, { loaded: true })]), tireur('e', 'ennemis', [EPEE]));
    applyAttackResult(sans.getState, sans.setState, enJeu(sans, 'h'), enJeu(sans, 'e'), enJeu(sans, 'h').weapons[0], TOUCHE, { suite: { passe: PASSE } });
    expect(weaponLoaded(enJeu(sans, 'h'), enJeu(sans, 'h').weapons[0])).toBe(false);
  });

  it('Recharge 1 et Rapid Reload : la munition changée la laisse chargée de la nouvelle ; sans le talent, déchargée', () => {
    const munition = (uid: string): ItemInstance => ({ uid, kind: 'ammo', label: uid, subType: 'groupe-de-test', qty: 5, qualities: [], enc: 0, equipped: false });
    const chargee = () => arme(1, { subType: 'groupe-de-test', loaded: true, ammoUid: 'am1', loadedAmmoUid: 'am1' });
    const bascule = (talents: Combatant['talents']) => {
      const banc = auTour(CAT_5E, tireur('h', 'groupe', [chargee()], { talents, skills: [{ id: 'projectiles', spec: 'groupe-de-test', characteristic: 'capacite-de-tir', advances: 0 }], items: [munition('am1'), munition('am2')] }), tireur('e', 'ennemis', [EPEE]));
      banc.getState().approvisionnerLArme('am2', 'w-arb');
      const h = enJeu(banc, 'h');
      return { charge: weaponLoaded(h, h.weapons[0]), coup: loadRegister(h, h.weapons[0]).loadedAmmoUid, offerte: rechargeDuTour(objetDuNarratif(null, CAT_5E), h, banc.getState().battle!, null, undefined, CAT_5E)?.arme.uid };
    };
    expect(bascule([{ talentId: TALENT_RR, times: 1 }] as never)).toEqual({ charge: true, coup: 'am2', offerte: undefined });
    expect(bascule([])).toEqual({ charge: false, coup: undefined, offerte: 'w-arb' });
  });

  it('Repeater à coups restants : offert, une Action de moins (CRB 086 l.264-266, l.296) ; au 4e, rien à recharger', () => {
    const repetition = (): Weapon => arme(4, { qualities: [{ id: 'recharge', value: 4 }, { id: 'a-repetition', value: 4 }], loaded: true, chambered: 2 });
    const banc5 = auTour(CAT_5E, tireur('h', 'groupe', [repetition()]), tireur('e', 'ennemis', [EPEE]));
    expect(rechargeDuTour(objetDuNarratif(null, CAT_5E), enJeu(banc5, 'h'), banc5.getState().battle!, null, undefined, CAT_5E)?.arme.uid).toBe('w-arb');
    banc5.getState().rechargerLArme();
    expect(recharges(banc5)).toEqual([{ sorte: 'etendu', test: 'rechargeEnActions', porteur: 'h', objet: 'Arbalète', cumul: 1, cible: 3 }]);
    const banc4 = auTour(CAT_4E, tireur('h', 'groupe', [repetition()]), tireur('e', 'ennemis', [EPEE]));
    expect(rechargeDuTour(objetDuNarratif(null, CAT_4E), enJeu(banc4, 'h'), banc4.getState().battle!, null, undefined, CAT_4E)).toBeUndefined();
  });

  it('une blessure entre deux gestes garde le cumul au 5e, le remet à zéro au 4e (LDB 62 l.333)', () => {
    const cumulApresLaBlessure = (cat: Catalogue): number => {
      const banc = auTour(cat, tireur('e', 'ennemis', [EPEE]), tireur('h', 'groupe', [arme(3, { loaded: false, reloadProgress: 1 })]));
      applyAttackResult(banc.getState, banc.setState, enJeu(banc, 'e'), enJeu(banc, 'h'), EPEE, TOUCHE, { suite: { passe: PASSE } });
      return reloadProgressOf(enJeu(banc, 'h'), enJeu(banc, 'h').weapons[0]);
    };
    expect(cumulApresLaBlessure(CAT_5E)).toBe(1);
    expect(cumulApresLaBlessure(CAT_4E)).toBe(0);
  });

  it('Arme d’équipe 2 doublée en sous-effectif, Rapid Reload avant le doublement (AA 79 l.11-16, maison)', () => {
    const baliste: Weapon = arme(3, { qualities: [{ id: 'recharge', value: 3 }, { id: 'arme-d-equipe', value: 2 }] });
    const rr = tireur('h', 'groupe', [baliste], { talents: [{ talentId: TALENT_RR, times: 1 }] as never });
    const nu = tireur('n', 'groupe', [baliste]);
    expect(actionsDeRecharge(rr, baliste, undefined, CAT_5E)).toBe(4);
    expect(actionsDeRecharge(rr, baliste, 1, CAT_5E)).toBe(4);
    expect(actionsDeRecharge(rr, baliste, 2, CAT_5E)).toBe(2);
    expect(actionsDeRecharge(nu, baliste, undefined, CAT_5E)).toBe(6);
  });

  it('pièce de navire : le chef sans tour paie par son engagement, les servants engagés, doublée en sous-effectif (MDG 72 l.32, l.48)', () => {
    const marin = (id: string, pos: { x: number; y: number }): Combatant => combattantDeTest({ id, label: id, camp: 'groupe',
      characteristics: { ...CHARS, 'capacite-de-tir': 70 }, wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], fortune: 0, resilience: 0,
      skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 20 }], talents: [], weapons: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos });
    const BOULETS: ItemInstance = { uid: 'boulets', kind: 'ammo', label: 'Boulets', subType: 'munition-de-siege', qty: 4, qualities: [], enc: 0, equipped: false };
    const recharger = (equipage: Combatant[]) => {
      const poste = { side: 'tribord', loaded: false, reloadProgress: 0, crewIds: equipage.map((c) => c.id), ammo: [BOULETS],
        item: { uid: 'canon', label: 'Canon', kind: 'distance', subType: 'armes-de-siege', weaponGroup: 'poudre-noire', damage: { flat: 14, plusBF: false }, range: 75,
          qualities: [{ id: 'recharge', value: 2 }, { id: 'arme-d-equipe', value: 2 }] } } as unknown as ShipPoste;
      const navire = combattantDeTest({ id: 'ship', label: 'Frégate', camp: 'groupe', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille',
        crewIds: poste.crewIds, postes: [poste], pos: { x: 5, y: 5 }, conditions: [], weapons: [] });
      const banc = ouvrirLeBanc({ catalogue: CAT_5E });
      const tous = [navire, ...equipage];
      applyShipPostes(tous);
      banc.setState({ battle: { combatants: tous, order: ['ship'], turn: 0, round: 1, acted: false, log: [], crewActed: {} } as never, party: equipage, facing: { ship: 'N' }, scene: null as never });
      banc.getState().rechargerLArme('canon');
      return banc;
    };
    const seul = recharger([marin('chef', { x: 5, y: 5 })]);
    expect(seul.getState().pendingCascade).toBeNull();
    expect(seul.getState().battle!.acted).toBe(false);
    expect(seul.getState().battle!.crewActed?.ship).toEqual(['chef']);
    expect(enJeu(seul, 'ship').postes![0].reloadProgress).toBe(1);
    expect(recharges(seul)).toMatchObject([{ test: 'rechargeEnActions', cumul: 1, cible: 4 }]);
    const servie = recharger([marin('chef', { x: 5, y: 5 }), marin('aide', { x: 5, y: 6 })]);
    expect([...servie.getState().battle!.crewActed!.ship].sort()).toEqual(['aide', 'chef']);
    expect(recharges(servie)).toMatchObject([{ test: 'rechargeEnActions', cumul: 1, cible: 2 }]);
  });

  it('l’IA recharge par le même geste : sans étape ni jet, son Action payée', () => {
    const banc = auTour(CAT_5E, tireur('e', 'ennemis', [arme(2, { loaded: false })]), tireur('h', 'groupe', [EPEE]));
    runEnemyAI(banc.getState, banc.setState, 'e');
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle!.acted).toBe(true);
    expect(reloadProgressOf(enJeu(banc, 'e'), enJeu(banc, 'e').weapons[0])).toBe(1);
    expect(banc.getState().battle!.log.filter((e) => e.actorId === 'e').map((e) => e.entree.sorte)).toEqual(['etendu']);
  });

  it('l’option maison de l’aidant n’est offerte qu’au cœur 4e', () => {
    expect(regle('recharge-aidant-depense-son-action', CAT_4E)).toBe(true);
    expect(() => regle('recharge-aidant-depense-son-action', CAT_5E)).toThrow();
  });
});
