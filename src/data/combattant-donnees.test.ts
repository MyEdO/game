/**
 * GARDES GÉNÉRIQUES DU DESSIN D'UN COMBATTANT SUR LES DONNÉES LIVRÉES (#5410, #5411).
 * Questions : toute créature du Bestiaire (`creatureToCombatant`) → le plan de bestiaire de son espèce → se dessine-t-elle
 * d'une seule façon (base humanoïde avec tête, ou corps dessiné de la garde-robe, `formeDuCombattant`), sauf espèce omise ?
 * Toute espèce jouable (`species.json`) → sa race d'apparence (`refChar`) → son plan → sa race de rendu colore-t-elle la
 * peau, les cheveux et les yeux de sa portée ?
 * Primitives : `porteeDuCombattant`, `formeDuCombattant`, `creatureToCombatant`, sous `catalogueDuProcessus`.
 * Périmètre : toutes les entrées de `creatures.json` et de `species.json` ; les décomptes vivants vont au message.
 * Angles morts : les statblocs et PNJ de carrière, dont l'espèce s'auteure en scène ; une couleur que l'auteur retire.
 * Baseline : aucune.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { creatureToCombatant } from '../noyau/monde/spawn';
import { formeDuCombattant, porteeDuCombattant } from '../noyau/apparence/combattant';
import { sourceDeLaGraine } from '../noyau/rollSeam';

describe('le dessin des créatures livrées', () => {
  it('toute créature a un plan omis, une base humanoïde avec tête ou un corps dessiné de la garde-robe (#5410, #5408, #6433)', () => {
    const cat = catalogueDuProcessus();
    const creatures = collectionDuCatalogue('creatures', cat);
    const fautives = creatures.flatMap((creature) => {
      const c = creatureToCombatant(creature, creature.id, sourceDeLaGraine);
      if (entreeDe('planDeBestiaire', entreeDe('species', c.species, cat)?.refChar.id ?? c.species, cat)?.omis !== undefined) return [];
      const portee = porteeDuCombattant(c, cat);
      const facons = [portee !== null, formeDuCombattant(c, cat)?.corps !== undefined].filter(Boolean).length;
      if (facons !== 1) return [`${creature.id} (${c.species ?? 'sans espèce'}) : ${facons} façons`];
      if (portee && !portee.portees.some((p) => p.cle.champ === 'tete')) return [`${creature.id} (${c.species}) : aucune tête`];
      return [];
    });
    expect(fautives, `${fautives.length} sur ${creatures.length} créatures`).toEqual([]);
  });

  it('toute espèce jouable a une portée qui colore la peau, les cheveux et les yeux (#5411)', () => {
    const cat = catalogueDuProcessus();
    const especes = collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation);
    const fautives = especes.flatMap((espece) => {
      const palette = porteeDuCombattant(combattantDeTest({ camp: 'groupe', species: espece.id }), cat)?.palette ?? {};
      const manque = (['peau', 'cheveux', 'yeux'] as const).filter((slot) => palette[slot] === undefined);
      return manque.length ? [`${espece.id} (${espece.refChar.id}) : ${manque.join(', ')}`] : [];
    });
    expect(fautives, `${fautives.length} sur ${especes.length} espèces jouables`).toEqual([]);
  });
});
