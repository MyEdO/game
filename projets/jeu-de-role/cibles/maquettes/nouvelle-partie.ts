/**
 * La nouvelle partie (#4411) : composer le groupe et choisir la campagne, dans la salle commune d'une auberge-relais,
 * au gabarit `gestion` du kit (`hotes/kit/compagnie.ts`) sur les zones de la partie (`zonesDeLaPartie`, `src/hote/groupe.ts`),
 * de la création (`groupe.gestes`) et du salon (`salon.sieges`)
 * (`hotes/godot/cibles/propositions/accueil-et-systeme.md`, section `nouvelle-partie`). États : `pretires` ; `roster`,
 * l'onglet « Mes personnages », « Exporter » et « Supprimer » sous « Recruter » ; `coeur`, le choix des règles ; `coop`, le
 * siège de la place libre (`siegesOfferts`, `src/noyau/sieges.ts`) ; `gages`, les candidats de « À gages » et ce que chacun
 * demande.
 */
import type { Bouton, Entite } from '../../../../src/hote/elements.ts';
import { bouton, choix, entite, jauge, ligne, portrait, puce } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/elements.ts';
import type { CompagnieAComposer, Ecran } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/maquette.ts';

type Zones = CompagnieAComposer['zones'];

const recruter = (id: string) => bouton(`recruter/${id}`, 'Recruter', { type: 'recruterLePretire', args: [id] });
const ouvert = (id: string, nom: string, carriere: string): Entite => entite(`heros/${id}`, nom, [portrait(id), ligne('carriere', carriere)]);
const pretire = ([id, nom, espece, carriere]: readonly [string, string, string, string]): Entite =>
  ({ ...entite(`pretire/${id}`, nom, [ligne('fiche', `${espece} · ${carriere}`), recruter(id)]), page: ouvert(id, nom, carriere) });
const PRETIRES = ([
  ['wanda', 'Wanda Weltschmertz', 'Humaine', 'Sorcière'], ['kirsten', 'Kirsten Krank', 'Humaine', 'Voleuse'], ['harbull', 'Harbull Piedvelu', 'Halfling', 'Herboriste'],
  ['sigrid', 'Sigrid Sommerfeld', 'Humaine', 'Prêtresse'], ['malmir', 'Malmir Giluviel', 'Elfe sylvain', 'Saltimbanque'], ['werner', 'Werner Murrmann', 'Humain', 'Artisan'],
  ['johann', 'Johann « Dam’de nage » Dassbüt', 'Humain', 'Batelier'], ['erina', 'Erina Eberhauer', 'Humaine', 'Sorcière'], ['golthog', 'Golthog', 'Ogre', 'Soldat'],
  ['erich', 'Erich Massenbach', 'Humain', 'Artiste'], ['jorunn', 'Jorunn Gromsdottir', 'Naine', 'Apothicaire'], ['lynathryn', 'Lynathryn Chantenuit', 'Elfe sylvain', 'Chasseur'],
  ['theodosius', 'Theodosius Schreiber', 'Humain', 'Érudit'], ['vasya', 'Vasya Ghorshkov', 'Humain', 'Gladiateur'], ['kistiane', 'Kistiane Brockdorf', 'Humaine', 'Sorcière'],
] as const).map(pretire);
const roster = ([id, nom, espece, carriere]: readonly [string, string, string, string]): Entite => ({
  ...entite(`roster/${id}`, nom, [ligne('fiche', `${espece} · ${carriere}`), bouton(`recruter/${id}`, 'Recruter', { roster: { recruter: id } }),
    bouton(`exporter/${id}`, 'Exporter', { roster: { exporter: id } }), bouton(`retirer/${id}`, 'Supprimer', { roster: { retirer: id } })]),
  page: ouvert(id, nom, carriere),
});
const MES_PERSONNAGES = ([['kirsten', 'Astrid Holz', 'Humaine', 'Artiste'], ['harbull', 'Odo Brandebouc', 'Halfling', 'Batelier'], ['sigrid', 'Greta Vogt', 'Humaine', 'Soldate']] as const).map(roster);
const candidat = ([id, nom, espece, carriere, gages]: readonly [string, string, string, string, string]): Entite => ({
  ...entite(`candidat/${id}`, nom, [ligne('fiche', `${espece} · ${carriere}`), puce('gages', 'Gages', gages),
    bouton(`engager/${id}`, `Engager · ${gages}`, { type: 'changerDeCompagnie', args: [id] })]),
  page: ouvert(id, nom, carriere),
});
const CANDIDATS = ([['harbull', 'Tobold Grasfoin', 'Halfling', 'Batelier', '14/–'], ['kirsten', 'Ilse Kranz', 'Humaine', 'Artiste', '1 CO'], ['sigrid', 'Berta Halm', 'Humaine', 'Gladiatrice', '3 CO']] as const).map(candidat);

const campagne = (id: string, nom: string, icone: string, desc?: string, page?: Entite): Entite =>
  ({ ...entite(`campagne/${id}`, nom, [...(desc ? [ligne('desc', desc)] : []), bouton(`lancer/${id}`, 'Lancer', { lancer: id })]), icone, ...(page ? { page } : {}) });
const heros = (id: string, nom: string, carriere: string, gestes: (id: string) => Bouton[]): Entite => entite(`heros/${id}`, nom, [portrait(id), ligne('carriere', carriere), ...gestes(id)]);
const renvoyer = (id: string) => bouton(`renvoyer/${id}`, 'Renvoyer', { type: 'renvoyer', args: [id] });
const modifier = (id: string) => bouton(`modifier/${id}`, 'Modifier', { creation: { geste: 'ouvrir', args: [id] } });
const GROUPE = [['bjorn', 'Bjorn', 'Chasseur'], ['mira', 'Mira', 'Éclaireuse'], ['aldric', 'Aldric', 'Érudit']] as const;
const groupe = (gestes: (id: string) => Bouton[]) => GROUPE.map(([id, nom, carriere]) => heros(id, nom, carriere, gestes));

const ZONES: Zones = {
  'groupe.titre': [entite('compagnie', 'La Compagnie', [ligne('sous', 'Composer le groupe'), { ...jauge('places', 'Places', 3, 4), texte: '3 sur 4' }, puce('bourse', 'Bourse', '12 CO 8/–')])],
  'groupe.coeur': [],
  'groupe.gestes': [bouton('creation', 'Créer un personnage', { creation: { geste: 'ouvrir', args: [] } })],
  'groupe.import': [bouton('importer', 'Importer un personnage…', { roster: { importer: true } })],
  'groupe.avis': [], 'groupe.candidats': [], 'groupe.pretires': PRETIRES, 'groupe.roster': MES_PERSONNAGES,
  'groupe.campagnes': [
    campagne('ennemi-interieur', 'L’Ennemi Intérieur', 'scenario/voyage', 'Les Personnages se forment à l’auberge-relais La Diligence, à deux jours d’Altdorf, et cherchent une place à bord d’une diligence pour la capitale.',
      entite('affiche/ennemi-interieur', 'L’Ennemi Intérieur', [ligne('sur', 'On recherche : aventuriers courageux'), ligne('chapitre', 'Chapitre 1 : la route d’Altdorf')])),
    campagne('barge-du-sel', 'La Barge du Sel', 'voyage/ancre'), campagne('loup-et-saumure', 'Le Loup et la Saumure', 'voyage/ancre'), campagne('arene', 'L’Arène', 'objet/arme'),
  ],
  'groupe.heros': groupe((id) => [renvoyer(id)]),
  'salon.sieges': [],
};
const etat = (nom: string, tenue: CompagnieAComposer['tenue'], zones: Partial<Zones> = {}): CompagnieAComposer =>
  ({ nom, gabarit: 'gestion', decor: 'compagnie', kit: 'gestion', tenue: { fermer: true, ...tenue }, zones: { ...ZONES, ...zones } });
const siege = (id: string, libelle: string, presse = false) => bouton(`emplacement/3/${id}`, libelle, { type: 'affecterLEmplacementAuSiege', args: [3, Number(id)] }, presse);
const regle = (coeur: '4e' | '5e', presse: boolean) => bouton(`coeur/${coeur}`, coeur, { coeur }, presse);

export default {
  etats: [
    etat('pretires', {}),
    etat('roster', { provenance: 'groupe.roster' }, { 'groupe.heros': groupe((id) => [renvoyer(id), modifier(id)]) }),
    etat('gages', { provenance: 'groupe.candidats' }, { 'groupe.candidats': CANDIDATS }),
    etat('coeur', {}, { 'groupe.coeur': [choix('coeur', 'Règles', [regle('4e', true), regle('5e', false)])] }),
    etat('coop', {}, { 'groupe.heros': groupe((id) => [renvoyer(id), modifier(id)]), 'salon.sieges': [choix('emplacement/3', 'Aventurier 4', [siege('0', 'Vous'), siege('1', 'Lena', true), siege('2', 'Otto')])] }),
  ],
} satisfies Ecran;
