/**
 * Les Talents de magie du CRB joués au banc, sur des Talents et des Sorts de fixture : l'Imparfaite doublée ou réduite
 * (CRB 021 l.17, l.344), les Blessures d'un Miracle (l.316), l'incantation en Action gratuite (l.728), la Compétence de Base
 * d'un Sort (l.744) et ce que perd qui se défait d'un Talent (l.35, l.81, l.348). #7376
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { SpellData } from '../data';
import { hasCondition } from '../engine/conditions';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanDe, poserLElan } from '../engine/elan';
import { lanceDeuxFois } from '../engine/combatFeatures/dispatch';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { miscastTableId, miscastTableRows } from '../engine/miscast';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { competencesDuTalent, possesses } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import { applyMiscast } from './combat/contrecoupDuSort';
import { buildAiInput } from './combat/vueIA';
import { MELEE } from './combatDeTest.testkit';
import type { BattleState } from './etatDeBataille';
import { buildAdvancementView } from './monde/advancement';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { DEUX_JETS } from './etapesATable';
import { evaluateMissile } from '../engine/testDeMagie';
import { jet } from './sortsJoues.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const talent = (nom: string, champs: object) => ({ id: idDeFixture('talent', `talent-${nom}-de-test`), type: 'talents', label: nom, source: { book: 'core-rulebook-5e', page: 1 }, max: 1, ...champs });
const REDUIT = talent('imparfaite-reduite', { combat: { imparfaiteMineure: -20 } });
const DOUBLE = talent('imparfaite-doublee', { max: 2, combat: { parPrise: [{ deuxJets: ['imparfaiteMineure'] }, { deuxJets: ['imparfaiteMineure', 'imparfaiteMajeure'] }] } });
const ZELE = talent('miracle-qui-blesse', { combat: { blessuresDeMiracle: 2 } });
const HAINE = talent('miracle-haineux', { max: 3, combat: { degatsDeMiracle: 1 } });
const GUERRE = talent('incantation-gratuite', { combat: { incantationLibre: { niMax: 5, momentum: 1 } } });
const SANS_PRIX = talent('incantation-sans-prix', { combat: { incantationLibre: { niMax: 5 } } });
const INSTINCT = talent('sorcier-instinctif', {
  rachat: 100, combat: { castingKind: 'arcane', apprentissage: { offerts: 1, cout: 200, pas: 100, tranche: 1, domains: ['feu', 'mort'] } },
  passive: [{ op: 'competenceDeBase', skill: { id: 'langue', spec: 'magick' } }, { op: 'competenceDeBase', skill: { id: 'focalisation' }, desSortsAppris: true }],
});
const FOI = talent('foi-de-test', { rachat: 100, colereAuRachat: true, incompatible: [{ id: 'focalisation', type: 'skill' }], specsSource: 'cultMiracles', combat: { castingKind: 'invocation', apprentissage: { offerts: 1, cout: 100, pas: 100, tranche: 5 } } });

const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } }) as unknown as SpellData['effects'];
const vise = { range: { kind: 'distance', value: 50, unite: 'm' }, target: { kind: 'combattant' } } as unknown as Partial<SpellData>;
const FEU = { domain: { id: 'feu' } } as Partial<SpellData>;
const ASSOURDIR = sortDeTest('assourdir', { ...vise, ...FEU, cn: 5, effects: ops({ op: 'condition', id: { id: 'assourdi' }, value: 1 }) });
const PUISSANT = sortDeTest('puissant', { ...vise, ...FEU, cn: 6, effects: ops({ op: 'condition', id: { id: 'assourdi' }, value: 1 }) });
const ECLAIR = sortDeTest('eclair', { ...vise, ...FEU, cn: 4, missile: true, damage: 6 } as Partial<SpellData>);
const MIRACLE = sortDeTest('miracle', { ...vise, famille: 'invocation', cn: undefined });
const TRAIT = sortDeTest('trait-miraculeux', { ...vise, famille: 'invocation', cn: undefined, missile: true, damage: 6 } as Partial<SpellData>);
poserLesSorts(ASSOURDIR, PUISSANT, ECLAIR, MIRACLE, TRAIT);
poserLeDataset('talents', (livre) => [...livre, ...[REDUIT, DOUBLE, ZELE, HAINE, GUERRE, SANS_PRIX, INSTINCT, FOI] as unknown as typeof livre]);

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() }); });
const vif = (id: string): Combatant => garanti(g().battle?.combatants.find((c) => c.id === id) ?? g().party.find((c) => c.id === id), id, 'combattant');

type Fiche = Parameters<typeof combattantDeTest>[0];
const porte = (t: { id: string }, times = 1, spec?: string) => ({ talentId: t.id, times, ...(spec ? { spec } : {}) });
const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, over: object = {}): Combatant => combattantDeTest({
  id, label: id, camp, ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), weapons: [MELEE], wounds: blessuresDeBase(60), pos: { x, y: 10 },
  characteristics: { intelligence: 60, 'force-mentale': 40, endurance: 30, sociabilite: 40, initiative: 40 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }, { id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 20 }], ...over,
} as Fiche);

/** `w`, du camp `camp`, porteur de `talents` et du Momentum `elan`, au Turn devant `e`. */
function auTour(talents: object[], { camp = 'groupe' as 'groupe' | 'ennemis', elan = 1, x = 14, ...over }: { camp?: 'groupe' | 'ennemis'; elan?: number; x?: number } & Omit<Partial<Combatant>, 'camp' | 'talents' | 'characteristics'> = {}): void {
  const combatants = [pion('w', camp, 10, { talents, spells: [ASSOURDIR.id, PUISSANT.id], ...over }), pion('e', camp === 'groupe' ? 'ennemis' : 'groupe', x)];
  const order = ['w', 'e'];
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ mode: 'battle', enSceneDepuis: 0, scene: emptyScene('magie', 40, 40), battle, party: combatants.filter((c) => c.camp === 'groupe'), pendingCascade: null });
  poserLElan(vif('w'), elan);
}

describe('l’Imparfaite Mineure réduite de 20 (CRB 021 l.344)', () => {
  /** Le premier dé posé à `de`, les choix à `choix` : l'Imparfaite est-elle absorbée ? */
  const tirer = (severite: 'mineure' | 'majeure', de: number, choix?: string, talents: object[] = [porte(REDUIT)]) => {
    auTour(talents);
    applyMiscast(banc.getState, banc.setState, vif('w'), severite);
    let premier = true;
    for (let i = 0; g().pendingCascade && i < 40; i++) {
      if (!avanceEtapeCascade(banc.getState, () => { const d = premier ? de : 50; premier = false; return d; }, (x) => (x.kind === 'reductionDImparfaite' ? choix : undefined))) break;
    }
    return { absorbee: g().battle!.log.some((l) => JSON.stringify(l.entree).includes('imparfaiteAbsorbee')) };
  };
  const rangee = (de: number): string => {
    const cat = catalogueDuJeu5e();
    return garanti(miscastTableRows(miscastTableId('mineure', cat), cat).find((r) => de >= r.min! && de <= r.max!)?.id, `rangée ${de}`, 'Imparfaite');
  };

  it('sous 01, il ne se passe rien ; à 21 et plus, le choix s’ouvre', () => {
    expect(tirer('mineure', 20).absorbee).toBe(true);
    expect(tirer('mineure', 21).absorbee).toBe(false);
  });

  it('« you may » : réduite, la rangée du dé moins 20 ; gardée, celle du dé', () => {
    auTour([porte(REDUIT)]);
    applyMiscast(banc.getState, banc.setState, vif('w'), 'mineure');
    avanceEtapeCascade(banc.getState, () => 65);
    const choix = g().pendingCascade!.participants[g().pendingCascade!.cursor];
    expect([choix.kind, choix.options?.map((o) => o.key), choix.defaultChoice]).toEqual(['reductionDImparfaite', ['reduire', 'garder'], 'reduire']);
    const suite = (cle: string) => {
      auTour([porte(REDUIT)]);
      applyMiscast(banc.getState, banc.setState, vif('w'), 'mineure');
      avanceEtapeCascade(banc.getState, () => 65);
      avanceEtapeCascade(banc.getState, undefined, () => cle);
      draineCascade(banc.getState, 20);
      return g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'fiasco' ? [entree.tirage.rangee.id] : []));
    };
    expect([suite('reduire'), suite('garder')]).toEqual([[rangee(45)], [rangee(65)]]);
  });

  it('une Majeure n’est jamais réduite, ni une Mineure sans le Talent', () => {
    expect([tirer('majeure', 20).absorbee, tirer('mineure', 20, undefined, []).absorbee]).toEqual([false, false]);
  });
});

describe('l’Imparfaite lancée deux fois, par prise (CRB 021 l.17)', () => {
  it.each([[1, true, false], [2, true, true]])('prise %i : Mineure %s, Majeure %s', (prises, mineure, majeure) => {
    auTour([porte(DOUBLE, prises)]);
    const w = vif('w');
    expect([lanceDeuxFois(w, 'imparfaiteMineure', g().catalogue), lanceDeuxFois(w, 'imparfaiteMajeure', g().catalogue)]).toEqual([mineure, majeure]);
    const genre = (severite: 'mineure' | 'majeure') => {
      auTour([porte(DOUBLE, prises)]);
      applyMiscast(banc.getState, banc.setState, vif('w'), severite);
      let e = g().pendingCascade!.participants[g().pendingCascade!.cursor];
      for (let i = 0; i < 3 && e && e.kind !== DEUX_JETS && !e.table; i++) { avanceEtapeCascade(banc.getState); e = g().pendingCascade!.participants[g().pendingCascade!.cursor]; }
      return [e.kind, e.deuxJets?.jets.length];
    };
    const [garde, simple] = [[DEUX_JETS, 2], [undefined, undefined]];
    expect(genre('mineure')).toEqual(garde);
    expect(genre('majeure')[1]).toEqual((majeure ? garde : simple)[1]);
  });
});

describe('les Blessures d’un Miracle (CRB 021 l.316)', () => {
  const perte = (sort: string | undefined, talents: object[] = [porte(ZELE)], amount = 5) => {
    const [auteur, cible] = [pion('a', 'groupe', 1, { talents }), pion('c', 'ennemis', 2)];
    applyOps(cible, [{ op: 'wounds', amount }] as GameOp[], { idNeuf: idsDeTest, auteurId: auteur.id, caster: auteur, catalogue: g().catalogue, ...(sort ? { sourceSpellId: sort } : {}) } as Parameters<typeof applyOps>[2]);
    return 60 - cible.wounds.current;
  };
  it('deux de plus quand le Miracle blesse ; rien d’un Sort, d’un coup, sans le Talent, ni quand il ne blesse pas', () => {
    const nue = perte(MIRACLE.id, []);
    expect(nue, 'prémisse : il blesse').toBeGreaterThan(0);
    expect([perte(MIRACLE.id), perte(ASSOURDIR.id), perte(undefined), perte(MIRACLE.id, undefined, 0)]).toEqual([nue + 2, nue, nue, 0]);
  });
});

describe('ce qu’un Talent ajoute à un Miracle ne se compte qu’une fois par cible (LDB 10 l.552 ; LDB 43 l.121 ; CRB 021 l.316)', () => {
  const DOUBLE_TOUCHE = [{ op: 'wounds', amount: 5 }, { op: 'wounds', amount: 2 }];
  const perte = (talents: object[], liste: object[], sort: string = MIRACLE.id, soi = false) => {
    const auteur = pion('a', 'groupe', 1, { talents }), cible = soi ? auteur : pion('c', 'ennemis', 2);
    applyOps(cible, liste as GameOp[], { idNeuf: idsDeTest, auteurId: auteur.id, caster: auteur, catalogue: g().catalogue, sourceSpellId: sort } as Parameters<typeof applyOps>[2]);
    return 60 - cible.wounds.current;
  };
  it('+1 Dégât par niveau, avant le Bonus d’Endurance ; rien d’un Sort, sur soi, ni quand il ne blesse pas', () => {
    const [{ amount }] = DOUBLE_TOUCHE;
    const nue = [{ op: 'wounds', amount }], sousBE = [{ op: 'wounds', amount: 1, ignoreTB: false }];
    expect([perte([porte(HAINE, 1)], nue), perte([porte(HAINE, 3)], nue)]).toEqual([amount + 1, amount + 3]);
    expect([perte([porte(HAINE, 3)], sousBE), perte([porte(HAINE, 1)], sousBE)]).toEqual([1, 0]);
    expect([perte([porte(HAINE, 3)], nue, ASSOURDIR.id), perte([porte(HAINE, 3)], nue, MIRACLE.id, true), perte([porte(HAINE, 3)], [{ op: 'wounds', amount: 0 }])]).toEqual([amount, amount, 0]);
  });
  it.each([['Dégâts', () => HAINE, 1], ['Blessures', () => ZELE, 2]] as const)('en %s, une seule fois pour deux pertes de la même touche', (_quoi, t, plus) => {
    expect(perte([porte(t())], DOUBLE_TOUCHE)).toBe(7 + plus);
  });
  it('un Miracle qui est un Projectile magique les ajoute à ses Dégâts', () => {
    const blesse = (talents: object[], sort: typeof TRAIT) => {
      const [a, c] = [pion('a', 'groupe', 1, { talents }), pion('c', 'ennemis', 2)];
      return evaluateMissile(a, c, sort, jet(3), 'corps', 0, g().catalogue).damage!;
    };
    expect([blesse([porte(HAINE, 2)], TRAIT) - blesse([], TRAIT), blesse([porte(HAINE, 2)], ECLAIR) - blesse([], ECLAIR)]).toEqual([2, 0]);
  });
});

describe('l’incantation en Action gratuite (CRB 021 l.728)', () => {
  const offres = () => {
    const s = g();
    return offresDeLActif({ scene: s.scene, active: vif('w'), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s });
  };
  const offre = (action: string, sort: string) => offres().find((o) => o.actionId === action && o.args.spellId === sort)?.gate;
  const GRATUITE = 'incantation-gratuite';
  /** Valide l'incantation ouverte, le Contre-sort refusé, jusqu'à sa clôture. */
  const finirLeSort = (): void => {
    for (let i = 0; incantationEnCours(g()) && i < 4; i++) {
      g().jetValider('cascade');
      draineCascade(banc.getState, 60, () => 97);
    }
  };
  /** Incante gratuitement `ASSOURDIR` sur `e`, le Test au dé `de`. */
  const incanter = (de = 5): void => {
    g().incanterEnActionGratuite('w', ASSOURDIR.id);
    g().cliquerLaCase({ ...vif('e').pos! }, 'e', { confirm: true });
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', de, idDeLIncantation(g()));
    finirLeSort();
  };

  it('s’offre pour un Sort de NI 5, contre le Momentum, l’Action gardée ; le Sort agit', () => {
    auTour([porte(GUERRE)]);
    expect([offre(GRATUITE, ASSOURDIR.id), offre(GRATUITE, PUISSANT.id)], 'NI 6 hors de l’offre').toEqual([{ ok: true }, undefined]);
    incanter();
    expect({ elan: elanDe(vif('w')), acted: g().battle!.acted, assourdi: hasCondition(vif('e'), 'assourdi') }).toEqual({ elan: 0, acted: false, assourdi: true });
  });

  it('ratée, elle coûte le Momentum aussi (« to attempt »)', () => {
    auTour([porte(GUERRE)]);
    incanter(97);
    expect([elanDe(vif('w')), g().battle!.acted, hasCondition(vif('e'), 'assourdi')]).toEqual([0, false, false]);
  });

  it('sans prix au Talent, elle garde le Momentum (LDB 10 l.677)', () => {
    auTour([porte(SANS_PRIX)]);
    incanter();
    expect([elanDe(vif('w')), g().battle!.acted]).toEqual([1, false]);
  });

  it('puis aucun autre Test de magie ce Turn, Focalisation comprise ; ni l’offre, ni le geste ; le Turn suivant les rouvre', () => {
    auTour([porte(GUERRE)], { elan: 2 });
    incanter();
    const clos = { ok: false, reason: { motif: 'magieDuTourClose' } };
    expect([offre('incantation', PUISSANT.id), offre('focalisation', PUISSANT.id), offre(GRATUITE, ASSOURDIR.id)]).toEqual([clos, clos, clos]);
    g().incanterLeSort('w', PUISSANT.id);
    expect(g().battle!.action).toBeNull();
    g().focaliserLeSort('w', PUISSANT.id);
    expect([g().pendingCascade, vif('w').focus]).toEqual([null, undefined]);
    g().incanterEnActionGratuite('w', ASSOURDIR.id);
    expect(g().battle!.action).toBeNull();
    expect(buildAiInput(vif('w'), banc.getState).spells, 'l’IA lit le même verdict').toEqual([]);
    banc.setState({ battle: { ...g().battle!, magieDuTour: undefined } });
    expect(offre('incantation', PUISSANT.id)).toEqual({ ok: true });
  });

  it('un Test de magie déjà fait par l’Action la ferme ; sans Momentum, elle se refuse ; sans le Talent, elle ne s’offre pas', () => {
    auTour([porte(GUERRE)]);
    g().focaliserLeSort('w', PUISSANT.id);
    draineCascade(banc.getState, 40, () => 5);
    expect(offre(GRATUITE, ASSOURDIR.id)).toEqual({ ok: false, reason: { motif: 'magieDuTourClose' } });
    auTour([porte(GUERRE)], { elan: 0 });
    expect(offre(GRATUITE, ASSOURDIR.id)).toEqual({ ok: false, reason: { motif: 'noMomentum' } });
    g().incanterEnActionGratuite('w', ASSOURDIR.id);
    expect(g().battle!.action).toBeNull();
    auTour([]);
    expect(offre(GRATUITE, ASSOURDIR.id)).toBeUndefined();
  });

  it('reste ouverte à qui a déjà pris son Action', () => {
    auTour([porte(GUERRE)]);
    banc.setState({ battle: { ...g().battle!, acted: true } });
    expect([offre(GRATUITE, ASSOURDIR.id)?.ok, offre('incantation', ASSOURDIR.id)?.ok]).toEqual([true, false]);
    incanter();
    expect([hasCondition(vif('e'), 'assourdi'), g().battle!.acted]).toEqual([true, true]);
  });

  it('une Prière reste ouverte après elle : elle n’est pas une incantation', () => {
    auTour([porte(GUERRE)], { spells: [ASSOURDIR.id, MIRACLE.id] });
    incanter();
    expect(offre('incantation', MIRACLE.id)?.reason).not.toEqual({ motif: 'magieDuTourClose' });
  });

  it('l’IA l’incante avant de frapper, et la trace', () => {
    auTour([porte(GUERRE)], { camp: 'ennemis', x: 11, spells: [ECLAIR.id] });
    clearAiTurnLog();
    banc.setState({ battle: { ...g().battle!, order: ['e', 'w'], baseOrder: ['e', 'w'] } });
    jouerLeTourDeLIA(banc, 'e', 'w');
    finirLeSort();
    banc.jusquA((s) => s.pendingCascade !== null);
    const joues = aiTurnLog().filter((r) => r.id === 'w').map((r) => r.action);
    expect(joues[0]).toContain('incantation');
    expect(joues.slice(1).some((a) => a.includes('melee')), joues.join(' | ')).toBe(true);
    expect([elanDe(vif('w')), g().battle!.magieDuTour]).toEqual([0, 'libre']);
  });

  it('l’IA sans Momentum ne la joue pas', () => {
    auTour([porte(GUERRE)], { camp: 'ennemis', x: 11, elan: 0, spells: [ECLAIR.id] });
    clearAiTurnLog();
    jouerLeTourDeLIA(banc, 'e', 'w');
    expect(g().battle!.magieDuTour).not.toBe('libre');
  });
});

describe('les Compétences de Base d’un Sort instinctif (CRB 021 l.744)', () => {
  const FOCALISATION = (spec: string) => ({ id: 'focalisation', spec });
  it('la Langue (Magick) toujours, la Focalisation du seul Domaine d’un Sort appris', () => {
    const sans = pion('s', 'groupe', 1, { skills: [], talents: [porte(INSTINCT)], spells: [] });
    const avec = { ...sans, spells: [ASSOURDIR.id] };
    const cat = g().catalogue;
    expect([possesses(sans, { id: 'langue', spec: 'magick' }, cat), possesses(sans, FOCALISATION('feu'), cat), possesses(avec, FOCALISATION('feu'), cat), possesses(avec, FOCALISATION('mort'), cat)]).toEqual([true, false, true, false]);
    expect(competencesDuTalent(avec, cat)).toEqual([{ id: 'langue', spec: 'magick' }, FOCALISATION('feu')]);
  });
});

describe('se défaire d’un Talent (CRB 021 l.35, l.81, l.348, l.746)', () => {
  const interlude = (talents: object[], over: object = {}) => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), etat: { party: [pion('w', 'groupe', 1, { talents, xp: 500, progression: '5e', career: 'sorcier', careerLevel: 1, ...over })], screen: 'interlude', bank: [] } as never });
  };

  it('le Talent racheté emporte ses Sorts, et eux seuls, contre ses PX', () => {
    interlude([porte(INSTINCT), porte(FOI, 1, 'sigmar')], { spells: [ASSOURDIR.id, PUISSANT.id, 'comete-a-deux-queues'] });
    const offre = buildAdvancementView(g(), vif('w')).aQuitter;
    expect(offre.map((o) => [o.cout, !!o.colere])).toEqual([[100, false], [100, true]]);
    const quitte = garanti(offre[0], 'offre', 'Talent à quitter');
    g().quitterLeTalent('w', { id: INSTINCT.id });
    expect([quitte.cout, vif('w').xp, vif('w').talents.map((x) => x.talentId), vif('w').spells]).toEqual([100, 400, [FOI.id], ['comete-a-deux-queues']]);
    expect(g().pendingCascade, 'aucun dieu délaissé').toBeNull();
  });

  it('un dieu délaissé répond sur la table de sa Colère', () => {
    interlude([porte(FOI, 1, 'sigmar')], { spells: ['comete-a-deux-queues'] });
    g().quitterLeTalent('w', { id: FOI.id, spec: 'sigmar' });
    const p = garanti(g().pendingCascade, 'cascade', 'Colère');
    expect(p.participants[p.cursor].incantationImparfaite?.severity).toBe('colere');
    expect([vif('w').talents, vif('w').spells]).toEqual([[], []]);
  });

  it('l’incompatibilité d’un Talent avec une Compétence ferme l’achat de l’un comme de l’autre', () => {
    interlude([porte(FOI, 1, 'sigmar')], { skills: [] });
    g().acheterLaCompetence('w', { id: 'focalisation', spec: 'feu' });
    expect(vif('w').skills.some((s) => s.id === 'focalisation')).toBe(false);
  });
});
