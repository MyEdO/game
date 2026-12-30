/**
 * `trappingRefSchema` (`src/data/schemas/grammaire/reference.ts`) — dotation de POSSESSION `{id, type}`
 * (SOCLE POSSESSIONS #615/#617 §9, #3012), en plus des branches existantes.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { nommerChamps, metaDesChamps } from './meta';
import { dotationDeGabaritSchema, possessionDeCreatureSchema, trappingRefSchema } from './reference';
import { flowTestSchema } from './mecanique/tests';
import { gameOpSchema } from './mecanique/opsRecursives';
import { NATURES_D_INFLUENCE } from './valeurs/enums';
import { bornesSchema, ecartDeCoPresenceDesBornes, plageOuverteSchema, plageSchema } from './valeurs/plages';
import { ecartsDeCouverture } from './ecarts-de-couverture';
import { schemaForFile, validateDataset, validateDocument } from '../validate';
import criticals from '../../criticals.json';
import localisation from '../../localisation.json';
import structureCriticals from '../../structure-criticals.json';
import critiquesDeCoque from '../../critiques-de-coque.json';
import tablesDeCoque from '../../tables-de-coque.json';
import mutationTables from '../../mutationTables.json';
import obsessions from '../../obsessions.json';
import miscast from '../../miscast.json';
import arcanePhenomena from '../../arcane-phenomena.json';
import ventsTourbillonnants from '../../vents-tourbillonnants.json';
import tables from '../../tables.json';
import drunkenness from '../../drunkenness.json';
import weather from '../../weather.json';
import tavernGames from '../../tavernGames.json';
import artilleryMisfire from '../../artillery-misfire.json';
import jauges from '../../jauges.json';
import drivingMishap from '../../driving-mishap.json';
import landCargo from '../../land-cargo.json';
import seaCargo from '../../sea-cargo.json';
import massBattle from '../../mass-battle.json';
import navalProgression from '../../naval-progression.json';
import riverNavigation from '../../river-navigation.json';
import seaEvents from '../../sea-events.json';
import seaWeather from '../../sea-weather.json';
import advancementCosts from '../../advancementCosts.json';
import reglesOptionnelles from '../../reglesOptionnelles.json';
import vehicles from '../../vehicles.json';
import classesDuDisque from '../../classes.json';
import traits from '../../traits.json';
import { corruptionExposureSchema } from '../defs-scenes/variantesDEffet';
import { menaceIds } from '../../../engine/menace';
import { dotationsDuHeros, resolveTrappingChoices } from '../../../engine/trappingChoices';
import { adresseDeCreation } from '../../../engine/adresseDeCreation';
import { avecDotations, CARRIERE_FIXTURE } from '../../dotations.fixture';
import { WATER_EXPOSURE, type CareerLevelData } from '../../index';
import { CRITIQUE_DOCS } from '../../criticals';
import { auChemin } from '../../../lib/objet.mjs';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDeTest, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';
import { versDisque } from './prose';


/** Les paths de DONNÉE des fautes de `valeur` au schéma de `fichier` — le LIEU rendu nomme un élément
 *  d'une collection à clé par sa clé (`schemas/validate.ts`), le path garde son rang. */
const pathsRefuses = (fichier: string, valeur: unknown): string[] =>
  (validateDocument(schemaForFile(fichier)!, valeur, catalogueDuProcessus()) ?? []).map((f) => f.chemin.join('.'));

describe('trappingRefSchema — branches de TrappingRef', () => {
  it('une pièce décrite par le Trait Armure est une possession directe de créature', () => {
    const piece = { id: 'plastron', spec: 'du Chaos', decritLeTraitArmure: true };
    expect(parserSousCatalogue(possessionDeCreatureSchema, piece, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(possessionDeCreatureSchema, { ...piece, id: 'dague' }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(possessionDeCreatureSchema, { pick: 1, of: [piece, { id: 'dague' }] }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(trappingRefSchema, piece, catalogueDuProcessus()).success).toBe(false);
  });

  it('accepte {id} de catalogue (+ count optionnel)', () => {
    expect(parserSousCatalogue(trappingRefSchema, { id: 'epee-de-cour' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'epee-de-cour', count: { fixed: 2 } }, catalogueDuProcessus()).success).toBe(true);
  });

  it('un texte hors catalogue n’est la dotation de personne ; un objet magique au choix est celle d’une carrière et d’un gabarit (#4053)', () => {
    const texte = { texte: 'collection d’alcool sans pareille' };
    const joker = { wildcard: 'objetMagique' };
    expect([texte, joker].map((r) => parserSousCatalogue(possessionDeCreatureSchema, r, catalogueDuProcessus()).success)).toEqual([false, false]);
    for (const schema of [trappingRefSchema, dotationDeGabaritSchema]) expect([texte, joker].map((r) => parserSousCatalogue(schema, r, catalogueDuProcessus()).success)).toEqual([false, true]);
  });

  it('accepte {id, type: vehicle} — dotation véhicule', () => {
    expect(parserSousCatalogue(trappingRefSchema, { id: 'chariot-leger', type: 'vehicle' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'chariot-leger', type: 'vehicle', label: 'La Grise' }, catalogueDuProcessus()).success).toBe(true);
  });

  it('accepte {id, type: creature} — dotation bête (#615/#617 §9)', () => {
    expect(parserSousCatalogue(trappingRefSchema, { id: 'mule', type: 'creature' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'mule', type: 'creature', count: { fixed: 1 } }, catalogueDuProcessus()).success).toBe(true);
  });

  it('refuse l’ancienne graphie, un id hors du catalogue de son `type`, un mélange de branches', () => {
    expect(trappingRefSchema.safeParse({ creatureId: 'mule' }).success).toBe(false);
    expect(trappingRefSchema.safeParse({ vehicleId: 'chariot-leger' }).success).toBe(false);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'mule', type: 'vehicle' }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'mule', type: 'monture' }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'epee-de-cour', type: 'vehicle', qualityChoice: 'qualite' }, catalogueDuProcessus()).success).toBe(false);
  });

  it('accepte une somme, un objet à sa valeur, une mention de nature connue ; refuse une nature inconnue (#4053)', () => {
    expect(trappingRefSchema.safeParse({ monnaie: 'silver', count: { roll: { n: 3, sides: 10 } } }).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'bijoux', value: { monnaie: 'gold', count: { fixed: 50 } } }, catalogueDuProcessus()).success).toBe(true);
    expect(trappingRefSchema.safeParse({ label: 'Pamphlétaires', nature: 'personne', count: { fixed: 3 } }).success).toBe(true);
    expect(trappingRefSchema.safeParse({ label: 'Apprenti', nature: 'objet' }).success).toBe(false);
    expect(trappingRefSchema.safeParse({ monnaie: 'florin', count: { fixed: 1 } }).success).toBe(false);
  });

  it('accepte le « 1 parmi » `{ pick: 1, of }`, imbriqué compris', () => {
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ id: 'arbalete-de-poing' }, { id: 'pistolet' }] }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ pick: 1, of: [{ id: 'dague' }, { wildcard: 'arme' }] }, { id: 'grande-hache' }] }, catalogueDuProcessus()).success).toBe(true);
  });

  it('accepte un « 1 parmi » d’engins de siège `{id, type: engin}` (#4143)', () => {
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ id: 'baliste', type: 'engin' }, { id: 'pierrier', type: 'engin' }] }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ id: 'baliste', type: 'engin' }, { id: 'dague', type: 'engin' }] }, catalogueDuProcessus()).success).toBe(false);
  });

  it('accepte un lot d’objets ou de possessions comme option d’un « 1 parmi »', () => {
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ id: 'arme-simple' }, { lot: [{ id: 'arc' }, { id: 'fleche', count: { fixed: 10 } }] }] }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ lot: [{ id: 'cheval-de-monte', type: 'creature' }, { id: 'selle-et-harnais' }] }, { id: 'diligence', type: 'vehicle' }] }, catalogueDuProcessus()).success).toBe(true);
  });

  it('refuse un lot hors d’un « 1 parmi », un lot d’un seul membre, un membre de lot à Atout au choix', () => {
    expect(parserSousCatalogue(trappingRefSchema, { lot: [{ id: 'arc' }, { id: 'fleche' }] }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ id: 'dague' }, { lot: [{ id: 'arc' }] }] }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(trappingRefSchema, { pick: 1, of: [{ id: 'dague' }, { lot: [{ id: 'arc', qualityChoice: 'qualite' }, { id: 'fleche' }] }] }, catalogueDuProcessus()).success).toBe(false);
  });

  it.each([
    [{ id: 'marteau-nain', qualityChoice: 'rune' }, true],
    [{ id: 'marteau-nain', qualityChoice: 'runeMaitresse' }, true],
    [{ lot: [{ id: 'plastron-en-gromril' }, { id: 'brassards-en-gromril' }], qualityChoice: 'rune' }, true],
    [{ pick: 1, of: [{ id: 'dague' }, { lot: [{ id: 'plastron-en-gromril' }, { id: 'brassards-en-gromril' }], qualityChoice: 'rune' }] }, true],
    [{ id: 'arc', qualityChoice: 'rune' }, false],
    [{ lot: [{ id: 'plastron-en-gromril' }, { id: 'marteau-nain' }], qualityChoice: 'rune' }, false],
    [{ lot: [{ id: 'plastron-en-gromril' }, { id: 'brassards-en-gromril' }], qualityChoice: 'qualite' }, false],
    [{ wildcard: 'arme', qualityChoice: 'rune' }, false],
  ])('la rune au choix d’une dotation demande une forme qui en admette chaque objet : %j → %s (DPG 34 l.9, l.119)', (ref, admis) => {
    expect(parserSousCatalogue(trappingRefSchema, ref, catalogueDuProcessus()).success).toBe(admis);
  });

  it('accepte un joker d’arme restreint à un Groupe d’armes, et un joker à Atout au choix ; refuse un Groupe d’armure', () => {
    expect(parserSousCatalogue(trappingRefSchema, { wildcard: 'arme', groupe: { id: 'deux-mains' } }, catalogueDuProcessus()).success).toBe(true);
    expect(trappingRefSchema.safeParse({ wildcard: 'arme', qualityChoice: 'qualite' }).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { wildcard: 'arme', groupe: { id: 'plate' } }, catalogueDuProcessus()).success).toBe(false);
  });

  it('l’Atout au choix porte sa classe de qualité (LDB 60 l.7 ; LDB 60 l.11) : `qualite` ou `haute` sur un objet, `qualite` seule sur un joker', () => {
    expect(parserSousCatalogue(trappingRefSchema, { id: 'costume-de-cour', qualityChoice: 'qualite' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'costume-de-cour', count: { fixed: 4 }, qualityChoice: 'haute' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'costume-de-cour', qualityChoice: true }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(trappingRefSchema, { id: 'costume-de-cour', qualityChoice: 'superieure' }, catalogueDuProcessus()).success).toBe(false);
    expect(trappingRefSchema.safeParse({ wildcard: 'arme', qualityChoice: 'haute' }).success).toBe(false);
    expect(trappingRefSchema.safeParse({ wildcard: 'arme', qualityChoice: true }).success).toBe(false);
  });

  it('refuse un « 2 parmi » : `brancheChoisie` ne retient qu’une branche', () => {
    expect(parserSousCatalogue(trappingRefSchema, { pick: 2, of: [{ id: 'arbalete-de-poing' }, { id: 'pistolet' }] }, catalogueDuProcessus()).success).toBe(false);
  });

  describe('la spécialisation au choix `{ id, choix: true }` d’une dotation (CRB 018 l.1385)', () => {
    type ObjetDeTest = NonNullable<LivreDeTest['trappings.json']>[number];
    const objet = (id: string, plus: { specsSource?: 'remedes' } = {}): ObjetDeTest => ({
      id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [],
      price: null, source: { book: 'livre-de-base', page: 1 }, ...plus,
    });
    const cat = catalogueDeTest({ 'trappings.json': [objet('objet-a-specs', { specsSource: 'remedes' }), objet('objet-sans-specs')] });
    type Ecart = { code: string; path: PropertyKey[]; message: string; values?: unknown[]; errors?: Ecart[][] };
    /** Les écarts du parse de `ref` sous le catalogue de fixture, ceux des branches d'union dépliés ; `[]` : admis. */
    const ecarts = (ref: unknown): Ecart[] => {
      const r = parserSousCatalogue(trappingRefSchema, ref, cat);
      const feuilles = (liste: Ecart[]): Ecart[] => liste.flatMap((e) => (e.errors ? feuilles(e.errors.flat()) : [e]));
      return r.success ? [] : feuilles(r.error.issues as Ecart[]);
    };

    it('admet le choix libre sur un objet qui déclare sa source de spécialisations, en dotation comme en branche', () => {
      expect([ecarts({ id: 'objet-a-specs', choix: true }), ecarts({ pick: 1, of: [{ id: 'objet-a-specs', choix: true }, { id: 'objet-sans-specs' }] })]).toEqual([[], []]);
    });

    /** Le choix borné des compétences (`{ id, choix: [ids] }`, `avancement.ts`) n'est pas une forme de dotation : `choix`
     *  n'y admet que `true`. */
    it('refuse en branche le choix borné `choix: [ids]` : la dotation ne connaît que le choix libre', () => {
      expect(ecarts({ pick: 1, of: [{ id: 'objet-a-specs', choix: ['a'] }] })).toContainEqual(expect.objectContaining({ code: 'invalid_value', path: ['choix'], values: [true] }));
    });

    it('refuse le choix à côté d’une précision, et sur un objet sans source de spécialisations', () => {
      expect(ecarts({ pick: 1, of: [{ id: 'objet-a-specs', spec: 'x', choix: true }] })).toEqual([expect.objectContaining({ code: 'custom', path: ['of', 0, 'choix'], message: expect.stringContaining('« spec »') })]);
      expect(ecarts({ id: 'objet-sans-specs', choix: true })).toEqual([expect.objectContaining({ code: 'custom', path: ['choix'], message: expect.stringContaining('« specsSource »') })]);
    });
  });

  it('refuse la graphie `{ choice }`', () => {
    expect(trappingRefSchema.safeParse({ choice: [{ id: 'arbalete-de-poing' }, { id: 'pistolet' }] }).success).toBe(false);
  });

  it('`{ pick: 1, of }` (Arbalète de poing ou pistolet) résout la 2e branche via resolveTrappingChoices', () => {
    const ref: CareerLevelData['trappings'][number] = { pick: 1, of: [{ id: 'arbalete-de-poing' }, { id: 'pistolet' }] };
    const resolues = avecDotations(CARRIERE_FIXTURE, { classe: [], niveau: [ref] }, () =>
      resolveTrappingChoices(dotationsDuHeros({}, CARRIERE_FIXTURE), { [adresseDeCreation.dotation([0])]: 1 }));
    expect(resolues.map(({ ref }) => ref)).toEqual([{ id: 'pistolet' }]);
  });
});

// LDB 06 l.236 ; #4053
describe('classes.json — une Classe ne porte que des dotations sans texte', () => {
  const classe = versDisque(classesDuDisque[0]);
  const classeDotee = (trappings: unknown[]) => [{ ...classe, trappings }];

  it('une Classe nommée qui porte un `{text}`, à la racine ou dans un `{pick, of}`, est refusée', () => {
    expect(validateDataset('classes.json', classeDotee([{ id: 'dague' }, { pick: 1, of: [{ id: 'capuchon' }, { id: 'masque' }] }]), catalogueDuProcessus())).toBeNull();
    expect(validateDataset('classes.json', classeDotee([{ id: 'dague' }, { texte: 'Déjeuner' }]), catalogueDuProcessus())).toEqual(expect.stringContaining(`« ${classe.id} »`));
    expect(validateDataset('classes.json', classeDotee([{ pick: 1, of: [{ id: 'capuchon' }, { texte: 'Masque' }] }]), catalogueDuProcessus())).toEqual(expect.stringContaining(`« ${classe.id} »`));
  });

  it('une Classe nommée qui porte un joker d’arme, simple, à Groupe ou à Atout, ou un lot dans un « 1 parmi », est refusée', () => {
    expect.soft(validateDataset('classes.json', classeDotee([{ wildcard: 'arme' }]), catalogueDuProcessus()), 'joker simple').toEqual(expect.stringContaining(`« ${classe.id} »`));
    expect.soft(validateDataset('classes.json', classeDotee([{ wildcard: 'arme', groupe: { id: 'deux-mains' } }]), catalogueDuProcessus()), 'joker à Groupe').toEqual(expect.stringContaining(`« ${classe.id} »`));
    expect.soft(validateDataset('classes.json', classeDotee([{ wildcard: 'arme', qualityChoice: 'qualite' }]), catalogueDuProcessus()), 'joker à Atout').toEqual(expect.stringContaining(`« ${classe.id} »`));
    expect.soft(validateDataset('classes.json', classeDotee([{ pick: 1, of: [{ lot: [{ id: 'arc' }, { id: 'fleche' }] }, { id: 'dague' }] }]), catalogueDuProcessus()), 'lot').toEqual(expect.stringContaining(`« ${classe.id} »`));
  });
});

/**
 * `plageSchema` (`grammaire/valeurs/plages.ts`, vague `plage` #1463 P1) — les deux bornes d'une rangée de
 * table de tirage se déclarent UNE fois et se composent par la SHAPE. Le spread est un ANGLE MORT du
 * scanner de redéclarations (`scripts/docs/lib/structures-scan.mts` lit les littéraux par AST et ne
 * résout pas un spread, cf. `talentRefSchema`, `grammaire/reference.ts`) : l'extinction d'une ligne de stock ne
 * prouve donc RIEN sur le parse. Ce gate est POSITIF — il mesure que la garde des bornes tient
 * encore, au schéma partagé ET à chaque site adoptant, par la porte de validation réelle
 * (`validateDataset`).
 */
describe('plageSchema — fourchette PARTAGÉE des rangées de table', () => {
  const CHARGE = { min: 1, max: 10 };

  it('accepte les deux bornes, et REFUSE une rangée sans `min` / sans `max` — message NOMMANT la borne', () => {
    expect(plageSchema.safeParse(CHARGE).success).toBe(true);
    for (const borne of ['min', 'max'] as const) {
      const { [borne]: _absente, ...ampute } = CHARGE;
      const r = plageSchema.safeParse(ampute);
      expect(r.success, `une rangée sans \`${borne}\` a été ACCEPTÉE`).toBe(false);
      expect(r.error!.issues.map((i) => i.path.join('.')), `l'issue ne nomme pas \`${borne}\``).toContain(borne);
    }
  });

  it('reste STRICT après composition par SHAPE — une clé inconnue est refusée', () => {
    const etendu = nommerChamps(z.strictObject({ ...plageSchema.shape, mutation: plageSchema.shape.min }), { ...metaDesChamps(plageSchema, { exigees: true }), mutation: { label: 'mutation' } });
    expect(etendu.safeParse({ ...CHARGE, mutation: 3 }).success).toBe(true);
    expect(etendu.safeParse({ ...CHARGE, mutation: 3, inconnue: 1 }).success).toBe(false);
    expect(etendu.safeParse({ ...CHARGE }).success).toBe(false); // la charge utile reste requise
  });

  /** Position d'un jeu de taverne par son ID (jamais par sa place : la donnée est réordonnable au Codex). */
  const jeuDeTaverne = (id: string) => String(tavernGames.findIndex((j) => j.id === id));
  /** Position d'un document-table de Blessures critiques par son ID — même règle : jamais par son rang. */
  const docCritique = (id: string) => String(CRITIQUE_DOCS.findIndex((d) => d.id === id));

  /**
   * Chaque document ADOPTANT est mesuré sur SA donnée réelle : on ampute la première rangée à deux
   * bornes de son `min`, et la porte doit refuser en nommant le CHEMIN de la borne. Une composition
   * débranchée (spread perdu, borne rendue optionnelle) laisserait passer.
   */
  const SITES: ReadonlyArray<readonly [string, unknown, string[]?]> = [
    // Les jeux vivent dans le même fichier (#1657 B2a) : chacun se mesure sur SON document-table,
    // une composition débranchée ne pouvant se cacher derrière le premier rencontré.
    ['criticals.json', versDisque(criticals), [docCritique('criticals-ldb-tete'), 'entries']],
    ['criticals.json', versDisque(criticals), [docCritique('criticals-aa-tete'), 'entries']],
    ['criticals.json', versDisque(criticals), [docCritique('criticals-crb-tete'), 'entries']],
    ['localisation.json', localisation],
    ['structure-criticals.json', structureCriticals],
    ['critiques-de-coque.json', versDisque(critiquesDeCoque)],
    ['tables-de-coque.json', versDisque(tablesDeCoque)],
    // Descente EXPLICITE : `modifiers[].auto` porte aussi deux bornes (`{kind:'woundsLost', op:'between'}`),
    // mais ce sont des bornes de BLESSURES PERDUES dans une condition — pas une rangée de table de
    // tirage, donc hors composition. La table lue par `findTableEntry` est `diseases`.
    ['water-exposure.json', WATER_EXPOSURE, ['diseases']],
    ['mutationTables.json', mutationTables],
    ['obsessions.json', obsessions],
    ['miscast.json', versDisque(miscast)],
    ['arcane-phenomena.json', versDisque(arcanePhenomena)],
    ['vents-tourbillonnants.json', ventsTourbillonnants],
    ['tables.json', versDisque(tables)],
    ['drunkenness.json', drunkenness],
    ['weather.json', versDisque(weather)],
    // Deux sites de rangée y composent (`table` d'un jeu à score par plage, `pot.rows` d'un jeu à mises) ;
    // sans descente, le parcours tomberait sur `pot.targetRange` — la plage adoptée NUE en P1-a.
    ['tavernGames.json', versDisque(tavernGames), [jeuDeTaverne('torchon'), 'table']],
    ['tavernGames.json', versDisque(tavernGames), [jeuDeTaverne('al-zahr'), 'pot', 'rows']],
    ['artillery-misfire.json', artilleryMisfire],
    ['jauges.json', jauges, [String(jauges.findIndex((j) => 'paliers' in j)), 'paliers']],
    ['driving-mishap.json', drivingMishap],
    // Deux tables de tirage distinctes : la qualité SECRÈTE du vin (MSRC 40 l.95) et les rumeurs
    // commerciales (MSRC 40 l.275) — la seconde ne serait jamais atteinte sans descente.
    ['land-cargo.json', versDisque(landCargo), ['qualiteDuVin']],
    ['land-cargo.json', versDisque(landCargo), ['rumeurs']],
    ['mass-battle.json', massBattle, ['hazards', 'entries']],
    ['naval-progression.json', navalProgression],
    // Les deux tables du vent fluvial partagent le MÊME schéma de rangée (`bandRow`) : chacune
    // se mesure, une composition débranchée ne pouvant se cacher derrière la première rencontrée.
    ['river-navigation.json', riverNavigation, ['windForces']],
    ['river-navigation.json', riverNavigation, ['windDirections']],
    ['sea-events.json', seaEvents, ['boardEvents']],
    ['sea-events.json', seaEvents, ['portEvents']],
    ['sea-events.json', seaEvents, ['fastVoyage', 'entries']],
    ['sea-weather.json', seaWeather, ['table', 'entries']],
    ['sea-weather.json', seaWeather, ['roseDesVents', 'entries']],
  ];

  /** Chemin de la PREMIÈRE rangée `{min, max}` rencontrée en parcours stable — borne numérique, ou `null` d’une bande OUVERTE. */
  const premiereFourchette = (v: unknown, chemin: string[] = []): string[] | null => {
    if (Array.isArray(v)) {
      for (const [i, e] of v.entries()) {
        const t = premiereFourchette(e, [...chemin, String(i)]);
        if (t) return t;
      }
      return null;
    }
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      const borne = (b: unknown) => typeof b === 'number' || b === null;
      if (borne(o.min) && borne(o.max)) return chemin;
      for (const [k, e] of Object.entries(o)) {
        const t = premiereFourchette(e, [...chemin, k]);
        if (t) return t;
      }
    }
    return null;
  };

  const ampute = (v: unknown, chemin: readonly string[]): unknown => {
    if (!chemin.length) {
      const { min: _min, ...reste } = v as Record<string, unknown>;
      return reste;
    }
    const [tete, ...suite] = chemin;
    if (Array.isArray(v)) return v.map((e, i) => (String(i) === tete ? ampute(e, suite) : e));
    return { ...(v as Record<string, unknown>), [tete]: ampute((v as Record<string, unknown>)[tete], suite) };
  };


  for (const [fichier, servie, sous = []] of SITES) {
    const data = versDisque(servie);
    it(`${fichier}${sous.length ? ` › ${sous.join('.')}` : ''} : sa donnée réelle passe, la MÊME rangée sans \`min\` est REFUSÉE`, () => {
      const relatif = premiereFourchette(auChemin(data, sous));
      const chemin = relatif && [...sous, ...relatif];
      expect(chemin, `aucune rangée {min,max} trouvée dans ${fichier}`).not.toBeNull();
      expect(validateDataset(fichier, data, catalogueDuProcessus())).toBeNull();
      const err = validateDataset(fichier, ampute(data, chemin!), catalogueDuProcessus());
      expect(err, `${fichier} accepte une rangée sans borne basse`).not.toBeNull();
      expect(pathsRefuses(fichier, ampute(data, chemin!))).toContain([...chemin!, 'min'].join('.'));
    });
  }
});

/**
 * `flowTestSchema.menace` (#1346) — CLÉ ÉTRANGÈRE vers un id de spec du talent « Résistance
 * (Menace) » (LDB 10 l.1012-1016), jugée par `menaceSchema` (`specFermeeDe('talent', 'resistance')`) :
 * résolue au catalogue (`talents.json`) à la VALIDATION.
 */
describe('flowTestSchema.menace — FK vers les specs du talent Résistance', () => {
  const parse = (menace?: string) => parserSousCatalogue(flowTestSchema, { skill: { id: 'resistance' }, ...(menace != null ? { menace } : {}) }, catalogueDuProcessus());

  it('accepte un id de spec EXISTANT, et l’absence de tag', () => {
    for (const id of menaceIds()) expect(parse(id).success, `spec authorée « ${id} » refusée`).toBe(true);
    expect(parse().success).toBe(true); // un Test sans Menace reste valide
    expect(menaceIds().length).toBeGreaterThan(0); // le catalogue mesuré n'est pas vide
  });

  it('REFUSE le libellé capitalisé (« Poison ») — un id n’est pas un label', () => {
    const r = parse('Poison');
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.message).join('\n')).toContain('« Poison » est absente des spécialisations de « resistance » au catalogue des talents (talents.json).');
  });

  it('REFUSE un id hors catalogue, et le message DIT la valeur, l’entrée et son catalogue', () => {
    const r = parse('exposition');
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.message).join('\n')).toContain('« exposition » est absente des spécialisations de « resistance » au catalogue des talents (talents.json).');
  });
});

/**
 * `corruptionExposure.nature` (`natureDInfluenceSchema`, `grammaire/valeurs/enums.ts`) — la nature de
 * l'Influence est l'UNE des clés de la fiche `influences-corruptrices` (`LDB 19 l.29`). Les DEUX portes
 * du même concept — l'op `GameOp` et l'effet de scène — partagent la MÊME borne.
 */
describe('corruptionExposure.nature — bornée aux clés de `influences-corruptrices` (LDB 19 l.29)', () => {
  const portes = {
    'op GameOp': (nature?: string) => gameOpSchema.safeParse({ op: 'corruptionExposure', niveau: 'mineure', ...(nature ? { nature } : {}) }),
    'effet de scène': (nature?: string) => corruptionExposureSchema.safeParse({ type: 'corruptionExposure', niveau: 'mineure', ...(nature ? { nature } : {}) }),
  };

  for (const [nom, parse] of Object.entries(portes)) {
    it(`${nom} : accepte EXACTEMENT les clés de la fiche, et refuse l'absence`, () => {
      expect(NATURES_D_INFLUENCE).toEqual(['physique', 'spirituelle']);
      for (const n of NATURES_D_INFLUENCE) expect(parse(n).success, `« ${n} » refusée`).toBe(true);
      expect(parse().success).toBe(false);
    });

    it(`${nom} : REFUSE une compétence à la place d'une nature`, () => {
      expect(parse('resistance').success).toBe(false);
    });
  }
});

/**
 * `plageOuverteSchema` (`grammaire/valeurs/plages.ts`, #1463 L-gram-1) — la fourchette dont la DERNIÈRE
 * bande n'a pas de plafond (`max: null` ; LDB 07 l.49, bande « 71 et + » l.70), ou la PREMIÈRE pas de
 * plancher (`min: null` ; MDG 74 l.68, « 50 ou moins »). Même angle mort
 * qu'au-dessus : le scanner ne résout pas un spread, le gate est donc POSITIF et passe par la porte
 * réelle (`validateDataset`).
 */
describe('plageOuverteSchema — la bande EXTRÊME reste OUVERTE', () => {
  it('accepte `max: null`, `min: null` et des bornes chiffrées, REFUSE une borne absente et une borne non numérique', () => {
    expect(plageOuverteSchema.safeParse({ min: 71, max: null }).success).toBe(true);
    expect(plageOuverteSchema.safeParse({ min: null, max: 50 }).success).toBe(true);
    expect(plageOuverteSchema.safeParse({ min: 0, max: 5 }).success).toBe(true);
    for (const cas of [{ min: 71 }, { max: null }, { min: 71, max: '∞' }]) {
      expect(plageOuverteSchema.safeParse(cas).success, `${JSON.stringify(cas)} a été ACCEPTÉ`).toBe(false);
    }
    // Le nœud OUVERT ne se substitue pas au fermé : `plageSchema` refuse toujours la borne ouverte.
    expect(plageSchema.safeParse({ min: 71, max: null }).success).toBe(false);
  });

  it("couverture `ecartsDeCouverture(…, 'ouverte', 'ouverte')` : plancher et plafond ouverts exigés, aux deux bouts seulement", () => {
    const nom = (f: { min: number | null; max: number | null }) => `[${f.min},${f.max}]`;
    expect(ecartsDeCouverture([{ min: 51, max: 100 }, { min: null, max: 50 }, { min: 101, max: null }], 'ouverte', 'ouverte', nom)).toEqual([]);
    expect(ecartsDeCouverture([{ min: 0, max: 50 }, { min: 51, max: null }], 'ouverte', 'ouverte', nom)).toHaveLength(1);
    expect(ecartsDeCouverture([{ min: null, max: 50 }, { min: 51, max: null }], 0, 'ouverte', nom)).toHaveLength(1);
    expect(ecartsDeCouverture([{ min: null, max: 50 }, { min: null, max: 70 }], 'ouverte', 70, nom)).toHaveLength(1);
  });

  it('advancementCosts.json : sa donnée réelle passe, la MÊME bande sans `min` est REFUSÉE', () => {
    const bandes = advancementCosts;
    expect(validateDataset('advancementCosts.json', bandes, catalogueDuProcessus())).toBeNull();
    expect(bandes.filter((b) => b.max === null).length, 'plus aucune bande OUVERTE : la sonde ne mesure rien.').toBe(1);
    const { min: _absente, ...ampute } = bandes[0];
    const err = validateDataset('advancementCosts.json', [ampute, ...bandes.slice(1)], catalogueDuProcessus());
    expect(err, 'une bande sans borne basse est acceptée').not.toBeNull();
    expect(pathsRefuses('advancementCosts.json', [ampute, ...bandes.slice(1)])).toContain('0.min');
  });
});

/**
 * `bornesSchema` (`grammaire/valeurs/plages.ts`, #1463 L-gram-1) — bornes de SAISIE d'un réglage, concept
 * `bornes` du lexique. Le refine de co-présence ne traverse pas le spread de la shape : le site le
 * re-branche sur la MÊME fonction (`ecartDeCoPresenceDesBornes`), et c'est cette liaison-là que le
 * volet `reglesOptionnelles.json` mesure à la porte réelle.
 */
describe('bornesSchema — les deux bornes d’un réglage vont par paire', () => {
  it('l’invariant a UN porteur : `ecartDeCoPresenceDesBornes`, que le nœud et le site appellent tous deux', () => {
    // Le nœud `bornesSchema` n'est consommé comme SCHÉMA par aucun def (le spread ne transporte pas
    // son refine) : ce qui se vérifie ici est la FONCTION partagée — la seule écriture de la règle,
    // appelée par le nœud ET par `defs/regles/reglesOptionnelles.ts` (volet suivant, à la porte réelle).
    expect(ecartDeCoPresenceDesBornes({ min: 1, max: 10 })).toBeNull();
    expect(ecartDeCoPresenceDesBornes({})).toBeNull();
    expect(ecartDeCoPresenceDesBornes({ min: 1 })?.borne).toBe('max');
    expect(ecartDeCoPresenceDesBornes({ max: 10 })?.borne).toBe('min');
    // … et le nœud de la grammaire la porte bien, lui aussi (sa shape est ce que les sites épandent).
    expect(Object.keys(bornesSchema.shape).sort()).toEqual(['max', 'min', 'step']);
    expect(bornesSchema.safeParse({ min: 1, max: 10, step: 1 }).success).toBe(true);
    const r = bornesSchema.safeParse({ min: 1 });
    expect(r.success, 'le nœud accepte une borne SEULE').toBe(false);
    expect(r.error!.issues.map((i) => i.path.join('.'))).toContain('max');
  });

  it('reglesOptionnelles.json : sa donnée réelle passe, le MÊME réglage privé de `max` est REFUSÉ', () => {
    const regles: ReadonlyArray<Record<string, unknown>> = reglesOptionnelles;
    expect(validateDataset('reglesOptionnelles.json', regles, catalogueDuProcessus())).toBeNull();
    const bornees = regles.filter((r) => typeof r.min === 'number' && typeof r.max === 'number');
    expect(bornees.length, 'plus aucun réglage borné : la sonde ne mesure rien.').toBeGreaterThan(0);
    expect(
      bornees.filter((r) => r.kind !== 'param').map((r) => r.id),
      'un réglage borné n’est pas un paramètre chiffré : la co-présence mesurée ne porte plus sur la même population.',
    ).toEqual([]);
    const i = regles.indexOf(bornees[0]);
    const { max: _absente, ...ampute } = bornees[0];
    const err = validateDataset('reglesOptionnelles.json', [...regles.slice(0, i), ampute, ...regles.slice(i + 1)], catalogueDuProcessus());
    expect(err, 'un réglage à borne basse SEULE est accepté').not.toBeNull();
    expect(pathsRefuses('reglesOptionnelles.json', [...regles.slice(0, i), ampute, ...regles.slice(i + 1)])).toContain(`${i}.max`);
  });

  it('reglesOptionnelles.json : un `param` sans ses bornes et un `mode` sans ses `options` sont REFUSÉS (#4081)', () => {
    const regles: ReadonlyArray<Record<string, unknown>> = reglesOptionnelles;
    const refus = (kind: string, champs: readonly string[]): string | null => {
      const i = regles.findIndex((r) => r.kind === kind);
      expect(i, `aucune règle \`${kind}\` : la sonde ne mesure rien`).toBeGreaterThanOrEqual(0);
      const ampute = Object.fromEntries(Object.entries(regles[i]).filter(([k]) => !champs.includes(k)));
      return validateDataset('reglesOptionnelles.json', [...regles.slice(0, i), ampute, ...regles.slice(i + 1)], catalogueDuProcessus());
    };
    expect(refus('param', ['min', 'max', 'step'])).toContain('un nombre (kind « param ») déclare ses bornes');
    expect(refus('mode', ['options'])).toContain('un choix (kind « mode ») propose au moins deux valeurs');
  });
});

/**
 * `water-exposure.json › modificateurs[].auto` — le prédicat `{kind:'woundsLost', op:'between'}` porte
 * ses deux bornes par la SHAPE de `plageSchema` (#1463 L-gram-1). Ce ne sont pas les bornes d'une
 * rangée tirable (la table du document, `diseases`, compose depuis P1-a) : c'est le MÊME nœud de
 * bornes, sur un autre porteur.
 */
describe('water-exposure › auto.between — les deux bornes du prédicat', () => {
  it('sa donnée réelle passe, le MÊME prédicat sans `max` est REFUSÉ', () => {
    const doc = WATER_EXPOSURE;
    expect(validateDataset('water-exposure.json', doc, catalogueDuProcessus())).toBeNull();
    const i = doc.modificateurs.findIndex((m) => m.auto !== undefined && 'op' in m.auto && m.auto.op === 'between');
    expect(i, 'aucun prédicat `between` : la sonde ne mesure rien.').toBeGreaterThanOrEqual(0);
    const modifiers = doc.modificateurs.map((m, j) => {
      if (j !== i || m.auto === undefined || !('max' in m.auto)) return m;
      const { max: _absente, ...ampute } = m.auto;
      return { ...m, auto: ampute };
    });
    expect(
      validateDataset('water-exposure.json', { ...doc, modificateurs: modifiers }, catalogueDuProcessus()),
      'un prédicat `between` sans borne haute est accepté',
    ).not.toBeNull();
  });
});

/**
 * FOYERS DISJOINTS (#1463 L-gram-2) : un Trait de navire résout dans `naval-traits.json` (`ref('navalTrait')`
 * le juge au parse) et n'existe pas au bestiaire — sinon composer `traitInstanceSchema` redeviendrait tentant.
 */
describe('vehicles.json › ship.traits — foyer disjoint du bestiaire (#1463 L-gram-2)', () => {
  it('Traits navals, AUCUN au bestiaire', () => {
    const bestiaire = new Set(traits.map((e) => e.id));
    const vus = vehicles.flatMap((v) => v.ship?.traits ?? []);
    expect(vus.length, 'la population des Traits de navire a disparu.').toBeGreaterThan(0);
    expect(
      vus.filter((t) => bestiaire.has(t.id)),
      'un Trait de navire existe AUSSI au bestiaire : le foyer des deux catalogues cesse d’être disjoint, et composer `traitInstanceSchema` redeviendrait tentant.',
    ).toEqual([]);
  });
});

/**
 * COUVERTURE des deux tableaux de PRIX D'OFFRE (#1463 L-gram-3) — `ecartsDeCouverture` composé dans
 * `defs/commerce/sea-cargo.ts` et `defs/commerce/land-cargo.ts`. Gate POSITIF par la porte réelle (`validateDataset`) :
 * un refine ne se voit pas au scan de structures, et une garde jamais vue ROUGE ne prouve rien.
 *
 * Les quatre modes de panne, chacun avec le message qu'il doit NOMMER :
 *  - un TROU (une bande commence après la fin de la précédente) — le lookup replierait en silence ;
 *  - un CHEVAUCHEMENT (deux bandes couvrent la même valeur) — la seconde devient inatteignable ;
 *  - la dernière bande MARITIME plafonnée alors que MDG 81 l.76 écrit « 4 ou plus » ;
 *  - la dernière bande TERRESTRE ouverte alors que MSRC 40 l.146-152 n'écrit aucun « ou plus ».
 */
describe('prix d’offre — les bandes couvrent leur domaine d’un seul tenant (#1463 L-gram-3)', () => {
  /** Remplace la N-ième bande d'un `vente.<cle>` par une version modifiée (copie, jamais l'arbre). */
  const muter = (doc: unknown, cle: string, i: number, patch: Record<string, unknown>) => {
    const d = doc as { vente: Record<string, Record<string, unknown>[]> };
    const bandes = d.vente[cle].map((b, j) => (j === i ? { ...b, ...patch } : b));
    return { ...d, vente: { ...d.vente, [cle]: bandes } };
  };

  it('sea-cargo.json › vente.prixDOffre : la donnée réelle passe ; TROU, CHEVAUCHEMENT et plafond sur la bande FINALE sont REFUSÉS', () => {
    expect(validateDataset('sea-cargo.json', seaCargo, catalogueDuProcessus())).toBeNull();

    const trou = validateDataset('sea-cargo.json', muter(seaCargo, 'prixDOffre', 3, { min: 5 }), catalogueDuProcessus());
    expect(trou, 'un TROU entre deux bandes est accepté').not.toBeNull();
    expect(trou).toContain('commence à 5 au lieu de 4');

    const chevauchement = validateDataset('sea-cargo.json', muter(seaCargo, 'prixDOffre', 1, { min: 1 }), catalogueDuProcessus());
    expect(chevauchement, 'un CHEVAUCHEMENT est accepté').not.toBeNull();
    expect(chevauchement).toContain('commence à 1 au lieu de 2');

    const plafonnee = validateDataset('sea-cargo.json', muter(seaCargo, 'prixDOffre', 3, { max: 9 }), catalogueDuProcessus());
    expect(plafonnee, 'la bande « 4 ou plus » accepte un plafond').not.toBeNull();
    expect(plafonnee).toContain('est la DERNIÈRE et porte un plafond');
  });

  it('land-cargo.json › vente.offreParRichesse : la donnée réelle passe ; TROU, CHEVAUCHEMENT, bande FINALE ouverte et débordement d’échelle sont REFUSÉS', () => {
    expect(validateDataset('land-cargo.json', versDisque(landCargo), catalogueDuProcessus())).toBeNull();

    const trou = validateDataset('land-cargo.json', muter(versDisque(landCargo), 'offreParRichesse', 2, { min: 4 }), catalogueDuProcessus());
    expect(trou, 'un TROU entre deux bandes est accepté').not.toBeNull();
    expect(trou).toContain('commence à 4 au lieu de 3');

    const chevauchement = validateDataset('land-cargo.json', muter(versDisque(landCargo), 'offreParRichesse', 1, { min: 1 }), catalogueDuProcessus());
    expect(chevauchement, 'un CHEVAUCHEMENT est accepté').not.toBeNull();
    expect(chevauchement).toContain('commence à 1 au lieu de 2');

    // Côté TERRE, le livre n'écrit aucun « ou plus » : la borne haute est REQUISE (`plageSchema`),
    // et `max: null` est refusé AU TYPE, avant même la mesure de couverture.
    const ouverte = validateDataset('land-cargo.json', muter(versDisque(landCargo), 'offreParRichesse', 4, { max: null }), catalogueDuProcessus());
    expect(ouverte, 'la dernière bande terrestre accepte une borne haute OUVERTE').not.toBeNull();
    expect(ouverte).toContain('Règles de vente › Mise à prix selon la Richesse 5 › Maximum');
    expect(pathsRefuses('land-cargo.json', muter(versDisque(landCargo), 'offreParRichesse', 4, { max: null }))).toContain('vente.offreParRichesse.4.max');

    // Le domaine s'arrête à 5 (MSRC 40 l.51-59) : une bande qui déborde n'a aucun indice à couvrir.
    const deborde = validateDataset('land-cargo.json', muter(versDisque(landCargo), 'offreParRichesse', 4, { max: 6 }), catalogueDuProcessus());
    expect(deborde, 'la table déborde l’échelle des indices imprimés').not.toBeNull();
    expect(deborde).toContain("s'arrête à 6 au lieu de 5");
  });
});
