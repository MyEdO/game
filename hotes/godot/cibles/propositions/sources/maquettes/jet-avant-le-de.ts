/**
 * L'attaque avant le dé (#4411) : Ilyanwe vise la tête de l'Orc, puis Berta qui règle son arme et ses deux armes (
 * LDB 10 l.767-773), son empoignade à mains nues (LDB 14 l.159), son tir au lance-harpon (ADE II 02 l.720), et la
 * localisation qu'elle choisit pour son Critique (LDB 17 l.68), sur la cour (`../../combat.md`, sections
 * `jet-avant-le-de`).
 */
import { apresLeDe, avantLeDe, boutonsDuJet, COMBATTANTS, DIT, RESERVES, reservesDuJet, TOUR_D_ILYANWE, TOUR_DE_BERTA, type Reserves } from './dome.ts';
import { bouton, choix, entite, jet, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeLaFenetre } from './maquette.ts';
import type { Bouton, Choix, Element, Jet } from '../../../../../../src/hote/elements.ts';

/** Un réglage de l'attaque (`jetRegler@attaque#<reglage>`), ses valeurs, chacune l'argument qu'elle joue. */
const regler = (reglage: string, libelle: string, valeurs: [string, string | boolean | null, { presse?: boolean; detail?: string }?][]): Choix => {
  const id = `jetRegler@attaque#${reglage}`;
  return choix(id, libelle, valeurs.map(([nom, v, o = {}]): Bouton => ({
    ...bouton(`${id}/${JSON.stringify(v)}`, nom, { type: 'jetRegler', args: ['attaque', reglage, v] }, o.presse ?? false), detail: o.detail ?? null,
  })));
};
const PARTIES = [['Tête', 'tete'], ['Corps', 'corps'], ['Bras droit', 'brasD'], ['Bras gauche', 'brasG'], ['Jambe droite', 'jambeD'], ['Jambe gauche', 'jambeG']] as const;
/** La localisation visée : la partie `choisie` (au prix `malus`), sinon le hasard. */
const localisation = (choisie: string | null, malus?: string) => regler('localisation', 'Localisation', [
  ...PARTIES.map(([nom, id]): [string, string, { presse: boolean; detail?: string }] => [nom, id, { presse: id === choisie, ...(id === choisie && malus ? { detail: malus } : {}) }]),
  ['Au hasard', null, { presse: choisie === null }],
]);
/** Une bascule de l'attaque, allumée ou non. */
const bascule = (reglage: string, libelle: string, allumee = false) => regler(reglage, libelle, [['Oui', true, { presse: allumee }], ['Non', false, { presse: !allumee }]]);

/** Le testeur de l'attaque, ses réserves sur son jet. */
const attaquant = (qui: 'ilyanwe' | 'berta', libelle: string, cible: string, reserves: Reserves, parties: Partial<Jet> = {}): Jet =>
  jet('jet', { qui: COMBATTANTS[qui].nom, combattant: qui, libelle, cible, reserves: reservesDuJet(reserves), ...parties });
/** La Parade de l'Orc, avant le dé ou tombée. */
const parade = (parties: Partial<Jet> = {}): Jet => jet('defense', { qui: COMBATTANTS.orc.nom, combattant: 'orc', libelle: 'Parade', cible: '≤ 35', ...parties });
/** L'arme et la cible du coup. */
const porte = (arme: string): Element[] => [ligne('arme', arme), ligne('cible', 'Cible : Orc')];

/** L'état `nom`, son corps et ses réglages, ses gestes. */
const attaque = (nom: string, combat: EtatDeLaFenetre['combat'], corps: Element[], reglages: Choix[], gestes: Bouton[]): EtatDeLaFenetre => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: nom }, combattants: COMBATTANTS, combat,
  zones: zonesDeLaFenetre({ 'fenetre.titre': [ligne('titre', 'Attaque')], 'fenetre.corps': corps, 'fenetre.reglages': reglages, 'fenetre.gestes': gestes }),
});
const AU_TOUR_DE_BERTA = TOUR_DE_BERTA([DIT.gobelin, DIT.orc, 'Berta attaque Orc.']);
/** Berta règle son attaque sur l'Orc avant le dé : son Test, ce qu'elle porte et règle, ce qu'elle vise. */
const deBerta = (nom: string, test: string, seuil: number, arme: string, reglages: Choix[], { note, vise = false }: { note?: string; vise?: boolean } = {}) => attaque(nom, AU_TOUR_DE_BERTA, [
  ...porte(arme), ligne('sorte', vise ? 'Test simple' : 'Test opposé'), attaquant('berta', test, `≤ ${seuil}`, RESERVES.berta),
  vise
    ? entite('autre/orc', COMBATTANTS.orc.nom, [portrait('orc'), ligne('comme', 'Cible du tir'), { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 14, max: 14, texte: '14 / 14' }])
    : parade(),
  ...(note ? [ligne('note', note)] : []),
], [localisation(null), ...reglages], boutonsDuJet(avantLeDe(RESERVES.berta, { annuler: true }), 'attaque'));

export default {
  etats: [
    attaque('jet-avant-le-de', TOUR_D_ILYANWE(), [
      ...porte('Bâton de combat'), ligne('sorte', 'Test opposé'),
      attaquant('ilyanwe', 'Corps à corps (Armes d’hast)', '≤ 28', RESERVES.ilyanwe, { modificateurs: [puce('avantage', 'Avantage', '+10')] }), parade(),
    ], [localisation('tete', '−20 au Test'), bascule('retenirSesCoups', 'Retenir ses coups')], boutonsDuJet(avantLeDe(RESERVES.ilyanwe, { annuler: true }), 'attaque')),
    deBerta('jet-avant-le-de-armes', 'Corps à corps (Base)', 41, 'Épée', [
      regler('arme', 'Arme', [['Épée', null, { presse: true }], ['Bouclier (2nde −20)', 'objet-2']]), bascule('deuxArmes', 'Des deux armes'), bascule('retenirSesCoups', 'Retenir ses coups'),
    ]),
    deBerta('jet-avant-le-de-empoigner', 'Corps à corps (Bagarre)', 41, 'Mains nues', [bascule('empoigner', 'Empoigner', true)], { note: 'Sur une touche : aucun Dégât ; Empoignade + Empêtré (cible).' }),
    deBerta('jet-avant-le-de-harpon', 'Projectiles (Arbalète)', 33, 'Lance-harpon', [bascule('sansLaCorde', 'Tirer sans la corde (60 m, sans Immobilisante)')], { note: 'Corde tenue : Immobilisante, Portée 20.', vise: true }),
    attaque('localisation-du-critique', AU_TOUR_DE_BERTA, [
      ...porte('Épée'), ligne('sorte', 'Test opposé'),
      attaquant('berta', 'Corps à corps (Base)', '≤ 41', { ...RESERVES.berta, resilience: 0 }, {
        modificateurs: [puce('resultat', 'Résultat choisi', null)], resultat: '11', dr: 'DR +3', verdict: 'Réussite', ton: 'reussite',
      }),
      parade({ resultat: '62', dr: 'DR −3', verdict: 'Échec', ton: 'echec' }),
    ], [regler('localisationDuCritique', 'Localisation du Critique', PARTIES.map(([nom, id]) => [nom, id, { presse: id === 'tete' }]))],
    boutonsDuJet(apresLeDe({ ...RESERVES.berta, resilience: 0 }), 'attaque')),
  ],
} satisfies Ecran;
