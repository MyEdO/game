/**
 * CONTRAT POSITIF (L2 #1548, commit 4bis ; #1621) — l'emplacement NON DÉSIGNÉ d'un statbloc
 * (`SkillRef.choix`, `TalentDeProfil.choix`) est DÉSIGNÉ AU SPAWN : l'instance persistée est CONCRÈTE. Chemin RÉEL, pas un
 * ctx forgé : `creatures.json` → `creatureToCombatant` → `skillsFromBook` → `testValue`.
 *
 * AGENTS.md règle 7 (le RAW confie ce choix au MJ, et il n'y a pas de MJ) : tirage SEEDÉ sur l'uid
 * d'instance, parmi les ids que la donnée BORNE quand elle borne, sinon parmi le POOL de la
 * Compétence. `LDB 09 l.40` (« vous devrez choisir une Spécialisation vous-même »), `LDB 09 l.44`
 * (« chaque Spécialisation étant traitée comme une Compétence unique »).
 */
import { describe, it, expect } from 'vitest';
import { creatureToCombatant, spawnEnemy } from './spawn';
import { type SpawnExtras } from './variantesDuProfil';
import { skillsFromBook } from './designationsDuProfil';
import { poolDeSpecs } from '../../data/schemas/catalogue/ids';
import { groupeDuChoix } from '../../data/schemas/catalogue/marqueurs';
import { skillInstanceLabel } from '../../data/schemas/catalogue/libelles';
import { testValue, actorHasSkill } from '../../engine/skills';
import { isOptionalNote } from '../../engine/statEntry';
import { knowsCastingSkill } from '../../engine/magic';
import { traitCapability } from '../../engine/traits/dispatch';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { sourceDeLaGraine } from '../rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

const spawn = (creatureId: string, uid = `${creatureId}-1`, extras?: SpawnExtras) => {
  const c = entreeDe('creatures', creatureId, cat);
  expect(c, `créature « ${creatureId} » absente de creatures.json`).toBeTruthy();
  return creatureToCombatant(c!, uid, sourceDeLaGraine, { x: 0, y: 0 }, extras, cat);
};
const poolDe = (skillId: string) => poolDeSpecs(entreeDe('skills', skillId, cat)!, cat);

describe('Compétence au format du livre', () => {
  it('skillsFromBook : ref structurée (id + value) → SkillInstance ; id inconnu du catalogue → ignoré', () => {
    const chars = { 'capacite-de-combat': 45 } as any;
    const [cc] = skillsFromBook([{ id: 'corps-a-corps', spec: 'bagarre', value: 50 }], chars, 'spec:t', sourceDeLaGraine, cat);
    expect(cc).toMatchObject({ id: 'corps-a-corps', characteristic: 'capacite-de-combat', advances: 5 });
    expect(skillsFromBook([{ id: 'competence-inexistante', value: 50 }], chars, 'spec:t', sourceDeLaGraine, cat)).toEqual([]); // rien d'inventé
  });
});

describe('désignation au spawn d’un `choix` de spécialisation (L2 #1548)', () => {
  it('heomreth-hibou-geant : Savoir 80 est porté par UNE spec du pool, désignée (ZI 30 l.49)', () => {
    const c = spawn('heomreth-hibou-geant');
    const savoir = c.skills.filter((s) => s.id === 'savoir');
    expect(savoir).toHaveLength(1);
    const designee = savoir[0].spec;
    expect(poolDe('savoir')).toContain(designee);
    expect(testValue(c, { skill: { id: 'savoir', spec: designee } }, undefined, cat)).toBe(80);
    const autre = poolDe('savoir').find((id) => id !== designee)!;
    expect(testValue(c, { skill: { id: 'savoir', spec: autre } }, undefined, cat)).not.toBe(80); // Compétence UNIQUE par spéc
    expect(skillInstanceLabel(savoir[0], cat)).not.toMatch(/au choix/i);
  });

  it('choix BORNÉ : la désignation reste DANS les ids que la donnée borne', () => {
    const borne = ['armurier', 'forgeron'];
    const fiche = { ...entreeDe('creatures', 'humain', cat)!, skills: [{ id: 'metier', choix: borne, value: 50 }] };
    for (const uid of ['b-1', 'b-2', 'b-3', 'b-4', 'b-5']) {
      const metier = creatureToCombatant(fiche, uid, sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).skills.filter((s) => s.id === 'metier');
      expect(metier).toHaveLength(1);
      expect(borne).toContain(metier[0].spec);
    }
    const vus = new Set(Array.from({ length: 40 }, (_, i) =>
      creatureToCombatant(fiche, `b-${i}`, sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).skills.find((s) => s.id === 'metier')!.spec));
    expect([...vus].sort()).toEqual(borne);
  });

  it('DÉTERMINISME : même uid → même désignation ; des uids différents désignent différemment', () => {
    const specOf = (uid: string) => spawn('heomreth-hibou-geant', uid).skills.find((s) => s.id === 'savoir')!.spec;
    expect(specOf('heomreth-a')).toBe(specOf('heomreth-a'));
    const vus = new Set(Array.from({ length: 40 }, (_, i) => specOf(`heomreth-${i}`)));
    expect(vus.size, `40 uids → ${[...vus].join(', ')}`).toBeGreaterThan(1);
  });

  const PARLE = entreeDe('creatures', 'grand-aigle', cat)!.optionals!.filter(isOptionalNote)[0];
  it('une Langue facultative ne vient qu’avec son option, désignée elle aussi', () => {
    const langues = (extras?: SpawnExtras) => spawn('grand-aigle', 'm-1', extras).skills.filter((s) => s.id === 'langue');
    expect(langues()).toEqual([]);
    const [dite] = langues({ optionals: [PARLE] });
    expect(poolDe('langue')).toContain(dite.spec);
    expect(testValue(spawn('grand-aigle', 'm-1', { optionals: [PARLE] }), { skill: { id: 'langue', spec: dite.spec } }, undefined, cat)).toBe(50);
  });

  it('Langue à choix : `magick` n’est VRAI que si magick a été RÉELLEMENT désigné (ZI 30 l.27)', () => {
    // L'emplacement ne « répond » plus : `actorHasSkill` suit la spec désignée, jamais le choix ouvert.
    for (const uid of ['m-1', 'm-2', 'm-3', 'm-4', 'm-5', 'm-60']) { // m-60 désigne magick
      const c = spawn('grand-aigle', uid, { optionals: [PARLE] });
      const langues = c.skills.filter((s) => s.id === 'langue').map((s) => s.spec);
      expect(langues).toHaveLength(1);
      expect(langues[0]).toBeTruthy();
      expect(actorHasSkill(c, { id: 'langue', spec: 'magick' })).toBe(langues.includes('magick'));
    }
  });

  // Balaye tout le bestiaire — et prouve du même coup qu'aucun `choix` n'a un pool VIDE (un spawn qui
  // lève rougirait ici). Les seuls écarts admis entre les deux prédicats sont ceux que
  // `knowsCastingSkill` DÉCLARE : Trait `spellcaster`, et l'exigence d'≥ 1 Augmentation (`LDB 09 l.32`).
  it('CONCORDANCE `actorHasSkill` ⇄ `knowsCastingSkill` sur tout le bestiaire', () => {
    const ecarts: string[] = [];
    for (const cr of collectionDuCatalogue('creatures', cat)) {
      const c = creatureToCombatant(cr, `${cr.id}-cc`, sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat);
      const inst = c.skills.find((s) => s.id === 'langue' && s.spec === 'magick');
      if (actorHasSkill(c, { id: 'langue', spec: 'magick' }) !== (inst != null)) ecarts.push(`${cr.id} : actorHasSkill fantôme`);
      const attendu = traitCapability(c, 'spellcaster', cat) || (inst != null && inst.advances >= 1);
      if (knowsCastingSkill(c, { id: 'langue', spec: 'magick' }) !== attendu) ecarts.push(`${cr.id} : knowsCastingSkill hors contrat`);
    }
    expect(ecarts, ecarts.join(' | ')).toEqual([]);
  });

  it('AUCUNE instance de spawn ne porte un emplacement non désigné (tout le bestiaire)', () => {
    const restes: string[] = [];
    for (const cr of collectionDuCatalogue('creatures', cat)) {
      for (const s of creatureToCombatant(cr, `${cr.id}-nd`, sourceDeLaGraine, { x: 0, y: 0 }, undefined, cat).skills) {
        if (s.spec != null && /au choix/i.test(s.spec)) restes.push(`${cr.id} : ${s.id}/${s.spec}`);
      }
    }
    expect(restes, restes.join(' | ')).toEqual([]);
  });
});

describe('désignation au spawn du Talent au choix (#1621)', () => {
  const humain = entreeDe('creatures', 'humain', cat)!;
  const talentDe = (fiche: typeof humain, uid: string, extras?: SpawnExtras) =>
    creatureToCombatant(fiche, uid, sourceDeLaGraine, undefined, extras, cat).talents.filter((x) => x.talentId === fiche.talents[0].id);
  const uids = Array.from({ length: 40 }, (_, i) => `t-${i}`);

  it('un choix borné reste dans ses ids, au rang imprimé, et la même apparition le relit', () => {
    const fiche = { ...humain, skills: [], talents: [{ id: 'haine', choix: ['skaven', 'mort-vivant'], times: 2 }] };
    const vus = uids.map((u) => talentDe(fiche, u));
    expect(vus.every((l) => l.length === 1 && l[0].times === 2)).toBe(true);
    expect([...new Set(vus.map(([x]) => x.spec))].sort()).toEqual(['mort-vivant', 'skaven']);
    expect(uids.map((u) => talentDe(fiche, u))).toEqual(vus);
  });

  it('un Talent que vise une Compétence se désigne au métier que son porteur exerce', () => {
    const fiche = { ...humain, skills: [{ id: 'metier', choix: true as const, value: 60 }], talents: [{ id: 'maitre-artisan', choix: true as const }] };
    const metiers = uids.map((u) => creatureToCombatant(fiche, u, sourceDeLaGraine, undefined, undefined, cat))
      .map((c) => [c.skills.find((s) => s.id === 'metier')!.spec, c.talents.find((x) => x.talentId === 'maitre-artisan')!.spec]);
    const offerts = poolDeSpecs(entreeDe('talents', 'maitre-artisan', cat)!, cat);
    expect(metiers.filter(([metier, artisan]) => offerts.includes(metier!) && metier !== artisan)).toEqual([]);
    expect(new Set(metiers.map(([m]) => m)).size).toBeGreaterThan(1);
  });

  it('le Talent que l’auteur écrit tranche le choix du livre', () => {
    const fiche = { ...humain, skills: [], talents: [{ id: 'haine', choix: true as const }] };
    expect(uids.flatMap((u) => talentDe(fiche, u, { talents: [{ id: 'haine', spec: 'skaven' }] })).map((x) => x.spec)).toEqual(uids.map(() => 'skaven'));
  });

  it('aucun Talent du bestiaire n’apparaît sans la spécialisation que son entrée exige, hors du groupe que son lieu désigne (LDB 08 l.140)', () => {
    const nus = collectionDuCatalogue('creatures', cat).flatMap((cr) => {
      const imprimes = new Map(cr.talents.map((x) => [x.id, x]));
      return creatureToCombatant(cr, `${cr.id}-nu`, sourceDeLaGraine, undefined, undefined, cat).talents
        .filter((x) => x.spec === undefined && imprimes.get(x.talentId)?.choix !== undefined && !groupeDuChoix(imprimes.get(x.talentId)!)).map((x) => `${cr.id} : ${x.talentId}`);
    });
    expect(nus).toEqual([]);
  });
});

it('désigne une spécialisation et ses avances dans le catalogue de l’apparition', () => {
  const savoir = entreeDe('skills', 'savoir', cat)!;
  const docs = livreDe(cat);
  const selon = (spec: string, characteristic: 'intelligence' | 'force') => catalogueDeTest({
    ...docs, 'skills.json': [{ ...savoir, characteristic, groupesDeSpecs: undefined, specs: savoir.specs!.filter((s) => s.id === spec) }],
  });
  const a = selon('anatomie', 'intelligence');
  const b = selon('animaux', 'force');
  const porteur = { statblock: { type: 'statblock' as const, label: 'Témoin', char: { intelligence: 40, force: 25 },
    skills: [{ id: 'savoir', choix: true as const, value: 60 }],
  } };

  expect([a, b, a].map((sous) => spawnEnemy(porteur, 'meme-id', undefined, sourceDeLaGraine, undefined, sous).skills[0])).toEqual([
    { id: 'savoir', spec: 'anatomie', characteristic: 'intelligence', advances: 20 },
    { id: 'savoir', spec: 'animaux', characteristic: 'force', advances: 35 },
    { id: 'savoir', spec: 'anatomie', characteristic: 'intelligence', advances: 20 },
  ]);
});
