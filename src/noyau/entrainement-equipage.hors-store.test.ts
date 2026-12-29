/** L'Entraînement d'équipage, et les inscrits qui tiennent les rôles que les héros laissent libres. MDG 14 l.39-43 ; MDG 15 l.294-300 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toBrass } from '../engine/money';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { crewRoleValue } from '../engine/crewMorale';
import { refKey } from '../engine/careerSlots';
import type { Combatant, SkillInstance } from '../engine/types';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { reglerUneRegleMaison, remettreUneRegleMaison } from '../hote/reglesMaison';
import { partieDuBanc } from './banc.testkit';
import { banc, freshState, get, poserLeBancDeMer, set } from '../voyageEnMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { creditBourse, partyMoneyTotal } from './bourseFlow';
import { carteDeMer } from './carteDeMer.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { estAuMonde, inscritAuRole } from './pendings/cascade';
import { sourceDeLaGraine } from './rollSeam';
import { jouerLaSemaine } from './semaineEnMer.testkit';
import { applyVesselCrewLoss, membreDuBord, navigationDuNavire } from './shipCrew';
import { buildVoyageCrewStep, titulairesDuTest } from './voyageEnMer/equipage';

poserLeBancDeMer();

const ACTIVITE = 'entrainement-equipage';
const VOILE = { id: 'voile', spec: 'cogue' };
const voile = (advances: number): SkillInstance => ({ ...VOILE, characteristic: 'agilite', advances });
const commandement = (advances: number): SkillInstance => ({ id: 'commandement', characteristic: 'sociabilite', advances });
const heros = (): Combatant => get().party[0];
const marin = () => membreDuBord(get(), { role: 'timonier', registre: 'crew' }, 'timonier-du-banc', sourceDeLaGraine);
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

/** Le premier héros entraîne l'équipage : la Voile, puis ses deux Tests aux dés `des`. */
function entrainer(...des: number[]): string[] {
  jouerLaSemaine(get, { [heros().id]: { activityId: ACTIVITE } });
  imposerLesD100(...des);
  const joues: string[] = [];
  for (let i = 0; i < 6 && get().pendingCascade?.purpose === 'seaActivities'; i++) joues.push(avanceEtapeCascade(get, undefined, () => refKey(VOILE.id, VOILE.spec))!);
  vi.restoreAllMocks();
  return joues;
}

const offre = () => reglageDuChoixDeFenetre(get(), 'activitesEnMer', 'activite', heros().id).valeurs?.find((o) => o.valeur === ACTIVITE);

describe('Entraînement d’équipage (MDG 15 l.294-300)', () => {
  beforeEach(freshState);

  it('la Compétence, le Commandement Difficile, la Compétence Difficile : l’équipage gagne les DR du Commandement, 2 pa par marin', () => {
    semaine([voile(9), commandement(20)]);
    creditBourse(get, set, heros().id, { gold: 10, silver: 0, brass: 0 });
    const [avant, bourse] = [voileDuMarin(), toBrass(partyMoneyTotal(get))];
    // Commandement 60 + 20 − 20 = 60 : 21 donne 4 DR ; Voile 60 + 9 − 20 = 49.
    expect(entrainer(21, 40)).toEqual(['merFormationChoix', 'merFormationCommandement', 'merFormationCompetence']);
    expect(get().vessel!.formation).toEqual([{ ...VOILE, advances: 4 }]);
    expect(voileDuMarin()).toBe(avant + 4);
    expect(bourse - toBrass(partyMoneyTotal(get))).toBe(10 * 2 * 12);
    expect(get().journal).toContainEqual(expect.objectContaining({ sorte: 'geste', geste: expect.objectContaining({ verbe: 'formerLEquipage', n: 4 }) }));
    expect(get().pendingSeaActivities).toBeNull();
  });

  it('une seconde fois, l’équipage ne dépasse pas les Augmentations de l’instructeur ; il n’a alors plus rien à lui apprendre', () => {
    semaine([voile(9), commandement(20)]);
    creditBourse(get, set, heros().id, { gold: 10, silver: 0, brass: 0 });
    set({ vessel: { ...get().vessel!, formation: [{ ...VOILE, advances: 7 }] } });
    entrainer(21, 40);
    expect(get().vessel!.formation).toEqual([{ ...VOILE, advances: 9 }]);
    semaine([voile(9)]);
    expect(offre()?.refus).toMatchObject({ motif: 'rienAEnseigner' });
  });

  it.each([['le Commandement', [95], 2], ['la Compétence enseignée', [21, 95], 3]] as const)('%s raté : ni gain ni dépense', (_quoi, des, etapes) => {
    semaine([voile(9), commandement(20)]);
    creditBourse(get, set, heros().id, { gold: 10, silver: 0, brass: 0 });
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
    set({ vessel: { ...get().vessel!, formation: [{ ...VOILE, advances: 7 }] } });
    applyVesselCrewLoss(get, set, 2, { role: 'mousse', registre: 'crew' }, 'mort');
    expect(get().vessel!.formation).toBeUndefined();
  });
});

describe('Les inscrits aux rôles que les héros laissent libres (MDG 14 l.15, l.39-43)', () => {
  const SEUIL = 'mer-inscrits-aux-roles-libres';
  const regler = (seuil: number) => reglerUneRegleMaison(null, {}, partieDuBanc(banc), SEUIL, seuil);
  const roles = () => titulairesDuTest(get, 'progression').map((a) => a.roleId);
  beforeEach(freshState);
  afterEach(() => { set({ vessel: null }); remettreUneRegleMaison(null, {}, partieDuBanc(banc), SEUIL); });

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
});
