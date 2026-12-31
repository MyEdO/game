/**
 * LA FICHE D'UN COMBATTANT À L'ÉCRAN (#2928) : le statbloc que l'hôte tient ouvert (`FicheOuverte`), sa tête, son
 * profil, ses sections, la possession ou le bien choisi ; et ce que l'écran en reprend ailleurs, le bouton qui ouvre une
 * fiche, les États en puces, les réserves de Points d'un porteur (`ecran/`).
 */
import {
  advancementLabel,
  ambitionsDuPorteur,
  argentEnMots,
  autresCarrieres,
  butinDuSac,
  buildAdvancementView,
  carriereSousLEdition,
  cleDuContact,
  contactPresent,
  MINUTES_PER_DAY,
  nomDuLieu,
  type Contact,
  catalogueDu,
  changementVers,
  composantsOfferts,
  conditionsDuNiveau,
  libelleDeLaCondition,
  COUCHES_D_ARMURE,
  codexLookupById,
  conditionLabel,
  damageString,
  DESIGNATIONS,
  dossierDuBien,
  emplacementDArmure,
  emplacementDeCape,
  enTeteDuPorteur,
  entreeDuCritiqueDeNavire,
  estEquipee,
  estRafistole,
  favorRequiredActivities,
  ficheDuPorteur,
  formatMoney,
  fromBrass,
  gestesDeLObjet,
  offresDesGestesOfferts,
  itemLabel,
  jourImperial,
  LOCALISATIONS_DE_COUP,
  locationLabel,
  membreParId,
  meneurDuMonde,
  metierDeLaPersonne,
  modeleDe,
  niveauSuivant,
  nomDeLaPanoplie,
  nomEnVue,
  acteursEnJeu,
  chanceDisponible,
  porteurParId,
  noteDesConditionnels,
  offresDeCarac,
  offresDeCompetence,
  offresDeSort,
  offresDeTalent,
  penaliteDeMainSecondaire,
  montantAffiche,
  placeDuHeros,
  planEnVue,
  porteurDeLaFiche,
  renvoyable,
  renvoyableDeLObjet,
  porteurEnVue,
  possessionsEnVue,
  rangeSpecLabel,
  rangsDeLaBande,
  peutCommander,
  horsDesRangs,
  refKey,
  refusDeDesignerLeMeneur,
  refusDeFixerLaProgression,
  refusDeNommer,
  refusDeRevoquer,
  refusDeSupprimerSet,
  humanizeOp,
  isVehicle,
  humanizeRefus,
  formatImperial,
  ligneDuHeros,
  setADeuxMains,
  toDate,
  unitesDeLObjet,
  valeurDeLObjet,
  weaponStatParts,
  wornArmourPoints,
  type Catalogue,
  type CharKey,
  type CodexRow,
  type CatalogueDeLaPartie,
  type ChampDeReserve,
  type Combatant,
  type RangDuMembre,
  type EntreeDeLaFiche,
  type EtapeEnVue,
  type FicheDuPorteur,
  type FaitAccompli,
  type GesteAChoix,
  avertissementDInfraction,
  objetsPrevusEnVue,
  objetsPrisEnMain,
  type GesteDuNoyau,
  type RaisonDuRefus,
  type GesteFermable,
  type Jeu,
  type PossessionDeLaFiche,
  type Renvoyable,
  type OffreDeTalent,
  paDeLaPiece,
  designationsOffertes,
  niveauxDeLaCarriere,
  essaiPour,
  etatDeLaBarre,
  allureLabel,
  jusquAuxPenitences,
  difficultyText,
  type TrajetEnVue,
  isPrayerFamily,
  mauxDe,
} from '../noyau/index';
import { bibliothequeDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { careerLabelFor, refLabel } from '../data/schemas/catalogue/libelles';
import { relationDuContactSchema, serviceDuContactSchema } from '../data/schemas/grammaire/contacts';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { NOM_DE_VERBE } from './verbes.generated';
import { apercuDuRenvoyable, faitsDuSort, renvoiDe, terme, termeDuCodex } from './ficheDePnj';
import { parLibelle } from '../lib/ordre.mjs';
import { enPhrase, elision, listeEt, pluriel, t, type MsgKey } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { ameliorationsDuBien } from './ameliorationsDuBien';
import { valeurOuTiret } from '../lib/valeurOuTiret';
import { RESERVES } from './journal';
import { raccourcisDeLaFiche } from './rapides';
import { profilDuVehicule } from './profilDuVehicule';
import { avariesDuBien, gestesDeReparation } from './reparationsDuBien';
import {
  avecCout,
  boutonDeGeste,
  boutonDuNoyau,
  choix,
  entite,
  formulaireDuNoyau,
  jauge,
  ligne,
  puce,
  puceDeBourse,
  type Bouton,
  type Choix,
  type Element,
  type Entite,
  type FicheOuverte,
  type Icone,
  type Portrait,
  type Puce,
  type Ligne,
} from './elements';

/** Le Test que la machine d'un véhicule demande en route. EW 16 l.35-39 */
export const epreuveDeRoute = ({ competence, difficulty, heures }: NonNullable<TrajetEnVue['modes'][number]['epreuve']>, cat: Catalogue): string =>
  t(heures === 1 ? 'ecran.carte.epreuveHoraire' : 'ecran.carte.epreuve', { competence: refLabel('skills', competence, undefined, cat), difficulte: difficultyText(difficulty), heures });

/**
 * Les zones de la fiche que l'hôte tient ouverte (`FicheOuverte`), vides sans elle.
 */
export interface ZonesDeLaFiche {
  /**
   * la fiche ouverte (`ficheDuPorteur`, surface du noyau), en statbloc : le combattant en entité, son id celui du
   * combattant, dont l'hôte montre le portrait (`DessinsDeLHote.portrait`) : son espèce et sa
   * carrière, chacune en puce, ses Blessures en jauge, ses Points de Destin, de Chance, de Résilience et de
   * Détermination quand il en a, sa bourse s'il est un héros du groupe, ses PX (`experience`) s'il peut les dépenser
   * (un membre de la compagnie, sa bête née en Personnage), chacun de ses États en puces, chacune de ses jauges
   * (`jauge/<id>`) en puce, son score et son palier au détail, d'une coque ses Critiques (`etat/critique/<id>`), sa
   * hauteur en vol (`etat/altitude`) et ses pièces (`piece/<n>`, en `alerte` hors service), puis le bouton « Compendium »
   * (`renvoi`) de la créature du
   * bestiaire qu'il désigne, et, pour une bête qui dépense des PX, son propriétaire en puce qui ouvre sa fiche
   * (`proprietaire`), les PX de celui-ci (`proprietaire/px`) et le formulaire qui lui en donne (`{ type: 'donnerDesPx',
   * args: [porteur, montant] }`, sa saisie `montant` de 1 à tous ceux du propriétaire). Chaque chose de la fiche qui
   * s'ouvre (une puce : espèce, carrière, État, case du profil, Compétence,
   * Talent, sort, prière, Trait, Mutation, Atout ou Défaut, couche d'armure vide) a pour `jeu` `{ fiche: { porteur,
   * objet } }`, `objet` son id (celui d'un Atout, `arme/<k>/qualite/<j>` ; celui d'une couche vide,
   * `localisation/<id>/<couche>` ou `localisation/cape`), qui l'ouvre au volet (`fiche.objet`) ; l'ouverte, au ton
   * `reussite`, a pour `jeu` `{ fiche: { porteur } }`, qui le referme. Son aperçu au survol (`apercu`) est celui de
   * l'entrée du Codex qu'elle désigne. Le bouton « Compendium » (`renvoi`) d'une entité ou de la chose ouverte a pour
   * `jeu` `{ compendium: { geste: 'suivre', categorie, id, instance? } }`, son nom montré en instance quand il diffère
   * de celui de l'entrée, que l'hôte ouvre au Compendium (`compendium { ouvrir, categorie, id, instance? }`).
   */
  'fiche.porteur': Entite[];
  /** « Fermer ». */
  'fiche.gestes': Bouton[];
  /**
   * une puce par colonne du profil : le Mouvement, chaque Caractéristique par son abréviation (`carac/<cle>`), les
   * Blessures maximales, d'une coque l'Endurance et les Blessures seules ; son nom au détail ;
   * chacune qui s'ouvre au volet (`fiche.porteur`). Une Caractéristique a sa
   * `page` : son `initiale` et ses `augmentations` (ce qu'elles ajoutent, `+<n>`, `null` sans elles).
   */
  'fiche.profil': Puce[];
  /**
   * chaque section non vide en entité, dans l'ordre du statbloc, son nom au bandeau ; chaque terme s'ouvre au volet
   * (`fiche.porteur`) : Attaques, chaque arme en entité,
   * la valeur de son Test, ses Dégâts, son Allonge ou sa Portée, ses Atouts et Défauts, chacun en puce, et le bouton
   * « Compendium » (`renvoi`) de l'arme du catalogue ; Armure, les PA
   * de chaque localisation couverte ; Traits, puis l'intertitre et chaque Trait à apprendre (`trait/offert/<id>`), son
   * bouton en `page`, « Sans effet en jeu » en valeur quand seul son texte s'achète, et Mutations ; Compétences (`competence/<id>`), la valeur de chaque Test,
   * sa Caractéristique et ses Augmentations au détail, sa `page` : sa Caractéristique (`caracteristique`, son
   * abréviation et sa valeur), ses Augmentations (`augmentations`, `null` sans elles), et pour qui dépense des PX le
   * bouton qui en achète une (`acheter`, son coût en PX au détail, refusé avec sa raison), puis l'intertitre
   * `groupe/offerts` et chaque Compétence de carrière qu'il n'a pas ; Talents (`talent/<id>`) et son niveau, le bouton
   * qui le reprend en `page`, puis l'intertitre et chaque Talent à apprendre ; Sorts, puis l'intertitre et chaque sort
   * à apprendre (`sort/offert/<id>`), son bouton en `page` ; Prières, d'abord la foi du porteur : son dieu
   * (`foi/culte`), ses Points de Péché (`foi/peche`) et chaque commandement reconnu (`foi/commandement/<id>`), son prix
   * en valeur, chaque acte de pénitence (`foi/penitence/<id>`), la Pénitence de la semaine quand elle est faite
   * (`foi/semaine`) et ce que lèvent celles qu'il doit (`foi/due/<rang>`) ; Possessions, chaque possession en bouton qui la
   * nomme, son nombre quand il y en a
   * plusieurs, les équipées d'abord (une arme : tenue dans le set actif) ; il la choisit, `{ fiche }` portant son
   * `objet`, la choisie pressée la laisse ; puis une puce par nature de ses mentions (`mention/<nature>`), la nature
   * au libellé, ses mentions et leur nombre en valeur. Les Possessions ont leur `page` : l'armure portée (`armure`),
   * chaque couche de chaque localisation en puce, sa pièce qui l'ouvre, vide qui ouvre l'emplacement ; les panoplies
   * d'un héros du groupe
   * (`panoplie/<id>`, la tenue au ton `reussite`), chaque main en puce, prise par l'arme de l'autre main au ton
   * `ferme`, ses gestes `prendre` et `oter`, puis `creer` ; ce qu'il porte (`porte`) et ce qui est en vrac ou rangé
   * (`vrac`), chaque possession en bouton, sa `page` son dessin, son nom nu, son contenant (`ou`) et son nombre ; ses
   * Faveurs dues (`faveurs`), chacune en bouton qui l'ouvre, sa `page` son dessin, son niveau et son solde ; ses
   * Contacts (`contacts`), chacun en bouton qui l'ouvre, sa `page` son dessin, son service, sa relation et son absence ;
   * l'expert qu'il connaît (`experts`), en bouton qui l'ouvre, sa `page` son dessin et son métier.
   */
  'fiche.sections': Entite[];
  /** le livre et la page du profil dont le combattant est l'instance, en puce qui ouvre le Compendium sur ce livre
   *  (`terme`). */
  'fiche.source': Puce[];
  /**
   * la chose ouverte au volet. Une chose de règle (`fiche.porteur`) : ses gestes, puis son bouton « Compendium »
   * (`renvoi`) ; sa `page`, son dessin, ce qu'elle est (`sous`), ses faits (`fait/<k>`), le texte du livre (`texte`)
   * et sa `source`, puis ses listes. Une Caractéristique : son initiale, ses Augmentations et sa valeur en faits, le
   * geste qui l'augmente (`augmenter`) ; une Compétence : sa Caractéristique, ses Augmentations et son Test, le geste
   * qui l'augmente ; un Talent, un Trait ou un sort à apprendre, le geste qui l'apprend (`apprendre`), un Trait disant
   * le Niveau qui l'ouvre et s'il est sans effet en jeu ; la carrière : son
   * niveau et son Statut, le geste qui passe au niveau suivant (`niveau`), celui qui rééduque la main secondaire
   * (`main-secondaire`), puis en listes les autres niveaux (`autresNiveaux`) et les carrières de chaque Classe
   * (`classe/<id>`), chacun son coût au détail ; une couche vide : la localisation, ses PA, et ce qu'elle peut porter
   * (`porter`), chaque pièce et le geste qui la porte. Chaque achat refusé avec sa raison.
   * Ou la possession choisie en entité, au ton `reussite` quand elle est équipée : son nombre, son argent et son
   * contenant en puces, le bouton « Compendium » (`renvoi`) de l'objet du catalogue qu'elle instancie, puis chacun de
   * ses gestes, lus du noyau (`gestesDeLObjet`), en bouton ou en liste qui joue son verbe par `jouer`, refusé avec la
   * raison que le verbe applique, en combat celle de l'inventaire : la porter, ou l'ôter quand elle l'est ; la tenir en
   * main principale ou secondaire, pressé pour la main qui la tient, qu'il vide ; l'utiliser ; la ranger dans chaque
   * contenant où elle tient, ou l'en sortir ; la donner à chaque porteur à ses côtés ; la poser au sol, à la case du
   * groupe, avec le contenu de son contenant (`poserLObjet`) ; l'évaluer, la détecter. Sa `page` : son dessin, son
   * nom nu, son contenant (`sous`). Ou la Faveur choisie (`faveur/<id>`) : le geste qui la rompt, sa `page` son
   * dessin, à qui elle est due (`sous`), sa nature et son solde. Ou le Contact choisi (`contact/<clé>`) : le bouton
   * « Compendium » de sa sorte (`renvoi`), sa `page` son dessin, son service, sa relation et son absence. Ou l'expert (`expert`) : le
   * bouton « Compendium » de sa carrière (`renvoi`), sa `page` son dessin et son métier. Ou
   * l'emplacement rapide choisi (`raccourci/<rang>`) : le geste qui le vide, sa `page` son dessin, ce qu'il porte
   * (`sous`) et les listes de ce qu'il peut porter, chaque valeur le geste qui l'y range.
   */
  'fiche.objet': Entite[];
  /**
   * les six emplacements rapides du héros, rang par rang (`raccourci/<rang>`), chacun le bouton qui l'ouvre au volet,
   * pressé quand il l'est : le plein au nom et au dessin de ce qu'il porte, le libre sans dessin ; en combat, ceux de
   * l'actif seul ; vide pour tout autre porteur.
   */
  'fiche.rapides': Bouton[];
}

/** Le bouton d'un geste de la fiche : il montre `fiche` (`null` : la ferme), pressé quand il la montre déjà. */
export const boutonDeFiche = (id: string, libelle: string, fiche: FicheOuverte | null, presse: boolean): Bouton => ({
  type: 'bouton', id, libelle, jeu: { fiche }, presse, focus: false, detail: null, touche: null, refus: null,
});

/** Le bouton qui ouvre le Compendium sur l'entrée que désigne `r`, s'il en désigne une : celui d'une entité (une arme,
 *  une possession, la chose ouverte au volet), qui la nomme déjà. */
const boutonDuRenvoi = (r: Renvoyable): Bouton[] => {
  const jeu = renvoiDe(r);
  return jeu ? [{ type: 'bouton', id: 'renvoi', libelle: t('ecran.fiche.compendium'), jeu, presse: false, focus: false, detail: null, touche: null, refus: null }] : [];
};

/** Ce qui ouvre une chose de la fiche au volet (`fiche.objet`) : la puce `p`, son `volet` bâti à la demande, sous
 *  l'id `objet` (celui de la puce sans lui). */
type Ouvrir = (p: Puce, volet: () => Entite, objet?: string) => Puce;

/** L'ouverture des choses de la fiche `ouverte` : chaque chose ouvrable y inscrit son volet (`volets`) ; pressée, sa
 *  puce ouvre la fiche sur elle (`{ fiche }` portant son `objet`) ; l'ouverte, au ton `reussite`, la referme. */
function ouverture(ouverte: FicheOuverte): { ouvrir: Ouvrir; volets: Map<string, () => Entite> } {
  const volets = new Map<string, () => Entite>();
  return {
    volets,
    ouvrir: (p, volet, objet = p.id) => {
      volets.set(objet, volet);
      const choisie = ouverte.objet === objet;
      return { ...p, ton: choisie ? 'reussite' : p.ton, jeu: { fiche: { porteur: ouverte.porteur, ...(choisie ? {} : { objet }) } } };
    },
  };
}

/** Le dessin d'une chose de règle ouverte au volet (Compétence, Talent, Trait, Caractéristique, État, carrière), d'un
 *  sort ou d'une prière, d'une localisation. */
const ICONE_DE_REGLE = 'interface/etoile';
export const ICONE_DE_SORT = 'navigation/compendium';
const ICONE_DE_LOCALISATION = 'objet/armure';

/** Le volet de la chose `id` que nomme `r` sous le catalogue `cat` : sa page, son dessin `icone`, ce qu'elle est
 *  (`sous`, la nature de son terme au Compendium sans lui), ses `faits` (`fait/<k>`), le texte du livre, ou `texte` à sa place, et sa
 *  `source` (`termeDuCodex`), puis ses `parts` (les listes à choisir) ; ses `gestes`, puis son renvoi au Compendium
 *  (`boutonDuRenvoi`). */
export function voletDuTerme(id: string, r: Renvoyable, icone: string, cat: Catalogue, o: { sous?: string; texte?: string; faits?: [string, string | null][]; gestes?: Element[]; parts?: Element[] } = {}): Entite {
  const lu = termeDuCodex(r.renvoi, cat);
  const sous = o.sous ?? lu?.nature;
  const texte = o.texte ?? lu?.texte;
  return {
    ...entite(id, r.libelle, [...(o.gestes ?? []), ...boutonDuRenvoi(r)]),
    page: entite(id, r.libelle, [
      iconeDe(icone),
      ...(sous ? [ligne('sous', sous)] : []),
      ...(o.faits ?? []).map(([libelle, valeur], k) => puce(`fait/${k}`, libelle, valeur)),
      ...(texte ? [ligne('texte', texte)] : []),
      ...(lu?.source ? [ligne('source', lu.source)] : []),
      ...(o.parts ?? []),
    ]),
  };
}

/** Ce que le porteur d'avancement `id` (`IdDePorteurDAvancement` : un membre de la compagnie du groupe, sa bête née en
 *  Personnage) peut acheter, lu de sa vue
 *  d'avancement (`buildAdvancementView`) : ses Caractéristiques (`offresDeCarac`), ses Compétences
 *  (`offresDeCompetence`) et ses Talents (`offresDeTalent`) par id et Spécialisation (`refKey`), ce qu'il a déjà et
 *  qu'un emplacement à choix peut tenir (`designationsOffertes`), ses sorts (`offresDeSort`) et les composants des
 *  siens (`composantsOfferts`), ce que son niveau demande encore (`conditionsDuNiveau`), le niveau suivant de sa
 *  carrière (`niveauSuivant`), les autres carrières par Classe (`autresCarrieres`), le pas de son modèle ; `null` pour
 *  un autre porteur. */
export function achatsDuHeros(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string) {
  const heros = DESIGNATIONS.IdDePorteurDAvancement.lire(etat).includes(id) ? porteurDeLaFiche(etat, id) : undefined;
  if (!heros) return null;
  const vue = buildAdvancementView(etat, heros);
  const parRef = <T extends { ref: { id: string; spec?: string } }>(offres: readonly T[]) => new Map(offres.map((o) => [refKey(o.ref.id, o.ref.spec), o]));
  return {
    heros, vue, suivant: niveauSuivant(vue), conditions: conditionsDuNiveau(heros, vue, catalogueDu(etat)), pas: modeleDe(heros).pas,
    caracs: new Map(offresDeCarac(vue).map((o) => [o.id, o])),
    competences: parRef(offresDeCompetence(vue)),
    talents: parRef(offresDeTalent(vue)),
    designations: designationsOffertes(vue, heros.id),
    sorts: offresDeSort(etat, heros),
    composants: new Map(composantsOfferts(heros, catalogueDu(etat)).map((o) => [o.id, o])),
    classes: autresCarrieres(etat, heros, vue),
  };
}
type AchatsDuHeros = NonNullable<ReturnType<typeof achatsDuHeros>>;

/** Une offre de la vue d'avancement : son geste, son coût en PX (`null` : non chiffré), son refus. */
type Offre = GesteFermable & { cout: number | null };
/** Une offre à apprendre : d'un Talent, les niveaux que le héros en possède (`possede`) et son Maxi atteint (`auMaxi`). */
type OffreDApprendre = Offre & Partial<Pick<OffreDeTalent, 'possede' | 'auMaxi'>>;
/** Le geste `id` qui achète l'offre `o` au bout de sa ligne : `libelle`, ce qu'elle coûte au détail, refusé avec sa
 *  raison. */
const achatSurLaLigne = (libelle: string, o: Offre, cat: Catalogue): Bouton =>
  ({ ...boutonDeGeste('acheter', libelle, o.geste, humanizeRefus(o.refus, cat)), detail: o.cout === null ? null : t('ecran.px', { px: o.cout }) });
/** Le geste `id` qui achète l'offre `o` au volet : `libelle` dit avec ce qu'elle coûte (`avecCout`), refusé avec sa
 *  raison. */
const achatAuVolet = (id: string, libelle: string, o: Offre, cat: Catalogue): Bouton =>
  boutonDeGeste(id, avecCout(libelle, o.cout === null ? null : { px: o.cout }), o.geste, humanizeRefus(o.refus, cat));

/** Des Augmentations `n` comme la feuille de l'édition de pas `pas` les écrit (leur nombre au pas de 1, ce qu'elles
 *  ajoutent sinon), `null` sans Augmentation. LDB 07 l.47 ; CRB 015 l.7 */
const augmentationsEcrites = (n: number, pas: number): string | null => (n === 0 ? null : pas === 1 ? String(n) : `+${n}`);

/** Un nombre d'exemplaires, dit quand il y en a plusieurs. */
export const nombre = (n: number): string | null => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : null);

/** Où se tient un corps hors du sol, à `altitude` pieds : en vol, ou sous la surface. DPG 30 l.115 */
export const libelleDAltitude = (altitude: number) => (altitude > 0 ? t('ecran.enVol', { altitude }) : t('ecran.enPlongee', { profondeur: -altitude }));

/** Chaque État de `c` en puce, en `alerte`, à son dessin au catalogue `cat` s'il en a un, qui ouvre le Compendium sur lui
 *  (`terme`) ; d'une coque (`isVehicle`), sa hauteur en vol, puis chacun de ses Critiques à son emplacement, une puce par
 *  rangée, sa valeur au nombre de fois qu'il l'a frappée. EER 014 l.45-103 ; MDG 70 l.5-51 */
export function etatsEnPuces(c: Pick<Combatant, 'conditions' | 'bodyShape' | 'altitude' | 'critEntriesSuffered'>, cat: Catalogue): Puce[] {
  const etats = c.conditions.map((e) => {
    const libelle = conditionLabel(e.id);
    const icone = entreeDe('etats', e.id, cat)?.icon;
    return terme({ ...puce(`etat/${e.id}`, libelle, String(e.value), null, 'alerte'), ...(icone ? { icone } : {}) }, renvoyable('etats', e.id, libelle, cat), cat);
  });
  if (!isVehicle(c)) return etats;
  const critiques = (c.critEntriesSuffered ?? []).map((cle) => ({ ...entreeDuCritiqueDeNavire(cle, cat), rafistole: estRafistole(cle) }));
  const memeCritique = (a: (typeof critiques)[number], b: (typeof critiques)[number]) => a.entree.id === b.entree.id && a.rafistole === b.rafistole;
  return [
    ...etats,
    ...(c.altitude ? [{ ...puce('etat/altitude', libelleDAltitude(c.altitude), null), icone: c.altitude > 0 ? 'nautique/vent' : 'voyage/vague' }] : []),
    ...critiques.filter((c, i) => critiques.findIndex((x) => memeCritique(x, c)) === i).map((c) => {
      const { entree, localisation, rafistole } = c;
      const critique = t('shipCrit.line', { loc: refLabel('localisationsDeCoque', { id: localisation }, undefined, cat), label: entree.label });
      const libelle = rafistole ? t('shipCrit.rafistole', { critique }) : critique;
      return terme({ ...puce(`etat/critique/${entree.id}${rafistole ? '/rafistole' : ''}`, libelle, String(critiques.filter((x) => memeCritique(x, c)).length), null, rafistole ? 'neutre' : 'alerte'), icone: 'journal/critique' }, renvoyable('rangeesDeCritiqueDeCoque', entree.id, libelle, cat), cat);
    }),
  ];
}

/** L'id au volet de ce qu'achète l'étape `e` du plan : la Caractéristique, la Compétence, le Talent, le sort offert ou la carrière. MyEdO/game#5215 */
export function choseDeLEtape({ sorts }: Pick<AchatsDuHeros, 'sorts'>, e: EtapeEnVue): string {
  switch (e.genre) {
    case 'carac': return `carac/${e.id}`;
    case 'competence': return `competence/${refKey(e.ref.id, e.ref.spec)}`;
    case 'talent': return idDuTalent(e.ref);
    case 'sort': return `sort/offert/${sorts.find((o) => o.sort === e.id)?.id ?? e.id}`;
    case 'niveau': return 'carriere';
  }
}

/** Les réserves de Points de `c`, une puce par champ (`reserve/<champ>`, `RESERVES`), sans double, celles qu'il a : sur
 *  un Test (`test`), la Chance et les champs que son modèle lit pour la Résilience et la Détermination ; sur sa fiche, le
 *  Destin en tête ; `commune`, la Chance dont il dispose, réserve commune comprise (`chanceDisponible`), dite quand elle
 *  passe la sienne. LDB 48 l.157 ; LDB 17 l.23-24, l.29-32, l.57-68 ; CRB 025 l.30-32 ; CRB 116 l.35 */
export function reservesDuPorteur(c: Pick<Combatant, 'progression' | ChampDeReserve>, sur: 'test' | 'fiche', commune = 0): Puce[] {
  const { resilience, determination } = modeleDe(c).reserves;
  const champs = new Set<ChampDeReserve>([...(sur === 'fiche' ? ['fate' as const] : []), 'fortune', resilience, determination]);
  return [...champs].flatMap((champ) => {
    const valeur = c[champ];
    const { libelle, icone } = RESERVES[champ];
    return valeur === undefined ? [] : [{ ...puce(`reserve/${champ}`, t(libelle), String(valeur)), ...(champ === 'fortune' && commune > valeur ? { detail: t('ecran.fiche.reserveCommune', { n: commune }) } : {}), ...(icone ? { icone } : {}) }];
  });
}

/** Ce que le niveau tenu demande pour s'achever : chaque condition en puce, où le héros en est, au ton `reussite` une
 *  fois remplie ; l'entité au même ton quand le niveau est achevé. */
const passageDuNiveau = ({ vue, conditions }: AchatsDuHeros, cat: Catalogue): Entite =>
  entite('passage', t(vue.completed ? 'ecran.progression.acheve' : 'ecran.progression.pourAchever', { niveau: vue.levelLabel }),
    conditions.map((c) => puce(`condition/${c.genre}`, libelleDeLaCondition(c, cat), t('ecran.jauge', { courant: c.n, max: c.sur }), null, c.n >= c.sur ? 'reussite' : 'neutre')), vue.completed ? 'reussite' : 'neutre');

/** Une entrée de Niveau de carrière (`niveauxDeLaCarriere`). */
type NiveauOffert = ReturnType<typeof niveauxDeLaCarriere>[number];
/** L'id au volet du niveau `n` de la carrière `career` : son rang, et l'entrée d'un alternatif. */
const NIVEAU = 'niveau/';
const objetDuNiveau = (career: string, n: NiveauOffert) => `${NIVEAU}${career}/${n.level}${n.alternatif ? `/${n.id}` : ''}`;
/** Le héros tient-il le niveau `n` de la carrière `career` ? */
const tientLeNiveau = ({ heros, vue }: AchatsDuHeros, career: string, n: NiveauOffert, cat: Catalogue) =>
  career === vue.career && n.level === vue.careerLevel && ligneDuHeros(heros, career, cat).find((l) => l.niveau === n.level)?.id === n.id;

/** Le genre des choses d'une catégorie du Compendium que donne un niveau de carrière, en tête de l'id de leur puce. */
const GENRE_DE_L_APPORT: Readonly<Record<string, string>> = { characteristics: 'attribut', skills: 'competence', talents: 'talent' };

/** Ce qu'un niveau de carrière (`id`, son entrée au Compendium) ouvre et donne : une entité par section de sa fiche
 *  (Caractéristiques, Compétences, Talents, Possessions), chaque chose en puce, son aperçu au survol. */
export function apportsDuNiveau(id: string, cat: Catalogue): Entite[] {
  const enPuce = (r: CodexRow, cle: string): Puce[] => {
    switch (r.t) {
      case 'ref': return [terme(puce(`${GENRE_DE_L_APPORT[r.category] ?? 'objet'}/${cle}`, r.show, r.badge ?? null), renvoyable(r.category, r.id, r.show, cat), cat)];
      case 'chip': return [puce(`objet/${cle}`, r.label, r.badge ?? null)];
      case 'choice': return [puce(`${GENRE_DE_L_APPORT[r.category]}/${cle}`, advancementLabel(r.category, r.advancement), null)];
      default: return [];
    }
  };
  return (codexLookupById('careerLevels', id, bibliothequeDe(cat), cat)?.sections ?? [])
    .map((s, k) => entite(`apport/${k}`, s.title, s.rows.flatMap((r, i) => enPuce(r, `${k}/${i}`))));
}

/** Les niveaux de la carrière `career` en liste : chacun s'ouvre au volet (`voletDuNiveau`), son Statut au détail, ce
 *  qu'il donne au survol ; celui que le héros tient, pressé. */
function parcoursDe(achats: AchatsDuHeros, career: string, cat: Catalogue): Choix {
  const { heros } = achats;
  return choix('parcours', t('ecran.progression.parcours'), niveauxDeLaCarriere(heros, career, cat).map((n) =>
    niveauAOuvrir(heros.id, career, n, n.label, n.statut, cat, tientLeNiveau(achats, career, n, cat))), 'liste');
}

/** Le bouton qui ouvre au volet le niveau `n` de la carrière `career`, sous `libelle`, `detail` au bout de sa ligne. */
const niveauAOuvrir = (porteur: string, career: string, n: NiveauOffert, libelle: string, detail: string, cat: Catalogue, tenu = false): Bouton => ({
  ...boutonDeFiche(objetDuNiveau(career, n), libelle, { porteur, objet: objetDuNiveau(career, n) }, tenu), detail,
  apercu: { nom: n.label, nature: n.statut, lignes: apportsDuNiveau(n.id, cat).map((a) => ({ nom: a.nom, valeur: a.elements.map((e) => (e.type === 'puce' ? e.libelle : '')).join(', ') })) },
});

/** Le volet du niveau de carrière `objet` (`objetDuNiveau`) : sa carrière, son rang et son Statut, ce qu'il ouvre et
 *  donne (`apportsDuNiveau`), les niveaux de sa carrière (`parcoursDe`) ; le geste qui y passe (`changementVers`), à son
 *  coût, refusé avec sa raison, hors de celui que le héros tient ; celui qui revient à sa carrière. LDB 07 l.118-148 ;
 *  CRB 048 l.45, l.72 */
function voletDuNiveau(etat: Jeu & Partial<CatalogueDeLaPartie>, achats: AchatsDuHeros, objet: string, cat: Catalogue): Entite | undefined {
  const { heros, vue } = achats;
  const [career] = objet.slice(NIVEAU.length).split('/');
  const niveau = niveauxDeLaCarriere(heros, career, cat).find((n) => objetDuNiveau(career, n) === objet);
  if (!niveau) return undefined;
  const tenu = tientLeNiveau(achats, career, niveau, cat);
  return voletDuTerme(objet, renvoyable('careerLevels', niveau.id, niveau.label, cat), ICONE_DE_REGLE, cat, {
    sous: t('ecran.progression.niveauDe', { carriere: careerLabelFor({ career, appearance: heros.appearance }, cat), niveau: niveau.level, statut: niveau.statut }),
    gestes: [
      ...(tenu ? [] : [achatAuVolet('devenir', heros.career === career ? t('ecran.progression.monter', { niveau: niveau.level, nom: niveau.label }) : t('ecran.progression.devenir', { niveau: niveau.label }), changementVers(etat, heros, vue, career, niveau.level, niveau.alternatif ? niveau.id : undefined), cat)]),
      boutonDeFiche('carriere', t('ecran.progression.saCarriere'), { porteur: heros.id, objet: 'carriere' }, false),
    ],
    parts: [...apportsDuNiveau(niveau.id, cat), parcoursDe(achats, career, cat)],
  });
}

/** Le volet de la carrière de `f` (`carriere`, `r`) : son niveau et son Statut ; pour un héros de la compagnie
 *  (`achats`), ce que son niveau demande encore (`passageDuNiveau`), le geste qui passe au suivant, celui qui rééduque
 *  la main secondaire (`mainSecondaire`), ceux qui le défont d'un Talent (`aQuitter`), puis les niveaux de sa carrière (`parcoursDe`) et les autres carrières de
 *  chaque Classe en listes, au coût de leur premier niveau, chacun ouvert au volet avant d'y passer (`voletDuNiveau`).
 *  LDB 07 l.118-144 ; LDB 18 l.261 ; CRB 048 l.45, l.72 ; CRB 021 l.171 ; CRB 038 l.280 */
function voletDeLaCarriere(r: Renvoyable, achats: AchatsDuHeros | null, cat: Catalogue): Entite {
  if (!achats) return voletDuTerme('carriere', r, ICONE_DE_REGLE, cat);
  const { heros, vue, suivant, classes, conditions } = achats;
  const malus = vue.mainSecondaire && penaliteDeMainSecondaire(heros, cat);
  return voletDuTerme('carriere', r, ICONE_DE_REGLE, cat, {
    faits: [[t('ecran.progression.niveau'), vue.levelLabel], [t('ecran.progression.statut'), vue.status]],
    gestes: [
      ...(suivant ? [achatAuVolet('niveau', t('ecran.progression.passer', { niveau: suivant.label }), { ...suivant, cout: suivant.cost }, cat)] : []),
      ...(vue.mainSecondaire && malus ? [achatAuVolet('main-secondaire', t('ecran.progression.mainSecondaire', { rang: vue.mainSecondaire.rang, malus: montantAffiche(malus) }), vue.mainSecondaire, cat)] : []),
      ...vue.aQuitter.map((q) => achatAuVolet(`quitter/${q.cle}`, t(q.colere ? 'ecran.progression.seDefaireSousLaColere' : 'ecran.progression.seDefaire', { talent: q.label }), q, cat)),
    ],
    parts: [
      ...(conditions.length ? [passageDuNiveau(achats, cat)] : []),
      parcoursDe(achats, vue.career, cat),
      ...classes.map((c) => choix(`classe/${c.id}`, t('ecran.progression.changer', { classe: c.label }), c.offres.flatMap((o) => {
        const premier = niveauxDeLaCarriere(heros, o.id, cat).find((n) => n.level === o.niveau);
        return premier ? [niveauAOuvrir(heros.id, o.id, premier, o.label, t('ecran.px', { px: o.cout }), cat)] : [];
      }), 'liste')),
    ],
  });
}

/** Le don de PX que reçoit la possession `f` de son propriétaire : lui, en puce qui ouvre sa fiche, ses PX, et le
 *  formulaire du montant (`donnerDesPx`), de 1 à tous ceux qu'il a, refusé comme toute dépense du propriétaire
 *  (`refusPx`) ; rien pour un porteur que nul ne possède. ADE3 68 l.12 ; VDM 82 l.108 */
function donDePx(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur): Element[] {
  const possession = etat.possessions.find((p) => p.uid === f.id);
  const maitre = possession && placeDuHeros(etat, possession.ownerId)?.heros;
  if (!maitre) return [];
  const { xp, refusPx } = buildAdvancementView(etat, maitre);
  const refus = refusPx(1);
  return [
    { ...puce('proprietaire', t('ecran.bien.proprietaire'), nomEnVue(etat, maitre.id) ?? maitre.label), jeu: { fiche: { porteur: maitre.id } } },
    puce('proprietaire/px', t('ecran.progression.pxDuProprietaire'), String(xp)),
    formulaireDuNoyau('donner-des-px', t('ecran.progression.donner'), { geste: { verbe: NOM_DE_VERBE.donnerDesPx, args: [f.id] }, refus }, refus ? [] : [{
      type: 'saisieNombre', id: 'montant', nom: 'montant', libelle: t('ecran.progression.montant'), ton: 'neutre', optionnel: false,
      min: 1, max: xp, pas: 1, valeur: 1,
    }], catalogueDu(etat)),
  ];
}

/** Le porteur de la fiche, la tête de son statbloc : son nom ; son espèce, tue quand son nom ou sa carrière
 *  dit déjà la créature qu'elle nomme (`refChar`), et sa carrière (`voletDeLaCarriere`), chacune en puce qui s'ouvre au volet (`ouvrir`) ; sa Conscience professionnelle, pour le MJ ; ses Blessures en jauge ; ses réserves de Points (`reservesDuPorteur`) ;
 *  sa bourse s'il est un héros du groupe, ses PX s'il les dépense (`achats`) ; chacun de ses États, chaque séquelle et chaque maladie déclarée d'un héros du groupe, chaque garde qu'un dieu pose sur ses gestes, ce qu'il porte jusqu'à la fin de l'aventure
 *  (`FicheDuPorteur.aventure`), puis chacune de ses jauges, en puce qui s'ouvre au volet ; d'une coque, ses Critiques et ses pièces ;
 *  puis chacun des gestes que ses effets lui offrent (`offresDesGestesOfferts`), son
 *  geste au volet ; le bouton qui ouvre le Compendium sur la créature du bestiaire qu'il désigne ; les PX que
 *  son propriétaire lui donne (`donDePx`). */
function teteDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, achats: AchatsDuHeros | null, ouvrir: Ouvrir): Entite {
  const cat = catalogueDu(etat);
  const { carriere } = f;
  const porteur = porteurParId(etat, f.id), du = etat.party.find((h) => h.id === f.id);
  const naissance = f.espece?.renvoi && entreeDe('creatures', entreeDe('species', f.espece.renvoi.id, cat)?.refChar.id, cat)?.label;
  const espece = naissance && [f.nom, carriere?.libelle].some((x) => x === naissance) ? null : f.espece;
  return {
    type: 'entite', id: f.id, ton: 'neutre', nom: f.nom,
    elements: [
      ...(espece === null ? [] : [ouvrir(terme(puce('espece', espece.libelle, null), espece, cat), () => voletDuTerme('espece', espece, ICONE_DE_REGLE, cat))]),
      ...(carriere === null ? [] : [ouvrir(terme(puce('carriere', carriere.libelle, null), carriere, cat), () => voletDeLaCarriere(carriere, achats, cat))]),
      ...(f.conscience ? [ouvrir(terme(puce('conscience', t('ecran.fiche.conscience'), f.conscience.libelle), f.conscience, cat), () => voletDuTerme('conscience', f.conscience!, ICONE_DE_REGLE, cat))] : []),
      ...(f.tire === undefined ? [] : [puce('tire', t('ecran.fiche.tire'), f.tire)]),
      jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
      ...reservesDuPorteur(f.reserves, 'fiche', porteur ? chanceDisponible(porteur, acteursEnJeu(etat)) : undefined),
      ...(du ? [{ ...puceDeBourse(f.bourse), valeur: argentEnMots(f.bourse) }] : []),
      ...(achats ? [puce('experience', t('ecran.experience'), String(achats.vue.xp))] : []),
      ...etatsEnPuces(porteurDeLaFiche(etat, f.id)!, cat).map((p, i) => (i < f.etats.length ? ouvrir(p, () => voletDuTerme(p.id, renvoyable('etats', f.etats[i].id, p.libelle, cat), ICONE_DE_REGLE, cat)) : p)),
      ...(du ? mauxDe(du, cat).map(([id, x]) => ouvrir(terme(puce(id, x.libelle, null, null, 'alerte'), x, cat), () => voletDuTerme(id, x, ICONE_DE_REGLE, cat))) : []),
      ...(f.pieces ?? []).map((p, i) => puce(`piece/${i}`, p.libelle, nombre(p.nombre), p.horsService ? t('ecran.piece.horsService') : null, p.horsService ? 'alerte' : 'neutre')),
      ...f.gardes.map((g, i) => {
        const p = terme(puce(`garde/${i}`, g.libelle, g.dieu, g.detail), g, cat);
        return ouvrir({ ...p, ...(p.apercu ? { apercu: { ...p.apercu, texte: g.detail } } : {}) }, () => voletDuTerme(p.id, g, ICONE_DE_REGLE, cat, { sous: g.dieu, texte: g.detail }));
      }),
      ...f.aventure.map((x, i) => {
        const duree = t('ecran.fiche.aventure');
        const valeur = [x.cible, nombre(x.fois)].filter((v) => v !== null).join(' ') || null;
        return ouvrir(terme(puce(`aventure/${i}`, x.libelle, valeur, duree), x, cat),
          () => voletDuTerme(`aventure/${i}`, x, ICONE_DE_REGLE, cat, { sous: duree, faits: x.cible === null ? [] : [[t('ecran.fiche.contre'), x.cible]] }));
      }),
      ...f.jauges.map((j) => {
        const r = renvoyable('jauges', j.id, j.libelle, cat);
        return ouvrir(terme(puce(`jauge/${j.id}`, j.libelle, String(j.score), j.palier), r, cat), () => voletDuTerme(`jauge/${j.id}`, r, ICONE_DE_REGLE, cat, { parts: j.effets.map((op, k) => ligne(`effet/${k}`, humanizeOp(op, cat))) }));
      }),
      ...offresDesGestesOfferts(etat, f.id).map((r) => {
        const objet = renvoyable(r.ref.category, r.ref.id, r.libelle, cat);
        const id = ['effet', ...r.geste.args.slice(1)].join('/');
        return ouvrir(terme(puce(id, r.libelle, null, null, 'alerte'), objet, cat), () => voletDuTerme(id, objet, ICONE_DE_REGLE, cat, {
          gestes: [boutonDeGeste('geste-offert', t('ecran.offre.geste-offert'), r.geste, humanizeRefus(r.refus, cat))],
        }));
      }),
      ...(f.profil === null ? [] : boutonDuRenvoi(f.profil)),
      ...(achats ? donDePx(etat, f) : []),
      ...placeDansLaBande(etat, f.id),
    ],
  };
}

/** Ce que la bande décide entre deux batailles du tour de campagne pour son membre vivant `id` : qu'il la mène
 *  (`designerLeMeneur`), son rang au départ de la prochaine (`affecterAuRang`), et qu'il en soit lieutenant (`lieutenance`) ; vide pour tout
 *  autre porteur.
 *  MyEdO/game#7160 */
function placeDansLaBande(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string): Element[] {
  const h = etat.party.find((x) => x.id === id && !x.dead);
  if (!h || !etat.tourDeCampagne || etat.battle) return [];
  const mene = meneurDuMonde(etat) === h;
  return [
    {
      ...boutonDeGeste('mener', t(mene ? 'exploration.mene' : 'exploration.mener'), { verbe: NOM_DE_VERBE.designerLeMeneur, args: [id] },
        humanizeRefus(refusDeDesignerLeMeneur(etat, id), catalogueDu(etat)), mene),
      detail: t('exploration.mener.detail'),
    },
    choix('rang', t('formation.rang'), (['devant', 'derriere'] as const).map((rang) =>
      boutonDeGeste(`rang/${rang}`, t(`formation.${rang}`), { verbe: NOM_DE_VERBE.affecterAuRang, args: [id, rang] }, null, rang === (h.rangDeCombat ?? 'devant')))),
    ...lieutenance(etat, id),
  ];
}

/** `h` pourrait-il prendre une place de lieutenant (`peutCommander`) ; jamais sans lieutenants au jeu. PUR. MyEdO/game#7875 */
export function nommable(etat: Pick<Jeu, 'reglageDuTour'>, h: Combatant, cat: Catalogue): boolean {
  const regle = etat.reglageDuTour?.lieutenants;
  return !!regle && peutCommander(h, regle, cat);
}

/** Le rang `rang` d'un membre et ce qu'il vaut ; sans rang, `nommable` à qui peut en prendre un (`nommable`), sinon `homme`. MyEdO/game#7875 */
export const puceDuRang = (rang: RangDuMembre | 'nommable' | 'homme'): Puce => puce(`rang-de-bande/${rang}`, t(`ecran.bande.${rang}`), null, t(`ecran.bande.${rang}.detail`));

/** Le rang du membre `id` dans la bande du groupe (`rangsDeLaBande`), et le geste qui le nomme lieutenant ou le lui retire ; vide sans
 *  lieutenants au jeu (`ReglageDuTour.lieutenants`), et à qui n'en a jamais (`horsDesRangs`). MyEdO/game#7875 */
export function lieutenance(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string): Element[] {
  if (!etat.reglageDuTour?.lieutenants) return [];
  const cat = catalogueDu(etat);
  const rang = rangsDeLaBande(etat, etat.compagnieDuGroupe)(id);
  const h = membreParId(etat, id);
  if (!h || (!rang && horsDesRangs(h, cat))) return [];
  return [
    puceDuRang(rang ?? (nommable(etat, h, cat) ? 'nommable' : 'homme')),
    ...(rang === 'chef' ? [] : [rang
      ? boutonDeGeste('lieutenant', t('ecran.bande.retirer'), { verbe: NOM_DE_VERBE.retirerLeLieutenant, args: [id] }, humanizeRefus(refusDeRevoquer(etat, id), cat))
      : boutonDeGeste('lieutenant', t('ecran.bande.nommer'), { verbe: NOM_DE_VERBE.designerLeLieutenant, args: [id] }, humanizeRefus(refusDeNommer(etat, id), cat))]),
  ];
}

/** Les colonnes du profil de `f`, chacune son id, son abréviation, sa valeur, son nom et sa règle au Compendium, et sa
 *  Caractéristique quand elle en est une : le Mouvement, hors d'une coque, chaque Caractéristique, les Blessures à leur maximum. */
const colonnesDuProfil = (f: FicheDuPorteur) => [
  ...(f.pieces ? [] : [{ id: 'profil/m', abrege: t('ecran.statbloc.m'), valeur: f.mouvement, nom: t('ecran.jauge.mouvement'), regle: 'mouvement', faits: [
    [t('ecran.fiche.sansCharge'), String(f.mouvementSansCharge)],
    ...(f.chargeSurLeMouvement ? [[t('ecran.bien.encombrement'), avecSigne(f.chargeSurLeMouvement)]] : []),
    [t('ecran.fiche.actuel'), String(f.mouvement)],
  ] as [string, string][] }]),
  ...f.caracteristiques.map((c) => ({ id: `carac/${c.cle}`, abrege: c.abrege, valeur: c.valeur, nom: c.libelle, regle: c.cle as string, carac: c })),
  { id: 'profil/b', abrege: t('ecran.statbloc.b'), valeur: f.blessures[1], nom: t('ecran.jauge.blessures'), regle: 'blessure' },
];
/** La règle d'une colonne du profil, l'entrée de son nom aux Caractéristiques du catalogue `cat`. */
const regleDeLaColonne = (x: { nom: string; regle: string }, cat: Catalogue): Renvoyable => renvoyable('characteristics', x.regle, x.nom, cat);

/** Le profil du statbloc de `f` sous le catalogue `cat`, une puce par colonne (`colonnesDuProfil`), son nom au détail,
 *  qui ouvre le Compendium sur sa règle (`terme`). */
export const profilDeLaFiche = (f: FicheDuPorteur, cat: Catalogue): Puce[] =>
  colonnesDuProfil(f).map((x) => terme(puce(x.id, x.abrege, valeurOuTiret(x.valeur), x.nom), regleDeLaColonne(x, cat), cat));

/** Le profil de la fiche de `f` : chaque colonne (`colonnesDuProfil`) qui s'ouvre au volet (`ouvrir`) ; une
 *  Caractéristique porte en `page` son `initiale` et ses `augmentations` (ce qu'elles ajoutent), et son volet son
 *  initiale, ses Augmentations et sa valeur, puis le geste qui en achète une quand la carrière du héros l'offre
 *  (`achats`). LDB 07 l.45 ; CRB 045 l.15 */
function profilOuvrable(f: FicheDuPorteur, achats: AchatsDuHeros | null, cat: Catalogue, ouvrir: Ouvrir): Puce[] {
  return colonnesDuProfil(f).map((x) => {
    const r = regleDeLaColonne(x, cat);
    const p = terme(puce(x.id, x.abrege, valeurOuTiret(x.valeur), x.nom), r, cat);
    const c = 'carac' in x ? x.carac : undefined;
    if (!c) {
      const faits: [string, string][] = ('faits' in x && x.faits) || [];
      return {
        ...ouvrir(p, () => voletDuTerme(x.id, r, ICONE_DE_REGLE, cat, { faits })),
        ...(faits.length ? { page: entite(x.id, x.nom, faits.map(([libelle, valeur], k) => puce(`fait/${k}`, libelle, valeur))) } : {}),
      };
    }
    if (c.valeur === null) return ouvrir(p, () => voletDuTerme(x.id, r, ICONE_DE_REGLE, cat));
    const offre = achats?.caracs.get(c.cle);
    const augmentations = c.augmentations ? `+${c.augmentations}` : null;
    return {
      ...ouvrir(p, () => voletDuTerme(x.id, r, ICONE_DE_REGLE, cat, {
        faits: [[t('ecran.progression.initiale'), String(c.initiale)], [t('ecran.progression.augmentations'), augmentations ?? '0'],
          ...c.modificateurs.map((m): [string, string] => [m.libelle, avecSigne(m.valeur)]), [t('ecran.progression.actuelle'), String(c.valeur)]],
        gestes: offre ? [achatAuVolet('augmenter', t('ecran.progression.augmenter'), offre, cat)] : [],
      })),
      page: entite(c.cle, c.libelle, [puce('initiale', t('ecran.progression.initiale'), String(c.initiale)), puce('augmentations', t('ecran.progression.augmentations'), augmentations), ...c.modificateurs.map((m, k) => puce(`modificateur/${k}`, m.libelle, avecSigne(m.valeur)))]),
    };
  });
}

/** Les sections du statbloc, dans l'ordre où il les montre (l'Atelier des PNJ, #3678), et la clé du catalogue de
 *  leur bandeau. */
const SECTIONS_DU_STATBLOC = {
  attaques: 'ecran.statbloc.attaques',
  armure: 'ecran.statbloc.armure',
  traits: 'ecran.statbloc.traits',
  mutations: 'ecran.statbloc.mutations',
  competences: 'ecran.statbloc.competences',
  talents: 'ecran.statbloc.talents',
  desc: 'ecran.statbloc.description',
  enfants: 'ecran.statbloc.enfants',
  caractere: 'ecran.statbloc.caractere',
  sorts: 'ecran.statbloc.sorts',
  prieres: 'ecran.statbloc.prieres',
  possessions: 'ecran.statbloc.possessions',
  parcours: 'ecran.statbloc.parcours',
} as const;

/** L'id d'un Talent de la fiche par son id et sa Spécialisation (`refKey`). */
const idDuTalent = (r: { id: string; spec?: string }) => `talent/${refKey(r.id, r.spec)}`;
/** Les Talents de `f` sous le catalogue `cat`, chacun en puce (`terme`, `idDuTalent`) et son nombre. */
export const talentsDeLaFiche = (f: FicheDuPorteur, cat: Catalogue): Puce[] => f.talents.map((x) => terme(puce(idDuTalent(x), x.libelle, nombre(x.fois)), x, cat));

/** Les Attaques de `f` (`pageDesAttaques`), la meilleure au contact et la meilleure à distance d'abord, puis par valeur de Test, chacune sous la puce qui la nomme (`arme`). */
function attaquesParValeur(f: FicheDuPorteur, cat: Catalogue): Entite[] {
  const parValeur = [...f.armes].sort((a, b) => b.valeur - a.valeur);
  const tetes = [parValeur.find((a) => a.profil.portee === null), parValeur.find((a) => a.profil.portee !== null)].filter((a) => a !== undefined);
  const armes = [...tetes, ...parValeur.filter((a) => !tetes.includes(a))];
  return pageDesAttaques({ ...f, armes }, cat, (p) => p).elements.flatMap((a, i) => (a.type === 'entite' ? [{ ...a, elements: [terme(puce('arme', a.nom, null), armes[i], cat), ...a.elements] }] : []));
}

/** La fiche de `f` hors de l'écran de la fiche, sous le catalogue `cat` : son profil (`profilDeLaFiche`), chacune de ses Attaques, la meilleure d'abord (`attaquesParValeur`), ses Compétences par nom, ses Talents, ses Mutations puis ses Traits ; chaque terme montre au survol ce qu'en dit le livre (`terme`). */
export const ficheEnBref = (f: FicheDuPorteur, cat: Catalogue): Element[] => [
  ...profilDeLaFiche(f, cat),
  ...attaquesParValeur(f, cat),
  ...[...f.competences].sort((a, b) => parLibelle(a.libelle, b.libelle)).map((x, i) => terme(puce(`competence/${i}`, x.libelle, String(x.valeur)), x, cat)),
  ...talentsDeLaFiche(f, cat),
  ...f.mutations.map((x, i) => terme(puce(`mutation/${i}`, x.libelle, null), x, cat)),
  ...f.traits.map((x, i) => terme(puce(`trait/${i}`, x.libelle, null), x, cat)),
  ...[...f.sorts, ...f.prieres].map((x, i) => terme(puce(`sort/${i}`, x.libelle, null), x, cat)),
];

/** L'intertitre des choses qu'un héros peut apprendre, à la suite de celles qu'il a, et elles ; rien sans elles. */
const aApprendre = (puces: Puce[]): Element[] => (puces.length ? [ligne('groupe/offerts', t('ecran.progression.offertes')), ...puces] : []);

/** Chaque section du statbloc de `f`, ses termes en éléments, chaque terme qui s'ouvre au volet (`ouvrir`,
 *  `voletDuTerme`) : chaque arme en entité, la valeur de son Test, ses Dégâts et son Allonge ou sa Portée, ses Atouts et
 *  Défauts, chacun en puce, et le bouton de l'arme ; les Points d'Armure de chaque localisation qui en porte ; ses
 *  Traits, puis ceux que sa carrière offre sans qu'il les ait, dits sans effet en jeu avant l'achat quand ils le sont, et
 *  ses Mutations ; ses Compétences par nom, la valeur de leur Test, leur Caractéristique et leurs
 *  Augmentations au détail et en `page` (`caracteristique`, `augmentations`), le geste qui en achète une au bout de
 *  leur ligne (`acheter`), puis celles que sa carrière offre sans qu'il en ait (`aApprendre`) ; ses Talents et leur
 *  niveau, le geste qui en reprend un, puis ceux à apprendre ; ses sorts, puis ceux qu'il peut apprendre, hors prières ; sa
 *  foi (`FicheDuPorteur.foi`), son dieu, ses Points de Péché, le prix de chaque commandement reconnu, ses actes de
 *  pénitence et les Pénitences qu'il doit, puis ses prières et celles qu'il peut apprendre ; chacune de ses possessions
 *  en bouton qui la nomme, les équipées d'abord : il la choisit (`ouverte.objet`) ; la choisie, pressée, se laisse ; puis ses mentions, une puce par nature. L'achat est celui de la
 *  vue d'avancement du porteur (`achats`). LDB 07 ; CRB 045 ; ADE3 71 l.5 */
function sectionsDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, ouverte: FicheOuverte, achats: AchatsDuHeros | null, ouvrir: Ouvrir): Record<keyof typeof SECTIONS_DU_STATBLOC, Element[]> {
  const cat = catalogueDu(etat);
  const prevus = achats && objetsPrevusEnVue(etat, f.id);
  const carac = new Map(f.caracteristiques.map((c) => [c.cle, c]));
  const pas = achats?.pas ?? modeleDe(f.reserves).pas;
  const entrees = (id: string, liste: readonly EntreeDeLaFiche[], icone: string): Puce[] =>
    liste.map((x, i) => ouvrir(terme(puce(`${id}/${i}`, x.libelle, null), x, cat), () => voletDuTerme(`${id}/${i}`, x, icone, cat, { faits: faitsDuSort(x.renvoi, cat) })));
  const augmenter = (o: Offre | undefined) => (o ? [achatAuVolet('augmenter', t('ecran.progression.augmenter'), o, cat)] : []);
  /** Ce qu'achète l'offre `o` : le niveau suivant d'un Talent que le héros possède (`possede`) sous son Maxi (`auMaxi`),
   *  sinon la chose. LDB 10 l.9, l.18 */
  const libelleDApprendre = (o: OffreDApprendre) => (o.possede && !o.auMaxi ? t('ecran.progression.apprendreLeNiveau', { niveau: o.possede + 1 }) : t('ecran.progression.apprendre'));
  const apprendre = (o: OffreDApprendre | undefined) => (o ? [achatAuVolet('apprendre', libelleDApprendre(o), o, cat)] : []);
  /** Le Trait `r` en puce `id` qui s'ouvre au volet, l'achat de l'offre `o` au bout de sa ligne et au volet, avec le Niveau
   *  qui l'ouvre ; sans effet en jeu, dit sur sa ligne tant qu'il n'est pas pris, et au volet. */
  const trait = (id: string, r: Renvoyable, o: AchatsDuHeros['vue']['traits'][number] | undefined): Puce => {
    const offre = o && { ...o, cout: o.cost };
    return {
      ...ouvrir(terme(puce(id, r.libelle, o?.sansEffetEnJeu && !o.owned ? t('ecran.progression.sansEffet') : null), r, cat), () => voletDuTerme(id, r, (r.renvoi && entreeDe('traits', r.renvoi.id, cat)?.icon) ?? ICONE_DE_REGLE, cat, {
        faits: o ? [[t('ecran.progression.niveau'), String(o.niveau)], ...(o.sansEffetEnJeu ? [[t('ecran.progression.effet'), t('ecran.progression.effet.aucun')] as [string, string]] : [])] : [],
        gestes: apprendre(offre),
      })),
      ...(offre ? { page: entite(id, r.libelle, [achatSurLaLigne(libelleDApprendre(offre), offre, cat)]) } : {}),
    };
  };
  /** Le geste qui désigne, sans achat, pour l'emplacement à choix `o` ce que le héros a déjà. */
  const designer = (o: { entry: string; geste: GesteFermable['geste'] } | undefined) => (o ? [boutonDeGeste('designer', t('ecran.progression.designer', { emplacement: o.entry }), o.geste, null)] : []);
  const competence = (id: string, r: Renvoyable, k: CharKey, avances: number, valeur: number | null, offre: Offre | undefined, emplacement?: Parameters<typeof designer>[0]): Puce => {
    const c = carac.get(k)!;
    const aug = augmentationsEcrites(avances, pas);
    return {
      ...ouvrir(terme(puce(id, r.libelle, valeur === null ? null : String(valeur), t('ecran.fiche.competence', { carac: c.abrege, base: valeurOuTiret(c.valeur), avances })), r, cat), () => voletDuTerme(id, r, ICONE_DE_REGLE, cat, {
        faits: [[c.abrege, valeurOuTiret(c.valeur)], [t('ecran.progression.augmentations'), aug ?? '0'], ...(valeur === null ? [] : [[t('ecran.statbloc.test'), String(valeur)] as [string, string]])],
        gestes: [...augmenter(offre), ...designer(emplacement)],
      })),
      page: entite(id, r.libelle, [
        puce('caracteristique', c.abrege, String(c.valeur)),
        puce('augmentations', t('ecran.progression.augmentations'), aug),
        ...(offre ? [achatSurLaLigne(t('ecran.progression.pas', { pas }), offre, cat)] : []),
      ]),
    };
  };
  /** Les prières (`priere`), ou les autres sorts, qu'il peut apprendre, chacun à son prix au bout de sa ligne. */
  const sortsAApprendre = (priere: boolean): Element[] => aApprendre((achats?.sorts ?? []).filter((o) => isPrayerFamily(entreeDe('spells', o.sort, cat)!.famille) === priere).map((o) => {
    const id = `sort/offert/${o.id}`;
    const r = renvoyable('spells', o.sort, o.label, cat);
    return { ...ouvrir(terme(puce(id, o.label, null), r, cat), () => voletDuTerme(id, r, ICONE_DE_SORT, cat, { gestes: apprendre(o) })), page: entite(id, o.label, [achatSurLaLigne(libelleDApprendre(o), o, cat)]) };
  }));
  const competences = f.competences.map((c) => refKey(c.id, c.spec));
  const talents = f.talents.map((x) => refKey(x.id, x.spec));
  return {
    attaques: f.armes.map((a, i) => ({
      type: 'entite', id: `arme/${i}`, ton: 'neutre', nom: a.libelle,
      elements: [
        puce('test', t('ecran.statbloc.test'), String(a.valeur)),
        ...weaponStatParts(a.profil, cat).map((x, j) => puce(`stat/${j}`, x, null)),
        ...qualitesOuvrables(a, i, cat, ouvrir),
        ...boutonDuRenvoi(a),
      ],
    })),
    armure: f.armure.map((a, i) => puce(`armure/${i}`, a.localisation.nom, String(a.pa))),
    traits: [
      ...f.traits.map((x, i) => trait(`trait/${i}`, x, achats?.vue.traits.find((o) => o.owned && o.trait === x.renvoi?.id))),
      ...aApprendre((achats?.vue.traits ?? []).filter((o) => !o.owned).map((o) => trait(`trait/offert/${o.trait}`, renvoyable('traits', o.trait, o.label, cat), o))),
    ],
    mutations: entrees('mutation', f.mutations, ICONE_DE_REGLE),
    competences: [
      ...f.competences
        .map((c, i) => competence(`competence/${competences[i]}`, c, c.caracteristique, c.avances, c.valeur, achats?.competences.get(competences[i]), achats?.designations.competences.get(competences[i])))
        .sort((a, b) => parLibelle(a.libelle, b.libelle)),
      ...aApprendre([...achats?.competences ?? []].filter(([cle]) => !competences.includes(cle))
        .map(([cle, o]) => competence(`competence/${cle}`, renvoyable('skills', o.ref.id, o.label, cat), o.caracteristique, o.points, null, o))),
    ],
    talents: [
      ...talentsDeLaFiche(f, cat).map((p, i) => {
        const offre = achats?.talents.get(talents[i]);
        return {
          ...ouvrir(p, () => voletDuTerme(p.id, f.talents[i], ICONE_DE_REGLE, cat, {
            gestes: [...apprendre(offre), ...designer(achats?.designations.talents.get(talents[i])), ...(prevus?.talent === f.talents[i].id ? [listeDObjet('poches', t('ecran.fiche.poches'), prevus.offre, cat)] : [])],
          })),
          ...(offre ? { page: entite(p.id, p.libelle, [achatSurLaLigne(libelleDApprendre(offre), offre, cat)]) } : {}),
        };
      }),
      ...aApprendre([...achats?.talents ?? []].filter(([cle]) => !talents.includes(cle)).map(([, o]) => {
        const id = idDuTalent(o.ref);
        const r = renvoyable('talents', o.ref.id, o.label, cat);
        return { ...ouvrir(terme(puce(id, o.label, null), r, cat), () => voletDuTerme(id, r, ICONE_DE_REGLE, cat, { gestes: apprendre(o) })), page: entite(id, o.label, [achatSurLaLigne(libelleDApprendre(o), o, cat)]) };
      })),
    ],
    parcours: elementsDuParcours(etat, f, achats, cat),
    enfants: (f.enfants ?? []).map((e) => ligne(`enfant/${e.concuLe}/${e.avec.id}`, t(e.sexe ? `ecran.enfant.${e.sexe}` : 'ecran.enfant.terme', { avec: e.avec.nom, date: formatImperial(e.neLe ?? e.terme, cat) }))),
    desc: f.desc === null ? [] : [ligne('desc', f.desc)],
    caractere: [
      ...(f.caractere?.rangees ?? []).map(({ id, etape, avec, rangee }) =>
        ouvrir(terme(puce(`caractere/${id}`, etape, rangee.libelle, avec), rangee, cat), () => voletDuTerme(`caractere/${id}`, rangee, ICONE_DE_REGLE, cat))),
      ...(f.caractere?.tirages ?? []).map(({ id, ...tirage }) => boutonDuNoyau(`caractere/tirer/${id}`, tirage, cat)),
    ],
    sorts: [
      ...f.sorts.map((x, i) => {
        const id = `sort/${i}`;
        const o = x.renvoi && achats?.composants.get(x.renvoi.id);
        const prix = o && formatMoney(o.prix);
        return {
          ...ouvrir(terme(puce(id, x.libelle, null), x, cat), () => voletDuTerme(id, x, ICONE_DE_SORT, cat, { faits: faitsDuSort(x.renvoi, cat), gestes: o ? [boutonDeGeste('composant', avecCout(t('ecran.progression.acheterUnComposant'), { prix: o.prix }), o.geste, humanizeRefus(o.refus, cat))] : [] })),
          ...(o && prix ? { page: entite(id, x.libelle, [{ ...boutonDeGeste('acheter', t('ecran.progression.composant'), o.geste, humanizeRefus(o.refus, cat)), detail: prix }]) } : {}),
        };
      }),
      ...sortsAApprendre(false),
    ],
    prieres: [
      ...(f.foi ? [...rangeesDeLaFoi(f.foi).map(({ element: e, fiche }) => {
        if (e.type !== 'puce') return e;
        const r = fiche ? renvoyable(fiche.category, fiche.id, e.libelle, cat) : f.foi!.culte;
        return ouvrir(terme(e, r, cat), () => voletDuTerme(e.id, r, ICONE_DE_REGLE, cat));
      }),
        ...(f.prieres.length ? [ligne('groupe/prieres', t('ecran.statbloc.prieres'))] : [])] : []),
      ...entrees('priere', f.prieres, ICONE_DE_SORT),
      ...sortsAApprendre(true),
    ],
    possessions: [
      ...boutonsDesPossessions(f, ouverte, cat),
      ...possessionsEnVue(etat, f.id).map((b): Entite => ({
        type: 'entite', id: `bien/${b.uid}`, ton: 'neutre', nom: b.nom,
        elements: [
          puce('nature', t(`ecran.bien.${b.nature}`), null),
          boutonDeFiche('dossier/' + b.uid, t('ecran.bien.ouvrir'), { porteur: f.id, objet: 'bien/' + b.uid }, ouverte.objet === 'bien/' + b.uid),
          ...(enTeteDuPorteur(etat, b.uid) ? [boutonDeFiche('fiche/' + b.uid, t('ecran.fiche.ouvrir'), { porteur: b.uid }, false)] : []),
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
  };
}

/** Une ligne ou une puce de la foi, et la fiche du Codex qu'elle ouvre, celle du culte sans `fiche`. */
type RangeeDeLaFoi = { element: Ligne | Puce; fiche?: { category: string; id: string } };

/** Les éléments de la foi `foi` (`rangeesDeLaFoi`). */
export const elementsDeLaFoi = (foi: NonNullable<FicheDuPorteur['foi']>): (Ligne | Puce)[] => rangeesDeLaFoi(foi).map((r) => r.element);

/** La foi `foi` d'un porteur : son culte, ses Points de Péché et ce qu'ils risquent, chaque commandement et son prix, chaque acte
 *  de pénitence, la minute où le prochain comptera, et ce que lève chaque Pénitence due. LDB 40 l.25-36, l.75-85, l.95 */
function rangeesDeLaFoi(foi: NonNullable<FicheDuPorteur['foi']>): RangeeDeLaFoi[] {
  const { peche, penitenceRouverteLe } = foi;
  const date = penitenceRouverteLe === null ? null : jourImperial(toDate(penitenceRouverteLe));
  const groupe = (id: string, titre: string, puces: Puce[]): RangeeDeLaFoi[] => (puces.length ? [ligne(`groupe/${id}`, titre), ...puces] : []).map((element) => ({ element }));
  return [
    { element: puce('foi/culte', t('ecran.fiche.culte'), foi.culte.libelle) },
    { element: puce('foi/peche', t('ecran.fiche.pointsDePeche'), String(peche), peche ? t('offre.colere', { n: peche, s: pluriel(peche) }) : null), fiche: { category: 'characteristics', id: 'peche' } },
    ...groupe('commandements', t('codex.fiche.commandements'), foi.commandements.map((k) => puce(`foi/commandement/${k.id}`, k.libelle, t('codex.fiche.peche', { n: k.peche, s: pluriel(k.peche) })))),
    ...groupe('penitences', t('codex.fiche.penitences'), foi.penitences.map((p) => puce(`foi/penitence/${p.id}`, p.libelle, null))),
    ...(date === null ? [] : [{ element: puce('foi/semaine', t('ecran.fiche.penitenceDeLaSemaine'), t('ecran.fiche.penitenceDeLaSemaine.faite', { le: elision('le', date), date })) }]),
    ...groupe('dues', t('ecran.fiche.penitenceDue'), foi.dues.map((d, i) => puce(`foi/due/${i}`, d.leve, jusquAuxPenitences(d.reste)))),
  ];
}

/** « Infraction (<dieu>) : N Points de Péché », ce que `faits` coûteraient à `c` (`avertissementDInfraction`), `null` sans infraction. LDB 40 l.31 */
export function trahison(etat: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant | undefined, faits: readonly FaitAccompli[]): string | null {
  const a = c && avertissementDInfraction(c, faits, etat.gameTime, catalogueDu(etat));
  return a ? t('infraction.trahit', { dieu: a.dieu, n: a.peche, s: pluriel(a.peche) }) : null;
}

/** Les Atouts et Défauts de l'arme `a`, la `i`-ième de la fiche, chacun en puce (`qualite/<j>`) qui s'ouvre au volet
 *  sous l'id `arme/<i>/qualite/<j>`. */
const qualitesOuvrables = (a: FicheDuPorteur['armes'][number], i: number, cat: Catalogue, ouvrir: Ouvrir): Puce[] => a.qualites.map((x, j) => {
  const objet = `arme/${i}/qualite/${j}`;
  return ouvrir(terme(puce(`qualite/${j}`, x.libelle, null), x, cat), () => voletDuTerme(objet, x, ICONE_DE_REGLE, cat), objet);
});

/** « Porté », accordé à la possession (`PossessionDeLaFiche.accord`). */
const PORTEE = {
  masculin: 'ecran.fiche.porte', feminin: 'ecran.fiche.portee', masculinPluriel: 'ecran.fiche.portes', femininPluriel: 'ecran.fiche.portees',
} as const satisfies Record<PossessionDeLaFiche['accord'], MsgKey>;

/** Où est la possession `p`, dit en bout de sa ligne : en main, portée (accordée à elle), dans une autre panoplie, le
 *  Sort qu'un composant favorise ou qu'il est à lier, le contenant où elle est rangée. */
function ouEst(p: PossessionDeLaFiche): string | null {
  switch (p.etat?.sorte) {
    case 'enMain': return t('ecran.fiche.enMain');
    case 'autrePanoplie': return t('ecran.fiche.autrePanoplie');
    case 'portee': return t(PORTEE[p.accord]);
    case 'composant': return p.etat.lie ?? t('ecran.fiche.aLier');
    default: return p.contenant === null ? null : t('ecran.objet.contenant', { contenant: p.contenant.nom });
  }
}

/** Le dessin d'un objet, sur sa page. */
const iconeDe = (icone: string): Icone => ({ type: 'icone', id: 'icone', icone });

/** Chaque possession de `f` en bouton qui la nomme, les équipées d'abord : il la choisit (`ouverte.objet`), la choisie,
 *  pressée, se laisse ; sa `page`, son nom nu, son dessin, où elle est (`ouEst`) et son nombre. */
const boutonsDesPossessions = (f: FicheDuPorteur, ouverte: FicheOuverte, cat: Catalogue): Bouton[] => [...f.possessions]
  .sort((a, b) => Number(estEquipee(b)) - Number(estEquipee(a)))
  .map((p) => {
    const choisie = ouverte.objet === p.uid;
    const libelle = p.nombre > 1 ? t('ecran.fiche.possession', { libelle: p.libelle, nombre: p.nombre }) : p.libelle;
    return {
      ...boutonDeFiche(`possession/${p.uid}`, libelle, { porteur: f.id, ...(choisie ? {} : { objet: p.uid }) }, choisie),
      apercu: apercuDuRenvoyable(p, cat),
      page: entite(p.uid, p.libelle, [
        iconeDe(p.icone),
        ...[ouEst(p)].flatMap((ou) => (ou === null ? [] : [puce('ou', ou, null)])),
        ...[nombre(p.nombre)].flatMap((n) => (n === null ? [] : [puce('nombre', n, null)])),
      ]),
    };
  });

/** La page des Attaques de `f` : chaque arme en entité, son dessin, la valeur de son Test, ses Dégâts (`degats`, sa
 *  formule ; `degats/total`, leur total), son Allonge ou sa Portée, la note de ses Dégâts conditionnels, ses Atouts et
 *  Défauts, chacun en puce qui s'ouvre au volet (`qualitesOuvrables`), et le bouton qui ouvre le Compendium sur elle. */
const pageDesAttaques = (f: FicheDuPorteur, cat: Catalogue, ouvrir: Ouvrir): Entite => entite('attaques', t('ecran.statbloc.attaques'), f.armes.map((a, i) => {
  const { degats, portee, allonge, conditionnels } = a.profil;
  const note = noteDesConditionnels(conditionnels, cat);
  return entite(`arme/${i}`, a.libelle, [
    iconeDe(a.icone),
    puce('test', t('ecran.statbloc.test'), String(a.valeur)),
    ...(degats ? [puce('degats', t('codex.fiche.degats'), damageString(degats.formule)), puce('degats/total', t('codex.fiche.degats'), String(degats.total))] : []),
    ...(portee !== null ? [puce('portee', t('codex.fiche.portee'), rangeSpecLabel(portee))] : allonge ? [puce('allonge', t('codex.fiche.allonge'), allonge)] : []),
    ...(note ? [puce('conditionnels', note, null)] : []),
    ...(a.munitionManquante ? [puce('munition', t('ecran.arme.sansMunition', { munition: enPhrase(a.munitionManquante) }), null, null, 'alerte')] : []),
    ...qualitesOuvrables(a, i, cat, ouvrir),
    ...boutonDuRenvoi(a),
  ]);
}));

/** Les puces du Contact `c` de l'état `etat` : son service, sa relation, et les jours de son absence. DSLF 052 l.7-18 */
const pucesDuContact = (etat: Pick<Jeu, 'gameTime'>, c: Contact): Puce[] => [
  puce('service', t('ecran.contact.service'), libelleDeValeur(serviceDuContactSchema, c.service)),
  puce('relation', t('ecran.contact.relation'), libelleDeValeur(relationDuContactSchema, c.relation)),
  ...(contactPresent(c, etat.gameTime) ? [] : [puce('absent', t('ecran.contact.absent'), t('ecran.contact.jours', { jours: Math.ceil(((c.absentJusqua ?? 0) - etat.gameTime) / MINUTES_PER_DAY) }))]),
];
/** Le nom du Contact `c`, sa sorte et son lieu. */
const nomDuContact = (etat: Jeu & Partial<CatalogueDeLaPartie>, c: Contact): string =>
  t('ecran.contact.nom', { sorte: entreeDe('contacts', c.sorte, catalogueDu(etat))?.label ?? c.sorte, lieu: nomDuLieu(etat.worldMap, c.lieu) });
/** Le dessin d'un Contact. */
const ICONE_DE_CONTACT = iconeDe('social/accord');
/** L'expert que connaît `f`, en page : son nom et son métier ; `undefined` : aucun. LDB 23 l.124 ; CRB 048 l.88 */
const pageDeLExpert = (etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur): Entite | undefined => {
  const expert = membreParId(etat, f.id)?.expertConnu;
  return expert && entite('expert', expert.nom, [ICONE_DE_CONTACT, puce('metier', t('ecran.expert.metier'), metierDeLaPersonne(expert, expert.sex, catalogueDu(etat)))]);
};
/** Le dessin d'une Faveur. */
const ICONE_DE_FAVEUR = iconeDe('fichier/document');

/** Poser d'un coup le butin du sac de `h` (`butinDuSac`) : une liste dont le seul choix dit combien d'objets et leur valeur ; aucune sous deux. MyEdO/game#7875 */
function poseDuButin(etat: Jeu & Partial<CatalogueDeLaPartie>, h: Combatant, cat: Catalogue): Choix[] {
  const butin = butinDuSac(etat, h);
  const nombre = butin.reduce((n, i) => n + unitesDeLObjet(i), 0);
  if (nombre < 2) return [];
  const valeur = butin.reduce((n, i) => n + valeurDeLObjet(i, cat), 0);
  return [choix('poser-le-butin', t('ecran.fiche.poserLeButin'), [{
    ...boutonDeGeste('poser-le-butin/tout', t('ecran.fiche.poserLeButin.tout', { nombre }), { verbe: NOM_DE_VERBE.poserLObjet, args: [butin[0].uid] }, null),
    detail: t('ecran.fiche.poserLeButin.detail', { valeur: argentEnMots(fromBrass(Math.round(valeur))) }),
    jeu: { suite: butin.map(({ uid }) => ({ type: NOM_DE_VERBE.poserLObjet, args: [uid] })) },
  }], 'liste')];
}

/** La page des possessions de `f` : son armure portée (`armure`), une rangée par localisation (`localisation/<id>`),
 *  la pièce de chaque couche (`couche/<couche>`, `emplacementDArmure`), son nom ou `null`, qui ouvre l'objet, au ton
 *  `reussite` quand il est ouvert, et ses Points d'Armure (`pa`, `wornArmourPoints`), puis la cape (`emplacementDeCape`) ;
 *  une couche vide s'ouvre au volet (`ouvrir`, `localisation/<id>/<couche>`, `localisation/cape`) : la localisation,
 *  ses Points d'Armure, et ce qu'elle peut porter (`porter`), chaque pièce qui l'occuperait et le geste qui la porte
 *  (`gestesDeLObjet`), refusé avec sa raison ;
 *  les panoplies d'un héros du groupe (`panoplie/<id>`, celle qu'il tient au ton
 *  `reussite`), chaque main en puce, au ton `ferme` quand l'arme de l'autre main la prend, les gestes qui la prennent et
 *  qui l'ôtent, puis celui qui en crée une ; ce qu'il porte d'autre (`porte`) et ce qui est en vrac ou rangé (`vrac`), les
 *  boutons `possessions`, et le geste qui pose tout son butin (`poseDuButin`) ; ses Faveurs dues (`faveurs`), chacune en bouton qui l'ouvre (`objetDeLaFiche`), sa page, son
 *  niveau et les Activités consécutives qui l'acquittent. LDB 14 l.136 ; LDB 23 l.139-149 ; LDB 63 l.58, l.72 */
function pageDesPossessions(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, possessions: Bouton[], ouverte: FicheOuverte, ouvrir: Ouvrir): Entite {
  const heros = placeDuHeros(etat, f.id) ? membreParId(etat, f.id) : undefined;
  const cat = catalogueDu(etat);
  /** La main `id` qui tient l'objet `uid` : son nom et son dessin, vide sans lui. */
  const main = (id: 'main' | 'secondaire', uid: string | undefined, ton: Puce['ton'] = 'neutre'): Puce => {
    const p = f.possessions.find((x) => x.uid === uid);
    return { ...puce(id, t(`ecran.objet.${id}`), p?.libelle ?? null, null, ton), ...(p ? { icone: p.icone } : {}) };
  };
  const panoplies = heros ? [entite('panoplies', t('ecran.fiche.panoplies'), [
    ...(heros.loadouts ?? []).map((lo) => {
      const tenue = heros.activeLoadoutId === lo.id;
      return entite(`panoplie/${lo.id}`, nomDeLaPanoplie(heros, lo, cat), [
        main('main', lo.main),
        main('secondaire', lo.secondaire, setADeuxMains(heros, lo, cat) ? 'ferme' : 'neutre'),
        { ...boutonDeGeste('prendre', t('ecran.fiche.prendre'), { verbe: NOM_DE_VERBE.prendreLaPanoplie, args: [f.id, lo.id] }, null, tenue),
          detail: tenue ? null : trahison(etat, heros, [{ trigger: 'onPort', objets: objetsPrisEnMain(heros, lo.id, new Set(heros.weapons.map((w) => w.uid))) }]) },
        boutonDeGeste('oter', t('ecran.fiche.oter'), { verbe: NOM_DE_VERBE.supprimerLaPanoplie, args: [f.id, lo.id] }, humanizeRefus(refusDeSupprimerSet(etat, heros, lo.id), cat)),
      ], tenue ? 'reussite' : 'neutre');
    }),
    boutonDeGeste('creer', t('ecran.fiche.nouvellePanoplie'), { verbe: NOM_DE_VERBE.creerLaPanoplie, args: [f.id] }, null),
  ])] : [];
  const c = porteurDeLaFiche(etat, f.id)!;
  const items = c.items ?? [];
  const enArmure = new Set<string>();
  const pa = wornArmourPoints(items, undefined, cat);
  /** La case `id` de l'emplacement `e`, à `ou` (`lieu`, la localisation, son nom et ses PA ; `couche`, son nom) : la
   *  pièce qui l'occupe, son nom, qui ouvre l'objet ; vide sans elle, qui ouvre l'emplacement. */
  const piece = (id: string, libelle: string, e: ReturnType<typeof emplacementDArmure>, ou: string, lieu: { nom: string; pa: number | null }, couche: string | null): Puce => {
    const it = e.porte;
    if (!it) {
      const candidats = e.candidats.flatMap((x) => {
        const porter = gestesDeLObjet(etat, f.id, x.uid)?.porter;
        return porter ? [{ ...boutonDeGeste(`porter/${x.uid}`, itemLabel(x, cat), porter.geste, humanizeRefus(porter.refus, cat)), detail: [x.pa ? `${t('ecran.fiche.pa')} ${paDeLaPiece(x, cat)}` : null, trahison(etat, heros, [{ trigger: 'onPort', objets: [x] }])].filter((y) => y !== null).join(' · ') || null }] : [];
      });
      return ouvrir(puce(id, libelle, null), () => voletDuTerme(ou, { libelle: lieu.nom, renvoi: null }, ICONE_DE_LOCALISATION, cat, {
        sous: couche === null ? undefined : t('ecran.fiche.coucheVide', { couche }),
        faits: lieu.pa === null ? [] : [[t('ecran.fiche.pa'), String(lieu.pa)]],
        parts: candidats.length ? [choix('porter', t('ecran.fiche.peutPorter'), candidats, 'liste')] : [],
      }), ou);
    }
    enArmure.add(it.uid);
    const choisie = ouverte.objet === it.uid;
    const nom = itemLabel(it, cat);
    return {
      ...puce(id, libelle, nom, null, choisie ? 'reussite' : 'neutre'), jeu: { fiche: { porteur: f.id, ...(choisie ? {} : { objet: it.uid }) } },
      apercu: apercuDuRenvoyable(renvoyableDeLObjet(it, nom, cat), cat),
    };
  };
  const armure = entite('armure', t('ecran.fiche.armure'), [
    ...LOCALISATIONS_DE_COUP.map((l) => {
      const lieu = { nom: locationLabel(l, c.bodyShape), pa: pa[l] };
      return entite(`localisation/${l}`, lieu.nom, [
        ...COUCHES_D_ARMURE.map((k) => piece(`couche/${k}`, t(`ecran.fiche.couche.${k}`), emplacementDArmure(items, [l], k, cat), `localisation/${l}/${k}`, lieu, t(`ecran.fiche.couche.${k}`).toLocaleLowerCase('fr'))),
        puce('pa', t('ecran.fiche.pa'), String(pa[l])),
      ]);
    }),
    entite('cape', t('ecran.fiche.cape'), [piece('piece', t('ecran.fiche.cape'), emplacementDeCape(items), 'localisation/cape', { nom: t('ecran.fiche.cape'), pa: null }, null)]),
  ]);
  const parSorte = (equipee: boolean) => possessions.filter((b) => !enArmure.has(b.id.slice('possession/'.length))
    && f.possessions.some((p) => `possession/${p.uid}` === b.id && estEquipee(p) === equipee));
  const faveurs = etat.favors.filter((x) => x.heroId === f.id && x.sens === 'due').map((x) => {
    const id = `faveur/${x.id}`;
    const choisie = ouverte.objet === id;
    const requises = favorRequiredActivities(x.niveau);
    return {
      ...boutonDeFiche(id, x.owedTo, { porteur: f.id, ...(choisie ? {} : { objet: id }) }, choisie),
      page: entite(x.id, x.owedTo, [
        ICONE_DE_FAVEUR,
        puce('niveau', t(`ecran.faveur.${x.niveau}`), null),
        ...(requises === null ? [] : [jauge('solde', t('ecran.faveur.solde'), [x.progress, requises])]),
      ]),
    };
  });
  const contacts = (membreParId(etat, f.id)?.contacts ?? []).map((c) => {
    const id = `contact/${cleDuContact(f.id, c)}`;
    const choisi = ouverte.objet === id;
    const nom = nomDuContact(etat, c);
    return { ...boutonDeFiche(id, nom, { porteur: f.id, ...(choisi ? {} : { objet: id }) }, choisi), page: entite(id, nom, [ICONE_DE_CONTACT, ...pucesDuContact(etat, c)]) };
  });
  const expert = pageDeLExpert(etat, f);
  const choisi = ouverte.objet === 'expert';
  return entite('possessions', t('ecran.statbloc.possessions'), [
    armure,
    ...panoplies,
    entite('porte', t('ecran.fiche.porte'), parSorte(true)),
    entite('vrac', t('ecran.fiche.vrac'), parSorte(false)),
    ...(heros ? poseDuButin(etat, heros, cat) : []),
    ...(faveurs.length ? [entite('faveurs', t('ecran.fiche.faveurs'), faveurs)] : []),
    ...(contacts.length ? [entite('contacts', t('ecran.fiche.contacts'), contacts)] : []),
    ...(expert ? [entite('experts', t('ecran.fiche.expert'), [{ ...boutonDeFiche('expert', expert.nom ?? '', { porteur: f.id, ...(choisi ? {} : { objet: 'expert' }) }, choisi), page: expert }])] : []),
  ]);
}

/** La Faveur due `objet` (`faveur/<id>`) de `f`, ouverte : sa page, son niveau, à qui elle est due, sa nature et les
 *  Activités consécutives qui l'acquittent ; le geste qui la rompt. LDB 23 l.139-149 */
function faveurDeLaFiche(etat: Jeu, f: FicheDuPorteur, objet: string): Entite[] {
  const x = etat.favors.find((v) => `faveur/${v.id}` === objet && v.heroId === f.id && v.sens === 'due');
  if (!x) return [];
  const nom = t('ecran.faveur.nom', { niveau: t(`ecran.faveur.${x.niveau}`) });
  const requises = favorRequiredActivities(x.niveau);
  return [{
    ...entite(objet, nom, [boutonDeGeste('rompre', t('ecran.faveur.rompre'), { verbe: NOM_DE_VERBE.rompreLaFaveur, args: [f.id, x.id] }, null)]),
    page: entite(x.id, nom, [
      ICONE_DE_FAVEUR,
      ligne('sous', t('ecran.faveur.due', { creancier: x.owedTo })),
      ligne('nature', x.desc),
      ...(requises === null ? [] : [jauge('solde', t('ecran.faveur.solde'), [x.progress, requises])]),
    ]),
  }];
}

/** Le Contact `objet` (`contact/<cleDuContact>`) de `f`, ouvert : sa page, son service, sa relation et son absence, le texte de
 *  sa sorte, et le bouton « Compendium » de celle-ci. DSLF 052 l.7-18 */
function contactDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, objet: string): Entite[] {
  const c = membreParId(etat, f.id)?.contacts?.find((x) => `contact/${cleDuContact(f.id, x)}` === objet);
  if (!c) return [];
  const nom = nomDuContact(etat, c);
  return [{
    ...entite(objet, nom, boutonDuRenvoi(renvoyable('contacts', c.sorte, nom, catalogueDu(etat)))),
    page: entite(objet, nom, [ICONE_DE_CONTACT, ...pucesDuContact(etat, c)]),
  }];
}

/** L'expert de `f`, ouvert : sa page, et le bouton « Compendium » de sa carrière. LDB 23 l.124 ; CRB 048 l.88 */
function expertDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur): Entite[] {
  const cat = catalogueDu(etat);
  const page = pageDeLExpert(etat, f);
  const carriere = membreParId(etat, f.id)?.expertConnu?.carriere.id;
  if (!page || carriere === undefined) return [];
  const nom = page.nom ?? '';
  return [{ ...entite('expert', nom, boutonDuRenvoi(renvoyable('careers', carriereSousLEdition(carriere, cat) ?? carriere, nom, cat))), page }];
}

/** Combien d'étapes du plan son geste nomme. */
const ETAPES_NOMMEES = 3;

/** Le parcours de `f`, chaque part une entité : pour un héros (`achats`), sa carrière, son niveau et son Statut, ce que ce
 *  niveau demande encore (`passageDuNiveau`), le geste qui passe au suivant, celui qui ouvre toutes les carrières au
 *  volet, et, là où un plan se suit d'office (`PlanEnVue.dOffice`), celui qui le suit et ce réglage ; ses Ambitions en cours et celles de la partie, leur récit, leurs étapes franchies au ton `reussite` et la première qui reste ; la
 *  prédiction de sa mort (`elementsDeLaDestinee`). LDB 07 l.118-144 ; CRB 048 l.45 ; MyEdO/game#7827 */
function elementsDuParcours(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, achats: AchatsDuHeros | null, cat: Catalogue): Element[] {
  const destinee = elementsDeLaDestinee(f.destinee, cat);
  const parts = destinee.length ? [entite('destinee', t('ecran.destinee.titre'), destinee)] : [];
  if (!achats) return parts;
  const { heros, vue, suivant, conditions } = achats;
  const plan = refusDeFixerLaProgression(etat, heros.id) ? null : planEnVue(etat, heros.id);
  const ambitions = [...ambitionsDuPorteur(etat, { heros: heros.id }), ...ambitionsDuPorteur(etat, undefined)].filter(({ enPile }) => enPile.length > 0);
  return [
    entite('carriere', careerLabelFor(heros, cat), [
      ligne('niveau', t('ecran.parcours.niveau', { niveau: vue.careerLevel, nom: vue.levelLabel, statut: vue.status })),
      ...(conditions.length ? [passageDuNiveau(achats, cat)] : []),
      ...(suivant ? [achatAuVolet('passer', t('ecran.progression.passer', { niveau: suivant.label }), { ...suivant, cout: suivant.cost }, cat)] : []),
      boutonDeFiche('carrieres', t('ecran.parcours.carrieres'), { porteur: heros.id, objet: 'carriere' }, false),
      ...(plan?.dOffice ? [
        { ...boutonDeGeste('suivre-le-plan', t('plan.suivre'), plan.suivre.geste, humanizeRefus(plan.suivre.refus, cat)), detail: plan.etapes.length ? t('plan.dAbord', { etapes: listeEt(plan.etapes.slice(0, ETAPES_NOMMEES).map((e) => (e.refus ? t('plan.etapeRefusee', { etape: enPhrase(e.label), refus: humanizeRefus(e.refus, cat)! }) : enPhrase(e.label)))) }) : null },
        boutonDeGeste('plan-d-office', t('plan.dOffice', { valeur: t(plan.dOffice.suivi ? 'codex.fiche.oui' : 'codex.fiche.non') }), plan.dOffice.geste, humanizeRefus(plan.dOffice.refus, cat), plan.dOffice.suivi),
      ] : []),
    ]),
    ...ambitions.map(({ ambition, enPile }) => entite(`ambition/${ambition.id}`, ambition.titre, [
      ...(ambition.desc ? [ligne('recit', ambition.desc)] : []),
      ...ambition.etapes.filter((e) => e === enPile[0] || !enPile.includes(e)).map((e) => puce(`etape/${e.id}`, e.desc ?? e.id, null, null, enPile.includes(e) ? 'neutre' : 'reussite')),
    ])),
    ...parts,
  ];
}

/** La prédiction de la mort d'un héros : ce qu'elle est, la sienne une fois faite, sinon les gestes qui la font. LDB 10 l.313 */
function elementsDeLaDestinee(destinee: FicheDuPorteur['destinee'], cat: Catalogue): Element[] {
  if (!destinee) return [];
  const { succession, prediction, proposer, tirer, decision } = destinee;
  return [
    ...(succession ? [ligne('destinee/aide', t(`ecran.destinee.aide.${succession}`))] : []),
    ...(prediction ? [puce('destinee/statut', t(`ecran.destinee.${prediction.nature}`), null)] : []),
    ...(prediction?.ligne ? boutonDuRenvoi(prediction.ligne) : []),
    ...(prediction?.texte ? [ligne('destinee/prediction', prediction.texte)] : []),
    ...(proposer ? [formulaireDuNoyau('destinee/proposer', t('ecran.destinee.proposer'), proposer, [{
      type: 'saisieObjet', id: 'historique', nom: 'patch', libelle: t('ecran.destinee.texte'), ton: 'neutre', optionnel: false,
      champs: [{
        type: 'saisieMultiligne', id: 'destinee/saisie', nom: 'destinee', libelle: t('ecran.destinee.texte'),
        valeur: '', ton: 'neutre', optionnel: false,
      }],
    }], cat)] : []),
    ...(tirer ? [boutonDuNoyau('destinee/tirer', { ...tirer, libelle: t('ecran.destinee.tirer') }, cat)] : []),
    ...(decision ? (['accepter', 'refuser'] as const).map((sens) => boutonDuNoyau(
      `destinee/${sens}`, { ...decision[sens], libelle: t(`ecran.destinee.${sens}`) }, cat,
    )) : []),
  ];
}

/** Un geste à choix sur un objet : une liste dont chaque choix joue son geste (`jouer`), refusé avec elle ou pour sa raison propre. */
const listeDObjet = (id: string, libelle: string, g: GesteAChoix<unknown>, cat: Catalogue, jouer: (g: GesteDuNoyau) => Pick<Bouton, 'jeu'> | null = () => null): Choix => {
  const refus = humanizeRefus(g.refus, cat);
  return { type: 'liste', id, ton: 'neutre', libelle, focus: false, refus, valeurs: g.choix.map((c, i) => ({ ...boutonDeGeste(`${id}/${i}`, c.libelle, c.geste, refus ?? humanizeRefus(c.refus ?? null, cat)), ...jouer(c.geste) })) };
};

/** Le geste `g`, écrit pour le premier exemplaire de la possession `p`, joué sur `n` de ses unités. */
function surLesUnites({ verbe, args: [, ...reste] }: GesteDuNoyau, { exemplaires }: PossessionDeLaFiche, n: number): Pick<Bouton, 'jeu'> {
  let dues = n;
  const suite = exemplaires.flatMap(({ uid, unites }) => {
    const part = Math.min(dues, unites);
    dues -= part;
    return part ? [{ type: verbe, args: [uid, ...reste, ...(part < unites ? [part] : [])] }] : [];
  });
  return { jeu: suite.length > 1 ? { suite } : suite[0] };
}

/** Combien se donnent ou se posent à la fois d'une possession en `total` unités, entre une et toutes. */
const nombresOfferts = (total: number): number[] => [1, 2, 3, 5, 10, 20, 50].filter((n) => n < total).concat(total);

type FormeDuBien = NonNullable<ReturnType<typeof dossierDuBien>>['nature'];

/** Les mots d'un bien selon sa forme : le titre de son profil, le nom de la jauge de sa charge, et ceux de ses compteurs
 *  de capacité et d'Enc propre ; `null` : la forme ne les a pas. */
const MOTS_DE_LA_FORME: Record<FormeDuBien, Record<'profil' | 'charge' | 'capacite' | 'propre', MsgKey | null>> = {
  navire: { profil: 'ecran.bien.profil.navire', charge: 'ecran.bien.cale', capacite: null, propre: null },
  campagne: { profil: 'ecran.bien.profil.navire', charge: 'ecran.bien.cale', capacite: null, propre: null },
  bete: { profil: 'ecran.bien.profil.bete', charge: 'ecran.bien.chargeDeLaBete', capacite: 'ecran.bien.compteur.charge', propre: 'ecran.bien.compteur.place' },
  vehicule: { profil: 'ecran.bien.profil.vehicule', charge: 'ecran.bien.chargement', capacite: 'ecran.bien.compteur.chargement', propre: 'ecran.bien.compteur.vehicule' },
  serviteur: { profil: null, charge: null, capacite: null, propre: null },
  engin: { profil: null, charge: null, capacite: null, propre: null },
};

/** Le dessin d'un bien de forme `forme` : celui de son modèle, sinon celui de sa forme. */
const figureDuBien = (forme: FormeDuBien, icone: string | undefined): Icone => ({
  type: 'icone', id: 'figure/' + forme, icone: icone ?? (forme === 'navire' || forme === 'campagne' ? 'voyage/navire-a-voile' : 'voyage/en-selle'),
});

/** Le portrait du porteur `uid` d'une fiche en vue du groupe, aucun pour une coque. MyEdO/game#7465 */
const portraitDuBien = (etat: Jeu & Partial<CatalogueDeLaPartie>, uid: string): Portrait[] =>
  porteurEnVue(etat, uid) && enTeteDuPorteur(etat, uid) && !isVehicle(porteurDeLaFiche(etat, uid)!) ? [{ type: 'portrait', id: 'portrait', combattant: uid }] : [];

/** Un porteur que vise un geste du dossier, ou qu'il porte, ouvert : son dessin, son portrait, son modèle, son propriétaire,
 *  sa charge sur sa capacité. */
const pageDuPorteur = (etat: Jeu & Partial<CatalogueDeLaPartie>, id: string, nom: string, x: { uid: string; nature: FormeDuBien; icone?: string; modele?: string; de?: string; charge?: number; capacite?: number }): Entite =>
  entite(id, nom, [
    figureDuBien(x.nature, x.icone),
    ...portraitDuBien(etat, x.uid),
    ...(x.modele === undefined ? [] : [puce('modele', t('ecran.bien.modele'), x.modele)]),
    ...(x.de === undefined ? [] : [puce('proprietaire', t('ecran.bien.proprietaire'), x.de)]),
    ...(x.charge === undefined || x.capacite === undefined ? [] : [jauge('charge', t('ecran.bien.charge'), [x.charge, x.capacite])]),
  ]);

/** La pièce `piece` et le bord où elle tire. */
const nomDuPoste = (piece: string, bord?: NonNullable<ReturnType<typeof dossierDuBien>>['pieces'][number]['bord']) => (bord ? t('ecran.bien.poste', { piece, bord: t(`bord.${bord}`) }) : piece);

/** Le mot du gréement d'un navire (`rigDuNavire`). */
const GREEMENT = { avirons: 'ecran.bien.navire.rames', voile: 'ecran.bien.navire.voile', mixte: 'ecran.bien.navire.voileEtRames' } as const satisfies Record<string, MsgKey>;

/**
 * Le dossier d'une bête, d'un véhicule, d'un engin ou d'un navire (#4411). La section et la confirmation
 * d'abandon restent dans le choix de fiche de l'hôte. Chaque ouverture relit la possession.
 */
function dossierDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, objet: string): Entite[] {
  const [, uid, volet = 'etat'] = objet.split('/');
  const b = dossierDuBien(etat, f.id, uid);
  if (!b) return [];
  const cat = catalogueDu(etat);
  const choisir = (cle: string, libelle: string) => boutonDeFiche('volet/' + cle, libelle,
    { porteur: f.id, objet: 'bien/' + uid + '/' + cle }, volet === cle);
  const v = b.vehicule;
  const n = b.navire;
  const voilure = v?.propulsions?.flatMap((p) => ('crew' in p && entreeDe('propulsions', p.propulsion.id, cat)?.vent === 'voiles' ? [p] : []))[0];
  const forme = b.nature;
  const mots = MOTS_DE_LA_FORME[forme];
  // EDOC 044 l.50-62
  const traction = v?.traction && { ...v.traction, n: v.traction.min === v.traction.max ? String(v.traction.min) : `${v.traction.min}-${v.traction.max}`, s: pluriel(v.traction.max) };
  const profil: Puce[] = b.bete ? profilDeLaFiche(b.bete, cat) : profilDuVehicule(b, traction);
  const compteurs: Puce[] = [
    ...(n ? [puce('equipage', t('ecran.bien.equipage'), String(n.crew))] : []),
    ...(voilure ? [puce('voiles', t('ecran.bien.voiles'), String(voilure.crew))] : []),
    ...(b.postes === undefined ? [] : [puce('postes', t('ecran.bien.postes'), String(b.postes))]),
    ...(mots.capacite && b.capacite !== undefined ? [puce('capacite', t(mots.capacite), String(b.capacite))] : []),
    ...(mots.propre && b.encPropre !== undefined ? [puce('enc', t(mots.propre), String(b.encPropre))] : []),
    ...(b.bete ? [puce('mouvement', t('ecran.jauge.mouvement'), String(b.bete.mouvement))] : []),
    ...(traction ? [puce('attelage', t(`ecran.bien.traction.${traction.par}`, traction), traction.n)] : []),
  ];
  const infos: Element[] = [
    figureDuBien(forme, v?.icon),
    ...portraitDuBien(etat, uid),
    { ...puce('nature', t(`ecran.bien.${forme}`), null), ...(b.greement ? { couple: { rubrique: t(GREEMENT[b.greement]), valeur: '' } } : {}) },
    puce('modele', t('ecran.bien.modele'), b.modele),
    ...(forme === 'campagne' ? [] : [puce('proprietaire', t('ecran.bien.proprietaire'), f.nom)]),
    ...(b.lieu ? [puce('lieu', t('ecran.bien.lieu'), b.lieu)] : b.aBord ? [puce('abord', t('ecran.bien.abord'), b.aBord)]
      : [ligne('groupe', t('ecran.bien.groupe'))]),
    ...(b.blessures ? [jauge('blessures', t(n ? 'ecran.escale.coque' : 'ecran.jauge.blessures'), [b.blessures.current, b.blessures.max])] : []),
    ...(b.reserve ? [jauge('reserve', b.reserve.libelle, [b.reserve.score, b.reserve.max], b.reserve.score > 0 ? undefined : b.reserve.palier)] : []),
    ...(b.moral === undefined ? [] : [{ ...jauge('moral', t('ecran.bien.moral'), [b.moral, 100]), texte: String(b.moral) }]),
    ...(b.capacite === undefined || !mots.charge ? [] : [jauge('charge', t(mots.charge), [b.charge, b.capacite])]),
  ];
  if (b.prix) infos.push(puce('prix', t('ecran.bien.prix'), formatMoney(b.prix)));
  if (n) infos.push(puce('longueur', t('ecran.bien.longueur', { n: n.longueurM }), null));
  if (b.place !== undefined && !n) infos.push(puce('place', t('ecran.bien.place'), String(b.place)));
  const etatDuBien: Element[] = v?.desc ? [ligne('livre', v.desc)] : [];
  if (b.degatsSubis !== undefined) etatDuBien.push(puce('degatsSubis', t('ecran.bien.degatsSubis'), String(b.degatsSubis)));
  const decrire = (xs: readonly { libelle: string; desc?: string | null; icone?: string }[], icone = ICONE_DE_REGLE) => xs.map((x, i) => ({
    ...entite('trait/' + i, x.libelle, x.desc ? [ligne('texte', x.desc)] : []), icone: x.icone ?? icone,
  }));
  if (b.sequelles.length) etatDuBien.push(entite('sequelles', t('ecran.bien.sequelles'), decrire(b.sequelles, 'medical/jambe')));
  if (b.traits.length) etatDuBien.push(entite('traits', t(forme === 'engin' ? 'codex.fiche.qualites' : 'ecran.bien.traits'), decrire(b.traits)));
  etatDuBien.push(...b.pieces.map(({ nom, bord, etat, nombre }, i) => ({ ...puce(`piece/${i}`, nom, String(nombre), null, etat ? 'alerte' as const : 'neutre' as const),
    couple: { rubrique: nomDuPoste(nom, bord), valeur: [String(nombre), ...(etat ? [t(`ecran.piece.${etat}`)] : [])].join(' · ') } })));
  if (n) {
    const compte = (id: 'salissures' | 'avaries', x: number): Puce => ({ ...puce(id, t(`ecran.bien.${id}`), String(x)), ...(x === 0 ? { couple: { rubrique: t(`ecran.bien.${id}`), valeur: t('ecran.bien.sans') } } : {}) });
    if (b.eau !== undefined) etatDuBien.push({ ...puce('eau', t('ecran.bien.eau'), String(b.eau)), couple: { rubrique: t('ecran.bord.eau'), valeur: t('ecran.bord.litres', { n: b.eau.toLocaleString('fr') }) } });
    if (b.vivres !== undefined) etatDuBien.push({ ...puce('vivres', t('ecran.bien.vivres'), String(b.vivres)), couple: { rubrique: t('ecran.bord.vivres'), valeur: t('ecran.bord.rations', { n: b.vivres.toLocaleString('fr') }) } });
    etatDuBien.push(compte('salissures', b.salissures), compte('avaries', b.avaries));
  }
  if (b.choc) etatDuBien.push(puce('choc', t('arme.choc'), b.choc, t('ecran.bien.choc')));
  if (b.enRoute) {
    const { refus, vitesses, betes } = b.enRoute;
    if (refus) etatDuBien.push(ligne('arrete', humanizeRefus(refus, cat)!, 'alerte'));
    else etatDuBien.push(...vitesses.map((x) => puce('vitesse/' + (x.allure ?? x.rythme ?? 'marche'), x.allure ? allureLabel(x.allure) : t(x.rythme ? 'ecran.bien.vapeurForcee' : 'ecran.bien.vitesse'), [t('ecran.bien.kmh', { kmh: x.kmh.toLocaleString('fr') }), ...(x.epreuve ? [epreuveDeRoute(x.epreuve, cat)] : [])].join(' · '))));
    if (betes.length) etatDuBien.push(entite('attelage', t('ecran.bien.attelage'), betes.map((x, i) => entite('bete/' + i, x.nom, [
      ...pageDuPorteur(etat, 'bete/' + i, x.nom, { ...x, charge: Math.round(x.charge) }).elements,
      ...(x.palier ? [puce('palier', t('ecran.bien.surcharge'), String(x.palier))] : []),
      boutonDeGeste('deteler/' + i, t('ecran.bien.deteler'), x.geste, humanizeRefus(x.refus, cat)),
    ]))));
  }
  etatDuBien.push(...avariesDuBien(b.reparer, cat));
  const gestes: Element[] = b.bete ? [boutonDeFiche('fiche/' + uid, t('ecran.fiche.ouvrir'), { porteur: uid }, false)] : [];
  if (b.renommer) gestes.push(formulaireDuNoyau('renommer', t('ecran.bien.renommer'), { geste: b.renommer, refus: null }, [{
    type: 'saisieTexte', id: 'nom', nom: 'label', libelle: t('ecran.bien.nom'), valeur: b.nom, optionnel: false, ton: 'neutre',
  }], cat));
  for (const g of [b.lieuDuBien, b.commandement, b.selle, b.forcage]) if (g) gestes.push(boutonDeGeste(g.action, t(`ecran.bien.${g.action}`), g.geste, humanizeRefus(g.refus, cat)));
  const destinations = (id: string, libelle: typeof NOM_DE_VERBE.embarquer | 'atteler' | 'armement', forme: FormeDuBien, offre: { refus: RaisonDuRefus | null; choix: readonly (Parameters<typeof pageDuPorteur>[3] & { nom: string; porteur?: string; geste: GesteDuNoyau; refus: RaisonDuRefus | null })[] } | null | undefined): void => void (offre && gestes.push({
    type: 'liste', id, libelle: t(`ecran.bien.${libelle}`), ton: 'neutre', focus: false, refus: humanizeRefus(offre.refus, cat),
    valeurs: offre.choix.map((c, i) => ({ ...boutonDeGeste(id + '/' + i, c.nom, c.geste, humanizeRefus(c.refus, cat)), page: pageDuPorteur(etat, forme, c.porteur ?? c.nom, c) })),
  }));
  destinations('embarquement', NOM_DE_VERBE.embarquer, 'navire', b.embarquer);
  destinations('attelage', 'atteler', 'vehicule', b.atteler);
  destinations('armement', 'armement', 'navire', b.monterLaPiece && { ...b.monterLaPiece, choix: b.monterLaPiece.choix.map((c) => {
    const porteur = nomDuPoste(c.nom, c.bord);
    return { ...c, porteur, modele: c.navire, nom: t('ecran.bien.posteDuNavire', { poste: porteur, navire: c.navire }) };
  }) });
  if (b.deteler) gestes.push(boutonDeGeste('deteler', t('ecran.bien.deteler'), b.deteler.geste, humanizeRefus(b.deteler.refus, cat)));
  gestes.push(...gestesDeReparation(b.reparer, cat));
  if (b.abandon) gestes.push(choisir('abandon', t('ecran.bien.abandonner')));
  const chargement: Element[] = b.lots.map((lot, i) => entite('lot/' + i, lot.nom, [
    puce('enc', t('ecran.bien.encombrement'), String(lot.enc)),
    ...(lot.destinations.length ? lot.destinations.map((x, j) => ({ ...formulaireDuNoyau('transfert/' + i + '/' + j,
      t('ecran.bien.transfert', { nom: x.nom }), x, [{
        type: 'saisieNombre', id: 'enc', nom: 'enc', libelle: t('ecran.bien.quantite'), ton: 'neutre', optionnel: false,
        min: x.maxEnc ? 1 : 0, max: x.maxEnc, pas: 1, valeur: x.maxEnc,
      }], cat), page: pageDuPorteur(etat, 'destination', x.nom, x) })) : [ligne('refus', t('refus.aucunPorteurColocalise'), 'alerte')]),
  ]));
  if (b.objets.length) chargement.push(entite('objets', t('ecran.statbloc.possessions'), b.objets.map((x, i) => ligne('objet/' + i, x))));
  if (b.embarques.length) chargement.push(entite('abord', t('ecran.bien.aBord'), b.embarques.map((x, i) => entite('bien/' + i, x.nom, [
    ...pageDuPorteur(etat, 'bien/' + i, x.nom, x).elements, puce('place', t('ecran.bien.place'), String(x.enc)), boutonDeGeste('debarquement/' + i, t(`ecran.bien.${NOM_DE_VERBE.debarquer}`), x.geste, humanizeRefus(x.refus, cat)),
  ]))));
  const volets = [
    entite('etat', t('ecran.bien.etat'), etatDuBien),
    ...(n ? [entite('equipage', t('ecran.bien.equipage'), [
      puce('equipage', t('ecran.bien.equipage'), b.espacesOccupes === undefined ? String(n.crew) : t('ecran.groupe.places.texte', { courant: String(b.espacesOccupes), max: String(n.crew) })),
      ...(voilure ? [puce('voiles', t('ecran.bien.voiles'), String(voilure.crew))] : []),
      ...b.equipage.map((x, i) => puce('role/' + i, x.nom ?? t('ecran.bien.equipage'), String(x.nombre))),
    ])] : []),
    entite('charge', n ? t('ecran.bien.cargaison') : t('ecran.bien.chargement'), chargement.length ? chargement : [ligne('vide', t('ecran.bien.vide'))]),
    ...ameliorationsDuBien(b, !!n, decrire(b.ameliorations), cat),
  ];
  const actif: Entite = volet === 'abandon' && b.abandon ? { ...entite('abandon', t('ecran.bien.abandonner'), [
    ligne('perte', t('ecran.bien.perte'), 'alerte'), boutonDeGeste('confirmer', t('ecran.bien.confirmer'), b.abandon.geste, humanizeRefus(b.abandon.refus, cat)),
  ]), page: volets[0] } : volets.find((v) => v.id === volet) ?? volets[0];
  return [entite('dossier/' + uid, b.nom, [
    { ...entite('identite', b.nom, infos), compteurs }, entite('profil', mots.profil ? t(mots.profil) : b.modele, profil),
    entite('volets', b.nom, volets.map((v) => choisir(v.id, v.nom))),
    entite('gestes', b.nom, gestes), { ...entite('contenu', actif.nom, actif.elements), ...(actif.page ? { page: actif.page } : {}) },
    boutonDeFiche('retour', t('ecran.bien.retour'), { porteur: f.id }, false),
  ])];
}

/** La chose ouverte de la fiche `f` (`FicheOuverte.objet`) : le dossier d'un bien, une Faveur due, la chose qui
 *  s'ouvre au volet (`volets`, `ouverture`), sinon la possession choisie en entité : son nom, au ton `reussite` quand elle est
 *  équipée ; son nombre, son argent, le contenant où elle est rangée, chaque Sort qu'un grimoire contient et le sommeil de sa magie en puces ; le bouton qui ouvre le Compendium sur
 *  l'objet du catalogue qu'elle instancie ; sa page, son dessin, sa nature (`sous`) et ses faits (`fait/<k>`), ceux
 *  de sa fiche au Compendium (`codexLookupById`) ; comment l'armure faite pour un autre lui va (`essaiPour`) ; puis, dans une partie, chacun de ses gestes
 *  (`gestesDeLObjet`), refusé avec sa raison : la porter ou l'ôter (et ce qui s'ôte avec elle), en ouvrir la visière, la tenir dans une main, l'utiliser, lancer le Sort qu'on y lit, y écrire un Sort, y verser une dose de poison, la nourrir chaque matin, libérer ce qu'elle retient, la ranger dans un
 *  contenant ou l'en sortir, la donner à un porteur à ses côtés, la poser au sol, à plusieurs exemplaires autant à la fois que `combien` le dit, l'évaluer, la détecter. */
export function objetDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, ouverte: FicheOuverte, volets: ReadonlyMap<string, () => Entite>): Entite[] {
  if (ouverte.objet === undefined) return [];
  if (ouverte.objet.startsWith('bien/')) return dossierDeLaFiche(etat, f, ouverte.objet);
  if (ouverte.objet.startsWith('faveur/')) return faveurDeLaFiche(etat, f, ouverte.objet);
  if (ouverte.objet.startsWith('contact/')) return contactDeLaFiche(etat, f, ouverte.objet);
  if (ouverte.objet === 'expert') return expertDeLaFiche(etat, f);
  const volet = volets.get(ouverte.objet);
  if (volet) return [volet()];
  const p = f.possessions.find((x) => x.uid === ouverte.objet);
  const g = p && gestesDeLObjet(etat, f.id, p.uid);
  if (!p) return [];
  const cat = catalogueDu(etat);
  const simple = (id: 'porter' | 'liberer' | 'sortir' | 'poser' | 'evaluer' | 'detecter' | 'reparer' | 'ajuster', libelle = t(`ecran.objet.${id}`)): Bouton | null => {
    const x = g?.[id];
    return x ? boutonDeGeste(id, libelle, x.geste, humanizeRefus(x.refus, cat)) : null;
  };
  const heros = placeDuHeros(etat, f.id)?.heros;
  const objet = heros?.items?.find((i) => i.uid === p.uid);
  const prise = objet ? trahison(etat, heros, [{ trigger: 'onPort', objets: [objet] }]) : null;
  const essai = heros && objet ? essaiPour(objet, heros, cat) ?? 'aEssayer' : 'bien';
  const combien = Math.min(ouverte.nombre ?? 1, p.nombre);
  const poser = simple('poser');
  const seDefait = p.nombre > 1 && (!poser?.refus || (!!g?.donner && !g.donner.refus));
  const elements: (Element | null)[] = [
    ...[nombre(p.nombre)].map((n) => (n === null ? null : puce('nombre', n, null))),
    p.argent === null ? null : puce('argent', formatMoney(p.argent), null),
    p.contenant === null ? null : puce('contenant', t('ecran.objet.contenant', { contenant: p.contenant.nom }), null),
    ...(p.etat?.sorte !== 'grimoire' ? [] : p.etat.sorts.length ? p.etat.sorts.map((x, i) => terme(puce(`sort/${i}`, x.libelle, null), x, cat)) : [puce('sorts', t('ecran.fiche.grimoireVierge'), null)]),
    ...(p.aApprendre ? [
      ligne('savoir', t(p.aApprendre.identifie ? 'ecran.objet.savoir.cachees' : 'ecran.objet.savoir.nonIdentifie')),
      p.aApprendre.magie && !p.aApprendre.identifie ? puce('magie', t('ecran.objet.savoir.magie'), null) : null,
      ...p.aApprendre.soupcons.map((q, i) => terme(puce(`soupcon/${i}`, t('ecran.objet.savoir.soupcon', { particularite: q.libelle }), null), q, cat)),
    ] : []),
    ...p.qualites.map((q, i) => terme(puce(`qualite/${i}`, q.libelle, null), q, cat)),
    p.dort && puce('dort', t('ecran.objet.dort'), p.dort.cause),
    ...p.runes.flatMap((r, i) => [
      { ...puce(`rune/${i}`, r.libelle, r.le === null ? t('ecran.objet.runeAncienne') : jourImperial(toDate(r.le, cat))), apercu: apercuDuRenvoyable(r, cat) },
      r.defaut && ligne(`rune/${i}/defaut`, t('ecran.objet.defautDeRune', { rune: r.libelle, issue: t(`rune.defaut.${r.defaut}`) })),
    ]),
    ...boutonDuRenvoi(p),
    ...(g ? [
      g.emporte.length ? ligne('emporte', t('ecran.objet.emporte', { armures: listeEt(g.emporte.map((i) => itemLabel(i, cat))) })) : null,
      essai === 'bien' ? null : ligne('mesures', t(`ecran.objet.mesures.${essai}`)),
      ...(g.mecanisme ? [
        ligne('mecanisme', t('ecran.objet.mecanisme')),
        boutonDeGeste('mecanisme/reparer', t('ecran.objet.mecanisme.reparer'), g.mecanisme.reparer.geste, humanizeRefus(g.mecanisme.reparer.refus, cat)),
        boutonDeGeste('mecanisme/forcer', t('ecran.objet.mecanisme.forcer'), g.mecanisme.forcer.geste, humanizeRefus(g.mecanisme.forcer.refus, cat)),
      ] : []),
      ...[simple('porter', t(g.porter?.porte ? 'ecran.fiche.oter' : 'ecran.objet.porter'))].map((b) => b && { ...b, detail: g.porter?.porte ? null : prise }),
      g.visiere && boutonDeGeste('visiere', t(g.visiere.ouverte ? 'ecran.objet.visiere.fermer' : 'ecran.objet.visiere.ouvrir'), g.visiere.geste, humanizeRefus(g.visiere.refus, cat)),
      g.reveiller && listeDObjet('reveiller', t('ecran.objet.reveiller'), g.reveiller, cat),
      ...(g.mains ? (['main', 'secondaire'] as const).map((m) => ({
        ...boutonDeGeste(m, t(`ecran.objet.${m}`), g.mains![m].geste, humanizeRefus(g.mains![m].refus, cat), g.mains![m].tenue),
        detail: g.mains!.main.tenue || g.mains!.secondaire.tenue || g.mains!.set !== heros?.activeLoadoutId ? null : prise,
      })) : []),
      g.utiliser && ('choix' in g.utiliser
        ? listeDObjet('utiliser', t('ecran.objet.utiliser'), g.utiliser, cat)
        : boutonDeGeste('utiliser', t(g.utiliser.depece ? 'ecran.objet.depecer' : 'ecran.objet.utiliser'), g.utiliser.geste, humanizeRefus(g.utiliser.refus, cat))),
      g.lire && listeDObjet('lire', t('ecran.objet.lire'), g.lire, cat),
      g.ecrire && listeDObjet('ecrire', t('ecran.objet.ecrire'), g.ecrire, cat),
      g.ranger && listeDObjet('ranger', t('ecran.objet.ranger'), g.ranger, cat),
      g.verser && listeDObjet('verser', t('ecran.objet.verser'), g.verser, cat),
      g.lier && listeDObjet('lier', t('ecran.objet.lier'), g.lier, cat),
      g.nourrir && boutonDeGeste('nourrir', t('ecran.objet.nourrir'), g.nourrir.geste, humanizeRefus(g.nourrir.refus, cat), g.nourrir.nourri),
      simple('liberer'),
      simple('sortir'),
      seDefait ? choix('combien', t('ecran.objet.combien'), nombresOfferts(p.nombre).map((n) =>
        boutonDeFiche(`combien/${n}`, n === 1 ? t('ecran.objet.combien.un') : n === p.nombre ? t('ecran.objet.combien.tout') : String(n), { porteur: f.id, objet: p.uid, nombre: n }, n === combien))) : null,
      g.donner && listeDObjet('donner', t('ecran.objet.donner'), g.donner, cat, (x) => surLesUnites(x, p, combien)),
      poser && { ...poser, ...surLesUnites(g.poser.geste, p, combien) },
      simple('evaluer'),
      simple('detecter'),
      simple('reparer'),
      simple('ajuster'),
    ] : []),
  ];
  const fiche = p.renvoi ? codexLookupById(p.renvoi.categorie, p.renvoi.id, bibliothequeDe(cat), cat) : undefined;
  return [{
    ...entite(p.uid, p.libelle, elements.filter((e): e is Element => e !== null), estEquipee(p) ? 'reussite' : 'neutre'),
    page: entite(p.uid, p.libelle, [
      iconeDe(p.icone),
      ...(fiche?.sub ? [ligne('sous', fiche.sub)] : []),
      ...(fiche?.meta ?? []).map((x, i) => puce(`fait/${i}`, x.label, x.value)),
    ]),
  }];
}

/** Le héros `id` dont les emplacements rapides se garnissent (`garnirLEmplacement`) : en combat, l'actif d'une barre
 *  ouverte ; hors combat, tout héros placé (`placeDuHeros`). */
function herosQuiSeGarnit(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string): Combatant | undefined {
  if (!etat.battle) return placeDuHeros(etat, id)?.heros;
  const barre = etatDeLaBarre(etat);
  return barre.forme === 'ouverte' && barre.active.id === id && placeDuHeros(etat, id) ? barre.active : undefined;
}

/** Les zones de la fiche `ouverte`, le statbloc de son porteur : sa tête, sa fermeture, son profil, chaque section
 *  non vide en entité (son bandeau pour nom), la source de son profil, la possession choisie ; vides sans fiche, sans
 *  son porteur, ou son porteur hors de vue (`porteurEnVue`). */
export function zonesDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, ouverte: FicheOuverte | null): ZonesDeLaFiche {
  const f = ouverte && porteurEnVue(etat, ouverte.porteur) && ficheDuPorteur(etat, ouverte.porteur);
  if (!ouverte || !f) return { 'fiche.porteur': [], 'fiche.gestes': [], 'fiche.profil': [], 'fiche.sections': [], 'fiche.source': [], 'fiche.objet': [], 'fiche.rapides': [] };
  const cat = catalogueDu(etat);
  const achats = achatsDuHeros(etat, f.id);
  const { ouvrir, volets } = ouverture(ouverte);
  const niveau = achats && ouverte.objet?.startsWith(NIVEAU) ? voletDuNiveau(etat, achats, ouverte.objet, cat) : undefined;
  if (niveau) volets.set(niveau.id, () => niveau);
  const profil = profilOuvrable(f, achats, cat, ouvrir);
  const sections = sectionsDeLaFiche(etat, f, ouverte, achats, ouvrir);
  const garni = herosQuiSeGarnit(etat, f.id);
  const raccourcis = garni && raccourcisDeLaFiche(etat, garni, ouverte);
  raccourcis?.volets.forEach((volet, id) => volets.set(id, volet));
  const pages: { [K in keyof typeof SECTIONS_DU_STATBLOC]?: Entite } = {
    attaques: pageDesAttaques(f, cat, ouvrir),
    possessions: pageDesPossessions(etat, f, sections.possessions.filter((e): e is Bouton => e.type === 'bouton' && e.id.startsWith('possession/')), ouverte, ouvrir),
  };
  return {
    'fiche.porteur': [teteDeLaFiche(etat, f, achats, ouvrir)],
    'fiche.gestes': [boutonDeFiche('fermer', t('ecran.fiche.fermer'), null, false)],
    'fiche.profil': profil,
    'fiche.sections': (Object.keys(SECTIONS_DU_STATBLOC) as (keyof typeof SECTIONS_DU_STATBLOC)[]).flatMap((k): Entite[] =>
      sections[k].length ? [{ ...entite(`section/${k}`, t(SECTIONS_DU_STATBLOC[k]), sections[k]), ...(pages[k] ? { page: pages[k] } : {}) }] : []),
    'fiche.source': f.source === null ? [] : [terme(puce('source', t('ecran.statbloc.source', { source: f.source.libelle }), null), f.source, cat)],
    'fiche.objet': objetDeLaFiche(etat, f, ouverte, volets),
    'fiche.rapides': raccourcis?.cases ?? [],
  };
}
