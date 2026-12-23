/**
 * Le bord (#4411) : les postes où l'on affecte les héros aux rôles du navire, la station du héros choisi, les Activités
 * de la semaine en mer (`../../voyage.md`, sections `postes-de-bord*`, `activites-en-mer`), aux formes de l'hôte (`bord`,
 * `src/hote/bord.ts`). Rôles et compétences : MDG 14 l.15-37 ; Tests d'équipage : MDG 14 l.63, l.88, l.98-104 ; Moral :
 * MDG 14 l.133-143 ; station : MDG 13 l.714, l.730, l.751 ; Activités : MDG 15 l.266-300.
 */
import type { Apercu, Bouton, Element, Entite, Formulaire, Puce } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau, type Id } from './compagnie.ts';
import { bouton, entite, puce } from './elements.ts';
import type { Bord, Ecran } from './maquette.ts';
import { navire } from './route.ts';

const HEROS: [Id, string][] = [['bjorn', 'Bjorn'], ['mira', 'Mira'], ['aldric', 'Aldric'], ['greta', 'Greta Hartmann']];
/** Les rôles du bord : id, nom, Compétence, dessin, le Test d'équipage où il compte double. */
const ROLES: [id: string, nom: string, competence: string, dessin: string, essentiel?: string][] = [
  ['capitaine', 'Capitaine', 'Commandement', 'objet/couronne', 'Tests de Navigation pour la progression du bateau'], ['timonier', 'Timonier', 'Voile', 'action/tenir-la-barre', 'Tests de Navigation pour les Manœuvres'],
  ['vigie', 'Vigie', 'Perception', 'interface/oeil', 'Tests de Perception'], ['mousse', 'Mousse', 'Voile / Ramer', 'nautique/cordage', 'Entretien'],
  ['navigateur', 'Navigateur', 'Orientation', 'interface/etoile', 'Tests d’Orientation'], ['artilleur', 'Artilleur', 'Projectiles (Poudre noire)', 'objet/canon', 'Tir de batterie'],
  ['cuisinier', 'Cuisinier', 'Métier (Cuisinier)', 'repos/marmite', 'Rude épreuve'], ['chirurgien', 'Chirurgien', 'Guérison', 'journal/soin'],
  ['chansonnier', 'Chansonnier', 'Divertissement (Chant)', 'son/musique'],
];
const apercuDuRole = ([, nom, competence, , essentiel]: typeof ROLES[number]): Apercu => ({
  nom, nature: essentiel ? 'Rôle essentiel' : 'Rôle',
  lignes: [{ nom: 'Compétence', valeur: competence }, ...(essentiel ? [{ nom: 'Test d’équipage', valeur: essentiel }, { nom: 'Ses DR', valeur: 'comptent double' }] : [])],
});
const STATIONS: [id: string, nom: string, texte: string][] = [
  ['greement', 'Gréement', 'Si un Personnage se trouve dans le gréement, il doit réussir un Test d’Athlétisme Intermédiaire (+0) sous peine de tomber.'],
  ['pont', 'Pont', 'Si un Personnage se trouve sur le pont, il doit réussir un Test d’Athlétisme Accessible (+20) sous peine de subir l’État À Terre.'],
  ['avirons', 'Avirons', 'Si un Personnage se trouve aux avirons, il doit réussir un Test d’Athlétisme Accessible (+20) sous peine de subir l’État À Terre.'],
];
/** Ce que règle le héros `id` : le rôle et la station qu'il tient. */
const affectation = ([id, nom]: [Id, string], role: string, station: string | null): Entite => {
  const poste = (cle: string, valeur: string | null, l: string, o: Partial<Bouton> = {}): Bouton =>
    ({ ...bouton(`${cle}/${valeur ?? 'libre'}`, l, { type: cle === 'poste' ? 'affecterAuRoleABord' : 'affecterALaStation', args: [id, valeur] }, valeur === (cle === 'poste' ? role : station)), ...o });
  return entite(`bord/heros/${id}`, nom, [
    ...ROLES.map((r) => poste('poste', r[0], r[1], { exige: r[2], dessin: r[3], apercu: apercuDuRole(r) })),
    poste('poste', 'repos', 'Repos', { exige: 'Aucun rôle', dessin: 'navigation/repos' }), poste('poste', null, 'Rôle automatique'),
    ...STATIONS.map(([s, l, detail]) => poste('station', s, l, { detail })), poste('station', null, 'Sans station'),
  ]);
};

/** L'état de La Sterne au jour `jour` de sa traversée, ses `marins` quand l'écran les compte. */
const laSterne = (jour: number, jouera: Puce[] = []): Entite => ({
  ...navire('La Sterne', [['jour', 'Jour de navigation', String(jour)], ['marins', 'Marins', '15'], ['coque', 'Coque', '50 / 50', 1], ['moral', 'Moral', '75', 0.75], ['eau', 'Eau douce', '2 900 L'], ['vivres', 'Vivres', '735 rations']]),
  ...(jouera.length ? { jouera } : {}),
});
const test = (id: string, nom: string, par: string, icone: string): Puce => ({ ...puce(`jouera/${id}`, nom, par), icone });
const zones = (corps: Element[], gestes: Bouton[] = [], ecrans: Bouton[] = []): Bord['zones'] =>
  ({ 'fenetre.corps': corps, 'fenetre.gestes': gestes, 'exploration.gestes': ecrans, 'groupe.heros': groupeAuBandeau() });

/** Les postes de bord au troisième jour, Greta choisie ; `station`, Bjorn au repos et la station de Greta ouverte. */
const aSesPostes = (nom: string, station: boolean): Bord => ({
  nom, gabarit: 'lieu-et-voyage', decor: 'bord', kit: 'bord', survol: 'poste/capitaine', tenue: { membre: 'greta', station },
  zones: zones([
    laSterne(3, [test('progression', 'Progression du bateau', 'Greta · Commandement', 'objet/couronne'), test('orientation', 'Orientation du jour', 'Aldric · Orientation', 'interface/etoile'), test('entretien', 'Entretien du soir', 'Mousse · Voile / Ramer', 'nautique/cordage')]),
    ...HEROS.map((h) => affectation(h, { bjorn: station ? 'repos' : 'vigie', mira: 'timonier', aldric: 'navigateur', greta: 'capitaine' }[h[0]], h[0] === 'greta' ? 'pont' : null)),
  ], [], [{ ...bouton('navire', 'Dossier du navire', { type: 'ouvrirLeNavire', args: [] }), place: 'ecrans', icone: 'nautique/coque' }]),
});

/** Ce que rend la mise du commerce d'opportunité. MDG 15 l.274-292 */
const COMMERCE: Apercu = { nom: 'Commerce d’opportunité', nature: 'Test étendu', lignes: [
  { nom: 'À atteindre', valeur: '10 DR en 3 tentatives' }, { nom: 'Succès de 6 DR', valeur: 'la mise +20 %' }, { nom: 'Succès', valeur: 'la mise +10 %' },
  { nom: 'Échec', valeur: 'la mise −50 %' }, { nom: 'Échec de 6 DR', valeur: 'la mise −100 %' }] };
const choisir = (axe: string, valeur: string | null, id: Id) => ({ type: 'fenetreChoisir', args: ['activitesEnMer', axe, valeur, id] });
/** Le nombre de couronnes que `id` engage à l'axe `axe`. */
const engage = (id: Id, axe: string, libelle: string, valeur: number, max: number, limites: Puce[] = []): Formulaire => ({
  type: 'formulaire', verbe: 'fenetreChoisir', id: `${axe}/${id}`, libelle, focus: false, refus: null, ...(limites.length ? { limites } : {}),
  champs: [{ type: 'saisieNombre', nom: 'valeur', id: 'valeur', ton: 'neutre', libelle, min: 0, max, pas: 1, valeur, optionnel: false }],
});
/** La semaine du héros `id` : l'Activité qu'il tient, ce qu'il y engage. */
const semaine = ([id, nom]: [Id, string], tenue: string | null, engages: Formulaire[] = []): Entite => {
  const activite = (valeur: string | null, l: string, exige: string, dessin: string, o: Partial<Bouton> = {}): Bouton =>
    ({ ...bouton(`activite/${valeur ?? 'repos'}`, l, choisir('activite', valeur, id), valeur === tenue), exige, dessin, ...o });
  return entite(`bord/heros/${id}`, nom, [
    activite(null, 'Repos', 'La semaine passe', 'navigation/repos'),
    activite('commerce-opportunite', 'Commerce d’opportunité', 'Marchandage · Complexe (−10)', 'ressource/bourse', { apercu: COMMERCE }),
    activite('cartographie', 'Cartographie', 'Métier (Cartographe) · Complexe (−10)', 'navigation/campagne'),
    activite('entrainement-equipage', 'Entraînement d’équipage', 'Commandement · Difficile (−20)', 'action/commander', { refus: 'Vos héros forment tout l’équipage : aucun marin à entraîner.' }),
    ...engages,
  ]);
};

export default {
  etats: [
    aSesPostes('postes-de-bord', false),
    aSesPostes('postes-de-bord-station', true),
    {
      nom: 'activites-en-mer', gabarit: 'lieu-et-voyage', decor: 'bord', kit: 'bord', survol: 'activite/commerce-opportunite', tenue: { membre: 'mira' },
      zones: zones([
        laSterne(8),
        semaine(HEROS[0], null), semaine(HEROS[1], 'commerce-opportunite', [engage('mira', 'investir', 'Mise (CO)', 20, 85, [puce('encLibre', 'Enc libre du navire', '170')])]),
        semaine(HEROS[2], 'cartographie', [engage('aldric', 'cacher', 'Planque gratuite (CO)', 0, 12)]), semaine(HEROS[3], null),
      ], [{ ...bouton('fenetreValider@activitesEnMer', 'Valider la semaine', { type: 'fenetreValider', args: ['activitesEnMer'] }), focus: true }]),
    },
  ],
} satisfies Ecran;
