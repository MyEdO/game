/** La figure des habitants d'Ubersreik sans fiche (`figurantDe`) : ce que l'hôte monte, les modèles savent le vêtir. MyEdO/game#8168 */
import { describe, expect, it } from 'vitest';
import type { Habitant } from '../../../hotes/immersion/habitants';
import { modelesDesHabitants, verifierHabitant, type Modele } from '../../../hotes/immersion/habitants/corps';
import catalogueDesModeles from '../releve/habitants/index.json';
import fiches from '../releve/habitants.json';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { peuplementSchema } from '../../../src/data/schemas/defs-scenes/peuplement';
import brut from '../../../src/scenes/peuplements/ubersreik.json';
import { figurantDe } from '../../../src/noyau';

const cat = catalogueDuProcessus(), lu = parserSousCatalogue(peuplementSchema, brut, cat);
if (!lu.success) throw lu.error;
const peuplement = lu.data;
const { metiers, situations, tenues } = peuplement, vies = [...metiers, ...situations];
const modeles = modelesDesHabitants([], catalogueDesModeles as { modeles: Modele[] }, cat);
const tirer = (vie: string, quartier = 'artisans', combien = 40) => Array.from({ length: combien }, (_, rang) => figurantDe({ id: `${quartier}/${vie}/${rang}`, quartier, vie }, peuplement, cat));
/** Ce que porte une fiche ou une figure, mis à plat. */
const porte = (h: { modele: string; pieces?: readonly string[]; variantesPieces?: object; coiffure?: { id: string } }) =>
  [...(h.pieces ?? []), ...Object.values((h.variantesPieces ?? {}) as Record<string, { id: string }>).map((v) => v.id), ...(h.coiffure ? [h.coiffure.id] : [])].map((p) => `${h.modele}/${p}`);

describe('figurantDe', () => {
  it('donne à chaque métier et situation, en chaque quartier, une figure que l’hôte accepte et que les modèles savent vêtir', () => {
    const vetus = new Set((fiches as unknown as Habitant[]).flatMap(porte));
    for (const { id, sexe } of vies) for (const q of peuplement.quartiers) for (const f of tirer(id, q.id, 6)) {
      expect(() => verifierHabitant(f, modeles, cat), f.id).not.toThrow();
      expect(porte(f).filter((p) => !vetus.has(p)), f.id).toEqual([]);
      expect(f.nom, f.id).toMatch(/^\S.*\S$/);
      expect(f.nom + f.metier, f.id).not.toContain('undefined');
      expect(f.modele).toBe(f.sexe === 'F' ? 'femme' : 'homme');
      if (sexe) expect(f.sexe, f.id).toBe(sexe);
    }
  });

  it('ne dépend que de l’id : même figure à toute visite, une autre pour le voisin', () => {
    const forge = tirer('forgeron');
    expect(tirer('forgeron').reverse()).toEqual([...forge].reverse());
    const allure = ({ pieces, coiffure, palette, hauteur, largeurRelative, formesDeTete }: (typeof forge)[number]) => JSON.stringify([pieces, coiffure, palette, hauteur, largeurRelative, formesDeTete]);
    expect(new Set(forge.map(allure)).size).toBe(forge.length);
    expect(new Set(forge.map((f) => f.nom)).size).toBe(forge.length);
    const tailles = tirer('forgeron', 'artisans', 400).map((f) => Math.round(f.hauteur * 100));
    expect(new Set(tailles).size, 'des dés indépendants').toBeGreaterThan(25);
    const femmes = tirer('forgeron', 'artisans', 400).filter((f) => f.sexe === 'F');
    expect(femmes.length).toBeGreaterThan(150);
    expect(femmes.length).toBeLessThan(250);
    expect(new Set(femmes.map((f) => f.metier))).toEqual(new Set(['Forgeronne']));
  });

  it('donne à l’enfant sa taille et sa tête, à l’ancien ses cheveux gris, au nain sa carrure et sa barbe', () => {
    for (const f of tirer('enfant', 'bastion', 200)) {
      expect(f.hauteur).toBeGreaterThan(0.9);
      expect(f.hauteur).toBeLessThan(1.8);
      expect(f.teteRelative).toBeGreaterThan(1.1);
      expect(['moustache', 'barbe-courte']).not.toContain(f.coiffure?.id);
    }
    const chenus = new Set(tirer('ancien', 'bastion', 60).map((f) => f.palette.cheveux));
    expect(chenus.size).toBe(3);
    for (const couleur of chenus) expect(parseInt(couleur!.slice(1, 3), 16)).toBeGreaterThan(0x80);
    for (const f of tirer('garde-nain', 'dawihafen', 60)) {
      expect(f.hauteur).toBeLessThanOrEqual(1.6);
      expect(f.largeurRelative).toBeGreaterThan(1.2);
      if (f.sexe === 'M') expect(f.coiffure).toEqual({ id: 'barbe-courte' });
    }
    for (const f of tirer('garde-de-commerce-ogre')) {
      expect(f.hauteur).toBeGreaterThan(1.95);
      expect(f.teteRelative).toBeLessThan(1);
    }
  });

  it('montre de qui a une façade le métier que croient les voisins', () => {
    for (const { id, facade } of metiers) if (facade) {
      const vu = metiers.find((m) => m.id === facade)!;
      for (const f of tirer(id)) expect([vu.label, vu.labelF]).toContain(f.metier);
    }
  });
});

describe('le peuplement d’Ubersreik', () => {
  it('cite des tenues qui existent, et chacune sert', () => {
    expect(new Set(vies.map((v) => v.tenue))).toEqual(new Set(tenues.map((t) => t.id)));
  });

  it('donne trois répliques par métier, six par situation, et aucune deux fois', () => {
    expect(metiers.filter((m) => m.repliques.length !== 3).map((m) => m.id)).toEqual([]);
    expect(situations.filter((s) => s.repliques.length !== 6).map((s) => s.id)).toEqual([]);
    const toutes = [...vies.flatMap((v) => v.repliques), ...(fiches as unknown as Habitant[]).flatMap((h) => h.repliques)], dites = new Set(vies.flatMap((v) => v.repliques));
    expect(dites.size).toBe(vies.flatMap((v) => v.repliques).length);
    expect(toutes.filter((r) => dites.has(r)).length).toBe(dites.size);
  });
});
