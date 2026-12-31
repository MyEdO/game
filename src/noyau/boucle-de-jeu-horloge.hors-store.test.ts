/** L'horloge de la partie au banc du noyau. */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { effetDArgentDuGroupe, flowFromEffects } from './monde/flow';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { emptyScene } from './monde/scene';
import { advanceTurn } from './combat/passageDuTour';
import { campaignStart, MINUTES_PER_DAY } from '../engine/clock';
import { TIME_COST } from '../engine/timeCost';
import { applyEffects } from './effets/effets';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { banc, poserLeBancDeJeu } from './boucleDeJeu.testkit';

poserLeBancDeJeu();

describe('Horloge in-game — gameTime + avancerLeTemps (Phase T1)', () => {
  it('avancerLeTemps fait avancer gameTime (depuis le départ de campagne)', () => {
    banc.setState({ gameTime: campaignStart() });
    banc.getState().avancerLeTemps(90); // +1h30
    expect(banc.getState().gameTime).toBe(campaignStart() + 90);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY); // +1 jour
    expect(banc.getState().gameTime).toBe(campaignStart() + 90 + MINUTES_PER_DAY);
  });

  it('avancerLeTemps est un no-op si minutes ≤ 0', () => {
    banc.setState({ gameTime: campaignStart() });
    banc.getState().avancerLeTemps(0);
    banc.getState().avancerLeTemps(-30);
    expect(banc.getState().gameTime).toBe(campaignStart());
  });
});

describe('« Tout est horodaté » — branchements TIME_COST (Phase T1)', () => {
  it('fouiller (exploration) avance le temps de TIME_COST.search, une seule fois', () => {
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'fouille-temps';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({ id: 'cadavre', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Cadavre', usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([effetDArgentDuGroupe({ gold: 1 })]) }] } });
    banc.setState({ party: [combattantDeTest({ id: 'a', label: 'A', xp: 0, wounds: blessuresDeBase(12), conditions: [] })] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 }, gameTime: campaignStart() });

    banc.getState().interagirAvecLEntite('cadavre');
    expect(banc.getState().gameTime).toBe(campaignStart() + TIME_COST.search);
    // Re-fouille : retour anticipé (déjà fouillé) → aucun nouvel avancement.
    banc.getState().interagirAvecLEntite('cadavre');
    expect(banc.getState().gameTime).toBe(campaignStart() + TIME_COST.search);
  });

  it('clôturer un dialogue par une réponse sans suite avance le temps de TIME_COST.dialogue (idempotent)', () => {
    banc.setState({
      gameTime: campaignStart(), screen: 'campaign',
      dialogue: { dialogue: { id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [{ id: 'adieu', label: 'Adieu' }] }] }, nodeId: 'n' } as any,
    });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'adieu');
    expect(banc.getState().dialogue).toBeNull();
    expect(banc.getState().gameTime).toBe(campaignStart() + TIME_COST.dialogue);
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'adieu');
    expect(banc.getState().gameTime).toBe(campaignStart() + TIME_COST.dialogue);
  });

  it('franchir un Round de combat avance le temps de TIME_COST.combatRound', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    b.combatants.forEach((c) => { c.fortune = 0; }); // neutralise la pré-emption Chance
    banc.setState({ battle: { ...b, turn: b.order.length - 1 }, gameTime: campaignStart() });
    advanceTurn(banc.getState, banc.setState); // dernier tour → advanceTurn franchit le Round
    expect(banc.getState().gameTime).toBe(campaignStart() + TIME_COST.combatRound);
  });

  it('sceneTransition reste à 0 (intérieur) — le point d’appel existe (seam #T2), sans avancer le temps', () => {
    expect(TIME_COST.sceneTransition).toBe(0); // avancerLeTemps(0) = no-op ; paramétrable pour l'extérieur/voyage
  });
});

describe('Effet setTime — forcer l’heure du jour (jour/nuit via trigger, #T1c)', () => {
  const dayAt = (h: number) => campaignStart() - (campaignStart() % MINUTES_PER_DAY) + h * 60; // un jour donné, à h:00

  it('setTime phase nuit depuis 14:00 → avance à la prochaine 22:00 (8 h)', () => {
    banc.setState({ gameTime: dayAt(14) });
    applyEffects(banc.getState, banc.setState, [{ type: 'setTime', phase: 'nuit' }]);
    expect(banc.getState().gameTime).toBe(dayAt(14) + 8 * 60);
  });
  it('setTime heure précise 02:00 depuis 23:00 → saute en avant (3 h, lendemain)', () => {
    banc.setState({ gameTime: dayAt(23) });
    applyEffects(banc.getState, banc.setState, [{ type: 'setTime', heure: 2 }]);
    expect(banc.getState().gameTime).toBe(dayAt(23) + 3 * 60);
  });
  it('setTime `dans` 60 minutes → une heure plus tard, à toute heure', () => {
    const avant = banc.getState().gameTime;
    applyEffects(banc.getState, banc.setState, [{ type: 'setTime', dans: 60 }]);
    expect(banc.getState().gameTime - avant).toBe(60);
  });

  it('setTime sur la phase déjà courante → no-op (temps ne recule jamais)', () => {
    banc.setState({ gameTime: dayAt(22) }); // déjà au début de 'nuit'
    applyEffects(banc.getState, banc.setState, [{ type: 'setTime', phase: 'nuit' }]);
    expect(banc.getState().gameTime).toBe(dayAt(22));
  });
});
