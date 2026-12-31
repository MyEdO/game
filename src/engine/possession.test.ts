import { describe, it, expect } from 'vitest';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import {
  possessionCapacity,
  possessionRideable,
  possessionLabel,
  possessionTotalEnc,
  possessionLoadEnc,
  canEmbark,
  objetsSurElle,
  profilDeLaBete,
  type Possession,
} from './possession';
import { accepteUnCavalier } from './traits/dispatch';
import { combattantDeTest } from './combattantDeTest.testkit';
import { hydratePoste } from './items/postes';
import type { SkillInstance } from './types';
import {
  sizeShipboardEnc,
  type SizeCategory,
} from './size';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { CustomStatblock } from './statblock';
import { lieuDeTest } from './lieuDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { moralDeTest } from './moralDeTest.testkit';

const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 24 };
type CreatureDeTest = NonNullable<LivreDeTest['creatures.json']>[number];
const creature = (id: string, label: string, traits: CreatureDeTest['traits'], extra: Partial<CreatureDeTest> = {}): CreatureDeTest => ({
  id, type: 'creatures', label, titre: null, folder: 'Bêtes de test',
  char: { M: 4, 'capacite-de-combat': 25, 'capacite-de-tir': null, force: 30, endurance: 45, initiative: 20, agilite: 30, dexterite: null, intelligence: 10, 'force-mentale': 10, sociabilite: 10, B: 12 },
  traits, optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, source, ...extra,
});
const vide = catalogueDeTest({});
const BAT = idDeFixtureSousCatalogue('creature', 'bete-de-bat', undefined, vide);
const CHARRETTE = 'charrette-de-test';
const BARGE = 'barge-de-test';
const ENGIN = 'engin-de-test';
const cat = catalogueDeTest({
  'creatures.json': [
    creature(BAT, 'Bête de bât', []),
    creature('monture-moyenne', 'Monture moyenne', [{ id: 'dresse-monture' }]),
    creature('monture-grande', 'Monture grande', [{ id: 'dresse-monture' }, { id: 'taille', arg: 'grande' }]),
    creature('bete-petite', 'Bête petite', [{ id: 'taille', arg: 'petite' }]),
    creature('monture-exigeante', 'Monture exigeante', [{ id: 'taille', arg: 'enorme' }], { competenceDuCavalier: { id: 'chevaucher', spec: 'griffon' } }),
  ],
  'montures.json': [{ id: 'profil-de-bat', type: 'montures', label: 'Profil de bât', creatureIds: [BAT], m: 4, e: 45, trot: false, encPortee: 14, source }],
  'vehicles.json': [
    { id: CHARRETTE, type: 'vehicles', label: 'Charrette de test', enc: 10, chargement: 25, voies: [{ voie: { id: 'terrestre' } }], source },
    { id: BARGE, type: 'vehicles', label: 'Barge de test', voies: [{ voie: { id: 'fluvial' } }], manoeuvre: 0, ship: { crew: 4, longueurM: 20, capacity: 300, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 4 }], source },
  ],
  'siege-engines.json': [{
    id: ENGIN, type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Engin de test', categorie: 'distance', subType: { id: idDeFixtureSousCatalogue('weaponGroup', 'groupe-de-siege', undefined, vide) },
    enc: 30, availability: 'limitee', price: { gold: 40, silver: 0, brass: 0 }, qualities: [], source,
  }],
  'tables.json': [{
    id: 'incidents-monte', type: 'tables', kind: 'voyage', moment: 'monte', label: 'Incidents de test', die: { n: 1, sides: 100 }, source, stake: { key: { dataset: 'voyage', kind: 'route-incident-de-monte' } },
    entries: [
      { min: 1, max: 50, id: 'incident-benin', label: 'Incident bénin', desc: 'Incident de la fixture.', ops: [], mount: { ridingPenalty: -20 } },
      { min: 51, max: 100, id: 'incident-bloquant', label: 'Incident bloquant', desc: 'Incident de la fixture.', ops: [], mount: { preventsMount: true } },
    ],
  }],
  'traits.json': [
    { id: 'taille', type: 'traits', label: 'Taille', specsSource: 'sizes', source },
    { id: 'dresse-monture', type: 'traits', label: 'Dressé (Monture)', capabilities: { monture: true }, source },
  ],
  'talents.json': [{ id: 'petit', type: 'talents', label: 'Petit', max: 1, test: null, specs: [], size: 'petite', source }],
  'sizes.json': {
    id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Barèmes de test', source,
    blessures: BLESSURES_DU_BANC, cranCRB: { minuscule: 0, tresPetite: 0, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 },
    compteAuSurnombre: { minuscule: 0, tresPetite: 0, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 },
    shipboardEnc: { minuscule: 0, tresPetite: 1, petite: 3, moyenne: 6, grande: 18, enorme: 54, monstrueuse: 162 },
    vehicleEnc: { minuscule: 0, tresPetite: 1, petite: 3, moyenne: 6, grande: 18, enorme: 54, monstrueuse: 162 },
    footprintSide: { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 },
  },
});

function bete(overrides: Partial<Possession & { nature: 'bete' }> = {}): Possession {
  return {
    uid: 'pos-1',
    ownerId: 'hero-1',
    location: { kind: 'avec-son-proprietaire' },
    items: [],
    nature: 'bete',
    ref: { id: BAT },
    ...overrides,
  } as Possession;
}

/** Un engin de siège possédé, servi en poste. #4143 */
function engin(): Possession {
  return { uid: 'pos-engin', ownerId: 'hero-1', location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'engin', exemplaire: hydratePoste({ engin: { id: ENGIN } }, 'piece', cat).item };
}

describe('possessionCapacity — source par nature (§4.2/§5)', () => {
  it('bête (réf bestiaire) : Contenu de son profil de monture', () => {
    expect(possessionCapacity(bete(), cat)).toBe(14);
  });

  it('bête custom (statbloc sans profil de monture) : dégradation propre (undefined)', () => {
    const p = bete({ ref: { custom: { type: 'statblock', label: 'Bête inconnue', char: {} } } });
    expect(possessionCapacity(p, cat)).toBeUndefined();
  });

  it('serviteur : porte son sac comme un héros, pas de bât dédié (undefined)', () => {
    const p: Possession = { ...bete(), nature: 'serviteur', ref: { id: BAT } } as Possession;
    expect(possessionCapacity(p, cat)).toBeUndefined();
  });

  it('véhicule : chargement du catalogue', () => {
    const p: Possession = { uid: 'pos-2', ownerId: 'hero-1', location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: CHARRETTE };
    expect(possessionCapacity(p, cat)).toBe(25);
  });

  it('navire : Contenance de la coque (MDG 54-58)', () => {
    const p: Possession = {
      uid: 'pos-3', ownerId: 'hero-1', location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'navire',
      vehicleId: BARGE, jauges: moralDeTest({ score: 0 }),
    };
    expect(possessionCapacity(p, cat)).toBe(300);
  });

  it('engin de siège : servi en poste, aucune capacité de port (#4143) → undefined', () => {
    expect(possessionCapacity(engin(), cat)).toBeUndefined();
  });
});

describe('possessionRideable — EDOC 043 l.22-26 (Incidents de monte)', () => {
  it('bête vivante, sans incident : montable', () => {
    expect(possessionRideable(bete(), cat)).toBe(true);
  });

  it('bête détruite : jamais montable', () => {
    expect(possessionRideable(bete({ destroyed: true }), cat)).toBe(false);
  });

  it('bête Inconsciente : non montable (LDB 16 l.113)', () => {
    expect(possessionRideable(bete({ corps: { conditions: [{ id: 'inconscient', value: 1 }] } }), cat)).toBe(false);
    expect(possessionRideable(bete({ corps: { conditions: [{ id: 'extenue', value: 1 }] } }), cat)).toBe(true);
  });

  it('un incident déclaré `preventsMount` rend la bête non montable', () => {
    expect(possessionRideable(bete({ mountInjuries: ['incident-benin', 'incident-bloquant'] as never[] }), cat)).toBe(false);
  });

  it('un incident sans `preventsMount` la laisse montable', () => {
    expect(possessionRideable(bete({ mountInjuries: ['incident-benin'] as never[] }), cat)).toBe(true);
  });

  it('un véhicule ne se « monte » pas (se conduit)', () => {
    const p: Possession = { uid: 'pos-2', ownerId: 'hero-1', location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: CHARRETTE };
    expect(possessionRideable(p, cat)).toBe(false);
  });
});

describe('possessionLabel — label d’instance sinon libellé du catalogue (doctrine id/label)', () => {
  it('label posé (« Marguerite ») prime sur tout', () => {
    expect(possessionLabel(bete({ label: 'Marguerite' }), cat)).toBe('Marguerite');
  });

  it('bête réf bestiaire sans label d’instance : libellé de la créature', () => {
    expect(possessionLabel(bete(), cat)).toBe('Bête de bât');
  });

  it('bête custom sans label d’instance : libellé du statbloc', () => {
    const p = bete({ ref: { custom: { type: 'statblock', label: 'Palefroi de Berthold', char: {} } } });
    expect(possessionLabel(p, cat)).toBe('Palefroi de Berthold');
  });

  it('véhicule sans label d’instance : libellé du catalogue', () => {
    const p: Possession = { uid: 'pos-2', ownerId: 'hero-1', location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: CHARRETTE };
    expect(possessionLabel(p, cat)).toBe('Charrette de test');
  });

  it('engin de siège sans label d’instance : libellé du catalogue des engins (#4143)', () => {
    expect(possessionLabel(engin(), cat)).toBe('Engin de test');
  });
});

describe('possessionTotalEnc — scénario-étalon TERRESTRE (§5, T1-c2, #616)', () => {
  const charrette: Possession = {
    uid: 'pos-charrette', ownerId: 'h1', location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ecurie') } },
    items: [{ uid: 'it-1', trappingId: 'lanterne', enc: 2 }] as unknown as Possession['items'],
    nature: 'vehicule', vehicleId: CHARRETTE,
    cargo: [{ uid: 'lot-1', cargoId: 'grain', enc: 15, basePriceGold: 3 }],
  };
  const muleChargee: Possession = {
    uid: 'pos-mule', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' },
    items: [{ uid: 'it-2', trappingId: 'sac-de-couchage', enc: 1 }] as unknown as Possession['items'],
    nature: 'bete', ref: { id: BAT },
    cargo: [{ uid: 'lot-2', cargoId: 'vin', enc: 4, basePriceGold: 8 }],
  };
  const registry = [charrette, muleChargee];

  it('charrette (au-lieu, rien d’embarqué) : enc propre (10, catalogue) + cargo (15) + items (2) = 27', () => {
    expect(possessionTotalEnc(charrette, registry, cat)).toBe(27);
  });

  it('mule chargée (avec-son-proprietaire, rien d’embarqué) : ownEnc bête (6, Taille Moyenne, MDG 54 l.27-35) + cargo (4) + items (1) = 11', () => {
    expect(possessionTotalEnc(muleChargee, registry, cat)).toBe(11);
  });

  it('récursion triviale : aucune embarquée sur ces deux porteurs terrestres → pas de double-compte', () => {
    const soloRegistry = [charrette]; // sans muleChargee dans le registre : même total, aucun enfant à sommer
    expect(possessionTotalEnc(charrette, soloRegistry, cat)).toBe(27);
  });
});

describe('possessionTotalEnc — Taille d’un statbloc CUSTOM à bord (MDG 54 l.27-35)', () => {
  /** Une bête à fiche d'auteur, seule, sans charge : son total est son poids propre. */
  const enc = (custom: Partial<CustomStatblock>): number => {
    const bete: Possession = {
      uid: 'pos-custom', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' }, items: [],
      nature: 'bete', ref: { custom: { type: 'statblock', label: 'Bête d’auteur', char: {}, ...custom } as CustomStatblock },
    };
    return possessionTotalEnc(bete, [bete], cat);
  };

  it('Trait Taille (Grande) → Enc d’une Grande créature', () => {
    expect(enc({ traits: [{ id: 'taille', arg: 'Grande' }] } as Partial<CustomStatblock>)).toBe(sizeShipboardEnc(catalogueDuProcessus()).grande);
  });

  it('Talent Petit → Enc d’une Petite créature', () => {
    expect(enc({ talents: [{ id: 'petit' }] } as Partial<CustomStatblock>)).toBe(sizeShipboardEnc(catalogueDuProcessus()).petite);
  });

  it('ni Trait ni Talent de Taille → Moyenne', () => {
    expect(enc({})).toBe(sizeShipboardEnc(catalogueDuProcessus()).moyenne);
  });

  it('un `size` explicite l’emporte sur le Trait', () => {
    expect(enc({ size: 'enorme', traits: [{ id: 'taille', arg: 'Petite' }] } as Partial<CustomStatblock>)).toBe(sizeShipboardEnc(catalogueDuProcessus()).enorme);
  });
});

describe('possessionLoadEnc — charge PORTÉE, EXCLUT le poids propre (#620 Lot 2, bug utilisateur : bête vide affichait son corps)', () => {
  const charrette: Possession = {
    uid: 'pos-charrette', ownerId: 'h1', location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ecurie') } },
    items: [{ uid: 'it-1', trappingId: 'lanterne', enc: 2 }] as unknown as Possession['items'],
    nature: 'vehicule', vehicleId: CHARRETTE,
    cargo: [{ uid: 'lot-3', cargoId: 'grain', enc: 15, basePriceGold: 3 }],
  };
  const muleChargee: Possession = {
    uid: 'pos-mule', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' },
    items: [{ uid: 'it-2', trappingId: 'sac-de-couchage', enc: 1 }] as unknown as Possession['items'],
    nature: 'bete', ref: { id: BAT },
    cargo: [{ uid: 'lot-4', cargoId: 'vin', enc: 4, basePriceGold: 8 }],
  };
  const registry = [charrette, muleChargee];

  it('charrette : cargo (15) + items (2) = 17, SANS les 10 Enc propres du catalogue', () => {
    expect(possessionLoadEnc(charrette, registry, cat)).toBe(17);
  });

  it('mule chargée : cargo (4) + items (1) = 5, SANS les 6 Enc propres (Taille Moyenne)', () => {
    expect(possessionLoadEnc(muleChargee, registry, cat)).toBe(5);
  });

  it('contrat : possessionTotalEnc = ownEnc + possessionLoadEnc (aucune 3e sommation parallèle)', () => {
    expect(possessionTotalEnc(charrette, registry, cat)).toBe(10 + possessionLoadEnc(charrette, registry, cat));
    expect(possessionTotalEnc(muleChargee, registry, cat)).toBe(6 + possessionLoadEnc(muleChargee, registry, cat));
  });

  it('bête VIDE (sans items/cargo) : charge portée = 0 — le corps ne compte PAS dans sa propre contenance de bât', () => {
    const muleVide = bete();
    expect(possessionLoadEnc(muleVide, [muleVide], cat)).toBe(0);
    expect(possessionTotalEnc(muleVide, [muleVide], cat)).toBe(6); // le total, lui, inclut bien le corps
  });

  it('embarquée sur un navire : le corps compte TOUJOURS dans la cale (embarkedEnc/possessionTotalEnc, INCHANGÉS)', () => {
    const navire: Possession = {
      uid: 'pos-navire', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' }, items: [],
      nature: 'navire', vehicleId: BARGE, jauges: moralDeTest({ score: 0 }),
    };
    const muleVideEmbarquee: Possession = { ...bete(), location: { kind: 'embarquee', hostUid: 'pos-navire' } };
    const fleetRegistry = [navire, muleVideEmbarquee];
    // La barge déclarée n'a pas d'`enc` propre (0) ; la mule VIDE embarquée pèse son CORPS (6) dans la cale.
    expect(possessionTotalEnc(navire, fleetRegistry, cat)).toBe(6);
  });
});

describe('objetsSurElle — ce qu’une bête a sur elle, et son chargement (#6267)', () => {
  const objet = (uid: string, champs: Partial<Possession['items'][number]> = {}) => ({ uid, enc: 1, equipped: false, ...champs }) as Possession['items'][number];
  const portee = bete({
    items: [
      objet('charge'), objet('selle', { equipped: true }), objet('griffe'), objet('nee', { possessionDeDepart: 'pos-1' }), objet('d-une-autre', { possessionDeDepart: 'pos-9' }),
      objet('sacoche', { equipped: true }), objet('dans-la-sacoche', { inside: 'sacoche' }), objet('ballot'), objet('dans-le-ballot', { inside: 'ballot' }),
    ],
    corps: { loadouts: [{ id: 'lo-1' }, { id: 'lo-2', secondaire: 'griffe' }] },
  }) as Possession & { nature: 'bete' };

  it('ce qu’elle porte, ce que tient un de ses sets, ce qui est né avec elle, et le contenu de leurs contenants', () => {
    expect(portee.uid, 'prémisse').toBe('pos-1');
    expect(objetsSurElle(portee, cat).map((i) => i.uid)).toEqual(['selle', 'griffe', 'nee', 'sacoche', 'dans-la-sacoche']);
  });

  it('un serviteur a tout son sac sur lui (#6536)', () => {
    const { uid, ownerId, location, items, ref } = portee;
    expect(objetsSurElle({ uid, ownerId, location, items, ref, nature: 'serviteur' }, cat)).toEqual(items);
  });

  it('ce qui est né avec elle ne compte pas dans sa charge, tout le reste si (MDG 54 l.37)', () => {
    const sansNee = { ...portee, items: portee.items.filter((i) => i.uid !== 'nee') };
    expect(possessionLoadEnc(portee, [portee], cat)).toBe(possessionLoadEnc(sansNee, [sansNee], cat));
    expect(possessionLoadEnc(portee, [portee], cat)).toBeGreaterThan(0);
  });
});

describe('canEmbark — bornes de chaîne par nature (§5)', () => {
  const navire: Possession = {
    uid: 'pos-navire', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' }, items: [],
    nature: 'navire', vehicleId: BARGE, jauges: moralDeTest({ score: 0 }),
  };
  const vehicule: Possession = {
    uid: 'pos-vehicule', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: CHARRETTE,
  };

  it('bête sur navire : oui', () => {
    expect(canEmbark(bete(), navire)).toBe(true);
  });

  it('véhicule sur navire : oui', () => {
    expect(canEmbark(vehicule, navire)).toBe(true);
  });

  it('engin de siège sur navire : non, il n’est pas une nature embarquable (#4143)', () => {
    expect(canEmbark(engin(), navire)).toBe(false);
  });

  it('navire sur navire : non', () => {
    const navire2: Possession = { ...navire, uid: 'pos-navire-2' };
    expect(canEmbark(navire, navire2)).toBe(false);
  });

  it('une possession ne s’embarque jamais sur elle-même', () => {
    expect(canEmbark(navire, navire)).toBe(false);
  });
});

describe('accepteUnCavalier — LDB 85 l.112 ; AA 67 l.9 ; arbitrages du 2026-11-23 (Taille #4804, Dressé (Monture) #4816)', () => {
  const cavalier = (size: SizeCategory, chevaucher?: { spec: string; advances: number }) => {
    const skills: SkillInstance[] = chevaucher ? [{ id: 'chevaucher', spec: chevaucher.spec, characteristic: 'agilite', advances: chevaucher.advances }] : [];
    return combattantDeTest({ size, skills });
  };
  const monture = (id: string, learnedTraits?: string[]) =>
    profilDeLaBete({ uid: `pos-${id}`, ownerId: 'h', nature: 'bete', ref: { id }, location: { kind: 'avec-son-proprietaire' }, items: [], learnedTraits }, cat);

  it('une bête sans Dressé (Monture) refuse tout cavalier ; inné ou appris, elle l’accepte', () => {
    expect(accepteUnCavalier(monture(BAT), cavalier('moyenne'), cat)).toBe(false);
    expect(accepteUnCavalier(monture(BAT, ['dresse-monture']), cavalier('moyenne'), cat)).toBe(true);
    expect(accepteUnCavalier(monture('monture-moyenne'), cavalier('moyenne'), cat)).toBe(true);
  });
  it('la Taille du cavalier est au plus celle de la monture', () => {
    expect(accepteUnCavalier(monture('bete-petite', ['dresse-monture']), cavalier('moyenne'), cat)).toBe(false);
    expect(accepteUnCavalier(monture('bete-petite', ['dresse-monture']), cavalier('petite'), cat)).toBe(true);
    expect(accepteUnCavalier(monture('monture-moyenne'), cavalier('grande'), cat)).toBe(false);
    expect(accepteUnCavalier(monture('monture-grande'), cavalier('grande'), cat)).toBe(true);
  });
  it('une monture léguée par son dompteur n’accepte que lui (AA 70 l.21)', () => {
    const leguee = { ...monture('monture-moyenne'), dompteurId: 'dompteur' };
    expect(accepteUnCavalier(leguee, { ...cavalier('moyenne'), id: 'heritier' }, cat)).toBe(false);
    expect(accepteUnCavalier(leguee, { ...cavalier('moyenne'), id: 'dompteur' }, cat)).toBe(true);
  });
  it('une monture à `competenceDuCavalier` exige cette Spécialisation de Chevaucher, pas une autre', () => {
    const exigeante = monture('monture-exigeante', ['dresse-monture']);
    expect(accepteUnCavalier(exigeante, cavalier('moyenne'), cat)).toBe(false);
    expect(accepteUnCavalier(exigeante, cavalier('moyenne', { spec: 'cheval', advances: 10 }), cat)).toBe(false);
    expect(accepteUnCavalier(exigeante, cavalier('moyenne', { spec: 'griffon', advances: 5 }), cat)).toBe(true);
  });
});
