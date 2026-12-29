/**
 * LE SIÈGE D'UNE PLACE AU TOUR DE CAMPAGNE (MyEdO/game#7708) : qui met le siège, ce que la clôture du tour fait des vivres, de la faim et du camp, et la reddition,
 * offerte, exigée ou arrachée par la faim. AA 04 l.319-321 ; ADE II 08 l.56 ; EERC 102 l.45
 */
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RaisonDuRefus, SuiteDUnSiege } from '../engine/journal';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine, minutesParSemaine } from '../engine/clock';
import { auxPostes, nombreDHommes, troupesDe } from '../engine/effectifs';
import { cranEntre, relationsDe } from '../engine/factions';
import { toBrass } from '../engine/money';
import { testDeRegle } from '../engine/reglesChiffrees';
import {
  CONDITIONS_DE_REDDITION,
  consent,
  JOURS_SANS_VIVRES,
  mortsAuCamp,
  rationsDe,
  vivresApres,
  type ConditionDeReddition,
  type VivresDUnePlace,
} from '../engine/siegeDUnePlace';
import { peutTenter, testValue } from '../engine/skills';
import { cibleDuTesteur } from '../engine/conditions';
import { cibleDuTest, drDesCentDes, estJete } from '../engine/tests';
import { currentSeason } from '../engine/travelStages';
import { garanti } from '../lib/garanti';
import { battleRng } from './battleRng';
import { connaitLesPrisonniers, puiserALaVille, toucherLaRancon } from './captifs';
import { oppositionDeLEtape } from './cascade';
import { confierLaSuite, sequenceEnAttente } from './effets/suites';
import { avecLaCompagnie, compagnieParId, designeLaCompagnie, estDUnJoueur, logesQuiRestent, membresDebout } from './compagnies';
import { ecrireAuLieu } from './etatsDesLieux';
import { chefDuPoste, mettreSurPied, perdreDesHommes } from './garde';
import { constaterAuLieu } from './humeurDesLieux';
import { installerLeReserviste, logerLaCompagnieASonLieu } from './lieuDeLaReserve';
import { spawnEnemy } from './monde/spawn';
import {
  bouchesDuLieu,
  campQuiEnferme,
  commandantDeLaGarnison,
  hommesANourrir,
  meneurDuCamp,
  placeAssiegee,
  REGLE_DU_SIEGE,
  resistanceDeLaPlace,
  type PlaceAssiegee,
} from './placeAssiegee';
import { passerALaFaction, prendreDeForce } from './priseDuLieu';
import { chasserLaGarnison } from './prisonniers';
import { refuserGeste } from './refusVisible';
import { monoStep, openSequence, sourceDeLaGraine } from './rollSeam';
import { soldeDuJour } from './soldeDesTroupes';
import { refusDAgir } from './sortDesCaptifs';
import { jetSansPorteur } from './testSansFenetre';
import { gouvernementEnPlace, villeDe } from './villes';
import { designeLeLieu, placeById } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Les semaines de solde de la garnison que le vainqueur tire du pillage. Valeur maison. */
const SEMAINES_DE_PILLAGE = 4;

const dire = (get: Get, lieu: IdDeLieu, suite: SuiteDUnSiege): void => {
  const s = get();
  s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'siege-d-une-place', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), ...suite } });
};

/** Écrit les vivres `vivres` du lieu `lieu`, absents quand ils sont pleins et libres : SEUL écrivain d'`EtatDesPostes.vivres`. */
const ecrireLesVivres = (get: Get, set: Set, lieu: IdDeLieu, vivres: VivresDUnePlace | undefined): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => {
    const { vivres: _vivres, ...reste } = e ?? {};
    return vivres ? { ...reste, vivres } : reste;
  });

/** Pose ou retire le siège de la compagnie `id` (`Compagnie.assiege`), à cette minute s'il commence. */
const marquerLeSiege = (get: Get, set: Set, id: IdDeCompagnie, assiege: boolean): void => {
  if ((compagnieParId(get(), id)?.assiege !== undefined) === assiege) return;
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, ({ assiege: _assiege, ...c }) => (assiege ? { ...c, assiege: s.gameTime } : c)) }));
};

/** La compagnie `id`, qui entre au lieu où elle se tient, y met le siège si sa garde la combattrait (`placeAssiegee`). AA 04 l.319 */
export function mettreLeSiege(get: Get, set: Set, id: IdDeCompagnie): void {
  const { lieu } = garanti(compagnieParId(get(), id)?.position, id, 'lieu de la compagnie');
  if (placeAssiegee(get(), lieu)?.camps.some((camp) => camp.some((c) => c.id === id))) marquerLeSiege(get, set, id, true);
}

/** La faction qui prend la place pour le camp de `meneur` : la sienne, sinon la première des siens. PUR. */
const factionDuCamp = (camp: PlaceAssiegee['camps'][number], meneur: PlaceAssiegee['garde']) => meneur.faction ?? camp.find((c) => c.faction !== undefined)?.faction;

/** Le camp qui enferme la place `p`, celle qui y parle, et la faction qui la prendrait ; `undefined` : nul ne l'enferme, ou nulle faction ne la prendrait. PUR. */
function vainqueurDuSiege(s: EnJeu, p: PlaceAssiegee) {
  const camp = campQuiEnferme(s, p);
  const meneur = camp && meneurDuCamp(s, camp);
  const faction = meneur && factionDuCamp(camp, meneur);
  return faction === undefined ? undefined : { camp: camp!, meneur: meneur!, faction };
}

/** La condition `condition` se traite-t-elle entre l'assiégeant `meneur` et la garde de `p` : hors de la libre sortie, l'un et l'autre font des prisonniers
 *  (`connaitLesPrisonniers`). PUR. */
const seTraite = (s: EnJeu, { garde }: PlaceAssiegee, meneur: PlaceAssiegee['garde'], condition: ConditionDeReddition): boolean =>
  condition === 'libreSortie' || (connaitLesPrisonniers(s, garde) && connaitLesPrisonniers(s, meneur));

/** L'assiégeant `meneur` accepte-t-il que la garde de `p` se rende à `condition` : un joueur, toujours ; l'IA, la libre sortie tant qu'il reste des vivres et qu'ils ne sont pas
 *  en guerre, et ce qui se traite (`seTraite`). PUR. Valeur maison. */
const accepte = (s: EnJeu, p: PlaceAssiegee, meneur: PlaceAssiegee['garde'], condition: ConditionDeReddition): boolean =>
  seTraite(s, p, meneur, condition) && (condition !== 'libreSortie' || estDUnJoueur(meneur)
    || (!s.postesDesLieux[p.lieu]?.vivres?.faim && cranEntre(relationsDe(s), meneur, p.garde) !== 'guerre'));

/** Les conditions auxquelles la garde de `p` se rendrait au camp `camp` de `meneur`, à `menace` jours de vivres en moins, de la plus douce à la plus dure. PUR. */
const consenties = (s: EnJeu, p: PlaceAssiegee, { camp, meneur }: Pick<NonNullable<ReturnType<typeof vainqueurDuSiege>>, 'camp' | 'meneur'>, menace = 0): ConditionDeReddition[] => {
  const resistance = resistanceDeLaPlace(s, p, camp) - menace;
  return CONDITIONS_DE_REDDITION.filter((c) => consent(resistance, c) && seTraite(s, p, meneur, c));
};

/** La place `p` tombe sans assaut au camp qui l'enferme, à `condition`, absente : sa garnison affamée se disperse. La garnison part, ou est prise (`chasserLaGarnison`) ;
 *  au pillage, la caisse de la ville paie au meneur `SEMAINES_DE_PILLAGE` semaines de sa solde, ce qu'elle a au plus, et ses habitants s'en souviennent (constat `pille`) ; les
 *  compagnies de son camp quittent la place en vaincues. EERC 102 l.45 ; EER 071 l.33 */
function livrerLaPlace(get: Get, set: Set, p: PlaceAssiegee, condition?: ConditionDeReddition): void {
  const s = get();
  const { lieu, garde, defenseurs } = p;
  const { camp, meneur, faction } = garanti(vainqueurDuSiege(s, p), lieu, 'vainqueur du siège');
  const par = designeLaCompagnie(s, meneur.id);
  dire(get, lieu, condition ? { suite: 'rendue', condition, par } : { suite: 'dispersee', par });
  if (condition === 'pillage') {
    const g = gouvernementEnPlace(s, garanti(placeById(s.worldMap!, lieu), lieu, 'place prise'));
    const cat = catalogueDu(s);
    const butin = g ? Math.min(villeDe(s, lieu, g).caisse, toBrass(soldeDuJour({ effectif: auxPostes(garde.effectif!, ['garnison']) }, cat)) * joursParSemaine(cat) * SEMAINES_DE_PILLAGE) : 0;
    if (g && butin > 0 && puiserALaVille(get, set, lieu, g, butin)) toucherLaRancon(get, set, { lieu, gardien: meneur.id }, butin);
    constaterAuLieu(get, set, lieu, 'pille');
  }
  mettreSurPied(get, set, lieu, [garde.id]);
  (condition ? passerALaFaction : prendreDeForce)(get, set, { lieu }, faction, camp.map((c) => c.id));
  chasserLaGarnison(get, set, garde.id, lieu, condition === 'prisonniers' || condition === 'pillage');
  const partent = defenseurs.map((c) => c.id);
  set((x: Jeu) => ({ compagnies: x.compagnies.map((c) => (partent.includes(c.id) ? { ...c, vaincue: true as const } : c)) }));
  for (const c of p.camps.flat()) marquerLeSiege(get, set, c.id, false);
  const { rations } = get().postesDesLieux[lieu]?.vivres ?? {};
  ecrireLesVivres(get, set, lieu, rations === undefined ? undefined : { rations });
}

/** Le chef de la garnison de la place `p`, en fiche : le héros qui la commande, `joue`, ou un homme du profil de son chef, sinon de ses rangs. PUR. */
export function capitaine(s: EnJeu, { lieu, garde }: Pick<PlaceAssiegee, 'lieu' | 'garde'>): { heros: Combatant; joue: boolean } {
  const chef = chefDuPoste(s, lieu, 'garnison');
  const heros = chef?.heros && s.compagnies.filter((c) => c.position?.lieu === lieu).flatMap((c) => membresDebout(s, c.id)).find((h) => h.id === chef.heros!.id);
  if (heros) return { heros, joue: true };
  const ref = chef && !chef.heros && chef.vacantDepuis === undefined ? chef.id : garanti(troupesDe(auxPostes(garde.effectif!, ['garnison']))[0] ?? troupesDe(garde.effectif)[0], lieu, 'homme de la garde').id;
  return { heros: spawnEnemy({ ref }, `capitaine-${lieu}`, undefined, sourceDeLaGraine, undefined, catalogueDu(s)), joue: false };
}

/** Le Test qui retient la garnison affamée du lieu `lieu` (`JOURS_SANS_VIVRES`) : réussi, elle tient autant de jours que son DR `sl` ; raté, elle se rend prisonnière à qui en fait,
 *  sinon se disperse (`livrerLaPlace`). ADE II 08 l.56 */
function jugerLaFaim(get: Get, set: Set, lieu: IdDeLieu, { success, sl }: { success: boolean; sl: number }): void {
  const s = get();
  const p = placeAssiegee(s, lieu);
  const vivres = s.postesDesLieux[lieu]?.vivres;
  const vainqueur = p && vainqueurDuSiege(s, p);
  if (!vivres?.faim || !vainqueur) return;
  if (!success) return livrerLaPlace(get, set, p, seTraite(s, p, vainqueur.meneur, 'prisonniers') ? 'prisonniers' : undefined);
  ecrireLesVivres(get, set, lieu, { ...vivres, tenueJusquA: dayIndex(s.gameTime) + sl });
  dire(get, lieu, { suite: 'retenue', jours: sl });
}

/** L'étape du Test qui retient la garnison affamée, que jette le héros `heros` qui la commande. */
const etapeDeLaFaim = (s: EnJeu, lieu: IdDeLieu, heros: Combatant) => {
  const cat = catalogueDu(s);
  const { skill, difficulty } = testDeRegle(REGLE_DU_SIEGE.id, 'retenir', cat);
  return garanti(monoStep({
    id: `faim-${lieu}`, kind: 'faimDeLaGarnison', label: dataLabel(garanti(placeById(s.worldMap!, lieu), lieu, 'place affamée').label), difficulty, stake: derivedStake(REGLE_DU_SIEGE, cat),
    test: { skill }, groupe: { membres: [heros] }, meta: { lieu, differeLaSuite: true },
  }, cat), lieu, 'Test qui retient la garnison');
};

const titre = (s: EnJeu): string => garanti(entreeDe('regles', REGLE_DU_SIEGE.id, catalogueDu(s)), REGLE_DU_SIEGE.id, 'règle du siège').label;

/** La maladie prend les hommes en nombre des compagnies `assiegeantes` du lieu `lieu` pour chaque semaine entière de siège finie depuis la minute `debut` (`mortsAuCamp`). AA 04 l.319 */
function souffrirAuCamp(get: Get, set: Set, lieu: IdDeLieu, assiegeantes: PlaceAssiegee['garde'][], debut: number): void {
  const { gameTime } = get();
  const cat = catalogueDu(get());
  for (const { id } of assiegeantes) {
    const c = garanti(compagnieParId(get(), id), id, 'compagnie du camp');
    const semainesA = (t: number) => Math.floor(Math.max(0, t - c.assiege!) / minutesParSemaine(cat));
    const [perte] = perdreDesHommes(get, set, [id], mortsAuCamp(nombreDHommes(c.effectif), semainesA(gameTime) - semainesA(debut), currentSeason(gameTime, cat) === 'hiver'));
    if (perte) dire(get, lieu, { suite: 'maladie', par: designeLaCompagnie(get(), id), hommes: perte.hommes });
  }
}

/** Ce qu'est devenu, à la clôture d'un tour parti à la minute `debut`, le siège du lieu clos `lieu` : ses sièges posés ou levés (`marquerLeSiege`), ses vivres mangés ou refaits
 *  (`vivresApres`), ses routes fermées ou rouvertes (`campQuiEnferme`), la maladie du camp (`souffrirAuCamp`), puis la reddition que l'IA conclut, ou qu'elle fait savoir au joueur
 *  qui l'assiège (`offre`). Rend le héros qui doit retenir sa garnison affamée. */
function tenirLeSiege(get: Get, set: Set, lieu: IdDeLieu, debut: number): Combatant | undefined {
  const jours = dayIndex(get().gameTime) - dayIndex(debut);
  const p = placeAssiegee(get(), lieu);
  const assiegeantes = p?.camps.flat() ?? [];
  for (const { id, position } of get().compagnies) if (position?.lieu === lieu) marquerLeSiege(get, set, id, assiegeantes.some((c) => c.id === id));
  const avant = get().postesDesLieux[lieu]?.vivres;
  const vainqueur = p && campQuiEnferme(get(), p);
  if (!avant && !vainqueur) return void (p && souffrirAuCamp(get, set, lieu, assiegeantes, debut));
  const hommes = hommesANourrir(get(), lieu);
  const { enfermee: _enfermee, ...apres } = vivresApres(avant, { hommes, bouches: bouchesDuLieu(get(), lieu, p?.defenseurs ?? []), jours }) ?? { rations: rationsDe(undefined, hommes) };
  const presentes = get().compagnies.filter((c) => c.position?.lieu === lieu && !assiegeantes.some((a) => a.id === c.id)).map((c) => c.id);
  if (!vainqueur) {
    const { rations } = apres;
    ecrireLesVivres(get, set, lieu, rations < rationsDe(undefined, hommes) ? { rations } : undefined);
    if (avant?.enfermee) dire(get, lieu, { suite: 'liberee' });
    if (avant?.faim) for (const id of presentes) logerLaCompagnieASonLieu(get, set, id);
    if (p) souffrirAuCamp(get, set, lieu, assiegeantes, debut);
    return undefined;
  }
  ecrireLesVivres(get, set, lieu, { ...apres, enfermee: true });
  constaterAuLieu(get, set, lieu, 'assiege');
  if (!avant?.enfermee) dire(get, lieu, { suite: 'enfermee', par: designeLaCompagnie(get(), meneurDuCamp(get(), vainqueur).id) });
  if (apres.faim && !avant?.faim) {
    dire(get, lieu, { suite: 'affamee' });
    for (const id of presentes) quitterLeLogement(get, set, id);
  }
  souffrirAuCamp(get, set, lieu, assiegeantes, debut);
  return traiterOuTenir(get, set, lieu);
}

/** La garnison enfermée du lieu `lieu` se rend, ou tient : sans joueur qui la commande (`commandantDeLaGarnison`), elle se rend à l'IA à la première condition où l'un et l'autre
 *  s'accordent (`consenties`, `accepte`), et dit au joueur la plus dure qu'elle accepterait (`VivresDUnePlace.offre`) ; affamée depuis `JOURS_SANS_VIVRES` jours, et plus retenue, son
 *  chef la retient au Test (`jugerLaFaim`), rendu s'il est un héros. ADE II 08 l.56 */
function traiterOuTenir(get: Get, set: Set, lieu: IdDeLieu): Combatant | undefined {
  const s = get();
  const p = placeAssiegee(s, lieu);
  const vainqueur = p && vainqueurDuSiege(s, p);
  if (!vainqueur) return undefined;
  const vivres = s.postesDesLieux[lieu]!.vivres!;
  if (!commandantDeLaGarnison(s, lieu)) {
    const conditions = consenties(s, p, vainqueur);
    if (!estDUnJoueur(vainqueur.meneur)) {
      const accord = conditions.find((c) => accepte(s, p, vainqueur.meneur, c));
      if (accord) return void livrerLaPlace(get, set, p, accord);
    } else {
      const offre = conditions[conditions.length - 1];
      const { offre: dite, ...sans } = vivres;
      if (offre !== dite) ecrireLesVivres(get, set, lieu, offre ? { ...sans, offre } : sans);
      if (offre && offre !== dite) dire(get, lieu, { suite: 'consent', condition: offre });
    }
  }
  if ((vivres.faim ?? 0) < JOURS_SANS_VIVRES || (vivres.tenueJusquA ?? -1) >= dayIndex(s.gameTime)) return undefined;
  const { heros, joue } = capitaine(s, p);
  if (joue) return heros;
  const { skill, difficulty } = testDeRegle(REGLE_DU_SIEGE.id, 'retenir', catalogueDu(s));
  jugerLaFaim(get, set, lieu, jetSansPorteur(get, { skill }, testValue(heros, { skill }, undefined, catalogueDu(s)), difficulty, battleRng()));
  return undefined;
}

/** Chaque membre logé de la compagnie `id` quitte son logement, sauf qui y reste (`logesQuiRestent`). MyEdO/game#5906 */
export function quitterLeLogement(get: Get, set: Set, id: IdDeCompagnie): void {
  const c = compagnieParId(get(), id);
  if (!c) return;
  const restent = logesQuiRestent(c);
  const partent = c.reserve.filter((m) => m.lieu && !restent.has(m.heros.id)).map((m) => m.heros.id);
  if (partent.length) installerLeReserviste(get, set, partent, undefined, 'toutes');
}

/** Les sièges du monde à la clôture d'un tour parti à la minute `debut` (`tenirLeSiege`), sous la règle `affamer-une-place`, les Tests des héros qui retiennent leur garnison en une séquence. */
export function tenirLesSieges(get: Get, set: Set, debut: number): void {
  const steps = (get().worldMap?.places ?? []).flatMap((p) => {
    const heros = p.assaut ? tenirLeSiege(get, set, p.id, debut) : undefined;
    return heros ? [etapeDeLaFaim(get(), p.id, heros)] : [];
  });
  if (steps.length) openSequence(get, set, { title: titre(get()), purpose: 'test', steps });
}

/** Ce qui refuse à la compagnie `id` de sommer la place où elle est de se rendre à `condition` : un combat ou une rencontre ; elle ne parle pas pour le camp qui l'enferme ; nulle faction
 *  à qui la livrer ; un joueur commande la garnison ; l'une ou l'autre ne fait pas de prisonniers ; ou, sans que la garnison y consente, une sommation de la semaine ou nul debout pour
 *  la faire ; `null` : elle somme. PUR. EERC 102 l.45 */
export function refusDeSommer(s: EnJeu, id: IdDeCompagnie, condition: ConditionDeReddition): RaisonDuRefus | null {
  const refus = refusDAgir(s, id);
  if (refus) return refus;
  const c = compagnieParId(s, id)!;
  const p = c.position ? placeAssiegee(s, c.position.lieu) : undefined;
  const camp = p && campQuiEnferme(s, p);
  if (!p || !camp || meneurDuCamp(s, camp).id !== id) return { motif: 'nAssiegePas', compagnie: dataLabel(c.label) };
  const vainqueur = vainqueurDuSiege(s, p);
  if (!vainqueur) return { motif: 'sansFactionQuiPrenne' };
  if (commandantDeLaGarnison(s, p.lieu)) return { motif: 'garnisonCommandee' };
  if (!seTraite(s, p, c, condition)) return { motif: 'neFaitPasDePrisonniers' };
  if (yConsent(s, p.lieu, condition)) return null;
  const { sommee } = s.postesDesLieux[p.lieu]?.vivres ?? {};
  if (sommee !== undefined && s.gameTime - sommee < minutesParSemaine(catalogueDu(s))) return { motif: 'sommationRecente' };
  return membresDebout(s, id).length ? null : { motif: 'chefAbsent', compagnie: dataLabel(c.label) };
}

/** Ce qui refuse à la compagnie `id` de rendre la place où elle est à `condition` : un combat ou une rencontre ; elle n'en commande pas la garnison (`commandantDeLaGarnison`) ; nul ne
 *  l'enferme ; ou l'assiégeant n'en veut pas (`accepte`) ; `null` : elle la rend. PUR. EER 071 l.33 */
export function refusDeRendre(s: EnJeu, id: IdDeCompagnie, condition: ConditionDeReddition): RaisonDuRefus | null {
  const refus = refusDAgir(s, id);
  if (refus) return refus;
  const c = compagnieParId(s, id)!;
  if (!c.position || commandantDeLaGarnison(s, c.position.lieu)?.id !== id) return { motif: 'lieuNonCommande', compagnie: dataLabel(c.label) };
  const p = placeAssiegee(s, c.position.lieu);
  const vainqueur = p && vainqueurDuSiege(s, p);
  if (!vainqueur) return { motif: 'placeLibre' };
  if (!seTraite(s, p, vainqueur.meneur, condition)) return { motif: 'neFaitPasDePrisonniers' };
  return accepte(s, p, vainqueur.meneur, condition) ? null : { motif: 'conditionRefusee' };
}

/** La garnison du lieu `lieu` se rendrait-elle à `condition` à qui l'enferme, sans Test. PUR. */
export function yConsent(s: EnJeu, lieu: IdDeLieu, condition: ConditionDeReddition): boolean {
  const p = placeAssiegee(s, lieu);
  const vainqueur = p && vainqueurDuSiege(s, p);
  return !!vainqueur && consenties(s, p, vainqueur).includes(condition);
}

/** La compagnie qui parle pour le camp qui enferme le lieu `lieu` (`vainqueurDuSiege`) ; `undefined` : nul ne l'enferme. PUR. */
export function assiegeantDuLieu(s: EnJeu, lieu: IdDeLieu): IdDeCompagnie | undefined {
  const p = placeAssiegee(s, lieu);
  return p && vainqueurDuSiege(s, p)?.meneur.id;
}

/** La sommation de la place `p` par la compagnie `compagnie` à `condition` : son Test d'Intimidation, et le Calme du capitaine, à sa valeur `base`. PUR. LDB 09 l.273 */
export function epreuveDeSommation(s: EnJeu, compagnie: IdDeCompagnie, p: PlaceAssiegee, condition: ConditionDeReddition) {
  const cat = catalogueDu(s);
  const [sommer, tenirBon] = (['sommer', 'tenir-bon'] as const).map((cle) => testDeRegle(REGLE_DU_SIEGE.id, cle, cat));
  return {
    tenirBon, base: testValue(capitaine(s, p).heros, { skill: tenirBon.skill }, undefined, cat),
    etape: garanti(monoStep({
      id: `sommation-${p.lieu}`, kind: 'sommation', label: dataLabel(garanti(placeById(s.worldMap!, p.lieu), p.lieu, 'place sommée').label), difficulty: sommer.difficulty, stake: derivedStake(REGLE_DU_SIEGE, cat),
      test: { skill: sommer.skill }, groupe: { membres: membresDebout(s, compagnie) }, meta: { lieu: p.lieu, reddition: condition },
    }, cat), p.lieu, 'Test de sommation'),
  };
}

/** Les chances, en pour cent, que le plus apte de la compagnie `compagnie` fasse céder la place du lieu `lieu` à `condition` (`jugerLaSommation`). PUR. */
export function chancesDeSommer(s: EnJeu, compagnie: IdDeCompagnie, lieu: IdDeLieu, condition: ConditionDeReddition): number {
  const p = placeAssiegee(s, lieu);
  const vainqueur = p && vainqueurDuSiege(s, p);
  if (!vainqueur) return 0;
  const cat = catalogueDu(s);
  const { tenirBon, base } = epreuveDeSommation(s, compagnie, p, condition);
  const sommer = testDeRegle(REGLE_DU_SIEGE.id, 'sommer', cat);
  const siens = drDesCentDes(cibleDuTest(base, tenirBon.difficulty), cat);
  const consent = new Map<number, boolean>();
  const cede = (menace: number) => {
    if (!consent.has(menace)) consent.set(menace, menace > 0 && consenties(s, p, vainqueur, menace).includes(condition));
    return consent.get(menace)!;
  };
  return Math.max(0, ...membresDebout(s, compagnie).filter((h) => peutTenter(h, { skill: sommer.skill }, cat)).map((h) => {
    const des = drDesCentDes(cibleDuTesteur(h, { skill: sommer.skill }, sommer.difficulty, cat), cat);
    return Math.round(des.reduce((n, dr) => n + siens.filter((contre) => cede(dr - contre)).length, 0) / 100);
  }));
}

/** L'issue de la sommation `step` : gagnée, chaque DR net vaut à la garnison un jour de vivres en moins, et elle se rend si elle y consent alors ; sinon elle refuse, fait `refus`.
 *  LDB 09 l.273 ; valeur maison */
function jugerLaSommation(get: Get, set: Set, step: CascadeStep): void {
  const s = get();
  const lieu = garanti(step.meta?.lieu, step.id, 'place sommée');
  const condition = garanti(step.meta?.reddition, step.id, 'condition de la sommation');
  const p = placeAssiegee(s, lieu);
  const vainqueur = p && vainqueurDuSiege(s, p);
  if (!vainqueur) return;
  const jet = garanti(step.result, step.id, 'jet de la sommation');
  const gagne = jet.success && !(estJete(jet) && jet.statuQuo);
  const menace = gagne ? (estJete(jet) ? oppositionDeLEtape(step, jet)?.netSL : undefined) ?? jet.sl : 0;
  if (gagne && consenties(s, p, vainqueur, menace).includes(condition)) return livrerLaPlace(get, set, p, condition);
  dire(get, lieu, { suite: 'refus', condition, par: designeLaCompagnie(s, vainqueur.meneur.id) });
}

/** Les verbes d'une reddition. */
export function creerActionsDuSiege(get: Get, set: Set) {
  return {
    sommerLaPlace: (compagnie: IdDeCompagnie, condition: ConditionDeReddition) => {
      const s = get();
      const refus = refusDeSommer(s, compagnie, condition);
      if (refus) return void refuserGeste(get, set, refus);
      const p = placeAssiegee(s, compagnieParId(s, compagnie)!.position!.lieu)!;
      if (yConsent(s, p.lieu, condition)) return livrerLaPlace(get, set, p, condition);
      const { etape, tenirBon, base } = epreuveDeSommation(s, compagnie, p, condition);
      ecrireLesVivres(get, set, p.lieu, { ...garanti(s.postesDesLieux[p.lieu]?.vivres, p.lieu, 'vivres de la place'), sommee: s.gameTime });
      openSequence(get, set, { title: titre(s), purpose: 'test', steps: [{
        ...etape, meta: { ...etape.meta, opposed: {
          test: { skill: tenirBon.skill }, aT: { ...jetSansPorteur(get, { skill: tenirBon.skill }, base, tenirBon.difficulty, battleRng()), base }, attackerName: garanti(etape.label, etape.id, 'nom de la place'), difficulty: DIFFICULTE_PAR_DEFAUT,
        } },
      }] });
    },
    rendreLaPlace: (compagnie: IdDeCompagnie, condition: ConditionDeReddition) => {
      const s = get();
      const refus = refusDeRendre(s, compagnie, condition);
      if (refus) return void refuserGeste(get, set, refus);
      livrerLaPlace(get, set, placeAssiegee(s, compagnieParId(s, compagnie)!.position!.lieu)!, condition);
    },
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare. */
export const GENRES_D_ETAPE = ['faimDeLaGarnison', 'sommation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test qui retient une garnison affamée (`jugerLaFaim`). ADE II 08 l.56 */
    faimDeLaGarnison: (get, set, step) => jugerLaFaim(get, set, garanti(step.meta?.lieu, step.id, 'place affamée'), garanti(step.result, step.id, 'jet du capitaine')),
    /** La sommation d'une place (`jugerLaSommation`). LDB 09 l.273 */
    sommation: (get, set, step) => jugerLaSommation(get, set, step),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** Les sièges du tour (`tenirLesSieges`) — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, elle s'y confie. MyEdO/game#7708 */
    tenirLesSieges: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : tenirLesSieges(get, set, get().tourDeCampagne!.debut)),
  },
} satisfies FragmentDeTables;
