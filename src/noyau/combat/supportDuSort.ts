/** Où un Sort se lit ou se frappe : l'objet posé d'une rune, le parchemin, l'anneau ou le grimoire du lanceur, et ce qui l'en empêche. */
import { nomDe } from '../../engine/nom';
import type { Jeu } from '../etat';
import type { IncantationEnCours } from '../pendings/incantation';
import type { SupportDuSort } from '../pendings/coup';
import type { Combatant } from '../../engine/types';
import { estUneRune } from '../../engine/canauxDeMagie';
import { aPorteeDe } from '../monde/exploreNav';
import type { Condition } from '../../engine/flowCore';
import { canCastFromGrimoire, refusDeLireAuGrimoire, carriedGrimoire } from '../../engine/grimoire';
import { frappeDe, lectureDe, refusDeLier, runesAFrapper, retientLeSort, refusDeTenir, refusDeMain } from '../../engine/lecture';
import type { ParcheminPorte } from '../../engine/lecture';
import { refusDInventaire } from '../verrousDeFiche';
import { sortSansTest } from '../../engine/sortsDuPnj';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { circonstancesDuGroupe } from '../meteoDuLieu';
import { sousSaMagie } from '../../engine/magieDesObjets';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { objetsPoses } from '../monde/auras';
import type { ObjetPose } from '../monde/auras';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { SpellData, JeuAvecCatalogue } from './arme';
import { magieDuLieu } from '../magieDuLieu';

/** Les objets posés à portée de main de `c` (`aPorteeDe`). DPG 34 l.441 */
const posesAPortee = (s: Pick<Jeu, 'scene' | 'objetsAuSol'> & Partial<CatalogueDeLaPartie>, c: Combatant): ObjetPose[] =>
  (c.pos ? objetsPoses(s.scene, s.objetsAuSol, catalogueDu(s)).filter(({ pos }) => aPorteeDe(s.scene, { ...c.pos!, altitude: c.altitude }, { pos, z: pos.z }, catalogueDu(s))) : []);

/** Les runes que `c` sait frapper sur les objets posés à portée de main (`runesAFrapper`). DPG 34 l.441-443 */
export const runesAPortee = (s: Pick<Jeu, 'scene' | 'objetsAuSol'> & Partial<CatalogueDeLaPartie>, c: Combatant): (ParcheminPorte & Pick<ObjetPose, 'pos'>)[] =>
  posesAPortee(s, c).flatMap(({ objet, pos }) => runesAFrapper(c, objet, catalogueDu(s)).map((sort) => ({ item: objet, sort, pos })));

/** L'objet `uid` où `lanceur` lit `spell`, ou ce qui l'en empêche : l'objet posé où il frappe une rune (`frappeDe`,
 *  DPG 34 l.441-443), un parchemin (`lectureDe`, ADE II 21 l.418), l'écrit à achever où il l'inscrit (VDM 74 l.23-27), ou l'objet dont l'esprit le retiendra (VDM 77 l.28). */
export function supportDuSort(s: JeuAvecCatalogue & Pick<Jeu, 'campaignNarratif' | 'gameTime' | 'scene' | 'objetsAuSol'>, lanceur: Combatant, spell: SpellData, uid: string): { support: SupportDuSort } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const pose = estUneRune(spell) ? posesAPortee(s, lanceur).find((p) => p.objet.uid === uid) : undefined;
  if (pose) {
    const frappe = frappeDe(lanceur, pose.objet, pose.pos, spell.id, cat);
    return 'refus' in frappe ? frappe : { support: frappe.lecture };
  }
  const item = lanceur.items?.find((i) => i.uid === uid && !i.destroyed);
  if (!item) return { refus: { motif: 'supportSansCeSort', qui: nomDe(lanceur), sort: { id: spell.id } } };
  if (item.ebauche && item.spec === spell.id) {
    const refus = refusDInventaire(s) ?? refusDeLier(lanceur, spell.id, cat);
    return refus ? { refus } : { support: { uid, grimoire: canCastFromGrimoire(lanceur, spell, cat), inscription: true } };
  }
  if (retientLeSort(item, spell, cat)) {
    const refus = refusDeTenir(lanceur, item) ?? refusDeMain(lanceur, item, !!s.battle, cat) ?? refusDeLier(lanceur, spell.id, cat);
    return refus ? { refus } : { support: { uid, grimoire: canCastFromGrimoire(lanceur, spell, cat), inscription: true } };
  }
  const main = item.sortRetenu ? refusDeMain(lanceur, item, !!s.battle, cat) : null;
  if (main) return { refus: main };
  const tient = (condition: Condition): boolean => sousSaMagie(condition, lanceur, item, circonstancesDuGroupe(s), cat);
  const lue = lectureDe(lanceur, item, spell.id, s.gameTime, tient, objetDuNarratif(s.campaignNarratif, cat), cat);
  return 'refus' in lue ? lue : { support: lue.lecture };
}

/** Le refus de lire `spell` sur l'objet `uid` (`supportDuSort`), ou sans objet au grimoire (`refusDeLireAuGrimoire`) ;
 *  `null` s'il se lance. */
export function refusDuSupport(s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): RaisonDuRefus | null {
  if (uid === undefined && estUneRune(spell)) return { motif: 'supportSansCeSort', qui: nomDe(lanceur), sort: { id: spell.id } };
  if (sortSansTest(lanceur, spell.id, uid, catalogueDu(s))) return null;
  if (uid === undefined) return refusDeLireAuGrimoire(lanceur, spell, !!s.battle, () => magieDuLieu(s, lanceur), catalogueDu(s));
  const lu = supportDuSort(s, lanceur, spell, uid);
  return 'refus' in lu ? lu.refus : null;
}

/** L'objet où `lanceur` lit `spell`, tel que le pose un lancement que `refusDuSupport` a admis : l'objet `uid`, ou le
 *  grimoire d'un Sort qu'il n'a pas mémorisé (LDB 47 l.21) ; aucun à celui qu'un effet lui ouvre sans Test (`sortSansTest`). */
export function poseDuSupport(s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): Pick<IncantationEnCours, 'support'> {
  const sansTest = sortSansTest(lanceur, spell.id, uid, catalogueDu(s));
  if (sansTest) return { support: { sansTest: true, ...sansTest } };
  if (uid === undefined) {
    const grimoire = canCastFromGrimoire(lanceur, spell, catalogueDu(s)) ? carriedGrimoire(lanceur, spell.id, catalogueDu(s)) : undefined;
    return grimoire ? { support: { uid: grimoire.uid, grimoire: true } } : {};
  }
  const lu = supportDuSort(s, lanceur, spell, uid);
  return 'support' in lu ? lu : {};
}
