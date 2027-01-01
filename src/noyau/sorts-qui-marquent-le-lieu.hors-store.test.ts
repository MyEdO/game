/**
 * Ce qu'un Sort laisse au monde quand sa durée s'écoule : l'Influence corruptrice consumée, l'eau prise en glace, l'objet porté par une orbe,
 * la dépouille qui maudit qui la pille. LDB 48 l.294 ; VDM 27 l.254 ; VDM 45 l.167-169 ; VDM 57 l.179
 */
import { describe, expect, it } from 'vitest';
import { draineCascade } from './cascade.testkit';
import { openCombatEndCascade } from './combat/finDeCombat';
import { fireTurnStartTriggers } from './combat/turnHooks';
import { lesDesA } from './battleRng.testkit';
import { transmettreLObjet } from './progressionDuHeros';
import { butinDesVaincus, livrerLeButin } from './effets/butin';
import { marqueDuDeclencheur } from './monde/decouvertePorteSecrete';
import { leFeuBrule, poserLesFeux, tileAt, type Scene } from './monde/scene';
import { auCombat, CAT, poserUnDecor } from './optionsDeSurincantation.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { E, jouerLeGeste, lancer, passerLeRound, RATE, REUSSIT, scene, zones, type Combat } from './sortJoue.testkit';
import { franchirLeRound } from './ouvertureDuTour.testkit';
import { echecsDExpositionPoses } from '../engine/exposure';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { accorderLesSols } from './combat/coup';
import { structureCombatant } from '../engine/structures';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { cat, finDuRound, lancer as lancerEn, loin, lu, mage, mener, ouvrir, pion } from './sortsJoues.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, ItemInstance } from '../engine/types';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';

const objet = (id: string, uid: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid, ...plus });
/** Le lanceur au Bonus de Force Mentale `bfm`. */
const auBonus = (bfm: number, ...autres: Parameters<typeof auCombat>): Combat => {
  const combat = auCombat(...autres);
  combat.qui('l').characteristics['force-mentale'] = bfm * 10;
  return combat;
};
const rounds = (c: Combat, n: number): void => { for (let i = 0; i < n; i++) passerLeRound(c, RATE); };

describe('Purification (LDB 48 l.294)', () => {
  const allumer = () => {
    const c = auBonus(8, E('e', 9), E('loin', 20));
    poserLInventaire(c.qui('e'), [objet('corde', 'saine'), objet('corde', 'mineure', { qualities: [{ id: 'malepierre' }] }), objet('corde', 'moderee', { qualities: [{ id: 'morceau-de-malepierre' }] })]);
    poserLInventaire(c.qui('loin'), [objet('corde', 'hors', { qualities: [{ id: 'malepierre' }] })]);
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

describe('Purge, au cœur 5e (CRB 071 l.209-213)', () => {
  it('consume l’Influence corruptrice, et sa demi-heure tenue épuise le lanceur qui rate son Test, puis cesse', () => {
    const b = ouvrir('5e', [mage({ characteristics: { 'force-mentale': 80 } as never }), pion('e', 'ennemis', 12, { items: [objet('corde', 'mineure', { qualities: [{ id: 'malepierre' }] })] }), loin()]);
    lancerEn(b, 'purification', { sur: ['e'], centre: { x: 12, y: 5 } });
    for (let i = 0; i < 2; i++) finDuRound(b, { de: 99 });
    expect(lu(b, 'e').items![0].destroyed).toBe(true);
    const tenue = () => lu(b, 'mage').activeEffects?.find((e) => e.sourceSpellId === 'purification');
    const extenue = () => stacks(lu(b, 'mage'), COND.extenue, b.getState().catalogue);
    expect(tenue()!.effects!.filter((e) => e.trigger === 'onHorloge').map((e) => e.tousLes)).toEqual([{ minutes: 30 }]);
    tenue()!.duration = { scale: 'permanent' };
    for (let i = 2; i < 29; i++) finDuRound(b, { de: 99 });
    expect([extenue(), !!tenue()]).toEqual([0, true]);
    finDuRound(b, { de: 99 });
    expect([extenue(), !!tenue()]).toEqual([1, false]);
  });
});

describe('Forteresse de Hotek (HEPG 45 l.217)', () => {
  const porte = (id: string, x: number): Combatant => ({ ...structureCombatant(entreeDe('structures', id, CAT)!, `p${x}`, CAT), pos: { x, y: 5 }, structureEdge: { x, y: 5, side: 'E', z: 0 } });
  const murs = [[8, 'porte'], [9, 'porte-blindee'], [15, 'porte']].map(([x, structure]) => ({ x, y: 5, side: 'E', door: true, structure })) as unknown as Scene['walls'];
  const forge = (choix: string, ...autres: Combatant[]) => {
    const deux = choix.includes('-et-');
    const b = ouvrir('5e', [mage(deux ? { jauges: { yenlui: { score: 1 } }, sequelles: [{ id: 'cecite' }] } as never : {}), ...autres, loin()], true, { walls: choix === 'portes-renforcees' ? murs : [] });
    lancerEn(b, 'forteresse-de-hotek', { sur: [], centre: { x: 9, y: 5 }, ...(deux ? { prises: [choix] } : { choix }) });
    return b;
  };

  it('la barrière de flammes brûle qui en passe le bord, pour entrer comme pour sortir', () => {
    const b = forge('barriere-de-flammes', pion('e', 'ennemis', 9));
    const brule = () => lu(b, 'e').wounds.max - lu(b, 'e').wounds.current;
    expect(brule()).toBe(0);
    mener(b, 'e', 14, 99);
    const sortie = brule();
    expect([sortie > 0, stacks(lu(b, 'e'), COND.enFlammes, cat(b))]).toEqual([true, 1]);
    mener(b, 'e', 10, 99);
    expect(brule()).toBeGreaterThan(sortie);
  });

  it('la garde métallique fond un objet de métal de qui passe, sans toucher l’allié', () => {
    const armure = () => ({ items: [objet('plastron', 'fer', { equipped: true })] });
    const b = forge('garde-metallique', pion('e', 'ennemis', 14, armure()), pion('ami', 'groupe', 15, armure()));
    mener(b, 'ami', 10, 99);
    mener(b, 'e', 9, 99);
    const plastron = (id: string) => lu(b, id).items?.some((i) => i.trappingId === 'plastron' && !i.destroyed);
    expect([plastron('e'), plastron('ami')]).toEqual([false, true]);
  });

  it('à +2 DR, la barrière brûle l’allié comme l’ennemi, la garde métallique ne fond que l’armure de l’ennemi', () => {
    const armure = () => ({ items: [objet('plastron', 'fer', { equipped: true })] });
    const b = forge('barriere-de-flammes-et-garde-metallique', pion('e', 'ennemis', 14, armure()), pion('ami', 'groupe', 15, armure()));
    mener(b, 'ami', 10, 99);
    mener(b, 'e', 9, 99);
    const subi = (id: string) => [stacks(lu(b, id), COND.enFlammes, cat(b)) > 0, !!lu(b, id).items?.some((i) => i.trappingId === 'plastron' && !i.destroyed)];
    expect([subi('e'), subi('ami')]).toEqual([[true, false], [true, true]]);
  });

  it('la porte devient blindée, la blindée porte de ville, celle du dehors reste ; les Blessures perdues demeurent', () => {
    const abimee = porte('porte', 8);
    poserLesBlessures(abimee, { ...abimee.wounds, current: abimee.wounds.current - 3 });
    const b = forge('portes-renforcees', abimee, porte('porte-blindee', 9), porte('porte', 15));
    expect(['p8', 'p9', 'p15'].map((id) => [lu(b, id).creatureId, lu(b, id).wounds.current])).toEqual([['porte-blindee', 12], ['porte-de-ville', 30], ['porte', 8]]);
    b.setState((s) => ({ battle: { ...s.battle!, zones: [] } }));
    accorderLesSols(b.getState, b.setState);
    expect(['p8', 'p9'].map((id) => [lu(b, id).creatureId, lu(b, id).wounds.current])).toEqual([['porte', 5], ['porte-blindee', 15]]);
  });
});

describe('Mistral de la stratosphère (VDM 45 l.167-169)', () => {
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
    const poses = () => new Set(echecsDExpositionPoses(c.qui('e'), 'froid', CAT)).size;
    expect(poses()).toBeGreaterThan(0);
    const total = () => (c.qui('e').activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid').length;
    const avant = total();
    c.banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((x) => (x.id === 'e' ? { ...x, camp: 'groupe' as const } : x)) } }));
    c.banc.setState((s) => ({ party: s.battle!.combatants.filter((x) => x.camp === 'groupe'), battle: null, mode: 'exploration' }));
    const lu = () => c.banc.getState().party.find((x) => x.id === 'e')!;
    const reste = () => (lu().activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid').length;
    const heure = () => lesDesA(RATE, RATE, () => { c.banc.getState().avancerLeTemps(60); draineCascade(c.banc.getState, 40); });
    heure();
    const un = reste();
    heure();
    expect([avant > un, reste()]).toEqual([true, 0]);
  });
});

describe('Orbe de Hysh (VDM 27 l.254)', () => {
  const ou = (c: Combat) => c.banc.getState().scene!.entities.find((e) => e.id === 'objet')!.pos;
  const lever = (fiche: string, enc?: number) => {
    const c = auBonus(4, E('e', 15));
    poserUnDecor(c.banc, 'objet', fiche);
    if (enc) c.banc.setState({ objetsAuSol: { objet: [objet('corde', 'x', { enc })] } });
    lancer(c, 'orbe-de-hysh', { cible: 'objet', sl: 2 });
    return c;
  };
  const porter = (c: Combat) => { const { x } = ou(c); donnerUnTourNeuf(c.banc, 'l'); c.banc.getState().jouerLeGesteOffert('l', 'spells/orbe-de-hysh', 'objet'); draineCascade(c.banc.getState, 20, undefined, () => 'est'); return ou(c).x - x; };
  it.each([[true, 'accessible'], [false, 'intermediaire']] as const)('l’orbe (%s) contient la malepierre : le Test qu’elle impose est %s (VDM 27 l.254)', (tenue, difficulte) => {
    const c = auBonus(4, E('e', 15));
    poserUnDecor(c.banc, 'objet', 'bloc-de-malepierre');
    c.banc.setState({ objetsAuSol: { objet: [objet('corde', 'x', { enc: 3 })] } });
    if (tenue) lancer(c, 'orbe-de-hysh', { cible: 'objet', sl: 2 });
    const x = c.qui('l');
    c.banc.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.map((d) => ({ ...d, pos: { ...x.pos! } })) } }));
    fireTurnStartTriggers(c.banc.getState, c.banc.setState, x);
    openCombatEndCascade(c.banc.getState, c.banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const tests = (c.banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'expositionALaCorruption');
    expect(tests.map((s) => s.difficulty ?? s.participants?.map((p) => p.difficulty))).toEqual([[difficulte]]);
  });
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

describe('Membre flétri, la malédiction du pilleur de tombe (VDM 57 l.179)', () => {
  const maudits = (h: Combatant) => (h.traumas ?? []).filter((t) => t.passagere).length;
  const enterrer = () => {
    const c = auBonus(4, E('h', 3, {}, 'groupe'), E('mort', 4, { dead: true, items: [objet('corde', 'a'), objet('corde', 'b')] } as Partial<Combatant>), E('vif', 15));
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
    const c = auBonus(4, E('h', 3, { dead: true, items: [objet('corde', 'a')] } as Partial<Combatant>, 'groupe'), E('vif', 15)), { getState, setState } = c.banc;
    lancer(c, 'membre-fletri', { cible: 'h', choix: 'sepulture' });
    setState({ battle: null, mode: 'exploration' });
    lesDesA(1, 1, () => { transmettreLObjet(getState, setState, 'a', 'l'); draineCascade(getState, 20); });
    expect([getState().party.find((x) => x.id === 'l')!].map((h) => [h.items?.some((i) => i.uid === 'a'), maudits(h)])).toEqual([[true, 1]]);
  });
});

describe('Haute Magie (HEPG 45 l.125-137 ; HEPG 47 l.87)', () => {
  it('Rage de Vaul allume ce qui brûle dans son rayon, pas au-delà, et épargne son lanceur', () => {
    const c = auBonus(8, E('e', 5), E('loin', 25));
    for (const [id, x] of [['pres', 5], ['hors', 20]] as const) {
      poserUnDecor(c.banc, id, 'brasero');
      c.banc.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.map((d) => (d.id === id ? { ...d, pos: { x, y: 4 } } : d)) } }));
    }
    c.banc.setState((s) => ({ scene: poserLesFeux(s.scene!, ['pres', 'hors'], false) }));
    lancer(c, 'rage-de-vaul', { en: { x: 5, y: 4 } });
    const brule = (id: string) => leFeuBrule(c.banc.getState().scene!, id);
    expect([brule('pres'), brule('hors'), stacks(c.qui('l'), COND.enFlammes, CAT)]).toEqual([true, false, 0]);
  });

  it('Stylet divin : les caractères tracés brillent comme une chandelle, Bonus de Force Mentale heures', () => {
    const c = auBonus(4, E('loin', 25));
    lancer(c, 'stylet-divin');
    jouerLeGeste(c, 'stylet-divin');
    expect(zones(c)).toEqual([expect.objectContaining({ lumiere: expect.objectContaining({ radiusM: 10, tone: 'chandelle' }) })]);
    expect(zones(c)[0].duration).toMatchObject({ scale: 'rounds', left: 4 * 60 });
  });
});
