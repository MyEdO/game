/**
 * Le JET (`jetSchema`, LDB 12 l.7, l.137) est UNE forme de la grammaire : le Test de flux, la
 * récupération d'un État et la racine d'un jeu de taverne la COMPOSENT — mêmes nœuds, jamais une copie.
 * La DÉCISION d'un Test (`decisionDuTestSchema`, #1874) l'est aussi : le Test de flux et le Test étendu la composent ;
 * le Test FIXE (`testFixeSchema`) n'en porte aucun champ.
 */
import tables from '../../tables.json';
import { describe, expect, it } from 'vitest';
import {
  decisionDuTestSchema,
  flowTestDeSceneSchema,
  flowTestSchema,
  testDeSceneSansVoiesSchema,
  testDeSceneSchema,
  testEtenduSchema,
  testFixeDEquipageSchema,
  testFixeSchema,
} from './mecanique/tests';
import {
  extendedTestSchema,
  OP_DEFS,
} from './mecanique/opsRecursives';
import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { jetSchema } from './mecanique/valeursDOp';
import { REGIMES_DE_SCENE } from './mecanique/regimes';
import { sceneEffectZoneSchema } from '../defs-scenes/scene';
import { coDescendre, enfantsDe } from './descente';
import { DEFS_DE_DOCUMENT, noeudDeLEntree, noeudObjet, validateDataset } from '../validate';
import { etats } from '../../index';
import tavernGames from '../../tavernGames.json';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';

/** L'infestation est une op de navire : seule la famille de scène l'exprime (#5663). */
const opDeScene = mecaniqueDe(REGIMES_DE_SCENE).gameOp;

const champ = (noeud: unknown, cle: string): unknown => enfantsDe(noeudObjet(noeud)).find((e) => e.cle === cle)?.noeud;
const CLES = ['skill', 'characteristic', 'difficulty'] as const;

describe('jetSchema — une forme, trois porteurs', () => {
  it('le Test de flux compose le jet', () => {
    for (const cle of CLES) expect(champ(flowTestSchema, cle), cle).toBe(champ(jetSchema, cle));
  });

  it('la récupération d’un État compose le jet', () => {
    const etat = etats.find((e) => e.recover);
    if (!etat) throw new Error('aucun État ne porte de récupération (`recover`)');
    const recover = champ(noeudDeLEntree('etats', etat, catalogueDuProcessus()), 'recover');
    for (const cle of CLES) expect(champ(recover, cle), cle).toBe(champ(jetSchema, cle));
  });

  it('la racine d’un jeu de taverne compose le jet', () => {
    const racine = noeudDeLEntree('tavernGames', tavernGames[0], catalogueDuProcessus());
    for (const cle of CLES) expect(champ(racine, cle), cle).toBe(champ(jetSchema, cle));
  });
});

type ChampDeDecision = keyof typeof decisionDuTestSchema.shape;
const CHAMPS_DE_DECISION = Object.keys(decisionDuTestSchema.shape) as ChampDeDecision[];

describe('decisionDuTestSchema — une décision, deux porteurs', () => {
  it('le Test étendu exige le même sujet que le Test de flux (LDB 12 l.7, l.172-174)', () => {
    const effet = { type: 'extendedTest', label: 'Test étendu', difficulty: 'intermediaire', drCible: 5 };
    expect(parserSousCatalogue(extendedTestSchema, { ...effet, skill: { id: 'crochetage' } }, catalogueDuProcessus()).success).toBe(true);
    expect(extendedTestSchema.safeParse(effet).error?.issues).toContainEqual(
      expect.objectContaining({ code: 'custom', path: ['skill'] }),
    );
  });

  it('le Test de flux et le Test étendu composent la décision et le jet', () => {
    for (const cle of CHAMPS_DE_DECISION) {
      expect(champ(flowTestSchema, cle), cle).toBe(champ(decisionDuTestSchema, cle));
      expect(champ(extendedTestSchema, cle), cle).toBe(champ(decisionDuTestSchema, cle));
    }
    for (const cle of CLES) expect(champ(extendedTestSchema, cle), cle).toBe(champ(jetSchema, cle));
  });
});

describe('testEtenduSchema — un Test étendu, trois porteurs (LDB 12 l.172-174)', () => {
  it.each([
    ['le Test étendu de scène', extendedTestSchema, ['difficulty', 'stake']],
    ['l’op du Test étendu en route', OP_DEFS.testEtenduEnRoute, []],
    ['l’op du Test étendu de chacun', OP_DEFS.testEtenduDeChacun, []],
  ] as const)('%s en compose chaque champ', (_porteur, schema, facultatifs) => {
    for (const cle of Object.keys(testEtenduSchema.shape)) {
      const sien = champ(schema, cle);
      expect((facultatifs as readonly string[]).includes(cle) ? enfantsDe(sien)[0]?.noeud : sien, cle).toBe(champ(testEtenduSchema, cle));
    }
  });
});

/** Une valeur VALIDE de chaque champ de décision : le Test de flux l'accepte, le Test fixe refuse la clé. */
const DECISION_VALIDE: Record<ChampDeDecision, unknown> = {
  when: { kind: 'always' },
  onlyGroups: ['nain'],
  exceptGroups: ['nain'],
  difficultyBy: [{ when: { kind: 'always' }, difficulty: 'facile' }],
  easierIf: { hasSkill: { id: 'athletisme' } },
};
const TEST_MINIMAL = { skill: { id: 'athletisme' }, difficulty: 'intermediaire' };

/** Chaque document qui compose `testFixeSchema`, avec le chemin de donnée de son premier Test fixe. */
const PORTEURS_FIXES = DEFS_DE_DOCUMENT.flatMap((def) => {
  const donnee: unknown = JSON.parse(readFileSync(join(process.cwd(), def.root, def.file), 'utf8'));
  let chemin: readonly (string | number)[] | undefined;
  coDescendre(def.schema, donnee, (p) => {
    // Une variante complète déclare `test: null` pour l'absent (#6165) : aucun Test fixe à y altérer.
    if (!p.noeuds.includes(testFixeSchema) || p.valeur === null) return;
    chemin = p.chemin;
    return 'arreter';
  });
  return chemin ? [{ fichier: def.file, donnee, chemin }] : [];
});

/** La valeur au `chemin` de `donnee`. */
const auChemin = (donnee: unknown, chemin: readonly (string | number)[]): unknown => chemin.reduce<unknown>((v, pas) => Reflect.get(Object(v), pas), donnee);

describe('testFixeSchema — aucun champ de décision', () => {
  it('un Test fixe minimal refuse chaque champ de `decisionDuTestSchema` que le Test de flux accepte', () => {
    expect(parserSousCatalogue(testFixeSchema, TEST_MINIMAL, catalogueDuProcessus()).success).toBe(true);
    for (const cle of CHAMPS_DE_DECISION) {
      const avec = { ...TEST_MINIMAL, [cle]: DECISION_VALIDE[cle] };
      expect(parserSousCatalogue(flowTestSchema, avec, catalogueDuProcessus()).success, `Test de flux + ${cle}`).toBe(true);
      expect(parserSousCatalogue(testFixeSchema, avec, catalogueDuProcessus()).success, `Test fixe + ${cle}`).toBe(false);
    }
  });

  it('la donnée réelle compose le Test fixe', () => {
    expect(PORTEURS_FIXES.length).toBeGreaterThan(0);
  });

  it.each(PORTEURS_FIXES)('$fichier : le Test fixe d’un porteur réel refuse chaque champ de décision', ({ fichier, donnee, chemin }) => {
    expect(validateDataset(fichier, donnee, catalogueDuProcessus()), 'témoin').toBeNull();
    for (const cle of CHAMPS_DE_DECISION) {
      const copie: unknown = structuredClone(donnee);
      Reflect.set(Object(auChemin(copie, chemin)), cle, DECISION_VALIDE[cle]);
      expect(validateDataset(fichier, copie, catalogueDuProcessus()) ?? '', `${fichier} + ${cle}`).toContain(`"${cle}"`);
    }
  });
});

describe('Test fixe d’équipage (MDG 73 l.43-49, MDG 79 l.65, l.69)', () => {
  /** Le type d'équipage, lui, se restreint aux types qui déclarent leurs heures par Test : `ops-de-scene.test.ts`. */
  it('la difficulté reprend le nœud du Test fixe et du Flow', () => {
    expect(testFixeDEquipageSchema.shape.difficulty).toBe(testFixeSchema.shape.difficulty.unwrap());
    expect(testFixeDEquipageSchema.shape.difficulty).toBe(flowTestSchema.shape.difficulty.unwrap());
  });

  it.each([
    ['infestation-de-rats-geants', 'complexe', 25],
    ['infestation-de-rats', 'intermediaire', 10],
  ])('%s compose le Test fixe et garde ses Flows', (id, difficulty, drCible) => {
    const rangees = tables.find((t) => t.id === 'evenements-de-bord')?.entries as readonly { id: string; consequence?: { effet?: { ops?: { op: string }[] } } }[] | undefined;
    const evenement = rangees?.find((e) => e.id === id);
    const op = jugerSousCatalogue(catalogueDuProcessus(), () => opDeScene.parse(evenement?.consequence?.effet?.ops?.find((o) => o.op === 'infestation')));
    if (op.op !== 'infestation') throw new Error('opération d’infestation introuvable');
    expect(op).toMatchObject({
      test: { crewTestType: 'extermination-nuisibles', difficulty }, drCible, chaqueNuit: {}, surDRNegatif: {},
    });

    const { test, ...charge } = op;
    expect(parserSousCatalogue(opDeScene, { ...charge, crewTestType: { id: test.crewTestType }, difficulty }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { ...op, test: { ...test, crewTestType: { id: test.crewTestType } } }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { ...op, test: { crewTestType: test.crewTestType } }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { ...op, test: { ...test, crewTestType: 'inconnu' } }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { ...op, test: { ...test, when: DECISION_VALIDE.when } }, catalogueDuProcessus()).success).toBe(false);
  });
});

describe.each(['argDifficulty', 'argGroup'])('%s — au seul Test de flux', (marqueur) => {
  it('le Test de flux le porte ; le Test de scène et le Test fixe, non', () => {
    expect(champ(flowTestSchema, marqueur)).toBeDefined();
    expect(champ(testDeSceneSchema, marqueur)).toBeUndefined();
    expect(champ(testFixeSchema, marqueur)).toBeUndefined();
  });
});

describe('`ou` — le Test « de X ou de Y » du Test de scène ; EDOC 050 l.9', () => {
  const cat = catalogueDuProcessus();
  const OU = { skill: { id: 'orientation' }, difficulty: 'intermediaire', ou: [{ skill: { id: 'savoir' }, duLieu: true }] };
  const messages = (schema: Parameters<typeof parserSousCatalogue>[0], test: object): string[] => {
    const r = parserSousCatalogue(schema, test, cat);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  const SCHEMAS = [['le Test de flux de scène', flowTestDeSceneSchema], ['le Test de scène', testDeSceneSchema]] as const;

  it.each(SCHEMAS)('%s admet le Savoir du lieu, seul ou en voie', (_, schema) => {
    expect(messages(schema, OU)).toEqual([]);
    expect(messages(schema, { skill: { id: 'savoir' }, difficulty: 'intermediaire', duLieu: true })).toEqual([]);
  });

  it('seuls le Test de flux de scène et le Test de scène portent `ou`', () => {
    expect([flowTestDeSceneSchema, testDeSceneSchema, flowTestSchema, testFixeSchema, testDeSceneSansVoiesSchema].map((s) => champ(s, 'ou') !== undefined)).toEqual([true, true, false, false, false]);
  });

  it('le Test de traversée d’une zone d’effet (`crossTest`), que le combat joue sans lire `ou`, refuse `ou` au parse', () => {
    const zone = { id: 'z', label: 'Ronces', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 } };
    expect(messages(sceneEffectZoneSchema, { ...zone, crossTest: { skill: { id: 'orientation' }, difficulty: 'intermediaire' } })).toEqual([]);
    expect(messages(sceneEffectZoneSchema, { ...zone, crossTest: OU })).toEqual(['Clé non reconnue : "ou"']);
  });

  it('une voie porte sa Difficulté propre, le Test fait par un seul ou par chaque héros ; CRB 040 l.5 ; Lustria 83 l.117', () => {
    const VOIE = { ...OU, ou: [{ skill: { id: 'savoir' }, duLieu: true, difficulty: 'accessible' }] };
    expect(messages(flowTestDeSceneSchema, { ...VOIE, chacun: 'pourSoi' })).toEqual([]);
    expect(messages(flowTestDeSceneSchema, VOIE)).toEqual([]);
  });

  it.each([
    ['crewTestType', flowTestDeSceneSchema, { crewTestType: 'affaler', stake: { key: { dataset: 'voyage', kind: 'equipage-affaler-ouragan', entryId: 'ouragan', entryCategory: 'effectTableRows' } } }],
    ['vsStatus', testDeSceneSchema, { vsStatus: { tier: 'argent', standing: 2 } }],
    ['vsGroups', testDeSceneSchema, { vsGroups: ['elfe'] }],
    ['opposed', testDeSceneSchema, { opposed: { attacker: 'force', adversaire: { id: 'homme-du-guet' } } }],
  ] as const)('`ou` et `duLieu` excluent `%s`', (cle, schema, ajout) => {
    for (const voies of [OU, { skill: { id: 'savoir' }, difficulty: 'intermediaire', duLieu: true }])
      expect(messages(schema, { ...voies, ...ajout })).toContain(`Test à voies : \`ou\` et \`duLieu\` excluent \`${cle}\`.`);
  });

  it.each([
    ['une Compétence spécialisée', { skill: { id: 'savoir', spec: 'reikland' }, duLieu: true }],
    ['une voie sans Compétence', { duLieu: true }],
    ['une Caractéristique', { skill: { id: 'savoir' }, characteristic: 'intelligence', duLieu: true }],
  ])('`duLieu` sur %s est refusé : le gabarit est une Compétence nue', (_, voie) => {
    expect(messages(testDeSceneSchema, { ...OU, ou: [voie] }).some((m) => m.startsWith('`duLieu`'))).toBe(true);
    expect(messages(testDeSceneSchema, { difficulty: 'intermediaire', ...voie }).some((m) => m.startsWith('`duLieu`'))).toBe(true);
  });
});

describe('`secret` — le Test que le noyau tire sans fenêtre ; LDB 23 l.116, CRB 048 l.90', () => {
  const messages = (test: object): string[] => {
    const r = parserSousCatalogue(testDeSceneSchema, { skill: { id: 'savoir' }, difficulty: 'intermediaire', secret: true, ...test }, catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  it('le Test de scène le porte, sans choix, sans autre jeteur ni dé de plus', () => {
    expect(messages({})).toEqual([]);
    expect(messages({ chacun: 'pourSoi' })).toContain('Test secret : `secret` exclut `chacun`.');
    expect(messages({ opposed: { attacker: 'force', adversaire: { id: 'homme-du-guet' } } })).toContain('Test secret : `secret` exclut `opposed`.');
  });
});

describe('`requireSL` — jamais sur un Test opposé ; LDB 12 l.160, ZI 13 l.51', () => {
  const oppose = (opposed: object) => ({ ...TEST_MINIMAL, opposed: { attacker: 'force', ...opposed } });
  it.each([['le Test de flux', flowTestSchema, oppose({})], ['le Test fixe', testFixeSchema, oppose({})], ['le Test de scène', testDeSceneSchema, oppose({ adversaire: { id: 'homme-du-guet' } })]] as const)('%s refuse `requireSL` avec `opposed`', (_, schema, OPPOSE) => {
    expect(parserSousCatalogue(schema, OPPOSE, catalogueDuProcessus()).success, 'témoin opposé').toBe(true);
    expect(parserSousCatalogue(schema, { ...TEST_MINIMAL, drRequis: 2 }, catalogueDuProcessus()).success, 'témoin à DR requis').toBe(true);
    const r = parserSousCatalogue(schema, { ...OPPOSE, drRequis: 2 }, catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => i.path.join('.'))).toEqual(['drRequis']);
  });
});
