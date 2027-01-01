/** L'état de la coque : salissures et critiques maritimes. MDG 62 l.38 ; MDG 79 l.63 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { bordEnVue } from './bordEnVue';
import { runSeaDay } from './voyageEnMer/journee';
import { entreeDuCritiqueDeNavire } from '../engine/critiquesAuRegistre';
import { reparerDeFortune } from '../engine/critiquesAuRegistre';
import { jouerLaFile, poseDuCritiqueDeNavire, subirLesCritiques, type DesDuCritiqueDeNavire } from './critiqueDeNavire.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { seedBattleRng } from './battleRng';
import { modificateurDeDifficulte, type Combatant } from '../engine/types';
import { effectiveChar } from '../engine/characteristics';
import { type CascadeStep, WORLD_STEP_OWNER } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { jetDeLaRangee } from './jetDeLEtape';
import { MINUTES_PER_DAY } from '../engine/clock';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { displayStep } from './etapesSansTest';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import { entreeSansObjet } from '../engine/ops/sansObjet';
import { isOutOfAction } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { lireLePorteur } from './soldeDuJet';
import { seatOwns } from './sieges';
import { estJete, evaluateTest, cibleDuTest } from '../engine/tests';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { entreeDeFait } from '../engine/faits';
import { texteOuNomDe, jetDe } from '../engine/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { avecLaPosition } from './compagnies';
import { planEnMer } from './aubeDeVoyage.testkit';
import { freshState, get, set, banc, troisHeros, poserLeBancDeMer } from '../voyageEnMer.testkit';
import { withBourseMoney } from '../engine/bourse';
import { toMoney } from '../engine/money';

poserLeBancDeMer();

describe('Salissures — Test de Résistance hebdomadaire du vaisseau par la porte des jets (#1105, MDG 62 l.38)', () => {
  beforeEach(freshState);

  function jourDeMer(jour = 8) {
    set({ gameTime: (jour + 3) * MINUTES_PER_DAY + 8 * 60 });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: jour - 1 } } });
  }
  /** Joue la journée comme un joueur jusqu'au Test de Salissures, dont le dé est POSÉ à `de`. */
  function jusquAuxSalissures(de: number): CascadeStep | undefined {
    runSeaDay(get, set);
    let joue: CascadeStep | undefined;
    for (let i = 0; i < 40 && get().pendingCascade && !joue; i++) {
      const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
      avanceEtapeCascade(get, (st) => (st.kind === 'mer-salissures' ? de : undefined));
      if (cur?.kind === 'mer-salissures') joue = cur;
    }
    return joue;
  }
  /** Le dé de Salissures n'a qu'UNE surface (#1291) : aucune entrée de procès-verbal ne le recopie. */
  const entreeSalissures = () => (get().travelPlan?.procesVerbal ?? []).find((e) => e.id?.startsWith('mer-salissures'));
  /** Ce que le Test de Salissures dit au fil de la journée : ses faits de jauge et ses sans-objet. */
  const ditDesSalissures = () => (get().travelPlan?.sea?.lines ?? []).filter((e) => (e.sorte === 'fait' && e.fait.genre === 'jauge') || e.sorte === 'sansObjet');

  it('le septième jour ne déclenche aucun Test (MDG 62 l.38)', () => {
    jourDeMer(7);
    expect(jusquAuxSalissures(96)).toBeUndefined();
    expect(get().vessel!.fouling).toBeUndefined();
  });

  it('le Test est une ÉTAPE de la journée, tenue par le MONDE, sur l’Endurance du NAVIRE (MDG 54 l.59)', () => {
    jourDeMer();
    const st = jusquAuxSalissures(5);
    expect(st, 'le Test de la semaine passe par la porte des jets').toBeTruthy();
    expect(st!.worldOwner).toBe(true);
    expect(st!.actorId).toBeUndefined();
    expect(st!.difficulty).toBe('intermediaire');
    expect(st!.base).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance'));
    expect(st!.target).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance') + modificateurDeDifficulte('intermediaire', '4e'));
  });

  it('règle maison `mer-salissures-difficulte` (LDB 12 l.137) : la Difficulté éditée entre dans la cible', () => {
    banc.recomposer(catalogueDuBanc({ 'mer-salissures-difficulte': 'complexe' }));
    jourDeMer();
    const st = jusquAuxSalissures(5);
    expect(st!.difficulty).toBe('complexe');
    expect(st!.target).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance') + modificateurDeDifficulte('complexe', '4e'));
  });

  it('deux GROUPES différents donnent la MÊME cible : seul le navire teste', () => {
    const cible = (groupe: Combatant[]) => {
      freshState();
      set({ party: groupe });
      jourDeMer();
      return jusquAuxSalissures(5)?.target;
    };
    const [a, b, c, d] = tousLesHerosDeScenario(idsDeTest);
    const faible = cible([{ ...a!, characteristics: { ...a!.characteristics, endurance: 20 } }]);
    expect(faible).toBeDefined();
    expect(cible([b!, c!, { ...d!, characteristics: { ...d!.characteristics, endurance: 70 } }])).toBe(faible);
  });

  it('la fenêtre du Test du navire s’ouvre chez l’hôte en solo', () => {
    jourDeMer();
    jusquAuxSalissures(96);
    expect(seatOwns(get(), 0, WORLD_STEP_OWNER), 'en solo, l’hôte tient le monde').toBe(true);
  });

  it('la Résilience d’un PJ ne bascule pas l’issue du Test du navire (LDB 17 l.21-24)', () => {
    jourDeMer();
    runSeaDay(get, set);
    let id: string | undefined;
    for (let i = 0; i < 40 && get().pendingCascade && !id; i++) {
      const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
      if (cur?.kind === 'mer-salissures') { id = cur.id; break; }
      avanceEtapeCascade(get);
    }
    expect(id, 'étape mer-salissures atteinte').toBeTruthy();
    get().jetLancer('cascade', id!);
    get().jetImposerLeResultat('cascade', 96, id!);
    const avant = get().party.map((h) => [h.resilience, h.fortune]);
    get().jetForcerLaReussite('cascade', id!);
    get().jetRelancer('cascade', id!);
    const st = get().pendingCascade!.participants.find((x) => x.id === id)!;
    expect(st.result?.success, 'l’échec du navire reste un échec').toBe(false);
    expect(get().party.map((h) => [h.resilience, h.fortune]), 'aucune ressource de héros dépensée').toEqual(avant);
  });

  it('aucun PJ apte : le Test du navire a lieu quand même, et la semaine est notée', () => {
    set({ party: get().party.map((h) => (blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: 0 }, conditions: [...(h.conditions ?? []), { id: 'inconscient', value: 1 }] }))) } as never);
    expect(get().party.every((h) => isOutOfAction(h)), 'précondition : tout le groupe est hors de combat').toBe(true);
    jourDeMer();
    const st = jusquAuxSalissures(96);
    expect(st, 'le navire teste sans porteur de groupe').toBeTruthy();
    draineCascade(get);
    expect(get().vessel!.fouling).toEqual({ niveau: 1, lastTestDay: 11 });
  });

  it('échec → +1 niveau, semaine notée, le fait de jauge au fil de la journée, aucune entrée de procès-verbal', () => {
    jourDeMer();
    jusquAuxSalissures(96);
    expect(get().vessel!.fouling).toEqual({ niveau: 1, lastTestDay: 11 });
    const coque = get().travelPlan!.vehicle!;
    expect(ditDesSalissures()).toEqual([entreeDeFait(coque, { genre: 'jauge', cible: coque.id, camp: 'groupe', jauge: 'salissures', valeur: 1, total: 1 })]);
    expect(entreeSalissures()).toBeUndefined();
  });

  it('réussite → niveau inchangé, semaine notée, la rangée du Test le dit seule', () => {
    jourDeMer();
    jusquAuxSalissures(5);
    expect(get().vessel!.fouling).toEqual({ niveau: 0, lastTestDay: 11 });
    expect(ditDesSalissures()).toEqual([]);
    expect(entreeSalissures()).toBeUndefined();
  });

  it('échec au niveau MAXIMUM → niveau inchangé, le sans-objet dit la borne, aucun fait de jauge', () => {
    set({ vessel: { ...get().vessel!, fouling: { niveau: 5 } } });
    jourDeMer();
    jusquAuxSalissures(96);
    expect(get().vessel!.fouling).toEqual({ niveau: 5, lastTestDay: 11 });
    expect(ditDesSalissures()).toEqual([entreeSansObjet(get().travelPlan!.vehicle!, { motif: 'salissuresAuPire', niveau: 5 })]);
  });

  it('après sauvegarde, reprendre le même jour ne rejoue pas le Test, et le suivant tombe au seizième jour de mer', () => {
    jourDeMer();
    const plan = get().travelPlan!;
    expect(jusquAuxSalissures(96)).toBeDefined();
    const relecture = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-20T00:00:00.000Z')), null);
    if (typeof relecture === 'string') throw new Error(relecture);
    const reprise = chargerLaSave(relecture).etat;
    set({ ...reprise, travelPlan: plan, pendingCascade: null });
    expect(jusquAuxSalissures(96)).toBeUndefined();
    expect(get().vessel!.fouling).toEqual({ niveau: 1, lastTestDay: 11 });

    for (const jour of [9, 15, 16]) {
      set({ pendingCascade: null, pendingRest: null });
      jourDeMer(jour);
      const test = jusquAuxSalissures(96);
      if (jour < 16) expect(test).toBeUndefined();
      else expect(test).toBeDefined();
    }
    expect(get().vessel!.fouling).toEqual({ niveau: 2, lastTestDay: 19 });
  });

  it('traversée commandée : la Salissure se résout sans fenêtre', () => {
    jourDeMer();
    set({ travelPlan: { ...get().travelPlan!, orders: { cadence: 'commande' } } });
    runSeaDay(get, set);
    expect(get().pendingCascade, 'traversée commandée = sans fenêtre (attendu validé en recette #1426)').toBeNull();
    expect(get().vessel!.fouling?.lastTestDay, 'le Test de la semaine a eu lieu').toBe(11);
    const pv = get().travelPlan?.log?.slice(-1)[0]?.entries ?? [];
    expect(pv.some((e) => e.id?.startsWith('mer-salissures')), 'le procès-verbal ne recopie pas le dé').toBe(false);
    const navire = get().travelPlan!.vehicle!.label;
    const traces = get().journal.filter((e) => e.sorte === 'jet' && texteOuNomDe(e).includes(t('sv.foulingTest')));
    expect(traces, 'le dé du navire a UNE surface : son entrée au journal (#1291)').toHaveLength(1);
    expect(texteOuNomDe(traces[0]!), 'l’entrée dit QUI lance (le navire) et QUOI (#1595)').toContain(navire);
    expect(traces[0]).toEqual(jetDe({ characteristic: 'endurance' }, { nom: null }));
  });
});

describe('Critiques maritimes de Bateau endommagé (MDG 79 l.63)', () => {
  beforeEach(freshState);
  const MAT_BRISE = 'mat-brise';
  /** L'entrée d'un Critique réparé. MDG 70 l.41 */
  const reparee = (e: EntreeDuJournal): boolean => e.sorte === 'geste' && e.geste.verbe === 'remettreEnEtat';

  /** Les dés d'un Critique tiré au Gréement, à la rangée de `critique`. MDG 68 l.14 */
  const auGreement = (critique: number): DesDuCritiqueDeNavire => ({ localisation: 15, critique });

  function jouerLaJourneeAvecCritique(des?: DesDuCritiqueDeNavire, {
    reparer = false, tempete = false, equipage = false, critiquesAvant = [] as readonly number[], sombre = false, observer = () => {},
  } = {}) {
    const [barreur, ...compagnons] = get().party;
    set({
      party: [{
        ...barreur,
        ...(reparer ? { shipRole: 'mousse', characteristics: { ...barreur.characteristics, agilite: 80 } } : {}),
        skills: [...barreur.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: reparer ? 20 : 10 }],
      }, ...compagnons],
      vessel: { ...get().vessel!, daysToEvent: 99, ...(reparer ? { crew: [{ role: 'mousse', count: 15 }] } : {}) },
    });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: {
      ...plan.sea!,
      heading: 'est', windFrom: 'ouest',
      weather: { ...plan.sea!.weather, vent: tempete ? 'violente-tempete' : 'legere-brise' },
      ...(des ? { forcedEventId: 'bateau-endommage' } : {}),
    } } });
    for (const critique of critiquesAvant) subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'greement' }], equipageEpargne: true }, { critique });
    setDesFixes(true);
    const poserLeCritique = poseDuCritiqueDeNavire(des ?? {});
    const genresDuCritique: string[] = [];
    const offres: string[][] = [];
    let m: number | undefined;
    let dr: number | undefined;
    runSeaDay(get, set);
    for (let n = 0; n < 400 && get().pendingCascade; n++) {
      m ??= get().travelPlan?.sea?.effMToday;
      const genre = equipage ? 'equipage-progression' : 'merProgressionNavigation';
      const progression = get().pendingCascade!.participants.find((st) => st.committed && st.kind === genre);
      dr ??= progression?.result?.sl;
      if (equipage && progression) {
        const rangéesDeVoile = progression.participants?.filter((r) => r.teste.skill?.id === 'voile' && estJete(r.result));
        expect(rangéesDeVoile?.length).toBeGreaterThan(0);
        for (const rangée of progression.participants ?? []) {
          if (!estJete(rangée.result)) continue;
          const cible = cibleDuTest(rangée.target);
          const naturel = evaluateTest(rangée.result.roll, cible);
          const talent = naturel.success ? lireLePorteur(get(), jetDeLaRangee(rangée), cible).reussite : 0;
          expect(rangée.result.sl).toBe(naturel.sl + talent - (rangée.teste.skill?.id === 'voile' ? 1 : 0));
          expect(rangée.result.success).toBe(naturel.success);
        }
      }
      observer();
      avanceEtapeCascade(get,
        (st) => {
          const { kind } = st;
          if (kind === 'localisationDeNavire' || kind === 'critiqueDeNavire') { genresDuCritique.push(kind); return poserLeCritique(st); }
          if (!reparer) return st.table || st.de ? undefined : 41;
          return st.target == null ? undefined : Math.max(1, Math.floor(st.target / 10) * 10);
        },
        (st) => {
          if (st.kind === 'choixDeReparation') {
            offres.push(st.options!.map((o) => o.key));
            return reparer ? `heures/${MAT_BRISE}` : 'terminer';
          }
          return st.kind === 'merProgressionChoix' ? (equipage ? 'crew' : 'nav') : undefined;
        },
      );
      banc.reprendreTout();
    }
    if (sombre) {
      expect(get().travelPlan).toBeNull();
      expect(get().vessel).toBeNull();
      expect(get().journal).toContainEqual(entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }));
      return { m, milles: 0, dr };
    }
    const trajet = get().travelPlan!;
    expect(trajet.sea!.daysAtSea).toBe(1);
    if (m === 0) expect(trajet.km, 'un jour immobile n’allonge pas la route (MDG 64 l.7)').toBe(plan.km);
    expect(genresDuCritique).toEqual(des ? ['localisationDeNavire', 'critiqueDeNavire'] : []);
    if (reparer) expect(offres[0]).toEqual(expect.arrayContaining([`heures/${MAT_BRISE}`]));
    return { m, milles: trajet.kmDone, dr };
  }

  function reparerATerre() {
    set({
      ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), mode: 'exploration', travelPlan: null, pendingRest: null, travelRecap: null,
      vessel: { ...get().vessel!, escale: lieuDeTest('A') },
    });
    set({ party: get().party.map((h) => withBourseMoney(h, toMoney({ gold: 1000 }), idsDeTest)) });
    get().reparerLeNavire();
    draineCascade(get);
    expect(get().vessel!.criticals).toEqual([]);
    set({ party: troisHeros(), vessel: { ...get().vessel!, crew: [{ role: 'mousse', count: 15 }] } });
    seedBattleRng(1);
    expect(jouerLaJourneeAvecCritique()).toEqual({ m: 5, milles: 90, dr: 0 });
  }

  it.each([
    [undefined, 5, 90, 0],
    [2, 4, 65, -1],
    [3, 2.5, 41, -1],
    [4, 3, 49, -1],
    [7, 0, 0, undefined],
    [9, 0, 0, undefined],
    [10, 0, 0, undefined],
  ])('Gréement %s : M, milles et DR du jour du tirage', (d10, m, milles, dr) => {
    expect(jouerLaJourneeAvecCritique(d10 === undefined ? undefined : auGreement(d10))).toEqual({ m, milles, dr });
    if (d10 === undefined) return;
    const critiques = get().vessel!.criticals!;
    expect(critiques).toHaveLength(1);
    expect(get().travelPlan!.vehicle!.critEntriesSuffered).toEqual(critiques);
    expect(bordEnVue(get(), false)!.immobile).toBe(m ? null : { 7: 'Voiles détruites', 9: 'Vergue brisée', 10: 'Mât brisé' }[d10 as 7 | 9 | 10]);
    expect(bordEnVue(get(), false)!.journee.some((j) => j.id === 'orientation')).toBe(m > 0);
    if (!m) {
      const sauvegarde = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-28T00:00:00Z')), null);
      if (typeof sauvegarde === 'string') throw new Error(sauvegarde);
      expect(sauvegarde.data.travelPlan?.log?.[0]?.sea?.daysLeft).toBe(-1);
    }

    reparerATerre();
  });

  it('la Progression en bande pénalise uniquement les vrais Tests de Voile sans modifier leur cible', () => {
    const resultat = jouerLaJourneeAvecCritique(auGreement(2), { equipage: true });
    expect(resultat.m).toBe(4);
    expect(resultat.dr).toEqual(expect.any(Number));
  });

  it('installe la voile improvisée en dix heures, puis fait route à 25 % le reste du jour, sans bras pour la nuit après la chute du mât (MDG 70 l.41, l.66 ; MDG 78 l.75)', () => {
    expect(jouerLaJourneeAvecCritique(auGreement(10), { reparer: true })).toEqual({ m: 1.25, milles: 6, dr: 0 });
    expect(get().vessel!.criticals).toEqual([reparerDeFortune(MAT_BRISE)]);
    expect(get().travelPlan?.log?.[0]?.lines.filter((ligne) => reparee(ligne.entree))).toHaveLength(1);
  });

  it.each([false, true])('deux mâts brisés demandent une seule voile de secours au jour 1 (voiles détruites : %s)', (voilesDetruites) => {
    const resultat = jouerLaJourneeAvecCritique(auGreement(10), { reparer: true, critiquesAvant: voilesDetruites ? [10, 7] : [10] });
    expect(resultat).toEqual(voilesDetruites ? { m: 0, milles: 0, dr: undefined } : { m: 1.25, milles: 6, dr: 0 });
    const deFortune = reparerDeFortune(MAT_BRISE);
    expect(get().vessel!.criticals).toEqual(voilesDetruites ? [deFortune, 'voiles-detruites', deFortune] : [deFortune, deFortune]);
    expect(get().travelPlan!.log?.[0]?.lines.filter((ligne) => reparee(ligne.entree))).toHaveLength(1);
    reparerATerre();
  });

  it('réassemble le Test de Voile d’un ancien jour rechargé avant Bateau endommagé', () => {
    const [barreur, ...compagnons] = get().party;
    set({
      party: [{
        ...barreur,
        skills: [...barreur.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 30 }],
      }, ...compagnons],
      vessel: { ...get().vessel!, daysToEvent: 99 },
    });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour', pace: 1 })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, windFrom: 'ouest', weather: { ...plan.sea!.weather, vent: 'legere-brise' } } } });
    runSeaDay(get, set);
    const jour = get().pendingCascade!;
    const ancienTest = jour.participants[jour.cursor];
    expect(ancienTest.kind).toBe('mer-forcer-le-rythme');
    expect(ancienTest.meta?.modificateurDR).toBeUndefined();
    const evenement = displayStep({
      id: 'mer-evenement-de-bord', kind: 'mer-evenement-de-bord', label: t('step.seaBoardEvent'), worldOwner: true,
    });
    set({
      travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, forcedEventId: 'bateau-endommage' } },
      pendingCascade: { ...jour, participants: [evenement, ...jour.participants], cursor: 0, seq: jour.seq + 1 },
    });
    const sauvee = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-28T00:00:00Z')), null);
    if (typeof sauvee === 'string') throw new Error(sauvee);
    set(chargerLaSave(sauvee).etat);

    setDesFixes(true);
    avanceEtapeCascade(get);
    expect(jouerLaFile(get, auGreement(2))).toEqual(['localisationDeNavire', 'critiqueDeNavire']);
    banc.reprendreTout();
    const repris = get().pendingCascade!;
    const nouveauTest = repris.participants[repris.cursor];
    expect(nouveauTest.kind).toBe('mer-forcer-le-rythme');
    expect(nouveauTest.target).toBe(ancienTest.target);
    expect(nouveauTest.meta?.modificateurDR).toBe(-1);
    avanceEtapeCascade(get, () => 41);
    const joue = get().pendingCascade?.participants.find((etape) => etape.id === nouveauTest.id);
    expect(joue?.result?.sl).toBe(evaluateTest(41, cibleDuTest(nouveauTest.target!)).sl - 1);
  });

  it('un voilier immobilisé sans ancre dérive par tempête sans Test d’Affaler', () => {
    expect(jouerLaJourneeAvecCritique(auGreement(7), { tempete: true })).toMatchObject({ m: 0, milles: 23, dr: undefined });
    expect(get().vessel?.criticals).toHaveLength(1);
    expect(get().travelPlan!.log![0].sea!.progression).toEqual({ cause: 'affale', derive: 23, vent: 1 });
  });

  it('Coque 8 : la Voie d’eau touche la coque en voyage, et nul à bord ne la rebouche : le navire coule (MDG 70 l.21-25)', () => {
    const avant = get().party.map((h) => h.wounds.current);
    let touchee: string | undefined;
    const observer = () => {
      if (touchee || !get().travelPlan?.vehicle?.conditions.some(({ id }) => id === 'voie-d-eau')) return;
      expect(stacks(get().travelPlan!.vehicle!, 'voie-d-eau')).toBe(1);
      touchee = JSON.stringify(snapshotSave(get(), '2026-11-28T00:00:00Z'));
    };
    jouerLaJourneeAvecCritique({ localisation: 50, critique: 8 }, { sombre: true, observer });
    expect(get().party.some((h, i) => h.wounds.current < avant[i])).toBe(true);
    expect(get().vessel, 'le navire est perdu').toBeNull();
    const lue = lireSave(garanti(touchee, 'voie-d-eau', 'coque percée'), null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue);
    expect(stacks(etat.travelPlan!.vehicle!, 'voie-d-eau')).toBe(1);
    expect(etat.vessel!.criticals!.map((c) => entreeDuCritiqueDeNavire(c, get().catalogue).entree.note)).toEqual([expect.stringContaining("Voie d'eau 1")]);
  });
});
