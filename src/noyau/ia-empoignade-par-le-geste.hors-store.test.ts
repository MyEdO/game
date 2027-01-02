/**
 * L'Empoignade par le geste du joueur (#5245) : l'offre `grapple` (le Test opposé de Force pour l'Action, ou « Briser »
 * sans elle) et l'offre que paie la gratuite du Tentacule qui tient l'adversaire ; l'IA les joue sous son pilote.
 * LDB 14 l.159 ; LDB 85 l.405
 */
import { projeterLesEtats } from '../engine/conditions';
import { tientLeTour } from './monde/combatants';
import { elanDe, poserLElan } from '../engine/elan';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe } from '../engine/faits';
import { combatReduit, heroDuDuel, heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { jouerLeTourDeLIA, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { testScene } from '../scenes/scene.testkit';
import { availableAttacks, OFFRE_D_EMPOIGNADE_PAR_TENTACULE } from './effetsDeManoeuvre';
import { areGrappling, empoigner } from '../engine/grapple';
import type { Combatant, Weapon } from '../engine/types';
import { poserLesBlessures } from '../engine/characteristics';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
afterEach(() => { vi.restoreAllMocks(); retablirLaPartie('combat-aa-avantage-groupe'); retablirLaPartie('combat-sur-la-defensive'); });
const g = () => banc.getState();
const vif = (c: Combatant) => reluDans(g, c);
const etape = (kind: string) => g().pendingCascade?.participants.find((x) => x.kind === kind);
/** Les faits d'Avantage du journal du combat : porteur et variation. */
const faitsDAvantage = () => faitsDe(g().battle!.log.map((e) => e.entree)).flatMap((f) => (f.genre === 'avantage' ? [{ cible: f.cible, valeur: f.valeur }] : []));
const offres = (c: Combatant) => availableAttacks(g().scene, vif(c), g().battle!, g().catalogue).map((o) => o.id);

/** H et E au contact, Empoignés (`membre` : l'attaque naturelle de `tenant` qui tient l'autre), E Empêtré ; H joue. */
function lutte(tenant: 'H' | 'E', membre?: string): { H: Combatant; E: Combatant } {
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const [a, b] = tenant === 'H' ? [H, E] : [E, H];
  empoigner(a, b, membre);
  a.prisesDepuisSonTour = b.prisesDepuisSonTour = undefined; // la prise date d'avant ce tour
  projeterLesEtats(b, [...b.conditions.filter((c) => c.id !== 'empetre'), { id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: a.id } }] }]);
  poserLElan(H, 0); poserLElan(E, 0);
  banc.setState({ battle: { ...g().battle! } });
  return { H, E };
}

/** H tient la prise `E` par son Tentacule, à l'Avantage supérieur, plus fort qu'elle. */
function priseDuTentacule(H: Combatant, E: Combatant, count = 1): void {
  empoigner(vif(H), vif(E), 'tentacules');
  vif(H).prisesDepuisSonTour = undefined;
  vif(H).traits = [{ id: 'tentacules', count, value: 4 }];
  poserLElan(vif(H), 3); poserLElan(vif(E), 0);
  poserLesBlessures(vif(H), { ...vif(H).wounds, current: 30 }); poserLesBlessures(vif(E), { ...vif(E).wounds, current: 30 });
  vif(H).characteristics.force = 90; vif(E).characteristics.force = 5;
  banc.setState({ battle: { ...g().battle! } });
}

/** Clique `cible` avec l'offre `offre` armée, comme le joueur. */
function jouerLEmpoignade(offre: string, cible: Combatant): void {
  g().armerLAttaque(offre);
  g().cliquerLaCase({ ...vif(cible).pos! }, cible.id, { confirm: true });
}

describe('le geste du joueur', () => {
  it.each([[true, 0], [false, 1]])('le Test opposé prend l’Action ; perdu, réserve de camp %s, l’adversaire gagne %i Avantage (AA 84 l.24 ; LDB 14 l.206)', (enGroupe, gain) => {
    reglerLaPartie('combat-aa-avantage-groupe', enGroupe);
    const { H, E } = lutte('E');
    vif(H).characteristics.force = 5; vif(E).characteristics.force = 90;
    const avant = elanDe(vif(E));
    imposerLesD100(10, 99); // la Force de E figée à l'ouverture, puis celle de H
    jouerLEmpoignade('grapple', E);
    avanceEtapeCascade(g);
    expect(g().pendingCascade, 'la fenêtre se ferme').toBeNull();
    expect(g().battle!.acted, 'le Test opposé est l’Action').toBe(true);
    expect(elanDe(vif(E))).toBe(avant + gain);
  });

  it('Sonné, il Brise par l’Avantage supérieur ; le Test lui reste fermé', () => {
    const { H, E } = lutte('E');
    poserLElan(vif(H), 2);
    projeterLesEtats(vif(H), [...vif(H).conditions, { id: 'sonne', value: 1 }]);
    banc.setState({ battle: { ...g().battle! } });
    expect(offres(H)).toContain('grapple');
    jouerLEmpoignade('grapple', E);
    const choix = etape('ouvertureDEmpoignade');
    expect(choix?.options?.map((o) => o.key), 'la fenêtre s’ouvre pour Briser').toContain('briser');
    expect(choix?.options?.find((o) => o.key === 'tester')?.refus, 'sans prix payable, le Test ne se lance pas').toBeTruthy();
    avanceEtapeCascade(g, undefined, () => 'briser');
    expect(areGrappling(vif(H), vif(E))).toBe(false);
  });

  it('à l’Avantage supérieur, le Test joué et gagné, le bris lui est fermé : ni offre ni fenêtre', () => {
    const { H, E } = lutte('E');
    poserLElan(vif(H), 2);
    poserLesBlessures(vif(H), { ...vif(H).wounds, current: 30 }); poserLesBlessures(vif(E), { ...vif(E).wounds, current: 30 });
    imposerLesD100(99, 10); // la Force de E figée à l'ouverture du Test, puis celle de H
    jouerLEmpoignade('grapple', E);
    avanceEtapeCascade(g, undefined, () => 'tester');
    draineCascade(g, 5);
    expect([g().battle!.acted, areGrappling(vif(H), vif(E))], 'Action prise, toujours Empoignés').toEqual([true, true]);
    expect(offres(H)).not.toContain('grapple');
    jouerLEmpoignade('grapple', E);
    expect(g().pendingCascade).toBeNull();
  });

  it.each([['ce tour', false], ['avant lui', true]])('à l’Avantage supérieur, l’Empoignade nouée %s : Briser s’ouvre %s (LDB 14 l.159)', (_quand, ouvert) => {
    const { H, E } = lutte('E');
    empoigner(vif(H), vif(E)); // la même prise, reprise pendant son tour
    poserLElan(vif(H), 2);
    if (ouvert) ouvrirLeTourSuivant(banc, E.id, H.id);
    jouerLEmpoignade('grapple', E);
    expect(!!etape('ouvertureDEmpoignade')?.options?.some((o) => o.key === 'briser')).toBe(ouvert);
    expect(g().pendingCascade, 'fermé, seul le Test opposé reste').not.toBeNull();
  });

  it('le vainqueur du Test opposé gagne +1 Avantage pour ce Round, le vaincu perd les siens', () => {
    const { H, E } = lutte('E');
    poserLElan(vif(E), 1);
    poserLesBlessures(vif(H), { ...vif(H).wounds, current: 30 }); poserLesBlessures(vif(E), { ...vif(E).wounds, current: 30 });
    imposerLesD100(99, 10); // la Force de E figée à l'ouverture, puis celle de H
    jouerLEmpoignade('grapple', E);
    draineCascade(g, 5);
    expect([elanDe(vif(H)), vif(H).gainedAdvThisRound, elanDe(vif(E))]).toEqual([1, true, 0]);
    expect(faitsDAvantage(), 'le journal dit le gain et la perte').toEqual([{ cible: H.id, valeur: 1 }, { cible: E.id, valeur: -1 }]);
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

describe('une prise se résout une fois par tour, par l’une ou l’autre porte (LDB 14 l.159 ; LDB 85 l.405)', () => {
  it('résolue par la gratuite du Tentacule, l’Action ne la rouvre ni au Test ni au bris', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    priseDuTentacule(H, E);
    imposerLesD100(99, 10); // la Force de E figée à l'ouverture du Test, puis celle de H
    jouerLEmpoignade(OFFRE_D_EMPOIGNADE_PAR_TENTACULE, E);
    draineCascade(g, 5);
    expect([g().battle!.acted, areGrappling(vif(H), vif(E))], 'l’Action reste, toujours Empoignés').toEqual([false, true]);
    expect(offres(H)).not.toContain('grapple');
    g().ouvrirLEmpoignade(E.id);
    expect([g().pendingCascade, g().refus?.raison]).toEqual([null, { motif: 'grappleResolved' }]);
  });

  it('résolue par l’Action, la gratuite du Tentacule ne la rouvre ni au Test ni au bris', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    priseDuTentacule(H, E);
    imposerLesD100(99, 10); // la Force de E figée à l'ouverture du Test, puis celle de H
    jouerLEmpoignade('grapple', E);
    avanceEtapeCascade(g, undefined, () => 'tester');
    draineCascade(g, 5);
    expect([g().battle!.acted, areGrappling(vif(H), vif(E))], 'Action prise, toujours Empoignés').toEqual([true, true]);
    expect(offres(H)).not.toContain(OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
    g().ouvrirLEmpoignade(E.id, 'tentacules');
    expect([g().pendingCascade, g().refus?.raison]).toEqual([null, { motif: 'grappleResolved' }]);
  });

  it('l’Action dépensée ailleurs, la prise du Tentacule garde son Test et son bris', () => {
    reglerLaPartie('combat-sur-la-defensive', true);
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    priseDuTentacule(H, E);
    g().prendreLaDefensive();
    expect(g().battle!.acted, 'Sur la défensive prend l’Action').toBe(true);
    g().ouvrirLEmpoignade(E.id, 'tentacules');
    expect(etape('ouvertureDEmpoignade')?.options?.map((o) => o.key + (o.refus ? ' refusé' : ''))).toEqual(['tester', 'briser']);
  });

  it('la prise résolue sur un adversaire d’id `tentacules` ne compte pas la gratuite du Tentacule', () => {
    const { H: [H], E: [E1, E2] } = combatReduit(banc, testScene(), [heroDuDuel()], 2);
    const b = g().battle!;
    banc.setState({ battle: { ...b, order: b.order.map((id) => (id === E1.id ? 'tentacules' : id)) } });
    vif(E1).id = 'tentacules';
    priseDuTentacule(H, E2);
    empoigner(vif(H), vif(E1));
    poserLElan(vif(E1), 0); poserLesBlessures(vif(E1), { ...vif(E1).wounds, current: 30 }); vif(E1).characteristics.force = 5;
    banc.setState({ battle: { ...g().battle! } });
    imposerLesD100(99, 10); // la Force de E1 figée à l'ouverture du Test, puis celle de H
    jouerLEmpoignade('grapple', E1);
    avanceEtapeCascade(g, undefined, () => 'tester');
    draineCascade(g, 5);
    expect([g().battle!.acted, vif(H).freeAttacksThisTurn?.tentacules ?? 0], 'Action prise, la gratuite du Tentacule reste').toEqual([true, 0]);
    expect(offres(H)).toContain(OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
  });

  it('deux Tentacules sur deux prises : la résolution de l’une laisse à l’autre son Test et son bris', () => {
    const { H: [H], E: [E1, E2] } = combatReduit(banc, testScene(), [heroDuDuel()], 2);
    priseDuTentacule(H, E1, 2);
    priseDuTentacule(H, E2, 2);
    imposerLesD100(99, 10); // la Force de E1 figée à l'ouverture du Test, puis celle de H
    jouerLEmpoignade(OFFRE_D_EMPOIGNADE_PAR_TENTACULE, E1);
    draineCascade(g, 5);
    expect(vif(H).freeAttacksThisTurn?.tentacules, 'une gratuite prise sur deux').toBe(1);
    expect(offres(H)).toContain(OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
    g().cliquerLaCase({ ...vif(E2).pos! }, E2.id, { confirm: true }); // l'offre reste armée
    expect(etape('ouvertureDEmpoignade')?.options?.map((o) => o.key + (o.refus ? ' refusé' : ''))).toEqual(['tester', 'briser']);
  });
});

describe('l’IA par ce geste', () => {
  /** Joue le tour de E en notant les offres armées. */
  function tourDeE(H: Combatant, E: Combatant): { armees: string[]; acted: boolean } {
    const armer = g().armerLAttaque;
    const armees: string[] = [];
    banc.setState({ armerLAttaque: (id) => { armees.push(id); armer(id); } });
    let acted = false;
    const fin = banc.subscribe((etat) => { if (tientLeTour(etat.battle, E.id) && etat.battle.acted) acted = true; });
    try {
      jouerLeTourDeLIA(banc, H.id, E.id);
      draineCascade(g); // le jet de H, tenu par son joueur
    } finally { fin(); }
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
    const fenetres: string[] = [];
    const fin = banc.subscribe((s) => { if (etape('ouvertureDEmpoignade')) fenetres.push(s.pendingCascade!.title); });
    const { armees } = tourDeE(H, E);
    fin();
    expect(fenetres, 'aucune fenêtre de choix').toEqual([]);
    expect(armees, 'Brise, puis tire').toEqual(['grapple', 'arme']);
    expect(areGrappling(vif(H), vif(E))).toBe(false);
  });

  it('de mêlée à l’Avantage supérieur, elle joue le Test, le gagne et reste Empoignée', () => {
    const { H, E } = lutte('E');
    poserLElan(vif(E), 3);
    poserLesBlessures(vif(H), { ...vif(H).wounds, current: 60 });
    imposerLesD100(99, 10); // la Force de H, puis celle de E
    const { armees, acted } = tourDeE(H, E);
    expect([armees[0], acted, areGrappling(vif(H), vif(E))]).toEqual(['grapple', true, true]);
  });

  it('tireuse sous l’interdit des armes à distance, à l’Avantage supérieur, elle joue le Test opposé (NADJ 21 l.131)', () => {
    const { H, E } = lutte('H');
    vif(E).weapons = [ARC]; poserLElan(vif(E), 3);
    banc.setState({ battle: { ...g().battle!, banRanged: true } });
    imposerLesD100(10, 99); // la Force de H, puis celle de E
    const { armees, acted } = tourDeE(H, E);
    expect([armees.includes('grapple'), acted, areGrappling(vif(H), vif(E))]).toEqual([true, true, true]);
  });
});

describe('au cœur 5e', () => {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur: '5e' }) }); });

  it('la prise de son Tentacule ne se résout que par sa gratuite, jamais par l’Action (CRB 115 l.316)', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    priseDuTentacule(H, E);
    expect(offres(H)).not.toContain('grapple');
    expect(offres(H)).toContain(OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
    vif(H).prisesParMembre = {};
    banc.setState({ battle: { ...g().battle! } });
    expect(offres(H), 'une prise à mains nues garde l’Action').toContain('grapple');
  });

  it('le Test opposé de Force perdu ne donne aucun Élan, et le journal ne l’annonce pas (CRB 037 l.11)', () => {
    const { H, E } = lutte('E');
    vif(H).characteristics.force = 5; vif(E).characteristics.force = 90;
    imposerLesD100(10, 99); // la Force de E figée à l'ouverture, puis celle de H
    jouerLEmpoignade('grapple', E);
    draineCascade(g, 5);
    expect([g().battle!.acted, areGrappling(vif(E), vif(H)), elanDe(vif(E)), elanDe(vif(H))], 'le Test perdu prend l’Action, la prise tient').toEqual([true, true, 0, 0]);
    expect(g().battle!.log.map((e) => texteRedige(e.entree)).join('\n')).not.toMatch(/Avantage|Élan/);
    expect(faitsDAvantage()).toEqual([]);
  });
});
