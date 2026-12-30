/** Une bande chez son joueur : sa partie, ses fins, la save de la session, le monde rouvert par un autre. */
import { describe, expect, it } from 'vitest';
import { ouvrirLeLancement, type PartieAuGroupe } from './partie';
import { composerLeJeu } from './catalogue';
import { jouerLeCombat } from './combat';
import { bandesReprises, hoteFini, mondeAuRepos } from './bandesEnLigne';
import { ouvrirLaRencontre } from './tour';
import { dayIndex, joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { semaineCourante } from '../engine/gages';
import { JALOUSE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { noyauDe } from '../noyau/banc.testkit';
import { etatInitialDuJeu, initialNet, type EtatDeJeu, type Jeu } from '../noyau/etat';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { snapshotChapitre, termeDUneBande } from '../noyau/chapitreRecap';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { engage } from '../noyau/creation/engagement.testkit';
import { garanti } from '../lib/garanti';
import { jeuBranche } from '../noyau/branchement';
import { runFlow, relireLesConditionsDEtat } from '../noyau/effets/effets';
import { draineCascade } from '../noyau/cascade.testkit';
import { runDailyUpkeep } from '../noyau/upkeep';
import { redigerLEntree } from './journal';
import { jouerLesGestesAttendus } from './rencontre';
import {
  compagnieParId,
  compagniesDuParticipant,
  effectifDeLaCompagnie,
  groupeSansBande,
  lieuJoueAilleurs,
  membreParId,
  participantDeLaCompagnie,
  sansSurvivant,
} from '../noyau/compagnies';
import { checkPartyWiped } from '../noyau/partyWipe';
import { ecrireActeur } from '../noyau/monde/combatants';
import { bandesDesJoueurs, siegeDe, siegeDeLaCompagnie } from '../noyau/sieges';
import { lireSave, snapshotSave, type SaveGame } from '../noyau/persistance/save';
import { quitterLaPartie, vuDeLaBande } from '../noyau/bandesDeJoueurs';
import { PARTICIPANT_LOCAL } from '../noyau/participantsDeCampagne';
import { memoireDuGroupe, partDeLaCle } from '../noyau/partDesCles';
import { mondeOuvertPar } from '../noyau/partieDeLaBande';
import { ordresDuSiege, siegesEnAttente } from '../noyau/tourDeCampagne/sieges';
import { A, B, C, D, E, ENTREES, LIEUX, REGLAGE, carte, faitsDuTour, jouerLesOps, poserSous, sceneDu } from '../noyau/tourDeCampagne.testkit';
import { draineLeTour } from '../tourAuSiege.testkit';
import {
  aLaBande,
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
  rejoindre,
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
} from '../bandesEnLigne.testkit';

poserLeBanc();

const valider = (o: PartieAuGroupe) => o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] } as never);
/** Tue les héros `ids`, où qu'ils se tiennent, leur Destin dépensé d'abord, par le Flow que chacun porte. */
const tuer = (o: PartieAuGroupe, ...ids: string[]) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  for (const heroId of ids) runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'gainResource', resource: 'fate', amount: -10 }, { op: 'kill' }] } as Effect }, 'Mort', { heroId });
  draineLeTour(o);
  relireLesConditionsDEtat(get, set);
};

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

  it('la bande réduite d’Anna tient sa fin ; à son terme son récap s’ouvre au monde, elle quitte la partie, et Marc continue', () => {
    const { o, bande, groupe } = sessionAuxFins();
    tuer(o, 'garde');
    const tenue = () => o.partie.etat().finsTenues[1]?.['bande-reduite'];
    const debut = tenue();
    expect([debut, o.partie.etat().finsTenues[0]?.['bande-reduite']]).toEqual([o.partie.etat().gameTime, undefined]);
    tourDeTenue(o);
    expect([tenue(), recap(o)]).toEqual([debut, null]);
    tourDeTenue(o);
    expect(recap(o)).toBe('La bande se défait');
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

  it('la fin perdue de Marc ne donne le groupe à personne : il tient le monde sans bande, Anna garde la sienne à son siège, et le tour se joue', () => {
    const { o, bande, groupe, anna } = sessionAuxFins();
    poser('de-marc');
    poser('d-anna', 'anna');
    effet({ type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', when: { kind: 'flag', expr: 'fini' } } as unknown as Effect);
    aLaBande({ op: 'px', amount: 500 } as GameOp, 'anna');
    tuer(o, 'meneur', 'second', 'tiers');
    expect([recap(o), mondeAuRepos(o.partie)], 'sa fin attend sa lecture, le monde ne se garde pas').toEqual(['Plus personne', false]);
    valider(o);
    const s = o.partie.etat();
    expect(mondeAuRepos(o.partie)).toBe(true);
    expect([groupeSansBande(s), engages(o), s.net.mySeat, s.lieuOuvert, compagnieParId(s, groupe), s.clotureConsommee]).toEqual([true, [], 0, false, undefined, false]);
    expect([s.flags, drapeaux(o, bande), s.objectives, siegeDe(s, 'anna'), siegeDeLaCompagnie(s, bande), siegesEnAttente(s), hoteFini(o.partie)]).toEqual([{}, { 'd-anna': true }, [], 1, 1, [1], true]);
    expect(anna.envoyer('acheterLaCaracteristique', 'anna', 'endurance')).toBeNull();
    expect(membreParId(o.partie.etat(), 'anna')!.xp, 'ses PX, dépensés par sa session').toBeLessThan(membreParId(s, 'anna')!.xp!);
    const { numero } = s.tourDeCampagne!;
    for (const attendu of [numero + 1, numero + 2]) {
      const { chez } = chezElle(o, bande);
      expect([engages(chez), chez.partie.etat().compagnies.some((c) => c.id === s.compagnieDuGroupe)], 'sa semaine lui arrive, sans trace du monde sans bande').toEqual([['anna', 'garde'], false]);
      tenirAuSiege(chez, 0);
      expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
      resoudre(o);
      expect([o.partie.etat().tourDeCampagne!.numero, recap(o)], 'Anna joue la suite').toEqual([attendu, null]);
    }
    expect(typeof lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBe('object');
  });

  it('anéantie dans sa semaine, la bande d’Anna rentre telle quelle, et sa fin s’ouvre au monde', () => {
    const { o, bande } = sessionAuxFins();
    const { chez } = chezElle(o, bande);
    tuer(chez, 'anna', 'garde');
    expect([chez.partie.etat().partyWiped, recap(chez)], 'rien ne la lui dit chez elle').toEqual([false, null]);
    tenirAuSiege(chez, 0);
    expect([o.partie.rendreLaBande(renvoyee(chez)).refus, recap(o), termeDUneBande(o.partie.etat())?.bande.siege]).toEqual([undefined, 'Plus personne', 1]);
  });

  it('l’ouverture de la campagne est à toutes les bandes : l’hôte sans bande, son échéance joue aux autres, celle d’Anna reste à elle, et sa victoire, la dernière, ferme la partie', () => {
    const { o, bande } = sessionAuxFins();
    const ouverture = { kind: 'sequence', etapes: [lever('ouverte'), { kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: 60, flow: lever('date') } }] } as never;
    expect(geste(o, 'fenetreFermer', 'ecranDuLieu')).toBeNull();
    expect(o.partie.jouerLeFlowDeScene({ flow: ouverture, commun: true }).refus).toBeUndefined();
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ ouverte: true }, { ouverte: true }]);
    prendre(JALOUSE, A, B, C, D);
    effet({ type: 'delayedEffect', afterMinutes: 30, flow: lever('la-sienne') } as unknown as Effect, 'anna');
    tuer(o, 'meneur', 'second', 'tiers');
    valider(o);
    expect(o.partie.etat().scheduledEffects.map((e) => e.participant), 'la commune, puis la sienne').toEqual([undefined, 1]);
    tourDeTenue(o);
    expect([drapeaux(o, bande), recap(o), o.partie.etat().finsAtteintes]).toEqual([{ ouverte: true, 'la-sienne': true, date: true }, 'Date gagnée', { 1: 'date-gagnee' }]);
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('la dernière bande perdue ferme la partie : son récap, ou, sans fin de l’auteur, l’écran de son anéantissement', () => {
    for (const clotures of [FINS, []]) {
      const { o } = clotures.length ? sessionAuxFins() : session(A);
      const lire = () => (clotures.length ? valider(o) : o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never));
      tuer(o, ...effectifDeLaCompagnie(o.partie.etat(), o.partie.etat().compagnieDuGroupe).map((h) => h.id));
      lire();
      expect([o.partie.etat().clotureConsommee, groupeSansBande(o.partie.etat())]).toEqual([false, true]);
      tuer(o, 'anna', 'garde');
      expect([recap(o), o.partie.etat().partyWiped]).toEqual(clotures.length ? ['Plus personne', false] : [null, true]);
      lire();
      expect([o.partie.etat().clotureConsommee, o.partie.etat().partyWiped, o.partie.etat().screen]).toEqual([true, false, 'campaign']);
      fermer(o);
    }
  });

  it('un coffre `unique` fouillé par la bande partie ne se fouille plus par une autre, chez elle au même lieu', () => {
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
    const fouiller = (chez: PartieAuGroupe) => {
      geste(chez, 'fenetreFermer', 'ecranDuLieu');
      const refus = geste(chez, 'jouerAction', 'coffre', 'fouiller');
      draineLeTour(chez);
      chez.partie.etat().ouvrirLeLieu();
      return refus;
    };
    const groupe = o.partie.etat().compagnieDuGroupe;
    const [avantMarc, avantAnna] = [px(groupe), px(bande)];
    expect([fouiller(o), px(groupe)], 'prémisse : Marc le fouille').toEqual([null, avantMarc.map((n) => n + 50)]);
    tuer(o, 'meneur');
    o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
    const { chez } = chezElle(o, bande);
    expect([fouiller(chez), chez.partie.etat().party.map((h) => h.xp ?? 0)]).toEqual([{ motif: 'offreAbsente', action: 'Fouiller' }, avantAnna]);
  });

  it('une bande anéantie sans fin de l’auteur a l’écran de son anéantissement, celle d’un invité comme celle de l’hôte, puis quitte la partie', () => {
    const { o, bande, carl, groupe } = sessionDeTrois();
    geste(o, 'affecterLaCompagnieAuSiege', carl, 2);
    const lire = () => o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
    tuer(o, 'anna', 'garde');
    expect([o.partie.etat().partyWiped, termeDUneBande(o.partie.etat())?.bande.siege]).toEqual([true, 1]);
    lire();
    expect([o.partie.etat().partyWiped, compagnieParId(o.partie.etat(), bande), o.partie.etat().compagnieDuGroupe]).toEqual([false, undefined, groupe]);
    tuer(o, 'meneur', 'second');
    expect([o.partie.etat().partyWiped, termeDUneBande(o.partie.etat())?.bande.siege]).toEqual([true, 0]);
    lire();
    const s = o.partie.etat();
    expect([s.partyWiped, s.screen, groupeSansBande(s), engages(o), s.net.mySeat, siegeDe(s, 'carl')]).toEqual([false, 'campaign', true, [], 0, 2]);
  });

  it('le dernier héros debout d’une bande damné : la bande est anéantie (LDB 19 l.89)', () => {
    const { o, bande } = session(A);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    tuer(o, 'garde');
    set((s: Jeu) => ecrireActeur(s, ['anna'], (h) => ({ ...h, damned: true, outOfRencontre: true })));
    checkPartyWiped(get, set);
    expect(effectifDeLaCompagnie(get(), bande).map((h) => h.id), 'son damné y reste jusqu’à son terme').toEqual(['anna', 'garde']);
    relireLesConditionsDEtat(get, set);
    expect([get().partyWiped, termeDUneBande(get())?.bande.compagnie]).toEqual([true, bande]);
  });

  it('un survivant aux mains de l’ennemi : la bande n’est pas anéantie, elle peut le racheter ; mort en captivité, elle l’est', () => {
    const { o, bande } = session(A);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const [garde] = effectifDeLaCompagnie(get(), bande).filter((h) => h.id === 'garde');
    set((s: Jeu) => ({
      compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.filter((m) => m.heros.id !== 'garde') } : c)),
      detenus: [{ heros: garde, compagnie: bande, lieu: { lieu: A as never }, geole: 'poste', gravite: 'mineur', depuis: s.gameTime, captif: {} }],
    }));
    tuer(o, 'anna');
    expect([get().partyWiped, termeDUneBande(get())]).toEqual([false, undefined]);
    set((s: Jeu) => ({ detenus: s.detenus.map((d) => ({ ...d, heros: { ...d.heros, dead: true } })) }));
    expect(termeDUneBande(get())?.bande.compagnie).toBe(bande);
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
    o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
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
    effet({ type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', when: { kind: 'flag', expr: 'fini' } } as unknown as Effect, 'anna');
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
        rendreEtFinirLeTour(o, d, jouerLeCombat(d, [d.lancement]).issue);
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

describe('le monde rouvert par un autre de ses joueurs (MyEdO/game#5325)', () => {
  /** Le monde de Marc, Anna et Carl après un tour, chacun son drapeau et sa minuterie, Anna sa fin tenue et son personnage. */
  const troisBandes = () => {
    const t = sessionDeTrois();
    geste(t.o, 'affecterLaCompagnieAuSiege', t.carl, 2);
    t.o.partie.etat().engagerLeHeros('second');
    for (const [flag, heros] of [['secret-de-Marc'], ['secret-d-Anna', 'anna'], ['secret-de-Carl', 'carl']]) {
      poser(flag, heros);
      effet({ type: 'delayedEffect', afterDays: 40, flow: lever(flag) } as unknown as Effect, heros);
    }
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ succession: { ...s.succession, titulaireParHeros: { ...s.succession.titulaireParHeros, anna: 1, carl: 2 } }, finsTenues: { 0: {}, 1: { gloire: s.gameTime } }, victoiresLues: [1] }));
    tourDeTenue(t.o);
    return t;
  };
  const brute = (o: PartieAuGroupe) => JSON.parse(JSON.stringify(snapshotSave(o.partie.etat(), QUAND))) as SaveGame;

  it('Anna y est la joueuse locale, sa bande au groupe ; Marc et Carl retrouvent leurs bandes au nouveau salon, et le tour se joue', () => {
    const { o, bande, carl, groupe } = troisBandes();
    const s = o.partie.etat();
    const a = relire(mondeOuvertPar(s, 1, QUAND));
    const etat = () => a.partie.etat();
    expect(bandesDesJoueurs(etat()).map((b) => [b.participant, b.compagnie])).toEqual([[0, bande], [1, groupe], [2, carl]]);
    expect([etat().joueurLocal, etat().participantsDeCampagne]).toEqual(['Anna', [{ id: 1, nom: 'Marc' }, { id: 2, nom: 'Carl' }]]);
    expect([engages(a), etat().flags, drapeaux(a, groupe), drapeaux(a, carl)]).toEqual([['anna', 'garde'], { 'secret-d-Anna': true }, { 'secret-de-Marc': true }, { 'secret-de-Carl': true }]);
    expect([etat().succession.titulaireParHeros, etat().finsTenues[0], etat().victoiresLues, etat().scheduledEffects.map((e) => e.participant)])
      .toEqual([{ ...s.succession.titulaireParHeros, meneur: 1, second: 1, anna: 0, carl: 2 }, s.finsTenues[1], [0], [1, 0, 2]]);
    ouvrirLaSession(a, 'Anna', 'Marc', 'Carl');
    expect([geste(a, 'affecterLeParticipantAuSiege', 1, 1), geste(a, 'affecterLeParticipantAuSiege', 2, 2)]).toEqual([null, null]);
    if (!etat().lieuOuvert) etat().ouvrirLeLieu();
    const { numero } = etat().tourDeCampagne!;
    tourDeTenue(a);
    expect(etat().tourDeCampagne!.numero).toBe(numero + 1);
  });

  it('rouvert par un joueur sans bande : il tient le monde à la place de l’hôte, chaque bande à son joueur, et le tour se joue', () => {
    const { o, bande, carl, groupe } = troisBandes();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    quitterLaPartie(get, set, bandesDesJoueurs(o.partie.etat())[1]);
    const a = relire(mondeOuvertPar(o.partie.etat(), 1, QUAND));
    const etat = () => a.partie.etat();
    expect([groupeSansBande(etat()), engages(a), compagnieParId(etat(), bande), etat().joueurLocal]).toEqual([true, [], undefined, 'Anna']);
    expect([...bandesReprises(a.partie).values()].map((b) => [b.participant, b.compagnie])).toEqual([[1, groupe]]);
    ouvrirLaSession(a, 'Anna', 'Marc', 'Carl');
    expect([geste(a, 'affecterLeParticipantAuSiege', 1, 1), geste(a, 'affecterLeParticipantAuSiege', 2, 2)]).toEqual([null, null]);
    expect([siegesEnAttente(etat()), siegeDeLaCompagnie(etat(), groupe), siegeDeLaCompagnie(etat(), carl)]).toEqual([[1, 2], 1, 2]);
    const { numero } = etat().tourDeCampagne!;
    tourDeTenue(a);
    expect(etat().tourDeCampagne!.numero).toBe(numero + 1);
    const deMarc = relire(mondeOuvertPar(etat(), 1, QUAND)).partie.etat();
    expect([deMarc.compagnieDuGroupe, bandesDesJoueurs(deMarc).map((b) => b.compagnie)], 'rendu à Marc').toEqual([groupe, [groupe, carl]]);
  });

  it('rouvert par elle puis rendu à Marc, le monde d’origine, clé par clé, hors la scène où il se tenait', () => {
    const { o } = troisBandes();
    const avant = brute(o);
    const chezAnna = relire(mondeOuvertPar(o.partie.etat(), 1, QUAND));
    const apres = mondeOuvertPar(chezAnna.partie.etat(), 1, QUAND);
    const vide = memoireDuGroupe(etatInitialDuJeu(avant.gameTime));
    const garde = ({ data: { compagnies, ...data }, tirage, rules }: SaveGame) => ({ tirage, rules, compagnies: compagnies.map((c) => (c.participant === undefined ? c : { ...c, memoire: c.memoire ?? vide })), data: Object.fromEntries(Object.entries(data).filter(([cle]) => partDeLaCle(cle as keyof SaveGame['data']) !== 'partie')) });
    expect(garde(apres)).toEqual(garde(avant));
  });
});

describe('la partie d’une bande chez son joueur', () => {
  it('elle y tient le groupe au participant local ; rien de la bande de l’hôte n’y est que son nom, sa faction et sa place', () => {
    const { o, bande, groupe } = session();
    poser('secret-de-Marc');
    poser('secret-d-Anna', 'anna');
    effet(objectif('but-de-Marc'));
    effet(objectif('but-d-Anna'), 'anna');
    effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('minuterie-de-Marc') } as unknown as Effect);
    const marc = compagnieParId(o.partie.etat(), groupe)!;
    const { save, chez } = chezElle(o, bande);
    const texte = JSON.stringify(save);
    for (const sien of ['"meneur"', '"second"', 'secret-de-Marc', 'but-de-Marc', 'minuterie-de-Marc']) expect(texte, sien).not.toContain(sien);
    const s = chez.partie.etat();
    expect(s.compagnies.find((c) => c.id === groupe)).toEqual({ id: groupe, label: marc.label, faction: marc.faction, position: marc.position, reserve: [], participant: 1 });
    expect([s.compagnieDuGroupe, engages(chez), s.flags, s.objectives.map((x) => [x.id, x.porteur]), bandesDesJoueurs(s)])
      .toEqual([bande, ['anna', 'garde'], { 'secret-d-Anna': true }, [['but-d-Anna', undefined]], [{ participant: 0, siege: 0, compagnie: bande }, { participant: 1, siege: 0, compagnie: groupe }]]);
    expect(s.compagnies.filter((c) => c.pilotage).map((c) => effectifDeLaCompagnie(s, c.id).length), 'la compagnie de l’IA, entière').toEqual([2]);
    expect(ordresDuSiege(s, 0).filter((x) => x.offre.length).map((x) => x.compagnie)).toEqual([bande]);
  });

  it('à trois joueurs, chaque lecteur du participant n’y lit au joueur que sa bande, celles des autres ailleurs ; le monde relit chacune au sien', () => {
    const { o, bande, carl, groupe } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const tenues = () => [groupe, bande, carl].map((id) => participantDeLaCompagnie(o.partie.etat(), id));
    const avant = tenues();
    for (const [sienne, autres] of [[bande, [groupe, carl]], [carl, [groupe, bande]]] as const) {
      const { save, chez } = chezElle(o, sienne);
      const s = chez.partie.etat();
      expect(JSON.stringify(save), 'aucun membre d’une autre bande').not.toContain('"meneur"');
      expect(compagniesDuParticipant(s, PARTICIPANT_LOCAL).map((c) => c.id)).toEqual([sienne]);
      expect(ordresDuSiege(s, 0).map((x) => x.compagnie), 'ses ordres, à la carte').toEqual([sienne]);
      const bandes = bandesDesJoueurs(s);
      expect(new Set(bandes.map((b) => b.participant)).size, 'un participant par bande').toBe(3);
      expect(bandes.filter((b) => b.participant !== PARTICIPANT_LOCAL).map((b) => b.compagnie).sort(), 'ses rivales').toEqual([...autres].sort());
      expect(sansSurvivant(s, PARTICIPANT_LOCAL)).toBe(false);
      expect(vuDeLaBande(s, sienne).party.map((h) => h.id), 'ses fins se lisent sur ses héros').toEqual(engages(chez));
      expect(lieuJoueAilleurs(s, compagnieParId(s, sienne)!.position!.lieu, PARTICIPANT_LOCAL)).toBe(false);
      expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
      expect(tenues()).toEqual(avant);
    }
    expect(avant).toEqual([0, 1, 2]);
  });

  it('les candidats de son lieu y vont entiers, d’un autre lieu sans aucun nom ; la graine de son tour n’est ni celle du monde ni celle d’une autre bande ; un contrat offert à l’hôte n’y est pas dit', () => {
    const { o, bande, carl } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const [dIci, dAilleurs] = [poserSous(o, 'Candidats d’ici', ['recrue-d-ici'], C, null, undefined), poserSous(o, 'Candidats d’ailleurs', ['recrue-d-ailleurs'], D, null, undefined)];
    const offert = { genre: 'contrat-offert' as const, numero: 1, contrat: { id: 'contrat-de-Marc', nom: 'Contrat' }, etablissement: { id: 'bureau', nom: 'Bureau' }, lieu: { id: B, nom: 'B' } };
    garanti(jeuBranche(), 'jeu', 'partie branchée').set((s) => ({
      compagnies: s.compagnies.map((c) => ([dIci, dAilleurs].includes(c.id) ? { ...c, candidats: true as const, position: { lieu: c.id === dIci ? C : D } } : c)),
    }));
    noyauDe(o.partie).ecrireAuJournal({ sorte: 'tour', fait: offert });
    expect(o.partie.etat().faitsDuTour.slice(-1)[0].fait).toEqual(offert);
    const { save, chez } = chezElle(o, bande);
    expect(JSON.stringify(save)).toContain('recrue-d-ici');
    for (const secret of ['recrue-d-ailleurs', 'contrat-de-Marc']) expect(JSON.stringify(save), secret).not.toContain(secret);
    expect(compagnieParId(chez.partie.etat(), dAilleurs)).toMatchObject({ candidats: true, position: { lieu: D }, reserve: [] });
    const graines = [o.partie.etat().tourDeCampagne!.graine, save.data.tourDeCampagne!.graine, chezElle(o, carl).save.data.tourDeCampagne!.graine];
    expect(new Set(graines).size).toBe(3);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect([dIci, dAilleurs].map((id) => effectifDeLaCompagnie(o.partie.etat(), id).map((h) => h.id))).toEqual([['recrue-d-ici'], ['recrue-d-ailleurs']]);
  });

  it('la fenêtre d’entretien ne dit que les gages de la bande de son joueur : chez elle, et au monde une fois sa partie rendue (MyEdO/game#5325)', () => {
    const { o, bande } = session();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const payeeJusqua = semaineCourante(get());
    set((s: Jeu) => ecrireActeur(s, ['garde', 'second'], (h) => ({ ...h, gages: { payeeJusqua } })));
    /** Les membres dont la fenêtre d'entretien dit les gages, une semaine plus tard. */
    const vus = () => {
      const jeu = garanti(jeuBranche(), 'jeu', 'partie branchée');
      jeu.get().avancerLHorloge(joursParSemaine() * MINUTES_PER_DAY);
      return runDailyUpkeep(jeu.get, jeu.set, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} })
        .flatMap(({ entree }) => (entree.sorte === 'fait' && entree.fait.genre === 'gages' ? [entree.fait.cible] : []));
    };
    const { chez } = chezElle(o, bande);
    const rendue = renvoyee(chez);
    chez.partie.etat();
    expect(vus(), 'chez elle').toEqual(['garde']);
    expect(o.partie.rendreLaBande(rendue).issue).toBe('appliquee');
    expect(vus(), 'au monde de Marc').toEqual(['second']);
  });

  it('une compagnie qu’elle y a créée est à elle au retour', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    chez.partie.etat().creerLaCompagnie('Seconde d’Anna', undefined);
    const seconde = chez.partie.etat().compagnies.slice(-1)[0].id;
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect([0, 1].map((p) => compagniesDuParticipant(o.partie.etat(), p as never).map((c) => c.id))).toEqual([[o.partie.etat().compagnieDuGroupe], [bande, seconde]]);
  });

  it('elle rend au monde ce qu’elle y a fait : corps, bourse, drapeaux, objectifs, minuteries, noms vus et ordre ; l’hôte garde les siens', () => {
    const { o, bande, groupe } = session();
    poser('secret-de-Marc');
    const [avant, siens] = [corps(o, groupe), corps(o, bande)];
    tenirAuSiege(o, 1);
    const { chez } = chezElle(o, bande);
    chez.partie.etat();
    aLaBande({ op: 'px', amount: 25 } as GameOp);
    poser('secret-d-Anna');
    effet(objectif('but-d-Anna'));
    effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('minuterie-d-Anna') } as unknown as Effect);
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({ personnesVues: { [A]: { vu: 'Un passant' as never } }, meneurChoisi: 'garde' });
    tenirAuSiege(chez, 0);
    expect([geste(o, 'ouvrirLeLieu'), siegesEnAttente(o.partie.etat())], 'le tour l’attend, son ordre déjà donné').toEqual([null, [1]]);
    expect(o.partie.rendreLaBande(renvoyee(chez)).issue).toBe('appliquee');
    const s = o.partie.etat();
    expect([corps(o, bande).map((h) => [h.id, h.xp ?? 0]), corps(o, groupe), s.flags]).toEqual([siens.map((h) => [h.id, h.xp! + 25]), avant, { 'secret-de-Marc': true }]);
    const rentree = compagnieParId(s, bande)!;
    expect([rentree.participant, rentree.sortie, rentree.memoire, drapeaux(o, bande)]).toEqual([1, undefined, { explored: {}, personnesVues: { [A]: { vu: 'Un passant' } }, meneurChoisi: 'garde', journal: chez.partie.etat().journal, reperesDuJournal: chez.partie.etat().reperesDuJournal, clues: {}, dialogueHistory: [], abattus: [], combatsRapportes: [], ambitionsSoldees: [] }, { 'secret-d-Anna': true }]);
    expect([s.objectives.map((x) => [x.id, x.porteur]), s.scheduledEffects.map((e) => e.participant), s.tourDeCampagne!.ordres[bande], siegesEnAttente(s)])
      .toEqual([[['but-d-Anna', { compagnie: bande }]], [1], TENIR, []]);
    tenirAuSiege(o, 0);
    resoudre(o);
    expect(lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBeTypeOf('object');
  });

  /** La ligne `ligne`, l'indice et la conversation de `nom`, chacun par le verbe qui l'écrit. */
  const vivre = (o: PartieAuGroupe, nom: string, ligne: number) => {
    noyauDe(o.partie).ecrireAuJournal(chronique(nom, ligne));
    effet({ type: 'revealClue', indiceId: `indice-de-${nom}` } as Effect);
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({
      dialogue: { dialogue: { id: `dialogue-de-${nom}`, nodes: [{ id: 'n', desc: 'Qui va là ?', choix: [{ id: 'oui', label: nom }] }] }, nodeId: 'n', session: 1 } as never,
    });
    expect(geste(o, 'fenetreChoisir', 'dialogue', 'reponse', 'oui')).toBeNull();
    draineLeTour(o);
  };
  /** Les lignes, les indices et les conversations de `s` qui nomment une bande. */
  const carnet = (s: Pick<EtatDeJeu, 'journal' | 'clues' | 'dialogueHistory'>) => [
    JSON.stringify(s.journal).match(/(marc|anna)-\d+/g) ?? [], Object.keys(s.clues), s.dialogueHistory.map((d) => d.choiceText),
  ];

  it('le journal, les indices et les conversations d’Anna l’attendent chez elle au tour suivant, à la borne du journal, et nul autre ne les voit', () => {
    const { o, bande, carl } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    vivre(o, 'marc', 0);
    const { chez } = chezElle(o, bande);
    expect(carnet(chez.partie.etat()), 'celui de l’hôte ne part pas').toEqual([[], [], []]);
    vivre(chez, 'anna', 0);
    for (let i = 1; i < 220; i++) noyauDe(chez.partie).ecrireAuJournal(chronique('anna', i));
    const { journal } = chez.partie.etat();
    expect(journal).toHaveLength(201);
    tenirAuSiege(chez, 0);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    const deMarc = [['marc-0'], ['indice-de-marc'], ['marc']];
    expect(carnet(o.partie.etat()), 'au monde').toEqual(deMarc);
    const deCarl = chezElle(o, carl);
    expect(JSON.stringify(deCarl.save)).not.toMatch(/anna-\d|indice-de-anna"\s*:\s*\{"stade|dialogue-de-/);
    expect(o.partie.rendreLaBande(renvoyee(deCarl.chez)).refus).toBeUndefined();
    for (const siege of [0, 2]) tenirAuSiege(o, siege);
    resoudre(o);
    expect(carnet(o.partie.etat()), 'au monde, le tour fini').toEqual(deMarc);
    const auTourSuivant = chezElle(o, bande).chez.partie.etat();
    expect([auTourSuivant.journal, carnet(auTourSuivant).slice(1)]).toEqual([journal, [['indice-de-anna'], ['anna']]]);
  });

  it('la bande d’Anna retrouve son carnet au monde qu’elle rouvre, la bande de Marc partie', () => {
    const { o, bande } = session();
    vivre(o, 'marc', 0);
    const { chez } = chezElle(o, bande);
    vivre(chez, 'anna', 0);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    quitterLaPartie(get, set, bandesDesJoueurs(o.partie.etat())[0]);
    const s = mondeOuvertPar(o.partie.etat(), 1, QUAND).data;
    expect([s.compagnieDuGroupe, s.compagnies.some((c) => c.id === o.partie.etat().compagnieDuGroupe), carnet(s)]).toEqual([bande, false, [['anna-0'], ['indice-de-anna'], ['anna']]]);
  });

  it('les jours et les nuits vécus chez elle ne se recomptent pas au monde : son corps et son sac n’y changent plus, ceux de l’hôte si', () => {
    const { o, bande, groupe } = session(E, [], () => {}, { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, duree: 4 * MINUTES_PER_DAY } });
    for (const id of ['anna', 'garde']) effet({ type: 'ops', on: 'heros', ops: Array.from({ length: 12 }, () => ({ op: 'giveTrapping', objet: { id: 'ration' } })) } as unknown as Effect, id);
    jouerLesGestesAttendus(o, [], {}, () => null);
    const { chez } = chezElle(o, bande);
    chez.partie.etat().avancerLeTemps(4 * MINUTES_PER_DAY);
    draineLeTour(chez);
    aLaBande({ op: 'condition', id: { id: 'extenue' }, value: 9 } as unknown as GameOp);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    o.partie.etat();
    aLaBande({ op: 'condition', id: { id: 'extenue' }, value: 9 } as unknown as GameOp);
    const [elle, hote] = [corps(o, bande), corps(o, groupe)];
    for (const siege of [0, 1]) tenirAuSiege(o, siege);
    resoudre(o);
    expect(corps(o, bande)).toEqual(elle);
    expect(corps(o, groupe)).not.toEqual(hote);
  });

  it('l’hôte sans bande, ils ne se recomptent pas davantage ; le jour suivant compte', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    chez.partie.etat().avancerLeTemps(REGLAGE.duree);
    const vecu = { minute: chez.partie.etat().gameTime, jour: dayIndex(chez.partie.etat().gameTime) + 2, aube: dayIndex(chez.partie.etat().gameTime) + 2 };
    draineLeTour(chez);
    const save = renvoyee(chez);
    expect(o.partie.rendreLaBande({ ...save, data: { ...save.data, lastUpkeepDay: vecu.jour, lastNightDay: vecu.aube } }).refus).toBeUndefined();
    expect(compagnieParId(o.partie.etat(), bande)!.vecu).toEqual(vecu);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    quitterLaPartie(get, set, bandesDesJoueurs(o.partie.etat())[0]);
    aLaBande({ op: 'condition', id: { id: 'extenue' }, value: 9 } as unknown as GameOp, 'anna');
    const elle = corps(o, bande);
    get().avancerLeTemps((vecu.jour + 1) * MINUTES_PER_DAY - 60 - get().gameTime);
    draineCascade(get);
    expect(corps(o, bande)).toEqual(elle);
    get().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(get);
    expect(corps(o, bande)).not.toEqual(elle);
  });

  it('une échéance commune jouée au monde pendant qu’elle est chez elle lui reste', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    chez.partie.etat();
    poser('d-Anna');
    o.partie.etat();
    poser('commun', 'anna');
    expect(o.partie.rendreLaBande(renvoyee(chez)).issue).toBe('appliquee');
    expect(drapeaux(o, bande)).toEqual({ commun: true, 'd-Anna': true });
  });

  it('deux bandes rendues dans un ordre ou dans l’autre font le même monde', () => {
    const jouer = (dabord: 'anna' | 'carl') => {
      const { o, bande, carl } = sessionDeTrois();
      duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
      expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
      const parties = { anna: chezElle(o, bande).chez, carl: chezElle(o, carl).chez };
      for (const [nom, chez] of Object.entries(parties)) {
        chez.partie.etat();
        aLaBande({ op: 'px', amount: 10 } as GameOp);
        poser(`secret-de-${nom}`);
        effet(objectif(`but-de-${nom}`));
        effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever(nom) } as unknown as Effect);
        aLaBande({ op: 'money', montant: { brass: 240 } } as GameOp);
        jouerLesGestesAttendus(chez, [], {}, () => null);
        tenirAuSiege(chez, 0);
      }
      for (const nom of dabord === 'anna' ? ['anna', 'carl'] as const : ['carl', 'anna'] as const) expect(o.partie.rendreLaBande(renvoyee(parties[nom])).refus).toBeUndefined();
      return monde(o);
    };
    const [une, autre] = [jouer('anna'), jouer('carl')];
    expect(une.objectives.map((x) => x.id)).toEqual(['but-de-anna', 'but-de-carl']);
    expect(autre).toEqual(une);
  });

  it('un mandat qui vise un membre d’une autre bande ne lève ni n’échoue chez son chasseur, et court toujours au monde', () => {
    const { o, bande } = session();
    const chasse = { id: 'chasse', titre: 'Chasse', texte: 'Le meneur.', porteur: { compagnie: bande }, mandat: { target: 'meneur', lieu: B } };
    garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
      party: s.party.map((h) => ({ ...h, casier: { mandats: [{ lieu: B, gravite: 'grave', vivant: 240, mort: 120 }] } as never })), objectives: [chasse as never],
    }));
    const { chez } = chezElle(o, bande);
    tenirAuSiege(chez, 0);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect([o.partie.etat().objectives.map((x) => x.id), o.partie.etat().objectifsSoldes]).toEqual([['chasse'], []]);
  });
});
