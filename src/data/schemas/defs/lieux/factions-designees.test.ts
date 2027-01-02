/**
 * #5473 — une faction se désigne par `ref('faction')` : jugée au parse contre le catalogue de la partie, qu'elle soit
 * désignée par la relation d'une faction, le tenant ou les présences d'un lieu, une op du monde ou une Condition de
 * campagne. Factions de fixture (`factionsDeTest.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema as factionsSchema } from './factions';
import { mapPlaceSchema } from '../../defs-scenes/worldmap';
import { conditionSchema } from '../../grammaire/mecanique/conditions';
import { mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';
import { REGIMES_DU_MONDE } from '../../grammaire/mecanique/regimes';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../../../../engine/factionsDeTest.testkit';

const CAT = bibliothequeAvecLesFactions();
const ABSENTE = '« confrerie » est absent du catalogue des factions (factions.json).';

/** Les messages du parse refusé de `valeur` sous `schema`. */
const refus = (schema: Parameters<typeof parserSousCatalogue>[0], valeur: unknown): string[] => {
  const r = parserSousCatalogue(schema, valeur, CAT);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

const lieu = (champs: object) => ({ id: 'bourg', label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 3, ...champs });

const PORTEURS: { porteur: string; schema: Parameters<typeof parserSousCatalogue>[0]; avec: (faction: string) => unknown; chemin: string }[] = [
  { porteur: 'factions.json › relations[].faction', schema: factionsSchema, chemin: '0.relations.0.faction.id',
    avec: (f) => [{ type: 'factions', id: GUILDE, label: 'La guilde', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: f }, attitude: 'hostile' }] }] },
  { porteur: 'worldMap.places[].tenant', schema: mapPlaceSchema, chemin: 'tenant.faction.id', avec: (f) => lieu({ tenant: { faction: { id: f } } }) },
  { porteur: 'worldMap.places[].presences', schema: mapPlaceSchema, chemin: 'presences.0', avec: (f) => lieu({ presences: [f] }) },
  { porteur: 'worldMap.places[].heberge', schema: mapPlaceSchema, chemin: 'heberge.0', avec: (f) => lieu({ heberge: [f] }) },
  { porteur: 'op poserAttitude', schema: mecaniqueDe(REGIMES_DU_MONDE).gameOp, chemin: 'relation.faction.id GameOp « poserAttitude » :',
    avec: (f) => ({ op: 'poserAttitude', faction: { id: GUILDE }, relation: { faction: { id: f }, attitude: 'allie' } }) },
  { porteur: 'Condition presente', schema: conditionSchema, chemin: 'faction.id',
    avec: (f) => ({ kind: 'presente', lieu: { lieu: { id: 'bourg' } }, faction: { id: f } }) },
];

describe('#5473 — la faction désignée résout au catalogue de la partie', () => {
  it.each(PORTEURS)('$porteur : une faction du catalogue parse', ({ schema, avec }) => {
    expect(refus(schema, avec(LIGUE))).toEqual([]);
  });

  it.each(PORTEURS)('$porteur : une faction inconnue est refusée à son chemin', ({ schema, avec, chemin }) => {
    expect(refus(schema, avec('confrerie'))).toContain(`${chemin} ${ABSENTE}`);
  });
});
