import { expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { formatTrait, D10_AU_MOINS, formatWardSave, traitCharMods, traitLabelById, traitLisible, wardSaves } from '../traits/dispatch';
import { optionalLabels } from '../traits/dispatch.testkit';
import { ciblePsy, libelleDeCible, libelleDePsy } from './ciblage';
import { libelleDuTraitOctroye, opPsy } from './opsPsy';
import { parsePsychTraits } from './registry';
import { TRAITS } from '../traits/registry';
import { creatureAttacks } from '../creatureAttacks';

const GROUPE = 'groupe-du-temoin';
const PSY = 'haine';
const TRAIT = 'trait-du-temoin';
const SAUVEGARDE = 'sauvegarde-du-temoin';
const source = { book: 'livre-de-base', page: 1 } as const;

function livre(lettre: string) {
  return catalogueDeTest({
    'groups.json': [{ id: GROUPE, type: 'groups', label: `Groupe ${lettre}` }],
    'psychology.json': [{ id: PSY, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: `Psychologie ${lettre}`, targets: ['groupe', 'individu'], source }],
    'traits.json': [
      { id: TRAIT, type: 'traits', label: `Trait ${lettre}`, specsSource: 'ciblesPsy', capabilities: { psychType: PSY }, source },
      { id: SAUVEGARDE, type: 'traits', label: `Protection ${lettre}`, capabilities: { wardSave: true }, source },
    ],
    'qualities.json': [{ id: SAUVEGARDE, type: 'qualities', label: `Qualité ${lettre}`, polarite: 'atout', subType: 'objet', source }],
  });
}

const a = livre('A');
const b = livre('B');
const lectures = [[a, 'A'], [b, 'B'], [a, 'A']] as const;

it('lit le groupe, la psychologie et le Trait octroyé dans le catalogue de chaque appel', () => {
  const cible = ciblePsy.groupe(GROUPE);
  const octroi = opPsy.octroi(PSY, cible);
  const envers = { ...opPsy.octroi(PSY), envers: 'personneChoisie' } satisfies ReturnType<typeof opPsy.octroi>;
  for (const [cat, lettre] of lectures) {
    expect(libelleDeCible(cible, undefined, cat)).toBe(`Groupe ${lettre}`);
    expect(libelleDePsy(PSY, cible, undefined, cat)).toBe(`Psychologie ${lettre} (Groupe ${lettre})`);
    expect(libelleDuTraitOctroye(octroi, cat)).toBe(`Psychologie ${lettre} (Groupe ${lettre})`);
    expect(libelleDuTraitOctroye(envers, cat)).toBe(`Psychologie ${lettre} (une personne choisie)`);
  }
});

it('lit le Trait posé, son argument et chaque source de sauvegarde dans le catalogue de chaque appel', () => {
  const trait = { id: TRAIT, arg: GROUPE };
  for (const [cat, lettre] of lectures) {
    expect(formatTrait(trait, cat)).toBe(`Trait ${lettre} (Groupe ${lettre})`);
    expect(traitLisible(trait, undefined, cat)).toBe(`Trait ${lettre} (Groupe ${lettre})`);
    expect(optionalLabels([trait, { note: 'all-traits', label: 'Option de copie' }], cat))
      .toEqual([`Trait ${lettre} (Groupe ${lettre})`, 'Option de copie']);
    expect(traitLabelById(TRAIT, cat)).toBe(`Trait ${lettre}`);
    expect(formatWardSave({ ...D10_AU_MOINS, source: { kind: 'trait', id: SAUVEGARDE }, indice: 7 }, cat)).toBe(`Protection ${lettre} (7+)`);
    expect(formatWardSave({ ...D10_AU_MOINS, source: { kind: 'qualite', id: SAUVEGARDE }, indice: 7 }, cat)).toBe(`Qualité ${lettre} (7+)`);
  }
});

it('résout le registre, le profil passif, la protection et la cible du Trait privé sous chaque catalogue', () => {
  const catA = catalogueDeTest({
    'traits.json': [{
      id: TRAIT, type: 'traits', label: 'Trait actif', source, specsSource: 'ciblesPsy',
      passive: [{ op: 'charMod', characteristic: 'force', mod: 5 }],
      capabilities: { wardSave: true, psychType: PSY },
    }],
    'psychology.json': [{ id: PSY, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Haine', targets: ['groupe'], source }],
    'groups.json': [{ id: GROUPE, type: 'groups', label: 'Groupe privé' }],
  });
  const catB = catalogueDeTest({
    'traits.json': [{ id: TRAIT, type: 'traits', label: 'Trait inerte', source }],
  });
  const pose = [{ id: TRAIT, arg: GROUPE, value: 7 }];
  const lire = (cat: typeof catA) => ({
    registre: TRAITS(cat)[TRAIT],
    profil: traitCharMods(pose, cat),
    protections: wardSaves({ traits: pose }, cat),
    psychologie: parsePsychTraits(pose, cat),
  });
  const actif = {
    registre: { key: 'Trait actif' },
    profil: { force: 5 },
    protections: [7],
    psychologie: { psychTraits: [{ type: PSY, cible: ciblePsy.groupe(GROUPE) }] },
  };
  expect([lire(catA), lire(catB), lire(catA)]).toEqual([
    actif,
    { registre: { key: 'Trait inerte' }, profil: {}, protections: [], psychologie: {} },
    actif,
  ]);
});

it('résout l’octroi de manœuvre et la règle du Type de Souffle depuis le même catalogue', () => {
  const base = catalogueDeTest({});
  const octroi = idDeFixtureSousCatalogue('maneuver', 'souffle-du-temoin', undefined, base);
  const rendu = idDeFixtureSousCatalogue('rendu', 'rendu-du-temoin', undefined, base);
  const id = 'souffle-du-temoin';
  const type = 'type-de-souffle-du-temoin';
  const pose = [{ id: TRAIT, arg: type, value: 8 }];
  const livreDuSouffle = (fumee: boolean) => catalogueDeTest({
    'traits.json': [{
      id: TRAIT, type: 'traits', label: 'Respiration privée', source,
      attaque: true, specsSource: 'breathTypes', grantsManeuvers: [{ id: octroi }], bfInclus: true,
    }],
    'maneuvers.json': [{
      id, type: 'maneuvers', rendu: null, label: 'Souffle privé', kind: 'souffle', activation: 'free',
      coutEnAvantage: 2, ciblage: 'zone', effects: [], source,
    }],
    'breath-types.json': [{
      id: type, type: 'breath-types', label: 'Brume privée', fumee, rendu: { id: rendu }, source,
    }],
  });
  const catA = livreDuSouffle(true);
  const catB = livreDuSouffle(false);
  const lire = (cat: typeof catA) => creatureAttacks(pose, cat).map(({ cle, bfInclus, def, label }) => ({
    cle, bfInclus, fumee: def.fumee ?? null, label, manoeuvre: def.label, rendu: def.rendu?.id,
  }));
  const attendu = {
    cle: id, bfInclus: true, label: 'Respiration privée +8 (Brume privée)', manoeuvre: 'Souffle privé (Brume privée)', rendu,
  };
  expect([lire(catA), lire(catB), lire(catA)]).toEqual([
    [{ ...attendu, fumee: { id: type } }], [{ ...attendu, fumee: null }], [{ ...attendu, fumee: { id: type } }],
  ]);
});
