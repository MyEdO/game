/**
 * LES GESTES D'UN OBJET (#3328) — ce qu'un porteur peut faire d'un de ses objets depuis sa fiche, chaque geste écrit en
 * verbe du noyau, et ce qui le ferme maintenant : le porter (`equiperLObjet`), le tenir dans une main du set désigné ou actif
 * (`garnirLaPanoplie`), le ranger dans un contenant ou l'en sortir (`rangerLObjet`), choisir où l'arme se range hors des mains (`poserLeRangement`), y verser une dose de poison (`verserLaDose`), lier un objet de sorcier à un Domaine ou un composant à un Sort (`designerLObjet`), le nourrir chaque matin (`nourrirLObjet`), libérer son occupant (`libererLOccupant`), le donner à un porteur à ses côtés
 * (`transmettreLObjet`), le poser au sol (`poserLObjet`), l'utiliser (`utiliserLObjet`), lancer le Sort qu'on y lit (`incanterLeSort`), y écrire un Sort (`ecrireLeSort`, puis `incanterLeSort` sur l'écrit à achever) ou en rendre un lisible (`ecrireLeSort`), l'évaluer ou le détecter (`evaluerLObjet`), le réparer
 * soi-même ou l'ajuster à son porteur (`reparerParLeMetier`), en réparer ou en forcer le mécanisme bloqué (`reparerLeMecanisme`,
 * `forcerLeMecanisme`), en ouvrir ou fermer la visière (`basculerLaVisiere`), en réveiller une rune capricieuse (`reveillerLaRune`). Chaque refus est le verdict
 * que le verbe applique. Lecteur PUR, lu par la fiche de personnage et par les
 * hôtes du noyau (`hote/ecran/`). Prendre un set d'armes (`prendreLaPanoplie`) s'offre par `gesteDeLaPanoplie`.
 */
import { refractionDObjetSchema } from '../data/schemas/grammaire/mecanique/usages';
import { estIncessible } from '../engine/gages';
import { reglageDeLampeSchema, type ReglageDeLampe } from '../data/schemas/grammaire/valeurs/objets';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { Combatant, ItemInstance, Main } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { garanti } from '../lib/garanti';
import {
  ecritureSur,
  parcheminDe,
  refusDEcrire,
  sortsAEcrire,
  sortsLiables,
  retientLeSort,
} from '../engine/lecture';
import { nomDe } from '../engine/nom';
import { entreeDe, libelleDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { armuresSansLeurDoublure, seMetEnUsage } from '../engine/items/port';
import { emplacementsDeLArme, rangementDeLObjet } from './apparence/composition';
import { canStow } from '../engine/items/contenants';
import { itemLabel } from '../engine/items/don';
import { modeleSu, resteAApprendre, telQueSu } from '../engine/items/connaissance';
import { aDesObturateurs, refusDOter, refusDuMecanisme, visiereEstOuverte } from '../engine/items/mecanisme';
import { estLieAUnDomaine } from '../engine/items/gabarit';
import { qualiteACapacite } from '../engine/qualities/dispatch';
import { reparationParUnHeros } from '../engine/repair';
import { domainesPratiques } from '../engine/grimoire';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import {
  attendUnPoison,
  consommableDe,
  seDepece,
  usageDeLObjet,
  usagesAuChoix,
  type UsageVise,
  flowDUsage,
} from '../engine/consumables';
import { testDeSoinDe } from '../engine/healing';
import { refusDeSoins } from './medicFlow';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { carriersColocated } from '../engine/cargo';
import { lotDeLObjet, resolveCarrier, porteurLocalise, type Carrier } from './monde/carrier';
import { refusDInventaire } from './verrousDeFiche';
import { dosesAVerser, refusDeDesignation, refusDeVerser } from './partyFlow';
import { refusDePorter, refusEmplacementDeMain, refusDeRetirerDuHorsDuMonde, refusDePorterDeLaPossession } from './progressionDuHeros';
import { runesAReveiller } from '../engine/defautDeRune';
import { entretienDeLObjet, occupantDeLObjet } from '../engine/magieDesObjets';
import { libelleDeLUsage, refusDeConsommer } from './verdictDeConsommation';
import { refusDeRefracter, type UsageDuPrisme } from './prismeDePouvoir';
import { refusDEvaluation } from './inspectionDeLEtal';
import { refusDeReparerParLeMetier } from './reparationFlow';
import { refusDeForcerLeMecanisme, refusDeReparerLeMecanisme } from './usureDArmure';
import { dayIndex } from '../engine/clock';
import { nomDuPorteur, refusDePoser } from './objetsAuSol';
import { offreDeLaCopie, offreDuDechiffrement } from './ecritureDeParchemin';
import { actorIn } from './monde/combatants';
import { betesDuRituel } from './rituelFlow';
import { laBeteHorsRencontre } from './monde/spawn';
import { herosHorsScene } from './compagnies';
import { refusDEquiperLHomme, refusDePrendreALHomme } from './lieutenants';
import { refusDeBasculerLaVisiere, refusDeReglerLaLampe, refusDePrendreLaPanoplie, refusDeReveillerLaRune } from './combat/gestes/equipement';
import { gesteDIncantation } from './combat/gestes/magie';
import { refusHorsDEtatDAgir } from './refusDuTour';
import type { SansMarqueNonAffichable } from '../i18n/playerText';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';

/** Une main du set actif : si elle tient l'objet (son geste la vide alors). */
export interface MainDuSet extends GesteFermable { tenue: boolean }

/** Un geste à choix : pourquoi il ne se joue pas maintenant, et chacun de ses choix, son nom (`libelle`), le verbe
 *  qui le joue et son refus propre s'il en a un. */
export interface GesteAChoix<T> { refus: RaisonDuRefus | null; choix: { cible: T; libelle: SansMarqueNonAffichable; geste: GesteDuNoyau; refus?: RaisonDuRefus | null }[] }

/** Les gestes d'un objet, chacun `null` quand il n'a pas d'objet pour lui. */
export interface GestesDeLObjet {
  /** Un objet porté sur le corps (`isWearable`) : s'il est porté. */
  porter: (GesteFermable & { porte: boolean }) | null;
  /** Une arme d'un héros : chaque main du set désigné, à défaut du set actif (`set`, son id). */
  mains: { set: string; main: MainDuSet; secondaire: MainDuSet } | null;
  /** Un objet en vrac qui tient dans un contenant du porteur (`canStow`) : chacun de ces contenants. */
  ranger: GesteAChoix<ItemInstance> | null;
  /** Une arme d'un héros : chaque autre emplacement du corps où la ranger hors des mains (`emplacementsDeLArme`). MyEdO/game#3441 */
  placer: (GesteAChoix<string> & { ou: SansMarqueNonAffichable }) | null;
  /** Un solvant d'un héros qui attend son poison (`attendUnPoison`) : chacune des doses qu'il porte (`dosesAVerser`). ZI 47 l.113 */
  verser: GesteAChoix<ItemInstance> | null;
  /** Un objet de sorcier d'un héros qui pratique un autre Domaine que celui auquel il est lié : chacun d'eux ; un composant à
   *  lier : chacun des Sorts connus du héros qui en prennent un (`refusDeDesignation`). VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 ; LDB 46 l.116 */
  lier: GesteAChoix<string> | null;
  /** Un objet d'un héros qui prend des Blessures chaque matin (`entretienDeLObjet`) : s'il est nourri. ADE II 21 l.172 */
  nourrir: (GesteFermable & { nourri: boolean }) | null;
  /** Un objet d'un héros qui retient un occupant (`occupantDeLObjet`). ADE II 21 l.177 */
  liberer: GesteFermable | null;
  /** Un objet rangé dans un contenant, ou hors du monde (`refusDeRetirerDuHorsDuMonde`). */
  sortir: GesteFermable | null;
  /** Chacun des autres porteurs à ses côtés (`carriersColocated`) : héros hors scène (`herosHorsScene`), possessions intactes ; jamais l'équipement
   *  d'un franc-tireur (`estIncessible`). */
  donner: GesteAChoix<Carrier> | null;
  /** Tout objet : le poser au sol, à la case du groupe. */
  poser: GesteFermable;
  /** Un consommable d'un héros (`consommableDe`) : l'utiliser, ou le dépecer (`depece`, `seDepece`), ou chacun de ses usages
   *  (`usagesAuChoix`) ; un objet qui s'ouvre sur un Test de soin (`testDeSoinDe`) : ouvrir l'infirmerie ; un prisme de pouvoir : chacun de
   *  ses usages (`refusDeRefracter`). MSRC 09 l.7-23 ; LDB 67 l.13 ; VDM 21 l.150 */
  utiliser: (GesteFermable & { depece: boolean }) | GesteAChoix<UsageVise | UsageDuPrisme['voie']> | null;
  /** Un parchemin d'un héros, que le groupe connaît (`parcheminDe`, `modeleSu`) : chaque membre du groupe sur qui un de ses Sorts se lance, ou ceux que vise son Rituel (`ciblesDeLaLecture`). ADE II 21 l.418 ; LRCC 21 l.334 */
  lire: GesteAChoix<Combatant> | null;
  /** Un support vierge d'un héros (`ecritureSur`) : chaque Sort ou Rituel qu'il peut y lier (`sortsAEcrire`) ; un écrit à achever :
   *  le Sort qu'il y lance pour l'inscrire ; un grimoire : chaque Sort qu'il peut y copier (`offreDeLaCopie`). VDM 74 l.19-27, l.52-56 ; VDM 76 l.30-31 */
  ecrire: GesteAChoix<EntreeDuDataset<'spells'>> | null;
  /** Un grimoire fermé d'un héros : chaque Sort encore à ouvrir, ou `null`, sa serrure (`offreDuDechiffrement`). VDM 76 l.86-87, l.92, l.94 */
  dechiffrer: GesteAChoix<EntreeDuDataset<'spells'> | null> | null;
  /** Un objet non identifié d'un héros, refusé tant que court le délai de son Évaluation manquée (`refusDEvaluation`). */
  evaluer: GesteFermable | null;
  /** Un objet non identifié d'un héros, jamais détecté (LDB 10 l.334). */
  detecter: GesteFermable | null;
  /** Une arme ou une armure abîmée qu'un héros sait réparer (`reparationParUnHeros`). LDB 62 l.133 ; LDB 63 l.64 ; CRB 031 l.17, l.21 */
  reparer: GesteFermable | null;
  /** Une armure qui va mal au héros qui la porte, qu'un héros sait lui ajuster (`reparationParUnHeros`). ADE3 22 l.27 */
  ajuster: GesteFermable | null;
  /** Une pièce au mécanisme bloqué, portée ou non (`refusDuMecanisme`) : le réparer, le forcer. ADE3 27 l.28 */
  mecanisme: { reparer: GesteFermable; forcer: GesteFermable } | null;
  /** Un casque à visière : si elle est ouverte (`visiereEstOuverte`). ADE3 25 l.34 */
  visiere: (GesteFermable & { ouverte: boolean }) | null;
  /** Une lampe à obturateurs (`aDesObturateurs`) : chacun des réglages qu'elle n'a pas. LDB 74 l.56 ; CRB 100 l.60 */
  lampe: GesteAChoix<ReglageDeLampe> | null;
  /** En combat, un objet d'un héros dont une rune capricieuse dort (`runesAReveiller`) : chacune. DPG 33 l.60 */
  reveiller: GesteAChoix<EntreeDuDataset<'qualities'>> | null;
  /** Les armures portées qui s'ôtent avec cet objet quand il sort du port (`armuresSansLeurDoublure`). ADE3 25 l.46 */
  emporte: ItemInstance[];
}

/** Aucun geste : l'objet hors du monde n'offre que d'en être retiré (`refusHorsDuMonde`). VDM 51 l.246 */
const SANS_GESTE: Omit<GestesDeLObjet, 'poser'> = {
  porter: null, mains: null, ranger: null, placer: null, verser: null, nourrir: null, liberer: null, sortir: null, donner: null, utiliser: null, lire: null, lier: null,
  ecrire: null, dechiffrer: null, evaluer: null, detecter: null, reparer: null, ajuster: null, mecanisme: null, visiere: null, lampe: null, reveiller: null, emporte: [],
};

/** Ceux sur qui `hero` peut lire `sortId` : tout le groupe, ou, d'un Rituel, lui seul ou ses bêtes que ce Rituel vise. VDM 74 l.9-17 ; ADE3 70 l.15 */
function ciblesDeLaLecture(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, sortId: string): Combatant[] {
  const sort = entreeDe('spells', sortId, catalogueDu(s));
  if (!sort?.isRitual) return s.party;
  const betes = sort.ritual?.beteEnHarmonie ? betesDuRituel(s, hero, sort).map(({ bete }) => laBeteHorsRencontre(bete, catalogueDu(s))) : [];
  return betes.length ? betes : [hero];
}

/** La cible de `sort` quand `hero` l'inscrit : lui, ou la première bête que rien ne refuse au Rituel qui en vise une. ADE3 70 l.15 */
const cibleDeLInscription = (s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, sort: EntreeDuDataset<'spells'>): string =>
  betesDuRituel(s, hero, sort).find((b) => !b.refus)?.bete.uid ?? hero.id;

/** Les gestes de l'objet `uid` du porteur `porteurId` (`resolveCarrier` : un membre de la compagnie du groupe ou une possession),
 *  `null` sans lui ou sans l'objet ; `mains` vise le set `setId`, à défaut le set actif. PUR. */
export function gestesDeLObjet(
  s: Jeu & Partial<CatalogueDeLaPartie>,
  porteurId: string, uid: string, setId?: string,
): GestesDeLObjet | null {
  const porteur = resolveCarrier(s, porteurId);
  const items = !porteur ? [] : porteur.nature === 'heros' ? (porteur.hero.items ?? []) : porteur.possession.items;
  const it = items.find((i) => i.uid === uid);
  if (!porteur || !it) return null;
  const su = telQueSu(it);
  const verrou = refusDInventaire(s);
  const cat = catalogueDu(s);
  const sur = (verbe: GesteDuNoyau['verbe'], args: unknown[], refus: RaisonDuRefus | null = null): GesteFermable => ({ geste: { verbe, args }, refus: verrou ?? refus });
  const hero = porteur.nature === 'heros' ? porteur.hero : null;
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const consommable = consommableDe(it, resoudre, cat);
  const usage = flowDUsage(it, resoudre, cat);
  const contenants = it.container || it.inside ? [] : items.filter((i) => i.container && canStow({ items }, it, i.uid, cat));
  const ici = porteurLocalise(s, porteur);
  const porteurs: Carrier[] = [
    ...herosHorsScene(s).filter((h) => h.id !== porteurId).map((h): Carrier => ({ nature: 'heros', hero: h })),
    ...s.possessions.filter((p) => p.uid !== porteurId && !p.destroyed).map((p): Carrier => ({ nature: 'possession', possession: p })),
  ].filter((c) => carriersColocated(ici, porteurLocalise(s, c)));
  const loadouts = hero?.loadouts ?? [];
  const set = hero && (it.kind === 'melee' || it.kind === 'distance')
    ? (setId === undefined ? (loadouts.find((l) => l.id === hero.activeLoadoutId) ?? loadouts[0]) : loadouts.find((l) => l.id === setId))
    : undefined;
  const main = (slot: Main): MainDuSet => {
    const tenue = set![slot] === uid;
    const vise = tenue ? null : uid;
    return { tenue, geste: { verbe: 'garnirLaPanoplie', args: [porteurId, set!.id, slot, vise] }, refus: refusEmplacementDeMain(s, hero!, set!.id, slot, vise) ?? refusDEquiperLHomme(s, hero!) };
  };
  const retenu = refusDOter(it, cat);
  if ((actorIn(s, porteurId)?.items ?? items).find((i) => i.uid === uid)?.horsDuMonde) {
    return {
      ...SANS_GESTE, sortir: { geste: { verbe: 'rangerLObjet', args: [uid, null] }, refus: refusDeRetirerDuHorsDuMonde(s, uid, porteurId) },
      poser: { geste: { verbe: 'poserLObjet', args: [uid] }, refus: refusDePoser(s, uid) },
    };
  }
  const utiliser = (h: Combatant, defaut: Flow): NonNullable<GestesDeLObjet['utiliser']> => {
    const usages = usagesAuChoix(it, resoudre, cat);
    if (!usages.length) return { ...sur('utiliserLObjet', [uid], refusDeConsommer(s, h, it, defaut)), depece: seDepece(it, resoudre) };
    return { refus: verrou, choix: usages.map((id) => {
      const vise = usageDeLObjet(it, resoudre, cat, id)?.vise;
      return { cible: id, libelle: libelleDeLUsage(id, cat), ...sur('utiliserLObjet', [uid, id], refusDeConsommer(s, h, it, garanti(consommableDe(it, resoudre, cat, vise), id, 'usage de l’objet'), vise)) };
    }) };
  };
  const dormeuses = hero && s.battle ? [...new Set(runesAReveiller(su))].map((id) => garanti(entreeDe('qualities', id, cat), id, 'rune')) : [];
  const liens = !hero ? null : estLieAUnDomaine(it, cat)
    ? { collection: 'domains' as const, ids: domainesPratiques(hero, cat).filter((d) => d !== it.spec) }
    : { collection: 'spells' as const, ids: hero.spells ?? [] };
  const aLier = liens?.ids.filter((id) => !refusDeDesignation(hero!, uid, id, cat)) ?? [];
  const parchemin = hero && modeleSu(it) !== undefined && parcheminDe(it, resoudre);
  const lectures = parchemin ? parchemin.sorts.flatMap((sort) => ciblesDeLaLecture(s, hero, sort).map((cible) => ({ cible, libelle: parchemin.recueil ? t('offre.gesteSurCible', { geste: refLabel('spells', { id: sort }, undefined, cat), cible: nomDe(cible) }) : nomDe(cible), ...gesteDIncantation(s, hero.id, sort, cible.id, uid)! }))) : [];
  const prisme = hero ? entreeDe('trappings', it.trappingId, cat)?.refraction : undefined;
  const vierge = hero && ecritureSur(it, cat);
  const aAchever = hero && it.ebauche ? entreeDe('spells', it.spec, cat) : undefined;
  const copie = hero && offreDeLaCopie(s, hero, it);
  const dechiffrement = hero && offreDuDechiffrement(s, hero, it);
  const inscription = hero && aAchever ? gesteDIncantation(s, hero.id, aAchever.id, cibleDeLInscription(s, hero, aAchever), uid) : null;
  const aRetenir = hero && it.etat?.esprit ? sortsLiables(hero, cat).filter((x) => retientLeSort(it, x, cat)) : [];
  const range = rangementDeLObjet(it, cat);
  const ailleurs = emplacementsDeLArme(it, cat).filter((id) => id !== range);
  const lot = lotDeLObjet((porteur.nature === 'heros' ? porteur.hero : porteur.possession).items ?? [], uid);
  return {
    porter: seMetEnUsage(it, resoudre, cat) ? { ...sur('equiperLObjet', [uid, !it.equipped], (hero && refusDEquiperLHomme(s, hero, [it])) ?? (it.equipped ? retenu : porteur.nature === 'heros' ? refusDePorter(porteur.hero, uid, cat) : refusDePorterDeLaPossession(porteur.possession, it, cat))), porte: it.equipped } : null,
    mains: set ? { set: set.id, main: main('main'), secondaire: main('secondaire') } : null,
    ranger: contenants.length ? { refus: verrou ?? retenu, choix: contenants.map((c) => ({ cible: c, libelle: itemLabel(c, cat), geste: { verbe: 'rangerLObjet', args: [uid, c.uid] } })) } : null,
    placer: hero && ailleurs.length ? { refus: null, ou: libelleDe('gardeRobe', range!, cat), choix: ailleurs.map((id) => ({ cible: id, libelle: libelleDe('gardeRobe', id, cat), geste: { verbe: 'poserLeRangement', args: [uid, id] } })) } : null,
    verser: hero && attendUnPoison(it, resoudre) ? { refus: verrou ?? refusDeVerser(hero, it, undefined, resoudre), choix: dosesAVerser(hero, it, resoudre).map((d) => ({ cible: d, libelle: itemLabel(d, cat), geste: { verbe: 'verserLaDose', args: [uid, d.uid] } })) } : null,
    lier: liens && aLier.length ? { refus: verrou, choix: aLier.map((id) => ({ cible: id, libelle: refLabel(liens.collection, { id }, undefined, cat), geste: { verbe: 'designerLObjet', args: [uid, id] } })) } : null,
    nourrir: hero && entretienDeLObjet(su, cat) ? { ...sur('nourrirLObjet', [uid, !it.aNourrir]), nourri: it.aNourrir === true } : null,
    liberer: hero && occupantDeLObjet(su, cat) ? sur('libererLOccupant', [uid], refusHorsDEtatDAgir(hero, cat)) : null,
    sortir: it.inside ? sur('rangerLObjet', [uid, null]) : null,
    donner: porteurs.length ? { refus: verrou ?? retenu ?? (hero && estIncessible(hero, it, cat) ? { motif: 'objetIncessible', objet: dataLabel(itemLabel(it, cat)) } : null) ?? (hero && refusDePrendreALHomme(s, hero, lot)), choix: porteurs.map((c) => ({ cible: c, libelle: nomDuPorteur(c, cat), ...sur('transmettreLObjet', [uid, c.nature === 'heros' ? c.hero.id : c.possession.uid], c.nature === 'heros' ? refusDEquiperLHomme(s, c.hero, lot) : null) })) } : null,
    poser: { geste: { verbe: 'poserLObjet', args: [uid] }, refus: refusDePoser(s, uid) },
    utiliser: !hero ? null : prisme ? { refus: verrou, choix: prisme.map((u) => ({ cible: u.voie, libelle: libelleDeValeur(refractionDObjetSchema.shape.voie, u.voie), ...sur('poserLePrisme', [uid, u.voie], refusDeRefracter(s, hero, u)) })) }
      : consommable ? utiliser(hero, consommable) : usage && testDeSoinDe(usage) ? { ...sur('ouvrirLeMedecin', [], refusDeSoins(s)), depece: false } : null,
    lire: parchemin ? {
      refus: verrou ?? (lectures.some((l) => !l.refus) ? null : (lectures.find((l) => l.cible.id === hero.id) ?? lectures[0])?.refus ?? null),
      choix: lectures.filter((l) => !l.refus).map(({ cible, libelle, geste }) => ({ cible, libelle, geste })),
    } : null,
    ecrire: vierge ? { refus: verrou ?? refusDEcrire(hero, vierge.ecriture, undefined, cat), choix: sortsAEcrire(hero, vierge.ecriture, cat).map((x) => ({ cible: x, libelle: dataLabel(x.label), geste: { verbe: 'ecrireLeSort' as const, args: [uid, x.id] }, refus: refusDEcrire(hero, vierge.ecriture, x.id, cat) })) }
      : inscription && aAchever ? { refus: inscription.refus, choix: [{ cible: aAchever, libelle: dataLabel(aAchever.label), geste: inscription.geste }] }
      : copie ? { ...copie, refus: verrou ?? copie.refus }
      : aRetenir.length ? { refus: verrou, choix: aRetenir.map((x) => ({ cible: x, libelle: dataLabel(x.label), ...gesteDIncantation(s, hero!.id, x.id, hero!.id, uid)! })) } : null,
    dechiffrer: dechiffrement ? { ...dechiffrement, refus: verrou ?? dechiffrement.refus } : null,
    evaluer: hero && it.identified === false ? sur('evaluerLObjet', [uid], refusDEvaluation(s.party, it, 'evaluation', dayIndex(s.gameTime))) : null,
    detecter: hero && resteAApprendre(it) ? sur('evaluerLObjet', [uid, 'detection'], refusDEvaluation(s.party, it, 'detection', dayIndex(s.gameTime))) : null,
    reparer: reparationParUnHeros(it, cat) ? { geste: { verbe: 'reparerParLeMetier', args: [uid] }, refus: refusDeReparerParLeMetier(s, uid) } : null,
    ajuster: hero && reparationParUnHeros(it, cat, hero) ? { geste: { verbe: 'reparerParLeMetier', args: [uid, true] }, refus: refusDeReparerParLeMetier(s, uid, true) } : null,
    mecanisme: refusDuMecanisme(it, cat) ? {
      reparer: { geste: { verbe: 'reparerLeMecanisme', args: [uid] }, refus: refusDeReparerLeMecanisme(s, uid) },
      forcer: { geste: { verbe: 'forcerLeMecanisme', args: [uid] }, refus: refusDeForcerLeMecanisme(s, uid) },
    } : null,
    visiere: qualiteACapacite(it, 'visiere', cat) ? { geste: { verbe: 'basculerLaVisiere', args: [uid] }, refus: refusDeBasculerLaVisiere(s, uid), ouverte: visiereEstOuverte(it, cat) } : null,
    lampe: aDesObturateurs(it) ? { refus: refusDeReglerLaLampe(s, uid), choix: reglageDeLampeSchema.options.filter((r) => r !== (it.reglageDeLampe ?? 'ouverte')).map((r) => ({ cible: r, libelle: libelleDeValeur(reglageDeLampeSchema, r), geste: { verbe: 'reglerLaLampe', args: [uid, r] } })) } : null,
    reveiller: dormeuses.length ? { refus: null, choix: dormeuses.map((r) => ({ cible: r, libelle: dataLabel(r.label), geste: { verbe: 'reveillerLaRune', args: [porteurId, uid, r.id] }, refus: refusDeReveillerLaRune(s, porteurId, uid, r.id) })) } : null,
    emporte: it.equipped ? armuresSansLeurDoublure(items, items.filter((i) => i !== it), cat) : [],
  };
}

/** L'offre de prendre le set d'armes `loadoutId` du héros `heroId` (`prendreLaPanoplie`), `null` sans lui : son refus,
 *  `refusDePrendreLaPanoplie`. PUR. */
export function gesteDeLaPanoplie(s: Jeu, heroId: string, loadoutId: string): GesteFermable | null {
  const hero = actorIn(s, heroId);
  return hero ? { geste: { verbe: 'prendreLaPanoplie', args: [heroId, loadoutId] }, refus: refusDePrendreLaPanoplie(s, hero, loadoutId) } : null;
}
