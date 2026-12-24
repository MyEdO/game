/**
 * La carrière : ce que le niveau offre, les Talents qui agissent en combat, les sorts et miracles.
 */
import {
  spellCost,
  talentOuvre,
  spellSupportOf,
  castingKindOf,
  emplacementsDeDotation,
  valeursDeLEmplacement,
  preparerLesObjetsDuCatalogue,
  type ChoixDeDotation,
  makeRNG,
  bonusDe,
  effectiveMaxWounds,
  peutTenter,
  chancesDuJet,
  cibleDuJetDeCombat,
  cibleDuTest,
  type EtatDeJeu,
  type TestDesigne,
  testValue,
  weaponSkillId,
  CHAR_KEYS,
  type Combatant,
  type CharKey,
  characteristics,
  findCreatureById,
  findSpellById,
  entreeDe,
  type EntreeDuDataset,
  ligneDuHeros,
  refLabel,
  spells,
  memeSpecialisation,
  buildAdvancementView,
  simulerAchatsDeProgression,
  budgetDeDevis,
  butDuPas,
  conditionsDuNiveau,
  exigenceDuNiveau,
  HORS_COMBAT,
  niveauSuivant,
  offresDeCarac,
  offresDeCompetence,
  offresDeTalent,
  offreDuPas,
  pasDuPlan,
  planDe,
  pointsDe,
  simulerUnPas,
  talentDeLaVue,
  type CibleDuPas,
  type ConditionDuNiveau,
  type Exigence,
  type OffreDAchat,
  type OffreDeCarac,
  type OffreDeTalent,
  type RefDesignee,
  type Catalogue, type RaisonDuRefus,
} from '../../../../src/noyau';
import { articleDuCatalogue, maniement, type Maniement } from './equipement';

export {
  equipementManquant,
  libelleDeLaCondition,
  objetsManquants,
  offreDAchat,
  PAS,
  planDuNiveau,
  porterAuNiveau,
  porterParLeBudget,
  sourceDeLaGraine,
  suivreLePlan,
  type AchatAuNoyau,
  type CanalDAchat,
  type CibleDuPas,
  type EtapeDuPlan,
  type Exigence,
  type OffreDeTalent,
  type SelectionDuJeu,
} from '../../../../src/noyau';


/** Abréviation et libellé d'une Caractéristique, tels que la donnée les porte (`characteristics.json`). */
export function libelleDeCarac(k: CharKey): { abr: string; label: string } {
  const d = characteristics.find((x) => x.id === k);
  return { abr: d?.abr ?? k, label: d?.label ?? k };
}

export interface OffreDeCompetence extends OffreDAchat<VueDAvancement['skills'][number]['geste']> {
  ref: RefDesignee;
  points: number;
  cout: number | null;
  caracteristique: CharKey;
  valeur: number;
}

export interface Progression {
  niveau: number; titre: string; exigence: Exigence | null; complet: boolean; suivant: { niveau: number; titre: string; cout: number; refus: RaisonDuRefus | null } | null;
  conditions: ConditionDuNiveau[];
  caracs: OffreDeCarac[]; competences: OffreDeCompetence[]; talents: OffreDeTalent[];
}

type VueDAvancement = ReturnType<typeof buildAdvancementView>;

/** Les offres de progression du noyau avec les valeurs affichées par le roguelite. */
export function progression(c: Combatant): Progression {
  const vue = buildAdvancementView(HORS_COMBAT, c);
  const prochain = niveauSuivant(vue);
  return {
    niveau: vue.careerLevel, titre: vue.levelLabel, exigence: exigenceDuNiveau(c), complet: vue.completed,
    suivant: prochain ? { niveau: prochain.level, titre: prochain.label, cout: prochain.cost, refus: prochain.refus } : null,
    conditions: conditionsDuNiveau(c, vue),
    caracs: offresDeCarac(vue),
    competences: offresDeCompetence(vue).map(({ ref, label, points, cout, caracteristique, geste }) => ({
      ref, label, points, cout, caracteristique, valeur: testValue(c, { skill: ref }), geste,
    })),
    talents: offresDeTalent(vue),
  };
}

function simulerLePas(c: Combatant, vue: VueDAvancement, cible: CibleDuPas) {
  const offre = offreDuPas(vue, cible);
  if (!offre) return null;
  const avant = pointsDe(c, cible);
  const but = butDuPas(avant);
  const r = simulerUnPas(c, offre.geste, avant, but);
  return { ...r, points: pointsDe(r.heros, cible) - avant, but };
}

export function prochainPas(c: Combatant, cible: CibleDuPas): { fois: number; points: number; but: number; cout: number } | null {
  const devis = budgetDeDevis(c);
  const r = simulerLePas(devis, buildAdvancementView(HORS_COMBAT, devis), cible);
  return r?.refus === null ? { fois: r.fois, points: r.points, but: r.but, cout: r.cout } : null;
}

/** Une valeur avant et après un achat. */
export interface AvantApres { avant: number; apres: number }
/** Un pas de progression ou un Talent. */
export type AchatDeCarriere = CibleDuPas | { genre: 'talent'; ref: { id: string; spec?: string } };
/** Un Test de combat avant et après un achat : sa valeur, et ses chances en pour cent ; `attaque` : le Test
 *  d'attaque d'une arme. */
export interface EcartDeTest extends AvantApres { label: string; attaque: boolean; chances: AvantApres }

/** La Compétence `id` est-elle celle d'un Test d'attaque ? */
const estTestDAttaque = (id: string | undefined): boolean => id === weaponSkillId('melee') || id === weaponSkillId('distance');

/** Les Compétences de combat (`COMPETENCES_DU_COMBAT`) hors Test d'attaque que `c` peut tenter (`peutTenter`) : les
 *  siennes, spécialisation comprise, ou la Compétence de base qu'il n'a pas apprise. */
function competencesDeCombat(c: Combatant): { id: string; spec?: string }[] {
  return [...COMPETENCES_DU_COMBAT].filter((id) => !estTestDAttaque(id)).flatMap((id) => {
    const siennes = c.skills.filter((s) => s.id === id).map((s) => ({ id, ...(s.spec ? { spec: s.spec } : {}) }));
    return siennes.length ? siennes : peutTenter(c, { skill: { id } }) ? [{ id }] : [];
  });
}

/** Ce que `achat` change au héros `c` en combat après simulation de l'achat : le Test d'attaque de chaque arme
 *  `armes` du catalogue entre ses mains (`maniement`), puis celui de
 *  chaque Compétence de combat qu'il tente (`competencesDeCombat`, `testValue`) ou qu'il achète, avec leurs chances
 *  (`chancesDuJet`, le héros placé seul dans l'état `etat`) ; le Bonus de chaque Caractéristique (`bonusDe`) et les Blessures (`effectiveMaxWounds`).
 *  `null` si le noyau refuse l'achat. */
export function effetEnCombat(
  c: Combatant, achat: AchatDeCarriere, armes: readonly string[], etat: EtatDeJeu & { readonly catalogue: Catalogue },
): { tests: EcartDeTest[]; bonus: (AvantApres & { id: CharKey })[]; blessures: AvantApres } | null {
  const cat = etat.catalogue;
  const devis = budgetDeDevis(c);
  const vue = buildAdvancementView(HORS_COMBAT, devis);
  const talent = achat.genre === 'talent' ? talentDeLaVue(vue, achat.ref) : null;
  const r = achat.genre === 'talent'
    ? talent && simulerAchatsDeProgression(HORS_COMBAT, devis, [talent.geste])
    : simulerLePas(devis, vue, achat);
  if (!r || r.refus !== null) return null;
  const copie = r.heros;
  const chances = (heros: Combatant, teste: TestDesigne, attaque: boolean, valeur: number): number =>
    Math.round(100 * chancesDuJet({ ...etat, party: [heros] }, { porteur: heros.id, teste }, attaque || estTestDAttaque(teste.skill?.id) ? cibleDuJetDeCombat(valeur) : cibleDuTest(valeur)));
  const ecart = (label: string, attaque: boolean, avant: { teste: TestDesigne; valeur: number }, apres: { teste: TestDesigne; valeur: number }): EcartDeTest =>
    ({
      label, attaque, avant: avant.valeur, apres: apres.valeur,
      chances: { avant: chances(c, avant.teste, attaque, avant.valeur), apres: chances(copie, apres.teste, attaque, apres.valeur) },
    });
  const duManiement = (m: Maniement) => ({ teste: m.designe, valeur: m.attaque });
  const tenues = armes.map((id) => ({ id, m: maniement(c, id, cat) }));
  const attaques = tenues.map(({ id, m }) => ecart(`${articleDuCatalogue(id).label} · ${m.test}`, true, duManiement(m), duManiement(maniement(copie, id, cat))));
  const achetee = achat.genre === 'competence' && !tenues.some(({ m }) => m.designe.skill?.id === achat.ref.id && memeSpecialisation(m.designe.skill.spec, achat.ref.spec)) ? [achat.ref] : [];
  const competences = [...achetee, ...competencesDeCombat(copie).filter((r) => !achetee.some((a) => a.id === r.id && memeSpecialisation(a.spec, r.spec)))];
  return {
    tests: [...attaques, ...competences.map((ref) => ecart(refLabel('skills', ref), false, { teste: { skill: ref }, valeur: testValue(c, { skill: ref }) }, { teste: { skill: ref }, valeur: testValue(copie, { skill: ref }) }))],
    bonus: CHAR_KEYS.map((id) => ({ id, avant: bonusDe(c, id), apres: bonusDe(copie, id) })),
    blessures: { avant: effectiveMaxWounds(c), apres: effectiveMaxWounds(copie) },
  };
}

/** Les Compétences qu'un combat automatique teste. */
export const COMPETENCES_DU_COMBAT = new Set(['corps-a-corps', 'projectiles', 'esquive', 'calme', 'resistance', 'focalisation', 'priere', 'athletisme', 'intimidation']);
type CapacitesDUnTalent = NonNullable<EntreeDuDataset<'talents'>['combat']>;
/** Les capacités d'un Talent qui ne jouent que hors du combat : métier, Statut, revenus, études, commerce et équipage. */
const CAPACITES_HORS_DU_COMBAT: ReadonlySet<string> = new Set([
  'augmentationsA', 'aupresDUnEchelonSuperieur', 'bargainBonus', 'compteDoubleDansLEquipage', 'concoction', 'dosesEnPlus',
  'doubleLeProgresEtendu', 'echelonAuDessusSauf', 'entreeEnCarriere', 'relanceAdverseSurDouble', 'revenus',
] satisfies (keyof CapacitesDUnTalent)[]);
/** L'une des capacités `capacites`, par prise comprises, joue-t-elle en combat ? */
const agitEnCombat = ({ parPrise = [], ...capacites }: CapacitesDUnTalent): boolean =>
  [capacites, ...parPrise].some((c) => Object.keys(c).some((cle) => !CAPACITES_HORS_DU_COMBAT.has(cle)));
/** Le Talent agit-il dans un combat automatique, sous le catalogue de la partie `cat` : effet de combat, passif, effets,
 *  trait conféré, domaine ou voie de lanceur, ou bonus non manuel à un Test qu'un combat lance (`talents.json`) ? */
export function talentDeCombat(id: string, cat: Catalogue): boolean {
  const t = entreeDe('talents', id, cat);
  if (!t) return false;
  if ((t.combat && agitEnCombat(t.combat)) || t.passive || t.effects || t.confereTrait || t.grantsArcaneDomain) return true;
  return (t.test?.matches ?? []).some((m) => !('manual' in m && m.manual) && 'skill' in m && !!m.skill && COMPETENCES_DU_COMBAT.has(m.skill.id));
}

/** Les Talents que porte le héros : id, libellé, nombre de fois, et s'il agit en combat automatique (`talentDeCombat`). */
export const talentsAcquis = (c: Combatant, cat: Catalogue): { id: string; label: string; fois: number; combat: boolean }[] =>
  c.talents.map((t) => ({ id: t.talentId, label: refLabel('talents', { id: t.talentId, ...(t.spec ? { spec: t.spec } : {}) }), fois: t.times, combat: talentDeCombat(t.talentId, cat) }));

/** Libellé d'une Compétence, sa spécialisation comprise (`skills.json`). */
export const nomDeCompetence = (ref: { id: string; spec?: string }): string => refLabel('skills', ref);

/** Libellé d'un Talent, sa spécialisation comprise (`talents.json`). */
export const nomDeTalent = (ref: { id: string; spec?: string }): string => refLabel('talents', ref);

/** Ce qu'un sort ou une prière est (`spells.json`) : son libellé, sa nature (école, dieu, NI). */
export function ficheDuSort(id: string): { label: string; nature: string } {
  const s = findSpellById(id);
  const nature = s ? [`${s.ecole}${s.subType ? ` (${s.subType})` : ''}`, s.cn != null ? `NI ${s.cn}` : ''].filter(Boolean).join(' · ') : '';
  return { label: s?.label ?? id, nature };
}

/** Ce que le sort `id` coûte à `c` en PX, `null` s'il ne peut pas l'apprendre. */
export const prixDuSort = (c: Combatant, id: string): number | null => { const s = findSpellById(id); return s ? spellCost(c, s) : null; };

/** Libellé du Bestiaire d'une créature. */
export const nomDeCreature = (id: string): string => findCreatureById(id)?.label ?? id;

/** Les sorts ou miracles que le Talent `talent` spécialisé en `spec` ouvre (`talentOuvre`), du domaine ou culte `spec`
 *  ou des Arcanes communs à tous les domaines, et que le moteur joue (`spellSupportOf` mécanique ou partiel). LDB 47 l.309 */
export const sortsDeLaVoie = (talent: 'magie-des-arcanes' | 'invocation', spec: string): string[] => {
  const kind = castingKindOf(talent)!;
  return spells.filter((s) => talentOuvre({ kind, spec }, s) && !s.vents && (s.family !== 'arcane' || !s.domainId || s.domainId.id === spec) && spellSupportOf(s) !== 'narratif').map((s) => s.id);
};

/** Les sorts de la voie du Talent `talent` spécialisé en `spec` (`sortsDeLaVoie`) au plan de carrière de `c` sous le
 *  catalogue `cat` (`planDe`, `pasDuPlan`) : ceux que le plan fait apprendre, chacun au niveau où il le place ; si le
 *  plan n'en nomme aucun, tous ceux de la voie, au niveau où le plan nomme le Talent. MyEdO/game#6002 ; MyEdO/game#6622 */
export function sortsDuPlan(c: Pick<Combatant, 'career' | 'planDeCarriere'>, talent: 'magie-des-arcanes' | 'invocation', spec: string, cat: Catalogue): { id: string; niveau: number }[] {
  const plan = planDe(c, cat);
  const pas = plan ? pasDuPlan(plan) : [];
  const ouverts = sortsDeLaVoie(talent, spec);
  const nommes = pas.flatMap(({ niveau, achat }) => (achat.genre === 'sort' && ouverts.includes(achat.id) ? [{ id: achat.id, niveau }] : []));
  if (nommes.length) return nommes;
  const niveau = pas.find(({ achat }) => achat.genre === 'talent' && achat.ref.id === talent)?.niveau;
  return niveau === undefined ? [] : ouverts.map((id) => ({ id, niveau }));
}

/** Les possessions sélectionnées par le profil de recrutement, sous le catalogue `cat`, avec les branches tirées à la graine `graine`. */
export function dotationsDeCarriere(c: Combatant, niveaux: readonly number[], graine: number, cat: Catalogue) {
  const dotations = ligneDuHeros(c, c.career ?? '', cat).filter((l) => niveaux.includes(l.level)).flatMap((l) => l.trappings);
  const rng = makeRNG(graine);
  const choix: ChoixDeDotation = {};
  for (const e of emplacementsDeDotation(dotations)) {
    const valeurs = e.sorte === 'branches' ? valeursDeLEmplacement(e, c) : [];
    if (valeurs.length) choix[e.adresse] = valeurs[rng.int(0, valeurs.length - 1)];
  }
  return preparerLesObjetsDuCatalogue(dotations, choix, rng);
}
