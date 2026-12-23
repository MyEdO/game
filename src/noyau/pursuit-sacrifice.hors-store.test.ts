/**
 * LE SACRIFICE DU PLUS LENT (LDB 15 l.94 + exemple l.100-102) — les QUATRE points que ni le code ni la
 * fiche Atlas ne portaient avant #1279 :
 *  (a) les poursuivis sacrifient leur plus lent OU s'arrêtent et affrontent ;
 *  (b) les poursuivants décident qui s'arrête pour l'affronter et qui continue ;
 *  (c) le retardataire qui n'est pas une cible prioritaire peut être purement et simplement IGNORÉ ;
 *  (d) la Distance se RECALCULE sans le sacrifié (l'étape 3 se rejoue sur la Distance d'AVANT la manche).
 *
 * L'INVARIANT DU RECALCUL, mesuré sans connaître le jet adverse (roulé au RNG semé) : retirer le
 * retardataire décale la variation de Distance d'EXACTEMENT (DR du deuxième plus lent − DR du plus
 * lent). Les deux comptes du journal (manche, puis recalcul) le donnent à l'unité près.
 */
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { pursuitOf, PURSUIT_POLICY_DEFAUT, type PursuitPayload } from './pursuitFlow';
import type { PursuitFoe } from '../engine/pursuit';
import { closeSequenceRound } from './sequenceCore';
import { type EtatDeFamille, type MancheClose } from './sequenceContract';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings';
import type { CompteDeFlux, EntreeDuJournal } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';

const source = { book: 'livre-de-base', page: 166 } as const;
const catalogue = catalogueDeTest({
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [{ type: 'skills', id: 'athletisme', label: 'Athlétisme', acces: 'base', characteristic: 'agilite', source }],
  'stakes.json': [{ type: 'stakes', id: 'poursuite-manche', label: 'Manche de poursuite', cascade: 'combat', source }],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

function heroes(): Combatant[] {
  // À Mouvement égal, le plus lent se départage au DR de la manche (LDB 15 l.105-108).
  const party = [
    combattantDeTest({ id: 'alix', label: 'Alix', kind: 'heros', movement: 4 }),
    combattantDeTest({ id: 'brun', label: 'Brun', kind: 'heros', movement: 4 }),
    combattantDeTest({ id: 'cott', label: 'Cott', kind: 'heros', movement: 4 }),
  ];
  banc.setState({ party });
  return party;
}

/** SÉQUENCE de poursuite en cours (l'état vit dans le socle). */
function pursuitSeq(p: Partial<PursuitPayload> & { foes: PursuitFoe[] }): EtatDeFamille<'pursuit'> {
  return {
    definition: 'pursuit', manche: 1, cumuls: {},
    parametres: { score: { fleeing: 'min', pursuers: 'max' } },
    chargeUtile: {
      partyRole: 'fleeing', distance: 2, escapeAt: 10, skill: 'athletisme',
      policy: { ...PURSUIT_POLICY_DEFAUT }, manche: 1, phase: 'course', retires: [], coureurs: banc.getState().party.map((h) => h.id),
      ...p,
      foes: p.foes.map((f, i) => ({ ...f, id: f.id ?? `foe-${i + 1}` })),
    },
  };
}

/** Manche FIGÉE : une rangée par coureur, DR imposé (le jet adverse, lui, tombe au RNG semé). */
function doneRound(rows: { id: string; sl: number }[]): MancheClose {
  const participants: CascadeStep[] = [{
    id: 'pursuit-1', kind: 'mouvementDePoursuite', label: fixtureText('Manche 1 — Athlétisme'), aggregate: 'none',
    participants: rows.map((r) => ({
      id: r.id, label: 'Athlétisme', difficulty: 'intermediaire', teste: { skill: { id: 'athletisme' } }, base: 40, target: 40, interactive: true,
      result: { roll: 40, target: 40, sl: drFixe(r.sl), success: verdictFixe(r.sl >= 0) },
    })),
  }];
  return { participants };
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
 * Les DR des cultistes tombent du RNG SEMÉ (graine 340 → d100 41/21/20 contre une valeur de 40 → DR
 * 0/2/2) : les jets sont réels, pas des valeurs posées à la main dans l'état.
 */
describe('Poursuite — l’exemple canonique du Source (LDB 15 l.98-102)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, sequence: null }));

  it('Distance 2, cultistes DR 0/2/2 contre Sigrid DR 3 → rattrapés, sacrifice, Distance 1, Sigrid sortie', () => {
    banc.getState().ensemencerLeTirage(340);
    const [sigrid, eichengard] = heroes();
    banc.setState({ party: [sigrid, eichengard] });
    banc.setState({
      sequence: pursuitSeq({
        partyRole: 'pursuing', distance: 2,
        foes: [
          { label: fixtureText('Cultiste 1'), movement: 4, skill: 40 },
          { label: fixtureText('Cultiste 2'), movement: 4, skill: 40 },
          { label: fixtureText('Cultiste 3'), movement: 4, skill: 40 },
        ],
      }),
    });
    closeSequenceRound(banc.getState, banc.setState, doneRound([{ id: sigrid.id, sl: drFixe(3) }, { id: eichengard.id, sl: drFixe(2) }]));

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
    expect(p.retires, '« Sigrid s’arrête pour s’occuper de cette anormalité »').toEqual([sigrid.id]);
    expect(p.foes.map((f) => f.label), 'le sacrifié quitte le pool des fuyards').toEqual(['Cultiste 2', 'Cultiste 3']);
    // « Eichengard n'a besoin que de les battre de 1 DR » : la course continue, lui seul en chasse.
    expect(p.phase).toBe('course');
  });
});

describe('Poursuite — sacrifier le plus lent (LDB 15 l.94)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, sequence: null }));

  it('(a) le camp du GROUPE poursuivi choisit — la voie « sacrifier » nomme le plus lent', () => {
    banc.getState().ensemencerLeTirage(4);
    const [a, b, c] = heroes();
    banc.setState({ sequence: pursuitSeq({ distance: 1, foes: [{ label: fixtureText('Cavalier'), movement: 4, skill: 95 }] }) });
    closeSequenceRound(banc.getState, banc.setState, doneRound([{ id: a.id, sl: drFixe(-6) }, { id: b.id, sl: drFixe(2) }, { id: c.id, sl: drFixe(3) }]));
    const choix = banc.getState().pendingCascade!.participants[0];
    expect(choix.options?.find((o) => o.key === 'sacrifier')?.label).toBe('Abandonner Alix'); // DR le plus bas
    expect(choix.actorId, 'jamais l’abandonné qui décide de son sort').not.toBe(a.id);
  });

  it('(a)+(d) sacrifier : le plus lent sort de la course et la Distance se RECALCULE sans lui', () => {
    banc.getState().ensemencerLeTirage(4);
    const [a, b, c] = heroes();
    banc.setState({ sequence: pursuitSeq({ distance: 1, foes: [{ label: fixtureText('Cavalier'), movement: 4, skill: 95 }] }) });
    closeSequenceRound(banc.getState, banc.setState, doneRound([{ id: a.id, sl: drFixe(-6) }, { id: b.id, sl: drFixe(2) }, { id: c.id, sl: drFixe(3) }]));
    const choix = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetRegler('cascade', 'choix', 'sacrifier', choix.id);
    banc.getState().jetValider('cascade');

    const p = pursuitOf(banc.getState())!;
    expect(p.retires, 'le sacrifié quitte le pool des coureurs').toEqual([a.id]);
    expect(p.phase, 'la poursuite repart en course').toBe('course');
    const d = deltas();
    // (d) : l'étape 3 rejouée sans le DR −6 se compare au suivant (+2) — l'écart est EXACTEMENT 8.
    expect(d.recalcul - d.manche).toBe(8);
    expect(p.distance).toBe(1 + d.recalcul); // recalculée depuis la Distance d'AVANT la manche
  });

  it('(a)+(b) le journal après le choix : la voie du groupe, celle du poursuivant, puis le recalcul, une seule voix chacune (C17)', () => {
    banc.getState().ensemencerLeTirage(4);
    const [a, b, c] = heroes();
    banc.setState({ sequence: pursuitSeq({ distance: 1, foes: [{ label: fixtureText('Cavalier'), movement: 4, skill: 95 }] }) });
    closeSequenceRound(banc.getState, banc.setState, doneRound([{ id: a.id, sl: drFixe(-6) }, { id: b.id, sl: drFixe(2) }, { id: c.id, sl: drFixe(3) }]));
    const n = banc.getState().journal.length;
    banc.getState().jetRegler('cascade', 'choix', 'sacrifier', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const alix = { id: a.id, nom: 'Alix' };
    expect(banc.getState().journal.slice(n)).toEqual([
      { sorte: 'geste', acteur: null, geste: { verbe: 'poursuite', choix: 'abandonner', camp: 'groupe', retardataire: alix } },
      { sorte: 'geste', acteur: { id: 'foe-1', nom: 'Cavalier' }, geste: { verbe: 'poursuite', choix: 'affronter', camp: 'adversaires', retardataire: alix } },
      C({ flux: 'poursuite', quoi: 'recalcul', sans: alix, ecart: 2, distance: 3, evasion: 10 }),
    ]);
  });

  it('(b) camp PNJ poursuivant : le plus lent des poursuivants s’arrête, les autres continuent', () => {
    banc.getState().ensemencerLeTirage(4);
    const [a, b, c] = heroes();
    banc.setState({
      // `escapeAt` haut : la manche recalculée ne peut pas SEMER les poursuivants, elle continue.
      sequence: pursuitSeq({ distance: 1, escapeAt: 30, foes: [{ label: fixtureText('Cavalier vif'), movement: 6, skill: 60 }, { label: fixtureText('Trainard'), movement: 4, skill: 60 }] }),
    });
    // Les deux coureurs restants sont rapides : le recalcul (d) laisse la poursuite OUVERTE, ce qui rend
    // le retrait du poursuivant arrêté observable dans l'état.
    closeSequenceRound(banc.getState, banc.setState, doneRound([{ id: a.id, sl: drFixe(-6) }, { id: b.id, sl: drFixe(12) }, { id: c.id, sl: drFixe(13) }]));
    banc.getState().jetRegler('cascade', 'choix', 'sacrifier', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const p = pursuitOf(banc.getState())!;
    expect(p.foes.map((f) => f.label), 'le poursuivant le plus lent quitte la chasse').toEqual(['Cavalier vif']);
    expect(banc.getState().journal).toContainEqual({
      sorte: 'geste', acteur: { id: 'foe-2', nom: 'Trainard' }, geste: { verbe: 'poursuite', choix: 'affronter', camp: 'adversaires', retardataire: { id: a.id, nom: 'Alix' } },
    });
  });

  it('(c) le retardataire qui n’est PAS une cible prioritaire est purement et simplement IGNORÉ', () => {
    banc.getState().ensemencerLeTirage(4);
    const [a, b, c] = heroes();
    banc.setState({
      sequence: pursuitSeq({
        distance: 1,
        foes: [{ label: fixtureText('Cavalier'), movement: 4, skill: 60 }],
        policy: { ...PURSUIT_POLICY_DEFAUT, prioritaires: [b.id] }, // la scène ne veut QUE Brun
      }),
    });
    closeSequenceRound(banc.getState, banc.setState, doneRound([{ id: a.id, sl: drFixe(-6) }, { id: b.id, sl: drFixe(2) }, { id: c.id, sl: drFixe(3) }]));
    banc.getState().jetRegler('cascade', 'choix', 'sacrifier', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const p = pursuitOf(banc.getState())!;
    expect(p.foes, 'aucun poursuivant ne s’arrête pour un retardataire sans intérêt').toHaveLength(1);
    expect(p.retires).toEqual([a.id]);
    expect(banc.getState().journal).toContainEqual({
      sorte: 'geste', acteur: null, geste: { verbe: 'poursuite', choix: 'ignorer', camp: 'adversaires', retardataire: { id: a.id, nom: 'Alix' } },
    });
  });

  it('(b)+(c) quand c’est le GROUPE qui poursuit, la décision est une FENÊTRE : qui s’arrête, ou ignorer', () => {
    banc.getState().ensemencerLeTirage(4);
    const [a, b, c] = heroes();
    banc.setState({
      sequence: pursuitSeq({
        partyRole: 'pursuing', distance: 6,
        // Deux fuyards PNJ : le second est un poids mort (M 3 contre M 5, et il court mal) — la
        // politique du camp le sacrifie ; le premier garde assez d'avance pour que la course continue.
        foes: [{ label: fixtureText('Voleur agile'), movement: 5, skill: 90 }, { label: fixtureText('Gros Jean'), movement: 3, skill: 1 }],
      }),
    });
    closeSequenceRound(banc.getState, banc.setState, doneRound([{ id: a.id, sl: drFixe(3) }, { id: b.id, sl: drFixe(3) }, { id: c.id, sl: drFixe(3) }]));
    const p = pursuitOf(banc.getState())!;
    expect(p.phase).toBe('choix-poursuivants');
    const choix = banc.getState().pendingCascade!.participants[0];
    expect(choix.options?.map((o) => o.key)).toEqual([`arreter:${a.id}`, `arreter:${b.id}`, `arreter:${c.id}`, 'ignorer']);
    banc.getState().jetRegler('cascade', 'choix', `arreter:${b.id}`, choix.id);
    banc.getState().jetValider('cascade');
    const apres = pursuitOf(banc.getState())!;
    expect(apres.retires, 'le héros qui s’arrête quitte la course').toEqual([b.id]);
    expect(apres.foes.map((f) => f.label), 'le sacrifié quitte le pool des fuyards').toEqual(['Voleur agile']);
  });
});
