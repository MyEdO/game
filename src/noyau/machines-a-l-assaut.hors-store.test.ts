import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Possession } from '../engine/possession';
import { garanti } from '../lib/garanti';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc } from './banc.testkit';
import { finalizeBattle } from './combatFlow';
import { buildScene } from './mapSpec';
import { unitIdsOfKind, catalogEntryOf } from '../engine/articles';
import { livrerLUnite } from './merchantFlow';
import { inBattleId } from './monde/combatants';

const MACHINE = 'pos-belier';

/** Le groupe de quatre héros devant une porte, son premier propriétaire d'un bélier, dans une rencontre où `siege` donne l'assaut. */
function devantLaPorte(siege: 'groupe' | 'ennemis' | undefined) {
  const banc = ouvrirLeBanc({ graine: 2 });
  const party = groupeDeScenario(idsDeTest, 'soldat', 'chasseur', 'sorcier', 'tueur');
  banc.setState({ party });
  banc.actions.lancerLaScene(buildScene({
    id: 'devant-la-porte', label: 'Devant la porte', size: [14, 18], terrain: 'pave', ambientLight: 'jour', heroStart: [6, 10],
    walls: [{ x: 6, y: 5, side: 'N', structure: 'porte-de-ville' }],
    encounters: [{ id: 'assaut', ...(siege ? { siege } : {}), enemies: [{ creature: { id: 'gobelin' }, pos: { x: 6, y: 2 } }] }],
  }));
  const belier: Possession = { uid: MACHINE, nature: 'engin', trappingId: 'belier-ade2', ownerId: party[0].id, location: { kind: 'avec-son-proprietaire' }, items: [] };
  banc.setState({ possessions: [belier] });
  banc.actions.lancerLeCombat('assaut');
  const battle = garanti(banc.getState().battle, 'assaut', 'bataille');
  return { banc, party, battle, machine: inBattleId(battle, MACHINE) };
}

describe('une machine de siège possédée entre en bataille (MyEdO/game#7632)', () => {
  it('le camp qui donne l’assaut amène son bélier sous l’uid de sa possession, son propriétaire pour chef, son équipe avec lui', () => {
    const { battle, party, machine } = devantLaPorte('groupe');
    expect(machine).toMatchObject({ kind: 'heros', pos: { x: 6, y: 10 } });
    expect(machine!.postes![0].crewIds).toEqual(party.map((h) => h.id));
    const servants = party.map((h) => garanti(inBattleId(battle, h.id), h.id, 'servant'));
    expect(servants.map((h) => h.mannedPoste?.item.uid)).toEqual(party.map(() => machine!.postes![0].item.uid));
    expect(servants.map((h) => h.weapons.some((w) => w.uid === machine!.postes![0].item.uid)), 'le chef seul manie la pièce').toEqual([true, false, false, false]);
  });

  it('hors de l’assaut de son camp, la machine reste à l’arrière', () => {
    expect([devantLaPorte(undefined).machine, devantLaPorte('ennemis').machine]).toEqual([undefined, undefined]);
  });

  it('la bataille finie, la possession revient intacte ; détruite, elle l’est au registre', () => {
    for (const detruite of [false, true]) {
      const { banc, machine } = devantLaPorte('groupe');
      if (detruite) machine!.dead = true;
      finalizeBattle(banc.getState, banc.setState);
      expect(!!banc.getState().possessions.find((p) => p.uid === MACHINE)!.destroyed).toBe(detruite);
    }
  });
});

describe('un engin de siège s’achète (MyEdO/game#7632)', () => {
  it('son article porte le prix du livre et l’unité `engin` ; livré, il est la possession de son acheteur', () => {
    const banc = ouvrirLeBanc();
    const [hero] = groupeDeScenario(idsDeTest, 'soldat');
    banc.setState({ party: [hero], possessions: [] });
    const { catalogue } = banc.getState();
    expect(unitIdsOfKind('engin', catalogue)).toContain('belier-ade2');
    const article = garanti(catalogEntryOf('belier-ade2', catalogue), 'belier-ade2', 'article');
    expect(article).toMatchObject({ price: { gold: 10, silver: 0, brass: 0 }, availability: 'limitee', unit: { kind: 'engin', id: 'belier-ade2' } });
    livrerLUnite(banc.getState, banc.setState, article.unit!, hero.id, 'test');
    expect(banc.getState().possessions).toMatchObject([{ nature: 'engin', trappingId: 'belier-ade2', ownerId: hero.id, location: { kind: 'avec-son-proprietaire' } }]);
  });
});
