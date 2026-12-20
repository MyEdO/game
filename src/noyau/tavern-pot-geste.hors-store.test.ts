/**
 * #4574, classes A et K : au jeu de MISE, le joueur dit son geste par l'entrée `geste` (annoncer le nombre cible, abandonner
 * la manche) ; le pot bouge par l'entrée `compte` (la mise, le total d'un lancer, la rafle, la reprise, la remise, le rendu).
 * L'issue d'un lancer n'a qu'une voix : le lancer la tait quand la clôture dit le mouvement du pot. NADJ 16 l.17
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { creditBourse } from './bourseFlow';
import { seedBattleRng } from './battleRng';
import { entreeDeJalon, ligneDeTexte, type CompteDeFlux, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import { formatMoney, fromBrass } from '../engine/money';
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
    { id: 'jeux-de-taverne', type: 'reglesOptionnelles', label: 'Jeux de taverne', source, ref: 'NADJ 16 l.9', group: 'Activités', kind: 'flag', default: true },
    { id: 'jeux-de-taverne-rapides', type: 'reglesOptionnelles', label: 'Jeux de taverne rapides', source, ref: 'NADJ 16 l.9-11', group: 'Activités', kind: 'flag', default: false },
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); seedBattleRng(1); });
const get = () => banc.getState();
const cur = () => get().pendingCascade!.participants[get().pendingCascade!.cursor];

/** Une table de trois : le challenger `s0`, son compagnon `s1` en vis-à-vis, un habitué ; `s0` annonce le nombre cible 7. */
function tableDeTrois() {
  const s0 = combattantDeTest({ id: 's0', label: 'Siège zéro', kind: 'heros' });
  const s1 = combattantDeTest({ id: 's1', label: 'Siège un', kind: 'heros' });
  banc.setState({ battle: null, party: [s0, s1], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  for (const h of [s0, s1]) creditBourse(get, banc.setState, h.id, { gold: 0, silver: 0, brass: 3000 });
  get().jouerALaTaverne(s0.id, { gameId: POT, opponent: { kind: 'heros', id: s1.id }, stakeBrass: 10, tablePlayers: 3 });
  const n = get().journal.length;
  get().jetRegler('cascade', 'choix', '7', cur().id);
  get().jetValider('cascade');
  return { s0: { id: s0.id, nom: 'Siège zéro' }, ouverture: get().journal.slice(n) };
}

/** Le dé du lancer de `s0` imposé à `n`, au journal. */
const deFixe = (n: number): EntreeDuJournal => ({ ...ligneDeTexte(t('roll.dieFixedBy', { name: 'Siège zéro', n })), deFixe: true });

/** Impose le dé du lancer courant à `n`, valide, et rend ce que le journal en a reçu. */
function lancer(n: number): EntreeDuJournal[] {
  const avant = get().journal.length;
  get().jetImposerLeResultat('cascadeTirage', n, cur().id);
  get().jetValider('cascade');
  return get().journal.slice(avant);
}

describe('jeu de mise : le geste du joueur, une seule voix par issue (C16-C17e, C18, C18b ; NADJ 16 l.17)', () => {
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
    const s0 = combattantDeTest({ id: 's0', label: 'Siège zéro', kind: 'heros' });
    const s1 = combattantDeTest({ id: 's1', label: 'Siège un', kind: 'heros' });
    banc.setState({ battle: null, party: [s0, s1], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    for (const h of [s0, s1]) creditBourse(get, banc.setState, h.id, { gold: 0, silver: 0, brass: 3000 });
    get().jouerALaTaverne(s0.id, { gameId: REPRISE, opponent: { kind: 'heros', id: s1.id }, stakeBrass: 10, tablePlayers: 3 });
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

describe('jeu de mise : l’arrêt et le pot vide sont des jalons (C23, C24 ; NADJ 16 l.17 ; #7051)', () => {
  const jalonsDe = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
  /** Deux sièges de héros au jeu `jeu`, la bourse de chacun créditée de `bourses`, à la mise `mise`. */
  function tableDeDeux(bourses: [number, number], mise: number, jeu = POT) {
    const s0 = combattantDeTest({ id: 's0', label: 'Siège zéro', kind: 'heros' });
    const s1 = combattantDeTest({ id: 's1', label: 'Siège un', kind: 'heros' });
    banc.setState({ battle: null, party: [s0, s1], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    bourses.forEach((brass, i) => { if (brass) creditBourse(get, banc.setState, [s0, s1][i].id, { gold: 0, silver: 0, brass }); });
    get().jouerALaTaverne(s0.id, { gameId: jeu, opponent: { kind: 'heros', id: s1.id }, stakeBrass: mise, tablePlayers: 2 });
  }

  it('C23 — un siège insolvable à l’ouverture de la manche : plus de miseur, la partie s’arrête', () => {
    tableDeDeux([3000, 0], 10);
    expect({ jalons: jalonsDe(get().journal), sequence: get().sequence, resultat: get().tavernGames?.result }).toEqual({
      jalons: [entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'plusDeMiseur' })],
      sequence: null,
      resultat: {
        winner: 'egalite', dr: { joueur: 0, adversaire: 0 }, rounds: 1, gameLabel: 'Pot (fixture)', challengerName: 'Siège zéro',
        opponentName: 'Siège un', stakeBrass: 10, netBrass: 0, detail: t('tavern.potFinal', { manches: 1, mise: formatMoney(fromBrass(10)), s: '' }),
      },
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

  it('C24 — fin de manche avec un gagnant : rien n’est dit du pot', () => {
    tableDeDeux([3000, 3000], 10);
    get().jetRegler('cascade', 'choix', '7', cur().id);
    get().jetValider('cascade');
    get().jetImposerLeResultat('cascadeTirage', 2, cur().id);
    get().jetValider('cascade');
    expect(jalonsDe(get().journal)).toEqual([]);
  });
});
