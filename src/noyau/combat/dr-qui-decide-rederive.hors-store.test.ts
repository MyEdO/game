/** Une attaque re-dérivée (`rederiveAttack`) compte une seule fois les DR de l'échange que portent ses lignes. LDB 12 l.160 ; LDB 17 l.24 ; #1152 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { getTestPolicy } from '../../engine/testPolicy';
import { bumpSL } from '../../engine/tests';
import type { Weapon } from '../../engine/types';
import { rederiveAttack } from './jetDAttaque';
import { hydrateAttackTR } from '../../engine/modificateursDAttaque';
import { resolveMelee, resolveRanged } from '../../engine/toucheResolue';

type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
const phase = (id: string, p: 'attaque' | 'attaqueReussie' | 'defenseAdverse' | 'testRate', drMod: number): Qualite =>
  ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('4e'), passive: [{ op: 'weaponRollMod', phase: p, drMod }] }) as Qualite;
const CAT = catalogueAvec({ 'qualities.json': [phase('imprecise-fx', 'attaque', -1), phase('pointue-fx', 'attaqueReussie', 2), phase('lente-fx', 'defenseAdverse', 1), phase('peu-fiable-fx', 'testRate', -1)] }, { regles: {}, coeur: '4e' });
const arme = (type: Weapon['type'], ...qualites: string[]): Weapon =>
  ({ uid: type, label: 'Arme de fixture', type, damage: { plusBF: true, flat: 2 }, ...(type === 'distance' ? { range: 30 } : {}), qualities: qualites.map((id) => ({ id })), hand: 'main', hands: 1 });

describe('une attaque re-dérivée au même jet rend le même coup, lignes comprises', () => {
  for (const type of ['melee', 'distance'] as const) for (const defense of ['parade', 'aucune'] as const) {
    it.each([[12, 31], [71, 31], [12, 97], [88, 72]])(`${type}, défense ${defense} : dés %i et %i`, (attaque, contre) => {
      const w = arme(type, 'imprecise-fx', 'pointue-fx', 'lente-fx', 'peu-fiable-fx');
      const a = combattantDeTest({ id: 'a', weapons: [w] });
      const d = combattantDeTest({ id: 'd', camp: 'ennemis', weapons: [arme('melee', 'peu-fiable-fx')] });
      const des = { attaque, defense: contre };
      const r = type === 'melee' ? resolveMelee(a, d, w, des, { defense }, CAT)
        : resolveRanged(() => undefined, a, d, w, des, 3, undefined, undefined, defense === 'aucune' ? undefined : { mode: defense }, 2, false, undefined, { deFace: true }, CAT);
      const rejouer = (by: number) => rederiveAttack(() => undefined, { scene: null, battle: null } as never, a, d, { attackerId: 'a', targetId: 'd', weapon: w, result: r, distanceTiles: 3 } as never, bumpSL(hydrateAttackTR(r.attackerDetail!, CAT), by, getTestPolicy(CAT)), CAT);
      const vu = (x: typeof r) => [x.hit, x.netSL, x.damage, x.attackerDetail!.sl, x.attackerDetail!.modsDR, x.defenderDetail?.sl, x.defenderDetail?.modsDR];
      expect(vu(rejouer(0))).toEqual(vu(r));
      expect(rejouer(1).attackerDetail!.sl).toBe(r.attackerDetail!.sl + 1);
    });
  }
});
