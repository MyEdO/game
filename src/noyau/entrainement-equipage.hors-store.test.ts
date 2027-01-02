/** L'Entraînement d'équipage, et les inscrits qui tiennent les rôles que les héros laissent libres. MDG 72 l.34-38 ; MDG 80 l.31-37 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { crewRoleValue } from '../engine/crewMorale';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { refKey } from '../engine/careerSlots';
import type { Combatant, SkillInstance } from '../engine/types';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { reglerUneRegleDeLaPartie } from '../hote/reglesMaison';
import { partieDuBanc } from './banc.testkit';
import { banc, freshState, get, poserLeBancDeMer, set } from '../voyageEnMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { estAuMonde, inscritAuRole } from './pendings/cascade';
import { sourceDeLaGraine } from './rollSeam';
import { jouerLaSemaine } from './semaineEnMer.testkit';
import { applyVesselCrewLoss, navigationDuNavire, titulairesDuTestDEquipage } from './shipCrew';
import { membreDuBord } from './registresDuBord';
import { buildVoyageCrewStep, titulairesDuTest } from './voyageEnMer/equipage';

poserLeBancDeMer();

const ACTIVITE = 'entrainement-equipage';
const VOILE = { id: 'voile', spec: 'cogue' };
const voile = (advances: number): SkillInstance => ({ ...VOILE, characteristic: 'agilite', advances });
const commandement = (advances: number): SkillInstance => ({ id: 'commandement', characteristic: 'sociabilite', advances });
const heros = (): Combatant => get().party[0];
const marin = () => membreDuBord(get(), { role: 'mousse', registre: 'crew' }, 'mousse-du-banc', sourceDeLaGraine);
const voileDuMarin = () => marin().skills.find((k) => k.id === VOILE.id && k.spec === VOILE.spec)?.advances ?? 0;

/** Le navire en mer un jour de semaine révolue, `n` marins à bord ; le premier héros seul à avoir les Compétences `skills`. */
function semaine(skills: SkillInstance[], n = 10): void {
  const caracs = { agilite: 60, sociabilite: 60 };
  set({
    party: get().party.map((h, i) => ({ ...h, skills: i ? [] : skills, characteristics: { ...h.characteristics, ...caracs } })),
    vessel: { ...get().vessel!, crew: n ? [{ role: 'mousse', count: n }] : [] },
  });
  set({
    travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!,
    pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } },
  });
}

/** Le premier héros entraîne l'équipage, d'autres faisant `autres` : la Voile, puis ses deux Tests aux dés `des`. */
function entrainer(...args: [Record<string, { activityId: string }>, ...number[]] | number[]): string[] {
  const [autres, des] = typeof args[0] === 'object' ? [args[0], args.slice(1) as number[]] : [{}, args as number[]];
  jouerLaSemaine(get, { [heros().id]: { activityId: ACTIVITE }, ...autres });
  imposerLesD100(...des);
  const joues: string[] = [];
  for (let i = 0; i < 6 && get().pendingCascade?.purpose === 'seaActivities'; i++) joues.push(avanceEtapeCascade(get, undefined, () => refKey(VOILE.id, VOILE.spec))!);
  vi.restoreAllMocks();
  return joues;
}

const offre = () => reglageDuChoixDeFenetre(get(), 'activitesEnMer', 'activite', heros().id).valeurs?.find((o) => o.valeur === ACTIVITE);

describe('Entraînement d’équipage (MDG 80 l.31-37)', () => {
  beforeEach(freshState);

  it('la Compétence, le Commandement Difficile, la Compétence Difficile : l’équipage gagne les DR du Commandement, 2 pa par marin', () => {
    semaine([], 10);
    const appris = voileDuMarin();
    semaine([voile(appris + 9), commandement(20)]);
    verserEnBourse(get, set, heros().id, { gold: 10, silver: 0, brass: 0 });
    const bourse = toBrass(partyMoneyTotal(get));
    // Commandement 60 + 20 − 20 = 60 : 21 donne 4 DR.
    expect(entrainer(21, 20)).toEqual(['merFormationChoix', 'merFormationCommandement', 'merFormationCompetence']);
    expect(voileDuMarin()).toBe(appris + 4);
    expect(bourse - toBrass(partyMoneyTotal(get))).toBe(10 * 2 * 12);
    expect(get().journal).toContainEqual(expect.objectContaining({ sorte: 'geste', geste: expect.objectContaining({ verbe: 'formerLEquipage', n: 4 }) }));
    expect(get().pendingSeaActivities).toBeNull();
  });

  it('la part réglée de la leçon la paie, sans toucher à celle des mises du commerce (#3004)', () => {
    semaine([], 10);
    semaine([voile(voileDuMarin() + 9), commandement(20)]);
    const [a, b] = get().party;
    set({ party: [a, b] });
    for (const h of [a, b]) verserEnBourse(get, set, h.id, { gold: 10, silver: 0, brass: 0 });
    const bourses = () => get().party.map((h) => toBrass(bourseOf(h)));
    const [deA, deB] = bourses();
    jouerLaSemaine(get, { [a.id]: { activityId: ACTIVITE } });
    for (const o of get().pendingCascade!.participants[0].options!) expect(o.commune).toMatchObject({ depense: 'gages', montant: { gold: 1 } });
    get().reglerLaPart('commerce', b.id, 7);
    get().reglerLaPart('gages', a.id, 0);
    expect(get().partsReglees).toEqual({ commerce: { [b.id]: 7 }, gages: { [a.id]: 0 } });
    imposerLesD100(21, 20);
    while (get().pendingCascade?.purpose === 'seaActivities') avanceEtapeCascade(get, undefined, () => refKey(VOILE.id, VOILE.spec));
    expect([bourses(), get().partsReglees]).toEqual([[deA, deB - 10 * 2 * 12], null]);
  });

  it('un marin qui sait déjà la Compétence ne dépasse jamais les Augmentations de l’instructeur, qui n’a alors plus rien à lui apprendre', () => {
    semaine([], 10);
    const appris = voileDuMarin();
    expect(appris).toBeGreaterThan(0);
    const instructeur = [voile(appris + 3)]; // Commandement 60 − 20 = 40 : 21 donne 2 DR.
    semaine(instructeur);
    verserEnBourse(get, set, heros().id, { gold: 20, silver: 0, brass: 0 });
    entrainer(21, 20);
    semaine(instructeur);
    entrainer(21, 20);
    expect(voileDuMarin()).toBe(appris + 3);
    semaine(instructeur);
    expect(offre()?.refus).toMatchObject({ motif: 'rienAEnseigner' });
  });

  it('un second instructeur de la semaine, qui n’a plus rien à enseigner quand vient son tour, le lit au récit du jour', () => {
    semaine([], 10);
    const appris = voileDuMarin();
    semaine([voile(appris + 2)]);
    set({ party: get().party.map((h, i) => (i === 1 ? { ...h, skills: [voile(appris + 2)] } : h)) });
    verserEnBourse(get, set, heros().id, { gold: 20, silver: 0, brass: 0 });
    const second = get().party[1];
    entrainer({ [second.id]: { activityId: ACTIVITE } }, 21, 20);
    expect(voileDuMarin()).toBe(appris + 2);
    expect(get().pendingCascade).toBeFalsy();
    expect(get().travelPlan!.log!.flatMap((jour) => jour.lines.map((l) => l.entree))).toContainEqual(expect.objectContaining({ raison: expect.objectContaining({ motif: 'rienAEnseigner' }) }));
  });

  it.each([['le Commandement', [95], 2], ['la Compétence enseignée', [21, 95], 3]] as const)('%s raté : ni gain ni dépense', (_quoi, des, etapes) => {
    semaine([voile(9), commandement(20)]);
    verserEnBourse(get, set, heros().id, { gold: 10, silver: 0, brass: 0 });
    const bourse = toBrass(partyMoneyTotal(get));
    expect(entrainer(...des)).toHaveLength(etapes);
    expect([get().vessel!.formation, toBrass(partyMoneyTotal(get))]).toEqual([undefined, bourse]);
  });

  it('sans marin à bord, sans de quoi payer : l’Activité s’offre fermée, avec sa raison', () => {
    semaine([voile(9)], 0);
    expect(offre()?.refus).toEqual({ motif: 'aucunMarinAEntrainer' });
    semaine([voile(9)]);
    set({ party: get().party.map((h) => ({ ...h, items: [] })) });
    expect(offre()?.refus).toMatchObject({ motif: 'bourseInsuffisante' });
  });

  it('le dernier marin parti, l’équipage ne sait plus rien', () => {
    semaine([voile(9)], 2);
    set({ vessel: { ...get().vessel!, formation: [{ ...VOILE, advances: 7, plafond: 9 }] } });
    applyVesselCrewLoss(get, set, 2, { role: 'mousse', registre: 'crew' }, 'mort');
    expect(get().vessel!.formation).toBeUndefined();
  });
});

describe('Les inscrits aux rôles que les héros laissent libres (MDG 72 l.11, l.34-38)', () => {
  const SEUIL = 'mer-inscrits-aux-roles-libres';
  const regler = (seuil: number) => reglerUneRegleDeLaPartie(partieDuBanc(banc), SEUIL, seuil);
  const roles = () => titulairesDuTest(get, 'progression').map((a) => a.roleId);
  beforeEach(freshState);
  afterEach(() => { set({ vessel: null }); reglerUneRegleDeLaPartie(partieDuBanc(banc), SEUIL); });

  it('un inscrit au rôle libre tient sa rangée, au siège du monde, dès que sa Compétence atteint le seuil', () => {
    semaine([voile(9)], 0);
    const seuls = roles();
    const role = entreeDe('crewTestTypes', 'progression', get().catalogue)!.roles.find((r) => !seuls.includes(r))!;
    set({ vessel: { ...get().vessel!, crew: [{ role, count: 1 }] } });
    const inscrit = membreDuBord(get(), { role, registre: 'crew' }, inscritAuRole(role), sourceDeLaGraine);
    const { value } = crewRoleValue(inscrit, entreeDe('crewRoles', role, get().catalogue)!, navigationDuNavire(get, get().travelPlan!.vehicle!));
    regler(value! + 1);
    expect(roles()).toEqual(seuls);
    regler(value!);
    expect(roles()).toEqual([...seuls, role]);
    const rangee = buildVoyageCrewStep(get, 'progression', 'equipage-progression')!.participants!.find((r) => r.roleId === role)!;
    expect([rangee.id, rangee.interactive, estAuMonde(rangee.id)]).toEqual([inscritAuRole(role), true, true]);
    expect(rangee.porteurDuMonde).toBeTruthy();
  });

  it('un inscrit dont un héros tient déjà le rôle ne s’ajoute pas', () => {
    semaine([voile(9)], 0);
    regler(0);
    const seuls = titulairesDuTest(get, 'progression');
    set({ vessel: { ...get().vessel!, crew: seuls.map(({ roleId }) => ({ role: roleId, count: 3 })) } });
    expect(titulairesDuTest(get, 'progression').map((a) => a.crew.id)).toEqual(seuls.map((a) => a.crew.id));
  });

  it('la Navigation que son profil laisse au choix est celle du navire', () => {
    semaine([], 0);
    const { catalogue } = get();
    const coques = collectionDuCatalogue('vehicles', catalogue).flatMap((v) => propulsionsDuNavire(v.id, undefined, undefined, catalogue).slice(0, 1)
      .flatMap(({ competence }) => (competence.id === VOILE.id && competence.spec ? [{ id: v.id, spec: competence.spec }] : [])));
    expect(new Set(coques.map((c) => c.spec)).size).toBeGreaterThan(1);
    for (const { id, spec } of coques) {
      const ne = membreDuBord({ vessel: { ...get().vessel!, vehicleId: id }, catalogue }, { role: 'timonier', registre: 'crew' }, 'timonier-du-banc', sourceDeLaGraine);
      expect([id, ne.skills.filter((k) => k.id === VOILE.id).map((k) => k.spec)]).toEqual([id, [spec]]);
    }
  });

  it('un blessé au repos ne tient pas de rôle ; le Round engage un marin frais avant de reprendre le même', () => {
    semaine([voile(9)], 0);
    regler(0);
    const seuls = roles();
    const role = entreeDe('crewTestTypes', 'progression', get().catalogue)!.roles.find((r) => !seuls.includes(r))!;
    set({ vessel: { ...get().vessel!, crew: [{ role, count: 1, blessures: [3] }] } });
    expect(roles()).toEqual(seuls);
    const navire = get().travelPlan!.vehicle!;
    set({ vessel: { ...get().vessel!, crew: [{ role, count: 2 }] } });
    const engage = (deja: string[]) => {
      const enCombat = { getState: () => ({ ...get(), battle: { combatants: [], crewActed: { [navire.id]: deja } } }) as unknown as ReturnType<typeof get> }.getState;
      return titulairesDuTestDEquipage(enCombat, navire, get().party, 'progression').find((a) => a.roleId === role)!.crew.id;
    };
    const [premier, second] = [inscritAuRole(role, 0), inscritAuRole(role, 1)];
    expect([engage([]), engage([premier]), engage([premier, second])]).toEqual([premier, second, second]);
  });
});
