import { describe, it, expect, afterEach } from 'vitest';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import {
  classesDeCarriere,
  groupesDe,
  groupesPercus,
  groupsFor,
  groupMatch,
  hiddenGroupsOf,
  poserLeLecteurDeFaction,
  racesDe,
  selonLOrdreDesGroupes,
} from './groups';
import { targetedTrigger, targetCausedSourcesFor, targetCausedTrigger, sourceCombattant, idDeSource } from './psychology';
import { poserLEtat, retirerLEtat } from './conditions';
import { combattantDeTest, profilDeTest } from './combattantDeTest.testkit';
import { schema as groupsSchema } from '../data/schemas/defs/creatures/groups';
import { ciblePsy } from './psych/ciblage';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDeSpecSource } from '../data/schemas/catalogue/libelles';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { TypeEntite } from '../data/schemas/grammaire/ref';
import { versDisque } from '../data/schemas/grammaire/prose';
import { brancherLeCatalogue } from './policy';

type GroupData = NonNullable<LivreDeTest['groups.json']>[number];
type CreatureData = NonNullable<LivreDeTest['creatures.json']>[number];

const source = { book: 'livre-de-base', page: 1 } as const;
const VIDE = catalogueDeTest({});
const idDeFixture = <T extends TypeEntite>(type: T, id: string) => idDeFixtureSousCatalogue(type, id, undefined, VIDE);
const CONFRERIE = idDeFixture('faction', 'confrerie-de-fixture');
const LIGUE = idDeFixture('faction', 'ligue-de-fixture');
const GROUPE_DE_LA_CONFRERIE = idDeFixture('groupe', 'confreres-de-fixture');

const groupe = (id: string, o: Partial<GroupData> = {}): GroupData => ({ id, type: 'groups', label: `Groupe ${id}`, ...o });
const groupes = (...ids: string[]) => ids.map((id) => idDeFixture('groupe', id));

/** Les Groupes du livre : des Races, des Groupes ordinaires, les deux jokers et le composite des bêtes sauvages. */
const GROUPES: GroupData[] = [
  ...['race-a', 'race-b', 'race-c'].map((id) => groupe(id, { race: true })),
  ...['sous-type', 'mort-vivant', 'demon', 'criminel', 'soldat', 'culte-du-test', 'bete', 'monstres', 'animaux-domestiques',
    'groupe-du-talent', 'groupe-du-domaine', 'groupe-de-l-etat', 'groupe-du-trait', 'mutants', 'maladie', 'cavalerie',
  ].map((id) => groupe(id)),
  groupe('tout', { matchesAll: true }),
  groupe('vivant', { matchesAll: true, exceptGroups: groupes('mort-vivant', 'demon') }),
  groupe('animaux-sauvages', { inclut: groupes('bete'), exceptGroups: groupes('animaux-domestiques', 'monstres') }),
];

const espece = (id: string, grantGroups: string[]): NonNullable<LivreDeTest['species.json']>[number] => ({
  id, type: 'species', label: id, refChar: { id: 'humain' }, refCareer: { id: 'humain' }, movement: 4,
  fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: profilDeTest(), skills: [], talents: [], grantGroups: groupes(...grantGroups), source,
});

const creature = (id: string, champs: Partial<Pick<CreatureData, 'grantGroups' | 'genre'>> = {}): CreatureData => ({
  id, type: 'creatures', label: id, source, titre: null, folder: null, char: { B: 10 },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, ...champs,
});

const talent = (id: string, o: Partial<NonNullable<LivreDeTest['talents.json']>[number]> = {}): NonNullable<LivreDeTest['talents.json']>[number] =>
  ({ id, type: 'talents', label: id, max: 1, test: null, source, ...o });

const trait = (id: string, o: Partial<NonNullable<LivreDeTest['traits.json']>[number]> = {}): NonNullable<LivreDeTest['traits.json']>[number] =>
  ({ id, type: 'traits', label: id, desc: 'Trait de test.', source, ...o });

/** Le catalogue de la suite, `livre` en remplaçant les documents. */
const sous = (livre: LivreDeTest = {}): Catalogue => catalogueDeTest({
  'groups.json': GROUPES,
  'species.json': [espece('espece-a', ['race-a']), espece('espece-sous-type', ['race-a', 'sous-type'])],
  'creatures.json': [creature('creature-a', { grantGroups: groupes('race-b') })],
  'classes.json': [
    { id: 'classe-criminelle', type: 'classes', label: 'Classe criminelle', desc: 'Classe de test.', source, trappings: [], grantGroups: groupes('criminel') },
    { id: 'classe-martiale', type: 'classes', label: 'Classe martiale', desc: 'Classe de test.', source, trappings: [] },
  ],
  'careers.json': [
    { id: 'carriere-criminelle', type: 'careers', label: 'Carrière criminelle', desc: 'Carrière de test.', source, class: { id: idDeFixture('classe', 'classe-criminelle') } },
    { id: 'carriere-soldat', type: 'careers', label: 'Carrière soldat', desc: 'Carrière de test.', source, class: { id: idDeFixture('classe', 'classe-martiale') }, grantGroups: groupes('soldat') },
    { id: 'carriere-martiale', type: 'careers', label: 'Carrière martiale', desc: 'Carrière de test.', source, class: { id: idDeFixture('classe', 'classe-martiale') } },
  ],
  'gods.json': [{ id: 'dieu-du-test', type: 'gods', label: 'Dieu du test', blessings: ['benediction-de-bataille'], miracles: [], associatedSkills: ['priere'], grantGroups: groupes('culte-du-test') }],
  'domains.json': [{ id: 'domaine-du-test', type: 'domains', label: 'Domaine du test', grantGroups: groupes('groupe-du-domaine') }],
  'talents.json': [
    talent('talent-beni', { specsSource: 'cultBlessings', grantSpecGroups: true }),
    talent('talent-invocation', { specsSource: 'cultMiracles' }),
    talent('talent-du-domaine', { specsSource: 'arcaneDomains', grantSpecGroups: true }),
    talent('talent-a-groupes', { grantGroups: groupes('groupe-du-talent') }),
    talent('talent-sans-groupe'),
  ],
  'traits.json': [
    trait('trait-a-groupe', { capabilities: { grantGroups: groupes('mort-vivant') } }),
    trait('trait-sans-groupe'),
    trait('trait-dresse', { capabilities: { grantGroups: groupes('animaux-domestiques') } }),
    trait('trait-du-domaine', { specsSource: 'arcaneDomains', grantSpecGroups: true }),
  ],
  'etats.json': [{ id: 'etat-a-groupe', type: 'etats', label: 'État à Groupe', marqueCouleur: '#6a6a90', source, grantGroups: groupes('groupe-de-l-etat') }],
  'psychology.json': [
    { id: 'phobie', type: 'psychology', label: 'Phobie', targets: ['groupe', 'individu'], source, marqueCouleur: '#9070b0', rendu: null, targetCauses: { kind: 'peur', indice: 1 } },
    { id: 'haine', type: 'psychology', label: 'Haine', targets: ['groupe', 'individu'], source, marqueCouleur: '#a02020', rendu: null },
  ],
  'sizes.json': { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles', blessures: BLESSURES_DU_BANC, cranCRB: TAILLES, compteAuSurnombre: TAILLES, shipboardEnc: TAILLES, vehicleEnc: TAILLES, footprintSide: TAILLES },
  ...livre,
});
const TAILLES = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
const cat = sous();

/** `f` joué sous le catalogue `c` branché : la psychologie lit le catalogue de la partie. */
function sousLeCatalogue<T>(c: Catalogue, f: () => T): T {
  brancherLeCatalogue(() => c);
  try { return f(); } finally { brancherLeCatalogue(null); }
}

describe('Groupes — dérivation par id canonique & matching strict (LDB 21, P3)', () => {
  it('la CATÉGORIE de la créature est DÉCLARÉE sur son entrée (`grantGroups`)', () => {
    expect(groupsFor({ creature: { grantGroups: groupes('race-b') } }, cat)).toEqual(['race-b']);
    expect(groupsFor({ creature: { grantGroups: groupes('bete', 'monstres') } }, cat)).toEqual(['bete', 'monstres']);
  });

  it('espèce → ids DÉCLARÉS par l’entrée (`grantGroups`) + extras, puis carrière lue en direct (dédup, ids)', () => {
    const g = groupesDe({ career: 'carriere-soldat', groups: groupsFor({ speciesId: 'espece-a', extras: ['culte-du-test'] }, cat) }, cat);
    expect(g).toEqual(['race-a', 'culte-du-test', 'soldat']);
  });

  it('dédup : un même id n’apparaît qu’une fois', () => {
    expect(groupsFor({ speciesId: 'espece-a', extras: ['race-a'] }, cat)).toEqual(['race-a']);
  });

  it('Trait → ses Groupes déclarés (`capabilities.grantGroups`), hors bestiaire ; un Trait sans Groupe, aucun', () => {
    expect(groupesDe({ traits: [{ id: 'trait-a-groupe' }] }, cat)).toEqual(['mort-vivant']);
    expect(groupesDe({ traits: [{ id: 'trait-sans-groupe' }] }, cat)).toEqual([]);
  });

  it('Trait DISSIMULÉ : le Groupe qu’il déclare n’est PAS exposé au ciblage psy tant que la dissimulation tient (#1357)', () => {
    const chasseur = combattantDeTest({ id: 'chasseur', psychTraits: [{ type: 'haine', cible: ciblePsy.groupe('mort-vivant') }] });
    const dissimule = combattantDeTest({ id: 'v-1', camp: 'ennemis', traits: [{ id: 'trait-a-groupe', hidden: true }] });
    expect(groupesDe(dissimule, cat)).toEqual(['mort-vivant']);
    expect(hiddenGroupsOf(dissimule, cat)).toEqual(['mort-vivant']);
    const revele = combattantDeTest({ id: 'v-1', camp: 'ennemis', traits: [{ id: 'trait-a-groupe' }] });
    expect(hiddenGroupsOf(revele, cat)).toEqual([]);
    sousLeCatalogue(cat, () => {
      expect(targetedTrigger(chasseur, [sourceCombattant(dissimule)])).toBeNull();
      expect(targetedTrigger(chasseur, [sourceCombattant(revele)])).toEqual({ type: 'haine', cible: ciblePsy.groupe('mort-vivant'), sourceId: 'v-1', indice: undefined });
    });
  });

  it('la classe de la carrière accorde ses Groupes ; une autre classe, non', () => {
    expect(groupesDe({ career: 'carriere-criminelle' }, cat)).toEqual(['criminel']);
    expect(groupesDe({ career: 'carriere-soldat' }, cat)).not.toContain('criminel');
    expect(groupMatch('criminel', groupesDe({ career: 'carriere-criminelle' }, cat), cat)).toBe(true);
  });

  it('la carrière accorde ses propres Groupes, pas ceux des autres carrières de sa classe', () => {
    expect(groupesDe({ career: 'carriere-soldat' }, cat)).toEqual(['soldat']);
    expect(groupesDe({ career: 'carriere-martiale' }, cat)).toEqual([]);
  });

  it('groupMatch : appartenance STRICTE par id (ni casse, ni sous-type)', () => {
    expect(groupMatch('race-a', ['race-a'], cat)).toBe(true);
    expect(groupMatch('race-a', ['race-b'], cat)).toBe(false);
    expect(groupMatch('Race-a', ['race-a'], cat)).toBe(false);
    expect(groupMatch('race-a', ['Race-a'], cat)).toBe(false);
    expect(groupMatch('race-a', ['race-a-noire'], cat)).toBe(false);
  });

  it('SOUS-ESPÈCE : l’entrée déclare le racial ET le sous-type', () => {
    expect(groupsFor({ speciesId: 'espece-sous-type' }, cat)).toEqual(['race-a', 'sous-type']);
    expect(groupsFor({ speciesId: 'espece-a' }, cat)).not.toContain('sous-type');
  });

  it('Talent à `grantSpecGroups` → les Groupes du culte que nomme sa spécialisation ; sans elle, rien', () => {
    expect(groupesDe({ talents: [{ talentId: 'talent-beni', spec: 'dieu-du-test' }] }, cat)).toEqual(['culte-du-test']);
    expect(groupesDe({ talents: [{ talentId: 'talent-beni' }] }, cat)).toEqual([]);
  });

  it('le culte n’est lu QUE via un Talent porteur de `grantSpecGroups` (le `spec` seul ne suffit pas)', () => {
    expect(groupesDe({ talents: [{ talentId: 'talent-invocation', spec: 'dieu-du-test' }] }, cat)).toEqual([]);
  });

  it('cibles spéciales : un joker matche toujours, ses `exceptGroups` le retranchent', () => {
    expect(groupMatch('tout', [], cat)).toBe(true);
    expect(groupMatch('tout', ['demon'], cat)).toBe(true);
    expect(groupMatch('vivant', ['race-a'], cat)).toBe(true);
    expect(groupMatch('vivant', ['mort-vivant'], cat)).toBe(false);
    expect(groupMatch('vivant', ['demon'], cat)).toBe(false);
    expect(groupMatch('vivant', groupesDe({ traits: [{ id: 'trait-a-groupe' }] }, cat), cat)).toBe(false);
  });

  it('un Groupe-cible ordinaire n’est pas joker ; un id fantôme ne matche rien', () => {
    expect(groupMatch('race-a', [], cat)).toBe(false);
    expect(groupMatch('groupe-inexistant', ['race-a'], cat)).toBe(false);
  });

  it('ESPÈCE : les Groupes d’une espèce sont ses `grantGroups`, jamais un mot-clé de son libellé', () => {
    for (const e of collectionDuCatalogue('species', cat)) {
      expect(groupsFor({ speciesId: e.id }, cat), e.id).toEqual(e.grantGroups ?? []);
    }
  });
});

describe('Groupes du Tableau des Obsessions portés par le moteur (EDOC 084 l.129-130)', () => {
  it('Mutants : le porteur d’au moins une mutation (EDOC 084 l.5, l.130), après ses Groupes déclarés', () => {
    expect(groupesDe({ groups: ['race-a'], mutations: [{ id: 'mutation-fixture' }] }, cat)).toEqual(['race-a', 'mutants']);
    expect(groupesDe({ groups: ['race-a'], mutations: [] }, cat)).toEqual(['race-a']);
  });

  it('Cavalerie : le combattant monté (AA 21 l.154)', () => {
    expect(groupesDe({ mountId: 'monture' }, cat)).toEqual(['cavalerie']);
  });

  it('genre : une créature reçoit les Groupes déclarés de son genre, de genre en genre (Monstres compris)', () => {
    const genres = sous({ 'creatures.json': [
      creature('genre-fixture', { grantGroups: groupes('monstres') }),
      creature('espece-fixture', { grantGroups: groupes('race-b'), genre: { id: idDeFixture('creature', 'genre-fixture') } }),
    ] });
    expect(groupsFor({ creature: { genre: { id: idDeFixture('creature', 'espece-fixture') } } }, genres)).toEqual(['race-b', 'monstres']);
    expect(groupsFor({ creature: { grantGroups: groupes('race-b') } }, genres)).toEqual(['race-b']);
  });
});

describe('`exceptGroups` retranche ses porteurs de tout Groupe-cible, joker ou composite (#3045)', () => {
  const avec = (...gs: GroupData[]) => sous({ 'groups.json': [...GROUPES, ...gs] });
  const inclus = groupe('inclus-de-banc');
  const exclu = groupe('exclu-de-banc');

  it('un composite vise le porteur d’un Groupe inclus, sauf s’il porte aussi un Groupe exclu', () => {
    const c = avec(inclus, exclu, groupe('composite-sauf', { inclut: groupes(inclus.id), exceptGroups: groupes(exclu.id) }));
    expect(groupMatch('composite-sauf', [inclus.id], c)).toBe(true);
    expect(groupMatch('composite-sauf', [inclus.id, exclu.id], c)).toBe(false);
    expect(groupMatch('composite-sauf', [exclu.id], c)).toBe(false);
  });

  it('un joker vise tout porteur, sauf celui d’un Groupe exclu', () => {
    const c = avec(inclus, exclu, groupe('joker-sauf', { matchesAll: true, exceptGroups: groupes(exclu.id) }));
    expect(groupMatch('joker-sauf', [], c)).toBe(true);
    expect(groupMatch('joker-sauf', [inclus.id], c)).toBe(true);
    expect(groupMatch('joker-sauf', [exclu.id], c)).toBe(false);
  });

  it('un cycle d’`exceptGroups` termine : le Groupe déjà traversé ne retranche rien', () => {
    const c = avec(inclus,
      groupe('se-retranche', { inclut: groupes(inclus.id), exceptGroups: groupes('se-retranche') }),
      groupe('sauf-a', { inclut: groupes(inclus.id), exceptGroups: groupes('sauf-b') }),
      groupe('sauf-b', { inclut: groupes(inclus.id), exceptGroups: groupes('sauf-a') }));
    expect(groupMatch('se-retranche', [inclus.id], c)).toBe(true);
    expect(groupMatch('sauf-a', [inclus.id], c)).toBe(false);
  });

  it('Animaux sauvages : une bête, ni une bête Dressée, ni une bête monstre (LDB 78 l.5, LDB 79 l.5)', () => {
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['bete'] }, cat), cat)).toBe(true);
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['bete'], traits: [{ id: 'trait-dresse' }] }, cat), cat)).toBe(false);
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['bete', 'monstres'] }, cat), cat)).toBe(false);
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['race-a'] }, cat), cat)).toBe(false);
  });

  it('cas canonique : Effrayé ou Haine (Animaux sauvages), EDOC 084 l.135, voit une bête ; ni une bête domestique, ni une bête Dressée, ni un monstre', () => {
    const cible = ciblePsy.groupe('animaux-sauvages');
    const effraye = combattantDeTest({ id: 'effraye', psychTraits: [{ type: 'phobie', cible, indice: 0 }] });
    const haineux = combattantDeTest({ id: 'haineux', psychTraits: [{ type: 'haine', cible }] });
    const bete = (id: string, grantGroups: string[], porte: { id: string }[] = []) =>
      sourceCombattant(combattantDeTest({ id, camp: 'ennemis', groups: groupsFor({ creature: { grantGroups: groupes(...grantGroups) } }, cat), traits: porte }));
    const sauvage = bete('sauvage', ['bete']);
    sousLeCatalogue(cat, () => {
      expect(targetCausedTrigger(effraye, [sauvage])?.sourceId).toBe('sauvage');
      expect(targetedTrigger(haineux, [sauvage])?.sourceId).toBe('sauvage');
      for (const autre of [bete('domestique', ['bete', 'animaux-domestiques']), bete('dressee', ['bete'], [{ id: 'trait-dresse' }]), bete('monstre', ['bete', 'monstres'])]) {
        expect(targetCausedTrigger(effraye, [autre]), idDeSource(autre)).toBeNull();
        expect(targetedTrigger(haineux, [autre]), idDeSource(autre)).toBeNull();
      }
    });
  });
});

describe('schéma de groups.json : un id de Groupe suit le motif des Groupes (#1463)', () => {
  const groupsJson = versDisque(collectionDuCatalogue('groups', cat));

  it('un registre au motif passe', () => {
    expect(parserSousCatalogue(groupsSchema, groupsJson, cat).success).toBe(true);
  });

  it('un id hors du motif est refusé, dont un `@` en tête', () => {
    for (const id of [`@${groupsJson[0].id}`, 'Groupe Majuscule']) {
      const refus = parserSousCatalogue(groupsSchema, groupsJson.map((g, i) => (i === 0 ? { ...g, id } : g)), cat);
      expect(refus.success, id).toBe(false);
      expect(JSON.stringify(refus.error?.issues), id).toMatch(/id de Groupe/);
    }
  });
});

describe('racesDe : les Groupes marqués Race (ADE II 32 l.5 ; #3045)', () => {
  const races = GROUPES.filter((g) => g.race).map((g) => g.id);
  const autres = GROUPES.filter((g) => !g.race).map((g) => g.id);

  it('garde chaque Groupe marqué Race, dans l’ordre reçu, et lui seul', () => {
    expect(racesDe([...autres, ...races].reverse(), cat)).toEqual([...races].reverse());
    expect(racesDe(autres, cat)).toEqual([]);
  });

  it('un id hors registre n’est pas une Race', () => {
    expect(racesDe(['groupe-fantome-qu-aucun-registre-ne-porte'], cat)).toEqual([]);
  });
});

describe('selonLOrdreDesGroupes — l’ordre de `groups.json`', () => {
  it('range les ids connus dans l’ordre de la donnée, retire les inconnus et les doublons', () => {
    expect(selonLOrdreDesGroupes(['race-c', 'groupe-perime', 'race-a', 'race-c'], cat)).toEqual(['race-a', 'race-c']);
  });
});

describe('Groupes d’un fait de fiche, lus par `groupesDe` (EDOC 084 l.119-141 ; #3045)', () => {
  it('un Talent porté accorde ses `grantGroups` ; un Talent sans Groupe, rien', () => {
    expect(groupesDe({ talents: [{ talentId: 'talent-a-groupes' }] }, cat)).toEqual(['groupe-du-talent']);
    expect(groupesDe({ talents: [{ talentId: 'talent-sans-groupe' }] }, cat)).toEqual([]);
  });

  it('un Trait octroie un Talent dont les Groupes sont lus dans le même catalogue', () => {
    const octroi = sous({ 'traits.json': [trait('trait-octroyant', { passive: [{ op: 'grantTalent', talent: { id: 'talent-a-groupes' } }] })] });
    expect(groupesDe({ traits: [{ id: 'trait-octroyant' }] }, octroi)).toEqual(['groupe-du-talent']);
  });

  it('la spécialisation d’un Talent qui nomme un Domaine porteur accorde ses Groupes ; sans spécialisation, aucun', () => {
    expect(groupesDe({ talents: [{ talentId: 'talent-du-domaine', spec: 'domaine-du-test' }] }, cat)).toEqual(['groupe-du-domaine']);
    expect(groupesDe({ talents: [{ talentId: 'talent-du-domaine' }] }, cat)).toEqual([]);
  });

  it('l’argument d’un Trait qui nomme un Domaine porteur accorde ses Groupes, retirés de la vue perçue si le Trait est dissimulé', () => {
    const vu = { traits: [{ id: 'trait-du-domaine', arg: 'domaine-du-test' }] };
    expect(groupesDe(vu, cat)).toEqual(['groupe-du-domaine']);
    expect(groupesPercus(vu, cat)).toEqual(['groupe-du-domaine']);
    const cache = { traits: [{ id: 'trait-du-domaine', arg: 'domaine-du-test', hidden: true }] };
    expect(groupesDe(cache, cat)).toEqual(['groupe-du-domaine']);
    expect(hiddenGroupsOf(cache, cat)).toEqual(['groupe-du-domaine']);
    expect(groupesPercus(cache, cat)).toEqual([]);
  });

  it('une maladie en incubation ne range dans aucun Groupe ; déclarée, dans `maladie`', () => {
    const maladieDuBanc = { id: 'maladie-du-banc', symptoms: [], minutesLeft: 1, durationMinutes: 1 };
    expect(groupesDe({ diseases: [{ ...maladieDuBanc, phase: 'incubation' }] }, cat)).toEqual([]);
    expect(groupesDe({ diseases: [{ ...maladieDuBanc, phase: 'active' }] }, cat)).toEqual(['maladie']);
  });

  it('un État porté accorde ses Groupes ; retiré, plus rien', () => {
    const c = combattantDeTest();
    poserLEtat(c, 'etat-a-groupe', 1, cat);
    expect(groupesDe(c, cat)).toEqual(['groupe-de-l-etat']);
    retirerLEtat(c, 'etat-a-groupe', 99, cat);
    expect(groupesDe(c, cat)).toEqual([]);
  });

  it('cas canonique : un Effrayé dont la Cible est le Groupe de l’État voit un combattant qui le porte, comme une scène qui porte ce Groupe', () => {
    const groupeDeLEtat = 'groupe-de-l-etat';
    const effraye = combattantDeTest({ id: 'effraye', psychTraits: [{ type: 'phobie', cible: ciblePsy.groupe(groupeDeLEtat), indice: 0 }] });
    const vise = combattantDeTest({ id: 'vise', psychTraits: [{ type: 'haine', cible: ciblePsy.groupe(groupeDeLEtat) }] });
    const source = combattantDeTest({ id: 'source', camp: 'ennemis' });
    sousLeCatalogue(cat, () => {
      expect(targetCausedSourcesFor(effraye, sourceCombattant(source))).toEqual([]);
      expect(targetedTrigger(vise, [sourceCombattant(source)])).toBeNull();
      poserLEtat(source, 'etat-a-groupe', 1, cat);
      const lieu = { genre: 'etiquette', id: 'scene', label: 'Scène', groups: [groupeDeLEtat] } as const;
      expect(targetCausedSourcesFor(effraye, sourceCombattant(source))).toEqual(targetCausedSourcesFor(effraye, lieu));
      expect(targetCausedSourcesFor(effraye, sourceCombattant(source))).not.toEqual([]);
      expect(targetedTrigger(vise, [sourceCombattant(source)])?.sourceId).toBe('source');
    });
  });
});

describe('entreeDeSpecSource : une entrée seulement sur un registre de racine (#3045)', () => {
  it('un vocabulaire ou une niche ne rend aucune entrée, sans lever', () => {
    const taille = poolDeSpecs({ specsSource: 'sizes' }, cat)[0];
    expect(() => entreeDeSpecSource('sizes', taille, cat)).not.toThrow();
    expect(entreeDeSpecSource('sizes', taille, cat)).toBeUndefined();
    const culte = poolDeSpecs({ specsSource: 'cultBlessings' }, cat)[0];
    expect(entreeDeSpecSource('cultBlessings', culte, cat)?.id).toBe(culte);
  });
});

describe('un membre porte les Groupes de sa faction, lus au catalogue de la partie (#5513)', () => {
  const cat = sous({
    'factions.json': [
      { type: 'factions', id: LIGUE, label: 'La ligue', source },
      { type: 'factions', id: CONFRERIE, label: 'La confrérie', source, grantGroups: [GROUPE_DE_LA_CONFRERIE] },
    ],
    'groups.json': [...GROUPES, groupe(GROUPE_DE_LA_CONFRERIE)],
  });

  it('le membre de la confrérie porte son Groupe, effectif et perçu ; le membre d’une faction sans Groupe et le sans-faction, non', () => {
    const membre = combattantDeTest({ id: 'frere', faction: CONFRERIE });
    expect(groupesDe(membre, cat)).toContain(GROUPE_DE_LA_CONFRERIE);
    expect(groupesPercus(membre, cat)).toContain(GROUPE_DE_LA_CONFRERIE);
    expect(groupesDe(combattantDeTest({ id: 'ligueur', faction: LIGUE }), cat)).not.toContain(GROUPE_DE_LA_CONFRERIE);
    expect(groupesDe(combattantDeTest({ id: 'passant' }), cat)).not.toContain(GROUPE_DE_LA_CONFRERIE);
  });

  describe('le lecteur de faction posé (`poserLeLecteurDeFaction`) dit de quelle faction le porteur est membre (#5474)', () => {
    afterEach(() => poserLeLecteurDeFaction(undefined));

    it('posé, les Groupes effectifs et perçus suivent la faction qu’il rend, non celle du porteur', () => {
      poserLeLecteurDeFaction((c) => (c.id === 'ligueur' ? CONFRERIE : c.faction));
      const ligueur = combattantDeTest({ id: 'ligueur', faction: LIGUE });
      expect(groupesDe(ligueur, cat)).toContain(GROUPE_DE_LA_CONFRERIE);
      expect(groupesPercus(ligueur, cat)).toContain(GROUPE_DE_LA_CONFRERIE);
      poserLeLecteurDeFaction(() => undefined);
      expect(groupesDe(combattantDeTest({ id: 'frere', faction: CONFRERIE }), cat)).not.toContain(GROUPE_DE_LA_CONFRERIE);
    });

    it('la pose rend le lecteur précédent ; retiré, la faction du porteur revient', () => {
      const lecteur = () => CONFRERIE;
      expect(poserLeLecteurDeFaction(lecteur)).toBeUndefined();
      expect(poserLeLecteurDeFaction(undefined)).toBe(lecteur);
      expect(groupesDe(combattantDeTest({ id: 'ligueur', faction: LIGUE }), cat)).not.toContain(GROUPE_DE_LA_CONFRERIE);
      expect(groupesDe(combattantDeTest({ id: 'frere', faction: CONFRERIE }), cat)).toContain(GROUPE_DE_LA_CONFRERIE);
    });
  });

  it('la Haine du Groupe de la confrérie se déclenche face à un membre, pas face au passant', () => {
    const chasseur = combattantDeTest({ id: 'chasseur', psychTraits: [{ type: 'haine', cible: ciblePsy.groupe(GROUPE_DE_LA_CONFRERIE) }] });
    const membre = combattantDeTest({ id: 'frere', camp: 'ennemis', faction: CONFRERIE });
    sousLeCatalogue(cat, () => {
      expect(targetedTrigger(chasseur, [sourceCombattant(membre)])).toEqual({ type: 'haine', cible: ciblePsy.groupe(GROUPE_DE_LA_CONFRERIE), sourceId: 'frere', indice: undefined });
      expect(targetedTrigger(chasseur, [sourceCombattant(combattantDeTest({ id: 'passant', camp: 'ennemis' }))])).toBeNull();
    });
  });
});

describe('classesDeCarriere — la Classe courante, ou toutes depuis toujours (LDB 23 l.195 ; AA 85 l.5)', () => {
  const CARRIERES = { soldat: 'guerriers', erudit: 'lettres', colporteur: 'itinerants' };
  const cat = catalogueDeTest({
    'classes.json': Object.values(CARRIERES).map((id) => ({ id, type: 'classes' as const, label: id, desc: 'Classe de test.', source, trappings: [] })),
    'careers.json': Object.entries(CARRIERES).map(([id, classe]) => ({ id, type: 'careers' as const, label: id, desc: 'Carrière de test.', source, class: { id: idDeFixture('classe', classe) } })),
  });
  const hero = (career: string, careerHistory?: Record<string, number>) => ({ career, careerLevel: 1, careerHistory });

  it('sans `depuis` : la seule Classe de la Carrière COURANTE, même avec un historique', () => {
    expect([...classesDeCarriere(hero('erudit', { soldat: 1, erudit: 1 }), undefined, cat)]).toEqual(['lettres']);
  });
  it('`toujours` sans careerHistory : la seule Classe COURANTE', () => {
    expect([...classesDeCarriere(hero('soldat'), 'toujours', cat)]).toEqual(['guerriers']);
  });
  it('`toujours` avec careerHistory : toutes les Classes CUMULÉES, sans doublon', () => {
    expect([...classesDeCarriere(hero('erudit', { soldat: 1, colporteur: 3, erudit: 1 }), 'toujours', cat)].sort()).toEqual(['guerriers', 'itinerants', 'lettres']);
  });
});
