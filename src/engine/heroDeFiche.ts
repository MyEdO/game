/**
 * LE HÉROS D'UNE FICHE IMPRIMÉE (prétiré officiel) : Caractéristiques, Compétences, Talents, possessions, sorts et
 * parcours de carrière tels que la fiche les imprime, assemblés sans tirage par `assemblerLeHeros`.
 */
import type { Combatant, Characteristics, CharKey, HeroDetails, ItemInstance, SkillInstance, TalentInstance } from './types';
import { CHAR_KEYS } from './types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { ObjetDeCatalogue } from '../data/schemas/grammaire/reference';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { predictionEcrite } from './acquisitionTalents';
import { acquerirTalent, refusDeLaPrise, freeSlotFor, refKey, skillSlots, talentSlots, talentSlotsUpTo, type PorteurDeTalents } from './careerSlots';
import {
  assemblerLeHeros,
  augmenterLaCompetence,
  poseDeLaVariante,
  tailleDuHeros,
  type CreateHeroOptions,
  type ReferenceDeVariante,
} from './character';
import { garanti } from '../lib/garanti';
import { texteDeLaFaute, type FauteDeDonnee } from './fauteDeDonnee';
import { carriereActuelle, designationsDeCarriere, refusDuParcours, talentsDuParcours, type ParcoursDeCarriere } from './pnjDeCarriere';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { customTrapping } from './items/don';
import { inventaireDesDotations } from './items/armesDuPorteur';
import { type DotationResolue } from './items/dotations';
import { talentCharBonusById } from './talentEffects';
import { apportsDesTalents } from './talentsPossedes';
import type { FabriqueDId } from './fabriqueDId';
import { tableTotale } from '../lib/tableTotale';
import { porteurDeLEspece } from './trappingChoices';
import { priseDeLOption, reposerLesOptions, sujetDesOptions, type PriseDOption, type ReferenceDOption } from './optionsDeCreation';
import { cleDeProgression, especeDuModele } from './modeleDeProgression';
import { sansCaracteristique } from './caracteristiqueInexistante';

/** Une fiche de héros imprimée, en ids. */
export interface FicheDeHeros {
  /** Le modèle de progression du héros (`Combatant.progression`), sous lequel la fiche se lit. #6129 */
  progression?: Combatant['progression'];
  speciesId: string;
  /** Chaque carrière au Niveau atteint, dans l'ordre du parcours : la dernière est la carrière actuelle. */
  parcours: Pick<ParcoursDeCarriere, 'carrieres'>;
  id: string;
  label: string;
  /** La ligne « Initiales » imprimée : les +N des Talents y sont déjà comptés. */
  initiales: Characteristics;
  /** La ligne « Augmentation ». */
  charAdvances: Partial<Record<CharKey, number>>;
  skills: readonly (RefDesignee & { advances: number })[];
  talents: readonly (RefDesignee & { times: number; prediction?: string })[];
  /** Possessions, chacune à sa quantité imprimée : un objet du catalogue avec ses Atouts attachés, ou la ligne de la
   *  fiche hors catalogue. */
  trappings: readonly ((Pick<ObjetDeCatalogue, 'id' | 'spec' | 'qualities' | 'place'> | { texte: string }) & { qte: number })[];
  /** Tous les sorts de la fiche, Bénédictions comprises. */
  spells: readonly string[];
  /** Les Domaines sous lesquels il les retient (`Combatant.sortsParDomaine`). HEPG 35 l.27 */
  sortsParDomaine?: Combatant['sortsParDomaine'];
  fate: number;
  resilience: number;
  /** Absente : un PNJ créé façon PJ, qui n'en gagne ni n'en dépense. */
  xp?: number;
  motivation?: Combatant['motivation'];
  details?: HeroDetails;
  apparence?: CreateHeroOptions['apparence'];
  /** La variante d'espèce (`poseDeLaVariante`), seule source de ce qu'elle apporte. #6003 */
  variante?: ReferenceDeVariante;
  /** Les options de création prises (`reposerLesOptions`). #7492 */
  options?: readonly ReferenceDOption[];
}

/** Les désignations des emplacements « (Au choix) » de chaque carrière du parcours de `fiche`, aux Niveaux atteints : ses
 *  Compétences (`designationsDeCarriere`), et ses Talents au premier Niveau qui les offre (`talentsDuParcours`). */
function designationsDeLaFiche(fiche: FicheDeHeros, cat: Catalogue): Combatant['careerSlotChoices'] {
  const { carrieres } = fiche.parcours;
  const talents = fiche.talents.map(({ id, spec }) => ({ id, spec }));
  const { niveaux } = talentsDuParcours({ carrieres, talentsDeCarriere: tableTotale(Object.keys(carrieres), () => talents) }, cat);
  const out: NonNullable<Combatant['careerSlotChoices']> = {};
  for (const [carriere, niveau] of Object.entries(carrieres)) {
    const levels = ligneDuHeros({ species: fiche.speciesId }, carriere, cat);
    const { designations } = designationsDeCarriere(levels, niveau, fiche.skills, cat);
    const tous = [...skillSlots(levels, niveau, cat), ...talentSlotsUpTo(levels, niveau, cat)];
    niveaux[carriere].forEach(({ niveau: n, choisis }) => {
      for (const r of choisis) {
        const slot = freeSlotFor(talentSlots(levels, n, cat), designations, r.id, r.spec, tous, cat);
        if (slot) designations[slot.key] = refKey(r.id, r.spec);
      }
    });
    if (Object.keys(designations).length) out[carriere] = designations;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Les objets des possessions de `fiche`, nés pour son porteur `porteur` : ceux du catalogue par `inventaireDesDotations`,
 *  chaque ligne hors catalogue en objet sans stats (`customTrapping`), autant de fois que sa quantité. */
function inventaireDeLaFiche(fiche: FicheDeHeros, porteur: Parameters<typeof contexteDeNaissanceDObjet>[0], idNeuf: FabriqueDId, cat: Catalogue): ItemInstance[] {
  const catalogue: DotationResolue[] = [];
  const horsCatalogue: string[] = [];
  for (const { qte, ...p } of fiche.trappings) {
    if ('texte' in p) horsCatalogue.push(...Array<string>(qte).fill(p.texte));
    else catalogue.push({ ref: p, n: qte });
  }
  return [
    ...inventaireDesDotations(catalogue, idNeuf, contexteDeNaissanceDObjet(porteur, cat), undefined, cat),
    ...horsCatalogue.map((texte) => customTrapping(texte, idNeuf)),
  ];
}

/** L'espèce de la fiche `fiche` sous son modèle de progression (`cleDeProgression`). #6003 ; #6129 */
export const especeDeLaFiche = (fiche: Pick<FicheDeHeros, 'speciesId' | 'progression'>, cat: Catalogue) => especeDuModele(cleDeProgression(fiche), fiche.speciesId, cat);

const FAUTE_DE_LA_PRISE = {
  interditALEspece: 'ficheTalentInterditALEspece',
  horsDuCulte: 'ficheTalentInterditALEspece',
  talentMax: 'ficheTalentAuDelaDuMaxi',
  incompatible: 'ficheTalentIncompatible',
} as const satisfies Record<NonNullable<ReturnType<typeof refusDeLaPrise>>['motif'], FauteDeDonnee['motif']>;

/** Ce que `heroDeFiche` juge de la fiche : son espèce, sa variante offerte (`poseDeLaVariante`), son parcours
 *  (`refusDuParcours`) et ses options offertes (`priseDeLOption`), puis ses Talents, chacun jugé par `refusDeLaPrise`. */
type FicheJugee = Pick<FicheDeHeros, 'progression' | 'speciesId' | 'parcours' | 'initiales' | 'charAdvances' | 'talents' | 'variante' | 'options'>;

/** Les Caractéristiques stockées et les Talents acquis de `fiche`, ou la faute qui la refuse. */
function acquisDeLaFiche(fiche: FicheJugee, cat: Catalogue): { characteristics: Characteristics; talents: TalentInstance[]; prises: PriseDOption[] } | { refus: FauteDeDonnee } {
  const espece = especeDeLaFiche(fiche, cat);
  if (!espece) return { refus: { motif: 'ficheEspeceInconnue', espece: fiche.speciesId } };
  if (fiche.variante && !poseDeLaVariante(espece, fiche.variante, cat)) return { refus: { motif: 'ficheVarianteNonOfferte', variante: fiche.variante.facultatif } };
  const refus = refusDuParcours(fiche.parcours, porteurDeLEspece(espece, cat), cat);
  if (refus) return { refus };
  const prises: PriseDOption[] = [];
  if (fiche.options?.length) {
    const sujet = sujetDesOptions({ speciesId: fiche.speciesId, careerId: Object.keys(fiche.parcours.carrieres)[0] }, cat);
    for (const ref of fiche.options) {
      const prise = priseDeLOption(ref, sujet, cat);
      if (!prise) return { refus: { motif: 'ficheOptionNonOfferte', option: ref.id } };
      prises.push(prise);
    }
  }

  const absente = CHAR_KEYS.find((k) => (fiche.initiales[k] || fiche.charAdvances[k]) && sansCaracteristique({ species: fiche.speciesId }, k, cat));
  if (absente) return { refus: { motif: 'ficheCaracteristiqueInexistante', ref: absente } }; // LDB 77 l.107
  // Les Initiales imprimées comptent déjà les `charMod` des Talents (EDOC 145 l.449) : retirés AVANT l'acquisition, dont le
  // Maxi (LDB 10 l.17) les relit par `caracDeProfil`.
  const characteristics = { ...fiche.initiales };
  for (const k of CHAR_KEYS) characteristics[k] += fiche.charAdvances[k] ?? 0;
  const { caracteristiques: apports } = apportsDesTalents(fiche.talents.map((t) => ({ talentId: t.id, times: t.times })), cat);
  for (const k of CHAR_KEYS) if (!sansCaracteristique({ species: fiche.speciesId }, k, cat)) characteristics[k] -= apports[k] ?? 0;
  const porteur: PorteurDeTalents = { characteristics, species: fiche.speciesId, talents: [] };
  const charModEnTete = [...fiche.talents].sort((a, b) => Number(talentCharBonusById(b.id, cat) !== null) - Number(talentCharBonusById(a.id, cat) !== null));
  const rang = (id: string, spec?: string): number => fiche.talents.findIndex((t) => refKey(t.id, t.spec) === refKey(id, spec));
  for (const t of charModEnTete) {
    for (let i = 0; i < t.times; i++) {
      const refus = refusDeLaPrise(porteur, t, cat);
      if (refus) return { refus: { motif: FAUTE_DE_LA_PRISE[refus.motif], ref: refKey(t.id, t.spec) } }; // LDB 10 l.18 ; CRB 021 l.394
      acquerirTalent(porteur, t, cat);
    }
  }
  return { characteristics, prises, talents: [...(porteur.talents ?? [])].sort((a, b) => rang(a.talentId, a.spec) - rang(b.talentId, b.spec)) };
}

/** La faute qui refuse la fiche `fiche` sous `cat` (`acquisDeLaFiche`), `undefined` si `heroDeFiche` l'assemble. */
export function refusDeLaFiche(fiche: FicheJugee, cat: Catalogue = catalogueDuProcessus()): FauteDeDonnee | undefined {
  const acquis = acquisDeLaFiche(fiche, cat);
  return 'refus' in acquis ? acquis.refus : undefined;
}

/** Le héros de la fiche imprimée `fiche`, sans aucun tirage ; `idNeuf` forge les uids de ses objets. Les
 *  Caractéristiques stockées sont les Initiales sans les `charMod` des Talents (`apportsDesTalents`), Augmentations
 *  comprises (LDB 06 l.147) ; lève sur la faute de `refusDeLaFiche`. */
export function heroDeFiche(fiche: FicheDeHeros, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const acquis = acquisDeLaFiche(fiche, cat);
  if ('refus' in acquis) throw new Error(`Fiche « ${fiche.id} » : ${texteDeLaFaute(acquis.refus)}`);
  const { characteristics, talents, prises } = acquis;
  const espece = especeDeLaFiche(fiche, cat)!;
  const actuelle = carriereActuelle(fiche.parcours)!;

  const skills: SkillInstance[] = [];
  for (const s of fiche.skills) augmenterLaCompetence(skills, s, s.advances, cat);
  const variante = fiche.variante && garanti(poseDeLaVariante(espece, fiche.variante, cat), fiche.variante.facultatif, 'variante offerte');
  const porteur = { species: fiche.speciesId, career: actuelle.id, size: tailleDuHeros(espece, talents, variante, cat), talents };

  const hero = assemblerLeHeros({
    espece: structuredClone(espece), // #2097
    progression: fiche.progression,
    career: actuelle.id,
    careerLevel: actuelle.niveau,
    careerHistory: { ...fiche.parcours.carrieres },
    id: fiche.id,
    label: fiche.label,
    characteristics,
    charAdvances: { ...fiche.charAdvances },
    talents,
    skills,
    items: inventaireDeLaFiche(fiche, porteur, idNeuf, cat),
    careerSlotChoices: designationsDeLaFiche(fiche, cat),
    reserves: { fate: fiche.fate, resilience: fiche.resilience },
    spells: fiche.spells,
    ...(fiche.sortsParDomaine ? { sortsParDomaine: fiche.sortsParDomaine } : {}),
    xp: fiche.xp ?? 0,
    details: fiche.details,
    motivation: fiche.motivation,
    apparence: fiche.apparence,
    variante,
  }, cat);
  Object.assign(hero, predictionEcrite(fiche.talents));
  reposerLesOptions(hero, prises, idNeuf, cat);
  return hero;
}
