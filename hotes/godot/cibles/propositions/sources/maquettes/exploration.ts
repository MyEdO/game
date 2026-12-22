/**
 * L'exploration (#4411) : la salle commune de La Diligence, ce qui y est à portée du groupe et les gestes que la
 * situation ouvre (LDB 12 l.200, LDB 15 l.55, LDB 18 l.296-298), sous les trois regards que le jeu supporte (#3935) :
 * le décor change, pas les pièces (`../../exploration-et-recit.md`, section `exploration`).
 */
import type { Bouton, Entite } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau } from './compagnie.ts';
import { bouton, choix, entite, journalDuLieu, ligne, zonesDeLExploration, type ZonesDuKit } from './elements.ts';
import type { DecorDeScene, Ecran, Exploration } from './maquette.ts';

/** La salle commune de La Diligence. */
export const LA_DILIGENCE: Entite = { ...entite('scene', 'La Diligence', [ligne('sous', 'Auberge-relais · salle commune')]), icone: 'repos/lit' };
/** Le journal de la soirée, puis `phrases`. */
export const soiree = (...phrases: string[]) => journalDuLieu('Le soir, à La Diligence', ['Le groupe entre dans la salle commune.', ...phrases]);
/** Le groupe, Mira en tête, dont la fiche est ouverte. */
export const MIRA_MENE: Entite[] = groupeAuBandeau(false, { mira: 'Mène le groupe' });

/** Le dessin du geste qu'offre une chose de la scène. */
const DESSIN_DU_GESTE = { franchir: 'outil-de-carte/porte', parler: 'journal/dialogue', fouiller: 'interface/cle', ramasser: 'objet/main', lire: 'navigation/compendium' };
/** La chose `id` à portée, son geste ; `savoir`, ce qu'on en sait ; `focus`, celle que l'Entrée joue. */
const chose = (id: string, nom: string, geste: keyof typeof DESSIN_DU_GESTE, libelle: string, { savoir = '', focus = false } = {}): Bouton => ({
  ...bouton(id, `${nom} : ${libelle}`, { type: 'jouerAction', args: [id, geste] }), focus, place: 'champ', sur: id, icone: DESSIN_DU_GESTE[geste],
  page: entite(id, nom, [ligne('geste', libelle), ...(savoir ? [ligne('savoir', savoir)] : [])]),
});
/** Ce qui est à portée dans la salle (`usable.*`, `arete.*`, `src/i18n/messages/fr.ts`). */
const CHOSES = {
  porte: chose('porte', 'Porte de la cour', 'franchir', 'Sortie extérieure'),
  cocher: chose('cocher', 'Le cocher', 'parler', 'Parler'),
  cliente: chose('cliente', 'La voyageuse', 'parler', 'Parler'),
  coffre: chose('coffre', 'Coffre', 'fouiller', 'Fouiller'),
  dague: chose('dague', 'Dague', 'ramasser', 'Ramasser', { savoir: 'Posée au sol. Mira, qui mène le groupe, la prendra.' }),
  croisee: chose('croisee', 'Croisée', 'franchir', 'Enjamber la fenêtre', { focus: true }),
  gustav: chose('gustav', 'Gustav Fondleburger', 'parler', 'Parler', { savoir: 'Le propriétaire, derrière son comptoir.' }),
  avis: chose('avis', 'Avis placardé', 'lire', 'Lire', { focus: true }),
};
/** Un geste `id` de l'écran à sa `place`, sous `libelle`, à son dessin. */
const geste = (id: string, libelle: string, icone: string, place: NonNullable<Bouton['place']>): Bouton => ({ ...bouton(id, libelle, { type: id, args: [] }), icone, place });
const CARTE = geste('ouvrirLaCarte', 'Carte du monde', 'expedition/cartographie', 'ecrans'), CARNET = geste('ouvrirLeCarnet', 'Carnet d’enquête', 'navigation/compendium', 'ecrans');
const DU_GROUPE = [geste('soigner', 'Soigner', 'journal/soin', 'gestes'), geste('reposer', 'Se reposer', 'navigation/repos', 'gestes'), geste('fouiller', 'Fouiller la pièce', 'interface/oeil', 'gestes')];
const LE_LIEU = geste('ouvrirLeLieu', 'Le lieu', 'scenario/ville', 'retour');

/** Les trois regards, et la touche du regard suivant ; celle d'agir sur ce que vise le point de mire (`changer_de_regard`,
 *  `agir`, `hotes/godot/projet/project.godot`). */
const REGARDS = [['tactique', 'Isométrique'], ['plateau', 'Dessus'], ['immersion', 'Première personne']] as const;
type Regard = typeof REGARDS[number][0];
const regard = (tenu: Regard) => ({
  choix: choix('regard', 'Regard', REGARDS.map(([id, libelle]) => bouton(id, libelle, { type: 'changerDeRegard', args: [id] }, id === tenu))),
  touche: 'V', ...(tenu === 'immersion' ? { mire: 'E' } : {}),
});

/** Une scène : son `nom`, ce que montre son `decor`, ses zones, la tenue de sa vue. */
export const scene = (nom: string, decor: DecorDeScene, zones: Partial<ZonesDuKit<'exploration'>>, tenue: Pick<Exploration, 'tenue' | 'survol'> = {}): Exploration =>
  ({ nom, gabarit: 'lieu-et-voyage', kit: 'exploration', decor, ...tenue, zones: zonesDeLExploration({ 'exploration.lieu': [LA_DILIGENCE], ...zones }) });

/** La salle sous le regard `tenu`, le groupe devant la porte. */
const salle = (nom: string, tenu: Regard, decor: Partial<DecorDeScene>, gestes: Bouton[], neuve: string, survol: string): Exploration =>
  scene(nom, { lieu: 'salle', regard: tenu, ...decor }, { 'exploration.gestes': [...gestes, LE_LIEU], 'journal.lignes': soiree(neuve), 'groupe.heros': MIRA_MENE }, { tenue: { regard: regard(tenu) }, survol });
const FOUILLE = 'Le groupe fouille la pièce.';

export default {
  etats: [
    salle('exploration', 'tactique', { survol: 'gustav', trajet: true, avis: true }, [CHOSES.porte, CHOSES.cocher, CHOSES.coffre, CHOSES.gustav, CHOSES.avis, CARTE], 'Un avis est placardé près du comptoir.', 'gustav'),
    salle('exploration-gestes', 'tactique', { survol: 'dague', colonne: true, dague: true, croisee: true }, [CHOSES.porte, CHOSES.cocher, CHOSES.coffre, CHOSES.dague, CHOSES.croisee, ...DU_GROUPE, CARTE, CARNET], FOUILLE, 'dague'),
    salle('exploration-dessus', 'plateau', { dague: true, croisee: true }, [CHOSES.porte, CHOSES.cocher, CHOSES.coffre, CHOSES.dague, CHOSES.croisee, ...DU_GROUPE, CARTE, CARNET], FOUILLE, 'dague'),
    salle('exploration-premiere-personne', 'immersion', { dague: true }, [CHOSES.porte, CHOSES.cliente, CHOSES.dague, ...DU_GROUPE, CARTE, CARNET], FOUILLE, 'dague'),
  ],
} satisfies Ecran;
