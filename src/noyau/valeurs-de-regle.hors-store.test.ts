/**
 * LES VALEURS D'UNE RÈGLE SE RÈGLENT (MyEdO/game#8128) : chacune se lit dans sa fiche ou son réglage, et une valeur changée au catalogue change ce que le jeu en fait.
 * LDB 23 l.5 ; ADE II 27 l.42, ADE II 28 l.21, l.46 ; ADE3 07 l.29 ; MDG 63 l.112-122, MDG 75 l.29 ; AA 21 l.5 ; EERC 100 l.63 ; MSRC 40 l.269
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer, entreeDe, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { drQuIlFaut, valeursDesAccords } from '../engine/accords';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { EFFET_DU_PRET, pretDe } from '../engine/dettes';
import { effectifEnArmes, nombreDHommes } from '../engine/effectifs';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { montees } from '../engine/metierDesHommes';
import { fromBrass, toBrass } from '../engine/money';
import { applyOps } from '../engine/ops';
import { defaultTravelRole, seTenteAuSite, stageAssignmentFromRoles } from '../engine/postesDEtape';
import { activitiesFor } from '../engine/activities';
import { CONDITIONS_DE_REDDITION, consent, mortsAuCamp, resistanceDe, valeursDuSiege } from '../engine/siegeDUnePlace';
import type { ActiveEffect, Combatant } from '../engine/types';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { enScene } from '../hote/enScene';
import { garnison, milice, partie, sousLesFactionsDeTest } from '../bancDeLaGarde.testkit';
import { refusEnversLaFaction, semainesDuDu } from './accords';
import { planEnMer } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { plafondDuTresor } from './bourseDuLieu';
import { captifsEnJeu, captivite, prixDuCaptif } from './captifs';
import { carteDeMer } from './carteDeMer.testkit';
import { deciderLesConstructions } from './chantierDuLieu';
import { hommesDeLAppel, prixDuChef } from './chefs';
import { refusEnversUneFranche } from './compagniesFranches';
import { reglerLesInterets } from './creances';
import { freshState, get, set, poserLeBancDeMer } from '../voyageEnMer.testkit';
import { crochetDuFeu } from './feuDuDecor';
import { heros } from './herosDeRencontre.testkit';
import { finDeLaPeriode } from './interlude/periode';
import { budgetDActivites } from './interlude/budget';
import { delitsRecents } from './justiceDuTour';
import { epargneDuGroupe } from './preparerLeDepart';
import { eclaireursDuTour, faitNouvelle, nombresDits } from './renseignement';
import { viragesAdmis } from './shipManeuver';
import { poidsDerriereLesMurs, reserveDuLieu } from './placeAssiegee';
import { preparatifsDuTrajet } from './preparatifs';
import { garderLesPrisonniers } from './prisonniers';
import { gagesOffertsAuPoste, sonderLeLieu, suivreLesAffiches } from './recrutement';
import { estEngorge } from './refugies';
import { chargesDeLaFaction } from './regieDesLieux';
import { emptyScene } from './monde/scene';
import { auditoireDe } from './siegerEnVille';
import { suiteDesImpayes } from './soldeDesTroupes';
import { recettes, villeDe } from './villes';
import { jouerLaMancheDePoursuite } from './voyageEnMer/poursuite';
import { avantLeProchainMoisSansFrais } from './voyageEnMer/temps';
import { A, B, D } from './tourDeCampagne.testkit';

type Fiche = { readonly id: string };

/** La base vivante sous les réglages `regles`, chaque champ de `champs` posé à la fiche `id` du document `fichier`. */
const sous = (regles: Composition['regles'] = {}, fichier?: string, id?: string, champs: object = {}): Catalogue => composer({
  ...BIBLIOTHEQUE, ...(fichier ? { [fichier]: (BIBLIOTHEQUE[fichier] as readonly Fiche[]).map((f) => (f.id === id ? { ...f, ...champs } : f)) } : {}),
}, { regles: { 'regie-des-lieux': true, 'cout-de-la-guerre': true, ...regles } });
const fiche = (id: string, champs: object): Catalogue => sous({}, 'regles.json', id, champs);
const TEL_QUEL = sous();
/** La fiche des éclaireurs du tour, `champs` changés. */
const eclaireurs = (champs: object): Catalogue => fiche('eclaireurs-en-campagne', { eclaireursDuTour: { ...eclaireursDuTour(TEL_QUEL), ...champs } });

sousLesFactionsDeTest();
/** Ce que lit `f` d'une partie où la guilde tient D et ses dix soldats, sous le catalogue `cat`. */
const enPartie = <T>(f: (s: never, etat: ReturnType<ReturnType<typeof partie>['partie']['etat']>) => T) => (cat: Catalogue): T => {
  const o = partie({ [D]: garnison(10) }, { tenants: { [D]: GUILDE }, lieux: { [D]: { habitants: 900, taille: 2, richesse: 2 } }, regles: { 'regie-des-lieux': true, 'cout-de-la-guerre': true } });
  const s = { ...o.partie.etat(), catalogue: cat };
  try { return f(s as never, s); } finally { o.partie.fermer(); }
};
const proportion = (f: (cat: Catalogue) => number) => (cat: Catalogue): number => f(cat) / f(TEL_QUEL);

/** L'état `s` tenu en mémoire, par les deux mains qu'un pas du monde reçoit. */
function tenu(s: object) {
  let etat = s as Jeu & CatalogueDeLaPartie;
  return { get: () => etat as never, set: ((p: object | ((e: Jeu) => object)) => { etat = { ...etat, ...(typeof p === 'function' ? p(etat) : p) }; }) as never, lire: () => etat };
}
const AVEC_REFUGIES = {
  worldMap: { routes: [], places: [{ id: A, effectif: milice(12, garnison(100)) }, { id: B }] },
  postesDesLieux: { [A]: { refugies: { origines: { [B]: milice(12) } } } },
};
const ENJEUX = { entente: 50, attendue: 65, rapport: 1, ennemiCommun: false };
const SIEGE_LASSE = { label: 'Conseil', sieges: [{ id: 'temple', label: 'Temple' }] };

const LOUEE = { id: 'louee', label: 'Louée', reserve: [], position: null };
const PERIODE = { tourDeCampagne: {}, entreDeuxAventures: { ouverte: 0, perHero: {} } };

describe('une valeur changée au catalogue change le jeu', () => {
  it.each<[string, (cat: Catalogue) => unknown, Catalogue, unknown, unknown]>([
    ['la période entre deux aventures', (catalogue) => finDeLaPeriode({ ...PERIODE, catalogue } as never)! / joursParSemaine(catalogue), sous({ 'interlude-periode-semaines': 5 }), 3, 5],
    ['le rythme des Activités', (cat) => [1, 9].map((n) => budgetDActivites(heros('h', 40, []), n, undefined, cat).budget), fiche('activites-d-intermede', { rythmeDesActivites: { parSemaine: 2, plafond: 5 } }), [1, 3], [2, 5]],
    ['les charges d’avance', proportion(enPartie((s) => chargesDeLaFaction(s, GUILDE as never))), sous({ 'charges-d-avance-semaines': 6 }), 1, 3],
    ['le trésor d’avance', proportion(enPartie((s) => plafondDuTresor(s, GUILDE as never))), sous({ 'caisse-d-avance-semaines': 4 }), 1, 0.5],
    ['la caisse d’avance', (cat) => villeDe({ villes: {}, worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue: cat } as never, A).caisse / villeDe({ villes: {}, worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue: TEL_QUEL } as never, A).caisse, sous({ 'caisse-d-avance-semaines': 4 }), 1, 0.5],
    ['l’échéance d’un tribut', (catalogue) => semainesDuDu({ catalogue } as never, { nature: { id: 'tribut' as never } }), fiche('diplomatie', { valeursDesAccords: { ...valeursDesAccords(TEL_QUEL), echeanceSemaines: 6 } }), 4, 6],
    ['les vivres d’une place', enPartie((s) => reserveDuLieu(s, D)), fiche('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), reserveJours: 40 } }), 28, 40],
    ['les jours sans solde', (cat) => suiteDesImpayes({}, 2, 0, cat).suite, fiche('cout-de-la-guerre', { joursSansSolde: 3 }), 'seRetiennent', 'attendent'],
    ['le prix d’un chef débauché', proportion(enPartie((_s, s) => {
      const compagnies = [{ ...LOUEE, effectif: { garnison: [{ id: 'soldat', count: 3 }] }, franche: { capitaine: 'c', depuis: 0 }, reserve: [{ heros: heros('c', 40, []), lieu: null }] }];
      return toBrass(prixDuChef({ ...s, compagnies } as never, { compagnie: LOUEE.id as never }));
    })), fiche('loyaute-des-chefs', { semainesPourDebaucher: 8 }), 1, 2],
    ['la rançon', proportion((catalogue) => prixDuCaptif({ catalogue }, { lot: { hommes: garnison(1) } } as never)), fiche('prisonniers-de-guerre', { captivite: { ...captivite(TEL_QUEL), ranconSemaines: 8, ranconDOrSemaines: 24 } }), 1, 2],
    ['le mois du scorbut', (cat) => avantLeProchainMoisSansFrais([{ porteur: { regimeDeBord: { joursSansVivreFrais: 5, joursDeSoupe: 0 } } }] as never, 0, cat) / MINUTES_PER_DAY, fiche('maladies-a-bord', { scorbut: { joursDuMois: 10, joursDeSoupe: 5 } }), 25, 5],
    ['les délits récents d’un lieu', (catalogue) => delitsRecents({ catalogue, tourDeCampagne: { numero: 9 }, faitsDuTour: [5, 6, 9].map((numero) => ({ fait: { genre: 'delit', numero, lieu: { id: A } } })) } as never, A), sous({ 'guet-en-eveil-tours': 1 }), 2, 1],
    ['l’argent gardé au départ', enPartie((_s, s) => epargneDuGroupe({ ...s, party: [withBourseMoney(heros('h', 40, []), fromBrass(900), idsDeTest)], compagnieDuGroupe: 'groupe', compagnies: [{ id: 'groupe' }] } as never)), sous({ 'epargne-de-depart-sous': 600 }), 240, 600],
    ['le plus grand virage d’un navire', (cat) => Math.max(...viragesAdmis(null, 'coque', cat)), sous({ 'virage-d-une-manoeuvre': 4 }), 2, 4],
    ['ce qui fait nouvelle d’une garnison', (cat) => faitNouvelle({ hommes: 30, jour: 0, dOu: 'vue' }, 42, cat), eclaireurs({ partDUneNouvelle: { num: 1, den: 2 } }), true, false],
    ['les nombres qu’un mensonge dit', (cat) => nombresDits({ hommes: 20, jour: 0, dOu: 'dite' }, 20, cat).faux.length, eclaireurs({ partsDuMensonge: [{ num: 1, den: 1 }] }), 4, 0],
    ['le DR qu’il faut pour un accord', (cat) => drQuIlFaut(ENJEUX, cat), fiche('diplomatie', { valeursDesAccords: { ...valeursDesAccords(TEL_QUEL), pasDEntente: 5 } }), 2, 3],
    ['la reddition d’une place', (cat) => CONDITIONS_DE_REDDITION.filter((c) => consent(resistanceDe(undefined, { hommes: 1, bouches: 1, reserve: 2, secours: true, intenable: false }, cat), c, cat)), fiche('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), secoursJours: 5 } }), [], ['libreSortie']],
    ['la maladie d’un camp', (cat) => [false, true].map((hiver) => mortsAuCamp(100, 1, hiver, cat)), fiche('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), maladiePct: 20, maladieHiverPct: 50 } }), [5, 10], [20, 50]],
    ['une voix que l’on presse', enPartie((s) => auditoireDe({ ...(s as Jeu), villes: { [D]: { caisse: 0, tentatives: { temple: 3 } } } } as never, D, SIEGE_LASSE as never, { issues: [{ id: 'oui' }], positions: {} } as never, 'oui').length), fiche('peser-sur-un-conseil', { valeursDuConseil: { ...entreeDe('regles', 'peser-sur-un-conseil', TEL_QUEL)!.valeursDuConseil, tentatives: 3 } }), 1, 0],
    ['les captifs d’un garde', enPartie((_s, s) => {
      const t = tenu({ ...s, postesDesLieux: { [D]: { prisonniers: [{ id: 'lot', faction: { id: LIGUE }, depuis: s.gameTime, hommes: garnison(60) }] } } });
      garderLesPrisonniers(t.get, t.set, s.gameTime);
      return captifsEnJeu(t.lire())[0].nombre;
    }), fiche('prisonniers-de-guerre', { captivite: { ...captivite(TEL_QUEL), parGarde: 3 } }), 50, 30],
    ['l’appel à un chef ami', enPartie((s) => hommesDeLAppel(s, { lieu: D, poste: 'garnison' })), fiche('loyaute-des-chefs', { appelDUnChef: { donnesPct: 50, gardesPct: 50 } }), 2, 5],
    ['le poids d’un défenseur', enPartie((s, { compagnieDuGroupe }) => poidsDerriereLesMurs(s, [compagnieDuGroupe], D)), fiche('escarmouche-hors-scene', { valeursDeLEscarmouche: { poidsDUnDefenseur: 3, hommesAuPlateau: 12, saisonsDeLaMilice: ['ete'] } }), 2, 3],
    ['les saisons de la milice', (cat) => (['ete', 'hiver'] as const).map((x) => nombreDHommes(effectifEnArmes(milice(5), x, cat))), fiche('escarmouche-hors-scene', { valeursDeLEscarmouche: { poidsDUnDefenseur: 2, hommesAuPlateau: 12, saisonsDeLaMilice: ['ete'] } }), [5, 5], [5, 0]],
    ['l’impôt que vote un conseil', (catalogue) => (['bas', 'haut'] as const).map((n) => recettes({ worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue } as never, A, n) / recettes({ worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue } as never, A)), sous({ 'impot-bas-pct': 50, 'impot-haut-pct': 200 }), [0.75, 1.25], [0.5, 2]],
    ['les gradés d’une troupe', (cat) => montees(garnison(40), () => 40, cat).map((m) => m.nombre), sous({ 'grade-de-troupe-hommes': 20 }), [4], [2]],
    ['le niveau d’un gradé', (cat) => montees(garnison(40), () => 40, cat).length, sous({ 'grade-de-troupe-niveau': 2 }), 1, 0],
    ['les réfugiés d’un lieu', (catalogue) => estEngorge({ ...AVEC_REFUGIES, catalogue } as never, A), sous({ 'refugies-engorgement-pct': 20 }), true, false],
    ['le niveau des candidats', (cat) => gagesOffertsAuPoste({ carriere: 'soldat' as never }, cat).length, sous({ 'recrutement-niveau-des-candidats': 1 }), 2, 1],
    ['l’Activité de site qui coûte', (cat) => seTenteAuSite({ failExtenue: true } as never, 25, cat), sous({ 'site-activite-cible': 30 }), true, false],
    ['qui part fourrager', (cat) => stageAssignmentFromRoles([heros('h', 40, [], { characteristics: { intelligence: 40, initiative: 50 } as never })], activitiesFor('voyage', cat).filter((a) => ['approvisionnement', 'rester-aux-aguets'].includes(a.id)), cat, 3).h.activityId, sous({ 'fourrage-cible': 100 }), 'approvisionnement', 'rester-aux-aguets'],
    ['qui prend un rôle épuisant', (cat) => {
      const ids = collectionDuCatalogue('profilsDeVoyage', cat).filter((p) => p.passive?.some((op) => op.op === 'etatTenace')).flatMap((p) => p.activites ?? []);
      return defaultTravelRole(heros('h', 40, []), activitiesFor('voyage', cat).filter((a) => ids.some((id) => id === a.id)), cat) !== null;
    }, sous({ 'role-epuisant-cible': 1 }), false, true],
  ])('%s', (_, lire, change, avant, apres) => {
    expect([lire(TEL_QUEL), lire(change)]).toEqual([avant, apres]);
  });

  it('un accord ne se dénonce qu’après ses semaines', () => {
    const refus = enPartie((_s, s) => {
      const groupe = s.compagnieDuGroupe;
      const accords = [{ nature: { id: 'alliance' }, entre: [{ faction: { id: LIGUE } }, { compagnie: { id: groupe } }], depuis: s.gameTime - 3 * joursParSemaine(s.catalogue) * MINUTES_PER_DAY }];
      return refusEnversLaFaction({ ...s, accords } as never, groupe, LIGUE as never, 'denoncer')?.motif;
    });
    expect([refus(TEL_QUEL), refus(fiche('diplomatie', { valeursDesAccords: { ...valeursDesAccords(TEL_QUEL), ruptureSemaines: 2 } }))]).toEqual(['accordTropNeuf', undefined]);
  });

  it('la dette reniée va droit au dernier palier de la table du créancier (ADE3 07 l.29)', () => {
    const impayes = (catalogue: Catalogue) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(catalogue);
      const pret = { id: EFFET_DU_PRET, pret: { montant: 100, creancier: 'P', impayes: 0, interet: 5, refus: 'dette' } } as unknown as ActiveEffect;
      banc.setState({ party: [heros('h', 40, [], { activeEffects: [pret] })] });
      reglerLesInterets(banc.getState, banc.setState, [{ pret: 'h', montant: 5, creancier: 'P', debits: null }], banc.getState().party);
      return pretDe(banc.getState().party[0])!.impayes;
    };
    const table = findEffectTableById('impayes-d-un-pret', TEL_QUEL);
    const entries = (BIBLIOTHEQUE['tables.json'] as unknown as { id: string; entries: { min: number; max: number | null }[] }[]).find((t) => t.id === table.id)!.entries
      .map((e, i, l) => (i === l.length - 1 ? { ...e, min: 5 } : i === l.length - 2 ? { ...e, max: 4 } : e));
    expect([impayes(TEL_QUEL), impayes(sous({}, 'tables.json', table.id, { entries }))]).toEqual([3, 5]);
  });

  it('une flamme portée se rallume après ses minutes (DPG 25 l.83)', () => {
    const eteinteJusqu = (catalogue: Catalogue) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(catalogue);
      const heaume = { ...itemFromTrappingById('heaume-de-mineur', idsDeTest)!, equipped: true };
      const c: Combatant = { ...heros('h', 40, []), items: [heaume], pos: { x: 1, y: 1 } };
      banc.setState({ party: [c], gameTime: 100, scene: emptyScene('grotte') });
      applyOps(c, [{ op: 'feuDuDecor', geste: 'eteindre', portes: true, abritees: true }], { catalogue, idNeuf: idsDeTest, auteurId: null, ...crochetDuFeu(banc.getState, banc.setState) } as never);
      return c.items![0].etat?.jusquA;
    };
    expect([eteinteJusqu(TEL_QUEL), eteinteJusqu(sous({}, 'etats-d-objet.json', 'eteint', { minutesPourRallumer: 7 }))]).toEqual([101, 107]);
  });

  it('un contrat se prolonge dans ses dernières semaines (AA 21 l.5)', () => {
    const refus = enPartie((_s, s) => {
      const [groupe] = s.compagnies, position = { lieu: D };
      const jusqua = s.gameTime + 3 * joursParSemaine(s.catalogue) * MINUTES_PER_DAY;
      return refusEnversUneFranche({ ...s, compagnies: [{ ...groupe, position }, { ...LOUEE, position, sert: groupe.id, franche: { capitaine: 'c', depuis: 0, jusqua } }] } as never, groupe.id, LOUEE.id as never, 'engager')?.motif;
    });
    const change = fiche('compagnies-franches', { delaisDuContrat: { contratSemaines: 8, prolongationSemaines: 4, defiSemaines: 4, successionSemaines: 1, offreSemaines: 2 } });
    expect([refus(TEL_QUEL), refus(change)]).toEqual(['contratEnCours', 'sansInterlocuteur']);
  });

  it('une affiche de recrutement s’efface après ses semaines', () => {
    const tient = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(sous(regles));
      const jour = 3 * joursParSemaine(banc.getState().catalogue);
      banc.setState({ affiches: [{ compagnie: banc.getState().compagnieDuGroupe, lieu: A, poste: { carriere: 'soldat' }, gages: 0, pose: 0, lue: jour }] as never });
      suivreLesAffiches(banc.getState, banc.setState, jour);
      return banc.getState().affiches.length;
    };
    expect([tient({}), tient({ 'affiche-de-recrutement-semaines': 2 })]).toEqual([1, 0]);
  });

  it('un lieu et une affiche amènent ce que disent leurs réglages', () => {
    const venus = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(sous(regles));
      const poste = { carriere: 'soldat' as never };
      sonderLeLieu(banc.getState, banc.setState, A, poste);
      const auLieu = banc.getState().candidats.length;
      banc.setState({ candidats: [], affiches: [{ compagnie: banc.getState().compagnieDuGroupe, lieu: A, poste, gages: 100_000, pose: 0, lue: 0 }] as never });
      suivreLesAffiches(banc.getState, banc.setState, 6);
      return [auLieu, banc.getState().candidats.length];
    };
    const surs = { 'recrutement-chance-au-lieu-pct': 100, 'affiche-de-recrutement-chance-pct': 100 };
    expect([venus(surs), venus({ ...surs, 'recrutement-candidats-au-lieu': 4, 'affiche-de-recrutement-attente': 1 }), venus({ 'recrutement-chance-au-lieu-pct': 0, 'affiche-de-recrutement-chance-pct': 0 })]).toEqual([[2, 3], [4, 1], [0, 0]]);
  });

  it('l’ennemi en vue fait bâtir ce qui défend', () => {
    const batit = enPartie((_s, s) => {
      const t = tenu({ ...s, tresors: { [GUILDE]: 1_000_000 } });
      deciderLesConstructions(t.get, t.set, () => true);
      return entreeDe('lieuxServices', t.lire().postesDesLieux[D]?.chantier?.sorte, TEL_QUEL)?.construction?.themes?.defense !== undefined;
    });
    expect([batit(TEL_QUEL), batit(sous({ 'batir-sous-la-menace-defense': 0 }))]).toEqual([true, false]);
  });

  it('un voyage demande un Bandage pour ses jours de route (CRB 038 l.31)', () => {
    const requis = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(composer(BIBLIOTHEQUE, { regles: { 'maladie-mode': 'full', 'voyage-etapes': false, ...regles }, coeur: '5e' }));
      banc.setState({ party: [heros('h', 40, [])] });
      return preparatifsDuTrajet(banc.getState(), 'groupe', [{ route: { id: 'r', km: 24, modes: ['pied'] }, jours: 8 }] as never).find((p) => p.sorte === 'pansement')?.requis;
    };
    expect([requis({}), requis({ 'voyage-jours-par-bandage': 2 })]).toEqual([2, 4]);
  });

  it('une table de jeu propose les mises de ses réglages', () => {
    const mises = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(sous({ 'jeux-de-taverne': true, ...regles }));
      banc.setState({ party: [withBourseMoney(heros('h', 40, []), fromBrass(10_000), idsDeTest)], scene: { ...emptyScene('taverne'), entities: [{ id: 'joueur', kind: 'personnage', label: 'Joueur', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, tavernGame: { id: 'al-zahr', stakeBrass: 2 } }] } as never, tavernGames: { result: null, npcId: 'joueur', jeu: { id: 'al-zahr', stakeBrass: 2 } } as never });
      expect(toBrass(bourseOf(banc.getState().party[0]))).toBe(10_000);
      return enScene(banc.getState() as never)?.conversation?.reponses.map((r) => r.id).filter((id) => id.startsWith('mise/'));
    };
    expect([mises({}), mises({ 'taverne-mise-moyenne': 3, 'taverne-mise-forte': 50 })]).toEqual([['mise/2', 'mise/10', 'mise/40'], ['mise/2', 'mise/6', 'mise/100']]);
  });
});

describe('au large', () => {
  poserLeBancDeMer();

  it('par calme plat, des voiles gardent leur Mouvement sans vent (MDG 63 l.112-122)', () => {
    const distance = (voilesSansVent: number) => {
      freshState();
      const origine = get().catalogue;
      const mer = BIBLIOTHEQUE['sea-navigation.json'] as unknown as { poursuite: object };
      (set as (p: object) => void)({ catalogue: composer({ ...BIBLIOTHEQUE, 'sea-navigation.json': { ...mer, poursuite: { ...mer.poursuite, voilesSansVent } } } as never, origine.composition) });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea, weather: { ...plan.sea.weather, vent: 'calme-plat' as const }, crisis: { kind: 'poursuite', label: 'Écumeur', distance: 50, escapeAt: 1000, foeM: 1, foeTest: { id: 'voile' }, foeSkill: 10 } } } });
      jouerLaMancheDePoursuite(get, set, { equipage: { dr: 0, rate: false }, poursuivant: { dr: 0, rate: false } });
      const { crisis } = get().travelPlan!.sea!;
      (set as (p: object) => void)({ catalogue: origine });
      return crisis?.kind === 'poursuite' ? crisis.distance : undefined;
    };
    const [un, six] = [distance(1), distance(6)];
    expect([un, six! > un!]).toEqual([50, true]);
  });
});
