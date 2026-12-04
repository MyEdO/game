import { describe, it, expect, afterEach } from 'vitest';
import { groupesDe, groupesPercus, groupsFor, groupMatch, hiddenGroupsOf, poserLeLecteurDeFaction, racesDe, selonLOrdreDesGroupes } from './groups';
import { targetedTrigger, targetCausedSourcesFor, targetCausedTrigger, sourceCombattant, idDeSource } from './psychology';
import type { Combatant } from './types';
import { removeCondition, poserEtatAAuteur } from './conditions';
import { combattantDeTest } from './combattantDeTest.testkit';
import { schema as groupsSchema } from '../data/schemas/defs/groups';
import { ciblePsy } from './psych/ciblage';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { entreeDeSpecSource } from '../data/schemas/catalogue/libelles';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { SpecsSource } from '../data/schemas/grammaire/valeurs';
import type { TypeEntite } from '../data/schemas/grammaire/ref';
import { versDisque } from '../data/schemas/grammaire/prose';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { brancherLeCatalogue } from './policy';
import { bibliothequeAvecLaConfrerie, CONFRERIE, GROUPE_DE_LA_CONFRERIE, LIGUE } from './factionsDeTest.testkit';

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(livre);
const creatures = collectionDuCatalogue('creatures', cat);
const domains = collectionDuCatalogue('domains', cat);
const etats = collectionDuCatalogue('etats', cat);
const groups = collectionDuCatalogue('groups', cat);
const psychologies = collectionDuCatalogue('psychologies', cat);
const talents = collectionDuCatalogue('talents', cat);
const traits = collectionDuCatalogue('traits', cat);
const groupsJson = versDisque(groups);
type CreatureData = NonNullable<LivreDeTest['creatures.json']>[number];
type GroupData = NonNullable<LivreDeTest['groups.json']>[number];

const idDeFixture = <T extends TypeEntite>(type: T, id: string) => idDeFixtureSousCatalogue(type, id, undefined, cat);
const findCreatureById = (id: string) => entreeDe('creatures', id, cat);
const findGodById = (id: string) => entreeDe('gods', id, cat);
const findGroupById = (id: string) => entreeDe('groups', id, cat);
const findSpeciesById = (id: string) => entreeDe('species', id, cat);
const findTalentById = (id: string) => entreeDe('talents', id, cat);
const findTraitById = (id: string) => entreeDe('traits', id, cat);

describe('Groupes — dérivation par id canonique & matching strict (LDB 21, P3)', () => {
  it('la CATÉGORIE de la créature est DÉCLARÉE sur son entrée (`grantGroups`) — plus aucune dérivation par folder', () => {
    expect(groupsFor({ creature: findCreatureById('gobelin') }, cat)).toContain('peau-verte');
    expect(groupsFor({ creature: findCreatureById('zombie') }, cat)).toContain('mort-vivant');
    expect(groupsFor({ creature: findCreatureById('ungor') }, cat)).toContain('homme-bete');
    expect(groupsFor({ creature: findCreatureById('ungor') }, cat)).not.toContain('bete');
    expect(groupsFor({ creature: findCreatureById('guerrier-des-clans') }, cat)).toContain('skaven');
    expect(groupsFor({ creature: findCreatureById('cultiste') }, cat)).toContain('cultiste');
    expect(groupsFor({ creature: findCreatureById('cheval') }, cat)).toContain('bete');
    expect(groupsFor({ creature: findCreatureById('humain') }, cat)).toContain('humain'); // LDB 77 l.9
  });

  it('espèce → ids DÉCLARÉS par l’entrée (`grantGroups`) + extras, puis carrière lue en direct (dédup, ids)', () => {
    const g = groupesDe({ career: 'soldat', groups: groupsFor({ speciesId: 'humains-reiklander', extras: ['sigmarite'] }, cat) }, cat);
    expect(g).toEqual(expect.arrayContaining(['humain', 'soldat', 'sigmarite']));
  });

  it('dédup : un même id n’apparaît qu’une fois', () => {
    const g = groupsFor({ speciesId: 'humains-reiklander', extras: ['humain'] }, cat);
    expect(g.filter((x) => x === 'humain').length).toBe(1);
  });

  it('Trait (mort-vivant/demoniaque) → id de Groupe, même hors bestiaire (unifie avec domainAttributes)', () => {
    expect(groupesDe({ traits: [{ id: 'mort-vivant' }] }, cat)).toEqual(['mort-vivant']);
    expect(groupesDe({ traits: [{ id: 'demoniaque' }] }, cat)).toEqual(['demon']);
    expect(groupesDe({ traits: [{ id: 'vol' }] }, cat)).toEqual([]); // trait sans Groupe déclaré → aucun
  });

  it('Trait DISSIMULÉ : le Groupe qu’il déclare n’est PAS exposé au ciblage psy tant que la dissimulation tient (#1357)', () => {
    // Haine (mort-vivant) portée par un Répurgateur face à un porteur du Trait Mort-vivant caché.
    const chasseur = {
      id: 'repurgateur', name: 'Répurgateur', kind: 'heros', groups: [],
      psychTraits: [{ type: 'haine' as const, cible: ciblePsy.groupe('mort-vivant') }],
    } as unknown as Combatant;
    const cache = [{ id: 'mort-vivant', hidden: true }];
    const dissimule = { id: 'v-1', name: 'Vampire', kind: 'ennemi', groups: [], traits: cache } as unknown as Combatant;
    expect(groupesDe(dissimule, cat)).toEqual(['mort-vivant']); // le Groupe EXISTE bien sur le porteur
    expect(hiddenGroupsOf(dissimule, cat)).toEqual(['mort-vivant']); // …mais il est masqué
    expect(targetedTrigger(chasseur, [sourceCombattant(dissimule)])).toBeNull();

    // Marque levée : le même Groupe redevient visible et la Haine se déclenche.
    const vu = [{ id: 'mort-vivant' }];
    const revele = { ...dissimule, traits: vu } as unknown as Combatant;
    expect(hiddenGroupsOf(revele, cat)).toEqual([]);
    expect(targetedTrigger(chasseur, [sourceCombattant(revele)])).toEqual({ type: 'haine', cible: ciblePsy.groupe('mort-vivant'), sourceId: 'v-1', indice: undefined });
  });

  it('classe « Roublards » → Groupe « criminel » auto-dérivé (Épée de justice / Traits psy ciblés)', () => {
    for (const id of ['voleur', 'hors-la-loi', 'charlatan', 'receleur']) {
      expect(groupesDe({ career: id }, cat)).toContain('criminel');
    }
    expect(groupesDe({ career: 'soldat' }, cat)).not.toContain('criminel'); // classe Guerriers
    expect(groupMatch('criminel', groupesDe({ career: 'voleur' }, cat), cat)).toBe(true);
  });

  it('carrières MILITAIRES précises (soldat/garde/chevalier) → leur propre id — pas toute la classe Guerriers', () => {
    expect(groupesDe({ career: 'soldat' }, cat)).toContain('soldat');
    expect(groupesDe({ career: 'garde' }, cat)).toContain('garde');
    expect(groupesDe({ career: 'chevalier' }, cat)).toContain('chevalier');
    // Cavalier est aussi classe Guerriers mais N'EST PAS une des 3 carrières militaires ciblées.
    for (const g of ['soldat', 'garde', 'chevalier']) expect(groupesDe({ career: 'cavalier' }, cat)).not.toContain(g);
  });

  it('groupMatch : appartenance STRICTE par id (plus de tolérance pluriel/casse/sous-type)', () => {
    expect(groupMatch('elfe', ['elfe'], cat)).toBe(true);
    expect(groupMatch('mort-vivant', ['mort-vivant'], cat)).toBe(true);
    expect(groupMatch('peau-verte', ['peau-verte'], cat)).toBe(true);
    expect(groupMatch('nain', ['humain'], cat)).toBe(false);
    expect(groupMatch('Elfe', ['elfe'], cat)).toBe(false); // casse différente → id DIFFÉRENT (pas de normalisation)
    expect(groupMatch('elfe', ['Elfe'], cat)).toBe(false);
    expect(groupMatch('elfe', ['elfe-noir'], cat)).toBe(false); // pas de raffinement de sous-type (YAGNI)
  });

  it('SOUS-ESPÈCE Tiléen : aplatit la hiérarchie — l’entrée déclare le racial ET le sous-type', () => {
    expect(groupsFor({ speciesId: 'humains-tileens' }, cat)).toEqual(expect.arrayContaining(['humain', 'tileen']));
    expect(groupsFor({ speciesId: 'humains-reiklander' }, cat)).not.toContain('tileen'); // pas de faux positif
  });

  it('carrières Bailli/Juriste/Noble → leur propre id de Groupe (Traits psy ciblés, LDB 21)', () => {
    expect(groupesDe({ career: 'bailli' }, cat)).toContain('bailli');
    expect(groupesDe({ career: 'juriste' }, cat)).toContain('juriste');
    expect(groupesDe({ career: 'noble' }, cat)).toContain('noble');
  });

  it('Talent Béni(Sigmar/Ulric) → Groupe religieux (comble le trou Phase 2 : sigmarite n’était dérivé de rien)', () => {
    expect(groupesDe({ talents: [{ talentId: 'beni', spec: 'sigmar' }] }, cat)).toContain('sigmarite');
    expect(groupesDe({ talents: [{ talentId: 'beni', spec: 'ulric' }] }, cat)).toContain('ulricain');
    expect(groupesDe({ talents: [{ talentId: 'beni', spec: 'manann' }] }, cat)).toEqual(findGodById('manann')?.grantGroups ?? []); // le culte, rien d'autre
    expect(groupesDe({ talents: [{ talentId: 'autre-talent' }] }, cat)).toEqual([]); // pas Béni → rien
  });

  it('le culte n’est lu QUE via un Talent porteur de `grantSpecGroups` (le `spec` seul ne suffit pas)', () => {
    // Les deux faces du champ, sur la donnée RÉELLE : Béni le porte, Invocation non — même `spec`,
    // même dieu, un seul des deux ouvre le Groupe.
    expect(findTalentById('beni')?.grantSpecGroups).toBe(true);
    expect(findTalentById('invocation')?.grantSpecGroups).toBeUndefined();
    expect(findGodById('sigmar')?.grantGroups).toContain('sigmarite');
    expect(groupesDe({ talents: [{ talentId: 'invocation', spec: 'sigmar' }] }, cat)).toEqual([]);
  });

  it('cibles spéciales : « tout » matche toujours, « vivant » exclut mort-vivant/démon', () => {
    expect(groupMatch('tout', [], cat)).toBe(true);
    expect(groupMatch('tout', ['demon'], cat)).toBe(true);
    expect(groupMatch('vivant', ['humain'], cat)).toBe(true);
    expect(groupMatch('vivant', ['mort-vivant'], cat)).toBe(false);
    expect(groupMatch('vivant', ['demon'], cat)).toBe(false);
  });

  it('vérité — une créature avec Animosité (tileen) réagit à un combattant Tiléen', () => {
    expect(groupMatch('tileen', groupsFor({ speciesId: 'humains-tileens' }, cat), cat)).toBe(true);
    expect(groupMatch('tileen', groupsFor({ speciesId: 'humains-reiklander' }, cat), cat)).toBe(false);
  });

  it('vérité — Préjugé (noble) cible un combattant de carrière Noble', () => {
    expect(groupMatch('noble', groupesDe({ career: 'noble' }, cat), cat)).toBe(true);
    expect(groupMatch('noble', groupesDe({ career: 'soldat' }, cat), cat)).toBe(false);
  });

  it('vérité — Haine (vivant) d’un mort-vivant frappe les vivants, pas les morts-vivants', () => {
    const vivant = groupsFor({ speciesId: 'humains-reiklander' }, cat);
    const mortVivant = groupesDe({ traits: [{ id: 'mort-vivant' }] }, cat);
    expect(groupMatch('vivant', vivant, cat)).toBe(true);
    expect(groupMatch('vivant', mortVivant, cat)).toBe(false);
  });

  it('Trait porté (Mort-vivant/Démoniaque) → Groupe DÉCLARÉ par `capabilities.grantGroups` (#1357)', () => {
    expect(findTraitById('mort-vivant')?.capabilities?.grantGroups).toEqual(['mort-vivant']);
    expect(findTraitById('demoniaque')?.capabilities?.grantGroups).toEqual(['demon']);
  });

  it('ESPÈCE : les Groupes d’une espèce sont ses `grantGroups`, jamais un mot-clé de son libellé', () => {
    expect(findSpeciesById('gnomes')?.grantGroups).toEqual(['gnome']);
    expect(findSpeciesById('hauts-elfes')?.grantGroups).toEqual(['elfe']);
    expect(findSpeciesById('humains-tileens')?.grantGroups).toEqual(['humain', 'tileen']);
  });

  it('JOKER : `groupMatch` lit `matchesAll`/`exceptGroups` sur l’entrée de `groups.json`', () => {
    expect(findGroupById('tout')?.matchesAll).toBe(true);
    expect(findGroupById('vivant')?.exceptGroups).toEqual(['mort-vivant', 'demon']);
    expect(findGroupById('humain')?.matchesAll).toBeUndefined(); // un Groupe ordinaire n'est pas joker
    expect(groupMatch('groupe-inexistant', ['humain'], cat)).toBe(false); // id fantôme → aucun joker implicite
  });
});

describe('Groupes du Tableau des Obsessions portés par le moteur (EDOC 12 l.180-181)', () => {
  it('Mutants : le porteur d’au moins une mutation (EDOC 12 l.56, l.181), après ses Groupes déclarés', () => {
    expect(groupesDe({ groups: ['cultiste'], mutations: [{ id: 'mutation-fixture' }] }, cat)).toEqual(['cultiste', 'mutants']);
    expect(groupesDe({ groups: ['cultiste'], mutations: [] }, cat)).toEqual(['cultiste']);
    expect(groupesDe({ groups: ['cultiste'], traits: [{ id: 'corruption-mentale' }] }, cat)).not.toContain('mutants');
  });

  it('genre : une créature reçoit les Groupes déclarés de son genre, de genre en genre (Monstres compris)', () => {
    const fiche = (id: string, champs: Partial<Pick<CreatureData, 'grantGroups' | 'genre'>>): CreatureData => ({ ...creatures[0], id, grantGroups: undefined, genre: undefined, ...champs });
    const cat = catalogueDeTest({ ...livre, 'creatures.json': [
      ...creatures,
      fiche('genre-fixture', { grantGroups: ['monstres'] }),
      fiche('espece-fixture', { grantGroups: [idDeFixture('groupe', 'groupe-fixture')], genre: { id: idDeFixture('creature', 'genre-fixture') } }),
    ] });
    expect(groupsFor({ creature: { genre: { id: idDeFixture('creature', 'espece-fixture') } } }, cat)).toEqual(['groupe-fixture', 'monstres']);
    expect(groupsFor({ creature: { grantGroups: [idDeFixture('groupe', 'groupe-fixture')] } }, cat)).toEqual(['groupe-fixture']);
  });
});

describe('`exceptGroups` retranche ses porteurs de tout Groupe-cible, joker ou composite (#3045)', () => {
  const groupe = (id: string, o: Partial<GroupData> = {}): GroupData => ({ id, type: 'groups', label: id, ...o });
  const avec = (...gs: GroupData[]) => catalogueDeTest({ ...livre, 'groups.json': [...groups, ...gs] });
  const inclus = groupe('inclus-de-banc');
  const exclu = groupe('exclu-de-banc');
  /** Un Trait Dressé, porteur d'Animaux domestiques (Q7 A). */
  const dresse = traits.find((t) => t.id.startsWith('dresse-') && t.capabilities?.grantGroups?.some((g) => g === 'animaux-domestiques'));

  it('un composite vise le porteur d’un Groupe inclus, sauf s’il porte aussi un Groupe exclu', () => {
    const cat = avec(inclus, exclu, groupe('composite-sauf', { inclut: [idDeFixture('groupe', inclus.id)], exceptGroups: [idDeFixture('groupe', exclu.id)] }));
    expect(groupMatch('composite-sauf', [inclus.id], cat)).toBe(true);
    expect(groupMatch('composite-sauf', [inclus.id, exclu.id], cat)).toBe(false);
    expect(groupMatch('composite-sauf', [exclu.id], cat)).toBe(false);
  });

  it('un joker vise tout porteur, sauf celui d’un Groupe exclu', () => {
    const cat = avec(inclus, exclu, groupe('joker-sauf', { matchesAll: true, exceptGroups: [idDeFixture('groupe', exclu.id)] }));
    expect(groupMatch('joker-sauf', [], cat)).toBe(true);
    expect(groupMatch('joker-sauf', [inclus.id], cat)).toBe(true);
    expect(groupMatch('joker-sauf', [exclu.id], cat)).toBe(false);
  });

  it('un cycle d’`exceptGroups` termine : le Groupe déjà traversé ne retranche rien', () => {
    const cat = avec(inclus, groupe('se-retranche', { inclut: [idDeFixture('groupe', inclus.id)], exceptGroups: [idDeFixture('groupe', 'se-retranche')] }), groupe('sauf-a', { inclut: [idDeFixture('groupe', inclus.id)], exceptGroups: [idDeFixture('groupe', 'sauf-b')] }), groupe('sauf-b', { inclut: [idDeFixture('groupe', inclus.id)], exceptGroups: [idDeFixture('groupe', 'sauf-a')] }));
    expect(groupMatch('se-retranche', [inclus.id], cat)).toBe(true);
    expect(groupMatch('sauf-a', [inclus.id], cat)).toBe(false);
  });

  it('Animaux sauvages : une bête, ni une bête Dressée, ni une bête monstre (LDB 78 l.5, LDB 79 l.5)', () => {
    expect(dresse).toBeDefined();
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['bete'] }, cat), cat)).toBe(true);
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['bete'], traits: [{ id: dresse!.id }] }, cat), cat)).toBe(false);
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['bete', 'monstres'] }, cat), cat)).toBe(false);
    expect(groupMatch('animaux-sauvages', groupesDe({ groups: ['humain'] }, cat), cat)).toBe(false);
  });

  it('cas canonique : Effrayé ou Haine (Animaux sauvages), EDOC 12 l.190, voit un loup ; ni un chien, ni un loup Dressé, ni un dragon', () => {
    const cible = ciblePsy.groupe('animaux-sauvages');
    const effraye = combattantDeTest({ id: 'effraye', psychTraits: [{ type: 'phobie', cible, indice: 0 }] });
    const haineux = combattantDeTest({ id: 'haineux', psychTraits: [{ type: 'haine', cible }] });
    const bete = (creature: string, id = creature, porte: { id: string }[] = []) =>
      sourceCombattant(combattantDeTest({ id, groups: groupsFor({ creature: findCreatureById(creature) }, cat), traits: porte }));
    const loup = bete('loup');
    expect(targetCausedTrigger(effraye, [loup])?.sourceId).toBe('loup');
    expect(targetedTrigger(haineux, [loup])?.sourceId).toBe('loup');
    for (const autre of [bete('chien'), bete('loup', 'loup-dresse', [{ id: dresse!.id }]), bete('dragon')]) {
      expect(targetCausedTrigger(effraye, [autre]), idDeSource(autre)).toBeNull();
      expect(targetedTrigger(haineux, [autre]), idDeSource(autre)).toBeNull();
    }
  });
});

describe('schéma de groups.json : un id de Groupe suit le motif des Groupes (#1463)', () => {
  it('le registre commité passe', () => {
    expect(parserSousCatalogue(groupsSchema, groupsJson, cat).success).toBe(true);
  });

  it('un id hors du motif est refusé, dont un `@` en tête', () => {
    for (const id of [`@${groupsJson[0].id}`, groupsJson[0].label]) {
      const refus = parserSousCatalogue(groupsSchema, groupsJson.map((g, i) => (i === 0 ? { ...g, id } : g)), cat);
      expect(refus.success, id).toBe(false);
      expect(JSON.stringify(refus.error?.issues), id).toMatch(/id de Groupe/);
    }
  });
});

describe('racesDe : les Groupes marqués Race (ADE II 09 l.15 ; #3045)', () => {
  const races = groups.filter((g) => g.race).map((g) => g.id);
  const autres = groups.filter((g) => !g.race).map((g) => g.id);

  it('garde chaque Groupe marqué Race, dans l’ordre reçu, et lui seul', () => {
    expect(races.length).toBeGreaterThan(1);
    expect(autres.length).toBeGreaterThan(0);
    expect(racesDe([...autres, ...races].reverse(), cat)).toEqual([...races].reverse());
    expect(racesDe(autres, cat)).toEqual([]);
  });

  it('un id hors registre n’est pas une Race', () => {
    expect(racesDe(['groupe-fantome-qu-aucun-registre-ne-porte'], cat)).toEqual([]);
  });

  it('les Groupes que nomme race un livre sont marqués : LDB 84 l.63, LDB 83 l.11', () => {
    expect(racesDe(['skaven', 'homme-bete'], cat)).toEqual(['skaven', 'homme-bete']);
  });
});

describe('selonLOrdreDesGroupes — l’ordre de `groups.json`', () => {
  it('range les ids connus dans l’ordre de la donnée, retire les inconnus et les doublons', () => {
    expect(selonLOrdreDesGroupes(['skaven', 'groupe-perime', 'humain', 'skaven'], cat)).toEqual(['humain', 'skaven']);
    const ordre = groups.map((g) => g.id);
    expect(ordre.indexOf('humain')).toBeLessThan(ordre.indexOf('skaven'));
  });
});

describe('Groupes d’un fait de fiche, lus par `groupesDe` (EDOC 12 l.170-197 ; #3045)', () => {
  /** Un Talent qui porte des Groupes, un Talent qui n'en porte pas. */
  const talentAGroupes = talents.find((t) => t.grantGroups?.length);
  const talentSansGroupe = talents.find((t) => !t.grantGroups && !t.grantSpecGroups);
  /** Un Domaine qui porte des Groupes, et la définition (Talent, Trait) dont la spécialisation le nomme. */
  const domaine = domains.find((d) => d.grantGroups?.length);
  const nommeLeDomaine = (def: { specsSource?: SpecsSource; grantSpecGroups?: true }) =>
    !!def.grantSpecGroups && !!def.specsSource && entreeDeSpecSource(def.specsSource, domaine!.id, cat) !== undefined;
  const talentDuDomaine = talents.find(nommeLeDomaine);
  const traitDuDomaine = traits.find(nommeLeDomaine);
  /** Un État qui porte des Groupes. */
  const etat = etats.find((e) => e.grantGroups?.length);

  it('précondition : la donnée porte chaque forme', () => {
    expect([talentAGroupes, talentSansGroupe, domaine, talentDuDomaine, traitDuDomaine, etat].every(Boolean)).toBe(true);
  });

  it('un Talent porté accorde ses `grantGroups` ; un Talent sans Groupe, rien', () => {
    expect(groupesDe({ talents: [{ talentId: talentAGroupes!.id }] }, cat)).toEqual(talentAGroupes!.grantGroups);
    expect(groupesDe({ talents: [{ talentId: talentSansGroupe!.id }] }, cat)).toEqual([]);
  });

  it('un Trait octroie un Talent dont les Groupes sont lus dans le même catalogue', () => {
    const vol = entreeDe('traits', 'vol', cat)!;
    const octroi = entreeDe('traits', 'marque-de-khorne', cat)!.passive!.find((op) => op.op === 'grantTalent')!;
    const talent = entreeDe('talents', octroi.talent.id, cat)!;
    const grantGroups = talentAGroupes!.grantGroups;
    const sous = catalogueDeTest({
      'traits.json': [{ ...vol, passive: [octroi] }],
      'talents.json': [{ ...talent, grantGroups }],
    });
    expect(groupesDe({ traits: [{ id: vol.id }] }, sous)).toEqual(grantGroups);
  });

  it('la spécialisation d’un Talent qui nomme un Domaine porteur accorde ses Groupes ; sans spécialisation, aucun', () => {
    expect(groupesDe({ talents: [{ talentId: talentDuDomaine!.id, spec: domaine!.id }] }, cat)).toEqual(expect.arrayContaining(domaine!.grantGroups!));
    expect(groupesDe({ talents: [{ talentId: talentDuDomaine!.id }] }, cat)).not.toEqual(expect.arrayContaining(domaine!.grantGroups!));
  });

  it('l’argument d’un Trait qui nomme un Domaine porteur accorde ses Groupes, retirés de la vue perçue si le Trait est dissimulé', () => {
    const vu = { traits: [{ id: traitDuDomaine!.id, arg: domaine!.id }] };
    expect(groupesDe(vu, cat)).toEqual(expect.arrayContaining(domaine!.grantGroups!));
    expect(groupesPercus(vu, cat)).toEqual(expect.arrayContaining(domaine!.grantGroups!));
    const cache = { traits: [{ id: traitDuDomaine!.id, arg: domaine!.id, hidden: true }] };
    expect(groupesDe(cache, cat)).toEqual(expect.arrayContaining(domaine!.grantGroups!));
    expect(hiddenGroupsOf(cache, cat)).toEqual(expect.arrayContaining(domaine!.grantGroups!));
    for (const g of domaine!.grantGroups!) expect(groupesPercus(cache, cat)).not.toContain(g);
  });

  it('une maladie en incubation ne range dans aucun Groupe ; déclarée, dans `maladie`', () => {
    expect(groupesDe({ diseases: [{ phase: 'incubation' }] }, cat)).toEqual([]);
    expect(groupesDe({ diseases: [{ phase: 'active' }] }, cat)).toEqual(['maladie']);
  });

  it('un État porté accorde ses Groupes ; retiré, plus rien', () => {
    const c = combattantDeTest();
    poserEtatAAuteur(c, etat!.id, 1, null, undefined, undefined, cat);
    expect(groupesDe(c, cat)).toEqual(etat!.grantGroups);
    removeCondition(c, etat!.id, 99, [], cat);
    expect(groupesDe(c, cat)).toEqual([]);
  });

  it('cas canonique : un Effrayé dont la Cible est le Groupe de l’État voit un combattant qui le porte, comme une scène qui porte ce Groupe', () => {
    const phobie = psychologies.find((p) => p.targetCauses);
    const cible = psychologies.find((p) => !!p.cibles && !p.targetCauses && p.triggerOn !== 'threatened');
    expect(phobie && cible).toBeTruthy();
    const groupe = etat!.grantGroups![0];
    const effraye = combattantDeTest({ id: 'effraye', psychTraits: [{ type: phobie!.id, cible: ciblePsy.groupe(groupe), indice: 0 }] });
    const vise = combattantDeTest({ id: 'vise', psychTraits: [{ type: cible!.id, cible: ciblePsy.groupe(groupe) }] });
    const source = combattantDeTest({ id: 'source' });
    expect(targetCausedSourcesFor(effraye, sourceCombattant(source))).toEqual([]);
    expect(targetedTrigger(vise, [sourceCombattant(source)])).toBeNull();
    poserEtatAAuteur(source, etat!.id, 1, null, undefined, undefined, cat);
    const lieu = { genre: 'etiquette', id: 'scene', label: 'Scène', groups: [groupe] } as const;
    expect(targetCausedSourcesFor(effraye, sourceCombattant(source))).toEqual(targetCausedSourcesFor(effraye, lieu));
    expect(targetCausedSourcesFor(effraye, sourceCombattant(source))).not.toEqual([]);
    expect(targetedTrigger(vise, [sourceCombattant(source)])?.sourceId).toBe('source');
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
  const cat = catalogueDeTest(livreDe(bibliothequeAvecLaConfrerie()));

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
    const membre = combattantDeTest({ id: 'frere', kind: 'ennemi', faction: CONFRERIE });
    brancherLeCatalogue(() => cat);
    try {
      expect(targetedTrigger(chasseur, [sourceCombattant(membre)])).toEqual({ type: 'haine', cible: ciblePsy.groupe(GROUPE_DE_LA_CONFRERIE), sourceId: 'frere', indice: undefined });
      expect(targetedTrigger(chasseur, [sourceCombattant(combattantDeTest({ id: 'passant', kind: 'ennemi' }))])).toBeNull();
    } finally {
      brancherLeCatalogue(null);
    }
  });
});
