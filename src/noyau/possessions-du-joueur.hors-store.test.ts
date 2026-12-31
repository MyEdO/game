/**
 * CHAQUE JOUEUR DÉCIDE DE CE QU'IL POSSÈDE (#5287). Question tenue ici : un geste sur ce que possède un héros (sa
 * progression, son historique, ses faveurs, ses panoplies, ses objets, ses possessions), quel siège le joue, et lequel
 * se le voit refuser avant tout effet ? Réponse : le siège de son propriétaire, par la route du verbe, que l'hôte lit
 * pour l'intention d'un siège (`intentAllowedFor`) comme pour son propre geste (`refusDeLIntention`, `Partie.envoyer`) ;
 * ce que personne ne possède est au siège du monde (`siegeDe`). Solo : tout passe.
 */
import { activiteOuverte } from './interlude.testkit';
import { describe, it, expect } from 'vitest';
import { creerPartie, type EntreesDeLaPartie, type EtatDeJeu, type Intention, type Partie } from './index';
import { initialNet, type Jeu, type NetState } from './etat';
import { ACTIONS_INVITEES, type ActionDeClasse } from './classesDesActions';
import { refusDeLIntention, refusDuSiege } from './intentionsDeSiege';
import { intentAllowedFor, refusDeDecisionDeGroupe, ROUTES } from './netOwnership';
import { siegeDe } from './sieges';
import { resoutLaRangeeIci } from './piloteDeCascade';
import { ditParLAppel, ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { etatAttable, ALDO, BRUNA } from './taverneAttablee.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Possession } from '../engine/possession';
import { composerLeJeu } from '../hote/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
const NOMS = { 0: 'Hôte', 1: 'Meneuse', 2: 'Joueur' };
/** Aldo au siège 0 (l'hôte), Bruna au siège 2. */
const SIEGES = { [ALDO.id]: 0, [BRUNA.id]: 2 };

const OBJET_DE_LA_MULE = itemFromTrappingById('dague', idsDeTest)!;
const OBJET_DE_BRUNA = itemFromTrappingById('dague', idsDeTest)!;
/** La mule de Bruna, remisée au lieu, qui porte une dague ; le chien de Bruna, avec le groupe. */
const MULE: Possession = { uid: 'pos-mule', ownerId: BRUNA.id, nature: 'bete', ref: { id: 'mule' }, location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } }, items: [OBJET_DE_LA_MULE] } as Possession;
const CHIEN: Possession = { uid: 'pos-chien', ownerId: BRUNA.id, nature: 'bete', ref: { id: 'chien' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession;

/** Bruna, une dague sur elle, et ses deux possessions ; la session `net` posée. */
function etatDuGroupe(net: Partial<NetState>): EtatDeJeu {
  const etat = etatAttable();
  return {
    ...etat,
    party: [ALDO, { ...BRUNA, items: [OBJET_DE_BRUNA] }],
    possessions: [MULE, CHIEN],
    net: { ...initialNet(), seatNames: NOMS, roomCode: 'ABCDEF', ownership: SIEGES, slots: [0, 2, 0, 0], ...net },
  };
}

type VerbeDuProprietaire = ActionDeClasse<'invité'>;
/** Chaque verbe de ce que possède un héros, et la cible de Bruna qu'il désigne en 1ᵉʳ argument. */
const CIBLE_DE_BRUNA: Readonly<Partial<Record<VerbeDuProprietaire, string>>> = {
  acheterLaCaracteristique: BRUNA.id, acheterLaCompetence: BRUNA.id, acheterLeTalent: BRUNA.id, acheterLeTrait: BRUNA.id, acheterLeSort: BRUNA.id,
  acheterLaComposante: BRUNA.id, prendreDansSesPoches: BRUNA.id, designerLeCreneau: BRUNA.id, changerDeCarriere: BRUNA.id, ecrireLHistorique: BRUNA.id, tirerLaDestinee: BRUNA.id, tirerSurLaFiche: BRUNA.id,
  rompreLaFaveur: BRUNA.id, creerLaPanoplie: BRUNA.id, supprimerLaPanoplie: BRUNA.id, garnirLaPanoplie: BRUNA.id,
  prendreLaPanoplie: BRUNA.id,
  donnerDesPx: CHIEN.uid, renommerLaPossession: MULE.uid, remiserLaPossession: CHIEN.uid, recupererLaPossession: MULE.uid, debarquer: MULE.uid,
  monterLaBete: CHIEN.uid, quitterLaSelle: CHIEN.uid, attelerLaBete: CHIEN.uid, detelerLaBete: CHIEN.uid, forcerLaBete: CHIEN.uid, menagerLaBete: CHIEN.uid, cederLaPossession: CHIEN.uid, embarquer: CHIEN.uid,
  equiperLObjet: OBJET_DE_BRUNA.uid, rangerLObjet: OBJET_DE_LA_MULE.uid, poserLApparence: OBJET_DE_BRUNA.uid, poserLeRangement: OBJET_DE_BRUNA.uid, designerLObjet: OBJET_DE_BRUNA.uid, nourrirLObjet: OBJET_DE_BRUNA.uid, libererLOccupant: OBJET_DE_BRUNA.uid,
  entrainerLaProthese: OBJET_DE_BRUNA.uid, transmettreLObjet: OBJET_DE_LA_MULE.uid, evaluerLObjet: OBJET_DE_BRUNA.uid,
};
const VERBES = Object.keys(CIBLE_DE_BRUNA) as VerbeDuProprietaire[];
/** La même cible côté Aldo, pour un verbe du héros : Aldo lui-même. */
const surAldo = (verbe: VerbeDuProprietaire): string | undefined => (CIBLE_DE_BRUNA[verbe] === BRUNA.id ? ALDO.id : undefined);

/** L'état sans journal ni bannière de refus : ce qu'un geste refusé ne doit pas changer. */
const horsJournal = (partie: Partie): string => JSON.stringify({ ...partie.etat(), journal: undefined, lignesAuJournal: undefined, faitsDuTour: undefined, refus: undefined });
const intention = (verbe: string, args: unknown[], siege?: number): Intention => ({ type: verbe, args, ...(siege === undefined ? {} : { siege }) }) as unknown as Intention;

/** Chaque régime : la session et le siège de Bruna. */
const REGIMES: readonly (readonly [string, Partial<NetState>])[] = [
  ['coop sans MJ', { mode: 'hote', mySeat: 0 }],
  ['MJ = hôte', { mode: 'hote', mySeat: 0, gmSeat: 0 }],
  ['MJ invité', { mode: 'hote', mySeat: 0, gmSeat: 1 }],
];

describe('#5287 — chaque verbe de ce que possède un héros, au siège de son propriétaire', () => {
  it('chaque verbe de l’inventaire est de classe `invité` et routé (jamais au repli universel)', () => {
    for (const verbe of VERBES) {
      expect(ACTIONS_INVITEES, verbe).toContain(verbe);
      expect(ROUTES.has(verbe), `${verbe} : sans route`).toBe(true);
    }
  });

  it.each(REGIMES)('%s : la route de l’hôte admet le seul siège de Bruna (héros, objet porté, objet de sa mule, possession remisée ou avec le groupe)', (_regime, net) => {
    const s = etatDuGroupe(net) as Jeu;
    for (const verbe of VERBES) {
      expect([0, 1, 2].filter((x) => intentAllowedFor(s, x, verbe, [CIBLE_DE_BRUNA[verbe]])), `${verbe} sur Bruna`).toEqual([2]);
      const aldo = surAldo(verbe);
      if (aldo) expect([0, 1, 2].filter((x) => intentAllowedFor(s, x, verbe, [aldo])), `${verbe} sur Aldo`).toEqual([0]);
    }
  });

  it.each(REGIMES)('%s : chez l’hôte, le geste sur Bruna se refuse avant tout effet ; sur Aldo, il n’est pas refusé', (_regime, net) => {
    const partie = creerPartie(etatDuGroupe(net), ENTREES);
    try {
      for (const verbe of VERBES) {
        const avant = horsJournal(partie);
        const appel = partie.envoyer(intention(verbe, [CIBLE_DE_BRUNA[verbe]]));
        expect([appel.issue, ditParLAppel(partie, appel)], verbe).toEqual(['appliquee', { journal: [], refus: { motif: 'jetFerme', fermeture: 'horsSiege' } }]);
        expect(horsJournal(partie), `${verbe} s’est joué chez l’hôte sur Bruna`).toBe(avant);
        const aldo = surAldo(verbe);
        if (aldo) expect(refusDeLIntention(partie.etat(), { type: verbe, args: [aldo] }), `${verbe} sur Aldo`).toBeNull();
      }
    } finally {
      partie.fermer();
    }
  });

  it('MJ invité : le geste que la route donne au siège du monde, refusé chez l’hôte, dit le refus de la décision de groupe', () => {
    const partie = creerPartie(etatDuGroupe({ mode: 'hote', mySeat: 0, gmSeat: 1 }), ENTREES);
    try {
      const refus = refusDeDecisionDeGroupe(partie.etat());
      expect(refus, 'l’hôte ne tient pas le monde').not.toBeNull();
      expect(refusDeLIntention(partie.etat(), { type: 'cliquerLaCase', args: [{ x: 1, y: 1 }] })).toEqual(refus);
    } finally {
      partie.fermer();
    }
  });

  it('solo : aucun refus local', () => {
    const partie = creerPartie({ ...etatDuGroupe({}), net: { ...initialNet(), ownership: SIEGES } }, ENTREES);
    try {
      for (const verbe of VERBES) expect(refusDeLIntention(partie.etat(), { type: verbe, args: [CIBLE_DE_BRUNA[verbe]] }), verbe).toBeNull();
    } finally {
      partie.fermer();
    }
  });

  it('le refus du siège local (`refusDuSiege`, #5298), chez l’invité comme chez l’hôte : la route du verbe, celle du clic chez l’hôte', () => {
    const vue = (net: Partial<NetState>) => etatDuGroupe(net) as Jeu;
    for (const verbe of VERBES) {
      const appel = { type: verbe, args: [CIBLE_DE_BRUNA[verbe]] };
      expect(refusDuSiege(vue({ mode: 'invite', mySeat: 2 }), appel), `${verbe} au siège de Bruna`).toBeNull();
      expect(refusDuSiege(vue({ mode: 'invite', mySeat: 1, gmSeat: 1 }), appel), `${verbe} au MJ invité`).toEqual({ motif: 'jetFerme', fermeture: 'horsSiege' });
      const hote = vue({ mode: 'hote', mySeat: 0 });
      expect([refusDuSiege(hote, appel), refusDeLIntention(hote, appel)], `${verbe} chez l’hôte`).toEqual([{ motif: 'jetFerme', fermeture: 'horsSiege' }, { motif: 'jetFerme', fermeture: 'horsSiege' }]);
      expect(refusDuSiege(vue({}), appel), `${verbe} en solo`).toBeNull();
    }
    const auMJ = vue({ mode: 'invite', mySeat: 2, gmSeat: 1 });
    expect(refusDuSiege(auMJ, { type: 'ouvrirLaCarte' }), 'un verbe du monde, chez l’invité qui ne le tient pas').toEqual(refusDeDecisionDeGroupe(auMJ));
    expect(refusDuSiege(vue({ mode: 'invite', mySeat: 1, gmSeat: 1 }), { type: 'ouvrirLaCarte' }), 'au MJ invité, qui le tient').toBeNull();
    expect(refusDuSiege(auMJ, { type: 'affecterLeSiegeMJ', args: [2] }), 'un verbe de l’hôte : la table ne le route pas au siège').toBeNull();
  });

  it('câblage : chez l’hôte, l’intention du siège de Bruna s’applique ; celle du MJ invité est refusée', () => {
    const partie = creerPartie(etatDuGroupe({ mode: 'hote', mySeat: 0, gmSeat: 1 }), ENTREES);
    try {
      expect(partie.envoyer(intention('ecrireLHistorique', [BRUNA.id, { motivation: 'vengeance' }], 1)).issue).toBe('refusee');
      expect(partie.envoyer(intention('renommerLaPossession', [MULE.uid, 'Marguerite'], 1)).issue).toBe('refusee');
      expect(partie.envoyer(intention('ecrireLHistorique', [BRUNA.id, { motivation: 'vengeance' }], 2)).issue).toBe('appliquee');
      expect(partie.envoyer(intention('renommerLaPossession', [MULE.uid, 'Marguerite'], 2)).issue).toBe('appliquee');
      expect(partie.etat().party.find((h) => h.id === BRUNA.id)?.motivation).toBe('vengeance');
      expect(partie.etat().possessions.find((p) => p.uid === MULE.uid)?.label).toBe('Marguerite');
    } finally {
      partie.fermer();
    }
  });

  it('le jet d’Activité du héros d’un autre siège : l’hôte qui le lance est refusé, le jet reste entier', () => {
    const banc = ouvrirLeBanc();
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ net: initialNet(), party: [h], battle: null, interlude: null, bank: [], pendingOrders: [], pendingCascade: null, journal: [] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().ensemencerLeTirage(13);
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState);
    const itl = banc.getState().interlude!;
    banc.setState({
      interlude: { ...itl, modificateurs: undefined, perHero: { ...itl.perHero, [h.id]: { ...itl.perHero[h.id], modificateurs: undefined, left: 2 } } },
      net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [h.id]: 1 }, slots: [1, 0, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' }, roomCode: 'ABCDEF' },
    });
    const partie = creerPartie(banc.getState(), ENTREES);
    try {
      partie.envoyer(intention('fenetreChoisir', ['interlude', 'activite', 'revenus', h.id], 1));
      partie.envoyer(intention('fenetreChoisir', ['interlude', 'pratiquer', true, h.id], 1));
      expect(activiteOuverte(partie.etat())?.heroId, 'le siège du héros a ouvert son Activité').toBe(h.id);
      const avant = horsJournal(partie);
      expect(ditParLAppel(partie, partie.envoyer(intention('jetLancer', ['activite'])))).toEqual({ journal: [], refus: { motif: 'jetFerme', fermeture: 'horsSiege' } });
      expect(horsJournal(partie), 'l’hôte a lancé le jet du héros d’un autre siège').toBe(avant);
    } finally {
      partie.fermer();
    }
  });
});

describe('#5287 — ce que personne ne possède est au siège du monde (`siegeDe`)', () => {
  it.each([[undefined, 0], [1, 1]] as const)('siège MJ %s : personne et un PNJ au siège du monde (%s), un héros non attribué au siège 0', (gmSeat, monde) => {
    const etat = etatDuGroupe({ mode: 'hote', mySeat: 0, ownership: {}, ...(gmSeat === undefined ? {} : { gmSeat }) }) as Jeu;
    expect(siegeDe(etat, undefined)).toBe(monde);
    expect(siegeDe(etat, 'pnj-inconnu')).toBe(monde);
    expect(siegeDe(etat, BRUNA.id)).toBe(0);
    expect(siegeDe(etat, MULE.uid), 'la mule de Bruna, non attribuée, suit son héros').toBe(0);
  });
});

describe('#5287 — « Tout résoudre » au siège qui tient la rangée (`resoutLaRangeeIci`)', () => {
  /** Ce que rend `resoutLaRangeeIci` pour chaque rangée de `ids`, dans une partie ouverte sur la session `net`. */
  const resout = (net: NetState | Partial<NetState>, ids: readonly string[], solo = false): boolean[] => {
    const etat = etatDuGroupe(net);
    const partie = creerPartie(solo ? { ...etat, net: { ...initialNet(), ownership: SIEGES } } : etat, ENTREES);
    try {
      return ids.map((id) => resoutLaRangeeIci(partie.etat(), id));
    } finally {
      partie.fermer();
    }
  };

  it('solo : toute rangée', () => {
    expect(resout({}, [ALDO.id, BRUNA.id], true)).toEqual([true, true]);
  });

  it.each(REGIMES)('%s : l’hôte résout la rangée d’Aldo et celle que personne ne tient, pas celle de Bruna', (_regime, net) => {
    expect(resout(net, [ALDO.id, BRUNA.id, 'pnj-inconnu'])).toEqual([true, false, true]);
  });

  it('MJ invité : le MJ ne résout pas la rangée de Bruna, Bruna la résout', () => {
    expect(resout({ mode: 'invite', mySeat: 1, gmSeat: 1 }, [ALDO.id, BRUNA.id])).toEqual([false, false]);
    expect(resout({ mode: 'invite', mySeat: 2, gmSeat: 1 }, [ALDO.id, BRUNA.id])).toEqual([false, true]);
  });
});
