/**
 * La bataille de masse (#4411) : le Round de bataille sur le champ devant les remparts, aux formes de l'hôte
 * (`champDeBataille`, `src/hote/ecran/fenetreDeJet.ts`). Les Scènes et leurs postés, poster un héros, le Test spectaculaire de
 * Puissance, l'issue (ADE II 27 l.3-18, ADE II 29 l.3-15, l.28-68) (`../../combat-suite.md`, sections `bataille-de-masse*`).
 */
import type { Apercu, Bouton, Element, Entite, Jeu, Puce } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau, type Id } from './compagnie.ts';
import { bouton, choix, entite, jauge, jet, ligne, puce } from './elements.ts';
import type { BatailleDeMasse, Ecran } from './maquette.ts';

const choisir = (axe: string, ...valeurs: unknown[]): Jeu => ({ type: 'fenetreChoisir', args: ['batailleDeMasse', axe, ...valeurs] });
const terminer = bouton('fenetreFermer@batailleDeMasse', 'Terminer la bataille', { type: 'fenetreFermer', args: ['batailleDeMasse'] });
const TERRAIN = ligne('bataille/terrain', 'La plaine boueuse s’étend devant les remparts ; la horde dévale la pente en hurlant.');
const round = ligne('bataille/round', 'Round de bataille 1 / 3');

/** Une armée : sa Puissance sur 100 et de départ, le bonus de ses Tests, et son Test spectaculaire tombé. */
const armee = (camp: 'allie' | 'ennemi', puissance: number, { bonus = 0, choc }: { bonus?: number; choc?: { seuil: number; de: string; dr: string; reussi: boolean; ote: number } } = {}): Entite => {
  const [nom, depart] = camp === 'allie' ? ['Armée des Personnages', 50] : ['Horde ennemie', 55];
  const enPlus = bonus ? [puce('bonus', 'Tests de Puissance ce Round', `+${bonus}`)] : [];
  return {
    ...entite(`armee/${camp}`, nom, [{ ...jauge('puissance', 'Puissance', puissance, 100), texte: `${puissance} · départ ${depart}` }, ...enPlus]),
    ...(choc ? { choc: { ote: String(choc.ote), jet: jet('choc', { libelle: 'Puissance', cible: `≤ ${choc.seuil}`, resultat: choc.de, dr: `DR ${choc.dr}`, ton: choc.reussi ? 'reussite' : 'echec', verdict: choc.reussi ? 'Réussite' : 'Échec', modificateurs: enPlus }) } } : {}),
  };
};

/** Le Test que chaque héros ferait aux postes d'une Scène. */
type Tests = readonly (readonly [Id, string, string])[];
const TENIR: Tests = [['bjorn', 'Bjorn', 'Corps à corps · ≤ 47'], ['mira', 'Mira', 'Athlétisme · ≤ 40'], ['aldric', 'Aldric', 'Athlétisme · ≤ 29'], ['greta', 'Greta Hartmann', 'Corps à corps · ≤ 52']];
const MOTIVER: Tests = [['aldric', 'Aldric', 'Commandement · ≤ 38'], ['mira', 'Mira', 'Charme · ≤ 41'], ['bjorn', 'Bjorn', 'Intimidation · ≤ 33'], ['greta', 'Greta Hartmann', 'Commandement · ≤ 36']];
/** Une Scène de la situation : son effet et son aperçu, sa position, ses postes et les `tenus`, son engagement. */
const scene = (id: string, nom: string, icone: string, effet: string, apercu: Apercu, geste: string, { position, tests, tenus = [] }: { position?: string; tests?: Tests; tenus?: readonly Id[] } = {}): Entite => ({
  ...entite(`scene/${id}`, nom, [
    { ...puce('effet', effet, null), apercu } satisfies Puce,
    ...(position ? [puce('position', position, null)] : []),
    ...(tests ? [choix('postes', 'Postés', tests.map(([heros, l, exige], k): Bouton => ({ ...bouton(String(k), l, choisir(tenus.includes(heros) ? 'retirerDuPoste' : 'ajouterAuPoste', id, heros), tenus.includes(heros)), sur: heros, exige })))] : []),
    bouton('engager', geste, choisir('scene', id)),
  ]), icone,
});
const PLUIE = scene('pluie-de-fleches', 'Pluie de flèches', 'action/tirer', '−1/touche Puiss. ennemie ; −2/vaincu Puiss. ennemie', { nom: 'Pluie de flèches', nature: 'Scène de combat' }, 'Engager le combat');
const TENEZ = scene('tenez-votre-position', 'Tenez votre position', 'objet/bouclier', '−2 Puiss. ennemie', {
  nom: 'Tenez votre position', nature: 'Scène de bataille',
  lignes: [{ nom: 'Test opposé', valeur: 'chaque Round' }, { nom: 'Déroute', valeur: 'à 10, ou au bout de 5 Rounds' }, { nom: 'Chaque Round tenu', valeur: '−2 de Puissance ennemie' }],
}, 'Résoudre', { position: 'Point de rupture 0/10', tests: TENIR, tenus: ['greta', 'bjorn'] });
const MOTIVATION = scene('motivation', 'Motivation', 'objet/couronne', '+1/DR Puiss. alliée', { nom: 'Motivation', nature: 'Scène de bataille' }, 'Résoudre', { tests: MOTIVER, tenus: ['aldric'] });

const etat = (nom: string, corps: Element[], gestes: Bouton[], o: Pick<BatailleDeMasse, 'tenue' | 'survol'> = {}): BatailleDeMasse => ({
  nom, gabarit: 'lieu-et-voyage', decor: 'champ', kit: 'bataille', ...o,
  zones: { 'fenetre.titre': [ligne('titre', 'Bataille de masse')], 'fenetre.corps': corps, 'fenetre.gestes': gestes, 'groupe.heros': groupeAuBandeau() },
});
const AVANT: Element[] = [
  round, armee('allie', 50, { bonus: 10 }), armee('ennemi', 55), TERRAIN, PLUIE, TENEZ, MOTIVATION,
  bouton('bataille/tirerAlea', 'Tirer un facteur (1d10)', choisir('alea', null)),
  choix('bataille/choisirAlea', 'Choisir un facteur', ['Tempête', 'Pièges', 'Armes de siège', 'Rivière'].map((l, k) => bouton(String(k), l, choisir('alea', l))), 'liste'),
  bouton('bataille/geste/0', 'Test spectaculaire de Puissance', choisir('engager', true)),
];

export default {
  etats: [
    etat('bataille-de-masse', AVANT, [terminer], { survol: 'scene/tenez-votre-position' }),
    etat('bataille-de-masse-poster', AVANT, [terminer], { tenue: { ouverte: 'scene/motivation' } }),
    etat('bataille-de-masse-test-de-puissance', [
      round, armee('allie', 42, { bonus: 10, choc: { seuil: 50, de: '31', dr: '+3', reussi: true, ote: 13 } }), armee('ennemi', 35, { choc: { seuil: 48, de: '67', dr: '−2', reussi: false, ote: 8 } }), TERRAIN,
      { ...bouton('bataille/geste/0', 'Rassemblement', choisir('rallier', true)), sur: 'bjorn' }, bouton('bataille/geste/1', 'Round suivant', { type: 'fenetreValider', args: ['batailleDeMasse'] }),
    ], [terminer]),
    etat('bataille-de-masse-issue', [armee('allie', 46), armee('ennemi', 21), ligne('bataille/issue', 'Armée des Personnages l’emporte', 'reussite', 'Rounds de bataille joués : 3')], [terminer]),
  ],
} satisfies Ecran;
