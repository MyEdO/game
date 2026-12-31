/**
 * LA SUITE DE LA PARTIE (MyEdO/game#7026) : la bande d'un joueur seul anéantie, un autre héros prend sa place dans le même monde ; il reprend
 * ce que sa compagnie tenait, ou repart de rien, et rien ne nomme plus la bande disparue.
 */
import { describe, expect, it } from 'vitest';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { auSiege } from '../hote/geste.testkit';
import type { PartieAuGroupe } from '../hote/partie';
import { nomDe } from '../engine/nom';
import { compagnieParId } from './compagnies';
import { engage } from './creation/engagement.testkit';
import type { Jeu } from './etat';
import { deLaCompagnie, deLaFaction } from './accords';
import { refusDePrendreLaSuite } from './suiteDeLaPartie';
import { deJours, faits, fermer, garnison, groupeDe, guet, rouverteAuLieu, sousLesFactionsDeTest, tenantEn, tenue, tour } from '../bancDeLaGarde.testkit';
import { heros } from './herosDeRencontre.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { A, B, D, jouerLesOps } from './tourDeCampagne.testkit';

sousLesFactionsDeTest();

const UN_JOUR = deJours(1);
const SUITE = { ...UN_JOUR, reglageDuTour: { ...UN_JOUR.reglageDuTour!, succession: true as const } };
const mort = (id: string) => ({ ...heros(id, 40, []), dead: true, deces: { genre: 'agonie' as const } });
const MULE = { nature: 'bete' as const, ref: { id: 'mule' }, items: [] };
const accord = (o: PartieAuGroupe) => ({ nature: { id: 'treve' as never }, entre: [deLaCompagnie(groupeDe(o)), deLaFaction(GUILDE as never)] as const, depuis: o.partie.etat().gameTime });

/** Le groupe tient A et B, son meneur mort, un compagnon en réserve à son logement, un accord en cours, une mule laissée en A et une au loin ; le tour clos, il est anéanti. */
function aneantie(sous = SUITE, patch: (s: Jeu) => Partial<Jeu> = () => ({})): PartieAuGroupe {
  const o = tenue(guet(4, garnison(10)), sous);
  const r = rouverteAuLieu(o, (s) => ({
    party: [mort('meneur')], flags: { deja_vu: true }, accords: [accord(o)] as never,
    objectives: [{ id: 'a-faire', titre: 'À faire', texte: 'À faire' }] as never,
    possessions: [
      { ...MULE, uid: 'en-a', ownerId: 'meneur', location: { kind: 'au-lieu', ref: { lieu: A } } },
      { ...MULE, uid: 'au-loin', ownerId: 'meneur', location: { kind: 'avec-son-proprietaire' } },
    ] as never,
    worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === D ? { ...p, effectif: garnison(5) } : p)) },
    ...patch(s),
  }), sous);
  tour(r, groupeDe(r));
  return r;
}
/** Tout ce que l'état écrit, en une chaîne : l'id d'une compagnie disparue n'y tient plus rien. */
const tenuPar = (s: Jeu, id: string): string[] => [
  ...Object.entries(s.tenants).flatMap(([noeud, x]) => (JSON.stringify(x).includes(`"${id}"`) ? [noeud] : [])),
  ...s.accords.flatMap((x) => (JSON.stringify(x.entre).includes(`"${id}"`) ? [x.nature.id] : [])),
];

describe('un autre prend la suite', () => {
  it('sans le réglage, ou le groupe debout, nul ne la prend', () => {
    const sans = aneantie(UN_JOUR as typeof SUITE);
    fermer(sans, () => {
      expect([sans.partie.etat().partyWiped, refusDePrendreLaSuite(sans.partie.etat(), false)]).toEqual([true, { motif: 'sansSuite' }]);
      const avant = sans.partie.etat().compagnies;
      auSiege(sans, 'prendreLaSuite', [engage('neuf'), false]);
      expect(sans.partie.etat().compagnies).toBe(avant);
    });
    const debout = tenue(guet(4, garnison(10)), SUITE);
    fermer(debout, () => expect(refusDePrendreLaSuite(debout.partie.etat(), false)).toEqual({ motif: 'sansSuite' }));
  });

  it('il reprend : la compagnie garde ses lieux, ses accords et ce qu’elle avait laissé chez elle, à son nom ; les affaires des morts partent avec eux', () => {
    const o = aneantie();
    fermer(o, () => {
      const id = groupeDe(o), nom = compagnieParId(o.partie.etat(), id)!.label;
      expect(refusDePrendreLaSuite(o.partie.etat(), true)).toBeNull();
      auSiege(o, 'prendreLaSuite', [engage('neuf', 'La relève'), true]);
      const s = o.partie.etat();
      expect([s.partyWiped, s.compagnieDuGroupe, compagnieParId(s, id)!.label, s.party.map(nomDe)]).toEqual([false, id, nom, ['La relève']]);
      expect([tenantEn(o, A), tenantEn(o, B)]).toEqual([{ compagnie: { id } }, { compagnie: { id } }]);
      expect(s.accords.map((x) => x.nature.id)).toEqual(['treve']);
      expect(s.possessions.filter((p) => ['en-a', 'au-loin'].includes(p.uid)).map((p) => [p.uid, p.ownerId])).toEqual([['en-a', 'neuf']]);
      expect([s.flags.deja_vu, s.objectives.map((x) => x.id), compagnieParId(s, id)!.position, compagnieParId(s, id)!.reserve.length]).toEqual([undefined, [], null, 0]);
    });
  });

  it('il repart de rien : la compagnie d’avant sort, ses lieux n’ont plus de tenant, ses accords finissent, rien ne la nomme plus', () => {
    const o = aneantie();
    fermer(o, () => {
      const ancienne = groupeDe(o);
      auSiege(o, 'prendreLaSuite', [engage('neuf', 'La relève'), false]);
      const s = o.partie.etat();
      expect([compagnieParId(s, ancienne), s.compagnieDuGroupe !== ancienne, s.party.map((h) => h.id)]).toEqual([undefined, true, ['neuf']]);
      expect([tenantEn(o, A), tenantEn(o, B), tenuPar(s, ancienne), s.possessions.filter((p) => p.ownerId === 'meneur')]).toEqual([null, null, [], []]);
      expect(faits(o, 'dissolution')).toMatchObject([{ compagnie: { id: ancienne }, lieu: { id: A } }]);
    });
  });

  it('rien à reprendre : seul le départ de rien s’offre', () => {
    const o = aneantie(SUITE, () => ({ tenants: {}, accords: [] }));
    fermer(o, () => {
      const s = o.partie.etat();
      expect([refusDePrendreLaSuite(s, true), refusDePrendreLaSuite(s, false)]).toEqual([{ motif: 'rienAReprendre' }, null]);
    });
  });

  it('qui prend la suite reçoit ce que le mort laissait au prochain héros de son joueur', () => {
    const o = aneantie(SUITE, (s) => ({ succession: { ...s.succession, titulaireParHeros: { meneur: 0 as never }, droits: [{ sortantId: 'meneur', participantId: 0 as never, don: 'px', px: 100 }] } }));
    fermer(o, () => {
      auSiege(o, 'prendreLaSuite', [engage('neuf'), true]);
      expect(o.partie.etat().succession.droits).toMatchObject([{ sortantId: 'meneur', successeurId: 'neuf', px: 100 }]);
    });
  });

  it.each([true, false])('mort en route, reprise %s : son trajet finit avec lui, et l’héritier part d’où l’hôte le mène', (reprendre) => {
    const enRoute = (s: Jeu): Partial<Jeu> => ({
      tourDeCampagne: { ...s.tourDeCampagne!, trajets: { [s.compagnieDuGroupe]: { route: 'route-0', mode: 'pied', depuis: { lieu: A }, vers: { lieu: B }, depart: s.gameTime, heures: 200, H: 8, arrivee: s.gameTime + 90 * MINUTES_PER_DAY, aConfronterDepuis: s.gameTime, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: 0 } } } as never,
      faitsDuTour: [{ rang: 0, fait: { genre: 'ordre', numero: 1, compagnie: { id: s.compagnieDuGroupe, nom: 'Groupe' }, vers: { id: B, nom: B } } }] as never,
      lignesAuJournal: Math.max(1, s.lignesAuJournal),
      compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: null } : c)),
    });
    const o = aneantie(SUITE, enRoute);
    fermer(o, () => {
      const ancienne = groupeDe(o);
      expect([o.partie.etat().partyWiped, Object.keys(o.partie.etat().tourDeCampagne!.trajets)]).toEqual([true, [ancienne]]);
      auSiege(o, 'prendreLaSuite', [engage('neuf'), reprendre]);
      const s = o.partie.etat();
      expect([s.tourDeCampagne!.trajets, compagnieParId(s, groupeDe(o))!.position, tenantEn(o, A)]).toEqual([{}, null, reprendre ? { compagnie: { id: ancienne } } : null]);
    });
  });

  it('ce que la bande laisse ouvert se ferme, et le tour suivant se joue', () => {
    const o = aneantie();
    fermer(o, () => {
      auSiege(o, 'prendreLaSuite', [engage('neuf'), true]);
      const s = o.partie.etat();
      expect([s.interlude, s.battle, s.dialogue, s.pendingCascade, s.travelPlan, s.scene]).toEqual([null, null, null, null, null, null]);
      const { numero } = s.tourDeCampagne!;
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never);
      o.partie.etat().ouvrirLeLieu();
      tour(o, groupeDe(o));
      expect([o.partie.etat().tourDeCampagne!.numero, o.partie.etat().partyWiped]).toEqual([numero + 1, false]);
    });
  });
});
