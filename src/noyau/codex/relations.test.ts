import { describe, it, expect } from 'vitest';
import { reverseGroups, bookContents, labelIndex, tokenizeLinks } from './relations';
import { categoryByKey } from './registry';
import { datasetArray, setDataset } from '../../data/overrides';
import { replier } from '../../lib/ordre.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { lignesDeTest } from '../../data/carriereDeTest.testkit';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { bibliothequeDe, collectionDuCatalogue, entreeDuCoeurDe } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { estSpecialisable } from '../../data/schemas/catalogue/ids';
import { levelsForCareer } from '../../data/schemas/catalogue/porteurs';
import { file as fichierDesCaracteristiques } from '../../data/schemas/defs/personnages/characteristics';
import { file as fichierDesEtats } from '../../data/schemas/defs/combat/etats';
import { file as fichierDesManoeuvres } from '../../data/schemas/defs/creatures/maneuvers';
import { file as fichierDesCompetences } from '../../data/schemas/defs/personnages/skills';
import { file as fichierDesTalents } from '../../data/schemas/defs/personnages/talents';
import { file as fichierDesTraits } from '../../data/schemas/defs/creatures/traits';

/** Un groupe inverse de catégorie `cat` contient-il `label` ? */
const groupHas = (groups: ReturnType<typeof reverseGroups>, cat: string, label: string): boolean =>
  groups.find((g) => g.category === cat)?.referrers.some((r) => r.label === label) ?? false;

describe('relations — graphe inverse id-based', () => {
  const cat = catalogueDuProcessus();
  const bibliotheque = bibliothequeDe(cat);

  it('trait → créatures le portant (inversion de creature.traits)', () => {
    // Prend une créature réelle + son 1er trait → l'inverse DOIT la lister.
    const c = collectionDuCatalogue('creatures', cat).find((x) => x.traits.length > 0)!;
    const traitId = c.traits[0].id;
    const groups = reverseGroups('traits', traitId, bibliotheque, cat);
    expect(groupHas(groups, 'creatures', c.label)).toBe(true);
    // Le titre de la section est la phrase descriptive (display), pas le nom brut.
    expect(groups.find((g) => g.category === 'creatures')?.title).toBe('Créatures ayant ce trait');
  });

  it('sort → culte qui l’accorde (inversion de gods.blessings/miracles), avec détail', () => {
    const g = collectionDuCatalogue('gods', cat).find((x) => x.blessings.length > 0)!;
    const spellId = g.blessings[0];
    const groups = reverseGroups('spells', spellId, bibliotheque, cat);
    const godGroup = groups.find((gr) => gr.category === 'gods');
    expect(godGroup?.referrers.some((r) => r.label === g.label && r.detail === 'Bénédiction')).toBe(true);
  });

  it('qualité → équipements la portant (inversion de trapping.qualities)', () => {
    const t = collectionDuCatalogue('trappings', cat).find((x) => x.qualities.length > 0)!;
    const qid = t.qualities[0].id;
    const groups = reverseGroups('qualities', qid, bibliotheque, cat);
    expect(groupHas(groups, 'trappings', t.label)).toBe(true);
  });

  it('talent → Traits et Mutations qui le donnent, au porteur, par sa carrière ou par une aura (#7491)', () => {
    const donneurs = (talent: string, par: string) => reverseGroups('talents', talent, bibliotheque, cat).find((g) => g.category === par);
    expect(donneurs('seconde-vue', 'traits')).toMatchObject({ title: 'Traits le conférant', referrers: expect.arrayContaining([expect.objectContaining({ id: 'mauvais-oeil' })]) });
    expect(donneurs('diction-instinctive', 'traits')?.referrers.map((r) => r.id)).toContain('marque-de-tzeentch');
    expect(donneurs('intrigant', 'traits')?.referrers.map((r) => r.id)).toEqual(['compagnon-duperie']);
    const mutation = collectionDuCatalogue('mutations', cat).flatMap((m) => (m.passive ?? []).flatMap((o) => (o.op === 'grantTalent' && !('table' in o) && 'talent' in o && o.talent ? [{ id: m.id, talent: o.talent.id }] : [])))[0];
    expect(donneurs(mutation.talent, 'mutations')).toMatchObject({ title: 'Mutations le conférant', referrers: expect.arrayContaining([expect.objectContaining({ id: mutation.id })]) });
  });

  it('talent → Qualités qui le donnent, à tout objet ou selon l’objet (#7491)', () => {
    const donneuses = (talent: string) => reverseGroups('talents', talent, bibliotheque, cat).find((g) => g.category === 'qualities');
    expect(donneuses('effrayant')).toMatchObject({ title: 'Qualités le conférant', referrers: expect.arrayContaining([expect.objectContaining({ id: 'funeste' })]) });
    expect(donneuses('coup-puissant')?.referrers.map((r) => r.id)).toContain('de-colere-implacable');
    expect(donneuses('chanceux'), 'une Qualité qui l’ôte ne le donne pas').toBeUndefined();
  });

  it('munition → armes qui la tirent (inversion de trapping.munitions) #4360', () => {
    const groups = reverseGroups('trappings', 'grappin-munition', bibliotheque, cat);
    const armes = groups.find((g) => g.category === 'trappings');
    expect(armes?.title).toBe('Armes qui la tirent');
    expect(armes?.referrers.map((r) => r.id)).toEqual(['mortier-a-main']);
  });

  it('un carreau de baliste lie les deux engins et chaque livre garde son profil', () => {
    const armes = reverseGroups('trappings', 'carreau-de-baliste', bibliotheque, cat).find((g) => g.category === 'siegeEngines');
    expect(armes?.referrers).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'baliste', label: 'Baliste (AA)' }),
      expect.objectContaining({ id: 'baliste-ade2', label: 'Baliste (ADE II)' }),
    ]));
    const aa = bookContents('aux-armes', bibliotheque, cat).find((g) => g.category === 'siegeEngines');
    const ade = bookContents('archives-de-l-empire-2', bibliotheque, cat).find((g) => g.category === 'siegeEngines');
    expect(aa?.entries.map((r) => r.id)).toContain('baliste');
    expect(ade?.entries.map((r) => r.id)).toContain('baliste-ade2');
  });

  it('caractéristique → compétences liées (inversion de skill.characteristic)', () => {
    const s = collectionDuCatalogue('skills', cat)[0];
    const groups = reverseGroups('characteristics', s.characteristic, bibliotheque, cat);
    expect(groupHas(groups, 'skills', s.label)).toBe(true);
  });

  it('compétence → carrière par rang, détail « N{level} » fusionné', () => {
    // Une compétence d'un niveau de carrière → l'inverse liste la CARRIÈRE avec son rang.
    const lv = collectionDuCatalogue('careers', cat).flatMap((c) => levelsForCareer(c.id, cat)).find((l) => l.skills.some((a) => 'id' in a))!;
    const career = entreeDuCoeurDe('careers', lv.carriere.id, cat)!;
    const skillId = lv.skills.flatMap((a) => ('id' in a ? [a.id] : []))[0];
    const groups = reverseGroups('skills', skillId, bibliotheque, cat);
    const careerRef = groups.find((g) => g.category === 'careers')?.referrers.find((r) => r.label === career.label);
    expect(careerRef).toBeTruthy();
    expect(careerRef!.detail).toMatch(/N\d/);
  });

  it('la spécialisation d’un Talent de Carrière → la fiche qu’elle nomme, par rang : une rune, un Domaine ; « toutes » n’en nomme aucune (DPG 20 l.755)', () => {
    const carrieres = (categorie: string, id: string) => reverseGroups(categorie, id).find((g) => g.category === 'careers')?.referrers.map((r) => [r.id, r.detail]) ?? [];
    expect([carrieres('qualities', 'rune-de-pierre'), carrieres('qualities', 'rune-de-rancune')]).toEqual([[['forgeron-des-runes', 'N1']], []]);
    expect(carrieres('domains', 'ombres')).toContainEqual(['umbramancien', 'N2']);
  });
  it('niveau alternatif : un référent par carrière, à son rang ; l’onglet Progression le montre après le niveau remplacé', () => {
    const { etude, autre, variante, livre } = lignesDeTest();
    const skill = collectionDuCatalogue('skills', cat).find((s) => !estSpecialisable('skill', s.id, cat))!.id;
    const niveaux = livre['careerLevels.json'].map((n) => (n.id === variante ? { ...n, skills: [{ id: skill }] } : n));
    const avec = catalogueAvec({ ...livre, 'careerLevels.json': niveaux });
    const biblio = bibliothequeDe(avec);
    const referents = reverseGroups('skills', skill, biblio, avec).find((g) => g.category === 'careers')!.referrers;
    expect(referents.filter((r) => [etude, autre].some((c) => c === r.id)).map((r) => [r.id, r.detail]).sort()).toEqual([[autre, 'N2'], [etude, 'N2']]);
    const fiche = categoryByKey('careers', biblio, avec)!.items.find((i) => i.id === etude)!;
    const titres = fiche.tabs![0].sections.map((s) => s.title);
    expect(titres.map((titre) => /Rang \d|Variante/.exec(String(titre))?.[0])).toEqual(['Rang 1', 'Rang 2', 'Variante', 'Rang 3', 'Rang 4', 'Rang 5']);
    expect(JSON.stringify(fiche.meta)).toContain('Bronze 1 → Bronze 5');
    expect(categoryByKey('careerLevels', biblio, avec)!.items.find((i) => i.id === variante)?.group).toBe(`${etude} ou ${autre}`);
  });

  it('lieux : tout `parent` est un id qui RÉSOUT (migration id-based, zéro orphelin)', () => {
    const locations = collectionDuCatalogue('locations', cat);
    for (const l of locations) {
      expect(typeof l.id, l.label).toBe('string');
      if (l.parent) expect(entreeDuCoeurDe('locations', l.parent.id, cat), `${l.label} → parent ${l.parent.id}`).toBeTruthy();
    }
    // Au moins un lieu-parent expose ses sous-lieux (inversion vivante).
    const parent = locations.find((l) => locations.some((c) => c.parent?.id === l.id));
    expect(parent && reverseGroups('locations', parent.id, bibliotheque, cat).some((g) => g.category === 'locations')).toBe(true);
  });

  it('état → ce qui l’inflige (inversion des ops `condition` des effets Flow/TriggeredEffect)', () => {
    // Au moins un état est infligé par un Sort (op condition dans spell.effects) → groupe inverse 'spells'.
    const e = collectionDuCatalogue('etats', cat).find((x) => reverseGroups('etats', x.id, bibliotheque, cat).some((g) => g.category === 'spells'));
    expect(e, 'un état infligé par un sort').toBeTruthy();
    expect(reverseGroups('etats', e!.id, bibliotheque, cat).find((g) => g.category === 'spells')?.title).toBe('Sorts l’infligeant');
  });

  it('entité non référencée → aucun groupe', () => {
    expect(reverseGroups('traits', '___inexistant___', bibliotheque, cat)).toEqual([]);
  });

  it('titre de section : déclaré AU SITE de la relation ; arête sans titre → repli GENERIC_PLURAL', () => {
    // creature.skills est déclarée sans titre spécifique → le groupe inverse titre au pluriel générique.
    const c = collectionDuCatalogue('creatures', cat).find((x) => x.skills.length > 0)!;
    const groups = reverseGroups('skills', c.skills[0].id, bibliotheque, cat);
    expect(groups.find((g) => g.category === 'creatures')?.title).toBe('Créatures');
  });

  it('bookContents(livre-de-base) groupe le contenu par catégorie', () => {
    const contents = bookContents('livre-de-base', bibliotheque, cat);
    expect(contents.length).toBeGreaterThan(0);
    // Les talents du LDB doivent apparaître.
    const tCat = contents.find((c) => c.category === 'talents');
    expect(tCat && tCat.entries.length).toBeGreaterThan(0);
    // Trié alpha à l'intérieur d'une catégorie.
    if (tCat) {
      const labels = tCat.entries.map((e) => e.label);
      expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'fr')));
    }
  });
});

describe('auto-liage du vocabulaire de la bibliothèque', () => {
  const source = { book: 'livre-de-test-auto-liage', page: 1 };
  const competence = { type: 'skills', acces: 'base', characteristic: 'force', desc: 'Compétence de test.', source } as const;
  const talent = { type: 'talents', max: null, test: null, source } as const;
  const trait = { type: 'traits', desc: 'Trait de test.', source } as const;
  const bibliotheque = {
    [fichierDesCompetences]: [
      { ...competence, id: 'epure-de-test', label: 'Épure' },
      { ...competence, id: 'aplomb-competence-de-test', label: 'Aplomb' },
      { ...competence, id: 'mot-court-de-test', label: 'Fil' },
    ],
    [fichierDesTalents]: [
      { ...talent, id: 'accord-talent-de-test', label: 'Accord' },
      { ...talent, id: 'aplomb-talent-de-test', label: 'Aplomb' },
    ],
    [fichierDesTraits]: [
      { ...trait, id: 'double-de-test', label: 'Accord' },
      { ...trait, id: 'corruption-trait-de-test', label: 'Corruption' },
    ],
    [fichierDesManoeuvres]: [{
      id: 'double-de-test', type: 'maneuvers', rendu: null, label: 'Enroulement', kind: 'arme',
      activation: 'action', coutEnAvantage: 0, ciblage: 'soi', effects: [], source,
    }],
    [fichierDesEtats]: [{
      id: 'ombre-de-test', type: 'etats', label: 'Ombre douce', marqueCouleur: '#112233', desc: 'État de test.', source,
    }],
    [fichierDesCaracteristiques]: [{
      id: 'corruption', type: 'characteristics', label: 'Corruption', abr: 'CT', nature: 'compteur', desc: 'Jauge de test.', source,
    }],
  } satisfies LivreDeTest;
  const cat = catalogueDeTest(bibliotheque);
  const mentions = (texte: string, selfCategory?: string, selfId?: string) =>
    tokenizeLinks(texte, selfCategory, selfId, bibliotheque, cat);

  it('garde le texte autour du lien et écarte la fiche elle-même par catégorie et id', () => {
    expect(mentions('Voici Épure.')).toEqual([
      'Voici ', { category: 'skills', id: 'epure-de-test', label: 'Épure', text: 'Épure' }, '.',
    ]);
    expect(mentions('Voici Épure.', 'skills', 'epure-de-test')).toEqual(['Voici Épure.']);
    expect(mentions('Enroulement', 'traits', 'double-de-test')).toEqual([
      { category: 'maneuvers', id: 'double-de-test', label: 'Enroulement', text: 'Enroulement' },
    ]);
    expect(mentions('Du vocabulaire inconnu.')).toEqual(['Du vocabulaire inconnu.']);
  });

  it('indexe un libellé unique et écarte les collisions et les libellés courts', () => {
    const idx = labelIndex(bibliotheque, cat);
    expect(idx.get(replier('Épure'))).toEqual({ category: 'skills', label: 'Épure' });
    expect(idx.has(replier('Accord'))).toBe(false);
    expect(idx.has(replier('Fil'))).toBe(false);
  });

  it('respecte la casse et les accents du libellé entier dès le début de phrase', () => {
    expect(mentions('Épure, épure, Epure.')).toEqual([
      { category: 'skills', id: 'epure-de-test', label: 'Épure', text: 'Épure' }, ', épure, Epure.',
    ]);
    expect(mentions('Ombre douce, ombre douce, Ombre Douce.')).toEqual([
      { category: 'etats', id: 'ombre-de-test', label: 'Ombre douce', text: 'Ombre douce' }, ', ombre douce, Ombre Douce.',
    ]);
  });

  it('retrouve le singulier et garde le texte exact des pluriels simples et composés', () => {
    expect(mentions('Épures et Ombres douces.')).toEqual([
      { category: 'skills', id: 'epure-de-test', label: 'Épure', text: 'Épures' }, ' et ',
      { category: 'etats', id: 'ombre-de-test', label: 'Ombre douce', text: 'Ombres douces' }, '.',
    ]);
  });

  it('absorbe la spécialisation adjacente dans une seule mention', () => {
    expect(mentions('Épure (Histoire) puis Épure.')).toEqual([
      { category: 'skills', id: 'epure-de-test', label: 'Épure', text: 'Épure (Histoire)', spec: 'Histoire' }, ' puis ',
      { category: 'skills', id: 'epure-de-test', label: 'Épure', text: 'Épure', spec: undefined }, '.',
    ]);
  });

  it('résout un homonyme de talent et de trait selon la priorité puis le contexte de fiche', () => {
    expect(mentions('Accord')).toEqual([{ category: 'talents', id: 'accord-talent-de-test', label: 'Accord', text: 'Accord' }]);
    expect(mentions('Accord', 'traits')).toEqual([{ category: 'traits', id: 'double-de-test', label: 'Accord', text: 'Accord' }]);
  });

  it('résout les formes préfixées d’une compétence et d’un talent homonymes', () => {
    expect(mentions('Aplomb, Compétence Aplomb, Talent Aplomb.')).toEqual([
      'Aplomb, ', { category: 'skills', id: 'aplomb-competence-de-test', label: 'Aplomb', text: 'Compétence Aplomb' }, ', ',
      { category: 'talents', id: 'aplomb-talent-de-test', label: 'Aplomb', text: 'Talent Aplomb' }, '.',
    ]);
  });

  it('lie la forme de jauge et départage le nom nu au seul contexte de la fiche', () => {
    const jauge = { category: 'characteristics', id: 'corruption', label: 'Corruption', text: 'Points de Corruption' };
    const texte = 'Points de Corruption et Corruption.';
    expect(mentions(texte)).toEqual([jauge, ' et Corruption.']);
    expect(mentions(texte, 'traits', 'double-de-test')).toEqual([
      jauge, ' et ', { category: 'traits', id: 'corruption-trait-de-test', label: 'Corruption', text: 'Corruption' }, '.',
    ]);
  });
});

it('renommer une créature par setDataset reconstruit le graphe inverse et l’index des libellés du processus', () => {
  const traitId = idDeFixture('trait', 'trait-de-test-fraicheur');
  const source = { book: 'livre-de-test-fraicheur', page: 1 };
  const trait = { id: traitId, type: 'traits', label: 'Trait de fraîcheur', desc: 'Trait de test.', source } as const;
  const creature = {
    id: 'creature-de-test-fraicheur', type: 'creatures', label: 'Créature de fraîcheur initiale', titre: null, folder: null,
    char: {}, traits: [{ id: traitId }], optionals: [], skills: [], talents: [], trappings: [], spells: [],
    appearance: { species: 'humain' }, source,
  } satisfies NonNullable<LivreDeTest['creatures.json']>[number];
  const renommee = 'Créature de fraîcheur renommée';
  const creaturesAvant = [...datasetArray('creatures')];
  const traitsAvant = [...datasetArray('traits')];
  try {
    setDataset('traits', [...traitsAvant, trait]);
    setDataset('creatures', [...creaturesAvant, creature]);
    expect(groupHas(reverseGroups('traits', traitId), 'creatures', creature.label)).toBe(true);
    expect(labelIndex().get(replier(creature.label))?.label).toBe(creature.label);

    setDataset('creatures', [...creaturesAvant, { ...creature, label: renommee }]);
    const groupes = reverseGroups('traits', traitId);
    expect(groupHas(groupes, 'creatures', renommee)).toBe(true);
    expect(groupHas(groupes, 'creatures', creature.label)).toBe(false);
    expect(labelIndex().get(replier(renommee))?.label).toBe(renommee);
  } finally {
    setDataset('creatures', creaturesAvant);
    setDataset('traits', traitsAvant);
  }
});
