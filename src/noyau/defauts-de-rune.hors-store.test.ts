/** Le défaut caché d'une rune naine : la première activation le tire, l'horloge et la fin de l'aventure le mènent à terme,
 *  par les gestes du noyau, sur la donnée du catalogue. DPG 33 l.45-60 ; DPG 34 l.167 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resolveMelee, resolveRanged } from '../engine/toucheResolue';
import { objetChargeDe } from '../engine/consumables';
import { resolveQualities } from '../engine/qualities/dispatch';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { runesALEveil } from '../engine/defautDeRune';
import { makeRNG } from '../engine/dice';
import { deDeLaPartie, deFixe, desEnSuite, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetInconnu } from '../engine/items/objetInconnu.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant, HitLocation, ItemInstance, QualityInstance } from '../engine/types';
import { redigerLEntree } from '../hote/journal';
import { offresDeLActif } from './verbesDeLaBarre';
import { ditParLeGeste, mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { emitCombatEvent } from './combatEvents';
import { activeCombatant } from './combat/arme';
import { applyAttackResult } from './combat/toucheDuCoup';
import type { BattleState } from './etatDeBataille';
import type { Possession } from '../engine/possession';
import { payerLaCharge } from './consumableFlow';
import { ficheDuPorteur } from './ficheDuPorteur';
import { type Scene } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
const [DECOUPE, TRANCHANT, FER, CHANCE, BRAVOURE, PRECISION, RUPTURE] = ['rune-de-decoupe', 'rune-de-tranchant', 'rune-de-fer', 'rune-de-chance', 'rune-de-bravoure', 'rune-de-precision', 'rune-de-rupture-des-sorts'];
const HEURE = 5000;
/** Un jet au milieu de chaque issue de la table. */
const [CONSUMEE, DISSIPEE, EPHEMERE, USURE, CAPRICIEUSE] = [1, 3, 5, 6, 10];

const latente = (id: string): QualityInstance => ({ id, rune: { le: 1, defaut: 'latent' } });
const objet = (id: string, qualites: QualityInstance[], reste: Partial<ItemInstance> = {}): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: true, qualities: [...o.qualities, ...qualites], ...reste };
};
const combattant = (id: string, items: ItemInstance[], reste: Partial<Combatant> = {}): Combatant => {
  const main = items.find((i) => i.kind === 'melee')?.uid;
  const c = combattantDeTest({ id, camp: 'groupe', groups: ['nain'], characteristics: { 'capacite-de-combat': 60 }, pos: { x: 0, y: 0 }, wounds: blessuresDeBase(200), items, loadouts: [{ id: 'main', main }] as Combatant['loadouts'], activeLoadoutId: 'main', ...reste });
  recomputeLoadout(c);
  return c;
};
const ennemi = (items: ItemInstance[] = [], reste: Partial<Combatant> = {}) => combattant('e', items, { camp: 'ennemis', groups: ['peau-verte'], pos: { x: 1, y: 0 }, ...reste });

function auCombat(combatants: Combatant[], auSol?: ItemInstance): Banc {
  const banc = ouvrirLeBanc({ etat: { gameTime: HEURE } });
  const order = combatants.map((c) => c.id);
  const scene: Scene = { ...emptyScene('forge', 12, 4), entities: auSol ? [{ id: 'sol-1', kind: 'prop', pos: { x: 2, y: 0 } } as unknown as Scene['entities'][number]] : [] };
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [], objetsAuSol: auSol ? { 'sol-1': [auSol] } : {},
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}
const enJeu = (banc: Banc, id = 'h'): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const porte = (banc: Banc, uid: string, id = 'h'): ItemInstance => enJeu(banc, id).items!.find((i) => i.uid === uid)!;
/** L'état du défaut de chaque rune de `it`. */
const defauts = (it: ItemInstance) => it.qualities.flatMap((q) => (q.rune ? [[q.id, q.rune.defaut]] : []));
/** Le défaut de la première rune de `it`. */
const etat = (it: ItemInstance) => defauts(it)[0][1];
const issues = (lignes: readonly EntreeDuJournal[]) => lignes.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'defautDeRune' ? [e] : []));
const dites = (banc: Banc) => issues([...banc.getState().battle!.log, ...banc.getState().journal].map((l) => ('entree' in l ? l.entree : l))).map((e) => String(redigerLEntree(e)));

/** Le coup ou le tir de `a` sur `c`, sa suite jouée ; le dé de défaut rend `de`. */
function attaquer(banc: Banc, a: string, c: string, de: number, location: HitLocation = 'corps', touche = 12): void {
  const [attaquant, cible] = [enJeu(banc, a), enJeu(banc, c)];
  const arme = attaquant.mannedPoste ? attaquant.weapons.find((w) => w.uid === attaquant.mannedPoste!.item!.uid)! : attaquant.weapons[0];
  const res = arme.type === 'distance'
    ? resolveRanged(() => undefined, attaquant, cible, arme, desDe(desEnSuite([touche], { ensuite: 50 })), 4, location, undefined, undefined, 2, false, undefined, { deFace: false }, cat)
    : resolveMelee(attaquant, cible, arme, desDe(desEnSuite([touche], { ensuite: 50 })), { defense: 'aucune', location }, cat);
  poserBattleRng(deDeLaPartie(deFixe(de)));
  applyAttackResult(banc.getState, banc.setState, attaquant, cible, arme, res, { suite: { passe: PASSE } });
  draineEtapes(banc.getState, 50, () => de);
}
const commencer = (banc: Banc, de: number): void => {
  poserBattleRng(deDeLaPartie(deFixe(de)));
  emitCombatEvent('onCombatStart', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, audience: [...banc.getState().battle!.combatants], sink: (entree) => banc.getState().ecrireAuJournal(entree) });
};
/** Un héros dont l'épée porte Découpe au défaut caché et Tranchant sans défaut, après sa première attaque au dé `de`. */
const apresLAttaque = (de: number, su: (it: ItemInstance) => ItemInstance = (it) => it): Banc => {
  const banc = auCombat([combattant('h', [su(objet('epee', [latente(DECOUPE), { id: TRANCHANT, rune: { le: 1 } }]))]), ennemi()]);
  attaquer(banc, 'h', 'e', de);
  return banc;
};
/** Le combat fini, l'aventure se clôt. */
const finirLAventure = (banc: Banc): void => {
  banc.setState((s) => ({ battle: null, mode: 'exploration', party: s.party.map((h) => s.battle?.combatants.find((c) => c.id === h.id) ?? h) }));
  banc.actions.ouvrirLInterlude(1);
};
const auRepos = (banc: Banc, uid: string): ItemInstance => banc.getState().party[0].items!.find((i) => i.uid === uid)!;

describe('les issues d’un défaut (DPG 33 l.57-60)', () => {
  it('1 : la rune agit encore une minute, puis l’objet se détruit avec toutes ses runes', () => {
    const banc = apresLAttaque(CONSUMEE);
    expect(defauts(porte(banc, 'epee'))).toEqual([[DECOUPE, 'consumee'], [TRANCHANT, undefined]]);
    expect([porte(banc, 'epee').destroyed, enJeu(banc).weapons[0].uid]).toEqual([undefined, 'epee']);
    banc.actions.avancerLHorloge(1);
    expect([porte(banc, 'epee').destroyed, defauts(porte(banc, 'epee')), enJeu(banc).weapons.some((w) => w.uid === 'epee')]).toEqual([true, [], false]);
    expect(dites(banc)).toEqual([
      expect.stringMatching(/^Défaut de rune \(1\), Rune de découpe sur Épée : /), 'Rune de découpe se consume et détruit Épée avec toutes ses runes.',
    ]);
  });
  it.each([2, 3])('%i : la rune seule s’éteint après une minute', (de) => {
    const banc = apresLAttaque(de);
    expect(defauts(porte(banc, 'epee'))).toEqual([[DECOUPE, 'dissipee'], [TRANCHANT, undefined]]);
    banc.actions.avancerLHorloge(1);
    expect([porte(banc, 'epee').destroyed, defauts(porte(banc, 'epee'))]).toEqual([undefined, [[TRANCHANT, undefined]]]);
    expect(dites(banc)[1]).toBe('Rune de découpe s’éteint sur Épée.');
  });
  it.each([4, 5])('%i : la rune ne passe pas la fin de l’aventure', (de) => {
    const banc = apresLAttaque(de);
    banc.actions.avancerLHorloge(1);
    expect(defauts(porte(banc, 'epee'))).toEqual([[DECOUPE, 'ephemere'], [TRANCHANT, undefined]]);
    finirLAventure(banc);
    expect(defauts(auRepos(banc, 'epee'))).toEqual([[TRANCHANT, undefined]]);
  });
  it.each([6, 8])('%i : 1 Dégât tout de suite, puis un à chaque aventure, à un objet Incassable comme aux autres', (de) => {
    for (const qualites of [[], [{ id: 'incassable' }]]) {
      const banc = auCombat([combattant('h', [objet('epee', [...qualites, latente(DECOUPE)])]), ennemi()]);
      attaquer(banc, 'h', 'e', de);
      expect([defauts(porte(banc, 'epee')), porte(banc, 'epee').damageTaken]).toEqual([[[DECOUPE, 'usure']], 1]);
      attaquer(banc, 'h', 'e', de);
      expect(porte(banc, 'epee').damageTaken).toBe(1);
      finirLAventure(banc);
      expect(auRepos(banc, 'epee').damageTaken).toBe(2);
    }
  });
  it('6-8 : le Gromril s’use quand même, ses PA tombent au premier Emplacement protégé (DPG 34 l.167)', () => {
    const banc = auCombat([combattant('h', [objet('plastron-en-gromril', [latente(FER), { id: 'rune-maitresse-de-gromril', rune: {} }])]), ennemi([objet('epee', [])])]);
    attaquer(banc, 'e', 'h', USURE);
    const [loc] = porte(banc, 'plastron-en-gromril').locs!;
    expect(porte(banc, 'plastron-en-gromril').usure).toEqual({ [loc]: 1 });
  });
  it('6-8 : un objet sans arme ni armure s’abîme, et se détruit au Dégât suivant (maison)', () => {
    const banc = auCombat([combattant('h', [objet('amulette', [latente(CHANCE)])]), ennemi()]);
    commencer(banc, USURE);
    expect([porte(banc, 'amulette').damageTaken, porte(banc, 'amulette').destroyed]).toEqual([1, undefined]);
    finirLAventure(banc);
    expect(auRepos(banc, 'amulette').destroyed).toBe(true);
  });
  it.each([9, 10])('%i : la rune se dit capricieuse et demeure', (de) => {
    const banc = apresLAttaque(de);
    banc.actions.avancerLHorloge(1);
    finirLAventure(banc);
    expect([defauts(auRepos(banc, 'epee')), auRepos(banc, 'epee').damageTaken]).toEqual([[[DECOUPE, 'capricieuse'], [TRANCHANT, undefined]], undefined]);
  });
});

describe('la première activation, par genre de rune (DPG 33 l.51)', () => {
  it('arme : la première attaque, touchée ou non ; ni l’ouverture du combat, ni un coup reçu', () => {
    const banc = auCombat([combattant('h', [objet('epee', [latente(DECOUPE)])]), ennemi([objet('epee', [])])]);
    commencer(banc, CAPRICIEUSE);
    attaquer(banc, 'e', 'h', CAPRICIEUSE);
    expect(etat(porte(banc, 'epee'))).toBe('latent');
    attaquer(banc, 'h', 'e', CAPRICIEUSE, 'corps', 95);
    expect(etat(porte(banc, 'epee'))).toBe('capricieuse');
  });
  it('armure : le premier coup à un Emplacement qu’elle couvre ; ni l’ouverture, ni un coup ailleurs', () => {
    const banc = auCombat([combattant('h', [objet('plastron-en-gromril', [latente(FER)])]), ennemi([objet('epee', [])])]);
    commencer(banc, CAPRICIEUSE);
    attaquer(banc, 'e', 'h', CAPRICIEUSE, 'jambeG');
    expect(etat(porte(banc, 'plastron-en-gromril'))).toBe('latent');
    attaquer(banc, 'e', 'h', CAPRICIEUSE);
    expect(etat(porte(banc, 'plastron-en-gromril'))).toBe('capricieuse');
  });
  it('engin : le premier tir de la pièce servie ; le poste de la coque garde l’état', () => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'poste', cat), crewIds: ['h'] };
    const servi = { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, latente(PRECISION)] } };
    const coque = combattantDeTest({ id: 'coque', camp: 'neutre', bodyShape: 'vehicule', crewIds: ['h'], postes: [structuredClone(servi)], pos: { x: 0, y: 2 }, wounds: blessuresDeBase(60) });
    const banc = auCombat([combattant('h', [], { mannedPoste: servi }), ennemi([], { pos: { x: 4, y: 0 } }), coque]);
    commencer(banc, CAPRICIEUSE);
    expect(etat(enJeu(banc).mannedPoste!.item)).toBe('latent');
    attaquer(banc, 'h', 'e', EPHEMERE);
    expect([etat(enJeu(banc).mannedPoste!.item), etat(enJeu(banc, 'coque').postes![0].item)]).toEqual(['ephemere', 'ephemere']);
  });
  it('passive : le début du premier combat où l’objet est porté ; rangé, rien', () => {
    const banc = auCombat([combattant('h', [objet('amulette', [latente(CHANCE)]), objet('relique', [latente(BRAVOURE)], { equipped: false })]), ennemi()]);
    commencer(banc, CAPRICIEUSE);
    expect([etat(porte(banc, 'amulette')), etat(porte(banc, 'relique'))]).toEqual(['capricieuse', 'latent']);
  });
  it('une rune qu’une plus ancienne endort ne révèle rien ; réveillée, sa première attaque la révèle (DPG 33 l.37)', () => {
    const banc = auCombat([combattant('h', [objet('epee', [latente(DECOUPE)]), objet('dague', [{ id: DECOUPE }], { equipped: false })]), ennemi()]);
    attaquer(banc, 'h', 'e', CAPRICIEUSE);
    expect(porte(banc, 'epee').qualities.find((q) => q.id === DECOUPE)!.rune).toMatchObject({ defaut: 'latent', dort: { motif: 'orgueil' } });
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'h' ? { ...c, items: c.items!.filter((i) => i.uid !== 'dague') } : c)) }, party: s.party.map((c) => ({ ...c, items: c.items!.filter((i) => i.uid !== 'dague') })) }));
    attaquer(banc, 'h', 'e', CAPRICIEUSE);
    expect(etat(porte(banc, 'epee'))).toBe('capricieuse');
  });
  it('à usage : le premier usage, d’un seul exemplaire ; l’ouverture du combat ne le révèle pas', () => {
    const banc = auCombat([combattant('h', [objet('amulette', [latente(RUPTURE), latente(RUPTURE)])]), ennemi()]);
    commencer(banc, CAPRICIEUSE);
    expect(defauts(porte(banc, 'amulette'))).toEqual([[RUPTURE, 'latent'], [RUPTURE, 'latent']]);
    const user = () => payerLaCharge(banc.getState, banc.setState, enJeu(banc), objetChargeDe(enJeu(banc), 'imposeLeDe', () => undefined, banc.getState().gameTime, cat)!);
    expect(issues(user()).map((e) => redigerLEntree(e))).toEqual([expect.stringMatching(/Rune de Rupture des Sorts sur Amulette/)]);
    expect(defauts(porte(banc, 'amulette'))).toEqual([[RUPTURE, 'capricieuse'], [RUPTURE, 'latent']]);
  });
});

describe('le MJ à la table jette le dé du défaut (DPG 33 l.51)', () => {
  const des = (banc: Banc) => (banc.getState().pendingCascade?.participants ?? []).filter((e) => e.kind === 'defautDeRune');
  it('une étape par rune ; rien ne s’écrit avant le dé, puis chaque issue s’écrit et se dit une fois', () => {
    const banc = auCombat([combattant('h', [objet('amulette', [latente(CHANCE), latente(BRAVOURE)])]), ennemi()]);
    mettreLeMJ(banc);
    commencer(banc, CONSUMEE);
    expect(des(banc).map((e) => [e.worldOwner, e.de?.auMJ])).toEqual([[true, true], [true, true]]);
    expect([defauts(porte(banc, 'amulette')), dites(banc)]).toEqual([[[CHANCE, 'latent'], [BRAVOURE, 'latent']], []]);
    draineEtapes(banc.getState, 50, () => CAPRICIEUSE);
    expect(defauts(porte(banc, 'amulette'))).toEqual([[CHANCE, 'capricieuse'], [BRAVOURE, 'capricieuse']]);
    expect(dites(banc)).toHaveLength(2);
  });
  it('la pièce servie : l’issue s’écrit au poste de la coque, la rune révélée agit jusqu’au bout de l’Action', () => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'poste', cat), crewIds: ['h'] };
    const servi = { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, latente(PRECISION)] } };
    const coque = combattantDeTest({ id: 'coque', camp: 'neutre', bodyShape: 'vehicule', crewIds: ['h'], postes: [structuredClone(servi)], pos: { x: 0, y: 2 }, wounds: blessuresDeBase(60) });
    const banc = auCombat([combattant('h', [], { mannedPoste: servi }), ennemi([], { pos: { x: 4, y: 0 } }), coque]);
    mettreLeMJ(banc);
    attaquer(banc, 'h', 'e', CAPRICIEUSE);
    const rune = () => [enJeu(banc).mannedPoste!.item, enJeu(banc, 'coque').postes![0].item].map((it) => it.qualities.find((q) => q.id === PRECISION)!.rune);
    expect(rune()).toEqual([{ le: 1, defaut: 'capricieuse' }, { le: 1, defaut: 'capricieuse' }]);
    expect(dites(banc)).toHaveLength(1);
    banc.actions.terminerLeTour();
    expect(rune()[0]).toMatchObject({ dort: { motif: 'capricieuse' } });
  });
});

describe('où que soit l’objet', () => {
  it('l’ennemi révèle les siennes', () => {
    const banc = auCombat([combattant('h', []), ennemi([objet('epee', [latente(DECOUPE)]), objet('relique', [latente(BRAVOURE)])])]);
    commencer(banc, CAPRICIEUSE);
    attaquer(banc, 'e', 'h', CAPRICIEUSE);
    expect([defauts(porte(banc, 'epee', 'e')), defauts(porte(banc, 'relique', 'e'))]).toEqual([[[DECOUPE, 'capricieuse']], [[BRAVOURE, 'capricieuse']]]);
  });
  it('un étendard planté la révèle à l’ouverture, se consume à l’heure dite, et reste où il est', () => {
    const banc = auCombat([combattant('h', []), ennemi()], objet('etendard', [latente(BRAVOURE)], { equipped: false }));
    const plante = () => banc.getState().objetsAuSol['sol-1'][0];
    const pret = () => enJeu(banc).passifsProjetes?.length ?? 0;
    commencer(banc, CONSUMEE);
    expect([defauts(plante()), pret()]).toEqual([[[BRAVOURE, 'consumee']], 1]);
    banc.actions.avancerLHorloge(1);
    expect([plante().destroyed, defauts(plante()), pret()]).toEqual([true, [], 0]);
  });
  it('une Possession porte l’objet jusqu’à la fin de l’aventure', () => {
    const banc = auCombat([combattant('h', [])]);
    banc.setState({ possessions: [{ uid: 'mule', ownerId: 'h', nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [objet('etendard', [{ id: BRAVOURE, rune: { defaut: 'ephemere' } }, { id: BRAVOURE }], { equipped: false }), objet('amulette', [{ id: CHANCE, rune: { defaut: 'usure' } }], { equipped: false })] } as unknown as Possession] });
    finirLAventure(banc);
    const [etendard, amulette] = banc.getState().possessions[0].items;
    expect([etendard.qualities, amulette.damageTaken]).toEqual([[{ id: BRAVOURE }], 1]);
  });
});

describe('la rune capricieuse (DPG 33 l.60)', () => {
  const capricieuse = (id: string, le = 1): QualityInstance => ({ id, rune: { le, defaut: 'capricieuse' } });
  const agit = (banc: Banc, id = 'h'): boolean => resolveQualities(enJeu(banc, id).weapons[0], cat).some((q) => q.id === DECOUPE);
  const motif = (banc: Banc, uid: string, id = 'h') => porte(banc, uid, id).qualities.find((q) => q.rune)!.rune!.dort?.motif;
  const reveiller = (banc: Banc, uid = 'epee', rune = DECOUPE) => ditParLeGeste(banc, () => banc.actions.reveillerLaRune('h', uid, rune)).refus;
  const arme = (chance: number, epee = [capricieuse(DECOUPE)], e = ennemi()) => auCombat([combattant('h', [objet('epee', epee)], { fortune: chance }), e]);
  const lignesDuJournal = (banc: Banc): string[] => [...banc.getState().battle!.log, ...banc.getState().journal].map((l) => String(redigerLEntree('entree' in l ? l.entree : l)));
  const offerte = (banc: Banc) => offresDeLActif({ active: activeCombatant(banc.getState().battle!)!, battle: banc.getState().battle!, scene: banc.getState().scene, state: banc.getState(), gameTime: HEURE, catalogue: cat }).some((o) => o.def.id === 'reveil-de-rune' && o.gate.ok);

  it('révélée, elle agit jusqu’au bout de l’Action, puis dort ; la fiche et le journal le disent', () => {
    const banc = auCombat([combattant('h', [objet('epee', [latente(DECOUPE)])], { fortune: 1 }), ennemi()]);
    attaquer(banc, 'h', 'e', CAPRICIEUSE);
    expect([etat(porte(banc, 'epee')), agit(banc), offerte(banc)]).toEqual(['capricieuse', true, false]);
    banc.actions.terminerLeTour();
    expect([motif(banc, 'epee'), agit(banc), enJeu(banc).fortune]).toEqual(['capricieuse', false, 1]);
    expect(ficheDuPorteur(banc.getState(), 'h')!.possessions[0].dort!.cause).toBe('Rune capricieuse : 1 point de Chance la réveille jusqu’à la fin du combat.');
    expect(lignesDuJournal(banc)).toContain('La rune s’endort : Épée. Rune capricieuse : 1 point de Chance la réveille jusqu’à la fin du combat.');
  });
  it('à son Tour, 1 point de Chance la réveille jusqu’à la fin du combat, sans Action', () => {
    const banc = arme(2);
    expect([agit(banc), offerte(banc)]).toEqual([false, true]);
    expect(reveiller(banc)).toBeNull();
    expect([agit(banc), enJeu(banc).fortune, banc.getState().battle!.acted, offerte(banc)]).toEqual([true, 1, false, false]);
    expect(lignesDuJournal(banc)).toContain('Rune de découpe se réveille sur Épée.');
    expect(reveiller(banc)).toEqual({ motif: 'runeEveillee' });
    banc.actions.terminerLeTour();
    expect([agit(banc), enJeu(banc).fortune]).toEqual([true, 1]);
    banc.setState((s) => ({ battle: null, mode: 'exploration', party: s.battle!.combatants.filter((c) => c.camp === 'groupe') }));
    expect(auRepos(banc, 'epee').qualities.find((q) => q.id === DECOUPE)!.rune!.dort).toEqual({ motif: 'capricieuse' });
  });
  it('à la pause du premier Round, hors de tout Tour ; à celle du second, non', () => {
    const enPause = (round: number) => {
      const banc = arme(1);
      banc.setState((s) => ({ battle: { ...s.battle!, turn: -1, round }, pendingRoundStart: { round } }));
      return [reveiller(banc) === null, agit(banc)];
    };
    expect([enPause(1), enPause(2)]).toEqual([[true, true], [false, false]]);
  });
  it('sans Chance, elle dort et ne s’offre pas ; hors de son Tour, elle se refuse', () => {
    const pauvre = arme(0);
    expect([reveiller(pauvre), offerte(pauvre), agit(pauvre)]).toEqual([{ motif: 'jetFerme', fermeture: 'sansChance' }, false, false]);
    const attend = arme(1);
    attend.setState((s) => ({ battle: { ...s.battle!, turn: 1 } }));
    expect([reveiller(attend) !== null, agit(attend), enJeu(attend).fortune]).toEqual([true, false, 1]);
  });
  it('chaque exemplaire se paie', () => {
    const banc = arme(2, [capricieuse(DECOUPE), capricieuse(DECOUPE)]);
    const dorment = () => porte(banc, 'epee').qualities.filter((q) => q.rune?.dort).length;
    reveiller(banc);
    expect([dorment(), enJeu(banc).fortune]).toEqual([1, 1]);
    reveiller(banc);
    expect([dorment(), enJeu(banc).fortune]).toEqual([0, 0]);
  });
  it('à usage : 1 point de Chance à chaque usage, après ceux des exemplaires sans défaut ; sans Chance, elle dort', () => {
    const banc = auCombat([combattant('h', [objet('amulette', [capricieuse(RUPTURE), { id: RUPTURE, rune: { le: 1 } }])], { fortune: 1 }), ennemi()]);
    const charge = () => objetChargeDe(enJeu(banc), 'imposeLeDe', () => undefined, banc.getState().gameTime, cat);
    const user = () => { payerLaCharge(banc.getState, banc.setState, enJeu(banc), charge()!); return enJeu(banc).fortune; };
    expect([motif(banc, 'amulette'), user(), user()]).toEqual([undefined, 1, 0]);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'h' ? { ...c, items: [objet('amulette', [capricieuse(RUPTURE)])] } : c)) } }));
    expect([motif(banc, 'amulette'), charge(), reveiller(banc, 'amulette', RUPTURE)]).toEqual(['capricieuse', undefined, { motif: 'runeEveillee' }]);
    expect(ficheDuPorteur(banc.getState(), 'h')!.possessions[0].dort!.cause).toBe('Rune capricieuse : chaque usage coûte 1 point de Chance, et son porteur n’en a plus.');
  });
  it('l’ennemi qui a de la Chance réveille la sienne à l’ouverture, celui qui n’en a pas jamais ; le héros choisit', () => {
    const ouvert = (fortune: number) => {
      const banc = arme(1, undefined, ennemi([{ ...objet('epee', [capricieuse(DECOUPE, 9)]), uid: 'sabre' }], { fortune }));
      commencer(banc, CAPRICIEUSE);
      return [porte(banc, 'sabre', 'e').qualities.find((q) => q.id === DECOUPE)!.rune!.dort?.motif, enJeu(banc, 'e').fortune, motif(banc, 'epee')];
    };
    expect([ouvert(1), ouvert(0)]).toEqual([[undefined, 0, 'capricieuse'], ['capricieuse', 0, 'capricieuse']]);
  });
  it('endormie, elle n’endort pas sa voisine plus récente ; réveillée, si ; celle que l’Orgueil endort ne se réveille pas (DPG 33 l.37)', () => {
    const jeune = ennemi([{ ...objet('epee', [{ id: DECOUPE, rune: { le: 5 } }]), uid: 'sabre' }]);
    const banc = arme(1, undefined, jeune);
    expect([motif(banc, 'epee'), motif(banc, 'sabre', 'e')]).toEqual(['capricieuse', undefined]);
    reveiller(banc);
    expect([motif(banc, 'epee'), motif(banc, 'sabre', 'e')]).toEqual([undefined, 'orgueil']);
    const imitatrice = arme(1, [capricieuse(DECOUPE, 9)], ennemi([{ ...objet('epee', [{ id: DECOUPE, rune: { le: 5 } }]), uid: 'sabre' }]));
    expect([motif(imitatrice, 'epee'), reveiller(imitatrice), enJeu(imitatrice).fortune]).toEqual(['orgueil', { motif: 'runeEveillee' }, 1]);
  });
  it('le chef de pièce réveille celle de l’engin qu’il sert, et la fiche offre le geste sur l’objet', () => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'poste', cat), crewIds: ['h'] };
    const piece = { ...poste.item, qualities: [...poste.item.qualities, capricieuse(PRECISION)] };
    const chef = combattant('h', [], { fortune: 1, mannedPoste: { ...poste, item: piece } });
    const banc = auCombat([chef, ennemi()]);
    const dort = () => enJeu(banc).mannedPoste!.item.qualities.find((q) => q.id === PRECISION)!.rune!.dort?.motif;
    expect([dort(), offerte(banc)]).toEqual(['capricieuse', true]);
    expect([reveiller(banc, piece.uid, PRECISION), dort(), enJeu(banc).fortune]).toEqual([null, undefined, 0]);
    const porteur = arme(1);
    expect(gestesDeLObjet(porteur.getState(), 'h', 'epee')!.reveiller!.choix).toEqual([expect.objectContaining({ geste: { verbe: 'reveillerLaRune', args: ['h', 'epee', DECOUPE] }, refus: null })]);
  });
});

describe('ce que la partie garde et montre', () => {
  it('un seul jet par rune, la sauvegarde rechargée comprise', () => {
    const banc = apresLAttaque(CAPRICIEUSE);
    attaquer(banc, 'h', 'e', CONSUMEE);
    poserBattleRng(makeRNG(1));
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    attaquer(banc, 'h', 'e', CONSUMEE);
    expect(defauts(porte(banc, 'epee'))[0]).toEqual([DECOUPE, 'capricieuse']);
    expect(dites(banc).filter((l) => l.startsWith('Défaut de rune ('))).toHaveLength(1);
    expect(runesALEveil(porte(banc, 'epee'), 'attaque', cat)).toEqual([]);
  });
  it('la fiche tait le défaut caché et dit l’issue révélée ; le journal ne nomme pas la rune d’un objet non identifié (ADE II 21 l.154)', () => {
    const lues = (banc: Banc) => ficheDuPorteur(banc.getState(), 'h')!.possessions[0].runes.map((r) => r.defaut);
    expect(lues(auCombat([combattant('h', [objet('epee', [latente(DECOUPE)])])]))).toEqual([null]);
    expect(lues(apresLAttaque(DISSIPEE))).toEqual(['dissipee', null]);
    expect(dites(apresLAttaque(DISSIPEE, objetInconnu))[0]).toMatch(/^Défaut de rune \(3\), une rune sur /);
  });
});
