/**
 * Gabarits de créature au spawn (MyEdO/game#6005) : preuves d'instance CRB 114 (Ungrakk's Brayherd, base Gor CRB 109 l.19)
 * et TT 03 l.345-359 (Night Goblin Chief, base TT 03 l.162-168), Traits retirés, dotations, quotas de sorts, refus. Options du Chef,
 * gabarits de Troll (Cragtooth, Grua Gribbleback, TT 10 l.299-335), options de monture (TT 03 l.343, l.537-565), gabarits
 * d'Ogre (TT 03 l.302-304 ; TT 09 l.38-52), sorts d'un gabarit qui les donne (TT 10 l.227) : MyEdO/game#6016.
 * Monture relevée (TNP 12-14), liche aux sorts par Domaine (TNP 08), armure du Chaos en option (WBM 14 l.5) : MyEdO/game#7495.
 * Les gabarits et les créatures sont des fixtures de ce livre, aux valeurs des tables du Source.
 */
import { describe, it, expect } from 'vitest';
import { spawnEnemy, statblockDeLaCreature } from './spawn';
import { ficheDEntite } from './sceneNpc';
import { catalogueDuBanc } from '../banc.testkit';
import { sourceServie } from '../edition/adresseDeProse';
import { choixDuChamp } from '../sceneEditLecture';
import { emptyNarratif } from './campaignNarratif';
import { emptyScene, type SceneEntity } from './scene';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { sceneEntitySchema } from '../../data/schemas/defs-scenes/scene';
import { armourPhysiqueAt } from '../../engine/armourBypass';
import { forceDuPorteur } from '../../engine/characteristics';
import { listesDeSorts, refusDesSortsChoisis } from '../../engine/sortsDuPnj';
import { choixOuvertsDuGabarit, choixParDefautDuGabarit, libelleDeLOption, quotasDesGabarits, refusDesGabarits } from '../../engine/gabaritsDeCreature';
import { porteurDuProfil } from '../../engine/trappingChoices';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { tableTotale } from '../../lib/tableTotale';
import { weaponFromTrait } from '../../engine/creatureEquip';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { CHAR_KEYS, type Combatant } from '../../engine/types';
import type { GabaritApplique } from '../../data/schemas/grammaire/gabaritDeCreature';
import { sourceDeLaGraine } from '../rollSeam';

const documents = livreDe(catalogueDuBanc());
const CRB = { book: 'core-rulebook-5e', page: 353 } as const;
const TT = { book: 'tribes-and-tribulations', page: 17 } as const;
const TNP = { book: 'night-parade', page: 10 } as const;
const MELEE = ['base', 'armes-d-hast', 'deux-mains', 'bagarre', 'cavalerie', 'escrime', 'fleau', 'parade'];
const deuxArmes = { pick: 2, of: MELEE.map((spec) => ({ id: 'corps-a-corps', spec })) };
const baseOuHast = { id: 'corps-a-corps', choix: ['base', 'armes-d-hast'] };
const g = (plus: number, ...emplacements: object[]) => ({ plus, emplacements });
const sk = (id: string, spec?: string) => (spec ? { id, spec } : { id });
const chars = (valeurs: readonly number[]) => tableTotale(CHAR_KEYS, (_k, i) => valeurs[i]);

const TROLL_SEUL = { seulement: ['troll-de-test'] };
/** TT 03 l.343, l.537-565 */
const monture = (id: string, pour: string[]) => ({ id, monture: { id: 'sanglier-de-guerre-de-test' }, pour, competences: [g(15, { id: 'chevaucher', choix: true })] });
/** TT 10 l.117-227, chaque table relevée colonne par colonne */
const GABARITS_DE_TROLL = [
  { id: 'riviere-de-test', label: 'Troll des rivières', source: TT, caracteristiques: chars([0, 0, 0, 0, 5, 0, 0, 0, 0, 0]),
    ajouteTraits: [{ id: 'amphibie' }, { id: 'perturbant' }, { id: 'vision-nocturne' }, { id: 'furtif' }, { id: 'limicole' }], exclusif: 'type-de-troll', ...TROLL_SEUL },
  { id: 'pierre-de-test', label: 'Troll de pierre', source: TT, caracteristiques: chars([0, 0, 0, 5, 0, 0, 0, 0, 0, 0]), competences: [g(10, sk('escalade'))],
    talents: [{ id: 'nomade' }, { id: 'bon-marcheur', spec: 'rocailleux' }],
    ajouteTraits: [{ id: 'armure', value: 3 }, { id: 'resistance-a-la-magie', value: 2 }, { id: 'vision-nocturne' }], exclusif: 'type-de-troll', ...TROLL_SEUL },
  { id: 'vieux-de-test', label: 'Vieux troll', source: TT, caracteristiques: chars([10, 0, 10, 10, -5, 0, 0, 0, 5, 0]), mouvement: -1,
    talents: [{ id: 'bon-marcheur', choix: true }], ajouteTraits: [{ id: 'vision-nocturne' }, { id: 'insensible-a-la-douleur' }, { id: 'taille', arg: 'enorme' }], ...TROLL_SEUL },
  { id: 'affame-de-test', label: 'Troll affamé', source: TT, caracteristiques: chars([10, 0, 0, 0, 10, 5, 0, -5, -10, 0]), mouvement: 1,
    ajouteTraits: [{ id: 'frenesie' }, { id: 'affame' }], ...TROLL_SEUL },
  { id: 'sorciere-de-test', label: 'Sorcière troll des rivières', source: TT, caracteristiques: chars([0, 0, 10, 10, 5, 0, 0, 30, 20, 0]),
    competences: [g(20, sk('focalisation', 'mort'), sk('langue', 'magick'))],
    talents: [{ id: 'harmonisation-aethyrique' }, { id: 'magie-des-arcanes', spec: 'mort' }, { id: 'baratiner' }, { id: 'diction-instinctive' }, { id: 'perception-de-la-magie' }, { id: 'seconde-vue' }, { id: 'mage-de-guerre' }],
    ajouteTraits: [{ id: 'souffle', value: 10, arg: 'poison' }, { id: 'taille', arg: 'enorme' }],
    sortsConnus: ['reperes', 'pas-leger', 'drain', 'feux-follets', 'terrifiant', 'protection', 'caresse-de-laniph', 'vortex-d-ames', 'vol-de-vie'],
    requiert: 'riviere-de-test', ...TROLL_SEUL },
  /** TT 10 l.147-153 */
  { id: 'chaos-de-test', label: 'Troll du Chaos', source: TT, caracteristiques: chars([10, 0, 5, 0, 5, 0, 0, 0, 10, 0]),
    ajouteTraits: [{ id: 'mutation', value: 2, alignement: 'khorne' }, { id: 'vomissement', confere: [{ id: 'vomi-corrupteur-de-test' }] }],
    exclusif: 'type-de-troll', ...TROLL_SEUL },
];

/** CRB 113 l.83-97, l.31-45, l.103-121 ; TT 03 l.365-375, l.413-425, l.453-465 */
const GABARITS = [
  { id: 'elite-de-test', label: 'Élite', source: CRB, caracteristiques: chars([15, 0, 15, 15, 15, 0, 0, 0, 15, 0].map((n) => n || undefined!)),
    competences: [g(15, sk('calme'), sk('esquive'), deuxArmes, sk('perception')), g(10, sk('intimidation')), g(5, sk('commandement'))],
    talents: [{ id: 'vigilance' }, { id: 'combat-instinctif' }, { id: 'determine' }] },
  { id: 'commandant-de-test', label: 'Commandant', source: CRB, caracteristiques: chars([20, 20, 20, 10, 20, 10, 0, 0, 20, 15].map((n) => n || undefined!)),
    competences: [g(20, sk('calme'), sk('esquive'), sk('intimidation'), sk('savoir', 'guerre'), deuxArmes, sk('perception')), g(30, sk('commandement'))] },
  { id: 'lanceur-de-test', label: 'Lanceur de sorts', source: CRB, caracteristiques: chars([0, 0, 0, 0, 10, 0, 0, 10, 10, 0].map((n) => n || undefined!)),
    competences: [g(10, { id: 'focalisation', choix: true }, sk('calme'), sk('esquive'), sk('intuition'), baseOuHast, sk('perception')), g(15, sk('langue', 'magick'))],
    talents: [{ pick: 1, of: [{ id: 'harmonisation-aethyrique' }, { id: 'diction-instinctive' }] }, { pick: 1, of: [{ id: 'magie-des-arcanes', choix: true }, { id: 'magie-du-chaos', choix: true }] }, { id: 'magie-mineure' }, { id: 'seconde-vue' }],
    sorts: { mineure: 3, domaine: 3 } },
  { id: 'soldat-de-test', label: 'Soldat', source: TT, caracteristiques: chars([5, 0, 5, 5, 10, 0, 0, 0, 5, 0].map((n) => n || undefined!)),
    competences: [g(10, sk('calme'), sk('esquive'), baseOuHast)], dotations: [{ id: 'arme-simple' }, { id: 'veste-de-cuir' }, { id: 'bouclier' }, { id: 'lance' }] },
  { id: 'chef-de-test', label: 'Chef', source: TT, caracteristiques: chars([25, 10, 15, 15, 25, 20, 0, 10, 25, 10].map((n) => n || undefined!)),
    competences: [g(15, sk('calme'), sk('esquive'), sk('intimidation'), sk('intuition'), sk('commandement'), deuxArmes), g(10, sk('savoir', 'guerre'), sk('perception'))],
    dotations: [{ id: 'arme-simple' }, { pick: 1, of: [{ id: 'chemise-de-mailles' }, { lot: [{ id: 'veste-de-cuir' }, { id: 'chemise-de-mailles' }] }, { id: 'plastron' }] }, { id: 'bouclier' }, { id: 'lance' }],
    options: [{ id: 'arc', dotations: [{ id: 'arc' }, { id: 'fleche', count: { fixed: 12 } }] }, { id: 'projectiles-arc', competences: [g(10, sk('projectiles', 'arc'))], requiert: 'arc' },
      monture('monture-de-test', ['gobelin-de-la-nuit-de-test']), monture('autre-monture-de-test', ['gobelin-de-la-nuit-de-test'])],
    exclut: ['troll-de-test'] },
  /** TT 03 l.457 : E +5, I +15, Dex +10, Int +15, FM +15 */
  { id: 'chaman-de-test', label: 'Chaman', source: TT, caracteristiques: chars([0, 0, 0, 5, 15, 0, 10, 15, 15, 0].map((n) => n || undefined!)),
    competences: [g(5, { id: 'focalisation', choix: true })], retireTraits: ['armure'], options: [monture('monture-de-test', ['gobelin-de-la-nuit-de-test'])],
    exclut: ['ogre-de-test'] },
  /** TT 09 l.48-50, Butcher : le Chaman (TT 03 l.457) aux bonus d'Intelligence et d'Endurance échangés, E +15, I +15, Dex +10, Int +5, FM +15 */
  { id: 'boucher-de-test', label: 'Boucher ogre', source: TT, caracteristiques: chars([0, 0, 0, 15, 15, 0, 10, 5, 15, 0].map((n) => n || undefined!)),
    competences: [g(5, { id: 'focalisation', choix: true })], retireTraits: ['armure'], seulement: ['ogre-de-test'] },
  /** TOS 17 l.93-119, CCF 06 l.5-17 : une option qui donne un Talent, une variante qui republie Caractéristiques et options */
  { id: 'chevalier-de-test', label: 'Chevalier', source: TT, caracteristiques: { force: 10, endurance: 10 }, talents: [{ id: 'vigilance' }],
    options: [{ id: 'cavalier', talents: [{ id: 'acrobaties-equestres' }] }],
    variants: [{ when: { coeur: '5e' }, source: CRB, caracteristiques: { force: 20 }, options: [{ id: 'fantassin', talents: [{ id: 'endurci' }] }] }] },
  ...GABARITS_DE_TROLL,
  /** TNP 14 l.11-15 ; TNP 12 l.7 */
  { id: 'monture-relevee-de-test', label: 'Monture relevée', source: TNP, caracteristiques: chars([0, 0, 0, 0, -25, -20, 0, 0, 0, 0]), caracteristiquesFixees: { intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
    moitie: { caracteristiques: ['capacite-de-combat'], traits: ['vol'] }, mouvement: -1, ajouteTraits: [{ id: 'peur', value: 2 }], options: [{ id: 'territorial', ajouteTraits: [{ id: 'territorial' }] }],
    admet: { traits: ['dresse-monture'], tailleMax: 'grande' } },
  /** TNP 08 l.13-19 */
  { id: 'liche-de-test', label: 'Liche', source: TNP, caracteristiques: chars([20, 20, 0, 20, 30, 0, 10, 65, 70, 20]),
    talents: [{ id: 'magie-des-arcanes', spec: 'mort' }, { id: 'magie-des-arcanes', spec: 'necromancie' }, { id: 'magie-mineure' }],
    sorts: { mineure: 4, domaine: 8, parDomaine: [{ domaine: { id: 'necromancie' }, nombre: 3 }] } },
  /** TNP 07 l.13-19 */
  { id: 'liche-mineure-de-test', label: 'Liche mineure', source: TNP, caracteristiques: chars([10, 20, 0, 10, 15, 0, 0, 40, 45, 10]),
    talents: [{ id: 'magie-des-arcanes' }, { id: 'magie-des-arcanes', spec: 'necromancie' }, { id: 'magie-mineure' }],
    sorts: { mineure: 3, domaine: 2, parDomaine: [{ domaine: { id: 'necromancie' }, nombre: 1 }] } },
  /** TNP 09 l.11 ; TNP 10 l.11 */
  { id: 'revenant-de-test', label: 'Revenant', source: TNP, caracteristiques: chars([15, 10, 10, 15, 10, 0, 0, 10, 10, 10]) },
  { id: 'champion-revenant-de-test', label: 'Champion revenant', source: TNP, caracteristiques: chars([30, 20, 20, 25, 20, 0, 0, 30, 40, 30]) },
  { id: 'refabrique-de-test', label: 'Monture squelettique', source: TNP, caracteristiques: {}, ajouteTraits: [{ id: 'fabrique' }] },
  { id: 'liche-sans-fabrique-de-test', label: 'Liche', source: TNP, caracteristiques: chars([10, 20, 0, 10, 15, 0, 0, 40, 45, 10]), retireTraits: ['fabrique'] },
  /** WBM 14 l.5 */
  { id: 'sorcier-de-test', label: 'Sorcier', source: TNP, caracteristiques: {}, retireTraits: ['armure'], options: [{ id: 'armure-du-chaos', ajouteTraits: [{ id: 'armure', value: 5, matiere: 'chaos' }] }] },
].map((e) => ({ type: 'creatureTemplates', ...e, caracteristiques: Object.fromEntries(Object.entries(e.caracteristiques).filter(([, n]) => n !== undefined && n !== 0)) }));

const creature = (id: string, profil: readonly number[], M: number, B: number, extra: object) => ({
  id, type: 'creatures', label: id, title: null, folder: null, char: { M, ...chars(profil), B }, appearance: { species: 'humain' },
  optionals: [], talents: [], trappings: [], spells: [], source: { book: 'livre-de-base', page: 1 }, ...extra,
});
/** CRB 109 l.19-39 */
const GOR = creature('gor-de-test', [35, 30, 35, 40, 30, 35, 20, 20, 30, 10], 5, 14, {
  traits: [{ id: 'arme', value: 7 }, { id: 'cornes', value: 7 }],
  skills: [{ id: 'corps-a-corps', spec: 'base', value: 45 }, { id: 'perception', value: 35 }],
});
/** TT 03 l.162-168 */
const GOBELIN = creature('gobelin-de-la-nuit-de-test', [25, 35, 30, 30, 30, 35, 30, 25, 18, 20], 4, 10, {
  traits: [{ id: 'armure', value: 1 }, { id: 'arme', value: 7 }], skills: [],
});
/** TT 03 l.326-332 (Basic Common Troll) */
const TROLL = creature('troll-de-test', [30, 15, 55, 45, 10, 15, 15, 10, 20, 5], 6, 30, {
  // Vomit : LDB 85 l.443
  traits: [{ id: 'armure', value: 2 }, { id: 'morsure', value: 8 }, { id: 'taille', arg: 'grande' }, { id: 'arme', value: 9 }, { id: 'vomissement', value: 8 }], skills: [],
});
/** Un mutant à la Mutation imprimée sans alignement. LDB 85 l.245 */
const MUTANT = creature('mutant-de-test', [30, 30, 30, 30, 30, 30, 30, 30, 30, 30], 4, 12, { traits: [{ id: 'mutation' }], skills: [] });

/** TT 03 l.306-312 (Basic Ogre) */
const OGRE = creature('ogre-de-test', [30, 20, 45, 45, 20, 25, 20, 20, 30, 20], 6, 30, {
  traits: [{ id: 'armure', value: 1 }, { id: 'taille', arg: 'grande' }, { id: 'arme', value: 8 }], skills: [],
});
/** TT 03 l.567-573 (War Boar) */
const SANGLIER_DE_GUERRE = creature('sanglier-de-guerre-de-test', [45, 0, 33, 35, 33, 35, 0, 10, 35, 10], 7, 24, {
  traits: [{ id: 'armure', value: 1 }, { id: 'bestial' }, { id: 'taille', arg: 'grande' }, { id: 'arme', value: 6 }], skills: [],
});

const SANGLIER_CUIRASSE = { ...SANGLIER_DE_GUERRE, id: 'sanglier-cuirasse-de-test', traits: [{ id: 'armure', value: 6, matiere: 'metal' }] };
/** LDB 82, p.329-330 : B 12 au Bonus de Force du Fabriqué (LDB 85 l.142) */
const SQUELETTE = creature('squelette-de-test', [25, 25, 30, 30, 20, 20, 25, 0, 0, 0], 4, 12, { traits: [{ id: 'arme', value: 7 }, { id: 'fabrique' }], skills: [] });
const ZOMBIE = creature('zombie-de-test', [15, 0, 30, 30, 5, 10, 15, 0, 0, 0], 4, 12, { traits: [{ id: 'arme', value: 7 }, { id: 'fabrique' }], skills: [] });
const ZOMBIE_MONTE = { ...ZOMBIE, id: 'zombie-monte-de-test', optionals: [{ id: 'dresse-monture' }] };
const griffon = (id: string, taille: string, optionals: object[]) => creature(id, [45, 0, 50, 45, 40, 45, 0, 15, 35, 15], 6, 40, {
  traits: [{ id: 'arme', value: 9 }, { id: 'taille', arg: taille }, { id: 'vol', value: 75 }], optionals, skills: [],
});
const DEMI_GRIFFON = griffon('demi-griffon-de-test', 'grande', [{ id: 'dresse-monture' }]);
const DEMI_GRIFFON_REDOUTE = { ...DEMI_GRIFFON, id: 'demi-griffon-redoute-de-test', traits: [{ id: 'arme', value: 9 }, { id: 'taille', arg: 'grande' }, { id: 'peur', value: 3 }] };
const GRAND_GRIFFON = griffon('grand-griffon-de-test', 'enorme', [{ id: 'dresse-monture' }]);
const GRIFFON_SAUVAGE = griffon('griffon-sauvage-de-test', 'grande', []);

/** Un Tableau des Corruptions physiques par table que la règle `corruption-tables-edoc` désigne, chacun d'une seule
 *  mutation qui le signe. EDOC 12 l.63 */
const MUTATION_DU_TABLEAU = { physique: 'mutation-du-livre-de-base-de-test', 'edoc-phys-khorne': 'mutation-de-khorne-de-test', 'edoc-phys-nurgle': 'mutation-de-nurgle-de-test' } as const;
const TABLEAUX_DE_TEST = Object.entries(MUTATION_DU_TABLEAU).map(([id, mutation]) => ({
  id, type: 'mutationTables', label: id, die: { n: 1, sides: 100 }, entries: [{ id: mutation, min: 1, max: 100 }],
}));
const MUTATIONS_DE_TEST = Object.values(MUTATION_DU_TABLEAU).map((id) => ({ id, type: 'mutations', label: id, kind: 'physique', desc: '' }));

const livre = {
  ...documents,
  'creatureTemplates.json': GABARITS as never,
  'creatures.json': [...(documents['creatures.json'] ?? []), GOR, GOBELIN, TROLL, OGRE, SANGLIER_DE_GUERRE, SANGLIER_CUIRASSE, MUTANT, SQUELETTE, ZOMBIE, ZOMBIE_MONTE, DEMI_GRIFFON, DEMI_GRIFFON_REDOUTE, GRAND_GRIFFON, GRIFFON_SAUVAGE] as never,
  /** TT 10 l.153 */
  'traits.json': [...(documents['traits.json'] ?? []), { id: 'vomi-corrupteur-de-test', type: 'traits', label: 'Vomi corrupteur', source: TT }] as never,
  'mutationTables.json': [...(documents['mutationTables.json'] ?? []).filter((t) => !(t.id in MUTATION_DU_TABLEAU)), ...TABLEAUX_DE_TEST] as never,
  'mutations.json': [...(documents['mutations.json'] ?? []), ...MUTATIONS_DE_TEST] as never,
};
const cat = catalogueDeTest(livre);

/** Les gabarits de fixture `gabarits`, au type de l'entité (ids hors de l'union générée). */
const fixtures = (gabarits: readonly { id: string; choix?: object }[]): GabaritApplique[] => gabarits as never;
const spawn = (ref: string, gabarits: readonly { id: string; choix?: object }[]) => spawnEnemy({ ref, gabarits: fixtures(gabarits) }, `${ref}-1`, undefined, sourceDeLaGraine, undefined, cat);
const profil = (c: Combatant) => CHAR_KEYS.map((k) => c.characteristics[k]);
const valeur = (c: Combatant, id: string, spec?: string) => {
  const s = c.skills.find((x) => x.id === id && (x.spec ?? undefined) === spec)!;
  return c.characteristics[s.characteristic] + s.advances;
};
const indice = (c: Combatant, trait: string) => effectiveWeaponDamage(weaponFromTrait(c.traits!.find((t) => t.id === trait)!, undefined, undefined, cat)!, forceDuPorteur(c, cat), cat);
/** Les chemins des fautes de l'entité de scène de créature `ref` aux gabarits `gabarits`. */
const refusDeLEntite = (ref: string, gabarits: object[]): string[] => {
  const r = parserSousCatalogue(sceneEntitySchema, { id: 'e', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: ref }, combat: { gabarits } }, cat);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};
const ARMES_SKRAKK = { competences: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'corps-a-corps', spec: 'deux-mains' }] };

describe('gabarit de créature — preuve d’instance CRB 114 (Ungrakk’s Brayherd)', () => {
  it('Gor + Élite = Skrakk (CRB 114 l.15, l.21, l.37)', () => {
    const c = spawn(GOR.id, [{ id: 'elite-de-test', choix: ARMES_SKRAKK }]);
    expect(profil(c)).toEqual([50, 30, 50, 55, 45, 35, 20, 20, 45, 10]);
    expect(c.wounds.max).toBe(19);
    expect(['calme', 'esquive', 'intimidation', 'commandement', 'perception'].map((id) => valeur(c, id))).toEqual([60, 50, 60, 15, 60]);
    expect([valeur(c, 'corps-a-corps', 'base'), valeur(c, 'corps-a-corps', 'deux-mains')]).toEqual([65, 65]);
    expect(indice(c, 'cornes')).toBe(9);
  });

  it('Gor + Commandant = Ungrakk (CRB 114 l.59, l.63-65, l.81), au Commandement près : 55 = Soc 25 + 30, le livre imprime 50', () => {
    const c = spawn(GOR.id, [{ id: 'commandant-de-test', choix: { competences: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'corps-a-corps', spec: 'deux-mains' }] } }]);
    expect(profil(c)).toEqual([55, 50, 55, 50, 50, 45, 20, 20, 50, 25]);
    expect(c.wounds.max).toBe(20);
    expect(['calme', 'esquive', 'intimidation', 'perception'].map((id) => valeur(c, id))).toEqual([70, 65, 75, 70]);
    expect([valeur(c, 'savoir', 'guerre'), valeur(c, 'corps-a-corps', 'base'), valeur(c, 'commandement')]).toEqual([40, 75, 55]);
    expect([indice(c, 'arme'), indice(c, 'cornes')]).toEqual([9, 9]);
  });

  it('Gor + Lanceur de sorts = Swilegrakk (CRB 114 l.113, l.117-119, l.133)', () => {
    const c = spawn(GOR.id, [{ id: 'lanceur-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }, { id: 'corps-a-corps', spec: 'base' }], talents: [{ id: 'diction-instinctive' }, { id: 'magie-des-arcanes', spec: 'bete' }] } }]);
    expect(profil(c)).toEqual([35, 30, 35, 40, 40, 35, 20, 30, 40, 10]);
    expect(c.wounds.max).toBe(15);
    expect([valeur(c, 'focalisation', 'bete'), valeur(c, 'calme'), valeur(c, 'esquive'), valeur(c, 'intuition'), valeur(c, 'langue', 'magick'), valeur(c, 'corps-a-corps', 'base'), valeur(c, 'perception')])
      .toEqual([50, 50, 45, 50, 45, 45, 50]);
    expect(c.talents.map((t) => t.talentId)).toEqual(expect.arrayContaining(['diction-instinctive', 'magie-des-arcanes', 'magie-mineure', 'seconde-vue']));
    expect(indice(c, 'cornes')).toBe(7);
  });

  it('le gabarit fixe les quotas de Magie mineure et du Domaine (CRB 113 l.119)', () => {
    const gabarits = [{ id: 'lanceur-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }, { id: 'corps-a-corps', spec: 'base' }], talents: [{ id: 'harmonisation-aethyrique' }, { id: 'magie-des-arcanes', spec: 'bete' }] } }];
    const c = spawn(GOR.id, gabarits);
    expect(listesDeSorts(c, cat, quotasDesGabarits(fixtures(gabarits), cat)).map((l) => l.quota)).toEqual([3, 3]);
    expect(listesDeSorts(c, cat).map((l) => l.quota)).toEqual([undefined, 4]);
    expect(c.spells).toHaveLength(6);
  });
});

describe('gabarit de créature — preuve d’instance TT 03 l.345-359 (Night Goblin Chief)', () => {
  it('Gobelin de la Nuit + Chef, aux écarts de l’exemple près : FM +25 (exemple +15), Corps à corps +15 (exemple +20)', () => {
    const c = spawnEnemy({
      ref: GOBELIN.id, gabarits: fixtures([{ id: 'chef-de-test', choix: { competences: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'corps-a-corps', spec: 'armes-d-hast' }], dotations: { [adresseDeCreation.dotation([1])]: 1 } } }]),
    }, 'n1', undefined, sourceDeLaGraine, undefined, cat);
    expect(profil(c)).toEqual([50, 45, 45, 45, 55, 55, 30, 35, 43, 30]);
    expect(c.wounds.max).toBe(16);
    expect(['esquive', 'intimidation', 'intuition', 'commandement', 'perception'].map((id) => valeur(c, id))).toEqual([70, 60, 70, 45, 65]);
    expect([valeur(c, 'savoir', 'guerre'), valeur(c, 'calme'), valeur(c, 'corps-a-corps', 'base')]).toEqual([45, 58, 65]);
    expect([armourPhysiqueAt(c, 'corps', cat), armourPhysiqueAt(c, 'jambeG', cat)]).toEqual([3, 1]);
  });
});

describe('gabarit de créature — Traits, dotations, refus', () => {
  it('Gobelin de la Nuit + Chaman : E +5, I +15, Dex +10, Int +15, FM +15 (TT 03 l.457), et le Trait Armure retiré (TT 03 l.485-487)', () => {
    const c = spawn(GOBELIN.id, [{ id: 'chaman-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }] } }]);
    expect(profil(c)).toEqual([25, 35, 30, 30 + 5, 30 + 15, 35, 30 + 10, 25 + 15, 18 + 15, 20]);
    expect(c.traits!.map((t) => t.id)).toEqual(['arme']);
  });

  it('une armure dotée remplace le Trait Armure là où elle couvre, sans double compte (LDB 85 l.39 ; #7798)', () => {
    const c = spawn(GOBELIN.id, [{ id: 'soldat-de-test', choix: { competences: [{ id: 'corps-a-corps', spec: 'base' }] } }]);
    expect([armourPhysiqueAt(c, 'corps', cat), armourPhysiqueAt(c, 'jambeG', cat)]).toEqual([1, 1]);
    expect((c.items ?? []).map((o) => o.trappingId)).toEqual(expect.arrayContaining(['arme-simple', 'veste-de-cuir', 'bouclier', 'lance']));
  });

  it('deux gabarits se cumulent ; une Compétence garde ses avances au-dessus du bonus suivant', () => {
    const c = spawn(GOR.id, [{ id: 'commandant-de-test', choix: ARMES_SKRAKK }, { id: 'elite-de-test', choix: ARMES_SKRAKK }]);
    expect([c.characteristics['capacite-de-combat'], c.characteristics.initiative]).toEqual([70, 65]);
    expect([valeur(c, 'corps-a-corps', 'base'), valeur(c, 'perception'), valeur(c, 'intimidation')]).toEqual([70 + 20, 65 + 20, 70 + 20]);
  });

  it('l’entité refuse un emplacement à choix non désigné et une créature que le gabarit exclut (TT 03 l.324)', () => {
    const refus = refusDeLEntite;
    expect(refus(GOR.id, [{ id: 'elite-de-test', choix: ARMES_SKRAKK }])).toEqual([]);
    expect(refus(GOR.id, [{ id: 'elite-de-test' }])).toEqual(['combat.gabarits']);
    expect(refus(GOBELIN.id, [{ id: 'chef-de-test', choix: { competences: ARMES_SKRAKK.competences } }])).toEqual(['combat.gabarits']);
    expect(refus(TROLL.id, [{ id: 'chef-de-test', choix: { competences: ARMES_SKRAKK.competences, dotations: { [adresseDeCreation.dotation([1])]: 0 } } }])).toEqual(['combat.gabarits']);
    const lanceur = (talents: object[]) => [{ id: 'lanceur-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }, { id: 'corps-a-corps', spec: 'base' }], talents } }];
    expect(refus(GOR.id, lanceur([{ id: 'diction-instinctive' }, { id: 'magie-des-arcanes', spec: 'bete' }]))).toEqual([]);
    expect(refus(GOR.id, lanceur([{ id: 'diction-instinctive', spec: 'bete' }, { id: 'magie-des-arcanes', spec: 'bete' }]))).toContain('combat.gabarits');
    expect(() => spawn(GOR.id, [{ id: 'elite-de-test' }])).toThrow(/2 à retenir parmi/);
  });
});

describe('gabarit de créature — options (TT 03 l.425, Chief « Options »)', () => {
  const ARMES = { competences: ARMES_SKRAKK.competences, dotations: { [adresseDeCreation.dotation([1])]: 0 } };
  it('l’option prise ajoute sa dotation et la Compétence qui la requiert ; non prise, rien', () => {
    const avec = spawn(GOBELIN.id, [{ id: 'chef-de-test', choix: { ...ARMES, options: ['arc', 'projectiles-arc'] } }]);
    expect((avec.items ?? []).filter((o) => o.trappingId === 'arc' || o.trappingId === 'fleche').map((o) => o.trappingId)).toEqual(['arc', 'fleche']);
    expect(valeur(avec, 'projectiles', 'arc')).toBe(35 + 10 + 10);
    const sans = spawn(GOBELIN.id, [{ id: 'chef-de-test', choix: ARMES }]);
    expect((sans.items ?? []).some((o) => o.trappingId === 'arc')).toBe(false);
    expect(sans.skills.some((x) => x.id === 'projectiles')).toBe(false);
  });

  it('refuse une option inconnue, et une option sans celle qu’elle requiert', () => {
    const refus = (options: string[]) => refusDeLEntite(GOBELIN.id, [{ id: 'chef-de-test', choix: { ...ARMES, options } }]);
    expect(refus(['arc'])).toEqual([]);
    expect(refus(['projectiles-arc'])).toEqual(['combat.gabarits']);
    expect(refus(['arbalete'])).toEqual(['combat.gabarits']);
  });
});

describe('gabarit de créature — monture (TT 03 l.343, l.537-565)', () => {
  const ARMES = { competences: [...ARMES_SKRAKK.competences, { id: 'chevaucher', spec: 'sanglier' }], dotations: { [adresseDeCreation.dotation([1])]: 0 } };
  const CHAMAN = { id: 'chaman-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }, { id: 'chevaucher', spec: 'sanglier' }], options: ['monture-de-test'] } };

  it('l’option de monture prise donne Chevaucher (au choix) +15', () => {
    const c = spawn(GOBELIN.id, [{ id: 'chef-de-test', choix: { ...ARMES, options: ['monture-de-test'] } }]);
    expect(valeur(c, 'chevaucher', 'sanglier')).toBe(35 + 20 + 15);
  });

  it('refuse une option de monture que la créature de base ne prend pas', () => {
    expect(refusDeLEntite(GOBELIN.id, [{ id: 'chef-de-test', choix: { ...ARMES, options: ['monture-de-test'] } }])).toEqual([]);
    expect(refusDeLEntite(GOR.id, [{ id: 'chef-de-test', choix: { ...ARMES, options: ['monture-de-test'] } }])).toEqual(['combat.gabarits']);
  });

  it('refuse une seconde monture, sur le même gabarit ou sur un autre', () => {
    expect(refusDeLEntite(GOBELIN.id, [{ id: 'chef-de-test', choix: { ...ARMES, options: ['monture-de-test', 'autre-monture-de-test'] } }])).toEqual(['combat.gabarits']);
    expect(refusDeLEntite(GOBELIN.id, [{ id: 'chef-de-test', choix: { ...ARMES, options: ['monture-de-test'] } }, CHAMAN])).toEqual(['combat.gabarits']);
    expect(refusDeLEntite(GOBELIN.id, [{ id: 'chef-de-test', choix: ARMES }, CHAMAN])).toEqual([]);
  });
});

describe('gabarits d’Ogre (TT 03 l.302-304 ; TT 09 l.38-52)', () => {
  it('Ogre + Boucher : le Chaman aux bonus d’Intelligence et d’Endurance échangés (TT 09 l.50)', () => {
    const c = spawn(OGRE.id, [{ id: 'boucher-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }] } }]);
    expect(profil(c)).toEqual([30, 20, 45, 45 + 15, 20 + 15, 25, 20 + 10, 20 + 5, 30 + 15, 20]);
  });

  it('refuse un gabarit d’Ogre hors de l’Ogre, et un gabarit qui exclut l’Ogre', () => {
    const boucher = [{ id: 'boucher-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }] } }];
    expect(refusDeLEntite(OGRE.id, boucher)).toEqual([]);
    expect(refusDeLEntite(GOBELIN.id, boucher)).toEqual(['combat.gabarits']);
    expect(refusDeLEntite(OGRE.id, [{ id: 'chaman-de-test', choix: { competences: [{ id: 'focalisation', spec: 'bete' }] } }])).toEqual(['combat.gabarits']);
  });
});

describe('gabarits de Troll (TT 10 l.95-227)', () => {
  it('Troll + Troll de pierre + Vieux troll = Cragtooth (TT 10 l.299-309), à l’Int près : 10, le livre imprime 15, et à l’Armure près : 3, le livre imprime 2', () => {
    const c = spawn(TROLL.id, [{ id: 'pierre-de-test' }, { id: 'vieux-de-test', choix: { talents: [{ id: 'bon-marcheur', spec: 'rocailleux' }] } }]);
    expect(profil(c)).toEqual([40, 15, 65, 60, 5, 15, 15, 10, 25, 5]);
    expect(c.movement).toBe(5);
    expect(c.size).toBe('enorme');
    expect(c.wounds.max).toBe(80);
    expect(valeur(c, 'escalade')).toBe(75);
    expect([indice(c, 'arme'), indice(c, 'morsure')]).toEqual([10, 9]);
    expect(c.traits!.filter((t) => t.id === 'armure' || t.id === 'taille').map((t) => [t.id, t.value ?? t.arg])).toEqual([['armure', 3], ['taille', 'enorme']]);
    expect(c.traits!.map((t) => t.id)).toEqual(expect.arrayContaining(['resistance-a-la-magie', 'vision-nocturne', 'insensible-a-la-douleur']));
    expect(c.talents.map((t) => t.talentId).sort()).toEqual(['bon-marcheur', 'nomade']);
  });

  it('Troll + Troll des rivières + Sorcière = Grua Gribbleback (TT 10 l.319-335)', () => {
    const c = spawn(TROLL.id, [{ id: 'riviere-de-test' }, { id: 'sorciere-de-test' }]);
    expect(profil(c)).toEqual([30, 15, 65, 55, 20, 15, 15, 40, 40, 5]);
    expect(c.movement).toBe(6);
    expect(c.wounds.max).toBe(80);
    expect([valeur(c, 'focalisation', 'mort'), valeur(c, 'langue', 'magick')]).toEqual([60, 60]);
    expect(c.traits!.map((t) => t.id)).toEqual(expect.arrayContaining(['amphibie', 'perturbant', 'vision-nocturne', 'furtif', 'limicole', 'souffle']));
    expect(c.spells).toEqual(['reperes', 'pas-leger', 'drain', 'feux-follets', 'terrifiant', 'protection', 'caresse-de-laniph', 'vortex-d-ames', 'vol-de-vie']);
  });

  it('refuse les sorts que l’auteur choisit en plus d’un gabarit qui donne les siens (TT 10 l.227)', () => {
    const gabarits = [{ id: 'riviere-de-test' }, { id: 'sorciere-de-test' }];
    const c = spawn(TROLL.id, gabarits);
    expect(refusDesSortsChoisis(c, ['choc'], cat, fixtures(gabarits))).toEqual({ motif: 'sortsDuGabarit' });
    expect(refusDesSortsChoisis(c, ['choc'], cat, fixtures([{ id: 'riviere-de-test' }]))).not.toEqual({ motif: 'sortsDuGabarit' });
  });

  it('un bonus négatif et le Mouvement se cumulent (Troll affamé)', () => {
    const c = spawn(TROLL.id, [{ id: 'affame-de-test' }]);
    expect(profil(c)).toEqual([40, 15, 55, 45, 20, 20, 15, 5, 10, 5]);
    expect(c.movement).toBe(7);
  });

  it('refuse un deuxième gabarit de type, la Sorcière sans le Troll des rivières avant elle, un gabarit de Troll hors du Troll', () => {
    expect(refusDeLEntite(TROLL.id, [{ id: 'riviere-de-test' }, { id: 'sorciere-de-test' }])).toEqual([]);
    expect(refusDeLEntite(TROLL.id, [{ id: 'riviere-de-test' }, { id: 'pierre-de-test' }])).toEqual(['combat.gabarits']);
    expect(refusDeLEntite(TROLL.id, [{ id: 'sorciere-de-test' }, { id: 'riviere-de-test' }])).toEqual(['combat.gabarits']);
    expect(refusDeLEntite(GOR.id, [{ id: 'affame-de-test' }])).toEqual(['combat.gabarits']);
  });
});


describe('gabarit de créature — option à Talents et variante de cœur (TOS 17 l.93-119 ; CCF 06)', () => {
  const chevalier = (options: string[], sous: typeof cat) => spawnEnemy({ ref: GOR.id, gabarits: fixtures([{ id: 'chevalier-de-test', choix: { options } }]) }, 'gor-1', undefined, sourceDeLaGraine, undefined, sous);
  const relever = (c: Combatant) => [c.characteristics.force, c.characteristics.endurance, c.talents.map((t) => t.talentId)];

  it('le Talent de l’option naît avec elle, et seulement prise', () => {
    expect(relever(chevalier([], cat))).toEqual([45, 50, ['vigilance']]);
    expect(relever(chevalier(['cavalier'], cat))).toEqual([45, 50, ['vigilance', 'acrobaties-equestres']]);
    expect(libelleDeLOption(entreeDe('creatureTemplates', 'chevalier-de-test', cat)!.options![0], cat)).toBe('Acrobaties équestres');
  });

  it('au cœur 5e, la variante republie ses Caractéristiques et ses options, et garde les Talents de l’entrée', () => {
    const cinquieme = catalogueDeTest({ ...livre, coeur: '5e' } as never);
    expect(relever(chevalier(['fantassin'], cinquieme))).toEqual([55, 40, ['vigilance', 'endurci']]);
    expect(() => chevalier(['cavalier'], cinquieme)).toThrow(/cavalier/);
  });
});

describe('gabarit du Troll du Chaos — Bénédiction des Dieux sombres (TT 10 l.153)', () => {
  const CHAOS = fixtures([{ id: 'chaos-de-test' }]);
  /** Le Troll sous ce gabarit, au catalogue `sous`, par le chemin de la créature et par celui du statbloc. */
  const lesDeuxChemins = (sous: typeof cat) => [
    spawnEnemy({ ref: TROLL.id, gabarits: CHAOS }, 'troll-1', undefined, sourceDeLaGraine, undefined, sous),
    spawnEnemy({ statblock: statblockDeLaCreature(TROLL as never, 'troll-2', sourceDeLaGraine, sous), gabarits: CHAOS }, 'troll-2', undefined, sourceDeLaGraine, undefined, sous),
  ];
  const mutationsDesDeuxChemins = (sous: typeof cat) => lesDeuxChemins(sous).map((c) => (c.mutations ?? []).map((m) => m.id));
  const sousLaRegle = (mode: string) => catalogueDeTest({ ...livre, regles: { 'corruption-tables-edoc': mode } });

  it('deux Corruptions physiques, tirées au Tableau du Livre de base sans règle (LDB 19)', () => {
    const t = MUTATION_DU_TABLEAU.physique;
    expect(mutationsDesDeuxChemins(cat)).toEqual([[t, t], [t, t]]);
  });

  it('sous `corruption-tables-edoc` à Khorne, à la colonne de Khorne (EDOC 12 l.63)', () => {
    const t = MUTATION_DU_TABLEAU['edoc-phys-khorne'];
    expect(mutationsDesDeuxChemins(sousLaRegle('khorne'))).toEqual([[t, t], [t, t]]);
  });

  it('sous `corruption-tables-edoc` à une autre Puissance, à la colonne de l’alignement du Trait (EDOC 12 l.58)', () => {
    const t = MUTATION_DU_TABLEAU['edoc-phys-khorne'];
    expect(mutationsDesDeuxChemins(sousLaRegle('nurgle'))).toEqual([[t, t], [t, t]]);
  });

  it('une Mutation sans alignement tire au Tableau du Livre de base, quelle que soit la règle (EDOC 12 l.58)', () => {
    const sous = sousLaRegle('nurgle');
    const mutant = spawnEnemy({ ref: MUTANT.id }, 'mutant-1', undefined, sourceDeLaGraine, undefined, sous);
    expect((mutant.mutations ?? []).map((m) => m.id)).toEqual([MUTATION_DU_TABLEAU.physique]);
  });

  it('le Vomissement que le gabarit pose garde l’Indice imprimé et y ajoute le Trait conféré (TT 10 l.153 ; LDB 85 l.443)', () => {
    for (const c of lesDeuxChemins(cat)) {
      const vomi = c.traits!.filter((t) => t.id === 'vomissement');
      expect(vomi.map((t) => [t.value, t.confere?.map((x) => x.id)])).toEqual([[8, ['vomi-corrupteur-de-test']]]);
    }
  });
});

describe('gabarit de monture morte-vivante (TNP 12 l.7 ; TNP 14 l.5-15)', () => {
  const RELEVEE = [{ id: 'monture-relevee-de-test' }];
  it('réduit de moitié la CC et l’Indice de Vol, à l’inférieur, et met Int, FM et Soc à 0', () => {
    const c = spawn(DEMI_GRIFFON.id, RELEVEE);
    expect(profil(c)).toEqual([22, 0, 50, 45, 15, 25, 0, 0, 0, 0]);
    expect(c.movement).toBe(5);
    expect(profil(spawn(ZOMBIE_MONTE.id, RELEVEE))).toEqual([7, 0, 30, 30, 0, 0, 15, 0, 0, 0]);
    expect(c.traits!.filter((t) => t.id === 'vol' || t.id === 'peur').map((t) => [t.id, t.value])).toEqual([['vol', 37], ['peur', 2]]);
  });

  it('sous des Caractéristiques aléatoires (LDB 77 l.109), aucune ne passe sous 0', () => {
    for (let graine = 0; graine < 20; graine++) {
      const c = spawnEnemy({ ref: ZOMBIE_MONTE.id, gabarits: fixtures(RELEVEE) }, 'n1', undefined, sourceDeLaGraine, { randomChars: true, graineDuTirage: graine }, cat);
      expect(Math.min(...profil(c))).toBeGreaterThanOrEqual(0);
    }
  });

  it('un Indice imprimé supérieur à celui du gabarit reste (TNP 13 l.13)', () => {
    const peur = (id: string) => spawn(id, RELEVEE).traits!.filter((t) => t.id === 'peur').map((t) => t.value);
    expect([peur(DEMI_GRIFFON_REDOUTE.id), peur(DEMI_GRIFFON.id)]).toEqual([[3], [2]]);
  });

  it('une option prise pose son Trait', () => {
    expect(spawn(DEMI_GRIFFON.id, [{ id: 'monture-relevee-de-test', choix: { options: ['territorial'] } }]).traits!.map((t) => t.id)).toContain('territorial');
    expect(spawn(DEMI_GRIFFON.id, RELEVEE).traits!.map((t) => t.id)).not.toContain('territorial');
  });

  it('refuse une créature qui ne peut être Dressée (Monture), ou plus que Grande', () => {
    expect(refusDeLEntite(DEMI_GRIFFON.id, RELEVEE)).toEqual([]);
    expect(refusDeLEntite(GRAND_GRIFFON.id, RELEVEE)).toEqual(['combat.gabarits']);
    expect(refusDeLEntite(GRIFFON_SAUVAGE.id, RELEVEE)).toEqual(['combat.gabarits']);
  });
});

describe('Blessures d’un mort-vivant sous gabarit (LDB 85 l.142)', () => {
  it('Squelette + Revenant ou Champion revenant : profils du Héraut et de Mheava (TNP 18 l.21 ; TNP 19 l.23), B au Bonus de Force du Fabriqué', () => {
    const heraut = spawn(SQUELETTE.id, [{ id: 'revenant-de-test' }]);
    expect(profil(heraut)).toEqual([40, 35, 40, 45, 30, 20, 25, 10, 10, 10]);
    expect(heraut.wounds.max).toBe(4 + 2 * 4 + 4);
    const mheava = spawn(SQUELETTE.id, [{ id: 'champion-revenant-de-test' }]);
    expect(profil(mheava)).toEqual([55, 45, 50, 55, 40, 20, 25, 30, 40, 30]);
    expect(mheava.wounds.max).toBe(5 + 2 * 5 + 5);
  });

  it('Zombie + Liche, Fabriqué retiré = Vieux Jasper, B 15', () => {
    expect(spawn(ZOMBIE.id, [{ id: 'liche-sans-fabrique-de-test' }]).wounds.max).toBe(15);
  });

  it('un gabarit qui repose le Fabriqué imprimé ne change pas les Blessures', () => {
    expect(spawn(SQUELETTE.id, [{ id: 'refabrique-de-test' }]).wounds.max).toBe(12);
    const statbloc = statblockDeLaCreature(SQUELETTE as never, 'n1', sourceDeLaGraine, cat);
    expect(spawnEnemy({ statblock: statbloc, gabarits: fixtures([{ id: 'refabrique-de-test' }]) }, 'n1', undefined, sourceDeLaGraine, undefined, cat).wounds.max).toBe(12);
  });

  it('sans gabarit, le Fabriqué garde son B imprimé', () => {
    expect([SQUELETTE, ZOMBIE].map((x) => spawnEnemy({ ref: x.id }, 'x', undefined, sourceDeLaGraine, undefined, cat).wounds.max)).toEqual([12, 12]);
  });
});

describe('gabarits de lanceur aux sorts par Domaine (TNP 07 l.19 ; TNP 08 l.19)', () => {
  const listes = (id: string) => {
    const gabarits = [{ id }];
    const c = spawn(GOR.id, gabarits);
    const par = listesDeSorts(c, cat, quotasDesGabarits(fixtures(gabarits), cat));
    return { c, par, ouvre: (cle: string, id_: string) => par.find((l) => l.cle === cle)!.admet(entreeDe('spells', id_, cat)!) };
  };

  it('le seigneur liche : 4 de Magie mineure, 8 d’Arcane et de la Mort, 3 de Nécromancie', () => {
    const { c, par, ouvre } = listes('liche-de-test');
    expect(Object.fromEntries(par.map((l) => [l.cle, l.quota]))).toEqual({ 'magie-des-arcanes:mort': 8, 'magie-des-arcanes:necromancie': 3, 'magie-mineure:': 4 });
    expect([ouvre('magie-des-arcanes:mort', 'vol-de-vie'), ouvre('magie-des-arcanes:mort', 'terrifiant'), ouvre('magie-des-arcanes:necromancie', 'terrifiant')]).toEqual([true, true, false]);
    expect(c.spells).toHaveLength(15);
  });

  it('le maître des cadavres : 3 de Magie mineure, 2 d’Arcane, 1 de Nécromancie', () => {
    const { c, par, ouvre } = listes('liche-mineure-de-test');
    expect(Object.fromEntries(par.map((l) => [l.cle, l.quota]))).toEqual({ 'magie-des-arcanes:': 2, 'magie-des-arcanes:necromancie': 1, 'magie-mineure:': 3 });
    expect([ouvre('magie-des-arcanes:', 'terrifiant'), ouvre('magie-des-arcanes:', 'vol-de-vie')]).toEqual([true, false]);
    expect(c.spells).toHaveLength(6);
  });
});

describe('l’individu garde les gabarits de sa fiche (LDB 76 l.11 ; #1882)', () => {
  it('une entité de scène à gabarits renaît de son porteur au même profil', () => {
    const entite = { id: 'e', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: ZOMBIE.id }, combat: { gabarits: fixtures([{ id: 'champion-revenant-de-test' }]) } } as unknown as SceneEntity;
    const c = ficheDEntite(entite, () => undefined, sourceDeLaGraine, undefined, cat);
    expect(profil(c)).not.toEqual(profil(spawn(ZOMBIE.id, [])));
    expect(profil(spawnEnemy(c.porteurDeFiche!, 'e2', undefined, sourceDeLaGraine, undefined, cat))).toEqual(profil(c));
  });
});

describe('Trait remplacé (WBM 14 l.5 ; TNP 23 l.31-33)', () => {
  const armure = (c: Combatant) => c.traits!.filter((t) => t.id === 'armure').map((t) => [t.value, t.matiere]);
  it('le gabarit retire l’Armure imprimée, son option pose la sienne à la place', () => {
    expect(armure(spawn(GOBELIN.id, [{ id: 'sorcier-de-test' }]))).toEqual([]);
    expect(armure(spawn(GOBELIN.id, [{ id: 'sorcier-de-test', choix: { options: ['armure-du-chaos'] } }]))).toEqual([[5, 'chaos']]);
    expect(armure(spawn(SANGLIER_CUIRASSE.id, [{ id: 'sorcier-de-test', choix: { options: ['armure-du-chaos'] } }]))).toEqual([[5, 'chaos']]);
  });

  it('la note « swap » pose un Trait à la place du retiré', () => {
    const c = spawnEnemy({ ref: GOBELIN.id }, 'n1', undefined, sourceDeLaGraine, { optionals: [{ note: 'swap', label: 'Territorial à la place de l’Armure', remove: ['armure'], grant: [], ajouteTraits: [{ id: 'territorial' }] }] }, cat);
    expect(c.traits!.map((t) => t.id).sort()).toEqual(['arme', 'territorial']);
  });

  it('la note « swap » pose un Talent facultatif (SYL 19 l.39)', () => {
    const talents = (optionals?: Parameters<typeof spawnEnemy>[4]) => spawnEnemy({ ref: GOBELIN.id }, 'n1', undefined, sourceDeLaGraine, optionals, cat).talents!.map((t) => t.talentId);
    const sans = talents();
    expect(talents({ optionals: [{ note: 'swap', label: 'Sixième sens', remove: [], grant: [], ajouteTalents: [{ id: 'sixieme-sens' }] }] })).toEqual([...sans, 'sixieme-sens']);
  });
});

describe('gabarit de créature — le Domaine que pratique un peuple (TT 11 l.25-57)', () => {
  const NOTRE = { ...GOBELIN, id: 'gobelin-du-peuple-de-test', grantGroups: ['gobelins-et-snotlings'] };
  const AUTRE = { ...GOBELIN, id: 'gor-du-peuple-de-test', grantGroups: ['humains'] };
  const GRAND_CHAMAN = {
    id: 'grand-chaman-de-test', type: 'creatureTemplates', label: 'Grand chaman', source: TT, caracteristiques: {}, talents: [{ id: 'magie-des-arcanes', choix: true }], sorts: { domaine: 2 },
    options: [{ id: 'second-domaine', talents: [{ id: 'magie-des-arcanes', spec: 'feu' }], parDomaine: [{ domaine: { id: 'feu' }, nombre: 1 }] }],
  };
  const CHAMAN_RESERVE = { ...GRAND_CHAMAN, id: 'chaman-reserve-de-test', talents: [{ id: 'magie-des-arcanes', choix: ['bete'] }] };
  const reserve = catalogueDeTest({
    ...livre,
    'creatures.json': [...livre['creatures.json'], NOTRE, AUTRE] as never, 'creatureTemplates.json': [...livre['creatureTemplates.json'], GRAND_CHAMAN, CHAMAN_RESERVE] as never,
    'domains.json': documents['domains.json']!.map((d) => (d.id === 'bete' ? { ...d, onlyGroups: ['gobelins'] } : d)) as never,
  });
  const gabarit = (spec: string, options?: string[]) => fixtures([{ id: GRAND_CHAMAN.id, choix: { talents: [{ id: 'magie-des-arcanes', spec }], ...(options ? { options } : {}) } }]);
  const refus = (ref: string, spec: string, options?: string[]) => refusDesGabarits(gabarit(spec, options), ref, reserve).length;

  it('un Domaine réservé ne se choisit, ni ne s’offre, qu’à ses Groupes', () => {
    expect([refus(NOTRE.id, 'bete'), refus(AUTRE.id, 'bete'), refus(AUTRE.id, 'feu')]).toEqual([0, 1, 0]);
    const offerts = (groupes: string[]) => choixOuvertsDuGabarit(GRAND_CHAMAN.id, reserve, groupes)[0].options.map((o) => o.spec);
    expect([offerts(['gobelins-et-snotlings']).includes('bete'), offerts(['humains']).includes('bete')]).toEqual([true, false]);
  });

  /** MUTATION : une première option absente gardée au choix (`premieres`, `engine/gabaritsDeCreature.ts`) — rouge. */
  it('à qui n’en pratique aucun Domaine, le gabarit se refuse au lieu de planter', () => {
    const neuf = (ref: string) => fixtures([{ id: CHAMAN_RESERVE.id, choix: choixParDefautDuGabarit(CHAMAN_RESERVE.id, porteurDuProfil(entreeDe('creatures', ref, reserve)!, reserve), reserve) }]);
    expect(refusDesGabarits(neuf(NOTRE.id), NOTRE.id, reserve)).toEqual([]);
    expect(refusDesGabarits(neuf(AUTRE.id), AUTRE.id, reserve)).toHaveLength(1);
  });

  it('l’éditeur n’offre le Domaine réservé qu’aux personnages de ses Groupes', () => {
    const scene = emptyScene('s', 4, 4, reserve);
    const offerts = (ref: string) => {
      const ent = { id: 'e', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: ref }, combat: { gabarits: gabarit('feu') } } as SceneEntity;
      const cadre = { scene, projet: { scenes: [scene], narratif: emptyNarratif() }, source: sourceServie(null), catalogue: reserve };
      return choixDuChamp('entite', ent, ['combat', 'gabarits', 0, 'choix', 'talents', 0], cadre)!.map((c) => (c.valeur as { spec?: string }).spec);
    };
    expect(offerts(NOTRE.id)).toEqual(expect.arrayContaining(['bete', 'feu']));
    expect(offerts(AUTRE.id)).toContain('feu');
    expect(offerts(AUTRE.id)).not.toContain('bete');
  });

  it('l’option qui ouvre un second Domaine en donne le Talent et les Sorts, en plus ; pas deux fois le même', () => {
    const c = spawnEnemy({ ref: NOTRE.id, gabarits: gabarit('bete', ['second-domaine']) }, 'n', undefined, sourceDeLaGraine, undefined, reserve);
    expect(c.talents.filter((x) => x.talentId === 'magie-des-arcanes').map((x) => x.spec)).toEqual(['bete', 'feu']);
    const domaines = c.spells!.map((id) => entreeDe('spells', id, reserve)?.domainId?.id);
    expect([c.spells!.length, domaines.filter((x) => x === 'feu').length]).toEqual([3, 1]);
    expect(refus(NOTRE.id, 'feu', ['second-domaine'])).toBe(1);
  });
});
