/** Les cases que le parse valide comme références, à leur path. MyEdO/game#1466 */
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { lireDocuments } from '../../scripts/docs/lib/documents-de-donnee.mjs';
import { registreDesSlots, slotsDuParse } from '../../scripts/docs/lib/slots-registre.mjs';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';

const SLOTS = slotsDuParse(lireDocuments(fileURLToPath(new URL('../..', import.meta.url))).brutParNom);
const slotsAuPath = (dataset: string, path: string) => SLOTS.filter((s) => s.dataset === dataset && s.path === path);
/** Le paquet de test du commun (`defs-scenes/paquet-de-test.ts`), par son import : ses slots se lisent par le parse de son def, à l’identité de ses objets. */
type EffetDeTest = { skill?: object };
const PAQUET = paquetDeTest as unknown as {
  scenes: { layers: { tiles: string[] }[]; entities: { decor?: object }[]; dialogues: { nodes: { choix: { flow: { etapes: { effet: EffetDeTest }[] } }[] }[] }[] }[];
};
const slotsDuPaquet = (path: string) => slotsDuParse(new Map([['paquet-de-test.json', PAQUET]])).filter((s) => s.path === path);

describe('registre des slots', () => {
  it('branche LISTE d’ids nus (`paquet-de-test.json › tiles`) : chaque liste porte un slot par élément', () => {
    const tuiles = slotsDuPaquet('scenes[].layers[].tiles[]');
    const listes = PAQUET.scenes.flatMap((sc) => sc.layers.map((l) => l.tiles));
    expect(new Set(tuiles.map((s) => s.type))).toEqual(new Set(['terrain']));
    for (const liste of listes) expect(tuiles.filter((s) => s.porteur === liste).map((s) => s.cle)).toEqual(liste.map((_, i) => i));
    expect(tuiles.length).toBe(listes.flat().length);
  });

  it('RÉCURSION : un `test.skill` sous un flux de dialogue est un slot (`paquet-de-test.json › skill`)', () => {
    const effets = PAQUET.scenes.flatMap((sc) => sc.dialogues.flatMap((d) => d.nodes.flatMap((n) => n.choix.flatMap((c) => c.flow.etapes.map((e) => e.effet)))));
    const competences = effets.flatMap((e) => (e.skill ? [e.skill] : []));
    expect(competences.length).toBeGreaterThan(0);
    expect(slotsDuPaquet('scenes[].dialogues[].nodes[].choix[].flow.etapes[].effet.skill.id').map((s) => [s.porteur, s.type])).toEqual(competences.map((c) => [c, 'skill']));
  });

  it('PAYLOAD D’OP sous un flux de dialogue : la jauge est un slot de son catalogue (`paquet-de-test.json`, joint)', () => {
    expect(new Set(slotsAuPath('paquet-de-test.json', 'scenes[].dialogues[].nodes[].choix[].flow.etapes[].effet.ops[].jauge.id').map((s) => s.type))).toEqual(new Set(['jauge']));
  });

  it('PAYLOAD D’OP : une référence validée par le `superRefine` de `gameOpSchema` est un slot (`tables.json › of`, joint)', () => {
    expect(new Set(slotsAuPath('tables.json', '[].entries[].ops[].montant.brass.times.of.rule').map((s) => s.type))).toEqual(new Set(['regleOptionnelle']));
  });

  it('CORPS DE DÉCOR : la branche `prop` de `sceneEntitySchema` porte `ref(\'prop\')` (`paquet-de-test.json › decor`)', () => {
    const decors = PAQUET.scenes.flatMap((sc) => sc.entities.flatMap((e) => (e.decor ? [e.decor] : [])));
    expect(decors.length).toBeGreaterThan(0);
    expect(slotsDuPaquet('scenes[].entities[].decor.id').map((s) => [s.porteur, s.type])).toEqual(decors.map((d) => [d, 'prop']));
  });

  it('une référence portée par une clé de record s’écrit `{}`', () => {
    const cles = SLOTS.filter((s) => s.parCle);
    expect(cles.length).toBeGreaterThan(0);
    expect(cles.filter((s) => !s.path.endsWith('{}') || !(s.cle in s.porteur))).toEqual([]);
  });

  it('le registre compte chaque slot une fois', () => {
    expect(registreDesSlots(SLOTS).reduce((n, l) => n + l.valeurs, 0)).toBe(SLOTS.length);
  });
});
