/**
 * Sorts des Vents de Magie joués de l'incantation à leur effet : Hysh, Chamon, Ghyran. VDM 22-27 ; VDM 05 ; VDM 06 ; #6255
 */
import { dureeEnMinutes } from './monde/zones.testkit';
import { describe, expect, it } from 'vitest';
import { corruptionEaseSteps } from '../engine/corruption';
import { drContreLeSortQuiVise, drDesEffets, drPassifs, testStatePenaltyParts } from '../engine/porteeDUnTest';
import { stacks } from '../engine/pionsDEtat';
import { vapeursPercees } from '../engine/perception';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { gestesDesEffets } from '../engine/gesteOffert';
import { altitudeDe, passiveMods } from '../engine/trauma';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idDeLaStructure, structureCombatant } from '../engine/structures';
import { applyOps } from '../engine/ops';
import { skillDRBonusLines } from '../engine/ops/passifs';
import { campOf } from '../engine/relations';
import { bonus, effectiveArmourAt, effectiveChar } from '../engine/characteristics';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { hasQuality } from '../engine/qualities/dispatch';
import { degatsSubis } from '../engine/repair';
import { hasCapability } from '../engine/capabilities';
import { possesses } from '../engine/skills';
import { hasTalent } from '../engine/canauxDeMagie';
import type { Combatant, ItemInstance } from '../engine/types';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { castCommitZone } from './combat/lancement';
import { leverLeSort } from './combat/etapes';
import { menerLeCouple } from './combat/crochets';
import { heightAt, structureIsDown, tileAt, type WallSeg } from './monde/scene';
import { barrierePassee, casesCouvrent, zonesEnJeu } from './monde/zones';
import { jouerLeGeste, passerLeRound } from './sortJoue.testkit';
import { auCombat, CAT, incanter, MORT_VIVANT, sort } from './optionsDeSurincantation.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { COND } from '../engine/etatsNommes';

type Combat = ReturnType<typeof auCombat>;
const RATE = 96;
const REUSSIT = 2;
type Lancer = { cible?: string; en?: { x: number; y: number }; choix?: string; de?: number; contact?: number; prises?: string[] };
const etapeCourante = ({ pendingCascade: c }: ReturnType<Combat['banc']['getState']>) => c?.participants[c.cursor].kind;
/** Incante `id` au jet de 13, sur `cible` ou au point `en`, l'effet `choix` et les options `prises` retenus, et joue ses étapes, chaque dé à `de`, celui du contact à `contact`. */
function lancer(combat: Combat, id: string, { cible, en, choix, de = 50, contact = REUSSIT, prises }: Lancer = {}): Combat & { dr: number } {
  const jeu = combat.banc.getState;
  incanter(combat, id, cible, choix);
  if (prises) jeu().jetRegler('cascade', 'optionsDeSurincantation', prises.map((o) => `spells:${id}:${o}`), idDeLIncantation(jeu()));
  const dr = incantationEnCours(jeu())!.result!.sl;
  lesDesA(de, de, () => {
    if (incantationEnCours(jeu())?.zone && en) castCommitZone(jeu, combat.banc.setState, en);
    jeu().jetValider('cascade');
    if (etapeCourante(jeu()) === 'deDuSort') { avanceEtapeCascade(jeu); jeu().jetValider('cascade'); }
    draineCascade(jeu, 60, (etape) => (etape.kind === 'contactDuSort' ? contact : undefined));
  });
  return { ...combat, dr };
}
const perdues = (combat: Combat, id: string, au = 60) => au - combat.qui(id).wounds.current;
const zones = ({ banc }: Combat) => zonesEnJeu(banc.getState());
/** Lève le Sort `id` du lanceur, chaque dé à 50. */
const lever = ({ banc, qui }: Combat, id: string) => lesDesA(50, 50, () => { leverLeSort(banc.getState, banc.setState, banc.getState().battle!.combatants, { spellId: id, casterId: qui('l').id }, false); draineCascade(banc.getState); });
const couvre = (c: Combat, x: number) => casesCouvrent(zones(c)[0].tiles, { pos: { x, y: 4 } }, c.banc.getState().scene, CAT);
const hauteur = ({ banc }: Combat, x: number, y: number) => heightAt(banc.getState().scene!, x, y);
const E = (id: string, x: number, plus: Partial<Combatant> = {}, camp: Combatant['camp'] = 'ennemis') => ({ id, x, camp, plus });
const narrees = (id: string) => JSON.stringify([sort(id).effects, sort(id).surincantation]).match(/"op":"narrative"/g)?.length ?? 0;

describe('Hysh, le Domaine de la Lumière', () => {
  it('Assaut de pierre : 20 Dégâts, 10 à qui esquive, et une colline de 5 m qui reste (VDM 27 l.19)', () => {
    const sous = (de: number) => lancer(auCombat(E('c', 8), E('loin', 20)), 'assaut-de-pierre', { en: { x: 8, y: 4 }, de });
    const rate = sous(RATE), reussi = sous(REUSSIT);
    expect(perdues(rate, 'c') - perdues(reussi, 'c')).toBe(10);
    expect([perdues(rate, 'loin'), hauteur(rate, 8, 4), hauteur(rate, 12, 4), hauteur(rate, 20, 4)]).toEqual([0, 5, 5, 0]);
    lever(rate, 'assaut-de-pierre');
    expect(hauteur(rate, 8, 4)).toBe(5);
    expect(narrees('assaut-de-pierre')).toBe(0);
  });
  it('Assaut de pierre épargne qui n’est pas au contact du sol : en l’air, ou ailé tant qu’il tient debout (VDM 27 l.19)', () => {
    const VOL = { traits: [{ id: 'vol', value: 60 }] } as Partial<Combatant>;
    const c = auCombat(E('sol', 8), E('haut', 7, { altitude: 30 } as Partial<Combatant>), E('aile', 9, VOL), E('tombe', 10, { ...VOL, conditions: [{ id: 'a-terre', stacks: 1 }] } as never), E('loin', 20));
    lancer(c, 'assaut-de-pierre', { en: { x: 8, y: 4 }, de: RATE });
    expect(['sol', 'haut', 'aile', 'tombe'].map((id) => perdues(c, id) > 0)).toEqual([true, false, false, true]);
  });

  it('Bibliothécaire instantané : 1 + DR au prochain Test de Recherche, une fois (VDM 27 l.41)', () => {
    const { qui, dr } = lancer(auCombat(), 'bibliothecaire-instantane-de-meissner');
    expect(drDesEffets(qui('l'), { skill: { id: 'recherche' } }, CAT).map((l) => l.dr)).toEqual([1 + dr]);
    expect([...drDesEffets(qui('l'), { skill: { id: 'perception' } }, CAT), ...drPassifs(qui('l'), { skill: { id: 'perception' } }, CAT)]).toEqual([]);
  });

  it('Crevasse : une fosse de 3 m, qui se referme avec le Sort (VDM 27 l.78-94)', () => {
    const c = lancer(auCombat(E('c', 8)), 'crevasse-lumiere', { en: { x: 8, y: 4 }, de: RATE });
    expect([hauteur(c, 8, 4), hauteur(c, 12, 4), perdues(c, 'c') > 0]).toEqual([-3, 0, true]);
    lever(c, 'crevasse-lumiere');
    expect(hauteur(c, 8, 4)).toBe(0);
  });

  it('Édifice érigé : un mur que rien ne franchit, pour Bonus de Force Mentale + DR jours (VDM 27 l.108-117)', () => {
    const c = lancer(auCombat(), 'edifice-erige', { en: { x: 3, y: 4 } });
    expect(zones(c)).toEqual([expect.objectContaining({ barriere: {}, blocksLoS: true })]);
    expect(zones(c)[0].duration).toMatchObject({ scale: 'clock', until: c.banc.getState().gameTime + (3 + c.dr) * 1440 });
  });

  it.each([['une maison', [], 5], ['une tour', ['tour'], 10], ['un château', ['chateau'], 20]] as const)('Édifice illuminé : %s (VDM 27 l.124)', (_, prises, rayon) => {
    const c = lancer(auCombat(E('m', 14, MORT_VIVANT)), 'edifice-illumine', { en: { x: 3, y: 4 }, prises: [...prises] });
    const bord = 3 + Math.floor(rayon / 2);
    expect([couvre(c, bord), couvre(c, bord + 1), zones(c)[0].lumiere]).toEqual([true, false, expect.anything()]);
  });

  it.each([['raté', RATE, 9, 0], ['réussi', REUSSIT, 5, 1]] as const)('Édifice illuminé : au Test %s, un mort-vivant s’arrête au seuil ou entre brûlé des DR (VDM 27 l.126-129)', (_, de, x, entre) => {
    const c = lancer(auCombat(E('m', 9, { ...MORT_VIVANT, characteristics: { 'force-mentale': 30 } as Combatant['characteristics'] }), E('vivant', 10), E('zombie', 11, { ...MORT_VIVANT, characteristics: { 'force-mentale': 0 } as Combatant['characteristics'] })), 'edifice-illumine', { en: { x: 3, y: 4 }, prises: ['tour'] });
    for (const id of ['m', 'vivant']) {
      const depart = c.qui(id).pos!.x, chemin = Array.from({ length: depart - 4 }, (_x, i) => ({ x: depart - i, y: 4 }));
      menerLeCouple(c.banc.getState, c.banc.setState, c.qui(id), chemin, chemin.slice(1));
      draineCascade(c.banc.getState, 10, () => de);
    }
    expect([c.qui('m').pos!.x, perdues(c, 'm'), perdues(c, 'vivant')]).toEqual([x, entre * c.dr, 0]);
    const { battle, scene } = c.banc.getState();
    expect(['m', 'vivant', 'zombie'].map((id) => barrierePassee(zones(c), { ...c.qui(id), pos: { x: 11, y: 4 } }, { x: 8, y: 4 }, battle!.combatants, scene, CAT)), 'sans Force Mentale, nul n’entre').toEqual([false, false, true]);
  });

  it.each([['une bougie', 'bougie', 10], ['une lanterne', 'lanterne', 20], ['un brasero', 'brasero', 40]] as const)('Halo purificateur : %s, et qui est dans sa lumière résiste aux maladies (VDM 27 l.165)', (_, choix, m) => {
    const c = lancer(auCombat(E('dedans', 4, {}, 'groupe'), E('dehors', 3 + m / 2 + 3, {}, 'groupe')), 'halo-purificateur', { choix, cible: 'l' });
    const resiste = (id: string) => hasTalent(c.qui(id), 'resistance', CAT);
    expect([resiste('l'), resiste('dedans'), resiste('dehors')]).toEqual([true, true, false]);
  });

  it.each([['bougie', 8], ['torche', 1], ['lampe-a-huile', 4], ['lanterne', 4], ['brasero', 24]] as const)('Halo purificateur : la source « %s » brûle %i heures (VDM 27 l.165)', (choix, heures) => {
    const c = lancer(auCombat(), 'halo-purificateur', { choix, cible: 'l' });
    expect(dureeEnMinutes(zones(c)[0], c.banc.getState().gameTime)).toBe(heures * 60);
  });

  it('Mains de Karkora : qui n’esquive pas est tenu, à la Force Mentale du lanceur (VDM 27 l.228)', () => {
    const c = (de: number, choix: string) => lancer(auCombat(E('c', 8)), 'mains-de-karkora', { en: { x: 8, y: 4 }, de, choix });
    const mains = (x: Combat) => x.banc.getState().battle!.combatants.filter((m) => m.summon);
    expect(mains(c(REUSSIT, 'frapper'))).toEqual([]);
    const pris = c(RATE, 'frapper');
    expect([mains(pris)[0]?.characteristics.force, mains(pris)[0]?.summon?.empoigne, stacks(pris.qui('c'), COND.empetre, CAT)]).toEqual([30, 'c', 1]);
    expect(mains(c(RATE, 'etouffer'))[0]?.traits?.map((t) => t.id)).toContain('etreinte-etouffante');
  });

  it('Lever le voile : il voit dans le noir et à travers la fumée (VDM 27 l.183)', () => {
    const { qui } = lancer(auCombat(E('i', 5)), 'lever-le-voile');
    expect([hasCapability(qui('l'), 'seesInDark', CAT), vapeursPercees(qui('l'), CAT), vapeursPercees(qui('i'), CAT)]).toEqual([true, 'naturelles', null]);
  });

  it('Manteau miroitant : tant qu’il est actif, son porteur ne se cache pas (VDM 27 l.242)', () => {
    const combat = auCombat();
    const cache = () => possesses(combat.qui('l'), { id: 'discretion' }, CAT);
    const avant = cache();
    lancer(combat, 'manteau-miroitant');
    expect([avant, cache()]).toEqual([true, false]);
  });

  it('Yeux de Volans : −2 DR à la vue seule, +20 à la Seconde vue (VDM 27 l.278)', () => {
    const { qui } = lancer(auCombat(), 'yeux-de-volans');
    const dr = (plus: object) => [...drDesEffets(qui('l'), { skill: { id: 'perception' }, ...plus }, CAT), ...drPassifs(qui('l'), { skill: { id: 'perception' }, ...plus }, CAT)].map((x) => x.dr);
    expect([dr({ sense: 'vue' }), dr({ sense: 'ouie' }), dr({ sense: 'vue', contexte: 'secondeVue' })]).toEqual([[-2], [], []]);
    expect(testStatePenaltyParts(qui('l'), { id: 'perception' }, { contexte: 'secondeVue' }, CAT).map((x) => x.value)).toEqual([20]);
  });
});

describe('Chamon, le Domaine du Métal', () => {
  const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...plus });
  const equipe = (items: ItemInstance[], main?: string): Partial<Combatant> => ({ items, ...(main ? { loadouts: [{ id: 's', main }], activeLoadoutId: 's' } : {}) });
  const vetu = (...ids: string[]) => { const combat = auCombat(E('c', 3, equipe(ids.map((id) => objet(id, { equipped: true }))))); recomputeLoadout(combat.qui('c'), CAT); return combat; };

  it.each([['de métal', 'plastron', -2], ['de cuir', 'veste-de-cuir', 0]] as const)('Armure de fer blanc : une armure %s (VDM 33 l.27-29)', (_, id, delta) => {
    const combat = vetu(id), pa = () => effectiveArmourAt(combat.qui('c'), 'corps');
    const avant = pa();
    lancer(combat, 'armure-de-fer-blanc', { en: { x: 3, y: 4 } });
    expect(pa() - avant).toBe(delta);
  });

  it('Boussole d’argent : +2 DR à l’Orientation qui localise la magie, à elle seule (VDM 21 l.142)', () => {
    const { qui } = lancer(auCombat(), 'boussole-d-argent-de-puchta', { cible: 'l' });
    const dr = (contexte?: 'lieuxMagiques') => drDesEffets(qui('l'), { skill: { id: 'orientation' }, ...(contexte ? { contexte } : {}) }, CAT).map((x) => x.dr);
    expect([dr('lieuxMagiques'), dr()]).toEqual([[2], []]);
  });

  it.each([['plie les barreaux', REUSSIT, 'moyenne', 9], ['reste pris', RATE, 'moyenne', 3], ['passe entre eux', RATE, 'tresPetite', 9]] as const)('Cage dorée : le prisonnier %s (VDM 33 l.63)', (_, de, size, x) => {
    const c = lancer(auCombat(E('c', 3, { size })), 'cage-doree', { en: { x: 3, y: 4 } });
    const depart = c.qui('c').pos!.x, chemin = Array.from({ length: 10 - depart }, (_x, i) => ({ x: depart + i, y: 4 }));
    menerLeCouple(c.banc.getState, c.banc.setState, c.qui('c'), chemin, chemin.slice(1));
    draineCascade(c.banc.getState, 10, () => de);
    expect(c.qui('c').pos!.x).toBe(x);
  });

  it('Contact doré : une statue au Bonus d’Endurance de 10, jusqu’à la première Blessure (VDM 33 l.74)', () => {
    const combat = lancer(auCombat(E('c', 3)), 'contact-dore', { cible: 'c', de: RATE });
    const lue = () => [bonus(effectiveChar(combat.qui('c'), 'endurance', CAT)), combat.qui('c').wounds.current, !!combat.qui('c').loseNextAction, stacks(combat.qui('c'), COND.aveugle, CAT)];
    expect(lue()).toEqual([10, 74, true, 1]);
    lesDesA(50, 50, () => { applyOps(combat.qui('c'), [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }], { catalogue: CAT, auteurId: null, idNeuf: combat.banc.getState().forgerUnId }); draineCascade(combat.banc.getState); });
    expect(lue()).toEqual([3, 55, true, 0]);
  });

  /** Une porte à l'Est de (3, 4), une autre loin de là. */
  const entreDesMurs = () => {
    const murs = [3, 12].map((x) => ({ x, y: 4, side: 'E', door: true, structure: 'porte' })) as unknown as WallSeg[];
    const portes = murs.map((w) => ({ ...structureCombatant(entreeDe('structures', 'porte', CAT)!, idDeLaStructure(w), CAT), pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: w.side, z: 0 } }) as Combatant);
    const combat = auCombat(E('c', 20));
    combat.banc.setState((s) => ({ scene: { ...s.scene!, metresPerTile: 1, walls: murs }, battle: { ...s.battle!, combatants: [...s.battle!.combatants, ...portes] } }));
    return { combat, murs, pa: () => murs.map((w) => effectiveArmourAt(combat.qui(idDeLaStructure(w)), 'corps')) };
  };

  it('Bouclier en acier doré : 4 PA de plus à la paroi couverte (VDM 33 l.39)', () => {
    const { combat, pa } = entreDesMurs(), avant = pa();
    lancer(combat, 'bouclier-en-acier-dore', { en: { x: 3, y: 4 } });
    expect(pa().map((n, i) => n - avant[i])).toEqual([4, 0]);
  });

  it('Bouclier en acier doré : ni le feu ni la secousse n’entament la paroi couverte, le coup et le Sort si (VDM 33 l.39)', () => {
    const { combat, murs } = entreDesMurs();
    lancer(combat, 'bouclier-en-acier-dore', { en: { x: 3, y: 4 } });
    const perd = (plus: object) => murs.map((w) => {
      const s = combat.qui(idDeLaStructure(w)), avant = s.wounds.current;
      applyOps(s, [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }], { catalogue: CAT, auteurId: null, idNeuf: combat.banc.getState().forgerUnId, ...plus });
      return avant - s.wounds.current;
    });
    expect([perd({}), perd({ sourceSpellId: 'carreau' })]).toEqual([[0, 3], [3, 3]]);
  });

  it('Bouclier en acier doré : qui s’y abrite, lanceur ou non, y gagne ; le lanceur au loin, rien (VDM 33 l.39)', () => {
    const combat = auCombat(E('a', 5, {}, 'groupe'), E('c', 20));
    combat.banc.setState((e) => ({ scene: { ...e.scene!, metresPerTile: 1 } }));
    lancer(combat, 'bouclier-en-acier-dore', { en: { x: 5, y: 4 } });
    const abri = (id: string) => [corruptionEaseSteps(combat.qui(id), CAT), drContreLeSortQuiVise(combat.qui(id), CAT).reduce((n, l) => n + l.dr, 0)];
    expect([abri('a'), abri('l')]).toEqual([[2, 1], [0, 0]]);
  });

  it('Cage dorée : elle abat le mur qui l’entrave (VDM 33 l.63)', () => {
    const { combat, murs } = entreDesMurs();
    lancer(combat, 'cage-doree', { en: { x: 3, y: 4 } });
    expect(murs.map((w) => structureIsDown(combat.banc.getState().scene!, w))).toEqual([true, false]);
  });

  it('Défaut : l’arme perd ses Atouts et ses Défauts empirent ; magique, elle ne change pas (VDM 33 l.96-98)', () => {
    const sous = (plus: Partial<ItemInstance>) => {
      const combat = auCombat(E('c', 3, equipe([objet('epee', plus)], 'epee')));
      recomputeLoadout(combat.qui('c'), CAT);
      return lancer(combat, 'defaut-metal', { cible: 'c' }).qui('c').items![0].enchants ?? [];
    };
    expect(sous({})).toEqual([expect.objectContaining({ removeType: 'atout', empirerLesDefauts: true })]);
    expect(sous({ qualities: [{ id: 'magique' }] })).toEqual([]);
  });

  it('Dénouer les nœuds : un indice inconnu se dit, un de plus par option (VDM 33 l.108)', () => {
    const sait = (prises: string[]) => {
      const combat = auCombat();
      combat.banc.setState({ campaignNarratif: { ...combat.banc.getState().campaignNarratif, indices: ['a', 'b', 'c', 'd'].map((id) => ({ id, titre: id, stades: [{ id: 's', prose: 'Texte.' }] })) } as never, clues: {},
        scene: { ...combat.banc.getState().scene!, triggers: ['a', 'b', 'c', 'd'].map((id) => ({ id: `t-${id}`, flow: { kind: 'effet', effet: { type: 'revealClue', indiceId: id } } })) } as never });
      lancer(combat, 'denouer-les-noeuds', { prises });
      return Object.keys(combat.banc.getState().clues).length;
    };
    expect([sait([]), sait(['indice', 'indice'])]).toEqual([1, 3]);
  });

  it('Réparer du métal : l’objet abîmé est rendu entier, ou fritté, Peu fiable et Volumineux (VDM 33 l.262-264)', () => {
    const sur = (choix: string) => {
      const combat = auCombat(E('c', 3, equipe([objet('plastron', { usure: { corps: 1 } }), objet('veste-de-cuir')])));
      return lancer(combat, 'reparer-du-metal', { cible: 'c', choix }).qui('c').items!;
    };
    expect(degatsSubis(sur('reparer')[0])).toBe(0);
    const forge = (c: Combat) => skillDRBonusLines(c.qui('l'), { id: 'metier', spec: 'forgeron' }, {}, CAT).reduce((n, l) => n + l.dr, 0);
    const aide = lancer(auCombat(E('c', 3, equipe([objet('plastron')]))), 'reparer-du-metal', { cible: 'c', choix: 'forger' });
    expect([forge(aide), forge(auCombat())]).toEqual([1, 0]);
    expect(sur('fritter').map((i) => (['peu-fiable', 'volumineux'] as const).map((q) => hasQuality(i, q, CAT)))).toEqual([[true, true], [false, false]]);
  });
});

describe('Ghyran, le Domaine de la Vie', () => {
  /** Un ennemi mort il y a `minutes`, sa case tenue. */
  const mort = (minutes: number, plus: Partial<Combatant> = {}) => E('c', 4, { dead: true, wounds: { current: 0, max: 60, base: 60 } as never, deces: { genre: 'coup', a: auCombat().banc.getState().gameTime - minutes }, ...plus } as Partial<Combatant>);
  const vivant = (combat: Combat) => [!combat.qui('c').dead, combat.qui('c').wounds.current];

  it.each([['à l’instant', 1, [true, 1], 2], ['depuis trop longtemps', 2, [false, 0], 0]] as const)('Apothéose verdoyante : le mort %s, exposé à la Corruption s’il revient (VDM 39 l.29)', (_, minutes, attendu, corruption) => {
    const combat = lancer(auCombat(mort(minutes), E('v', 5, {}, 'groupe')), 'apotheose-verdoyante', { en: { x: 4, y: 4 }, de: RATE });
    expect(vivant(combat)).toEqual(attendu);
    expect([combat.qui('c').corruption ?? 0, combat.qui('v').corruption ?? 0]).toEqual([corruption, 0]);
  });

  it('Cercueil de Jade : le mort de l’heure sert le lanceur, muet, puis retombe (VDM 39 l.43)', () => {
    const combat = lancer(auCombat(mort(60)), 'cercueil-de-jade', { cible: 'c' });
    expect(vivant(combat)).toEqual([true, 60]);
    expect([campOf(combat.qui('c')), combat.qui('c').activeEffects?.find((e) => e.allegeance)?.allegeance?.conducteur, combat.qui('c').traits?.map((x) => x.id)]).toEqual([campOf(combat.qui('l')), 'l', ['sans-parole']]);
    lever(combat, 'cercueil-de-jade');
    expect(vivant(combat)[0]).toBe(false);
  });

  it('Cercueil de Jade : un vivant, ou un mort de la veille, ne se relève pas (VDM 39 l.43)', () => {
    const vif = auCombat(E('c', 4));
    vif.banc.getState().incanterLeSort('l', 'cercueil-de-jade');
    cliquerSurLeCombattant(vif.banc.getState, 'c', { confirm: true });
    expect(incantationEnCours(vif.banc.getState())).toBeNull();
    expect(vivant(lancer(auCombat(mort(61)), 'cercueil-de-jade', { cible: 'c' }))).toEqual([false, 0]);
  });

  it('Chant revigorant : les seuls végétaux guérissent et gagnent les DR (VDM 39 l.63)', () => {
    const plante = { groups: ['vegetal'], wounds: { ...blessuresDeBase(60), current: 40 } } as Partial<Combatant>;
    const c = lancer(auCombat(E('p', 3, plante), E('chair', 5, { wounds: { ...blessuresDeBase(60), current: 40 } })), 'chant-revigorant', { en: { x: 4, y: 4 } });
    const dr = (id: string) => drDesEffets(c.qui(id), { skill: { id: 'calme' } }, CAT).map((l) => l.dr);
    expect([c.qui('p').wounds.current, c.qui('chair').wounds.current, dr('p'), dr('chair')]).toEqual([40 + c.dr, 40, [c.dr], []]);
  });

  it('Chute de feuilles : −2 DR aux projectiles, rien au corps à corps (VDM 39 l.74)', () => {
    const { qui } = lancer(auCombat(), 'chute-de-feuilles');
    expect(passiveMods(qui('l'), CAT).map(({ op }) => op).filter((op) => op.op === 'incomingAttackMod')).toEqual([{ op: 'incomingAttackMod', mode: 'distance', amount: -2, unite: 'dr' }]);
  });

  it.each([['au pas', 2, 0], ['à plus de la moitié du Mouvement', 7, 1]] as const)('Cri de guerre du Druide : traverser la Forêt de Sang %s (VDM 39 l.94)', (_, pas, pions) => {
    const c = lancer(auCombat(E('c', 20)), 'cri-de-guerre-du-druide', { en: { x: 12, y: 4 } });
    expect(zones(c)[0].duration).toEqual({ scale: 'permanent' });
    const b = c.banc.getState().battle!;
    c.banc.setState({ battle: { ...b, turn: b.order.indexOf('c') } });
    const depart = 20, chemin = Array.from({ length: pas + 1 }, (_x, i) => ({ x: depart - i, y: 4 }));
    menerLeCouple(c.banc.getState, c.banc.setState, c.qui('c'), chemin, chemin.slice(1));
    draineCascade(c.banc.getState, 10, () => RATE);
    expect(stacks(c.qui('c'), COND.hemorragique, CAT)).toBe(pions);
  });

  it.each([[30, [], 30], [30, ['hauteur-3'], 90], [90, ['hauteur-3'], 200]] as const)('Escalier en colimaçon : à %i de Force Mentale et %j (VDM 39 l.150)', (fm, prises, metres) => {
    const combat = auCombat();
    combat.qui('l').characteristics['force-mentale'] = fm;
    expect(altitudeDe(lancer(combat, 'escalier-en-colimacon', { prises: [...prises] }).qui('l'), CAT)).toBe(metres);
  });

  it('Escalier en colimaçon : un autre sorcier qui connaît le Sort gravit l’escalier, son Test réussi, et en redescend avec lui (VDM 39 l.150)', () => {
    const monte = (de: number) => {
      const c = lancer(auCombat(E('v', 4, { spells: ['escalier-en-colimacon'], skills: [{ id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 20 }] }, 'groupe'), E('h', 5, {}, 'groupe'), E('loin', 20, { spells: ['escalier-en-colimacon'] }, 'groupe'), E('e', 3, { spells: ['escalier-en-colimacon'] })), 'escalier-en-colimacon');
      const gestes = (id: string) => gestesDesEffets(c.qui(id)).map((g) => g.id);
      expect(['l', 'v', 'h', 'loin', 'e'].map((id) => gestes(id).length)).toEqual([0, 1, 0, 0, 0]);
      jouerLeGeste(c, 'escalier-en-colimacon', 'v', de);
      return { c, gestes };
    };
    const hauteurs = (c: Combat) => ['l', 'v'].map((id) => c.qui(id).pos!.h ?? 0);
    expect(hauteurs(monte(RATE).c)).toEqual([30, 0]);
    const { c, gestes } = monte(REUSSIT);
    expect([hauteurs(c), gestes('v'), c.banc.getState().battle!.movementUsed > 0, c.banc.getState().battle!.acted]).toEqual([[30, 30], [], true, false]);
    lever(c, 'escalier-en-colimacon');
    c.banc.setState((s) => ({ battle: { ...s.battle! } }));
    expect([hauteurs(c), gestes('v'), narrees('escalier-en-colimacon')]).toEqual([[0, 0], [], 0]);
  });

  it('Geyser : l’eau de source est là pour la journée (VDM 39 l.186)', () => {
    const c = lancer(auCombat(E('c', 4)), 'geyser', { en: { x: 4, y: 4 } });
    expect(JSON.stringify(c.qui('l').activeEffects ?? [])).toContain('"eauAssuree":true');
    const mare = () => { const s = c.banc.getState().scene!; return [tileAt(s, 4, 4), tileAt(s, 9, 4)]; };
    const terre = mare()[1];
    expect(mare()).toEqual(['eau-peu-profonde', terre]);
    passerLeRound(c);
    expect(mare()).toEqual(['eau-peu-profonde', terre]);
  });
});
