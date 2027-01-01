import { beforeEach, describe, expect, it } from 'vitest';
import { deFixe, deMin } from '../engine/dice.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { navigationFluviale } from '../engine/riverNavigation';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { appliquerEnChaine, avanceJusquAuGenre } from './cascade.testkit';
import { mettreAQuai } from './descente.testkit';
import { applyEffects } from './effets/effets';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { CascadeStep } from './pendings/cascade';
import { buildRiverDayCascade } from './riverVoyageFlow';

/** LES ÉCUEILS DU FLEUVE et leurs nautoniers, vrais ou faux. MSRC 31 l.13-27 ; MSRC 42 l.9-25 */
let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const reik = () => get().worldMap!.routes[0];
const coque = () => get().travelPlan!.vehicle!.wounds.current;
const bourse = () => get().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0);
const nautonier = () => navigationFluviale(get().catalogue).nautonier;
const jouer = (step: CascadeStep, de = deMin) => appliquerEnChaine(get, set, step, de);
const reussi = { roll: 5, target: 50, sl: drFixe(4), success: verdictFixe(true) };
const rate = { roll: 99, target: 30, sl: drFixe(-6), success: verdictFixe(false) };

/** Devant les rochers, barre tenue par un héros que sa Navigation ne guide pas ; rend ce qui s'ouvre. */
function devantLesRochers(): CascadeStep[] {
  const [timonier] = get().party;
  const { steps } = buildRiverDayCascade(get, set, reik());
  set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'voile' && s.id !== 'ramer') })) });
  const plan = get().travelPlan!;
  set({ travelPlan: { ...plan, river: { ...plan.river!, day: { ...plan.river!.day!, timonier: timonier.id } } } });
  return jouer(garanti(steps.find((s) => s.kind === 'fleuveTestDePeril'), 'rochers', 'péril')).ouvertes;
}

beforeEach(() => {
  banc = ouvrirLeBanc();
  mettreAQuai(banc, false, 45, { riverPerils: [{ perilId: 'rochers', chance: 100 }] });
  set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), reik(), 'barge-fluviale')! });
});

describe('un nautonier devant l’écueil que le timonier ne connaît pas', () => {
  it('pris, il fait passer le bateau sans Test et le groupe lui paie le prix d’un grand bateau (MSRC 31 l.17-19)', () => {
    const [offre] = devantLesRochers();
    expect(offre.kind).toBe('fleuveNautonier');
    const [avant, intacte] = [bourse(), coque()];
    const passe = jouer({ ...offre, chosen: 'nautonier' }, deFixe(100));
    expect(passe.ouvertes).toEqual([]);
    expect([avant - bourse(), coque()]).toEqual([nautonier().grandBateau.sous, intacte]);
    expect(passe.applique.some((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'passageConnu')).toBe(true);
  });

  it('un petit bateau paie moins (MSRC 31 l.17)', () => {
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, vehicle: { ...plan.vehicle!, creatureId: 'esquif' } } });
    const [offre] = devantLesRochers();
    const avant = bourse();
    jouer({ ...offre, chosen: 'nautonier' }, deFixe(100));
    expect(avant - bourse()).toBe(nautonier().petitBateau.sous);
  });

  it('bourse trop courte, il se refuse ; passer seul reste offert et le défaut', () => {
    set({ party: get().party.map((h) => withBourseMoney(h, fromBrass(0), idsDeTest)) });
    const [offre] = devantLesRochers();
    expect(offre.defaultChoice).toBe('seul');
    expect(offre.options!.map((o) => [o.key, !!o.refus])).toEqual([['nautonier', true], ['seul', false]]);
  });

  it('seul, la Perception réussie passe l’écueil ; manquée, l’Agilité l’évite encore (MSRC 31 l.19)', () => {
    const intacte = coque();
    const [offre] = devantLesRochers();
    const [reperage] = jouer({ ...offre, chosen: 'seul' }).ouvertes;
    expect([reperage.kind, reperage.teste]).toMatchObject(['fleuveDetectionDePeril', { skill: { id: 'perception' } }]);
    expect(jouer({ ...reperage, result: reussi }).ouvertes).toEqual([]);
    const [evitement] = jouer({ ...reperage, result: rate }).ouvertes;
    expect(evitement.teste).toMatchObject({ characteristic: 'agilite' });
    jouer({ ...evitement, result: reussi });
    expect(coque()).toBe(intacte);
    jouer({ ...evitement, result: rate }, deFixe(100));
    expect(coque()).toBeLessThan(intacte);
  });
});

describe('les naufrageurs (MSRC 42 l.9-25)', () => {
  const abord = (op: object) => {
    set({ pendingCascade: null });
    applyEffects(get, set, [{ type: 'ops', on: 'groupe', ops: [op as never] }]);
  };
  const genre = () => get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind;

  it('le faux nautonier s’ouvre sur l’Intuition opposée à son Charme, l’écueil du jour retenu', () => {
    buildRiverDayCascade(get, set, reik());
    abord({ op: 'perilDuBateau', peril: { id: 'rochers' }, abord: 'imposteur' });
    expect(get().travelPlan!.river!.day!.ecueil).toBe('rochers');
    avanceJusquAuGenre(get, 'testOppose');
    expect(genre()).toBe('testOppose');
  });

  it('jeté sur l’écueil du jour, le bateau le heurte ; sans nautonier, son timonier le passe', () => {
    buildRiverDayCascade(get, set, reik());
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, day: { ...plan.river!.day!, ecueil: 'rochers', timonier: get().party[0].id } } } });
    const intacte = coque();
    abord({ op: 'perilDuBateau', abord: 'sansNautonier' });
    expect([coque(), genre()]).toEqual([intacte, undefined]);
    abord({ op: 'perilDuBateau', abord: 'heurte' });
    expect(genre()).toBe('fleuveEcueilHeurte');
    jouer(get().pendingCascade!.participants[0], deFixe(100));
    expect(coque()).toBeLessThan(intacte);
  });

  it('la cargaison cédée quitte le navire ; sans cargaison, le journal le dit', () => {
    set({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest(), cargo: [{ uid: 'l1', cargoId: 'vin-eau-de-vie', enc: 5, basePriceGold: 1 }] } });
    abord({ op: 'cederLaCargaison' });
    expect(get().vessel!.cargo ?? []).toEqual([]);
    expect(get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'chargement' ? [e.fait.valeur] : []))).toEqual([-5]);
    abord({ op: 'cederLaCargaison' });
    expect(get().journal.some((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'pillageSansCargaison')).toBe(true);
  });
});
