/** Ubersreik ouvert sous le cœur 5e : ses compagnies, de départ et levées, engagées par leur fiche du bestiaire, ont leurs membres à la
 *  progression de la partie. CRB 116 l.7, l.11 ; MyEdO/game#7087 */
import { describe, expect, it } from 'vitest';
import { cleDeProgression } from '../../../src/engine/modeleDeProgression';
import { engage } from '../../../src/noyau/creation/engagement.testkit';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { flowFromEffects } from '../../../src/noyau/monde/flow';
import { garanti } from '../../../src/lib/garanti';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie as campagne } from '../partie';

/** Chaque compagnie au cœur `coeur`, hors celle du groupe, au départ et une fois levée celle du Baron : la progression de ses
 *  membres. */
const compagniesDe = (coeur: '4e' | '5e') => {
  const { partie } = ouvrirAuDepartRetenu(campagne)(7, { coeur });
  const progressions = () => {
    const s = partie.etat();
    return s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe)
      .map((c) => effectifDeLaCompagnie(s, c.id).map(cleDeProgression));
  };
  try {
    const depart = progressions();
    partie.etat().recruterLeHeros(engage('heros', undefined, partie.etat().catalogue));
    expect([partie.etat().refus?.raison ?? null, partie.etat().party.map((c) => c.id)]).toEqual([null, ['heros']]);
    partie.entrer({ scene: garanti(partie.etat().campaignDoc?.scenes[0], 'scène', 'la campagne') });
    expect(partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'leverDesCompagnies', faction: { id: 'gangs-du-baron' }, count: 1 }] }]) }).refus).toBeUndefined();
    const levees = progressions();
    expect(levees.length, 'une compagnie levée').toBe(depart.length + 1);
    return levees;
  } finally {
    partie.fermer();
  }
};

describe('les compagnies d’Ubersreik, de départ et levées, au cœur 5e', () => {
  it('chacune a autant de membres qu’au cœur 4e, tous au modèle 5e', () => {
    const en4e = compagniesDe('4e');
    const en5e = compagniesDe('5e');
    expect(en4e.length).toBeGreaterThan(0);
    expect(en4e.every((membres) => membres.length > 0)).toBe(true);
    expect(en5e.map((membres) => membres.length)).toEqual(en4e.map((membres) => membres.length));
    expect(new Set(en5e.flat())).toEqual(new Set(['5e']));
  });
});
