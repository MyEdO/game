/** Les auras des runes naines de protection et du Talent Feu de la forge, sur la donnée du catalogue, projetées par le noyau.
 *  DPG 33 l.19 ; DPG 34 l.263-361 ; DPG 21 l.91 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { hasQuality } from '../engine/qualities/dispatch';
import { combatTestPenalty } from '../engine/porteeDUnTest';
import { hasCondition } from '../engine/conditions';
import { testValue, type SujetContextualise } from '../engine/skills';
import type { Combatant, ItemInstance } from '../engine/types';
import { woundsFromHit } from '../engine/woundsCalc';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { emitCombatEvent } from './combatEvents';
import { applySurprise } from './combat/protection';
import { firedWeapon } from './combat/arme';
import { applyZoneCrossings } from './combatPlacement';
import type { BattleState } from './etatDeBataille';
import { poserLeGroupe } from './marcheDuGroupe';
import { type Scene } from './monde/scene';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
/** L'étendard porté (rayon 12 m) ou la relique tenue (6 m) du catalogue, gravé des runes `runes`. */
const grave = (id: string, ...runes: string[]): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: `${id}-${runes.join('-')}`, equipped: true, qualities: runes.map((rune) => ({ id: rune })) });
const corps = (id: string, x: number, group = 'nain', reste: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({ id, camp: 'groupe', pos: { x, y: 0 }, groups: [group], characteristics: { 'capacite-de-combat': 40, 'force-mentale': 40, endurance: 30 }, wounds: blessuresDeBase(30), ...reste });
  recomputeLoadout(c);
  return c;
};
const adverse = (id: string, x: number, group: string, reste: Partial<Combatant> = {}) => corps(id, x, group, { camp: 'ennemis', ...reste });

function auCombat(combatants: Combatant[], auSol?: { objet: ItemInstance; x: number }, catalogue = cat): Banc {
  const banc = ouvrirLeBanc({ catalogue });
  const order = combatants.map((c) => c.id);
  const scene: Scene = { ...emptyScene('forge', 20, 4), entities: auSol ? [{ id: 'sol-1', kind: 'prop', pos: { x: auSol.x, y: 0 } } as unknown as Scene['entities'][number]] : [] };
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [], objetsAuSol: auSol ? { 'sol-1': [{ ...auSol.objet, equipped: false }] } : {},
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(deFixe(5)));
  return banc;
}
const lus = (banc: Banc): readonly Combatant[] => banc.getState().battle!.combatants;
const emettre = (banc: Banc, trigger: 'onCombatStart' | 'onTurnStart') => {
  emitCombatEvent(trigger, { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, audience: [...lus(banc)], sink: () => {} });
  return banc;
};
const avantages = (combatants: Combatant[], auSol?: Parameters<typeof auCombat>[1]) => lus(emettre(auCombat(combatants, auSol), 'onCombatStart')).map((c) => c.advantage);
/** À 2 m la case : le porteur, puis des nains à 6, 12, 14, 24 et 26 m, un humain et un nain adverse à 2 m. */
const ligne = (...items: ItemInstance[]) => [corps('porteur', 0, 'nain', { items }), ...[3, 6, 7, 12, 13].map((x) => corps(`n${x}`, x)), corps('humain', 1, 'humain'), adverse('e', 1, 'nain')];

describe('rayon, bénéficiaires et cumul d’une rune de protection', () => {
  const BATAILLE = 'rune-de-bataille';
  it.each([
    ['une relique : 6 m', [grave('relique', BATAILLE)], [1, 1, 0, 0, 0, 0, 0, 0]],
    ['un étendard : 12 m', [grave('etendard', BATAILLE)], [1, 1, 1, 0, 0, 0, 0, 0]],
    ['trois runes : 3 Avantages', [grave('relique', BATAILLE, BATAILLE, BATAILLE)], [3, 3, 0, 0, 0, 0, 0, 0]],
    ['deux objets du même porteur : le plus fort', [grave('relique', BATAILLE), grave('etendard', BATAILLE, BATAILLE)], [2, 2, 2, 0, 0, 0, 0, 0]],
    ['Stromni sur une relique : 12 m', [grave('relique', 'rune-maitresse-de-stromni-barbe-rousse')], [1, 1, 1, 0, 0, 0, 0, 0]],
    ['Stromni sur un étendard : 24 m', [grave('etendard', 'rune-maitresse-de-stromni-barbe-rousse')], [1, 1, 1, 1, 1, 0, 0, 0]],
    ['deux runes différentes s’ajoutent', [grave('relique', BATAILLE, 'rune-maitresse-de-stromni-barbe-rousse')], [2, 2, 1, 0, 0, 0, 0, 0]],
    ['un objet rangé : rien', [{ ...grave('etendard', BATAILLE), equipped: false }], [0, 0, 0, 0, 0, 0, 0, 0]],
  ])('%s (DPG 34 l.265, l.277, l.355)', (_cas, items, attendu) => {
    expect(avantages(ligne(...items))).toEqual(attendu);
  });
  it('de deux porteurs, chaque allié reçoit de la rune le plus fort à sa portée, non la somme (DPG 33 l.19)', () => {
    const deux = [corps('a', 0, 'nain', { items: [grave('relique', BATAILLE)] }), corps('b', 5, 'nain', { items: [grave('relique', BATAILLE, BATAILLE)] }), corps('entre', 2), corps('presDeA', 0)];
    expect(avantages(deux)).toEqual([1, 2, 2, 1]);
  });
  it('un objet posé au sol émet autour de lui, pour les héros (DPG 34 l.265)', () => {
    expect(avantages([corps('pres', 2), corps('loin', 9), adverse('e', 3, 'nain')], { objet: grave('etendard', BATAILLE), x: 0 })).toEqual([1, 0, 0]);
  });
  it('l’aura d’un porteur hors de combat demeure, et l’aura suit le pas de son porteur', () => {
    expect(avantages([corps('porteur', 0, 'nain', { items: [grave('relique', BATAILLE)], dead: true }), corps('pres', 2)])[1]).toBe(1);
    const banc = auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', 'rune-de-bravoure')] }), corps('n', 9)]);
    const recues = () => lus(banc)[1].passifsProjetes?.length ?? 0;
    const avant = recues();
    lus(banc)[0].pos = { x: 8, y: 0 };
    banc.setState({ battle: { ...banc.getState().battle! } });
    expect([avant, recues()]).toEqual([0, 1]);
  });
});

describe('ce que l’aura prête (DPG 34 l.283-337)', () => {
  const PSYCH: SujetContextualise = { skill: { id: 'calme' }, contexte: 'psych' };
  const DISSIPER: SujetContextualise = { characteristic: 'force-mentale', contexte: 'dissipation' };
  const gains = (rune: string, n: number, sujet: SujetContextualise) => {
    const valeurs = (...runes: string[]) => lus(auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', ...runes)] }), corps('n', 2), corps('humain', 2, 'humain')])).map((c) => testValue(c, sujet, undefined, cat));
    const nus = valeurs();
    return valeurs(...Array.from({ length: n }, () => rune)).map((v, i) => v - nus[i]);
  };
  it('Bravoure : +10 par rune aux Tests de Psychologie, en combat comme hors de lui, à aucun autre (l.283)', () => {
    expect([gains('rune-de-bravoure', 1, PSYCH), gains('rune-de-bravoure', 3, PSYCH), gains('rune-de-bravoure', 3, { skill: { id: 'calme' } })]).toEqual([[10, 10, 0], [30, 30, 0], [0, 0, 0]]);
    const [porteur] = lus(auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', 'rune-de-bravoure')] })]));
    expect(combatTestPenalty(porteur, { skill: { id: 'calme' }, contexte: 'psych' }, cat)).toBe(10);
  });
  it('Bravoure en exploration : le groupe la partage, et la perd quand l’objet s’en va (l.283)', () => {
    const banc = ouvrirLeBanc();
    const party = [corps('porteur', 0, 'nain', { items: [grave('relique', 'rune-de-bravoure')] }), corps('n', 0), corps('humain', 0, 'humain')];
    const psych = () => banc.getState().party.map((c) => testValue(c, PSYCH, undefined, cat));
    banc.setState({ battle: null, scene: emptyScene('forge', 20, 4), partyPos: { x: 1, y: 1 }, party });
    const avec = psych();
    banc.setState({ party: [{ ...party[0], items: [] }, ...banc.getState().party.slice(1)] });
    expect(avec.map((v, i) => v - psych()[i])).toEqual([10, 10, 0]);
  });
  it('Sanctuaire : +10 par rune au Test de Force Mentale pour dissiper, et à lui seul (l.319)', () => {
    expect([gains('rune-de-sanctuaire', 1, DISSIPER), gains('rune-de-sanctuaire', 2, DISSIPER), gains('rune-de-sanctuaire', 2, { characteristic: 'force-mentale' }), gains('rune-de-sanctuaire', 2, { skill: { id: 'langue', spec: 'magick' }, contexte: 'dissipation' })])
      .toEqual([[10, 10, 0], [20, 20, 0], [0, 0, 0], [0, 0, 0]]);
  });
  it('Grimnir : le tir contre un nain de l’aura prend un seul Désavantage, d’un porteur comme de deux ; ni sa mêlée, ni le tir sur un humain (l.343)', () => {
    const grimnir = () => ({ items: [grave('relique', 'rune-maitresse-de-grimnir')] });
    const subis = (porteurs: number, armeId: 'arc' | 'epee', group = 'nain') => {
      const [n, e] = lus(auCombat([corps('n', 0, group), adverse('e', 9, 'peau-verte'), ...[1, 2].slice(0, porteurs).map((x) => corps(`p${x}`, x, 'nain', grimnir()))]));
      const { sources } = attackModifiers(e, n, weaponFromItem(itemFromTrappingById(armeId, idsDeTest)!, 'main'), { kind: armeId === 'arc' ? 'distance' : 'melee' }, cat);
      return sources.map((l) => [l.sens, l.ref?.id]);
    };
    const UN = [['desavantage', 'rune-maitresse-de-grimnir']];
    expect([subis(0, 'arc'), subis(1, 'arc'), subis(2, 'arc'), subis(1, 'epee'), subis(1, 'arc', 'humain')]).toEqual([[], UN, UN, [], []]);
  });
  it('Bannissement du Chaos : l’allié Engagé avec un démon Instable y compte 2 Avantages de plus, avec un mort-vivant non (l.337)', () => {
    const ecart = (group: string, ...runes: string[]) => {
      const banc = auCombat([corps('porteur', 3, 'nain', { items: [grave('relique', ...runes)] }), corps('n', 0), adverse('d', 1, group, { traits: [{ id: 'instable' }] })]);
      const [, n, d] = lus(banc);
      for (const [a, b] of [[n, d], [d, n]]) a.engagedWith = [b.id];
      banc.setState({ battle: { ...banc.getState().battle! } });
      emettreFin(banc);
      return 30 - lus(banc)[2].wounds.current;
    };
    const RUNE = 'rune-maitresse-de-bannissement-du-chaos';
    expect([ecart('demon'), ecart('demon', RUNE), ecart('mort-vivant', RUNE)]).toEqual([0, 2, 0]);
  });
  const emettreFin = (banc: Banc) => emitCombatEvent('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} });
  it('Tuevermine : au début de son Tour, skavens et rats à portée perdent 2 Blessures par rune, sans Endurance ni PA (l.331)', () => {
    const TUEVERMINE = 'rune-de-tuevermine';
    const perdues = (...runes: string[]) => lus(emettre(auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', ...runes)] }), adverse('skaven', 1, 'skaven'), adverse('rat', 3, 'rats'), adverse('loin', 4, 'skaven'), adverse('loup', 2, 'bete')]), 'onTurnStart')).map((c) => 30 - c.wounds.current);
    expect([perdues(TUEVERMINE), perdues(TUEVERMINE, TUEVERMINE)]).toEqual([[0, 2, 2, 0, 0], [0, 4, 4, 0, 0]]);
  });
});

describe.each(['4e', '5e'] as const)('l’entrée dans l’aura d’une relique, à 6 m, cœur %s', (coeur) => {
  const sous = catalogueAvec({}, { regles: {}, coeur });
  const [ALARME, DETECTION, TUEVERMINE] = ['rune-d-alarme', 'rune-de-detection-des-ennemis', 'rune-de-tuevermine'];
  const relique = (rune: string, ...args: (string | undefined)[]): ItemInstance => ({ ...grave('relique'), qualities: args.map((arg) => ({ id: rune, ...(arg ? { arg } : {}) })) });
  /** `id` va de sa case à `x`, pas à pas ; les signaux que le journal en dit. */
  const marche = (banc: Banc, id: string, x: number): number => {
    const c = lus(banc).find((y) => y.id === id)!;
    const depart = { ...c.pos! };
    const sens = Math.sign(x - depart.x);
    const path = Array.from({ length: Math.abs(x - depart.x) }, (_, i) => ({ x: depart.x + sens * (i + 1), y: 0 }));
    const n = banc.getState().battle!.log.length;
    c.pos = path[path.length - 1];
    applyZoneCrossings(banc.getState, banc.setState, c, depart, path);
    return banc.getState().battle!.log.slice(n).filter(({ entree: e }) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'intrusSignale').length;
  };
  const scene = (objet: ItemInstance, intrus: Combatant, ...autres: Combatant[]) => auCombat([corps('porteur', 0, 'nain', { items: [objet] }), intrus, ...autres], undefined, sous);
  it('Alarme : signale l’ennemi qui y entre, une fois ; ni dehors, ni déjà dedans, ni plus petit que Petit (DPG 34 l.271)', () => {
    const banc = scene(relique(ALARME, undefined), adverse('e', 8, 'skaven'));
    expect([marche(banc, 'e', 4), marche(banc, 'e', 1), marche(banc, 'e', 2), marche(banc, 'e', 6), marche(banc, 'e', 3)]).toEqual([0, 1, 0, 0, 1]);
    const taille = (size: Combatant['size'], ...runes: undefined[]) => marche(scene(relique(ALARME, ...runes), adverse('e', 8, 'rats', { size })), 'e', 1);
    expect([taille('petite', undefined), taille('minuscule', undefined), taille('moyenne', undefined, undefined, undefined)]).toEqual([1, 0, 1]);
    expect(marche(scene(relique(ALARME, undefined), corps('ami', 8)), 'ami', 1)).toBe(0);
  });
  it('Alarme : la zone avance avec son porteur, et traverser suffit (DPG 34 l.271)', () => {
    expect(marche(scene(relique(ALARME, undefined), adverse('e', 8, 'skaven')), 'porteur', 6)).toBe(1);
    expect(marche(scene(relique(ALARME, undefined), adverse('e', 8, 'skaven')), 'porteur', 16)).toBe(1);
  });
  it('Alarme : son bruit effraie une bête nerveuse, la lueur de Détection non (DPG 34 l.271, l.295)', () => {
    const affolee = (objet: ItemInstance) => {
      const banc = scene(objet, adverse('e', 8, 'skaven'), corps('mule', 15, 'bete', { traits: [{ id: 'nerveux' }] }));
      marche(banc, 'e', 1);
      return hasCondition(lus(banc)[2], COND.brise);
    };
    expect([affolee(relique(ALARME, undefined)), affolee(relique(DETECTION, 'skaven'))]).toEqual([true, false]);
  });
  it('Alarme : à deux exemplaires, elle dit sa phrase ; à trois, son graveur l’entend où qu’il soit, vivant (DPG 34 l.271)', () => {
    const jouer = (n: number, mort = false, rune = ALARME) => {
      const objet = { ...grave('relique'), qualities: Array.from({ length: n }, () => ({ id: rune, ...(rune === ALARME ? {} : { arg: 'skaven' }), rune: { par: 'graveur', phrase: 'Aux armes !' } })) };
      const banc = scene(objet, adverse('e', 8, 'skaven'));
      banc.setState((s) => ({ compagnies: [...s.compagnies, { id: 'autre', label: 'Autre', position: null, reserve: [{ heros: corps('graveur', 0, 'nain', { label: 'Graveur', dead: mort }), lieu: null }] }] }));
      marche(banc, 'e', 1);
      return [...banc.getState().battle!.log, ...banc.getState().journal].map((l) => ('entree' in l ? l.entree : l)).flatMap((e) => (e.sorte === 'sansObjet' && 'motif' in e.raison && 'objet' in e.raison ? [[e.raison.motif, e.nom, e.raison.phrase]] : []));
    };
    const PHRASE = 'Aux armes !';
    const [muette, dite, entendue] = [['intrusSignale', 'Combattant de test', undefined], ['intrusSignale', 'Combattant de test', PHRASE], ['graveurPrevenu', 'Graveur', PHRASE]];
    expect([jouer(1), jouer(2), jouer(3), jouer(3, true), jouer(3, false, DETECTION)]).toEqual([[muette], [dite], [dite, entendue], [dite], [muette]]);
  });
  it('Détection : ne signale que les peuples décrits, un par rune, de toute Taille (DPG 34 l.295)', () => {
    const signale = (group: string, ...args: string[]) => marche(scene(relique(DETECTION, ...args), adverse('e', 8, group, { size: 'minuscule' })), 'e', 1);
    expect([signale('skaven', 'skaven'), signale('peau-verte', 'skaven'), signale('peau-verte', 'skaven', 'peau-verte'), signale('demon', 'skaven', 'peau-verte', 'demon')]).toEqual([1, 0, 1, 1]);
  });
  it.each([['Alarme', relique(ALARME, undefined)], ['Détection', relique(DETECTION, 'skaven')]])('%s : un rôdeur déjà dans la zone ne surprend personne, au-delà si (DPG 34 l.271, l.295)', (_nom, objet) => {
    const surpris = (x: number) => {
      const banc = scene(objet, adverse('e', x, 'skaven', { characteristics: { agilite: 90 } as Combatant['characteristics'] }));
      applySurprise(banc.getState, banc.setState, 'groupe');
      return !!banc.getState().pendingCascade || hasCondition(lus(banc)[0], COND.surpris);
    };
    expect([surpris(2), surpris(9)]).toEqual([false, true]);
  });
  describe('Découverte (DPG 34 l.289)', () => {
    const DECOUVERTE = 'rune-de-decouverte';
    const objet = (id: string, reste: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, ...reste });
    const signes = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'intrusSignale' ? [[e.nom, e.raison.objet]] : []));
    const DE = (...noms: string[]) => noms.map((nom) => [nom, 'Rune de Découverte']);
    /** Ce que la rune dit quand l'ennemi, porteur de `items`, va de 16 m à la case `x`. */
    const combat = (matieres: string[], items: ItemInstance[], x = 1, qui = 'e') => {
      const banc = scene(relique(DECOUVERTE, ...matieres), adverse('e', 8, 'humain', { items }), corps('ami', 9, 'nain', { items: [objet('or-plat-decoratif')] }));
      marche(banc, qui, x);
      return signes(banc.getState().battle!.log.map((l) => l.entree));
    };
    it('luit quand le métal ou la gemme de l’artisan entre dans l’aura, un choix par rune ; ni une autre matière, ni en deçà', () => {
      expect([combat(['or'], [objet('or-plat-decoratif')]), combat(['or'], [objet('chope-en-etain')]), combat(['or'], [objet('or-plat-decoratif')], 5)]).toEqual([DE('Or'), [], []]);
      expect(combat(['etain', 'jade', 'or'], [objet('chope-en-etain'), objet('amulette-de-jade')])).toEqual(DE('Étain', 'Jade'));
    });
    it('l’objet de métal sans autre matière est d’acier ; l’alliage d’une Qualité et les pièces d’une bourse nomment la leur', () => {
      const forge = objet('epee'), harnois = objet('plastron', { qualities: [{ id: 'armure-en-gromril' }] }), bourse = objet('bourse', { money: { gold: 1, silver: 0, brass: 2 } });
      expect([combat(['acier', 'gromril'], [forge]), combat(['acier', 'gromril'], [harnois]), combat(['or', 'argent', 'laiton'], [bourse])]).toEqual([DE('Acier'), DE('Gromril'), DE('Or', 'Laiton')]);
    });
    it('ce que porte son propre camp ne la fait pas luire', () => {
      expect([combat(['or'], [], 1, 'ami'), combat(['or'], [objet('or-plat-decoratif')], 7, 'porteur')]).toEqual([[], DE('Or')]);
    });
    it('n’alerte pas d’une embuscade : elle signale la matière, non qui la porte', () => {
      const banc = scene(relique(DECOUVERTE, 'or'), adverse('e', 2, 'skaven', { items: [objet('or-plat-decoratif')], characteristics: { agilite: 90 } as Combatant['characteristics'] }));
      applySurprise(banc.getState, banc.setState, 'groupe');
      expect(!!banc.getState().pendingCascade || hasCondition(lus(banc)[0], COND.surpris)).toBe(true);
    });
    /** Le groupe entre dans une scène où gît `chose` à 16 m, puis marche jusqu'à elle, repart, et y revient. */
    const exploration = (matiere: string, chose: Partial<Scene['entities'][number]>, auSol: ItemInstance[] = []) => {
      const banc = ouvrirLeBanc({ catalogue: sous, etat: { party: [corps('porteur', 0, 'nain', { items: [relique(DECOUVERTE, matiere)] })] } });
      const lieu = emptyScene('mine', 20, 4);
      banc.actions.lancerLaScene({ ...lieu, entities: [{ id: 'chose', kind: 'prop', pos: { x: 8, y: 0 }, ...chose } as unknown as Scene['entities'][number]] });
      banc.setState({ partyPos: { x: 0, y: 0 }, objetsAuSol: auSol.length ? { chose: auSol } : {} });
      return [4, 6, 7, 0, 6].map((x) => {
        const n = banc.getState().journal.length;
        poserLeGroupe(banc.getState, banc.setState, { x, y: 0 });
        return signes(banc.getState().journal.slice(n)).map(([nom]) => nom);
      });
    };
    it('en exploration, luit à l’approche d’un décor ou d’un objet au sol, à chaque entrée', () => {
      const [decor, sol, autre] = [exploration('malepierre', { decor: { id: 'bloc-de-malepierre' } } as never), exploration('or', { decor: { id: 'butin-recele' } } as never, [objet('or-plat-decoratif')]), exploration('or', { decor: { id: 'bloc-de-malepierre' } } as never)];
      expect([decor, sol, autre]).toEqual([[[], ['Malepierre'], [], [], ['Malepierre']], [[], ['Or'], [], [], ['Or']], [[], [], [], [], []]]);
    });
    it('à l’arrivée dans une scène, dit ce qui est déjà à portée', () => {
      const arrivee = (x: number) => {
        const banc = ouvrirLeBanc({ catalogue: sous, etat: { party: [corps('porteur', 0, 'nain', { items: [relique(DECOUVERTE, 'malepierre')] })] } });
        const lieu = emptyScene('mine', 20, 4);
        banc.actions.lancerLaScene({ ...lieu, entities: [{ id: 'depart', kind: 'heroStart', pos: { x: 0, y: 0 } }, { id: 'chose', kind: 'prop', pos: { x, y: 0 }, decor: { id: 'bloc-de-malepierre' } }] as unknown as Scene['entities'] });
        return signes(banc.getState().journal);
      };
      expect([arrivee(2), arrivee(9)]).toEqual([DE('Malepierre'), []]);
    });
  });
  it('Tuevermine : 2 Blessures par rune au skaven qui entre, ou que l’aura rejoint, une fois par déplacement (DPG 34 l.331)', () => {
    const perdues = (n: number, id: string, x: number, group = 'skaven') => {
      const banc = scene(relique(TUEVERMINE, ...Array.from({ length: n }, () => undefined)), adverse('e', 8, group));
      marche(banc, id, x);
      return 30 - lus(banc)[1].wounds.current;
    };
    expect([perdues(1, 'e', 1), perdues(3, 'e', 1), perdues(2, 'porteur', 6), perdues(1, 'e', 4), perdues(1, 'e', 1, 'bete')]).toEqual([2, 6, 4, 0, 0]);
  });
});

describe('Feu de la forge (DPG 21 l.91)', () => {
  it('Engagé, l’arme de mêlée du porteur et de ses alliés à son Bonus de Force Mentale en mètres devient Perforante', () => {
    const arme = (id: string): Partial<Combatant> => ({ items: [{ ...itemFromTrappingById(id, idsDeTest)!, uid: id }], loadouts: [{ id: 'main', main: id }] as Combatant['loadouts'], activeLoadoutId: 'main', skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }] as Combatant['skills'] });
    const perforantes = (engage: boolean, talents: Combatant['talents'] = [{ talentId: 'feu-de-la-forge', times: 1 }]) => {
      const banc = auCombat([corps('porteur', 0, 'nain', { ...arme('epee'), talents }), corps('n4', 2, 'humain', arme('epee')), corps('n6', 3, 'nain', arme('epee')), corps('archer', 1, 'nain', arme('arc')), adverse('e', 1, 'peau-verte', arme('epee'))]);
      const c = [...lus(banc)];
      if (engage) for (const [a, b] of [[c[0], c[4]], [c[4], c[0]]]) a.engagedWith = [b.id];
      banc.setState({ battle: { ...banc.getState().battle! } });
      return c.map((x, i) => hasQuality(firedWeapon(() => undefined, banc.getState().scene, x, c[i === 4 ? 0 : 4], x.weapons[0].uid, c, undefined, undefined, cat), 'perforante', cat));
    };
    expect([perforantes(true), perforantes(false), perforantes(true, [])]).toEqual([[true, true, false, false, false], [false, false, false, false, false], [false, false, false, false, false]]);
  });
  it.each([['4e', ['justaucorps-de-cuir', 'plastron'], [3, 3]], ['5e', ['plastron-de-cuir'], [2, 1]], ['5e', ['plastron'], [2, 2]]] as const)('cœur %s, %o : l’arme déjà Perforante ignore 1 PA non métallique de plus', (coeur, pieces, comptes) => {
    const sousCoeur = catalogueAvec({}, { regles: {}, coeur });
    const armureComptee = (talents: Combatant['talents']) => {
      const epee: ItemInstance = { ...itemFromTrappingById('epee', idsDeTest)!, uid: 'epee', qualities: [{ id: 'perforante' }] };
      const porteur = corps('porteur', 0, 'nain', { talents, items: [epee], loadouts: [{ id: 'main', main: 'epee' }] as Combatant['loadouts'], activeLoadoutId: 'main', skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }] as Combatant['skills'] });
      const e = adverse('e', 1, 'humain', { items: pieces.map((piece) => ({ ...itemFromTrappingById(piece, idsDeTest)!, uid: piece, qualities: [], pa: 4, equipped: true })) });
      const banc = auCombat([porteur, e]);
      const [a, b] = lus(banc);
      a.engagedWith = ['e']; b.engagedWith = ['porteur'];
      banc.setState({ battle: { ...banc.getState().battle! } });
      const arme = firedWeapon(() => undefined, banc.getState().scene, a, b, 'epee', [a, b], undefined, undefined, sousCoeur);
      return 27 - woundsFromHit(arme, b, 'corps', 30, 0, 1, a, sousCoeur); // 30 de Dégâts, Bonus d’Endurance 3
    };
    expect([armureComptee([]), armureComptee([{ talentId: 'feu-de-la-forge', times: 1 }])]).toEqual(comptes);
  });
});
