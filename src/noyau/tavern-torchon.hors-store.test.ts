/**
 * LE TORCHON TREMPÉ (NADJ 16 l.109-111) — un tour = un lanceur, la cible tirée au sort parmi les 11
 * danseurs, le barème de points en TABLE de donnée, la pinte de bière sur un raté, et le balayage
 * final « trop sobre ». Règle verbatim : « lorsque vous balancez le torchon, faites un Test opposé
 * Projectiles (Lancer) / Esquive d'un joueur choisi aléatoirement parmi les 11 danseurs. En cas de
 * succès, vous le touchez à la jambe pour 1 point. Avec au moins 3 DR […] 2 points. Si vous faites au
 * moins 6 DR […] 3 points. Si vous ratez, vous devez descendre une pinte de bière et faire un Test de
 * Résistance à l'alcool Intermédiaire (+0). En cas d'échec […] votre équipe perd 1 point. Le jeu se
 * termine lorsque tous les joueurs ont lancé la serviette. À ce stade, chaque joueur qui n'a pas
 * encore fait de jet sur le Tableau Ivre […] est considéré comme trop sobre et fait perdre 1 point à
 * son équipe. C'est l'équipe qui a le plus de points qui gagne. »
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { findTavernGameById } from '../engine/tavernGame';
import { sequenceTableRow } from './sequenceCore';
import { tavernParams } from './tavernFlow';
import { testValue } from '../engine/skills';
import { evaluateTest, resolveOpposed, type TestResult, cibleDuTest } from '../engine/tests';
import { schema } from '../data/schemas/defs/tavernGames';
import type { Combatant } from '../engine/types';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { lireSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { texteDe } from '../engine/journal.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const TORCHON = findTavernGameById('torchon')!;

/**
 * LE RÉCIT, mesuré au PUITS (`ecrireAuJournal` du noyau) et non au slot `journal` : ce slot est un ANNEAU de 40
 * lignes (`noyau/journal.ts`) alors qu'une partie de Torchon en émet ~85 d'un seul geste (le tour
 * du héros, puis les 23 tours de figurants qui s'enchaînent d'office). Le tour joué en FENÊTRE est le
 * PREMIER : ses lignes sont les premières chassées de l'anneau, alors même que le socle les a
 * produites. Le puits est la surface où le socle écrit — c'est là que se mesure « le coup est raconté ».
 */
let PUITS: JeuDuNoyau['ecrireAuJournal'];
const recit: string[] = [];
const entrees: EntreeDuJournal[] = [];
function capterLeRecit(): void {
  recit.length = 0;
  entrees.length = 0;
  banc.setState({
    ecrireAuJournal: (msg: Parameters<JeuDuNoyau['ecrireAuJournal']>[0]) => {
      entrees.push(...[msg].flat());
      recit.push(...[msg].flat().map((e) => texteDe(e)));
      PUITS(msg);
    },
  } as never);
}

/** La touche du lanceur `id` au journal : la rangée du barème, ses points, le DR net. */
function toucheDe(id: string): { rangee: string; points: number; dr: number } | undefined {
  for (const e of entrees) {
    if (e.sorte === 'compte' && e.compte.flux === 'jeuDeTaverne' && e.compte.quoi === 'touche' && e.compte.lanceur.id === id) {
      return { rangee: e.compte.rangee, points: e.compte.points, dr: e.compte.dr };
    }
  }
  return undefined;
}

function partie(n: number): Combatant[] {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, n) as Combatant[];
  banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  capterLeRecit();
  get().jouerALaTaverne(party[0].id, { gameId: 'torchon', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, allyProfil: 'elfe-haut-et-sylvain' });
  return party;
}

const bande = () => get().pendingCascade?.participants.find((s) => s.kind === 'taverneRound');
const payload = () => get().sequence?.chargeUtile as {
  throwers?: { id: string; camp: string }[];
} | undefined;

type ResultatDuLancer = Pick<TestResult, 'roll' | 'target' | 'sl' | 'success'>;

function validerLancer(resultat: (danseur: boolean, cible: number) => ResultatDuLancer): void {
  const pc = get().pendingCascade!;
  const idx = pc.participants.findIndex((s) => s.kind === 'taverneRound');
  const band = pc.participants[idx];
  const rows = band.participants!.map((r) => ({
    ...r,
    result: resultat(r.id.startsWith('danseur-'), r.target!),
  }));
  const participants = [...pc.participants];
  participants[idx] = { ...band, participants: rows };
  banc.setState({ pendingCascade: { ...pc, participants, cursor: idx } });
  get().jetValider('cascade');
}

/** Pose le DR des deux rangées du lancer, puis joue la pinte si elle s'ouvre. */
function poseLancer(drLanceur: number, drDanseur: number, drAlcool?: number): void {
  validerLancer((danseur, cible) => ({ roll: 11, target: cible, sl: drFixe(danseur ? drDanseur : drLanceur), success: verdictFixe(true) }));
  // Étape de pinte APPENDÉE (lancer raté d'un héros surfacé) : elle se joue dans la MÊME fenêtre.
  const pinte = get().pendingCascade?.participants[get().pendingCascade!.cursor];
  if (pinte?.kind === 'taverneBoisson') {
    const pc2 = get().pendingCascade!;
    const j = pc2.participants.findIndex((s) => s.kind === 'taverneBoisson');
    const parts = [...pc2.participants];
    const ok = (drAlcool ?? 1) >= 0;
    parts[j] = { ...pinte, result: { roll: ok ? 11 : 99, target: pinte.target!, sl: drFixe(drAlcool ?? 1), success: verdictFixe(ok) } };
    banc.setState({ pendingCascade: { ...pc2, participants: parts, cursor: j } });
    get().jetValider('cascade');
  }
}

function validerLancerA107DR(): void {
  banc.recomposer(catalogueDuBanc({ 'test-plus-de-100': true }));
  const lanceur = evaluateTest(1, cibleDuTest(999), 999);
  const danseur = evaluateTest(100, cibleDuTest(20), 20);
  expect(resolveOpposed(lanceur, danseur)).toMatchObject({ attackerWins: true, netSL: 107 });
  validerLancer((estDanseur) => estDanseur ? danseur : lanceur);
}

beforeEach(() => {
  PUITS = banc.getState().ecrireAuJournal;
  seedBattleRng(5);
  banc.setState({ battle: null, pendingCascade: null, sequence: null } as never);
});

describe('Le torchon trempé (NADJ 16 l.109-111)', () => {
  it('l’entrée porte la règle : 12 par équipe, 11 danseurs, le barème en table, somme par camp', () => {
    expect(TORCHON.team?.size, '« deux équipes de 12 personnes » (l.109)').toBe(12);
    expect(TORCHON.dancers, '« deux cercles de 11 joueurs » (l.109)').toBe(11);
    expect(TORCHON.table?.map((t) => [t.min, t.max, t.points])).toEqual([[0, 2, 1], [3, 5, 2], [6, null, 3]]);
    expect(TORCHON.campScore).toBe('sum');
  });

  it('construit le barème depuis 0 jusqu’à une borne haute ouverte, dans tout ordre', () => {
    const table = [...TORCHON.table!].reverse();
    expect(parserSousCatalogue(schema, [{ ...TORCHON, table }], catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, [{ ...TORCHON, table: undefined }], catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(schema, [{ ...TORCHON, table, roundShape: undefined }], catalogueDuProcessus()).success).toBe(true);
  });

  it('refuse une borne haute finie sur la dernière rangée du barème de lancer', () => {
    const table = TORCHON.table!.map((ligne) => ligne.max === null ? { ...ligne, max: 8 } : ligne);
    const entree = { ...TORCHON, table };
    const parse = parserSousCatalogue(schema, [entree], catalogueDuProcessus());
    expect(parse.error?.issues).toContainEqual(expect.objectContaining({
      path: [0, 'table'], message: expect.stringMatching(/torchon.*rangée 3.*max: null/),
    }));
    expect(parserSousCatalogue(schema, [{ ...entree, roundShape: undefined }], catalogueDuProcessus()).success).toBe(true);
  });

  /** LA SANCTION DU RATÉ est en DONNÉE (famille 10, `NADJ 16 l.111` — la règle vit à l'Atlas et dans
   *  la `desc` de l'entrée) : aucun Test, aucune op, aucun barème de points n'est écrit dans le flux,
   *  et un second jeu à lanceurs dont le raté se paie autrement est une entrée JSON. */
  it('l’entrée DÉCLARE la sanction du raté : le Test, sa Difficulté, ses ops, ses points, le balayage, SON récit', () => {
    expect(TORCHON.throwerPenalty).toEqual({
      test: { skill: { id: 'resistance-a-l-alcool' }, difficulty: 'intermediaire' },
      label: 'Descendre une pinte',
      points: 1,
      ops: [{ op: 'intoxicate' }],
      sobrietyPoints: 1,
      lines: {
        manque: '{who} manque son coup et doit descendre une pinte.',
        reussite: '{who} vide son pot sans broncher.',
        echec: '{who} n’a pas vidé le pot à temps : son équipe perd {points} point{s}.',
        balayage: 'Trop sobres : {mien} de votre équipe, {sien} en face — {perteMien} et {perteSien} points perdus.',
      },
    });
  });

  it('le barème est lu par le SOCLE sur le DR net (jambe 1 / corps ≥3 / tête ≥6, l.111)', () => {
    const params = { table: TORCHON.table };
    expect(sequenceTableRow(params, 0)).toMatchObject({ points: 1, label: 'à la jambe' });
    expect(sequenceTableRow(params, 2)).toMatchObject({ points: 1 });
    expect(sequenceTableRow(params, 3)).toMatchObject({ points: 2, label: 'au corps' });
    expect(sequenceTableRow(params, 6)).toMatchObject({ points: 3, label: 'à la tête' });
  });

  it('un tour = UN lanceur, opposé à UN danseur tiré au sort dans le cercle d’en face', () => {
    const party = partie(2);
    const rows = bande()!.participants!;
    expect(rows).toHaveLength(2);
    expect(rows[0].id, 'le lanceur du rang 1').toBe(party[0].id);
    expect(rows[0].interactive, 'un héros porte son jet').toBe(true);
    expect(rows[1].id).toMatch(/^danseur-/);
    expect(rows[1].label, 'le danseur est nommé par son rang dans le cercle').toMatch(/^Danseur ([1-9]|1[01]) /);
    expect(rows[1].interactive, 'le danseur esquive en témoin').toBe(false);
    expect(rows[1].result, 'son Esquive est déjà roulée').toBeTruthy();
    // « le jeu se termine lorsque tous les joueurs ont lancé » : 12 + 12 lanceurs.
    expect(payload()!.throwers).toHaveLength(24);
  });

  /** Seul le lancer d'un HÉROS ouvre une fenêtre : celui posé ici joué, les 23 lancers de figurants
   *  s'enchaînent d'office et la partie se dénoue dans la foulée (c'est le comportement voulu — sinon
   *  une partie coûterait 24 fenêtres). Les assertions portent donc sur le RÉCIT et l'issue. */
  it('TOUCHE : le DR net décide le barème — 6 DR net = coup à la tête, 3 points', () => {
    const party = partie(1);
    poseLancer(7, 1); // net 6 → tête
    expect(toucheDe(party[0].id), 'le coup est raconté').toEqual({ rangee: 'à la tête', points: 3, dr: 6 });
  });

  it('TOUCHE : 107 DR net avec les Tests au-delà de 100 % donnent 3 points', () => {
    const party = partie(1);
    validerLancerA107DR();
    expect(toucheDe(party[0].id)).toEqual({ rangee: 'à la tête', points: 3, dr: 107 });
  });

  it('reprend une partie sauvegardée avec la borne haute ouverte et joue 107 DR', () => {
    const party = partie(1);
    const texte = sauverLeBanc(banc);
    chargerSurLeBanc(banc, texte);
    const table = get().sequence?.parametres.table;
    expect(table?.[table.length - 1].max).toBeNull();

    validerLancerA107DR();
    expect(toucheDe(party[0].id)).toEqual({ rangee: 'à la tête', points: 3, dr: 107 });
  });

  it('refuse le format de sauvegarde au barème exclusivement numérique', () => {
    partie(1);
    const ancienne = JSON.parse(sauverLeBanc(banc));
    ancienne.version = '225fba0c9c76d245';
    ancienne.data.sequence.parametres.table[0].min = -99;
    ancienne.data.sequence.parametres.table[2].max = 99;
    expect(lireSave(JSON.stringify(ancienne), null)).toBe('autreFormat');
  });

  const tableFermee = TORCHON.table!.map((ligne) => ligne.max === null ? { ...ligne, max: 105 } : ligne);
  it.each([
    { cas: 'tronqué avant la dernière rangée', table: TORCHON.table!.slice(0, -1) },
    { cas: 'étendu avec un trou', table: [...tableFermee, { min: 108, max: 110, points: 4, label: 'touche spéciale' }] },
  ])('signale le jet de 107 DR dans un barème $cas', ({ table }) => {
    partie(1);
    const sequence = get().sequence!;
    banc.setState({ sequence: { ...sequence, parametres: tavernParams({ ...TORCHON, table }) } });
    expect(validerLancerA107DR).toThrow('[rangée de table] « 107 » introuvable');
  });

  it('utilise la rangée qui couvre 107 DR dans un barème fermé étendu', () => {
    const party = partie(1);
    const sequence = get().sequence!;
    const table = [...tableFermee, { min: 106, max: 110, points: 4, label: 'touche spéciale' }];
    banc.setState({ sequence: { ...sequence, parametres: tavernParams({ ...TORCHON, table }) } });
    validerLancerA107DR();
    expect(toucheDe(party[0].id)).toEqual({ rangee: 'touche spéciale', points: 4, dr: 107 });
  });

  it('TOUCHE : 3 DR net = coup au corps (2 points), sous 3 DR = jambe (1 point)', () => {
    const party = partie(1);
    poseLancer(4, 1); // net 3 → corps
    expect(toucheDe(party[0].id)).toEqual({ rangee: 'au corps', points: 2, dr: 3 });

    const party2 = partie(1);
    poseLancer(2, 1); // net 1 → jambe
    expect(toucheDe(party2[0].id)).toEqual({ rangee: 'à la jambe', points: 1, dr: 1 });
  });

  it('la pinte utilise la Résistance à l’alcool du lanceur', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1) as Combatant[];
    party[0].characteristics.endurance = 67;
    party[0].characteristics.dexterite = 13;
    party[0].skills = [{ id: 'resistance-a-l-alcool', characteristic: 'endurance', advances: 9 }];
    banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    get().jouerALaTaverne(party[0].id, { gameId: 'torchon', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, allyProfil: 'elfe-haut-et-sylvain' });
    const pc = get().pendingCascade!;
    const idx = pc.participants.findIndex((step) => step.kind === 'taverneRound');
    const band = pc.participants[idx];
    const participants = [...pc.participants];
    participants[idx] = { ...band, participants: band.participants!.map((row) => ({
      ...row,
      result: { roll: 11, target: row.target!, sl: drFixe(row.id.startsWith('danseur-') ? 5 : 0), success: verdictFixe(true) },
    })) };
    banc.setState({ pendingCascade: { ...pc, participants, cursor: idx } });
    get().jetValider('cascade');
    const pinte = get().pendingCascade!.participants.find((step) => step.kind === 'taverneBoisson')!;
    expect(pinte.base).toBe(76);
    expect(pinte.target).toBe(testValue(party[0], { skill: { id: 'resistance-a-l-alcool' } }));
  });

  it('RATÉ : la pinte s’ouvre dans la MÊME fenêtre, et l’échec coûte 1 point à l’équipe (l.111)', () => {
    const party = partie(1);
    poseLancer(0, 5, -2); // le danseur esquive mieux → raté ; Résistance à l'alcool ratée
    expect(recit.some((l) => l.includes(party[0].label) && l.includes('descendre une pinte'))).toBe(true);
    expect(recit.some((l) => l.includes(party[0].label) && l.includes('perd 1 point')), 'le pot non vidé coûte 1 point').toBe(true);
    expect(get().party.find((h) => h.id === party[0].id)!.drunk?.failedTests, 'l’op `intoxicate` a joué').toBe(1);
  });

  it('BALAYAGE FINAL (l.113) : qui n’a pas roulé sur le Tableau Ivre coûte 1 point — et qui l’a fait, non', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1) as Combatant[];
    banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    capterLeRecit();
    // Bonus d'Endurance ramené à 1 : le premier échec de Résistance suffit à franchir le seuil d'Ivresse.
    party[0].characteristics.endurance = 19;
    get().jouerALaTaverne(party[0].id, { gameId: 'torchon', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, allyProfil: 'elfe-haut-et-sylvain' });
    poseLancer(0, 5, -2); // raté + Résistance ratée → Tableau Ivre roulé

    expect(get().sequence, 'tous ont lancé : la partie est finie').toBeNull();
    // 12 lanceurs par camp : tous « trop sobres » sauf le héros qui a roulé sur le Tableau Ivre.
    const balayage = recit.find((l) => l.includes('Trop sobres'))!;
    expect(balayage, 'le balayage est raconté').toBeTruthy();
    expect(balayage).toContain('11 de votre équipe');
    expect(balayage).toContain('12 en face');
    // Le balayage se lit AUSSI sur les POINTS finaux (pas seulement dans sa phrase) : il RETIRE, donc
    // les deux totaux sont négatifs après 24 lancers — un barème qui ajouterait, ou un compte inversé,
    // ne les produirait pas.
    const res = get().tavernGames!.result!;
    expect(res.resultat.dr.joueur, 'les points d’un camp de 12 sobres passent sous zéro').toBeLessThan(0);
    expect(res.resultat.dr.adversaire).toBeLessThan(0);
  });

  /**
   * Le critère du balayage (`NADJ 16 l.111`) porte sur le jet du Tableau d'Ivresse, sans borne de
   * partie : c'est l'ÉTAT du personnage qui répond. Un lanceur arrivé DÉJÀ ivre à la taverne échappe
   * donc au malus, même s'il n'a rien bu ce soir-là.
   */
  it('BALAYAGE : un lanceur DÉJÀ ivre en arrivant ne compte pas parmi les trop sobres', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1) as Combatant[];
    party[0].drunk = { failedTests: 3, drunk: true, result: 'piece-tourne' };
    banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    capterLeRecit();
    get().jouerALaTaverne(party[0].id, { gameId: 'torchon', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, allyProfil: 'elfe-haut-et-sylvain' });
    poseLancer(7, 1); // il touche : il ne boira pas de la partie

    expect(get().sequence).toBeNull();
    const balayage = recit.find((l) => l.includes('Trop sobres'))!;
    expect(balayage, 'son ivresse d’avant la partie compte').toContain('11 de votre équipe');
    expect(balayage).toContain('12 en face');
  });

  /**
   * LE DR NET, pas le DR brut : un lancer à 6 DR contre un danseur à 4 DR fait 2 DR NET — donc la
   * JAMBE (1 point). Lu au brut, le barème dirait « à la tête » (3 points). C'est le seul cas qui
   * distingue les deux lectures ; les autres tombent dans la même ligne de table.
   */
  it('TOUCHE : c’est le DR NET qui décide — 6 DR contre 4 DR = 2 net = la jambe, jamais la tête', () => {
    const party = partie(1);
    poseLancer(6, 4);
    expect(toucheDe(party[0].id)).toEqual({ rangee: 'à la jambe', points: 1, dr: 2 });
  });

  it('GRAINE RÉELLE (aucun DR posé) : la partie entière se déroule et se dénoue', () => {
    seedBattleRng(17);
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[];
    banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    get().jouerALaTaverne(party[0].id, { gameId: 'torchon', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, allyProfil: 'elfe-haut-et-sylvain' });
    for (let i = 0; i < 200 && get().pendingCascade; i++) {
      const pc = get().pendingCascade!;
      const cur = pc.participants[pc.cursor];
      if (cur?.participants) {
        for (const row of cur.participants) if (row.interactive !== false && !row.result) get().jetLancer('cascadeEnBande', row.id);
      } else if (cur && cur.target != null && !cur.result) get().jetLancer('cascade', cur.id);
      get().jetValider('cascade');
    }
    expect(get().sequence, 'la séquence est retirée').toBeNull();
    const res = get().tavernGames!.result!;
    expect(res.resultat.rounds).toBe(24);
    expect(['joueur', 'adversaire', 'egalite']).toContain(res.resultat.winner);
  });
});

/**
 * LE JEU N+1 (famille 10) — un SECOND jeu à lanceurs dont le raté se paie AUTREMENT ne coûte pas une
 * ligne de TS : sa sanction, son barème et SON RÉCIT sont une entrée de donnée. Mesuré en deux temps,
 * sans rien inventer au catalogue livré (une 2ᵉ entrée réelle demanderait une source, ch.16 n'en
 * donne qu'un jeu à lanceurs) :
 *  (a) la FIXTURE passe le schéma du fichier — c'est bien une entrée JSON valide, pas un objet forgé ;
 *  (b) ses PARAMÈTRES pilotent une partie RÉELLE (le flux ne lit QUE `seq.parametres` pour la sanction) :
 *      le récit sort en toutes lettres de la fixture, et la pinte du Torchon n'y apparaît nulle part.
 * CE QUE LA SONDE NE COUVRE PAS, dit plutôt que supposé : l'effectif et les danseurs restent ceux du
 * Torchon (ils viennent de l'ENTRÉE, pas des paramètres) — la conversion entrée→paramètres, elle, est
 * mesurée exhaustivement par `tavern-dominos-tiebreak.hors-store.test.ts`.
 */
describe('famille (10) — un 2ᵉ jeu à lanceurs est une ENTRÉE JSON, récit compris', () => {
  const FIXTURE = {
    id: 'sonde-lanceurs',
    type: 'tavernGames',
    label: 'Sonde à lanceurs',
    desc: 'Entrée de SONDE (jamais livrée au catalogue) : elle mesure qu’un 2ᵉ jeu à lanceurs se déclare.',
    skill: { id: 'projectiles', spec: 'lancer' },
    mode: 'oppose' as const,
    team: { size: 2 },
    dancers: 3,
    roundShape: 'thrower' as const,
    campScore: 'sum',
    table: [{ min: 0, max: null, points: 2, label: 'de plein fouet' }],
    throwerPenalty: {
      test: { skill: { id: 'calme' }, difficulty: 'difficile' as const },
      label: 'Garder contenance',
      points: 2,
      lines: {
        manque: '{who} rate son jet et perd la face.',
        reussite: '{who} garde contenance.',
        echec: '{who} se trouble : son camp perd {points} point{s}.',
      },
    },
    source: { book: 'nuits-agitees-et-dures-journees', page: 94 },
  };

  it('(a) la fixture est une entrée JSON VALIDE au schéma du fichier', () => {
    const parse = parserSousCatalogue(schema, [FIXTURE], catalogueDuProcessus());
    expect(parse.success, parse.success ? '' : JSON.stringify(parse.error.issues.slice(0, 3))).toBe(true);
  });

  it('(b) ses paramètres pilotent la partie : SON récit sort, et aucune pinte n’est descendue', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1) as Combatant[];
    banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    capterLeRecit();
    get().jouerALaTaverne(party[0].id, { gameId: 'torchon', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, allyProfil: 'elfe-haut-et-sylvain' });
    // La SANCTION jouée est celle des paramètres — ceux de la fixture, convertis par la même porte.
    const seq = get().sequence!;
    banc.setState({ sequence: { ...seq, parametres: tavernParams(FIXTURE as never) } });
    poseLancer(0, 5, -2); // lancer manqué, puis Test de sanction ÉCHOUÉ

    expect(recit.some((l) => l.includes('perd la face')), 'le coup manqué se raconte comme la fixture le dit').toBe(true);
    expect(recit.some((l) => l.includes('se trouble') && l.includes('2 points')), 'l’échec coûte ce qu’elle déclare').toBe(true);
    expect(recit.some((l) => /pinte|pot/i.test(l)), 'aucune phrase du Torchon ne survit à un autre jeu').toBe(false);
  });
});
