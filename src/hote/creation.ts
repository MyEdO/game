/**
 * LA CRÉATION D'UN HÉROS À L'ÉCRAN D'UN HÔTE (#3328) : le bouton qui l'ouvre, la reprend ou l'abandonne, puis la page
 * ouverte, une à la fois (`pagesDeCreation`) : son titre et son rang, ses rubriques, publiées en données (`rubriquesDeLaPage`) et
 * composées ici en éléments, ses gestes (la page précédente, la suivante refusée tant que la page ne se quitte pas,
 * l'engagement à la dernière). Le brouillon est la création en cours du siège dans la partie (`creationDuSiege`, #6048),
 * que ses gestes changent par les verbes de sa fenêtre (`panneauApres`, `src/hote/jouerLeJeu.ts`) ; la page ouverte est
 * un état de l'hôte (`CreationOuverte`).
 */
import {
  entreeDe,
  acquisDuBrouillon,
  apercuDuHeros,
  recitDeLaRangee,
  catalogueDu,
  creationDuSiege,
  ID_D_APERCU,
  etatCivilDuBrouillon,
  faitsDuProfil,
  ficheDuCombattant,
  GESTES_DE_LA_CREATION,
  libelleDuChoix,
  CHAR_LABELS,
  charAbr,
  facesDuDe,
  formatDice,
  formatMoney,
  fourchette,
  formuleDeRevenus,
  iconeDuRenvoi,
  nomDeLaCompetence,
  pagesAtteignables,
  pagesDeCreation,
  presentationDeLEntree,
  PARTS_DU_GAIN,
  refusDeLaPage,
  refusDEngagement,
  refusDOuvrirLaCreation,
  renvoyable,
  rubriquesDeLaPage,
  spellMoney,
  fromBrass,
  toBrass,
  type Catalogue,
  type CharKey,
  type DeDeTable,
  type ChoseEnVue,
  type Gain,
  type GesteDuBrouillon,
  type PageDeCreation,
  type Renvoyable,
  type RubriqueDeCreation,
  humanizeRefus,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { compteEnLettres, deElide, enTete, listeEt, t, type MsgKey } from '../i18n';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { parLibelle } from '../lib/ordre.mjs';
import { RESERVES } from './journal';
import { careerLabelFor } from '../data/schemas/catalogue/libelles';
import { iconeDe, profilDeLaFiche, reservesDuPorteur } from './enTeteDeLaFiche';
import { talentsDeLaFiche } from './pagesDeLaFiche';
import { dessinDuFait, fait, faitDit } from './faits';
import { apercuDuRenvoyable, faitsDuRenvoi, termeDuCodex } from './ficheDePnj';
import { idDeCreatureMontree, idNeDeLEspece } from './figurinesEnVue';
import { cielDuSigne, enRang, paragraphes, presentationDeLaPage, presentationDuChoix, presentationDuSort } from './presentation';
import {
  entite,
  jauge,
  ligne,
  portraitDe,
  puce,
  puceDeBourse,
  puceDeStatut,
  type Bouton,
  type Choix,
  type CreationOuverte,
  type Element,
  type Entite,
  type GesteDeLaCreation,
  type Jet,
  type Ligne,
  type Puce,
  type RangeePosable,
} from './elements';

/** Les options au plus d'un choix montré en rangée ; au-delà, en liste. */
const RANGEE_AU_PLUS = 11;

const bouton = (id: string, libelle: string, creation: GesteDeLaCreation | null, refus: string | null = null, presse = false, focus = false): Bouton => ({
  type: 'bouton', id, libelle, jeu: { creation }, presse, focus, detail: null, touche: null, refus,
});

type Rubrique<G extends RubriqueDeCreation['genre']> = Extract<RubriqueDeCreation, { genre: G }>;

/** Les gestes qui jettent un dé sans lequel leur étape ne finit pas. */
const DES_REQUIS: ReadonlySet<GesteDuBrouillon['geste']> = new Set(['tirerLesCaracteristiques', 'tirerLaBourse']);
/** Le dessin d'un geste qui s'en remet au dé, et ceux qui n'en jettent aucun. */
const DES = 'navigation/des';
const SANS_DE: ReadonlySet<GesteDuBrouillon['geste']> = new Set(['competencesDEspece', 'competencesDeCarriere', 'restrictions', 'cotiers', 'important']);

/** Le libellé d'un geste, par son verbe. */
const LIBELLE_DU_GESTE: Partial<Record<GesteDuBrouillon['geste'], MsgKey>> = {
  tirerLesCaracteristiques: 'crea.vue.tirerCaracteristiques',
  relancerLesCaracteristiques: 'crea.vue.relancerCaracteristiques',
  competencesDEspece: 'crea.vue.competencesDEspece',
  competencesDeCarriere: 'crea.vue.competencesDeCarriere',
  restrictions: 'crea.vue.restrictions',
  cotiers: 'crea.vue.cotiers',
  important: 'crea.vue.important',
  tirerLaBourse: 'crea.vue.tirerBourse',
  tirerLePhysique: 'crea.vue.tirerPhysique',
  tirerLAstrologie: 'crea.vue.tirerAstrologie',
  tirerLaDestinee: 'crea.vue.tirerDestinee',
  tirerUneVariante: 'crea.vue.tirerVariante',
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

/** La part `part` d'un gain, de `n`, en puce d'id `id` : le libellé de sa part, sa valeur en mots. */
const puceDuGain = (id: string, part: keyof Gain, n: number): Puce => puce(id, t(LIBELLE_DE_LA_PART[part]), partDuGain(part, n));

/** Le gain `g` en puces, une par part non nulle (`gain/<part>`), dans l'ordre de `PARTS_DU_GAIN`. */
const pucesDuGain = (g: Gain): Puce[] => PARTS_DU_GAIN.flatMap((part) => (g[part] ? [puceDuGain(`gain/${part}`, part, g[part])] : []));

/** Le tirage de l'espèce, au dé `de` de sa table ; d'une table d'une seule espèce, sans dé. */
const tirageDEspece = (de: Parameters<typeof formatDice>[0]): string => (de.sides === 1 ? t('crea.vue.especeAuHasard') : t('crea.vue.tirerEspece', { die: formatDice(de) }));

/** Le nom d'un tirage, au dé de sa table, par son verbe. */
const NOM_DU_TIRAGE: Partial<Record<GesteDuBrouillon['geste'], MsgKey>> = {
  tirerLeSigne: 'crea.vue.tirerSigne',
  tirerLaCarriere: 'crea.vue.tirerCarriere',
};

/** Le nom nu d'un geste qui vaut un gain : ce qu'il tire, au dé de sa table (`NOM_DU_TIRAGE`), sinon son verbe
 *  (`LIBELLE_DU_GESTE`). */
const nomDuGesteAGain = (r: Rubrique<'geste'>, d: Extract<Rubrique<'geste'>['donnees'], { genre: 'tirage' | 'gain' }>): string =>
  (d.genre === 'tirage' ? r.geste.geste === 'tirerLEspece' ? tirageDEspece(d.de) : t(NOM_DU_TIRAGE[r.geste.geste]!, { die: formatDice(d.de) }) : t(LIBELLE_DU_GESTE[r.geste.geste]!));

/** La page d'un geste qui vaut un gain : son nom nu, son gain en puces (`gain/<part>`), « sans PX » quand le geste qui
 *  retire ne vaut rien. */
const pageDuGesteAGain = (r: Rubrique<'geste'>, d: Extract<Rubrique<'geste'>['donnees'], { genre: 'tirage' | 'gain' }>): Entite => {
  const gain = pucesDuGain(d.gain);
  return entite(r.id, nomDuGesteAGain(r, d), gain.length || d.genre === 'tirage' ? gain : [puce('gain/px', t('crea.vue.px'), t('crea.vue.sansPx'))]);
};

/** Le libellé d'un geste : ce qu'il tire, au dé de sa table, et son gain s'il en a, le geste qui retire et son gain (« sans PX »
 *  quand il ne vaut rien), la relance de carrière (ses deux jets de plus et leur gain, sinon « Relancer »), la carrière de son second lancer, les
 *  Talents et leurs dés, le Talent relancé, l'origine du nom ; sinon son verbe (`LIBELLE_DU_GESTE`). */
function libelleDuGeste(r: Rubrique<'geste'>): string {
  const d = r.donnees;
  switch (d?.genre) {
    case 'tirage': case 'gain': {
      const nom = nomDuGesteAGain(r, d);
      const gain = libelleDuGain(d.gain) || (d.genre === 'gain' ? t('crea.vue.sansPx') : '');
      return gain ? t('crea.vue.etSonGain', { nom, gain }) : nom;
    }
    case 'relance': {
      if (!d.gain) return t('crea.vue.relancerCarriere');
      const nom = enTete(t('crea.vue.jetsDePlus', { n: compteEnLettres(d.jets), compte: d.jets }));
      const gain = libelleDuGain(d.gain);
      return gain ? t('crea.vue.etSonGain', { nom, gain }) : nom;
    }
    case 'variante': return t('crea.vue.secondLancer', { carriere: d.carriere.nom });
    case 'acces': return t('crea.vue.tirerLOption', { option: d.option, die: formatDice(d.de), seuil: d.seuil });
    case 'carriereVecue': return t('crea.vue.tirerLaCarriereVecue', { rangee: d.rangee, die: formatDice(d.de), n: d.n });
    case 'talents': return t('crea.vue.tirerTalents', { n: d.n, die: listeEt([...new Set(d.des.map(formatDice))]) });
    case 'relanceDeTalent': return t('crea.vue.relancerTalent', { nom: d.talent.nom });
    case 'nom': return d.race ? t('crea.vue.tirerNomDeRace', { race: d.race.toLocaleLowerCase('fr') }) : t('crea.vue.tirerNom');
    case undefined: return t(LIBELLE_DU_GESTE[r.geste.geste]!);
  }
}

/** Un jet tombé : son libellé au dé de sa table, son résultat (les jets de carrière et leur second lancer, la bourse),
 *  son détail (les espèces, le signe, les faces de la bourse) ; la page du signe (`pageDuSigneTire`), de la bourse
 *  (`pageDeLaBourse`). */
function jetTombe(r: Rubrique<'jet'>, cat: Catalogue): Jet {
  const j = r.jet;
  const [libelle, resultat, detail] = ((): [string, string, string | null] => {
    switch (j.tirage) {
      case 'espece': {
        const tirees = listeEt(j.especes.map((e) => e.nom));
        return j.de.sides === 1 ? [t('crea.page.species'), tirees, null] : [t('crea.vue.tirageEspece', { die: formatDice(j.de) }), String(j.jet), tirees];
      }
      case 'carriere': return [
        t('crea.vue.tirageCarriere', { die: formatDice(j.de) }),
        j.jets.map((x) => (x.second === null ? String(x.jet) : t('crea.vue.jetEtSecondLancer', { jet: x.jet, second: x.second }))).join(t('crea.vue.separateur')),
        null,
      ];
      case 'signe': return [t('crea.vue.tirageSigne', { die: formatDice(j.de) }), String(j.jet), j.signe?.nom ?? null];
      case 'bourse': return [t('crea.vue.bourse'), formatMoney(j.montant), j.faces.join(t('crea.vue.separateur')) || null];
    }
  })();
  const page = j.tirage === 'signe' ? pageDuSigneTire(j, libelle, cat) : j.tirage === 'bourse' ? pageDeLaBourse(j, libelle) : undefined;
  return { type: 'jet', id: r.id, ton: 'neutre', qui: null, combattant: null, libelle, cible: null, resultat, dr: null, verdict: null, modificateurs: [], detail, ...(page ? { page } : {}) };
}

/** La page de la bourse tombée `j`, nommée `libelle` : ses dés et leurs faces quand son Statut en a, ce
 *  Statut et la formule de son gain, puis ce que l'apport d'une Entreprise de départ en laisse. LDB 06 l.260-262 ; CRB 016 l.15-21 ;
 *  ADE3 06 l.20 */
function pageDeLaBourse(j: Extract<Rubrique<'jet'>['jet'], { tirage: 'bourse' }>, libelle: string): Entite {
  return entite('bourse', libelle, [
    ...(j.faces.length ? [puce('de', formatDice(j.de), j.faces.join(t('crea.vue.separateur')))] : []),
    puceDeStatut('statut', j.statut),
    ligne('formule', t(toBrass(j.fixe) ? 'crea.vue.formuleDeLaBourseEtFixe' : 'crea.vue.formuleDeLaBourse', { formule: formuleDeRevenus(j.statut.tier), fixe: spellMoney(j.fixe) })),
    ...(j.reste ? [puce('reste', t('crea.vue.resteApresLApport'), formatMoney(j.reste))] : []),
  ]);
}

/** Le jeu de l'option `o` quand la table que tire l'étape courante la porte à la même plage du même dé : sa rangée se
 *  pose (`RangeePosable`). */
function auDePose(o: Rubrique<'choix'>['options'][number], rangees: readonly RangeePosable[]): Pick<Bouton, 'jeu' | 'refus'> | null {
  const p = o.genre === 'nom' ? o.plage : undefined;
  const r = p && rangees.find((x) => x.min === p.min && x.max === p.max && memeJsonCanonique(x.de, p.de));
  return r ? { jeu: r.jeu, refus: null } : null;
}

/** La plage `v` au dé `de` de sa table, telle que le tableau imprimé l'écrit (`fourchette`). */
const plage = (de: DeDeTable, v: { min: number; max: number }): string => fourchette(v.min, v.max, facesDuDe(de));

/** La page du jet du signe `j`, nommée `libelle` : ce que vaut le signe gardé tel que le dé l'a tiré (ADE II 18 l.9), s'il vaut des PX ;
 *  la table du d10 de chaque signe qui en porte une, chaque variante à sa plage, la tirée pressée, refusée tant que le
 *  jet n'a pas tiré ce signe, la note du signe qui la porte. */
function pageDuSigneTire(j: Extract<Rubrique<'jet'>['jet'], { tirage: 'signe' }>, libelle: string, cat: Catalogue): Entite {
  return entite('tirage', libelle, [
    ...(j.gain.px ? [ligne('note', t('crea.vue.signeGardeTelQueTire'))] : []),
    ...j.tables.map((tb): Choix => ({
      type: 'choix', id: `variantes/${tb.signe.id}`, ton: 'neutre', libelle: t('crea.vue.varianteAuDe', { die: formatDice(tb.de) }), focus: false, refus: null,
      valeurs: tb.variantes.map((v) => ({ ...bouton(`variantes/${tb.signe.id}/${v.id}`, v.nom, null, humanizeRefus(v.refus, cat), v.tiree), page: entite('variante', v.nom, [puce('plage', formatDice(tb.de), plage(tb.de, v))]) })),
      page: entite(`variantes/${tb.signe.id}`, tb.signe.nom, [ligne('note', t('crea.vue.duSigneSeul', { signe: tb.signe.nom }))]),
    })),
  ]);
}

/** Le libellé de ce que règle un choix que sa page nomme à elle seule. */
const LIBELLE_DE_LA_PAGE: Readonly<Record<Extract<Rubrique<'choix'>['sujet'], { genre: 'page' }>['quoi'], MsgKey>> = {
  famille: 'crea.vue.race',
  lignee: 'crea.vue.lignee',
  variante: 'crea.page.variante',
  tirees: 'crea.vue.tirees',
  classe: 'crea.vue.classe',
  carriere: 'crea.vue.carriere',
  methode: 'crea.vue.methode',
  signe: 'crea.vue.signe',
  talentDeCarriere: 'crea.vue.talentDeCarriere',
  sexe: 'crea.vue.sexe',
  motivation: 'crea.vue.motivation',
  choixYeux: 'crea.vue.choisirYeux',
  choixCheveux: 'crea.vue.choisirCheveux',
  reglerLAge: 'crea.vue.reglerLAge',
  reglerLaTaille: 'crea.vue.reglerLaTaille',
  choixSecondeCouleur: 'crea.vue.secondeCouleurDesYeux',
  entreprise: 'crea.vue.entreprise',
  apport: 'crea.vue.apport',
  creancier: 'crea.vue.creancier',
  competenceDeLAtelier: 'crea.vue.competenceDeLAtelier',
};

/** Le libellé d'un choix : ce qu'il règle (une Caractéristique, le jet écarté, son Augmentation, une Compétence, sa spécialisation,
 *  un Talent, son utilisation, son abandon contre une Compétence, les sorts et leur quota, une branche, un emplacement de dotation,
 *  ce que sa page nomme (`LIBELLE_DE_LA_PAGE`)). */
function libelleDuChoixDeCreation(r: Rubrique<'choix'>, cat: Catalogue): string {
  const s = r.sujet;
  switch (s.genre) {
    case 'page': return t(LIBELLE_DE_LA_PAGE[s.quoi]);
    case 'carac': return charAbr(s.cle, cat);
    case 'jetEcarte': return t('crea.vue.jetEcarte');
    case 'reserves': return t(RESERVES[s.champ].libelle);
    case 'augmentation': return t('crea.vue.augmentation', { carac: charAbr(s.cle, cat) });
    case 'competence': case 'talent': case 'dotation': return s.nom;
    case 'specialite': return t('crea.vue.specialite', { nom: deElide(s.competence.nom) });
    case 'utilisation': return t('crea.vue.utilisation', { nom: s.talent.nom });
    case 'echange': return t('crea.vue.echange');
    case 'sorts': return t(s.prieres ? 'crea.vue.prieresDuTalent' : 'crea.vue.sortsDuTalent', { liste: s.liste, n: s.quota });
    case 'dotationsDuNiveauSuivant': return t('crea.vue.dotationsDuNiveauSuivant', { n: s.quota });
    case 'branche': return t('crea.vue.auChoix');
    case 'option': return s.nom;
    case 'carriereVecue': return t('crea.vue.carriereVecue', { rangee: s.rangee, n: s.n });
  }
}

/** Le dessin de ce que règle un choix : la Caractéristique, la Compétence, la réserve. */
function iconeDuSujet(s: Rubrique<'choix'>['sujet'], cat: Catalogue): string | undefined {
  switch (s.genre) {
    case 'carac': case 'augmentation': return iconeDuRenvoi({ categorie: 'characteristics', id: s.cle }, cat);
    case 'competence': return iconeDuRenvoi({ categorie: 'skills', id: s.id }, cat);
    case 'reserves': return RESERVES[s.champ].icone;
    case 'utilisation': return iconeDuRenvoi({ categorie: 'talents', id: s.talent.id }, cat);
    default: return undefined;
  }
}

type TalentEnVue = Extract<Rubrique<'choix'>['options'][number], { genre: 'talent' }>['talent'];

/** Les faits que le Compendium donne de l'entrée `r`, chacun à son dessin : ceux de sa fiche, partout. */
const faitsDuLivre = (r: Parameters<typeof faitsDuRenvoi>[0], cat: Catalogue): Puce[] => faitsDuRenvoi(r, cat).map((f, k) => fait(`fait/${k}`, f));

/** La page d'id `id` du Talent `v` : son nom nu, sa spécialisation, le jet qui l'a tiré au dé de sa table, la note de sa
 *  page sous son nom, ses faits (`faitsDuLivre`), sa description, un paragraphe par ligne (`texte/<k>`). */
function pageDuTalent(id: string, v: TalentEnVue, cat: Catalogue, jet: { de: Parameters<typeof formatDice>[0]; n: number } | null = null): Entite {
  return entite(id, v.nom, [
    ...(v.precision ? [puce('specialisation', v.precision, null)] : []),
    ...(jet ? [{ ...puce('de', formatDice(jet.de), String(jet.n)), icone: DES }] : []),
    ...(v.note ? [ligne('sous', v.note)] : []),
    ...faitsDuLivre(v.renvoi, cat),
    ...paragraphes(v.texte),
  ]);
}

/** La Caractéristique `cle` en puce d'id `id`, de valeur `valeur` : son abréviation, son nom entier au détail, son dessin, son aperçu. */
const puceDeLaCarac = (id: string, cle: CharKey, valeur: string | null, cat: Catalogue, ton: Puce['ton'] = 'neutre'): Puce => {
  const r = renvoyable('characteristics', cle, CHAR_LABELS[cle], cat);
  return { ...puce(id, charAbr(cle, cat), valeur, CHAR_LABELS[cle], ton), icone: iconeDuRenvoi(r.renvoi, cat), apercu: apercuDuRenvoyable(r, cat) };
};

/** D'où vient un score : ses parts `parts`, dans l'ordre où elles s'ajoutent. */
const calcul = (parts: Puce[]): Entite => entite('calcul', t('crea.vue.calcul'), parts);

/** Le libellé d'une option et sa page : son nom ; ses Atouts, joints par une virgule ; son nombre ; son montant, la part du coût qu'il verse et ce qu'il laisse à emprunter ; un créancier, sa figure à sa page ; un jet des dix 2d10,
 *  la Caractéristique qui le tient à sa page ; un palier de Compétence de race, signé, sa page d'id `palier/<n>` ; une méthode et son gain, son nom
 *  et son gain à sa page ; un Talent, sa page (`pageDuTalent`) ; la couleur unique des yeux. Un nom porte à sa page son
 *  gain et sa plage au dé de sa table. */
function libelleDOption(o: Rubrique<'choix'>['options'][number], cat: Catalogue): Pick<Bouton, 'libelle' | 'page' | 'apercu' | 'icone'> & Partial<Pick<Bouton, 'detail' | 'jauge'>> {
  switch (o.genre) {
    case 'nom': return {
      libelle: o.nom, apercu: apercuDuRenvoyable({ libelle: o.nom, renvoi: o.renvoi }, cat), icone: o.icone ?? iconeDuRenvoi(o.renvoi, cat),
      ...(o.gain || o.plage ? { page: entite('option', o.nom, [...pucesDuGain(o.gain ?? {}), ...(o.plage ? [{ ...puce('plage', formatDice(o.plage.de), plage(o.plage.de, o.plage)), icone: DES }] : [])]) } : {}),
    };
    case 'atouts': return { libelle: o.atouts.map((a) => a.nom).join(', ') };
    case 'nombre': return { libelle: String(o.n) };
    case 'montant': {
      const [verse, cout] = [toBrass(o.montant), toBrass(o.cout)], libelle = formatMoney(o.montant);
      return {
        libelle, jauge: jauge('part', libelle, [verse, cout]),
        detail: verse < cout ? t('crea.vue.emprunt', { reste: formatMoney(fromBrass(cout - verse)), interet: formatMoney(o.interet) }) : t('crea.vue.sansEmprunt'),
      };
    }
    case 'creancier': return { libelle: o.nom, detail: o.qualite, page: entite('creancier', o.nom, [portraitDe(idDeCreatureMontree(o.figure))]) };
    case 'jet': return { libelle: String(o.n), apercu: apercuDuRenvoyable(renvoyable('characteristics', o.tenuPar, CHAR_LABELS[o.tenuPar], cat), cat), page: entite('jet', String(o.n), [puceDeLaCarac('carac', o.tenuPar, null, cat)]) };
    case 'palier': {
      const libelle = o.n ? avecSigne(o.n) : '0';
      return { libelle, page: entite(`palier/${o.n}`, libelle, []) };
    }
    case 'methode': {
      const methode = t(`crea.vue.methode.${o.methode}`, { total: o.points });
      const gain = libelleDuGain(o.gain);
      return { libelle: gain ? t('crea.vue.etSonGain', { nom: methode, gain }) : methode, page: entite('methode', methode, pucesDuGain(o.gain)) };
    }
    case 'talent': return { libelle: o.nom, icone: iconeDuRenvoi(o.talent.renvoi, cat), page: pageDuTalent('talent', o.talent, cat), apercu: apercuDuRenvoyable({ libelle: o.nom, renvoi: o.talent.renvoi }, cat) };
    case 'uneSeuleCouleur': return { libelle: t('crea.vue.uneSeuleCouleurDesYeux') };
  }
}

type FaitsDuProfil = ReturnType<typeof faitsDuProfil>;

/** Un terme des Blessures en mots : le Bonus de sa Caractéristique, par son abréviation, fois son nombre ; son nombre
 *  seul. */
const termeDesBlessures = ({ n, bonus }: FaitsDuProfil['blessures']['termes'][number], cat: Catalogue): string => {
  if (!bonus) return String(n);
  const b = t('crea.vue.bonusDe', { abr: charAbr(bonus, cat) });
  return n > 1 ? t('crea.vue.termeMultiple', { n, terme: b }) : b;
};

/** Les faits du profil `f` en puces : les Blessures et leur formule à la Taille du héros (`fait/blessures`), les
 *  réserves regagnées et celles qui portent leur base (`fait/reserves`), par leurs libellés (`RESERVES`) joints d'une virgule. */
function pucesDuProfil(f: FaitsDuProfil, cat: Catalogue): Puce[] {
  const somme = f.blessures.termes.map((x) => termeDesBlessures(x, cat)).join(t('crea.vue.plus'));
  const reserves = (cle: 'champ' | 'base') => f.reserves.map((r) => t(RESERVES[r[cle]].libelle)).join(', ');
  return [
    puce('fait/blessures', t('ecran.jauge.blessures'), f.blessures.facteur > 1 ? t('crea.vue.sommeParFacteur', { somme, facteur: f.blessures.facteur }) : somme),
    puce('fait/reserves', reserves('champ'), reserves('base')),
  ];
}

type Composition = NonNullable<Extract<Rubrique<'valeur'>['donnee'], { genre: 'carac' }>['composition']>;

/** La page de la Caractéristique `cle` qui se compose de `c` : son nom entier ; son dé ou ses Points, sa valeur ; ce
 *  dont elle se compose ; les bornes de ses Points ; ce qu'il reste à répartir du compteur `compteur` qui la règle ; sa
 *  description `desc`. */
function pageDeLaCarac(cle: CharKey, c: Composition, desc: string | null | undefined, cat: Catalogue, compteur?: Rubrique<'choix'>['compteur']): Entite {
  return entite(`carac/${cle}`, CHAR_LABELS[cle], [
    puceDeLaCarac('valeur', cle, String(c.valeur), cat),
    calcul([
      'de' in c.porte ? fait('de', faitDit('crea.vue.auxDes', String(c.porte.de))) : puce('points', t('crea.vue.enPoints'), String(c.porte.points)),
      { ...puce('espece', c.espece, avecSigne(c.fixe)), icone: 'scenario/village' },
      ...(c.augmentations ? [fait('augmentations', faitDit('ecran.progression.augmentations', avecSigne(c.augmentations)))] : []),
    ]),
    ...('points' in c.porte ? [ligne('bornes', t('crea.vue.bornesDesPoints', { ...c.porte.bornes }))] : []),
    ...(compteur ? [jauge('reste', t('crea.vue.aRepartir'), [compteur.reste, compteur.quota])] : []),
    ...(desc ? [ligne('texte', desc)] : []),
  ]);
}

/** La page d'une colonne du profil qui ne se compose pas (le Mouvement, les Blessures) : son nom entier `nom`, d'où elle
 *  vient (`origine`), sa valeur `valeur` d'abréviation `abrege`, sa description `desc`, les faits du profil `faits`. */
const pageDeLaColonne = (id: string, nom: string, origine: string, abrege: string, valeur: string | null, desc: string | null, faits: () => Puce[]): Entite =>
  entite(id, nom, [ligne('sous', origine), puce('valeur', abrege, valeur), ...(desc ? [ligne('texte', desc)] : []), ...faits()]);

/** La note de ce qu'un compteur règle : le niveau de carrière d'une Augmentation, la part de l'espèce en Destin et
 *  Résilience ; aucune sinon. */
function noteDuCompteur(s: Rubrique<'choix'>['sujet']): string | null {
  switch (s?.genre) {
    case 'augmentation': return s.niveau;
    case 'reserves': return s.espece && t('crea.vue.reservesDEspece', { espece: s.espece.nom, destin: s.espece.destin, resilience: s.espece.resilience });
    default: return null;
  }
}

/** La page d'un compteur qui n'est pas une Caractéristique (une Augmentation, Destin, Résilience, les sorts
 *  au choix) : ce qu'il règle (la Caractéristique entière et son abréviation, sinon son libellé), la valeur qu'il fait
 *  quand il en publie une, ce qu'il reste à répartir, sa note (`noteDuCompteur`). */
function pageDuCompteur(r: Rubrique<'choix'>, libelle: string, cat: Catalogue): Entite | undefined {
  const c = r.compteur;
  if (!c || r.sujet.genre === 'carac') return undefined;
  const augmentee = r.sujet.genre === 'augmentation' ? r.sujet.cle : null;
  const note = noteDuCompteur(r.sujet);
  return entite(r.id, augmentee ? CHAR_LABELS[augmentee] : libelle, [
    ...(augmentee ? [puceDeLaCarac('carac', augmentee, null, cat)] : []),
    ...(c.valeur === null ? [] : [puce('valeur', libelle, String(c.valeur))]),
    jauge('reste', t('crea.vue.aRepartir'), [c.reste, c.quota]),
    ...(note ? [ligne('note', note)] : []),
  ]);
}

type CompetenceEnVue = Extract<NonNullable<Rubrique<'choix'>['sujet']>, { genre: 'competence' }>['competence'];

/** La page d'une Compétence `c` que règle le choix `r` : son nom nu, la Caractéristique qui la teste (son abréviation et
 *  sa valeur), sa spécialisation, son Test, ses points d'espèce, la note de sa page ; chaque palier de l'espèce, ce qui
 *  en est pris sur son quota (`palier/<n>`) ; pour un compteur, ce qu'il reste à répartir, ce dont le Test se compose (`sous` :
 *  la Caractéristique entière, sa valeur, les Augmentations pressées), le plafond (la dernière option) et le palier de
 *  l'espèce qui reste hors du barème ; ses spécialisations, la retenue pressée ; sa description, un paragraphe par
 *  ligne (`texte/<k>`). */
function pageDeLaCompetence(r: Rubrique<'choix'>, c: CompetenceEnVue, cat: Catalogue): Entite {
  const n = (o: Rubrique<'choix'>['options'][number] | undefined) => (o?.genre === 'nombre' ? o.n : 0);
  const plafond = n(r.options[r.options.length - 1]);
  const k = r.compteur;
  return entite(r.id, c.nom, [
    ...(c.precision ? [puce('specialisation', c.precision, null)] : []),
    puce('valeur', t('jet.test'), String(c.test)),
    ...(c.note ? [ligne('sous', c.note)] : []),
    calcul([
      puceDeLaCarac('carac', c.carac, String(c.base), cat),
      ...(c.espece ? [fait('espece', faitDit('crea.vue.augmentationsDeRace', avecSigne(c.espece)))] : []),
      ...(c.test - c.base > c.espece ? [fait('augmentations', faitDit('ecran.progression.augmentations', avecSigne(c.test - c.base - c.espece)))] : []),
    ]),
    ...c.paliers.map((p) => jauge(`palier/${p.n}`, avecSigne(p.n), [p.pris, p.quota])),
    ...(k
      ? [jauge('reste', t('crea.vue.aRepartir'), [k.reste, k.quota]),
          fait('plafond', faitDit('crea.vue.plafondParCompetence', avecSigne(plafond)))]
      : []),
    ...(c.specialisations.length
      ? [{ type: 'choix', id: 'specialisations', ton: 'neutre', libelle: t('crea.vue.specialite', { nom: deElide(c.nom) }), focus: false, refus: null,
          valeurs: c.specialisations.map((x, i) => bouton(`specialisations/${i}`, x.nom, null, null, x.retenue)) } satisfies Choix]
      : []),
    ...paragraphes(r.desc),
  ]);
}

/** La page d'un choix : celle de la Caractéristique qu'il règle, quand elle se compose, celle de la Compétence, ou celle
 *  de son compteur. */
function pageDuChoix(r: Rubrique<'choix'>, libelle: string, cat: Catalogue): Entite | undefined {
  if (r.sujet.genre === 'carac' && r.sujet.composition) return pageDeLaCarac(r.sujet.cle, r.sujet.composition, r.desc, cat, r.compteur);
  if (r.sujet.genre === 'competence') return pageDeLaCompetence(r, r.sujet.competence, cat);
  if (r.sujet.genre === 'utilisation') return pageDeLEntreeDuLivre(r.id, renvoyable('talents', r.sujet.talent.id, r.sujet.talent.nom, cat), iconeDuSujet(r.sujet, cat), cat);
  return pageDuCompteur(r, libelle, cat);
}

/** La page du signe astral `v` : sa constellation, son ciel (`cielDuSigne`), ses faits (`faitsDuLivre`), ses attributs de départ (au ton d'alerte, un malus), sa description `desc`. ADE II 18 l.9-36 */
function pageDuSigne(v: Extract<Rubrique<'valeur'>['donnee'], { genre: 'signe' }>, desc: string | null, cat: Catalogue): Entite {
  return entite('signe', v.nom, [
    ...(v.constellation ? [ligne('sous', v.constellation)] : []),
    { type: 'paysage', id: 'ciel', paysage: cielDuSigne(v.id, cat) },
    ...faitsDuLivre(v.renvoi, cat),
    ...v.attributs.map((a) => puceDeLaCarac(`attribut/${a.cle}`, a.cle, avecSigne(a.mod), cat, a.mod < 0 ? 'alerte' : 'neutre')),
    ...(desc ? [ligne('texte', desc)] : []),
  ]);
}

type ValeurDe<G extends Rubrique<'valeur'>['donnee']['genre']> = Extract<Rubrique<'valeur'>['donnee'], { genre: G }>;
type Caracteristiques = ValeurDe<'espece'>['espece']['caracteristiques'];

type Variation = Caracteristiques[number]['variation'];

/** La variation d'une Caractéristique d'espèce entière : ses d10 (`formatDice`) et sa part fixe ; sans dé, sa part fixe. */
const variationEnMots = ({ des, fixe }: Variation): string => {
  const de = formatDice({ n: des, sides: 10 });
  return !des ? String(fixe) : fixe ? t('crea.vue.desEtFixe', { de, fixe: avecSigne(fixe, (a) => ` ${a}`) }) : de;
};

/** Les Caractéristiques d'une espèce, chacune à sa part fixe sous un titre qui dit les dés qu'elles partagent ; sans dés
 *  partagés, chacune à sa variation entière. LDB 06 l.21 */
function caracteristiquesDeLEspece(cs: Caracteristiques, cat: Catalogue): Entite {
  const { des } = cs[0].variation, partages = des > 0 && cs.every((c) => c.variation.des === des);
  return entite('profil', partages ? t('crea.vue.caracteristiquesAvantLesDes', { de: formatDice({ n: des, sides: 10 }) }) : t('codex.fiche.caracteristiques'),
    cs.map((c) => puceDeLaCarac(c.cle, c.cle, partages ? String(c.variation.fixe) : variationEnMots(c.variation), cat)));
}

/** Des choses en puces d'une entité `id` nommée `nom`, chacune `<prefixe>/<k>` à l'aperçu de son entrée ; celles parmi lesquelles une se choisit, en entité ; celle que tire le dé, à son dessin. */
const nomsEnEntite = (id: string, nom: string, prefixe: string, choses: readonly ChoseEnVue[], cat: Catalogue): Entite =>
  entite(id, nom, choses.map((x, k) => (x.parmi ? nomsEnEntite(`${prefixe}/${k}`, x.libelle, `${prefixe}/${k}`, x.parmi, cat)
    : { ...puce(`${prefixe}/${k}`, x.libelle, null), icone: x.renvoi ? iconeDuRenvoi(x.renvoi, cat) : DES, apercu: apercuDuRenvoyable(x, cat) })));

/** La page de l'espèce choisie `v` : le nombre de ses Compétences de race, son Mouvement, ses Points supplémentaires,
 *  son Destin et sa Résilience, ses Caractéristiques (`caracteristiquesDeLEspece`), ses Talents de race, sa description
 *  `desc`. LDB 06 l.21, l.110-142, l.168 */
function pageDeLEspece(id: string, v: ValeurDe<'espece'>, desc: string | null, cat: Catalogue): Entite {
  const e = v.espece;
  /** Une réserve, ou le Mouvement, à son dessin et à son aperçu. */
  const reserve = (x: string, nom: string, valeur: number): Puce => {
    const r = renvoyable('characteristics', x, nom, cat);
    return { ...puce(`fait/${x}`, nom, String(valeur)), icone: iconeDuRenvoi(r.renvoi, cat), apercu: apercuDuRenvoyable(r, cat) };
  };
  return entite(id, v.nom, [
    ligne('sous', enTete(t('crea.vue.competencesDeRace', { n: compteEnLettres(e.competences, 'f'), compte: e.competences }))),
    reserve('mouvement', t('codex.fiche.mouvement'), e.mouvement),
    ...(e.reserves ? [
      { ...puce('fait/supplementaires', t('codex.fiche.pointsSupplementaires'), String(e.reserves.supplementaires)), icone: 'ressource/experience' },
      reserve('destin', t('codex.fiche.destin'), e.reserves.destin),
      reserve('resilience', t('codex.fiche.resilience'), e.reserves.resilience),
    ] : []),
    caracteristiquesDeLEspece(e.caracteristiques, cat),
    nomsEnEntite('talents', t('codex.fiche.talents'), 'talent', e.talents, cat),
    ...paragraphes(desc),
  ]);
}

/** La page d'id `id` de l'entrée que désigne `r`, à son dessin `icone` : sa nature, ses faits, son texte. */
function pageDeLEntreeDuLivre(id: string, r: Renvoyable, icone: string | undefined, cat: Catalogue): Entite {
  const apercu = apercuDuRenvoyable(r, cat);
  return entite(id, r.libelle, [
    ...(icone ? [iconeDe(icone)] : []), ...(apercu?.nature ? [ligne('sous', apercu.nature)] : []),
    ...faitsDuLivre(r.renvoi, cat), ...paragraphes(termeDuCodex(r.renvoi, cat)?.texte),
  ]);
}

/** L'objet `o` en puce, le `k`-ième des siens : son dessin, son nombre à sa valeur, son aperçu ; à sa page, ce qu'en dit son entrée. */
function objetEnPuce(o: Renvoyable & { icone: string; nombre?: number }, k: number, cat: Catalogue): Puce {
  return {
    ...puce(`objet/${k}`, o.libelle, (o.nombre ?? 1) > 1 ? t('ecran.fiche.nombre', { nombre: o.nombre! }) : null), icone: o.icone, apercu: apercuDuRenvoyable(o, cat), page: pageDeLEntreeDuLivre(`objet/${k}`, o, o.icone, cat),
  };
}

/** La page de la carrière choisie `v` : sa classe et son Niveau 1, ses faits (`faitsDuLivre`), ses dotations, ses Augmentations, ses
 *  Compétences et ses Talents de carrière, sa description `desc`. LDB 05 l.204-212, LDB 06 l.143, l.219, l.236 */
function pageDeLaCarriere(id: string, v: ValeurDe<'carriere'>, desc: string | null, cat: Catalogue): Entite {
  const c = v.carriere;
  return entite(id, v.nom, [
    ligne('sous', [c.classe, c.niveau].filter((x) => x !== null).join(t('crea.vue.separateur'))),
    ...faitsDuLivre(v.renvoi, cat),
    entite('dotation', t('crea.vue.dotation'), c.dotations.map((o, k) => objetEnPuce(o, k, cat))),
    nomsEnEntite('profil', t('ecran.progression.augmentations'), 'augmentation', c.augmentations.map((k) => renvoyable('characteristics', k, CHAR_LABELS[k], cat)), cat),
    nomsEnEntite('competences', t('codex.fiche.competences'), 'competence', c.competences, cat),
    nomsEnEntite('talents', t('codex.fiche.talents'), 'talent', c.talents, cat),
    ...paragraphes(desc),
  ]);
}

/** La page de la classe de carrières `id` : son décor et son propos ; aucune quand sa donnée ne la présente pas. LDB 05 */
function pageDeLaClasse(id: string | null, cat: Catalogue): Entite | undefined {
  const classe = entreeDe('classes', id, cat), p = classe?.presentation;
  return p && entite(classe.id, classe.label, [{ type: 'paysage', id: 'gravure', paysage: [p.gravure] }, ligne('propos', p.propos)]);
}

/** La page de ce qu'une option présente (`vue`), comme elle se lira une fois choisie. */
function pageDeLEntree(id: string, { donnee: v, desc }: NonNullable<Extract<Rubrique<'choix'>['options'][number], { genre: 'nom' }>['vue']>, cat: Catalogue): Entite {
  return v.genre === 'signe' ? pageDuSigne(v, desc, cat) : v.genre === 'espece' ? pageDeLEspece(id, v, desc, cat) : pageDeLaCarriere(id, v, desc, cat);
}

/** La page de la variante choisie `v` : le Trait facultatif de son espèce, sa description `desc`. LDB 76 l.45 */
const pageDeLaVariante = (id: string, v: ValeurDe<'variante'>, desc: string | null): Entite =>
  entite(id, v.nom, [ligne('sous', t('crea.vue.traitFacultatif', { espece: v.espece })), ...paragraphes(desc)]);

/** La page de l'option de création `v` : ses rangées et leur âge, la choisie à sa note, sa mutation, sa description `desc`,
 *  puis celle de ce que donne la choisie.
 *  HEPG 19 l.13-27 ; HEPG 20 l.19-26 */
const pageDeLOption = (id: string, v: ValeurDe<'option'>, desc: string | null): Entite =>
  entite(id, v.nom, [
    ...(v.rangees.some((x) => x.choisie) ? [ligne('sous', v.rangees.filter((x) => x.choisie).map((x) => x.nom).join(t('crea.vue.separateur')))] : []),
    ...v.rangees.flatMap((x, k) => (x.age ? [puce(`rangee/${k}`, x.nom, t('codex.fiche.ans', { v: fourchette(x.age.min, x.age.max) }))] : [])),
    ...(v.mutation ? [puce('mutation', t('crea.vue.mutation'), v.mutation)] : []),
    ...paragraphes([desc, ...v.rangees.filter((x) => x.choisie).map((x) => x.desc)].filter(Boolean).join('\n\n')),
  ]);

/** Ce qui nomme chaque trait de la personne. */
const LIBELLE_DU_TRAIT = { motivation: 'crea.vue.motivation', destinee: 'crea.vue.destinee', age: 'crea.vue.age', taille: 'crea.vue.taille', yeux: 'crea.vue.yeux', cheveux: 'crea.vue.cheveux' } as const satisfies Record<string, MsgKey>;

/** Une valeur en puce sous le catalogue `cat` : son libellé, sa valeur, son détail (la Caractéristique en toutes
 *  lettres), l'aperçu de l'entrée qu'elle nomme (`apercuDuTerme`). Une
 *  part du gain d'une page se dit par sa part (`partDuGain`), le total de la présentation un nombre, les premiers tirages
 *  gardés leur Destin, une langue courante ses points, un astre du thème son signe ; une entité, un Talent ou le nom du
 *  héros (`nom`) se nomment au libellé, l'espèce, la carrière et la variante choisies aussi, leur page en vue
 *  (`pageDeLEspece`, `pageDeLaCarriere`, `pageDeLaVariante`) ; un trait du physique tiré porte à sa page le dé de sa table et ses jets (`de`).
 *  LDB 06 l.385-452 */
function puceDeValeur(r: Rubrique<'valeur'>, faits: () => Puce[], cat: Catalogue): Puce {
  const v = r.donnee;
  const [libelle, valeur, detail] = ((): [string, string | null, string | null] => {
    switch (v.genre) {
      case 'gain': return [t(LIBELLE_DE_LA_PART[v.part]), partDuGain(v.part, v.n), null];
      case 'pxTotal': return [t('crea.vue.px'), String(v.px), null];
      case 'ohFickleFate': return [t('crea.vue.ohFickleFate'), t('crea.vue.gainDeDestin', { n: v.destin }), null];
      case 'langue': return [v.nom, t('crea.vue.langueCourante', { n: v.points }), null];
      case 'carac': return [charAbr(v.cle, cat), v.valeur === null ? null : String(v.valeur), CHAR_LABELS[v.cle]];
      case 'mouvement': return [t('ecran.statbloc.m'), String(v.n), t('ecran.jauge.mouvement')];
      case 'blessures': return [t('ecran.statbloc.b'), v.n === null ? null : String(v.n), t('ecran.jauge.blessures')];
      case 'entite': case 'signe': case 'espece': case 'carriere': case 'variante': return [v.nom, null, null];
      case 'option': return [v.nom, v.jet && t('crea.vue.jetEtSeuil', { jet: v.jet.n, seuil: v.jet.seuil }), null];
      case 'astre': return [v.astre, v.signe, null];
      case 'talent': return [v.nom, v.etat && t(`crea.vue.${v.etat}`), null];
      case 'nom': return [v.nom, null, null];
      case 'motivation': return [t(LIBELLE_DU_TRAIT.motivation), v.nom, null];
      case 'destinee': return [t(LIBELLE_DU_TRAIT.destinee), v.texte, null];
      case 'bagage': return [t('crea.vue.bagage'), null, null];
      case 'age': return [t(LIBELLE_DU_TRAIT.age), t('codex.fiche.ans', { v: v.ans }), null];
      case 'taille': return [t(LIBELLE_DU_TRAIT.taille), t('crea.vue.centimetres', { n: v.cm }), null];
      case 'yeux': return [t(LIBELLE_DU_TRAIT.yeux), v.couleurs.length ? listeEt(v.couleurs.map((c) => c.nom)) : null, null];
      case 'cheveux': return [t(LIBELLE_DU_TRAIT.cheveux), v.couleur?.nom ?? null, null];
    }
  })();
  const jet = v.genre === 'age' || v.genre === 'taille' || v.genre === 'yeux' || v.genre === 'cheveux' ? v.jet : null;
  const page = v.genre === 'signe' || v.genre === 'espece' || v.genre === 'carriere' ? pageDeLEntree(r.id, { donnee: v, desc: r.desc }, cat)
    : v.genre === 'variante' ? pageDeLaVariante(r.id, v, r.desc)
    : v.genre === 'option' ? pageDeLOption(r.id, v, r.desc)
    : jet ? entite(r.id, libelle, [puce('de', formatDice(jet.de), jet.n.join(t('crea.vue.separateur')))])
    : v.genre === 'talent' ? pageDuTalent(r.id, v.talent, cat, v.jet)
    : v.genre === 'bagage' ? entite('bagage', libelle, v.objets.map((o, k) => objetEnPuce(o, k, cat)))
    : v.genre === 'carac' && v.composition ? pageDeLaCarac(v.cle, v.composition, r.desc, cat)
    : v.genre === 'mouvement' ? pageDeLaColonne(r.id, detail!, v.espece, libelle, valeur, r.desc, () => [])
      : v.genre === 'blessures' ? pageDeLaColonne(r.id, detail!, t('crea.vue.calcule'), libelle, valeur, r.desc, faits) : undefined;
  const renvoi = v.genre === 'talent' ? v.talent.renvoi : 'renvoi' in v ? v.renvoi : null;
  const apercu = v.genre === 'carac' ? apercuDuRenvoyable(renvoyable('characteristics', v.cle, CHAR_LABELS[v.cle], cat), cat)
    : v.genre === 'mouvement' ? apercuDuRenvoyable(renvoyable('characteristics', 'mouvement', detail!, cat), cat)
      : v.genre === 'blessures' ? apercuDuRenvoyable(renvoyable('characteristics', 'blessure', detail!, cat), cat) : apercuDuRenvoyable({ libelle, renvoi }, cat);
  const colonne = v.genre === 'carac' ? v.cle : v.genre === 'mouvement' ? 'mouvement' : v.genre === 'blessures' ? 'blessure' : null;
  return { type: 'puce', id: r.id, ton: 'neutre', libelle, valeur, detail, jeu: null, apercu, icone: iconeDuRenvoi(colonne ? { categorie: 'characteristics', id: colonne } : renvoi, cat) ?? dessinDuFait(v.genre in LIBELLE_DU_TRAIT ? LIBELLE_DU_TRAIT[v.genre as keyof typeof LIBELLE_DU_TRAIT] : undefined), ...(page ? { page } : {}) };
}

/** Ce qu'une page a retenu, en mots : l'entité choisie, aucune variante, la méthode des Caractéristiques, les
 *  Compétences augmentées, les Talents acquis, les possessions et la bourse tirée, chaque compte en lettres en tête
 *  (`compteEnLettres`, `enTete`), le nom. */
function retenuEnMots(r: NonNullable<ReturnType<typeof acquisDuBrouillon>[number]['retenu']>): string {
  switch (r.genre) {
    case 'entite': return r.nom;
    case 'aucuneVariante': return t('crea.vue.aucuneVariante');
    case 'methode': return t(`crea.vue.methode.${r.methode}`, { total: r.points });
    case 'augmentees': return enTete(t('crea.vue.augmentees', { n: compteEnLettres(r.n, 'f'), compte: r.n }));
    case 'talents': return enTete(t('crea.vue.talentsAcquis', { n: compteEnLettres(r.n) }));
    case 'possessions': {
      const n = compteEnLettres(r.n, 'f');
      return enTete(r.bourse ? t('crea.vue.possessionsEtBourse', { n, bourse: formatMoney(r.bourse) }) : n);
    }
    case 'nom': return r.nom;
  }
}

/** Le profil du héros que crée le brouillon `d`, sa carrière choisie (`apercuDuHeros`, `ficheDuCombattant`) : ses
 *  Blessures en jauge, ses réserves de Points (`reservesDuPorteur`), son profil (`profilDeLaFiche`), ses Compétences par
 *  nom, chacune la valeur de son Test, qui ouvre son nom nu et sa spécialisation (`nomDeLaCompetence`), ses Talents
 *  (`talentsDeLaFiche`) ; rien avant sa carrière. */
function profilDuHeros(d: Parameters<typeof acquisDuBrouillon>[0], cat: Catalogue): Element[] {
  const f = d.careerId ? ficheDuCombattant(apercuDuHeros(d, cat), () => undefined, cat) : null;
  if (!f) return [];
  return [
    jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
    ...reservesDuPorteur(f.reserves, 'fiche'),
    ...profilDeLaFiche(f, cat),
    ...[...f.competences].sort((a, b) => parLibelle(a.libelle, b.libelle)).map((c, i) => {
      const { nom, precision } = nomDeLaCompetence(c, cat);
      return { ...puce(`competence/${i}`, c.libelle, String(c.valeur)), icone: iconeDuRenvoi(c.renvoi, cat), page: entite(c.id, nom, precision ? [puce('specialisation', precision, null)] : []) };
    }),
    ...talentsDeLaFiche(f, cat),
  ];
}

/** Le décor du brouillon `d` : celui de sa carrière, sinon de son espèce. */
function decorDuBrouillon({ careerId, speciesId }: Parameters<typeof acquisDuBrouillon>[0], cat: Catalogue): Element[] {
  const p = (careerId && presentationDeLEntree({ collection: 'careers', id: careerId }, cat)) || (speciesId && presentationDeLEntree({ collection: 'species', id: speciesId }, cat));
  return p ? [{ type: 'paysage', id: 'gravure', paysage: [p.gravure] }] : [];
}

/** Ce qui montre ce qu'une page a retenu : qui naît de l'espèce, le héros dans sa carrière, le ciel du signe ; rien des autres. */
function imageDeLAcquis({ page, retenu }: ReturnType<typeof acquisDuBrouillon>[number], cat: Catalogue): Element[] {
  if (retenu?.genre !== 'entite') return [];
  const metier = page === 'species' ? presentationDeLEntree({ collection: 'species', id: retenu.id }, cat)?.carriere : undefined;
  return metier ? [{ ...portraitDe(idNeDeLEspece(retenu.id, metier.id)), id: 'incarne' }] : page === 'career' ? [{ ...portraitDe(ID_D_APERCU), id: 'incarne' }]
    : page === 'star' ? [{ type: 'paysage', id: 'ciel', paysage: cielDuSigne(retenu.id, cat) }] : [];
}

/** Le héros que le brouillon `d` crée, à l'id de son aperçu (`ID_D_APERCU`, que `combattantDeLEcran` résout), ouvert à la page `page` : son nom (`sansNom` tant qu'il n'en a pas), ses PX
 *  de création (`px`, `etatCivilDuBrouillon`), aucuns pour un PNJ, ce que
 *  chaque page jusqu'à elle a acquis (`acquisDuBrouillon`), en entité `acquis/<page>` nommée de sa page : ce qu'elle a
 *  retenu (`valeur`), son gain (`gain/<part>`) ; son état civil (`etatCivilDuBrouillon`) : son espèce, sa carrière (`metier`), le Niveau qu'il
 *  y tient et sa classe, son signe, son Statut une fois sa carrière choisie et sa bourse une fois tombée, son physique ; son profil
 *  (`profilDuHeros`). */
function herosEnCreation(d: Parameters<typeof acquisDuBrouillon>[0], page: PageDeCreation, sansNom: string, cat: Catalogue): Entite {
  const civil = etatCivilDuBrouillon(d, cat);
  return entite(ID_D_APERCU, d.label || sansNom, [
    ...decorDuBrouillon(d, cat),
    ...(civil.px === null ? [] : [puce('px', t('crea.vue.px'), String(civil.px))]),
    ...acquisDuBrouillon(d, page, cat).map((a) => entite(`acquis/${a.page}`, t(`crea.page.${a.page}`), [
      ...(a.retenu ? [puce('valeur', retenuEnMots(a.retenu), null)] : []),
      ...pucesDuGain(a.gain),
      ...imageDeLAcquis(a, cat),
    ])),
    ...(civil.espece ? [puce('espece', t('crea.page.species'), civil.espece)] : []),
    ...(civil.carriere ? [puce('metier', t('crea.page.career'), careerLabelFor({ career: d.careerId, appearance: d.apparence }, cat)), puce('carriere', t('crea.vue.niveau'), civil.carriere)] : []),
    ...(civil.classe ? [puce('classe', t('crea.vue.classe'), civil.classe)] : []),
    ...(civil.signe ? [fait('signe', faitDit('crea.page.star', civil.signe))] : []),
    ...(civil.carriere ? [{ ...puceDeStatut('statut', civil.statut), icone: dessinDuFait('codex.fiche.statut') }] : []),
    ...(civil.carriere && civil.bourse ? [{ ...puceDeBourse(civil.bourse), icone: dessinDuFait('ecran.bourse') }] : []),
    ...civil.physique.map((r) => puceDeValeur(r, () => [], cat)),
    ...profilDuHeros(d, cat),
  ]);
}

/** Une rubrique de la page en élément : un geste en bouton, un jet tombé, un choix en rangée ou en liste (chaque option
 *  un bouton, la choisie pressée, l'aperçu de l'entrée qu'elle nomme ; l'aperçu de la Compétence qu'il règle), une valeur en puce, sous le catalogue `cat` ; la
 *  page d'une colonne du profil porte les faits du profil `faits`. */
function element(r: RubriqueDeCreation, faits: () => Puce[], cat: Catalogue, rangees: readonly RangeePosable[]): Element {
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
    case 'geste': {
      const d = r.donnees;
      const page = d?.genre === 'tirage' || d?.genre === 'gain' ? pageDuGesteAGain(r, d) : undefined;
      return { ...bouton(r.id, libelleDuGeste(r), r.geste, humanizeRefus(r.refus, cat), r.presse), focus: DES_REQUIS.has(r.geste.geste), ...(SANS_DE.has(r.geste.geste) || d?.genre === 'gain' ? {} : { icone: DES }), ...(page ? { page } : {}) };
    }
    case 'jet': return jetTombe(r, cat);
    case 'choix': {
      const libelle = libelleDuChoixDeCreation(r, cat);
      const page = pageDuChoix(r, libelle, cat), icone = iconeDuSujet(r.sujet, cat);
      const apercu = r.sujet.genre === 'competence' ? apercuDuRenvoyable(renvoyable('skills', r.sujet.id, r.sujet.nom, cat), cat) : undefined;
      return {
        type: r.options.length > RANGEE_AU_PLUS ? 'liste' : 'choix', id: r.id, ton: 'neutre', libelle, focus: false, refus: null, ...(r.options.every((o) => o.genre === 'montant') ? { echelle: true } : {}),
        valeurs: enRang(r.options, cat).map((o, i) => ({ ...bouton(`${r.id}/${i}`, '', o.geste, humanizeRefus(o.refus, cat), o.choisie), ...libelleDOption(o, cat), ...(o.genre === 'nombre' && o.n && (r.sujet.genre === 'competence' || r.sujet.genre === 'augmentation') ? { libelle: avecSigne(o.n) } : {}), ...auDePose(o, rangees), ...(r.sujet.genre === 'page' && r.sujet.quoi === 'classe' ? { page: pageDeLaClasse(o.geste.args[0] as string | null, cat) } : {}), ...('sort' in o && o.sort ? { presentation: presentationDuSort(o.sort, cat) } : {}), ...(o.presentee ? { presentation: 'vue' in o && o.vue ? presentationDeLaPage(o.presentee, { ...pageDeLEntree(r.id, o.vue, cat), nom: o.nom }, cat) : presentationDuChoix(o.presentee, cat) } : {}) })),
        ...(icone ? { icone } : {}),
        ...(page ? { page } : {}),
        ...(apercu ? { apercu } : {}),
      } satisfies Choix;
    }
    case 'valeur': return puceDeValeur(r, faits, cat);
  }
}

/**
 * Les zones de la création : le bouton qui l'ouvre, la reprend ou l'abandonne, puis la création ouverte
 * (`rubriquesDeLaPage`, surface du noyau).
 */
export interface ZonesDeLaCreation {
  /**
   * « Nouveau héros », « Nouveau PNJ » quand le brouillon en cours en crée un, qui ouvre la création, ou reprend celle
   * que le siège a en cours, refusé quand une autre est en cours ou que le groupe n'accueille aucun héros nouveau
   * (`refusDOuvrirLaCreation`), pressé quand elle est montrée, qu'il abandonne.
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
   * dernière page l'engagement, « Garder » hors du groupe, refusé avec la raison de l'engagement.
   */
  'creation.gestes': Bouton[];
  /** La création montrée est hors du groupe (`EntreeDeLEngagement`) : zone vide, présente dans ce seul cas. */
  'creation.horsGroupe'?: Ligne[];
}

/** La rubrique `r` au récit que la campagne donne à sa prédiction (`recitDeLaRangee`). */
const selonLeRecit = (r: RubriqueDeCreation, etat: Parameters<typeof recitDeLaRangee>[0]): RubriqueDeCreation =>
  (r.genre === 'valeur' && r.donnee.genre === 'destinee' ? { ...r, donnee: { ...r.donnee, texte: recitDeLaRangee(etat, r.donnee.rangee) ?? r.donnee.texte } } : r);

/** Les zones de la page ouverte `c` de la création en cours du siège dans la partie `etat` (`creationDuSiege`) : le bouton
 *  qui l'ouvre ou la reprend, refusé quand une autre est en cours ou que le groupe n'accueille aucun héros nouveau
 *  (`refusDOuvrirLaCreation`), ou qui l'abandonne, pressé ; puis sa page, la première quand `c.page` n'est pas l'une des
 *  pages du brouillon (aucune choisie, ou la création arrivée d'un hôte après son ouverture), son titre et son rang, ses
 *  rubriques, ses gestes : la précédente, la suivante, refusée par `refusDeLaPage`, et à la dernière l'engagement par
 *  l'entrée de la création, refusé par `refusDEngagement`, en focus ; `rangees`, celles que le dé en main laisse poser,
 *  chacune jouée à son option (`auDePose`). Sans page ou sans création du siège, ses zones sont vides. */
export function zonesDeLaCreation(etat: Parameters<typeof recitDeLaRangee>[0] & Parameters<typeof refusDEngagement>[0] & Parameters<typeof creationDuSiege>[0], c: CreationOuverte | null, rangees: readonly RangeePosable[] = []): ZonesDeLaCreation {
  const enCours = creationDuSiege(etat);
  const montree = enCours && c;
  const refusDOuvrir = enCours ? null : refusDOuvrirLaCreation(etat, {});
  const creer = bouton('creation', t(enCours?.brouillon.pnj ? 'ecran.creation.creerPnj' : 'ecran.creation.creer'), montree ? null : { geste: 'ouvrir', args: [] }, montree ? null : humanizeRefus(refusDOuvrir, catalogueDu(etat)), !!montree);
  if (!montree) return { 'groupe.gestes': [creer], 'creation.titre': [], 'creation.corps': [], 'creation.gestes': [] };
  const cat = catalogueDu(etat);
  const { brouillon, entree } = enCours;
  const pages = pagesDeCreation(brouillon, cat);
  const rang = Math.max(0, c.page === null ? -1 : pages.indexOf(c.page));
  const page = pages[rang];
  const precedente = pages[rang - 1];
  const suivante = pages[rang + 1];
  const refus = suivante ? refusDeLaPage(brouillon, page, cat) : refusDEngagement(etat, brouillon, entree);
  const atteignables = pagesAtteignables(brouillon, cat);
  const bloquante = atteignables[atteignables.length - 1];
  let profil: Puce[] | undefined;
  const faits = () => (profil ??= pucesDuProfil(faitsDuProfil(brouillon, cat), cat));
  const etapes = pages.map((p) => bouton(p, t(`crea.page.${p}`), { geste: 'page', args: [p] }, humanizeRefus(atteignables.includes(p) ? null : refusDeLaPage(brouillon, bloquante, cat), cat), p === page));
  return {
    'groupe.gestes': [{ ...creer, page: herosEnCreation(brouillon, page, creer.libelle, cat) }],
    'creation.titre': [{ ...ligne('page', t('ecran.creation.page', { page: t(`crea.page.${page}`), rang: rang + 1, total: pages.length })), etapes }],
    'creation.corps': rubriquesDeLaPage(brouillon, page, undefined, cat).map((r) => element(selonLeRecit(r, etat), faits, cat, rangees)),
    'creation.gestes': [
      ...(precedente ? [bouton('precedente', t('ecran.creation.precedent'), { geste: 'page', args: [precedente] })] : []),
      suivante
        ? bouton('suivante', t('ecran.creation.suivant'), { geste: 'page', args: [suivante] }, humanizeRefus(refus, cat), false, refus === null)
        : bouton('engager', t('horsGroupe' in entree ? 'ecran.creation.garder' : 'ecran.creation.engager'), { geste: 'engager', args: [] }, humanizeRefus(refus, cat), false, refus === null),
    ],
    ...('horsGroupe' in entree ? { 'creation.horsGroupe': [] } : {}),
  };
}
