/** « Sur la défensive » : la garde se prend dans une Compétence, et ne sert que ses Tests de défense. LDB 13 l.110 ; CRB 034 l.43 */
import { describe, expect, it } from 'vitest';
import { testScene } from '../scenes/test-fixture';
import { defenseModifiers } from '../engine/combat';
import { refDeRegle } from '../engine/reglesChiffrees';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { offresDeLActif } from './actionRegistry';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { contreSortUni } from './combat/contreSort';
import { reactionDe } from './combatManeuvers';
import { combatDeLElan, DUEL_4E, DUEL_5E, herosDeLElan } from './elanDuDuel.testkit';

const GARDE = refDeRegle('sur-la-defensive');
const LANGUE = { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 } as const;

describe.each([['4e', DUEL_4E, 'mods', 20], ['5e', DUEL_5E, 'modsDR', 2]] as const)('Sur la défensive, cœur %s', (_, catalogue, colonne, montant) => {
  let banc: Banc;
  const vif = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  function combat(magicien = false): Combatant {
    banc = ouvrirLeBanc({ catalogue: catalogue as Catalogue, desFixes: false });
    const { H: [H] } = combatDeLElan(banc, testScene(), [herosDeLElan(), herosDeLElan('A')], 1);
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), acted: false } });
    if (magicien) vif(H.id).skills = [...vif(H.id).skills, { ...LANGUE }];
    return vif(H.id);
  }
  const offres = (c: Combatant) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: c, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, catalogue: s.catalogue, state: s }).filter((o) => o.actionId === 'defensive');
  };
  const lignes = (m: { mods?: readonly { ref?: unknown; value: number }[]; modsDR?: readonly { ref?: unknown; dr: number }[] }) =>
    (colonne === 'mods' ? (m.mods ?? []).filter((l) => JSON.stringify(l.ref) === JSON.stringify(GARDE)).map((l) => l.value)
      : (m.modsDR ?? []).filter((l) => JSON.stringify(l.ref) === JSON.stringify(GARDE)).map((l) => l.dr));

  it('s’offre dans la Parade et l’Esquive, et dans la Langue (Magick) de qui peut dissiper', () => {
    expect(offres(combat()).map((o) => o.args.skillId)).toEqual(['corps-a-corps', 'esquive']);
    expect(offres(combat(true)).map((o) => o.args.skillId)).toEqual(['corps-a-corps', 'esquive', 'langue']);
  });

  it('ne sert que les Tests de défense de la Compétence choisie', () => {
    const H = combat(true);
    const cat = banc.getState().catalogue;
    banc.getState().prendreLaDefensive('esquive');
    const garde = vif(H.id);
    expect(lignes(defenseModifiers(garde, 'esquive', undefined, undefined, cat))).toEqual([montant]);
    expect(lignes(defenseModifiers(garde, 'parade', undefined, undefined, cat))).toEqual([]);
    const jet = contreSortUni([garde], [garde.id], cat);
    expect('refus' in jet ? jet : lignes(jet)).toEqual([]);
  });

  it('dans la Langue (Magick), sert le Contre-sort et nulle parade', () => {
    const H = combat(true);
    const cat = banc.getState().catalogue;
    banc.getState().prendreLaDefensive('langue');
    const garde = vif(H.id);
    const jet = contreSortUni([garde], [garde.id], cat);
    expect('refus' in jet ? jet : lignes(jet)).toEqual([montant]);
    expect(lignes(defenseModifiers(garde, 'parade', undefined, undefined, cat))).toEqual([]);
  });

  it('une Compétence dont il ne peut se garder est refusée', () => {
    const H = combat();
    banc.getState().prendreLaDefensive('langue');
    expect([vif(H.id).defensiveStance, banc.getState().battle!.acted]).toEqual([undefined, false]);
  });

  it('la réaction à une manœuvre teste la Compétence dont il se garde', () => {
    const H = combat();
    expect(reactionDe(H, 'esquive', banc.getState().catalogue, [H])?.teste).toEqual({ skill: { id: 'esquive' } });
  });

  it('la réaction d’Initiative porte les États de qui résiste, sa base nue départage. LDB 16 l.13 ; LDB 12 l.160', () => {
    const H = combat(), cat = banc.getState().catalogue;
    const sain = reactionDe(H, 'init', cat, [H])!;
    const sonne = reactionDe({ ...H, conditions: [{ id: 'sonne', value: 1 }] }, 'init', cat, [H])!;
    expect([sonne.valeur - sain.valeur, sonne.base - sain.base]).toEqual([colonne === 'mods' ? -10 : 0, 0]);
  });
});
