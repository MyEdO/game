/** CRB 038 l.57-59 ; CRB 086 l.216+228+232+250 */
import { expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { compteDuCoup } from './toucheResolue';
import { peutRetenirSesCoups, profilDuCoup } from './combat';
import { type AttackResult, naitreLaTouche } from './modeDeCombat';
import { blesseDeTest, combattantDeTest } from './combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from './journal.testkit';
import type { Weapon } from './types';

const livre = {
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'qualities.json': ['devastatrice', 'taille', 'perforante', 'empaleuse', 'assommante'].map((id) => ({
    id, type: 'qualities' as const, label: id, subType: 'arme' as const, polarite: 'atout' as const,
    source: { book: 'core-rulebook-5e', page: 171 }, capabilities: { withheldOnRestraint: id !== 'assommante' },
  })),
} satisfies LivreDeTest;
const cat = composer(livre, { coeur: '5e', regles: {} });
const arme: Weapon = {
  label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 4 },
  qualities: [{ id: 'devastatrice' }, { id: 'taille' }, { id: 'perforante' }, { id: 'empaleuse' }, { id: 'assommante' }],
};

it('la retenue ignore les critiques du dépassement sans réduire la perte ordinaire', () => {
  const cible = blesseDeTest(1, { camp: 'groupe' });
  const coup: AttackResult = naitreLaTouche({
    attackerRoll: 44, netSL: 1, critical: false, location: 'corps', woundsLost: 4,
    advantageTo: 'attaquant', defenderDefeated: true, issue: TOUCHE_DE_TEST,
  }, 'gardee');
  const attaquant = combattantDeTest({ id: 'a' });
  expect(compteDuCoup(coup, arme, attaquant, cible, 0, cat).compte.critiques).toEqual([{ origine: 'depassement', overkill: 3 }]);
  expect(compteDuCoup({ ...coup, retenu: true }, arme, attaquant, cible, 0, cat).compte).toMatchObject({ critiques: [], blessures: 4 });
});

it('seuls les atouts désignés sont perdus et Assommante reste active', () => {
  expect(profilDuCoup(arme, true, cat).qualities).toEqual([{ id: 'assommante' }]);
  expect(arme.qualities).toHaveLength(5);
  expect(peutRetenirSesCoups(arme, cat)).toBe(true);
  expect(peutRetenirSesCoups({ ...arme, type: 'distance', range: 60 }, cat)).toBe(false);
  expect(peutRetenirSesCoups({ ...arme, onHitEffects: [{
    trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } },
  }] }, cat)).toBe(false);
});
