/**
 * Les tables d'effets tirées (`tables.json`) : l'enjeu du tirage (`enjeuDuTirage`), et le joueur UNIQUE d'une rangée, ses
 * ops du MONDE une fois (`jouerLesOpsDuMonde`), ses ops de feuille sur chaque héros visé ou, quand l'étape lie une bête,
 * sur elle, puis sa `consequence` sous le porteur que nomme le site qui tire (`PorteurDeLaRangee`), que le voyage en mer
 * ouvre seule (`ouvrirLaConsequence`). Composé par
 * l'intermède (`noyau/interlude/`), par les tables de la nuit (`noyau/restFlow.ts`) et par les rencontres de voyage
 * (`noyau/rencontresDeVoyage.ts`). LDB 22 l.5 ; LDB 66 l.26 ; CRB 046 l.5 ; CRB 047 l.5 ; AA 66 l.9 ; EDOC 054 l.3-54 ; LDB 51 l.208
 */
import { comptePorteursDeSuite, cloturer } from './effets/suites';
import type { PorteurDuFlow } from './pendings/dialogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { combatStakeRef, type CatalogStake } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Applique } from '../engine/faits';
import { poserEnjeu, type Flow } from '../engine/flowCore';
import { reecrireFlow } from '../engine/marcheDuFlux';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { sourceDeRangee, type Combatant } from '../engine/types';
import type { IssueDeTest } from '../engine/issueDeTest';
import { garanti } from '../lib/garanti';
import { touchActors } from './combatOrParty';
import { MAIN_RENDUE } from './effets/marche';
import { runFlow } from './effets/effets';
import { applyLeafOps } from './effets/ops';
import type { Get, Set } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { jouerLesOpsDuMonde } from './opsDuMonde';

/** L'enjeu du tirage sur la table `tableId` (`stake`) : son texte et la règle dont la table est l'outil.
 *  LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 */
export function enjeuDuTirage(tableId: string, cat: Catalogue = catalogueDuProcessus()): CatalogStake {
  const { key } = garanti(findEffectTableById(tableId, cat).stake, tableId, 'enjeu du tirage');
  return { key: { ...key } };
}

/** La conséquence de la rangée `ev` (`consequence`), chacun de ses Tests enjeué à SA rangée (`effectTableRows`) quand
 *  il ne porte pas déjà le sien ; `undefined` sans conséquence. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 */
export function consequenceDeLaRangee(ev: { id?: string; consequence?: Flow }, cat: Catalogue = catalogueDuProcessus()): Flow | undefined {
  if (!ev.consequence) return undefined;
  const enjeu = combatStakeRef('rangee-test', { entryId: garanti(ev.id, 'rangée à conséquence', 'id de rangée') }, cat);
  return reecrireFlow(ev.consequence, (n) => (n.kind === 'test' ? { ...n, test: poserEnjeu(n.test, enjeu) } : n));
}

/** Ouvre la conséquence de la rangée `ev` sous `porteur` et l'`issue` du Test qui l'a tirée, et rend le signal de sa marche ; `undefined` sans conséquence. */
export const ouvrirLaConsequence = (get: Get, set: Set, ev: { id?: string; label?: string; consequence?: Flow }, porteur?: Parameters<typeof runFlow>[4], issue?: IssueDeTest): ReturnType<typeof runFlow> | undefined => {
  const consequence = consequenceDeLaRangee(ev, get().catalogue);
  return consequence && runFlow(get, set, consequence, ev.label, porteur, issue);
};

/** Une rangée de table d'effets : son id stable, son libellé, ses ops et sa conséquence. */
type Rangee = Parameters<typeof consequenceDeLaRangee>[0] & { label?: string; ops: readonly GameOp[] };

/** Qui porte la conséquence d'une rangée : `chaqueHeros`, chaque héros visé la joue pour lui (un événement de la période,
 *  LDB 22 l.5) ; `referent`, elle se joue une fois pour tous, portée par lui pour sa compagnie
 *  (`PorteurDuFlow.pourSaCompagnie`), sous l'`issue` du Test qui a tiré la table s'il y en a un (une scène du voyage, EDOC 054 l.3-54 ; Lustria 83 l.108). */
export type PorteurDeLaRangee = 'chaqueHeros' | { referent: string; issue?: IssueDeTest };

/** Joue la rangée `ev` pour les héros `heros` : ses ops du MONDE une fois sous la rangée source et la bête liée `bete`
 *  (`ContexteDuMonde.bete`), le reste sur la bête liée (`applyLeafOps`) ou, sans elle, par la feuille de scène `ops` sur
 *  chaque héros, puis sa conséquence (`consequence`, Test et choix compris) sous `porteur` (`runFlow`), sur ce que met en jeu qui l'a tirée (`enJeu`). Rend les lignes
 *  de journal des ops du monde et de la bête. */
export function jouerLaRangee(get: Get, set: Set, ev: Rangee, heros: readonly Combatant[], porteur: PorteurDeLaRangee, bete?: string, enJeu: Pick<PorteurDuFlow, 'objet' | 'cuvee'> = {}): Applique {
  if (!heros.length) return [];
  const source = ev.id ? { source: sourceDeRangee(ev.id) } : {};
  const avant = comptePorteursDeSuite(get());
  const { reste, lignes } = jouerLesOpsDuMonde(get, set, ev.ops, {
    label: ev.label, referent: () => heros[0], heros: () => heros.map((h) => h.id), ...source, ...(bete ? { bete } : {}),
  });
  const sortie: Applique = [...lignes];
  if (bete !== undefined && reste.length) {
    const laBete = garanti(porteurParId(get(), bete), bete, 'bête liée de la rangée');
    const issue = applyLeafOps(get, set, laBete, { type: 'ops', ops: [...reste], ...(ev.label ? { label: ev.label } : {}) }, { idNeuf: get().forgerUnId, auteurId: null });
    if (issue !== MAIN_RENDUE) sortie.push(...issue);
    set(touchActors(get()));
  }
  const consequence = consequenceDeLaRangee(ev, get().catalogue);
  const label = ev.label ? { label: ev.label } : {};
  const jouer = (flow: Flow, duFlow: PorteurDuFlow) => ({ verbe: 'reprendreFlow' as const, flow, porteur: { ...duFlow, ...source }, ...label });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [
    ...heros.flatMap(({ id: heroId }) => [
      ...(bete === undefined && reste.length ? [jouer({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId, ops: [...reste], ...label } }, { heroId })] : []),
      ...(consequence && porteur === 'chaqueHeros' ? [jouer(consequence, { heroId, ...enJeu })] : []),
    ]),
    ...(consequence && porteur !== 'chaqueHeros' ? [{ ...jouer(consequence, { heroId: porteur.referent, pourSaCompagnie: true }), ...(porteur.issue === undefined ? {} : { issue: porteur.issue }) }] : []),
  ]);
  return sortie;
}
