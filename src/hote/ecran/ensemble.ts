/**
 * L'ÉCRAN D'UN HÔTE QUI DESSINE LA PARTIE (#2928, #3328), commun aux hôtes qui la montrent au joueur : chaque zone de
 * l'écran et ses éléments (`elements.ts`). La fenêtre qui tient la main (son titre, son étape, son corps : qui agit
 * contre qui, ses jets, le DR net, l'issue ; ses réglages, les options du coup, puis ses gestes), le panneau du
 * combat (le round et le tour, l'ordre du tour, l'actif, ce que la barre et l'aperçu disent, la fin du combat, la barre des offres) et
 * le journal ; en exploration, les gestes du groupe ; chaque héros du groupe en carte, qui ouvre sa fiche ; le panneau que
 * l'hôte tient ouvert : la fiche d'un combattant, en statbloc, ou la création d'un héros (`creation.ts`).
 * À l'écran, ce qui se lit d'un coup d'œil ; le reste au détail d'un élément, montré à la demande.
 * Chaque texte vient du catalogue (`t()`) et des lecteurs du noyau ; l'hôte n'écrit aucun libellé, et le joueur ne lit
 * aucun id.
 */
import { etatsEnPuces } from '../etatsEnPuces';
import {
  lieuDuGroupe,
  facesDuDe,
  fourchette,
  intentionDeRenvoi,
  partieEnCours,
  refusDeRenvoyer,
  refusDOuvrirLaCreation,
  fenetreDuJeu,
  bandeCourante,
  cleDuGeste,
  dayIndex,
  formatJourImperial,
  toDate,
  libelleDuTestAnnonce,
  compagnieTenante,
  employeurDuGroupe,
  retenusDuGroupe,
  herosDuGroupeEmployes,
  avecLeMontant,
  catalogueDu,
  totalDesBourses,
  enTeteDuPorteur,
  porteurDeLaFiche,
  fenetreDesParticipants,
  acteursEnJeu,
  chanceDisponible,
  porteurParId,
  toneOf,
  nomEnVue,
  porteurEnVue,
  isInanimate,
  isVehicle,
  compagnieDeLaPlace,
  placeDuHeros,
  humanizeRefus,
  relanceGratuiteDeLaFenetre,
  chancesEnVue,
  chancesSous,
  reglageAChances,
  fenetreDAttaque,
  fenetreDeDefense,
  iconeDeLObjet,
  VERBE_DE_REGLAGE,
} from '../../noyau/index';
import type { FaitDuTour, Catalogue, CombatEvent, EntreeDuJournal, HitLocation, Jeu, LigneDuJournal, ReglageDuJet } from '../../noyau/index';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { proseDe } from '../proseDeRangee';
import { texteDeLaGeole } from '../geole';
import { combattantDeLEcran } from '../figurinesEnVue';
import type { Projection } from '../formesDeLaProjection';
import type { FenetreADessiner } from '../gestes';
import { deEnBref } from '../desAuJournal';
import { detailDeLEntree, texteAuJournal, redigerSansRattache } from '../journal';
import { repliqueDite } from '../nouvelles';
import { bord } from '../bord';
import { zonesDuChapitre } from '../chapitre';
import { zonesDeLaCreation } from '../creation';
import { sensDeLaDate } from '../ficheDePnj';
import { boutonDeFiche, reservesDuPorteur } from '../enTeteDeLaFiche';
import { zonesDeLaFiche } from '../fiche';
import type { ContenuDUnJeu } from '../contenu';
import { zonesDeLaPartie } from '../groupe';
import type { RosterMontre } from '../roster';
import { elementsDesGestes, idDuGeste, jauge, ligne, puce, entite, puceDeBourse, rangeesPosables } from '../elements';
import type { Bouton, Choix, Element, Entite, FicheOuverte, RangeePosable, Ligne, PanneauDeLHote, Portrait, Ton } from '../elements';
import { zonesDuPanneauDuCompendium } from '../compendium';
import type { ZonesDeLEcran } from './zones';
import { auSiege, refaire, choixPortes } from './siege';
import { rapidesDuCombat, influenceExpliquee, zonesDuTour, actifDuCombat, apercuDe, offresDuCombat } from './tour';
import { nuitDesDormeurs, jetsDeLaFenetre, corpsDeLaFenetre, estDuGroupe } from './fenetreDeJet';
import { voieDe } from './voyage';
import { infirmerie } from './infirmerie';
import { avisDuCombat } from './finDuCombat';
import { zonesDuCarnet } from './carnet';
import { proseDeLaRangee } from './etape';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Chaque héros du groupe, ou le temps qu'une compagnie l'emploie, chacun de ceux qu'elle emploie (`employeurDuGroupe`),
 *  ceux que l'IA tient (`compagnieTenante`) après les autres, puis ses retenus (`retenusDuGroupe`), en carte (`heros/`) : son portrait, son nom, sa carrière en ligne s'il en a une, ses Blessures
 *  en jauge, le bouton qui ouvre sa fiche, pressé quand elle est ouverte, qui la ferme alors, ses États en puces, ou sa mort, puis
 *  sa nuit à la halte (`nuitDesDormeurs`) ; `aComposer`, le bouton qui le renvoie,
 *  refusé par `refusDeRenvoyer`, puis, sous le roster `roster` de l'hôte (`null` : sans), celui qui ouvre la création
 *  sur lui, refusé par `refusDOuvrirLaCreation` ; `bourses`, chacun porte la sienne. */
function herosDuGroupe(etat: Jeu & { readonly catalogue?: Catalogue }, roster: RosterMontre | null, ouverte: FicheOuverte | null, parHeros: Map<string, Element[]>, bourses: boolean, aComposer: boolean): Entite[] {
  const employeur = employeurDuGroupe(etat);
  const heros = employeur ? herosDuGroupeEmployes(etat, employeur.id) : etat.party;
  const [auSiegeMeme, tenusParLIA] = [heros.filter((h) => !compagnieTenante(etat, h.id)), heros.filter((h) => compagnieTenante(etat, h.id))];
  const captifs = new Map(retenusDuGroupe(etat).map((d) => [d.heros.id, d]));
  return [...auSiegeMeme, ...tenusParLIA, ...[...captifs.values()].map((d) => d.heros)].map((h): Entite => {
    const f = garanti(enTeteDuPorteur(etat, h.id), h.id, 'héros du groupe');
    const presse = ouverte?.porteur === h.id;
    return {
      ...(bourses && { bourse: puceDeBourse(totalDesBourses([h])) }),
      type: 'entite', id: `heros/${h.id}`, ton: 'neutre', nom: f.nom,
      elements: [
        { type: 'portrait', id: 'portrait', combattant: h.id },
        ...(f.carriere === null ? [] : [ligne('carriere', f.carriere.libelle)]),
        jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
        boutonDeFiche(`fiche/${h.id}`, t('ecran.fiche.ouvrir'), presse ? null : { porteur: h.id }, presse),
        ...(h.dead ? [puce('mort', t('ecran.mort'), null, null, 'alerte')] : etatsEnPuces(garanti(porteurDeLaFiche(etat, h.id), h.id, 'héros du groupe'), catalogueDu(etat))),
        ...(captifs.has(h.id) ? [ligne('geole', texteDeLaGeole(etat, captifs.get(h.id)!), 'alerte')] : []),
        ...(parHeros.get(h.id) ?? []),
        ...(!aComposer ? [] : [{ type: 'bouton', id: `renvoyer/${h.id}`, libelle: t('ecran.groupe.renvoyer'), jeu: intentionDeRenvoi(h.id), presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(refusDeRenvoyer(etat, h.id), catalogueDu(etat)) } satisfies Bouton]),
        ...(!aComposer || !roster ? [] : [{ type: 'bouton', id: `modifier/${h.id}`, libelle: t('party.hero.edit'), jeu: { creation: { geste: 'ouvrir', args: [h.id] } }, presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(refusDOuvrirLaCreation(etat, { heroId: h.id }), catalogueDu(etat)) } satisfies Bouton]),
      ],
    };
  });
}

/** Les zones de l'écran de la partie `etat`, de sa projection `p`, de la fenêtre qui tient la main `fenetre`, du
 *  panneau que l'hôte tient ouvert `panneau` : la fiche, la création (`zonesDeLaCreation`) ou le Compendium, du roster `roster` que
 *  l'hôte montre au groupe à composer (`null` : le jeu n'en a pas) et des campagnes `campagnes` que le jeu remet (`zonesDeLaPartie`), chaque geste
 *  refusé d'abord au siège local qui ne le joue pas (`auSiege`). */
export function zonesDeLEcran(etat: Jeu, p: Projection, fenetre: FenetreADessiner | null, panneau: PanneauDeLHote, roster: RosterMontre | null, campagnes: ContenuDUnJeu['campagnes'], cat: Catalogue = catalogueDuProcessus()): ZonesDeLEcran {
  return refaireLesZones(zonesSansLeSiege(etat, p, fenetre, panneau, roster, campagnes), (x) => auSiege(etat, x, cat));
}

/** Chaque élément des zones `zones` refait par `f`, à toute profondeur (`refaire`). */
export function refaireLesZones<Z extends { [K in keyof Z]: Element[] }>(zones: Z, f: (x: Element) => Element): Z {
  return Object.fromEntries(Object.entries<Element[]>(zones).map(([zone, elements]) => [zone, elements.map((e) => refaire(e, f))])) as Z;
}

/** Le portrait de `id`, aucun hors de la vue du groupe ou sans corps à l'écran. */
export const visage = (etat: Jeu, id: string): Portrait[] =>
  porteurEnVue(etat, id) && combattantDeLEcran(etat, id) ? [{ type: 'portrait', id: 'portrait', combattant: id }] : [];

/** Le choix `e` qui règle un coup ou sa défense : chaque valeur chiffrée dit ses chances de l'emporter quand le jeu les dit, celles de son propre
 *  jet sinon (`chancesSous`). */
function valeursAuxChances<E extends Element>(etat: Jeu, e: E): E {
  if ((e.type !== 'choix' && e.type !== 'liste') || !etat.scene) return e;
  const reglageDu = (b: Bouton): readonly unknown[] => ('args' in b.jeu && b.jeu.type === VERBE_DE_REGLAGE && reglageAChances(b.jeu.args[1]) ? b.jeu.args : []);
  if (!e.valeurs.some((b) => b.detail && reglageDu(b).length) || !chancesEnVue(etat)?.jet) return e;
  return { ...e, valeurs: e.valeurs.map((b) => {
    const [, reglage, valeur] = b.detail ? reglageDu(b) : [];
    const chances = reglageAChances(reglage) ? chancesSous(etat, reglage, valeur as string | null) : null;
    return chances === null ? b : { ...b, detail: t('ecran.enScene.chances', { chances }) };
  }) };
}

/** Les réglages d'un coup qui visent une Localisation. */
const VISE_LE_CORPS: ReadonlySet<unknown> = new Set<ReglageDuJet>(['localisation', 'localisationAuPalier', 'localisationDuCritique']);

/** Le choix `e` d'un coup, en images : l'arme de qui frappe ou pare, à son dessin ; la Localisation visée, sur le corps de qui le reçoit s'il a celles d'un
 *  humain. MyEdO/game#6587 */
function coupEnImage<E extends Element>(etat: Jeu, e: E, cat: Catalogue): E {
  if (e.type !== 'choix' && e.type !== 'liste') return e;
  const reglages = e.valeurs.map((b) => ('args' in b.jeu && b.jeu.type === VERBE_DE_REGLAGE ? b.jeu.args : []));
  if (reglages.every(([, reglage]) => reglage === 'arme' || reglage === 'armeDeParade')) {
    const armes = [fenetreDAttaque(etat)?.attaquantId, fenetreDeDefense(etat)?.defenseurId].flatMap((id) => (id === undefined ? [] : porteurParId(etat, id)?.weapons ?? []));
    const dessins = reglages.map(([, , uid]) => armes.find((w) => w.uid === uid));
    return dessins.every((w) => w) ? { ...e, valeurs: e.valeurs.map((b, k) => ({ ...b, icone: iconeDeLObjet(dessins[k]!, cat) })) } : e;
  }
  if (!reglages.every(([, reglage]) => VISE_LE_CORPS.has(reglage))) return e;
  const victime = fenetreDAttaque(etat)?.victimeId;
  if (victime === undefined || !visage(etat, victime).length || (porteurParId(etat, victime)?.bodyShape ?? 'humanoide') !== 'humanoide') return e;
  return { ...e, corps: victime, valeurs: e.valeurs.map((b, k) => ({ ...b, ...(reglages[k][2] === null ? {} : { localisation: reglages[k][2] as HitLocation }) })) };
}

/** Le choix `e` des héros qui participent au Test, chacun à son visage ; tout autre élément tel quel. */
function testeursEnVue<E extends Element>(etat: Jeu, e: E): E {
  if (e.type !== 'choix' || !e.id.endsWith('#participants')) return e;
  const retenus = fenetreDesParticipants(etat)?.participants?.choisies ?? [];
  return { ...e, valeurs: e.valeurs.map((b) => {
    const liste = 'args' in b.jeu ? (b.jeu.args[2] as readonly string[]) : [];
    const qui = liste.find((x) => !retenus.includes(x)) ?? retenus.find((x) => !liste.includes(x));
    return qui ? { ...b, page: entite(qui, b.libelle, visage(etat, qui)) } : b;
  }) };
}

/** Les rangées `rangees` que le dé en main laisse poser, chacune à sa plage ; rien sans elles. */
const choixDeLaRangee = (rangees: readonly RangeePosable[]): Choix[] => (rangees.length ? [{
  type: 'liste', id: 'rangees', ton: 'neutre', libelle: t('ecran.jet.choisirLaRangee'), focus: false, refus: null,
  valeurs: rangees.map((r) => ({
    type: 'bouton', id: `rangees/${r.id}`, libelle: proseDe(r.dit), jeu: r.jeu, presse: false, focus: false, detail: fourchette(r.min, r.max, facesDuDe(r.de)), touche: null, refus: null,
  })),
}] : []);

/** Les zones de l'écran (`zonesDeLEcran`) avant le refus du siège local. */
function zonesSansLeSiege(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection, fenetre: FenetreADessiner | null, panneau: PanneauDeLHote, roster: RosterMontre | null, campagnes: ContenuDUnJeu['campagnes']): ZonesDeLEcran {
  const cat = catalogueDu(etat);
  const fiche = panneau && 'fiche' in panneau ? panneau.fiche : null;
  const c = p.combat;
  const rapides = c ? rapidesDuCombat(etat) : [];
  const clesDesGestes = new Set(p.fenetre?.gestes.map(cleDuGeste));
  const gestesDeLaFenetre = fenetre?.gestes.filter((g) => clesDesGestes.has(g.cle)) ?? [];
  const tenue = fenetreDuJeu(etat);
  const { proprietaire, etape: etapeDuJeu } = tenue ?? {};
  const parElement = new Map(gestesDeLaFenetre.map((g) => [idDuGeste(g), g]));
  const relanceSansPrix = (rangee: string | undefined) => relanceGratuiteDeLaFenetre(etat, tenue && rangee ? { ...tenue, pid: rangee } : tenue);
  const porteurDuGeste = (rangee: string | undefined) => porteurParId(etat, rangee ?? tenue?.pid ?? '') ?? porteurParId(etat, proprietaire ?? '');
  const gestes = elementsDesGestes(gestesDeLaFenetre).map((e) => influenceExpliquee(e, parElement.get(e.id), relanceSansPrix, porteurDuGeste(parElement.get(e.id)?.rangee), cat, (rangee) => (etat.scene ? chancesEnVue(etat, rangee) : null))).map((e) => coupEnImage(etat, valeursAuxChances(etat, e), cat));
  const semaine = fenetre?.disposition === 'activitesEnMer';
  const embarque = !!p.voyage && voieDe(p.voyage.voie, cat).procedure !== 'route';
  const aBord = semaine || embarque ? bord(etat, semaine, p.voyage ? p.voyage.journees.length + 1 : null) : [];
  const enPanneau = semaine || fenetre?.disposition === 'voyage';
  const corps = fenetre ? [...corpsDeLaFenetre(etat, p, jetsDeLaFenetre(etat, p), enPanneau ? undefined : aBord[0]), ...(enPanneau ? aBord : [])] : [];
  const portes = choixPortes(corps);
  const reglages = new Set(gestesDeLaFenetre.filter((g) => g.reglage).map(idDuGeste));
  const ditParSonJet = corps.some((e) => e.type === 'jet' && e.combattant !== null && e.combattant === proprietaire);
  const testeurs = new Set([proprietaire, ...(bandeCourante(etat)?.participants ?? []).filter((r) => r.interactive !== false).map((r) => r.id)]);
  const etape = fenetre ? [fenetre.etape === fenetre.titre ? null : fenetre.etape, fenetre.proprietaire.genre === 'porteur' && !ditParSonJet ? fenetre.proprietaire.nom : null].filter((x): x is string => x !== null) : [];
  const enReglage = gestes.filter((g) => reglages.has(g.id) && !portes.has(g.id));
  const rangees = rangeesPosables(etat, gestesDeLaFenetre);
  return {
    'fenetre.titre': fenetre ? [ligne('titre', fenetre.titre)] : [],
    'fenetre.etape': etape.length ? [ligne('etape', etape.join(t('ecran.separateur')))] : [],
    'fenetre.corps': corps.map((e) => {
      const porteur = e.type === 'jet' && e.combattant !== null && testeurs.has(e.combattant) ? porteurParId(etat, e.combattant) : undefined;
      return porteur ? { ...e, reserves: reservesDuPorteur(porteur, 'test', chanceDisponible(porteur, acteursEnJeu(etat))) } : e;
    }),
    'fenetre.reglages': enReglage.map((g) => testeursEnVue(etat, g)),
    ...infirmerie(etat, enReglage),
    'fenetre.gestes': [...gestes.filter((g) => !reglages.has(g.id) && !portes.has(g.id)).map((g) => {
      const rangee = parElement.get(g.id)?.rangee;
      return g.type === 'bouton' && rangee ? { ...g, detail: nomEnVue(etat, rangee) } : g;
    }), ...choixDeLaRangee(rangees)],
    ...zonesDuTour(etat, c, fiche),
    'combat.actif': c?.actif && !c.fin && !etapeDuJeu?.meta?.incantation && !etapeDuJeu?.meta?.defense && !etapeDuJeu?.meta?.coup ? [actifDuCombat(etat, c.actif, rapides.length > 0)] : [],
    'combat.avis': c ? avisDuCombat(etat, c, fenetre !== null, cat) : [],
    'combat.apercu': c ? [apercuDe(etat, c)].flatMap((a) => (a === null ? [] : [a])) : [],
    'combat.offres': c ? offresDuCombat(etat, c) : [],
    'combat.rapides': rapides,
    'exploration.gestes': (fenetre ? [] : p.gestes?.liste ?? []).map((g, i): Bouton => ({
      type: 'bouton', id: `exploration/${i}`, libelle: g.libelle, jeu: { suite: g.gestes.map((x) => ({ type: x.verbe, args: x.args })) }, presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(g.refus ?? null, cat),
    })),
    ...zonesDuDialogue(p, fenetre !== null, cat),
    ...zonesDuCarnet(etat),
    ...zonesDuChapitre(etat, tenue?.cle),
    'groupe.heros': c ? [] : herosDuGroupe(etat, roster, fiche, nuitDesDormeurs(etat, p), !!p.carte, !fenetre && !partieEnCours(etat)),
    ...zonesDeLaFiche(etat, fiche),
    ...zonesDeLaCreation(etat, panneau && 'creation' in panneau ? panneau.creation : null, rangees),
    ...(panneau && 'compendium' in panneau ? zonesDuPanneauDuCompendium(panneau.compendium.session) : {}),
    ...zonesDeLaPartie(etat, roster, campagnes),
  };
}

/** Les zones de la conversation en cours (`Projection.conversation`), quand aucune fenêtre ne la suspend : son
 *  interlocuteur, sa réplique, et chaque réponse visible en bouton qui la choisit : son Test annoncé
 *  (`libelleDuTestAnnonce`), son libellé, puis son prix, refusée avec sa raison. */
function zonesDuDialogue(p: Projection, fenetreOuverte: boolean, cat: Catalogue): Pick<ZonesDeLEcran, 'dialogue.orateur' | 'dialogue.replique' | 'dialogue.reponses'> {
  const v = fenetreOuverte ? null : p.conversation;
  const dite = v && repliqueDite(v);
  return {
    'dialogue.orateur': v?.orateur ? [ligne('orateur', v.orateur.nom)] : [],
    'dialogue.replique': dite ? [ligne('replique', dite)] : [],
    'dialogue.reponses': (v?.reponses ?? []).map((r): Bouton => ({
      type: 'bouton', id: `reponse/${r.id}`, libelle: [r.test && libelleDuTestAnnonce(r.test, cat), avecLeMontant(r.label, r.prix)].filter(Boolean).join(' '),
      jeu: { type: r.geste.verbe, args: r.geste.args }, presse: false, focus: false, detail: null, touche: null, refus: humanizeRefus(r.refus ?? null, cat),
    })),
  };
}

/** Les zones qu'une suite remplit, chacune ajoutée à ce que l'écran montre déjà : les lignes du journal. */
export interface ZonesDeLaSuite {
  'journal.lignes': Ligne[];
}

/** Le ton d'un événement du journal de combat : le début d'un round en alerte ; un coup grave (Critique, mort) dit le
 *  camp qu'il frappe, celui du groupe en échec, l'autre en réussite. */
const tonDeLEvenement = (etat: Jeu, e: CombatEvent): Ton => {
  if (e.kind === 'round') return 'alerte';
  if (toneOf(e.kind) !== 'grave') return 'neutre';
  const frappe = e.targetId ?? e.actorId;
  return frappe && estDuGroupe(etat, frappe) ? 'echec' : 'reussite';
};

/** Le fait du tour `fait` se joue-t-il loin du groupe : rien n'y nomme sa compagnie, l'un de ses héros ou son lieu, et ce
 *  n'est pas un objectif de la partie. */
function seJoueAuLoin(s: Jeu, fait: FaitDuTour): boolean {
  if (fait.genre.startsWith('objectif-') && !('porteur' in fait && fait.porteur)) return false;
  const siens = new Set<unknown>([s.compagnieDuGroupe, ...s.party.map((h) => h.id), lieuDuGroupe(s)?.id].filter((x) => x !== undefined));
  const nomme = (x: unknown): boolean => (Array.isArray(x) ? x.some(nomme) : typeof x === 'object' && x !== null && 'id' in x && siens.has(x.id));
  return !Object.values(fait).some(nomme);
}

/** L'entrée `entree` se tait-elle au récit du groupe : des tirages, un Test, déjà lu à sa fenêtre ou joué d'office, un fait du tour qui se joue au loin, l'ordre donné, ce
 *  qui arrive, hors combat, à qui n'est pas des siens, ou au membre d'une autre compagnie. MyEdO/game#7827 ; MyEdO/game#7875 */
function horsDuRecit(s: Jeu, entree: EntreeDuJournal): boolean {
  if (entree.sorte === 'tour') return entree.fait.genre === 'ordre' || seJoueAuLoin(s, entree.fait);
  const place = entree.sorte === 'fait' ? placeDuHeros(s, entree.fait.cible) : undefined;
  return entree.sorte === 'tirages' || entree.sorte === 'jet' || (entree.sorte === 'fait' && !s.battle && entree.fait.camp !== 'groupe') || (!!place && compagnieDeLaPlace(s, place) !== s.compagnieDuGroupe);
}

const DES_SEULS: ReadonlySet<EntreeDuJournal['sorte']> = new Set(['de', 'dePose', 'jet']);
/** La ligne `l` ne dit que le dé d'un combattant que le groupe ne voit pas (`porteurEnVue`), ou celui d'un objet (`isInanimate`). */
function deQuiNeSeLitPas(etat: Jeu, l: LigneDuJournal): boolean {
  if (l.de !== 'combat' || !DES_SEULS.has(l.evenement.entree.sorte) || l.evenement.actorId === undefined) return false;
  const qui = porteurEnVue(etat, l.evenement.actorId) && porteurParId(etat, l.evenement.actorId);
  return !qui || (isInanimate(qui) && !isVehicle(qui));
}

/** L'entrée `e` dit-elle une prose de donnée ou de campagne ? */
const estUneProse = (e: EntreeDuJournal): boolean => e.sorte === 'narration' || (e.sorte === 'donnee' && e.detail?.nature === 'prose');

/** Les lignes que le journal ajoute, numérotées à la suite des `avant` lignes déjà écrites : une par événement, son
 *  ton dit ce qu'il pèse ; les sous-lignes d'un événement (`detail`) vont au détail de la ligne qui les précède dans
 *  l'appel, montré à la demande, comme les tirages d'une entrée (`detailDeLEntree`) et les chiffres d'un dé dit en bref (`deEnBref`) ; le début d'un round, à son rang
 *  sous `journal/round/`. Un événement sans texte (`texteAuJournal`), ou le seul dé de qui le groupe ne voit pas ou d'un objet (`deQuiNeSeLitPas`), n'en écrit aucune. Chaque jour de jeu s'ouvre sur sa date, en
 *  alerte, dès qu'une ligne s'écrit un autre jour que `veille` (le jour de la dernière ligne déjà écrite, `null` avant
 *  la première) ; `jour` est celui de la dernière ligne de l'appel. */
export function lignesDuJournal(etat: Jeu & { readonly catalogue?: Catalogue }, avant: number, journal: readonly LigneDuJournal[], veille: number | null): { lignes: Ligne[]; jour: number | null } {
  let jour = veille;
  const lignes = journal.reduce<Ligne[]>((lignes, l, i) => {
    const entree = l.de === 'journal' ? l.entree : l.evenement.entree;
    const texte = texteAuJournal(entree, etat, catalogueDu(etat));
    if (!texte || deQuiNeSeLitPas(etat, l)) return lignes;
    const precedente = lignes[lignes.length - 1] as Ligne | undefined;
    if (l.de === 'combat' && l.evenement.kind === 'detail' && precedente) {
      const sous = redigerSansRattache(entree, catalogueDu(etat));
      return [...lignes.slice(0, -1), { ...precedente, detail: precedente.detail === null ? sous : `${precedente.detail}\n${sous}` }];
    }
    const ce = dayIndex(l.heure);
    const date = ce === jour ? [] : [{ ...ligne(`journal/jour/${ce}`, formatJourImperial(l.heure, catalogueDu(etat)), 'alerte'), ...sensDeLaDate(toDate(l.heure, catalogueDu(etat)), catalogueDu(etat), { semaine: true }) }];
    jour = ce;
    const bref = deEnBref(entree, catalogueDu(etat));
    const id = l.de === 'combat' && l.evenement.kind === 'round' ? `journal/round/${avant + i}` : `journal/${avant + i}`;
    return [...lignes, ...date, {
      ...ligne(id, bref ?? texte, l.de === 'journal' ? 'neutre' : tonDeLEvenement(etat, l.evenement), bref === null ? proseDeLaRangee(entree) ?? detailDeLEntree(entree, catalogueDu(etat)) : texte),
      ...(horsDuRecit(etat, entree) ? { horsRecit: true as const } : {}),
      ...(estUneProse(entree) ? { markdown: true as const } : {}),
    }];
  }, []);
  return { lignes, jour };
}
