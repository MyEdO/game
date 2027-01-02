import { deDesPostesPerdus, postesPerdus, nombreDInscrits } from './registresDuBord';
import { enJours, auxDes, maladieAuxDes, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { desDeLaDesertion, deserter, applyVesselCrewLoss, varierLaJaugeDuNavire } from './shipCrew';
import { semainesDuConseil, choixDePaieOuverts, resolveVesselWeek, porteursABord } from './conseilDeBord';
import { pickActiveModalKey } from './modalArbiter';
import { navireVise } from './navireOps';
import { draineEtapes, poseLeMaximum, tomberLesDes, type PoseDe } from './cascade.testkit';
import { desDuRecalcul } from './jaugesALaPorte';
import { entreeDeFait, faitDeGages, faitsDe, type FaitApplique } from '../engine/faits';
import { entreeDeRefus } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { MINUTES_PER_DAY, campaignStart, dayIndex, minutesParSemaine } from '../engine/clock';
import { applyEffects } from './effets/effets';
import { makeRNG, type RNG } from '../engine/dice';
import { roulerLeDeNu } from './tableDEtape';
import { toBrass, fromBrass, type Money } from '../engine/money';

import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { fixtureText } from '../i18n/fixtureText';
import { contractDisease, contagiousDiseases, applyContraction } from '../engine/disease';
import { jaugeDuMoral } from '../engine/crewMorale';
import { facteurDeLaJauge, palierDeLaJauge } from '../engine/jauges';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { moralDe, moralDeTest, semaineDuMoral } from '../engine/moralDeTest.testkit';
import { elementsDesGestes, type Choix } from '../hote/elements';
import { fenetreADessiner } from '../hote/gestes';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Joue l'entretien ouvert jusqu'au bout, ses dés nus par `poser`, ses Tests réussis. */
const jouerLEntretien = (poser?: PoseDe) => draineEtapes(banc.getState, 500, (e, rangee) => (e.de ? poser?.(e, rangee) : 1));
/** Les faits du journal du banc. */
const faitsDuJournal = (): FaitApplique[] => faitsDe(banc.getState().journal);
/** Les facteurs de Moral joués au journal, dans leur ordre. */
const facteursJoues = (): string[] => faitsDuJournal().flatMap((f) => (f.genre === 'jauge' && f.facteur ? [f.facteur.id] : []));
/** La coque que visent les faits du navire de campagne. */
const coqueDuNavire = () => garanti(navireVise(banc.getState()), 'navire', 'navire de campagne').coque;
const jaugeDuBord = () => jaugeDuMoral(banc.getState().catalogue);
/** Le Moral, un de ses facteurs et son palier le plus bas, tels qu'un fait les désigne. MDG 74 l.68 */
const moral = () => ({ id: jaugeDuBord().id, nom: jaugeDuBord().label });
const facteur = (id: string) => ({ id, nom: facteurDeLaJauge(jaugeDuBord(), id).label });
const palierDuBas = () => { const { id, label } = palierDeLaJauge(jaugeDuBord(), 0)!; return { id, nom: label }; };

function desactiverLeMoralDeLaContagion(): void {
  const { catalogue } = banc.getState();
  banc.recomposer(catalogueDeTest({ ...bibliothequeDe(catalogue), regles: { ...catalogue.composition.regles, 'mer-moral-maladie-contagieuse-a-bord': false } }));
}

/** Un bord où le nombre des officiers ne fait rien au Moral, que juge sa propre suite (#7282). */
function sansEncadrement(): void {
  const { catalogue } = banc.getState();
  const bibliotheque = bibliothequeDe(catalogue);
  const moral = garanti(catalogue['crew-morale.json'], 'crew-morale.json', 'document du Moral');
  banc.recomposer(catalogueDeTest({ ...bibliotheque, regles: banc.getState().catalogue.composition.regles, 'crew-morale.json': { ...moral, encadrement: { ...moral.encadrement, paliers: [{ min: null, max: null }] } } }));
}

/**
 * Navire de campagne PERSISTANT (MDG 71-77) : le Moral de l'équipage est recalculé une fois par SEMAINE
 * par l'entretien quotidien (`tickCampaignVesselWeek`), avec la même garde anti-double-comptage que les rations.
 */
beforeEach(() => {
  banc.setState({
    battle: null, mode: 'exploration', journal: [], travelPlan: null, 
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), gameTime: 0, lastUpkeepDay: 0, vessel: null,
  });
  seedBattleRng(7);
});

describe('Moral du navire de campagne — recalcul hebdomadaire dans l’entretien quotidien', () => {
  it('moins d’une semaine écoulée → Moral inchangé', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest() } });
    banc.getState().avancerLeTemps(3 * MINUTES_PER_DAY);
    expect(moralDe(banc.getState().vessel).score).toBe(75);
    expect(semaineDuMoral(banc.getState().vessel)).toBe(0);
  });

  it('franchissement de semaine → Moral recalculé (pas-de-paie −3d10), un fait de jauge par facteur', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest({ notes: ['pas-de-paie'] }) } });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    expect(moralDe(banc.getState().vessel).score, 'le dé n’est pas tombé').toBe(75);
    jouerLEntretien(poseLeMaximum);
    const v = banc.getState().vessel!;
    expect(semaineDuMoral(v)).toBe(1);
    expect(moralDe(v).score, '−3d10').toBe(45);
    expect(faitsDuJournal().filter((f) => f.genre === 'jauge')).toEqual([expect.objectContaining({
      genre: 'jauge', jauge: moral(), valeur: moralDe(v).score - 75, total: moralDe(v).score, facteur: facteur('pas-de-paie'),
    })]);
  });

  it('C3 — un recalcul à deux facteurs : un dé et un fait par facteur, le total cumulé, la bande atteinte sur le dernier (MDG 74 l.13, l.56-71)', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest({ score: 60, notes: ['pas-de-paie', 'capitaine-lache'] }) } });
    const coque = coqueDuNavire();
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    jouerLEntretien(({ de }) => (de && !de.result ? 2 * de.spec.n : undefined));
    expect(banc.getState().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'jauge')).toEqual([
      { deFixe: true, ...entreeDeFait(coque, { genre: 'jauge', cible: coque.id, camp: 'groupe', jauge: moral(), valeur: -6, total: 54, facteur: facteur('pas-de-paie') }) },
      { deFixe: true, ...entreeDeFait(coque, { genre: 'jauge', cible: coque.id, camp: 'groupe', jauge: moral(), valeur: -4, total: 50, facteur: facteur('capitaine-lache'), bande: palierDuBas() }) },
    ]);
  });

  it('C3 — un delta de Moral qui franchit une bande : son fait de jauge, la bande atteinte (MDG 73 l.55, MDG 74 l.56-71)', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest({ score: 60 }) } });
    const coque = coqueDuNavire();
    expect(varierLaJaugeDuNavire(banc.getState, banc.setState, coque, jaugeDuBord(), -12)).toEqual([
      entreeDeFait(coque, { genre: 'jauge', cible: coque.id, camp: 'groupe', jauge: moral(), valeur: -12, total: 48, bande: palierDuBas() }),
    ]);
    expect(moralDe(banc.getState().vessel).score).toBe(48);
  });

  it('#1652 — le facteur « nourriture-biscuits-de-mer » tire −1d10 au recalcul hebdomadaire, au dé de son catalogue (MDG 74 l.13, l.36)', () => {
    const vessel = { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest({ notes: ['nourriture-biscuits-de-mer'] }) };
    const a = banc.getState().catalogue;
    const b = catalogueDeTest({
      ...livreDe(a),
      'jauges.json': a['jauges.json'].map((j) => ({ ...j, facteurs: j.facteurs.map((f) => f.id === 'nourriture-biscuits-de-mer'
        ? { ...f, label: 'Biscuits du catalogue B', effet: { ...f.effet, dice: { n: 2, sides: 10 } } }
        : f) })),
    });
    const semaines = [a, b].map((cat) => resolveVesselWeek(vessel, [], null, minutesParSemaine(), [], cat));
    expect(semaines.map(({ recalcul }) => desDuRecalcul(recalcul).map(({ label, de }) => [label, de.spec]))).toEqual([
      [[expect.stringContaining(facteur('nourriture-biscuits-de-mer').nom), { n: 1, sides: 10 }]],
      [[expect.stringContaining('Biscuits du catalogue B'), { n: 2, sides: 10 }]],
    ]);
    expect(semaines[0].vessel.jauges, 'la note jouée se vide').toEqual(moralDeTest({ score: 75, semaine: 1 }));
    banc.setState({ vessel });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    jouerLEntretien(poseLeMaximum);
    expect(moralDe(banc.getState().vessel).score).toBe(65);
  });

  it('sans navire (vessel null) → aucun effet, aucun plantage', () => {
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    expect(banc.getState().vessel).toBeNull();
  });
});

describe('#4058 — « La maladie fait rage au sein de l’équipage » (MDG 74 l.42, MDG 75 l.7 ; règle maison `mer-moral-maladie-contagieuse-a-bord`)', () => {
  const MALADIE = 'maladie-fait-rage';
  /** Le premier Personnage du groupe porte `maladie` (incubation et durée en jours), puis une semaine passe. */
  function uneSemaineMalade(maladie: string, incubation: number): void {
    const [pj] = banc.getState().party;
    banc.setState({
      party: [{ ...pj, diseases: [contractDisease(maladie, { incubation: enJours(incubation), duration: enJours(30) })!] }],
      vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest() },
    });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    jouerLEntretien();
  }

  it('un Personnage porte une maladie contagieuse déclarée → le recalcul compte −2d10, jamais persisté', () => {
    uneSemaineMalade('verole-de-test', 0);
    expect(contagiousDiseases(banc.getState().party[0]).length).toBe(1);
    const v = banc.getState().vessel!;
    expect(semaineDuMoral(v)).toBe(1);
    expect(moralDe(v).score).toBeLessThan(75);
    expect(facteursJoues()).toContain(MALADIE);
    expect(moralDe(v)).not.toHaveProperty('notes');
  });

  it('maladie non contagieuse → aucun facteur de maladie', () => {
    uneSemaineMalade('courante-de-test', 0);
    expect(banc.getState().party[0].diseases).toHaveLength(1);
    expect(contagiousDiseases(banc.getState().party[0])).toEqual([]);
    expect(semaineDuMoral(banc.getState().vessel)).toBe(1);
    expect(facteursJoues()).not.toContain(MALADIE);
  });

  it('maladie contagieuse encore en incubation → aucun facteur de maladie', () => {
    uneSemaineMalade('verole-de-test', 20);
    expect(banc.getState().party[0].diseases?.[0]?.phase).toBe('incubation');
    expect(semaineDuMoral(banc.getState().vessel)).toBe(1);
    expect(facteursJoues()).not.toContain(MALADIE);
  });

  it('règle désactivée → aucun facteur de maladie', () => {
    desactiverLeMoralDeLaContagion();
    uneSemaineMalade('verole-de-test', 0);
    expect(contagiousDiseases(banc.getState().party[0]).length).toBe(1);
    expect(semaineDuMoral(banc.getState().vessel)).toBe(1);
    expect(facteursJoues()).not.toContain(MALADIE);
  });
});

describe('#7282 — les officiers du bord et le Moral (MDG 74 l.13, l.24, l.39, l.48)', () => {
  const [POUR_10, POUR_30, POUR_50] = ['un-officier-pour-10', 'moins-un-officier-pour-30', 'moins-un-officier-pour-50'];
  const mousses = (count: number, ...autres: string[]) => [{ role: 'mousse', count }, ...autres.map((roleId) => ({ role: roleId, count: 1 }))];

  it.each([
    ['le héros en est un, de 10 mousses', true, mousses(10), [POUR_10]],
    ['de 11, de 30 : ni assez ni trop peu', true, mousses(30), []],
    ['de 31 à 50, moins d’un pour 30', true, mousses(50), [POUR_30]],
    ['de 51, moins d’un pour 50, qui remplace le pour 30', true, mousses(51), [POUR_50]],
    ['un navigateur, au profil d’officier, en est un second et n’est pas mené', true, mousses(20, 'navigateur'), [POUR_10]],
    ['un cuisinier n’en est pas un', true, mousses(20, 'cuisinier'), []],
    ['sans les héros, nul ne mène dix mousses', false, mousses(10), [POUR_50]],
    ['sans les héros, un capitaine embauché les mène', false, mousses(10, 'capitaine'), [POUR_10]],
    ['sans équipage à mener, rien', false, [], []],
  ])('%s', (_cas, herosOfficiers, recueillisSansSolde, attendus) => {
    const { catalogue } = banc.getState();
    banc.recomposer(catalogueDeTest({ ...bibliothequeDe(catalogue), regles: { ...catalogue.composition.regles, 'mer-moral-heros-officiers': herosOfficiers } }));
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), recueillisSansSolde } });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    draineEtapes(banc.getState);
    expect(semaineDuMoral(banc.getState().vessel)).toBe(1);
    expect(facteursJoues().filter((id) => [POUR_10, POUR_30, POUR_50].includes(id))).toEqual(attendus);
  });
});

describe('#4243 — l’équipage PNJ, porteur collectif : « La maladie fait rage au sein de l’équipage » (MDG 74 l.42)', () => {
  const MALADIE = 'maladie-fait-rage';
  const equipage = () => porteursABord(banc.getState, banc.setState).find((p) => p.id === WORLD_STEP_OWNER);
  /** L'équipage collectif contracte `maladie` par la couture de bord (incubation de `incubationJours` quand elle est
   *  posée), puis une semaine passe, la maladie avançant avec l'horloge. */
  function equipageMalade(maladie: string, incubationJours?: number): void {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), recueillisSansSolde: [{ role: 'mousse', count: 15 }] } });
    const e = equipage()!;
    if (incubationJours === undefined) applyContraction(e.porteur, maladie, false, auxDes(makeRNG(1)), 0);
    else e.porteur.diseases = [maladieAuxDes(maladie, makeRNG(1), { incubation: enJours(incubationJours) })!];
    e.ecrire();
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    jouerLEntretien();
  }

  it('maladie déclarée du collectif → −2d10 au procès-verbal de la semaine, règle des Personnages désactivée comprise', () => {
    desactiverLeMoralDeLaContagion();
    equipageMalade('carence-de-test');
    const v = banc.getState().vessel!;
    expect(v.porteurDeLEquipage?.diseases?.map((d) => `${d.id}/${d.phase}`)).toEqual(['carence-de-test/active']);
    expect(semaineDuMoral(v)).toBe(1);
    expect(facteursJoues()).toContain(MALADIE);
    expect(moralDe(v)).not.toHaveProperty('notes');
  });

  it('maladie du collectif encore en incubation → aucun facteur de maladie', () => {
    equipageMalade('verole-de-test', 30);
    expect(banc.getState().vessel!.porteurDeLEquipage?.diseases?.[0]?.phase).toBe('incubation');
    expect(semaineDuMoral(banc.getState().vessel)).toBe(1);
    expect(facteursJoues()).not.toContain(MALADIE);
  });

  it('effectif PNJ à 0 → le collectif est vidé et n’est plus énuméré', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), recueillisSansSolde: [{ role: 'mousse', count: 15 }] } });
    const e = equipage()!;
    applyContraction(e.porteur, 'carence-de-test', false, auxDes(makeRNG(1)), 0);
    e.ecrire();
    expect(banc.getState().vessel!.porteurDeLEquipage?.diseases).toHaveLength(1);
    applyVesselCrewLoss(banc.getState, banc.setState, 1000, { postes: postesPerdus(banc.getState(), 1000) }, 'perte');
    expect(banc.getState().vessel!.porteurDeLEquipage).toBeUndefined();
    expect(equipage()).toBeUndefined();
    expect(porteursABord(banc.getState, banc.setState).map((p) => p.id)).toEqual(banc.getState().party.map((h) => h.id));
  });
});

describe('Paie hebdomadaire de l’équipage salarié (MDG 73, #216) — couture à l’entretien, CADENCE AUTO', () => {
  // En cadence Auto, la paie se résout SEULE (régulière par défaut, #216) ;
  // en cadence Manuelle ou Rapide un équipage salarié convoque le Conseil de bord (#229, ci-dessous).
  beforeEach(() => { setCadence('auto'); sansEncadrement(); });

  /** Un navire de campagne (cogue, (É) voile 8) à un héros et `mousses` inscrits, sans bourse : sa semaine se règle. */
  const facteursDeLaSemaine = (mousses: number): string[] => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: mousses }] } });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    jouerLEntretien();
    return facteursJoues();
  };

  it('le navire de campagne manque de bras : « L’équipage manque de bras » (−1d10) joue au recalcul (MDG 72 l.50, MDG 74 l.30)', () => {
    expect(facteursDeLaSemaine(6)).toEqual(['pas-de-paie', 'manque-de-bras']);
  });

  it('son minimum atteint, le héros compté : aucun Manque de bras (MDG 61 l.41)', () => {
    expect(facteursDeLaSemaine(7)).toEqual(['pas-de-paie']);
  });

  it('bourse suffisante → solde prélevée + facteur paie-reguliere (+1d10), aucune dette', () => {
    banc.setState({
      vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] },
    });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 10, silver: 0, brass: 0 }); // Mousse hebdo = 288 sc, largement couvert
    const bourseInitiale = toBrass(partyMoneyTotal(banc.getState));
    const mesure = () => ({
      bourse: toBrass(partyMoneyTotal(banc.getState)),
      moral: moralDe(banc.getState().vessel),
      paies: faitsDuJournal().filter((f) => f.genre === 'gages' && f.valeur === 288).length,
    });
    banc.getState().avancerLeTemps(7 * MINUTES_PER_DAY);
    expect(mesure()).toEqual({ bourse: bourseInitiale, moral: moralDe({ jauges: moralDeTest() }), paies: 0 });

    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    jouerLEntretien();
    const jourHuit = mesure();
    expect(jourHuit).toEqual({ bourse: bourseInitiale - 288, moral: { score: expect.any(Number), depuis: minutesParSemaine() }, paies: 1 });
    expect(jourHuit.moral.score).toBeGreaterThan(75); // MDG 74 l.28
    expect(banc.getState().vessel!.wagesOwed).toBeUndefined();

    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.getState().avancerLeTemps(7 * MINUTES_PER_DAY);
    expect(mesure()).toEqual(jourHuit);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    jouerLEntretien();
    expect(mesure()).toMatchObject({ bourse: bourseInitiale - 576, moral: { depuis: 2 * minutesParSemaine() }, paies: 2 });
  });

  it('bourse insuffisante → pas-de-paie (−3d10) + dette accumulée, bourse intacte', () => {
    banc.setState({
      vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] },
    });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 0, silver: 10, brass: 0 }); // 120 sc < 288
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    jouerLEntretien();
    const v = banc.getState().vessel!;
    expect(moralDe(v).score).toBeLessThan(75); // « Pas de paie »
    expect(v.wagesOwed).toBe(288); // solve due cumulée en sous de cuivre
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(120); // rien n'est prélevé
    const coque = coqueDuNavire();
    expect(banc.getState().journal.filter((e) => e.sorte === 'refus' || (e.sorte === 'fait' && e.fait.genre === 'gages')), 'C5 — le refus des bourses, puis la solde due')
      .toEqual([entreeDeRefus({ motif: 'bourseInsuffisante', cout: fromBrass(288) }), entreeDeFait(coque, faitDeGages(coque, 0))]);
  });

  it('sans équipage salarié → aucun prélèvement, Moral inchangé (non-régression)', () => {
    banc.setState({
      vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest() },
    });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 5, silver: 0, brass: 0 });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    const v = banc.getState().vessel!;
    expect(semaineDuMoral(v)).toBe(1);
    expect(moralDe(v).score).toBe(75); // aucun facteur actif → delta 0
    expect(v.wagesOwed).toBeUndefined();
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(toBrass({ gold: 5, silver: 0, brass: 0 })); // bourse intacte
  });

  it('halte de nuit (ouvrirLeRepos puis la validation du repos) franchissant la semaine → le bilan de paie ne se journalise QU’UNE FOIS', () => {
    // Repro #216 : trois écritures indépendantes du MÊME bilan (upkeep.ts, buildNightCascade,
    // fenetreValider('repos')) écrivaient chacune le journal — l'Argent ne bougeait qu'une fois (garde hebdo
    // interne à `tickCampaignVesselWeek`), mais le texte apparaissait ×3 à l'écran.
    banc.setState({
      battle: null, mode: 'exploration', journal: [], travelPlan: null, pendingRest: null,
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), gameTime: 8 * MINUTES_PER_DAY - 100, lastUpkeepDay: 7,
      vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] },
    });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 10, silver: 0, brass: 0 });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreValider('repos');
    expect(faitsDuJournal().filter((f) => f.genre === 'gages')).toHaveLength(1);
  });
});

describe('Conseil de bord (#229) — cadence MANUELLE : la paie remonte en modale', () => {
  beforeEach(sansEncadrement);
  // Cadence manuelle par défaut (aucune surcharge) : un équipage salarié convoque le conseil au lieu de
  // prélever la solde en silence.
  const withCrew = (money: Money = { gold: 10, silver: 0, brass: 0 }) => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] } });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, money);
  };

  it('franchissement de semaine avec équipage salarié → pendingCouncil (choix), AUCUNE mutation avant validation', () => {
    withCrew();
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    const s = banc.getState();
    expect(s.pendingCouncil?.phase).toBe('choix');
    expect(s.pendingCouncil?.wageBrass).toBe(288); // barème mousse (paie régulière)
    expect(moralDe(s.vessel).score).toBe(75); // Moral NON recalculé
    expect(semaineDuMoral(s.vessel)).toBe(0); // semaine NON avancée
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(toBrass({ gold: 10, silver: 0, brass: 0 })); // bourse intacte
  });

  /** MUTATION : `cadenceAuto()` à la place de `cadenceAutoCombat()` dans `tickCampaignVesselWeek` (`noyau/conseilDeBord.ts`) — rouge. */
  it('cadence Rapide : le Conseil attend le joueur, bourse et Moral intacts (#7854)', () => {
    withCrew();
    setCadence('rapide');
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    banc.jusquA(() => false);
    const s = banc.getState();
    expect([s.pendingCouncil?.phase, willAutoResolve(s), semaineDuMoral(s.vessel), toBrass(partyMoneyTotal(banc.getState))])
      .toEqual(['choix', false, 0, toBrass({ gold: 10, silver: 0, brass: 0 })]);
  });

  /** MUTATION : `recommandee` retirée de `deLaPaie`, ou `focus` non lu dans `valeursDuChoix` — rouges. */
  it.each([
    ['la bourse la couvre : la paie recommandée est l’action principale', undefined, 'paie-reguliere'],
    ['bourse vide : aucune paie n’est mise en avant', { gold: 0, silver: 0, brass: 0 }, undefined],
  ])('Conseil à l’écran, %s (#7289)', (_nom, bourse, attendue) => {
    withCrew(bourse);
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    const elements = elementsDesGestes(fenetreADessiner(banc.getState())!.gestes);
    const paies = garanti(elements.find((e): e is Choix => e.type === 'choix'), 'conseil', 'choix de paie');
    expect(paies.valeurs.filter((v) => v.focus).map((v) => v.jeu)).toEqual(attendue ? [{ type: 'fenetreChoisir', args: ['conseil', 'paie', attendue] }] : []);
    expect(elements.filter((e) => e.focus), 'un seul geste a le focus').toHaveLength(0);
  });

  it('choix « chiche » → facteur paie-chiche (−2d10) + demi-solde prélevée, bilan joué', () => {
    withCrew();
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    banc.getState().fenetreChoisir('conseil', 'paie', 'paie-chiche');
    expect([pickActiveModalKey(banc.getState()), banc.getState().pendingCouncil?.results], 'le dé passe devant le bilan').toEqual(['cascade', []]);
    tomberLesDes(banc.getState, poseLeMaximum);
    const s = banc.getState();
    expect(pickActiveModalKey(s)).toBe('conseil');
    expect(s.pendingCouncil).toMatchObject({ phase: 'bilan', before: 75 });
    expect(moralDe(s.vessel).score).toBeLessThan(75); // « La paie est chiche » fait chuter le Moral
    expect(semaineDuMoral(s.vessel)).toBe(1); // semaine avancée à la validation
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(toBrass({ gold: 10, silver: 0, brass: 0 }) - 144); // ½ de 288
    expect((s.pendingCouncil?.results ?? []).some((e) => e.label.includes('chiche'))).toBe(true);
    banc.getState().fenetreFermer('conseil');
    expect(banc.getState().pendingCouncil).toBeNull();
  });

  it('bourse vide → seule « pas de paie » résout (option payante rejetée), dette cumulée', () => {
    withCrew({ gold: 0, silver: 0, brass: 0 });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    banc.getState().fenetreChoisir('conseil', 'paie', 'paie-reguliere'); // non payable → rejeté
    expect(banc.getState().pendingCouncil?.phase).toBe('choix'); // reste en choix
    banc.getState().fenetreChoisir('conseil', 'paie', 'pas-de-paie');
    const s = banc.getState();
    expect(s.pendingCouncil?.phase).toBe('bilan');
    expect(s.vessel!.wagesOwed).toBe(288); // solde régulière due cumulée
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(0); // bourse intacte (vide)
  });

  it('sans équipage salarié → pas de conseil même en manuel (recalcul immédiat, non-régression)', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest() } });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    expect(banc.getState().pendingCouncil).toBeNull();
    expect(semaineDuMoral(banc.getState().vessel)).toBe(1); // recalculé sur place
  });
});

describe('Saut d’horloge long (MDG 74 l.13, MDG 77 l.11-20, #1652) — chaque semaine franchie se règle', () => {
  beforeEach(sansEncadrement);
  // Un saut de N semaines règle N semaines, comme N sauts d'une semaine : même solde, mêmes recalculs.
  /** Un recalcul par semaine : la paie du mousse y joue son seul facteur de Moral. */
  const recalcs = () => faitsDuJournal().filter((f) => f.genre === 'jauge' && typeof f.jauge === 'object' && f.jauge.id === jaugeDuBord().id).length;
  const soldes = () => faitsDuJournal().flatMap((f) => (f.genre === 'gages' ? [f.valeur] : []));
  const sauter = (pas: number[], conseil?: string) => {
    banc.setState({ gameTime: 0, lastUpkeepDay: 0, journal: [], pendingCouncil: null, pendingCascade: null, suspendedCascades: [], vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] } });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 5000, silver: 0, brass: 0 });
    const avant = toBrass(partyMoneyTotal(banc.getState));
    let jetsAuConseil = 0;
    for (const j of pas) {
      banc.getState().avancerLeTemps(j * MINUTES_PER_DAY);
      jouerLEntretien();
      if (!conseil) continue;
      banc.getState().fenetreChoisir('conseil', 'paie', conseil);
      tomberLesDes(banc.getState);
      jetsAuConseil += banc.getState().pendingCouncil?.results?.length ?? 0;
      banc.getState().fenetreFermer('conseil');
    }
    const s = banc.getState();
    return {
      paye: avant - toBrass(partyMoneyTotal(banc.getState)),
      semaine: semaineDuMoral(s.vessel),
      soldes: soldes(),
      recalcs: recalcs(),
      jetsAuConseil,
    };
  };

  it('cadence auto : un saut de 32 jours = quatre sauts de 8 jours (quatre soldes, quatre recalculs)', () => {
    setCadence('auto');
    const unSaut = sauter([32]);
    const quatreSauts = sauter([8, 8, 8, 8]);
    expect(quatreSauts).toEqual({ paye: 4 * 288, semaine: 4, soldes: Array(4).fill(288), recalcs: 4, jetsAuConseil: 0 });
    expect(unSaut).toEqual(quatreSauts);
  });

  it('cadence manuelle : un Conseil pour le bloc de 32 jours règle quatre semaines, comme quatre Conseils', () => {
    const unSaut = sauter([32], 'paie-reguliere');
    const quatreSauts = sauter([8, 8, 8, 8], 'paie-reguliere');
    expect(quatreSauts).toEqual({ paye: 4 * 288, semaine: 4, soldes: Array(4).fill(288), recalcs: 4, jetsAuConseil: 4 });
    expect(unSaut).toEqual(quatreSauts);
  });

  it('cadence manuelle : les semaines qui passent pendant que le Conseil siège rejoignent son bloc', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] } });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 5000, silver: 0, brass: 0 });
    banc.getState().avancerLeTemps(8 * MINUTES_PER_DAY);
    expect(semainesDuConseil(banc.getState())).toBe(1);
    banc.getState().avancerLeTemps(16 * MINUTES_PER_DAY);
    expect(semainesDuConseil(banc.getState())).toBe(3);
    banc.getState().fenetreChoisir('conseil', 'paie', 'paie-reguliere');
    tomberLesDes(banc.getState);
    expect(semaineDuMoral(banc.getState().vessel)).toBe(3);
    expect(recalcs()).toBe(3);
    expect(banc.getState().pendingCouncil?.semaines).toBe(3);
    expect(toBrass({ gold: 5000, silver: 0, brass: 0 }) - toBrass(partyMoneyTotal(banc.getState))).toBe(3 * 288);
    expect(soldes()).toEqual([288, 288, 288]);
  });

  it('cadence auto : la solvabilité se juge semaine par semaine (trois soldes payées, la quatrième due)', () => {
    setCadence('auto');
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] } });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, fromBrass(3 * 288));
    banc.getState().avancerLeTemps(32 * MINUTES_PER_DAY);
    jouerLEntretien();
    const s = banc.getState();
    const suite = s.journal.flatMap((e) => (e.sorte === 'refus' ? ['cannotPay']
      : e.sorte !== 'fait' ? []
        : e.fait.genre === 'gages' && e.fait.valeur > 0 ? ['paid']
          : e.fait.genre === 'jauge' ? ['recalc'] : []));
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(0);
    expect(s.vessel!.wagesOwed).toBe(288);
    expect(suite).toEqual(['paid', 'paid', 'paid', 'cannotPay', 'recalc', 'recalc', 'recalc', 'recalc']);
  });

  it('un navire posé par `setVessel` ne doit rien des semaines d’avant sa pose (MDG 74 l.13)', () => {
    setCadence('auto');
    banc.setState({ gameTime: campaignStart(), lastUpkeepDay: dayIndex(campaignStart()) });
    applyEffects(banc.getState, banc.setState, [{ type: 'setVessel', navire: { id: 'esquif' }, crew: [{ role: 'mousse', count: 2 }] }]);
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, { gold: 5000, silver: 0, brass: 0 });
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().avancerLeTemps(1 * MINUTES_PER_DAY);
    expect({ paye: avant - toBrass(partyMoneyTotal(banc.getState)), recalcs: recalcs() }).toEqual({ paye: 0, recalcs: 0 });
    banc.getState().avancerLeTemps(7 * MINUTES_PER_DAY);
    jouerLEntretien();
    expect({ paye: avant - toBrass(partyMoneyTotal(banc.getState)), recalcs: recalcs() }).toEqual({ paye: 2 * 288, recalcs: 1 });
  });

  it('cadence manuelle : un choix dont la bourse ne couvre pas la solde du bloc est refusé', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] } });
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, fromBrass(3 * 288)); // trois soldes, bloc de quatre
    banc.getState().avancerLeTemps(32 * MINUTES_PER_DAY);
    expect(choixDePaieOuverts(banc.getState())).not.toContain('paie-reguliere');
    expect(choixDePaieOuverts(banc.getState())).toContain('paie-chiche');
  });
});

describe('Désertion à la relâche à terre ACCORDÉE (MDG 74 l.61-71) — seuil du palier de Moral', () => {
  const lowVessel = () => banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest({ score: 40 }), crew: [{ role: 'mousse', count: 15 }] } });

  /** Joue les dés de la relâche accordée sur `rng`. */
  const relacher = (rng: RNG) => {
    const des = desDeLaDesertion(banc.getState);
    return des ? deserter(banc.getState, banc.setState, garanti(roulerLeDeNu(des, rng).rangs, 'desertion', 'rangs')) : [];
  };

  it('bande basse (canailles, seuil 16) → désertions DÉTERMINISTES au RNG semé, des inscrits en moins + ligne visible', () => {
    lowVessel();
    const lines = relacher(makeRNG(1));
    const deserters = 15 - nombreDInscrits(banc.getState().vessel!);
    expect(deserters).toBeGreaterThan(0); // 15 inscrits × d100 ≤ 16
    const coque = coqueDuNavire();
    expect(lines).toEqual([entreeDeFait(coque, { genre: 'equipage', cible: coque.id, camp: 'groupe', raison: 'desertion', valeur: -deserters, effectif: banc.getState().party.length + 15 - deserters, nominal: 15 })]); // héros et inscrits restants, sur 15 places (MDG 54 l.21-37)
    // même graine → même compte (déterminisme)
    lowVessel();
    relacher(makeRNG(1));
    expect(nombreDInscrits(banc.getState().vessel!)).toBe(15 - deserters);
  });

  it('bande haute (excellent équipage, sans seuil au-dessus de 75) → AUCUNE désertion', () => {
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest({ score: 90 }), crew: [{ role: 'mousse', count: 15 }] } });
    const lines = relacher(makeRNG(1));
    expect(lines).toEqual([]);
    expect(nombreDInscrits(banc.getState().vessel!)).toBe(15);
  });

  it('retire le marin du d100 de désertion, sans second tirage', () => {
    lowVessel();
    banc.setState({ vessel: { ...banc.getState().vessel!,
      crew: [{ role: 'timonier', count: 1 }, { role: 'mousse', count: 1 }],
      recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
    } });
    let jets = 0;
    const rng = { int: (min: number, max: number) => {
      expect([min, max]).toEqual([1, 100]);
      return ++jets === 2 ? 1 : 100;
    } };
    relacher(rng);
    expect(jets).toBe(3);
    expect(banc.getState().vessel).toMatchObject({ crew: [{ role: 'timonier', count: 1 }],
      recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
    });
  });
});

it('une perte anonyme prend les marins à intervalle égal depuis le rang tombé, chacun une fois (MDG 77 l.11-20 ; MDG 79 l.81, l.164)', () => {
  const vessel = {
    uid: 'navire-1', vehicleId: 'barque-fluviale', jauges: moralDeTest(),
    crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
  };
  banc.setState({ vessel });
  const roles = (k: number, face: number) => postesPerdus(banc.getState(), k, face).map((p) => p.role);
  expect([1, 2, 3].map((face) => roles(1, face))).toEqual([['timonier'], ['timonier'], ['navigateur']]);
  expect([1, 2, 3].map((face) => roles(2, face))).toEqual([['timonier', 'timonier'], ['timonier', 'navigateur'], ['navigateur', 'timonier']]);
  expect([0, 1, 2, 3].map((k) => deDesPostesPerdus(banc.getState(), k)), 'rien à départager à zéro ni à tous').toEqual([undefined, { n: 1, sides: 3 }, { n: 1, sides: 3 }, undefined]);
  applyVesselCrewLoss(banc.getState, banc.setState, 2, { postes: postesPerdus(banc.getState(), 2, 2) }, 'perte');
  expect(banc.getState().vessel).toMatchObject({ crew: [{ role: 'timonier', count: 1 }], recueillisSansSolde: [] });
  banc.setState({ vessel: { ...vessel, recueillisSansSolde: [] } });
  expect(deDesPostesPerdus(banc.getState(), 1), 'un seul poste').toBeUndefined();
});
