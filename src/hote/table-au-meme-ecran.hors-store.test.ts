/**
 * LA TABLE AU MÊME ÉCRAN JOUÉE PAR L'HÔTE (MyEdO/game#5325, MyEdO/game#6355) : deux sièges, une compagnie chacun, et une
 * compagnie de l'IA. Chaque siège tient sa compagnie par son participant, la donne au groupe quand il a la main, et une
 * save prise en plein tour les retrouve sans réattribution. Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`).
 */
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from './partie';
import { bibliothequeDeLHote, composerLeJeu, remplacerLaBibliotheque } from './catalogue';
import { jouerLeCombat } from './combat';
import { ouvrirLaRencontre, rendreLaRencontreJouee } from './tour';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bourseOf } from '../engine/bourse';
import { dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { tenantDe } from '../engine/factions';
import { FACTIONS_DES_CRANS, GUILDE, JALOUSE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { GameOp } from '../engine/ops';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { RaisonDuRefus } from '../engine/journal';
import type { Jeu } from '../noyau/etat';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { snapshotChapitre } from '../noyau/chapitreRecap';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { engage } from '../noyau/creation/engagement.testkit';
import { garanti } from '../lib/garanti';
import { jeuBranche } from '../noyau/branchement';
import { applyEffects, runFlow, relireLesConditionsDEtat } from '../noyau/combatEffects';
import { draineCascade } from '../noyau/cascade.testkit';
import { imposerLesD100 } from '../noyau/battleRng.testkit';
import { runDailyUpkeep } from '../noyau/upkeep';
import { jouerLaCompagnie } from '../noyau/partyFlow';
import { creerLeSalon } from './coop/salon';
import { portsDuTest, roomOuverte, stockageEnMap } from './coop/relay.testkit';
import { redigerLEntree } from './journal';
import { humanizeRefus } from '../noyau/codex/refus';
import { preferenceDef } from '../noyau/preferences';
import { tableAuMemeEcran } from '../noyau/tableAuMemeEcran';
import { jouerLesGestesAttendus } from './rencontre';
import { compagnieParId, effectifDeLaCompagnie, membreParId } from '../noyau/compagnies';
import { checkPartyWiped } from '../noyau/partyWipe';
import { ecrireActeur } from '../noyau/monde/combatants';
import { acheterAuPanier } from '../noyau/marchand.testkit';
import { siegesRequis } from '../noyau/netOwnership';
import { emplacementsDuGroupe, siegeDe, siegeDeLaCompagnie, siegesOfferts } from '../noyau/sieges';
import { lireSave, refusDeSauvegarde, snapshotSave, type SaveGame } from '../noyau/persistance/save';
import { ordresDuSiege, rencontreAuxDesDuMonde, siegeQuiDoitAgir } from '../noyau/tourDeCampagne';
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
  ordonnerAuSiege,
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
const MARCHAND = 'marchand';

/** Le geste `type` du siège qui a la main, et le refus qu'il dit. */
function geste(o: PartieAuGroupe, type: string, ...args: unknown[]): RaisonDuRefus | null {
  const avant = o.partie.etat().refus;
  o.partie.envoyer({ type, args } as never);
  const { refus } = o.partie.etat();
  return refus && refus !== avant ? refus.raison : null;
}
/** Joue l'effet `e` au contexte du groupe, l'écran du lieu ouvert, et relit le monde. */
const effet = (e: Effect) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  applyEffects(get, set, [e]);
  relireLesConditionsDEtat(get, set);
};
const engages = (o: PartieAuGroupe) => o.partie.etat().party.map((h) => h.id);
/** Joue les ops du monde `ops`, l'écran du lieu ouvert. */
const duMonde = (...ops: object[]) => effet({ type: 'ops', ops } as Effect);
/** Joue l'op `op` sur chaque héros du groupe engagé. */
const auGroupe = (op: GameOp) => effet({ type: 'ops', on: 'groupe', ops: [op] } as Effect);
/** Résout le tour, et joue les séquences qu'il ouvre jusqu'à la dernière. */
function resoudre(o: PartieAuGroupe): void {
  expect(geste(o, 'resoudreLeTour')).toBeNull();
  draineCascade(() => o.partie.etat());
}
/** Donne à chaque siège qui la doit la main et ses ordres de tenir, puis résout le tour. */
function tourDeTenue(o: PartieAuGroupe): void {
  for (let s = o.partie.etat(), siege = siegeQuiDoitAgir(s); ordresDuSiege(s, siege).some((x) => !x.ordre && x.offre.length); s = o.partie.etat(), siege = siegeQuiDoitAgir(s)) {
    if (s.net.mySeat !== siege) expect(geste(o, 'passerLaMain', siege)).toBeNull();
    for (const x of ordresDuSiege(o.partie.etat(), siege)) ordonnerAuSiege(o, x.compagnie, TENIR);
  }
  resoudre(o);
}
/** Ce que porte chaque membre de la compagnie `id`. */
const corps = (o: PartieAuGroupe, id: string) => structuredClone(effectifDeLaCompagnie(o.partie.etat(), id));

/** Le groupe (« meneur », « second » en réserve) à l'écran du lieu B, la bande d'Anna (« anna », « garde ») en C, une
 *  compagnie de l'IA de la guilde en `adversaire`, un marchand à la scène du groupe ; la campagne finit par `clotures`. */
function campagne(adversaire: string, clotures: ClotureBlock[] = []) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  scenes[0].entities.push({ id: MARCHAND, kind: 'personnage', creature: { id: 'humain' }, pos: { x: 5, y: 5 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  const o = ouvrirLeLancement(ENTREES, JEU_A_RESERVE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: { ...emptyNarratif(), clotures } }, [], scenes[0].id, null), () => {});
  poserSous(o, 'Gardes', ['g1', 'g2'], adversaire, GUILDE, 'teneurs');
  o.partie.etat().recruterLeHeros(engage('meneur'));
  o.partie.etat().recruterLeHeros(engage('second'));
  o.partie.etat().mettreEnReserve('second');
  jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  const bande = poserSous(o, 'Bande d’Anna', ['anna', 'garde'], C, LIGUE, undefined);
  o.partie.etat().ouvrirLeLieu();
  return { o, bande, groupe: o.partie.etat().compagnieDuGroupe };
}
/** La table de Marc et d'Anna, Anna au siège 1 avec sa bande ; `avant` joué avant son ouverture. */
function table(adversaire: string = E, clotures: ClotureBlock[] = [], avant: () => void = () => {}) {
  const c = campagne(adversaire, clotures);
  avant();
  expect(geste(c.o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna'])).toBeNull();
  expect(geste(c.o, 'affecterLaCompagnieAuSiege', c.bande, 1)).toBeNull();
  return c;
}
/** La campagne à trois joueurs, la bande de Carl (« carl ») créée avant la table de Marc, Anna et Carl. */
function tableDeTrois() {
  const { o, bande } = campagne(E);
  o.partie.etat().creerLaCompagnie('Bande de Carl', undefined);
  const carl = o.partie.etat().compagnies.slice(-1)[0].id;
  o.partie.etat().recruterLeHeros(engage('carl'), carl);
  geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna', 'Carl']);
  geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
  return { o, bande, carl };
}
/** Le réseau d'une session en ligne ouverte par l'hôte de `o`. */
const passerEnLigne = (o: PartieAuGroupe) =>
  o.partie.etat().poserLeReseau({ ...o.partie.etat().net, mySeat: 0, roomCode: 'ABC234', seatNames: { 0: 'Marc' }, participantParSiege: {} });
const relire = (save: SaveGame): PartieAuGroupe => {
  const lue = lireSave(JSON.stringify(save), null, composerLeJeu({ regles: {} }));
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return rouvrirLaSauvegarde(lue, JEU_A_RESERVE, () => {});
};

describe('ouvrir la table au même écran', () => {
  it('se refuse sans deux joueurs nommés, sans réserve, ou déjà ouverte ; ouverte, la main est au siège 0, qui tient le groupe', () => {
    const { o, groupe } = campagne(E);
    try {
      expect(geste(o, 'passerLaMain', 0)).toEqual({ motif: 'sansTableAuMemeEcran' });
      expect(geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc'])).toEqual({ motif: 'nomsDeLaTable' });
      expect(geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', ' '])).toEqual({ motif: 'nomsDeLaTable' });
      expect(o.partie.etat().net.mode).toBe('local');
      expect(geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna'])).toBeNull();
      const s = o.partie.etat();
      expect([s.net.mode, s.net.roomCode, s.net.mySeat, s.net.seatNames]).toEqual(['hote', null, 0, { 0: 'Marc', 1: 'Anna' }]);
      expect([s.participantsDeCampagne, compagnieParId(s, groupe)!.participant]).toEqual([[{ id: 1, nom: 'Anna' }], 0]);
      expect(geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna'])).toEqual({ motif: 'tableDejaOuverte' });
      expect(geste(o, 'passerLaMain', 1), 'Anna n’a encore aucune compagnie').toEqual({ motif: 'siegeSansCompagnie' });
      expect(geste(o, 'passerLaMain', 2)).toEqual({ motif: 'siegeHorsDeLaTable' });
    } finally {
      o.partie.fermer();
    }
    const sansReserve = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes: [sceneDu(A)], worldMap: null, narratif: emptyNarratif() }, [], `scene-${A}`, null), () => {});
    try {
      expect(geste(sansReserve, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna'])).toEqual({ motif: 'sansReserve' });
    } finally {
      sansReserve.partie.fermer();
    }
  });
});

describe('passer la main', () => {
  it('la main au siège 1 met sa bande au groupe, tenue par lui ; revenue au siège 0, elle rend le groupe tel qu’il était', () => {
    const { o, bande, groupe } = table();
    try {
      const avant = o.partie.etat();
      expect(geste(o, 'passerLaMain', 1)).toBeNull();
      const s = o.partie.etat();
      expect([s.net.mySeat, s.compagnieDuGroupe, engages(o), s.lieuOuvert]).toEqual([1, bande, ['anna', 'garde'], true]);
      expect([siegeDe(s, 'anna'), siegeDeLaCompagnie(s, bande), siegeDe(s, 'meneur'), siegeDeLaCompagnie(s, groupe)]).toEqual([1, 1, 0, 0]);
      expect([siegesRequis(s), emplacementsDuGroupe(s).map((e) => [e.siege, e.proprietaire])], 'seule Anna valide et remplit son groupe').toEqual([[1], [[1, 1], [1, 1], [1, null], [1, null]]]);
      expect(geste(o, 'passerLaMain', 0)).toBeNull();
      const apres = o.partie.etat();
      expect([apres.net.mySeat, apres.compagnieDuGroupe, engages(o)], 'le second reste en réserve').toEqual([0, groupe, ['meneur']]);
      expect(apres.party).toEqual(avant.party);
      expect(compagnieParId(apres, groupe)).toEqual(compagnieParId(avant, groupe));
    } finally {
      o.partie.fermer();
    }
  });

  it('les drapeaux, les objectifs et la bourse du siège 0 ne sont pas ceux du siège 1', () => {
    const { o, groupe } = table();
    const porteurs = () => o.partie.etat().objectives.map((x) => [x.id, x.porteur]);
    try {
      effet({ type: 'setFlag', flag: 'secret', value: true } as Effect);
      effet({ type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', quand: { kind: 'flag', expr: 'fini' } } as Effect);
      expect(porteurs()).toEqual([['quete', undefined]]);
      geste(o, 'passerLaMain', 1);
      expect(o.partie.etat().flags).toEqual({});
      expect(porteurs()).toEqual([['quete', { compagnie: groupe }]]);
      effet({ type: 'setFlag', flag: 'indice', value: true } as Effect);
      geste(o, 'passerLaMain', 0);
      expect(o.partie.etat().flags).toEqual({ secret: true });
      expect(porteurs()).toEqual([['quete', undefined]]);
      geste(o, 'passerLaMain', 1);
      expect(o.partie.etat().flags).toEqual({ indice: true });
    } finally {
      o.partie.fermer();
    }
  });

  it('se refuse au groupe en scène, hors de l’écran de son lieu', () => {
    const { o } = table();
    try {
      geste(o, 'fenetreFermer', 'ecranDuLieu');
      expect(o.partie.etat().lieuOuvert).toBe(false);
      expect(geste(o, 'passerLaMain', 1)).toEqual({ motif: 'groupeEnScene' });
      expect(o.partie.etat().net.mySeat).toBe(0);
    } finally {
      o.partie.fermer();
    }
  });

  it('le meneur désigné par un siège le reste à son retour', () => {
    const { o } = table();
    onTestFinished(() => o.partie.fermer());
    o.partie.etat().engagerLeHeros('second');
    expect(geste(o, 'designerLeMeneur', 'second')).toBeNull();
    geste(o, 'passerLaMain', 1);
    expect(o.partie.etat().meneurChoisi).toBeNull();
    geste(o, 'passerLaMain', 0);
    expect(o.partie.etat().meneurChoisi).toBe('second');
  });

  it('un déclencheur `once` joué par Marc ne se rejoue pas pour Anna, au même lieu', () => {
    const ouverture = { id: 'ouverture', rect: { x: 0, y: 0, w: 6, h: 6 }, once: true, flow: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 50 }] } },
      { kind: 'effet', effet: { type: 'delayedEffect', afterDays: 194, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'mittherbst', value: true } } } },
    ] } };
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l, true, l === B ? [ouverture] as never : []));
    const o = ouvrirLeLancement(ENTREES, JEU_A_RESERVE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[1].id, null), () => {});
    onTestFinished(() => o.partie.fermer());
    o.partie.etat().recruterLeHeros(engage('meneur'));
    jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never);
    const bande = poserSous(o, 'Bande d’Anna', ['anna', 'garde'], B, JALOUSE, undefined);
    o.partie.etat().ouvrirLeLieu();
    geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna']);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    const px = (id: string) => effectifDeLaCompagnie(o.partie.etat(), id).map((h) => h.xp ?? 0);
    const explorer = () => {
      geste(o, 'fenetreFermer', 'ecranDuLieu');
      const { x, y } = o.partie.etat().partyPos;
      expect(geste(o, 'deplacerLeGroupe', { x: x > 2 ? x - 1 : x + 1, y })).toBeNull();
      o.partie.etat().ouvrirLeLieu();
    };
    const [avantMarc, avantAnna] = [px(o.partie.etat().compagnieDuGroupe), px(bande)];
    explorer();
    expect([px(o.partie.etat().compagnieDuGroupe), o.partie.etat().scheduledEffects.length], 'prémisse : Marc le joue').toEqual([avantMarc.map((n) => n + 50), 1]);
    expect(geste(o, 'passerLaMain', 1)).toBeNull();
    explorer();
    expect([px(bande), o.partie.etat().scheduledEffects.length]).toEqual([avantAnna, 1]);
  });

  it('une bande hérite des drapeaux déjà posés de la partie, à l’ouverture de la table et à son attribution', () => {
    const { o, bande } = campagne(E);
    onTestFinished(() => o.partie.fermer());
    effet({ type: 'setFlag', flag: 'avant-la-table', value: true } as Effect);
    geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna']);
    effet({ type: 'setFlag', flag: 'avant-l-attribution', value: true } as Effect);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    effet({ type: 'setFlag', flag: 'apres', value: true } as Effect);
    geste(o, 'passerLaMain', 1);
    expect(o.partie.etat().flags).toEqual({ 'avant-la-table': true, 'avant-l-attribution': true });
    const s = { ...o.partie.etat(), flags: { chapitre: true } };
    expect(compagnieParId(tableAuMemeEcran({ ...s, compagnieDuGroupe: s.compagnies[0].id }, ['Marc', 'Anna']), bande)!.flags, 'rouverte, la bande d’Anna garde les siens et hérite des neufs').toMatchObject({ chapitre: true });
  });

  it('un coffre `unique` fouillé par Marc ne se fouille plus par Anna, au même lieu', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const fouille = { id: 'fouiller', unique: true, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 50 }] } } };
    scenes[1].entities.push({ id: 'coffre', kind: 'prop', pos: { x: 2, y: 1 }, label: 'Coffre', decor: { id: 'coffre' }, usable: { actions: [fouille] } } as never);
    const o = ouvrirLeLancement(ENTREES, JEU_A_RESERVE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[1].id, null), () => {});
    onTestFinished(() => o.partie.fermer());
    o.partie.etat().recruterLeHeros(engage('meneur'));
    jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never);
    const bande = poserSous(o, 'Bande d’Anna', ['anna', 'garde'], B, JALOUSE, undefined);
    const groupe = o.partie.etat().compagnieDuGroupe;
    o.partie.etat().ouvrirLeLieu();
    geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna']);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    const px = (id: string) => effectifDeLaCompagnie(o.partie.etat(), id).map((h) => h.xp ?? 0);
    const fouiller = () => {
      geste(o, 'fenetreFermer', 'ecranDuLieu');
      const refus = geste(o, 'jouerAction', 'coffre', 'fouiller');
      draineCascade(() => o.partie.etat());
      o.partie.etat().ouvrirLeLieu();
      return refus;
    };
    const [avantMarc, avantAnna] = [px(groupe), px(bande)];
    expect([fouiller(), px(groupe)], 'prémisse : Marc le fouille').toEqual([null, avantMarc.map((n) => n + 50)]);
    expect(geste(o, 'passerLaMain', 1)).toBeNull();
    expect([fouiller(), px(bande)]).toEqual([{ motif: 'offreAbsente', action: 'Fouiller' }, avantAnna]);
  });

  it('une bande réattribuée à son joueur n’hérite de rien ; celle qui change de joueur hérite de l’ancien', () => {
    const { o, bande, carl } = tableDeTrois();
    onTestFinished(() => o.partie.fermer());
    effet({ type: 'setFlag', flag: 'secret-de-Marc', value: true } as Effect);
    expect(geste(o, 'affecterLaCompagnieAuSiege', bande, 1)).toBeNull();
    geste(o, 'passerLaMain', 1);
    expect(o.partie.etat().flags).toEqual({});
    effet({ type: 'setFlag', flag: 'secret-d-Anna', value: true } as Effect);
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    geste(o, 'passerLaMain', 2);
    expect(o.partie.etat().flags, 'la bande de Carl était à Marc').toEqual({ 'secret-de-Marc': true });
  });

  it('la seconde compagnie de Marc d’avant la table est à Marc : Anna ne l’ordonne ni ne la joue', () => {
    const { o, bande } = campagne(E);
    onTestFinished(() => o.partie.fermer());
    o.partie.etat().creerLaCompagnie('Relève de Marc', undefined);
    const releve = o.partie.etat().compagnies.slice(-1)[0].id;
    o.partie.etat().recruterLeHeros(engage('v1'), releve);
    geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna']);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    const gardes = o.partie.etat().compagnies.find((c) => c.label === 'Gardes')!;
    expect([compagnieParId(o.partie.etat(), releve)!.participant, gardes.participant], 'l’IA garde les siennes').toEqual([0, undefined]);
    geste(o, 'passerLaMain', 1);
    expect(ordresDuSiege(o.partie.etat(), 1).map((x) => x.compagnie)).toEqual([bande]);
    expect(geste(o, 'fenetreChoisir', 'ecranDuLieu', 'jouer', releve)).toEqual({ motif: 'compagnieDUnSiege', compagnie: 'Relève de Marc', siege: 'Marc' });
    o.partie.etat().creerLaCompagnie('Seconde d’Anna', undefined);
    const seconde = o.partie.etat().compagnies.slice(-1)[0].id;
    geste(o, 'passerLaMain', 0);
    geste(o, 'affecterLaCompagnieAuSiege', seconde, null);
    expect(compagnieParId(o.partie.etat(), seconde)!.participant, 'rendue au siège du monde, elle est à celui qui a la main').toBe(0);
  });

  it.each(['passerLaMain', 'jouer'])('entre minuit et l’aube, chaque dormeur fait une nuit et une seule, la compagnie du groupe changée entre les deux (%s)', (passage) => {
    const { o, bande } = table();
    onTestFinished(() => o.partie.fermer());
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
    if (passage === 'jouer') jouerLaCompagnie(get, set, bande);
    else expect(geste(o, 'passerLaMain', 1)).toBeNull();
    jusquA(aube);
    jusquA(aube + 120);
    expect(nuits.filter((id) => !['g1', 'g2'].includes(id)).sort(), 'hors des Gardes de l’IA').toEqual(['anna', 'garde', 'meneur', 'second']);
    expect([get().lastUpkeepDay, get().derniereAubeDeLaReserve]).toEqual([jour + 2, jour + 2]);
  });
});

describe('qui a la main', () => {
  it('le siège qui doit un ordre, puis l’autre ; chacun ne lit que les siens, et le tour attend le dernier', () => {
    const { o, bande, groupe } = table();
    const main = () => siegeQuiDoitAgir(o.partie.etat());
    try {
      expect(main()).toBe(0);
      ordonnerAuSiege(o, groupe, TENIR);
      expect(main(), 'Marc a ordonné, Anna doit').toBe(1);
      expect(geste(o, 'resoudreLeTour')).toMatchObject({ motif: 'ordresAttendus', sieges: ['Anna'] });
      geste(o, 'passerLaMain', 1);
      expect(main()).toBe(1);
      expect(ordresDuSiege(o.partie.etat(), 1).map((x) => x.compagnie), 'aucun ordre de Marc').toEqual([bande]);
      ordonnerAuSiege(o, bande, TENIR);
      expect(main(), 'personne ne doit plus rien').toBe(1);
      const { numero } = o.partie.etat().tourDeCampagne!;
      resoudre(o);
      expect(o.partie.etat().tourDeCampagne!.numero).toBe(numero + 1);
    } finally {
      o.partie.fermer();
    }
  });

  it('la rencontre d’Anna appelle Anna ; la main passée, elle s’ouvre à son groupe', () => {
    const { o, bande, groupe } = table(C);
    try {
      ordonnerAuSiege(o, groupe, TENIR);
      geste(o, 'passerLaMain', 1);
      ordonnerAuSiege(o, bande, TENIR);
      geste(o, 'passerLaMain', 0);
      resoudre(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ lieu: { lieu: C } }]);
      expect(siegeQuiDoitAgir(o.partie.etat())).toBe(1);
      expect(geste(o, 'passerLaMain', 1)).toBeNull();
      expect(siegeQuiDoitAgir(o.partie.etat())).toBe(1);
      const derivee = ouvrirLaRencontre(o, JEU_A_RESERVE);
      try {
        const s = derivee.partie.etat();
        expect([s.compagnieDuGroupe, s.party.map((h) => h.id), s.net.mySeat]).toEqual([bande, ['anna', 'garde'], 1]);
        expect(siegeDe(s, 'anna')).toBe(1);
      } finally {
        derivee.partie.fermer();
      }
    } finally {
      o.partie.fermer();
    }
  });
});

describe('la save d’une table', () => {
  it('prise en plein tour à la main du siège 1, elle rend à chaque siège sa compagnie et rejoue le même tour', () => {
    const { o, bande, groupe } = table();
    const suite = (p: PartieAuGroupe) => {
      ordonnerAuSiege(p, bande, TENIR);
      resoudre(p);
      const { compagnies, party, tourDeCampagne, objectives, flags } = p.partie.etat();
      return structuredClone({ compagnies, party, tourDeCampagne, objectives, flags });
    };
    let rouverte: PartieAuGroupe | null = null;
    let save: SaveGame;
    let attendue: ReturnType<typeof suite>;
    try {
      effet({ type: 'setFlag', flag: 'secret', value: true } as Effect);
      ordonnerAuSiege(o, groupe, TENIR);
      geste(o, 'passerLaMain', 1);
      expect(refusDeSauvegarde(o.partie.etat()), 'la main du siège 1 écrit la save').toBeNull();
      save = snapshotSave(o.partie.etat(), QUAND);
      attendue = suite(o);
    } finally {
      o.partie.fermer();
    }
    try {
      rouverte = relire(save);
      const s = rouverte.partie.etat();
      expect([s.net.mode, s.net.roomCode, s.net.mySeat]).toEqual(['hote', null, 1]);
      expect([siegeDeLaCompagnie(s, bande), siegeDeLaCompagnie(s, groupe), siegeQuiDoitAgir(s)]).toEqual([1, 0, 1]);
      expect(s.tourDeCampagne!.ordres[groupe], 'l’ordre de Marc est gardé').toEqual(TENIR);
      expect(suite(rouverte)).toEqual(attendue);
      expect(geste(rouverte, 'passerLaMain', 0)).toBeNull();
      expect([engages(rouverte), rouverte.partie.etat().flags]).toEqual([['meneur'], { secret: true }]);
    } finally {
      rouverte?.partie.fermer();
    }
  });

  it('une compagnie d’un participant inconnu de la campagne est refusée ; une partie solo se rouvre solo', () => {
    const { o, bande } = table();
    let save: SaveGame;
    try {
      save = snapshotSave(o.partie.etat(), QUAND);
    } finally {
      o.partie.fermer();
    }
    const sous = (participant: unknown) => lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies.map((c) => (c.id === bande ? { ...c, participant } : c)) } }), null, composerLeJeu({ regles: {} }));
    expect(typeof sous(1)).toBe('object');
    for (const participant of [2, -1, 1.5, 'Anna']) expect(sous(participant), String(participant)).toBe('sceneInvalide');
    const solo = campagne(E);
    try {
      const rouverte = relire(snapshotSave(solo.o.partie.etat(), QUAND));
      expect(rouverte.partie.etat().net.mode).toBe('local');
      rouverte.partie.fermer();
    } finally {
      solo.o.partie.fermer();
    }
  });
});

describe('la rencontre après la main', () => {
  it.each([[0, B], [1, C]] as const)('attaqué par l’IA, le siège %i la joue de bout en bout : corps, PX, butin et lieu à sa compagnie, rien à l’autre', (siege, lieu) => {
    const { o, bande, groupe } = table(lieu);
    onTestFinished(() => o.partie.fermer());
    const [sienne, autre] = siege === 0 ? [groupe, bande] : [bande, groupe];
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ lieu: { lieu } }]);
    expect(siegeQuiDoitAgir(o.partie.etat())).toBe(siege);
    geste(o, 'passerLaMain', 1 - siege);
    expect(() => ouvrirLaRencontre(o, JEU_A_RESERVE), 'l’autre siège ne l’ouvre pas').toThrow();
    expect(geste(o, 'passerLaMain', siege)).toBeNull();
    const avant = [corps(o, sienne), corps(o, autre)];

    const derivee = ouvrirLaRencontre(o, JEU_A_RESERVE);
    const d = derivee.partie;
    expect([d.etat().net.mySeat, d.etat().compagnieDuGroupe, d.etat().party.map((h) => siegeDe(d.etat(), h.id))]).toEqual([siege, sienne, d.etat().party.map(() => siege)]);
    const tenants = new Set<number>();
    const { issue } = jouerLeCombat(derivee, [derivee.lancement], { surVidage: () => { tenants.add(siegeQuiDoitAgir(d.etat())); } });
    expect([...tenants], 'chaque fenêtre, fouille comprise, au siège qui joue la bataille').toEqual([siege]);
    auGroupe({ op: 'px', amount: 40 } as GameOp);
    const { rapport } = rendreLaRencontreJouee(o, derivee, issue);
    draineCascade(() => o.partie.etat());

    const s = o.partie.etat();
    expect(s.tourDeCampagne!.rencontres).toEqual([]);
    expect([s.compagnieDuGroupe, s.party], 'le groupe engagé est celui du rapport').toEqual([sienne, rapport.party]);
    const apres = corps(o, sienne);
    expect(apres.map((h) => h.id).sort()).toEqual(avant[0].map((h) => h.id).sort());
    expect(apres.map((h) => h.wounds.current), 'ses Blessures').not.toEqual(avant[0].map((h) => h.wounds.current));
    expect(s.party.map((h) => (h.xp ?? 0) - (avant[0].find((x) => x.id === h.id)!.xp ?? 0)), 'ses PX').toEqual(s.party.map(() => 40));
    expect(corps(o, autre), 'rien à l’autre bande').toEqual(avant[1]);
    if (issue === 'victoire') expect(tenantDe(s, { lieu })).toEqual({ faction: { id: LIGUE } });
  }, 120_000);

  it('deux compagnies au siège 0 : l’affaire de celle qui n’est pas au groupe ne se tire pas aux dés, la main la met d’abord au groupe', () => {
    const { o, groupe } = table(C);
    onTestFinished(() => o.partie.fermer());
    effet({ type: 'setFlag', flag: 'secret', value: true } as Effect);
    o.partie.etat().creerLaCompagnie('Seconde bande', undefined);
    const seconde = o.partie.etat().compagnies.slice(-1)[0];
    expect(seconde.participant, 'au participant du siège qui a la main').toBe(0);
    o.partie.etat().recruterLeHeros(engage('lieutenant'), seconde.id);
    o.partie.etat().creerLaCompagnie('Autres gardes', 'teneurs');
    const gardes = o.partie.etat().compagnies.slice(-1)[0];
    o.partie.etat().recruterLeHeros(engage('g3'), gardes.id);
    for (const [compagnie, faction] of [[{ id: seconde.id }, LIGUE], [{ id: gardes.id }, GUILDE]] as const) {
      duMonde({ op: 'deplacerCompagnie', compagnie, vers: { lieu: { id: D } } }, { op: 'changerDeFaction', compagnie, faction: { id: faction } });
    }
    tourDeTenue(o);
    geste(o, 'passerLaMain', 0);
    expect([o.partie.etat().compagnieDuGroupe, rencontreAuxDesDuMonde(o.partie.etat(), [seconde.id, gardes.id])], 'elle est au joueur, pas aux dés').toEqual([groupe, false]);
    const enD = () => o.partie.etat().tourDeCampagne!.rencontres[0];
    if ('lieu' in enD() && (enD() as { lieu: { lieu: string } }).lieu.lieu === C) {
      const s = o.partie.etat();
      expect(geste(o, 'passerLaMain', 1)).toBeNull();
      const d = ouvrirLaRencontre(o, JEU_A_RESERVE);
      rendreLaRencontreJouee(o, d, jouerLeCombat(d, [d.lancement]).issue);
      draineCascade(() => o.partie.etat());
      expect(s.net.mode).toBe('hote');
    }
    expect(enD()).toMatchObject({ lieu: { lieu: D } });
    geste(o, 'passerLaMain', 0);
    const s = o.partie.etat();
    expect([rencontreAuxDesDuMonde(s), siegeQuiDoitAgir(s), s.compagnieDuGroupe, engages(o)]).toEqual([false, 0, seconde.id, ['lieutenant']]);
    expect([s.flags, siegeDeLaCompagnie(s, groupe)], 'les drapeaux suivent le joueur').toEqual([{ secret: true }, 0]);
    ouvrirLaRencontre(o, JEU_A_RESERVE).partie.fermer();
  }, 120_000);
});

describe('le Test d’un réserviste de l’autre siège (MyEdO/game#6356)', () => {
  it('s’ouvre à l’écran au nom de son siège, la main restée où elle est ; joué, le tour reprend', () => {
    const { o, bande } = table();
    onTestFinished(() => o.partie.fermer());
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const { numero } = o.partie.etat().tourDeCampagne!;
    for (const [siege, id] of [[0, o.partie.etat().compagnieDuGroupe], [1, bande]] as const) {
      geste(o, 'passerLaMain', siege);
      ordonnerAuSiege(o, id, TENIR);
    }
    geste(o, 'passerLaMain', 0);
    expect(geste(o, 'resoudreLeTour')).toBeNull();
    const vus = new Set<number>();
    const voir = (s: Jeu) => {
      if (s.pendingCascade) vus.add(siegeQuiDoitAgir(s));
      return null;
    };
    expect(jouerLesGestesAttendus(o, [], {}, voir), 'aucun geste ne reste fermé à l’écran').toEqual({ fenetre: 'ecranDuLieu' });
    expect(vus, 'le Test de la bande d’Anna attend Anna').toContain(1);
    expect([o.partie.etat().net.mySeat, o.partie.etat().tourDeCampagne!.numero]).toEqual([0, numero + 1]);
  });

  it('sa Chance se dépense au siège 1, relance et +1 DR, la main au siège 0', () => {
    const { o, bande } = table();
    onTestFinished(() => o.partie.fermer());
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true, fortune: 3 } })) } : c)) }));
    geste(o, 'passerLaMain', 1);
    ordonnerAuSiege(o, bande, TENIR);
    geste(o, 'passerLaMain', 0);
    const enTest = () => {
      const p = o.partie.etat().pendingCascade;
      const etape = p?.participants[p.cursor];
      return etape?.participants?.some((r) => ['anna', 'garde'].includes(r.id)) ? etape : undefined;
    };
    for (let n = 0; n < 4 && !enTest(); n++) {
      const s = o.partie.etat();
      for (const siege of [0, 1]) {
        if (!ordresDuSiege(s, siege).some((x) => !x.ordre && x.offre.length)) continue;
        geste(o, 'passerLaMain', siege);
        for (const x of ordresDuSiege(o.partie.etat(), siege)) ordonnerAuSiege(o, x.compagnie, TENIR);
      }
      geste(o, 'passerLaMain', 0);
      expect(geste(o, 'resoudreLeTour')).toBeNull();
      jouerLesGestesAttendus(o, [], {}, () => (enTest() ? true : null));
    }
    const [{ id }] = garanti(enTest(), 'étape', 'Test de la bande d’Anna').participants!;
    const heros = () => membreParId(o.partie.etat(), id)!;
    const rangee = () => enTest()!.participants!.find((r) => r.id === id)!;
    imposerLesD100(99, 98);
    if (!rangee().result) expect(geste(o, 'jetLancer', 'cascadeEnBande', id)).toBeNull();
    const chance = heros().fortune!;
    expect(geste(o, 'jetRelancer', 'cascadeEnBande', id)).toBeNull();
    expect([heros().fortune, rangee().result?.roll], 'la relance').toEqual([chance - 1, 98]);
    const dr = rangee().result!.sl;
    expect(geste(o, 'jetAjouterUnDR', 'cascadeEnBande', id)).toBeNull();
    expect([heros().fortune, rangee().result!.sl], 'le +1 DR').toEqual([chance - 2, dr + 1]);
    expect([siegeQuiDoitAgir(o.partie.etat()), o.partie.etat().net.mySeat, siegeDe(o.partie.etat(), id)]).toEqual([1, 0, 1]);
    expect(engages(o)).toEqual(['meneur']);
  });
});

describe('les minuteries d’une table', () => {
  const dans = (minutes: number, flow: object, plus: object = {}) => effet({ type: 'delayedEffect', afterMinutes: minutes, flow, ...plus } as unknown as Effect);
  const lever = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
  const quete = { type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', quand: { kind: 'flag', expr: 'fini' } };
  const px = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(o.partie.etat(), id).filter((h) => ['anna', 'garde', 'meneur'].includes(h.id)).map((h) => h.xp ?? 0);

  it('celle d’Anna attend sa main : ni PX, ni objectif, ni drapeau à Marc, ni départ sans elle', () => {
    const { o, bande, groupe } = table();
    onTestFinished(() => o.partie.fermer());
    geste(o, 'passerLaMain', 1);
    dans(60, { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 77 }] } }, { kind: 'effet', effet: quete }, lever('a-anna'),
    ] });
    dans(60, lever('desamorcee'), { cancelFlag: 'non' });
    effet({ type: 'setFlag', flag: 'non', value: true } as Effect);
    const avant = [px(o, bande), px(o, groupe)];
    ordonnerAuSiege(o, bande, TENIR);
    geste(o, 'passerLaMain', 0);
    ordonnerAuSiege(o, groupe, TENIR);
    resoudre(o);
    expect([px(o, bande), px(o, groupe), o.partie.etat().objectives, o.partie.etat().flags]).toEqual([...avant, [], {}]);
    expect(o.partie.etat().scheduledEffects.map((e) => e.participant)).toEqual([1, 1]);
    geste(o, 'passerLaMain', 1);
    expect([px(o, bande), px(o, groupe)]).toEqual([avant[0].map((n) => n + 77), avant[1]]);
    expect([o.partie.etat().objectives.map((x) => [x.id, x.porteur]), o.partie.etat().flags, o.partie.etat().scheduledEffects]).toEqual([[['quete', undefined]], { 'a-anna': true, non: true }, []]);
  });

  it('celle d’avant la table, et celle qu’elle programme à son tour, sont à tous', () => {
    const { o, bande, groupe } = campagne(E);
    onTestFinished(() => o.partie.fermer());
    dans(60, { kind: 'sequence', etapes: [lever('premiere'), { kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: 480, flow: lever('seconde') } }] });
    geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna']);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    tourDeTenue(o);
    expect(o.partie.etat().scheduledEffects.map((e) => e.participant)).toEqual([undefined]);
    tourDeTenue(o);
    for (const siege of [0, 1]) {
      geste(o, 'passerLaMain', siege);
      expect([o.partie.etat().compagnieDuGroupe, o.partie.etat().flags]).toEqual([[groupe, bande][siege], { premiere: true, seconde: true }]);
    }
  });

  it('un effet différé et borné d’un héros d’Anna, expiré pendant le tour, n’est pas à son combat quand elle prend la main', () => {
    const { o, bande } = table(C);
    onTestFinished(() => o.partie.fermer());
    geste(o, 'passerLaMain', 1);
    auGroupe({ op: 'delayed', afterHours: 1, forHours: 2, ops: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -20 }] } as GameOp);
    expect(o.partie.etat().scheduledEffects.map((e) => e.participant), 'chaque Flow vise son héros').toEqual([undefined, undefined]);
    ordonnerAuSiege(o, bande, TENIR);
    geste(o, 'passerLaMain', 0);
    tourDeTenue(o);
    expect([siegeQuiDoitAgir(o.partie.etat()), geste(o, 'passerLaMain', 1), o.partie.etat().scheduledEffects]).toEqual([1, null, []]);
    expect(o.partie.etat().party.map((h) => h.activeEffects ?? [])).toEqual([[], []]);
    const d = ouvrirLaRencontre(o, JEU_A_RESERVE);
    onTestFinished(() => d.partie.fermer());
    expect(d.partie.etat().party.map((h) => h.activeEffects ?? [])).toEqual([[], []]);
  });

  it('commune, ce que pose la suite de son Test est à tous, la minuterie comprise ; celle que Marc attend reste à Marc', () => {
    const { o, bande } = campagne(E);
    onTestFinished(() => o.partie.fermer());
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const issue = { kind: 'sequence', etapes: [lever('apres'), { kind: 'effet', effet: { type: 'delayedEffect', afterDays: 9, flow: lever('loin') } }] };
    dans(60, { kind: 'sequence', etapes: [lever('avant'), { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, succes: issue, echec: issue }, lever('fin')] });
    dans(60, lever('ensuite'));
    geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna']);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    dans(20 * MINUTES_PER_DAY, lever('a-marc'));
    tourDeTenue(o);
    for (const siege of [0, 1]) {
      geste(o, 'passerLaMain', siege);
      expect([siege, o.partie.etat().flags]).toEqual([siege, { avant: true, apres: true, fin: true, ensuite: true }]);
    }
    expect(o.partie.etat().scheduledEffects.map((e) => e.participant)).toEqual([0, undefined]);
  });

  it('en ligne, celle d’Anna ne joue pas au groupe de Marc', () => {
    const { o, bande, groupe } = table();
    onTestFinished(() => o.partie.fermer());
    geste(o, 'passerLaMain', 1);
    dans(60, { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 77 }] } });
    geste(o, 'passerLaMain', 0);
    dans(60, lever('a-marc'));
    const avant = [px(o, groupe), px(o, bande)];
    passerEnLigne(o);
    o.partie.etat().avancerLHorloge(120);
    expect([px(o, groupe), px(o, bande), o.partie.etat().flags, o.partie.etat().scheduledEffects.map((e) => e.participant)]).toEqual([...avant, { 'a-marc': true }, [1]]);
  });
});

describe('entre deux tours, la main au siège 1', () => {
  it('recruter, dépenser des PX, acheter et l’interlude vont à sa compagnie ; rien au siège 0', () => {
    const { o, bande, groupe } = table();
    onTestFinished(() => o.partie.fermer());
    const etat = () => o.partie.etat();
    geste(o, 'passerLaMain', 1);
    const avant = corps(o, groupe);
    etat().recruterLeHeros(engage('nouveau'));
    expect([engages(o), effectifDeLaCompagnie(etat(), bande).map((h) => h.id), siegeDe(etat(), 'nouveau')]).toEqual([['anna', 'garde', 'nouveau'], ['anna', 'garde', 'nouveau'], 1]);

    auGroupe({ op: 'px', amount: 500 } as GameOp);
    const anna = () => effectifDeLaCompagnie(etat(), bande).find((h) => h.id === 'anna')!;
    const [px, endurance] = [anna().xp!, anna().characteristics.endurance];
    etat().acheterLaCaracteristique('anna', 'endurance');
    expect([anna().xp! < px, anna().characteristics.endurance]).toEqual([true, endurance + 1]);
    expect(geste(o, 'acheterLaCaracteristique', 'meneur', 'endurance'), 'pas les PX de Marc').not.toBeNull();

    auGroupe({ op: 'money', montant: { brass: 12000 } } as unknown as GameOp);
    effet({ type: 'openMerchant', entityId: { id: MARCHAND } } as unknown as Effect);
    const article = etat().merchant!.stock.find((l) => l.qty > 0)!.id;
    const bourses = () => effectifDeLaCompagnie(etat(), bande).map(bourseOf);
    const [riches, objets] = [bourses(), effectifDeLaCompagnie(etat(), bande).flatMap((h) => h.items ?? []).length];
    acheterAuPanier(() => etat(), article);
    etat().fenetreFermer('marchand');
    expect(bourses()).not.toEqual(riches);
    expect(effectifDeLaCompagnie(etat(), bande).flatMap((h) => h.items ?? []).length).toBeGreaterThan(objets);

    const dit = () => corps(o, groupe).map((h) => [h.id, h.xp, h.characteristics, h.items, bourseOf(h)]);
    expect(dit(), 'rien au siège 0').toEqual(avant.map((h) => [h.id, h.xp, h.characteristics, h.items, bourseOf(h)]));

    effet({ type: 'interlude', weeks: 1 } as Effect);
    draineCascade(() => etat());
    expect(Object.keys(etat().interlude!.perHero).sort()).toEqual(['anna', 'garde', 'nouveau']);
    etat().fenetreValider('interlude');
    draineCascade(() => etat());

    expect(corps(o, groupe).map((h) => [h.id, h.xp, h.characteristics]), 'aucune Activité au siège 0').toEqual(avant.map((h) => [h.id, h.xp, h.characteristics]));
    etat().creerLaCompagnie('Seconde bande d’Anna', undefined);
    expect(etat().compagnies.slice(-1)[0].participant, 'créée sous la main d’Anna').toBe(1);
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
  /** La table aux fins `FINS`, Marc à la ligue, Anna à la jalouse, trois hommes chacun, les Gardes de l'IA en A. */
  function tableAuxFins(avant?: () => void) {
    const c = table(A, FINS, avant);
    onTestFinished(() => c.o.partie.fermer());
    c.o.partie.etat().recruterLeHeros(engage('tiers'));
    duMonde({ op: 'changerDeFaction', compagnie: { id: c.bande }, faction: { id: JALOUSE } });
    return c;
  }
  /** Tue les héros `ids`, où qu'ils se tiennent, leur Destin dépensé d'abord, par le Flow que chacun porte. */
  const tuer = (o: PartieAuGroupe, ...ids: string[]) => {
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    for (const heroId of ids) while (!membreParId(get(), heroId)!.dead) runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'kill' }] } as Effect }, 'Mort', { heroId });
    draineCascade(() => o.partie.etat());
    relireLesConditionsDEtat(get, set);
  };
  const prendre = (faction: string, ...lieux: string[]) =>
    duMonde(...lieux.map((id) => ({ op: 'changerDeTenant', lieu: { lieu: { id } }, tenant: { faction: { id: faction } } })));
  const recap = (o: PartieAuGroupe) => o.partie.etat().pendingChapterRecap?.titre ?? null;

  it('la bande réduite d’Anna tient sa fin quel que soit celui qui a la main ; à son terme, Anna lit son récap et quitte la partie, Marc continue', () => {
    const { o, bande, groupe } = tableAuxFins();
    tuer(o, 'garde');
    const tenue = () => o.partie.etat().finsTenues[1]?.['bande-reduite'];
    const debut = tenue();
    expect(debut).toBe(o.partie.etat().gameTime);
    geste(o, 'passerLaMain', 1);
    geste(o, 'passerLaMain', 0);
    expect([tenue(), o.partie.etat().finsTenues[0]?.['bande-reduite']], 'la main n’efface aucune tenue').toEqual([debut, undefined]);
    tourDeTenue(o);
    expect([tenue(), recap(o)]).toEqual([debut, null]);
    tourDeTenue(o);
    geste(o, 'passerLaMain', 0);
    expect([recap(o), siegeQuiDoitAgir(o.partie.etat())], 'Marc n’a pas de fin, Anna si').toEqual([null, 1]);
    expect(geste(o, 'resoudreLeTour')).toEqual({ motif: 'bandeAuTerme', siege: 'Anna' });
    expect(geste(o, 'passerLaMain', 1)).toBeNull();
    expect(recap(o)).toBe('La bande se défait');
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    const s = o.partie.etat();
    expect([s.compagnieDuGroupe, s.net.mySeat, compagnieParId(s, bande), s.clotureConsommee, recap(o)]).toEqual([groupe, 0, undefined, false, null]);
    expect([s.finsTenues[1], s.finsAtteintes[1], geste(o, 'passerLaMain', 1)]).toEqual([undefined, undefined, { motif: 'siegeSansCompagnie' }]);
    const { numero } = s.tourDeCampagne!;
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.numero, 'Marc joue la suite').toBe(numero + 1);
  });

  it('les bandes des autres joueurs sont des rivales ; la dernière gagne et ferme la partie à tous', () => {
    const { o } = tableAuxFins();
    tuer(o, 'g1', 'g2');
    expect([recap(o), siegeQuiDoitAgir(o.partie.etat())], 'l’IA morte, Anna reste une rivale').toEqual([null, 0]);
    tuer(o, 'anna', 'garde');
    expect(siegeQuiDoitAgir(o.partie.etat()), 'la fin perdue d’Anna passe avant la victoire de Marc').toBe(1);
    geste(o, 'passerLaMain', 1);
    expect(recap(o)).toBe('Plus personne');
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect([o.partie.etat().net.mySeat, recap(o)]).toEqual([0, 'La dernière bande']);
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('la cité tenue par Anna deux tours, à la main de Marc : sa victoire ferme la partie à tous', () => {
    const { o } = tableAuxFins();
    prendre(JALOUSE, D, E);
    tourDeTenue(o);
    expect(o.partie.etat().finsAtteintes).toEqual({});
    tourDeTenue(o);
    geste(o, 'passerLaMain', 0);
    expect([recap(o), geste(o, 'resoudreLeTour'), siegeQuiDoitAgir(o.partie.etat())]).toEqual([null, { motif: 'campagneFinie' }, 1]);
    geste(o, 'passerLaMain', 1);
    expect(recap(o)).toBe('Maîtres de la cité');
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('à la date programmée avant la table, chacun la lit : celle qui n’est pas en tête est perdue, l’autre gagne', () => {
    const { o } = tableAuxFins(() => effet({ type: 'delayedEffect', afterMinutes: 60, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'date', value: true } } } as unknown as Effect));
    prendre(LIGUE, A, B, C, D);
    tourDeTenue(o);
    expect(siegeQuiDoitAgir(o.partie.etat())).toBe(1);
    geste(o, 'passerLaMain', 1);
    expect(recap(o)).toBe('Date perdue');
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect(recap(o)).toBe('Date gagnée');
  });

  it('une bande anéantie sans fin à lire quitte la partie par l’écran de l’anéantissement', () => {
    const { o, bande, groupe } = table(A);
    onTestFinished(() => o.partie.fermer());
    tuer(o, 'anna', 'garde');
    expect(siegeQuiDoitAgir(o.partie.etat())).toBe(1);
    geste(o, 'passerLaMain', 1);
    expect(o.partie.etat().partyWiped).toBe(true);
    o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] });
    const s = o.partie.etat();
    expect([s.partyWiped, s.compagnieDuGroupe, s.net.mySeat, compagnieParId(s, bande)]).toEqual([false, groupe, 0, undefined]);
  });

  it('le dernier héros debout d’une bande damné : la bande est anéantie, son damné à l’écran de fin (LDB 19 l.89)', () => {
    const { o, bande } = table(A);
    onTestFinished(() => o.partie.fermer());
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    tuer(o, 'garde');
    set((s: Jeu) => ecrireActeur(s, ['anna'], (h) => ({ ...h, damned: true, outOfRencontre: true })));
    checkPartyWiped(get, set);
    expect(effectifDeLaCompagnie(get(), bande).map((h) => h.id)).toEqual(['anna', 'garde']);
    expect(siegeQuiDoitAgir(get())).toBe(1);
    geste(o, 'passerLaMain', 1);
    expect(get().partyWiped).toBe(true);
  });

  it('un vivant en réserve : la bande n’est pas anéantie, elle reste', () => {
    const { o, bande } = table(A);
    onTestFinished(() => o.partie.fermer());
    geste(o, 'passerLaMain', 1);
    o.partie.etat().recruterLeHeros(engage('vivante'));
    o.partie.etat().mettreEnReserve('vivante');
    geste(o, 'passerLaMain', 0);
    tuer(o, 'anna', 'garde');
    expect(geste(o, 'passerLaMain', 1)).toBeNull();
    expect([o.partie.etat().partyWiped, o.partie.etat().compagnieDuGroupe]).toEqual([false, bande]);
    tuer(o, 'vivante');
    expect(o.partie.etat().partyWiped, 'le dernier mort').toBe(true);
  });

  it('un vivant dans une autre de ses compagnies : la bande n’est pas anéantie', () => {
    const { o } = table(A);
    onTestFinished(() => o.partie.fermer());
    geste(o, 'passerLaMain', 1);
    o.partie.etat().creerLaCompagnie('Seconde d’Anna', undefined);
    o.partie.etat().recruterLeHeros(engage('ailleurs'), o.partie.etat().compagnies.slice(-1)[0].id);
    tuer(o, 'anna', 'garde');
    expect(o.partie.etat().partyWiped).toBe(false);
  });

  it('deux victoires au même tour : chacune lit son récap, PX compris, puis la partie se ferme', () => {
    const { o } = table(E, [{ id: 'v', titre: 'Gagné', when: { kind: 'flag', expr: 'v' } }]);
    onTestFinished(() => o.partie.fermer());
    garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({ chapitreDepuis: snapshotChapitre([...s.party, ...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))], s.gameTime) }));
    geste(o, 'passerLaMain', 1);
    auGroupe({ op: 'px', amount: 10 } as GameOp);
    geste(o, 'passerLaMain', 0);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set({ flags: { v: true }, compagnies: get().compagnies.map((c) => (c.participant === 1 ? { ...c, flags: { v: true } } : c)) });
    relireLesConditionsDEtat(get, set);
    expect(o.partie.etat().finsAtteintes).toEqual({ 0: 'v', 1: 'v' });
    expect(recap(o)).toBe('Gagné');
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect([o.partie.etat().clotureConsommee, recap(o), siegeQuiDoitAgir(o.partie.etat()), geste(o, 'resoudreLeTour')]).toEqual([false, null, 1, { motif: 'campagneFinie' }]);
    const relue = relire(snapshotSave(o.partie.etat(), QUAND));
    expect(siegeQuiDoitAgir(relue.partie.etat()), 'la save garde le récap lu').toBe(1);
    relue.partie.fermer();
  });

  it('une victoire lue à la table se relit en ligne, où elle ferme la partie', () => {
    const { o } = table(E, [{ id: 'v', titre: 'Gagné', when: { kind: 'flag', expr: 'v' } }], () => effet({ type: 'delayedEffect', afterMinutes: 60, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'v', value: true } } } as unknown as Effect));
    onTestFinished(() => o.partie.fermer());
    tourDeTenue(o);
    geste(o, 'passerLaMain', 0);
    expect(recap(o)).toBe('Gagné');
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect([o.partie.etat().victoiresLues, o.partie.etat().clotureConsommee], 'prémisse : Anna doit encore lire la sienne').toEqual([[0], false]);
    geste(o, 'passerLaMain', 0);
    passerEnLigne(o);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    relireLesConditionsDEtat(get, set);
    expect([get().victoiresLues, recap(o)]).toEqual([[], 'Gagné']);
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect(get().clotureConsommee).toBe(true);
  });

  it('le départ d’une bande perdue se dit au journal, sans oubli ni dissolution', () => {
    const { o, bande } = tableAuxFins();
    tuer(o, 'anna', 'garde');
    geste(o, 'passerLaMain', 1);
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    const faits = faitsDuTour(o).filter((f) => 'compagnie' in f && f.compagnie.id === bande);
    expect(faits.map((f) => f.genre).slice(-1)).toEqual(['bande-partie']);
    expect(faits.some((f) => f.genre === 'oubli' || f.genre === 'dissolution')).toBe(false);
    const { journal } = o.partie.etat();
    expect(redigerLEntree(journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'bande-partie')!)).toBe('Bande d’Anna quitte la partie.');
    expect(typeof lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBe('object');
  });
});

describe('ce que la main et la save gardent', () => {
  it('à la relecture, seuls les joueurs de la table s’assoient, chacun à son siège', () => {
    const { o } = campagne(E);
    onTestFinished(() => o.partie.fermer());
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({ participantsDeCampagne: [{ id: 1, nom: 'Bob' }, { id: 2, nom: 'Anna' }] });
    geste(o, 'ouvrirLaTableAuMemeEcran', ['Marc', 'Anna']);
    const save = snapshotSave(o.partie.etat(), QUAND);
    const r = relire(save);
    const { seatNames, participantParSiege } = r.partie.etat().net;
    r.partie.fermer();
    expect([seatNames, participantParSiege]).toEqual([{ 0: 'Marc', 1: 'Anna' }, { 1: 2 }]);
    for (const participantsDeLaTable of [[3], [0], [2, 2], ['Anna']]) {
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, participantsDeLaTable } }), null, composerLeJeu({ regles: {} })), String(participantsDeLaTable)).toBe('sceneInvalide');
    }
  });

  it('à la table, aucun participant ne se rattache à un autre siège ; à la relecture, chacun garde le sien', () => {
    const { o, bande, carl } = tableDeTrois();
    onTestFinished(() => o.partie.fermer());
    geste(o, 'affecterLaCompagnieAuSiege', carl, 2);
    expect(siegesOfferts(o.partie.etat()).filter(({ id }) => id.startsWith('participant/'))).toEqual([]);
    expect(geste(o, 'affecterLeParticipantAuSiege', 2, 1)).toEqual({ motif: 'tableDejaOuverte' });
    const r = relire(snapshotSave(o.partie.etat(), QUAND));
    const sieges = [bande, carl].map((id) => siegeDeLaCompagnie(r.partie.etat(), id));
    r.partie.fermer();
    expect(sieges).toEqual([1, 2]);
  });

  it('la minuterie d’un participant inconnu de la campagne est refusée à la relecture', () => {
    const { o } = table();
    onTestFinished(() => o.partie.fermer());
    effet({ type: 'delayedEffect', afterDays: 9, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'loin', value: true } } } as unknown as Effect);
    const save = snapshotSave(o.partie.etat(), QUAND);
    const lue = (participant: unknown) =>
      lireSave(JSON.stringify({ ...save, data: { ...save.data, scheduledEffects: save.data.scheduledEffects.map((e) => ({ ...e, participant })) } }), null, composerLeJeu({ regles: {} }));
    expect(typeof lue(1)).toBe('object');
    expect([9, -1, 'Anna'].map(lue)).toEqual(['sceneInvalide', 'sceneInvalide', 'sceneInvalide']);
  });

  it('héberger en ligne rend d’abord la main au siège 0 ; refusé quand elle ne se rend pas', async () => {
    const { o, bande, groupe } = table();
    onTestFinished(() => o.partie.fermer());
    effet({ type: 'setFlag', flag: 'secret', value: true } as Effect);
    geste(o, 'passerLaMain', 1);
    const { get } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const salon = creerLeSalon({ ...portsDuTest(), relais: () => 'http://localhost:8787', fetch: roomOuverte, stockage: stockageEnMap().stockage, abonner: () => () => {} });
    onTestFinished(() => salon.quitter(get));
    geste(o, 'fenetreFermer', 'ecranDuLieu');
    expect(await salon.heberger(get, () => {}, 'Marc', () => {})).toBe(humanizeRefus({ motif: 'groupeEnScene' }));
    expect([o.partie.etat().net.roomCode, o.partie.etat().compagnieDuGroupe]).toEqual([null, bande]);
    o.partie.etat().ouvrirLeLieu();
    expect(await salon.heberger(get, () => {}, 'Marc', () => {})).toBeNull();
    const s = o.partie.etat();
    expect([s.net.roomCode, s.net.mySeat, s.compagnieDuGroupe, s.flags, s.participantLocal, s.participantsDeLaTable]).toEqual(['ABC234', 0, groupe, { secret: true }, null, []]);
  });

  it('chaque siège retrouve sa marche du jour', () => {
    const { o } = table();
    onTestFinished(() => o.partie.fermer());
    const marche = { ...o.partie.etat().travelDayHours, foot: 3, marched: true };
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({ travelDayHours: marche });
    geste(o, 'passerLaMain', 1);
    expect(o.partie.etat().travelDayHours).toMatchObject({ foot: 0, marched: false });
    geste(o, 'passerLaMain', 0);
    expect(o.partie.etat().travelDayHours).toEqual(marche);
  });

  it('le nom de chaque siège se relit ; une session en ligne sauvée ne se rouvre pas en table', () => {
    const { o } = table();
    onTestFinished(() => o.partie.fermer());
    const save = snapshotSave(o.partie.etat(), QUAND);
    o.partie.etat().poserLeReseau({ ...o.partie.etat().net, roomCode: 'ABC234' });
    const enLigne = snapshotSave(o.partie.etat(), QUAND);
    const noms = [save, enLigne].map((x) => {
      const r = relire(x);
      const { net } = r.partie.etat();
      r.partie.fermer();
      return [net.mode, net.seatNames];
    });
    expect(noms).toEqual([['hote', { 0: 'Marc', 1: 'Anna' }], ['local', expect.anything()]]);
  });

  it('rouvrir la table rattache le joueur de même nom à son participant', () => {
    const { o } = table();
    onTestFinished(() => o.partie.fermer());
    const s = o.partie.etat();
    const { participantsDeCampagne, net } = tableAuMemeEcran(s, ['Marc', 'Berthe', 'Anna']);
    expect([participantsDeCampagne.map((p) => p.nom), net.participantParSiege]).toEqual([['Anna', 'Berthe'], { 1: 2, 2: 1 }]);
  });
});

describe('trois tours à deux sièges', () => {
  it('Marc attaqué par l’IA, Anna en marche, la partie sauvée et relue au milieu', () => {
    const premiere = table(B);
    let o: PartieAuGroupe = premiere.o;
    onTestFinished(() => o.partie.fermer());
    const { bande, groupe } = premiere;
    const jouerLeTour = (ordreDAnna: object) => {
      for (let n = 0; n < 2; n++) {
        const siege = siegeQuiDoitAgir(o.partie.etat());
        if (o.partie.etat().net.mySeat !== siege) expect(geste(o, 'passerLaMain', siege)).toBeNull();
        ordonnerAuSiege(o, siege === 1 ? bande : groupe, (siege === 1 ? ordreDAnna : TENIR) as never);
      }
      resoudre(o);
      while (o.partie.etat().tourDeCampagne!.rencontres.length) {
        const siege = siegeQuiDoitAgir(o.partie.etat());
        if (o.partie.etat().net.mySeat !== siege) expect(geste(o, 'passerLaMain', siege)).toBeNull();
        const d = ouvrirLaRencontre(o, JEU_A_RESERVE);
        rendreLaRencontreJouee(o, d, jouerLeCombat(d, [d.lancement]).issue);
        draineCascade(() => o.partie.etat());
        batailles.push(siege);
      }
    };
    const batailles: number[] = [];
    const versD = { verbe: 'deplacer', route: 'route-2', vers: { lieu: D }, mode: 'pied' };
    jouerLeTour(versD);
    expect([batailles[0], compagnieParId(o.partie.etat(), bande)!.position]).toEqual([0, { lieu: D }]);
    const save = snapshotSave(o.partie.etat(), QUAND);
    o.partie.fermer();
    o = relire(save);
    jouerLeTour({ ...versD, route: 'route-3', vers: { lieu: E } });
    jouerLeTour(TENIR);
    const s = o.partie.etat();
    expect([s.tourDeCampagne!.numero, compagnieParId(s, bande)!.position, siegeDeLaCompagnie(s, bande), siegeDeLaCompagnie(s, groupe), s.net.seatNames]).toEqual([4, { lieu: E }, 1, 0, { 0: 'Marc', 1: 'Anna' }]);
  }, 180_000);
});
