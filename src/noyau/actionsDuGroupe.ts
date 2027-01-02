import { porteurALEquipementEffectif } from '../engine/items/armesDuPorteur';
import { tirerSurLaFiche } from './tiragesDePersonnage';
import { refusDeLaBande } from '../engine/factions';
import { poserLObjet } from './objetsAuSol';
import { type Get, type Set } from './flowTypes';
import { applyEffects } from './effets/effets';
import { nePeutPasDifferer } from './effets/marche';
import { type FabriqueDuNoyau } from './machinerieDuNoyau';
import { compagnieParId, herosDeLaReserve } from './compagnies';
import { installerLeMembre } from './lieuDeLaReserve';
import { premierJeuDuGroupe } from './succession';
import { garanti } from '../lib/garanti';
import {
  acheterLaCaracteristique,
  acheterLaCompetence,
  acheterLeTalent,
  acheterLeTrait,
  creerLaPanoplie,
  designerLeCreneau,
  donnerDesPx,
  equiperLObjet,
  garnirLaPanoplie,
  jouerAchatDeProgression,
  poserLApparence,
  rangerLObjet,
  supprimerLaPanoplie,
  transmettreLObjet,
  poserLeRangement,
} from './progressionDuHeros';
import {
  acheterLaComposante,
  changerDeCarriere,
  designerLObjet,
  ecrireLHistorique,
  entrainerLaProthese,
  fixerLaDestinee,
  libererLOccupant,
  nourrirLObjet,
  tirerLaDestinee,
  verserLaDose,
  changerDeCarriereParActivite,
} from './partyFlow';
import {
  compositionRefusee,
  recruterLeHeros,
  creerLaCompagnie,
  engagerLeHeros,
  mettreEnReserve,
  remplacerLeHeros,
} from './compositionDuGroupe';
import { affecterAuPatron } from './affectationAuPatron';
import type { HerosEngage, RemplacantEngage } from './creation/engagement';
import type {
  IdDApparence,
  IdDEmplacementDuCorps,
  IdDObjet,
  IdDeCarriere,
  IdDeCompagnie,
  IdDeCompetence,
  IdDeCompetenceOuDeTalent,
  IdDeCreneau,
  IdDeDomaine,
  IdDeGenerateur,
  IdDeHeros,
  IdDeHerosPlace,
  IdDeMembre,
  IdDeMotivation,
  IdDeNiveau,
  IdDePanoplie,
  IdDePorteur,
  IdDePorteurDAvancement,
  IdDePossession,
  IdDeProfil,
  IdDeSort,
  IdDeSortAApprendre,
  IdDeTalent,
  IdDeTrait,
  IdDePetitProdige,
} from './designations';
import type { OptionsDeCreationDeCompagnie, OptionsDeRecrutement } from './compositionDuGroupe';
import type { RefDesignee, TexteLibre } from '../data/schemas/grammaire/ref';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { CharKey, Main } from '../engine/types';
import type { GestesDe } from './classesDesActions';

/** Les actions que `creerActionsDuGroupe` joue. */
export interface ActionsDuGroupe {
  /** Regagne MAINTENANT les Points de Chance du groupe (LDB 17 l.47 « Longues Séances de Jeu » —
   *  règle optionnelle `chance-en-cours-de-session` en mode 'manual'). Réutilise l'Effet `restoreFortune`
   *  (logique partagée via `engine/fortune.restoreFortune`) — pas de duplication. */
  restaurerLaFortune: () => void;
  /** Composition d'équipe : ajoute le héros que le noyau bâtit de `heros` (`herosDeLEngagement`), avec sa Richesse de
   *  départ, dans un emplacement du siège qui décide (`decidingSeat`) / retire un héros (propriétaire seul). Engagé à
   *  gages (`options.aGages`), sa première semaine se paie d'avance par la compagnie qu'il rejoint, refusé sinon.
   *  LDB 75 l.5 */
  recruterLeHeros: (heros: HerosEngage, compagnie?: IdDeCompagnie, options?: OptionsDeRecrutement) => void;
  /** Compagnies (#5251) : crée une compagnie, la première tenant le groupe, pilotée par un profil du jeu (#5214) ; engage au groupe un héros de la réserve
   *  de la compagnie du groupe ; passe un héros engagé à cette réserve ; passe un héros d'une réserve à celle d'une autre
   *  compagnie (#5303), à gages selon `options` (#5236). */
  creerLaCompagnie: (label: TexteLibre, profil?: IdDeProfil, o?: OptionsDeCreationDeCompagnie) => void;
  engagerLeHeros: (membreId: IdDeMembre) => void;
  mettreEnReserve: (heroId: IdDeHeros) => void;
  /** Lie un héros placé au patron dont il devient l'Homme de main, ou l'en délie (`null`) ; refusé et dit par
   *  `refusDAffecterAuPatron` (`noyau/affectationAuPatron.ts`). LDB 75 l.11 */
  affecterAuPatron: (herosPlaceId: IdDeHerosPlace, patronId: IdDeHerosPlace | null) => void;
  /** Loge un membre de la réserve de la compagnie du groupe au nœud `logement` de la carte de l'état, où le temps lui
   *  joue entretien, repas, veille et nuit ; sans logement, il est à la position de sa compagnie (#5302, #5474). */
  installerLeMembre: (membreId: IdDeMembre, logement?: RefDeLieu) => void;
  /** Remplace EN PLACE le héros `heroId` par celui que le noyau bâtit de `heros` (substitution atomique, possession
   *  transférée au siège qui possédait `heroId`) : un autre héros porte la bourse du remplacé ; le même, édité avant la
   *  partie seulement, porte celle de son brouillon. */
  remplacerLeHeros: (heroId: IdDeHeros, heros: RemplacantEngage) => void;
  /** Porte (`porte`) ou ôte un objet de son porteur ; rejoué, il ne change rien (`partyFlow.equiperLObjet`). */
  equiperLObjet: (uid: IdDObjet, porte: boolean) => void;
  /** Range (`containerUid`) ou sort (null) un objet de son porteur d'un contenant (LDB 64). */
  rangerLObjet: (uid: IdDObjet, containerUid: IdDObjet | null) => void;
  /** Verse dans le solvant `uid` d'un héros une dose de son poison `doseUid`, dont il devient l'antidote. ZI 47 l.113 */
  verserLaDose: (uid: IdDObjet, doseUid: IdDObjet) => void;
  /** Nourrit chaque matin (`nourrir`), ou non, l'objet `uid` d'un héros ; rejoué, il ne change rien. ADE II 21 l.172 */
  nourrirLObjet: (uid: IdDObjet, nourrir: boolean) => void;
  /** Libère ce que retient l'objet `uid` d'un héros : la Qualité quitte l'objet et sa table se tire. ADE II 21 l.177 */
  libererLOccupant: (uid: IdDObjet) => void;
  creerLaPanoplie: (membreId: IdDeMembre) => void;
  supprimerLaPanoplie: (membreId: IdDeMembre, loadoutId: IdDePanoplie) => void;
  garnirLaPanoplie: (membreId: IdDeMembre, loadoutId: IdDePanoplie, slot: Main, uid: IdDObjet | null) => void;
  /** Donne un objet de son porteur à `destinataireId` (transfert d'inventaire). Arrive NON équipé chez le
   *  destinataire ; recalcule les deux loadouts. Permet de confier une arme/armure au bon porteur. `unites` : d'un paquet, ce qui en part. */
  transmettreLObjet: (uid: IdDObjet, destinataireId: IdDePorteur, unites?: number) => void;
  /** Pose au sol, à la case du groupe, un objet d'un porteur du groupe et le contenu de son contenant (`objetsAuSol.ts`) ; `unites` : d'un
   *  paquet, hors combat, ce qui s'en pose. */
  poserLObjet: (uid: IdDObjet, unites?: number) => void;
  /** Choisit un id du catalogue d’apparences admis par l’objet ; le défaut retire la clé (#2113). */
  poserLApparence: (uid: IdDObjet, apparence: IdDApparence) => void;
  /** Choisit l'emplacement où une arme se range hors des mains (`emplacementsDeLArme`) ; celui du catalogue retire la clé. #3441 */
  poserLeRangement: (uid: IdDObjet, emplacement: IdDEmplacementDuCorps) => void;
  /** Achète une Augmentation de Caractéristique (coût in/hors-carrière auto, recalc Blessures). */
  acheterLaCaracteristique: (acheteurId: IdDePorteurDAvancement, char: CharKey) => void;
  /** Achète une Augmentation de Compétence (identité skillId+spec) ; acquiert la Compétence de
   *  carrière non connue à 0 ; l'achat via un slot « (Au choix) » libre le désigne. */
  acheterLaCompetence: (acheteurId: IdDePorteurDAvancement, skill: RefDesignee<IdDeCompetence>) => void;
  /** Achète/augmente un Talent (identité talentId+spec ; refusé hors carrière LDB 07 l.93 / Maxi atteint). */
  acheterLeTalent: (acheteurId: IdDePorteurDAvancement, talent: RefDesignee<IdDeTalent>) => void;
  /** Achète un Trait qu'ouvre un Niveau atteint de la carrière. ADE3 71 l.5 */
  acheterLeTrait: (acheteurId: IdDePorteurDAvancement, trait: IdDeTrait) => void;
  /** Le propriétaire de la bête née en Personnage `possessionUid` lui donne `montant` de ses PX. ADE3 68 l.12 ; VDM 82 l.108 */
  donnerDesPx: (possessionUid: IdDePossession, montant: number) => void;
  /** Se défait d'une prise du Talent au prix qu'il déclare (`rachat`). CRB 021 l.171 */
  quitterLeTalent: (acheteurId: IdDePorteurDAvancement, talent: RefDesignee<IdDeTalent>) => void;
  /** Désigne GRATUITEMENT un emplacement « (Au choix) » de la carrière courante (LDB 09 l.40). */
  designerLeCreneau: (acheteurId: IdDePorteurDAvancement, slotKey: IdDeCreneau, option: RefDesignee<IdDeCompetenceOuDeTalent>) => void;
  /** Apprentissage/mémorisation d'un sort (LDB 46/10) — coût PX via engine/grimoire. */
  acheterLeSort: (acheteurId: IdDePorteurDAvancement, sort: IdDeSortAApprendre) => void;
  /** Apprend, sans PX, un petit prodige d'un Domaine que ses Sorts lui ouvrent. ADE3 79 l.13-15 */
  apprendreLeProdige: (acheteurId: IdDePorteurDAvancement, prodige: IdDePetitProdige) => void;
  /** Après perte de la main principale, rachète 1 DR en mêlée pour 100 PX. CRB 038 l.280 */
  entrainerLaMainSecondaire: (acheteurId: IdDePorteurDAvancement) => void;
  /** Achète un composant d'incantation lié à un Sort d'Arcane/Domaine connu. LDB 46 l.116 */
  acheterLaComposante: (membreId: IdDeMembre, spellId: IdDeSort) => void;
  /** Lie un composant d'incantation à lier à un Sort d'Arcane/Domaine connu, ou un objet de sorcier à un Domaine pratiqué.
   *  LDB 46 l.116 ; VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 */
  designerLObjet: (uid: IdDObjet, designe: IdDeSort | IdDeDomaine) => void;
  /** Écrit la Motivation ou la Destinée d'un héros hors combat (LDB 05) — persisté en save + roster. */
  ecrireLHistorique: (membreId: IdDeMembre, patch: { motivation?: IdDeMotivation; destinee?: TexteLibre }) => void;
  /** Tire la prédiction d'un héros à la table de son Talent. LDB 10 l.313 ; CRB 021 l.203 */
  tirerLaDestinee: (membreId: IdDeMembre) => void;
  /** Tire sur la fiche d'un héros un générateur à sortie « héros », avec le compagnon qu'il lie. GMB 36 l.154-156 */
  tirerSurLaFiche: (membreId: IdDeMembre, generateur: IdDeGenerateur, avec?: IdDeHeros) => void;
  /** CRB 021 l.203 */
  fixerLaDestinee: (membreId: IdDeMembre, texteAttendu: TexteLibre, accord: boolean) => void;
  /** Entraîne une prothèse portée par dépense de PX (Fausse jambe → réapprendre l'Esquive, 200 PX, LDB 73). */
  entrainerLaProthese: (uid: IdDObjet) => void;
  /** Change de Carrière/Niveau (validation LDB 07 l.137 / LDB 08 : complétion, +100 hors Classe) ; `alternatif` : l'entrée
   *  visée à ce Niveau, absent pour celle d'origine. #7492 */
  changerDeCarriere: (acheteurId: IdDePorteurDAvancement, newCareer: IdDeCarriere, newLevel: number, alternatif?: IdDeNiveau) => void;
  /** Change de Carrière à l'interlude par l'Activité facultative qui le porte, à son prix. LDB 23 l.106 */
  changerDeCarriereParActivite: (acheteurId: IdDePorteurDAvancement, newCareer: IdDeCarriere, newLevel: number) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  restaurerLaFortune: { classe: 'monde', sujets: [] },
  recruterLeHeros: { classe: 'invité', qui: 'toujours', sujets: [1] },
  creerLaCompagnie: { classe: 'monde', sujets: [] },
  engagerLeHeros: { classe: 'invité', qui: 'toujours', sujets: [0] },
  mettreEnReserve: { classe: 'invité', qui: 'toujours', sujets: [0] },
  affecterAuPatron: { classe: 'invité', qui: 'arg0', sujets: [0, 1] },
  installerLeMembre: { classe: 'monde', sujets: [0] },
  remplacerLeHeros: { classe: 'invité', qui: 'toujours', sujets: [0] },
  equiperLObjet: { classe: 'invité', qui: 'porteurDeLObjet' },
  rangerLObjet: { classe: 'invité', qui: 'porteurDeLObjet' },
  verserLaDose: { classe: 'invité', qui: 'porteurDeLObjet' },
  nourrirLObjet: { classe: 'invité', qui: 'porteurDeLObjet' },
  libererLOccupant: { classe: 'invité', qui: 'porteurDeLObjet' },
  creerLaPanoplie: { classe: 'invité', qui: 'arg0' },
  supprimerLaPanoplie: { classe: 'invité', qui: 'arg0' },
  garnirLaPanoplie: { classe: 'invité', qui: 'arg0' },
  transmettreLObjet: { classe: 'invité', qui: 'porteurDeLObjet' },
  poserLObjet: { classe: 'invité', qui: 'porteurDeLObjet' },
  poserLApparence: { classe: 'invité', qui: 'porteurDeLObjet' },
  poserLeRangement: { classe: 'invité', qui: 'porteurDeLObjet' },
  acheterLaCaracteristique: { classe: 'invité', qui: 'arg0' },
  acheterLaCompetence: { classe: 'invité', qui: 'arg0' },
  acheterLeTalent: { classe: 'invité', qui: 'arg0' },
  acheterLeTrait: { classe: 'invité', qui: 'arg0' },
  donnerDesPx: { classe: 'invité', qui: 'arg0' },
  quitterLeTalent: { classe: 'invité', qui: 'arg0' },
  designerLeCreneau: { classe: 'invité', qui: 'arg0' },
  acheterLeSort: { classe: 'invité', qui: 'arg0' },
  apprendreLeProdige: { classe: 'invité', qui: 'arg0' },
  entrainerLaMainSecondaire: { classe: 'invité', qui: 'arg0' },
  acheterLaComposante: { classe: 'invité', qui: 'arg0' },
  designerLObjet: { classe: 'invité', qui: 'porteurDeLObjet' },
  ecrireLHistorique: { classe: 'invité', qui: 'arg0' },
  tirerLaDestinee: { classe: 'invité', qui: 'arg0' },
  tirerSurLaFiche: { classe: 'invité', qui: 'arg0' },
  fixerLaDestinee: { classe: 'monde', sujets: [0] },
  entrainerLaProthese: { classe: 'invité', qui: 'porteurDeLObjet' },
  changerDeCarriere: { classe: 'invité', qui: 'arg0' },
  changerDeCarriereParActivite: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDuGroupe>;

export function creerActionsDuGroupe(get: Get, set: Set) {
  return {
    recruterLeHeros: (heros, compagnie, options) => recruterLeHeros(get, set, heros, compagnie, options),
    creerLaCompagnie: (label, profil, o) => creerLaCompagnie(get, set, label, profil, o),
    affecterAuPatron: (herosPlaceId, patronId) => affecterAuPatron(get, set, herosPlaceId, patronId),
    engagerLeHeros: (heroId) => engagerLeHeros(get, set, heroId),
    mettreEnReserve: (heroId) => mettreEnReserve(get, set, heroId),
    installerLeMembre: (membreId, logement) => installerLeMembre(get, set, membreId, logement),
    remplacerLeHeros: (heroId, heros) => remplacerLeHeros(get, set, heroId, heros),
    equiperLObjet: (uid, porte) => equiperLObjet(get, set, uid, porte),
    rangerLObjet: (uid, containerUid) => rangerLObjet(get, set, uid, containerUid),
    verserLaDose: (uid, doseUid) => verserLaDose(get, set, uid, doseUid),
    creerLaPanoplie: (heroId) => creerLaPanoplie(get, set, heroId),
    supprimerLaPanoplie: (heroId, id) => supprimerLaPanoplie(get, set, heroId, id),
    garnirLaPanoplie: (heroId, id, slot, uid) => garnirLaPanoplie(get, set, heroId, id, slot, uid),
    transmettreLObjet: (uid, destinataireId, unites) => transmettreLObjet(get, set, uid, destinataireId, unites),
    poserLObjet: (uid, unites) => poserLObjet(get, set, uid, unites),
    poserLApparence: (uid, apparence) => poserLApparence(get, set, uid, apparence),
    poserLeRangement: (uid, emplacement) => poserLeRangement(get, set, uid, emplacement),
    acheterLaCaracteristique: (heroId, char) => acheterLaCaracteristique(get, set, heroId, char),
    acheterLaCompetence: (heroId, skill) => acheterLaCompetence(get, set, heroId, skill),
    acheterLeTalent: (heroId, talent) => acheterLeTalent(get, set, heroId, talent),
    acheterLeTrait: (acheteurId, trait) => acheterLeTrait(get, set, acheteurId, trait),
    donnerDesPx: (possessionUid, montant) => donnerDesPx(get, set, possessionUid, montant),
    designerLeCreneau: (heroId, slotKey, option) => designerLeCreneau(get, set, heroId, slotKey, option),
    quitterLeTalent: (heroId, talent) => void jouerAchatDeProgression(get, set, { verbe: 'quitterLeTalent', args: [heroId, talent] }),
    entrainerLaMainSecondaire: (heroId) => void jouerAchatDeProgression(get, set, { verbe: 'entrainerLaMainSecondaire', args: [heroId] }),
    acheterLeSort: (heroId, sort) => void jouerAchatDeProgression(get, set, { verbe: 'acheterLeSort', args: [heroId, sort] }),
    apprendreLeProdige: (heroId, prodige) => void jouerAchatDeProgression(get, set, { verbe: 'apprendreLeProdige', args: [heroId, prodige] }),
    acheterLaComposante: (heroId, spellId) => acheterLaComposante(get, set, heroId, spellId),
    nourrirLObjet: (uid, nourrir) => nourrirLObjet(get, set, uid, nourrir),
    libererLOccupant: (uid) => libererLOccupant(get, set, uid),
    designerLObjet: (uid, designe) => designerLObjet(get, set, uid, designe),
    ecrireLHistorique: (heroId, patch) => ecrireLHistorique(get, set, heroId, patch),
    tirerLaDestinee: (heroId) => tirerLaDestinee(get, set, heroId),
    tirerSurLaFiche: (heroId, generateur, avec) => tirerSurLaFiche(get, set, heroId, generateur, avec),
    fixerLaDestinee: (heroId, texteAttendu, accord) => fixerLaDestinee(get, set, heroId, texteAttendu, accord),
    entrainerLaProthese: (uid) => entrainerLaProthese(get, set, uid),
    changerDeCarriere: (heroId, newCareer, newLevel, alternatif) => changerDeCarriere(get, set, heroId, newCareer, newLevel, alternatif),
    changerDeCarriereParActivite: (heroId, newCareer, newLevel) => changerDeCarriereParActivite(get, set, heroId, newCareer, newLevel),
    fixerLeGroupe: (p) => {
      const { compagnies, compagnieDuGroupe, catalogue } = get();
      const sienne = garanti(compagnieParId({ compagnies }, compagnieDuGroupe), compagnieDuGroupe, 'compagnie du groupe');
      if (compositionRefusee(get, set, refusDeLaBande(sienne.faction, [...p, ...herosDeLaReserve(sienne)], catalogue))) return;
      get().marquerLesIdsPortes(p);
      const s = get();
      const party = p.map((porteur) => porteurALEquipementEffectif(porteur, s.catalogue));
      const groupe = s.campaignSceneId !== null ? premierJeuDuGroupe(s, party) : { party };
      set({ ...groupe, tailleDuGroupe: Math.max(s.tailleDuGroupe, p.length) });
    },
    // Longues Séances de Jeu (LDB 17 l.47) : réutilise l'Effet `restoreFortune` (NE DUPLIQUE PAS la
    // logique — même case que le début de session, qui appelle `engine/fortune.restoreFortune`).
    // Corps de BLOC, retour CONSOMMÉ (#1508) : une flèche à corps expression typée `() => void` avale le
    // signal en silence. `restoreFortune` est une donnée LITTÉRALE sans canal de dés — d'où le fail-fast.
    restaurerLaFortune: () => { nePeutPasDifferer(applyEffects(get, set, [{ type: 'restoreFortune' }]), 'partyFlow.restaurerLaFortune'); },
  } satisfies FabriqueDuNoyau;
}
