/**
 * L'ÉCRAN D'UN HÔTE QUI DESSINE LA PARTIE (#2928, #3328), commun aux hôtes qui la montrent au joueur : chaque zone de
 * l'écran et ses éléments (`elements.ts`). La fenêtre qui tient la main (son titre, son étape, son corps : qui agit
 * contre qui, ses jets, le DR net, l'issue ; ses réglages, les options du coup, puis ses gestes), le panneau du
 * combat (le round et le tour, l'ordre du tour, l'actif, ce que la barre et l'aperçu disent, la fin du combat, la barre des offres) et
 * le journal ; en exploration, les gestes du groupe ; chaque héros du groupe en carte, qui ouvre sa fiche ; le panneau que
 * l'hôte tient ouvert : la fiche d'un combattant, en statbloc, ou la création d'un héros (`creation.ts`).
 * À l'écran, ce qui se lit d'un coup d'œil ; le reste au détail d'un élément, montré à la demande.
 * Chaque texte vient du catalogue (`t()`) et des lecteurs du noyau ; l'hôte n'écrit aucun libellé, et le joueur ne lit
 * aucun id.
 */
import {
  ACTIONS,
  fragmentDeRecuperation,
  formatDice,
  CADRE,
  carnetEnVue,
  LARGEUR_DU_SYMBOLE,
  DECOR_DU_PLAN_VIDE,
  EMPRISE_ENTIERE,
  testSkillLabel,
  DESSINS_DES_PARTS,
  findSpellById,
  formatSpellDuration,
  formatSpellRange,
  formatSpellTarget,
  emplacementsRapides,
  etatDeLaBarre,
  batailleEnVue,
  intentionDeRenvoi,
  partieEnCours,
  refusDeRenvoyer,
  fenetreDuJeu,
  bandeCourante,
  cleDuGeste,
  dayIndex,
  formatJourImperial,
  jourImperial,
  libelleDeDistance,
  clockLabel,
  VERBE_DE_CHOIX,
  type AxeDuChoix,
  type FenetreAChoix,
  conditionLabel,
  libelleDuTestAnnonce,
  difficultyText,
  documentEnVue,
  accueilDeLArrivee,
  lieuEnVue,
  avecLeMontant,
  formatMoney,
  semainesDuConseil,
  catalogueDu,
  RYTHME_DES_ACTIVITES,
  type Catalogue,
  pursuitOf,
  taverneEnVue,
  fromBrass,
  libelleDuStatut,
  faitsDeLEtape,
  tonDuFait,
  fenetreDAttaque,
  fenetreDIncantation,
  fenetreDeDefense,
  fenetreDuSoin,
  enTeteDuPorteur,
  dossierDuBien,
  possessionsEnVue,
  ficheDuPorteur,
  weaponStatParts,
  gestesDeLObjet,
  libelleDuDepot,
  porteurParId,
  membreParId,
  placeDuHeros,
  autresCarrieres,
  buildAdvancementView,
  offresDeSort,
  niveauSuivant,
  offresDeCarac,
  offresDeCompetence,
  offresDeTalent,
  refKey,
  locationLabel,
  refLabel,
  libelleDeSequelle,
  traumaFicheById,
  penaliteDIvresse,
  codexLookupById,
  TITRE_DE_LA_NUIT,
  toneOf,
  nomEnVue,
  porteurEnVue,
  refusDuSiege,
  type CombatEvent,
  type FaitApplique,
  type Equipe,
  type Money,
  type EntreeDeLaFiche,
  type IconId,
  type IdDeCouche,
  type LieuDuPlan,
  type LieuMisEnPage,
  type PlanDeLaCarte,
  type PlanMisEnPage,
  type FicheDuPorteur,
  type ChampDeReserve,
  type Combatant,
  modeleDe,
  type GesteAChoix,
  type GesteDuNoyau,
  type GesteFermable,
  type FenetreDAttaque,
  type FenetreDIncantation,
  type IssueDuLancer,
  type EntreeDuCoup,
  type EntreeDuJournal,
  type Jeu,
  type JetEnVue,
  type LigneDeJet,
  type LigneDuJournal,
  type LigneDeDR,
  type LigneDeSource,
  type ModLine,
  type TrajetEnVue,
  montantAffiche,
  type DayPhaseId,
  cibleDuCodex,
  ordreDuRoundSuivant,
  aAgiCeRound,
  humanizeLevee,
  humanizeRefus,
  opRow,
  type Renvoyable,
  libelleDeLUnite,
} from '../noyau/index';
import { NOM_DE_VERBE } from './verbes.generated';
import { avecSigne } from '../lib/avecSigne';
import { elision, estUneCle, listeEt, pluriel, t, type MsgKey } from '../i18n';
import { garanti } from '../lib/garanti';
import {
  combattantDeLEcran,
  etiquetteAuNiveau,
  factionDuTenant,
  LARGEUR_DU_PION,
  marqueAuNiveau,
  ordreEnVue,
  piedsDesPions,
  pointDuLieuDuPlan,
  teintesDesFactions,
  type Projection,
} from './projection';
import { type FenetreADessiner } from './gestes';
import { RESERVES, libelleDeLObjetPossede, libelleDuStupefiant, redigerLEntree, redigerSansRattache, texteDeDuree, tonDeLEntree } from './journal';
import { domainesDeLaPartie, type DomaineEnVue } from './domaines';
import { redigerLeDocument } from './document';
import { escale } from './escale';
import { interpolerLEnjeu, texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { bord } from './bord';
import { textesDuChapitre } from './chapitre';
import { recitDeLaFenetre } from './recit';
import { zonesDeLaCreation, type ZonesDeLaCreation } from './creation';
import type { ContenuDUnJeu } from './contenu';
import { zonesDeLaPartie, type ZonesDeLaPartie } from './groupe';
import type { RosterMontre } from './roster';
import {
  avecCout,
  choix,
  CHOIX_EN_BOUTONS,
  elementsDesGestes,
  jauge,
  ligne,
  puce,
  resume,
  type Bouton,
  type Choix,
  type Element,
  type Entite,
  type FicheOuverte,
  type Formulaire,
  type Icone,
  type Jet,
  boutonDeGeste,
  type Jeu as JeuDeLHote,
  type Ligne,
  type PanneauDeLHote,
  type Paysage,
  type Plan,
  type PionDuPlan,
  type PointDuPlan,
  type Puce,
  type Saisie,
  type Ton,
  type Touche,
  TOUCHES_RAPIDES,
  attenteDuChoix,
} from './elements';
import { fermetureDuCompendium, zonesDeConsultation, type ZonesDuCompendium } from './compendium';

/**
 * @contrat Vue
 * Chaque zone de l'écran et ses éléments, dans l'ordre où elle les montre, la création comprise (`ZonesDeLaCreation`).
 *
 * Une zone vide n'a rien à montrer : hors combat, les zones `combat.*` ; en combat, `exploration.gestes` ; sans
 * fenêtre, les zones `fenetre.*` ; sans conversation, ou sous une fenêtre, les zones `dialogue.*` ; sans fiche, les
 * zones `fiche.*` ; sans création, les zones `creation.*` ; sans possession choisie, `fiche.objet`. Le Compendium que
 * l'hôte tient en panneau (`PanneauDeLHote`) ajoute ses zones (`ZonesDuCompendium`, sans atelier :
 * `zonesDeConsultation`) et `compendium.gestes` ; sans lui, elles sont absentes.
 *
 * Chaque élément porte son `type` (sa forme de donnée, jamais une fenêtre), son `id`, stable dans sa zone, son `ton`
 * quand il dit un texte (`neutre`, `reussite`, `echec`, `alerte` : une variation du thème de l'hôte) et ses textes,
 * déjà dits en mots du joueur : Godot n'écrit aucun libellé. À l'écran, ce qui se lit d'un coup d'œil ; le `detail`
 * d'un jet ou d'une puce (la composition d'une cible, ce qu'une posture change) et le `refus` d'un geste se disent au
 * survol, dans la bulle du thème.
 *
 * Les gestes sont des éléments : un `bouton` porte l'intention qu'il joue (`jeu` : `{ type, args }`, le verbe et ses
 * arguments, le flux et l'id désigné posés, celui qu'une offre déclare compris, `{ suite }`, les verbes d'un geste
 * d'exploration, `{ fiche }` ou `{ creation }`, l'entrée de la méthode du même nom), `presse`, `focus` (le geste que la
 * fenêtre joue à l'Entrée : le geste `attendu` de son drive s'il prend le focus, une rangée de choix n'en prenant
 * pas, à défaut le premier bouton) et `refus` (pourquoi il ne se joue pas, dit sous lui ; le geste désactivé) ; un
 * `choix` ou une `liste` porte son `refus` et chacune de ses valeurs en bouton, refusée avec lui ; un `formulaire`
 * porte son verbe, son `refus` et ses saisies dans l'ordre de ses paramètres (`fixe`, posée par la fenêtre,
 * `saisieChoix`, `saisieNombre` et ses bornes, `saisieTexte`,
 * `saisieMultiligne` (un texte sur plusieurs lignes), `saisieJson`, `saisieObjet` et ses champs), dont Godot lit les
 * valeurs à l'instant où il se joue ; une saisie optionnelle laissée vide clôt les arguments, une saisie requise
 * laissée vide part `null`. Seuls les gestes `ouvert` de la fenêtre (`fenetreADessiner`, `src/hote/gestes.ts`) se
 * dessinent. Un geste du noyau (bouton, valeur d'un choix, formulaire) que la route de son verbe refuse au siège local
 * porte d'abord ce refus, celui que son clic dit (`refusDuSiege`), et un choix dont le siège refuse toutes les valeurs
 * le porte aussi.
 */
export interface ZonesDeLEcran extends ZonesDeLaCreation, ZonesDeLaPartie, Partial<ZonesDuCompendium> {
  /** le titre de la fenêtre qui tient la main. */
  'fenetre.titre': Ligne[];
  /** l'étape de séquence quand elle n'est pas le titre, et le nom de qui tient la main quand aucun jet du corps ne
   *  porte son combattant (`Jet.combattant`). */
  'fenetre.etape': Ligne[];
  /**
   * qui agit contre qui, les jets à lancer ou tombés, le DR net, l'issue ou l'attente ; le texte du document remis
   * (`documentEnVue`, surface du noyau), dont `fenetre.titre` porte le titre ; le Coup Critique qu'une étape révèle :
   * sa localisation, les Blessures perdues et chaque État infligé en puces, au ton du camp de la victime, puis chacun
   * de ses effets, son explication au détail.
   */
  'fenetre.corps': Element[];
  /**
   * les réglages du jet et les gestes qu'une fenêtre lue règle : les options du coup ; un axe de choix dont le corps
   * porte déjà les boutons ne s'y redit pas, `choixPortes`, `src/hote/ecran.ts`.
   */
  'fenetre.reglages': (Bouton | Choix | Formulaire)[];
  /** les pas de sa séquence. */
  'fenetre.gestes': (Bouton | Choix | Formulaire)[];
  /** le round et le tour. */
  'combat.tour': Ligne[];
  /**
   * l'ordre du tour en vue, de haut en bas : la tête de l'ordre du round suivant (`ordreDuRoundSuivant`), un rang
   * `suite/<id>` pour chacun de ses `TETE_DU_ROUND_SUIVANT` premiers à jouer en vue, le premier au plus bas ; la ligne
   * `round`, le round qui commence ; puis l'actif et ceux qui restent à jouer ce round, un rang `ordre/<id>` chacun,
   * l'actif en bas.
   * sous la relance d'Initiative à chaque round, ni rang `suite/<id>` ni ligne `round` : l'ordre n'est pas tiré.
   * chaque rang : le portrait, les Blessures en jauge, un ennemi en `echec` ; l'actif, en rang `ordre/`, en `alerte`.
   * chaque rang porte le bouton qui ouvre la fiche du combattant : `fiche/<id>` en rang `ordre/` (celui de la carte d'un
   * héros hors combat), `fiche/suite/<id>` en rang `suite/`.
   */
  'combat.ordre': (Entite | Ligne)[];
  /**
   * l'actif en entité : son portrait, ses Blessures en jauge quand `combat.rapides` est vide (sinon l'ordre du tour
   * les dit sous son portrait), son Avantage en puce, son Action en puce, en `reussite`
   * tant qu'elle reste à jouer, chacun de ses États en puce.
   * son Mouvement en entité `mouvement` : un jeton par case (`jeton/<n>`), en `reussite` tant qu'il reste, puis ce qui
   * reste sur le total en ligne `reste`.
   * aucune quand une fenêtre de jet tient la main : la fenêtre prend sa place.
   * aucune quand le combat est fini : la victoire ou la défaite se pose seule sur son voile.
   */
  'combat.actif': Entite[];
  /**
   * quand aucune fenêtre ne tient la main, la raison d'une barre fermée et la fin du tour qu'un premier geste a armée
   * en laissant l'Action intacte ; la fin du combat.
   */
  'combat.avis': Ligne[];
  /** ce que l'aperçu du premier clic coûte ou vise, que Godot montre au-dessus de sa case. */
  'combat.apercu': Ligne[];
  /**
   * chaque offre de l'actif qui déclare son geste (`gesteDeLOffre`) en bouton, l'armée pressée (`offreArmee`) et
   * désarmée par son bouton, rangée sous la part de l'économie du tour qu'elle prend, un choix qui la nomme une fois,
   * celles qui n'en prennent aucune sous le tour. Seuls l'Action (`economie/action`) et le tour (`economie/aucun`),
   * emplacements fixes, gardent leurs offres fermées, refusées avec leur raison ; toute autre part ne montre que ses
   * offres ouvertes, absente sans elles. Une offre par candidat, le sort, l'arme ou l'attaque de trait, est un choix à
   * elle sous sa part, de son nom court, en liste au-delà de sept candidats ouverts, chaque candidat ouvert un bouton qui le nomme et joue
   * le verbe de son offre, l'armé pressé ; absente sans candidat ouvert.
   * hors de la barre ouverte (un jet, le tour d'un adversaire), un combat en cours ne sert que la fin du tour sous le tour,
   * refusée de la raison de la barre (`combat.barre.raison`), son `jeu` une suite vide.
   */
  'combat.offres': Choix[];
  /**
   * les six emplacements rapides de l'actif d'un siège (`emplacementsRapides`), rang par rang en `rapide/<rang>`,
   * aucun hors de la barre ouverte : hors de son tour, sous une fenêtre qui tient la main.
   * une case pleine en bouton : le nom du sort ou de l'objet, le dessin de son action, le geste de son offre, pressé
   * quand elle est armée, refusé avec sa raison.
   * une case dont rien ne s'offre plus reste à son rang, refusée, son `jeu` une suite vide.
   * une case libre en ligne « Libre ».
   */
  'combat.rapides': (Bouton | Ligne)[];
  /**
   * chaque geste d'exploration en bouton qui le nomme, avec ou sans scène, sa suite de verbes en `jeu`, refusé avec sa raison,
   * dont l'offre de chaque entité à portée du groupe, « Gustav : Parler », dont celle du décor d'un objet posé au sol,
   * « Dague : Ramasser » (le meneur le reçoit), que le clic sur ce décor joue aussi ; aucun quand une fenêtre tient la
   * main ou pendant une conversation.
   */
  'exploration.gestes': Bouton[];
  /**
   * la conversation en cours, `Projection.conversation`, quand aucune fenêtre ne la suspend : le nom de son
   * interlocuteur.
   */
  'dialogue.orateur': Ligne[];
  /** la réplique du nœud. */
  'dialogue.replique': Ligne[];
  /**
   * chaque réponse visible en bouton qui la choisit : son Test annoncé, son libellé puis son coût, refusée avec sa
   * raison.
   */
  'dialogue.reponses': Bouton[];
  /**
   * en combat, le journal en pastille, son nom et son dessin :
   * elle ouvre la chronique entière ; hors combat, aucune.
   */
  'journal.titre': Entite[];
  /** hors combat, chaque héros du groupe en carte (`herosDuGroupe`) ; en combat, aucune : l'ordre du tour les porte.
   *  Chaque carte : sa carrière, ses Blessures, le bouton qui ouvre sa fiche,
   *  pressé quand elle est ouverte, qui la ferme alors, ses États, chacun pressé qui ouvre le Compendium sur lui (la
   *  puce d'un terme de la fiche, `fiche.porteur`), puis ce que la fenêtre dit de lui : le jet qu'il jette
   *  en route et les gestes qui le désignent, sa nuit à la halte ; avant le lancement, « Renvoyer », dont le `jeu` est
   *  l'intention du noyau qui le renvoie (`intentionDeRenvoi`), refusé avec sa raison (`refusDeRenvoyer`). */
  'groupe.heros': Entite[];
  /**
   * la fiche ouverte (`ficheDuPorteur`, surface du noyau), en statbloc : le combattant en entité : son espèce et sa
   * carrière, chacune en puce, ses Blessures en jauge, ses Points de Destin, de Chance, de Résilience et de
   * Détermination quand il en a, sa bourse s'il est un héros du groupe, chacun de ses États en puces, puis le bouton
   * « Compendium » (`renvoi`) de la créature du bestiaire qu'il désigne. Chaque terme de la fiche qui désigne une entrée
   * du Codex (une puce, ou le bouton « Compendium » d'une entité qui la nomme) a pour `jeu` `{ compendium: { geste:
   * 'suivre', categorie, id, instance? } }`, son nom montré en instance quand il diffère de celui de l'entrée, que
   * l'hôte ouvre au Compendium (`compendium { ouvrir, categorie, id, instance? }`) ; une puce sans entrée, `null`.
   */
  'fiche.porteur': Entite[];
  /** « Fermer ». */
  'fiche.gestes': Bouton[];
  /**
   * une puce par colonne du profil : le Mouvement, chaque Caractéristique par son abréviation, les Blessures
   * maximales ; son nom au détail ; chacune qui ouvre le Compendium sur sa règle.
   */
  'fiche.profil': Puce[];
  /**
   * chaque section non vide en entité, dans l'ordre du statbloc, son nom au bandeau ; chaque terme qui désigne une
   * entrée du Codex l'ouvre au Compendium (`fiche.porteur`) : Attaques, chaque arme en entité,
   * la valeur de son Test, ses Dégâts, son Allonge ou sa Portée, ses Atouts et Défauts, chacun en puce, et le bouton
   * « Compendium » (`renvoi`) de l'arme du catalogue ; Armure, les PA
   * de chaque localisation couverte ; Traits et Mutations, chacun sa description au détail ; Compétences, la valeur de
   * chaque Test, sa Caractéristique et ses Augmentations au détail ; Talents et son niveau, Sorts, Prières, chacun sa
   * description au détail ; Possessions, chaque possession en bouton qui la nomme, son nombre quand il y en a
   * plusieurs, les équipées d'abord (une arme : tenue dans le set actif) ; il la choisit, `{ fiche }` portant son
   * `objet`, la choisie pressée la laisse ; puis une puce par nature de ses mentions (`mention/<nature>`), la nature
   * au libellé, ses mentions et leur nombre en valeur ; Progression, d'un membre du groupe : ses PX en puce, puis
   * chaque groupe d'offres de sa vue d'avancement sous son titre en ligne (`groupe/<groupe>`), Caractéristiques,
   * Compétences, Talents, Niveau suivant, chaque offre en entité : ses points, son coût, puis le bouton qui joue son
   * achat, refusé avec sa raison.
   */
  'fiche.sections': Entite[];
  /** le livre et la page du profil dont le combattant est l'instance, en puce qui ouvre le Compendium sur ce livre
   *  (`terme`). */
  'fiche.source': Puce[];
  /**
   * la possession choisie en entité, au ton `reussite` quand elle est équipée : son nombre, son argent et son
   * contenant en puces, le bouton « Compendium » (`renvoi`) de l'objet du catalogue qu'elle instancie, puis chacun de
   * ses gestes, lus du noyau (`gestesDeLObjet`), en bouton ou en liste qui joue son verbe par `jouer`, refusé avec la
   * raison que le verbe applique, en combat celle de l'inventaire : la porter, pressé quand elle l'est ; la tenir en
   * main principale ou secondaire, pressé pour la main qui la tient, qu'il vide ; l'utiliser ; la ranger dans chaque
   * contenant où elle tient, ou l'en sortir ; la donner à chaque porteur à ses côtés ; la poser au sol, à la case du
   * groupe, avec le contenu de son contenant (`poserLObjet`) ; l'évaluer, la détecter.
   */
  'fiche.objet': Entite[];
  /** « Fermer », qui ferme le Compendium tenu en panneau (`{ compendium: null }`) et rouvre la fiche d'où il s'est
   *  ouvert. */
  'compendium.gestes'?: Bouton[];
  /** Le carnet d'enquête, sa pastille, ses affaires visibles et les documents des stades révélés. */
  'carnet.titre': Entite[];
  /** Les affaires connues avec leurs indices, rumeurs et boutons de lecture et d’épinglage. */
  'carnet.affaires': Entite[];
  /** Les documents liés aux stades révélés, chacun présent une fois même si plusieurs indices le citent. */
  'carnet.documents': Entite[];
}

type Combat = NonNullable<Projection['combat']>;

/** Les modificateurs de la cible et de DR, chacun une puce, puis chaque source d'Avantage ou de Désavantage que porte la
 *  cible, son libellé et son sens. CRB 024 l.50-54 */
const puces = (id: string, mods: readonly ModLine[] | undefined, modsDR?: readonly LigneDeDR[], sources?: readonly LigneDeSource[]): Puce[] => [
  ...(mods ?? []).map((m, i) => puce(`${id}/m${i}`, m.label, montantAffiche(m))),
  ...(modsDR ?? []).map((m, i) => puce(`${id}/mDR${i}`, m.label, montantAffiche(m))),
  ...(sources ?? []).map((s) => puce(`${id}/${s.cause}`, s.label, montantAffiche(s))),
];

type LigneDeTest = Extract<LigneDeJet, { genre: 'test' }>;

const difficulteDuJet = (c: LigneDeTest['composition']): string | null =>
  c?.difficulty ? difficultyText(c.difficulty, c.difficultyCombined) : null;

/** Le détail d'un jet : la composition de sa cible, puis `enPlus` ; `null` sans rien à dire. */
function detailDuJet(l: LigneDeTest, enPlus: readonly string[]): string | null {
  const { composition: c, cible } = l;
  if (cible === null || !c) return null;
  const difficulte = difficulteDuJet(c);
  const lignes = [
    ...(c.base === null ? [] : [t('ecran.jet.base', { base: c.base })]),
    ...(difficulte === null ? [] : [difficulte]),
    ...(c.difficultyParts ?? []).map((m) => t('ecran.jet.part', { libelle: m.label, valeur: avecSigne(m.value) })),
    ...(c.clamped ? [t(c.clamped < 0 ? 'ecran.jet.plafond' : 'ecran.jet.plancher', { cible, ecart: avecSigne(c.clamped) })] : []),
    ...enPlus,
  ];
  return lignes.length ? lignes.join('\n') : null;
}

/** Un jet dont seules les parties de `parties` sont dites. */
const jet = (id: string, parties: Partial<Omit<Jet, 'type' | 'id'>> & { libelle: string }): Jet => ({
  type: 'jet', id, ton: 'neutre', qui: null, combattant: null, cible: null, resultat: null, dr: null, verdict: null, modificateurs: [], detail: null, ...parties,
});

/** Qui jette (`id`, `null` : nul ne jette) : son nom en vue (`nomEnVue`) et son id, `null` hors de vue (`porteurEnVue`) ou
 *  sans corps à l'écran (`combattantDeLEcran`), tel le porteur du brouillon d'une création. #6048 */
const jeteur = (etat: Jeu, id: string | null): Pick<Jet, 'qui' | 'combattant'> =>
  id === null ? { qui: null, combattant: null } : { qui: nomEnVue(etat, id), combattant: porteurEnVue(etat, id) && combattantDeLEcran(etat, id) ? id : null };

const verdictDuTest = (reussi: boolean) => ({ verdict: t(reussi ? 'ecran.jet.reussite' : 'ecran.jet.echec'), ton: reussi ? 'reussite' as const : 'echec' as const });

/** Une rangée du duel, avec le détail de la cible quand elle est publiée. */
function jetDuDuel(etat: Jeu, id: string, l: LigneDeTest, enPlus: readonly string[] = []): Jet {
  const element = jetDeLaLigne(etat, id, l);
  if (l.etat === 'masque' || l.porteurHorsDeVue) return element;
  return {
    ...element,
    detail: detailDuJet(l, enPlus),
  };
}

/** Le DR net d'un Test opposé tranché. */
const drNet = (id: string, dr: number): Ligne => ligne(id, t('ecran.drNet', { dr: avecSigne(dr) }));

/** Une posture de tir, en lecture seule (son contrôle vit à la console) : son état, ce qu'elle change à la demande. */
const posture = (id: string, p: FenetreDAttaque['tirDansLeTas']): Puce | null =>
  p && puce(id, p.etat, null, p.note, p.sansObjet ? 'alerte' : 'neutre');

/** Le corps de la fenêtre d'attaque : l'arme, la cible, les Dégâts, les postures de tir, la ligne de l'attaquant et
 *  celle de la défense (à jeter ou tombées ; l'issue que l'inversion du dé donnerait au détail de l'attaquant), le DR
 *  net, l'issue ou l'attente d'une Défense. */
function corpsDeLAttaque(etat: Jeu, a: FenetreDAttaque, lecture: JetEnVue | undefined): Element[] {
  const cible = jeteur(etat, a.cibleId);
  const inversion = a.influences.inversion?.apercu ?? null;
  const jetDAttaque = lecture?.lignes.find((l) => l.id === 'attaquant');
  const jetDeDefense = lecture?.lignes.find((l) => l.id === 'defenseur');
  const defense = jetDeDefense?.genre === 'test' ? jetDuDuel(etat, 'defense', jetDeDefense) : null;
  const defenseAnnoncee = defense && jetDeDefense?.genre === 'test' && jetDeDefense.etat === 'aJouer'
    ? { ...defense, detail: difficulteDuJet(jetDeDefense.composition) } : defense;
  const detailDInversion = inversion ? [t('ecran.attaque.inversion', { d100: inversion.roll, dr: avecSigne(inversion.sl), verdict: verdictDuTest(inversion.success).verdict })] : [];
  const issueVisible = lecture?.lignes.every((l) => l.etat === 'revele');
  const elements: (Element | null)[] = [
    ligne('arme', a.arme),
    ligne('cible', t('ecran.attaque.cible', { cible: cible.qui ?? '' })),
    a.sansEquipe === null ? null : ligne('sansEquipe', a.sansEquipe, 'alerte'),
    a.degats === null ? null : puce('degats', t('ecran.degats'), avecSigne(a.degats)),
    posture('tirDansLeTas', a.tirDansLeTas),
    posture('tirImmobile', a.tirImmobile),
    a.bloque === null ? null : ligne('bloque', a.bloque, 'alerte'),
    jetDAttaque?.genre === 'test' ? jetDuDuel(etat, 'jet', jetDAttaque, detailDInversion) : null,
    defenseAnnoncee,
    lecture?.oppose ? drNet('drNet', lecture.oppose.drNet) : null,
    issueVisible && a.issue ? ligne('issue', texteDuCoup(a.issue.coup)) : null,
    a.attente === null ? null : ligne('attente', a.attente),
  ];
  return elements.filter((e): e is Element => e !== null);
}

/** La ligne d'un coup, rédigée comme au journal. */
const texteDuCoup = (coup: EntreeDuCoup): string => garanti(redigerLEntree(coup), 'coup', 'ligne du coup');

const ISSUE_DU_LANCER = {
  lance: 'incantation.issue.lance', lanceCritique: 'incantation.issue.lanceCritique', maladresse: 'incantation.issue.maladresse', echec: 'incantation.issue.echec',
} as const;

/** L'issue d'une incantation : la touche d'un Projectile se rédige comme au journal. LDB 46 l.22-32 */
function texteDuLancer(i: IssueDuLancer): string {
  if (i.id === 'touche') return texteDuCoup(i.coup);
  if (i.id === 'tropFaible') return t('incantation.issue.tropFaible', { dr: i.dr, ni: i.ni });
  if (i.id === 'nonMaitrisee') return t('incantation.issue.nonMaitrisee', { competence: testSkillLabel(i.competence) });
  return t(ISSUE_DU_LANCER[i.id]);
}

/** Le corps de la fenêtre d'incantation (`fenetreDIncantation`) : le NI effectif au-dessus du Sort et de sa cible, la
 *  Zone d'Effet, la ligne du lanceur (à jeter ou tombée), les pas de Surincantation qui restent, les cibles
 *  supplémentaires à désigner sur la carte, l'issue. */
function corpsDeLIncantation(etat: Jeu, f: FenetreDIncantation, l: LigneDeTest | undefined): Element[] {
  const cible = f.surSoi ? t('ecran.incantation.surSoi') : garanti(nomEnVue(etat, f.cibleId), f.cibleId, 'cible de l’incantation');
  const avantLeJet = l?.etat === 'aJouer';
  const revele = l?.etat === 'revele';
  const s = revele ? f.surincantation : null;
  const elements: (Element | null)[] = [
    f.ni === null ? null : ligne('ni', t('ecran.incantation.ni', { ni: f.ni })),
    ligne('sort', t('ecran.incantation.sort', { sort: f.sort, cible })),
    f.zone && (avantLeJet || revele) ? puce('zone', t('ecran.incantation.zone'), f.zone.forme.kind === 'disque' ? t('ecran.incantation.cote', { cote: f.zone.forme.cote }) : t('ecran.incantation.ligne', { largeur: f.zone.forme.largeur, longueur: f.zone.forme.longueur }), null, f.zone.aPoser ? 'alerte' : 'neutre') : null,
    l ? {
      ...jetDeLaLigne(etat, 'jet', l),
      libelle: f.priere ? l.test : refLabel('skills', { id: 'langue', spec: 'magick' }),
      modificateurs: puces('jet', l.mods, l.modsDR, l.sources),
    } : null,
    s ? puce('surincantation', t('ecran.incantation.surincantation'), t('ecran.incantation.pas', { restant: s.restant, budget: s.budget })) : null,
    s?.cibles?.surLaCarte ? ligne('cibles', t('ecran.incantation.cibles', { designees: s.cibles.designees, capacite: s.cibles.capacite })) : null,
    revele && f.issue ? ligne('issue', texteDuLancer(f.issue)) : null,
  ];
  return elements.filter((e): e is Element => e !== null);
}

/** Une ligne de jet d'une fenêtre (`jetsEnVue`) : qui jette, le Test, la table ou le dé, et ce qui est tombé : le dé
 *  et son verdict, ou ce que la table ou le dé lit. */
function jetDeLaLigne(etat: Jeu, id: string, l: LigneDeJet): Jet {
  const qui = l.porteurHorsDeVue ? { qui: t('vision.horsDeVue'), combattant: null } : jeteur(etat, l.qui);
  switch (l.genre) {
    case 'test':
      if (l.etat === 'masque') return jet(id, { ...qui, libelle: l.test, resultat: t('ecran.jet.cache') });
      return jet(id, {
        ...qui, ...(l.poste ? { poste: l.poste } : {}), libelle: l.test, cible: l.cible === null ? null : t('ecran.jet.cible', { cible: l.cible }), modificateurs: l.porteurHorsDeVue ? [] : puces(id, l.mods, l.modsDR, l.sources),
        ...(l.jet ? {
          resultat: String(l.jet.d100),
          dr: l.jet.dr === null || l.seuil ? null : t('ecran.jet.dr', { dr: avecSigne(l.jet.dr) }),
          ...verdictDuTest(l.jet.verdict === 'reussite'),
          ...(l.jet.stupefiant ? { verdict: libelleDuStupefiant(l.jet.verdict) } : {}),
          ...(l.seuil ? { verdict: l.jet.verdict === 'reussite' ? l.seuil.reussite : l.seuil.echec } : {}),
        } : {}),
      });
    case 'table': return jet(id, { ...qui, libelle: l.table, ...(l.jet ? { resultat: String(l.jet.effectif), verdict: l.jet.ligne } : {}) });
    case 'de': return jet(id, { ...qui, libelle: l.de, ...(l.jet ? { resultat: String(l.jet.total), verdict: l.jet.lecture } : {}) });
  }
}

/** Les enjeux du négoce sont les variations du résolveur métier. Ni le libellé de l'étape
 * ni la sélection qui restait ouverte derrière le jet ne déterminent le lot. */
function termesDuJet(id: string, j: JetEnVue): Ligne[] {
  const m = j.marchandage;
  if (!m) return [];
  const lignes: Ligne[] = [];
  const lot = [m.lot, m.enc === undefined ? null : t('ecran.marche.enc', { enc: m.enc })].filter(Boolean).join(t('ecran.separateur'));
  const estimation = !j.oppose && m.estimation ? t('ecran.jet.estimation', { prix: formatMoney(m.estimation) }) : '';
  if (lot || estimation) lignes.push(ligne(`${id}/estimation`, [lot, estimation].filter(Boolean).join(t('ecran.separateur'))));
  for (const [i, b] of (m.billets ?? []).entries()) {
    const de = formatMoney(b.de);
    const prix = b.vers && { de, vers: formatMoney(b.vers) };
    const texte = t('ecran.jet.billet', { classe: b.classe, prix: prix ? t('ecran.jet.prix', prix) : de });
    lignes.push({ ...ligne(`${id}/${prix ? 'consequence' : 'estimation'}/${i}`, texte), ...(prix && prix.de !== prix.vers ? { prix, libellePrix: b.classe } : {}) });
    b.paliers.forEach((p, k) => lignes.push(ligne(`${id}/billet/${i}/${k}`, t('ecran.jet.palier', { seuil: p.seuil, prix: formatMoney(p.prix) }))));
  }
  for (const [i, e] of m.enjeux.entries()) {
    const issue = e.issue === 'stupefiant' ? libelleDuStupefiant('reussite')
      : 'seuil' in e ? t(`ecran.jet.${e.issue}`, { seuil: e.seuil }) : t(`ecran.jet.${e.issue}`);
    const enPlus = e.issue === 'negociateur';
    const pourcent = enPlus ? Math.abs(e.pourcent) : e.pourcent;
    const texte = e.issue === 'mefiance' ? issue : t(enPlus ? 'ecran.jet.supplement' : 'ecran.jet.variation', { issue, pourcent: enPlus || !pourcent ? String(pourcent) : avecSigne(pourcent) });
    const perte = e.issue === 'perdu' || 'seuil' in e;
    const enjeu = { issue, pourcent, enPlus, ...('seuil' in e ? { seuil: e.seuil } : {}), ...(e.issue === 'mefiance' ? { mefiance: true } : {}) };
    lignes.push({ ...ligne(`${id}/enjeu/${i}`, texte, perte ? 'echec' : 'reussite'), enjeu });
  }
  return lignes;
}

/** Le groupe est normalement la réponse. Quand son jet est figé et l'autre camp répond,
 * sa place et le verdict restent ceux du groupe, sans permuter les rangées du noyau. */
function elementsDuJet(etat: Jeu, j: JetEnVue, i: number): Element[] {
  const id = `jets/${i}`;
  const duel = j.flux === 'cascade' && j.sorte === 'oppose' && j.lignes.length === 2;
  const heros = (l: LigneDeJet) => l.qui !== null && porteurParId(etat, l.qui)?.kind === 'heros';
  const gauche = duel && heros(j.lignes[0]) && !heros(j.lignes[1]) ? 0 : 1;
  const jets = j.lignes.map((l, k) => j.flux === 'defense' && l.genre === 'test' && l.id === 'defenseur' && l.etat === 'aJouer'
    ? jetDuDuel(etat, 'defense/jet', l) : jetDeLaLigne(etat, `${id}/${duel ? k === 0 ? 'fige' : 'reponse' : k}`, l));
  if (duel && gauche === 1) jets.reverse();
  if (j.marchandage) jets[0].marchandage = true;
  const elements: Element[] = [...puces(id, undefined, j.modsDR), ...jets, ...termesDuJet(id, j)];
  if (j.oppose) {
    if (duel) {
      const gagne = j.oppose.gagnante === gauche;
      const nul = j.oppose.gagnante === null;
      const texte = nul ? t('ecran.jet.nul') : j.marchandage ? t(gagne ? 'ecran.jet.marcheGagne' : 'ecran.jet.marchePerdu') : t(gagne ? 'ecran.jet.gagne' : 'ecran.jet.perdu');
      elements.push(ligne(`${id}/issue`, texte, nul ? 'neutre' : gagne ? 'reussite' : 'echec'));
    }
    elements.push(drNet(`${id}/drNet`, j.oppose.drNet));
  }
  // Une révélation porte déjà ses faits en puces dans revelationDeLEtape.
  const pc = etat.pendingCascade;
  if ((j.flux === 'cascade' || j.flux === 'cascadeEnBande') && pc?.participants[pc.cursor]?.reveal) return elements;
  let n = 0;
  if (j.marchandage?.mefiance) elements.push(ligne(`${id}/consequence/${n++}`, t('mefiance.marchand', { marchand: j.marchandage.mefiance }), 'echec'));
  for (const l of j.lignes) {
    if (l.etat !== 'revele' || l.porteurHorsDeVue) continue;
    for (const c of l.consequences ?? []) {
      if (!c.qui || c.porteurHorsDeVue) continue;
      // Inverse de consequenceEnVue : le détail porte toutes les données du fait sauf le
      // camp privé, déjà traduit en ton. Jamais de relecture de l'état caché du jet.
      const fait = { ...c.detail, genre: c.genre, valeur: c.valeur, cible: c.qui } as FaitVisible;
      const p = puceDuFait(etat, id, fait, n, c.ton);
      const prix = fait.genre === 'prix' && fait.prix && { de: formatMoney(fait.prix.de), vers: formatMoney(fait.prix.vers) };
      const qui = j.lignes.length > 1 && !duel ? nomEnVue(etat, c.qui) : null;
      const libellePrix = [qui, p.libelle, p.valeur].filter(Boolean).join(t('ecran.separateur'));
      const texte = [libellePrix, prix && t('ecran.jet.prix', prix)].filter(Boolean).join(t('ecran.separateur'));
      elements.push({ ...ligne(`${id}/consequence/${n++}`, texte, c.ton, p.detail), ...(prix ? { prix, libellePrix } : {}) });
    }
  }
  return elements;
}

/** Ce que la fenêtre dit d'un héros du groupe, porté par sa carte (`herosDuGroupe`) plutôt que par son corps : en
 *  route (`Projection.voyage`), chaque jet qu'il jette, sans redire son nom ; à la halte (`Projection.repos`), son couchage et sa
 *  pitance, en listes comme tout choix d'une carte, et ce qui l'attend cette nuit en puces d'alerte. `restants` : les
 *  jets de la fenêtre (`jetsEnVue`) qu'aucune carte ne porte. */
function surLesCartes(etat: Jeu, p: Projection): { restants: Element[]; parHeros: Map<string, Element[]> } {
  const vues = p.jets;
  const jets = vues.flatMap((j, i) => elementsDuJet(etat, j, i));
  const parHeros = new Map<string, Element[]>();
  const poser = (h: string, e: Element) => parHeros.set(h, [...(parHeros.get(h) ?? []), e]);
  for (const d of p.repos?.dormeurs ?? []) {
    [choixDuDormeur('couchage', d.couchage), choixDuDormeur('pitance', d.pitance)].forEach((c) => poser(d.id, { ...c, type: 'liste' }));
    d.alertes.forEach((a, i) => poser(d.id, puce(`alerte/${i}`, texteDeLAlerte(a), null, null, 'alerte')));
  }
  if (!p.voyage) return { restants: jets, parHeros };
  const qui = new Map<string, string | null>(vues.flatMap((j, i) => j.lignes.map((l, k) => [`jets/${i}/${k}`, l.qui] as const)));
  const groupe = new Set(etat.party.map((h) => h.id));
  const restants: Element[] = [];
  for (const e of jets) {
    const h = qui.get(e.id);
    if (h && groupe.has(h)) poser(h, { ...(e as Jet), qui: null });
    else restants.push(e);
  }
  return { restants, parHeros };
}

// Seule la distance publique est projetée. Les tests adverses restent ceux de la cascade.
function ecartDePoursuite(etat: Jeu, cle: string): Element[] {
  if (cle !== 'cascade' && cle !== 'voyage') return [];
  const mer = etat.travelPlan?.sea?.crisis;
  if (mer?.kind === 'poursuite') return [jauge('poursuite/mer', mer.label, [mer.distance, mer.escapeAt])];
  const course = pursuitOf(etat);
  if (!course) return [];
  const role = t(course.partyRole === 'fleeing' ? 'pursuit.openFleeing' : 'pursuit.openPursuing');
  return [jauge('poursuite/terre', t('step.manche', { n: String(course.manche), quoi: role }), [course.distance, course.escapeAt])];
}

/** Le corps de la fenêtre qui tient la main : sur l'étape d'attaque de la cascade, la fenêtre d'attaque
 *  (`fenetreDAttaque`) ; sur son étape de Défense, qui attaque qui (`fenetreDeDefense`) et le jet de sa réaction avant
 *  le dé ; puis les jets de la fenêtre (`jetsEnVue`), l'issue de la Défense, ce que l'étape de la cascade révèle ou
 *  annonce, le Sauvetage par le Destin et la victoire en attente ; les éléments propres à la fenêtre ont pour id la clé
 *  qu'en donne le noyau (`fenetreDuJeu`). */
function corpsDeLaFenetre(etat: Jeu, p: Projection, jetsRestants: Element[]): Element[] {
  const { cle } = garanti(fenetreDuJeu(etat), 'fenetre', 'fenêtre qui tient la main');
  const { jets } = p;
  const pc = etat.pendingCascade;
  const jetDeLEtape = pc?.participants[pc.cursor]?.jet;
  const attaque = jetDeLEtape === 'attaque' ? fenetreDAttaque(etat) : null;
  if (attaque) return corpsDeLAttaque(etat, attaque, jets.find((j) => j.flux === 'attaque'));
  const incantation = jetDeLEtape === 'incantation' ? fenetreDIncantation(etat) : null;
  if (incantation) return corpsDeLIncantation(etat, incantation, jets.find((j) => j.flux === 'incantation')?.lignes.find((l) => l.genre === 'test'));
  const defense = jetDeLEtape === 'defense' ? fenetreDeDefense(etat) : null;
  const defenseVisible = jets.find((j) => j.flux === 'defense')?.lignes.every((l) => l.etat === 'revele');
  const nom = (id: string) => garanti(nomEnVue(etat, id), id, 'combattant de la Défense');
  return [
    ...(defense ? [ligne('defense/qui', t('ecran.defense.qui', { attaquant: nom(defense.attaquantId), defenseur: nom(defense.defenseurId), arme: defense.arme }))] : []),
    ...textesDuChapitre(etat, cle),
    ...patientDuSoin(etat),
    ...trajetsDeLaCarte(p),
    ...ecranDuLieu(etat, p),
    ...echoppe(p),
    ...marche(p),
    ...(cle === 'port' ? escale(etat) : []),
    ...voyage(p),
    ...incidentDeNavigation(etat, cle),
    ...annoncesDeLEtape(etat, cle, jets),
    ...ecartDePoursuite(etat, cle),
    ...recitDuVoyage(etat, p),
    ...herosDeLInterlude(etat, p),
    ...champDeBataille(etat),
    ...nuitDuRepos(p, cle),
    ...(cle === 'jeuxDeTaverne' ? tablesDeJeu(etat) : []),
    ...jetsRestants,
    ...(defenseVisible && defense?.issue ? [ligne('defense/issue', texteDuCoup(defense.issue.coup))] : []),
    ...revelationDeLEtape(etat),
    ...issueDeLEtape(etat),
    ...destinEnJeu(etat, cle),
    ...victoire(etat),
    ...texteDuDocument(etat),
  ];
}

/** Le départ d'un trajet, un choix (`id` : la route) titré de sa longueur : chacun de ses modes avec ses jours de
 *  route, fermé avec sa raison (`trajetEnEntite`). */
const departDuTrajet = (tr: TrajetEnVue): Choix => ({
  type: 'choix', id: tr.route, ton: 'neutre', focus: false, refus: null, libelle: libelleDeDistance(tr.distance),
  valeurs: tr.modes.map((m) => boutonDeGeste(m.mode.id, m.jours === null ? m.mode.nom : t('ecran.carte.mode', { mode: m.mode.nom, jours: m.jours }), m.geste, m.refus)),
});

/** Le lieu `l` du plan `plan` en point du plan, sous l'`id` et le `nom` de son plan, à son `ton`, `elements` sous lui :
 *  sa position, son symbole, et le rang du cartouche de son nom quand il porte un nom ; mis en page, à chaque niveau, son
 *  symbole à son échelle (`marqueAuNiveau`) et son nom posé (`etiquetteAuNiveau`, quand il porte un nom), son emblème et
 *  la teinte de la faction de son tenant (`teintesDesFactions`, `factionDuTenant`). */
const pointDuLieu = (plan: PlanDeLaCarte | PlanMisEnPage, l: LieuDuPlan | LieuMisEnPage, id: string, nom: string, ton: Ton, elements: Element[]): PointDuPlan => ({
  type: 'point', id, nom, x: l.x, y: l.y, ton, elements,
  ...(l.symbole && { symbole: l.symbole }),
  ...(l.bandeau && nom && { bandeau: l.bandeau }),
  ...(l.embleme && { embleme: l.embleme }),
  ...('echelleSansNom' in plan && 'apparition' in l && {
    auNiveau: plan.niveaux.map((_, n) => ({ echelle: marqueAuNiveau(plan, l, n)?.echelle ?? 1, etiquette: nom ? etiquetteAuNiveau(l, n) : null })),
    ...(l.tenant && { tenant: teintesDesFactions(plan)(factionDuTenant(plan, l)) }),
  }),
});

/** Le pion de chaque compagnie du plan mis en page `plan` (`piedsDesPions`, les noms au corps que le plan leur donne) :
 *  sa teinte, son effectif, son emblème, sa pointe à chaque niveau et le lieu qu'elle vise en marche. */
const pionsDuPlan = (plan: PlanMisEnPage): PionDuPlan[] => {
  const teinte = teintesDesFactions(plan);
  const pieds = plan.niveaux.map((_, n) => piedsDesPions(plan, n, 1));
  const auPlan = (p: { x: number; y: number }) => ({ x: p.x / plan.cadre.w, y: p.y / plan.cadre.h });
  return plan.compagnies.map((c) => ({
    id: c.id, nom: c.nom, teinte: teinte(c.faction), effectif: c.membres.length,
    ...(c.faction?.embleme && { embleme: c.faction.embleme }),
    largeur: plan.symbole * LARGEUR_DU_PION,
    auNiveau: pieds.map((p) => auPlan(garanti(p.get(c.id), c.id, 'pion de compagnie'))),
    vers: 'marche' in c.ou ? pointDuLieuDuPlan(plan, c.ou.marche.vers) : null,
  }));
};

/** Le cadre d'un plan de la carte du monde (`CADRE`), ce qu'il en montre, la typographie de ses noms, la boîte où
 *  il se montre, ses niveaux de zoom et ses pions : ceux que le noyau met en page (`PlanMisEnPage`), sinon le cadre
 *  entier, chaque nom sous son point, sans boîte, un seul niveau, aucun pion. */
const miseEnPageDeLaCarte = (plan: PlanDeLaCarte | PlanMisEnPage): Pick<Plan, 'cadre' | 'emprise' | 'noms' | 'ecran' | 'niveaux' | 'pions'> => ('emprise' in plan
  ? { cadre: plan.cadre, emprise: plan.emprise, noms: { corps: plan.corps, interligne: plan.interligne, halo: plan.halo }, ecran: plan.ecran, niveaux: plan.niveaux, pions: pionsDuPlan(plan) }
  : { cadre: { w: CADRE.w, h: CADRE.h }, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [] });

/** Le plan de la carte en élément : chaque lieu à sa place (`pointDuLieu`), celui du groupe en `alerte`, chaque route
 *  qui part d'ici en `reussite`, et son décor, à sa mise en page (`miseEnPageDeLaCarte`). */
export const planDeLaCarte = (id: string, plan: PlanDeLaCarte | PlanMisEnPage): Plan => ({
  type: 'plan', id,
  points: plan.lieux.map((l) => pointDuLieu(plan, l, l.id, l.nom, l.ici ? 'alerte' : 'neutre', [])),
  traits: plan.routes.map((r) => ({ id: r.route, de: r.de, vers: r.vers, ton: r.depuisIci ? 'reussite' : 'neutre' })),
  ...miseEnPageDeLaCarte(plan),
  symbole: plan.symbole,
  decor: plan.decor,
  esquisse: null,
  surligne: null,
});

/** Un trajet qui part d'ici en entité `trajet/<route>` : sa destination et son départ (`departDuTrajet`). Le même
 *  élément part du lieu (`ecranDuLieu`) et de la carte (`trajetsDeLaCarte`). */
const trajetEnEntite = (tr: TrajetEnVue): Entite => ({ type: 'entite', id: `trajet/${tr.route}`, ton: 'neutre', nom: tr.vers, elements: [departDuTrajet(tr)] });

/** La carte du monde ouverte (`Projection.carte`) : son plan (`planDeLaCarte`), hors de lui chaque trajet qui part
 *  d'ici (`trajetEnEntite`) ; puis la reprise d'un voyage interrompu. */
function trajetsDeLaCarte(p: Projection): Element[] {
  const c = p.carte;
  if (!c) return [];
  return [
    planDeLaCarte('carte/plan', c.plan),
    ...c.trajets.map(trajetEnEntite),
    ...(c.reprendre ? [boutonDeGeste('carte/reprendre', t('ecran.carte.reprendre'), c.reprendre, null)] : []),
  ];
}

/**
 * La colonie où le groupe se trouve ou ses Entreprises sur place. La vue du lieu et l'interlude
 * présentent les mêmes comptes, à côté des actes réellement ouverts par le noyau. MyEdO/game#5236
 */
function domaineSurPlace(etat: Jeu): Entite[] {
  const ici = domainesDeLaPartie(etat).find((d) => d.ici);
  if (!ici) return [];
  const etablissements = ici.etablissements.filter((e) => ici.colonie || e.entreprise);
  if (!ici.colonie && !etablissements.length) return [];
  const faits = (liste: DomaineEnVue['faits']) => liste.map((f, i) => puce(`fait/${i}`, f.libelle, f.valeur));
  return [{
    type: 'entite', id: `domaine/${ici.id}`, nom: ici.nom, ton: 'neutre',
    elements: [
      ...faits(ici.faits),
      ...etablissements.map((e): Entite => ({
        type: 'entite', id: `etablissement/${e.id}`, nom: e.nom, ton: 'neutre',
        elements: [puce('sorte', e.sorte, null), ...faits(e.faits)],
      })),
    ],
  }];
}

/** L'écran du lieu (`lieuEnVue`), dont le nom est le titre de la fenêtre : la date impériale (`lieu/date`), puis sa
 *  description (`lieu/description`), quand il en a une ; le plan de la carte vu d'ici (`lieu/plan`, `planDeLaCarte`, rien sous ses lieux) et le bouton
 *  qui ouvre la carte (`lieu/carte`) ; sous leur titre (`lieu/services`), chacun de ses services en entité, son fond
 *  (`fond`), son icône (`icone`), le boniment de son hôte (`accueil`) et ce qu'on y fait en boutons fermés avec leur raison, chacun des points d'intérêt de son plan et son
 *  entrée ; puis, sous leur titre (`lieu/trajets`), chaque trajet qui en part, sa destination et son départ
 *  (`departDuTrajet`). */
function ecranDuLieu(etat: Jeu, p: Projection): Element[] {
  const l = lieuEnVue(etat);
  if (!l) return [];
  return [
    ligne('lieu/date', jourImperial(p.temps.date)),
    ...(l.prose ? [ligne('lieu/description', l.prose)] : []),
    planDeLaCarte('lieu/plan', l.plan),
    boutonDeGeste('lieu/carte', l.carte.libelle, l.carte.geste, l.carte.refus),
    ...(l.services.length || l.pointsDInteret.length ? [ligne('lieu/services', t('ecran.lieu.services'))] : []),
    ...l.services.map((svc): Entite => ({
      type: 'entite', id: `service/${svc.id}`, ton: 'neutre', nom: svc.nom,
      elements: [
        ...(svc.fond ? [{ type: 'fond', id: 'fond', fond: svc.fond } as const] : []),
        { type: 'icone', id: 'icone', icone: svc.icone },
        ...(svc.accueil ? [ligne('accueil', svc.accueil)] : []),
        ...svc.gestes.map((g) => boutonDeGeste(g.id, g.libelle, g.geste, g.refus)),
      ],
    })),
    ...l.pointsDInteret.map(({ id, nom, geste: g }): Entite => ({
      type: 'entite', id: `poi/${id}`, ton: 'neutre', nom, elements: [boutonDeGeste(g.id, g.libelle, g.geste, g.refus)],
    })),
    ...(l.trajets.length ? [ligne('lieu/trajets', t('ecran.lieu.trajets'))] : []),
    ...l.trajets.map(trajetEnEntite),
    ...domaineSurPlace(etat),
  ];
}

/** Un formulaire d'un geste du noyau : chaque argument que le geste pose en saisie fixe, puis `saisies`. */
function formulaireDuNoyau(id: string, libelle: string, f: { geste: { verbe: string; args: unknown[] }; refus: string | null }, saisies: Saisie[]): Formulaire {
  const fixes = f.geste.args.map((valeur, i): Saisie => ({ type: 'fixe', id: `${id}/${i}`, nom: String(i), optionnel: false, valeur }));
  return { type: 'formulaire', id, libelle, verbe: f.geste.verbe, focus: false, refus: f.refus, champs: [...fixes, ...saisies.map((x) => ({ ...x, id: `${id}/${x.id}` }))] };
}

/** Une saisie d'une valeur à choisir parmi des valeurs nommées, chacune fermée par sa raison et pressée si elle est
 *  saisie d'avance. */
const saisieDeValeurs = (nom: string, libelle: string, valeurs: readonly { libelle: string; valeur: string; refus: string | null; presse?: boolean }[]): Saisie =>
  ({ type: 'saisieChoix', id: nom, ton: 'neutre', nom, optionnel: false, libelle, attente: attenteDuChoix(libelle), valeurs: valeurs.map((v) => ({ presse: false, ...v })) });

/** Un choix de valeurs en boutons, en liste au-delà de `CHOIX_EN_BOUTONS`. */
const typeDuChoix = (n: number): Choix['type'] => (n > CHOIX_EN_BOUTONS ? 'liste' : 'choix');

/** L'interlude ouvert (`Projection.interlude`) : sa durée, son rythme au détail (`RYTHME_DES_ACTIVITES`), l'événement
 *  régional et la perte de la clôture ; chaque héros en entité, ses Activités restantes en jauge sur celles qu'il a
 *  reçues, ses PX, sa bourse et l'Événement de sa période en puces, l'Activité qu'il compose en entité à son nom, son
 *  icône et son enjeu, puis chaque choix de cette Activité, chaque valeur dite avec son coût, la sienne pressée et
 *  chacune fermée avec sa raison, et le bouton qui la pratique ; ses Activités jouées par leur verbe, un bouton sans
 *  cible, un choix de ses cibles sinon, chacune dite avec son prix et fermée avec sa raison ; son dépôt, chaque genre
 *  nommé ; puis les dépôts en banque (`libelleDuDepot`), chacun le bouton de son retrait. */
function herosDeLInterlude(etat: Jeu, p: Projection): Element[] {
  const itl = p.interlude;
  if (!itl) return [];
  return [
    ligne('repit/semaines', t('ecran.repit.semaines', { semaines: itl.semaines, s: pluriel(itl.semaines) }), 'neutre', t('ecran.repit.rythme', {
      ...RYTHME_DES_ACTIVITES, s: pluriel(RYTHME_DES_ACTIVITES.parSemaine),
    })),
    ...(itl.regional ? [ligne('repit/regional', t('ecran.repit.regional', { evenement: itl.regional.nom }))] : []),
    ...(itl.gaspille ? [ligne('repit/cloture', t('ecran.repit.cloture', { montant: formatMoney(itl.gaspille) }), 'alerte')] : []),
    ...(itl.achats ?? []).map((g) => boutonDuNoyau(`repit/achats/${g.id}`, g)),
    ...itl.heros.map((h): Entite => ({
      type: 'entite', id: `repit/${h.id}`, ton: h.restantes ? 'neutre' : 'alerte', nom: h.nom,
      elements: [
        jauge('restantes', t('ecran.repit.restantes'), [h.restantes, h.recues]),
        puce('px', t('ecran.repit.px'), String(h.px)),
        puce('bourse', t('ecran.repit.bourse'), formatMoney(h.bourse)),
        ...(h.evenement ? [puce('evenement', t('ecran.repit.evenement'), h.evenement.nom)] : []),
        ...(h.composee ? [{
          type: 'entite', id: 'composee', ton: 'neutre', nom: h.composee.libelle,
          elements: [{ type: 'icone', id: 'icone', icone: h.composee.icone }, ...(h.composee.enjeu ? [ligne('enjeu', h.composee.enjeu)] : [])],
        } satisfies Entite] : []),
        ...(itl.achats === null ? gestesDActiviteDeLInterlude(h) : []),
      ],
    })),
    ...domaineSurPlace(etat),
    ...(itl.achats === null && itl.depots.length ? [{ type: 'entite', id: 'repit/depots', ton: 'neutre', nom: t('ecran.repit.depots'), elements: itl.depots.map((d, i) => boutonDeGeste(String(i), libelleDuDepot(d), d.geste, d.refus)) } satisfies Entite] : []),
  ];
}

/** Les choix, les Activités jouées par leur verbe et le formulaire de dépôt d'un héros de l'interlude. */
function gestesDActiviteDeLInterlude(h: NonNullable<Projection['interlude']>['heros'][number]): Element[] {
  return [
    ...h.composition.map((c): Choix | Formulaire => c.quantite ? formulaireDuNoyau(
      `${c.axe}/${h.id}`, t('verbe.valider'), { geste: { verbe: VERBE_DE_CHOIX, args: ['interlude', c.axe] }, refus: null }, [
        { type: 'saisieNombre', id: 'valeur', ton: 'neutre', nom: 'valeur', optionnel: false, libelle: c.libelle, ...c.quantite },
        { type: 'fixe', id: 'pid', nom: 'pid', optionnel: false, valeur: h.id },
      ],
    ) : ({
      type: typeDuChoix(c.valeurs.length), id: c.axe, ton: 'neutre', libelle: c.libelle, focus: false, refus: null,
      valeurs: c.valeurs.map((v, i) => boutonDeGeste(`${c.axe}/${i}`, avecCout(v.libelle, v.cout), v.geste, v.refus, v.choisie)),
    })),
    ...(h.pratiquer ? [boutonDuNoyau('pratiquer', h.pratiquer)] : []),
    ...h.activites.map((a): Bouton | Choix => (a.cible
      ? { type: typeDuChoix(a.gestes.length), id: a.id, ton: 'neutre', libelle: a.libelle, focus: false, refus: a.refus, valeurs: a.gestes.map((g, i) => boutonDeGeste(`${a.id}/${i}`, avecCout(g.libelle, g.cout), g.geste, g.refus)) }
      : boutonDuNoyau(a.id, a.gestes[0]))),
    formulaireDuNoyau(`depot/${h.id}`, t('ecran.repit.depot'), h.depot, h.depot.refus ? [] : [
      saisieDeValeurs('genre', t('ecran.repit.genre'), h.depot.genres.map((g) => ({ ...g, libelle: t(`interlude.genre.${g.valeur}`) }))),
      { type: 'saisieNombre', id: 'montant', ton: 'neutre', nom: 'montant', optionnel: false, libelle: t('ecran.repit.montant'), valeur: h.depot.pas, min: h.depot.pas, max: h.depot.max, pas: h.depot.pas },
    ]),
  ];
}

/** Le ton de l'issue d'une bataille, par le camp qui l'emporte. */
const TON_DE_L_ISSUE = { allie: 'reussite', ennemi: 'echec' } as const satisfies Record<Equipe, Ton>;

/** La bataille de masse ouverte (`batailleEnVue`) : son Round, chaque armée en entité, sa Puissance en jauge et le bonus
 *  de ses Tests ce Round, son terrain et sa Menace, puis chaque Scène en entité, son effet (sa description au détail),
 *  sa position, ses postes en choix (chaque PJ libre pressé quand il y est posté) et son engagement fermé avec sa
 *  raison ; l'aléa du Round, ou les gestes qui le tirent ; les gestes du Round ; l'issue. */
function champDeBataille(etat: Jeu): Element[] {
  const b = batailleEnVue(etat);
  if (!b) return [];
  return [
    ...(b.round ? [ligne('bataille/round', b.round)] : []),
    ...b.armees.map((a): Entite => ({
      type: 'entite', id: `armee/${a.camp}`, ton: 'neutre', nom: a.nom,
      elements: [
        { type: 'jauge', id: 'puissance', ton: 'neutre', libelle: t('ecran.bataille.puissance'), courant: a.puissance, max: a.max, texte: t('ecran.bataille.depart', { puissance: a.puissance, depart: a.depart }) },
        ...(a.bonus ? [puce('bonus', t('ecran.bataille.bonus'), avecSigne(a.bonus))] : []),
      ],
    })),
    ...(b.terrain ? [ligne('bataille/terrain', b.terrain)] : []),
    ...(b.menace ? [ligne('bataille/menace', t('ecran.bataille.menace', { penalite: b.menace }), 'alerte')] : []),
    ...b.scenes.map((sc): Entite => ({
      type: 'entite', id: `scene/${sc.id}`, ton: sc.resolue ? 'reussite' : 'neutre', nom: sc.libelle,
      elements: [
        puce('effet', sc.effet, null, sc.desc),
        ...(sc.position ? [puce('position', sc.position, null)] : []),
        ...(sc.postes ? [{
          type: 'choix', id: 'postes', ton: 'neutre', libelle: t('ecran.bataille.postes'), focus: false, refus: null,
          valeurs: sc.postes.map((p, i): Bouton => ({ type: 'bouton', id: String(i), libelle: p.nom, jeu: { type: p.geste.verbe, args: p.geste.args }, presse: p.poste, focus: false, detail: null, touche: null, refus: null })),
        } satisfies Choix] : []),
        boutonDuNoyau('engager', sc.engager),
      ],
    })),
    ...(b.alea ? [ligne('bataille/alea', t('ecran.bataille.alea', { alea: b.alea.libelle }), 'neutre', b.alea.texte)] : []),
    ...(b.tirerAlea ? [boutonDuNoyau('bataille/tirerAlea', b.tirerAlea)] : []),
    ...(b.choisirAlea.length ? [{
      type: 'liste', id: 'bataille/choisirAlea', ton: 'neutre', libelle: t('ecran.bataille.choisirAlea'), focus: false, refus: null,
      valeurs: b.choisirAlea.map((g, i) => boutonDuNoyau(String(i), g)),
    } satisfies Choix] : []),
    ...b.gestes.map((g, i) => boutonDuNoyau(`bataille/geste/${i}`, g)),
    ...(b.issue ? [ligne('bataille/issue', b.issue.texte, b.issue.gagnant ? TON_DE_L_ISSUE[b.issue.gagnant] : 'neutre')] : []),
  ];
}

type Repos = NonNullable<Projection['repos']>;

/** Ce qui attend un dormeur cette nuit, en texte. */
function texteDeLAlerte(a: Repos['dormeurs'][number]['alertes'][number]): string {
  switch (a.genre) {
    case 'refusDeRecuperation': return fragmentDeRecuperation(a.motif);
    case 'ventreVide': return t('rf.ventreVide');
    case 'expositions': return t('rf.expositions', { n: a.n });
  }
}

/** La nuit en tête de la scène : le titre de son toit, son lieu (une route : ses deux extrémités), ses nuits et sa
 *  qualité hors de la normale. */
function momentDuRepos(r: Repos): string {
  const lieu = 'nom' in r.lieu ? r.lieu.nom : t('rf.lieuRoute', { from: r.lieu.route.deNom, to: r.lieu.route.versNom });
  return [`${t(TITRE_DE_LA_NUIT[r.toit])} — ${lieu}`, ...(r.nuits > 1 ? [t('rf.nuits', { n: r.nuits })] : []), ...(r.qualite === 'normale' ? [] : [t(`rf.qualite.${r.qualite}`)])].join(' · ');
}

/** Le temps de la nuit en texte : le Plein air qui en dispense, sinon le mauvais temps et la tente qui en abrite, en
 *  alerte ; rien par temps clément. */
function tempsDuRepos(nuit: Repos['temps']): { texte: string; alerte: boolean } | null {
  if (nuit.pleinAir) return { texte: t('rf.pleinAirDispense'), alerte: false };
  if (nuit.severite === 'clement') return null;
  return { texte: [t(nuit.severite === 'extreme' ? 'rf.tempsDeChien' : 'rf.mauvaisTemps'), ...(nuit.abrite ? [t('rf.tenteAbrite')] : [])].join(' — '), alerte: true };
}

/** Un réglage d'un dormeur en choix : chaque valeur que le lieu lui offre, la sienne pressée, chacune fermée par sa raison. */
const choixDuDormeur = (id: string, c: Repos['dormeurs'][number]['pitance']): Choix => ({
  type: 'choix', id, ton: 'neutre', libelle: c.libelle, focus: false, refus: null,
  valeurs: c.valeurs.map((v, i): Bouton => {
    const lit = 'chambre' in v ? (v as Repos['dormeurs'][number]['couchage']['valeurs'][number]).chambre : null;
    const detail = lit && lit.occupants.length ? t(lit.couchage === 'grande' ? 'rf.grandeChambre' : 'rf.chambre', { n: lit.numero, lits: lit.lits }) : null;
    return { type: 'bouton', id: String(i), libelle: v.libelle, jeu: { type: v.geste.verbe, args: v.geste.args }, presse: v.choisie, focus: false, detail, touche: null, refus: v.refus };
  }),
});

/** La nuit à régler (`Projection.repos`) : la tête de sa scène (`scene` : le paysage de la halte, le temps sous le ciel de
 *  nuit, la nuit et son lieu), le temps qu'il fait (en alerte quand il expose), puis la note, en alerte quand les bourses ne la couvrent
 *  pas ; la nuit de chaque dormeur est sur sa carte (`surLesCartes`). */
function nuitDuRepos(p: Projection, cle: string): Element[] {
  const r = p.repos;
  if (!r) return [];
  const temps = tempsDuRepos(r.temps);
  return [
    ...scene(p.temps, paysageDeLaHalte(r.toit, p.voyage), { ciel: 'arche-nuit', moment: momentDuRepos(r), meteo: null, jourDeRoute: null }),
    ...(r.toit === 'auberge' ? [ligne(`${cle}/qualite/${r.qualite}`, t('rf.auberge', { qualite: t(`rf.qualite.${r.qualite}`) }))] : []),
    ...(r.offres ?? []).map((o) => puce(`${cle}/offre/${o.id}`, t(`rf.offre.${o.id}`, { lits: o.lits ?? 0 }),
      formatMoney(o.prix), o.risque ? t('rf.risque', { n: o.risque }) : null, o.risque ? 'alerte' : 'neutre')),
    ...(temps ? [ligne(`${cle}/temps`, temps.texte, temps.alerte ? 'alerte' : 'neutre')] : []),
    ...(r.note ? [ligne(`${cle}/note`, t('rf.note', { cout: formatMoney(r.note.cout), bourse: formatMoney(r.note.bourse) }), r.note.couverte ? 'neutre' : 'alerte')] : []),
  ];
}

function tablesDeJeu(etat: Jeu & { readonly catalogue?: Catalogue }): Element[] {
  const salle = taverneEnVue(etat, catalogueDu(etat));
  if (!salle) return [];
  const tables = salle.tables.map((table): Entite => ({
    type: 'entite', id: 'taverne/jeu/' + table.id, nom: table.nom, ton: 'neutre',
    elements: table.joueurs.map((h) => {
      const id = `taverne/${table.id}/${h.id}`;
      const champ = (nom: string) => ({ id: id + '/' + nom, nom, optionnel: false, ton: 'neutre' as const });
      const premier = h.options.find((o) => !o.refus);
      const champs: Saisie[] = [
        { ...champ('gameId'), type: 'fixe', valeur: table.id },
        { ...champ('opponent'), type: 'saisieChoix', libelle: t('tavern.visAvis'), attente: attenteDuChoix(t('tavern.visAvis')), valeurs: h.options.map((o) => ({
          libelle: o.nom, valeur: o.valeur, presse: o === premier, refus: o.refus,
        })) },
      ];
      if (table.allies.length) champs.push({ ...champ('allyProfil'), type: 'saisieChoix', libelle: t('tavern.allie'), attente: attenteDuChoix(t('tavern.allie')),
        valeurs: table.allies.map((a, i) => ({ libelle: a.nom, valeur: a.id, presse: !i, refus: null })) });
      if (h.mise) champs.push(
        { ...champ('stakeBrass'), type: 'saisieNombre', libelle: t('tavern.miseUnitaire'), valeur: h.mise, min: 1, max: Math.max(1, h.bourse), pas: 1 },
        { ...champ('tablePlayers'), type: 'saisieNombre', libelle: t('tavern.effectif'), valeur: 2, min: 2, max: 12, pas: 1 },
      );
      return auSiege(etat, { type: 'formulaire', verbe: NOM_DE_VERBE.jouerALaTaverne, id, libelle: t('tavern.jouerAvec', { who: h.nom }),
        refus: premier ? null : h.options[0]?.refus ?? t('tavern.personneDansLaSalle'), focus: false, champs: [
          { type: 'fixe', id: id + '/heroId', nom: 'heroId', optionnel: false, valeur: h.id },
          { ...champ('partie'), type: 'saisieObjet', libelle: `${h.nom} · ${table.test} ${h.score} · ${h.argent}`, champs },
        ] });
    }),
  }));
  return [...(salle.bilan ? [ligne('taverne/bilan', salle.bilan)] : []), ...tables];
}

type Recit = NonNullable<Projection['recit']>;

/** Le ton de chaque issue d'un récit de voyage. */
const TON_DU_RECIT = { arrivee: 'reussite', interruption: 'alerte', arret: 'alerte', embuscade: 'echec' } as const satisfies Record<Recit['issue'], Ton>;
const TITRE_DU_RECIT = { arrivee: 'trm.titreArrivee', interruption: 'trm.titreInterrompu', arret: 'trm.titreArret', embuscade: 'trm.titreEmbuscade' } as const satisfies Record<Recit['issue'], string>;
const SUITE_DU_RECIT = { arrivee: null, interruption: 'trm.piedInterrompu', arret: 'trm.piedSurcharge', embuscade: 'trm.piedEmbuscade' } as const satisfies Record<Recit['issue'], string | null>;

/** La route d'un récit : d'où, vers où, sa longueur et son mode, puis hors d'une arrivée ce qui reste, ou les portes
 *  de l'arrivée quand il en reste moins d'une unité. */
function routeDuRecit(r: Recit): string {
  const route = t('trm.route', { de: elision('de', r.de), depart: r.de, vers: r.vers, distance: libelleDeDistance(r.distance), mode: r.mode.nom.toLowerCase() });
  const reste = r.reste && (Math.round(r.reste.valeur) > 0 ? t('trm.restants', { distance: libelleDeDistance(r.reste) }) : t('trm.auxPortes', { lieu: r.vers }));
  return [route, ...(reste ? [reste] : [])].join(t('ecran.separateur'));
}

/** Le texte d'un événement est distinct des lignes de routine du journal. Les valeurs du dé viennent de
 *  l'événement, y compris si un modificateur a changé le résultat retenu. */
function evenementsDeRoute(evenements: Voyage['evenements']): Ligne[] {
  return evenements.flatMap((e, i) => {
    const id = `evenement/${i}`;
    const tirage = e.jet && t(e.jet.naturel === e.jet.effectif ? 'ecran.voyage.tirage' : 'ecran.voyage.tirageModifie', { de: formatDice(e.de), ...e.jet });
    return [ligne(id, tirage ? [e.title, tirage].join(t('ecran.separateur')) : e.title, e.tone), ...(e.text ? [ligne(`${id}/texte`, e.text)] : [])];
  });
}

/** Instantané de la journée close. La variation de coque est celle de cette journée, indépendamment de toute
 *  réparation ultérieure. Les lignes déjà consignées par la navigation ne sont présentées qu'une fois. */
function detailsDeLaJournee(j: Recit['journees'][number]): Ligne[] {
  const lignes = j.lignes.flatMap((l, k) => {
    const texte = redigerLEntree(l.entree);
    return texte === null ? [] : [ligne(String(k), texte, tonDeLEntree(l.entree), proseDeLaRangee(l.entree))];
  });
  return [...navigationDuJour(j).filter((n) => !lignes.some((l) => l.texte === n.texte)), ...evenementsDeRoute(j.evenements), ...lignes];
}

/** Le dernier vent consigné, lisible aussi en cours de traversée. */
function navigationDuJour(j: Recit['journees'][number], meteoSeule = false): Ligne[] {
  const { mer, fleuve } = j;
  const navigation: Ligne[] = [];
  if (mer) {
    navigation.push(
      ligne('mer/temps', t('sv.weatherOfDay', { weather: j.tempsEnMer ?? mer.meteo.vent, from: mer.windFrom, heading: mer.heading })),
    );
    if (meteoSeule) return navigation;
    const p = mer.progression;
    if (p) {
      const cause = p.cause === 'encalmine'
        ? ('ancre' in p ? t('recap.mer.cause.encalmine.ancre') : t('recap.mer.cause.encalmine.derive', { derive: p.derive }))
        : p.cause === 'affale'
          ? ('ancre' in p ? t('recap.mer.cause.affale.ancre')
            : t(p.vent === 1 ? 'recap.mer.cause.affale.arriere' : p.vent === 0 ? 'recap.mer.cause.affale.lateral' : 'recap.mer.cause.affale.face', { derive: p.derive }))
          : t(p.cause === 'test' ? 'recap.mer.cause.test' : p.cause === 'manqueDeBras' ? 'recap.mer.cause.manqueDeBras' : p.cause === 'avaries' ? 'recap.mer.cause.avaries' : 'recap.mer.cause.echoue');
      navigation.push(ligne('mer/progression', cause, p.cause === 'avaries' || p.cause === 'echoue' ? 'alerte' : 'neutre'));
    }
    if (mer.panne) navigation.push(ligne('mer/panne', t('recap.mer.panne', mer.panne), 'alerte'));
    navigation.push(
      ligne('mer/bord', t('ecran.voyage.bord', { variation: avecSigne(mer.hullDelta), moral: mer.morale, humeur: mer.manann })),
      ligne('mer/restant', t('ecran.voyage.restant', { jours: mer.daysLeft })),
    );
    if (mer.waterLitres !== undefined) navigation.push(ligne('mer/eau', t('ecran.voyage.eau', { litres: mer.waterLitres })));
  }
  if (fleuve) {
    const dir = t(fleuve.vent.direction === 'arriere' ? 'fleuve.ventArriere' : fleuve.vent.direction === 'cote' ? 'fleuve.ventDeCote' : 'fleuve.ventContraire');
    navigation.push(ligne('fleuve/vent', t('fleuve.ventDuJour', { force: j.forceDuVent ?? fleuve.vent.force, dir })),
      ligne('fleuve/effet', t('ecran.voyage.effetDuVent', { effet: avecSigne(fleuve.pourcentageDuVent) })));
    if (fleuve.derive) navigation.push(ligne('fleuve/derive', t('fleuve.modificateurDeDerive'), 'alerte'));
    if (fleuve.echoue) navigation.push(ligne('fleuve/echoue', t('recap.fleuve.echoue'), 'alerte'));
    if (fleuve.sansBarreur) navigation.push(ligne('fleuve/barre', t('fleuve.sansBarreur'), 'alerte'));
    if (fleuve.sansReparateur) navigation.push(ligne('fleuve/reparation', humanizeRefus({ motif: 'sansReparateur' }), 'alerte'));
  }
  return navigation;
}

/** Le récit du trajet que le groupe vient de faire (`Projection.recit`) : son issue au ton de l'issue, la route faite,
 *  puis la durée du voyage arrivé, ou chaque journée en entité (sa longueur, ses heures de route, ses lignes à leur
 *  ton), et ce qui permet de repartir. */
function recitDuVoyage(etat: Jeu, p: Projection): Element[] {
  const r = p.recit;
  if (!r) return [];
  const accueil = accueilDeLArrivee(etat, r);
  const duree = r.dureeMin ? clockLabel(r.dureeMin, { exact: true }) : undefined;
  const suite = SUITE_DU_RECIT[r.issue];
  return [
    ligne('recit/issue', t(TITRE_DU_RECIT[r.issue], { lieu: r.vers }), TON_DU_RECIT[r.issue]),
    ligne('recit/route', routeDuRecit(r)),
    ...(duree ? [ligne('recit/duree', t('trm.dureeVoyage', { duree }))] : []),
    ...r.journees.flatMap((j, i): Entite[] => {
      if (r.issue === 'arrivee' && !j.mer && !j.fleuve && !j.evenements.length) return [];
      return [{
        type: 'entite', id: `recit/jour/${i}`, ton: 'neutre',
        nom: t('trm.jour', { n: i + 1, distance: libelleDeDistance({ valeur: j.jusqua - j.depuis, unite: r.distance.unite }), heures: Math.round(j.heures) }),
        elements: detailsDeLaJournee(j),
      }];
    }),
    ...(suite ? [ligne('recit/suite', t(suite))] : []),
    ...(accueil ? [
      { type: 'entite', id: 'arrivee/' + accueil.enceinte, nom: r.vers, ton: 'neutre', elements: [
        ...(accueil.prose ? [ligne('description', accueil.prose)] : []),
        ...accueil.services.map((svc): Entite => ({
          type: 'entite', id: 'service/' + svc.id, nom: svc.nom, ton: 'neutre',
          elements: [{ type: 'icone', id: 'icone', icone: svc.icone }, ...(svc.accueil ? [ligne('accueil', svc.accueil)] : [])],
        })),
        ...accueil.routes.map((route) => puce('depart/' + route.id, route.vers, libelleDeDistance(route.distance))),
      ] } satisfies Entite,
      planDeLaCarte('arrivee/plan', accueil.plan),
    ] : []),
  ];
}

/** L'échoppe ouverte (`Projection.marchand`) : la bourse du groupe ; chaque famille de l'étal en entité, chaque article en
 *  bouton qui en met une unité au panier, son prix au libellé, pressé quand le panier en tient ; le panier, chaque ligne
 *  en bouton qui en ôte une unité, et le paiement de son total ; chaque héros et ses possessions, chacune en bouton qui la
 *  met au lot ou l'en retire, son gain au libellé ; puis la vente du lot. */
function echoppe(p: Projection): Element[] {
  const m = p.marchand;
  if (!m) return [];
  return [
    puce('bourse', t('ecran.bourse'), formatMoney(m.bourse)),
    ...m.etal.map((f): Entite => ({
      type: 'entite', id: `etal/${f.id}`, ton: 'neutre', nom: f.nom,
      elements: f.articles.map((a) => {
        const nom = a.recoursDeGuilde ? t('mf.guildeArticleARechercher', { article: a.nom }) : a.nom;
        return boutonDeGeste(a.id, avecCout(nom, a.prix && { prix: a.prix }), a.ajouter.geste, a.ajouter.refus, a.auPanier > 0);
      }),
    })),
    {
      type: 'entite', id: 'panier', ton: 'neutre', nom: t('ecran.echoppe.panier'),
      elements: [
        ...m.panier.lignes.map((l) => boutonDeGeste(l.id, avecCout(t('ecran.echoppe.ligne', { nom: l.nom, qty: l.qty }), l.sousTotal && { prix: l.sousTotal }), l.oter, null)),
        boutonDeGeste('payer', t('ecran.echoppe.payer', { total: formatMoney(m.panier.total) }), m.panier.payer.geste, m.panier.payer.refus),
      ],
    },
    ...m.vente.heros.map((h): Entite => ({
      type: 'entite', id: `vente/${h.id}`, ton: 'neutre', nom: h.nom,
      elements: h.possessions.map((o) => boutonDeGeste(o.uid, avecCout(o.nom, { prix: o.gain }), o.basculer, o.refus, o.auLot)),
    })),
    boutonDeGeste('vendre', t('ecran.echoppe.vendre', { total: formatMoney(m.vente.total) }), m.vente.vendre.geste, m.vente.vendre.refus),
  ];
}

type Voyage = NonNullable<Projection['voyage']>;

/** La teinte de chaque moment du jour : celle de son ciel (`ciel-…`) et de sa brume (`brume-…`). */
const TEINTE_DU_MOMENT = { aube: 'aube', matin: 'jour', midi: 'jour', apresmidi: 'jour', crepuscule: 'soir', soir: 'nuit', nuit: 'nuit' } as const satisfies Record<DayPhaseId, string>;
type Teinte = (typeof TEINTE_DU_MOMENT)[DayPhaseId];

/** La couche de chaque météo du jour ; `null` : un temps qui ne se voit pas. */
const COUCHE_DE_LA_METEO: Record<NonNullable<Voyage['meteo']>['id'], IdDeCouche | null> = {
  sec: null, beau: null, pluie: 'meteo-pluie', 'pluie-diluvienne': 'meteo-pluie-diluvienne', neige: 'meteo-neige', blizzard: 'meteo-blizzard',
};

/** Le pictogramme de chaque météo du jour. */
const ICONE_DE_LA_METEO: Record<NonNullable<Voyage['meteo']>['id'], IconId> = {
  sec: 'meteo/sec', beau: 'meteo/beau', pluie: 'meteo/pluie', 'pluie-diluvienne': 'meteo/pluie-diluvienne', neige: 'meteo/neige', blizzard: 'meteo/blizzard',
};

/** La lumière des plans de terre à la teinte `t` : leurs couleurs au jour, leurs silhouettes sinon. */
const lumiere = (t: Teinte) => (t === 'jour' ? 'jour' : 'ombre');

/** Le relief de la voie `voie` du plus lointain au plus proche, à la lumière de la teinte `t` et sa brume entre ses
 *  plans : à terre les montagnes, les collines, la lisière et la route ; l'eau sous sa brume basse. */
const reliefDeLaVoie = (voie: Voyage['voie'], t: Teinte): IdDeCouche[] => {
  const l = lumiere(t);
  return voie === 'terrestre'
    ? [`relief-montagnes-${l}`, `brume-haute-${t}`, `relief-collines-${l}`, `brume-basse-${t}`, `relief-lisiere-${l}`, `relief-route-${l}`]
    : [voie === 'fluvial' ? 'relief-fleuve' : 'relief-mer', `brume-basse-${t}`];
};

/** Ce qui ferme un paysage sur la voie `voie` à la teinte `t` : le premier plan à terre, la météo `meteo` du jour, la
 *  vignette. */
const avantDuPaysage = (voie: Voyage['voie'], t: Teinte, meteo: Voyage['meteo'] | undefined): IdDeCouche[] => {
  const couche = meteo && COUCHE_DE_LA_METEO[meteo.id];
  return [...(voie === 'terrestre' ? [`avant-foret-${lumiere(t)}` as const] : []), ...(couche ? [couche] : []), 'voile-coins'];
};

/** L'équipage d'un trajet, qui nomme sa couche (`equipage-…`) et celle de sa lanterne (`lanterne-…`). */
type Equipage = 'pied' | 'monture' | 'attelage' | 'barge' | 'navire';

/** L'équipage du trajet : le navire en mer, la barge au fleuve ; sur la route, les marcheurs, les cavaliers ou l'attelage. */
const equipage = (v: Voyage): Equipage => (v.voie === 'maritime' ? 'navire' : v.voie === 'fluvial' ? 'barge' : v.mode.id === 'pied' ? 'pied' : v.mode.id === 'monture' ? 'monture' : 'attelage');

/** L'objet du temps d'une scène : `ciel`, la couche du ciel de son arche ; `moment`, ce qui se dit du moment ; `meteo`,
 *  le pictogramme de la météo du jour (`null` : sans) ; `jourDeRoute`, le jour du trajet (`null` : hors d'un trajet). */
type Temps = { ciel: IdDeCouche; moment: string; meteo: IconId | null; jourDeRoute: number | null };

/** La tête d'une scène du monde à l'heure `heure` (`Projection.temps`) : son paysage, ses couches de la plus lointaine
 *  à la plus proche ; puis son objet du temps : le ciel du moment dans son arche, le jour de la semaine (hors d'un
 *  intercalaire), la date impériale et le jour de route, le pictogramme de la météo et ce qui se dit du moment. */
function scene(heure: Projection['temps'], couches: IdDeCouche[], temps: Temps): Element[] {
  const semaine = heure.date.semaine?.nom;
  const date = jourImperial(heure.date);
  const route = temps.jourDeRoute === null ? null : temps.jourDeRoute === 1 ? t('ecran.voyage.premierJour') : t('ecran.voyage.jourDeRoute', { jour: temps.jourDeRoute });
  return [
    { type: 'paysage', id: 'scene/paysage', paysage: couches } satisfies Paysage,
    { type: 'paysage', id: 'scene/ciel', paysage: [temps.ciel] } satisfies Paysage,
    ...(semaine ? [ligne('scene/jour', semaine)] : []),
    ligne('scene/date', route ? t('ecran.voyage.date', { date, route }) : date),
    ...(temps.meteo ? [{ type: 'icone', id: 'scene/meteo', icone: temps.meteo } satisfies Icone] : []),
    ligne('scene/moment', temps.moment),
  ];
}

/** Le paysage du trajet au moment `moment` : le ciel du moment, le relief de la voie, l'équipage, sa lanterne quand le jour baisse, puis ce
 *  qui ferme le paysage. */
function paysageDuVoyage(v: Voyage, moment: DayPhaseId): IdDeCouche[] {
  const t = TEINTE_DU_MOMENT[moment];
  const e = equipage(v);
  return [`ciel-${t}`, ...reliefDeLaVoie(v.voie, t), `equipage-${e}`, ...(t === 'soir' || t === 'nuit' ? [`lanterne-${e}` as const] : []), ...avantDuPaysage(v.voie, t, v.meteo)];
}

/** Le paysage d'une halte : la nuit sur son relief, le toit de la nuit (le feu du campement, les fenêtres d'un logis,
 *  le bord et ses lanternes sur l'eau du trajet `v`, la mer hors d'un trajet), puis ce qui ferme le paysage. */
function paysageDeLaHalte(toit: Repos['toit'], v: Voyage | null): IdDeCouche[] {
  const voie = toit === 'bord' ? (v?.voie === 'fluvial' ? 'fluvial' : 'maritime') : 'terrestre';
  const bord = voie === 'fluvial' ? 'barge' : 'navire';
  const halte: IdDeCouche[] = toit === 'bord' ? [`equipage-${bord}`, `lanterne-${bord}`] : [toit === 'campement' ? 'halte-feu' : 'halte-toit'];
  return ['ciel-nuit', ...reliefDeLaVoie(voie, 'nuit'), ...halte, ...avantDuPaysage(voie, 'nuit', v?.meteo)];
}

/** La frise du trajet, en plan d'une seule ligne : le départ nommé, chaque nuit passée en route à sa distance, sans nom,
 *  qui porte le croissant de la nuit passée, là où est le groupe (`ici`, en `reussite`, sans nom), l'arrivée nommée ; la
 *  route faite en `alerte`, celle qui reste en `neutre` ; sans décor (`DECOR_DU_PLAN_VIDE`). */
function friseDuVoyage(v: Voyage): Plan {
  const point = (id: string, nom: string, km: number, ton: Ton, elements: Element[] = []): Plan['points'][number] => ({ type: 'point', id, nom, x: v.km > 0 ? km / v.km : 1, y: 0, ton, elements });
  const nuit: Icone = { type: 'icone', id: 'nuit', icone: 'voyage/nuit-passee' };
  const faits = [point('depart', v.de, 0, 'neutre'), ...v.journees.map((j, i) => point(`nuit/${i}`, '', j.jusqua, 'neutre', [nuit])), point('ici', '', v.fait, 'reussite')];
  const points = [...faits, point('arrivee', v.vers, v.km, 'neutre')];
  return { type: 'plan', id: 'voyage/frise', cadre: null, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [], symbole: LARGEUR_DU_SYMBOLE, decor: DECOR_DU_PLAN_VIDE, esquisse: null, surligne: null, points, traits: points.slice(1).map((p, i) => ({ id: p.id, de: points[i].id, vers: p.id, ton: i < faits.length - 1 ? 'alerte' : 'neutre' })) };
}

/** La carte du trajet, en plan mis en page sur ses deux bouts : chaque lieu que la carte montre, nommé s'il est le
 *  départ ou l'arrivée du trajet, l'arrivée en `reussite`, chaque route
 *  en `neutre` ; quand elle montre les deux bouts du trajet, là où est le groupe sur sa route (`ici`, en `alerte`) et
 *  la part faite de cette route en `alerte` ; le décor de la carte. */
function carteDuVoyage(v: Voyage): Plan {
  const lieu = (id: string) => v.carte.lieux.find((l) => l.id === id);
  const [de, vers] = [lieu(v.depart), lieu(v.arrivee)];
  const part = v.km > 0 ? v.fait / v.km : 1;
  const nom = (id: string) => (id === v.depart ? v.de : id === v.arrivee ? v.vers : '');
  const lieux = v.carte.lieux.map((l) => pointDuLieu(v.carte, l, `lieu/${l.id}`, nom(l.id), l.id === v.arrivee ? 'reussite' : 'neutre', []));
  const routes = v.carte.routes.filter((r) => r.route !== v.route).map((r) => ({ id: r.route, de: `lieu/${r.de}`, vers: `lieu/${r.vers}`, ton: 'neutre' as const }));
  if (!de || !vers) return { type: 'plan', id: 'voyage/carte', points: lieux, traits: routes, ...miseEnPageDeLaCarte(v.carte), symbole: v.carte.symbole, decor: v.carte.decor, esquisse: null, surligne: null };
  return {
    type: 'plan', id: 'voyage/carte',
    points: [...lieux, { type: 'point', id: 'ici', nom: '', x: de.x + (vers.x - de.x) * part, y: de.y + (vers.y - de.y) * part, ton: 'alerte', elements: [] }],
    traits: [...routes, { id: 'reste', de: 'ici', vers: `lieu/${v.arrivee}`, ton: 'neutre' }, { id: 'fait', de: `lieu/${v.depart}`, vers: 'ici', ton: 'alerte' }],
    ...miseEnPageDeLaCarte(v.carte),
    symbole: v.carte.symbole,
    decor: v.carte.decor,
    esquisse: null,
    surligne: null,
  };
}

/** Les décisions du bord se présentent aussi à quai, après clôture du trajet. Seule
 *  la fenêtre qui tient la main reçoit ses éléments, sans anticiper la suivante. */
function incidentDeNavigation(etat: Jeu, cle: string): Element[] {
  if (cle === 'relacheATerre' && etat.pendingShoreLeave) {
    return [ligne('relache/port', etat.pendingShoreLeave.to.label)];
  }
  const conseil = etat.pendingCouncil;
  if (cle === 'conseil' && conseil) {
    if (conseil.phase === 'choix') {
      const n = semainesDuConseil(etat);
      return [puce('conseil/solde', t('crew.soldeDue', { n, s: n > 1 ? 's' : '' }), formatMoney(fromBrass(n * conseil.wageBrass)))];
    }
    const { delta, before, after } = conseil;
    return [
      ...(delta !== undefined && before !== undefined && after !== undefined
        ? [ligne('conseil/moral', t('crew.moraleDelta', { delta: avecSigne(delta), before, after }))] : []),
      ...(conseil.results ?? []).map((r, i) => ligne(`conseil/facteur/${i}`,
        [r.label, ...(r.issue ?? []).map((l) => redigerSansRattache(l))].filter(Boolean).join(t('ecran.separateur')), r.tone)),
    ];
  }
  return [];
}

/** Un seul enjeu pour toute la bande, sauf si ses postes le détaillent déjà. Le choix sans jet a lui
 *  aussi un porteur dont il faut respecter la visibilité avant de lire les valeurs du catalogue. */
function annoncesDeLEtape(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string, jets: Projection['jets']): Element[] {
  const pc = etat.pendingCascade;
  const e = pc?.participants[pc.cursor];
  if (cle !== 'cascade' || !e) return [];
  const vapeur = e.kind === 'mer-fuite-de-vapeur';
  const navigation = vapeur || e.kind === 'fleuveChoixDObstacle' || e.kind === 'fleuvePerilNavigation' || e.kind === 'fleuveDetectionDePeril';
  const ref = e.stake && 'key' in e.stake ? e.stake : undefined;
  const enjeu = ref && (navigation || ref.key.dataset === 'flux')
    && (!e.actorId || porteurEnVue(etat, e.actorId))
    && !e.participants?.some((p) => !porteurEnVue(etat, p.id))
    && !jets.some((j) => j.lignes.some((l) => l.etat === 'masque' || l.porteurHorsDeVue || (l.genre === 'test' && l.poste?.enjeux?.length)))
    ? interpolerLEnjeu(ref, texteDeLEnjeu(ref.key, catalogueDu(etat))?.texte) : undefined;
  if (navigation) {
    return [
      { type: 'icone', id: vapeur ? 'voyage/fuite' : 'voyage/peril', icone: vapeur ? 'voyage/navire-a-voile' : 'nautique/bois-flottant' },
      ...(enjeu ? [ligne('voyage/enjeu', enjeu, 'alerte')] : []),
      ...(e.options ?? []).flatMap((o) => o.detail ? [ligne(`peril/${o.key}`, [o.label, o.detail].join(t('ecran.separateur')))] : []),
    ];
  }
  return enjeu ? [ligne('cascade/enjeu', enjeu, 'alerte')] : [];
}

/** Le trajet en cours (`Projection.voyage`) : hors d'une halte, qui tient la sienne (`nuitDuRepos`), la tête de sa scène
 *  (`scene` : son paysage, le ciel du moment, le jour de route, la météo et le moment du jour, un jour de route par
 *  nuit passée en route) ; puis le titre de sa carte et sa carte (`carteDuVoyage`), la distance qui reste avant l'arrivée dans son unité,
 *  le choix de sa cadence, celle qu'il joue pressée, et sa frise (`friseDuVoyage`). */
function voyage(p: Projection): Element[] {
  const v = p.voyage;
  if (!v) return [];
  const dernier = v.journees[v.journees.length - 1];
  const m = p.temps.moment;
  const moment = v.meteo ? t('ecran.voyage.moment', { moment: m.nom, meteo: v.meteo.nom.toLocaleLowerCase('fr') }) : m.nom;
  const temps: Temps = { ciel: `arche-${m.id}`, moment, meteo: v.meteo && ICONE_DE_LA_METEO[v.meteo.id], jourDeRoute: v.journees.length + 1 };
  return [
    ...(p.repos ? [] : scene(p.temps, paysageDuVoyage(v, m.id), temps)),
    ligne('voyage/titre', t('ecran.voyage.titre', { arrivee: v.vers })),
    carteDuVoyage(v),
    ...evenementsDeRoute(v.evenements),
    ...(dernier ? navigationDuJour(dernier, true) : []),
    puce('voyage/reste', t(`distance.${v.unite}`), String(Math.round(v.km - v.fait))),
    ...(v.cadences.length ? [{
      type: 'choix', id: 'voyage/cadence', ton: 'neutre', libelle: t('ecran.voyage.cadence'), focus: false, refus: null,
      valeurs: v.cadences.map((c) => boutonDeGeste(c.cadence, t(`ecran.cadence.${c.cadence}`), c.geste, null, c.cadence === v.cadence)),
    } satisfies Choix] : []),
    friseDuVoyage(v),
  ];
}

/** Le marché de cargaison ouvert (`Projection.marche`) : la bourse, chaque offre en entité, son Enc disponible, son prix
 *  par Enc, la qualité de son vin ou son évaluation, puis le bouton qui en compose l'achat, pressé quand il se compose,
 *  et son estimation (le porteur, l'Enc et la conclusion de l'achat en composition sont des réglages de la fenêtre) ;
 *  chaque lot des porteurs du groupe en entité, son porteur et son Enc, son prix de base, sa vente, son bradage, puis
 *  son transfert vers un porteur co-localisé. */
function marche(p: Projection): Element[] {
  const m = p.marche;
  if (!m) return [];
  const enc = (n: number) => t('ecran.marche.enc', { enc: n });
  const marchandage = m.marchandage
    ? t('ecran.marche.testeur', { nom: m.marchandage.nom, valeur: m.marchandage.valeur })
    : t('ecran.marche.sansMarchandeur');
  const parEnc = (prix: Money) => puce('prix', t('ecran.marche.prix'), t('ecran.marche.parEnc', { prix: formatMoney(prix) }));
  return [
    puce('marche/lieu', t('ecran.marche.lieu'), m.lieu),
    puce('bourse', t('ecran.bourse'), formatMoney(m.bourse)),
    puce('marche/stock', t('ecran.marche.stock'), enc(m.offres.reduce((n, o) => n + o.dispo, 0))),
    puce('marche/charge', t('ecran.marche.charge'), enc(m.cargaison.flatMap((c) => c.lots).reduce((n, l) => n + l.enc, 0))),
    puce('marche/marchandage', t('ecran.marche.marchandage'), marchandage),
    ...(m.production.length ? [puce('marche/production', t('ecran.marche.production'), m.production.join(', '))] : []),
    ...(m.demande.length ? [puce('marche/demande', t('ecran.marche.demande'), m.demande.join(', '))] : []),
    ...m.porteurs.map((c) => puce('marche/porteur/' + c.id, t('ecran.marche.porteur'), t('valeur.porteur', { nom: c.nom, libre: c.libre, capacite: c.capacite }))),
    ...(!m.offres.length ? [ligne('marche/vide', t('ecran.marche.vide'), 'neutre',
      m.chanceDeMarchand === null ? null : t('ecran.marche.chance', { chance: m.chanceDeMarchand }))] : []),
    ...m.offres.map((o): Entite => ({
      type: 'entite', id: `offre/${o.id}`, ton: 'neutre', nom: o.nom,
      elements: [
        puce('dispo', t('ecran.marche.dispo'), enc(o.dispo)),
        parEnc(o.prixParEnc),
        ...(o.qualite ? [{ ...puce('qualite', t('ecran.marche.qualite'), o.qualite.fiable ? o.qualite.nom : t('ecran.marche.incertaine', { qualite: o.qualite.nom })), ton: o.qualite.fiable ? 'neutre' : 'alerte' } satisfies Puce] : []),
        ...(o.evaluer ? [boutonDuNoyau('evaluer', { ...o.evaluer, libelle: t('ecran.marche.evaluer') })] : []),
        puce('estimation', t('ecran.marche.estimation', { enc: o.acheter.enc }), formatMoney(o.acheter.estimation)),
        ...(o.acheter.compose && o.acheter.refus ? [ligne('refus', o.acheter.refus, 'alerte')] : []),
        boutonDeGeste('acheter', t('ecran.marche.acheter'), o.acheter.geste, null, o.acheter.compose),
      ],
    })),
    ...m.cargaison.flatMap((c) => c.lots.map((l): Entite => ({
      type: 'entite', id: `lot/${l.uid}`, ton: 'neutre', nom: l.nom,
      elements: [
        puce('porteur', c.nom, enc(l.enc)),
        puce('quantite', t('ecran.marche.quantite'), enc(l.enc)),
        parEnc(l.prixParEnc),
        ...(l.devis && !l.vendre.refus ? [
          puce('estimation', t('ecran.marche.vente'), formatMoney(l.devis.estimation)),
          puce('acheteur', t('ecran.marche.acheteur'), t(l.devis.ragot ? 'ecran.marche.ragot' : 'ecran.marche.cible', { cible: l.devis.cible })),
          puce('marchandage', t('ecran.marche.marchandage'), marchandage),
        ] : []),
        puce('braderie', t('ecran.marche.braderie'), l.devis?.braderie && !l.brader.refus ? formatMoney(l.devis.braderie) : l.brader.refus),
        boutonDuNoyau('vendre', { ...l.vendre, libelle: t('ecran.marche.vendre') }),
        boutonDuNoyau('brader', { ...l.brader, libelle: t('ecran.marche.brader') }),
        formulaireDuNoyau('deplacer', t('ecran.marche.deplacer'), { geste: { verbe: l.deplacer.geste.verbe, args: [l.uid] }, refus: l.deplacer.refus }, l.deplacer.refus ? [] : [
          saisieDeValeurs('vers', t('ecran.marche.vers'), l.deplacer.vers.map((p, i) => ({ libelle: t('valeur.porteur', { nom: p.nom, libre: p.libre, capacite: p.capacite }), valeur: p.id, refus: null, presse: i === 0 }))),
          { type: 'saisieNombre', id: 'encombrement', ton: 'neutre', nom: 'encombrement', optionnel: false, libelle: t('ecran.marche.aDeplacer'), valeur: l.deplacer.enc, min: 1, max: l.deplacer.max, pas: 1 },
        ]),
      ],
    }))),
  ];
}

/** L'élément `e` refait par `f`, ses enfants d'abord (les éléments d'une entité, les valeurs d'un choix, les éléments
 *  des points d'un plan), à toute profondeur. */
export function refaire(e: Element, f: (x: Element) => Element): Element {
  const parEnfant = (x: Element) => refaire(x, f);
  if (e.type === 'entite') return f({ ...e, elements: e.elements.map(parEnfant) });
  if (e.type === 'choix' || e.type === 'liste') return f({ ...e, valeurs: e.valeurs.map(parEnfant).filter((x): x is Bouton => x.type === 'bouton') });
  if (e.type === 'plan') return f({ ...e, points: e.points.map((p) => ({ ...p, elements: p.elements.map(parEnfant) })) });
  return f(e);
}

/** Les clés des choix de fenêtre (`fenetreChoisir`) que jouent les boutons de `elements`, à toute profondeur
 *  (`refaire`) : un choix que le corps porte ne se redessine ni en réglage ni en geste. */
function choixPortes(elements: readonly Element[]): Set<string> {
  const cles = new Set<string>();
  elements.forEach((e) => refaire(e, (x) => {
    if (x.type === 'bouton' && 'type' in x.jeu && x.jeu.type === VERBE_DE_CHOIX) cles.add(cleDuGeste({ verbe: VERBE_DE_CHOIX, fenetre: x.jeu.args[0] as FenetreAChoix, axe: x.jeu.args[1] as AxeDuChoix }));
    return x;
  }));
  return cles;
}

/** Le refus du siège local pour le jeu `jeu` (`refusDuSiege`) : celui de son verbe, le premier d'une suite ; `null`
 *  pour un jeu de l'hôte. */
function refusDuSiegeAuJeu(etat: Jeu, jeu: JeuDeLHote): string | null {
  if ('type' in jeu) return refusDuSiege(etat, jeu);
  return 'suite' in jeu ? jeu.suite.reduce<string | null>((r, a) => r ?? refusDuSiege(etat, a), null) : null;
}

/** L'élément `e` refusé d'abord au siège local qui ne joue pas son geste (`refusDuSiege`, #5298), comme son clic : un
 *  bouton, par son jeu ; un formulaire, par son verbe et ses saisies fixes à leur position ; un choix dont le siège
 *  refuse toutes les valeurs, par ce refus. */
function auSiege(etat: Jeu, e: Element): Element {
  switch (e.type) {
    case 'bouton': return { ...e, refus: refusDuSiegeAuJeu(etat, e.jeu) ?? e.refus };
    case 'formulaire': return { ...e, refus: refusDuSiege(etat, { type: e.verbe, args: e.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined)) }) ?? e.refus };
    case 'choix':
    case 'liste': {
      const refus = e.valeurs.map((v) => refusDuSiegeAuJeu(etat, v.jeu));
      const commun = refus.length && refus.every((r) => r !== null) ? refus[0] : null;
      return { ...e, refus: commun ?? e.refus };
    }
    default: return e;
  }
}

/** Le patient du soin en attente (`fenetreDuSoin`) ; le soigneur est celui qui tient la fenêtre et jette. */
function patientDuSoin(etat: Jeu): Element[] {
  const f = fenetreDuSoin(etat);
  return f ? [ligne('soin', t('ecran.soin.patient', { patient: garanti(nomEnVue(etat, f.patientId), f.patientId, 'patient du soin') }))] : [];
}

/** Le texte du document remis (`documentEnVue`) ; son titre est celui de la fenêtre. */
function texteDuDocument(etat: Jeu): Element[] {
  const doc = documentEnVue(etat);
  return doc ? [ligne('lecture', redigerLeDocument(doc).texte)] : [];
}

/** La victoire en attente, telle que son récit la dit (`recitDeLaFenetre`) : la suite de son titre, une ligne par
 *  morceau, ses pertes, puis ses vaincus ; le butin, le dépeçage et la sortie restent les gestes de la fenêtre. */
function victoire(etat: Jeu): Element[] {
  const r = etat.pendingVictory ? recitDeLaFenetre(etat) : null;
  return r ? [...r['recit.titre'].flatMap((e) => e.elements), ...r['recit.pertes'], ...r['recit.vaincus'].filter((e) => e.type === 'ligne')] : [];
}

/** Le Sauvetage par le Destin en attente : ce qui emporte le héros, ce qu'il subit sans sacrifice au détail (sa mort, ou
 *  le coup ou le sort avant les Dégâts), et ses Points de Destin. */
function destinEnJeu(etat: Jeu, cle: string): Element[] {
  const p = etat.pendingFateSave;
  const heros = p && porteurParId(etat, p.heroId);
  if (!heros) return [];
  const [enjeu, refus] = p.source === 'avantLesDegats'
    ? [t(`ecran.destin.avantLesDegats.${p.suite.mode}`), t(`ecran.destin.refus.avantLesDegats.${p.suite.mode}`)]
    : [t(`ecran.destin.${p.source}`), t('ecran.destin.refus')];
  return [ligne(`${cle}/enjeu`, enjeu, 'alerte', refus), puce(`${cle}/points`, t('ecran.destin'), String(heros.fate ?? 0))];
}

/** Le libellé d'un besoin de privation sur sa puce. */
const LIBELLE_DE_PRIVATION = {
  faim: 'prov.faim', soif: 'prov.soif', froid: 'exp.labelFroid', chaleur: 'exp.labelChaleur', air: 'suff.libelle',
} as const satisfies Record<Extract<FaitVisible, { genre: 'privation' }>['besoin'], MsgKey>;

/** La puce d'une désignation : l'option retenue pour l'emplacement de carrière, le composant et son Sort, la personne
 *  désignée. LDB 09 l.34-44 ; LDB 46 l.113 ; VDM 10 l.327 */
function puceDeDesignation(d: Extract<FaitVisible, { genre: 'designation' }>['designe'], cle: string, ton: Ton): Puce {
  switch (d.quoi) {
    case 'creneau': return puce(cle, 'competence' in d ? refLabel('skills', d.competence) : refLabel('talents', d.talent), t('ecran.designation.creneau'), null, ton);
    case 'composant': return puce(cle, d.objet.nom, t('ecran.designation.composant', { spell: refLabel('spells', d.sort) }), null, ton);
    case 'personne': return puce(cle, t('ecran.designation.personne'), d.personne.nom, null, ton);
  }
}

/** La puce d'un fait que révèle l'étape courante, sous l'espace `cle`, au ton de son fait (`tonDuFait`). */
type FaitVisible<F = FaitApplique> = F extends FaitApplique ? Omit<F, 'camp'> : never;
function puceDuFait(etat: Jeu, cle: string, f: FaitVisible, i: number, ton: Ton): Puce {
  switch (f.genre) {
    case 'localisation': return puce(`${cle}/localisation`, t('ecran.critique.localisation'), locationLabel(f.valeur, porteurParId(etat, f.cible)?.bodyShape), null, ton);
    case 'blessures': return puce(`${cle}/blessures/${i}`, t('ecran.jauge.blessures'), avecSigne(f.valeur), null, ton);
    case 'avantage': return puce(`${cle}/avantage/${i}`, libelleDeLUnite('nom', undefined, f.unite), avecSigne(f.valeur), null, ton);
    case 'etat': return puce(`${cle}/etat/${f.id}/${i}`, conditionLabel(f.id), avecSigne(f.valeur), null, ton);
    case 'psychologie': return 'trauma' in f
      ? puce(`${cle}/psychologie/${f.trauma}/${i}`, t('rf.nightmaresLabel'), avecSigne(f.valeur), null, ton)
      : puce(`${cle}/psychologie/${f.id}/${i}`, refLabel('psychologies', { id: f.id }), avecSigne(f.valeur), null, ton);
    case 'privation': return puce(`${cle}/privation/${f.besoin}/${i}`, t(LIBELLE_DE_PRIVATION[f.besoin]),
      'souffle' in f ? t('ecran.privation.souffle', { s: f.souffle })
        : 'roundsAvantMort' in f ? t('ecran.privation.roundsAvantMort', { n: f.roundsAvantMort, s: pluriel(f.roundsAvantMort) })
        : avecSigne(f.valeur), null, ton);
    case 'sequelle': {
      const fiches = f.fiches.map(({ fiche }) => traumaFicheById(fiche));
      const detail = fiches.flatMap((x) => (x.desc ? [x.desc] : [])).join('\n\n');
      return puce(`${cle}/sequelle/${i}`, listeEt(fiches.map(libelleDeSequelle)), locationLabel(f.localisation, f.forme), (f.valeur > 0 && detail) || null, ton);
    }
    case 'maladie': return puce(`${cle}/maladie/${f.id}/${i}`, refLabel('maladies', { id: f.id }),
      f.issue === 'gangrene' && f.perdue ? t('ecran.maladie.gangrene.perdue') : t(`ecran.maladie.${f.issue}`), null, ton);
    case 'mutation': return puce(`${cle}/mutation/${f.id}/${i}`, refLabel('mutations', { id: f.id }),
      f.duree && !('parRound' in f.duree) ? texteDeDuree(f.duree) : t('ecran.mutation.acquise'), null, ton);
    case 'monture': return puce(`${cle}/monture/${i}`, t('ecran.monture'), avecSigne(f.valeur), f.monture.nom, ton);
    case 'dureeDeMaladie': return puce(`${cle}/dureeDeMaladie/${f.id}/${i}`, refLabel('maladies', { id: f.id }), t('ecran.maladie.jours', { n: avecSigne(f.valeur) }), null, ton);
    case 'aideMedicale': return puce(`${cle}/aideMedicale/${i}`, t('ecran.aideMedicale'), null, null, ton);
    case 'ivresse': return puce(`${cle}/ivresse/${i}`, t('ecran.ivresse'), avecSigne(penaliteDIvresse(f.total)), null, ton);
    case 'corruption': return puce(`${cle}/corruption/${i}`, t('ecran.corruption'), avecSigne(f.valeur), null, ton);
    case 'argent': return puce(`${cle}/argent/${i}`, t('ecran.argent'), avecSigne(f.valeur, (v) => formatMoney(fromBrass(v))), null, ton);
    case 'standing': return puce(`${cle}/standing/${i}`, t('ecran.standing'), libelleDuStatut(f.statut), null, ton);
    case 'trainDeVie': return puce(`${cle}/trainDeVie/${i}`, t('ecran.trainDeVie'), `−${formatMoney(fromBrass(-f.valeur))}`, null, ton);
    case 'gages': return puce(`${cle}/gages/${i}`, t('ecran.gages'), f.depart ? t('ecran.gages.depart') : formatMoney(fromBrass(f.valeur)), null, ton);
    case 'logement': return puce(`${cle}/logement/${i}`, t('ecran.logement'), f.depart ? t('ecran.logement.depart') : `−${formatMoney(fromBrass(-f.valeur))}`, null, ton);
    case 'mort': return puce(`${cle}/mort/${i}`, t('ecran.mort'), null, null, ton);
    case 'mortSuspendue': return puce(`${cle}/mortSuspendue/${i}`, t('ecran.mortSuspendue'), null, null, ton);
    case 'retrait': return puce(`${cle}/retrait/${f.raison}/${i}`, t(`ecran.retrait.${f.raison}`), null, null, ton);
    case 'reserve': return puce(`${cle}/reserve/${f.champ}/${i}`, t(RESERVES[f.champ].libelle), avecSigne(f.valeur), null, ton);
    case 'peche': return puce(`${cle}/peche/${i}`, t('ecran.peche'), avecSigne(f.valeur), null, ton);
    case 'px': return puce(`${cle}/px/${i}`, t('ecran.experience'), avecSigne(f.valeur), null, ton);
    case 'planDInvention': return puce(`${cle}/planDInvention/${i}`, refLabel('trappings', { id: f.ouvrage }),
      f.valeur === 1 ? avecSigne(f.bonus) : t('ecran.jet.echec'), null, ton);
    case 'effet': {
      const rangee = opRow(f.op);
      if (f.valeur === -1) return puce(`${cle}/effet/${f.op.op}/${i}`, rangee.t === 'ref' ? rangee.show : humanizeLevee(f.op), avecSigne(f.valeur), null, ton);
      const arme = f.arme?.nom ?? null;
      return rangee.t === 'ref' ? puce(`${cle}/effet/${f.op.op}/${i}`, rangee.show, f.envers?.nom ?? rangee.badge ?? null, arme, ton) : puce(`${cle}/effet/${f.op.op}/${i}`, rangee.text, null, arme, ton);
    }
    case 'prix': return puce(`${cle}/prix/${i}`, t(`ecran.prix.${f.sens}`), t('ecran.prix.pourcent', { variation: avecSigne(f.valeur) }), null, ton);
    case 'possession': return puce(`${cle}/possession/${i}`, libelleDeLObjetPossede(f.objet), avecSigne(f.valeur), null, ton);
    case 'jauge': return puce(`${cle}/jauge/${f.jauge}/${i}`, t(`ecran.jauge.${f.jauge}`), avecSigne(f.valeur), f.facteur?.nom ?? null, ton);
    case 'equipage': return puce(`${cle}/equipage/${i}`, t('ecran.bien.equipage'), avecSigne(f.valeur), f.role?.nom ?? null, ton);
    case 'chargement': return puce(`${cle}/chargement/${f.contenu}/${i}`, f.objet ? f.objet.nom : t('ecran.bien.eau'), avecSigne(f.valeur), f.porteur?.nom ?? null, ton);
    case 'amelioration': return puce(`${cle}/amelioration/${f.amelioration.id}/${i}`, f.amelioration.nom, avecSigne(f.valeur), null, ton);
    case 'designation': return puceDeDesignation(f.designe, `${cle}/designation/${f.designe.quoi}/${i}`, ton);
    case 'objet': return puce(`${cle}/objet/${i}`, 'armure' in f.objet ? t('ecran.objet.armure', { lieu: locationLabel(f.objet.armure, 'forme' in f ? f.forme : undefined) }) : f.objet.nom, t(`ecran.objet.${f.issue}`), null, ton);
  }
}

/** Ce que l'étape courante de la cascade révèle (fin de round, entrée de scène, mutation, Coup Critique…) : chacun de
 *  ses faits en puce (`faitsDeLEtape` : appliqués, ou prévus par sa fenêtre), puis ses lignes, qu'aucun fait ne lit. Un
 *  Critique désigné dit la prose de sa rangée, lue au Codex, sa rédaction au détail (AGENTS.md règle 5). */
function revelationDeLEtape(etat: Jeu): Element[] {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const r = etape?.reveal;
  if (!etape || !r) return [];
  return [
    ...faitsDeLEtape(etat, etape).map((f, i) => puceDuFait(etat, r.kind, f, i, tonDuFait(f))),
    ...r.lines.flatMap((l, i) => {
      const rangee = rangeeDuCritique(l);
      if (rangee) return [ligne(`${r.kind}/effet/${i}`, garanti(codexLookupById(rangee.category, rangee.id)?.desc, rangee.id, 'prose de la rangée de Critique au Codex'), 'neutre', redigerSansRattache(l))];
      const texte = redigerSansRattache(l);
      return texte === null ? [] : [ligne(`revelation/${i}`, texte, tonDeLEntree(l))];
    }),
  ];
}

/** La prose de la rangée qu'une entrée de Critique désigne, lue au Codex (AGENTS.md règle 5) ; le journal et le récit ne lèvent jamais. */
const proseDeLaRangee = (l: EntreeDuJournal): string | null => {
  const r = rangeeDuCritique(l);
  return r ? codexLookupById(r.category, r.id)?.desc ?? null : null;
};

/** La rangée de table qu'une entrée de Critique désigne ; aucune pour le marin qui encaisse à l'Équipage (MDG 13 l.584). */
function rangeeDuCritique(l: EntreeDuJournal) {
  switch (l.sorte) {
    case 'critique': case 'critiqueDeStructure': return l.critique.rangee;
    case 'critiqueDeNavire': return 'rangee' in l.critique ? l.critique.rangee : null;
    default: return null;
  }
}

/** Ce que l'étape courante de la cascade dit sans le révéler (`outcome` posé par son monteur : un affichage, le contexte
 *  d'un choix), chaque ligne à son ton ; une révélation le dit déjà (`revelationDeLEtape`). */
function issueDeLEtape(etat: Jeu): Element[] {
  const pc = etat.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  if (!etape || etape.reveal) return [];
  return (etape.outcome ?? []).flatMap((l, i) => { const texte = redigerLEntree(l.entree); return texte === null ? [] : [ligne(`issue/${i}`, texte, tonDeLEntree(l.entree))]; });
}

/** Le Mouvement de l'actif, `[restant, total]` : un jeton par case, en `reussite` tant qu'il reste, puis ce qui reste. */
const mouvementEnJetons = ([restant, total]: readonly [number, number]): Entite => ({
  type: 'entite', id: 'mouvement', ton: 'neutre', nom: t('ecran.jauge.mouvement'),
  elements: [
    ...Array.from({ length: total }, (_, i) => puce(`jeton/${i}`, t('ecran.jauge', { courant: i + 1, max: total }), null, null, i < restant ? 'reussite' : 'neutre')),
    ligne('reste', t('ecran.jauge', { courant: restant, max: total })),
  ],
});

/** L'actif du combat : son nom, son portrait, ses Blessures en jauge tant qu'il n'a pas ses emplacements rapides
 *  (`avecRapides` : ses Blessures se lisent alors sous son portrait dans l'ordre du tour, #6296), son Mouvement en
 *  jetons (`mouvementEnJetons`), puis son Avantage, son Action et chacun de ses États en puces. */
const actifDuCombat = (actif: NonNullable<Combat['actif']>, avecRapides: boolean): Entite => ({
  type: 'entite', id: actif.id, ton: 'neutre', nom: actif.nom,
  elements: [
    { type: 'portrait', id: 'portrait', combattant: actif.id },
    ...(avecRapides ? [] : [jauge('blessures', t('ecran.jauge.blessures'), actif.pb)]),
    mouvementEnJetons(actif.mouvement),
    puce('avantage', libelleDeLUnite('nom', undefined, actif.uniteDElan), String(actif.avantage)),
    puce('action', t('ecran.action'), t(`ecran.action.${actif.action}`), null, actif.action === 'libre' ? 'reussite' : 'neutre'),
    ...etatsEnPuces(actif.etats),
  ],
});

/** Ce que l'aperçu du premier clic dit : le Mouvement qu'il coûte, ou la cible qu'il vise (`nomEnVue`). */
function apercuDe(etat: Jeu, c: Combat): string | null {
  const a = c.apercu;
  if (!a) return null;
  if (a.cout !== null) return t('ecran.apercu', { cout: a.cout });
  const cible = a.cible === null ? null : nomEnVue(etat, a.cible);
  return cible ? t('ecran.apercu.cible', { cible }) : null;
}

/** Les parts de l'économie du tour montrées en emplacements fixes : les plaques de l'Action et le coin du tour. */
const EMPLACEMENTS_FIXES: ReadonlySet<string> = new Set(['action', 'aucun']);

/** Le nom court de la pastille de l'offre par candidat d'action `id` : sa clé `ecran.offre.<id>`. */
function nomDePastille(id: string): string {
  const cle = `ecran.offre.${id}`;
  return garanti(estUneCle(cle) ? t(cle) : null, id, 'nom court de l’offre');
}

/** La fiche du sort `id` montrée au survol de ce qui le lance : son nom, puis une ligne « libellé : valeur » par fait
 *  que sa donnée porte, la part de l'économie du tour `cout` qu'il prend d'abord. */
function ficheDuSort(id: string, cout: (typeof ACTIONS)[number]['coutAction']): string {
  const s = garanti(findSpellById(id), id, 'sort de la fiche');
  const faits: [string, string | null][] = [
    [t('codex.fiche.cout2'), t(`ecran.economie.${cout}`)],
    [t('codex.fiche.niveauDIncantation'), s.cn == null ? null : String(s.cn)],
    [t('codex.fiche.portee'), s.range ? formatSpellRange(s.range) : null],
    [t('codex.fiche.cible'), s.target ? formatSpellTarget(s.target) : null],
    [t('codex.fiche.duree'), s.duration ? formatSpellDuration(s.duration) : null],
  ];
  return [s.label, ...faits.flatMap(([libelle, valeur]) => (valeur === null ? [] : [`${libelle} : ${valeur}`]))].join('\n');
}

/** La touche d'une offre de la barre, par l'id de son action ; une autre n'en a pas. */
const TOUCHES_DES_OFFRES: Partial<Record<string, Touche>> = { 'fin-de-tour': 'fin_de_tour' };

/** L'action d'une offre de la barre, par son id. */
const actionDeLOffre = (id: string) => garanti(ACTIONS.find((a) => a.id === id), id, 'action de l’offre');

/** Le choix d'une part de l'économie du tour `e`, de ses boutons, en `alerte` quand l'un est pressé. */
function partDuTour(e: (typeof ACTIONS)[number]['coutAction'], valeurs: Bouton[]): Choix {
  const dessin: IconId | undefined = (DESSINS_DES_PARTS as Partial<Record<string, IconId>>)[e];
  return {
    type: 'choix', id: `economie/${e}`, ton: valeurs.some((b) => b.presse) ? 'alerte' : 'neutre', libelle: t(`ecran.economie.${e}`), focus: false, refus: null, valeurs,
    ...(dessin ? { icone: dessin } : {}),
  };
}

/** La fin du tour d'un combat en cours dont la barre n'est pas ouverte : fermée de la `raison` de la barre, sans suite. */
function finDuTourFermee(raison: string): Choix {
  const fin = actionDeLOffre('fin-de-tour');
  return partDuTour('aucun', [{
    type: 'bouton', id: fin.id, libelle: fin.label, jeu: { suite: [] }, presse: false, focus: false, detail: null, touche: TOUCHES_DES_OFFRES[fin.id] ?? null, refus: raison, icone: fin.icon,
  }]);
}

/** Les offres de l'actif, chacune un bouton qui joue son geste (`Offre.geste`), au dessin de son action, pressée quand
 *  elle est armée ; rangées par la part de l'économie du tour qu'elles prennent, chaque part un choix qui la nomme une
 *  fois, au dessin de sa part (`DESSINS_DES_PARTS`), en `alerte` quand l'une de ses offres est armée, celles qui n'en
 *  prennent aucune (la fin du tour) sous le tour. Les parts aux emplacements fixes (`EMPLACEMENTS_FIXES`) gardent leurs
 *  offres fermées, refusées avec leur raison ; une autre part ne porte que ses offres ouvertes et n'est pas projetée sans
 *  elles. Une offre qui s'offre par candidat (le sort, l'arme, l'attaque de trait) est un choix à elle, au dessin de son
 *  action, de son nom court (`nomDePastille`), en `alerte` quand l'un de ses candidats est armé, sous sa part, en liste au-delà de `CHOIX_EN_BOUTONS`
 *  candidats ouverts : chaque candidat ouvert un bouton qui le nomme et joue son geste ; sans candidat ouvert, elle n'est
 *  pas projetée. Une offre sans geste, dont la case attend un paramètre que seule la console choisit, n'a pas de bouton.
 *  Hors de la barre ouverte, un combat en cours ne porte que la fin du tour fermée (`finDuTourFermee`). */
function offresDuCombat(c: Combat): Choix[] {
  if (c.offres === null) return c.fin === null && c.barre.raison !== null ? [finDuTourFermee(c.barre.raison)] : [];
  const offres = c.offres.liste.filter((o) => o.geste || o.candidats.some((k) => k.geste));
  const action = (o: (typeof offres)[number]) => actionDeLOffre(o.id);
  const jeuDe = (g: GesteDuNoyau): Bouton['jeu'] => ({ type: g.verbe, args: g.args });
  const bouton = (o: (typeof offres)[number]): Bouton => ({
    type: 'bouton', id: o.id, libelle: action(o).label, jeu: jeuDe(garanti(o.geste, o.id, 'geste de l’offre')), presse: o.armee, focus: false, detail: null, touche: TOUCHES_DES_OFFRES[o.id] ?? null, refus: o.refus, icone: action(o).icon,
  });
  const parCandidat = (o: (typeof offres)[number]): Choix[] => {
    const valeurs = o.candidats.flatMap((k): Bouton[] => (k.geste && k.refus === null ? [{
      type: 'bouton', id: `${o.id}/${Object.values(k.ctx).join('/')}`, libelle: k.nom, jeu: jeuDe(k.geste), presse: k.armee, focus: false,
      detail: k.ctx.spellId ? ficheDuSort(k.ctx.spellId, action(o).coutAction) : null, touche: null, refus: null,
    }] : []));
    return valeurs.length ? [{
      type: valeurs.length > CHOIX_EN_BOUTONS ? 'liste' : 'choix', id: `offre/${o.id}`, ton: o.candidats.some((k) => k.armee) ? 'alerte' : 'neutre', libelle: nomDePastille(o.id), focus: false, refus: null, icone: action(o).icon, valeurs,
    }] : [];
  };
  return [...new Set(offres.map((o) => o.economie))].flatMap((e): Choix[] => {
    const part = offres.filter((o) => o.economie === e);
    const uniques = part.filter((o) => !o.candidats.length && o.geste && (EMPLACEMENTS_FIXES.has(e) || o.refus === null));
    return [
      ...(uniques.length ? [partDuTour(e, uniques.map(bouton))] : []),
      ...part.filter((o) => o.candidats.length).flatMap(parCandidat),
    ];
  });
}

/** La touche du rang `i` des emplacements rapides (`TOUCHES_RAPIDES`). */
const toucheDuRang = (i: number): Touche => garanti(TOUCHES_RAPIDES[i], String(i), 'touche du rang');

/** Les emplacements rapides de l'actif d'une barre ouverte (`etatDeLaBarre`, la condition des offres), rang par rang : une
 *  case pleine en bouton qui joue le geste de son offre (une suite vide sans offre), pressé quand elle est armée, refusé
 *  de sa raison, détaillé de la fiche de son sort (`ficheDuSort`), sinon de son nom entier ; une case libre en ligne.
 *  Chaque case porte la touche de son rang (`toucheDuRang`), pas de son contenu. */
function rapidesDuCombat(etat: Jeu): (Bouton | Ligne)[] {
  const barre = etatDeLaBarre(etat);
  if (barre.forme !== 'ouverte') return [];
  return emplacementsRapides(etat, barre.active).map((r, i): Bouton | Ligne => (r
    ? { type: 'bouton', id: `rapide/${i}`, libelle: r.label, jeu: r.geste ? { type: r.geste.verbe, args: r.geste.args } : { suite: [] }, presse: r.armee, focus: false, detail: r.sort ? ficheDuSort(r.sort, garanti(ACTIONS.find((x) => x.id === r.entree.actionId), r.entree.actionId, 'action de la case').coutAction) : r.label, touche: toucheDuRang(i), refus: r.refus, icone: r.icon }
    : { ...ligne(`rapide/${i}`, t('ecran.rapide.libre')), touche: toucheDuRang(i) }));
}

/** Les premiers à jouer du round suivant que la colonne de l'ordre montre en tête : de la mise en page. */
export const TETE_DU_ROUND_SUIVANT = 3;

/** L'ordre du tour en vue (`ordreEnVue`), de haut en bas : la tête de l'ordre du round suivant (`ordreDuRoundSuivant`),
 *  ses `TETE_DU_ROUND_SUIVANT` premiers à jouer en rangs `suite/`, le premier au plus bas, sous eux le round qui
 *  commence (`round`) ; puis ceux qui restent à jouer ce round (à partir de `battle.turn` dans `battle.order`) en rangs
 *  `ordre/`, l'actif en bas, en `alerte`. Sous la relance d'Initiative, l'ordre suivant n'est pas tiré : ni `suite/`
 *  ni `round`. Chaque rang : son portrait, ses Blessures en jauge, un ennemi en `echec`, le bouton qui ouvre sa fiche
 *  (`boutonDeFiche`), pressé quand elle est ouverte (`ouverte`), qui la ferme alors. */
function ordreDuTour(etat: Jeu, c: Combat, ouverte: FicheOuverte | null): (Entite | Ligne)[] {
  const b = garanti(etat.battle, 'ordre', 'combat en cours');
  const enVue = ordreEnVue(etat);
  const rangs = (famille: 'suite' | 'ordre', ids: string[]): Entite[] => ids.flatMap((id): Entite[] => {
    const x = porteurParId(etat, id);
    if (!x) return [];
    const presse = ouverte?.porteur === id;
    const ton: Ton = famille === 'ordre' && id === c.actif?.id ? 'alerte' : x.kind === 'ennemi' ? 'echec' : 'neutre';
    return [{
      type: 'entite', id: `${famille}/${id}`, ton, nom: garanti(nomEnVue(etat, id), id, 'nom du rang de l’ordre'),
      elements: [
        { type: 'portrait', id: 'portrait', combattant: id },
        jauge('blessures', t('ecran.jauge.blessures'), [x.wounds.current, x.wounds.max]),
        boutonDeFiche(famille === 'ordre' ? `fiche/${id}` : `fiche/suite/${id}`, t('ecran.fiche.ouvrir'), presse ? null : { porteur: id }, presse),
      ],
    }];
  }).reverse();
  const suite = ordreDuRoundSuivant(b);
  return [
    ...(suite ? [...rangs('suite', suite.filter((id) => enVue.includes(id)).slice(0, TETE_DU_ROUND_SUIVANT)), ligne('round', t('ecran.round', { round: c.round + 1 }))] : []),
    ...rangs('ordre', enVue.filter((id) => !aAgiCeRound(b, id))),
  ];
}

/** Le ton de chaque issue du combat. */
const TON_DE_LA_FIN: Record<NonNullable<Combat['fin']>, Ton> = { victoire: 'reussite', defaite: 'echec' };

/** Ce que le panneau du combat dit hors de ses jauges, quand aucune fenêtre ne tient la main : pourquoi la barre est
 *  fermée, la fin du tour armée par un premier geste qui laisserait l'Action intacte (`finDeTourArmee`) ; la fin du
 *  combat. */
function avisDuCombat(c: Combat, fenetreOuverte: boolean): Ligne[] {
  return [
    ...(c.barre.raison === null || fenetreOuverte ? [] : [ligne('raison', c.barre.raison, 'alerte')]),
    ...(c.finDeTourArmee && !fenetreOuverte ? [ligne('finDeTourArmee', t('ecran.finDeTourArmee'), 'alerte')] : []),
    ...(c.fin && !fenetreOuverte ? [ligne('fin', t('ecran.fin', { issue: t(`ecran.fin.${c.fin}`) }), TON_DE_LA_FIN[c.fin])] : []),
  ];
}

/** Le bouton d'un geste de la fiche : il montre `fiche` (`null` : la ferme), pressé quand il la montre déjà. */
const boutonDeFiche = (id: string, libelle: string, fiche: FicheOuverte | null, presse: boolean): Bouton => ({
  type: 'bouton', id, libelle, jeu: { fiche }, presse, focus: false, detail: null, touche: null, refus: null,
});

/** Les gestes de la fenêtre `gestes` qu'une carte porte : en route (`Projection.voyage`), chaque bouton qui désigne un héros du
 *  groupe, sur la carte de ce héros ; `restants` : les autres. */
function gestesDesCartes(etat: Jeu, p: Projection, gestes: (Bouton | Choix | Formulaire)[]): { restants: (Bouton | Choix | Formulaire)[]; parHeros: Map<string, Bouton[]> } {
  const parHeros = new Map<string, Bouton[]>();
  if (!p.voyage) return { restants: gestes, parHeros };
  const groupe = new Set(etat.party.map((h) => h.id));
  const restants: (Bouton | Choix | Formulaire)[] = [];
  for (const g of gestes) {
    const h = g.type === 'bouton' && 'args' in g.jeu ? g.jeu.args.find((a): a is string => typeof a === 'string' && groupe.has(a)) : undefined;
    if (h && g.type === 'bouton') parHeros.set(h, [...(parHeros.get(h) ?? []), g]);
    else restants.push(g);
  }
  return { restants, parHeros };
}

/** Chaque héros du groupe en carte (`heros/`) : son portrait, son nom, sa carrière en ligne s'il en a une, ses Blessures
 *  en jauge, le bouton qui ouvre sa fiche, pressé quand elle est ouverte, qui la ferme alors, ses États en puces, puis
 *  ce que la fenêtre dit de lui (`surLesCartes`) et les gestes qui le désignent (`gestesDesCartes`), `gestes` ; en `alerte` quand l'un d'eux a le
 *  focus : c'est à lui d'agir ; tant qu'aucune partie n'est en cours (`partieEnCours`), le bouton qui le renvoie,
 *  refusé par `refusDeRenvoyer`. */
function herosDuGroupe(etat: Jeu, ouverte: FicheOuverte | null, gestes: Map<string, Bouton[]>, parHeros: Map<string, Element[]>): Entite[] {
  return etat.party.map((h): Entite => {
    const f = garanti(enTeteDuPorteur(etat, h.id), h.id, 'héros du groupe');
    const presse = ouverte?.porteur === h.id;
    return {
      type: 'entite', id: `heros/${h.id}`, ton: (gestes.get(h.id) ?? []).some((g) => g.focus) ? 'alerte' : 'neutre', nom: f.nom,
      elements: [
        { type: 'portrait', id: 'portrait', combattant: h.id },
        ...(f.carriere === null ? [] : [ligne('carriere', f.carriere.libelle)]),
        jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
        boutonDeFiche(`fiche/${h.id}`, t('ecran.fiche.ouvrir'), presse ? null : { porteur: h.id }, presse),
        ...etatsEnPuces(f.etats),
        ...(parHeros.get(h.id) ?? []),
        ...(gestes.get(h.id) ?? []),
        ...(partieEnCours(etat) ? [] : [{ type: 'bouton', id: `renvoyer/${h.id}`, libelle: t('ecran.groupe.renvoyer'), jeu: intentionDeRenvoi(h.id), presse: false, focus: false, detail: null, touche: null, refus: refusDeRenvoyer(etat, h.id) } satisfies Bouton]),
      ],
    };
  });
}

/** Le geste qui ouvre le Compendium sur l'entrée que désigne le terme `r` de la fiche (`{ compendium }`, le renvoi
 *  suivi), `null` sans entrée au Codex. */
const renvoiDe = (r: Renvoyable): JeuDeLHote | null => (r.renvoi ? { compendium: { geste: 'suivre', ...r.renvoi } } : null);

/** La puce `p` d'un terme `r` de la fiche, pressée : elle ouvre le Compendium sur l'entrée qu'il désigne (`renvoiDe`). */
const terme = (p: Puce, r: Renvoyable): Puce => ({ ...p, jeu: renvoiDe(r) });

/** Le bouton qui ouvre le Compendium sur l'entrée que désigne `r`, s'il en désigne une : celui d'une entité (une arme,
 *  une possession), qui la nomme déjà. */
const boutonDuRenvoi = (r: Renvoyable): Bouton[] => {
  const jeu = renvoiDe(r);
  return jeu ? [{ type: 'bouton', id: 'renvoi', libelle: t('ecran.fiche.compendium'), jeu, presse: false, focus: false, detail: null, touche: null, refus: null }] : [];
};

/** Un nombre d'exemplaires, dit quand il y en a plusieurs. */
const nombre = (n: number): string | null => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : null);

/** Chaque État en puce, en `alerte`, qui ouvre le Compendium sur lui (`terme`). */
const etatsEnPuces = (etats: FicheDuPorteur['etats']): Puce[] => etats.map((e) => {
  const libelle = conditionLabel(e.id);
  return terme(puce(`etat/${e.id}`, libelle, String(e.valeur), null, 'alerte'), { libelle, renvoi: cibleDuCodex('etats', e.id) });
});

/** Les réserves de Points de `c`, une puce par champ (`reserve/<champ>`, `RESERVES`), sans double, celles qu'il a : sur
 *  un Test (`test`), la Chance et les champs que son modèle lit pour la Résilience et la Détermination ; sur sa fiche, le
 *  Destin en tête. LDB 17 l.23-24, l.29-32, l.57-68 ; CRB 025 l.30-32 ; CRB 116 l.35 */
function reservesDuPorteur(c: Pick<Combatant, 'progression' | ChampDeReserve>, sur: 'test' | 'fiche'): Puce[] {
  const { resilience, determination } = modeleDe(c).reserves;
  const champs = new Set<ChampDeReserve>([...(sur === 'fiche' ? ['fate' as const] : []), 'fortune', resilience, determination]);
  return [...champs].flatMap((champ) => {
    const valeur = c[champ];
    const { libelle, icone } = RESERVES[champ];
    return valeur === undefined ? [] : [{ ...puce(`reserve/${champ}`, t(libelle), String(valeur)), ...(icone ? { icone } : {}) }];
  });
}

/** Le porteur de la fiche, la tête de son statbloc : son nom ; son espèce et sa carrière, chacune en puce qui ouvre le
 *  Compendium sur elle (`terme`) ; ses Blessures en jauge ; ses réserves de Points (`reservesDuPorteur`) ; sa bourse,
 *  s'il est un héros du groupe ; chacun de ses États en puce ; le bouton qui ouvre le Compendium sur la créature du
 *  bestiaire qu'il désigne. */
function porteurDeLaFiche(etat: Jeu, f: FicheDuPorteur): Entite {
  return {
    type: 'entite', id: f.id, ton: 'neutre', nom: f.nom,
    elements: [
      ...(f.espece === null ? [] : [terme(puce('espece', f.espece.libelle, null), f.espece)]),
      ...(f.carriere === null ? [] : [terme(puce('carriere', f.carriere.libelle, null), f.carriere)]),
      jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
      ...reservesDuPorteur(f.reserves, 'fiche'),
      ...(etat.party.some((h) => h.id === f.id) ? [puce('bourse', t('ecran.bourse'), formatMoney(f.bourse))] : []),
      ...etatsEnPuces(f.etats),
      ...(f.profil === null ? [] : boutonDuRenvoi(f.profil)),
    ],
  };
}

/** La colonne `id` du profil, d'abréviation `abrege`, de valeur `valeur`, de nom `nom` au détail : elle ouvre le
 *  Compendium sur sa règle, l'entrée `regle` des Caractéristiques (`terme`). */
const colonne = (id: string, abrege: string, valeur: number, nom: string, regle: string): Puce =>
  terme(puce(id, abrege, String(valeur), nom), { libelle: nom, renvoi: cibleDuCodex('characteristics', regle) });

/** Le profil du statbloc de `f`, une puce par colonne, son nom au détail : le Mouvement, chaque Caractéristique par
 *  son abréviation, les Blessures à leur maximum. */
const profilDeLaFiche = (f: FicheDuPorteur): Puce[] => [
  colonne('profil/m', t('ecran.statbloc.m'), f.mouvement, t('ecran.jauge.mouvement'), 'mouvement'),
  ...f.caracteristiques.map((c) => colonne(`carac/${c.cle}`, c.abrege, c.valeur, c.libelle, c.cle)),
  colonne('profil/b', t('ecran.statbloc.b'), f.blessures[1], t('ecran.jauge.blessures'), 'blessure'),
];


/** Les sections du statbloc, dans l'ordre où il les montre (l'Atelier des PNJ, #3678), et la clé du catalogue de
 *  leur bandeau. */
const SECTIONS_DU_STATBLOC = {
  attaques: 'ecran.statbloc.attaques',
  armure: 'ecran.statbloc.armure',
  traits: 'ecran.statbloc.traits',
  mutations: 'ecran.statbloc.mutations',
  competences: 'ecran.statbloc.competences',
  talents: 'ecran.statbloc.talents',
  destinee: 'ecran.statbloc.destinee',
  sorts: 'ecran.statbloc.sorts',
  prieres: 'ecran.statbloc.prieres',
  possessions: 'ecran.statbloc.possessions',
  progression: 'ecran.statbloc.progression',
} as const;

/** Une entrée nommée du profil en puce (`terme`), le premier paragraphe de sa description au détail. */
const entrees = (id: string, liste: readonly EntreeDeLaFiche[]): Puce[] => liste.map((x, i) => terme(puce(`${id}/${i}`, x.libelle, null, resume(x.desc)), x));

/** Chaque section du statbloc de `f`, ses termes en éléments, chacun qui désigne une entrée du Codex pressé qui ouvre le
 *  Compendium sur elle (`terme`, `boutonDuRenvoi`) : chaque arme en entité, la valeur de son Test, ses Dégâts et son
 *  Allonge ou sa Portée, ses Atouts et Défauts, chacun en puce, et le bouton de l'arme ; les Points d'Armure de chaque localisation qui en
 *  porte ; ses Traits et ses Mutations ; ses Compétences, la valeur de leur Test, leur Caractéristique et leurs
 *  Augmentations au détail, par nom ; ses Talents et leur niveau ; ses sorts ; ses prières ; chacune de ses
 *  possessions en bouton qui la nomme, les équipées d'abord : il la choisit (`ouverte.objet`) ; la choisie, pressée,
 *  se laisse ; puis ses mentions, une puce par nature ; la progression d'un membre du groupe (`progressionDeLaFiche`).
 *  Le premier paragraphe d'une description au détail. */
function sectionsDeLaFiche(etat: Jeu, f: FicheDuPorteur, ouverte: FicheOuverte): Record<keyof typeof SECTIONS_DU_STATBLOC, Element[]> {
  const carac = new Map(f.caracteristiques.map((c) => [c.cle, c]));
  return {
    attaques: f.armes.map((a, i) => ({
      type: 'entite', id: `arme/${i}`, ton: 'neutre', nom: a.libelle,
      elements: [
        puce('test', t('ecran.statbloc.test'), String(a.valeur)),
        ...weaponStatParts(a.profil).map((x, j) => puce(`stat/${j}`, x, null)),
        ...a.qualites.map((x, j) => terme(puce(`qualite/${j}`, x.libelle, null), x)),
        ...boutonDuRenvoi(a),
      ],
    })),
    armure: f.armure.map((a, i) => puce(`armure/${i}`, a.localisation.nom, String(a.pa))),
    traits: entrees('trait', f.traits),
    mutations: entrees('mutation', f.mutations),
    competences: f.competences
      .map((c, i) => {
        const k = carac.get(c.caracteristique)!;
        return terme(puce(`competence/${i}`, c.libelle, String(c.valeur), t('ecran.fiche.competence', { carac: k.abrege, base: k.valeur, avances: c.avances })), c);
      })
      .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')),
    talents: f.talents.map((x, i) => terme(puce(`talent/${i}`, x.libelle, nombre(x.fois), resume(x.desc)), x)),
    destinee: elementsDeLaDestinee(f.destinee),
    sorts: entrees('sort', f.sorts),
    prieres: entrees('priere', f.prieres),
    possessions: [
      ...[...f.possessions]
        .sort((a, b) => Number(b.equipee) - Number(a.equipee))
        .map((p) => {
          const choisie = ouverte.objet === p.uid;
          const libelle = p.nombre > 1 ? t('ecran.fiche.possession', { libelle: p.libelle, nombre: p.nombre }) : p.libelle;
          return boutonDeFiche(`possession/${p.uid}`, libelle, { porteur: f.id, ...(choisie ? {} : { objet: p.uid }) }, choisie);
        }),
      ...possessionsEnVue(etat, f.id).map((b): Entite => ({
        type: 'entite', id: `bien/${b.uid}`, ton: 'neutre', nom: b.nom,
        elements: [
          puce('nature', t(`ecran.bien.${b.nature}`), null),
          boutonDeFiche('dossier/' + b.uid, t('ecran.bien.ouvrir'), { porteur: f.id, objet: 'bien/' + b.uid }, ouverte.objet === 'bien/' + b.uid),
          ...(b.lieu ? [puce('lieu', t('ecran.bien.lieu'), b.lieu)] : []),
          ...(b.aBord ? [puce('abord', t('ecran.bien.abord'), b.aBord)] : []),
          ...(b.capacite !== undefined || b.charge ? [puce('charge', t('ecran.bien.charge'), b.capacite === undefined ? String(b.charge) : `${b.charge} / ${b.capacite}`)] : []),
          ...(b.blessures ? [puce('blessures', t('ecran.jauge.blessures'), `${b.blessures.current} / ${b.blessures.max}`)] : []),
          ...(b.moral !== undefined ? [puce('moral', t('ecran.bien.moral'), String(b.moral))] : []),
          ...(b.eau !== undefined ? [puce('eau', t('ecran.bien.eau'), String(b.eau))] : []),
        ],
      })),
      ...f.mentions.map((m) => puce(`mention/${m.nature}`, m.titre, m.mentions.map((x) => (x.nombre > 1 ? t('ecran.fiche.possession', { libelle: x.libelle, nombre: x.nombre }) : x.libelle)).join(', '))),
    ],
    progression: progressionDeLaFiche(etat, f.id),
  };
}

/** Une offre de la vue d'avancement en entité de nom `nom` : ses points en puce quand elle en a (`points`, `null` :
 *  aucun), son coût en PX, puis le bouton `libelle` qui joue son geste, refusé avec sa raison. */
const entiteDOffre = (id: string, nom: string, points: { cle: 'augmentations' | 'pris'; valeur: number } | null, cout: number | null, o: GesteFermable, libelle: string): Entite => ({
  type: 'entite', id, ton: 'neutre', nom, elements: [
    ...(points ? [puce('points', t(`ecran.progression.${points.cle}`), String(points.valeur))] : []),
    puce('cout', t('ecran.progression.cout'), cout === null ? null : t('ecran.px', { px: cout })),
    boutonDeGeste('acheter', libelle, o.geste, o.refus),
  ],
});

/** La progression du héros `id` de la compagnie (`placeDuHeros`), lu en jeu (`membreParId`), vide pour un autre
 *  porteur : ses PX, puis les offres de
 *  sa vue d'avancement (`buildAdvancementView`), chaque groupe sous son titre : ses Caractéristiques
 *  (`offresDeCarac`), ses Compétences (`offresDeCompetence`) et ses Talents (`offresDeTalent`) de carrière, chacun en
 *  entité qui l'achète (`entiteDOffre`), les sorts accessibles, les niveaux et les carrières par Classe. */
function progressionDeLaFiche(etat: Jeu, id: string): Element[] {
  const heros = placeDuHeros(etat, id) && membreParId(etat, id);
  if (!heros) return [];
  const vue = buildAdvancementView(etat, heros);
  const acheter = t('ecran.progression.acheter');
  const groupe = (cle: string, titre: string, offres: Entite[]): Element[] => (offres.length ? [ligne(`groupe/${cle}`, titre), ...offres] : []);
  const suivant = niveauSuivant(vue);
  const autres = vue.targets.filter((o) => o !== suivant);
  const classes = autresCarrieres(etat, heros, vue);
  const sorts = offresDeSort(etat, heros);
  const acheterAuChoix = (o: (typeof sorts)[number] | (typeof classes)[number]['offres'][number]) => boutonDeGeste(o.id, avecCout(o.label, { px: o.cout }), o.geste, o.refus);
  return [
    puce('experience', t('ecran.experience'), String(vue.xp)),
    ...groupe('caracteristiques', t('ecran.progression.caracteristiques'), offresDeCarac(vue).map((o) =>
      entiteDOffre(`carac/${o.id}`, o.label, { cle: 'augmentations', valeur: o.points }, o.cout, o, acheter))),
    ...groupe('competences', t('ecran.statbloc.competences'), offresDeCompetence(vue).map((o) =>
      entiteDOffre(`competence/${refKey(o.ref.id, o.ref.spec)}`, o.label, { cle: 'augmentations', valeur: o.points }, o.cout, o, acheter))),
    ...groupe('talents', t('ecran.statbloc.talents'), offresDeTalent(vue).map((o) =>
      entiteDOffre(`talent/${refKey(o.ref.id, o.ref.spec)}`, o.label, { cle: 'pris', valeur: o.possede }, o.cout, o, acheter))),
    ...(sorts.length ? [choix('sorts', t('ecran.progression.apprendre'), sorts.map(acheterAuChoix), 'liste')] : []),
    ...groupe('reeducation', t('ecran.progression.reeducation'), vue.mainSecondaire ? [
      entiteDOffre('main-secondaire', t('ecran.progression.mainSecondaire', { rang: vue.mainSecondaire.rang }), null, vue.mainSecondaire.cout, vue.mainSecondaire, acheter),
    ] : []),
    ...groupe('niveau', t('ecran.progression.niveau'), suivant ? [entiteDOffre('niveau', suivant.label, null, suivant.cost, suivant, t('ecran.progression.passer'))] : []),
    ...(autres.length ? [choix('autresNiveaux', t('ecran.progression.autresNiveaux'), autres.map((o) =>
      boutonDeGeste(String(o.level), avecCout(o.label, { px: o.cost }), o.geste, o.refus)))] : []),
    ...(classes.length ? [ligne('groupe/carrieres', t('ecran.progression.changer'))] : []),
    ...classes.map((c) => choix(`classe/${c.id}`, c.label, c.offres.map(acheterAuChoix), 'liste')),
  ];
}

function elementsDeLaDestinee(destinee: FicheDuPorteur['destinee']): Element[] {
  if (!destinee) return [];
  const { prediction, proposer, decision } = destinee;
  return [
    ...(prediction ? [puce('destinee/statut', t(`ecran.destinee.${prediction.nature}`), null)] : []),
    ...(prediction?.ligne ? boutonDuRenvoi(prediction.ligne) : []),
    ...(prediction?.texte ? [ligne('destinee/prediction', prediction.texte)] : []),
    ...(proposer ? [formulaireDuNoyau('destinee/proposer', t('ecran.destinee.proposer'), proposer, [{
      type: 'saisieObjet', id: 'historique', nom: 'patch', libelle: t('ecran.destinee.texte'), ton: 'neutre', optionnel: false,
      champs: [{
        type: 'saisieMultiligne', id: 'destinee/saisie', nom: 'destinee', libelle: t('ecran.destinee.texte'),
        valeur: '', ton: 'neutre', optionnel: false,
      }],
    }])] : []),
    ...(decision ? (['accepter', 'refuser'] as const).map((sens) => boutonDuNoyau(
      `destinee/${sens}`, { ...decision[sens], libelle: t(`ecran.destinee.${sens}`) },
    )) : []),
  ];
}

/** Un geste du noyau nommé en bouton (`boutonDeGeste`). */
const boutonDuNoyau = (id: string, g: GesteFermable & { libelle: string }): Bouton => boutonDeGeste(id, g.libelle, g.geste, g.refus);

/** Un geste à choix sur un objet : une liste dont chaque choix joue son geste, refusé avec elle. */
const listeDObjet = (id: string, libelle: string, g: GesteAChoix<unknown>): Choix => ({
  type: 'liste', id, ton: 'neutre', libelle, focus: false, refus: g.refus,
  valeurs: g.choix.map((c, i) => boutonDeGeste(`${id}/${i}`, c.libelle, c.geste, g.refus)),
});

/**
 * Le dossier d'une bête, d'un véhicule ou d'un navire (#4411). La section et la confirmation
 * d'abandon restent dans le choix de fiche de l'hôte. Chaque ouverture relit la possession.
 */
function dossierDeLaFiche(etat: Jeu, f: FicheDuPorteur, objet: string): Entite[] {
  const [, uid, volet = 'etat'] = objet.split('/');
  const b = dossierDuBien(etat, f.id, uid);
  if (!b) return [];
  const groupe = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, nom, ton: 'neutre', elements });
  const choisir = (cle: string, libelle: string) => boutonDeFiche('volet/' + cle, libelle,
    { porteur: f.id, objet: 'bien/' + uid + '/' + cle }, volet === cle);
  const v = b.vehicule;
  const n = b.navire;
  const forme = b.nature;
  const profil: Puce[] = b.bete ? profilDeLaFiche(b.bete) : [];
  const caseDuProfil = (ab: string, nom: string, valeur?: number) => {
    if (valeur !== undefined) profil.push(puce('profil/' + ab, ab, String(valeur), nom));
  };
  if (v) {
    caseDuProfil('M', t('ecran.jauge.mouvement'), n?.sail?.m ?? n?.oars?.m ?? v.travel?.movement);
    caseDuProfil('E', t('ecran.bien.endurance'), b.coque?.endurance);
    caseDuProfil('B', t('ecran.jauge.blessures'), b.coque?.B);
    caseDuProfil('Man', t('ecran.bien.manoeuvre'), n?.manoeuvre);
    caseDuProfil('Éq', t('ecran.bien.equipage'), n?.crew);
    caseDuProfil('Enc', t('ecran.bien.encombrement'), v.enc ?? undefined);
    caseDuProfil('Cap', t('ecran.bien.capacite'), b.capacite);
    caseDuProfil('Att', t('ecran.bien.attelage'), v.travel?.draft?.count);
  }
  const infos: Element[] = [
    { type: 'icone', id: 'figure/' + forme, icone: v?.icon ?? (n ? 'voyage/navire-a-voile' : 'voyage/en-selle') },
    puce('nature', t(`ecran.bien.${forme}`), null),
    puce('modele', t('ecran.bien.modele'), b.modele),
    ...(forme === 'campagne' ? [] : [puce('proprietaire', t('ecran.bien.proprietaire'), f.nom)]),
    ...(b.lieu ? [puce('lieu', t('ecran.bien.lieu'), b.lieu)] : b.aBord ? [puce('abord', t('ecran.bien.abord'), b.aBord)]
      : [ligne('groupe', t('ecran.bien.groupe'))]),
    ...(b.blessures ? [jauge('blessures', t('ecran.jauge.blessures'), [b.blessures.current, b.blessures.max])] : []),
    ...(b.moral === undefined ? [] : [jauge('moral', t('ecran.bien.moral'), [b.moral, 100])]),
    ...(b.capacite === undefined ? [] : [jauge('charge', t('ecran.bien.charge'), [b.charge, b.capacite])]),
  ];
  if (b.prix) infos.push(puce('prix', t('ecran.bien.prix'), formatMoney(b.prix)));
  if (n) infos.push(puce('longueur', t('ecran.bien.longueur'), String(n.lengthM)));
  if (b.place !== undefined && !n) infos.push(puce('place', t('ecran.bien.place'), String(b.place)));
  const etatDuBien: Element[] = v?.desc ? [ligne('livre', v.desc)] : [];
  const decrire = (xs: readonly { libelle: string; desc?: string | null }[]) => xs.map((x, i) =>
    groupe('trait/' + i, x.libelle, x.desc ? [ligne('texte', x.desc)] : []));
  if (b.traits.length) etatDuBien.push(groupe('traits', t('ecran.bien.traits'), decrire(b.traits)));
  if (n) {
    if (b.eau !== undefined) etatDuBien.push(puce('eau', t('ecran.bien.eau'), String(b.eau)));
    if (b.vivres !== undefined) etatDuBien.push(puce('vivres', t('ecran.bien.vivres'), String(b.vivres)));
    etatDuBien.push(puce('salissures', t('ecran.bien.salissures'), String(b.salissures)), puce('avaries', t('ecran.bien.avaries'), String(b.avaries)));
  }
  const gestes: Element[] = [];
  if (b.renommer) gestes.push(formulaireDuNoyau('renommer', t('ecran.bien.renommer'), { geste: b.renommer, refus: null }, [{
    type: 'saisieTexte', id: 'nom', nom: 'label', libelle: t('ecran.bien.nom'), valeur: b.nom, optionnel: false, ton: 'neutre',
  }]));
  for (const g of [b.lieuDuBien, b.selle]) if (g) gestes.push(boutonDeGeste(g.action, t(`ecran.bien.${g.action}`), g.geste, g.refus));
  if (b.embarquer) gestes.push({
    type: 'liste', id: 'embarquement', libelle: t(`ecran.bien.${NOM_DE_VERBE.embarquer}`), ton: 'neutre', focus: false, refus: b.embarquer.refus,
    valeurs: b.embarquer.choix.map((c, i) => boutonDeGeste('embarquement/' + i, c.nom, c.geste, c.refus)),
  });
  if (b.abandon) gestes.push(choisir('abandon', t('ecran.bien.abandonner')));
  const chargement: Element[] = b.lots.map((lot, i) => groupe('lot/' + i, lot.nom, [
    puce('enc', t('ecran.bien.encombrement'), String(lot.enc)),
    ...(lot.destinations.length ? lot.destinations.map((x, j) => formulaireDuNoyau('transfert/' + i + '/' + j,
      t('ecran.bien.transfert', { nom: x.nom }), x, [{
        type: 'saisieNombre', id: 'enc', nom: 'enc', libelle: t('ecran.bien.quantite'), ton: 'neutre', optionnel: false,
        min: x.maxEnc ? 1 : 0, max: x.maxEnc, pas: 1, valeur: x.maxEnc,
      }])) : [ligne('refus', t('cg.aucunPorteurColocalise'), 'alerte')]),
  ]));
  if (b.objets.length) chargement.push(groupe('objets', t('ecran.statbloc.possessions'), b.objets.map((x, i) => ligne('objet/' + i, x))));
  if (b.embarques.length) chargement.push(groupe('abord', t('ecran.bien.aBord'), b.embarques.map((x, i) => groupe('bien/' + i, x.nom, [
    puce('place', t('ecran.bien.place'), String(x.enc)), boutonDeGeste('debarquement/' + i, t(`ecran.bien.${NOM_DE_VERBE.debarquer}`), x.geste, x.refus),
  ]))));
  const volets = [
    groupe('etat', t('ecran.bien.etat'), etatDuBien),
    ...(n ? [groupe('equipage', t('ecran.bien.equipage'), [
      puce('equipage', t('ecran.bien.equipage'), String(n.crew)),
      ...(n.sail ? [puce('voiles', t('ecran.bien.voiles'), String(n.sail.crew))] : []),
      puce('pertes', t('ecran.bien.pertes'), String(b.pertes)),
      ...b.equipage.map((x, i) => puce('role/' + i, x.nom ?? t('ecran.bien.equipage'), String(x.nombre))),
    ])] : []),
    groupe('charge', n ? t('ecran.bien.cargaison') : t('ecran.bien.chargement'), chargement.length ? chargement : [ligne('vide', t('ecran.bien.vide'))]),
    ...(n ? [groupe('ameliorations', t('ecran.bien.ameliorations'), b.ameliorations.length ? decrire(b.ameliorations) : [ligne('vide', t('ecran.bien.aucune'))])] : []),
  ];
  const actif = volet === 'abandon' && b.abandon ? groupe('abandon', t('ecran.bien.abandonner'), [
    ligne('perte', t('ecran.bien.perte'), 'alerte'), boutonDeGeste('confirmer', t('ecran.bien.confirmer'), b.abandon.geste, b.abandon.refus),
  ]) : volets.find((v) => v.id === volet) ?? volets[0];
  return [groupe('dossier/' + uid, b.nom, [
    groupe('identite', b.nom, infos), groupe('profil', b.modele, profil),
    groupe('volets', b.nom, volets.map((v) => choisir(v.id, v.nom))),
    groupe('gestes', b.nom, gestes), groupe('contenu', actif.nom, actif.elements),
    boutonDeFiche('retour', t('ecran.bien.retour'), { porteur: f.id }, false),
  ])];
}

/** La possession choisie de la fiche `f` (`FicheOuverte.objet`) en entité : son nom, au ton `reussite` quand elle est
 *  équipée ; son nombre, son argent et le contenant où elle est rangée en puces ; le bouton qui ouvre le Compendium sur
 *  l'objet du catalogue qu'elle instancie ; puis chacun de ses gestes
 *  (`gestesDeLObjet`), refusé avec sa raison : la porter, la tenir dans une main, l'utiliser, la ranger dans un
 *  contenant ou l'en sortir, la donner à un porteur à ses côtés, la poser au sol, l'évaluer, la détecter. */
function objetDeLaFiche(etat: Jeu, f: FicheDuPorteur, ouverte: FicheOuverte): Entite[] {
  if (ouverte.objet?.startsWith('bien/')) return dossierDeLaFiche(etat, f, ouverte.objet);
  const p = f.possessions.find((x) => x.uid === ouverte.objet);
  const g = p && gestesDeLObjet(etat, f.id, p.uid);
  if (!p || !g) return [];
  const simple = (id: 'porter' | 'utiliser' | 'sortir' | 'poser' | 'evaluer' | 'detecter', presse = false): Bouton | null => {
    const x = g[id];
    return x && boutonDeGeste(id, t(`ecran.objet.${id}`), x.geste, x.refus, presse);
  };
  const elements: (Element | null)[] = [
    p.nombre > 1 ? puce('nombre', t('ecran.fiche.nombre', { nombre: p.nombre }), null) : null,
    p.argent === null ? null : puce('argent', formatMoney(p.argent), null),
    p.contenant === null ? null : puce('contenant', t('ecran.objet.contenant', { contenant: p.contenant.nom }), null),
    ...boutonDuRenvoi(p),
    simple('porter', g.porter?.porte),
    ...(g.mains ? (['main', 'secondaire'] as const).map((m) => boutonDeGeste(m, t(`ecran.objet.${m}`), g.mains![m].geste, g.mains![m].refus, g.mains![m].tenue)) : []),
    simple('utiliser'),
    g.ranger && listeDObjet('ranger', t('ecran.objet.ranger'), g.ranger),
    simple('sortir'),
    g.donner && listeDObjet('donner', t('ecran.objet.donner'), g.donner),
    simple('poser'),
    simple('evaluer'),
    simple('detecter'),
  ];
  return [{ type: 'entite', id: p.uid, ton: p.equipee ? 'reussite' : 'neutre', nom: p.libelle, elements: elements.filter((e): e is Element => e !== null) }];
}

/** Les zones de la fiche `ouverte`, le statbloc de son porteur : sa tête, sa fermeture, son profil, chaque section
 *  non vide en entité (son bandeau pour nom), la source de son profil, la possession choisie ; vides sans fiche, sans
 *  son porteur, ou son porteur hors de vue (`porteurEnVue`). */
function zonesDeLaFiche(etat: Jeu, ouverte: FicheOuverte | null): Pick<ZonesDeLEcran, 'fiche.porteur' | 'fiche.gestes' | 'fiche.profil' | 'fiche.sections' | 'fiche.source' | 'fiche.objet'> {
  const f = ouverte && porteurEnVue(etat, ouverte.porteur) && ficheDuPorteur(etat, ouverte.porteur);
  if (!ouverte || !f) return { 'fiche.porteur': [], 'fiche.gestes': [], 'fiche.profil': [], 'fiche.sections': [], 'fiche.source': [], 'fiche.objet': [] };
  const sections = sectionsDeLaFiche(etat, f, ouverte);
  return {
    'fiche.porteur': [porteurDeLaFiche(etat, f)],
    'fiche.gestes': [boutonDeFiche('fermer', t('ecran.fiche.fermer'), null, false)],
    'fiche.profil': profilDeLaFiche(f),
    'fiche.sections': (Object.keys(SECTIONS_DU_STATBLOC) as (keyof typeof SECTIONS_DU_STATBLOC)[]).flatMap((k): Entite[] =>
      sections[k].length ? [{ type: 'entite', id: `section/${k}`, ton: 'neutre', nom: t(SECTIONS_DU_STATBLOC[k]), elements: sections[k] }] : []),
    'fiche.source': f.source === null ? [] : [terme(puce('source', t('ecran.statbloc.source', { source: f.source.libelle }), null), f.source)],
    'fiche.objet': objetDeLaFiche(etat, f, ouverte),
  };
}

/** Les zones de l'écran de la partie `etat`, de sa projection `p`, de la fenêtre qui tient la main `fenetre`, du
 *  panneau que l'hôte tient ouvert `panneau` : la fiche, la création (`zonesDeLaCreation`) ou le Compendium, du roster `roster` que
 *  l'hôte montre au groupe à composer (`null` : le jeu n'en a pas) et des campagnes `campagnes` que le jeu remet (`zonesDeLaPartie`), chaque geste
 *  refusé d'abord au siège local qui ne le joue pas (`auSiege`). */
export function zonesDeLEcran(etat: Jeu, p: Projection, fenetre: FenetreADessiner | null, panneau: PanneauDeLHote, roster: RosterMontre | null, campagnes: ContenuDUnJeu['campagnes']): ZonesDeLEcran {
  return refaireLesZones(zonesSansLeSiege(etat, p, fenetre, panneau, roster, campagnes), (x) => auSiege(etat, x));
}

/** Chaque élément des zones `zones` refait par `f`, à toute profondeur (`refaire`). */
export function refaireLesZones<Z extends { [K in keyof Z]: Element[] }>(zones: Z, f: (x: Element) => Element): Z {
  return Object.fromEntries(Object.entries<Element[]>(zones).map(([zone, elements]) => [zone, elements.map((e) => refaire(e, f))])) as Z;
}

/** La dernière lecture d'abord, les indices épinglés en tête. Chaque document révélé se relit une seule fois
 * dans le volet des pièces, même quand il croise plusieurs pistes. MyEdO/game#4411 */
function zonesDuCarnet(etat: Jeu): Pick<ZonesDeLEcran, 'carnet.titre' | 'carnet.affaires' | 'carnet.documents'> {
  const affaires = carnetEnVue(etat);
  const documents = new Map<string, Entite>();
  const titre = affaires.some((a) => a.lire) ? t('pont.carnetNouveau') : t('pont.carnet');
  return {
    'carnet.titre': affaires.length ? [{ type: 'entite', id: 'carnet', ton: 'neutre', nom: titre, elements: [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }] }] : [],
    'carnet.affaires': affaires.map((a): Entite => ({
      type: 'entite', id: `affaire/${a.id}`, nom: a.titre, ton: 'neutre',
      elements: [
        ...(a.lire ? [boutonDeGeste('lecture', t('carnet.lire'), a.lire, null)] : []),
        ...a.indices.map((i): Entite => ({
          type: 'entite', id: `indice/${i.id}`, nom: i.titre, ton: i.ecarte ? 'alerte' : 'neutre',
          elements: [
            puce('genre', t(i.genre === 'indice' ? 'carnet.indice' : 'carnet.rumeur'), null),
            ...(i.ecarte ? [puce('ecarte', t('carnet.ecarte'), null, null, 'alerte')] : []),
            ...(i.nouveau ? [puce('nouveau', t('carnet.nouveau'), null)] : []),
            boutonDeGeste('epingle', t(i.epingle ? 'carnet.detacher' : 'carnet.epingler'), i.epingler, null, i.epingle),
            ...i.lectures.flatMap(({ stade, texte, document }) => {
              if (document) documents.set(document.id, {
                type: 'entite', id: `document/${document.id}`, nom: document.titre, ton: 'neutre', elements: [ligne('texte', document.texte)],
              });
              return [
                ...(texte ? [ligne(`lecture/${stade}`, texte)] : []),
                ...(document ? [ligne(`titre/${stade}`, document.titre)] : []),
              ];
            }),
          ],
        })),
      ],
    })),
    'carnet.documents': [...documents.values()],
  };
}

/** Les zones de l'écran (`zonesDeLEcran`) avant le refus du siège local. */
function zonesSansLeSiege(etat: Jeu, p: Projection, fenetre: FenetreADessiner | null, panneau: PanneauDeLHote, roster: RosterMontre | null, campagnes: ContenuDUnJeu['campagnes']): ZonesDeLEcran {
  const fiche = panneau && 'fiche' in panneau ? panneau.fiche : null;
  const c = p.combat;
  const rapides = c ? rapidesDuCombat(etat) : [];
  const clesDesGestes = new Set(p.fenetre?.gestes.map(cleDuGeste));
  const gestesDeLaFenetre = fenetre?.gestes.filter((g) => clesDesGestes.has(g.cle)) ?? [];
  const { restants: gestes, parHeros: gestesSurLesCartes } = gestesDesCartes(etat, p, elementsDesGestes(gestesDeLaFenetre));
  const { restants: jetsRestants, parHeros: jetsSurLesCartes } = surLesCartes(etat, p);
  const corps = fenetre ? corpsDeLaFenetre(etat, p, jetsRestants) : [];
  const semaine = fenetre?.disposition === 'activitesEnMer';
  if (semaine || (fenetre?.disposition === 'voyage' && (p.voyage?.voie === 'maritime' || p.voyage?.voie === 'fluvial'))) {
    corps.push(...bord(etat, semaine, p.voyage ? p.voyage.journees.length + 1 : null));
  }
  const portes = choixPortes(corps);
  const reglages = new Set(gestesDeLaFenetre.filter((g) => g.reglage).map((g) => g.cle));
  const proprietaire = fenetreDuJeu(etat)?.proprietaire;
  const ditParSonJet = corps.some((e) => e.type === 'jet' && e.combattant !== null && e.combattant === proprietaire);
  const testeurs = new Set([proprietaire, ...(bandeCourante(etat)?.participants ?? []).filter((r) => r.interactive !== false).map((r) => r.id)]);
  const etape = fenetre ? [fenetre.etape === fenetre.titre ? null : fenetre.etape, fenetre.proprietaire.genre === 'porteur' && !ditParSonJet ? fenetre.proprietaire.nom : null].filter((x): x is string => x !== null) : [];
  return {
    'fenetre.titre': fenetre ? [ligne('titre', fenetre.titre)] : [],
    'fenetre.etape': etape.length ? [ligne('etape', etape.join(t('ecran.separateur')))] : [],
    'fenetre.corps': corps.map((e) => {
      const porteur = e.type === 'jet' && e.combattant !== null && testeurs.has(e.combattant) ? porteurParId(etat, e.combattant) : undefined;
      return porteur ? { ...e, reserves: reservesDuPorteur(porteur, 'test') } : e;
    }),
    'fenetre.reglages': gestes.filter((g) => reglages.has(g.id) && !portes.has(g.id)),
    'fenetre.gestes': gestes.filter((g) => !reglages.has(g.id) && !portes.has(g.id)),
    'combat.tour': c ? [ligne('tour', c.tour === null ? t('ecran.round', { round: c.round }) : t('ecran.tour', { round: c.round, tour: c.tour, tours: c.tours }))] : [],
    'combat.ordre': c ? ordreDuTour(etat, c, fiche) : [],
    'combat.actif': c?.actif && !c.fin && !fenetreDuJeu(etat)?.etape?.jet ? [actifDuCombat(c.actif, rapides.length > 0)] : [],
    'combat.avis': c ? avisDuCombat(c, fenetre !== null) : [],
    'combat.apercu': c ? [apercuDe(etat, c)].flatMap((a) => (a === null ? [] : [ligne('apercu', a)])) : [],
    'combat.offres': c ? offresDuCombat(c) : [],
    'combat.rapides': rapides,
    'exploration.gestes': (fenetre ? [] : p.gestes?.liste ?? []).map((g, i): Bouton => ({
      type: 'bouton', id: `exploration/${i}`, libelle: g.libelle, jeu: { suite: g.gestes.map((x) => ({ type: x.verbe, args: x.args })) }, presse: false, focus: false, detail: null, touche: null, refus: g.refus ?? null,
    })),
    ...zonesDuDialogue(p, fenetre !== null),
    ...zonesDuCarnet(etat),
    'journal.titre': c ? [{ type: 'entite', id: 'journal', ton: 'neutre', nom: t('ecran.journal'), elements: [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }] }] : [],
    'groupe.heros': c ? [] : herosDuGroupe(etat, fiche, gestesSurLesCartes, jetsSurLesCartes),
    ...zonesDeLaFiche(etat, fiche),
    ...zonesDeLaCreation(etat, panneau && 'creation' in panneau ? panneau.creation : null),
    ...(panneau && 'compendium' in panneau ? {
      ...zonesDeConsultation(panneau.compendium.session),
      'compendium.gestes': fermetureDuCompendium('fermer'),
    } : {}),
    ...zonesDeLaPartie(etat, roster, campagnes),
  };
}

/** Les zones de la conversation en cours (`Projection.conversation`), quand aucune fenêtre ne la suspend : son
 *  interlocuteur, sa réplique, et chaque réponse visible en bouton qui la choisit : son Test annoncé
 *  (`libelleDuTestAnnonce`), son libellé, puis son prix, refusée avec sa raison. */
function zonesDuDialogue(p: Projection, fenetreOuverte: boolean): Pick<ZonesDeLEcran, 'dialogue.orateur' | 'dialogue.replique' | 'dialogue.reponses'> {
  const v = fenetreOuverte ? null : p.conversation;
  return {
    'dialogue.orateur': v?.orateur ? [ligne('orateur', v.orateur.nom)] : [],
    'dialogue.replique': v?.replique ? [ligne('replique', v.replique)] : [],
    'dialogue.reponses': (v?.reponses ?? []).map((r): Bouton => ({
      type: 'bouton', id: `reponse/${r.id}`, libelle: [r.test && libelleDuTestAnnonce(r.test), avecLeMontant(r.label, r.prix)].filter(Boolean).join(' '),
      jeu: { type: r.geste.verbe, args: r.geste.args }, presse: false, focus: false, detail: null, touche: null, refus: r.refus ?? null,
    })),
  };
}

/** Les zones qu'une suite remplit, chacune ajoutée à ce que l'écran montre déjà : les lignes du journal. */
export interface ZonesDeLaSuite {
  'journal.lignes': Ligne[];
}

/** Le ton d'un événement du journal de combat : le début d'un round en alerte ; un coup grave (Critique, mort) dit le
 *  camp qu'il frappe, un héros en échec, un adversaire en réussite. */
const tonDeLEvenement = (etat: Jeu, e: CombatEvent): Ton => {
  if (e.kind === 'round') return 'alerte';
  if (toneOf(e.kind) !== 'grave') return 'neutre';
  const frappe = e.targetId ?? e.actorId;
  return frappe && porteurParId(etat, frappe)?.kind === 'heros' ? 'echec' : 'reussite';
};

/** Les lignes que le journal ajoute, numérotées à la suite des `avant` lignes déjà écrites : une par événement, son
 *  ton dit ce qu'il pèse ; les sous-lignes d'un événement (`detail`) vont au détail de la ligne qui les précède dans
 *  l'appel, montré à la demande. Un événement sans texte n'en écrit aucune. Chaque jour de jeu s'ouvre sur sa date, en
 *  alerte, dès qu'une ligne s'écrit un autre jour que `veille` (le jour de la dernière ligne déjà écrite, `null` avant
 *  la première) ; `jour` est celui de la dernière ligne de l'appel. */
export function lignesDuJournal(etat: Jeu, avant: number, journal: readonly LigneDuJournal[], veille: number | null): { lignes: Ligne[]; jour: number | null } {
  let jour = veille;
  const lignes = journal.reduce<Ligne[]>((lignes, l, i) => {
    const entree = l.de === 'journal' ? l.entree : l.evenement.entree;
    const texte = redigerLEntree(entree);
    if (!texte) return lignes;
    const precedente = lignes[lignes.length - 1] as Ligne | undefined;
    if (l.de === 'combat' && l.evenement.kind === 'detail' && precedente) {
      const sous = redigerSansRattache(entree);
      return [...lignes.slice(0, -1), { ...precedente, detail: precedente.detail === null ? sous : `${precedente.detail}\n${sous}` }];
    }
    const ce = dayIndex(l.heure);
    const date = ce === jour ? [] : [ligne(`journal/jour/${ce}`, formatJourImperial(l.heure), 'alerte')];
    jour = ce;
    const id = `journal/${avant + i}`;
    return [...lignes, ...date, ligne(id, texte, l.de === 'journal' ? 'neutre' : tonDeLEvenement(etat, l.evenement), proseDeLaRangee(entree))];
  }, []);
  return { lignes, jour };
}
