/** LE NAVIRE PRIS au combat : il revient au groupe, et l'équipage embauché touche sa part à sa vente. MDG 77 l.9 */
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { soldeDuRole } from '../engine/crewMorale';
import { hydraterLesPostes } from '../engine/items/postes';
import { entreeDeNarration } from '../engine/journal';
import { uidsDesPieces } from '../engine/piecesDuBord';
import type { NavirePossede, Possession } from '../engine/possession';
import { possessionNeuve } from '../engine/possessionGrants';
import type { CampDeLaRencontre } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { postesDeLaCoque } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { nomDuNavire } from './carriers';
import { membreParId } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { garderLaCoque, rendreLesPieces } from './monde/coqueDeCampagne';
import type { Scene } from './monde/scene';
import { ajouterLaPossession } from './possessionsFlow';
import { inscritsDuBord } from './registresDuBord';
import { estTerrasse } from '../engine/poseDesEtats';

/** Les coques des camps `battus` que leur équipage ne tient plus ou qui ont amené leur pavillon, encore à flot. PUR. MDG 65 l.68 */
const naviresPris = (combattants: readonly Combatant[], battus: readonly CampDeLaRencontre[], cat: Catalogue): Combatant[] =>
  combattants.filter((c) => battus.some((camp) => camp === c.camp) && (c.exitReason === 'prise' || c.exitReason === 'reddition')
    && !!entreeDe('vehicles', c.creatureId, cat)?.ship && !estTerrasse(c, cat));

/** Le navire possédé `p` dans l'état où le combat laisse sa `coque`, ses pièces comprises, celles que `scene` lui a montées. PUR. */
function enLEtat(p: NavirePossede, coque: Combatant, scene: Pick<Scene, 'entities'> | null, cat: Catalogue): Possession {
  const postes = postesDeLaCoque(scene?.entities.find((e) => e.id === coque.id)?.postes, entreeDe('vehicles', p.vehicleId, cat)) ?? [];
  const avant = hydraterLesPostes(postes, coque.id, cat).map(({ item }) => item.uid);
  const apres = uidsDesPieces(p, postes);
  const armee = { ...coque, postes: coque.postes?.map((x) => ({ ...x, item: { ...x.item, uid: apres[avant.indexOf(x.item.uid)] ?? x.item.uid } })) };
  const pieces = rendreLesPieces(armee, p, postes, cat);
  return { ...garderLaCoque(p, armee, cat), pieces: pieces.length ? pieces : undefined };
}

/** Le groupe vainqueur garde les navires pris aux camps `battus` : ils le suivent, au nom de qui possède le sien, sinon du premier de
 *  ses vivants. MDG 77 l.9 */
export function garderLesNaviresPris(get: Get, set: Set, battus: readonly CampDeLaRencontre[]): void {
  const { battle, catalogue: cat, gameTime, party, scene, vessel } = get();
  const armateur = vessel?.titre && membreParId(get(), vessel.titre.ownerId);
  const proprietaire = armateur ?? party.find((h) => !h.dead);
  if (!proprietaire) return;
  for (const coque of naviresPris(garanti(battle, 'battle', 'combat gagné').combatants, battus, cat)) {
    const commun = { ownerId: proprietaire.id, location: { kind: 'avec-son-proprietaire' } as const, items: [], ...(coque.label ? { label: coque.label } : {}) };
    const uid = ajouterLaPossession(get, set, possessionNeuve({ id: garanti(coque.creatureId, coque.id, 'fiche du navire pris'), type: 'vehicle' }, commun, gameTime, cat));
    set((s) => ({
      possessions: s.possessions.map((p) => (p.uid === uid && p.nature === 'navire'
        ? enLEtat({ ...p, prise: true, ...(coque.upgrades?.length ? { upgrades: coque.upgrades } : {}) }, coque, scene, cat) : p)),
    }));
    get().ecrireAuJournal(entreeDeNarration(t('sv.navirePris', { navire: nomDuNavire({ label: coque.label, vehicleId: coque.creatureId! }, cat) })));
  }
}

/** La part, en centièmes, que l'équipage embauché prend sur les Bourses des camps `battus` dont le groupe prend un navire. PUR. MDG 77 l.9 */
export const centiemesDuButin = (s: Pick<Jeu, 'battle' | 'vessel'>, battus: readonly CampDeLaRencontre[], cat: Catalogue): number =>
  (naviresPris(garanti(s.battle, 'battle', 'combat gagné').combatants, battus, cat).length ? centiemesDeLEquipage(s, { prise: true }, cat) : 0);

/** La part, en centièmes, que l'équipage embauché prend sur la vente du navire `p` : aucune d'un navire que le groupe n'a pas pris, ni
 *  sans marin qui l'attende. PUR. MDG 77 l.9, l.15-20 */
export function centiemesDeLEquipage(s: Pick<Jeu, 'vessel'>, p: Pick<NavirePossede, 'prise'>, cat: Catalogue): number {
  const attendue = inscritsDuBord(s).some(({ role }) => {
    const fiche = entreeDe('crewRoles', role, cat);
    return !!fiche && !!soldeDuRole(fiche, cat)?.partDePrise;
  });
  return p.prise && attendue ? regle('parts-de-prise-equipage-pct', cat) : 0;
}
