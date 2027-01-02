import { describe, it, expect } from 'vitest';
import { varierLaJaugeDuNavire, drPlatsDEquipage, shipCrewAssignments, shipMoraleScore, shipDefaultRoles, crewTestContributors } from './shipCrew';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { traumaById } from '../engine/evolutionDesTraumas';
import { avecSequelles } from '../engine/trauma';
import type { Combatant, SkillInstance } from '../engine/types';
import type { Get } from './flowTypes';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import {
  crewRoleValue,
  jaugeDuMoral,
} from '../engine/crewMorale';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';

/** Compétence de Navigation d'une Cogue (`propulsionsDuNavire`, MDG 60 l.8-9). */
const NAVIGATION = propulsionsDuNavire('cogue', undefined, 'maritime', catalogueDuProcessus())[0].competence;

// Marin minimal (carac d'instance = Dex → valeur prévisible = Dex + avances), calqué sur crew-roles.test.ts.
const mk = (id: string, dex: number, skills: { id: string; advances: number; spec?: string }[] = [], shipRole?: string): Combatant =>
  combattantDeTest({
    id, label: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: dex, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    skills: skills.map((s) => ({ ...s, characteristic: 'dexterite' }) as SkillInstance),
    conditions: [], talents: [], wounds: blessuresDeBase(10), shipRole,
  });

const hull = (crewIds: string[], creatureId = 'cogue'): Combatant =>
  combattantDeTest({ id: 'ship', label: 'Navire', camp: 'neutre', bodyShape: 'vehicule', creatureId, crewIds, conditions: [], wounds: blessuresDeBase(50) });

const getWith = (vessel: unknown): Get => (() => ({ vessel, catalogue: catalogueDuProcessus() })) as unknown as Get;

describe('shipCrewAssignments — équipage → rôles pour un Test (MDG 71-77)', () => {
  it('rôle ÉPINGLÉ respecté ; rôle HORS du type de Test exclu', () => {
    const timonier = mk('t', 50, [{ id: 'voile', advances: 30, spec: 'cogue' }], 'timonier');
    const artilleur = mk('g', 50, [{ id: 'projectiles', advances: 30, spec: 'poudre-noire' }], 'artilleur');
    const ship = hull(['t', 'g']);
    const a = shipCrewAssignments(ship, [ship, timonier, artilleur], 'manoeuvre', NAVIGATION); // 'manoeuvre' n'inclut PAS artilleur
    expect(a.map((x) => x.roleId)).toEqual(['timonier']);
    expect(a[0].crew.id).toBe('t');
  });

  it('plusieurs membres au MÊME rôle (MDG 72 l.5 « plusieurs Personnages peuvent contribuer ») → tous contribuent', () => {
    const c1 = mk('a', 30, [{ id: 'voile', advances: 20, spec: 'cogue' }], 'timonier'); // Voile 50
    const c2 = mk('b', 60, [{ id: 'voile', advances: 20, spec: 'cogue' }], 'timonier'); // Voile 80
    const ship = hull(['a', 'b']);
    const a = shipCrewAssignments(ship, [ship, c1, c2], 'manoeuvre', NAVIGATION);
    expect(a).toHaveLength(2); // les DEUX au poste de Timonier (DR sommés), pas « le meilleur seul »
    expect(a.every((x) => x.roleId === 'timonier')).toBe(true);
  });

  it('inférence quand le rôle n’est pas épinglé', () => {
    const cap = mk('cap', 30, [{ id: 'commandement', advances: 40 }]); // inféré → capitaine (dans 'manoeuvre')
    const ship = hull(['cap']);
    expect(shipCrewAssignments(ship, [ship, cap], 'manoeuvre', NAVIGATION)).toEqual([{ crew: cap, roleId: 'capitaine' }]);
  });
});

describe('shipDefaultRoles — défaut GLOBAL : essentiel rempli en 1er + PJ étalés (MDG 72)', () => {
  it('remplit l’ESSENTIEL d’abord puis étale (pas 2 sur le même poste spécifique)', () => {
    const cap = mk('cap', 50, [{ id: 'commandement', advances: 30 }]); // → Capitaine
    const nav = mk('nav', 50, [{ id: 'orientation', advances: 30 }]);   // → Navigateur
    const helm = mk('helm', 30, [{ id: 'voile', advances: 10, spec: 'cogue' }]);       // seul à la Voile → Timonier (essentiel)
    const m2 = mk('m2', 40, [{ id: 'ramer', advances: 0 }]);            // Ramer → Mousse (catch-all)
    const roles = shipDefaultRoles([cap, nav, helm, m2], 'manoeuvre', NAVIGATION);
    expect(roles.get('helm')).toBe('timonier');  // essentiel rempli EN PREMIER
    expect(roles.get('cap')).toBe('capitaine');
    expect(roles.get('nav')).toBe('navigateur'); // étalé — PAS un 2e Capitaine
    expect(roles.get('m2')).toBe('mousse');
  });

  it('un Mousse Inconscient ne compte pas : il ne peut pas tenter le Test (LDB 16 l.113)', () => {
    const cap = mk('cap', 50, [{ id: 'commandement', advances: 30 }]);
    const helm = mk('helm', 30, [{ id: 'voile', advances: 10, spec: 'cogue' }]);
    const ko = combattantDeTest({ ...mk('ko', 40, [{ id: 'ramer', advances: 0 }]), conditions: [{ id: 'inconscient', value: 1 }] });
    const roles = shipDefaultRoles([cap, helm, ko], 'manoeuvre', NAVIGATION);
    expect(roles.get('helm')).toBe('timonier');
    expect(roles.has('ko'), 'l’Inconscient n’est pas posté Mousse').toBe(false);
  });

  it('Voile sans Augmentation n’est pas une formation : ni Timonier ni Mousse par défaut (MDG 72 l.21, LDB 09 l.30)', () => {
    const cap = mk('cap', 50, [{ id: 'commandement', advances: 30 }]);
    const profane = mk('profane', 60, [{ id: 'voile', advances: 0, spec: 'cogue' }]);
    const roles = shipDefaultRoles([cap, profane], 'progression', NAVIGATION);
    expect(roles.get('cap')).toBe('capitaine');
    expect(roles.has('profane'), 'il ne peut pas tenter le Test de Voile').toBe(false);
  });

  it('un rôle ÉPINGLÉ est respecté et peut être MULTI (MDG 72 l.5)', () => {
    const a = mk('a', 50, [{ id: 'voile', advances: 20, spec: 'cogue' }], 'timonier');
    const b = mk('b', 60, [{ id: 'voile', advances: 20, spec: 'cogue' }], 'timonier');
    const roles = shipDefaultRoles([a, b], 'manoeuvre', NAVIGATION);
    expect(roles.get('a')).toBe('timonier');
    expect(roles.get('b')).toBe('timonier'); // 2 épinglés au même poste = OK
  });
});

describe('shipMoraleScore — pont campagne → combat', () => {
  it('coque = navire de campagne → Moral du vaisseau ; sinon défaut 75', () => {
    const ship = hull([], 'cogue');
    const autre = hull([], 'cogue');
    const vessel = { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest({ score: 60 }) };
    lierLaCoqueDeCampagne(ship, vessel);
    expect(shipMoraleScore(getWith(vessel), ship)).toBe(60);
    expect(shipMoraleScore(getWith(vessel), autre)).toBe(75);
    expect(shipMoraleScore(getWith(null), ship)).toBe(75);
    const refuse = () => { throw new Error('une coque sans lien écrit le moral de campagne'); };
    expect(varierLaJaugeDuNavire(getWith(vessel), refuse, autre, jaugeDuMoral(catalogueDuProcessus()), -3)).toEqual([]);
  });

  it('le DR plat du palier de Moral joue à tout Test d’équipage du navire de campagne, jamais à une autre coque (MDG 74 l.56-71)', () => {
    const ship = hull([], 'cogue');
    const autre = hull([], 'cogue');
    const dr = (score: number, coque = ship) => {
      const vessel = { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest({ score }) };
      lierLaCoqueDeCampagne(ship, vessel);
      return drPlatsDEquipage(getWith(vessel), coque, 'manoeuvre') - drPlatsDEquipage(getWith(null), coque, 'manoeuvre');
    };
    expect([101, 100, 51, 50].map((score) => dr(score))).toEqual([1, 0, 0, -1]);
    expect([101, 50].map((score) => dr(score, autre))).toEqual([0, 0]);
  });
});

describe('la Compétence d’un rôle sous la propulsion en vigueur (MDG 60 l.7-9 ; MDG 72 l.20-28)', () => {
  it('le Timonier teste celle de la propulsion ; le Mousse garde son choix de Voile ou de Ramer', () => {
    const marin = mk('m', 30, [{ id: 'voile', spec: 'cogue', advances: 20 }, { id: 'ramer', advances: 5 }, { id: 'metier', spec: 'ingenieur', advances: 10 }]);
    const teste = (roleId: string, competence: typeof NAVIGATION) => crewRoleValue(marin, entreeDe('crewRoles', roleId, catalogueDuProcessus())!, competence).used;
    const chebec = propulsionsDuNavire('chebec-arabien', undefined, 'maritime', catalogueDuProcessus()).find((p) => p.propulsion.id === 'avirons')!.competence;
    const vapeur = propulsionsDuNavire('cogue', [{ id: 'propulsion-a-vapeur' }], 'maritime', catalogueDuProcessus())[0].competence;
    expect([NAVIGATION, chebec, vapeur].map((c) => teste('timonier', c))).toEqual([{ id: 'voile', spec: 'cogue' }, { id: 'ramer' }, { id: 'metier', spec: 'ingenieur' }]);
    expect([NAVIGATION, chebec, vapeur].map((c) => teste('mousse', c)?.id)).toEqual(['voile', 'voile', 'voile']);
  });
});

describe('crewTestContributors — sens transmis au RANKING du marin représentant (#158)', () => {
  it('Test VISUEL (phare, sense "vue") : ne pénalise pas un marin sourd dans le choix du représentant', () => {
    // Deux marins « vigie », aucun PJ → UN représentant choisi par crewRoleValue (MDG 72 l.34/36).
    const deaf = { ...mk('deaf', 40, [{ id: 'perception', advances: 0 }], 'vigie'), traumas: avecSequelles([], [traumaById('surdite', 'tete')]) };
    const hearing = mk('hearing', 30, [{ id: 'perception', advances: 0 }], 'vigie');
    const ship = hull([deaf.id, hearing.id]);
    const crew = [deaf, hearing];
    const noPJ = new Set<string>();
    // Sans sens : la Surdité pénalise (conservateur) → deaf 20 < hearing 30 → le NON-sourd représente.
    expect(crewTestContributors(ship, crew, 'perception', noPJ, NAVIGATION).find((a) => a.roleId === 'vigie')!.crew.id).toBe('hearing');
    // Sens 'vue' : la Surdité ne vise QUE l'ouïe → deaf 40 > hearing 30 → le SOURD (meilleur) représente.
    expect(crewTestContributors(ship, crew, 'perception', noPJ, NAVIGATION, 'vue').find((a) => a.roleId === 'vigie')!.crew.id).toBe('deaf');
  });
});
