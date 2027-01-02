/**
 * LE PARTAGE DES SACS (MyEdO/game#7616) : les membres d'une compagnie qui voyagent ensemble mettent en commun leurs vivres
 * et leurs Bandages. Ce que portaient leurs morts passe aux vivants, et qui n'a plus rien reçoit d'un mieux pourvu ; puis
 * les vivants prennent à leurs morts l'équipement qui leur sert (`affairesDesMorts.ts`). L'IA le joue par les verbes du
 * joueur.
 */
import { BANDAGES } from '../engine/healing';
import { isRation } from '../engine/items/inventaire';
import type { Combatant, ItemInstance } from '../engine/types';
import { prendreSurLesMorts, prisesSurLesMorts } from './affairesDesMorts';
import { jouerPourLIA } from './piloteDeCascade';
import { effectifDeLaCompagnie } from './compagnies';
import { donsDeLaCargaison } from './convoi';
import type { IdDeCompagnie } from './designations';
import type { Get } from './flowTypes';
import { sEquipeSeul } from './lieutenants';
import type { Preparatif } from './preparatifs';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Ce qui se met en commun, chaque sorte à part. */
const EN_COMMUN: readonly ((it: ItemInstance, cat: Catalogue) => boolean)[] = [isRation, (it) => it.trappingId === BANDAGES];

/** Un objet qui change de sac : son uid, et l'id de qui le reçoit. */
export interface DonDeSac { uid: string; vers: string }

/** Les dons entre `membres` de ce que `garde` retient : chaque objet d'un mort au vivant qui en porte le moins, puis, tant
 *  que l'un des vivants n'avait plus rien, du mieux pourvu au plus démuni jusqu'à un d'écart. PUR. MyEdO/game#7616 */
function donsDe(membres: readonly Combatant[], garde: (it: ItemInstance) => boolean): DonDeSac[] {
  const sacDe = (h: Combatant) => ({ id: h.id, uids: (h.items ?? []).filter((it) => garde(it)).map((i) => i.uid) });
  const sacs = membres.filter((h) => !h.dead).map(sacDe);
  if (!sacs.length) return [];
  const demuni = () => sacs.reduce((a, b) => (b.uids.length < a.uids.length ? b : a));
  const pourvu = () => sacs.reduce((a, b) => (b.uids.length > a.uids.length ? b : a));
  const dons: DonDeSac[] = [];
  const donner = (uid: string, a: { id: string; uids: string[] }): void => { a.uids.push(uid); dons.push({ uid, vers: a.id }); };
  const partager = sacs.some(({ uids }) => !uids.length);
  for (const uid of membres.filter((h) => h.dead).flatMap((h) => sacDe(h).uids)) donner(uid, demuni());
  while (partager && pourvu().uids.length > demuni().uids.length + 1) donner(pourvu().uids.pop()!, demuni());
  return dons;
}

/** Les dons entre `membres`, sorte après sorte. PUR. MyEdO/game#7616 */
export const donsDesSacs = (membres: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): DonDeSac[] => EN_COMMUN.flatMap((garde) => donsDe(membres, (it) => garde(it, cat)));

/** Les membres de la compagnie `id` partagent leurs sacs (`donsDesSacs`), répartissent leur cargaison
 *  (`donsDeLaCargaison`) et prennent à leurs morts ce qui leur sert
 *  (`prisesSurLesMorts`), hors de qui s'équipe seul (`sEquipeSeul`), dont ce qui manque des `preparatifs` de leur route, au siège de l'IA qui les tient.
 *  MyEdO/game#7616 */
export function partagerLesSacs(get: Get, id: IdDeCompagnie, preparatifs: () => readonly Preparatif[]): void {
  const membres = effectifDeLaCompagnie(get(), id);
  const dons = [...donsDesSacs(membres, get().catalogue), ...donsDeLaCargaison(get(), id)];
  const prises = prisesSurLesMorts(get(), membres.filter((h) => !sEquipeSeul(get(), h)), preparatifs);
  if (dons.length || prises.length) jouerPourLIA(get, membres[0].id, (actions) => {
    for (const { uid, vers } of dons) actions.transmettreLObjet(uid, vers);
    prendreSurLesMorts(actions, get, prises);
  });
}
