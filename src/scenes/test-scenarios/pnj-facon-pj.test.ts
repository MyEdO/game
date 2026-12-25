import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { scenario } from './pnj-facon-pj';
import { validateScene } from '../../noyau/validateScene';
import { ficheDEntite } from '../../noyau/monde/sceneNpc';
import { ficheDuCombattant } from '../../noyau/ficheDuPorteur';
import { heroDeLaFiche } from '../../data/pregens';
import { estUnHeros } from '../../engine/relations';
import { catalogueDuBanc } from '../../noyau/banc.testkit';
import type { Combatant } from '../../engine/types';
import { sourceDeLaGraine } from '../../noyau/rollSeam';

const CAT = catalogueDuBanc();
const { scene } = scenario.construire(idsDeTest, CAT);
const entite = (id: string) => scene.entities.find((e) => e.id === id)!;
const sansPreset = () => undefined;
const nom = () => undefined;
const fiche = (c: Combatant) => ficheDuCombattant(c, nom)!;

describe('scénario « PNJ façon PJ et mutations choisies » (#5704)', () => {
  it('la scène passe la porte de validation sans erreur', () => {
    expect(validateScene([scene]).filter((w) => w.level === 'error')).toEqual([]);
  });

  it('le sorcier montre par la porte la fiche de son prétiré : Caractéristiques, Compétences, Talents, sorts et carrière', () => {
    const ent = entite('sorciere-facon-pj');
    const c = ficheDEntite(ent, sansPreset, sourceDeLaGraine, undefined, CAT);
    let n = 0;
    const temoin = heroDeLaFiche(ent.heros!, { id: c.id, label: c.label, xp: 0 }, () => `temoin-${n++}`);
    const vue = fiche(c);
    const attendue = fiche(temoin);
    expect(estUnHeros(c)).toBe(false);
    expect(vue.caracteristiques).toEqual(attendue.caracteristiques);
    expect(vue.competences).toEqual(attendue.competences);
    expect(vue.talents).toEqual(attendue.talents);
    expect(vue.sorts.map((s) => s.renvoi?.id)).toEqual(ent.heros!.spells);
    expect(vue.carriere).toEqual(attendue.carriere);
    expect(vue.carriere?.renvoi?.id).toBe(Object.keys(ent.heros!.carrieres).pop());
  });

  it('le chien sans objet montre ses mutations choisies telles quelles, et l’arme naturelle qu’elles accordent', () => {
    const ent = entite('chien-mutant');
    const c = ficheDEntite(ent, sansPreset, sourceDeLaGraine, undefined, CAT);
    expect(c.items ?? []).toEqual([]);
    expect(fiche(c).mutations.map((m) => m.renvoi?.id)).toEqual(ent.mutations);
    expect(c.weapons.flatMap((w) => (w.source?.kind === 'mutation' ? [w.source.id] : []))).toEqual(ent.mutations);
  });
});
