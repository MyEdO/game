/**
 * LA FICHE D'UN COMBATTANT À L'ÉCRAN (#2928) : le statbloc que l'hôte tient ouvert (`FicheOuverte`), sa tête, son
 * profil, ses sections, la possession ou le bien choisi ; et ce que l'écran en reprend ailleurs, le bouton qui ouvre une
 * fiche, les États en puces, les réserves de Points d'un porteur (`ecran.ts`).
 */
import {
  autresCarrieres,
  buildAdvancementView,
  catalogueDu,
  COUCHES_D_ARMURE,
  codexLookupById,
  conditionLabel,
  damageString,
  dossierDuBien,
  emplacementDArmure,
  emplacementDeCape,
  estEquipee,
  favorRequiredActivities,
  ficheDuPorteur,
  formatMoney,
  gestesDeLObjet,
  itemLabel,
  loadoutLabel,
  LOCALISATIONS_DE_COUP,
  locationLabel,
  membreParId,
  modeleDe,
  niveauSuivant,
  noteDesConditionnels,
  offresDeCarac,
  offresDeCompetence,
  offresDeSort,
  offresDeTalent,
  placeDuHeros,
  porteurDeLaFiche,
  renvoyable,
  porteurEnVue,
  possessionsEnVue,
  rangeSpecLabel,
  refKey,
  refusDeSupprimerSet,
  setADeuxMains,
  weaponStatParts,
  wornArmourPoints,
  type Catalogue,
  type CatalogueDeLaPartie,
  type ChampDeReserve,
  type Combatant,
  type EntreeDeLaFiche,
  type FicheDuPorteur,
  type GesteAChoix,
  type GesteFermable,
  type ItemInstance,
  type Jeu,
  type PossessionDeLaFiche,
  type Renvoyable,
} from '../noyau/index';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { NOM_DE_VERBE } from './verbes.generated';
import { apercuDuTerme, termeDuCodex } from './ficheDePnj';
import { parLibelle } from '../lib/ordre.mjs';
import { t, type MsgKey } from '../i18n';
import { RESERVES } from './journal';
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
  type Bouton,
  type Choix,
  type Element,
  type Entite,
  type FicheOuverte,
  type Icone,
  type Jeu as JeuDeLHote,
  type Puce,
} from './elements';

/**
 * @contrat Vue
 * Les zones de la fiche que l'hôte tient ouverte (`FicheOuverte`), vides sans elle.
 */
export interface ZonesDeLaFiche {
  /**
   * la fiche ouverte (`ficheDuPorteur`, surface du noyau), en statbloc : le combattant en entité, son id celui du
   * combattant, dont l'hôte montre le portrait (`DessinsDeLHote.portrait`) : son espèce et sa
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
   * achat, refusé avec sa raison. Les Possessions ont leur `page` : les panoplies d'un héros du groupe
   * (`panoplie/<id>`, la tenue au ton `reussite`), chaque main en puce, prise par l'arme de l'autre main au ton
   * `ferme`, ses gestes `prendre` et `oter`, puis `creer` ; ce qu'il porte (`porte`) et ce qui est en vrac ou rangé
   * (`vrac`), chaque possession en bouton, sa `page` son dessin, son nom nu, son contenant (`ou`) et son nombre ; ses
   * Faveurs dues (`faveurs`), chacune en bouton qui l'ouvre, sa `page` son dessin, son niveau et son solde.
   */
  'fiche.sections': Entite[];
  /** le livre et la page du profil dont le combattant est l'instance, en puce qui ouvre le Compendium sur ce livre
   *  (`terme`). */
  'fiche.source': Puce[];
  /**
   * la possession choisie en entité, au ton `reussite` quand elle est équipée : son nombre, son argent et son
   * contenant en puces, le bouton « Compendium » (`renvoi`) de l'objet du catalogue qu'elle instancie, puis chacun de
   * ses gestes, lus du noyau (`gestesDeLObjet`), en bouton ou en liste qui joue son verbe par `jouer`, refusé avec la
   * raison que le verbe applique, en combat celle de l'inventaire : la porter, ou l'ôter quand elle l'est ; la tenir en
   * main principale ou secondaire, pressé pour la main qui la tient, qu'il vide ; l'utiliser ; la ranger dans chaque
   * contenant où elle tient, ou l'en sortir ; la donner à chaque porteur à ses côtés ; la poser au sol, à la case du
   * groupe, avec le contenu de son contenant (`poserLObjet`) ; l'évaluer, la détecter. Sa `page` : son dessin, son
   * nom nu, son contenant (`sous`). Ou la Faveur choisie (`faveur/<id>`) : le geste qui la rompt, sa `page` son
   * dessin, à qui elle est due (`sous`), sa nature et son solde.
   */
  'fiche.objet': Entite[];
}

/** Le bouton d'un geste de la fiche : il montre `fiche` (`null` : la ferme), pressé quand il la montre déjà. */
export const boutonDeFiche = (id: string, libelle: string, fiche: FicheOuverte | null, presse: boolean): Bouton => ({
  type: 'bouton', id, libelle, jeu: { fiche }, presse, focus: false, detail: null, touche: null, refus: null,
});

/** Le geste qui ouvre le Compendium sur l'entrée que désigne le terme `r` de la fiche (`{ compendium }`, le renvoi
 *  suivi), `null` sans entrée au Codex. */
const renvoiDe = (r: Renvoyable): JeuDeLHote | null => (r.renvoi ? { compendium: { geste: 'suivre', ...r.renvoi } } : null);

/** La puce `p` d'un terme `r` de la fiche sous le catalogue `cat` : pressée, elle ouvre le Compendium sur l'entrée qu'il
 *  désigne (`renvoiDe`) ; survolée, elle en montre l'aperçu (`apercuDuTerme`). */
const terme = (p: Puce, r: Renvoyable, cat: Catalogue): Puce => {
  const a = apercuDuTerme(r.libelle, termeDuCodex(r.renvoi, cat));
  return { ...p, jeu: renvoiDe(r), apercu: a && p.detail && p.detail !== a.nom ? { ...a, texte: a.texte ? `${p.detail}\n\n${a.texte}` : p.detail } : a };
};

/** Le bouton qui ouvre le Compendium sur l'entrée que désigne `r`, s'il en désigne une : celui d'une entité (une arme,
 *  une possession), qui la nomme déjà. */
const boutonDuRenvoi = (r: Renvoyable): Bouton[] => {
  const jeu = renvoiDe(r);
  return jeu ? [{ type: 'bouton', id: 'renvoi', libelle: t('ecran.fiche.compendium'), jeu, presse: false, focus: false, detail: null, touche: null, refus: null }] : [];
};

/** Un nombre d'exemplaires, dit quand il y en a plusieurs. */
const nombre = (n: number): string | null => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : null);

/** Chaque État en puce, en `alerte`, qui ouvre le Compendium sur lui sous le catalogue `cat` (`terme`). */
export const etatsEnPuces = (etats: FicheDuPorteur['etats'], cat: Catalogue): Puce[] => etats.map((e) => {
  const libelle = conditionLabel(e.id);
  return terme(puce(`etat/${e.id}`, libelle, String(e.valeur), null, 'alerte'), renvoyable('etats', e.id, libelle, cat), cat);
});

/** Les réserves de Points de `c`, une puce par champ (`reserve/<champ>`, `RESERVES`), sans double, celles qu'il a : sur
 *  un Test (`test`), la Chance et les champs que son modèle lit pour la Résilience et la Détermination ; sur sa fiche, le
 *  Destin en tête. LDB 17 l.23-24, l.29-32, l.57-68 ; CRB 025 l.30-32 ; CRB 116 l.35 */
export function reservesDuPorteur(c: Pick<Combatant, 'progression' | ChampDeReserve>, sur: 'test' | 'fiche'): Puce[] {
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
function teteDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur): Entite {
  const cat = catalogueDu(etat);
  return {
    type: 'entite', id: f.id, ton: 'neutre', nom: f.nom,
    elements: [
      ...(f.espece === null ? [] : [terme(puce('espece', f.espece.libelle, null), f.espece, cat)]),
      ...(f.carriere === null ? [] : [terme(puce('carriere', f.carriere.libelle, null), f.carriere, cat)]),
      jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
      ...reservesDuPorteur(f.reserves, 'fiche'),
      ...(etat.party.some((h) => h.id === f.id) ? [puce('bourse', t('ecran.bourse'), formatMoney(f.bourse))] : []),
      ...etatsEnPuces(f.etats, cat),
      ...(f.profil === null ? [] : boutonDuRenvoi(f.profil)),
    ],
  };
}

/** La colonne `id` du profil, d'abréviation `abrege`, de valeur `valeur`, de nom `nom` au détail : elle ouvre le
 *  Compendium sur sa règle, l'entrée `regle` des Caractéristiques du catalogue `cat` (`terme`). */
const colonne = (id: string, abrege: string, valeur: number, nom: string, regle: string, cat: Catalogue): Puce =>
  terme(puce(id, abrege, String(valeur), nom), renvoyable('characteristics', regle, nom, cat), cat);

/** Le profil du statbloc de `f` sous le catalogue `cat`, une puce par colonne, son nom au détail : le Mouvement, chaque
 *  Caractéristique par son abréviation, les Blessures à leur maximum. */
export const profilDeLaFiche = (f: FicheDuPorteur, cat: Catalogue): Puce[] => [
  colonne('profil/m', t('ecran.statbloc.m'), f.mouvement, t('ecran.jauge.mouvement'), 'mouvement', cat),
  ...f.caracteristiques.map((c) => colonne(`carac/${c.cle}`, c.abrege, c.valeur, c.libelle, c.cle, cat)),
  colonne('profil/b', t('ecran.statbloc.b'), f.blessures[1], t('ecran.jauge.blessures'), 'blessure', cat),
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

/** Les Talents de `f` sous le catalogue `cat`, chacun en puce (`terme`) et son nombre. */
export const talentsDeLaFiche = (f: FicheDuPorteur, cat: Catalogue): Puce[] => f.talents.map((x, i) => terme(puce(`talent/${i}`, x.libelle, nombre(x.fois)), x, cat));

/** Une entrée nommée du profil en puce sous le catalogue `cat` (`terme`). */
const entrees = (id: string, liste: readonly EntreeDeLaFiche[], cat: Catalogue): Puce[] => liste.map((x, i) => terme(puce(`${id}/${i}`, x.libelle, null), x, cat));

/** Chaque section du statbloc de `f`, ses termes en éléments, chacun qui désigne une entrée du Codex pressé qui ouvre le
 *  Compendium sur elle (`terme`, `boutonDuRenvoi`) : chaque arme en entité, la valeur de son Test, ses Dégâts et son
 *  Allonge ou sa Portée, ses Atouts et Défauts, chacun en puce, et le bouton de l'arme ; les Points d'Armure de chaque localisation qui en
 *  porte ; ses Traits et ses Mutations ; ses Compétences, la valeur de leur Test, leur Caractéristique et leurs
 *  Augmentations au détail, par nom ; ses Talents et leur niveau ; ses sorts ; ses prières ; chacune de ses
 *  possessions en bouton qui la nomme, les équipées d'abord : il la choisit (`ouverte.objet`) ; la choisie, pressée,
 *  se laisse ; puis ses mentions, une puce par nature ; la progression d'un membre du groupe (`progressionDeLaFiche`).
 *  Le premier paragraphe d'une description au détail. */
function sectionsDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, ouverte: FicheOuverte): Record<keyof typeof SECTIONS_DU_STATBLOC, Element[]> {
  const cat = catalogueDu(etat);
  const carac = new Map(f.caracteristiques.map((c) => [c.cle, c]));
  return {
    attaques: f.armes.map((a, i) => ({
      type: 'entite', id: `arme/${i}`, ton: 'neutre', nom: a.libelle,
      elements: [
        puce('test', t('ecran.statbloc.test'), String(a.valeur)),
        ...weaponStatParts(a.profil).map((x, j) => puce(`stat/${j}`, x, null)),
        ...a.qualites.map((x, j) => terme(puce(`qualite/${j}`, x.libelle, null), x, cat)),
        ...boutonDuRenvoi(a),
      ],
    })),
    armure: f.armure.map((a, i) => puce(`armure/${i}`, a.localisation.nom, String(a.pa))),
    traits: entrees('trait', f.traits, cat),
    mutations: entrees('mutation', f.mutations, cat),
    competences: f.competences
      .map((c, i) => {
        const k = carac.get(c.caracteristique)!;
        return terme(puce(`competence/${i}`, c.libelle, String(c.valeur), t('ecran.fiche.competence', { carac: k.abrege, base: k.valeur, avances: c.avances })), c, cat);
      })
      .sort((a, b) => parLibelle(a.libelle, b.libelle)),
    talents: talentsDeLaFiche(f, cat),
    destinee: elementsDeLaDestinee(f.destinee),
    sorts: entrees('sort', f.sorts, cat),
    prieres: entrees('priere', f.prieres, cat),
    possessions: [
      ...boutonsDesPossessions(f, ouverte, cat),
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
      apercu: apercuDuTerme(p.libelle, termeDuCodex(p.renvoi, cat)),
      page: entite(p.uid, p.libelle, [
        iconeDe(p.icone),
        ...[ouEst(p)].flatMap((ou) => (ou === null ? [] : [puce('ou', ou, null)])),
        ...(p.nombre > 1 ? [puce('nombre', t('ecran.fiche.nombre', { nombre: p.nombre }), null)] : []),
      ]),
    };
  });

/** La page des Attaques de `f` : chaque arme en entité, son dessin, la valeur de son Test, ses Dégâts (`degats`, sa
 *  formule ; `degats/total`, leur total), son Allonge ou sa Portée, la note de ses Dégâts conditionnels, ses Atouts et
 *  Défauts, chacun en puce, et le bouton qui ouvre le Compendium sur elle. */
const pageDesAttaques = (f: FicheDuPorteur, cat: Catalogue): Entite => entite('attaques', t('ecran.statbloc.attaques'), f.armes.map((a, i) => {
  const { degats, portee, allonge, conditionnels } = a.profil;
  const note = noteDesConditionnels(conditionnels);
  return entite(`arme/${i}`, a.libelle, [
    iconeDe(a.icone),
    puce('test', t('ecran.statbloc.test'), String(a.valeur)),
    ...(degats ? [puce('degats', t('codex.fiche.degats'), damageString(degats.formule)), puce('degats/total', t('codex.fiche.degats'), String(degats.total))] : []),
    ...(portee !== null ? [puce('portee', t('codex.fiche.portee'), rangeSpecLabel(portee))] : allonge ? [puce('allonge', t('codex.fiche.allonge'), allonge)] : []),
    ...(note ? [puce('conditionnels', note, null)] : []),
    ...a.qualites.map((x, j) => terme(puce(`qualite/${j}`, x.libelle, null), x, cat)),
    ...boutonDuRenvoi(a),
  ]);
}));

/** Le dessin d'une Faveur. */
const ICONE_DE_FAVEUR = iconeDe('fichier/document');

/** La page des possessions de `f` : son armure portée (`armure`), une rangée par localisation (`localisation/<id>`),
 *  la pièce de chaque couche (`couche/<couche>`, `emplacementDArmure`), son nom ou `null`, qui ouvre l'objet, au ton
 *  `reussite` quand il est ouvert, et ses Points d'Armure (`pa`, `wornArmourPoints`), puis la cape (`emplacementDeCape`) ;
 *  les panoplies d'un héros du groupe (`panoplie/<id>`, celle qu'il tient au ton
 *  `reussite`), chaque main en puce, au ton `ferme` quand l'arme de l'autre main la prend, les gestes qui la prennent et
 *  qui l'ôtent, puis celui qui en crée une ; ce qu'il porte d'autre (`porte`) et ce qui est en vrac ou rangé (`vrac`), les
 *  boutons `possessions` ; ses Faveurs dues (`faveurs`), chacune en bouton qui l'ouvre (`objetDeLaFiche`), sa page, son
 *  niveau et les Activités consécutives qui l'acquittent. LDB 14 l.138 ; LDB 23 l.141-151 ; LDB 63 l.60, l.74 */
function pageDesPossessions(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, possessions: Bouton[], ouverte: FicheOuverte): Entite {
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
      return entite(`panoplie/${lo.id}`, loadoutLabel(lo, heros, cat), [
        main('main', lo.main),
        main('secondaire', lo.secondaire, setADeuxMains(heros, lo, cat) ? 'ferme' : 'neutre'),
        boutonDeGeste('prendre', t('ecran.fiche.prendre'), { verbe: NOM_DE_VERBE.prendreLaPanoplie, args: [f.id, lo.id] }, null, tenue),
        boutonDeGeste('oter', t('ecran.fiche.oter'), { verbe: NOM_DE_VERBE.supprimerLaPanoplie, args: [f.id, lo.id] }, refusDeSupprimerSet(etat, heros, lo.id)),
      ], tenue ? 'reussite' : 'neutre');
    }),
    boutonDeGeste('creer', t('ecran.fiche.nouvellePanoplie'), { verbe: NOM_DE_VERBE.creerLaPanoplie, args: [f.id] }, null),
  ])] : [];
  const c = porteurDeLaFiche(etat, f.id)!;
  const items = c.items ?? [];
  const enArmure = new Set<string>();
  /** La pièce `it` de la case `id` : son nom, qui ouvre l'objet ; vide sans elle. */
  const piece = (id: string, libelle: string, it: ItemInstance | undefined): Puce => {
    if (!it) return puce(id, libelle, null);
    enArmure.add(it.uid);
    const choisie = ouverte.objet === it.uid;
    const nom = itemLabel(it, cat);
    return {
      ...puce(id, libelle, nom, null, choisie ? 'reussite' : 'neutre'), jeu: { fiche: { porteur: f.id, ...(choisie ? {} : { objet: it.uid }) } },
      apercu: apercuDuTerme(nom, termeDuCodex(renvoyable('trappings', it.trappingId, nom, cat).renvoi, cat)),
    };
  };
  const pa = wornArmourPoints(items, undefined, cat);
  const armure = entite('armure', t('ecran.fiche.armure'), [
    ...LOCALISATIONS_DE_COUP.map((l) => entite(`localisation/${l}`, locationLabel(l, c.bodyShape), [
      ...COUCHES_D_ARMURE.map((k) => piece(`couche/${k}`, t(`ecran.fiche.couche.${k}`), emplacementDArmure(items, [l], k, cat).porte)),
      puce('pa', t('ecran.fiche.pa'), String(pa[l])),
    ])),
    entite('cape', t('ecran.fiche.cape'), [piece('piece', t('ecran.fiche.cape'), emplacementDeCape(items).porte)]),
  ]);
  const parSorte = (equipee: boolean) => possessions.filter((b) => !enArmure.has(b.id.slice('possession/'.length))
    && f.possessions.some((p) => `possession/${p.uid}` === b.id && estEquipee(p) === equipee));
  const faveurs = etat.favors.filter((x) => x.heroId === f.id && x.sens === 'due').map((x) => {
    const id = `faveur/${x.id}`;
    const choisie = ouverte.objet === id;
    const requises = favorRequiredActivities(x.level);
    return {
      ...boutonDeFiche(id, x.owedTo, { porteur: f.id, ...(choisie ? {} : { objet: id }) }, choisie),
      page: entite(x.id, x.owedTo, [
        ICONE_DE_FAVEUR,
        puce('niveau', t(`ecran.faveur.${x.level}`), null),
        ...(requises === null ? [] : [jauge('solde', t('ecran.faveur.solde'), [x.progress, requises])]),
      ]),
    };
  });
  return entite('possessions', t('ecran.statbloc.possessions'), [
    armure,
    ...panoplies,
    entite('porte', t('ecran.fiche.porte'), parSorte(true)),
    entite('vrac', t('ecran.fiche.vrac'), parSorte(false)),
    ...(faveurs.length ? [entite('faveurs', t('ecran.fiche.faveurs'), faveurs)] : []),
  ]);
}

/** La Faveur due `objet` (`faveur/<id>`) de `f`, ouverte : sa page, son niveau, à qui elle est due, sa nature et les
 *  Activités consécutives qui l'acquittent ; le geste qui la rompt. LDB 23 l.141-151 */
function faveurDeLaFiche(etat: Jeu, f: FicheDuPorteur, objet: string): Entite[] {
  const x = etat.favors.find((v) => `faveur/${v.id}` === objet && v.heroId === f.id && v.sens === 'due');
  if (!x) return [];
  const nom = t('ecran.faveur.nom', { niveau: t(`ecran.faveur.${x.level}`) });
  const requises = favorRequiredActivities(x.level);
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

/** Un geste à choix sur un objet : une liste dont chaque choix joue son geste, refusé avec elle. */
const listeDObjet = (id: string, libelle: string, g: GesteAChoix<unknown>): Choix => ({
  type: 'liste', id, ton: 'neutre', libelle, focus: false, refus: g.refus,
  valeurs: g.choix.map((c, i) => boutonDeGeste(`${id}/${i}`, c.libelle, c.geste, g.refus)),
});

/**
 * Le dossier d'une bête, d'un véhicule ou d'un navire (#4411). La section et la confirmation
 * d'abandon restent dans le choix de fiche de l'hôte. Chaque ouverture relit la possession.
 */
function dossierDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, objet: string): Entite[] {
  const [, uid, volet = 'etat'] = objet.split('/');
  const b = dossierDuBien(etat, f.id, uid);
  if (!b) return [];
  const choisir = (cle: string, libelle: string) => boutonDeFiche('volet/' + cle, libelle,
    { porteur: f.id, objet: 'bien/' + uid + '/' + cle }, volet === cle);
  const v = b.vehicule;
  const n = b.navire;
  const forme = b.nature;
  const profil: Puce[] = b.bete ? profilDeLaFiche(b.bete, catalogueDu(etat)) : [];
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
    entite('trait/' + i, x.libelle, x.desc ? [ligne('texte', x.desc)] : []));
  if (b.traits.length) etatDuBien.push(entite('traits', t('ecran.bien.traits'), decrire(b.traits)));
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
  const chargement: Element[] = b.lots.map((lot, i) => entite('lot/' + i, lot.nom, [
    puce('enc', t('ecran.bien.encombrement'), String(lot.enc)),
    ...(lot.destinations.length ? lot.destinations.map((x, j) => formulaireDuNoyau('transfert/' + i + '/' + j,
      t('ecran.bien.transfert', { nom: x.nom }), x, [{
        type: 'saisieNombre', id: 'enc', nom: 'enc', libelle: t('ecran.bien.quantite'), ton: 'neutre', optionnel: false,
        min: x.maxEnc ? 1 : 0, max: x.maxEnc, pas: 1, valeur: x.maxEnc,
      }])) : [ligne('refus', t('cg.aucunPorteurColocalise'), 'alerte')]),
  ]));
  if (b.objets.length) chargement.push(entite('objets', t('ecran.statbloc.possessions'), b.objets.map((x, i) => ligne('objet/' + i, x))));
  if (b.embarques.length) chargement.push(entite('abord', t('ecran.bien.aBord'), b.embarques.map((x, i) => entite('bien/' + i, x.nom, [
    puce('place', t('ecran.bien.place'), String(x.enc)), boutonDeGeste('debarquement/' + i, t(`ecran.bien.${NOM_DE_VERBE.debarquer}`), x.geste, x.refus),
  ]))));
  const volets = [
    entite('etat', t('ecran.bien.etat'), etatDuBien),
    ...(n ? [entite('equipage', t('ecran.bien.equipage'), [
      puce('equipage', t('ecran.bien.equipage'), String(n.crew)),
      ...(n.sail ? [puce('voiles', t('ecran.bien.voiles'), String(n.sail.crew))] : []),
      puce('pertes', t('ecran.bien.pertes'), String(b.pertes)),
      ...b.equipage.map((x, i) => puce('role/' + i, x.nom ?? t('ecran.bien.equipage'), String(x.nombre))),
    ])] : []),
    entite('charge', n ? t('ecran.bien.cargaison') : t('ecran.bien.chargement'), chargement.length ? chargement : [ligne('vide', t('ecran.bien.vide'))]),
    ...(n ? [entite('ameliorations', t('ecran.bien.ameliorations'), b.ameliorations.length ? decrire(b.ameliorations) : [ligne('vide', t('ecran.bien.aucune'))])] : []),
  ];
  const actif = volet === 'abandon' && b.abandon ? entite('abandon', t('ecran.bien.abandonner'), [
    ligne('perte', t('ecran.bien.perte'), 'alerte'), boutonDeGeste('confirmer', t('ecran.bien.confirmer'), b.abandon.geste, b.abandon.refus),
  ]) : volets.find((v) => v.id === volet) ?? volets[0];
  return [entite('dossier/' + uid, b.nom, [
    entite('identite', b.nom, infos), entite('profil', b.modele, profil),
    entite('volets', b.nom, volets.map((v) => choisir(v.id, v.nom))),
    entite('gestes', b.nom, gestes), entite('contenu', actif.nom, actif.elements),
    boutonDeFiche('retour', t('ecran.bien.retour'), { porteur: f.id }, false),
  ])];
}

/** La possession choisie de la fiche `f` (`FicheOuverte.objet`) en entité : son nom, au ton `reussite` quand elle est
 *  équipée ; son nombre, son argent et le contenant où elle est rangée en puces ; le bouton qui ouvre le Compendium sur
 *  l'objet du catalogue qu'elle instancie ; sa page, son dessin, sa nature (`sous`) et ses faits (`fait/<k>`), ceux
 *  de sa fiche au Compendium (`codexLookupById`) ; puis chacun de ses gestes
 *  (`gestesDeLObjet`), refusé avec sa raison : la porter ou l'ôter, la tenir dans une main, l'utiliser, la ranger dans un
 *  contenant ou l'en sortir, la donner à un porteur à ses côtés, la poser au sol, l'évaluer, la détecter. */
function objetDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, ouverte: FicheOuverte): Entite[] {
  if (ouverte.objet?.startsWith('bien/')) return dossierDeLaFiche(etat, f, ouverte.objet);
  if (ouverte.objet?.startsWith('faveur/')) return faveurDeLaFiche(etat, f, ouverte.objet);
  const p = f.possessions.find((x) => x.uid === ouverte.objet);
  const g = p && gestesDeLObjet(etat, f.id, p.uid);
  if (!p || !g) return [];
  const simple = (id: 'porter' | 'utiliser' | 'sortir' | 'poser' | 'evaluer' | 'detecter', libelle = t(`ecran.objet.${id}`)): Bouton | null => {
    const x = g[id];
    return x && boutonDeGeste(id, libelle, x.geste, x.refus);
  };
  const elements: (Element | null)[] = [
    p.nombre > 1 ? puce('nombre', t('ecran.fiche.nombre', { nombre: p.nombre }), null) : null,
    p.argent === null ? null : puce('argent', formatMoney(p.argent), null),
    p.contenant === null ? null : puce('contenant', t('ecran.objet.contenant', { contenant: p.contenant.nom }), null),
    ...boutonDuRenvoi(p),
    simple('porter', t(g.porter?.porte ? 'ecran.fiche.oter' : 'ecran.objet.porter')),
    ...(g.mains ? (['main', 'secondaire'] as const).map((m) => boutonDeGeste(m, t(`ecran.objet.${m}`), g.mains![m].geste, g.mains![m].refus, g.mains![m].tenue)) : []),
    simple('utiliser'),
    g.ranger && listeDObjet('ranger', t('ecran.objet.ranger'), g.ranger),
    simple('sortir'),
    g.donner && listeDObjet('donner', t('ecran.objet.donner'), g.donner),
    simple('poser'),
    simple('evaluer'),
    simple('detecter'),
  ];
  const cat = catalogueDu(etat);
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

/** Les zones de la fiche `ouverte`, le statbloc de son porteur : sa tête, sa fermeture, son profil, chaque section
 *  non vide en entité (son bandeau pour nom), la source de son profil, la possession choisie ; vides sans fiche, sans
 *  son porteur, ou son porteur hors de vue (`porteurEnVue`). */
export function zonesDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, ouverte: FicheOuverte | null): ZonesDeLaFiche {
  const f = ouverte && porteurEnVue(etat, ouverte.porteur) && ficheDuPorteur(etat, ouverte.porteur);
  if (!ouverte || !f) return { 'fiche.porteur': [], 'fiche.gestes': [], 'fiche.profil': [], 'fiche.sections': [], 'fiche.source': [], 'fiche.objet': [] };
  const cat = catalogueDu(etat);
  const sections = sectionsDeLaFiche(etat, f, ouverte);
  const pages: { [K in keyof typeof SECTIONS_DU_STATBLOC]?: Entite } = {
    attaques: pageDesAttaques(f, cat),
    possessions: pageDesPossessions(etat, f, sections.possessions.filter((e): e is Bouton => e.type === 'bouton' && e.id.startsWith('possession/')), ouverte),
  };
  return {
    'fiche.porteur': [teteDeLaFiche(etat, f)],
    'fiche.gestes': [boutonDeFiche('fermer', t('ecran.fiche.fermer'), null, false)],
    'fiche.profil': profilDeLaFiche(f, cat),
    'fiche.sections': (Object.keys(SECTIONS_DU_STATBLOC) as (keyof typeof SECTIONS_DU_STATBLOC)[]).flatMap((k): Entite[] =>
      sections[k].length ? [{ ...entite(`section/${k}`, t(SECTIONS_DU_STATBLOC[k]), sections[k]), ...(pages[k] ? { page: pages[k] } : {}) }] : []),
    'fiche.source': f.source === null ? [] : [terme(puce('source', t('ecran.statbloc.source', { source: f.source.libelle }), null), f.source, cat)],
    'fiche.objet': objetDeLaFiche(etat, f, ouverte),
  };
}
