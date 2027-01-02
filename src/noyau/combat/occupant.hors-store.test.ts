/** L'occupant d'un objet : il tente chaque jour de prendre la main, puis essaie ses Sorts en combat depuis son porteur.
 *  ADE II 21 l.177 ; LDB 46 l.22-32 ; MyEdO/game#738 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { lancerDe } from '../../engine/dispel';
import { aucunDe, deDeLaPartie, desEnSuite } from '../../engine/dice.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { entreeDeDonnee, type EntreeDuJournal } from '../../engine/journal';
import { jetDe } from '../../engine/journal.testkit';
import type { Combatant, ItemInstance } from '../../engine/types';
import { testScene } from '../../scenes/scene.testkit';
import { ditParLeGeste, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { poserBattleRng } from '../battleRng';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { texteRedige } from '../../hote/journal.testkit';
import { humanizeOp } from '../codex/humanize';
import { runCombatHooks } from '../combatHooks';
import type { BattleState } from '../etatDeBataille';
import { chargerSurLeBanc, sauverLeBanc } from '../persistance/save.testkit';

type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
const FARFADET = 'farfadet-captif';
const LUTIN = 'lutin-du-banc';
/** Un autre occupant, d'autres valeurs : le mécanisme est de la donnée. */
const lutin = {
  id: LUTIN, type: 'qualities', label: 'Lutin du banc', polarite: 'defaut', subType: 'particularite', source: { book: 'livre-du-banc', page: 1 }, agit: 'sac',
  effects: [
    { trigger: 'onHorloge', tousLes: { jours: 1 }, on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'empriseDeLOccupant', skill: { id: 'perception' }, value: 30, difficulty: 'intermediaire', heures: 2, spells: 1, bruit: 'un rire' }] } } },
    { trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'sortDeLOccupant', value: 60, parmi: [{ spell: { id: 'ecorce' }, target: 'adversaire' }] }] } } },
  ],
} as unknown as Qualite;
const cat = catalogueAvec({ 'qualities.json': [lutin] }, { regles: SANS_DEROUTE });

const objet = (qualite: string, uid = 'o', champs: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...itemFromTrappingById('dague', idsDeTest, undefined, undefined, cat)!, uid, qualities: [{ id: qualite }], ...champs });
const heros = (items: ItemInstance[]): Combatant => combattantDeTest({ id: 'h', label: 'Porteur', camp: 'groupe', pos: { x: 1, y: 1 }, items, wounds: blessuresDeBase(12) });
const des = (...faces: number[]) => poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));

function enScene(h: Combatant): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { gameTime: MINUTES_PER_DAY + 600 } });
  banc.setState({ party: [h] });
  return banc;
}
const porte = (b: Banc, uid = 'o'): ItemInstance | undefined => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === 'h')!.items!.find((i) => i.uid === uid);
/** Passe un jour, le dé de l'occupant posé à `de`, et rend ce qui s'écrit. */
function unJour(b: Banc, ...faces: number[]): EntreeDuJournal[] {
  const n = b.getState().journal.length;
  des(...faces);
  b.getState().avancerLeTemps(MINUTES_PER_DAY);
  draineCascade(b.getState);
  return b.getState().journal.slice(n);
}

/** Le porteur au combat, un adversaire indemne au contact, un blessé au contact, un blessé plus grave hors de portée du toucher. */
function enCombat(qualite: string, emprise: ItemInstance['emprise'], adversaires: Partial<Combatant>[] = [
  { id: 'indemne', pos: { x: 2, y: 1 }, wounds: blessuresDeBase(10) },
  { id: 'blesse', pos: { x: 1, y: 2 }, wounds: blessuresDeBase(10, 6) },
  { id: 'loin', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(10, 1) },
]): Banc {
  const h = heros([objet(qualite, 'o', { emprise })]);
  const banc = enScene(h);
  const ennemis = adversaires.map((a) => combattantDeTest({ label: a.id!, camp: 'ennemis', ...a }));
  const ids = [h.id, ...ennemis.map((e) => e.id)];
  banc.setState({
    mode: 'battle', scene: testScene(),
    battle: { combatants: [h, ...ennemis], order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}
/** La fin d'un Round, les dés posés, et ce qu'elle dit des Sorts. */
function finDeRound(b: Banc, ...faces: number[]) {
  if (faces.length) des(...faces); else poserBattleRng(deDeLaPartie(aucunDe));
  const lignes: EntreeDuJournal[] = [];
  runCombatHooks('onRoundEnd', { get: b.getState, set: b.setState, battle: b.getState().battle!, sink: (e) => lignes.push(e) });
  return lignes.flatMap((e) => (e.sorte === 'incantation' ? [{ lanceur: String(e.lanceur), sort: e.sort.id, issue: e.issue }] : []));
}
/** Les adversaires qui portent l'effet du Sort `sort`, et sa durée en Rounds. */
const sous = (b: Banc, sort: string) => b.getState().battle!.combatants.flatMap((c) => (c.activeEffects ?? []).filter((e) => e.sourceSpellId === sort).map((e) => [c.id, e.duration]));
const VIVANTE = { jusquA: 3 * MINUTES_PER_DAY, sorts: 3 };

describe('une fois par jour, l’occupant tente de prendre la main', () => {
  it('réussi à 38 (58, Difficile –20), manqué à 39', () => {
    for (const [de, reussi] of [[38, true], [39, false]] as const) {
      const b = enScene(heros([objet(FARFADET)]));
      const dit = unJour(b, de);
      expect(dit).toContainEqual(jetDe({ skill: 'crochetage' }, { roll: de }, { reussi }));
      expect(dit.filter((e) => e.sorte === 'donnee')).toEqual(reussi ? [{ sorte: 'donnee', cible: { category: 'qualities', id: FARFADET }, detail: { nature: 'occupantEnMain', bruit: 'un bruit métallique' } }] : []);
      expect(porte(b)!.emprise?.sorts).toBe(reussi ? 3 : undefined);
    }
  });
  it('le soir suivant, manqué : la main est rendue, et l’objet reste à son porteur', () => {
    const b = enScene(heros([objet(FARFADET)]));
    unJour(b, 1);
    expect(porte(b)!.emprise!.sorts).toBe(3);
    unJour(b, 90);
    expect(porte(b)!.emprise).toBeUndefined();
    expect(porte(b)!.qualities).toEqual([{ id: FARFADET }]);
  });
  it('plusieurs jours d’un seul pas : chacun a son Test, et la main court 24 h depuis le sien', () => {
    const b = enScene(heros([objet(FARFADET)]));
    des(1, 90);
    b.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    draineCascade(b.getState);
    expect(porte(b)!.emprise).toBeUndefined();
    const c = enScene(heros([objet(FARFADET)]));
    des(1);
    c.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(c.getState);
    expect(porte(c)!.emprise!.jusquA - c.getState().gameTime).toBeLessThan(MINUTES_PER_DAY);
  });
  it('chaque objet a son occupant ; au sac, il agit encore', () => {
    const b = enScene(heros([objet(FARFADET, 'o'), objet(FARFADET, 'p')]));
    unJour(b, 90, 5);
    expect([porte(b, 'o')!.emprise, porte(b, 'p')!.emprise?.sorts]).toEqual([undefined, 3]);
  });
  it('la main prise se sauvegarde avec l’objet ; qui s’en défait n’en subit plus rien', () => {
    const b = enScene(heros([objet(FARFADET)]));
    unJour(b, 5);
    const { emprise } = porte(b)!;
    const b2 = enScene(heros([]));
    chargerSurLeBanc(b2, sauverLeBanc(b));
    expect(porte(b2)!.emprise).toEqual(emprise);
    b2.setState({ party: [{ ...b2.getState().party[0], items: [] }] });
    expect(unJour(b2, 5).filter((e) => e.sorte === 'donnee' || JSON.stringify(e).includes('crochetage'))).toEqual([]);
  });
  it('un autre occupant, d’autres valeurs', () => {
    const b = enScene(heros([objet(LUTIN)]));
    const dit = unJour(b, 30);
    expect(dit).toContainEqual(jetDe({ skill: 'perception' }, { roll: 30 }, { reussi: true }));
    expect(porte(b)!.emprise!.sorts).toBe(1);
  });
});

describe('la main prise, il essaie un Sort par Round', () => {
  it('Incantation Critique sous le NI : Régénération au blessé à portée, sous le nom de l’occupant', () => {
    const b = enCombat(FARFADET, { ...VIVANTE });
    expect(finDeRound(b, 33)).toEqual([{ lanceur: expect.any(String), sort: 'regeneration', issue: { genre: 'puissanceTotale' } }]);
    expect(sous(b, 'regeneration').map(([id]) => id)).toEqual(['blesse']);
    expect(porte(b)!.emprise!.sorts).toBe(2);
  });
  it('un seul Test par Sort : manqué, il est dépensé ; le troisième, et la main est rendue', () => {
    const b = enCombat(FARFADET, { ...VIVANTE });
    for (const reste of [2, 1, undefined]) {
      expect(finDeRound(b, 90)).toEqual([{ lanceur: expect.any(String), sort: 'regeneration', issue: { genre: 'echec' } }]);
      expect(porte(b)!.emprise?.sorts).toBe(reste);
    }
    expect(finDeRound(b)).toEqual([]);
    expect(b.getState().battle!.combatants.map((c) => c.id)).toEqual(['h', 'indemne', 'blesse', 'loin']);
  });
  it('sans blessé à portée, le Sort suivant de la liste ; sa durée est le Bonus de la Force Mentale 47, ce Round compté', () => {
    const b = enCombat(FARFADET, { ...VIVANTE }, [{ id: 'indemne', pos: { x: 2, y: 1 }, wounds: blessuresDeBase(10) }]);
    expect(finDeRound(b, 12)).toEqual([{ lanceur: expect.any(String), sort: 'ecorce', issue: { genre: 'lance', dr: 3 } }]);
    expect(sous(b, 'ecorce')).toContainEqual(['indemne', { scale: 'rounds', left: 3 }]);
  });
  it('sous le NI, rien n’agit', () => {
    const b = enCombat(FARFADET, { ...VIVANTE }, [{ id: 'indemne', pos: { x: 2, y: 1 }, wounds: blessuresDeBase(10) }]);
    expect(finDeRound(b, 30)).toEqual([{ lanceur: expect.any(String), sort: 'ecorce', issue: { genre: 'sousLeNi', dr: 1, ni: 3 } }]);
    expect(sous(b, 'ecorce')).toEqual([]);
  });
  it('sans adversaire à portée, ou les 24 h passées, aucun Sort ne se dépense', () => {
    const loin = enCombat(FARFADET, { ...VIVANTE }, [{ id: 'loin', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(10, 1) }]);
    expect(finDeRound(loin)).toEqual([]);
    expect(porte(loin)!.emprise!.sorts).toBe(3);
    const passee = enCombat(FARFADET, { jusquA: MINUTES_PER_DAY + 600, sorts: 3 });
    expect(finDeRound(passee)).toEqual([]);
  });
  it.each([[3, ['voleur']], [8, ['h', 'voleur']], [1, []]] as const)('un adversaire siphonne son Sort, %i au dé : pris, partagé, perdu (VDM 96 l.101)', (d10, lanceurs) => {
    const b = enCombat(FARFADET, { ...VIVANTE }, [{ id: 'voleur', pos: { x: 2, y: 1 }, wounds: blessuresDeBase(10), traits: [{ id: 'siphonnage-de-sort' }], characteristics: { 'force-mentale': 95 } } as Partial<Combatant>]);
    finDeRound(b, 12);
    expect(sous(b, 'ecorce'), 'rien n’agit avant que l’adversaire n’ait éprouvé le Sort').toEqual([]);
    draineEtapes(b.getState, 20, (e) => (e.kind === 'operationsDe' ? d10 : e.target != null ? (e.actorId === 'h' ? 100 : 1) : undefined));
    expect([...new Set(b.getState().battle!.combatants.flatMap((c) => (c.activeEffects ?? []).filter((e) => e.sourceSpellId === 'ecorce').map((e) => lancerDe(e)?.casterId)))].sort()).toEqual(lanceurs);
  });
  it('un autre occupant, sa liste et sa valeur', () => {
    const b = enCombat(LUTIN, { ...VIVANTE, sorts: 1 });
    expect(finDeRound(b, 21)).toEqual([{ lanceur: expect.any(String), sort: 'ecorce', issue: { genre: 'lance', dr: 4 } }]);
    expect(sous(b, 'ecorce')).toContainEqual(['blesse', { scale: 'rounds', left: 5 }]);
    expect(porte(b)!.emprise).toBeUndefined();
  });
});

describe('libérer l’occupant (ADE II 21 l.177)', () => {
  const liberer = (qualite: string, de: number) => {
    const compagnon = combattantDeTest({ id: 'c', label: 'Compagnon', camp: 'groupe' });
    const b = enScene(heros([objet(qualite, 'o', { emprise: { ...VIVANTE } })]));
    b.setState({ party: [...b.getState().party, compagnon] });
    des(de);
    b.actions.libererLOccupant('o');
    draineCascade(b.getState);
    return b;
  };
  const malus = (b: Banc) => b.getState().party.map((h) => (h.activeEffects ?? []).length);
  it('l’objet perd l’occupant et son emprise ; au dé 5, il s’envole', () => {
    const b = liberer(FARFADET, 5);
    expect(porte(b)).toMatchObject({ qualities: [] });
    expect(porte(b)!.emprise).toBeUndefined();
    expect(malus(b)).toEqual([0, 0]);
  });
  it('au dé 6, il tourmente tout le groupe pendant vingt-quatre heures', () => {
    const b = liberer(FARFADET, 6);
    expect(malus(b)).toEqual([1, 1]);
    des();
    b.getState().avancerLeTemps(MINUTES_PER_DAY - 1);
    draineCascade(b.getState);
    expect(malus(b)).toEqual([1, 1]);
    b.getState().avancerLeTemps(1);
    draineCascade(b.getState);
    expect(malus(b)).toEqual([0, 0]);
  });
  it('un objet sans occupant à libérer se refuse', () => {
    const b = enScene(heros([objet(LUTIN)]));
    expect(ditParLeGeste(b, () => b.actions.libererLOccupant('o'))).toEqual({ journal: [], refus: { motif: 'objetSansOccupant', objet: expect.any(String) } });
    expect(porte(b)!.qualities).toEqual([{ id: LUTIN }]);
  });
});

describe('ce que le Codex et le journal en disent', () => {
  const ops = (id: string) => (entreeDe('qualities', id, cat)?.effects ?? []).flatMap(({ flow }) => (flow.kind === 'effet' && flow.effet.type === 'ops' ? flow.effet.ops : []));
  it('chaque valeur de la donnée se lit dans la phrase de son op', () => {
    const [emprise, sorts] = ops(FARFADET).map((o) => humanizeOp(o, cat));
    for (const mot of ['Crochetage', '58', 'Difficile', '24', '3', 'un bruit métallique']) expect(emprise).toContain(mot);
    for (const mot of ['47', 'Régénération sur un adversaire blessé', 'Écorce sur un adversaire']) expect(sorts).toContain(mot);
  });
  it('le bruit s’entend au nom de l’objet', () => {
    expect(texteRedige(entreeDeDonnee({ category: 'qualities', id: FARFADET }, { nature: 'occupantEnMain', bruit: 'un bruit métallique' }))).toBe('Farfadet captif : un bruit métallique se fait entendre');
  });
});
