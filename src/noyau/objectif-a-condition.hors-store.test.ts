/**
 * Un objectif à Condition (#5213) : son `quand` se relit à la fin de chaque verbe de premier niveau de la partie
 * (`relireLesConditionsDEtat`), qui le solde dès qu'il est vrai, quel que soit l'écrivain du fait : un Effet, une
 * clôture de verbe, ou l'objectif posé déjà vrai. Le solde l'archive (`objectifsSoldes`) et l'écrit au journal.
 */
import { describe, expect, it, onTestFinished } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest, REGLES_DE_GUERISON } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { LIVRE_D_INTERACTION } from './monde/seatingCatalogue.testkit';
import { MOIS_DE_FIXTURE } from '../engine/profilsDeVoyageDeTest.testkit';
import { cleActionJouee } from './monde/usable';
import { creerPartie, type Partie } from './partie';
import type { ResultatDeLAppel } from './partie/appels';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { entreeDePiste, type EntreeDuJournal } from '../engine/journal';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { EtatDeJeu } from './etat';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDeTest({
  'calendarPhases.json': LIVRE_D_AMBIANCE['calendarPhases.json'],
  ...LIVRE_DE_SCENE,
  'regles.json': REGLES_DE_GUERISON,
  'reglesOptionnelles.json': [...LIVRE_D_INTERACTION['reglesOptionnelles.json'], {
    type: 'reglesOptionnelles', id: 'penurie-d-eau', label: 'Pénurie d’eau', citation: 'LDB 18 l.338', source: { book: 'livre-de-base', page: 181 },
    group: 'Voyage', kind: 'flag', default: false,
  }, {
    type: 'reglesOptionnelles', id: 'voyage-privation-de-sommeil', label: 'Privation de sommeil', citation: 'LDB 18', source: { book: 'livre-de-base', page: 181 },
    group: 'Voyage', kind: 'flag', default: false,
  }],
  'calendarMonths.json': MOIS_DE_FIXTURE,
  'calendarWeekdays.json': [{ id: 'jour-du-test', type: 'calendarWeekdays', label: 'Jour du test', source: { book: 'livre-de-base', page: 1 } }],
});

const LEVIER = 'levier';
const TIRER = 'tirer';
const TEXTE = 'Ouvrir la herse';
const drapeau = (expr: string): ConditionCondCtx => ({ kind: 'flag', expr });
const objectif = (quand: ConditionCondCtx): Effect => ({ type: 'setObjective', id: 'herse', titre: TEXTE, desc: TEXTE, when: quand });
const poser = (flag: string): Effect => ({ type: 'setFlag', flag, value: true });

/** L'état d'un héros en salle, devant un levier qu'on ne tire qu'une fois (`unique`) si `levier` ; la sauvegarde
 *  refuse ce levier sans décor du catalogue. */
function enSalle(levier: boolean): EtatDeJeu {
  const porteur = combattantDeTest({ id: 'g', camp: 'groupe' });
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { tailleDuGroupe: 1, party: [porteur] } });
  banc.getState().creerLaCompagnie('Bande');
  const scene = emptyScene('salle', 6, 6, cat);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
  if (levier) scene.entities.push({ id: LEVIER, kind: 'prop', pos: { x: 3, y: 2 }, label: 'Levier', usable: { actions: [{ id: TIRER, label: 'Tirer', unique: true, flow: { kind: 'effet', effet: poser('grincement') } }] } });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'salle', projet: null });
  return banc.getState();
}

/** La partie ouverte sur `etat`, fermée à la fin du test. */
function ouvrir(etat: EtatDeJeu): Partie {
  const { graine, cadence, desFixes, persisterLeHeros } = ENTREES_DU_BANC;
  const partie = creerPartie(etat, { graine, cadence, desFixes, persisterLeHeros, catalogue: cat });
  onTestFinished(() => partie.fermer());
  return partie;
}

/** Joue `effets` en un verbe, qui doit s'appliquer. */
function jouer(partie: Partie, ...effets: Effect[]): ResultatDeLAppel {
  const flow: FlowDeScene = { kind: 'sequence', etapes: effets.map((effet) => ({ kind: 'effet', effet })) };
  const resultat = partie.jouerLeFlowDeScene({ flow });
  expect(resultat.refus).toBeUndefined();
  return resultat;
}

const pistes = (resultat: ResultatDeLAppel): EntreeDuJournal[] =>
  resultat.journal.flatMap((l) => (l.de === 'journal' && l.entree.sorte === 'piste' ? [l.entree] : []));
const ACCOMPLI = entreeDePiste({ genre: 'objectif', issue: 'accompli', objectif: { id: 'herse', nom: TEXTE } });

describe('un objectif à Condition se solde à la fin du verbe qui la rend vraie (#5213)', () => {
  it('drapeau posé par un Effet : soldé, archivé, dit au journal', () => {
    const partie = ouvrir(enSalle(false));
    jouer(partie, objectif(drapeau('herse-levee')));
    expect(partie.etat().objectives.map((o) => o.id)).toEqual(['herse']);
    const resultat = jouer(partie, poser('herse-levee'));
    expect(partie.etat().objectives).toEqual([]);
    expect(partie.etat().objectifsSoldes).toEqual([{ id: 'herse', titre: TEXTE, texte: TEXTE, when: drapeau('herse-levee') }]);
    expect(pistes(resultat)).toContainEqual(ACCOMPLI);
  });

  it('drapeau posé hors Effet, par la clôture du verbe (`marquerActionJouee`) : soldé à la fin du verbe', () => {
    const partie = ouvrir(enSalle(true));
    jouer(partie, objectif(drapeau(cleActionJouee(LEVIER, TIRER))));
    partie.envoyer({ type: 'jouerAction', args: [LEVIER, TIRER] });
    expect(partie.etat().flags[cleActionJouee(LEVIER, TIRER)]).toBe(true);
    expect(partie.etat().objectives).toEqual([]);
    expect(partie.etat().objectifsSoldes.map((o) => o.id)).toEqual(['herse']);
  });

  it('posé déjà vrai : soldé dans le verbe qui le pose', () => {
    const partie = ouvrir(enSalle(false));
    jouer(partie, poser('herse-levee'));
    const resultat = jouer(partie, objectif(drapeau('herse-levee')));
    expect(partie.etat().objectives).toEqual([]);
    expect(pistes(resultat)).toContainEqual(ACCOMPLI);
  });

  it('faux : l’objectif reste dans la pile', () => {
    const partie = ouvrir(enSalle(false));
    jouer(partie, objectif(drapeau('herse-levee')), poser('autre-chose'));
    const pile = partie.etat().objectives;
    jouer(partie, poser('encore'));
    expect(partie.etat().objectives, 'rien de soldé, la pile n’est pas réécrite').toBe(pile);
    expect(partie.etat().objectives.map((o) => o.id)).toEqual(['herse']);
    expect(partie.etat().objectifsSoldes).toEqual([]);
  });

  it('sauvé puis rechargé : le `quand` survit et solde encore', () => {
    const avant = ouvrir(enSalle(false));
    jouer(avant, objectif(drapeau('herse-levee')));
    const lue = lireSave(JSON.stringify(snapshotSave(avant.etat(), '2026-12-01T00:00:00Z')), null, cat);
    if (typeof lue === 'string') throw new Error(lue);
    const apres = ouvrir(chargerLaSave(lue, cat).etat);
    expect(apres.etat().objectives).toEqual([{ id: 'herse', titre: TEXTE, texte: TEXTE, when: drapeau('herse-levee') }]);
    jouer(apres, poser('herse-levee'));
    expect(apres.etat().objectives).toEqual([]);
  });

  it('`clearObjective` d’un id absent de la pile : rien ne s’écrit', () => {
    const partie = ouvrir(enSalle(false));
    expect(pistes(jouer(partie, { type: 'clearObjective', id: 'absent' }))).toEqual([]);
  });
});

const JOUR = 24 * 60;
/** La tenue de la herse : un huitième de jour, que l'horloge parcourt sans passer minuit, donc sans entretien quotidien. */
const TENUE = JOUR / 8;
/** L'objectif de la herse, à tenir `TENUE`. */
const aTenir = (): Effect => ({ type: 'setObjective', id: 'herse', titre: TEXTE, desc: TEXTE, when: drapeau('herse-tenue'), pendantJours: TENUE / JOUR });
/** Avance l'horloge de `minutes` par l'Effet `setTime`, en un verbe, sans passer minuit. */
function avancer(partie: Partie, minutes: number): void {
  const vise = (partie.etat().gameTime % JOUR) + minutes;
  expect(vise, 'prémisse : la même journée').toBeLessThan(JOUR);
  jouer(partie, { type: 'setTime', heure: Math.floor(vise / 60), minute: vise % 60 });
}
const pile = (partie: Partie) => partie.etat().objectives.map(({ id, tenue }) => [id, tenue]);

describe('un objectif à tenue se solde vrai à chaque relecture depuis sa durée (MyEdO/game#7216)', () => {
  it('vrai depuis moins que sa tenue : en pile, daté de sa première relecture vraie ; vrai depuis sa tenue : soldé', () => {
    const partie = ouvrir(enSalle(false));
    const debut = partie.etat().gameTime;
    jouer(partie, aTenir(), poser('herse-tenue'));
    avancer(partie, TENUE / 2);
    expect(pile(partie)).toEqual([['herse', { minutes: TENUE, depuis: debut }]]);
    avancer(partie, TENUE / 2);
    expect(partie.etat().objectives).toEqual([]);
    expect(partie.etat().objectifsSoldes.map(({ id, issue }) => [id, issue ?? 'atteint'])).toEqual([['herse', 'atteint']]);
  });

  it('une relecture fausse au milieu efface sa date : vraie de nouveau, la tenue recommence', () => {
    const partie = ouvrir(enSalle(false));
    jouer(partie, aTenir(), poser('herse-tenue'));
    avancer(partie, TENUE / 2);
    jouer(partie, { type: 'setFlag', flag: 'herse-tenue', value: false });
    expect(pile(partie), 'fausse : sa date effacée').toEqual([['herse', { minutes: TENUE }]]);
    jouer(partie, poser('herse-tenue'));
    const reprise = partie.etat().gameTime;
    avancer(partie, TENUE / 2);
    expect(pile(partie), 'sa tenue après la première date, sa moitié après la reprise').toEqual([['herse', { minutes: TENUE, depuis: reprise }]]);
    avancer(partie, TENUE / 2);
    expect(partie.etat().objectives).toEqual([]);
  });

  it('re-posé : sa tenue repart de zéro', () => {
    const partie = ouvrir(enSalle(false));
    jouer(partie, aTenir(), poser('herse-tenue'));
    avancer(partie, TENUE / 2);
    jouer(partie, aTenir());
    const repose = partie.etat().gameTime;
    avancer(partie, TENUE / 2);
    expect(pile(partie)).toEqual([['herse', { minutes: TENUE, depuis: repose }]]);
  });

  it('sauvé puis rechargé : sa date survit ; la sauvegarde refuse une date à venir', () => {
    const avant = ouvrir(enSalle(false));
    const debut = avant.etat().gameTime;
    jouer(avant, aTenir(), poser('herse-tenue'));
    const save = snapshotSave(avant.etat(), '2026-12-01T00:00:00Z');
    const lue = lireSave(JSON.stringify(save), null, cat);
    if (typeof lue === 'string') throw new Error(lue);
    expect(pile(ouvrir(chargerLaSave(lue, cat).etat))).toEqual([['herse', { minutes: TENUE, depuis: debut }]]);
    const aVenir = { ...save, data: { ...save.data, objectives: save.data.objectives.map((o) => ({ ...o, tenue: { minutes: TENUE, depuis: debut + 1 } })) } };
    expect(typeof lireSave(JSON.stringify(aVenir), null, cat)).toBe('string');
  });
});
