/**
 * La spécialisation d'une entrée FERMÉE se choisit dans son catalogue (#4056, #841) : la feuille `specFermeeDe` de la
 * menace d'un Test, et le `spec` d'une référence à spécialisation au point de son `id` (`noeudDuChampAuPoint`), offrent
 * `catalogueSpecs` en choix (`choixDuNoeud`) et refusent un texte hors de lui, la règle de la feuille dite ; une entrée OUVERTE reste un texte.
 * Le Statut d'interlocuteur (`vsStatus`, `statutSchema`) se décompose de même : un choix d'Échelon et une saisie
 * de Standing entier de 0, écrits en ids. LDB 08 l.9, l.101
 */
import { describe, expect, it } from 'vitest';
import { conditionSchema } from '../../data/schemas/grammaire/mecanique/conditions';
import { menaceSchema, testDeSceneSchema } from '../../data/schemas/grammaire/mecanique/tests';
import { projetSchema } from '../../data/schemas/defs-scenes/projet';
import { schema as talentsSchema } from '../../data/schemas/defs/personnages/talents';
import { noeudsAuChemin } from '../../data/schemas/grammaire/descente';
import { mesureDuParse } from '../../data/schemas/grammaire/ref';
import { catalogueSpecs } from '../../data/schemas/catalogue/ids';
import { entreeOuverte } from '../../data/schemas/catalogue/marqueurs';
import { emptyNarratif } from '../monde/campaignNarratif';
import type { Scene } from '../monde/scene';
import { addTrigger } from '../sceneEdit/entrees';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import { choixDuChamp } from '../sceneEditLecture';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecLaValeur } from '../edition/formulaire';
import { champsOfferts, choixDuNoeud, bornesDuNoeud, formeAuPoint } from './editFields';
import { parserSousCatalogue, jugerSousCatalogue } from '../../data/schemas/catalogue/references';

const SOURCE = { book: 'livre-de-la-suite-codex', page: 1 };
const COMPETENCE = { type: 'skills', characteristic: 'dexterite', acces: 'base', desc: 'Compétence de test.', source: SOURCE } as const;
const OBJET = { type: 'trappings', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE } as const;
const LINGUISTIQUE = {
  id: 'linguistique', type: 'talents', label: 'Talent de lecture', max: 1,
  test: { raw: 'Langue en test', matches: [] }, source: SOURCE,
} satisfies NonNullable<LivreDeTest['talents.json']>[number];

const CAT = catalogueDeTest({
  'books.json': [{ id: SOURCE.book, type: 'books', label: 'Livre de la suite', abbr: 'LS', langue: 'VF', folder: null }],
  'materials.json': [
    { id: 'relief-de-la-suite', type: 'materials', label: 'Relief de la suite', domain: 'relief', face: '#665544' },
    { id: 'toit-de-la-suite', type: 'materials', label: 'Toit de la suite', domain: 'roof', couverture: true },
  ],
  'terrains.json': [{
    id: 'sol-de-la-suite', type: 'terrains', label: 'Sol de la suite', priority: 0, walkable: true,
    swatch: '#665544', stops: { 0: '#665544', 1: '#665544' }, maison: 'Terrain de la suite.',
  }],
  'skills.json': [
    { ...COMPETENCE, id: 'art', label: 'Art de la suite', specs: [{ id: 'calligraphie', label: 'Calligraphie de la suite' }] },
    { ...COMPETENCE, id: 'metier', label: 'Métier de la suite', specsOpen: true },
    { ...COMPETENCE, id: 'langue', label: 'Langue de la suite', specs: [{ id: 'magick', label: 'Magick de la suite' }] },
    { ...COMPETENCE, id: 'crochetage', label: 'Crochetage de la suite' },
  ],
  'talents.json': [
    { id: 'resistance', type: 'talents', label: 'Résistance de la suite', max: 1, test: null, specs: [{ id: 'chaos', label: 'Chaos de la suite' }], source: SOURCE },
    LINGUISTIQUE,
  ],
  'careers.json': [{ id: 'soldat', type: 'careers', label: 'Soldat de la suite', class: { id: 'guerriers' }, source: SOURCE }],
  'species.json': [{
    id: 'halflings', type: 'species', label: 'Espèce de la suite', refChar: { id: 'halfling' }, refCareer: { id: 'halfling' },
    movement: 4, fate: { fate: 1, resilience: 1, extra: 1 }, skills: [], talents: [], grantGroups: [], source: SOURCE,
    baseChar: {
      'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0,
      agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0,
    },
  }],
  'trappings.json': [
    { ...OBJET, accord: 'feminin', id: 'corde', label: 'Corde de la suite', qualities: [] },
    { ...OBJET, accord: 'feminin', id: 'chambre-commune-nuit', label: 'Chambre de la suite', service: true, qualities: [] },
  ],
});

const donnee = { skill: { id: 'art' }, stake: { authored: 'x' } };

describe('choix des spécialisations fermées', () => {
  it('la menace offre le catalogue de Résistance, chaque choix admis, et refuse un texte libre', () => {
    const offres = choixDuNoeud(menaceSchema, CAT)!;
    expect(offres).toEqual([{ valeur: 'chaos', libelle: 'Chaos de la suite' }]);
    const choix = offres.map((o) => o.valeur);
    expect(choix).toEqual(catalogueSpecs('talent', 'resistance', CAT));
    for (const v of choix) expect(avecLaValeur(testDeSceneSchema, donnee, ['menace'], v, () => undefined, CAT)).toMatchObject({ ok: true });
    expect(avecLaValeur(testDeSceneSchema, donnee, ['menace'], 'texte joué', () => undefined, CAT)).toEqual({ ok: false, refus: { regle: expect.stringMatching(/absente des spécialisations de « resistance »/) } });
  });

  it('le spec d’une compétence fermée (art) offre son catalogue, au point de son id', () => {
    expect(entreeOuverte('skill', 'art', CAT)).toBe(false);
    const skill = champsOfferts(testDeSceneSchema, donnee, [], CAT).find((f) => f.key === 'skill')!;
    const spec = champsOfferts(skill.noeud, donnee.skill, [], CAT).find((f) => f.key === 'spec')!;
    expect(choixDuNoeud(spec.noeud, CAT)!.map((o) => o.valeur)).toEqual(catalogueSpecs('skill', 'art', CAT));
    const premiere = catalogueSpecs('skill', 'art', CAT)[0];
    expect(avecLaValeur(testDeSceneSchema, donnee, ['skill', 'spec'], premiere, () => undefined, CAT)).toMatchObject({ ok: true });
    expect(avecLaValeur(testDeSceneSchema, donnee, ['skill', 'spec'], 'texte joué', () => undefined, CAT)).toEqual({ ok: false, refus: { regle: expect.stringMatching(/absente des spécialisations de « art »/) } });
    const specialisee = { ...donnee, skill: { id: 'art', spec: premiere } };
    expect(avecLaValeur(testDeSceneSchema, specialisee, ['skill', 'spec'], undefined, () => undefined, CAT)).toEqual({ ok: true, valeur: donnee });
  });

  it('le spec d’une compétence ouverte (metier) reste un texte', () => {
    expect(entreeOuverte('skill', 'metier', CAT)).toBe(true);
    const ouverte = { ...donnee, skill: { id: 'metier' } };
    const skill = champsOfferts(testDeSceneSchema, ouverte, [], CAT).find((f) => f.key === 'skill')!;
    const spec = champsOfferts(skill.noeud, ouverte.skill, [], CAT).find((f) => f.key === 'spec')!;
    expect(choixDuNoeud(spec.noeud, CAT)).toBeUndefined();
    expect(avecLaValeur(testDeSceneSchema, ouverte, ['skill', 'spec'], 'tonnelier-de-marienburg', () => undefined, CAT)).toMatchObject({ ok: true });
  });
});

describe('les Conditions et le Test de Talent offrent les choix de leur schéma', () => {
  it.each([
    ['skill', 'id', 'crochetage', 'braveheart'],
    ['career', 'id', 'soldat', 'crochetage'],
    ['species', 'id', 'halflings', 'soldat'],
    ['attackKind', 'is', 'morsure', 'halflings'],
    ['capability', 'id', 'braveheart', 'lockpicks'],
    ['casterChaosDomain', 'is', 'indivisible', 'sigmar'],
  ])('la Condition %s offre ses valeurs et refuse une valeur du mauvais espace', (kind, champ, valeur, inconnue) => {
    const condition = kind === 'capability' ? { kind, who: 'target', [champ]: valeur } : { kind, [champ]: valeur };
    const forme = formeAuPoint(conditionSchema, condition, CAT)!;
    const champOffert = champsOfferts(forme.noeud, condition, forme.tenus, CAT).find((field) => field.key === champ)!;
    const choix = choixDuNoeud(champOffert.noeud, CAT)?.map((option) => option.valeur) ?? [];
    expect(choix).toContain(valeur);
    expect(choix).not.toContain(inconnue);
    expect(avecLaValeur(conditionSchema, condition, [champ], valeur, () => undefined, CAT)).toMatchObject({ ok: true });
    expect(avecLaValeur(conditionSchema, condition, [champ], inconnue, () => undefined, CAT)).toMatchObject({ ok: false });
    expect(parserSousCatalogue(conditionSchema, condition, CAT).success).toBe(true);
    expect(parserSousCatalogue(conditionSchema, { ...condition, [champ]: inconnue }, CAT).success).toBe(false);
  });

  it('ne présente pas un champ de CombatFeature qui ne peut valoir vrai', () => {
    const condition = { kind: 'capability', who: 'target', id: 'braveheart' };
    expect(parserSousCatalogue(conditionSchema, { ...condition, id: 'offHandPenalty' }, CAT).success).toBe(false);
  });

  it('écrit l’exclusion de Magick après avoir choisi la spécialisation de Langue', () => {
    const match = { skill: { id: 'langue', spec: 'magick' }, sauf: true };
    const document = [{ test: { raw: 'Langue (toutes)', matches: [match] } }];
    const [noeud] = noeudsAuChemin(talentsSchema, document, [0, 'test', 'matches', 0]);
    const { skill } = match;
    const correspondance = champsOfferts(noeud, match, [], CAT);
    const champSkill = correspondance.find((field) => field.key === 'skill')!;
    const champs = champsOfferts(champSkill.noeud, skill, [], CAT);
    expect(choixDuNoeud(champs.find((field) => field.key === 'spec')!.noeud, CAT)?.map((option) => option.valeur))
      .toEqual(catalogueSpecs('skill', 'langue', CAT));
    expect(correspondance.find((field) => field.key === 'sauf')?.label).toBe('Exclure la spécialisation');
    const nouvelle = { skill: { id: 'langue' } };
    expect(avecLaValeur(noeud, nouvelle, ['skill', 'spec'], 'bagarre', () => undefined, CAT)).toMatchObject({ ok: false });
    const specialisee = avecLaValeur(noeud, nouvelle, ['skill', 'spec'], 'magick', () => undefined, CAT);
    expect(specialisee).toEqual({ ok: true, valeur: { skill: { id: 'langue', spec: 'magick' } } });
    if (!specialisee.ok) throw new Error('La spécialisation Magick doit pouvoir être posée.');
    expect(avecLaValeur(noeud, specialisee.valeur, ['sauf'], true, () => undefined, CAT)).toEqual({ ok: true, valeur: match });
  });
});

describe('Condition de possession d’un objet', () => {
  const condition = (id: string) => ({ kind: 'hasItem', objet: { id } } as const);

  it('dans le Compendium, une référence désigne un objet instanciable du catalogue', () => {
    const essai = (id: string) => parserSousCatalogue(talentsSchema, [{
      ...LINGUISTIQUE,
      test: { ...LINGUISTIQUE.test, matches: [{ skill: { id: 'langue' }, when: condition(id) }] },
    }], CAT);
    expect(essai('corde').error?.issues).toBeUndefined();
    expect(essai('chambre-commune-nuit').error?.issues[0].message).toMatch(/service/);
    expect(essai('objet-inconnu').error?.issues[0].message).toMatch(/absent du catalogue des objets/);
    expect(parserSousCatalogue(conditionSchema, condition('corde'), CAT).success).toBe(true);
  });

  it('le projet valide les deux porteurs et l’éditeur offre l’objet de la campagne', () => {
    const objet = { ...OBJET, id: 'jeton-de-campagne', label: 'Jeton de campagne', qualities: [] };
    const relief = { id: 'relief-de-la-suite' };
    const sceneNeuve: Scene = {
      type: 'scene', id: 'sonde', label: 'Scène de sonde', dimensions: { w: 1, h: 1 },
      reliefDefaults: { cliff: relief, ramp: relief, deck: relief, pilier: relief },
      roofDefaults: { material: { id: 'toit-de-la-suite' }, pitchDeg: 30, riseMaxStoreys: 1 },
      layers: [{ z: 0, tiles: ['sol-de-la-suite'] }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {},
    };
    const scene = addTrigger(sceneNeuve, { x: 0, y: 0, w: 1, h: 1 }).scene;
    const when = condition(objet.id);
    const declencheur = { ...scene.triggers[0], when };
    const narratif = { ...emptyNarratif(), objets: [objet], clotures: [{ id: 'fin-du-chapitre', when, titre: 'Fin du chapitre' }] };
    const projet = { type: 'projet', id: 'sonde', label: 'Projet de sonde', maison: 'Sonde', versionContenu: 1, scenes: [{ ...scene, triggers: [declencheur] }], narratif };
    const cadre = { scene, projet, source: { manifeste: null, chapitres: {} }, catalogue: CAT };

    expect(parserSousCatalogue(projetSchema, projet, CAT).error?.issues).toBeUndefined();
    expect(jugerSousCatalogue(CAT, () => mesureDuParse(projetSchema, projet)).reperes.filter((r) => r.type === 'local:narratif.objets').map((r) => r.path)).toEqual([
      ['scenes', 0, 'triggers', 0, 'when', 'objet', 'id'],
      ['narratif', 'clotures', 0, 'when', 'objet', 'id'],
    ]);
    expect(parserSousCatalogue(projetSchema, { ...projet, narratif: { ...narratif, objets: [] } }, CAT).error?.issues).toEqual([
      expect.objectContaining({ path: ['scenes', 0, 'triggers', 0, 'when', 'objet', 'id'] }),
      expect.objectContaining({ path: ['narratif', 'clotures', 0, 'when', 'objet', 'id'] }),
    ]);

    const chemin = ['when', 'objet', 'id'];
    const choix = choixDuChamp('declencheur', declencheur, chemin, cadre)!;
    expect(choix).toContainEqual({ valeur: objet.id, libelle: objet.label, refus: null });
    expect(avecLaValeurDuPorteur('declencheur', declencheur, chemin, 'objet-inconnu', cadre).ok).toBe(false);
    expect(avecLaValeurDuPorteur('declencheur', declencheur, chemin, objet.id, cadre))
      .toMatchObject({ ok: true, valeur: { when } });
  });
});

describe('Statut d’interlocuteur décomposé (`vsStatus`)', () => {
  const avecStatut = { ...donnee, vsStatus: { tier: 'argent', standing: 2 } };
  const sousChamps = () => {
    const vsStatus = champsOfferts(testDeSceneSchema, avecStatut, [], CAT).find((f) => f.key === 'vsStatus')!;
    return champsOfferts(vsStatus.noeud, avecStatut.vsStatus, [], CAT);
  };

  it('`tier` est un choix des trois Échelons, `standing` un entier de 0 sans borne haute', () => {
    const [tier, standing] = (['tier', 'standing'] as const).map((k) => sousChamps().find((f) => f.key === k)!);
    expect(choixDuNoeud(tier.noeud, CAT)).toEqual([
      { valeur: 'bronze', libelle: 'Bronze' },
      { valeur: 'argent', libelle: 'Argent' },
      { valeur: 'or', libelle: 'Or' },
    ]);
    expect(bornesDuNoeud(standing.noeud)).toEqual({ entier: true, min: 0, max: Number.MAX_SAFE_INTEGER });
  });

  it('écrit des ids ; refuse un Échelon en libellé et un Standing négatif', () => {
    expect(avecLaValeur(testDeSceneSchema, avecStatut, ['vsStatus', 'tier'], 'or', () => undefined, CAT)).toMatchObject({ ok: true, valeur: { vsStatus: { tier: 'or', standing: 2 } } });
    expect(avecLaValeur(testDeSceneSchema, avecStatut, ['vsStatus', 'standing'], 0, () => undefined, CAT)).toMatchObject({ ok: true, valeur: { vsStatus: { tier: 'argent', standing: 0 } } });
    expect(avecLaValeur(testDeSceneSchema, avecStatut, ['vsStatus', 'tier'], 'Or', () => undefined, CAT)).toMatchObject({ ok: false });
    expect(avecLaValeur(testDeSceneSchema, avecStatut, ['vsStatus', 'standing'], -1, () => undefined, CAT)).toMatchObject({ ok: false });
  });

  it('offre les deux avis par id et accepte un Test de scène préexistant sans avis', () => {
    const avis = champsOfferts(testDeSceneSchema, avecStatut, [], CAT).find((f) => f.key === 'avisSurLeStatut')!;
    expect(choixDuNoeud(avis.noeud, CAT)).toEqual([
      { valeur: 'favorable', libelle: 'Favorable' },
      { valeur: 'hostile', libelle: 'Hostile' },
    ]);
    expect(jugerSousCatalogue(CAT, () => testDeSceneSchema.parse(avecStatut))).toEqual(avecStatut);
    expect(avecLaValeur(testDeSceneSchema, avecStatut, ['avisSurLeStatut'], 'hostile', () => undefined, CAT)).toEqual({
      ok: true,
      valeur: { ...avecStatut, avisSurLeStatut: 'hostile' },
    });
    expect(avecLaValeur(testDeSceneSchema, avecStatut, ['avisSurLeStatut'], 'Hostile', () => undefined, CAT)).toMatchObject({ ok: false });
  });

});
