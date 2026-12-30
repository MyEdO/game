/**
 * LE SACRIFICE DU PLUS LENT (LDB 15 l.94 + exemple l.100-102) — les QUATRE points que ni le code ni la
 * fiche Atlas ne portaient avant #1279 :
 *  (a) les poursuivis sacrifient leur plus lent OU s'arrêtent et affrontent ;
 *  (b) les poursuivants décident qui s'arrête pour l'affronter et qui continue ;
 *  (c) le retardataire qui n'est pas une cible prioritaire peut être purement et simplement IGNORÉ ;
 *  (d) la Distance se RECALCULE sans le sacrifié (l'étape 3 se rejoue sur la Distance d'AVANT la manche).
 *
 * L'INVARIANT DU RECALCUL : retirer le
 * retardataire décale la variation de Distance d'EXACTEMENT (DR du deuxième plus lent − DR du plus
 * lent). Les deux comptes du journal (manche, puis recalcul) le donnent à l'unité près.
 */
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { pursuitOf, PURSUIT_POLICY_DEFAUT } from './pursuitFlow';
import { REGLE_DE_LA_POURSUITE, REGLES_DE_LA_POURSUITE, fichesDe, mancheCourue, poursuiteEnCours } from './pursuit.testkit';
import { closeSequenceRound } from './sequenceCore';
import type { Combatant } from '../engine/types';
import { entreeDeJalon, type CompteDeFlux, type EntreeDuJournal } from '../engine/journal';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';

const source = { book: 'livre-de-base', page: 166 } as const;
const catalogue = catalogueDeTest({
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'regles.json': [REGLE_DE_LA_POURSUITE],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, ...REGLES_DE_LA_POURSUITE],
  'skills.json': [{ type: 'skills', id: 'athletisme', label: 'Athlétisme', acces: 'base', characteristic: 'agilite', source }],
  'stakes.json': [{ type: 'stakes', id: 'poursuite-manche', label: 'Manche de poursuite', cascade: 'combat', source }],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

function heroes(): Combatant[] {
  // À Mouvement égal, le plus lent se départage au DR de la manche (LDB 15 l.105-108).
  const party = [
    combattantDeTest({ id: 'alix', label: 'Alix', camp: 'groupe', movement: 4 }),
    combattantDeTest({ id: 'brun', label: 'Brun', camp: 'groupe', movement: 4 }),
    combattantDeTest({ id: 'cott', label: 'Cott', camp: 'groupe', movement: 4 }),
  ];
  banc.setState({ party });
  return party;
}

/** L'entrée du compte `compte`. */
const C = (compte: CompteDeFlux): EntreeDuJournal => ({ sorte: 'compte', compte });

/** Les variations de Distance journalisées : celle de la manche, puis celle du recalcul (l.100-102). */
function deltas(): { manche: number; recalcul: number } {
  const comptes = banc.getState().journal.flatMap((l) => (l.sorte === 'compte' && l.compte.flux === 'poursuite' ? [l.compte] : []));
  return {
    manche: comptes.find((c) => c.quoi === 'manche')?.ecart ?? NaN,
    recalcul: comptes.find((c) => c.quoi === 'recalcul')?.ecart ?? NaN,
  };
}

/**
 * L'EXEMPLE DU SOURCE, rejoué à l'unité près (LDB 15 l.98-102) — le seul ancrage VERBATIM du recalcul,
 * donc le test de référence de la manche de rattrapage :
 *   « Les cultistes possèdent une avance confortable, et le MJ leur attribue Distance 2. […] Sigrid
 *   obtient DR 3, les cultistes DR 0, DR 2 et DR 2, et Eichengard obtient DR 2. […] la différence entre
 *   le cultiste le plus lent (0) et le poursuivant le plus rapide (Sigrid avec 3) est de 3, ce qui
 *   signifie que les Personnages rattrapent les cultistes. Les clowns du chaos […] décident de laisser
 *   derrière eux le plus lent d'entre eux […], et Sigrid s'arrête pour s'occuper de cette anormalité.
 *   Au début du Round suivant, les cultistes ont Distance 1 […], et Eichengard n'a besoin que de les
 *   battre de 1 DR pour les rattraper à nouveau. »
 */
describe('Poursuite — l’exemple canonique du Source (LDB 15 l.98-102)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, sequence: null }));

  it('Distance 2, cultistes DR 0/2/2 contre Sigrid DR 3 → rattrapés, sacrifice, Distance 1, Sigrid sortie', () => {
    const [sigrid, eichengard] = heroes();
    banc.setState({ party: [sigrid, eichengard] });
    banc.setState({
      sequence: poursuiteEnCours(banc.getState(), {
        role: 'pursuing', distance: 2,
        foes: [
          { label: 'Cultiste 1' },
          { label: 'Cultiste 2' },
          { label: 'Cultiste 3' },
        ],
      }),
    });
    closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [sigrid.id]: 3, [eichengard.id]: 2, 'foe-1': 0, 'foe-2': 2, 'foe-3': 2 }));

    // Étape 3 : 0 − 3 = −3 → Distance −1, les Personnages rattrapent (l.100).
    expect(banc.getState().journal).toContainEqual(C({ flux: 'poursuite', quoi: 'manche', manche: 1, ecart: -3, distance: -1, evasion: 10 }));
    // Le camp PNJ poursuivi sacrifie son plus lent (DR 0) — pas de fenêtre : il est tenu par le jeu.
    expect(banc.getState().journal).toContainEqual({
      sorte: 'geste', acteur: null, geste: { verbe: 'poursuite', choix: 'abandonner', camp: 'adversaires', retardataire: { id: 'foe-1', nom: 'Cultiste 1' } },
    });
    // (b) le GROUPE poursuit : c'est LUI qui décide qui s'arrête — Sigrid, comme au Source.
    const choix = banc.getState().pendingCascade!.participants[0];
    expect(choix.options?.map((o) => o.key)).toEqual([`arreter:${sigrid.id}`, `arreter:${eichengard.id}`, 'ignorer']);
    banc.getState().jetRegler('cascade', 'choix', `arreter:${sigrid.id}`, choix.id);
    banc.getState().jetValider('cascade');

    const p = pursuitOf(banc.getState())!;
    // (d) l'étape 3 rejouée sans le sacrifié : 2 − 3 = −1 sur la Distance d'AVANT la manche → 1.
    expect(banc.getState().journal).toContainEqual(C({ flux: 'poursuite', quoi: 'recalcul', sans: { id: 'foe-1', nom: 'Cultiste 1' }, ecart: -1, distance: 1, evasion: 10 }));
    expect(p.distance, '« Au début du Round suivant, les cultistes ont Distance 1 »').toBe(1);
    expect(p.abandonnes, '« Sigrid s’arrête pour s’occuper de cette anormalité »').toEqual([{ id: 'foe-1', face: sigrid.id }]);
    expect(p.poursuivants).toEqual([{ id: eichengard.id }]);
    expect(fichesDe(p, p.fuyards).map((f) => f.label), 'le sacrifié quitte le pool des fuyards').toEqual(['Cultiste 2', 'Cultiste 3']);
    // « Eichengard n'a besoin que de les battre de 1 DR » : la course continue, lui seul en chasse.
    expect(p.phase).toBe('course');
  });
});

describe('Poursuite — sacrifier le plus lent (LDB 15 l.94)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, sequence: null }));

  it('(a) le camp du GROUPE poursuivi choisit — la voie « sacrifier » nomme le plus lent', () => {
    const [a, b, c] = heroes();
    banc.setState({ sequence: poursuiteEnCours(banc.getState(), { distance: 1, foes: [{ label: 'Cavalier' }] }) });
    closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [a.id]: -6, [b.id]: 2, [c.id]: 3, 'foe-1': 0 }));
    const choix = banc.getState().pendingCascade!.participants[0];
    expect(choix.options?.find((o) => o.key === 'laisser:alix')?.label).toBe('Abandonner Alix'); // DR le plus bas
    expect(choix.actorId, 'jamais l’abandonné qui décide de son sort').not.toBe(a.id);
  });

  it('(a)+(d) sacrifier : le plus lent sort de la course et la Distance se RECALCULE sans lui', () => {
    const [a, b, c] = heroes();
    banc.setState({ sequence: poursuiteEnCours(banc.getState(), { distance: 1, foes: [{ label: 'Cavalier' }, { label: 'Second' }] }) });
    closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [a.id]: -6, [b.id]: 2, [c.id]: 3, 'foe-1': 0, 'foe-2': -4 }));
    const choix = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetRegler('cascade', 'choix', 'laisser:alix', choix.id);
    banc.getState().jetValider('cascade');

    const p = pursuitOf(banc.getState())!;
    expect(p.fuyards, 'le sacrifié quitte le pool des coureurs').toEqual([{ id: b.id }, { id: c.id }]);
    expect(p.phase, 'la poursuite repart en course').toBe('course');
    const d = deltas();
    // (d) : l'étape 3 rejouée sans le DR −6 se compare au suivant (+2) — l'écart est EXACTEMENT 8.
    expect(d.recalcul - d.manche).toBe(8);
    expect(p.distance).toBe(1 + d.recalcul); // recalculée depuis la Distance d'AVANT la manche
  });

  it('(a)+(b) le journal après le choix : la voie du groupe, celle du poursuivant, le recalcul, puis les fuyards semés, une seule voix chacune (C17)', () => {
    const [a, b, c] = heroes();
    banc.setState({ sequence: poursuiteEnCours(banc.getState(), { distance: 1, foes: [{ label: 'Cavalier' }] }) });
    closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [a.id]: -6, [b.id]: 2, [c.id]: 3, 'foe-1': 0 }));
    const n = banc.getState().journal.length;
    banc.getState().jetRegler('cascade', 'choix', 'laisser:alix', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const alix = { id: a.id, nom: 'Alix' };
    expect(banc.getState().journal.slice(n)).toEqual([
      { sorte: 'geste', acteur: null, geste: { verbe: 'poursuite', choix: 'abandonner', camp: 'groupe', retardataire: alix } },
      { sorte: 'geste', acteur: { id: 'foe-1', nom: 'Cavalier' }, geste: { verbe: 'poursuite', choix: 'affronter', camp: 'adversaires', retardataire: alix } },
      C({ flux: 'poursuite', quoi: 'recalcul', sans: alix, ecart: 2, distance: 3, evasion: 10 }),
      entreeDeJalon({ flux: 'poursuite', moment: 'cloture', role: 'fleeing', issue: 'escaped' }),
    ]);
  });

  it('(b) camp PNJ poursuivant : le plus lent des poursuivants s’arrête, les autres continuent', () => {
    const [a, b, c] = heroes();
    banc.setState({
      // `escapeAt` haut : la manche recalculée ne peut pas SEMER les poursuivants, elle continue.
      sequence: poursuiteEnCours(banc.getState(), { distance: 1, escapeAt: 30, foes: [{ label: 'Cavalier vif', movement: 6 }, { label: 'Trainard' }] }),
    });
    // Les deux coureurs restants sont rapides : le recalcul (d) laisse la poursuite OUVERTE, ce qui rend
    // le retrait du poursuivant arrêté observable dans l'état.
    closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [a.id]: -6, [b.id]: 12, [c.id]: 13, 'foe-1': 0, 'foe-2': 0 }));
    banc.getState().jetRegler('cascade', 'choix', 'laisser:alix', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const p = pursuitOf(banc.getState())!;
    expect(fichesDe(p, p.poursuivants).map((f) => f.label), 'le poursuivant le plus lent quitte la chasse').toEqual(['Cavalier vif']);
    expect(banc.getState().journal).toContainEqual({
      sorte: 'geste', acteur: { id: 'foe-2', nom: 'Trainard' }, geste: { verbe: 'poursuite', choix: 'affronter', camp: 'adversaires', retardataire: { id: a.id, nom: 'Alix' } },
    });
  });

  it('(c) le retardataire qui n’est PAS une cible prioritaire est purement et simplement IGNORÉ', () => {
    const [a, b, c] = heroes();
    banc.setState({
      sequence: poursuiteEnCours(banc.getState(), {
        distance: 1,
        foes: [{ label: 'Cavalier' }],
        policy: { ...PURSUIT_POLICY_DEFAUT, prioritaires: [b.id] }, // la scène ne veut QUE Brun
      }),
    });
    closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [a.id]: -6, [b.id]: 2, [c.id]: 3, 'foe-1': 0 }));
    banc.getState().jetRegler('cascade', 'choix', 'laisser:alix', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const p = pursuitOf(banc.getState())!;
    expect(p.poursuivants, 'aucun poursuivant ne s’arrête pour un retardataire sans intérêt').toHaveLength(1);
    expect(p.abandonnes).toEqual([{ id: a.id }]);
    expect(banc.getState().journal).toContainEqual({
      sorte: 'geste', acteur: null, geste: { verbe: 'poursuite', choix: 'ignorer', camp: 'adversaires', retardataire: { id: a.id, nom: 'Alix' } },
    });
  });

  it('(b)+(c) quand c’est le GROUPE qui poursuit, la décision est une FENÊTRE : qui s’arrête, ou ignorer', () => {
    const [a, b, c] = heroes();
    banc.setState({
      sequence: poursuiteEnCours(banc.getState(), {
        role: 'pursuing', distance: 6,
        // Deux fuyards PNJ : le second est un poids mort (M 3 contre M 5, et il court mal) — la
        // politique du camp le sacrifie ; le premier garde assez d'avance pour que la course continue.
        foes: [{ label: 'Voleur agile', movement: 5 }, { label: 'Gros Jean', movement: 3 }],
      }),
    });
    closeSequenceRound(banc.getState, banc.setState, mancheCourue({ [a.id]: 3, [b.id]: 3, [c.id]: 3, 'foe-1': 2, 'foe-2': -4 }));
    const p = pursuitOf(banc.getState())!;
    expect(p.phase).toBe('choix-poursuivants');
    const choix = banc.getState().pendingCascade!.participants[0];
    expect(choix.options?.map((o) => o.key)).toEqual([`arreter:${a.id}`, `arreter:${b.id}`, `arreter:${c.id}`, 'ignorer']);
    banc.getState().jetRegler('cascade', 'choix', `arreter:${b.id}`, choix.id);
    banc.getState().jetValider('cascade');
    const apres = pursuitOf(banc.getState())!;
    expect(apres.poursuivants, 'le héros qui s’arrête quitte la course').toEqual([{ id: a.id }, { id: c.id }]);
    expect(fichesDe(apres, apres.fuyards).map((f) => f.label), 'le sacrifié quitte le pool des fuyards').toEqual(['Voleur agile']);
  });
});
