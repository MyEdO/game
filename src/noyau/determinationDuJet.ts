/**
 * LA DÉTERMINATION DANS UN JET (LDB 17 l.59) : l'immunité à la Psychologie que pose `depenserLaDetermination` frappe le
 * jet de son porteur encore ouvert — le malus psychologique du Test de scène (`PendingTest.psychMod`), sa rangée de
 * la bande de Psychologie (`BatchParticipant.immune`, `jetImmunise`). Ce module dit ce jet, le refus de l'immunité
 * qu'il fonde, et l'offre du verbe dans la fenêtre du jet (`fenetreDeDetermination`, lecteur PUR comme `fenetreDuButin`,
 * `reglages.ts`).
 */
import { choixDu } from './noeudDeChoix';
import type { RaisonDuRefus } from '../engine/journal';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Combatant } from '../engine/types';
import type { OptionDeDetermination } from './combatSlice';
import type { ChoixNomme } from './reglages';
import type { IdDeCombattant } from './designations';
import { fenetreDuJeu } from './combatAuto';
import { bandeCourante, testeDuTestEtendu } from './rollFlowSpecs';
import { actorIn } from './monde/combatants';
import { poseDeterminationCanceller, refusDeDetermination } from '../engine/conditions';
import { passifsPosesSur } from '../engine/suspension';
import { testValue } from '../engine/skills';
import { avecModificateur, cibleDe, clampTarget, contexteDuJet, sansCibleMesuree, type CibleMesuree } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { RULE_REF } from '../engine/ruleRefs';
import type { JetDUneFiche } from '../engine/apportsDeLaFiche';
import { apportsDuPorteur } from './soldeDuJet';
import { rangeesDuRoundCourant } from './progresEtendu';
import { etapeDActivite } from './interlude/activite';
import { subitLIvresse } from '../engine/passifsDIvresse';
import { catalogueDu } from '../engine/catalogueDu';
import { depenseOfferteDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { libelleDuLitteral, libelleDuParametre } from './libelles';
import { garanti } from '../lib/garanti';
import { nomEnVue } from './visionDuGroupe';
import { testDeSortie } from './sortieDeLEtat';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { refLabel } from '../data/schemas/catalogue/libelles';

const DEPENSER = 'depenserLaDetermination';

/** Le jet du combattant `id` que joue l'étape ouverte — le Test de scène qu'il tient, sa rangée de la bande courante —,
 *  s'il est de Psychologie, et s'il est lancé ; `null` : aucun. */
function jetDuPorteur(s: Jeu, id: IdDeCombattant): { psy: boolean; lance: boolean } | null {
  const test = s.pendingTest;
  if (test?.actorId === id) return { psy: !!test.psychMod, lance: test.roll != null };
  const bande = bandeCourante(s);
  const rangee = bande?.participants?.find((p) => p.id === id);
  return bande && rangee ? { psy: !!(bande.psychologieDeCombat || bande.psychologieDeRencontre), lance: !!rangee.result } : null;
}

/** Le refus de l'immunité à la Psychologie de `porteur` (LDB 17 l.59) : sa dépense offerte par l'édition de la partie
 *  (`characteristics.options`) ; pendant son jet, contre la Psychologie de ce jet et avant lui ; sa réserve
 *  (`refusDeDetermination`) ; hors de tout jet, hors combat, où les Rounds ne courent pas. `undefined` : ouverte. */
export function refusDImmunite(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant): RaisonDuRefus | undefined {
  if (!depenseOfferteDe('determination', 'immuniserALaPsychologie', catalogueDu(s))) return { motif: 'jetFerme', fermeture: 'nonOffert' };
  const jet = jetDuPorteur(s, porteur.id);
  if (jet?.lance) return { motif: 'jetFerme', fermeture: 'jetLance' };
  if (jet && !jet.psy) return { motif: 'determinationSansMalusPsy' };
  return refusDeDetermination(porteur, undefined, catalogueDu(s)) ?? (jet || s.battle ? undefined : { motif: 'determinationHorsCombat' });
}

/** Le Test étendu ouvert de `porteur` dont sa Détermination ignore les pénalités de Critique (op passive
 *  `determinationAuTestEtendu`) : celui d'une scène ou la séance d'un ouvrage ; `null` sans lui. HEPG 45 l.73 */
function testEtenduDuPorteur(s: Jeu, porteur: Combatant): { lance: boolean } | null {
  if (!passifsPosesSur(porteur).some((o) => o.op === 'determinationAuTestEtendu')) return null;
  const scene = s.pendingExtendedTest;
  if (scene?.actorId === porteur.id) return { lance: !!rangeesDuRoundCourant(scene)[0]?.result };
  const seance = etapeDActivite(s)?.etape;
  return seance?.extendedDrTarget != null && seance.actorId === porteur.id ? { lance: !!seance.result } : null;
}

/** Le Test étendu ouvert de `porteur` (`testEtenduDuPorteur`) sans les pénalités de ses Blessures critiques : ce qu'elles ôtent à
 *  sa valeur et à son DR (`poseDeterminationCanceller`) rendu à sa cible, pour tous ses Rounds, le jeteur arrêté comme par
 *  `jetImmunise` ; `null` quand elles n'y pèsent pas ou s'y ignorent déjà. PUR. HEPG 45 l.73 */
export function testEtenduSansCritiques(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant): Partial<Pick<Jeu, 'pendingExtendedTest' | 'pendingCascade'>> | null {
  if (!testEtenduDuPorteur(s, porteur)) return null;
  const cat = catalogueDu(s);
  const libre = structuredClone(porteur);
  poseDeterminationCanceller(libre, { scale: 'rounds', left: 1 }, porteur.label, [], cat);
  const { pendingExtendedTest: scene, pendingCascade: pc } = s;
  const rendre = (p: CibleMesuree, jet: JetDUneFiche): { valeur: number; mesure: CibleMesuree } | null => {
    const cible = cibleDe(p);
    const lue = (c: Combatant) => ({ valeur: testValue(c, jet.teste, undefined, cat), dr: apportsDuPorteur(s, jet, c, cible).dr });
    const [avec, sans] = [lue(porteur), lue(libre)];
    const valeur = Math.max(0, sans.valeur - avec.valeur);
    const dr = Math.max(0, sans.dr - avec.dr);
    if (!valeur && !dr) return null;
    return { valeur, mesure: clampTarget(avecModificateur(cible, valeur, dr), getTestPolicy(cat), cat) };
  };
  if (scene?.actorId === porteur.id) {
    const rendu = scene.critiquesIgnorees ? null : rendre(scene, { teste: testeDuTestEtendu(scene) });
    if (!rendu) return null;
    const fige = pc && { ...pc, participants: pc.participants.map((st, i) => (i === pc.cursor ? (({ candidats: _candidats, voie: _voie, voies: _voies, ...reste }) => reste)(st) : st)) };
    return { pendingExtendedTest: { ...sansCibleMesuree(scene), ...rendu.mesure, critiquesIgnorees: true }, ...(fige ? { pendingCascade: fige } : {}) };
  }
  const { etape: seance, activite } = garanti(etapeDActivite(s), porteur.id, 'séance d’ouvrage');
  if (!pc || !seance.teste || 'puissance' in seance.teste || activite.critiquesIgnorees) return null;
  const rendu = rendre(seance, { teste: seance.teste, ...contexteDuJet(seance) });
  if (!rendu) return null;
  const source = RULE_REF.determination;
  const mods = [...(seance.mods ?? []), ...(rendu.valeur ? [{ label: refLabel(source.category, source, undefined, cat), value: rendu.valeur, famille: 'jet' as const, ref: source }] : [])];
  const allegee: CascadeStep = { ...sansCibleMesuree(seance), ...rendu.mesure, mods, meta: { ...seance.meta, activiteEnCours: { ...activite, critiquesIgnorees: true as const } } };
  return { pendingCascade: { ...pc, participants: pc.participants.map((st) => (st.id === seance.id ? allegee : st)) } };
}

/** Le refus d'ignorer les Critiques au Test étendu `test` de `porteur` : avant son dé, quand ils y pèsent, une fois. HEPG 45 l.73 */
function refusAuTestEtendu(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, { lance }: { lance: boolean }): RaisonDuRefus | null {
  if (lance) return { motif: 'jetFerme', fermeture: 'jetLance' };
  return refusDeDetermination(porteur, undefined, catalogueDu(s)) ?? (testEtenduSansCritiques(s, porteur) ? null : { motif: 'jetFerme', fermeture: 'nonOffert' });
}

/** Les étapes à venir, au slot ou parquées, dont `acteur` décide ou lance. */
export const etapesQuiAttendent = (s: Jeu, acteur: Combatant) =>
  [...(s.pendingCascade ? [s.pendingCascade] : []), ...s.suspendedCascades].flatMap((c) => c.participants.slice(c.cursor)).filter((e) => e.actorId === acteur.id);

/** Refus de dépenser la Détermination de `porteur` pour `option` (l'État `etat` à retirer) : verdict UNIQUE du verbe
 *  `depenserLaDetermination` et de son offre `gesteDeDetermination`, d'abord l'offre de la dépense par l'édition de la
 *  partie (`characteristics.options`), puis le choix dû qui attend `porteur` (`choixDu`), dont il est
 *  peut-être le prix ; au Test étendu ouvert de qui le peut, les Critiques s'ignorent en toute édition et hors combat
 *  (`testEtenduDuPorteur`, HEPG 45 l.73). LDB 17 l.59-61 ; LDB 09 l.487 ; CRB 025 l.11 ; VDM 02 l.612 */
export function refusDeDepenserLaDetermination(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, option: OptionDeDetermination, etat?: string): RaisonDuRefus | null {
  const etendu = option === 'ignorerLesCritiques' ? testEtenduDuPorteur(s, porteur) : null;
  if (etendu) return refusAuTestEtendu(s, porteur, etendu);
  if (!depenseOfferteDe('determination', option, catalogueDu(s))) return { motif: 'jetFerme', fermeture: 'nonOffert' };
  if (etapesQuiAttendent(s, porteur).some((e) => e.meta?.optionsDuChoix && choixDu(e.meta.optionsDuChoix))) return { motif: 'mainTenue' };
  return (option === 'immuniserALaPsychologie' ? refusDImmunite(s, porteur)
    : refusDeDetermination(porteur, option === 'retirerUnEtat' ? etat : undefined, catalogueDu(s))
      ?? (option === 'retirerUnEtat' ? (etat ? undefined : { motif: 'etatNonPorte' }) : s.battle ? undefined : { motif: 'determinationHorsCombat' })
      ?? (option === 'ignorerLIvresse' && !subitLIvresse(porteur) ? { motif: 'sansMalusDIvresse' } : undefined)) ?? null;
}

/** L'offre de la Détermination dans la fenêtre d'un jet : contre la Psychologie qui s'y joue, le porteur, chacun fermé par
 *  son refus (`refusDImmunite`), l'immunité pour seule option, sans État ; au Test de sortie d'un État (`testDeSortie`),
 *  son porteur, le retrait pour seule option, cet État ; au Test étendu de qui le peut (`testEtenduDuPorteur`), lui, les
 *  Critiques ignorés pour seule option. */
export interface FenetreDeDetermination {
  porteur: ChoixNomme<IdDeCombattant>;
  option: ChoixNomme<OptionDeDetermination>;
  etat: ChoixNomme;
}

const libelle = (parametre: string): string => garanti(libelleDuParametre(DEPENSER, parametre), parametre, 'libellé de la dépense de Détermination');

/** La fenêtre de la Détermination quand l'étape d'un Test de scène, d'une bande ou d'une sortie d'État tient la main : ses
 *  porteurs sont le testeur, chaque rangée de la bande ; celle d'un Test étendu ou d'une séance d'ouvrage, pour qui y ignore ses
 *  Critiques ; `null` hors d'elles. PUR. */
export function fenetreDeDetermination(s: Jeu & Partial<CatalogueDeLaPartie>): FenetreDeDetermination | null {
  const { etape } = fenetreDuJeu(s) ?? {};
  const etendu = etape?.jet === 'testEtendu' ? s.pendingExtendedTest?.actorId : etapeDActivite(s)?.etape.actorId;
  const auTestEtendu = etendu === undefined ? undefined : actorIn(s, etendu);
  if (auTestEtendu ? !testEtenduDuPorteur(s, auTestEtendu) : !etape) return null;
  const sortie = testDeSortie(s);
  const ids = auTestEtendu ? [auTestEtendu.id] : sortie ? [sortie.porteur.id] : !etape ? null : etape.jet === 'test' ? [s.pendingTest?.actorId] : bandeCourante(s) === etape ? (etape.participants ?? []).filter((p) => p.interactive !== false).map((p) => p.id) : null;
  if (!ids) return null;
  const option: OptionDeDetermination = auTestEtendu ? 'ignorerLesCritiques' : sortie ? 'retirerUnEtat' : 'immuniserALaPsychologie';
  const options = ids.flatMap((id) => {
    const c = id ? actorIn(s, id) : undefined;
    return c ? [{ valeur: c.id, libelle: garanti(nomEnVue(s, c.id), c.id, 'porteur de la Détermination'), refus: refusDeDepenserLaDetermination(s, c, option, sortie?.etat) }] : [];
  });
  const etat = sortie ? { valeur: sortie.etat, libelle: dataLabel(garanti(entreeDe('etats', sortie.etat, catalogueDu(s)), sortie.etat, 'État quitté').label) } : { valeur: null, libelle: t('valeur.aucun') };
  return {
    porteur: { geste: { verbe: DEPENSER }, parametre: 'combattantId', libelle: libelle('combattantId'), choisie: null, options },
    option: { geste: { verbe: DEPENSER }, parametre: 'option', libelle: libelle('option'), choisie: option, options: [{ valeur: option, libelle: garanti(libelleDuLitteral(option, 'option'), option, 'libellé de la dépense') }] },
    etat: { geste: { verbe: DEPENSER }, parametre: 'etat', libelle: libelle('etat'), choisie: etat.valeur, options: [etat] },
  };
}
