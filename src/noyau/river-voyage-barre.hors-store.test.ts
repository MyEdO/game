/** La barre d’un bateau fluvial, le chavirage et l’enjeu de chaque étape. */
import { entreeDeSansObjet, entreeDeRefus } from '../engine/journal';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { buildRiverPlan } from './etatDeLaDescente';
import { buildRiverDayCascade, runRiverDays, continueRiverDayAfterCascade, reparationDeCommande } from './riverVoyageFlow';
import { hasCondition } from '../engine/conditions';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { findRiverPeril } from '../engine/riverNavigation';
import { applierDe } from './cascade';
import { inexplique, avanceEtapeCascade } from './cascade.testkit';
import { testeurPrevu } from './jetDeGroupe';
import { libelleDuTeste } from './rollSeam';
import { t } from '../i18n';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { interpolerLEnjeu, texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { RULE_REF } from '../engine/ruleRefs';
import { lignesDe } from '../engine/modLine.testkit';
import { refusPersonneNePeutTenter, skillBaseValue } from '../engine/skills';
import { nomDe } from '../engine/nom';
import { modificateurDeDifficulte } from '../engine/types';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { type MapRoute } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { aguerrir } from './descente.testkit';
import { banc, get, launch, malus, rouvrirLeBanc, savoirFluvial, set, survenir } from './descenteDuFleuve.testkit';

beforeEach(() => rouvrirLeBanc());
const enjeuxDeVoyage = () => get().catalogue['stakes.json'].filter((e) => e.cascade === 'voyage');

function enjeuDe(etape: CascadeStep['stake']) {
  if (!etape || !('key' in etape)) throw new Error('Enjeu attendu dans le catalogue');
  const contenu = garanti(texteDeLEnjeu(etape.key, get().catalogue), etape.key.kind, 'enjeu');
  return { text: interpolerLEnjeu(etape, contenu.texte), foyer: contenu.foyer };
}

/** Qui tient la barre : à la voile, le groupe le désigne ; aux avirons, le rameur qui a le plus de points de Compétence.
 *  MSRC 27 l.7 */
describe('barre fluviale — qui jette le Test de Navigation (MSRC 27 l.7)', () => {
  const VOILE = { skill: { id: 'voile', spec: 'chaland' } };

  it('à la voile, chaque marin qui peut tenter est candidat, le meilleur proposé', () => {
    launch(false, 45);
    aguerrir(get().party[1], 'voile', 10, 'chaland');
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    expect(nav.actorId).toBe('r-gunnar');
    expect(nav.candidats?.map((c) => c.id)).toEqual(['r-gunnar', 'r-otto']);
    expect(nav.rollLabel).toBe(libelleDuTeste(VOILE, get().catalogue));
  });

  it('aux avirons, le meilleur rameur tient la barre : seul candidat à jeter, l’autre marin ne peut que le soutenir', () => {
    launch(false, 45, { modes: ['barque-fluviale'] });
    aguerrir(get().party[1], 'ramer', 70);
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barque-fluviale'), 'r-reik', 'plan');
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    expect(nav.actorId).toBe('r-otto');
    expect(nav.candidats?.map((c) => [c.id, c.eligibles.map((a) => a.id)])).toEqual([['r-otto', ['r-gunnar']]]);
  });

  // MSRC 39 l.248 ; MDG 56 l.115
  it('à la vapeur, le vent ne pèse sur rien : ni pourcentage, ni dérive, ni Test qu’il impose ; la barre est à l’Ingénieur', () => {
    const VAPEUR = [{ id: 'propulsion-a-vapeur' as const }];
    const journee = (upgrades: typeof VAPEUR | undefined, windForce: string, windDir: string) => {
      launch(false, 45);
      aguerrir(get().party[1], 'metier', 40, 'ingenieur');
      const plan = garanti(buildRiverPlan(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
      set({ travelPlan: { ...plan, vehicle: { ...plan.vehicle!, upgrades }, river: { ...plan.river!, windForce, windDir } } } as never);
      const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
      const { pourcentageDuVent, forceDrift } = get().travelPlan!.river!.day!;
      return {
        jour: [pourcentageDuVent, forceDrift],
        duVent: steps.map((s) => s.kind).filter((k) => ['fleuveVirementDeBord', 'fleuveChavirage', 'fleuveGreement'].includes(k)),
        barre: garanti(steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation'),
      };
    };
    const vents = get().catalogue['river-navigation.json'];
    const duVentALaVoile = new Set<string>();
    for (const { id: force } of vents.windForces.entries) for (const { id: direction } of vents.windDirections.entries) {
      const vapeur = journee(VAPEUR, force, direction);
      expect([vapeur.jour, vapeur.duVent], `${force}, ${direction}`).toEqual([[0, false], []]);
      expect(vapeur.barre).toMatchObject({ actorId: 'r-otto', rollLabel: libelleDuTeste({ skill: { id: 'metier', spec: 'ingenieur' } }, get().catalogue) });
      for (const kind of journee(undefined, force, direction).duVent) duVentALaVoile.add(kind);
    }
    expect([...duVentALaVoile].sort()).toEqual(['fleuveChavirage', 'fleuveGreement', 'fleuveVirementDeBord']);
  });

  it('le Savoir (Voies fluviales) se lit sur chaque candidat à la barre, et ne change pas un échec en réussite (LDB 12 l.13, l.94)', () => {
    launch(false, 45);
    aguerrir(get().party[1], 'voile', 10, 'chaland');
    aguerrir(get().party[1], 'savoir', 40, 'voies-fluviales');
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    expect(nav.candidats?.map((c) => [c.id, c.lignes[0].modsDR])).toEqual([['r-gunnar', undefined], ['r-otto', [savoirFluvial(1)]]]);
    const issue = (reussi: boolean) => {
      const jouee = { ...nav, actorId: 'r-otto', result: { roll: 45, target: garanti(nav.target, nav.id, 'cible'), success: verdictFixe(reussi), sl: drFixe(0) } };
      set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, day: { ...get().travelPlan!.river!.day!, forceDrift: false } } } });
      const rendu = applierDe('fleuveNavigation')!(get, set, jouee, get().party[1], { steps: [jouee], index: 0 });
      return { rendu, derive: get().travelPlan?.river?.day?.forceDrift };
    };
    expect(issue(false)).toEqual({ rendu: undefined, derive: true });
    expect(issue(true)).toEqual({ rendu: undefined, derive: false });
  });

  it('le louvoyage raté perd le pourcentage du vent, réussi le garde, sans redite au journal (MSRC 28 l.23)', () => {
    launch(false, 45);
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    const issue = (reussi: boolean) => {
      set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'fort', windDir: 'cote' } } });
      const louvoyage = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveVirementDeBord'), 'r-reik', 'louvoyage');
      const vent = get().travelPlan!.river!.day!.pourcentageDuVent;
      expect(vent).toBeGreaterThan(0);
      const joue = { ...louvoyage, result: { roll: 45, target: 50, success: verdictFixe(reussi), sl: drFixe(0) } };
      return { rendu: applierDe('fleuveVirementDeBord')!(get, set, joue, undefined, { steps: [joue], index: 0 }), garde: get().travelPlan!.river!.day!.pourcentageDuVent === vent, pct: get().travelPlan!.river!.day!.pourcentageDuVent };
    };
    expect(issue(false)).toEqual({ rendu: undefined, garde: false, pct: 0 });
    expect(issue(true)).toMatchObject({ rendu: undefined, garde: true });
  });

  it('hors de contrôle, le bateau dérive à 25 % de sa vitesse, plus le vent, sans louvoyer (MSRC 28 l.23, l.25)', () => {
    launch(false, 500);
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    const descendre = (force: string, dir: 'arriere' | 'cote' | 'contraire', etats: string[]) => {
      banc.abandonner();
      set({ pendingRest: null, pendingCascade: null, travelPlan: { ...plan, vehicle: structuredClone(plan.vehicle), river: { ...plan.river!, windForce: force, windDir: dir } } });
      for (const id of etats) poserSurLaCoqueDuTrajet(banc, id);
      const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
      const { baseKm } = get().travelPlan!.river!.day!;
      const enjeu = steps.find((s) => s.kind === 'fleuveNavigation')?.stake;
      continueRiverDayAfterCascade(get, set);
      const part = Math.round((100 * get().travelPlan!.kmDone) / baseKm);
      expect(enjeu).toEqual(stakeRef('voyage', 'fleuve-navigation', { values: { driftKm: Math.round((baseKm * part) / 100), driftPct: part } }, get().catalogue));
      return { part, vent: get().travelPlan!.log![get().travelPlan!.log!.length - 1].river!.pourcentageDuVent, louvoie: steps.some((s) => s.kind === 'fleuveVirementDeBord') };
    };
    const horsDeControle = ['derive', 'hors-de-controle'];
    expect(descendre('fort', 'arriere', horsDeControle)).toEqual({ part: 45, vent: 20, louvoie: false });
    expect(descendre('fort', 'contraire', horsDeControle)).toEqual({ part: 5, vent: -20, louvoie: false });
    expect(descendre('fort', 'cote', horsDeControle)).toEqual({ part: 25, vent: 0, louvoie: false });
    expect(descendre('tres-fort', 'contraire', horsDeControle)).toEqual({ part: 0, vent: -25, louvoie: false });
    expect(descendre('fort', 'arriere', ['derive'])).toEqual({ part: 25, vent: 0, louvoie: false });
  });

  describe('la barre et la dérive se lisent à l’instant du Test', () => {
    const sousLeVent = (force: string, dir: 'arriere' | 'contraire', km: number, route: Partial<MapRoute> = {}) => {
      launch(false, km, route);
      const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
      set({ pendingRest: null, pendingCascade: null, travelPlan: { ...plan, river: { ...plan.river!, windForce: force, windDir: dir } } });
    };

    it('un voilier dont personne n’a la Voile va au vent, 20 % moins vite sur l’Agilité ratée du barreur, deux fois moins à −6 DR ; rien à la rame (MSRC 27 l.11 ; #2588 Q3)', () => {
      const matin = () => {
        sousLeVent('leger', 'arriere', 500);
        set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'voile') })) });
        return buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.filter((s) => s.kind === 'fleuveBarreurSansVoile');
      };
      const parcourus = (sl: number) => {
        const [agilite] = matin();
        const joue = { ...agilite, result: { roll: 50, target: 30, sl: drFixe(sl), success: verdictFixe(sl >= 0) } };
        applierDe('fleuveBarreurSansVoile')!(get, set, joue, undefined, { steps: [joue], index: 0 });
        const { baseKm, pourcentageDuVent } = get().travelPlan!.river!.day!;
        continueRiverDayAfterCascade(get, set);
        return Math.round((1000 * get().travelPlan!.kmDone) / (baseKm * (1 + pourcentageDuVent / 100))) / 10;
      };
      const [agilite] = matin();
      expect(agilite).toMatchObject({ teste: { characteristic: 'agilite' }, difficulty: 'intermediaire' });
      expect([1, -1, -5, -6].map(parcourus)).toEqual([100, 80, 80, 50]);
      set({ travelPlan: { ...get().travelPlan!, vehicle: { ...get().travelPlan!.vehicle!, upgrades: [{ id: 'propulsion-a-vapeur' }] } } });
      expect(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.map((s) => s.kind)).not.toContain('fleuveBarreurSansVoile');
      sousLeVent('leger', 'arriere', 500);
      expect(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.map((s) => s.kind), 'un barreur qui a Voile ne le lance pas').not.toContain('fleuveBarreurSansVoile');
    });

    it('le gréement perdu dans la journée pèse −20 sur l’évitement du péril qui suit (MSRC 28 l.25)', () => {
      sousLeVent('tres-fort', 'contraire', 500, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
      const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
      const peril = garanti(steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
      const greement = garanti(steps.find((s) => s.kind === 'fleuveGreement'), 'greement', 'étape');
      const rate = { ...greement, result: { roll: 95, target: greement.target!, success: verdictFixe(false), sl: drFixe(-3) } };
      applierDe('fleuveGreement')!(get, set, rate, get().party[0], { steps: [rate], index: 0 });
      const evitement = garanti(survenir(peril).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation'), 'debris', 'évitement');
      expect(malus(evitement).map((m) => m.value)).toEqual([-20]);
    });

    it('le vent ne pèse ni sur la barre ni sur la dérive d’un bateau à vapeur (MSRC 39 l.248)', () => {
      const vapeur = (etats: string[]) => {
        set({ party: get().party.map((h, i) => (i ? h : { ...h, skills: [...h.skills, { id: 'metier', spec: 'ingenieur', advances: 20 }] as Combatant['skills'] })) });
        set({ travelPlan: { ...get().travelPlan!, vehicle: { ...get().travelPlan!.vehicle!, upgrades: [{ id: 'propulsion-a-vapeur' }] } } });
        for (const id of etats) poserSurLaCoqueDuTrajet(banc, id);
        const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
        const { baseKm } = get().travelPlan!.river!.day!;
        const nav = garanti(steps.find((s) => s.kind === 'fleuveNavigation'), 'navigation', 'étape');
        continueRiverDayAfterCascade(get, set);
        return [malus(nav).map((m) => m.value), Math.round((100 * get().travelPlan!.kmDone) / baseKm)];
      };
      sousLeVent('calme', 'arriere', 500);
      expect(vapeur([])).toEqual([[], 100]);
      sousLeVent('fort', 'arriere', 500);
      expect(vapeur(['hors-de-controle'])).toEqual([[-20], 25]);
    });

    it('réparé au matin, il descend sans malus sous tout son vent, et trouve son écluse (MSRC 28 l.25, MSRC 30 l.11)', () => {
      const matin = (roll: number) => {
        sousLeVent('fort', 'contraire', 60, { ecluses: 1 });
        for (const id of ['derive', 'hors-de-controle']) poserSurLaCoqueDuTrajet(banc, id);
        set({ travelPlan: { ...get().travelPlan!, kmDone: 25 } });
        runRiverDays(get, set);
        const vues: CascadeStep[] = [];
        for (let i = 0; i < 12 && get().pendingCascade; i++) {
          const e = get().pendingCascade!.participants[get().pendingCascade!.cursor];
          vues.push(e);
          if (e.kind === 'fleuveNavigation') break;
          avanceEtapeCascade(get, () => roll);
        }
        const kinds = get().pendingCascade!.participants.map((s) => s.kind);
        return { malus: malus(garanti(vues[vues.length - 1], 'navigation', 'étape')).map((m) => m.value), derive: get().travelPlan!.river!.day!.forceDrift, ecluse: kinds.includes('fleuveEcluse'), reparations: kinds.filter((k) => k === 'fleuveReparationDeCommande').length };
      };
      expect(matin(1)).toEqual({ malus: [], derive: false, ecluse: true, reparations: 1 });
      expect(matin(100)).toEqual({ malus: [-20], derive: true, ecluse: false, reparations: 1 });
    });
  });

  it('sans personne à la barre, les débris heurtent la coque et le journal dit le refus du Test (MSRC 31 l.9 ; LDB 09 l.30)', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'voile') })) });
    const avant = get().travelPlan!.vehicle!.wounds.current;
    const rendu = survenir(check);
    expect(rendu.ouvertes).toEqual([]);
    expect(rendu.applique[0]).toEqual(entreeDeRefus(refusPersonneNePeutTenter(VOILE)));
    expect(rendu.applique.slice(1).map((e) => e.sorte)).toEqual(['fait', 'fait']);
    expect(get().travelPlan!.vehicle!.wounds.current).toBeLessThan(avant);
  });

  it('le timonier du jour, qui a jeté la Navigation, connaît le passage des rochers (MSRC 31 l.19)', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'rochers', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const check = garanti(steps.find((s) => s.kind === 'fleuveTestDePeril'), 'rochers', 'péril');
    const nav = garanti(steps.find((s) => s.kind === 'fleuveNavigation'), 'rochers', 'navigation');
    expect(check.worldOwner).toBe(true);
    const peril = garanti(findRiverPeril('rochers', get().catalogue), 'rochers', 'péril');
    const passe = entreeDeSansObjet(nomDe(get().party[0]), { motif: 'passageConnu', peril: peril.label });
    expect(survenir(check).applique).not.toContainEqual(passe);
    applierDe('fleuveNavigation')!(get, set, { ...nav, result: { roll: 5, target: 50, sl: drFixe(4), success: verdictFixe(true) } }, undefined, { steps: [], index: 0 });
    expect(survenir(check)).toMatchObject({ applique: [passe], ouvertes: [] });
  });

  it('l’évitement d’un péril est un Test de Navigation, sa ligne nomme la Compétence', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    const nav = garanti(survenir(check).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation'), check.id, 'évitement');
    expect(nav.rollLabel).toBe(libelleDuTeste(VOILE, get().catalogue));
  });

  it.each<[string, string, 'intermediaire' | 'accessible', boolean]>([
    ['le barreur dispensé jusqu’à la Difficulté du péril', 'r-gunnar', 'intermediaire', true],
    ['le barreur dispensé sous cette Difficulté', 'r-gunnar', 'accessible', false],
    ['un passager qui ne tient pas la barre', 'r-otto', 'intermediaire', false],
  ])('la dispense d’un Talent devant un péril : %s (CRB 021 l.530)', (_cas, porteurId, jusqua, dispense) => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const origine = get().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'talents.json': [...origine['talents.json'], {
      id: 'passeur-du-banc', type: 'talents', label: 'Passeur du banc', source: { book: 'core-rulebook-5e', page: 1 }, max: 1,
      test: { matches: [{ skill: { id: 'voile' }, contexte: 'perilDesEaux', jusqua, donne: 'dispense' }] },
    }] }));
    set({ party: get().party.map((h) => (h.id === porteurId ? { ...h, talents: [...h.talents, { talentId: 'passeur-du-banc', times: 1 }] } : h)) });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    const coque = () => get().travelPlan!.vehicle!.wounds.current;
    const avant = coque();
    const issue = survenir(check);
    expect(issue.ouvertes.map((s) => s.kind)).toEqual(dispense ? [] : ['fleuvePerilNavigation']);
    expect(issue.applique).toEqual(dispense ? [entreeDeSansObjet(fixtureText('Gunnar'), { motif: 'dispenseDuTest', talent: 'passeur-du-banc' })] : []);
    expect(coque()).toBe(avant);
  });

  /** Le Reik dans la région au Savoir `reikland`, le barreur porteur d'un Talent dont l'entrée `match` vise la Voile, et sachant `savoir`. */
  const auReikland = (match: object, savoir: string): void => {
    launch(false, 45, { region: { id: 'region-du-banc' as never }, riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const origine = get().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'talents.json': [...origine['talents.json'], {
      id: 'passeur-du-banc', type: 'talents', label: 'Passeur du banc', source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: { matches: [{ skill: { id: 'voile' }, ...match }] },
    }] } as never));
    set({
      ...avecLaPosition(get(), null),
      worldMap: { ...get().worldMap!, regions: [{ id: 'region-du-banc', label: 'Reikland', savoir: 'reikland' }] } as never,
      party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'savoir'), ...(h.id === 'r-gunnar' ? { talents: [...h.talents, { talentId: 'passeur-du-banc', times: 1 }] } : {}) })),
    });
    aguerrir(get().party[0], 'savoir', 10, savoir);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
  };
  it.each([['reikland', []], ['averland', ['fleuvePerilNavigation']]])('sur des eaux connues, le Savoir (%s) du barreur décide du Test d’un péril (CRB 021 l.530)', (savoir, tests) => {
    auReikland({ contexte: 'perilDesEaux', when: { kind: 'surLesEaux', connues: true }, donne: 'dispense' }, savoir);
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    expect(survenir(check).ouvertes.map((s) => s.kind)).toEqual(tests);
  });
  it.each([['fluvial', 1], ['maritime', 0]])('les unités du dé d’un Talent des eaux « %s » au Test de Navigation du fleuve (CRB 021 l.452, l.732)', (voie, sources) => {
    auReikland({ when: { kind: 'surLesEaux', voie: { id: voie } }, donne: 'unites' }, 'reikland');
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    const lignes = [nav, ...(nav.candidats ?? []).flatMap((c) => c.lignes)].flatMap((l) => ('sources' in l && l.sources) || []);
    expect(new Set(lignes.filter((l) => l.sens === 'unites').map((l) => l.cause)).size).toBe(sources);
  });
});

/**
 * #1104(a) — REDRESSEMENT d'un bateau renversé (MSRC 28 l.24) : « Les Personnages peuvent faire un seul
 * Test de Navigation Accessible (+20) par Round […] ; chaque Test échoué ajoute un malus de -5 au Test
 * suivant. S'il n'est pas redressé, le bateau coule en un nombre de tours égal à son Bonus d'Endurance. »
 * Un Round = UNE étape influençable (jamais des sous-jets synchrones invisibles).
 */
describe('chavirage — le redressement s’ouvre Round par Round (#1104a)', () => {
  const capsizeStep = () => ({
    id: 'fleuve-chavirage', kind: 'fleuveChavirage' as const, actorId: get().party[0].id, icon: 'nautique/vent' as const,
    label: fixtureText('Retirer la voile (chavirage)'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
    target: 60, result: { roll: 95, target: 60, sl: drFixe(-3), success: verdictFixe(false) }, interactive: true,
  });

  it('un chavirage insère le Round 1 (Navigation Accessible, aucune chip de malus)', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const step = capsizeStep();
    const out = applierDe('fleuveChavirage')!(get, set, step, undefined, { steps: [step], index: 0 });
    const r1 = out?.insert?.find((s) => s.kind === 'fleuveRedressement');
    expect(r1, 'le Round 1 du redressement est une étape INFLUENÇABLE').toBeTruthy();
    expect(r1!.difficulty).toBe('accessible'); // +20 RAW, jamais fondu dans un +N anonyme
    // Le redressement est un Test de NAVIGATION : le barreur et son Soutien sont RE-RÉSOLUS au moment
    // de l'insertion (#1153 décision (c)) — la cible suit la composition RÉELLE du bord, pas une valeur
    // figée à la construction du jour.
    const pilote = testeurPrevu({ membres: get().party }, { skill: { id: 'voile', spec: 'chaland' } })!;
    expect(r1!.base).toBe(skillBaseValue(get().party.find((h) => h.id === pilote.id)!, { skill: { id: 'voile', spec: 'chaland' } })); // Niveau de Compétence NU
    expect(r1!.target).toBe(pilote.value + modificateurDeDifficulte('accessible', '4e'));
    expect(malus(r1!)).toEqual([]); // aucun MALUS de navigation au 1ᵉʳ Round
    expect(inexplique(r1!)).toBe(0); // …et rien d'anonyme : le Soutien lui-même est nommé
    expect(r1!.rollLabel).toBe(libelleDuTeste({ skill: { id: 'voile', spec: 'chaland' } }, get().catalogue)); // la ligne NOMME la Compétence
  });

  it('un Round échoué insère le suivant avec le −5 cumulatif en chip NOMMÉE ; le dernier échec coule le bateau', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const be = 3;
    const round0 = {
      id: 'river-capsize-right-0', kind: 'fleuveRedressement' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const,
      label: fixtureText('Redressement du bateau — Round 1/3'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
      target: 60, result: { roll: 98, target: 60, sl: drFixe(-4), success: verdictFixe(false) }, interactive: true,
      meta: { rightRound: 0, rightRounds: be },
    };
    const out0 = applierDe('fleuveRedressement')!(get, set, round0, undefined, { steps: [round0], index: 0 });
    const round1 = out0?.insert?.find((s) => s.kind === 'fleuveRedressement');
    expect(round1, 'le Round 2 s’insère tant qu’il reste des Rounds (BE)').toBeTruthy();
    // MSRC 28 l.24
    expect(lignesDe(round1!.mods, RULE_REF['navigation-chavirage']))
      .toEqual([{ label: t('fleuve.cumulDeRedressement', { n: 2 }), value: -5, famille: 'circonstance', ref: RULE_REF['navigation-chavirage'] }]);
    const pilote2 = testeurPrevu({ membres: get().party }, { skill: { id: 'voile', spec: 'chaland' } })!;
    expect(round1!.target).toBe(pilote2.value + modificateurDeDifficulte('accessible', '4e') - 5);
    expect(inexplique(round1!)).toBe(0);
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(false);

    // Dernier Round (index BE−1) échoué → naufrage.
    const last = { ...round1!, meta: { ...round1!.meta, rightRound: be - 1 }, result: { roll: 99, target: 50, sl: drFixe(-5), success: verdictFixe(false) } };
    applierDe('fleuveRedressement')!(get, set, last, undefined, { steps: [last], index: 0 });
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(true);
  });

  it('personne ne peut tenter le redressement : chaque Round échoue sans jet, le bateau coule (LDB 09 l.30)', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const gunnar = get().party[0];
    gunnar.skills = gunnar.skills.filter((s) => s.id !== 'voile');
    const step = capsizeStep();
    const out = applierDe('fleuveChavirage')!(get, set, step, undefined, { steps: [step], index: 0 });
    expect(out?.insert ?? []).toEqual([]);
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(true);
  });

  it('un Round réussi redresse le bateau — aucun Round de plus n’est inséré', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const round0 = {
      id: 'river-capsize-right-0', kind: 'fleuveRedressement' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const,
      label: fixtureText('Redressement du bateau — Round 1/3'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
      target: 60, result: { roll: 12, target: 60, sl: drFixe(4), success: verdictFixe(true) }, interactive: true,
      meta: { rightRound: 0, rightRounds: 3 },
    };
    const out = applierDe('fleuveRedressement')!(get, set, round0, undefined, { steps: [round0], index: 0 });
    expect(out?.insert ?? []).toEqual([]);
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(false);
  });
});

/**
 * #1112 — le Test de Navigation du jour DIT sa Difficulté (RAW MSRC 27 l.9) et NOMME ses malus : la dérive
 * (MSRC 28 l.22, −10) et le hors-de-contrôle (MSRC 28 l.25, −20) sont des MODIFICATEURS, pas des Difficultés.
 */
describe('Navigation du jour — Difficulté déclarée, malus NOMMÉS (#1112)', () => {
  it('sans dérive : Difficulté RAW du Test, aucune chip', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(nav.difficulty).toBe('intermediaire');
    expect(malus(nav)).toEqual([]);
  });

  it('hors de contrôle : la Difficulté RESTE celle du RAW, le −20 est une chip NOMMÉE comprise dans la cible', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    poserSurLaCoqueDuTrajet(banc, 'hors-de-controle');
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(nav.difficulty).toBe('intermediaire'); // le malus n'est PAS une Difficulté
    expect(malus(nav)).toEqual([{ label: t('fleuve.modificateurHorsDeControle'), value: -20, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }]);
    // Le malus est compris dans la cible, et la ligne explique TOUT l'écart (cliquet).
    expect(inexplique(nav)).toBe(0);
  });

  it('le gouvernail brisé pèse −30 sur la Navigation du jour, nommé dans la cible (MSRC 29 l.43)', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    poserSurLaCoqueDuTrajet(banc, 'gouvernail-brise');
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'navigation', 'étape');
    expect((nav.mods ?? []).filter((m) => m.ref?.id === 'gouvernail-brise').map((m) => m.value)).toEqual([-30]);
    expect(inexplique(nav)).toBe(0);
  });

  it('revenue percée d’un combat, la coque se calfate avant que le jour se barre : la brèche ne pèse ni à la barre, ni sur la distance (MSRC 29 l.57-61)', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    const auCalme = () => set({ travelPlan: { ...plan, vehicle: structuredClone(plan.vehicle), river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    auCalme();
    buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const { baseKm } = get().travelPlan!.river!.day!;
    auCalme();
    poserSurLaCoqueDuTrajet(banc, 'coque-percee', null, 12);
    const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    expect(steps[0].kind).toBe('fleuveReparationDeBreche');
    const nav = garanti(steps.find((s) => s.kind === 'fleuveNavigation'), 'navigation', 'étape');
    expect((nav.mods ?? []).filter((m) => m.ref?.id === 'coque-percee')).toEqual([]);
    expect(get().travelPlan!.river!.day!.baseKm).toBe(baseKm);
  });

  it.each([['bouteur', 20], ['greement-de-course', -10]] as const)('%s : %i nommé dans la cible de la Navigation du jour (MSRC 39 l.65, l.135)', (id, value) => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, vehicle: { ...plan.vehicle!, upgrades: [{ id }] }, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'navigation', 'étape');
    expect((nav.mods ?? []).filter((m) => m.ref?.id === id).map((m) => m.value)).toEqual([value]);
    expect(inexplique(nav)).toBe(0);
  });
});

/**
 * #1112 (audit) — le Test d'ÉVITEMENT d'un péril porte les MÊMES malus NOMMÉS que celui du jour :
 * dérive (MSRC 28 l.22, « les Tests de **Navigation** subissent un malus de –10 » — général) et hors de
 * contrôle (MSRC 28 l.25, « les Tests de **Navigation** pour tenter de diriger le bateau »), l'évitement d'une
 * collision (MSRC 31 l.9) étant tenu pour un Test de direction — lecture déclarée, MSRC 31 l.9 ne dit pas « diriger ».
 */
describe('péril fluvial — l’évitement porte les malus de dérive/hors-contrôle (#1112)', () => {
  it('hors de contrôle : l’étape insérée porte la chip NOMMÉE et une cible qui l’inclut', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    poserSurLaCoqueDuTrajet(banc, 'hors-de-controle');
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const check = built.steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const nav = survenir(check).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation')!;
    expect(malus(nav)).toEqual([{ label: t('fleuve.modificateurHorsDeControle'), value: -20, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }]);
    expect(nav.difficulty).toBe('intermediaire'); // le malus n'est pas une Difficulté
    expect(inexplique(nav), 'le malus est compris dans la cible, et TOUT l’écart est nommé').toBe(0);
    // Le Test de Navigation du JOUR et l'évitement voient le MÊME modificateur (une seule règle).
    const dayNav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(malus(dayNav)).toEqual(malus(nav));
  });

  it('sans dérive ni perte de contrôle : aucune chip, cible = base + Difficulté', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const check = built.steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const nav = survenir(check).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation')!;
    expect(malus(nav)).toEqual([]);
    expect(inexplique(nav), 'cible = base + Soutien + Difficulté, rien d’anonyme').toBe(0);
  });
});

/** #1112 (audit) — un Bonus d'Endurance nul ne doit jamais afficher « Round 1/0 ». */
describe('chavirage — le compte de Rounds de redressement a un plancher (#1112)', () => {
  it('BE 0 → « Round 1/1 » (au moins une tentative), jamais « /0 »', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, vehicle: { ...plan.vehicle!, characteristics: { ...plan.vehicle!.characteristics, endurance: 0 } } } });
    const step = {
      id: 'fleuve-chavirage', kind: 'fleuveChavirage' as const, actorId: get().party[0].id, icon: 'nautique/vent' as const,
      label: fixtureText('Retirer la voile (chavirage)'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
      target: 60, result: { roll: 95, target: 60, sl: drFixe(-3), success: verdictFixe(false) }, interactive: true,
    };
    const out = applierDe('fleuveChavirage')!(get, set, step, undefined, { steps: [step], index: 0 });
    const r1 = (out?.insert ?? []).find((s) => s.kind === 'fleuveRedressement')!;
    expect(r1.label).toContain('Round 1/1');
    expect(r1.label).not.toContain('/0');
  });
});

/**
 * #1117 (arbitrage user : « Faudrait globaliser ça, histoire qu'on sache pourquoi on fait un jet ») —
 * chaque étape-jet de la journée fluviale porte son ENJEU, et cet enjeu vient de la DONNÉE ÉDITABLE
 * (`stakes.json`, gabarit par id) : le flux n'apporte QUE les valeurs calculées.
 */
describe('enjeu des étapes de voyage — data-driven, valeurs calculées (#1117)', () => {
  it('les étapes du jour fluvial portent un enjeu, chacun issu d’un gabarit du voyage', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    // Vent fort de côté : louvoyage ET sauvegardes de vent sont au programme du jour.
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'tres-fort', windDir: 'cote' } } });
    poserSurLaCoqueDuTrajet(banc, 'derive');
    const jets = [reparationDeCommande(get), ...buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps].flatMap((s) => (s?.target != null ? [s] : []));
    expect(jets.length).toBeGreaterThanOrEqual(3);
    for (const s of jets) {
      expect(s.stake, `étape ${s.kind} sans enjeu`).toBeTruthy();
      // Le gabarit de la donnée est la SOURCE : aucun trou non rempli ne sort à l'écran (le résolveur
      // UNIQUE jette sur un trou sans valeur — on vérifie ici le texte RENDU).
      expect(enjeuDe(s.stake!).text).not.toMatch(/\{[a-zA-Z]+\}/);
      const cle = s.stake && 'key' in s.stake ? s.stake.key : undefined;
      expect(cle?.dataset === 'voyage' && enjeuxDeVoyage().some((e) => e.id === cle.kind), `étape ${s.kind} : enjeu hors du catalogue du voyage`).toBe(true);
    }
  });

  it('le LOUVOYAGE — étape CONDITIONNELLE (vent de côté) — porte lui aussi son enjeu, avec son % réel', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    // Vent FORT de côté : la combinaison qui EXIGE le louvoyage (sans elle, l'étape n'existe pas —
    // c'est le trou qu'une mesure sur le seul scénario par défaut laissait passer).
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'fort', windDir: 'cote' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const tack = built.steps.find((s) => s.kind === 'fleuveVirementDeBord');
    expect(tack, 'le louvoyage est bien au programme du jour').toBeTruthy();
    expect(enjeuDe(tack!.stake!).text).toMatch(/^Réussi : \+\d+ % de vitesse ; échec : \+0 %\.$/);
  });

  it('les valeurs CALCULÉES entrent dans le gabarit (dérive en km, % de vent)', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(enjeuDe(nav.stake!).text).toMatch(/dérive \d+ km en aval \(25 % de la vitesse\)/); // km calculé, % de la donnée
  });

  it('le gabarit qui manque une valeur JETTE (la donnée et le flux ne divergent pas en silence)', () => {
    expect(() => enjeuDe(stakeRef('voyage', 'fleuve-navigation', undefined, get().catalogue))).toThrow(/driftKm/);
    // FAIL-CLOSED à l'autre bout : demander l'enjeu d'un `kind` SANS gabarit JETTE — une étape muette
    // en silence est exactement ce que #1117 supprime.
    // @ts-expect-error — `kind-inexistant` n'est l'id d'aucun enjeu de voyage
    expect(() => stakeRef('voyage', 'kind-inexistant', undefined, get().catalogue)).toThrow(/aucune entrée d'enjeu/);
  });
});

/**
 * #1117 (arbitrage user, recette 4) — la RÈGLE d'une étape est à UN CLIC : le gabarit d'enjeu porte
 * sa fiche (`stakes.json` → `rule`), l'étape la transporte (`stakeRule`), et `CascadeModal`
 * compose `CodexRef`. Les fiches de navigation sont créées AU VERBATIM (MSRC 26-32), taguées à leur source.
 */
describe('renvoi Codex au niveau ÉTAPE (#1117)', () => {
  it('les étapes du jour fluvial portent la référence de leur règle', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'fort', windDir: 'cote' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const jets = built.steps.filter((s) => s.target != null);
    for (const s of jets) {
      const rule = enjeuDe(s.stake).foyer;
      expect(rule, `étape ${s.kind} sans renvoi de règle`).toBeTruthy();
      expect(rule!.type).toBe('regle');
    }
  });

  it('aucune fiche de navigation ORPHELINE (chacune est référencée par ≥1 gabarit)', () => {
    const referencees = new Set(enjeuxDeVoyage().flatMap((e) => (e.rule?.type === 'regle' ? [e.rule.id] : [])));
    const navigation = get().catalogue['regles.json'].filter((r) => r.id.startsWith('navigation-'));
    expect(navigation.length).toBeGreaterThan(0);
    for (const f of navigation) expect(referencees.has(f.id), `fiche orpheline : ${f.id}`).toBe(true);
  });

  it('les fiches créées portent leur SOURCE (livre + folio + ligne)', () => {
    // Périmètre : les fiches derrière les enjeux FLUVIAUX (`fleuve-*`) — le catalogue d'enjeux sert aussi
    // la mer, dont les fiches viennent d'un autre livre.
    const ids = new Set(enjeuxDeVoyage().filter((s) => s.id.startsWith('fleuve-')).flatMap((s) => (s.rule?.type === 'regle' ? [s.rule.id] : [])));
    expect(ids.size, 'des étapes fluviales portent bien une fiche').toBeGreaterThan(0);
    for (const f of get().catalogue['regles.json'].filter((r) => ids.has(r.id))) {
      const duCrb = f.id === 'forcer-la-rame';
      expect(f.source.book).toBe(duCrb ? 'core-rulebook-5e' : 'mort-sur-le-reik-compagnon');
      expect(f.source.page).toBeGreaterThan(0);
      if (f.id === 'forcer-la-rame') {
        expect(f.source.note).toMatch(/^CRB 032 l\.\d+$/);
        expect(f.descRef).toMatchObject({ book: 'core-rulebook-5e', ch: '032' });
        continue;
      }
      const chapitre = /^MSRC (\d+) l\.\d+(?:-\d+)?$/.exec(f.source.note ?? '')?.[1];
      expect(['24', '27', '28', '29', '30', '31'], 'un chapitre du voyage ou des écluses').toContain(chapitre);
      expect(f.descRef).toMatchObject({ book: f.source.book, ch: chapitre });
      expect(f.desc?.length, 'le verbatim est résolu à la Source').toBeGreaterThan(60);
    }
  });
});
