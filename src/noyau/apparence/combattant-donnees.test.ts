/**
 * GARDES GÉNÉRIQUES DU DESSIN D'UN COMBATTANT SUR LES DONNÉES LIVRÉES (#5410).
 * Question : toute créature du Bestiaire (`creatureToCombatant`) → le plan de bestiaire de son espèce → se dessine-t-elle
 * d'une seule façon (base humanoïde `porteeDuCombattant`, ou corps de générateur `formeDuCombattant`), sauf espèce omise ?
 * Primitives : `porteeDuCombattant`, `formeDuCombattant`, `creatureToCombatant`, sous `catalogueDuProcessus`.
 * Périmètre : toutes les entrées de `creatures.json` ; le décompte vivant va au message.
 * Angles morts : les statblocs et PNJ de carrière, dont l'espèce s'auteure en scène.
 * Baseline : aucune.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { creatureToCombatant } from '../monde/spawn';
import { formeDuCombattant, porteeDuCombattant } from './combattant';

describe('le dessin des créatures livrées', () => {
  it('toute créature a un plan omis, ou exactement une base humanoïde ou un corps de générateur (#5410)', () => {
    const cat = catalogueDuProcessus();
    const creatures = collectionDuCatalogue('creatures', cat);
    const fautives = creatures.flatMap((creature) => {
      const c = creatureToCombatant(creature, creature.id);
      if (entreeDe('planDeBestiaire', entreeDe('species', c.species, cat)?.refChar ?? c.species, cat)?.omis !== undefined) return [];
      const facons = [porteeDuCombattant(c, cat) !== null, formeDuCombattant(c, cat)?.corps !== undefined].filter(Boolean).length;
      return facons === 1 ? [] : [`${creature.id} (${c.species ?? 'sans espèce'}) : ${facons} façons`];
    });
    expect(fautives, `${fautives.length} sur ${creatures.length} créatures`).toEqual([]);
  });
});
