import { lieuxParDistance } from '../mesureDesRoutes';
import { possessionNeuve } from '../../engine/possessionGrants';
import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie, IdDeProfil } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { CompagnieDeDepart } from '../worldMap';
import { lieuDeLaFaction, relationsDe, estAllieDe } from '../../engine/factions';
import { activityById } from '../../engine/activities';
import { maxBy } from '../../engine/pick';
import { ciblesDuGrief, griefsDuMonde } from '../griefs';
import type { GriefDetenu } from '../griefs';
import { patchDesGriefs } from '../monde/carrier';
import { dureeEnJours, MINUTES_PER_DAY } from '../../engine/clock';
import {
  avecLaCompagnie,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  enLice,
  membresDebout,
  compagniesAuComplet,
  leveeAuPlafond,
  changerLaCompagnie,
} from '../compagnies';
import { designeLeLieu, regionDe } from '../worldMap';
import { logerLaCompagnieASonLieu } from '../lieuDeLaReserve';
import { dieStep } from '../etapesSansTest';
import { idDansLaSequence, sourceDeLaGraine } from '../rollSeam';
import { garanti } from '../../lib/garanti';
import { applyEffects } from '../effets/effets';
import { cloturer } from '../effets/suites';
import { nePeutPasDifferer } from '../effets/marche';
import { runCascadeImmediate } from '../piloteDeCascade';
import type { OptionsDeCreationDeCompagnie } from '../compositionDuGroupe';
import { engagerLEffectifDeDepart } from '../piloteDesCompagnies';
import { jouerLesOpsDuTour } from '../opsDuTour';
import { remettreALaCompagnie, tableauLePlusProche } from '../justiceFlow';
import { equipesAEnvoyer, partirEnEquipe } from '../equipes';
import { graineDuTirage } from '../battleRng';
import type { Cloture, Suite } from '../pendings/cloture';
import { t } from '../../i18n';
import { catalogueDu } from '../../engine/catalogueDu';
import { apresLesPertes, nombreDHommes, reunis } from '../../engine/effectifs';
import { hommesAMobiliser } from '../garde';
import { ecrireLaFranche, louerDesLeDepart, seLouent } from '../franches';
import { seBattent } from '../hostilites';
import { ajouterLaPossession } from '../possessionsFlow';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import { creerUneCompagnie, rallierAuLieu, departsDe, departDeLaFaction } from './departs';
import { armeUnNavire } from './compagnies';
import { leveesDu } from './reglage';
import { journaliser, avecLeTour } from './journal';
import { moisPasse } from '../politiques';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { conditionCtxDe } from '../bourseFlow';
import { dechueDuSiege } from '../pretentions';

/** Pose au lieu `lieu` la compagnie `label` du profil `profil`, ralliée à la faction `faction`, et rend son id : créée sous
 *  son profil et selon `o` (`creerUneCompagnie`, `OptionsDeCreationDeCompagnie`), posée à son lieu et ralliée à sa faction
 *  (`rallierAuLieu`), engagée à son effectif (`engagerLEffectifDeDepart`) ou formée du seul héros `transfuge`, pris où il
 *  est (`remettreALaCompagnie`), les engins et les véhicules de son profil à son premier membre
 *  (`ProfilDeCompagnie.engins`, MyEdO/game#7632 ; `vehicules`, MyEdO/game#7625), ses navires à quai (MyEdO/game#8024),
 *  puis logée à son lieu (`logerLaCompagnieASonLieu`). `louee` : elle se loue, avec ses `hommes`, son contrat finit dans
 *  `franche` semaines, 0 : elle est libre, sans faction ; son premier membre en est le capitaine (MyEdO/game#7860). Geste
 *  UNIQUE de la pose de départ et de la levée. MyEdO/game#5959 */
function poserUneCompagnie(get: Get, set: Set, label: string, profil: IdDeProfil, faction: Id<'faction'> | undefined, lieu: IdDeLieu, o: OptionsDeCreationDeCompagnie = {}, transfuge?: string, louee?: Pick<CompagnieDeDepart, 'franche' | 'hommes'>): IdDeCompagnie {
  const franche = louee?.franche;
  const id = creerUneCompagnie(get, set, label, profil, o);
  rallierAuLieu(get, set, id, faction, lieu);
  if (franche !== undefined) louerDesLeDepart(get, set, id, franche, louee?.hommes);
  if (transfuge === undefined) engagerLEffectifDeDepart(get, set, id, get().profilsDeCompagnie[profil]);
  else remettreALaCompagnie(get, set, transfuge, id);
  const [chef] = effectifDeLaCompagnie(get(), id);
  if (chef && franche !== undefined) ecrireLaFranche(set, id, (f) => ({ ...f, capitaine: chef.id }));
  if (chef) {
    const { engins = [], vehicules = [] } = get().profilsDeCompagnie[profil];
    const aLui = { ownerId: chef.id, location: { kind: 'avec-son-proprietaire' as const }, items: [] };
    for (const engin of engins) ajouterLaPossession(get, set, possessionNeuve({ id: engin, type: 'engin' }, aLui, get().gameTime, get().catalogue));
    for (const vehicule of vehicules) {
      const neuve = possessionNeuve({ id: vehicule, type: 'vehicle' }, aLui, get().gameTime, get().catalogue);
      ajouterLaPossession(get, set, neuve.nature === 'navire' ? { ...neuve, location: { kind: 'au-lieu', ref: { lieu } } } : neuve);
    }
  }
  logerLaCompagnieASonLieu(get, set, id);
  return id;
}

/** Pose les compagnies de départ de la carte de `get` (`MapPlace.compagnies`, admises par `refusDesCompagniesDeDepart`),
 *  chacune à son lieu : au premier départ de chaque faction `humaines`, dans leur ordre, une compagnie vide, sans profil,
 *  la compagnie du groupe à son nom pour la première ; puis, dans l'ordre de `worldMap.places` et de chaque liste, celle de l'IA
 *  aux autres départs (`poserUneCompagnie`), son Ambition de groupe
 *  (`CompagnieDeDepart.ambitionId`) posée par l'Effet `poserAmbition` au Flow de son premier membre ; une compagnie
 *  franche, si des compagnies se louent (`seLouent`). MyEdO/game#7020 ; MyEdO/game#5215 ; MyEdO/game#7860 */
export function poserLesCompagniesDeDepart(get: Get, set: Set, humaines: readonly string[] = []): void {
  const departs = departsDe(get().worldMap ?? { places: [] });
  const prises = humaines.map((f) => garanti(departDeLaFaction(departs, f), f, 'départ de la faction'));
  for (const [rang, { lieu, compagnie: { label, faction } }] of prises.entries()) {
    const id = rang === 0 ? get().compagnieDuGroupe : creerUneCompagnie(get, set, label);
    if (rang === 0) set((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, label })) }));
    rallierAuLieu(get, set, id, faction?.id, lieu.id);
  }
  for (const { lieu, compagnie: { label, profil, faction, ambitionId, franche, hommes } } of departs.filter((d) => !prises.includes(d))) {
    if (franche !== undefined && !seLouent(get())) continue;
    const id = poserUneCompagnie(get, set, label, profil, faction?.id, lieu.id, {}, undefined, { franche, hommes });
    if (ambitionId === undefined) continue;
    const [membre] = effectifDeLaCompagnie(get(), id);
    nePeutPasDifferer(
      applyEffects(get, set, [{ type: 'poserAmbition', ambitionId }], undefined, undefined, { heroId: garanti(membre, id, 'membre de la compagnie de départ').id }),
      'Ambition de la compagnie de départ',
    );
  }
}

/** Le lieu où la faction `faction` lève une compagnie du profil `profil` dans le monde `s` : parmi les lieux de la faction
 *  (`lieuDeLaFaction`), un port (`MapPlace.port`) si le profil arme un navire (`armeUnNavire`), où ne se tient aucune compagnie en lice (`enLice`) avec qui elle s'y bat (`seBattent`), celui où
 *  elle compte le moins de compagnies, égalité par l'ordre de `worldMap.places`, hors d'un lieu dont la garnison n'a pas
 *  plus que l'effectif du profil à lui donner (`hommesAMobiliser`) ; `undefined` sans tel lieu. PUR.
 *  MyEdO/game#5959, MyEdO/game#6501, MyEdO/game#7191, MyEdO/game#7672, MyEdO/game#8024 */
function lieuDeLaLevee(s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'>, profil: IdDeProfil): IdDeLieu | undefined {
  const monde = { worldMap: s.worldMap, tenants: s.tenants, ...relationsDe(s) };
  const battent = seBattent(s);
  const hommes = s.profilsDeCompagnie[profil].effectif;
  const aFlot = armeUnNavire(s, profil);
  let choisi: { lieu: IdDeLieu; siennes: number } | undefined;
  for (const { id: lieu, port } of s.worldMap?.places ?? []) {
    if (aFlot && !port) continue;
    const presentes = s.compagnies.filter((c) => c.position?.lieu === lieu);
    if (!lieuDeLaFaction(monde, { faction }, lieu) || hommesAMobiliser(s, { faction, position: { lieu } }) <= hommes || presentes.some((c) => enLice(s, c) && battent({ faction }, c, { lieu }))) continue;
    const siennes = presentes.filter((c) => c.faction === faction).length;
    if (!choisi || siennes < choisi.siennes) choisi = { lieu, siennes };
  }
  return choisi?.lieu;
}

/** Les lieux où peut se cacher un recherché : ceux dont le tableau d'annonces le plus proche (`tableauLePlusProche`)
 *  est celui du lieu `entour`, sans lui ceux qui en ont un. DSLF 104 l.7 ; MyEdO/game#7467 (maison) */
export function cachettes(s: Jeu & CatalogueDeLaPartie, entour: IdDeLieu | undefined): IdDeLieu[] {
  const tableauDe = (lieu: IdDeLieu) => tableauLePlusProche(s, { lieu })?.lieu;
  const tableau = entour && tableauDe(entour);
  return (s.worldMap?.places ?? []).map((p) => p.id).filter((l) => {
    const sien = tableauDe(l);
    return sien !== undefined && (entour === undefined || sien === tableau);
  });
}

/** Le genre du dé de la cachette d'une levée. MyEdO/game#7467 */
export const CACHETTE = 'cacherLaLevee';

/** Tire parmi `lieux` la cachette de la première compagnie de `levee`, au 1dN du monde, sa face au flux de l'état du
 *  tirage (`sourceDeLaGraine`) : l'étape s'arrête au siège du monde quand il fixe ses dés (`attendUnVraiChoix`), et son applier
 *  reprend la levée ; son tirage n'est dit que loin du groupe (`rowSurface: 'tirages'`). MyEdO/game#7467 ; #7589 */
function tirerLaCachette(get: Get, set: Set, levee: Extract<Cloture, { verbe: 'leverDesCompagnies' }>, lieux: readonly IdDeLieu[]): void {
  const rang = get().compagnies.length;
  const label = t('tour.cachette');
  const spec = { n: 1, sides: lieux.length };
  const etape = garanti(dieStep({
    id: idDansLaSequence(get, `${CACHETTE}-${levee.faction}-${rang}`), kind: CACHETTE, label, icon: 'navigation/des', worldOwner: true,
    spec, forcedRoll: sourceDeLaGraine([graineDuTirage(), 'cachette', rang].join(':'))(spec, label),
    meta: { leveeCachee: [levee], differeLaSuite: true },
  }), levee.faction, 'dé de la cachette');
  runCascadeImmediate(get, set, [etape], { title: label, purpose: 'sequence', rowSurface: 'tirages', arret: 'vraisChoix' });
}

/** Les levées échues à la clôture du tour : pour chaque faction du réglage (`ReglageDuTour.levees`), dans leur ordre,
 *  autant de compagnies que la fenêtre du tour, de son début à `gameTime`, franchit de multiples de son rythme ; rien pour
 *  la faction qui doit une réponse à ce tour (`reponseDue`), ni pour celle dont la Condition n'est pas vraie (`LeveeDeFaction.when`). MyEdO/game#5959 ; MyEdO/game#7770 ; MyEdO/game#8124 */
export function leveesEchues(s: Jeu & CatalogueDeLaPartie): Extract<Cloture, { verbe: 'leverDesCompagnies' }>[] {
  const { gameTime, tourDeCampagne, reglageDuTour, catalogue } = s;
  const enReponse = new Set(griefsDuMonde(s).flatMap((g) => reponseDue(s, g)?.lese ?? []));
  const ctx = conditionCtxDe(s);
  return leveesDu(reglageDuTour!).filter(([faction, { when }]) => !enReponse.has(faction) && (!when || evalCondition(when, ctx, catalogue))).map(([faction, { rythme }]) => {
    const periode = dureeEnJours(rythme, catalogue) * MINUTES_PER_DAY;
    return { verbe: 'leverDesCompagnies', faction, nombre: Math.floor(gameTime / periode) - Math.floor(tourDeCampagne!.debut / periode) };
  });
}

/** Qui quitte les rangs de la faction `faction` : hors des engagés à gages, le dernier venu de sa compagnie en lice
 *  (`enLice`), à un lieu, qui compte le plus de membres debout, jamais son seul ; `undefined` sans telle compagnie. PUR. MyEdO/game#7467 (maison) */
function transfuge(s: Jeu, faction: Id<'faction'>): string | undefined {
  const rangs = maxBy(s.compagnies.filter((c) => c.faction === faction && c.position && enLice(s, c)).map((c) => membresDebout(s, c.id).filter((h) => !h.gages)), (m) => m.length)?.item ?? [];
  return rangs.length > 1 ? rangs[rangs.length - 1].id : undefined;
}

/** Lève `nombre` compagnies de la faction `faction` à sa levée du réglage (`ReglageDuTour.levees`), l'une après l'autre,
 *  chacune sous son plafond (`leveeAuPlafond`) et à son lieu (`lieuDeLaLevee`, `poserUneCompagnie`), son fait
 *  `levee` au journal ; cachée (`LeveeDeFaction.cachee`), à une cachette (`cachettes`, à l'entour de `entour`) que tire son
 *  dé (`tirerLaCachette`), `lieu` une fois tirée, sans fait. Les
 *  ops `puis` de la levée se jouent sur son premier membre (`jouerLesOpsDuTour`), et les suivantes sont confiées à leur suite.
 *  Rien sans levée, ni lieu, ni transfuge (`LeveeDeFaction.transfugeDe`). Ses recrues se tirent par la porte (`engagerLEffectifDeDepart`). MyEdO/game#5959 ; #6118 ; #7009 ;
 *  MyEdO/game#7467 */
export function leverDesCompagnies(get: Get, set: Set, demande: Extract<Cloture, { verbe: 'leverDesCompagnies' }>): void {
  const { faction, nombre, entour } = demande;
  const s = get();
  const levee = s.reglageDuTour?.levees?.[faction];
  if (nombre <= 0 || !levee || leveeAuPlafond(s, faction)) return;
  const deserteur = levee.transfugeDe && transfuge(s, levee.transfugeDe);
  if (levee.transfugeDe && deserteur === undefined) return;
  const lieux = levee.cachee ? cachettes(s, entour) : [];
  if (demande.lieu === undefined && lieux.length > 1) return tirerLaCachette(get, set, demande, lieux);
  const lieu = demande.lieu ?? (levee.cachee ? lieux[0] : lieuDeLaLevee(s, faction, levee.profil));
  if (lieu === undefined) return;
  const id = poserUneCompagnie(get, set, levee.label, levee.profil, faction, lieu, {}, deserteur);
  if (levee.cachee) set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, cachee: true })) }));
  else journaliser(get, { genre: 'levee', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, lieu) });
  const [premier] = effectifDeLaCompagnie(get(), id);
  const suite: Suite = [{ verbe: 'leverDesCompagnies', faction, nombre: nombre - 1, ...(entour === undefined ? {} : { entour }) }];
  if (levee.puis && premier) jouerLesOpsDuTour(get, set, { heros: premier.id, label: levee.label, ops: levee.puis }, suite);
  else cloturer(get, set, undefined, suite);
}

/** La réponse que le grief détenu `g` doit à ce tour dans le monde `s` : il désigne une puissance lésée
 *  au site de sa prise, poursuit une compagnie (`ciblesDuGrief` : qui le détient, qui l'a pris), est mûr (`reponse-au-pillage-delai` jours après sa prise), nulle
 *  compagnie en lice (`enLice`) ne porte son objet pour grief (`Compagnie.pilotage.grief`), ses réponses
 *  (`levees`) restent sous une, plus les relèves (`reponse-au-pillage-releves`) d'une activité à `releve`, et le site a un
 *  homme à donner (`hommesAMobiliser`) ; la compagnie que le réglage associe à son activité de poursuite
 *  (`ReglageDuTour.reponses`), `undefined` sans elle. PUR. Lustria 85 l.23-51 ; MyEdO/game#6501 ; MyEdO/game#7770 */
function reponseDue(s: Jeu & Partial<CatalogueDeLaPartie>, g: GriefDetenu) {
  const cat = catalogueDu(s);
  const { lese, site, poursuite, depuis, levees = 0 } = g.grief;
  const delai = regleActive('reponse-au-pillage-delai', cat);
  const reponse = s.reglageDuTour!.reponses?.[poursuite];
  const def = activityById(poursuite, cat);
  if (delai === undefined || !reponse || !def || lese === undefined || site === undefined) return undefined;
  const releves = def.poursuite?.releve ? regleActive('reponse-au-pillage-releves', cat) ?? 0 : 0;
  const due = s.gameTime >= depuis + dureeEnJours(delai, cat) * MINUTES_PER_DAY && levees < 1 + releves && ciblesDuGrief(s, g).length > 0
    && !s.compagnies.some((c) => c.pilotage?.grief?.objet === g.objet.uid && enLice(s, c)) && hommesAMobiliser(s, { faction: lese, position: { lieu: site } }) > 0;
  return due ? { reponse, def, lese, site } : undefined;
}

/** Les réponses aux griefs, à la clôture du tour : chaque grief détenu (`griefsDuMonde`) qui en doit une (`reponseDue`) fait
 *  lever à sa puissance lésée, au site de la prise (`poserUneCompagnie`), sa compagnie, sans richesse de départ
 *  (`sansRichesseDeDepart`), qui porte l'objet pour grief, le site pour foyer, tant que le jeu n'est pas au complet (`compagniesAuComplet`) ;
 *  une réponse de plus à chaque grief détenu de même poursuite, même site et même détenteur, et le fait `levee`, le grief
 *  pour cause, au journal. Lustria 85 l.23-51 ; MyEdO/game#6501 ; MyEdO/game#7208 */
export function leverLesReponses(get: Get, set: Set): void {
  for (const { objet: { uid } } of griefsDuMonde(get())) {
    const s = get();
    if (compagniesAuComplet(s)) return;
    const g = garanti(griefsDuMonde(s).find((x) => x.objet.uid === uid), uid, 'grief détenu');
    const due = reponseDue(s, g);
    if (!due) continue;
    const { reponse, def, lese, site } = due;
    const { poursuite } = g.grief;
    const id = poserUneCompagnie(get, set, reponse.label, reponse.profil, lese, site, { sansRichesseDeDepart: true });
    const suivis = griefsDuMonde(get()).filter((x) => x.compagnie === g.compagnie && x.grief.poursuite === poursuite && x.grief.site === site);
    set(patchDesGriefs(get(), suivis, (x) => ({ ...x, levees: (x.levees ?? 0) + 1 }), catalogueDu(get())));
    set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, pilotage: { ...c.pilotage!, grief: { objet: uid, site } } })) }));
    journaliser(get, {
      genre: 'levee', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, site),
      grief: { objet: { id: uid, nom: g.objet.label }, poursuite: { id: poursuite, nom: def.label } },
    });
  }
}

/** Les prétendants, à la clôture du tour où un premier du mois passe (`moisPasse`, valeur maison) : pour chaque lieu dont un joueur ne tient plus
 *  le siège (`dechueDuSiege`), sans prétendant en lice, le premier du réglage (`ReglageDuTour.pretendants`) qui n'est ni des siens ni
 *  son allié et qui a où lever sa compagnie (`lieuDeLaLevee`) la lève (`poserUneCompagnie`), sans richesse de départ, le lieu pour
 *  prétention, celui de sa levée pour foyer, et son fait `levee` au journal, tant que le jeu n'est pas au complet (`compagniesAuComplet`). Lustria 86 l.100 ; MyEdO/game#7026 */
export function leverLesPretendants(get: Get, set: Set): void {
  const { pretendants } = get().reglageDuTour!;
  if (!pretendants || !moisPasse(get())) return;
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    const s = get();
    const tenante = dechueDuSiege(s, lieu);
    if (!tenante || compagniesAuComplet(s) || s.compagnies.some((c) => c.pilotage?.pretention?.lieu === lieu && enLice(s, c))) continue;
    const relations = relationsDe(s);
    for (const { faction, profil, label } of pretendants) {
      const site = faction === tenante.faction || estAllieDe(relations, { faction }, tenante) ? undefined : lieuDeLaLevee(s, faction, profil);
      if (site === undefined) continue;
      const id = poserUneCompagnie(get, set, label, profil, faction, site, { sansRichesseDeDepart: true });
      changerLaCompagnie(set, id, (c) => ({ ...c, pilotage: { ...c.pilotage!, pretention: { lieu, site } } }));
      const { worldMap } = get();
      journaliser(get, {
        genre: 'levee', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(worldMap, site),
        pretention: { lieu: designeLeLieu(worldMap, lieu), tenante: designeLaCompagnie(s, tenante.id) },
      });
      break;
    }
  }
}

/** Lève au repaire l'équipe que chacun doit à ce tour (`equipesAEnvoyer`, `poserUneCompagnie`), ses hommes pris à leur poste
 *  (`partirEnEquipe`), et son fait `levee` au journal, tant que le jeu n'est pas au complet (`compagniesAuComplet`). MyEdO/game#7728 */
export function leverLesEquipes(get: Get, set: Set): void {
  for (const { ref, equipe: { poste, profil, label, faction } } of equipesAEnvoyer(get())) {
    if (compagniesAuComplet(get())) return;
    const id = poserUneCompagnie(get, set, label, profil, faction, ref.lieu, { sansRichesseDeDepart: true });
    partirEnEquipe(get, set, id, ref, poste);
    journaliser(get, { genre: 'levee', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, ref.lieu) });
  }
}

/** Les soldats sans maître du tour (`TourDeCampagne.disperses`) se font brigands : ceux d'un lieu rejoignent la plus proche par les routes des bandes de la faction
 *  du réglage (`ReglageDuTour.deserteurs`) dans leur région ; sans elle, ils en forment une à ce lieu, ses membres pris parmi eux ; trop peu pour son profil, ou le jeu au complet (`compagniesAuComplet`), ils
 *  quittent le jeu ; fait `deserteurs` au journal. Valeur maison. AA 09 l.11 ; MyEdO/game#7713 */
export function formerLesBandes(get: Get, set: Set): void {
  const { disperses } = get().tourDeCampagne!;
  if (!disperses) return;
  avecLeTour(set, ({ disperses: _disperses, ...tour }) => tour);
  const reglage = get().reglageDuTour?.deserteurs;
  if (!reglage) return;
  for (const { lieu, hommes } of disperses) {
    const s = get();
    const region = regionDe(s.worldMap, { lieu })?.id;
    const bandes = s.compagnies.filter((c) => c.faction === reglage.faction && c.pilotage && enLice(s, c));
    const proche = lieuxParDistance(s.worldMap!, lieu).filter((l) => regionDe(s.worldMap, { lieu: l })?.id === region)
      .flatMap((l) => bandes.filter((c) => c.position?.lieu === l))[0]?.id;
    if (proche === undefined && (compagniesAuComplet(s) || nombreDHommes(hommes) < s.profilsDeCompagnie[reglage.profil].effectif)) continue;
    const bande = proche ?? poserUneCompagnie(get, set, reglage.label, reglage.profil, reglage.faction, lieu, { sansRichesseDeDepart: true });
    const enNombre = proche === undefined ? apresLesPertes(hommes, effectifDeLaCompagnie(get(), bande).length) : hommes;
    if (nombreDHommes(enNombre) > 0) set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, bande, (c) => ({ ...c, effectif: reunis(c.effectif ?? {}, enNombre) })) }));
    journaliser(get, {
      genre: 'deserteurs', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), hommes: nombreDHommes(hommes), compagnie: designeLaCompagnie(get(), bande),
      ...(proche === undefined ? { neuve: true } : {}),
    });
  }
}
