/** L'esprit lié à un objet brisé s'en libère, quelle que soit la casse. VDM 12 l.746 */
import type { Get, Set } from './flowTypes';
import { bonus, effectiveChar } from '../engine/characteristics';
import { MINUTES_PER_DAY } from '../engine/clock';
import { isOutOfAction } from '../engine/conditions';
import { itemLabel } from '../engine/items/don';
import { occupantDeLObjet } from '../engine/magieDesObjets';
import type { Combatant, ItemInstance } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import { garanti } from '../lib/garanti';
import { acteursEnJeu, ecrireActeur, porteurParId } from './monde/combatants';
import { deSansFenetre } from './testSansFenetre';
import { applySummon, type Invocation } from './summonFlow';

/** Chaque esprit dont l'objet est brisé, chez qui que ce soit en jeu, le quitte (`libererLEsprit`). L'invité n'a pas l'autorité du jeu. */
export function libererLesEspritsDesObjetsBrises(get: Get, set: Set): void {
  if (get().net.mode === 'invite') return;
  for (const { id } of acteursEnJeu(get())) {
    const brises = (porteurParId(get(), id)?.items ?? []).flatMap((objet) => {
      const occupant = objet.destroyed ? occupantDeLObjet(objet, get().catalogue) : undefined;
      return occupant && 'esprit' in occupant ? [{ objet, occupant }] : [];
    });
    for (const { objet, occupant } of brises) libererLEsprit(get, set, id, objet, occupant);
  }
}

/** L'esprit de `objet`, que porte `porteurId`, obéit à qui l'a lié, s'il est là et valide, sinon une issue se tire. Il vit ce qui lui restait
 *  quand on l'a lié, sinon autant de jours que le Bonus de Force Mentale de son maître. VDM 12 l.746 ; VDM 02 l.456-464 */
function libererLEsprit(get: Get, set: Set, porteurId: string, objet: ItemInstance, { esprit, issues }: Extract<NonNullable<ReturnType<typeof occupantDeLObjet>>, { esprit: string }>): void {
  const { catalogue: cat, gameTime } = get();
  set(ecrireActeur(get(), porteurId, (c: Combatant) => ({ ...c, items: c.items!.map((it) => {
    if (it.uid !== objet.uid) return it;
    const { etat: _etat, lieurDeLEsprit: _lieur, sortRetenu: _sort, ...vide } = it;
    return vide;
  }) })));
  const lie = acteursEnJeu(get()).find((c) => c.id === objet.lieurDeLEsprit && !isOutOfAction(c, cat));
  const issue = lie ? issues.auLieur : issues.sinon[deSansFenetre({ n: 1, sides: issues.sinon.length }) - 1];
  if (issue === 'disparait') return;
  const porteur = garanti(porteurParId(get(), porteurId), porteurId, 'porteur de l’objet brisé');
  const maitre = lie ?? porteur;
  const { minutes = Math.max(1, bonus(effectiveChar(maitre, 'force-mentale', cat))) * MINUTES_PER_DAY, dureeDouble } = objet.etat?.vieDeLEsprit ?? {};
  get().ecrireAuJournal(applySummon(get, set, maitre, { creature: { id: esprit as Id<'creature'> }, count: 1, camp: issue, ...(dureeDouble ? { dureeDouble: dureeDouble as Invocation['dureeDouble'] } : {}) },
    { label: itemLabel(objet, cat), jusqua: gameTime + minutes, ...(get().battle && porteur.pos ? { centre: porteur.pos } : {}) }));
}
