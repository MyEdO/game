/** Les pages de la fiche : sections, foi, possessions, contacts et parcours. */
import {
  paDeLaFiche,
  ambitionsDuPorteur,
  argentEnMots,
  butinDuSac,
  carriereSousLEdition,
  cleDuContact,
  contactPresent,
  MINUTES_PER_DAY,
  nomDuLieu,
  type Contact,
  catalogueDu,
  COUCHES_D_ARMURE,
  damageString,
  emplacementDArmure,
  emplacementDeCape,
  enTeteDuPorteur,
  estEquipee,
  favorRequiredActivities,
  formatMoney,
  fromBrass,
  gestesDeLObjet,
  itemLabel,
  jourImperial,
  LOCALISATIONS_DE_COUP,
  locationLabel,
  membreParId,
  metierDeLaPersonne,
  modeleDe,
  nomDeLaPanoplie,
  noteDesConditionnels,
  placeDuHeros,
  planEnVue,
  porteurDeLaFiche,
  renvoyable,
  iconeDeLObjet,
  renvoyableDeLObjet,
  possessionsEnVue,
  dessinDuProdige,
  dessinDuSort,
  porteurParId,
  presenteeDeLaRef,
  sortPresente,
  rangeSpecLabel,
  refKey,
  refusDeFixerLaProgression,
  refusDeSupprimerSet,
  humanizeRefus,
  formatImperial,
  setADeuxMains,
  toDate,
  unitesDeLObjet,
  valeurDeLObjet,
  weaponStatParts,
  wornArmourPoints,
  type Catalogue,
  type CharKey,
  type CatalogueDeLaPartie,
  type Combatant,
  type EntreeDeLaFiche,
  type FicheDuPorteur,
  type FaitAccompli,
  type GesteAChoix,
  avertissementDInfraction,
  objetsPrevusEnVue,
  objetsPrisEnMain,
  type GesteDuNoyau,
  type GesteFermable,
  type Jeu,
  type PossessionDeLaFiche,
  type Renvoyable,
  paDeLaPiece,
  jusquAuxPenitences,
  isPrayerFamily,
} from '../noyau/index';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { careerLabelFor, refLabel } from '../data/schemas/catalogue/libelles';
import { relationDuContactSchema, serviceDuContactSchema } from '../data/schemas/grammaire/contacts';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { NOM_DE_VERBE } from './verbes.generated';
import { apercuDuRenvoyable, faitsDuSort, terme } from './ficheDePnj';
import { parLibelle } from '../lib/ordre.mjs';
import { enPhrase, elision, listeEt, t, type MsgKey } from '../i18n';
import { faitDit } from './faits';
import { valeurOuTiret } from '../lib/valeurOuTiret';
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
  type Puce,
  type Ligne,
} from './elements';
import {
  achatAuVolet,
  type AchatsDuHeros,
  achatSurLaLigne,
  augmentationsEcrites,
  boutonDeFiche,
  boutonDuRenvoi,
  faitsDuScore,
  ICONE_DE_LOCALISATION,
  ICONE_DE_REGLE,
  ICONE_DE_SORT,
  iconeDe,
  nombre,
  type Offre,
  type OffreDApprendre,
  type Ouvrir,
  passageDuNiveau,
  profilDeLaFiche,
  voletDuTerme,
} from './enTeteDeLaFiche';
import { achatPresente, enRang, presentationDuProdige, presentationDuSort } from './presentation';

/** Les sections du statbloc, dans l'ordre où il les montre (l'Atelier des PNJ, #3678), et la clé du catalogue de
 *  leur bandeau. */
export const SECTIONS_DU_STATBLOC = {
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
export const idDuTalent = (r: { id: string; spec?: string }) => `talent/${refKey(r.id, r.spec)}`;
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
export function sectionsDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, ouverte: FicheOuverte, achats: AchatsDuHeros | null, ouvrir: Ouvrir): Record<keyof typeof SECTIONS_DU_STATBLOC, Element[]> {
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
      ...ouvrir(terme(puce(id, r.libelle, o?.sansEffetEnJeu && !o.owned ? t('ecran.progression.sansEffet') : null), r, cat), () => voletDuTerme(id, r, ICONE_DE_REGLE, cat, {
        faits: o ? [faitDit('ecran.progression.niveau', String(o.niveau)), ...(o.sansEffetEnJeu ? [faitDit('ecran.progression.effet', t('ecran.progression.effet.aucun'))] : [])] : [],
        gestes: apprendre(offre),
      })),
      ...(offre ? { page: entite(id, r.libelle, [achatSurLaLigne(libelleDApprendre(offre), offre, cat)]) } : {}),
    };
  };
  /** Le geste qui désigne, sans achat, pour l'emplacement à choix `o` ce que le héros a déjà. */
  const designer = (o: { entry: string; geste: GesteFermable['geste'] } | undefined) => (o ? [boutonDeGeste('designer', t('ecran.progression.designer', { emplacement: o.entry }), o.geste, null)] : []);
  const competence = (id: string, r: Renvoyable, k: CharKey, avances: number, valeur: number | null, offre: Offre | undefined, emplacement?: Parameters<typeof designer>[0], nouvelle?: RefDesignee, modificateurs: FicheDuPorteur['competences'][number]['modificateurs'] = []): Puce => {
    const achat = offre && achatSurLaLigne(t('ecran.progression.pas', { pas }), offre, cat);
    const c = carac.get(k)!;
    const aug = augmentationsEcrites(avances, pas);
    const faits = faitsDuScore(f, { caracteristique: k, modificateurs, valeur }, faitDit('ecran.progression.augmentations', aug ?? '0'), cat);
    const nommee = terme(puce(id, r.libelle, valeur === null ? null : String(valeur), t('ecran.fiche.competence', { carac: c.abrege, base: valeurOuTiret(c.valeur), avances })), r, cat);
    return {
      ...ouvrir({ ...nommee, apercu: apercuDuRenvoyable(r, cat, null, faits) }, () => voletDuTerme(id, r, ICONE_DE_REGLE, cat, {
        faits,
        gestes: [...augmenter(offre), ...designer(emplacement)],
      })),
      page: entite(id, r.libelle, [
        puce('caracteristique', c.abrege, String(c.valeur)),
        puce('augmentations', t('ecran.progression.augmentations'), aug),
        ...(achat ? [nouvelle ? achatPresente(achat, 'skills', nouvelle, cat) : achat] : []),
      ]),
    };
  };
  const lanceur = porteurParId(etat, f.id);
  /** Le sort `x` en puce, son dessin dans les mains du porteur. */
  const peint = (p: Puce, x: EntreeDeLaFiche): Puce => { const s = lanceur && entreeDe('spells', x.renvoi?.id, cat); return s ? { ...p, dessin: dessinDuSort(s, lanceur, cat) } : p; };
  /** Ce que l'offre `o` lui apprend, l'entrée `entree` du Codex, en puce `id` qui s'ouvre au volet, son `achat` au bout de sa ligne. */
  const offerte = (id: string, category: string, entree: string, o: OffreDApprendre & { label: string }, icone: string, achat = achatSurLaLigne(libelleDApprendre(o), o, cat)): Puce => {
    const r = renvoyable(category, entree, o.label, cat);
    return { ...ouvrir(terme(puce(id, o.label, null), r, cat), () => voletDuTerme(id, r, icone, cat, { gestes: apprendre(o) })), page: entite(id, o.label, [achat]) };
  };
  /** Les prières (`priere`), ou les autres sorts, qu'il peut apprendre. */
  const sortsAApprendre = (priere: boolean): Element[] => aApprendre((achats?.sorts ?? []).filter((o) => isPrayerFamily(entreeDe('spells', o.sort, cat)!.famille) === priere).map((o) => {
    const achat = achatSurLaLigne(libelleDApprendre(o), o, cat);
    return offerte(`sort/offert/${o.id}`, 'spells', o.sort, o, ICONE_DE_SORT, lanceur ? { ...achat, presentation: presentationDuSort(sortPresente(entreeDe('spells', o.sort, cat)!, lanceur, cat), cat) } : achat);
  }));
  const competences = f.competences.map((c) => refKey(c.id, c.spec));
  const talents = f.talents.map((x) => refKey(x.id, x.spec));
  const engagees = [...f.talents.map((x) => ['talents', x] as const), ...f.competences.map((x) => ['skills', x] as const)].flatMap(([categorie, x]) => presenteeDeLaRef(categorie, x, cat).presentee ?? []);
  /** Les offres `offres` de `categorie`, celles qui ont leur écran dans l'ordre où il les montre (`enRang`). */
  const aPresenter = <T extends { ref: RefDesignee }>(categorie: 'skills' | 'talents', offres: readonly T[]): T[] => enRang(offres.map((o) => ({ ...o, ...presenteeDeLaRef(categorie, o.ref, cat) })), cat, engagees);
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
    armure: f.armure.map((a, i) => puce(`armure/${i}`, a.localisation.nom, paDeLaFiche(a))),
    traits: [
      ...f.traits.map((x, i) => trait(`trait/${i}`, x, achats?.vue.traits.find((o) => o.owned && o.trait === x.renvoi?.id))),
      ...aApprendre((achats?.vue.traits ?? []).filter((o) => !o.owned).map((o) => trait(`trait/offert/${o.trait}`, renvoyable('traits', o.trait, o.label, cat), o))),
    ],
    mutations: entrees('mutation', f.mutations, ICONE_DE_REGLE),
    competences: [
      ...f.competences
        .map((c, i) => competence(`competence/${competences[i]}`, c, c.caracteristique, c.avances, c.valeur, achats?.competences.get(competences[i]), achats?.designations.competences.get(competences[i]), undefined, c.modificateurs))
        .sort((a, b) => parLibelle(a.libelle, b.libelle)),
      ...aApprendre(aPresenter('skills', [...achats?.competences ?? []].flatMap(([cle, o]) => (competences.includes(cle) ? [] : [{ ...o, cle }])))
        .map(({ cle, ...o }) => competence(`competence/${cle}`, renvoyable('skills', o.ref.id, o.label, cat), o.caracteristique, o.points, null, o, undefined, o.ref))),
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
      ...aApprendre(aPresenter('talents', [...achats?.talents ?? []].flatMap(([cle, o]) => (talents.includes(cle) ? [] : [o]))).map((o) =>
        offerte(idDuTalent(o.ref), 'talents', o.ref.id, o, ICONE_DE_REGLE, achatPresente(achatSurLaLigne(libelleDApprendre(o), o, cat), 'talents', o.ref, cat)))),
    ],
    parcours: elementsDuParcours(etat, f, achats, cat),
    enfants: (f.enfants ?? []).map((e) => {
      const ne = t(e.sexe ? `ecran.enfant.${e.sexe}` : 'ecran.enfant.terme', { avec: e.avec.nom, date: formatImperial(e.neLe ?? e.terme, cat) });
      return ligne(`enfant/${e.concuLe}/${e.avec.id}`, e.longevite === undefined ? ne : t('ecran.enfant.longevite', { ne, part: Math.round(e.longevite * 100) }));
    }),
    desc: f.desc === null ? [] : [ligne('desc', f.desc)],
    caractere: [
      ...(f.caractere?.rangees ?? []).map(({ id, etape, avec, rangee, texte }) =>
        ouvrir(terme(puce(`caractere/${id}`, etape, rangee.libelle, avec), rangee, cat), () => voletDuTerme(`caractere/${id}`, rangee, ICONE_DE_REGLE, cat, { texte }))),
      ...(f.caractere?.tirages ?? []).map(({ id, ...tirage }) => boutonDuNoyau(`caractere/tirer/${id}`, tirage, cat)),
    ],
    sorts: [
      ...f.sorts.map((x, i) => {
        const id = `sort/${i}`;
        const o = x.renvoi && achats?.composants.get(x.renvoi.id);
        const prix = o && formatMoney(o.prix);
        return {
          ...ouvrir(peint(terme(puce(id, x.libelle, null), x, cat), x), () => voletDuTerme(id, x, ICONE_DE_SORT, cat, { faits: faitsDuSort(x.renvoi, cat), gestes: o ? [boutonDeGeste('composant', avecCout(t('ecran.progression.acheterUnComposant'), { prix: o.prix }), o.geste, humanizeRefus(o.refus, cat))] : [] })),
          ...(o && prix ? { page: entite(id, x.libelle, [{ ...boutonDeGeste('acheter', t('ecran.progression.composant'), o.geste, humanizeRefus(o.refus, cat)), detail: prix }]) } : {}),
        };
      }),
      ...(f.prodiges.length ? [ligne('groupe/prodiges', t('codex.fiche.petitsProdiges')), ...f.prodiges.map((x, i) => {
        const id = `prodige/${i}`, p = entreeDe('petitsProdiges', x.renvoi?.id, cat);
        return { ...ouvrir(terme(puce(id, x.libelle, null), x, cat), () => voletDuTerme(id, x, ICONE_DE_SORT, cat, { texte: x.desc ?? undefined })), ...(p ? { dessin: dessinDuProdige(p, cat) } : {}) };
      })] : []),
      ...(achats?.prodiges ?? []).flatMap(({ domaine, places, offres }) => [
        ligne(`groupe/prodiges/${domaine}`, t('ecran.progression.prodiges', { domaine: refLabel('domains', { id: domaine }, undefined, cat), n: places })),
        ...offres.map((o) => offerte(`prodige/offert/${o.id}`, 'petitsProdiges', o.id, o, ICONE_DE_SORT, { ...achatSurLaLigne(libelleDApprendre(o), o, cat), presentation: presentationDuProdige(entreeDe('petitsProdiges', o.id, cat)!, cat) })),
      ]),
      ...sortsAApprendre(false),
    ],
    prieres: [
      ...(f.foi ? [...rangeesDeLaFoi(f.foi).map(({ element: e, fiche }) => {
        if (e.type !== 'puce') return e;
        const r = fiche ? renvoyable(fiche.category, fiche.id, e.libelle, cat) : f.foi!.culte;
        return ouvrir(terme(e, r, cat), () => voletDuTerme(e.id, r, ICONE_DE_REGLE, cat));
      }),
        ...(f.prieres.length ? [ligne('groupe/prieres', t('ecran.statbloc.prieres'))] : [])] : []),
      ...entrees('priere', f.prieres, ICONE_DE_SORT).map((p, i) => peint(p, f.prieres[i])),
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
    { element: puce('foi/peche', t('ecran.fiche.pointsDePeche'), String(peche), peche ? t('offre.colere', { n: peche }) : null), fiche: { category: 'characteristics', id: 'peche' } },
    ...groupe('commandements', t('codex.fiche.commandements'), foi.commandements.map((k) => puce(`foi/commandement/${k.id}`, k.libelle, t('codex.fiche.peche', { n: k.peche })))),
    ...groupe('penitences', t('codex.fiche.penitences'), foi.penitences.map((p) => puce(`foi/penitence/${p.id}`, p.libelle, null))),
    ...(date === null ? [] : [{ element: puce('foi/semaine', t('ecran.fiche.penitenceDeLaSemaine'), t('ecran.fiche.penitenceDeLaSemaine.faite', { le: elision('le', date), date })) }]),
    ...groupe('dues', t('ecran.fiche.penitenceDue'), foi.dues.map((d, i) => puce(`foi/due/${i}`, d.leve, jusquAuxPenitences(d.reste)))),
  ];
}

/** « Infraction (<dieu>) : N Points de Péché », ce que `faits` coûteraient à `c` (`avertissementDInfraction`), `null` sans infraction. LDB 40 l.31 */
export function trahison(etat: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant | undefined, faits: readonly FaitAccompli[]): string | null {
  const a = c && avertissementDInfraction(c, faits, etat.gameTime, catalogueDu(etat));
  return a ? t('infraction.trahit', { dieu: a.dieu, n: a.peche }) : null;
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
export const pageDesAttaques = (f: FicheDuPorteur, cat: Catalogue, ouvrir: Ouvrir): Entite => entite('attaques', t('ecran.statbloc.attaques'), f.armes.map((a, i) => {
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
export function pageDesPossessions(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, possessions: Bouton[], ouverte: FicheOuverte, ouvrir: Ouvrir): Entite {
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
        faits: lieu.pa === null ? [] : [faitDit('ecran.fiche.pa', String(lieu.pa))],
        parts: candidats.length ? [choix('porter', t('ecran.fiche.peutPorter'), candidats, 'liste')] : [],
      }), ou);
    }
    enArmure.add(it.uid);
    const choisie = ouverte.objet === it.uid;
    const nom = itemLabel(it, cat);
    return {
      ...puce(id, libelle, nom, null, choisie ? 'reussite' : 'neutre'), jeu: { fiche: { porteur: f.id, ...(choisie ? {} : { objet: it.uid }) } },
      apercu: apercuDuRenvoyable(renvoyableDeLObjet(it, nom, cat), cat), icone: iconeDeLObjet(it, cat),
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
export function faveurDeLaFiche(etat: Jeu, f: FicheDuPorteur, objet: string): Entite[] {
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
export function contactDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, objet: string): Entite[] {
  const c = membreParId(etat, f.id)?.contacts?.find((x) => `contact/${cleDuContact(f.id, x)}` === objet);
  if (!c) return [];
  const nom = nomDuContact(etat, c);
  return [{
    ...entite(objet, nom, boutonDuRenvoi(renvoyable('contacts', c.sorte, nom, catalogueDu(etat)))),
    page: entite(objet, nom, [ICONE_DE_CONTACT, ...pucesDuContact(etat, c)]),
  }];
}

/** L'expert de `f`, ouvert : sa page, et le bouton « Compendium » de sa carrière. LDB 23 l.124 ; CRB 048 l.88 */
export function expertDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur): Entite[] {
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
export const listeDObjet = (id: string, libelle: string, g: GesteAChoix<unknown>, cat: Catalogue, jouer: (g: GesteDuNoyau) => Pick<Bouton, 'jeu'> | null = () => null): Choix => {
  const refus = humanizeRefus(g.refus, cat);
  return { type: 'liste', id, ton: 'neutre', libelle, focus: false, refus, valeurs: g.choix.map((c, i) => ({ ...boutonDeGeste(`${id}/${i}`, c.libelle, c.geste, refus ?? humanizeRefus(c.refus ?? null, cat)), ...jouer(c.geste) })) };
};
