/**
 * LA CRÉATION D'UN HÉROS VUE PAR UN HÔTE (#3328) : les pages de l'assistant (`stepIds`, l'étape des Compétences en ses
 * trois sous-écrans), chacune en rubriques publiées en données (un geste et ce qu'il tire, un jet tombé, un choix, ce
 * qu'il règle et ses options, une valeur), que l'hôte compose (#4574), et les gestes du brouillon que ses rubriques
 * jouent : chacun une transition pure de `brouillon.ts`, nommée, ses arguments en JSON (`GESTES_DU_BROUILLON`).
 * AGENTIVITÉ (`brouillon.ts`) : un tirage n'est qu'un geste tant que le joueur ne l'a pas fait ; son résultat ne se dit
 * qu'après.
 */
import { dotationEnVue } from '../ficheDuPorteur';
import type { JetDeSource } from '../rollSeam';
import { apercuDuHeros, refusDuSousEcran, stepIds, validateStep, type SkillsSub, type StepId, sexesAdmis, plageDeLAge } from './choixDuBrouillon';
import {
  pointsARepartir,
  caracteristiquesTirees,
  careerTalentOptions,
  destineeDuBrouillon,
  gainDesCaracteristiques,
  draftStatus,
  draftWealth,
  choixDeSortsDuBrouillon,
  probeHero,
  ohFickleFate,
  speciesTalentChoiceEntries,
  speciesTalentFixedEntries,
  speciesTalentRandomDrawn,
  starXp,
  echangesOfferts,
  refusDeLEchange,
  utilisationsOctroyees,
  xpTotal,
  speciesTalentsAcquis,
  ilManqueUnDe,
  tiragesDeTalentAFaire,
  refusDuTalentVise,
} from './brouillon';
import {
  gainDeCarriere,
  draftLevel,
  draftSpecies,
  draftPorteur,
  newDraft,
  dotationsParSource,
  gainDEspece,
  prisesDuBrouillon,
  type CreatorDraft,
  dotationsDuBrouillon,
} from './tiragesDuBrouillon';
import { procedureDe, type CharMode, type Gain } from './procedure';
import { advancementLabel, qualityRefLabel, refLabel, specLabel, trappingRefLabel } from '../../data/schemas/catalogue/libelles';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import {
  deDuTableauDeCouleur,
  documentDeRace,
  libelleDeCouleur,
  tableDeTalents,
  type TableauDeCouleur,
  rangeeTiree,
} from '../../data/schemas/catalogue/creation';
import { dataLabel } from '../../data/schemas/dataLabel';
import { CHAR_KEYS, type CouleurDePersonnage } from '../../engine/types';
import { cleDOption, poolDuJoker } from '../../engine/character';
import { traitsDuPhysique, type JetsDuPhysique } from '../../engine/creation';
import { parseRefKey, refKey, talentMaxLabel } from '../../engine/careerSlots';
import { ageDesOptions } from '../../engine/optionsDeCreation';
import { effectiveChar } from '../../engine/characteristics';
import { blessuresDeTaille, tailleCourante, type BlessuresDUneTaille } from '../../engine/size';
import { basesDesReserves } from '../../engine/talentEffects';
import { enPieces, gainDeStatut, type Money, type Status } from '../../engine/money';
import { modeleDe } from '../../engine/modeleDeProgression';
import { hashSeed, type DiceSpec } from '../../engine/dice';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import {
  atoutChoisi,
  brancheChoisie,
  emplacementsDeDotation,
  estEmplacementRacine,
  idChoisi,
  atoutsDeLaValeur,
  nomDeLaValeur,
  sousEmplacementActif,
  valeursDeLEmplacement,
  type ChoixDeDotation,
  type EmplacementDeDotation,
  type PorteurDArme,
  resolveTrappingChoices,
} from '../../engine/trappingChoices';
import { deFamille, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { cleDeLaListe } from '../../engine/sortsDuPnj';
import { isPrayerFamily } from '../../engine/combatFeatures/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { ficheDuCombattant, renvoyable } from '../ficheDuPorteur';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { sexeSchema } from '../../data/schemas/grammaire/valeurs/apparence';
import { t } from '../../i18n';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { ligneTestsEnVigueur } from '../../engine/talentsPossedes';
import { traitLisible } from '../../engine/traits/dispatch';
import { garanti } from '../../lib/garanti';
import type { PlayerText } from '../../i18n/playerText';
import {
  avancementRenvoyable,
  choix,
  choixDUtilisation,
  classeDeLaCarriere,
  type ContexteDeCreation,
  type CouleurEnVue,
  geste,
  gesteDe,
  type GesteDuBrouillon,
  jet,
  type JetDuPhysique,
  libelleDeCarriere,
  nombre,
  nomDuNiveau,
  nomme,
  type OptionDeCreation,
  pageDeLaCarriere,
  pageDeLaVariante,
  pageDeLEspece,
  pageDesCaracteristiques,
  pageDesCompetencesDeCarriere,
  pageDesCompetencesDeRace,
  pageDesOptions,
  pageDuSigne,
  type RubriqueDeCreation,
  specDe,
  type TalentEnVue,
  valeur,
  varianteChoisie,
  type ObjetDuBagage,
} from './pagesDeLaCreation';
import { physiquePropose, choixDesYeux } from './physiqueAuChoix';

/** Le geste des remplisseurs (`defauts.ts`), qu'aucune rubrique n'offre : la spécialisation du Talent `cible`, que personne
 *  ne choisit, au dé parmi les libres (`specialisationsLibres`) ; la seule libre se pose sans dé. LDB 10 l.17 */
export const gesteDeSpecialisation = (cible: 'talentDeCarriere' | AdresseDeCreation): GesteDuBrouillon => geste('tirerLaSpecialisation', cible);

/** Le geste qui tire les dés qui manquent à la bourse, au Statut du niveau `niveau` (absent : le premier, le seul que la
 *  page des Possessions offre), et aux dotations (`ilManqueUnDe`). LDB 06 l.236, l.258-264 ; ZI 52 l.5-9 */
export const tirerLaBourse = (niveau?: number): GesteDuBrouillon => (niveau === undefined ? geste('tirerLaBourse') : geste('tirerLaBourse', niveau));

/** Le porteur du brouillon de rang `rang` de la partie de graine `graine` : son id stable, dérivé des deux. #6048 */
export const porteurDuBrouillon = (graine: number, rang: number): string => `creation/${graine}/${rang}`;

/** Le brouillon neuf de rang `rang` qu'ouvre un hôte sans entropie dans la partie de graine `graine` : sa graine se
 *  dérive de son porteur (`porteurDuBrouillon`, `hashSeed`). */
export const brouillonDeLaPartie = (graine: number, rang: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft => newDraft(hashSeed(porteurDuBrouillon(graine, rang)), cat);

/** Une page de l'assistant : une étape (`StepId`), l'étape des Compétences en ses trois sous-écrans (`SkillsSub`). */
export type PageDeCreation = Exclude<StepId, 'skills'> | `skills.${SkillsSub}`;

/** Les étapes qui se jouent en plusieurs pages, chacune ses sous-écrans dans l'ordre. */
const SOUS_ECRANS: Partial<Record<StepId, readonly PageDeCreation[]>> = {
  skills: (['race', 'career', 'talents'] as const satisfies readonly SkillsSub[]).map((s) => `skills.${s}` as const),
};

/** Les pages de l'assistant du brouillon `d`, dans l'ordre de ses étapes (`stepIds`). */
export const pagesDeCreation = (d: Pick<CreatorDraft, 'procedure' | 'speciesId' | 'careerId'>, cat: Catalogue = catalogueDuProcessus()): PageDeCreation[] => stepIds(d, cat).flatMap((id): readonly PageDeCreation[] => SOUS_ECRANS[id] ?? [id as PageDeCreation]);

const sousEcran = (p: PageDeCreation): SkillsSub | null => (p.startsWith('skills.') ? (p.slice('skills.'.length) as SkillsSub) : null);

/** Le refus de quitter la page `p` vers la suivante : son étape invalide (`validateStep`), son sous-écran non soldé
 *  (`refusDuSousEcran`) ; `null` sinon. */
export function refusDeLaPage(d: CreatorDraft, p: PageDeCreation, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const sous = sousEcran(p);
  if (sous === null) return validateStep(d, p as StepId, cat);
  return refusDuSousEcran(d, sous, cat);
}

/** Le physique du brouillon `d` tiré ou choisi : son âge et sa taille, ses yeux, ses cheveux, chacun avec le dé de sa
 *  table et son jet quand il est tiré ; au physique choisi, chaque trait dès que le joueur l'a posé. LDB 06 l.385-452 ;
 *  CRB 006 l.21 */
function physiqueDuBrouillon(d: CreatorDraft, cat: Catalogue): Extract<RubriqueDeCreation, { genre: 'valeur' }>[] {
  const sp = draftSpecies(d, cat);
  const jetDe = (trait: keyof JetsDuPhysique): JetDuPhysique | null => {
    const n = d.jetsDuPhysique?.[trait];
    return sp && n !== undefined ? { de: traitsDuPhysique[trait].de(sp.refChar.id, cat), n: [n].flat() } : null;
  };
  if (procedureDe(d, cat).physique === 'choisi') {
    const cheveux = couleurEnVue('cheveux', d.cheveux, cat);
    return [
      ...(d.age === undefined ? [] : [valeur('age', { genre: 'age', ans: d.age, jet: null })]),
      ...(d.height === undefined ? [] : [valeur('taille', { genre: 'taille', cm: d.height, jet: null })]),
      ...(d.yeux ? [valeur('yeux', { genre: 'yeux', couleurs: d.yeux.flatMap((c) => couleurEnVue('yeux', c, cat) ?? []), jet: null })] : []),
      ...(cheveux ? [valeur('cheveux', { genre: 'cheveux', couleur: cheveux, jet: null })] : []),
    ];
  }
  // Un âge posé par une option de création ne dit rien du physique avant ses jets. DPG 19 l.99
  if (d.height === undefined && ageDesOptions(prisesDuBrouillon(d, cat))) return d.age === undefined ? [] : [valeur('age', { genre: 'age', ans: d.age, jet: null })];
  return [
    ...(d.age === undefined ? [] : [
      valeur('age', { genre: 'age', ans: d.age, jet: jetDe('age') }),
      ...(d.height === undefined ? [] : [valeur('taille', { genre: 'taille', cm: d.height, jet: jetDe('height') })]),
    ]),
    ...(d.age !== undefined || d.yeux ? [valeur('yeux', { genre: 'yeux', couleurs: d.yeux?.flatMap((c) => couleurEnVue('yeux', c, cat) ?? []) ?? [], jet: jetDe('yeux') })] : []),
    ...(d.age === undefined ? [] : [valeur('cheveux', { genre: 'cheveux', couleur: couleurEnVue('cheveux', d.cheveux, cat), jet: jetDe('cheveux') })]),
  ];
}

/** L'état civil du héros que crée le brouillon `d` : le nom de son espèce, celui du Niveau 1 de sa carrière
 *  (`nomDuNiveau`) et de sa classe, `null` tant qu'ils ne sont pas choisis ; son signe astral ; son Statut et sa bourse
 *  (`draftWealth`), `null` tant qu'elle n'est pas tombée ; ses PX de création (`xpTotal`), `null` pour un PNJ ; son physique (`physiqueDuBrouillon`). LDB 05 l.204-212, LDB 06 l.226-267, l.385-452 ; ADE II 18 l.9 */
export function etatCivilDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): {
  espece: PlayerText | null; carriere: PlayerText | null; classe: PlayerText | null; signe: PlayerText | null; statut: Status; bourse: Money | null; px: number | null; physique: Extract<RubriqueDeCreation, { genre: 'valeur' }>[];
} {
  const sp = draftSpecies(d, cat);
  const signe = entreeDe('stars', d.star, cat);
  return {
    espece: sp ? dataLabel(sp.label) : null,
    carriere: nomDuNiveau(d, cat),
    classe: classeDeLaCarriere(d, cat),
    signe: signe ? dataLabel(signe.label) : null,
    statut: draftStatus(d, undefined, cat),
    bourse: draftWealth(d, undefined, cat)?.montant ?? null,
    px: d.pnj ? null : xpTotal(d, cat),
    physique: physiqueDuBrouillon(d, cat),
  };
}

const descDuTalent = (id: string, cat: Catalogue): string | null => entreeDe('talents', id, cat)?.desc ?? null;
const memeRef = (a: RefDesignee | undefined, b: RefDesignee): boolean => !!a && refKey(a.id, a.spec) === refKey(b.id, b.spec);

/** Le Talent `ref` en vue (`TalentEnVue`), à la note `note` de sa page. */
function talentEnVue(ref: RefDesignee, note: PlayerText | null, cat: Catalogue): TalentEnVue {
  const e = entreeDe('talents', ref.id, cat);
  return {
    nom: refLabel('talents', { id: ref.id }, undefined, cat),
    precision: ref.spec ? specLabel('talents', ref.id, ref.spec, cat) : null,
    maxi: talentMaxLabel(e?.max ?? null),
    tests: (e && ligneTestsEnVigueur(e, cat)?.raw) ?? null,
    texte: e?.desc ?? null,
    note,
    renvoi: renvoyable('talents', ref.id, ref.id, cat).renvoi,
  };
}

/** 4c) Les Talents (LDB 06 l.168, l.219 ; LDB 10 l.711) : ceux de race (acquis, « A ou B », tirés, leur
 *  relance, leur utilisation et la Compétence qui se prend à la place de chacun, VDM 20 l.18), le Talent de carrière, puis chaque liste de sorts ou de Prières où un Talent laisse
 *  choisir (`choixDeSortsDuBrouillon`), à son quota : `sorts` celle du Talent de carrière, `sorts/<cle>` celle d'un autre. */
function pageDesTalents(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const aTirer = tiragesDeTalentAFaire(d, cat);
  const tires = speciesTalentRandomDrawn(d, cat);
  const echanges = echangesOfferts(d, cat);
  const relanceOfferte = procedureDe(d, cat).talentEnDoublon === 'relanceOfferte';
  const probe = probeHero(d, false, undefined, cat);
  const sp = draftSpecies(d, cat);
  const espece = sp ? dataLabel(sp.label) : null;
  const duNiveau = nomDuNiveau(d, cat);
  return [
    ...speciesTalentFixedEntries(d, cat).map((r, i) => valeur(`acquis/${i}`, { genre: 'talent', id: r.id, ...specDe(r.spec), nom: refLabel('talents', r, undefined, cat), etat: null, talent: talentEnVue(r, espece, cat), jet: null }, descDuTalent(r.id, cat))),
    ...speciesTalentChoiceEntries(d, cat).map((e) => {
      const retenue = d.speciesTalentChoices[e.adresse];
      return choix(`option/${e.adresse}`, { genre: 'talent', nom: advancementLabel('talents', e.ref, cat) },
        e.options.map((o) => nomme(advancementLabel('talents', o, cat), geste('talentDEspece', e.adresse, o), !!retenue && cleDOption(retenue) === cleDOption(o), null, avancementRenvoyable('talents', o, cat).renvoi)));
    }),
    ...utilisationsOctroyees(d, cat).flatMap(({ adresse, ref }) => (deFamille(adresse, 'espece') ? [choixDUtilisation(adresse, ref.id, poolDuJoker('talent', ref, cat), d.specChoices[adresse], 'utilisationOctroyee', cat)] : [])),
    ...(aTirer.length
      ? [gesteDe('tirage', geste('tirerLesTalents'), { genre: 'talents', n: aTirer.length, des: [...new Set(aTirer.map((a) => a.table.id))].map((id): DiceSpec => tableDeTalents({ id }, cat).die) })]
      : []),
    ...tires.flatMap((x) => {
      const talent = { id: x.ref.id, nom: refLabel('talents', { id: x.ref.id }, undefined, cat) };
      const tenu = x.abandonne ? echanges.find(({ id }) => d.talentsAbandonnes?.[id]?.adresse === x.adresse) : undefined;
      return [
        valeur(`tire/${x.adresse}`, { genre: 'talent', id: x.ref.id, ...specDe(x.ref.spec), nom: refLabel('talents', x.ref, undefined, cat), etat: x.abandonne ? 'abandonne' : !x.doublon ? null : x.auMaxi ? 'auMaxi' : 'dejaPossede', talent: talentEnVue(x.ref, espece, cat), jet: { de: x.de, n: x.jet } }, descDuTalent(x.ref.id, cat)),
        ...(x.doublon && relanceOfferte ? [gesteDe(`relance/${x.adresse}`, geste('relancerLeTalent', x.adresse), { genre: 'relanceDeTalent', talent })] : []),
        ...(x.utilisations.length && !x.abandonne ? [choixDUtilisation(x.adresse, x.ref.id, x.utilisations, x.ref.spec, 'utilisation', cat)] : []),
        ...(echanges.length ? [choix(`echange/${x.adresse}`, { genre: 'echange' }, [
          nomme(t('crea.vue.garderLeTalent'), geste('echangerUnTalent', tenu?.id ?? null, null), !tenu),
          ...echanges.map((e) => nomme(t('crea.vue.echangeContre', { nom: refLabel('skills', { id: e.id }, undefined, cat), n: e.points }), geste('echangerUnTalent', e.id, x.adresse), e === tenu, refusDeLEchange(d, e.id, x.adresse, cat), renvoyable('skills', e.id, e.id, cat).renvoi)),
        ])] : []),
      ];
    }),
    choix('talentDeCarriere', { genre: 'page', quoi: 'talentDeCarriere' }, careerTalentOptions(d, cat).flatMap((o) => o.choices ?? [o.selected!]).map((r): OptionDeCreation => {
      const nom = refLabel('talents', r, undefined, cat);
      return { genre: 'talent', nom, talent: talentEnVue(r, duNiveau, cat), geste: geste('talentDeCarriere', r), choisie: memeRef(d.careerTalent, r), refus: refusDuTalentVise(probe, r, cat) };
    })),
    ...choixDeSortsDuBrouillon(d, cat).map(({ cle, libelle, quota, retenus, offerts }) => {
      const prieres = offerts.some((id) => isPrayerFamily(entreeDe('spells', id, cat)?.famille));
      const deCarriere = d.careerTalent && cle === cleDeLaListe({ talentId: d.careerTalent.id, spec: d.careerTalent.spec });
      return choix(deCarriere ? 'sorts' : `sorts/${cle}`, { genre: 'sorts', liste: libelle, prieres, quota }, offerts.map((id) => {
        const retenu = retenus.includes(id);
        return nomme(dataLabel(entreeDe('spells', id, cat)!.label), geste('sortChoisi', id), retenu, !retenu && retenus.length >= quota ? { motif: 'rienAREpartir' } : null, renvoyable('spells', id, id, cat).renvoi);
      }), { reste: quota - retenus.length, quota, valeur: null });
    }),
  ];
}

/** Un emplacement de dotation en choix (LDB 06 l.226-267) : une branche, une arme au choix offerte au porteur du brouillon
 *  (`draftPorteur`), une spécialisation au choix (CRB 018 l.1385), une combinaison d'Atouts de Fabrication (LDB 60 l.7-32, `valeurParDefaut` à défaut), puis
 *  l'emplacement qui le suit (`sousEmplacementActif`). */
function dotation(d: CreatorDraft, e: EmplacementDeDotation, cat: Catalogue): RubriqueDeCreation[] {
  const choisis = d.trappingChoices ?? {};
  const sous = sousEmplacementActif(e, choisis, cat);
  return [rubriqueDeDotation(e, choisis, draftPorteur(d, cat), cat), ...(sous ? dotation(d, sous, cat) : [])];
}

function rubriqueDeDotation(e: EmplacementDeDotation, choisis: ChoixDeDotation, porteur: PorteurDArme, cat: Catalogue): RubriqueDeCreation {
  switch (e.sorte) {
    case 'branches': {
      const j = brancheChoisie(e, choisis);
      return choix(e.adresse, { genre: 'branche' }, valeursDeLEmplacement(e, porteur, cat).map((k) => nomme(nomDeLaValeur(e, k, cat), geste('dotation', e.adresse, k), k === j)));
    }
    case 'joker':
    case 'objetMagique': return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref, cat) }, valeursDeLEmplacement(e, porteur, cat).map((id) => nomme(nomDeLaValeur(e, id, cat), geste('dotation', e.adresse, id), idChoisi(e, choisis) === id, null, renvoyable('trappings', parseRefKey(String(id)).id, String(id), cat).renvoi)));
    case 'specialisation': return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref, cat) }, valeursDeLEmplacement(e, porteur, cat).map((spec) => nomme(nomDeLaValeur(e, spec, cat), geste('dotation', e.adresse, spec), idChoisi(e, choisis) === spec)));
    case 'atout': {
      const atouts = atoutChoisi(e, choisis, cat);
      return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref, cat) }, valeursDeLEmplacement(e, porteur, cat).map((v): OptionDeCreation => ({
        genre: 'atouts', atouts: atoutsDeLaValeur(e, v, cat).map((q) => ({ id: q.id, nom: qualityRefLabel(q, cat) })), geste: geste('dotation', e.adresse, v), choisie: v === atouts, refus: null,
      })));
    }
  }
}

/** Le bagage du héros que crée le brouillon `d` : les objets de sa fiche (`apercuDuHeros`, `ficheDuCombattant`), puis les
 *  possessions que ses dotations tranchées lui donnent hors du sac (`possessionGrantsFromRefs`, à son entrée en scène). */
const bagageDuBrouillon = (d: CreatorDraft, cat: Catalogue): ObjetDuBagage[] => [
  ...ficheDuCombattant(apercuDuHeros(d, cat), () => undefined, cat).possessions,
  ...resolveTrappingChoices(dotationsDuBrouillon(d, cat), d.trappingChoices ?? {}, cat)
    .flatMap(({ adresse, ref }) => ('type' in ref ? [{ uid: adresse, nombre: 1, ...dotationEnVue(ref, cat) }] : [])),
];

/** Le geste qui tire les dés `jets` du plan de carrière de l'engagement, aux flux du porteur `porteur` (`jetsDuPlan`), qu'aucune
 *  rubrique n'offre. #7589 */
export const tirerLePlan = (porteur: string, jets: readonly JetDeSource[]): GesteDuBrouillon => geste('tirerLePlan', porteur, jets);

/** Le nom de la source `source` des dotations du brouillon `d` (`dotationsParSource`) : sa classe, son Niveau 1, son Niveau 2. */
const nomDeLaSource = (d: CreatorDraft, source: ReturnType<typeof dotationsParSource>[number]['source'], cat: Catalogue): PlayerText | null =>
  (source === 'classe' ? classeDeLaCarriere(d, cat) : nomDuNiveau(d, cat, source === 'niveau' ? 1 : 2));

/** 5) Les possessions (LDB 06 l.226-267) : le tirage des dés qui manquent (`ilManqueUnDe`), sinon la bourse tombée, ses dés,
 *  le Statut qui les donne et ses pièces fixes (LDB 06 l.260-262 ; CRB 016 l.15-21), puis chaque emplacement de dotation à trancher, les dotations de chaque source
 *  (`dotationsParSource`) et le bagage du héros (`bagageDuBrouillon`). LDB 06 l.236 ; CRB 016 l.9-11 */
function pageDesPossessions(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const bourse = draftLevel(d, undefined, cat) ? draftWealth(d, undefined, cat) : null;
  const statut = draftStatus(d, undefined, cat);
  const { de, unite } = gainDeStatut(statut.tier, statut.standing);
  const parSource = dotationsParSource(d, cat);
  const dotations = parSource.flatMap(({ source, refs }) => {
    const nom = nomDeLaSource(d, source, cat);
    return refs.length && nom ? [{ source: nom, objets: refs.map((r) => dotationEnVue(r, cat)) }] : [];
  });
  return [
    ...(ilManqueUnDe(d, undefined, cat) ? [gesteDe('bourse', tirerLaBourse())] : bourse ? [jet('bourse', { tirage: 'bourse', montant: bourse.montant, faces: bourse.faces, de, statut, fixe: enPieces(unite, procedureDe(d, cat).richesse[unite]) })] : []),
    ...(draftLevel(d, undefined, cat)
      ? [
          ...emplacementsDeDotation(parSource.flatMap((s) => s.refs), cat).filter(estEmplacementRacine).flatMap((e) => dotation(d, e, cat)),
          ...dotations.map((x, k) => valeur(`dotations/${k}`, { genre: 'dotations', ...x })),
          valeur('bagage', { genre: 'bagage', objets: bagageDuBrouillon(d, cat) }),
        ]
      : []),
  ];
}

/** La couleur `c` du tableau `tableau` en vue : sa cellule quand elle en a une, son nom ; `null` sans nom. */
function couleurEnVue(tableau: TableauDeCouleur, c: CouleurDePersonnage | undefined, cat: Catalogue): CouleurEnVue | null {
  const nom = libelleDeCouleur(tableau, c, cat);
  return c && nom ? { ref: 'id' in c ? c : null, nom } : null;
}

/** Le choix de la couleur des yeux et, quand la race en tire deux, de la seconde : chaque couleur à sa plage au dé du
 *  tableau (`PlageAuDe`), la choisie ; la seconde peut n'être aucune. Au physique choisi, les couleurs que l'espèce propose
 *  (`physiquePropose`), sans dé, et celles des cheveux. LDB 06 l.387, l.426-438 ; CRB 006 l.21 ; CRB 008 l.49-51 */
function choixDesCouleurs(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const proposees = physiquePropose(d, cat);
  if (proposees) {
    const offertes = (tableau: TableauDeCouleur, actuelle: CouleurDePersonnage | undefined, poser: (id: string) => GesteDuBrouillon) =>
      proposees[tableau].map((c) => nomme(garanti(libelleDeCouleur(tableau, c, cat), c.id, 'couleur proposée'), poser(c.id), !!actuelle && 'id' in actuelle && actuelle.id === c.id));
    return [
      choix('choixYeux', { genre: 'page', quoi: 'choixYeux' }, offertes('yeux', d.yeux?.[0], (id) => geste('couleurDesYeux', 0, id))),
      choix('choixCheveux', { genre: 'page', quoi: 'choixCheveux' }, offertes('cheveux', d.cheveux, (id) => geste('couleurDesCheveux', id))),
    ];
  }
  const { couleurs, premierePourUnePaire } = choixDesYeux(d, cat);
  if (!couleurs.length) return [];
  const de = deDuTableauDeCouleur('yeux', cat);
  const optionsDeCouleur = (rang: 0 | 1): OptionDeCreation[] => {
    const actuelle = d.yeux?.[rang];
    return couleurs.map((c) => {
      const { label, min, max } = garanti(rangeeTiree('yeux', c, cat), c.id, 'rangée du tableau des yeux');
      return {
        ...nomme(dataLabel(label), geste('couleurDesYeux', rang, c.id), !!actuelle && 'id' in actuelle && actuelle.id === c.id && actuelle.colonne === c.colonne),
        plage: { de, min, max },
      };
    });
  };
  return [
    choix('choixYeux', { genre: 'page', quoi: 'choixYeux' }, optionsDeCouleur(0)),
    ...(premierePourUnePaire ? [choix('choixSecondeCouleur', { genre: 'page', quoi: 'choixSecondeCouleur' }, [
      { genre: 'uneSeuleCouleur', geste: geste('couleurDesYeux', 1, null), choisie: !d.yeux?.[1], refus: null },
      ...optionsDeCouleur(1),
    ])] : []),
  ];
}

/** La prédiction de la mort du héros de `d`, une fois tirée. LDB 10 l.313 ; CRB 021 l.203 */
function predictionDuBrouillon(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const rangee = destineeDuBrouillon(d, cat)?.rangee;
  return rangee ? [valeur('destinee', { genre: 'destinee', rangee: rangee.id, texte: rangee.desc ?? null, renvoi: renvoyable('effectTableRows', rangee.id, rangee.label ?? rangee.id, cat).renvoi })] : [];
}

/** Le plus petit, le moyen et le plus grand des nombres que l'espèce propose. CRB 008 l.45-47 */
const reperes = ({ min, max }: { min: number; max: number }): number[] => [...new Set([min, Math.round((min + max) / 2), max])];

/** Les âges que le joueur saisit de proche en proche dans la plage ouverte (`plageDeLAge`) : au physique choisi, à partir de
 *  ceux que l'espèce propose (`physiquePropose`), et sa taille de même. HEPG 20 l.21-26 ; DPG 19 l.99 ; CRB 006 l.21 */
function reglagesDuPhysique(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const plage = plageDeLAge(d, cat);
  const propose = physiquePropose(d, cat);
  const { age, height } = d;
  const ages = !plage ? [] : age === undefined ? (propose ? reperes(propose.age) : [plage.min])
    : [-100, -10, -1, 1, 10, 100].map((n) => age + n).filter((n) => n >= plage.min && n <= plage.max);
  const tailles = !propose ? [] : height === undefined ? reperes(propose.height) : [-10, -1, 1, 10].map((n) => height + n).filter((n) => n > 0);
  return [
    ...(ages.length ? [choix('reglerLAge', { genre: 'page', quoi: 'reglerLAge' }, ages.map((n) => nombre(n, geste('age', n), false)))] : []),
    ...(tailles.length ? [choix('reglerLaTaille', { genre: 'page', quoi: 'reglerLaTaille' }, tailles.map((n) => nombre(n, geste('taille', n), false)))] : []),
  ];
}

/** 6) L'identité ; le nom d'emprunt de la race s'offre à côté du sien ; la Motivation, quand le modèle en porte une
 *  (`ModeleDeProgression.motivation`) ; la prédiction de sa mort, quand un Talent l'ouvre ; le physique se tire, ou se choisit
 *  (`ProcedureDeCreation.physique`). LDB 06 l.115-127, l.385-452 ; LDB 10 l.313 ; ADE II 08 l.226 ; CRB 006 l.21 */
function pageDeLIdentite(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat);
  const race = sp && documentDeRace(sp.refChar.id, cat);
  const emprunt = race?.nomDEmprunt && documentDeRace(race.nomDEmprunt.id, cat);
  return [
    choix('sexe', { genre: 'page', quoi: 'sexe' }, sexesAdmis(d, cat).map((s) => nomme(dataLabel(libelleDeValeur(sexeSchema, s)), geste('sexe', s), s === d.apparence.sex))),
    gesteDe('nom', geste('tirerUnNom'), { genre: 'nom', race: race && emprunt ? dataLabel(race.individu) : null }),
    ...(emprunt ? [gesteDe('nom-d-emprunt', geste('tirerUnNom', true), { genre: 'nom', race: dataLabel(emprunt.individu) })] : []),
    { genre: 'nomDuHeros', id: 'nomDuHeros', valeur: d.label },
    ...(procedureDe(d, cat).physique === 'tire' && (d.age === undefined || (ageDesOptions(prisesDuBrouillon(d, cat)) && d.height === undefined)) ? [gesteDe('physique', geste('tirerLePhysique'))] : []),
    ...physiqueDuBrouillon(d, cat),
    ...reglagesDuPhysique(d, cat),
    ...choixDesCouleurs(d, cat),
    ...(d.jetDeLaDestinee === undefined && destineeDuBrouillon(d, cat) ? [gesteDe('destinee', geste('tirerLaDestinee'))] : predictionDuBrouillon(d, cat)),
    ...(modeleDe({ progression: procedureDe(d, cat).progression }).motivation ? [choix('motivation', { genre: 'page', quoi: 'motivation' }, collectionDuCatalogue('motivations', cat).map((m) =>
      nomme(dataLabel(m.label), geste('motivation', m.id), m.id === d.motivation, null, renvoyable('motivations', m.id, m.label, cat).renvoi)))] : []),
  ];
}

/** 7) La présentation : le héros que le brouillon construit (`apercuDuHeros`), son espèce, sa carrière, ses PX de création
 *  s'il en a (`etatCivilDuBrouillon`), ses Caractéristiques et sa Motivation. */
function pageDeLaPresentation(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const h = apercuDuHeros(d, cat);
  const sp = draftSpecies(d, cat)!;
  const { px } = etatCivilDuBrouillon(d, cat);
  const motivation = entreeDe('motivations', h.motivation, cat);
  return [
    valeur('nom', { genre: 'nom', nom: h.label }),
    valeur('espece', { genre: 'entite', id: sp.id, nom: dataLabel(sp.label), renvoi: renvoyable('especes', sp.id, sp.label, cat).renvoi }),
    valeur('carriere', { genre: 'entite', id: d.careerId, nom: libelleDeCarriere(d, d.careerId, cat), renvoi: renvoyable('careers', d.careerId, d.careerId, cat).renvoi }),
    ...(px === null ? [] : [valeur('px', { genre: 'pxTotal', px })]),
    ...(ohFickleFate(d, cat) ? [valeur('ohFickleFate', { genre: 'ohFickleFate', destin: ohFickleFate(d, cat) })] : []),
    ...CHAR_KEYS.map((cle) => valeur(`carac/${cle}`, { genre: 'carac', cle, valeur: effectiveChar(h, cle, cat) })),
    ...(motivation ? [valeur('motivation', { genre: 'motivation', nom: dataLabel(motivation.label), renvoi: renvoyable('motivations', motivation.id, motivation.label, cat).renvoi })] : []),
    ...predictionDuBrouillon(d, cat),
  ];
}

const PAGES: Record<PageDeCreation, (d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue) => RubriqueDeCreation[]> = {
  species: pageDeLEspece,
  variante: (d, _contexte, cat) => pageDeLaVariante(d, cat),
  career: pageDeLaCarriere,
  options: (d, _contexte, cat) => pageDesOptions(d, cat),
  chars: (d, _contexte, cat) => pageDesCaracteristiques(d, cat),
  star: (d, _contexte, cat) => pageDuSigne(d, cat),
  'skills.race': (d, _contexte, cat) => pageDesCompetencesDeRace(d, cat),
  'skills.career': pageDesCompetencesDeCarriere,
  'skills.talents': (d, _contexte, cat) => pageDesTalents(d, cat),
  trappings: (d, _contexte, cat) => pageDesPossessions(d, cat),
  details: (d, _contexte, cat) => pageDeLIdentite(d, cat),
  presentation: (d, _contexte, cat) => pageDeLaPresentation(d, cat),
};

/** Les rubriques de la page `p` du brouillon `d`, avec les choix directs que le contexte ouvre. */
export const rubriquesDeLaPage = (d: CreatorDraft, p: PageDeCreation, contexte: ContexteDeCreation = {}, cat: Catalogue = catalogueDuProcessus()): RubriqueDeCreation[] => PAGES[p](d, contexte, cat);

/** Les pages du brouillon `d` qu'un hôte atteint : jusqu'à la première qui ne se quitte pas (`refusDeLaPage`), incluse. */
export function pagesAtteignables(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): PageDeCreation[] {
  const pages = pagesDeCreation(d, cat);
  const bloquante = pages.findIndex((p) => refusDeLaPage(d, p, cat) !== null);
  return bloquante < 0 ? pages : pages.slice(0, bloquante + 1);
}

/** Ce qu'une page a retenu : l'entité choisie (l'espèce, sa variante, la carrière, le signe), aucune variante, la
 *  méthode des Caractéristiques, le nombre de Compétences augmentées, de Talents acquis, de possessions et la bourse
 *  tirée, le nom du héros. */
type RetenuDeLaPage =
  | { genre: 'entite'; id: string; nom: PlayerText }
  | { genre: 'aucuneVariante' }
  | { genre: 'methode'; methode: CharMode; points: number }
  | { genre: 'augmentees'; n: number }
  | { genre: 'talents'; n: number }
  | { genre: 'possessions'; n: number; bourse: Money | null }
  | { genre: 'nom'; nom: string };

/** Ce qu'une page du brouillon a acquis : la page, ce qu'elle a retenu (`null` : rien qu'elle publie), le gain qu'elle
 *  vaut. */
interface AcquisDeLaPage { page: PageDeCreation; retenu: RetenuDeLaPage | null; gain: Gain }

const entiteRetenue = (id: string, nom: PlayerText): RetenuDeLaPage => ({ genre: 'entite', id, nom });
/** Ce que retient une page qui ne vaut aucun gain, `null` s'il ne compte rien. */
const sansGain = (retenu: RetenuDeLaPage | null): Omit<AcquisDeLaPage, 'page'> => ({ retenu, gain: {} });
const compte = (genre: 'augmentees' | 'talents', n: number): RetenuDeLaPage | null => (n ? { genre, n } : null);

/** Ce que chaque page retient et le gain qu'elle vaut : l'espèce (`gainDEspece`), sa variante, la carrière
 *  (`gainDeCarriere`), la méthode des Caractéristiques une fois les dix 2d10 tombés ou les Points choisis
 *  (`gainDesCaracteristiques`), le signe (`starXp`), les Compétences augmentées de race et de carrière, les Talents
 *  acquis (`speciesTalentsAcquis` et celui de carrière), les possessions (`bagageDuBrouillon`) et la bourse tirée,
 *  le nom ; la présentation ne retient rien. LDB 04 l.91 ; LDB 05 l.210-212, LDB 06 l.21-25, l.168, l.219, l.226-267 ;
 *  ADE II 18 l.9 */
const ACQUIS: Record<PageDeCreation, (d: CreatorDraft, cat: Catalogue) => Omit<AcquisDeLaPage, 'page'>> = {
  species: (d, cat) => {
    const sp = draftSpecies(d, cat);
    return { retenu: sp ? entiteRetenue(sp.id, dataLabel(sp.label)) : null, gain: gainDEspece(d, cat) };
  },
  variante: (d, cat) => {
    const choisie = varianteChoisie(d, cat);
    return sansGain(choisie ? entiteRetenue(choisie.id, dataLabel(traitLisible(choisie, undefined, cat))) : d.variante === null ? { genre: 'aucuneVariante' } : null);
  },
  career: (d, cat) => ({ retenu: d.careerId ? entiteRetenue(d.careerId, libelleDeCarriere(d, d.careerId, cat)) : null, gain: gainDeCarriere(d, cat) }),
  options: (d, cat) => {
    const prises = prisesDuBrouillon(d, cat);
    return sansGain(prises.length ? entiteRetenue(prises[0].option.id, dataLabel(prises.map((p) => p.rangee.label).join(', '))) : null);
  },
  chars: (d, cat) => ({
    retenu: d.charMode === 'repartition' || caracteristiquesTirees(d) ? { genre: 'methode', methode: d.charMode, points: pointsARepartir(d, cat).total } : null,
    gain: gainDesCaracteristiques(d, cat),
  }),
  star: (d, cat) => {
    const signe = entreeDe('stars', d.star, cat);
    return { retenu: signe ? entiteRetenue(signe.id, dataLabel(signe.label)) : null, gain: { px: starXp(d, cat) } };
  },
  'skills.race': (d) => sansGain(compte('augmentees', d.speciesPlus5.length + d.speciesPlus3.length)),
  'skills.career': (d) => sansGain(compte('augmentees', Object.values(d.skillAdvances).filter((n) => n > 0).length)),
  'skills.talents': (d, cat) => sansGain(compte('talents', speciesTalentsAcquis(d, cat).length + (d.careerTalent ? 1 : 0))),
  trappings: (d, cat) => sansGain(d.careerId ? { genre: 'possessions', n: bagageDuBrouillon(d, cat).length, bourse: draftWealth(d, undefined, cat)?.montant ?? null } : null),
  details: (d) => sansGain(d.label ? { genre: 'nom', nom: d.label } : null),
  presentation: () => sansGain(null),
};

/** Ce que le profil du héros que crée `d` déduit de ses Caractéristiques : les termes de ses Blessures à sa Taille
 *  (`blessuresDeTaille`), chaque réserve regagnée et le champ qui porte sa base (`basesDesReserves`). LDB 06 l.49 ;
 *  LDB 17 l.41, l.53 ; CRB 116 l.35 */
export function faitsDuProfil(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { blessures: BlessuresDUneTaille; reserves: ReturnType<typeof basesDesReserves> } {
  const heros = apercuDuHeros(d, cat);
  return { blessures: blessuresDeTaille(tailleCourante(heros), cat), reserves: basesDesReserves(heros) };
}

/** Les acquis du brouillon `d`, de sa première page à la page `page` incluse, au rang de `pagesDeCreation` : ce que
 *  chacune a retenu et le gain qu'elle vaut (`ACQUIS`) ; leurs PX font `xpTotal`. */
export function acquisDuBrouillon(d: CreatorDraft, page: PageDeCreation, cat: Catalogue = catalogueDuProcessus()): AcquisDeLaPage[] {
  const pages = pagesDeCreation(d, cat);
  return pages.slice(0, pages.indexOf(page) + 1).map((p) => ({ page: p, ...ACQUIS[p](d, cat) }));
}

/** Un geste que la vue du brouillon offre : sa clé (`cleDuGesteDeCreation`), le geste, et la raison qui le ferme (`null` : ouvert). */
export interface GesteOffert { cle: string; geste: GesteDuBrouillon; refus: RaisonDuRefus | null }

/** La clé d'un geste du brouillon : son nom et ses arguments en JSON canonique. #6048 */
export const cleDuGesteDeCreation = (g: GesteDuBrouillon): string => jsonCanonique(g);

/** Les gestes que la vue du brouillon `d` offre sur ses pages atteignables (`pagesDeCreation`, `rubriquesDeLaPage`),
 *  jusqu'à la première qui ne se quitte pas (`refusDeLaPage`) : chaque geste d'une rubrique et chaque option d'un choix,
 *  une fois par clé, avec sa raison de fermeture. #6048 */
export function gestesOfferts(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): GesteOffert[] {
  const parCle = new Map<string, GesteOffert>();
  for (const p of pagesAtteignables(d, cat)) {
    for (const r of rubriquesDeLaPage(d, p, undefined, cat)) {
      const offerts = r.genre === 'geste' ? [r] : r.genre === 'choix' ? r.options : [];
      for (const { geste: g, refus } of offerts) {
        const cle = cleDuGesteDeCreation(g);
        if (!parCle.has(cle)) parCle.set(cle, { cle, geste: g, refus });
      }
    }
  }
  return [...parCle.values()];
}
