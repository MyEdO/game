/**
 * LES DÉCISIONS DU MONDE SE JOUENT AU SIÈGE DU MONDE (#4813). Question tenue ici : un geste qui n'appartient à aucun
 * combattant (la classe `monde`, et les gestes de fenêtre que leur registre déclare au monde), quel siège le joue, et
 * lequel se le voit refuser avant tout effet ? Réponse : le siège du monde (`worldSeat`, le siège MJ quand il existe,
 * l'hôte sinon), par une seule table de vérité, au refus local (`refusDeLIntention`, `Partie.envoyer`) comme à la route
 * de l'hôte (`intentAllowedFor`).
 */
import { describe, it, expect, vi } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type EtatDeJeu, type Intention, type Partie } from './index';
import { initialNet, type Jeu, type NetState } from './etat';
import { ACTIONS_DU_MONDE } from './classesDesActions';
import { refusDeLIntention } from './intentionsDeSiege';
import { intentAllowedFor } from './netOwnership';
import { refusDeLaValidationNommee } from './validationDeFenetre';
import { refusAuSiegeDuMonde } from './banc.testkit';
import { etatAttable } from './taverneAttablee.testkit';
import { heroDuDuel } from './combatDeTest.testkit';
import { portesDuMobile } from './marcheDuGroupe';
import { composerLeJeu } from '../hote/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { emptyScene } from './monde/sceneNeuve';

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
const NOMS = { 0: 'Hôte', 1: 'Meneuse', 2: 'Joueur' };

/** La session `net` posée sur l'état `etat`. */
const enSession = (etat: EtatDeJeu, net: Partial<NetState>): EtatDeJeu => ({ ...etat, net: { ...initialNet(), seatNames: NOMS, roomCode: 'ABCDEF', ...net } });
/** L'intention d'un verbe envoyée sans argument : le refus du siège passe avant toute lecture des arguments. */
const sansArgument = (verbe: string, siege?: number): Intention => ({ type: verbe, args: [], ...(siege === undefined ? {} : { siege }) }) as unknown as Intention;
/** Le refus du dernier geste de `partie`, dit à l’écran (`refuserGeste`). */
const derniere = (partie: Partie): RaisonDuRefus | undefined => partie.etat().refus?.raison;
/** L'état sans fonction ni journal, ni bannière de refus : ce qu'un geste refusé ne doit pas changer. */
const horsJournal = (partie: Partie): string => JSON.stringify({ ...partie.etat(), journal: undefined, lignesAuJournal: undefined, faitsDuTour: undefined, refus: undefined });

/** Chaque régime de la table : la session, les sièges admis par la route de l'hôte, et les sièges qui jouent localement. */
const REGIMES: readonly (readonly [string, Partial<NetState>, readonly number[]])[] = [
  ['coop sans MJ', { mode: 'hote', mySeat: 0 }, [0]],
  ['MJ = hôte', { mode: 'hote', mySeat: 0, gmSeat: 0 }, [0]],
  ['MJ invité', { mode: 'hote', mySeat: 0, gmSeat: 1 }, [1]],
];

describe('#4813 — chaque verbe de la classe `monde`, par régime de la table', () => {
  it('la classe `monde` n’est pas vide', () => {
    expect(ACTIONS_DU_MONDE.length).toBeGreaterThan(0);
  });

  it('solo : aucun refus local', () => {
    const partie = creerPartie(etatAttable(), ENTREES);
    try {
      for (const verbe of ACTIONS_DU_MONDE) expect(refusDeLIntention(partie.etat(), { type: verbe }), verbe).toBeNull();
    } finally {
      partie.fermer();
    }
  });

  it.each(REGIMES)('%s : la route de l’hôte admet le seul siège du monde, et chaque siège juge localement comme elle', (_regime, net, admis) => {
    const partie = creerPartie(enSession(etatAttable(), net), ENTREES);
    try {
      const s = partie.etat();
      for (const verbe of ACTIONS_DU_MONDE) {
        expect([0, 1, 2].filter((x) => intentAllowedFor(s, x, verbe, [])), `${verbe} : la route`).toEqual(admis);
        for (const siege of [0, 1, 2]) {
          const local: Jeu = { ...s, net: { ...s.net, mode: siege === 0 ? 'hote' : 'invite', mySeat: siege } };
          expect(refusDeLIntention(local, { type: verbe }), `${verbe} au siège ${siege}`).toEqual(admis.includes(siege) ? null : refusAuSiegeDuMonde(local));
        }
      }
    } finally {
      partie.fermer();
    }
  });

  it('MJ invité (a) : l’hôte qui envoie un verbe `monde` est refusé, nommant le siège MJ, état inchangé', () => {
    const partie = creerPartie(enSession(etatAttable(), { mode: 'hote', mySeat: 0, gmSeat: 1 }), ENTREES);
    try {
      for (const verbe of ACTIONS_DU_MONDE) {
        const avant = horsJournal(partie);
        const appel = partie.envoyer(sansArgument(verbe));
        expect(appel.issue, verbe).toBe('appliquee');
        expect(derniere(partie), verbe).toEqual({ motif: 'decideParUnAutreSiege', siege: 'Meneuse' });
        expect(horsJournal(partie), `${verbe} s’est joué chez l’hôte`).toBe(avant);
      }
    } finally {
      partie.fermer();
    }
  });

  it('MJ invité (b) : chez le MJ, le verbe part à l’hôte ; chez un invité joueur, il se refuse sans partir', () => {
    const verbe = ACTIONS_DU_MONDE[0];
    const meneuse = creerPartie(enSession(etatAttable(), { mode: 'invite', mySeat: 1, gmSeat: 1 }), ENTREES);
    try {
      const envoi = vi.fn();
      meneuse.etat().transmettreLesIntentions(envoi);
      for (const v of ACTIONS_DU_MONDE) meneuse.envoyer(sansArgument(v));
      expect(envoi.mock.calls.map(([action]) => action), 'chaque verbe `monde` part à l’hôte').toEqual([...ACTIONS_DU_MONDE]);
    } finally {
      meneuse.fermer();
    }
    const joueur = creerPartie(enSession(etatAttable(), { mode: 'invite', mySeat: 2, gmSeat: 1 }), ENTREES);
    try {
      const envoi = vi.fn();
      joueur.etat().transmettreLesIntentions(envoi);
      joueur.envoyer(sansArgument(verbe));
      expect(envoi, 'le verbe est parti d’un siège qui ne tient pas le monde').not.toHaveBeenCalled();
      expect(derniere(joueur)).toEqual({ motif: 'decideParUnAutreSiege', siege: 'Meneuse' });
    } finally {
      joueur.fermer();
    }
  });

  it('MJ invité (d) : chez l’hôte, l’intention portée du siège 0 est refusée par la route, celle du siège MJ se joue', () => {
    const partie = creerPartie(enSession(etatAttable(), { mode: 'hote', mySeat: 0, gmSeat: 1 }), ENTREES);
    try {
      for (const verbe of ACTIONS_DU_MONDE) expect(partie.envoyer(sansArgument(verbe, 0)).issue, verbe).toBe('refusee');
    } finally {
      partie.fermer();
    }
    const scene = emptyScene('scene-test', 4, 4);
    scene.effectZones = [{ id: 'piece', label: 'Pièce', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 } }];
    scene.walls = [{ x: 1, y: 1, side: 'N', door: true, closed: true }];
    const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
    ouverture.lancer({ party: [heroDuDuel()], scene, projet: null });
    const garde = { ...ouverture.etat(), partyPos: { x: 1, y: 1 } };
    ouverture.fermer();
    const porteDe = (p: Partie) => portesDuMobile(p.etat()).find((x) => x.kind === 'door-closed');
    const hote = creerPartie(enSession(garde, { mode: 'hote', mySeat: 0, gmSeat: 1 }), ENTREES);
    try {
      const porte = porteDe(hote)!;
      expect(hote.envoyer({ type: 'actionnerLaPorte', args: [porte.id], siege: 1 }).issue).toBe('appliquee');
      expect(portesDuMobile(hote.etat()).find((x) => x.id === porte.id)?.kind, 'la porte s’ouvre au geste du siège MJ').toBe('door-open');
    } finally {
      hote.fermer();
    }
  });
});

describe('#4813 — les gestes de fenêtre déclarés au monde', () => {
  const MARCHE = { landMarket: { placeId: lieuDeTest('A'), label: 'Halle', market: { taille: 4, richesse: 4, produits: [] }, offers: [{ id: 'metal', cargoId: 'metal', label: 'Métal', enc: 20, basePrice: 10, wine: false }] } };
  const CHOIX = ['marcheDeTerre', 'offre', 'metal'];

  it('le choix d’un marché ouvert : refusé à l’hôte quand un siège MJ existe, admis au siège MJ', () => {
    const s = { ...enSession(etatAttable(), { mode: 'hote', mySeat: 0, gmSeat: 1 }), ...MARCHE } as EtatDeJeu;
    expect([0, 1, 2].filter((x) => intentAllowedFor(s as never, x, 'fenetreChoisir', CHOIX))).toEqual([1]);
    const partie = creerPartie(s, ENTREES);
    try {
      partie.envoyer({ type: 'fenetreChoisir', args: CHOIX } as unknown as Intention);
      expect(derniere(partie)).toEqual({ motif: 'decideParUnAutreSiege', siege: 'Meneuse' });
      expect(partie.envoyer({ type: 'fenetreChoisir', args: CHOIX, siege: 1 } as unknown as Intention).issue).toBe('appliquee');
      expect(partie.etat().landMarket?.achat, 'le siège MJ compose l’achat').toMatchObject({ offre: 'metal' });
    } finally {
      partie.fermer();
    }
  });

  it('le panier de l’échoppe : composé au seul siège MJ, comme son paiement', () => {
    const s = { ...enSession(etatAttable(), { mode: 'hote', mySeat: 0, gmSeat: 1 }), merchant: { entityId: 'pnj', stock: [{ id: 'corde', qty: 3 }], cart: [] } } as unknown as EtatDeJeu;
    for (const [axe, valeur] of [['ajouterAuPanier', 'corde'], ['viderLePanier', true], ['payer', true]] as const) {
      expect([0, 1, 2].filter((x) => intentAllowedFor(s as never, x, 'fenetreChoisir', ['marchand', axe, valeur])), axe).toEqual([1]);
    }
  });

  it('la sortie de la carte du monde et la validation de l’interlude : au seul siège MJ', () => {
    const s = { ...enSession(etatAttable(), { mode: 'hote', mySeat: 0, gmSeat: 1 }), mode: 'exploration', worldMapOpen: true, interlude: { heroes: [] } } as unknown as EtatDeJeu;
    expect([0, 1, 2].filter((x) => intentAllowedFor(s as never, x, 'fenetreFermer', ['carteDuMonde']))).toEqual([1]);
    expect([0, 1, 2].filter((x) => intentAllowedFor(s as never, x, 'fenetreValider', ['interlude']))).toEqual([1]);
  });

  it('la validation du repos au quorum se ferme à l’appel du siège MJ, pas de l’hôte', () => {
    const repos = { places: { camp: true }, lieu: { nom: 'x' }, quality: 'normale', jours: 1, couchages: [], perHero: {}, phase: 'setup', readyBySeat: { 0: true, 1: true, 2: true } };
    const partie = creerPartie({ ...enSession(etatAttable(), { mode: 'hote', mySeat: 0, gmSeat: 1, slots: [0, 0, 0, 0] }), pendingRest: repos } as unknown as EtatDeJeu, ENTREES);
    try {
      expect(refusDeLaValidationNommee(partie.etat(), 'repos'), 'à l’appel de l’hôte, le quorum attend le monde').toEqual({ motif: 'jetFerme', fermeture: 'quorumAttendu' });
      partie.envoyer({ type: 'fenetreValider', args: ['repos'], siege: 1 } as unknown as Intention);
      expect(partie.etat().pendingRest, 'le siège MJ ferme la nuit').toBeNull();
    } finally {
      partie.fermer();
    }
  });
});
