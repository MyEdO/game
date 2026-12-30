/**
 * LES VERBES OUVERTS D'UN JET (#2936) : ce qui ferme MAINTENANT chaque verbe du cycle d'un flux de jet, lu aux gardes
 * de ses ops (`RollFlowHandlers.fermetures`), et chaque verbe de la fenêtre qui tient la main qu'un de ses flux joue.
 * Lu par la coquille web (`ui/RollShell`) et par les hôtes du noyau (`hote/gestes.ts`) : aucun ne date un verbe
 * « avant » ou « après » le jet de lui-même.
 */
import type { Jeu } from './etat';
import { fenetreDuJeu, TOUT_RESOUDRE, type FenetreDuJeu } from './combatAuto';
import { fermetureHoteDeToutResoudre } from './jetDeLEtape';
import { resoutLaRangeeIci } from './piloteDeCascade';
import { stepInteraction } from './interactionDEtape';
import type { PendingCascade } from './pendings/cascade';
import { estVerbeDeFenetre, verbeDeJetDe, viseUneRangee, type FlowKey, type RollVerb } from './flowVerbs';
import { cleDuGeste, type CleDeRegistre, type FenetreAValider, type FenetreQuiSeFerme, type GesteDuJeu } from './modalArbiter';
import { fermetureDeLaSortie } from './sortieDeFenetre';
import { fermetureDeLaValidation } from './validationDeFenetre';
import { fenetreDeDetermination } from './determinationDuJet';
import { fenetreDesSoinsDuRound } from './medicFlow';
import { combattantsAPlacer } from './deploiement';
import { FLOWS, fermetureDuReglage } from './rollFlowSpecs';
import type { FermetureDuJet } from '../engine/raisonsDuRefus';
import type { VerdictDuJet } from '../engine/paliersDeTest';
import type { FermeturesDuJet } from './fluxDeJet/fermetures';
import { declarationDuReglageNomme, estFluxRegle, type ReglageDuJet } from './reglagesDuJet';

/** Ce qui ferme chaque verbe du cycle du flux `flux` sur le slot `pid` (`null` : ouvert) ; sans `pid`, un flux à
 *  plusieurs jets se juge en fenêtre. */
export function fermeturesDuFlux(s: Jeu, flux: FlowKey, pid?: string): FermeturesDuJet {
  return FLOWS[flux].fermetures(() => s, pid);
}

/** Le dé que compte le geste `g` de la fenêtre au lieu d'inverser (`RollFlowHandlers.compteLeDe`), `undefined` pour tout autre.
 *  DPG 34 l.447 */
export const deCompteParLeGeste = (s: Jeu, g: GesteDuJeu, pid?: string): number | undefined =>
  (g.flux && verbeDeJetDe(g.verbe) === 'inverser' ? FLOWS[g.flux].compteLeDe(() => s, pid) : undefined);

/** Le verbe du cycle que joue le geste `g` de la fenêtre sur son flux `flux`, un verbe de jet sur ce flux. `enFenetre` :
 *  le geste agit sur la fenêtre entière, jamais sur une rangée. `null` : le flux ne joue pas ce geste. */
function verbeDuCycle(flux: FlowKey, g: GesteDuJeu): { verbe: RollVerb; enFenetre: boolean } | null {
  const deJet = verbeDeJetDe(g.verbe);
  return deJet && g.flux === flux ? { verbe: deJet, enFenetre: estVerbeDeFenetre(deJet) } : null;
}

/** Ce qui ferme maintenant « tout résoudre » sur la cascade `pc` (`TOUT_RESOUDRE`) : rien à résoudre au-delà de l'étape
 *  courante ; la validation de l'étape
 *  (`jetValider('cascade')`) quand l'étape attend un choix que rien ne tranche à la place du joueur
 *  (`resolveRemainingCascade`), ou au bilan ; la fermeture de l’étape hôte ; sur une bande dont les rangées
 *  en attente ne sont pas au siège qui décide
 *  (`resoutLaRangeeIci`, #1273), ses jets lancés. */
function fermetureDeToutResoudre(s: Jeu, pc: PendingCascade): FermetureDuJet | null {
  if (pc.participants.length - pc.cursor <= 1) return 'nonOffert';
  const etape = pc.participants[pc.cursor];
  if (!etape || stepInteraction(etape) === 'choix') return fermeturesDuFlux(s, 'cascade').valider;
  const fermeture = fermetureHoteDeToutResoudre(s, etape);
  if (fermeture) return fermeture;
  const enAttente = stepInteraction(etape) === 'batch' ? etape.participants!.filter((r) => !r.result) : [];
  return enAttente.length && !enAttente.some((r) => resoutLaRangeeIci(s, r.id)) ? 'jetLance' : null;
}

/** Les fermetures des gestes qu'une fenêtre juge elle-même, par l'identité de chacun (`cleDuGeste`). */
type FermeturesPropres = (s: Jeu) => Partial<Record<string, FermetureDuJet | null>> | null;

/** Ce qui ferme maintenant les gestes qu'une fenêtre juge elle-même, par sa clé, chacun par son identité
 *  (`cleDuGeste`) : « tout résoudre » sur la cascade, la Détermination et le soin d'un Round hors de leur offre
 *  (`fenetreDeDetermination`, `fenetreDesSoinsDuRound`), qui juge leurs valeurs ; au début du Round, le clic du combattant
 *  sans visée armée (`preemptAiming`). Les valeurs d'un choix de fenêtre se ferment à `OUVERTS_DU_CHOIX`. */
const FERMETURES_DES_VERBES: Partial<Record<string, FermeturesPropres>> = {
  cascade: (s) => s.pendingCascade && {
    [cleDuGeste(TOUT_RESOUDRE)]: fermetureDeToutResoudre(s, s.pendingCascade),
    ...(fenetreDeDetermination(s) ? {} : { depenserLaDetermination: 'nonOffert' }),
    ...(fenetreDesSoinsDuRound(s) ? {} : { ouvrirLeMedecin: 'nonOffert' }),
  },
  debutDuRound: (s) => ({
    cliquerLaCase: s.preemptAiming ? null : 'nonOffert',
    poserLeCombattant: combattantsAPlacer(s).length ? null : 'nonOffert',
  }),
} satisfies Partial<Record<CleDeRegistre, FermeturesPropres>>;

/** L'id de rangée que prend un réglage du flux `flux` dans `fenetre` : l'étape courante pour `cascade`, la rangée désignée (`pid`)
 *  pour un autre flux. */
const rangeeReglee = (fenetre: FenetreDuJeu, flux: FlowKey): string | undefined => (flux === 'cascade' && fenetre.etape ? fenetre.etape.id : fenetre.pid);

/** Les arguments que la fenêtre pose d'office pour son geste `g` : la fenêtre d'une validation ou d'une sortie, la
 *  fenêtre et l'axe d'un choix, le flux d'un geste de jet, l'issue d'une décision, le flux et le réglage d'un réglage — et la valeur que son
 *  drive y joue (`valeur`) —, et l'id qu'elle désigne (`pid`), seulement quand le geste vise une rangée
 *  (`viseUneRangee`, un réglage de rangée) et ne joue pas sa rangée omise (`toutes`, un verbe de jet). */
export function argumentsPosesDuGeste(fenetre: FenetreDuJeu, g: GesteDuJeu): { fenetre?: GesteDuJeu['fenetre']; axe?: GesteDuJeu['axe']; flux?: FlowKey; reglage?: ReglageDuJet; valeur?: string; issue?: VerdictDuJet; pid?: string } {
  if (g.fenetre) return { fenetre: g.fenetre, ...(g.axe ? { axe: g.axe } : {}) };
  if (g.flux && g.reglage) {
    const reglee = declarationDuReglageNomme(g.flux, g.reglage)?.portee === 'rangee' ? rangeeReglee(fenetre, g.flux) : undefined;
    return { flux: g.flux, reglage: g.reglage, ...(g.valeur === undefined ? {} : { valeur: g.valeur }), ...(reglee ? { pid: reglee } : {}) };
  }
  const pid = fenetre.pid ? { pid: fenetre.pid } : {};
  const deJet = verbeDeJetDe(g.verbe);
  if (!deJet || !g.flux) return pid;
  return { flux: g.flux, ...(g.issue ? { issue: g.issue } : {}), ...(!g.toutes && viseUneRangee(deJet) ? pid : {}) };
}

/** Une relance du jet que montre `fenetre` ne coûte-t-elle rien (`RollFlowHandlers.relanceGratuite`). LDB 41 l.64 ; TT 11 l.96 */
export const relanceGratuiteDeLaFenetre = (s: Jeu, fenetre: FenetreDuJeu | null = fenetreDuJeu(s)): boolean =>
  !!fenetre?.flux.some((flux) => FLOWS[flux].relanceGratuite(() => s, fenetre.pid));

/** Ce qui ferme maintenant chaque geste de la fenêtre qui tient la main que l'un de ses flux joue, chacun de ses
 *  réglages (sa phase, `fermetureDeLaPhase`), sa validation (`fermetureDeLaValidation`) et sa sortie
 *  (`fermetureDeLaSortie`) (`null` : ouvert), par son identité (`cleDuGeste`) ; un autre geste n'y figure pas. Un geste
 *  de rangée se juge sur la rangée que la fenêtre désigne (`pid`) ; un geste de fenêtre (`estVerbeDeFenetre`), sur la
 *  fenêtre entière, comme son verbe le joue. */
export function fermeturesDeLaFenetre(s: Jeu, fenetre: FenetreDuJeu | null = fenetreDuJeu(s)): ReadonlyMap<string, FermetureDuJet | null> {
  const out = new Map<string, FermetureDuJet | null>();
  if (!fenetre) return out;
  const parFlux = new Map<string, FermeturesDuJet>();
  const juger = (flux: FlowKey, pid: string | undefined): FermeturesDuJet => {
    const cle = `${flux}|${pid ?? ''}`;
    const deja = parFlux.get(cle);
    if (deja) return deja;
    const f = fermeturesDuFlux(s, flux, pid);
    parFlux.set(cle, f);
    return f;
  };
  const propres: Partial<Record<string, FermetureDuJet | null>> = FERMETURES_DES_VERBES[fenetre.cle]?.(s) ?? {};
  for (const g of fenetre.gestes) {
    if (g.verbe === 'fenetreValider') { out.set(cleDuGeste(g), fermetureDeLaValidation(s, g.fenetre as FenetreAValider)); continue; }
    if (g.verbe === 'fenetreFermer') { out.set(cleDuGeste(g), fermetureDeLaSortie(s, g.fenetre as FenetreQuiSeFerme)); continue; }
    if (cleDuGeste(g) in propres) {
      out.set(cleDuGeste(g), propres[cleDuGeste(g)] ?? null);
      continue;
    }
    if (g.reglage && estFluxRegle(g.flux)) {
      out.set(cleDuGeste(g), fermetureDuReglage(() => s, g.flux, g.reglage, declarationDuReglageNomme(g.flux, g.reglage)?.portee === 'rangee' ? rangeeReglee(fenetre, g.flux) : undefined));
      continue;
    }
    for (const flux of fenetre.flux) {
      const cycle = verbeDuCycle(flux, g);
      if (!cycle) continue;
      const pid = !cycle.enFenetre ? fenetre.pid : undefined;
      out.set(cleDuGeste(g), g.issue ? FLOWS[flux].fermetureDeLIssue(() => s, g.issue, pid) : juger(flux, pid)[cycle.verbe]);
      break;
    }
  }
  return out;
}
