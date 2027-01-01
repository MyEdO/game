/**
 * CE QU'UN SORT INVOQUE OBÉIT À SES BORNES, ET CE QU'IL DÉPLACE À SES RÈGLES, joués par la porte du jeu.
 * VDM 57 l.199 ; VDM 63 l.63-67, l.149-151
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyOps } from '../engine/ops';
import { loseWounds } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { chebyshev } from '../engine/grid';
import { campOf } from '../engine/relations';
import type { ReachId } from '../engine/items/arme';
import { REACH_LABELS, type Combatant } from '../engine/types';
import { castTargetBlock } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { crochetDePoussee } from './combat/poussee';
import { crochetDeTeleportation, crochetsDInvocation } from './combat/crochets';
import { cibleImposee } from './refusDuTour';
import { fireTriggers } from './declenchement';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { ciblesAAsperger } from './actionRegistry';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { effectiveArmourAt, poserLesBlessures } from '../engine/characteristics';
import { gestesDesEffets } from '../engine/gesteOffert';
import { voileDuLieu } from './meteoDuLieu';
import { detourneDe, engage, markAttacked } from '../engine/engagement';
import { auCombat, CAT } from './optionsDeSurincantation.testkit';
import { atteint, E, invoque, jouerLeGeste, lancer, narrees, perdues, scene, type Combat } from './sortJoue.testkit';
import { poserLInventaire } from '../engine/items/pose';

afterEach(() => { vi.restoreAllMocks(); });

const invoques = ({ banc }: Combat) => banc.getState().battle!.combatants.filter((c) => c.summon);
const apresSonAttaque = ({ banc }: Combat, c: Combatant) => { fireTriggers(banc.getState, c, 'onAttackResolved', {}); draineCascade(banc.getState, 20); };
const FEU = { entities: [{ id: 'camp', kind: 'prop', decor: { id: 'feu-camp' }, pos: { x: 2, y: 5 } }] as never };

describe('La laisse d’une invocation', () => {
  it('le chien de Zandox s’arrête à 4 mètres du lanceur, et le suit (VDM 57 l.199)', () => {
    const c = lancer(auCombat(E('e', 20)), 'parent-sauvage-de-zandox');
    const chien = invoque(c).id;
    const loin = () => [4, 5, 9].map((x) => atteint(c, chien, x, 6));
    expect(loin()).toEqual([true, false, false]);
    c.qui('l').pos = { x: 6, y: 4 };
    invoque(c).pos = { x: 6, y: 6 };
    expect(loin()).toEqual([true, true, false]);
    expect(narrees('parent-sauvage-de-zandox')).toBe(0);
  });

  it('poussé, le chien s’arrête au bord ; laissé en arrière, il ne s’éloigne pas davantage (VDM 57 l.199)', () => {
    const c = lancer(auCombat(E('e', 20)), 'parent-sauvage-de-zandox'), chien = invoque(c);
    chien.pos = { x: 3, y: 4 };
    const pousser = () => applyOps(chien, [{ op: 'push', metres: 12 }], { idNeuf: idsDeTest, auteurId: 'l', caster: c.qui('l'), catalogue: CAT, ...crochetDePoussee(c.banc.getState, c.banc.setState) } as never);
    pousser();
    expect(chien.pos).toEqual({ x: 4, y: 4 });
    c.qui('l').pos = { x: 12, y: 4 };
    expect([3, 5].map((x) => atteint(c, chien.id, x))).toEqual([false, true]);
  });

  it('l’élémentaire sort du feu au contact, et ne s’en éloigne pas à plus de 12 mètres (VDM 63 l.65)', () => {
    const refus = ({ banc, qui }: Combat) => castTargetBlock(banc.getState, qui('l'), effectiveSpellOf({ spellId: 'cognat-de-l-atre' }, qui('l'), CAT)!, qui('l'))?.refus?.motif;
    expect(refus(auCombat(E('e', 20)))).toBe('conditionDeLancement');
    const c = auCombat(E('e', 20));
    scene(c, FEU);
    expect(refus(c)).toBeUndefined();
    lancer(c, 'cognat-de-l-atre');
    const petit = invoque(c).id;
    expect([8, 9].map((x) => atteint(c, petit, x))).toEqual([true, false]);
    c.qui('l').pos = { x: 20, y: 8 };
    expect([8, 9].map((x) => atteint(c, petit, x))).toEqual([true, false]);
  });

  it('l’élémentaire n’obéit qu’à la voix (VDM 63 l.65)', () => {
    const agit = (muet: boolean) => {
      const c = auCombat(E('e', 20));
      scene(c, FEU);
      lancer(c, 'cognat-de-l-atre');
      if (muet) c.qui('l').traits = [{ id: 'sans-parole' }] as Combatant['traits'];
      c.banc.getState().terminerLeTour();
      const b = c.banc.getState().battle!;
      return [b.order[b.turn] === invoque(c).id, b.acted];
    };
    expect([agit(false), agit(true)]).toEqual([[true, false], [true, true]]);
  });

  it('l’épée, sa frappe donnée, revient au lanceur (VDM 63 l.151)', () => {
    const c = lancer(auCombat(E('e', 20)), 'epees-sanguines');
    jouerLeGeste(c, 'epees-sanguines');
    c.banc.getState().terminerLeTour();
    const epee = invoque(c), b = () => c.banc.getState().battle!;
    expect([b().order[b().turn], campOf(epee)]).toEqual([epee.id, 'groupe']);
    epee.pos = { x: 14, y: 4 };
    c.banc.getState().terminerLeTour();
    c.banc.getState().terminerLeTour();
    expect(chebyshev(invoque(c).pos!, c.qui('l').pos!)).toBe(1);
  });
});

describe('L’eau jetée sur l’élémentaire (VDM 63 l.65)', () => {
  it('l’action s’offre contre lui, le détruit et dépense le contenant ; l’épée ne le blesse pas', () => {
    const c = auCombat(E('porteur', 9, { items: [{ ...itemFromTrappingById('outre-a-eau', idsDeTest)!, uid: 'outre' }] }), E('sec', 10));
    scene(c, FEU);
    lancer(c, 'cognat-de-l-atre');
    const feu = invoque(c);
    feu.pos = { x: 8, y: 4 };
    const [pv, etat] = [feu.wounds.current, () => c.banc.getState()];
    loseWounds(feu, 12, 'porteur', [], null, CAT);
    donnerUnTourNeuf(c.banc, 'porteur');
    const offerts = () => ciblesAAsperger({ active: c.qui('porteur'), battle: etat().battle!, scene: etat().scene }, CAT).map((x) => x.id);
    expect([feu.wounds.current, offerts()]).toEqual([pv, [feu.id]]);
    etat().aspergerDEau(feu.id);
    expect([c.qui(feu.id).dead, c.qui('porteur').items, etat().battle!.acted, offerts()]).toEqual([true, [], true, []]);
    expect(narrees('cognat-de-l-atre')).toBe(0);
  });
});

describe('L’ordre donné à ce qu’un sort invoque', () => {
  const visee = ({ banc }: Combat, c: Combatant) => cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), c), c, CAT)?.id;
  const NUEE = { cible: 'e' };
  const nuee = (gmSeat = 0) => { const c = auCombat(E('e', 8), E('f', 14)); c.banc.setState((s) => ({ net: { ...s.net, gmSeat } })); return lancer(c, 'menace-rampante', NUEE); };

  it('la nuée arrive Engagée avec la cible du Sort (LDB 49 l.85)', () => {
    const c = nuee();
    expect([invoque(c).engagedWith, c.qui('e').engagedWith, c.qui('f').engagedWith ?? []]).toEqual([['e'], [invoque(c).id], []]);
  });

  it('la nuée attaque la cible du Sort ; l’Emprise réussie lui désigne sa cible, jusqu’à ce qu’elle tombe (LDB 49 l.85)', () => {
    const c = nuee();
    expect(visee(c, invoque(c))).toBe('e');
    jouerLeGeste(c, 'menace-rampante', 'l', 99, ['f']);
    expect(visee(c, invoque(c))).toBe('e');
    jouerLeGeste(c, 'menace-rampante', 'l', 1, ['f']);
    expect(visee(c, invoque(c))).toBe('f');
    jouerLeGeste(c, 'menace-rampante', 'l', 1, ['e']);
    jouerLeGeste(c, 'menace-rampante', 'l', 1, ['f']);
    expect(visee(c, invoque(c))).toBe('f');
    poserLesBlessures(c.qui('f'), { ...c.qui('f').wounds, current: 0 });
    poserLEtat(c.qui('f'), 'inconscient', 1, CAT, { auteur: null });
    expect(visee(c, invoque(c))).toBeUndefined();
    expect(narrees('menace-rampante')).toBe(0);
  });

  it('le lanceur que tient le moteur envoie sa nuée sur le plus blessé (LDB 49 l.85)', () => {
    const c = nuee();
    c.banc.setState((s) => ({ net: { ...s.net, gmSeat: undefined }, battle: { ...s.battle!, combatants: s.battle!.combatants.map((x) => ({ ...x, camp: x.id === 'l' || x.summon ? 'ennemis' : 'groupe' })) } }));
    poserLesBlessures(c.qui('f'), { ...c.qui('f').wounds, current: 5 });
    applyOps(c.qui('l'), [{ op: 'donnerUnOrdre' }], { idNeuf: idsDeTest, caster: c.qui('l'), sourceSpellId: 'menace-rampante', catalogue: CAT, ...crochetsDInvocation(c.banc.getState, c.banc.setState) } as never);
    expect(visee(c, invoque(c))).toBe('f');
  });

  it('le Démon dominé attaque la cible nommée, puis disparaît (LDB 50 l.43)', () => {
    const c = auCombat(E('e', 8), E('f', 5));
    c.qui('l').characteristics['force-mentale'] = 90;
    lancer(c, 'manifestation-de-demon-mineur', { de: 35, elus: ['e'] });
    const demon = invoque(c);
    expect([campOf(demon), visee(c, demon)]).toEqual(['groupe', 'e']);
    apresSonAttaque(c, demon);
    expect(demon.dead).toBe(true);
  });

  it('l’esprit de Rhya sert d’un seul acte (ADE3 64 l.23)', () => {
    const c = lancer(auCombat(E('e', 8), E('f', 5)), 'domination-de-rhya', { elus: ['e'] });
    expect(visee(c, invoque(c))).toBe('e');
    apresSonAttaque(c, invoque(c));
    expect(invoque(c).dead).toBe(true);
  });

  it('une seule épée à la fois sur un même adversaire (VDM 63 l.151)', () => {
    const c = lancer(auCombat(E('e', 8), E('f', 5)), 'epees-sanguines');
    const [une] = invoques(c), autre: Combatant = { ...une, id: 'autre' };
    c.banc.setState((s) => ({ battle: { ...s.battle!, combatants: [...s.battle!.combatants, autre] } }));
    markAttacked(une, c.qui('e'));
    const b = c.banc.getState().battle!.combatants;
    expect(['e', 'f'].map((x) => detourneDe(autre, c.qui(x), b, CAT))).toEqual([true, false]);
    expect(detourneDe(une, c.qui('e'), b, CAT)).toBe(false);
    expect(narrees('epees-sanguines')).toBe(0);
  });
});

describe('Le déplacement magique en combat', () => {
  const MUR = (material: string) => ({ walls: Array.from({ length: 12 }, (_x, y) => ({ x: 6, y, side: 'E', material: { id: material } })) as never });
  const bond = (de: number, camp: Combatant['camp'] = 'ennemis', gmSeat: number | null = 0) => {
    const c = auCombat(E('c', 3, { characteristics: { 'force-mentale': 50 } } as Partial<Combatant>, camp), E('loin', 14));
    c.banc.setState((s) => ({ net: { ...s.net, gmSeat: gmSeat ?? undefined } }));
    lancer(c, 'bond-sournois', { cible: 'c' });
    c.banc.getState().cliquerLaCase({ x: 8, y: 4 });
    const etapes = draineCascade(c.banc.getState, 20, () => de, (e) => (e.kind === 'choixDeclenche' ? 'E' : undefined));
    return [c.qui('c').pos!.x, c.qui('c').pos!.y, etapes.length > 0];
  };

  it('la victime du Bond sournois, son Calme réussi, change sa destination de DR mètres ; un allié ne teste rien (LRCC 23 l.117)', () => {
    expect([bond(2), bond(96), bond(2, 'groupe')]).toEqual([[10, 4, true], [8, 4, true], [8, 4, false]]);
    expect(narrees('bond-sournois')).toBe(0);
  });

  it('sous le moteur, la victime prend le cap qui l’éloigne de ses ennemis (LRCC 23 l.117)', () => {
    const c = auCombat(E('c', 3, { characteristics: { 'force-mentale': 50 } } as Partial<Combatant>), E('h', 9, {}, 'groupe'));
    c.banc.setState((s) => ({ net: { ...s.net, gmSeat: undefined } }));
    lancer(c, 'bond-sournois', { cible: 'c' });
    lesDesA(2, 2, () => { c.banc.getState().cliquerLaCase({ x: 8, y: 4 }); draineCascade(c.banc.getState, 20); });
    expect(chebyshev(c.qui('c').pos!, c.qui('h').pos!)).toBeGreaterThan(1);
  });

  it('un trajet survole ce que sa hauteur dépasse, jamais un mur plus haut, un toit ni un plancher (VDM 51 l.260)', () => {
    const passe = (survolM: number, plus: object) => {
      const c = auCombat(E('e', 20));
      scene(c, { ...MUR('pierre'), ...plus });
      applyOps(c.qui('l'), [{ op: 'teleport', metres: 20, survolM }], { idNeuf: idsDeTest, caster: c.qui('l'), catalogue: CAT, ...crochetDeTeleportation(c.banc.getState, c.banc.setState) } as never);
      const { reachable: ou } = c.banc.getState().battle!;
      return [ou.has('6,4'), ou.has('9,4')];
    };
    expect([passe(40, {}), passe(2, {}), passe(40, { ambiance: 'interieur' })]).toEqual([[true, true], [true, false], [true, false]]);
    expect(narrees('pont-des-ombres')).toBe(0);
  });
});

describe('Les cibles du voisinage', () => {
  const FEU_PRIS = { conditions: [{ id: 'en-flammes', value: 1 }] } as unknown as Partial<Combatant>;
  const flammes = (c: Combat, id: string) => stacks(c.qui(id), 'en-flammes', CAT);

  it('Embrasement : d’une cible déjà En flammes, trois États vont à d’autres, à 2 mètres au plus d’elle (VDM 63 l.115)', () => {
    const joue = (cible: Partial<Combatant>) => {
      const c = lancer(auCombat(E('e', 8, cible), E('a', 9), E('b', 7), E('loin', 10)), 'embrasement', { cible: 'e', elus: ['loin', 'a', 'b', 'a'] });
      return ['e', 'a', 'b', 'loin'].map((id) => flammes(c, id));
    };
    const pris = joue(FEU_PRIS), neuf = joue({});
    expect([pris.slice(1), neuf.slice(1)]).toEqual([[2, 1, 0], [0, 0, 0]]);
    expect(pris[0]).toBeGreaterThan(neuf[0]);
    expect(narrees('embrasement')).toBe(0);
  });

  it('Tempête de Shemtek prudente : ses éclairs restent à (Bonus de Force Mentale) × 2 mètres du lanceur (VDM 45 l.246)', () => {
    const c = lancer(auCombat(E('pres', 5), E('loin', 7)), 'tempete-de-shemtek', { choix: 'prudente', elus: ['pres', 'loin'] });
    expect([perdues(c, 'pres') > 0, perdues(c, 'loin')]).toEqual([true, 0]);
    expect(narrees('tempete-de-shemtek')).toBe(0);
  });

  it('Lames d’Azur : l’arme courte les prend au début du Round, la Longue à sa fin, la pique passe au travers (VDM 45 l.98)', () => {
    const joue = (reach: ReachId) => {
      const c = lancer(auCombat(E('e', 3)), 'lames-d-azur');
      c.qui('e').weapons = [{ ...armeDeTest('epee'), reach: REACH_LABELS[reach] }];
      engage(c.qui('l'), c.qui('e'));
      const sur = (t: 'onRoundStart' | 'onRoundEnd') => { const avant = perdues(c, 'e'); fireTriggers(c.banc.getState, c.qui('l'), t, { set: c.banc.setState }); draineCascade(c.banc.getState, 20); return perdues(c, 'e') > avant; };
      return [sur('onRoundStart'), sur('onRoundEnd')];
    };
    expect((['courte', 'moyenne', 'longue', 'tres-longue', 'considerable'] as const).map(joue)).toEqual([[true, false], [true, false], [false, true], [false, false], [false, false]]);
    expect(narrees('lames-d-azur')).toBe(0);
  });

  it('Fournaise flétrissante : ôter l’armure lève un Exténué et ses PA, une seule fois (VDM 63 l.202)', () => {
    const c = lancer(auCombat(E('e', 3)), 'fournaise-fletrissante');
    const e = c.qui('e');
    poserLInventaire(e, [{ ...itemFromTrappingById('chemise-de-mailles', idsDeTest)!, equipped: true }]);
    recomputeLoadout(e, CAT);
    applyOps(e, [{ op: 'condition', id: { id: 'extenue' } }], { idNeuf: idsDeTest, auteurId: null });
    const etat = () => [stacks(c.qui('e'), 'extenue'), effectiveArmourAt(c.qui('e'), 'corps', CAT)];
    const [pions, pa] = etat();
    expect(pa).toBeGreaterThan(0);
    jouerLeGeste(c, 'fournaise-fletrissante', 'e');
    expect(etat()).toEqual([pions - 1, 0]);
    jouerLeGeste(c, 'fournaise-fletrissante', 'e');
    expect(etat()).toEqual([pions - 1, 0]);
    expect(gestesDesEffets(c.qui('e'))).toEqual([]);
    expect(narrees('fournaise-fletrissante')).toBe(0);
  });
});
