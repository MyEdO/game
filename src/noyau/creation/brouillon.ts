/**
 * Brouillon de création de personnage (état + dérivations PURES de l'assistant) — LDB 04/05.
 *
 * Un tirage de la création est une étape de la porte des jets (`creationEnCours.ts`) ; la porte décide seule de sa
 * surface ; l'applier de l'étape écrit le résultat tombé au brouillon, qui le STOCKE, et aucune lecture ne re-tire. Les
 * jets tombés, champ par champ : l'espèce (`speciesRoll`), la carrière (`careerRolls`), les Caractéristiques
 * (`charFaces`), le signe astral (`starRollValue`), l'ascendant et les demeures célestes (`ascendant`, `dwellings`), les
 * Talents d'espèce (`jetsDesTalents`), la bourse (`facesDeLaBourse`), les dotations (`jetsDesDotations`), le nom
 * (`jetsDuNom`), le physique (`jetsDuPhysique`). LDB 04 l.91 ; LDB 05 l.208-212, LDB 06 l.21-25, l.168, l.236, l.258-264,
 * LDB 06 l.274-317, l.385-452 ; AA 10 l.5-9 ; ADE II 18 l.9-36, ADE II 20 l.90, l.108 ; #6048
 *
 * AGENTIVITÉ (#393, amendement « ossature enforcée » 2026-07-15) : aucun résultat aléatoire n'est au brouillon avant le
 * GESTE du joueur, et la validation d'étape EXIGE le geste d'un tirage qu'elle attend.
 */
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { choixDeSorts, sortsRetenus, type ChoixDeSorts } from '../../engine/sortsDuPnj';
import { CharKey, CHAR_KEYS, Characteristics, Combatant, type EntrepriseDeDepart } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { memoParIdentiteEtDeps } from '../../lib/memoParIdentite';
import {
  fromBrass,
  gainDeStatut,
  toBrass,
  type Money,
  type Status,
} from '../../engine/money';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { refusDeLEntrepriseDeDepart } from '../entreprises';
import { niveauQuiSuit } from '../worldMap';
import {
  carriereAuJet,
  type PointsARepartir,
  richesseAuxFaces,
  type TirageDeRichesse,
  rangeeDuSigneAuJet,
  signeAuJet,
  appliquerLesOpsDeNaissance,
} from '../../engine/creation';
import {
  resolveSpeciesTalentsDetail,
  type TalentDEspece,
  type TirageDeTalentAFaire,
  competencesDeCarriere,
  repartitionDeCarriere,
  speciesSkillDefaults,
  designer,
  poolDuJoker,
  cleDOption,
  optionsDesTalentsDEspece,
  baseDEspece,
  variationDEspece,
  octroisDeNaissance,
  traitsDesOptions,
  caracteristiquesDeLEspece,
  type ReservesDeDepart,
  type CompetenceDeCarriere,
} from '../../engine/character';
import { rangeesVecues, tableDeMutation, type OptionDeCreation, type RangeeDOption } from '../../engine/optionsDeCreation';
import { adresseDeCreation, deFamille, tirageSous, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import { emplacementsDeDotation, emplacementTranche, estEmplacementRacine, resolveTrappingChoices } from '../../engine/trappingChoices';
import {
  refKey,
  talentMaxReached,
  acquerirTalent,
  incompatibiliteDe,
  horsDuCulte,
  interditALEspece,
  refusDeLaPrise,
  type PorteurDeTalents,
  skillSlots,
  talentSlots,
  statutOuRefus,
} from '../../engine/careerSlots';
import { offreDuJet } from '../../data/schemas/catalogue/carrieresAleatoires';
import type { TrappingRef } from '../../data/schemas/grammaire/reference';
import { MODELES_DE_PROGRESSION, modeleDe } from '../../engine/modeleDeProgression';
import { procedureDe, type CharMode, type Gain, type MethodeTenue } from './procedure';
import { type RefDesignee, type RefASpecialisation, memeSpecialisation, refCouvre } from '../../data/schemas/grammaire/ref';
import { trappingRefLabel, type AdvancementRef } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { ligneDuHeros, type NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import { estSpecialisable } from '../../data/schemas/catalogue/ids';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { findEffectTableById, rangeeDUneTable } from '../../data/schemas/catalogue/effectTables';
import type { TirageDeCaracteristique } from '../../engine/statblock';
import { talentDeDestinee } from '../../engine/acquisitionTalents';
import { type DiceSpec } from '../../engine/dice';
import { resoudreLesDotations } from '../../engine/items/dotations';
import { findTableEntry } from '../../engine/tables';
import {
  avecLOption,
  careerXp,
  type CarriereVecue,
  type CreatorDraft,
  dotationsDuBrouillon,
  draftLevel,
  draftSpecies,
  especeTireeGardee,
  gainDEspece,
  horsAdresses,
  ligneDuBrouillon,
  prisesDuBrouillon,
  quotasDEspece,
  sansAdresse,
  speciesXp,
  tirageDeCarriereGarde,
} from './tiragesDuBrouillon';

/** Les réserves de départ du brouillon : celles de l'espèce (Destin, Résilience et leurs points supplémentaires ; ou
 *  Destin et Fortune du CRB), vides quand la procédure ne les donne pas (`reservesDeLEspece`), plus la Fortune d'une
 *  espèce tirée gardée et le Destin d'Oh Fickle Fate. LDB 06 l.110 ; LDB 17 l.9 ; CRB 006 l.7, l.27 ; CRB 016 l.69 */
export function reservesDeDepart(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): ReservesDeDepart {
  const { progression, reservesDeLEspece } = procedureDe(d, cat);
  const base: ReservesDeDepart = (() => {
    switch (MODELES_DE_PROGRESSION[d.procedure].especes.type) {
      case 'ldb': {
        const e = reservesDeLEspece ? draftSpecies(d, cat)?.fate : undefined;
        return { fate: (e?.fate ?? 0) + d.fateSplit.fate, resilience: (e?.resilience ?? 0) + d.fateSplit.resilience };
      }
      case 'crb': {
        const e = reservesDeLEspece ? entreeDe('especesCrb', d.speciesId, cat) : undefined;
        return { fate: e?.fate ?? 0, fortuneDeBase: e?.fortune ?? 0 };
      }
    }
  })();
  const champ = modeleDe({ progression }).reserves.baseDeLaFortune;
  const reserves: ReservesDeDepart = { ...base, fate: base.fate + ohFickleFate(d, cat) };
  reserves[champ] = (reserves[champ] ?? 0) + (gainDEspece(d, cat).fortune ?? 0);
  return reserves;
}

/** Une rangée vécue du brouillon dont l'option donne des Augmentations : sa Carrière et le nombre de points qu'elle vaut.
 *  HEPG 20 l.9 */
export interface RangeeVecue { option: OptionDeCreation; rangee: RangeeDOption; carriere: CarriereVecue; ligne: readonly NiveauDeCarriere[]; quota: number; parCompetence: number }

/** Les rangées vécues qui donnent des Augmentations, dans l'ordre de l'option. HEPG 20 l.9 */
export function rangeesVecuesDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RangeeVecue[] {
  const sp = draftSpecies(d, cat);
  return prisesDuBrouillon(d, cat).flatMap((prise) => {
    const { augmentations } = prise.option;
    return !sp || !augmentations ? [] : rangeesVecues(prise).map((rangee) => {
      const carriere = d.options?.[prise.option.id]?.vecues?.[rangee.id] ?? { skillAdvances: {}, specChoices: {} };
      const tiree = !!carriere.jet && !!carriere.careerId && offreDuJet(sp, carriere.jet, cat).includes(carriere.careerId);
      return { option: prise.option, rangee, carriere, ligne: ligneDuHeros({ species: d.speciesId }, carriere.careerId ?? '', cat), quota: tiree ? augmentations.tiree : augmentations.choisie, parCompetence: augmentations.parCompetence };
    });
  });
}
export const rangeeVecue = (d: CreatorDraft, option: string, rangee: string, cat: Catalogue): RangeeVecue | undefined =>
  rangeesVecuesDuBrouillon(d, cat).find((v) => v.option.id === option && v.rangee.id === rangee);

/** La Carrière `carriere` de la rangée vécue `rangee` de l'option `option` écrite au brouillon. */
export const avecLaCarriereVecue = (d: CreatorDraft, option: string, rangee: string, carriere: CarriereVecue): CreatorDraft =>
  avecLOption(d, option, { vecues: { ...d.options?.[option]?.vecues, [rangee]: carriere } });

/** Choisit la Carrière `id` de la rangée vécue `rangee` ; en changer vide ses points. HEPG 20 l.9 */
export function withCarriereVecue(d: CreatorDraft, option: string, rangee: string, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const v = rangeeVecue(d, option, rangee, cat);
  return !v || v.carriere.careerId === id ? d : avecLaCarriereVecue(d, option, rangee, { ...(v.carriere.jet && { jet: v.carriere.jet }), careerId: id, skillAdvances: {}, specChoices: {} });
}
/** Le brouillon `d` au jet de carrière `jet` de la rangée vécue `rangee` (`carriereAuJet`), qui engage sa carrière.
 *  HEPG 20 l.9 ; LDB 05 l.210 */
export function avecLeJetDeCarriereVecue(d: CreatorDraft, option: string, rangee: string, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = garanti(draftSpecies(d, cat), d.seed, 'espèce du jet de carrière');
  const r = carriereAuJet(sp, d.coastalSwap, jet, cat);
  return avecLaCarriereVecue(d, option, rangee, { jet: r, careerId: offreDuJet(sp, r, cat)[0], skillAdvances: {}, specChoices: {} });
}
/** Les Compétences du premier Niveau de la Carrière d'une rangée vécue. HEPG 20 l.9 */
export const competencesVecues = ({ carriere, ligne }: Pick<RangeeVecue, 'carriere' | 'ligne'>, cat: Catalogue = catalogueDuProcessus()): CompetenceDeCarriere[] =>
  competencesDeCarriere(ligne.find((l) => l.niveau === 1), { talents: [], skills: [], conditions: [] } as unknown as Combatant, carriere.specChoices, cat);
/** Les points posés aux Compétences désignées des Carrières vécues du brouillon. HEPG 20 l.9 */
export const augmentationsVecues = (d: CreatorDraft, cat: Catalogue): { ref: RefDesignee; n: number }[] =>
  rangeesVecuesDuBrouillon(d, cat).flatMap((v) => competencesVecues(v, cat).flatMap((c) => {
    const n = v.carriere.skillAdvances[c.cle];
    return c.designee && n ? [{ ref: c.designee, n }] : [];
  }));
/** La spécialisation `spec` du joker à `adresse` de la Carrière de la rangée vécue `rangee` ; ses points le suivent. LDB 09 l.40 */
export function withSpecVecue(d: CreatorDraft, option: string, rangee: string, adresse: AdresseDeCreation, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const v = rangeeVecue(d, option, rangee, cat);
  const avant = v && competencesVecues(v, cat).find((c) => c.adresse === adresse);
  if (!v || !avant) return d;
  const specChoices = { ...v.carriere.specChoices, [adresse]: spec };
  const apres = garanti(competencesVecues({ ligne: v.ligne, carriere: { ...v.carriere, specChoices } }, cat).find((c) => c.adresse === adresse), adresse, 'Compétence de la Carrière vécue');
  const { [avant.cle]: n = 0, ...autres } = v.carriere.skillAdvances;
  return avecLaCarriereVecue(d, option, rangee, { ...v.carriere, specChoices, skillAdvances: n ? { ...autres, [apres.cle]: Math.min(v.parCompetence, (autres[apres.cle] ?? 0) + n) } : autres });
}
/** La table de la mutation que l'option `id` prise attend encore. HEPG 19 l.27 */
export function mutationDOptionATirer(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const prise = prisesDuBrouillon(d, cat).find((p) => p.option.id === id);
  return prise && !prise.mutation ? tableDeMutation(prise) : undefined;
}

// ── 3) Caractéristiques ──
/** Les d10 des dix 2d10, deux par Caractéristique. LDB 06 l.21 */
const FACES_DES_CARACTERISTIQUES = 2 * CHAR_KEYS.length;
/** Les dix 2d10 sont tombés (`charFaces` complet). LDB 06 l.21 */
export const caracteristiquesTirees = (d: CreatorDraft): boolean => d.charFaces.length === FACES_DES_CARACTERISTIQUES;
/** Le brouillon `d` à la face `face` du d10 suivant des dix 2d10 ; inchangé une fois les vingt tombées. LDB 06 l.21 */
export const avecLaFaceDeCaracteristique = (d: CreatorDraft, face: number): CreatorDraft =>
  caracteristiquesTirees(d) ? d : { ...d, charFaces: [...d.charFaces, face] };
/** Les dix 2d10 tombés, en paires [d10, d10] dans l'ordre de `CHAR_KEYS` ; aucune avant la vingtième face. */
export function charRollPairs(d: CreatorDraft): [number, number][] {
  if (!caracteristiquesTirees(d)) return [];
  return CHAR_KEYS.map((_k, i) => [d.charFaces[2 * i]!, d.charFaces[2 * i + 1]!]);
}
/** Le jet `paire` lu par la Caractéristique de base d'espèce `base` sous la procédure du brouillon (`variationDEspece`,
 *  ses d10 dans l'ordre de la paire) : le résultat de dé qu'elle en lit et la part fixe qui s'y ajoute. LDB 77 l.107 ;
 *  CRB 102 l.19 */
export function jetLu(d: CreatorDraft, base: number, paire: readonly [number, number]): TirageDeCaracteristique {
  const { des, fixe } = variationDEspece(base, d.procedure);
  return { jet: paire.slice(0, des).reduce((s, face) => s + face, 0), fixe };
}
/** Caractéristiques AVANT Augmentations gratuites et talents (base d'espèce incluse). Un jet, gardé ou réassigné, se
 *  lit sous la procédure du brouillon (`jetLu`). Une Caractéristique inexistante vaut 0 sans jet ni Point, son jet
 *  réassigné écarté ; un total négatif est ramené à 0 sous la règle `creation-plancher-des-caracteristiques`.
 *  LDB 06 l.21-25 ; LDB 77 l.107 ; CRB 014 l.5, l.15, l.17 ; CRB 102 l.19 */
export function draftChars(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Characteristics {
  const sp = draftSpecies(d, cat);
  const paires = charRollPairs(d);
  const out = {} as Characteristics;
  if (!sp) { for (const k of CHAR_KEYS) out[k] = 0; return out; } // page blanche : aucune base d'espèce
  const plancher = regle('creation-plancher-des-caracteristiques', cat);
  for (let i = 0; i < CHAR_KEYS.length; i++) {
    const k = CHAR_KEYS[i];
    const base = baseDEspece(sp, k);
    if (base === null) { out[k] = 0; continue; }
    const paire = paires[d.charMode === 'reassigne' ? d.assignment[k] : i];
    const lu = paire && jetLu(d, base, paire);
    const total = d.charMode === 'repartition' ? base + d.pointBuy[k] : lu ? lu.jet + lu.fixe : base;
    out[k] = plancher ? Math.max(0, total) : total;
  }
  return out;
}
/** Les Caractéristiques que portent les 100 Points, celles de l'espèce, et leur total : 100, moins
 *  `creation-points-caracteristique-inexistante` par Caractéristique inexistante. LDB 06 l.25 ; CRB 014 l.15, l.17 */
export function pointsARepartir(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): PointsARepartir {
  const sp = draftSpecies(d, cat);
  const cles = sp ? caracteristiquesDeLEspece(sp) : CHAR_KEYS;
  return { cles, total: procedureDe(d, cat).caracteristiques.totalDesPoints - regle('creation-points-caracteristique-inexistante', cat) * (CHAR_KEYS.length - cles.length) };
}
/** La méthode des Caractéristiques tenue au regard de ses gains : les jets gardés ou réassignés tant qu'ils sont tirés
 *  sans relance, sinon `autre` ; `null` sur une page blanche. LDB 06 l.21-25 ; CRB 014 l.5-17 */
function methodeTenue(d: CreatorDraft, cat: Catalogue, tirees: boolean): MethodeTenue | null {
  if (!draftSpecies(d, cat)) return null;
  if (d.charMode === 'repartition' || d.charRerolls > 0) return 'autre';
  return tirees ? d.charMode : null;
}
/** Le gain de la méthode des Caractéristiques tenue. LDB 06 l.21-25 ; CRB 014 l.11, l.15, l.17 */
export function gainDesCaracteristiques(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Gain {
  const m = methodeTenue(d, cat, caracteristiquesTirees(d));
  return m ? procedureDe(d, cat).caracteristiques.methodes[m] : {};
}
export const charsXp = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => gainDesCaracteristiques(d, cat).px ?? 0;
/** Le gain qu'offre la méthode `mode` une fois les dix jets tirés. LDB 06 l.21-25 ; CRB 014 l.5-17 */
export function gainDeLaMethode(d: CreatorDraft, mode: CharMode, cat: Catalogue = catalogueDuProcessus()): Gain {
  const m = methodeTenue({ ...d, charMode: mode }, cat, true);
  return m ? procedureDe(d, cat).caracteristiques.methodes[m] : {};
}

/** Le Destin d'Oh Fickle Fate : l'espèce, la carrière et les Caractéristiques ont gardé leur premier tirage. CRB 016 l.69 */
export function ohFickleFate(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number {
  const { destin, methodes } = procedureDe(d, cat).ohFickleFate;
  const m = methodeTenue(d, cat, caracteristiquesTirees(d));
  return especeTireeGardee(d) && tirageDeCarriereGarde(d, cat) === 'premier' && m !== null && methodes.includes(m) ? destin : 0;
}
/** Relance les dix 2d10 : leurs faces s'effacent, que la porte fait retomber. LDB 06 l.25 */
export const caracteristiquesARelancer = (d: CreatorDraft): CreatorDraft => ({ ...d, charRerolls: d.charRerolls + 1, charFaces: [] });
/** Le brouillon d'un PNJ `d`, important ou non ; sans importance, ses points de Destin et de Résilience répartis se
 *  retirent. LDB 17 l.9 */
export function withImportance(d: CreatorDraft, important: boolean): CreatorDraft {
  if (important === !!d.pnj?.important) return d;
  return important ? { ...d, pnj: { important } } : { ...d, pnj: {}, fateSplit: { fate: 0, resilience: 0 } };
}
/** Méthode des Caractéristiques (LDB 06 l.21-25). */
export function withCharMode(d: CreatorDraft, charMode: CharMode): CreatorDraft {
  return charMode === d.charMode ? d : { ...d, charMode };
}
/** Réassignation (LDB 06 l.23) : le jet `idx` passe à `k`, la Caractéristique qui le portait prend l'ancien jet de `k`
 *  — `assignment` reste une permutation ; un `idx` hors des dix jets rend le brouillon INCHANGÉ. */
export function withAssignment(d: CreatorDraft, k: CharKey, idx: number): CreatorDraft {
  const holder = CHAR_KEYS.find((kk) => d.assignment[kk] === idx);
  if (!holder || holder === k) return d;
  return { ...d, assignment: { ...d.assignment, [k]: idx, [holder]: d.assignment[k] } };
}

/** PX du signe astral tiré et gardé. ADE II 18 l.9 */
export const starXp = (d: CreatorDraft, cat: Catalogue): number => (d.starRoll && d.star === d.starRoll ? procedureDe(d, cat).signeAstral?.px ?? 0 : 0);

export const xpTotal = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => speciesXp(d, cat) + careerXp(d, cat) + charsXp(d, cat) + starXp(d, cat);

/** La répartition sur les Caractéristiques de carrière, ventilée vers les Augmentations ou la valeur de base selon la
 *  procédure. LDB 06 l.147 ; CRB 014 l.11, l.21 */
export function ventilation(d: CreatorDraft, cat: Catalogue): Record<'augmentations' | 'base', Partial<Record<CharKey, number>>> {
  return { augmentations: {}, base: {}, [procedureDe(d, cat).caracteristiques.repartitionVers]: d.charAdvancesAlloc };
}

// ── 3bis) Signe astral (ADE II 17-20) ──
/** Un astre du thème hors du signe astral : l'ascendant, ou une demeure céleste par son `id`. ADE II 20 l.90, l.108 */
export type Astre = 'ascendant' | { demeure: string };

/** Le signe astral de `d` posé au jet `jet` du Tableau des Signes astrologiques et au sous-jet `sousJet` d'une rangée à
 *  variantes (`signeAuJet`). ADE II 18 l.9-36 */
export function avecLeJetDuSigne(d: CreatorDraft, jet: number, sousJet: number | undefined, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const id = signeAuJet(jet, sousJet, cat);
  return { ...withStar(d, id), starRoll: id, starRollValue: jet };
}

/** L'ascendant ou la demeure céleste `astre` de `d` posé à la rangée imprimée du jet `jet` (`rangeeDuSigneAuJet`).
 *  ADE II 20 l.90, l.108 */
export function avecLeJetDeLAstre(d: CreatorDraft, astre: Astre, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const id = rangeeDuSigneAuJet(jet, cat);
  if (astre === 'ascendant') return { ...d, ascendant: id };
  return { ...d, dwellings: [...(d.dwellings ?? []).filter((x) => x.house !== astre.demeure), { house: astre.demeure, sign: id }] };
}

/** L'ascendant et les demeures célestes de `d` sont tirés. ADE II 20 l.90, l.108 */
export const astrologieTiree = (d: CreatorDraft): boolean => d.ascendant !== undefined;

/** Ce qui prédit la mort du héros du brouillon `d` : le Talent, sa table, et la rangée du jet tombé ; `undefined` sans
 *  Talent. LDB 10 l.313 ; CRB 021 l.203 */
export function destineeDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { talentId: string; table: string; rangee: ReturnType<typeof rangeeDUneTable> } | undefined {
  const talent = draftSpecies(d, cat) && talentDeDestinee(probeHero(d, true, false, cat), cat);
  if (!talent) return undefined;
  const { id } = talent.table;
  const rangee = d.jetDeLaDestinee === undefined ? undefined : findTableEntry(findEffectTableById(id, cat).entries, d.jetDeLaDestinee).id;
  return { talentId: talent.talentId, table: id, rangee: rangeeDUneTable(rangee, cat) };
}

/** Signe astral `star` (`id`), ou aucun (ADE II 18 l.9) ; changer de signe efface les spécialisations de l'ancien
 *  (famille `signe` de `specChoices`). */
export function withStar(d: CreatorDraft, star: string | undefined): CreatorDraft {
  if (star === d.star) return d;
  return { ...d, star, specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'signe')) };
}
/** Utilisation `spec` du Talent octroyé à `adresse` (`specChoices`) : un Talent d'espèce (`adresseDeCreation.especeTalent`)
 *  ou du signe (`adresseDeCreation.signe`) ; vide, l'efface. LDB 06 l.168 ; LDB 10 l.17 ; ADE II 18 l.26 */
export function withGrantedTalentSpec(d: CreatorDraft, adresse: AdresseDeCreation, spec: string): CreatorDraft {
  return { ...d, specChoices: spec ? { ...d.specChoices, [adresse]: spec } : sansAdresse(d.specChoices, adresse) };
}

/** Les Talents octroyés dont l'utilisation est au choix (`withGrantedTalentSpec`), chacun à son adresse : ceux d'espèce,
 *  l'option retenue d'une entrée « A ou B » comprise (`adresseDeCreation.especeTalent`), puis ceux du signe
 *  (`adresseDeCreation.signe`) et des options prises (`adresseDeCreation.option`). LDB 06 l.168 ; LDB 09 l.40 ; LDB 10 l.17 ; ADE II 18 l.26 ; HEPG 19 l.19 */
export function utilisationsOctroyees(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: RefASpecialisation }[] {
  const sp = draftSpecies(d, cat);
  return [
    ...(sp ? optionsDesTalentsDEspece(sp, d.speciesTalentChoices) : []).flatMap((o, i) => (o && 'id' in o && o.choix != null ? [{ adresse: adresseDeCreation.especeTalent(i), ref: o }] : [])),
    ...octroisDeNaissance(d.star, prisesDuBrouillon(d, cat), cat).flatMap(({ ops, adresse }) => ops.flatMap((op, k) => (op.op === 'grantTalent' && op.talent.choix != null ? [{ adresse: adresse(k), ref: op.talent }] : []))),
  ];
}

// ── 4) Compétences & Talents ──
/** Les Compétences qui se prennent contre un Talent tiré (`contreUnTalentAleatoire`) et leurs points, ouvertes à l'espèce du
 *  brouillon (`interditALEspece`), hors de celles qu'ouvre le Niveau 1 de sa carrière. VDM 20 l.18-29 */
export function echangesOfferts(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { id: string; points: number }[] {
  const deCarriere = new Set(skillSlots(ligneDuBrouillon(d, cat), 1, cat).flatMap((s) => s.options.map((o) => o.optionId)));
  return collectionDuCatalogue('skills', cat).flatMap(({ id, contreUnTalentAleatoire: points }) =>
    (points && !interditALEspece({ species: d.speciesId }, 'skill', { id }, cat) && !deCarriere.has(id) ? [{ id, points }] : []));
}

/** Les échanges que le brouillon tient parmi les tirages `tires` : la Compétence offerte (`echangesOfferts`), ses points et
 *  l'adresse du Talent abandonné, encore lu au rang où il l'a été. VDM 20 l.18 */
function echangesTenus(d: CreatorDraft, tires: readonly TalentDEspece[], cat: Catalogue): { id: string; points: number; adresse: AdresseDeCreation }[] {
  const { talentsAbandonnes } = d;
  if (!talentsAbandonnes) return [];
  return echangesOfferts(d, cat).flatMap((e) => {
    const cede = talentsAbandonnes[e.id];
    return cede && tires.some((x) => x.tirage?.adresse === cede.adresse && x.tirage.rang === cede.rang) ? [{ ...e, adresse: cede.adresse }] : [];
  });
}

/** Les Talents d'espèce du brouillon (`resolveSpeciesTalentsDetail`) : ses choix, ses jets tombés (`jetsDesTalents`), et la
 *  relance d'un doublon que sa procédure impose (`talentEnDoublon`) ; ses `echanges` tenus, dont le Talent abandonné
 *  n'est ni acquis, ni un doublon, ni l'original d'un autre. LDB 06 l.168 ; CRB 006 l.29 ; VDM 20 l.18 */
export function talentsDEspece(d: CreatorDraft, cat: Catalogue): { talents: (TalentDEspece & { abandonne: boolean })[]; aTirer: TirageDeTalentAFaire[]; echanges: ReturnType<typeof echangesTenus> } {
  const sp = draftSpecies(d, cat);
  if (!sp) return { talents: [], aTirer: [], echanges: [] };
  const { talents, aTirer } = resolveSpeciesTalentsDetail(sp, d, { jetTombe: (adresse, rang) => d.jetsDesTalents[adresse]?.[rang], relanceImposee: procedureDe(d, cat).talentEnDoublon === 'relanceImposee' }, cat);
  const echanges = echangesTenus(d, talents, cat);
  const gardes: RefDesignee[] = [];
  return {
    aTirer,
    echanges,
    talents: talents.map((x) => {
      const { ref, tirage } = x;
      if (!tirage) { gardes.push(ref); return { ...x, abandonne: false }; }
      if (echanges.some((e) => e.adresse === tirage.adresse)) return { ref, acquis: false, tirage: { ...tirage, doublon: false }, abandonne: true };
      const rangee = tirage.utilisations.length ? { id: ref.id } : ref;
      const doublon = tirage.doublon && gardes.some((g) => refCouvre(rangee, g));
      gardes.push(ref);
      return { ...x, tirage: { ...tirage, doublon }, abandonne: false };
    }),
  };
}

/** Ce qui ferme la Compétence `competence` prise contre le Talent tiré à `adresse` : ce que le brouillon tient d'incompatible
 *  (`incompatibiliteDe`), ses Talents et chaque Compétence où il a posé des points ; ou, l'échange rendu, un tirage du même
 *  Talent au-delà de son Maxi (`auMaxi`) ; `null` sans rien. VDM 19 l.59, VDM 20 l.18 ; LDB 10 l.18 */
export function refusDeLEchange(d: CreatorDraft, competence: string, adresse: AdresseDeCreation, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const posees = [
    ...d.speciesPlus5, ...d.speciesPlus3,
    ...careerSkillEntries(d, cat).flatMap((c) => (c.designee && d.skillAdvances[c.cle] ? [c.designee] : [])),
    ...augmentationsVecues(d, cat).map(({ ref }) => ref),
  ];
  const porteur = probeHero(d, true, undefined, cat);
  const avec = incompatibiliteDe({ ...porteur, skills: posees.map(({ id }) => ({ id, advances: 1 } as Combatant['skills'][number])) }, { type: 'skill', id: competence }, cat);
  if (avec) return { motif: 'incompatible', avec };
  const tires = speciesTalentRandomDrawn(withTalentAbandonne(d, competence, null, cat), cat);
  const cede = tires.find((x) => x.adresse === adresse);
  return cede && tires.some((x) => x.auMaxi && refKey(x.ref.id, x.ref.spec) === refKey(cede.ref.id, cede.ref.spec)) ? { motif: 'talentMax' } : null;
}

/** Abandonne le Talent tiré à `adresse` contre la Compétence `competence` (`echangesOfferts`), ou le reprend (`null`) ; un même
 *  Talent ne s'abandonne qu'une fois. Une Compétence non offerte ou une adresse sans Talent tombé laisse le brouillon
 *  INCHANGÉ. VDM 20 l.18 */
export function withTalentAbandonne(d: CreatorDraft, competence: string, adresse: AdresseDeCreation | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const cede = talentsDEspece(d, cat).talents.find((x) => x.tirage?.adresse === adresse)?.tirage;
  if (adresse !== null && !(cede && echangesOfferts(d, cat).some((e) => e.id === competence))) return d;
  const autres = Object.entries(sansLesTalentsAbandonnes(d, (a) => a === adresse) ?? {}).filter(([id]) => id !== competence);
  return { ...d, talentsAbandonnes: Object.fromEntries(cede ? [...autres, [competence, { adresse: cede.adresse, rang: cede.rang }]] : autres) };
}
/** Les Talents abandonnés du brouillon, privés de ceux aux adresses que `ecartee` désigne. */
const sansLesTalentsAbandonnes = (d: CreatorDraft, ecartee: (a: AdresseDeCreation) => boolean): CreatorDraft['talentsAbandonnes'] =>
  d.talentsAbandonnes && Object.fromEntries(Object.entries(d.talentsAbandonnes).filter(([, { adresse }]) => !ecartee(adresse)));

/** Les Talents d'espèce acquis : un Talent dont l'utilisation reste à choisir, ou abandonné, n'en est pas. LDB 06 l.168 ; LDB 09 l.40 ;
 *  LDB 10 l.17 */
export function speciesTalentsAcquis(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return talentsDEspece(d, cat).talents.flatMap((x) => (x.acquis ? [x.ref] : []));
}

/** Les tirages des Talents d'espèce qui attendent leur jet, dans l'ordre de l'espèce. LDB 06 l.168 ; CRB 006 l.29 */
export const tiragesDeTalentAFaire = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalentAFaire[] => talentsDEspece(d, cat).aTirer;

/** Le brouillon `d` au jet `jet` du rang suivant du tirage de Talent `adresse` ; l'utilisation choisie à cette adresse
 *  (`randomSpecPicks`) et son abandon (`talentsAbandonnes`) s'effacent. LDB 06 l.168 */
export function avecLeJetDuTalent(d: CreatorDraft, adresse: AdresseDeCreation, jet: number): CreatorDraft {
  return { ...d, jetsDesTalents: { ...d.jetsDesTalents, [adresse]: [...(d.jetsDesTalents[adresse] ?? []), jet] }, randomSpecPicks: sansAdresse(d.randomSpecPicks, adresse), talentsAbandonnes: sansLesTalentsAbandonnes(d, (a) => a === adresse) };
}

/** Utilisation `spec` du Talent tiré à `adresse` (LDB 10 l.17 ; `randomSpecPicks`). */
export function withRandomTalentSpec(d: CreatorDraft, adresse: AdresseDeCreation, spec: string): CreatorDraft {
  return { ...d, randomSpecPicks: spec ? { ...d.randomSpecPicks, [adresse]: spec } : sansAdresse(d.randomSpecPicks, adresse) };
}

/** Option `option` (une option de `of`) de l'entrée « A ou B » à `adresse` ; changer d'option (`cleDOption`)
 *  retire les jets, les spécialisations et l'abandon des tirages de CETTE entrée (`jetsDesTalents`, `randomSpecPicks`,
 *  `talentsAbandonnes`). */
export function withSpeciesTalentChoice(d: CreatorDraft, adresse: AdresseDeCreation, option: AdvancementRef): CreatorDraft {
  const speciesTalentChoices = { ...d.speciesTalentChoices, [adresse]: structuredClone(option) };
  const avant = d.speciesTalentChoices[adresse];
  if (avant != null && cleDOption(avant) === cleDOption(option)) return { ...d, speciesTalentChoices };
  return { ...d, speciesTalentChoices, jetsDesTalents: horsAdresses(d.jetsDesTalents, (a) => tirageSous(a, adresse)), randomSpecPicks: horsAdresses(d.randomSpecPicks, (a) => tirageSous(a, adresse)), talentsAbandonnes: sansLesTalentsAbandonnes(d, (a) => tirageSous(a, adresse)) };
}

/** Talents d'espèce en TROIS lots (LDB 06 l.168, écran Talents — 5c), dérivés de la DONNÉE
 *  (`sp.talents`) : FIXES (acquis d'office) / À CHOISIR (« A ou B », par adresse) / ALÉATOIRES
 *  (`tiragesDeTalentAFaire`, puis `speciesTalentRandomDrawn`). */
export function speciesTalentFixedEntries(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return (draftSpecies(d, cat)?.talents ?? []).flatMap((a, i) => {
    if (!('id' in a)) return [];
    const spec = d.specChoices[adresseDeCreation.especeTalent(i)];
    return a.choix != null && !spec ? [] : [designer('talent', a, spec, undefined, undefined, cat)]; // LDB 09 l.40 ; LDB 10 l.17
  });
}
export function speciesTalentChoiceEntries(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: AdvancementRef; options: AdvancementRef[] }[] {
  return (draftSpecies(d, cat)?.talents ?? []).flatMap((a, i) => ('of' in a ? [{ adresse: adresseDeCreation.especeTalent(i), ref: a, options: a.of }] : []));
}
/** Un Talent tiré (`TalentDEspece.tirage`) ; `auMaxi` : doublon dont le Maxi est déjà atteint (LDB 10 l.18), sans effet
 *  s'il est gardé ; `abandonne` : cédé contre une Compétence (`withTalentAbandonne`). */
export type TirageDeTalent = NonNullable<TalentDEspece['tirage']> & Pick<TalentDEspece, 'ref' | 'acquis'> & { auMaxi: boolean; abandonne: boolean };
/** Les Talents tirés (LDB 06 l.168, l.198-215) dont le jet est tombé. Utilisation : `withRandomTalentSpec` ; jet :
 *  `avecLeJetDuTalent`. */
export function speciesTalentRandomDrawn(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalent[] {
  if (!draftSpecies(d, cat)) return [];
  const partiel: Combatant = { ...probeHero(d, false, true, cat), talents: [] };
  return talentsDEspece(d, cat).talents.flatMap(({ ref, acquis, tirage, abandonne }) => {
    const auMaxi = !!tirage?.doublon && talentMaxReached(partiel, ref.id, ref.spec, cat);
    if (acquis) acquerirTalent(partiel, ref, cat);
    return tirage ? [{ ref, acquis, ...tirage, auMaxi, abandonne }] : [];
  });
}
/** Les Talents tirés dont l'utilisation reste à choisir (LDB 10 l.17 ; `withRandomTalentSpec`). */
export function tiragesSansUtilisation(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalent[] {
  return speciesTalentRandomDrawn(d, cat).filter((x) => !x.acquis && !x.abandonne);
}

/** Probe : héros partiel (caracs + talents d'espèce acquis (`speciesTalentsAcquis`) + talent de carrière + effet du signe, dans l'ordre de
 *  `heroDesChoix`) pour Maxi/additions. `charsAlloc` compose `charAdvancesAlloc` aux Caractéristiques (BFM final requis
 *  par `choixDeSortsDuBrouillon`) — n'affecte QUE les Caractéristiques du probe, pas sa sémantique pour les autres appelants
 *  (Maxi de talent, additions de carrière). ADE II 18 l.11 */
export function probeHero(d: CreatorDraft, withCareerTalent = true, charsAlloc = false, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const characteristics = draftChars(d, cat);
  const acquis: PorteurDeTalents = { characteristics, species: d.speciesId, talents: [] };
  const add = (ref: RefDesignee) => {
    acquerirTalent(acquis, ref, cat);
  };
  for (const t of speciesTalentsAcquis(d, cat)) add(t);
  if (withCareerTalent && d.careerTalent) add(d.careerTalent);
  const sp = draftSpecies(d, cat);
  if (sp) for (const { ops, adresse } of octroisDeNaissance(d.star, prisesDuBrouillon(d, cat), cat)) appliquerLesOpsDeNaissance(ops, characteristics, caracteristiquesDeLEspece(sp), (ref, k) => {
    const spec = d.specChoices[adresse(k)];
    if (ref.choix == null || spec) add(designer('talent', ref, spec, undefined, undefined, cat));
  });
  if (charsAlloc) for (const k of CHAR_KEYS) characteristics[k] += d.charAdvancesAlloc[k] ?? 0;
  return { characteristics, species: d.speciesId, talents: acquis.talents ?? [], skills: [], conditions: [], traits: traitsDesOptions(prisesDuBrouillon(d, cat)), movement: sp?.movement ?? 0 } as unknown as Combatant;
}

const competencesRetenues = memoParIdentiteEtDeps<CreatorDraft, readonly CompetenceDeCarriere[]>();
/** Compétences de carrière allouables : un emplacement par entrée du Niveau 1 (LDB 06 l.219) — `cle`
 *  indexe `d.skillAdvances` (`competencesDeCarriere`, la lecture de `createHero`) ; retenues par brouillon. */
export function careerSkillEntries(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): readonly CompetenceDeCarriere[] {
  return competencesRetenues(d, [cat], () => competencesDeCarriere(draftLevel(d, undefined, cat), probeHero(d, undefined, undefined, cat), d.specChoices, cat).filter((c) => !c.ajout));
}

/** « Répartition simple » (étape 5) : la répartition par défaut de `createHero`
 *  (`repartitionDeCarriere`). */
export function evenCareerSkillAdvances(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Record<string, number> {
  return repartitionDeCarriere(careerSkillEntries(d, cat), procedureDe(d, cat).competencesDeCarriere, cat);
}

/** Pose la « Répartition simple » (`evenCareerSkillAdvances`). */
export function withEvenCareerSkillAdvances(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  return { ...d, skillAdvances: evenCareerSkillAdvances(d, cat) };
}

/** Pose la spécialisation `spec` de la Compétence de carrière `c` (LDB 09 l.40) ; ses Augmentations
 *  suivent la Compétence désignée (`cle`). */
export function withCareerSkillSpec(d: CreatorDraft, c: CompetenceDeCarriere, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const specChoices = { ...d.specChoices };
  if (spec) specChoices[c.adresse] = spec;
  else delete specChoices[c.adresse];
  const next = { ...d, specChoices };
  const cle = careerSkillEntries(next, cat).find((e) => e.adresse === c.adresse)?.cle;
  if (!cle || cle === c.cle) return next;
  const skillAdvances = { ...d.skillAdvances };
  const adv = skillAdvances[c.cle] ?? 0;
  delete skillAdvances[c.cle];
  if (adv) skillAdvances[cle] = Math.min(plafondDeLaCompetence(d, cle, cat), (skillAdvances[cle] ?? 0) + adv);
  return { ...next, skillAdvances };
}

/** Les Compétences d'espèce (LDB 06 l.168), emplacements de `sp.skills`. */
export function speciesSkillRefs(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefASpecialisation[] {
  return (draftSpecies(d, cat)?.skills ?? []).flatMap((a) => ('id' in a ? [a] : []));
}

/** La Compétence retenue qui occupe l'emplacement d'espèce `ref` : même (id, spec) pour un emplacement
 *  fixe ; même id, hors des spécialisations fixes de la liste, pour un joker. */
function occupe(d: CreatorDraft, ref: RefASpecialisation, cat: Catalogue): (r: RefDesignee) => boolean {
  if (ref.choix == null) return (r) => r.id === ref.id && memeSpecialisation(r.spec, ref.spec);
  const fixes = speciesSkillRefs(d, cat).filter((x) => x.choix == null && x.id === ref.id).map((x) => x.spec ?? '');
  return (r) => r.id === ref.id && !fixes.includes(r.spec ?? '');
}

/** La Compétence d'espèce retenue (+5/+3) pour l'emplacement `ref`, s'il y en a une. */
export function speciesSkillPick(d: CreatorDraft, ref: RefASpecialisation, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  return [...d.speciesPlus5, ...d.speciesPlus3].find(occupe(d, ref, cat));
}

/** Palier (+5/+3/0) d'une Compétence de race dans le brouillon (LDB 06 l.168), pour l'emplacement d'espèce ou la
 *  Compétence désignée `ref`. */
export function speciesSkillTier(d: CreatorDraft, ref: RefASpecialisation, cat: Catalogue = catalogueDuProcessus()): 0 | 3 | 5 {
  const m = occupe(d, ref, cat);
  return d.speciesPlus5.some(m) ? 5 : d.speciesPlus3.some(m) ? 3 : 0;
}

/** Pose la Compétence de race `ref` au palier `tier` (0/3/5) en respectant les quotas de la procédure (LDB 06 l.168 ;
 *  CRB 008 l.59) : la retire des deux listes puis l'ajoute au palier cible si son quota a de la
 *  place — sinon renvoie le brouillon INCHANGÉ. Source unique consommée par le Stepper de l'étape 5. */
export function withSpeciesSkillTier(d: CreatorDraft, ref: RefASpecialisation, tier: 0 | 3 | 5, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const m = occupe(d, ref, cat);
  const retenue = speciesSkillPick(d, ref, cat) ?? (ref.choix == null ? designer('skill', ref, undefined, undefined, undefined, cat) : { id: ref.id });
  const plus5 = d.speciesPlus5.filter((r) => !m(r));
  const plus3 = d.speciesPlus3.filter((r) => !m(r));
  const quotas = quotasDEspece(d, cat);
  if (tier === 5) {
    if (plus5.length >= quotas.plus5) return d;
    plus5.push(retenue);
  } else if (tier === 3) {
    if (plus3.length >= quotas.plus3) return d;
    plus3.push(retenue);
  }
  return { ...d, speciesPlus5: plus5, speciesPlus3: plus3 };
}

/** Pose la répartition par défaut des Compétences de race (`speciesSkillDefaults`, LDB 06 l.168). */
export function withSpeciesSkillDefaults(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = draftSpecies(d, cat);
  if (!sp) return d;
  const { plus5, plus3 } = speciesSkillDefaults(sp, undefined, quotasDEspece(d, cat), cat);
  return { ...d, speciesPlus5: plus5, speciesPlus3: plus3 };
}

/** Pose la spécialisation `spec` de la Compétence d'espèce retenue à l'emplacement joker `ref`. */
export function withSpeciesSkillSpec(d: CreatorDraft, ref: RefASpecialisation, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const m = occupe(d, ref, cat);
  const poser = (r: RefDesignee): RefDesignee => (m(r) ? (spec ? { id: r.id, spec } : { id: r.id }) : r);
  return { ...d, speciesPlus5: d.speciesPlus5.map(poser), speciesPlus3: d.speciesPlus3.map(poser) };
}

/** Une Compétence retenue attend-elle sa spécialisation sous `cat` (joker, LDB 09 l.40) ? */
export const attendSaSpec = (r: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean => r.spec == null && estSpecialisable('skill', r.id, cat);

/** Les listes de sorts et de Prières où le brouillon choisit, une par Talent qui en donne au choix (`choixDeSorts`), sur le
 *  probe aux Augmentations gratuites et aux Talents résolus. LDB 10 l.623, l.711 ; ADE3 53 l.13 */
export const choixDeSortsDuBrouillon = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): ChoixDeSorts[] =>
  choixDeSorts(probeHero(d, true, true, cat), d.sortsChoisis, cat);

/** Le brouillon `d` dont chaque liste de sorts ou de Prières est au quota (`choixDeSortsDuBrouillon`) : ce qu'elle retient,
 *  complété des premiers qu'elle offre. */
export function withSortsParDefaut(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sortsChoisis = choixDeSortsDuBrouillon(d, cat).reduce<string[]>((choisis, l) =>
    [...choisis, ...l.retenus, ...l.offerts.filter((id) => !l.retenus.includes(id) && !choisis.includes(id)).slice(0, l.quota - l.retenus.length)], []);
  return { ...d, sortsChoisis };
}

/** Retient ou bascule le sort ou la Prière `id` : retenu, il se retire ; sinon il s'ajoute tant qu'une liste qui l'admet
 *  (`choixDeSortsDuBrouillon`) a de la place ; au-delà, le brouillon est INCHANGÉ. */
export function withSortChoisi(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const probe = probeHero(d, true, true, cat);
  const retenus = sortsRetenus(probe, d.sortsChoisis, cat);
  if (retenus.includes(id)) return { ...d, sortsChoisis: retenus.filter((x) => x !== id) };
  const sortsChoisis = sortsRetenus(probe, [...retenus, id], cat);
  return sortsChoisis.includes(id) ? { ...d, sortsChoisis } : d;
}

/** Ce qui ferme le Talent `talent` au héros partiel `probe` du brouillon `d` (`refusDeLaPrise`), `null` s'il peut le prendre. Lu par
 *  l'étape et par son offre. LDB 10 l.18 ; CRB 021 l.394 */
export function refusDuTalentVise(d: CreatorDraft, probe: Combatant, talent: RefDesignee, cat: Catalogue): RaisonDuRefus | null {
  const raison = refusDeLaPrise(probe, talent, cat);
  if (!raison) return null;
  return raison.motif === 'talentMax' ? { motif: 'maxiAtteint', talent } : { motif: 'progressionRefusee', qui: dataLabel(garanti(draftSpecies(d, cat), d.speciesId, 'espèce du brouillon').label), quoi: { talent }, raison };
}

/** Refus du Talent de carrière du brouillon, ou `null` : même lecture des emplacements du Niveau 1
 *  que `createHero` (`statutOuRefus`), puis la prise (`refusDuTalentVise`). Un brouillon restauré passe par ici avant
 *  toute construction. */
export function refusDuTalentDeCarriere(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!d.careerTalent) return { motif: 'creationInachevee', reste: 'talentDeCarriere' };
  const { id, spec } = d.careerTalent;
  if (!entreeDe('talents', id, cat)) return { motif: 'talentCarriereInconnu' };
  const levels = ligneDuBrouillon(d, cat);
  const tSlots = talentSlots(levels, 1, cat);
  switch (statutOuRefus(tSlots, {}, id, spec, [...skillSlots(levels, 1, cat), ...tSlots], cat)) {
    case 'absent': return { motif: 'talentCarriereAbsent', talent: d.careerTalent };
    case 'sansSpec': return { motif: 'talentCarriereSansSpec', talent: d.careerTalent };
    case 'nonCouvert': return { motif: 'talentCarriereNonCouvert', talent: d.careerTalent };
  }
  return refusDuTalentVise(d, probeHero(d, false, undefined, cat), d.careerTalent, cat);
}

/** Options du Talent de carrière (emplacements du Niveau 1) : les désignations proposées par un joker,
 *  ni interdites à l'espèce ni hors de son culte (`choices`, sinon `null`), la désignation portée par CET emplacement (`selected` : la sienne pour un
 *  emplacement fixe, le Talent de carrière qu'il couvre pour un joker) et son Maxi. */
export function careerTalentOptions(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { ref: RefASpecialisation; choices: RefDesignee[] | null; selected: RefDesignee | null; maxed: boolean }[] {
  const probe = probeHero(d, false, undefined, cat);
  return (draftLevel(d, undefined, cat)?.talents ?? []).flatMap((ref) => {
    if (!('id' in ref)) return [];
    const choices = ref.choix == null ? null : poolDuJoker('talent', ref, cat).map((spec) => ({ id: ref.id, spec })).filter((r) => !interditALEspece(probe, 'talent', r, cat) && !horsDuCulte(probe, r, cat));
    const t = d.careerTalent;
    const selected = !choices ? designer('talent', ref, undefined, undefined, undefined, cat) : t && choices.some((c) => refKey(c.id, c.spec) === refKey(t.id, t.spec)) ? t : null;
    return [{ ref, choices, selected, maxed: !!selected && refusDeLaPrise(probe, selected, cat) !== null }];
  });
}

/** Talent de carrière `talent`, ou aucun (LDB 06 l.219). */
export function withCareerTalent(d: CreatorDraft, talent: RefDesignee | null | undefined): CreatorDraft {
  return { ...d, careerTalent: talent ?? undefined };
}
/** Spécialisation `spec` du Talent de carrière joker `ref` (LDB 10 l.17) : il devient le Talent de carrière ; vide, le
 *  Talent de carrière tiré de ce joker se retire, un autre reste. */
export function withCareerTalentSpec(d: CreatorDraft, ref: RefASpecialisation, spec: string): CreatorDraft {
  if (spec) return withCareerTalent(d, { id: ref.id, spec });
  return d.careerTalent?.id === ref.id ? withCareerTalent(d, undefined) : d;
}
/** Le brouillon `d` au Talent de carrière que posent les défauts de la création : celui qu'il tient, tant qu'un Talent
 *  d'espèce acquis depuis ne l'a pas porté à son Maxi ; sinon la première option dont le Maxi n'est pas atteint, sans sa
 *  spécialisation quand elle est au choix (`specialisationsLibres`). LDB 06 l.219 ; LDB 10 l.17-18 */
export function withDefaultCareerTalent(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const probe = probeHero(d, false, false, cat);
  const libre = (r: RefDesignee) => !refusDeLaPrise(probe, r, cat);
  if (d.careerTalent && libre(d.careerTalent)) return d;
  const option = careerTalentOptions(d, cat).find((o) => (o.choices ? o.choices.some(libre) : !!o.selected && libre(o.selected)));
  return option ? withCareerTalent(d, option.choices ? { id: option.ref.id } : option.selected) : d;
}

/** Les spécialisations libres du Talent `cible` de `d` (le Talent de carrière, ou l'adresse d'un Talent octroyé,
 *  `utilisationsOctroyees`, ou tiré, `speciesTalentRandomDrawn`) qui attend la sienne, aucune s'il ne l'attend pas :
 *  au Talent de carrière, celles dont le Maxi n'est pas atteint ; ailleurs, celles que `d` ne possède pas, sinon
 *  toutes. LDB 10 l.17-18 */
export function specialisationsLibres(d: CreatorDraft, cible: 'talentDeCarriere' | AdresseDeCreation, cat: Catalogue = catalogueDuProcessus()): string[] {
  const probe = probeHero(d, false, false, cat);
  if (cible === 'talentDeCarriere') {
    if (!d.careerTalent || d.careerTalent.spec) return [];
    const { id } = d.careerTalent;
    return careerTalentOptions(d, cat).filter((o) => o.ref.id === id)
      .map((o) => (o.choices ?? []).flatMap(({ spec }) => (spec && !refusDeLaPrise(probe, { id, spec }, cat) ? [spec] : [])))
      .find((l) => l.length) ?? [];
  }
  const attendue = [
    ...utilisationsOctroyees(d, cat).filter((u) => !d.specChoices[u.adresse]).map((u) => ({ adresse: u.adresse, id: u.ref.id, pool: poolDuJoker('talent', u.ref, cat) })),
    ...tiragesSansUtilisation(d, cat).map((x) => ({ adresse: x.adresse, id: x.ref.id, pool: x.utilisations })),
  ].find((u) => u.adresse === cible);
  if (!attendue) return [];
  const libres = attendue.pool.filter((spec) => !probe.talents.some((x) => x.talentId === attendue.id && x.spec === spec));
  return libres.length ? libres : attendue.pool;
}

/** Le brouillon `d` à la spécialisation `spec` du Talent `cible`. LDB 10 l.17 */
export function avecLaSpecialisation(d: CreatorDraft, cible: 'talentDeCarriere' | AdresseDeCreation, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (cible === 'talentDeCarriere') return d.careerTalent ? withCareerTalent(d, { id: d.careerTalent.id, spec }) : d;
  return utilisationsOctroyees(d, cat).some((u) => u.adresse === cible) ? withGrantedTalentSpec(d, cible, spec) : withRandomTalentSpec(d, cible, spec);
}

// ── 5) Possessions ──
/** Statut d'un brouillon dont aucun Niveau n'est encore choisi : il ne gagne rien (`draftWealth`). */
const STATUT_SANS_NIVEAU: Status = { tier: 'bronze', standing: 0 };

/** Le Statut du niveau `niveau` de la carrière choisie, le premier par défaut, ou `STATUT_SANS_NIVEAU`. */
export function draftStatus(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): Status {
  const lvl = draftLevel(d, niveau, cat);
  return lvl ? lvl.statut : STATUT_SANS_NIVEAU;
}
/** La bourse au Statut du niveau `niveau` (le premier par défaut ; le niveau atteint d'un héros qui entre au-delà,
 *  ZI 52 l.5-9) : les premières faces tombées (`facesDeLaBourse`), autant que ce Statut a de dés, et leur montant, terme
 *  fixe de la procédure compris ; `null` s'il en manque. LDB 06 l.258-264 ; CRB 016 l.15-21 */
export function draftWealth(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): TirageDeRichesse | null {
  const statut = draftStatus(d, niveau, cat);
  const { de: { n }, unite } = gainDeStatut(statut.tier, statut.standing);
  return d.facesDeLaBourse.length < n ? null : richesseAuxFaces(statut, d.facesDeLaBourse.slice(0, n), procedureDe(d, cat).richesse[unite]);
}

/** Il manque au brouillon `d` un dé de sa bourse au Statut du niveau `niveau` (`draftWealth`), ou celui d'une de ses
 *  dotations (`desDesDotations`). LDB 06 l.236, l.258-264 */
export const ilManqueUnDe = (d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): boolean =>
  draftWealth(d, niveau, cat) === null || desDesDotations(d, cat).some(({ adresse }) => d.jetsDesDotations?.[adresse] === undefined);

/** Le brouillon `d` qui fonde l'Entreprise de départ `e`, ou aucune (`null`). ADE3 06 l.20 */
export function withEntrepriseDeDepart(d: CreatorDraft, e: EntrepriseDeDepart | null): CreatorDraft {
  const { entrepriseDeDepart: _, ...sans } = d;
  return e ? { ...sans, entrepriseDeDepart: e } : sans;
}

/** La richesse de départ du brouillon `d`, sa bourse tombée au Statut du niveau `niveau` (`draftWealth`), l'apport de son
 *  Entreprise de départ débité. ADE3 06 l.20 ; LDB 06 l.262 */
export function richesseDeDepart(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): Money {
  const { montant } = garanti(draftWealth(d, niveau, cat), niveau, 'bourse tombée');
  return d.entrepriseDeDepart ? fromBrass(toBrass(montant) - d.entrepriseDeDepart.apport) : montant;
}

/** Refus de l'Entreprise de départ `e` du brouillon `d` : un apport que sa bourse tirée ne couvre pas, le prérequis de son
 *  premier niveau que ne remplit pas son héros, puis le refus de l'Entreprise (`refusDeLEntrepriseDeDepart`). ADE3 06 l.20, l.24 ;
 *  ADE3 17 l.49 */
export function refusDeLEntrepriseDuBrouillon(d: CreatorDraft, e: EntrepriseDeDepart, cat: Catalogue): RaisonDuRefus | null {
  const prerequis = niveauQuiSuit({}, entreeDe('lieuxServices', e.sorte, cat)?.niveaux)?.prerequis;
  if (prerequis && !evalCondition(prerequis, { flags: {}, gameTime: 0, party: [probeHero(d, false, true, cat)] }, cat)) return { motif: 'prerequisNonRempli' };
  return e.apport > toBrass(garanti(draftWealth(d, 1, cat), d.careerId, 'bourse tombée').montant)
    ? { motif: 'apportHorsRichesse', cout: fromBrass(e.apport) }
    : refusDeLEntrepriseDeDepart(e, cat);
}

/** Les dotations à dés du brouillon, emplacements tranchés, chacune à son adresse (`resolveTrappingChoices`) avec les dés de
 *  son nombre, de sa valeur ou de sa somme. LDB 06 l.236 ; CRB 016 l.9-11 */
export function desDesDotations(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: TrappingRef; de: DiceSpec }[] {
  return resolveTrappingChoices(dotationsDuBrouillon(d, cat), d.trappingChoices ?? {}, cat).flatMap(({ adresse, ref }) => {
    const des: DiceSpec[] = [];
    resoudreLesDotations([ref], (de) => des.push(de));
    return des.map((de) => ({ adresse, ref, de }));
  });
}

/** Libellés des emplacements de dotation du Niveau 1 que le joueur n'a pas tranchés
 *  (`emplacementTranche`) — gate de `validateStep('trappings')`. */
export function unresolvedTrappingSlots(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): string[] {
  if (!draftLevel(d, 1, cat)) return [];
  return emplacementsDeDotation(dotationsDuBrouillon(d, cat), cat)
    .filter((e) => estEmplacementRacine(e) && !emplacementTranche(e, d.trappingChoices ?? {}, cat))
    .map((e) => trappingRefLabel(e.ref, cat));
}

/** Les points d'espèce de la Compétence de clé `cle` (`cleDeCompetence`) : +5, +3 ou 0. LDB 06 l.168 ; CRB 008 l.59 */
function pointsDEspece(d: CreatorDraft, cle: string): number {
  const tenue = (r: RefDesignee) => refKey(r.id, r.spec) === cle;
  return d.speciesPlus5.some(tenue) ? 5 : d.speciesPlus3.some(tenue) ? 3 : 0;
}
/** Le plafond des Augmentations de carrière de la Compétence de clé `cle` : le plafond du barème, moins ses points
 *  d'espèce quand il se lit sur le total. LDB 06 l.219 ; CRB 015 l.29 */
export function plafondDeLaCompetence(d: CreatorDraft, cle: string, cat: Catalogue): number {
  const { plafond, plafondAvecLEspece } = procedureDe(d, cat).competencesDeCarriere;
  return plafondAvecLEspece ? plafond - pointsDEspece(d, cle) : plafond;
}
