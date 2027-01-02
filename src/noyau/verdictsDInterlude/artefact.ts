import { resteAApprendre, telQueSu } from '../../engine/items/connaissance';
import { objetsAuMonde } from '../../engine/capabilities';
import { placeDuHeros, herosPlaces } from '../compagnies';
import { findTrappingEnVente } from '../../data/schemas/catalogue/objets';
import { qualiteRefusee, qualiteSuperflue } from '../../engine/qualities/dispatch';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { coutDesMateriaux } from '../opsDIntermede';
import type { EtatDuMarche } from '../opsDIntermede';
import { testValue } from '../../engine/skills';
import { possessionEnJeu } from '../monde/combatants';
import { exemplairesDuHeros, refusDuHerosPorteur } from '../monde/carrier';
import { maxBy } from '../../engine/pick';
import { cleDuTravail, reparationParUnHeros } from '../../engine/repair';
import { usagesDeSeancePris } from '../../engine/usagesDeSeance';
import { concoctionsDe } from '../../engine/combatFeatures/dispatch';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant, ItemInstance, OuvrageEnCours } from '../../engine/types';
import { canCastFromGrimoire, learnableSpells, rituelJouable } from '../../engine/grimoire';
import { sortsConnus } from '../../engine/sortsDuPnj';
import { sortDeLaFiche } from '../../engine/lecture';
import { fromBrass } from '../../engine/money';
import { composantsDeLOuvrage, craftSpecOf, ouvrageDArtisanat, porteUnSort, viseUnGroupe, prisesDesComposants } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { ComposantEssentiel } from '../../engine/activities';
import { ouvrageDePoseDe, qualitesDePose } from '../../engine/ouvrages';
import type { OuvrageDePose } from '../../data/schemas/grammaire/ouvrage';
import { outOfTradeReason } from '../../engine/disponibilite';
import { animauxDuHeros } from '../dressage';
import { refusDeBourse } from '../bourseFlow';
import { effetDeLActivite } from '../../engine/effetsDActivite';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import type { EtatDInterlude } from './etat';
import type { DefDeLOuvrage } from './metier';
import {
  refusDuSavoir,
  creeUnArtefact,
  objetDuChantier,
  sortDeLOuvrage,
  refusDuSortALier,
  refusDuGroupeAViser,
  argumentsDeLaRune,
  refusDeCibleDesEffets,
  valeurDeLaVoie,
} from './ouvrages';
import { refusDuMetier, refusDuMetierDeLaPose, metierDeLOuvrage, materiauxOfferts } from './metier';
import { savoirDeLaMagie } from './specialisations';
import type { CompositionDActivite } from './composition';
import { herosDe } from './etat';
import { refusDeLaGeole, refusAvantLesActivites, refusDAccueil } from './accueil';
import { refusDeCible, retireUnTraitAuChoix, acquisDAbord, objetsAEcouler, opQuiEcoule, opsDeReussite } from './cibles';
import type { CiblesDActivite, CiblesChoisies } from './cibles';

/** Qui tient le Savoir (Magie) d'un artefact (`savant`) et qui tient son Métier (`artisan`). ADE II 21 l.98 */
export interface RolesDArtefact { savant: Combatant; artisan: Combatant }

/** Les rôles de l'artefact `ouvrage` que `h` crée par `def`, seul ou avec `associe` : à deux, chacun tient le sien, au plus haut
 *  Niveau le plus faible des deux ; sinon le refus du rôle qui manque, celui de l'associé quand `h` tient l'autre.
 *  ADE II 21 l.98 */
export function rolesDeLArtefact(s: EtatDInterlude, h: Combatant, associe: Combatant | undefined, def: DefDeLOuvrage, ouvrage: string | undefined): RolesDArtefact | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const duo = associe && associe.id !== h.id ? associe : undefined;
  const partages: RolesDArtefact[] = duo ? [{ savant: h, artisan: duo }, { savant: duo, artisan: h }] : [{ savant: h, artisan: h }];
  const refusDe = ({ savant, artisan }: RolesDArtefact) => refusDuSavoir(savant, cat) ?? refusDuMetier(s, artisan, def, ouvrage);
  const valeurDuMetier = (artisan: Combatant) => {
    const lu = metierDeLOuvrage(s, artisan, def, ouvrage);
    return 'refus' in lu ? 0 : Math.max(...lu.voies.map((v) => valeurDeLaVoie(artisan, v, cat)));
  };
  const tenus = maxBy(partages.filter((p) => refusDe(p) === null), ({ savant, artisan }) =>
    Math.min(testValue(savant, { skill: garanti(savoirDeLaMagie(savant, cat), savant.id, 'Savoir du créateur') }, undefined, cat), valeurDuMetier(artisan)))?.item;
  if (tenus) return tenus;
  const [enSavant, enArtisan] = partages;
  return { refus: garanti(enArtisan && refusDuSavoir(h, cat) !== null && refusDuMetier(s, h, def, ouvrage) === null ? refusDe(enArtisan) : refusDe(enSavant), h.id, 'refus des rôles de l’artefact') };
}

/** Refus de la création d'un artefact par `heroId` avec l'associé de `c` : les rôles (`rolesDeLArtefact`) ; brouillon en
 *  cours sans associé, seul un héros qui ne tient aucun des deux est refusé. ADE II 21 l.92, l.98 */
export function refusDesRoles(s: EtatDInterlude, h: Combatant, def: DefDeLOuvrage, ouvrage: string | undefined, c: Pick<CompositionDActivite, 'associe'>, conclue: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (!conclue && c.associe === undefined) return refusDuMetier(s, h, def, ouvrage) && refusDuSavoir(h, cat);
  const roles = rolesDeLArtefact(s, h, c.associe === undefined ? undefined : herosDe(s, c.associe), def, ouvrage);
  return 'refus' in roles ? roles.refus : null;
}

/** Refus d'engager un Artisanat : tirage, Talent choisi (`parTalent`) déjà pris cette séance ou d'un artefact, Métier, outils ou atelier absents (`refusDuMetier`), que nul Talent encore à choisir ne lève (composition non conclue), ou, d'un artefact (`creeUnArtefact`), ses rôles
 *  (`refusDesRoles`), puis l'ouvrage composé (inconnu, hors commerce, Sort qu'il porte, composant absent de son sac, matériaux hors de la bourse). Sans ouvrage choisi,
 *  seul le héros est jugé ; brouillon en cours, qui tient le Savoir (Magie) d'un artefact compose sans Métier.
 *  Verdict UNIQUE de l'ouvrage composé (`refusDeLaComposition`) et du volet. LDB 23 l.72-76 ; ADE II 21 l.92-98 ; ZI 48 l.9 ;
 *  CRB 021 l.149 */
export function refusDArtisanat(
  s: EtatDInterlude & EtatDuMarche, heroId: string, def: DefDeLOuvrage, c: Pick<CompositionDActivite, 'ouvrage' | 'cibles' | 'atouts' | 'defauts' | 'associe'>, conclue = true,
): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const refus = refusDeLaGeole(s, heroId) ?? refusAvantLesActivites(s, heroId) ?? refusDAccueil(s, heroId, def.id);
  const h = herosDe(s, heroId);
  if (refus || !h) return refus;
  const { parTalent } = c.cibles;
  const usagePris = (talent: string) => usagesDeSeancePris(h, { id: talent }) > 0;
  if (parTalent !== undefined && usagePris(parTalent)) return { motif: 'jetFerme', fermeture: 'usageDeSeancePris' };
  const artefact = creeUnArtefact(objetDuChantier(undefined, c), cat);
  if (parTalent !== undefined && artefact) return { motif: 'ouvrageHorsDuTalent', qui: nomDe(h), talent: { id: parTalent } };
  const recours = conclue || parTalent !== undefined ? [parTalent] : [undefined, ...concoctionsDe(h, cat).flatMap((x) => (usagePris(x.talent) ? [] : [x.talent]))];
  const refusDuRecours = () => {
    const lus = recours.map((talent) => refusDuMetier(s, h, def, c.ouvrage, talent));
    return lus.includes(null) ? null : lus[0];
  };
  const tenue = artefact ? refusDesRoles(s, h, def, c.ouvrage, c, conclue) : conclue || refusDuSavoir(h, cat) ? refusDuRecours() : null;
  if (tenue) return tenue;
  if (c.ouvrage === undefined) return null;
  const tr = findTrappingEnVente(c.ouvrage, cat);
  if (!tr) return { motif: 'equipementInconnu', objet: { id: c.ouvrage } };
  const spec = ouvrageDArtisanat(tr, { ...c, sort: sortDeLOuvrage(c, cat), offerts: materiauxOfferts(s, h, def, tr.id) }, h.size, cat);
  if (!spec) return { motif: 'craftRefused', raison: outOfTradeReason(tr.label) };
  const sortImpose = sortDeLaFiche(tr);
  const cible = sortImpose || porteUnSort(tr) ? refusDuSortALier(s, h, sortImpose ?? c.cibles.spellId, c, conclue)
    : viseUnGroupe(tr) ? refusDuGroupeAViser(c.ouvrage, c.cibles.groupId, conclue, cat) : null;
  const manque = cible ?? refusDesComposants(h, tr.id, composantsDeLOuvrage(tr, [...c.atouts, ...c.defauts], cat), cat);
  if (manque || spec.materialsBrass === null) return manque;
  return refusDeBourse(h, fromBrass(coutDesMateriaux(s, spec.materialsBrass)), (qui, cout) => ({ motif: 'craftMaterialsKo', qui, cout }));
}

/** Ce qui empêche `objet` de recevoir la Qualité `qualite` (`qualiteSuperflue`), sans rien dire de ce que le groupe en ignore. */
const refusDeRecevoir = (objet: ItemInstance, qualite: string, cat: Catalogue): RaisonDuRefus | null =>
  qualiteSuperflue(telQueSu(objet), { id: qualite }, cat) ?? (qualiteSuperflue(objet, { id: qualite }, cat) && { motif: 'proprieteInconnue' });

/** L'exemplaire `uid` que possède un héros des places jouées (`exemplairesDuHeros`), où qu'il soit. */
export const exemplaireDuGroupe = (s: EtatDInterlude, uid: string): ItemInstance | undefined =>
  herosPlaces(s).flatMap((h) => exemplairesDuHeros(s, h)).find((i) => i.uid === uid);

/** Ce qui empêche `artisan` de poser la Qualité `qualite` sur l'objet possédé `objet`, ou `null` : l'objet, avec ce que tout
 *  héros y pose déjà (`refusDeRecevoir`), ou une rune dont aucun argument ne s'offre à lui (`argumentsDeLaRune`).
 *  DPG 33 l.17, l.29-33, l.43 ; DPG 34 l.53 ; LSS 42 l.95 */
export function refusDeLaQualiteAPoser(s: EtatDInterlude, artisan: Combatant, objet: ItemInstance, qualite: string): RaisonDuRefus | null {
  const enCours = herosPlaces(s).flatMap((h) => h.ouvrages ?? []).flatMap((o) => (o.pose?.objet.uid === objet.uid ? [{ id: o.pose.id }] : []));
  return refusDeRecevoir({ ...objet, qualities: [...objet.qualities, ...enCours] }, qualite, catalogueDu(s))
    ?? (argumentsDeLaRune(artisan, qualite, catalogueDu(s))?.length === 0 ? { motif: 'sansRancuneDeSang', qui: nomDe(artisan), qualite: { id: qualite } } : null);
}

/** Les exemplaires de `h` (`exemplairesDuHeros`) où `o` pose une Qualité, ouverts ou fermés par une autre règle : d'une gravure,
 *  ses engins compris, ceux dont une rune apprise admet la forme (`qualiteRefusee`) ; d'une retouche, ceux qu'un artisan sait
 *  faire (`craftSpecOf`). DPG 33 l.7, l.29 ; LSS 42 l.95-104 */
function supportsDePose(s: EtatDInterlude, h: Combatant, o: OuvrageDePose, cat: Catalogue): ItemInstance[] {
  const apprises = qualitesDePose(o, h, cat);
  const admis = (i: ItemInstance) => {
    if (o.cote === 'rune') return apprises.some((id) => qualiteRefusee(i, id, cat)?.motif !== 'runeHorsForme');
    const fiche = entreeDe('trappings', i.trappingId, cat);
    return !!fiche && craftSpecOf(fiche, 1, cat) !== null;
  };
  return exemplairesDuHeros(s, h).filter((i) => i.trappingId !== undefined && !i.destroyed && admis(i));
}

/** Refus d'engager la pose `o` que compose `c` : la geôle, l'accueil, le Métier et ses outils (`metierDeLaPose`) ; `h` n'a aucun
 *  objet à travailler (`supportsDePose`) ; l'objet, la Qualité et l'argument qu'elle demande, à choisir quand la composition se
 *  conclut ; un objet qui n'en reçoit aucune, ou pas celle-là (`refusDeLaQualiteAPoser`). DPG 33 l.7, l.17-19, l.29-33, l.43 ;
 *  DPG 34 l.53, l.295 ; LSS 42 l.95-104 */
export function refusDEngagerLaPose(s: EtatDInterlude, h: Combatant, def: ActivityDef, o: OuvrageDePose, c: Pick<CompositionDActivite, 'cibles' | 'atouts'>, conclue: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { itemUid, groupId } = c.cibles;
  const objets = supportsDePose(s, h, o, cat);
  const refus = refusDeLaGeole(s, h.id) ?? refusAvantLesActivites(s, h.id) ?? refusDAccueil(s, h.id, def.id) ?? refusDuMetierDeLaPose(s, h, def, undefined)
    ?? refusDeCible(objets.map((i) => i.uid), itemUid, { motif: o.cote === 'rune' ? 'aucunObjetAGraver' : 'aucunObjetARetoucher', qui: nomDe(h) }, { motif: 'choixAFaire', choix: 'objet' }, conclue || itemUid !== undefined);
  const objet = objets.find((i) => i.uid === itemUid);
  if (refus || !objet) return refus;
  const metier = refusDuMetierDeLaPose(s, h, def, objet);
  if (metier) return metier;
  const choix = o.cote === 'rune' ? 'rune' : 'atout';
  const offertes = qualitesDePose(o, h, cat);
  const refusees = offertes.flatMap((id) => refusDeLaQualiteAPoser(s, h, objet, id) ?? []);
  if (refusees.length === offertes.length) return refusees.find((r) => r.motif !== 'runeHorsForme') ?? refusees[0];
  const [qualite, ...autres] = c.atouts;
  if (qualite === undefined && !conclue) return null;
  if (qualite === undefined || autres.length || !offertes.includes(qualite)) return { motif: 'choixAFaire', choix };
  const groupes = argumentsDeLaRune(h, qualite, cat);
  const argumentManque = !!groupes && (groupId === undefined ? conclue : !groupes.includes(groupId));
  return refusDeLaQualiteAPoser(s, h, objet, qualite) ?? (argumentManque ? { motif: 'choixAFaire', choix: 'groupe' } : null);
}

/** Refus d'avancer la `pose` d'un ouvrage : un objet que nul héros n'a plus (`exemplaireDuGroupe`), brisé, ou qui ne reçoit plus
 *  la Qualité (`refusDeRecevoir`) ; `null` d'un autre ouvrage. LDB 23 l.100 ; DPG 33 l.7, l.17 */
export function refusDeLObjetTravaille(s: EtatDInterlude, { pose }: Pick<OuvrageEnCours, 'pose'>): RaisonDuRefus | null {
  if (!pose) return null;
  const objet = exemplaireDuGroupe(s, pose.objet.uid);
  if (!objet) return refusDuHerosPorteur(s, pose.objet.uid) ?? { motif: 'objetSansPorteur' };
  return objet.destroyed ? { motif: 'objetBrise' } : refusDeRecevoir(objet, pose.id, catalogueDu(s));
}

/** Refus des `composants` de l'ouvrage `ouvrage` que `h` ne porte pas (`prisesDesComposants`). ZI 48 l.9 */
export const refusDesComposants = (h: Combatant, ouvrage: string, composants: readonly ComposantEssentiel[], cat: Catalogue): RaisonDuRefus | null => {
  const lu = prisesDesComposants(h, composants, cat);
  if (!('manque' in lu)) return null;
  const { manque } = lu;
  return manque.objet ? { motif: 'matiereManquante', qui: nomDe(h), objet: { id: ouvrage }, matiere: manque.objet }
    : { motif: 'composantManquant', qui: nomDe(h), objet: { id: ouvrage }, creatures: manque.creatures, unites: manque.unites };
};

/** Les travaux que `h` peut mener sur ses armures : chacune à réparer, et chacune à ajuster à lui. ADE3 22 l.27 ; ADE3 24 l.26-30 */
export const armuresAReparer = (h: Combatant, cat: Catalogue): CiblesDActivite['armures'] =>
  objetsAuMonde(h).filter((i) => i.kind === 'armor')
    .flatMap((item) => [{ cle: cleDuTravail(item.uid, false), item }, { cle: cleDuTravail(item.uid, true), item, pour: h }].filter((x) => reparationParUnHeros(item, cat, x.pour) !== undefined));

/** Les objets que `h` peut étudier : ceux du monde de sa place, celle de qui le possède. ADE II 21 l.43 ; ACE 93 l.25 */
export const objetsAEtudier = (s: EtatDInterlude, h: Combatant): ItemInstance[] => objetsAuMonde(placeDuHeros(s, possessionEnJeu(s, h.id)?.ownerId ?? h.id)?.heros);

/** Les Rituels que `h` connaît ou lit d'un grimoire. VDM 13 l.13 */
const rituelsDe = (h: Combatant, cat: Catalogue): CiblesDActivite['sorts'] => {
  const connus = sortsConnus(h, cat);
  return collectionDuCatalogue('spells', cat).filter((spell) => spell.isRitual && (connus.includes(spell.id) || (rituelJouable(spell) && canCastFromGrimoire(h, spell, cat)))).map((spell) => ({ spell }));
};

/** Ce que l'Activité `def` offre à `h` de viser, par les Effets de son Flow. */
export function ciblesDActivite(s: EtatDInterlude, h: Combatant, def: ActivityDef): CiblesDActivite {
  const cat = catalogueDu(s);
  const armes = objetsAuMonde(h).filter((i) => i.kind === 'melee' || i.kind === 'distance');
  const pose = ouvrageDePoseDe(def);
  return {
    armes: def.armeAuChoix ? armes : effetDeLActivite(def, 'maitriserLArme')
      ? armes.filter((i) => i.requiresMastery && i.trappingId && !(h.masteredWeapons ?? []).includes(i.trappingId))
      : [],
    artefacts: effetDeLActivite(def, 'identifierLObjet') ? objetsAEtudier(s, h).filter(resteAApprendre) : [],
    armures: effetDeLActivite(def, 'reparerLArmure') ? armuresAReparer(h, cat) : [],
    sorts: effetDeLActivite(def, 'memoriserLeSort') ? learnableSpells(h, cat).filter((x) => x.cost > 0) : effetDeLActivite(def, 'accomplirLeRituel') ? rituelsDe(h, cat) : [],
    traitsPsy: retireUnTraitAuChoix(def) ? acquisDAbord(h, cat) : [],
    aEcouler: objetsAEcouler(s, h, def),
    supports: pose ? supportsDePose(s, h, pose, cat) : [],
  };
}

/** Refus de la cible d'une Activité du catalogue : celle de ses Effets, puis le Trait psychologique au choix ; avant le
 *  choix de ses cibles (`choisie` faux), seule une cible qui manque au héros la ferme. L'Activité offerte au familier
 *  (`activiteOfferte` `auFamilier`) vise un familier créé du héros. VDM 13 l.19 */
export function refusDeCibleDActivite(s: EtatDInterlude, h: Combatant, def: ActivityDef, opts: CiblesChoisies, choisie: boolean): RaisonDuRefus | null {
  const cibles = ciblesDActivite(s, h, def);
  const ecoule = opQuiEcoule(def);
  if (opsDeReussite(def).some((o) => o.op === 'activiteOfferte' && o.auFamilier)) {
    return refusDeCible(animauxDuHeros(s, h, { auFamilier: true }).map((p) => p.uid), opts.animalUid, { motif: 'aucunFamilierAAmeliorer', qui: nomDe(h) }, { motif: 'choixAFaire', choix: 'familier' }, choisie);
  }
  return refusDeCibleDesEffets(s, h, def, cibles, opts, choisie)
    ?? (retireUnTraitAuChoix(def) ? refusDeCible(cibles.traitsPsy.map((x) => x.cle), opts.traitPsy, { motif: 'noPsychTrait', qui: nomDe(h) }, { motif: 'psychTraitNotTarget', qui: nomDe(h) }, choisie) : null)
    ?? (ecoule ? refusDeCible(cibles.aEcouler.map((i) => i.uid), opts.itemUid, { motif: ecoule.clientele ? 'aucunProduitAVendreIci' : 'aucunObjetAEcouler', qui: nomDe(h) }, { motif: 'choixAFaire', choix: 'objet' }, choisie) : null);
}
