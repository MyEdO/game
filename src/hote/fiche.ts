/**
 * LA FICHE D'UN COMBATTANT À L'ÉCRAN (#2928) : le statbloc que l'hôte tient ouvert (`FicheOuverte`), sa tête, son
 * profil, ses sections, la possession ou le bien choisi ; et ce que l'écran en reprend ailleurs, le bouton qui ouvre une
 * fiche, les États en puces, les réserves de Points d'un porteur (`ecran/`).
 */
import {
  catalogueDu,
  dossierDuBien,
  enTeteDuPorteur,
  estEquipee,
  ficheDuPorteur,
  formatMoney,
  gestesDeLObjet,
  itemLabel,
  jourImperial,
  placeDuHeros,
  porteurDeLaFiche,
  porteurEnVue,
  isVehicle,
  humanizeRefus,
  toDate,
  type Catalogue,
  type CatalogueDeLaPartie,
  type Combatant,
  type FicheDuPorteur,
  type GesteDuNoyau,
  type RaisonDuRefus,
  type Jeu,
  type PossessionDeLaFiche,
  essaiPour,
  etatDeLaBarre,
  allureLabel,
  difficultyText,
  type TrajetEnVue,
} from '../noyau/index';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { NOM_DE_VERBE } from './verbes.generated';
import { apercuDuRenvoyable, faitsPortes, terme, termeDuCodex } from './ficheDePnj';
import { listeEt, t, type MsgKey } from '../i18n';
import { ameliorationsDuBien } from './ameliorationsDuBien';
import { raccourcisDeLaFiche } from './rapides';
import { profilDuVehicule, ecrireLaTraction } from './profilDuVehicule';
import { avariesDuBien, gestesDeReparation } from './reparationsDuBien';
import {
  boutonDeGeste,
  choix,
  entite,
  formulaireDuNoyau,
  jauge,
  ligne,
  puce,
  type Bouton,
  type Element,
  type Entite,
  type FicheOuverte,
  type Icone,
  type Portrait,
  type Puce,
} from './elements';
import {
  achatsDuHeros,
  boutonDeFiche,
  boutonDuRenvoi,
  ICONE_DE_REGLE,
  iconeDe,
  NIVEAU,
  nombre,
  ouverture,
  profilDeLaFiche,
  profilOuvrable,
  teteDeLaFiche,
  voletDuNiveau,
  faitsDeLArme,
} from './enTeteDeLaFiche';
import {
  contactDeLaFiche,
  expertDeLaFiche,
  faveurDeLaFiche,
  listeDObjet,
  pageDesAttaques,
  pageDesPossessions,
  SECTIONS_DU_STATBLOC,
  sectionsDeLaFiche,
  trahison,
} from './pagesDeLaFiche';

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
   * qui le reprend en `page`, puis l'intertitre et chaque Talent à apprendre ; Sorts, ses petits prodiges (`prodige/<i>`) et
   * ceux qu'il peut apprendre (`prodige/offert/<id>`), puis l'intertitre et chaque sort à apprendre (`sort/offert/<id>`),
   * son bouton en `page` ; Prières, d'abord la foi du porteur : son dieu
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
  const traction = v?.traction && ecrireLaTraction(v.traction);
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
 *  de sa fiche au Compendium, ceux de l'arme qu'il tient d'abord (`faitsPortes`) ; comment l'armure faite pour un autre lui va (`essaiPour`) ; puis, dans une partie, chacun de ses gestes
 *  (`gestesDeLObjet`), refusé avec sa raison : la porter ou l'ôter (et ce qui s'ôte avec elle), en ouvrir la visière, la tenir dans une main, l'utiliser, lancer le Sort qu'on y lit, y écrire un Sort, y verser une dose de poison, la nourrir chaque matin, libérer ce qu'elle retient, la ranger dans un
 *  contenant ou l'en sortir, choisir où l'arme se range hors des mains, la donner à un porteur à ses côtés, la poser au sol, à plusieurs exemplaires autant à la fois que `combien` le dit, l'évaluer, la détecter. */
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
    ...(p.etat?.sorte !== 'grimoire' ? [] : p.etat.sorts?.length ? p.etat.sorts.map((x, i) => terme(puce(`sort/${i}`, x.libelle, null), x, cat)) : [puce('sorts', t(p.etat.sorts ? 'ecran.fiche.grimoireVierge' : 'ecran.fiche.grimoireFerme'), null)]),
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
      g.lampe && listeDObjet('lampe', t('ecran.objet.lampe'), g.lampe, cat),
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
      g.dechiffrer && listeDObjet('dechiffrer', t('ecran.objet.dechiffrer'), g.dechiffrer, cat),
      g.ranger && listeDObjet('ranger', t('ecran.objet.ranger'), g.ranger, cat),
      g.placer && listeDObjet('placer', t('ecran.objet.placer', { ou: g.placer.ou }), g.placer, cat),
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
  const sous = termeDuCodex(p.renvoi, cat)?.nature, arme = f.armes.find((a) => a.uid === p.uid);
  return [{
    ...entite(p.uid, p.libelle, elements.filter((e): e is Element => e !== null), estEquipee(p) ? 'reussite' : 'neutre'),
    page: entite(p.uid, p.libelle, [
      iconeDe(p.icone),
      ...(sous ? [ligne('sous', sous)] : []),
      ...faitsPortes(p.renvoi, arme ? faitsDeLArme(f, arme, cat) : [], cat),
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
