/**
 * Les clauses d'un Sort lues au moteur : chute d'un volant, Dégâts contre un ouvrage, égaré que son lanceur dirige, effet levé
 * par l'eau, corps perdu, créature heurtée par qui panique. HEPG 42 ; VDM 69 l.38 ; #7492
 */
import { describe, expect, it } from 'vitest';
import type { SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { releverDesMorts } from '../engine/fortune';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import type { Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { triggeredEffectSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { castTargetBlock } from './combat/incantation';
import { checkBattleOver } from './combat/finDeCombat';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { feuilleDOps, incanterEnCombat, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { poserLesSorts } from './sortDeTest.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLesBlessures } from '../engine/characteristics';

const RIEN = { kind: 'sequence', etapes: [] };
const EGARE = 'egare-dans-un-mirage', MENE = 'mene-dans-un-mirage';
const declencher = (champs: object, ...effects: object[]) => ({ op: 'effetsDeclenches', effects, ...champs });
const effet = (trigger: string, flow: object, champs: object = {}) => ({ trigger, on: 'soi', flow, ...champs });
const a = (trait: string) => ({ kind: 'has', who: 'target', what: 'trait', ref: { id: trait } });

const CHUTE = sortEnCombat('chute', { kind: 'si', condition: a('vol'), alors: feuilleDOps('target', { op: 'fall', hauteur: { metres: 4 } }) }, { duration: { kind: 'instant' } });
const SOUFFLE = sortEnCombat('souffle', feuilleDOps('target', { op: 'narrative', texte: 'souffle' }), {
  missile: true, damage: 1, degatsContre: [{ contre: { kind: 'ouvrage', who: 'target', sortes: ['engin'] }, damage: 15 }] });

const ERRE = { op: 'loseTurn' };
const guide = (champs: object) => declencher({ effet: EGARE, commeLEffet: EGARE, ...champs },
  effet('onTurnStart', { kind: 'si', condition: { kind: 'not', of: { kind: 'effetDurable', id: MENE } }, alors: feuilleDOps('target', ERRE) }),
  effet('onTurnEnd', { kind: 'test', test: { skill: { id: 'commandement' }, difficulty: 'accessible', jeteur: 'auteur' }, echec: RIEN,
    reussite: feuilleDOps('target', declencher({ effet: MENE, commeLEffet: EGARE }, effet('onTurnStart', feuilleDOps('target', { op: 'push', metres: 4, direction: 'auChoix' }, ERRE)))) }));
const orientation = (rate: object) => effet('onTurnStart', { kind: 'test', test: { skill: { id: 'orientation' }, difficulty: 'tresDifficile', menace: 'magie' }, reussite: RIEN, echec: feuilleDOps('target', ERRE, rate) });
const encore = (e: object) => declencher({ effet: EGARE, commeLEffet: EGARE }, e);
const egarer = (champs: object = {}) => feuilleDOps('target', declencher({ effet: EGARE }, orientation(encore(orientation(encore(orientation(guide(champs))))))));
const LONGS = { duration: { kind: 'rounds', value: 20 } };
const MIRAGE = sortEnCombat('mirage', egarer(), LONGS);
const MIRAGE_LONG = sortEnCombat('mirage-long', egarer({ durationHours: { bonusOf: 'intelligence' } }), LONGS);

const BRULE = sortEnCombat('brule', feuilleDOps('target', { op: 'condition', id: { id: 'en-flammes' } }, declencher({}, effet('onRoundStart', {
  kind: 'si', condition: { kind: 'terrain', who: 'target', est: ['eau'] },
  alors: feuilleDOps('target', { op: 'removeCondition', id: { id: 'en-flammes' }, all: true }, { op: 'leverLEffetDurable', spell: { id: idDeFixture('spell', 'brule') } }),
  sinon: feuilleDOps('target', { op: 'charMod', characteristic: 'force', mod: -10 }),
}))), LONGS);

const perdre = (champs: object = {}) => feuilleDOps('target', declencher({ durationRounds: 1 }, ...['onSlain', 'onDeath'].map((t) => effet(t, feuilleDOps('target', { op: 'consacrerLeCorps', ...champs }), { parLeLanceur: true }))));
const TUE = { missile: true, damage: 60, duration: { kind: 'instant' } };
const POUDROIE = sortEnCombat('poudroie', perdre(), TUE);
const BANNIT = sortEnCombat('bannit', perdre({ jours: 1001 }), TUE);
const SANS_AME = sortEnCombat('sans-ame', perdre({ ame: true }), TUE);
const VISE = sortEnCombat('vise', feuilleDOps('target', { op: 'narrative', texte: 'vise' }), { duration: { kind: 'instant' }, target: { kind: 'count', n: 1, corps: true } });

const PANIQUE = sortEnCombat('panique', feuilleDOps('target', { op: 'sansVoix' }, declencher({},
  effet('onTurnStart', feuilleDOps('target', { op: 'push', metres: 4, direction: 'E', impact: { damage: 'distance', attaque: true } }, { op: 'loseTurn' })))), LONGS);

const SORTS = [CHUTE, SOUFFLE, MIRAGE, MIRAGE_LONG, BRULE, POUDROIE, BANNIT, SANS_AME, VISE, PANIQUE];
const ouvrir = (cible: SurchargeDeCombattant = {}, autres: Combatant[] = []) => ouvrirLeCombatDeSorts(SORTS, cible, autres);
const pertes = (c: Combatant) => c.wounds.max - c.wounds.current;

describe('Clauses de la Haute Magie', () => {
  poserLesSorts(...SORTS);

  it('le volant tombe, la créature au sol non (HEPG 42 l.229)', () => {
    const jouer = (cible: SurchargeDeCombattant) => {
      const { banc, acteur } = ouvrir(cible);
      incanterEnCombat(banc, CHUTE);
      return pertes(acteur('cible')) > 0;
    };
    expect([jouer({ traits: [{ id: 'vol', value: 30 }] }), jouer({})]).toEqual([true, false]);
  });

  it('un Projectile magique prend les Dégâts de l’ouvrage contre une machine de guerre seule (HEPG 42 l.229)', () => {
    const jouer = (cible: SurchargeDeCombattant) => {
      const { banc, acteur } = ouvrir(cible);
      incanterEnCombat(banc, SOUFFLE);
      return pertes(acteur('cible'));
    };
    expect(jouer({ bodyShape: 'engin' }) - jouer({})).toBe(14);
  });
});

describe('Égaré que son lanceur dirige (HEPG 42 l.137-139)', () => {
  poserLesSorts(...SORTS);
  /** Une cible que le jeu tient, contre un adversaire qui ne joue pas. */
  function ouvrirLeMirage(cible: SurchargeDeCombattant = {}) {
    const monde = ouvrir({ camp: 'groupe', ...cible }, [combattantDeTest({ id: 'autre', label: 'Autre', camp: 'ennemis', pos: { x: 1, y: 1 } })]);
    const order = ['lanceur', 'cible'];
    monde.banc.setState((e) => ({ battle: { ...e.battle!, order, baseOrder: order } }));
    return monde;
  }
  /** Joue un Round, les Tests au dé que `des` donne à leur jeteur, chaque choix à `cap`. */
  function franchir(banc: Banc, des: Record<string, number>, cap: string, vues: string[] = []) {
    const poser: PoseDe = (e) => (e.kind === 'testDeclenche' && e.actorId ? des[e.actorId] : undefined);
    const { round } = banc.getState().battle!;
    for (let n = 0; n < 4 && banc.getState().battle!.round === round; n++) {
      banc.getState().terminerLeTour();
      const jouer = () => vues.push(...draineEtapes(banc.getState, 40, poser, (e) => (e.kind === 'choixDOp' ? cap : undefined)).map((e) => `${e.kind}:${e.actorId}`));
      jouer();
      if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
      jouer();
    }
    return vues;
  }
  const portes = (c: Combatant) => (c.activeEffects ?? []).map((e) => e.effectId);

  it('trois Tests ratés, le Test du lanceur le dirige au cap choisi ; un Test raté garde le cap', () => {
    const { banc, acteur } = ouvrirLeMirage();
    incanterEnCombat(banc, MIRAGE);
    for (let n = 0; n < 2; n++) franchir(banc, { cible: 99, lanceur: 1 }, 'S');
    expect([portes(acteur('cible')), acteur('cible').pos]).toMatchObject([[EGARE], { x: 9, y: 6 }]);
    const vues = franchir(banc, { cible: 99, lanceur: 1 }, 'S');
    expect(vues.filter((v) => v.startsWith('choixDOp'))).toEqual(['choixDOp:lanceur']);
    expect(portes(acteur('cible'))).toEqual([EGARE, MENE]);
    franchir(banc, { cible: 99, lanceur: 99 }, 'E');
    expect(acteur('cible').pos).toMatchObject({ x: 9, y: 8 });
    franchir(banc, { cible: 99, lanceur: 1 }, 'E');
    franchir(banc, { cible: 99, lanceur: 99 }, 'N');
    expect(acteur('cible').pos).toMatchObject({ x: 11, y: 10 });
  });

  it('les effets suivent l’échéance du Sort, ou durent les heures du Bonus d’Intelligence du lanceur', () => {
    const jouer = (sort: typeof MIRAGE) => {
      const { banc, acteur } = ouvrirLeMirage({ characteristics: { intelligence: 20 } });
      incanterEnCombat(banc, sort);
      const { gameTime } = banc.getState();
      for (let n = 0; n < 3; n++) franchir(banc, { cible: 99, lanceur: 1 }, 'S');
      return acteur('cible').activeEffects!.map(({ duration: d }) => (d.scale === 'clock' ? Math.floor((d.until - gameTime) / 60) : d.scale));
    };
    expect([jouer(MIRAGE), jouer(MIRAGE_LONG)]).toEqual([['rounds', 'rounds'], [5, 5]]);
  });

  it('le lanceur hors de combat ne dirige plus personne', () => {
    const { banc, acteur } = ouvrirLeMirage();
    incanterEnCombat(banc, MIRAGE);
    for (let n = 0; n < 3; n++) franchir(banc, { cible: 99, lanceur: 99 }, 'S');
    acteur('lanceur').dead = true;
    banc.setState((e) => ({ battle: { ...e.battle!, turn: 1 } }));
    franchir(banc, { lanceur: 1 }, 'S');
    expect(portes(acteur('cible'))).toEqual([EGARE]);
  });
});

describe('Effet levé par l’eau (HEPG 42 l.107)', () => {
  poserLesSorts(...SORTS);

  it.each([['dans l’eau', 'eau', [0, 0]], ['à terre', undefined, [1, 2]]] as const)('%s', (_nom, terrain, attendu) => {
    const { banc, acteur } = ouvrir();
    incanterEnCombat(banc, BRULE);
    if (terrain) banc.setState((e) => ({ scene: { ...e.scene!, layers: e.scene!.layers.map((l) => ({ ...l, tiles: l.tiles.map(() => terrain) })) } }));
    franchirLeRound(banc, ['lanceur']);
    lancerLeRoundDu(banc);
    expect([stacks(acteur('cible'), 'en-flammes') && 1, acteur('cible').activeEffects?.length ?? 0]).toEqual(attendu);
  });
});

describe('Corps perdu (HEPG 42 l.151, l.213)', () => {
  poserLesSorts(...SORTS);
  const relever = (banc: Banc, c: Combatant, now = banc.getState().gameTime) => {
    applyOps(c, [{ op: 'guerisonComplete', releve: 'releve-des-morts' } as GameOp], { auteurId: null, idNeuf: idsDeTest, now });
    return !c.dead;
  };
  const DEMON: SurchargeDeCombattant = { traits: [{ id: 'demoniaque', value: 8 }], wounds: blessuresDeBase(6) };
  const tuer = (sort: typeof POUDROIE, cible = DEMON) => {
    const monde = ouvrir(cible, [combattantDeTest({ id: 'autre', label: 'Autre', camp: 'ennemis', pos: { x: 1, y: 1 } })]);
    incanterEnCombat(monde.banc, sort, { poser: () => 1 });
    return monde;
  };

  it('le mort dont le corps est perdu ne se relève pas, ou pas avant son terme', () => {
    const poudre = tuer(POUDROIE), banni = tuer(BANNIT);
    expect([poudre.acteur('cible').dead, poudre.acteur('cible').corpsPerdu, relever(poudre.banc, poudre.acteur('cible'), 1e9)]).toEqual([true, {}, false]);
    const terme = banni.banc.getState().gameTime + 1001 * 1440;
    expect(banni.acteur('cible').corpsPerdu).toEqual({ jusqua: terme });
    expect([relever(banni.banc, banni.acteur('cible'), terme - 1), relever(banni.banc, banni.acteur('cible'), terme)]).toEqual([false, true]);
  });

  it('le mort d’une autre main garde son corps', () => {
    const { banc, acteur } = ouvrir({ ...DEMON, wounds: blessuresDeBase(60) }, [combattantDeTest({ id: 'autre', label: 'Autre', camp: 'ennemis', pos: { x: 1, y: 1 } })]);
    applyOps(acteur('cible'), [declencher({}, effet('onSlain', feuilleDOps('target', { op: 'consacrerLeCorps' }), { parLeLanceur: true })) as unknown as GameOp],
      { auteurId: 'lanceur', idNeuf: idsDeTest, defaultDurationRounds: 3, sourceSpell: { casterId: 'lanceur', cn: 2, spellId: POUDROIE.id } as never });
    applyOps(acteur('cible'), [{ op: 'reduceToZero' } as GameOp], { auteurId: 'autre', idNeuf: idsDeTest });
    checkBattleOver(banc.getState, banc.setState);
    expect([acteur('cible').dead, acteur('cible').corpsPerdu]).toEqual([true, undefined]);
  });

  it.each([['à jamais', POUDROIE, []], ['l’âme partie, à jamais', SANS_AME, []], ['1 001 jours', BANNIT, [1001 * 1440]]] as const)('la créature qui se reconstitue : %s', (_nom, sort, attendu) => {
    const { banc } = tuer(sort, { ...DEMON, traits: [...DEMON.traits!, { id: 'gardien-eternel' }], porteurDeFiche: { ref: 'squelette' } } as SurchargeDeCombattant);
    const { gameTime, scheduledEffects } = banc.getState();
    expect(scheduledEffects.map((e) => e.executeAt - gameTime)).toEqual(attendu);
  });

  it('aucun Sort ne vise le corps perdu ; le combattant revenu en action retrouve le sien', () => {
    const { banc, acteur } = tuer(POUDROIE);
    const refus = () => castTargetBlock(banc.getState, acteur('lanceur'), garanti(entreeDe('spells', VISE.id, banc.getState().catalogue), VISE.id, 'Sort'), acteur('cible'))?.refus.motif;
    expect(refus()).toBe('corpsConsacre');
    const c = acteur('cible');
    releverDesMorts(c, []);
    poserLesBlessures(c, { ...c.wounds, current: 6 });
    checkBattleOver(banc.getState, banc.setState);
    expect(acteur('cible').corpsPerdu).toBeUndefined();
  });
});

describe('Créature qui panique (VDM 69 l.38)', () => {
  poserLesSorts(...SORTS);
  const jouer = (x: number) => {
    const { banc, acteur } = ouvrir({ characteristics: { 'capacite-de-combat': 95, force: 60 }, weapons: [armeDeTest('marteau-a-bec-de-corbin')] }, [combattantDeTest({ id: 'autre', label: 'Autre', camp: 'ennemis', pos: { x, y: 6 }, wounds: blessuresDeBase(60) })]);
    incanterEnCombat(banc, PANIQUE);
    banc.getState().terminerLeTour();
    for (let n = 0; n < 40 && banc.getState().pendingCascade && !defenseEnCours(banc.getState()); n++) avanceEtapeCascade(banc.getState, () => 11);
    return { attaque: defenseEnCours(banc.getState())?.defenderId, muet: !!acteur('cible').activeEffects?.some((e) => e.sansVoix) };
  };

  it('attaque qui se trouve sur son chemin, et personne d’autre ; elle a perdu la parole', () => {
    expect([jouer(10), jouer(11), jouer(14)]).toEqual(['autre', 'autre', undefined].map((attaque) => ({ attaque, muet: true })));
  });
});

describe('Grammaire des clauses', () => {
  const recu = (e: object) => parserSousCatalogue(triggeredEffectSchema, e, catalogueDuProcessus()).success;
  const DIRIGE = { kind: 'test', test: { skill: { id: 'commandement' }, difficulty: 'accessible', jeteur: 'auteur' }, reussite: RIEN, echec: RIEN };

  it.each([
    ['le Test du lanceur, hors de la fin de Round que lit le collecteur', effet('onTurnEnd', DIRIGE), effet('onRoundEnd', DIRIGE)],
    ['un terme au corps perdu, aucun au corps consacré', effet('onDeath', feuilleDOps('target', { op: 'consacrerLeCorps', jours: 3 })), effet('onDeath', feuilleDOps('target', { op: 'consacrerLeCorps', jours: 3, domain: { id: 'necromancie' } }))],
    ['une seule échéance', effet('onDeath', feuilleDOps('target', declencher({ durationHours: 1 }, effet('onDeath', RIEN)))), effet('onDeath', feuilleDOps('target', declencher({ durationHours: 1, sansEcheance: true }, effet('onDeath', RIEN))))],
  ])('%s', (_nom, admis, refuse) => {
    expect([recu(admis), recu(refuse)]).toEqual([true, false]);
  });
});
