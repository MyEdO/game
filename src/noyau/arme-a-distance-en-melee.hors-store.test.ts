/**
 * Une arme à distance qui frappe aussi en mêlée (`derivedWeapon`) donne, tenue, son second profil ; la hache et la hallebarde
 * arquebuses chargées se déchargent sur une Maladresse. CRB 086 l.64, l.183 ; AA 62 l.11, l.40 ; #6983
 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armeDeriveeDe, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { loadWeapon } from '../engine/items/munitions';
import { chambrePleine } from '../engine/weaponLoad';
import type { Combatant, Weapon } from '../engine/types';
import { findTrappingById } from '../data';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { applyBladeTrap } from './combat/piege';
import { applyOups } from './combat/oups';
import { refusDeLArmeSansCible } from './combat/arme';
import { actionGate } from './actionRegistry';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { armeADesarmer, attackHandGate} from '../engine/combat';
import { applyOps } from '../engine/ops';
import { testScene } from '../scenes/scene.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { paireTenue } from '../engine/modificateursDAttaque';
import { stacks } from '../engine/pionsDEtat';
import { poserLInventaire } from '../engine/items/pose';

const objet = (id: string, cat: Catalogue) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: id });
const corps = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, pos: { x, y: 5 }, fate: 0, characteristics: { endurance: 30, force: 30 }, wounds: blessuresDeBase(60), items: [], ...over });
/** Qui tient l'arme `id`, ses sets d'armes à jour. */
function porteur(id: string, cat: Catalogue): Combatant {
  const c = corps('porteur', 10, { camp: 'groupe', important: true });
  poserLInventaire(c, [objet(id, cat), { ...objet('balle-et-poudre', cat), qty: 5 }]);
  c.loadouts = [{ id: 'tenu', main: id }, { id: 'range' }];
  c.activeLoadoutId = 'tenu';
  recomputeLoadout(c, cat);
  return c;
}
const melee = (c: Combatant): Weapon | undefined => c.weapons.find((w) => w.type === 'melee' && w.derivedFromItem !== undefined);
const profil = ({ damage, reach, subType, hands, qualities }: Weapon) => ({ damage, reach, subType, hands, qualities: qualities.map(({ id, value }) => [id, value]) });

describe('le profil de mêlée d’une arme à distance tenue', () => {
  it.each([['hache-arquebuse', 'grande-hache'], ['hallebarde-arquebuse', 'hallebarde']])('%s vaut %s, aux deux cœurs', (arme, valeur) => {
    for (const cat of [catalogueDuBanc(), catalogueDuJeu5e()]) {
      const c = porteur(arme, cat);
      expect(profil(melee(c)!)).toEqual(profil(armeDeriveeDe({ derivedWeapon: { id: valeur } }, cat)!));
      expect([c.weapons[0].type, melee(c)!.hands, melee(c)!.derivedFromItem]).toEqual(['distance', 2, arme]);
    }
  });

  it('le Filet frappe au contact au cœur 5e, pas au cœur 4e', () => {
    expect(profil(melee(porteur('filet', catalogueDuJeu5e()))!)).toEqual({ damage: { aucun: true }, reach: 'Courte', subType: 'base', hands: 1, qualities: [['defensive', undefined], ['immobilisante-fixe', 50]] });
    expect(melee(porteur('filet', catalogueDuBanc()))).toBeUndefined();
  });

  it('l’arme rangée ou détruite n’en donne aucun', () => {
    const cat = catalogueDuBanc();
    const c = porteur('hache-arquebuse', cat);
    c.activeLoadoutId = 'range';
    recomputeLoadout(c, cat);
    expect(melee(c)).toBeUndefined();
    c.activeLoadoutId = 'tenu';
    c.items![0].destroyed = true;
    recomputeLoadout(c, cat);
    expect(melee(c)).toBeUndefined();
  });
});

describe('une Maladresse en mêlée décharge l’arme chargée', () => {
  const OUPS = { id: 'action', roll: 47, kind: 'actionPenalty', mod: -10, label: 'Oups' } as const;
  /** La Maladresse de `arme` en mêlée, face à l'est, entre `devant` et `derriere` : ce que chacun perd, et ce qui reste de l'arme. */
  function maladresse(arme: string, chargee: boolean) {
    const cat = catalogueDuBanc();
    const c = porteur(arme, cat);
    if (chargee) loadWeapon(findTrappingById, c, c.weapons[0], undefined, cat);
    const combatants = [c, corps('devant', 11, { camp: 'ennemis', important: true }), corps('derriere', 9, { camp: 'groupe' }), corps('loin', 7, { camp: 'groupe' })];
    const banc = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    banc.setState({
      mode: 'battle', scene: testScene(), party: combatants.filter((x) => x.camp === 'groupe'), facing: { porteur: 'E' }, pendingCascade: null, suspendedCascades: [],
      battle: { combatants, order: combatants.map((x) => x.id), baseOrder: combatants.map((x) => x.id), turn: 0, round: 1, acted: false, action: null, movementUsed: 0, movedPreAction: false, reachable: new Map(), selectedSpellId: null, log: [], zones: [], over: null } as never,
    });
    const vivant = (id: string) => banc.getState().battle!.combatants.find((x) => x.id === id)!;
    applyOups(banc.getState, banc.setState, vivant('porteur'), melee(vivant('porteur'))!, OUPS);
    const p = vivant('porteur');
    return {
      touches: combatants.map((x) => x.id).filter((id) => banc.getState().battle!.log.some((l) => l.entree.sorte === 'coup' && JSON.stringify(l.entree).includes(`"${id}"`) && vivant(id).wounds.current < 60)),
      chargee: chambrePleine(p, p.weapons[0]), balles: p.items!.find((i) => i.uid === 'balle-et-poudre')!.qty,
    };
  }

  it('la hache-arquebuse, dans le corps de qui la tient', () => {
    expect(maladresse('hache-arquebuse', true)).toEqual({ touches: ['porteur'], chargee: false, balles: 4 });
  });
  it('la hallebarde-arquebuse, sur qui se tient juste derrière', () => {
    expect(maladresse('hallebarde-arquebuse', true)).toEqual({ touches: ['derriere'], chargee: false, balles: 4 });
  });
  it.each(['hache-arquebuse', 'hallebarde-arquebuse'])('%s vide ne touche personne', (arme) => {
    expect(maladresse(arme, false)).toEqual({ touches: [], chargee: false, balles: 5 });
  });
});

describe('frapper du profil de mêlée porte sur l’arme tenue', () => {
  /** Un duel au contact où le héros tient `id`, sur le banc du cœur de `cat`. */
  function duel(id: string, cat: Catalogue) {
    const banc = ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    poserLInventaire(H, [objet(id, cat), { ...objet('balle-et-poudre', cat), qty: 5 }]);
    H.loadouts = [{ id: 'tenu', main: id }];
    H.activeLoadoutId = 'tenu';
    recomputeLoadout(H, cat);
    return { banc, H: () => reluDans(banc.getState, H), E: () => reluDans(banc.getState, E) };
  }
  const gate = ({ banc, H }: ReturnType<typeof duel>, action: string) => {
    const s = banc.getState();
    return actionGate(action, { scene: s.scene, active: H(), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, catalogue: s.catalogue, campaignNarratif: s.campaignNarratif, state: s });
  };

  it('le set d’une hache-arquebuse ouvre la Charge, celui d’un filet du cœur 4e non (LDB 15 l.35 ; AA 62 l.11)', () => {
    const motif = (d: ReturnType<typeof duel>) => { const g = gate(d, 'charge'); return g.ok ? null : g.reason?.motif; };
    expect(motif(duel('hache-arquebuse', catalogueDuBanc()))).not.toBe('noMeleeSet');
    expect(motif(duel('filet', catalogueDuBanc()))).toBe('noMeleeSet');
  });

  it('5e : le filet frappe au contact, empêtre à la Force 50, et n’attaque plus d’aucun de ses profils (CRB 086 l.64, l.238)', () => {
    const d = duel('filet', catalogueDuJeu5e());
    imposerLesD100(1, 99);
    cliquerSurLeCombattant(d.banc.getState, d.E().id, { confirm: true });
    draineCascade(d.banc.getState);
    const empetre = d.E().conditions.find((c) => c.id === 'empetre');
    expect([stacks(d.E(), 'empetre', d.banc.getState().catalogue), empetre?.pionsLies?.[0].entrave?.escapeStrength]).toEqual([1, 50]);
    expect(d.H().weapons.filter((w) => w.uid === 'filet' || w.derivedFromItem === 'filet').map((w) => refusDeLArmeSansCible(d.banc.getState, d.H(), w)?.motif)).toEqual(['armeQuiEntrave', 'armeQuiEntrave']);
    expect(gate(d, 'liberation-de-l-arme').ok).toBe(true);
  });

  it('visée par son profil de mêlée, l’arme tenue tombe : désarmement, parade, Piège-lame (LDB 62 l.278 ; CRB 021 l.195)', () => {
    const cat = catalogueDuBanc();
    const c = porteur('hache-arquebuse', cat);
    expect(armeADesarmer(c, findTrappingById, cat)?.uid).toBe('hache-arquebuse');
    applyOps(c, [{ op: 'disarm' }], { idNeuf: idsDeTest, catalogue: cat, auteurId: null, armeVisee: melee(c)!, onLacher: () => {} });
    expect(c.weapons.some((w) => w.uid === 'hache-arquebuse')).toBe(false);
    const d = duel('hache-arquebuse', cat);
    applyBladeTrap(d.banc.getState, d.banc.setState, d.E(), { attackerId: d.H().id, weaponUid: melee(d.H())!.uid!, mode: { regime: 'opposeDeForce' } }, 1);
    expect(d.H().weapons.some((w) => w.uid === 'hache-arquebuse' || w.derivedFromItem === 'hache-arquebuse')).toBe(false);
  });

  it('le profil garde les Qualités d’artisanat et la Taille prévue de l’arme, sans ses Qualités de tir (LDB 60 l.11)', () => {
    const cat = catalogueDuBanc();
    const c = porteur('hache-arquebuse', cat);
    const nue = melee(c)!.qualities;
    Object.assign(c.items![0], { qualities: [...c.items![0].qualities!, { id: 'solide', value: 2 }], sizeFor: 'grande' });
    recomputeLoadout(c, cat);
    expect([melee(c)!.qualities, melee(c)!.sizeFor]).toEqual([[...nue, { id: 'solide', value: 2 }], 'grande']);
  });

  it('5e : le filet se tient en main secondaire et complète une paire, de son profil de mêlée (CRB 036 l.209)', () => {
    const paire = (cat: Catalogue) => {
      const c = porteur('epee', cat);
      poserLInventaire(c, [...(c.items ?? []), objet('filet', cat)]);
      c.loadouts![0].secondaire = 'filet';
      recomputeLoadout(c, cat);
      const p = paireTenue(c, cat);
      return p && [p.principale.uid, p.secondaire.type, p.secondaire.derivedFromItem];
    };
    expect(paire(catalogueDuJeu5e())).toEqual(['epee', 'melee', 'filet']);
    expect(paire(catalogueDuBanc())).toBeUndefined();
  });

  it('la main ensanglantée qui tient l’arme la gêne aussi de ce profil (AA 46 l.49)', () => {
    const cat = catalogueDuJeu5e();
    const c = porteur('filet', cat);
    c.handGates = [{ main: 'main', tantQue: 'hemorragique' }];
    expect(attackHandGate(c, melee(c)!.uid)).toBe('main');
  });
});
