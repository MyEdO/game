import { idDeLActeur } from '../monde/acteurDeScene';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { scenario } from '../../scenes/test-scenarios/45-breche-au-canon';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { qualityInstance } from '../../data/schemas/catalogue/objets';
import { crewedTeamIndice } from '../../engine/qualities/dispatch';
import { servingCrewPresent } from '../monde/shipPostes';
import { areteDessinee } from '../monde/aretes';
import { cretesDesFacades } from '../monde/volume/creneaux';
import { creerPartie, etatInitialDuJeu, activeCombatant, type Jeton, type Partie, type ResultatDeLAppel } from '../index';
import type { WallSeg } from '../monde/scene';
import { composerLeJeu } from '../../hote/catalogue';
import { stepReady } from '../jetDeLEtape';
import { draineEtapes } from '../cascade.testkit';

const CAT = catalogueDuBanc();

const scenarioConstruit = scenario.construire(idsDeTest, CAT);

/** Graine de la démonstration : la porte y passe en brèche au Round 1 (mesure des graines 2 à 13 au rendu de #4187). */
const GRAINE = 2;
const ROUNDS_MAX = 3;

/** Effectif d'Équipe de la pièce `trappingId` (Qualité `arme-d-equipe`, AA 79 l.11-16). */
const equipeDe = (trappingId: string): number =>
  crewedTeamIndice({ qualities: entreeDe('siegeEngines', trappingId, catalogueDuProcessus())!.qualities.map(qualityInstance) });

const herse = (walls: readonly WallSeg[] | undefined): WallSeg[] => (walls ?? []).filter((w) => w.structure === 'porte-de-ville');

/**
 * La partie du scénario à la graine `graine`, groupe PASSIF (chaque héros finit son tour sans agir), jouée par le flux
 * du jeu (`creerPartie`, lancement du scénario, jetons repris dans l'ordre), jusqu'à `fini` ou la fin du combat.
 */
function jouerPassif(graine: number, fini: (p: Partie) => boolean): Partie {
  const partie = creerPartie(etatInitialDuJeu(), { graine, catalogue: composerLeJeu({ regles: scenario.rules ?? {} }), cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} });
  const file: Jeton[] = [];
  const suivre = (r: ResultatDeLAppel): void => { for (const e of r.evenements) if (e.type === 'programme') file.push(e.jeton); };
  suivre(partie.lancer(lancementDuScenario(scenario, partie.etat().forgerUnId, partie.etat().catalogue)));
  for (let pas = 0; pas < 2000; pas++) {
    const s = partie.etat();
    if (!s.battle || s.battle.over || fini(partie)) return partie;
    if (file.length) suivre(partie.reprendre(file.shift()!));
    else if (s.pendingCascade) {
      const { participants, cursor } = s.pendingCascade;
      const etape = cursor < participants.length ? participants[cursor] : undefined;
      const aJeter = etape?.participants?.find((r) => !r.result);
      suivre(partie.envoyer(aJeter ? { type: 'jetLancer', args: ['cascadeEnBande', aJeter.id] }
        : { type: !etape ? 'fenetreFermer' : stepReady(etape, s) ? 'jetValider' : 'jetLancer', args: ['cascade'] }));
    }
    else if (s.pendingRoundStart) suivre(partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] }));
    else if (activeCombatant(s.battle)?.camp === 'groupe' && !activeCombatant(s.battle)?.aiControlled) suivre(partie.envoyer({ type: 'terminerLeTour', args: [] }));
    else throw new Error(`partie bloquée au Round ${s.battle.round} : tour de ${activeCombatant(s.battle)?.id}`);
  }
  throw new Error('plafond de gestes atteint');
}

describe('Brèche au canon (breche-au-canon)', () => {
  it('UNE seule arête de porte, à la bouche N de la case `D`', () => {
    const portes = herse(scenarioConstruit.scene.walls);
    expect(portes.map((w) => [w.x, w.y, w.side])).toEqual([[7, 9, 'N']]);
  });

  it('la courtine couronnée sur sa face N, hors la bouche de la porte, que la porte de ville couronne elle-même (#6529)', () => {
    const s = scenarioConstruit.scene;
    expect(cretesDesFacades(s, CAT).map((c) => [c.arete.x, c.arete.y, c.arete.side, c.arete.z]))
      .toEqual(Array.from({ length: s.dimensions.w }, (_, x) => x).filter((x) => x !== 7).map((x) => [x, 9, 'N', 1]));
  });

  it('ÉQUIPES COMPLÈTES : chaque pièce a l’effectif de sa Qualité, tous servants qualifiés (AA 79 l.5, AA 79 l.11-16)', () => {
    const affuts = scenarioConstruit.scene.entities.filter((e) => e.postes?.length);
    expect(affuts.length).toBeGreaterThan(0);
    const banc = ouvrirLeBanc();
    banc.setState({ party: scenario.construire(idsDeTest, banc.getState().catalogue).party });
    banc.getState().lancerLaScene(scenarioConstruit.scene);
    banc.getState().lancerLeCombat(scenario.autoCombat!);
    draineEtapes(banc.getState);
    const b = banc.getState().battle!;
    for (const affut of affuts) {
      const poste = affut.postes![0];
      const requis = equipeDe(poste.engin.id);
      expect(poste.servants?.length, `${affut.id} : équipe déclarée`).toBe(requis);
      const chef = b.combatants.find((c) => c.id === idDeLActeur(banc.getState().party, poste.servants![0]))!;
      expect(chef.mannedPoste?.item.trappingId, `${chef.id} sert la pièce`).toBe(poste.engin.id);
      expect(servingCrewPresent(chef, b.combatants), `${affut.id} : servants qualifiés présents`).toBe(requis);
    }
  });

  it('BRÈCHE : la batterie menée par l’IA abat la porte en 3 Rounds au plus, groupe passif (#4187)', () => {
    const enBreche = (p: Partie) => herse(p.etat().scene?.walls).some((w) => areteDessinee(p.etat().scene!, w).piece === 'breche');
    const partie = jouerPassif(GRAINE, (p) => enBreche(p) || (p.etat().battle?.round ?? 0) > ROUNDS_MAX);
    try {
      const round = partie.etat().battle?.round;
      expect(enBreche(partie), `porte debout au Round ${round}`).toBe(true);
      expect(round).toBeLessThanOrEqual(ROUNDS_MAX);
    } finally {
      partie.fermer();
    }
  });
});
