import { objetsAuMonde } from '../../engine/capabilities';
import { objetsPoses } from '../monde/auras';
import { sceneDuLieu } from '../monde/registreDesScenes';
import { lieuDuHeros } from '../worldMap';
import { supportRunique } from '../../data/schemas/catalogue/objets';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { t } from '../../i18n';
import { ateliersDuHeros } from '../entreprises';
import { refusNePeutTenter } from '../../engine/skills';
import { maxBy } from '../../engine/pick';
import { enEtatDeServir } from '../../engine/items/etat';
import { sertLeMetier } from '../../engine/items/gabarit';
import { concoctionsDe, talentViseLOuvrage } from '../../engine/combatFeatures/dispatch';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { ModLine } from '../../engine/combat';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant, ItemInstance, OuvrageEnCours } from '../../engine/types';
import type { FavorLevel } from '../../engine/favor';
import { metiersAppris } from '../../engine/apprentissage';
import { testsDeLActivite } from '../../engine/equipageDEtape';
import { metiersDeLOuvrage } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { ouvrageDeRuneDe } from '../../engine/ouvrages';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { offreDe } from './offre';
import type { EtatDInterlude } from './etat';
import { atelierAccessible, valeurDeLaVoie, voieALAtelier } from './ouvrages';

/** Le Métier d'un ouvrage, le meilleur de l'artisan ; les voies de son Test, une par Métier qui y convient, ce que la forme préparée, l'atelier de l'Entreprise de l'artisan et un objet de son sac ou de la scène y ajoutent (`surLaCible`) ; et
 *  s'il en fournit les matériaux ; `faveur`, celle qu'engager l'ouvrage doit à qui prête son atelier. LDB 23 l.74 ; ADE3 11 l.19 ; DPG 26 l.43 ; DPG 33 l.7 */
export interface MetierDeLOuvrage { metier: RefDesignee; voies: VoieDuMetier[]; materiauxOfferts: boolean; faveur?: FavorLevel }

/** Une voie du Test d'un ouvrage : la Compétence Métier, et ses modificateurs. */
export interface VoieDuMetier { test: { skill: RefDesignee }; surLaCible: ModLine[] }

/** Ce que lit de son Activité le Métier d'un ouvrage. */
export type DefDeLOuvrage = Pick<ActivityDef, 'id' | 'resolution' | 'ouvrage'>;

/** Le Talent qui mène sans atelier l'ouvrage en cours `objet` de `h`, tant que l'Activité `activiteId` qu'il lui offre
 *  (`offreDe`) n'est pas prise. CRB 021 l.149 */
export const concoctionEnCours = (s: Pick<Jeu, 'interlude'>, h: Combatant, activiteId: string, objet: OuvrageEnCours['objet']): string | undefined =>
  (offreDe(s, h.id, activiteId, { concoction: objet?.concoction }) >= 0 ? objet?.concoction : undefined);

/** Le Métier où `h` fait par `def` l'ouvrage `ouvrage` : des Compétences apprises que couvre l'Activité (`metiersAppris`) et
 *  que nomment les formes ou le Groupe de l'ouvrage, à leur modificateur (`metiersDeLOuvrage`), la meilleure
 *  (`valeurDeLaVoie`) et les autres dont il a les outils, siens ou d'un atelier de son Entreprise (`ateliersDuHeros`), et un atelier
 *  (celui-là, ou `atelierAccessible`), aucun pour une retouche ni par le Talent `parTalent`, au seul Métier et au seul ouvrage qu'il vise, ou ceux du Métier que nomme l'Activité (`outilsDe`) ; sinon le refus, qui nomme le meilleur Métier que l'atelier, puis les outils, lui
 *  ferment. SEULE lecture de l'outillage et du Métier d'un ouvrage. LDB 23 l.74 ; LDB 69 l.5-30 ; CRB 048 l.98-104 ;
 *  CRB 093 l.5-34 ; ADE3 11 l.19 ; ZI 47 l.15, l.25, l.35 ; CRB 021 l.149 ; DPG 33 l.7 ; LSS 42 l.93 */
export function metierDeLOuvrage(
  s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined, parTalent?: string,
): MetierDeLOuvrage | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const concoction = parTalent === undefined ? undefined : concoctionsDe(h, cat).find((x) => x.talent === parTalent)?.ouvrages;
  const siens = ateliersDuHeros(s, h.id);
  const deLEntreprise = (metier: RefDesignee) => siens.some((x) => refCouvre(x.competence, metier));
  const t = entreeDe('trappings', ouvrage, cat);
  const sus = metiersAppris(h, def).map(({ id, spec }) => ({ skill: spec === undefined ? { id } : { id, spec } }));
  const connus = concoction ? sus.filter(({ skill }) => talentViseLOuvrage(concoction, skill, t, cat)) : sus;
  const { outilsDe, faveur } = ouvrageDeRuneDe(def) ?? {};
  const sansAtelierRequis = concoction !== undefined || def.ouvrage?.cote === 'retouche';
  const outille = (skill: RefDesignee) => outilsDe ?? skill;
  const voieDe = (skill: RefDesignee, mods: readonly ModLine[] = []): VoieDuMetier => voieALAtelier(s, h, { skill }, [...mods, ...modDeLObjetDOuvrage(s, h, skill, cat)]);
  const meilleure = (voies: readonly VoieDuMetier[]) => maxBy(voies, (v) => valeurDeLaVoie(h, v, cat))?.item;
  const admis = metiersDeLOuvrage(t, cat);
  const appris = admis ? connus.flatMap(({ skill }) => {
    const voie = maxBy(admis.filter((v) => v.metier === skill.spec), (v) => v.mod ?? 0)?.item;
    return voie ? [voieDe(skill, voie.mod ? [modDeLaPreparation(voie.mod, cat)] : [])] : [];
  }) : connus.map(({ skill }) => voieDe(skill));
  const outilles = appris.filter(({ test: { skill } }) => deLEntreprise(outille(skill)) || objetsAuMonde(h).some((i) => enEtatDeServir(i, cat) && sertLeMetier({ id: i.trappingId, spec: i.spec }, 'outils', outille(skill), cat)));
  const atelierDe = (skill: RefDesignee) => (sansAtelierRequis || deLEntreprise(outille(skill)) ? 'libre' : atelierAccessible(s, h, def.id, outille(skill)));
  const voies = outilles.filter(({ test: { skill } }) => atelierDe(skill) !== null);
  const retenu = meilleure(voies);
  if (retenu) return { ...(faveur && atelierDe(retenu.test.skill) === 'dAutrui' ? { faveur } : {}), metier: retenu.test.skill, voies, materiauxOfferts: siens.some((x) => x.materiauxOfferts && refCouvre(x.competence, outille(retenu.test.skill))) };
  const sansAtelier = meilleure(outilles);
  if (sansAtelier) return { refus: { motif: 'sansAtelier', qui: nomDe(h), metier: outille(sansAtelier.test.skill) } };
  const sansOutils = meilleure(appris);
  if (sansOutils) return { refus: { motif: 'sansOutils', qui: nomDe(h), metier: outille(sansOutils.test.skill) } };
  if (outilsDe) return { refus: refusNePeutTenter(h, garanti(testsDeLActivite(def)[0], def.id, 'Test de l’ouvrage')) };
  return { refus: ouvrage !== undefined && admis && connus.length
    ? { motif: 'metierHorsDeLOuvrage', qui: nomDe(h), objet: { id: ouvrage }, metiers: [...new Set(admis.map((v) => v.metier))].map((spec) => ({ id: 'metier', spec })) }
    : parTalent !== undefined && sus.length ? { motif: 'ouvrageHorsDuTalent', qui: nomDe(h), talent: { id: parTalent } }
    : { motif: 'craftNoSkill', qui: nomDe(h) } };
}

/** Le Métier où `h` pose par `def` une Qualité sur `objet` (`metierDeLOuvrage`) : d'une gravure, celui de ses outils ; d'une
 *  retouche, l'un de ceux qui font l'objet. DPG 33 l.7, l.19 ; LSS 42 l.95-97 */
export const metierDeLaPose = (s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, objet: Pick<ItemInstance, 'trappingId'> | undefined) =>
  metierDeLOuvrage(s, h, def, ouvrageDeRuneDe(def) ? undefined : objet?.trappingId);

/** Refus de tenir ce Métier (`metierDeLaPose`). */
export const refusDuMetierDeLaPose = (...lu: Parameters<typeof metierDeLaPose>): RaisonDuRefus | null => {
  const metier = metierDeLaPose(...lu);
  return 'refus' in metier ? metier.refus : null;
};

/** Le modificateur `value` du Métier qui prépare une forme sans être le sien, sous sa règle. ZI 47 l.15, l.25 */
const modDeLaPreparation = (value: number, cat: Catalogue): ModLine =>
  ({ label: refLabel('regles', { id: 'preparation-alchimique' }, undefined, cat), value, famille: 'circonstance', ref: { category: 'regles', id: 'preparation-alchimique' } });

/** Le modificateur du Test qui pose la Qualité `id` sur `objet` : celui de la forme de rune dont cet objet n'est qu'un support
 *  voisin ; aucun sur un support d'une de ses formes, ni d'un Atout. DPG 33 l.33 */
export function modDuSupportVoisin({ id, objet }: NonNullable<OuvrageEnCours['pose']>, cat: Catalogue): ModLine[] {
  const genres = entreeDe('qualities', id, cat)?.artefacts ?? [];
  const tenus = genres.map((genre) => ({ genre, support: supportRunique(genre, objet, cat) }));
  const voisin = tenus.some((x) => x.support === 'support') ? undefined : tenus.find((x) => x.support === 'voisin')?.genre;
  const value = entreeDe('artefacts', voisin, cat)?.runique?.malusDesVoisins;
  return voisin === undefined || value === undefined ? [] : [{ label: t('gravure.supportVoisin'), value, famille: 'circonstance' as const, ref: { category: 'artefacts' as const, id: voisin } }];
}

/** Le meilleur modificateur que donne aux Tests étendus des ouvrages de la Compétence `skill` un objet non brisé du sac de
 *  `h`, ou posé dans la scène du lieu où il se tient (`sceneDuLieu`, `objetsPoses`), au sol de la seule scène jouée ; aucun sans `modsDOuvrage`. DPG 26 l.43 */
function modDeLObjetDOuvrage(s: EtatDInterlude, h: Combatant, skill: RefDesignee, cat: Catalogue): ModLine[] {
  const scene = sceneDuLieu(s.scene, lieuDuHeros(s, h.id)) ?? null;
  const poses = objetsPoses(scene, scene === s.scene ? s.objetsAuSol : {}, cat).map(({ objet }) => objet);
  const mods = [...(h.items ?? []), ...poses].flatMap(({ trappingId, destroyed }) => {
    const objet = destroyed ? undefined : entreeDe('trappings', trappingId, cat);
    const value = objet?.modsDOuvrage?.find((m) => m.skill.id === skill.id)?.value;
    return objet && value !== undefined ? [{ label: dataLabel(objet.label), value, famille: 'circonstance' as const, ref: { category: 'trappings' as const, id: objet.id } }] : [];
  });
  const meilleur = maxBy(mods, (m) => m.value)?.item;
  return meilleur ? [meilleur] : [];
}

/** Refus de tenir le Métier de l'ouvrage `ouvrage` de `def` (`metierDeLOuvrage`). LDB 23 l.74 ; ADE II 21 l.98 */
export const refusDuMetier = (s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined, parTalent?: string): RaisonDuRefus | null => {
  const lu = metierDeLOuvrage(s, h, def, ouvrage, parTalent);
  return 'refus' in lu ? lu.refus : null;
};

/** L'atelier de l'Entreprise de `h` offre-t-il les matériaux de l'ouvrage `ouvrage` de `def` (`metierDeLOuvrage`) ? ADE3 11 l.19 */
export function materiauxOfferts(s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined): boolean {
  if (!ateliersDuHeros(s, h.id).some((x) => x.materiauxOfferts)) return false;
  const lu = metierDeLOuvrage(s, h, def, ouvrage);
  return !('refus' in lu) && lu.materiauxOfferts;
}
