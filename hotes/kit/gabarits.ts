/**
 * LES GABARITS D'ÉCRAN DU KIT (#5236) : chaque gabarit est une table sérialisable, sans fonction
 * aussi : le titre s'il en a un (son icône, la zone qui le nomme, au cartouche ou en bannière d'issue), ses cadres à
 * leur rôle (`RECTS`), chacun son ruban, son fond, sa rangée et les zones qu'il porte dans leur ordre ou, place par
 * place (`PLACES`), sa zone, sa rubrique et ce qu'elle dit vide, les zones de son socle et celle du geste qui le ferme. `monterLeGabarit` en est le
 * seul interprète ; le geste qui avance, propre à l'écran que le projet monte, lui est passé à part.
 * MyEdO/game#5236, MyEdO/game#5742
 */
import type { ZonesDeLAccueil, ZonesDeLEcranTitre } from '../../src/hote/accueil';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { ZonesDeLEditeur } from '../../src/hote/editeur/zones';
import type { Bouton, Choix, Element, Entite } from '../../src/hote/elements';
import type { ZonesDeLaPageDesReglages, ZonesDesReglages } from '../../src/hote/reglages';
import type { ZonesDeLaFondation } from '../../src/hote/fondation';
import type { ZonesDeLaTable } from '../../src/hote/table';
import type { ZonesDuRecit } from '../../src/hote/recit';
import type { ZonesDuSalon } from '../../src/hote/salon';
import type { ZonesDeLaPause, ZonesDesSauvegardes } from '../../src/hote/sauvegardes';
import { barreDEdition } from './barreDEdition';
import { voletsDEdition } from './voletsDEdition';
import { inspecteurDEdition } from './inspecteurDEdition';
import { CADRES, cadreA, cartoucheAuTitre, ecran, fenetreDuBas, issueAuxPlaces, place, PLACES_SUR_LA_SURFACE, rondDeFin } from './ecran';
import {
  bouton,
  choixDeroule,
  dessinerLesElements,
  elementsDeLaPlace,
  gesteDuBouton,
  rangDeLEntite,
  type DessinsDeLHote,
  type GesteDePage,
} from './elements';
import { options } from './jet';
import { cadre, esc, picto, plaque, type GesteEnRond } from './kit';
import { LIEU, lieu, type ChoixDuLieu } from './lieu';
import { ligneDeListe, separateur } from './listes';
import { defile } from './pages';
import { TOUR, tourDeCombat, FENETRE_DE_COMBAT, fenetreDeCombat } from './tour';
import { dossier } from './dossier';
import { CARNET, carnet } from './carnet';
import { SALON, salon } from './salon';
import { SAUVEGARDES, sauvegardes } from './sauvegardes';
import { COMMERCE, commerce, type TenueDuCommerce } from './commerce';
import { ANNONCE, annonce, type VueDeLAnnonce } from './annonce';
import { SIGNALEMENT, signalement, type VueDuSignalement } from './signalement';
import { barreDeLaVisite, EN_TETE_DU_GROUPE, enTeteDuGroupe, VISITE, type VueDeLaVisite, type VueDeLEnTeteDuGroupe } from './barres';
import { EN_ROUTE, enRoute, type VueEnRoute } from './enRoute';
import {
  COMPTOIR,
  EN_TETE_DU_COMPTOIR,
  enTeteDuComptoir,
  ETAPE,
  etapeDuComptoir,
  tableauDuComptoir,
  type Entete,
  type TenueDeLEtape,
  type VueDuComptoir,
} from './comptoir';
import { PANNEAUX, panneaux } from './panneaux';
import { ECHOPPE, echoppe, type TenueDeLEchoppe } from './echoppe';
import { LIEU_OUVERT, lieuOuvert, type PagesDuLieu } from './lieuOuvert';
import { PREPARATIFS, preparatifs } from './preparatifs';
import { departDeScene, type VueDuDepart } from './departDeScene';
import { recrutementDeScene, type VueDuRecrutement } from './recrutementDeScene';
import { DECISION, decisionEnScene, type RepitEnVue } from './decision';
import { FENETRE_DE_SCENE, fenetreDeScene, type VueDeLaFenetre } from './fenetreDeScene';
import { RECIT_DE_SCENE, recitDeScene, type VueDuRecit } from './recitDeScene';
import { PERSONNAGE_DE_SCENE, personnageDeScene, type VueDuPersonnage } from './personnageDeScene';
import { RENCONTRE_DE_SCENE, rencontreDeScene, type VueDeLaRencontre } from './rencontreDeScene';
import { ESCALE, escale, type CarteDeLEscale } from './escale';
import { TRAJET, trajet } from './trajet';
import { CARTE_DU_MONDE, carteDuMonde, type TenueDeLaCarte } from './carteDuMonde';
import { NUIT, nuit, type TenueDeLaNuit } from './nuit';
import { BORD, bord, type TenueDuBord } from './bord';
import { BATAILLE, bataille, type TenueDeLaBataille } from './bataille';
import { SOINS, soins } from './soins';
import { CHAPITRE, chapitre } from './chapitre';
import { EXPLORATION, exploration, type RegardSurLaScene } from './exploration';
import { FICHE_DE_SCENE, ficheDeScene, type VueDeLaFiche } from './ficheDeScene';
import { MENU_DE_SCENE, menuDeScene, type VueDuMenuDeScene } from './menuDeScene';
import { OPTIONS_DE_SCENE, optionsDeScene, type VueDesOptionsDeScene } from './optionsDeScene';
import { COMPAGNIE_DE_SCENE, compagnieDeScene, fondDeScene, type VueDeLaCompagnie } from './compagnieDeScene';
import { bilanDeScene, type VueDuBilan } from './bilanDeScene';
import { momentDeScene, type VueDuMoment } from './momentDeScene';
import { guideDevantLaPage, type VueDuGuide } from './guide';
import { niveauDeScene, type VueDuNiveau } from './niveauDeScene';
import { semaineDeScene, type VueDeLaSemaine } from './semaineDeScene';
import { CITE_DE_SCENE, citeDeScene, lieuxDeLaCite, solDeLaCite, type VueDeLaCite, type VueDesLieuxDeLaCite } from './citeDeScene';
import { captifsDeScene, type VueDesCaptifs } from './captifsDeScene';
import { reserveDeScene, type VueDeLaReserve } from './reserveDeScene';
import { comptoirDeScene, type VueDuComptoirDeScene } from './comptoirDeScene';
import { GRANDE_SCENE, grandeScene, type VueDeLaGrandeScene } from './grandeScene';
import { composition, ORIGINES, origines, personnages, type VueDeLaComposition, type VueDesOrigines, type VueDesPersonnages } from './origines';
import { ACCUEIL, MENU, ecranTitre, menuDeLaPartie } from './ouverture';
import { OPTIONS, ecranDesOptions } from './options';
import { compagnieAComposer, type DepartDeLaCompagnie, type TenueDeLaCompagnie } from './compagnie';
import { CREATION } from './creation';
import { parcoursParEtapes } from './parcours';
import { FACTION, factionAChoisir } from './faction';
import { creationDeScene, type VueDeLaCreation } from './creationDeScene';
import { fondationDeScene, type VueDeLaFondation } from './fondationDeScene';
import { TABLE, tableEnLigne } from './tableEnLigne';
import { FICHE, ficheDuHeros } from './fiche';
import { COMPENDIUM, compendiumDuKit, type TenueDuCompendium } from './compendium';
import { HAMEAU, VOYAGE, hameauDuKit, voyageDuKit, type DessinsDuVoyage, type VuesDuVoyage } from './voyage';
import type { ReglageDePage } from './saisies';
import { glose, releve, rubrique } from './textes';

/** Les zones que les gabarits nomment, de chaque projection de l'hôte. */
type Zones = ZonesDeLEcran & ZonesDeLaSuite & ZonesDuSalon & ZonesDuRecit & ZonesDeLEditeur & ZonesDesSauvegardes & ZonesDeLaPause & ZonesDesReglages & ZonesDeLaPageDesReglages & ZonesDeLAccueil & ZonesDeLEcranTitre & ZonesDeLaFondation & ZonesDeLaTable;
/** Une zone que nomme un gabarit. */
type Zone = keyof Zones;

/** Une place d'un cadre (`PLACES`, `<role>/<place>`) : les éléments qu'elle prend à sa zone, ceux de ses `ids` s'il en
 *  nomme, un id fini par `/` nommant chaque id qui commence par lui (une famille aux ids tirés de la donnée), le seul de
 *  rang `rang` parmi eux s'il en a un ; `rubrique`, celle sous laquelle elle les
 *  montre, `vide` ce qu'elle dit sans élément, `classe` qui la nomme à sa feuille (`recit.css`). */
export interface PlaceDuGabarit { zone: Zone; ids?: readonly string[]; rang?: number; rubrique?: string; vide?: string; classe?: string }

/** Le rect de chaque rôle qu'un cadre de gabarit peut tenir : ceux de la scène, et ceux d'un écran à surface. */
const RECTS = { ...CADRES, ...PLACES_SUR_LA_SURFACE };

/** Un cadre d'un gabarit : son rôle dans la scène fixe, son ruban (vide, aucun), son `fond` (`cadreA`), et les zones
 *  qu'il porte dans leur ordre, dans la rangée du kit (`.gestes`, `page.css`) s'il est `rangee` ; ou ses places
 *  (`<role>/<place>`), chacune ses éléments, et les zones qu'il porte hors d'elles (`zones`). */
export type CadreDuGabarit =
  | { role: keyof typeof RECTS; ruban: string; fond?: string; rangee?: true; zones: readonly Zone[] }
  | { role: keyof typeof RECTS; ruban: string; places: Readonly<Record<string, PlaceDuGabarit>>; zones?: readonly Zone[] };

/** Un gabarit : le titre s'il en a un (l'id de son icône, la zone de l'entité qui le nomme, posé au cartouche,
 *  `au: 'issue'`, en bannière d'issue, ou, `au: 'libre'`, en grand titre libre, la zone du choix posé au bout de son cartouche, `fin`), ses cadres, les zones de son socle dans leur ordre, la zone du geste qui le
 *  ferme (`geste`) ; `classe` : `lieu`, l'écran est la scène même, sans dialogue (`ecran`). */
export interface Gabarit {
  titre?: { icone: string; zone: Zone; au?: 'cartouche' | 'issue' | 'libre'; fin?: Zone };
  cadres: readonly CadreDuGabarit[];
  socle: readonly Zone[];
  geste?: Zone;
  classe?: 'lieu';
}

/** Les gabarits d'écran. `parcours` : un parcours par étapes (`parcoursParEtapes`), celui de la création d'un héros
 *  (`CREATION`) : la frise de ses étapes, le choix de l'étape ouverte et son détail, le registre des étapes, les gestes
 *  de pas, le groupe en bande et, devant lui, la fenêtre qui tient la main. `gestion` : la compagnie à composer (`nouvelle-partie`), créer le sien avant de recruter.
 *  `recit` : la fin d'un combat (`fin-du-combat`), l'issue en bannière, ce que la victoire rend dans la fenêtre du bas.
 *  `compendium` : le Compendium (`compendiumDuKit`), sa barre, sa liste, sa fiche et son Index. `carnet` : le carnet
 *  d'enquête (`carnet`), ses affaires, ses documents remis et l'affaire ouverte. `sauvegardes` : les emplacements de
 *  sauvegarde (`sauvegardes`), un feuillet chacun. `salon` : le salon de la partie en ligne (`salon`), la tablée entre ses deux volets. `chapitre` : le chapitre qui s'ouvre ou se clôt (`chapitre`), sur son carton.
 *  `soins` : les soins hors combat (`soins`), le praticien, la page du patient et, le soin demandé (`auJet`), son jet.
 *  `commerce` : la halle, le port et ses services (`commerce`), la scène du service ouvert et la page de ce que l'on y compose ou traite.
 *  `echoppe` : l'étal d'un marchand (`echoppe`), ses rayons, ses porteurs et le compte. `lieuOuvert` : le lieu où le groupe se tient, sur sa carte (`lieuOuvert`). `preparatifs` : le départ qu'il y prépare (`preparatifs`). `decision` : la fenêtre qui tient la main hors de tout lieu (`decisionEnScene`).
 *  `panneaux` : les zones l'une sous l'autre (`panneaux`), quand aucun autre gabarit ne les montre. `etape` : une étape du jeu sous le comptoir d'une colonie (`etapeDuComptoir`).
 *  `escale` : le lieu où l'on arrive (`escale`), qui s'y tient, sa carte et ses départs. `trajet` : la journée de route, de descente ou en mer (`trajet`), son récit, sa carte, son navire, sa frise, et ce qui l'arrête. `carteDuMonde` : la carte ouverte (`carteDuMonde`), où aller, par quel moyen et à quel prix. `nuit` : la halte, l'auberge et les jeux de sa salle (`nuit`), qui dort où et ce que la nuit coûte. `bord` : les postes de bord et la semaine en mer (`bord`), qui l'on y affecte. `bataille` : la bataille de masse (`bataille`), ses Scènes, la Puissance de ses armées et le carton de son Test ou de son issue.
 *  `exploration` : le lieu où le groupe se tient (`exploration`), ce qu'il y a à portée, et ce qui tient la main : la conversation, un document, une fouille, un jet ou un choix. `accueil` : l'écran titre (`ecranTitre`), devant toute partie. `menu` : le menu de la partie (`menuDeLaPartie`), la pause sur le jeu. `options` : les options (`ecranDesOptions`), les
 *  préférences et le registre des règles maison. `faction` : la faction à choisir (`factionAChoisir`), `table` : la table d'une partie en ligne (`tableEnLigne`), ses joueurs et ce qu'elle attend.
 *  `edition` : l'outil d'édition (`ZonesDeLEditeur`), posé sur la surface qu'il édite (MyEdO/game#6789). */
const GABARITS_PAR_ZONES = {
  lieu: LIEU,
  combat: TOUR,
  fenetreDeCombat: FENETRE_DE_COMBAT,
  fiche: FICHE,
  compendium: COMPENDIUM,
  carnet: CARNET,
  sauvegardes: SAUVEGARDES,
  salon: SALON,
  chapitre: CHAPITRE,
  exploration: EXPLORATION,
  soins: SOINS,
  commerce: COMMERCE,
  echoppe: ECHOPPE,
  lieuOuvert: LIEU_OUVERT,
  preparatifs: PREPARATIFS,
  decision: DECISION,
  panneaux: PANNEAUX,
  etape: ETAPE,
  escale: ESCALE,
  trajet: TRAJET,
  carteDuMonde: CARTE_DU_MONDE,
  nuit: NUIT,
  bord: BORD,
  bataille: BATAILLE,
  accueil: ACCUEIL,
  menu: MENU,
  options: OPTIONS,
  faction: FACTION,
  table: TABLE,
  parcours: {
    cadres: [
      { role: 'etapes', ruban: '', zones: ['creation.titre', 'groupe.gestes'] },
      { role: 'choix', ruban: '', zones: ['creation.corps'] },
      { role: 'detail', ruban: '', zones: [] },
      { role: 'registre-des-etapes', ruban: '', zones: ['groupe.gestes', 'creation.titre'] },
      { role: 'pas-du-parcours', ruban: '', zones: ['creation.gestes'] },
      { role: 'groupe-en-bande', ruban: '', zones: ['groupe.heros'] },
      { role: 'fenetre', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
    ],
    socle: [],
  },
  gestion: {
    titre: { icone: 'repos/chope', zone: 'groupe.titre', fin: 'groupe.coeur' },
    cadres: [
      { role: 'colonne-gauche', ruban: 'Recruter', zones: ['groupe.gestes', 'groupe.candidats', 'groupe.pretires', 'groupe.roster', 'groupe.import', 'groupe.avis'] },
      { role: 'campagnes', ruban: 'Campagnes', zones: ['groupe.campagnes'] },
    ],
    socle: ['groupe.heros', 'salon.sieges'],
  },
  recit: {
    titre: { icone: '', zone: 'recit.titre', au: 'issue' },
    cadres: [{
      role: 'fenetre', ruban: 'Butin', places: {
        'pleine-gauche': { zone: 'recit.pertes', rubrique: 'Pertes', vide: 'Aucune perte.', classe: 'lignes-b pertes' },
        'pleine-centre': { zone: 'recit.vaincus', rubrique: 'Vaincus', classe: 'vaincus' },
        'pleine-droite': { zone: 'recit.butin', rubrique: 'Butin, à qui va chaque objet', vide: 'Aucun objet.', classe: 'lignes-b objets' },
      },
    }],
    socle: [],
    geste: 'recit.geste',
    classe: 'lieu',
  },
  edition: {
    cadres: [
      { role: 'barre-d-outils', fond: 'bois', rangee: true, ruban: '', zones: ['editeur.titre', 'editeur.fichier', 'editeur.historique', 'editeur.presse'] },
      { role: 'volets', fond: 'bois', ruban: 'Scène', zones: ['editeur.scenes', 'editeur.outils', 'editeur.calque'] },
      { role: 'plan', ruban: '', zones: ['editeur.couches'] },
      { role: 'pied', fond: 'bois', rangee: true, ruban: '', zones: ['editeur.pointee'] },
      { role: 'inspecteur', ruban: 'Inspecteur', zones: ['editeur.options', 'editeur.inspecteur', 'editeur.logique', 'editeur.validation'] },
    ],
    socle: [],
    classe: 'lieu',
  },
} as const satisfies Record<string, Gabarit>;

/** Les deux carnets d'aventure, le comptoir d'une colonie et son en-tête, l'en-tête d'une partie de groupe, la barre d'une
 *  visite, une annonce, la grande scène, la cité vue du camp, sa compagnie, la fiche d'un membre, son recrutement, son départ, sa semaine et le bilan qui la clôt, le comptoir d'une échoppe, le fond de ses fenêtres, les deux choix du départ d'un héros, la fenêtre d'un signalement, l'écran d'un panneau en route (`enRoute`), la rencontre à préparer et les personnages d'un atelier nomment leurs
 *  données propres (`VuesDuVoyage`, `VuesPropres`). */
export const GABARITS = {
  ...GABARITS_PAR_ZONES, hameau: HAMEAU, voyage: VOYAGE, comptoir: COMPTOIR, enTeteDuComptoir: EN_TETE_DU_COMPTOIR, enTeteDuGroupe: EN_TETE_DU_GROUPE,
  visite: VISITE, annonce: ANNONCE, signalement: SIGNALEMENT, enRoute: EN_ROUTE, grandeScene: GRANDE_SCENE, origines: ORIGINES, personnages: ORIGINES, composition: ORIGINES, fondationDeScene: COMPAGNIE_DE_SCENE, niveauDeScene: COMPAGNIE_DE_SCENE, creationDeScene: COMPAGNIE_DE_SCENE,
  compagnieDeScene: COMPAGNIE_DE_SCENE, captifsDeScene: COMPAGNIE_DE_SCENE, reserveDeScene: COMPAGNIE_DE_SCENE, recrutementDeScene: COMPAGNIE_DE_SCENE, departDeScene: COMPAGNIE_DE_SCENE, semaineDeScene: COMPAGNIE_DE_SCENE, bilanDeScene: COMPAGNIE_DE_SCENE, momentDeScene: FENETRE_DE_SCENE, guideDevantLaPage: FENETRE_DE_SCENE, comptoirDeScene: COMPAGNIE_DE_SCENE, fondDeScene: COMPAGNIE_DE_SCENE, ficheDeScene: FICHE_DE_SCENE, rencontreDeScene: RENCONTRE_DE_SCENE, personnageDeScene: PERSONNAGE_DE_SCENE, recitDeScene: RECIT_DE_SCENE, fenetreDeScene: FENETRE_DE_SCENE, citeDeScene: CITE_DE_SCENE, lieuxDeLaCite: CITE_DE_SCENE, solDeLaCite: CITE_DE_SCENE, menuDeScene: MENU_DE_SCENE, optionsDeScene: OPTIONS_DE_SCENE,
};
interface VuesPropres {
  comptoir: VueDuComptoir; enTeteDuComptoir: Entete; enTeteDuGroupe: VueDeLEnTeteDuGroupe; visite: VueDeLaVisite; annonce: VueDeLAnnonce;
  signalement: VueDuSignalement;
  enRoute: VueEnRoute;
  grandeScene: VueDeLaGrandeScene;
  origines: VueDesOrigines;
  personnages: VueDesPersonnages;
  composition: VueDeLaComposition;
  fondationDeScene: VueDeLaFondation;
  creationDeScene: VueDeLaCreation;
  compagnieDeScene: VueDeLaCompagnie;
  captifsDeScene: VueDesCaptifs;
  reserveDeScene: VueDeLaReserve;
  recrutementDeScene: VueDuRecrutement;
  departDeScene: VueDuDepart;
  semaineDeScene: VueDeLaSemaine;
  bilanDeScene: VueDuBilan;
  momentDeScene: VueDuMoment;
  niveauDeScene: VueDuNiveau;
  guideDevantLaPage: VueDuGuide;
  comptoirDeScene: VueDuComptoirDeScene;
  fondDeScene: null;
  ficheDeScene: VueDeLaFiche;
  recitDeScene: VueDuRecit;
  fenetreDeScene: VueDeLaFenetre;
  citeDeScene: VueDeLaCite;
  lieuxDeLaCite: VueDesLieuxDeLaCite;
  solDeLaCite: { dessin: string };
  menuDeScene: VueDuMenuDeScene;
  optionsDeScene: VueDesOptionsDeScene;
  rencontreDeScene: VueDeLaRencontre;
  personnageDeScene: VueDuPersonnage;
}
type Gabarits = typeof GABARITS;
/** Les zones d'un cadre `C`, en liste ou place par place. */
type ZonesDuCadre<C> = (C extends { zones: readonly (infer Z)[] } ? Z : never) | (C extends { places: infer P } ? P[keyof P] extends infer Q ? Q extends { zone: infer Z } ? Z : never : never : never);
/** Les zones que nomme le gabarit `N`. */
type ZonesDuGabarit<N extends keyof Gabarits> = Extract<(Gabarits[N] extends { titre: { zone: infer T } } ? T : never) | (Gabarits[N] extends { titre: { fin: infer F } } ? F : never) | Gabarits[N]['socle'][number] | ZonesDuCadre<Gabarits[N]['cadres'][number]>
  | (Gabarits[N] extends { geste: infer G } ? G : never), Zone>;

/** Les éléments `els` d'une zone dans un cadre : chaque entité à son rang (`rangDeLEntite`), les autres éléments du kit ;
 *  toutes au premier geste fermé de la même raison, elle se dit une fois au-dessus d'elles. MyEdO/game#7400 */
const dessinerLaZone = (els: readonly Element[], d: DessinsDeLHote): string => {
  const refus = new Set(els.flatMap((e) => (e.type === 'entite' ? [e.elements.find((x) => x.type === 'bouton')?.refus ?? null] : [])));
  const [raison] = refus;
  return (refus.size === 1 && raison ? glose({ texte: esc(raison), variante: 'avertissement' }) : '') + els.map((e) => (e.type === 'entite' ? rangDeLEntite(e, d) : dessinerLesElements([e], d))).join('');
};

/** Le texte d'un élément du titre au sous-titre : une ligne, une jauge (son libellé et son texte), une puce (son
 *  libellé et sa valeur). */
const texteAuTitre = (x: Element): string[] => {
  switch (x.type) {
    case 'ligne': return [esc(x.texte)];
    case 'jauge': return [`${esc(x.libelle)} ${esc(x.texte)}`];
    case 'puce': return [x.valeur === null ? esc(x.libelle) : `${esc(x.libelle)} ${esc(x.valeur)}`];
    default: return [];
  }
};

/** Le cartouche de titre de l'entité `e` (`cartoucheAuTitre`) : son nom, puis deux sous-titres, ses lignes, puis le
 *  texte de ses autres éléments (`texteAuTitre`), chacun joint par `separateur`. */
const cartoucheDuTitre = (e: Entite, icone: string, d: DessinsDeLHote) => ({
  icone: d.icone(icone), nom: esc(e.nom), cle: 'titre',
  sous: [e.elements.filter((x) => x.type === 'ligne'), e.elements.filter((x) => x.type !== 'ligne')].map((xs) => xs.flatMap(texteAuTitre).join(separateur())),
});

/** Les textes des lignes de l'entité `e`. */
const lignesDe = (e: Entite): string[] => e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : []));

/** Une entité à une place : son nom, ses lignes l'une sous l'autre en face (`plusieurs` quand elle en a plus d'une). */
const entiteALaPlace = (e: Entite): string => {
  const lignes = lignesDe(e);
  return `<div class="ligne-b${lignes.length > 1 ? ' plusieurs' : ''}"><span${releve(`perte ${esc(e.nom)}`)}>${esc(e.nom)}</span><i>${lignes.join('<br>')}</i></div>`;
};

/** Un choix à une place : son libellé, puis ses valeurs à choisir (`choixDeroule`). */
const choixALaPlace = (c: Choix, d: DessinsDeLHote): string =>
  `<div class="ligne-b"><span${releve(`butin ${esc(c.libelle)}`)}>${esc(c.libelle)}</span>${choixDeroule(c, d, { attente: 'À qui ?' })}</div>`;

/** Les éléments `els` d'une place, chacun selon son type : une entité en ligne (`entiteALaPlace`), une ligne en ligne de
 *  liste et le bouton qui la suit au bout d'elle, un choix en ligne à choisir (`choixALaPlace`), les autres éléments du
 *  kit. */
function dessinerLaPlace(els: readonly Element[], d: DessinsDeLHote): string {
  return els.map((e, k) => {
    const suivant = els[k + 1];
    switch (e.type) {
      case 'entite': return entiteALaPlace(e);
      case 'ligne': return ligneDeListe({ nom: esc(e.texte), fin: suivant?.type === 'bouton' ? options([bouton(suivant, d, 'petite')]) : '' });
      case 'bouton': return els[k - 1]?.type === 'ligne' ? '' : bouton(e, d);
      case 'choix':
      case 'liste': return choixALaPlace(e, d);
      default: return dessinerLesElements([e], d);
    }
  }).join('');
}

/** La place `p` sur les éléments `els` de sa zone : sa rubrique, puis ses éléments (`dessinerLaPlace`), en liste qui
 *  défile quand ils ne sont pas des lignes, ou ce qu'elle dit vide. */
const placeDuGabarit = (p: PlaceDuGabarit, els: readonly Element[], d: DessinsDeLHote): string => {
  const corps = els.length
    ? els.every((e) => e.type === 'ligne' || e.type === 'bouton') ? dessinerLaPlace(els, d) : defile(dessinerLaPlace(els, d), { liste: true })
    : p.vide ? glose({ texte: esc(p.vide), variante: 'vide' }) : '';
  return `<div class="${p.classe ?? ''}">${p.rubrique ? rubrique({ texte: esc(p.rubrique) }) : ''}${corps}</div>`;
};

/** Le geste `b` qui ferme l'écran : sous la bannière d'issue, en plaque d'appel ; sinon au rond maître de la fin du tour
 *  (`rondDeFin`, le dessin `interface/jouer`). */
const gesteDeFin = (b: Bouton, sousLaBanniere: boolean, d: DessinsDeLHote): string => (sousLaBanniere
  ? plaque(esc(b.libelle), gesteDuBouton(b), { armee: true, fermee: b.refus !== null, taille: 'appel', titre: esc(b.refus ?? '') })
  : rondDeFin(d.icone('interface/jouer'), esc(b.libelle), { ferme: b.refus !== null, attrs: gesteDuBouton(b) }));

export interface PlanDEdition {
  volet?: string;
  routes?: readonly { id: string; km: number; from?: { id: string }; modes: readonly string[] }[];
  nord?: number;
  taille?: string;
}

/** Le décor du plan et ses gestes sont posés au-dessus de la surface vivante. Le cadre laisse
 *  traverser le pointeur, sauf sur les boutons de couche. */
function commandesDuPlan(z: Partial<ZonesDeLEditeur>, d: DessinsDeLHote, plan: PlanDEdition): string {
  const couches = (z['editeur.couches'] ?? []).map((e) => e.type === 'bouton' ? bouton(e, d, 'petite')
    : `<div data-element="choix" data-id="${esc(e.id)}">${e.valeurs.map((v) =>
      bouton({ ...v, focus: v.presse, icone: v.presse ? 'outil-de-carte/couches' : undefined }, d, 'petite')).join('')}</div>`).join('');
  const nord = plan.nord === undefined ? '' : `<span class="rubrique ombre">Nord · ${plan.nord}° dans le sens horaire</span>`;
  const tete = couches ? `<div class="couches-du-plan"><div>${couches}</div>${nord}</div>` : '';
  return cadre('', { classe: 'tour-du-plan', tete });
}

function piedDuPlan(z: Partial<ZonesDeLEditeur>, d: DessinsDeLHote, plan: PlanDEdition): string {
  const lignes = z['editeur.pointee'] ?? [];
  const outil = z['editeur.outils']?.[0]?.valeurs.find((v) => v.presse);
  const icone = z['editeur.carte']?.length ? 'epingle' : outil?.id === 'outil/tile' ? 'peindre' : 'selection';
  const pointe = lignes.length ? dessinerLesElements(lignes, d) : esc(outil?.libelle ?? '');
  return `${picto(d.icone('outil-de-carte/' + icone), 16)}<div>${pointe}</div><span>${esc(plan.taille ?? '')}</span>`;
}

declare const monte: unique symbol;
/** Un écran rendu par un gabarit : une chaîne que `monterLeGabarit` seul frappe, et que `poserLEcran` (`pose.ts`) exige. */
export type EcranMonte = string & { readonly [monte]: true };

/** Ce que la page tient d'un écran, hors de ses zones ; `dessus`, ce qu'elle pose au-dessus de lui (le rond du menu, le
 *  refus du dernier geste). */
type Options = { enScene?: boolean; page?: ReglageDePage; depart?: DepartDeLaCompagnie; salle?: true; geste?: GesteDePage; retour?: GesteDePage; raccourcis?: readonly GesteDePage[]; aide?: GesteDePage; fermer?: true; plan?: PlanDEdition; selection?: ChoixDuLieu; avis?: string; aideDeLHote?: string; roles?: string; pressee?: string; tire?: string; garde?: true; rang?: number; survol?: string; garniture?: Entite; disposition?: string; coin?: string; decor?: string; enSaisie?: true; auJet?: boolean; duJet?: Partial<ZonesDeLEcran> | null; regard?: RegardSurLaScene } & TenueDuCompendium & TenueDuCommerce & TenueDeLaNuit & TenueDuBord & TenueDeLaBataille & TenueDeLaCarte & TenueDeLaCompagnie & { carte?: CarteDeLEscale; postes?: boolean; surLaCarte?: boolean; repit?: RepitEnVue; sortie?: GesteEnRond; dessus?: string; etape?: TenueDeLEtape } & TenueDeLEchoppe & PagesDuLieu;

type Montage<N extends keyof Gabarits> = N extends keyof VuesDuVoyage
  ? [nom: N, vue: VuesDuVoyage[N], d: DessinsDuVoyage]
  : N extends keyof VuesPropres ? [nom: N, vue: VuesPropres[N], d: DessinsDeLHote]
  : [nom: N, zones: Pick<Zones, ZonesDuGabarit<N>>, d: DessinsDeLHote, o?: Options];

/** L'écran plein du gabarit `nom` (`ecran` du kit) sur les zones `zones` qu'il nomme, aux dessins `d` de l'hôte : son
 *  titre s'il en a un, au cartouche, ou en bannière d'issue (`issueAuxPlaces`) avec sa suite ; chaque cadre qui montre
 *  quelque chose, à son fond, son contenu dans la rangée du kit s'il est `rangee`, en liste qui défile (`defile`) sinon, ou, place par place, dans la fenêtre du bas (`fenetreDuBas`) ;
 *  le geste de sa zone (`gesteDeFin`), sous la bannière quand aucune place n'a de contenu ; la croix si l'appelant a de quoi fermer l'écran (`o.fermer`). */
export function monterLeGabarit<N extends keyof Gabarits>(...montage: Montage<N>): EcranMonte;
export function monterLeGabarit(...montage: Montage<keyof Gabarits>): string {
  if (montage[0] === 'hameau') return hameauDuKit(montage[1], montage[2]);
  if (montage[0] === 'voyage') return voyageDuKit(montage[1], montage[2]);
  if (montage[0] === 'comptoir') return tableauDuComptoir(montage[1], montage[2]);
  if (montage[0] === 'enTeteDuComptoir') return enTeteDuComptoir(montage[1], montage[2]);
  if (montage[0] === 'enTeteDuGroupe') return enTeteDuGroupe(montage[1]);
  if (montage[0] === 'visite') return barreDeLaVisite(montage[1]);
  if (montage[0] === 'annonce') return annonce(montage[1], montage[2]);
  if (montage[0] === 'signalement') return signalement(montage[1], montage[2]);
  if (montage[0] === 'enRoute') return enRoute(montage[1], montage[2]);
  if (montage[0] === 'grandeScene') return grandeScene(montage[1], montage[2]);
  if (montage[0] === 'origines') return origines(montage[1], montage[2]);
  if (montage[0] === 'personnages') return personnages(montage[1], montage[2]);
  if (montage[0] === 'composition') return composition(montage[1], montage[2]);
  if (montage[0] === 'fondationDeScene') return fondationDeScene(montage[1], montage[2]);
  if (montage[0] === 'creationDeScene') return creationDeScene(montage[1], montage[2]);
  if (montage[0] === 'compagnieDeScene') return compagnieDeScene(montage[1], montage[2]);
  if (montage[0] === 'departDeScene') return departDeScene(montage[1], montage[2]);
  if (montage[0] === 'captifsDeScene') return captifsDeScene(montage[1], montage[2]);
  if (montage[0] === 'reserveDeScene') return reserveDeScene(montage[1], montage[2]);
  if (montage[0] === 'recrutementDeScene') return recrutementDeScene(montage[1], montage[2]);
  if (montage[0] === 'semaineDeScene') return semaineDeScene(montage[1], montage[2]);
  if (montage[0] === 'bilanDeScene') return bilanDeScene(montage[1], montage[2]);
  if (montage[0] === 'guideDevantLaPage') return guideDevantLaPage(montage[1]);
  if (montage[0] === 'niveauDeScene') return niveauDeScene(montage[1], montage[2]);
  if (montage[0] === 'momentDeScene') return momentDeScene(montage[1], montage[2]);
  if (montage[0] === 'comptoirDeScene') return comptoirDeScene(montage[1], montage[2]);
  if (montage[0] === 'ficheDeScene') return ficheDeScene(montage[1], montage[2]);
  if (montage[0] === 'recitDeScene') return recitDeScene(montage[1], montage[2]);
  if (montage[0] === 'fenetreDeScene') return fenetreDeScene(montage[1], montage[2]);
  if (montage[0] === 'citeDeScene') return citeDeScene(montage[1], montage[2]);
  if (montage[0] === 'lieuxDeLaCite') return lieuxDeLaCite(montage[1], montage[2]);
  if (montage[0] === 'solDeLaCite') return solDeLaCite(montage[1]);
  if (montage[0] === 'fondDeScene') return fondDeScene();
  if (montage[0] === 'menuDeScene') return menuDeScene(montage[1], montage[2]);
  if (montage[0] === 'optionsDeScene') return optionsDeScene(montage[1], montage[2]);
  if (montage[0] === 'rencontreDeScene') return rencontreDeScene(montage[1], montage[2]);
  if (montage[0] === 'personnageDeScene') return personnageDeScene(montage[1], montage[2]);
  const [nom, zones, d, o = {}] = montage;
  return (o.dessus ?? '') + parZones(nom, zones, d, o);
}

/** L'écran du gabarit `nom`, sur les zones que l'hôte lui donne. */
function parZones(nom: keyof typeof GABARITS_PAR_ZONES, lues: Partial<Zones>, d: DessinsDeLHote, o: Options): string {
  const g: Gabarit = GABARITS_PAR_ZONES[nom];
  if (nom === 'lieu') return lieu(lues, d, o.selection, o);
  if (nom === 'combat') return tourDeCombat(lues, d, o);
  if (nom === 'fenetreDeCombat') return fenetreDeCombat(lues, d, o);
  if (nom === 'fiche') return dossier(lues, d, o) || ficheDuHeros(lues, d, o);
  if (nom === 'parcours') return parcoursParEtapes(lues, CREATION, d, o);
  if (nom === 'compendium') return compendiumDuKit(lues, d, o);
  if (nom === 'carnet') return carnet(lues, d, o);
  if (nom === 'sauvegardes') return sauvegardes(lues, d, o.avis);
  if (nom === 'salon') return salon(lues, d, o.enSaisie, o.aideDeLHote);
  if (nom === 'chapitre') return chapitre(lues, d, o);
  if (nom === 'exploration') return exploration(lues, d, o);
  if (nom === 'soins') return soins(lues, d, o);
  if (nom === 'commerce') return commerce(lues, d, o);
  if (nom === 'echoppe') return echoppe(lues, d, o);
  if (nom === 'lieuOuvert') return lieuOuvert(lues, d, o);
  if (nom === 'preparatifs') return preparatifs(lues, d, o);
  if (nom === 'decision') return decisionEnScene(lues, d, o);
  if (nom === 'panneaux') return panneaux(lues, d, o);
  if (nom === 'etape') return o.etape ? etapeDuComptoir(lues, d, o.etape, o.disposition) : '';
  if (nom === 'escale') return escale(lues, d, o);
  if (nom === 'trajet') return trajet(lues, d, o);
  if (nom === 'carteDuMonde') return carteDuMonde(lues, d, o);
  if (nom === 'nuit') return nuit(lues, d, o);
  if (nom === 'bord') return bord(lues, d, o);
  if (nom === 'bataille') return bataille(lues, d, o);
  if (nom === 'accueil') return ecranTitre(lues, d);
  if (nom === 'menu') return menuDeLaPartie(lues, d, o);
  if (nom === 'options') return ecranDesOptions(lues, d, o);
  if (nom === 'faction') return factionAChoisir(lues, d, o);
  if (nom === 'table') return tableEnLigne(lues, d, o);
  if (nom === 'gestion') return compagnieAComposer(lues, d, o);
  const zone = (z: Zone): readonly Element[] => lues[z] ?? [];
  const t = g.titre;
  const titre = t ? zone(t.zone).filter((e): e is Entite => e.type === 'entite') : [];
  const aPlaces = g.cadres.some((c) => 'places' in c && Object.values(c.places).some((p) => elementsDeLaPlace(p, lues).length));
  const gestes = g.geste ? zone(g.geste).filter((e): e is Bouton => e.type === 'bouton') : [];
  const sousLaBanniere = t?.au === 'issue' && !aPlaces;
  const fin = gestes.map((b) => gesteDeFin(b, sousLaBanniere, d)).join('');
  const titres = t ? titre.map((e) => (t.au === 'issue'
    ? issueAuxPlaces(esc(e.nom), { suite: lignesDe(e).join(separateur()), geste: sousLaBanniere ? fin : '' })
    : cartoucheAuTitre(cartoucheDuTitre(e, t.icone, d)))) : [];
  const cadres = g.cadres.flatMap((c) => {
    if ('places' in c) {
      return aPlaces ? [fenetreDuBas(esc(c.ruban), Object.fromEntries(Object.entries(c.places).map(([p, x]) => [p, placeDuGabarit(x, elementsDeLaPlace(x, lues), d)])), [])] : [];
    }
    if (nom === 'edition' && o.plan) {
      const poser = (contenu: string, axes: string, classe: string) =>
        `<div class="place-cadre ${classe}" ${place(RECTS[c.role])} data-extension="${axes}">${contenu}</div>`;
      switch (c.role) {
        case 'barre-d-outils':
          return [poser(cadre(barreDEdition(lues, d), { classe: 'pan edition-barre-d-outils', fond: c.fond }), 'x', '')];
        case 'volets': return [poser(voletsDEdition(lues, d, o.plan.routes, o.plan.volet), 'y', 'colonne-edition')];
        case 'inspecteur':
          return [poser(cadre(inspecteurDEdition(lues, d, o.plan.routes), { classe: 'pan edition-inspecteur', fond: 'parchemin', ruban: c.ruban }), 'y', '')];
        case 'plan': return [poser(commandesDuPlan(lues, d, o.plan), 'xy', 'edition-plan')];
        case 'pied': return [poser(piedDuPlan(lues, d, o.plan), 'x', 'bois pied-du-plan')];
      }
    }
    const corps = c.zones.map((z) => dessinerLaZone(zone(z), d)).join('');
    return corps ? [cadreA(RECTS[c.role], c.rangee ? `<div class="gestes">${corps}</div>` : defile(corps, { liste: true }), { ruban: esc(c.ruban), ...(nom === 'edition' ? { classe: `edition-${c.role}` } : {}), ...(c.fond ? { fond: c.fond } : {}) })] : [];
  });
  return ecran({
    nom: titre.map((e) => e.nom).join(' '),
    cadres: [...titres, ...cadres, ...(sousLaBanniere ? [] : [fin])].join(''),
    ...(o.decor ? { decor: o.decor } : {}),
    ...(g.classe ? { classe: g.classe } : {}),
    ...(o.fermer ? { fermer: d.icone('interface/fermer') } : {}),
  });
}
