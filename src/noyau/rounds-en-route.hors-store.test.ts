/**
 * LES ROUNDS DES ÉTATS SUR LES CHEMINS QUI FONT PASSER LE TEMPS (#4855), au cœur 4e : repos d'interlude, trajet
 * terrestre, journée fluviale, naufrage, pas en mer détaillé. LDB 16 l.76, l.105 ; LDB 47 l.309 ; LRCC 23 l.107
 */
import { describe, expect, it } from 'vitest';
import { dawnMinute, MINUTES_PER_DAY } from '../engine/clock';
import { blesseDeTest, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { verserEnBourse } from './bourse.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { draineEtapes, naitreDOffice } from './cascade.testkit';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { avecRencontres } from './monde/encounterAuthoring';
import { type Scene } from './monde/scene';
import { flowFromEffects } from './monde/flow';
import { sleepParty } from './restFlow';
import { continueRiverDayAfterExposure } from './perilsDuFleuve';
import { continuerLeTempsEnMer } from './voyageEnMer/journee';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import type { MapRouteTrace } from './worldMap';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

const SOUILLURE = sortDeTest('souillure-en-route', { duration: { kind: 'clock', value: { bonusOf: 'force-mentale' }, unite: 'minutes', plus: true } });
poserLesSorts(SOUILLURE);

const DEPART = MINUTES_PER_DAY + 8 * 60;

type Programme = Jeu['scheduledEffects'];

/** Le banc à 8 h, le héros `h` et le batelier du groupe au lieu A d'une route `trace` qui mène au lieu B, sous `programme`. */
function auDepart(h: Combatant, trace: Partial<MapRouteTrace>, programme: Programme): Banc {
  const banc = ouvrirLeBanc({ desFixes: true });
  const batelier = combattantDeTest({ id: 'batelier', camp: 'groupe', fate: 0, skills: [
    { id: 'ramer', characteristic: 'force', advances: 50 },
    { id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 50 },
  ] });
  const scene = (id: string): Scene => avecRencontres({ ...emptyScene('scene-test', 8, 8), id }, [
    { id: 'enc-guet-apens', enemies: [{ creature: { id: 'mutant' }, pos: { x: 6, y: 6 } }] },
  ]);
  const { voie: _voie, ...route } = carteDeMer.routes[0];
  banc.setState({ party: [batelier, h] });
  banc.getState().chargerLeProjet({
    scenes: [scene('port-a'), scene('port-b')], entryId: 'port-a', projet: null,
    worldMap: { ...carteDeMer, routes: [{ ...route, perilDie: 0, ...trace }] },
  });
  naitreDOffice(banc.getState);
  const jour = Math.floor(DEPART / MINUTES_PER_DAY);
  banc.setState({ gameTime: DEPART, lastUpkeepDay: jour, lastNightDay: jour, scheduledEffects: programme });
  return banc;
}

/** La clôture d'une journée de descente qui atteint B, sa navigation jouée ; `naufrage` : la coque a coulé. */
function clotureFluviale(h: Combatant, programme: Programme, naufrage: boolean): Banc {
  const banc = auDepart(h, { km: 45, modes: ['barge-fluviale'], voie: { id: 'fluvial' } }, programme);
  const { getState: get, setState: set } = banc;
  const plan = planDeDescente(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale', { cadence: 'jourParJour' })!;
  const jour = { kmFrom: 0, kmTo: plan.km, hours: 24, lines: [] };
  set({ travelPlan: { ...plan, river: { ...plan.river, pendingFinish: { etape: 'exposition', jour } } } });
  if (naufrage) poserSurLaCoqueDuTrajet(banc, 'naufrage');
  continueRiverDayAfterExposure(get, set);
  return banc;
}

interface Chemin {
  nom: string;
  /** Lance le chemin avec le héros `h` dans le groupe, sous les effets `programme`. */
  lancer: (h: Combatant, programme?: Programme) => Banc;
  /** La minute où le chemin a rendu son temps, depuis le départ. */
  duree: number;
  /** Le chemin est allé au bout. */
  fini: (banc: Banc) => boolean;
}

const sansTrajet = (banc: Banc) => banc.getState().travelPlan === null;

const CHEMINS: Chemin[] = [
  {
    nom: 'repos d’interlude',
    lancer: (h, programme = []) => {
      const banc = auDepart(h, {}, programme);
      sleepParty(banc.getState, banc.setState, 1, { fedDaily: 'offert' });
      return banc;
    },
    duree: MINUTES_PER_DAY - 8 * 60 + dawnMinute(),
    fini: (banc) => banc.getState().lastNightDay === 2,
  },
  {
    nom: 'trajet terrestre',
    lancer: (h, programme = []) => {
      const banc = auDepart(h, { km: 12, modes: ['diligence'] }, programme);
      verserEnBourse(banc.getState, banc.setState, 'batelier', { gold: 1, silver: 0, brass: 0 });
      banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur' });
      return banc;
    },
    duree: 120,
    fini: sansTrajet,
  },
  { nom: 'journée fluviale', lancer: (h, programme = []) => clotureFluviale(h, programme, false), duree: MINUTES_PER_DAY, fini: sansTrajet },
  { nom: 'naufrage', lancer: (h, programme = []) => clotureFluviale(h, programme, true), duree: MINUTES_PER_DAY, fini: sansTrajet },
  {
    nom: 'pas en mer détaillé',
    lancer: (h, programme = []) => {
      const banc = auDepart(h, { km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }, programme);
      const { getState: get, setState: set } = banc;
      set({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea, tempsEnMer: { fin: DEPART + 600 } } } });
      continuerLeTempsEnMer(get, set);
      return banc;
    },
    duree: 600,
    fini: (banc) => !!banc.getState().travelPlan && !banc.getState().travelPlan!.sea!.tempsEnMer,
  },
];

const enRoute = (over: SurchargeDeCombattant): SurchargeDeCombattant => ({ id: 'h', label: fixtureText('Porteur'), camp: 'groupe', fate: 0, ...over });
const porteur = (banc: Banc) => banc.getState().party.find((c) => c.id === 'h')!;
const etapeCourante = (banc: Banc) => {
  const p = banc.getState().pendingCascade;
  return p?.participants[p.cursor];
};
/** Le chemin est allé au bout, à son heure, sans séquence en attente. */
function attendreLeBout(banc: Banc, { duree, fini }: Chemin): void {
  const s = banc.getState();
  expect({ fini: fini(banc), heure: s.gameTime, cascade: s.pendingCascade, parquees: s.suspendedCascades })
    .toEqual({ fini: true, heure: DEPART + duree, cascade: null, parquees: [] });
}

describe.each(CHEMINS)('$nom', (chemin) => {
  it('la récupération est celle du cœur 4e, et un groupe que rien n’atteint va au bout sans fenêtre des Rounds', () => {
    const banc = chemin.lancer(combattantDeTest(enRoute({})));
    expect(momentDeLaRecuperation(banc.getState().catalogue)).toBe('apresLeSommeil');
    expect(etapeCourante(banc)?.kind).not.toBe('suiteDuTrajet');
    draineEtapes(banc.getState);
    attendreLeBout(banc, chemin);
  });

  it('un Inconscient à 0 Blessure sous 2 Hémorragique coagule ou meurt (LDB 16 l.105)', () => {
    const banc = chemin.lancer(blesseDeTest(0, enRoute({ conditions: [{ id: COND.hemorragique, value: 2 }, { id: COND.inconscient, value: 1 }] })));
    draineEtapes(banc.getState);
    const h = porteur(banc);
    expect(!!h.dead || !hasCondition(h, COND.hemorragique, banc.getState().catalogue)).toBe(true);
    attendreLeBout(banc, chemin);
  });

  it('un Empoisonné suspend le chemin sur sa Résistance au premier Round, puis le chemin reprend (LDB 16 l.76)', () => {
    const banc = chemin.lancer(blesseDeTest(10, enRoute({ characteristics: { endurance: 65 }, conditions: [{ id: 'empoisonne', value: 1 }] })));
    expect(etapeCourante(banc)).toMatchObject({ kind: 'testDeclenche', actorId: 'h' });
    expect(porteur(banc).wounds.current).toBe(9);
    expect([chemin.fini(banc), banc.getState().gameTime], 'l’horloge attend derrière le Test').toEqual([false, DEPART]);
    const jouees = draineEtapes(banc.getState, 200, () => 5);
    expect(jouees.filter((e) => e.kind === 'testDeclenche')).toHaveLength(1);
    expect(hasCondition(porteur(banc), 'empoisonne', banc.getState().catalogue)).toBe(false);
    attendreLeBout(banc, chemin);
  });

  it('le combat qu’un effet programmé ouvre trouve les Rounds du pas déjà joués (LDB 16 l.76, l.105)', () => {
    const banc = chemin.lancer(combattantDeTest(enRoute({ activeEffects: [{ label: 'Transe', bonus: 0, duration: { scale: 'rounds', left: 6 } }] })), [
      { executeAt: DEPART + 60, flow: flowFromEffects([{ type: 'startCombat', encounter: { id: 'enc-guet-apens' } }]) },
    ]);
    for (let n = 0; n < 40 && !banc.getState().battle && banc.getState().pendingCascade; n++) draineEtapes(banc.getState, 1);
    expect(banc.getState().battle?.combatants.find((c) => c.id === 'h')?.activeEffects).toEqual([]);
  });

  it('un Empoisonné et un effet programmé : la Résistance se joue, puis le combat s’ouvre', () => {
    const banc = chemin.lancer(blesseDeTest(10, enRoute({ characteristics: { endurance: 65 }, conditions: [{ id: 'empoisonne', value: 1 }] })), [
      { executeAt: DEPART + 60, flow: flowFromEffects([{ type: 'startCombat', encounter: { id: 'enc-guet-apens' } }]) },
    ]);
    const jouees: string[] = [];
    for (let n = 0; n < 40 && !banc.getState().battle && banc.getState().pendingCascade; n++) jouees.push(...draineEtapes(banc.getState, 1, () => 5).map((e) => e.kind));
    expect(jouees.filter((k) => k === 'testDeclenche')).toHaveLength(1);
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(hasCondition(h, 'empoisonne', banc.getState().catalogue)).toBe(false);
  });

  it('une durée « + » échue reçoit son offre de prolongation, puis le chemin reprend (LDB 47 l.309 ; LRCC 23 l.107)', () => {
    const banc = chemin.lancer(combattantDeTest(enRoute({
      activeEffects: [{ label: 'Souillure', bonus: 0, duration: { scale: 'clock', until: DEPART + 3 }, sourceSpellId: SOUILLURE.id }],
    })));
    expect(etapeCourante(banc)).toMatchObject({ kind: 'sortProlongeChoix', actorId: 'h' });
    expect(chemin.fini(banc)).toBe(false);
    draineEtapes(banc.getState, 200, undefined, (e) => (e.kind === 'sortProlongeChoix' ? 'non' : undefined));
    expect(porteur(banc).activeEffects ?? []).toEqual([]);
    attendreLeBout(banc, chemin);
  });
});
