/**
 * Ce qu'un Sort laisse au monde quand sa durée s'écoule : l'Influence corruptrice consumée, l'eau prise en glace, l'objet porté par une orbe,
 * la dépouille qui maudit qui la pille. LDB 48 l.296 ; VDM 04 l.507 ; VDM 07 l.402-404 ; VDM 09 l.416
 */
import { describe, expect, it } from 'vitest';
import { draineCascade } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import { transmettreLObjet } from './partyFlow';
import { butinDesVaincus, livrerLeButin } from './effets/butin';
import { marqueDuDeclencheur } from './monde/decouvertePorteSecrete';
import { tileAt, type Scene } from './monde/scene';
import { auCombat, CAT, poserUnDecor } from './optionsDeSurincantation.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { E, lancer, passerLeRound, RATE, REUSSIT, scene, type Combat } from './sortJoue.testkit';
import { franchirLeRound } from './ouvertureDuTour.testkit';
import { echecsDExpositionPoses } from '../engine/exposure';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, ItemInstance } from '../engine/types';

const objet = (id: string, uid: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid, ...plus });
/** Le lanceur au Bonus de Force Mentale `bfm`. */
const auBonus = (bfm: number, ...autres: Parameters<typeof auCombat>): Combat => {
  const combat = auCombat(...autres);
  combat.qui('l').characteristics['force-mentale'] = bfm * 10;
  return combat;
};
const rounds = (c: Combat, n: number): void => { for (let i = 0; i < n; i++) passerLeRound(c, RATE); };

describe('Purification (LDB 48 l.296)', () => {
  const allumer = () => {
    const c = auBonus(8, E('e', 9), E('loin', 20));
    c.qui('e').items = [objet('corde', 'saine'), objet('corde', 'mineure', { qualities: [{ id: 'malepierre' }] }), objet('corde', 'moderee', { qualities: [{ id: 'morceau-de-malepierre' }] })] as Combatant['items'];
    c.qui('loin').items = [objet('corde', 'hors', { qualities: [{ id: 'malepierre' }] })];
    const trigger = (id: string, x: number, niveau: string) => ({ id, rect: { x, y: 4, w: 1, h: 1 }, flow: { kind: 'effet', effet: { type: 'corruptionExposure', niveau, nature: 'physique' } } });
    scene(c, { triggers: [trigger('autel', 9, 'mineure'), trigger('puits', 20, 'mineure')] } as unknown as Partial<Scene>);
    poserUnDecor(c.banc, 'lot', 'tonneau');
    c.banc.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.map((x) => (x.id === 'lot' ? { ...x, pos: { x: 9, y: 4 } } : x)) }, objetsAuSol: { lot: [objet('corde', 'au-sol', { qualities: [{ id: 'malepierre' }] })] } }));
    lancer(c, 'purification', { en: { x: 9, y: 4 } });
    return c;
  };
  const detruits = (c: Combat) => [...c.qui('e').items!, ...c.qui('loin').items!].filter((i) => i.destroyed).map((i) => i.uid);
  const lieu = (c: Combat) => { const s = c.banc.getState(); return [!!s.flags[marqueDuDeclencheur('autel')], !!s.flags[marqueDuDeclencheur('puits')], !!s.scene!.entities.some((x) => x.id === 'lot'), s.objetsAuSol.lot?.length ?? 0]; };

  it('au terme des Rounds que dit le Bonus, l’Influence mineure des flammes se consume ; au double, la modérée', () => {
    const c = allumer();
    rounds(c, 1);
    expect([detruits(c), lieu(c)]).toEqual([[], [false, false, true, 1]]);
    rounds(c, 1);
    expect([detruits(c), lieu(c)]).toEqual([['mineure'], [true, false, false, 0]]);
    rounds(c, 1);
    expect(detruits(c)).toEqual(['mineure']);
    rounds(c, 1);
    expect(detruits(c)).toEqual(['mineure', 'moderee']);
  });

  it.each([[REUSSIT, true], [RATE, false]] as const)('échue, elle se maintient d’un Test de Focalisation : au dé %i, tenue %s', (de, tenue) => {
    const c = auBonus(3, E('e', 9), E('loin', 20));
    lancer(c, 'purification', { en: { x: 9, y: 4 } });
    const dure = () => c.qui('l').activeEffects?.some((e) => e.effects?.some((x) => x.trigger === 'onRoundEnd')) ?? false;
    rounds(c, 2);
    expect(dure()).toBe(true);
    lesDesA(de, de, () => { franchirLeRound(c.banc, c.banc.getState().battle!.order); draineCascade(c.banc.getState, 40, undefined, (e) => (e.kind === 'sortProlongeChoix' ? 'oui' : undefined)); });
    expect(dure()).toBe(tenue);
  });
});

describe('Mistral de la stratosphère (VDM 07 l.402-404)', () => {
  const souffler = (bfm = 5) => {
    const c = auBonus(bfm, E('e', 4), E('loin', 15));
    scene(c, { layers: c.banc.getState().scene!.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => (i % c.banc.getState().scene!.dimensions.w === 5 ? 'eau' : t)) })) } as Partial<Scene>);
    lancer(c, 'mistral-de-la-stratosphere', { en: { x: 4, y: 4 }, de: RATE });
    return c;
  };
  const sol = (c: Combat, x: number) => tileAt(c.banc.getState().scene!, x, 4, 0, CAT);

  it('au quatrième Round la glace porte un homme sur l’eau ; la terre reste, et la glace demeure', () => {
    const c = souffler(), terre = sol(c, 4);
    rounds(c, 3);
    expect([sol(c, 5), sol(c, 4)]).toEqual(['eau', terre]);
    rounds(c, 1);
    expect([sol(c, 5), sol(c, 4)]).toEqual(['glace', terre]);
    rounds(c, 3);
    expect(sol(c, 5)).toBe('glace');
  });

  it('chaque heure rend un échec d’Exposition', () => {
    const c = souffler();
    rounds(c, 1);
    const poses = () => new Set(echecsDExpositionPoses(c.qui('e'), 'froid')).size;
    expect(poses()).toBeGreaterThan(0);
    const total = () => (c.qui('e').activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid').length;
    const avant = total();
    c.banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((x) => (x.id === 'e' ? { ...x, kind: 'heros' as const } : x)) } }));
    c.banc.setState((s) => ({ party: s.battle!.combatants.filter((x) => x.kind === 'heros'), battle: null, mode: 'exploration' }));
    const lu = () => c.banc.getState().party.find((x) => x.id === 'e')!;
    const reste = () => (lu().activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid').length;
    const heure = () => lesDesA(RATE, RATE, () => { c.banc.getState().avancerLeTemps(60); draineCascade(c.banc.getState, 40); });
    heure();
    const un = reste();
    heure();
    expect([avant > un, reste()]).toEqual([true, 0]);
  });
});

describe('Orbe de Hysh (VDM 04 l.507)', () => {
  const ou = (c: Combat) => c.banc.getState().scene!.entities.find((e) => e.id === 'objet')!.pos;
  const lever = (fiche: string, enc?: number) => {
    const c = auBonus(4, E('e', 15));
    poserUnDecor(c.banc, 'objet', fiche);
    if (enc) c.banc.setState({ objetsAuSol: { objet: [objet('corde', 'x', { enc })] } });
    lancer(c, 'orbe-de-hysh', { cible: 'objet', sl: 2 });
    return c;
  };
  const porter = (c: Combat) => { const { x } = ou(c); donnerUnTourNeuf(c.banc, 'l'); c.banc.getState().jouerLeGesteOffert('l', 'spells/orbe-de-hysh', 'objet'); draineCascade(c.banc.getState, 20, undefined, () => 'est'); return ou(c).x - x; };
  it('porte l’objet du Bonus de Force Mentale en mètres, chaque Round où on le demande', () => {
    const c = lever('caisse');
    const premier = porter(c);
    passerLeRound(c);
    expect([premier, porter(c)]).toEqual([2, 2]);
  });
  it('ne tient un objet au sol qu’à l’Encombrement que le DR permet, un décor qu’à un mètre', () => {
    const offert = (c: Combat) => !!c.qui('l').activeEffects?.some((e) => e.gesteOffert);
    expect([offert(lever('caisse', 6)), offert(lever('caisse', 7)), offert(lever('charrette'))]).toEqual([true, false, false]);
  });
});

describe('Membre flétri, la malédiction du pilleur de tombe (VDM 09 l.416)', () => {
  const maudits = (h: Combatant) => (h.traumas ?? []).filter((t) => t.passagere).length;
  const enterrer = () => {
    const c = auBonus(4, E('h', 3, {}, 'heros'), E('mort', 4, { dead: true, items: [objet('corde', 'a'), objet('corde', 'b')] } as Partial<Combatant>), E('vif', 15));
    lancer(c, 'membre-fletri', { cible: 'mort', choix: 'sepulture' });
    return c;
  };
  const etat = (c: Combat) => { const s = c.banc.getState(); return s.party.map(maudits); };

  it('frappe le premier qui pille la dépouille vaincue, et lui seul', () => {
    const c = enterrer(), { getState, setState } = c.banc;
    const corps = getState().battle!.combatants;
    setState({ battle: null, mode: 'exploration' });
    expect(etat(c)).toEqual([0, 0]);
    const lignes = butinDesVaincus([corps.find((x) => x.id === 'mort')!], idsDeTest, CAT);
    lesDesA(1, 1, () => { livrerLeButin(getState, setState, lignes, Object.fromEntries(lignes.map((l) => [l.uid, 'h'])), corps); draineCascade(getState, 20); });
    expect([maudits(getState().party.find((x) => x.id === 'h')!), maudits(getState().party.find((x) => x.id === 'l')!)]).toEqual([1, 0]);
    lesDesA(1, 1, () => { livrerLeButin(getState, setState, lignes, Object.fromEntries(lignes.map((l) => [l.uid, 'l'])), corps); });
    expect(maudits(getState().party.find((x) => x.id === 'l')!)).toBe(0);
  });
  it('frappe le compagnon qui prend sur un héros mort', () => {
    const c = auBonus(4, E('h', 3, { dead: true, items: [objet('corde', 'a')] } as Partial<Combatant>, 'heros'), E('vif', 15)), { getState, setState } = c.banc;
    lancer(c, 'membre-fletri', { cible: 'h', choix: 'sepulture' });
    setState({ battle: null, mode: 'exploration' });
    lesDesA(1, 1, () => { transmettreLObjet(getState, setState, 'a', 'l'); draineCascade(getState, 20); });
    expect([getState().party.find((x) => x.id === 'l')!].map((h) => [h.items?.some((i) => i.uid === 'a'), maudits(h)])).toEqual([[true, 1]]);
  });
});
