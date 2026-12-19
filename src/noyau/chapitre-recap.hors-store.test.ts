/**
 * Cadre de campagne (#717) — l'ARCHIVE et la DÉRIVATION, headless.
 *
 * Rien n'est écrit au fil du jeu : le récap se déduit d'une BORNE (`chapitreDepuis`, posée à
 * l'acquittement de l'ouverture) et des objectifs SOLDÉS (poussés par l'Effet `clearObjective` au
 * lieu d'être perdus). L'armement passe par la couture UNIQUE de fin de verbe (`relireLesConditionsDEtat`).
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from './banc.testkit';
import { creerPartie, type Partie } from './partie';
import type { EtatDeJeu } from './etat';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { applyEffects, runFlow } from './combatEffects';
import { engage } from './creation/engagement.testkit';
import { deriveChapterRecap, snapshotChapitre } from './chapitreRecap';
import { snapshotSave } from './persistance/save';
import { campagneDeTest } from '../scenes/fixtures/contenuDuCommun';
import { poserLaCampagne } from './campagne.testkit';
import { campagneDuJeu, paquetDuJeu } from './campagneLivree';
import { testScene } from '../scenes/test-fixture';
import type { Combatant } from '../engine/types';
import { emptyNarratif } from './monde/campaignNarratif';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { ligneDeTexte } from '../engine/journal';
import { texteDe } from '../engine/journal.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function hero(id: string, xp: number, over: Partial<Combatant> = {}): Combatant {
  return combattantDeTest({
    id, label: id.toUpperCase(), kind: 'heros', xp,
    characteristics: {} as Combatant['characteristics'],
    items: [], talents: [], skills: [], conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(10),
    ...over,
  });
}

const CLOTURE = { when: { kind: 'flag' as const, expr: 'chapitre-clos' }, titre: 'Chapitre 1 — accompli' };
const narratifClos: NarratifBlock = { ...emptyNarratif(), cloture: CLOTURE };

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

beforeEach(() => {
  banc.getState().lancerLaScene(testScene());
  banc.setState({ party: [], campaignNarratif: null });
});

describe('clearObjective — l’objectif soldé est ARCHIVÉ, jamais perdu (#717)', () => {
  it('solder un objectif le pousse dans `objectifsSoldes` (et le re-solder ne le double pas)', () => {
    applyEffects(get, set, [{ type: 'setObjective', id: 'obj-1', titre: 'Atteindre Altdorf', desc: 'Atteindre Altdorf' }]);
    expect(get().objectives.map((o) => o.id)).toEqual(['obj-1']);
    applyEffects(get, set, [{ type: 'clearObjective', id: 'obj-1' }]);
    expect(get().objectives).toEqual([]);
    expect(get().objectifsSoldes.map((o) => o.text)).toEqual(['Atteindre Altdorf']);
    applyEffects(get, set, [{ type: 'setObjective', id: 'obj-1', titre: 'Atteindre Altdorf', desc: 'Atteindre Altdorf' }]);
    applyEffects(get, set, [{ type: 'clearObjective', id: 'obj-1' }]);
    expect(get().objectifsSoldes).toHaveLength(1);
  });

  it('un `clearObjective` SANS id (purge) archive tout ce qui était en cours', () => {
    applyEffects(get, set, [
      { type: 'setObjective', id: 'a', titre: 'A', desc: 'A' },
      { type: 'setObjective', id: 'b', titre: 'B', desc: 'B' },
      { type: 'clearObjective' },
    ]);
    expect(get().objectives).toEqual([]);
    expect(get().objectifsSoldes.map((o) => o.id)).toEqual(['a', 'b']);
  });
});

describe('deriveChapterRecap — le récap est une DIFFÉRENCE, pas un journal (#717)', () => {
  it('compte les PX DU CHAPITRE (xp courant − xp à la borne)', () => {
    const depuis = snapshotChapitre([hero('h1', 100), hero('h2', 40)], 0);
    const r = deriveChapterRecap({
      cloture: CLOTURE, depuis, objectifsSoldes: [], party: [hero('h1', 220), hero('h2', 60)], lieux: [],
    });
    expect(r.px).toBe(140);
    expect(r.titre).toBe('Chapitre 1 — accompli');
  });

  it('un mort AVANT la borne n’est pas « tombé en chemin » ; un mort APRÈS l’est', () => {
    const depuis = snapshotChapitre([hero('vif', 0), hero('deja', 0, { dead: true })], 0);
    const r = deriveChapterRecap({
      cloture: CLOTURE, depuis, objectifsSoldes: [],
      party: [hero('vif', 0, { dead: true }), hero('deja', 0, { dead: true })], lieux: [],
    });
    expect(r.tombes.map((t) => t.id)).toEqual(['vif']);
  });

  it('la chronique reprend les objectifs soldés et les tombés, en `RecapLine` (vocabulaire partagé)', () => {
    const depuis = snapshotChapitre([hero('h1', 0)], 0);
    const r = deriveChapterRecap({
      cloture: CLOTURE, depuis,
      objectifsSoldes: [{ id: 'o', titre: 'Altdorf', text: 'Atteindre Altdorf' }],
      party: [hero('h1', 0)], lieux: ['Altdorf'],
    });
    expect(r.chronique.map((l) => texteDe(l.entree))).toEqual(['Atteindre Altdorf']);
    expect(r.chronique[0].entree).toMatchObject({ sorte: 'ligne', ton: 'reussite' });
    expect(r.lieux).toEqual(['Altdorf']);
  });
});

/** La partie ouverte sur l'état du banc, fermée à la fin du test : c'est à la fin de ses verbes que la clôture se relit
 *  (`relireLesConditionsDEtat`). */
function ouvrirLaPartie(etat: Partial<EtatDeJeu>): Partie {
  banc.setState(etat);
  const partie = creerPartie(banc.getState(), ENTREES_DU_BANC);
  onTestFinished(() => partie.fermer());
  return partie;
}

/** Joue `effets` en un verbe de la partie, qui doit s'appliquer. */
function jouer(partie: Partie, ...effets: Effect[]): void {
  const resultat = partie.jouerLeFlowDeScene({ flow: { kind: 'sequence', etapes: effets.map((effet) => ({ kind: 'effet', effet })) } });
  expect(resultat.refus).toBeUndefined();
}
const poser = (flag: string): Effect => ({ type: 'setFlag', flag, value: true });

describe('armement du récap — la CLÔTURE est une Condition relue à la fin de chaque verbe (#717)', () => {
  it('faux → vrai arme le récap UNE fois ; un paquet SANS clôture ne l’arme jamais', () => {
    const partie = ouvrirLaPartie({ party: [hero('h1', 10)], campaignNarratif: narratifClos });
    jouer(partie, poser('autre-chose'));
    expect(partie.etat().pendingChapterRecap).toBeNull();
    jouer(partie, poser('chapitre-clos'));
    const arme = partie.etat().pendingChapterRecap;
    expect(arme?.titre).toBe('Chapitre 1 — accompli');
    partie.relever();
    expect(partie.etat().pendingChapterRecap).toBe(arme); // idempotent : pas de re-dérivation

    const sansCloture = ouvrirLaPartie({ party: [hero('h1', 10)], campaignNarratif: { ...narratifClos, cloture: undefined } });
    jouer(sansCloture, poser('chapitre-clos'));
    expect(sansCloture.etat().pendingChapterRecap).toBeNull();
  });

  it('un fait écrit hors de tout verbe se relit à la fin du verbe suivant', () => {
    const partie = ouvrirLaPartie({ party: [hero('h1', 10)], campaignNarratif: narratifClos, flags: { 'chapitre-clos': true } });
    expect(partie.etat().pendingChapterRecap).toBeNull();
    partie.relever();
    expect(partie.etat().pendingChapterRecap?.titre).toBe('Chapitre 1 — accompli');
  });

  it('le récap n’ouvre pas par-dessus l’ouverture non acquittée', () => {
    const partie = ouvrirLaPartie({
      party: [hero('h1', 10)], campaignNarratif: narratifClos, flags: { 'chapitre-clos': true },
      pendingOuverture: { titre: 'T', pitch: 'P' },
    });
    partie.relever();
    expect(partie.etat().pendingChapterRecap).toBeNull();
  });
});

describe('cycle de vie de la borne (#717)', () => {
  it('`chargerLeProjet` pose l’ouverture APRÈS `lancerLaScene` ; `lancerLaScene` seul efface le cadre', () => {
    const { scenes, narratif } = paquetDuJeu(campagneDeTest);
    banc.setState({ party: [hero('h1', 10)] });
    expect(poserLaCampagne(banc.getState, campagneDuJeu(campagneDeTest), scenes[0].id)).toBeNull();
    expect(get().pendingOuverture?.titre).toBe(narratif.ouverture!.titre);

    banc.getState().fenetreValider('ouverture');
    expect(get().pendingOuverture).toBeNull();
    expect(get().chapitreDepuis).not.toBeNull();

    banc.getState().lancerLaScene(testScene());
    expect(get().pendingOuverture).toBeNull();
    expect(get().chapitreDepuis).toBeNull();
  });

  it('save/load : la borne et l’archive entrent au snapshot (sinon le récap mentirait)', () => {
    banc.setState({
      party: [hero('h1', 50)],
      objectifsSoldes: [{ id: 'o', titre: 'Altdorf', text: 'Atteindre Altdorf' }],
      chapitreDepuis: snapshotChapitre([hero('h1', 10)], 0),
    });
    const save = snapshotSave(get(), '2026-08-31T00:00:00.000Z');
    expect(save.data.objectifsSoldes).toEqual([{ id: 'o', titre: 'Altdorf', text: 'Atteindre Altdorf' }]);
    expect(save.data.chapitreDepuis).toEqual({ xpParHeros: { h1: 10 }, vivants: ['h1'], gameTime: 0 });
    expect(save.data.clotureConsommee).toBe(false);
  });
});

describe('la clôture se CONSOMME : « Terminer la séance » ferme le chapitre pour de bon (#717)', () => {
  it('après la validation du récap, aucun verbe ultérieur ne ré-arme le récap', () => {
    const partie = ouvrirLaPartie({ party: [hero('h1', 10)], campaignNarratif: narratifClos });
    jouer(partie, { type: 'setObjective', id: 'obj-1', titre: 'Atteindre Altdorf', desc: 'Atteindre Altdorf' });
    jouer(partie, { type: 'clearObjective', id: 'obj-1' }, poser('chapitre-clos'));
    expect(partie.etat().pendingChapterRecap?.chronique).toEqual([
      { entree: ligneDeTexte('Atteindre Altdorf', { ton: 'reussite', icone: 'outil-de-carte/depart' }), paquet: true },
    ]);
    expect(partie.etat().finDeSeance, 'le récap ouvre sa fin de séance, aucune case cochée').toEqual({ heros: {}, groupe: {} });

    partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect(partie.etat().finDeSeance).toBeNull();
    expect(partie.etat().clotureConsommee).toBe(true);

    // La Condition de clôture est TOUJOURS vraie (un drapeau ne se retire pas) : c'est le fait de
    // clôture qui tient, verbe après verbe — sinon le récap se rouvrirait VIDE, indéfiniment.
    jouer(partie, poser('autre-chose'));
    expect(partie.etat().pendingChapterRecap).toBeNull();
    jouer(partie, poser('chapitre-clos'));
    expect(partie.etat().pendingChapterRecap).toBeNull();
    expect(partie.etat().flags['chapitre-clos']).toBe(true);
  });

  it('le récap ne montre que les objectifs atteints de la partie ; « Terminer la séance » ne vide que la partie (MyEdO/game#7017)', () => {
    banc.setState({ party: [hero('h1', 10)], tientUneReserve: true });
    get().creerLaCompagnie('Bande');
    get().recruterLeHeros(engage('b1'), get().compagnies[get().compagnies.length - 1]!.id);
    runFlow(get, set, { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'setObjective', id: 'porte', titre: 'Porté', desc: 'Porté', quand: { kind: 'flag', expr: 'fait' } } },
      { kind: 'effet', effet: poser('fait') },
    ] }, 'porté', undefined, { heroId: 'b1' });
    const partie = ouvrirLaPartie({ campaignNarratif: narratifClos });
    jouer(partie, { type: 'setObjective', id: 'tard', titre: 'Trop tard', desc: 'Trop tard', afterMinutes: 1 }, { type: 'setObjective', id: 'obj-1', titre: 'Atteindre Altdorf', desc: 'Atteindre Altdorf' });
    partie.etat().avancerLeTemps(10);
    jouer(partie, { type: 'clearObjective', id: 'obj-1' });
    expect(partie.etat().objectifsSoldes.map((o) => [o.id, o.issue ?? 'atteint'])).toEqual([['porte', 'atteint'], ['obj-1', 'atteint'], ['tard', 'echoue']]);
    jouer(partie, poser('chapitre-clos'));
    expect(partie.etat().pendingChapterRecap?.chronique.map((l) => texteDe(l.entree))).toEqual(['Atteindre Altdorf']);
    partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect(partie.etat().objectifsSoldes.map((o) => o.id)).toEqual(['porte']);
  });

  it('une partie NEUVE rouvre la clôture (le fait meurt avec l’état, il ne se traîne pas)', () => {
    const partie = ouvrirLaPartie({ party: [hero('h1', 10)], campaignNarratif: narratifClos });
    jouer(partie, poser('chapitre-clos'));
    partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect(partie.etat().clotureConsommee).toBe(true);

    partie.etat().lancerLaScene(testScene());
    expect(partie.etat().clotureConsommee).toBe(false);
  });
});

describe('cadre de campagne en COOP — l’invité VOIT, l’hôte TOURNE LA PAGE (#717)', () => {
  const guest = () => banc.setState({ net: { ...get().net, mode: 'invite', mySeat: 1 } });

  it('chez l’invité, les trois gestes du cadre sont INERTES (aucune mutation locale)', () => {
    banc.setState({
      party: [hero('h1', 10)],
      pendingOuverture: { titre: 'T', pitch: 'P' },
      pendingChapterRecap: { titre: 'C', px: 0, chronique: [], tombes: [], lieux: [] },
      objectifsSoldes: [{ id: 'o', titre: 'Altdorf', text: 'Atteindre Altdorf' }],
    });
    guest();

    banc.getState().fenetreValider('ouverture');
    expect(get().pendingOuverture?.titre).toBe('T');
    expect(get().chapitreDepuis).toBeNull();

    banc.getState().fenetreFermer('finDeChapitre');
    expect(get().pendingChapterRecap?.titre).toBe('C');

    banc.getState().fenetreValider('finDeChapitre');
    expect(get().pendingChapterRecap?.titre).toBe('C');
    expect(get().objectifsSoldes).toEqual([{ id: 'o', titre: 'Altdorf', text: 'Atteindre Altdorf' }]);
    expect(get().clotureConsommee).toBe(false);
  });

  it('en solo, les mêmes gestes mutent (la garde ne vise QUE l’invité)', () => {
    banc.setState({
      party: [hero('h1', 10)],
      pendingOuverture: { titre: 'T', pitch: 'P' },
    });
    banc.getState().fenetreValider('ouverture');
    expect(get().pendingOuverture).toBeNull();
    expect(get().chapitreDepuis).not.toBeNull();
  });
});
