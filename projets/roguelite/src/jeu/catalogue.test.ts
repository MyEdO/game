import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CHEMIN_DU_CATALOGUE, catalogue } from '../../catalogue';
import {
  acheter,
  acheterUneArme,
  ameliorer,
  nouvellePartie,
  offresDeCarriere,
  panoplie,
  recrue,
  sortsProposes,
  ACTIONS_A_JET,
  ARMES_DE_LA_FORGE,
  ARMURES_DE_LA_FORGE,
  DESTINATIONS,
  ESPECES_RECRUTEES,
  GROUPE_DES_REMEDES,
  MIRACLE_DE_L_HOSPICE,
  PRIERE_DE_SOIN,
  PROFILS,
  REMEDES_DE_L_HOSPICE,
  SORTS_DES_VOIES,
  SORTS_MINEURS,
  VIVRES_DU_DEPART,
} from './index';
import { sortsDeLaVoie, porterAuNiveau, poserLesReglesDuRoguelite, JEU_DU_ROGUELITE } from '../noyau';
import { entreeDe, type Catalogue } from '../../../../src/noyau';
import { nomDeSort } from '../../../../src/hote/journal';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { poserLaBourse, poserLesTrophees } from './bourse.testkit';

beforeAll(() => poserLesReglesDuRoguelite());

const profilDe = (id: string) => PROFILS.find((p) => p.id === id)!;

/** Chaque offre de `valeurs.ts`, nommée, avec le dataset de ses ids. MyEdO/game#5232 */
const OFFRES: readonly (readonly [nom: string, cle: Parameters<typeof entreeDe>[0], ids: readonly string[]])[] = [
  ['PROFILS', 'careers', PROFILS.map((p) => p.id)],
  ['SORTS_MINEURS', 'spells', SORTS_MINEURS],
  ['SORTS_DES_VOIES', 'spells', Object.values(SORTS_DES_VOIES).flatMap((niveaux) => Object.values(niveaux).flat())],
  ['ARMES_DE_LA_FORGE', 'trappings', Object.values(ARMES_DE_LA_FORGE).flat()],
  ['ARMURES_DE_LA_FORGE', 'trappings', ARMURES_DE_LA_FORGE],
  ['REMEDES_DE_L_HOSPICE', 'trappings', REMEDES_DE_L_HOSPICE],
  ['VIVRES_DU_DEPART', 'trappings', VIVRES_DU_DEPART],
  ['DESTINATIONS', 'creatures', DESTINATIONS.flatMap((d) => [...d.meutes.flat(), ...d.elites.flat(), ...d.boss])],
  ['ACTIONS_A_JET (adversaires)', 'creatures', Object.values(ACTIONS_A_JET).flatMap((a) => a.consequence?.type === 'combat' ? a.consequence.adversaires : [])],
  ['ACTIONS_A_JET (Compétences)', 'skills', Object.values(ACTIONS_A_JET).flatMap((a) => a.epreuves.map((e) => e.flux.test.skill?.id ?? '')).filter(Boolean)],
  ['ESPECES_RECRUTEES', 'species', ESPECES_RECRUTEES],
  ['PRIERE_DE_SOIN', 'spells', [PRIERE_DE_SOIN]],
  ['MIRACLE_DE_L_HOSPICE', 'spells', [MIRACLE_DE_L_HOSPICE]],
  ['GROUPE_DES_REMEDES', 'weaponGroups', [GROUPE_DES_REMEDES]],
];

/** Les ids d'offre que `cat` ne résout pas, chacun nommé par son offre et son dataset. */
const offresAbsentes = (cat: Catalogue): string[] =>
  OFFRES.flatMap(([nom, cle, ids]) => ids.filter((id) => !entreeDe(cle, id, cat)).map((id) => `${nom} : ${id} (${cle})`));

describe('le catalogue', () => {
  it('CATALOGUE.md est la génération de valeurs.ts (npx tsx projets/roguelite/catalogue.ts)', () => {
    expect(readFileSync(CHEMIN_DU_CATALOGUE, 'utf8')).toBe(catalogue());
  });

  it('chaque sort retenu existe et appartient à sa voie ; chaque voie du roster a sa liste', () => {
    const voies = [...PROFILS.flatMap((p) => (p.voie ? [p.voie] : [])), ...['sigmar', 'ulric', 'myrmidia'].map((spec) => ({ talent: 'invocation' as const, spec }))];
    expect(Object.keys(SORTS_DES_VOIES).sort()).toEqual(voies.map((v) => v.spec).sort());
    for (const v of voies) {
      const sorts = Object.values(SORTS_DES_VOIES[v.spec]).flat();
      expect(sorts.length, v.spec).toBeGreaterThan(0);
      if (v.talent === 'magie-des-arcanes') expect(sorts.length, v.spec).toBeLessThanOrEqual(6);
      expect(sorts.filter((id) => !sortsDeLaVoie(v.talent, v.spec).includes(id)), v.spec).toEqual([]);
    }
    for (const id of SORTS_MINEURS) expect(nomDeSort(id)).not.toBe(id);
  });

  it('chaque offre de valeurs.ts résout sous la composition du roguelite', () => {
    expect(offresAbsentes(composerLeJeu(JEU_DU_ROGUELITE.composition))).toEqual([]);
  });
});

describe('la Salle d’armes et les sorts de la voie', () => {
  it('propose à un Pyromancien de niveau 2 les seuls sorts de niveau 2, et refuse un sort de sa voie hors de la sélection', () => {
    const e = nouvellePartie(3);
    poserLaBourse(e, 1e5); poserLesTrophees(e, 10); ameliorer(e, 'salle');
    const h = recrue(e, profilDe('pyromancien'));
    Object.assign(h.c, porterAuNiveau(h.c, 2, e.etat.forgerUnId)); h.c.xp = 5000;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'magie-des-arcanes', spec: 'feu' } })).toBeNull();
    const niveau2 = SORTS_DES_VOIES.feu[2];
    expect(sortsProposes(e.heros(h.c.id)!)).toEqual(niveau2);
    const horsSelection = sortsDeLaVoie('magie-des-arcanes', 'feu').find((id) => !Object.values(SORTS_DES_VOIES.feu).flat().includes(id))!;
    expect(acheter(e, h.c.id, { genre: 'sort', id: horsSelection })).toBe('La salle d’armes n’enseigne pas ce sort à ce héros.');
    expect(acheter(e, h.c.id, { genre: 'sort', id: niveau2[0] })).toBeNull();
    expect(e.heros(h.c.id)!.c.spells).toContain(niveau2[0]);
  });

  it('ne propose à une Nonne de niveau 1, sans le Talent Invocation, aucun miracle de sa voie ; le Talent pris au niveau 2 les ouvre', () => {
    const e = nouvellePartie(3);
    poserLaBourse(e, 1e5); poserLesTrophees(e, 10); ameliorer(e, 'salle');
    const h = recrue(e, profilDe('nonne'));
    expect(h.c.careerLevel).toBe(1);
    expect(SORTS_DES_VOIES.shallya[1]).toContain('larmes-de-shallya');
    expect(sortsProposes(h)).toEqual([]);
    expect(acheter(e, h.c.id, { genre: 'sort', id: 'larmes-de-shallya' })).toBe('La salle d’armes n’enseigne pas ce sort à ce héros.');
    Object.assign(h.c, porterAuNiveau(h.c, 2, e.etat.forgerUnId)); h.c.xp = 5000;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'invocation', spec: 'shallya' } })).toBeNull();
    expect(sortsProposes(e.heros(h.c.id)!)).toEqual(['larmes-de-shallya']);
  });
});

describe('les emplacements « (Au choix) » désignés à la recrue', () => {
  it('le Duelliste tient Corps à corps (Escrime), jamais (Armes d’hast)', () => {
    const e = nouvellePartie(1);
    for (let i = 0; i < 4; i++) {
      const h = recrue(e, profilDe('duelliste'));
      const cac = h.c.skills.filter((k) => k.id === 'corps-a-corps').map((k) => k.spec);
      expect(cac).toContain('escrime');
      expect(cac).not.toContain('armes-d-hast');
    }
  });

  it('le Répurgateur de niveau 2 a Projectiles (Poudre noire) à sa carrière et achète un second pistolet', () => {
    const e = nouvellePartie(6);
    poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
    expect(ameliorer(e, 'salle')).toBeNull();
    for (let i = 0; i < 2; i++) expect(ameliorer(e, 'forge')).toBeNull();
    const h = recrue(e, profilDe('repurgateur'));
    h.c.xp = 1000;
    expect(offresDeCarriere(h).competences.map((k) => `${k.ref.id}:${k.ref.spec ?? ''}`)).toContain('projectiles:poudre-noire');
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'maniement-de-deux-armes' } })).toBeNull();
    const premier = panoplie(e.heros(h.c.id)!).tir!.id!;
    expect(acheterUneArme(e, h.c.id, 'pistolet')).toBeNull();
    const membre = e.heros(h.c.id)!.c;
    const tir = membre.loadouts!.find((l) => membre.items!.find((i) => i.uid === l.main)?.trappingId === premier)!;
    expect(membre.items!.find((i) => i.uid === tir.secondaire)?.trappingId).toBe('pistolet');
  });
});
