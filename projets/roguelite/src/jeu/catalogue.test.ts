import { voiesDuTestDeFlux } from '../../../../src/noyau/index';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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
  GROUPE_DES_REMEDES,
  MIRACLE_DE_L_HOSPICE,
  PRIERE_DE_SOIN,
  PROFILS,
  REMEDES_DE_L_HOSPICE,
  SORTS_MINEURS,
  VIVRES_DU_DEPART,
  voieDe,
} from './index';
import { sortsDeLaVoie, sortsDuPlan, porterAuNiveau, refLabel, JEU_DU_ROGUELITE } from '../noyau';
import { carriereSousLEdition, entreeDe, pasDuPlan, planDe, type Catalogue } from '../../../../src/noyau';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { poserLaBourse, poserLesTrophees } from './bourse.testkit';
import { sourceDeLaGraine } from '../noyau';

const profilDe = (id: string) => PROFILS.find((p) => p.id === id)!;
/** Chaque voie du roster avec sa carrière : la voie du profil, ou une par dieu tiré. */
const VOIES = PROFILS.flatMap((p) => (p.voie ? [p.voie] : (p.dieux ?? []).map((spec) => ({ talent: 'invocation' as const, spec }))).map((v) => ({ carriere: p.id, ...v })));
/** Le jeu du roguelite, sous son cœur par défaut. */
const JEU = composerLeJeu(JEU_DU_ROGUELITE.composition);
/** Les sorts de la voie `v` au plan de son profil, pour sa carrière sous l'édition du jeu (`sortsDuPlan`). */
const sortsDeLaVoieAuPlan = (v: (typeof VOIES)[number]) => sortsDuPlan({ career: carriereSousLEdition(v.carriere, JEU), planDeCarriere: v.carriere }, v.talent, v.spec, JEU);
/** Les sorts du plan de carrière de `carriere`, chacun avec le niveau où le plan le place (`pasDuPlan`). */
const sortsDuPlanDe = (carriere: string) =>
  pasDuPlan(planDe({ career: carriere })!).flatMap(({ niveau, achat }) => (achat.genre === 'sort' ? [{ id: achat.id, niveau }] : []));

/** Chaque offre de `valeurs.ts`, nommée, avec le dataset de ses ids. MyEdO/game#5232 */
const OFFRES: readonly (readonly [nom: string, cle: Parameters<typeof entreeDe>[0], ids: readonly string[]])[] = [
  ['PROFILS', 'careers', PROFILS.map((p) => p.id)],
  ['SORTS_MINEURS', 'spells', SORTS_MINEURS],
  ['sorts des voies', 'spells', VOIES.flatMap((v) => sortsDeLaVoieAuPlan(v).map((s) => s.id))],
  ['ARMES_DE_LA_FORGE', 'trappings', Object.values(ARMES_DE_LA_FORGE).flat()],
  ['ARMURES_DE_LA_FORGE', 'trappings', ARMURES_DE_LA_FORGE],
  ['REMEDES_DE_L_HOSPICE', 'trappings', REMEDES_DE_L_HOSPICE],
  ['VIVRES_DU_DEPART', 'trappings', VIVRES_DU_DEPART],
  ['DESTINATIONS', 'creatures', DESTINATIONS.flatMap((d) => [...d.meutes.flat(), ...d.elites.flat(), ...d.boss])],
  ['ACTIONS_A_JET (adversaires)', 'creatures', Object.values(ACTIONS_A_JET).flatMap((a) => a.consequence?.type === 'combat' ? a.consequence.adversaires : [])],
  ['ACTIONS_A_JET (Compétences)', 'skills', Object.values(ACTIONS_A_JET).flatMap((a) => voiesDuTestDeFlux(a.epreuve.flux.test, []).map((v) => v.skill?.id ?? '')).filter(Boolean)],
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

  it('chaque voie du roster tire ses sorts du plan de sa carrière, au niveau où le plan les place, sinon tous ceux de la voie au niveau où le plan nomme son Talent ; chaque sort du plan appartient à une voie du roster', () => {
    for (const v of VOIES) {
      const sorts = sortsDeLaVoieAuPlan(v);
      expect(sorts.length, v.spec).toBeGreaterThan(0);
      if (v.talent === 'magie-des-arcanes') expect(sorts.length, v.spec).toBeLessThanOrEqual(6);
      const ouverts = sortsDeLaVoie(v.talent, v.spec, JEU);
      const auPlan = sortsDuPlanDe(v.carriere).filter((p) => ouverts.includes(p.id));
      const niveauDuTalent = pasDuPlan(planDe({ career: v.carriere })!).find((p) => p.achat.genre === 'talent' && p.achat.ref.id === v.talent)?.niveau;
      expect(sorts, v.spec).toEqual(auPlan.length ? auPlan : ouverts.map((id) => ({ id, niveau: niveauDuTalent })));
    }
    const carrieres = [...new Set(VOIES.map((v) => v.carriere))];
    const ouverts = VOIES.flatMap((v) => sortsDeLaVoie(v.talent, v.spec, JEU));
    expect(carrieres.flatMap((c) => sortsDuPlanDe(c).filter((s) => !ouverts.includes(s.id)).map((s) => `${c} : ${s.id}`))).toEqual([]);
    for (const id of SORTS_MINEURS) expect(refLabel('spells', { id })).not.toBe(id);
  });

  it('chaque offre de valeurs.ts résout sous la composition du roguelite', () => {
    expect(offresAbsentes(JEU)).toEqual([]);
  });
});

describe('la Salle d’armes et les sorts de la voie', () => {
  it('propose à un Pyromancien de niveau 2 les seuls sorts de niveau 2, et refuse un sort de sa voie hors de la sélection', () => {
    const e = nouvellePartie(3);
    poserLaBourse(e, 1e5); poserLesTrophees(e, 10); ameliorer(e, 'salle');
    const h = recrue(e, profilDe('pyromancien'));
    Object.assign(h.c, porterAuNiveau(h.c, 2, e.etat.forgerUnId, sourceDeLaGraine)); h.c.xp = 5000;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'magie-des-arcanes', spec: 'feu' } })).toBeNull();
    const voie = voieDe(h.c.career, h.c, e.etat.catalogue)!.sorts;
    const niveau2 = voie.filter((s) => s.niveau <= 2).map((s) => s.id);
    expect(niveau2.length).toBeGreaterThan(0);
    expect(sortsProposes(e, e.heros(h.c.id)!)).toEqual(niveau2);
    const horsSelection = sortsDeLaVoie('magie-des-arcanes', 'feu', e.etat.catalogue).find((id) => !voie.some((s) => s.id === id))!;
    expect(acheter(e, h.c.id, { genre: 'sort', id: horsSelection })).toBe('La salle d’armes n’enseigne pas ce sort à ce héros.');
    expect(acheter(e, h.c.id, { genre: 'sort', id: niveau2[0] })).toBeNull();
    expect(e.heros(h.c.id)!.c.spells).toContain(niveau2[0]);
  });

  it('ne propose à une Nonne de niveau 1, sans le Talent Invocation, aucun miracle de sa voie ; le Talent pris au niveau 2 ouvre tous les miracles de son dieu (MyEdO/game#6622)', () => {
    const e = nouvellePartie(3);
    poserLaBourse(e, 1e5); poserLesTrophees(e, 10); ameliorer(e, 'salle');
    const h = recrue(e, profilDe('nonne'));
    expect(h.c.careerLevel).toBe(1);
    expect(voieDe(h.c.career, h.c, e.etat.catalogue)!.sorts.map((s) => s.id)).toContain('larmes-de-shallya');
    expect(sortsProposes(e, h)).toEqual([]);
    expect(acheter(e, h.c.id, { genre: 'sort', id: 'larmes-de-shallya' })).toBe('La salle d’armes n’enseigne pas ce sort à ce héros.');
    Object.assign(h.c, porterAuNiveau(h.c, 2, e.etat.forgerUnId, sourceDeLaGraine)); h.c.xp = 5000;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'invocation', spec: 'shallya' } })).toBeNull();
    const proposes = sortsProposes(e, e.heros(h.c.id)!);
    expect(proposes).toEqual(voieDe(h.c.career, e.heros(h.c.id)!.c, e.etat.catalogue)!.sorts.map((s) => s.id));
    expect(proposes.length).toBeGreaterThan(1);
    expect(proposes).toContain('larmes-de-shallya');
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
    expect(offresDeCarriere(e, h).competences.map((k) => `${k.ref.id}:${k.ref.spec ?? ''}`)).toContain('projectiles:poudre-noire');
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'maniement-de-deux-armes' } })).toBeNull();
    const premier = panoplie(e.heros(h.c.id)!).tir!.id!;
    expect(acheterUneArme(e, h.c.id, 'pistolet')).toBeNull();
    const membre = e.heros(h.c.id)!.c;
    const tir = membre.loadouts!.find((l) => membre.items!.find((i) => i.uid === l.main)?.trappingId === premier)!;
    expect(membre.items!.find((i) => i.uid === tir.secondaire)?.trappingId).toBe('pistolet');
  });
});
