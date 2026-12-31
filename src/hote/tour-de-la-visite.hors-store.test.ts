/**
 * L'HÔTE DU TOUR ET LA VISITE (MyEdO/game#7015) : `jouerLeTourDeCampagne` s'arrête sur une visite en attente et la laisse
 * à l'appelant, sans combat ; `ouvrirLaRencontre` l'entre à la scène de son lieu, sans combat ; `rendreLaRencontreJouee`
 * la rend sans issue. Carte et scènes CONSTRUITES, banc de l'expédition (`bancDeLExpedition.testkit.ts`).
 */
import { jusquAuBout } from '../lib/jusquAuBout';
import { describe, expect, it } from 'vitest';
import { COMPTOIR, FOUILLES, OBJETS, RANGEES, RUINES, carteAuSite } from '../noyau/sites.testkit';
import { defricheurs, jeuAccompagne, lancer, objets, poserLeBancDeLExpedition, resoudreLeTour, rouverte } from '../bancDeLExpedition.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { flowFromEffects } from '../noyau';
import { MINUTES_PER_DAY } from '../engine/clock';
import { draineCascade } from '../noyau/cascade.testkit';
import { lireSave, snapshotSave } from '../noyau/persistance/save';
import { effectifDeLaCompagnie } from '../noyau/compagnies';
import { initialNet } from '../noyau/etat';
import { partieDeLaBande } from './bandesEnLigne';
import { ouvrirLaPartieJoueur } from './joueurDeCampagne';
import { rouvrirLaSauvegarde } from './partie';
import type { PartieDeCampagne } from './partieDeCampagne';
import { aDesDesNeufs } from './sauvegardes';
import { jouerLeTourDeCampagne, ouvrirLaRencontre, rendreLaRencontreJouee } from './tour';

poserLeBancDeLExpedition();
const JEU = jeuAccompagne();
const ECHOPPE = 'echoppe-de-test';

describe('l’hôte du tour devant une visite (MyEdO/game#7015)', () => {
  it('le tour s’arrête sur la visite et la rend à l’appelant ; ouverte, elle entre à la scène de son lieu sans combat ; rendue sans issue, la file se vide', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      const tour = jouerLeTourDeCampagne(o, JEU as never);
      expect([tour.rencontres, o.partie.etat().tourDeCampagne!.rencontres.map((r) => 'visite' in r && r.visite)], 'aucun combat joué ; la visite attend l’appelant')
        .toEqual([[], [c]]);
      const derivee = ouvrirLaRencontre(o, JEU as never);
      try {
        const e = derivee.partie.etat();
        expect({ scene: e.scene?.id, combat: e.battle, groupe: e.compagnieDuGroupe }, 'la scène du lieu, sans combat').toEqual({ scene: `scene-${RUINES}`, combat: null, groupe: c });
        const cheval = e.ajouterLaPossession({ ownerId: e.party[0].id, nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] });
        e.cederLaPossession(cheval);
        expect(derivee.partie.etat().reperesDuJournal.length, 'prémisse : la visite écrit au journal').toBeGreaterThan(0);
      } catch (erreur) {
        derivee.partie.fermer();
        throw erreur;
      }
      const { rapport } = rendreLaRencontreJouee(o, derivee);
      expect(['issue' in rapport, 'site' in rapport, o.partie.etat().tourDeCampagne!.rencontres], 'un rapport de visite, sans issue ; la file vide').toEqual([false, true, []]);
      expect(lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-29T00:00:00.000Z')), null), 'la save se relit').toBeTypeOf('object');
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('à la partie joueur, la visite s’ouvre dans sa partie dérivée ; son site parcouru, elle se rend sans issue et la file se vide (MyEdO/game#7024)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    const c = defricheurs(o);
    const save = snapshotSave(o.partie.etat(), '2026-12-22T00:00:00.000Z');
    o.partie.fermer();
    const campagne = { contenu: JEU, recharger: (x) => rouvrirLaSauvegarde(x, JEU, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const joueur = ouvrirLaPartieJoueur(campagne, { depart: COMPTOIR, reprise: save });
    const etat = () => joueur.o.partie.etat();
    try {
      jusquAuBout(joueur.tourSuivant(null));
      draineCascade(etat);
      const visite = joueur.affaire(null);
      if (!visite || 'siege' in visite || 'sansJoueur' in visite || visite.visite === null) throw new Error('la visite des employeurs du groupe s’ouvre à l’écran');
      const derivee = visite.derivee.partie.etat;
      expect([visite.visite, derivee().compagnieDuGroupe, derivee().battle]).toEqual([RUINES, c, null]);
      derivee().entrerAuSite();
      derivee().quitterLeSite();
      expect(visite.rendre(null).resultats.map((r) => r.issue)).not.toContain('refusee');
      expect([etat().tourDeCampagne!.rencontres, joueur.affaire(null)]).toEqual([[], null]);
    } finally {
      joueur.o.partie.fermer();
    }
  }, 120_000);

  it('la visite se reprend d’une sauvegarde prise pendant elle : le site tel qu’alors, et elle se rend au monde comme la première (MyEdO/game#8041)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    defricheurs(o);
    const save = snapshotSave(o.partie.etat(), '2026-12-30T00:00:00.000Z');
    o.partie.fermer();
    const campagne = { contenu: JEU, recharger: (x) => rouvrirLaSauvegarde(x, JEU, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const joueur = ouvrirLaPartieJoueur(campagne, { depart: COMPTOIR, reprise: save });
    const etat = () => joueur.o.partie.etat();
    try {
      jusquAuBout(joueur.tourSuivant(null));
      draineCascade(etat);
      const visite = joueur.affaire(null);
      if (!visite || 'siege' in visite || 'sansJoueur' in visite || visite.visite === null) throw new Error('la visite des employeurs du groupe s’ouvre à l’écran');
      const derivee = visite.derivee.partie.etat;
      derivee().entrerAuSite();
      const avant = snapshotSave(derivee(), '2026-12-30T00:00:00.000Z');
      derivee().fouillerLeSite(derivee().party[0].id, FOUILLES.sansTest as never);
      draineCascade(derivee);
      expect(derivee().sitesVisites, 'témoin : la fouille a laissé sa trace').not.toEqual(avant.data.sitesVisites);
      const reprise = visite.reprendre(aDesDesNeufs(avant));
      const relue = reprise.derivee.partie.etat;
      expect([reprise.visite, relue().site, relue().sitesVisites, relue().party.map((h) => h.items)]).toEqual([RUINES, avant.data.site, avant.data.sitesVisites, avant.data.party.map((h) => h.items)]);
      relue().quitterLeSite();
      expect(reprise.rendre(null).resultats.map((r) => r.issue)).not.toContain('refusee');
      expect([etat().tourDeCampagne!.rencontres, joueur.affaire(null)]).toEqual([[], null]);
    } finally {
      joueur.o.partie.fermer();
    }
  }, 120_000);

  it('la visite où marche le héros d’un autre joueur se fouille chez lui, et son butin revient au monde (MyEdO/game#6359)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    const c = defricheurs(o);
    const save = snapshotSave(o.partie.etat(), '2026-12-22T00:00:00.000Z');
    o.partie.fermer();
    const campagne = { contenu: JEU, recharger: (x) => rouvrirLaSauvegarde(x, JEU, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const hote = ouvrirLaPartieJoueur(campagne, { depart: COMPTOIR, reprise: save });
    const etat = () => hote.o.partie.etat();
    try {
      etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' }, ownership: { r1: 1 } });
      jusquAuBout(hote.tourSuivant(null));
      draineCascade(etat);
      expect(hote.affaire(null)).toEqual({ siege: 1 });
      const chez = ouvrirLaPartieJoueur(campagne, { depart: COMPTOIR, reprise: JSON.parse(JSON.stringify(partieDeLaBande(hote.o.partie, { compagnie: etat().compagnieDuGroupe, participant: 1 }, 'affaire'))) as typeof save });
      try {
        const visite = chez.affaire(null);
        if (!visite || 'siege' in visite || 'sansJoueur' in visite || visite.visite === null) throw new Error('la visite s’ouvre à l’écran d’Anna');
        const derivee = visite.derivee.partie.etat;
        expect([visite.visite, derivee().compagnieDuGroupe]).toEqual([RUINES, c]);
        derivee().entrerAuSite();
        derivee().fouillerLeSite('r1' as never, FOUILLES.sansTest as never);
        draineCascade(derivee);
        derivee().quitterLeSite();
        const sacs = effectifDeLaCompagnie(derivee(), c).map((h) => [h.id, objets(h)]);
        expect(sacs.flatMap(([, sac]) => sac), 'prémisse : un butin').toContain(OBJETS.or);
        hote.rendreLAffaire(JSON.parse(JSON.stringify(snapshotSave(derivee(), '2026-12-22T00:00:00.000Z'))) as typeof save, undefined, null);
        visite.derivee.partie.fermer();
        expect([effectifDeLaCompagnie(etat(), c).map((h) => [h.id, objets(h)]), etat().tourDeCampagne!.rencontres]).toEqual([sacs, []]);
      } finally {
        chez.o.partie.fermer();
      }
    } finally {
      hote.o.partie.fermer();
    }
  }, 120_000);

  it('l’explorateur à gages impayé pendant la visite la quitte, et le monde avec elle, son bien d’Entreprise remis une fois ; le rapport se rend et la file se vide (MyEdO/game#5215)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    const c = defricheurs(o);
    const x = rouverte(o, JEU, (data) => ({
      ...data, compagnies: data.compagnies!.map((k) => (k.id === c ? { ...k, reserve: k.reserve.map((m) => (m.heros.id === 'd1' ? { ...m, heros: { ...m.heros, gages: { payeeJusqua: 1_000 } } } : m)) } : k)),
    }));
    try {
      resoudreLeTour(x);
      x.partie.etat().recruterLeHeros(engage('associe'));
      draineCascade(x.partie.etat);
      const bien = x.partie.etat().ajouterLaPossession({ ownerId: 'd1', nature: 'bete', ref: { id: 'cheval' }, bien: { etablissement: ECHOPPE }, location: { kind: 'avec-son-proprietaire' }, items: [] });
      const derivee = ouvrirLaRencontre(x, JEU as never);
      const e = derivee.partie.etat;
      expect(e().party.map((h) => h.id), 'prémisse : deux visiteurs').toEqual(['d1', 'r1']);
      for (const partie of [x.partie, derivee.partie]) partie.etat().entreprises[ECHOPPE] = { investi: { associe: 1, d1: 1, r1: 1 } };
      e().party[0].gages = { payeeJusqua: -1, promis: 1_000_000 };
      derivee.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      e().avancerLeTemps(MINUTES_PER_DAY);
      draineCascade(e);
      expect(e().party.map((h) => h.id), 'prémisse : d1 impayé est parti').toEqual(['r1']);
      rendreLaRencontreJouee(x, derivee);
      const s = x.partie.etat();
      expect([effectifDeLaCompagnie(s, c).map((h) => h.id), s.possessions.map((p) => [p.uid, p.ownerId]), s.tourDeCampagne!.rencontres]).toEqual([['r1'], [[bien, 'r1']], []]);
    } finally {
      x.partie.fermer();
    }
  }, 120_000);

  it('le visiteur mis en réserve pendant la visite reste au monde, ses biens avec lui (MyEdO/game#5215)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    const c = defricheurs(o);
    try {
      resoudreLeTour(o);
      const derivee = ouvrirLaRencontre(o, JEU as never);
      derivee.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      derivee.partie.etat().mettreEnReserve('r1' as never);
      expect(derivee.partie.etat().party.map((h) => h.id), 'prémisse : r1 n’est plus engagé').toEqual(['d1']);
      rendreLaRencontreJouee(o, derivee);
      expect([effectifDeLaCompagnie(o.partie.etat(), c).map((h) => h.id), o.partie.etat().tourDeCampagne!.rencontres]).toEqual([['d1', 'r1'], []]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('le visiteur mis à la geôle pendant la visite l’est au monde, au terme de sa peine il en sort (MyEdO/game#7658)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    const c = defricheurs(o);
    try {
      resoudreLeTour(o);
      const derivee = ouvrirLaRencontre(o, JEU as never);
      derivee.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      derivee.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: 'r1', ops: [{ op: 'emprisonner', geole: 'poste', terme: { jours: 3, puis: [{ op: 'liberer' }] } }] }]) });
      expect([derivee.partie.etat().party, derivee.partie.etat().detenus].map((l) => l.length), 'prémisse : r1 est pris').toEqual([1, 1]);
      rendreLaRencontreJouee(o, derivee);
      const s = o.partie.etat();
      expect([effectifDeLaCompagnie(s, c).map((h) => h.id), s.detenus.map((d) => [d.heros.id, d.compagnie]), s.scheduledEffects.map((e) => e.detenu), s.tourDeCampagne!.rencontres])
        .toEqual([['d1'], [['r1', c]], ['r1'], []]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('la partie dérivée ne porte aucun détenu : ses visiteurs morts, elle est perdue, l’un des siens gardé en geôle ou non (MyEdO/game#7658)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    const c = defricheurs(o);
    const x = rouverte(o, JEU, (data) => {
      const d1 = data.compagnies!.flatMap((k) => k.reserve).find((m) => m.heros.id === 'd1')!.heros;
      return {
        ...data, compagnies: data.compagnies!.map((k) => (k.id === c ? { ...k, reserve: k.reserve.filter((m) => m.heros.id !== 'd1') } : k)),
        detenus: [{ heros: d1, compagnie: c as never, lieu: { lieu: COMPTOIR as never }, geole: 'poste', depuis: data.gameTime, gravite: 'modere', amende: 100 }],
      };
    });
    try {
      resoudreLeTour(x);
      const derivee = ouvrirLaRencontre(x, JEU as never);
      try {
        const e = derivee.partie.etat;
        expect([e().party.map((h) => h.id), e().detenus]).toEqual([['r1'], []]);
        derivee.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
        expect(derivee.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: 'r1', ops: [{ op: 'kill' }] }]) }).refus).toBeUndefined();
        e().fenetreChoisir('destin', 'issue', 'accepter');
        e().avancerLeTemps(1);
        expect(e().partyWiped).toBe(true);
      } finally {
        derivee.partie.fermer();
      }
      expect(x.partie.etat().detenus.map((d) => d.heros.id), 'le monde garde le sien').toEqual(['d1']);
    } finally {
      x.partie.fermer();
    }
  }, 120_000);
});
