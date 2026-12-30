/** Trouver un artefact magique : la table racine enchaîne les tables d'un même objet. ADE II 21 l.23-36, l.137-154 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { makeRNG, type RNG } from '../engine/dice';
import { desEnSuite } from '../engine/dice.testkit';
import { idsDeTest, rosterDeTest } from '../engine/idsDeTest.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import type { ItemInstance } from '../engine/types';

/** Ce qu'un héros reçoit d'un tirage de la table racine, et ce que le journal en dit. */
function trouver(rng: RNG, idNeuf = idsDeTest): { objets: readonly ItemInstance[]; journal: string } {
  const c = combattantDeTest({ id: 'trouveur', camp: 'groupe', items: [] });
  const lignes = opsAuxDes(c, [{ op: 'rollTable', table: { id: 'artefacts-magiques' } }], { auteurId: null, idNeuf, now: 0 }, rng);
  return { objets: c.items ?? [], journal: JSON.stringify(lignes) };
}
const ids = (o: ItemInstance) => o.qualities.map((q) => q.id);
const AUCUNE_PARTICULARITE = 1;

describe('Trouver un artefact magique (ADE II 21 l.23-36)', () => {
  it('une arme : l’arme, son atout, son histoire et sa Particularité, sur le même objet', () => {
    const { objets } = trouver(desEnSuite([43, 55, 24, 1, 90]));
    expect(objets.map((o) => o.trappingId)).toEqual(['dague']);
    expect(ids(objets[0])).toEqual(expect.arrayContaining(['embrasee', 'peu-fiable']));
  });
  it('des flèches : le lot de six, magique (ADE II 21 l.28)', () => {
    const { objets } = trouver(desEnSuite([44, 60, AUCUNE_PARTICULARITE]));
    expect(objets.map((o) => [o.trappingId, o.qty])).toEqual([['fleche', 6]]);
    expect(ids(objets[0])).toContain('fleche-de-puissance');
  });
  it('une armure complète : chaque pièce a la même taille, la même capacité et la même Particularité (ADE II 21 l.312-315, l.351)', () => {
    const { objets } = trouver(desEnSuite([46, 100, 10, 1, 77, 90]));
    expect(objets.map((o) => o.trappingId)).toEqual(['plastron', 'brassards', 'jambieres-d-acier', 'heaume']);
    for (const o of objets) {
      expect(ids(o)).toEqual(expect.arrayContaining(['armure-du-farceur', 'peu-fiable']));
      expect(o.sizeFor).toBe('petite');
    }
  });
  it('une armure de cuir relance le gromril une fois pour l’ouvrage (ADE II 21 l.349)', () => {
    const { objets } = trouver(desEnSuite([46, 53, 1, 6, 35, 90, AUCUNE_PARTICULARITE]));
    expect(objets).toHaveLength(4);
    for (const o of objets) expect(ids(o)).toContain('armure-de-resilience');
  });
  it('un bouclier, une baguette, un anneau, un talisman et un objet insolite tirent leur Particularité (ADE II 21 l.154)', () => {
    for (const [racine, ...sorte] of [[52, 1, 45], [71, 100], [98]]) {
      const { objets } = trouver(desEnSuite([racine, ...sorte], { ensuite: 90, borne: true }));
      expect(ids(objets[0]), String(racine)).toContain('peu-fiable');
    }
  });
  it('un parchemin et un bâton de Couleur n’en tirent aucune (ADE II 21 l.154)', () => {
    expect(ids(trouver(desEnSuite([66, 26])).objets[0])).not.toContain('peu-fiable');
    expect(trouver(desEnSuite([56, 26], { ensuite: 1 })).objets[0]).toMatchObject({ trappingId: 'parchemin-de-sort', qualities: [] });
  });
  it('tout dé de la racine donne au moins un objet, aucun identifié, et le journal en tait les Qualités (ADE II 21 l.41, l.154)', () => {
    for (let racine = 1; racine <= 100; racine++) {
      const suite = makeRNG(racine);
      let premier = true;
      const { objets, journal } = trouver({ int: (a, b) => { if (premier) { premier = false; return racine; } return suite.int(a, b); } });
      expect(objets.length, `dé ${racine}`).toBeGreaterThan(0);
      for (const o of objets) expect(o.identified, `dé ${racine}`).toBe(false);
      expect(journal, `dé ${racine}`).not.toMatch(/"op":"poserDesQualites","qualites":\[\{|"sorte":"narration"/);
    }
  });
  it('le miroir d’omnivision ne dit pas que son double est ailleurs (ADE II 21 l.41)', () => {
    for (let suite = 1; suite <= 10; suite++) {
      const { objets, journal } = trouver(desEnSuite([98, 66, suite], { ensuite: 1, borne: true }));
      expect(objets.map((o) => o.trappingId)).toContain('miroir-d-omnivision');
      expect(journal).not.toContain('"sorte":"narration"');
    }
  });
  it('à graine égale, le même objet', () => {
    for (let graine = 1; graine <= 30; graine++) {
      expect(trouver(makeRNG(graine), rosterDeTest('artefact')).objets).toEqual(trouver(makeRNG(graine), rosterDeTest('artefact')).objets);
    }
  });
});
