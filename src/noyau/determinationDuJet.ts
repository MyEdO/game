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
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Combatant } from '../engine/types';
import type { OptionDeDetermination } from './combatSlice';
import type { ChoixNomme } from './reglages';
import type { IdDeCombattant } from './designations';
import { fenetreDuJeu } from './combatAuto';
import { bandeCourante } from './rollFlowSpecs';
import { actorIn } from './monde/combatants';
import { refusDeDetermination } from '../engine/conditions';
import { subitLIvresse } from '../engine/passifsDIvresse';
import { catalogueDu } from '../engine/catalogueDu';
import { depenseOfferteDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { libelleDuLitteral, libelleDuParametre } from './libelles';
import { garanti } from '../lib/garanti';
import { nomEnVue } from './visionDuGroupe';
import { testDeSortie } from './sortieDeLEtat';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';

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

/** Les étapes à venir, au slot ou parquées, dont `acteur` décide ou lance. */
export const etapesQuiAttendent = (s: Jeu, acteur: Combatant) =>
  [...(s.pendingCascade ? [s.pendingCascade] : []), ...s.suspendedCascades].flatMap((c) => c.participants.slice(c.cursor)).filter((e) => e.actorId === acteur.id);

/** Refus de dépenser la Détermination de `porteur` pour `option` (l'État `etat` à retirer) : verdict UNIQUE du verbe
 *  `depenserLaDetermination` et de son offre `gesteDeDetermination`, d'abord l'offre de la dépense par l'édition de la
 *  partie (`characteristics.options`), puis le choix dû qui attend `porteur` (`choixDu`), dont il est
 *  peut-être le prix. LDB 17 l.59-61 ; LDB 09 l.487 ; CRB 025 l.11 ; VDM 02 l.612 */
export function refusDeDepenserLaDetermination(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, option: OptionDeDetermination, etat?: string): RaisonDuRefus | null {
  if (!depenseOfferteDe('determination', option, catalogueDu(s))) return { motif: 'jetFerme', fermeture: 'nonOffert' };
  if (etapesQuiAttendent(s, porteur).some((e) => e.meta?.optionsDuChoix && choixDu(e.meta.optionsDuChoix))) return { motif: 'mainTenue' };
  return (option === 'immuniserALaPsychologie' ? refusDImmunite(s, porteur)
    : refusDeDetermination(porteur, option === 'retirerUnEtat' ? etat : undefined, catalogueDu(s))
      ?? (option === 'retirerUnEtat' ? (etat ? undefined : { motif: 'etatNonPorte' }) : s.battle ? undefined : { motif: 'determinationHorsCombat' })
      ?? (option === 'ignorerLIvresse' && !subitLIvresse(porteur) ? { motif: 'sansMalusDIvresse' } : undefined)) ?? null;
}

/** L'offre de la Détermination dans la fenêtre d'un jet : contre la Psychologie qui s'y joue, le porteur, chacun fermé par
 *  son refus (`refusDImmunite`), l'immunité pour seule option, sans État ; au Test de sortie d'un État (`testDeSortie`),
 *  son porteur, le retrait pour seule option, cet État. */
export interface FenetreDeDetermination {
  porteur: ChoixNomme<IdDeCombattant>;
  option: ChoixNomme<OptionDeDetermination>;
  etat: ChoixNomme;
}

const libelle = (parametre: string): string => garanti(libelleDuParametre(DEPENSER, parametre), parametre, 'libellé de la dépense de Détermination');

/** La fenêtre de la Détermination quand l'étape d'un Test de scène, d'une bande ou d'une sortie d'État tient la main : ses
 *  porteurs sont le testeur, chaque rangée de la bande ; `null` hors d'elles. PUR. */
export function fenetreDeDetermination(s: Jeu & Partial<CatalogueDeLaPartie>): FenetreDeDetermination | null {
  const etape = fenetreDuJeu(s)?.etape;
  if (!etape) return null;
  const sortie = testDeSortie(s);
  const ids = sortie ? [sortie.porteur.id] : etape.jet === 'test' ? [s.pendingTest?.actorId] : bandeCourante(s) === etape ? (etape.participants ?? []).filter((p) => p.interactive !== false).map((p) => p.id) : null;
  if (!ids) return null;
  const option: OptionDeDetermination = sortie ? 'retirerUnEtat' : 'immuniserALaPsychologie';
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
