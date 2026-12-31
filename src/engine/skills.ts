/**
 * Valeur d'une Compétence/Caractéristique pour les Tests « dans le monde »
 * (hors combat) : Caractéristique + Augmentations de la compétence.
 */
import { competenceCouverte, specIsolee } from '../data/schemas/catalogue/ids';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { JetDeTest } from './tests';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import {
  Combatant,
  CharKey,
  CHAR_LABELS,
  estCharKey,
  montantAffiche,
  verser,
  type Difficulty,
  type LigneDeDR,
  type LigneDeModificateur,
  type ContexteDeTest,
  type LigneDeSource,
  type ModificateursDuTest,
  montantDe,
  effectRef,
} from './types';
import type { Status } from './money';
import { parseRefKey, refKey } from './careerSlots';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { collectionDuCatalogue, entreeDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { QuoiRefuse, RefusNonTentable } from './raisonsDuRefus';
import { itemCapability } from './capabilities';
import { effectiveChar, bonusDe } from './characteristics';
import { assistBonus, avecSource, contexteDuJet, type Cible, type ContexteDuJet } from './tests';
import {
  testStatePenalty,
  testStatePenaltyParts,
  activeCharTestMod,
  activeCharTestModParts,
  conditionGating,
  isMovementSkill,
  type EtatTestCtx,
} from './porteeDUnTest';
import { passivePartLine } from './conditions';
import { isOutOfAction } from './poseDesEtats';
import { sansEsquive } from './jambes';
import { peutLancerLeTest } from './structures';
import {
  passiveMods,
  passiveTestMod,
  passiveTestModParts,
  passifsAvecLesTraits,
  skillModParts,
  skillModSum,
  montantDuTestMod,
} from './trauma';
import type { FormuleSansTirage } from './ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PairedSense } from './ops/contexte';
import type { PassiveMod } from './ops/passifs';
import type { ModLine } from './combat';
import { buildActorView } from './actorView';
import type { MenaceId } from './menace';
import type { JugeDesConditions } from './talentsPossedes';
import { evalCondition, type ConditionCtx, type ActorView } from './conditionsDuFlux';
import { type FlowTest } from './flowCore';
import { valeurSansTirage } from './formule';
import { REGLE_DU_STATUT, type CibleEnVue } from './ruleRefs';
import { ligneDeRegle, premiereLigne, rangeesDeRegle, refDeRegle } from './reglesChiffrees';
import { coteDesStatuts, ecartDeStatuts, statutPourLInterlocuteur, type IssueDeReaction } from './social';
import { castingKindOf, introduitAupres } from './combatFeatures/dispatch';
import { effectiveTalents } from './talentsPossedes';
import { hasActiveFlag } from './activeFlags';
import { effectivePsychTraits, isPsychImmune, vise, type SourcePsy } from './psychology';
import { maxBy } from './pick';
import { collecteDeLaFiche, surFichesFigees } from './fichesFigees';
import { nomDe } from './nom';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { issueDeReactionSchema } from '../data/schemas/defs/personnages/reaction-au-statut';
import { t } from '../i18n';
import { caracteristiqueSubstituee, traitALaCapacite } from './traits/dispatch';
import { champParesseux } from '../lib/paresseux';
import { profilDuPorteur } from './statblock';
import {
  acquisSuspendus,
  effetsAgissants,
  passifsRecus,
  passifsPosesSur,
} from './suspension';
import { competencesTenues } from './competencesTenues';
import { groupesPercus } from './groups';

/** Règles optionnelles « caractéristique alternative » (POINT UNIQUE de la famille) : la liaison
 *  règle ↔ compétence ↔ Caractéristique vit ENTIÈREMENT sur l'entrée de `skills.json`
 *  (`SkillData.altChar` : `gatedByRule` + `from` + `chars` par valeur de règle) — Métier comme Savoir
 *  (LDB 09 l.356), Intimidation (LDB 09 l.294). Une compétence de plus = une entrée de donnée, zéro
 *  ligne ici. Renvoie la CharKey à utiliser (inchangée si aucune règle ne s'applique).
 *  (Une carac alternative PAR ENTITÉ est portée par la DONNÉE — `SkillInstance.characteristic`, lue par
 *  effectiveSkillCharKey en amont — ou, pour l'incantation, par un Trait (`castingChar`, `castingCharKey`).) */
function altCharKey(c: Combatant, skillId: string, ck: CharKey, cat: Catalogue): CharKey {
  const alt = entreeDe('skills', skillId, cat)?.altChar;
  if (!alt || (alt.from && ck !== alt.from)) return ck;
  const pick = alt.chars[String(regleActive(alt.gatedByRule.id, cat))];
  if (!pick) return ck;
  // Liste = la MEILLEURE des Caractéristiques citées chez ce porteur (argmax UNIQUE du moteur).
  return Array.isArray(pick) ? (maxBy(pick, (k) => effectiveChar(c, k, cat))?.item ?? ck) : pick;
}

/** Caractéristique (CharKey STABLE) d'une compétence par son `id` : celle que lui donne l'espèce `espece`
 *  (`caracteristiquesDesCompetences`), sinon `SkillData.characteristic`. SOURCE UNIQUE. ADE3 68 l.91-94 */
export function skillCharKeyById(skillId: string, cat: Catalogue = catalogueDuProcessus(), espece?: string): CharKey | undefined {
  const deLEspece = entreeDe('species', espece, cat)?.caracteristiquesDesCompetences?.find((c) => c.id === skillId);
  return deLEspece?.characteristic ?? entreeDe('skills', skillId, cat)?.characteristic;
}

/** Caractéristique EFFECTIVE d'un Test de compétence — POINT UNIQUE (consommé par `testValue` ET
 *  `castingValue`) : explicite > carac de l'INSTANCE possédée (défaut DATA-DRIVEN : un statbloc peut
 *  porter une carac alternative) > carac de la Compétence chez l'espèce du porteur (`skillCharKeyById`) > repli ; PUIS surcharge par
 *  règle optionnelle « caractéristique alternative » (`altCharKey` : Métier/Intimidation/Magie ogre), et enfin la
 *  Caractéristique qu'un Trait du porteur y substitue (`caracteristiqueSubstituee`). CRB 115 l.70 */
export function effectiveSkillCharKey(
  c: Combatant,
  sujet: SujetDuJet,
  fallback: CharKey = 'dexterite',
  cat: Catalogue = catalogueDuProcessus(),
): CharKey {
  const { skill: ref, characteristic: explicit } = sujet;
  if (explicit) return caracteristiqueSubstituee(c.traits, explicit, cat);
  const sk = ref ? competencesTenues(c).find((s) => competenceCouverte(ref, s, cat)) : undefined;
  let ck: CharKey = sk?.characteristic ?? (ref ? skillCharKeyById(ref.id, cat, c.species) : undefined) ?? fallback;
  if (ref) ck = altCharKey(c, ref.id, ck, cat);
  return caracteristiqueSubstituee(c.traits, ck, cat);
}

/** Le DR auquel un Trait de `c` réussit d'office le Test `sujet` (`reussiteDOffice`), `null` quand son dé se jette : la
 *  Caractéristique effective du Test n'est pas des siennes, ou le profil dont `c` est l'instance porte ce Trait et
 *  l'imprime. LDB 85 l.142 ; CRB 115 l.70 ; CRB 106 l.183 ; MyEdO/game#7422 */
export function reussiteDOfficeDe(c: Combatant, sujet: SujetDuJet, cat: Catalogue): number | null {
  const trait = traitALaCapacite(c.traits, 'reussiteDOffice', cat)?.id;
  const reussite = entreeDe('traits', trait, cat)?.capabilities?.reussiteDOffice;
  if (!reussite) return null;
  const ck = effectiveSkillCharKey(c, sujet, undefined, cat);
  if (!reussite.characteristics.includes(ck)) return null;
  const profil = profilDuPorteur(c.porteurDeFiche, cat);
  if (profil?.traits?.some((t) => t.id === trait) && (profil.char[ck] ?? 0) > 0) return null;
  return reussite.dr ?? 0;
}

/** Le contexte où se juge la portée d'un État ou d'un effet sur le Test `sujet` de `c`, hors combat : lu par la valeur, ses
 *  composantes et ce que le combat en retire (`testStatePenalty`). LDB 16 l.13, l.105 ; DSLF 060 l.49 */
export const contexteDesEtats = (c: Combatant, sujet: SujetContextualise, sense: PairedSense | undefined, cat: Catalogue): EtatTestCtx =>
  ({ ...porteeDuSujet(sujet, cat), skill: sujet.skill, sense, characteristic: effectiveSkillCharKey(c, sujet, undefined, cat) });

/** Le contexte où se jugent les modificateurs de la Caractéristique testée : celui des États, et si le Test est de déplacement. */
const contexteDuNiveau = (c: Combatant, sujet: SujetContextualise, sense: PairedSense | undefined, cat: Catalogue) =>
  ({ ...contexteDesEtats(c, sujet, sense, cat), movement: isMovementSkill(sujet.skill?.id, cat) });

/** Le niveau de `c` au `sujet` : sa valeur nue (`skillBaseValue`) et les modificateurs de Test de sa Caractéristique. */
function niveauAuTest(c: Combatant, sujet: SujetDuJet & Pick<FlowTest, 'value'>, contexte: ReturnType<typeof contexteDuNiveau>, cat: Catalogue): number {
  const ck = effectiveSkillCharKey(c, sujet, undefined, cat);
  return skillBaseValue(c, sujet, cat) + passiveTestMod(c, ck, contexte, cat) + activeCharTestMod(c, ck, contexte, cat);
}

/** Les passifs des Sorts de `c` que porte l'`adversaire` face à qui il teste : ceux que lit une op `contreLePorteur`.
 *  VDM 83 l.110-126 */
const passifsDesSortsDe = (c: Combatant, adversaire: Combatant | undefined): PassiveMod[] =>
  effetsAgissants(adversaire ?? {}).filter((e) => e.spell?.casterId === c.id)
    .flatMap((e) => (e.passive ?? []).map((op): PassiveMod => ({ op, src: effectRef(e), label: e.label })));

/** Les remplacements de Compétence ouverts à `c` : ceux de ses passifs, et ceux que son Sort lui ouvre face à
 *  l'`adversaire` qui le porte (`contreLePorteur`). VDM 83 l.110-126 ; HEPG 37 l.101 */
export function remplacementsOuverts(c: Combatant, adversaire: Combatant | undefined, cat: Catalogue) {
  const retenus = (passifs: readonly PassiveMod[], contreLePorteur: boolean) => passifs.flatMap((passif) =>
    (passif.op.op === 'competenceALaPlace' && !!passif.op.contreLePorteur === contreLePorteur ? [{ op: passif.op, passif }] : []));
  return [...retenus(passiveMods(c, cat), false), ...retenus(passifsDesSortsDe(c, adversaire), true)];
}

/** Ce que `c` emploie à la place de la Compétence, ou de la Caractéristique, du `sujet` (op passive `competenceALaPlace`), et
 *  le passif qui l'ouvre : la Caractéristique imposée, sinon la meilleure de ses Compétences, si elle vaut mieux ou si celle
 *  du Test lui manque. Le Test garde les modificateurs de sa propre Compétence (maison). SOURCE UNIQUE. VDM 83 l.110-126 ; LDB 48 l.351 ; HEPG 37 l.101 */
export function competenceEmployee(c: Combatant, sujet: SujetContextualise, cat: Catalogue = catalogueDuProcessus()): { teste: TestDesigne; passif: PassiveMod } | undefined {
  const { skill, characteristic, psych, etat, adversaire } = sujet;
  const offertes = remplacementsOuverts(c, adversaire, cat).flatMap(({ op, passif }) => ((!op.skill || hasSkillAdvance(c, op.skill, cat))
    && op.tests.some((x) => (x.psychType === undefined || x.psychType.id === psych) && (x.etat === undefined || x.etat.id === etat) && (x.skill ? !!skill && competenceCouverte(x.skill, skill, cat) : !skill && x.characteristic === characteristic))
    ? [{ teste: op.skill ? { skill: op.skill } : { characteristic: garanti(op.characteristic, c.id, 'Caractéristique imposée') }, passif }] : []));
  if (!offertes.length) return undefined;
  const imposee = offertes.find((o) => !o.teste.skill);
  if (imposee) return imposee;
  const contexte = contexteDuNiveau(c, sujet, undefined, cat);
  const meilleure = maxBy(offertes, (o) => niveauAuTest(c, o.teste, contexte, cat));
  return meilleure && ((skill && !tientEnPropre(c, skill, cat, sujet.contexte, adversaire)) || meilleure.value > niveauAuTest(c, sujet, contexte, cat)) ? meilleure.item : undefined;
}

/** Ce que `c` teste vraiment au `sujet` : ce qu'il emploie à sa place (`competenceEmployee`), sinon lui-même. */
export function sujetEmploye(c: Combatant, sujet: SujetContextualise, cat: Catalogue = catalogueDuProcessus()): SujetDuJet {
  const employee = competenceEmployee(c, sujet, cat);
  return employee?.teste ?? sujet;
}

/** Valeur de test d'un personnage pour une compétence ou une caractéristique. Mêmes modulations qu'en
 *  combat (le canon ne distingue pas) : Caractéristique EFFECTIVE (buffs magiques + pénalités de
 *  Traumatisme, LDB 18, et Encombrement, LDB 61, via `effectiveChar`), pénalités d'États (LDB 16, `testStatePenalty`),
 *  port d'armure (LDB 63) et objet Laid sur la Sociabilité (LDB 60).
 *  `sense` (optionnel) : sens NARRATIVEMENT sollicité par CE Test de Perception (vue/ouïe — déterminé par
 *  l'appelant/la scène, cf. Talent Sens aiguisé `manual:true`) ; restreint les `skillMod` sense-scopés
 *  (Surdité, LDB 18 — `skillModParts`). Absent, tout `skillMod` sense-scopé s'applique (`senseMatches`). */
export function testValue(
  c: Combatant, sujet: SujetContextualise, sense: PairedSense | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const { skill: ref, characteristic } = sujet;
  if (!ref && !characteristic) return 0;
  return surFichesFigees([c], () => {
    // `ref.id` = skillId STABLE (multilingue : jamais un libellé). La compétence possédée est trouvée par id ;
    // `ref.spec` cible une spécialisation précise (Savoir (Magie), Métier (Forgeron)…) quand le héros en possède
    // plusieurs avec des avances différentes — sinon (spec absent) la première instance de l'id suffit.
    const skill = ref?.id;
    // Caractéristique : POINT UNIQUE partagé avec castingValue (carac d'instance data-driven + carac alternative).
    const contexte = contexteDuNiveau(c, sujet, sense, cat);
    const niveau = niveauAuTest(c, sujetEmploye(c, sujet, cat), contexte, cat);
    const states = testStatePenalty(c, ref, contexte, cat);
    // La Compétence nommée (`skillModSum` : séquelle, mutation, port d'armure, objet, effet posé). Les mods de Test
    // char-qualifiés (`passiveTestMod` : mutation Visage inversé −20 Soc, objet Laid −Soc) vivent dans le niveau (`niveauAuTest`).
    // Mods de Test char-QUALIFIÉS d'effets ACTIFS (op `testMod{characteristic}` exécutée — Mystracine « +10 aux
    // Tests d'E et de FM, −10 Ag/I/Int », LDB 71 l.33) : sommés pour la seule carac testée ; les mods
    // GLOBAUX (sans char) sont déjà comptés via `testStatePenalty`. `movementOnly`
    // (#193, Genou démis « Tests impliquant cette jambe ») restreint aux Tests classés « déplacement ».
    const situation = modificateursDeSituation(c, sujet, cat).reduce((n, l) => n + l.value, 0);
    return niveau + states + skillModSum(c, ref, sense, cat) + skillToolMod(c, skill, cat) + situation;
  });
}

/** Le contexte où se juge la Condition d'un modificateur de Test : le testeur `c`, l'interlocuteur du Test (`vsGroups`,
 *  `vsStatus`, `autrePartie`), absent d'un Test qui n'en a aucun, le monde du Test, et la compagnie qu'il évalue. LDB 08 l.57-83 */
export function contexteDuTesteur(c: Combatant, sujet: Pick<EtatTestCtx, 'vsGroups' | 'vsStatus' | 'monde' | 'autrePartie' | 'activite'>, cat: Catalogue, statut?: ActorView['statut']): ConditionCtx {
  const lire = () => garanti(buildActorView(c, cat), c.id, 'vue du testeur');
  const vue = statut ? lire() : collecteDeLaFiche(c, 'vue du testeur', cat, () => [lire()])[0];
  if (statut && vue.statut) vue.statut = statut;
  const { autrePartie, vsGroups, vsStatus } = sujet;
  const contexte: ConditionCtx = {
    flags: {}, gameTime: 0, target: vue, caster: vue, party: [c], activiteDuTest: sujet.activite,
    ...(autrePartie !== undefined || vsGroups || vsStatus
      ? { interlocuteur: { ...(autrePartie !== undefined ? { id: autrePartie } : {}), groups: vsGroups ?? [], statut: vsStatus, ...(statut ? { prete: statut } : {}) } } : {}),
  };
  champParesseux(contexte, 'monde', () => sujet.monde);
  champParesseux(contexte, 'compagnie', () => contexte.monde?.evaluee);
  return contexte;
}

/** Les modificateurs de situation que le Test déclare (`modificateurs`, `flowTestSchema`) retenus pour le jeteur `c` : chaque
 *  `when` se juge sur lui et sur l'interlocuteur du Test (`vsGroups`, `vsStatus`), sous le monde du Test (`monde`), chaque `mod` se lit sans tirage. LDB 12 l.137 ;
 *  Lustria 83 l.17 */
function modificateursDeSituation(c: Combatant, sujet: SujetContextualise, cat: Catalogue): ModLine[] {
  if (!sujet.modificateurs?.length) return [];
  const cc = contexteDuTesteur(c, porteeDuSujet(sujet, cat), cat);
  return sujet.modificateurs
    .filter((m) => m.when === undefined || evalCondition(m.when, cc, cat))
    .map((m) => ({ label: m.label, value: valeurSansTirage(m.mod, c, cat), famille: 'jet' as const, ref: regleDuModificateur(m.mod) }));
}

/** La fiche d'une formule qui lit un réglage : la règle optionnelle qu'elle nomme. */
function regleDuModificateur(mod: FormuleSansTirage): CibleEnVue | undefined {
  return typeof mod === 'object' && 'rule' in mod ? { category: 'reglesOptionnelles', id: mod.rule } : undefined;
}

/** Ce qu'un Test désigne : sa Compétence (`TestNomme` d'une fiche, `RefDesignee` d'une donnée) ou sa
 *  seule Caractéristique. */
export type TestDesigne = { readonly skill: RefDesignee; readonly characteristic?: CharKey } | { readonly characteristic: CharKey; readonly skill?: undefined };

/** La clé d'une voie de Test : l'id de sa Compétence et sa spécialisation, ou sa Caractéristique, que nul id de
 *  Compétence ne recouvre (`refKey`). */
export const cleDuTeste = (teste: TestDesigne): string => (teste.skill ? refKey(teste.skill.id, teste.skill.spec) : teste.characteristic);

/** La voie de Test que désigne la clé `cle` (`cleDuTeste`). */
export const testeDeLaCle = (cle: string): TestDesigne => (estCharKey(cle) ? { characteristic: cle } : { skill: parseRefKey(cle) });

/** Ce que les États et les effets lisent d'un Test, hors de ce qui le teste : la maladie et le Trait auxquels il résiste,
 *  son contexte, le Domaine d'une incantation, la menace qu'il écarte, et l'`adversaire`, la fiche face à qui il se joue. LDB 16 l.13 ; LDB 09 l.126 ; HEPG 16 l.42 */
type PorteeDuSujet = Pick<EtatTestCtx, 'disease' | 'contexte' | 'psych' | 'vsGroups' | 'vsCulte' | 'psychGroups' | 'domaine' | 'menace' | 'vsStatus' | 'competenceAdverse' | 'monde' | 'etat' | 'autrePartie' | 'auToucher'> & { adversaire?: Combatant };
/** Les Groupes de qui fait face au Test : ceux qu'il déclare (`vsGroups`), sinon ceux que laisse voir la fiche de l'`adversaire`. MDG 34 l.56 */
export const groupesEnFace = ({ vsGroups, adversaire }: Pick<PorteeDuSujet, 'vsGroups' | 'adversaire'>, cat: Catalogue): readonly string[] | undefined =>
  vsGroups ?? (adversaire && groupesPercus(adversaire, cat));
/** La portée d'un sujet au format du contexte de Test, les Groupes et l'id de son adversaire compris. */
export const porteeDuSujet = ({ disease, contexte, psych, vsGroups, vsCulte, psychGroups, domaine, menace, autrePartie, adversaire, vsStatus, competenceAdverse, monde, etat, auToucher }: PorteeDuSujet, cat: Catalogue): EtatTestCtx =>
  ({ disease, contexte, psych, vsGroups: groupesEnFace({ vsGroups, adversaire }, cat), vsCulte, psychGroups, domaine, menace, autrePartie: adversaire?.id ?? autrePartie, vsStatus, competenceAdverse, monde, etat, auToucher });

/** Le contexte du jet de Test que déclare `sujet`, qui lui fait face compris : les Groupes et l'id de son `adversaire`. LDB 21 l.19 */
export const contexteDuSujet = (sujet: ContexteDuJet & Pick<PorteeDuSujet, 'adversaire'>, cat: Catalogue): ContexteDuJet =>
  contexteDuJet({ ...sujet, vsGroups: groupesEnFace(sujet, cat), autrePartie: sujet.adversaire?.id ?? sujet.autrePartie });

/** Un sujet de jet, avec la portée et les modificateurs de son Test. */
export type SujetContextualise = SujetDuJet & PorteeDuSujet & Pick<FlowTest, 'modificateurs' | 'value'> & Pick<JetDeTest, 'arme'>;

/** Le membre de `membres` à la plus faible, à la meilleure, ou à la plus proche de la moyenne des valeurs de Test au
 *  `sujet` (`testValue`), selon `sens`, le premier à égalité. LDB 13 l.77 ; CRB 037 l.37 ; LDB 09 l.91, l.273 */
export function membreAuTest(membres: readonly Combatant[], sujet: SujetContextualise, sens: 'plusFaible' | 'meilleur' | 'moyen', cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const valeurs = membres.map((m) => testValue(m, sujet, undefined, cat));
  const moyenne = valeurs.reduce((n, v) => n + v, 0) / valeurs.length;
  const rangs = sens === 'moyen' ? valeurs.map((v) => Math.abs(v - moyenne)) : valeurs.map((v) => (sens === 'plusFaible' ? v : -v));
  return membres[rangs.indexOf(Math.min(...rangs))];
}

/**
 * DÉCOMPOSITION EXHAUSTIVE de `testValue` en composantes NOMMÉES — LE socle d'affichage de tout Test
 * hors combat, et la garantie que l'écran annonce ce que le moteur calcule. INVARIANT vérifié par la
 * garde `test-value-parts.test.ts` :
 *
 *     testValue(c, sujet, sense) === skillBaseValue(c, sujet) + Σ testValueParts(…)
 *
 * Un poste AJOUTÉ à `testValue` sans son producteur de parts casse cette garde — c'est ELLE qui
 * interdit la dérive, pas ce commentaire. Chaque part tire son libellé de la DONNÉE (le `src` du
 * collecteur `passiveMods`, via `passivePartLine`/`refLabel`) : aucun branchement par id d'entité.
 * L'ORDRE des postes suit celui de `testValue`, poste pour poste.
 */
export function testValueParts(
  c: Combatant, sujet: SujetContextualise, sense: PairedSense | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ModLine[] {
  const { skill: ref, characteristic } = sujet;
  if (!ref && !characteristic) return []; // ni compétence ni caractéristique : `testValue` rend 0
  const skill = ref?.id;
  const employee = competenceEmployee(c, sujet, cat);
  const ck = effectiveSkillCharKey(c, employee?.teste ?? sujet, undefined, cat);
  const out: ModLine[] = [];
  const contexte = contexteDuNiveau(c, sujet, sense, cat);
  out.push(...testStatePenaltyParts(c, ref, contexte, cat)); // LDB 16 l.13, l.105
  if (employee) out.push({
    ...passivePartLine(employee.passif, skillBaseValue(c, employee.teste, cat) - skillBaseValue(c, sujet, cat), cat),
    label: t('sk.aLaPlace', { competence: employee.teste.skill ? refLabel('skills', employee.teste.skill, undefined, cat) : CHAR_LABELS[employee.teste.characteristic] }),
  });
  out.push(...skillModParts(c, ref, sense, cat));
  for (const m of passiveTestModParts(c, ck, contexte, cat)) out.push(passivePartLine(m, montantDuTestMod(m), cat));
  out.push(...activeCharTestModParts(c, ck, contexte, cat));
  // Outil manquant (LDB 09 l.168) : c'est la DONNÉE de la Compétence qui déclare l'outil requis
  // (`SkillData.tool` — `capability`/`withoutMod`, sans libellé d'affichage), donc le renvoi Codex est
  // la fiche de la Compétence elle-même, qui porte la règle.
  const tool = skillToolMod(c, skill, cat);
  if (tool && skill) out.push({ label: 'Sans outil', value: tool, famille: 'jet', ref: { category: 'skills', id: skill } });
  out.push(...modificateursDeSituation(c, sujet, cat));
  return out.filter((l) => l.value !== 0);
}

/** Malus « sans l'outil de la compétence » (LDB 09 l.168 : les Difficultés de Crochetage « supposent
 *  l'utilisation d'outils de crochetage ; des crochets improvisés… peuvent être utilisés avec une
 *  pénalité de -10 ») : si la donnée de la compétence déclare `tool` et que l'acteur ne POSSÈDE aucun
 *  objet non détruit portant la capability requise, `withoutMod` s'applique. Possession NON gatée sur
 *  le port (`itemCapability`) : avoir les outils dans le sac suffit — on les sort pour s'en servir. */
export function skillToolMod(
  c: Combatant, skill: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): number {
  const tool = skill ? entreeDe('skills', skill, cat)?.tool : undefined;
  if (!tool) return 0;
  const has = (c.items ?? []).some((it) => !it.destroyed && itemCapability(it, tool.capability));
  return has ? 0 : tool.withoutMod;
}

/** NIVEAU DE COMPÉTENCE, au sens de `LDB 09 l.17` (« la Caractéristique associée [+] le nombre
 *  d'Augmentations prises ») : Caractéristique EFFECTIVE (buffs magiques + Traumatisme via
 *  `effectiveChar`) + avances, SANS les pénalités d'État/Encombrement/passifs qu'applique `testValue`.
 *  FORMULE UNIQUE de la valeur NUE d'un Test — base des Tests de Psychologie (Calme, généralisant
 *  `calmeValue` à toute compétence déclarée en donnée) ET grandeur du départage à DR égal
 *  (`LDB 12 l.160`, `resolveOpposed`). `explicitChar` : Caractéristique IMPOSÉE par l'appelant quand
 *  elle ne se déduit pas de la Compétence (surcharge de Domaine pour Langue (Magick) —
 *  `magic.castingBaseValue`), jamais un recalcul parallèle de la formule. `skill` absent = Test de
 *  PURE Caractéristique (`explicitChar` seule, aucune Augmentation) — même porte que `testValue`,
 *  qui accepte la même forme ; ni compétence ni caractéristique ⇒ 0 (rien à tester). `lire` : la valeur effective d'une
 *  Caractéristique de `c` (défaut : `effectiveChar`). `sujet.valeur` : celle que le Test prête au jeteur, au moins. */
export function skillBaseValue(
  c: Combatant, sujet: SujetDuJet & Pick<FlowTest, 'value'>, cat: Catalogue = catalogueDuProcessus(), lire: (k: CharKey) => number = (k) => effectiveChar(c, k, cat),
): number {
  const { skill: ref, characteristic } = sujet;
  if (!ref && !characteristic) return 0;
  const adv = ref && !conditionGating(c, cat).augmentationsIgnorees ? augmentationsDe(c, ref, cat) : 0; // LDB 51 l.49
  return Math.max(sujet.value ?? 0, lire(effectiveSkillCharKey(c, sujet, undefined, cat)) + adv);
}

/** Valeur de Test « brute » pour un Test de COMBAT : `testValue` PRIVÉE de la pénalité d'États HORS combat
 *  (`testStatePenalty`, qu'elle inclut déjà) — pour que l'appelant ajoute la pénalité de COMBAT
 *  (`combatTestPenalty`) UNE SEULE fois, sans double-compte. = Caractéristique effective + avances + passifs
 *  intrinsèques + Encombrement/Traumatisme, SANS la pénalité d'État (réappliquée en version combat par
 *  l'appelant). Utilisée par les Tests de RÉCUPÉRATION d'États (Empoisonné… : −10 d'État compté une fois). */
export function rawCombatTestBase(c: Combatant, sujet: SujetContextualise, sense: PairedSense | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return testValue(c, sujet, sense, cat) - testStatePenalty(c, sujet.skill, contexteDesEtats(c, sujet, sense, cat), cat);
}

/** Le personnage possède-t-il la compétence `skillId` (et, si `spec` fourni, cette spécialisation —
 *  ex. Projectiles (Poudre noire)) ? Par id STABLE. Sert aux modulateurs (ex. `easierIf`). */
export function actorHasSkill(c: Pick<Combatant, 'skills' | 'activeEffects'>, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  return competencesTenues(c).some((s) => competenceCouverte(ref, s, cat));
}

/** Le personnage peut-il user de la Compétence, au contexte `contexte` du Test, contre `adversaire` : rien ne la lui interdit (`conditionGating`), et il la tient en propre
 *  (`tientEnPropre`), ou
 *  en emploie une autre à sa place (`competenceEmployee`) ? LDB 48 l.35 */
export function possesses(c: Combatant, ref: RefDesignee, cat: Catalogue = catalogueDuProcessus(), contexte?: ContexteDeTest, adversaire?: Combatant): boolean {
  return !conditionGating(c, cat).competences.some((x) => refCouvre(x.skill, ref)) && (tientEnPropre(c, ref, cat, contexte, adversaire) || competenceEmployee(c, { skill: ref, contexte, adversaire }, cat) !== undefined);
}

/** Le personnage POSSÈDE-t-il la Compétence (Base = toujours ; Avancée = au moins une Augmentation) ?
 *  LDB 09 l.25, LDB 09 l.30. `spec` cible une spécialisation précise (sinon la première instance de l'id,
 *  comme `skillBaseValue`). Une Compétence `specsSoeursDeBase` dont le porteur a augmenté UNE
 *  Spécialisation est de Base dans toutes les autres : LDB 09 l.569 ; une Spécialisation isolée (`specIsolee`) ne s'ouvre
 *  que par ses propres Augmentations et n'ouvre aucune sœur : DPG 21 l.31-33. Une op `competenceDeBase` la rend de Base au
 *  porteur : Lustria 86 l.82 ; CRB 115 l.11, l.280. Une Spécialisation de `specsDeBase` est de Base pour tous : LDB 09 l.310. */
function tientEnPropre(c: Combatant, ref: RefDesignee, cat: Catalogue, contexte?: ContexteDeTest, adversaire?: Combatant): boolean {
  const sd = entreeDe('skills', ref.id, cat);
  if (!sd) return false;
  const tenues = competencesTenues(c);
  const augmentee = (tenues.find((s) => competenceCouverte(ref, s, cat))?.advances ?? 0) > 0;
  if (augmentee) return true;
  const soeurAugmentee = sd.specsSoeursDeBase === true && tenues.some((s) => competenceCouverte({ id: ref.id }, s, cat) && (s.advances ?? 0) > 0);
  const deBase = sd.acces === 'base' || (ref.spec !== undefined && sd.specsDeBase?.includes(ref.spec) === true) || soeurAugmentee;
  return (deBase && !specIsolee(ref.id, ref.spec, cat)) || competencesDeBase(c, ref, cat, contexte, adversaire).length > 0;
}

type CompetenceDeBase = Extract<GameOp, { op: 'competenceDeBase' }>;

/** Les ops `competenceDeBase` du porteur, Trait, Talent ou effet, qui lui donnent la Compétence `ref` ; celles d'un
 *  `contexte` au seul Test de ce contexte, celles de ses Sorts que porte l'`adversaire` (`contreLePorteur`) face à lui seul.
 *  Lustria 86 l.82 ; CRB 115 l.33, l.280, l.288 ; CRB 021 l.688, l.744 ; TT 11 l.148 */
export function competencesDeBase(c: Combatant, ref: RefDesignee, cat: Catalogue, contexte?: ContexteDeTest, adversaire?: Combatant): CompetenceDeBase[] {
  const retenus = [...passifsAvecLesTraits(c, cat).filter(({ op }) => !(op.op === 'competenceDeBase' && op.contreLePorteur)),
    ...passifsDesSortsDe(c, adversaire).filter(({ op }) => op.op === 'competenceDeBase' && op.contreLePorteur)];
  return retenus
    .flatMap(({ op }) => (op.op === 'competenceDeBase' && (!op.contexte || op.contexte === contexte) ? auxVentsDesSorts(c, op, cat) : []))
    .filter((op) => competenceCouverte(op.skill, ref, cat) || competenceCouverte(ref, op.skill, cat));
}

/** Les Compétences que les Talents de `c` lui rendent de Base à tout Test. CRB 021 l.744 */
export const competencesDuTalent = (c: Combatant, cat: Catalogue): RefDesignee[] =>
  passifsAvecLesTraits(c, cat).flatMap(({ op, src }) => (op.op === 'competenceDeBase' && !op.contexte && src?.category === 'talents' ? auxVentsDesSorts(c, op, cat).map((o) => o.skill) : []));

/** L'op `op`, ou (`desSortsAppris`) une par Domaine des Sorts connus de `c` qu'aucun de ses Talents ne pratique. CRB 021 l.744 */
function auxVentsDesSorts(c: Combatant, op: CompetenceDeBase, cat: Catalogue): CompetenceDeBase[] {
  if (!op.desSortsAppris) return [op];
  const pratiques = effectiveTalents(c, cat).flatMap((x) => (x.spec && castingKindOf(x.talentId, cat) === 'arcane' ? [x.spec] : []));
  const vents = (c.spells ?? []).flatMap((id) => {
    const sp = entreeDe('spells', id, cat);
    return sp?.famille === 'arcane' && !sp.commun && !sp.ritual && sp.domain ? [sp.domain.id] : [];
  });
  return [...new Set(vents)].filter((d) => !pratiques.includes(d)).map((spec) => ({ ...op, skill: { id: op.skill.id, spec } }));
}

/** Les Augmentations de `c` dans la Compétence `ref` : celles de la première instance qu'il porte, sinon les plus hautes que
 *  lui donne une op `competenceDeBase` ; aucune quand ses acquis sont suspendus. LDB 09 l.17 ; CRB 115 l.33, l.182 ;
 *  AA 85 l.30 */
export function augmentationsDe(c: Combatant, ref: RefDesignee, cat: Catalogue): number {
  if (acquisSuspendus(c)) return 0;
  const inst = competencesTenues(c).find((s) => competenceCouverte(ref, s, cat));
  return inst ? inst.advances : Math.max(0, ...competencesDeBase(c, ref, cat).map((o) => o.augmentations ?? 0));
}

/** Une op `testInterdit` portée par `c` lui ferme-t-elle les Tests de `skill` ? DPG 34 l.301 */
export const testInterdit = (c: Combatant, skill: NonNullable<SujetDuJet['skill']>, cat: Catalogue): boolean =>
  passiveMods(c, cat).some(({ op }) => op.op === 'testInterdit' && refCouvre(op.skill, skill));

/** Qui peut TENTER un Test ACTIF — le mener, le soutenir, s'y porter candidat. LDB 09 l.30, LDB 16 l.113.
 *  Contrat : Test ACTIF seulement ; un Test SUBI (LDB 16 l.74) ne le lit pas. Le porteur doit pouvoir lancer
 *  le Test (`peutLancerLeTest` : un objet inanimé ne lance que celui de sa Caractéristique d'objet) ; sans
 *  `skill` (Test de Caractéristique), seule la mise hors d'action compte en plus. Une op `testInterdit` ferme sa
 *  Compétence. DPG 34 l.301 */
export function peutTenter(c: Combatant, sujet: SujetDuJet & Pick<SujetContextualise, 'contexte' | 'adversaire'> = {}, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (entreeDe('skills', sujet.skill?.id, cat)?.sollicitation === 'appuisIndispensables' && sansEsquive(c)) return false;
  return surFichesFigees([c], () => !isOutOfAction(c, cat) && peutLancerLeTest(c, sujet) && (!sujet.skill || (possesses(c, sujet.skill, cat, sujet.contexte, sujet.adversaire) && !testInterdit(c, sujet.skill, cat))));
}

/** Refus NOMMÉ du Test (par Compétence) ou de l'action que personne dans le groupe ne peut tenter
 *  (`peutTenter`). LDB 09 l.30. */
export function refusPersonneNePeutTenter(quoi: QuoiRefuse): RefusNonTentable {
  return { motif: 'nonTentable', qui: null, quoi: structuredClone(quoi) };
}

/** Refus NOMMÉ, décliné par ACTEUR, d'un Test qu'il ne peut pas tenter (`peutTenter`), avec ce qui lui interdit sa
 *  Compétence (`conditionGating`). LDB 09 l.30 ; LDB 48 l.35 */
export function refusNePeutTenter(c: Combatant, quoi: QuoiRefuse, cat: Catalogue = catalogueDuProcessus()): RefusNonTentable {
  const skill = 'skill' in quoi ? quoi.skill : undefined;
  const source = skill && conditionGating(c, cat).competences.find((x) => refCouvre(x.skill, skill))?.source;
  return { motif: 'nonTentable', qui: nomDe(c), quoi: structuredClone(quoi), ...(source ? { source } : {}) };
}

/** Le personnage a-t-il au moins `min` Augmentations, une par défaut, dans `ref` (spécialisation ciblée si `spec`) ?
 *  Prédicat d'éligibilité au SOUTIEN — LDB 12 l.195. Plus strict que `actorHasSkill` (simple présence). */
export function hasSkillAdvance(c: Combatant, ref: RefDesignee, cat: Catalogue, min = 1): boolean {
  return competencesTenues(c).some((s) => competenceCouverte(ref, s, cat) && (s.advances ?? 0) >= min) || augmentationsDe(c, ref, cat) >= min;
}

/** La Psychologie de `tester` à `aucunTestSocialEnvers` dont la Cible vise la source `envers` : il ne mène ni ne soutient
 *  alors un Test de Sociabilité avec elle, sauf immunité à la Psychologie. LDB 21 l.39 ; CRB 041 l.37 ; CRB 115 l.136 */
export function psychologieQuiInterdit(tester: Combatant, envers: SourcePsy, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  if (isPsychImmune(tester, undefined, cat)) return undefined;
  return effectivePsychTraits(tester, cat).find((t) => t.cible && entreeDe('psychologies', t.type, cat)?.aucunTestSocialEnvers && vise(t.cible, envers, 'percu', tester, cat))?.type;
}

/** Une Psychologie de `tester` lui interdit-elle tout Test social avec la source `envers` (`psychologieQuiInterdit`) ? */
export const testSocialInterdit = (tester: Combatant, envers: SourcePsy, cat: Catalogue = catalogueDuProcessus()): boolean =>
  psychologieQuiInterdit(tester, envers, cat) !== undefined;

/** Les lignes sociales que l'entrée psy `p` pose à son porteur envers un membre de sa Cible, selon que l'affliction y est
 *  `active` : le % du Trait contenu (`containedSocialMod`), le Désavantage du Trait possédé et le DR de l'affliction
 *  active (`socialEnversLaCible`). LDB 21 l.19, l.48 ; CRB 041 l.17 ; CRB 115 l.15 ; lecture A49 de #6165 */
export function lignesSocialesDeLaPsy(p: EntreeDuDataset<'psychologies'>, active: boolean): LigneDeModificateur[] {
  const commun = { label: p.label, famille: 'jet' as const, ref: { category: 'psychologies', id: p.id } };
  const lignes: LigneDeModificateur[] = [];
  if (p.containedSocialMod != null && !active) lignes.push({ ...commun, value: p.containedSocialMod });
  if (p.socialEnversLaCible?.desavantage) lignes.push({ ...commun, sens: 'desavantage', cause: `psychologies/${p.id}` });
  if (p.socialEnversLaCible?.drSiActive && active) lignes.push({ ...commun, dr: p.socialEnversLaCible.drSiActive });
  return lignes;
}

/** Les modificateurs sociaux des Traits psy ciblés de `tester` envers la source `envers`, rangés par unité : chaque Trait
 *  possédé dont la Cible la vise donne ses lignes (`lignesSocialesDeLaPsy`), selon que son affliction y est
 *  active. Seule lecture des Traits psy ciblés d'un Test social ; l'immunité à la Psychologie (LDB 17 l.59) les tait. */
export function modificateursSociauxPsy(tester: Combatant, envers: SourcePsy, cat: Catalogue = catalogueDuProcessus()): ModificateursDuTest {
  const m: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  if (isPsychImmune(tester, undefined, cat)) return m;
  const traits = effectivePsychTraits(tester, cat);
  for (const p of collectionDuCatalogue('psychologies', cat)) {
    if (!traits.some((t) => t.type === p.id && t.cible && vise(t.cible, envers, 'percu', tester, cat))) continue;
    const active = (tester.psychState ?? []).some((a) => a.type === p.id && a.active && a.cible && vise(a.cible, envers, 'percu', tester, cat));
    verser(m, ...lignesSocialesDeLaPsy(p, active));
  }
  return m;
}

/** Le Test `test` se mesure-t-il au Statut de son interlocuteur : il en déclare un (`vsStatus`), et une rangée en vigueur
 *  de la règle du Statut vise sa Compétence ? LDB 08 l.57-83 ; CRB 028 l.78-82 */
export const seMesureAuStatut = (test: Pick<FlowTest, 'skill' | 'vsStatus'>, cat: Catalogue): boolean =>
  test.vsStatus !== undefined && rangeesDeRegle(REGLE_DU_STATUT, cat).some((r) => viseLaCompetence(r.skills, test));

const viseLaCompetence = (skills: readonly string[] | undefined, { skill }: Pick<FlowTest, 'skill'>): boolean =>
  !!skill && !!skills?.includes(skill.id);

/** Un Test face à un interlocuteur, dans la situation où il se joue : son monde, le combat engagé ou non, et l'issue du
 *  tirage de Réaction au Statut. */
type TestFaceAuStatut = Pick<FlowTest, 'skill' | 'vsStatus' | 'vsGroups' | 'contexte' | 'avisSurLeStatut'>
  & Pick<ConditionCtx, 'monde'> & { readonly adversaire?: Combatant } & { readonly roundDeCombat: boolean; readonly reaction: IssueDeReaction | undefined };

/** La ligne du Statut de `testeur` face à celui de son interlocuteur, rangée par unité : la première rangée vraie de la
 *  règle du Statut pour la Compétence du Test, sous la Réaction tirée, une pénalité que le testeur ignore ramenée à 0, et
 *  la source de qui l'introduit auprès d'un Échelon supérieur (`introduitAupres`) ; les plus favorables de celles de son
 *  Statut et de celles de ses identités `emprunts` (`identitesDEmprunt`).
 *  LDB 08 l.40-46, l.57-83 ; CRB 028 l.78-82 ; ADE3 17 l.33 ; LDB 10 l.568 ; CRB 021 l.672 */
export function modificateursDeStatut(testeur: Combatant, test: TestFaceAuStatut, cat: Catalogue, emprunts: readonly Status[] = []): ModificateursDuTest {
  const m: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  const vis = test.vsStatus;
  if (!vis || !seMesureAuStatut(test, cat) || test.reaction === 'braver-le-statut') return m;
  const competence = garanti(test.skill, 'vsStatus', 'Compétence du Test').id;
  const sien = (devant: readonly string[]) => statutPourLInterlocuteur(testeur, competence, vis, cat, devant);
  const introduit = introduitAupres(testeur, competence, cat);
  const vsGroups = groupesEnFace(test, cat);
  const ignoree = hasActiveFlag(testeur, 'penalitesDeStatutIgnorees');
  const parStatut = [sien, ...emprunts.map((statut) => () => statut)].map((statut) => {
    const cc: ConditionCtx = { ...contexteDuTesteur(testeur, { ...test, vsGroups, autrePartie: test.adversaire?.id }, cat, statut), roundDeCombat: test.roundDeCombat };
    const lue = premiereLigne(REGLE_DU_STATUT, (r) => viseLaCompetence(r.skills, test)
      && (!r.mendicite || test.contexte === 'mendicite') && (r.when === undefined || evalCondition(r.when, cc, cat)), cat);
    const ligne = test.reaction === 'opinions-extremes' ? sousUneOpinionExtreme(lue, test, cat) : lue;
    const compare = statut(vsGroups ?? []);
    const nommee = ligne && { ...ligne, label: t('social.ligneDeStatut', { rangee: ligne.label, cote: coteDesStatuts(compare, vis) }) };
    const source = ecartDeStatuts('echelon', compare, vis) < 0 ? introduit : undefined;
    return { lignes: [...(nommee ? [source ? sansPenalite(nommee) : nommee] : []), ...(source ? [source] : [])] };
  });
  const { lignes } = parStatut.reduce((a, b) => (faveurDe(b.lignes) > faveurDe(a.lignes) ? b : a));
  const double = passifsPosesSur(testeur).some((o) => o.op === 'statutDouble');
  verser(m, ...lignes.map((l) => (double ? doublee(l) : l)).map((l) => (ignoree ? sansPenalite(l) : l)));
  return m;
}

/** Ce que valent les lignes `lignes` à qui jette, pour les comparer à d'autres de la même règle : leurs montants, et ±1
 *  d'une source. */
const faveurDe = (lignes: readonly LigneDeModificateur[]): number => lignes.reduce((n, l) => n + ('sens' in l ? (l.sens === 'avantage' ? 1 : -1) : montantDe(l)), 0);

/** LDB 08 l.46, l.59 */
function sousUneOpinionExtreme(ligne: LigneDeModificateur | null, test: TestFaceAuStatut, cat: Catalogue): LigneDeModificateur | null {
  const { opinionsExtremes } = garanti(entreeDe('regles', REGLE_DU_STATUT, cat), REGLE_DU_STATUT, 'règle du Statut');
  if (!opinionsExtremes) return ligne;
  const base = ligne && 'value' in ligne ? ligne.value : 0;
  const avis = { favorable: 1, hostile: -1, 'non-renseigne': 0 }[test.avisSurLeStatut ?? regleActive('social-opinions-extremes-avis-par-defaut', cat) ?? 'non-renseigne'];
  const value = viseLaCompetence(opinionsExtremes.inverse, test) ? -base : base + avis * opinionsExtremes.avis;
  return value ? { label: libelleDeValeur(issueDeReactionSchema, 'opinions-extremes'), famille: 'jet', ref: refDeRegle(REGLE_DU_STATUT), value } : null;
}

/** ADE3 17 l.19 */
function doublee(ligne: LigneDeModificateur): LigneDeModificateur {
  if ('value' in ligne) return { ...ligne, value: 2 * ligne.value };
  return 'dr' in ligne ? { ...ligne, dr: 2 * ligne.dr } : ligne;
}

/** ADE3 17 l.33 */
function sansPenalite(ligne: LigneDeModificateur): LigneDeModificateur {
  if ('value' in ligne) return { ...ligne, value: Math.max(0, ligne.value) };
  return 'dr' in ligne ? { ...ligne, dr: Math.max(0, ligne.dr) } : ligne;
}

/** Pénalité de Sociabilité en valeur des Traits psy ciblés de `tester` envers la source `envers` — cumulable. */
export function socialPsychMod(tester: Combatant, envers: SourcePsy, cat: Catalogue = catalogueDuProcessus()): number {
  return socialPsychLines(tester, envers, cat).reduce((sum, l) => sum + l.value, 0);
}

/** Les lignes en valeur de `modificateursSociauxPsy`, que le monteur de jet reçoit fondues (`dansLaValeur`). */
export function socialPsychLines(tester: Combatant, envers: SourcePsy, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return modificateursSociauxPsy(tester, envers, cat).mods;
}

/** Libellé lisible du malus psy social (pour la modale de Test), ou undefined si aucun. Ex. « Animosité −20 ». */
export function socialPsychLabel(tester: Combatant, envers: SourcePsy, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const m = modificateursSociauxPsy(tester, envers, cat);
  const parts = [...m.mods, ...m.modsDR, ...m.sources].map((l) => `${l.label} ${montantAffiche(l)}`);
  return parts.length ? parts.join(' · ') : undefined;
}

/** Un Test (compétence ou caractéristique) relève-t-il de la **Sociabilité** (LDB 21 : malus psy −20/−10) ?
 *  Vrai si la caractéristique sous-jacente est `sociabilite` (Charme, Marchandage, Intimidation, Commérage…). */
export function isSocialTest(sujet: SujetDuJet, cat: Catalogue = catalogueDuProcessus()): boolean {
  return caracteristiqueDuSujet(sujet, cat) === 'sociabilite';
}

/** La Caractéristique d'un Test : la sienne, ou celle de sa Compétence chez l'espèce `espece` ; `undefined` sans l'une ni
 *  l'autre. */
function caracteristiqueDuSujet({ skill, characteristic }: SujetDuJet, cat: Catalogue, espece?: string): CharKey | undefined {
  return characteristic ?? (skill ? skillCharKeyById(skill.id, cat, espece) : undefined);
}

/** Vrai quand un effet actif interdit à `c` toute Chance, ou celle des Tests de la Caractéristique de `sujet`
 *  (`ActiveEffect.chanceInterdite`) ; sans `sujet`, la dépense n'est pas celle d'un Test. Lustria 83 l.126 ; CRB 047 l.77 */
export function chanceInterdite(c: Combatant, sujet: SujetDuJet | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  const car = sujet && caracteristiqueDuSujet(sujet, cat, c.species);
  return effetsAgissants(c).some((e) => e.chanceInterdite === 'toute' || (car !== undefined && e.chanceInterdite === car));
}

/** Le Test au choix où `actor` a la plus forte valeur, parmi ceux qu'il peut tenter (`peutTenter`), et cette valeur ;
 *  `null` s'il n'en tente aucun. Le choix d'un Test, jamais d'un acteur. `sense` : transmis à `testValue`. */
export function meilleurTestDe<T extends TestDesigne>(
  actor: Combatant,
  tests: readonly T[],
  sense: PairedSense | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { test: T; value: number } | null {
  const r = maxBy(tests.filter((test) => peutTenter(actor, test, cat)), (test) => testValue(actor, test, sense, cat));
  return r ? { test: r.item, value: r.value } : null;
}

/** Meilleure OPTION TENTABLE pour un acteur parmi un catalogue d'options portant des Tests (`testsDe`) :
 *  score d'une option = le meilleur Test que l'acteur peut tenter dedans (`meilleurTestDe`,
 *  `peutTenter`) ; une option qu'il ne peut pas tenter ne concourt pas. Argmax via `maxBy` ; `null` si
 *  aucune option n'est tentable. LDB 09 l.30. */
export function bestSkilledOption<T>(
  actor: Combatant,
  options: readonly T[],
  testsDe: (option: T) => readonly TestDesigne[],
  cat: Catalogue = catalogueDuProcessus(),
): { option: T; value: number } | null {
  const tentables = options.flatMap((option) => {
    const b = meilleurTestDe(actor, testsDe(option), undefined, cat);
    return b ? [{ option, value: b.value }] : [];
  });
  return maxBy(tentables, (x) => x.value)?.item ?? null;
}

/** DÉTAIL d'un Soutien (LDB 12 l.187-200 ; CRB 024 l.144-146) tel qu'il s'AFFICHE : combien de membres soutiennent, le
 *  bonus total qu'ils octroient au `4e`, l'Avantage qu'ils donnent au `5e`. FORME UNIQUE, partagée par le moteur
 *  (`candidatsDuGroupe`), les pendings qui la portent (`noyau/pendings/`), la primitive de breakdown
 *  qui la rend en ligne de mod (`soutienMod`) et le monteur de ligne qui en fait l'aide de la cible (`rollLine`). */
export interface SupportDetail {
  count: number;
  bonus: number;
  /** Les SOUTIENS eux-mêmes, par id de Combattant — la provenance du bonus est une STRUCTURE, jamais
   *  un libellé composé. Rendue en micro-chips (`ModLine.by`). */
  ids: string[];
  /** La source d'Avantage que l'aide donne au Test du meneur (rangée `aide` de `soutien`), absente sans aidant ou sans
   *  rangée en vigueur. CRB 024 l.144 */
  avantage?: readonly [LigneDeSource];
}

/** Ligne de mod « Soutien » (LDB 12) — SOURCE UNIQUE : le bonus d'un jet de GROUPE soutenu s'affiche
 *  comme TOUT autre modificateur (ligne du breakdown, verte si +), pas fondu dans la base ni relégué
 *  en sous-titre. `undefined` si personne ne soutient (aucune ligne « Soutien +0 » inventée).
 *  La provenance ne porte QUE des ids : le moteur est pur, et le NOM se résout au RENDU (couture
 *  unique) — un résolveur à fournir par appelant s'oublie, et l'écran affiche
 *  alors l'id brut (recette B3a). */
export function soutienMod(support: SupportDetail | undefined, cat: Catalogue = catalogueDuProcessus()): ModLine | undefined {
  if (!support || support.bonus <= 0) return undefined;
  return {
    label: refLabel('regles', refDeRegle('soutien'), undefined, cat),
    value: support.bonus,
    famille: 'jet',
    ref: refDeRegle('soutien'),
    by: (support.ids ?? []).map((id) => ({ id })),
  };
}

/** La `cible` d'un Test que `support` soutient : aidée quand le soutien est un Avantage, intacte sinon (le bonus du `4e`
 *  est déjà fondu dans sa valeur). SOURCE UNIQUE du passage d'un soutien à l'aide d'une cible. CRB 024 l.144 */
export function cibleSoutenue(cible: Cible, support: SupportDetail | undefined): Cible {
  return (support?.avantage ?? []).reduce(avecSource, cible);
}

/** Le soutien d'un Test étendu tel qu'il entre dans le Test du meneur : le bonus du `4e` ; au `5e`, aucun, l'aide d'un
 *  Test étendu n'étant pas un Avantage. LDB 12 l.187-200 ; CRB 076 l.115 */
export const soutienDuMeneurEtendu = (support: SupportDetail): SupportDetail | undefined => (support.avantage ? undefined : support);

/** DÉFAIT le Soutien FONDU dans une valeur de jet (la valeur soutenue = meneur + bonus) : la base
 *  AFFICHÉE redevient celle du meneur seul et le Soutien reprend sa place de ligne de mod. SOURCE
 *  UNIQUE du geste « base = value − Soutien » que chaque surface soutenue réécrivait (Activité,
 *  Dissipation, Rechargement d'Arme d'équipe, Test de scène, étape de cascade, récap de voyage). */
export function supportSplit(value: number, support: SupportDetail | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): { base: number; mods: ModLine[] } {
  const m = soutienMod(support, cat);
  return { base: value - (m?.value ?? 0), mods: m ? [m] : [] };
}

/**
 * DÉFAIT une valeur de Test FONDUE en base NUE + composantes NOMMÉES : le Soutien (`supportSplit`)
 * PUIS toutes les composantes de `testValue` (`testValueParts` — États, Encombrement, séquelles,
 * passifs, effets, outil manquant). SOURCE UNIQUE du geste d'affichage des surfaces hors combat
 * (Test de scène, Activité, Évaluation, Dissipation, Soin, Chirurgie).
 *
 * La CIBLE ne bouge pas : `base + Σ mods === value` par construction, et la base rendue vaut alors
 * `skillBaseValue` (+ `fused`, la part déjà fondue et annoncée AILLEURS par l'appelant — le malus
 * psy social d'un Test de scène, `LDB 21`).
 *
 * GARDE DE RECONSTRUCTION : les composantes ne sortent QUE si elles reconstruisent EXACTEMENT la
 * valeur jetée (`skillBaseValue + Σ parts + fused === value − Soutien`). Une valeur produite par une
 * AUTRE formule (valeur de combat, Caractéristique nue, soigneur PNJ sans fiche) retombe sur
 * `supportSplit` : l'écran ne nomme jamais une composante que le jet n'a pas subie.
 *
 * `exact` DIT laquelle des deux voies a servi — l'invariant arithmétique, lui, tient dans les DEUX
 * (la base est une soustraction : elle absorbe n'importe quelle erreur de l'appelant). Sans ce
 * drapeau, un appelant qui déclare un modificateur qu'il n'a pas fondu obtient une ligne cohérente
 * mais une base FAUSSE, en silence. `false` ⇒ la base n'est PAS le Niveau de Compétence nu.
 */
export function testValueSplit(
  c: Combatant | undefined,
  value: number,
  opts: { support?: SupportDetail; sujet?: SujetContextualise; sense?: PairedSense; fused?: number } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { base: number; mods: ModLine[]; exact: boolean } {
  const sup = supportSplit(value, opts?.support, cat);
  const sujet = opts?.sujet;
  // Rien à décomposer (côté MONDE, Test sans compétence ni caractéristique) : la valeur EST la base,
  // il n'y a aucune reconstruction à rater.
  if (!c || !sujet || (!sujet.skill && !sujet.characteristic)) return { ...sup, exact: true };
  const [parts, nu] = surFichesFigees([c], () => [testValueParts(c, sujet, opts.sense, cat), skillBaseValue(c, sujet, cat)] as const);
  const sum = parts.reduce((s, p) => s + p.value, 0);
  if (nu + sum + (opts.fused ?? 0) !== sup.base) return { ...sup, exact: false };
  return { base: sup.base - sum, mods: [...sup.mods, ...parts], exact: true };
}

/** Le Soutien de chacun de ceux dont l'aura soutient `meneur` sur `sujet` (op `assistance` de ses `passifsProjetes`), le plus fort
 *  de ses auras, celui de tout aidant sans `bonus` ; des seuls `employes` hors du jeu (`horsJeu`) au besoin. ADE3 71 l.11 ;
 *  VDM 83 l.134 ; ADE3 11 l.21 */
function assistances(meneur: Combatant, { skill }: SujetDuJet, employes = false): Map<string, number> {
  const out = new Map<string, number>();
  for (const { op, de, horsJeu } of passifsRecus(meneur)) {
    if (!skill || de === undefined || (employes && !horsJeu) || op.op !== 'assistance' || !op.tests.some((t) => refCouvre(t.skill, skill))) continue;
    out.set(de, Math.max(out.get(de) ?? 0, op.bonus ?? assistBonus(1, 1)));
  }
  return out;
}

/** Les ids de ceux dont l'aura soutient `meneur` sur `sujet` (`assistances`), chacun une fois. ADE3 71 l.11 */
export const assistantsDe = (meneur: Combatant, sujet: SujetDuJet): string[] => [...assistances(meneur, sujet).keys()];

/** Les ids de ceux d'entre eux que le jeu ne porte pas : les employés de son Entreprise. ADE3 11 l.21 */
export const employesQuiAssistent = (meneur: Combatant, sujet: SujetDuJet): string[] => [...assistances(meneur, sujet, true).keys()];

/** L'aura d'`aidant` soutient-elle `meneur` sur `sujet` (`assistantsDe`) ? Il soutient alors sans Augmentation
 *  (`aidantsEligibles`), sans être adjacent (`adjacentAuMeneur`), et quelle que soit sa valeur (`candidatsDuGroupe`).
 *  ADE3 71 l.11 */
export const assiste = (meneur: Combatant, aidant: Combatant, sujet: SujetDuJet): boolean => assistantsDe(meneur, sujet).includes(aidant.id);

/** Les aidants qui peuvent soutenir `leader` sur `sujet`, dans l'ordre de `party`, sans plafond : chaque autre membre
 *  qui peut tenter (`peutTenter`), qui a son Augmentation là où `soutien` l'exige (`augmentationExigee`) ou qui l'assiste
 *  (`assiste`), qu'aucun passif ne condamne au Test (−100), et qu'`eligible` admet (la géométrie, côté état).
 *  LDB 12 l.195-196 ; LDB 18 l.257 ; CRB 024 l.146 */
export function aidantsEligibles(
  party: readonly Combatant[],
  leader: Combatant,
  sujet: SujetDuJet,
  eligible: ((c: Combatant) => boolean) | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Combatant[] {
  const ref = sujet.skill;
  const advanceRequis = !!ref && (garanti(entreeDe('regles', 'soutien', cat)?.augmentationExigee, 'soutien', 'Augmentation exigée du Soutien') === 'toujours'
    || entreeDe('skills', ref.id, cat)?.acces === 'avancee');
  return party.filter((c) => c.id !== leader.id && peutTenter(c, undefined, cat)
    && (ref && advanceRequis ? hasSkillAdvance(c, ref, cat) || assiste(leader, c, sujet) : true)
    && skillModSum(c, ref, undefined, cat) > -100
    && (eligible ? eligible(c) : true));
}

/** Le Soutien que les aidants `aidants` (ids, dans l'ordre du groupe) donnent à `leader` sur `sujet` : la source de la
 *  rangée `aide` de `soutien` quand elle est en vigueur, que tous donnent ensemble ; sinon le bonus des plus forts sous
 *  le plafond (`ids.length === count`), chacun le sien (`assistances`). LDB 12 l.198 ; CRB 024 l.144-146 ; VDM 83 l.134 */
export function soutienDe(leader: Combatant, sujet: SujetDuJet, aidants: readonly string[], cat: Catalogue = catalogueDuProcessus()): SupportDetail {
  const aide = ligneDeRegle('soutien', 'aide', undefined, cat);
  if (aide && !('sens' in aide)) throw new Error('Règle « soutien » : la rangée « aide » en vigueur n’est pas une source d’Avantage.');
  if (aide) return { count: aidants.length, bonus: 0, ids: [...aidants], ...(aidants.length ? { avantage: [aide] as const } : {}) };
  const un = assistBonus(1, 1);
  const siens = assistances(leader, sujet);
  const bonusDeLAidant = (id: string) => siens.get(id) ?? un;
  const ids = [...aidants].sort((a, b) => bonusDeLAidant(b) - bonusDeLAidant(a)).slice(0, assistBonus(aidants.length, bonusDe(leader, effectiveSkillCharKey(leader, sujetEmploye(leader, sujet, cat), undefined, cat), undefined, cat)) / un);
  return { count: ids.length, bonus: ids.reduce((n, id) => n + bonusDeLAidant(id), 0), ids };
}

/** Le cran d'un Soutien, l'indice de la ligne qu'il monte : le nombre d'aidants qui comptent, un seul pour une aide
 *  qui est un Avantage. CRB 024 l.144 */
export const cranDuSoutien = (support: SupportDetail): number => (support.avantage ? 1 : support.count);

/** Qui peut aider, et à quelles conditions, dans un Test de groupe : `soutiens` du jeteur sur sa voie (défaut : les
 *  membres et, sans `eligible`, ceux dont l'aura l'assiste, `assistantsDe` ; les employés de son Entreprise l'assistent
 *  toujours, `employesQuiAssistent`), `eligible` juge un aidant pour un jeteur sur
 *  sa voie (LDB 12 l.196) ; `sansSoutien` : LDB 12 l.197. `extraMod` entre dans la valeur de chaque membre. */
export interface OptionsDuGroupe {
  soutiens?: (jeteur: Combatant, sujet: SujetDuJet) => readonly Combatant[];
  eligible?: (aidant: Combatant, jeteur: Combatant, sujet: SujetDuJet) => boolean;
  sansSoutien?: boolean;
  extraMod?: (c: Combatant) => number;
  sense?: PairedSense;
  /** Le seul jeteur, que le geste ou la donnée impose (Test subi, LDB 16 l.74) : il n'a pas à pouvoir tenter. */
  impose?: Combatant;
  /** Les aidants que la règle du Test tient pour formés, par id, comptés avant les autres : ni Augmentation, ni valeur, ni
   *  géométrie ne les écartent. Qui les fournit juge leur état (`betesDeChasse`). DSLF 126 l.61 */
  dresses?: readonly string[];
  /** Le nombre d'aidants au plus, que la règle du Test borne en deçà du plafond du jeteur, à toute édition. MDG 58 l.27 */
  aidantsMax?: number;
  /** Qui peut mener ou jeter seul le Test au lieu de qui possède sa Compétence (`possesses`), la mise hors d'action
   *  restant exclue ; les aidants n'en dépendent pas (`aidantsEligibles`). LDB 46 l.159 ; LDB 85 l.205-207 */
  tenter?: (c: Combatant) => boolean;
  /** Ce qui décide les sources d'Avantage de chaque membre, que sa chance compte : le contexte du Test et ses Conditions
   *  (`sourcesDAvantage`), et les sources que sa ligne lui déclare. CRB 024 l.50-54 ; CRB 021 l.5 */
  contexte?: ContexteDeTest;
  menace?: MenaceId;
  whenHolds?: JugeDesConditions;
  sources?: (c: Combatant) => readonly LigneDeSource[];
}

/** Une voie d'un Test au choix : le Test, la valeur qu'y a l'imposé d'une autre formule que `testValue` (`focalisationValue`,
 *  l'arme visée), où `extraMod` n'entre pas, la Difficulté qui lui est propre pour chaque jeteur (sans elle, celle de tout le
 *  Test), les modificateurs qu'il pose sur la cible, ses lignes de DR pour chaque jeteur, et ses propres sources
 *  d'Avantage. CRB 040 l.5 ; CRB 032 l.114 ; HEPG 51 l.97-168 */
export interface VoieDuTest {
  test: SujetDuJet;
  valeur?: number;
  difficulty?: Difficulty | ((actor: Combatant) => Difficulty);
  surLaCible?: readonly ModLine[];
  surLeDR?: (actor: Combatant) => readonly LigneDeDR[];
  sources?: readonly LigneDeSource[];
}

/** Un aidant éligible d'un candidat, et sa valeur seule sur la voie du candidat ; celle du candidat pour qui l'assiste
 *  (`assiste`), que rien n'en écarte, 0 pour un aidant dressé (`OptionsDuGroupe.dresses`), qui ne jette jamais.
 *  LDB 12 l.189, l.195-196 ; ADE3 71 l.11 ; DSLF 126 l.61 */
export interface AidantPossible { id: string; valeur: number }

/** Un membre qui peut jeter un Test de groupe : la voie qu'il prend, sa valeur seule (`valeur`), sa chance (`chance`,
 *  la valeur et ce que la voie pose sur la cible), ses aidants éligibles (`eligibles`), et le Soutien de ceux qui ne le
 *  dépassent pas, déjà fondu dans `soutenue`. LDB 12 l.189 */
export interface CandidatDuGroupe<V extends VoieDuTest = VoieDuTest> {
  actor: Combatant;
  voie: V;
  valeur: number;
  chance: number;
  eligibles: AidantPossible[];
  soutenue: number;
  support: SupportDetail | undefined;
}
