/** Un coffre et un Effet de scène tirent un artefact sur la table racine, par la porte des dés. ADE II 21 l.23-41 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import type { ItemInstance } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { poserBattleRng } from './battleRng';
import { validateScene } from './validateScene';
import { flowFromEffects } from './monde/flow';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { applyEffects } from './effets/effets';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { emptyScene } from './monde/sceneNeuve';

const TIRER: Effect = { type: 'ops', on: 'heros', heroId: 'a', ops: [{ op: 'rollTable', table: { id: 'artefacts-magiques' } }] };

/** La salle du coffre et son héros. */
function salle() {
  const banc = ouvrirLeBanc();
  const scene = emptyScene('salle-du-coffre', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  scene.entities.push({ id: 'coffre', kind: 'prop', decor: { id: 'caisse' }, pos: { x: 1, y: 0 }, label: 'Coffre', usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([TIRER]) }] } });
  banc.setState({ party: [combattantDeTest({ id: 'a', label: 'Aldric', camp: 'groupe', wounds: blessuresDeBase(12), items: [] })] });
  return { banc, scene };
}
const embrasee = (objets: readonly ItemInstance[] | undefined) => {
  expect(objets?.map((o) => [o.trappingId, o.identified])).toEqual([['dague', false]]);
  expect(objets![0].qualities.map((q) => q.id)).toContain('embrasee');
};

describe('un artefact au hasard dans une scène', () => {
  it('la scène se valide', () => {
    expect(validateScene([salle().scene]).filter((w) => w.level === 'error')).toEqual([]);
  });
  it('le coffre fouillé donne l’arme tirée, non identifiée, sans dire son atout', () => {
    const { banc, scene } = salle();
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 } });
    poserBattleRng(deDeLaPartie(desEnSuite([43, 55, 24, 1, 1])));
    banc.getState().interagirAvecLEntite('coffre');
    draineCascade(banc.getState);
    embrasee(banc.getState().party[0].items);
    expect(JSON.stringify(banc.getState().journal)).not.toMatch(/embrasee|Embrasée/);
  });
  it('un Effet de scène la donne aussi', () => {
    const { banc, scene } = salle();
    banc.getState().lancerLaScene(scene);
    poserBattleRng(deDeLaPartie(desEnSuite([43, 55, 24, 1, 1])));
    applyEffects(banc.getState, banc.setState, [TIRER]);
    draineCascade(banc.getState);
    embrasee(banc.getState().party[0].items);
  });
});

describe('la Flamme éternelle : enchantement temporaire (ADE II 21 l.287-295)', () => {
  it('82 devient 41, la lame est robuste seize jours, et le journal n’en dit pas la durée', () => {
    const { banc, scene } = salle();
    const hache = itemFromTrappingById('arme-simple', idsDeTest)!;
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, items: [hache] })) });
    banc.getState().lancerLaScene(scene);
    poserBattleRng(deDeLaPartie(desEnSuite([16, 82])));
    const debut = banc.getState().gameTime;
    const flamme: Effect = { type: 'ops', on: 'heros', heroId: 'a', pendantJours: { dice: { n: 1, sides: 100 } }, ops: [{ op: 'rollTable', table: { id: 'atouts-d-arme-magique' }, diviseur: 2 }] };
    applyEffects(banc.getState, banc.setState, [flamme], undefined, 'Flamme éternelle', { heroId: 'a', objet: { uid: hache.uid } } as never);
    draineCascade(banc.getState);
    const qualites = () => banc.getState().party[0].items![0].qualities;
    expect(qualites()).toEqual([{ id: 'robuste-de-ghyran', jusquA: debut + 16 * MINUTES_PER_DAY }]);
    expect(banc.getState().journal.map((e) => JSON.stringify(e)).filter((l) => /\b16\b/.test(l))).toEqual([]);
    banc.setState({ gameTime: debut + 16 * MINUTES_PER_DAY });
    expect(qualites()).toEqual([]);
  });
});
