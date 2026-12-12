/**
 * LA CRÉATION D'UN HÉROS À L'ÉCRAN D'UN HÔTE (#3328) : le bouton qui l'ouvre, la reprend ou l'abandonne, puis la page
 * ouverte, une à la fois (`pagesDeCreation`) : son titre et son rang, ses rubriques, publiées en données (`rubriquesDeLaPage`) et
 * composées ici en éléments, ses gestes (la page précédente, la suivante refusée tant que la page ne se quitte pas,
 * l'engagement à la dernière). Le brouillon est la création en cours du siège dans la partie (`creationDuSiege`, #6048),
 * que ses gestes changent par les verbes de sa fenêtre (`panneauApres`, `src/hote/jouerLeJeu.ts`) ; la page ouverte est
 * un état de l'hôte (`CreationOuverte`).
 */
import {
  creationDuSiege,
  GESTES_DE_LA_CREATION,
  libelleDuChoix,
  CHAR_LABELS,
  charAbr,
  formatDice,
  formatMoney,
  pagesDeCreation,
  PARTS_DU_GAIN,
  refusDeLaPage,
  refusDEngagement,
  refusDOuvrirLaCreation,
  rubriquesDeLaPage,
  type Gain,
  type GesteDuBrouillon,
  type RubriqueDeCreation,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { listeEt, t, type MsgKey } from '../i18n';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import {
  ligne,
  resume,
  type Bouton,
  type Choix,
  type CreationOuverte,
  type Element,
  type GesteDeLaCreation,
  type Jet,
  type Ligne,
  type Puce,
} from './elements';

/** Les options au plus d'un choix montré en rangée ; au-delà, en liste. */
const RANGEE_AU_PLUS = 11;

const bouton = (id: string, libelle: string, creation: GesteDeLaCreation | null, refus: string | null = null, presse = false, focus = false): Bouton => ({
  type: 'bouton', id, libelle, jeu: { creation }, presse, focus, detail: null, touche: null, refus,
});

type Rubrique<G extends RubriqueDeCreation['genre']> = Extract<RubriqueDeCreation, { genre: G }>;

/** Le libellé d'un geste qui ne tire rien, par son verbe. */
const LIBELLE_DU_GESTE: Partial<Record<GesteDuBrouillon['geste'], MsgKey>> = {
  tirerLesCaracteristiques: 'crea.vue.tirerCaracteristiques',
  relancerLesCaracteristiques: 'crea.vue.relancerCaracteristiques',
  competencesDEspece: 'crea.vue.competencesDEspece',
  competencesDeCarriere: 'crea.vue.competencesDeCarriere',
  restrictions: 'crea.vue.restrictions',
  cotiers: 'crea.vue.cotiers',
  tirerLaBourse: 'crea.vue.tirerBourse',
  tirerLePhysique: 'crea.vue.tirerPhysique',
  tirerLAstrologie: 'crea.vue.tirerAstrologie',
};

/** La part d'un gain en mots, par sa part. */
const PART_DU_GAIN: Readonly<Record<keyof Gain, MsgKey>> = {
  px: 'crea.vue.gainDePx',
  fortune: 'crea.vue.gainDeFortune',
  dotations: 'crea.vue.gainDeDotations',
  bonusDeCarriere: 'crea.vue.gainDeBonusDeCarriere',
};
const partDuGain = (part: keyof Gain, n: number): string => t(PART_DU_GAIN[part], { n });

/** Le libellé de la valeur d'une part d'un gain. */
const LIBELLE_DE_LA_PART: Readonly<Record<keyof Gain, MsgKey>> = {
  px: 'crea.vue.px',
  fortune: 'crea.vue.fortune',
  dotations: 'crea.vue.dotations',
  bonusDeCarriere: 'crea.vue.bonusDeCarriere',
};

/** Le gain `g` dit en mots, chaque part non nulle dans l'ordre de `PARTS_DU_GAIN` ; vide sans aucune. */
const libelleDuGain = (g: Gain): string => listeEt(PARTS_DU_GAIN.flatMap((part) => (g[part] ? [partDuGain(part, g[part])] : [])));

/** Le libellé d'un tirage et de son gain, par son verbe. */
const LIBELLE_DU_TIRAGE: Partial<Record<GesteDuBrouillon['geste'], MsgKey>> = {
  tirerLEspece: 'crea.vue.tirerEspece',
  tirerLeSigne: 'crea.vue.tirerSigne',
  tirerLaCarriere: 'crea.vue.tirerCarriere',
};

/** Le libellé d'un geste : ce qu'il tire, au dé de sa table et pour son gain, la relance de
 *  carrière (sans gain, « Relancer »), la carrière de son second lancer, les Talents et leurs dés, le Talent relancé, l'origine du nom ;
 *  sinon son verbe (`LIBELLE_DU_GESTE`). */
function libelleDuGeste(r: Rubrique<'geste'>): string {
  const d = r.donnees;
  switch (d?.genre) {
    case 'tirage': return t(LIBELLE_DU_TIRAGE[r.geste.geste]!, { die: formatDice(d.de), gain: libelleDuGain(d.gain) });
    case 'relance': {
      const gain = libelleDuGain(d.gain);
      return gain ? t('crea.vue.deuxJetsDePlus', { gain }) : t('crea.vue.relancerCarriere');
    }
    case 'variante': return t('crea.vue.secondLancer', { carriere: d.carriere.nom });
    case 'talents': return t('crea.vue.tirerTalents', { n: d.n, die: listeEt([...new Set(d.des.map(formatDice))]) });
    case 'relanceDeTalent': return t('crea.vue.relancerTalent', { nom: d.talent.nom });
    case 'nom': return d.race ? t('crea.vue.tirerNomDeRace', { race: d.race.toLocaleLowerCase('fr') }) : t('crea.vue.tirerNom');
    case undefined: return t(LIBELLE_DU_GESTE[r.geste.geste]!);
  }
}

/** Un jet tombé : son libellé au dé de sa table, son résultat (les jets de carrière et leur second lancer, la bourse),
 *  son détail (les espèces, le signe, les faces de la bourse). */
function jetTombe(r: Rubrique<'jet'>): Jet {
  const j = r.jet;
  const [libelle, resultat, detail] = ((): [string, string, string | null] => {
    switch (j.tirage) {
      case 'espece': return [t('crea.vue.tirageEspece', { die: formatDice(j.de) }), String(j.jet), listeEt(j.especes.map((e) => e.nom))];
      case 'carriere': return [
        t('crea.vue.tirageCarriere', { die: formatDice(j.de) }),
        j.jets.map((x) => (x.second === null ? String(x.jet) : t('crea.vue.jetEtSecondLancer', { jet: x.jet, second: x.second }))).join(t('crea.vue.separateur')),
        null,
      ];
      case 'signe': return [t('crea.vue.tirageSigne', { die: formatDice(j.de) }), String(j.jet), j.signe?.nom ?? null];
      case 'bourse': return [t('crea.vue.bourse'), formatMoney(j.montant), j.faces.join(t('crea.vue.separateur'))];
    }
  })();
  return { type: 'jet', id: r.id, ton: 'neutre', qui: null, combattant: null, libelle, cible: null, resultat, dr: null, verdict: null, modificateurs: [], detail };
}

/** Le libellé d'un choix dont l'id dit le sujet (`sujet: null`). */
const LIBELLE_DU_CHOIX: Readonly<Record<string, MsgKey>> = {
  famille: 'crea.vue.race',
  lignee: 'crea.vue.lignee',
  tirees: 'crea.vue.tirees',
  classe: 'crea.vue.classe',
  carriere: 'crea.vue.carriere',
  methode: 'crea.vue.methode',
  destin: 'ecran.destin',
  resilience: 'ecran.fiche.resilience',
  signe: 'crea.vue.signe',
  talentDeCarriere: 'crea.vue.talentDeCarriere',
  sexe: 'crea.vue.sexe',
  choixYeux: 'crea.vue.choisirYeux',
  choixSecondeCouleur: 'crea.vue.secondeCouleurDesYeux',
};

/** Le libellé d'un choix : ce qu'il règle (une Caractéristique, le jet écarté, son Augmentation, une Compétence, sa spécialisation,
 *  un Talent, son utilisation, les sorts et leur quota, une branche, un emplacement de dotation), sinon son id
 *  (`LIBELLE_DU_CHOIX`). */
function libelleDuChoixDeCreation(r: Rubrique<'choix'>): string {
  const s = r.sujet;
  if (!s) return t(LIBELLE_DU_CHOIX[r.id]);
  switch (s.genre) {
    case 'carac': return charAbr(s.cle);
    case 'jetEcarte': return t('crea.vue.jetEcarte');
    case 'augmentation': return t('crea.vue.augmentation', { carac: charAbr(s.cle) });
    case 'competence': case 'talent': case 'dotation': return s.nom;
    case 'specialite': return t('crea.vue.specialite', { nom: s.competence.nom });
    case 'utilisation': return t('crea.vue.utilisation', { nom: s.talent.nom });
    case 'sorts': return t('crea.vue.sortsMineurs', { n: s.quota });
    case 'dotationsDuNiveauSuivant': return t('crea.vue.dotationsDuNiveauSuivant', { n: s.quota });
    case 'branche': return t('crea.vue.auChoix');
  }
}

/** Le libellé d'une option : son nom ; ses Atouts, joints par une virgule ; son nombre ; un palier de Compétence de
 *  race, signé ; une méthode et son gain ; la couleur unique des yeux. */
function libelleDOption(o: Rubrique<'choix'>['options'][number]): string {
  switch (o.genre) {
    case 'nom': return o.nom;
    case 'atouts': return o.atouts.map((a) => a.nom).join(', ');
    case 'nombre': return String(o.n);
    case 'palier': return o.n ? avecSigne(o.n) : '0';
    case 'methode': {
      const methode = t(`crea.vue.methode.${o.methode}`);
      const gain = libelleDuGain(o.gain);
      return gain ? t('crea.vue.methodeEtPx', { methode, gain }) : methode;
    }
    case 'uneSeuleCouleur': return t('crea.vue.uneSeuleCouleurDesYeux');
  }
}

/** Une valeur en puce : son libellé, sa valeur, son détail (la Caractéristique en toutes lettres, la description). Une
 *  part du gain d'une page se dit par sa part (`partDuGain`), le total de la présentation un nombre, les premiers tirages
 *  gardés leur Destin, une langue courante ses points, un astre du thème son signe ; une entité, un Talent ou le nom du
 *  héros (`nom`) se nomment au libellé. */
function puceDeValeur(r: Rubrique<'valeur'>): Puce {
  const v = r.donnee;
  const [libelle, valeur, detail] = ((): [string, string | null, string | null] => {
    switch (v.genre) {
      case 'gain': return [t(LIBELLE_DE_LA_PART[v.part]), partDuGain(v.part, v.n), null];
      case 'pxTotal': return [t('crea.vue.px'), String(v.px), null];
      case 'ohFickleFate': return [t('crea.vue.ohFickleFate'), t('crea.vue.gainDeDestin', { n: v.destin }), null];
      case 'langue': return [v.nom, t('crea.vue.langueCourante', { n: v.points }), null];
      case 'carac': return [charAbr(v.cle), v.valeur === null ? null : String(v.valeur), CHAR_LABELS[v.cle]];
      case 'entite': return [v.nom, null, null];
      case 'astre': return [v.astre, v.signe, null];
      case 'talent': return [v.nom, v.etat && t(`crea.vue.${v.etat}`), null];
      case 'nom': return [v.nom, null, null];
      case 'age': return [t('crea.vue.age'), String(v.ans), null];
      case 'taille': return [t('crea.vue.taille'), t('crea.vue.centimetres', { n: v.cm }), null];
      case 'yeux': return [t('crea.vue.yeux'), v.couleurs.length ? listeEt(v.couleurs.map((c) => c.nom)) : null, null];
      case 'cheveux': return [t('crea.vue.cheveux'), v.couleur?.nom ?? null, null];
    }
  })();
  return { type: 'puce', id: r.id, ton: 'neutre', libelle, valeur, detail: resume(detail ?? r.desc), jeu: null };
}

/** Une rubrique de la page en élément : un geste en bouton, un jet tombé, un choix en rangée ou en liste (chaque option
 *  un bouton, la choisie pressée), une valeur en puce, son détail résumé (`resume`). */
function element(r: RubriqueDeCreation): Element {
  switch (r.genre) {
    case 'nomDuHeros': {
      const { verbe, fenetre, axe } = GESTES_DE_LA_CREATION.renommer;
      return {
        type: 'formulaire', id: r.id, verbe, libelle: libelleDuChoix(fenetre!, axe!), focus: false, refus: null,
        champs: [
          { type: 'fixe', id: 'fenetre', nom: 'fenetre', optionnel: false, valeur: fenetre },
          { type: 'fixe', id: 'axe', nom: 'axe', optionnel: false, valeur: axe },
          { type: 'saisieTexte', id: 'nom', nom: 'valeur', optionnel: false, ton: 'neutre', libelle: t('crea.vue.nom'), valeur: r.valeur },
        ],
      };
    }
    case 'geste': return bouton(r.id, libelleDuGeste(r), r.geste, r.refus, r.presse);
    case 'jet': return jetTombe(r);
    case 'choix': return {
      type: r.options.length > RANGEE_AU_PLUS ? 'liste' : 'choix', id: r.id, ton: 'neutre', libelle: libelleDuChoixDeCreation(r), focus: false, refus: null,
      valeurs: r.options.map((o, i) => bouton(`${r.id}/${i}`, libelleDOption(o), o.geste, o.refus, o.choisie)),
    } satisfies Choix;
    case 'valeur': return puceDeValeur(r);
  }
}

/**
 * @contrat Vue
 * Les zones de la création : le bouton qui l'ouvre, la reprend ou l'abandonne, puis la création ouverte
 * (`rubriquesDeLaPage`, surface du noyau).
 */
export interface ZonesDeLaCreation {
  /**
   * « Nouveau héros », qui ouvre la création, ou reprend celle que le siège a en cours, refusé quand une autre est en
   * cours ou que le groupe n'accueille aucun héros nouveau (`refusDOuvrirLaCreation`), pressé quand elle est montrée,
   * qu'il abandonne.
   */
  'groupe.gestes': Bouton[];
  /** la page et son rang parmi les pages. */
  'creation.titre': Ligne[];
  /**
   * chaque rubrique de la page : un geste en bouton, qui tire ou bascule ; un jet tombé ; un choix en rangée, en liste
   * au-delà de onze options, chaque option un bouton, la choisie pressée, refusée avec sa raison ; une valeur en puce,
   * sa description au détail.
   */
  'creation.corps': Element[];
  /**
   * la page précédente, puis la suivante, refusée avec la raison de la page et en focus quand elle se joue, ou à la
   * dernière page l'engagement, refusé avec la raison de l'engagement.
   */
  'creation.gestes': Bouton[];
}

/** Les zones de la page ouverte `c` de la création en cours du siège dans la partie `etat` (`creationDuSiege`) : le bouton
 *  qui l'ouvre ou la reprend, refusé quand une autre est en cours ou que le groupe n'accueille aucun héros nouveau
 *  (`refusDOuvrirLaCreation`), ou qui l'abandonne, pressé ; puis sa page, la première quand `c.page` n'est pas l'une des
 *  pages du brouillon (aucune choisie, ou la création arrivée d'un hôte après son ouverture), son titre et son rang, ses
 *  rubriques, ses gestes : la précédente, la suivante, refusée par `refusDeLaPage`, et à la dernière l'engagement par
 *  l'entrée de la création, refusé par `refusDEngagement`, en focus. Sans page ou sans création du siège, ses zones sont
 *  vides. */
export function zonesDeLaCreation(etat: Parameters<typeof refusDEngagement>[0] & Parameters<typeof creationDuSiege>[0], c: CreationOuverte | null): ZonesDeLaCreation {
  const enCours = creationDuSiege(etat);
  const montree = enCours && c;
  const refusDOuvrir = enCours ? null : refusDOuvrirLaCreation(etat, {});
  const creer = bouton('creation', t('ecran.creation.creer'), montree ? null : { geste: 'ouvrir', args: [] }, montree ? null : refusDOuvrir, !!montree);
  if (!montree) return { 'groupe.gestes': [creer], 'creation.titre': [], 'creation.corps': [], 'creation.gestes': [] };
  const cat = etat.catalogue;
  const { brouillon, entree } = enCours;
  const pages = pagesDeCreation(brouillon, cat);
  const rang = Math.max(0, c.page === null ? -1 : pages.indexOf(c.page));
  const page = pages[rang];
  const precedente = pages[rang - 1];
  const suivante = pages[rang + 1];
  const refus = suivante ? refusDeLaPage(brouillon, page, cat) : refusDEngagement(etat, brouillon, entree);
  return {
    'groupe.gestes': [creer],
    'creation.titre': [ligne('page', t('ecran.creation.page', { page: t(`crea.page.${page}`), rang: rang + 1, total: pages.length }))],
    'creation.corps': rubriquesDeLaPage(brouillon, page, undefined, cat).map(element),
    'creation.gestes': [
      ...(precedente ? [bouton('precedente', t('ecran.creation.precedent'), { geste: 'page', args: [precedente] })] : []),
      suivante
        ? bouton('suivante', t('ecran.creation.suivant'), { geste: 'page', args: [suivante] }, refus, false, refus === null)
        : bouton('engager', t('ecran.creation.engager'), { geste: 'engager', args: [] }, refus, false, refus === null),
    ],
  };
}

/** Le bouton des zones `z` qui joue le geste de la création `creation`, égal en profondeur (`memeJsonCanonique`) ;
 *  `undefined` quand l'écran n'en offre aucun. */
export function boutonDeLaCreation(z: ZonesDeLaCreation, creation: unknown): (Bouton & { jeu: { creation: GesteDeLaCreation | null } }) | undefined {
  const joue = { creation };
  return [...z['groupe.gestes'], ...z['creation.gestes'], ...z['creation.corps'].flatMap((e) => (e.type === 'bouton' ? [e] : e.type === 'choix' || e.type === 'liste' ? e.valeurs : []))]
    .find((b): b is Bouton & { jeu: { creation: GesteDeLaCreation | null } } => 'creation' in b.jeu && memeJsonCanonique(b.jeu, joue));
}
