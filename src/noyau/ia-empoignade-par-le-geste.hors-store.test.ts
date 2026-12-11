/**
 * L'Empoignade par le geste du joueur (#5245) : l'offre `grapple` (le Test opposé de Force pour l'Action, ou « Briser »
 * sans elle) et l'offre que paie la gratuite du Tentacule qui tient l'adversaire ; l'IA les joue sous son pilote.
 * LDB 14 l.161 ; LDB 85 l.405
 */
import { poserLElan } from '../engine/elan';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { testScene } from '../scenes/test-fixture';
import { availableAttacks, OFFRE_D_EMPOIGNADE_PAR_TENTACULE } from './combatManeuvers';
import { areGrappling, empoigner } from '../engine/grapple';
import type { Combatant, Weapon } from '../engine/types';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
afterEach(() => { vi.restoreAllMocks(); retablirLaPartie('combat-aa-avantage-groupe'); });
const g = () => banc.getState();
const vif = (c: Combatant) => reluDans(g, c);
const etape = (kind: string) => g().pendingCascade?.participants.find((x) => x.kind === kind);
const offres = (c: Combatant) => availableAttacks(g().scene, vif(c), g().battle!, g().catalogue).map((o) => o.id);

/** H et E au contact, Empoignés (`membre` : l'attaque naturelle de `tenant` qui tient l'autre), E Empêtré ; H joue. */
function lutte(tenant: 'H' | 'E', membre?: string): { H: Combatant; E: Combatant } {
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const [a, b] = tenant === 'H' ? [H, E] : [E, H];
  empoigner(a, b, membre);
  b.conditions = [...b.conditions.filter((c) => c.id !== 'empetre'), { id: 'empetre', value: 1, sourceId: a.id }];
  poserLElan(H, 0); poserLElan(E, 0);
  banc.setState({ battle: { ...g().battle! } });
  return { H, E };
}

/** Clique `cible` avec l'offre `offre` armée, comme le joueur. */
function jouerLEmpoignade(offre: string, cible: Combatant): void {
  g().armerLAttaque(offre);
  g().cliquerLaCase({ ...vif(cible).pos! }, cible.id, { confirm: true });
}

describe('le geste du joueur', () => {
  it('le Test opposé prend l’Action ; perdu, l’adversaire gagne +1 Avantage dans la réserve de son camp', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const { H, E } = lutte('E');
    vif(H).characteristics.force = 5; vif(E).characteristics.force = 90;
    const avant = g().battle!.advantagePools?.adversaires ?? 0;
    imposerLesD100(10, 99); // la Force de E figée à l'ouverture, puis celle de H
    jouerLEmpoignade('grapple', E);
    avanceEtapeCascade(g);
    expect(g().pendingCascade, 'la fenêtre se ferme').toBeNull();
    expect(g().battle!.acted, 'le Test opposé est l’Action').toBe(true);
    expect(g().battle!.advantagePools?.adversaires, 'crédit de la réserve du camp adverse').toBe(avant + 1);
  });

  it('Sonné et l’Action prise, il Brise par l’Avantage supérieur ; le Test lui reste fermé', () => {
    const { H, E } = lutte('E');
    poserLElan(vif(H), 2);
    vif(H).conditions = [...vif(H).conditions, { id: 'sonne', value: 1 }];
    banc.setState({ battle: { ...g().battle!, acted: true } });
    expect(offres(H)).toContain('grapple');
    jouerLEmpoignade('grapple', E);
    const choix = etape('ouvertureDEmpoignade');
    expect(choix?.options?.map((o) => o.key), 'la fenêtre s’ouvre pour Briser').toContain('briser');
    expect(choix?.options?.find((o) => o.key === 'tester')?.refus, 'sans prix payable, le Test ne se lance pas').toBeTruthy();
    avanceEtapeCascade(g, undefined, () => 'briser');
    expect(areGrappling(vif(H), vif(E))).toBe(false);
  });

  it('l’Action prise, sans Avantage supérieur ni Tentacule : ni offre ni fenêtre', () => {
    const { H, E } = lutte('E');
    banc.setState({ battle: { ...g().battle!, acted: true } });
    expect(offres(H)).not.toContain('grapple');
    jouerLEmpoignade('grapple', E);
    expect(g().pendingCascade).toBeNull();
  });

  it('la prise de son Tentacule se résout par sa gratuite : l’Action reste, la gratuite est comptée', () => {
    const { H, E } = lutte('H', 'tentacules');
    vif(H).traits = [{ id: 'tentacules', count: 1, value: 4 }];
    expect(offres(H)).toContain(OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
    jouerLEmpoignade(OFFRE_D_EMPOIGNADE_PAR_TENTACULE, E);
    expect(etape('empoignade')?.meta?.membre).toBe('tentacules');
    draineCascade(g, 5);
    expect(g().pendingCascade).toBeNull();
    expect(g().battle!.acted, 'l’Action reste').toBe(false);
    expect(vif(H).freeAttacksThisTurn?.tentacules, 'la gratuite du Tentacule est prise').toBe(1);
    expect(offres(H), 'une gratuite par tentacule').not.toContain(OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
  });

  it('une prise tenue autrement que par un Tentacule ne s’offre pas à sa gratuite', () => {
    const { H } = lutte('H');
    vif(H).traits = [{ id: 'tentacules', count: 1, value: 4 }];
    expect(offres(H)).not.toContain(OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
  });
});

describe('l’IA par ce geste', () => {
  /** Joue le tour de E en notant les offres armées. */
  function tourDeE(H: Combatant, E: Combatant): { armees: string[]; acted: boolean } {
    const armer = g().armerLAttaque;
    const armees: string[] = [];
    banc.setState({ armerLAttaque: (id) => { armees.push(id); armer(id); } });
    let acted = false;
    const fin = banc.subscribe((etat) => { if (etat.battle?.order[etat.battle.turn] === E.id && etat.battle.acted) acted = true; });
    try { jouerLeTourDeLIA(banc, H.id, E.id); } finally { fin(); }
    return { armees, acted };
  }

  it('Empoignée, elle joue le Test opposé par l’offre `grapple` : son Action est prise, la fenêtre close', () => {
    const { H, E } = lutte('H');
    const { armees, acted } = tourDeE(H, E);
    expect(armees).toContain('grapple');
    expect(acted).toBe(true);
    expect(g().pendingCascade).toBeNull();
  });

  it('tireuse à l’Avantage supérieur, elle Brise par le choix de la cascade, puis agit', () => {
    const { H, E } = lutte('H');
    vif(E).weapons = [ARC]; poserLElan(vif(E), 3);
    const { armees } = tourDeE(H, E);
    expect(armees).toContain('grapple');
    expect(areGrappling(vif(H), vif(E))).toBe(false);
  });

  it('tireuse sous l’interdit des armes à distance, à l’Avantage supérieur, elle joue le Test opposé (NADJ 06 l.181)', () => {
    const { H, E } = lutte('H');
    vif(E).weapons = [ARC]; poserLElan(vif(E), 3);
    banc.setState({ battle: { ...g().battle!, banRanged: true } });
    imposerLesD100(10, 99); // la Force de H figée à l'ouverture, puis celle de E
    const { armees, acted } = tourDeE(H, E);
    expect([armees.includes('grapple'), acted, areGrappling(vif(H), vif(E))]).toEqual([true, true, true]);
  });
});
