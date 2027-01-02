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
  getTestPolicy,
  type EtatDeJeu,
  type TestDesigne,
  testValue,
  weaponSkillId,
  refCouvre,
  type Combatant,
  type CharKey,
  entreeDe,
  type EntreeDuDataset,
  ligneDuHeros,
  collectionDuCatalogue,
  natureDuSort,
  refLabelSousCatalogue,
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
  libelleDeLaCondition,
  objetsManquants,
  offreDAchat,
  PAS,
  planDuNiveau,
  porterAuNiveau,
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
export function libelleDeCarac(k: CharKey, cat: Catalogue): { abr: string; label: string } {
  const d = entreeDe('characteristics', k, cat);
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

/** Les offres de progression du noyau sous le catalogue `cat`, avec les valeurs affichées par le roguelite. */
export function progression(c: Combatant, cat: Catalogue): Progression {
  const vue = buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, c);
  const prochain = niveauSuivant(vue);
  return {
    niveau: vue.careerLevel, titre: vue.levelLabel, exigence: exigenceDuNiveau(c, cat), complet: vue.completed,
    suivant: prochain ? { niveau: prochain.niveau, titre: prochain.label, cout: prochain.cost, refus: prochain.refus } : null,
    conditions: conditionsDuNiveau(c, vue, cat),
    caracs: offresDeCarac(vue),
    competences: offresDeCompetence(vue).map(({ ref, label, points, cout, caracteristique, geste }) => ({
      ref, label, points, cout, caracteristique, valeur: testValue(c, { skill: ref }, undefined, cat), geste,
    })),
    talents: offresDeTalent(vue),
  };
}

function simulerLePas(c: Combatant, vue: VueDAvancement, cible: CibleDuPas, cat: Catalogue) {
  const offre = offreDuPas(vue, cible);
  if (!offre) return null;
  const avant = pointsDe(c, cible);
  const but = butDuPas(avant);
  const r = simulerUnPas(c, offre.geste, avant, but, cat);
  return { ...r, points: pointsDe(r.heros, cible) - avant, but };
}

export function prochainPas(c: Combatant, cible: CibleDuPas, cat: Catalogue): { fois: number; points: number; but: number; cout: number } | null {
  const devis = budgetDeDevis(c);
  const r = simulerLePas(devis, buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, devis), cible, cat);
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
export const estTestDAttaque = (id: string | undefined): boolean => id === weaponSkillId('melee') || id === weaponSkillId('distance');

/** Les Compétences de combat (`COMPETENCES_DU_COMBAT`) hors Test d'attaque que `c` peut tenter (`peutTenter`) : les
 *  siennes, spécialisation comprise, ou la Compétence de base qu'il n'a pas apprise. */
function competencesDeCombat(c: Combatant, cat: Catalogue): { id: string; spec?: string }[] {
  return [...COMPETENCES_DU_COMBAT].filter((id) => !estTestDAttaque(id)).flatMap((id) => {
    const siennes = c.skills.filter((s) => s.id === id).map((s) => ({ id, ...(s.spec ? { spec: s.spec } : {}) }));
    return siennes.length ? siennes : peutTenter(c, { skill: { id } }, cat) ? [{ id }] : [];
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
  const horsCombat = { ...HORS_COMBAT, catalogue: cat };
  const vue = buildAdvancementView(horsCombat, devis);
  const talent = achat.genre === 'talent' ? talentDeLaVue(vue, achat.ref) : null;
  const r = achat.genre === 'talent'
    ? talent && simulerAchatsDeProgression(horsCombat, devis, [talent.geste])
    : simulerLePas(devis, vue, achat, cat);
  if (!r || r.refus !== null) return null;
  const copie = r.heros;
  const chances = (heros: Combatant, teste: TestDesigne, attaque: boolean, valeur: number): number =>
    Math.round(100 * chancesDuJet({ ...etat, party: [heros] }, { porteur: heros.id, teste }, attaque || estTestDAttaque(teste.skill?.id) ? cibleDuJetDeCombat(valeur, undefined, 0, getTestPolicy(cat)) : cibleDuTest(valeur, undefined, 0, getTestPolicy(cat))));
  const ecart = (label: string, attaque: boolean, avant: { teste: TestDesigne; valeur: number }, apres: { teste: TestDesigne; valeur: number }): EcartDeTest =>
    ({
      label, attaque, avant: avant.valeur, apres: apres.valeur,
      chances: { avant: chances(c, avant.teste, attaque, avant.valeur), apres: chances(copie, apres.teste, attaque, apres.valeur) },
    });
  const duManiement = (m: Maniement) => ({ teste: m.designe, valeur: m.attaque });
  const tenues = armes.map((id) => ({ id, m: maniement(c, id, cat) }));
  const attaques = tenues.map(({ id, m }) => ecart(`${articleDuCatalogue(id).label} · ${m.test}`, true, duManiement(m), duManiement(maniement(copie, id, cat))));
  const achetee = achat.genre === 'competence' && !tenues.some(({ m }) => m.designe.skill?.id === achat.ref.id && memeSpecialisation(m.designe.skill.spec, achat.ref.spec)) ? [achat.ref] : [];
  const competences = [...achetee, ...competencesDeCombat(copie, cat).filter((r) => !achetee.some((a) => a.id === r.id && memeSpecialisation(a.spec, r.spec)))];
  return {
    tests: [...attaques, ...competences.map((ref) => ecart(nomDeCompetence(ref, cat), false, { teste: { skill: ref }, valeur: testValue(c, { skill: ref }, undefined, cat) }, { teste: { skill: ref }, valeur: testValue(copie, { skill: ref }, undefined, cat) }))],
    bonus: BONUS_DU_COMBAT.map((id) => ({ id, avant: bonusDe(c, id, undefined, cat), apres: bonusDe(copie, id, undefined, cat) })),
    blessures: { avant: effectiveMaxWounds(c, cat), apres: effectiveMaxWounds(copie, cat) },
  };
}

/** Les Caractéristiques dont le Bonus compte en combat : Dégâts, Blessures. */
const BONUS_DU_COMBAT: readonly CharKey[] = ['force', 'endurance', 'force-mentale'];
/** Les Compétences qu'un combat automatique teste. */
export const COMPETENCES_DU_COMBAT = new Set(['corps-a-corps', 'projectiles', 'esquive', 'calme', 'resistance', 'focalisation', 'priere', 'athletisme', 'intimidation']);
type CapacitesDUnTalent = NonNullable<EntreeDuDataset<'talents'>['combat']>;
/** Les capacités d'un Talent qui ne jouent que hors du combat : métier, Statut, revenus, études, commerce et équipage. */
const CAPACITES_HORS_DU_COMBAT: ReadonlySet<string> = new Set([
  'auDessusDesAutres', 'augmentationsA', 'aupresDUnEchelonSuperieur', 'bargainBonus', 'compteDoubleDansLEquipage', 'concoction', 'dosesEnPlus',
  'doubleLeProgresEtendu', 'entreeEnCarriere', 'grimpeLesParoisReservees', 'relanceAdverseSurDouble', 'revenus', 'voitLesVents',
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
  return (t.test?.matches ?? []).some((m) => !('manual' in m && m.manual) && 'skill' in m && !!m.skill && [...COMPETENCES_DU_COMBAT].some((id) => refCouvre({ id }, m.skill!)));
}

/** Les Talents que porte le héros : id, libellé, nombre de fois, et s'il agit en combat automatique (`talentDeCombat`). */
export const talentsAcquis = (c: Combatant, cat: Catalogue): { id: string; label: string; fois: number; combat: boolean }[] =>
  c.talents.map((t) => ({ id: t.id, label: nomDeTalent({ id: t.id, ...(t.spec ? { spec: t.spec } : {}) }, cat), fois: t.times, combat: talentDeCombat(t.id, cat) }));

/** Libellé d'une Compétence, sa spécialisation comprise (`skills.json`). */
export const nomDeCompetence = (ref: { id: string; spec?: string }, cat: Catalogue): string => refLabelSousCatalogue('skills', ref, undefined, cat);

/** Libellé d'un Talent, sa spécialisation comprise (`talents.json`). */
export const nomDeTalent = (ref: { id: string; spec?: string }, cat: Catalogue): string => refLabelSousCatalogue('talents', ref, undefined, cat);

/** Ce qu'un sort ou une prière est sous le catalogue `cat` (`spells.json`) : son libellé, sa nature (école, dieu, NI). */
export function ficheDuSort(id: string, cat: Catalogue): { label: string; nature: string } {
  const s = entreeDe('spells', id, cat);
  const [famille, rangement] = s ? natureDuSort(s, cat) : [];
  const nature = s ? [`${famille}${rangement ? ` (${rangement})` : ''}`, s.cn != null ? `NI ${s.cn}` : ''].filter(Boolean).join(' · ') : '';
  return { label: s?.label ?? id, nature };
}

/** Ce que le sort `id` coûte à `c` en PX sous le catalogue `cat`, `null` s'il ne peut pas l'apprendre. */
export const prixDuSort = (c: Combatant, id: string, cat: Catalogue): number | null => { const s = entreeDe('spells', id, cat); return s ? spellCost(c, s, cat) : null; };

/** Libellé du Bestiaire d'une créature. */
export const nomDeCreature = (id: string, cat: Catalogue): string => entreeDe('creatures', id, cat)?.label ?? id;

/** Les sorts ou miracles que le Talent `talent` spécialisé en `spec` ouvre (`talentOuvre`), du domaine ou culte `spec`
 *  ou des Arcanes communs à tous les domaines, et que le moteur joue (`spellSupportOf` mécanique ou partiel). LDB 47 l.307 */
export const sortsDeLaVoie = (talent: 'magie-des-arcanes' | 'invocation', spec: string, cat: Catalogue): string[] => {
  const kind = castingKindOf(talent, cat)!;
  return collectionDuCatalogue('spells', cat).filter((s) => talentOuvre({ kind, spec }, s, cat) && !s.ventsDeMagie && (s.famille !== 'arcane' || !s.domain || s.domain.id === spec) && spellSupportOf(s) !== 'narratif').map((s) => s.id);
};

/** Les sorts de la voie du Talent `talent` spécialisé en `spec` (`sortsDeLaVoie`) au plan de carrière de `c` sous le
 *  catalogue `cat` (`planDe`, `pasDuPlan`) : ceux que le plan fait apprendre, chacun au niveau où il le place ; si le
 *  plan n'en nomme aucun, tous ceux de la voie, au niveau où le plan nomme le Talent. MyEdO/game#6002 ; MyEdO/game#6622 */
export function sortsDuPlan(c: Pick<Combatant, 'career' | 'planDeCarriere'>, talent: 'magie-des-arcanes' | 'invocation', spec: string, cat: Catalogue): { id: string; niveau: number }[] {
  const plan = planDe(c, cat);
  const pas = plan ? pasDuPlan(plan) : [];
  const ouverts = sortsDeLaVoie(talent, spec, cat);
  const nommes = pas.flatMap(({ niveau, achat }) => (achat.genre === 'sort' && ouverts.includes(achat.id) ? [{ id: achat.id, niveau }] : []));
  if (nommes.length) return nommes;
  const niveau = pas.find(({ achat }) => achat.genre === 'talent' && achat.ref.id === talent)?.niveau;
  return niveau === undefined ? [] : ouverts.map((id) => ({ id, niveau }));
}

/** Les possessions sélectionnées par le profil de recrutement, sous le catalogue `cat`, avec les branches tirées à la graine `graine`. */
export function dotationsDeCarriere(c: Combatant, niveaux: readonly number[], graine: number, cat: Catalogue) {
  const dotations = ligneDuHeros(c, c.career ?? '', cat).filter((l) => niveaux.includes(l.niveau)).flatMap((l) => l.trappings);
  const rng = makeRNG(graine);
  const choix: ChoixDeDotation = {};
  for (const e of emplacementsDeDotation(dotations, cat)) {
    const valeurs = e.sorte === 'branches' ? valeursDeLEmplacement(e, c, cat) : [];
    if (valeurs.length) choix[e.adresse] = valeurs[rng.int(0, valeurs.length - 1)];
  }
  return preparerLesObjetsDuCatalogue(dotations, choix, rng);
}
