import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect, afterEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { seedBattleRng } from '../../noyau/battleRng';
import { distributeCredit } from '../../noyau/bourseFlow';
import { SOURCE_DE_TEST } from '../../noyau/bourse.testkit';
import { interludeCatalog } from '../interlude/catalogue';
import { draineCascade, naitreDOffice, type PoseDe } from '../../noyau/cascade.testkit';
import { AUTHOR_PERIL_KIND } from '../../noyau/authorPerils';
import { poserLeGroupe } from '../../noyau/marcheDuGroupe';
import { setDesFixes, resetDesFixes } from '../../engine/fixedDie';
import { scenario } from '../../scenes/test-scenarios/voyage';
import { composerLeJeu } from '../../hote/catalogue';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { avecLaPosition } from '../compagnies';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const scenarioConstruit = scenario.construire(idsDeTest, CAT);

/** Les 5 sous-scènes sont produites par `buildScene(MapSpec)` (WorldMap/extraScenes restent sur
 *  le TestScenario). Ce bloc verrouille l'équivalence en jeu des Scenes PRODUITES : dimensions, terrain,
 *  météo/repos, entités/dialogues déclaratifs, et l'embuscade cachée (members + hiddenUntilCombat). */
describe('16-voyage — Scenes produites par buildScene', () => {
  const byId = (id: string) => [scenarioConstruit.scene, ...(scenarioConstruit.extraScenes ?? [])].find((s) => s.id === id)!;

  it('produit les 5 sous-scènes attendues (village + 4 extra), la scène d’entrée = le village', () => {
    expect(scenarioConstruit.scene.id).toBe('test-voyage-village');
    expect((scenarioConstruit.extraScenes ?? []).map((s) => s.id)).toEqual([
      'test-voyage-hameau', 'test-voyage-bourg', 'test-voyage-cite', 'test-voyage-embuscade',
    ]);
  });

  it('village : 14×9, pluie, auberge, départ (3,4), aubergiste + dialogue', () => {
    const v = byId('test-voyage-village');
    expect(v.dimensions).toEqual({ w: 14, h: 9 });
    expect(v.meteo).toEqual({ temps: { id: 'pluie' } });
    expect(v.rest).toEqual({ auberge: true });
    expect(v.entities.find((e) => e.kind === 'heroStart')?.pos).toEqual({ x: 3, y: 4 });
    expect(v.entities.find((e) => e.id === 'aubergiste')?.dialogueId).toEqual({ id: 'dlg-auberge' });
    expect(v.dialogues.find((d) => d.id === 'dlg-auberge')).toBeTruthy();
  });

  it('cité : cercle runique + trigger d’interlude (rect 5,3,3×3)', () => {
    const c = byId('test-voyage-cite');
    expect(c.entities.find((e) => e.id === 'cercle')?.decor?.id).toBe('cercle-runique');
    const interlude = c.triggers.find((t) => t.id === 'interlude')!;
    expect(interlude.rect).toEqual({ x: 5, y: 3, w: 3, h: 3 });
  });

  it('embuscade : 2 gobelins cachés (hiddenUntilCombat) + rencontre surprise « party »', () => {
    const e = byId('test-voyage-embuscade');
    const enc = e.encounters.find((x) => x.id === 'enc-vembuscade')!;
    expect(enc.surprise).toBe('groupe');
    expect(enc.members).toEqual([{ entityId: { id: 'enemy-enc-vembuscade-0' } }, { entityId: { id: 'enemy-enc-vembuscade-1' } }]);
    const gobs = e.entities.filter((x) => x.creature?.id === 'gobelin');
    expect(gobs).toHaveLength(2);
    expect(gobs.every((g) => g.combat?.hiddenUntilCombat === true)).toBe(true);
    expect(gobs.map((g) => g.pos)).toEqual([{ x: 9, y: 3 }, { x: 10, y: 5 }]);
  });
});

describe('16-voyage — intégration Voyage par Étapes', () => {
  it('règle pré-activée → postes résolus, véhicule à coque bâti, météo d’Étape journalisée', () => {
    banc.recomposer(composerLeJeu({ regles: scenario.rules ?? {} }));
    seedBattleRng(7);
    banc.getState().fixerLeGroupe(scenario.construire(idsDeTest, banc.getState().catalogue).party);
    // La LONGUE route part du hameau : on entre à p-hameau pour la prendre en diligence.
    banc.getState().chargerLeProjet({ scenes: [scenarioConstruit.scene, ...(scenarioConstruit.extraScenes ?? [])], entryId: 'test-voyage-hameau', worldMap: scenarioConstruit.worldMap!, projet: null });
    if (scenario.money) distributeCredit(banc.getState, banc.setState, scenario.money, SOURCE_DE_TEST); // bourses du groupe (SOCLE POSSESSIONS #531)
    banc.getState().partirEnVoyage('r-longue', 'diligence', { classeId: 'exterieur' });
    const plan = banc.getState().travelPlan;
    expect(plan?.vehicle?.bodyShape).toBe('vehicule'); // diligence E45/B50
    // Les jets d'Étape du jour sont une cascade influençable (`travelDay`) : la drainer pour que les
    // lignes de postes/Exposition arrivent au journal (comme la halte de nuit du fluvial).
    const joues = draineCascade(banc.getState);
    // Le premier jour ouvre ses Étapes (EDOC 048 l.9) : chacune tire sa Météo (EDOC 052 l.5), puis joue ses postes (EDOC 053 l.5).
    const ouvertes = banc.getState().travelPlan?.etapesOuvertes ?? 0;
    expect(ouvertes, 'prémisse : le premier jour ouvre une Étape au moins').toBeGreaterThan(0);
    const j = banc.getState().journal;
    expect(j.filter((l) => l.sorte === 'donnee' && l.cible.category === 'weatherConditions'), 'la Météo de chaque Étape ouverte est au journal, désignée par sa donnée').toHaveLength(ouvertes);
    expect(joues.filter((k) => k === 'etapePosteEnBande'), 'chaque Étape ouverte joue la bande de ses postes').toHaveLength(ouvertes);
  });
});

describe('16-voyage — lieu « altdorf » : Activités d’Altdorf (ACE Annexe I, #96) atteignables à l’arrivée', () => {

  it('la cité d’arrivée (Altdorf) est le lieu `altdorf` de la carte du monde', () => {
    expect(scenarioConstruit.worldMap!.places.find((p) => p.scene.id === 'test-voyage-cite')?.id).toBe('altdorf');
  });

  it('interludeCatalog : à Altdorf, les Activités gatées `where:[altdorf]` sont proposées', () => {
    banc.setState({ ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('altdorf') }), worldMap: scenarioConstruit.worldMap, massBattle: null });
    const cat = interludeCatalog(banc.getState(), { id: 'heros-de-fixture' });
    expect(cat.some((d) => d.id === 'penitence')).toBe(true);
    expect(cat.some((d) => d.id === 'entrainement-arme-inhabituelle')).toBe(true);
  });

  it('hors d’Altdorf (autre lieu du même voyage), ces Activités disparaissent du catalogue', () => {
    banc.setState({ ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('p-village') }), worldMap: scenarioConstruit.worldMap, massBattle: null });
    const cat = interludeCatalog(banc.getState(), { id: 'heros-de-fixture' });
    expect(cat.some((d) => d.id === 'penitence')).toBe(false);
  });
});

describe('16-voyage — la piste de Federholz mène à l’embuscade du sous-bois', () => {
  afterEach(() => resetDesFixes());

  it('péril tiré → récit d’embuscade → la scène d’embuscade ; franchir la bande ouvre la rencontre', () => {
    setDesFixes(true);
    banc.getState().fixerLeGroupe(scenario.construire(idsDeTest, banc.getState().catalogue).party);
    banc.getState().chargerLeProjet({ scenes: [scenarioConstruit.scene, ...(scenarioConstruit.extraScenes ?? [])], entryId: 'test-voyage-village', worldMap: scenarioConstruit.worldMap!, projet: null });
    banc.getState().partirEnVoyage('r-piste', 'pied');
    // Aucune rencontre du jour (seuil manqué) ; le péril d'auteur de la piste survient.
    const pose: PoseDe = (etape) => (etape.kind === 'rencontreDeVoyageDuJour' ? 1 : etape.kind === AUTHOR_PERIL_KIND ? 1 : undefined);
    draineCascade(banc.getState, 200, pose);
    expect(banc.getState().travelRecap?.then?.kind).toBe('effects');
    banc.getState().fenetreFermer('recitDeVoyage');
    expect(banc.getState().scene?.id).toBe('test-voyage-embuscade');
    naitreDOffice(banc.getState);
    expect(banc.getState().battle).toBeNull();
    poserLeGroupe(banc.getState, banc.setState, { x: 5, y: 4 });
    const ennemis = banc.getState().battle?.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id);
    expect(ennemis).toEqual(['enemy-enc-vembuscade-0', 'enemy-enc-vembuscade-1']);
  });
});
