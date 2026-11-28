/**
 * LA CRÉATION D'UN HÉROS VUE PAR UN HÔTE (#3328) : les pages de l'assistant (`stepIds`, l'étape des Compétences en ses
 * trois sous-écrans), chacune en rubriques publiées en données (un geste et ce qu'il tire, un jet tombé, un choix, ce
 * qu'il règle et ses options, une valeur), que l'hôte compose (#4574), et les gestes du brouillon que ses rubriques
 * jouent : chacun une transition pure de `brouillon.ts`, nommée, ses arguments en JSON (`GESTES_DU_BROUILLON`). AGENTIVITÉ (`brouillon.ts`) : un tirage n'est
 * qu'un geste tant que le joueur ne l'a pas fait ; son résultat ne se dit qu'après.
 */
import {
  apercuDuHeros, careerCharKeys, careerSkillEntries, carrieresOffertes, careerTalentOptions, careerXp, careerXpDuProchainJet, charRolls, charsXp, choixDesYeux,
  charsXpDeLaMethode, coastalSwapAvailable, draftChars, draftLevel, draftSpecies, draftPorteur, draftWealth, newDraft, pettySpellQuota, probeHero, repartition,
  rerollDraftChars, rerollDraftTalent, rollDraftCareer, rollDraftChars, rollDraftDetails, rollDraftName, rollDraftSpecies, rollDraftStar,
  rollDraftTalents, rollDraftWealth, skillsSubDone, skillsSubMessage, speciesSkillPick, speciesSkillRefs, speciesSkillTier,
  speciesTalentChoiceEntries, speciesTalentFixedEntries, speciesTalentRandomTables, speciesTalentRandomDrawn, speciesXp, starXp, stepIds, tirerLaVariante,
  valeurDuCompteur, bornesDuCompteur, validateStep, withAssignment, withCareer, withCareerSkillSpec, withCareerTalent, withCharMode,
  withCoastalSwap, withCompteur, withCouleurDesYeux, withEvenCareerSkillAdvances, withIgnoreRestrictions, withPettySpellToggled,
  withRandomTalentSpec, withSexe, withSpecies, withSpeciesSkillDefaults, withSpeciesSkillSpec, withSpeciesSkillTier, withSpeciesTalentChoice,
  withStar, withTrappingChoice, xpTotal,
  type CharMode, type Compteur, type CreatorDraft, type SkillsSub, type StepId,
} from './brouillon';
import {
  advancementLabel, careerLabelFor, classes, dataLabel, libelleDeCouleur,
  findBookById, findCareerById, findSpellById, findStarById, findTalentById, libelleDeClasse, offreDuJet, refLabel, species, specLabel, starDie, stars, tableDeCarrieres, tableDeTalents, varianteDe,
  trappingRefLabel, type AdvancementRef, type SpeciesData,
} from '../../data';
import { CHAR_KEYS, type CharKey, type CouleurDePersonnage, type ReferenceDeCouleur } from '../../engine/types';
import { MAX_ADV_PER_SKILL, cleDOption, libreDEspece, poolDuJoker } from '../../engine/character';
import { randomSpeciesTable, speciesAllowed, XP_CAREER_FIRST, XP_SPECIES_ACCEPTED, XP_STAR_ROLLED } from '../../engine/creation';
import { refKey, talentMaxReached } from '../../engine/careerSlots';
import { effectiveChar } from '../../engine/characteristics';
import type { Money } from '../../engine/money';
import { hashSeed, type DiceSpec } from '../../engine/dice';
import {
  atoutChoisi,
  brancheChoisie,
  dotationsDuHeros,
  emplacementsDeDotation,
  estEmplacementRacine,
  idChoisi,
  libelleDeLaValeur,
  sousEmplacementActif,
  valeursDeLEmplacement,
  type ChoixDeDotation,
  type EmplacementDeDotation,
  type PorteurDArme,
} from '../../engine/trappingChoices';
import type { AdresseDeCreation } from '../../engine/adresseDeCreation';
import { idsDeLaSousListe, type RefASpecialisation, type RefDesignee } from '../../data/schemas/grammaire/ref';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { sexeSchema, type Sexe } from '../../data/schemas/grammaire/valeurs';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';

/** Les gestes du brouillon, par nom : chacun une transition pure de `brouillon.ts`, ses arguments en JSON. */
const GESTES_DU_BROUILLON = {
  tirerLEspece: (d: CreatorDraft) => rollDraftSpecies(d),
  espece: (d: CreatorDraft, id: string) => withSpecies(d, id),
  tirerLaCarriere: (d: CreatorDraft) => rollDraftCareer(d),
  tirerLaVariante: (d: CreatorDraft, jet: number) => tirerLaVariante(d, jet),
  carriere: (d: CreatorDraft, id: string) => withCareer(d, id),
  restrictions: (d: CreatorDraft, ignorees: boolean) => withIgnoreRestrictions(d, ignorees),
  cotiers: (d: CreatorDraft, cotiers: boolean) => withCoastalSwap(d, cotiers),
  methode: (d: CreatorDraft, mode: CharMode) => withCharMode(d, mode),
  tirerLesCaracteristiques: (d: CreatorDraft) => rollDraftChars(d),
  relancerLesCaracteristiques: (d: CreatorDraft) => rerollDraftChars(d),
  assigner: (d: CreatorDraft, k: CharKey, jet: number) => withAssignment(d, k, jet),
  compteur: (d: CreatorDraft, c: Compteur, v: number) => withCompteur(d, c, v),
  tirerLeSigne: (d: CreatorDraft) => rollDraftStar(d),
  signe: (d: CreatorDraft, id: string) => withStar(d, id),
  competencesDEspece: (d: CreatorDraft) => withSpeciesSkillDefaults(d),
  palier: (d: CreatorDraft, ref: RefASpecialisation, palier: 0 | 3 | 5) => withSpeciesSkillTier(d, ref, palier),
  specialiteDEspece: (d: CreatorDraft, ref: RefASpecialisation, spec: string) => withSpeciesSkillSpec(d, ref, spec),
  competencesDeCarriere: (d: CreatorDraft) => withEvenCareerSkillAdvances(d),
  specialiteDeCarriere: (d: CreatorDraft, adresse: AdresseDeCreation, spec: string) => withCareerSkillSpec(d, careerSkillEntries(d).find((c) => c.adresse === adresse)!, spec),
  talentDEspece: (d: CreatorDraft, adresse: AdresseDeCreation, option: AdvancementRef) => withSpeciesTalentChoice(d, adresse, option),
  tirerLesTalents: (d: CreatorDraft) => rollDraftTalents(d),
  relancerLeTalent: (d: CreatorDraft, adresse: AdresseDeCreation) => rerollDraftTalent(d, adresse),
  utilisation: (d: CreatorDraft, adresse: AdresseDeCreation, spec: string) => withRandomTalentSpec(d, adresse, spec),
  talentDeCarriere: (d: CreatorDraft, talent: RefDesignee) => withCareerTalent(d, talent),
  sortMineur: (d: CreatorDraft, id: string) => withPettySpellToggled(d, id),
  tirerLaBourse: (d: CreatorDraft) => rollDraftWealth(d),
  dotation: (d: CreatorDraft, adresse: AdresseDeCreation, v: number | string) => withTrappingChoice(d, adresse, v),
  sexe: (d: CreatorDraft, sexe: Sexe) => withSexe(d, sexe),
  tirerUnNom: rollDraftName,
  tirerLePhysique: (d: CreatorDraft) => rollDraftDetails(d),
  couleurDesYeux: (d: CreatorDraft, rang: 0 | 1, id: string | null) => withCouleurDesYeux(d, rang, id),
} satisfies Record<string, (d: CreatorDraft, ...args: never[]) => CreatorDraft>;

type Gestes = typeof GESTES_DU_BROUILLON;
type ArgumentsDu<N extends keyof Gestes> = Gestes[N] extends (d: CreatorDraft, ...args: infer A) => CreatorDraft ? A : never;

/** Un geste du brouillon : le nom d'une transition de `GESTES_DU_BROUILLON` et ses arguments. */
export type GesteDuBrouillon = { [N in keyof Gestes]: { geste: N; args: ArgumentsDu<N> } }[keyof Gestes];

const geste = <N extends keyof Gestes>(nom: N, ...args: ArgumentsDu<N>): GesteDuBrouillon => ({ geste: nom, args }) as unknown as GesteDuBrouillon;

/** Le brouillon `d` après le geste `g`. */
export const apresLeGeste = (d: CreatorDraft, g: GesteDuBrouillon): CreatorDraft =>
  (GESTES_DU_BROUILLON[g.geste] as (d: CreatorDraft, ...args: readonly unknown[]) => CreatorDraft)(d, ...g.args);

/** Le brouillon neuf de rang `rang` qu'ouvre un hôte sans entropie dans la partie de graine `graine` : sa graine se
 *  dérive des deux (`hashSeed`). */
export const brouillonDeLaPartie = (graine: number, rang: number): CreatorDraft => newDraft(hashSeed(`creation/${graine}/${rang}`));

/** Une page de l'assistant : une étape (`StepId`), l'étape des Compétences en ses trois sous-écrans (`SkillsSub`). */
export type PageDeCreation = Exclude<StepId, 'skills'> | `skills.${SkillsSub}`;

/** Les étapes qui se jouent en plusieurs pages, chacune ses sous-écrans dans l'ordre. */
const SOUS_ECRANS: Partial<Record<StepId, readonly PageDeCreation[]>> = {
  skills: (['race', 'career', 'talents'] as const satisfies readonly SkillsSub[]).map((s) => `skills.${s}` as const),
};

/** Les pages de l'assistant, dans l'ordre de ses étapes (`stepIds`). */
export const pagesDeCreation = (): PageDeCreation[] => stepIds().flatMap((id): readonly PageDeCreation[] => SOUS_ECRANS[id] ?? [id as PageDeCreation]);

const sousEcran = (p: PageDeCreation): SkillsSub | null => (p.startsWith('skills.') ? (p.slice('skills.'.length) as SkillsSub) : null);

/** Le refus de quitter la page `p` vers la suivante : son étape invalide (`validateStep`), son sous-écran non soldé
 *  (`skillsSubMessage`) ; `null` sinon. */
export function refusDeLaPage(d: CreatorDraft, p: PageDeCreation): string | null {
  const sous = sousEcran(p);
  if (sous === null) return validateStep(d, p as StepId);
  return skillsSubDone(d, sous) ? null : skillsSubMessage(d, sous);
}

/** Une entité nommée : son id, son nom résolu. */
type Nomme = { id: string; nom: PlayerText };

/** Une couleur du héros : sa cellule au tableau (`null` pour une couleur saisie d'un héros rouvert), son nom résolu. */
type CouleurEnVue = { ref: ReferenceDeCouleur | null; nom: PlayerText };

/** Ce qu'un geste tire : le dé de sa table et ses PX, la relance de carrière et ses PX (`0` : sans gain), la carrière
 *  du second lancer, les Talents tirés et les dés de leurs tables, le Talent relancé, l'origine du nom. */
type DonneesDuGeste =
  | { genre: 'tirage'; de: DiceSpec; px: number }
  | { genre: 'relance'; de: DiceSpec; px: number }
  | { genre: 'variante'; carriere: Nomme }
  | { genre: 'talents'; n: number; des: DiceSpec[] }
  | { genre: 'relanceDeTalent'; talent: Nomme }
  | { genre: 'nom'; ogre: boolean };

/** Un jet tombé : son dé et ce qu'il a donné. */
type JetDeCreation =
  | { tirage: 'espece'; de: DiceSpec; jet: number; especes: Nomme[] }
  | { tirage: 'carriere'; de: DiceSpec; jets: { jet: number; second: number | null }[] }
  | { tirage: 'signe'; de: DiceSpec; jet: number; signe: Nomme | null }
  | { tirage: 'bourse'; montant: Money; faces: number[] };

/** Ce qu'un choix règle ; `null` quand son id le dit. */
type SujetDuChoix =
  | { genre: 'carac'; cle: CharKey }
  | { genre: 'augmentation'; cle: CharKey }
  | { genre: 'competence'; id: string; spec?: string; nom: PlayerText }
  | { genre: 'specialite'; competence: Nomme }
  | { genre: 'talent'; nom: PlayerText }
  | { genre: 'utilisation'; talent: Nomme }
  | { genre: 'sorts'; quota: number }
  | { genre: 'branche' }
  | { genre: 'dotation'; nom: PlayerText };

/** Une option d'un choix : ce qu'elle vaut (un nom, un nombre, un palier, une méthode et son gain), le geste qui la choisit et
 *  l'identifie, si elle est la choisie, pourquoi elle se refuse. */
type OptionDeCreation = { geste: GesteDuBrouillon; choisie: boolean; refus: string | null } & (
  | { genre: 'nom'; nom: string }
  | { genre: 'nombre'; n: number }
  | { genre: 'palier'; n: number }
  | { genre: 'methode'; methode: CharMode; px: number }
  | { genre: 'uneSeuleCouleur' }
);

/** Une valeur : un gain ou un total de PX, une Caractéristique, une entité retenue, un Talent et son état, un nom,
 *  un âge, une taille, des couleurs. */
type DonneeDeValeur =
  | { genre: 'gainDePx'; px: number }
  | { genre: 'pxTotal'; px: number }
  | { genre: 'carac'; cle: CharKey; valeur: number | null }
  | { genre: 'entite'; id: string; nom: PlayerText }
  | { genre: 'talent'; id: string; spec?: string; nom: PlayerText; etat: 'auMaxi' | 'dejaPossede' | null }
  | { genre: 'nom'; nom: string }
  | { genre: 'age'; ans: number }
  | { genre: 'taille'; cm: number }
  | { genre: 'yeux'; couleurs: CouleurEnVue[] }
  | { genre: 'cheveux'; couleur: CouleurEnVue | null };

/** Une rubrique d'une page : un geste (pressé quand il dit l'état courant) et ce qu'il tire, un jet tombé, un choix,
 *  ce qu'il règle et ses options, une valeur et sa description. */
export type RubriqueDeCreation =
  | { genre: 'geste'; id: string; geste: GesteDuBrouillon; donnees: DonneesDuGeste | null; presse: boolean; refus: string | null }
  | { genre: 'jet'; id: string; jet: JetDeCreation }
  | { genre: 'choix'; id: string; sujet: SujetDuChoix | null; options: OptionDeCreation[] }
  | { genre: 'valeur'; id: string; donnee: DonneeDeValeur; desc: string | null };

const gesteDe = (id: string, g: GesteDuBrouillon, donnees: DonneesDuGeste | null = null, refus: string | null = null, presse = false): RubriqueDeCreation =>
  ({ genre: 'geste', id, geste: g, donnees, presse, refus });
const jet = (id: string, j: JetDeCreation): RubriqueDeCreation => ({ genre: 'jet', id, jet: j });
const choix = (id: string, sujet: SujetDuChoix | null, options: OptionDeCreation[]): RubriqueDeCreation => ({ genre: 'choix', id, sujet, options });
const nomme = (nom: string, g: GesteDuBrouillon, choisie: boolean, refus: string | null = null): OptionDeCreation => ({ genre: 'nom', nom, geste: g, choisie, refus });
const nombre = (n: number, g: GesteDuBrouillon, choisie: boolean, refus: string | null = null): OptionDeCreation => ({ genre: 'nombre', n, geste: g, choisie, refus });
const valeur = (id: string, donnee: DonneeDeValeur, desc: string | null = null): RubriqueDeCreation => ({ genre: 'valeur', id, donnee, desc });
/** La spécialisation d'une référence, quand elle en a une. */
const specDe = (spec: string | undefined): { spec?: string } => (spec === undefined ? {} : { spec });

/** Les PX de création que la page vaut, quand elle en vaut. */
const px = (n: number): RubriqueDeCreation[] => (n > 0 ? [valeur('px', { genre: 'gainDePx', px: n })] : []);

/** Les races d'espèces jouables (`speciesAllowed`), groupées par `refChar`, dans l'ordre de la donnée, celles d'un livre de
 *  cœur (`coeur`) d'abord ; chacune ses espèces, sa première la canonique, dont la `family` se lit (LDB 04 l.91). */
export function famillesDEspeces(): { race: SpeciesData['refChar']; famille: string; especes: SpeciesData[] }[] {
  const familles: { race: SpeciesData['refChar']; famille: string; especes: SpeciesData[] }[] = [];
  for (const s of species.filter(speciesAllowed)) {
    const f = familles.find((x) => x.race === s.refChar);
    if (f) f.especes.push(s);
    else familles.push({ race: s.refChar, famille: s.family, especes: [s] });
  }
  const duLivreDeBase = (f: (typeof familles)[number]) => Number(f.especes.some((s) => !!findBookById(s.source.book)?.coeur));
  return familles.sort((a, b) => duLivreDeBase(b) - duLivreDeBase(a));
}

const libelleDeCarriere = (d: CreatorDraft, id: string) => careerLabelFor({ career: id, appearance: { sex: d.apparence.sex } });

/** 1) La race (LDB 04 l.87-101) : le tirage, puis la famille et sa lignée. */
function pageDeLEspece(d: CreatorDraft): RubriqueDeCreation[] {
  const sp = draftSpecies(d);
  const familles = famillesDEspeces();
  const famille = sp && familles.find((f) => f.race === sp.refChar);
  const de: DiceSpec = randomSpeciesTable().die;
  return [
    d.speciesRoll
      ? jet('tirage', { tirage: 'espece', de, jet: d.speciesRoll.roll, especes: d.speciesRoll.ids.map((id) => ({ id, nom: dataLabel(species.find((s) => s.id === id)!.label) })) })
      : gesteDe('tirage', geste('tirerLEspece'), { genre: 'tirage', de, px: XP_SPECIES_ACCEPTED }),
    choix('famille', null, familles.map((f) => nomme(f.famille, geste('espece', sp && f === famille ? sp.id : f.especes[0].id), f === famille))),
    ...(famille && famille.especes.length > 1 ? [choix('lignee', null, famille.especes.map((s) => nomme(s.variant ?? s.label, geste('espece', s.id), s === sp)))] : []),
    ...(sp ? [valeur('espece', { genre: 'entite', id: sp.id, nom: dataLabel(sp.label) }, sp.desc ?? null)] : []),
    ...px(speciesXp(d)),
  ];
}

/** 2) La carrière (LDB 05 l.204-212) : le tirage et ses relances, le second lancer offert à chaque jet dont la carrière
 *  a une variante (AA 02 l.109-111 ; VDM 03 l.17-19), les carrières tirées, la classe puis la carrière, les
 *  restrictions de race et les Côtiers (MDG 09 l.9). */
function pageDeLaCarriere(d: CreatorDraft): RubriqueDeCreation[] {
  const offertes = carrieresOffertes(d);
  const carriere = offertes.find((c) => c.id === d.careerId);
  const classe = carriere?.class.id;
  const sp = draftSpecies(d);
  const tirees = sp ? [...new Set(d.careerRolls.flatMap((r) => offreDuJet(sp, r)))] : [];
  const de: DiceSpec | null = sp ? tableDeCarrieres(sp.refCareer, d.coastalSwap).die : null;
  return [
    ...(!de ? [] : d.careerRolls.length
      ? [
          jet('tirage', { tirage: 'carriere', de, jets: d.careerRolls.map((r) => ({ jet: r.roll, second: r.second?.roll ?? null })) }),
          gesteDe('relance', geste('tirerLaCarriere'), { genre: 'relance', de, px: careerXpDuProchainJet(d) }),
          ...d.careerRolls.flatMap((r, i) => (sp && !r.second && varianteDe(r.id, sp)
            ? [gesteDe(`variante/${i}`, geste('tirerLaVariante', i), { genre: 'variante', carriere: { id: r.id, nom: libelleDeCarriere(d, r.id) } })]
            : [])),
          choix('tirees', null, tirees.map((id) => nomme(libelleDeCarriere(d, id), geste('carriere', id), id === d.careerId))),
        ]
      : [gesteDe('tirage', geste('tirerLaCarriere'), { genre: 'tirage', de, px: XP_CAREER_FIRST })]),
    choix('classe', null, classes.flatMap((cl) => {
      const premiere = offertes.find((c) => c.class.id === cl.id);
      return premiere ? [nomme(libelleDeClasse(cl.id), geste('carriere', cl.id === classe ? d.careerId : premiere.id), cl.id === classe)] : [];
    })),
    ...(classe ? [choix('carriere', null, offertes.filter((c) => c.class.id === classe).map((c) => nomme(libelleDeCarriere(d, c.id), geste('carriere', c.id), c.id === d.careerId)))] : []),
    gesteDe('restrictions', geste('restrictions', !d.ignoreRestrictions), null, null, d.ignoreRestrictions),
    ...(coastalSwapAvailable(d) ? [gesteDe('cotiers', geste('cotiers', !d.coastalSwap), null, d.careerRolls.length ? t('crea.vue.cotiersAvantLeJet') : null, d.coastalSwap)] : []),
    ...(carriere ? [valeur('carriereChoisie', { genre: 'entite', id: carriere.id, nom: libelleDeCarriere(d, carriere.id) }, findCareerById(carriere.id)?.desc ?? null)] : []),
    ...px(careerXp(d)),
  ];
}

/** Le compteur `c` en choix de ses valeurs, de son plancher à son plafond (`bornesDuCompteur`) : une valeur au-delà de
 *  ce qui reste à répartir se refuse. */
function compteur(d: CreatorDraft, c: Compteur, id: string, sujet: SujetDuChoix | null): RubriqueDeCreation {
  const { min, max } = bornesDuCompteur(d, c);
  const courante = valeurDuCompteur(d, c);
  const plafond = c.genre === 'points' ? max : c.genre === 'competence' ? MAX_ADV_PER_SKILL : repartition(d, c.genre).quota;
  return choix(id, sujet, Array.from({ length: plafond - min + 1 }, (_, i) => min + i).map((v) =>
    nombre(v, geste('compteur', c, v), v === courante, v > max && v > courante ? t('crea.vue.rienAREpartir') : null)));
}

const METHODES: readonly CharMode[] = ['tire', 'reassigne', 'repartition'];

/** 3) Les Caractéristiques (LDB 05 l.319-464) : la méthode, les dix 2d10 tirés puis relancés, chaque Caractéristique
 *  (tirée, réassignée à un jet, ou achetée), les 5 Augmentations de carrière, Destin et Résilience. */
function pageDesCaracteristiques(d: CreatorDraft): RubriqueDeCreation[] {
  const valeurs = draftChars(d);
  const jets = charRolls(d);
  const carac = (cle: CharKey): RubriqueDeCreation => {
    if (d.charMode === 'repartition') return compteur(d, { genre: 'points', k: cle }, `carac/${cle}`, { genre: 'carac', cle });
    if (d.charMode === 'reassigne' && d.charsRolled) return choix(`carac/${cle}`, { genre: 'carac', cle }, jets.map((j, i) => nombre(j, geste('assigner', cle, i), d.assignment[cle] === i)));
    return valeur(`carac/${cle}`, { genre: 'carac', cle, valeur: d.charsRolled ? valeurs[cle] : null });
  };
  return [
    choix('methode', null, METHODES.map((m): OptionDeCreation => ({ genre: 'methode', methode: m, px: charsXpDeLaMethode(d, m), geste: geste('methode', m), choisie: d.charMode === m, refus: null }))),
    ...(d.charMode === 'repartition' ? []
      : [gesteDe('tirage', d.charsRolled ? geste('relancerLesCaracteristiques') : geste('tirerLesCaracteristiques'))]),
    ...CHAR_KEYS.map(carac),
    ...careerCharKeys(d).map((cle) => compteur(d, { genre: 'augmentation', k: cle }, `augmentation/${cle}`, { genre: 'augmentation', cle })),
    ...(repartition(d, 'destin').quota
      ? [compteur(d, { genre: 'destin', k: 'fate' }, 'destin', null), compteur(d, { genre: 'destin', k: 'resilience' }, 'resilience', null)]
      : []),
    ...px(charsXp(d)),
  ];
}

/** 3bis) Le signe astral (ADE II 3) : le tirage, puis le signe. */
function pageDuSigne(d: CreatorDraft): RubriqueDeCreation[] {
  const signe = findStarById(d.star);
  const de: DiceSpec = starDie();
  const tire = findStarById(d.starRoll);
  return [
    d.starRollValue === undefined
      ? gesteDe('tirage', geste('tirerLeSigne'), { genre: 'tirage', de, px: XP_STAR_ROLLED })
      : jet('tirage', { tirage: 'signe', de, jet: d.starRollValue, signe: tire ? { id: tire.id, nom: dataLabel(tire.label) } : null }),
    choix('signe', null, stars.map((s) => nomme(s.label, geste('signe', s.id), s.id === d.star))),
    ...(signe ? [valeur('signeChoisi', { genre: 'entite', id: signe.id, nom: dataLabel(signe.label) }, signe.desc ?? null)] : []),
    ...px(starXp(d)),
  ];
}

const PALIERS = [0, 3, 5] as const;

/** 4a) Les Compétences de race (LDB 05 l.484) : 3 à +5 et 3 à +3, chacune à son palier, la spécialisation d'un joker. */
function pageDesCompetencesDeRace(d: CreatorDraft): RubriqueDeCreation[] {
  const sp = draftSpecies(d)!;
  return [
    gesteDe('defaut', geste('competencesDEspece')),
    ...speciesSkillRefs(d).flatMap((ref, i) => {
      const retenue = speciesSkillPick(d, ref);
      const palier = speciesSkillTier(d, ref);
      const designee = retenue?.spec ? retenue : ref;
      const nom = retenue?.spec ? refLabel('skills', retenue) : advancementLabel('skills', ref);
      const autres = [...d.speciesPlus5, ...d.speciesPlus3].filter((r) => r !== retenue);
      return [
        choix(`palier/${i}`, { genre: 'competence', id: designee.id, ...specDe(designee.spec), nom },
          PALIERS.map((p): OptionDeCreation => ({ genre: 'palier', n: p, geste: geste('palier', ref, p), choisie: p === palier, refus: p !== palier && withSpeciesSkillTier(d, ref, p) === d ? t('crea.vue.rienAREpartir') : null }))),
        ...(ref.choix != null && retenue
          ? [choix(`specialite/${i}`, { genre: 'specialite', competence: { id: ref.id, nom: refLabel('skills', { id: ref.id }) } },
              poolDuJoker('skill', ref).filter(libreDEspece(sp, ref, autres)).map((s) => nomme(specLabel('skills', ref.id, s), geste('specialiteDEspece', ref, s), retenue.spec === s)))]
          : []),
      ];
    }),
  ];
}

/** 4b) Les Compétences de carrière (LDB 05 l.535) : 40 Augmentations, 10 au plus par Compétence, la spécialisation
 *  d'un joker augmenté. */
function pageDesCompetencesDeCarriere(d: CreatorDraft): RubriqueDeCreation[] {
  return [
    gesteDe('defaut', geste('competencesDeCarriere')),
    ...careerSkillEntries(d).flatMap((c) => {
      const designee = c.designee ?? c.ref;
      const nom = c.designee ? refLabel('skills', c.designee) : advancementLabel('skills', c.ref);
      return [
        compteur(d, { genre: 'competence', cle: c.cle }, `competence/${c.adresse}`, { genre: 'competence', id: designee.id, ...specDe(designee.spec), nom }),
        ...(c.ref.choix != null && (d.skillAdvances[c.cle] ?? 0) > 0
          ? [choix(`specialite/${c.adresse}`, { genre: 'specialite', competence: { id: c.ref.id, nom: refLabel('skills', { id: c.ref.id }) } },
              poolDuJoker('skill', c.ref).filter(c.libre).map((s) => nomme(specLabel('skills', c.ref.id, s), geste('specialiteDeCarriere', c.adresse, s), d.specChoices[c.adresse] === s)))]
          : []),
      ];
    }),
  ];
}

const descDuTalent = (id: string): string | null => findTalentById(id)?.desc ?? null;
const memeRef = (a: RefDesignee | undefined, b: RefDesignee): boolean => !!a && refKey(a.id, a.spec) === refKey(b.id, b.spec);

/** 4c) Les Talents (LDB 05 l.484, l.535 ; LDB 10 l.714) : ceux de race (acquis, « A ou B », tirés, leur
 *  relance et leur utilisation), le Talent de carrière, les sorts de Magie mineure qu'un Talent inclut. */
function pageDesTalents(d: CreatorDraft): RubriqueDeCreation[] {
  const tirages = speciesTalentRandomTables(d);
  const probe = probeHero(d, false);
  const quota = pettySpellQuota(d);
  return [
    ...speciesTalentFixedEntries(d).map((r, i) => valeur(`acquis/${i}`, { genre: 'talent', id: r.id, ...specDe(r.spec), nom: refLabel('talents', r), etat: null }, descDuTalent(r.id))),
    ...speciesTalentChoiceEntries(d).map((e) => {
      const retenue = d.speciesTalentChoices[e.adresse];
      return choix(`option/${e.adresse}`, { genre: 'talent', nom: advancementLabel('talents', e.ref) },
        e.options.map((o) => nomme(advancementLabel('talents', o), geste('talentDEspece', e.adresse, o), !!retenue && cleDOption(retenue) === cleDOption(o))));
    }),
    ...(tirages.length && !d.talentsRolled
      ? [gesteDe('tirage', geste('tirerLesTalents'), { genre: 'talents', n: tirages.reduce((n, a) => n + a.pick, 0), des: tirages.map((a): DiceSpec => tableDeTalents(a.table).die) })]
      : []),
    ...speciesTalentRandomDrawn(d).flatMap((x) => {
      const talent = { id: x.ref.id, nom: refLabel('talents', { id: x.ref.id }) };
      const utilise = x.utilisationChoisie == null ? { id: x.ref.id } : x.ref;
      return [
        valeur(`tire/${x.adresse}`, { genre: 'talent', id: x.ref.id, ...specDe(utilise.spec), nom: refLabel('talents', utilise), etat: !x.doublon ? null : x.auMaxi ? 'auMaxi' : 'dejaPossede' }, descDuTalent(x.ref.id)),
        ...(x.doublon ? [gesteDe(`relance/${x.adresse}`, geste('relancerLeTalent', x.adresse), { genre: 'relanceDeTalent', talent })] : []),
        ...(x.utilisations.length
          ? [choix(`utilisation/${x.adresse}`, { genre: 'utilisation', talent }, x.utilisations.map((u) => nomme(specLabel('talents', x.ref.id, u), geste('utilisation', x.adresse, u), x.utilisationChoisie === u)))]
          : []),
      ];
    }),
    choix('talentDeCarriere', null, careerTalentOptions(d).flatMap((o) => o.choices ?? [o.selected!]).map((r) => {
      const nom = refLabel('talents', r);
      return nomme(nom, geste('talentDeCarriere', r), memeRef(d.careerTalent, r), talentMaxReached(probe, r.id, r.spec) ? t('crea.maxiAtteint', { nom }) : null);
    })),
    ...(quota
      ? [choix('sorts', { genre: 'sorts', quota }, idsDeLaSousListe('spell', 'mineure').map((id) => {
          const retenu = d.pettySpells.includes(id);
          return nomme(findSpellById(id)!.label, geste('sortMineur', id), retenu, !retenu && d.pettySpells.length >= quota ? t('crea.vue.rienAREpartir') : null);
        }))]
      : []),
  ];
}

/** Un emplacement de dotation en choix (LDB 05 l.542-583) : une branche, une arme au choix offerte au porteur du brouillon
 *  (`draftPorteur`), une combinaison d'Atouts de Fabrication (LDB 60 l.7-32, `valeurParDefaut` à défaut), puis
 *  l'emplacement qui le suit (`sousEmplacementActif`). */
function dotation(d: CreatorDraft, e: EmplacementDeDotation): RubriqueDeCreation[] {
  const choisis = d.trappingChoices ?? {};
  const sous = sousEmplacementActif(e, choisis);
  return [rubriqueDeDotation(e, choisis, draftPorteur(d)), ...(sous ? dotation(d, sous) : [])];
}

function rubriqueDeDotation(e: EmplacementDeDotation, choisis: ChoixDeDotation, porteur: PorteurDArme): RubriqueDeCreation {
  switch (e.sorte) {
    case 'branches': {
      const j = brancheChoisie(e, choisis);
      return choix(e.adresse, { genre: 'branche' }, valeursDeLEmplacement(e, porteur).map((k) => nomme(libelleDeLaValeur(e, k), geste('dotation', e.adresse, k), k === j)));
    }
    case 'joker': return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref) }, valeursDeLEmplacement(e, porteur).map((id) => nomme(libelleDeLaValeur(e, id), geste('dotation', e.adresse, id), idChoisi(e, choisis) === id)));
    case 'atout': {
      const atouts = atoutChoisi(e, choisis);
      return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref) }, valeursDeLEmplacement(e, porteur).map((v) => nomme(libelleDeLaValeur(e, v), geste('dotation', e.adresse, v), v === atouts)));
    }
  }
}

/** 5) Les possessions (LDB 05 l.542-583) : la bourse tirée, puis chaque emplacement de dotation à trancher. */
function pageDesPossessions(d: CreatorDraft): RubriqueDeCreation[] {
  const bourse = draftWealth(d);
  return [
    d.wealthRoll
      ? jet('bourse', { tirage: 'bourse', montant: bourse.montant, faces: bourse.faces })
      : gesteDe('bourse', geste('tirerLaBourse')),
    ...(draftLevel(d) ? emplacementsDeDotation(dotationsDuHeros(d.careerId)).filter(estEmplacementRacine).flatMap((e) => dotation(d, e)) : []),
  ];
}

/** La couleur `c` du tableau `table` en vue : sa cellule quand elle en a une, son nom ; `null` sans nom. */
function couleurEnVue(table: 'eyes' | 'hairs', c: CouleurDePersonnage | undefined): CouleurEnVue | null {
  const nom = libelleDeCouleur(table, c);
  return c && nom !== null ? { ref: 'id' in c ? c : null, nom } : null;
}

function choixDeCouleurDesYeux(d: CreatorDraft): RubriqueDeCreation[] {
  const { couleurs, premierePourUnePaire } = choixDesYeux(d);
  if (!couleurs.length) return [];
  const optionsDeCouleur = (rang: 0 | 1): OptionDeCreation[] => {
    const actuelle = d.eyes?.[rang];
    return couleurs.map((c) => nomme(
      libelleDeCouleur('eyes', c)!,
      geste('couleurDesYeux', rang, c.id),
      !!actuelle && 'id' in actuelle && actuelle.id === c.id && actuelle.colonne === c.colonne,
    ));
  };
  return [
    choix('choixYeux', null, optionsDeCouleur(0)),
    ...(premierePourUnePaire ? [choix('choixSecondeCouleur', null, [
      { genre: 'uneSeuleCouleur', geste: geste('couleurDesYeux', 1, null), choisie: !d.eyes?.[1], refus: null },
      ...optionsDeCouleur(1),
    ])] : []),
  ];
}

/** 6) L'identité. LDB 05 l.701-768 */
function pageDeLIdentite(d: CreatorDraft): RubriqueDeCreation[] {
  const ogre = draftSpecies(d)?.refChar === 'ogre';
  const graineDuNom = hashSeed(`nom/${d.seed}/${d.label}`);
  return [
    choix('sexe', null, sexeSchema.options.map((s) => nomme(libelleDeValeur(sexeSchema, s), geste('sexe', s), s === d.apparence.sex))),
    gesteDe('nom', geste('tirerUnNom', graineDuNom), { genre: 'nom', ogre }),
    ...(ogre ? [gesteDe('nom-humain', geste('tirerUnNom', graineDuNom, 'humain'))] : []),
    ...(d.label ? [valeur('nomTire', { genre: 'nom', nom: d.label })] : []),
    ...(d.age === undefined
      ? [gesteDe('physique', geste('tirerLePhysique'))]
      : [
          valeur('age', { genre: 'age', ans: d.age }),
          ...(d.height === undefined ? [] : [valeur('taille', { genre: 'taille', cm: d.height })]),
        ]),
    ...(d.age !== undefined || d.eyes ? [valeur('yeux', { genre: 'yeux', couleurs: d.eyes?.flatMap((c) => couleurEnVue('eyes', c) ?? []) ?? [] })] : []),
    ...(d.age === undefined ? [] : [valeur('cheveux', { genre: 'cheveux', couleur: couleurEnVue('hairs', d.hair) })]),
    ...choixDeCouleurDesYeux(d),
  ];
}

/** 7) La présentation : le héros que le brouillon construit (`apercuDuHeros`), son espèce, sa carrière, ses PX de création
 *  et ses Caractéristiques. */
function pageDeLaPresentation(d: CreatorDraft): RubriqueDeCreation[] {
  const h = apercuDuHeros(d);
  const sp = draftSpecies(d)!;
  return [
    valeur('nom', { genre: 'nom', nom: h.label }),
    valeur('espece', { genre: 'entite', id: sp.id, nom: dataLabel(sp.label) }),
    valeur('carriere', { genre: 'entite', id: d.careerId, nom: libelleDeCarriere(d, d.careerId) }),
    valeur('px', { genre: 'pxTotal', px: xpTotal(d) }),
    ...CHAR_KEYS.map((cle) => valeur(`carac/${cle}`, { genre: 'carac', cle, valeur: effectiveChar(h, cle) })),
  ];
}

const PAGES: Record<PageDeCreation, (d: CreatorDraft) => RubriqueDeCreation[]> = {
  species: pageDeLEspece,
  career: pageDeLaCarriere,
  chars: pageDesCaracteristiques,
  star: pageDuSigne,
  'skills.race': pageDesCompetencesDeRace,
  'skills.career': pageDesCompetencesDeCarriere,
  'skills.talents': pageDesTalents,
  trappings: pageDesPossessions,
  details: pageDeLIdentite,
  presentation: pageDeLaPresentation,
};

/** Les rubriques de la page `p` du brouillon `d`. */
export const rubriquesDeLaPage = (d: CreatorDraft, p: PageDeCreation): RubriqueDeCreation[] => PAGES[p](d);
