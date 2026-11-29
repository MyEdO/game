/**
 * La carrière : ce que le niveau offre, les Talents qui agissent en combat, les sorts et miracles.
 */
import {
  CAREER_SKILLS_ADVANCED,
  careerCompletionAdvances,
  modeleDe,
  casesDuNiveau,
  spellCost,
  talentOuvre,
  spellSupportOf,
  castingKindOf,
  emplacementsDeDotation,
  valeursDeLEmplacement,
  preparerLesObjetsDuCatalogue,
  recevoirLesObjetsDuCatalogue,
  type ChoixDeDotation,
  fabriqueLocale,
  makeRNG,
  refKey,
  bonusDe,
  effectiveMaxWounds,
  peutTenter,
  probabiliteDeReussite,
  testValue,
  weaponSkillId,
  CHAR_KEYS,
  type Combatant,
  type CharKey,
  characteristics,
  findSpellById,
  findTalentById,
  levelsForCareer,
  refLabel,
  spells,
  memeSpecialisation,
  buildAdvancementView,
  gesteDAchatDuSort,
  simulerAchatsDeProgression,
  type GesteDAchatDeProgression,
  type RefDesignee,
  type GesteFermable,
  type Jeu,
} from '../../../../src/noyau';
import { auHameau, type Geste } from './hameau';
import { articleDuCatalogue, maniement } from './equipement';


/** Abréviation et libellé d'une Caractéristique, tels que la donnée les porte (`characteristics.json`). */
export function libelleDeCarac(k: CharKey): { abr: string; label: string } {
  const d = characteristics.find((x) => x.id === k);
  return { abr: d?.abr ?? k, label: d?.label ?? k };
}

interface OffreDAchat<Achat extends GesteDAchatDeProgression> {
  label: string;
  geste: Achat;
}

interface OffreDeCarac extends OffreDAchat<GesteDAchatDeProgression<'acheterLaCaracteristique'>> {
  id: CharKey;
  points: number;
  cout: number | null;
}

export interface OffreDeCompetence extends OffreDAchat<GesteDAchatDeProgression<'acheterLaCompetence'>> {
  ref: RefDesignee;
  points: number;
  cout: number | null;
  carac: string;
  valeur: number;
}

export interface OffreDeTalent extends OffreDAchat<GesteDAchatDeProgression<'acheterLeTalent'>> {
  ref: RefDesignee;
  possede: number;
  cout: number;
  auMaxi: boolean;
  duNiveau: boolean;
  refus: string | null;
}

/** LDB 07 l.124-131 ; CRB 048 l.45 */
export type Exigence = { type: 'completion'; points: number; competences: number } | { type: 'cases'; cases: number; seuil: number };
export interface Progression {
  niveau: number; titre: string; exigence: Exigence | null; complet: boolean; suivant: { niveau: number; titre: string; cout: number; refus: string | null } | null;
  competencesDeCompletionValidees: number;
  talentDuNiveauAcquis: boolean;
  caracs: OffreDeCarac[]; competences: OffreDeCompetence[]; talents: OffreDeTalent[];
}

/** L'exigence du niveau courant de `c`, lue du moteur (`modeleDe(c).passage`, `careerCompletionAdvances`,
 *  `casesDuNiveau`) ; `null` au-delà du dernier seuil d'un passage par cases. LDB 07 l.124-131 ; CRB 048 l.45 */
export function exigenceDuNiveau(c: Combatant): Exigence | null {
  const niveau = c.careerLevel ?? 1;
  const passage = modeleDe(c).passage;
  switch (passage.type) {
    case 'completion': return { type: 'completion', points: careerCompletionAdvances(niveau), competences: CAREER_SKILLS_ADVANCED };
    case 'cases': {
      const seuil = passage.seuils[niveau - 1];
      return seuil === undefined ? null : { type: 'cases', cases: casesDuNiveau(c, c.career ?? '', niveau), seuil };
    }
  }
}

type VueDAvancement = ReturnType<typeof buildAdvancementView>;

const HORS_COMBAT = { battle: null, flags: {} };

function distinctesParRef<T>(rangees: readonly T[], refDe: (rangee: T) => RefDesignee): T[] {
  const vues = new Set<string>();
  return rangees.filter((r) => {
    const ref = refDe(r);
    const cle = refKey(ref.id, ref.spec);
    if (vues.has(cle)) return false;
    vues.add(cle);
    return true;
  });
}

function competencesDeCarriere(vue: VueDAvancement) {
  return distinctesParRef([
    ...vue.skills.filter((r) => r.inCareer).map((r) => ({
      ref: r.skill, label: r.label, points: r.advances, cout: r.nextCost, caracteristique: r.characteristic,
      geste: r.geste, dansUnEmplacement: r.dansUnEmplacement,
    })),
    ...vue.skillSlotsOpen.flatMap((r) => r.options.map((o) => ({
      ref: o.skill, label: o.display, points: o.ownedAdvances, cout: o.nextCost, caracteristique: o.characteristic,
      geste: o.geste, dansUnEmplacement: true,
    }))),
  ], (r) => r.ref);
}

function talentsDeCarriere(vue: VueDAvancement): OffreDeTalent[] {
  return distinctesParRef(vue.talents.flatMap((r): OffreDeTalent[] => r.options
    ? r.options.map((o) => ({
      ref: o.geste.args[1], label: o.display, possede: o.times, cout: o.nextCost, auMaxi: o.maxReached, geste: o.geste, duNiveau: r.duNiveau, refus: o.refus,
    }))
    : [{
      ref: r.geste.args[1], label: r.label, possede: r.times, cout: r.nextCost, auMaxi: r.maxReached, geste: r.geste, duNiveau: r.duNiveau, refus: r.refus,
    }]), (r) => r.ref);
}

const talentDeLaVue = (vue: VueDAvancement, ref: RefDesignee) =>
  talentsDeCarriere(vue).find((r) => r.ref.id === ref.id && memeSpecialisation(r.ref.spec, ref.spec));

const caracsDeCarriere = (vue: VueDAvancement): OffreDeCarac[] => vue.chars.filter((r) => r.inCareer).map((r) => ({
  id: r.key, label: r.label, points: r.advances, cout: r.nextCost, geste: r.geste,
}));

const niveauSuivant = (vue: VueDAvancement) => vue.targets.find((r) => r.level === vue.careerLevel + 1);

/** Les offres de progression du noyau avec les valeurs affichées par le roguelite. */
export function progression(c: Combatant): Progression {
  const vue = buildAdvancementView(HORS_COMBAT, c);
  const prochain = niveauSuivant(vue);
  return {
    niveau: vue.careerLevel, titre: vue.levelLabel, exigence: exigenceDuNiveau(c), complet: vue.completed,
    suivant: prochain ? { niveau: prochain.level, titre: prochain.label, cout: prochain.cost, refus: prochain.refus } : null,
    competencesDeCompletionValidees: vue.competencesDeCompletionValidees,
    talentDuNiveauAcquis: vue.talentDuNiveauAcquis,
    caracs: caracsDeCarriere(vue),
    competences: competencesDeCarriere(vue).map(({ ref, label, points, cout, caracteristique, geste }) => ({
      ref, label, points, cout, carac: libelleDeCarac(caracteristique).abr, valeur: testValue(c, { skill: ref }), geste,
    })),
    talents: talentsDeCarriere(vue),
  };
}

/** Une Caractéristique ou une Compétence de carrière, cible d'Augmentations. */
export type CibleDuPas = { genre: 'carac'; id: CharKey } | { genre: 'competence'; ref: { id: string; spec?: string } };

/** Les points que les Augmentations de `cible` ont ajoutés à sa valeur chez `c` (0 pour une Compétence inconnue). */
export function pointsDe(c: Combatant, cible: CibleDuPas): number {
  if (cible.genre === 'carac') return c.charAdvances?.[cible.id] ?? 0;
  return c.skills.find((s) => s.id === cible.ref.id && memeSpecialisation(s.spec, cible.ref.spec))?.advances ?? 0;
}

/** Un pas de progression : jusqu'au prochain multiple de cinq points. */
export const PAS = 5;
/** Le but en points d'un pas depuis `points` : le prochain multiple de `PAS`. */
const butDuPas = (points: number): number => points + PAS - (points % PAS);

const budgetDeDevis = (c: Combatant): Combatant => ({ ...c, xp: Number.MAX_SAFE_INTEGER });

function simulerUnPas(c: Combatant, geste: GesteDAchatDeProgression, points: number, but: number) {
  const fois = Math.ceil((but - points) / modeleDe(c).pas);
  const r = simulerAchatsDeProgression(HORS_COMBAT, c, Array.from({ length: fois }, () => geste));
  return { ...r, fois: r.couts.length, cout: r.couts.reduce((s, x) => s + x, 0) };
}

function offreDuPas(vue: VueDAvancement, cible: CibleDuPas) {
  if (cible.genre === 'carac') return vue.chars.find((r) => r.inCareer && r.key === cible.id);
  return competencesDeCarriere(vue).find((r) => r.ref.id === cible.ref.id && memeSpecialisation(r.ref.spec, cible.ref.spec));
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

/** Une étape d'un plan de niveau : l'achat, combien de fois, son libellé et ce qu'il coûte en tout ; `points` : ce
 *  qu'une étape d'Augmentations ajoute à la valeur. */
export type EtapeDuPlan = ({ genre: 'carac'; id: CharKey; points: number } | { genre: 'competence'; ref: { id: string; spec?: string }; points: number } | { genre: 'talent'; ref: { id: string; spec?: string } } | { genre: 'niveau' })
  & { label: string; fois: number; cout: number };

/** Le plan conseillé, dans l'ordre où ses achats sont simulés. LDB 07 l.118-131 ; CRB 048 l.45 */
export function planDuNiveau(c: Combatant, p: Progression, preferee: (ref: RefDesignee) => boolean = () => true): EtapeDuPlan[] {
  const exigence = p.exigence;
  if (!exigence) return [];
  let heros = budgetDeDevis(c);
  let vue = buildAdvancementView(HORS_COMBAT, heros);
  const etapes: EtapeDuPlan[] = [];
  const completion = exigence.type === 'completion' ? exigence : null;
  const talentAcquis = completion ? vue.talentDuNiveauAcquis : p.talents.some((t) => t.possede > 0);
  if (!vue.completed && !talentAcquis) {
    for (const talent of p.talents) {
      if (talent.auMaxi || (completion && !talent.duNiveau)) continue;
      const r = simulerAchatsDeProgression(HORS_COMBAT, heros, [talent.geste]);
      if (r.refus !== null) continue;
      heros = r.heros;
      vue = buildAdvancementView(HORS_COMBAT, heros);
      etapes.push({ genre: 'talent', ref: talent.ref, label: talent.label, fois: 1, cout: r.couts[0] });
      break;
    }
  }

  type Cible = {
    cible: CibleDuPas;
    label: string;
    points: number;
    palier: number;
    geste: GesteDAchatDeProgression;
  };
  const cleDe = ({ cible }: Cible) => cible.genre === 'carac' ? `carac:${cible.id}` : `competence:${refKey(cible.ref.id, cible.ref.spec)}`;
  const avant = (x: Cible, m: Cible) => completion
    ? Number(x.cible.genre === 'carac') - Number(m.cible.genre === 'carac') || x.palier - m.palier || x.points - m.points
    : x.palier - m.palier || m.points - x.points;
  const plafond = completion?.points ?? Infinity;
  const refusees = new Set<string>();
  while (!vue.completed) {
    const competences: Cible[] = completion && vue.competencesDeCompletionValidees >= completion.competences
      ? []
      : competencesDeCarriere(vue).filter((k) => !completion || k.dansUnEmplacement).map((k) => ({
        cible: { genre: 'competence', ref: k.ref }, label: k.label, points: k.points, geste: k.geste, palier: Number(preferee(k.ref)),
      }));
    const caracs: Cible[] = caracsDeCarriere(vue).map((k) => ({
      cible: { genre: 'carac', id: k.id }, label: k.label, points: k.points, geste: k.geste, palier: 1,
    }));
    const choisie = [...competences, ...caracs].reduce<Cible | undefined>((m, x) => (
      x.points < plafond && !refusees.has(cleDe(x)) && (!m || avant(x, m) > 0) ? x : m
    ), undefined);
    if (!choisie) break;
    const r = simulerUnPas(heros, choisie.geste, choisie.points, Math.min(butDuPas(choisie.points), plafond));
    if (r.refus !== null) refusees.add(cleDe(choisie));
    if (!r.fois) continue;

    const points = pointsDe(r.heros, choisie.cible) - choisie.points;
    etapes.push({ ...choisie.cible, label: choisie.label, fois: r.fois, points, cout: r.cout });
    heros = r.heros;
    vue = buildAdvancementView(HORS_COMBAT, heros);
  }

  const prochain = niveauSuivant(vue);
  if (prochain?.refus === null) etapes.push({ genre: 'niveau', label: prochain.label, fois: 1, cout: prochain.cost });
  return etapes;
}

/** Une valeur avant et après un achat. */
export interface AvantApres { avant: number; apres: number }
/** Un pas de progression ou un Talent. */
export type AchatDeCarriere = CibleDuPas | { genre: 'talent'; ref: { id: string; spec?: string } };
/** Un Test de combat avant et après un achat : sa valeur, et ses chances en pour cent ; `attaque` : le Test
 *  d'attaque d'une arme. */
export interface EcartDeTest extends AvantApres { label: string; attaque: boolean; chances: AvantApres }

/** Les Compétences de combat (`COMPETENCES_DU_COMBAT`) hors Test d'attaque que `c` peut tenter (`peutTenter`) : les
 *  siennes, spécialisation comprise, ou la Compétence de base qu'il n'a pas apprise. */
function competencesDeCombat(c: Combatant): { id: string; spec?: string }[] {
  return [...COMPETENCES_DU_COMBAT].filter((id) => id !== weaponSkillId('melee') && id !== weaponSkillId('distance')).flatMap((id) => {
    const siennes = c.skills.filter((s) => s.id === id).map((s) => ({ id, ...(s.spec ? { spec: s.spec } : {}) }));
    return siennes.length ? siennes : peutTenter(c, { skill: { id } }) ? [{ id }] : [];
  });
}

/** Ce que `achat` change au héros `c` en combat après simulation de l'achat : le Test d'attaque de chaque arme
 *  `armes` du catalogue entre ses mains (`maniement`), puis celui de
 *  chaque Compétence de combat qu'il tente (`competencesDeCombat`, `testValue`) ou qu'il achète, avec leurs chances
 *  (`probabiliteDeReussite`) ; le Bonus de chaque Caractéristique (`bonusDe`) et les Blessures (`effectiveMaxWounds`).
 *  `null` si le noyau refuse l'achat. */
export function effetEnCombat(
  c: Combatant, achat: AchatDeCarriere, armes: readonly string[],
): { tests: EcartDeTest[]; bonus: (AvantApres & { id: CharKey })[]; blessures: AvantApres } | null {
  const devis = budgetDeDevis(c);
  const vue = buildAdvancementView(HORS_COMBAT, devis);
  const talent = achat.genre === 'talent' ? talentDeLaVue(vue, achat.ref) : null;
  const r = achat.genre === 'talent'
    ? talent && simulerAchatsDeProgression(HORS_COMBAT, devis, [talent.geste])
    : simulerLePas(devis, vue, achat);
  if (!r || r.refus !== null) return null;
  const copie = r.heros;
  const ecart = (label: string, attaque: boolean, avant: number, apres: number): EcartDeTest =>
    ({
      label, attaque, avant, apres,
      chances: {
        avant: Math.round(100 * probabiliteDeReussite(avant)),
        apres: Math.round(100 * probabiliteDeReussite(apres)),
      },
    });
  const tenues = armes.map((id) => ({ id, m: maniement(c, id) }));
  const attaques = tenues.map(({ id, m }) => ecart(`${articleDuCatalogue(id).label} · ${m.test}`, true, m.attaque, maniement(copie, id).attaque));
  const achetee = achat.genre === 'competence' && !tenues.some(({ m }) => m.designe.skill?.id === achat.ref.id && memeSpecialisation(m.designe.skill.spec, achat.ref.spec)) ? [achat.ref] : [];
  const competences = [...achetee, ...competencesDeCombat(copie).filter((r) => !achetee.some((a) => a.id === r.id && memeSpecialisation(a.spec, r.spec)))];
  return {
    tests: [...attaques, ...competences.map((ref) => ecart(refLabel('skills', ref), false, testValue(c, { skill: ref }), testValue(copie, { skill: ref })))],
    bonus: CHAR_KEYS.map((id) => ({ id, avant: bonusDe(c, id), apres: bonusDe(copie, id) })),
    blessures: { avant: effectiveMaxWounds(c), apres: effectiveMaxWounds(copie) },
  };
}

/** Les Compétences qu'un combat automatique teste. */
export const COMPETENCES_DU_COMBAT = new Set(['corps-a-corps', 'projectiles', 'esquive', 'calme', 'resistance', 'focalisation', 'priere', 'athletisme', 'intimidation']);
/** Le Talent agit-il dans un combat automatique : effet de combat, passif, effets, trait conféré, domaine ou voie de
 *  lanceur, ou bonus non manuel à un Test qu'un combat lance (`talents.json`) ? */
export function talentDeCombat(id: string): boolean {
  const t = findTalentById(id);
  if (!t) return false;
  if (t.combat || t.passive || t.effects || t.confereTrait || t.grantsArcaneDomain) return true;
  return (t.test?.matches ?? []).some((m) => !('manual' in m && m.manual) && 'skill' in m && !!m.skill && COMPETENCES_DU_COMBAT.has(m.skill.id));
}

/** Les Talents que porte le héros : id, libellé, nombre de fois, et s'il agit en combat automatique (`talentDeCombat`). */
export const talentsAcquis = (c: Combatant): { id: string; label: string; fois: number; combat: boolean }[] =>
  c.talents.map((t) => ({ id: t.talentId, label: refLabel('talents', { id: t.talentId, ...(t.spec ? { spec: t.spec } : {}) }), fois: t.times, combat: talentDeCombat(t.talentId) }));

/** Libellé d'une Compétence, sa spécialisation comprise (`skills.json`). */
export const nomDeCompetence = (ref: { id: string; spec?: string }): string => refLabel('skills', ref);

/** Libellé d'un Talent, sa spécialisation comprise (`talents.json`). */
export const nomDeTalent = (ref: { id: string; spec?: string }): string => refLabel('talents', ref);

/** Ce que le livre dit d'un Talent (`talents.json`) : son texte, verbatim. */
export const texteDuTalent = (id: string): string => findTalentById(id)?.desc ?? '';

/** Ce que le livre dit d'un sort ou d'une prière (`spells.json`) : sa nature (école, dieu, NI) et son texte, verbatim. */
export function ficheDuSort(id: string): { label: string; nature: string; texte: string } {
  const s = findSpellById(id);
  const nature = s ? [`${s.ecole}${s.subType ? ` (${s.subType})` : ''}`, s.cn != null ? `NI ${s.cn}` : ''].filter(Boolean).join(' · ') : '';
  return { label: s?.label ?? id, nature, texte: s?.desc ?? '' };
}

/** Ce que le sort `id` coûte à `c` en PX, `null` s'il ne peut pas l'apprendre. */
export const prixDuSort = (c: Combatant, id: string): number | null => { const s = findSpellById(id); return s ? spellCost(c, s) : null; };

/** Libellé d'un sort ou d'un miracle (`spells.json`). */
export const nomDeSort = (id: string): string => findSpellById(id)?.label ?? id;

/** Un achat que le noyau offre : une Augmentation de Caractéristique ou de Compétence, un Talent, le niveau `niveau` de
 *  sa carrière, ou un sort. */
export type AchatAuNoyau = { genre: 'carac'; id: string } | { genre: 'competence'; ref: RefDesignee } | { genre: 'talent'; ref: RefDesignee } | { genre: 'niveau'; niveau: number } | { genre: 'sort'; id: string };

/** L'offre de l'achat `a` au héros `heroId` de l'état `s`, lue du noyau : la rangée de sa vue d'avancement
 *  (`buildAdvancementView`) ou l'achat du sort (`gesteDAchatDuSort`) ; `null` si le noyau ne l'offre pas. */
export function offreDAchat(s: Jeu, heroId: string, a: AchatAuNoyau): GesteFermable | null {
  if (a.genre === 'sort') return gesteDAchatDuSort(s, heroId, a.id);
  const c = s.party.find((h) => h.id === heroId);
  if (!c) return null;
  const vue = buildAdvancementView(s, c);
  switch (a.genre) {
    case 'carac': return vue.chars.find((r) => r.key === a.id) ?? null;
    case 'competence': return [...vue.skills, ...vue.skillSlotsOpen.flatMap((r) => r.options)].find((r) => r.skill.id === a.ref.id && memeSpecialisation(r.skill.spec, a.ref.spec)) ?? null;
    case 'talent': return talentDeLaVue(vue, a.ref) ?? null;
    case 'niveau': return vue.targets.find((t) => t.level === a.niveau) ?? null;
  }
}

/** La recrue `c` portée au niveau `niveau` de sa carrière par les achats du noyau (`auHameau`) : à chaque niveau, ce
 *  qu'il exige pour être complété (`planDuNiveau`), puis le niveau suivant, payés des seuls PX que ces achats coûtent. LDB 07 l.118-131 */
export function porterAuNiveau(c: Combatant, niveau: number, graine: number): Combatant {
  let porte = c;
  while ((porte.careerLevel ?? 1) < niveau) {
    const p = progression(porte);
    const cible = p.niveau + 1;
    const plan = planDuNiveau(porte, p);
    const gestes: Geste[] = plan.flatMap((x) => Array.from({ length: x.fois }, (): Geste =>
      (s) => offreDAchat(s, porte.id, x.genre === 'niveau' ? { genre: 'niveau', niveau: cible } : x)));
    const cout = plan.reduce((s, x) => s + x.cout, 0);
    const xp = porte.xp ?? 0;
    const [rendu] = auHameau([{ ...porte, xp: xp + cout }], gestes, graine++).groupe;
    if ((rendu.careerLevel ?? 1) !== cible || (rendu.xp ?? 0) !== xp) throw new Error(`porterAuNiveau : ${porte.career} ${cible} rendu au niveau ${rendu.careerLevel}, ${(rendu.xp ?? 0) - xp} PX d'écart`);
    porte = rendu;
  }
  return porte;
}

/** Les sorts ou miracles que le Talent `talent` spécialisé en `spec` ouvre (`talentOuvre`), du domaine ou culte `spec`
 *  ou des Arcanes communs à tous les domaines, et que le moteur joue (`spellSupportOf` mécanique ou partiel). LDB 47 l.309 */
export const sortsDeLaVoie = (talent: 'magie-des-arcanes' | 'invocation', spec: string): string[] => {
  const kind = castingKindOf(talent)!;
  return spells.filter((s) => talentOuvre({ kind, spec }, s) && (s.family !== 'arcane' || !s.domainId || s.domainId.id === spec) && spellSupportOf(s) !== 'narratif').map((s) => s.id);
};

/** Les possessions sélectionnées par le profil de recrutement, avec les branches tirées à la graine `graine`. */
export function preparerLesPossessionsDeCarriere(c: Combatant, niveaux: readonly number[], graine: number) {
  const dotations = levelsForCareer(c.career ?? '').filter((l) => niveaux.includes(l.level)).flatMap((l) => l.trappings);
  const rng = makeRNG(graine);
  const choix: ChoixDeDotation = {};
  for (const e of emplacementsDeDotation(dotations)) {
    const valeurs = e.sorte === 'branches' ? valeursDeLEmplacement(e, c) : [];
    if (valeurs.length) choix[e.adresse] = valeurs[rng.int(0, valeurs.length - 1)];
  }
  const objets = preparerLesObjetsDuCatalogue(dotations, choix, rng);
  return recevoirLesObjetsDuCatalogue(c, objets, fabriqueLocale(`n${graine}`));
}
