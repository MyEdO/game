/**
 * #4574, classes A et K : au jeu de MISE, le joueur dit son geste par l'entrée `geste` (annoncer le nombre cible, abandonner
 * la manche) ; le pot bouge par l'entrée `compte` (la mise, le total d'un lancer, la rafle, la reprise, la remise, le rendu).
 * L'issue d'un lancer n'a qu'une voix : le lancer la tait quand la clôture dit le mouvement du pot. NADJ 55 l.7
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { verserEnBourse } from './bourse.testkit';
import { seedBattleRng } from './battleRng';
import { entreeDeCompte, entreeDeJalon, type CompteDeFlux, type EntreeDuJournal } from '../engine/journal';
import { dePoseDe } from '../engine/journal.testkit';
import { t } from '../i18n';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { dataLabel } from '../data/schemas/dataLabel';
import { bourseOf } from '../engine/bourse';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { redigerLEntree } from '../hote/journal';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { fixtureText } from '../i18n/fixtureText';

/** L'entrée du compte `compte`. */
const C = (compte: CompteDeFlux): EntreeDuJournal => ({ sorte: 'compte', compte });

const POT = 'pot-fixture';
const source = { book: 'nuits-agitees-et-dures-journees', page: 91 } as const;
const catalogue = catalogueDeTest({
  'tavernGames.json': [{
    id: POT, type: 'tavernGames', label: 'Pot (fixture)', source, roundShape: 'pot',
    pot: {
      die: { n: 2, sides: 10 }, targetRange: { min: 7, max: 15 }, manchesPerPlayer: 1, roundsPerManche: 40,
      rows: [
        { min: 2, max: 2, potEffectId: 'quitte-la-manche', label: 'Sortie (fixture)' },
        { min: 3, max: 6, potEffectId: 'remise-ou-abandon', mises: 1, label: 'Remise (fixture)' },
        { min: 7, max: 20, potEffectId: 'cible-ou-passe', label: 'Cible (fixture)' },
      ],
    },
  }],
  'trappings.json': [{
    id: 'bourse', type: 'trappings', label: 'Bourse (fixture)', accord: 'feminin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, source: { book: 'livre-de-base', page: 1 }, container: { capacity: 1 },
  }],
  'stakes.json': [{ id: 'taverne-partie', type: 'stakes', label: 'Partie (fixture)', cascade: 'combat', template: '{jeu} contre {adversaire}.', form: 'descripteur', source }],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX,
    { id: 'jeux-de-taverne', type: 'reglesOptionnelles', label: 'Jeux de taverne', source, citation: 'NADJ 54 l.9', group: 'Activités', kind: 'flag', default: true },
    { id: 'jeux-de-taverne-rapides', type: 'reglesOptionnelles', label: 'Jeux de taverne rapides', source, citation: 'NADJ 54 l.9-11', group: 'Activités', kind: 'flag', default: false },
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); seedBattleRng(1); });
const get = () => banc.getState();
const cur = () => get().pendingCascade!.participants[get().pendingCascade!.cursor];

/** Une table de trois : le challenger `s0`, son compagnon `s1` en vis-à-vis, un habitué ; `s0` annonce le nombre cible 7. */
function tableDeTrois() {
  const s0 = combattantDeTest({ id: 's0', label: 'Siège zéro', camp: 'groupe' });
  const s1 = combattantDeTest({ id: 's1', label: 'Siège un', camp: 'groupe' });
  banc.setState({ battle: null, party: [s0, s1], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  for (const h of [s0, s1]) verserEnBourse(get, banc.setState, h.id, { gold: 0, silver: 0, brass: 3000 });
  get().jouerALaTaverne(s0.id, { gameId: POT, opponent: { nature: 'heros', id: s1.id }, stakeBrass: 10, tablePlayers: 3 });
  const n = get().journal.length;
  get().jetRegler('cascade', 'choix', '7', cur().id);
  get().jetValider('cascade');
  return { s0: { id: s0.id, nom: 'Siège zéro' }, ouverture: get().journal.slice(n) };
}

/** Le dé du lancer de `s0` imposé à `n`, au journal. */
const deFixe = (n: number): EntreeDuJournal => ({ ...dePoseDe(fixtureText('Siège zéro'), n, { n: 2, sides: 10 }), deFixe: true });

/** Impose le dé du lancer courant à `n`, valide, et rend ce que le journal en a reçu. */
function lancer(n: number): EntreeDuJournal[] {
  const avant = get().journal.length;
  get().jetImposerLeResultat('cascadeTirage', n, cur().id);
  get().jetValider('cascade');
  return get().journal.slice(avant);
}

/** Ce que chaque siège gagne ou perd à une manche rejouée d'une mise de 10 sous, raflée par le premier. */
const SOLDES = [{ joueur: { id: 's0', nom: 'Siège zéro' }, montant: 10 }, { joueur: { id: 's1', nom: 'Siège un' }, montant: -10 }];

describe('jeu de mise : le geste du joueur, une seule voix par issue (C16-C17e, C18, C18b ; NADJ 55 l.7)', () => {
  it('l’ouverture dit la mise et le pot, puis le nombre cible annoncé par le premier joueur', () => {
    const { s0, ouverture } = tableDeTrois();
    expect(ouverture).toEqual([
      C({ flux: 'jeuDeTaverne', quoi: 'mise', manche: 1, mise: 10, pot: 30 }),
      { sorte: 'geste', acteur: s0, geste: { verbe: 'annoncerLeNombre', nombre: 7 } },
    ]);
  });

  it('le 2 sort le joueur de la manche : le dé, puis le total et son issue, rien d’autre', () => {
    const { s0 } = tableDeTrois();
    expect(lancer(2)).toEqual([
      deFixe(2),
      { ...C({ flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: s0, total: 2, issue: { out: true }, plage: fixtureText('Sortie (fixture)') }), deFixe: true },
    ]);
  });

  it('la remise payée : le total offre la remise, la clôture dit la mise remise', () => {
    const { s0 } = tableDeTrois();
    const n = get().journal.length;
    lancer(4);
    get().jetRegler('cascade', 'choix', 'remise', cur().id);
    get().jetValider('cascade');
    expect(get().journal.slice(n)).toEqual([
      deFixe(4),
      { ...C({ flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: s0, total: 4, issue: { choose: true, owes: 10 }, plage: fixtureText('Remise (fixture)') }), deFixe: true },
      C({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'remise', joueur: s0, montant: 10 }),
    ]);
  });

  it('abandonner sur une remise due : le dé, le total et son issue, puis le geste', () => {
    const { s0 } = tableDeTrois();
    const n = get().journal.length;
    lancer(4);
    get().jetRegler('cascade', 'choix', 'abandon', cur().id);
    get().jetValider('cascade');
    expect(get().journal.slice(n)).toEqual([
      deFixe(4),
      { ...C({ flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: s0, total: 4, issue: { choose: true, owes: 10 }, plage: fixtureText('Remise (fixture)') }), deFixe: true },
      { sorte: 'geste', acteur: s0, geste: { verbe: 'abandonnerLaManche' } },
    ]);
  });

  it('la cible atteinte : le total tait la rafle, que la clôture dit avec le pot empoché', () => {
    const { s0 } = tableDeTrois();
    expect(lancer(7)).toEqual([
      deFixe(7),
      { ...C({ flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur: s0, total: 7 }), deFixe: true },
      C({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'rafle', joueur: s0, montant: 30 }),
    ]);
  });

  it('une mise reprise : le total tait la reprise, que la clôture dit avec la somme reprise', () => {
    const REPRISE = 'pot-reprise-fixture';
    const jeu = collectionDuCatalogue('tavernGames', catalogue)[0];
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'tavernGames.json': [{ ...jeu, id: REPRISE, label: 'Pot à reprise (fixture)', pot: { ...jeu.pot!, rows: [
      { min: 2, max: 20, potEffectId: 'reprend-mise', mises: 1, label: 'Reprise (fixture)' },
    ] } }] }));
    const s0 = combattantDeTest({ id: 's0', label: 'Siège zéro', camp: 'groupe' });
    const s1 = combattantDeTest({ id: 's1', label: 'Siège un', camp: 'groupe' });
    banc.setState({ battle: null, party: [s0, s1], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    for (const h of [s0, s1]) verserEnBourse(get, banc.setState, h.id, { gold: 0, silver: 0, brass: 3000 });
    get().jouerALaTaverne(s0.id, { gameId: REPRISE, opponent: { nature: 'heros', id: s1.id }, stakeBrass: 10, tablePlayers: 3 });
    get().jetRegler('cascade', 'choix', '7', cur().id);
    get().jetValider('cascade');
    const joueur = { id: s0.id, nom: 'Siège zéro' };
    expect(lancer(5)).toEqual([
      deFixe(5),
      { ...C({ flux: 'jeuDeTaverne', quoi: 'totalDuPot', joueur, total: 5 }), deFixe: true },
      C({ flux: 'jeuDeTaverne', quoi: 'pot', mouvement: 'reprise', joueur, montant: 10 }),
    ]);
  });

  it('la partie interrompue à sa borne : le pot en vol est rendu', () => {
    const jeu = collectionDuCatalogue('tavernGames', catalogue)[0];
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'tavernGames.json': [{ ...jeu, pot: { ...jeu.pot!, roundsPerManche: 1 } }] }));
    tableDeTrois();
    for (let total = 8; get().sequence && total <= 20; total++) lancer(total);
    expect(get().sequence, 'la borne interrompt la partie').toBeNull();
    expect(get().journal.filter((e) => e.sorte === 'compte').slice(-1)).toEqual([C({ flux: 'jeuDeTaverne', quoi: 'rendu', montant: 30 })]);
  });
});

describe('jeu de mise : l’arrêt et le pot vide sont des jalons (C23, C24 ; NADJ 55 l.7 ; #7051)', () => {
  const jalonsDe = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
  /** Deux sièges de héros au jeu `jeu`, la bourse de chacun créditée de `bourses`, à la mise `mise`. */
  function tableDeDeux(bourses: [number, number], mise: number, jeu = POT) {
    const s0 = combattantDeTest({ id: 's0', label: 'Siège zéro', camp: 'groupe' });
    const s1 = combattantDeTest({ id: 's1', label: 'Siège un', camp: 'groupe' });
    banc.setState({ battle: null, party: [s0, s1], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    bourses.forEach((brass, i) => { if (brass) verserEnBourse(get, banc.setState, [s0, s1][i].id, { gold: 0, silver: 0, brass }); });
    get().jouerALaTaverne(s0.id, { gameId: jeu, opponent: { nature: 'heros', id: s1.id }, stakeBrass: mise, tablePlayers: 2 });
  }

  it('C23 — un siège insolvable à l’ouverture de la manche : plus de miseur, la partie s’arrête', () => {
    tableDeDeux([3000, 10], 10);
    get().jetRegler('cascade', 'choix', '7', cur().id);
    get().jetValider('cascade');
    get().jetImposerLeResultat('cascadeTirage', 7, cur().id);
    get().jetValider('cascade');
    const cloture = {
      flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id: POT }, joueur: { id: 's0', nom: 'Siège zéro' },
      adversaire: { id: 's1', nom: 'Siège un' }, resultat: { winner: 'joueur', dr: { joueur: 1, adversaire: 0 }, rounds: 1 }, partie: { forme: 'pot', mise: 10, soldes: SOLDES },
    } as const;
    expect({ journal: get().journal.slice(-5), sequence: get().sequence, resultat: get().tavernGames?.result }).toEqual({
      journal: [
        entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'sansMise', joueur: { id: 's1', nom: 'Siège un' } }),
        entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'plusDeMiseur' }), entreeDeJalon(cloture), argent('s0', 10), argent('s1', -10),
      ],
      sequence: null,
      resultat: cloture,
    });
  });

  it('C24 — fin de manche sans gagnant, pot repris jusqu’au dernier sou : le pot vide est dit', () => {
    const REPRISE = 'pot-a-reprise-fixture';
    const jeu = collectionDuCatalogue('tavernGames', catalogue)[0];
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'tavernGames.json': [jeu, { ...jeu, id: REPRISE, label: 'Pot à reprise (fixture)', pot: { ...jeu.pot!, rows: [
      { min: 2, max: 2, potEffectId: 'quitte-la-manche', label: 'Sortie (fixture)' },
      { min: 3, max: 6, potEffectId: 'reprend-mise', mises: 2, label: 'Reprise (fixture)' },
      { min: 7, max: 20, potEffectId: 'cible-ou-passe', label: 'Cible (fixture)' },
    ] } }] }));
    tableDeDeux([3000, 3000], 10, REPRISE);
    get().jetRegler('cascade', 'choix', '7', cur().id);
    get().jetValider('cascade');
    get().jetImposerLeResultat('cascadeTirage', 4, cur().id);
    get().jetValider('cascade');
    expect(jalonsDe(get().journal)).toEqual([entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'potVide' })]);
  });

  /** `s0` rafle la manche 1 (il atteint le nombre cible qu'il annonce), puis renonce à l'ouverture de la manche 2 : la partie se
   *  clôt sur les soldes, et rend ce que le journal reçoit depuis le renoncement, ses lignes ôtées. */
  function raflepuisRenonce(avantDeRenoncer: () => void = () => {}): EntreeDuJournal[] {
    tableDeDeux([3000, 3000], 10);
    get().jetRegler('cascade', 'choix', '7', cur().id);
    get().jetValider('cascade');
    get().jetImposerLeResultat('cascadeTirage', 7, cur().id);
    get().jetValider('cascade');
    avantDeRenoncer();
    const n = get().journal.length;
    get().jetRegler('cascade', 'abandon', true);
    expect(get().sequence, 'la partie est close').toBeNull();
    return get().journal.slice(n);
  }
  const cloturePot = entreeDeJalon({
    flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id: POT }, joueur: { id: 's0', nom: 'Siège zéro' },
    adversaire: { id: 's1', nom: 'Siège un' }, resultat: { winner: 'adversaire', dr: { joueur: 1, adversaire: 0 }, rounds: 1 }, abandon: true, partie: { forme: 'pot', mise: 10, soldes: SOLDES },
  });
  const argent = (id: string, valeur: number) => entreeDeFait(get().party.find((h) => h.id === id)!, faitDArgent(get().party.find((h) => h.id === id)!, valeur), { libelle: dataLabel(garanti(entreeDe('tavernGames', POT, catalogue), POT, 'jeu de taverne').label) });

  /** C14b, C14c (#7079) — MUTATIONS : omettre le fait de crédit ou de débit, ou écrire les faits avant le jalon (`taverne/partie.ts`, `finalizeTavernGame`). */
  it('C14b, C14c — la clôture d’un pot dit le jalon, puis le crédit du gagnant et le débit du perdant', () => {
    expect(raflepuisRenonce()).toEqual([cloturePot, argent('s0', 10), argent('s1', -10)]);
  });

  /** C14d (#7079) — MUTATION : écrire le fait de débit sans tester `payWithAllocation` (`taverne/partie.ts`, `finalizeTavernGame`). */
  it('C14d — un perdant insolvable à la clôture : aucun fait de débit, sa bourse inchangée', () => {
    const vide = () => banc.setState({ party: get().party.map((h) => (h.id === 's1' ? { ...h, items: (h.items ?? []).map((it) => (it.money ? { ...it, money: { gold: 0, silver: 0, brass: 0 } } : it)) } : h)) });
    expect(raflepuisRenonce(vide)).toEqual([cloturePot, argent('s0', 10)]);
    expect(toBrass(bourseOf(get().party.find((h) => h.id === 's1')!)), 'la bourse vide reste vide').toBe(0);
  });

  /** C14e (#7079) — MUTATION : relire la forme de la partie par `findTavernGameById` à la rédaction (`hote/journal.ts`). */
  it('C14e — la clôture d’un pot se rédige à l’identique une fois le jeu rapide posé', () => {
    const [jalon] = raflepuisRenonce();
    const avant = redigerLEntree(jalon);
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'reglesOptionnelles.json': livreDe(catalogue)['reglesOptionnelles.json']!.map((r) => (r.id === 'jeux-de-taverne-rapides' ? { ...r, default: true } : r)) }));
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => get().catalogue);
    try {
      expect(redigerLEntree(jalon)).toEqual(avant);
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
    expect(avant).toEqual(`Pot (fixture) — Siège zéro contre Siège un, perdu : Siège zéro abandonne. ${t('tavern.potFinal', { manches: 1, mise: formatMoney(fromBrass(10)), s: '', soldes: `Siège zéro gagne ${formatMoney(fromBrass(10))} et Siège un perd ${formatMoney(fromBrass(10))}` })}`);
  });

  it('C24 — fin de manche avec un gagnant : rien n’est dit du pot', () => {
    tableDeDeux([3000, 3000], 10);
    get().jetRegler('cascade', 'choix', '7', cur().id);
    get().jetValider('cascade');
    get().jetImposerLeResultat('cascadeTirage', 2, cur().id);
    get().jetValider('cascade');
    expect(jalonsDe(get().journal)).toEqual([]);
  });
});
