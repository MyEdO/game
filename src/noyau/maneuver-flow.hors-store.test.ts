/** Manœuvre de créature jouée par un héros, étape `manoeuvre` de la cascade. LDB 85 l.290, l.318, l.445 */
import { describe, it, expect, beforeEach } from 'vitest';
import { elanDe, poserLElan } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { fenetreDuJeu } from './combatAuto';
import { libelleDuGeste } from './libelles';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import type { Combatant } from '../engine/types';
import type { Pt } from './monde/path';
import { runEnemyAI } from './combat/tourDeLIA';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { avanceEtapeCascade } from './cascade.testkit';
import { garanti } from '../lib/garanti';
import { LIVRE_DU_SOUFFLE, TRAIT_DU_SOUFFLE, TYPES_DE_SOUFFLE } from './betesDeFixture.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { jouerPourLIA } from './piloteDeCascade';

type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
type Trait = NonNullable<Combatant['traits']>[number];
const SOURCE = { book: 'livre-de-test', page: 1 };
const BLESSE = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } } }] as Manoeuvre['effects'];
/** Le Souffle de fixture du testkit des bêtes. */
const SOUFFLE = LIVRE_DU_SOUFFLE['maneuvers.json']![0];
/** Son Trait, Poison d'Indice 7 : 3 Blessures contre BE 4 sans armure. */
const AU_SOUFFLE: Trait = { id: TRAIT_DU_SOUFFLE, value: 7, arg: TYPES_DE_SOUFFLE.poison };
/** Un regard de test : Action, Avantage variable, opposé à l'Initiative. */
const REGARD: Manoeuvre = {
  id: 'regard-de-test', type: 'maneuvers', label: 'Regard de test', kind: 'regard', activation: 'action', coutEnAvantage: 1, modeDAvantage: 'variable',
  stat: 'capacite-de-tir', defense: 'init', ciblage: 'distance', rendu: null, source: SOURCE, stake: 'Enjeu du regard.', stakeForm: 'descripteur', effects: BLESSE,
};
/** Un vomi de test : le Souffle de fixture sous le `kind` et la Difficulté du Vomi. */
const VOMI: Manoeuvre = { ...SOUFFLE, id: 'vomi-de-test', label: 'Vomi de test', kind: 'vomi', difficulty: 'facile', stake: 'Enjeu du vomi.' };
/** Une étreinte de test : Action au Corps à corps, mêlée. */
const ETREINTE: Manoeuvre = {
  id: 'etreinte-de-test', type: 'maneuvers', label: 'Étreinte de test', kind: 'etreinte', activation: 'action', coutEnAvantage: 2,
  stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', rendu: null, source: SOURCE, stake: 'Enjeu de l’étreinte.', stakeForm: 'descripteur', effects: BLESSE,
};
const trait = (m: Manoeuvre) => ({ id: `trait-${m.id}`, type: 'traits', label: m.label, desc: 'Texte.', source: SOURCE, grantsManeuvers: [{ id: m.id }] });
const porte = (m: Manoeuvre): Trait => ({ id: `trait-${m.id}` });
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'maneuvers.json': [...(LIVRE['maneuvers.json'] ?? []), ...LIVRE_DU_SOUFFLE['maneuvers.json']!, REGARD, VOMI, ETREINTE],
  'traits.json': [...(LIVRE['traits.json'] ?? []), ...LIVRE_DU_SOUFFLE['traits.json']!, trait(REGARD), trait(VOMI), trait(ETREINTE)] as never,
  'breath-types.json': [...(LIVRE['breath-types.json'] ?? []), ...LIVRE_DU_SOUFFLE['breath-types.json']!],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 1, agilite: 1, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0, ...p,
  }) as Combatant;
}
/** Le héros `h`, porteur du Trait `t`, à son tour, avec `avantage` ; l'ennemi `e` à deux cases. */
function bataille(t: Trait, avantage: number): void {
  const h = combattant({ id: 'h', pos: { x: 2, y: 2 }, advantage: elanFixe(avantage), traits: [t] });
  const e = combattant({ id: 'e', camp: 'ennemis', pos: { x: 4, y: 2 } });
  banc.setState({
    mode: 'battle', party: [h], scene: emptyScene('manoeuvre'), pendingCascade: null,
    battle: { combatants: [h, e], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
/** Un second ennemi `id` sur `pos`. */
function ennemi(id: string, pos: Pt): void {
  const b = banc.getState().battle!;
  banc.setState({ battle: { ...b, combatants: [...b.combatants, combattant({ id, camp: 'ennemis', pos })], order: [...b.order, id], baseOrder: [...b.order, id] } });
}
const activer = (m: Manoeuvre, cible = 'e') => { banc.getState().armerLAttaque(m.id); cliquerSurLeCombattant(banc.getState, cible); };
/** `h` Exténué, son Avantage reposé à `avantage` : la pose d'un État le fait perdre (LDB 16 l.7). */
const extenuer = (avantage: number) => { poserLEtat(vif('h'), 'extenue', 1, CAT); poserLElan(vif('h'), avantage); };
const etape = (kind: string) => banc.getState().pendingCascade?.participants.find((s) => s.kind === kind);
const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** L'étape courante de la cascade jouée par le kit, son d100 posé à `de`. */
const jeter = (de: number) => avanceEtapeCascade(banc.getState, () => de);

describe('manœuvre de créature d’un héros, étape de la cascade (LDB 85)', () => {
  it('l’activation ouvre le Test de CT de l’attaquant, non opposé, annulable avant le dé ; rien n’est payé', () => {
    bataille(AU_SOUFFLE, 3);
    activer(SOUFFLE);
    expect(etape('manoeuvre')).toMatchObject({
      actorId: 'h', result: null, target: 50, difficulty: 'intermediaire',
      meta: { source: { kind: 'manoeuvre', id: SOUFFLE.id }, attaque: SOUFFLE.id, cible: 'e', avantage: 2 }, annulable: {},
    });
    expect(etape('manoeuvre')!.meta?.opposed, 'le Test de l’attaquant n’est pas opposé').toBeUndefined();
    expect([elanDe(vif('h')), banc.getState().battle!.acted]).toEqual([3, false]);
  });

  it('une manœuvre au Corps à corps : le Test est de CC, CC 60 et l’Avantage que l’activation laisse → cible 70 (LDB 14 l.213)', () => {
    bataille(porte(ETREINTE), 3);
    vif('h').characteristics = { ...CARS, 'capacite-de-combat': 60, 'capacite-de-tir': 20 };
    vif('e').pos = { x: 3, y: 2 };
    activer(ETREINTE);
    expect(etape('manoeuvre')).toMatchObject({ target: 70, meta: { attaque: ETREINTE.id } });
  });

  it('une manœuvre de mêlée hors de contact, à deux ou cinq cases : refusée, rien n’est ouvert ni payé (LDB 85 l.138)', () => {
    for (const x of [4, 7]) {
      bataille(porte(ETREINTE), 3);
      vif('e').pos = { x, y: 2 };
      activer(ETREINTE);
      expect(etape('manoeuvre'), `cible en x = ${x}`).toBeUndefined();
      expect([elanDe(vif('h')), banc.getState().battle!.acted]).toEqual([3, false]);
    }
  });

  it('Vomi : le Test de l’attaquant est Facile (+40), CT 40 et l’Avantage que l’activation laisse → cible 90 (LDB 85 l.445 ; LDB 14 l.213)', () => {
    bataille(porte(VOMI), 3);
    activer(VOMI);
    expect(etape('manoeuvre')).toMatchObject({ difficulty: 'facile', target: 90 });
  });

  it('depuis la barre : la case du Souffle puis le clic ouvrent l’étape (#3642)', () => {
    bataille(AU_SOUFFLE, 3);
    const s = banc.getState();
    const offre = offresDeLActif({ scene: s.scene, active: vif('h'), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s })
      .find((o) => o.args.attackId === SOUFFLE.id)!;
    expect(offre.gate.ok, 'la case du Souffle est fermée').toBe(true);
    banc.jouerLaCase(offre.actionId, offre.args);
    cliquerSurLeCombattant(banc.getState, 'e');
    expect(banc.getState().pendingCascade?.participants.map((p) => p.kind)).toEqual(['manoeuvre']);
  });

  it('Souffle réussi contre une cible qui rate son Esquive : Dégâts posés, 2 Avantages payés, 1 gagné, l’Action reste (LDB 85 l.318 ; LDB 14 l.206)', () => {
    bataille(AU_SOUFFLE, 3);
    activer(SOUFFLE);
    deDeCombat(95);
    jeter(5);
    expect([vif('e').wounds.current, elanDe(vif('h')), banc.getState().battle!.acted, banc.getState().pendingCascade]).toEqual([9, 2, false, null]);
    expect(vif('h').freeAttacksThisTurn?.[SOUFFLE.id]).toBe(1);
  });

  it('défenseur tenu par un humain : sa défense s’ouvre après le Test, perdue, les Dégâts sont posés et le tour reste', () => {
    bataille(AU_SOUFFLE, 3);
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    activer(SOUFFLE);
    jeter(5);
    expect(etape('defenseDeManoeuvre')).toMatchObject({ actorId: 'e', meta: { opposed: { attackerId: 'h' } } });
    expect(vif('e').wounds.current).toBe(12);
    jeter(95);
    expect([vif('e').wounds.current, banc.getState().battle!.order[banc.getState().battle!.turn]]).toEqual([9, 'h']);
  });

  it('orientation : l’attaquant fait face à la cible cliquée, pas à l’ennemi le plus proche', () => {
    bataille(AU_SOUFFLE, 3);
    vif('e').pos = { x: 2, y: 0 };
    ennemi('e2', { x: 3, y: 2 });
    banc.setState({ facing: { h: 'S' } });
    activer(SOUFFLE);
    deDeCombat(95);
    jeter(5);
    expect(banc.getState().facing['h']).toBe('N');
  });

  it('orientation : la cible cliquée tombée avant la résolution, l’attaquant fait face au centre recentré', () => {
    bataille(AU_SOUFFLE, 3);
    vif('e').pos = { x: 2, y: 0 };
    ennemi('d', { x: 2, y: 4 });
    banc.setState({ facing: { h: 'O' } });
    activer(SOUFFLE, 'd');
    vif('d').dead = true;
    deDeCombat(95);
    jeter(5);
    expect(banc.getState().facing['h']).toBe('N');
  });

  it('Regard : l’Avantage se règle avant le dé, de 1 à tout l’Avantage, tout par défaut ; l’Action est prise, l’Avantage du vainqueur gagné (LDB 85 l.290 ; LDB 14 l.206)', () => {
    bataille(porte(REGARD), 5);
    activer(REGARD);
    const id = etape('manoeuvre')!.id;
    expect(etape('manoeuvre')!.meta?.avantage).toBe(5);
    banc.getState().jetRegler('cascade', 'avantage', 99, id);
    expect(etape('manoeuvre')!.meta?.avantage).toBe(5);
    banc.getState().jetRegler('cascade', 'avantage', 0, id);
    expect(etape('manoeuvre')!.meta?.avantage).toBe(1);
    banc.getState().jetRegler('cascade', 'avantage', 2, id);
    deDeCombat(95);
    jeter(5);
    expect([elanDe(vif('h')), banc.getState().battle!.acted, vif('e').wounds.current]).toEqual([4, true, 9]);
  });

  it('le Test de l’attaquant compte l’Avantage que la manœuvre laisse et les États, à l’écran et au dé (LDB 14 l.213 ; LDB 16 l.90)', () => {
    bataille(porte(ETREINTE), 5);
    extenuer(5);
    vif('e').pos = { x: 3, y: 2 };
    activer(ETREINTE);
    const etats = garanti(etape('manoeuvre'), 'manoeuvre', 'étape');
    // CC 40, 3 Avantages restants +30, Exténué −10.
    expect(etats.target).toBe(60);
    banc.getState().jetLancer('cascade', etats.id);
    expect(etape('manoeuvre')?.result?.target).toBe(60);
  });

  it('Regard : la ligne se relit à chaque réglage de l’Avantage dépensé, et le dé la suit (LDB 85 l.290)', () => {
    bataille(porte(REGARD), 3);
    extenuer(3);
    activer(REGARD);
    const id = etape('manoeuvre')!.id;
    const cible = () => etape('manoeuvre')!.target;
    const aux = [1, 2, 3].map((n) => { banc.getState().jetRegler('cascade', 'avantage', n, id); return cible(); });
    expect(aux).toEqual([50, 40, 30]);
    banc.getState().jetRegler('cascade', 'avantage', 1, id);
    banc.getState().jetLancer('cascade', id);
    expect([etape('manoeuvre')!.id, etape('manoeuvre')!.result?.target]).toEqual([id, 50]);
  });

  it('Regard : l’Avantage ne se règle plus après le dé', () => {
    bataille(porte(REGARD), 4);
    activer(REGARD);
    const id = etape('manoeuvre')!.id;
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetRegler('cascade', 'avantage', 1, id);
    expect(etape('manoeuvre')!.meta?.avantage).toBe(4);
  });

  it('Regard : la cible cliquée prend les Dégâts, pas l’ennemi le plus proche', () => {
    bataille(porte(REGARD), 2);
    ennemi('e2', { x: 3, y: 2 });
    activer(REGARD);
    deDeCombat(95);
    jeter(5);
    expect([vif('e').wounds.current, vif('e2').wounds.current]).toEqual([9, 12]);
  });

  it('l’Avantage d’une manœuvre à prix fixe ne se règle pas', () => {
    bataille(AU_SOUFFLE, 3);
    activer(SOUFFLE);
    banc.getState().jetRegler('cascade', 'avantage', 3, etape('manoeuvre')!.id);
    expect(etape('manoeuvre')!.meta?.avantage).toBe(2);
  });

  it('annulée avant le dé : rien n’est payé, l’Action reste', () => {
    bataille(AU_SOUFFLE, 3);
    activer(SOUFFLE);
    banc.getState().jetAnnuler('cascade');
    expect([elanDe(vif('h')), banc.getState().battle!.acted, banc.getState().pendingCascade, vif('e').wounds.current]).toEqual([3, false, null, 12]);
  });

  it('Auto-combat : le héros conduit par l’IA lance son Regard sans fenêtre, par la même étape, tout son Avantage dépensé, celui du vainqueur gagné', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
    bataille(porte(REGARD), 4);
    vif('h').weapons = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;
    vif('e').pos = { x: 3, y: 2 };
    deDeCombat(5);
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((st) => elanDe(st.battle!.combatants.find((c) => c.id === 'h')!) < 4 || st.battle!.turn !== 0);
    banc.abandonner();
    expect([banc.getState().pendingCascade, elanDe(vif('h')), vif('e').wounds.current]).toEqual([null, 1, 9]);
  });
});

describe('se défendre d’une manœuvre opposée à l’Initiative (LDB 85 l.290 ; CRB 115 l.198)', () => {
  const MAGICK = 'langue|magick';
  /** L'ennemi `e` jette son regard sur `h`, aux Compétences `skills`. */
  const regarder = (skills: Combatant['skills']) => {
    bataille(porte(REGARD), 0);
    vif('h').traits = [];
    vif('h').skills = skills;
    vif('e').traits = [porte(REGARD)];
    poserLElan(vif('e'), 2);
    banc.setState({ battle: { ...banc.getState().battle!, turn: 1 } });
    deDeCombat(5);
    jouerPourLIA(banc.getState, 'e', (a) => { a.armerLAttaque(REGARD.id); a.cliquerLaCase({ ...vif('h').pos! }, 'h', { confirm: true }); });
    return garanti(etape('defenseDeManoeuvre'), 'h', 'défense');
  };

  it('un lanceur de sorts choisit entre l’Initiative et sa Langue (Magick)', () => {
    const defense = regarder([{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }]);
    expect([defense.voie, Object.keys(defense.voies ?? {}).length]).toEqual([MAGICK, 2]);
    expect(defense.target).toBe(70);
    const initiative = garanti(Object.keys(defense.voies!).find((v) => v !== MAGICK), 'h', 'voie');
    banc.getState().jetRegler('cascade', 'voie', initiative, defense.id);
    expect(etape('defenseDeManoeuvre')).toMatchObject({ voie: initiative, target: 1 });
    banc.getState().jetRegler('cascade', 'voie', MAGICK, defense.id);
    jeter(1);
    expect(vif('h').wounds.current, 'la Langue (Magick) réussie l’emporte sur le regard').toBe(12);
  });

  it('qui ne lance pas de sorts n’a que l’Initiative', () => {
    const defense = regarder([]);
    expect([defense.voies, defense.target]).toEqual([undefined, 1]);
    jeter(95);
    expect(vif('h').wounds.current).toBe(9);
  });
});

it.each<[string, () => Catalogue, string]>([
  ['au cœur 4e, l’Avantage', () => CAT, 'Avantage dépensé'],
  ['au cœur 5e, le Momentum', () => composer(bibliothequeDe(CAT), { regles: CAT.composition.regles, coeur: '5e' }), 'Élan dépensé'],
])('le réglage de l’élan dépensé d’une manœuvre se nomme dans l’unité du cœur, %s (LDB 85 l.290 ; CRB 037 l.11)', (_nom, cat, attendu) => {
  banc.recomposer(cat());
  bataille(porte(REGARD), 5);
  activer(REGARD);
  const s = banc.getState();
  const depense = fenetreDuJeu(s)?.gestes.find((g) => g.flux === 'cascade' && g.reglage === 'avantage');
  expect(depense && libelleDuGeste(depense, s.catalogue, s)).toBe(attendu);
});
