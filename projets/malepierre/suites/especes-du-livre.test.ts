/** Les espèces du livre de Malepierre (MyEdO/game#5216) : sous la composition du projet, chacune crée un héros complet
 *  par la création de la 5e (nom et physique tirés à la page de l'identité), levé au groupe (`leverLeMembre`), puis ce héros dépense des PX par la couture d'achat du noyau (`simulerAchatsDeProgression`). CRB 102 l.19 ; CRB 006 l.5 ; CRB 018 l.69 */
import { describe, expect, it } from 'vitest';
import {
  apresLeGeste,
  buildAdvancementView,
  newDraft,
  rubriquesDeLaPage,
  simulerAchatsDeProgression,
  withSpecies,
  type Catalogue,
  type CreatorDraft,
} from '../../../src/noyau';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { brouillonMene, leverLeMembre, ouvrir } from '../partie';
import livre from '../livre.json';

/** Les PX crédités au héros bâti, donnée de la sonde. */
const PX = 1000;

/** Le brouillon `d` après le geste `id` de sa page de l'identité, que la page doit offrir. */
function presser(d: CreatorDraft, id: string, cat: Catalogue): CreatorDraft {
  const r = rubriquesDeLaPage(d, 'details', {}, cat).find((x) => x.id === id);
  if (r?.genre !== 'geste') throw new Error(`La page de l’identité doit offrir le geste « ${id} »`);
  return apresLeGeste(d, r.geste, cat);
}

describe('les espèces du livre de Malepierre', () => {
  sousLaCadence('auto');

  it.each(livre['species.json'].map((e) => e.id))('l’espèce %s crée un héros complet sous la 5e, puis il dépense des PX', (espece) => {
    const o = ouvrir(5216);
    try {
      const cat = o.partie.etat().catalogue;
      const brouillon = ['nom', 'physique'].reduce((d, id) => presser(d, id, cat), brouillonMene(withSpecies(newDraft(5216, cat), espece), cat));
      expect(brouillon.procedure).toBe('5e');
      expect(brouillon.speciesId).toBe(espece);
      leverLeMembre(o, brouillon);
      const [heros] = o.partie.etat().party;
      expect(heros, 'le héros n’est pas levé au groupe').toBeDefined();
      expect(heros.species).toBe(espece);
      expect(heros.progression).toBe('5e');
      expect(heros.label.trim()).not.toBe('');
      expect(heros.details).toMatchObject({ age: expect.any(Number), height: expect.any(Number), eyes: expect.any(Array), hair: expect.any(Object) });
      expect(Object.values(heros.characteristics).every((v) => Number.isInteger(v) && v >= 0)).toBe(true);
      expect(heros.skills.length).toBeGreaterThan(0);
      expect(heros.talents.length).toBeGreaterThan(0);

      
      const etat = o.partie.etat();
      const credite = { ...heros, xp: PX };
      const force = buildAdvancementView(etat, credite).chars.find((r) => r.key === 'force')!;
      const achat = simulerAchatsDeProgression(etat, credite, [force.geste]);
      expect(achat.refus).toBeNull();
      expect(achat.heros.xp).toBe(PX - achat.couts[0]!);
      expect(achat.heros.charAdvances?.force).toBeGreaterThan(heros.charAdvances?.force ?? 0);
      expect(achat.heros.characteristics.force).toBeGreaterThan(heros.characteristics.force);
    } finally {
      o.partie.fermer();
    }
  });
});
