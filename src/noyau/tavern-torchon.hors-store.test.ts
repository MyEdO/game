/**
 * Le jeu à lanceurs, joué sur le jeu de fixture `TORCHON_DE_FIXTURE` : le tour d'un lanceur contre un danseur tiré au
 * sort, le barème lu sur le DR net, la sanction du raté et le balayage final. NADJ 16 l.109-111
 */
import { stacks } from '../engine/conditions';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import { alcoholFailures } from '../engine/drunkenness';
import { seedBattleRng } from './battleRng';
import { findTavernGameById } from '../engine/tavernGame';
import { sequenceTableRow } from './sequenceCore';
import { tavernParams } from './tavernFlow';
import { testValue } from '../engine/skills';
import { evaluateTest, resolveOpposed, type TestResult, cibleDuTest } from '../engine/tests';
import { schema } from '../data/schemas/defs/lieux/tavernGames';
import type { Combatant } from '../engine/types';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { lireSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { versDisque } from '../data/schemas/grammaire/prose';
import { texteRedige } from '../hote/journal.testkit';
import { entreeDeCompte, type EntreeDuJournal } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { garanti } from '../lib/garanti';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { catalogueDeTaverne, TORCHON_DE_FIXTURE } from './torchonDeFixture.testkit';

const catalogue = catalogueDeTaverne();
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

const get = () => banc.getState();
const TORCHON = garanti(findTavernGameById(TORCHON_DE_FIXTURE.id, catalogue), TORCHON_DE_FIXTURE.id, 'jeu de taverne');
const BAS = fixtureText('Bas (fixture)');
const MILIEU = fixtureText('Milieu (fixture)');
const HAUT = fixtureText('Haut (fixture)');
const OPPOSANTS = { opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' } as const;

/** Les `n` héros de la partie, `s0` surchargé par `s0`. */
function heros(n: number, s0: SurchargeDeCombattant = {}): Combatant[] {
  return Array.from({ length: n }, (_, i) => combattantDeTest({ id: `s${i}`, label: `Siège ${i}`, kind: 'heros', ...(i === 0 ? s0 : {}) }));
}

/** `party` à la table du jeu de fixture, `party[0]` à l'invitation. */
function jouer(party: Combatant[]): void {
  banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  get().jouerALaTaverne(party[0].id, { gameId: TORCHON.id, ...OPPOSANTS });
}

/** Le dé qui désigne le danseur visé par le lanceur du tour, posé sur `face`. */
function viserUnDanseur(face = 1): void {
  avanceEtapeCascade(get, () => face);
}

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
      recit.push(...[msg].flat().map((e) => texteRedige(e)));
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

/** Les comptes `sanction` et `balayage` du journal. */
const sanctionsDe = (id: string) => entrees.filter((e) => e.sorte === 'compte' && e.compte.flux === 'jeuDeTaverne' && e.compte.quoi === 'sanction' && e.compte.lanceur.id === id);
function sobresAuBalayage(): unknown {
  for (const e of entrees) if (e.sorte === 'compte' && e.compte.flux === 'jeuDeTaverne' && e.compte.quoi === 'balayage') return e.compte.sobres;
  return undefined;
}

function partie(n: number, s0: SurchargeDeCombattant = {}): Combatant[] {
  const party = heros(n, s0);
  capterLeRecit();
  jouer(party);
  viserUnDanseur();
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
  posePinte(drAlcool);
}

/** Étape de pinte APPENDÉE (lancer raté d'un héros surfacé) : elle se joue dans la MÊME fenêtre. */
function posePinte(drAlcool?: number): void {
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
  banc.recomposer(catalogueDeTaverne({ 'test-plus-de-100': true }));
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
  it('construit le barème depuis 0 jusqu’à une borne haute ouverte, dans tout ordre', () => {
    const table = [...TORCHON_DE_FIXTURE.table].reverse();
    expect(parserSousCatalogue(schema, versDisque([{ ...TORCHON_DE_FIXTURE, table }]), catalogue).success).toBe(true);
    expect(parserSousCatalogue(schema, versDisque([{ ...TORCHON_DE_FIXTURE, table: undefined }]), catalogue).success).toBe(false);
    expect(parserSousCatalogue(schema, versDisque([{ ...TORCHON_DE_FIXTURE, table, roundShape: undefined }]), catalogue).success).toBe(true);
  });

  it('refuse une borne haute finie sur la dernière rangée du barème de lancer', () => {
    const table = TORCHON_DE_FIXTURE.table.map((ligne) => ligne.max === null ? { ...ligne, max: 8 } : ligne);
    const entree = { ...TORCHON_DE_FIXTURE, table };
    const parse = parserSousCatalogue(schema, versDisque([entree]), catalogue);
    expect(parse.error?.issues).toContainEqual(expect.objectContaining({ path: [0, 'table'], message: `« ${TORCHON_DE_FIXTURE.id} » : la rangée 3 est la DERNIÈRE et porte un plafond (8) : sa borne haute reste OUVERTE (\`max: null\`).` }));
    expect(parserSousCatalogue(schema, versDisque([{ ...entree, roundShape: undefined }]), catalogue).success).toBe(true);
  });

  it('le barème est lu par le SOCLE sur le DR net, rangée par rangée', () => {
    const params = { table: TORCHON.table };
    expect([0, 2, 3, 5, 6, 107].map((dr) => sequenceTableRow(params, dr)?.label)).toEqual([BAS, BAS, MILIEU, MILIEU, HAUT, HAUT]);
  });

  it('un tour = UN lanceur, opposé à UN danseur du cercle d’en face', () => {
    const party = partie(2);
    const rows = bande()!.participants!;
    expect(rows).toHaveLength(2);
    expect(rows[0].id, 'le lanceur du rang 1').toBe(party[0].id);
    expect(rows[0].interactive, 'un héros porte son jet').toBe(true);
    expect(rows[1].id).toMatch(/^danseur-/);
    expect(rows[1].label).toBe('Danseur (Humain)');
    expect(rows[1].interactive, 'le danseur esquive en témoin').toBe(false);
    expect(rows[1].result, 'son Esquive est déjà roulée').toBeTruthy();
    expect(payload()!.throwers).toHaveLength(24);
  });

  it('le danseur visé se tire parmi les 11 du cercle, avant le lancer (NADJ 16 l.111)', () => {
    const party = heros(1);
    capterLeRecit();
    jouer(party);
    const pc = get().pendingCascade!;
    expect(pc.participants[pc.cursor]).toMatchObject({ actorId: party[0].id, de: { spec: { n: 1, sides: TORCHON.dancers } } });
    viserUnDanseur(7);
    expect(get().pendingCascade!.participants.find((e) => e.de)!.de!.result).toMatchObject({ total: 7 });
    expect(get().pendingCascade!.participants[get().pendingCascade!.cursor].kind).toBe('taverneRound');
    poseLancer(7, 1);
    expect(entrees.filter((e) => e.sorte === 'de'), 'les 23 lanceurs sans fenêtre en disent chacun un').toHaveLength(23);
  });

  /** Seul le lancer d'un HÉROS ouvre une fenêtre : celui posé ici joué, les 23 lancers de figurants
   *  s'enchaînent d'office et la partie se dénoue dans la foulée. Les assertions portent donc sur le RÉCIT et l'issue. */
  it('TOUCHE : le DR net décide le barème — 6 DR net = la rangée haute', () => {
    const party = partie(1);
    poseLancer(7, 1);
    expect(toucheDe(party[0].id), 'le coup est raconté').toEqual({ rangee: HAUT, points: 3, dr: 6 });
  });

  it('TOUCHE : 107 DR net avec les Tests au-delà de 100 % tombent dans la rangée ouverte', () => {
    const party = partie(1);
    validerLancerA107DR();
    expect(toucheDe(party[0].id)).toEqual({ rangee: HAUT, points: 3, dr: 107 });
  });

  it('reprend une partie sauvegardée avec la borne haute ouverte et joue 107 DR', () => {
    const party = partie(1);
    const texte = sauverLeBanc(banc);
    chargerSurLeBanc(banc, texte);
    const table = get().sequence?.parametres.table;
    expect(table?.[table.length - 1].max).toBeNull();

    validerLancerA107DR();
    expect(toucheDe(party[0].id)).toEqual({ rangee: HAUT, points: 3, dr: 107 });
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
    { cas: 'étendu avec un trou', table: [...tableFermee, { min: 108, max: 110, points: 4, label: fixtureText('Spéciale (fixture)') }] },
  ])('signale le jet de 107 DR dans un barème $cas', ({ table }) => {
    partie(1);
    const sequence = get().sequence!;
    banc.setState({ sequence: { ...sequence, parametres: tavernParams({ ...TORCHON, table }) } });
    expect(validerLancerA107DR).toThrow('[rangée de table] « 107 » introuvable');
  });

  it('utilise la rangée qui couvre 107 DR dans un barème fermé étendu', () => {
    const party = partie(1);
    const sequence = get().sequence!;
    const table = [...tableFermee, { min: 106, max: 110, points: 4, label: fixtureText('Spéciale (fixture)') }];
    banc.setState({ sequence: { ...sequence, parametres: tavernParams({ ...TORCHON, table }) } });
    validerLancerA107DR();
    expect(toucheDe(party[0].id)).toEqual({ rangee: fixtureText('Spéciale (fixture)'), points: 4, dr: 107 });
  });

  it('TOUCHE : 3 DR net = la rangée du milieu, sous 3 DR = la rangée basse', () => {
    const party = partie(1);
    poseLancer(4, 1);
    expect(toucheDe(party[0].id)).toEqual({ rangee: MILIEU, points: 2, dr: 3 });

    const party2 = partie(1);
    poseLancer(2, 1);
    expect(toucheDe(party2[0].id)).toEqual({ rangee: BAS, points: 1, dr: 1 });
  });

  it('la pinte utilise la Résistance à l’alcool du lanceur', () => {
    partie(1, { characteristics: { endurance: 67 }, skills: [{ id: 'resistance-a-l-alcool', characteristic: 'endurance', advances: 9 }] });
    validerLancer((danseur, cible) => ({ roll: 11, target: cible, sl: drFixe(danseur ? 5 : 0), success: verdictFixe(true) }));
    const pinte = get().pendingCascade!.participants.find((step) => step.kind === 'taverneBoisson')!;
    expect(pinte.base).toBe(76);
    expect(pinte.target).toBe(testValue(get().party[0], { skill: { id: 'resistance-a-l-alcool' } }));
  });

  it('RATÉ : la pinte s’ouvre dans la MÊME fenêtre, et son échec se compte et enivre (l.111)', () => {
    const party = partie(1);
    poseLancer(0, 5, -2);
    expect(sanctionsDe(party[0].id), 'le pot non vidé se compte').toEqual([
      entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'sanction', jeu: { category: 'tavernGames', id: TORCHON.id }, lanceur: { id: party[0].id, nom: party[0].label } }),
    ]);
    expect(alcoholFailures(get().party.find((h) => h.id === party[0].id)!), 'l’op `intoxicate` a joué').toBe(1);
  });

  it('RÉUSSI : la pinte vidée joue ses ops de réussite au lanceur, sans rien coûter à son camp (CRB 028 l.212)', () => {
    const party = partie(1);
    const seq = get().sequence!;
    const sanction = garanti(seq.parametres.throwerPenalty, TORCHON.id, 'sanction du lanceur');
    banc.setState({ sequence: { ...seq, parametres: { ...seq.parametres, throwerPenalty: { ...sanction, opsSurReussite: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } } });
    poseLancer(0, 5, 2);
    expect(sanctionsDe(party[0].id)).toEqual([]);
    expect(stacks(get().party.find((h) => h.id === party[0].id)!, 'extenue', get().catalogue)).toBe(1);
  });

  it('BALAYAGE FINAL (l.111) : qui n’a pas roulé sur le Tableau Ivre coûte 1 point — et qui l’a fait, non', () => {
    // Bonus d'Endurance de 1 : le premier échec de Résistance suffit à franchir le seuil d'Ivresse.
    partie(1, { characteristics: { endurance: 19 } });
    lesDesA(1, 100, () => {
      poseLancer(0, 5, -2);
      expect(draineCascade(get), 'le dé du Tableau Ivre, avant le balayage').toContain('operationsDe');
    });

    expect(get().sequence, 'tous ont lancé : la partie est finie').toBeNull();
    expect(sobresAuBalayage(), 'le balayage se compte').toEqual({ joueur: 11, adversaire: 12 });
    // Le balayage RETIRE : les deux totaux passent sous zéro après 24 lancers.
    const res = get().tavernGames!.result!;
    expect(res.resultat.dr.joueur, 'les points d’un camp de 12 sobres passent sous zéro').toBeLessThan(0);
    expect(res.resultat.dr.adversaire).toBeLessThan(0);
  });

  /** NADJ 16 l.111 : c'est l'ÉTAT du personnage qui répond, sans borne de partie. */
  it('BALAYAGE : un lanceur DÉJÀ ivre en arrivant ne compte pas parmi les trop sobres', () => {
    partie(1, { activeEffects: [effetDIvresseDeTest(3, 'piece-tourne')] });
    poseLancer(7, 1);

    expect(get().sequence).toBeNull();
    expect(sobresAuBalayage(), 'son ivresse d’avant la partie compte').toEqual({ joueur: 11, adversaire: 12 });
  });

  /** LE DR NET, pas le DR brut : 6 DR contre 4 DR font 2 DR NET, la rangée basse ; lu au brut, la rangée haute. */
  it('TOUCHE : c’est le DR NET qui décide — 6 DR contre 4 DR = 2 net = la rangée basse', () => {
    const party = partie(1);
    poseLancer(6, 4);
    expect(toucheDe(party[0].id)).toEqual({ rangee: BAS, points: 1, dr: 2 });
  });

  it('GRAINE RÉELLE (aucun DR posé) : la partie entière se déroule et se dénoue', () => {
    seedBattleRng(17);
    jouer(heros(2));
    for (let i = 0; i < 200 && get().pendingCascade; i++) {
      const pc = get().pendingCascade!;
      const cur = pc.participants[pc.cursor];
      if (cur?.participants) {
        for (const row of cur.participants) if (row.interactive !== false && !row.result) get().jetLancer('cascadeEnBande', row.id);
      } else if (cur && cur.target != null && !cur.result) get().jetLancer('cascade', cur.id);
      else if (cur?.de && !cur.de.result) get().jetLancer('cascadeTirage', cur.id);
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
 * ligne de TS : sa sanction et son barème sont une entrée de donnée. Mesuré en deux temps :
 *  (a) la sonde passe le schéma du fichier — c'est bien une entrée JSON valide, pas un objet forgé ;
 *  (b) ses PARAMÈTRES pilotent une partie (le flux ne lit QUE `seq.parametres` pour la sanction) :
 *      le Test de sanction ouvert est celui de la sonde, et son échec se compte.
 * L'effectif et les danseurs restent ceux du jeu ouvert (ils viennent de l'ENTRÉE, pas des paramètres) ; la
 * conversion entrée→paramètres est mesurée par `tavern-dominos-tiebreak.hors-store.test.ts`.
 */
describe('famille (10) — un 2ᵉ jeu à lanceurs est une ENTRÉE JSON', () => {
  const SONDE = {
    id: 'sonde-lanceurs',
    type: 'tavernGames',
    label: 'Sonde à lanceurs',
    descRef: TORCHON_DE_FIXTURE.descRef,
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
    },
    source: { book: 'nuits-agitees-et-dures-journees', page: 94 },
  };

  it('(a) la sonde est une entrée JSON VALIDE au schéma du fichier', () => {
    const parse = parserSousCatalogue(schema, versDisque([SONDE]), catalogue);
    expect(parse.success, parse.success ? '' : JSON.stringify(parse.error.issues.slice(0, 3))).toBe(true);
  });

  it('(b) ses paramètres pilotent la partie : SON Test de sanction s’ouvre, et son échec se compte', () => {
    const party = partie(1);
    const seq = get().sequence!;
    banc.setState({ sequence: { ...seq, parametres: tavernParams(SONDE as never) } });
    validerLancer((danseur, cible) => ({ roll: 11, target: cible, sl: drFixe(danseur ? 5 : 0), success: verdictFixe(true) }));
    const sanction = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect({ kind: sanction.kind, teste: sanction.teste, difficulty: sanction.difficulty }, 'le Test est celui de la sonde')
      .toEqual({ kind: 'taverneBoisson', teste: { skill: { id: 'calme' } }, difficulty: 'difficile' });
    posePinte(-2);
    expect(sanctionsDe(party[0].id), 'son échec se compte').toEqual([
      entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'sanction', jeu: { category: 'tavernGames', id: TORCHON.id }, lanceur: { id: party[0].id, nom: party[0].label } }),
    ]);
  });
});
