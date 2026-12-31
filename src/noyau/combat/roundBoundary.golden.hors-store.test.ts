import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { advanceTurn } from './passageDuTour';
import { createHero } from '../../engine/character';
import { seedBattleRng, battleRng } from '../battleRng';
import { poserLEtat } from '../../engine/poseDesEtats';
import { testScene } from '../../scenes/scene.testkit';
import { donneeDe, faitDEtat } from '../../engine/journal.testkit';
import { COND } from '../../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * GOLDEN d'ordre de franchissement de Round (filet anti-régression du plan d'archi) : combat
 * déterministe, un combattant Empoisonné (exerce `endOfRound` + le RNG), Round franchi de force →
 * on fige (a) la séquence EXACTE des lignes de journal produites par le franchissement et (b) la
 * position du RNG après coup. Les hooks `roundBoundary` d'`advanceTurn` DOIVENT garder ce snapshot
 * byte-pour-byte (ordre + tirages préservés).
 */
describe('GOLDEN — séquence de franchissement de Round (advanceTurn)', () => {
  it('lignes de journal + position RNG inchangées', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    seedBattleRng(777);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const enemy = b.combatants.find((c) => c.camp === 'ennemis')!;
    poserLEtat(enemy, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null }); // exerce endOfRound (dégâts périodiques + RNG)
    const beforeLen = banc.getState().battle!.log.length;
    seedBattleRng(424242); // RNG du franchissement fixé, indépendant du setup
    banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.length - 1 } });
    advanceTurn(banc.getState, banc.setState);
    const after = banc.getState().battle!;
    const lines = after.log.slice(beforeLen).map((e) => [e.kind, donneeDe(e.entree)]);
    const rngProbe = battleRng().int(1, 100);
    expect({ lines, rngProbe }).toEqual({
      lines: [
        ['round', { sorte: 'jalon', jalon: { flux: 'combat', moment: 'round', round: 2 } }],
        ['etat', expect.objectContaining({ genre: 'blessures', cible: enemy.id, valeur: -1, mitigation: 'sans' })],
        ['etat', { sorte: 'jet', camp: { nom: 'Dider Rudlos', sujet: { teste: { skill: { id: 'resistance' } }, difficulte: 'intermediaire', precision: { entite: { kind: 'etat', id: 'empoisonne' }, libelle: 'Résistance à l’Empoisonné' } }, roll: 13, cible: 20, dr: 1 }, reussi: true }],
        ['etat', faitDEtat(enemy.id, COND.empoisonne, -1)],
        ['etat', faitDEtat(enemy.id, COND.extenue)],
      ],
      rngProbe: 24,
    });
  });

  it('le Test de fin de Round d’un État nomme la situation que sa donnée lui donne (#4911, etats.json « Résistance au Sonné »)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    seedBattleRng(777);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const enemy = banc.getState().battle!.combatants.find((c) => c.camp === 'ennemis')!;
    poserLEtat(enemy, COND.sonne, 1, catalogueDuProcessus());
    const beforeLen = banc.getState().battle!.log.length;
    seedBattleRng(424242);
    banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.length - 1 } });
    advanceTurn(banc.getState, banc.setState);
    expect(banc.getState().battle!.log.slice(beforeLen).map((e) => donneeDe(e.entree))).toEqual([
      { sorte: 'jalon', jalon: { flux: 'combat', moment: 'round', round: 2 } },
      { sorte: 'jet', camp: { nom: 'Dider Rudlos', sujet: { teste: { skill: { id: 'resistance' } }, difficulte: 'intermediaire', precision: { entite: { kind: 'etat', id: 'sonne' }, libelle: 'Résistance au Sonné' } }, roll: 13, cible: 20, dr: 1 }, reussi: true },
      faitDEtat(enemy.id, COND.sonne, -1),
      faitDEtat(enemy.id, COND.extenue),
    ]);
  });
});
