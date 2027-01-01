/**
 * CE QUE L'ON SAIT ET VOIT PAR UN SORT, joué : percer un voile, lire une personne, trouver un objet, un lieu ou un passage, prévoir l'année, sentir la
 * magie, passer inaperçu, truquer un objet. LDB 47 ; LDB 48 ; VDM 22-27 ; VDM 05 ; VDM 06 ; VDM 07 ; VDM 66 ; CRB 071 ; #6255
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { describe, expect, it } from 'vitest';
import type { Banc } from './banc.testkit';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import {
  erudit,
  lancer,
  loin,
  lu,
  mage,
  ouvrir,
  pion,
  finDuRound,
  jouer,
  mener,
  tourDe,
} from './sortsJoues.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { detourneDe } from '../engine/engagement';
import { apercoit } from '../engine/perception';
import { sansVoix } from '../engine/voix';
import { testValue } from '../engine/skills';
import { stacks } from '../engine/pionsDEtat';
import { tenuSansDefense } from '../engine/porteeDUnTest';
import { semble } from '../engine/trauma';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { refusDAttaquer } from './refusDuTour';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { castTargetSightBlocked } from './combat/deplacement';
import { castTargetBlock, objetsQueViseLeSort } from './combat/incantation';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { jouerLIssueDuTest } from './declenchement';
import { poserLeGroupe } from './marcheDuGroupe';
import { porteMasquee, type Scene, type SceneEntity } from './monde/scene';
import { objetsPerdus } from './objetsAuSol';
import { presencesRevelees } from './revelation';
import { eclairagePourLePorteur, perceivedTiles, yeuxDe } from './visionState';
import { ouvrageDObjet } from './interlude.testkit';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import { purgeClockEffects } from './entretien/horloge';
import { carteEcrite, lieuDuGroupe } from './worldMap';
import { COND } from '../engine/etatsNommes';

const SECONDE_VUE = { characteristics: { initiative: 60 }, talents: [{ talentId: 'seconde-vue', times: 1 }] } as unknown as Partial<Combatant>;
/** Mène `id` en ligne droite jusqu'à la colonne `x`, chaque dé à `de`. */

describe('percer un voile au prix d’un Test', () => {
  it.each([['invisible', 90, 10, true], ['invisible', 10, 90, false], ['leurre', 90, 10, true]] as const)('Lever le voile : qui se cache (%s), Force Mentale %i contre %i : aperçu %s (VDM 27 l.185)', (forme, sienne, autre, voit) => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': sienne } as never }), pion('cache', 'ennemis', 8, { characteristics: { 'force-mentale': autre } as never }), loin()]);
    applyOps(lu(b, 'cache'), [{ op: 'inapercu', forme } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: b.getState().catalogue, label: 'voile', source: { kind: 'sort', id: 'alerte' }, defaultDurationRounds: 5 });
    lancer(b, 'lever-le-voile');
    const vu = () => apercoit(lu(b, 'mage'), lu(b, 'cache'), b.getState().catalogue, 'adversaire');
    expect(vu()).toBe(false);
    deDeCombat(40);
    ouvrirLeTourSuivant(b, 'loin', 'mage');
    lesDesA(40, 40, () => draineCascade(b.getState, 20));
    expect(vu()).toBe(voit);
  });

  it.each([[90, 10, 'plein'], [10, 90, 'noir']] as const)('Lever le voile : l’obscurité magique, Force Mentale %i contre %i : %s (VDM 27 l.185)', (sienne, autre, vu) => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': sienne } as never }), pion('sorcier', 'ennemis', 14, { characteristics: { 'force-mentale': autre } as never }), loin()]);
    lancer(b, 'horreurs-noires', { auteur: 'sorcier', sur: [], centre: { x: 9, y: 5 } });
    lancer(b, 'lever-le-voile');
    const eclaire = () => eclairagePourLePorteur(b.getState() as never, lu(b, 'mage'), lu(b, 'mage').pos!, { x: 9, y: 5 }, b.getState().catalogue);
    expect(eclaire()).toBe('noir');
    deDeCombat(40);
    ouvrirLeTourSuivant(b, 'loin', 'mage');
    lesDesA(40, 40, () => draineCascade(b.getState, 20));
    expect(eclaire()).toBe(vu);
  });

  it('Chevaucher l’obscurité 5e : l’éthéré et le démon voient l’esprit invisible, et lui les voit ; le mortel non (CRB 072 l.37)', () => {
    const cachee = (id: string, plus: object) => pion(id, 'ennemis', 9, { ...plus, activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'inapercu', forme: 'invisible' }] }] } as never);
    const b = ouvrir('5e', [mage(), cachee('spectre', { traits: [{ id: 'ethere' }] }), cachee('demon', { groups: ['demon'] }), cachee('mortel', {}), loin()]);
    lancer(b, 'chevaucher-l-obscurite');
    const esprit = b.getState().battle!.combatants.find((x) => x.summon)!, voit = (de: Combatant, a: Combatant) => apercoit(de, a, b.getState().catalogue, 'adversaire');
    expect(['spectre', 'demon', 'mortel'].map((id) => [voit(lu(b, id), esprit), voit(esprit, lu(b, id))])).toEqual([[true, true], [true, true], [false, false]]);
  });

  it('Mirkride d’Archives III : l’esprit n’atteint d’une attaque que l’éthéré, le démon et l’invisible, et lance ses Sorts sur tous (ADE3 56 l.75)', () => {
    const invisible = { activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'inapercu', forme: 'invisible' }] }] } as never;
    const b = ouvrir('4e', [mage({ spells: ['flechette'] }), pion('spectre', 'ennemis', 7, { traits: [{ id: 'ethere' }] }), pion('demon', 'ennemis', 8, { groups: ['demon'] }), pion('voile', 'ennemis', 9, invisible), pion('mortel', 'ennemis', 10), loin()],
      true, {}, { 'sorcellerie-de-village-ade3': true });
    lancer(b, 'chevaucher-l-obscurite');
    const { battle, catalogue } = b.getState();
    const esprit = battle!.combatants.find((x) => x.summon)!;
    expect(['spectre', 'demon', 'voile', 'mortel'].map((id) => detourneDe(esprit, lu(b, id), battle!.combatants, catalogue))).toEqual([false, false, false, true]);
    expect([refusDAttaquer(esprit, 'all', catalogue), sansVoix(esprit, catalogue), esprit.spells, stacks(lu(b, 'mage'), COND.aTerre, catalogue)]).toEqual([null, null, ['flechette'], 1]);
  });

  it.each([[2, 10], [4, 10], [6, 13]])('Illusion du cœur 5e : qui a la Seconde vue doit battre les %i DR de l’Incantation, et finit en %i (CRB 071 l.527)', (dr, x) => {
    const b = ouvrir('5e', [mage(), pion('voyant', 'ennemis', 16, SECONDE_VUE), loin()]);
    lancer(b, 'illusion', { centre: { x: 10, y: 5 }, dr });
    mener(b, 'voyant', 10, 1);
    expect(lu(b, 'voyant').pos!.x).toBe(x);
  });
});

/** Ce que les sorts ont révélé, entrée par entrée. */
const revelations = (b: Banc) => [...b.getState().journal, ...(b.getState().battle?.log ?? []).map((e) => e.entree)].flatMap((e) => (e.sorte === 'revelation' ? [e] : []));
const reveles = (b: Banc) => revelations(b).map((e) => e.revele);
const passer = (b: Banc, minutes: number) => { b.getState().avancerLeTemps(minutes); draineCascade(b.getState, 20); };
const recharger = (b: Banc) => b.setState((s) => ({ battle: s.battle && JSON.parse(JSON.stringify(s.battle)), party: JSON.parse(JSON.stringify(s.party)) }));

describe('lire une personne', () => {
  const MUTANT = { corruption: 3, mutations: [{ id: 'chair-duveteuse', kind: 'physique' }, { id: 'manie', kind: 'mentale' }] } as unknown as Partial<Combatant>;
  const BETE = { ...MUTANT, groups: ['bete'] } as unknown as Partial<Combatant>;

  it('Yeux de Volans : la Corruption et les mutations du corps de qui est en vue, jamais d’une bête ni d’une plante, encore après un rechargement (VDM 27 l.278)', () => {
    const b = ouvrir('4e', [mage(), pion('mutant', 'ennemis', 8, MUTANT), pion('bete', 'ennemis', 9, BETE), pion('arbre', 'ennemis', 9, { ...MUTANT, groups: ['vegetal'] } as never), pion('sain', 'ennemis', 10), loin()]);
    lancer(b, 'yeux-de-volans');
    const vus = () => presencesRevelees(b.getState()).map(({ id, faits }) => ({ id, faits: faits?.map((f) => ('ids' in f ? f.ids : 'points' in f ? f.points : f.quoi)) }));
    expect(vus()).toEqual([{ id: 'mutant', faits: [3, ['chair-duveteuse']] }]);
    recharger(b);
    expect(vus()).toEqual([{ id: 'mutant', faits: [3, ['chair-duveteuse']] }]);
  });

  it('Connais Ton Ennemi : la cible dit son profil, ses Traits, ses Compétences et ses Talents (AA 40 l.23)', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'ennemis', 7, { traits: [{ id: 'infravision' }], skills: [{ id: 'calme', characteristic: 'force-mentale', advances: 5 }], talents: [{ talentId: 'chanceux', times: 1 }] } as unknown as Partial<Combatant>), loin()]);
    lancer(b, 'connais-ton-ennemi', { sur: ['a'] });
    expect(reveles(b).map((f) => f.quoi).sort()).toEqual(['competences', 'profil', 'talents', 'traits']);
  });
  it.each([[true, []], [false, ['queue']]])('Yeux de Volans : sous une tenue portée (%s), la queue échappe au regard, pas les cornes (VDM 27 l.278)', (portee, vues) => {
    const b = ouvrir('4e', [mage(), pion('mutant', 'ennemis', 8, { corruption: 3, mutations: [{ id: 'queue', kind: 'physique' }, { id: 'cornes-asymetriques', kind: 'physique' }], items: [{ ...itemFromTrappingById('cape', idsDeTest)!, equipped: portee }] } as unknown as Partial<Combatant>), loin()]);
    lancer(b, 'yeux-de-volans');
    expect(presencesRevelees(b.getState()).flatMap(({ faits }) => faits?.flatMap((f) => ('ids' in f ? f.ids : [])))).toEqual([...vues, 'cornes-asymetriques']);
  });

  it.each([[0, 0], [2, 1], [4, 2]])('Dévoiler l’inconnu : à %i DR, %i Trait de la cible (VDM 33 l.120)', (dr, n) => {
    const b = ouvrir('4e', [mage(), pion('a', 'ennemis', 7, { traits: [{ id: 'bestial' }, { id: 'infravision' }, { id: 'nerveux' }] } as unknown as Partial<Combatant>), loin()]);
    lancer(b, 'devoiler-l-inconnu', { sur: ['a'], option: dr, choix: 'corps' });
    const f = reveles(b);
    expect(f.map((x) => x.quoi)).toEqual(['sante', 'attributPhysique', ...(n ? ['traits'] : [])]);
    expect(f.flatMap((x) => (x.quoi === 'traits' ? x.ids : []))).toHaveLength(n);
  });

  it('Dévoiler l’inconnu : l’objet désigné de la cible s’identifie, et à 2 DR il dit son poison (VDM 33 l.120)', () => {
    const objet = (id: string, plus: object = {}) => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, identified: false as const, ...plus });
    const b = ouvrir('4e', [mage(), pion('a', 'ennemis', 7, { items: [objet('dague'), objet('lotus-noir')] }), loin()]);
    lancer(b, 'devoiler-l-inconnu', { sur: ['a'], option: 2, choix: 'objet/lotus-noir' });
    expect(lu(b, 'a').items!.map((i) => i.identified)).toEqual([false, undefined]);
    expect(reveles(b)).toMatchObject([{ quoi: 'danger', dangers: ['poison'] }]);
  });

  it.each([[1, true], [99, false]])('Marionnette de chair : au sort fini, qui réussit son Intuition (dé %i) sait, à son siège, qui le tenait : %s (VDM 52-57)', (de, sait) => {
    const b = ouvrir('4e', [pion('mage', 'ennemis', 5), pion('a', 'groupe', 7, { characteristics: { 'force-mentale': 5, initiative: 60 } as never }), loin()]);
    lancer(b, 'marionnette-de-chair', { sur: ['a'], dr: 6, de: 99 });
    lesDesA(de, de, () => { b.setState((s) => ({ gameTime: s.gameTime + 600 })); purgeClockEffects(b.getState, b.setState); draineCascade(b.getState, 20); });
    expect(revelations(b).map((e) => [e.revele, e.auSiegeDe])).toEqual(sait ? [[{ quoi: 'auteur', nom: 'a', auteur: 'mage' }, 'a']] : []);
  });
});

describe('Haute Magie : voir de loin et percer les pensées', () => {
  const PENSEES = { details: { motivation: 'La gloire' } } as unknown as Partial<Combatant>;
  const mure = { walls: Array.from({ length: 20 }, (_x, y) => ({ x: 6, y, side: 'E', material: { id: 'pierre' } })) } as unknown as Partial<Scene>;
  const voitLaCase = (b: Banc, x: number) => perceivedTiles(b.getState() as never, lu(b, 'mage')).has(`${x},5,0`);

  it.each([[false, ['intention', 'motivation']], [true, ['parole']]] as const)('Protections sacrées, Franchise : qui entre dit sa pensée, sauf l’allié ; sous Masquer l’esprit (%s) il reste muet (HEPG 47 l.214 ; HEPG 37 l.71)', (masque, quoi) => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 14, PENSEES), pion('ami', 'groupe', 13, PENSEES), loin()]);
    if (masque) applyOps(lu(b, 'e'), [{ op: 'inapercu', forme: 'secret' } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: b.getState().catalogue, label: 'masque', source: { kind: 'sort', id: 'masquer-l-esprit' }, defaultDurationRounds: 50 });
    lancer(b, 'protections-sacrees', { centre: { x: 6, y: 5 }, choix: 'franchise' });
    mener(b, 'ami', 6, 40);
    expect(reveles(b)).toEqual([]);
    mener(b, 'e', 7, 40);
    expect([...new Set(reveles(b).map((r) => r.quoi))]).toEqual(quoi);
  });

  it('Protections sacrées, Oubli : l’ennemi perd le souvenir du lanceur, l’allié non (HEPG 47 l.211)', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 14), pion('ami', 'groupe', 13), loin()]);
    lancer(b, 'protections-sacrees', { centre: { x: 6, y: 5 }, choix: 'oubli' });
    mener(b, 'ami', 6, 40);
    mener(b, 'e', 7, 40);
    const oublie = (id: string) => !!lu(b, id).activeEffects?.some((x) => x.passive?.some((o) => o.op === 'detourneDeLAuteur'));
    expect([oublie('e'), oublie('ami')]).toEqual([true, false]);
  });

  it('Divination par les flammes : la zone se voit à travers le mur, l’invisible n’y paraît qu’à 2 DR, un Sort n’y vise qu’à 3 DR (HEPG 45 l.149-155)', () => {
    const vue = (lance: boolean, ...prises: string[]) => {
      const b = ouvrir('5e', [mage({ jauges: { yenlui: { score: 1 } }, activeEffects: [{ label: 'x', bonus: 0, effectId: 'offrande-de-vaul', duration: { scale: 'permanent' } }] } as never), pion('e', 'ennemis', 9), pion('i', 'ennemis', 9, { pos: { x: 9, y: 6 } } as never), loin()], true, mure);
      applyOps(lu(b, 'i'), [{ op: 'inapercu', forme: 'invisible' } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: b.getState().catalogue, label: 'voile', source: { kind: 'sort', id: 'alerte' }, defaultDurationRounds: 50 });
      const avant = voitLaCase(b, 9);
      if (lance) lancer(b, 'divination-par-les-flammes', { centre: { x: 9, y: 5 }, prises });
      return [avant, voitLaCase(b, 9), apercoit(lu(b, 'mage'), lu(b, 'i'), b.getState().catalogue, 'adversaire'), !castTargetSightBlocked(b.getState as never, lu(b, 'mage'), lu(b, 'e'))];
    };
    expect([vue(false), vue(true), vue(true, 'dr-2'), vue(true, 'dr-3')]).toEqual([[false, false, false, false], [false, true, false, false], [false, true, true, false], [false, true, false, true]]);
  });

  it('Œil invisible : le lanceur voit par lui, en transe ; 3 dégâts le détruisent, ou il s’en arrache Surpris (HEPG 42 l.181)', () => {
    const lance = () => {
      const b = ouvrir('5e', [mage({ skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }], characteristics: { intelligence: 40 } } as never), pion('e', 'ennemis', 8), loin()]);
      lancer(b, 'oeil-invisible');
      return b;
    };
    const oeil = (b: Banc) => b.getState().battle!.combatants.find((x) => x.summon && !x.dead && !x.exitReason);
    const b = lance(), o = oeil(b)!, cat = b.getState().catalogue;
    expect([testValue(o, { skill: { id: 'perception' } }, undefined, cat), apercoit(lu(b, 'e'), o, cat, 'adversaire'), tenuSansDefense(lu(b, 'mage'), cat), yeuxDe(b.getState(), lu(b, 'mage'), cat).map((x) => x.id)])
      .toEqual([testValue(lu(b, 'mage'), { skill: { id: 'langue', spec: 'magick' } }, undefined, cat), false, true, [o.id]]);
    lancer(b, 'lame-de-fond', { auteur: 'e', sur: [o.id] });
    expect([oeil(b), tenuSansDefense(lu(b, 'mage'), cat)]).toEqual([undefined, false]);
    const c = lance();
    const yeux = oeil(c)!.id;
    tourDe(c, yeux);
    c.getState().jouerLeGesteOffert(yeux, offresDesGestesOfferts(c.getState(), yeux)[0].id);
    jouer(c);
    expect([oeil(c), tenuSansDefense(lu(c, 'mage'), cat), stacks(lu(c, 'mage'), COND.surpris, cat)]).toEqual([undefined, false, 1]);
  });

  it('Protections sacrées, Surveillance : un Round de concentration montre la zone derrière le mur, ce Round-là (HEPG 47 l.213)', () => {
    const b = ouvrir('5e', [mage(), loin()], true, mure);
    lancer(b, 'protections-sacrees', { centre: { x: 9, y: 5 }, choix: 'surveillance' });
    expect(voitLaCase(b, 9)).toBe(false);
    tourDe(b, 'mage');
    b.getState().jouerLeGesteOffert('mage', offresDesGestesOfferts(b.getState(), 'mage')[0].id);
    jouer(b);
    expect(voitLaCase(b, 9)).toBe(true);
    expect(lu(b, 'mage').activeEffects?.filter((e) => e.passive?.some((o) => o.op === 'regardDepuis')).map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 1 }]);
    finDuRound(b);
    finDuRound(b);
    expect(voitLaCase(b, 9)).toBe(false);
  });
});

describe('trouver un objet', () => {
  const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...plus });
  const decor = (id: string, x: number, flow?: object) => ({ id, kind: 'prop', decor: { id: 'coffre' }, label: id, pos: { x, y: 5 }, ...(flow ? { usable: { actions: [{ id: 'ouvrir', flow }] } } : {}) }) as unknown as SceneEntity;
  const donne = (id: string) => ({ kind: 'effet', effet: { type: 'giveTrapping', objet: { id } } });

  it('Alerte : le coffre dont l’ouverture blesse est dit piégé, un autre non (LDB 47 l.53)', () => {
    const piege = { kind: 'effet', effet: { type: 'zoneBlast', center: { x: 6, y: 5 }, radiusM: 1, damage: 5 } };
    const b = ouvrir('4e', [mage()], false, { entities: [decor('piege', 6, piege), decor('sain', 5, donne('dague'))] });
    const alerte = () => effectiveSpellOf({ spellId: 'alerte' }, lu(b, 'mage'), b.getState().catalogue)!;
    expect(objetsQueViseLeSort(b.getState(), lu(b, 'mage'), lu(b, 'mage'), alerte(), undefined).map((o) => o.uid).sort()).toEqual(['piege', 'sain']);
    for (const uid of ['piege', 'sain']) lancer(b, 'alerte', { objet: uid });
    expect(reveles(b)).toEqual([{ quoi: 'danger', objet: 'piege', dangers: ['piege'] }, { quoi: 'danger', objet: 'sain', dangers: [] }]);
  });

  it('Alerte : un poison et un vivre gâté se disent, une dague saine non (LDB 47 l.53)', () => {
    const b = ouvrir('4e', [mage({ items: [objet('lotus-noir'), objet('ration', { etat: { id: 'gate' } } as never), objet('dague')] })], false);
    for (const uid of ['lotus-noir', 'ration', 'dague']) lancer(b, 'alerte', { objet: uid });
    expect(reveles(b).map((f) => (f.quoi === 'danger' ? f.dangers : f))).toEqual([['poison'], ['gate'], []]);
  });

  it('Bibliothécaire instantané : le livre du coffre et celui du rayon se trouvent, pas la dague ni le livre hors de portée (VDM 27 l.39)', () => {
    const b = ouvrir('4e', [mage({ characteristics: { intelligence: 10, 'force-mentale': 40 } as never }), pion('lettre', 'groupe', 8, { items: [objet('document-legal')] })], false,
      { entities: [decor('biblio', 9, donne('carte')), decor('armes', 9, donne('dague')), decor('loin', 25, donne('carte'))] });
    lancer(b, 'bibliothecaire-instantane-de-meissner');
    const [f] = reveles(b);
    expect(f?.quoi === 'objets' ? f.objets.map((o) => o.chez) : f).toEqual(['biblio', 'lettre']);
    expect(presencesRevelees(b.getState())).toHaveLength(2);
  });

  it('Prémonition : seul un objet qui fut au groupe s’offre, et le sort en dit le cap (VDM 45 l.207)', () => {
    const b = ouvrir('4e', [mage(), pion('voleur', 'ennemis', 12, { items: [objet('dague', { provenance: 'mage' }), objet('hallebarde')] }), loin()]);
    expect(objetsPerdus(b.getState()).map((o) => o.id)).toEqual(['dague']);
    lancer(b, 'premonition', { choix: 'objet/dague' });
    expect(reveles(b)).toEqual([{ quoi: 'direction', nom: 'Dague', cap: 'E' }]);
  });
});

describe('trouver un passage, un lieu', () => {
  const porte = (x: number) => ({ x, y: 5, side: 'E', door: true, secret: { difficulty: 'complexe', face: 'les-deux' } }) as never;
  const masquees = (b: Banc) => b.getState().scene!.walls!.filter((w) => porteMasquee(b.getState().scene!, w)).map((w) => w.x);

  it('Lueur stellaire : la porte dissimulée à 6 m se révèle sans Test, celle à 24 m non, sinon en s’en approchant (VDM 45 l.118)', () => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': 20 } as never })], false, { walls: [porte(11), porte(28)] });
    lancer(b, 'lueur-stellaire');
    expect(masquees(b)).toEqual([28]);
    poserLeGroupe(b.getState, b.setState, { x: 20, y: 5 });
    expect(masquees(b)).toEqual([]);
  });

  const lieu = (id: string, x: number, plus: object = {}) => ({ id, label: id, pos: { x, y: 10 }, scene: { id }, ...plus });
  const zone = (id: string, motif: string, x0: number, x1: number) => ({ id, motif, graine: 1, contour: [{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: 40 }, { x: x0, y: 40 }] });
  const carte = (plus: object = {}) => carteEcrite({
    id: 'carte', label: 'Carte', regions: [], places: [lieu('hameau', 10, { taille: 1 }), lieu('bourg', 20, { taille: 3, ...plus }), lieu('ailleurs', 90, { taille: 4 })],
    routes: [{ id: 'r', a: { id: 'hameau' }, b: { id: 'bourg' }, km: 5, modes: ['pied'] }],
    decor: { poses: [], traces: [], zones: [zone('bois', 'vegetation/sapin', 15, 18), zone('lac', 'eau/lac', 60, 70)] },
  } as never);
  const auHameau = (h: Combatant, coeur: '4e' | '5e' = '4e') => {
    const b = ouvrir(coeur, [h], false);
    b.setState((s) => ({ worldMap: carte(), compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: lieuDeTest('hameau') } } : c)) }));
    return b;
  };

  it.each([[0, 4], [2, 8]])('Configuration du terrain : à %i DR, à %i km, le bois se nomme, ni le lac lointain ni la ville (LDB 48 l.698)', (dr, km) => {
    const b = auHameau(mage());
    lancer(b, 'configuration-du-terrain', { option: dr });
    expect(reveles(b), 'la minute de communion').toEqual([]);
    passer(b, 1);
    expect(reveles(b)).toMatchObject([{ quoi: 'lieux', nature: 'naturels', km, lieux: [{ milieu: 'foret-de-coniferes' }] }]);
  });

  it.each([[0, 6.4, ['foret-de-coniferes']], [1, 12.9, ['foret-de-coniferes']], [4, 12.9, ['foret-de-coniferes']], [5, 19.3, ['foret-de-coniferes']], [18, 25.7, ['foret-de-coniferes', 'lac']]])('Configuration du terrain 5e : à %i DR d’option, à %d km (%o) (CRB 070 l.81-91 ; CRB 071 l.337-341)', (dr, km, milieux) => {
    const b = auHameau(mage(), '5e');
    lancer(b, 'configuration-du-terrain', { option: dr });
    passer(b, dr);
    expect(reveles(b), 'une minute, et une par DR d’option').toEqual([]);
    passer(b, 1);
    expect(reveles(b)).toMatchObject([{ quoi: 'lieux', nature: 'naturels', km, lieux: milieux.map((milieu) => ({ milieu })) }]);
  });

  it('les milieux naturels de la scène où l’on se tient se nomment, le bâti non (LDB 48 l.698)', () => {
    const b = ouvrir('4e', [mage()], false, { milieux: ['foret-de-coniferes', 'ville'] as unknown as Scene['milieux'] });
    lancer(b, 'configuration-du-terrain', { option: 0 });
    passer(b, 1);
    expect(reveles(b)).toMatchObject([{ lieux: [{ milieu: 'foret-de-coniferes' }] }]);
  });

  it.each([[true, 'ailleurs', 'ailleurs'], [true, null, 'hameau'], [false, 'ailleurs', 'hameau']] as const)('Marcher entre les mondes : d’un nexus (%s), les Chemins mènent au nexus choisi (%s), jamais au lieu qui n’en a pas (HEPG 42 l.231)', (surUnNexus, choix, arrivee) => {
    const b = auHameau(mage({ jauges: { yenlui: { score: 1 } } } as never), '5e');
    const nexus = (id: string) => ({ ...b.getState().scene!, id, entities: [], magie: { phenomena: [{ id: 'jonction-tellurique' }] } });
    resetSceneRegistry();
    for (const s of [...(surUnNexus ? [nexus('hameau')] : []), nexus('ailleurs')]) registerScene(s);
    lancer(b, 'marcher-entre-les-mondes', { prises: ['dr-8'], choix: choix ? `nexus/${choix}` : 'rester' });
    expect(lieuDuGroupe(b.getState())?.id).toBe(arrivee);
    expect(b.getState().lieuOuvert).toBe(arrivee === 'ailleurs');
  });

  it('Trouver des lignes de force telluriques : la ligne et la pierre levée se nomment, le grand vortex non (VDM 39 l.263)', () => {
    const b = ouvrir('4e', [mage()], false, { magie: { phenomena: [{ id: 'ligne-de-force-naturelle' }, { id: 'cercle-d-oghams' }, { id: 'grand-vortex' }] } as unknown as Scene['magie'] });
    lancer(b, 'trouver-des-lignes-de-force-telluriques');
    expect(reveles(b)).toMatchObject([{ quoi: 'lieux', nature: 'telluriques', lieux: [{ phenomene: 'ligne-de-force-naturelle' }, { phenomene: 'cercle-d-oghams' }] }]);
  });

  it.each([[50, ['bourg']], [40, [undefined]]])('Écouler le butin : Sociabilité %i, la ville à 5 km se dit, jamais le hameau (DSLF 018 l.33)', (sociabilite, pres) => {
    const b = auHameau(mage({ characteristics: { sociabilite } as never }));
    lancer(b, 'ecouler-le-butin');
    expect(reveles(b)).toMatchObject([{ quoi: 'lieux', nature: 'receleurs', lieux: pres[0] ? [{ pres: pres[0] }] : [] }]);
  });

  it.each([[3, ['bourg']], [5, []]])('Écouler le butin : la Taille %i du sort décide des lieux dits (DSLF 018 l.33)', (taille, pres) => {
    const b = auHameau(mage({ characteristics: { sociabilite: 50 } as never }));
    b.setState(({ catalogue }) => ({ catalogue: { ...catalogue, 'spells.json': catalogue['spells.json'].map((s) => (s.id === 'ecouler-le-butin' ? JSON.parse(JSON.stringify(s).replace('"tailleMin":3', `"tailleMin":${taille}`)) as typeof s : s)) } }));
    lancer(b, 'ecouler-le-butin');
    expect(reveles(b)).toMatchObject([{ lieux: pres.map((lieu) => ({ pres: lieu })) }]);
  });
});

describe('prévoir, faire pousser, déceler', () => {
  const FIN = 1441;
  const vieillir = (b: Banc, minutes: number, de = 50) => lesDesA(de, de, () => { b.setState((s) => ({ gameTime: s.gameTime + minutes })); purgeClockEffects(b.getState, b.setState); draineCascade(b.getState, 20); });
  const auChamp = (h: Combatant) => {
    const b = ouvrir('4e', [h], false);
    const id = 'hameau';
    b.setState((s) => ({ worldMap: carteEcrite({ id: 'carte', label: 'Carte', regions: [], places: [{ id, label: id, pos: { x: 0, y: 0 }, scene: { id } }], routes: [] } as never), compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: lieuDeTest(id) } } : c)) }));
    return b;
  };
  const etats = (b: Banc) => Object.keys(b.getState().etatsPosesDesLieux[lieuDeTest('hameau')] ?? {});
  const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...plus });

  it.each([[50, 'garantie'], [2, 'pourrie']])('Almanach : au terme du jour, le dé %i dit la récolte de l’année « %s », et le ciel (VDM 39 l.17)', (de, etat) => {
    const b = auChamp(mage());
    lancer(b, 'almanach');
    expect(etats(b)).toEqual([]);
    vieillir(b, FIN, de);
    expect([etats(b), reveles(b).map((f) => f.quoi)]).toEqual([[etat], ['aucuneTempete']]);
  });

  it.each([[0, undefined], [2, 7], [4, 365]])('Almanach à %i DR d’option : le temps se consulte toute l’année, sur %s jours (VDM 39 l.17)', (option, jours) => {
    const b = auChamp(mage());
    lancer(b, 'almanach', { option });
    vieillir(b, FIN);
    vieillir(b, 300 * 1440);
    const gestes = offresDesGestesOfferts(b.getState(), 'mage').filter((o) => o.refus === null);
    expect(gestes).toHaveLength(jours ? 1 : 0);
    if (!jours) return;
    b.getState().jouerLeGesteOffert(...(gestes[0].geste.args as Parameters<ReturnType<Banc['getState']>['jouerLeGesteOffert']>));
    draineCascade(b.getState, 20);
    expect(reveles(b).slice(-1)).toEqual([{ quoi: 'aucuneMeteo' }]);
  });

  it('Main verte : la récolte du lieu est garantie un an (HEPG 36 l.41)', () => {
    const b = auChamp(mage());
    lancer(b, 'main-verte');
    expect(etats(b)).toEqual(['garantie']);
  });

  it.each([['nourriciere/ration', 2, undefined], ['rustique/ration', 1, 'conserve']])('Enchanter une plante « %s » : %i au sac, dans l’état %s, magique (HEPG 37 l.25-28)', (choix, qty, etat) => {
    const b = auChamp(mage({ items: [objet('ration', { qty: 1 }), objet('dague')] }));
    lancer(b, 'enchanter-une-plante', { choix });
    const plante = lu(b, 'mage').items!.filter((i) => i.trappingId === 'ration');
    expect([plante.reduce((n, i) => n + (i.qty ?? 1), 0), plante[0].etat?.id, plante[0].enchants?.some((e) => e.addQualities?.includes('magique'))]).toEqual([qty, etat, true]);
  });

  it.each([['elementaire-mineur', false], ['demons-mineurs-profil-generique', true], ['fantome', false]])('Enchanter une plante « réceptacle » : le Rituel la vise ; habitée par « %s », la Détection de démon la dit : %s (HEPG 37 l.13 ; LDB 50 l.23)', (esprit, dit) => {
    const b = auChamp(mage({ items: [objet('ration'), objet('dague')] }));
    const plante = () => lu(b, 'mage').items!.find((i) => i.trappingId === 'ration')!.etat;
    const rituel = entreeDe('spells', 'lier-un-esprit-a-une-pierre-de-pouvoir', b.getState().catalogue)!;
    const offerts = () => objetsQueViseLeSort(b.getState(), lu(b, 'mage'), lu(b, 'mage'), rituel, undefined).map((o) => o.uid);
    expect(offerts()).toEqual([]);
    lancer(b, 'enchanter-une-plante', { choix: 'receptacle/ration' });
    expect(plante()).toEqual({ id: 'receptacle' });
    expect(offerts()).toEqual([lu(b, 'mage').items!.find((i) => i.trappingId === 'ration')!.uid]);
    applyOps(lu(b, 'mage'), [{ op: 'poserLEtatDeLObjet', etat: { id: 'habite' }, esprit: { id: esprit } }], { catalogue: b.getState().catalogue, auteurId: null, idNeuf: b.getState().forgerUnId, label: 'Lier un esprit', objet: offerts()[0] });
    expect(plante()).toEqual({ id: 'habite', esprit });
    lancer(b, 'detection-de-demon');
    expect(reveles(b).slice(-1)).toEqual([{ quoi: 'presences', noms: dit ? ['Vivres, 1 jour'] : [], metres: 40 }]);
  });

  it.each([[[], [true, false]], [['dr-3'], [true, true]]])('Divination par les pierres, options %j : minéraux rares et ithilmar trouvés : %j (HEPG 45 l.169, l.175)', (options, trouves) => {
    const b = auChamp(erudit('divination-par-les-pierres'));
    lancer(b, 'divination-par-les-pierres', { prises: options });
    expect(['mineraux-rares', 'minerai-d-ithilmar'].map((id) => (lu(b, 'mage').items ?? []).some((i) => i.trappingId === id))).toEqual(trouves);
  });

  it('Sagesse de l’acier céleste à +4 DR : l’objet d’ithilmar choisi devient fragile, l’acier ne s’offre pas (HEPG 45 l.215)', () => {
    const b = auChamp(erudit('sagesse-de-l-acier-celeste', { items: [objet('plastron', { qualities: [{ id: 'ithilmar' }] as never }), objet('dague')] }));
    lancer(b, 'sagesse-de-l-acier-celeste', { prises: ['dr-4'], choix: 'objet/plastron' });
    expect(lu(b, 'mage').items!.map((i) => !!i.enchants?.some((e) => e.fragile))).toEqual([true, false]);
  });

  it.each([['réussi', 55, true], ['raté', 56, false]] as const)('Perspicacité arcanique : l’objet désigné dit s’il est magique et s’identifie ; au Test d’Intelligence %s, comment il fut fait (HEPG 47 l.121-125)', (_, de, fabrication) => {
    const b = auChamp(mage({ characteristics: { intelligence: 55, 'force-mentale': 40 } as never, items: [objet('epee', { identified: false, qualities: [{ id: 'magique' }, { id: 'raffine' }] as never })] }));
    lancer(b, 'perspicacite-arcanique', { objet: 'epee', de });
    expect(lu(b, 'mage').items![0].identified).toBeUndefined();
    expect(b.getState().journal).toMatchObject([
      { sorte: 'incantation' }, { sorte: 'donnee', cible: { id: 'epee' } }, { sorte: 'fait', fait: { issue: 'identifiee', magie: true } },
      { sorte: 'dePose' }, ...(fabrication ? [{}] : []),
    ]);
    expect(reveles(b).filter((f) => f.quoi === 'fabrication')).toHaveLength(fabrication ? 1 : 0);
  });

  it.each([['ligne-de-force-naturelle', undefined], ['grand-vortex', 'conditionDeLancement']])('Façon d’âme, au phénomène « %s » : refus %s (HEPG 47 l.228)', (phenomene, motif) => {
    const b = ouvrir('4e', [mage(), pion('spectre', 'ennemis', 6, { traits: [{ id: 'ethere' }] } as never), loin()], true, { magie: { phenomena: [{ id: phenomene }] } as unknown as Scene['magie'] });
    b.setState({ enSceneDepuis: 0 });
    const sort = effectiveSpellOf({ spellId: 'facon-d-ame' }, lu(b, 'mage'), b.getState().catalogue)!;
    expect(castTargetBlock(b.getState, lu(b, 'mage'), sort, lu(b, 'spectre'))?.refus.motif).toBe(motif);
  });

  it('Sentir le métal : le Test de Perception nomme la matière de chaque pièce (ISS 10 l.55)', () => {
    const b = ouvrir('4e', [mage(), pion('ferre', 'ennemis', 8, { items: [{ ...objet('jambieres-d-acier'), equipped: true }, { ...objet('plastron'), equipped: true, qualities: [{ id: 'armure-en-ithilmar' }] as never }, objet('ornements-d-or')] }), loin()]);
    lancer(b, 'sentir-le-metal');
    b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), turn: 0 } }));
    const [offre] = offresDesGestesOfferts(b.getState(), 'mage').filter((o) => o.refus === null);
    lesDesA(1, 1, () => { b.getState().jouerLeGesteOffert(...(offre.geste.args as Parameters<ReturnType<Banc['getState']>['jouerLeGesteOffert']>)); draineCascade(b.getState, 20); });
    expect(reveles(b).flatMap((f) => (f.quoi === 'metal' ? f.objets.map((o) => o.matieres) : []))).toEqual([['ithilmar'], ['acier'], ['or']]);
  });

  it.each([[[], false], [['minerai-d-ithilmar'], false], [['minerai-d-ithilmar', 'mineraux-rares'], true]])('Sagesse de l’acier céleste, les minerais %j au sac : l’ouvrage commence : %s (HEPG 45 l.209)', (minerais, ouvre) => {
    const b = auChamp(mage({ items: minerais.map((id) => objet(id)), ouvrages: [ouvrageDObjet('epee', { atouts: [] })] }));
    lancer(b, 'sagesse-de-l-acier-celeste');
    expect(lu(b, 'mage').ouvrages![0].objet?.sort === 'pris').toBe(ouvre);
  });
});

describe('sentir la magie', () => {
  const VOYANT = (plus: Partial<Combatant> = {}) => mage({ characteristics: { initiative: 60, 'force-mentale': 40 } as never, talents: SECONDE_VUE.talents, ...plus });
  const VUE = 'talents/seconde-vue';
  /** Les êtres que la Seconde vue de `id` peut inspecter. */
  const offerts = (b: Banc, id = 'mage') => offresDesGestesOfferts(b.getState(), id).filter((o) => o.refus === null).map((o) => [o.id, o.geste.args[2]]);
  const inspecter = (b: Banc, cible: string, de: number, geste = VUE, id = 'mage') => {
    b.setState((s) => (s.battle ? { battle: { ...s.battle, ...etatDeTourNeuf(), turn: s.battle.order.indexOf(id) } } : {}));
    lesDesA(de, de, () => { b.getState().jouerLeGesteOffert(id as never, geste as never, cible as never); draineCascade(b.getState, 20); });
  };
  const ensorceler = (b: Banc, id: string, sort: string) => applyOps(lu(b, id), [{ op: 'testMod', amount: -5 } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: b.getState().catalogue, label: sort, source: { kind: 'sort', id: sort }, sourceSpell: { spellId: sort, casterId: 'loin', label: sort }, defaultDurationRounds: 5 } as never);

  it('la Seconde vue s’offre à son porteur seul, sur chaque être en vue, une fois par heure (LDB 46 l.5-15)', () => {
    const b = ouvrir('4e', [VOYANT(), pion('a', 'ennemis', 8), pion('ami', 'groupe', 6), loin()]);
    expect(offerts(b)).toEqual([[VUE, 'a'], [VUE, 'ami'], [VUE, 'loin']]);
    expect(offerts(b, 'ami')).toEqual([]);
    inspecter(b, 'a', 99);
    expect(reveles(b), 'Test raté : rien n’est dit').toEqual([]);
    b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), turn: 0 } }));
    expect(offerts(b)).toEqual([[VUE, 'ami'], [VUE, 'loin']]);
    b.setState((s) => ({ gameTime: s.gameTime + 60 }));
    purgeClockEffects(b.getState, b.setState);
    expect(offerts(b)).toEqual([[VUE, 'a'], [VUE, 'ami'], [VUE, 'loin']]);
  });

  it.each([[30, ['magie']], [1, ['magie', 'sorts']]])('Malédiction du paria : au dé %i, elle dit %j au siège de qui regarde (RM 48 l.347)', (de, champs) => {
    const b = ouvrir('4e', [VOYANT(), pion('a', 'ennemis', 8), loin()]);
    ensorceler(b, 'a', 'malediction-du-paria');
    inspecter(b, 'a', de);
    expect(revelations(b).map((e) => [e.revele.quoi, e.auSiegeDe])).toEqual(champs.map((c) => [c, 'mage']));
    expect(reveles(b)[0]).toMatchObject({ quoi: 'magie', vents: [], sort: true });
  });

  it('hors combat, un PNJ de la scène s’inspecte aussi (LDB 46 l.5-15)', () => {
    const b = ouvrir('4e', [VOYANT()], false, { entities: [{ id: 'garde', kind: 'personnage', creature: { id: 'humain' }, label: 'garde', pos: { x: 6, y: 5 } }] as unknown as SceneEntity[] });
    expect(offerts(b)).toEqual([[VUE, 'garde']]);
    inspecter(b, 'garde', 1);
    expect(reveles(b).map((f) => f.quoi).sort()).toEqual(['magie', 'sorts']);
    expect(b.getState().pnjsHeberges).toEqual([]);
  });

  it.each([[40, { quoi: 'sorcier', oui: true }, 1], [1, { quoi: 'specialisation', domaine: 'feu' }, 2]] as const)('Perception de la magie : au dé %i, le lanceur de Sorts se sent, à 6 DR sa Focalisation (LDB 10 l.913-919)', (de, dernier, n) => {
    const b = ouvrir('4e', [VOYANT({ talents: [{ talentId: 'perception-de-la-magie', times: 1 }] } as unknown as Partial<Combatant>), pion('a', 'ennemis', 8, SORCIER), loin()]);
    inspecter(b, 'a', de, 'talents/perception-de-la-magie');
    expect(reveles(b)).toHaveLength(n);
    expect(reveles(b)[n - 1]).toMatchObject(dernier);
  });
  const SORCIER = { talents: [{ talentId: 'magie-des-arcanes', times: 1, spec: 'feu' }], skills: [{ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 10 }] } as unknown as Partial<Combatant>;

  it('Vision de la Mort : elle sent Shyish, et rien d’un sort de Feu (ISS 14 l.43)', () => {
    const b = ouvrir('4e', [mage(), pion('ami', 'groupe', 6, { characteristics: { initiative: 60, 'force-mentale': 90 } as never }), pion('feu', 'ennemis', 8), pion('mort', 'ennemis', 9), loin()]);
    lancer(b, 'vision-de-la-mort', { sur: ['ami'], choix: 'non' });
    ensorceler(b, 'feu', 'coeurs-ardents');
    ensorceler(b, 'mort', 'caresse-de-laniph');
    for (const c of ['feu', 'mort']) inspecter(b, c, 1, 'spells/vision-de-la-mort', 'ami');
    expect(reveles(b)).toMatchObject([{ quoi: 'magie', vents: [] }, { quoi: 'magie', vents: ['mort'], sort: true }]);
  });
});

describe('passer inaperçu', () => {
  const VOYANT = pion('voyant', 'groupe', 8, { characteristics: { initiative: 60 } as never, talents: SECONDE_VUE.talents });
  it.each(['aura-ordinaire', 'pas-voile'])('%s : la Seconde vue ne trouve rien d’étrange à un sorcier, que l’œil voit toujours (LDB 47 l.340 ; ADE3 56 l.131)', (id) => {
    const lireLeMage = (sort?: string) => {
      const b = ouvrir('4e', [mage(), structuredClone(VOYANT), loin()]);
      if (sort) lancer(b, sort);
      expect(apercoit(lu(b, 'loin'), lu(b, 'mage'), b.getState().catalogue, 'adversaire')).toBe(true);
      const c = lu(b, 'mage');
      applyOps(c, [{ op: 'testMod', amount: 5 } as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: b.getState().catalogue, label: 'x', source: { kind: 'sort', id: 'coeurs-ardents' }, sourceSpell: { spellId: 'coeurs-ardents', casterId: 'mage', label: 'x' }, defaultDurationRounds: 5 } as never);
      b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), turn: 1 } }));
      lesDesA(1, 1, () => { b.getState().jouerLeGesteOffert('voyant' as never, 'talents/seconde-vue' as never, 'mage' as never); draineCascade(b.getState, 20); });
      return reveles(b)[0];
    };
    expect(lireLeMage()).toMatchObject({ quoi: 'magie', vents: ['feu'], sort: true });
    expect(lireLeMage(id)).toEqual({ quoi: 'magie', nom: expect.anything(), vents: [] });
  });

  it.each([['focalisation', true, false], ['focalisation', false, false], ['perception', true, true]] as const)('Aura ordinaire : un Test de %s (réussi : %s) la laisse tenir : %s (LDB 47 l.340)', (skill, reussi, tient) => {
    const b = ouvrir('4e', [mage(), loin()]);
    lancer(b, 'aura-ordinaire');
    expect(semble(lu(b, 'mage'), 'ordinaire', b.getState().catalogue)).toBe(true);
    jouerLIssueDuTest(b.getState, 'mage', { issue: issueDeMarge(reussi ? 1 : -1), de: null, jet: { porteur: 'mage', teste: { skill: { id: skill } } } as never, set: b.setState });
    expect(semble(lu(b, 'mage'), 'ordinaire', b.getState().catalogue)).toBe(tient);
  });

  it('Aspect sublime : les Yeux de Volans ne trouvent plus la mutation, mais toujours la Corruption (EDOC 103 l.27)', () => {
    const b = ouvrir('4e', [mage(), pion('mutant', 'ennemis', 8, { corruption: 2, mutations: [{ id: 'chair-duveteuse', kind: 'physique' }] } as unknown as Partial<Combatant>), loin()]);
    lancer(b, 'yeux-de-volans');
    const vus = () => presencesRevelees(b.getState()).flatMap(({ faits }) => faits?.map((f) => f.quoi));
    expect(vus()).toEqual(['corruption', 'mutations']);
    lancer(b, 'aspect-sublime', { sur: ['mutant'] });
    expect(vus()).toEqual(['corruption']);
  });

  it('Repousser la cruauté : une bête n’attaque plus la marquée, qu’un homme voit telle quelle, jusqu’à ce qu’elle l’attaque (ISS 08 l.57)', () => {
    const bestial = { traits: [{ id: 'bestial' }], groups: ['vivant'] } as unknown as Partial<Combatant>;
    const b = ouvrir('4e', [mage(), pion('marquee', 'groupe', 6, bestial), pion('loup', 'ennemis', 7, bestial), pion('homme', 'ennemis', 8), loin()]);
    lancer(b, 'repousser-la-cruaute', { sur: ['marquee'] });
    const vise = (id: string) => apercoit(lu(b, id), lu(b, 'marquee'), b.getState().catalogue, 'adversaire');
    expect([vise('loup'), vise('homme')]).toEqual([false, true]);
    lancer(b, 'flechette', { auteur: 'marquee', sur: ['loup'] });
    expect([vise('loup'), vise('homme')]).toEqual([true, true]);
  });
});
