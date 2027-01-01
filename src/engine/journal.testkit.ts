/** Les lecteurs de test d'une entrée du journal (#4574). */
import { expect } from 'vitest';
import type { CampDuJet, EntreeDuJournal, SourceDuFait } from './journal';
import type { FaitApplique, MitigationDesBlessures, OpAppliquee } from './faits';
import type { CodexTarget } from './ruleRefs';
import type { CharKey, Combatant, EffectSource, HitLocation } from './types';
import { naitreLaTouche, type AttackResult, type ToucheDuCoup } from './modeDeCombat';
import type { CritiqueDuCombattant } from './critical';
import type { CritiqueDuNavire } from './shipCritical';
import type { CritiqueDeStructure } from './structureCritical';
import { nomDe } from './nom';
import { campOf } from './relations';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';

/** Ce qu'une entrée porte : le fait d'une entrée `fait`, la cible d'une entrée `donnee`, la
 *  Critique d'une entrée `critique`, `critiqueDeNavire` ou `critiqueDeStructure`, l'entrée elle-même pour un dé. */
export const donneeDe = (e: EntreeDuJournal): FaitApplique | CodexTarget | CritiqueDuCombattant | CritiqueDuNavire | CritiqueDeStructure | EntreeDuJournal =>
  (e.sorte === 'fait' ? e.fait : e.sorte === 'donnee' ? e.cible : e.sorte === 'critique' || e.sorte === 'critiqueDeNavire' || e.sorte === 'critiqueDeStructure' ? e.critique : e);

/** L'op que pose une entrée `fait` de genre `effet` ; `undefined` pour toute autre entrée. */
export const opPoseeDe = (e: EntreeDuJournal): OpAppliquee | undefined => (e.sorte === 'fait' && e.fait.genre === 'effet' && 'op' in e.fait && e.fait.valeur > 0 ? e.fait.op : undefined);

/** L'entrée de la fin de l'effet de libellé `libelle` que porte `c`, posé par `entite`. */
export const FIN = (c: Pick<Combatant, 'id' | 'label' | 'camp'>, libelle: string, entite?: EffectSource): EntreeDuJournal =>
  ({ sorte: 'fait', nom: nomDe(c), fait: { genre: 'effet', cible: c.id, camp: campOf(c), effetActif: { ...(entite ? { entite } : {}), libelle: dataLabel(libelle) }, valeur: -1 } });

/** L'entrée de la prolongation d'un Round de l'effet de libellé `libelle` que porte `c`, posé par `entite`. LDB 47 l.309 */
export const PROL = (c: Pick<Combatant, 'id' | 'label' | 'camp'>, libelle: string, entite?: EffectSource): EntreeDuJournal =>
  ({ sorte: 'fait', nom: nomDe(c), fait: { genre: 'effet', cible: c.id, camp: campOf(c), effetActif: { ...(entite ? { entite } : {}), libelle: dataLabel(libelle) }, valeur: 0, duree: { rounds: 1 } } });

/** Vrai pour l'entrée d'une fin ou d'une prolongation d'effet actif (`FIN`, `PROL`). */
export const estUneFinDEffet = (e: EntreeDuJournal): boolean => e.sorte === 'fait' && e.fait.genre === 'effet' && 'effetActif' in e.fait && e.fait.valeur !== 1;

/** Les Blessures critiques que portent `entrees` (entrées `critique`), dans leur ordre. */
export const critiquesDe = (entrees: readonly EntreeDuJournal[]): CritiqueDuCombattant[] =>
  entrees.flatMap((e) => (e.sorte === 'critique' ? [e.critique] : []));

/** Les Critiques de coque que portent `entrees` (entrées `critiqueDeNavire`), dans leur ordre. */
export const critiquesDeNavireDe = (entrees: readonly EntreeDuJournal[]): CritiqueDuNavire[] =>
  entrees.flatMap((e) => (e.sorte === 'critiqueDeNavire' ? [e.critique] : []));

/** Les Critiques de Structure que portent `entrees` (entrées `critiqueDeStructure`), dans leur ordre. */
export const critiquesDeStructureDe = (entrees: readonly EntreeDuJournal[]): CritiqueDeStructure[] =>
  entrees.flatMap((e) => (e.sorte === 'critiqueDeStructure' ? [e.critique] : []));

/** Le motif d'un fait d'État `id` sur `cible`, de `valeur` pions (une pose, par défaut). */
export const faitDEtat = (cible: string, id: string, valeur = 1) => expect.objectContaining({ genre: 'etat', cible, id, valeur });

/** Le motif du fait de la perte de `perdues` Blessures de `cible`, à la mitigation `mitigation`. */
export const faitDePerte = (cible: string, perdues: number, mitigation: MitigationDesBlessures) =>
  expect.objectContaining({ genre: 'blessures', cible, valeur: -perdues, mitigation });

/** Le motif du fait de la pose des fiches `fiches`, d'une unité chacune, sur `cible` à `localisation`. */
export const faitDeSequelle = (cible: string, fiches: readonly string[], localisation: HitLocation) =>
  expect.objectContaining({ genre: 'sequelle', cible, fiches: fiches.map((fiche) => ({ fiche, unites: 1 })), localisation, valeur: fiches.length });

/** Le motif de l'entrée de la maladie `id` contractée par `cible`, nommée `nom`. LDB 20 l.10-14 */
export const entreeDeMaladie = (cible: string, id: string, nom: string) =>
  expect.objectContaining({ sorte: 'fait', nom, fait: expect.objectContaining({ genre: 'maladie', cible, id, valeur: 1 }) });

/** Ce qu'une entrée écrit en clair, pour une garde d'absence (un nom, un mot) : le texte d'une `narration`, le nom que porte
 *  un `fait`, l'id de la donnée d'une entrée `donnee`, l'acteur et la cible d'un `geste`, les désignés d'un `jalon`, d'un `compte` ou d'une `piste`, le lanceur ou la cible d'une `etapeDuSort`, les noms des camps d'un dé et ce
 *  qu'ils jettent, l'id de la rangée d'un tirage. */
export function texteOuNomDe(e: EntreeDuJournal): string {
  switch (e.sorte) {
    case 'narration': return e.texte;
    case 'fait': return e.nom;
    case 'usageDeSeance': return e.nom;
    case 'donnee': return e.cible.id;
    case 'jet': return campEnClair(e.camp);
    case 'opposition': return `${campEnClair(e.attaquant)} ${campEnClair(e.defenseur)}`;
    case 'de': return [e.nom, e.libelle].filter((x) => x != null).join(' ');
    case 'dePose': return e.nom ?? '';
    case 'tirages': return [e.qui ?? '', ...e.entrees.map(texteOuNomDe)].filter(Boolean).join(' ');
    case 'lotDeDes': return e.libelle;
    case 'testDEquipage': return e.libelle;
    case 'coup': return 'cible' in e.issue ? `${e.issue.attaquant} ${e.issue.cible}` : e.issue.attaquant;
    case 'incantation': case 'focalisation': return e.lanceur;
    case 'fiasco': return e.tirage.rangee.id;
    case 'plaie': return e.nom;
    case 'revelation': return 'noms' in e.revele ? e.revele.noms.join(' ') : ('nom' in e.revele ? e.revele.nom : undefined) ?? e.revele.quoi;
    case 'critique': case 'critiqueDeStructure': return e.critique.rangee.id;
    case 'critiqueDeNavire': return e.critique.marin !== undefined ? e.critique.marin : e.critique.rangee.id;
    case 'tour': return 'compagnie' in e.fait ? e.fait.compagnie.nom : 'lieu' in e.fait ? e.fait.lieu.nom : 'route' in e.fait ? e.fait.route.map((l) => l.nom).join(' ') : '';
    case 'effondrementDeStructure': return e.structure;
    case 'chuteDeLaPasserelle': case 'pieceTombee': return e.nom;
    case 'grappin': return 'nom' in e.fait ? e.fait.nom : 'coque' in e.fait ? e.fait.coque : '';
    case 'corruptionDeRegion': return e.region;
    case 'ravitaillementEchange': case 'etatDuLieu': return e.lieu;
    case 'enfant': return `${e.mere} ${e.pere}`;
    case 'faveur': return `${e.nom} ${e.owedTo}`;
    case 'etendu': return 'porteur' in e ? `${e.porteur} ${e.objet}` : e.objet;
    case 'mefiance': return e.marchand;
    case 'nouvelles': return e.acteur.nom;
    case 'sommeilDeRune': return e.objet;
    case 'jetCache': return e.nom;
    case 'recolteVide': return e.preneur;
    case 'repasDuTalent': return [e.porteur, ...e.siens].join(' ');
    case 'alliePerdu': return `${e.nom} ${e.allie}`;
    case 'secret': return `${e.nom} ${e.secret}`;
    case 'sansObjet': case 'differe': return e.nom;
    case 'refus': return e.raison.motif === 'pose' ? e.raison.navire : 'qui' in e.raison ? [e.raison.qui ?? ''].flat().join(', ') : '';
    case 'consequencePerdue': return sourceEnClair(e.source);
    case 'zone': return sourceEnClair(e.zone);
    case 'qualiteJugee': return `${e.evaluateur} ${e.lot} ${e.qualite}`;
    case 'chirurgie': return e.phase === 'interruption' ? e.soignant : `${e.soignant} ${e.patient}`;
    case 'geste': return [e.acteur?.nom, 'cible' in e.geste ? e.geste.cible?.nom : undefined].filter((x) => x != null).join(' ');
    case 'etapeDuSort': return 'lanceur' in e.etape ? e.etape.lanceur.nom : e.etape.cible.nom;
    case 'jalon': {
      const j = e.jalon;
      switch (j.flux) {
        case 'voyage':
          if (j.moment === 'depart') return 'navire' in j.moyen ? `${j.vers.nom} ${j.moyen.navire.nom}` : j.vers.nom;
          return j.moment === 'interruption' ? j.vers.nom : j.moment === 'arrivee' ? j.lieu.nom : '';
        case 'naufrage': return j.moment === 'cloture' ? [...j.rescapes, j.rivage].map((d) => d.nom).join(' ') : '';
        case 'jeuDeTaverne': return j.moment === 'arret' && j.cause === 'sousLaTable' ? j.joueur.nom : '';
        case 'tourbillon': return j.tourbillon.nom;
        case 'detroit': return j.detroit.nom;
        case 'batailleDeMasse': return `${j.allie.nom} ${j.ennemi.nom}`;
        case 'corruption': return j.porteur.nom;
        case 'combat': return j.moment === 'bilan' ? [...j.adversaires, ...j.morts, ...j.horsDeCombat].map((d) => d.nom).join(' ') : '';
        case 'interlude': case 'repos': case 'poursuite': case 'sequence': case 'sceneDeBataille': case 'prisme': return '';
        default: { const jamais: never = j; return jamais; }
      }
    }
    case 'compte': {
      const c = e.compte;
      if (c.flux === 'poursuite') return c.quoi === 'recalcul' ? c.sans.nom : '';
      if (c.flux === 'batailleDeMasse' || c.flux === 'voyage') return '';
      if (c.flux === 'interlude') return c.par.nom;
      if (c.flux === 'marche') return 'par' in c ? c.par.nom : 'port' in c ? c.port.nom : '';
      if (c.flux === 'enfoncement') return c.porte;
      if (c.flux === 'combat') return c.quoi === 'reserveDAbordage' ? c.navire.nom : '';
      switch (c.quoi) {
        case 'touche': return `${c.lanceur.nom} ${c.rangee}`;
        case 'tour': return 'adversaire' in c ? c.adversaire.nom : '';
        case 'lancer': return c.lanceur.nom;
        case 'prises': return `${c.prises.joueur.cote.nom} ${c.prises.adversaire.cote.nom}`;
        case 'gorgee': case 'sansMise': case 'chouette': case 'totalDuPot': case 'pot': return c.joueur.nom;
        case 'sanction': case 'ecartage': return c.lanceur.nom;
        case 'mise': case 'rendu': case 'balayage': return '';
        default: { const jamais: never = c; return jamais; }
      }
    }
    case 'piste': return e.piste.genre === 'oui-dire' ? ('site' in e.piste.sujet ? e.piste.sujet.site.nom : 'garnison' in e.piste.sujet ? e.piste.sujet.garnison.nom : e.piste.sujet.objet.nom) : e.piste.genre === 'rumeur-dementie' ? e.piste.site.nom : e.piste.genre === 'indice' ? e.piste.indice.nom : e.piste.genre === 'objectif' ? e.piste.objectif.nom : e.piste.genre === 'succession' ? e.piste.heros.nom : e.piste.lieu.nom;
  }
}

const campEnClair = (c: CampDuJet): string =>
  [c.nom, 'libelle' in c.sujet ? c.sujet.libelle : c.sujet.precision && sourceEnClair(c.sujet.precision)].filter((x) => x != null).join(' ');

/** Ce qui fait l'entrée, en clair : son libellé, à défaut l'id de son entité. */
const sourceEnClair = (s: SourceDuFait): string => (s.entite ? s.libelle ?? s.entite.id : s.libelle);

/** Le motif d'une entrée de jet qui teste la Compétence `skill` ou la Caractéristique `characteristic`, dont le camp porte
 *  en plus `camp` (nom, dé, cible…) et l'entrée `jet` (issue, situation). */
export const jetDe = (teste: { skill: string } | { characteristic: CharKey }, camp: { [K in keyof CampDuJet]?: unknown } = {}, jet: { reussi?: boolean; contexte?: unknown } = {}) => expect.objectContaining({
  sorte: 'jet',
  ...jet,
  camp: expect.objectContaining({
    ...camp,
    sujet: expect.objectContaining({ teste: 'skill' in teste ? expect.objectContaining({ skill: expect.objectContaining({ id: teste.skill }) }) : { characteristic: teste.characteristic } }),
  }),
});

/** Une touche d'arme de test, pour un `AttackResult` posé à la main dont la phrase n'est pas l'objet du test. */
export const TOUCHE_DE_TEST: ToucheDuCoup = Object.freeze({ genre: 'touche', attaquant: nomDe({ id: 'attaquant', label: 'Attaquant' }), cible: nomDe({ id: 'cible', label: 'Cible' }), mitigation: { pa: 'touches', be: 'deduit' } } as const);

/** Le même échange quand l’attaquant manque sa cible. */
export const MANQUE_DE_TEST = Object.freeze({ genre: 'manque', attaquant: TOUCHE_DE_TEST.attaquant, cible: TOUCHE_DE_TEST.cible } as const);

/** L'issue des fixtures qui pilotent la réussite du coup. */
export const issueDuCoupDeTest = (touche: boolean) => touche ? TOUCHE_DE_TEST : MANQUE_DE_TEST;
/** Le coup d'un banc, touche ou manque : la touche naît par `naitreLaTouche`, sa nouvelle Localisation gardée si `coup` n'en dit pas. */
export const coupDeTest = (touche: boolean, { critLocation, ...coup }: Omit<AttackResult, 'hit'>): AttackResult =>
  touche ? naitreLaTouche(coup, critLocation ?? 'gardee') : { ...coup, ...(critLocation ? { critLocation } : {}), hit: false };

/** L'entrée du dé posé à `roll` par le geste « Dés fixés » de `nom`, un d100 sauf `des`. */
export const dePoseDe = (nom: PlayerText | null, roll: number, des = { n: 1, sides: 100 }): EntreeDuJournal => ({ sorte: 'dePose', nom, des, roll });

/** L'issue de chaque Test de `characteristic` parmi `entrees`, dans l'ordre. */
export const issuesDesTestsDe = (characteristic: CharKey, entrees: readonly EntreeDuJournal[]): (boolean | undefined)[] => entrees.flatMap((e) =>
  (e.sorte === 'jet' && 'teste' in e.camp.sujet && 'characteristic' in e.camp.sujet.teste && e.camp.sujet.teste.characteristic === characteristic ? [e.reussi] : []));

/** Les jets de la Compétence `skill` parmi `entrees`, dans l'ordre, ceux de `nom` seul s'il est donné. */
export const jetsDeCompetence = (skill: string, entrees: readonly EntreeDuJournal[], nom?: PlayerText): Extract<EntreeDuJournal, { sorte: 'jet' }>[] => entrees.flatMap((e) =>
  (e.sorte === 'jet' && 'teste' in e.camp.sujet && 'skill' in e.camp.sujet.teste && e.camp.sujet.teste.skill?.id === skill && (nom === undefined || e.camp.nom === nom) ? [e] : []));
