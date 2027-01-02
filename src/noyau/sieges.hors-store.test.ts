/** Les réducteurs de lobby de `NetState` (#3041) : attribution d'un héros, d'un emplacement, rôle MJ — hôte-autoritaires,
 *  refusés par leur verdict (`refusDAttribuer*`, `refusDuSiegeMJ`) ; les sièges de la table et les emplacements du groupe
 *  (#3059 F10) ; les attributions de siège offertes à l'hôte (#3009). */
import { describe, expect, it } from 'vitest';
import { initialNet, type EtatDeJeu, type NetState } from './etat';
import {
  attribuerLaCompagnie, attribuerLEmplacement, attribuerLeHeros, emplacementsDuGroupe, fermerLeSiege, poserLeSiegeMJ, rangDAjout,
  refusDAttribuerLaCompagnie, refusDAttribuerLEmplacement, refusDAttribuerLeHeros, refusDuSiegeMJ, siegeDeLaCompagnie, siegeDuHeros,
  offreDuRoleDeMJ, siegesDeLaTable, siegesOfferts, worldSeat,
} from './sieges';
import { creerPartie, type EntreesDeLaPartie } from './partie';
import { tablesDuJeu } from './tablesDuJeu';
import { ditParLAppel, TAILLE_DU_GROUPE_DE_TEST } from './banc.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import { composerLeJeu } from '../hote/catalogue';
import { compagnieParId, ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { inscrireLeNouveauParticipant, participantDuSiege } from './participantsDeCampagne';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { etatInitialDuJeu } from './etatInitial';
import { rattacherLeParticipant } from './succession';

/** L'hôte d'une room à deux invités, aucun héros attribué. */
const hoteADeuxInvites = (): NetState => ({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' } });
/** L'invité Anna, assis au siège 1. */
const inviteAnna = (): NetState => ({ ...initialNet(), mode: 'invite', mySeat: 1, roomCode: 'ABC234' });
/** Une partie solo. */
const solo = (): NetState => initialNet();
/** Le groupe des tests : un seul héros. */
const groupe = [{ id: 'soldat-de-test' }];
/** Le groupe `party` de quatre emplacements, assis sur `net`. */
const assis = <N extends Pick<NetState, 'rangs' | 'slots' | 'ownership'>, P extends { id: string } = { id: string }>(net: N, party: P[] = []) =>
  ({ net, party, tailleDuGroupe: TAILLE_DU_GROUPE_DE_TEST, participantsDeCampagne: [], flags: {}, compagnies: [], compagnieDuGroupe: ID_DE_LA_COMPAGNIE_DU_GROUPE, detenus: [], possessions: [] });

const SIEGE_INCONNU = { motif: 'siegeHorsDeLaTable' } as const;

describe('attribuerLeHeros', () => {
  it("l'hôte attribue un héros à un siège, puis le réattribue", () => {
    const net = attribuerLeHeros(attribuerLeHeros(hoteADeuxInvites(), groupe, 'soldat-de-test', 1), groupe, 'soldat-de-test', 2);
    expect(net.ownership).toEqual({ 'soldat-de-test': 2 });
  });

  it('un invité ou une partie solo : le réseau est rendu inchangé', () => {
    for (const net of [inviteAnna(), solo()]) expect(attribuerLeHeros(net, groupe, 'soldat-de-test', 1)).toBe(net);
  });

  it('refusé pour un siège hors de la table ou un héros hors du groupe : le réseau est rendu inchangé', () => {
    const hote = hoteADeuxInvites();
    expect(refusDAttribuerLeHeros(hote, groupe, 'soldat-de-test', 3)).toEqual(SIEGE_INCONNU);
    expect(refusDAttribuerLeHeros(hote, groupe, 'absent', 1)).toEqual({ motif: 'herosAbsentDuGroupe' });
    expect(refusDAttribuerLeHeros(hote, groupe, 'soldat-de-test', 1)).toBeNull();
    expect(attribuerLeHeros(hote, groupe, 'soldat-de-test', 3)).toBe(hote);
    expect(attribuerLeHeros(hote, groupe, 'absent', 1)).toBe(hote);
  });
});

/** Une compagnie hors du groupe, et une compagnie de l'IA (`Compagnie.pilotage`). MyEdO/game#5221 */
const BANDE = { id: 'bande', label: 'Bande', reserve: [], position: null };
const PILOTEE = { ...BANDE, id: 'pilotee', label: 'Pilotée', pilotage: { profil: 'profil-de-test' as never, dernierTour: 0 } };
/** Les compagnies d'une partie neuve, la Bande et la Pilotée en plus. */
const avecLesCompagnies = (): EtatDeJeu['compagnies'] => [...etatInitialDuJeu().compagnies, BANDE, PILOTEE];

describe('attribuerLaCompagnie (MyEdO/game#5221)', () => {
  /** La partie de `net` : la compagnie du groupe, la Bande et une compagnie de l'IA. */
  const partie = (net: NetState): EtatDeJeu => ({ ...etatInitialDuJeu(), net, compagnies: avecLesCompagnies() });

  it('l’hôte attribue une compagnie à un siège, la réattribue, puis la rend au siège du monde (`null`)', () => {
    const s = partie(hoteADeuxInvites());
    const anna = { ...s, ...attribuerLaCompagnie(s, 'bande', 1) };
    const bruno = { ...anna, ...attribuerLaCompagnie(anna, 'bande', 2) };
    const rendue = { ...bruno, ...attribuerLaCompagnie(bruno, 'bande', null) };
    expect([anna, bruno, rendue].map((x) => [compagnieParId(x, 'bande')!.participant, siegeDeLaCompagnie(x, 'bande')])).toEqual([[1, 1], [2, 2], [undefined, 0]]);
    expect(rendue.participantsDeCampagne, 'chaque siège tenant est inscrit une fois à la campagne').toEqual([{ id: 1, nom: 'Anna' }, { id: 2, nom: 'Bruno' }]);
  });

  it('refusée pour une compagnie inconnue, celle du groupe, une compagnie de l’IA, le siège du monde ou un siège hors de la table ou en reconnexion : rien ne change', () => {
    const s = partie(hoteADeuxInvites());
    const mj = partie(poserLeSiegeMJ(hoteADeuxInvites(), 2));
    const cas: [EtatDeJeu, string, number | null, RaisonDuRefus][] = [
      [s, 'fantome', 1, { motif: 'compagnieHorsDeLaPartie' }],
      [s, s.compagnieDuGroupe, 1, { motif: 'compagnieDuGroupe' }],
      [s, 'pilotee', 1, { motif: 'tenueParLIA', compagnie: dataLabel(PILOTEE.label) }],
      [s, 'bande', 0, { motif: 'siegeDuMonde' }],
      [mj, 'bande', 2, { motif: 'siegeDuMonde' }],
      [s, 'bande', 5, SIEGE_INCONNU],
      [partie({ ...hoteADeuxInvites(), presence: { 1: 'absent' } }), 'bande', 1, { motif: 'siegeEnReconnexion' }],
    ];
    for (const [etat, id, siege, refus] of cas) {
      expect(refusDAttribuerLaCompagnie(etat, id, siege), `${id} → ${siege}`).toEqual(refus);
      expect(attribuerLaCompagnie(etat, id, siege), `${id} → ${siege}`).toEqual({});
    }
    expect(refusDAttribuerLaCompagnie(mj, 'bande', 0), 'le siège 0 n’est pas le monde quand le MJ siège').toBeNull();
  });

  it('un invité ou une partie solo : rien ne change', () => {
    for (const net of [inviteAnna(), solo()]) expect(attribuerLaCompagnie(partie(net), 'bande', 1)).toEqual({});
  });

  it('la fermeture d’un siège rend ses compagnies au siège du monde ; son participant rattaché à un siège les y retrouve (MyEdO/game#6355)', () => {
    const s = partie(hoteADeuxInvites());
    const tenue = { ...s, ...attribuerLaCompagnie(s, 'bande', 1) };
    const fermee = { ...tenue, net: fermerLeSiege(tenue.net, 1) };
    expect([siegeDeLaCompagnie(fermee, 'bande'), compagnieParId(fermee, 'bande')!.participant]).toEqual([0, 1]);
    expect(siegeDeLaCompagnie({ ...fermee, net: rattacherLeParticipant(fermee, 1, 2) }, 'bande')).toBe(2);
  });
});

describe('poserLeSiegeMJ', () => {
  it('le rôle MJ est UNIQUE : le poser à un siège le retire au précédent ; null le rend à l’IA', () => {
    const anna = poserLeSiegeMJ(hoteADeuxInvites(), 1);
    expect(anna.gmSeat).toBe(1);
    expect(poserLeSiegeMJ(anna, 2).gmSeat).toBe(2);
    expect(poserLeSiegeMJ(anna, null).gmSeat).toBeUndefined();
  });

  it('en solo, le siège unique prend le rôle', () => {
    expect(refusDuSiegeMJ(solo(), 0)).toBeNull();
    expect(poserLeSiegeMJ(solo(), 0).gmSeat).toBe(0);
  });

  it('un invité ne pose pas le rôle : le réseau est rendu inchangé', () => {
    const net = inviteAnna();
    expect(poserLeSiegeMJ(net, 1)).toBe(net);
  });

  it('refusé pour un siège hors de la table, jamais pour l’IA', () => {
    const hote = hoteADeuxInvites();
    expect(refusDuSiegeMJ(hote, 5)).toEqual(SIEGE_INCONNU);
    expect(refusDuSiegeMJ(hote, null)).toBeNull();
    expect(poserLeSiegeMJ(hote, 5)).toBe(hote);
  });
});

describe('attribuerLEmplacement', () => {
  it("l'hôte attribue un emplacement vide à un siège de la table", () => {
    const net = attribuerLEmplacement(assis(hoteADeuxInvites()), 1, 2);
    expect(emplacementsDuGroupe(assis(net)).map((e) => e.siege)).toEqual([0, 2, 0, 0]);
  });

  it('hors des emplacements, chez un invité ou en solo : le réseau est rendu inchangé', () => {
    const hote = hoteADeuxInvites();
    expect(refusDAttribuerLEmplacement(assis(hote), 4, 1)).toEqual({ motif: 'emplacementInconnu' });
    expect(attribuerLEmplacement(assis(hote), 4, 1)).toBe(hote);
    expect(attribuerLEmplacement(assis(hote), -1, 1)).toBe(hote);
    for (const net of [inviteAnna(), solo()]) expect(attribuerLEmplacement(assis(net), 1, 1)).toBe(net);
  });

  it('refusé sur un emplacement occupé ou vers un siège hors de la table : le réseau est rendu inchangé', () => {
    const hote = { ...hoteADeuxInvites(), rangs: { 'soldat-de-test': 1 } };
    expect(refusDAttribuerLEmplacement(assis(hote, groupe), 1, 2)).toEqual({ motif: 'emplacementOccupe' });
    expect(attribuerLEmplacement(assis(hote, groupe), 1, 2)).toBe(hote);
    expect(refusDAttribuerLEmplacement(assis(hote, groupe), 0, 7)).toEqual(SIEGE_INCONNU);
    expect(attribuerLEmplacement(assis(hote, groupe), 0, 7)).toBe(hote);
  });
});

describe('siegesDeLaTable', () => {
  it('l’hôte (siège 0) en est TOUJOURS, nommé ou non ; les sièges nommés suivent, dans l’ordre', () => {
    expect(siegesDeLaTable(solo()).map((x) => x.seat)).toEqual([0]);
    expect(siegesDeLaTable(solo())[0]).toEqual({ seat: 0, nom: t('party.seat.host'), moi: true, absent: false });
    const net = { ...hoteADeuxInvites(), presence: { 2: 'absent' as const } };
    expect(siegesDeLaTable(net)).toEqual([
      { seat: 0, nom: 'Hôte', moi: true, absent: false },
      { seat: 1, nom: 'Anna', moi: false, absent: false },
      { seat: 2, nom: 'Bruno', moi: false, absent: true },
    ]);
  });
});

describe('emplacementsDuGroupe', () => {
  const party = (...ids: string[]) => ids.map((id) => ({ id }));

  it('chaque héros à son rang ; un rang sans héros reste vide en place', () => {
    const net = { ...solo(), rangs: { a: 0, c: 2 } };
    expect(emplacementsDuGroupe(assis(net, party('a', 'c'))).map((e) => e.heroId)).toEqual(['a', null, 'c', null]);
  });

  it('un héros sans rang va au premier rang vide, dans l’ordre du groupe', () => {
    const net = { ...solo(), rangs: { b: 0 } };
    expect(emplacementsDuGroupe(assis(net, party('a', 'b', 'c'))).map((e) => e.heroId)).toEqual(['b', 'a', 'c', null]);
  });

  it('coop : le siège de l’emplacement et le siège du héros, qui diffèrent après une réattribution', () => {
    const net = { ...hoteADeuxInvites(), slots: [0, 1, 1, 0], ownership: { a: 1, b: 0 }, rangs: { a: 1, b: 0 } };
    expect(emplacementsDuGroupe(assis(net, party('a', 'b')))).toEqual([
      { rang: 0, siege: 0, heroId: 'b', proprietaire: 0 },
      { rang: 1, siege: 1, heroId: 'a', proprietaire: 1 },
      { rang: 2, siege: 1, heroId: null, proprietaire: null },
      { rang: 3, siege: 0, heroId: null, proprietaire: null },
    ]);
    const reattribue = { ...net, ownership: { a: 2, b: 0 } };
    expect(emplacementsDuGroupe(assis(reattribue, party('a', 'b')))[1]).toEqual({ rang: 1, siege: 1, heroId: 'a', proprietaire: 2 });
  });

  it('le rang d’ajout : le premier emplacement vide du siège, sinon le premier vide, null groupe complet', () => {
    const net = { ...hoteADeuxInvites(), slots: [0, 1, 1, 0], rangs: { a: 1 } };
    expect(rangDAjout(assis(net, party('a')), 1)).toBe(2);
    expect(rangDAjout(assis(net, party('a')), 0)).toBe(0);
    expect(rangDAjout(assis(net, party('a')), 2)).toBe(0);
    expect(rangDAjout(assis(solo(), party('a', 'b', 'c', 'd')), 0)).toBeNull();
  });
});

describe('siegesOfferts (#3009)', () => {
  const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
  const HEROS = ['h0', 'h1', 'h2', 'h3'].map((id, i) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `Héros ${i}`, seed: 11 + i });
    h.id = id;
    return h;
  });
  const etatHote = (net: Partial<NetState>, party: Combatant[]): EtatDeJeu => ({ ...etatInitialDuJeu(), party, tailleDuGroupe: TAILLE_DU_GROUPE_DE_TEST, net: { ...initialNet(), mode: 'hote', roomCode: 'ABC234', ...net } });

  /** Ce que le choix `siege` de l'offre `id` annonce, lu dans `etat`. */
  const annonce = (etat: EtatDeJeu, id: string, siege: number | null): boolean => {
    const { net } = etat;
    const [genre, cle] = id.split('/');
    if (genre === 'heros') return siegeDuHeros(net, { id: cle }) === siege;
    if (genre === 'emplacement') return (net.slots[Number(cle)] ?? 0) === siege;
    if (genre === 'participant') return siege !== null && participantDuSiege({ net }, siege) === Number(cle);
    if (genre === 'compagnie') return siegeDeLaCompagnie(etat, cle) === (siege ?? worldSeat(etat));
    return (net.gmSeat ?? null) === siege;
  };

  /** Joue chaque choix de chaque offre de `etat` dans une partie neuve : il pose ce qu'il annonce, sans refus, et devient
   *  `tenu` ; un choix déjà `tenu` laisse les offres égales en valeur (un héros sans siège dans `net.ownership` est
   *  tenu par l'hôte, `siegeDuHeros`, et son choix l'y écrit). Rend le nombre de choix joués. */
  const jouerChaqueChoix = (etat: EtatDeJeu, cas: string): number => {
    let joues = 0;
    for (const offre of siegesOfferts(etat)) {
      for (const choix of offre.choix) {
        const partie = creerPartie(etat, ENTREES);
        try {
          const { journal } = partie.envoyer(choix.intention);
          const ici = `${cas} ${offre.id} → ${choix.siege}`;
          expect(journal, ici).toEqual([]);
          expect(annonce(partie.etat(), offre.id, choix.siege), ici).toBe(true);
          if (choix.tenu) expect(siegesOfferts(partie.etat()), ici).toEqual(siegesOfferts(etat));
          expect(siegesOfferts(partie.etat()).find((o) => o.id === offre.id)?.choix.find((c) => c.siege === choix.siege)?.tenu, ici).toBe(true);
          joues++;
        } finally {
          partie.fermer();
        }
      }
    }
    return joues;
  };

  it('Z1 : aucune offre en mode `local` ni en mode `invite`', () => {
    expect(siegesOfferts(assis(solo(), HEROS.slice(0, 2)))).toEqual([]);
    expect(siegesOfferts(assis(inviteAnna(), HEROS.slice(0, 2)))).toEqual([]);
  });

  it('Z2 : le participant invité est offert aux autres sièges, le participant local tient déjà le siège 0', () => {
    const etat = {
      ...etatHote({ seatNames: { 0: 'Hôte', 1: 'Anna' } }, HEROS.slice(0, 1)),
      participantsDeCampagne: [{ id: 1, nom: 'Anna' }],
    };
    const offres = siegesOfferts(etat);
    expect(offres.map((o) => o.id)).toEqual(['heros/h0', 'emplacement/1', 'emplacement/2', 'emplacement/3', 'mj', 'participant/1']);
    expect(offres.map((o) => o.choix.map((c) => c.siege))).toEqual([[0, 1], [0, 1], [0, 1], [0, 1], [null, 0, 1], [1]]);
    expect(offres.find((o) => o.id === 'mj')!.choix.map((c) => c.tenu)).toEqual([true, false, false]);
    expect(jouerChaqueChoix(etat, 'Z2')).toBe(12);
  });

  it('Z3 : tout choix offert se joue, sur la matrice des tables ; un emplacement occupé ne s’offre pas et se refuse', () => {
    let joues = 0;
    for (const sieges of [1, 2, 3]) {
      for (const nbHeros of [0, 1, 2, 3, 4]) {
        for (const variante of ['nue', 'absent', 'ferme', 'reattribue'] as const) {
          const party = HEROS.slice(0, nbHeros);
          const seatNames: Record<number, string> = Object.fromEntries(Array.from({ length: sieges }, (_, s) => [s, `Siège ${s}`]));
          const dernier = sieges - 1;
          let net: NetState = { ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames };
          if (variante === 'absent') net = { ...net, presence: { [dernier]: 'absent' } };
          if (variante === 'ferme') {
            const ferme = sieges;
            net = fermerLeSiege({ ...net, seatNames: { ...seatNames, [ferme]: 'Parti' }, slots: [0, 0, 0, ferme], gmSeat: ferme, ownership: nbHeros ? { h0: ferme } : {} }, ferme);
          }
          if (variante === 'reattribue') net = { ...net, slots: [dernier, dernier, 0, dernier], ownership: nbHeros ? { h0: dernier } : {}, gmSeat: dernier };
          const etat = etatHote(net, party);
          const cas = `${sieges} siège(s), ${nbHeros} héros, ${variante}`;
          joues += jouerChaqueChoix(etat, cas);
          const occupes = emplacementsDuGroupe(etat).filter((e) => e.heroId !== null);
          const offerts = siegesOfferts(etat).map((o) => o.id);
          for (const e of occupes) {
            expect(offerts, cas).not.toContain(`emplacement/${e.rang}`);
            const partie = creerPartie(etat, ENTREES);
            try {
              expect(ditParLAppel(partie, partie.envoyer({ type: 'affecterLEmplacementAuSiege', args: [e.rang, 0] })), cas).toEqual({ journal: [], refus: { motif: 'emplacementOccupe' } });
            } finally {
              partie.fermer();
            }
          }
        }
      }
    }
    expect(joues).toBe(660);
  });

  it('un siège recyclé au même nom doit recevoir un autre participant ou être rattaché par l’hôte', () => {
    const depart = etatHote({ seatNames: { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' }, ownership: { h0: 1 } }, HEROS.slice(0, 1));
    expect(participantDuSiege(depart, 0)).toBe(0);
    expect(participantDuSiege({ net: initialNet() }, 0)).toBe(0);
    expect(inscrireLeNouveauParticipant(depart, 0)).toBeUndefined();
    expect(depart.net.participantParSiege).toEqual({});
    const inscription = inscrireLeNouveauParticipant(depart, 1)!;
    const premiere = { ...depart, ...inscription.patch };
    expect(inscrireLeNouveauParticipant(premiere, 1)).toBeUndefined();
    const ferme = fermerLeSiege(premiere.net, 1);
    const recycle = { ...premiere, net: { ...ferme, seatNames: { ...ferme.seatNames, 1: 'Anna' } } };
    expect(participantDuSiege(recycle, 1)).toBeUndefined();
    const nouvelle = inscrireLeNouveauParticipant(recycle, 1)!;
    expect(nouvelle.participantId).not.toBe(inscription.participantId);
    expect(nouvelle.patch.participantsDeCampagne.map((p) => p.nom)).toEqual(['Anna', 'Anna']);

    const partie = creerPartie({ ...recycle, ...nouvelle.patch }, ENTREES);
    try {
      const avant = partie.etat().net.participantParSiege;
      partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [0, 2] });
      partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [inscription.participantId, 0] });
      expect(partie.etat().net.participantParSiege).toEqual(avant);
      expect(participantDuSiege(partie.etat(), 0)).toBe(0);
      expect(participantDuSiege(partie.etat(), 2)).toBeUndefined();

      const offre = siegesOfferts(partie.etat()).find((o) => o.id === `participant/${inscription.participantId}`)!;
      const choix = offre.choix.find((c) => c.siege === 2)!;
      expect(partie.envoyer(choix.intention).journal).toEqual([]);
      const apres = partie.etat();
      expect(participantDuSiege(apres, 1)).toBe(nouvelle.participantId);
      expect(participantDuSiege(apres, 2)).toBe(inscription.participantId);
      expect(apres.net.ownership).toEqual(ferme.ownership);

      const coteInvite = appliquerLInstantane(instantaneDeLaCoop(apres), { ...apres, net: inviteAnna() }).etat;
      expect(participantDuSiege(coteInvite, 2)).toBe(inscription.participantId);
      const save = snapshotSave(apres, '2026-12-01T00:00:00Z');
      const lue = lireSave(JSON.stringify(save), null);
      if (typeof lue !== 'object') throw new Error(lue);
      const restaure = chargerLaSave(lue).etat;
      expect(restaure.participantsDeCampagne).toEqual(apres.participantsDeCampagne);
      expect(restaure.net.participantParSiege).toEqual({});
      for (const participantsDeCampagne of [null, [{ id: 2, nom: 'Anna' }], [{ id: 1, nom: ' ' }]]) {
        expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, participantsDeCampagne } }), null)).toBe('autreFormat');
      }

      partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [inscription.participantId, 1] });
      expect(participantDuSiege(partie.etat(), 2)).toBeUndefined();
      expect(participantDuSiege(partie.etat(), 1)).toBe(inscription.participantId);
    } finally {
      partie.fermer();
    }
  });

  it('Z5 : chaque intention offerte est d’un verbe de classe `hôte`', () => {
    const etat = {
      ...etatHote({ seatNames: { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' } }, HEROS.slice(0, 2)),
      participantsDeCampagne: [{ id: 1, nom: 'Anna' }],
      compagnies: avecLesCompagnies(),
    };
    const verbes = new Set(siegesOfferts(etat).flatMap((o) => o.choix.map((c) => c.intention.type)));
    expect([...verbes].sort()).toEqual(['affecterLEmplacementAuSiege', 'affecterLaCompagnieAuSiege', 'affecterLeHerosAuSiege', 'affecterLeParticipantAuSiege', 'affecterLeSiegeMJ']);
    for (const v of verbes) expect((tablesDuJeu().gestes as Readonly<Record<string, { classe: string }>>)[v].classe, v).toBe('hôte');
  });

  it('Z6 : chaque compagnie hors du groupe et de l’IA s’offre au siège du monde et à chaque autre siège, et chaque choix se joue (MyEdO/game#5221)', () => {
    const seatNames = { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' };
    const sansMJ = { ...etatHote({ seatNames }, []), compagnies: avecLesCompagnies() };
    const avecMJ = { ...etatHote({ seatNames, gmSeat: 2 }, []), compagnies: avecLesCompagnies() };
    const compagnies = (etat: EtatDeJeu) => siegesOfferts(etat).filter((o) => o.id.startsWith('compagnie/')).map((o) => [o.id, o.choix.map((c) => [c.siege, c.nom, c.tenu])]);
    expect(compagnies(sansMJ)).toEqual([['compagnie/bande', [[null, 'Hôte', true], [1, 'Anna', false], [2, 'Bruno', false]]]]);
    expect(compagnies(avecMJ)).toEqual([['compagnie/bande', [[null, 'Bruno', true], [0, 'Hôte', false], [1, 'Anna', false]]]]);
    expect(jouerChaqueChoix(sansMJ, 'sans MJ') + jouerChaqueChoix(avecMJ, 'avec MJ')).toBe(38);
  });
});

describe('offreDuRoleDeMJ', () => {
  it.each([['solo', solo], ['hôte', hoteADeuxInvites], ['invité', inviteAnna]] as const)(
    '%s : chaque choix offert du rôle MJ se joue et le pose là où il le dit, IA comprise (#6563)', (_mode, reseau) => {
      const net = reseau();
      const offre = offreDuRoleDeMJ(net);
      expect(offre.choix.map((c) => c.siege)).toEqual(net.mode === 'invite' ? [] : [null, ...siegesDeLaTable(net).map(({ seat }) => seat)]);
      for (const c of offre.choix) {
        expect(c.intention).toEqual({ type: 'affecterLeSiegeMJ', args: [c.siege] });
        const pose = poserLeSiegeMJ({ ...net, gmSeat: c.siege === null ? net.mySeat : undefined }, c.siege);
        expect(pose.gmSeat, `choix ${c.siege}`).toBe(c.siege ?? undefined);
        expect(offreDuRoleDeMJ(pose).choix.filter((d) => d.tenu).map((d) => d.siege)).toEqual([c.siege]);
      }
    });
});
