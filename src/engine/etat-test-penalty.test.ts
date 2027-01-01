import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { combatTestPenalty, combatTestPenaltyParts, conditionGating, testStatePenalty } from './porteeDUnTest';
import { conditionSeverity } from './pionsDEtat';
import { isOutOfAction, poserLEtat } from './poseDesEtats';
import { conditionModLines, baseTestModLines, defenseModifiers } from './modificateursDAttaque';
import { GRAPPLE_TEST_CTX } from './combat';
import { montantDe, type Combatant } from './types';
import { incomingAttackLines } from './ops/passifs';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { COND } from './etatsNommes';

const documents = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(documents);

function ajouter(c: Combatant, id: string, valeur = 1): void {
  poserLEtat(c, id, valeur, cat, { auteur: null });
}

const mk = (): Combatant => (blessuresSurLeProfil({
  id: 'x', name: 'X', camp: 'groupe', characteristics: {}, skills: [], talents: [], traits: [],
  conditions: [], activeEffects: [], liveTraits: [], weapons: [], armour: [],
  wounds: blessuresDeBase(10), advantage: elanFixe(0),
})) as unknown as Combatant;

it('fait jouer restrictions et pénalités de déplacement sous le seul catalogue reçu', () => {
  const id: string = 'gel-du-temoin';
  const source = { book: 'livre-de-base', page: 167 } as const;
  const etat = {
    id, type: 'etats', label: 'Gel du témoin', source, marqueCouleur: '#7799cc',
    nonCumulable: true,
    passive: [{ op: 'testMod', amount: -17, movementOnly: true }],
    gravite: 42,
  } satisfies NonNullable<LivreDeTest['etats.json']>[number];
  const competence = {
    id: 'athletisme', type: 'skills', label: 'Athlétisme', characteristic: 'agilite', acces: 'base', source,
  } as const;
  const avec = catalogueDeTest({
    'etats.json': [{ ...etat, gating: { action: 'none', cannotDefend: true, sansCouvertDeStructure: true, movement: 'crawl' } }],
    'skills.json': [{ ...competence, movement: true }],
  });
  const sans = catalogueDeTest({
    'etats.json': [{ ...etat, gating: { movement: 'half' } }],
    'skills.json': [{ ...competence, movement: false }],
  });
  const acteur = mk();
  poserLEtat(acteur, id, 2, avec, { auteur: 's' });
  expect(acteur.conditions).toEqual([{ id, value: 1, sourceId: 's' }]);
  expect(conditionGating(acteur, avec)).toEqual({ noAction: 'Gel du témoin', cannotDefend: true, sansCouvertDeStructure: true, movement: 'crawl', rampe: true, interdit: new Map(), competences: [], augmentationsIgnorees: false, determination: undefined, volInterdit: false, ambitions: new Set(), gratuitesPerdues: false, elanIntransmissible: undefined, armuresInterdites: [], indesarmable: false });
  expect(conditionSeverity(id, avec)).toBe(42);
  expect(isOutOfAction(acteur, avec)).toBe(false);
  const lignes = [{ label: 'Gel du témoin', value: -17, famille: 'jet', ref: { category: 'etats', id } }];
  expect(combatTestPenaltyParts(acteur, { skill: { id: 'athletisme' } }, avec)).toEqual(lignes);
  expect(testStatePenalty(acteur, { id: 'athletisme' }, {}, avec)).toBe(-17);
  expect(conditionGating(acteur, sans)).toEqual({ noAction: undefined, cannotDefend: false, sansCouvertDeStructure: false, movement: 'half', rampe: false, interdit: new Map(), competences: [], augmentationsIgnorees: false, determination: undefined, volInterdit: false, ambitions: new Set(), gratuitesPerdues: false, elanIntransmissible: undefined, armuresInterdites: [], indesarmable: false });
  expect(combatTestPenaltyParts(acteur, { skill: { id: 'athletisme' } }, sans)).toEqual([]);
  expect(testStatePenalty(acteur, { id: 'athletisme' }, {}, sans)).toBe(0);
  expect(combatTestPenaltyParts(acteur, { skill: { id: 'athletisme' } }, avec)).toEqual(lignes);
});

describe('Hémorragique : −10 par pion aux Tests de résistance aux infections (LDB 16 l.105, l.11, #1138)', () => {
  const saignant = (pions: number) => { const c = mk(); for (let i = 0; i < pions; i++) poserLEtat(c, COND.hemorragique, 1, cat, { auteur: null }); return c; };
  it('Blessure Purulente, Infection Mineure, Infection du Sang : −10 × pions', () => {
    for (const disease of ['blessure-purulente', 'infection-mineure', 'infection-du-sang']) {
      expect(combatTestPenalty(saignant(1), { skill: { id: 'resistance' }, disease }, cat)).toBe(-10);
      expect(combatTestPenalty(saignant(3), { skill: { id: 'resistance' }, disease }, cat)).toBe(-30);
      expect(testStatePenalty(saignant(2), { id: 'resistance' }, { disease }, cat)).toBe(-20);
    }
  });
  it('aucune pénalité hors de ces maladies, ni sans maladie au contexte', () => {
    expect(combatTestPenalty(saignant(2), { skill: { id: 'resistance' }, disease: 'pneumonie' }, cat)).toBe(0);
    expect(combatTestPenalty(saignant(2), { skill: { id: 'corps-a-corps' } }, cat)).toBe(0);
    expect(testStatePenalty(saignant(2), { id: 'resistance' }, {}, cat)).toBe(0);
  });
});

describe('pénalités de Test d’État lues en DONNÉES (etats.json passive testMod)', () => {
  describe('combat (combatTestPenalty)', () => {
    it('Sonné → −10', () => { const c = mk(); ajouter(c, COND.sonne); expect(combatTestPenalty(c, {}, cat)).toBe(-10); });
    it('Exténué ×2 → −20 (perStack)', () => { const c = mk(); ajouter(c, COND.extenue); ajouter(c, COND.extenue); expect(combatTestPenalty(c, {}, cat)).toBe(-20); });
    it('non-cumul (LDB 16 l.13) : Sonné + Exténué×3 → le PIRE seul (−30)', () => {
      const c = mk(); ajouter(c, COND.sonne); ajouter(c, COND.extenue); ajouter(c, COND.extenue); ajouter(c, COND.extenue);
      expect(combatTestPenalty(c, {}, cat)).toBe(-30);
    });
    it('Aveuglé → −10 aux Tests d’Arme et d’Esquive, 0 à un Test sans la vue (LDB 16 l.45)', () => {
      const c = mk(); ajouter(c, COND.aveugle);
      expect(combatTestPenalty(c, { skill: { id: 'corps-a-corps' } }, cat)).toBe(-10);
      expect(combatTestPenalty(c, { skill: { id: 'esquive' } }, cat)).toBe(-10);
      expect(combatTestPenalty(c, { skill: { id: 'resistance' } }, cat)).toBe(0);
    });
    it('À Terre → 0 (pénalité de DÉPLACEMENT, pas un Test de combat)', () => { const c = mk(); ajouter(c, COND.aTerre); expect(combatTestPenalty(c, {}, cat)).toBe(0); });
    it('Assourdi → 0 en combat (pénalité d’AUDITION, pas un Test de combat — LDB 16 l.29)', () => { const c = mk(); ajouter(c, COND.assourdi); expect(combatTestPenalty(c, {}, cat)).toBe(0); });
  });
  describe('hors combat (testStatePenalty)', () => {
    it('Aveuglé → −10 à la Perception par la vue, 0 par l’ouïe (LDB 16 l.45)', () => {
      const c = mk(); ajouter(c, COND.aveugle);
      expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(-10);
      expect(testStatePenalty(c, { id: 'perception' }, { sense: 'vue' }, cat)).toBe(-10);
      expect(testStatePenalty(c, { id: 'perception' }, { sense: 'ouie' }, cat)).toBe(0);
      expect(testStatePenalty(c, { id: 'charme' }, {}, cat)).toBe(0);
    });
    it('Assourdi → 0 à la Perception par la vue (LDB 16 l.29)', () => { const c = mk(); ajouter(c, COND.assourdi); expect(testStatePenalty(c, { id: 'perception' }, { sense: 'vue' }, cat)).toBe(0); });
    it('À Terre → −20 sur un Test de DÉPLACEMENT (Athlétisme)', () => { const c = mk(); ajouter(c, COND.aTerre); expect(testStatePenalty(c, { id: 'athletisme' }, {}, cat)).toBe(-20); });
    it('À Terre → 0 sur un Test NON-déplacement (Perception)', () => { const c = mk(); ajouter(c, COND.aTerre); expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(0); });
    it('Brisé → −10 sauf course/dissimulation', () => {
      const c = mk(); ajouter(c, COND.brise);
      expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(-10);
      expect(testStatePenalty(c, { id: 'athletisme' }, {}, cat)).toBe(0);
      expect(testStatePenalty(c, { id: 'discretion' }, {}, cat)).toBe(0);
    });
    it('Empêtré → −10 sur un Test de déplacement seulement', () => {
      const c = mk(); ajouter(c, COND.empetre);
      expect(testStatePenalty(c, { id: 'escalade' }, {}, cat)).toBe(-10);
      expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(0);
    });
    it('Assourdi → −10 sur un Test d’AUDITION (Perception) seulement (LDB 16 l.29)', () => {
      const c = mk(); ajouter(c, COND.assourdi);
      expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(-10); // Perception = hearing:true
      expect(testStatePenalty(c, { id: 'athletisme' }, {}, cat)).toBe(0); // pas un Test d'audition
    });
  });
  // Cumul du MÊME État : les pénalités s'additionnent (LDB 16 l.11) — le « pire seul » (l.13) ne
  // départage que des États DIFFÉRENTS, après multiplication par les pions.
  describe('cumul du même État (perStack, LDB 16 l.11)', () => {
    it('Brisé ×3 → −30 (combat ET hors combat), sauf course/dissimulation', () => {
      const c = mk(); ajouter(c, COND.brise); ajouter(c, COND.brise); ajouter(c, COND.brise);
      expect(combatTestPenalty(c, {}, cat)).toBe(-30);
      expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(-30);
      expect(testStatePenalty(c, { id: 'athletisme' }, {}, cat)).toBe(0);
      expect(testStatePenalty(c, { id: 'discretion' }, {}, cat)).toBe(0);
    });
    it('Sonné ×2 → −20', () => {
      const c = mk(); ajouter(c, COND.sonne); ajouter(c, COND.sonne);
      expect(combatTestPenalty(c, {}, cat)).toBe(-20);
    });
    it('Empoisonné ×3 → −30', () => {
      const c = mk(); poserLEtat(c, COND.empoisonne, 1, cat, { auteur: null }); poserLEtat(c, COND.empoisonne, 1, cat, { auteur: null }); poserLEtat(c, COND.empoisonne, 1, cat, { auteur: null });
      expect(combatTestPenalty(c, {}, cat)).toBe(-30);
    });
    it('Aveuglé ×2 → −20 à un Test d’Arme', () => {
      const c = mk(); ajouter(c, COND.aveugle); ajouter(c, COND.aveugle);
      expect(combatTestPenalty(c, { skill: { id: 'corps-a-corps' } }, cat)).toBe(-20);
    });
    it('Assourdi ×2 → −20 sur un Test d’audition', () => {
      const c = mk(); ajouter(c, COND.assourdi); ajouter(c, COND.assourdi);
      expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(-20);
    });
    it('Empêtré ×2 → −20 sur un Test de déplacement', () => {
      const c = mk(); ajouter(c, COND.empetre); ajouter(c, COND.empetre);
      expect(testStatePenalty(c, { id: 'escalade' }, {}, cat)).toBe(-20);
    });
    it('Assourdi ×3 : le bonus de flanc/dos reste +10 (LDB 16 l.29)', () => {
      const c = mk(); ajouter(c, COND.assourdi); ajouter(c, COND.assourdi); ajouter(c, COND.assourdi);
      expect(incomingAttackLines(c, 'melee', { flankRear: true }, cat).reduce((n, l) => n + montantDe(l), 0)).toBe(10);
    });
    it('À Terre ne se cumule pas (LDB 16 l.37) : 2 pions → toujours −20', () => {
      const c = mk(); ajouter(c, COND.aTerre); ajouter(c, COND.aTerre);
      expect(testStatePenalty(c, { id: 'athletisme' }, {}, cat)).toBe(-20);
    });
    it('MIXTE : Brisé ×3 + Sonné ×1 → −30 (le pire POOL après ×pions, LDB 16 l.13)', () => {
      const c = mk(); ajouter(c, COND.brise); ajouter(c, COND.brise); ajouter(c, COND.brise); ajouter(c, COND.sonne);
      expect(combatTestPenalty(c, {}, cat)).toBe(-30);
      expect(testStatePenalty(c, { id: 'perception' }, {}, cat)).toBe(-30);
    });
  });
  // TÉMOIN INVERSE : c'est la DONNÉE (`perStack` de l'entrée) qui gouverne le cumul, pas le code.
  it('la donnée gouverne : sans `perStack` sur l’entrée `brise`, Brisé ×3 retombe à −10', () => {
    const brise = entreeDe('etats', COND.brise, cat)!;
    expect(brise.perStack).toBe(true);
    const sansCumul = catalogueDeTest({
      ...documents,
      'etats.json': documents['etats.json']?.map((etat) =>
        etat.id === COND.brise ? { ...etat, perStack: undefined } : etat),
    });
    const c = mk();
    ajouter(c, COND.brise);
    ajouter(c, COND.brise);
    ajouter(c, COND.brise);
    expect(combatTestPenalty(c, {}, sansCumul)).toBe(-10);
    expect(combatTestPenalty(c, {}, cat)).toBe(-30);
  });
});

/**
 * CONTRAT (ref #1117 L4) — une pénalité d'État se rend au NOM de l'État qui l'octroie (« Brisé »,
 * « Sonné »), jamais sous une étiquette de famille (« État »), et porte son renvoi Codex (le popover
 * de `ModChip` naît de `ModLine.ref`). Le pool non-cumul (LDB 16 l.13) rend UNE ligne : celle du gagnant.
 */
describe('composantes NOMMÉES de la pénalité de Test (combatTestPenaltyParts)', () => {
  const nommee = (category: string, id: string, value: number) => ({ label: refLabel(category, { id }, undefined, cat), value, famille: 'jet', ref: { category, id } });
  it('Brisé ×3 seul → une ligne « Brisé » −30, liée à sa fiche d’État', () => {
    const c = mk(); ajouter(c, COND.brise); ajouter(c, COND.brise); ajouter(c, COND.brise);
    expect(combatTestPenaltyParts(c, {}, cat)).toEqual([nommee('etats', 'brise', -30)]);
  });

  it('mixte Brisé ×3 + Sonné : le PIRE seul, et c’est LUI qui est nommé (−30 Brisé, pas « État »)', () => {
    const c = mk(); ajouter(c, COND.sonne);
    ajouter(c, COND.brise); ajouter(c, COND.brise); ajouter(c, COND.brise);
    expect(combatTestPenaltyParts(c, {}, cat)).toEqual([nommee('etats', 'brise', -30)]);
  });

  it('Sonné seul → « Sonné » −10', () => {
    const c = mk(); ajouter(c, COND.sonne);
    expect(combatTestPenaltyParts(c, {}, cat)).toEqual([nommee('etats', 'sonne', -10)]);
  });

  it('ex æquo (Sonné −10 puis Empoisonné −10) : départage DÉTERMINISTE — le premier collecté', () => {
    const c = mk(); ajouter(c, COND.sonne); poserLEtat(c, COND.empoisonne, 1, cat, { auteur: null });
    expect(combatTestPenaltyParts(c, {}, cat).map((p) => p.ref)).toEqual([{ category: 'etats', id: 'sonne' }]);
    const c2 = mk(); poserLEtat(c2, COND.empoisonne, 1, cat, { auteur: null }); ajouter(c2, COND.sonne);
    expect(combatTestPenaltyParts(c2, {}, cat).map((p) => p.ref)).toEqual([{ category: 'etats', id: 'empoisonne' }]);
  });

  it('AURA de trait (Perturbant −20 projeté dans passifsProjetes) : nommée par SON trait, à côté de l’État (pools distincts, LDB 85 l.262)', () => {
    const c = mk(); ajouter(c, COND.sonne);
    c.passifsProjetes = [{ op: { op: 'testMod', amount: -20 }, src: { category: 'traits', id: 'perturbant' } }];
    expect(combatTestPenaltyParts(c, {}, cat)).toEqual([nommee('etats', 'sonne', -10), nommee('traits', 'perturbant', -20)]);
  });

  it('ce qui STACKE garde SA ligne : l’effet actif n’est pas fondu dans celle de l’État', () => {
    const c = mk(); ajouter(c, COND.sonne);
    const malediction = { label: 'Malédiction de malchance', bonus: 0, duration: { scale: 'rounds' as const, left: 3 }, testMod: -10, source: { kind: 'sort' as const, id: 'malediction-de-malchance' } };
    c.activeEffects = [malediction];
    expect(combatTestPenaltyParts(c, {}, cat)).toEqual([
      nommee('etats', 'sonne', -10),
      { label: malediction.label, value: -10, famille: 'jet', ref: { category: 'spells', id: 'malediction-de-malchance' } },
    ]);
    expect(combatTestPenalty(c, {}, cat)).toBe(-20); // la Σ des composantes = la valeur roulée
  });

  it('les trois producteurs servent ces MÊMES lignes (source unique conditionModLines)', () => {
    const c = mk(); ajouter(c, COND.brise);
    const expected = nommee('etats', 'brise', -10);
    expect(conditionModLines(c)).toContainEqual(expected);
    expect(baseTestModLines(c)).toContainEqual(expected);
    expect(defenseModifiers(c, 'esquive', undefined, undefined, cat).mods).toContainEqual(expected);
  });

  it('identité DÉBRANCHÉE : la chip retombe MUETTE, sur la nature de SA famille — jamais celle d’une autre', () => {
    const aura = mk();
    aura.passifsProjetes = [{ op: { op: 'testMod', amount: -20 } }]; // op projetée sans son trait émetteur
    // Une aura est un TRAIT : dégradée, elle ne s'annonce pas « État » (le gate `ignoreStatePenalties`
    // ne l'annule d'ailleurs pas, LDB 42) — le joueur lirait une règle qui ne la gouverne pas.
    expect(combatTestPenaltyParts(aura, {}, cat)).toEqual([{ label: t('cond.natureAura'), value: -20, famille: 'jet', ref: undefined }]);
    // Et une aura IDENTIFIÉE à côté d'un État : chacun garde son nom.
    const mixte = mk(); ajouter(mixte, COND.sonne);
    mixte.passifsProjetes = [{ op: { op: 'testMod', amount: -20 }, src: { category: 'traits', id: 'perturbant' } }];
    expect(combatTestPenaltyParts(mixte, {}, cat).map((p) => p.ref)).toEqual([{ category: 'etats', id: 'sonne' }, { category: 'traits', id: 'perturbant' }]);
  });
});

describe('pools distincts, sommés entre eux (LDB 14 l.93)', () => {
  const effet = (id: string, kind: 'sort' | 'objet', testMod: number) => ({ label: id, bonus: 0, duration: { scale: 'rounds', left: 3 }, source: { kind, id }, testMod });
  it('testMod global de Sorts : la pire pénalité seule (LDB 46 l.122)', () => {
    const c = mk(); c.activeEffects = [effet('s1', 'sort', -10), effet('s2', 'sort', -20)] as never;
    expect(combatTestPenalty(c, {}, cat)).toBe(-20);
    expect(testStatePenalty(c, { id: 'charme' }, {}, cat)).toBe(-20);
  });
  it('l’aura d’un Sort s’ajoute à celle d’un Trait, et entre dans le pool des Sorts (LDB 46 l.122 ; LDB 85 l.262)', () => {
    const c = mk();
    const auraDe = (category: string, id: string) => ({ op: { op: 'testMod', amount: -20 }, label: id, src: { category, id } });
    c.passifsProjetes = [auraDe('traits', 'perturbant'), auraDe('spells', 's1')] as never;
    expect(combatTestPenalty(c, {}, cat)).toBe(-40);
    c.activeEffects = [effet('s2', 'sort', -10)] as never;
    expect(combatTestPenalty(c, {}, cat)).toBe(-40);
  });
  it('testMod global d’un objet et d’un Sort : sommés', () => {
    const c = mk(); c.activeEffects = [effet('o', 'objet', -10), effet('s', 'sort', -10)] as never;
    expect(combatTestPenalty(c, {}, cat)).toBe(-20);
  });
  it('testMod borné à des Groupes : seulement face à l’un d’eux (DSLF 060 l.49)', () => {
    const c = mk(); c.activeEffects = [{ ...effet('g', 'objet', 10), testModGroupes: ['groupe-de-fixture'] }] as never;
    const face = (vsGroups?: string[]) => testStatePenalty(c, { id: 'charme' }, { vsGroups }, cat);
    expect([face(['groupe-de-fixture', 'autre']), face(['autre']), face()]).toEqual([10, 0, 0]);
  });
  it('aura : son propre pool (« une seule fois », LDB 85 l.262), sommé avec le pool des États (LDB 16 l.13)', () => {
    const c = mk(); ajouter(c, COND.sonne);
    c.passifsProjetes = [{ op: { op: 'testMod', amount: -20 } }, { op: { op: 'testMod', amount: -20 } }] as never;
    expect(combatTestPenalty(c, {}, cat)).toBe(-30);
  });
});

describe('pénalités de déplacement en combat (LDB 16 l.35, l.64 ; LDB 14 l.77)', () => {
  it('À Terre : −20 à l’Esquive, 0 à un Test d’Arme', () => {
    const c = mk(); ajouter(c, COND.aTerre);
    expect(combatTestPenalty(c, { skill: { id: 'esquive' } }, cat)).toBe(-20);
    expect(combatTestPenalty(c, { skill: { id: 'corps-a-corps' } }, cat)).toBe(0);
  });
  it('Empêtré : −10 au Test de Force d’Empoignade', () => {
    const c = mk(); ajouter(c, COND.empetre);
    expect(baseTestModLines(c, 'force', GRAPPLE_TEST_CTX, catalogueDuProcessus()).reduce((n, l) => n + l.value, 0)).toBe(-10);
    expect(baseTestModLines(c, 'force', {}, catalogueDuProcessus()).reduce((n, l) => n + l.value, 0)).toBe(0);
  });
});
