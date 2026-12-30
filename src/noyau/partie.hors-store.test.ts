/**
 * LA PARTIE, sans store (#2817 D9) : un hôte qui n'a que la surface du noyau (`./index`) joue une attaque
 * jusqu'à la clôture du combat, puis une intention de siège sans armement. Les dés viennent des entrées
 * (graine, dés fixés). Le duel est celui de `combatDeTest.testkit.ts`, dans la scène de fixture.
 */
import { beforeEach, describe, it, expect, onTestFinished, vi } from 'vitest';
import {
  creerPartie,
  etatInitialDuJeu,
  instantaneDeLaCoop,
  previewAttack,
  type EntreesDeLaPartie,
  type EtatDeJeu,
  type Intention,
  type Jeton,
  type Partie,
  type ResultatDeLAppel,
} from './index';
import { auContact, heroDuDuel } from './combatDeTest.testkit';
import { BRUNA, etatAttable, rangsAssis } from './taverneAttablee.testkit';
import { testScene } from '../scenes/test-fixture';
import { CLASSE_DES_ACTIONS_DU_NOYAU } from './classesDesActions';
import { portesDuMobile } from './marcheDuGroupe';
import { emptyScene } from './monde/scene';
import { entreeDeNarration } from '../engine/journal';
import { bus, EVT } from './bus';
import { reglerUneRegleMaison, remettreUneRegleMaison } from '../hote/reglesMaison';
import { unpackHouseRules } from './persistance/save';
import { preferenceDef } from './preferences';
import { choisirLaPreference } from './proprietaireDuJeu';
import { ditParLAppel, entreesDeLAppel } from './banc.testkit';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { coutureStep, displayStep, openSequence } from './rollSeam';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import { composerLeJeu } from '../hote/catalogue';
import { entiteDeLaLigne } from './combatLog';
import { fixtureText } from '../i18n/fixtureText';
import { texteRedige } from '../hote/journal.testkit';
import { naitreDOffice } from './cascade.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque } from './attaque.testkit';

/** Les textes que l'hôte rédige des entrées que l'appel `r` écrit au journal. */
const textesDeLAppel = (r: ResultatDeLAppel): string[] => entreesDeLAppel(r).map(texteRedige);

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };

const emis = ({ evenements }: ResultatDeLAppel) => evenements.flatMap((e) => (e.type === 'emis' ? [e.evt] : []));

/** Le duel ouvert par une première partie, puis gardé par l'hôte : `garder` réécrit l'état gardé avant
 *  la partie qui le reprend. La première partie fermée, la seconde s'ouvre dans le même contexte. */
function duel(garder: (etat: EtatDeJeu, duel: ReturnType<typeof auContact>) => EtatDeJeu = (e) => e) {
  const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
  expect(emis(ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' }))).toContain('arrivee_en_scene');
  naitreDOffice(() => ouverture.etat());
  ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
  const garde = ouverture.etat();
  ouverture.fermer();
  const contact = auContact(garde);
  return { ...contact, partie: creerPartie(garder({ ...garde, ...contact.patch }, contact), ENTREES) };
}

const combattant = (partie: Partie, id: string) => partie.etat().battle!.combatants.find((c) => c.id === id)!;

/** L'état d'un invité du siège 1 d'une session. */
const chezLInvite = (etat: EtatDeJeu): EtatDeJeu => ({ ...etat, net: { ...etat.net, mode: 'invite', mySeat: 1, roomCode: 'ABCDEF' } });

describe('la cadence et les dés fixés du joueur (#7945)', () => {
  const lues = () => [preferenceDef('combat-cadence')!.get(), preferenceDef('des-fixes')!.get()];
  const ouvrir = (cadence: EntreesDeLaPartie['cadence']) => creerPartie(etatInitialDuJeu(), { ...ENTREES, cadence, desFixes: false });
  beforeEach(() => {
    const avant = lues();
    choisirLaPreference('combat-cadence', 'manuel');
    choisirLaPreference('des-fixes', true);
    return () => {
      choisirLaPreference('combat-cadence', avant[0]);
      choisirLaPreference('des-fixes', avant[1]);
    };
  });

  it('une partie ouverte sous les siennes les rend à sa fermeture', () => {
    const partie = ouvrir('auto');
    expect(lues()).toEqual(['auto', false]);
    partie.fermer();
    expect(lues()).toEqual(['manuel', true]);
  });

  it('suspendue, la partie rend les siennes au joueur, et les reprend au prochain appel', () => {
    const partie = ouvrir('auto');
    partie.suspendre();
    expect(lues()).toEqual(['manuel', true]);
    partie.relever();
    expect(lues()).toEqual(['auto', false]);
    partie.fermer();
    expect(lues()).toEqual(['manuel', true]);
  });

  it('ce que le joueur choisit pendant la partie vaut encore après', () => {
    const partie = ouvrir('auto');
    choisirLaPreference('combat-cadence', 'rapide');
    partie.fermer();
    expect(lues()).toEqual(['rapide', true]);
  });

  it('ce que le joueur choisit pendant qu’une seconde partie est ouverte vaut pour la première à sa reprise (#6074)', () => {
    const [premiere, seconde] = [ouvrir('auto'), ouvrir('auto')];
    choisirLaPreference('combat-cadence', 'manuel');
    seconde.fermer();
    premiere.relever();
    expect(lues()).toEqual(['manuel', false]);
    premiere.fermer();
  });

  it('une partie ouverte pendant une autre rend à celle-ci les siennes, puis celle-ci au joueur', () => {
    const [premiere, seconde] = [ouvrir('rapide'), ouvrir('auto')];
    seconde.fermer();
    expect(lues()).toEqual(['rapide', false]);
    premiere.relever();
    premiere.fermer();
    expect(lues()).toEqual(['manuel', true]);
  });

  it.each([['la première avant la seconde', [0, 1]], ['la seconde, puis la première sans y revenir', [1, 0]]] as const)('deux parties ouvertes, fermées dans l’ordre « %s », rendent les siennes au joueur', (_nom, ordre) => {
    const parties = [ouvrir('rapide'), ouvrir('auto')];
    for (const rang of ordre) parties[rang].fermer();
    expect(lues()).toEqual(['manuel', true]);
  });
});

describe('creerPartie — une attaque jouée par la seule surface du noyau', () => {
  it('déclaration, jet, défense, critique, mise hors de combat, puis `jetValider@cascade` jusqu’à la clôture', () => {
    const { H, E, partie } = duel((etat, { E }) => {
      E.wounds.current = 1;
      return etat;
    });
    try {
      // `etat` est un `Get` : un lecteur de la surface s'y branche sans cast.
      expect(previewAttack(partie.etat, combattant(partie, H.id), combattant(partie, E.id)).inRange, 'l’aperçu ne mesure pas la cible').toBe(true);
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      expect(attaqueEnCours(partie.etat()), 'la déclaration n’a pas ouvert la fenêtre d’attaque').toMatchObject({ targetId: E.id, result: null });
      partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(partie.etat())] });
      partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 11, idDeLAttaque(partie.etat())] });
      const res = attaqueEnCours(partie.etat())!.result!;
      expect(res.attackerRoll, 'le dé fixé de l’entrée n’a pas été posé').toBe(11);
      expect(res.defenderDetail, 'la défense du Mutant n’a pas été jouée').toBeTruthy();
      expect(res).toMatchObject({ hit: true, critical: true });

      const confirmation = partie.envoyer({ type: 'jetValider', args: ['cascade'] });
      expect(confirmation.issue).toBe('appliquee');
      expect(emis(confirmation)).toContain('anim_attack');
      expect(confirmation.journal.flatMap((l) => (l.de === 'combat' ? [l.evenement] : [])), 'l’appel ne rend pas les lignes de combat qu’il a écrites').toEqual(partie.etat().battle!.log.slice(-5));
      expect(partie.etat().battle!.log.slice(-5).map((l) => l.kind)).toEqual(['attaque', 'critique', 'critique', 'information', 'information']);
      expect(combattant(partie, E.id).conditions).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'inconscient' })]));
      expect(confirmation.evenements, 'l’État gagné par l’appel se rend, une fois').toEqual(expect.arrayContaining([{ type: 'marqueGagnee', porteur: E.id, marque: { kind: 'etat', id: 'inconscient' }, perte: null }]));
      expect(partie.envoyer({ type: 'jetValider', args: ['cascade'] }).evenements.filter((e) => e.type === 'marqueGagnee' && e.marque.id === 'inconscient'), 'un État déjà porté ne se regagne pas').toEqual([]);

      const fin: string[] = [];
      for (let pas = 0; partie.etat().pendingCascade && pas < 10; pas++) {
        const cascade = partie.etat().pendingCascade!;
        const rangee = cascade.participants[cascade.cursor]?.participants?.find((r) => !r.result);
        fin.push(...emis(partie.envoyer(rangee ? { type: 'jetLancer', args: ['cascadeEnBande', rangee.id] } : { type: 'jetValider', args: ['cascade'] })));
      }
      expect(partie.etat().pendingCascade, 'la cascade de fin de combat ne s’est pas close').toBeNull();
      expect(partie.etat().battle!.over?.groupe).toBe('victoire');
      expect(fin).toContain('battle_over');
    } finally {
      partie.fermer();
    }
  });

  it('la marque que gagne le héros actif en combat se rend, lue sur sa fiche de combat (#5876)', () => {
    const { H, partie } = duel((etat, { H }) => {
      H.weapons = [...H.weapons, { uid: 'arc-du-duel', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true } as never];
      return etat;
    });
    try {
      const visee = partie.envoyer({ type: 'prendreLaVisee', args: [] });
      expect(combattant(partie, H.id).aiming, 'témoin : le héros vise').toBe(true);
      expect(visee.evenements.filter((e) => e.type === 'marqueGagnee')).toEqual([{ type: 'marqueGagnee', porteur: H.id, marque: { kind: 'action', id: 'visee' }, perte: null }]);
    } finally {
      partie.fermer();
    }
  });

  it('une intention de siège sans armement rend son verdict et laisse l’intention du propriétaire', () => {
    const { H, partie: armee } = duel((etat, { H }) => ({ ...etat, net: { ...etat.net, mode: 'hote', mySeat: 0, ownership: { [H.id]: 0 }, slots: [1, 0, 0, 0] } }));
    armee.envoyer({ type: 'armerLIntention', args: ['course'] });
    expect(armee.etat().localIntent, 'témoin : le propriétaire a armé SA Course').toEqual({ actionId: 'course' });
    const garde = armee.etat();
    armee.fermer();
    const partie = creerPartie({ ...garde, net: { ...garde.net, ownership: { [H.id]: 1 } } }, ENTREES);
    try {
      const loin = { x: H.pos!.x - 6, y: H.pos!.y };
      const horsPossession = partie.envoyer({ type: 'cliquerLaCase', args: [loin, undefined, { confirm: true }], siege: 2 });
      expect(horsPossession.issue, 'un siège qui ne possède pas l’acteur a passé la possession').toBe('refusee');
      expect(horsPossession.refus).toEqual({ motif: 'jetFerme', fermeture: 'horsSiege' });
      expect(horsPossession.journal).toEqual([]);
      const sansArmement = partie.envoyer({ type: 'cliquerLaCase', args: [loin, undefined, { confirm: true }], siege: 1 });
      expect(sansArmement.issue).toBe('appliquee');
      expect(sansArmement.refus).toEqual({ motif: 'courseNonArmee' });
      expect(sansArmement.journal).toEqual([]);
      expect(partie.etat().refus).toBeNull();
      expect(partie.etat().localIntent, 'le clic du siège a dissous l’intention du propriétaire').toEqual({ actionId: 'course' });
      expect(partie.etat().pendingCascade, 'le siège a couru sur la case du propriétaire').toBeNull();
      expect(combattant(partie, H.id).pos).toEqual({ x: 10, y: 10 });
    } finally {
      partie.fermer();
    }
  });
});

describe('creerPartie — l’intention sans siège joue l’action de l’état (#3009)', () => {
  it('chez un invité, un verbe de l’allowlist part à l’hôte par l’enrobage, rien ne se joue chez lui', () => {
    const partie = creerPartie(chezLInvite(etatAttable()), ENTREES);
    try {
      const envoi = vi.fn();
      partie.etat().transmettreLesIntentions(envoi);
      partie.envoyer({ type: 'renvoyerLeHeros', args: [BRUNA.id] });
      expect(envoi.mock.calls).toEqual([['renvoyerLeHeros', [BRUNA.id]]]);
      expect(partie.etat().party.map((h) => h.id), 'l’invité a renvoyé le héros dans sa copie').toContain(BRUNA.id);
    } finally {
      partie.fermer();
    }
  });

  it('chez un invité, l’intention armée (verbe `local`) se pose chez lui sans partir, puis le clic du champ part avec son `intentionId`', () => {
    const { H, partie: ouverte } = duel();
    const garde = ouverte.etat();
    ouverte.fermer();
    const partie = creerPartie(chezLInvite({ ...garde, net: { ...garde.net, ownership: { [H.id]: 1 }, slots: [1, 0, 0, 0] } }), ENTREES);
    try {
      const envoi = vi.fn();
      partie.etat().transmettreLesIntentions(envoi);
      partie.envoyer({ type: 'armerLIntention', args: ['course'] });
      expect(partie.etat().localIntent, 'l’intention armée se pose chez l’invité').toEqual({ actionId: 'course' });
      expect(envoi, 'un verbe `local` ne part pas').not.toHaveBeenCalled();
      const loin = { x: H.pos!.x - 6, y: H.pos!.y };
      partie.envoyer({ type: 'cliquerLaCase', args: [loin, undefined, { confirm: true }] });
      expect(envoi.mock.calls).toEqual([['cliquerLaCase', [loin, undefined, { confirm: true, intentionId: 'course' }]]]);
      expect(combattant(partie, H.id).pos, 'le clic ne s’est pas joué chez l’invité').toEqual(H.pos);
    } finally {
      partie.fermer();
    }
  });

  /** Les verbes de classe `hôte`, lus à la table. */
  const VERBES_D_HOTE = Object.entries(CLASSE_DES_ACTIONS_DU_NOYAU).flatMap(([verbe, classe]) => (classe === 'hôte' ? [verbe as keyof typeof CLASSE_DES_ACTIONS_DU_NOYAU] : []));
  /** L'intention d'un verbe envoyée sans argument : la garde passe avant toute lecture des arguments. */
  const sansArgument = (verbe: string): Intention => ({ type: verbe, args: [] }) as unknown as Intention;
  /** L'état sans fonction ni journal, ni son compte, ni le refus dit : ce qu'un geste refusé ne doit pas changer. */
  const horsJournal = (partie: Partie): string => JSON.stringify({ ...partie.etat(), journal: undefined, lignesAuJournal: undefined, faitsDuTour: undefined, refus: undefined });

  it('chez un invité, hors combat, chaque verbe `hôte` se refuse à l’écran sans rien jouer, écrire ni envoyer', () => {
    expect(VERBES_D_HOTE, 'la classe `hôte` est l’administration de la partie : ses sièges (#5287, MyEdO/game#5221) et le contenu de son projet (MyEdO/game#5300), rien d’autre')
      .toEqual(['affecterLeHerosAuSiege', 'affecterLEmplacementAuSiege', 'affecterLeSiegeMJ', 'affecterLeParticipantAuSiege', 'affecterLaCompagnieAuSiege', 'poserLeContenuDuProjet']);
    const partie = creerPartie(chezLInvite(etatAttable()), ENTREES);
    try {
      const envoi = vi.fn();
      partie.etat().transmettreLesIntentions(envoi);
      for (const verbe of VERBES_D_HOTE) {
        const avant = horsJournal(partie);
        const appel = partie.envoyer(sansArgument(verbe));
        expect(appel.issue, verbe).toBe('appliquee');
        expect(ditParLAppel(partie, appel), verbe).toEqual({ journal: [], refus: { motif: 'hoteSeul' } });
        expect(horsJournal(partie), `${verbe} s’est joué dans la copie de l’invité`).toBe(avant);
      }
      expect(envoi, 'un verbe `hôte` est parti à l’hôte').not.toHaveBeenCalled();
    } finally {
      partie.fermer();
    }
  });

  it('chez un invité, en combat, chaque verbe `hôte` pose son refus à la bannière', () => {
    const { partie: ouverte } = duel();
    const garde = ouverte.etat();
    ouverte.fermer();
    const partie = creerPartie(chezLInvite(garde), ENTREES);
    try {
      for (const verbe of VERBES_D_HOTE) {
        const refusPrecedent = partie.etat().refus;
        partie.envoyer(sansArgument(verbe));
        expect(partie.etat().refus, `${verbe} n’a pas posé de refus neuf`).not.toBe(refusPrecedent);
        expect(partie.etat().refus?.raison, verbe).toEqual({ motif: 'hoteSeul' });
      }
    } finally {
      partie.fermer();
    }
  });

  it('M3 (e) : chez un invité, une intention qui porte un siège se refuse sans rien jouer, émettre ni envoyer, hors combat et en combat', () => {
    const attable = creerPartie(chezLInvite(etatAttable()), ENTREES);
    try {
      const envoi = vi.fn();
      attable.etat().transmettreLesIntentions(envoi);
      const avant = horsJournal(attable);
      const appel = attable.envoyer({ type: 'renvoyerLeHeros', args: [BRUNA.id], siege: 1 });
      expect(appel.issue).toBe('appliquee');
      expect(ditParLAppel(attable, appel)).toEqual({ journal: [], refus: { motif: 'siegeHoteSeul' } });
      expect(horsJournal(attable), 'l’intention du siège s’est jouée dans la copie de l’invité').toBe(avant);
      expect(envoi, 'l’intention du siège est partie à l’hôte').not.toHaveBeenCalled();
    } finally {
      attable.fermer();
    }
    const { H, partie: ouverte } = duel();
    const garde = ouverte.etat();
    ouverte.fermer();
    const partie = creerPartie(chezLInvite({ ...garde, net: { ...garde.net, ownership: { [H.id]: 1 }, slots: [1, 0, 0, 0] } }), ENTREES);
    try {
      const envoi = vi.fn();
      partie.etat().transmettreLesIntentions(envoi);
      const avant = horsJournal(partie);
      const appel = partie.envoyer({ type: 'jetLancer', args: ['cascade'], siege: 1 });
      expect(appel.evenements, 'le refus a émis').toEqual([]);
      expect(partie.etat().refus?.raison).toEqual({ motif: 'siegeHoteSeul' });
      expect(JSON.stringify({ ...partie.etat(), refus: undefined, journal: undefined, lignesAuJournal: undefined, faitsDuTour: undefined }), 'l’intention du siège s’est jouée').toBe(JSON.stringify({ ...JSON.parse(avant), refus: undefined }));
      expect(envoi).not.toHaveBeenCalled();
    } finally {
      partie.fermer();
    }
  });

  it('en partie locale et chez l’hôte d’une session sans siège MJ, un verbe `monde` se joue : la porte fermée s’ouvre', () => {
    const scene = emptyScene('scene-test', 4, 4);
    scene.effectZones = [{ id: 'piece', label: 'Pièce', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 } }];
    scene.walls = [{ x: 1, y: 1, side: 'N', door: true, closed: true }];
    const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
    ouverture.lancer({ party: [heroDuDuel()], scene, projet: null });
    naitreDOffice(() => ouverture.etat());
    const garde = { ...ouverture.etat(), partyPos: { x: 1, y: 1 } };
    ouverture.fermer();
    for (const mode of ['local', 'hote'] as const) {
      const partie = creerPartie({ ...garde, net: { ...garde.net, mode, roomCode: mode === 'hote' ? 'ABCDEF' : garde.net.roomCode } }, ENTREES);
      try {
        const porte = portesDuMobile(partie.etat()).find((p) => p.kind === 'door-closed');
        expect(porte, `${mode} : fixture sans porte fermée`).toBeTruthy();
        partie.envoyer({ type: 'actionnerLaPorte', args: [porte!.id] });
        expect(portesDuMobile(partie.etat()).find((p) => p.id === porte!.id)?.kind, `${mode} : la porte ne s’est pas ouverte`).toBe('door-open');
      } finally {
        partie.fermer();
      }
    }
  });

  it('chez l’hôte d’une session, le verbe se joue chez lui comme en partie locale', () => {
    const etat = etatAttable();
    const partie = creerPartie({ ...etat, net: { ...etat.net, mode: 'hote', roomCode: 'ABCDEF' } }, ENTREES);
    try {
      partie.envoyer({ type: 'renvoyerLeHeros', args: [BRUNA.id] });
      expect(partie.etat().party.map((h) => h.id)).not.toContain(BRUNA.id);
    } finally {
      partie.fermer();
    }
  });
});

describe('creerPartie — le geste d’une ligne de combat (#5876)', () => {
  it('l’action jouée pousse son geste à son auteur, à son rang parmi les événements ; toute ligne qui nomme son entité porte son auteur', () => {
    const { H, partie } = duel();
    try {
      const appel = partie.envoyer({ type: 'prendreLaDefensive', args: [] });
      expect(appel.evenements.filter((e) => e.type === 'geste')).toEqual([{ type: 'geste', de: H.id, entite: { kind: 'action', id: 'defensive' } }]);
      const log = partie.etat().battle!.log;
      expect(log.filter((l) => entiteDeLaLigne(l) !== undefined).length, 'aucune ligne ne nomme son entité').toBeGreaterThan(0);
      expect(log.filter((l) => entiteDeLaLigne(l) !== undefined && l.actorId === undefined && l.entree.sorte !== 'fait')).toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it('chez l’invité, la ligne de combat reçue de l’hôte pousse le geste qu’elle nomme', () => {
    const { H, partie: hote } = duel((etat) => ({ ...etat, net: { ...etat.net, mode: 'hote', mySeat: 0, roomCode: 'ABCDEF' } }));
    const avant = instantane(hote);
    hote.envoyer({ type: 'prendreLaDefensive', args: [] });
    const apres = instantane(hote);
    hote.fermer();
    const invite = creerPartie(chezLInvite(etatInitialDuJeu()), ENTREES);
    try {
      expect(invite.recevoir(avant).evenements.filter((e) => e.type === 'geste'), 'le premier instantané est la référence').toEqual([]);
      expect(invite.recevoir(apres).evenements.filter((e) => e.type === 'geste')).toEqual([{ type: 'geste', de: H.id, entite: { kind: 'action', id: 'defensive' } }]);
    } finally {
      invite.fermer();
    }
  });
});

describe('creerPartie — le journal de l’appel, capté à ses écrivains', () => {

  it('une scène où l’on entre deux fois rend deux fois sa ligne d’entrée, une par appel', () => {
    const scene = { ...testScene(), startMessage: { texte: 'Vous entrez dans la salle.' } };
    const partie = creerPartie(etatInitialDuJeu(), ENTREES);
    try {
      expect(textesDeLAppel(partie.lancer({ party: [heroDuDuel()], scene, projet: null }))).toEqual(['Vous entrez dans la salle.']);
      expect(textesDeLAppel(partie.lancer({ party: [heroDuDuel()], scene, projet: null })), 'la seconde entrée n’a rendu aucune ligne').toEqual(['Vous entrez dans la salle.']);
    } finally {
      partie.fermer();
    }
  });

  it('un journal plein d’une ligne rend cette ligne, écrite de nouveau par l’appel', () => {
    const entree = 'Vous entrez dans la salle.';
    const scene = { ...testScene(), startMessage: { texte: entree } };
    const partie = creerPartie({ ...etatInitialDuJeu(), journal: Array.from({ length: 41 }, () => entreeDeNarration(fixtureText(entree))) }, ENTREES);
    try {
      expect(textesDeLAppel(partie.lancer({ party: [heroDuDuel()], scene, projet: null }))).toEqual([entree]);
      expect(textesDeLAppel(partie.lancer({ party: [heroDuDuel()], scene, projet: null }))).toEqual([entree]);
    } finally {
      partie.fermer();
    }
  });
});

describe('creerPartie — la machinerie n’est pas une intention (#3370)', () => {
  it('`lancerLaScene` ne se type pas en `Intention` : une scène se lance par `lancer`', () => {
    // @ts-expect-error `lancerLaScene` est un membre de `MachinerieDuNoyau`, qu'aucune `Intention` ne nomme.
    const intention: Intention = { type: 'lancerLaScene', args: [testScene()] };
    expect(intention.type).toBe('lancerLaScene');
  });
});

describe('creerPartie — le tick auto et `reprendre`', () => {
  it('en cadence `auto`, l’hôte qui rejoue les jetons mène le combat à sa fin ; un jeton déjà repris est inconnu', () => {
    const partie = creerPartie(etatInitialDuJeu(), { ...ENTREES, cadence: 'auto', desFixes: false });
    try {
      const file: Jeton[] = [];
      const suivre = (r: ResultatDeLAppel) => file.push(...r.evenements.flatMap((e) => (e.type === 'programme' ? [e.jeton] : [])));
      suivre(partie.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' }));
      suivre(partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] }));
      expect(file.length, 'le début du combat n’a programmé aucun tick').toBeGreaterThan(0);
      const premier = file[0];
      for (let pas = 0; file.length && pas < 5000 && !partie.etat().battle?.over; pas++) {
        const reprise = partie.reprendre(file.shift()!);
        expect(reprise.issue).toBe('appliquee');
        suivre(reprise);
      }
      expect(partie.etat().battle?.over, 'les reprises n’ont pas mené le combat à sa fin').toBeTruthy();
      expect(partie.reprendre(premier).issue).toBe('jeton-inconnu');
    } finally {
      partie.fermer();
    }
  });
});

describe('creerPartie — le `set` du propriétaire', () => {
  it('applique la transition du jeu après l’écriture : la chaise suit le corps', () => {
    const partie = creerPartie(etatAttable(), ENTREES);
    try {
      expect(rangsAssis(partie.etat().scene)).toEqual([1, 2]);
      partie.envoyer({ type: 'renvoyerLeHeros', args: [BRUNA.id] });
      expect(rangsAssis(partie.etat().scene), 'le retrait d’un héros n’a levé aucune chaise').toEqual([1]);
    } finally {
      partie.fermer();
    }
  });

  it('une partie fermée ne reçoit plus rien', () => {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES);
    partie.fermer();
    expect(() => partie.envoyer({ type: 'terminerLeTour', args: [] })).toThrow(/partie fermée/);
  });
});


/** L'instantané que l'hôte diffuse, copié comme le réseau le porte. */
const instantane = (hote: Partie): Record<string, unknown> => JSON.parse(JSON.stringify(instantaneDeLaCoop(hote.etat()))) as Record<string, unknown>;
const deCombat = ({ journal }: ResultatDeLAppel) => journal.flatMap((l) => (l.de === 'combat' ? [l.evenement] : []));
const etatsGagnesDe = ({ evenements }: ResultatDeLAppel) => evenements.filter((e) => e.type === 'marqueGagnee' && e.marque.kind === 'etat');

/** Joue `jouer` sur une partie d'hôte ouverte sur `depart`, qui pousse à `diffuser` les instantanés qu'elle diffuse ; la ferme. */
function chezLHote(depart: EtatDeJeu, jouer: (hote: Partie, diffuser: () => void) => void): Record<string, unknown>[] {
  const diffuses: Record<string, unknown>[] = [];
  const hote = creerPartie({ ...depart, net: { ...depart.net, mode: 'hote', mySeat: 0, roomCode: 'ABCDEF' } }, ENTREES);
  try {
    jouer(hote, () => diffuses.push(instantane(hote)));
  } finally {
    hote.fermer();
  }
  return diffuses;
}

/** Une partie d'invité ouverte, l'hôte fermé ; fermée après `jouer`. */
function invite(jouer: (partie: Partie) => void, depart: EtatDeJeu = etatInitialDuJeu()): void {
  const partie = creerPartie(chezLInvite(depart), ENTREES);
  try {
    jouer(partie);
  } finally {
    partie.fermer();
  }
}

describe('Partie.recevoir — l’instantané de l’hôte entre par un appel (#3009 E3r)', () => {
  it('R1 : pose l’état de l’hôte, l’invité garde son identité réseau, et ses verbes partent encore à l’hôte', () => {
    const [premier, second] = chezLHote(etatAttable(), (hote, diffuser) => {
      diffuser();
      hote.etat().ecrireAuJournal(entreeDeNarration(fixtureText('Une ligne de l’hôte.')));
      diffuser();
    });
    invite((partie) => {
      const envoi = vi.fn();
      partie.etat().transmettreLesIntentions(envoi);
      partie.recevoir(premier);
      partie.recevoir(second);
      expect(partie.etat().scene?.id, 'la scène de l’hôte n’est pas posée').toBe(etatAttable().scene?.id);
      expect(partie.etat().party.map((h) => h.id)).toEqual(etatAttable().party.map((h) => h.id));
      expect(partie.etat().net).toMatchObject({ mode: 'invite', mySeat: 1 });
      partie.envoyer({ type: 'renvoyerLeHeros', args: [BRUNA.id] });
      expect(envoi.mock.calls, 'après deux instantanés, le verbe ne part plus à l’hôte').toEqual([['renvoyerLeHeros', [BRUNA.id]]]);
    });
  });

  it('R2 : le journal arrive une fois ; deux lignes écrites entre deux instantanés arrivent dans l’ordre', () => {
    const [zero, deux] = chezLHote(etatInitialDuJeu(), (hote, diffuser) => {
      diffuser();
      hote.etat().ecrireAuJournal(entreeDeNarration(fixtureText('Première.')));
      hote.etat().ecrireAuJournal(entreeDeNarration(fixtureText('Seconde.')));
      diffuser();
    });
    invite((partie) => {
      expect(textesDeLAppel(partie.recevoir(zero))).toEqual([]);
      expect(textesDeLAppel(partie.recevoir(deux))).toEqual(['Première.', 'Seconde.']);
      expect(textesDeLAppel(partie.recevoir(deux)), 'le même instantané redit le journal').toEqual([]);
    });
  });

  it('R3 : une ligne que l’invité écrit chez lui ne décale pas le compte de l’hôte', () => {
    const [zero, deux] = chezLHote(etatAttable(), (hote, diffuser) => {
      diffuser();
      hote.etat().ecrireAuJournal([entreeDeNarration(fixtureText('Une.')), entreeDeNarration(fixtureText('Deux.'))]);
      diffuser();
    });
    const ligneDeLInvite = (partie: Partie) => partie.etat().ecrireAuJournal(entreeDeNarration(fixtureText('Une ligne de l’invité.')));
    invite((partie) => {
      partie.recevoir(zero);
      ligneDeLInvite(partie);
      expect(textesDeLAppel(partie.recevoir(deux))).toEqual(['Une ligne de l’invité.', 'Une.', 'Deux.']);
      ligneDeLInvite(partie);
      expect(textesDeLAppel(partie.recevoir(deux))).toEqual(['Une ligne de l’invité.']);
    });
  });

  it('R4 : la fenêtre de l’hôte borne ce qui arrive entre deux instantanés', () => {
    const lignes = Array.from({ length: 205 }, (_, i) => `Ligne ${i + 1}.`);
    const [zero, uneAUne, enUnAppel] = chezLHote(etatInitialDuJeu(), (hote, diffuser) => {
      diffuser();
      for (const ligne of lignes) hote.etat().ecrireAuJournal(entreeDeNarration(fixtureText(ligne)));
      diffuser();
      hote.etat().ecrireAuJournal(lignes.map((l) => entreeDeNarration(fixtureText(l))));
      diffuser();
    });
    invite((partie) => {
      partie.recevoir(zero);
      expect(textesDeLAppel(partie.recevoir(uneAUne))).toEqual(lignes.slice(-201));
      expect(textesDeLAppel(partie.recevoir(enUnAppel))).toEqual(lignes);
    });
  });

  it('R5 : une partie relancée après une avance de l’horloge rend son message de départ une fois, et rien sans message', () => {
    const texte = 'Vous entrez dans la salle.';
    for (const scene of [{ ...testScene(), startMessage: { texte } }, testScene()]) {
      const [lancee, avancee, relancee] = chezLHote(etatInitialDuJeu(), (hote, diffuser) => {
        hote.lancer({ party: [heroDuDuel()], scene, projet: null });
        naitreDOffice(() => hote.etat());
        diffuser();
        hote.etat().avancerLeTemps(60);
        diffuser();
        hote.lancer({ party: [heroDuDuel()], scene, projet: null });
        naitreDOffice(() => hote.etat());
        diffuser();
      });
      invite((partie) => {
        partie.recevoir(lancee);
        partie.recevoir(avancee);
        const recu = partie.recevoir(relancee);
        expect(recu.neuve, 'témoin : l’instantané relancé n’est pas `neuve`').toBe(true);
        expect(entreesDeLAppel(recu).filter((e) => !e.ailleurs).map(texteRedige)).toEqual(scene.startMessage ? [texte] : []);
        expect(textesDeLAppel(partie.relever())).toEqual([]);
      });
    }
  });

  it('R6 : la suite d’un combat rend sa queue, un combat neuf son journal entier, même égal au dernier reçu', () => {
    const lancement = { party: [heroDuDuel()], scene: { ...testScene(), startMessage: { texte: 'Vous entrez dans la salle.' } }, projet: null, combatDirect: 'enc-mutants' };
    let garde = etatInitialDuJeu();
    const [avant, premier, second] = chezLHote(garde, (hote, diffuser) => {
      hote.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null });
      naitreDOffice(() => hote.etat());
      diffuser();
      hote.etat().ensemencerLeTirage(7);
      hote.lancer(lancement);
      naitreDOffice(() => hote.etat());
      diffuser();
      hote.etat().ensemencerLeTirage(7);
      hote.lancer(lancement);
      naitreDOffice(() => hote.etat());
      diffuser();
      hote.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
      garde = hote.etat();
    });
    const { E, patch } = auContact(garde);
    const [suite] = chezLHote({ ...garde, ...patch }, (hote, diffuser) => {
      hote.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      hote.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(hote.etat())] });
      hote.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 11, idDeLAttaque(hote.etat())] });
      hote.envoyer({ type: 'jetValider', args: ['cascade'] });
      diffuser();
    });
    const log = (i: Record<string, unknown>) => (i.battle as { log: unknown[] }).log;
    expect(log(second), 'témoin : les deux ouvertures diffèrent').toEqual(log(premier));
    expect(log(suite).length, 'témoin : l’attaque n’a rien écrit au combat').toBeGreaterThan(log(second).length);
    invite((partie) => {
      partie.recevoir(avant);
      expect(deCombat(partie.recevoir(premier))).toEqual(log(premier));
      const lignesAvant = partie.etat().lignesAuJournal;
      expect(deCombat(partie.recevoir(second)), 'le combat relancé passe pour la suite du premier').toEqual(log(second));
      expect(partie.etat().lignesAuJournal, 'le second lancement remet le compte du journal à zéro').toBeGreaterThan(lignesAvant);
      expect(deCombat(partie.recevoir(suite))).toEqual(log(suite).slice(log(second).length));
      expect(deCombat(partie.recevoir(suite)), 'le même instantané redit le combat').toEqual([]);
      expect(deCombat(partie.relever()), 'la capture redit le combat reçu').toEqual([]);
      expect(partie.etat().combatsOuverts).toBe(2);
    });
  });

  it('R7 : le premier instantané ne rend ni ligne ni État gagné ; au suivant, l’État gagné chez l’hôte sort', () => {
    const { E, partie: hote } = duel((etat, { E }) => {
      E.wounds.current = 1;
      return { ...etat, net: { ...etat.net, mode: 'hote', mySeat: 0, roomCode: 'ABCDEF' } };
    });
    let avantLeCoup: Record<string, unknown>, apresLeCoup: Record<string, unknown>;
    try {
      avantLeCoup = instantane(hote);
      hote.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      hote.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(hote.etat())] });
      hote.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 11, idDeLAttaque(hote.etat())] });
      hote.envoyer({ type: 'jetValider', args: ['cascade'] });
      apresLeCoup = instantane(hote);
    } finally {
      hote.fermer();
    }
    const inconscient = { type: 'marqueGagnee', porteur: E.id, marque: { kind: 'etat', id: 'inconscient' }, perte: null };
    invite((partie) => {
      const premier = partie.recevoir(apresLeCoup);
      expect(combattant(partie, E.id).conditions.map((c) => c.id), 'témoin : le Mutant reçu n’est pas inconscient').toContain('inconscient');
      expect(etatsGagnesDe(premier)).toEqual([]);
      expect(premier.journal).toEqual([]);
    });
    invite((partie) => {
      partie.recevoir(avantLeCoup);
      expect(etatsGagnesDe(partie.recevoir(apresLeCoup))).toEqual(expect.arrayContaining([inconscient]));
    });
  });

  it('publie chaque bascule effective d’une règle maison à la coop, même sans porteur à reprojeter', () => {
    const initial = etatInitialDuJeu();
    const partie = creerPartie({ ...initial, net: { ...initial.net, mode: 'hote' } }, ENTREES);
    const regle = 'combat-aa-armement';
    const publications: unknown[] = [];
    const arreter = partie.abonner(() => {
      publications.push(unpackHouseRules(instantaneDeLaCoop(partie.etat())).rules);
    });
    try {
      expect(partie.etat().party).toEqual([]);
      reglerUneRegleMaison(null, {}, partie, 'test-bandes-auto', 'off');
      remettreUneRegleMaison(null, {}, partie, 'test-bandes-auto');
      reglerUneRegleMaison(null, {}, partie, regle, true);
      reglerUneRegleMaison(null, {}, partie, regle, true);
      remettreUneRegleMaison(null, {}, partie, regle);
      remettreUneRegleMaison(null, {}, partie, regle);
      expect(publications).toEqual([{ 'test-bandes-auto': 'off' }, {}, { [regle]: true }, {}]);
    } finally {
      arreter();
      partie.fermer();
    }
  });

  it('R8 : `relever` rend une fois l’écrit hors appel, `abonner` suit chaque écriture, un appel qui lève ne jette que le sien', () => {
    invite((partie) => {
      const vu = vi.fn();
      const desabonner = partie.abonner(vu);
      partie.etat().ecrireAuJournal(entreeDeNarration(fixtureText('Hors appel.')));
      bus.emit(EVT.SCENE_DIRTY);
      expect(vu).toHaveBeenCalledTimes(1);
      desabonner();
      partie.etat().ecrireAuJournal(entreeDeNarration(fixtureText('Hors appel, encore.')));
      expect(vu, 'appelée après le désabonnement').toHaveBeenCalledTimes(1);
      // L'abonné d'un hôte qui lève sur une écriture qui suit l'arrivée en scène : l'appel a déjà écrit et émis.
      let arrivee = false;
      const desabonnerDuBus = bus.on(EVT.ARRIVEE_EN_SCENE, () => (arrivee = true));
      const desabonnerLeveur = partie.abonner(() => {
        if (arrivee) throw new Error('abonné de l’hôte');
      });
      try {
        expect(() => partie.lancer({ party: [heroDuDuel()], scene: { ...testScene(), startMessage: { texte: 'Ligne de l’appel levé.' } }, projet: null })).toThrow('abonné de l’hôte');
      } finally {
        desabonnerLeveur();
        desabonnerDuBus();
      }
      const releve = partie.relever();
      expect(textesDeLAppel(releve)).toEqual(['Hors appel.', 'Hors appel, encore.']);
      expect(emis(releve), 'l’appel levé a laissé ce qu’il avait émis, ou jeté ce qui l’attendait').toEqual(['scene_dirty']);
      const vide = partie.relever();
      expect([...vide.journal, ...vide.evenements]).toEqual([]);
    });
  });
});

describe('aucun appel ne rend la main sur une étape de couture (MyEdO/game#7557)', () => {
  const KIND = 'etape-de-fixture';
  const lue = (id: string) => displayStep({ id, kind: cleDeFixture(KIND), label: fixtureText(id), worldOwner: true });
  const couture = (id: string) => coutureStep({ id, kind: cleDeFixture(KIND), label: fixtureText(id) });
  const sequence = (participants: CascadeStep[], reste: Partial<PendingCascade> = {}): PendingCascade => ({ title: fixtureText('Séquence'), purpose: 'test', participants, cursor: 0, seq: participants.length, ...reste });
  /** La partie à l'état `garde`, son étape `a` ouvrant à sa validation une séquence d'un autre but. */
  function ouvrir(garde: Partial<EtatDeJeu>) {
    const partie = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', ...garde }, ENTREES);
    onTestFinished(() => partie.fermer());
    const jouees: string[] = [];
    avecLesTables({ appliers: { [KIND]: (get, set, etape) => {
      jouees.push(etape.id);
      if (etape.id === 'a') openSequence(get, set, { title: fixtureText('Ouverte'), purpose: 'upkeep', steps: [couture('ouverte'), lue('b')] });
      return undefined;
    } } });
    const auCurseur = () => { const p = partie.etat().pendingCascade; return p?.participants[p.cursor]?.id ?? null; };
    return { partie, jouees, auCurseur };
  }
  const valider = { type: 'jetValider', args: ['cascade'] } satisfies Intention;

  it('ouverte par la conséquence d’une autre étape', () => {
    const { partie, jouees, auCurseur } = ouvrir({ pendingCascade: sequence([lue('a')]) });
    partie.envoyer(valider);
    expect([jouees, auCurseur()]).toEqual([['a', 'ouverte'], 'b']);
  });

  it.each<[string, Partial<PendingCascade>]>([
    ['à une séquence suspendue', {}],
    ['à une séquence que le pilote immédiat a parquée', { piloteImmediat: { arret: 'tenues' } }],
  ])('à la reprise, %s', (_nom, reste) => {
    const { partie, jouees, auCurseur } = ouvrir({ pendingCascade: sequence([lue('fin')], { purpose: 'upkeep' }), suspendedCascades: [sequence([couture('c'), couture('d'), lue('b')], reste)] });
    partie.envoyer(valider);
    expect([jouees, auCurseur()]).toEqual([['fin', 'c', 'd'], 'b']);
  });

  it('chez l’invité, l’étape attend l’hôte', () => {
    const { partie, jouees, auCurseur } = ouvrir(chezLInvite({ ...etatInitialDuJeu(), pendingCascade: sequence([couture('c'), lue('b')]) }));
    partie.reprendreLaCadence();
    expect([jouees, auCurseur()]).toEqual([[], 'c']);
  });
});
