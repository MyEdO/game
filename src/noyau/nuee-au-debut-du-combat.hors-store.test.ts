/** La zone qu'un Trait lève à l'ouverture du combat, autour de qui le porte. Lustria 70 l.19 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { spellOps } from '../engine/flowCore';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { commencerLeCombatDe } from './combat/entreeEnLice';
import { draineCascade } from './cascade.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { prisesDuRound } from './monde/zones';

describe('le Trait qui lève un nuage au début du combat', () => {
  it('le pose sur son porteur, à sa durée tirée, et n’y prend ni lui ni qui a le sang froid', () => {
    const banc = ouvrirLeBanc();
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const cat = banc.getState().catalogue;
    const trait = garanti(collectionDuCatalogue('traits', cat).find((x) => (x.effects ?? []).some((e) => e.trigger === 'onCombatStart' && spellOps(e.flow, 'target').some((o) => o.op === 'zone'))), 'zone', 'Trait');
    E.traits = [{ id: trait.id }];
    lesDesA(4, 50, () => commencerLeCombatDe(banc.getState, banc.setState, [E.id]));
    draineCascade(banc.getState);
    const { battle, scene } = banc.getState();
    expect(battle!.zones).toHaveLength(1);
    const pris = () => prisesDuRound(battle!.zones![0], battle!.combatants, scene, cat).map((p) => p.cible.id);
    H.pos = { ...E.pos! };
    expect(pris()).toEqual([H.id]);
    H.traits = [{ id: 'a-sang-froid' }];
    expect(pris()).toEqual([]);
  });
});
