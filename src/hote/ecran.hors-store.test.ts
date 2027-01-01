import { joue } from '../engine/effetsDActivite';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { type CielDeMer, cielPose } from '../engine/ciel';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { auStatut } from '../engine/auStatut.testkit';
import { describe, it, expect, vi } from 'vitest';
import type { Weather } from '../engine/travelStages';
import * as fiches from '../noyau/ficheDuPorteur';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { lignesDuJournal, zonesDeLEcran } from './ecran/ensemble';
import { TETE_DU_ROUND_SUIVANT } from './ecran/tour';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import {
  ACTIONS,
  apercuDuPreview,
  dayIndex,
  formatJourImperial,
  formatSpellDuration,
  formatSpellRange,
  formatSpellTarget,
  entreeDeNarration,
  type EntreeDuJournal,
  type Jeu,
  type LigneDuJournal,
} from '../noyau/index';
import { catalogueDu } from '../engine/catalogueDu';
import { jaugeDuMoral } from '../engine/crewMorale';
import { ev } from '../noyau/combatLog';
import { MINUTES_PER_DAY, toDate } from '../engine/clock';
import { turnEconomyStamp } from '../noyau/endTurnGuard';
import { choixPiegeLame } from '../noyau/combat/defense';
import { destinEnJeu } from './ecran/finDuCombat';
import { nomEnVue } from '../noyau/index';
import { finishVictory } from '../noyau/combat/finDeCombat';
import { bandRowOfStep, bandStep, choiceStep, monoStep } from '../noyau/rollSeam';
import { ACTIVITIES, flowStakeRef, offertASonEdition } from '../data';
import { estUneCle, t } from '../i18n';
import { garanti } from '../lib/garanti';
import { avecSigne } from '../lib/avecSigne';
import type { Bouton, Entite } from './elements';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from '../noyau/banc.testkit';
import { netDuTest } from '../noyau/contre-sort.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { LIVRE_DE_LA_BETE, TRAITS_DE_DRESSAGE, beteDressee } from '../noyau/betesDeFixture.testkit';
import { runFlow } from '../noyau/effets/effets';
import { testFlow } from '../noyau/monde/flow';
import { adversaireDeCourse } from '../noyau/pursuit.testkit';
import { ouvrirLaPoursuite } from '../noyau/pursuitFlow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { avanceEtapeCascade, naitreDOffice } from '../noyau/cascade.testkit';
import { auContact, combatReduit, heroDuDuel, reluDans } from '../noyau/combatDeTest.testkit';
import { setEngaged } from '../engine/engagement';
import { applyOps } from '../engine/ops';

import type { CampaignVessel } from '../noyau/etat';
import type { TravelRecapDay } from '../noyau/travelFlow';
import { resetSceneRegistry } from '../noyau/monde/registreDesScenes';
import { AUBERGE, LIVRE_DU_GENERATEUR, TAVERNE } from '../data/schemas/defs/regles/generateurDeTest.testkit';
import { emptyScene } from '../noyau/monde/scene';
import { registerScene } from '../noyau/monde/registreDesScenes';
import type { MapPlace } from '../noyau/worldMap';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/test-fixture';
import { fixtureText } from '../i18n/fixtureText';
import type { ActiveEffect, Combatant } from '../engine/types';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts, sortDeTest } from '../noyau/sortDeTest.testkit';
import { materialiserLaBarre } from '../noyau/dispositionConsole';
import { nomDe } from '../engine/nom';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { isRation } from '../engine/items/inventaire';
import { poserLEtat } from '../engine/conditions';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { resetRule, setRule } from '../engine/policy';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs/enums';
import { ouvrirDialogue } from '../noyau/dialogue';
import type { Dialogue } from '../noyau/monde/scene';
import { bancDeLInterlude } from '../noyau/interlude.testkit';
import { craftCatalog, learnableTalents, orderCatalog } from '../engine/activities';
import { argentEnMots, formatMoney, fromBrass, toBrass } from '../engine/money';
import { coutDUnJour } from '../engine/trainDeVie';
import { reglerLaPartie, retablirLaPartie } from '../noyau/reglesDeLaPartie.testkit';
import type { Choix } from './elements';
import { catalogueDeLaPartie } from './contenu';
import { redigerLEntree } from './journal';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from '../noyau/compagnies';
import { humanizeRefus } from '../noyau/codex/refus';
import { planEnMer } from '../noyau/aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { prendreLaVoie } from '../noyau/rompreLeContact.testkit';
import { lancerLAttaque } from '../noyau/attaque.testkit';

const CATALOGUE = catalogueDeLaPartie([]);

describe('le journal de l’écran (`journal.lignes`)', () => {
  it('une ligne par événement, ses sous-lignes (`detail`, sans marque au texte) à son détail, le ton dit ce qu’il pèse et pour quel camp', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const etat = partie.etat();
      const heros = etat.battle!.combatants.find((c) => c.camp === 'groupe')!;
      const ennemi = etat.battle!.combatants.find((c) => c.camp === 'ennemis')!;
      const jour = dayIndex(etat.gameTime);
      const heure = etat.gameTime;
      const combat = (kind: Extract<LigneDuJournal, { de: 'combat' }>['evenement']['kind'], text: string, actorId?: string, targetId?: string, h = heure): LigneDuJournal =>
        ({ de: 'combat', evenement: ev(kind, entreeDeNarration(fixtureText(text)), actorId, targetId), heure: h });
      const { lignes, jour: dernier } = lignesDuJournal(etat, 3, [
        { de: 'journal', entree: entreeDeNarration(fixtureText('Vous entrez.')), heure },
        combat('round', 'Round 2'),
        combat('attaque', 'Coup porté.', heros.id, ennemi.id),
        combat('detail', 'Tête, 4 Blessures'),
        combat('detail', 'Sonné'),
        combat('critique', 'Critique au bras.', ennemi.id, heros.id),
        combat('mort', 'Hors de combat.', ennemi.id),
        combat('information', ''),
      ], jour);
      expect(lignes.map(({ id, ton, texte, detail }) => ({ id, ton, texte, detail }))).toEqual([
        { id: 'journal/3', ton: 'neutre', texte: 'Vous entrez.', detail: null },
        { id: 'journal/round/4', ton: 'alerte', texte: 'Round 2', detail: null },
        { id: 'journal/5', ton: 'neutre', texte: 'Coup porté.', detail: 'Tête, 4 Blessures\nSonné' },
        { id: 'journal/8', ton: 'echec', texte: 'Critique au bras.', detail: null },
        { id: 'journal/9', ton: 'reussite', texte: 'Hors de combat.', detail: null },
      ]);
      expect(dernier, 'le jour de la dernière ligne').toBe(jour);
      expect(lignesDuJournal(etat, 0, [combat('detail', 'Seule')], jour).lignes, 'une sous-ligne sans ligne avant elle dans l’appel reste une ligne').toMatchObject([{ texte: 'Seule', detail: null }]);
      const de = (roll: number): EntreeDuJournal => ({ sorte: 'de', nom: null, roll, total: roll });
      expect(lignesDuJournal(etat, 0, [
        { de: 'journal', entree: { sorte: 'tirages', qui: fixtureText('Elsa'), entrees: [de(3), de(8)] }, heure },
        { de: 'journal', entree: { sorte: 'tirages', qui: null, entrees: [de(3)] }, heure },
      ], jour).lignes.map(({ texte, detail }) => [texte, detail]), 'les dés d’une levée sous leur ligne (MyEdO/game#7529)').toEqual([
        ['Elsa : 2 tirages de création.', 'Tirage : dé 3, soit 3.\nTirage : dé 8, soit 8.'],
        ['1 tirage de création.', 'Tirage : dé 3, soit 3.'],
      ]);
      const lendemain = heure + MINUTES_PER_DAY;
      expect(lignesDuJournal(etat, 0, [{ de: 'journal', entree: entreeDeNarration(fixtureText('Premier mot.')), heure }, { de: 'journal', entree: entreeDeNarration(fixtureText('Au matin.')), heure: lendemain }], null), 'chaque jour s’ouvre sur sa date, le premier compris').toMatchObject({
        lignes: [
          { id: `journal/jour/${jour}`, ton: 'alerte', texte: formatJourImperial(heure), apercu: { nom: toDate(heure).mois!.nom, texte: expect.stringMatching(new RegExp(`^${toDate(heure).semaine!.nom} [^\\n]+\\n\\n${toDate(heure).mois!.nom} [^\\n]+$`)) } },
          { id: 'journal/0', texte: 'Premier mot.' },
          { id: `journal/jour/${jour + 1}`, ton: 'alerte', texte: formatJourImperial(lendemain) },
          { id: 'journal/1', texte: 'Au matin.' },
        ],
        jour: jour + 1,
      });
      expect(lignesDuJournal(etat, 0, [{ de: 'journal', entree: { ...entreeDeNarration(fixtureText('Au loin.')), ailleurs: true }, heure: lendemain }], jour), 'ce qui arrive loin du groupe n’ouvre ni ligne ni jour (MyEdO/game#7574)').toEqual({ lignes: [], jour });
    } finally {
      partie.fermer();
    }
  });
});

describe('la pastille d’une offre par candidat (`combat.offres`)', () => {
  it('le catalogue nomme court chaque action qui s’offre par candidat (`ecran.offre.<id>`)', () => {
    const parCandidat = ACTIONS.filter((a) => a.candidates).map((a) => a.id);
    expect(parCandidat, 'des actions s’offrent par candidat').toContain('incantation');
    expect(parCandidat.filter((id) => !estUneCle(`ecran.offre.${id}`))).toEqual([]);
  });
});

describe('les modificateurs de visibilité dans l’écran de jet (MDG 63 l.74-83)', () => {
  const brouillard = { type: 'puce', libelle: 'Brouillard', valeur: '−2 DR' };
  const vessel = (): CampaignVessel => ({
    uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(),
    meteosImposees: [{ label: 'Brouillard', jusqua: 30 * MINUTES_PER_DAY, meteo: { visibilite: { id: 'brouillard' } } }],
  });
  const zones = (etat: Jeu) => zonesDeLEcran(
    etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [],
  );

  it('l’Orientation joue deux rangées et montre une seule puce de DR pour tout l’équipage', () => {
    const banc = ouvrirLeBanc();
    const [navigateur, vigie] = tousLesHerosDeScenario(idsDeTest);
    banc.setState({
      party: [{ ...navigateur, shipRole: 'navigateur' }, { ...vigie, shipRole: 'vigie' }],
      scene: emptyScene('port-a', 2, 2), ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), gameTime: 8 * 60, vessel: vessel(),
      worldMap: {
        id: 'mer', label: 'Mer des Griffes',
        places: [
          { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
          { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
        ],
        routes: [{ id: 'vers-b', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
      },
    });
    banc.getState().ensemencerLeTirage(1);
    banc.getState().partirEnVoyage('vers-b', 'mer', { cadence: 'jourParJour' });
    const etape = () => {
      const c = banc.getState().pendingCascade;
      return c?.participants[c.cursor];
    };
    for (let i = 0; i < 30 && etape() && etape()?.kind !== 'equipage-orientation'; i++) avanceEtapeCascade(banc.getState);
    const orientation = etape();
    expect(orientation?.kind).toBe('equipage-orientation');
    expect(orientation?.participants).toHaveLength(2);
    const ecran = zones(banc.getState());
    expect(ecran['fenetre.corps'].filter((e) => e.type === 'puce' && e.libelle === 'Brouillard')).toEqual([expect.objectContaining(brouillard)]);
    const jets = ecran['fenetre.corps'].filter((e) => e.type === 'jet');
    expect(jets).toHaveLength(2);
    for (const part of orientation!.participants!) {
      const jet = jets.find((j) => j.combattant === part.id)!;
      expect(jet.cible).toBe(`≤ ${part.target}`);
      expect(jet.modificateurs.map(m => m.libelle)).toEqual((part.mods ?? []).map(m => m.label));
      expect(jet.modificateurs.some(m => m.libelle === 'Brouillard')).toBe(false);
    }
  });

  it('le tir à 12 m dans le brouillard montre la puce avant et après le jet avec la même cible', () => {
    const banc = ouvrirLeBanc();
    const jouer = banc.getState;
    banc.setState({ party: [heroDuDuel()] });
    jouer().lancerLaScene({ ...testScene(), metresPerTile: 2 });
    banc.setState({ gameTime: 8 * 60, vessel: vessel() });
    const plan = planEnMer(jouer, 'vers-b', lieuDeTest('A'), lieuDeTest('B'), { id: 'mer', km: 550, seaHeading: 'est' })!;
    banc.setState({ travelPlan: { ...plan, diseasesAtStart: [], interrupted: true } });
    jouer().lancerLeCombat('enc-mutants');
    jouer().fenetreValider('debutDuRound');
    banc.abandonner();
    const { H, E, patch } = auContact(jouer());
    H.weapons = [{ label: 'Projectile de test', type: 'distance', damage: { plusBF: false, flat: 3 }, range: 20, qualities: [] }];
    E.pos = { x: 16, y: 10 };
    banc.setState(patch);
    expect(jouer().travelPlan?.sea?.weather?.visibilite).toBe('brouillard');
    jouer().cliquerLaCase(E.pos, E.id, { confirm: true });
    const jet = () => zones(jouer())['fenetre.corps'].filter((e) => e.type === 'jet').find((e) => e.id === 'jet');
    const avant = jet();
    expect(avant).toMatchObject({ resultat: null, modificateurs: expect.arrayContaining([expect.objectContaining(brouillard)]) });
    lancerLAttaque(jouer());
    expect(jet()).toMatchObject({ cible: avant?.cible, resultat: expect.any(String), modificateurs: expect.arrayContaining([expect.objectContaining(brouillard)]) });
  });
});

describe('la fenêtre de jet nomme les choses du catalogue par leur aperçu (MyEdO/game#7066)', () => {
  it('le Test d’attaque porte l’aperçu de sa Compétence, et le modificateur d’une qualité celui de la qualité', () => {
    const banc = ouvrirLeBanc();
    const jouer = banc.getState;
    banc.setState({ party: [heroDuDuel()] });
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    jouer().fenetreValider('debutDuRound');
    banc.abandonner();
    const { H, E, patch } = auContact(jouer());
    H.weapons = [{ label: 'Épée précise', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'precise' }] }];
    banc.setState(patch);
    jouer().cliquerLaCase(E.pos!, E.id, { confirm: true });
    const ecran = zonesDeLEcran(jouer(), projeter(jouer(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(jouer()), null, null, []);
    const jet = ecran['fenetre.corps'].find((e) => e.type === 'jet' && e.id === 'jet');
    expect(jet?.type === 'jet' && jet.apercu).toMatchObject({ nom: jet?.type === 'jet' ? jet.libelle : '', nature: expect.any(String), texte: expect.any(String), pied: expect.stringMatching(/ p\.\d+$/) });
    const precise = jet?.type === 'jet' ? jet.modificateurs.find((m) => m.libelle === 'Précise') : undefined;
    expect(precise?.apercu).toMatchObject({ nom: 'Précise', texte: expect.any(String), pied: expect.stringMatching(/ p\.\d+$/) });
  });
});

describe('la puce du Soutien nomme ceux qui aident (LDB 12 l.187-200 ; DSLF 126 l.61)', () => {
  it('une bête de chasse, par son nom', () => {
    const CHASSE = 'chasse-de-fixture';
    const banc = ouvrirLeBanc({ catalogue: catalogueAvec({
      ...LIVRE_DE_LA_BETE, 'traits.json': TRAITS_DE_DRESSAGE,
      'activities.json': [{ id: CHASSE, type: 'activities', label: 'Chasse de fixture', icon: 'action/tirer', contexts: ['voyage'], fourrage: 'chasse', test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'intermediaire' }, source: { book: 'livre-de-base', page: 1 } }],
    } as never), etat: { party: [combattantDeTest({ id: 'h1', label: 'Hilda', camp: 'groupe' })] } });
    banc.actions.ajouterLaPossession(beteDressee('h1', 'Rex'));
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'survie-en-exterieur' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW), undefined,
      { heroId: 'h1', activiteDuTest: { id: CHASSE, milieux: [] } });
    const etat = banc.getState();
    const ecran = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
    const jets = [...ecran['fenetre.corps'], ...ecran['groupe.heros'].flatMap((h) => h.elements)].filter((e) => e.type === 'jet');
    expect(jets.flatMap((j) => j.modificateurs.map((m) => [m.libelle, m.valeur]))).toEqual([[expect.stringMatching(/ \(Rex\)$/), '+10']]);
  });
});

describe('la fenêtre du Destin (`fenetre.corps`, `fenetre.gestes`)', () => {
  it('ce qui emporte le héros et ses Points de Destin ; le coup ne s’évite que s’il porte', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const heros = partie.etat().battle!.combatants.find((c) => c.camp === 'groupe')!;
      const ecran = (source: Exclude<NonNullable<Jeu['pendingFateSave']>['source'], 'avantLesDegats'>) => {
        const pendingFateSave: NonNullable<Jeu['pendingFateSave']> = source === 'hit'
          ? { heroId: heros.id, source, cause: { genre: 'coup' }, avantLeCoup: structuredClone(heros) }
          : source === 'immediate'
            ? { heroId: heros.id, source, cause: { genre: 'hemorragie' } }
            : { heroId: heros.id, source, cause: { genre: 'agonie' } };
        const etat: Jeu = { ...partie.etat(), pendingFateSave };
        const fenetre = fenetreADessiner(etat);
        return zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre, null, null, []);
      };
      const lent = ecran('slow');
      expect(lent['fenetre.corps'], 'l’enjeu en alerte, puis les Points de Destin du héros').toMatchObject([{ id: 'destin/enjeu', ton: 'alerte' }, { id: 'destin/points', valeur: String(heros.fate ?? 0) }]);
      const issues = (zones: ReturnType<typeof ecran>) => zones['fenetre.gestes'].flatMap((g) => ('valeurs' in g ? g.valeurs.map((v) => ('args' in v.jeu ? v.jeu.args : null)) : []));
      expect(lent['fenetre.gestes'].map((g) => g.id), 'un seul choix, qui clôt la fenêtre').toEqual(['fenetreChoisir@destin#issue']);
      expect(issues(lent), 'une mort lente ne s’évite pas : survivre ou l’accepter (LDB 17 l.31)').toEqual([['destin', 'issue', 'survivre'], ['destin', 'issue', 'accepter']]);
      expect(issues(ecran('immediate'))).toEqual(issues(lent));
      expect(issues(ecran('hit')), 'un coup qui porte s’évite aussi (LDB 17 l.32)').toEqual([['destin', 'issue', 'eviter'], ['destin', 'issue', 'survivre'], ['destin', 'issue', 'accepter']]);
    } finally {
      partie.fermer();
    }
  });

  it('avant les Dégâts, la fenêtre dit qui touche le héros et ce qu’il lui reste de Blessures (MyEdO/game#7976)', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const { combatants } = partie.etat().battle!;
      const [cible, assaillant] = (['heros', 'pnj'] as const).map((k) => combatants.find((c) => (c.camp === 'groupe') === (k === 'heros'))!);
      const etat = { ...partie.etat(), pendingFateSave: { heroId: cible.id, source: 'avantLesDegats', touche: { mode: 'melee' }, cause: { genre: 'coup', assaillantId: assaillant.id } } } as unknown as Jeu;
      expect(destinEnJeu(etat, 'destin')).toMatchObject([
        { id: 'destin/enjeu', texte: t('ecran.destin.avantLesDegats.melee', { assaillant: garanti(nomEnVue(etat, assaillant.id), assaillant.id, 'nom'), cible: garanti(nomEnVue(etat, cible.id), cible.id, 'nom') }) },
        { id: 'destin/blessures', valeur: `${cible.wounds.current} / ${cible.wounds.max}` },
        { id: 'destin/points', valeur: String(cible.fate ?? 0) },
      ]);
    } finally {
      partie.fermer();
    }
  });
});

describe('la fenêtre de la victoire (`fenetre.corps`, `fenetre.gestes`)', () => {
  it.each([['jamais vu', false], ['vu, puis perdu de vue', true]] as const)('un Griffon %s : le bilan du combat au journal le nomme comme le groupe l’a connu (MyEdO/game#7558)', (_cas, vu) => {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(CATALOGUE.find((s) => s.id === 'melee-dans-le-noir')!, idsDeTest, banc.getState().catalogue));
    const battle = banc.getState().battle!;
    const cache = battle.combatants.find((c) => c.camp === 'ennemis')!;
    const claire = battle.combatants.find((c) => c.camp !== 'ennemis')!;
    const mis = (pos: Combatant['pos']) => {
      const griffon = combattantDeTest({ id: 'griffon-de-test', label: 'Griffon', camp: 'ennemis', creatureId: 'griffon', pos: { ...pos! } });
      banc.setState({ battle: { ...battle, combatants: [...battle.combatants.filter((c) => c.camp !== 'ennemis'), griffon] } });
    };
    if (vu) mis(claire.pos);
    mis(cache.pos);
    finishVictory(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(banc.getState().journal.flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'combat' && e.jalon.moment === 'bilan' ? [e.jalon.adversaires] : [])))
      .toEqual([[{ nom: vu ? 'Griffon' : t('vision.horsDeVue'), nombre: 1 }]]);
  });

  it('des vaincus d’une même fiche aux noms différents se comptent sous le nom de leur fiche (MyEdO/game#7945)', () => {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(CATALOGUE.find((s) => s.id === 'melee-dans-le-noir')!, idsDeTest, banc.getState().catalogue));
    const battle = banc.getState().battle!;
    const allies = battle.combatants.filter((c) => c.camp !== 'ennemis');
    const vaincu = (label: string) => combattantDeTest({ id: label, label, camp: 'ennemis', creatureId: 'griffon', pos: { ...allies[0].pos! }, dead: true });
    banc.setState({ battle: { ...battle, combatants: [...allies, vaincu('Serre'), vaincu('Bec')] } });
    finishVictory(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(banc.getState().pendingVictory!.defeated).toEqual([{ nom: 'Griffon', count: 2, creatureId: 'griffon', enVue: true }]);
  });

  it.each([['hors de vue', false], ['en vue', true]] as const)('un Griffon vaincu %s : la ligne et la valeur de « Dépecer » le nomment comme la vue (#4017)', (_cas, enVue) => {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(CATALOGUE.find((s) => s.id === 'melee-dans-le-noir')!, idsDeTest, banc.getState().catalogue));
    const battle = banc.getState().battle!;
    const pres = battle.combatants.find((c) => (enVue ? c.camp !== 'ennemis' : c.camp === 'ennemis'))!;
    const griffon = combattantDeTest({ id: 'griffon-de-test', label: 'Griffon', camp: 'ennemis', creatureId: 'griffon', pos: { ...pres.pos! } });
    banc.setState({ battle: { ...battle, combatants: [...battle.combatants, griffon].map((c) => (c.camp === 'ennemis' ? { ...c, wounds: { ...c.wounds, current: 0 }, dead: true } : c)) } });
    finishVictory(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const etat = banc.getState() as unknown as Jeu;
    const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
    const nom = enVue ? 'Griffon' : t('vision.horsDeVue');
    expect(etat.pendingVictory!.defeated.find((d) => d.creatureId === 'griffon'), 'témoin : le Griffon est vaincu, sous la vue de sa case').toMatchObject({ nom, enVue });
    const depecer = zones['fenetre.reglages'].find((g) => g.id === 'fenetreChoisir@victoire#depecer');
    expect(depecer?.type === 'choix' ? depecer.valeurs.map((v) => v.libelle) : [], 'la valeur de « Dépecer » porte le nom de la ligne').toEqual([nom]);
    expect(JSON.stringify(zones).includes('Griffon'), 'le nom du Griffon ne sort que s’il est en vue').toBe(enVue);
    expect(JSON.stringify(zones).includes('Gobelin'), 'les gobelins, hors de vue, ne sont pas nommés').toBe(false);
  });

  it('le récit de la victoire (`recitDeLaFenetre`) : la suite de son titre, ses pertes, puis ses vaincus ; aucun dépeçage sans créature à dépecer', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const [a, b] = partie.etat().party;
      const etat: Jeu = { ...partie.etat(), battle: { ...partie.etat().battle!, pertes: { groupe: [{ heroId: a.id, pertes: [{ genre: 'mort' }] }] } }, pendingVictory: { xp: { [a.id]: 30, [b.id]: 45 }, gold: { gold: 0, silver: 5, brass: 0 }, defeated: [{ nom: fixtureText('Gobelin'), count: 2, enVue: true }, { nom: fixtureText('Chef'), count: 1, enVue: true }], destinataires: {} } };
      const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
      expect(zones['fenetre.corps'], 'la suite du titre, les pertes, puis les vaincus').toMatchObject([
        { id: 'suite/0', texte: '45 PX pour 1 membre' }, { id: 'suite/1', texte: '30 PX pour 1 membre' }, { id: 'suite/2', texte: '5/– répartis entre les bourses' },
        { id: `perte/${a.id}`, nom: nomDe(a), elements: [{ id: 'mort/0', texte: t('ecran.issue.mort') }] },
        { id: 'vaincu/0', texte: 'Gobelin ×2' }, { id: 'vaincu/1', texte: 'Chef' },
      ]);
      expect(zones['fenetre.corps']).toHaveLength(6);
      const dessines = (z: typeof zones) => [...z['fenetre.gestes'], ...z['fenetre.reglages']].map((g) => g.id);
      expect(dessines(zones), 'un choix sans valeur ne se dessine pas').not.toContain('fenetreChoisir@victoire#depecer');
      const aDepecer: Jeu = { ...etat, pendingVictory: { ...etat.pendingVictory!, defeated: [{ nom: fixtureText('Griffon'), count: 1, creatureId: 'griffon', enVue: true }] } };
      const temoin = zonesDeLEcran(aDepecer, projeter(aDepecer, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(aDepecer), null, null, []);
      expect(temoin['fenetre.reglages'].map((g) => g.id), 'témoin : une créature à dépecer se dessine en réglage de la fenêtre').toContain('fenetreChoisir@victoire#depecer');
    } finally {
      partie.fermer();
    }
  });
});

describe('le panneau du combat (`combat.avis`)', () => {
  it('la fin du tour armée par un premier geste qui laisse l’Action intacte se lit, et rien avant', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const b = partie.etat().battle!;
      const avis = (battle: typeof b) => {
        const etat: Jeu = { ...partie.etat(), pendingRoundStart: null, battle };
        expect(fenetreADessiner(etat), 'témoin : aucune fenêtre ne tient la main').toBeNull();
        return zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), null, null, null, [])['combat.avis'];
      };
      expect(avis(b).map((l) => l.id)).not.toContain('finDeTourArmee');
      expect(avis({ ...b, endTurnArmed: turnEconomyStamp(b) }), 'le second geste finit le tour : l’écran le dit').toContainEqual(expect.objectContaining({ id: 'finDeTourArmee', ton: 'alerte', texte: t('ecran.finDeTourArmee') }));
    } finally {
      partie.fermer();
    }
  });
});

describe('le début du Round (`fenetre.gestes`)', () => {
  it('seul ou en réseau, un geste le valide (le quorum lance) ; sans tireur, aucune visée de Tir rapide', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const debut = partie.etat();
      const zones = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
      const dessines = (etat: Jeu) => { const z = zones(etat); return { gestes: z['fenetre.gestes'].map((g) => g.id), reglages: z['fenetre.reglages'].map((g) => g.id) }; };
      expect(debut.pendingRoundStart, 'le combat du dôme s’ouvre sur la pause de Round').not.toBeNull();
      const seul = { gestes: ['fenetreValider@debutDuRound'], reglages: ['fenetreChoisir@debutDuRound#promouvoir'] };
      expect(dessines(debut), 'seul : qui agit en premier, en réglage, et le lancer').toEqual(seul);
      expect(dessines({ ...debut, net: { ...debut.net, mode: 'hote' } }), 'en réseau : le même geste, qui marque le siège prêt').toEqual(seul);
    } finally {
      partie.fermer();
    }
  });
});

describe('l’ordre du tour (`combat.ordre`)', () => {
  it('le héros qui agit en premier ce Round reprend au Round suivant sa place de l’ordre canonique', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const debut = partie.etat().battle!;
      const base = debut.baseOrder ?? debut.order;
      const promu = [...base].reverse().find((id) => debut.combatants.find((c) => c.id === id)?.camp === 'groupe')!;
      expect(base.indexOf(promu), 'témoin : le héros promu n’ouvre pas l’ordre canonique').toBeGreaterThan(0);
      partie.envoyer({ type: 'fenetreChoisir', args: ['debutDuRound', 'promouvoir', promu] });
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const etat = partie.etat();
      expect(etat.battle!.order[0], 'témoin : il ouvre le Round courant').toBe(promu);
      const colonne = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), null, null, null, [])['combat.ordre'];
      const enVue = new Set(colonne.flatMap((r) => (r.id.startsWith('ordre/') ? [r.id.slice('ordre/'.length)] : [])));
      expect(enVue.size, 'témoin : plus de combattants en vue que la tête du round suivant n’en montre').toBeGreaterThan(TETE_DU_ROUND_SUIVANT);
      expect(colonne.filter((r) => r.id.startsWith('suite/')).map((r) => r.id).reverse(), 'la tête du round suivant, de bas en haut : l’ordre canonique')
        .toEqual(base.filter((id) => enVue.has(id)).slice(0, TETE_DU_ROUND_SUIVANT).map((id) => `suite/${id}`));
      expect(colonne.find((r) => r.id === 'round'), 'sous lui, le round qui commence').toMatchObject({ type: 'ligne', texte: t('ecran.round', { round: etat.battle!.round + 1 }) });
    } finally {
      partie.fermer();
    }
  });
});

describe('ce que l’étape de la cascade annonce (`fenetre.corps`)', () => {
  it('un seul enjeu de flux pour le choix ou la bande, sans dévoiler un porteur ou un jet caché', () => {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(CATALOGUE.find((s) => s.id === 'melee-dans-le-noir')!, idsDeTest, banc.getState().catalogue));
    const { battle, catalogue } = banc.getState();
    const heros = battle!.combatants.find((c) => c.camp === 'groupe')!;
    const cache = battle!.combatants.find((c) => c.camp === 'ennemis')!;
    const enjeu = (etape: NonNullable<Jeu['pendingCascade']>['participants'][number], masquer = false) => {
      const etat: Jeu = { ...banc.getState(), pendingCascade: { title: fixtureText('Chute'), icon: 'objet/arme', purpose: 'test', cursor: 0, participants: [etape], seq: 1 } };
      const projection = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
      if (masquer) projection.jets[0].lignes[0].etat = 'masque';
      const corps = zonesDeLEcran(etat, projection, fenetreADessiner(etat), null, null, [])['fenetre.corps'];
      return corps.filter((e) => e.id.endsWith('/enjeu')).map((e) => 'texte' in e && e.texte);
    };
    const choix = choiceStep({
      id: 'choix', kind: 'choixDeFlux', label: fixtureText('Chute'), actorId: heros.id,
      options: [{ key: 'sauter', label: fixtureText('Sauter') }, { key: 'tenter', label: fixtureText('Tenter') }],
    })!;
    const declaration = { ...choix, stake: flowStakeRef('chute-choix', { values: { metres: 4 } }) };
    expect(enjeu(declaration)).toEqual([expect.stringContaining('chute pleine de 4 m')]);
    expect(enjeu({ ...declaration, actorId: cache.id })).toEqual([]);
    expect(enjeu({ ...declaration, kind: 'fleuveChoixDObstacle' })).toEqual([expect.stringContaining('chute pleine de 4 m')]);
    const stake = flowStakeRef('chute-test', { values: { metres: 4 } });
    const rang = (actor: typeof heros) => bandRowOfStep(monoStep({
      id: actor.id, kind: 'protection', label: fixtureText('Test'), actor, difficulty: 'intermediaire', stake,
      ligne: { test: { characteristic: 'agilite' } },
    }, catalogue)!);
    const spec = { id: 'bande', kind: 'testDeChacun', label: fixtureText('Chute'), stake } as const;
    const bande = bandStep(spec, [rang(heros)])!;
    expect(enjeu(bande)).toEqual([expect.stringContaining('Chute de 4 m')]);
    expect(enjeu(bande, true)).toEqual([]);
    const poste = { ...rang(heros), meta: { activityId: 'plein-air' } };
    expect(enjeu(bandStep(spec, [poste])!), 'les issues du poste sont déjà détaillées').toEqual([]);
    expect(enjeu(bandStep(spec, [rang(heros), rang(cache)])!)).toEqual([]);
  });

  it('le choix d’une parade Piège-lame dit le Critique en parade, lame à portée, avant qu’on tranche', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const combattants = partie.etat().battle!.combatants;
      const heros = combattants.find((c) => c.camp === 'groupe')!;
      const ennemi = combattants.find((c) => c.camp === 'ennemis')!;
      const lame = ennemi.weapons[0];
      const parade = heros.weapons[0];
      const etape = choiceStep(choixPiegeLame({ defenderId: heros.id, attackerId: ennemi.id, weapon: lame, parryWeaponUid: parade.uid!, defSL: 2, roll: 34 }, heros, ennemi, parade, 'opposeDeForce', false))!;
      const etat: Jeu = { ...partie.etat(), pendingCascade: { title: t('step.paradePiegerLame'), icon: 'objet/arme', purpose: 'combat', cursor: 0, participants: [etape], seq: 1 } };
      const corps = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];
      expect(corps.filter((e) => e.id.startsWith('issue/')).map((e) => 'texte' in e && e.texte), 'son geste, tel que le flux l’écrit').toEqual(etape.outcome!.map((l) => redigerLEntree(l.entree)));
    } finally {
      partie.fermer();
    }
  });
});

describe('la carte d’un héros lit l’en-tête de sa fiche, pas la fiche (#3975)', () => {
  it('dessiner l’écran sans fiche ouverte ne calcule aucune fiche', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'porte-close', { graine: 7 }), () => {});
    try {
      const etat = partie.etat();
      const ns = fiches as unknown as Record<string, unknown>;
      const appels: string[] = [];
      for (const nom of ['ficheDuPorteur', 'ficheDuCombattant']) {
        const vrai = ns[nom] as (...a: unknown[]) => unknown;
        vi.spyOn(ns, nom, 'get').mockReturnValue((...a: unknown[]) => {
          appels.push(nom);
          return vrai(...a);
        });
      }
      const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
      expect(zones['groupe.heros'].length, 'aucune carte de héros dessinée').toBeGreaterThan(0);
      expect(appels).toEqual([]);
    } finally {
      partie.fermer();
    }
  });
});

describe('l’établissement fermé à l’écran du lieu (`fenetre.corps`, #4277 B3)', () => {
  it('il reste dessiné, chacun de ses boutons fermé par la raison de l’auteur', () => {
    resetSceneRegistry();
    const banc = ouvrirLeBanc();
    const place = emptyScene('place', 6, 6);
    place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    banc.getState().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
    banc.getState().chargerLeProjet({ scenes: [place], entryId: 'place', projet: null, worldMap: {
      id: 'carte', label: 'Carte', routes: [],
      places: [{ id: lieuDeTest('bourg'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [
        { id: etablissementDeTest('club'), kind: { id: 'auberge' }, label: 'Le Club', when: { kind: 'flag', expr: 'membre' }, refus: { texte: 'Réservé aux membres.' } },
      ] }],
    } });
    banc.getState().ouvrirLeLieu();
    const etat = banc.getState();
    const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
    const club = zones['fenetre.corps'].find((e) => e.id === 'service/club') as Entite;
    expect(club.elements.filter((e): e is Bouton => e.type === 'bouton').map((b) => [b.id, b.refus])).toEqual([
      ['dormir', 'Réservé aux membres.'], ['informations', 'Réservé aux membres.'],
    ]);
  });
});

it('l’établissement tiré montre les rangées vues de son tirage, et elles seules (MyEdO/game#7489)', () => {
  const banc = ouvrirLeBanc({ catalogue: catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'generateurs.json': [TAVERNE] }) });
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  const tirage = { generateur: { id: TAVERNE.id }, des: { situation: 1, rang: 1, nom: 3, cuisine: 1, plat: 1, lit: 3 } };
  banc.getState().chargerLeProjet({ scenes: [place], entryId: 'place', projet: null, worldMap: {
    id: 'carte', label: 'Carte', routes: [],
    places: [{ id: lieuDeTest('bourg'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [
      { id: etablissementDeTest('cerf'), kind: { id: AUBERGE }, offres: [TAVERNE.sortie.offres[0]], tirage },
    ] }],
  } });
  banc.getState().ouvrirLeLieu();
  const etat = banc.getState();
  const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
  const cerf = zones['fenetre.corps'].find((e) => e.id === 'service/cerf') as Entite;
  expect(cerf.elements.filter((e) => e.type === 'puce')).toEqual([expect.objectContaining({ id: 'vue/cuisine', libelle: 'Cuisine', valeur: 'Rangée 0' })]);
});

it('un établissement à Échelon et à scène, sans offre, montre l’accueil de chaque héros touché, son écart et sa source au survol (GMB 33 l.19-43)', () => {
  const banc = ouvrirLeBanc();
  const place = { ...emptyScene('place', 6, 6), entities: [{ id: 'hs', kind: 'heroStart' as const, pos: { x: 0, y: 0 } }] };
  const { career, careerLevel } = auStatut({ tier: 'or', standing: 1 }, banc.getState().catalogue);
  const salon = { ...emptyScene('salon', 6, 6), entities: [...place.entities, { id: 'dame', kind: 'personnage' as const, creature: { id: 'humain' }, carrieres: { [career!]: careerLevel! }, pos: { x: 2, y: 2 } }] };
  banc.getState().fixerLeGroupe([{ ...auStatut({ tier: 'bronze', standing: 1 }, banc.getState().catalogue), id: 'gueux', label: 'Le gueux' }]);
  banc.getState().chargerLeProjet({ scenes: [place, salon] as never, entryId: 'place', projet: null, worldMap: {
    id: 'carte', label: 'Carte', routes: [],
    places: [{ id: lieuDeTest('bourg'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [
      { id: etablissementDeTest('salon'), kind: { id: 'demeure' }, scene: { id: 'salon' }, echelon: 'or', savoirVivre: 'nobles' },
    ] }],
  } });
  banc.getState().ouvrirLeLieu();
  const etat = banc.getState();
  const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
  const service = zones['fenetre.corps'].find((e) => e.id === 'service/salon') as Entite;
  expect(service.elements.filter((e) => e.type === 'puce')).toEqual([expect.objectContaining({ id: 'accueil/gueux', libelle: 'Le gueux', valeur: 'Haine', detail: expect.stringMatching(/^3 crans d’écart · sans .+ · .+/) })]);
});

describe('le récit du voyage à l’écran (`Projection.recit`, #4574)', () => {
  const corpsDuRecit = (travelRecap: Jeu['travelRecap'], structure?: 'palissade-de-pieux' | 'mur-en-pierre', net = ouvrirLeBanc().getState().net, destination: Pick<MapPlace, 'enceinte' | 'assaut'> = {}) => {
    const banc = ouvrirLeBanc();
    const scene = emptyScene('bourg', 2, 2);
    if (structure) scene.walls = [{ x: 0, y: 0, side: 'E', structure }];
    if (destination.assaut) registerScene({ ...emptyScene(destination.assaut.id, 2, 2), walls: [{ x: 0, y: 0, side: 'E', structure: 'palissade-de-pieux' }] });
    banc.setState({
      scene, mode: 'exploration', battle: null, travelRecap, net,
      worldMap: {
        id: 'carte', label: 'Carte',
        places: [
          { id: lieuDeTest('pa'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'bourg' } },
          { id: lieuDeTest('pb'), label: 'Bourg B', pos: { x: 10, y: 0 }, scene: { id: 'bourg' }, ...destination },
        ],
        routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 30, modes: ['pied'], ...(travelRecap?.mode === 'mer' ? { voie: { id: 'maritime' as const } } : {}) }],
      },
    });
    const etat = banc.getState();
    return zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];
  };
  const recit = (travelRecap: Jeu['travelRecap'], net?: Jeu['net']) => {
    return corpsDuRecit(travelRecap, undefined, net).filter((e) => e.id.startsWith('recit/')).map((e) => e.type === 'entite'
      ? [e.id, e.nom, e.elements.map((l) => (l.type === 'ligne' ? [l.texte, l.ton] : l.type))]
      : [e.id, ...(e.type === 'ligne' ? [e.texte, e.ton] : [e.type])]);
  };
  const base = { depart: lieuDeTest('pa'), arrivee: lieuDeTest('pb'), route: 'r1', mode: 'pied' } as const;
  const jour = { kmFrom: 0, kmTo: 11.7, hours: 5.6, lines: [{ entree: { sorte: 'mefiance' as const, marchand: fixtureText('Rolf') } }, { entree: entreeDeNarration(fixtureText('La route est calme.')) }] };

  it('l’événement du jour arrivé conserve son texte, son ton et le tirage modifié', () => {
    const cat = ouvrirLeBanc().getState().catalogue;
    const table = cat['tables.json']!.filter((d) => d.kind === 'tiree').find((d) => d.nature === 'rencontre')!;
    const event = { source: { table: table.id, id: table.entries[0].id! }, title: 'Une rencontre', text: 'Des pas dans la brume.', jet: { naturel: 3, effectif: 4 }, tone: 'echec' as const };
    const lignes = recit({ ...base, status: 'arrived', km: 30, kmDone: 30, days: [{ ...jour, lines: [], events: [event] }] });
    expect(lignes).toContainEqual(['recit/jour/0', expect.any(String), [[expect.stringMatching(/^Une rencontre .*3 → 4$/), 'echec'], [event.text, 'neutre']]]);
  });

  it('une ligne du jour réservée à un siège ne se lit qu’à lui', () => {
    const secrete = { entree: { ...entreeDeNarration(fixtureText('Un secret.')), auSiegeDe: 'mage' } };
    const lues = [0, 1].map((siege) => JSON.stringify(recit({ ...base, status: 'interrupted', km: 12, kmDone: 11.7, days: [{ ...jour, lines: [...jour.lines, secrete] }] }, netDuTest('hote', siege, 'mage'))));
    expect(lues.map((l) => [l.includes('La route est calme.'), l.includes('Un secret.')])).toEqual([[true, false], [true, true]]);
  });

  it('le vent, la dérive, l’échouage et le barreur absent au fleuve se disent par le chrome du jour', () => {
    const river = { vent: { force: 'fort', direction: 'cote' as const }, pourcentageDuVent: 20, derive: true, echoue: true as const, sansBarreur: true as const, sansReparateur: true as const };
    const lignes = recit({ ...base, status: 'interrupted', km: 30, kmDone: 12, days: [{ ...jour, river, lines: [] }] });
    expect(lignes).toContainEqual(['recit/jour/0', expect.any(String), [
      [expect.stringContaining(t('fleuve.ventDeCote')), 'neutre'], [t('ecran.voyage.effetDuVent', { effet: '+20' }), 'neutre'],
      [t('fleuve.modificateurDeDerive'), 'alerte'], [t('recap.fleuve.echoue'), 'alerte'], [t('fleuve.sansBarreur'), 'alerte'], [humanizeRefus({ motif: 'sansReparateur' }), 'alerte'],
    ]]);
  });

  const air = (): NonNullable<TravelRecapDay['air']> => ({
    tranches: [
      { debut: 360, minutes: 360, vent: { force: 'fort', direction: 'arriere' }, propulsion: 'turbine-aeronautique' as never, km: 86.4 },
      { debut: 720, minutes: 390, vent: { force: 'tres-fort', direction: 'contraire' }, propulsion: 'ailettes' as never, km: -20, tempete: 'fuir' },
      { debut: 1110, minutes: 330, vent: { force: 'tres-fort', direction: 'cote' }, propulsion: 'ailettes' as never, km: 0, tempete: 'tenir' },
      { debut: 1440, minutes: 360, vent: { force: 'modere', direction: 'cote' }, km: 0 },
    ],
    carburant: { cargaison: 'charbon' as never, brule: 10, reste: 25 }, altitude: 100,
  });
  const deLAir = [
    [expect.stringMatching(/^06:00 · .*vent arrière/), 'neutre'], ['Turbines à vapeur : 86 km en 6 h.', 'neutre'],
    [expect.stringMatching(/^12:00 · .*vent contraire/), 'neutre'], ['Ailettes et ailerons : 20 km perdus en 6 h 30 min.', 'alerte'], [t('recap.air.tempete.fuir'), 'alerte'],
    [expect.stringMatching(/^18:30 · .*vent de côté/), 'neutre'], ['Ailettes et ailerons : 0 km en 5 h 30 min.', 'neutre'], [t('recap.air.tempete.tenir'), 'alerte'],
    [expect.stringMatching(/^00:00 · .*vent de côté/), 'neutre'], ['Au sol pendant 6 h.', 'neutre'],
    ['Charbon : 10 Enc brûlés, 25 Enc en cale.', 'neutre'], ['Altitude : 100 pieds.', 'neutre'],
  ];

  it('le jour de vol dit chaque tranche, son vent, sa tempête, le carburant et l’altitude, à l’arrivée aussi (EER 014 l.7-45)', () => {
    expect(recit({ ...base, status: 'arrived', km: 66, kmDone: 66, days: [{ ...jour, air: air(), lines: [] }] }).slice(-1)).toEqual([['recit/jour/0', expect.any(String), deLAir]]);
    const [, , pose] = recit({ ...base, status: 'arrived', km: 66, kmDone: 66, days: [{ ...jour, air: { tranches: [], altitude: 0 }, lines: [] }] }).find(([id]) => id === 'recit/jour/0')!;
    expect(pose).toEqual([['L’appareil est posé.', 'neutre']]);
  });

  it('en vol, l’écran montre la dernière tranche close, un paysage sans attelage ni bateau, et la route à sa voie ; la nuit à bord se dessine', () => {
    const banc = ouvrirLeBanc();
    const catalogue = banc.getState().catalogue;
    const aeronef = catalogue['vehicles.json']!.find((v) => v.voies[0].voie.id === 'aerien')!.id;
    banc.setState({
      party: [combattantDeTest({ id: 'pilote', camp: 'groupe' })], scene: emptyScene('bourg', 2, 2), mode: 'exploration', battle: null,
      worldMap: {
        id: 'carte', label: 'Carte',
        places: [
          { id: lieuDeTest('pa'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'bourg' } },
          { id: lieuDeTest('pb'), label: 'Bourg B', pos: { x: 10, y: 0 }, scene: { id: 'bourg' } },
        ],
        routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 300, modes: [aeronef], voie: { id: 'aerien' } }],
      },
      travelPlan: { routeId: 'r1', fromPlaceId: lieuDeTest('pa'), toPlaceId: lieuDeTest('pb'), mode: aeronef, departAt: 0, hoursPerDay: 24, km: 300, kmDone: 66, diseasesAtStart: [], interrupted: false, log: [{ ...jour, air: air(), lines: [] }] },
    });
    const corps = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];
    const etape = choiceStep({ id: 'choix', kind: 'fleuveChoixDObstacle', actorId: 'pilote', label: 'Choix', options: [{ key: 'oui', label: 'Oui' }] } as never)!;
    const elements = corps({ ...banc.getState(), pendingCascade: { title: fixtureText('Vol'), icon: 'voyage/navire-a-voile', purpose: 'travelDay', cursor: 0, participants: [etape], seq: 1 } });
    expect(elements.flatMap((e) => (e.type === 'ligne' && e.id.startsWith('air/') ? [e.texte] : []))).toEqual(deLAir.slice(-4).map(([texte]) => texte));
    const paysage = elements.find((e) => e.id === 'scene/paysage');
    expect(paysage?.type === 'paysage' && [paysage.voie, paysage.paysage.filter((c) => c.startsWith('equipage-'))]).toEqual(['air', []]);
    const carte = elements.find((e) => e.id === 'voyage/carte');
    expect(carte?.type === 'plan' && carte.traits.map((tr) => [tr.id, tr.voie])).toEqual([['reste', 'air'], ['fait', 'air']]);
    const nuit = corps({ ...banc.getState(), pendingRest: { places: { bord: true }, lieu: { nom: 'Bord' }, quality: 'normale', jours: 1, couchages: [], perHero: { pilote: { lodging: 'bord', food: 'rien' } }, phase: 'setup' } as never });
    const halte = nuit.find((e) => e.id === 'scene/paysage');
    expect(halte?.type === 'paysage' && [halte.paysage[0], halte.paysage.filter((c) => c.startsWith('equipage-'))]).toEqual(['ciel-nuit', []]);
  });

  it('le jour de mer donne le cap, la cause de sa Progression, la panne, la variation de coque, le moral et l’eau même épuisée', () => {
    const cat = ouvrirLeBanc().getState().catalogue;
    const mer = cielPose(garanti(collectionDuCatalogue('weather', cat).find((s) => s.lieu?.id === 'mer'), 'mer', 'table de météo').entries[0]);
    const sea = {
      meteo: mer as CielDeMer,
      windFrom: 'ouest' as const, heading: 'est' as const, hullDelta: -3, morale: 52, humeur: 4, waterLitres: 0, daysLeft: 2,
      progression: { cause: 'affale' as const, derive: 7, vent: -1 as const }, panne: { minutes: 40, perdus: 3 },
    };
    const lignes = recit({ ...base, mode: 'mer', status: 'interrupted', km: 30, kmDone: 12, days: [{ ...jour, sea, lines: [] }] });
    expect(lignes).toContainEqual(['recit/jour/0', expect.stringContaining('12 milles'), [
      [expect.stringContaining('ouest (cap est)'), 'neutre'],
      [t('recap.mer.cause.affale.face', { derive: 7 }), 'neutre'], [t('recap.mer.panne', { minutes: 40, perdus: 3 }), 'alerte'],
      [t('ecran.voyage.bord', { variation: '−3', moral: 52, humeur: 4 }), 'neutre'],
      [t('ecran.voyage.restant', { jours: 2 }), 'neutre'], [t('ecran.voyage.eau', { litres: 0 }), 'neutre'],
    ]]);
  });

  it('l’arrivée dit l’enceinte que l’auteur donne au lieu, ou celle que montre la scène de son assaut, quand la scène où l’on entre n’en a pas (#4277)', () => {
    const enceinteDe = (destination: Pick<MapPlace, 'enceinte' | 'assaut'>) => corpsDuRecit({ ...base, status: 'arrived', km: 30, kmDone: 30, days: [jour], dureeMin: 160 }, undefined, undefined, destination)
      .find((e) => e.id.startsWith('arrivee/') && e.type === 'entite')?.id;
    expect([enceinteDe({ enceinte: 'rempart' }), enceinteDe({ assaut: { id: 'plateau' } }), enceinteDe({})]).toEqual(['arrivee/rempart', 'arrivee/palissade', 'arrivee/aucune']);
  });

  it.each([[undefined, 'aucune'], ['palissade-de-pieux', 'palissade'], ['mur-en-pierre', 'rempart']] as const)(
    'l’arrivée projette la cour selon le mur de destination (%s), avec son trajet et sans anticiper les commandes du lieu',
    (structure, enceinte) => {
      const corps = corpsDuRecit({ ...base, status: 'arrived', km: 30, kmDone: 30, days: [jour], dureeMin: 160 }, structure);
      expect(corps).toContainEqual(expect.objectContaining({ type: 'entite', id: 'arrivee/' + enceinte, nom: 'Bourg B' }));
      const plan = corps.find((e) => e.id === 'arrivee/plan');
      expect(plan?.type === 'plan' && plan.points.map((pt) => pt.nom)).toEqual(['Altdorf', 'Bourg B']);
      expect(corps.some((e) => e.type === 'bouton')).toBe(false);
    },
  );

  it('arrivée : le titre, la route élidée, la durée exacte du voyage, sans les journées ni la suite', () => {
    expect(recit({ ...base, status: 'arrived', km: 30, kmDone: 30, days: [jour], dureeMin: 160 })).toEqual([
      ['recit/issue', 'Arrivée à Bourg B', 'reussite'],
      ['recit/route', 'Parti d’Altdorf pour Bourg B · 30 km, à pied', 'neutre'],
      ['recit/duree', 'Voyage de 2 h 40 min.', 'neutre'],
    ]);
  });

  it('interruption à moins d’un demi-km : aux portes de l’arrivée, chaque journée et ses lignes à leur ton, la suite', () => {
    expect(recit({ ...base, status: 'interrupted', km: 12, kmDone: 11.7, days: [jour] })).toEqual([
      ['recit/issue', 'Voyage interrompu !', 'alerte'],
      ['recit/route', 'Parti d’Altdorf pour Bourg B · 12 km, à pied · aux portes de Bourg B', 'neutre'],
      ['recit/jour/0', 'Jour 1 — 12 km en 6 h de route', [[t('mefiance.marchand', { marchand: 'Rolf' }), 'echec'], ['La route est calme.', 'neutre']]],
      ['recit/suite', 'Le voyage pourra reprendre depuis la carte du monde.', 'neutre'],
    ]);
  });

  it('arrêt : ce qui reste, arrondi, et la surcharge', () => {
    expect(recit({ ...base, status: 'stalled', km: 30, kmDone: 12.5, days: [] })).toEqual([
      ['recit/issue', "Le convoi s'arrête", 'alerte'],
      ['recit/route', 'Parti d’Altdorf pour Bourg B · 30 km, à pied · 18 km restants', 'neutre'],
      ['recit/suite', 'Le groupe est trop chargé pour avancer — allégez les sacs, puis reprenez depuis la carte.', 'neutre'],
    ]);
  });

  it('embuscade : le titre, ce qui reste, la journée, et il faut faire face', () => {
    const then = { kind: 'ambush', scene: 'bourg', encounter: 'enc', noSurprise: true } as const;
    expect(recit({ ...base, status: 'interrupted', km: 24, kmDone: 11.7, days: [jour], then })).toEqual([
      ['recit/issue', 'Embuscade en chemin !', 'echec'],
      ['recit/route', 'Parti d’Altdorf pour Bourg B · 24 km, à pied · 12 km restants', 'neutre'],
      ['recit/jour/0', 'Jour 1 — 12 km en 6 h de route', [[t('mefiance.marchand', { marchand: 'Rolf' }), 'echec'], ['La route est calme.', 'neutre']]],
      ['recit/suite', 'Impossible de poursuivre : il faut faire face. Le voyage pourra reprendre ensuite depuis la carte.', 'neutre'],
    ]);
  });
});

describe('la nuit à régler à l’écran (`Projection.repos`, #4574)', () => {
  /** La nuit d'Anna au campement (sauf `places`), sous le temps `weather`, et ce que l'écran en dit : la tête de la
   *  scène, le temps, la note, et les alertes de sa carte. */
  const nuit = (o: { places?: Record<string, boolean>; weather?: Weather; tente?: boolean; jours?: number; quality?: QualiteDeRepos; hemorragique?: boolean; rien?: boolean }) => {
    const anna = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Anna', seed: 11 }), { gold: 0, silver: 2, brass: 0 }, idsDeTest);
    anna.items = [...(anna.items ?? []).filter((i) => !isRation(i)), ...(o.tente ? [itemFromTrappingById('tente', idsDeTest)!] : [])];
    if (o.hemorragique) poserLEtat(anna, 'hemorragique', 1, catalogueDuProcessus(), { auteur: null });
    if (o.tente) setRule('exposition-tente-annule', true);
    try {
      const banc = ouvrirLeBanc({ graine: 7, etat: { party: [anna], ...(o.weather ? { scene: { ...emptyScene('s', 4, 4), meteo: { temps: { id: o.weather } } } } : {}) } as Partial<Jeu> });
      banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Le relais') }, places: o.places ?? { camp: true }, ...(o.jours ? { jours: o.jours } : {}), ...(o.quality ? { quality: o.quality } : {}) });
      if (o.rien) banc.actions.fenetreChoisir('repos', 'pitance', 'rien', anna.id);
      const etat = banc.getState();
      const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
      const carte = zones['groupe.heros'].find((h) => h.id === `heros/${anna.id}`)!;
      return {
        corps: zones['fenetre.corps'].filter((e) => /^(scene\/moment|repos\/)/.test(e.id)).map((e) => [e.id, 'texte' in e ? e.texte : null, 'ton' in e ? e.ton : null]),
        alertes: carte.elements.filter((e) => e.id.startsWith('alerte/')).map((e) => ('libelle' in e ? e.libelle : null)),
        regles: carte.elements.filter((e) => e.id.startsWith('alerte/')).map((e) => ('apercu' in e && e.apercu ? e.apercu.nom : null)),
      };
    } finally {
      resetRule('exposition-tente-annule');
    }
  };

  it.each(['pietre', 'normale', 'grande'] as const)('la salle %s donne ses prix et le risque du repas', (quality) => {
    const { corps } = nuit({ places: { auberge: true }, quality });
    expect(corps).toContainEqual(['repos/qualite/' + quality, expect.any(String), 'neutre']);
    expect(corps).toContainEqual(['repos/offre/repas', null, quality === 'pietre' ? 'alerte' : 'neutre']);
    expect(corps).toContainEqual(['repos/offre/chambre', null, 'neutre']);
  });

  it('les jeux permettent de choisir un adversaire et de régler la mise de toute table, et l’effectif d’une table à pot', () => {
    const [hero] = tousLesHerosDeScenario(idsDeTest);
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'jeux-de-taverne': true }), etat: { party: [hero] } });
    banc.actions.ouvrirLesJeux();
    const s = banc.getState();
    const z = zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), null, null, []);
    const partie = (id: string) => {
      const table = z['fenetre.corps'].find((e) => e.id === 'taverne/jeu/' + id);
      const f = table?.type === 'entite' && table.elements[0];
      if (!f || f.type !== 'formulaire' || f.champs[1].type !== 'saisieObjet') throw Error(id);
      expect(f.verbe).toBe('jouerALaTaverne');
      expect(f.champs[0]).toMatchObject({ type: 'fixe', valeur: hero.id });
      return f.champs[1].champs;
    };
    expect(partie('dominos').map((c) => c.nom)).toEqual(['gameId', 'opponent', 'stakeBrass']);
    expect([partie('dominos')[2], partie('al-zahr')[2]]).toMatchObject([{ valeur: 0, min: 0 }, { valeur: 1, min: 1 }]);
    expect(partie('al-zahr').map((c) => c.nom)).toEqual(['gameId', 'opponent', 'stakeBrass', 'tablePlayers']);
  });

  it('la table d’un PNJ qui a proposé la partie se joue contre lui, sans adversaire à choisir', () => {
    const [hero] = tousLesHerosDeScenario(idsDeTest);
    const joueuse = { id: 'joueuse', kind: 'personnage' as const, pos: { x: 2, y: 2 }, label: 'La joueuse', tavernGame: { id: 'dominos' }, statblock: { type: 'statblock' as const, label: 'La joueuse', char: { ...hero.characteristics } } };
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'jeux-de-taverne': true }), etat: { party: [hero], scene: { ...emptyScene('salle'), entities: [joueuse] } } });
    banc.actions.ouvrirLesJeux(joueuse.id);
    const s = banc.getState();
    const z = zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), null, null, []);
    const table = z['fenetre.corps'].find((e) => e.id === 'taverne/jeu/dominos');
    expect(table?.type === 'entite' && table.elements[0]).toMatchObject({ type: 'formulaire', libelle: `${hero.label} joue contre La joueuse`, champs: [{}, { champs: [
      { nom: 'gameId' }, { nom: 'opponent', type: 'fixe', valeur: { nature: 'pnj', id: joueuse.id } }, { nom: 'stakeBrass' },
    ] }] });
  });

  it('le blizzard au campement : le temps de chien en alerte, puis ce qui attend la dormeuse, dans l’ordre', () => {
    expect(nuit({ weather: 'blizzard', hemorragique: true, rien: true })).toEqual({
      corps: [['scene/moment', 'Campement — Le relais', 'neutre'], ['repos/temps', 'Temps de chien', 'alerte']],
      alertes: ['à stabiliser (pas de repos réparateur)', 'Ventre vide', 'Exposition ×4'],
      regles: [null, 'Faim et Soif', 'Exposition'],
    });
  });

  it('la pluie sous la tente : le mauvais temps, et la tente qui abritera le camp', () => {
    expect(nuit({ weather: 'pluie', tente: true })).toEqual({
      corps: [['scene/moment', 'Campement — Le relais', 'neutre'], ['repos/temps', 'Mauvais temps — la tente abritera le camp', 'alerte']],
      alertes: ['Ventre vide'],
      regles: ['Faim et Soif'],
    });
  });

  it('trois nuits chez soi, de piètre qualité : la tête de la scène les dit', () => {
    expect(nuit({ places: { maison: true }, jours: 3, quality: 'pietre' })).toEqual({ corps: [['scene/moment', 'Nuit chez soi — Le relais · 3 nuits · piètre', 'neutre']], alertes: [], regles: [] });
  });
});

describe('la conversation à l’écran (`Projection.conversation`, #4574)', () => {
  it('chaque réponse en bouton : son Test annoncé, son libellé, puis son coût ; l’orateur par son nom', () => {
    const gustav = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Gustav', seed: 11 }), { gold: 0, silver: 0, brass: 0 }, idsDeTest);
    const scene = { ...emptyScene('s', 4, 4), entities: [{ id: 'aubergiste', kind: 'personnage', creature: { id: 'humain' }, label: 'Isolde', pos: { x: 1, y: 1 } }] } as Jeu['scene'];
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [gustav], scene } as Partial<Jeu> });
    const sonder = { kind: 'test', test: { skill: { id: 'intuition' }, difficulty: 'difficile', label: 'Quelque chose cloche' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } };
    const dialogue = { id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Une chambre ?', choix: [
      { id: 'sonder', label: 'La sonder', flow: sonder },
      { id: 'chambre', label: 'Prendre une chambre', price: { montant: { brass: 60 }, payeur: 'groupe' } },
      { id: 'partir', label: 'Partir' },
    ] }] } as unknown as Dialogue;
    banc.setState({ dialogue: ouvrirDialogue(banc.getState(), dialogue, 'aubergiste') });
    const etat = banc.getState();
    const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
    expect(zones['dialogue.orateur'].map((l) => l.texte)).toEqual(['Isolde']);
    expect(zones['dialogue.reponses'].map((b) => [b.id, b.libelle, b.refus])).toEqual([
      ['reponse/sonder', '[Intuition — Difficile (−20)] La sonder', null],
      ['reponse/chambre', 'Prendre une chambre 5/–', 'Pas assez d’argent : il faut 5 pistoles.'],
      ['reponse/partir', 'Partir', null],
    ]);
  });
});

describe('l’interlude à l’écran (`Projection.interlude`, #4574)', () => {
  const corps = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];

  it('sous la règle `argent-a-gaspiller`, la clôture annonce la perte des bourses tant que le groupe garde des pièces hors de la banque', () => {
    const { banc, id } = bancDeLInterlude();
    reglerLaPartie('argent-a-gaspiller', true);
    const alerte = () => corps(banc.getState()).find((e) => e.id === 'repit/cloture');
    expect(alerte()).toMatchObject({ ton: 'alerte', texte: t('ecran.repit.cloture', { montant: formatMoney(fromBrass(2400)) }) });
    banc.actions.deposerALaBanque(id, 'planque', 2400);
    expect(alerte()).toBeUndefined();
    retablirLaPartie('argent-a-gaspiller');
  });

  it('sans la règle `argent-a-gaspiller`, la clôture n’annonce aucune perte et la bourse ne paie que les jours de repos (LDB 57 l.36 ; MyEdO/game#7129)', () => {
    const { banc, id } = bancDeLInterlude();
    const heros = () => banc.getState().party.find((h) => h.id === id)!;
    const [avant, coutDuJour, jour] = [toBrass(bourseOf(heros())), coutDUnJour(heros(), banc.getState().catalogue), banc.getState().lastUpkeepDay];
    expect(corps(banc.getState()).find((e) => e.id === 'repit/cloture')).toBeUndefined();
    banc.actions.fenetreValider('interlude');
    expect(toBrass(bourseOf(heros()))).toBe(avant - (banc.getState().lastUpkeepDay - jour) * coutDuJour);
  });

  /** Le héros de l'interlude à l'écran, chacun de ses choix par son libellé. */
  const choixDuHeros = (etat: Jeu, id: string) => {
    const heros = corps(etat).find((e): e is Entite => e.id === `repit/${id}`)!;
    return (id: string) => heros.elements.find((e): e is Choix => e.id === id)!.valeurs.map((v) => v.libelle);
  };

  it.each([['4e', undefined], ['5e', '5e']] as const)('la Commande et la Faveur d’un héros %s montrent leur fiche du Codex, sous son édition (LDB 23 l.137-149, l.176-182 ; CRB 048 l.78-84, l.196-206)', (edition, progression) => {
    const { banc, id } = bancDeLInterlude();
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, progression })) }));
    banc.getState().accorderLaFaveur(id, 'mineure', 'un aubergiste', 'Un service', 'due');
    const elements = corps(banc.getState()).find((e): e is Entite => e.id === `repit/${id}`)!.elements;
    for (const [choix, genre] of [['order', 'passerCommande'], ['faveur', 'acquitterLaFaveur']] as const) {
      const activite = ACTIVITIES.find((a) => joue(genre)(a) && offertASonEdition(a, edition))!;
      const offre = elements.find((e): e is Choix => e.id === choix)!;
      const fiche = expect.objectContaining({ nom: offre.libelle, texte: expect.any(String), pied: expect.stringMatching(new RegExp(` p\\.${activite.source.page}$`)) });
      expect(offre.valeurs.length, choix).toBeGreaterThan(0);
      expect(offre.valeurs.map((v) => v.apercu), choix).toEqual(offre.valeurs.map(() => fiche));
    }
  });

  it('chaque valeur dite avec son coût, en PX ou en prix, par le même composeur que l’échoppe', () => {
    const { banc, id } = bancDeLInterlude();
    const article = (nom: string, prix: string) => t('ecran.aCout', { nom, prix });
    expect(choixDuHeros(banc.getState(), id)('order'), 'chaque Commande et son prix').toEqual(orderCatalog().map((o) => article(o.label, formatMoney(fromBrass(o.priceBrass)))));
    banc.actions.fenetreChoisir('interlude', 'activite', 'craft', id);
    expect(choixDuHeros(banc.getState(), id)('ouvrage'), 'chaque ouvrage et ses matériaux').toEqual(craftCatalog().map((o) => (o.materialsBrass === null ? o.label : article(o.label, formatMoney(fromBrass(o.materialsBrass))))));
    banc.actions.fenetreChoisir('interlude', 'activite', 'learn', id);
    const talents = learnableTalents(banc.getState().party[0]);
    expect(choixDuHeros(banc.getState(), id)('talent'), 'chaque Talent et ses PX').toEqual(talents.map((o) => article(o.label, t('ecran.px', { px: o.xpCost }))));
  });
});

describe('la fiche à l’écran compose ses données (`fiche.porteur`, `fiche.objet`, #4574)', () => {
  it('la bourse et l’argent d’une possession en monnaie, le contenant par son nom', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const etat = partie.etat();
      const heros = etat.battle!.combatants.find((c) => c.camp === 'groupe')!;
      let n = 0;
      const fab = () => `ecran-fiche-${++n}`;
      const bourse = { ...itemFromTrappingById('bourse', fab)!, money: { gold: 1, silver: 2, brass: 3 } };
      const besace = itemFromTrappingById('besace', fab)!;
      const dague = { ...itemFromTrappingById('dague', fab)!, inside: besace.uid };
      for (const c of [heros, ...etat.party.filter((h) => h.id === heros.id)]) c.items = [bourse, besace, dague];
      const zones = (objet: string) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), { fiche: { porteur: heros.id, objet } }, null, []);
      const enMonnaie = formatMoney({ gold: 1, silver: 2, brass: 3 });
      const z = zones(bourse.uid);
      expect(z['fiche.porteur'][0].elements.find((e) => e.id === 'bourse'), 'la bourse du héros').toMatchObject({ libelle: t('ecran.bourse'), valeur: argentEnMots({ gold: 1, silver: 2, brass: 3 }) });
      expect(z['fiche.objet'][0].elements.find((e) => e.id === 'argent'), 'l’argent de la Bourse').toMatchObject({ libelle: enMonnaie });
      expect(zones(dague.uid)['fiche.objet'][0].elements.find((e) => e.id === 'contenant'), 'le contenant de la dague')
        .toMatchObject({ libelle: t('ecran.objet.contenant', { contenant: itemLabel(besace) }) });
    } finally {
      partie.fermer();
    }
  });
});

describe('les sources d’Avantage dans l’écran de jet (CRB 024 l.50-54)', () => {
  it('l’attaque de Corps à corps contre un adversaire battu montre la source et son sens, avant et après le jet (CRB 021 l.63)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const jouer = banc.getState;
    jouer().ensemencerLeTirage(3);
    const { H: [H], E: [E] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    setEngaged(reluDans(jouer, H), reluDans(jouer, E));
    const b = jouer().battle!;
    banc.setState({ battle: { ...b, order: [H.id, E.id], baseOrder: [H.id, E.id], turn: 0 } });
    applyOps(reluDans(jouer, E), [{ op: 'effetDurable', effet: 'battue', jusquALaFinDuProchainTour: true }], { auteurId: H.id, idNeuf: idsDeTest, label: 'Battement' });
    jouer().cliquerLaCase(reluDans(jouer, E).pos!, E.id, { confirm: true });
    const battue = { type: 'puce', libelle: t('ecran.jet.battue'), valeur: t('ecran.jet.avantage') };
    const zones = () => zonesDeLEcran(jouer(), projeter(jouer(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(jouer()), null, null, []);
    const jet = () => zones()['fenetre.corps'].filter((e) => e.type === 'jet').find((e) => e.id === 'jet');
    expect(jet()).toMatchObject({ resultat: null, modificateurs: expect.arrayContaining([expect.objectContaining(battue)]) });
    lancerLAttaque(jouer());
    expect(jet()).toMatchObject({ resultat: expect.any(String), modificateurs: expect.arrayContaining([expect.objectContaining(battue)]) });
  });
});

describe('les sources de Désavantage dans l’écran de jet (CRB 024 l.50-54)', () => {
  it('le Désengagement en Surnombre montre la source et son sens après le jet (CRB 035 l.49)', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const jouer = banc.getState;
    const { H: [H], E } = combatReduit(banc, testScene(), [heroDuDuel()], 2);
    reluDans(jouer, H).engagedWith = E.map((e) => e.id);
    for (const e of E) reluDans(jouer, e).engagedWith = [H.id];
    jouer().rompreLEngagement();
    prendreLaVoie(jouer, 'esquive');
    jouer().jetLancer('cascade', jouer().pendingCascade!.participants[jouer().pendingCascade!.cursor].id);
    const zones = zonesDeLEcran(jouer(), projeter(jouer(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(jouer()), null, null, []);
    const jets = zones['fenetre.corps'].filter((e) => e.type === 'jet');
    expect(jets.flatMap((j) => j.modificateurs ?? [])).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'puce', libelle: 'En surnombre', valeur: t('ecran.jet.desavantage') })]));
  });
});

describe('le tour du combat à l’écran (`combat.tour`, `combat.ordre`, `combat.offres`, `combat.apercu`, #7160)', () => {
  const zones = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 9, offres: 99, cibles: 9, gestes: 9, entites: 9 }), fenetreADessiner(etat), null, null, []);
  /** L'État dessiné que ce describe déclare. */
  const DESSINE = { id: 'etat-dessine-de-fixture', type: 'etats', label: 'État dessiné de la fixture', desc: '', source: { book: 'livre-de-base', page: 1 }, icon: 'etat/sonne' } as const;
  poserLeDataset('etats', (livre) => [...livre, DESSINE as never]);

  it('le round et le tour se décomposent ; chaque rang de l’ordre porte ses États, chacun à son dessin s’il en a un', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const b = partie.etat().battle!;
      const cat = catalogueDu(partie.etat());
      const blesse = structuredClone(b.combatants[1]);
      poserLEtat(blesse, DESSINE.id, 1, cat);
      const etat: Jeu = { ...partie.etat(), battle: { ...b, combatants: b.combatants.map((c) => (c.id === blesse.id ? blesse : c)) } };
      const z = zones(etat);
      expect(b.turn, 'témoin : un tour en cours').toBeGreaterThanOrEqual(0);
      expect(z['combat.tour'].map((l) => l.tour), 'le round, le rang de l’actif et le nombre de tours').toEqual([{ round: b.round, tour: b.turn + 1, tours: b.order.length }]);
      const rang = z['combat.ordre'].find((r) => r.id === `ordre/${blesse.id}`);
      expect(rang?.type === 'entite' && rang.etats?.find((p) => p.id === `etat/${DESSINE.id}`), 'l’État posé, à son dessin').toMatchObject({ icone: DESSINE.icon });
    } finally {
      partie.fermer();
    }
  });

  it('chaque offre porte la place de la surface de son action : son onglet, ou la fin du tour', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const offres = zones(partie.etat())['combat.offres'];
      const portes = offres.flatMap((c) => (c.id.startsWith('offre/') ? [[c.id.slice('offre/'.length), c.place]] : c.valeurs.map((v) => [v.id, v.place])));
      expect(portes.length, 'témoin : la barre de l’actif est ouverte').toBeGreaterThan(1);
      const surface = (id: string) => ACTIONS.find((a) => a.id === id)!.surface;
      const ONGLETS: readonly string[] = ['action', 'situation', 'gestes'];
      expect(portes.filter(([id]) => ONGLETS.includes(surface(id!)!)).map(([id, place]) => [id, place]), 'une place, celle de sa surface')
        .toEqual(portes.filter(([id]) => ONGLETS.includes(surface(id!)!)).map(([id]) => [id, surface(id!)]));
      expect(portes.find(([id]) => id === 'fin-de-tour'), 'la fin du tour, à sa place').toEqual(['fin-de-tour', 'fin']);
      expect(portes.filter(([, place]) => place === undefined), 'chaque offre a sa place').toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it('un geste offert sans cible est un bouton à son nom et à son dessin, parmi ceux de sa part, jamais une liste à ouvrir', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const b = partie.etat().battle!;
      const offert: ActiveEffect = { label: fixtureText('Chercher'), bonus: 0, duration: { scale: 'permanent' }, source: { kind: 'regle', id: 'pieges' }, gesteOffert: { flow: EMPTY_FLOW } };
      const etat: Jeu = { ...partie.etat(), battle: { ...b, combatants: b.combatants.map((c) => (c.id === b.order[b.turn] ? { ...c, activeEffects: [offert] } : c)) } };
      const offres = zones(etat)['combat.offres'];
      expect(offres.find((c) => c.id === 'offre/geste-offert')).toBeUndefined();
      expect(offres.find((c) => c.id === 'economie/action')?.valeurs.filter((v) => v.id.startsWith('geste-offert/'))).toEqual([expect.objectContaining({ libelle: 'Chercher', place: 'gestes', refus: null, icone: expect.any(String) })]);
    } finally {
      partie.fermer();
    }
  });

  it('au tour d’un combattant que le siège ne pilote pas, les offres ne portent au plus que la fin du tour, fermée', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      const b = partie.etat().battle!;
      const adverses = b.order.flatMap((id, turn) => (b.combatants.find((c) => c.id === id)?.camp === 'groupe' ? [] : [turn]));
      expect(adverses.length, 'témoin : des adversaires à l’ordre').toBeGreaterThan(0);
      for (const turn of adverses) {
        const etat: Jeu = { ...partie.etat(), battle: { ...b, turn } };
        const offres = zones(etat)['combat.offres'];
        expect(offres.flatMap((c) => c.valeurs.map((v) => [v.id, v.refus !== null])), `au tour ${turn}`).toEqual(offres.length ? [['fin-de-tour', true]] : []);
      }
    } finally {
      partie.fermer();
    }
  });

  it('l’aperçu d’une cible s’ouvre sur le jet d’attaque qu’il prépare, avant le dé', () => {
    const banc = ouvrirLeBanc();
    const jouer = banc.getState;
    banc.setState({ party: [heroDuDuel()] });
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    jouer().fenetreValider('debutDuRound');
    banc.abandonner();
    const { E, patch } = auContact(jouer());
    banc.setState(patch);
    jouer().cliquerLaCase(E.pos!, E.id);
    const attaque = apercuDuPreview(jouer)!;
    expect(attaque, 'témoin : un aperçu d’attaque').toBeDefined();
    const [ligne] = zones(jouer())['combat.apercu'];
    expect(ligne.page?.elements, 'les Blessures de la cible, l’arme, son jet : le nombre à atteindre et ses modificateurs, aucun dé ; puis ses Dégâts et ce que la cible y oppose').toEqual([
      expect.objectContaining({ type: 'jauge', id: 'blessures', courant: E.wounds.current, max: E.wounds.max }),
      expect.objectContaining({ type: 'ligne', id: 'arme', texte: attaque.weapon.label }),
      expect.objectContaining({
      type: 'jet', cible: t('ecran.jet.cible', { cible: attaque.target }), resultat: null,
      modificateurs: expect.arrayContaining(attaque.mods.map((m) => expect.objectContaining({ libelle: m.label }))),
    }), expect.objectContaining({ type: 'puce', id: 'degats', libelle: t('ecran.degats'), valeur: avecSigne(attaque.dmg) }),
    expect.objectContaining({ type: 'puce', id: 'oppose', libelle: t('ecran.apercu.oppose', { cible: ligne.page?.nom ?? '' }), valeur: 'Parade' })]);
    const jet = ligne.page?.elements.find((e) => e.type === 'jet');
    expect(jet?.type === 'jet' && jet.apercu, 'son Test renvoie à ce qu’il teste').toMatchObject({ nom: jet?.type === 'jet' ? jet.libelle : '', texte: expect.any(String) });
  });
});

describe('la fiche d’un sort au survol de sa case (`combat.rapides`, `Bouton.detail`, #7160)', () => {
  const SANS_NI = sortDeTest('sans-ni', { label: 'Sort sans Niveau', cn: undefined });
  poserLesSorts(PROJECTILE_DE_ZONE, SANS_NI);
  const zones = (etat: Jeu) => zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);

  it('son nom, puis la part du tour qu’il prend et chaque fait que sa donnée porte, un fait absent tu ; sa page en porte les mêmes', () => {
    const banc = ouvrirLeBanc();
    const jouer = banc.getState;
    banc.setState({ party: [materialiserLaBarre({ ...heroDuDuel(), spells: [PROJECTILE_DE_ZONE.id, SANS_NI.id] }, () => undefined, jouer().catalogue)] });
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    jouer().fenetreValider('debutDuRound');
    banc.abandonner();
    banc.setState(auContact(jouer()).patch);
    const cases = zones(jouer())['combat.rapides'].filter((b): b is Bouton => b.type === 'bouton').slice(0, 2);
    const fait = (cle: Parameters<typeof t>[0], valeur: string) => `${t(cle)} : ${valeur}`;
    const cout = fait('codex.fiche.cout2', t('ecran.economie.action'));
    expect(cases.map((b) => b.detail), 'chaque case, au détail de son sort').toEqual([
      ['Projectile de zone', cout, fait('codex.fiche.niveauDIncantation', '4'), fait('codex.fiche.portee', formatSpellRange(PROJECTILE_DE_ZONE.range!)),
        fait('codex.fiche.cible', formatSpellTarget(PROJECTILE_DE_ZONE.target!)), fait('codex.fiche.duree', formatSpellDuration(PROJECTILE_DE_ZONE.duration!))].join('\n'),
      ['Sort sans Niveau', cout, fait('codex.fiche.duree', formatSpellDuration(SANS_NI.duration!))].join('\n'),
    ]);
    expect(cases.map((b) => [b.page?.nom, ...(b.page?.elements ?? []).flatMap((e) => (e.type === 'puce' ? [`${e.libelle} : ${e.valeur}`] : []))].join('\n')), 'sa page, les mêmes faits')
      .toEqual(cases.map((b) => b.detail));
  });
});

describe('les lignes du journal sur deux combats d’une partie (`journal.lignes`, #7160)', () => {
  it('chaque ligne a son id, le début d’un round à son rang sous `journal/round/`, sans collision d’un combat à l’autre', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const etat = partie.etat();
      const heure = etat.gameTime;
      const combat = (kind: 'round' | 'attaque', text: string): LigneDuJournal => ({ de: 'combat', evenement: ev(kind, entreeDeNarration(fixtureText(text))), heure });
      const unCombat = [combat('round', 'Round 1'), combat('attaque', 'Coup porté.'), combat('round', 'Round 2'), combat('attaque', 'Coup porté.')];
      const premier = lignesDuJournal(etat, 0, unCombat, null);
      const second = lignesDuJournal(etat, unCombat.length, unCombat, premier.jour);
      const ids = [...premier.lignes, ...second.lignes].map((l) => l.id);
      expect(ids.filter((id) => id.startsWith('journal/round/')), 'chaque début de round à son rang').toEqual(['journal/round/0', 'journal/round/2', 'journal/round/4', 'journal/round/6']);
      expect(new Set(ids).size, 'aucun id deux fois').toBe(ids.length);
    } finally {
      partie.fermer();
    }
  });
});

describe('la phase d’Initiative à l’écran (CRB 033 l.29)', () => {
  it('le dé montre sa face et dit son total ; toutes ses étapes jouées, la fenêtre garde son titre', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), desFixes: true, etat: { party: [heroDuDuel()] } });
    const jouer = banc.getState;
    jouer().ensemencerLeTirage(11);
    jouer().lancerLaScene(testScene());
    jouer().lancerLeCombat('enc-mutants');
    naitreDOffice(jouer);
    const lire = () => {
      const etat = jouer();
      const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
      const jet = zones['fenetre.corps'].find((e) => e.type === 'jet');
      return { titre: zones['fenetre.titre'].map((l) => l.texte), jet: jet && [jet.resultat, jet.verdict] };
    };
    const etape = jouer().pendingCascade!.participants[0];
    jouer().jetLancer('cascadeTirage', etape.id);
    const { roll, total } = jouer().pendingCascade!.participants[0].de!.result!;
    expect(total, 'le Bonus d’Initiative s’ajoute').toBeGreaterThan(roll);
    expect(lire()).toEqual({ titre: [t('step.initiativeDeCombat')], jet: [String(roll), t('ecran.jet.total', { total })] });
    const pc = jouer().pendingCascade!;
    banc.setState({ pendingCascade: { ...pc, cursor: pc.participants.length } });
    expect(lire().titre).toEqual([t('step.initiativeDeCombat')]);
  });
});

describe('les décisions de route disent leur cause une fois (#7160)', () => {
  const lignes = (pose: Partial<Jeu>) => {
    const etat = { ...ouvrirLeBanc({ etat: { party: [heroDuDuel()] } }).getState(), ...pose };
    return zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'].flatMap((e) => (e.type === 'ligne' ? [e.texte] : []));
  };

  it('le départ de nuit et le budget épuisé, chacun sa phrase', () => {
    for (const cause of ['nuit', 'budget'] as const) expect(lignes({ pendingDeparture: { mode: 'pied', cause, dawnAt: 0 } as never })).toEqual([t(`ecran.depart.${cause}`)]);
  });

  it('le bilan du Conseil de bord nomme chaque facteur du Moral une fois, son total au moins typographique', () => {
    const fait = { genre: 'jauge', cible: 'navire-1', valeur: -16, total: -10, facteur: { nom: 'Maladie à bord' } };
    const pendingCouncil = { phase: 'bilan', before: 6, results: [{ label: 'Maladie à bord', issue: [{ sorte: 'fait', fait }], tone: 'echec' }] };
    expect(lignes({ pendingCouncil: pendingCouncil as never, vessel: { jauges: { [jaugeDuMoral(catalogueDuProcessus()).id]: { score: -10 } } } as never })).toEqual([
      t('crew.moraleDelta', { delta: '−16', before: '6', after: '−10' }), 'Maladie à bord : −16 (Moral à −10)',
    ]);
  });
});

describe('un mort du groupe (`groupe.heros`)', () => {
  it('sa carte dit sa mort, à la place de ses États', () => {
    const anna = heroDuDuel();
    poserLEtat(anna, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    anna.dead = true;
    const etat = ouvrirLeBanc({ etat: { party: [anna] } }).getState();
    const carte = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['groupe.heros'][0];
    expect(carte.elements.flatMap((e) => (e.type === 'puce' ? [[e.id, e.libelle, e.ton]] : []))).toEqual([['mort', t('ecran.mort'), 'alerte']]);
  });
});

describe('la Distance d’une poursuite complexe (AA 83 l.7, l.42 ; MyEdO/game#451)', () => {
  it('une jauge par poursuivi, face aux seuls poursuivants qui ne l’ont pas dépassé', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'poursuite-complexe': true }), cadence: 'manuel', desFixes: true });
    banc.setState({ party: ['Alix', 'Bruno'].map((n) => ({ ...heroDuDuel(), id: n, label: n })) });
    const fiches = ['x', 'y'].map((id) => adversaireDeCourse(id, 'Bandit'));
    ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: [{ id: 'Alix' }, { id: 'Bruno' }], poursuivants: fiches.map(({ id }) => ({ id })), fiches, distance: 5 });
    const { sequence } = banc.getState();
    banc.setState({ sequence: { ...sequence, chargeUtile: { ...sequence!.chargeUtile, evasion: 10, positions: { Alix: 7, Bruno: 3, x: 0, y: 4 }, depasses: { y: ['Bruno'] } } } } as never);
    const etat = banc.getState();
    const corps = Object.values(zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])).flat();
    expect(corps.flatMap((e) => (e.type === 'jauge' && e.id.startsWith('poursuite/') ? [[e.libelle, e.courant, e.max, e.course?.nom]] : [])))
      .toEqual([['Alix', 3, 10, t('ecran.arrivee.plusieurs', { nom: 'Bandit', n: 2 })], ['Bruno', 3, 10, 'Bandit']]);
  });
});
