/** Les séquelles de monte qui s'ajoutent, et la bête forcée malgré elles, jouées par les gestes du jeu. EDOC 043 l.22-39 ; MyEdO/game#7478 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { TravelMode } from '../engine/travel';
import { mountedSpeedKmh, partyMounts, type Allure, type MountInjury } from '../engine/mountTravel';
import { possessionCapacity, type Possession } from '../engine/possession';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { poserLaSequelle } from './incidentsDeBetes';
import { porteurParId } from './monde/combatants';
import { refusGestePossession } from './possessionsFlow';
import { dossierDuBien } from './possessionsEnVue';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { verserEnBourse } from './bourse.testkit';
import { devisDeTrajet } from './devisDeTrajet';
import type { WorldMap } from './worldMap';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { emptyScene } from './monde/sceneNeuve';

type Bete = Possession & { nature: 'bete' };
let banc: Banc;
const st = () => banc.getState();
const BETE = 'm0';
const bete = (uid = BETE): Bete => st().possessions.find((p) => p.uid === uid) as Bete;
const pv = (uid = BETE) => porteurParId(st(), uid)!.wounds.current;
const poser = (id: MountInjury, uid = BETE) => poserLaSequelle(banc.getState, banc.setState, bete(uid), id);

const scene = (id: string) => Object.assign(emptyScene('scene-test', 10, 10), { id, label: id });
const carte = (km: number, modes: TravelMode[]): WorldMap => ({
  id: 'carte-test', label: 'Carte',
  places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'sa' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'sb' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km, modes, perilDie: 0 }],
});
const palefroi = (i: number) => ({
  uid: `m${i}`, ownerId: `h${i}`, nature: 'bete', ref: { id: 'cheval-de-monte' }, location: { kind: 'avec-son-proprietaire' }, items: [],
}) as Possession;
const chargee = (i: number) => ({ ...palefroi(i), cargo: [{ uid: 'lot1', cargoId: 'commerce-terre', enc: 5, pricePerEncBrass: 1 }] }) as unknown as Possession;

/** Le groupe de `n` héros au lieu A, un palefroi chacun, une route de `km` vers B, sous la règle des allures et, ou non, celle des Étapes. */
function installer(km: number, { etapes = false, n = 1, catalogue }: { etapes?: boolean; n?: number; catalogue?: Catalogue } = {}): void {
  banc = ouvrirLeBanc(catalogue && { catalogue });
  reglerLaPartie('voyage-allures', true);
  reglerLaPartie('voyage-etapes', etapes);
  banc.setState({ party: Array.from({ length: n }, (_, i) => combattantDeTest({ id: `h${i}`, camp: 'groupe', label: `Héros ${i}` })) });
  st().chargerLeProjet({ scenes: [scene('sa'), scene('sb')], entryId: 'sa', projet: null, worldMap: carte(km, ['pied', 'monture']) });
  banc.setState({ possessions: Array.from({ length: n }, (_, i) => palefroi(i)) });
}
const partir = (allure?: Allure, hoursPerDay?: number) => st().partirEnVoyage('r1', allure ? 'monture' : 'pied', { allure, hoursPerDay });
/** La nuit de la halte, puis la journée de route suivante. */
const dormir = () => { st().fenetreValider('repos'); draineCascade(banc.getState); };
const allerAuBout = () => { for (let i = 0; i < 30 && st().travelPlan; i++) { draineCascade(banc.getState); if (st().pendingRest) st().fenetreValider('repos'); } };
const plan = () => st().travelPlan!;

beforeEach(() => { installer(200); });

describe('les séquelles s’ajoutent (EDOC 043 l.22-39)', () => {
  it('deux séquelles prises en route coexistent, malus et allure composés, et l’arrivée lève chacune selon sa rangée', () => {
    installer(80); // une nuit au plus : seule une bête Exténuée s’enfuit (AA 66 l.9)
    partir('pas');
    draineCascade(banc.getState);
    poser('sangle-cassee');
    poser('perte-d-un-fer');
    expect(poser('sangle-cassee'), 'déjà portée').toEqual([]);
    expect(bete().mountInjuries).toEqual(['sangle-cassee', 'perte-d-un-fer']);
    expect(mountedSpeedKmh(partyMounts(st().party, st().possessions), 'trot')).toBe(10.5);
    poser('patte-brisee');
    allerAuBout();
    expect([st().travelPlan, bete().destroyed], 'prémisse : arrivé, la bête encore au groupe').toEqual([null, undefined]);
    expect(bete().mountInjuries).toEqual(['patte-brisee']);
    const levees = st().journal.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'sequelleDeMonte' && e.detail.levee ? [e.cible.id] : []));
    expect(levees).toEqual(['sangle-cassee', 'perte-d-un-fer']);
  });
});

describe('la bête déferrée (EDOC 043 l.32)', () => {
  it('forcée au trot, elle devient boiteuse et l’ordre tombe', () => {
    poser('perte-d-un-fer');
    st().forcerLaBete(BETE);
    expect([bete().forcage, pv()], 'l’ordre ne coûte rien').toEqual([{ ordre: true }, porteurParId(st(), BETE)!.wounds.max]);
    partir('trot');
    expect(bete().mountInjuries).toEqual(['perte-d-un-fer', 'boiteux']);
    expect(bete().forcage?.ordre).toBeUndefined();
    expect(plan().kmDone, 'le jour s’est couru au trot').toBeCloseTo(17.5 * plan().hoursPerDay);
  });

  it('forcée au trot, elle prend aussi ses heures de trop, comme une bête saine', () => {
    const extenue = (deferree: boolean): number | undefined => {
      installer(140);
      if (deferree) poser('perte-d-un-fer');
      lesDesA(1, 5, () => { if (deferree) st().forcerLaBete(BETE); partir('trot', 8); draineCascade(banc.getState); });
      return porteurParId(st(), BETE)!.conditions?.find((c) => c.id === 'extenue')?.value;
    };
    const saine = extenue(false);
    expect(saine, 'prémisse : poussée au-delà de son Endurance').toBeGreaterThan(0);
    expect(extenue(true)).toBe(saine);
  });

  it('non forcée, elle reste au pas et ne boite pas', () => {
    poser('perte-d-un-fer');
    partir('trot');
    expect(bete().mountInjuries).toEqual(['perte-d-un-fer']);
    expect(plan().kmDone).toBeCloseTo(10.5 * plan().hoursPerDay);
  });
});

describe('la bête boiteuse (EDOC 043 l.24)', () => {
  beforeEach(() => { poser('boiteux'); });

  it('ni montée ni chargée ; forcée, elle se monte et porte, à prix payé sur-le-champ hors voyage, une fois par jour', () => {
    expect(refusGestePossession(st(), BETE, { kind: 'monter' })).toEqual({ motif: 'pasMontable' });
    expect(possessionCapacity(bete())).toBe(0);
    const max = pv();
    lesDesA(7, 96, () => {
      st().forcerLaBete(BETE);
      expect(draineEtapes(banc.getState).map((e) => e.kind), 'un 7 n’ouvre aucun Test').toEqual(['operationsDe']);
      st().menagerLaBete(BETE);
      st().forcerLaBete(BETE);
      expect(st().pendingCascade).toBeNull();
    });
    expect(pv()).toBe(max - 7);
    expect(refusGestePossession(st(), BETE, { kind: 'monter' })).toBeNull();
    expect(possessionCapacity(bete())).toBeGreaterThan(0);
    st().menagerLaBete(BETE);
    expect(refusGestePossession(st(), BETE, { kind: 'monter' })).toEqual({ motif: 'pasMontable' });
  });

  it('sur 8 et plus, le Test ; l’Échec la blesse à une patte, la Réussite non', () => {
    for (const [d100, jambes] of [[96, true], [5, false]] as const) {
      installer(200);
      poser('boiteux');
      lesDesA(8, d100, () => {
        st().forcerLaBete(BETE);
        const etapes = draineEtapes(banc.getState);
        expect(etapes[1]).toMatchObject({ kind: 'testDeclenche', actorId: BETE, difficulty: 'intermediaire' });
      });
      expect((bete().corps?.criticalWounds ?? 0) > 0).toBe(jambes);
      expect(st().journal.some((e) => e.sorte === 'consequencePerdue')).toBe(false);
    }
  });

  it('le Test qu’impose la blessure à la patte se joue sur elle, et cette blessure se clôt après lui', () => {
    installer(200, { catalogue: catalogueDuJeu5e() });
    poser('boiteux');
    imposerLesD100(75, 96, 5, 5, 96); // 8 au dé du prix, l'Échec, le côté, une rangée de critique à Test, l'Échec de ce Test
    st().forcerLaBete(BETE);
    expect(draineEtapes(banc.getState).filter((e) => e.kind === 'testDeclenche')).toHaveLength(2);
    vi.restoreAllMocks();
    expect(bete().corps?.criticalWounds).toBe(1);
    expect(bete().corps?.critiquesEnCours?.filter((c) => c.enResolution)).toEqual([]);
    expect(st().journal.filter((e) => e.sorte === 'consequencePerdue')).toEqual([]);
  });

  it('le 8+ se lit au dé, pas aux Blessures qui lui restent', () => {
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, blessures: 5 }) as Possession) }));
    lesDesA(9, 5, () => {
      st().forcerLaBete(BETE);
      expect(draineEtapes(banc.getState).map((e) => e.kind)).toContain('testDeclenche');
    });
  });

  it('forcée en voyage, elle paie chaque jour de route, une seule fois par jour', () => {
    const max = pv();
    lesDesA(3, 5, () => {
      st().forcerLaBete(BETE);
      draineCascade(banc.getState);
      expect(pv(), 'payé au geste').toBe(max - 3);
      partir('pas');
      draineCascade(banc.getState);
      expect(bete().forcage?.paye).toBe(dayIndex(st().travelPlan!.departAt!));
      expect(pv(), 'le même jour ne se paie pas deux fois').toBe(max - 3);
      dormir();
      expect([plan().mode, bete().forcage?.paye]).toEqual(['monture', dayIndex(plan().departAt!) + 1]);
      expect(pv()).toBe(max - 6);
    });
  });

  it('l’ordre donné en voyage ne coûte rien avant la route', () => {
    partir();
    draineCascade(banc.getState);
    const avant = pv();
    st().forcerLaBete(BETE);
    expect([bete().forcage, st().pendingCascade, pv()]).toEqual([{ ordre: true }, null, avant]);
  });

  it('un attelage lancé au pas de course ne l’épargne pas', () => {
    installer(30, { etapes: true });
    st().chargerLeProjet({ scenes: [scene('sa'), scene('sb')], entryId: 'sa', projet: null, worldMap: carte(30, ['diligence']) });
    verserEnBourse(banc.getState, banc.setState, 'h0', { gold: 20, silver: 0, brass: 0 });
    banc.setState({ possessions: [chargee(0)] });
    poser('boiteux');
    lesDesA(3, 5, () => {
      const [avant, etapes] = [pv(), devisDeTrajet(st(), 'groupe', st().worldMap!.routes[0], lieuDeTest('pa'), 'diligence').etapes!];
      let vues = etapes;
      const lacher = banc.subscribe((s) => { vues = Math.max(vues, s.travelPlan?.etapes ?? 0); });
      st().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', allure: 'galop' });
      draineCascade(banc.getState);
      lacher();
      expect([pv(), vues]).toEqual([avant - 3, etapes + 1]);
    });
  });

  it('la fiche du bien offre de la forcer, puis de la ménager', () => {
    const offre = () => dossierDuBien(st(), 'h0', BETE)?.forcage;
    expect(offre()).toMatchObject({ action: 'forcer', refus: null, geste: { verbe: 'forcerLaBete', args: [BETE] } });
    st().forcerLaBete(BETE);
    expect(offre()).toMatchObject({ action: 'menager', refus: null, geste: { verbe: 'menagerLaBete', args: [BETE] } });
    installer(200);
    expect([offre(), refusGestePossession(st(), BETE, { kind: 'forcer' })]).toEqual([null, { motif: 'rienAForcer' }]);
  });

  it('chargée sans ordre, elle paie ; ni forcée ni chargée, elle ne paie rien', () => {
    const max = pv();
    lesDesA(3, 5, () => { partir(); draineCascade(banc.getState); });
    expect([pv(), bete().forcage]).toEqual([max, undefined]);
    installer(200);
    banc.setState({ possessions: [chargee(0)] });
    poser('boiteux');
    lesDesA(3, 5, () => { partir(); draineCascade(banc.getState); });
    expect(bete().forcage?.ordre).toBeUndefined();
    expect(pv()).toBe(max - 3);
  });
});

describe('l’Étape de plus (EDOC 043 l.24)', () => {
  it('compte une fois par trajet et coûte son jour', () => {
    installer(60, { etapes: true });
    const prevues = devisDeTrajet(st(), 'groupe', st().worldMap!.routes[0], lieuDeTest('pa'), 'pied').etapes!;
    poser('boiteux');
    const t0 = st().gameTime;
    partir();
    draineCascade(banc.getState);
    expect([plan().etapes, plan().etapeDesBetes]).toEqual([prevues + 1, true]);
    expect(st().gameTime - t0, 'le jour de retard et la marche').toBeGreaterThanOrEqual(MINUTES_PER_DAY);
    dormir();
    expect(st().travelPlan?.etapes ?? prevues + 1, 'une fois par trajet').toBe(prevues + 1);
  });

  it('deux jours de retard dans la même séquence se jouent tous deux', () => {
    installer(60, { etapes: true });
    partir();
    const avant = plan().etapes!;
    const t0 = st().gameTime;
    for (let i = 0; i < 2; i++) jouerLesOpsDuMonde(banc.getState, banc.setState, [{ op: 'etapes', n: 1 }], { referent: () => undefined, heros: () => ['h0'] });
    draineCascade(banc.getState);
    expect(plan().etapes).toBe(avant + 2);
    expect(st().gameTime - t0).toBeGreaterThanOrEqual(2 * MINUTES_PER_DAY);
  });
});

describe('le groupe qui avait mis pied à terre (MyEdO/game#7478)', () => {
  it('redevenu tout entier monté, il reprend la selle au matin, à l’allure du départ', () => {
    installer(400, { n: 2 });
    partir('trot', 4); // dans l'endurance des bêtes
    draineCascade(banc.getState);
    poser('boiteux', 'm1');
    dormir();
    expect([plan().mode, plan().allure]).toEqual(['pied', undefined]);
    st().forcerLaBete('m1');
    dormir();
    expect([plan().mode, plan().allure]).toEqual(['monture', 'trot']);
    expect(st().journal).toContainEqual({ sorte: 'geste', acteur: null, geste: { verbe: 'reprendreLaSelle' } });
  });
});
