import { resolution } from '../engine/resolution.testkit';
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { OP_DEFS } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { flowSchema, gameOpSchema, mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { conditionSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { TOUTES_LES_OPS } from '../data/schemas/grammaire/toutesLesOps.testkit';
import { formulaSinSchema } from '../data/schemas/grammaire/valeurs/formules';
import { effectSchema, sceneFlowSchema } from '../data/schemas/defs-scenes/effets';
import { cibleEtendueSchema } from '../data/schemas/grammaire/valeurs/plages';
import { soutienSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { mapPlaceSchema, routePerilSchema, worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { AUX_ARMES_DE_TEST, catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { AFFAIRE, LIVRE_DU_GENERATEUR } from '../data/schemas/defs/regles/generateurDeTest.testkit';
import { RUMEUR } from '../engine/methodeDIntrigueDeTest.testkit';
import { navigationDeTest } from '../data/schemas/catalogue/navigationDeTest.testkit';
import { CONDITION_TOUJOURS, emptyStatblock, recastSousCatalogue } from '../data/schemas/catalogue/valeursNeuves';
import { CLASSE_DE_L_ATELIER, CROISSANCE_DE_L_ATELIER, OBJET_DE_L_ATELIER, refusHorsSentinelle } from '../data/schemas/catalogue/valeursNeuves.testkit';
import { EFFECT_HANDLERS } from './effets/effets';
import { formulaForShape, newOp, paramsDeRegle, shapeOf, valeurNeuveDe, variantesAChoisir, type FormulaShape } from './valeursNeuves';
import { marcheNeuf, peripetieNeuve, portNeuf } from './worldMapEdit';
import { emptyWorldMap } from './worldMap';
import { DEFS_DE_DOCUMENT } from '../data/schemas/validate';
import { enfantsDe } from '../data/schemas/grammaire/descente';
import { unionDuNoeud, varianteCourante } from './codex/editFields';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, PERSONNAGE_DE_SCENE, terrainDeTest } from './monde/sceneCatalogue.testkit';
import { LIVRE_DES_SERVICES_DE_CARTE } from './worldMapCatalogue.testkit';

const source = { book: 'livre-de-l-atelier-de-test', page: 1 };
const NAVIGATION = navigationDeTest(source);
const DE = { n: 1, sides: 1 };
const VIDE = catalogueDeTest({});
const VIVRE = idDeFixtureSousCatalogue('trapping', OBJET_DE_L_ATELIER.id, undefined, VIDE);
const PROFIL = idDeFixtureSousCatalogue('creature', PERSONNAGE_DE_SCENE, undefined, VIDE);
const ROLE = idDeFixtureSousCatalogue('crewRole', 'matelot-de-l-atelier', undefined, VIDE);
const TALENT = idDeFixtureSousCatalogue('talent', 'talent-de-l-atelier', undefined, VIDE);
const MILIEU = idDeFixtureSousCatalogue('milieu', 'milieu-de-l-atelier', undefined, VIDE);
const TALENT_SPEC = 'navigation-du-banc';
const ENTREE_EN_MER = { id: 'journee-de-l-atelier', label: 'Journée de l’atelier', min: 1, max: 1, desc: 'Journée de test.', ops: [] };
const tableEnMer = (moment: 'bord' | 'escale' | 'rapide') => ({
  id: TABLES_DE_VOYAGE[moment], type: 'tables' as const, kind: 'voyage' as const, moment, label: 'Événements de l’atelier', die: DE, source, entries: [ENTREE_EN_MER],
  modDeJauge: { jauge: { id: 'humeur-de-manann' as const }, lecture: 'signe' as const }, stake: { key: { dataset: 'voyage' as const, kind: 'mer-evenement-de-bord' } },
});
const EFFET_DU_VENT = { arriere: {}, lateral: {}, face: {} };
const TERRAIN = terrainDeTest('terrain-electif-de-l-atelier', { walkable: false });
const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  ...LIVRE_DES_SERVICES_DE_CARTE,
  ...AUX_ARMES_DE_TEST,
  'arcane-phenomena.json': {
    id: 'phenomenes-de-l-atelier', type: 'arcane-phenomena', label: 'Phénomènes de l’atelier', saturationLevels: [], windSaturationEffects: [], tables: [],
    phenomena: [{ id: 'phenomene-de-l-atelier', label: 'Phénomène de l’atelier', kind: 'site', source }],
  },
  'activities.json': [{
    id: 'garde-de-l-atelier', type: 'activities', label: 'Garde de l’atelier', icon: 'navigation/activite', contexts: [],
    resolution: resolution({ skill: { id: 'athletisme' }, difficulty: 'intermediaire' }),
    poursuite: { prises: [VIVRE] }, adversaires: [{ id: PROFIL, count: 1 }], source,
  }, {
    id: 'chasse-de-l-atelier', type: 'activities', label: 'Chasse de l’atelier', icon: 'navigation/activite', contexts: ['voyage'],
    resolution: resolution({ skill: { id: 'athletisme' }, difficulty: 'intermediaire' }), fourrage: 'chasse', source,
  }],
  'stations.json': [{ id: 'station-de-l-atelier', type: 'stations', label: 'Station de l’atelier', desc: 'Station de test.', source }],
  'classes.json': [CLASSE_DE_L_ATELIER],
  'generateurs.json': [AFFAIRE],
  'methodes-d-intrigue.json': [RUMEUR],
  'careers.json': [{ id: 'carriere-de-l-atelier', type: 'careers', label: 'Carrière de l’atelier', desc: 'Carrière du banc.', class: { id: idDeFixtureSousCatalogue('classe', CLASSE_DE_L_ATELIER.id, undefined, VIDE) }, source }],
  'croissances.json': [CROISSANCE_DE_L_ATELIER],
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], TERRAIN],
  'traumas.json': [{ id: 'sequelle-de-l-atelier', type: 'traumas', label: 'Séquelle de l’atelier', desc: 'Séquelle de test.', source }],
  'trappings.json': [OBJET_DE_L_ATELIER, {
    id: 'armure-de-l-atelier', type: 'trappings', label: 'Armure de l’atelier', accord: 'feminin', categorie: 'armor',
    subType: { id: 'mailles' }, localisation: 'Corps', pa: 1, availability: null, price: null, qualities: [], source,
  }],
  'weaponGroups.json': [
    { id: 'mailles', type: 'weaponGroups', label: 'Mailles de l’atelier', kind: 'armour', couche: 1, matiere: 'metal', source },
    { id: 'tir-de-l-atelier', type: 'weaponGroups', label: 'Arc de l’atelier', kind: 'weapon', combat: 'distance', source },
  ],
  'qualities.json': [{
    id: 'atout-de-l-atelier', type: 'qualities', label: 'Atout de l’atelier', polarite: 'atout', subType: 'arme',
    indice: { label: 'Indice' }, source,
  }],
  'regles.json': [{ id: 'regle-de-l-atelier', type: 'regles', label: 'Règle de l’atelier', desc: 'Règle de test.', source }],
  'etats.json': [{ id: 'etat-de-l-atelier', type: 'etats', label: 'État de l’atelier', marqueCouleur: '#775533', source }],
  'calendarPhases.json': [{ id: 'nuit', type: 'calendarPhases', label: 'Nuit de l’atelier', seuil: 1200, icon: 'temps/aube' }],
  'psychology.json': [{ id: 'peur', type: 'psychology', label: 'Peur de l’atelier', marqueCouleur: '#c0301e', rendu: null, source }],
  'creatureTemplates.json': [{ id: 'gabarit-de-l-atelier', type: 'creatureTemplates', label: 'Gabarit de l’atelier', characteristics: { force: 10 }, source }],
  'groups.json': [{ id: 'groupe-de-l-atelier', type: 'groups', label: 'Groupe de l’atelier' }],
  'factions.json': [{ id: 'faction-de-l-atelier', type: 'factions', label: 'Faction de l’atelier', source }],
  'talents.json': [{
    id: TALENT, type: 'talents', label: 'Talent de l’atelier', max: 1,
    specs: [{ id: TALENT_SPEC, label: 'Navigation du banc' }], source,
  }],
  'milieux.json': [{ id: MILIEU, type: 'milieux', label: 'Milieu de l’atelier', source }],
  'terrains-d-election.json': [{ id: 'terrain-de-l-atelier', type: 'terrains-d-election', label: 'Terrain de l’atelier', milieux: [MILIEU], source }],
  'talents-aleatoires.json': [{
    id: 'talents-du-banc', type: 'talents-aleatoires', label: 'Talents du banc', die: DE, entries: [{ id: TALENT, min: 1, max: 1 }], source,
  }],
  'skills.json': [
    { id: 'athletisme', type: 'skills', label: 'Athlétisme du banc', acces: 'base', characteristic: 'agilite', source },
    { id: 'crochetage', type: 'skills', label: 'Crochetage du banc', acces: 'avancee', characteristic: 'dexterite', source },
    { id: 'langue', type: 'skills', label: 'Langue du banc', acces: 'avancee', characteristic: 'intelligence', specs: [{ id: 'langue-du-banc', label: 'Langue du banc' }], source },
  ],
  'propulsions.json': [{ id: 'avirons', type: 'propulsions', label: 'Avirons de l’atelier', skill: { id: 'athletisme' }, localisations: [], source }],
  'vehicles.json': [{
    id: 'canot-de-l-atelier', type: 'vehicles', label: 'Canot de l’atelier', source,
    hull: { char: { endurance: 2, B: 4 }, bodyShape: 'vehicule', footprint: 1 }, voies: [{ voie: { id: 'maritime' } }],
    manoeuvre: 0, ship: { crew: 2, longueurM: 4, capacity: 10, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 2, crew: 2 }],
  }],
  'crew-roles.json': [{ id: ROLE, type: 'crew-roles', label: 'Matelot de l’atelier', profil: { id: PROFIL }, skills: [], source }],
  'crew-test-types.json': {
    id: 'tests-du-banc', type: 'crew-test-types', label: 'Tests d’équipage du banc', manqueDeBras: { dr: -2, tranchePct: 10 },
    types: [{ id: 'test-du-banc', label: 'Test du banc', roles: [ROLE], essential: { id: ROLE }, source }],
  },
  'crew-morale.json': {
    id: 'moral-de-l-atelier', type: 'crew-morale', label: 'Moral de l’atelier', jauge: { id: 'moral-d-equipage' }, paies: [], circonstances: [], encadrement: { officier: { id: PROFIL }, paliers: [{ min: null, max: null }] },
  },
  'stakes.json': [{
    id: 'test-etendu', type: 'stakes', label: 'Test étendu du banc', cascade: 'flux', form: 'descripteur', template: 'Achever le travail.', source,
  }],
  'sea-navigation.json': {
    ...NAVIGATION, longsVoyages: { ...NAVIGATION.longsVoyages, vivresDeCale: [{ id: VIVRE }] },
  },
  'weather.json': {
    id: 'meteo-de-l-atelier', type: 'weather', label: 'Météo de l’atelier', saisons: [], physicalTestChars: [], conditions: [], temperatures: [], precipitations: [], visibilites: [],
    vents: [{ id: 'calme-plat', label: 'Calme du banc', effet: EFFET_DU_VENT, effetClinfoc: EFFET_DU_VENT, source }],
  },
  'sea-perils.json': {
    id: 'perils-de-l-atelier', type: 'sea-perils', label: 'Périls de l’atelier',
    echouer: { desc: 'Échouage du banc.', source },
    hazards: [{ id: 'ecueil-de-l-atelier', label: 'Écueil du banc', ic: 1, desc: 'Écueil de test.', source }],
    detroits: [], gestionDesPerils: [],
    tourbillons: [{
      id: 'tourbillon-de-l-atelier', label: 'Tourbillon du banc', m: 1, zoneRadiusM: 2, zoneSpiralM: 1, manDR: 0, ic: 1,
      evasion: { difficulty: 'intermediaire', drCible: 2 }, source,
    }],
    tourbillonSwim: { test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' }, source },
  },
  'jauges.json': [{
    id: 'humeur-de-manann', type: 'jauges', label: 'Jauge de l’atelier', porteur: 'navire', base: 0,
    facteurs: [{ id: 'facteur-de-l-atelier', label: 'Facteur du banc', effet: { sign: 1, dice: DE }, source }], source,
  }, {
    id: 'moral-d-equipage', type: 'jauges', label: 'Moral de l’atelier', porteur: 'navire', base: 42, cadence: { semaines: 1 }, facteurs: [], source,
  }, {
    id: 'ferveur-de-l-atelier', type: 'jauges', label: 'Ferveur de l’atelier', porteur: 'personnage', base: 0,
    facteurs: [{ id: 'office-de-l-atelier', label: 'Office de l’atelier', effet: { sign: 1, dice: DE }, source }], source,
  }],
  'localisations-de-coque.json': [{ id: 'coque', type: 'localisations-de-coque', label: 'coque du banc', source }],
  'tables-de-coque.json': [{
    id: 'navire', type: 'tables-de-coque', label: 'Table de coque de l’atelier', source, critiqueAZero: 'toutCoup',
    tablesDeChute: [{ id: 'chutes-du-banc', label: 'Chutes du banc', bandes: [{ sizes: ['petite'], hauteurs: {} }] }],
  }],
  'tables.json': [...LIVRE_DU_GENERATEUR['tables.json']!, tableEnMer('bord'), tableEnMer('escale'), tableEnMer('rapide'), {
    id: 'table-de-l-atelier', type: 'tables', label: 'Table de l’atelier', kind: 'tiree', die: DE,
    entries: [{ id: 'rangee-de-l-atelier', min: 1, max: 1, ops: [] }], source,
  }],
  'contacts.json': [{
    id: 'contact-de-l-atelier', type: 'contacts', label: 'Contact de l’atelier', statut: { tier: 'bronze', standing: 1 },
    profil: { id: PROFIL }, evenementDInterlude: { table: { id: 'table-de-l-atelier' } }, source,
  }] as never,
  'cargoes.json': [{
    id: 'fret-de-l-atelier', type: 'cargoes', label: 'Fret de l’atelier', voie: 'mer', price: { dice: DE }, source,
  }],
  'spells.json': [{
    id: 'sort-de-l-atelier', type: 'spells', label: 'Sort de l’atelier', famille: 'arcane', cn: 5,
    range: null, target: null, duration: null, desc: 'Sort de test.', source,
  }],
  'maladies.json': [{
    id: 'maladie-de-l-atelier', type: 'maladies', label: 'Maladie de l’atelier', source,
    contractDifficulty: 'intermediaire', incubation: { dice: DE, unite: 'days' },
    duration: { dice: DE, unite: 'days' }, symptoms: [],
  }],
});

describe('valeurs neuves de l’atelier au noyau (#3059) : toute valeur neuve parse son schéma, hors sentinelle vide', () => {
  it('newOp : chaque op du vocabulaire (`OP_DEFS`) naît conforme à la famille qui admet tout le vocabulaire', () => {
    for (const op of Object.keys(OP_DEFS)) {
      expect(refusHorsSentinelle(TOUTES_LES_OPS.gameOp, newOp(op, CAT), CAT), op).toEqual([]);
    }
  });

  it('newOp : le terrain d’`offTerrainMod` est le premier terrain électif non franchissable du registre', () => {
    const op = newOp('offTerrainMod', CAT);
    expect(op).toMatchObject({ terrain: { id: TERRAIN.id } });
    expect(parserSousCatalogue(gameOpSchema, op, CAT).success).toBe(true);
  });

  it('les semences d’objet, de fiche et de règle viennent du catalogue passé', () => {
    const regles = LIVRE_DE_SCENE['reglesOptionnelles.json'];
    const [a, b] = regles.filter((regle) => regle.kind === 'param');
    const livre = livreDe(CAT);
    const catalogue = (id: string, parametre: typeof a) => catalogueDeTest({
      ...livre,
      'trappings.json': [{ ...OBJET_DE_L_ATELIER, id }],
      'reglesOptionnelles.json': [parametre, ...regles.filter((regle) => regle !== parametre)],
      'semences-de-scene.json': { ...LIVRE_DE_SCENE['semences-de-scene.json'], profil: id },
    });
    const premier = catalogue('objet-prive-a', a);
    const second = catalogue('objet-prive-b', b);
    for (const [cat, id, parametre] of [[premier, 'objet-prive-a', a], [second, 'objet-prive-b', b], [premier, 'objet-prive-a', a]] as const) {
      expect(recastSousCatalogue(CONDITION_TOUJOURS, 'hasItem', cat)).toEqual({ kind: 'hasItem', objet: { id } });
      const paiement = { op: 'payerEnObjets', objet: { id }, count: 1 };
      expect(newOp('payerEnObjets', cat)).toEqual(paiement);
      expect(variantesAChoisir(TOUTES_LES_OPS.gameOp, undefined, cat)?.find((v) => v.cle === 'payerEnObjets')?.valeur).toEqual(paiement);
      expect(emptyStatblock(undefined, cat).label).toBe(id);
      expect(formulaForShape('regle', undefined, cat)).toEqual({ rule: parametre.id });
    }
  });

  it('la valeur neuve d’une op ne porte que les champs de sa variante : la suspension passive d’un symptôme, sans durée (CRB 039 l.187)', () => {
    const suspension = (noeud: unknown) => variantesAChoisir(noeud, undefined, VIDE)?.find((v) => v.cle === 'suppressTalents')?.valeur;
    expect([suspension(mecaniqueDe({ suspensionsPassives: 'admis' }).gameOpPassif), suspension(TOUTES_LES_OPS.gameOp)]).toEqual([
      { op: 'suppressTalents', talents: [{ id: '' }] },
      { op: 'suppressTalents', talents: [{ id: '' }], durationDays: 1 },
    ]);
  });

  it('la liste des variantes reste disponible quand le catalogue ne sème aucun objet, terrain, vivre ou faction', () => {
    const op = (cle: string) => variantesAChoisir(TOUTES_LES_OPS.gameOp, undefined, VIDE)?.find((v) => v.cle === cle)?.valeur;
    expect(op('payerEnObjets')).toMatchObject({ objet: { id: '' } });
    expect(op('offTerrainMod')).toMatchObject({ terrain: { id: '' } });
    expect(op('provisions')).toMatchObject({ vivre: { id: '' } });
    const conditions = variantesAChoisir(conditionSchema, CONDITION_TOUJOURS, VIDE)?.map((v) => v.cle) ?? [];
    expect(conditions).toContain('hasItem');
    expect(conditions).not.toContain('tenant');
    expect(conditions).not.toContain('presente');
    expect(conditions).not.toContain('attitude');
  });

  it('formulaForShape : chaque forme rend une formule de cette forme, conforme à `formulaSinSchema`', () => {
    const formes: FormulaShape[] = ['lit', 'bonus', 'char', 'dice', 'times', 'rolled', 'indice', 'pions', 'ecartAvantage', 'blessuresInfligees', 'degatsDuCoup', 'niDuSort', 'blessuresMax', 'blessuresRestantes', 'bareme', 'dr', 'regle', 'minimum', 'tranches', 'somme', 'peche'];
    expect(paramsDeRegle(CAT).length, 'aucune règle optionnelle numérique : `{rule}` sans défaut').toBeGreaterThan(0);
    for (const s of formes) {
      const f = formulaForShape(s, undefined, CAT);
      expect(shapeOf(f), s).toBe(s);
      expect(refusHorsSentinelle(formulaSinSchema, f, CAT), s).toEqual([]);
    }
  });

  it('chaque type du registre des effets (`EFFECT_HANDLERS.make`) naît conforme à `effectSchema`', () => {
    for (const t of Object.keys(EFFECT_HANDLERS) as (keyof typeof EFFECT_HANDLERS)[]) {
      expect(refusHorsSentinelle(effectSchema, EFFECT_HANDLERS[t].make(CAT), CAT), t).toEqual([]);
    }
  });

  it('Flow : chaque branche, nommée, naît conforme, chaque flux qu’elle porte à la séquence vide, où la récursion s’arrête (#3606 M2b)', () => {
    const vide = { kind: 'sequence', etapes: [] };
    for (const [schema, effet] of [[sceneFlowSchema, { type: 'setFlag', flag: '' }], [flowSchema, { type: 'ops', ops: [] }]] as const) {
      expect(valeurNeuveDe(schema, CAT)).toEqual(vide);
      const variantes = variantesAChoisir(schema, undefined, CAT)!;
      expect(variantes.map((v) => [v.cle, v.libelle, v.valeur])).toEqual([
        ['sequence', 'Séquence', vide],
        ['effet', 'Effet', { kind: 'effet', effet: effet }],
        ['si', 'Si', { kind: 'si', condition: { kind: 'always' }, alors: vide }],
        ['test', 'Test', { kind: 'test', test: {}, reussite: vide, echec: vide }],
        ['choix', 'Choix', { kind: 'choix', invite: '', options: [{ id: 'oui', label: 'Oui' }, { id: 'non', label: 'Non' }] }],
      ]);
      for (const v of variantes) expect(refusHorsSentinelle(schema, v.valeur, CAT), v.cle).toEqual([]);
    }
  });

  it('un record neuf porte les clés que son schéma exige, et elles seules', () => {
    const cle = z.enum(['a', 'b']);
    const [exigees, libres] = [z.record(cle, z.number().min(1)), z.partialRecord(cle, z.number())];
    expect(valeurNeuveDe(exigees, CAT)).toEqual({ a: 1, b: 1 });
    expect(exigees.safeParse(valeurNeuveDe(exigees, CAT)).success).toBe(true);
    expect([valeurNeuveDe(libres, CAT), valeurNeuveDe(z.record(z.string(), z.number()), CAT)]).toEqual([{}, {}]);
  });

  it('ce qu’une op pose à sa naissance ne déborde pas sur les objets qui partagent ses champs', () => {
    expect([valeurNeuveDe(cibleEtendueSchema, CAT), newOp('testEtenduDeChacun', CAT)]).toMatchObject([{ drCible: 0 }, { drCible: 10 }]);
    expect([valeurNeuveDe(soutienSchema, CAT), newOp('assistance', CAT)]).toMatchObject([{ tests: [] }, { tests: [{ skill: { id: '' } }] }]);
  });

  it('carte du monde : carte, péripétie, port et marché neufs sont conformes à leurs schémas ; le libellé de la carte vient de la semence', () => {
    const carte = emptyWorldMap('carte-neuve', CAT);
    expect(carte.label).toBe(CAT['semences-de-scene.json'].carte);
    expect(worldMapSchema.safeParse(carte).success).toBe(true);
    expect(parserSousCatalogue(routePerilSchema, peripetieNeuve(), CAT).success).toBe(true);
    const lieu = { id: 'l', label: 'L', scene: { id: 's' }, pos: { x: 10, y: 10 }, port: portNeuf(), market: marcheNeuf() };
    expect(mapPlaceSchema.safeParse(lieu).success).toBe(true);
    expect(portNeuf(), 'chaque port neuf est une valeur propre').not.toBe(portNeuf());
  });

  it('la valeur neuve de chaque variante de chaque union des documents et des ops se lit comme elle (`varianteCourante`) : aucune variante n’est ombrée par une autre', () => {
    const vus = new Set<object>();
    const ombrees: string[] = [];
    const visiter = (noeud: unknown, chemin: string): void => {
      if (!noeud || typeof noeud !== 'object' || vus.has(noeud)) return;
      vus.add(noeud);
      const u = unionDuNoeud(noeud, CAT);
      for (const v of (u && variantesAChoisir(noeud, undefined, CAT)) ?? []) {
        const lue = varianteCourante(u!, v.valeur);
        if (lue?.cle !== v.cle) ombrees.push(`${chemin} : ${v.libelle} → ${lue?.libelle ?? 'aucune'}`);
      }
      for (const e of enfantsDe(noeud)) visiter(e.noeud, chemin + e.segment);
    };
    for (const d of DEFS_DE_DOCUMENT) visiter(d.schema, `${d.file}:`);
    for (const [op, noeud] of Object.entries(OP_DEFS)) visiter(noeud, `${op}:`);
    expect(ombrees).toEqual([]);
  });
});
