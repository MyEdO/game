/** Les Blessures critiques d'un Projectile magique : l'Incantation critique, la touche, son journal. */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, SANS_DEROUTE } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import type { CritChoice } from '../engine/magic';
import { draineCascade } from './cascade.testkit';
import { entreeDIncantation, evaluateMissile, type MissileResult } from '../engine/testDeMagie';
import { bus, EVT } from './bus';
import { type SpellData, findSpellById } from '../data';
import { hasCondition } from '../engine/conditions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { t as tr } from '../i18n';
import { locationLabel, type Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { PASSE } from './laissezPasser.testkit';
import { banc, carreauEnCombat, coup, incantationCritique, journal, objetsAuJournal, piece, poserLeBanc, totalPA } from '../critiquesDuCoup.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

poserLeBanc();

describe("Mort subite : l'Incantation critique d'un Projectile magique (LDB 18 l.44)", () => {

  it("le figurant blindé tombe sans Blessure critique, sans étape, la PA reste", () => {
    const { mage, cible } = carreauEnCombat();
    cible.armour = { tete: 1, corps: 1, brasG: 1, brasD: 1, jambeG: 1, jambeD: 1 };
    cible.important = false;
    poserLesBlessures(cible, blessuresDeBase(20, 1, cible));
    const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
    expect(res.woundsLost ?? 0, 'le Projectile dépasse la Blessure restante').toBeGreaterThan(1);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, 'critique');
    const kinds = draineCascade(banc.getState, 200, () => 1);
    const apres = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(totalPA(apres)).toBe(6);
    expect(kinds.filter((k) => k === 'deviation' || k === 'critique')).toEqual([]);
    expect(hasCondition(apres, 'inconscient')).toBe(true);
  });

  it('la Localisation de la touche ne se relance pas (LDB 18 l.44, l.53 ; #1595 c.6219992594)', () => {
    const { mage, cible } = carreauEnCombat();
    cible.important = false;
    poserLesBlessures(cible, blessuresDeBase(20, 1, cible));
    const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
    const lieux: (string | undefined)[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'spell' && p.projectile) lieux.push(p.result.location); });
    banc.getState().ensemencerLeTirage(1);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, 'critique');
    draineCascade(banc.getState, 200, () => 1);
    lache();
    expect(lieux, 'la graine 1 relancerait la Localisation au Corps').toEqual([res.location]);
  });
});

describe("'aa' : l'Incantation critique d'un Projectile sur une cible debout (LDB 46 l.30 ; AA 45 l.15, l.45 ; #1595 c.6219992594)", () => {
  beforeEach(() => { banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' })); });

  /** Le Projectile en Incantation critique sur la cible debout à 20 PB, PA 0, `choix` = l'effet choisi : la cible après
   *  la touche, le lanceur et le jet. La graine 2 tire une ligne du tableau au-delà des triviales (AA 46 l.13). */
  function lancerSurLaCibleDebout(chanceux: boolean, choix: CritChoice) {
    const { mage, cible } = carreauEnCombat();
    cible.important = true;
    cible.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
    poserLesBlessures(cible, blessuresDeBase(20, 20, cible));
    if (chanceux) cible.talents = [...(cible.talents ?? []), { talentId: 'chanceux', times: 1 }] as never;
    const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
    banc.getState().ensemencerLeTirage(2);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, choix);
    draineCascade(banc.getState, 200, () => 50);
    return { apres: banc.getState().battle!.combatants.find((c) => c.id === cible.id)!, mage, res };
  }
  /** Les voix du critique au journal : les entrées d'incantation, et la marque Critique de chaque coup. */
  const voixDuCritique = () => banc.getState().battle!.log.flatMap((l): (EntreeDuJournal | { coupCritique: boolean })[] =>
    l.entree.sorte === 'incantation' ? [l.entree] : l.entree.sorte === 'coup' && 'chiffres' in l.entree ? [{ coupCritique: l.entree.chiffres.critique }] : []);

  it('cible Chanceux, Blessure Critique choisie : une Blessure critique, sur la table AA', () => {
    const { apres } = lancerSurLaCibleDebout(true, 'critique');
    expect(apres.wounds.current, 'la cible reste debout').toBeGreaterThan(0);
    expect(apres.criticalWounds).toBe(1);
    expect(apres.critEntriesSuffered).toHaveLength(1);
    expect(apres.critEntriesSuffered![0]).toMatch(/^aa-/);
  });

  it('cible sans Chanceux : la Mort subite refuse la Blessure critique, au Projectile comme au double de mêlée', () => {
    expect(lancerSurLaCibleDebout(false, 'critique').apres.criticalWounds ?? 0).toBe(0);
    const { auJet, cible } = coup({ current: 20 });
    expect(auJet.critical, 'le double fait le Coup Critique au jet').toBe(true);
    expect(cible.criticalWounds ?? 0).toBe(0);
  });

  it("cible sans Chanceux : la touche sans Blessure critique, l'issue dit l'Incantation Critique, une seule fois (LDB 46 l.30 ; AA 45 l.15, l.45)", () => {
    const { mage, res } = lancerSurLaCibleDebout(false, 'critique');
    expect(voixDuCritique()).toEqual([entreeDIncantation(mage, findSpellById('carreau')!, { genre: 'lance', dr: res.sl, critique: 'critique' }), { coupCritique: false }]);
    expect(journal().filter((l) => /blessure critique/i.test(l))).toEqual([]);
  });

  it('cible Chanceux : la touche dit la Blessure critique, seule voix du critique (LDB 46 l.30)', () => {
    lancerSurLaCibleDebout(true, 'critique');
    expect(voixDuCritique()).toEqual([{ coupCritique: true }]);
  });

  it('Force inéluctable : l’issue la dit avant la touche (LDB 46 l.32)', () => {
    const { mage, res } = lancerSurLaCibleDebout(false, 'ineluctable');
    expect(voixDuCritique()).toEqual([entreeDIncantation(mage, findSpellById('carreau')!, { genre: 'lance', dr: res.sl, critique: 'ineluctable' }), { coupCritique: false }]);
  });

  it('Puissance totale sur le Sort déjà lancé : l’issue la dit avant la touche, au DR du jet (LDB 46 l.31)', () => {
    const { mage, res } = lancerSurLaCibleDebout(false, 'puissance');
    expect(voixDuCritique()).toEqual([entreeDIncantation(mage, findSpellById('carreau')!, { genre: 'lance', dr: res.sl, critique: 'puissance' }), { coupCritique: false }]);
  });
});

describe("Projectile magique : l'animation de la touche porte son compte de Blessures critiques (LDB 46 l.30 ; LDB 18 l.17)", () => {
  interface Emission { phase: 'applyCast' | 'drain'; to: string; critiques?: number; woundsLost?: number; cwAuMoment: number }
  /** Les `ANIM_ATTACK` de sort, chacune avec la phase où elle tombe et les Blessures critiques de sa cible à cet instant. */
  function ecoute() {
    const phase: { v: Emission['phase'] } = { v: 'applyCast' };
    const emis: Emission[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => {
      if (p.kind !== 'spell' || !p.projectile) return;
      const cw = banc.getState().battle?.combatants.find((c) => c.id === p.to)?.criticalWounds ?? 0;
      emis.push({ phase: phase.v, to: p.to, critiques: p.result.critiques, woundsLost: p.result.woundsLost, cwAuMoment: cw });
    });
    return { phase, emis, lache };
  }

  /** Une cible de la rencontre debout à 20 PB, PA 0, que personne ne tient. */
  function debout(c: Combatant) {
    poserLInventaire(c, (c.items ?? []).filter((i) => i.kind !== 'armor'));
    c.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
    c.important = true;
    poserLesBlessures(c, blessuresDeBase(20, 20, c));
  }

  /** Le Projectile en Incantation critique (`'critique'`) par `applyCast`, la cascade drainée au dé 50. */
  function lance(prepare: (cible: Combatant, autre: Combatant) => void = () => {}, opts: { surincante?: boolean; sort?: SpellData } = {}) {
    banc.setState({ net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
    const { mage, cible } = carreauEnCombat();
    const autre = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis')[1];
    autre.pos = { x: 12, y: 11 };
    debout(cible); debout(autre);
    prepare(cible, autre);
    const sort = opts.sort ?? findSpellById('carreau')!;
    const res = evaluateMissile(mage, cible, sort, incantationCritique);
    const { phase, emis, lache } = ecoute();
    try {
      applyCast(banc.getState, banc.setState, PASSE, mage, opts.surincante ? [cible, autre] : [cible], sort, res, true, 'critique');
      phase.v = 'drain';
      draineCascade(banc.getState, 200, () => 50);
    } finally { lache(); }
    return { emis, res, cible, autre };
  }

  it("'ldb', cible debout : la touche s'annonce une fois, à sa clôture, Critique compris", () => {
    const { emis, res, cible } = lance();
    expect(res.woundsLost, 'la touche blesse').toBeGreaterThan(0);
    expect(emis).toEqual([{ phase: 'drain', to: cible.id, critiques: 1, woundsLost: res.woundsLost, cwAuMoment: 1 }]);
  });

  it("sauvegarde (Démoniaque, LDB 85 l.98) : rien avant le dé, une émission après, avec la Blessure réellement retirée", () => {
    const { emis, res, cible } = lance((c) => { c.traits = [...(c.traits ?? []), { id: 'demoniaque', value: 1 }] as never; });
    expect(res.woundsLost, 'la touche blessait avant la sauvegarde').toBeGreaterThan(0);
    expect(emis).toEqual([{ phase: 'drain', to: cible.id, critiques: 0, woundsLost: 0, cwAuMoment: 0 }]);
  });

  it("Surincantation « Cible » (LDB 47 l.28) : une émission par cible, après sa fenêtre, initiale d'abord", () => {
    const { emis, cible, autre } = lance(() => {}, { surincante: true });
    expect(emis.map((e) => [e.phase, e.to, e.critiques, e.cwAuMoment])).toEqual([['drain', cible.id, 1, 1], ['drain', autre.id, 1, 1]]);
  });

  it("immunité de Domaine (Manifestation de Ghur) : une émission, sans Blessure ni Critique", () => {
    const bete = { ...findSpellById('carreau')!, domain: { id: 'bete' } as const };
    const { emis, cible } = lance((c) => { c.traits = [...(c.traits ?? []), { id: 'manifestation-de-ghur' }] as never; }, { sort: bete });
    expect(emis).toEqual([{ phase: 'applyCast', to: cible.id, critiques: 0, woundsLost: 0, cwAuMoment: 0 }]);
  });

  it("parité mêlée, 'ldb', double sur une cible debout : une émission, après le Critique", () => {
    const melee: { to: string; critiques?: number; cw: number }[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => {
      if (p.kind === 'melee') melee.push({ to: p.to, critiques: p.result.critiques, cw: banc.getState().battle?.combatants.find((c) => c.id === p.to)?.criticalWounds ?? 0 });
    });
    let cible: Combatant;
    try { ({ cible } = coup({ current: 20 })); } finally { lache(); }
    expect(cible.criticalWounds).toBe(1);
    expect(melee).toEqual([{ to: cible.id, critiques: 1, cw: 1 }]);
  });

  it("'aa', Incantation critique qui fait passer à 0, sa Localisation tirée : `ANIM_ATTACK` émet `critiques: 1` (AA 45 l.15, l.21)", () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    const { mage, cible } = carreauEnCombat();
    cible.important = true;
    cible.talents = [{ talentId: 'chanceux', times: 1 }] as never; // AA 45 l.45
    poserLesBlessures(cible, blessuresDeBase(20, 2, cible));
    cible.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
    const emis: (number | undefined)[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => {
      if (p.kind === 'spell' && p.projectile && p.to === cible.id) emis.push(p.result.critiques);
    });
    try {
      const res = evaluateMissile(mage, cible, findSpellById('carreau')!, incantationCritique);
      applyCast(banc.getState, banc.setState, PASSE, mage, [cible], findSpellById('carreau')!, res, true, 'critique');
      draineCascade(banc.getState, 200, () => 1);
    } finally {
      lache();
    }
    const apres = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
    expect(apres.wounds.current).toBe(0);
    expect(apres.criticalWounds).toBe(1);
    expect(emis).toEqual([1]);
  });
});

describe('Projectile magique : une seule ligne de touche, celle du coup APPLIQUÉ (LDB 18 l.53 ; LDB 63 l.30, l.32)', () => {

  /** Le Carreau en Incantation critique, effet `effet`, sur la cible tenue par le siège MJ, debout à 20 PB sous 2 PA ;
   *  ses lignes de touche après `applyCast`, puis après la cascade drainée au dé 50 et au choix `choix`. */
  function carreau(effet: CritChoice, o: { choix?: 'devier' | 'subir'; demoniaque?: number } = {}) {
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
    const { mage, cible } = carreauEnCombat();
    cible.important = true;
    poserLInventaire(cible, [...(cible.items ?? []), piece([], 2)]);
    recomputeLoadout(cible);
    poserLesBlessures(cible, blessuresDeBase(20, 20, cible));
    if (o.demoniaque != null) cible.traits = [...(cible.traits ?? []), { id: 'demoniaque', value: o.demoniaque }] as never;
    const sort = findSpellById('carreau')!;
    const touches = () => journal().filter((l) => l.startsWith(`${mage.label} lance ${sort.label} sur ${cible.label}`));
    const finales: MissileResult[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'spell' && p.projectile && p.to === cible.id) finales.push(p.result as MissileResult); });
    try {
      applyCast(banc.getState, banc.setState, PASSE, mage, [cible], sort, evaluateMissile(mage, cible, sort, incantationCritique), true, effet);
      const auLancement = touches();
      draineCascade(banc.getState, 200, () => 50, o.choix ? () => o.choix! : undefined);
      return { auLancement, lignes: touches(), finale: finales[0], apres: banc.getState().battle!.combatants.find((c) => c.id === cible.id)! };
    } finally { lache(); }
  }

  it('Critique dévié : une ligne, à la Localisation et aux Blessures appliquées, sans marque Critique', () => {
    const r = carreau('critique', { choix: 'devier' });
    expect(objetsAuJournal()).toEqual([`${r.finale.location} usee`]);
    expect(r.finale.critiques).toBe(0);
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toContain(`(${tr('touche.nouvelleLocalisation', { lieu: locationLabel(r.finale.location!, r.apres.bodyShape) })})`);
    expect(r.lignes[0]).toContain(`= ${20 - r.apres.wounds.current} Blessures.`);
    expect(r.lignes[0]).not.toContain('CRITIQUE');
  });

  it('Critique subi : une ligne, marquée Critique une fois', () => {
    const r = carreau('critique', { choix: 'subir' });
    expect(r.finale.critiques).toBe(1);
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).toMatch(new RegExp(`= ${r.finale.woundsLost} Blessures? — CRITIQUE !`));
    expect(r.lignes[0], 'aucun point après « ! »').not.toContain('!.');
    expect(r.lignes[0].split('CRITIQUE').length - 1).toBe(1);
  });

  it('sauvegarde suspendue (Démoniaque, LDB 85 l.98) : rien au lancement, une ligne après la reprise', () => {
    const r = carreau('critique', { demoniaque: 1 });
    expect(r.auLancement).toEqual([]);
    expect(r.lignes).toHaveLength(1);
  });

  it('Puissance totale (LDB 46 l.31) : une ligne, sans marque Critique', () => {
    const r = carreau('puissance');
    expect(r.lignes).toHaveLength(1);
    expect(r.lignes[0]).not.toContain('CRITIQUE');
  });
});
