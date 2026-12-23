/**
 * PLUSIEURS BANDES DE JOUEURS EN LIGNE, JOUÉES PAR L'HÔTE (MyEdO/game#5325, MyEdO/game#6355) : une session coop, une bande par
 * participant, et une compagnie de l'IA. La bande de l'hôte est au groupe, chaque autre est tenue par le participant de son
 * siège, qui joue par les intentions de sa session. Drapeaux, minuteries, fins et départ de chacune ; la save les garde.
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from './partie';
import { bibliothequeDeLHote, composerLeJeu, remplacerLaBibliotheque } from './catalogue';
import { jouerLeCombat } from './combat';
import { ouvrirLaRencontre, rendreLaRencontreJouee } from './tour';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { tenantDe } from '../engine/factions';
import { FACTIONS_DES_CRANS, GUILDE, JALOUSE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { GameOp } from '../engine/ops';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { RaisonDuRefus } from '../engine/journal';
import { initialNet, type EtatDeJeu, type Jeu } from '../noyau/etat';
import { appliquerLInstantane, instantaneDeLaCoop } from '../noyau/coop';
import { FakeTransport } from './coop/transport.testkit';
import { GuestSession, HostSession } from './coop/session';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { snapshotChapitre } from '../noyau/chapitreRecap';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { engage } from '../noyau/creation/engagement.testkit';
import { garanti } from '../lib/garanti';
import { jeuBranche } from '../noyau/branchement';
import { runFlow, relireLesConditionsDEtat } from '../noyau/combatEffects';
import { draineCascade } from '../noyau/cascade.testkit';
import { imposerLesD100 } from '../noyau/battleRng.testkit';
import { runDailyUpkeep } from '../noyau/upkeep';
import { jouerLaCompagnie } from '../noyau/partyFlow';
import { redigerLEntree } from './journal';
import { preferenceDef } from '../noyau/preferences';
import { jouerLesGestesAttendus } from './rencontre';
import { compagnieParId, effectifDeLaCompagnie, membreParId } from '../noyau/compagnies';
import { checkPartyWiped } from '../noyau/partyWipe';
import { ecrireActeur } from '../noyau/monde/combatants';
import { bandesDesJoueurs, emplacementsDuGroupe, siegeDe, siegeDeLaCompagnie } from '../noyau/sieges';
import { lireSave, snapshotSave, type SaveGame } from '../noyau/persistance/save';
import { ordresDuSiege, refusDeLaRencontreDistante, siegesEnAttente } from '../noyau/tourDeCampagne';
import {
  A,
  B,
  C,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  JEU,
  LIEUX,
  REGLAGE,
  carte,
  faitsDuTour,
  jouerLesOps,
  poserSous,
  sceneDu,
} from '../noyau/tourDeCampagne.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], ...FACTIONS_DES_CRANS] });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** Le profil aux ordres sans but : la compagnie de l'IA tient son lieu, et reste une rivale. */
const TENEURS = { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } };
const JEU_A_RESERVE = { ...JEU, tientUneReserve: true, profilsDeCompagnie: { teneurs: TENEURS } };
const TENIR = { verbe: 'tenir' } as const;
const QUAND = '2026-12-23T00:00:00.000Z';

/** Les parties ouvertes par le test, fermées à sa fin. */
let ouvertes: PartieAuGroupe[] = [];
afterEach(() => { for (const o of ouvertes.splice(0)) o.partie.fermer(); });
const tenue = <P extends PartieAuGroupe>(o: P): P => { ouvertes.push(o); return o; };
/** Ferme la partie `o` avant la fin du test. */
const fermer = (o: PartieAuGroupe) => { ouvertes = ouvertes.filter((x) => x !== o); o.partie.fermer(); };

/** Le geste `type` de l'hôte, et le refus qu'il dit. */
function geste(o: PartieAuGroupe, type: string, ...args: unknown[]): RaisonDuRefus | null {
  const avant = o.partie.etat().refus;
  o.partie.envoyer({ type, args } as never);
  const { refus } = o.partie.etat();
  return refus && refus !== avant ? refus.raison : null;
}
/** Joue l'effet `e` au contexte du groupe, ou porté par le héros `heroId`, et relit le monde. */
const effet = (e: Effect, heroId?: string) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  runFlow(get, set, { kind: 'effet', effet: e }, 'Effet', heroId === undefined ? undefined : { heroId });
  relireLesConditionsDEtat(get, set);
};
const engages = (o: PartieAuGroupe) => o.partie.etat().party.map((h) => h.id);
/** Joue les ops du monde `ops`. */
const duMonde = (...ops: object[]) => effet({ type: 'ops', ops } as Effect);
/** Joue l'op `op` sur chaque héros du groupe engagé, ou de la bande du héros `heroId`. */
const aLaBande = (op: GameOp, heroId?: string) => effet({ type: 'ops', on: 'groupe', ops: [op] } as Effect, heroId);
const lever = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
/** Pose le drapeau `flag` à la bande du groupe, ou à celle du héros `heroId`. */
const poser = (flag: string, heroId?: string) => effet(lever(flag).effet as Effect, heroId);
/** Les drapeaux de la bande `id`. */
const drapeaux = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id)!.flags ?? {};
/** Résout le tour, joue les séquences qu'il ouvre jusqu'à la dernière, et relit le monde comme à la fin de chaque geste. */
function resoudre(o: PartieAuGroupe): void {
  expect(geste(o, 'resoudreLeTour')).toBeNull();
  draineCascade(() => o.partie.etat());
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  relireLesConditionsDEtat(get, set);
}
/** Donne à chaque compagnie que tient le siège `siege` et qui en attend un l'ordre de tenir, au nom de ce siège. */
function tenirAuSiege(o: PartieAuGroupe, siege: number): void {
  for (const x of ordresDuSiege(o.partie.etat(), siege)) {
    if (!x.ordre && x.offre.length) expect(o.partie.envoyer({ type: 'ordonner', args: [x.compagnie, TENIR], siege } as never).issue).toBe('appliquee');
  }
}
/** Chaque siège donne ses ordres de tenir, puis l'hôte résout le tour. */
function tourDeTenue(o: PartieAuGroupe): void {
  for (const { siege } of bandesDesJoueurs(o.partie.etat())) tenirAuSiege(o, siege);
  resoudre(o);
}
/** Ce que porte chaque membre de la compagnie `id`. */
const corps = (o: PartieAuGroupe, id: string) => structuredClone(effectifDeLaCompagnie(o.partie.etat(), id));
const valider = (o: PartieAuGroupe) => o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] } as never);

/** Le groupe (« meneur », « second » en réserve) à l'écran du lieu B, la bande d'Anna (« anna », « garde ») en C, une
 *  compagnie de l'IA de la guilde en `adversaire` ; la campagne finit par `clotures`. */
function campagne(adversaire: string, clotures: ClotureBlock[] = []) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = tenue(ouvrirLeLancement(ENTREES, JEU_A_RESERVE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: { ...emptyNarratif(), clotures } }, [], scenes[0].id, null), () => {}));
  poserSous(o, 'Gardes', ['g1', 'g2'], adversaire, GUILDE, 'teneurs');
  o.partie.etat().recruterLeHeros(engage('meneur'));
  o.partie.etat().recruterLeHeros(engage('second'));
  o.partie.etat().mettreEnReserve('second');
  jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  const bande = poserSous(o, 'Bande d’Anna', ['anna', 'garde'], C, LIGUE, undefined);
  o.partie.etat().ouvrirLeLieu();
  return { o, bande, groupe: o.partie.etat().compagnieDuGroupe };
}
/** L'hôte de `o` ouvre une session aux joueurs `noms`, le sien d'abord. */
const ouvrirLaSession = (o: PartieAuGroupe, ...noms: string[]) =>
  o.partie.etat().poserLeReseau({
    ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: Object.fromEntries(noms.entries()),
    presence: Object.fromEntries(noms.slice(1).map((_nom, i) => [i + 1, 'present'])),
  });
/** Le joueur du siège `siege` rejoint la session de `o` : ses intentions, le refus que l'hôte lui rend, et l'état qu'il
 *  reçoit. */
function rejoindre(o: PartieAuGroupe, siege: number) {
  const [a, b] = FakeTransport.pair();
  let recu: Record<string, unknown> = {};
  let refus: string | null = null;
  const session = new HostSession({
    build: 'test',
    applyIntent: (type, args, seat) => { const r = o.partie.envoyer({ type, args, siege: seat } as never); return r.issue === 'appliquee' ? undefined : r.issue; },
    getSnapshot: () => JSON.parse(JSON.stringify(instantaneDeLaCoop(o.partie.etat()))) as Record<string, unknown>,
  });
  const invite = new GuestSession({ build: 'test', label: `Siège ${siege}`, applySnapshot: (d) => { recu = d; }, onIntentRefused: (texte) => { refus = texte; } });
  session.addGuest(a, siege);
  invite.connect(b);
  return {
    envoyer: (type: string, ...args: unknown[]): string | null => { refus = null; invite.sendIntent(type, args); return refus; },
    etat: (): EtatDeJeu => {
      session.broadcastSnapshot();
      return appliquerLInstantane(recu, { ...o.partie.etat(), net: { ...initialNet(), mode: 'invite', mySeat: siege, roomCode: 'ABC234' } }).etat;
    },
  };
}
/** La session de Marc et d'Anna, Anna au siège 1 avec sa bande ; `avant` joué avant qu'elle s'asseye. */
function session(adversaire: string = E, clotures: ClotureBlock[] = [], avant: () => void = () => {}) {
  const c = campagne(adversaire, clotures);
  avant();
  ouvrirLaSession(c.o, 'Marc', 'Anna');
  expect(geste(c.o, 'affecterLaCompagnieAuSiege', c.bande, 1)).toBeNull();
  return { ...c, anna: rejoindre(c.o, 1) };
}
/** La campagne à trois joueurs, la bande de Carl (« carl ») créée avant la session de Marc, Anna et Carl. */
function sessionDeTrois() {
  const { o, bande, groupe } = campagne(E);
  o.partie.etat().creerLaCompagnie('Bande de Carl', undefined);
  const carl = o.partie.etat().compagnies.slice(-1)[0].id;
  o.partie.etat().recruterLeHeros(engage('carl'), carl);
  ouvrirLaSession(o, 'Marc', 'Anna', 'Carl');
  geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
  return { o, bande, carl, groupe };
}
const relire = (save: SaveGame): PartieAuGroupe => {
  const lue = lireSave(JSON.stringify(save), null, composerLeJeu({ regles: {} }));
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return tenue(rouvrirLaSauvegarde(lue, JEU_A_RESERVE, () => {}));
};
/** Tue les héros `ids`, où qu'ils se tiennent, leur Destin dépensé d'abord, par le Flow que chacun porte. */
const tuer = (o: PartieAuGroupe, ...ids: string[]) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  for (const heroId of ids) while (membreParId(get(), heroId) && !membreParId(get(), heroId)!.dead) runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'kill' }] } as Effect }, 'Mort', { heroId });
  draineCascade(() => o.partie.etat());
  relireLesConditionsDEtat(get, set);
};
const recap = (o: PartieAuGroupe) => o.partie.etat().pendingChapterRecap?.titre ?? null;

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
    const nuits: string[] = [];
    /** Passe à la minute `gameTime` par l'entretien, relève chaque nuit due, remise ou ouverte à l'écran, et joue ses fenêtres. */
    const jusquA = (gameTime: number) => {
      get().avancerLHorloge(gameTime - get().gameTime);
      runDailyUpkeep(get, set, { onDeferTest: (x) => { if (x.kind === 'cauchemar') nuits.push(x.heroId); }, onContagion: () => {} });
      const { pendingCascade, suspendedCascades } = get();
      for (const etape of [pendingCascade, ...suspendedCascades].flatMap((c) => c?.participants ?? [])) {
        if (etape.kind === 'cauchemar') nuits.push(...(etape.participants ?? []).map((r) => r.id));
      }
      draineCascade(get);
    };
    const jour = dayIndex(get().gameTime);
    const [minuit, aube] = [120, dawnMinute() + 60].map((m) => (jour + 2) * MINUTES_PER_DAY + m);
    jusquA((jour + 1) * MINUTES_PER_DAY + 12 * 60);
    set({
      party: get().party.map((h) => ({ ...h, nightmares: true })),
      compagnies: get().compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true } })) })),
    });
    jusquA(minuit);
    expect(nuits, 'prémisse : l’aube n’est pas passée').toEqual([]);
    jouerLaCompagnie(get, set, bande);
    jusquA(aube);
    jusquA(aube + 120);
    expect(nuits.sort(), 'à l’écran de son siège').toEqual(['anna', 'garde']);
    expect([get().lastUpkeepDay, get().derniereAubeDeLaReserve]).toEqual([jour + 2, jour + 2]);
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
    const { rapport } = rendreLaRencontreJouee(o, derivee, issue);
    draineCascade(() => o.partie.etat());
    const s = o.partie.etat();
    expect(s.tourDeCampagne!.rencontres).toEqual([]);
    expect([s.compagnieDuGroupe, s.party], 'le groupe engagé est celui du rapport').toEqual([groupe, rapport.party]);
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

describe('le Test d’un réserviste d’un autre siège (MyEdO/game#6356)', () => {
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
});

describe('les minuteries d’une session', () => {
  const minuterie = (minutes: number, flow: object, plus: object = {}) => ({ type: 'delayedEffect', afterMinutes: minutes, flow, ...plus } as unknown as Effect);
  const quete = { type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', quand: { kind: 'flag', expr: 'fini' } };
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

describe('les fins, une par bande (MyEdO/game#5325)', () => {
  const MIENNE = { factionDuGroupe: true } as const;
  const deux = 2 * REGLAGE.duree / MINUTES_PER_DAY;
  const non = (of: ConditionCondCtx): ConditionCondCtx => ({ kind: 'not', of });
  const vivants = (min: number): ConditionCondCtx => ({ kind: 'membresVivants', min });
  /** Le patron de Malepierre : chef mort, bande réduite, la date perdue ou gagnée, la cité tenue, la dernière bande. */
  const FINS: ClotureBlock[] = [
    { id: 'plus-de-chef', perdue: true, titre: 'Plus personne', when: { kind: 'all', of: [{ kind: 'partyDead', who: 'all' }, non(vivants(1))] } as ConditionCondCtx },
    { id: 'bande-reduite', perdue: true, titre: 'La bande se défait', pendantJours: deux, when: { kind: 'all', of: [vivants(1), non(vivants(2))] } },
    { id: 'date-perdue', perdue: true, titre: 'Date perdue', when: { kind: 'all', of: [{ kind: 'flag', expr: 'date' }, non({ kind: 'lieuxTenus', enTete: true })] } },
    { id: 'cite-prise', titre: 'Maîtres de la cité', pendantJours: deux, when: { kind: 'all', of: [{ kind: 'lieuxTenus', min: 2 }, { kind: 'tenant', lieu: { lieu: { id: E } }, tenant: MIENNE }] } as ConditionCondCtx },
    { id: 'derniere-bande', titre: 'La dernière bande', when: { kind: 'all', of: [vivants(1), non({ kind: 'membresVivants', rivales: true, min: 1 })] } },
    { id: 'date-gagnee', titre: 'Date gagnée', when: { kind: 'all', of: [{ kind: 'flag', expr: 'date' }, { kind: 'lieuxTenus', enTete: true }] } },
  ];
  /** La session aux fins `FINS`, Marc à la ligue, Anna à la jalouse, les Gardes de l'IA en A. */
  function sessionAuxFins(avant?: () => void) {
    const c = session(A, FINS, avant);
    c.o.partie.etat().recruterLeHeros(engage('tiers'));
    duMonde({ op: 'changerDeFaction', compagnie: { id: c.bande }, faction: { id: JALOUSE } });
    return c;
  }
  const prendre = (faction: string, ...lieux: string[]) =>
    duMonde(...lieux.map((id) => ({ op: 'changerDeTenant', lieu: { lieu: { id } }, tenant: { faction: { id: faction } } })));

  it('la bande réduite d’Anna tient sa fin ; à son terme son récap s’ouvre à toute la session, elle quitte la partie, et Marc continue', () => {
    const { o, bande, groupe, anna } = sessionAuxFins();
    tuer(o, 'garde');
    const tenue = () => o.partie.etat().finsTenues[1]?.['bande-reduite'];
    const debut = tenue();
    expect([debut, o.partie.etat().finsTenues[0]?.['bande-reduite']]).toEqual([o.partie.etat().gameTime, undefined]);
    tourDeTenue(o);
    expect([tenue(), recap(o)]).toEqual([debut, null]);
    tourDeTenue(o);
    expect([recap(o), anna.etat().pendingChapterRecap?.titre]).toEqual(['La bande se défait', 'La bande se défait']);
    expect(o.partie.etat().pendingChapterRecap!.tombes.map((h) => h.id)).toEqual(['garde']);
    expect(geste(o, 'resoudreLeTour')).toEqual({ motif: 'bandeAuTerme', siege: 'Anna' });
    const avant = o.partie.etat();
    valider(o);
    const s = o.partie.etat();
    expect([s.compagnieDuGroupe, s.party, s.net.mySeat, compagnieParId(s, bande), s.clotureConsommee, recap(o)]).toEqual([groupe, avant.party, 0, undefined, false, null]);
    expect([s.finsTenues[1], s.finsAtteintes[1], bandesDesJoueurs(s).map((b) => b.participant), s.net.seatNames]).toEqual([undefined, undefined, [0], { 0: 'Marc', 1: 'Anna' }]);
    const { numero } = s.tourDeCampagne!;
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.numero, 'Marc joue la suite').toBe(numero + 1);
  });

  it('les bandes des autres joueurs sont des rivales ; la dernière gagne et ferme la partie à tous', () => {
    const { o } = sessionAuxFins();
    tuer(o, 'g1', 'g2');
    expect(recap(o), 'l’IA morte, Anna reste une rivale').toBeNull();
    tuer(o, 'anna', 'garde');
    expect(recap(o), 'la fin perdue d’Anna passe avant la victoire de Marc').toBe('Plus personne');
    valider(o);
    expect(recap(o)).toBe('La dernière bande');
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('la cité tenue par Anna deux tours : sa victoire ferme la partie à tous', () => {
    const { o } = sessionAuxFins();
    prendre(JALOUSE, D, E);
    tourDeTenue(o);
    expect(o.partie.etat().finsAtteintes).toEqual({});
    tourDeTenue(o);
    expect([recap(o), o.partie.etat().finsAtteintes, geste(o, 'resoudreLeTour')]).toEqual(['Maîtres de la cité', { 1: 'cite-prise' }, { motif: 'campagneFinie' }]);
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('à la date programmée avant la session, chacun la lit : celle qui n’est pas en tête est perdue, l’autre gagne', () => {
    const { o } = sessionAuxFins(() => effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('date') } as unknown as Effect));
    prendre(LIGUE, A, B, C, D);
    tourDeTenue(o);
    expect(recap(o)).toBe('Date perdue');
    valider(o);
    expect(recap(o)).toBe('Date gagnée');
  });

  it('la fin perdue de Marc laisse le groupe à la bande d’Anna, ses héros et ses places à son siège', () => {
    const { o, bande, groupe, anna } = sessionAuxFins();
    poser('de-marc');
    poser('d-anna', 'anna');
    effet({ type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', quand: { kind: 'flag', expr: 'fini' } } as unknown as Effect);
    aLaBande({ op: 'px', amount: 500 } as GameOp, 'anna');
    tuer(o, 'meneur', 'second', 'tiers');
    expect(recap(o)).toBe('Plus personne');
    valider(o);
    const s = o.partie.etat();
    expect([s.compagnieDuGroupe, engages(o), s.net.mySeat, s.lieuOuvert, compagnieParId(s, groupe), s.clotureConsommee]).toEqual([bande, ['anna', 'garde'], 0, true, undefined, false]);
    expect([s.flags, s.objectives, siegeDe(s, 'anna'), siegeDeLaCompagnie(s, bande)]).toEqual([{ 'd-anna': true }, [], 1, 1]);
    expect(emplacementsDuGroupe(s).map((e) => [e.siege, e.proprietaire])).toEqual([[1, 1], [1, 1], [1, null], [1, null]]);
    expect(anna.envoyer('acheterLaCaracteristique', 'anna', 'endurance')).toBeNull();
    expect(membreParId(o.partie.etat(), 'anna')!.xp, 'ses PX, dépensés par sa session').toBeLessThan(membreParId(s, 'anna')!.xp!);
    const { numero } = s.tourDeCampagne!;
    expect(typeof lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBe('object');
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.numero, 'Anna joue la suite').toBe(numero + 1);
  });

  it('un coffre `unique` fouillé par la bande partie ne se fouille plus par la suivante, au même lieu', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const fouille = { id: 'fouiller', unique: true, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 50 }] } } };
    scenes[1].entities.push({ id: 'coffre', kind: 'prop', pos: { x: 2, y: 1 }, label: 'Coffre', decor: { id: 'coffre' }, usable: { actions: [fouille] } } as never);
    const o = tenue(ouvrirLeLancement(ENTREES, JEU_A_RESERVE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[1].id, null), () => {}));
      o.partie.etat().recruterLeHeros(engage('meneur'));
    jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never);
    const bande = poserSous(o, 'Bande d’Anna', ['anna', 'garde'], B, JALOUSE, undefined);
    o.partie.etat().ouvrirLeLieu();
    ouvrirLaSession(o, 'Marc', 'Anna');
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    const px = (id: string) => effectifDeLaCompagnie(o.partie.etat(), id).map((h) => h.xp ?? 0);
    const fouiller = () => {
      geste(o, 'fenetreFermer', 'ecranDuLieu');
      const refus = geste(o, 'jouerAction', 'coffre', 'fouiller');
      draineCascade(() => o.partie.etat());
      o.partie.etat().ouvrirLeLieu();
      return refus;
    };
    const groupe = o.partie.etat().compagnieDuGroupe;
    const [avantMarc, avantAnna] = [px(groupe), px(bande)];
    expect([fouiller(), px(groupe)], 'prémisse : Marc le fouille').toEqual([null, avantMarc.map((n) => n + 50)]);
    tuer(o, 'meneur');
    o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
    expect(o.partie.etat().compagnieDuGroupe).toBe(bande);
    expect([fouiller(), px(bande)]).toEqual([{ motif: 'offreAbsente', action: 'Fouiller' }, avantAnna]);
  });

  it('une bande d’invité anéantie sans fin à lire quitte la partie, celle de l’hôte par l’écran de l’anéantissement', () => {
    const { o, bande, carl, groupe } = sessionDeTrois();
    geste(o, 'affecterLaCompagnieAuSiege', carl, 2);
    tuer(o, 'anna', 'garde');
    expect([o.partie.etat().partyWiped, compagnieParId(o.partie.etat(), bande), o.partie.etat().compagnieDuGroupe]).toEqual([false, undefined, groupe]);
    tuer(o, 'meneur', 'second');
    expect(o.partie.etat().partyWiped).toBe(true);
    o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
    const s = o.partie.etat();
    expect([s.partyWiped, s.screen, s.compagnieDuGroupe, engages(o), s.net.mySeat, siegeDe(s, 'carl')]).toEqual([false, 'campaign', carl, ['carl'], 0, 2]);
  });

  it('le dernier héros debout d’une bande damné : la bande est anéantie (LDB 19 l.89)', () => {
    const { o, bande } = session(A);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    tuer(o, 'garde');
    set((s: Jeu) => ecrireActeur(s, ['anna'], (h) => ({ ...h, damned: true, outOfRencontre: true })));
    checkPartyWiped(get, set);
    expect(effectifDeLaCompagnie(get(), bande).map((h) => h.id), 'son damné y reste jusqu’à son terme').toEqual(['anna', 'garde']);
    relireLesConditionsDEtat(get, set);
    expect(compagnieParId(get(), bande)).toBeUndefined();
  });

  it('un vivant dans une autre de ses compagnies : la bande n’est pas anéantie ; son dernier mort la fait quitter, toutes ses compagnies avec elle', () => {
    const { o, bande } = session(A);
    o.partie.etat().creerLaCompagnie('Seconde d’Anna', undefined);
    const seconde = o.partie.etat().compagnies.slice(-1)[0].id;
    o.partie.etat().recruterLeHeros(engage('ailleurs'), seconde);
    geste(o, 'affecterLaCompagnieAuSiege', seconde, 1);
    tuer(o, 'anna', 'garde');
    expect([compagnieParId(o.partie.etat(), bande)?.participant, o.partie.etat().partyWiped]).toEqual([1, false]);
    tuer(o, 'ailleurs');
    expect([bande, seconde].map((id) => compagnieParId(o.partie.etat(), id))).toEqual([undefined, undefined]);
  });

  it('deux victoires au même tour : chacune a son récap, PX compris, que la save garde, puis la partie se ferme', () => {
    const { o } = session(E, [{ id: 'v', titre: 'Gagné', when: { kind: 'flag', expr: 'v' } }]);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ chapitreDepuis: snapshotChapitre([...s.party, ...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))], s.gameTime) }));
    aLaBande({ op: 'px', amount: 10 } as GameOp, 'anna');
    set({ flags: { v: true }, compagnies: get().compagnies.map((c) => (c.participant === 1 ? { ...c, flags: { v: true } } : c)) });
    relireLesConditionsDEtat(get, set);
    expect([o.partie.etat().finsAtteintes, o.partie.etat().pendingChapterRecap]).toMatchObject([{ 0: 'v', 1: 'v' }, { titre: 'Gagné', px: 0 }]);
    valider(o);
    expect([o.partie.etat().clotureConsommee, o.partie.etat().victoiresLues, o.partie.etat().pendingChapterRecap]).toMatchObject([false, [0], { titre: 'Gagné', px: 20 }]);
    const save = snapshotSave(o.partie.etat(), QUAND);
    const pxDeMarc = o.partie.etat().party.map((h) => h.xp);
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
    expect(o.partie.etat().party.map((h) => h.xp), 'la séance de Marc ne se termine qu’une fois').toEqual(pxDeMarc);
    fermer(o);
    const relue = relire(save);
    expect([relue.partie.etat().victoiresLues, relue.partie.etat().pendingChapterRecap?.px]).toEqual([[0], 20]);
  });

  it('le départ d’une bande perdue se dit au journal, sans oubli ni dissolution ; ses objectifs partent avec elle', () => {
    const { o, bande } = sessionAuxFins();
    effet({ type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', quand: { kind: 'flag', expr: 'fini' } } as unknown as Effect, 'anna');
    expect(o.partie.etat().objectives.map((x) => x.porteur)).toEqual([{ compagnie: bande }]);
    tuer(o, 'anna', 'garde');
    valider(o);
    const faits = faitsDuTour(o).filter((f) => 'compagnie' in f && f.compagnie.id === bande);
    expect(faits.map((f) => f.genre).slice(-1)).toEqual(['bande-partie']);
    expect(faits.some((f) => f.genre === 'oubli' || f.genre === 'dissolution')).toBe(false);
    const { journal } = o.partie.etat();
    expect(redigerLEntree(journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'bande-partie')!)).toBe('Bande d’Anna quitte la partie.');
    expect([o.partie.etat().objectives, o.partie.etat().objectifsSoldes], 'ni en cours, ni échoués').toEqual([[], []]);
    expect(typeof lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBe('object');
  });
});

describe('la save d’une session', () => {
  it('se rouvre hors ligne ; la session rouverte, le joueur rattaché à son participant retrouve sa bande et ses drapeaux', () => {
    const { o, bande, groupe } = session();
    poser('indice', 'anna');
    tenirAuSiege(o, 0);
    const save = snapshotSave(o.partie.etat(), QUAND);
    fermer(o);
    const r = relire(save);
    const s = r.partie.etat();
    expect([s.net, siegeDeLaCompagnie(s, bande), bandesDesJoueurs(s).map((b) => b.participant)]).toEqual([initialNet(), 0, [0, 1]]);
    expect(s.tourDeCampagne!.ordres[groupe], 'l’ordre de Marc est gardé').toEqual(TENIR);
    ouvrirLaSession(r, 'Marc', 'Berthe', 'Anna');
    expect(geste(r, 'affecterLeParticipantAuSiege', 1, 2)).toBeNull();
    expect([siegeDeLaCompagnie(r.partie.etat(), bande), drapeaux(r, bande), siegesEnAttente(r.partie.etat())]).toEqual([2, { indice: true }, [2]]);
  });

  it('un participant inconnu de la campagne est refusé, à une compagnie comme à une minuterie', () => {
    const { o, bande } = session();
    effet({ type: 'delayedEffect', afterDays: 9, flow: lever('loin') } as unknown as Effect);
    const save = snapshotSave(o.partie.etat(), QUAND);
    const lue = (data: object) => lireSave(JSON.stringify({ ...save, data: { ...save.data, ...data } }), null, composerLeJeu({ regles: {} }));
    const compagnie = (participant: unknown) => lue({ compagnies: save.data.compagnies.map((c) => (c.id === bande ? { ...c, participant } : c)) });
    const minuterie = (participant: unknown) => lue({ scheduledEffects: save.data.scheduledEffects.map((e) => ({ ...e, participant })) });
    for (const sous of [compagnie, minuterie]) {
      expect(typeof sous(1)).toBe('object');
      expect([2, -1, 1.5, 'Anna'].map(sous)).toEqual(['sceneInvalide', 'sceneInvalide', 'sceneInvalide', 'sceneInvalide']);
    }
  });

  it('trois tours à deux sièges, Marc attaqué par l’IA, Anna en marche, la partie sauvée et relue au milieu', () => {
    const premiere = session(B);
    let { anna } = premiere;
    let o: PartieAuGroupe = premiere.o;
    const [{ compagnie: groupe }, { compagnie: bande }] = bandesDesJoueurs(o.partie.etat());
    const jouerLeTour = (ordreDAnna: object) => {
      tenirAuSiege(o, 0);
      expect(anna.envoyer('ordonner', bande, ordreDAnna)).toBeNull();
      resoudre(o);
      while (o.partie.etat().tourDeCampagne!.rencontres.length) {
        const d = ouvrirLaRencontre(o, JEU_A_RESERVE);
        rendreLaRencontreJouee(o, d, jouerLeCombat(d, [d.lancement]).issue);
        draineCascade(() => o.partie.etat());
        batailles++;
      }
    };
    let batailles = 0;
    const versD = { verbe: 'deplacer', route: 'route-2', vers: { lieu: D }, mode: 'pied' };
    jouerLeTour(versD);
    expect([batailles, compagnieParId(o.partie.etat(), bande)!.position]).toEqual([1, { lieu: D }]);
    const save = snapshotSave(o.partie.etat(), QUAND);
    fermer(o);
    o = relire(save);
    ouvrirLaSession(o, 'Marc', 'Anna');
    geste(o, 'affecterLeParticipantAuSiege', 1, 1);
    anna = rejoindre(o, 1);
    jouerLeTour({ ...versD, route: 'route-3', vers: { lieu: E } });
    jouerLeTour(TENIR);
    const s = o.partie.etat();
    expect([s.tourDeCampagne!.numero, compagnieParId(s, bande)!.position, siegeDeLaCompagnie(s, bande), siegeDeLaCompagnie(s, groupe)]).toEqual([4, { lieu: E }, 1, 0]);
  }, 180_000);
});
