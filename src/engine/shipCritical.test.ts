import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import {
  rollShipCritical, resolveShipCriticalHit, shipCritEntryCodexCategory, appliquerCritiqueDeNavire, avarieDeLaPropulsion,
  cleDuCritiqueDeNavire, drDuCritiqueDeNavire, type ShipCriticalResolved, marquerLaVoileImprovisee, noteDuCritiqueDeNavire, reparationDeVoile, voileImproviseeDuNavire, synchroniserLesEtatsNavals,
} from './shipCritical';
import { jeuDesCritiquesMaritimes, jeuDesCritiquesFluviales, type ShipCritKey, type ShipCritSet } from '../data/schemas/catalogue/shipCriticals';
import { exposition as expositionNavale } from '../data/schemas/defs/ship-criticals';
import { exposition as expositionFluviale } from '../data/schemas/defs/river-criticals';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { suiteAvecPas } from '../data/schemas/grammaire/cle-d-espace';
import { applyOps } from './ops';
import { sourceDeLEtat, stacks, projeterLesEtats } from './conditions';
import { inanimateCombatant } from './inanimate';
import { makeRNG } from './dice';
import { deMax, desDuTest } from './dice.testkit';

const ship = () => inanimateCombatant({
  id: 'coque-du-temoin', refId: 'diligence', label: 'Coque du témoin', bodyShape: 'vehicule',
  hull: { e: 45, woundsB: 50 },
});

const catalogueDuCritique = (faces: number, suffixe: string) => catalogueDeTest({
  'ship-criticals.json': {
    id: 'ship-criticals', type: 'ship-criticals', label: 'Critiques maritimes du témoin', source: { book: 'mer-des-griffes', page: 124 },
    die: { n: 1, sides: faces }, shrapnelHit: [], tablesDeChute: [], replisSansExpose: { cible: 'coque' },
    tables: { cargaison: [], greement: [], avirons: [], equipements: [], coque: [
      { id: 'critique-du-temoin', label: `Critique ${suffixe}`, min: 1, max: faces, note: 'Critique de la coque du témoin.' },
    ] },
  },
  'river-criticals.json': {
    id: 'river-criticals', type: 'river-criticals', label: 'Critiques fluviaux du témoin', source: { book: 'mort-sur-le-reik-compagnon', page: 29 },
    replisSansExpose: { cible: 'coque' },
    tables: { coque: [], greement: [], gouvernail: [], avirons: [], superstructure: [] },
  },
});

it('le dé et la rangée du critique maritime suivent le catalogue reçu', () => {
  const a = catalogueDuCritique(10, 'A');
  const b = catalogueDuCritique(6, 'B');
  for (const [cat, roll, suffixe] of [[a, 10, 'A'], [b, 6, 'B'], [a, 10, 'A']] as const) {
    const critique = rollShipCritical('coque', deMax, undefined, undefined, cat);
    expect(critique.roll).toBe(roll);
    expect(critique.label.endsWith(` ${suffixe}`)).toBe(true);
  }
});

/** L'avarie des voiles sous les Critiques `cles`. */
const avarieDesVoiles = (cles: readonly string[] | undefined) => avarieDeLaPropulsion(entreeDe('propulsions', 'voile', catalogueDuProcessus())!, cles);

describe('rollShipCritical (MDG 13) — code générique sur ship-criticals.json', () => {
  it("Coque 8 → Voie d'eau 1 (Éclats 6) : op condition voie-d-eau, posée via applyOps", () => {
    const r = rollShipCritical('coque', makeRNG(1), 8);
    expect(r.critique.rangee.id).toBe('voie-d-eau-au-dessus-de-la-ligne-de-flottaison'); // réf par id, jamais le label
    expect(r.shrapnel).toBe(6);
    expect(r.ops).toEqual([{ op: 'condition', id: { id: 'voie-d-eau' }, value: 1 }]);
    const c = ship();
    applyOps(c, r.ops, { auteurId: null, idNeuf: idsDeTest, rng: desDuTest }); // l'appelant applique → l'État NAVAL data-driven se pose
    expect(stacks(c, 'voie-d-eau')).toBe(1);
  });

  it('Cargaison 3 → En flammes 1 ; Cargaison 10 → En flammes 3 + 1d10 Critiques de Coque', () => {
    const fire1 = rollShipCritical('cargaison', makeRNG(1), 3);
    expect(fire1.ops).toEqual([{ op: 'condition', id: { id: 'en-flammes-navire' }, value: 1 }]);
    const c = ship();
    applyOps(c, fire1.ops, { auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(stacks(c, 'en-flammes-navire')).toBe(1);

    const boom = rollShipCritical('cargaison', makeRNG(7), 10);
    expect(boom.critique.rangee.id).toBe('explosion-du-depot-de-munitions');
    expect(boom.ops).toEqual([{ op: 'condition', id: { id: 'en-flammes-navire' }, value: 3 }]);
    expect(boom.extraHullCrits).toBeGreaterThanOrEqual(1); // 1d10
    expect(boom.extraHullCrits).toBeLessThanOrEqual(10);
  });

  it('Gréement 10 → Mât brisé, Éclats 10 (rendu pour l’équipage, pas appliqué au navire)', () => {
    const r = rollShipCritical('greement', makeRNG(1), 10);
    expect(r.critique.rangee.id).toBe('mat-brise');
    expect(r.shrapnel).toBe(10);
    expect(r.ops).toEqual([]);
    expect(noteDuCritiqueDeNavire(cleDuCritiqueDeNavire(r))).toContain('Éclats 10'); // l'effet verbatim est conservé
  });

  it.each([
    [2, -1, 1, -1], [3, 0, 0.5, -1], [4, -2, 1, -1],
    [7, 0, 0, 0], [9, 0, 0, 0], [10, 0, 0, 0],
  ])('gréement %i : Mouvement et DR des Tests de Voile (MDG 13 l.710-718)', (jet, mMod, facteur, dr) => {
    const cle = cleDuCritiqueDeNavire(rollShipCritical('greement', makeRNG(1), jet));
    expect(avarieDesVoiles([cle])).toMatchObject({ mMod, facteur, bloque: facteur === 0 });
    expect(drDuCritiqueDeNavire([cle], 'voile')).toBe(dr);
    expect(drDuCritiqueDeNavire([cle], 'ramer')).toBe(0);
  });

  it('conserve la note de sauvegarde et lit la voile improvisée par sa rangée', () => {
    const critique = rollShipCritical('greement', makeRNG(1), 10);
    const cle = cleDuCritiqueDeNavire(critique);
    const improvisee = marquerLaVoileImprovisee(cle);
    const note = noteDuCritiqueDeNavire(cle);
    expect(noteDuCritiqueDeNavire(note)).toBe(note);
    expect(avarieDesVoiles([note]).bloque).toBe(false);
    expect(noteDuCritiqueDeNavire(improvisee)).toBe(note);
    expect(reparationDeVoile(cle)).toEqual({ testType: { id: 'entretien' }, difficulty: 'difficile', dr: 80, facteur: 0.25, improvisee: false });
    expect(reparationDeVoile(improvisee)?.improvisee).toBe(true);
    expect(avarieDesVoiles([improvisee])).toMatchObject({ bloque: false, facteur: 0.25 });
  });

  it('une voile improvisée couvre les deux Mâts brisés à 25 % et les Voiles détruites restent bloquantes', () => {
    const mat = cleDuCritiqueDeNavire(rollShipCritical('greement', makeRNG(1), 10));
    const voileDetruite = cleDuCritiqueDeNavire(rollShipCritical('greement', makeRNG(1), 7));
    const improvisee = marquerLaVoileImprovisee(mat);
    expect(voileImproviseeDuNavire([mat, mat])).toBe(false);
    expect(avarieDesVoiles([mat, mat])).toMatchObject({ bloque: true, facteur: 0 });
    for (const mats of [[improvisee, mat], [mat, improvisee], [improvisee, improvisee]]) {
      expect(voileImproviseeDuNavire(mats)).toBe(true);
      expect(avarieDesVoiles(mats)).toMatchObject({ bloque: false, facteur: 0.25, facteurDeVitesse: 0.25 });
      expect(avarieDesVoiles([...mats, voileDetruite])).toMatchObject({ bloque: true, facteur: 0 });
    }
  });

  it('la voile improvisée reste en service après le retrait de l’ancien Mât brisé', () => {
    const coque = ship();
    const rng = makeRNG(1);
    const critique = rollShipCritical('greement', rng, 10);
    const improvisee = marquerLaVoileImprovisee(cleDuCritiqueDeNavire(critique));
    coque.critEntriesSuffered = [improvisee];
    appliquerCritiqueDeNavire(coque, [], critique, rng, idsDeTest, null);
    expect(coque.critEntriesSuffered).toEqual([improvisee, improvisee]);
    coque.critEntriesSuffered = coque.critEntriesSuffered.slice(1);
    expect(voileImproviseeDuNavire(coque.critEntriesSuffered)).toBe(true);
    expect(avarieDesVoiles(coque.critEntriesSuffered)).toMatchObject({ bloque: false, facteur: 0.25 });
  });

  it('la Voie d’eau d’un Critique de coque a pour source l’attaquant : MDG 13 l.664 ; #5347', () => {
    const coque = ship();
    const critique: ShipCriticalResolved = {
      critique: { localisation: 'coque', rangee: { category: shipCritEntryCodexCategory(jeuDesCritiquesMaritimes(catalogueDuProcessus()), 'coque'), id: 'critique-de-test' } },
      label: 'Critique de test', roll: null, shrapnel: 0, extraHullCrits: 0,
      ops: [{ op: 'condition', id: { id: 'voie-d-eau' }, value: 1 }],
    };
    appliquerCritiqueDeNavire(coque, [], critique, makeRNG(1), idsDeTest, 'assaillant');
    expect(sourceDeLEtat(coque, 'voie-d-eau')).toBe('assaillant');
  });

  it('transmet les États du navire en préservant les autres États propres à chaque coque', () => {
    const trajet = ship();
    const combat = ship();
    projeterLesEtats(trajet, [{ id: 'voie-d-eau', value: 2 }, { id: 'a-terre', value: 1 }]);
    projeterLesEtats(combat, [{ id: 'en-flammes-navire', value: 1 }, { id: 'extenue', value: 1 }]);
    synchroniserLesEtatsNavals(combat, trajet);
    expect(combat.conditions).toEqual([{ id: 'extenue', value: 1 }, { id: 'voie-d-eau', value: 2 }]);
    expect(combat.conditions[1]).not.toBe(trajet.conditions[0]);
    expect(trajet.conditions).toEqual([{ id: 'voie-d-eau', value: 2 }, { id: 'a-terre', value: 1 }]);
  });

  it('d10 tiré quand non imposé (seedé, déterministe)', () => {
    const r = rollShipCritical('avirons', makeRNG(3));
    expect(r.roll).toBeGreaterThanOrEqual(1);
    expect(r.roll).toBeLessThanOrEqual(10);
    expect(r.label).toBeTruthy();
  });
});

describe('resolveShipCriticalHit — brain du coup critique naval (localisation → coque ou équipage)', () => {
  it('voilier, d100=15 → Gréement → Critique de coque (pas l’équipage)', () => {
    const h = resolveShipCriticalHit('voile', makeRNG(1), 15, 2); // loc 15 = gréement ; d10=2 → Voiles trouées
    expect(h.location).toBe('greement');
    expect(h.crewHit).toBe(false);
    expect(h.crit?.critique.rangee.id).toBe('voiles-trouees');
  });
  it('d100≤9 → Équipage → la touche revient à un marin (Critique de personnage, appelant)', () => {
    const h = resolveShipCriticalHit('mixte', makeRNG(1), 5);
    expect(h.location).toBe('equipage');
    expect(h.crewHit).toBe(true);
    expect(h.crit).toBeUndefined();
  });
  it('bateau à avirons, d100=15 → Avirons (≠ voilier) → Critique des avirons', () => {
    const h = resolveShipCriticalHit('avirons', makeRNG(1), 15, 3); // d10=3 → Avirons dégradés
    expect(h.location).toBe('avirons');
    expect(h.crit?.critique.rangee.id).toBe('avirons-degrades');
  });
});

it('une Localisation sans table dans le jeu est une anomalie nommée, jamais une fausse rangée', () => {
  const cat = catalogueDuCritique(10, 'sans table');
  const maritime: ShipCritSet = jeuDesCritiquesMaritimes(cat);
  expect(maritime.tables.gouvernail, 'prémisse : le jeu maritime du témoin n’a pas de table du gouvernail').toBeUndefined();
  expect(() => rollShipCritical('gouvernail', makeRNG(1), 1, maritime, cat)).toThrow(`[table de Critique de coque de la Localisation] « ${maritime.id}.gouvernail » introuvable`);
});

describe('shipCritEntryCodexCategory — la catégorie de chaque table est celle que déclare l’exposition du jeu', () => {
  const LOCALISATIONS: ShipCritKey[] = ['avirons', 'greement', 'coque', 'equipements', 'cargaison', 'gouvernail', 'superstructure'];
  const cat = catalogueDuCritique(10, 'de catégorie');
  it.each([
    { jeu: jeuDesCritiquesMaritimes(cat), exposition: expositionNavale },
    { jeu: jeuDesCritiquesFluviales(cat), exposition: expositionFluviale },
  ])('$jeu.id', ({ jeu, exposition }) => {
    const declarees = 'niche' in exposition.edit ? exposition.edit.niche.categories : {};
    expect(Object.keys(declarees)).toHaveLength(5);
    for (const loc of LOCALISATIONS) {
      const attendue = Object.keys(declarees).find((c) => declarees[c] === suiteAvecPas('tables', { champ: loc }));
      if (attendue) expect(shipCritEntryCodexCategory(jeu, loc), `${jeu.id}/${loc}`).toBe(attendue);
      else expect(() => shipCritEntryCodexCategory(jeu, loc), `${jeu.id}/${loc}`).toThrow(`« ${jeu.id}.${loc} » introuvable`);
    }
  });
});
