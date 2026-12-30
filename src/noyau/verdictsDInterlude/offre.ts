import { auNouveauMonde, lieuDuGroupe, regionDe } from '../worldMap';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { valeurSansTirage } from '../../engine/formule';
import type { ModificateurDIntermede } from '../opsDIntermede';
import type { IdDeSource } from '../entreprises';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant } from '../../engine/types';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import type { EtatDInterlude } from './etat';
import { herosDe } from './etat';
import { modificateursDuGenre } from './tirage';

/** Les Activités d'interlude que coûte `def` au héros `heroId` : aucune quand la période la lui offre (`offreDe`) ou que
 *  son expert connu se consulte librement (`consultationLibre`), sinon son coût ajusté des modificateurs de la période qui
 *  la visent ; le coût d'une entrée d'offre est la formule de son temps (`temps.activites`) lue sur le héros, celui d'une
 *  entrée à résolveur ses `endeavours` (absent : une). LDB 23 l.5, l.124 ; CRB 048 l.131 ; CRB 046 l.53, l.65 ;
 *  CRB 047 l.45, l.49, l.57 */
export function coutDeLActivite(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'id' | 'endeavours' | 'consultationLibre' | 'temps'>, voie: VoieDeLOffre = {}): number {
  if (offreDe(s, heroId, def.id, voie) >= 0) return 0;
  const heros = herosDe(s, heroId);
  if (def.consultationLibre && heros?.expertConnu) return 0;
  const delta = modificateursDuGenre(s, heroId, 'coutDActivite').filter((m) => m.activites.some((a) => a === def.id)).reduce((n, m) => n + m.delta, 0);
  const base = def.temps ? activitesDeLEntree(def, garanti(heros, heroId, 'héros qui pratique l’Activité'), catalogueDu(s)) : def.endeavours ?? 1;
  return Math.max(0, base + delta);
}

/** Les Activités que prend à `h` l'entrée d'offre `def` (`temps.activites`), une sans. CRB 048 l.131 */
export const activitesDeLEntree = (def: Pick<ActivityDef, 'temps'>, h: Combatant, cat: Catalogue): number => (def.temps ? valeurSansTirage(def.temps.activites, h, cat) : 1);

/** Par quoi se prend une Activité offerte : une Source de l'Entreprise du héros, ou le Talent `concoction` qui mène l'ouvrage
 *  sans atelier. ADE3 09 l.119 ; CRB 021 l.149 */
export interface VoieDeLOffre { sourceId?: IdDeSource; concoction?: string }

/** Le rang, dans les modificateurs propres au héros, de l'offre de la période qui lui ouvre `activiteId` sans dépenser
 *  d'Activité, par la voie `voie` quand l'offre ne vaut que par une Source (`parLEntreprise`) ou un ouvrage sans atelier
 *  (`parTalent`) ; −1 sans offre. CRB 047 l.45, l.49, l.57 ; ADE3 09 l.119 ; CRB 021 l.149 */
export function offreDe(s: Pick<Jeu, 'interlude'>, heroId: string, activiteId: string, { sourceId, concoction }: VoieDeLOffre = {}): number {
  return (s.interlude?.perHero[heroId]?.modificateurs ?? [])
    .findIndex((m) => m.op === 'activiteOfferte' && m.activites?.some((a) => a === activiteId) && (!m.parLEntreprise || sourceId !== undefined) && (!m.parTalent || concoction !== undefined));
}

/** L'offre de la période que prend l'Activité `activiteId` du héros `heroId` (`offreDe`) ; `undefined` sans. */
export const offrePrise = (s: Pick<Jeu, 'interlude'>, heroId: string, activiteId: string): Extract<ModificateurDIntermede, { op: 'activiteOfferte' }> | undefined => {
  const m = s.interlude?.perHero[heroId]?.modificateurs?.[offreDe(s, heroId, activiteId)];
  return m?.op === 'activiteOfferte' ? m : undefined;
};

/** Refus d'un Investissement bancaire, dépôt ou retrait, au lieu du groupe : aucune maison de banque au Nouveau Monde
 *  (`auNouveauMonde`). Lustria 88 l.9 */
export function refusDInvestir(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>): RaisonDuRefus | null {
  const ici = lieuDuGroupe(s);
  return ici && auNouveauMonde(s.worldMap, regionDe(s.worldMap, { lieu: ici.id })) ? { motif: 'sansMaisonDeBanque' } : null;
}

/** L'Activité de Mécénat, variante d'Opération bancaire. ACE 93 l.45-49 */
export const activiteDeMecenat = (cat: Catalogue): ActivityDef | undefined => collectionDuCatalogue('activities', cat).find((a) => a.resolver === 'mecenat');
