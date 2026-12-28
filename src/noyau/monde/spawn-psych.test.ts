import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { creatureToCombatant, statblockToCombatant } from './spawn';
import { createHero } from '../../engine/character';
import { groupesDe } from '../../engine/groups';
import { ciblePsy } from '../../engine/psych/ciblage';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { sourceDeLaGraine } from '../rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

// Dérivation des propriétés psychologiques au spawn (parse des traits, LDB 21+85).
describe('spawn — propriétés psychologiques', () => {
  it('statbloc « Terreur 2 » → causesTerreur ; « Immunité Psychologique » → psychImmune', () => {
    const c = statblockToCombatant(
      { type: 'statblock', label: 'X', char: { force: 30, endurance: 30, 'force-mentale': 30 }, traits: [{ id: 'terreur', value: 2 }, { id: 'immunite-psychologique' }] },
      'x',
      sourceDeLaGraine,
      { x: 0, y: 0 }, undefined, undefined, cat,
    );
    expect(c.causesTerreur).toBe(2);
    expect(c.psychImmune).toBe(true);
  });
  it('statbloc « Peur 4 » → causesPeur ; sans trait psy → champs absents', () => {
    expect(statblockToCombatant({ type: 'statblock', label: 'Y', char: { 'force-mentale': 30 }, traits: [{ id: 'peur', value: 4 }] }, 'y', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat).causesPeur).toBe(4);
    const plain = statblockToCombatant({ type: 'statblock', label: 'Z', char: { 'force-mentale': 30 } }, 'z', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(plain.causesPeur).toBeUndefined();
    expect(plain.causesTerreur).toBeUndefined();
  });
});

describe('spawn — Groupes & traits psy ciblés (P3)', () => {
  it('creatureToCombatant : groups = les Groupes DÉCLARÉS par l’entrée du bestiaire (ids canoniques)', () => {
    const orc = entreeDe('creatures', 'orc', cat)!; // `grantGroups: ['peau-verte']` porté par l'entrée (#1357)
    const c = creatureToCombatant(orc, 'e1', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
    expect(orc.grantGroups).toContain('peau-verte'); // la donnée le DIT — rien n'est dérivé du dossier
    expect(c.groups).toContain('peau-verte');
  });
  it('statblockToCombatant : extras manuels conservés dans groups', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'Fanatique', char: { B: 10 }, groupes: ['sigmarite', 'cultiste'] }, 'e2', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(c.groups).toEqual(expect.arrayContaining(['sigmarite', 'cultiste']));
  });
  it('statblockToCombatant : trait « Animosité (elfe) » → psychTraits (Cible = id de Groupe)', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'Nain', char: { B: 10 }, traits: [{ id: 'animosite', arg: 'elfe' }] }, 'e3', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(c.psychTraits).toEqual([{ type: 'animosite', cible: ciblePsy.groupe('elfe') }]);
  });
  it('createHero : Groupes effectifs = racial(espèce) + carrière (ids)', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }, cat);
    expect(groupesDe(h, cat)).toEqual(expect.arrayContaining(['humain', 'soldat']));
  });
  it('creatureToCombatant : Talent Béni(Sigmar/Ulric) de la donnée → Groupe religieux (fixe le trou Phase 2)', () => {
    const pretreUlric = entreeDe('creatures', 'frere-bengt', cat)!;
    expect(groupesDe(creatureToCombatant(pretreUlric, 'e5', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat), cat)).toContain('ulricain');
    const pretreSigmar = { ...pretreUlric, talents: pretreUlric.talents.map((t) => (t.id === 'beni' ? { ...t, spec: 'sigmar' } : t)) };
    expect(groupesDe(creatureToCombatant(pretreSigmar, 'e4', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat), cat)).toContain('sigmarite');
  });
});

describe('DONNÉE creatures.json — cibles psy recalées vers un id de Groupe MAX FIDÉLITÉ (re-map Phase 2 → Phase psy)', () => {
  it('Bella la Noire (LDB 77 l.95) : une instance par Cible — Animosité noble + homme-bete ; Préjugé bailli + juriste', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'bella-la-noire', cat)!, 'p1', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
    expect(c.psychTraits).toEqual(expect.arrayContaining([
      { type: 'animosite', cible: ciblePsy.groupe('noble') },
      { type: 'animosite', cible: ciblePsy.groupe('homme-bete') },
      { type: 'prejuge', cible: ciblePsy.groupe('bailli') },
      { type: 'prejuge', cible: ciblePsy.groupe('juriste') },
    ]));
  });
  it('Eusapia Balacañon : Animosité « Tiléens » → tileen', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'eusapia-balacanon', cat)!, 'p2', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
    expect(c.psychTraits).toEqual(expect.arrayContaining([{ type: 'animosite', cible: ciblePsy.groupe('tileen') }]));
  });
  it('Hyppogriffe / Brochet du Stir : Animosité « Tout » → tout (LDB 79 l.117, MSRC 15 l.111)', () => {
    expect(creatureToCombatant(entreeDe('creatures', 'hyppogriffe', cat)!, 'p3', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).psychTraits)
      .toEqual(expect.arrayContaining([{ type: 'animosite', cible: ciblePsy.groupe('tout') }]));
    // Label « Brochet du Stir » ambigu (2 créatures homonymes, Zoo Impérial vs Bestiaire fluvial) → id STABLE.
    expect(creatureToCombatant(entreeDe('creatures', 'brochet-du-stir-fluvial', cat)!, 'p5', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).psychTraits)
      .toEqual(expect.arrayContaining([{ type: 'animosite', cible: ciblePsy.groupe('tout') }]));
  });
  it('Chauve-souris vampire (Varghulf) : Haine « Vivant » → vivant', () => {
    expect(creatureToCombatant(entreeDe('creatures', 'chauve-souris-vampire-varghulf', cat)!, 'p6', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).psychTraits)
      .toEqual(expect.arrayContaining([{ type: 'haine', cible: ciblePsy.groupe('vivant') }]));
  });
  it('Babrakkos : Haine « Teutogens » → teutogen', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'babrakkos', cat)!, 'p8', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
    expect(c.psychTraits).toEqual(expect.arrayContaining([{ type: 'haine', cible: ciblePsy.groupe('teutogen') }]));
  });
  it('Grain d’achillée le lutin : Préjugé « Créatures mortelles » → vivant', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'grain-d-achillee', cat)!, 'p9', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
    expect(c.psychTraits).toEqual(expect.arrayContaining([{ type: 'prejuge', cible: ciblePsy.groupe('vivant') }]));
  });
  it('Triton : Animosité « Elfes noirs » → elfe-noir', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'triton', cat)!, 'p10', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
    expect(c.psychTraits).toEqual(expect.arrayContaining([{ type: 'animosite', cible: ciblePsy.groupe('elfe-noir') }]));
  });
  it('Brigitte Schleigel (MCLB 07 l.299) : Préjugé « aristocrates, réactionnaires, miliciens, nantis, utilisateurs de mystracine » → noble, miliciens, reactionnaires, utilisateurs-de-mystracine ; Effrayé « créanciers » → creanciers', () => {
    const c = creatureToCombatant(entreeDe('creatures', 'brigitte-schleigel', cat)!, 'p11', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
    const prejuges = (c.psychTraits ?? []).filter((p) => p.type === 'prejuge');
    expect(prejuges).toEqual(expect.arrayContaining(['noble', 'miliciens', 'reactionnaires', 'utilisateurs-de-mystracine'].map((g) => ({ type: 'prejuge', cible: ciblePsy.groupe(g) }))));
    expect(prejuges.some((p) => p.cible === undefined)).toBe(false);
    expect(c.psychTraits).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'phobie', cible: ciblePsy.groupe('creanciers') })]));
  });
  it('Jetsam : Effrayé « Feu » → feu (ZI 05 l.50)', () => {
    expect(creatureToCombatant(entreeDe('creatures', 'jetsam-la-gelee-intelligente', cat)!, 'p13', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).psychTraits)
      .toEqual(expect.arrayContaining([{ type: 'phobie', cible: ciblePsy.groupe('feu'), indice: 0 }]));
  });
  it('Ogre (LDB 77 l.66) / Volée de Noctecorbes (ZI 05 l.310) / Sangsues (MSRC 15 l.50) : la cible imprimée est un Groupe', () => {
    expect(creatureToCombatant(entreeDe('creatures', 'ogre', cat)!, 'p12', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).psychTraits)
      .toEqual(expect.arrayContaining([{ type: 'prejuge', cible: ciblePsy.groupe('maigrichons') }]));
    expect(creatureToCombatant(entreeDe('creatures', 'volee-de-noctecorbes', cat)!, 'p14', sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).psychTraits)
      .toEqual(expect.arrayContaining([expect.objectContaining({ type: 'phobie', cible: ciblePsy.groupe('lumiere') })]));
    for (const id of ['sangsue-geante', 'sangsue-des-arbres']) {
      expect(creatureToCombatant(entreeDe('creatures', id, cat)!, id, sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).psychTraits)
        .toEqual(expect.arrayContaining([expect.objectContaining({ type: 'phobie', cible: ciblePsy.groupe('sel') })]));
    }
  });
});
