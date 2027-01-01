/**
 * LES CONCURRENTS D'UNE ENTREPRISE (MyEdO/game#5481) : l'Événement qui en installe un ou le fait grandir, l'employé qu'il
 * prend à l'interlude suivant, ceux qu'on lui débauche ou qu'on intimide, les niveaux qu'il perd et sa fermeture, la bande
 * rivale. ADE3 09 l.31 ; ADE3 12 l.33-35, l.59
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { activityById } from '../engine/activities';
import type { Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, poseSansEffet } from './cascade.testkit';
import { applyEffects, runFlow } from './effets/effets';
import { conditionCtxDe } from './bourseFlow';
import { confirmerLeTestDuFlow } from './interlude.testkit';
import { dechoir } from './developpement';
import { refusDePrendreLOffre } from './lieuFlow';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { ASSOCIE, CATALOGUE, CLAN, PATRON, PLEINE, REF, VILLE, gens, honnetes, humeurs, jouerOps, monter } from './personnel.testkit';
import { rivalDeLEntreprise } from './rivaux';
import { OFFRE_QUI_MET_AU_TRAVAIL } from './worldMap';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { bibliothequeDe, composer, type Composition } from '../data/schemas/catalogue/catalogue';
import { combatTestPenaltyParts } from '../engine/porteeDUnTest';
import { evalCondition } from '../engine/conditionsDuFlux';
import { garanti } from '../lib/garanti';

const NOUVELLE_CONCURRENCE = 15;
const DEBAUCHER = 'debaucher-chez-un-concurrent';
const INTIMIDER = 'intimider-un-concurrent';
const FRAPPER = 'envoyer-ses-gros-bras';

beforeEach(resetSceneRegistry);

/** L'établissement du concurrent, ou `undefined`. */
const rival = (banc: Banc) => {
  const ref = rivalDeLEntreprise(banc.getState(), REF);
  return ref && banc.getState().worldMap!.places.find((p) => p.id === ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement);
};
/** Le niveau du concurrent et ses gens, par poste ; `null` : il n'y en a pas. */
const etat = (banc: Banc) => {
  const service = rival(banc);
  return service ? [service.niveau, Object.fromEntries((service.marques ?? []).map((m) => [m.id, m.compte ?? 1]))] : null;
};
/** Ouvre l'interlude suivant de `banc`, ses dés de table posés sans effet, le Test qu'il demande réussi ou raté. */
function enInterlude(banc: Banc, reussi = true): Banc {
  banc.setState({ screen: 'interlude', interlude: null });
  banc.actions.ouvrirLInterlude(1);
  for (let p = banc.getState().pendingCascade; p; p = banc.getState().pendingCascade) {
    if (p.participants[p.cursor]?.kind === 'testDeScene') confirmerLeTestDuFlow(banc, reussi, 0);
    else avanceEtapeCascade(banc.getState, poseSansEffet);
  }
  return banc;
}
/** Les Tests de la séquence ouverte. */
const etapesDeTest = (banc: Banc) => banc.getState().pendingCascade?.participants.filter((e) => e.kind === 'testDeScene').length ?? 0;
const ouvert = (monte?: Parameters<typeof monter>[0]) => enInterlude(monter(monte));
const evenement = (banc: Banc) => jouerOps(banc, [{ op: 'rangeeDeTable', table: { id: 'evenements-d-entreprise' }, value: NOUVELLE_CONCURRENCE }]);
/** Lance l'Activité `id` du patron, son Test réussi ou raté à `sl` DR, jusqu'au premier dé qu'elle demande ensuite. */
function lancer(banc: Banc, id: string, sl: number, reussi = true): void {
  const { flow } = garanti(activityById(id, CATALOGUE), id, 'Activité');
  runFlow(banc.getState, banc.setState, garanti(flow, id, 'Flow de l’Activité'), id, { heroId: PATRON });
  confirmerLeTestDuFlow(banc, reussi, sl);
}
/** Joue l'Activité `id` du patron jusqu'au bout. */
function pratiquer(banc: Banc, id: string, sl: number, reussi = true): Banc {
  lancer(banc, id, sl, reussi);
  draineCascade(banc.getState, 50, () => 1);
  return banc;
}
const ouverte = (banc: Banc, id: string): boolean => {
  const { when } = garanti(activityById(id, CATALOGUE), id, 'Activité');
  const s = banc.getState();
  return evalCondition(garanti(when, id, 'condition de l’Activité'), { ...conditionCtxDe(s), party: s.party.filter((h) => h.id === PATRON) });
};

describe('un concurrent s’installe (ADE3 09 l.31)', () => {
  it('dans la ville, au niveau de l’Entreprise, avec ses gens ; tiré de nouveau, il monte d’un niveau', () => {
    const banc = evenement(ouvert({ niveau: 2, marques: PLEINE }));
    expect(etat(banc)).toEqual([2, { arpetes: 1, veilleurs: 2 }]);
    evenement(banc);
    expect(etat(banc)).toEqual([3, { maitres: 1, arpetes: 1, veilleurs: 2 }]);
    evenement(banc);
    expect([etat(banc)?.[0], banc.getState().worldMap!.places[0].services?.length]).toEqual([3, 2]);
  });
  it('ses gens ne disent leur Conscience à personne, et n’obéissent pas aux héros', () => {
    const banc = evenement(ouvert({ niveau: 2, marques: PLEINE }));
    const chez = garanti(rival(banc), VILLE, 'concurrent');
    expect(chez.marques?.some((m) => m.conscience !== undefined)).toBe(false);
    expect(refusDePrendreLOffre(banc.getState(), chez.id, OFFRE_QUI_MET_AU_TRAVAIL)).not.toBeNull();
  });
  it('à chaque interlude suivant, un Test de Commandement raté lui laisse un employé', () => {
    const suivant = (reussi: boolean) => {
      const banc = evenement(ouvert({ niveau: 2, marques: PLEINE }));
      const restants = [1, 2].map(() => {
        enInterlude(banc, reussi);
        return Object.values(gens(banc)).reduce((a, b) => a + b, 0);
      });
      return [restants, Object.values(banc.getState().entreprises)[0].suites?.length];
    };
    expect([suivant(true), suivant(false)]).toEqual([[[3, 3], 1], [[2, 1], 1]]);
  });
  it('sans employé à perdre, aucun Test ; le patron absent, la menace attend son retour', () => {
    const seul = evenement(ouvert());
    seul.setState({ screen: 'interlude', interlude: null });
    seul.actions.ouvrirLInterlude(1);
    expect(etapesDeTest(seul)).toBe(0);
    const banc = evenement(ouvert({ niveau: 2, marques: PLEINE }));
    const { party } = banc.getState();
    banc.setState({ party: party.filter((h) => h.id !== PATRON) });
    enInterlude(banc, false);
    const absent = Object.values(gens(banc));
    banc.setState({ party });
    enInterlude(banc, false);
    expect([absent, Object.values(gens(banc)).reduce((a, b) => a + b, 0)]).toEqual([[1, 2], 2]);
  });
  it('il n’engage que ceux qui lui manquent ; les autres s’en vont', () => {
    const banc = evenement(ouvert({ niveau: 2, marques: PLEINE }));
    enInterlude(banc, false);
    enInterlude(banc, false);
    expect(etat(banc)).toEqual([2, { arpetes: 1, veilleurs: 2 }]);
  });
  it('l’établissement que tient un héros ou la compagnie du groupe n’est pas un concurrent', () => {
    const banc = evenement(ouvert());
    const cle = cleDuNoeud(garanti(rivalDeLEntreprise(banc.getState(), REF), VILLE, 'concurrent'));
    const tenuPar = (tenant: object) => {
      banc.setState((s) => ({ tenants: { ...s.tenants, [cle]: tenant } }) as never);
      return etat(banc);
    };
    expect([tenuPar({ heros: { id: ASSOCIE } }), tenuPar({ compagnie: { id: banc.getState().compagnieDuGroupe } }), tenuPar({ compagnie: { id: 'rivaux' } })]).toEqual([null, null, [1, {}]]);
  });
});

describe('lui prendre ses gens (maison)', () => {
  it('débauchés, un par DR, ils rejoignent l’Entreprise et y tirent leur Conscience ; dépeuplé, il perd ses niveaux', () => {
    const banc = pratiquer(evenement(ouvert({ niveau: 2, marques: PLEINE })), DEBAUCHER, 1);
    expect([etat(banc), gens(banc), humeurs(banc, 'arpetes').reduce((n, h) => n + Number(h[1]), 0)]).toEqual([[2, { veilleurs: 2 }], { arpetes: 2, veilleurs: 2 }, 2]);
    pratiquer(banc, DEBAUCHER, 4);
    expect([etat(banc), gens(banc), ouverte(banc, DEBAUCHER), ouverte(banc, INTIMIDER)]).toEqual([[1, {}], { arpetes: 2, veilleurs: 4 }, false, true]);
  });
  it('intimidés, un dixième par DR, au moins un ; sans personne, il perd un niveau et ferme au dernier', () => {
    const clan = evenement(ouvert({ sorte: CLAN, niveau: 2, marques: [{ id: 'novices', compte: 6 }, { id: 'freres', compte: 6 }] }));
    pratiquer(clan, INTIMIDER, 3);
    expect([etat(clan), gens(clan)]).toEqual([[2, { novices: 2, freres: 6 }], { novices: 6, freres: 6 }]);
    const forge = pratiquer(evenement(ouvert()), INTIMIDER, 0);
    expect([etat(forge), ouverte(forge, INTIMIDER)]).toEqual([null, false]);
    enInterlude(forge);
    expect(Object.values(forge.getState().entreprises)[0].suites).toBeUndefined();
  });
  it('frappés par des gros bras, un cinquième par DR ; le chef répond du délit, réussi ou non (MyEdO/game#7728)', () => {
    const apres = (sl: number, reussi: boolean) => {
      const clan = evenement(ouvert({ sorte: CLAN, niveau: 2, marques: [{ id: 'novices', compte: 6 }, { id: 'freres', compte: 6 }] }));
      const sansGang = ouverte(clan, FRAPPER);
      lancer(clan, FRAPPER, sl, reussi);
      return [sansGang, etat(clan), clan.getState().party.find((h) => h.id === PATRON)?.casier?.gravite];
    };
    expect([apres(2, true), apres(-1, false)]).toEqual([[false, [2, { novices: 1, freres: 6 }], 'grave'], [false, [2, { novices: 6, freres: 6 }], 'grave']]);
  });
  it('ses pertes suivent leurs réglages', () => {
    const reste = (regles: Composition['regles'], id: string) => {
      const clan = evenement(ouvert({ sorte: CLAN, niveau: 2, marques: [{ id: 'novices', compte: 6 }, { id: 'freres', compte: 6 }] }));
      clan.recomposer(composer(bibliothequeDe(CATALOGUE), { ...CATALOGUE.composition, regles }));
      pratiquer(clan, id, 1);
      return Object.values(etat(clan)![1] as Record<string, number>).reduce((a, b) => a + b, 0);
    };
    expect([reste({}, INTIMIDER), reste({ 'concurrent-intimide-un-sur': 4 }, INTIMIDER), reste({ 'concurrent-frappe-un-sur': 3 }, FRAPPER)]).toEqual([10, 9, 8]);
  });
  it('une Entreprise fermée n’engage personne', () => {
    const banc = evenement(ouvert({ niveau: 2, marques: PLEINE }));
    dechoir(banc.getState, banc.setState, REF);
    const debout = ouverte(banc, DEBAUCHER);
    dechoir(banc.getState, banc.setState, REF);
    expect([debout, ouverte(banc, DEBAUCHER)]).toEqual([true, false]);
  });
  it('un Test raté ne lui coûte rien, et nul n’a de prise sur lui avant qu’il ouvre', () => {
    const banc = ouvert({ niveau: 2, marques: PLEINE });
    expect([ouverte(banc, DEBAUCHER), ouverte(banc, INTIMIDER)]).toEqual([false, false]);
    evenement(banc);
    const avant = etat(banc);
    expect([ouverte(banc, DEBAUCHER), etat(pratiquer(banc, INTIMIDER, -2, false))]).toEqual([true, avant]);
  });
});

describe('la bande rivale (ADE3 12 l.33-35, l.59)', () => {
  const conflit = (choix: string[]) => {
    const banc = ouvert({ sorte: 'entreprise-bande', niveau: 2, marques: [honnetes('recrues', 12)] });
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: PATRON, ops: [{ op: 'evenementDeLaSorte', rang: 1 }] } as never], undefined, undefined, { heroId: PATRON } as never);
    const reste = [...choix];
    draineCascade(banc.getState, 50, () => 1, () => reste.shift());
    return banc;
  };
  const installee = (choix: string[]) => etat(conflit(choix));
  it('qui riposte prend +20 face aux criminels (ADE3 12 l.35)', () => {
    const patron = garanti(conflit(['oui', 'non']).getState().party.find((h) => h.id === PATRON), PATRON, 'patron');
    const face = (vsGroups: string[]) => combatTestPenaltyParts(patron, { vsGroups }, CATALOGUE).filter((l) => l.value === 20).length;
    expect([face(['criminel']), face([])]).toEqual([1, 0]);
  });
  it('reculer ou s’en tenir à la riposte ne l’installe pas ; porter la guerre, si', () => {
    expect([installee(['non']), installee(['oui', 'non']), installee(['oui', 'oui'])]).toEqual([null, null, [2, { recrues: 12 }]]);
  });
});
