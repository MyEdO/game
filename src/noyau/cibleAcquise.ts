/**
 * LA CIBLE d'un Trait psy ACQUIS en cours de partie (ADE II 31 l.5, ADE II 32 l.5) : le joueur qui tient le porteur la
 * choisit parmi les candidats à une étape `cibleAcquise` ; un porteur non surfacé prend celle par défaut. Les
 * Terreurs subies s'y mémorisent, le Trait d'un Trauma s'y choisit (ADE II 33 l.7), et le Trait s'y pose, à
 * l'étape comme d'office. Le Test de Calme qu'une acquisition demande passe par la porte des jets. #1463 #3045 #4056 #1474
 */
import { testDeRegle } from '../engine/reglesChiffrees';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../engine/types';
import { campOf, followsCharacterRules } from '../engine/relations';
import {
  acquisitionPsychoActive,
  ciblesDePhobieDuNoir,
  traitAcquis,
  TRAITS_DE_TRAUMA,
  type CiblesAcquises,
  type TypeAcquis,
  possedeLeTraitPsy,
} from '../engine/psych/ciblesAcquises';
import {
  PSY,
  CALME,
  type PsychTrait,
} from '../engine/psychology';
import { ciblePsy, ciblePsyLue, enversDeLaCible, libelleDeCible, refDeCible, type CiblePsy } from '../engine/psych/ciblage';
import { remplacerParLeTraitPsy } from '../engine/grantedTraits';
import { groupesPercus, type PorteurDeGroupes } from '../engine/groups';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { stakeRef, type GenreDEnjeu } from '../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../i18n';
import type { EntreeDuJournal } from '../engine/journal';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { pushStep } from './cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { choiceStep, idDansLaSequence, jouerLaSequence, monoStep, type MonoSpec } from './rollSeam';
import { surfaceDuChoix } from './surfaceDesJets';
import { revealPurpose } from './effets/journal';
import { touchActors } from './combatOrParty';
import { nomDIndividu } from './monde/sceneNpc';
import { nomDe } from '../engine/nom';
import { entreeDeFait, faitsDe, type Applique } from '../engine/faits';
import { COND } from '../engine/etatsNommes';

/** Le fait `effet` du Trait à Cible `pt` que `c` gagne ou perd (`op`), sa provenance pour source, l'individu visé
 *  nommé (`enversDeLaCible`). */
export function faitDuTraitCible(s: Jeu, c: Combatant, pt: Pick<PsychTrait, 'type' | 'src'> & { cible: CiblePsy }, op: 'grantPsychTrait' | 'removePsychTrait'): EntreeDuJournal {
  return entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op, psychType: { id: pt.type }, target: refDeCible(pt.cible) }, valeur: 1, ...enversDeLaCible(pt.cible, nomDIndividu(s)) }, pt.src && { entite: pt.src });
}

/** Pose sur `c` le Trait acquis envers `cible` à la place de ceux qu'il remplace (`traitAcquis`, `remplacerParLeTraitPsy`),
 *  et rend le fait de son octroi (`faitDuTraitCible`). */
export function poserLeTraitAcquis(get: Get, c: Combatant, type: TypeAcquis, cible: CiblePsy): EntreeDuJournal {
  const acquis = traitAcquis(c, type, cible);
  remplacerParLeTraitPsy(c, acquis, cible);
  return faitDuTraitCible(get(), c, { type: acquis.type, cible }, 'grantPsychTrait');
}

/** Le Trait `type` que `c` acquiert : à choisir à une étape `cibleAcquise`, ajoutée à la séquence d'accueil,
 *  quand plusieurs Cibles s'offrent à un porteur surfacé (`surfaceDuChoix`), ou sans Cible par défaut — rend `null`,
 *  l'étape posera le Trait —, sinon posé d'office envers la Cible par défaut — rend son entrée de journal. */
export function acquerirLeTrait(get: Get, set: Set, c: Combatant, type: TypeAcquis, cibles: CiblesAcquises): EntreeDuJournal | null {
  const { parDefaut } = cibles;
  if (parDefaut !== undefined && (cibles.candidats.length < 2 || !surfaceDuChoix(get, c.id))) return poserLeTraitAcquis(get, c, type, parDefaut);
  const jeu = get();
  const nom = nomDIndividu(jeu);
  pushStep(set, (i) => choiceStep({
    id: `cibleAcquise-${c.id}-${i}`,
    kind: 'cibleAcquise', actorId: c.id, icon: 'mecanique/psychologie',
    label: t('step.cibleAcquise', { name: nomDe(c) }),
    options: cibles.candidats.map((cible) => ({
      key: cible,
      label: libelleDeCible(cible, nom, jeu.catalogue),
      detail: refLabel('psychologies', { id: traitAcquis(c, type, cible).type }, undefined, jeu.catalogue),
    })),
    ...(parDefaut !== undefined ? { defaultChoice: parDefaut } : {}),
    meta: { psychAcquis: type },
  }), revealPurpose('sequence', false));
  return null;
}

/** Le Trauma psychologique de `c` : il choisit, à une étape `traitDeTraumatisme` ajoutée à la séquence d'accueil et
 *  sans choix par défaut autre que `parDefaut`, l'un des Traits `TRAITS_DE_TRAUMA`, dont il choisit ensuite la Cible. ADE II 33 l.7 ;
 *  LDB 21 l.93 ; #4056 */
export function ouvrirLeTrauma(set: Set, c: Combatant, cat: Catalogue, parDefaut?: TypeAcquis): void {
  pushStep(set, (i) => choiceStep({
    id: `traitDeTraumatisme-${c.id}-${i}`,
    kind: 'traitDeTraumatisme', actorId: c.id, icon: 'mecanique/psychologie',
    label: t('step.traitDeTraumatisme', { name: nomDe(c) }),
    options: TRAITS_DE_TRAUMA.map((type) => ({ key: type, label: refLabel('psychologies', { id: type }, undefined, cat) })),
    ...(parDefaut !== undefined ? { defaultChoice: parDefaut } : {}),
  }), revealPurpose('sequence', false));
}

/** SEUL point d'écriture d'une Terreur subie, appelé par chaque site qui applique la branche d'une Terreur
 *  (`applique` : ce que l'application a fait) : mémorise sur `c`, s'il suit les règles de Personnage (`followsCharacterRules`), les États
 *  Brisé que l'application lui a posés et les Groupes perçus de sa `cause` (aucun sans cause), règle `psycho-acquisition-optionnelle`
 *  allumée, puis acquiert la Phobie du noir qu'offre la mémoire (`ciblesDePhobieDuNoir`), qui vide les Terreurs subies ;
 *  rend l'entrée d'une Phobie posée d'office. ADE II 30 l.5, ADE II 31 l.5, l.7 ; #3045 */
export function subirLaTerreur(get: Get, set: Set, c: Combatant, applique: Applique, cause: PorteurDeGroupes | undefined): EntreeDuJournal | null {
  const cat = get().catalogue;
  const brise = faitsDe(applique).reduce((n, f) => (f.genre === 'etat' && f.id === COND.brise && f.cible === c.id && !f.porte && f.valeur > 0 ? n + f.valeur : n), 0);
  if (brise <= 0 || !followsCharacterRules(c) || !acquisitionPsychoActive(cat)) return null;
  c.terreursSubies = [...(c.terreursSubies ?? []), { brise, groupes: cause ? groupesPercus(cause, cat) : [] }];
  const cibles = ciblesDePhobieDuNoir(c, c.terreursSubies, cat);
  if (!cibles) return null;
  c.terreursSubies = [];
  return acquerirLeTrait(get, set, c, PSY.phobie, cibles);
}

const ANIMOSITE_DU_VAINCU = 'animositeDuVaincu';
const SANS_RANCOEUR = 'aucune';

/** Chaque héros vivant d'une bataille perdue choisit de garder, ou non, une Animosité envers l'un des Groupes `adversaires`, ou la Haine s'il l'a
 *  déjà (`traitAcquis`) ; rien, règle `psycho-acquisition-optionnelle` éteinte, sans Groupe, ou envers qui il hait déjà. ADE II 29 l.77 */
export function offrirLAnimositeDuVaincu(get: Get, set: Set, adversaires: readonly string[]): void {
  const { catalogue: cat, party } = get();
  if (!adversaires.length || !acquisitionPsychoActive(cat)) return;
  const nom = nomDIndividu(get());
  for (const c of party.filter((h) => !h.dead)) {
    const cibles = adversaires.map((id) => ciblePsy.groupe(id)).filter((cible) => !possedeLeTraitPsy(c, PSY.haine, cible));
    if (!cibles.length) continue;
    pushStep(set, (i) => choiceStep({
      id: `${ANIMOSITE_DU_VAINCU}-${c.id}-${i}`, kind: ANIMOSITE_DU_VAINCU, actorId: c.id, icon: 'mecanique/psychologie',
      label: t('step.animositeDuVaincu', { name: nomDe(c) }),
      options: [
        ...cibles.map((cible) => ({ key: cible, label: libelleDeCible(cible, nom, cat), detail: refLabel('psychologies', { id: traitAcquis(c, PSY.animosite, cible).type }, undefined, cat) })),
        { key: SANS_RANCOEUR, label: t('step.animositeDuVaincu.aucune') },
      ],
      defaultChoice: SANS_RANCOEUR,
    }), revealPurpose('sequence', false));
  }
}

const CALME_D_ANIMOSITE = 'calmeDAnimosite';
const CALME_D_AMBITION = 'calmeDAmbition';

/** Le Test de Calme `kind` de `c`, dont l'Échec lui fait acquérir un Trait psy ; aucun, règle `psycho-acquisition-optionnelle`
 *  éteinte. ADE II 32 l.5, ADE II 33 l.7 */
function testerLeCalme(get: Get, set: Set, c: Combatant, etape: Pick<MonoSpec, 'label' | 'meta'> & { difficulty: Difficulty; kind: typeof GENRES_D_ETAPE[number]; enjeu: GenreDEnjeu<'flux'> }): void {
  const { catalogue } = get();
  if (!acquisitionPsychoActive(catalogue)) return;
  const { enjeu, ...spec } = etape;
  const purpose = revealPurpose('sequence', false)(get());
  const step = monoStep({
    ...spec, id: idDansLaSequence(get, `${spec.kind}-${c.id}`, purpose), actor: c, icon: 'mecanique/psychologie',
    ligne: { test: CALME }, stake: stakeRef('flux', enjeu, undefined, catalogue),
  }, catalogue);
  if (step) jouerLaSequence(get, set, { title: spec.label, icon: step.icon, purpose, steps: [step] });
}

/** Le Calme de `c`, qui vient de sacrifier un Point de Destin contre la mort, face aux `cibles` de son Animosité. ADE II 32 l.5 */
export const testerLAnimosite = (get: Get, set: Set, c: Combatant, cibles: CiblesAcquises): void =>
  testerLeCalme(get, set, c, { kind: CALME_D_ANIMOSITE, label: t('step.calmeDAnimosite'), difficulty: DIFFICULTE_PAR_DEFAUT, enjeu: 'acquisition-animosite-test', meta: { ciblesAcquises: cibles } });

/** Le Calme de `c`, dont une Ambition vient d'être anéantie. ADE II 33 l.7 */
export const testerLeTrauma = (get: Get, set: Set, c: Combatant): void =>
  testerLeCalme(get, set, c, { kind: CALME_D_AMBITION, label: t('step.calmeDAmbition'), difficulty: testDeRegle('trauma', 'ambition-aneantie', get().catalogue).difficulty, enjeu: 'acquisition-trauma-test' });

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [ANIMOSITE_DU_VAINCU, CALME_D_ANIMOSITE, CALME_D_AMBITION] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** ADE II 29 l.77 */
    [ANIMOSITE_DU_VAINCU]: (get, set, step, porteur) => {
      const cible = step.chosen === undefined || step.chosen === SANS_RANCOEUR ? undefined : ciblePsyLue(step.chosen, get().catalogue);
      if (!porteur || !cible) return;
      const entree = poserLeTraitAcquis(get, porteur, PSY.animosite, cible);
      set(touchActors(get()));
      return { applique: [entree] };
    },
    /** ADE II 32 l.5 */
    [CALME_D_ANIMOSITE]: (get, set, step, porteur) => {
      const cibles = step.meta?.ciblesAcquises;
      if (!porteur || !cibles || !step.result || step.result.success) return;
      const entree = acquerirLeTrait(get, set, porteur, PSY.animosite, cibles);
      set(touchActors(get()));
      return entree ? { applique: [entree] } : undefined;
    },
    /** ADE II 33 l.7 */
    [CALME_D_AMBITION]: (get, set, step, porteur) => {
      if (porteur && step.result && !step.result.success) ouvrirLeTrauma(set, porteur, get().catalogue);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
