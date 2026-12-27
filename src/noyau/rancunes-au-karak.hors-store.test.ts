/**
 * Les Rancunes de l'intermède : celles que gagnent ou règlent les Événements de karak, le serment que tous jurent, et l'humeur
 * des Nains, dont le dé suit les Rancunes réglées et perdues depuis le dernier intermède.
 * LSS 41 l.73, l.105, l.133 ; LSS 42 l.112-120 ; LSS 48 l.39-48
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition, placeDuHeros } from './compagnies';
import { avanceEtapeCascade, jetSansEffet } from './cascade.testkit';
import { clore, pratiquer } from './interlude.testkit';
import { applyEffects, relireLesConditionsDEtat } from './effets/effets';
import { carnetEnVue } from './campagne';
import { rollLine } from './ligneDeJet';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { tableDIntermede } from './verdictsDInterlude/tirage';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { nourri } from '../engine/privation.testkit';
import { activityById } from '../engine/activities';
import { testValue, testValueParts } from '../engine/skills';
import { fortuneMax } from '../engine/talentEffects';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { lireSave, snapshotSave } from './persistance/save';

const ICI = lieuDeTest('karak');
const KARAK = 'evenements-de-karak';
const HUMEUR = 'humeur-des-nains';
const SERMENT = garanti(activityById('jurer-un-serment'), 'jurer-un-serment', 'Activité');
const ambition = (id: string, sorte: string): Ambition => ({ id, titre: id, desc: 'x', sorte: { id: sorte }, etapes: [{ id: `${id}-reglee`, desc: 'x', quand: { kind: 'flag', expr: `${id}-reglee` } }] }) as Ambition;
const AMBITIONS = [
  ...['r1', 'r2', 'r3', 'r4'].map((id) => ambition(id, 'rancune')), ambition('sang', 'rancune-de-sang'), ambition('gloire', 'ambition-longue'),
  ambition('commune', 'rancune-de-groupe'), ambition('fortune', 'ambition-de-groupe-longue'),
];
const nain = (id: string): Combatant => nourri(createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'soldat', label: id, seed: 5, id }));
const humain = (id: string): Combatant => nourri(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 5, id }));

/** Le banc au karak que tiennent les Royaumes nains, ou nul (`tenu` faux), sans interlude. */
function ouvrir(party: Combatant[], tenu = true, regles = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(regles), graine: 11, desFixes: true, etat: { party, bank: [], campaignNarratif: { ...emptyNarratif(), ambitions: AMBITIONS } } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: ICI, label: 'Karak', pos: { x: 0, y: 0 }, scene: { id: ICI }, services: [], ...(tenu ? { tenant: { faction: { id: 'royaumes-nains' } } } : {}) }] },
    ...avecLaPosition(s, { lieu: ICI }),
  }));
  return banc;
}
const etapeCourante = (banc: Banc) => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
const rangee = (table: string, id: string) => garanti(tableDIntermede(table).entries.find((r) => r.id === id), id, 'rangée');
/** Ouvre l'interlude, chaque héros tirant la rangée `evenement` de karak et le groupe `humeur` à son dé ; rend les tables tirées, leur dé et son total. */
function interlude(banc: Banc, evenement = 'karak-pas-de-quoi-se-plaindre', humeur = 5): [string, number, number][] {
  const tirages: [string, number, number][] = [];
  banc.actions.ouvrirLInterlude(3);
  for (let i = 0; i < 60 && banc.getState().pendingCascade; i++) {
    avanceEtapeCascade(banc.getState, (e) => (!e.table || e.table.result ? undefined : e.table.tableId === KARAK ? rangee(KARAK, evenement).min! : e.table.tableId === HUMEUR ? humeur : jetSansEffet(e.table.tableId)), undefined, () => {
      const { table } = etapeCourante(banc) ?? {};
      if (table?.result) tirages.push([table.tableId, table.result.roll, table.result.die]);
    });
  }
  return tirages;
}
const poser = (banc: Banc, qui: string | undefined, ...ids: string[]) => applyEffects(banc.getState, banc.setState, ids.map((ambitionId) => ({ type: 'poserAmbition' as const, ambitionId, ...(qui ? { heroId: qui } : {}) })));
const regler = (banc: Banc, id: string) => { applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: `${id}-reglee` }]); relireLesConditionsDEtat(banc.getState, banc.setState); };
const heros = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros').heros;
const enCours = (banc: Banc) => banc.getState().objectives.map((o) => `${o.porteur && 'heros' in o.porteur ? o.porteur.heros : 'groupe'}:${o.id.replace('-reglee', '')}`);

describe('les Événements de karak', () => {
  it('une Rancune à porter : une place de plus au carnet, gratuite, pour une Rancune et non une de sang ; prise, elle se referme (LSS 41 l.73)', () => {
    const banc = ouvrir([nain('A'), nain('B')]);
    for (const id of ['r1', 'r2', 'r3']) banc.getState().fixerLAmbition(id, 'A');
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    banc.getState().fixerLAmbition('r4', 'A');
    const offre = () => carnetEnVue(banc.getState()).choix.find((c) => c.heros?.id === 'A' && c.place.id === 'rancune');
    expect(offre()?.prochaine, 'la suivante coûte un Point de Chance').toBe(1);
    interlude(banc, 'karak-une-rancune');
    expect(banc.getState().placesDAmbition).toEqual([{ sortes: ['rancune'], porteur: { heros: 'A' } }, { sortes: ['rancune'], porteur: { heros: 'B' } }]);
    expect([offre()?.prochaine, offre()?.offertes.map((o) => o.ambition.id)], 'il ne reste que celle de sang, qu’elle n’admet pas').toEqual([0, []]);
    banc.getState().fixerLAmbition('r1', 'B');
    expect(banc.getState().placesDAmbition, 'les places du départ d’abord').toHaveLength(2);
    for (const id of ['r2', 'r3', 'r4']) banc.getState().fixerLAmbition(id, 'B');
    expect([banc.getState().placesDAmbition, banc.getState().ambitionsPrises.filter((x) => x.porteur && 'heros' in x.porteur && x.porteur.heros === 'B').map((x) => x.chance)], 'puis la place reçue').toEqual([[{ sortes: ['rancune'], porteur: { heros: 'A' } }], [undefined, undefined, undefined, undefined]]);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-23T00:00:00Z')), null);
    expect(typeof lue === 'string' ? lue : lue.data.placesDAmbition).toHaveLength(1);
  });

  it('Météo radieuse, à un Nain qui tient ses Rancunes : une Rancune de plus, gratuite (LDB 22 l.60)', () => {
    const banc = ouvrir([nain('A')]);
    banc.getState().fixerLAmbition('r1', 'A');
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'A', ops: [{ op: 'accorderUneAmbition', sortes: ['ambition-courte', 'ambition-longue', 'rancune'] }] }]);
    expect(banc.getState().placesDAmbition).toEqual([{ sortes: ['rancune'], porteur: { heros: 'A' } }]);
    for (const id of ['r2', 'r3', 'r4']) banc.getState().fixerLAmbition(id, 'A');
    expect([enCours(banc), banc.getState().placesDAmbition]).toEqual([['A:r1', 'A:r2', 'A:r3', 'A:r4'], []]);
  });

  it.each([[0, 1], [1, 2]])('Des jours bien sombres : %i niveau de Vision nocturne, %i à la prochaine aventure (LSS 41 l.77)', (possede, attendu) => {
    const banc = ouvrir([{ ...nain('A'), talents: possede ? [{ talentId: 'vision-nocturne', times: possede }] : [] }]);
    interlude(banc, 'karak-jours-sombres');
    clore(banc);
    expect(effectiveTalents(heros(banc, 'A')).filter((x) => x.talentId === 'vision-nocturne').map((x) => x.times)).toEqual([attendu]);
  });

  it('à qui poursuit une Ambition ordinaire, aucune', () => {
    const banc = ouvrir([nain('A')]);
    poser(banc, 'A', 'gloire');
    interlude(banc, 'karak-une-rancune');
    expect(banc.getState().placesDAmbition).toEqual([]);
  });

  it('Satisfaction personnelle : la plus ancienne Rancune de chacun, jamais celle de sang (LSS 41 l.105)', () => {
    const banc = ouvrir([nain('A'), nain('B')]);
    poser(banc, 'A', 'sang', 'r1', 'r2');
    poser(banc, 'B', 'r2');
    const avant = [heros(banc, 'A').xp!, heros(banc, 'B').xp!];
    interlude(banc, 'karak-satisfaction-personnelle');
    expect([enCours(banc), heros(banc, 'A').xp! - avant[0], heros(banc, 'B').xp! - avant[1]]).toEqual([['A:sang', 'A:r2'], 25, 25]);
  });

  it('Satisfaction ancestrale : la plus ancienne, de sang ou non, chez tous ceux qui la portent (LSS 41 l.133)', () => {
    const banc = ouvrir([nain('A'), nain('B')]);
    poser(banc, 'A', 'sang');
    poser(banc, 'B', 'r1', 'sang');
    const avant = [heros(banc, 'A').xp!, heros(banc, 'B').xp!];
    interlude(banc, 'karak-satisfaction-ancestrale');
    expect([enCours(banc), heros(banc, 'A').xp! - avant[0], heros(banc, 'B').xp! - avant[1]]).toEqual([[], 50, 75]);
  });
});

describe('le serment (LSS 42 l.112-120)', () => {
  it('prend quand le dernier Nain du groupe le jure pendant le même intermède, l’humain n’y étant pour rien', () => {
    const banc = ouvrir([nain('A'), nain('B'), humain('H')]);
    interlude(banc);
    const entrees = capterLesEntrees(banc);
    pratiquer(banc.getState, 'A', SERMENT.id);
    expect([banc.getState().placesDAmbition, banc.getState().interlude!.perHero.A.left]).toEqual([[], 2]);
    expect(entrees).toContainEqual(expect.objectContaining({ detail: { nature: 'activiteEnAttente', nom: heros(banc, 'A').label, autres: [heros(banc, 'B').label] } }));
    pratiquer(banc.getState, 'B', SERMENT.id);
    expect([banc.getState().placesDAmbition, banc.getState().interlude!.perHero.B.left]).toEqual([[{ sortes: ['rancune-de-groupe', 'rancune-de-groupe-de-sang'] }], 2]);
    pratiquer(banc.getState, 'B', SERMENT.id);
    expect(banc.getState().placesDAmbition, 'un second serment attend A').toHaveLength(1);
  });

  it('juré par un seul avant la clôture, il est à refaire', () => {
    const banc = ouvrir([nain('A'), nain('B')]);
    interlude(banc);
    pratiquer(banc.getState, 'A', SERMENT.id);
    clore(banc);
    interlude(banc);
    pratiquer(banc.getState, 'B', SERMENT.id);
    expect(banc.getState().placesDAmbition).toEqual([]);
  });

  it('fermé à l’humain, au groupe à moitié nain et à celui qui poursuit une Ambition de groupe', () => {
    const refus = (banc: Banc, qui: string) => { interlude(banc); return refusDeLActivite(banc.getState(), qui, SERMENT)?.motif; };
    const engagee = ouvrir([nain('A')]);
    poser(engagee, undefined, 'fortune');
    expect([refus(ouvrir([nain('A')]), 'A'), refus(ouvrir([nain('A'), nain('B'), humain('H')], false), 'H'), refus(ouvrir([nain('A'), humain('H')]), 'A'), refus(engagee, 'A')])
      .toEqual([undefined, 'accesReserve', 'sorteDAmbitionFermee', 'sorteDAmbitionFermee']);
  });
});

describe('l’humeur des Nains (LSS 48 l.39-48)', () => {
  const humeurs = (tirages: [string, number, number][]) => tirages.filter(([t]) => t === HUMEUR).map(([, roll, die]) => [roll, die]);

  it('une fois, après les Événements, là où les Royaumes nains tiennent le lieu et si la règle est active', () => {
    expect(interlude(ouvrir([nain('A'), nain('B')])).map(([t]) => t)).toEqual([KARAK, KARAK, HUMEUR]);
    expect(humeurs(interlude(ouvrir([nain('A')], false)))).toEqual([]);
    expect(humeurs(interlude(ouvrir([nain('A')], true, { [HUMEUR]: false })))).toEqual([]);
  });

  it('un point par Rancune réglée, un de moins par Rancune perdue, chacune comptée une fois, deux au plus ; l’Ambition ordinaire ne compte pas', () => {
    const total = (geste: (banc: Banc) => void) => { const banc = ouvrir([nain('A'), nain('B')]); geste(banc); return humeurs(interlude(banc))[0]; };
    const perdre = (banc: Banc, qui: string, ...ids: string[]) => { poser(banc, qui, ...ids); applyEffects(banc.getState, banc.setState, ids.map((ambitionId) => ({ type: 'ambitionLost' as const, ambitionId, heroId: qui }))); };
    expect(total((b) => { poser(b, 'A', 'r1'); poser(b, 'B', 'r1'); regler(b, 'r1'); })).toEqual([5, 6]);
    expect(total((b) => { for (const id of ['r1', 'r2', 'r3', 'r4']) { poser(b, 'A', id); regler(b, id); } })).toEqual([5, 7]);
    expect(total((b) => perdre(b, 'A', 'r1', 'r2', 'r3'))).toEqual([5, 3]);
    expect(total((b) => { perdre(b, 'A', 'r1'); poser(b, 'B', 'sang'); regler(b, 'sang'); })).toEqual([5, 5]);
    expect(total((b) => { poser(b, 'A', 'gloire'); regler(b, 'gloire'); })).toEqual([5, 5]);
  });

  it('la Rancune que la mort de son porteur interrompt ne compte pas ; ce que l’intermède règle non plus, ni ce qui le précède de deux', () => {
    const mort = ouvrir([nain('A'), nain('B')]);
    poser(mort, 'A', 'r1');
    mort.setState((s) => ecrireActeur(s, 'A', (h) => ({ ...h, dead: true, deces: { genre: 'noyade' as const } })));
    relireLesConditionsDEtat(mort.getState, mort.setState);
    expect(humeurs(interlude(mort))[0]).toEqual([5, 5]);
    const banc = ouvrir([nain('A')]);
    poser(banc, 'A', 'r1', 'r2');
    regler(banc, 'r2');
    expect(humeurs(interlude(banc, 'karak-satisfaction-personnelle'))[0]).toEqual([5, 6]);
    clore(banc);
    expect(humeurs(interlude(banc))[0]).toEqual([5, 5]);
  });

  it('gâtée, elle pèse sur les Tests envers un Nain, jusqu’à la fin de la prochaine aventure, au jet comme à son détail', () => {
    const sujet = { skill: { id: 'charme' } };
    const envers = (h: Combatant, ...vsGroups: string[]) => testValue(h, { ...sujet, vsGroups });
    for (const [de, malus] of [[1, -10], [2, -5], [5, 0]] as const) {
      const banc = ouvrir([nain('A')]);
      if (de === 1) { poser(banc, 'A', 'r1', 'r2'); applyEffects(banc.getState, banc.setState, ['r1', 'r2'].map((ambitionId) => ({ type: 'ambitionLost' as const, ambitionId, heroId: 'A' }))); }
      interlude(banc, undefined, de);
      expect(envers(heros(banc, 'A'), 'nain') - envers(heros(banc, 'A')), 'pas pendant l’intermède').toBe(0);
      clore(banc);
      const h = heros(banc, 'A');
      expect([envers(h, 'nain') - envers(h), envers(h, 'humain') - envers(h)]).toEqual([malus, 0]);
      const escalade = (vsGroups: string[]) => testValue(h, { skill: { id: 'escalade' }, vsGroups });
      expect(escalade(['nain']), 'un Test qui n’est pas de Sociabilité').toBe(escalade([]));
      const detail = (vsGroups: string[]) => testValueParts(h, { ...sujet, vsGroups }).reduce((n, l) => n + l.value, 0);
      expect(detail(['nain']) - detail([])).toBe(malus);
      expect(rollLine({ actor: h, difficulty: 'intermediaire', test: { ...sujet, vsGroups: ['nain'] } } as never)).toMatchObject({ target: expect.any(Number) });
      banc.actions.ouvrirLInterlude(1);
      expect(envers(heros(banc, 'A'), 'nain') - envers(heros(banc, 'A')), 'l’aventure finie').toBe(0);
    }
  });

  it('satisfaite, un Point de Chance de plus au maximum de chacun, pour la prochaine aventure', () => {
    const banc = ouvrir([nain('A'), humain('H')]);
    const maximums = () => ['A', 'H'].map((id) => fortuneMax(heros(banc, id)));
    const [a, h] = maximums();
    interlude(banc, undefined, 10);
    expect(maximums(), 'pas pendant l’intermède').toEqual([a, h]);
    clore(banc);
    expect(maximums()).toEqual([a + 1, h + 1]);
    banc.actions.ouvrirLInterlude(1);
    expect(maximums(), 'l’aventure finie').toEqual([a, h]);
  });

  it('la save garde le solde des Ambitions et refuse une forme inconnue', () => {
    const banc = ouvrir([nain('A')]);
    poser(banc, 'A', 'r1');
    regler(banc, 'r1');
    const save = snapshotSave(banc.getState(), '2026-12-23T00:00:00Z');
    const lue = lireSave(JSON.stringify(save), null);
    expect(typeof lue === 'string' ? lue : lue.data.ambitionsSoldees).toEqual([{ ambition: 'r1', sorte: 'rancune' }]);
    expect(typeof lireSave(JSON.stringify({ ...save, data: { ...save.data, ambitionsSoldees: [{ ambition: 'r1', sorte: 'rancune', perdue: false }] } }), null)).toBe('string');
  });

  it('la save refuse des tables du groupe d’une autre forme', () => {
    const banc = ouvrir([nain('A')]);
    banc.actions.ouvrirLInterlude(1);
    const save = snapshotSave(banc.getState(), '2026-12-23T00:00:00Z');
    const lire = (tablesTirees: unknown) => typeof lireSave(JSON.stringify({ ...save, data: { ...save.data, interlude: { ...save.data.interlude, tablesTirees } } }), null);
    expect([lire(['humeur-des-nains']), lire(3)]).toEqual(['object', 'string']);
  });
});
