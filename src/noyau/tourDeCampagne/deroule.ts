/**
 * LE TOUR DE CAMPAGNE (MyEdO/game#5753, #5695 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3) : chaque compagnie de
 * la carte reçoit un ordre (`ordonner`), celles de l'IA le leur à la révélation ; la révélation (`resoudreLeTour`) fait
 * partir les compagnies qui marchent et avance le temps du tour pas à pas (`reprendreLeTour`), chaque fin de tranche de
 * marche y jugeant sa fatigue, chaque arrivée y logeant sa compagnie et chaque croisement de camps hostiles sur une route
 * y révélant sa rencontre, qui suspend le pas jusqu'à son rendu ; à la fin du tour, il révèle les rencontres des camps
 * hostiles réunis à un même lieu, donne à une faction seule le lieu qu'elle doit conquérir, et clôt le tour quand aucune
 * n'attend. Une marche dans une même ville à plan se fait à l'ordre, sans prendre le tour (`marcheSurLeChamp`,
 * MyEdO/game#7024). Une partie neuve pose les compagnies de départ de sa
 * carte (`poserLesCompagniesDeDepart`, plan § 3.12) ; la clôture d'un tour lève les compagnies échues de chaque faction
 * (`leverDesCompagnies`, MyEdO/game#5959). Un seul écrivain de la position : l'op `deplacerCompagnie`.
 */
import type { Get, Set } from '../flowTypes';
import type { Compagnie, Jeu } from '../etat';
import type { IdDeCompagnie, IdDeRoute } from '../designations';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { estLigneDeDR } from '../../engine/types';
import type { Combatant, EffectSource, LigneDeDR } from '../../engine/types';
import { actorStatus, reactionAuStatutDe } from '../../engine/social';
import { deDeReactionAuStatut } from '../../data/schemas/catalogue/social';
import { cranEntre, relationsDe, tenantDe } from '../../engine/factions';
import { bourseBrass } from '../../engine/bourse';
import { tenantDeLaCompagnie, designeLaCompagnie, enLice, hommesDebout, membresDebout, menaceDe } from '../compagnies';
import { designeLaRoute, designeLeLieu, placeById } from '../worldMap';
import { quitterLeTravail } from '../travailDesCompagnies';
import { monoStep, openSequence } from '../rollSeam';
import { deSansFenetre } from '../testSansFenetre';
import { garanti } from '../../lib/garanti';
import { cloturer, comptePorteursDeSuite, sequenceEnAttente } from '../effets/suites';
import { MAIN_RENDUE } from '../effets/marche';
import { runFlow } from '../effets/effets';
import { lignesDuStatut, reactionAuStatutActive } from '../effets/feuille';
import { listeEt, t } from '../../i18n';
import { ligneDeRegle, testDeRegle } from '../../engine/reglesChiffrees';
import { catalogueDu } from '../../engine/catalogueDu';
import { nombreDHommes } from '../../engine/effectifs';
import { engagerAuPlateau, mettreSurPied } from '../garde';
import { ecrireLaVie, leChef } from '../viesDesChefs';
import { campDe } from '../camps';
import {
  aDejaChoisi,
  alliablesDe,
  battentApresLesChoix,
  choixDuTemperament,
  croisementAuLieu,
  etapesDuCroisement,
  gardeSonLieu,
  hostilesDe,
} from '../croisement';
import type { ChoixAuCroisement, Croisement } from '../croisement';
import { corruptionGain } from '../../engine/corruption';
import { expositionsDues, nAttendQueDesExpositions } from '../corruptionFlow';
import { derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { RencontreDuTour } from './etat';
import { rencontreAuxDesDuMonde } from './rencontre';
import { journaliser, avecLeTour, comptesDesObjets } from './journal';
import { hommesFaceA, rapportDesHommes } from './conduite';
import { aPrendre, aUnMembreDebout, enRepit } from './presence';
import { campsDeLaRencontre, brasDeFerDuMonde } from './croisements';
import { seFouilleALaBataille, ouvrirLaFouille } from './visite';

/** Les entrées par compagnie `table` sans celle de la compagnie `id`. */
export const sansLaCompagnie = <V,>(table: Readonly<Record<IdDeCompagnie, V>>, id: IdDeCompagnie): Record<IdDeCompagnie, V> =>
  Object.fromEntries(Object.entries(table).filter(([c]) => c !== id));

/** Révèle les rencontres `rencontres` du tour : la garde qu'une rencontre de lieu engage est mise sur pied (`mettreSurPied`), en
 *  fiches contre un joueur (`rencontreAuxDesDuMonde`) si le plateau tient chaque camp (`engagerAuPlateau`) ; chaque compagnie de leurs camps quitte le travail (`quitterLeTravail`),
 *  puis chacune au journal, où elle se tient, à sa minute, et ses camps, puis toutes en attente (`TourDeCampagne.rencontres`), celles qu'un joueur joue avant celles des dés du monde (MyEdO/game#7875), chacune au rang de son fait (`RencontreDuTour.fait`).
 *  Révélation UNIQUE du pas et de la clôture. */
export function poserLesRencontres(get: Get, set: Set, rencontres: readonly (Omit<Extract<RencontreDuTour, { camps: unknown; lieu: RefDeLieu }>, 'fait'> | Omit<Extract<RencontreDuTour, { route: IdDeRoute }>, 'fait'>)[]): void {
  for (const r of rencontres) {
    if ('lieu' in r) mettreSurPied(get, set, r.lieu.lieu, r.camps.flat());
    if (!rencontreAuxDesDuMonde(get(), r.camps.flat())) engagerAuPlateau(get, set, r.camps);
    for (const id of r.camps.flat()) quitterLeTravail(get, set, id);
  }
  const s = get();
  const { numero } = s.tourDeCampagne!;
  const revelees = rencontres.map((r) => {
    const ou = 'lieu' in r ? { lieu: designeLeLieu(s.worldMap, r.lieu.lieu), minute: s.gameTime } : { route: designeLaRoute(s, r.route), idDeRoute: r.route, minute: r.minute };
    return { ...r, fait: journaliser(get, { genre: 'rencontre', numero, ...ou, ...('lieu' in r && r.rixe ? { rixe: true } : {}), camps: r.camps.map((camp) => camp.map((c) => designeLaCompagnie(s, c))) }) };
  });
  const auxDes = (r: RencontreDuTour) => 'camps' in r && rencontreAuxDesDuMonde(s, r.camps.flat());
  avecLeTour(set, (tour) => {
    const rencontres = [...tour.rencontres, ...revelees];
    return { ...tour, rencontres: [...rencontres.filter((r) => !auxDes(r)), ...rencontres.filter(auxDes)] };
  });
}

/** Le choix de la bande `c` au croisement `x`, quand aucun siège ne l'a dit : une bande de l'IA laisse passer là où un joueur a son répit (`enRepit`) ; sinon elle attaque si son ordre l'y portait déjà
 *  (`aDejaChoisi`), hors d'une rupture entre alliées ; sinon le tempérament du caractère de son chef (`choixDuTemperament`), tiré s'il lui manque (`ecrireLaVie`), devant les seules hostiles du
 *  croisement ; sans chef à caractère, une compagnie de l'IA attaque, et la bande d'un joueur absent laisse passer. MyEdO/game#7875 */
export function choixSansSiege(get: Get, set: Set, x: Croisement, c: Compagnie, rupture: boolean): ChoixAuCroisement {
  if (c.pilotage && enRepit(get(), x.lieu)) return 'laisserPasser';
  if (!rupture && aDejaChoisi(get(), x, c)) return 'attaquer';
  if (!c.pilotage) return 'laisserPasser';
  ecrireLaVie(get, set, { compagnie: c.id }, (vie) => vie);
  const s = get();
  const caractere = leChef(s, { compagnie: c.id })?.vie?.caractere;
  if (!caractere) return 'attaquer';
  const hostiles = hostilesDe(x, c);
  const hommes = (d: Compagnie) => (d.garde ? nombreDHommes(d.effectif) : hommesFaceA(s, c, d));
  const relations = relationsDe(s);
  const plusForts = [...hostiles].sort((a, b) => hommes(b) - hommes(a));
  const forces = { compagnies: new Map([[x.lieu, hostiles.reduce((n, d) => n + hommes(d), 0)]]), gardes: new Map<IdDeLieu, number>() };
  const [menace] = plusForts;
  const allie = hommes(menace) > hommes(c) ? alliablesDe(x, c).filter((d) => d !== menace && x.battent(d, menace)).sort((a, b) => hommes(b) - hommes(a))[0] : undefined;
  return choixDuTemperament(s.reglageDuTour!.croisement![caractere], {
    rapport: rapportDesHommes(s, c, forces, x.lieu), aPrendre: aPrendre(s, c.faction, x.lieu), sien: tenantDeLaCompagnie(s, tenantDe(s, { lieu: x.lieu }), c),
    enGuerre: hostiles.some((d) => cranEntre(relations, c, d) === 'guerre'), ...(allie ? { allie: allie.id } : {}),
    ...(allie && gardeSonLieu(s, menace) && cranEntre(relations, c, allie) !== 'guerre' ? { auFront: allie.id } : {}),
  });
}

/** Le choix de chaque bande du croisement `x` : ceux des sièges, `choisis`, et les autres pris ici (`choixSansSiege`). MyEdO/game#7875 */
export const choixDuCroisement = (get: Get, set: Set, x: Croisement, choisis: ReadonlyMap<IdDeCompagnie, ChoixAuCroisement>, rupture: boolean): Map<IdDeCompagnie, ChoixAuCroisement> =>
  new Map(x.bandes.map((c) => [c.id, choisis.get(c.id) ?? choixSansSiege(get, set, x, c, rupture)]));

/** Le croisement du lieu `lieu` (`croisementAuLieu`), ses choix faits (`choixDuCroisement`) : la
 *  rencontre de ceux qui se battent encore (`battentApresLesChoix`, `campsDeLaRencontre`) ; sans elle, les bandes se croisent (fait `croisement`), et
 *  chacune a sa fouille où le site s'ouvre à la bataille (`ouvrirLaFouille`) ; entre `allies` d'une bataille gagnée, plus rien. MyEdO/game#7875 */
export function denouerLeCroisement(get: Get, set: Set, lieu: IdDeLieu, choisis: ReadonlyMap<IdDeCompagnie, ChoixAuCroisement>, allies?: readonly IdDeCompagnie[]): void {
  const x = garanti(croisementAuLieu(get(), lieu, allies), lieu, 'croisement du lieu');
  const choix = choixDuCroisement(get, set, x, choisis, allies !== undefined);
  const camps = campsDeLaRencontre(get(), { lieu: { lieu } }, x.presentes, battentApresLesChoix(x, choix));
  if (camps) return poserLesRencontres(get, set, [{ lieu: { lieu }, camps }]);
  if (allies) return;
  const s = get();
  const designees = (bandes: readonly Compagnie[]) => bandes.map((c) => designeLaCompagnie(s, c.id));
  const fouilles = seFouilleALaBataille(s, lieu) ? x.bandes.filter((c) => aUnMembreDebout(s, c.id)) : [];
  const fait = journaliser(get, { genre: 'croisement', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), compagnies: designees(x.bandes), ...(fouilles.length ? { fouilles: designees(fouilles) } : {}) });
  if (fouilles.length) ouvrirLaFouille(get, set, { lieu }, fouilles.map((c) => c.id), fait);
}

/** Ouvre les croisements des lieux `lieux`, entre les seules `allies` si elles sont données : les choix des sièges en une séquence
 *  (`etapesDuCroisement`), que l'applier de la dernière étape de chaque lieu dénoue ; un lieu où aucun siège ne choisit se
 *  dénoue tout de suite (`denouerLeCroisement`). La suite, les affaires du tour (`reprendreApresLeLieu`), leur est confiée. MyEdO/game#7875 */
export function ouvrirLesCroisements(get: Get, set: Set, lieux: readonly IdDeLieu[], allies?: readonly IdDeCompagnie[]): void {
  const avant = comptePorteursDeSuite(get());
  const etapes = lieux.flatMap((lieu) => {
    const siennes = etapesDuCroisement(get(), garanti(croisementAuLieu(get(), lieu, allies), lieu, 'croisement du lieu'), allies);
    if (!siennes.length) denouerLeCroisement(get, set, lieu, new Map(), allies);
    return siennes;
  });
  if (etapes.length) openSequence(get, set, { title: t('tour.croisement.titre'), purpose: 'sequence', steps: etapes });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'reprendreApresLeLieu' }]);
}

/** Sous `ReglageDuTour.depuisLeCamp`, les bandes sorties de leur camp en un lieu où nul ne se bat, hors des lieux `disputes`, le fouillent, si son site s'ouvre à la
 *  bataille (`seFouilleALaBataille`) : fait `croisement`, puis leurs fouilles (`ouvrirLaFouille`). MyEdO/game#7875 */
export function fouillerSansCombat(get: Get, set: Set, disputes: readonly string[]): void {
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    const s = get();
    if (!s.reglageDuTour!.depuisLeCamp || disputes.includes(lieu) || !seFouilleALaBataille(s, lieu)) continue;
    const sorties = s.compagnies.filter((c) => c.position?.lieu === lieu && !c.garde && campDe(s, c) !== lieu && enLice(s, c) && aUnMembreDebout(s, c.id));
    if (!sorties.length) continue;
    const compagnies = sorties.map((c) => designeLaCompagnie(s, c.id));
    ouvrirLaFouille(get, set, { lieu }, sorties.map((c) => c.id), journaliser(get, { genre: 'croisement', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), compagnies, fouilles: compagnies }));
  }
}

/** La règle du bras de fer, enjeu de ses Tests et source de leurs Tests nommés (`testDeRegle`). DSLF 060 l.49 ;
 *  LDB 09 l.273 ; MyEdO/game#7191 */
const REGLE_DU_BRAS_DE_FER = { kind: 'regle', id: 'bras-de-fer-en-ville' } as const satisfies EffectSource;
/** Le Test nommé d'un camp d'un bras de fer, à son rang : l'initiateur, puis chaque autre. LDB 09 l.273 ; CRB 028 l.158 */
const testDuBrasDeFer = (rang: number) => (rang === 0 ? 'initier' : 'tenir-tete');

/** La ligne du camp de `siens` hommes debout face à `autres`, le plus nombreux des camps d'en face : le plus nombreux, ou deux fois plus. PUR. DSLF 060 l.51 ; Lustria 18 l.17 */
function lignesDuNombre(siens: number, autres: number, cat: Catalogue): LigneDeDR[] {
  const ligne = siens > autres ? ligneDeRegle('bras-de-fer-en-ville', siens >= 2 * autres ? 'deux-fois-plus-nombreux' : 'plus-nombreux', undefined, cat) : null;
  return ligne && estLigneDeDR(ligne) ? [ligne] : [];
}

/** Les bras de fer du tour (`brasDeFerDuMonde`) ouverts en une séquence à la porte des jets (`openSequence`), puis les rixes qui en restent et la clôture du tour
 *  (`cloreApresLesRixes`), qui leur sont confiées (`cloturer`), jouées tout de suite sans eux : chacun une étape
 *  de Test de groupe (`monoStep`) par camp, l'initiateur puis les autres, chacun jeté par les membres debout de son camp
 *  (`membresDebout`) au Test nommé de la règle (`testDeRegle`), sous l'avantage de son nombre (`lignesDuNombre`), et pour l'initiateur l'écart de son Statut à celui du premier homme debout du
 *  camp suivant (`lignesDuStatut`), que l'applier du bras de fer conclut à l'étape du dernier.
 *  DSLF 060 l.49-51 ; LDB 09 l.273 ; LDB 12 l.187-206 ; CRB 028 l.80 ; MyEdO/game#7191 ; MyEdO/game#7431 */
export function cloreApresLesBrasDeFer(get: Get, set: Set): void {
  const s = get();
  const cat = catalogueDu(s);
  const stake = derivedStake(REGLE_DU_BRAS_DE_FER, cat);
  const steps = brasDeFerDuMonde(s).flatMap(({ lieu, camps }) => {
    const membres = camps.map((camp) => camp.flatMap((id) => membresDebout(s, id)));
    const debout = camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));
    return camps.map((camp, i) => {
      const { skill, difficulty } = testDeRegle('bras-de-fer-en-ville', testDuBrasDeFer(i), cat);
      const [enFace] = membres[1];
      const face = i === 0 && enFace ? { skill, vsStatus: actorStatus(enFace, cat) } : undefined;
      const reaction = face && reactionAuStatutActive(face, cat) ? reactionAuStatutDe(deSansFenetre(deDeReactionAuStatut(cat)), cat) : undefined;
      const duStatut = (h: Combatant) => face && lignesDuStatut(s, { lieu }, h, { ...face, monde: undefined, reaction }, cat);
      return garanti(monoStep({
        id: `bras-de-fer-${lieu}-${i}`, kind: 'brasDeFer', label: dataLabel(listeEt(camp.map((id) => designeLaCompagnie(s, id).nom))),
        difficulty, stake, groupe: { membres: membres[i] },
        test: (h) => {
          const l = duStatut(h);
          return [{ test: { skill }, ...(l ? { surLaCible: l.mods, sources: l.sources } : {}) }];
        },
        ligne: { surLeDR: (h) => [...lignesDuNombre(debout[i], Math.max(...debout.filter((_, autre) => autre !== i)), cat), ...(duStatut(h)?.modsDR ?? [])] },
        ...(face ? { vsStatus: face.vsStatus } : {}),
        meta: { lieu, compagnies: [...camp], differeLaSuite: true, ...(i ? { subi: true } : {}) },
      }, cat), lieu, 'Test du bras de fer');
    });
  });
  const avant = comptePorteursDeSuite(get());
  if (steps.length) openSequence(get, set, { title: dataLabel(garanti(entreeDe('regles', REGLE_DU_BRAS_DE_FER.id, cat), REGLE_DU_BRAS_DE_FER.id, 'règle du bras de fer').label), purpose: 'test', steps });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'cloreApresLesRixes' }]);
}

/** La compagnie `c` établie, sans camp encore, là où elle se tient. */
export const aSonCamp = (c: Compagnie): Compagnie => (c.camp === undefined && c.position ? { ...c, camp: c.position.lieu } : c);

/** Le rapport d'un lieu attend-il la séquence en cours ? Des Expositions seules ne le retiennent pas : celles de tous les lieux du tour
 *  tiennent en une fenêtre. MyEdO/game#7875 */
export const unLieuAttend = (s: Jeu): boolean => sequenceEnAttente(s) && !nAttendQueDesExpositions(s);

/** Ce que rapporte le lieu `lieu` (`MapPlace.rapporte`) à la bande qui le tient, présente ou non : parmi les compagnies que
 *  désigne son tenant (`tenantDeLaCompagnie`) et qui ont un membre debout (`membresDebout`), celle qui se tient au lieu,
 *  sinon la première ; le Flow porté par son membre debout de moindre Corruption, le premier
 *  à égalité, chaque Exposition qu'il doit encore (`expositionsDues`) comptée à son pire gain
 *  (`corruptionGain`), puis son rapport (`direLeRapport`). Sans elle, ou à une menace (`menaceDe`), rien. MyEdO/game#7431 ; MyEdO/game#5215 */
export function rapporterLeLieu(get: Get, set: Set, lieu: IdDeLieu): void {
  const s = get();
  const place = garanti(placeById(s.worldMap!, lieu), lieu, 'lieu qui rapporte');
  const tenant = tenantDe(s, { lieu });
  const tenantes = s.compagnies.filter((c) => tenantDeLaCompagnie(s, tenant, c) && menaceDe(s, c) === undefined && aUnMembreDebout(s, c.id));
  const c = tenantes.find((x) => x.position?.lieu === lieu) ?? tenantes[0];
  if (!c) return;
  const dues = expositionsDues(s);
  const corruption = (h: Combatant) => dues.reduce((n, due) => (due.heroId === h.id ? n + corruptionGain(due.niveau, false, 0, catalogueDu(s), due.surEchec) : n), h.corruption ?? 0);
  const porteur = membresDebout(s, c.id).reduce((moindre, h) => (corruption(h) < corruption(moindre) ? h : moindre));
  const avant = { argent: bourseBrass(porteur), objets: comptesDesObjets(porteur) };
  const applique = runFlow(get, set, garanti(place.rapporte, lieu, 'ce que rapporte le lieu'), place.label, { heroId: porteur.id });
  cloturer(get, set, applique, [{ verbe: 'direLeRapport', lieu, compagnie: c.id, porteur: porteur.id, avant }]);
}
