/** La progression d’un héros : achats d’avances, de Talents et de sorts. */
import { emplacementsDeLArme, rangementDeLObjet } from './apparence/composition';
import { entreeDeDonnee, entreeDeGeste, type Designe, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { impossibleHorsDeSaTaille } from '../engine/size';
import { Combatant, type WeaponLoadout, CharKey, ItemInstance, MAINS, type Main } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { findTableEntry } from '../engine/tables';
import { recomputeLoadout, equipConflicts, ganteletsAuxMains, setCompatibleAvecSangle, refusDeProtection } from '../engine/items/armesDuPorteur';
import { choisirApparenceDObjet } from '../engine/items/apparence';
import { objetTenu } from '../engine/items/gabarit';
import { refusHorsDuMonde, refusDOter, refusDuMecanisme } from '../engine/items/mecanisme';
import { loadoutCreate, loadoutDelete, loadoutSetSlot, casesDeMain } from '../engine/items/lots';
import { essaiPour, tableDEssayage } from '../engine/items/charge';
import { estUnGanteletVerrouille } from '../engine/items/retenue';
import { isWearable, armuresSansLeurDoublure, manqueDeDoublure } from '../engine/items/port';
import { itemLabel } from '../engine/items/don';
import { isOffHandEligible, setADeuxMains, mainsDuPorteur } from '../engine/items/maniement';
import { objetEtContenu } from '../engine/items/lacher';
import { bouclierSangle, maniementAvecSangle, peutSeSangler } from '../engine/qualities/dispatch';
import type { Possession } from '../engine/possession';
import { possessionLabel, estNeeEnPersonnage, tientSonSac } from '../engine/possession';
import {
  resolveCarrier,
  porteurLocalise,
  porteurDeLObjet,
  refusSansPorteur,
  refusDuHerosPorteur,
  lotDeLObjet,
  mettreAPart,
  objetsDuPorteur,
  patchDuTransfert,
} from './monde/carrier';
import { carriersColocated } from '../engine/cargo';
import { refuserGeste } from './refusVisible';
import { portDe, type LaissezPasser } from '../engine/actesReconnus';
import { objetsPrisEnMain } from './combat/pieces';
import type { GesteRetenu } from './pendings/cloture';
import { franchirLaPorte } from './infraction';
import { accomplirLActe, jouerLAugmentation, jouerLePort } from './declenchement';
import type { ActionsDuNoyau, GesteFermable } from './actionsDuNoyau';
import { refusDepensePx, refusDInventaire, refuseSi, type EtatDeLaDepense } from './verrousDeFiche';
import {
  entrainementDeLaMain,
  talentsAQuitter,
  refusDAcquerirLeTalent,
  refusDePx,
  contexteDeChangement,
  refusDAugmentation,
  refusDAchatDuSort,
  prixDuSort,
  sortDeLaCle,
} from './depenseDePx';
import {
  acheterLaReeducation,
  quitterUnePrise,
  buyCharAdvance as engineBuyCharAdvance,
  buySkillAdvance as engineBuySkillAdvance,
  buyTalent as engineBuyTalent,
  buySpell as engineBuySpell,
  changeCareer as engineChangeCareer,
  niveauNeuf,
  pxDUnTrait,
  niveauAcheve,
  contexteDeCarriere,
  inCareerChar,
  coutDuTalent,
  voieSansProtection,
} from '../engine/advancement';
import { cocherUnAchat } from '../engine/casesDeCarriere';
import { skillSlots, freeSlotFor, slotCovers, designateSlot, acquerirTalent, type CareerSlot } from '../engine/careerSlots';
import {
  applyTalentAcquisition,
  competenceEnCarriere,
  talentEnCarriere,
  prixDuTalentOuvert,
  maximaDesReserves,
  reporterLaHausseDesMaxima,
  retenirLAjout,
} from '../engine/talentEffects';
import { skillCharacteristicById } from '../engine/character';
import { partieDuBrasInutilisable } from '../engine/bras';
import { blessuresReconciliees, poserLesBlessures } from '../engine/characteristics';
import { itemCapability } from '../engine/capabilities';
import { sansEffetEnJeu } from '../engine/traits/dispatch';
import { domainesPratiques, corruptionDuSort, oublierLeSort, vautUnePrise, ecrireLesGrimoires, eligibleTalent, sortsPerdusAvec } from '../engine/grimoire';
import { choixDeSorts, cleDeLaListe } from '../engine/sortsDuPnj';
import { corruptionThresholdExceeded, recoitLaCorruption } from '../engine/corruption';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { careerLabelFor, refLabel } from '../data/schemas/catalogue/libelles';
import { levelsForCareer, niveauxDeCompetence } from '../data/schemas/catalogue/porteurs';
import { t } from '../i18n';
import { actorIn, ecrireActeur, ecrireLePorteur, laBeteEnJeu, maitreDuPorteur, porteurParId } from './monde/combatants';
import { estIncessible } from '../engine/gages';
import { entreeDeFait, faitDAcquis, faitDePx, type FaitDAcquis } from '../engine/faits';
import { reunirLesBourses } from '../engine/bourse';
import { nomDuPorteur } from './objetsAuSol';
import { ACTION_GATES } from './gestesOfferts';
import { etatDeLaBarre } from './actionRegistry';
import { finishPlayerAction } from './combat/finDeCombat';
import type { Get, Set } from './flowTypes';
import { type TableStepDef } from './tableDEtape';
import { idDansLaSequence, ouvrirLEtape } from './rollSeam';
import { tableStep } from './etapesATable';
import { type Jeu } from './etat';
import type { EtatDAvancement } from './monde/advancement';
import { refusDuChangementDeCarriere, savoirsDuHeros } from './verdictsDInterlude/carriere';
import { memeSpecialisation, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import { applyMiscast } from './combat/contrecoupDuSort';
import { competencesDuTalent } from '../engine/skills';
import { gainCorruption, ouvrirLaMutationDEntreeDeNiveau, type MutationDEntreeDeNiveau } from './corruptionFlow';
import { touchActors } from './combatOrParty';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { hommesDeMainDe, membreParId, placeDuHeros } from './compagnies';
import { refusDEquiperLHomme, refusDePrendreALHomme, type EtatDesRangs } from './lieutenants';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { jouerLaDepouille } from './declenchement';
import { ESSAYAGE } from './genresDuGroupe';
import { canStow } from '../engine/items/contenants';
import { apprendreLeProdige } from '../engine/petitsProdiges';

/** Les clés des emplacements de carrière du héros, Compétences puis Talents (`contexteDeCarriere`), que `designerLeCreneau`
 *  désigne. */
export function creneauxDuHeros(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): string[] {
  const ctx = contexteDeCarriere(hero, hero.career ?? '', hero.careerLevel ?? 1, cat);
  return [...ctx.skillSlots, ...ctx.talentSlots].map((sl) => sl.key);
}

/** Pose `equipped` à `porte` sur un item d'un porteur (héros OU possession, #620) en place : le porter retire d'abord
 *  les conflits de port (armure de même couche, autre cape — LDB 63, échange façon jeu vidéo), dont le geste `troquer`
 *  du porteur `acteur` est le retour ; l'armure qui y perd la doublure qu'elle exige s'ôte (`armuresSansLeurDoublure`). `items`
 *  est muté EN PLACE (référence du porteur clone). ADE3 25 l.46 */
export function applyEquip(
  porteur: { items: readonly ItemInstance[] } & Partial<Pick<Combatant, 'loadouts'>>,
  uid: string, porte: boolean, acteur: Designe, cat: Catalogue = catalogueDuProcessus(),
): EntreeDuJournal | null {
  let msg: EntreeDuJournal | null = null;
  const it = porteur.items.find((i) => i.uid === uid);
  if (!it || it.equipped === porte) return msg;
  const avant = porteur.items.map((i) => ({ ...i }));
  it.equipped = porte;
  if (porte) {
    it.inside = undefined; // on ne porte pas un objet rangé dans un sac : il en sort d'abord
    const out = equipConflicts(porteur, it, cat);
    for (const o of out) o.equipped = false;
    const [premier, ...autres] = [...out, ...oterSansDoublure(avant, porteur.items, cat)];
    if (premier) msg = entreeDeGeste(acteur, { verbe: 'troquer', objet: objetTenu(it), contre: [objetTenu(premier), ...autres.map((o) => objetTenu(o))] });
  } else oterSansDoublure(avant, porteur.items, cat);
  return msg;
}

/** Ôte en place, et rend, les armures de `items` qui perdent la doublure qu'elles avaient dans `avant`
 *  (`armuresSansLeurDoublure`). ADE3 25 l.46 */
function oterSansDoublure(avant: readonly ItemInstance[], items: readonly ItemInstance[], cat: Catalogue): ItemInstance[] {
  const otees = armuresSansLeurDoublure(avant, items, cat);
  for (const i of otees) i.equipped = false;
  return otees;
}

/** L'id du porteur de l'objet `uid` (`porteurDeLObjet`), `undefined` après son refus dit (`refusSansPorteur`). Hors combat
 *  (`refusDInventaire` d'abord), ce porteur est un héros du groupe ou une possession. */
function porteurDuGroupe(get: Get, set: Set, uid: string): string | undefined {
  return refuseSi(get, set, (s) => refusSansPorteur(s, uid)) ? undefined : porteurDeLObjet(get(), uid);
}

/** L'id du porteur de l'objet `uid` qui le quitte (`porteurDuGroupe`), `undefined` aussi quand son mécanisme le retient
 *  (`refusDOter`), refus dit. ADE3 27 l.28 */
function porteurQuiSEnDefait(get: Get, set: Set, uid: string): string | undefined {
  const id = porteurDuGroupe(get, set, uid);
  if (id === undefined) return undefined;
  const it = garanti(objetsDuPorteur(garanti(resolveCarrier(get(), id), id, 'porteur')).find((i) => i.uid === uid), uid, 'objet du porteur');
  return refuseSi(get, set, () => refusDOter(it, get().catalogue)) ? undefined : id;
}

/** L'id du héros qui porte l'objet `uid`, engagé ou en réserve (`placeDuHeros`), `undefined` après son refus dit
 *  (`refusDuHerosPorteur`). MyEdO/game#5251 */
export function herosPorteur(get: Get, set: Set, uid: string): string | undefined {
  return refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid)) ? undefined : porteurDeLObjet(get(), uid);
}

/** Pourquoi le héros `c` ne peut pas porter son objet `uid` : une protection que sa voie ou un statut lui interdit (`refusDeProtection`) ; un gantelet verrouillé quand l'un de ses sets tient déjà
 *  un gantelet dans chaque main (`ganteletsAuxMains`) ; une pièce au mécanisme bloqué (`refusDuMecanisme`) ; une pièce qui en échange une que son mécanisme retient (`refusDOter`) ; une armure sans la doublure qu'elle exige (`manqueDeDoublure`),
 *  qui ne lui va pas (`essaiPour`), ou impossible hors de sa Taille (`impossibleHorsDeSaTaille`). AA 55 l.13 ; ADE II 21 l.304 ; ADE3 25 l.46 ; ADE3 22 l.31 ; ADE3 27 l.28 */
export function refusDePorter(c: Combatant, uid: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const it = c.items?.find((i) => i.uid === uid);
  const interdite = it && refusDeProtection(c, it, cat);
  if (interdite) return interdite;
  const bloquee = it && refusDuMecanisme(it, cat);
  if (bloquee) return bloquee;
  if (it && essaiPour(it, c, cat) === 'non') return { motif: 'armureNeVaPas', qui: nomDe(c), objet: dataLabel(itemLabel(it, cat)) };
  if (it && peutSeSangler(it, cat) && !maniementAvecSangle(c, it, cat)) return { motif: 'sangleIncompatible' };
  if (it && manqueDeDoublure(c.items!, it, cat)) return { motif: 'doublureManquante', objet: dataLabel(itemLabel(it, cat)) };
  const retenue = it && equipConflicts(c, it, cat).map((o) => refusDOter(o, cat)).find((r) => r !== null);
  if (retenue) return retenue;
  if (it && impossibleHorsDeSaTaille(it, c.size, cat)) return { motif: 'armureHorsDeSaTaille', qui: nomDe(c) };
  return it && estUnGanteletVerrouille(it) && ganteletsAuxMains(c, it, cat).tenus >= MAINS.length
    ? { motif: 'mainsGantelees', qui: nomDe(c) } : null;
}

/** Pourquoi la possession `p` ne peut pas porter son objet `it` : une bête qui ne tient pas son sac (`tientSonSac`) ne porte
 *  que ce qui est né avec elle, l'armure de monture et ce qui n'est ni une arme ni porté sur soi (`isWearable`) ; une pièce au
 *  mécanisme bloqué (`refusDuMecanisme`). AA 70 l.46 ; ADE3 27 l.28 ; #6267 */
export function refusDePorterDeLaPossession(p: Possession, it: ItemInstance, cat: Catalogue): RaisonDuRefus | null {
  const surUnePersonne = isWearable(it, cat) || it.kind === 'melee' || it.kind === 'distance';
  if (p.nature === 'bete' && !tientSonSac(p, cat) && surUnePersonne && !itemCapability(it, 'armureDeMonture') && it.possessionDeDepart !== p.uid) {
    return { motif: 'armureNeVaPas', qui: dataLabel(possessionLabel(p, cat)), objet: dataLabel(itemLabel(it, cat)) };
  }
  return refusDuMecanisme(it, cat);
}

/** Ouvre l'essayage de l'armure `it` par le héros `hero` : le jet sur la table de son Groupe (`tableDEssayage`).
 *  ADE3 22 l.11-19 */
function essayerLArmure(get: Get, set: Set, passe: LaissezPasser, hero: Combatant, it: ItemInstance): void {
  const cat = get().catalogue;
  const titre = t('essayage.titre', { objet: itemLabel(it, cat) });
  const etape = tableStep({
    id: idDansLaSequence(get, ESSAYAGE), kind: ESSAYAGE, label: titre, icon: 'navigation/des', actorId: hero.id,
    table: { tableId: garanti(tableDEssayage(it, cat), it.uid, 'table d’essayage') },
    stake: stakeRef('flux', 'essayage-d-armure', undefined, cat), meta: { itemUid: it.uid, passe },
  });
  if (etape) ouvrirLEtape(get, set, etape, titre);
}

/** Les tables tirées `ids`, chacune au dé et aux rangées de sa fiche, qui dit le libellé de sa rangée. */
export const tablesTirees = (ids: readonly string[], cat: Catalogue): ReadonlyMap<string, TableStepDef> => new Map(
  ids.map((tableId) => {
    const { label, entries } = findEffectTableById(tableId, cat);
    return [tableId, {
      label, die: effectTableDie(tableId, cat),
      rows: entries.map((r) => ({ ...r, id: garanti(r.id, tableId, 'id de rangée') })),
      lines: (die: number) => [garanti(findTableEntry(entries, die).label, tableId, 'libellé de rangée')],
    }];
  }),
);

/** Les tables d'essayage des Groupes d'armure (`weaponGroups.essayage`). ADE3 22 l.13-19 */
export function tablesDEssayage(cat: Catalogue): ReadonlyMap<string, TableStepDef> {
  return tablesTirees(collectionDuCatalogue('weaponGroups', cat).flatMap((g) => (g.essayage ? [g.essayage.id] : [])), cat);
}

/** Équipe (`porte`) ou déséquipe un objet de son PORTEUR (héros de `party` OU possession de `possessions`, doctrine
 *  « porteur unique » #614/#620) ; rejoué, il ne change rien — un héros recalcule aussi ses armes/armure actives
 *  (`recomputeLoadout`, réservé aux Combatant : une possession n'a pas de loadout d'arme), et essaie d'abord l'armure faite
 *  pour un autre (`essayerLArmure`) ; le refus d'une possession est celui de `refusDePorterDeLaPossession`, un homme de main s'équipe seul (`refusDEquiperLHomme`). Une arme se tient en main par `garnirLaPanoplie`. ADE3 22 l.11 ; AA 70 l.46 */
export function equiperLObjet(get: Get, set: Set, uid: string, porte: boolean): void {
  if (refuseSi(get, set, (s) => refusDInventaire(s))) return;
  const carrierId = porte ? porteurDuGroupe(get, set, uid) : porteurQuiSEnDefait(get, set, uid);
  if (!carrierId) return;
  const etat = get();
  const porteur = resolveCarrier(etat, carrierId);
  if (porteur?.nature === 'heros' && refuseSi(get, set, () => refusDEquiperLHomme(etat, porteur.hero, porteur.hero.items?.filter((i) => i.uid === uid)))) return;
  if (porte && porteur && refuseSi(get, set, () => {
    if (porteur.nature === 'heros') return refusDePorter(porteur.hero, uid, etat.catalogue);
    const { possession: p } = porteur;
    return refusDePorterDeLaPossession(p, garanti(p.items.find((i) => i.uid === uid), uid, 'objet à porter'), etat.catalogue);
  })) return;
  if (porte && porteur?.nature === 'heros') {
    const it = garanti(porteur.hero.items?.find((i) => i.uid === uid), uid, 'objet à porter');
    const passe = franchirLaPorte(get, set, porteur.hero, it.equipped ? [] : [portDe([it])], { verbe: 'equiperLObjet', args: [uid, true] });
    if (!passe) return;
    if (essaiPour(it, porteur.hero, etat.catalogue) === undefined) return essayerLArmure(get, set, passe, porteur.hero, it);
    return mettreEnUsage(get, set, passe, carrierId, uid);
  }
  basculerLUsage(get, set, carrierId, uid, porte);
}

/** Le héros `heroId`, admis (`passe`), porte l'objet `uid`, et l'acte se joue (`jouerLePort`). LDB 40 l.25-31 */
export function mettreEnUsage(get: Get, set: Set, passe: LaissezPasser, heroId: string, uid: string): void {
  const objet = (): ItemInstance | undefined => membreParId(get(), heroId)?.items?.find((i) => i.uid === uid);
  const enUsage = !!objet()?.equipped;
  basculerLUsage(get, set, heroId, uid, true);
  const porte = objet();
  if (!enUsage && porte?.equipped) accomplirLActe(get, set, heroId, (h) => jouerLePort(get, set, passe, h, [porte]));
}

/** Change les objets du porteur `carrierId` (`resolveCarrier`) par `change`, qui les reçoit en copie avec le porteur nommé et dit s'ils ont changé ;
 *  le chargement d'un héros se recalcule. */
function changerLesObjets(set: Set, carrierId: string, change: (porteur: { readonly items: readonly ItemInstance[] } & Partial<Pick<Combatant, 'loadouts'>>, acteur: Designe, cat: Catalogue) => boolean): void {
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => {
    const carrier = resolveCarrier(s, carrierId);
    if (!carrier) return {};
    const cat = catalogueDu(s);
    if (carrier.nature === 'heros') {
      return ecrireActeur(s, carrierId, (h) => {
        const clone: Combatant = structuredClone(h);
        if (!change({ items: clone.items ?? [], loadouts: clone.loadouts }, { id: clone.id, nom: nomDe(clone) }, cat)) return h;
        recomputeLoadout(clone, cat);
        return clone;
      });
    }
    return {
      possessions: s.possessions.map((p) => {
        if (p.uid !== carrierId) return p;
        const clone: Possession = structuredClone(p);
        return change(clone, { id: clone.uid, nom: possessionLabel(clone, cat) }, cat) ? clone : p;
      }),
    };
  });
}

/** Écrit le port de l'objet `uid`, ou son retrait, sur son porteur `carrierId`. */
function basculerLUsage(get: Get, set: Set, carrierId: string, uid: string, porte: boolean): void {
  let msg: EntreeDuJournal | null = null;
  changerLesObjets(set, carrierId, (porteur, acteur, cat) => {
    msg = applyEquip(porteur, uid, porte, acteur, cat);
    return true;
  });
  if (msg) get().ecrireAuJournal(msg);
}

/** Range (`containerUid` non-null) ou sort (null) un objet d'un PORTEUR d'un contenant (LDB 64). Ranger
 *  vérifie la capacité (`canStow`) et met l'objet à l'état « rangé » (ni porté ni tenu) ; sortir le remet
 *  en vrac. Renvoie le geste `ranger` ou `sortir` du porteur `acteur`, ou le refus de capacité (`refus`, que l'appelant dit par
 *  `refuserGeste`) ; `items` muté EN PLACE. */
function applyStow(
  items: readonly ItemInstance[], uid: string, containerUid: string | null, acteur: Designe, cat: Catalogue,
): { moved: true; msg: EntreeDuJournal } | { moved: false; refus: RaisonDuRefus | null } {
  const it = items.find((i) => i.uid === uid);
  if (!it) return { moved: false, refus: null };
  if (containerUid) {
    if (!canStow({ items }, it, containerUid, cat)) return { moved: false, refus: { motif: 'stowTooBig', qui: dataLabel(acteur.nom), objet: dataLabel(it.label) } };
    const bag = items.find((i) => i.uid === containerUid);
    const avant = items.map((i) => ({ ...i }));
    it.inside = containerUid; // rangé : ni porté ni tenu
    it.equipped = false;
    oterSansDoublure(avant, items, cat);
    return { moved: true, msg: entreeDeGeste(acteur, { verbe: 'ranger', objet: objetTenu(it), ...(bag ? { dans: objetTenu(bag) } : {}) }) };
  }
  it.inside = undefined; // sorti du sac (remis en vrac)
  return { moved: true, msg: entreeDeGeste(acteur, { verbe: 'sortir', objet: objetTenu(it) }) };
}

/** Pourquoi `porteurId` ne retire pas l'objet `uid` du hors du monde (`ItemInstance.horsDuMonde`), `null` s'il l'en retire : le sort qui l'y a
 *  rangé le rend seul (`parLeSort`) ; en combat, c'est l'Action de son tour (`etatDeLaBarre`, `action-libre`). VDM 51 l.246 ; ISS 11 l.25 */
export function refusDeRetirerDuHorsDuMonde(s: Jeu & Partial<CatalogueDeLaPartie>, uid: string, porteurId: string): RaisonDuRefus | null {
  const objet = actorIn(s, porteurId)?.items?.find((i) => i.uid === uid);
  if (objet?.horsDuMonde?.parLeSort) return refusHorsDuMonde(objet, catalogueDu(s));
  if (!s.battle) return null;
  const barre = etatDeLaBarre(s);
  if (barre.forme !== 'ouverte') return barre.raison;
  const { active, battle } = barre;
  if (active.id !== porteurId) return { motif: 'horsDuTour', qui: nomDe(actorIn(s, porteurId) ?? active) };
  const offre = ACTION_GATES['action-libre']({ active, battle, scene: s.scene, gameTime: s.gameTime, catalogue: catalogueDu(s), args: {} });
  return offre.ok ? null : offre.reason!;
}

/** Retire du hors du monde l'objet `uid` de `porteurId`, avec ce qu'il contient. VDM 51 l.246 ; ISS 11 l.25 */
function retirerDuHorsDuMonde(get: Get, set: Set, uid: string, porteurId: string): void {
  if (refuseSi(get, set, (s) => refusDeRetirerDuHorsDuMonde(s, uid, porteurId))) return;
  let msg: EntreeDuJournal | null = null;
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => ecrireActeur(s, porteurId, (h) => {
    const clone: Combatant = structuredClone(h);
    const it = clone.items?.find((i) => i.uid === uid);
    if (it) for (const i of objetEtContenu(clone, it)) delete i.horsDuMonde;
    reunirLesBourses(clone);
    if (it) msg = entreeDeGeste({ id: clone.id, nom: nomDe(clone) }, { verbe: 'sortir', objet: objetTenu(it) });
    recomputeLoadout(clone, catalogueDu(s));
    return clone;
  }));
  const dit = garanti<EntreeDuJournal>(msg, uid, 'objet retiré du hors du monde');
  if (get().battle) finishPlayerAction(get, set, { auteur: porteurId }, [dit], 'objet');
  else get().ecrireAuJournal(dit);
}

/** Même patron qu'`equiperLObjet` (clone + recomputeLoadout réservé au héros) — porteur héros OU possession. Sortir un objet
 *  hors du monde l'en retire (`retirerDuHorsDuMonde`). */
export function rangerLObjet(get: Get, set: Set, uid: string, containerUid: string | null): void {
  const porteurId = porteurDeLObjet(get(), uid);
  const porteur = porteurId === undefined ? undefined : actorIn(get(), porteurId);
  if (porteur && containerUid === null && porteur.items?.find((i) => i.uid === uid)?.horsDuMonde) return retirerDuHorsDuMonde(get, set, uid, porteur.id);
  if (refuseSi(get, set, (s) => refusDInventaire(s))) return;
  const carrierId = porteurQuiSEnDefait(get, set, uid);
  if (!carrierId) return;
  let r: ReturnType<typeof applyStow> | null = null;
  changerLesObjets(set, carrierId, ({ items }, acteur, cat) => (r = applyStow(items, uid, containerUid, acteur, cat)).moved);
  const issue = r as ReturnType<typeof applyStow> | null;
  if (issue?.moved) get().ecrireAuJournal(issue.msg);
  else if (issue?.refus) refuserGeste(get, set, issue.refus);
}

/** Applique une mutation de loadout à un héros (clone + recompute), même pattern qu'equiperLObjet. */
export function mutLoadout(set: Set, heroId: string, fn: (c: Combatant, cat: Catalogue) => void): void {
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => ecrireActeur(s, heroId, (h) => {
    const clone: Combatant = structuredClone(h);
    const cat = catalogueDu(s);
    fn(clone, cat);
    recomputeLoadout(clone, cat);
    return clone;
  }));
}

/** Applique `fn` au loadout du héros, sauf refus d'inventaire (`refusDInventaire`) ou d'un porteur sans place de héros
 *  (`placeDuHeros` : une bête, dont chaque arme a son set), qui se DIT. */
function gesteDeSet(get: Get, set: Set, heroId: string, fn: (c: Combatant, cat: Catalogue) => void): void {
  if (refuseSi(get, set, (s) => refusDInventaire(s) ?? (placeDuHeros(s, heroId) ? null : { motif: 'horsDesPlaces' }))) return;
  mutLoadout(set, heroId, fn);
}

export function creerLaPanoplie(get: Get, set: Set, heroId: string): void {
  gesteDeSet(get, set, heroId, (c) => loadoutCreate(c));
}
/** Le set `id` de `hero`, qu'il peut changer maintenant, ou ce qui le refuse : en combat (`refusDInventaire`), introuvable, ou
 *  celui d'une arme invoquée, que son sort gère. */
function panoplieAChanger(s: Pick<Jeu, 'battle'>, hero: Combatant, id: string): { lo: WeaponLoadout } | { refus: RaisonDuRefus } {
  const verrou = refusDInventaire(s);
  if (verrou) return { refus: verrou };
  const lo = hero.loadouts?.find((l) => l.id === id);
  if (!lo) return { refus: { motif: 'loadoutNotFound' } };
  return hero.items?.find((it) => it.uid === lo.main)?.conjured ? { refus: { motif: 'loadoutConjured' } } : { lo };
}

/** Refus de supprimer le set `id` de `hero` : la raison affichée, ou `null`. Combat (`refusDInventaire`), set
 *  introuvable, set d'une arme invoquée (le sort le gère), dernier set (le héros en garde toujours un), celui de qui s'équipe seul (`refusDEquiperLHomme`).
 *  Verdict UNIQUE de `supprimerLaPanoplie` et du bouton Supprimer d'`EquipmentPanel`. */
export function refusDeSupprimerSet(s: Pick<Jeu, 'battle'> & EtatDesRangs, hero: Combatant, id: string): RaisonDuRefus | null {
  const touche = panoplieAChanger(s, hero, id);
  if ('refus' in touche) return touche.refus;
  const suivant = hero.loadouts?.find((l) => l.id !== id);
  if (!suivant) return { motif: 'loadoutLast' };
  return hero.activeLoadoutId === id && !setCompatibleAvecSangle(hero, suivant, catalogueDu(s)) ? { motif: 'sangleIncompatible' } : refusDEquiperLHomme(s, hero);
}

export function supprimerLaPanoplie(get: Get, set: Set, heroId: string, id: string): void {
  const hero = placeDuHeros(get(), heroId) && membreParId(get(), heroId);
  const refus: RaisonDuRefus | null = hero ? refusDeSupprimerSet(get(), hero, id) : { motif: 'horsDesPlaces' };
  if (refus || !hero) return void refuserGeste(get, set, refus ?? { motif: 'horsDesPlaces' });
  prendreEnMain(get, set, hero, (c) => loadoutDelete(c, id), { verbe: 'supprimerLaPanoplie', args: [heroId, id] });
}
/** Refus de tenir `uid` (ou de vider l'emplacement, `null`) dans la main `slot` du set `loadoutId` : la
 *  raison affichée, ou `null`. Verdict UNIQUE du geste `garnirLaPanoplie` et des deux écrans d'armes
 *  (`EquipmentPanel`, `HandPicker`). `hero` = la copie que l'appelant lit (`membreParId`). LDB 14 l.136 */
export function refusEmplacementDeMain(
  s: Pick<Jeu, 'battle'> & Partial<CatalogueDeLaPartie>, hero: Combatant, loadoutId: string, slot: Main, uid: string | null,
): RaisonDuRefus | null {
  const touche = panoplieAChanger(s, hero, loadoutId);
  if ('refus' in touche) return touche.refus;
  const { lo } = touche;
  const cat = catalogueDu(s);
  if (slot === 'secondaire' && setADeuxMains(hero, lo, cat)) return { motif: 'offHandTwoHanded' };
  if (uid == null) return null;
  const it = (hero.items ?? []).find((i) => i.uid === uid);
  if (!it) return { motif: 'loadoutItemNotFound' };
  const interdite = refusDeProtection(hero, it, cat);
  if (interdite) return interdite;
  if (it.equipped && isWearable(it, cat)) return { motif: 'loadoutWorn' };
  const cases = casesDeMain(hero, cat);
  if ((!cases.main || partieDuBrasInutilisable(hero, 'main') || partieDuBrasInutilisable(hero, 'secondaire'))
    && (!cases[slot] || mainsDuPorteur(hero, it, true, cat) === 2)) return { motif: 'mainInutilisable' };
  const sangle = bouclierSangle(hero, cat);
  if (slot === 'secondaire' && !isOffHandEligible(it, cat, sangle)) return { motif: 'offHandIneligible' };
  if (sangle && !setCompatibleAvecSangle(hero, lo, cat, { main: slot, objet: it })) return { motif: 'sangleIncompatible' };
  const autre = (hero.items ?? []).find((i) => i.uid !== uid && i.uid === lo[slot === 'main' ? 'secondaire' : 'main']);
  const gantelees = ganteletsAuxMains(hero, it, cat).portes.length + (autre && estUnGanteletVerrouille(autre) ? 1 : 0);
  return estUnGanteletVerrouille(it) && gantelees >= MAINS.length ? { motif: 'mainsGantelees', qui: nomDe(hero) } : null;
}

/** Met l'objet `uid` dans la main `slot` de la panoplie `id` du héros `heroId`, ou l'en ôte (`null`) ; refusé par `refusEmplacementDeMain`, et
 *  à un homme de main, qui s'équipe seul (`refusDEquiperLHomme`). */
export function garnirLaPanoplie(get: Get, set: Set, heroId: string, id: string, slot: Main, uid: string | null): void {
  const hero = placeDuHeros(get(), heroId) && membreParId(get(), heroId);
  const refus: RaisonDuRefus | null = hero ? refusEmplacementDeMain(get(), hero, id, slot, uid) ?? refusDEquiperLHomme(get(), hero) : { motif: 'horsDesPlaces' };
  if (refus || !hero) return void refuserGeste(get, set, refus ?? { motif: 'horsDesPlaces' });
  prendreEnMain(get, set, hero, (c, cat) => loadoutSetSlot(c, id, slot, uid, cat), { verbe: 'garnirLaPanoplie', args: [heroId, id, slot, uid] });
}

/** Applique `fn` aux panoplies de `hero`, et joue l'acte (`jouerLePort`) des armes qu'elle lui met en main, une fois la
 *  porte franchie sur elles ; `geste` le rejoue. LDB 40 l.25-31 */
function prendreEnMain(get: Get, set: Set, hero: Combatant, fn: (c: Combatant, cat: Catalogue) => void, geste: GesteRetenu): void {
  const apres = structuredClone(hero);
  fn(apres, get().catalogue);
  const prises = objetsPrisEnMain(apres, apres.activeLoadoutId, new Set(hero.weapons.map((w) => w.uid)));
  const passe = franchirLaPorte(get, set, hero, prises.length ? [portDe(prises)] : [], geste);
  if (!passe) return;
  mutLoadout(set, hero.id, fn);
  if (prises.length) accomplirLActe(get, set, hero.id, (h) => jouerLePort(get, set, passe, h, prises));
}

/** Donne un objet de son PORTEUR (héros ou possession) à un autre — #620 généralise le don héros→héros
 *  aux 4 combinaisons (héros↔héros, héros↔possession, possession↔possession). `recomputeLoadout`
 *  reste réservé aux Combatant (armes actives) — une possession n'a pas de loadout. En combat, rien ne
 *  change de mains (`refusDInventaire`) : un don à sa mule contournerait le verrou d'`equiperLObjet`. `unites` : d'un paquet, ce
 *  qui en part (`mettreAPart`). */
export function transmettreLObjet(get: Get, set: Set, uid: string, toCarrierId: string, unites?: number): void {
  if (refuseSi(get, set, (s) => refusDInventaire(s))) return;
  const fromCarrierId = porteurQuiSEnDefait(get, set, uid);
  if (!fromCarrierId) return;
  const state = get();
  const cat = state.catalogue;
  const from = resolveCarrier(state, fromCarrierId)!;
  const to = resolveCarrier(state, toCarrierId);
  const fromItems = from.nature === 'heros' ? (from.hero.items ?? []) : from.possession.items;
  const item = fromItems.find((i) => i.uid === uid)!;
  if (!to) return void refuserGeste(get, set, { motif: 'giveNotFound' });
  const objet = dataLabel(item.label);
  if (from.nature === 'heros' && estIncessible(from.hero, item, cat)) return void refuserGeste(get, set, { motif: 'objetIncessible', objet });
  const lot = lotDeLObjet(fromItems, uid);
  const homme = (from.nature === 'heros' ? refusDePrendreALHomme(state, from.hero, lot) : null) ?? (to.nature === 'heros' ? refusDEquiperLHomme(state, to.hero, lot) : null);
  if (homme) return void refuserGeste(get, set, homme);
  if (fromCarrierId === toCarrierId) return void refuserGeste(get, set, { motif: 'giveSelf', porteur: nomDuPorteur(from, cat), objet });
  if (!carriersColocated(porteurLocalise(state, from), porteurLocalise(state, to))) {
    return void refuserGeste(get, set, { motif: 'giveNotColocated', porteur: nomDuPorteur(from, cat), destinataire: nomDuPorteur(to, cat), objet });
  }
  const part = mettreAPart(get, set, fromCarrierId, uid, unites);
  const { patch, faits } = patchDuTransfert(get(), [{ de: fromCarrierId, vers: toCarrierId, lot: lotDeLObjet(objetsDuPorteur(resolveCarrier(get(), fromCarrierId)!), part) }], cat, { libelle: t('pf.don') });
  set(patch);
  const rangement = !faits.some((e) => e.sorte === 'fait' && e.fait.genre === 'possession');
  const don = entreeDeGeste({ id: fromCarrierId, nom: nomDuPorteur(from, cat) }, { verbe: 'transmettre', objet: objetTenu(item), a: { id: toCarrierId, nom: nomDuPorteur(to, cat) } });
  get().ecrireAuJournal(rangement ? [don, ...faits] : faits);
  const [mort, pilleur] = [fromCarrierId, toCarrierId].map((id) => membreParId(get(), id));
  const maudit = mort && pilleur ? jouerLaDepouille(get, set, mort, pilleur) : [];
  if (maudit.length) get().ecrireAuJournal(maudit);
}

/** #2967 */
export function poserLApparence(get: Get, set: Set, uid: string, apparence: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const etat = get();
  const cat = catalogueDu(etat);
  const resolveTrapping = objetDuNarratif(etat.campaignNarratif, cat);
  const it = membreParId(etat, heroId)!.items!.find((i) => i.uid === uid)!;
  if (!it.trappingId) return void refuserGeste(get, set, { motif: 'apparenceSansCatalogue', objet: dataLabel(it.label) });
  const proposition = { ...it };
  const choixAdmis = choisirApparenceDObjet(proposition, apparence, resolveTrapping, cat);
  const formeActuelle = it.shape?.id;
  const formeProposee = proposition.shape?.id;
  const changementDeFormeFixee = formeActuelle !== formeProposee && (
    entreeDe('apparences', formeActuelle, cat)?.formeFixeeALaNaissance ||
    entreeDe('apparences', formeProposee, cat)?.formeFixeeALaNaissance
  );
  if (!choixAdmis || changementDeFormeFixee) {
    return void refuserGeste(get, set, { motif: 'apparenceNonAdmise', objet: dataLabel(it.label) });
  }
  mutLoadout(set, heroId, (c) => {
    choisirApparenceDObjet(c.items!.find((i) => i.uid === uid)!, apparence, resolveTrapping, cat);
  });
}

/** Range l'arme `uid` hors des mains à l'emplacement `emplacement` (`emplacementsDeLArme`) ; celui de son trapping retire le
 *  choix. MyEdO/game#3441 */
export function poserLeRangement(get: Get, set: Set, uid: string, emplacement: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const cat = catalogueDu(get());
  const it = membreParId(get(), heroId)!.items!.find((i) => i.uid === uid)!;
  if (!emplacementsDeLArme(it, cat).includes(emplacement)) return void refuserGeste(get, set, { motif: 'rangementNonAdmis', objet: dataLabel(it.label) });
  mutLoadout(set, heroId, (c) => {
    const objet = c.items!.find((i) => i.uid === uid)!;
    delete objet.rangement;
    if (rangementDeLObjet(objet, cat) !== emplacement) objet.rangement = emplacement;
  });
}

/** `c` reçoit-il en propre les récompenses de la séance : vivant, et pas Homme de main. LDB 75 l.11 ; CRB 101 l.17 */
export const recoitEnPropre = (c: Combatant): boolean => !c.dead && c.patron === undefined;

/** Ce que chaque porteur gagne quand les héros `ids` reçoivent `montant` PX, par porteur crédité : chaque héros `ids` vivant
 *  et sans patron, `montant` lu sur lui (arrondi) ; chacun de ses Hommes de main vivants, et chacune de ses bêtes nées en
 *  Personnage (`estNeeEnPersonnage`), vivantes et avec lui, la moitié arrondie à l'inférieur de chaque gain ; sous `ReglageDuTour.progression`, qui
 *  n'a pas de carrière ne gagne rien. LDB 75 l.11 ; CRB 101 l.17 ; MyEdO/game#5215 */
function gainsDePx(s: Jeu, ids: readonly string[], montant: (patron: Combatant) => number): Map<string, { porteur: Combatant; n: number }> {
  const gains = new Map<string, { porteur: Combatant; n: number }>();
  const apprend = (h: Combatant): boolean => s.reglageDuTour?.progression === undefined || h.career !== undefined;
  for (const id of ids) {
    const patron = membreParId(s, id);
    if (!patron || !recoitEnPropre(patron)) continue;
    const n = apprend(patron) ? Math.round(montant(patron)) : 0;
    if (n === 0) continue;
    gains.set(patron.id, { porteur: patron, n });
    const part = n > 0 ? Math.floor(n / 2) : 0;
    if (part === 0) continue;
    for (const lie of hommesDeMainDe(s, patron.id)) {
      const homme = membreParId(s, lie.id);
      if (homme && !homme.dead && apprend(homme)) gains.set(homme.id, { porteur: homme, n: part });
    }
    for (const p of s.possessions) {
      if (p.nature !== 'bete' || p.ownerId !== patron.id || p.destroyed || p.location.kind !== 'avec-son-proprietaire' || !estNeeEnPersonnage(p)) continue;
      const bete = laBeteEnJeu(s, p);
      if (!bete.dead) gains.set(bete.id, { porteur: bete, n: part });
    }
  }
  return gains;
}

/** SEUL crédit de PX : chaque gain de `gainsDePx`, compté parmi les PX gagnés (`Combatant.xpGagnes`), un fait `px` par
 *  porteur crédité, sous `source`. */
export function crediterLesPx(get: Get, set: Set, ids: readonly string[], montant: (patron: Combatant) => number, source?: SourceDuFait): EntreeDuJournal[] {
  const gains = gainsDePx(get(), ids, montant);
  if (!gains.size) return [];
  set((etat) => ecrireLePorteur(etat, [...gains.keys()], (c) => {
    const { n } = gains.get(c.id)!;
    return { ...c, xp: (c.xp ?? 0) + n, xpGagnes: (c.xpGagnes ?? 0) + Math.max(0, n) };
  }));
  return [...gains.values()].map(({ porteur, n }) => entreeDeFait(porteur, faitDePx(porteur, n), source));
}

/** SEULE couture de dépense de PX : le refus (`refusDepensePx`) tombe ici, sinon `depense` s'écrit sur chaque porteur `qui`
 *  (un id, ou une liste) par `ecrireLePorteur`, en une fois, et le journal dit l'écart de PX qu'elle a écrit sur chacun,
 *  sous `source`, s'il n'est pas nul. Rend `false` au refus. */
export function depenserPx(get: Get, set: Set, qui: string | readonly string[], depense: (h: Combatant) => Combatant, source: SourceDuFait | undefined): boolean {
  const refus = refusDepensePx(get());
  if (refus) return !refuserGeste(get, set, refus);
  const ids = typeof qui === 'string' ? [qui] : qui;
  const avant = ids.map((id) => porteurParId(get(), id)?.xp ?? 0);
  set((s) => ecrireLePorteur(s, ids, depense));
  ids.forEach((id, i) => {
    const apres = porteurParId(get(), id);
    const ecart = (apres?.xp ?? 0) - avant[i];
    if (apres && ecart !== 0) get().ecrireAuJournal(entreeDeFait(apres, faitDePx(apres, ecart), source));
  });
  return true;
}

/** Le propriétaire de la bête `possessionUid`, vivante et née en Personnage, lui donne `montant` de ses PX : de 1 à tous
 *  ceux qu'il a. ADE3 68 l.12 ; VDM 82 l.108 */
export function donnerDesPx(get: Get, set: Set, possessionUid: string, montant: number): void {
  const s = get();
  const p = s.possessions.find((x) => x.uid === possessionUid);
  const bete = p?.nature === 'bete' && !p.destroyed && estNeeEnPersonnage(p) ? laBeteEnJeu(s, p) : undefined;
  const maitre = p && placeDuHeros(s, p.ownerId)?.heros;
  if (!bete || bete.dead || !maitre) return void refuserGeste(get, set, { motif: 'offreAbsente', action: null });
  const max = maitre.xp ?? 0;
  const refus = refusDePx(maitre, 1) ?? (Number.isInteger(montant) && montant >= 1 && montant <= max ? null : { motif: 'montantAChoisir', min: 1, max } as const);
  if (refus) return void refuserGeste(get, set, refus);
  depenserPx(get, set, [maitre.id, possessionUid], (c) => ({ ...c, xp: (c.xp ?? 0) + (c.id === possessionUid ? montant : -montant) }), undefined);
}

type VerbeDAchatDeProgression = 'acheterLaCaracteristique' | 'acheterLaCompetence' | 'acheterLeTalent' | 'quitterLeTalent' | 'acheterLeTrait' | 'acheterLeSort' | 'apprendreLeProdige' | 'entrainerLaMainSecondaire' | 'changerDeCarriere' | 'changerDeCarriereParActivite';

export type GesteDAchatDeProgression<V extends VerbeDAchatDeProgression = VerbeDAchatDeProgression> = {
  [K in V]: { verbe: K; args: Parameters<ActionsDuNoyau[K]> };
}[V];

/** Un achat résolu : le héros changé, son coût, le fait de ce qu'il acquiert ou le Trait qu'il apprend (`apprendreLeTrait`),
 *  la Corruption qu'il rapporte, la Colère des dieux qu'il attire et la mutation que risque le Niveau neuf qu'il atteint (`niveauNeuf`) ; ou son refus.
 *  EDOC 095 l.13 ; ADE3 71 l.5 */
type ResolutionDAchat = ({ heros: Combatant; cout: number } & (
  | { acquis: FaitDAcquis; trait?: never; corruption?: number; colere?: true; mutation?: { carriere: string; niveau: number; risque: MutationDEntreeDeNiveau } }
  | { trait: string; acquis?: never; corruption?: never; colere?: never; mutation?: never }
)) | { refus: RaisonDuRefus };

/** La remise de PX d'un achat, appliquée au seul sort (ACE 93 l.55). */
type OptionsDAchat = { discountXp?: number };

function resoudreAchatDeProgression(s: EtatDAvancement, heros: Combatant, geste: GesteDAchatDeProgression, opts: OptionsDAchat = {}): ResolutionDAchat {
  const refus = refusDepensePx(s);
  if (refus) return { refus };
  switch (geste.verbe) {
    case 'acheterLaCaracteristique': return resoudreAchatDeCaracteristique(s, heros, geste.args[1]);
    case 'acheterLaCompetence': return resoudreAchatDeCompetence(s, heros, geste.args[1]);
    case 'acheterLeTalent': return resoudreAchatDeTalent(heros, geste.args[1], s.party, catalogueDu(s));
    case 'quitterLeTalent': return resoudreAbandonDeTalent(heros, geste.args[1], catalogueDu(s));
    case 'entrainerLaMainSecondaire': {
      const offre = entrainementDeLaMain(heros, catalogueDu(s));
      if (!offre) return { refus: { motif: 'mainSansEntrainement', qui: nomDe(heros) } };
      if (offre.refus) return { refus: offre.refus };
      const { perte, cout, rang } = offre;
      const apres = { ...heros };
      acheterLaReeducation(apres, perte, rang, cout);
      return { heros: apres, cout, acquis: faitDAcquis(apres, { quoi: 'main' }, false) };
    }
    case 'acheterLeTrait': {
      const trait = geste.args[1];
      const offre = offresDeTrait(s, heros).find((o) => o.trait === trait);
      if (!offre) return { refus: { motif: 'offreAbsente', action: dataLabel(refLabel('traits', { id: trait }, undefined, catalogueDu(s))) } };
      if (offre.refus) return { refus: offre.refus };
      return { heros: { ...heros, xp: (heros.xp ?? 0) - offre.cost, traits: [...(heros.traits ?? []), { id: trait }] }, cout: offre.cost, trait };
    }
    case 'acheterLeSort': return resoudreAchatDuSort(s, heros, geste.args[1], opts);
    case 'apprendreLeProdige': {
      const apres = { ...heros };
      const prodige = geste.args[1];
      if (!apprendreLeProdige(apres, prodige, catalogueDu(s))) return { refus: { motif: 'offreAbsente', action: dataLabel(refLabel('petitsProdiges', { id: prodige }, undefined, catalogueDu(s))) } };
      return { heros: apres, cout: 0, acquis: faitDAcquis(apres, { quoi: 'prodige', prodige: { id: prodige } }, false) };
    }
    case 'changerDeCarriere': return resoudreChangementDeCarriere(s, heros, geste.args[1], geste.args[2], geste.args[3]);
    case 'changerDeCarriereParActivite': return resoudreChangementDeCarriere(s, heros, geste.args[1], geste.args[2], undefined, true);
  }
}

/** Joue les achats de ce héros dans l’ordre, changements de carrière compris, avec ses PX et les refus de l’état fourni ;
 *  la Corruption d'un achat s'ajoute au héros, et l'achat qui lui ferait franchir son seuil (`corruptionThresholdExceeded`)
 *  se refuse, son Test n'étant pas simulé. LDB 19 l.70 */
export function simulerAchatsDeProgression(
  s: EtatDAvancement, heros: Combatant, gestes: readonly GesteDAchatDeProgression[],
): { heros: Combatant; couts: number[]; refus: RaisonDuRefus | null } {
  const cat = catalogueDu(s);
  let courant = heros;
  const couts: number[] = [];
  for (const geste of gestes) {
    if (geste.args[0] !== heros.id) throw new Error('Le geste d’avancement désigne un autre héros.');
    const achat = resoudreAchatDeProgression(s, courant, geste);
    if ('refus' in achat) return { heros: courant, couts, refus: achat.refus };
    const corruption = achat.corruption && recoitLaCorruption(achat.heros, cat) ? achat.corruption : 0;
    const apres = corruption ? { ...achat.heros, corruption: (achat.heros.corruption ?? 0) + corruption } : achat.heros;
    if (corruption && corruptionThresholdExceeded(apres, cat)) return { heros: courant, couts, refus: { motif: 'seuilDeCorruption', qui: nomDe(courant) } };
    courant = apres;
    poserLesBlessures(courant, blessuresReconciliees(courant, cat));
    couts.push(achat.cout);
  }
  return { heros: courant, couts, refus: null };
}

/** Joue l'achat `geste`, sous la remise `opts`, sa dépense dite sous ce qu'il achète ; seule couture qui applique la Corruption d'un achat (`gainCorruption`)
 *  et ouvre le dé de la mutation de son Niveau neuf (`ouvrirLaMutationDEntreeDeNiveau`). Rend `true` quand il est fait. */
export function jouerAchatDeProgression(get: Get, set: Set, geste: GesteDAchatDeProgression, opts: OptionsDAchat = {}): boolean {
  let fait: Extract<ResolutionDAchat, { heros: Combatant }> | null = null;
  let refus: RaisonDuRefus | null = null;
  const cat = catalogueDu(get());
  const source = ((): SourceDuFait => {
    switch (geste.verbe) {
      case 'acheterLaCaracteristique': return { libelle: t(`char.${geste.args[1]}`) };
      case 'acheterLaCompetence': return { libelle: refLabel('skills', geste.args[1], undefined, cat) };
      case 'acheterLeTalent':
      case 'quitterLeTalent': return { entite: { kind: 'talent', id: geste.args[1].id }, libelle: refLabel('talents', geste.args[1], undefined, cat) };
      case 'acheterLeTrait': return { entite: { kind: 'trait', id: geste.args[1] } };
      case 'acheterLeSort': return { entite: { kind: 'sort', id: geste.args[1] } };
      case 'apprendreLeProdige': return { entite: { kind: 'petitProdige', id: geste.args[1] } };
      case 'entrainerLaMainSecondaire': return { libelle: t('ecran.acquis.main') };
      case 'changerDeCarriere':
      case 'changerDeCarriereParActivite': return { libelle: careerLabelFor({ career: geste.args[1], appearance: porteurParId(get(), geste.args[0])?.appearance }, cat) };
    }
  })();
  if (!depenserPx(get, set, geste.args[0], (heros) => {
    const achat = resoudreAchatDeProgression(get(), heros, geste, opts);
    if ('refus' in achat) {
      refus = achat.refus;
      return heros;
    }
    fait = achat;
    return achat.heros;
  }, source)) return false;
  if (refus !== null) return !refuserGeste(get, set, refus);
  if (fait === null) return false;
  const { acquis, trait, corruption, colere, mutation } = fait as Extract<ResolutionDAchat, { heros: Combatant }>;
  const hero = garanti(porteurParId(get(), geste.args[0]), geste.args[0], 'porteur de l’achat');
  if (trait !== undefined) {
    get().apprendreLeTrait(hero.id, trait);
    get().ecrireAuJournal(entreeDeDonnee({ category: 'traits', id: trait }, { nature: 'disciplineApprise', animal: nomDe(hero) }));
  } else get().ecrireAuJournal(entreeDeFait(hero, acquis));
  if (corruption) {
    for (const l of gainCorruption(get, set, hero, corruption)) get().ecrireAuJournal(l);
    set(touchActors(get()));
  }
  if (colere) for (const l of applyMiscast(get, set, hero, 'colere', { horsDuTest: true })) get().ecrireAuJournal(l);
  if (mutation) ouvrirLaMutationDEntreeDeNiveau(get, set, hero, mutation.carriere, mutation.niveau, mutation.risque);
  return true;
}

export function acheterLaCaracteristique(get: Get, set: Set, heroId: string, char: CharKey): void {
  const geste: GesteDAchatDeProgression = { verbe: 'acheterLaCaracteristique', args: [heroId, char] };
  const heros = membreParId(get(), heroId);
  if (heros && simulerAchatsDeProgression(get(), heros, [geste]).refus === null && !franchirLaPorte(get, set, heros, [{ trigger: 'onAugmentation', caracteristique: char }], geste)) return;
  if (!jouerAchatDeProgression(get, set, geste)) return;
  accomplirLActe(get, set, heroId, (h) => jouerLAugmentation(get, set, h, char));
}

function resoudreAchatDeCaracteristique(s: EtatDAvancement, heros: Combatant, char: CharKey): ResolutionDAchat {
  const cat = catalogueDu(s);
  const inC = inCareerChar(contexteDeCarriere(heros, heros.career ?? '', heros.careerLevel ?? 1, cat).careerChars, char);
  const cible = { kind: 'caracteristique', char } as const;
  const refus = refusDAugmentation(s, heros, cible, inC);
  if (refus) return { refus };
  const clone = { ...heros };
  const r = engineBuyCharAdvance(clone, char, inC, cat);
  if (!r.ok) return { refus: { motif: 'progressionRefusee', qui: nomDe(clone), quoi: cible, raison: r.reason } };
  return { heros: clone, cout: r.cost, acquis: faitDAcquis(clone, { quoi: 'caracteristique', caracteristique: { id: char } }, !inC) };
}

export function acheterLaCompetence(get: Get, set: Set, heroId: string, skill: RefDesignee): void {
  jouerAchatDeProgression(get, set, { verbe: 'acheterLaCompetence', args: [heroId, skill] });
}

/** LDB 09 l.40, l.44 ; LDB 10 l.70, l.741, l.887 ; CRB 021 l.566, l.744 */
function resoudreAchatDeCompetence(s: EtatDAvancement, heros: Combatant, skill: RefDesignee): ResolutionDAchat {
  const cat = catalogueDu(s);
  const { id: skillId, spec } = skill;
  const ctx = contexteDeCarriere(heros, heros.career ?? '', heros.careerLevel ?? 1, cat, maitreDuPorteur(s, heros.id));
  const known = heros.skills.some((sk) => sk.id === skillId && memeSpecialisation(sk.spec, spec));
  const { statut: status, remise: discount } = competenceEnCarriere(heros, ctx.skillSlots, ctx.designations, skillId, spec, cat, savoirsDuHeros(s, heros.id));
  const inC = status != null;
  if (!known && !inC && !competencesDuTalent(heros, cat).some((r) => r.id === skillId && memeSpecialisation(r.spec, spec))) return { refus: { motif: 'skillNotAcquirable', qui: nomDe(heros), competence: skill } };
  const cible = { kind: 'competence', competence: skill } as const;
  const refus = refusDAugmentation(s, heros, cible, inC, discount);
  if (refus) return { refus };
  const clone = { ...heros, skills: known ? heros.skills : [...heros.skills, { id: skillId, spec, characteristic: skillCharacteristicById(skillId, cat, heros.species), advances: 0 }] };
  const r = engineBuySkillAdvance(clone, skill, inC, discount, cat);
  if (!r.ok) return { refus: { motif: 'progressionRefusee', qui: nomDe(clone), quoi: cible, raison: r.reason } };
  if (status === 'free') {
    const slots = [...ctx.skillSlots, ...ctx.talentSlots];
    const slot = freeSlotFor(ctx.skillSlots, ctx.designations, skillId, spec, slots, cat);
    if (slot) designateSlot(clone, ctx.career, slot, skillId, spec, slots, cat);
  }
  if (status === 'ajout') retenirLAjout(clone, ctx.career, skill, cat);
  return { heros: clone, cout: r.cost, acquis: faitDAcquis(clone, { quoi: 'competence', competence: skill }, !inC) };
}

function herosAvecDesignation(
  heros: Combatant, carriere: string, slot: CareerSlot, option: RefDesignee, emplacements: CareerSlot[], cat: Catalogue,
): { heros: Combatant } | { refus: RaisonDuRefus } {
  const clone = { ...heros };
  const verdict = designateSlot(clone, carriere, slot, option.id, option.spec, emplacements, cat);
  return verdict.ok ? { heros: clone } : { refus: verdict.reason };
}

export function designationDeCompetence(heros: Combatant, niveau: number, option: RefDesignee, cat: Catalogue = catalogueDuProcessus()): { heros: Combatant } | { refus: RaisonDuRefus } {
  const carriere = heros.career ?? '';
  const emplacements = skillSlots(niveauxDeCompetence(heros, carriere, cat), niveau, cat);
  const slot = emplacements.find((s) => s.niveau === niveau && s.needsChoice && slotCovers(s, option.id, option.spec, cat));
  if (!slot) return { refus: { motif: 'unknownSlot', qui: nomDe(heros) } };
  return herosAvecDesignation(heros, carriere, slot, option, emplacements, cat);
}

/** LDB 09 l.34-44 ; CRB 045 l.25 */
export function designerLeCreneau(get: Get, set: Set, heroId: string, slotKey: string, option: RefDesignee): void {
  let msg: EntreeDuJournal | null = null;
  let refus: RaisonDuRefus | null = null;
  const cat = get().catalogue;
  set((s) => ecrireLePorteur(s, heroId, (h) => {
    const ctx = contexteDeCarriere(h, h.career ?? '', h.careerLevel ?? 1, cat, maitreDuPorteur(s, h.id));
    const all = [...ctx.skillSlots, ...ctx.talentSlots];
    const slot = all.find((sl) => sl.key === slotKey);
    if (!slot) {
      refus = { motif: 'unknownSlot', qui: nomDe(h) };
      return h;
    }
    const verdict = herosAvecDesignation(h, ctx.career, slot, option, all, cat);
    if ('refus' in verdict) {
      refus = { motif: 'designateRefused', qui: nomDe(h), raison: verdict.refus };
      return h;
    }
    msg = entreeDeFait(h, { genre: 'designation', cible: h.id, camp: campOf(h), valeur: 0, designe: slot.kind === 'skill' ? { quoi: 'creneau', competence: option } : { quoi: 'creneau', talent: option } });
    return verdict.heros;
  }));
  if (msg) get().ecrireAuJournal(msg);
  if (refus) refuserGeste(get, set, refus);
}

export function acheterLeTalent(get: Get, set: Set, heroId: string, talent: RefDesignee): void {
  jouerAchatDeProgression(get, set, { verbe: 'acheterLeTalent', args: [heroId, talent] });
}

export function acheterLeTrait(get: Get, set: Set, acheteurId: string, trait: Id<'trait'>): void {
  jouerAchatDeProgression(get, set, { verbe: 'acheterLeTrait', args: [acheteurId, trait] });
}

/** L'offre d'un Trait de carrière : son achat (`geste`, `acheterLeTrait`) et son refus, celui que rend le verbe. */
export interface OffreDeTrait extends GesteFermable {
  geste: GesteDAchatDeProgression<'acheterLeTrait'>;
  trait: Id<'trait'>;
  /** Libellé D'AFFICHAGE seulement. */
  label: string;
  /** Le Niveau de carrière qui l'ouvre. */
  niveau: number;
  cost: number;
  owned: boolean;
  /** Seul son texte s'achète (`sansEffetEnJeu`). */
  sansEffetEnJeu: boolean;
}

/** Les Traits qu'ouvrent les Niveaux atteints de la carrière de `c`, ceux d'une autre espèce exclus : ce qu'offrent la vue
 *  d'avancement et le verbe `acheterLeTrait`. ADE3 71 l.5, l.15 ; ADE3 72 */
export function offresDeTrait(s: EtatDeLaDepense, c: Combatant): OffreDeTrait[] {
  const cat = catalogueDu(s);
  return levelsForCareer(c.career ?? '', cat).filter((l) => l.niveau <= (c.careerLevel ?? 1)).flatMap(({ niveau, traits = [] }) => traits.flatMap((trait) => {
    const entree = garanti(entreeDe('traits', trait, cat), trait, 'Trait de carrière');
    if (entree.species && !entree.species.some((e) => e === c.species)) return [];
    const owned = (c.traits ?? []).some((x) => x.id === trait);
    return [{
      geste: { verbe: 'acheterLeTrait', args: [c.id, trait] }, trait, label: refLabel('traits', { id: trait }, undefined, cat), niveau, cost: pxDUnTrait(cat), owned,
      sansEffetEnJeu: sansEffetEnJeu(trait, cat),
      refus: refusDepensePx(s) ?? (owned ? { motif: 'rituelBeteDejaLiee', animal: nomDe(c), trait: { id: trait } } : refusDePx(c, pxDUnTrait(cat))),
    }];
  }));
}

/** CRB 021 l.35, l.81, l.171, l.350, l.470, l.746 */
function resoudreAbandonDeTalent(heros: Combatant, talent: RefDesignee, cat: Catalogue): ResolutionDAchat {
  const offre = talentsAQuitter(heros, cat).find((o) => o.talent.id === talent.id && memeSpecialisation(o.talent.spec, talent.spec));
  if (!offre) return { refus: { motif: 'talentManquant', qui: nomDe(heros), talent } };
  if (offre.refus) return { refus: offre.refus };
  const apres = structuredClone(heros);
  quitterUnePrise(apres, talent.id, talent.spec, offre.cout);
  const perdus = sortsPerdusAvec(heros, apres, { talentId: talent.id, spec: talent.spec }, cat);
  for (const id of perdus) {
    const sp = entreeDe('spells', id, cat);
    oublierLeSort(apres, id, sp && eligibleTalent(apres, sp, cat) ? talent.spec : undefined); // HEPG 35 l.27
  }
  return {
    heros: apres, cout: offre.cout, acquis: faitDAcquis(apres, { quoi: 'talentQuitte', talent, ...(perdus.length ? { sortsPerdus: perdus.length } : {}) }, false),
    ...(offre.colere ? { colere: true } : {}),
  };
}

/** LDB 07 l.93, l.103, l.105 ; LDB 10 l.711 ; CRB 045 l.58-62 */
function resoudreAchatDeTalent(heros: Combatant, talent: RefDesignee, groupe: readonly Combatant[], cat: Catalogue): ResolutionDAchat {
  const { id: talentId, spec } = talent;
  const ctx = contexteDeCarriere(heros, heros.career ?? '', heros.careerLevel ?? 1, cat);
  const slots = [...ctx.skillSlots, ...ctx.talentSlots];
  const status = talentEnCarriere(heros, ctx.talentSlots, ctx.designations, talentId, spec, slots, cat);
  if (!status && prixDuTalentOuvert(heros, talent, cat) === undefined) return { refus: { motif: 'talentOutOfCareer', qui: nomDe(heros), talent } };
  const refus = refusDAcquerirLeTalent(heros, talentId, spec, cat, groupe) ?? refusDePx(heros, coutDuTalent(heros, talentId, spec, cat));
  if (refus) return { refus };
  const clone = structuredClone(heros);
  const maximaAvant = maximaDesReserves(clone, cat);
  const r = engineBuyTalent(clone, talentId, spec, cat);
  if (!r.ok) return { refus: { motif: 'progressionRefusee', qui: nomDe(clone), quoi: { talent }, raison: r.reason } };
  if (status === 'free') {
    const slot = freeSlotFor(ctx.talentSlots, ctx.designations, talentId, spec, slots, cat);
    if (slot) designateSlot(clone, ctx.career, slot, talentId, spec, slots, cat);
  }
  if (status) cocherUnAchat(clone); // CRB 045 l.62
  applyTalentAcquisition(clone, talentId, spec, cat);
  ecrireLesGrimoires(clone, cat);
  reporterLaHausseDesMaxima(clone, maximaAvant, cat);
  const liste = choixDeSorts(clone, clone.spells ?? [], cat).find((l) => l.cle === cleDeLaListe({ talentId, spec }));
  const sortsOfferts = liste ? liste.quota - liste.retenus.length : 0;
  return { heros: clone, cout: r.cost, acquis: faitDAcquis(clone, { quoi: 'talent', talent, ...(sortsOfferts > 0 ? { sortsOfferts } : {}) }, false) };
}

/** LDB 46 l.14-20 ; LDB 10 l.701-705, l.711 ; ACE 93 l.55 ; VDM 82 l.104 ; CRB 021 l.115-121 */
function resoudreAchatDuSort(s: EtatDAvancement, heros: Combatant, cle: string, opts: OptionsDAchat): ResolutionDAchat {
  const cat = catalogueDu(s);
  const conditions = { ...opts, maitre: maitreDuPorteur(s, heros.id) };
  const refus = refusDAchatDuSort(heros, cle, conditions, cat);
  if (refus) return { refus };
  const { sp: lu, id, domaine } = sortDeLaCle(cle, cat);
  const sp = garanti(lu, id, 'sort à apprendre');
  const clone: Combatant = structuredClone(heros);
  const { full, cout } = prixDuSort(clone, sp, { ...conditions, domaine }, cat)!;
  const talent = eligibleTalent(clone, sp, cat, domaine)!;
  const corruption = corruptionDuSort(talent, sp);
  if (vautUnePrise(talent, sp) && full > 0) acquerirTalent(clone, { id: talent.talentId, spec: talent.spec }, cat);
  engineBuySpell(clone, sp, domaine, cout, cat);
  const acquis = faitDAcquis(clone, { quoi: 'sort', sort: { id: sp.id, ...(domaine && domainesPratiques(clone, cat).length > 1 ? { spec: domaine } : {}) }, ...(full === 0 ? { inclus: true } : cout < full ? { remise: full - cout } : {}) }, false);
  return { heros: clone, cout, acquis, ...(corruption ? { corruption } : {}) };
}

/** Le changement de `heros` vers le niveau `newLevel` de `newCareer`, à l'entrée `alternatif` ou d'origine, avec ses PX et les refus de l'état `s` : le héros
 *  changé, son coût et son message, ou le refus. LDB 07 l.137, l.144-148 */
function resoudreChangementDeCarriere(s: EtatDAvancement, heros: Combatant, newCareer: string, newLevel: number, alternatif?: string, parActivite = false): ResolutionDAchat {
  const clone: Combatant = structuredClone(heros);
  const cat = catalogueDu(s);
  const completed = niveauAcheve(clone, clone.career ?? '', clone.careerLevel ?? 1, cat);
  const refus = refusDuChangementDeCarriere(s, clone, newCareer, newLevel, completed, alternatif, parActivite);
  if (refus) return { refus };
  const risque = niveauNeuf(clone, newCareer, newLevel) ? entreeDe('careers', newCareer, cat)?.mutationALEntreeDeNiveau : undefined;
  const r = engineChangeCareer(clone, newCareer, newLevel, contexteDeChangement(clone, newCareer, newLevel, completed, cat, alternatif, parActivite), cat, alternatif);
  if (!r.ok) return { refus: { motif: 'careerRefused', qui: nomDe(clone), raison: r.reason } };
  if (voieSansProtection(clone, cat)) recomputeLoadout(clone, cat);
  const carriere = { id: newCareer, nom: careerLabelFor({ career: newCareer, appearance: clone.appearance }, cat) };
  return { heros: clone, cout: r.cost, ...(risque ? { mutation: { carriere: newCareer, niveau: newLevel, risque } } : {}), acquis: faitDAcquis(clone, { quoi: 'carriere', carriere, niveau: newLevel }, false) };
}
