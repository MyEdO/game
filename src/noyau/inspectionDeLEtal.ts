/** L’inspection, l’estimation, la réparation et le marchandage. */
import { nomDe } from '../engine/nom';
import type { Jeu } from './etat';
import { Combatant, DIFFICULTE_PAR_DEFAUT, ItemInstance, type Difficulty, type TestIds } from '../engine/types';
import { essaiPour } from '../engine/items/charge';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { objetTenu } from '../engine/items/gabarit';
import { detecterLObjet, exclureLaMagie, jaugerLObjet, porteUneAura, resteAApprendre, telQueSu } from '../engine/items/connaissance';
import { objetsPris } from '../engine/items/inventaire';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { itemLabel } from '../engine/items/don';
import { cleDuTravail, degatsSubis, isRepairable, itemRepairCostBrass, remettreEnEtat } from '../engine/repair';
import { facteurDePrixDeLObjet } from '../engine/size';
import { issueDuMarchandage, variationDuMarchandage, type BargainOutcome } from '../engine/bargain';
import { estJete } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import {
  entreeDeFait,
  faitDeConnaissance,
  faitDObjet,
  faitDePrix,
  quiSApprennent,
  type Applique,
  type ConnaissanceDObjet,
  type ObjetTenu,
} from '../engine/faits';
import { modificateursSociauxPsy, peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { testDeRegle } from '../engine/reglesChiffrees';
import { sourceCombattant } from '../engine/psychology';
import { sansLesHais } from './accueil';
import { vendeurAuPreset } from './monde/sceneNpc';
import { hasBargainBonus } from '../engine/combatFeatures/dispatch';
import { appraiseEstimate } from '../engine/appraisal';
import { hasTalent } from '../engine/canauxDeMagie';
import { availabilitySearchBonus, baseDuStock } from '../engine/disponibilite';
import { difficultySchema } from '../data/schemas/grammaire/valeurs/difficulte';
import { effetAgit } from '../engine/suspension';
import { t, t as msg } from '../i18n';
import { add as moneyAdd, fromBrass, toBrass, type Money } from '../engine/money';
import { payFromGroup, partsDuGain, cotisationDeLaCompagnie, creditBourse, payerUnHerosDeLaCompagnie, refusDuMontant, type Cotisation } from './bourseFlow';
import { refusDePrendreALHomme, tientSaBourse } from './lieutenants';
import { piloteIAAgit } from './netOwnership';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef, derivedStake, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogEntryOf } from '../engine/articles';
import { dataLabel } from '../data/schemas/dataLabel';
import { oppositionDeLEtape } from './jetDeLEtape';
import { idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import { entiteDuMarchand } from './preneurDeLEtal';
import { composeRollLabel, stepDetail } from './libellesDeJet';
import { dieStep, worldStep } from './etapesSansTest';
import { participantsDuJet } from './jetDeGroupe';
import type { BuiltCascadeStep } from './stepBrand';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { designeGaranti } from './ligneDeJet';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { poserDansLeBrouillon } from './verdictsDInterlude/composition';
import { commanderLaPiece, pieceEnCours } from './pieceAuComptoir';
import { garanti } from '../lib/garanti';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import type { ContrepartieDeMarchandage, OpposantDeMarchandage } from './pendings/test';
import type { LootGear } from './pendings/butin';
import { ligneApprise, objetsDeLaLigne } from './effets/butin';
import { etapeDeMarchandage, jetDeLOpposant, marchandeurDuGroupe, oppositionDuMarchand, oppositionEnvers, VAINQUEUR_DU_GROUPE } from './negoceDeCargaison';
import { ouvrirLeLot, type ContextesDeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { cleDeBillet } from './worldMap';
import { coutDesMateriaux, type EtatDuMarche } from './opsDIntermede';
import { traitsDeDressage } from '../engine/possession';
import { cederLesUnites } from './commerceDesUnites';
import { refuserGeste } from './refusVisible';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { IdDArticle, IdDeLigneDeButin, IdDeTravail, IdDObjet } from './designations';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { refusDInventaire, refuseSi } from './verrousDeFiche';
import { ventesAvec } from './coursDesBiens';
import { acheteurDe, difficulteAuDessusDuStatut } from './tenirLesComptes';
import { ecrireLExemplaire, exemplairesDuHeros, patchDuTransfert, porteurDeLObjet, refusDuHerosPorteur } from './monde/carrier';
import { avecLaCompagnie, effectifDeLaCompagnie, membreParId } from './compagnies';
import { francTireur } from '../engine/gages';
import { noterLeRecel } from './adhesions';
import { subirLEnergieEtrangere } from './combat/contrecoupDuSort';
import { entreeDeCompte } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import {
  articleDeLObjet,
  chercherLaDisponibilite,
  devisDeVente,
  encaisserALEtal,
  ficheDuMarchand,
  finalizeSearchAvailability,
  genererLeReassort,
  graineDuReassort,
  objetDUnMembre,
  objetsAuLot,
  ouvrirLaBoutique,
  ouvrirLeMarchand,
  payerLesAchats,
  quitterLeMarchand,
  reaffecterLAchat,
  recelDuHeros,
  refuserLeMarche,
  removeSold,
  repartirLesAchats,
  unitesDeLEtal,
} from './merchantFlow';
import {
  ajouterAuPanier,
  BROUILLON_DE_TROC_VIDE,
  type BrouillonDeTroc,
  contexteDAchat,
  contrepartieDeLEtal,
  destinataireDe,
  enMoins,
  facteurDeLaTaille,
  ficheDuRayon,
  lireLeRecoursDeGuilde,
  listedBrassOf,
  marketRule,
  type MerchantState,
  type ModeDeMarche,
  porteursDeLaVisite,
  RAGOT_AU_MARCHE,
  refusDeLaContrepartie,
  sansMarchandage,
  stockApresRecours,
  tailleDeLArticle,
  titulairesPourLeMarche,
} from './etalDuMarchand';
import {
  MERCHANT_APPRAISE_KIND,
  MERCHANT_BARGAIN_KIND,
  MERCHANT_DRESSAGE_KIND,
  MERCHANT_INSPECTION_KIND,
  MERCHANT_RAGOT_KIND,
  MERCHANT_GUILD_AVAILABILITY,
  MERCHANT_GUILD_CHOICE,
  MERCHANT_GUILD_GOSSIP,
  MERCHANT_GUILD_QUANTITY,
} from './genresDuMarchand';
import { demandeDuTroc, devisDeTroc, troquerLesObjets, unitesCedees } from './troc';

/** L'inspection que le marchand de la visite fait d'un objet au prix feint (`prixFeint.reperage`) que le `geste` lui cède : la
 *  première, s'il a le Talent requis. ISS 13 l.39 */
function etapeDInspection(s: Jeu & CatalogueDeLaPartie, geste: 'vente' | 'troc'): BuiltCascadeStep | undefined {
  const { merchant: m, catalogue: cat } = s;
  const marchand = m && ficheDuMarchand(s, m);
  if (!marchand) return undefined;
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const troc = geste === 'troc' ? demandeDuTroc(m) : null;
  const cedant = troc && membreParId(s, troc.giveHeroId);
  const cedes = geste === 'vente' ? devisDeVente(m, s, resolveTrapping, cat).lignes.flatMap((l) => (l.refus ? [] : [l.it]))
    : troc && cedant ? objetsPris(cedant, unitesCedees(cedant, troc.giveArticle, devisDeTroc(m, s, troc, resolveTrapping, cat).quote?.giveCount ?? 0, s, cat)) : [];
  const feint = cedes.find(({ prixFeint: p }) => p?.reperage && (p.jusquA ?? Infinity) > s.gameTime && p.inspecte?.[m.entityId] === undefined
    && (!p.reperage.talent || hasTalent(marchand, p.reperage.talent.id, cat)));
  const reperage = feint?.prixFeint?.reperage;
  if (!feint || !reperage) return undefined;
  const { skill, characteristic, difficulty } = reperage;
  return monoStep({
    id: `${MERCHANT_INSPECTION_KIND}-${m.entityId}-${feint.uid}`, kind: MERCHANT_INSPECTION_KIND,
    label: composeRollLabel(undefined, feint.label, { skill, characteristic }, cat),
    actor: marchand, ligne: { test: designeGaranti({ skill, characteristic }, marchand.id) }, difficulty,
    stake: stakeRef('flux', 'marchand-inspecter', undefined, cat), meta: { aEvaluer: feint.uid, mode: geste },
  }, cat);
}

/** Le marchand de la visite inspecte-t-il d'abord ce que le `geste` lui cède ? Son Test ouvert conclut le geste, ou l'arrête. */
function inspecterDAbord(get: Get, set: Set, geste: 'vente' | 'troc'): boolean {
  const step = etapeDInspection(get(), geste);
  if (step) ouvrirLEtape(get, set, step, t('mf.inspection'));
  return !!step;
}

/** Conclut la vente du panier (parité achat/`payerLesAchats`) : crédite le devis `devisDeVente` au porteur de chaque objet, ou en parts à la compagnie (`partsDuGain`) pour ce que porte un franc-tireur, et pour tout sous la règle `solde-des-hommes-de-main`, honore la négociation
 *  de vente, et compte à chaque porteur ce que son receleur a écoulé (`recelDuHeros`), à la compagnie ses exemplaires à cours (`Compagnie.ventes`). À l'étal d'une contrepartie (`contrepartieDeLEtal`), elle paie chaque gain de sa cotisation
 *  (`payerUnHerosDeLaCompagnie`), puis chaque instance vendue, seule, passe à son receveur (`patchDuTransfert`) ; sinon les
 *  objets sortent de leurs porteurs. MyEdO/game#7016 */
function vendreLeLot(get: Get, set: Set): void {
  const s = get();
  const cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const devis = devisDeVente(m, s, objetDuNarratif(s.campaignNarratif, cat), cat);
  const vendues = devis.lignes.filter((l) => !l.refus);
  const gainByHero: Record<string, Money> = {};
  const enCommun = regle('solde-des-hommes-de-main', cat);
  const unites = devis.unites.filter((u) => !u.refus);
  for (const l of [...vendues, ...unites]) {
    const parts = enCommun || francTireur(l.hero, cat) ? partsDuGain(s, l.gain, cotisationDeLaCompagnie(s, m.compagnie, entiteDuMarchand(s, m)?.merchant?.portee)) : { [l.hero.id]: l.gain };
    for (const [heroId, part] of Object.entries(parts)) if (toBrass(part) > 0) gainByHero[heroId] = moneyAdd(gainByHero[heroId] ?? fromBrass(0), part);
  }
  const source = { libelle: t('mf.vente') };
  const faits: Applique = [];
  const contrepartie = contrepartieDeLEtal(s, m);
  for (const heroId of new Set(vendues.map((l) => l.hero.id))) {
    const recel = recelDuHeros(s, m, heroId, objetsAuLot(s, m, heroId), objetDuNarratif(s.campaignNarratif, cat), cat);
    const brass = [...recel?.valeurs.values() ?? []].reduce((n, v) => n + v, 0);
    if (recel && brass > 0) noterLeRecel(get, set, recel.receleur, heroId, brass);
  }
  const ventes = ventesAvec(s, m.compagnie, new Set(vendues.map((l) => l.it.uid)), objetDuNarratif(s.campaignNarratif, cat));
  if (ventes) set((e) => ({ compagnies: avecLaCompagnie(e.compagnies, m.compagnie, (c) => ({ ...c, ventes })) }));
  if (!contrepartie) {
    const retrait = removeSold(get(), vendues, faits, source, cat);
    set((e) => ({ merchant: e.merchant ? { ...e.merchant, sellCart: [], bargainSellUsed: true } : e.merchant, ...retrait }));
  }
  faits.push(...cederLesUnites(get, set, unites, contrepartie?.receveur, source));
  for (const [heroId, g] of Object.entries(gainByHero)) {
    faits.push(...(contrepartie
      ? garanti(payerUnHerosDeLaCompagnie(get, set, contrepartie.compagnie.id, heroId, g, { motif: 'achat', source }), heroId, 'vente payée (`devisDeVente`)')
      : creditBourse(get, set, heroId, g, source)));
  }
  if (contrepartie) {
    const receveur = garanti(contrepartie.receveur, contrepartie.compagnie.id, 'receveur de la vente (`devisDeVente`)');
    const { patch, faits: transfert } = patchDuTransfert(get(), vendues.map((l) => ({ de: l.hero.id, vers: receveur.id, lot: [l.it] })), cat, source);
    set((e) => ({ merchant: e.merchant ? { ...e.merchant, sellCart: [], bargainSellUsed: true } : e.merchant, ...patch }));
    faits.push(...transfert);
  }
  get().ecrireAuJournal(faits);
}

/** Coût de réparation d'un objet endommagé (LDB 63 l.62 ; LDB 62 l.133), ou de l'ajustement d'une armure au héros `pour`
 *  (ADE3 22 l.27), au prix des matériaux du lieu (LSS 41 l.101) — SOURCE UNIQUE lue par `reparerLObjet` et l'écran du
 *  marchand. */
export function coutDeReparation(s: EtatDuMarche, item: ItemInstance, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(), pour?: Combatant): Money {
  const fiche = ficheDObjetPorte(item, resolveTrapping) ?? catalogEntryOf(item.trappingId ?? '', cat);
  const su = telQueSu(item);
  return fromBrass(coutDesMateriaux(s, itemRepairCostBrass(item, fiche && item.nomTu === undefined ? listedBrassOf(fiche, cat) * facteurDePrixDeLObjet(su, cat) : 0, cat, pour)));
}

/** Qui paie le travail d'un artisan pour l'objet de `hero` à l'étal de la visite `m` : lui, ou la cotisation de sa compagnie s'il tient sa
 *  bourse (`tientSaBourse`) et ne le commande pas lui-même (`piloteIAAgit`). MyEdO/game#7875 */
const cotisationDuTravail = (s: Jeu, m: Pick<MerchantState, 'compagnie'>, hero: Combatant): Cotisation | undefined =>
  (tientSaBourse(s, hero) && !piloteIAAgit(hero.id) ? cotisationDeLaCompagnie(s, m.compagnie) : { heros: hero.id });

/** Refus de réparer `item`, ou de l'ajuster au héros `pour`, aux frais de qui paie (`cotisationDuTravail`) : la raison affichée, ou `null`. Tombe dans
 *  `reparerLObjet`, lu par l'écran. */
export function refusDeReparation(s: Jeu, m: Pick<MerchantState, 'compagnie'>, hero: Combatant, item: ItemInstance, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(), pour?: Combatant): RaisonDuRefus | null {
  return refusDuMontant(s, coutDeReparation(s, item, resolveTrapping, cat, pour), cotisationDuTravail(s, m, hero)) && { motif: pour ? 'bourseInsuffisantePourLAjustement' : 'bourseInsuffisantePourLaReparation', objet: dataLabel(item.label) };
}

/** Chaque travail d'un artisan pour un membre de la compagnie de la visite `m` (MyEdO/game#5251 ; MyEdO/game#5214), sous sa
 *  clé `cle` (`cleDuTravail`) : un objet abîmé à réparer, ses engins de siège compris (`exemplairesDuHeros`), une armure qui va mal à son porteur à lui ajuster (`pour`, `essaiPour`) ; avec ce
 *  qui le refuse : une arme réduite à l'état improvisé (`isRepairable`), le bien d'un homme de main (`refusDePrendreALHomme`), puis la bourse de son porteur
 *  (`refusDeReparation`). ADE3 22 l.27 */
export function objetsAReparer(s: Jeu, m: MerchantState, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): { cle: string; hero: Combatant; item: ItemInstance; pour?: Combatant; refus: RaisonDuRefus | null }[] {
  const contrepartie = contrepartieDeLEtal(s, m);
  const refusDuPrix = (hero: Combatant, item: ItemInstance, pour?: Combatant) =>
    refusDePrendreALHomme(s, hero, [item]) ?? refusDeReparation(s, m, hero, item, resolveTrapping, cat, pour) ?? refusDeLaContrepartie(contrepartie, coutDeReparation(s, item, resolveTrapping, cat, pour));
  return effectifDeLaCompagnie(s, m.compagnie).flatMap((hero) => exemplairesDuHeros(s, hero).flatMap((item) => [
    ...(degatsSubis(item) > 0 ? [{ cle: cleDuTravail(item.uid, false), hero, item, refus: isRepairable(item) ? refusDuPrix(hero, item) : { motif: 'irreparable' as const, objet: dataLabel(item.label) } }] : []),
    ...(essaiPour(item, hero, cat) === 'mal' ? [{ cle: cleDuTravail(item.uid, true), hero, item, pour: hero, refus: refusDuPrix(hero, item, hero) }] : []),
  ]));
}

/** Le travail `cle` d'un artisan (`objetsAReparer`) — armure (LDB 63 l.62 ; ADE3 22 l.27) OU arme (LDB 62 l.133), au coût
 *  `coutDeReparation`, aux frais de qui paie (`cotisationDuTravail`). Le choix `marchand.reparer` ne l'admet que sans refus. */
function reparerLObjet(get: Get, set: Set, cle: IdDeTravail): void {
  const s = get();
  const cat = s.catalogue;
  const etal = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const { hero, item, pour } = garanti(objetsAReparer(s, etal, resolveTrapping, cat).find((o) => o.cle === cle), cle, 'travail de l’artisan');
  const cout = coutDeReparation(s, item, resolveTrapping, cat, pour);
  const source = { libelle: t(pour ? 'mf.ajustement' : 'mf.reparation') };
  const paye = garanti(payFromGroup(get, set, cout, { motif: 'reparation', source }, cotisationDuTravail(s, etal, hero)), cle, 'réparation payée (`objetsAReparer`)');
  const contrepartie = contrepartieDeLEtal(s, etal);
  set((s) => ecrireLExemplaire(s, hero.id, item.uid, (it) => remettreEnEtat(it, cat, undefined, pour), cat));
  get().ecrireAuJournal([
    ...paye.faits, ...encaisserALEtal(get, set, contrepartie, cout, source),
    entreeDeFait(hero, pour ? faitDObjet(hero, objetTenu(item), 'ajustee') : faitDObjet(hero, objetTenu(item), 'reparee')),
  ]);
}

/** Ouvre le Marchandage des négociateurs `negociateurs` contre l'`opposant`, dont le jet tombe au lot
 *  (`genererLeMarchandage`), pour la `contrepartie`. LDB 59 l.43 */
export function ouvrirMarchandage(get: Get, set: Set, contrepartie: ContrepartieDeMarchandage, opposant: OpposantDeMarchandage, negociateurs: Combatant[]): void {
  ouvrirLeLot(get, set, { cible: 'marchandage', contrepartie, opposant, negociateurs: negociateurs.map((h) => h.id) }, contrepartie.titre);
}

/** La Difficulté du Marchandage de l'échoppe ouverte : sous « Tenir les comptes », à l'achat, celle de l'article le plus cher du panier
 *  au-dessus du Statut de l'acheteur (`difficulteAuDessusDuStatut`). LDB 59 l.11 ; MyEdO/game#8017 */
function difficulteDuMarchandage(s: EtatDeLEtal, mode: ModeDeMarche | undefined): Difficulty {
  const { merchant: m, catalogue: cat } = s;
  if (!m || mode !== 'achat' || !marketRule(entiteDuMarchand(s, m), 'tenirComptes', cat)) return DIFFICULTE_PAR_DEFAUT;
  const contexte = contexteDAchat(s, m, cat);
  const acheteur = acheteurDe(contexte, cat);
  const prix = m.cart.filter((c) => !c.commande).flatMap((c) => Array.from({ length: c.qty }, (_, rang) => {
    const entry = ficheDuRayon(m, c.id, cat);
    return entry ? listedBrassOf(entry, cat) * facteurDeLaTaille(c.id, tailleDeLArticle(c.id, destinataireDe(contexte, c, rang) ?? contexte.party[0], cat), cat) : 0;
  }));
  return acheteur ? difficulteAuDessusDuStatut(acheteur, Math.max(0, ...prix), cat) : DIFFICULTE_PAR_DEFAUT;
}

/** Le jet de l'opposant, puis l'étape de Marchandage (`etapeDeMarchandage`) des négociateurs, soutenus par le groupe, ou entre eux ailleurs que chez lui, porte
 *  UNIQUE des deux contreparties (marchand, billet). La fiche du marchand ou du vendeur lui vaut ses Psychologies envers celui qui marchande
 *  (`OpposedFreeze.selonLeJeteur`). LDB 59 l.43 ; LDB 12 l.187-200 ; EDO 09 l.67 ; LDB 21 l.19, l.39 */
function genererLeMarchandage(s: EtatDeLEtal, { contrepartie, opposant, negociateurs }: ContextesDeLot['marchandage'], tirer: TirerAuLot): RenduDuLot {
  const cat = s.catalogue;
  const { titre, ...c } = contrepartie;
  const membresDe = (etat: Jeu) => negociateurs.map((id) => garanti(porteurParId(etat, id), id, 'négociateur'));
  const membres = membresDe(s);
  const pnj = c.kind === 'billet' ? (c.vendeur === undefined ? undefined : vendeurAuPreset(s, c.vendeur)) : s.merchant ? ficheDuMarchand(s, s.merchant) : undefined;
  const marchandeur = pnj && marchandeurDuGroupe(membres, cat);
  const envers = (de: Combatant, h: Combatant) => modificateursSociauxPsy(de, sourceCombattant(h), cat);
  const jet = jetDeLOpposant(opposant, tirer, cat, pnj && marchandeur && envers(pnj, marchandeur));
  const selonLeJeteur = pnj && Object.fromEntries(membres.map((h) => [h.id, h === marchandeur ? jet : oppositionEnvers(jet, opposant.valeur, envers(pnj, h), cat)]));
  const meta = {
    ...(c.kind === 'marchand' ? { mode: c.mode } : { compagnie: c.compagnie, routeId: c.routeId, vehicule: c.vehicule, depuis: c.depuis }),
    opposed: { ...oppositionDuMarchand(jet, opposant.label), ...(selonLeJeteur ? { selonLeJeteur } : {}) },
  };
  return { poser: (get, set) => {
    const la = get();
    const soutiens = (c.kind === 'billet' ? c.compagnie : la.merchant?.compagnie) === la.compagnieDuGroupe ? sansLesHais(la, pnj, la.party) : membresDe(la);
    ouvrirLEtape(get, set, etapeDeMarchandage(la, membresDe(la), MERCHANT_BARGAIN_KIND, titre, combatStakeRef(MERCHANT_BARGAIN_KIND, undefined, la.catalogue), meta, {}, la.catalogue, soutiens, difficulteDuMarchandage(la, c.kind === 'marchand' ? c.mode : undefined), pnj), titre);
  } };
}

/** Le refus d'un Marchandage qu'aucun des `membres` ne peut tenter ; `null` sinon. LDB 59 l.43 */
export const refusSansNegociateur = (membres: readonly Combatant[], cat: Catalogue): RaisonDuRefus | null =>
  (membres.some((h) => peutTenter(h, { skill: { id: 'marchandage' }, characteristic: 'sociabilite' }, cat)) ? null : { motif: 'sansNegociateur' });

/**
 * Raison du refus de Marchandage pour le `mode` demandé, ou `null` si le Test peut être lancé.
 * LDB 59 l.7, l.43
 */
export function refusDeMarchandage(s: Jeu, m: MerchantState, mode: ModeDeMarche, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (sansMarchandage(entiteDuMarchand(s, m), cat)) return { motif: 'marchandageOte' };
  if (m.soured) return { motif: 'marchandMefiant' };
  if (m.bargainLocked) return { motif: 'marchandageVerrouille' };
  if (mode === 'achat' ? m.bargainBuy : m.bargainSell) return { motif: 'dejaMarchande' };
  return refusSansNegociateur(sansLesHais(s, ficheDuMarchand(s, m), porteursDeLaVisite(s, m)), cat);
}

function marchanderLePrix(get: Get, set: Set, mode: ModeDeMarche): void {
  const s = get();
  const { merchant, catalogue: cat } = s;
  const m = garanti(merchant, 'marchand', 'échoppe ouverte');
  const arch = garanti(entreeDe('merchants', m.archetype, cat), m.archetype, 'marchandage');
  const pnj = ficheDuMarchand(s, m);
  ouvrirMarchandage(get, set, { kind: 'marchand', mode, titre: msg(mode === 'achat' ? 'out.bargainTitreAchat' : 'out.bargainTitreVente') }, { label: dataLabel(arch.label), valeur: arch.bargainSkill }, sansLesHais(s, pnj, porteursDeLaVisite(s, m)));
}

/** Ce que fait le Marchandage jeté `step`, le groupe défendant contre le jet figé de l'opposant (`VAINQUEUR_DU_GROUPE`) :
 *  son issue, que sa contrepartie fige ; la méfiance du marchand qui l'emporte de beaucoup ; et ce qu'il écrit, que sa
 *  fenêtre annonce avant la validation et que son application journalise : le prix que la variation fait aux prix du
 *  marchand (`bargainBuyFactor`, `bargainSellFactor`), aucun pour un billet, qui lit son palier (`prixParPassager`), ni
 *  pour une variation nulle, puis la méfiance. LDB 59 l.43, l.54 ; LDB 12 l.160 */
export function prixDuMarchandage(s: Jeu, step: CascadeStep, cat: Catalogue = catalogueDuProcessus()): { issue: BargainOutcome; mefiance: boolean; applique: Applique } {
  const jet = garanti(estJete(step.result) ? step.result : undefined, step.id, 'jet du Marchandage');
  const opp = garanti(oppositionDeLEtape(step, jet), step.id, 'opposition figée du Marchandage');
  const joueur = garanti(step.actorId ? porteurParId(s, step.actorId) : undefined, step.actorId, 'marchandeur');
  const issue = issueDuMarchandage({ attackerWins: VAINQUEUR_DU_GROUPE[opp.winner] === 'attaquant', netSL: opp.netSL }, hasBargainBonus(joueur, cat));
  const mode: ModeDeMarche | null = step.meta?.routeId !== undefined ? null : step.meta?.mode === 'vente' ? 'vente' : 'achat';
  // LDB 59 l.43 ; ADE3 34 l.19
  const mefiance = !!mode && !issue.won && !effetAgit(joueur, 'bonne-impression') && issue.drNet >= getTestPolicy(cat).paliers.stupefiant;
  const variation = mode ? variationDuMarchandage(issue, mode) : 0;
  return { issue, mefiance, applique: [
    ...(mode && variation ? [entreeDeFait(joueur, faitDePrix(joueur, variation, mode))] : []),
    ...(mefiance ? [{ sorte: 'mefiance' as const, marchand: garanti(step.meta?.opposed, step.id, 'opposant du Marchandage').attackerName }] : []),
  ] };
}

/** L'application du Marchandage jeté `step` : son issue figée sur sa contrepartie, les prix de la visite du marchand et
 *  sa méfiance, ou le billet de sa compagnie (`Compagnie.marchandagesDeBillet`, EDO 09 l.67), et ce que `prixDuMarchandage` écrit. « Refuser le
 *  marché » (`step.chosen`) consomme le Marchandage : le billet garde son prix sans rabais, l'échoppe refuse le marché
 *  de ce côté (`refuserLeMarche`). LDB 59 l.43 ; CRB 028 l.182 */
function acquitterLeMarchandage(get: Get, set: Set, step: CascadeStep): Applique {
  const { issue, mefiance, applique } = prixDuMarchandage(get(), step, get().catalogue);
  const meta = step.meta ?? {};
  const refuse = step.chosen === 'refuser';
  if (meta.routeId !== undefined) {
    const cle = cleDeBillet(String(meta.routeId), String(meta.vehicule), String(meta.depuis));
    set((s) => ({ compagnies: avecLaCompagnie(s.compagnies, String(meta.compagnie), (c) => ({ ...c, marchandagesDeBillet: { ...c.marchandagesDeBillet, [cle]: refuse ? issueDuMarchandage(null, false) : issue } })) }));
    return refuse ? [] : applique;
  }
  const mode: ModeDeMarche = meta.mode === 'vente' ? 'vente' : 'achat';
  set((s) => ({ merchant: s.merchant ? { ...s.merchant, ...(mode === 'vente' ? { bargainSell: issue } : { bargainBuy: issue }), soured: s.merchant.soured || mefiance } : s.merchant }));
  if (!refuse) return applique;
  refuserLeMarche(get, set, mode);
  return applique.filter((e) => 'sorte' in e && e.sorte === 'mefiance');
}

/** Talent « Détection d'artefact », id stable — LDB 10 l.334. */
const DETECT_TALENT = 'detection-d-artefact';

/** Compétence testée par CHAQUE mode de l'étape Évaluation/Détection, par id STABLE — SOURCE UNIQUE de ses refus et
 *  de son étape (`openAppraise`). Détection : Talent « Détection d'artefact » (`LDB 10 l.334`). Les Caractéristiques
 *  associées sont celles de `skills.json`. */
export const APPRAISE_SKILL = {
  evaluation: { skill: { id: 'evaluation' }, characteristic: 'intelligence' },
  detection: { skill: { id: 'intuition' }, characteristic: 'initiative' },
} as const satisfies Record<string, TestIds>;

/** Un mode de l'évaluation (`APPRAISE_SKILL`) : l'Évaluation (LDB 59 l.41) ou la Détection d'artefact (LDB 10 l.334). */
export type ModeDEvaluation = keyof typeof APPRAISE_SKILL;
/** Le mode d'`evaluerLObjet` appelé sans mode. */
export const MODE_D_EVALUATION_PAR_DEFAUT = 'evaluation' satisfies ModeDEvaluation;

/** Les porteurs du Talent dans `party` sans tentative de la Détection de `cible`, qui seuls touchent l'objet.
 *  LDB 10 l.334 */
const sansDetection = (party: readonly Combatant[], cible: CibleDeDetection, cat: Catalogue): Combatant[] =>
  party.filter((h) => hasTalent(h, DETECT_TALENT, cat) && !cible.detectTriedBy?.includes(h.id));

/** Ce que la Détection lit de sa cible (objet porté ou ligne de butin) : qui l'a déjà tentée. */
interface CibleDeDetection { label?: string; detectTriedBy?: readonly string[] }

/** Détection : le refus nomme le Talent, pas la Compétence — LDB 10 l.334. */
const appraiseNobody = (mode: ModeDEvaluation, cat: Catalogue): RaisonDuRefus => refusPersonneNePeutTenter(
  mode === 'detection' ? { action: refLabel('talents', { id: DETECT_TALENT }, undefined, cat) } : { skill: APPRAISE_SKILL[mode].skill });

/** Refus NOMMÉ d'une Évaluation que personne ne peut tenter (LDB 09 l.30) ; `null` sinon. Le geste de l'UI en dérive. */
export function appraiseRefus(party: Combatant[], cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return party.some((h) => peutTenter(h, APPRAISE_SKILL.evaluation, cat)) ? null : appraiseNobody('evaluation', cat);
}

/** Refus de la Détection d'artefact de `cible` : personne n'a le Talent, ou chacun de ses porteurs l'a déjà tentée
 *  sur elle ; `null` sinon. LDB 10 l.334 */
export function refusDeDetection(
  party: Combatant[], cible: CibleDeDetection & { label: string }, cat: Catalogue = catalogueDuProcessus(),
): RaisonDuRefus | null {
  const peut = (h: Combatant) => peutTenter(h, APPRAISE_SKILL.detection, cat);
  if (!sansDetection(party, {}, cat).some(peut)) return appraiseNobody('detection', cat);
  return sansDetection(party, cible, cat).some(peut) ? null : { motif: 'detectionDejaTentee', objet: dataLabel(cible.label) };
}

/** Ouvre l'Évaluation ou la Détection d'artefact de `aEvaluer` (`cibleAEvaluer`), objet d'inventaire ou ligne de butin
 *  encore en fenêtre : une étape de groupe, que le groupe tente à l'Évaluation, et les porteurs du Talent qui ne l'ont
 *  pas tentée à la Détection. LDB 59 l.41 ; LDB 10 l.334 ; LDB 12 l.187-200 */
function openAppraise(get: Get, set: Set, aEvaluer: IdDObjet | IdDeLigneDeButin, mode: ModeDEvaluation, cible: CibleDEvaluation): void {
  const { party, catalogue: cat } = get();
  const step = monoStep({
    id: idDansLaSequence(get, MERCHANT_APPRAISE_KIND, 'test'),
    kind: MERCHANT_APPRAISE_KIND,
    label: composeRollLabel(undefined, cible.label, APPRAISE_SKILL[mode], cat),
    groupe: { membres: mode === 'detection' ? sansDetection(party, cible, cat) : party },
    test: APPRAISE_SKILL[mode], ...(mode === 'detection' ? { contexte: 'artefactMagique' as const } : {}),
    difficulty: 'intermediaire',
    stake: stakeRef('flux', mode === 'detection' ? 'evaluation-detecter' : 'evaluation-evaluer', undefined, cat),
    meta: { aEvaluer, mode },
  }, cat);
  ouvrirLEtape(get, set, garanti(step, aEvaluer, 'étape d’évaluation (`refusDEvaluation`)'), dataLabel(cible.label));
}

/** Ce qu'évalue `evaluerLObjet` : l'objet qu'un héros porte (`objetDUnMembre`), sinon la ligne d'un butin encore en fenêtre
 *  (`butin` puis `victoire`) ; sa cible ouverte (`openAppraise`) et ce que lisent ses refus. `null` : l'uid ne désigne ni
 *  l'un ni l'autre. */
function cibleAEvaluer(s: Jeu & CatalogueDeLaPartie, uid: string, cat: Catalogue): { target: Parameters<typeof patchAppraiseTarget>[2]; cible: CibleDEvaluation; objet: ItemInstance } | null {
  const item = objetDUnMembre(s, uid)?.item;
  if (item) return { target: { itemUid: uid }, cible: { ...item, label: itemLabel(item, cat) }, objet: item };
  for (const scope of ['butin', 'victoire'] as const) {
    const ligne = ligneDuButin(s, scope, uid);
    if (ligne) return { target: { gear: { scope, uid } }, cible: cibleDeLaLigne(ligne), objet: objetsDeLaLigne(s, ligne)[0] };
  }
  return null;
}

/** Ce que lit le refus d'une Évaluation : le nom de la cible, la Détection déjà tentée et le jour de l'Évaluation
 *  manquée. */
type CibleDEvaluation = CibleDeDetection & { label: string; appraiseTriedDay?: number };

/** La cible d'Évaluation d'une ligne de butin : l'objet que son lot transfère, sinon son Effet d'origine, sous le nom de
 *  la ligne. */
export const cibleDeLaLigne = (g: LootGear): CibleDEvaluation => ({ ...(g.transfert ? g.transfert.lot[0] : g.effect), label: g.label });

/** Les jours qui restent, au jour `jour`, avant de retenter l'Évaluation manquée de `cible` (règle maison
 *  `marche-evaluation-delai-jours`) ; 0 : elle se retente. */
const joursAvantDeRetenter = (cible: Pick<CibleDEvaluation, 'appraiseTriedDay'>, jour: number, cat: Catalogue): number =>
  (cible.appraiseTriedDay === undefined ? 0 : Math.max(0, cible.appraiseTriedDay + Number(regle('marche-evaluation-delai-jours', cat)) - jour));

/** Refus de l'Évaluation (`evaluation`) ou de la Détection d'artefact (`detection`) de `cible` au jour `jour` : manquée trop
 *  récemment (règle maison `marche-evaluation-delai-jours`), personne ne peut la tenter (LDB 09 l.30), ou chaque
 *  détecteur l'a déjà tentée (LDB 10 l.334) ; `null` sinon. Le verbe et la fenêtre du butin le lisent. */
export function refusDEvaluation(
  party: Combatant[], cible: CibleDEvaluation, mode: ModeDEvaluation, jour: number, cat: Catalogue = catalogueDuProcessus(),
): RaisonDuRefus | null {
  if (mode === 'detection') return refusDeDetection(party, cible, cat);
  const jours = joursAvantDeRetenter(cible, jour, cat);
  return jours > 0 ? { motif: 'evaluationARetenter', objet: dataLabel(cible.label), jours } : appraiseRefus(party, cat);
}

/** Évaluation (LDB 59 l.41) ou Détection d'artefact (LDB 10 l.334) d'un objet porté par un héros, ou d'une ligne de
 *  butin ENCORE en fenêtre, révélée avant de choisir qui l'emporte. Chaque refus est dit. */
export function evaluerLObjet(get: Get, set: Set, aEvaluer: IdDObjet | IdDeLigneDeButin, mode: ModeDEvaluation = MODE_D_EVALUATION_PAR_DEFAUT): void {
  if (porteurDeLObjet(get(), aEvaluer) && (refuseSi(get, set, (s) => refusDInventaire(s)) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, aEvaluer)))) return;
  const cat = get().catalogue;
  const cible = cibleAEvaluer(get(), aEvaluer, cat);
  if (!cible) return void refuserGeste(get, set, { motif: 'objetSansPorteur' });
  if (refuseSi(get, set, (s) => refusDEvaluation(s.party, cible.cible, mode, dayIndex(s.gameTime), cat))) return;
  openAppraise(get, set, aEvaluer, mode, cible.cible);
}

/** La ligne `uid` du butin `scope` encore en fenêtre. */
const ligneDuButin = (s: Jeu, scope: 'butin' | 'victoire', uid: string) => (scope === 'butin' ? s.pendingLoot : s.pendingVictory)?.gear?.find((g) => g.uid === uid);

/** Patch la cible de l'Évaluation/Détection — objet porté par un héros (`objetDUnMembre`) ou ligne de butin en fenêtre. */
function patchAppraiseTarget(get: Get, set: Set, pa: { itemUid?: string; gear?: { scope: 'butin' | 'victoire'; uid: IdDeLigneDeButin } },
  { detecteur, apprendre = () => {}, ...patch }: { apprendre?: (it: ItemInstance) => void; magicKnown?: boolean; detecteur?: readonly string[]; appraiseTriedDay?: number }): void {
  /** La Détection tentée par chaque participant de `detecteur` s'ajoute à la liste de sa cible. LDB 10 l.334 */
  const avecDetecteur = (cible: { detectTriedBy?: string[] }) => (detecteur ? { detectTriedBy: [...(cible.detectTriedBy ?? []), ...detecteur] } : {});
  if (pa.gear) {
    const key = pa.gear.scope === 'butin' ? 'pendingLoot' : 'pendingVictory';
    const { uid } = pa.gear;
    set((s) => {
      const bucket = s[key];
      if (!bucket?.gear?.some((g) => g.uid === uid)) return {};
      const gear = bucket.gear.map((g) => {
        if (g.uid !== uid) return g;
        if (g.transfert) {
          const [objet, ...contenu] = g.transfert.lot;
          const tete = { ...objet, ...patch, ...avecDetecteur(objet) };
          apprendre(tete);
          return { ...g, label: itemLabel(tete, get().catalogue), transfert: { ...g.transfert, lot: [tete, ...contenu] } };
        }
        return ligneApprise({ ...s, catalogue: get().catalogue }, { ...g, effect: { ...g.effect, ...patch, ...avecDetecteur(g.effect) } }, apprendre);
      });
      return { [key]: { ...bucket, gear } } as PatchDeFlux;
    });
    return;
  }
  const porteur = pa.itemUid === undefined ? undefined : objetDUnMembre(get(), pa.itemUid)?.heros;
  if (!porteur) return;
  set((s) => ecrireLExemplaire(s, porteur.id, pa.itemUid!, (it) => {
    Object.assign(it, patch, avecDetecteur(it));
    apprendre(it);
  }, get().catalogue));
}

/** L'application de l'Évaluation jetée `step` (LDB 59 l.41) ou de la Détection d'artefact (LDB 10 l.334) sur sa cible
 *  `evaluee` : ce qu'elle écrit, et ce que le jeteur en apprend. */
function acquitterLEvaluation(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }, { target, objet }: NonNullable<ReturnType<typeof cibleAEvaluer>>): Applique {
  const cat = get().catalogue;
  const fiche = ficheDObjetPorte(objet, objetDuNarratif(get().campaignNarratif, cat));
  const qui = garanti(step.actorId ? membreParId(get(), step.actorId) : undefined, step.actorId, 'jeteur de l’Évaluation');
  const su = structuredClone(objet);
  const apprend = (x: ConnaissanceDObjet): Applique => [entreeDeFait(qui, faitDeConnaissance(qui, objetTenu(su), x))];
  const { success, sl } = step.result;
  const etrangere = success ? [] : subirLEnergieEtrangere(get, set, qui, [fiche?.energie?.id]);
  if (step.meta?.mode === 'detection') {
    const detecteur = participantsDuJet(step);
    if (!success) {
      patchAppraiseTarget(get, set, target, { detecteur });
      return etrangere;
    }
    if (!porteUneAura(objet, cat)) {
      patchAppraiseTarget(get, set, target, { detecteur, apprendre: exclureLaMagie });
      return apprend({ issue: 'sansAura', valeur: 0 });
    }
    const detecter = (it: ItemInstance) => detecterLObjet(it, sl, cat); // LDB 10 l.334
    patchAppraiseTarget(get, set, target, { detecteur, magicKnown: true, apprendre: detecter });
    detecter(su);
    return apprend(resteAApprendre(su) ? { issue: 'magique', valeur: 1, ...quiSApprennent(su.qualities.filter((q, i) => objet.qualities[i].tue && !q.tue)) } : { issue: 'identifiee', valeur: 1, magie: true });
  }
  const evalueLe = { appraiseTriedDay: dayIndex(get().gameTime) };
  if (!success) {
    // LDB 12 l.94
    if (sl < 0) patchAppraiseTarget(get, set, target, evalueLe);
    return etrangere;
  }
  const jauger = (it: ItemInstance) => jaugerLObjet(it, cat);
  jauger(su);
  const inconnu = su.identified === false;
  patchAppraiseTarget(get, set, target, { apprendre: jauger, ...(inconnu ? evalueLe : {}) });
  if (inconnu) return apprend({ issue: 'evaluee', valeur: 1, inconnu: true });
  const truePriceBrass = fiche ? listedBrassOf(fiche, cat) * facteurDePrixDeLObjet(objet, cat) : 0;
  if (truePriceBrass <= 0) return apprend({ issue: 'evaluee', valeur: 1 });
  return apprend({ issue: 'evaluee', valeur: 1, estimation: appraiseEstimate((fiche?.availability ?? null) as Parameters<typeof appraiseEstimate>[0], truePriceBrass) });
}

/** Les bêtes au rayon de l'échoppe `m`. AA 68 l.5 */
export const betesDuRayon = (m: MerchantState, cat: Catalogue): IdDArticle[] =>
  m.stock.filter((l) => l.qty > 0 && catalogEntryOf(l.id, cat)?.unit?.kind === 'bete').map((l) => l.id);

/** La créature de l'article `id`, une bête du rayon. */
const beteDeLArticle = (id: IdDArticle, cat: Catalogue) => {
  const bete = garanti(catalogEntryOf(id, cat)?.unit, id, 'bête du rayon');
  return garanti(entreeDe('creatures', bete.id, cat), id, 'fiche de la bête');
};

/** Les Traits Dressé de la bête `id` du rayon : ceux de sa fiche, et ceux que la vente lui a appris (`purchase.dresse`). AA 68 l.5 */
function dressagesDe(id: IdDArticle, cat: Catalogue): { id: string }[] {
  const { traits, purchase } = beteDeLArticle(id, cat);
  return traitsDeDressage([...new Set([...(traits ?? []).map((x) => x.id), ...(purchase?.dresse ?? [])])], cat).map((id) => ({ id }));
}

/** Les Traits Dressé que le groupe a reconnus à la bête `id` de l'échoppe `m` ; `null` : personne ne les a jugés. AA 68 l.5 */
export const dressagesReconnus = (s: Pick<Jeu, 'merchantStocks'>, m: MerchantState, id: IdDArticle, cat: Catalogue): { id: string }[] | null =>
  (s.merchantStocks[m.entityId]?.dressages?.[id] === 'reconnu' ? dressagesDe(id, cat) : null);

/** Le Test de `juger-le-dressage`, à la Spécialisation de la bête `id`. AA 68 l.5 ; LDB 09 l.200-204 */
function testDuDressage(id: IdDArticle, cat: Catalogue) {
  const spec = beteDeLArticle(id, cat).specialisationDeDressage;
  const test = testDeRegle('juger-le-dressage', 'juger', cat);
  return { ...test, skill: { ...garanti(test.skill, 'juger-le-dressage', 'Compétence du jugement'), ...(spec ? { spec } : {}) } };
}

/** Refus de juger le dressage de la bête `id` au rayon de `m` : reconnu, manqué trop récemment (règle maison
 *  `marche-evaluation-delai-jours`), ou personne ne peut le tenter ; `null` sinon. AA 68 l.5 ; LDB 09 l.30 */
export function refusDeJugerLeDressage(s: Jeu, m: MerchantState, id: IdDArticle, cat: Catalogue): RaisonDuRefus | null {
  const objet = dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête du rayon').label);
  const deja = s.merchantStocks[m.entityId]?.dressages?.[id];
  if (deja === 'reconnu') return { motif: 'dressageJuge', objet };
  const jours = joursAvantDeRetenter({ appraiseTriedDay: deja }, dayIndex(s.gameTime), cat);
  if (jours > 0) return { motif: 'evaluationARetenter', objet, jours };
  const { skill } = testDuDressage(id, cat);
  return porteursDeLaVisite(s, m).some((h) => peutTenter(h, { skill }, cat)) ? null : refusPersonneNePeutTenter({ skill });
}

/** Ouvre le Test de Dressage que la compagnie de la visite tente sur la bête `id` du rayon. AA 68 l.5 ; LDB 12 l.187-200 */
function jugerLeDressage(get: Get, set: Set, id: IdDArticle): void {
  const s = get(), cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const { label, difficulty, skill } = testDuDressage(id, cat);
  const titre = stepDetail(dataLabel(label), dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête du rayon').label));
  const step = monoStep({
    id: idDansLaSequence(get, MERCHANT_DRESSAGE_KIND, 'test'), kind: MERCHANT_DRESSAGE_KIND, label: titre,
    groupe: { membres: porteursDeLaVisite(s, m) }, test: { skill }, difficulty,
    stake: derivedStake({ kind: 'regle', id: 'juger-le-dressage' }, cat), meta: { bete: id, entityId: m.entityId },
  }, cat);
  ouvrirLEtape(get, set, garanti(step, id, 'étape du dressage jugé (`refusDeJugerLeDressage`)'), titre);
}

/** L'application du dressage jugé `step` : reconnu, ou manqué ce jour. AA 68 l.5 ; LDB 12 l.94 */
function acquitterLeJugement(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const id = String(step.meta?.bete), echoppe = String(step.meta?.entityId);
  const { success, sl } = step.result;
  if (!success && sl >= 0) return [];
  set((s) => ({ merchantStocks: { ...s.merchantStocks, [echoppe]: { ...s.merchantStocks[echoppe], dressages: { ...s.merchantStocks[echoppe]?.dressages, [id]: success ? 'reconnu' as const : dayIndex(s.gameTime) } } } }));
  if (!success) return [];
  const qui = garanti(step.actorId ? membreParId(get(), step.actorId) : undefined, step.actorId, 'jeteur du dressage jugé');
  const bete: ObjetTenu = { id, nom: dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête jugée').label) };
  return [entreeDeFait(qui, faitDeConnaissance(qui, bete, { issue: 'dressageJuge', valeur: 1, dressages: dressagesDe(id, cat) }))];
}

export function creerActionsDuMarchand(get: Get, set: Set) {
  return {
    ouvrirLeMarchand: (entityId) => ouvrirLeMarchand(get, set, entityId),
    ouvrirLaBoutique: (echoppeId, compagnie) => ouvrirLaBoutique(get, set, echoppeId, compagnie),
    evaluerLObjet: (aEvaluer, mode) => evaluerLObjet(get, set, aEvaluer, mode),
  } satisfies FabriqueDuNoyau;
}

/** Les choix de l'échoppe (`CorpsDesChoix`) : `fenetreChoisir` les joue, parmi les valeurs que l'état ouvre
 *  (`OUVERTS_DU_CHOIX`). */
export function choixDuMarchand(get: Get, set: Set) {
  const ecrire = (patch: (m: MerchantState) => Partial<MerchantState>) => {
    const m = garanti(get().merchant, 'marchand', 'échoppe ouverte');
    set({ merchant: { ...m, ...patch(m) } });
  };
  const baisses = (uid: string, delta: number) => ecrire((m) => ({ sellHalvings: { ...m.sellHalvings, [uid]: (m.sellHalvings?.[uid] ?? 0) + delta } }));
  const troc = (patch: (b: BrouillonDeTroc) => Partial<BrouillonDeTroc>) => ecrire((m) => {
    const b = m.troc ?? BROUILLON_DE_TROC_VIDE;
    return { troc: { ...b, ...patch(b) } };
  });
  const pieceDe = (m: MerchantState) => garanti(pieceEnCours(get(), m, get().catalogue), m.entityId, 'pièce magique en cours').composition;
  return {
    marchand: {
      ajouterAuPanier: (id) => ajouterAuPanier(get, set, id),
      oterDuPanier: (id) => ecrire((m) => ({ cart: m.cart.map((c) => (c.id === id ? enMoins(c) : c)).filter((c) => c.qty > 0) })),
      retirerDuPanier: (id) => ecrire((m) => ({ cart: m.cart.filter((c) => c.id !== id) })),
      viderLePanier: () => ecrire(() => ({ cart: [] })),
      ajouterALaVente: (uid) => ecrire((m) => ({ sellCart: [...(m.sellCart ?? []), { uid, heroId: garanti(porteurDeLObjet(get(), uid) ?? unitesDeLEtal(get(), m, get().catalogue).find(({ bien }) => bien.uid === uid)?.hero.id, uid, 'porteur du bien vendu') }] })),
      retirerDeLaVente: (uid) => ecrire((m) => ({ sellCart: (m.sellCart ?? []).filter((c) => c.uid !== uid) })),
      viderLaVente: () => ecrire(() => ({ sellCart: [] })),
      baisserLePrix: (uid) => baisses(uid, 1),
      releverLePrix: (uid) => baisses(uid, -1),
      repartition: (uid, heroId) => { reaffecterLAchat(get, set, uid, heroId); },
      destinataire: (heroId) => ecrire(() => ({ destinataire: heroId ?? undefined })),
      payeur: (heroId) => ecrire(() => ({ payeur: heroId ?? undefined })),
      beneficiaireDuRabais: (beneficiaireId) => ecrire(() => ({ selectionRabais: beneficiaireId ? { beneficiaireId } : undefined })),
      articleAuRabais: (articleId) => ecrire((m) => ({
        selectionRabais: m.selectionRabais && { ...m.selectionRabais, articleId: articleId ?? undefined },
      })),
      jugerLeDressage: (id) => jugerLeDressage(get, set, id),
      payer: () => payerLesAchats(get, set),
      vendre: () => { if (!inspecterDAbord(get, set, 'vente')) vendreLeLot(get, set); },
      refuser: (mode) => refuserLeMarche(get, set, mode),
      marchander: (mode) => marchanderLePrix(get, set, mode),
      chercher: () => chercherLaDisponibilite(get, set),
      reparer: (cle) => reparerLObjet(get, set, cle),
      trocCeder: (uid) => {
        const { heros: { id: heroId }, item } = garanti(objetDUnMembre(get(), uid), uid, 'bien cédé');
        const article = garanti(articleDeLObjet(item), uid, 'bien cédé du catalogue');
        troc(() => ({ cede: { heroId, article } }));
      },
      trocRecevoir: (id) => troc(() => ({ recu: id, quantite: 1 })),
      trocQuantite: (n) => troc(() => ({ quantite: n })),
      pieceOuvrage: (id) => ecrire((m) => ({ piece: id === null ? undefined : poserDansLeBrouillon(pieceDe(m), 'ouvrage', id, get().catalogue) })),
      pieceCapacite: (id) => ecrire((m) => {
        const c = pieceDe(m);
        return { piece: { ...c, atouts: c.atouts.includes(id) ? c.atouts.filter((x) => x !== id) : [...c.atouts, id] } };
      }),
      pieceSort: (id) => ecrire((m) => ({ piece: poserDansLeBrouillon(pieceDe(m), 'sort', id, get().catalogue) })),
      pieceGroupe: (id) => ecrire((m) => ({ piece: poserDansLeBrouillon(pieceDe(m), 'groupe', id, get().catalogue) })),
      commanderLaPiece: () => commanderLaPiece(get, set),
      troquer: () => { if (!inspecterDAbord(get, set, 'troc')) troquerLesObjets(get, set); },
    },
  } satisfies Partial<CorpsDesChoix>;
}


export function sortiesDuMarchand(get: Get, set: Set) {
  return { marchand: () => quitterLeMarchand(get, set) } satisfies Partial<SortiesDeFenetre>;
}

export function validationsDuMarchand(get: Get, set: Set) {
  return { marchand: () => repartirLesAchats(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  MERCHANT_RAGOT_KIND, MERCHANT_BARGAIN_KIND, MERCHANT_APPRAISE_KIND, MERCHANT_DRESSAGE_KIND, MERCHANT_INSPECTION_KIND,
  MERCHANT_GUILD_CHOICE, MERCHANT_GUILD_GOSSIP, MERCHANT_GUILD_AVAILABILITY, MERCHANT_GUILD_QUANTITY,
] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [MERCHANT_GUILD_CHOICE]: (get, _set, step) => {
      if (step.chosen !== 'consulter') return {};
      const s = get();
      const cat = s.catalogue;
      const recours = lireLeRecoursDeGuilde(s, step.meta, cat);
      if (!recours) return {};
      const ragot = monoStep({
        id: `${step.id}:${MERCHANT_GUILD_GOSSIP}`,
        kind: MERCHANT_GUILD_GOSSIP,
        label: stepDetail(t('mf.guildeTitre'), dataLabel(recours.article.label)),
        groupe: { membres: titulairesPourLeMarche(s, recours.m, cat), sansSoutien: true }, test: RAGOT_AU_MARCHE,
        difficulty: difficultySchema.parse(regle('marche-ragot-de-guilde-difficulte', cat)),
        stake: combatStakeRef(MERCHANT_GUILD_GOSSIP, undefined, cat),
        meta: recours.meta,
      }, cat);
      return ragot ? { insert: [ragot] } : {};
    },
    [MERCHANT_GUILD_GOSSIP]: (get, _set, step) => {
      const recours = lireLeRecoursDeGuilde(get(), step.meta, get().catalogue);
      if (!recours || !step.result) return {};
      if (!step.result.success) return {};
      const relance = worldStep({
        id: `${step.id}:${MERCHANT_GUILD_AVAILABILITY}`,
        kind: MERCHANT_GUILD_AVAILABILITY, worldOwner: true,
        label: stepDetail(t('mf.guildeRelance'), dataLabel(recours.article.label)),
        cible: recours.seuilDeRelance,
        verdict: { reussite: t('mf.guildeArticleTrouve'), echec: t('mf.guildeArticleAbsent') },
        meta: recours.meta,
      });
      return { insert: [relance] };
    },
    [MERCHANT_GUILD_AVAILABILITY]: (get, set, step) => {
      const recours = lireLeRecoursDeGuilde(get(), step.meta, get().catalogue);
      if (!recours || !step.result?.success) return {};
      const base = baseDuStock(recours.m.settlement, get().catalogue);
      if (typeof base === 'number') return stockApresRecours(set, recours, base);
      const quantite = dieStep({
        id: `${step.id}:${MERCHANT_GUILD_QUANTITY}`,
        kind: MERCHANT_GUILD_QUANTITY,
        label: stepDetail(t('mf.guildeQuantite'), dataLabel(recours.article.label)),
        spec: base.dice,
        worldOwner: true,
        meta: recours.meta,
      });
      return quantite ? { insert: [quantite] } : {};
    },
    [MERCHANT_GUILD_QUANTITY]: (get, set, step) => {
      const recours = lireLeRecoursDeGuilde(get(), step.meta, get().catalogue);
      const base = step.de?.result?.total;
      return recours && base !== undefined ? stockApresRecours(set, recours, base) : {};
    },
    [MERCHANT_RAGOT_KIND]: (get, set, step, actor) => {
      if (!step.result) return {};
      const meta = step.meta ?? {};
      const entityId = String(meta.entityId ?? '');
      const m = get().merchant;
      if (!m || m.entityId !== entityId) return {}; // visite fermée entre-temps
      const gossipDay = step.result.success;
      finalizeSearchAvailability(get, set, entityId, Number(meta.restockPeriod ?? MINUTES_PER_DAY), gossipDay);
      if (!gossipDay) return {};
      const qui = garanti(actor, step.id, 'jeteur du Ragot réussi');
      return { applique: [entreeDeCompte({ flux: 'marche', quoi: 'disponibilite', par: { id: qui.id, nom: nomDe(qui) }, pct: availabilitySearchBonus({ gossipDay }) })] };
    },
    [MERCHANT_BARGAIN_KIND]: (get, set, step) => (estJete(step.result) ? { applique: acquitterLeMarchandage(get, set, step) } : {}),
    [MERCHANT_APPRAISE_KIND]: (get, set, step) => {
      const evaluee = cibleAEvaluer(get(), String(step.meta?.aEvaluer), get().catalogue);
      return estJete(step.result) && evaluee ? { applique: acquitterLEvaluation(get, set, { ...step, result: step.result }, evaluee) } : {};
    },
    [MERCHANT_INSPECTION_KIND]: (get, set, step) => {
      const { merchant } = get();
      const porte = objetDUnMembre(get(), String(step.meta?.aEvaluer));
      if (!merchant || !porte || !estJete(step.result)) return {};
      const { success } = step.result;
      set((s) => ecrireActeur(s, porte.heros.id, (h) => ({ ...h, items: h.items?.map((i) => (i.uid === porte.item.uid && i.prixFeint
        ? { ...i, prixFeint: { ...i.prixFeint, inspecte: { ...i.prixFeint.inspecte, [merchant.entityId]: success } } } : i)) })));
      if (success) return {};
      const suivante = etapeDInspection(get(), step.meta?.mode === 'troc' ? 'troc' : 'vente');
      if (suivante) return { insert: [suivante] };
      (step.meta?.mode === 'troc' ? troquerLesObjets : vendreLeLot)(get, set);
      return {};
    },
    [MERCHANT_DRESSAGE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: acquitterLeJugement(get, set, { ...step, result: step.result }) } : {}),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    [MERCHANT_BARGAIN_KIND]: (s, step, cat: Catalogue) => prixDuMarchandage(s, step, cat).applique,
  } satisfies PartDeTable<'annonces', readonly [typeof MERCHANT_BARGAIN_KIND]>,
  generateursDEtal: {
    reassort: { gen: genererLeReassort, graine: graineDuReassort },
    marchandage: { gen: genererLeMarchandage },
  },
} satisfies FragmentDeTables;
