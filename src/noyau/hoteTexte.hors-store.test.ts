/**
 * CE QUE LE NOYAU DOIT À UN HÔTE TEXTE (#2898), sans store : un hôte qui n'a que la surface (`./index`) et un
 * lancement construit lance un scénario de test par la partie, joue les offres du registre par le verbe que chacune déclare, et
 * lit sa vue par les lecteurs de la surface. Le scénario est `pastilles-entite` (combat direct, monture, pièce et
 * tas au sol).
 */
import { offresParPorteur } from './verbesDeLaBarre.testkit';
import { type ActionCtx } from './gestesOfferts';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  creerPartie,
  etatInitialDuJeu,
  activeCombatant,
  actionGate,
  endTurnArmed,
  offresDeLActif,
  type EntreesDeLaPartie,
  type Jeton,
  type LancementDeScenario,
  type Partie,
  type ResultatDeLAppel,
} from './index';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios';
import { composerLeJeu } from '../hote/catalogue';
import { catalogueDuBanc } from './banc.testkit';
import { buildEncounter } from './monde/encounterAuthoring';

const CAT = catalogueDuBanc();

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
const PASTILLES = testScenarios.find((s) => s.id === 'pastilles-entite')!;

const emis = ({ evenements }: ResultatDeLAppel) => evenements.flatMap((e) => (e.type === 'emis' ? [e.evt] : []));

/** Le lancement des pastilles, un adversaire à portée de charge du Soldat. */
function lancementAvecAdversaire(): LancementDeScenario {
  const l = lancementDuScenario(PASTILLES, idsDeTest, CAT);
  const { entities, encounter } = buildEncounter({ id: 'adversaire', enemies: [{ creature: { id: 'brute' }, pos: { x: 1, y: 8 } }] });
  const encounters = l.scene.encounters.map((e) => ({ ...e, members: [...(e.members ?? []), ...(encounter.members ?? [])] }));
  return { ...l, scene: { ...l.scene, entities: [...l.scene.entities, ...entities], encounters } };
}

/** La partie de `lancement` au tour d'un héros : le lancement, puis les débuts de Round confirmés, chaque jeton programmé repris
 *  dans l'ordre d'arrivée. */
function auTourDUnHeros(lancement = lancementDuScenario(PASTILLES, idsDeTest, CAT)): Partie {
  const partie = creerPartie(etatInitialDuJeu(), ENTREES);
  const file: Jeton[] = [];
  const jouer = (r: ResultatDeLAppel): void => {
    for (const e of r.evenements) if (e.type === 'programme') file.push(e.jeton);
    for (let pas = 0; file.length && pas < 500; pas++) jouer(partie.reprendre(file.shift()!));
  };
  jouer(partie.lancer(lancement));
  for (let pas = 0; pas < 20 && activeCombatant(partie.etat().battle!)?.camp !== 'groupe'; pas++) jouer(partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] }));
  expect(activeCombatant(partie.etat().battle!)?.camp, 'témoin : aucun héros n’est venu au tour').toBe('groupe');
  return partie;
}

const contexte = (partie: Partie): ActionCtx => {
  const s = partie.etat();
  return { scene: s.scene, active: activeCombatant(s.battle!)!, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s };
};

describe('Partie.lancer — le lancement d’un scénario est un appel de la partie', () => {
  it('rend `arrivee_en_scene` et les lignes du lancement dans SON résultat ; l’appel suivant n’en rend aucune', () => {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES);
    try {
      const lancement = partie.lancer(lancementDuScenario(PASTILLES, idsDeTest, CAT));
      expect(lancement.issue).toBe('appliquee');
      expect(emis(lancement), 'le lancement ne rend pas son entrée en scène').toContain('arrivee_en_scene');
      expect(lancement.journal.length, 'le lancement ne rend pas les lignes qu’il a écrites').toBeGreaterThan(0);
      expect(partie.etat().battle, 'le combat direct du scénario n’a pas démarré').toBeTruthy();
      expect(partie.etat().screen, 'sans bataille de masse, le lancement mène à la campagne').toBe('campaign');
      const suivant = partie.envoyer({ type: 'leverLaMain', args: [false] });
      expect(emis(suivant), 'l’appel suivant rend les événements du lancement').toEqual([]);
      expect(suivant.journal, 'l’appel suivant rend les lignes du lancement').toEqual([]);
    } finally {
      partie.fermer();
    }
  });
});

describe('les verbes des offres, en intention', () => {
  it('une Charge jouée arme l’intention locale ; au nom d’un siège, elle ne voyage pas', () => {
    const partie = auTourDUnHeros(lancementAvecAdversaire());
    try {
      expect(actionGate('charge', contexte(partie)), 'témoin : la Charge est fermée').toEqual({ ok: true });
      expect(partie.etat().localIntent).toBeNull();
      expect(partie.envoyer({ type: 'armerLIntention', args: ['charge'], siege: 0 }).issue, 'l’armement d’une intention est local à l’émetteur (classe `local`), jamais une intention de siège').toBe('hors-allowlist');
      expect(partie.etat().localIntent, 'une intention envoyée au nom d’un siège a couru').toBeNull();
      expect(partie.envoyer({ type: 'armerLIntention', args: ['charge'] }).issue).toBe('appliquee');
      expect(partie.etat().localIntent).toEqual({ actionId: 'charge' });
    } finally {
      partie.fermer();
    }
  });

  it('`fin-de-tour`, l’Action intacte, arme le garde-fou du tour gâché sans finir le tour', () => {
    const partie = auTourDUnHeros();
    try {
      const actif = activeCombatant(partie.etat().battle!)!.id;
      expect(endTurnArmed(partie.etat().battle!), 'témoin : le garde-fou est déjà armé').toBe(false);
      partie.envoyer({ type: 'terminerLeTour', args: [] });
      expect(endTurnArmed(partie.etat().battle!)).toBe(true);
      expect(activeCombatant(partie.etat().battle!)!.id, 'le premier geste a fini le tour').toBe(actif);
    } finally {
      partie.fermer();
    }
  });
});

describe('les lecteurs de la vue', () => {
  it('`actionGate` rend sa raison sur une offre fermée', () => {
    const partie = auTourDUnHeros();
    try {
      const gate = actionGate('focalisation', contexte(partie));
      expect(gate.ok).toBe(false);
      expect(gate.reason, 'une offre fermée sans raison').toBeTruthy();
    } finally {
      partie.fermer();
    }
  });

  it('`offresDeLActif` n’offre rien sans candidat, même quand le prédicat d’offre est ouvert', () => {
    const partie = auTourDUnHeros();
    try {
      const ctx = { ...contexte(partie), state: partie.etat() };
      const offres = offresDeLActif(ctx);
      const offertes = (surface: Parameters<typeof offresParPorteur>[1]) => offres.filter((o) => o.def.surface === surface).map((o) => o.actionId);
      expect(actionGate('aspersion', ctx).ok, 'témoin : le prédicat d’Aspersion est fermé').toBe(true);
      expect(offertes('gestes'), 'Asperger est offert sans récipient ni cible').not.toContain('aspersion');
      expect(offertes('pastille-entite'), 'témoin : le champ n’offre plus ses gestes').toEqual(expect.arrayContaining(['mise-en-selle', 'ramassage']));
      expect(offertes('pastille-entite'), 'Servir est offert sans poste à servir').not.toContain('service-poste');
    } finally {
      partie.fermer();
    }
  });
});
