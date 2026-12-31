/**
 * « La Barge du Sel » BOUT EN BOUT, au store (#684 gating de carte + #717 cadre de chapitre) : le
 * chapitre s'ouvre, le cap pris sur les planches OUVRE la traversée, et l'accostage FERME le
 * chapitre. Aucune donnée de fixture — la campagne committée est le sujet.
 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { idsDeTest, type ConditionCtx } from '../../../src/noyau/moteur.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { creerPartie } from '../../../src/noyau/partie';
import { tousLesHerosDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { routesFrom, visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { campagnes } from '../campagnes';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';

let banc: Banc;
// Le groupe qui part : un pré-tiré (un groupe vide ne se lance pas, `refusDeLancer`).
beforeEach(() => { banc = ouvrirLeBanc({ etat: { party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) } }); });

const barge = paquetDuJeu(campagnes.find((c) => c.id === 'barge-du-sel')!);
const CAP = 'sel-cap-donne';
const ACCOSTE = 'sel-ilot-accoste';

const get = () => banc.getState();
/** Contexte de Condition tel que la carte le voit en jeu (drapeaux courants + horloge). */
const ctx = (): ConditionCtx => ({ flags: get().flags, gameTime: get().gameTime });

beforeEach(() => {
  expect(poserLaCampagne(banc.getState, campagneDuJeu(campagnes.find((c) => c.id === 'barge-du-sel')!), barge.scenes[0].id)).toBeNull();
});

describe('chapitre « La Barge du Sel » — de l’ouverture à la clôture, sur la donnée committée', () => {
  it('l’ouverture cérémonielle s’arme au chargement du paquet et pose la borne du chapitre', () => {
    expect(get().pendingOuverture?.titre).toBe(barge.narratif.ouverture!.titre);
    expect(get().chapitreDepuis).toBeNull();
    banc.getState().fenetreValider('ouverture');
    expect(get().pendingOuverture).toBeNull();
    expect(get().chapitreDepuis).not.toBeNull();
  });

  it('le cap se prend SUR LES PLANCHES : au premier pas la traversée est encore fermée, au rang 5 elle s’ouvre', () => {
    banc.getState().fenetreValider('ouverture');
    const carte = get().worldMap!;

    poserLeGroupe(banc.getState, banc.setState, { x: 2, y: 4 }); // un pas dans le sable : le départ s'énonce, pas le cap
    expect(get().flags[CAP]).toBeFalsy();
    expect(visiblePlaces(carte, ctx()).map((p) => p.id)).toEqual(['quai-du-sel']);
    expect(routesFrom(carte, lieuDeTest('quai-du-sel'), ctx())).toEqual([]);

    poserLeGroupe(banc.getState, banc.setState, { x: 2, y: 5 }); // les planches d'embarquement
    expect(get().flags[CAP]).toBe(true);
    expect(visiblePlaces(carte, ctx()).map((p) => p.id)).toEqual(['quai-du-sel', 'ilot-du-sel']);
    expect(routesFrom(carte, lieuDeTest('quai-du-sel'), ctx()).map((r) => r.id)).toEqual(['route-quai-ilot']);
  });

  it('ARRIVER ne suffit pas : le drapeau d’accostage se pose au premier PAS sur l’îlot, et le récap s’arme là', () => {
    banc.getState().fenetreValider('ouverture');
    poserLeGroupe(banc.getState, banc.setState, { x: 2, y: 5 });

    banc.getState().quitterLaScene('barge-du-sel-ilot');

    // NON-VACUITÉ D'ABORD : le groupe accosté se tient bel et bien DANS le rect du trigger d'arrivée.
    // Sans cette borne, un rect qui rétrécirait hors du point d'arrivée rendrait le « pas encore
    // déclenché » ci-dessous vert pour une raison FAUSSE : rien à déclencher, au lieu de rien relu.
    const rect = get().scene!.triggers.find((t) => t.id === 'barge-du-sel-arrivee')!.rect;
    const pos = get().partyPos;
    expect(
      pos.x >= rect.x && pos.x < rect.x + rect.w && pos.y >= rect.y && pos.y < rect.y + rect.h,
      `le groupe accoste en (${pos.x},${pos.y}), hors du rect du trigger d’arrivée ${JSON.stringify(rect)}.`,
    ).toBe(true);

    // Un trigger de scène n'est relu que par `deplacerLeGroupe` (`checkTriggers` n'a pas d'autre appelant) :
    // le groupe qui vient d'accoster n'a rien déclenché — le chapitre n'est PAS clos à l'arrivée.
    expect(get().flags[ACCOSTE]).toBeFalsy();
    expect(get().pendingChapterRecap).toBeNull();

    // Le pas est un verbe de la partie : la clôture se relit à sa fin (`relireLesConditionsDEtat`).
    const partie = creerPartie(get(), ENTREES_DU_BANC);
    try {
      partie.envoyer({ type: 'cliquerLaCase', args: [{ x: 3, y: 2 }] });
      expect(partie.etat().flags[ACCOSTE]).toBe(true);

      const recap = partie.etat().pendingChapterRecap!;
      expect(recap.titre).toBe(barge.narratif.clotures[0].titre);
      expect(recap.objectifs.length).toBeGreaterThanOrEqual(1); // l'objectif du convoyage, soldé à l'accostage
      expect(recap.lieux).toEqual(['Le quai de départ', 'L’îlot du sel']); // les deux lieux, l'îlot révélé
    } finally {
      partie.fermer();
    }
  });
});
