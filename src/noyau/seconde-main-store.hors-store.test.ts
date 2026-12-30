/**
 * LA VALEUR DE LA 2ᵉ FRAPPE DU MANIEMENT DE DEUX ARMES, jouée par le noyau (validation de l'attaque → `jouerLaSuiteDuCoup`).
 * LDB 10 l.769 ; LDB 18 l.53 ; LDB 13 l.183 ; LDB 41 l.170 ; MDG 70 l.5, l.72 ; AA 77 l.22 ; #1595 c.6229354257, c.6229550544.
 */
import { critiqueLu } from '../engine/shipCritical.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade, tirerLesLocalisations } from './cascade.testkit';
import { catalogueDeCibleInconsciente } from './coupHorsBataille.testkit';
import { resolveMelee } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { makeRNG } from '../engine/dice';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { CascadeStep } from './pendings/cascade';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { desDe } from '../engine/dice.testkit';
import { attaquePosee } from './attaque.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARM = (pa: number) => ({ tete: pa, brasG: pa, brasD: pa, corps: pa, jambeG: pa, jambeD: pa });

const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp, important: true, characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne', armour: ARM(0),
    ...over,
  }) as unknown as Combatant);

const epee = { uid: 'm', label: 'Épée', type: 'melee', hand: 'main', hands: 1, damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
const rapiere = { ...epee, label: 'Rapière', qualities: [{ id: 'empaleuse' }] } as unknown as Weapon;
const dague = { uid: 'o', label: 'Dague', type: 'melee', hand: 'secondaire', hands: 1, damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
const piece = (qualites: string[], pa: number): ItemInstance =>
  ({ uid: 'p1', label: 'Pièce', kind: 'armor', equipped: true, pa, locs: [...LOCALISATIONS_DE_COUP], qualities: qualites.map((id) => ({ id })) }) as unknown as ItemInstance;

const GRAINE = 11;

interface Frappe {
  /** Le jet de la main directrice. */
  roll: number;
  cible?: Partial<Combatant>;
  pieces?: ItemInstance[];
  arme?: Weapon;
  retenu?: boolean;
  /** Un humain tient la cible (siège MJ) : sa fenêtre de Déviation s'ouvre. */
  tenu?: boolean;
  /** La touche, résolue par le moteur à la place de `rederivePassiveAttack`. */
  resoudre?: (heros: Combatant, cible: Combatant, arme: Weapon) => AttackResult;
  /** Les ops que le héros porte avant la frappe. */
  opsDuHeros?: GameOp[];
}

/** La 1ʳᵉ frappe d'un Maniement de deux armes, confirmée. */
function premiereFrappe({ roll, cible: over = {}, pieces = [], arme = epee, retenu = false, tenu = false, resoudre, opsDuHeros = [] }: Frappe) {
  const heros = mk('groupe', 'bretteur', { weapons: [arme, dague], talents: [{ talentId: 'maniement-de-deux-armes', times: 1 }] } as never); // LDB 10 l.763-769
  applyOps(heros, opsDuHeros, { auteurId: null, idNeuf: idsDeTest });
  const cible = mk('ennemis', 'cible', { pos: { x: 1, y: 0 }, conditions: [{ id: 'surpris' }], ...over } as never); // LDB 16 l.135
  const voisin = mk('ennemis', 'voisin', { pos: { x: 0, y: 1 } } as never); // LDB 10 l.769
  if (pieces.length) { poserLInventaire(cible, structuredClone(pieces)); recomputeLoadout(cible); }
  const battle = {
    combatants: [heros, cible, voisin], order: ['bretteur', 'cible', 'voisin'], baseOrder: ['bretteur', 'cible', 'voisin'],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [],
    net: { ...banc.getState().net, mode: tenu ? 'hote' : 'local', mySeat: 0, gmSeat: tenu ? 1 : undefined },
  });
  seedBattleRng(GRAINE);
  const result = resoudre
    ? resoudre(heros, cible, arme)
    : rederivePassiveAttack(heros, cible, arme, { roll, target: 90, success: true, sl: 3, isDouble: roll % 11 === 0 } as never, 'melee', {}, 'corps', retenu);
  banc.setState({ ...attaquePosee({ attackerId: heros.id, targetId: cible.id, location: 'corps', dualMode: true, withhold: retenu, result } as never) });
  banc.getState().jetValider('cascade');
  if (!tenu) tirerLesLocalisations(banc.getState);
  return result;
}

const etapeCourante = (): CascadeStep | undefined => {
  const p = banc.getState().pendingCascade;
  return p?.participants[p.cursor];
};
const jet = () => banc.getState().pendingDualStrike?.jet;
const vivant = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const critiques = () => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'critique');

/** Le jet que pose le bretteur quand rien ne l'a tiré : ni un double, ni un jet inversé. */
const D100_AU_BESOIN = 57;
/** Joue la cascade jusqu'au dé de la 2ᵉ frappe, ou jusqu'à son ouverture. */
const jusquALaSeconde = (): void => {
  for (let i = 0; i < 20 && !banc.getState().pendingDualStrike && etapeCourante()?.kind !== 'jetDeSecondeFrappe'; i++) avanceEtapeCascade(banc.getState);
};
/** Le jet de la 2ᵉ frappe, son dé posé à `D100_AU_BESOIN` s'il attend à la porte ; `null` : rien ne l'attendait. */
const jetAuBesoin = (): number | null | undefined => {
  jusquALaSeconde();
  if (etapeCourante()?.kind !== 'jetDeSecondeFrappe') return null;
  expect(etapeCourante()!.actorId, 'le dé est à celui qui frappe').toBe('bretteur');
  avanceEtapeCascade(banc.getState, () => D100_AU_BESOIN);
  return jet();
};
beforeEach(() => banc.setState({ gameTime: 0 }));

describe('la 2ᵉ frappe après un Coup Critique prend un d100 du tableau, jamais le jet inversé (LDB 10 l.769 ; LDB 18 l.53)', () => {
  it('automate qui dévie (PA 2), double 33 : aucune table lancée, le d100 tombe à la porte', () => {
    const res = premiereFrappe({ roll: 33, cible: { armour: ARM(2) } });
    expect(res.critical).toBe(true);
    expect(vivant('cible').armour.corps, 'l’automate a dévié').toBe(1);
    expect(vivant('cible').criticalWounds ?? 0).toBe(0);
    expect(jetAuBesoin()).toBe(D100_AU_BESOIN);
  });

  it('fenêtre humaine, d100 56, « Dévier » : la 2ᵉ frappe vaut 56', () => {
    premiereFrappe({ roll: 33, cible: { armour: ARM(2), conditions: [{ id: 'surpris' }] } as never, tenu: true });
    for (let i = 0; i < 20 && !banc.getState().pendingDualStrike; i++) avanceEtapeCascade(banc.getState, () => 56, () => 'devier');
    expect(vivant('cible').armour.corps, 'la Blessure est déviée').toBe(1);
    expect(vivant('cible').criticalWounds ?? 0).toBe(0);
    expect(jet()).toBe(56);
  });

  it('Impénétrable, double impair 33 : la Blessure est ignorée, le d100 tombe à la porte (LDB 63 l.76)', () => {
    const res = premiereFrappe({ roll: 33, pieces: [piece(['impenetrable'], 1)] });
    expect(res.critical).toBe(true);
    expect(vivant('cible').criticalWounds ?? 0).toBe(0);
    expect(jetAuBesoin()).toBe(D100_AU_BESOIN);
  });

  it('coup retenu, 33 : le double ne fait pas de Coup Critique, la 2ᵉ frappe vaut le jet inversé (LDB 18 l.30)', () => {
    const res = premiereFrappe({ roll: 33, retenu: true });
    expect(res.critical).toBe(false);
    expect(jet()).toBe(33);
  });

  /** MUTATION : `withhold: pa.withhold` ôté de la fenêtre de défense (`openDefenseWindow`, `noyau/combat/`) — rouge. */
  it('coup retenu, 33, la cible se défend : il reste retenu, la 2ᵉ frappe vaut le jet inversé (LDB 18 l.30)', () => {
    premiereFrappe({ roll: 33, retenu: true, cible: { conditions: [] } });
    for (let i = 0; i < 20 && !banc.getState().pendingDualStrike; i++) avanceEtapeCascade(banc.getState);
    expect(jet()).toBe(33);
  });

  it('sauvegarde démoniaque réussie sur un double : le coup est ignoré, le Critique obtenu reste, d100 tiré (LDB 85 l.98)', () => {
    premiereFrappe({ roll: 33, cible: { traits: [{ id: 'demoniaque', value: 8 }] } as never, tenu: true });
    const st = etapeCourante();
    expect(st?.kind).toBe('sauvegarde');
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, st!.id);
    banc.getState().jetValider('cascade');
    expect(vivant('cible').wounds.current, 'le coup est ignoré').toBe(30);
    expect(jetAuBesoin()).toBe(D100_AU_BESOIN);
  });

  describe('mort-auto (LDB 16 l.113)', () => {
    beforeEach(() => { banc.recomposer(catalogueDeCibleInconsciente('mort-auto')); });

    it('cible Inconsciente achevée : aucune table, le d100 tombe à la porte', () => {
      const res = premiereFrappe({
        roll: 0, cible: { conditions: [{ id: 'inconscient', value: 1 }] } as never,
        resoudre: (h, c, a) => resolveMelee(h, c, a, desDe(makeRNG(3)), { defense: 'aucune' }, banc.getState().catalogue),
      });
      expect(res.autoKill).toBe(true);
      expect(res.critical).toBe(true);
      expect(vivant('cible').dead).toBe(true);
      expect(jetAuBesoin()).toBe(D100_AU_BESOIN);
    });
  });

  it('Empaleuse sur 30 : Coup Critique sans double, la 2ᵉ frappe vaut le d100 de la table (LDB 62 l.246)', () => {
    const res = premiereFrappe({ roll: 30, arme: rapiere });
    expect(res.critical).toBe(true);
    for (let i = 0; i < 20 && !banc.getState().pendingDualStrike; i++) avanceEtapeCascade(banc.getState);
    const crits = critiques();
    expect(crits.map((s) => s.reveal?.origine)).toEqual(['coup-critique']);
    expect(jet()).toBe(crits[0].reveal!.dice);
    expect(jet()).not.toBe(3);
  });
});

/** Sous `GRAINE` : le d10 de la table de coque du coracle, et le d100 retenu sous Sauvagerie. */
const D10_DE_COQUE = 6;
const D100_SAUVAGERIE_RETENU = 61;

describe('la valeur de la 2ᵉ frappe hors table de Personnage et sous Sauvagerie (#1595 c.6229550544)', () => {
  it('Navire, double 33 : un d100 nu pour la 2ᵉ frappe, jamais le d10 de la table de coque (MDG 70 l.5, l.72)', () => {
    const res = premiereFrappe({ roll: 33, cible: { bodyShape: 'vehicule', creatureId: 'coracle', wounds: { current: 60, max: 60 } } as never });
    jusquALaSeconde();
    expect(res.critical).toBe(true);
    expect(vivant('cible').criticalWounds).toBe(1);
    const rangees = critiquesDeNavireDe(banc.getState().battle!.log.map((l) => l.entree)).flatMap((c) => ('rangee' in c ? [c.rangee] : []));
    expect(rangees, 'la table de coque a tiré ce d10').toContainEqual(critiqueLu('navire', 'coque', D10_DE_COQUE).critique.rangee);
    expect(jetAuBesoin()).toBe(D100_AU_BESOIN);
  });

  it('Structure, Coup Critique au double 33 : un d100 nu pour la 2ᵉ frappe, jamais celui de la table AA (AA 77 l.22)', () => {
    const res = premiereFrappe({ roll: 33, cible: { bodyShape: 'structure', important: false, wounds: { current: 10, max: 30 } } as never, tenu: true });
    expect(res.critical).toBe(true);
    expect(etapeCourante()?.kind, 'le Critique de Structure tombe d’abord').toBe('critiqueDeStructure');
    jusquALaSeconde();
    expect(vivant('cible').criticalWounds ?? 0).toBeLessThanOrEqual(1);
    expect(jetAuBesoin()).toBe(D100_AU_BESOIN);
  });

  it('Bénédiction de Sauvagerie, double 33 : la 2ᵉ frappe vaut le d100 RETENU du tableau (LDB 41 l.170)', () => {
    const res = premiereFrappe({ roll: 33, opsDuHeros: [{ op: 'critTwice' }] });
    for (let i = 0; i < 20 && !banc.getState().pendingDualStrike; i++) avanceEtapeCascade(banc.getState);
    expect(res.critical).toBe(true);
    const crits = critiques();
    expect(crits.map((s) => s.reveal?.origine)).toEqual(['coup-critique']);
    expect(crits[0].reveal!.dice).toBe(D100_SAUVAGERIE_RETENU);
    expect(jet()).toBe(D100_SAUVAGERIE_RETENU);
  });

  it('Bénédiction de Sauvagerie, le bretteur garde le plus bas de ses deux jets : la 2ᵉ frappe vaut ce jet gardé par la porte', () => {
    premiereFrappe({ roll: 33, opsDuHeros: [{ op: 'critTwice' }] });
    let jets: number[] = [];
    const plusBas = (e: CascadeStep): string | undefined => {
      if (e.kind !== 'deuxJets') return undefined;
      jets = e.deuxJets!.jets.map((j) => j.roll);
      return String(jets.indexOf(Math.min(...jets)));
    };
    for (let i = 0; i < 20 && !banc.getState().pendingDualStrike; i++) avanceEtapeCascade(banc.getState, undefined, plusBas);
    expect({ jets: jets.length, distincts: new Set(jets).size }).toEqual({ jets: 2, distincts: 2 });
    expect(jet()).toBe(Math.min(...jets));
  });
});
