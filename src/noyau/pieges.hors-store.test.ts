/** Les pièges d'une bataille à scénario : posés au déploiement, ignorés de l'adversaire, déclenchés, vus, cherchés, désarmés, rendus. CRB 027 l.100-180 */
import { beforeEach, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { OpsCtx } from '../engine/ops/contexte';
import type { Combatant } from '../engine/types';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { CampDeLaRencontre } from '../engine/relations';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { applyZoneCrossings } from './combatPlacement';
import { deuxCompagnies } from './compagnies.testkit';
import { engage } from './creation/engagement.testkit';
import type { IdDeCombattantAPlacer, IdDeSorteDePiege } from './designations';
import { buildScene } from './mapSpec';
import { casesDuPiege, crochetDesPieges, gestesDesPieges, leverLesPieges, piegesAPoser } from './pieges';

const GROUPE = ['b1', 'b2'], ADVERSES = ['c1', 'c2'];
const cat = composer(BIBLIOTHEQUE, { coeur: '5e', regles: {} }), PIEGEAGE = idDeFixtureSousCatalogue('skill', 'piegeage', undefined, cat);

/** Deux bandes face à face, les camps `piegeurs` ayant eu le temps de piéger ; `b1` et `c1` ont la valeur `valeur` en Piégeage et un piège à homme. */
function face(piegeurs: CampDeLaRencontre[], valeur = 95) {
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { tailleDuGroupe: 2 } });
  const get = banc.getState, { candidats } = deuxCompagnies(get);
  for (const id of GROUPE) get().recruterLeHeros(engage(id, id, cat));
  for (const id of ADVERSES) get().recruterLeHeros(engage(id, id, cat), candidats);
  const equiper = (h: Combatant): Combatant => (h.id.endsWith('2') ? h : {
    ...h, skills: [...h.skills.filter((x) => x.id !== PIEGEAGE), { id: PIEGEAGE, characteristic: 'dexterite', advances: valeur - h.characteristics.dexterite }],
    items: [...h.items ?? [], garanti(itemFromTrappingById('piege-a-homme', get().forgerUnId, undefined, undefined, cat), h.id, 'piège')],
  });
  banc.setState((e) => ({ party: e.party.map(equiper), compagnies: e.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: equiper(m.heros) })) })) }));
  const s = buildScene({ id: 'plateau', label: 'Plateau', size: [24, 12], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [21, 2] }, encounters: [{ id: 'duel' }],
    walls: [{ x: 12, y: 5, side: 'E' as const, door: true as never }] });
  get().lancerLaScene({ ...s, encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' } })) });
  get().lancerLeCombat('duel', undefined, {
    camps: { groupe: [{ compagnie: get().compagnieDuGroupe, membres: GROUPE }], adverses: [[{ compagnie: candidats, membres: ADVERSES }]] },
    scenario: { label: 'Escarmouche', annonce: { groupe: 'Tenez.', ennemis: 'Tenez.' }, objets: [], aFouiller: [], aguerris: [], piegeurs },
  });
  draineCascade(get);
  const de = (id: string) => get().battle!.combatants.find((c) => c.id === id)!;
  const pieges = () => (get().battle!.zones ?? []).filter((z) => z.piege);
  const poser = (id: string, sorte: string, x: number, y: number, de = 42) => lesDesA(5, de, () => get().poserUnPiege(id as IdDeCombattantAPlacer, sorte as IdDeSorteDePiege, { x, y }));
  return { banc, get, de, pieges, poser };
}

beforeEach(() => seedBattleRng(7));

describe('les pièges au déploiement', () => {
  it('le livre en a cinq', () => {
    expect(entreeDe('regles', 'pieges', cat)!.pieges!.sortes.map((s) => s.id)).toEqual(['seau-d-ordures', 'fosse-couverte', 'piege-a-homme', 'pierre-suspendue', 'lame-a-ressort']);
  });

  it('seul un piégeur formé, d’un camp qui en a eu le temps, en pose ; le seau ne va qu’à une porte, le piège à homme veut le sien', () => {
    expect(piegesAPoser(face([]).get(), 'b1')).toEqual([]);
    const { get } = face(['groupe']);
    expect(piegesAPoser(get(), 'b2')).toEqual([]);
    expect(piegesAPoser(get(), 'b1').map((s) => s.id)).toEqual(expect.arrayContaining(['seau-d-ordures', 'fosse-couverte', 'piege-a-homme', 'pierre-suspendue']));
    expect(casesDuPiege(get(), 'b1', 'seau-d-ordures').map(({ x, y }) => [x, y])).toEqual([[12, 5], [13, 5]]);
    expect(Math.max(...casesDuPiege(get(), 'b1', 'fosse-couverte').map(({ x }) => x))).toBeLessThan(21);
  });

  it('posé, il prend son objet, n’est connu que des siens, et le piégeur n’en pose plus', () => {
    const { get, de, pieges, poser } = face(['groupe']);
    poser('b1', 'piege-a-homme', 10, 5);
    expect(get().battle!.scenario!.pieges!.poses).toEqual([{ poseur: 'b1', camp: 'groupe', sorte: 'piege-a-homme', issue: 'pose' }]);
    expect(pieges().map((z) => [z.tiles[0].x, z.tiles[0].y, z.piege!.connus])).toEqual([[10, 5, ['groupe']]]);
    expect(de('b1').items!.some((i) => i.trappingId === 'piege-a-homme')).toBe(false);
    expect(piegesAPoser(get(), 'b1')).toEqual([]);
  });

  it('une bande menée par le jeu pose le sien à l’ouverture', () => {
    const { pieges } = face(['ennemis']);
    expect(pieges().map((z) => z.piege!.poseur)).toEqual(['c1']);
  });
});

describe('les pièges au combat', () => {
  const engagee = () => {
    const f = face(['groupe']);
    f.poser('b1', 'piege-a-homme', 10, 5);
    f.get().fenetreValider('debutDuRound');
    return f;
  };

  it('qui ne le voit pas le déclenche, blessé, Empêtré et Surpris à sa case ; les siens passent', () => {
    const { get, banc, de, pieges } = engagee();
    applyZoneCrossings(get, banc.setState, de('b2'), { x: 9, y: 5 }, [{ x: 10, y: 5 }, { x: 11, y: 5 }]);
    expect(pieges()).toHaveLength(1);
    const c1 = de('c1');
    c1.characteristics = { ...c1.characteristics, initiative: 1 };
    c1.skills = c1.skills.filter((s) => s.id !== 'perception');
    lesDesA(5, 90, () => { applyZoneCrossings(get, banc.setState, c1, { x: 12, y: 5 }, [{ x: 11, y: 5 }, { x: 10, y: 5 }, { x: 9, y: 5 }]); draineCascade(get); });
    expect(pieges()).toEqual([]);
    expect(de('c1').pos).toMatchObject({ x: 10, y: 5 });
    expect(de('c1').conditions.map((x) => x.id)).toEqual(expect.arrayContaining(['empetre', 'surpris']));
    expect(de('c1').wounds.current).toBeLessThan(de('c1').wounds.max);
  });

  it('qui le voit l’apprend à son camp, et nul des siens ne le déclenche plus', () => {
    const { get, banc, de, pieges } = engagee();
    const c1 = de('c1');
    c1.characteristics = { ...c1.characteristics, initiative: 200 };
    lesDesA(5, 20, () => { applyZoneCrossings(get, banc.setState, c1, { x: 11, y: 5 }, [{ x: 10, y: 5 }, { x: 9, y: 5 }]); draineCascade(get); });
    expect(pieges()[0].piege!.connus).toEqual(['groupe', 'ennemis']);
    expect(de('c1').conditions.some((x) => x.id === 'empetre')).toBe(false);
  });

  it('qui cherche trouve à sa portée ce que son Test suffit à voir, et le dit quand il ne repère rien', () => {
    const { get, banc, de, pieges } = engagee();
    const chercher = (x: number, sl: number) => {
      de('c1').pos = { x, y: 5, z: 0 };
      return crochetDesPieges(get, banc.setState).onPiegeAlentour({ op: 'piegeAlentour', geste: 'chercher' }, de('c1'), { issue: { sl } } as OpsCtx).map((e) => e.sorte === 'geste' && e.geste.verbe);
    };
    expect(chercher(20, 9)).toEqual(['neRepererAucunPiege']);
    expect(pieges()[0].piege!.connus).toEqual(['groupe']);
    expect(chercher(11, 9)).toEqual(['repererLePiege']);
    expect(pieges()[0].piege!.connus).toEqual(['groupe', 'ennemis']);
  });

  it('le camp d’en face peut chercher, le piégeur désarme le sien avec Avantage, et l’objet revient au sol', () => {
    const { get, banc, de, pieges } = engagee();
    const gestes = (id: string) => gestesDesPieges(get(), de(id), cat).map((g) => g.effet.label);
    expect(gestes('c1')).toEqual(['Chercher un piège']);
    expect(gestes('b1')).toEqual([]);
    de('b1').pos = { x: 9, y: 5, z: 0 };
    expect(gestes('b1')).toEqual(['Désarmer : Piège à homme']);
    leverLesPieges(get, banc.setState);
    expect(pieges()).toEqual([]);
    expect(Object.values(get().objetsAuSol).flat().map((i) => i.trappingId)).toEqual(['piege-a-homme']);
  });
});
