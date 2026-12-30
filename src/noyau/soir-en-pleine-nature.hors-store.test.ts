/**
 * LE SOIR, HORS DES ROUTES (MyEdO/game#8014), au groupe et à une compagnie du tour : une fenêtre pour tous, la cuisine d'office quand il
 * y a du cru, la fin d'un trajet qui n'arrive pas, et le banc du tour qui nomme la main qui manque. DSLF 079 l.69 ; DSLF 116 l.5 ; DSLF 119 l.7-11
 */
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { setCadence } from '../engine/cadence';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { estRationCrue } from '../engine/provisions';
import type { Combatant, SkillInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { poserLaBibliothequeDuTour, XY } from '../tourDeCampagneAuBanc.testkit';
import { draineLeTour } from '../tourAuSiege.testkit';
import * as tour from '../pleineNatureAuTour.testkit';
import { jeuBranche } from './branchement';
import { avanceEtapeCascade } from './cascade.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { A_L_EAU, CAMPER, RIEN, banc, get, jouerLeJour, partir, plan, type Jouee } from './pleineNature.testkit';
import { apresLaRencontreEnChemin } from './tourDeCampagne/rencontre';
import { rentrerAuxCamps } from './tourDeCampagne/cloture';
import { trajetDEtape } from './voyageursDuTrajet';

poserLaBibliothequeDuTour();
beforeEach(() => { setCadence('manuel'); setDesFixes(true); onTestFinished(resetDesFixes); });

const [CUISINER, CHASSER, JOURNAL] = ['cuisiner', 'chasser-en-pleine-nature', 'tenir-un-journal'];
const CANNE = { trappingId: 'canne-a-peche' };
const SURVIE = [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 20 } as SkillInstance];
/** Les fenêtres du soir, celles où quelqu'un choisit. */
const fenetres = (jouees: readonly (Jouee | tour.Jouee)[]) => jouees.filter((j) => j.kind === 'etapeCampConvenu' || j.kind === 'choixDActiviteSupplementaire');
const rations = (heros: readonly Combatant[]) => heros.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'ration');
const activites = (resultats: readonly { actorId: string; activityId: string }[] | undefined, depuis = 0) => (resultats ?? []).slice(depuis).map((r) => [r.actorId, r.activityId]);

/** Joue ce qui se présente au groupe, étapes et nuits, tant que `reste`. */
const jouerTantQue = (reste: () => unknown) => {
  for (let i = 0; i < 40 && reste(); i++) { if (get().pendingCascade) avanceEtapeCascade(get, () => 1); else if (get().pendingRest) get().fenetreValider('repos'); else banc.reprendreTout(); }
};

describe('un soir, une fenêtre', () => {
  it('au groupe : ce qui est convenu, nommé, se joue d’un geste', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    const [soir, ...autres] = fenetres(jouerLeJour({}));
    expect([autres, soir.defaut, soir.options, soir.detail]).toEqual([[], 'convenu', ['convenu', 'chacun'], 'H : Camper · K se repose']);
    expect(activites(plan().stage!.results, plan().stage!.auCamp)).toEqual([['h', CAMPER]]);
  });

  it('au tour : la même, à la table d’un joueur', () => {
    const c = tour.enMarche(['naviguer', tour.A_L_EAU]);
    const [soir, ...autres] = fenetres(tour.jouerLeTour(c, {}));
    expect([autres, soir.defaut, soir.options]).toEqual([[], 'convenu', ['convenu', 'chacun']]);
    expect(soir.detail).toMatch(/^Héros g[ab] : Camper · Héros g[ab] se repose$/);
    expect(activites(tour.trajet(c).stage!.results, tour.trajet(c).stage!.auCamp).map(([, activite]) => activite)).toEqual([CAMPER]);
  });

  it('chacun tient compte des précédents : personne n’a navigué, l’un navigue, l’autre campe', () => {
    partir({ h: A_L_EAU, k: A_L_EAU });
    expect(fenetres(jouerLeJour({}))[0].detail).toMatch(/^H : (Naviguer|Camper) · K : (Naviguer|Camper)$/);
    expect(new Set(plan().stage!.results.slice(plan().stage!.auCamp).map((r) => r.activityId))).toEqual(new Set(['naviguer', CAMPER]));
  });

  it('décider pour chacun ouvre le choix de l’un, puis de l’autre', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    const jouees = fenetres(jouerLeJour({}, { camp: { h: 'renoncer', k: CAMPER } }));
    expect(jouees.map((j) => [j.kind, j.id])).toEqual([
      ['etapeCampConvenu', 'camp-convenu'], ['choixDActiviteSupplementaire', 'activite-camp-h'], ['choixDActiviteSupplementaire', 'activite-camp-k'],
    ]);
    expect(jouees[1].detail, 'le choix dit ce que chaque Activité rapporte').toBe('+3 DR ou plus : un raccourci : une Étape de moins.');
    expect(activites(plan().stage!.results, plan().stage!.auCamp)).toEqual([['k', CAMPER]]);
  });

  it('un seul en marche choisit aussitôt', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === 'k' ? { ...h, dead: true } : h)) }));
    expect(fenetres(jouerLeJour({})).map((j) => j.id)).toEqual(['activite-camp-h']);
  });

  it('la fenêtre ouverte se relit de la sauvegarde', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    const ouverte = () => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
    for (let i = 0; i < 40 && ouverte()?.kind !== 'etapeCampConvenu'; i++) avanceEtapeCascade(get, (e) => (e.kind === 'etape-meteo' ? 45 : 1));
    const lue = lireSave(JSON.stringify(snapshotSave(get(), '2026-12-30T00:00:00.000Z')), null, get().catalogue);
    const p = typeof lue === 'object' ? lue?.data.pendingCascade : undefined;
    expect(p?.participants[p.cursor]).toEqual(JSON.parse(JSON.stringify(garanti(ouverte(), 'etapeCampConvenu', 'fenêtre du soir'))));
  });
});

describe('la cuisine d’office, DSLF 119 l.7-11', () => {
  it('du cru au sac, le groupe le cuit sans le demander', () => {
    partir({ h: 'naviguer', k: CHASSER }, { objets: [CANNE], avancees: SURVIE });
    expect(fenetres(jouerLeJour({ h: 10, k: 1 })).map((j) => j.detail)).toEqual([expect.stringContaining('Cuisiner')]);
    const portees = rations(get().party);
    expect([portees.length > 0, portees.some((i) => estRationCrue(i, get().catalogue))]).toEqual([true, false]);
  });

  it('l’IA de la compagnie cuit de même', () => {
    const c = tour.enMarche(['naviguer', CHASSER], { objets: [CANNE], vivres: false, avancees: SURVIE, pilotee: true });
    tour.jouerLeTour(c, { ga: 10, gb: 1 });
    expect(activites(tour.trajet(c).stage!.results, tour.trajet(c).stage!.auCamp).map(([, activite]) => activite)).toContain(CUISINER);
    expect(rations(tour.membres(c)).some((i) => estRationCrue(i, c.r.partie.etat().catalogue))).toBe(false);
  });

  it.each([['sans cru', [{ trappingId: 'ration' }]], ['sans rien', []]] as const)('%s, nul ne cuisine', (_, objets) => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objets, avancees: SURVIE });
    const soir = fenetres(jouerLeJour({}, { camp: RIEN }));
    expect(soir.flatMap((j) => j.options)).not.toContain(CUISINER);
  });

  it('sous 30 de cible, nul ne risque les vivres d’office', () => {
    partir({ h: 'naviguer', k: CHASSER }, { objets: [CANNE] });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, characteristics: { ...h.characteristics, intelligence: 20 } })) }));
    const [soir] = fenetres(jouerLeJour({ h: 1, k: 1 }));
    expect(rations(get().party).some((i) => estRationCrue(i, get().catalogue)), 'prémisse : du cru au sac').toBe(true);
    expect(soir.detail).not.toContain('Cuisiner');
  });

  it('le vivre déjà gâté le reste', () => {
    partir({ h: 'naviguer', k: CHASSER }, { objets: [CANNE, { trappingId: 'ration' }] });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: h.items!.map((i) => (i.trappingId === 'ration' ? { ...i, sauvage: true, etat: { id: 'gate' } } : i)) })) }));
    jouerLeJour({ h: 10, k: 1 }, { camp: { h: 'renoncer', k: CUISINER }, auCamp: { k: 1 } });
    expect(rations(get().party).map((i) => i.etat?.id).sort()).toEqual(expect.arrayContaining(['gate', 'gate', 'sain']));
  });
});

describe('le trajet qui n’arrive pas finit le voyage, DSLF 079 l.69', () => {
  /** Ceux qui gardent les relances de la planification ; la fin du voyage les lève. */
  const reserve = (heros: readonly Combatant[]) => heros.filter((h) => h.activeEffects?.some((e) => e.effectId === 'voyage-planifie')).length;

  it('au groupe, la route perdue de la carte', () => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objets: [{ trappingId: 'carte', spec: 'r1' }] });
    jouerLeJour({}, { camp: RIEN });
    expect(reserve(get().party), 'prémisse : la réserve').toBe(2);
    banc.setState((s) => ({ worldMap: { ...s.worldMap!, routes: [] } }));
    jouerTantQue(() => get().travelPlan);
    expect([get().travelPlan, reserve(get().party)]).toEqual([null, 0]);
  });

  /** Une compagnie en marche, sa réserve gagnée, et le jeu branché. */
  const enChemin = () => {
    const c = tour.enMarche(['naviguer', tour.A_L_EAU], { objets: [{ trappingId: 'carte', spec: XY }] });
    setCadence('manuel');
    tour.jouerLeTour(c, {}, { camp: tour.RIEN });
    const jeu = garanti(jeuBranche(), 'jeu', 'jeu branché');
    expect(reserve(tour.membres(c)), 'prémisse : la réserve').toBe(2);
    return { c, jeu };
  };

  it('à une compagnie vaincue, le demi-tour', () => {
    const { c, jeu } = enChemin();
    const depuis = tour.trajet(c).vers;
    apresLaRencontreEnChemin(jeu.get, jeu.set, { camps: [['autre'], [c.id]], route: XY, minute: jeu.get().gameTime } as never, 'victoire' as never);
    expect([tour.trajet(c).depuis, reserve(tour.membres(c))]).toEqual([depuis, 0]);
  });

  it('à une bande qui rentre à son camp, le trajet abandonné', () => {
    const { c, jeu } = enChemin();
    jeu.set((s) => ({ reglageDuTour: { ...s.reglageDuTour!, depuisLeCamp: true }, compagnies: s.compagnies.map((x) => (x.id === c.id ? { ...x, camp: tour.trajet(c).depuis.lieu } : x)) }));
    rentrerAuxCamps(jeu.get, jeu.set);
    expect([trajetDEtape(jeu.get(), { compagnie: c.id as never }), reserve(tour.membres(c))]).toEqual([undefined, 0]);
  });
});

it('le journal tenu en route ouvre la planification du retour sur cette route, DSLF 115 l.30 ; DSLF 119 l.27', () => {
  /** Les Tests de planification que joue le jour du départ. */
  const planifications = () => jouerLeJour({ h: 20 }, { camp: RIEN }).filter((j) => j.kind === 'testDeChacun').length;
  partir({ h: 'naviguer', k: A_L_EAU }, { km: 48 });
  expect(planifications(), 'prémisse : sans journal').toBe(0);
  partir({ h: 'naviguer', k: A_L_EAU }, { talents: ['lire-ecrire'], km: 48 });
  jouerLeJour({ h: 20 }, { camp: { h: 'renoncer', k: JOURNAL }, auCamp: { k: 1 } });
  jouerLeJour({ h: 20 }, { camp: RIEN });
  jouerTantQue(() => get().travelPlan);
  const journal = garanti(get().party.flatMap((h) => h.items ?? []).find((i) => i.trappingId === 'journal'), 'journal', 'journal du trajet');
  expect(get().travelPlan, 'prémisse : arrivés').toBeNull();
  get().fenetreFermer('recitDeVoyage');
  const repartir = () => get().partirEnVoyage(garanti(journal.spec, 'journal', 'route du journal'), 'pied', { cadence: 'jourParJour' });
  repartir();
  get().fenetreValider('depart');
  jouerTantQue(() => get().pendingRest || get().pendingCascade);
  repartir();
  expect(plan().fromPlaceId).toBe('pb');
  expect(planifications()).toBe(1);
});

it('le banc du tour s’arrête en nommant la main qui manque au Destin', () => {
  const c = tour.enMarche(['naviguer', tour.A_L_EAU]);
  garanti(jeuBranche(), 'jeu', 'jeu branché').set({ pendingFateSave: { heroId: 'ga', source: 'slow', cause: { genre: 'agonie' } } as never });
  expect(() => draineLeTour(c.r, 10)).toThrow(/Destin de ga revient au siège 1 \(Anna\)/);
});
