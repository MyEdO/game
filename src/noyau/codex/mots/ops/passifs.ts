/** Les phrases des ops : les passifs, que le jeu lit sans les jouer. */
import type { Formula } from '../../../../engine/ops/formules';
import { type Catalogue, coeurDeLaPartie } from '../../../../data/schemas/catalogue/catalogue';
import { deElide, listeEt, pluriel, t } from '../../../../i18n';
import { type ArmourBypass, CHAR_LABELS, libelleDeDifficulte, montantAffiche } from '../../../../engine/types';
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { deFormule, humanizeFormula, plural } from '../nombres';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { armourBypassCategorieSchema, metalOuGemmeSchema } from '../../../../data/schemas/grammaire/valeurs/armure';
import { groupesLabel, qualityRefLabel, refLabel } from '../../../../data/schemas/catalogue/libelles';
import { enversLisible } from '../portees';
import { avecSigne } from '../../../../lib/avecSigne';
import { ouLesLibelles, stateItal } from '../noms';
import { sizeCategorySchema } from '../../../../data/schemas/grammaire/valeurs/profil';
import { libelleDElan } from '../../../../engine/elan';
import { humanizeNiMod } from '../flux';
import { castingKindSchema } from '../../../../data/schemas/grammaire/valeurs/incantation';
import { momentDeLUsageSchema } from '../../../../data/schemas/grammaire/valeurs/carriere';
import { contexteDeTestSchema, genreDArmeSchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import type { MotsDesOps } from '../../humanize';

/** « une autre personne », « 2 autres personnes », « autant d’autres personnes que son Bonus d’Initiative ». */
function autresPersonnes(f: Formula, cat: Catalogue): string {
  if (typeof f === 'number') return t(f === 1 ? 'codex.autres.une' : 'codex.autres.nombre', { n: f });
  if ('bonusOf' in f) return t('codex.autres.bonus', { car: deElide(CHAR_LABELS[f.bonusOf]) });
  return t('codex.autres.formule', { formule: humanizeFormula(f, cat) });
}

// ---------------------------------------------------------------------------
// GameOp
// ---------------------------------------------------------------------------

/** Libellé JOUEUR du volet matériau d'`armourPierce.bypass` (LDB 62 l.268) — `undefined`/nombre = pas de volet matériau. */
const armourBypassCatLabel = (b: ArmourBypass | undefined): string | undefined =>
  typeof b === 'object' ? t('codex.op.perceArmure.pa', { n: b.nonMetal }) : typeof b === 'string' ? libelleDeValeur(armourBypassCategorieSchema, b) : undefined;

export const MOTS_DES_PASSIFS = {
  grantCareerSkill: (o, cat) => t('codex.op.octroiDeCompetenceDeCarriere', { nom: refLabel('skills', o.skill, undefined, cat) }),
  ouvrirDesTalents: (o, cat) => t('codex.op.ouvertureDeTalents', { noms: o.talents.map((x) => refLabel('talents', x, undefined, cat)).join(', '), premier: o.pxParConnu * o.inclus, suivant: o.pxParConnu }),
  multiplieLesBlessures: (o, cat) => t('codex.op.multiplieLesBlessures', { n: o.facteur, plus: o.plus ? t('codex.op.multiplieLesBlessures.plus', { n: o.plus }) : '', envers: enversLisible(o.envers, cat) }),
  confereDesQualites: (o, cat) => t('codex.op.armeGagneQualite', { qualites: o.qualities.map((q) => qualityRefLabel(q, cat)).join(', '), arme: t(`codex.op.armeGagneQualite.${o.genre ?? 'arme'}`), envers: enversLisible(o.envers, cat) })
    + (o.armureSiDeja === undefined ? '' : t('codex.op.armeGagneQualite.deja', { armure: t('codex.op.perceArmure.pa', { n: o.armureSiDeja.nonMetal }) })),
  plafondDActivites: (o) => t('codex.op.plafondDActivites', { n: o.n, s: pluriel(o.n) }),
  remiseEnPx: (o, cat) => t('codex.op.remiseEnPx', {
    pct: o.pct, achats: listeEt([...(o.spells ? [t('codex.op.remiseEnPx.sorts')] : []), ...(o.talents ?? []).map((id) => refLabel('talents', { id }, undefined, cat))]),
  }),
  subsisterAvecPeu: () => t('codex.op.moitieDesRations'),
  nourriParLeFourrage: () => t('codex.op.nourriParLeFourrage'),
  assistance: (o, cat) => t('codex.op.assistance', { tests: o.tests.map((x) => refLabel('skills', x.skill, undefined, cat)).join(', '), bonus: o.bonus === undefined ? '' : t('codex.op.assistance.bonus', { mod: avecSigne(o.bonus) }) }),
  nourrirLesSiens: (o, cat) => t(o.enRoute ? 'codex.op.nourrirLesSiens.enRoute' : 'codex.op.nourrirLesSiens', {
    autres: autresPersonnes(o.autres, cat),
    milieux: ouLesLibelles('milieux', o.milieux, cat),
    outils: ouLesLibelles('trappings', o.outils, cat),
  }),
  difficulteEnversLesFideles: (o, cat) => t('codex.op.difficulteEnversLesFideles', { difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)) }),
  facteurDeTemps: (o) => t(`codex.op.facteurDeTemps.${o.de}`, { n: o.facteur }),
  sonEtouffe: (o) => t(`codex.op.sonEtouffe.${o.sens}`),
  sentinelle: (o, cat) => {
    if (o.metalOuGemme) return t('codex.op.sentinelle.metalOuGemme', { matiere: o.metalOuGemme === ARG_TEMPLATE ? t('codex.op.sentinelle.matiereVisee') : libelleDeValeur(metalOuGemmeSchema, o.metalOuGemme) });
    if (!o.skill || o.value === undefined) return t(o.bruyante ? 'codex.op.sentinelle.signalBruyant' : 'codex.op.sentinelle.signal', { taille: libelleDeValeur(sizeCategorySchema, o.tailleMin) }) + (o.denombre ? t('codex.op.sentinelle.nombre') : '');
    return t('codex.op.sentinelle', { skill: refLabel('skills', o.skill, undefined, cat), n: o.value, taille: libelleDeValeur(sizeCategorySchema, o.tailleMin) });
  },
  incomingAdvantage: (o, cat) => libelleDElan('subi', { n: o.amount }, cat),
  multiplieLesSorts: (o) => t(o.axe === 'portee' ? 'codex.op.multiplieLesSorts.portee' : 'codex.op.multiplieLesSorts.duree', { n: o.facteur }),
  magieSure: (o) => t(`codex.op.magieSure.${o.contre}` as const),
  imparfaiteMineureIgnoree: () => t('codex.op.imparfaiteMineureIgnoree'),
  dissipeParForceMentale: () => t('codex.op.dissipeParForceMentale'),
  dissipationSansPortee: () => t('codex.op.dissipationSansPortee'),
  imposeLeDe: (o) => t(o.test === 'dissipation' ? 'codex.op.imposeLeDe.dissipation' : 'codex.op.imposeLeDe.tirCritique', { de: String(o.de).padStart(2, '0') }),
  maladresseEvitable: () => t('codex.op.maladresseEvitable'),
  ventsSurLesSorts: (o) => t('codex.op.ventsSurLesSorts', { n: o.radiusM }),
  blessuresContreDR: (o) => t('codex.op.blessuresContreDR', { n: o.plafond }),
  castingNumberMod: (o, cat) => t('codex.op.modificateurDeNiveauDIncantation', { mod: humanizeNiMod(o.modificateur, cat) }),
  // LDB 10 l.1022 ; LDB 85 l.302 ; CRB 115 l.174 ; CRB 021 l.394
  incomingSpellDRMod: (o, cat) => {
    if (o.auTest === 'chacune') return t('codex.op.modificateurDeDRDeSortSubi.cumul', { quantite: humanizeFormula(o.amount, cat) });
    if (o.auTest === 'nuisible') return t('codex.op.modificateurDeDRDeSortSubi.auTestNuisible', { quantite: humanizeFormula(o.amount, cat) });
    const effet = typeof o.amount === 'number' && o.amount < 0
      ? t(o.auTest ? 'codex.op.modificateurDeDRDeSortSubi.auTest' : 'codex.op.modificateurDeDRDeSortSubi.reduit', { n: -o.amount })
      : t('codex.op.modificateurDeDRDeSortSubi', { quantite: deFormule(o.amount, cat) });
    const sorts = [...(o.domains ?? []).map((id) => refLabel('domains', { id }, undefined, cat)), ...(o.familles ?? []).map((f) => libelleDeValeur(castingKindSchema, f))];
    return sorts.length ? t('codex.op.modificateurDeDRDeSortSubi.contre', { effet, sorts: sorts.join(', ') }) : effet;
  },
  attackKeyword: () => t('codex.op.motCleDAttaque'),
  echecDuSortHostile: (o) => t('codex.op.echecDuSortHostile', { n: o.chance }),
  briseALaPlaceDeLArmure: () => t('codex.op.briseALaPlaceDeLArmure'),
  initiativeContre: (o, cat) => t('codex.op.initiativeContre', { n: avecSigne(o.amount), groupe: refLabel('groups', o.groupe, undefined, cat) }),
  tailleEnForceOpposee: (o) => t('codex.op.tailleEnForceOpposee', { n: avecSigne(o.crans) }),
  marcheSousEtat: (o, cat) => t('codex.op.marcheSousEtat', { etat: refLabel('etats', o.etat, undefined, cat) }),
  esquiveInterdite: () => t('codex.op.esquiveInterdite'),
  statutDouble: () => t('codex.op.statutDouble'),
  decalageDeMeteo: (o) => t('codex.op.decalageDeMeteo', { mod: avecSigne(o.mod) }),
  decalageDeSite: (o) => t('codex.op.decalageDeSite', { mod: avecSigne(o.mod) }),
  trouvaillesAuMaximum: () => t('codex.op.trouvaillesAuMaximum'),
  coursMajore: (o) => t('codex.op.coursMajore', { pct: o.pct }),
  determinationAuTestEtendu: () => t('codex.op.determinationAuTestEtendu'),
  disponibilite: (o) => t('codex.op.disponibilite', { mod: avecSigne(o.mod) }),
  statutAuxTests: (o, cat) => t('codex.op.statutAuxTests', { echelons: o.echelons, s: plural(o.echelons, '', 's'), competences: o.skills.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') }),
  traitSuspendu: (o, cat) => t('codex.op.traitSuspendu', { trait: refLabel('traits', o.trait, undefined, cat) }),
  issueDeSeance: (o, cat) => t('codex.op.issueDeSeance', {
    moment: libelleDeValeur(momentDeLUsageSchema, o.moment).toLowerCase(),
    issues: o.issues.map((i) => t(`codex.op.issueDeSeance.${i}`)).join(t('codex.ou')),
    test: 'contexte' in o ? libelleDeValeur(contexteDeTestSchema, o.contexte!) : t('codex.op.issueDeSeance.instance'),
    dr: o.dr === undefined ? '' : t('codex.op.issueDeSeance.dr', { dr: humanizeFormula(o.dr, cat) }),
  }),
  jetDeTraitDivise: (o, cat) => t('codex.op.jetDeTraitReduit', { trait: refLabel('traits', o.trait, undefined, cat), n: o.parTranche }),
  desertionALaRelache: (o) => t('codex.op.desertionALaRelache', { seuil: o.seuil }),
  refusDeServir: (o) => t('codex.op.refusDeServir', { postes: listeEt(o.postes.map((p) => t(`tour.poste.${p}`))) }),
  weaponRollMod: (o, cat) => {
    if (o.inversion) return t(`codex.op.inversion.${o.phase === 'critique' || o.phase === 'attaque' ? o.phase : 'parade'}`, { envers: enversLisible(o.envers, cat) });
    if (o.reussiteANul) return t('codex.op.modificateurDeJetDArme.reussiteANul');
    if (o.phase === 'rechargement' && typeof o.flatMod === 'number' && o.flatMod) return t('codex.op.modificateurDeJetDArme.rechargement', { mod: avecSigne(o.flatMod) });
    if (o.phase === 'paradeAdverse' && typeof o.flatMod === 'number' && o.flatMod) return t('codex.op.modificateurDeJetDArme.paradeAdverse', { mod: avecSigne(o.flatMod) });
    if (o.phase !== 'toutTest') return `${t('codex.op.modificateurDeJetDArme')}${enversLisible(o.envers, cat)}`;
    return t('codex.op.modificateurDeJetDArme.toutTest', { mod: montantAffiche({ dr: o.drMod ?? 0 }), presence: o.presence ? t(o.presence.seul ? 'codex.op.modificateurDeJetDArme.sansPresence' : 'codex.op.modificateurDeJetDArme.presence', { hors: o.presence.hors.map((id) => refLabel('groups', { id }, undefined, cat)).join(', ') }) : '' });
  },
  weaponDamageMod: (o, cat) => o.plusPA ? t(o.chargeGated ? 'codex.op.modificateurDeDegatsDArme.plusPA.charge' : 'codex.op.modificateurDeDegatsDArme.plusPA', { genre: libelleDeValeur(genreDArmeSchema, o.plusPA) }) : `${t('codex.op.modificateurDeDegatsDArme')}${enversLisible(o.envers, cat)}${o.enversTraits ? t('codex.op.contre', { cible: o.enversTraits.map((id) => refLabel('traits', { id }, undefined, cat)).join(', ') }) : ''}`,
  armourPierce: (o) => {
    const categorie = armourBypassCatLabel(o.bypass);
    return (categorie ? t('codex.op.perceArmure.categorie', { n: o.amount, cat: categorie }) : t('codex.op.perceArmure', { n: o.amount })) + (o.ignoreBE ? t('codex.op.perceArmure.sansBE') : '');
  },
  parerLesTirs: () => t('codex.op.parade'),
  critOnRoll: (o, cat) => o.subi ? t('codex.op.critiqueSubi', { groupes: groupesLabel(o.subi, cat) }) : t('codex.op.critiqueSurJet'),
  fuiteDeCargaison: (o) => t('codex.op.fuiteDeCargaison', { enc: o.encParRound }),
  plafondDeVol: (o) => t('codex.op.plafondDeVol', { num: o.num, den: o.den }),
  ralentitLAssaut: (o) => t('codex.op.ralentitLAssaut', { n: o.metres }),
  invisibleJusquAuTir: () => t('codex.op.invisibleJusquAuTir'),
  demasquerLeFaux: (o) => t('codex.op.demasquerLeFaux') + (o.procede ? t('codex.op.demasquerLeFaux.procede') : ''),
  serrureDuGraveur: () => t('codex.op.serrureDuGraveur'),
  chatieLesProfanateurs: (o, cat) => t('codex.op.chatieLesProfanateurs', { etat: stateItal(o.etat.id, cat), domaine: refLabel('domains', o.domain, undefined, cat) }),
} satisfies Partial<MotsDesOps>;
