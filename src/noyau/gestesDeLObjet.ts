/**
 * LES GESTES D'UN OBJET (#3328) — ce qu'un porteur peut faire d'un de ses objets depuis sa fiche, chaque geste écrit en
 * verbe du noyau, et ce qui le ferme maintenant : le porter (`equiperLObjet`), le tenir dans une main du set désigné ou actif
 * (`garnirLaPanoplie`), le ranger dans un contenant ou l'en sortir (`rangerLObjet`), y verser une dose de poison (`verserLaDose`), lier un objet de sorcier à un Domaine ou un composant à un Sort (`designerLObjet`), le donner à un porteur à ses côtés
 * (`transmettreLObjet`), le poser au sol (`poserLObjet`), l'utiliser (`utiliserLObjet`), l'évaluer ou le détecter (`evaluerLObjet`). Chaque refus est le verdict
 * que le verbe applique. Lecteur PUR, lu par la fiche de personnage et par les
 * hôtes du noyau (`hote/ecran.ts`). Prendre un set d'armes (`prendreLaPanoplie`) s'offre par `gesteDeLaPanoplie`.
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { Combatant, ItemInstance, Main } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { garanti } from '../lib/garanti';
import { canStow, ficheDObjetPorte, isWearable, itemLabel, seLieAUnDomaine } from '../engine/items';
import { domainesPratiques } from '../engine/talentsPossedes';
import { refLabel } from '../data/schemas/catalogue/libelles';
import {
  attendUnPoison,
  consommableDe,
  seDepece,
  preparationsDe,
  usageDe,
  flowDUsage,
} from '../engine/consumables';
import { testDeSoinDe } from '../engine/healing';
import { refusDeSoins } from './medicFlow';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { carriersColocated } from '../engine/cargo';
import { resolveCarrier, porteurLocalise, type Carrier } from './monde/carrier';
import { refusDInventaire } from './verrousDeFiche';
import { dosesAVerser, refusDeDesignation, refusDePorter, refusDeVerser, refusEmplacementDeMain } from './partyFlow';
import { refusDeConsommer } from './verdictDeConsommation';
import { refusDEvaluation } from './merchantFlow';
import { dayIndex } from '../engine/clock';
import { nomDuPorteur, refusDePoser } from './objetsAuSol';
import { actorIn } from './monde/combatants';
import { herosHorsScene } from './compagnies';
import { refusDePrendreLaPanoplie } from './combatSlice';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { preparationSchema, type PreparationId } from '../data/schemas/grammaire/valeurs';
import type { SansMarqueNonAffichable } from '../i18n/playerText';
import type { RaisonDuRefus } from '../engine/journal';

/** Une main du set actif : si elle tient l'objet (son geste la vide alors). */
export interface MainDuSet extends GesteFermable { tenue: boolean }

/** Un geste à choix : pourquoi il ne se joue pas maintenant, et chacun de ses choix, son nom (`libelle`), le verbe
 *  qui le joue et son refus propre s'il en a un. */
export interface GesteAChoix<T> { refus: RaisonDuRefus | null; choix: { cible: T; libelle: SansMarqueNonAffichable; geste: GesteDuNoyau; refus?: RaisonDuRefus | null }[] }

/** Les gestes d'un objet, chacun `null` quand il n'a pas d'objet pour lui. */
export interface GestesDeLObjet {
  /** Un objet porté sur le corps (`isWearable`), hors consommable : s'il est porté. */
  porter: (GesteFermable & { porte: boolean }) | null;
  /** Une arme d'un héros : chaque main du set désigné, à défaut du set actif (`set`, son id). */
  mains: { set: string; main: MainDuSet; secondaire: MainDuSet } | null;
  /** Un objet en vrac qui tient dans un contenant du porteur (`canStow`) : chacun de ces contenants. */
  ranger: GesteAChoix<ItemInstance> | null;
  /** Un solvant d'un héros qui attend son poison (`attendUnPoison`) : chacune des doses qu'il porte (`dosesAVerser`). ZI 13 l.548 */
  verser: GesteAChoix<ItemInstance> | null;
  /** Un objet de sorcier d'un héros qui pratique un autre Domaine que celui auquel il est lié : chacun d'eux ; un composant à
   *  lier : chacun des Sorts connus du héros qui en prennent un (`refusDeDesignation`). VDM 12 l.23, l.48 ; CRB 099 l.9 ; LDB 46 l.113 */
  lier: GesteAChoix<string> | null;
  /** Un objet rangé dans un contenant. */
  sortir: GesteFermable | null;
  /** Chacun des autres porteurs à ses côtés (`carriersColocated`) : héros hors scène (`herosHorsScene`), possessions intactes. */
  donner: GesteAChoix<Carrier> | null;
  /** Tout objet : le poser au sol, à la case du groupe. */
  poser: GesteFermable;
  /** Un consommable d'un héros (`consommableDe`) : l'utiliser, ou le dépecer (`depece`, `seDepece`), ou chacune de ses préparations
   *  (`preparationsDe`) ; un objet qui s'ouvre sur un Test de soin (`testDeSoinDe`) : ouvrir l'infirmerie. MSRC 04 l.77-93 ; LDB 67 l.13 */
  utiliser: (GesteFermable & { depece: boolean }) | GesteAChoix<PreparationId> | null;
  /** Un objet non identifié d'un héros, refusé tant que court le délai de son Évaluation manquée (`refusDEvaluation`). */
  evaluer: GesteFermable | null;
  /** Un objet non identifié d'un héros, jamais détecté (LDB 10 l.336). */
  detecter: GesteFermable | null;
}

/** Les gestes de l'objet `uid` du porteur `porteurId` (`resolveCarrier` : un membre de la compagnie du groupe ou une possession),
 *  `null` sans lui ou sans l'objet ; `mains` vise le set `setId`, à défaut le set actif. PUR. */
export function gestesDeLObjet(
  s: Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions' | 'gameTime' | 'scene' | 'campaignNarratif' | 'flags' | 'etats'> & Partial<CatalogueDeLaPartie>,
  porteurId: string, uid: string, setId?: string,
): GestesDeLObjet | null {
  const porteur = resolveCarrier(s, porteurId);
  const items = !porteur ? [] : porteur.kind === 'heros' ? (porteur.hero.items ?? []) : porteur.possession.items;
  const it = items.find((i) => i.uid === uid);
  if (!porteur || !it) return null;
  const verrou = refusDInventaire(s);
  const cat = catalogueDu(s);
  const sur = (verbe: GesteDuNoyau['verbe'], args: unknown[], refus: RaisonDuRefus | null = null): GesteFermable => ({ geste: { verbe, args }, refus: verrou ?? refus });
  const hero = porteur.kind === 'heros' ? porteur.hero : null;
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const consommable = consommableDe(it, resoudre, cat);
  const usage = flowDUsage(it, resoudre, cat);
  const contenants = it.container || it.inside ? [] : items.filter((i) => i.container && canStow({ items }, it, i.uid, cat));
  const ici = porteurLocalise(s, porteur);
  const porteurs: Carrier[] = [
    ...herosHorsScene(s).filter((h) => h.id !== porteurId).map((h): Carrier => ({ kind: 'heros', hero: h })),
    ...s.possessions.filter((p) => p.uid !== porteurId && !p.destroyed).map((p): Carrier => ({ kind: 'possession', possession: p })),
  ].filter((c) => carriersColocated(ici, porteurLocalise(s, c)));
  const loadouts = hero?.loadouts ?? [];
  const set = hero && (it.kind === 'melee' || it.kind === 'distance')
    ? (setId === undefined ? (loadouts.find((l) => l.id === hero.activeLoadoutId) ?? loadouts[0]) : loadouts.find((l) => l.id === setId))
    : undefined;
  const main = (slot: Main): MainDuSet => {
    const tenue = set![slot] === uid;
    const vise = tenue ? null : uid;
    return { tenue, geste: { verbe: 'garnirLaPanoplie', args: [porteurId, set!.id, slot, vise] }, refus: refusEmplacementDeMain(s, hero!, set!.id, slot, vise) };
  };
  const utiliser = (h: Combatant, defaut: Flow): NonNullable<GestesDeLObjet['utiliser']> => {
    const fiche = ficheDObjetPorte(it, resoudre);
    const preparations = preparationsDe(fiche);
    if (!preparations.length) return { ...sur('utiliserLObjet', [uid], refusDeConsommer(s, h, it, defaut)), depece: seDepece(it, resoudre) };
    return { refus: verrou, choix: preparations.map((id) => {
      const usage = usageDe(fiche, id)?.preparation;
      return { cible: id, libelle: libelleDeValeur(preparationSchema, id), ...sur('utiliserLObjet', [uid, id], refusDeConsommer(s, h, it, garanti(consommableDe(it, resoudre, cat, usage), id, 'usage de la préparation'), usage)) };
    }) };
  };
  const liens = !hero ? null : seLieAUnDomaine(it, cat)
    ? { collection: 'domains' as const, ids: domainesPratiques(hero, cat).filter((d) => d !== it.spec) }
    : { collection: 'spells' as const, ids: hero.spells ?? [] };
  const aLier = liens?.ids.filter((id) => !refusDeDesignation(hero!, uid, id, cat)) ?? [];
  const inconnu = hero && it.identified === false;
  return {
    porter: isWearable(it, cat) && !consommable ? { ...sur('equiperLObjet', [uid, !it.equipped], hero && !it.equipped ? refusDePorter(hero, uid, cat) : null), porte: it.equipped } : null,
    mains: set ? { set: set.id, main: main('main'), secondaire: main('secondaire') } : null,
    ranger: contenants.length ? { refus: verrou, choix: contenants.map((c) => ({ cible: c, libelle: itemLabel(c, cat), geste: { verbe: 'rangerLObjet', args: [uid, c.uid] } })) } : null,
    verser: hero && attendUnPoison(it, resoudre) ? { refus: verrou ?? refusDeVerser(hero, it, undefined, resoudre), choix: dosesAVerser(hero, it, resoudre).map((d) => ({ cible: d, libelle: itemLabel(d, cat), geste: { verbe: 'verserLaDose', args: [uid, d.uid] } })) } : null,
    lier: liens && aLier.length ? { refus: verrou, choix: aLier.map((id) => ({ cible: id, libelle: refLabel(liens.collection, { id }, undefined, cat), geste: { verbe: 'designerLObjet', args: [uid, id] } })) } : null,
    sortir: it.inside ? sur('rangerLObjet', [uid, null]) : null,
    donner: porteurs.length ? { refus: verrou, choix: porteurs.map((c) => ({ cible: c, libelle: nomDuPorteur(c, cat), geste: { verbe: 'transmettreLObjet', args: [uid, c.kind === 'heros' ? c.hero.id : c.possession.uid] } })) } : null,
    poser: { geste: { verbe: 'poserLObjet', args: [uid] }, refus: refusDePoser(s, uid) },
    utiliser: !hero ? null : consommable ? utiliser(hero, consommable) : usage && testDeSoinDe(usage) ? { ...sur('ouvrirLeMedecin', [], refusDeSoins(s)), depece: false } : null,
    evaluer: inconnu ? sur('evaluerLObjet', [uid], refusDEvaluation(s.party, it, 'evaluation', dayIndex(s.gameTime))) : null,
    detecter: inconnu ? sur('evaluerLObjet', [uid, 'detection'], refusDEvaluation(s.party, it, 'detection', dayIndex(s.gameTime))) : null,
  };
}

/** L'offre de prendre le set d'armes `loadoutId` du héros `heroId` (`prendreLaPanoplie`), `null` sans lui : son refus,
 *  `refusDePrendreLaPanoplie`. PUR. */
export function gesteDeLaPanoplie(s: Jeu, heroId: string, loadoutId: string): GesteFermable | null {
  const hero = actorIn(s, heroId);
  return hero ? { geste: { verbe: 'prendreLaPanoplie', args: [heroId, loadoutId] }, refus: refusDePrendreLaPanoplie(s, hero, loadoutId) } : null;
}
