/**
 * #7465 — le scénario « Les familiers » joué par ses gestes, sans poser d'état : le Rituel de Liese à l'intermède et
 * l'Activité qu'elle offre à son familier, le combat où il entre, puis le chat que Hedda dresse et se lie.
 * VDM 12 l.137-173, VDM 13 l.15-26 ; ADE3 68 l.5-41 ; ADE3 70 l.7-23
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { activityById } from '../../engine/activities';
import { estNeeEnPersonnage, partageLaVie, type Possession } from '../../engine/possession';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/familiers';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceEtapeCascade, draineCascade } from '../cascade.testkit';
import { clore, confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from '../interlude.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { inBattleId } from '../monde/combatants';
import { offreDe } from '../verdictsDInterlude/offre';
import { refusDeLActivite } from '../verdictsDInterlude/apprentissage';
import { idDeLIncantation, jeterLIncantation } from '../incantation.testkit';

type Bete = Possession & { nature: 'bete' };
const [LIESE, HEDDA] = ['liese', 'hedda'];
const REUSSI = 5;

function ouvrir(catalogue = catalogueDuBanc()): Banc {
  const b = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue });
  lancerLeScenario(b.getState, b.setState, lancementDuScenario(scenario, idsDeTest, b.getState().catalogue));
  draineCascade(b.getState);
  return b;
}
/** Répond `choix` à Griet, comme le joueur. */
function repondreAGriet(b: Banc, choix: string): void {
  b.actions.interagirAvecLEntite('griet');
  b.actions.fenetreChoisir('dialogue', 'reponse', choix);
  expect(b.getState().refus).toBeNull();
}
const bete = (b: Banc, ownerId: string) => garanti(b.getState().possessions.find((p): p is Bete => p.nature === 'bete' && p.ownerId === ownerId), ownerId, 'bête');
const etape = (b: Banc) => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const jouer = (b: Banc, choix?: string) => avanceEtapeCascade(b.getState, (e) => (e.target != null ? REUSSI : undefined), () => choix);

/** Focalise tant que le tour le propose, puis incante ; rend le nombre de Focalisations. VDM 12 l.3-13 */
function focaliserEtIncanter(b: Banc): number {
  let n = 0;
  for (; etape(b)!.defaultChoice === 'focaliser'; n++) { jouer(b, 'focaliser'); jouer(b); expect(etape(b)?.kind).toBe('tourDuRituel'); }
  jouer(b, 'incanter');
  jeterLIncantation(b.getState());
  b.actions.jetImposerLeResultat('cascade', REUSSI, idDeLIncantation(b.getState()));
  b.actions.jetValider('cascade');
  return n;
}
/** Ouvre l'intermède chez Griet, et tire ses Événements. */
function ouvrirLIntermede(b: Banc): void {
  repondreAGriet(b, 'intermede');
  tirerSansEffet(b.getState);
  expect(b.getState().interlude?.phase).toBe('activities');
}
/** Liese crée son familier de combat à l'intermède ouvert. */
function creerLeFamilier(b: Banc): Bete {
  pratiquer(b.getState, LIESE, 'accomplir-un-rituel', { spellId: 'creer-un-familier' });
  for (const [genre, choix] of [['categorieDuRituel', 'familier-de-combat'], ['receptacleDuRituel', undefined], ['traitsDuRituel', 'commencer'], ['choixDeclenche', 'destin']] as const) {
    expect(etape(b)?.kind).toBe(genre);
    jouer(b, choix ?? etape(b)!.options!.find((o) => !o.refus)!.key);
  }
  expect(focaliserEtIncanter(b), 'le Rituel se démontre sans attendre').toBeLessThanOrEqual(2);
  expect(etape(b)?.kind).toBe('cederAuFamilier');
  jouer(b, 'rien');
  expect(etape(b)?.kind).toBe('naissanceDuFamilier');
  jouer(b, 'garder');
  draineCascade(b.getState);
  return bete(b, LIESE);
}

describe('scénario « Les familiers »', () => {
  it.each([['4e', catalogueDuBanc], ['5e', catalogueDuJeu5e]] as const)('se charge sous le cœur %s, sans familier d’avance', (_, catalogue) => {
    const b = ouvrir(catalogue());
    expect([b.getState().party.map((h) => h.id), b.getState().possessions, b.getState().scene?.id]).toEqual([[LIESE, HEDDA], [], 'test-familiers']);
  });

  it('Liese crée son familier, lui offre une Activité, et il entre au combat suivant', () => {
    const b = ouvrir();
    ouvrirLIntermede(b);
    const ne = creerLeFamilier(b);
    expect(ne).toMatchObject({ ref: { id: 'familier-de-combat' }, ownerId: LIESE });
    expect(estNeeEnPersonnage(ne)).toBe(true);

    pratiquer(b.getState, LIESE, 'ameliorer-un-familier', { animalUid: ne.uid });
    confirmerLeTestDuFlow(b, true, 1);
    expect(offreDe(b.getState(), ne.uid, 'entrainement')).toBe(0);
    expect(refusDeLActivite(b.getState(), ne.uid, activityById('entrainement', b.getState().catalogue)!)).toBeNull();
    clore(b);

    repondreAGriet(b, 'combat');
    draineCascade(b.getState);
    b.abandonner();
    expect(inBattleId(b.getState().battle, ne.uid)).toMatchObject({ camp: 'groupe', id: ne.uid });
  });

  it('Hedda dresse le chat, s’harmonise à lui pendant l’intermède, puis se le lie', () => {
    const b = ouvrir();
    repondreAGriet(b, 'chat');
    const { uid } = bete(b, HEDDA);
    ouvrirLIntermede(b);
    pratiquer(b.getState, HEDDA, 'dressage', { animalUid: uid, disciplineId: 'dresse-dompte' });
    expect(etape(b)?.kind).toBe('bonusDeDressage');
    draineCascade(b.getState);
    clore(b);
    b.actions.incanterLeSort(HEDDA, 'lien-spirituel');
    expect(b.getState().refus).toBeNull();
    expect(focaliserEtIncanter(b)).toBeLessThanOrEqual(3);
    expect(etape(b)?.kind).toBe('naissanceDuFamilier');
    jouer(b, 'garder');
    draineCascade(b.getState);
    const lie = bete(b, HEDDA);
    expect([estNeeEnPersonnage(lie), partageLaVie(lie, b.getState().catalogue)]).toEqual([true, true]);
  });
});
