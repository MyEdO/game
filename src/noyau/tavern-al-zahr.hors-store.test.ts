/**
 * L'AL-ZAHR (NADJ 55 l.7) — jeu de MISE : la famille (5) du socle de séquence (mise, pot, abandon,
 * élimination) jouée de bout en bout par le noyau, sur le banc. Patron `tavern-middenball.hors-store.test.ts` : la partie se
 * déroule via `drain()`, qui pose les dés des tours du héros (étape à TABLE, 2d10) et tranche ses
 * choix. Les tours des habitués se résolvent sans fenêtre, côté monde.
 *
 * Les dés du héros sont POSÉS (`jetImposerLeResultat('cascadeTirage')`, le mode « dés fixés » du dépôt) : c'est
 * le seul moyen d'exercer une PLAGE précise (2 = éliminé, 20 = rafle) sans dépendre d'une graine.
 */
import type { TavernPayload } from './taverne/partie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { toBrass } from '../engine/money';
import { verserEnBourse } from './bourse.testkit';
import { bourseOf } from '../engine/bourse';
import { seedBattleRng } from './battleRng';
import { findTavernGameById } from '../engine/tavernGame';
import { deDeLaTableTiree } from '../engine/tables';
import { formatDice } from '../engine/dice';
import { activeSequence, resolveSequencePotTurn, sequenceAbandonEtatOf, sequenceAbandonOf } from './sequenceCore';
import { tavernParams } from './tavernFlow';
import { potProchain } from './taverne/pot';
import type { Combatant } from '../engine/types';
import { avanceEtapeCascade } from './cascade.testkit';
import { tableSpec } from './tableDEtape';
import { tableStepNaturalRange } from './naturelsDeTable';
import { fixtureText } from '../i18n/fixtureText';
import { nomDe } from '../engine/nom';
import { texteOuNomDe } from '../engine/journal.testkit';
import { entreeDeJalon, type CompteDeFlux, type EntreeDuJournal } from '../engine/journal';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'taverne-bourse-habitues': 0 }) }); });

const get = () => banc.getState();
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** Une trace de ce qui a été surfacé : de quoi vérifier QUI a joué, et quand. */
interface Trace { id: string; kind: string; manche: number; round: number; actorId?: string }

/**
 * Le journal du noyau est BORNÉ (les vieilles lignes tombent) : une partie de trois manches en écrit
 * plus qu'il n'en garde. Cette fusion recolle les tranches vues à chaque tour de boucle — sans elle,
 * une assertion sur le début de partie mesurerait l'éviction, pas le jeu.
 */
function fusionne(vues: EntreeDuJournal[], courant: readonly EntreeDuJournal[]): EntreeDuJournal[] {
  const cle = (e: EntreeDuJournal) => JSON.stringify(e);
  for (let k = Math.min(vues.length, courant.length); k >= 0; k--) {
    let recouvre = true;
    for (let i = 0; i < k; i++) if (cle(vues[vues.length - k + i]) !== cle(courant[i])) { recouvre = false; break; }
    if (recouvre) return [...vues, ...courant.slice(k)];
  }
  return [...vues, ...courant];
}

/** Le compte de jeu de taverne d'une entrée, à défaut `undefined`. */
const compteDe = (e: EntreeDuJournal | undefined): Extract<CompteDeFlux, { flux: 'jeuDeTaverne' }> | undefined =>
  e?.sorte === 'compte' && e.compte.flux === 'jeuDeTaverne' ? e.compte : undefined;

/** Ce que la clôture verse au héros `id` : la somme de ses faits d'argent écrits après le jalon de clôture. */
function verseALaCloture(entrees: readonly EntreeDuJournal[], id: string): number {
  const i = entrees.findIndex((e) => e.sorte === 'jalon' && e.jalon.flux === 'jeuDeTaverne' && e.jalon.moment === 'cloture');
  expect(i, 'la partie se clôt au journal').toBeGreaterThanOrEqual(0);
  return entrees.slice(i + 1).reduce((n, e) => n + (e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.cible === id ? e.fait.valeur : 0), 0);
}

/**
 * Joue la partie jusqu'au bout. `des` = les dés POSÉS pour les tours du héros, consommés dans
 * l'ordre (au-delà, le dé est tiré). `choix` = la clé tranchée sur chaque étape de choix.
 */
async function drain(opts: { des?: number[]; choix?: string } = {}): Promise<{ trace: Trace[]; entrees: EntreeDuJournal[]; journal: string[] }> {
  const trace: Trace[] = [];
  let journal: EntreeDuJournal[] = [];
  const des = [...(opts.des ?? [])];
  for (let i = 0; i < 400; i++) {
    journal = fusionne(journal, get().journal);
    const p = get().pendingCascade;
    if (p) {
      const cur = p.participants[p.cursor];
      if (cur) {
        const enCours = get().sequence?.chargeUtile as { manche?: number } | undefined;
        trace.push({
          id: cur.id, kind: cur.kind, manche: enCours?.manche ?? 0, round: get().sequence?.manche ?? 0,
          ...(cur.actorId ? { actorId: cur.actorId } : {}),
        });
      }
      avanceEtapeCascade(get, (st) => (st.table && !st.table.result ? des.shift() : undefined), () => opts.choix);
    }
    await tick();
    journal = fusionne(journal, get().journal);
    if (!get().pendingCascade && !get().sequence) break;
  }
  const entrees = fusionne(journal, get().journal);
  return { trace, entrees, journal: entrees.map((e) => texteOuNomDe(e)) };
}

function heros(): Combatant {
  return tousLesHerosDeScenario(idsDeTest)[0] as Combatant;
}

/** Un héros à la bourse garnie, seul au groupe. */
function tableDeJeu(brass = 2000): Combatant {
  const a = heros();
  banc.setState({ party: [a] });
  verserEnBourse(get, banc.setState, a.id, { gold: 0, silver: 0, brass });
  return get().party[0];
}

/**
 * Joue une partie complète et RECOMPTE le solde du héros depuis ce que le journal RACONTE (mise de
 * chaque manche, pot empoché, mise reprise, remise payée) : le solde annoncé et la bourse doivent
 * tomber sur ce compte-là.
 */
async function partieComptee(des: number[], opts: { ante?: number; joueurs?: number } = {}) {
  const ante = opts.ante ?? 100;
  const a = tableDeJeu();
  const avant = toBrass(bourseOf(get().party[0]));
  get().jouerALaTaverne(a.id, {
    gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' },
    stakeBrass: ante, tablePlayers: opts.joueurs ?? 3,
  });
  const { entrees, journal, trace } = await drain({ des });
  let attendu = 0;
  for (const c of entrees.map(compteDe)) {
    if (c?.quoi === 'mise') attendu -= c.mise; // le héros est solvable : il mise
    else if (c?.quoi === 'pot' && c.joueur.id === a.id) attendu += c.mouvement === 'remise' ? -c.montant : c.montant;
  }
  return {
    a, attendu, entrees, journal, trace, avant,
    apres: toBrass(bourseOf(get().party[0])),
    verse: verseALaCloture(entrees, a.id),
  };
}

beforeEach(() => {
  banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  seedBattleRng(7);
});

describe('Al-zahr — les effets de pot (famille 5, socle)', () => {
  const params = tavernParams(findTavernGameById('al-zahr')!);
  const tour = (roll: number, cible: number, pot: number) => resolveSequencePotTurn(params, { roll, target: cible, ante: 100, pot });

  it('2 : le joueur QUITTE la manche', () => {
    expect(tour(2, 10, 300).outcome).toEqual({ out: true });
  });

  it('3 à 6 : remettre une mise, ou abandonner — le montant dû est PARAMÉTRÉ par la plage', () => {
    expect(tour(4, 10, 300).outcome).toEqual({ choose: true, owes: 100 });
  });

  it('7 à 15 : la cible atteinte remporte la manche, sinon le total devient la cible du suivant', () => {
    expect(tour(10, 10, 300).outcome).toEqual({ wins: true });
    expect(tour(12, 10, 300).outcome).toEqual({ target: 12 });
  });

  it('16 à 19 : une mise reprise dans le pot — jamais plus que ce qu’il contient', () => {
    expect(tour(17, 10, 300).outcome).toEqual({ takes: 100 });
    expect(tour(17, 10, 40).outcome).toEqual({ takes: 40 });
  });

  it('20 : le pot est raflé', () => {
    expect(tour(20, 10, 300).outcome).toEqual({ wins: true });
  });

  it('l’ORDRE du tour saute les joueurs sortis — un éliminé ne relance jamais', () => {
    const seats = [
      { id: 'a', label: fixtureText('A'), hero: true },
      { id: 'b', label: fixtureText('B'), hero: false },
      { id: 'c', label: fixtureText('C'), hero: false },
    ];
    expect(potProchain(seats, 0, [])).toBe(1);
    expect(potProchain(seats, 0, ['b'])).toBe(2);
    expect(potProchain(seats, 2, ['a'])).toBe(1);
    expect(potProchain(seats, 1, ['c', 'a']), 'plus personne d’autre en jeu').toBe(1);
  });

  it('la donnée porte la règle : dés, plage de cible et manches par joueur', () => {
    const jeu = findTavernGameById('al-zahr')!;
    expect(jeu.pot).toBeTruthy();
    expect(formatDice(deDeLaTableTiree(jeu.pot!)), 'NADJ 55 l.7').toBe('2d10');
    expect(jeu.pot!.targetRange).toEqual({ min: 7, max: 15 });
    expect(jeu.pot!.rows.map((r) => r.potEffectId)).toEqual([
      'quitte-la-manche', 'remise-ou-abandon', 'cible-ou-passe', 'reprend-mise', 'rafle-le-pot',
    ]);
    expect(jeu.desc?.startsWith('**Jeu :** chaque joueur ajoute une mise égale au pot.')).toBe(true);
    expect(jeu.desc, 'NADJ 55 l.7').toContain('la possibilité de lancer les dés en premier.');
  });
});

describe('Al-zahr — la partie au store', () => {
  it('partie entière : la bourse du héros bouge EXACTEMENT du solde annoncé', async () => {
    const a = tableDeJeu();
    const avant = toBrass(bourseOf(get().party[0]));
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    expect(get().sequence?.definition).toBe('tavern');
    const { entrees } = await drain();
    const res = get().tavernGames!.result!;
    expect(res.jeu).toEqual({ category: 'tavernGames', id: 'al-zahr' });
    expect(res.partie).toMatchObject({ forme: 'pot', mise: 100 });
    const soldes = res.partie.forme === 'pot' ? res.partie.soldes : [];
    expect(soldes.map((s) => s.joueur.nom), 'chaque joueur de la table, pas le seul vis-à-vis (MyEdO/game#2881)').toHaveLength(3);
    expect(soldes.reduce((n, s) => n + s.montant, 0), 'ce que l’un gagne, les autres le perdent').toBe(0);
    expect(soldes.find((s) => s.joueur.id === a.id)?.montant ?? 0).toBe(verseALaCloture(entrees, a.id));
    expect(toBrass(bourseOf(get().party[0]))).toBe(avant + verseALaCloture(entrees, a.id));
    expect(get().sequence).toBeNull();
  });

  it('ABANDON en cours de manche (NADJ 55 l.7) : FERMÉ « entre deux manches » — tour du héros, pli dû, fenêtre d’un autre héros ; on n’en sort que par le pli', () => {
    seedBattleRng(1);
    const [a, b] = tousLesHerosDeScenario(idsDeTest).slice(0, 2) as [Combatant, Combatant];
    banc.setState({ party: [a, b] });
    for (const h of [a, b]) verserEnBourse(get, banc.setState, h.id, { gold: 0, silver: 0, brass: 3000 });
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'heros', id: b.id }, stakeBrass: 10, tablePlayers: 3 });
    const cur = () => get().pendingCascade!.participants[get().pendingCascade!.cursor];
    const fermeEntreDeuxManches = (quoi: string) => {
      expect(sequenceAbandonEtatOf(get)?.refus, `${quoi} : fermé`).toEqual({ motif: 'abandonEntreDeuxManches' });
      get().jetRegler('cascade', 'abandon', true);
      expect(get().sequence?.abandon, `${quoi} : aucune demande posée`).toBeUndefined();
    };
    get().jetRegler('cascade', 'choix', '10', cur().id);
    get().jetValider('cascade');
    expect(cur().table && !cur().table!.result && cur().actorId, 'tour du challenger, dé non posé').toBe(a.id);
    fermeEntreDeuxManches('tour non lancé du challenger');
    get().jetImposerLeResultat('cascadeTirage', 4, cur().id);
    get().jetValider('cascade');
    get().jetRegler('cascade', 'choix', '4', cur().id);
    get().jetValider('cascade');
    expect(cur().kind, 'le 4 appende « remettre ou abandonner »').toBe('tavernePotCoucher');
    expect(cur().defaultChoice, 'aucune demande ne fait du pli un défaut').toBe('remise');
    fermeEntreDeuxManches('pli dû');
    // Le PLI est la sortie RAW : le challenger quitte la manche, qui se joue entre les restants.
    get().jetRegler('cascade', 'choix', 'abandon', cur().id);
    get().jetValider('cascade');
    const fenetres: string[] = [];
    let fenetreDeB = false;
    for (let i = 0; i < 200 && get().pendingCascade && (get().sequence?.chargeUtile as { manche?: number } | undefined)?.manche === 1; i++) {
      const st = cur();
      fenetres.push(st.actorId === a.id ? 'A' : st.actorId === b.id ? 'B' : 'autre');
      if (st.actorId === b.id && st.table && !st.table.result && !fenetreDeB) { fenetreDeB = true; fermeEntreDeuxManches('fenêtre de B'); }
      avanceEtapeCascade(get);
    }
    expect(get().journal).toContainEqual({ sorte: 'geste', acteur: { id: a.id, nom: a.label }, geste: { verbe: 'abandonnerLaManche' } });
    expect(fenetreDeB, 'B garde ses fenêtres après le pli').toBe(true);
    expect(fenetres.filter((f) => f !== 'B'), 'ni le plié, ni un habitué n’ont de fenêtre').toEqual([]);
    expect((get().sequence?.chargeUtile as { manche?: number } | undefined)?.manche, 'la manche suivante s’ouvre').toBe(2);
  });

  it('ABANDON à la fenêtre d’OUVERTURE (NADJ 55 l.7) : rien n’est encore misé — la manche n’est pas jouée, la partie est perdue', () => {
    const a = tableDeJeu();
    const avant = toBrass(bourseOf(get().party[0]));
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const cur = () => get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(cur().kind).toBe('tavernePotCible');
    expect(sequenceAbandonOf(get), 'entre deux manches : offert').not.toBeNull();
    get().jetRegler('cascade', 'abandon', true);
    expect(get().sequence).toBeNull();
    expect(toBrass(bourseOf(get().party[0])) - avant, 'aucune mise prise').toBe(0);
    expect(get().journal.some((l) => compteDe(l)?.quoi === 'mise'), 'la manche n’est pas ouverte').toBe(false);
    const res = get().tavernGames!.result!;
    expect(res.resultat.winner, 'abandonner, c’est perdre').toBe('adversaire');
    expect(res.resultat.rounds, 'aucune manche jouée').toBe(0);
  });

  it('ABANDON à l’ouverture d’une manche SUIVANTE annoncée par un autre : fenêtre du challenger, la manche jouée reste soldée', () => {
    const a = tableDeJeu();
    const avant = toBrass(bourseOf(get().party[0]));
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const cur = () => get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', '7', cur().id);
    get().jetValider('cascade');
    get().jetImposerLeResultat('cascadeTirage', 20, cur().id);
    get().jetValider('cascade');
    expect((get().sequence!.chargeUtile as { manche: number }).manche).toBe(2);
    expect(cur().kind, 'ouverture de la manche 2').toBe('tavernePotCible');
    expect(cur().actorId, 'l’annonce d’un autre se lit à la fenêtre du challenger').toBe(a.id);
    expect(cur().options, 'ce n’est pas lui qui choisit la cible').toBeUndefined();
    expect(sequenceAbandonOf(get), 'entre deux manches : offert').not.toBeNull();
    get().jetRegler('cascade', 'abandon', true);
    expect(get().sequence).toBeNull();
    expect(toBrass(bourseOf(get().party[0])) - avant, 'la manche 1 raflée : +200, la 2 n’a rien coûté').toBe(200);
    expect(get().tavernGames!.result!.resultat.rounds).toBe(1);
  });

  it('la MISE puis la CIBLE (NADJ 55 l.7) : l’ouverture ne prend rien ; sa clôture prélève la mise de chacun, puis la cible est annoncée', () => {
    const a = tableDeJeu();
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const payload = () => get().sequence!.chargeUtile as { pot?: number; net?: Record<string, number>; seats?: unknown[]; mises?: Record<string, number>; target?: number | null };
    expect(payload().seats).toHaveLength(3);
    expect(payload().pot, 'fenêtre d’ouverture : pot vide').toBe(0);
    expect(payload().net?.[a.id] ?? 0, 'rien n’est engagé').toBe(0);
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', '9', cur.id);
    get().jetValider('cascade');
    expect(payload().pot, '3 joueurs × 100 sc').toBe(300);
    expect(payload().net?.[a.id], 'le héros a engagé sa mise').toBe(-100);
    expect(Object.values(payload().mises ?? {}).reduce((x, y) => x + y, 0), 'Σ mises = pot').toBe(300);
    expect(payload().target).toBe(9);
    const journal = get().journal;
    const mise = journal.findIndex((l) => compteDe(l)?.quoi === 'mise');
    expect(journal[mise], 'la mise est journalisée').toEqual({ sorte: 'compte', compte: { flux: 'jeuDeTaverne', quoi: 'mise', manche: 1, mise: 100, pot: 300 } });
    expect(journal[mise + 1], 'puis la cible').toEqual({ sorte: 'geste', acteur: { id: a.id, nom: a.label }, geste: { verbe: 'annoncerLeNombre', nombre: 9 } });
  });

  it('REPRISE au-delà de sa mise (NADJ 55 l.7) : Σ mises = pot à chaque instant, et l’interruption ANNULE la manche', () => {
    const a = tableDeJeu();
    seedBattleRng(3);
    const avant = toBrass(bourseOf(get().party[0]));
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    banc.setState({ sequence: { ...get().sequence!, parametres: { ...get().sequence!.parametres, maxRounds: 8 } } });
    let sousSaMise = false;
    for (let i = 0; i < 60 && get().pendingCascade; i++) {
      const p = get().sequence?.chargeUtile as { pot?: number; mises?: Record<string, number> } | undefined;
      if (p) {
        expect(Object.values(p.mises ?? {}).reduce((x, y) => x + y, 0), `pas ${i} : Σ mises = pot`).toBe(p.pot ?? 0);
        if ((p.mises?.[a.id] ?? 0) < 0) sousSaMise = true;
      }
      avanceEtapeCascade(get, (st) => (st.table && !st.table.result ? 17 : undefined), (st) => (st.kind === 'tavernePotCible' ? '15' : undefined));
    }
    expect(sousSaMise, 'le héros a repris plus qu’il n’avait mis').toBe(true);
    expect(get().journal.some((l) => compteDe(l)?.quoi === 'rendu'), 'la partie est interrompue manche en vol').toBe(true);
    expect(toBrass(bourseOf(get().party[0])) - avant, 'la manche annulée : la bourse revient à son état d’avant').toBe(0);
  });

  it('mise plafonnée à la bourse du challenger', () => {
    const a = tableDeJeu(50);
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100000 });
    expect((get().sequence!.chargeUtile as { stakeBrass: number }).stakeBrass).toBe(50);
  });

  it('sans le sou : aucune partie ne s’ouvre (garde explicite, la source est muette)', () => {
    const a = heros();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100 });
    expect(get().sequence).toBeNull();
    expect(get().pendingCascade).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'potSansMise', qui: a.label });
  });

  it('ÉLIMINÉ (2) : le joueur ne relance plus de la manche — les autres, si', async () => {
    const a = tableDeJeu();
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    // Cible annoncée par le héros (il ouvre la manche), puis son 1ᵉʳ lancer POSÉ à 2.
    const { trace, entrees, journal } = await drain({ des: [2] });
    const sien = trace.filter((s) => s.kind === 'tavernePotTour' && s.manche === 1 && s.actorId === a.id);
    expect(sien, 'un seul lancer du héros dans la manche : le 2 l’en a sorti').toHaveLength(1);
    const quitte = entrees.findIndex((e) => {
      const c = compteDe(e);
      return c?.quoi === 'totalDuPot' && c.joueur.nom === nomDe(a) && c.total === 2 && 'issue' in c && c.issue.out === true;
    });
    expect(quitte, 'le journal dit la sortie').toBeGreaterThanOrEqual(0);
    // La manche CONTINUE sans lui : les autres joueurs enchaînent leurs tours après sa sortie, et
    // jusqu'à la manche SUIVANTE (où il remise), plus une seule ligne ne le nomme.
    const manche2 = entrees.findIndex((e) => { const c = compteDe(e); return c?.quoi === 'mise' && c.manche === 2; });
    const apres = journal.slice(quitte + 1, manche2 > quitte ? manche2 : undefined);
    expect(apres.some((l) => l.includes('habitué') || l.includes('adversaire de la salle'))).toBe(true);
    expect(apres.some((l) => l.startsWith(a.label)), 'aucun tour du sorti dans la manche').toBe(false);
  });

  it('le POT va au vainqueur : un 20 rafle les mises de la table', async () => {
    const a = tableDeJeu();
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const { entrees } = await drain({ des: [20] });
    expect(entrees).toContainEqual({ sorte: 'compte', compte: { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'rafle', joueur: { id: a.id, nom: nomDe(a) }, montant: 300 } });
  });

  it('GAGNANT : le solde de la bourse est EXACTEMENT la somme des mouvements racontés', async () => {
    const { attendu, verse, avant, apres } = await partieComptee([20]);
    expect(attendu, 'ce run se solde par un gain (sinon le crédit n’est pas exercé)').toBeGreaterThan(0);
    expect(verse, 'le solde versé suit les mouvements du journal').toBe(attendu);
    expect(apres, 'et la bourse a réellement bougé d’autant').toBe(avant + attendu);
  });

  it('PERDANT : la mise perdue sort réellement de la bourse', async () => {
    const { attendu, verse, avant, apres } = await partieComptee([2, 2, 2]);
    expect(attendu, 'ce run se solde par une perte (sinon le débit n’est pas exercé)').toBeLessThan(0);
    expect(verse).toBe(attendu);
    expect(apres).toBe(avant + attendu);
  });

  /** À deux : `a` rafle la première manche (20), où son compagnon `b` mise son dernier sou ; la seconde ne peut pas s'ouvrir. */
  async function compagnonRuineEnUneManche() {
    const [a, b] = tousLesHerosDeScenario(idsDeTest) as Combatant[];
    banc.setState({ party: [a, b] });
    verserEnBourse(get, banc.setState, a.id, { gold: 0, silver: 0, brass: 5000 });
    verserEnBourse(get, banc.setState, b.id, { gold: 0, silver: 0, brass: 100 - toBrass(bourseOf(get().party[1])) });
    const avant = toBrass(bourseOf(get().party[0]));
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'heros', id: b.id }, stakeBrass: 100, tablePlayers: 2 });
    return { a, b, avant, entrees: (await drain({ des: [20] })).entrees };
  }

  it('D1 — manche impossible à ouvrir : AUCUNE mise n’est prise (quorum avant débit)', async () => {
    const { a, b, avant, entrees } = await compagnonRuineEnUneManche();
    expect(toBrass(bourseOf(get().party[0])), 'la mise du solvable à la seconde manche n’est pas partie en fumée').toBe(avant + 100);
    expect(verseALaCloture(entrees, a.id)).toBe(100);
    expect(entrees.map(compteDe).filter((c) => c?.quoi === 'sansMise'), 'le journal nomme le fauché').toEqual([{ flux: 'jeuDeTaverne', quoi: 'sansMise', joueur: { id: b.id, nom: nomDe(b) } }]);
    expect(entrees).toContainEqual(entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'plusDeMiseur' }));
  });

  it('D1 — manche impossible à ouvrir : une ligne par fauché, une d’arrêt, une de dénouement, écrites UNE fois', async () => {
    const { a, entrees } = await compagnonRuineEnUneManche();
    const lignes = entrees.map((e) => compteDe(e)?.quoi ?? (e.sorte === 'jalon' && e.jalon.flux === 'jeuDeTaverne' ? e.jalon.moment : undefined));
    expect(lignes.filter((l) => l === 'sansMise' || l === 'arret' || l === 'cloture'), 'le fauché, l’arrêt de la manche, le dénouement de la partie').toEqual(['sansMise', 'arret', 'cloture']);
    expect(get().sequence, 'la séquence est close').toBeNull();
    expect(get().pendingCascade, 'aucune étape ne reste en attente').toBeNull();
    expect(get().tavernGames!.result!.resultat, 'la partie se dénoue sur la manche jouée').toEqual({ winner: 'joueur', dr: { joueur: 1, adversaire: 0 }, rounds: 1 });
    expect(verseALaCloture(entrees, a.id), 'le gain de la seule manche jouée').toBe(100);
  });

  it('D2 — 6 joueurs, 10 graines : aucune borne, aucun pot évaporé, solde exact', async () => {
    for (let graine = 1; graine <= 10; graine++) {
      banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
      seedBattleRng(graine);
      const { attendu, verse, avant, apres, entrees } = await partieComptee([], { joueurs: 6 });
      expect(entrees.some((e) => e.sorte === 'jalon' && e.jalon.flux === 'sequence'), `graine ${graine} : partie coupée par l’anti-boucle`).toBe(false);
      expect(entrees.some((e) => compteDe(e)?.quoi === 'rendu'), `graine ${graine} : pot resté sur la table`).toBe(false);
      expect(verse, `graine ${graine} : solde ≠ mouvements racontés`).toBe(attendu);
      expect(apres, `graine ${graine} : bourse ≠ solde`).toBe(avant + attendu);
    }
  });

  it('D2 — partie INTERROMPUE : le pot en vol revient à ceux qui l’ont mis, et l’issue suit la bourse', async () => {
    const a = tableDeJeu();
    // Borne ramenée à un seul tour : la partie est coupée le pot encore plein (artefact d'anti-boucle).
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const avant = toBrass(bourseOf(get().party[0]));
    banc.setState({ sequence: { ...get().sequence!, parametres: { ...get().sequence!.parametres, maxRounds: 2 } } });
    const { entrees } = await drain();
    expect(entrees.some((e) => compteDe(e)?.quoi === 'rendu'), 'la reprise est dite').toBe(true);
    expect(verseALaCloture(entrees, a.id), 'sa mise lui est revenue').toBe(0);
    expect(toBrass(bourseOf(get().party[0]))).toBe(avant);
  });

  it('l’ENCART de résultat dit l’ISSUE au moment du jet, jamais la seule fourchette', () => {
    const a = tableDeJeu();
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    // 1) le héros ouvre la manche : il annonce la cible (défaut de l'étape de choix = 7).
    const cibleStep = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(cibleStep.kind).toBe('tavernePotCible');
    get().jetRegler('cascade', 'choix', '7', cibleStep.id);
    get().jetValider('cascade');
    // 2) son lancer POSÉ à 7 atteint la cible : l'encart le dit AVANT le commit.
    const tour = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(tour.kind).toBe('tavernePotTour');
    get().jetImposerLeResultat('cascadeTirage', 7, tour.id);
    const pose = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(pose.table!.result!.issueDuPot, 'la rafle est annoncée à l’écran du jet').toEqual({ wins: true });
    // 3) le journal dit le mouvement : la rafle, par la clôture seule (le lancer la tait).
    get().jetValider('cascade');
    expect(get().journal).toContainEqual({ sorte: 'compte', compte: { flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'rafle', joueur: { id: a.id, nom: nomDe(a) }, montant: 300 } });
  });

  it('le tour se tire au dé de la donnée, 2d10 : naturels de 2 à 20, porté par la seule table (NADJ 55 l.7 ; #1667)', () => {
    const a = tableDeJeu();
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const cibleStep = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', '7', cibleStep.id);
    get().jetValider('cascade');
    const tour = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(tour.kind).toBe('tavernePotTour');
    expect(formatDice(tableSpec(tour.table!))).toBe('2d10');
    expect(tableStepNaturalRange(tour.table!)).toEqual({ min: 2, max: 20 });
    get().jetImposerLeResultat('cascadeTirage', 20, tour.id);
    expect(get().pendingCascade!.participants[get().pendingCascade!.cursor].table!.result!.roll, 'un 20 se pose : il rafle le pot').toBe(20);
  });

  it('un lancer qui PASSE la cible n’annonce pas une victoire (même plage, autre issue)', () => {
    const a = tableDeJeu();
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const cibleStep = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', '7', cibleStep.id);
    get().jetValider('cascade');
    const tour = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetImposerLeResultat('cascadeTirage', 12, tour.id); // même fourchette 7-15, cible NON atteinte
    const pose = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(pose.table!.result!.issueDuPot).toEqual({ target: 12 });
  });

  it('le POT en jeu porte la mise de chaque joueur assis', () => {
    const a = tableDeJeu();
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 3 });
    const cible = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', '7', cible.id);
    get().jetValider('cascade');
    const partie = activeSequence<TavernPayload>(get)!.chargeUtile;
    expect(partie.pot).toBe(300);
    expect(partie.seats).toHaveLength(3);
  });
});

describe('Al-zahr — Maîtrise des dés et Points de Chance (NADJ 55 l.9)', () => {
  const courante = () => { const p = get().pendingCascade!; return p.participants[p.cursor]; };
  /** Le tour du héros au nombre annoncé 10, ses talents et ses Points de Chance posés. */
  function auTour(talents: Combatant['talents'], fortune: number): Combatant {
    const a = tableDeJeu();
    banc.setState({ party: [{ ...a, talents, fortune }] });
    get().jouerALaTaverne(a.id, { gameId: 'al-zahr', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 100, tablePlayers: 2 });
    for (let i = 0; i < 10 && !['tavernePotTour', 'tavernePotDe'].includes(courante().kind); i++) avanceEtapeCascade(get, undefined, () => undefined);
    return get().party[0];
  }
  const poser = (...des: number[]) => { for (const de of des) avanceEtapeCascade(get, () => de); };
  const trancher = (cle: string) => { get().jetRegler('cascade', 'choix', cle, courante().id); get().jetValider('cascade'); };

  it('un dé de plus par niveau, deux gardés au choix : un total par paire', () => {
    auTour([{ talentId: 'maitrise-des-des', times: 2 }], 0);
    expect(get().pendingCascade!.participants.filter((e) => e.kind === 'tavernePotDe')).toHaveLength(4);
    poser(1, 2, 3, 5);
    expect(courante()).toMatchObject({ kind: 'tavernePotGarde' });
    expect(courante().options!.map((o) => Number(o.key))).toEqual([3, 4, 5, 6, 7, 8]);
    trancher('7');
    expect(get().journal.map(compteDe)).toContainEqual(expect.objectContaining({ quoi: 'totalDuPot', total: 7 }));
  });

  it('un Point de Chance relance les dés une seule fois ; sans Chance, rien n’est offert', () => {
    auTour([], 1);
    poser(4);
    expect(courante().options!.map((o) => o.key)).toEqual(['4', 'relance']);
    trancher('relance');
    expect(get().party[0].fortune).toBe(0);
    expect(courante()).toMatchObject({ kind: 'tavernePotTour' });
    poser(5);
    expect(courante()?.kind, 'le second lancer se joue tel quel').not.toBe('tavernePotGarde');
    expect(get().journal.map(compteDe).filter((c) => c?.quoi === 'totalDuPot').map((c) => (c?.quoi === 'totalDuPot' ? c.total : 0))[0]).toBe(5);
    auTour([], 0);
    poser(4);
    expect(courante()?.kind).not.toBe('tavernePotGarde');
  });

  it('le lancer qui remporte la manche n’offre pas la relance', () => {
    auTour([], 1);
    poser(20);
    expect(get().pendingCascade?.participants.some((e) => e.kind === 'tavernePotGarde') ?? false).toBe(false);
    expect(get().party[0].fortune).toBe(1);
  });
});
