/** La vue d'une partie et la suite d'un appel, telles que Godot les lit. */
import {
  type CaseAtteignable,
  PROJECTION_SANS_BORNE,
  type Projection,
  casesAtteignables,
  casesDesCiblesDe,
  champDuClic,
  marquesEnVue,
  occupantsEnVue,
  projeter,
} from '../../../src/hote/projection';
import { type CorpsDuCombat, corpsDe } from './corps';
import type { ZonesDeLEcran } from '../../../src/hote/ecran/zones';
import {
  type CLIC_DU_CHAMP,
  type Effet,
  type LigneDuJournal,
  type LumiereDeLaScene,
  type MarqueDEtat,
  type MusiqueDeLaPartie,
  type PlateauDeLaScene,
  type Programme,
  type ZoneQuiDure,
  casesDuGroupe,
  cleDeLaVision,
  lumiereDeLaScene,
  meteoDuLieu,
  musiqueDeLaPartie,
  plateauDeLaScene,
  regardDuJeu,
  zonesQuiDurentEnVue,
} from '../../../src/noyau';
import { type ZonesDeLaSuite, zonesDeLEcran } from '../../../src/hote/ecran/ensemble';
import type { PlayerText } from '../../../src/i18n/playerText';
import { libelleDeLaSource, texteDeLaMarque } from '../../../src/hote/journal';
import { type Apercu, resume } from '../../../src/hote/elements';
import { nu } from '../../../src/hote/ficheDePnj';
import type { EtatDuPont, Tenue } from './etat';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { selectionDe } from './decors';

/**
 * @contrat Vue
 * La vue : ce que rend `vue`, et la `vue` de chaque `Suite`.
 */
export interface VueDuPont {
  /**
   * la projection commune aux hôtes (`projeter`, `src/hote/projection.ts`), sans borne : Godot reçoit chaque liste
   * entière. Ses champs sont des données, jamais du texte mis en forme. Elle porte notamment `fenetre`
   * (`fenetreDuJeu` : la clé de la fenêtre qui tient la main, son propriétaire, ses gestes, `fermes` (chaque geste que
   * son flux de jet ferme maintenant, par sa clé, avec sa raison typée, `fermeturesDeLaFenetre`), l'id de
   * la rangée que ses gestes désignent), `jets` (`jetsEnVue`), et `combat`, avec `barre` (`etatDeLaBarre` :
   * `{ forme, raison }`), `offres` (`offresDeLActif`), `cibles` (`validTargets`), `apercu` (`battle.preview` :
   * `{ genre, cible, case, chemin, cout, couvert }`, `chemin` : chaque case que couvre en route le corps qui se déplace)
   * et `voisins` (les combattants en vue, chacun avec ses États `{ id, valeur }`) ; hors
   * combat, `gestes` (`gestesDExploration`, avec ou sans scène) et, sur une scène, `exploration`, avec `groupe` (la case
   * du groupe) et `etage` (sa couche, `null` sur une scène d'une seule couche), `heros` (chaque héros projeté comme un
   * combattant, à la case et la couche du groupe) et `entites` (celles que le groupe connaît, `entiteConnue`, hors des
   * coques qui se montrent par le monde, `seMontreParLeMonde`). Une position projetée (`pos` d'un combattant ou d'une entité, `case` de l'aperçu) est
   * `[x, y, z]`, la case et sa couche ; le plateau pose chacun, sa surbrillance comprise, sur le sol de sa couche
   * (`hauteurs`).
   */
  projection: Projection;
  /** les corps de ses combattants (`corpsDe`, `pont.ts`) : section « Corps d'un combattant ». */
  corps: CorpsDuCombat;
  /**
   * nomme la forme de la fenêtre qui tient la main (`FenetreADessiner.disposition`, `src/hote/gestes.ts`) : sa clé, ou
   * `<clé>/<jet>` pour l'étape d'un jet (`cascade/attaque` pour la fenêtre d'attaque) ; `null` sans fenêtre. L'hôte
   * n'écrit aucune clé de fenêtre : il cherche la scène qu'elle nomme.
   */
  disposition: string | null;
  /**
   * l'écran en éléments (`src/hote/elements.ts`), une liste par zone, dans l'ordre où la zone les montre
   * (`zonesDeLEcran`, `src/hote/ecran/ensemble.ts`), chacune sous sa clé de `ZonesDeLEcran`.
   */
  zones: ZonesDeLEcran;
  /**
   * liste les cases que le champ peint au tour de l'actif (`casesAtteignables`, `porteesDuTour`), celles où se pose sa
   * zone en pose (`casesDeLaPose`), et rien hors de ce tour.
   */
  cases: CaseAtteignable[];
  /**
   * le plateau de la scène (`plateauDeLaScene`, `src/noyau/monde/aretes.ts`) ; `null` sans scène. Sa `cleDuMonde`
   * inclut aussi la révision d'un index de décors dans le pont vivant. Un repli local garde la même clé.
   */
  plateau: PlateauDeLaScene | null;
  /**
   * la lumière de la scène (`lumiereDeLaScene`, `src/noyau/lumiereDeLaScene.ts`) : section « Lumière » ; `null` sans
   * scène.
   */
  lumiere: LumiereDeLaScene | null;
  /**
   * la musique que la partie joue (`musiqueDeLaPartie`, `src/noyau/musiqueDeLaPartie.ts`) : section « Musique » ;
   * `null` au silence.
   */
  musique: MusiqueDeLaPartie | null;
  /**
   * les zones qui durent sur le plateau (`zonesQuiDurentEnVue`, `src/noyau/effetsDeLAppel.ts`), chacune dessinée tant
   * qu'elle dure et nommée par sa `cle` d'une vue à l'autre (#3834) ;
   * chacune réduite à ses cases que le groupe voit (`caseDeZoneEnVue`), absente sans aucune (#3950) ;
   * une zone qui coupe la vue se montre entière dès que le groupe en voit le bord.
   */
  zonesQuiDurent: ZoneQuiDure[];
  /**
   * par id d'un combattant dessiné, ses marques durables (`marquesEnVue`, `src/hote/projection.ts`), dans leur ordre,
   * chacune servie avec son texte (`MarqueServie`) : son entité, la teinte, le visuel et le son en boucle de chacune
   * (#3834, #5876).
   */
  marques: Record<string, MarqueServie[]>;
  /**
   * nomme le verbe du clic du champ (`CLIC_DU_CHAMP`, `src/noyau/actionsDuNoyau.ts` ; la barre de l'actif ouverte, ou
   * en exploration sans fenêtre), qui prend la case cliquée, `{ x, y }` au rez, `{ x, y, z }` à la couche `z` (`Pt`),
   * puis, en combat, le combattant qui s'y tient : `{ type: champ, args: [case, occupant] }`, ou `[case]` sur une case
   * libre et hors combat, où il mène le groupe à la case ; `null` quand la barre de l'actif n'est ni ouverte ni tenue par
   * sa zone en pose, ou qu'une fenêtre tient la main hors combat : le champ ne se clique pas.
   */
  champ: typeof CLIC_DU_CHAMP | null;
  /**
   * donne, par case et couche `"x,y,z"`, l'id de l'occupant. En combat, le clic du champ désigne tout combattant
   * posé, hors de combat exclus, hors de vue compris. Pendant la désignation d'une personne par Colérique
   * (`personneChoisie`), seuls les occupants en vue figurent ici. En exploration, la case porte le PNJ connu qui a
   * une fiche : le clic droit ouvre son statbloc, le clic du champ désigne la case.
   */
  occupants: Record<string, string>;
  /**
   * donne, par id, la case `[x, y, z]` de chaque cible du combat :
   * celles de `combat.cibles` et celle de l'aperçu (`combat.apercu.cible`).
   * En vue ou non, lue à `battle.combatants`. Pendant `personneChoisie`, l'aperçu d'une cible hors de vue
   * ne se projette pas. Vide hors combat.
   */
  casesDesCibles: Record<string, [number, number, number]>;
  /**
   * la clé de la vision du groupe (`cleDeLaVision`, `src/noyau/visionDuGroupe.ts`).
   * `null` sans scène.
   * À son changement, Godot rappelle `vision`.
   */
  vision: string | null;
}

/**
 * @contrat Suite
 * Ce que la partie a produit depuis la `Suite` précédente, dont le plateau anime le journal.
 * Tout résultat que la partie rend au pont et qui porte un événement ou une ligne entre à sa file ; chaque `Suite`
 * relève d'abord la partie (ce que le réseau a écrit hors appel), puis prend la file entière : rien ne sort deux fois.
 * Limites :
 * - ce qu'un appel en erreur avait produit sort à la `Suite` suivante, lu sur l'état de cette `Suite` : ses effets
 *   s'y placent, son point de reprise s'y juge (`pointDeRepriseAGarder`), un héros neuf demandé y ouvre la création
 *   par-dessus un panneau ouvert entre-temps et le son d'un geste refusé à un siège sort avec une `Suite` sans rapport ;
 * - un jeton programmé par un appel en erreur attend la `Suite` suivante ;
 * - une réponse `interne` levée pendant la construction d'une `Suite` perd ce que cette `Suite` devait porter, jetons
 *   numérotés compris, restes de la file compris ; un reste dont le rendu lève fait donc répondre `interne` à l'appel
 *   suivant qui rend une `Suite`, une fois : la file est vide après lui.
 */
export interface Suite {
  /** la vue d'après (section « Vue »). */
  vue: VueDuPont;
  /**
   * Les jetons que la partie a programmés, chacun numéroté dans l'ordre d'arrivée (`tenueDesJetons`,
   * `src/hote/partie.ts`). `apresDeplacement` donne les identifiants des combattants dont le déplacement visible
   * de cet appel précède le `delai` en millisecondes. Dans une suite qui réunit plusieurs appels, seul le dernier
   * déplacement visible de chaque combattant est attendu par son appel. L'hôte qui présente ces déplacements
   * attend la fin ou l'abandon des parcours qu'il a démarrés. Il arme ensuite le minuteur et appelle
   * `reprendre { jeton: id }` une fois. Sans déplacement présenté, le délai court dès la pose de la suite. En coop,
   * seule la partie de l'hôte programme la suite du tour.
   */
  programmes: Programme[];
  /**
   * les lignes que la partie a écrites, `{ de: 'journal', entree, heure }` ou `{ de: 'combat', evenement, heure }`
   * (`LigneDuJournal`, `src/noyau/partie.ts`, `heure` le temps de jeu où elle s'écrit). Une entrée (`EntreeDuJournal`,
   * `src/engine/journal.ts`, l'`entree` d'un `evenement` comprise) est une donnée, que le pont rédige pour la zone
   * (`redigerLEntree`, `src/hote/journal.ts`).
   */
  journal: LigneDuJournal[];
  /**
   * ce que la `Suite` ajoute à l'écran (`ZonesDeLaSuite`) : sous `journal.lignes`, les lignes du journal en éléments
   * (`lignesDuJournal`, `src/hote/ecran/ensemble.ts`), chacune son id (`journal/<n>`, numérotée à la suite de la partie, le début
   * d'un round sous `journal/round/<n>`) ; une ligne par événement, les sous-lignes d'un événement à son `detail`,
   * montré au survol ; son ton dit ce qu'il pèse (le début d'un round en `alerte`, un Critique ou une mort en `echec`
   * sur un héros, en `reussite` sur un adversaire) ; un événement sans texte n'en écrit aucune. Chaque jour de jeu s'ouvre sur sa date
   * (`journal/jour/<jour>`, en `alerte` : « Festag · 30 Jahrdrung 2512 CI »), avant la première ligne écrite ce
   * jour-là, le premier jour de la partie compris. Les avis de l'hôte sur la partie suivent ces lignes, sans date :
   * une sauvegarde élaguée au chargement, la session du salon (siège fermé, lien perdu, fin par le relais ou par l'hôte),
   * chacun une ligne `avis/<n>` en ton neutre, `n` unique sur la vie du pont. Godot les ajoute à la zone de même source.
   */
  zones: ZonesDeLaSuite;
  /**
   * ce que la partie donne à voir et à entendre, dans l'ordre où elle l'a joué (`effetsDeLAppel`,
   * `src/noyau/effetsDeLAppel.ts` : section « Effets »).
   */
  effets: EffetServi[];
}

/**
 * Un effet tel que le pont le sert : un `geste` y porte le nom de son entité (`libelle`), que le pont compose depuis la
 * donnée (`libelleDeLaSource`), le texte de son cartouche.
 * @contrat Effets
 */
export type EffetServi =
  /** tout effet autre qu'un geste, tel que le noyau le rend */
  | Exclude<Effet, { quoi: 'geste' }>
  /** un geste, avec le nom de son entité (`libelle`) */
  | (Extract<Effet, { quoi: 'geste' }> & { libelle: PlayerText });

/**
 * Une marque durable telle que le pont la sert : la marque (`MarqueDEtat`) et son `texte`, que le pont compose depuis la
 * donnée de son entité (`texteDeLaMarque`).
 * @contrat Effets
 */
export interface MarqueServie extends MarqueDEtat {
  /** le nom de son entité, suivi de sa valeur au-delà d'un ; d'une perte, la perte et sa cause (« Tour perdu (Stupide) »). */
  texte: PlayerText;
}

/** La marque `m` telle que le pont la sert (`MarqueServie`). */
export const servirLaMarque = (m: MarqueDEtat): MarqueServie => ({ ...m, texte: texteDeLaMarque(m) });

/** Le remplaçant de la réponse en JSON : un élément à `detail` nul qui porte un aperçu reçoit pour détail, que Godot montre
 *  au survol (`projet/scripts/bulle.gd`), le résumé du texte nu de son aperçu (`nu`, `resume`), sa seule source. */
export const bulleDeLApercu = (_cle: string, v: unknown): unknown => {
  if (!v || typeof v !== 'object' || !('apercu' in v) || !('detail' in v) || v.detail) return v;
  const detail = resume(nu((v.apercu as Apercu | undefined)?.texte ?? ''));
  return detail ? { ...v, detail } : v;
};

/** L'effet `e` tel que le pont le sert (`EffetServi`). */
export const servir = (e: Effet): EffetServi => (e.quoi === 'geste' ? { ...e, libelle: libelleDeLaSource({ entite: e.entite }) } : e);

export const vueDe = (pont: EtatDuPont, o: Tenue): VueDuPont => {
  const etat = o.partie.etat();
  const projection = projeter(etat, o.pas, o.lignes, PROJECTION_SANS_BORNE);
  const combat = projection.combat;
  const fenetre = fenetreADessiner(etat);
  const regard = regardDuJeu(o.regard, !!etat.battle);
  const selection = etat.scene ? selectionDe(pont, etat.scene, etat.catalogue) : null;
  const plateau = etat.scene ? plateauDeLaScene(etat.scene, meteoDuLieu(etat), casesDuGroupe(etat), regard, etat.catalogue) : null;
  const index = selection?.index;
  const cleDesDecors = pont.secoursDesDecors && index && Object.keys(index.modeles.decors).length
    ? index.revision.toString(36) : null;
  return {
    projection,
    corps: corpsDe(pont, projection, etat, selection),
    disposition: fenetre?.disposition ?? null,
    zones: zonesDeLEcran(etat, projection, fenetre, o.panneau, o.roster, pont.contenu.campagnes),
    cases: casesAtteignables(etat),
    plateau: plateau && cleDesDecors ? { ...plateau, cleDuMonde: `${plateau.cleDuMonde}/${cleDesDecors}` } : plateau,
    lumiere: etat.scene ? lumiereDeLaScene({ ...etat, scene: etat.scene }, regard, etat.catalogue) : null,
    musique: musiqueDeLaPartie(etat),
    zonesQuiDurent: zonesQuiDurentEnVue(etat),
    marques: Object.fromEntries(Object.entries(marquesEnVue(etat, combat?.voisins.liste ?? projection.exploration?.heros ?? [], etat.catalogue)).map(([id, marques]) => [id, marques.map(servirLaMarque)])),
    champ: champDuClic(etat, projection),
    occupants: occupantsEnVue(etat, projection),
    casesDesCibles: casesDesCiblesDe(etat, combat),
    vision: etat.scene ? cleDeLaVision({ ...etat, scene: etat.scene }) : null,
  };
};
