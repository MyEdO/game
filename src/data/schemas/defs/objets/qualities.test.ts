/**
 * #6816 — une Qualité d'un livre du cœur 4e dit sa forme au cœur 5e par sa variante (CRB 086-087, CRB 084) ; le schéma
 * refuse au chargement celle qui ne la dit pas. Clément, #1816, 2026-09-18.
 * #738 — `artefacts` et `confere` d'une capacité magique ; l'argument d'une Qualité et sa source. ADE II 21 l.25-36, l.118-133, l.214
 */
import { describe, expect, it } from 'vitest';
import { schema } from './qualities';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { gameOpSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { qualityRefSchema } from '../../grammaire/reference';

const LIVRE_4E = { id: 'livre-du-coeur-4e', type: 'books', label: 'Livre du cœur 4e', abbr: 'L4', langue: 'VF', folder: null, coeur: '4e' } as const;
const SUPPLEMENT = { id: 'supplement-sans-coeur', type: 'books', label: 'Supplément', abbr: 'SUP', langue: 'VF', folder: null } as const;
const LIVRE_5E = { id: 'livre-du-coeur-5e', type: 'books', label: 'Livre du cœur 5e', abbr: 'L5', langue: 'VO', folder: null, coeur: '5e' } as const;
const cat = catalogueDeTest({ 'books.json': [LIVRE_4E, SUPPLEMENT, LIVRE_5E] });

const qualite = (book: string, variants?: unknown[]) => ({
  id: 'qualite-de-fixture', type: 'qualities', label: 'Qualité de fixture', polarite: 'atout', subType: 'objet', desc: 'Qualité de fixture.',
  source: { book, page: 1 }, ...(variants ? { variants } : {}),
});
const messages = (doc: unknown[]): string[] => {
  const r = parserSousCatalogue(schema, doc, cat);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('qualities.json — forme au cœur 5e d’une Qualité du cœur 4e (#6816)', () => {
  it('une Qualité du cœur 4e sans variante du cœur 5e est refusée', () => {
    expect(messages([qualite(LIVRE_4E.id)])).toEqual(['Qualité « qualite-de-fixture » du cœur 4e : sa variante du cœur 5e dit sa forme au CRB.']);
  });
  it('sa variante du cœur 5e, même d’identité, la rend admise', () => {
    expect(messages([qualite(LIVRE_4E.id, [{ when: { coeur: '5e' }, source: { book: LIVRE_5E.id, page: 2 } }])])).toEqual([]);
  });
  it('une Qualité d’un supplément ou du cœur 5e n’a pas à la dire', () => {
    expect(messages([qualite(SUPPLEMENT.id), { ...qualite(LIVRE_5E.id), id: 'qualite-du-coeur-5e' }])).toEqual([]);
  });
});

describe('qualities.json — genres d’artefact et Qualités conférées (ADE II 21 l.25-36, l.214, #738)', () => {
  const q = (id: string, champs: object = {}) => ({ ...qualite(SUPPLEMENT.id), id, ...champs });
  const avec = catalogueDeTest({
    'books.json': [SUPPLEMENT],
    'artefacts.json': [{ id: 'genre-738', type: 'artefacts', label: 'Genre', accord: 'masculin', nomInconnu: 'Objet', source: { book: SUPPLEMENT.id, page: 1 } }],
    'qualities.json': [q('simple-738'), q('conferante-738', { confere: [{ id: 'simple-738' }] })] as never,
  });
  const refus = (doc: unknown[]): string[] => {
    const r = parserSousCatalogue(schema, doc, avec);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  const genres = { artefacts: ['genre-738'] };

  it('`artefacts` sans la capacité `objetMagique` est refusé, avec elle admis', () => {
    expect(refus([q('capacite-738', genres)])).toEqual(['Qualité « capacite-738 » : seule une capacité magique (« objetMagique ») nomme des genres d’artefact.']);
    expect(refus([q('capacite-738', { ...genres, capabilities: { objetMagique: true } })])).toEqual([]);
  });
  it('un genre d’artefact inconnu est refusé', () => {
    expect(refus([q('capacite-738', { artefacts: ['inconnu-738'], capabilities: { objetMagique: true } })])).toHaveLength(1);
  });
  it('une Qualité conférée qui en confère elle-même est refusée, une Qualité simple admise', () => {
    expect(refus([q('capacite-738', { confere: [{ id: 'conferante-738' }] })])).toEqual(['Qualité « capacite-738 » : « conferante-738 » confère elle-même des Qualités, elle ne peut être conférée.']);
    expect(refus([q('capacite-738', { confere: [{ id: 'simple-738' }] })])).toEqual([]);
  });
});

describe('qualities.json — les runes naines (DPG 33 l.19, l.43 ; #7464)', () => {
  const source = { book: SUPPLEMENT.id, page: 1 };
  const genre = (id: string, champs: object = {}) => ({ id, type: 'artefacts', label: id, accord: 'masculin', source, ...champs });
  const avec = catalogueDeTest({
    'books.json': [SUPPLEMENT],
    'artefacts.json': [genre('genre-ordinaire', { nomInconnu: 'Objet' }), genre('genre-runique', { runique: { supports: { groupes: ['base'] } } }), genre('genre-a-rayon', { runique: { supports: { groupes: ['base'] }, radiusM: 6 } })] as never,
    'talents.json': [{ id: 'talent-7464', type: 'talents', label: 'Talent', max: 1, desc: '', source }] as never,
    'traits.json': [{ id: 'peur-7464', type: 'traits', label: 'Peur', desc: '', source, capabilities: { psychType: 'peur' } }, { id: 'vol-7464', type: 'traits', label: 'Vol', desc: '', source }] as never,
  });
  const refus = (champs: object): string[] => {
    const r = parserSousCatalogue(schema, [{ ...qualite(SUPPLEMENT.id), id: 'rune-7464', ...champs }], avec);
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  const PASSIF = { op: 'weaponRollMod', phase: 'attaque', flatMod: 10 };
  const AURA = { op: 'aura', passive: [{ op: 'testMod', amount: 10 }] };
  const runique = { artefacts: ['genre-runique'], capabilities: { objetMagique: true } };
  it.each<[string, object, string[]]>([
    ['une rune d’un genre runique', { ...runique, rune: { dr: 10 } }, []],
    ['une rune sans DR, trouvée seulement', { ...runique, rune: {} }, []],
    ['une rune ordinaire répétable', { ...runique, rune: { dr: 10 }, capabilities: { objetMagique: true, repetable: true } }, []],
    ['une rune maîtresse', { ...runique, rune: { dr: 30, majeure: true } }, []],
    ['une rune maîtresse répétable', { ...runique, rune: { dr: 30, majeure: true }, capabilities: { objetMagique: true, repetable: true } }, ['0.capabilities.repetable']],
    ['une rune sans genre', { capabilities: { objetMagique: true }, rune: { dr: 10 } }, ['0.rune']],
    ['une rune qui n’est pas magique', { artefacts: ['genre-runique'], rune: { dr: 10 } }, ['0.artefacts', '0.rune']],
    ['une rune dont un genre n’est pas runique', { ...runique, artefacts: ['genre-runique', 'genre-ordinaire'], rune: { dr: 10 } }, ['0.artefacts.1']],
    ['une capacité ordinaire sur un genre runique', runique, ['0.artefacts.0']],
    ['une rune à DR nul', { ...runique, rune: { dr: 0 } }, ['0.rune.dr']],
    ['une clause au premier exemplaire', { selonLObjet: [{ exemplaires: 1, passive: [PASSIF] }] }, []],
    ['une clause au troisième exemplaire d’une Qualité répétable', { selonLObjet: [{ exemplaires: 3, passive: [PASSIF] }], capabilities: { repetable: true } }, []],
    ['une clause au troisième exemplaire d’une Qualité qui ne se répète pas', { selonLObjet: [{ exemplaires: 3, passive: [PASSIF] }] }, ['0.selonLObjet.0.exemplaires']],
    ['une clause sans objet ni exemplaires', { selonLObjet: [{ passive: [PASSIF] }] }, ['0.selonLObjet.0']],
    ['une aura au rayon de son genre', { ...runique, artefacts: ['genre-a-rayon'], rune: { dr: 10 }, passive: [{ ...AURA, rayonRunique: 1 }] }, []],
    ['une aura au rayon d’un genre qui n’en a pas', { ...runique, rune: { dr: 10 }, passive: [{ ...AURA, rayonRunique: 1 }] }, ['0.passive']],
    ['une aura au rayon runique, d’une Qualité sans genre', { passive: [{ ...AURA, rayonRunique: 1 }] }, ['0.passive']],
    ['une aura à la Caractéristique du porteur', { passive: [{ ...AURA, rangeChar: 'endurance' }] }, []],
    ['une aura sans portée', { passive: [AURA] }, ['0.passive.0.rangeM']],
    ['un Talent qui s’ajoute en passif', { passive: [{ op: 'grantTalent', talent: { id: 'talent-7464' }, sAjoute: true }] }, []],
    ['une Peur qui s’ajoute', { passive: [{ op: 'grantTrait', trait: { id: 'peur-7464', value: 1 }, sAjoute: true }] }, []],
    ['un autre Trait qui s’ajoute', { passive: [{ op: 'grantTrait', trait: { id: 'vol-7464' }, sAjoute: true }] }, ['0.passive.0.sAjoute']],
    ['un modificateur d’attaque contre plus grand que soi', { passive: [{ ...PASSIF, envers: 'plusGrand' }] }, []],
    ['un modificateur d’attaque réussie contre une cible', { passive: [{ op: 'weaponRollMod', phase: 'attaqueReussie', drMod: 1, envers: 'enVol' }] }, ['0.passive.0.envers']],
  ])('%s', (_, champs, attendu) => expect(refus(champs)).toEqual(attendu));
});

describe('l’argument d’une Qualité (ADE II 21 l.118-133, l.167, #738)', () => {
  const q = (id: string, champs: object = {}) => ({ ...qualite(SUPPLEMENT.id), id, ...champs });
  const tableau = (...groupes: string[]) => ({
    id: 'creature-aleatoire', type: 'tables', kind: 'tiree', label: 'Tableau', die: { n: 1, sides: groupes.length }, source: { book: SUPPLEMENT.id, page: 1 },
    entries: groupes.map((id, i) => ({ min: i + 1, max: i + 1, id, label: id, ops: [] })),
  });
  const avec = (...groupes: string[]) => catalogueDeTest({
    'books.json': [SUPPLEMENT],
    'groups.json': [{ id: 'nain', type: 'groups', label: 'Nain' }],
    'astres.json': [{ id: 'lune-738', type: 'astres', label: 'Lune', source: { book: SUPPLEMENT.id, page: 1 }, deNuit: true }] as never,
    'qualities.json': [q('nue-738'), q('tueuse-738', { specsSource: 'ciblesPsy' }), q('astrale-738', { specsSource: 'astres' })] as never,
    'tables.json': [tableau(...groupes)] as never,
  });
  const juge = (s: Parameters<typeof parserSousCatalogue>[0], valeur: unknown, ...groupes: string[]): string[] => {
    const r = parserSousCatalogue(s, valeur, avec(...groupes));
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  it.each([
    ['tueuse-738', 'nain', []], ['tueuse-738', 'inconnu-738', ['arg']], ['nue-738', 'nain', ['arg']],
    ['astrale-738', 'lune-738', []], ['astrale-738', 'nain', ['arg']],
  ])('« %s (%s) » : %j', (id, arg, refus) => {
    expect(juge(qualityRefSchema, { id, arg })).toEqual(refus);
  });
  it('sa magie s’éveille sous l’astre de son argument, et sa Condition ne se lit nulle part ailleurs', () => {
    const magieSi = { kind: 'astreVisible', astre: { id: '$arg' } };
    expect(juge(schema, [q('sans-source-738', { magieSi })])).toEqual(['0.specsSource']);
    expect(juge(schema, [q('avec-source-738', { magieSi, specsSource: 'astres' })])).toEqual([]);
    expect(juge(schema, [q('de-vue-738', { magieSi: { kind: 'not', of: { kind: 'foeInLoS' } } })])).not.toEqual([]);
    expect(juge(schema, [q('ailleurs-738', { effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'si', condition: { kind: 'objetIdentifie' }, alors: { kind: 'sequence', etapes: [] } } }] })])).not.toEqual([]);
  });
  it('le Test fait avec l’objet lit qui est présent, que nulle autre phase ne lit (ADE II 21 l.168)', () => {
    const passif = (champs: object) => juge(schema, [q('solitaire-738', { passive: [{ op: 'weaponRollMod', phase: 'toutTest', drMod: 1, ...champs }] })]);
    const presence = { seul: true, hors: ['nain'] };
    expect([passif({ presence }), passif({ presence: { ...presence, seul: false } })]).toEqual([[], []]);
    expect(passif({ presence, phase: 'testRate' })).toEqual(['0.passive.0.presence']);
    expect(passif({ flatMod: 10 })).toEqual(['0.passive.0.flatMod']);
  });
  it('un effet qui lit l’argument exige sa source', () => {
    const lit = { passive: [{ op: 'suppressSymptom', symptom: { id: '$arg' } }] };
    expect(juge(schema, [q('sans-source-738', lit)])).toEqual(['0.specsSource']);
    expect(juge(schema, [q('avec-source-738', { ...lit, specsSource: 'remedes' })])).toEqual([]);
  });
  it('`poserDesQualites` tire la Cible d’une seule Qualité, sans argument posé, dont la source admet toute la table', () => {
    const pose = (qualities: object[]) => ({ op: 'poserDesQualites', qualities, target: { pick: 1, table: { id: 'creature-aleatoire' } } });
    expect(juge(gameOpSchema, pose([{ id: 'tueuse-738' }]), 'nain')).toEqual([]);
    expect(juge(gameOpSchema, pose([{ id: 'tueuse-738' }]), 'nain', 'inconnu-738')).toEqual(['target']);
    expect(juge(gameOpSchema, pose([{ id: 'nue-738' }]), 'nain')).toEqual(['target']);
    expect(juge(gameOpSchema, pose([{ id: 'tueuse-738', arg: 'nain' }]), 'nain')).toEqual(['target']);
    expect(juge(gameOpSchema, pose([{ id: 'tueuse-738' }, { id: 'nue-738' }]), 'nain')).toEqual(['target']);
  });
});
