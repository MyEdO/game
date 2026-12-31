/**
 * Un personnage de scène NOMME sa fiche (#1882) : `sceneEntitySchema` (`./scene.ts`) l'exige au parse. Le corps
 * désigné par `ref(type)` : `./corps-d-entite.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { refusDeLEntite, sceneEntitySchema } from './scene';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { FICHE_DE_HEROS_DE_TEST } from '../grammaire/ficheDeHeros.testkit';

const FICHE = { type: 'statblock', label: 'Ennemi', char: { B: 10 } };
const fautes = (ent: object) => parserSousCatalogue(sceneEntitySchema, ent, catalogueDuProcessus()).error?.issues.map((i) => [i.path.join('.'), i.message]) ?? [];

describe('sceneEntitySchema — un personnage NOMME sa fiche (#1882)', () => {
  it('au SCHÉMA : chaque porteur SEUL suffit, l’absence de tous est l’issue nommée au chemin du premier', () => {
    const base = { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 } };
    const porteurs = [{ creature: { id: 'moritz-valgeir' } }, { vehicule: { id: 'cogue' } }, { engin: { id: 'baliste' } }, { statblock: FICHE }, { presetId: 'baron' }, { heros: FICHE_DE_HEROS_DE_TEST }];
    for (const porteur of porteurs)
      expect(parserSousCatalogue(sceneEntitySchema, { ...base, ...porteur }, catalogueDuProcessus()).success, Object.keys(porteur)[0]).toBe(true);
    expect(fautes(base)).toEqual([
      ['creature', '« creature », « vehicule », « engin », « statblock », « presetId », « heros » absents — un personnage NOMME sa fiche (bestiaire, coque, engin de siège, statbloc, preset de PNJ ou fiche de héros)'],
    ]);
  });

  it('un Talent de combat pris plus de fois que son Maxi est refusé à son rang, Maxi par spécialisation compris (CRB 021 l.13)', () => {
    const talent = (id: string, max: 1 | { parSpecialisation: 1 }) => ({ id, type: 'talents' as const, label: id, max, test: null, source: { book: 'core-rulebook-5e' as const, page: 1 } });
    const cat = catalogueAvec({ 'talents.json': [talent('au-nombre', 1), talent('par-spec', { parSpecialisation: 1 })] });
    const fautesDe = (id: string, times: number) => refusDeLEntite({ id: 'p', kind: 'personnage', statblock: FICHE, combat: { talents: [{ id, spec: 'a', times }] } } as never, cat)
      .map((f) => [f.chemin.join('.'), f.message]);
    for (const id of ['au-nombre', 'par-spec']) {
      expect(fautesDe(id, 1)).toEqual([]);
      expect(fautesDe(id, 2)).toEqual([['combat.talents.0.times', `Talent « ${id} » ×2 au-delà de son Maxi 1 (LDB 10 l.18)`]]);
    }
  });
});

describe('sceneEntitySchema — le PNJ important (#7426), la némésis (#7974), la Mort subite qui tue (#2654)', () => {
  const pose = { id: 'p', pos: { x: 0, y: 0 } };

  it.each(['important', 'nemesis', 'meurtSubitement'])('`%s` se dit d’un personnage, à `true` seulement ; un départ des héros ou un décor le refusent', (champ) => {
    const personnage = { ...pose, kind: 'personnage', statblock: FICHE };
    expect(fautes({ ...personnage, [champ]: true })).toEqual([]);
    expect(fautes({ ...personnage, [champ]: false }).map(([chemin]) => chemin)).toEqual([champ]);
    for (const autre of [{ ...pose, kind: 'heroStart' }, { ...pose, kind: 'prop', decor: { id: 'brasero' } }]) {
      expect(fautes(autre), autre.kind).toEqual([]);
      expect(fautes({ ...autre, [champ]: true }), autre.kind).toHaveLength(1);
    }
  });
});

describe('sceneEntitySchema — le PNJ créé façon PJ (`heros`, #5704)', () => {
  const heros = { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, heros: FICHE_DE_HEROS_DE_TEST };

  it('sa fiche de héros est exclusive du corps, du statbloc et du preset', () => {
    expect(fautes({ ...heros, creature: { id: 'humain' }, statblock: FICHE })).toEqual([
      ['heros', 'fiche de héros EXCLUSIVE — « creature », « statblock » : un PNJ créé façon PJ n\'a ni corps, ni statbloc, ni preset'],
    ]);
  });

  it('le parcours de l’entité lui est refusé : le sien vit dans sa fiche', () => {
    expect(fautes({ ...heros, carrieres: { soldat: 1 } })).toEqual([
      ['carrieres', 'un PNJ créé façon PJ porte son parcours dans sa fiche (« heros.carrieres »)'],
    ]);
  });

  it('sa fiche est refusée là où `heroDeFiche` lèverait : parcours refusé à son espèce, Talent au-delà de son Maxi', () => {
    expect(fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, carrieres: {} } }).map(([chemin]) => chemin)).toEqual(['heros']);
    const [[chemin, message]] = fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, talents: [{ id: 'magie-mineure', times: 2 }] } });
    expect(chemin).toBe('heros');
    expect(message).toMatch(/« magie-mineure » au-delà de son Maxi/);
  });

  it('les champs de combat que sa fiche ne lit pas lui sont refusés, chacun à son chemin', () => {
    expect(fautes({ ...heros, combat: { optionals: [], randomChars: true, skills: [], hiddenUntilCombat: true } }).map(([chemin]) => chemin)).toEqual(['combat.optionals', 'combat.randomChars', 'combat.skills']);
  });

  it('une Compétence ou un Talent de sa fiche y est unique à son id et sa spécialisation ; une autre spécialisation s’y ajoute', () => {
    const { skills, talents } = FICHE_DE_HEROS_DE_TEST;
    expect(fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, skills: [...skills, { id: 'perception', advances: 5 }], talents: [...talents, { id: 'petit' }] } })).toEqual([
      ['heros.skills.2', '« perception » dupliqué : « id et spécialisation » identifie l’élément dans sa liste, il y est unique.'],
      ['heros.talents.3', '« petit » dupliqué : « id et spécialisation » identifie l’élément dans sa liste, il y est unique.'],
      ['heros', 'Talent « petit » au-delà de son Maxi.'],
    ]);
    expect(fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, skills: [...skills, { id: 'metier', spec: 'apothicaire', advances: 5 }] } })).toEqual([]);
  });

  it('ses mutations choisies se désignent au catalogue des mutations, quel que soit son porteur', () => {
    expect(fautes({ ...heros, mutations: ['cornes-asymetriques'] })).toEqual([]);
    expect(fautes({ id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, mutations: ['cornes-asymetriques'] })).toEqual([]);
    expect(fautes({ ...heros, mutations: ['inconnue'] }).map(([chemin]) => chemin)).toEqual(['mutations.0']);
  });
});
