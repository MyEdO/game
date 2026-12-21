/**
 * Les options (#4411) : les préférences sur un volet de bois, les règles maison dans un registre relié, un domaine par
 * signet, le premier feuillet du domaine ouvert à deux pages (`../../accueil-et-systeme.md`, section `options`), sur les
 * zones des réglages de l'hôte (`zonesDesReglages`, `zonesDeLaPageDesReglages`, `src/hote/reglages.ts`). États :
 * `options`, le domaine Combat ; `chance`, le domaine Destin & Résistance et l'action de sa règle
 * (`src/data/reglesOptionnelles.json`) ; `verrou`, les règles maison fermées pendant un combat, la raison au
 * survol de la règle pointée (`reglesMaisonMutables`, `src/noyau/reglesMaison.ts`).
 */
import type { Bouton, Curseur, Element, Entite } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, ligne } from './elements.ts';
import type { Ecran, EtatDuKit } from './maquette.ts';

/** Un choix de l'entrée `id` au verbe `verbe`, sa valeur de rang `tenue` pressée, chaque valeur fermée de `refus`. */
const parmi = (verbe: 'preference' | 'regle', id: string, nom: string, valeurs: string[], tenue: number, refus: string | null = null, type: 'choix' | 'liste' = 'choix') =>
  ({ ...choix(`${verbe}/${id}`, nom, valeurs.map((v, k) => bouton(`${verbe}/${id}/${k}`, v, { type: verbe, args: [id, k] }, k === tenue, refus)), type), refus });
const ouiNon = (verbe: 'preference' | 'regle', id: string, nom: string, oui: boolean, refus: string | null = null) => parmi(verbe, id, nom, ['Non', 'Oui'], Number(oui), refus);
/** Un curseur de l'entrée `id` au verbe `verbe`, de `min` à `max`. */
const curseur = (verbe: 'pourcent' | 'regle', id: string, nom: string, valeur: number, [min, max]: [number, number], refus: string | null = null): Curseur =>
  ({ type: 'curseur', id: `${verbe === 'pourcent' ? 'preference' : verbe}/${id}`, ton: 'neutre', libelle: nom, valeur, min, max, pas: verbe === 'pourcent' ? 5 : 1, verbe, arguments: [id], refus });
const volume = (canal: string, nom: string, pourcent: number) => curseur('pourcent', `volume-${canal}`, nom, pourcent, [0, 100]);

const TITRE = [entite('titre', 'Options', [ligne('sous', 'Préférences et règles maison')])];
const VOLETS = [
  entite('volet/son', 'son', [
    ouiNon('preference', 'son-coupe', 'Couper le son', false),
    volume('musique', 'Volume de la musique', 70), volume('ambiance', 'Volume des ambiances', 80), volume('effets', 'Volume des effets', 100), volume('interface', 'Volume de l’interface', 55),
  ]),
  entite('volet/jeu', 'jeu', [
    parmi('preference', 'combat-cadence', 'Cadence de combat', ['Manuel', 'Rapide', 'Auto'], 0), ligne('preference/combat-cadence/aide', 'Chaque jet d’un héros passe par sa modale.'),
    ouiNon('preference', 'des-fixes', 'Dés fixés', false), ligne('preference/des-fixes/aide', 'Un champ pour saisir vous-même la valeur du d100, sur les jets que vous contrôlez.'),
  ]),
];

/** Une règle maison sur la page `cote` : sa référence (`maison`, la justification d'une valeur hors du livre), son aide,
 *  la lecture de sa valeur, son contrôle ; « Défaut » quand elle est `modifiee` ; son `action`. */
const regle = (cote: 'gauche' | 'droite', id: string, nom: string, controle: Element, o: { valeur?: string; aide?: string; maison?: true; modifiee?: true; action?: string; refus?: string | null } = {}): Entite =>
  entite(`${cote}/${id}`, nom, [
    ligne('ref', o.maison ? 'hors du livre' : 'LDB', 'neutre', o.maison ? 'Valeur maison.' : null),
    ...(o.aide ? [ligne('aide', o.aide)] : []),
    ...(o.valeur ? [ligne('valeur', o.valeur)] : []),
    controle,
    ...(o.modifiee ? [{ ...bouton(`retablir/${id}`, 'Défaut', { type: 'retablir', args: [id] }, false, o.refus ?? null), icone: 'interface/revenir' }] : []),
    ...(o.action ? [{ ...bouton(`action/${id}`, o.action, { suite: [{ type: 'regagnerLaChance', args: [] }] }), icone: 'interface/etoile' } satisfies Bouton] : []),
  ], o.modifiee ? 'alerte' : 'neutre');

/** Le premier feuillet du domaine Combat, ses contrôles fermés de `refus`. */
const combat = (refus: string | null): Element[] => [
  ligne('compte', 'Règles maison · 22 règles'), ligne('folio', 'Feuillet 1 sur 2'), ligne('modifiees', '1 règle modifiée'), ligne('suite', 'Combat, suite'), ligne('plage', 'Règles 7 à 12 sur 22'),
  regle('gauche', 'plafond-d-avantage', 'Plafond d’Avantage', curseur('regle', 'plafond-d-avantage', 'Plafond d’Avantage', 10, [1, 20], refus), { valeur: '10' }),
  regle('gauche', 'plafond-au-bi', 'Plafond d’Avantage = Bonus d’Initiative', ouiNon('regle', 'plafond-au-bi', 'Plafond d’Avantage = Bonus d’Initiative', false, refus)),
  regle('gauche', 'plafond-des-bonus', 'Plafond des bonus de Difficulté', curseur('regle', 'plafond-des-bonus', 'Plafond des bonus de Difficulté', 60, [0, 100], refus), { valeur: '+60' }),
  regle('gauche', 'plafond-des-malus', 'Plafond des malus de Difficulté', curseur('regle', 'plafond-des-malus', 'Plafond des malus de Difficulté', 30, [0, 100], refus), { valeur: '−30' }),
  regle('gauche', 'frappe-mortelle', 'Frappe Mortelle', ouiNon('regle', 'frappe-mortelle', 'Frappe Mortelle', true, refus), { modifiee: true, refus }),
  regle('gauche', 'sur-la-defensive', 'Sur la Défensive', ouiNon('regle', 'sur-la-defensive', 'Sur la Défensive', true, refus),
    { aide: 'Action « Sur la Défensive » : +20 aux Tests de défense jusqu’au prochain tour. Désactiver retire cette Action.' }),
  regle('droite', 'deviation-critique', 'Déviation Critique', ouiNon('regle', 'deviation-critique', 'Déviation Critique', true, refus)),
  regle('droite', 'blessures', 'Blessures & Critiques (Aux Armes)', parmi('regle', 'blessures', 'Blessures & Critiques (Aux Armes)', ['Livre de base', 'Aux Armes'], 0, refus)),
  regle('droite', 'avantage-de-groupe', 'Avantage de groupe (Aux Armes)', ouiNon('regle', 'avantage-de-groupe', 'Avantage de groupe (Aux Armes)', false, refus)),
  regle('droite', 'tir-au-corps-a-corps', 'Tir dans un corps à corps', ouiNon('regle', 'tir-au-corps-a-corps', 'Tir dans un corps à corps', true, refus)),
  regle('droite', 'couvert-par-une-croisee', 'Coup de corps à corps par une croisée : couvert de la cible',
    parmi('regle', 'couvert-par-une-croisee', 'Coup de corps à corps par une croisée : couvert de la cible', ['Difficile', 'Très Difficile', 'Futile'], 1, refus, 'liste'), { maison: true }),
  regle('droite', 'cible-inconsciente', 'Cible Inconsciente', parmi('regle', 'cible-inconsciente', 'Cible Inconsciente', ['Critique', 'Mort automatique'], 0, refus)),
];
/** Le feuillet du domaine Destin & Résistance : la règle de la Chance, modifiée, et son action. */
const CHANCE: Element[] = [
  ligne('compte', 'Règles maison · 1 règle'), ligne('folio', 'Feuillet 1 sur 1'), ligne('modifiees', '1 règle modifiée'),
  regle('gauche', 'chance', 'Chance regagnée en cours de session', parmi('regle', 'chance', 'Chance regagnée en cours de session', ['Non', 'Manuelle', 'Auto'], 1), {
    modifiee: true, action: 'Regagner la Chance maintenant',
    aide: 'Longues Séances de Jeu : regagner des Points de Chance en cours de session, environ une fois par heure. Non : seulement en début de session ; Manuelle : le bouton « Regagner la Chance maintenant », à la demande ; Auto : un rappel seulement, le jeu ne mesure pas le temps passé, regagnez-la à la main.',
  }),
];

/** Les domaines des règles maison, leur compte de règles, la cire de ceux dont une règle est modifiée ; `ouvert`, le
 *  domaine dont le premier feuillet porte `feuillet` ; douze règles par feuillet. */
const domaines = (ouvert: string, feuillet: Element[], chance = false): Entite[] => ([
  ['Tests', 11], ['Destin & Résistance', 1, chance], ['Combat', 22, true], ['Social', 8], ['Création', 4], ['Marché', 5], ['Activités', 7], ['Avancement', 2],
  ['Magie', 4], ['Prières', 3], ['Corruption', 1], ['Psychologie', 1], ['Maladies', 2], ['Voyage', 32, true], ['Possessions', 1],
] as const).map(([nom, regles, modifiee = false]) => entite(`regles/${nom}`, nom, [
  ligne('nombre', String(regles)), ...(modifiee ? [{ type: 'icone' as const, id: 'cire', icone: 'interface/cire' }] : []),
  ...Array.from({ length: Math.ceil(regles / 12) }, (_, k) => entite(`feuillet/${nom}/${k + 1}`, nom, nom === ouvert && k === 0 ? feuillet : [])),
]));

/** L'état `nom` : le feuillet `pressee` ouvert sur les domaines `regles`, la règle `survol` pointée. */
const etat = (nom: string, regles: Entite[], pressee: string, survol: string): EtatDuKit<'options', 'gestion'> => ({
  nom, gabarit: 'gestion', kit: 'options', survol, tenue: { pressee },
  zones: { 'reglages.titre': TITRE, 'reglages.volets': VOLETS, 'reglages.regles': regles, 'reglages.avis': [], 'reglages.gestes': [bouton('fermer', 'Fermer', { reglages: false })] },
});

export default {
  etats: [
    etat('options', domaines('Combat', combat(null)), 'feuillet/Combat/1', 'gauche/sur-la-defensive'),
    etat('chance', domaines('Destin & Résistance', CHANCE, true), 'feuillet/Destin & Résistance/1', 'gauche/chance'),
    etat('verrou', domaines('Combat', combat('Règles verrouillées : un combat est en cours. Les changer maintenant réécrirait un combat déjà commencé (réserves d’Avantage, Initiative, Blessures). Terminez le combat pour les modifier.')), 'feuillet/Combat/1', 'gauche/sur-la-defensive'),
  ],
} satisfies Ecran;
