/** Le défaut caché d'une rune naine : la première activation le tire, l'horloge et la fin de l'aventure le mènent à terme,
 *  par les gestes du noyau, sur la donnée du catalogue. DPG 33 l.45-60 ; DPG 34 l.167 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resolveMelee, resolveRanged } from '../engine/combat';
import { objetChargeDe } from '../engine/consumables';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { runesALEveil } from '../engine/defautDeRune';
import { makeRNG } from '../engine/dice';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste, itemFromTrappingById, recomputeLoadout } from '../engine/items';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant, HitLocation, ItemInstance, QualityInstance } from '../engine/types';
import { redigerLEntree } from '../hote/journal';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { emitCombatEvent } from './combatEvents';
import { applyAttackResult } from './combatFlow';
import type { BattleState } from './etat';
import type { Possession } from '../engine/possession';
import { payerLaCharge } from './consumableFlow';
import { ficheDuPorteur } from './ficheDuPorteur';
import { emptyScene, type Scene } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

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
  const c = combattantDeTest({ id, kind: 'heros', groups: ['nain'], characteristics: { 'capacite-de-combat': 60 }, pos: { x: 0, y: 0 }, wounds: blessuresDeBase(200), items, loadouts: [{ id: 'main', main }] as Combatant['loadouts'], activeLoadoutId: 'main', ...reste });
  recomputeLoadout(c);
  return c;
};
const ennemi = (items: ItemInstance[] = [], reste: Partial<Combatant> = {}) => combattant('e', items, { kind: 'ennemi', groups: ['peau-verte'], pos: { x: 1, y: 0 }, ...reste });

function auCombat(combatants: Combatant[], auSol?: ItemInstance): Banc {
  const banc = ouvrirLeBanc({ etat: { gameTime: HEURE } });
  const order = combatants.map((c) => c.id);
  const scene: Scene = { ...emptyScene('forge', 12, 4), entities: auSol ? [{ id: 'sol-1', kind: 'prop', pos: { x: 2, y: 0 } } as unknown as Scene['entities'][number]] : [] };
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.kind === 'heros'), journal: [], pendingCascade: null, suspendedCascades: [], objetsAuSol: auSol ? { 'sol-1': [auSol] } : {},
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}
const enJeu = (banc: Banc, id = 'h'): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const porte = (banc: Banc, uid: string, id = 'h'): ItemInstance => enJeu(banc, id).items!.find((i) => i.uid === uid)!;
/** L'état du défaut de chaque rune de `it`. */
const defauts = (it: ItemInstance) => it.qualities.flatMap((q) => (q.rune ? [[q.id, q.rune.defaut]] : []));
const issues = (lignes: readonly EntreeDuJournal[]) => lignes.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'defautDeRune' ? [e] : []));
const dites = (banc: Banc) => issues([...banc.getState().battle!.log, ...banc.getState().journal].map((l) => ('entree' in l ? l.entree : l))).map((e) => String(redigerLEntree(e)));

/** Le coup ou le tir de `a` sur `c`, sa suite jouée ; le dé de défaut rend `de`. */
function attaquer(banc: Banc, a: string, c: string, de: number, location: HitLocation = 'corps', touche = 12): void {
  const [attaquant, cible] = [enJeu(banc, a), enJeu(banc, c)];
  const arme = attaquant.mannedPoste ? attaquant.weapons.find((w) => w.uid === attaquant.mannedPoste!.item!.uid)! : attaquant.weapons[0];
  const res = arme.type === 'distance'
    ? resolveRanged(() => undefined, attaquant, cible, arme, desEnSuite([touche], { ensuite: 50 }), 4, location, undefined, undefined, 2, false, undefined, undefined, false, cat)
    : resolveMelee(attaquant, cible, arme, desEnSuite([touche], { ensuite: 50 }), { defense: 'aucune', location }, cat);
  poserBattleRng(deDeLaPartie(deFixe(de)));
  applyAttackResult(banc.getState, banc.setState, attaquant, cible, arme, res);
  draineEtapes(banc.getState, 50, () => de);
}
const commencer = (banc: Banc, de: number): void => {
  poserBattleRng(deDeLaPartie(deFixe(de)));
  emitCombatEvent('onCombatStart', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, audience: [...banc.getState().battle!.combatants], sink: (entree) => banc.getState().ecrireAuJournal(entree) });
};
/** Un héros dont l'épée porte Découpe au défaut caché et Tranchant sans défaut, après sa première attaque au dé `de`. */
const apresLAttaque = (de: number, reste: Partial<ItemInstance> = {}): Banc => {
  const banc = auCombat([combattant('h', [objet('epee', [latente(DECOUPE), { id: TRANCHANT, rune: { le: 1 } }], reste)]), ennemi()]);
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
  const etat = (it: ItemInstance) => defauts(it)[0][1];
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
    const poste = hydratePoste({ engin: { id: 'baliste' }, side: 'tribord', crewIds: ['h'] }, 'poste', cat);
    const servi = { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, latente(PRECISION)] } };
    const coque = combattantDeTest({ id: 'coque', kind: 'pnj', bodyShape: 'vehicule', crewIds: ['h'], postes: [structuredClone(servi)], pos: { x: 0, y: 2 }, wounds: blessuresDeBase(60) });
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
  it('la fiche tait le défaut caché et dit l’issue révélée ; le journal ne nomme pas la rune d’un objet non identifié (ADE II 04 l.154)', () => {
    const lues = (banc: Banc) => ficheDuPorteur(banc.getState(), 'h')!.possessions[0].runes.map((r) => r.defaut);
    expect(lues(auCombat([combattant('h', [objet('epee', [latente(DECOUPE)])])]))).toEqual([null]);
    expect(lues(apresLAttaque(DISSIPEE))).toEqual(['dissipee', null]);
    expect(dites(apresLAttaque(DISSIPEE, { identified: false }))[0]).toMatch(/^Défaut de rune \(3\), une rune sur /);
  });
});
