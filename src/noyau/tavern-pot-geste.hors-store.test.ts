/**
 * #4574, classe A : au jeu de MISE, le joueur dit son geste par l'entrée `geste` (annoncer le nombre cible, abandonner la
 * manche) ; l'issue d'un lancer (sortie de la manche, nouveau nombre cible) n'a qu'une voix, la ligne du total. NADJ 16 l.17
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { creditBourse } from './bourseFlow';
import { seedBattleRng } from './battleRng';
import { entreeDeJalon, ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import { formatMoney, fromBrass } from '../engine/money';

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

describe('jeu de mise : le geste du joueur, une seule voix par issue (C18, C18b ; NADJ 16 l.17)', () => {
  it('l’ouverture dit la mise, puis le nombre cible annoncé par le premier joueur', () => {
    const { s0, ouverture } = tableDeTrois();
    expect(ouverture).toEqual([
      ligneDeTexte(t('tavern.potManche', { n: 1, mise: formatMoney(fromBrass(10)), pot: formatMoney(fromBrass(30)) })),
      { sorte: 'geste', acteur: s0, geste: { verbe: 'annoncerLeNombre', nombre: 7 } },
    ]);
  });

  it('le 2 sort le joueur de la manche : le dé, puis la ligne du total, rien d’autre', () => {
    tableDeTrois();
    const n = get().journal.length;
    get().jetImposerLeResultat('cascadeTirage', 2, cur().id);
    get().jetValider('cascade');
    expect(get().journal.slice(n)).toEqual([
      { ...ligneDeTexte(t('roll.dieFixedBy', { name: 'Siège zéro', n: 2 })), deFixe: true },
      { ...ligneDeTexte(t('tavern.potTotal', { who: 'Siège zéro', total: 2, quoi: t('seqPot.issueSort') })), deFixe: true },
    ]);
  });

  it('abandonner sur une remise due : le dé, la ligne du total, puis le geste', () => {
    const { s0 } = tableDeTrois();
    const n = get().journal.length;
    get().jetImposerLeResultat('cascadeTirage', 4, cur().id);
    get().jetValider('cascade');
    get().jetRegler('cascade', 'choix', 'abandon', cur().id);
    get().jetValider('cascade');
    expect(get().journal.slice(n)).toEqual([
      { ...ligneDeTexte(t('roll.dieFixedBy', { name: 'Siège zéro', n: 4 })), deFixe: true },
      { ...ligneDeTexte(t('tavern.potTotal', { who: 'Siège zéro', total: 4, quoi: t('seqPot.issueRemise') })), deFixe: true },
      { sorte: 'geste', acteur: s0, geste: { verbe: 'abandonnerLaManche' } },
    ]);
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
