/**
 * L'EXPÉDITION ACCOMPAGNÉE (MyEdO/game#7015) : un héros du siège détaché auprès d'une compagnie de l'IA (`gages.detacheDe`,
 * MyEdO/game#7018) est tenu par son origine (`compagnieDeTenue`) : ses jets remontent au siège, il ne sort de son employeur
 * que vers son origine. Quand la compagnie arrive à son site, la visite ne se tire pas aux dés du monde : elle attend dans la
 * file du tour (`TourDeCampagne.rencontres`), le pas s'arrête, et elle se joue en scène dans la partie dérivée
 * (`partieDeLaRencontre`), la compagnie en visite pour groupe ; son rapport (`rendreLaRencontre`) rend les héros, leurs
 * possessions et le site (`finirLaVisite`). Sans détaché, rien ne change (MyEdO/game#7014). Lustria 84 l.9-51 ;
 * Lustria 85 l.27-51.
 *
 * Carte et scènes CONSTRUITES, banc de l'expédition (`bancDeLExpedition.testkit.ts`) : la rangée profanée sans défense, dont la fouille
 * sans Test dure un jour et donne trois objets à conséquence, que des poursuites suivent ; la rangée ensevelie gardée.
 */
import { describe, expect, it } from 'vitest';
import { rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from '../hote/partie';
import type { ResultatDeLAppel } from './index';
import { ouvrirLaRencontre, rendreLaRencontreJouee } from '../hote/tour';
import { jouerLeCombat } from '../hote/combat';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../hote/rencontre';
import { projeter } from '../hote/projection';
import { PROJECTION_SANS_BORNE } from '../hote/formesDeLaProjection';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { tenantDe } from '../engine/factions';
import type { FaitDuTour } from '../engine/journal';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { buildScene } from './mapSpec';
import { garanti } from '../lib/garanti';
import { bourseDeLaCompagnie, conditionCtxDe } from './bourseFlow';
import { jeuBranche } from './branchement';
import { runFlow } from './effets/effets';
import { engage } from './creation/engagement.testkit';
import { draineCascade } from './cascade.testkit';
import { compagnieParId, effectifDeLaCompagnie, placeDuHeros } from './compagnies';
import { initialNet, type Jeu } from './etat';
import { intentAllowedFor } from './netOwnership';
import { jetSurfaced, siegeDe } from './sieges';
import { refusDeFouillerLeSite, siteDuLieuEnVue } from './sites';
import { poursuitesEnVue, siteEnVue } from './siteEnVue';
import { lireSave, snapshotSave } from './persistance/save';
import { ordresDuSiege } from './tourDeCampagne/sieges';
import { partieDeLaRencontre, rapportDeLaRencontre, rencontreAuxDesDuMonde, refusDeLaRencontreDistante } from './tourDeCampagne/rencontre';
import { type RencontreDuTour } from './tourDeCampagne/etat';
import { BETE_DE_FIXTURE, livreDeLaBete } from './betesDeFixture.testkit';
import { COMPTOIR, FOUILLES, OBJETS, RANGEES, RUINES, carteAuSite } from './sites.testkit';
import { defricheurs, jeuAccompagne, lancer, leFait, objets, poserLeBancDeLExpedition, resoudreLeTour } from '../bancDeLExpedition.testkit';
import { COMBAT_DE_ROUTE, REGLAGE, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour } from '../tourAuSiege.testkit';
import type { WorldMap } from './worldMap';
import { refermer } from './stateFields';

/** La garde, assez faible pour tomber sous les deux livres de règles : ces cas jugent ce que sa défaite ouvre. */
const LIVRE_DE_LA_GARDE = livreDeLaBete({ endurance: 10, B: 1 });

poserLeBancDeLExpedition(LIVRE_DE_LA_GARDE);
poserLeDataset('creatures', (livre) => [...livre, ...LIVRE_DE_LA_GARDE['creatures.json']!]);
poserLeDataset('planDeBestiaire', (livre) => [...livre, ...LIVRE_DE_LA_GARDE['planDeBestiaire.json']!]);
/** Les bêtes qui gardent la rangée ensevelie et poursuivent l'or de la profanée. */
let betes = 2;
poserLeDataset('activities', (livre) => livre.map((a) => ([FOUILLES.defense, FOUILLES.poursuite].includes(a.id as never) ? { ...a, get adversaires() { return [{ id: BETE_DE_FIXTURE, count: betes }]; } } : a)) as typeof livre);

const JEU = jeuAccompagne();

/** Le siège de l'hôte joue le verbe `type` dans la partie `o` par la porte des intentions. */
const envoyerAuSiege = (o: PartieAuGroupe, type: string, ...args: unknown[]) => o.partie.envoyer({ type, args, siege: o.partie.etat().net.mySeat } as never);

/** La minute d'arrivée annoncée au départ de la compagnie `c`. */
const arriveeDe = (o: PartieAuGroupe, c: string): number => {
  const depart = leFait(o, 'depart').find(({ fait }) => fait.genre === 'depart' && fait.compagnie.id === c)!.fait;
  return (depart as Extract<FaitDuTour, { genre: 'depart' }>).arrivee;
};

/** La partie dérivée de la première affaire du monde `o` ouverte (`ouvrirLaRencontre`), passée à `jouer`, fermée si
 *  `jouer` lève. */
function enScene<T>(o: PartieAuGroupe, jouer: (d: PartieOuverte) => T, jeu: JeuOuvert = JEU): { derivee: PartieOuverte; valeur: T } {
  const derivee = ouvrirLaRencontre(o, jeu as never);
  try {
    return { derivee, valeur: jouer(derivee) };
  } catch (erreur) {
    derivee.partie.fermer();
    throw erreur;
  }
}

describe('l’expédition qu’un siège accompagne se joue en scène, une seule fois (MyEdO/game#7015)', () => {
  it('cas canonique : à l’arrivée, la visite attend et le pas s’arrête ; en scène, r1 fouille, la poursuite s’impose ; rendue, le site, les sacs et les logements reviennent au monde, sans prise ; au tour suivant, les Défricheurs se replient', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      const { debut } = o.partie.etat().tourDeCampagne!;
      resoudreLeTour(o);
      let s = o.partie.etat();
      const [arrivee] = leFait(o, 'arrivee');
      expect(s.tourDeCampagne!.rencontres, 'la visite attend, au rang de son arrivée').toEqual([{ visite: c, lieu: { lieu: RUINES }, minute: s.gameTime, fait: arrivee.rang }]);
      expect(s.gameTime, 'le pas arrêté à la minute de l’arrivée').toBe(arriveeDe(o, c));
      expect(s.gameTime).toBeLessThan(debut + REGLAGE.duree);
      expect({ site: s.sitesVisites[RUINES], butin: effectifDeLaCompagnie(s, c).flatMap(objets).filter((x) => (Object.values(OBJETS) as (string | undefined)[]).includes(x)) }, 'aucun tirage hors scène')
        .toEqual({ site: undefined, butin: [] });
      const logements = compagnieParId(s, c)!.reserve.map((m) => [m.heros.id, m.lieu]);

      const { derivee, valeur: site } = enScene(o, (d) => {
        let e = d.partie.etat();
        expect({ groupe: e.compagnieDuGroupe, party: e.party.map((h) => h.id), combat: e.battle, scene: e.scene?.id, rangs: e.net.rangs.d1 }, 'la dérivée : les Défricheurs pour groupe, sans combat')
          .toEqual({ groupe: c, party: ['d1', 'r1'], combat: null, scene: `scene-${RUINES}`, rangs: undefined });
        expect(projeter(e as never, 0, 0, PROJECTION_SANS_BORNE).site, 'la projection tolère un groupe sans rangs').toBeNull();
        expect(envoyerAuSiege(d, 'entrerAuSite').issue).toBe('appliquee');
        e = d.partie.etat();
        expect(['d1', 'r1'].map((h) => intentAllowedFor(e, e.net.mySeat, 'fouillerLeSite', [h, FOUILLES.sansTest])), 'seul r1, tenu par le siège, fouille').toEqual([false, true]);
        expect(envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.sansTest).issue).toBe('appliquee');
        draineCascade(() => d.partie.etat());
        e = d.partie.etat();
        expect(poursuitesEnVue(e).map((p) => p.activite), 'la prise griefée impose la poursuite en scène').toEqual([FOUILLES.poursuite]);
        expect([siteDuLieuEnVue(e)?.refus, refusDeFouillerLeSite(e, 'r1', FOUILLES.sansTest)], 'ni sortie ni autre fouille avant elle').toEqual([{ motif: 'poursuivantsASemer' }, { motif: 'poursuivantsASemer' }]);
        expect(envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.poursuite).issue).toBe('appliquee');
        draineCascade(() => d.partie.etat(), 10, () => 1);
        expect(envoyerAuSiege(d, 'quitterLeSite').issue).toBe('appliquee');
        return d.partie.etat().sitesVisites[RUINES];
      });
      const { rapport } = rendreLaRencontreJouee(o, derivee);
      s = o.partie.etat();
      expect(site, 'la rangée de la scène').toEqual({ rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] });
      expect('site' in rapport && rapport.site).toEqual(site);
      expect([s.sitesVisites[RUINES], compagnieParId(s, c)!.pilotage?.expedition?.visitee], 'finirLaVisite : la rangée au lieu, l’expédition visitée').toEqual([site, true]);
      expect(effectifDeLaCompagnie(s, c).map((h) => [h.id, objets(h).filter((x) => (Object.values(OBJETS) as (string | undefined)[]).includes(x))]), 'un seul butin, chez r1')
        .toEqual([['d1', []], ['r1', [OBJETS.or, OBJETS.stele, OBJETS.plaque]]]);
      expect(compagnieParId(s, c)!.reserve.map((m) => [m.heros.id, m.lieu]), 'chaque logement gardé').toEqual(logements);
      expect([...leFait(o, 'issue'), ...leFait(o, 'prise')], 'ni issue ni prise').toEqual([]);
      expect(tenantDe(s, { lieu: RUINES }), 'le site sans tenant reste sans tenant').toBeNull();
      expect([s.tourDeCampagne!.rencontres, s.tourDeCampagne!.numero, s.gameTime], 'le pas repris jusqu’à la clôture ; l’horloge du monde n’a rien reçu de la scène').toEqual([[], 2, debut + REGLAGE.duree]);

      resoudreLeTour(o);
      const [rentree] = leFait(o, 'expedition-rentree');
      expect(rentree?.fait, 'au tour suivant, les Défricheurs se replient').toMatchObject({ compagnie: { id: c }, lieu: { id: COMPTOIR } });
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('en session, la visite que le héros de l’hôte accompagne se fouille en son nom et lui revient, la bande du siège 1 à côté (MyEdO/game#5325)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      defricheurs(o);
      const releve = poserSous(o, 'Relève', ['v1'], COMPTOIR, GUILDE, undefined);
      o.partie.etat().ouvrirLeLieu();
      o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
      o.partie.etat().affecterLaCompagnieAuSiege(releve, 1);
      for (const siege of [0, 1]) {
        for (const { compagnie, offre } of ordresDuSiege(o.partie.etat(), siege)) if (offre.length) o.partie.envoyer({ type: 'ordonner', args: [compagnie, { verbe: 'tenir' }], siege } as never);
      }
      resoudreLeTour(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'la visite attend').toHaveLength(1);
      expect(refusDeLaRencontreDistante(o.partie.etat())).toBeNull();
      const { derivee } = enScene(o, (d) => {
        expect([d.partie.etat().net.mySeat, siegeDe(d.partie.etat(), 'r1')]).toEqual([0, 0]);
        expect(envoyerAuSiege(d, 'entrerAuSite').issue).toBe('appliquee');
        expect(envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.sansTest).issue).toBe('appliquee');
        draineCascade(() => d.partie.etat());
        expect(envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.poursuite).issue).toBe('appliquee');
        draineCascade(() => d.partie.etat(), 10, () => 1);
        expect(envoyerAuSiege(d, 'quitterLeSite').issue).toBe('appliquee');
      });
      rendreLaRencontreJouee(o, derivee);
      const s = o.partie.etat();
      expect(objets(placeDuHeros(s, 'r1')!.heros), 'le butin au sac de son héros').toContain(OBJETS.or);
      expect([s.tourDeCampagne!.rencontres, siegeDe(s, 'r1'), s.net.mySeat]).toEqual([[], 0, 0]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('la visite rendue sans quitter le site : le site tel qu’il est laissé au monde, et ce que porte la compagnie en visite chez elle, rien au groupe (MyEdO/game#5325)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        expect(envoyerAuSiege(d, 'entrerAuSite').issue).toBe('appliquee');
        expect(envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.sansTest).issue).toBe('appliquee');
        draineCascade(() => d.partie.etat());
        const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
        runFlow(get, set, { kind: 'effet', effet: { type: 'setFlag', flag: 'vu-aux-ruines', value: true } }, 'Effet');
      });
      expect(derivee.partie.etat().site?.lieu, 'prémisse : le site encore ouvert').toBe(RUINES);
      const rapport = rapportDeLaRencontre(derivee.partie.etat());
      derivee.partie.fermer();
      expect(rapport.bande?.compagnieDuGroupe).toBe(c);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapport)).issue).toBe('appliquee');
      draineCascade(() => o.partie.etat());
      const s = o.partie.etat();
      expect([s.site, s.sitesVisites[RUINES], compagnieParId(s, c)!.pilotage?.expedition?.visitee]).toEqual([null, { rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] }, true]);
      expect([compagnieParId(s, c)!.flags, s.flags['vu-aux-ruines'], objets(placeDuHeros(s, 'r1')!.heros).includes(OBJETS.or)]).toEqual([{ 'vu-aux-ruines': true }, undefined, true]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('la bande du siège 1 fouille chez elle le site de son lieu : refusée au retour tant qu’elle y est, elle rend le site fouillé et son butin (MyEdO/game#5325)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.piste, surPiste: true }), JEU);
    let chez: PartieAuGroupe | undefined;
    try {
      o.partie.etat().recruterLeHeros(engage('r1'));
      const bande = poserSous(o, 'Bande d’Anna', ['v1'], RUINES, LIGUE, undefined);
      o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
      o.partie.etat().affecterLaCompagnieAuSiege(bande, 1);
      const lue = lireSave(JSON.stringify(o.partie.envoyerLaBande(bande).partie), null);
      if (typeof lue === 'string') throw new Error(lue);
      chez = rouvrirLaSauvegarde(lue, JEU, () => {});
      const jouer = (type: string, ...args: unknown[]) => expect(envoyerAuSiege(chez!, type, ...args).issue, type).toBe('appliquee');
      const rendre = () => o.partie.rendreLaBande(snapshotSave(chez!.partie.etat(), '2026-12-23T00:00:00.000Z')).refus;
      jouer('entrerAuSite');
      jouer('fouillerLeSite', 'v1', FOUILLES.dePiste);
      draineCascade(() => chez!.partie.etat());
      jouerLesGestesAttendus(chez, [], { choisir: choisirSansJoueur }, () => null);
      expect(rendre()).toEqual({ motif: 'siteDejaOuvert' });
      expect(o.partie.etat().sitesVisites[RUINES], 'rien n’est écrit').toBeUndefined();
      jouer('quitterLeSite');
      expect(rendre()).toBeUndefined();
      expect([o.partie.etat().site, o.partie.etat().sitesVisites[RUINES]]).toEqual([null, { rangee: RANGEES.piste, surPiste: true, closes: [FOUILLES.dePiste] }]);
      expect(bourseDeLaCompagnie(o.partie.etat(), bande)).toEqual(bourseDeLaCompagnie(chez.partie.etat(), bande));
    } finally {
      chez?.partie.fermer();
      o.partie.fermer();
    }
  }, 120_000);

  /** MUTATIONS : les drapeaux du groupe laissés à la compagnie en visite par `drapeauxALaBascule` (`noyau/compagnies.ts`) ;
   *  ceux de la partie non rendus par `avecLaBande` (`noyau/partDesCles.ts`) — rouges. */
  it('la scène de la visite lit les drapeaux des Défricheurs, pas ceux du groupe ; celui qu’elle pose revient aux Défricheurs seuls (#7122)', () => {
    const drapeau = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } }) as const;
    const lire = (flag: string) => ({ kind: 'si', condition: { kind: 'flag', expr: flag }, alors: drapeau(`lu-${flag}`), sinon: drapeau(`pas-lu-${flag}`) }) as const;
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      const { get, set } = garanti(jeuBranche(), c, 'partie branchée');
      runFlow(get, set, drapeau('savoir'), 'drapeau', { heroId: 'd1' });
      expect(o.partie.jouerLeFlowDeScene({ flow: drapeau('du-groupe') }).issue).toBe('appliquee');
      const duGroupe = o.partie.etat().flags;
      resoudreLeTour(o);
      const { derivee } = enScene(o, () => {
        const scene = garanti(jeuBranche(), c, 'partie dérivée branchée');
        runFlow(scene.get, scene.set, { kind: 'sequence', etapes: [lire('savoir'), lire('du-groupe')] }, 'scène');
      });
      rendreLaRencontreJouee(o, derivee);
      const s = o.partie.etat();
      expect(compagnieParId(s, c)!.flags, 'les Défricheurs').toEqual({ savoir: true, 'lu-savoir': true, 'pas-lu-du-groupe': true });
      expect(s.flags, 'le groupe, inchangé').toEqual(duGroupe);
      expect([c, undefined].map((id) => evalCondition({ kind: 'flag', expr: 'lu-savoir' }, conditionCtxDe(s, id), s.catalogue))).toEqual([true, false]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('r1 mort en scène : sa mort au journal, puis l’affaire suivante des Défricheurs se tire aux dés du monde', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuAccompagne({ ...REGLAGE, rencontres: 'resumees' }));
    try {
      const c = defricheurs(o);
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, undefined);
      expect(envoyerAuSiege(o, 'ordonner', l, { verbe: 'tenir' }).issue).toBe('appliquee');
      resoudreLeTour(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres.map((r) => 'visite' in r && r.visite), 'la visite attend').toEqual([c]);
      expect(leFait(o, 'issue'), 'la rencontre avec la ligue pas encore révélée').toEqual([]);
      const { derivee } = enScene(o, () => null, jeuAccompagne({ ...REGLAGE, rencontres: 'resumees' }));
      const rapport = rapportDeLaRencontre(derivee.partie.etat());
      derivee.partie.fermer();
      const tue = { ...rapport, party: rapport.party.map((h) => (h.id === 'r1' ? { ...h, dead: true } : h)) };
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(tue)).issue).toBe('appliquee');
      draineLeTour(o);
      expect(leFait(o, 'mort').map(({ fait }) => fait.genre === 'mort' && [fait.compagnie.id, fait.heros.id]), 'r1 mort chez les Défricheurs').toEqual([[c, 'r1']]);
      const [issue] = leFait(o, 'issue');
      expect(issue?.fait, 'sans détaché vivant, la rencontre des ruines se résume').toMatchObject({ cause: { entite: { kind: 'regle', id: 'escarmouche-hors-scene' } } });
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('r1, engagé à gages, parti pendant la visite, impayé : le rapport se rend sans lui, il quitte sa compagnie au monde ; un inconnu, un membre en double ou un absent sans gages se refuse (LDB 75 l.5)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, () => null);
      const rapport = rapportDeLaRencontre(derivee.partie.etat());
      derivee.partie.fermer();
      const [d1, r1] = rapport.party;
      expect([d1.id, r1.id]).toEqual(['d1', 'r1']);
      for (const party of [[d1, { ...r1, id: 'inconnu' }], [d1, d1], [r1]]) {
        expect(o.partie.rendreLaRencontre({ ...rapport, party }).refus).toEqual({ motif: 'autresMembres' });
      }
      expect(effectifDeLaCompagnie(o.partie.etat(), c).map((h) => h.id), 'un refus n’écrit rien').toEqual(['d1', 'r1']);
      expect(o.partie.rendreLaRencontre({ ...rapport, party: [d1] }).issue).toBe('appliquee');
      expect(effectifDeLaCompagnie(o.partie.etat(), c).map((h) => h.id)).toEqual(['d1']);
      expect(placeDuHeros(o.partie.etat(), 'r1')).toBeUndefined();
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'la visite rendue').toEqual([]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('sans détaché, l’expédition se tire aux dés du monde comme aujourd’hui : la visite à l’arrivée, la rencontre résumée (témoin S2)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuAccompagne({ ...REGLAGE, rencontres: 'resumees' }));
    try {
      const c = defricheurs(o, false);
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, undefined);
      expect(envoyerAuSiege(o, 'ordonner', l, { verbe: 'tenir' }).issue).toBe('appliquee');
      resoudreLeTour(o);
      const s = o.partie.etat();
      expect(s.sitesVisites[RUINES], 'la visite hors scène').toEqual({ rangee: RANGEES.profanee, surPiste: false, closes: [FOUILLES.sansTest] });
      expect(objets(effectifDeLaCompagnie(s, c)[0]), 'le butin chez d1').toEqual(expect.arrayContaining([OBJETS.or, OBJETS.stele, OBJETS.plaque]));
      expect(leFait(o, 'issue').map(({ fait }) => fait.genre === 'issue' && fait.cause?.entite), 'la rencontre résumée').toEqual([{ kind: 'regle', id: 'escarmouche-hors-scene' }]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('au monde, r1 détaché est tenu par son siège : ses jets surfacent, son siège est le sien ; d1 reste silencieux, au siège du monde ; en scène de même', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      const tenue = (s: Jeu) => ['r1', 'd1'].map((id) => ({ id, surface: jetSurfaced(s, placeDuHeros(s, id)!.heros), siege: siegeDe(s, id) }));
      expect(tenue(o.partie.etat()), 'solo').toEqual([{ id: 'r1', surface: true, siege: 0 }, { id: 'd1', surface: false, siege: 0 }]);
      o.partie.etat().poserLeReseau({ ...o.partie.etat().net, mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Anna' }, ownership: { ...o.partie.etat().net.ownership, r1: 1 } });
      expect(tenue(o.partie.etat()), 'coop : r1 au siège 1').toEqual([{ id: 'r1', surface: true, siege: 1 }, { id: 'd1', surface: false, siege: 0 }]);
      o.partie.etat().poserLeReseau({ ...o.partie.etat().net, mode: 'local', seatNames: {}, ownership: { ...o.partie.etat().net.ownership, r1: 0 } });
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        expect(tenue(d.partie.etat()), 'en scène').toEqual([{ id: 'r1', surface: true, siege: 0 }, { id: 'd1', surface: false, siege: 0 }]);
        return null;
      });
      derivee.partie.fermer();
      expect(compagnieParId(o.partie.etat(), c)?.position?.lieu).toBe(RUINES);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('le détaché ne quitte son employeur que vers son origine : une compagnie tierce au même lieu est refusée par la tenue de l’employeur', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      defricheurs(o);
      o.partie.etat().creerLaCompagnie('Tiers');
      const s = o.partie.etat();
      const tiers = s.compagnies.find((x) => x.label === 'Tiers')!;
      expect([tiers.pilotage, tiers.position?.lieu], 'prémisse : un tiers non piloté au comptoir').toEqual([undefined, COMPTOIR]);
      expect([tiers.id, s.compagnieDuGroupe].map((vers) => intentAllowedFor(s, s.net.mySeat, 'changerDeCompagnie', ['r1', vers, {}])), 'vers le tiers, non ; vers l’origine, oui').toEqual([false, true]);
      expect(envoyerAuSiege(o, 'changerDeCompagnie', 'r1', tiers.id, {}).issue).toBe('refusee');
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('une visite et un croisement en chemin au même pas : la visite attend à la minute de l’arrivée, puis le croisement se révèle ; les deux se jouent', () => {
    const [P1, P2] = ['p1', 'p2'].map((id) => lieuDeTest(`expedition-${id}`));
    const base = carteAuSite({ rangee: RANGEES.profanee });
    const carte: WorldMap = {
      ...base,
      places: [...base.places, ...[P1, P2].map((id, i) => ({ id, label: id, pos: { x: i * 20, y: 20 }, scene: { id: `scene-${id}` } }))],
      routes: [...base.routes, { id: 'route-p', a: { id: P1 }, b: { id: P2 }, km: 8, modes: ['pied'], ambush: COMBAT_DE_ROUTE }],
    };
    const o = lancer(carte, JEU);
    try {
      const c = defricheurs(o);
      const x = poserSous(o, 'X', ['x1'], P1, GUILDE, undefined);
      const y = poserSous(o, 'Y', ['y1'], P2, LIGUE, undefined);
      expect(envoyerAuSiege(o, 'ordonner', x, { verbe: 'deplacer', route: 'route-p', vers: { lieu: P2 }, mode: 'pied' }).issue).toBe('appliquee');
      expect(envoyerAuSiege(o, 'ordonner', y, { verbe: 'deplacer', route: 'route-p', vers: { lieu: P1 }, mode: 'pied' }).issue).toBe('appliquee');
      resoudreLeTour(o);
      const affaires = () => o.partie.etat().tourDeCampagne!.rencontres.map((r) => ('visite' in r ? 'visite' : 'route' in r ? r.route : 'lieu'));
      expect([affaires(), o.partie.etat().gameTime], 'la visite attend, à la minute de l’arrivée').toEqual([['visite'], arriveeDe(o, c)]);
      const { derivee } = enScene(o, () => null);
      rendreLaRencontreJouee(o, derivee);
      expect(affaires(), 'le croisement révélé après la visite').toEqual(['route-p']);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'impasse'))).issue).toBe('appliquee');
      draineLeTour(o);
      expect([affaires(), o.partie.etat().sitesVisites[RUINES]?.rangee, leFait(o, 'issue').length], 'les deux jouées').toEqual([[], RANGEES.profanee, 1]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('une visite et une rencontre de lieu au même site, au même tour, tirent des dés distincts', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      defricheurs(o);
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, undefined);
      expect(envoyerAuSiege(o, 'ordonner', l, { verbe: 'tenir' }).issue).toBe('appliquee');
      resoudreLeTour(o);
      const tirage = () => partieDeLaRencontre(snapshotSave(o.partie.etat(), '2026-12-16T00:00:00.000Z')).tirage;
      const deLaVisite = tirage();
      const { derivee } = enScene(o, () => null);
      rendreLaRencontreJouee(o, derivee);
      expect(o.partie.etat().tourDeCampagne!.rencontres.map((r) => 'lieu' in r && !('visite' in r) && r.lieu), 'la rencontre des ruines attend').toEqual([{ lieu: RUINES }]);
      expect(tirage(), 'deux tirages').not.toBe(deLaVisite);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('une visite aux dés du monde et la visite tenue par le siège au même site inconnu : la première se joue d’office et tire la rangée, le pas s’arrête sur celle du siège ; rendue, une seule table tirée, la rangée inchangée (MyEdO/game#7138 ; MyEdO/game#7201)', () => {
    const o = lancer(carteAuSite({}), JEU);
    try {
      const c = defricheurs(o);
      const w = poserSous(o, 'Arpenteurs', ['d2'], COMPTOIR, GUILDE, 'explorateurs');
      const z = poserSous(o, 'Fouisseurs', ['d3'], COMPTOIR, GUILDE, 'explorateurs');
      resoudreLeTour(o);
      const visitees = () => [c, w, z].map((x) => compagnieParId(o.partie.etat(), x)?.pilotage?.expedition?.visitee);
      const rangee = o.partie.etat().sitesVisites[RUINES]?.rangee;
      expect([o.partie.etat().tourDeCampagne!.rencontres.map((r) => 'visite' in r && r.visite), visitees(), rangee !== undefined], 'le pas arrêté sur la visite du siège, celle aux dés du monde jouée d’office, sa rangée tirée')
        .toEqual([[c], [undefined, true, true], true]);
      const { derivee } = enScene(o, () => null);
      rendreLaRencontreJouee(o, derivee);
      draineLeTour(o);
      const s = o.partie.etat();
      expect([s.tourDeCampagne!.rencontres, visitees(), leFait(o, 'fouille').map(({ fait }) => fait.genre === 'fouille' && fait.rangee.id), s.sitesVisites[RUINES]?.rangee], 'rendue, la visite du siège jouée sur la rangée déjà tirée ; une seule table tirée')
        .toEqual([[], [true, true, true], [rangee, rangee], rangee]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('le combat du maître d’un site gardé se lance dans la partie dérivée ; sa victoire jouée lève la défense devant r1', () => {
    const sceneDesRuines = buildScene({
      id: `scene-${RUINES}`, label: RUINES, size: [10, 10], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [8, 8] },
      encounters: [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }, { id: 'maitre', enemies: [{ creature: { id: BETE_DE_FIXTURE }, pos: { x: 3, y: 2 } }] }],
    });
    const o = lancer(carteAuSite({ rangee: RANGEES.ensevelie }), JEU, {}, { scenes: [sceneDesRuines] });
    try {
      defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        expect(envoyerAuSiege(d, 'entrerAuSite').issue).toBe('appliquee');
        expect(refusDeFouillerLeSite(d.partie.etat(), 'r1', FOUILLES.aTest), 'la défense garde le site').toEqual({ motif: 'defensesAFranchir' });
        const victoire = siteEnVue(d.partie.etat())?.victoire;
        expect(victoire, 'la suite de la victoire sur le maître').toBeDefined();
        d.partie.etat().lancerLeCombat('maitre', victoire);
        expect(d.partie.etat().battle?.over, 'le combat lancé, en cours').toBeNull();
        const { issue } = jouerLeCombat(d, [], { choisir: choisirSansJoueur });
        draineCascade(() => d.partie.etat());
        const e = d.partie.etat();
        expect([issue, e.battle, e.site?.voieLibre, refusDeFouillerLeSite(e, 'r1', FOUILLES.aTest)], 'victoire jouée : la défense levée').toEqual(['victoire', null, true, null]);
        return null;
      });
      derivee.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  /** La scène des ruines, où un adversaire tient sa place, et la rencontre d'une compagnie. */
  const ruinesATenir = () => buildScene({
    id: `scene-${RUINES}`, label: RUINES, size: [12, 12], terrain: 'herbe', heroStart: [2, 10], ambientLight: 'jour', entryPoints: { adverse: [9, 2] },
    encounters: [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }],
  });
  /** Engage la garde de `fouille` et mène le combat à son issue, les résultats `recus` des gestes d'avant à l'horloge. */
  const combattre = (d: PartieOuverte, fouille: string, recus: readonly ResultatDeLAppel[]) => {
    const resultat = envoyerAuSiege(d, 'affronterLaGarde', fouille);
    expect(resultat.issue, 'le combat engagé').toBe('appliquee');
    const engages = d.partie.etat().battle!.combatants.map((x) => x.camp).sort();
    const { issue } = jouerLeCombat(d, [d.lancement, ...recus, resultat], { choisir: choisirSansJoueur });
    draineCascade(() => d.partie.etat());
    return { issue, engages };
  };

  /** La graine où la compagnie vainc la garde du site : mesurée, la première de 1 à 14. */
  const GRAINE_DE_LA_GARDE = 2;
  it('la garde du site se combat, la compagnie entière dans le camp du groupe : vaincue, la voie est libre à la scène du lieu (MyEdO/game#7442)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.ensevelie }), JEU, {}, { scenes: [ruinesATenir()], graine: GRAINE_DE_LA_GARDE });
    try {
      defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        const entree = envoyerAuSiege(d, 'entrerAuSite');
        expect(entree.issue).toBe('appliquee');
        const garde = siteEnVue(d.partie.etat())!.fouilles.find((f) => f.activite === FOUILLES.defense)!;
        expect(garde.combat, 'les deux membres debout contre la garde (MyEdO/game#7560)').toEqual({ engages: 2, adversaires: [{ creature: BETE_DE_FIXTURE, nom: 'Bête de fixture', nombre: 2 }], avis: 'largement', geste: { verbe: 'affronterLaGarde', args: [FOUILLES.defense] }, refus: null });
        const semaineApres = { ...d.partie.etat(), gameTime: d.partie.etat().gameTime + joursParSemaine(d.partie.etat().catalogue) * MINUTES_PER_DAY };
        expect(siteEnVue(semaineApres)!.fouilles.find((f) => f.activite === FOUILLES.defense)!.combat?.refus, 'la semaine passée (MyEdO/game#7024)').toEqual({ motif: 'semaineDeVisitePassee' });
        expect(d.partie.etat().party.map((h) => h.id).sort(), 'le membre et le détaché').toEqual(['d1', 'r1']);
        const { issue, engages } = combattre(d, FOUILLES.defense, [entree]);
        expect([issue, engages]).toEqual(['victoire', ['ennemis', 'ennemis', 'groupe', 'groupe']]);
        const e = d.partie.etat();
        expect([e.battle, e.scene?.id, e.site?.voieLibre, refusDeFouillerLeSite(e, 'r1', FOUILLES.aTest)]).toEqual([null, `scene-${RUINES}`, true, null]);
        envoyerAuSiege(d, 'affronterLaGarde', FOUILLES.defense);
        expect([d.partie.etat().refus?.raison, d.partie.etat().battle], 'plus personne à combattre').toEqual([{ motif: 'sansGarde' }, null]);
        for (const verbe of ['quitterLeSite', 'entrerAuSite']) expect(envoyerAuSiege(d, verbe).issue).toBe('appliquee');
        const retour = d.partie.etat();
        expect([retour.sitesVisites[RUINES].vaincues, retour.site?.voieLibre, refusDeFouillerLeSite(retour, 'r1', FOUILLES.aTest), siteEnVue(retour)!.fouilles.some((f) => f.activite === FOUILLES.defense)], 'à la visite suivante, les vaincus manquent (MyEdO/game#7672)').toEqual([[FOUILLES.defense], undefined, null, false]);
        return null;
      });
      derivee.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('sous la fouille d’après bataille, la visite que le siège tient se joue d’office : une seule issue, une visite par camp, le tour repris (MyEdO/game#5274 ; MyEdO/game#7875)', () => {
    const jeu = jeuAccompagne({ ...REGLAGE, fouille: { vainqueur: 10 } });
    const o = lancer(carteAuSite({ rangee: RANGEES.ensevelie }), jeu, {}, { scenes: [ruinesATenir()], graine: GRAINE_DE_LA_GARDE });
    try {
      const c = defricheurs(o);
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: c }, vers: { lieu: { id: RUINES } } } as GameOp);
      const l = poserSous(o, 'Ligue', ['l1'], RUINES, LIGUE, 'explorateurs');
      resoudreLeTour(o);
      const { numero, rencontres: [r] } = o.partie.etat().tourDeCampagne!;
      const rapport = rapportDeLaRencontre(o.partie.etat(), 'camps' in r && r.camps[0].includes(c) ? 'victoire' : 'defaite');
      expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, journal: [] })).issue).toBe('appliquee');
      const s = o.partie.etat();
      expect(leFait(o, 'fouille').map(({ fait }) => fait.genre === 'fouille' && fait.compagnie.id), 'la visite du vainqueur, puis celle du vaincu').toEqual([c, l]);
      expect([leFait(o, 'issue').length, s.tourDeCampagne!.rencontres, s.tourDeCampagne!.numero]).toEqual([1, [], numero + 1]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('la garde se combat sur la scène du lieu, même quand le groupe n’y est pas entré (MyEdO/game#7442)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.ensevelie }), JEU, {}, { scenes: [ruinesATenir()], graine: GRAINE_DE_LA_GARDE });
    try {
      defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        const entree = envoyerAuSiege(d, 'entrerAuSite');
        d.partie.etat().quitterLaScene(`scene-${COMPTOIR}`);
        expect(d.partie.etat().scene?.id).toBe(`scene-${COMPTOIR}`);
        expect(combattre(d, FOUILLES.defense, [entree]).issue).toBe('victoire');
        const e = d.partie.etat();
        expect([e.scene?.id, e.site?.voieLibre, e.site?.lieu]).toEqual([`scene-${RUINES}`, true, RUINES]);
        return null;
      });
      derivee.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('battu par la garde, le groupe revient à la scène du lieu, la garde toujours devant lui (MyEdO/game#7442)', () => {
    betes = 30;
    const o = lancer(carteAuSite({ rangee: RANGEES.ensevelie }), JEU, {}, { scenes: [ruinesATenir()] });
    try {
      defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        const entree = envoyerAuSiege(d, 'entrerAuSite');
        expect(combattre(d, FOUILLES.defense, [entree]).issue).toBe('defaite');
        const e = d.partie.etat();
        expect([e.battle, e.scene?.id, e.site?.voieLibre, e.site?.lieu]).toEqual([null, `scene-${RUINES}`, undefined, RUINES]);
        expect(siteEnVue(e)!.fouilles[0].activite, 'la garde tient encore le site').toBe(FOUILLES.defense);
        return null;
      });
      derivee.partie.fermer();
    } finally {
      betes = 2;
      o.partie.fermer();
    }
  }, 120_000);

  it('les poursuivants vaincus au combat ne poursuivent plus : le groupe peut quitter le site (MyEdO/game#7442)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU, {}, { scenes: [ruinesATenir()] });
    try {
      defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        const recus = [envoyerAuSiege(d, 'entrerAuSite'), envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.sansTest)];
        draineCascade(() => d.partie.etat());
        expect(poursuitesEnVue(d.partie.etat()).map((p) => [p.activite, p.combat?.refus])).toEqual([[FOUILLES.poursuite, null]]);
        expect(combattre(d, FOUILLES.poursuite, recus).issue).toBe('victoire');
        const e = d.partie.etat();
        expect([poursuitesEnVue(e), siteDuLieuEnVue(e)?.refus]).toEqual([[], null]);
        return null;
      });
      derivee.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it.each([['fuite', []], ['defaite', [FOUILLES.poursuite]]] as const)('%s au combat des poursuivants : ce qui poursuit encore le groupe (MyEdO/game#7976)', (over, restent) => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU, {}, { scenes: [ruinesATenir()] });
    try {
      defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        envoyerAuSiege(d, 'entrerAuSite');
        envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.sansTest);
        draineCascade(() => d.partie.etat());
        envoyerAuSiege(d, 'affronterLaGarde', FOUILLES.poursuite);
        const battle = d.partie.etat().battle!;
        garanti(jeuBranche(), 'jeu', 'partie branchée').set({ battle: { ...battle, over: { groupe: over } }, ...refermer('pendingCascade') });
        envoyerAuSiege(d, 'fenetreFermer', over);
        expect(poursuitesEnVue(d.partie.etat()).map((p) => p.activite)).toEqual(restent);
        return null;
      });
      derivee.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('des morts ne sont plus poursuivis : le site se quitte (MyEdO/game#7442)', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU, {}, { scenes: [ruinesATenir()] });
    try {
      defricheurs(o);
      resoudreLeTour(o);
      const { derivee } = enScene(o, (d) => {
        envoyerAuSiege(d, 'entrerAuSite');
        envoyerAuSiege(d, 'fouillerLeSite', 'r1', FOUILLES.sansTest);
        draineCascade(() => d.partie.etat());
        const e = d.partie.etat();
        expect(siteDuLieuEnVue(e)?.refus, 'poursuivi, le groupe ne part pas').not.toBeNull();
        const morts = { ...e, party: e.party.map((h) => ({ ...h, dead: true })) };
        expect([poursuitesEnVue(morts), siteDuLieuEnVue(morts)?.refus]).toEqual([[], null]);
        return null;
      });
      derivee.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  }, 120_000);
});

describe('le prédicat de l’affaire (MyEdO/game#7015)', () => {
  type Table = 'solo' | 'present' | 'absent' | 'distant';
  /** L'issue de l'affaire `affaire` posée en tête de la file de `s` : refusée à distance, aux dés du monde, ou en scène. */
  const issueDe = (s: Jeu, affaire: RencontreDuTour) => {
    const x = { ...s, tourDeCampagne: { ...s.tourDeCampagne!, rencontres: [affaire] } } as Jeu;
    return refusDeLaRencontreDistante(x) ? 'distant' : rencontreAuxDesDuMonde(x) ? 'des' : 'scene';
  };
  /** L'issue de la rencontre et de la visite des Défricheurs, avec ou sans `r1` détaché, à la table `table`, face à Anna, une
   *  compagnie non pilotée tenue en coop par le siège 1, comme r1. */
  function issues(table: Table, detache: boolean): [string, string] {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o, detache);
      const anna = poserSous(o, 'Anna', ['a1'], COMPTOIR, LIGUE, undefined);
      if (table !== 'solo') {
        o.partie.etat().poserLeReseau({
          ...initialNet(), mode: 'hote', roomCode: table === 'distant' ? 'ABC234' : null, seatNames: { 0: 'Hôte', 1: 'Anna' },
          presence: { 1: table === 'absent' ? 'absent' : 'present' }, ownership: detache ? { r1: 1 } : {},
        });
        o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      }
      const s = o.partie.etat();
      return [issueDe(s, { lieu: { lieu: COMPTOIR }, camps: [[c], [anna]], fait: 0 }), issueDe(s, { visite: c, lieu: { lieu: COMPTOIR }, minute: s.gameTime, fait: 0 })];
    } finally {
      o.partie.fermer();
    }
  }
  const ATTENDU: Record<Table, Record<'avec' | 'sans', [string, string]>> = {
    solo: { avec: ['scene', 'scene'], sans: ['des', 'des'] },
    present: { avec: ['scene', 'scene'], sans: ['scene', 'des'] },
    absent: { avec: ['scene', 'scene'], sans: ['des', 'des'] },
    distant: { avec: ['distant', 'distant'], sans: ['distant', 'des'] },
  };
  it('le détaché d’une origine hors du groupe, tenue par un siège absent, se tire aux dés du monde', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      const origine = o.partie.etat().compagnieDuGroupe;
      const releve = poserSous(o, 'Relève', ['v1'], COMPTOIR, GUILDE, undefined);
      o.partie.etat().ouvrirLeLieu();
      o.partie.etat().fenetreChoisir('ecranDuLieu', 'jouer', releve);
      o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: null, seatNames: { 0: 'Hôte', 1: 'Anna' }, presence: { 1: 'absent' }, ownership: { r1: 1 } });
      o.partie.etat().affecterLaCompagnieAuSiege(origine, 1);
      const s = o.partie.etat();
      expect([s.compagnieDuGroupe, issueDe(s, { visite: c, lieu: { lieu: COMPTOIR }, minute: s.gameTime, fait: 0 })], 'la Relève jouée ; l’origine de r1 au siège absent').toEqual([releve, 'des']);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);

  it.each((['solo', 'present', 'absent', 'distant'] as const).flatMap((table) => (['avec', 'sans'] as const).map((d) => [table, d] as const)))(
    'table %s, %s détaché : [rencontre, visite]',
    (table, d) => {
      expect(issues(table, d === 'avec')).toEqual(ATTENDU[table][d]);
    },
    60_000,
  );
});
