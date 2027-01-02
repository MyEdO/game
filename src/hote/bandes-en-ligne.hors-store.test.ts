/**
 * PLUSIEURS BANDES DE JOUEURS EN LIGNE, JOUÉES PAR L'HÔTE (MyEdO/game#5325, MyEdO/game#6355) : une session coop, une bande par
 * participant, et une compagnie de l'IA. La bande de l'hôte est au groupe, chaque autre est tenue par le participant de son
 * siège, qui joue par les intentions de sa session. Drapeaux, minuteries, fins et départ de chacune ; la save les garde.
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`).
 */
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from './partie';
import { composerLeJeu } from './catalogue';
import { jouerLeCombat } from './combat';
import { partieDeLaBande } from './bandesEnLigne';
import { combattantEnVue } from '../noyau/visionDuGroupe';
import { duCampDuGroupe } from '../noyau/visionState';
import { ouvrirLaPartieJoueur } from './joueurDeCampagne';
import type { PartieDeCampagne } from './partieDeCampagne';
import { ouvrirLaRencontre } from './tour';
import { dawnMinute, dayIndex, MINUTES_PER_DAY, semainesCompletes } from '../engine/clock';
import { bourseBrass } from '../engine/bourse';
import { tenantDe } from '../engine/factions';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { initialNet, type Jeu } from '../noyau/etat';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { engage } from '../noyau/creation/engagement.testkit';
import { garanti } from '../lib/garanti';
import { jeuBranche } from '../noyau/branchement';
import { runFlow, relireLesConditionsDEtat } from '../noyau/effets/effets';
import { avanceEtapeCascade, draineCascade, jeteursDe } from '../noyau/cascade.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import type { Combatant } from '../engine/types';
import { imposerLesD100, lesDesA } from '../noyau/battleRng.testkit';
import { runDailyUpkeep } from '../noyau/upkeep';
import { jouerLaCompagnie } from '../noyau/compositionDuGroupe';
import { preferenceDef } from '../noyau/preferences';
import { jouerLesGestesAttendus } from './rencontre';
import { compagnieParId, effectifDeLaCompagnie, herosPlaces, membreParId } from '../noyau/compagnies';
import { ecrireActeur } from '../noyau/monde/combatants';
import { bandesDesJoueurs, fermerLeSiege, siegeDe } from '../noyau/sieges';
import { lireSave, snapshotSave } from '../noyau/persistance/save';
import { type SaveGame } from '../noyau/persistance/formeDeLaSave';
import { sceneAuteurDuRegistre } from '../noyau/monde/registreDesScenes';
import { PLAGE_D_IDS } from '../noyau/idsDuMonde';
import { fenetreDeLaBande, partieDeLAffaire, partieDeLaBande as partieDeLaBandeDuMonde } from '../noyau/partieDeLaBande';
import { jusquAuBout } from '../lib/jusquAuBout';
import { ordresDuSiege, siegesEnAttente } from '../noyau/tourDeCampagne/sieges';
import { rapportDeLaRencontre, refusDeLaRencontreDistante } from '../noyau/tourDeCampagne/rencontre';
import { A, B, C, D, E, ENTREES, REGLAGE, carte, faitsDuTour, jouerLesOps, sceneDu } from '../noyau/tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour } from '../tourAuSiege.testkit';
import { testOuvert } from '../noyau/testDeScene.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import {
  aLaBande,
  campagne,
  chezElle,
  chronique,
  corps,
  drapeaux,
  duMonde,
  effet,
  engages,
  fermer,
  geste,
  JEU_A_RESERVE,
  lever,
  monde,
  objectif,
  ouvrirLaSession,
  poser,
  poserLeBanc,
  QUAND,
  recap,
  relire,
  rendreEtFinirLeTour,
  renvoyee,
  resoudre,
  session,
  sessionDeTrois,
  TENIR,
  tenirAuSiege,
  tenue,
  tourDeTenue,
  tuer,
} from '../bandesEnLigne.testkit';

poserLeBanc();

const CAMPAGNE = { contenu: JEU_A_RESERVE, recharger: (x) => rouvrirLaSauvegarde(x, JEU_A_RESERVE, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
/** Les nuits de cauchemar que l'entretien ouvre, un id par nuit (`nuits`), et l'horloge qui les fait venir (`jusquA`). */
function veilleur() {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  const nuits: string[] = [];
  /** Passe à la minute `gameTime` par l'entretien, relève chaque nuit due, remise ou ouverte à l'écran, et joue ses fenêtres. */
  const jusquA = (gameTime: number) => {
    get().avancerLHorloge(gameTime - get().gameTime);
    runDailyUpkeep(get, set, { onDeferTest: (x) => { if (x.kind === 'cauchemar') nuits.push(x.heroId); }, onContagion: () => {}, onCamp: () => {} });
    const { pendingCascade, suspendedCascades } = get();
    for (const etape of [pendingCascade, ...suspendedCascades].flatMap((c) => c?.participants ?? [])) {
      if (etape.kind === 'cauchemar') nuits.push(...(etape.participants ?? []).map((r) => r.id));
    }
    draineCascade(get);
  };
  return { nuits, jusquA };
}
/** Donne des cauchemars à tout membre de toute bande. */
function troublerLesNuits(): void {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  set({
    party: get().party.map((h) => ({ ...h, nightmares: true })),
    compagnies: get().compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true } })) })),
  });
}
const leCroisement = (o: PartieAuGroupe) => faitsDuTour(o).filter((f) => f.genre === 'croisement').length;

describe('les bandes d’une session', () => {
  it('une par participant qui tient une compagnie : seule celle de l’hôte avant l’attribution, puis celle du siège 1, qu’il quitte ou non la table', () => {
    const { o, bande, groupe } = campagne(E);
      expect(bandesDesJoueurs(o.partie.etat())).toEqual([{ participant: 0, siege: 0, compagnie: groupe }]);
    ouvrirLaSession(o, 'Marc', 'Anna');
    expect(bandesDesJoueurs(o.partie.etat())).toEqual([{ participant: 0, siege: 0, compagnie: groupe }]);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    expect(bandesDesJoueurs(o.partie.etat())).toEqual([{ participant: 0, siege: 0, compagnie: groupe }, { participant: 1, siege: 1, compagnie: bande }]);
    o.partie.etat().poserLeReseau(initialNet());
    expect(bandesDesJoueurs(o.partie.etat()), 'sans siège, elle reste à son participant, jouée au siège du monde').toEqual([{ participant: 0, siege: 0, compagnie: groupe }, { participant: 1, siege: 0, compagnie: bande }]);
  });

  it('chaque siège n’ordonne que la sienne, et le tour attend le dernier', () => {
    const { o, bande, groupe, anna } = session();
    tenirAuSiege(o, 0);
    expect(geste(o, 'resoudreLeTour')).toMatchObject({ motif: 'ordresAttendus', sieges: ['Anna'] });
    expect([anna.envoyer('ordonner', groupe, TENIR), ordresDuSiege(o.partie.etat(), 1).map((x) => x.compagnie)]).toEqual(['refusee', [bande]]);
    expect(anna.envoyer('ordonner', bande, TENIR)).toBeNull();
    expect(siegesEnAttente(o.partie.etat())).toEqual([]);
    const { numero } = o.partie.etat().tourDeCampagne!;
    resoudre(o);
    expect([o.partie.etat().tourDeCampagne!.numero, anna.etat().tourDeCampagne!.numero, o.partie.etat().compagnieDuGroupe]).toEqual([numero + 1, numero + 1, groupe]);
  });

  it('une compagnie créée est au participant de la bande du groupe ; rendue au siège du monde, elle est à l’hôte', () => {
    const { o, bande } = session();
    expect(geste(o, 'affecterLaCompagnieAuSiege', bande, null)).toBeNull();
    expect([compagnieParId(o.partie.etat(), bande)!.participant, bandesDesJoueurs(o.partie.etat())]).toMatchObject([undefined, [{ participant: 0 }]]);
  });
});

describe('l’objectif secret d’une bande (MyEdO/game#5278)', () => {
  it('ne part que chez elle, son solde compris ; sa révélation atteint une bande qui ne la voit pas', () => {
    const TITRE = 'Voler le sceau de fixture';
    const { o, bande, carl } = sessionDeTrois(E, { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, vue: 'voisins' } } as never);
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const chez = (compagnie: string) => (JSON.parse(JSON.stringify(partieDeLaBandeDuMonde(o.partie.etat(), compagnie, 1))) as SaveGame).data;
    const pose = { type: 'setObjective', id: 'sceau', titre: TITRE, desc: TITRE, secret: true, when: { kind: 'flag', expr: 'sceau-vole' } } as Effect;
    effet(pose, 'anna');
    expect(chez(bande).objectives).toMatchObject([{ id: 'sceau', secret: true, porteur: { heros: 'anna' } }]);
    expect(JSON.stringify(chez(carl))).not.toContain(TITRE);
    poser('sceau-vole', 'anna');
    expect(chez(bande).objectifsSoldes.map((x) => x.id)).toEqual(['sceau']);
    expect([JSON.stringify(chez(carl)).includes(TITRE), JSON.stringify(o.partie.etat().journal).includes(TITRE)]).toEqual([false, false]);
    effet({ type: 'revelerLesObjectifs' }, 'anna');
    const revele = { genre: 'objectif-revele', objectif: { nom: TITRE }, porteur: { id: 'anna' } };
    expect([bande, carl].map((c) => chez(c).faitsDuTour.map((f) => f.fait).filter((f) => f.genre === 'objectif-revele'))).toMatchObject([[revele], [revele]]);
  });

  it('révélé dans la partie de sa bande, il se dit au monde à son retour, une fois', () => {
    const { o, bande } = session();
    effet({ type: 'setObjective', id: 'sceau', titre: 'Voler le sceau de fixture', desc: 'Voler le sceau de fixture', secret: true } as Effect, 'anna');
    const { chez } = chezElle(o, bande);
    const reveles = (p: PartieAuGroupe) => p.partie.etat().faitsDuTour.filter((f) => f.fait.genre === 'objectif-revele').length;
    effet({ type: 'revelerLesObjectifs' }, 'anna');
    expect([reveles(chez), reveles(o)]).toEqual([1, 0]);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect(reveles(o)).toBe(1);
    expect(o.partie.etat().objectives.find((x) => x.id === 'sceau')).not.toHaveProperty('secret');
  });
});

describe('l’objectif secret d’une bande anéantie (MyEdO/game#5278)', () => {
  it('se révèle seul : celui d’une bande qui joue encore reste tu', () => {
    const { o, carl } = sessionDeTrois();
    geste(o, 'affecterLaCompagnieAuSiege', carl, 2);
    for (const id of ['anna', 'carl']) effet({ type: 'setObjective', id: `secret-${id}`, titre: id, desc: id, secret: true } as Effect, id);
    tuer(o, 'anna', 'garde');
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    relireLesConditionsDEtat(get, set);
    expect([get().partyWiped, get().objectives.filter((x) => x.secret).map((x) => x.id)]).toEqual([true, ['secret-carl']]);
  });
});

describe('deux bandes hostiles de deux sièges au même lieu (MyEdO/game#7875)', () => {
  const croisement = { orgueil: {}, ambition: {}, interet: {}, devoir: {} };
  const JEU_AU_CHOIX = { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, croisement, vue: 'voisins' } } as const;
  /** Marc et Anna en C, sa bande passée à la guilde, le tour résolu jusqu'à leurs choix. */
  const croisees = () => {
    const s = session(E, [], () => {}, JEU_AU_CHOIX as never);
    if (s.o.partie.etat().lieuOuvert) geste(s.o, 'fenetreFermer', 'ecranDuLieu');
    jouerLesOps(s.o, { op: 'deplacerCompagnie', vers: { lieu: { id: C } } } as never, { op: 'changerDeFaction', compagnie: { id: s.bande }, faction: { id: GUILDE } } as never);
    s.o.partie.etat().ouvrirLeLieu();
    for (const siege of [0, 1]) tenirAuSiege(s.o, siege);
    expect(geste(s.o, 'resoudreLeTour')).toBeNull();
    return s;
  };
  const etapesDe = (c: Jeu['pendingCascade'] | undefined) => (c?.participants ?? []).flatMap((e) => (e.kind === 'croisement' ? [[e.meta!.compagnies![0], e.chosen ?? null]] : []));

  it('chacune ne reçoit que son choix ; celui de Marc reste secret jusqu’à celui d’Anna, et la bataille attend les deux', () => {
    const { o, bande, groupe } = croisees();
    const etat = () => o.partie.etat();
    expect(etapesDe(etat().pendingCascade), 'prémisse').toEqual([[groupe, null], [bande, null]]);
    avanceEtapeCascade(etat, undefined, () => 'attaquer');
    const chezAnna = fenetreDeLaBande(etat(), bande);
    expect([etapesDe(chezAnna.data.pendingCascade), JSON.stringify(chezAnna).includes('"chosen"')]).toEqual([[[bande, null]], false]);
    expect([etat().tourDeCampagne!.rencontres, leCroisement(o)]).toEqual([[], 0]);
    draineLeTour(o, 200, undefined, () => 'laisserPasser');
    expect(etat().tourDeCampagne!.rencontres).toMatchObject([{ camps: expect.arrayContaining([[groupe], [bande]]) }]);
  }, 60_000);

  it('la partie d’Anna ne porte pas la place de la bande de l’IA qu’elle ne voit pas, ni un fait qui la nomme', () => {
    const { o, bande } = session(A, [], () => {}, JEU_AU_CHOIX as never);
    tourDeTenue(o);
    const gardes = o.partie.etat().compagnies.find((c) => c.pilotage)!;
    const { data } = JSON.parse(JSON.stringify(partieDeLaBande(o.partie, { compagnie: bande, participant: 1 }, 'semaine'))) as SaveGame;
    expect([gardes.position?.lieu, data.compagnies!.find((c) => c.id === gardes.id)?.position, JSON.stringify(data.faitsDuTour).includes(`"${gardes.id}"`)]).toEqual([A, null, false]);
  }, 60_000);
});

describe('les drapeaux de chaque bande', () => {
  it('ceux de l’une ne sont pas ceux de l’autre', () => {
    const { o, bande } = session();
    poser('secret');
    poser('indice', 'anna');
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ secret: true }, { indice: true }]);
  });

  it('une bande hérite, à son attribution, des drapeaux déjà posés de la partie', () => {
    const { o, bande } = session(E, [], () => poser('avant-la-session'));
    poser('apres');
    expect(drapeaux(o, bande)).toEqual({ 'avant-la-session': true });
  });

  it('une bande réattribuée à son joueur n’hérite de rien ; celle qui change de joueur hérite de l’ancien', () => {
    const { o, bande, carl } = sessionDeTrois();
    poser('secret-de-Marc');
    expect(geste(o, 'affecterLaCompagnieAuSiege', bande, 1)).toBeNull();
    expect(drapeaux(o, bande)).toEqual({});
    poser('secret-d-Anna', 'anna');
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    expect(drapeaux(o, carl), 'la bande de Carl était à Marc').toEqual({ 'secret-de-Marc': true });
  });
});

describe('la nuit de chaque bande', () => {
  it('entre minuit et l’aube, chaque dormeur d’un siège fait une nuit et une seule, la compagnie du groupe changée entre les deux', () => {
    const { bande } = session();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const { nuits, jusquA } = veilleur();
    const jour = dayIndex(get().gameTime);
    const [minuit, aube] = [120, dawnMinute() + 60].map((m) => (jour + 2) * MINUTES_PER_DAY + m);
    jusquA((jour + 1) * MINUTES_PER_DAY + 12 * 60);
    troublerLesNuits();
    jusquA(minuit);
    expect(nuits, 'prémisse : l’aube n’est pas passée').toEqual([]);
    jouerLaCompagnie(get, set, bande);
    jusquA(aube);
    jusquA(aube + 120);
    expect(nuits.sort(), 'à l’écran de son siège').toEqual(['anna', 'garde']);
    expect([get().lastUpkeepDay, get().derniereAubeDeLaReserve]).toEqual([jour + 2, jour + 2]);
  });

  it('une campagne ouverte après l’aube : une seule nuit à chacun en un jour', () => {
    session();
    const { nuits, jusquA } = veilleur();
    troublerLesNuits();
    const debut = garanti(jeuBranche(), 'jeu', 'partie branchée').get().gameTime;
    expect(debut % MINUTES_PER_DAY, 'prémisse').toBeGreaterThan(dawnMinute());
    for (const heures of [1, 12, 24]) jusquA(debut + heures * 60);
    expect(nuits.sort()).toEqual(['anna', 'garde', 'meneur', 'second']);
  });
});

describe('la rencontre d’une bande', () => {
  it('celle de l’hôte se joue de bout en bout : corps, PX, butin et lieu à sa compagnie, rien à l’autre', () => {
    const { o, bande, groupe } = session(B);
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ lieu: { lieu: B } }]);
    const avant = [corps(o, groupe), corps(o, bande)];
    const derivee = ouvrirLaRencontre(o, JEU_A_RESERVE);
    const d = derivee.partie;
    expect([d.etat().net.mySeat, d.etat().compagnieDuGroupe, d.etat().party.map((h) => siegeDe(d.etat(), h.id))]).toEqual([0, groupe, d.etat().party.map(() => 0)]);
    const { issue } = jouerLeCombat(derivee, [derivee.lancement]);
    aLaBande({ op: 'px', amount: 40 } as GameOp);
    const rapport = rendreEtFinirLeTour(o, derivee, issue);
    const s = o.partie.etat();
    expect(s.tourDeCampagne!.rencontres).toEqual([]);
    const blesses = (party: typeof s.party) => party.map((h) => [h.id, h.wounds.current]);
    expect([s.compagnieDuGroupe, blesses(s.party)], 'le groupe engagé est celui du rapport').toEqual([groupe, blesses(rapport.party)]);
    const apres = corps(o, groupe);
    expect(apres.map((h) => h.id).sort()).toEqual(avant[0].map((h) => h.id).sort());
    expect(apres.map((h) => h.wounds.current), 'ses Blessures').not.toEqual(avant[0].map((h) => h.wounds.current));
    expect(s.party.map((h) => (h.xp ?? 0) - (avant[0].find((x) => x.id === h.id)!.xp ?? 0)), 'ses PX').toEqual(s.party.map(() => 40));
    expect(corps(o, bande), 'rien à l’autre bande').toEqual(avant[1]);
    if (issue === 'victoire') expect(tenantDe(s, { lieu: B })).toEqual({ faction: { id: LIGUE } });
  }, 120_000);

  it('celle d’Anna attend son siège, nommé', () => {
    const { o } = session(C);
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ lieu: { lieu: C } }]);
    expect(refusDeLaRencontreDistante(o.partie.etat())).toEqual({ motif: 'siegeDistant', sieges: ['Anna'] });
    expect(() => ouvrirLaRencontre(o, JEU_A_RESERVE)).toThrow('Anna');
  });
});

/** Marc à l'écran de sa partie au monde `save`, Anna au siège 1. */
function chezMarc(save: SaveGame) {
  const joueur = ouvrirLaPartieJoueur(CAMPAGNE, { depart: B, reprise: save });
  tenue(joueur.o);
  ouvrirLaSession(joueur.o, 'Marc', 'Anna');
  expect(geste(joueur.o, 'affecterLeParticipantAuSiege', 1, 1)).toBeNull();
  return joueur;
}

describe('l’affaire d’Anna contre une compagnie de l’IA, jouée chez elle (MyEdO/game#6359)', () => {
  /** Le tour où l'IA attaque la bande d'Anna, sa bataille en attente chez Marc. */
  const attaquee = () => {
    const { o: avant, bande, groupe } = session(C);
    const marc = chezMarc(snapshotSave(avant.partie.etat(), QUAND));
    for (const siege of [0, 1]) tenirAuSiege(marc.o, siege);
    jusquAuBout(marc.tourSuivant(null));
    draineLeTour(marc.o);
    expect(marc.affaire(null), 'l’hôte ne la joue pas').toEqual({ siege: 1 });
    return { marc, bande, groupe };
  };
  /** La bataille ouverte chez Anna, de la partie que l'hôte lui envoie. */
  const chezAnna = (marc: ReturnType<typeof chezMarc>, bande: string) => {
    const envoyee = JSON.parse(JSON.stringify(partieDeLaBande(marc.o.partie, { compagnie: bande, participant: 1 }, 'affaire'))) as SaveGame;
    for (const sien of ['"meneur"', '"second"']) expect(JSON.stringify(envoyee), sien).not.toContain(sien);
    const anna = ouvrirLaPartieJoueur(CAMPAGNE, { depart: C, reprise: envoyee });
    tenue(anna.o);
    const affaire = anna.affaire(null);
    if (!affaire || 'siege' in affaire || 'sansJoueur' in affaire) throw new Error('la bataille s’ouvre à l’écran d’Anna');
    return tenue(affaire.derivee) && affaire;
  };

  it('elle la joue, le monde en reçoit le rapport : corps à sa bande, groupe de Marc intact, et le tour finit', () => {
    const { marc, bande, groupe } = attaquee();
    const etat = () => marc.o.partie.etat();
    const { numero } = etat().tourDeCampagne!;
    const deMarc = [corps(marc.o, groupe), engages(marc.o)];
    const { derivee, recus } = chezAnna(marc, bande);
    const { issue } = jouerLeCombat(derivee, recus);
    if (issue === 'impasse') throw new Error('le combat finit');
    const siens = corps(derivee, bande).map((h) => [h.id, h.wounds.current]).sort();
    const rendue = renvoyee(derivee);
    expect(lireSave(JSON.stringify(rendue), null, composerLeJeu({ regles: {} })), 'l’hôte la lit').toBeTypeOf('object');
    marc.rendreLAffaire(rendue, issue, null);
    expect(corps(marc.o, bande).map((h) => [h.id, h.wounds.current]).sort()).toEqual(siens);
    expect([corps(marc.o, groupe), engages(marc.o)]).toEqual(deMarc);
    draineCascade(etat);
    expect([marc.affaire(null), etat().tourDeCampagne!.numero]).toEqual([null, numero + 1]);
  }, 120_000);

  it('un adversaire hors de sa vue ne se montre pas chez elle ; sans héros au groupe, tout se montre (MyEdO/game#6357)', () => {
    const { marc, bande } = attaquee();
    const s = chezAnna(marc, bande).derivee.partie.etat();
    const nuit = { ...s, scene: { ...s.scene!, ambientLight: 'tenebres' as const } };
    const [adversaire] = s.battle!.combatants.filter((c) => !duCampDuGroupe(s, c));
    expect([s.party.map((h) => h.id).sort(), combattantEnVue(s, adversaire), combattantEnVue(nuit, adversaire), combattantEnVue({ ...nuit, party: [] }, adversaire)])
      .toEqual([['anna', 'garde'], true, false, true]);
  }, 120_000);

  it('un rapport d’Anna qui touche la bande de Marc, ou rendu deux fois, se refuse sans rien écrire', () => {
    const { marc, bande, groupe } = attaquee();
    const { derivee } = chezAnna(marc, bande);
    const rapport = rapportDeLaRencontre(derivee.partie.etat(), 'defaite');
    const avant = monde(marc.o);
    const meneur = membreParId(marc.o.partie.etat(), 'meneur')!;
    expect([
      avecSesReprises(marc.o, marc.o.partie.rendreLaRencontre({ ...rapport, bande: { ...rapport.bande!, compagnieDuGroupe: groupe } })).refus,
      avecSesReprises(marc.o, marc.o.partie.rendreLaRencontre({ ...rapport, party: [...rapport.party, meneur] })).refus,
      avecSesReprises(marc.o, marc.o.partie.rendreLaRencontre({ ...rapport, compagnies: [...rapport.compagnies, compagnieParId(marc.o.partie.etat(), groupe)!] })).refus,
    ]).toEqual([{ motif: 'autresCompagnies' }, { motif: 'autresMembres' }, { motif: 'autresCompagnies' }]);
    expect({ ...monde(marc.o), refus: null }).toEqual({ ...avant, refus: null });
    const save = renvoyee(derivee);
    marc.rendreLAffaire(save, 'defaite', null);
    expect(() => marc.rendreLAffaire(save, 'defaite', null)).toThrow();
  }, 120_000);

  it('Anna partie pendant sa bataille, le monde la joue à ses dés, et refuse son rendu tardif', () => {
    const { marc, bande } = attaquee();
    const { derivee } = chezAnna(marc, bande);
    const tardive = renvoyee(derivee);
    const etat = () => marc.o.partie.etat();
    etat().poserLeReseau(fermerLeSiege(etat().net, 1));
    const affaire = marc.affaire(null);
    if (!affaire || !('sansJoueur' in affaire)) throw new Error('la bataille se joue aux dés du monde');
    for (let pas = affaire.sansJoueur.next(); !pas.done; pas = affaire.sansJoueur.next());
    draineCascade(etat);
    expect(marc.affaire(null)).toBeNull();
    expect(() => marc.rendreLAffaire(tardive, 'victoire', null)).toThrow();
  }, 120_000);
});

describe('le Test d’un réserviste d’un autre siège (MyEdO/game#6356)', () => {
  /** Le tour où les membres hantés d'Anna doivent un Test, sa fenêtre ouverte au monde de Marc. */
  const auTestDAnna = () => {
    const { o: avant, bande } = session();
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true, fortune: 3 } })) } : c)) }));
    const reprise = snapshotSave(avant.partie.etat(), QUAND);
    const joueur = chezMarc(reprise), { o } = joueur;
    expect(joueur.siegeDeLaFenetre()).toBeNull();
    const etat = () => o.partie.etat();
    const { numero } = etat().tourDeCampagne!;
    const suivre = () => {
      for (let n = 0; n < 40 && etat().pendingCascade && joueur.siegeDeLaFenetre() === null; n++) {
        joueur.sansJoueur(null);
        if (etat().pendingCascade && joueur.siegeDeLaFenetre() === null) jouerLesGestesAttendus(o, [], {}, () => (joueur.siegeDeLaFenetre() === null ? null : true));
      }
    };
    for (let n = 0; n < 4 && joueur.siegeDeLaFenetre() === null; n++) {
      for (const siege of [0, 1]) tenirAuSiege(o, siege);
      jusquAuBout(joueur.tourSuivant(null));
      suivre();
    }
    expect(joueur.siegeDeLaFenetre(), 'le siège d’Anna la tient').toBe(1);
    return { joueur, bande, etat, numero };
  };

  it('sa fenêtre part chez lui, sans rien de la bande de Marc ; il y relance et y ajoute 1 DR au monde, puis le tour reprend', () => {
    const { joueur, bande, etat, numero } = auTestDAnna();
    const save = fenetreDeLaBande(etat(), bande);
    for (const sien of ['"meneur"', '"second"']) expect(JSON.stringify(save), sien).not.toContain(sien);
    const chez = relire(JSON.parse(JSON.stringify(save)) as SaveGame);
    const { pendingCascade } = chez.partie.etat();
    const ids = pendingCascade!.participants.flatMap((e) => e.participants?.map((r) => r.id) ?? [e.actorId]);
    expect([...new Set(ids)].filter((id) => !['anna', 'garde'].includes(id!))).toEqual([]);
    const id = ids[0]!;
    expect(siegeDe(chez.partie.etat(), id), 'il la tient chez lui').toBe(0);
    const rangee = () => etat().pendingCascade!.participants.flatMap((e) => e.participants ?? []).find((r) => r.id === id)!;
    expect(rangee().result, 'prémisse : à lancer').toBeNull();
    imposerLesD100(99, 98);
    joueur.auSiege(1, 'jetLancer', ['cascadeEnBande', id], null);
    const chance = membreParId(etat(), id)!.fortune!;
    joueur.auSiege(1, 'jetRelancer', ['cascadeEnBande', id], null);
    const { sl } = rangee().result!;
    joueur.auSiege(1, 'jetAjouterUnDR', ['cascadeEnBande', id], null);
    expect([membreParId(etat(), id)!.fortune, rangee().result!.sl]).toEqual([chance - 2, sl + 1]);
    joueur.auSiege(1, 'fenetreValider', ['cascade'], null);
    draineCascade(etat);
    expect([etat().pendingCascade, etat().tourDeCampagne!.numero > numero], 'le tour finit').toEqual([null, true]);
  }, 60_000);

  it('sa Chance se dépense par la session du siège 1, relance et +1 DR ; l’hôte ne joue pas à sa place', () => {
    const { o, bande, anna } = session();
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true, fortune: 3 } })) } : c)) }));
    const enTest = () => {
      const p = o.partie.etat().pendingCascade;
      const etape = p?.participants[p.cursor];
      return etape?.participants?.some((r) => ['anna', 'garde'].includes(r.id)) ? etape : undefined;
    };
    for (let n = 0; n < 4 && !enTest(); n++) {
      for (const siege of [0, 1]) tenirAuSiege(o, siege);
      expect(geste(o, 'resoudreLeTour')).toBeNull();
      jouerLesGestesAttendus(o, [], {}, () => (enTest() ? true : null));
    }
    const [{ id }] = garanti(enTest(), 'étape', 'Test de la bande d’Anna').participants!;
    const heros = () => membreParId(o.partie.etat(), id)!;
    const rangee = () => enTest()!.participants!.find((r) => r.id === id)!;
    imposerLesD100(99, 98);
    if (!rangee().result) {
      expect(geste(o, 'jetLancer', 'cascadeEnBande', id), 'l’hôte n’est pas Anna').not.toBeNull();
      expect(anna.envoyer('jetLancer', 'cascadeEnBande', id)).toBeNull();
    }
    const chance = heros().fortune!;
    expect(anna.envoyer('jetRelancer', 'cascadeEnBande', id)).toBeNull();
    expect([heros().fortune, rangee().result?.roll], 'la relance').toEqual([chance - 1, 98]);
    const dr = rangee().result!.sl;
    expect(anna.envoyer('jetAjouterUnDR', 'cascadeEnBande', id)).toBeNull();
    expect([heros().fortune, rangee().result!.sl], 'le +1 DR').toEqual([chance - 2, dr + 1]);
    expect([siegeDe(o.partie.etat(), id), engages(o)]).toEqual([1, ['meneur']]);
  });

  it('« Tout résoudre » la mène au bilan, qu’elle lit chez elle et clôt ; le tour reprend sans que Marc y touche', () => {
    const { joueur, bande, etat } = auTestDAnna();
    // Une fenêtre toute à elle : sans le camp de la bande de Marc, dont la même aube ouvre le Test.
    garanti(jeuBranche(), 'jeu', 'partie branchée').set(({ pendingCascade: c }: Jeu) => ({ pendingCascade: { ...c!, participants: c!.participants.filter((e) => siegeDe(etat(), e.actorId) === 1) } }));
    const coups = [joueur.auSiege(1, 'jetLancer', ['cascade'], null)];
    const { cursor, participants } = etat().pendingCascade!;
    expect([cursor, joueur.siegeDeLaFenetre()], 'au bilan').toEqual([participants.length, 1]);
    const chez = relire(fenetreDeLaBande(etat(), bande)).partie.etat().pendingCascade!;
    expect([chez.cursor, chez.participants.map((e) => e.actorId)]).toEqual([3, ['anna', 'garde', 'anna']]);
    coups.push(joueur.auSiege(1, 'fenetreFermer', ['cascade'], null));
    expect([coups.flatMap((c) => c.resultats.map((r) => r.issue)), etat().pendingCascade?.participants[0].id === participants[0].id]).toEqual([['appliquee', 'appliquee'], false]);
  });

  it('d’une fenêtre qu’elle partage avec la bande de Carl, elle ne lit que ses rangées', () => {
    const { o, bande, carl } = sessionDeTrois();
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ecrireActeur(s, ['anna', 'garde', 'carl'], (h) => ({ ...h, nightmares: true })));
    get().avancerLHorloge(MINUTES_PER_DAY);
    runDailyUpkeep(get, set, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    const rangees = (c: Jeu['pendingCascade']) => [...new Set(c!.participants.flatMap((e) => e.participants?.map((r) => r.id) ?? [e.actorId]))].sort();
    expect([rangees(get().pendingCascade), rangees(fenetreDeLaBande(get(), bande).data.pendingCascade), rangees(fenetreDeLaBande(get(), carl).data.pendingCascade)])
      .toEqual([['anna', 'carl', 'garde'], ['anna', 'garde'], ['carl']]);
  });

  it('la fin de Marc, due pendant qu’Anna tient sa fenêtre, attend et ne part pas chez elle', () => {
    const { o, bande } = session(E, [{ id: 'v', titre: 'Gagné', when: { kind: 'flag', expr: 'v' } }]);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    poser('v');
    set((s: Jeu) => ecrireActeur(s, ['anna', 'garde'], (h) => ({ ...h, nightmares: true })));
    get().avancerLHorloge(MINUTES_PER_DAY);
    runDailyUpkeep(get, set, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    expect([get().pendingCascade !== null, recap(o)], 'prémisse').toEqual([true, 'Gagné']);
    const { data } = fenetreDeLaBande(get(), bande);
    expect([new Set(data.pendingCascade?.participants.flatMap((e) => e.participants?.map((r) => r.id) ?? [])), data.pendingChapterRecap]).toEqual([new Set(['anna', 'garde']), null]);
  });

  it('le même Test à un membre de la bande d’Anna attend à son siège, à un membre de l’IA se joue d’office', () => {
    const { o: avant } = session();
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const flow = { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' }, reussite: lever('joue'), echec: lever('joue') } as never;
    const save = snapshotSave(avant.partie.etat(), QUAND);
    expect(['anna', 'g1'].map((heroId) => {
      const joueur = chezMarc(save), etat = () => joueur.o.partie.etat();
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      runFlow(get, set, flow, 'Test', { heroId });
      return [joueur.siegeDeLaFenetre(), testOuvert(etat()) !== null];
    })).toEqual([[1, true], [null, false]]);
  });
});

describe('les minuteries d’une session', () => {
  const minuterie = (minutes: number, flow: object, plus: object = {}) => ({ type: 'delayedEffect', afterMinutes: minutes, flow, ...plus } as unknown as Effect);
  const quete = { type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', when: { kind: 'flag', expr: 'fini' } };
  const px = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(o.partie.etat(), id).filter((h) => ['anna', 'garde', 'meneur'].includes(h.id)).map((h) => h.xp ?? 0);
  const participants = (o: PartieAuGroupe) => o.partie.etat().scheduledEffects.map((e) => e.participant);

  it('celle d’Anna joue à son heure, à sa bande : ni PX, ni objectif, ni drapeau à Marc ; son drapeau la désamorce', () => {
    const { o, bande, groupe } = session();
    effet(minuterie(60, { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 77 }] } }, { kind: 'effet', effet: quete }, lever('a-anna'),
    ] }), 'anna');
    effet(minuterie(60, lever('desamorcee'), { cancelFlag: 'non' }), 'anna');
    poser('non', 'anna');
    expect(participants(o)).toEqual([1, 1]);
    const avant = [px(o, bande), px(o, groupe)];
    o.partie.etat().avancerLHorloge(60);
    expect([px(o, bande), px(o, groupe)]).toEqual([avant[0].map((n) => n + 77), avant[1]]);
    expect([o.partie.etat().flags, drapeaux(o, bande), participants(o)]).toEqual([{}, { 'a-anna': true, non: true }, []]);
    expect(o.partie.etat().objectives.map((x) => [x.id, x.porteur])).toEqual([['quete', { compagnie: bande }]]);
  });

  it('celle de Marc ne joue qu’à la sienne, qu’un drapeau d’Anna ne désamorce pas', () => {
    const { o, bande } = session();
    effet(minuterie(60, lever('a-marc'), { cancelFlag: 'non' }));
    poser('non', 'anna');
    expect(participants(o)).toEqual([0]);
    o.partie.etat().avancerLHorloge(60);
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ 'a-marc': true }, { non: true }]);
  });

  it('celles de l’ouverture, jouée avant que les joueurs s’assoient, et celle qu’elles programment, sont à chaque bande', () => {
    const { o, bande } = session(E, [], () => effet(minuterie(60, { kind: 'sequence', etapes: [lever('premiere'), { kind: 'effet', effet: minuterie(480, lever('seconde')) }] })));
    expect(participants(o)).toEqual([undefined]);
    tourDeTenue(o);
    expect([o.partie.etat().flags, drapeaux(o, bande), participants(o)]).toEqual([{ premiere: true }, { premiere: true }, [undefined]]);
    tourDeTenue(o);
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ premiere: true, seconde: true }, { premiere: true, seconde: true }]);
  });

  it('commune, ce que pose la suite de son Test est à tous, la minuterie comprise ; celle de Marc reste à Marc', () => {
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const issue = { kind: 'sequence', etapes: [lever('apres'), { kind: 'effet', effet: { type: 'delayedEffect', afterDays: 9, flow: lever('loin') } }] };
    const { o, bande } = session(E, [], () => {
      effet(minuterie(60, { kind: 'sequence', etapes: [lever('avant'), { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, succes: issue, echec: issue }, lever('fin')] }));
      effet(minuterie(60, lever('ensuite')));
    });
    effet(minuterie(20 * MINUTES_PER_DAY, lever('a-marc')));
    tourDeTenue(o);
    const tous = { avant: true, apres: true, fin: true, ensuite: true };
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([tous, tous]);
    expect(participants(o)).toEqual([0, undefined]);
  });

  it('commune, la partie sauvée et relue à chaque étape du tour qu’elle suspend finit au même monde que jouée d’un trait : son Test, son reste, l’entretien et la nuit des deux bandes, une fois chacun', () => {
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const unJour = { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, duree: MINUTES_PER_DAY } };
    const issue = { kind: 'sequence', etapes: [lever('apres'), { kind: 'effet', effet: { type: 'delayedEffect', afterDays: 9, flow: lever('loin') } }] };
    const jouer = (relue: boolean) => {
      const s = session(E, [], () => {
        effet(minuterie(60, { kind: 'sequence', etapes: [lever('avant'), { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, succes: issue, echec: issue }, lever('fin')] }));
        effet(minuterie(60, lever('ensuite')));
      }, unJour);
      preferenceDef('combat-cadence')!.set('manuel');
      let o: PartieAuGroupe = s.o;
      effet(minuterie(20 * MINUTES_PER_DAY, lever('a-marc')));
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      const malade = <H extends Combatant>(h: H): H => ({ ...h, nightmares: true, activeEffects: [effetDIvresseDeTest(1)] });
      set({
        party: get().party.map(malade),
        compagnies: get().compagnies.map((c) => (c.id === s.bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: malade(m.heros) })) } : c)),
      });
      for (const siege of [0, 1]) tenirAuSiege(o, siege);
      expect(geste(o, 'resoudreLeTour')).toBeNull();
      avecSesReprises(o, o.partie.reprendreLaCadence());
      const etapes: unknown[] = [];
      while (o.partie.etat().pendingCascade) {
        if (relue) {
          const save = snapshotSave(o.partie.etat(), QUAND);
          fermer(o);
          o = relire(save, unJour);
          ouvrirLaSession(o, 'Marc', 'Anna');
          expect(geste(o, 'affecterLeParticipantAuSiege', 1, 1)).toBeNull();
        }
        const { participants, cursor } = o.partie.etat().pendingCascade!;
        etapes.push([participants[cursor]?.kind, jeteursDe(participants[cursor])]);
        avanceEtapeCascade(() => o.partie.etat());
        avecSesReprises(o, o.partie.reprendreLaCadence());
      }
      return { etapes, drapeaux: [o.partie.etat().flags, drapeaux(o, s.bande)], minuteries: participants(o), numero: o.partie.etat().tourDeCampagne!.numero, monde: monde(o) };
    };
    const dUnTrait = jouer(false);
    const tous = { avant: true, apres: true, fin: true, ensuite: true };
    expect(dUnTrait).toMatchObject({ drapeaux: [tous, tous], minuteries: [0, undefined], numero: 2 });
    const [camps, tests] = [true, false].map((camp) => dUnTrait.etapes.map((e) => String(e)).filter((e) => e.startsWith('campement') === camp));
    expect(camps, 'le camp de chaque bande').toEqual(expect.arrayContaining(['campement,anna', 'campement,meneur']));
    expect(new Set(tests), 'chaque Test du tour, aux deux bandes').toEqual(new Set([
      'round,', 'testDeScene,meneur', ...['anna', 'garde', 'meneur'].flatMap((id) => [`cauchemar,${id}`, `dessoulage,${id}`]),
    ]));
    expect(jouer(true)).toEqual(dUnTrait);
  });

  it('celle d’un joueur sans bande attend qu’il en retrouve une', () => {
    const { o, bande } = session();
    effet(minuterie(60, lever('a-anna')), 'anna');
    geste(o, 'affecterLaCompagnieAuSiege', bande, null);
    o.partie.etat().avancerLHorloge(120);
    expect([o.partie.etat().flags, participants(o)]).toEqual([{}, [1]]);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    o.partie.etat().avancerLHorloge(1);
    expect([o.partie.etat().flags, drapeaux(o, bande), participants(o)]).toEqual([{}, { 'a-anna': true }, []]);
  });
});

describe('la semaine d’une bande se vit en ligne comme en solo', () => {
  const JOURS = 7;
  const SEMAINE = { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, duree: JOURS * MINUTES_PER_DAY } };
  /** Les genres d'étapes que `passer` a jouées. */
  let etapes: string[] = [];
  beforeEach(() => { etapes = []; });
  const aux = (o: PartieAuGroupe, corps: () => void) => { o.partie.etat(); lesDesA(5, 60, corps); };
  const passer = (o: PartieAuGroupe, jours: number) => aux(o, () => { o.partie.etat().avancerLeTemps(jours * MINUTES_PER_DAY); etapes.push(...draineLeTour(o)); });
  /** Ce que le temps change à la bande `id` : le corps, la faim, les États et la bourse de chaque membre et de chaque
   *  détenu, et ses bêtes. */
  const vie = (o: PartieAuGroupe, id: string) => {
    const s = o.partie.etat();
    const lire = (h: (typeof s.party)[number]) => ({
      id: h.id, faim: h.hunger, etats: h.conditions.map((x) => [x.id, x.value]), blessures: h.wounds.current, maladies: h.diseases, convalescence: h.traumas?.map((x) => x.recoveryDays),
      gages: h.gages, bourse: bourseBrass(h), sac: h.items?.map((x) => [x.trappingId, x.qty]),
    });
    return structuredClone({
      membres: effectifDeLaCompagnie(s, id).map(lire), detenus: s.detenus.map(({ heros }) => lire(heros)),
      betes: s.possessions.flatMap((p) => (p.nature === 'bete' ? [{ corps: p.corps, blessures: p.blessures }] : [])),
    });
  };
  /** Donne au héros `id` `n` rations et `brass` sous. */
  const pourvoir = (id: string, n: number, brass = 0) =>
    effet({ type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass } }, ...Array.from({ length: n }, () => ({ op: 'giveTrapping', objet: { id: 'ration' } }))] } as unknown as Effect, id);
  /** Chacun assez endurant pour que la faim ne tue personne en deux semaines. LDB 18 l.340 */
  const endurcir = (o: PartieAuGroupe) => {
    o.partie.etat();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set(ecrireActeur(get(), herosPlaces(get()).map((h) => h.id), (h) => ({ ...h, characteristics: { ...h.characteristics, endurance: 90 } })));
  };
  const FRACTURE = { uid: 't', label: 'Fracture', location: 'brasG', recoveryDays: 30, ops: [] };
  /** Ce que porte la bande d'Anna, posé au monde avant son départ. */
  const BANDES: [string, (o: PartieAuGroupe, bande: string) => void][] = [
    ['le ventre vide', () => {}],
    ['des vivres pour trois jours, un membre à gages et de quoi le payer', (_o, bande) => {
      pourvoir('anna', 3, 24000);
      garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
        compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => (m.heros.id === 'garde' ? { ...m, heros: { ...m.heros, gages: { payeeJusqua: semainesCompletes(dayIndex(s.gameTime)) } } } : m)) } : c)),
      }));
    }],
    ['un détenu et un membre en convalescence', (_o, bande) => {
      garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
        compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.flatMap((m) => (m.heros.id === 'garde' ? [] : [{ ...m, heros: { ...m.heros, traumas: [FRACTURE as never] } }])) } : c)),
        detenus: [{ heros: { ...membreParId(s, 'garde')!, traumas: [FRACTURE as never] }, compagnie: bande, lieu: { lieu: C }, geole: 'poste', gravite: 'mineur', depuis: s.gameTime } as unknown as Jeu['detenus'][number]],
      }));
    }],
    ['une bête sans soigneur', () => {
      for (const id of ['anna', 'garde']) pourvoir(id, 20);
      garanti(jeuBranche(), 'jeu', 'partie branchée').set({ possessions: [{ uid: 'pos-1', ownerId: 'anna', nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as never] });
    }],
    ['un soigneur au chevet d’un malade', (_o, bande) => {
      garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
        compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: m.heros.id === 'garde'
          ? { ...m.heros, skills: [...(m.heros.skills ?? []), { id: 'guerison', advances: 30, characteristic: 'intelligence' } as never] }
          : { ...m.heros, diseases: [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 20 * MINUTES_PER_DAY, durationMinutes: 20 * MINUTES_PER_DAY } as never] } })) } : c)),
      }));
    }],
  ];
  /** Le monde de la bande `preparer`, `nuits` nuits passées chez elle : sa partie, gardée pour le solo, et le monde où elle
   *  est rendue. */
  const partir = (preparer: (o: PartieAuGroupe, bande: string) => void, nuits: number) => {
    const { o, bande } = session(E, [], () => {}, SEMAINE);
    endurcir(o);
    preparer(o, bande);
    jouerLesGestesAttendus(o, [], {}, () => null);
    const { partie, refus } = o.partie.envoyerLaBande(bande);
    expect(refus).toBeUndefined();
    const seule = relire(JSON.parse(JSON.stringify(partie)) as SaveGame, SEMAINE);
    if (nuits) passer(seule, nuits);
    expect(o.partie.rendreLaBande(renvoyee(seule)).refus).toBeUndefined();
    expect(vie(o, bande), 'rendue telle quelle').toEqual(vie(seule, bande));
    return { o, seule, bande };
  };

  it.each(BANDES.flatMap(([quoi, preparer]) => [0, 3].map((nuits) => [quoi, nuits, preparer] as const)))('%s, %i nuits passées chez elle avant le tour', (_quoi, nuits, preparer) => {
    const { o, seule, bande } = partir(preparer, nuits);
    const avant = vie(o, bande);
    aux(seule, () => tourDeTenue(seule));
    aux(o, () => tourDeTenue(o));
    expect(vie(o, bande)).toEqual(vie(seule, bande));
    expect(vie(o, bande), 'prémisse : la semaine lui coûte').not.toEqual(avant);
  }, 60_000);

  it.each(BANDES)('%s, neuf nuits chez elle, au-delà du tour : rendue, le tour ne lui en recompte aucune, et le suivant lui compte les jours qui restent', (_quoi, preparer) => {
    const { o, seule, bande } = partir(preparer, 9);
    const rendue = vie(o, bande);
    aux(o, () => tourDeTenue(o));
    expect(vie(o, bande)).toEqual(rendue);
    aux(o, () => tourDeTenue(o));
    passer(seule, 2 * JOURS - 9);
    expect(vie(o, bande)).toEqual(vie(seule, bande));
  }, 60_000);

  /** Change le héros `id` de `o`, engagé. */
  const changer = (o: PartieAuGroupe, id: string, patch: object) => {
    o.partie.etat();
    garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({ party: s.party.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
  };
  /** Ce qui s'ouvre au milieu de l'entretien du héros `id` et de son compagnon `autre`, et l'étape qui le prouve joué. */
  const INCIDENTS: [string, string | null, (o: PartieAuGroupe, id: string, autre: string) => void][] = [
    ['rien d’autre', null, () => {}],
    ['une bête négligée qui contracte une maladie', 'maladieDeFinDeCombat', (o, id) => {
      o.partie.etat();
      garanti(jeuBranche(), 'jeu', 'partie branchée').set({ possessions: [{ uid: 'pos-1', ownerId: id, nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as never] });
    }],
    ['une maladie au Test quotidien, une autre à sa fin de Durée', 'maladie-persistance', (o, id) => changer(o, id, {
      diseases: [
        { id: 'infection-de-test', phase: 'active', symptoms: [{ symptom: 'blesse' }], minutesLeft: 20 * MINUTES_PER_DAY, durationMinutes: 20 * MINUTES_PER_DAY },
        { id: 'purulence-de-test', phase: 'active', symptoms: [{ symptom: 'persistant' }], minutesLeft: 4 * MINUTES_PER_DAY, durationMinutes: 4 * MINUTES_PER_DAY, persistDifficulty: 'intermediaire' },
      ],
    })],
    ['un poison', null, (o, id) => changer(o, id, { conditions: [{ id: 'empoisonne', value: 2, roundsLeft: 30 }] })],
    ['les gages d’un membre', null, (o, id, autre) => {
      pourvoir(id, 0, 24000);
      changer(o, autre, { gages: { payeeJusqua: semainesCompletes(dayIndex(o.partie.etat().gameTime)) } });
    }],
    ['une fracture qui se consolide', 'convalescence-fracture', (o, id) => changer(o, id, { traumas: [{ ...FRACTURE, traumaId: 'fracture-bras-majeure', kind: 'fracture', severity: 'majeur', recoveryDays: 4 }] })],
  ];
  /** La partie d'un seul joueur, deux engagés au groupe. */
  const seul = () => {
    const { o } = campagne(E, [], SEMAINE);
    o.partie.etat().recruterLeHeros(engage('tiers'));
    return { o, affame: 'meneur', nourri: 'tiers' };
  };
  /** La partie de la bande d'Anna chez elle. */
  const invitee = () => {
    const { o, bande } = session(E, [], () => {}, SEMAINE);
    return { o: relire(JSON.parse(JSON.stringify(o.partie.envoyerLaBande(bande).partie)) as SaveGame, SEMAINE), affame: 'anna', nourri: 'garde' };
  };

  it.each(INCIDENTS.flatMap(([quoi, etape, poserLIncident]) => [['seul', seul, true], ['chez elle', invitee, true], ['chez elle, toute la bande affamée', invitee, false]]
    .map(([ou, ouvrir, nourrie]) => [quoi, ou, etape, poserLIncident, ouvrir, nourrie] as [string, string, string | null, (typeof INCIDENTS)[number][2], typeof seul, boolean])),
  )('entretien de deux semaines, %s, %s : aucune étape due ne se perd', (_quoi, _ou, etape, poserLIncident, ouvrir, nourrie) => {
    const { o, affame, nourri } = ouvrir();
    endurcir(o);
    // Des rations au sac du compagnon nourriraient la table (`runDailyUpkeep`) : c'est un effet qui l'exempte de la faim.
    if (nourrie) effet({ type: 'ops', on: 'heros', ops: [{ op: 'noHunger' }] } as unknown as Effect, nourri);
    poserLIncident(o, affame, nourri);
    passer(o, 9);
    passer(o, 5);
    const s = o.partie.etat();
    const h = s.party.find((x) => x.id === affame)!;
    expect([s.partyWiped, s.pendingCascade, h.hunger]).toMatchObject([false, null, { days: 14, tests: 7 }]);
    if (etape) expect(etapes).toContain(etape);
  }, 60_000);

  it('seul et le groupe entier hors d’action, l’entretien s’arrête sur la défaite', () => {
    const { o } = seul();
    passer(o, 9);
    passer(o, 1);
    expect(o.partie.etat()).toMatchObject({ partyWiped: true, pendingCascade: null, suspendedCascades: [] });
  });
});

describe('ce que le monde refuse d’une bande', () => {
  it('au départ : la bande de l’hôte, une compagnie sans joueur, et un lieu qu’une autre bande tient encore', () => {
    const { o, carl, groupe } = sessionDeTrois();
    expect(o.partie.envoyerLaBande(groupe).refus).toEqual({ motif: 'compagnieHorsDeLaPartie' });
    expect(o.partie.envoyerLaBande(carl).refus, 'à l’hôte').toEqual({ motif: 'compagnieHorsDeLaPartie' });
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: B } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    expect(o.partie.envoyerLaBande(carl).refus).toEqual({ motif: 'lieuOccupe' });
    o.partie.envoyer({ type: 'ordonner', args: [groupe, TENIR] } as never);
    expect(o.partie.envoyerLaBande(carl).refus, 'l’hôte a donné son ordre').toBeUndefined();
  });

  it('deux bandes au même lieu : la seconde part quand la première est rendue', () => {
    const { o, bande, carl } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: C } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const { chez } = chezElle(o, bande);
    expect(o.partie.envoyerLaBande(carl).refus).toEqual({ motif: 'lieuOccupe' });
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect(o.partie.envoyerLaBande(carl).refus).toBeUndefined();
  });

  /** La partie d'Anna rendue, `changer` l'ayant altérée. */
  const REFUS: [string, string, (save: SaveGame, bande: string, groupe: string) => void][] = [
    ['un lieu changé hors d’un ordre', 'lieuChange', ({ data }, bande) => { data.compagnies = data.compagnies.map((c) => (c.id === bande ? { ...c, position: { lieu: D } } : c)); }],
    ['un membre d’une autre compagnie', 'autresMembres', ({ data }) => {
      const ia = data.compagnies.find((c) => c.pilotage)!;
      data.party = [...data.party, ia.reserve[0].heros];
      data.compagnies = data.compagnies.map((c) => (c === ia ? { ...c, reserve: c.reserve.slice(1) } : c));
    }],
    ['un membre de l’hôte', 'horsDeSaPlage', ({ data }) => { data.party = [...data.party, { ...data.party[0], id: 'hero-1' }]; }],
    ['un id au-delà de sa plage', 'horsDeSaPlage', ({ data }) => { data.party = [...data.party, { ...data.party[0], id: `hero-${data.prochainId + PLAGE_D_IDS}` }]; }],
    ['un autre départ', 'partieNonAttendue', ({ data }) => { data.compagnies = data.compagnies.map((c) => (c.sortie ? { ...c, sortie: c.sortie - 1 } : c)); }],
    ['une bande jamais partie', 'partieNonAttendue', ({ data }) => { data.compagnies = data.compagnies.map(({ sortie: _s, ...c }) => c); }],
    ['une partie qui ne se lit pas', 'partieIllisible', ({ data }) => { data.compagnieDuGroupe = 'inconnue'; }],
  ];
  it('au départ et au retour : une partie sans tour de campagne', () => {
    const { o, bande } = session();
    const save = renvoyee(chezElle(o, bande).chez);
    const seule = tenue(ouvrirLeLancement(ENTREES, { ...JEU_A_RESERVE, reglageDuTour: undefined } as never, () => lancementDuProjet({ scenes: [sceneDu(A)], worldMap: carte(), narratif: emptyNarratif() }, [], `scene-${A}`, null), () => {}));
    expect([seule.partie.envoyerLaBande(seule.partie.etat().compagnieDuGroupe).refus, seule.partie.rendreLaBande(save).refus]).toEqual([{ motif: 'aucunTour' }, { motif: 'aucunTour' }]);
  });

  it.each(REFUS)('au retour : %s', (_quoi, motif, changer) => {
    const { o, bande, groupe } = session();
    const { chez } = chezElle(o, bande);
    const save = renvoyee(chez);
    changer(save, bande, groupe);
    const avant = monde(o);
    expect(o.partie.rendreLaBande(save).refus).toEqual({ motif });
    expect(monde(o), 'rien n’est écrit').toEqual({ ...avant, refus: monde(o).refus });
  });

  it('au départ : un tour révélé', () => {
    const { o, bande } = session(B);
    tourDeTenue(o);
    expect(o.partie.envoyerLaBande(bande).refus).toEqual({ motif: 'tourRevele' });
  });

  it('au retour : un butin ouvert, un combat en cours', () => {
    const { o, bande } = session(C);
    const { chez } = chezElle(o, bande);
    chez.partie.etat();
    aLaBande({ op: 'money', montant: { brass: 240 } } as GameOp);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toEqual({ motif: 'mainTenue' });
    const auCombat = chezElle(o, bande).chez;
    auCombat.partie.entrer({ scene: sceneAuteurDuRegistre(`scene-${C}`)!, combat: { rencontre: REGLAGE.rencontre, camps: { groupe: [{ compagnie: bande, membres: ['anna', 'garde'] }], adverses: [[{ compagnie: auCombat.partie.etat().compagnies.find((c) => c.pilotage)!.id, membres: ['g1'] }]] } } });
    expect(auCombat.partie.etat().battle, 'prémisse').not.toBeNull();
    expect(o.partie.rendreLaBande(renvoyee(auCombat)).refus).toEqual({ motif: 'tourApresLeCombat' });
  });

  it('au retour : la possession d’un membre de l’hôte', () => {
    const { o, bande } = session();
    const bete = (ownerId: string) => ({ uid: 'pos-1', ownerId, nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] }) as never;
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({ possessions: [bete('meneur')] });
    const { chez } = chezElle(o, bande);
    const save = renvoyee(chez);
    expect(o.partie.rendreLaBande({ ...save, data: { ...save.data, possessions: [bete('anna')] } }).refus).toEqual({ motif: 'autrePossession' });
  });

  it('au retour : une partie déjà rendue, ou d’un tour passé, que le monde a continué sans son joueur', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    const save = renvoyee(chez);
    expect([o.partie.rendreLaBande(save).refus, o.partie.rendreLaBande(save).refus]).toEqual([undefined, { motif: 'partieNonAttendue' }]);
    const tardive = renvoyee(chezElle(o, bande).chez);
    o.partie.etat().poserLeReseau(initialNet());
    tenirAuSiege(o, 0);
    resoudre(o);
    expect(o.partie.rendreLaBande(tardive).refus).toEqual({ motif: 'partieNonAttendue' });
  });
});

describe('ce qu’une bataille rend à sa bande', () => {
  it('le drapeau, l’objectif et la minuterie posés pendant la bataille de l’hôte se retrouvent au monde', () => {
    const { o, bande, groupe } = session(B);
    tourDeTenue(o);
    const derivee = ouvrirLaRencontre(o, JEU_A_RESERVE);
    const { issue } = jouerLeCombat(derivee, [derivee.lancement]);
    derivee.partie.etat();
    poser('vu-en-bataille');
    effet(objectif('venger'));
    effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('plus-tard') } as unknown as Effect);
    rendreEtFinirLeTour(o, derivee, issue);
    const s = o.partie.etat();
    expect([s.compagnieDuGroupe, s.flags['vu-en-bataille'], s.objectives.map((x) => [x.id, x.porteur]), s.scheduledEffects.map((e) => e.participant)]).toEqual([groupe, true, [['venger', undefined]], [0]]);
    expect(drapeaux(o, bande)).toEqual({});
  }, 120_000);

  it('celle d’Anna se joue sa bande au groupe, et rentre d’elle-même à sa réserve : corps et drapeaux, le groupe de l’hôte intact', () => {
    const { o, bande, groupe } = session(C);
    tourDeTenue(o);
    const [avant, siens] = [[corps(o, groupe), engages(o)], corps(o, bande)];
    const save = partieDeLAffaire(o.partie.etat(), bande);
    for (const sien of ['"meneur"', '"second"']) expect(JSON.stringify(save), sien).not.toContain(sien);
    const chez = relire(JSON.parse(JSON.stringify(save)) as SaveGame);
    expect([chez.partie.etat().compagnieDuGroupe, engages(chez)]).toEqual([bande, ['anna', 'garde']]);
    aLaBande({ op: 'px', amount: 40 } as GameOp);
    poser('vu-en-bataille');
    const rapport = rapportDeLaRencontre({ ...chez.partie.etat(), journal: [chronique('anna', 1)] }, 'defaite');
    const journalDeLHote = o.partie.etat().journal;
    expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapport)).refus).toBeUndefined();
    draineLeTour(o);
    expect([corps(o, bande).map((h) => h.xp ?? 0), drapeaux(o, bande), [corps(o, groupe), engages(o)], o.partie.etat().tourDeCampagne!.rencontres]).toEqual([siens.map((h) => h.xp! + 40), { 'vu-en-bataille': true }, avant, []]);
    const { journal, reperesDuJournal } = compagnieParId(o.partie.etat(), bande)!.memoire!;
    expect([journal, reperesDuJournal.map(({ heure }) => heure)], 'à elle, à l’heure du monde').toEqual([[chronique('anna', 1)], [o.partie.etat().gameTime]]);
    expect(o.partie.etat().journal.slice(0, journalDeLHote.length), 'au monde').toEqual(journalDeLHote);
    expect(o.partie.etat().journal).not.toContainEqual(chronique('anna', 1));
  });

  /** MUTATION : `poses` lu contre les drapeaux du groupe (`rendreLaBandeDeLAffaire`, `noyau/tourDeCampagne/bataille.ts`) — rouge. */
  it('deux joueurs face à face : l’autre ne reçoit que les drapeaux posés pendant la bataille, jamais ceux que la bande avait (MyEdO/game#7122)', () => {
    const { o, bande, carl } = sessionDeTrois(C);
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    poser('commun');
    poser('secret-d-Anna', 'anna');
    tourDeTenue(o);
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s) => ({ tourDeCampagne: { ...s.tourDeCampagne!, rencontres: s.tourDeCampagne!.rencontres.map((r) => ({ ...r, camps: [[bande], [carl]] }) as typeof r) } }));
    const chez = relire(JSON.parse(JSON.stringify(partieDeLAffaire(o.partie.etat(), bande))) as SaveGame);
    chez.partie.etat();
    poser('commun');
    const rapport = rapportDeLaRencontre(chez.partie.etat(), 'defaite');
    expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapport)).refus).toBeUndefined();
    expect([o.partie.etat().flags, drapeaux(o, bande), drapeaux(o, carl)]).toEqual([{ commun: true }, { 'secret-d-Anna': true, commun: true }, { commun: true }]);
  });
});
