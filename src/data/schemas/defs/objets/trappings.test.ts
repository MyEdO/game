/**
 * #2948 — le SCHÉMA de `trappings.json` refuse au parse une armure sans type d'armure : `subType` est l'id
 * d'un Groupe `kind: 'armour'` de `weaponGroups.json`, sur le document RÉEL. C'est la seule naissance d'une
 * `ItemInstance` d'armure (`itemFromTrappingById`, `src/engine/items/gabarit.ts` ; un `custom` naît `misc`).
 */
import { describe, expect, it } from 'vitest';
import { schema } from './trappings';
import { trappings } from '../../../index';
import { versDisque } from '../../grammaire/prose';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { objetDonneSpecialisableSchema } from '../../grammaire/valeurs/objets';
import { CARTE_DE_FIXTURE, LIVRE_DE_LA_CARTE } from '../../../../engine/profilsDeVoyageDeTest.testkit';

const clone = () => structuredClone(versDisque(trappings));
const refus = (doc: unknown): string[] => {
  const r = parserSousCatalogue(schema, doc, catalogueDuProcessus());
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('trappings.json — une armure porte son type d’armure (#2948)', () => {
  it('le document réel parse', () => {
    expect(parserSousCatalogue(schema, versDisque(trappings), catalogueDuProcessus()).success).toBe(true);
  });

  it.each([
    ['sans subType', null],
    ['à subType de Groupe d’arme', { id: 'escrime' }],
    ['à subType inconnu', { id: 'rembourre' }],
  ])('une armure %s est refusée, nommément', (_cas, subType) => {
    const doc = clone();
    const heaume = doc.find((t) => t.id === 'heaume')!;
    Object.assign(heaume, { subType });
    expect(refus(doc).some((m) => m.startsWith("heaume : une armure porte un type d'armure"))).toBe(true);
  });

  it('un objet hors armure garde un subType libre', () => {
    const doc = clone();
    const objet = doc.find((t) => t.categorie === 'trapping')!;
    objet.subType = null;
    expect(parserSousCatalogue(schema, doc, catalogueDuProcessus()).success).toBe(true);
  });
});

describe('trappings.json — `shape` et `formChoices` sont des racines du catalogue des apparences (#2948)', () => {
  const arme = (doc: ReturnType<typeof clone>) => doc.find((t) => t.id === 'arme-simple')!;

  it('une `shape` inconnue du catalogue est refusée, nommément', () => {
    const doc = clone();
    Object.assign(arme(doc), { shape: { id: 'epee-inexistante' } });
    expect(refus(doc).join(' ')).toMatch(/« epee-inexistante » est absent du catalogue des apparences \(apparences\.json\)/);
  });

  it('un id de `formChoices` inconnu du catalogue est refusé, nommément', () => {
    const doc = clone();
    Object.assign(arme(doc), { formChoices: ['epee', 'hache-inexistante'] });
    expect(refus(doc).join(' ')).toMatch(/« hache-inexistante » est absent du catalogue des apparences/);
  });

  it('une armure sans `shape` est refusée, nommément', () => {
    const doc = clone();
    delete doc.find((t) => t.id === 'heaume')!.shape;
    expect(refus(doc)).toContain('heaume : une armure porte sa forme (`shape`, racine de apparences.json)');
  });
});

/** AA 08 l.188 ; AA 08 l.343 */
describe('trappings.json — un maniement alternatif se fait par la Spécialisation d’un Groupe d’arme', () => {
  const sabre = (doc: ReturnType<typeof clone>) => doc.find((t) => t.id === 'sabre')!;

  it('un Groupe de Projectiles parse', () => {
    const doc = clone();
    Object.assign(sabre(doc), { manieAussi: { arc: {} } });
    expect(parserSousCatalogue(schema, doc, catalogueDuProcessus()).success).toBe(true);
  });

  it.each([
    ['inventé', 'sabre-de-fantaisie', /« sabre-de-fantaisie » est hors de la sous-liste « weapon »/],
    ['d’armure', 'mailles', /« mailles » est hors de la sous-liste « weapon »/],
  ])('un Groupe %s est refusé, nommément', (_cas, groupe, motif) => {
    const doc = clone();
    Object.assign(sabre(doc), { manieAussi: { [groupe]: {} } });
    expect(refus(doc).join(' ')).toMatch(motif);
  });
});

/** AA 08 l.343 */
describe('trappings.json — un maniement alternatif tient l’arme à une main, jamais à deux', () => {
  it('`mains: 2` est refusé', () => {
    const doc = clone();
    Object.assign(doc.find((t) => t.id === 'epee-batarde')!, { manieAussi: { base: { mains: 2 } } });
    refus(doc);
  });
});

describe('trappings.json — seule une munition majore une qualité de l’arme (#4346)', () => {
  it('une majoration hors munition est refusée, nommément', () => {
    const doc = clone();
    const tromblon = doc.find((t) => t.id === 'tromblon')!;
    tromblon.qualities = [...tromblon.qualities, { id: 'tir-de-zone', majoration: 1 }];
    expect(refus(doc)).toContain('tromblon : seule une munition majore une qualité de l\'arme (« +1 »)');
  });

  it('une qualité ne porte jamais à la fois un Indice et une majoration', () => {
    const doc = clone();
    const petites = doc.find((t) => t.id === 'petites-munitions-et-poudre')!;
    petites.qualities = [{ id: 'a-explosion', value: 1, majoration: 1 } as never];
    refus(doc);
  });
});

describe('trappings.json — `specsSource` d’un objet ne désigne que les registres d’objets, les Métiers, les Groupes ou les lieux de la carte du monde (VDM 12 l.362 ; LDB 69 l.5-30 ; EDOC 08 l.161)', () => {
  const objet = (specsSource: string) => [{
    type: 'trappings', id: 'ingredients-de-fixture', label: 'Ingrédients de fixture', accord: 'masculinPluriel', categorie: 'trapping', subType: null,
    qualities: [], availability: null, price: null, source: { book: 'vents-de-la-magie', page: 160 }, specsSource,
  }];

  it('un gibier sans milieu, ou à consommer autrement qu’en le dépeçant, est refusé', () => {
    const { specsSource: _, ...sansRegistre } = objet('potions')[0];
    const gibier = { ...sansRegistre, gibier: { jours: 1, difficulty: 'intermediaire' }, milieux: [catalogueDuProcessus()['milieux.json'][0].id] };
    const message = ['ingredients-de-fixture : un gibier vit dans un milieu (`milieux`), et son seul usage est son dépeçage (sans `consumable`)'];
    expect(parserSousCatalogue(schema, [gibier], catalogueDuProcessus()).success).toBe(true);
    expect(refus([{ ...gibier, milieux: undefined }])).toEqual(message);
    expect(refus([{ ...gibier, consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'giveTrapping', objet: { id: 'ration' } }] } } }])).toEqual(message);
  });

  it('des effets se désignent chez un autre objet, qui porte les siens ; lisent-ils la spécialisation, qui les désigne déclare la sienne (CRB 031 l.72-83)', () => {
    const [{ specsSource: _, ...sansRegistre }] = objet('potions');
    const soin = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'suppressSymptom', symptom: { id: '$arg' }, durationHours: 24 }] } };
    const fiches = {
      porteur: { ...sansRegistre, id: 'porteur', specsSource: 'remedes', consumable: soin },
      designe: { ...sansRegistre, id: 'designe', specsSource: 'remedes', consumable: { id: 'porteur' } },
      chaine: { ...sansRegistre, id: 'chaine', specsSource: 'remedes', consumable: { id: 'designe' } },
      sansSpec: { ...sansRegistre, id: 'sans-spec', consumable: { id: 'porteur' } },
      sansEffet: { ...sansRegistre, id: 'sans-effet', consumable: { id: 'vide' } },
      vide: { ...sansRegistre, id: 'vide' },
    };
    const processus = catalogueDuProcessus();
    const cat = catalogueDeTest({ ...livreDe(processus), 'trappings.json': [...processus['trappings.json'], ...Object.values(fiches)] as LivreDeTest['trappings.json'] });
    const refusDe = (fiche: object) => parserSousCatalogue(schema, [fiche], cat).error?.issues.map((i) => i.path.slice(1).join('.')) ?? [];
    expect(Object.fromEntries(Object.entries(fiches).map(([nom, fiche]) => [nom, refusDe(fiche)]))).toEqual({
      porteur: [], designe: [], chaine: ['consumable'], sansSpec: ['specsSource'], sansEffet: ['consumable'], vide: [],
    });
  });

  it('le registre des potions est admis', () => {
    expect(parserSousCatalogue(schema, objet('potions'), catalogueDuProcessus()).success).toBe(true);
  });

  it('les lieux de la carte du monde sont admis', () => {
    expect(parserSousCatalogue(schema, objet('lieuxDeLaCarte'), catalogueDuProcessus()).success).toBe(true);
  });

  it('une spécialisation écrite sur un objet à sujet de lieu est refusée : le sujet se pose en jeu', () => {
    const cat = catalogueDeTest({ 'trappings.json': [LIVRE_DE_LA_CARTE.carte] });
    const r = parserSousCatalogue(objetDonneSpecialisableSchema, { id: CARTE_DE_FIXTURE, spec: 'r1' }, cat);
    expect([r.success, r.error?.issues.map((i) => i.message)]).toEqual([false, [
      `La spécialisation de « ${CARTE_DE_FIXTURE} » (catalogue des objets, trappings.json) désigne un lieu de la carte du monde : elle se pose en jeu, à la naissance de l'objet, jamais dans la donnée.`,
    ]]);
    expect(parserSousCatalogue(objetDonneSpecialisableSchema, { id: CARTE_DE_FIXTURE }, cat).success).toBe(true);
  });

  it('un objet dont un passif lit sa spécialisation déclare son registre (ADE II 04 l.468)', () => {
    const passive = [{ op: 'mitigateIncoming', mode: 'diviser', par: 2, groupe: { id: '$arg' } }];
    const [ecrit] = objet('creaturesVisees');
    expect(parserSousCatalogue(schema, [{ ...ecrit, passive }], catalogueDuProcessus()).success).toBe(true);
    expect(refus([{ ...ecrit, passive, specsSource: undefined }])).toEqual(['ingredients-de-fixture : un effet lit la spécialisation de l’exemplaire ($arg) ; l’objet déclare sa « specsSource ».']);
  });

  it('un registre hors des objets (Vents de magie) est refusé', () => {
    expect(refus(objet('winds'))).toEqual(['Option invalide : une valeur parmi "arcaneDomains"|"sorts"|"potions"|"remedes"|"poisons"|"metiers"|"lieuxDeLaCarte"|"creaturesVisees"|"creatures"|"difficulties" attendue']);
  });
});
