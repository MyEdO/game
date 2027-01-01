/**
 * Voyage — poste « Établir des cartes » (EDOC 053 l.35) : Test ÉTENDU inter-Étapes, UNE RANGÉE
 * du pas BATCH des postes du jour (arbitrage user 2026-07-11). Gardes de non-régression :
 *  - le libellé de la rangée = la Compétence RÉELLEMENT utilisée, LABEL résolu AVEC sa spec
 *    (« Métier (Cartographe) »), jamais l'id brut (`metier`) ni `def.skills[0]` sans spec ;
 *  - la RANGÉE porte le contexte de test étendu (extendedDrDone/extendedDrTarget) → barre de DR
 *    ATTACHÉE à SA rangée, persistante après validation.
 */
import { etape, resolution } from '../engine/resolution.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { buildStageSteps } from './travelPostes';
import { applierDe } from './cascade';
import type { Combatant } from '../engine/types';
import type { BatchParticipant } from './pendings/cascade';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CARTE_DE_FIXTURE, LIVRE_DE_LA_CARTE } from '../engine/profilsDeVoyageDeTest.testkit';
import { libelleDuTeste } from './rollSeam';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const cartoHero = (): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 40, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4,
    skills: [{ id: 'metier', spec: 'cartographe', characteristic: 'dexterite', advances: 20 }],
  }) as Combatant);

describe('Voyage — poste Cartographie (Établir des cartes, test étendu)', () => {
  beforeEach(() => {
    banc.setState({
      party: [cartoHero()],
      worldMap: { places: [], routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' } }] } as never,
      travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { h: { activityId: 'etablir-cartes' } }, extendedProgress: { 'etablir-cartes': 1 } } as never,
    });
  });

  /** La rangée-participant du cartographe dans le pas BATCH des postes. */
  const cartoPart = (): BatchParticipant => {
    const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
    const batch = steps.find((s) => s.kind === 'etapePosteEnBande')!;
    return batch.participants!.find((p) => p.id === 'h')!;
  };

  it('la rangée teste sa Compétence avec sa spécialisation', () => {
    expect(libelleDuTeste(cartoPart().teste, banc.getState().catalogue)).toBe('Métier (Cartographe)');
  });

  it('la RANGÉE porte le contexte de test étendu (extendedDrDone/extendedDrTarget) pour la barre de DR', () => {
    const part = cartoPart();
    expect(typeof part.extendedDrTarget).toBe('number');
    expect(part.extendedDrTarget as number).toBeGreaterThan(0);
    expect(part.extendedDrDone).toBe(1); // = extendedProgress AVANT ce jet
  });

  // PERSISTANCE post-validation : l'application du batch ne DÉTRUIT pas la donnée de barre de la rangée
  // (elle reste sur le participant → rangées témoins/bilan la re-rendent), et pose la conséquence SUR la rangée.
  it('après application du batch, la rangée cartographie GARDE sa donnée de DR étendu + porte sa conséquence', () => {
    const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
    const batch = steps.find((s) => s.kind === 'etapePosteEnBande')!;
    const part = batch.participants!.find((p) => p.id === 'h')!;
    part.result = { roll: 30, target: part.target, sl: drFixe(2), success: verdictFixe(true) }; // jet réussi (DR 2)
    applierDe('etapePosteEnBande')!(banc.getState, banc.setState, batch, undefined, { steps: [batch], index: 0 });
    expect(part.extendedDrTarget as number).toBeGreaterThan(0); // donnée de barre TOUJOURS présente
    expect(Array.isArray(part.outcome)).toBe(true); // conséquence rendue sur SA rangée
  });

  // F1 (recette 2026-07-11) : un Test étendu SE TERMINE à la cible (LDB 12 l.170-186). Une fois la carte
  // ACHEVÉE, le poste NE re-roule plus (affichage « achevée », zéro accumulation) et la progression est
  // FIGÉE à la cible — plus de reset qui recommencerait le Test chaque jour et déborderait « 5/2 »/« 6/2 ».
  it('#F1 : carte ACHEVÉE → progression figée à la cible, poste sans jet à l’Étape suivante', () => {
    const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
    const batch = steps.find((s) => s.kind === 'etapePosteEnBande')!;
    const part = batch.participants!.find((p) => p.id === 'h')!;
    const drTarget = part.extendedDrTarget as number;
    // Jet de complétion à GROS DR (dépasse la cible restante) : la carte s'achève ce jour.
    part.result = { roll: 10, target: part.target, sl: drFixe(drTarget + 3), success: verdictFixe(true) };
    applierDe('etapePosteEnBande')!(banc.getState, banc.setState, batch, undefined, { steps: [batch], index: 0 });
    const agg = steps.find((s) => s.kind === 'etapeBilan')!;
    applierDe('etapeBilan')!(banc.getState, banc.setState, agg, undefined, { steps, index: steps.indexOf(agg) });
    // FIGÉ à la cible (jamais `undefined` → jamais un redémarrage du Test étendu le lendemain).
    expect(banc.getState().travelPlan!.extendedProgress).toEqual({ 'etablir-cartes': drTarget });
    // Étape SUIVANTE : plus de rangée de jet cartographie — un pas d'affichage « déjà achevée ».
    const next = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
    const nextBatch = next.find((s) => s.kind === 'etapePosteEnBande');
    expect(nextBatch?.participants?.some((p) => p.id === 'h') ?? false).toBe(false);
    const done = next.find((s) => s.kind === 'etapePosteFini');
    expect(done?.outcome?.map((l) => l.entree)).toEqual([{ sorte: 'etendu', test: 'activite', objet: done?.label, cumul: drTarget, cible: drTarget }]);
  });
});

/** L'Activité de fixture : un Test étendu de Métier (Cartographe) qui donne la carte de fixture à l'achèvement. EDOC 053 l.35 */
const CARTES_DE_FIXTURE = 'cartes-de-fixture';

/** Otto, le second cartographe. */
const otto = (): Combatant => ({ ...cartoHero(), id: 'o', label: 'Otto' });

/** Hilda et Otto tiennent l'Activité de fixture, qui compte `parEtape`, sur un trajet de 2 Étapes, au catalogue `fond` : chacun
 *  y jette son Test au cœur 5e. CRB 076 l.115 */
function poserLesCartographes(parEtape: { drPerStage: number } | { reussiteParEtape: true }, fond = catalogueDuJeu5e()): void {
  banc.recomposer(catalogueDeTest({
    ...livreDe(fond),
    'trappings.json': [...fond['trappings.json'], LIVRE_DE_LA_CARTE.carte],
    'profils-de-voyage.json': fond['profils-de-voyage.json'].map(({ activites: _fermees, ...profil }) => profil),
    'activities.json': [...fond['activities.json'], {
      id: CARTES_DE_FIXTURE, type: 'activities', label: 'Cartes de fixture', icon: 'navigation/campagne', contexts: ['voyage'], source: LIVRE_DE_LA_CARTE.carte.source,
      resolution: resolution({ skill: { id: 'metier', spec: 'cartographe' }, difficulty: 'intermediaire' }, [etape('mapMade')], [etape('mapMade')]),
      extended: { ...parEtape, acheve: [{ op: 'giveTrapping', objet: { id: CARTE_DE_FIXTURE } }] },
    }],
  }));
  banc.setState({
    party: [cartoHero(), otto()],
    worldMap: { places: [], routes: [{ id: 'r', a: { id: 'pa' }, b: { id: 'pb' } }] } as never,
    travelPlan: { routeId: 'r', km: 24, etapes: 2, postes: { h: { activityId: CARTES_DE_FIXTURE }, o: { activityId: CARTES_DE_FIXTURE } } } as never,
  });
}

/** Joue une Étape : les DR `dr` de chaque cartographe, dans l'ordre des rangées, un DR négatif échouant, puis le bilan. */
function jouerLEtape(dr: Readonly<Record<string, number>>): void {
  const steps = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0);
  const batch = steps.find((s) => s.kind === 'etapePosteEnBande');
  for (const part of batch?.participants ?? []) part.result = { roll: 30, target: part.target, sl: drFixe(dr[part.id] ?? 0), success: verdictFixe((dr[part.id] ?? 0) >= 0) };
  if (batch) applierDe('etapePosteEnBande')!(banc.getState, banc.setState, batch, undefined, { steps: [batch], index: 0 });
  const bilan = steps.find((s) => s.kind === 'etapeBilan')!;
  applierDe('etapeBilan')!(banc.getState, banc.setState, bilan, undefined, { steps, index: steps.indexOf(bilan) });
}

/** Les sujets des cartes de fixture que porte chaque héros. */
const cartes = () => Object.fromEntries(banc.getState().party.map((h) => [h.id, (h.items ?? []).filter((i) => i.trappingId === CARTE_DE_FIXTURE).map((i) => i.spec)]));

describe('le bilan d’Étape clôt le Test étendu à la cible de son Activité, DR par Étape × Étapes ; CRB 076 l.107', () => {
  beforeEach(() => { poserLesCartographes({ drPerStage: 3 }); });

  it('3 DR par Étape sur 2 Étapes : 5 DR ne clôt pas, le jet qui atteint 6 clôt', () => {
    jouerLEtape({ h: 2, o: 3 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([5, { h: [], o: [] }]);
    jouerLEtape({ h: 1, o: 0 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([6, { h: ['r'], o: [] }]);
  });
});

describe('l’achèvement d’un Test étendu d’Étape donne à l’auteur du jet qui clôt ce que son Activité déclare ; EDOC 053 l.35', () => {
  beforeEach(() => { poserLesCartographes({ drPerStage: 2 }); });

  it('rien avant la cible : 3 DR sur 4, aucune carte', () => {
    jouerLEtape({ h: 1, o: 2 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([3, { h: [], o: [] }]);
  });

  it('le jet qui atteint la cible donne la carte à son auteur, la route du trajet pour sujet, une seule fois', () => {
    jouerLEtape({ h: 1, o: 1 });
    jouerLEtape({ h: 1, o: 3 });
    expect(cartes(), 'Hilda atteint 3, Otto clôt à 6').toEqual({ h: [], o: ['r'] });
    jouerLEtape({ h: 5, o: 5 });
    expect(cartes(), 'achevé : plus de jet, plus de carte').toEqual({ h: [], o: ['r'] });
  });

  it('le premier jet de l’Étape peut clore : son auteur la reçoit', () => {
    jouerLEtape({ h: 4, o: 4 });
    expect(cartes()).toEqual({ h: ['r'], o: [] });
  });
});

describe('la carte qui veut une réussite à chaque Étape ; LSS 36 l.31', () => {
  beforeEach(() => { poserLesCartographes({ reussiteParEtape: true }); });

  it('une Étape compte une réussite, quels que soient ses DR et ses cartographes ; la seconde achève, à son auteur', () => {
    jouerLEtape({ h: 5, o: 3 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([1, { h: [], o: [] }]);
    jouerLEtape({ h: -2, o: 0 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([2, { h: [], o: ['r'] }]);
  });

  it('une Étape sans réussite ne compte pas, et n’efface rien', () => {
    jouerLEtape({ h: 1, o: -1 });
    jouerLEtape({ h: -1, o: -3 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([1, { h: [], o: [] }]);
  });
});

describe('au cœur 4e, les cartographes d’un même Test étendu s’entraident : un seul jette, soutenu des autres ; LDB 12 l.189, l.195-198 ; MyEdO/game#6570', () => {
  const rangees = () => (buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0).find((s) => s.kind === 'etapePosteEnBande')?.participants ?? [])
    .map((p) => [p.id, p.support?.ids ?? []]);
  beforeEach(() => { poserLesCartographes({ drPerStage: 3 }, banc.getState().catalogue); });

  it('le plus sûr jette, l’autre le soutient sans jeter', () => {
    expect(rangees()).toEqual([['h', ['o']]]);
    const [h, o] = banc.getState().party;
    banc.setState({ party: [h, { ...o, skills: o.skills!.map((s) => ({ ...s, advances: 40 })) }] });
    expect(rangees()).toEqual([['o', ['h']]]);
  });

  it('les DR de son seul jet s’ajoutent, et il reçoit la carte qu’il achève', () => {
    jouerLEtape({ h: 5, o: 9 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([5, { h: [], o: [] }]);
    jouerLEtape({ h: 1 });
    expect([banc.getState().travelPlan!.extendedProgress?.[CARTES_DE_FIXTURE], cartes()]).toEqual([6, { h: ['r'], o: [] }]);
  });

  it('qui ne peut soutenir jette le sien', () => {
    const [h, o] = banc.getState().party;
    banc.setState({ party: [h, { ...o, skills: [] }] });
    expect(rangees().map(([id]) => id)).toEqual(['h', 'o']);
  });
});
