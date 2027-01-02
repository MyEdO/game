/**
 * LE CONTRÔLE D'UNE CARGAISON (MyEdO/game#7473) : à l'entrée du groupe dans un lieu qui en déclare un (`MapPlace.controle`),
 * et à l'ouverture de son marché, la table du lieu se tire sur le héros qui répond des lots illicites encore dus au contrôle.
 * Salzenmund 69 l.31-48 ; DSLF 084 l.27-33
 */
import type { Get, Set as SetFn } from './flowTypes';
import type { Cloture, Suite } from './pendings/cloture';
import type { FragmentDeTables } from './tablesPosees';
import { rangDeLaNature } from '../engine/contrebande';
import { catalogueDu } from '../engine/catalogueDu';
import { maxBy } from '../engine/pick';
import { lotsIllicites, marquerLePassage } from './carriers';
import { applyEffects } from './effets/effets';
import { confierLaSuite, jouerLesClotures, sequenceEnAttente } from './effets/suites';
import { jouerFlowEntier } from './effets/marche';
import { meneurDeboutDuMonde } from './monde/combatants';
import { lieuDuGroupe } from './worldMap';

/** Le groupe entre avec ses lots au lieu où il se tient : tous y sont passés (`marquerLePassage`), et ceux qui, illicites,
 *  n'y étaient pas passés sont contrôlés quand le lieu a un contrôle, puis `suite`. Rend si un contrôle était dû : sinon
 *  `suite` reste à l'appelant. */
export function controlerALEntree(get: Get, set: SetFn, suite: Suite = []): boolean {
  const s = get();
  const lieu = lieuDuGroupe(s);
  if (!lieu) return false;
  const dus = lieu.controle ? lotsIllicites(s, catalogueDu(s)).filter(({ lot }) => lot.passe !== lieu.id).map(({ lot }) => lot.uid) : [];
  marquerLePassage(get, set, lieu.id);
  if (!dus.length) return false;
  jouerLesClotures(get, set, [{ verbe: 'controlerLaCargaison', lieu: lieu.id, lots: dus }, ...suite]);
  return true;
}

/** Tire la table du contrôle du lieu sur le propriétaire du porteur du pire des lots `lots` encore illicites, sinon sur le
 *  meneur ; rien quand le groupe n'est plus au lieu ou n'a plus aucun de ces lots. Salzenmund 69 l.31-42 */
function controlerLaCargaison(get: Get, set: SetFn, { lieu, lots }: Extract<Cloture, { verbe: 'controlerLaCargaison' }>): void {
  const s = get();
  const cat = catalogueDu(s);
  const ici = lieuDuGroupe(s);
  const pire = maxBy(lotsIllicites(s, cat).filter(({ lot }) => lots.includes(lot.uid)), ({ nature }) => rangDeLaNature(nature, cat))?.item;
  if (ici?.id !== lieu || !ici.controle || !pire) return;
  const proprietaire = s.possessions.find((p) => p.uid === pire.carrierId)?.ownerId;
  const heroId = (s.party.find((h) => h.id === proprietaire) ?? meneurDeboutDuMonde(s, cat))?.id;
  if (heroId === undefined) return;
  jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId, ops: [{ op: 'tirageCommun', table: ici.controle, target: 'heros' }] }], undefined, undefined, { heroId }));
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** Le contrôle dû à l'entrée d'un lieu — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y confie. MyEdO/game#7473 */
    controlerLaCargaison: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : controlerLaCargaison(get, set, fin)),
  },
} satisfies FragmentDeTables;
