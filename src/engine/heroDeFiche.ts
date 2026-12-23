/**
 * LE HÉROS D'UNE FICHE IMPRIMÉE (prétiré officiel) : Caractéristiques, Compétences, Talents, possessions, sorts et
 * parcours de carrière tels que la fiche les imprime, assemblés par `assemblerLeHeros` ; seule la pose de la mutation
 * d'une variante d'espèce prend un flux, déterministe, nommé par l'id de la fiche (#6003).
 */
import type { Combatant, Characteristics, CharKey, HeroDetails, ItemInstance, SkillInstance, TalentInstance } from './types';
import { CHAR_KEYS } from './types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { ObjetDeCatalogue } from '../data/schemas/grammaire/reference';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { acquerirTalent, talentFerme, freeSlotFor, refKey, skillSlots, talentSlots, talentSlotsUpTo, type PorteurDeTalents } from './careerSlots';
import {
  assemblerLeHeros,
  augmenterLaCompetence,
  fluxDeCreation,
  poseDeLaVariante,
  tailleDuHeros,
  type CreateHeroOptions,
  type ReferenceDeVariante,
} from './character';
import { hashSeed } from './dice';
import { garanti } from '../lib/garanti';
import { texteDeLaFaute, type FauteDeDonnee } from './fauteDeDonnee';
import { carriereActuelle, designationsDeCarriere, refusDuParcours, talentsDuParcours, type ParcoursDeCarriere } from './pnjDeCarriere';
import { contexteDeNaissanceDObjet, customTrapping, inventaireDesDotations, type DotationResolue } from './items';
import { baseWithTalents, talentCharBonusById } from './talentEffects';
import type { FabriqueDId } from './fabriqueDId';
import { tableTotale } from '../lib/tableTotale';
import { porteurDeLEspece } from './trappingChoices';
import { cleDeProgression, especeDuModele } from './modeleDeProgression';

/** Une fiche de héros imprimée, en ids. */
export interface FicheDeHeros {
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
  talents: readonly (RefDesignee & { times: number })[];
  /** Possessions, chacune à sa quantité imprimée : un objet du catalogue avec ses Atouts attachés, ou la ligne de la
   *  fiche hors catalogue. */
  trappings: readonly ((Pick<ObjetDeCatalogue, 'id' | 'spec' | 'qualities'> | { text: string }) & { qte: number })[];
  /** Tous les sorts de la fiche, Bénédictions comprises. */
  spells: readonly string[];
  fate: number;
  resilience: number;
  /** Absente : un PNJ créé façon PJ, qui n'en gagne ni n'en dépense. */
  xp?: number;
  motivation?: string;
  details?: HeroDetails;
  apparence?: CreateHeroOptions['apparence'];
  /** La variante d'espèce (`poseDeLaVariante`), seule source de ce qu'elle apporte. #6003 */
  variante?: ReferenceDeVariante;
}

/** Les désignations des emplacements « (Au choix) » de chaque carrière du parcours de `fiche`, Niveaux 1 à N : ses
 *  Compétences (`designationsDeCarriere`), et ses Talents au premier Niveau qui les offre (`talentsDuParcours`). */
function designationsDeLaFiche(fiche: FicheDeHeros, cat: Catalogue): Combatant['careerSlotChoices'] {
  const { carrieres } = fiche.parcours;
  const talents = fiche.talents.map(({ id, spec }) => ({ id, spec }));
  const { niveaux } = talentsDuParcours({ carrieres, talentsDeCarriere: tableTotale(Object.keys(carrieres), () => talents) }, cat);
  const out: NonNullable<Combatant['careerSlotChoices']> = {};
  for (const [carriere, niveau] of Object.entries(carrieres)) {
    const levels = levelsForCareer(carriere, cat);
    const { designations } = designationsDeCarriere(carriere, niveau, fiche.skills, cat);
    const tous = [...skillSlots(levels, niveau, cat), ...talentSlotsUpTo(levels, niveau, cat)];
    niveaux[carriere].forEach(({ choisis }, i) => {
      for (const r of choisis) {
        const slot = freeSlotFor(talentSlots(levels, i + 1, cat), designations, r.id, r.spec, tous, cat);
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
    if ('text' in p) horsCatalogue.push(...Array<string>(qte).fill(p.text));
    else catalogue.push({ ref: p, n: qte });
  }
  return [
    ...inventaireDesDotations(catalogue, idNeuf, contexteDeNaissanceDObjet(porteur, cat), undefined, cat),
    ...horsCatalogue.map((texte) => customTrapping(texte, idNeuf)),
  ];
}

/** L'espèce de la fiche `fiche` sous le modèle d'un héros sans progression (`cleDeProgression`), que `heroDeFiche`
 *  assemble : la fiche ne porte pas le sien. #6003 */
export const especeDeLaFiche = (fiche: Pick<FicheDeHeros, 'speciesId'>, cat: Catalogue) => especeDuModele(cleDeProgression({}), fiche.speciesId, cat);

/** Ce que `heroDeFiche` juge de la fiche : son espèce, sa variante offerte (`poseDeLaVariante`) et son parcours
 *  (`refusDuParcours`), puis ses Talents, chacun ouvert à sa race et sous son Maxi (`talentFerme`). */
type FicheJugee = Pick<FicheDeHeros, 'speciesId' | 'parcours' | 'initiales' | 'charAdvances' | 'talents' | 'variante'>;

/** Les Caractéristiques stockées et les Talents acquis de `fiche`, ou la faute qui la refuse. */
function acquisDeLaFiche(fiche: FicheJugee, cat: Catalogue): { characteristics: Characteristics; talents: TalentInstance[] } | { refus: FauteDeDonnee } {
  const espece = especeDeLaFiche(fiche, cat);
  if (!espece) return { refus: { motif: 'ficheEspeceInconnue', espece: fiche.speciesId } };
  if (fiche.variante && !poseDeLaVariante(espece, fiche.variante, cat)) return { refus: { motif: 'ficheVarianteNonOfferte', variante: fiche.variante.facultatif } };
  const refus = refusDuParcours(fiche.parcours, porteurDeLEspece(espece, cat), cat);
  if (refus) return { refus };

  // Les Initiales imprimées comptent déjà les `charMod` des Talents (EDOC 16 l.494) : retirés AVANT l'acquisition, dont le
  // Maxi (LDB 10 l.17) les relit par `baseWithTalents`.
  const characteristics = { ...fiche.initiales };
  for (const k of CHAR_KEYS) characteristics[k] += fiche.charAdvances[k] ?? 0;
  const imprimes = { characteristics: { ...characteristics }, talents: fiche.talents.map((t) => ({ talentId: t.id, ...(t.spec ? { spec: t.spec } : {}), times: t.times })) };
  for (const k of CHAR_KEYS) characteristics[k] -= baseWithTalents(imprimes, k, cat) - imprimes.characteristics[k];
  const porteur: PorteurDeTalents = { characteristics, species: fiche.speciesId, talents: [] };
  const charModEnTete = [...fiche.talents].sort((a, b) => Number(talentCharBonusById(b.id, cat) !== null) - Number(talentCharBonusById(a.id, cat) !== null));
  const rang = (id: string, spec?: string): number => fiche.talents.findIndex((t) => refKey(t.id, t.spec) === refKey(id, spec));
  for (const t of charModEnTete) {
    for (let i = 0; i < t.times; i++) {
      const ferme = talentFerme(porteur, t.id, t.spec, cat);
      if (ferme) return { refus: { motif: ferme === 'raceFermee' ? 'ficheTalentFermeALaRace' : 'ficheTalentAuDelaDuMaxi', ref: refKey(t.id, t.spec) } }; // LDB 10 l.18
      acquerirTalent(porteur, t, cat);
    }
  }
  return { characteristics, talents: [...(porteur.talents ?? [])].sort((a, b) => rang(a.talentId, a.spec) - rang(b.talentId, b.spec)) };
}

/** La faute qui refuse la fiche `fiche` sous `cat` (`acquisDeLaFiche`), `undefined` si `heroDeFiche` l'assemble. */
export function refusDeLaFiche(fiche: FicheJugee, cat: Catalogue = catalogueDuProcessus()): FauteDeDonnee | undefined {
  const acquis = acquisDeLaFiche(fiche, cat);
  return 'refus' in acquis ? acquis.refus : undefined;
}

/** Le héros de la fiche imprimée `fiche`, sans aucun tirage ; `idNeuf` forge les uids de ses objets. Les
 *  Caractéristiques stockées sont les Initiales sans les `charMod` des Talents (`baseWithTalents`), Augmentations
 *  comprises (LDB 05 l.463) ; lève sur la faute de `refusDeLaFiche`. */
export function heroDeFiche(fiche: FicheDeHeros, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const acquis = acquisDeLaFiche(fiche, cat);
  if ('refus' in acquis) throw new Error(`Fiche « ${fiche.id} » : ${texteDeLaFaute(acquis.refus)}`);
  const { characteristics, talents } = acquis;
  const espece = especeDeLaFiche(fiche, cat)!;
  const actuelle = carriereActuelle(fiche.parcours)!;

  const skills: SkillInstance[] = [];
  for (const s of fiche.skills) augmenterLaCompetence(skills, s, s.advances, cat);
  const variante = fiche.variante && garanti(poseDeLaVariante(espece, fiche.variante, cat), fiche.variante.facultatif, 'variante offerte');
  const porteur = { species: fiche.speciesId, career: actuelle.id, size: tailleDuHeros(talents, variante, cat) };

  return assemblerLeHeros({
    espece: structuredClone(espece), // #2097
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
    xp: fiche.xp ?? 0,
    details: fiche.details,
    motivation: fiche.motivation,
    apparence: fiche.apparence,
    ...(variante ? {
      variante: {
        pose: variante,
        flux: fluxDeCreation(hashSeed(fiche.id), 'variante', 'mutation', 'pose'),
      },
    } : {}),
  }, cat);
}
