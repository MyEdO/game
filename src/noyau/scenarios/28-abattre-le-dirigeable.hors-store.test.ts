import { HEROS_DE_SCENARIO } from '../../scenes/test-scenarios/_heros';
import { beforeEach, describe, expect, it } from 'vitest';
import { hasCondition } from '../../engine/conditions';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { critiquesDeNavireDe } from '../../engine/journal.testkit';
import type { Combatant } from '../../engine/types';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/28-abattre-le-dirigeable';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { draineCascade, type PoseDe } from '../cascade.testkit';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancerLeRoundDu } from '../ouvertureDuTour.testkit';
import { idDeLAttaque, lancerLAttaque } from '../attaque.testkit';

/** « Abattre le dirigeable », du premier tir à la victoire. EER 014 l.49-66, l.109-111 ; DPG 29 l.21 */
const COQUE = 'enemy-dirigeable-0', PILOTE = 'enemy-dirigeable-1';
const TIREURS = ['enemy-dirigeable-2', 'enemy-dirigeable-3'];
const [SOLDAT, CHASSEUR, REPURGATEUR] = (['soldat', 'chasseur', 'repurgateur'] as const).map((cle) => HEROS_DE_SCENARIO[cle].id);

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const emplacements = () => critiquesDeNavireDe(g().battle!.log.map((l) => l.entree)).map((c) => c.localisation);

/** `tireur` tire sur `cible` de la pièce qu'il sert, sinon de son arme à distance, son d100 à `jet` ; les dés qui suivent tombent selon `poser`. */
function tirer(tireur: string, cible: string, jet: number, poser?: PoseDe): void {
  donnerUnTourNeuf(banc, tireur);
  if (lu(tireur).mannedPoste) g().armerLAttaque('poste');
  cliquerSurLeCombattant(g, cible, { confirm: true });
  if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', cible);
  expect(g().refus?.raison).toBeUndefined();
  lancerLAttaque(g());
  g().jetImposerLeResultat('cascade', jet, idDeLAttaque(g()));
  g().jetValider('cascade');
  draineCascade(g, 60, poser);
}

describe('Scénario Abattre le dirigeable', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    lancerLeScenario(g, banc.setState, lancementDuScenario(scenario, idsDeTest, g().catalogue));
    lancerLeRoundDu(banc);
    banc.abandonner();
    mettreLeMJ(banc);
  });

  it('s’ouvre sur un appareil en vol, son équipage au pont, la baliste servie', () => {
    expect([COQUE, PILOTE, ...TIREURS].map((id) => lu(id).altitude)).toEqual([90, 90, 90, 90]);
    expect([PILOTE, ...TIREURS].map((id) => lu(id).station)).toEqual(['pont', 'pont', 'pont']);
    expect(lu(SOLDAT).mannedPoste?.item.trappingId).toBe('baliste');
  });

  it('deux Coups Critiques suffisent : touché de côté, il descend, s’écrase, son équipage tombe, il faut encore le vaincre au sol', () => {
    const chute = (pieds: number): PoseDe => (e, rangee) => (e.kind === 'altitudePerdue' ? pieds : rangee ? (rangee.id === PILOTE ? 1 : 96) : undefined);
    const avant = lu(COQUE).wounds.current;
    tirer(SOLDAT, COQUE, 11, chute(12));
    expect([emplacements(), lu(COQUE).altitude, lu(COQUE).wounds.current < avant]).toEqual([['ballon'], 78, true]);
    tirer(CHASSEUR, COQUE, 66, chute(13));
    expect(emplacements()).toEqual(['ballon', 'moteur']);
    expect([hasCondition(lu(COQUE), 'ecrase', g().catalogue), lu(COQUE).altitude, lu(PILOTE).altitude]).toEqual([true, undefined, undefined]);
    expect(TIREURS.map((id) => lu(id).wounds.current), 'vingt mètres de chute').toEqual([0, 0]);
    expect([isOutOfAction(lu(PILOTE), g().catalogue), g().battle!.over ?? null], 'la chute de l’appareil ne gagne pas seule').toEqual([false, null]);
    const mortel: PoseDe = (e) => (e.de?.spec.sides === 100 ? 100 : undefined);
    tirer(REPURGATEUR, PILOTE, 1, mortel);
    for (const cible of [PILOTE, ...TIREURS]) for (let i = 0; i < 4 && !g().battle!.over && !isOutOfAction(lu(cible), g().catalogue); i++) tirer(CHASSEUR, cible, 1, mortel);
    expect(g().battle!.over?.groupe).toBe('victoire');
  });
});
