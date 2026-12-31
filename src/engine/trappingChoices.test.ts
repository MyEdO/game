import { describe, it, expect } from 'vitest';
import {
  atoutChoisi,
  dotationsDuHeros,
  emplacementsDeDotation,
  emplacementTranche,
  estEmplacementDeDotation,
  estEmplacementRacine,
  libelleDeLaValeur,
  porteurDeLEspece,
  resolveTrappingChoices,
  sousEmplacementActif,
  valeurParDefaut,
  valeursDeLEmplacement,
  type ChoixDeDotation,
} from './trappingChoices';
import { desDuTest } from './dice.testkit';
import { profilDeTest } from './combattantDeTest.testkit';
import { inventaireTire } from './inventaire.testkit';
import { craftAtoutCount } from './qualities/craftEconomy';
import { adresseDeCreation } from './adresseDeCreation';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { trappingRefLabel } from '../data/schemas/catalogue/libelles';
import { fabricationAtouts, groupeDeLArme, qualityInstance, repondAuJoker } from '../data/schemas/catalogue/objets';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import type { QualityRef, TrappingRef } from '../data/schemas/grammaire/reference';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

const dot = adresseDeCreation.dotation;
const CARRIERE_FIXTURE = 'artiste';
const DOTATIONS_FIXTURE: { classe: EntreeDuDataset<'classes'>['trappings']; niveau: EntreeDuDataset<'careerLevels'>['trappings'] } = {
  classe: [{ pick: 1, of: [{ id: 'miroir-a-main' }, { id: 'fleuret', qualityChoice: 'qualite' }] }],
  niveau: [
    { wildcard: 'arme' },
    { id: 'pinceau' },
    { pick: 1, of: [{ pick: 1, of: [{ id: 'dague' }, { wildcard: 'arme' }] }, { id: 'grande-hache' }] },
    { id: 'fleuret', qualityChoice: 'qualite' },
    { pick: 1, of: [{ id: 'dague' }, { lot: [{ id: 'arc' }, { id: 'fleche', count: { fixed: 10 } }] }] },
    { wildcard: 'arme', groupe: { id: 'deux-mains' } },
    { wildcard: 'arme', qualityChoice: 'qualite' },
  ],
};

const source = { book: 'livre-de-base', page: 292 } as const;
type QualiteDeTest = NonNullable<LivreDeTest['qualities.json']>[number];
function qualite(id: string, patch: Partial<QualiteDeTest> = {}): QualiteDeTest {
  return { id, type: 'qualities', label: id, polarite: 'atout', subType: 'objet', desc: 'Qualité de test.', source, ...patch };
}

type ObjetDeTest = NonNullable<LivreDeTest['trappings.json']>[number];
const objet = {
  type: 'trappings', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source,
} satisfies Pick<ObjetDeTest, 'type' | 'accord' | 'categorie' | 'subType' | 'availability' | 'qualities' | 'price' | 'source'>;
const arme = { ...objet, categorie: 'melee', damage: { plusBF: true, flat: 0 } } as const;
const trappings: readonly ObjetDeTest[] = [
  { ...arme, id: 'baton-de-combat', label: 'Bâton de combat' },
  { ...arme, accord: 'feminin', id: 'dague', label: 'Dague' },
  { ...arme, id: 'fleuret', label: 'Fleuret' },
  { ...arme, accord: 'feminin', id: 'grande-hache', label: 'Grande hache', subType: { id: 'deux-mains' } },
  { ...arme, accord: 'feminin', id: 'rapiere', label: 'Rapière' },
  { ...objet, id: 'costume-de-cour', label: 'Habit de cour', enc: 1 },
  { ...objet, accord: 'feminin', id: 'fleche', label: 'Flèche', categorie: 'ammunition' },
];
const construireCatalogue = ({
  objets = trappings,
  qualites,
}: { objets?: LivreDeTest['trappings.json']; qualites?: LivreDeTest['qualities.json'] } = {}) => catalogueDeTest({
  'classes.json': [{ id: 'courtisans', type: 'classes', label: 'Classe de test', desc: 'Classe de test.', source, trappings: DOTATIONS_FIXTURE.classe }],
  'careers.json': [{ id: CARRIERE_FIXTURE, type: 'careers', label: 'Carrière de test', desc: 'Carrière de test.', source, class: { id: 'courtisans' } }],
  'careerLevels.json': [{
    id: 'artiste-1', type: 'careerLevels', label: 'Niveau de test', source,
    carriere: { id: CARRIERE_FIXTURE }, niveau: 1, skills: [], talents: [], characteristics: [],
    statut: { tier: 'argent', standing: 1 }, trappings: DOTATIONS_FIXTURE.niveau,
  }],
  'trappings.json': objets,
  'siege-engines.json': [{
    ...arme, type: 'siege-engines', carcasse: { id: 'charrette' }, id: 'engin-prive-dotation', label: 'Engin de test', subType: { id: 'armes-de-siege' },
    availability: 'commune', price: { gold: 0, silver: 0, brass: 0 },
  }],
  'qualities.json': qualites ?? [
    qualite('raffine', { label: 'Raffiné', capabilities: { repetable: true } }),
    qualite('solide', { label: 'Solide', indice: { label: 'Indice' }, capabilities: { repetable: true } }),
    qualite('leger'),
    qualite('pratique'),
    qualite('maudit', { capabilities: { objetMagique: true } }),
  ],
});
const cat = construireCatalogue();
const catAtouts = construireCatalogue({
  qualites: [
    qualite('raffine', { capabilities: { repetable: true } }),
    qualite('zeta-unique'),
    qualite('alpha-indice', { indice: { label: 'Indice' }, capabilities: { repetable: true } }),
  ],
});

const dotations = (catalogue: Catalogue) => dotationsDuHeros({}, CARRIERE_FIXTURE, 1, catalogue);
const resoudre = (choices: ChoixDeDotation, catalogue: Catalogue = cat): TrappingRef[] =>
  resolveTrappingChoices(dotations(catalogue), choices, catalogue).map(({ ref }) => ref);

describe('emplacementsDeDotation — énumération canonique (classe PUIS niveau, chemin des branches)', () => {
  it('adresse chaque emplacement par sa position dans les dotations (classe puis niveau), puis ses indices de branche', () => {
    expect(emplacementsDeDotation(dotations(cat), cat).map((e) => [e.adresse, e.sorte])).toEqual([
      [dot([0]), 'branches'],
      [dot([0, 1]), 'atout'],
      [dot([1]), 'joker'],
      [dot([3]), 'branches'],
      [dot([3, 0]), 'branches'],
      [dot([3, 0, 1]), 'joker'],
      [dot([4]), 'atout'],
      [dot([5]), 'branches'],
      [dot([6]), 'joker'],
      [dot([7]), 'joker'],
      [dot([7, 0]), 'atout'],
    ]);
    expect(emplacementsDeDotation(dotations(cat), cat).filter(estEmplacementRacine).map((e) => e.adresse)).toEqual([dot([0]), dot([1]), dot([3]), dot([4]), dot([5]), dot([6]), dot([7])]);
  });

  it('`estEmplacementDeDotation` : `{pick, of}`, `{wildcard}`, `{id, qualityChoice}` ; une ref concrète n\'en est pas un', () => {
    expect([{ pick: 1, of: [] }, { wildcard: 'arme' }, { wildcard: 'arme', groupe: { id: 'lancer' } }, { id: 'fleuret', qualityChoice: 'qualite' }].map((r) => estEmplacementDeDotation(r as TrappingRef))).toEqual([true, true, true, true]);
    expect(([{ id: 'dague' }, { texte: 'Toges' }, { id: 'cheval', type: 'creature' }, { id: 'charrette', type: 'vehicle' }, { id: 'canon-petit', type: 'engin' }] as TrappingRef[]).map(estEmplacementDeDotation)).toEqual([false, false, false, false, false]);
  });
});

describe('resolveTrappingChoices — les choix par adresse', () => {
  it('résout et matérialise une arme privée dans un joker sous A, conserve le joker sous B, puis retrouve A', () => {
    const id = 'arme-privee-choix-dotation';
    const label = 'Arme de dotation privée';
    const a = catalogueDeTest({ 'trappings.json': [{ ...arme, id, label }] });
    const b = catalogueDeTest({});
    const refs: TrappingRef[] = [{ wildcard: 'arme' }];
    const choix = { [dot([0])]: id };
    const inventaire = (catalogue: Catalogue, resolues: TrappingRef[]) =>
      inventaireTire(resolues, desDuTest, () => 'arme-dotee', catalogue);

    const premier = resolveTrappingChoices(refs, choix, a).map(({ ref }) => ref);
    expect(premier).toEqual([{ id }]);
    expect(inventaire(a, premier)).toMatchObject([{ trappingId: id, label }]);

    const autre = resolveTrappingChoices(refs, choix, b).map(({ ref }) => ref);
    expect(autre).toEqual(refs);
    expect(inventaire(b, autre)).toEqual([]);

    const retour = resolveTrappingChoices(refs, choix, a).map(({ ref }) => ref);
    expect(retour).toEqual(premier);
    expect(inventaire(a, retour)).toEqual(inventaire(a, premier));
  });

  it('contrat positif : branche B d\'un `{pick, of}`, arme d\'un `{wildcard}`, Atout d\'un `{id, qualityChoice}`', () => {
    expect(resoudre({ [dot([0])]: 1, [dot([0, 1])]: 'solide', [dot([1])]: 'baton-de-combat', [dot([3])]: 1, [dot([4])]: 'leger' })).toEqual([
      { id: 'fleuret', qualities: [{ id: 'solide', value: 1 }] },
      { id: 'baton-de-combat' },
      { id: 'pinceau' },
      { id: 'grande-hache' },
      { id: 'fleuret', qualities: [{ id: 'leger' }] },
      DOTATIONS_FIXTURE.niveau[4],
      DOTATIONS_FIXTURE.niveau[5],
      DOTATIONS_FIXTURE.niveau[6],
    ]);
  });

  it('un lot choisi rend ses membres à sa place ; un joker de groupe rend son arme ; un joker à Atout rend son arme et l’Atout choisi', () => {
    expect(resoudre({ [dot([5])]: 1, [dot([6])]: 'grande-hache', [dot([7])]: 'rapiere', [dot([7, 0])]: 'solide' }).slice(4)).toEqual([
      { id: 'fleuret', qualities: [{ id: 'raffine' }] },
      { id: 'arc' },
      { id: 'fleche', count: { fixed: 10 } },
      { id: 'grande-hache' },
      { id: 'rapiere', qualities: [{ id: 'solide', value: 1 }] },
    ]);
    expect(resoudre({ [dot([5])]: 0, [dot([7])]: 'rapiere' }).slice(5), 'l’Atout non choisi du joker prend son défaut').toEqual([
      { id: 'dague' },
      DOTATIONS_FIXTURE.niveau[5],
      { id: 'rapiere', qualities: [{ id: 'raffine' }] },
    ]);
  });

  it('un `{pick, of}` imbriqué se résout par le chemin de ses branches', () => {
    expect(resoudre({ [dot([3])]: 0, [dot([3, 0])]: 1, [dot([3, 0, 1])]: 'dague' })[3]).toEqual({ id: 'dague' });
  });

  it('sans choix : `{pick, of}` et joker restent tels quels, l’Atout prend son défaut (raffine)', () => {
    expect(resoudre({})).toEqual([
      DOTATIONS_FIXTURE.classe[0],
      { wildcard: 'arme' },
      { id: 'pinceau' },
      DOTATIONS_FIXTURE.niveau[2],
      { id: 'fleuret', qualities: [{ id: 'raffine' }] },
      DOTATIONS_FIXTURE.niveau[4],
      DOTATIONS_FIXTURE.niveau[5],
      DOTATIONS_FIXTURE.niveau[6],
    ]);
  });

  it('une branche choisie dont le `{pick, of}` imbriqué n’est pas tranché rend ce `{pick, of}` tel quel', () => {
    expect(resoudre({ [dot([3])]: 0 })[3]).toEqual({ pick: 1, of: [{ id: 'dague' }, { wildcard: 'arme' }] });
  });

  it('les MÊMES choix survivent à un renommage du `label` des objets dans la donnée', () => {
    const choix = { [dot([0])]: 1, [dot([1])]: 'baton-de-combat', [dot([3])]: 1 };
    const avant = resoudre(choix);
    const renomme = construireCatalogue({
      objets: trappings.map((t) => ({ ...t, label: `${t.label} (renommé)` })),
    });
    expect(trappingRefLabel({ id: 'grande-hache' }, renomme)).toMatch(/renommé/);
    expect(resoudre(choix, renomme)).toEqual(avant);
  });

  it('une valeur hors des branches laisse le `{pick, of}` tel quel', () => {
    expect(resoudre({ [dot([3])]: 9 })[3]).toEqual(DOTATIONS_FIXTURE.niveau[2]);
  });

  it('trappingRefLabel({pick, of}) joint les branches par " ou "', () => {
    expect(trappingRefLabel({ pick: 1, of: [{ nature: 'personne', label: 'A' }, { nature: 'personne', label: 'B' }] }, cat)).toBe('A ou B');
  });

  it('trappingRefLabel affiche « (qualité au choix) » / les Atouts attachés', () => {
    expect(trappingRefLabel({ id: 'fleuret', qualityChoice: 'qualite' }, cat)).toBe('Fleuret (qualité au choix)');
    expect(trappingRefLabel({ id: 'costume-de-cour', qualityChoice: 'haute' }, cat)).toBe('Habit de cour (Haute Qualité au choix)');
    expect(trappingRefLabel({ id: 'fleuret', qualities: [{ id: 'solide' }] }, cat)).toBe('Fleuret (Solide)');
  });

  it('fabricationAtouts() est DÉRIVÉ de qualities.json (atout/objet, hors magie), pas une liste codée', () => {
    const catQualites = catalogueDeTest({
      'qualities.json': [
        qualite('atout-objet-de-fixture'),
        qualite('atout-magique-de-fixture', { capabilities: { objetMagique: true } }),
        qualite('defaut-objet-de-fixture', { polarite: 'defaut' }),
        qualite('atout-d-arme-de-fixture', { subType: 'arme' }),
      ],
    });
    expect(fabricationAtouts(catQualites)).toEqual(['atout-objet-de-fixture']);
  });
});

describe('emplacementTranche — le joueur a-t-il tranché ?', () => {
  const emplacement = (adresse: string) => emplacementsDeDotation(dotations(cat), cat).find((e) => e.adresse === adresse)!;

  it('un `{pick, of}` exige sa branche, et le choix de l\'emplacement que porte cette branche', () => {
    const e = emplacement(dot([3]));
    expect(emplacementTranche(e, {}, cat)).toBe(false);
    expect(emplacementTranche(e, { [dot([3])]: 1 }, cat)).toBe(true);
    expect(emplacementTranche(e, { [dot([3])]: 0 }, cat)).toBe(false);
    expect(emplacementTranche(e, { [dot([3])]: 0, [dot([3, 0])]: 1 }, cat)).toBe(false);
    expect(emplacementTranche(e, { [dot([3])]: 0, [dot([3, 0])]: 1, [dot([3, 0, 1])]: 'dague' }, cat)).toBe(true);
    expect(emplacementTranche(e, { [dot([3])]: 7 }, cat)).toBe(false);
  });

  it('un `{wildcard}` exige un objet ; un `{id, qualityChoice}` l\'est toujours, seul ou sous une branche', () => {
    expect(emplacementTranche(emplacement(dot([1])), {}, cat)).toBe(false);
    expect(emplacementTranche(emplacement(dot([1])), { [dot([1])]: 'dague' }, cat)).toBe(true);
    expect(emplacementTranche(emplacement(dot([4])), {}, cat)).toBe(true);
    expect(emplacementTranche(emplacement(dot([0])), { [dot([0])]: 1 }, cat)).toBe(true);
  });

  it('un joker à Atout exige son arme, son Atout l’est toujours ; un lot choisi l’est', () => {
    expect(emplacementTranche(emplacement(dot([7])), {}, cat)).toBe(false);
    expect(emplacementTranche(emplacement(dot([7])), { [dot([7])]: 'rapiere' }, cat)).toBe(true);
    expect(emplacementTranche(emplacement(dot([5])), { [dot([5])]: 1 }, cat)).toBe(true);
  });
});

describe('valeursDeLEmplacement — le domaine d’une arme au choix', () => {
  const emplacement = (adresse: string) => emplacementsDeDotation(dotations(cat), cat).find((e) => e.adresse === adresse)!;
  const groupeDe = (id: string) => groupeDeLArme(entreeDe('trappings', id, cat)!, cat);

  it('aucune pièce de siège ni munition parmi les armes d’un joker, nu ou de groupe (#156)', () => {
    for (const adresse of [dot([1]), dot([6]), dot([7])]) {
      const ids = valeursDeLEmplacement(emplacement(adresse), { size: 'moyenne' }, cat);
      expect(ids, adresse).not.toContain('engin-prive-dotation');
      const objets = ids.map((id) => entreeDe('trappings', String(id), cat)!);
      expect(objets.filter((t) => t.subType?.id === 'armes-de-siege' || t.categorie === 'ammunition').map((t) => t.id), adresse).toEqual([]);
    }
  });

  it('un joker de groupe ne rend que les armes de son Groupe, et l’Atout de son joker les Atouts de Fabrication', () => {
    const armes = valeursDeLEmplacement(emplacement(dot([6])), { size: 'moyenne' }, cat);
    expect(armes.length).toBeGreaterThan(0);
    expect([...new Set(armes.map((id) => groupeDe(String(id))))]).toEqual(['deux-mains']);
    expect(valeursDeLEmplacement(emplacement(dot([7, 0])), { size: 'moyenne' }, cat)).toEqual(fabricationAtouts(cat));
  });

  it('offre l’arme réservée si le catalogue accorde son Groupe à l’espèce du porteur', () => {
    const ficheGroupe = { id: 'groupe-prive-de-dotation', type: 'groups' as const, label: 'Groupe de test', source };
    const catalogueDuGroupe = catalogueDeTest({ 'groups.json': [ficheGroupe] });
    const groupe = jugerSousCatalogue(catalogueDuGroupe, () => idDe('groupe').parse(ficheGroupe.id));
    const id = 'arme-reservee-de-dotation';
    const espece: NonNullable<LivreDeTest['species.json']>[number] = {
      id: 'espece-de-dotation', type: 'species', label: 'Espèce de test', source,
      refChar: { id: 'humain' }, refCareer: { id: 'humain' }, movement: 4,
      fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: profilDeTest(),
      skills: [], talents: [], grantGroups: [],
    };
    const catalogueAvecGroupes = (grantGroups: typeof espece.grantGroups) => catalogueDeTest({
      'groups.json': [ficheGroupe],
      'trappings.json': [{ ...arme, accord: 'feminin', id, label: 'Arme réservée de test', reserveeA: { id: groupe } }],
      'species.json': [{ ...espece, grantGroups }],
    });
    const a = catalogueAvecGroupes([groupe]);
    const b = catalogueAvecGroupes(espece.grantGroups);
    const fiche = entreeDe('species', espece.id, a)!;
    const joker = emplacement(dot([1]));
    const choix = (catalogue: Catalogue) => valeursDeLEmplacement(joker, porteurDeLEspece(fiche, catalogue), catalogue);

    expect([a, b, a].map(choix)).toEqual([[id], [], [id]]);
  });
});

describe('valeursDeLEmplacement — l’objet magique au choix (LDB 08 l.2500 ; ADE II 21 l.21-36, l.187-249 ; HEPG 26 l.17)', () => {
  const table = (id: string, ops: GameOp[][]): EntreeDuDataset<'effectTables'> => ({
    id, type: 'tables', kind: 'tiree', label: id, die: { n: 1, sides: ops.length }, source,
    entries: ops.map((o, i) => ({ id: `${id}-${i + 1}`, min: i + 1, max: i + 1, label: `Rangée ${i + 1}`, ops: o })),
  } as EntreeDuDataset<'effectTables'>);
  const donne = (id: string, reste: object = {}): GameOp => ({ op: 'giveTrapping', objet: { id }, ...reste } as GameOp);
  const tire = (id: string): GameOp => ({ op: 'rollTable', table: { id } } as GameOp);
  const magique = { artefact: { id: 'arme' } } as const;
  const genre = (id: string, champs: object = {}) => ({ id, type: 'artefacts', label: id, source, ...champs });
  const capacite = (id: string, champs: object = {}) => qualite(id, { subType: 'arme', capabilities: { objetMagique: true }, artefacts: ['arme'], ...champs } as never);
  const catMagique = catalogueDeTest({
    'artefacts.json': [genre('arme', { categories: ['melee', 'distance'] }), genre('anneau-magique')] as never,
    'groups.json': ['orcs', 'elfes', 'halflings'].map((id) => ({ id, type: 'groups', label: id, source })) as never,
    'regles.json': [{ id: 'creation-d-artefact', type: 'regles', label: 'Création de test', source, creationDArtefact: { capacitesMax: 5 } }] as never,
    'qualities.json': [capacite('ardente'), capacite('fatale', { specsSource: 'creaturesVisees' }), capacite('d-anneau', { artefacts: ['anneau-magique'] })],
    'trappings.json': [
      { ...arme, ...magique, id: 'lame-runique', label: 'Lame runique' },
      { ...arme, id: 'lame-ordinaire', label: 'Lame ordinaire' },
      { ...objet, artefact: { id: 'anneau-magique' }, id: 'anneau', label: 'Anneau' },
      { ...objet, artefact: { id: 'anneau-magique' }, id: 'bague', label: 'Bague', specsSource: 'creaturesVisees' },
      { ...objet, id: 'plume', label: 'Plume' },
    ] as never,
    'tables.json': [
      table('artefacts-magiques', [[tire('armes'), tire('atouts')], [tire('babioles')]]),
      table('armes', [[donne('lame-runique')], [donne('lame-ordinaire')]]),
      table('babioles', [[donne('anneau', { count: 2 }), tire('atouts')], [donne('bague', { target: { id: 'cibles' } })], [donne('plume')], [tire('armes')]]),
      table('atouts', [[]]),
      { ...table('creature-aleatoire', [[], []]), entries: ['orcs', 'elfes'].map((id, i) => ({ id, min: i + 1, max: i + 1, label: id, ops: [] })) } as EntreeDuDataset<'effectTables'>,
    ],
  });
  const [plume, bague] = ['plume', 'bague'] as const;
  const valeurs = (ref: TrappingRef) => valeursDeLEmplacement(emplacementsDeDotation([ref], catMagique)[0], { size: undefined, groups: [] }, catMagique);
  const resolu = (ref: TrappingRef, choix: Record<string, string>) => resolveTrappingChoices([ref], choix as never, catMagique).map((r) => r.ref);
  const suite = (ref: TrappingRef, id: string) => sousEmplacementActif(emplacementsDeDotation([ref], catMagique)[0], { [dot([0])]: id } as never, catMagique);

  it('offre les objets que donnent les tableaux, l’artefact du livre comme l’objet qu’une capacité magique enchante ; une arme magique, les seules armes', () => {
    expect(valeurs({ wildcard: 'objetMagique' })).toEqual(['lame-runique', 'lame-ordinaire', 'anneau', bague]);
    expect(valeurs({ wildcard: 'armeMagique' })).toEqual(['lame-runique', 'lame-ordinaire']);
  });

  it('l’objet choisi ouvre sa capacité magique, une par cible quand elle en demande une, ou sa spécialisation', () => {
    const portees = (e: ReturnType<typeof suite>) => e && valeursDeLEmplacement(e, { size: undefined, groups: [] }, catMagique);
    expect(portees(suite({ wildcard: 'armeMagique' }, 'lame-ordinaire'))).toEqual(['ardente', 'fatale|orcs', 'fatale|elfes']);
    expect(portees(suite({ wildcard: 'objetMagique' }, bague))).toEqual(['orcs', 'elfes']);
    expect(portees(suite({ wildcard: 'objetMagique' }, 'anneau'))).toBeUndefined();
  });

  it('la valeur choisie rend l’objet, sa quantité, sa capacité et sa spécialisation ; une valeur que le joker n’offre pas le laisse au choix', () => {
    expect(resolu({ wildcard: 'objetMagique' }, { [dot([0])]: 'anneau' })).toEqual([{ id: 'anneau', count: { fixed: 2 } }]);
    expect(resolu({ wildcard: 'armeMagique' }, { [dot([0])]: 'lame-ordinaire', [dot([0, 1])]: 'fatale|orcs' })).toEqual([{ id: 'lame-ordinaire', qualities: [{ id: 'fatale', arg: 'orcs' }] }]);
    expect(resolu({ wildcard: 'objetMagique' }, { [dot([0])]: bague, [dot([0, 3])]: 'elfes' })).toEqual([{ id: bague, spec: 'elfes' }]);
    expect(resolu({ wildcard: 'objetMagique' }, { [dot([0])]: plume })).toEqual([{ wildcard: 'objetMagique' }]);
    expect(resolu({ wildcard: 'armeMagique' }, { [dot([0])]: 'anneau' })).toEqual([{ wildcard: 'armeMagique' }]);
  });

  it('un objet magique de naissance ou par ses qualités répond à son joker, une arme magique aux deux, un objet ordinaire à aucun', () => {
    const repond = (objet: { id: string; qualities?: { id: string }[] }) => (['objetMagique', 'armeMagique'] as const).map((wildcard) => repondAuJoker({ wildcard }, objet, catMagique));
    expect([{ id: 'anneau' }, { id: 'lame-runique' }, { id: plume }, { id: 'lame-ordinaire' }, { id: 'lame-ordinaire', qualities: [{ id: 'ardente' }] }].map(repond))
      .toEqual([[true, false], [true, true], [false, false], [false, false], [true, true]]);
  });
});

describe('emplacement `atout` : les combinaisons d’Atouts de sa classe de qualité (LDB 60 l.7 ; LDB 60 l.11)', () => {
  const atoutDe = (ref: TrappingRef) => {
    const [e] = emplacementsDeDotation([ref], cat);
    if (e?.sorte !== 'atout') throw new Error(`pas un emplacement atout : ${JSON.stringify(ref)}`);
    return e;
  };
  const deQualite = () => atoutDe({ id: 'costume-de-cour', qualityChoice: 'qualite' });
  const deHauteQualite = () => atoutDe({ id: 'costume-de-cour', qualityChoice: 'haute' });
  const resolu = (ref: TrappingRef, v?: string, catalogue: Catalogue = catAtouts) =>
    resolveTrappingChoices([ref], v === undefined ? {} : { [dot([0])]: v }, catalogue)[0].ref;

  it('de Qualité : chaque Atout de Fabrication seul, dans l’ordre de la donnée', () => {
    expect(valeursDeLEmplacement(deQualite(), { size: 'moyenne' }, catAtouts)).toEqual(['raffine', 'zeta-unique', 'alpha-indice']);
  });

  it('de Haute Qualité sur un objet d’Encombrement 1 : toutes les paires, un doublon pour le seul Atout qui peut être pris plusieurs fois (LDB 60 l.26 ; LDB 60 l.30)', () => {
    expect(valeursDeLEmplacement(deHauteQualite(), { size: 'moyenne' }, catAtouts)).toEqual(['raffine+raffine', 'raffine+zeta-unique', 'alpha-indice+raffine', 'alpha-indice+zeta-unique', 'alpha-indice+alpha-indice']);
  });

  it('sans choix, l’emplacement pose sa combinaison par défaut : autant de Raffiné que d’Atouts', () => {
    expect(valeurParDefaut(deQualite(), catAtouts)).toBe('raffine');
    expect(valeurParDefaut(deHauteQualite(), catAtouts)).toBe('raffine+raffine');
    expect(resolu({ id: 'costume-de-cour', qualityChoice: 'haute' })).toEqual({ id: 'costume-de-cour', qualities: [{ id: 'raffine' }, { id: 'raffine' }] });
  });

  it('un Atout indicé pris deux fois est une entrée d’Indice 2, un autre deux entrées ; une paire mixte, une entrée par Atout (LDB 60 l.30-32)', () => {
    const habit: TrappingRef = { id: 'costume-de-cour', count: { fixed: 4 }, qualityChoice: 'haute' };
    expect(resolu(habit, 'alpha-indice+alpha-indice')).toEqual({ id: 'costume-de-cour', count: { fixed: 4 }, qualities: [{ id: 'alpha-indice', value: 2 }] });
    expect(resolu(habit, 'raffine+raffine')).toEqual({ id: 'costume-de-cour', count: { fixed: 4 }, qualities: [{ id: 'raffine' }, { id: 'raffine' }] });
    expect(resolu(habit, 'alpha-indice+raffine')).toEqual({ id: 'costume-de-cour', count: { fixed: 4 }, qualities: [{ id: 'raffine' }, { id: 'alpha-indice', value: 1 }] });
  });

  it('une valeur hors des combinaisons offertes prend la valeur par défaut, jamais un Atout découpé ou étranger', () => {
    const habit: TrappingRef = { id: 'costume-de-cour', qualityChoice: 'haute' };
    for (const v of ['zeta-unique+zeta-unique', 'zeta-unique+raffine', 'raffine', 'maudit', 'raffine+raffine+raffine']) {
      expect(atoutChoisi(deHauteQualite(), { [dot([0])]: v }, catAtouts), v).toBe('raffine+raffine');
      expect(resolu(habit, v)!, v).toEqual({ id: 'costume-de-cour', qualities: [{ id: 'raffine' }, { id: 'raffine' }] });
    }
    expect(resolu({ id: 'costume-de-cour', qualityChoice: 'qualite' }, 'raffine+raffine')).toEqual({ id: 'costume-de-cour', qualities: [{ id: 'raffine' }] });
  });

  it('le libellé d’une combinaison nomme chacune de ses prises, celui d’un Atout seul son Atout', () => {
    expect(libelleDeLaValeur(deHauteQualite(), 'alpha-indice+raffine', catAtouts)).toBe('raffine, alpha-indice 1');
    expect(libelleDeLaValeur(deHauteQualite(), 'raffine+raffine', catAtouts)).toBe('raffine, raffine');
    expect(libelleDeLaValeur(deQualite(), 'zeta-unique', catAtouts)).toBe('zeta-unique');
  });

  it('le choix « maudit » sur des vêtements de qualité pose le défaut : Maudit n’est pas un Atout de Fabrication', () => {
    expect(resolveTrappingChoices([{ id: 'vetements', qualityChoice: 'qualite' }], { [dot([0])]: 'maudit' }, cat)).toEqual([{ adresse: dot([0]), ref: { id: 'vetements', qualities: [{ id: 'raffine' }] } }]);
  });

  it('un Habit de cour de Haute Qualité (LDB 65 l.21, Encombrement 1) offre huit paires d’Atouts, chacune de deux prises (arbitrage #4053)', () => {
    const habit: TrappingRef = { id: 'costume-de-cour', qualityChoice: 'haute' };
    const valeurs = valeursDeLEmplacement(atoutDe(habit), { size: 'moyenne' }, cat).map(String);
    expect(valeurs).toHaveLength(8);
    expect(valeurs).toEqual(expect.arrayContaining(['raffine+raffine', 'solide+solide', 'leger+pratique']));
    expect(valeurs).not.toEqual(expect.arrayContaining(['leger+leger']));
    expect(valeurs).not.toEqual(expect.arrayContaining(['pratique+pratique']));
    for (const v of valeurs) {
      const qs = (resolu(habit, v, cat) as { qualities: QualityRef[] }).qualities;
      expect(craftAtoutCount({ qualities: qs.map(qualityInstance) }, cat), v).toBe(2);
    }
  });
});

