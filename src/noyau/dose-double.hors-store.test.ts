/** Un ogre ne ressent une drogue ou un poison qu'à double dose. ADE II 12 l.106 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { dosesPourUnEffet, usageDePoison } from '../engine/consumables';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, Weapon } from '../engine/types';
import { catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { fireTriggers } from './triggeredEffects';

const cat = catalogueDuProcessus();
const OGRE = collectionDuCatalogue('traits', cat).find((t) => t.capabilities?.facteurDeDose)!;
const trappings = collectionDuCatalogue('trappings', cat);
/** Les ops que prendre `objet` applique, aucune s'il ne s'écrit pas en un effet. */
const opsDe = ({ consumable: c }: (typeof trappings)[number]) => (c && 'kind' in c && c.kind === 'effet' && c.effet.type === 'ops' ? c.effet.ops : []);
const [DROGUE, HERBE] = ['drogues-et-poisons', 'herbes-et-potions'].map((famille) =>
  trappings.find((o) => o.subType?.id === famille && opsDe(o).length && !opsDe(o).some(({ op }) => op === 'augmentWeapon') && !o.doses && !o.consumableDuration && !o.fabrication)!);
/** Le premier enduit de lame, son Test hors de la garde des Blessures infligées. */
const ENDUIT = trappings.filter((o) => o.subType?.id === 'drogues-et-poisons').flatMap(opsDe).flatMap((o) => (o.op === 'augmentWeapon' ? o.onHitEffects ?? [] : []))
  .flatMap((e) => (e.flow.kind === 'si' && e.flow.alors.kind === 'test' && usageDePoison(e.flow.alors) ? [{ ...e, flow: e.flow.alors }] : [])).slice(0, 1);
const porteur = (id: string, over: Partial<Combatant> = {}) => combattantDeTest({ id, label: id, groups: ['humain', 'vivant'], wounds: blessuresDeBase(20), ...over });
const ogre = { traits: [{ id: OGRE.id }] } as Partial<Combatant>;

describe('la double dose (ADE II 12 l.106)', () => {
  const prendre = (id: string, qty: number, over: Partial<Combatant> = {}) => {
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [porteur('h', { camp: 'groupe', items: [{ ...itemFromTrappingById(id, idsDeTest)!, uid: 'x', qty }], ...over })], gameTime: 720 } });
    poserBattleRng(deDeLaPartie(deFixe(50)));
    const { refus } = ditParLeGeste(banc, () => banc.actions.utiliserLObjet('x'));
    return [refus?.motif ?? null, banc.getState().party[0].items?.[0]?.qty ?? 0];
  };
  it('une drogue en demande deux d’un coup ; une seule se refuse', () => {
    expect([prendre(DROGUE.id, 3), prendre(DROGUE.id, 3, ogre), prendre(DROGUE.id, 1, ogre)]).toEqual([[null, 2], [null, 1], ['dosesInsuffisantes', 1]]);
  });
  it('hors des drogues et des poisons, une dose suffit', () => {
    expect(prendre(HERBE.id, 3, ogre)).toEqual(prendre(HERBE.id, 3));
  });

  it('le poison d’une lame, une seule dose, ne l’atteint pas', () => {
    const arme: Weapon = { label: 'Lame enduite', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], onHitEffects: ENDUIT };
    const touche = (over: Partial<Combatant>) => {
      const victim = porteur('v', over);
      const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [victim] } });
      poserBattleRng(deDeLaPartie(deFixe(99)));
      fireTriggers(banc.getState, porteur('a'), 'onHit', { victim, weapon: arme, woundsDealt: 3 });
      return victim.conditions.length > 0;
    };
    expect([touche({}), touche(ogre)]).toEqual([true, false]);
  });

  it('sous le cœur qui compte les doses à la Taille, le Trait n’y ajoute rien (CRB 040 l.11)', () => {
    expect([dosesPourUnEffet(ogre, cat), dosesPourUnEffet(ogre, catalogueDuJeu5e())]).toEqual([2, 1]);
  });
});
