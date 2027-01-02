/**
 * Actions GROUPE (hors combat) — module à part du store, même patron
 * `(get, set)` que combat/ : équipement (équiper/transférer), avancement PX
 * (caractéristiques/compétences/talents/carrière, prothèses), consommables de fiche, butin.
 */
import { libererLesEspritsDesObjetsBrises } from './espritsDesObjets';
import { detruireLObjetVise } from '../engine/items/usure';
import { entreeDeGeste, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { Combatant, ItemInstance } from '../engine/types';
import { type CompositionDActivite } from './verdictsDInterlude/composition';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { evalCondition, type ConditionCtx } from '../engine/conditionsDuFlux';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  type Catalogue,
  type EntreeDuDataset,
  entreeDeLEdition,
} from '../data/schemas/catalogue/catalogue';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { contexteDeNaissanceDObjet, ficheDObjetPorte } from '../engine/items/naissance';
import { itemFromTrappingById, itemFromTrappingRef, objetTenu, domaineDeLObjet, estLieAUnDomaine } from '../engine/items/gabarit';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { changerLesUnites } from '../engine/items/inventaire';
import { attendUnPoison, estUnPoison } from '../engine/consumables';
import { entretienDeLObjet, occupantDeLObjet } from '../engine/magieDesObjets';
import { patchDeLaRemise } from './monde/carrier';
import { refuserGeste } from './refusVisible';
import type { ActionsDuNoyau, GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import { refusDepensePx, refusDInventaire, refusDuBackground, refusDuTirageDeFiche, refuseSi } from './verrousDeFiche';
import {
  refusDePx,
  refusDAchatDuSort,
  carrierePourLaVie,
} from './depenseDePx';
import { passageOuvert, voieSansProtection, poserLaCarriere } from '../engine/advancement';
import { entreeSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { valeurSansTirage } from '../engine/formule';
import {
  cleDeProgression,
  modeleDe,
  type Coeur,
} from '../engine/modeleDeProgression';
import { nextProsthesisTier, grantProsthesisTier } from '../engine/trauma';
import { toMoney, Money, PA_PER_SC } from '../engine/money';
import { prendUnComposant } from '../engine/canauxDeMagie';
import { politiqueDIncantation } from '../engine/politiqueDIncantation';
import { itemCapability } from '../engine/capabilities';
import { auDomaineDuLancement, domaineDuLancement, domainesPratiques } from '../engine/grimoire';
import { talentDeDestinee } from '../engine/acquisitionTalents';
import { ambitionsDeLaPartie, objetDuNarratif } from './monde/resolveursDuNarratif';
import { careerLabelFor, displayLabelForSex, refLabel, sexeDuPorteur } from '../data/schemas/catalogue/libelles';
import { niveauVise, premierNiveau } from '../data/schemas/catalogue/porteurs';
import { idDObjet } from '../data/schemas/catalogue/objets';
import { decidingSeat, refusDeDecisionDeGroupe } from './netOwnership';
import { seatOwns } from './sieges';
import { ecrireActeur, maitreDuPorteur, porteurParId } from './monde/combatants';
import { persisterLeHeros } from './plateforme';
import { refusDeBourse, debitBourse } from './bourseFlow';
import { entreeDeFait, faitDAcquis, type FaitDAcquis } from '../engine/faits';

import type { Get, Set } from './flowTypes';
import { memeCleDObjectif, type Objective, type PorteurDObjectif } from './etatDeBataille';
import { type Jeu } from './etat';
import { activiteDuChangement } from './verdictsDInterlude/accueil';
import { runFlow } from './effets/effets';
import { cloturer } from './effets/suites';
import { jouerFlowEntier } from './effets/marche';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { herosDeLInterlude, membreParId, placeDuHeros } from './compagnies';
import { refusHorsDEtatDAgir } from './refusDuTour';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { depenserPx, herosPorteur, jouerAchatDeProgression, mutLoadout, simulerAchatsDeProgression, type GesteDAchatDeProgression } from './progressionDuHeros';
import { conclureLaPratique } from './interlude/pratique';
import { brouillonDe } from './verdictsDInterlude/composition';
import type { ActivityDef } from '../engine/equipageDEtape';

/** L'offre d'apprendre le sort de clé `cle` (`cleDuSortAApprendre`) au porteur `porteurId` (`acheterLeSort`), `null` sans lui : son refus est celui de
 *  toute dépense de PX (`refusDepensePx`), puis `refusDAchatDuSort`. PUR. */
export function gesteDAchatDuSort(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string, cle: string): GesteFermable | null {
  const porteur = porteurParId(s, porteurId);
  return porteur ? { geste: { verbe: 'acheterLeSort', args: [porteurId, cle] }, refus: refusDepensePx(s) ?? refusDAchatDuSort(porteur, cle, { maitre: maitreDuPorteur(s, porteurId) }, catalogueDu(s)) } : null;
}

/** Achète un composant d'incantation lié à un Sort d'Arcane/Domaine CONNU du héros, payé sur sa Bourse
 *  (`coutDuComposant`). LDB 46 l.110-116 */
export function acheterLaComposante(get: Get, set: Set, heroId: string, spellId: string): void {
  const etat = get();
  const cat = etat.catalogue;
  const hero = placeDuHeros(etat, heroId) && membreParId(etat, heroId);
  if (!hero) return void refuserGeste(get, set, { motif: 'horsDesPlaces' });
  const refus = refusAchatDeComposant(hero, spellId, cat);
  if (refus) return void refuserGeste(get, set, refus);
  const sp = auDomaineDuLancement(hero, entreeDe('spells', spellId, cat)!, cat);
  const cost = coutDuComposant(hero, sp, cat);
  const objet = garanti(
    itemFromTrappingById(COMPOSANT_D_INCANTATION, etat.forgerUnId, undefined, contexteDeNaissanceDObjet(hero, cat), cat),
    COMPOSANT_D_INCANTATION,
    'composant d’incantation',
  );
  const source = { entite: { kind: 'sort', id: spellId } } as const;
  const paye = debitBourse(get, set, heroId, cost, { motif: 'composant', source }) ?? [];
  const { patch, faits } = patchDeLaRemise(get(), { [heroId]: [{ ...objet, sortLie: spellId }] }, source, cat);
  set(patch);
  get().ecrireAuJournal([...paye, ...faits]);
}

/** L'entrée de catalogue que crée l'achat d'un composant. LDB 46 l.116 */
const COMPOSANT_D_INCANTATION = 'composant-d-incantation';

/** Coût d'un composant de `hero` pour le Sort `sp`, au Domaine où il le lance (`domaineDuLancement`), par la règle en vigueur (`composant`) : la part du NI en pistoles d'argent, ou le
 *  prix d'un Sort au NI 0 ; celui que dit son Domaine (`composant.prix`), ou le NI en sous de cuivre (`composant.prixAuNi`). LDB 46 l.116 ; LDB 47 l.307 ;
 *  LDB 49 l.5 ; CRB 070 l.45 ; CRB 072 l.11, l.81 */
function coutDuComposant(hero: Combatant, sp: EntreeDuDataset<'spells'>, cat: Catalogue): Money {
  const composant = entreeDe('domains', domaineDuLancement(hero, sp, cat), cat)?.composant;
  if (composant?.price !== undefined) return toMoney({ brass: composant.price });
  const ni = garanti(sp.cn, sp.id, 'NI du Sort à composant');
  if (composant?.prixAuNi) return toMoney({ brass: ni });
  const { prixSansNi = 0, partDuNi } = politiqueDIncantation('composant', cat);
  if (!ni) return toMoney({ brass: prixSansNi });
  const pistoles = ni * partDuNi;
  return toMoney({ silver: Math.floor(pistoles), brass: (pistoles % 1) * PA_PER_SC });
}

/** Le composant que la fiche offre pour chaque Sort CONNU du héros qui en prend un : son prix (`coutDuComposant`), le
 *  geste qui l'achète et son refus (`refusAchatDeComposant`, la bourse). LDB 46 l.110-116 */
export function composantsOfferts(hero: Combatant, cat: Catalogue = catalogueDuProcessus()) {
  return (hero.spells ?? []).flatMap((id) => {
    const imprime = entreeDe('spells', id, cat), sp = imprime && auDomaineDuLancement(hero, imprime, cat);
    return sp && prendUnComposant(sp, cat)
      ? [{ id, prix: coutDuComposant(hero, sp, cat), geste: { verbe: 'acheterLaComposante', args: [hero.id, id] } satisfies GesteDuNoyau, refus: refusAchatDeComposant(hero, id, cat) }]
      : [];
  });
}

/** Refus de lier un composant au Sort `spellId` : introuvable, hors Arcane/Domaine, inconnu du héros. LDB 46 l.116 */
function refusDuSortDuComposant(hero: Combatant, spellId: string, cat: Catalogue): RaisonDuRefus | null {
  const sp = entreeDe('spells', spellId, cat);
  if (!sp) return { motif: 'sortAbsent', id: spellId };
  if (!prendUnComposant(auDomaineDuLancement(hero, sp, cat), cat)) return { motif: 'componentArcaneOnly', sort: { id: sp.id } };
  if (!(hero.spells ?? []).includes(spellId)) return { motif: 'spellUnknown', qui: nomDe(hero), sort: { id: sp.id } };
  return null;
}

/** Refus d'acheter un composant pour `spellId` : la raison affichée, ou `null`. Verdict UNIQUE du geste
 *  `acheterLaComposante` et de la fiche. LDB 46 l.110-116 */
export function refusAchatDeComposant(hero: Combatant, spellId: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const refus = refusDuSortDuComposant(hero, spellId, cat);
  if (refus) return refus;
  const sp = entreeDe('spells', spellId, cat)!;
  return refusDeBourse(hero, coutDuComposant(hero, sp, cat), (_, cout) => ({ motif: 'composantTropCher', sort: { id: sp.id }, cout }));
}

/** Refus de lier le composant `uid` du héros au Sort `designe`, ou son objet de sorcier au Domaine `designe`, ou `null` : le
 *  Domaine visé et celui auquel l'objet est déjà lié sont de ceux qu'il pratique. Verdict UNIQUE du geste
 *  `designerLObjet` et de la fiche. LDB 46 l.116 ; VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 */
export function refusDeDesignation(hero: Combatant, uid: string, designe: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const it = garanti(hero.items?.find((i) => i.uid === uid), uid, 'objet du héros');
  if (estLieAUnDomaine(it, cat)) {
    const pratiques = domainesPratiques(hero, cat);
    const etranger = [domaineDeLObjet(it, cat), designe].find((d) => d !== undefined && !pratiques.includes(d));
    return etranger === undefined ? null : { motif: 'domaineNonPratique', qui: nomDe(hero), domaine: { id: etranger } };
  }
  if (!itemCapability(it, 'isSpellComponent')) return { motif: 'componentNotAComponent', objet: dataLabel(it.label) };
  if (it.sortLie) return { motif: 'componentAlreadyBound', objet: dataLabel(it.label), sort: { id: garanti(entreeDe('spells', it.sortLie, cat), it.sortLie, 'Sort lié au composant').id } };
  return refusDuSortDuComposant(hero, designe, cat);
}

/** Lie un composant d'incantation à LIER du héros à un de ses Sorts, ou son objet de sorcier à un de ses Domaines.
 *  LDB 46 l.116 ; VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 */
export function designerLObjet(get: Get, set: Set, uid: string, designe: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const etat = get();
  const cat = etat.catalogue;
  const hero = membreParId(etat, heroId)!;
  const refus = refusDeDesignation(hero, uid, designe, cat);
  if (refus) return void refuserGeste(get, set, refus);
  const it = hero.items!.find((i) => i.uid === uid)!;
  const auDomaine = estLieAUnDomaine(it, cat);
  mutLoadout(set, heroId, (c) => {
    c.items!.find((i) => i.uid === uid)![auDomaine ? 'spec' : 'sortLie'] = designe;
  });
  get().ecrireAuJournal(entreeDeFait(hero, { genre: 'designation', cible: hero.id, camp: campOf(hero), valeur: 0, designe: auDomaine ? { quoi: 'domaine', objet: objetTenu(it), domaine: { id: designe } } : { quoi: 'composant', objet: objetTenu(it), sort: { id: designe } } }));
}

/** Les doses de poison que porte `hero` et que son objet `solvant` peut recevoir. ZI 47 l.113 */
export const dosesAVerser = (hero: Combatant, solvant: ItemInstance, resolveTrapping: TrappingResolver): ItemInstance[] =>
  (hero.items ?? []).filter((i) => i.uid !== solvant.uid && !i.destroyed && estUnPoison(ficheDObjetPorte(i, resolveTrapping), resolveTrapping));

/** Pourquoi `hero` ne peut pas verser une dose dans son objet `solvant`, ou, `doseUid` nommée, pourquoi pas celle-là.
 *  ZI 47 l.113-115 */
export function refusDeVerser(hero: Combatant, solvant: ItemInstance, doseUid: string | undefined, resolveTrapping: TrappingResolver): RaisonDuRefus | null {
  const horsDEtat = refusHorsDEtatDAgir(hero);
  if (horsDEtat) return horsDEtat;
  const objet = dataLabel(solvant.label);
  if (!attendUnPoison(solvant, resolveTrapping)) return { motif: 'versementSansSolvant', objet };
  const doses = dosesAVerser(hero, solvant, resolveTrapping);
  return doses.some((d) => doseUid === undefined || d.uid === doseUid) ? null : { motif: 'versementSansDose', objet };
}

/** Le héros qui porte le solvant `uid` y verse une dose de son poison `doseUid` : le solvant devient l'antidote de ce
 *  poison (`ItemInstance.spec`), la dose et le solvant nu partent. ZI 47 l.113 */
export function verserLaDose(get: Get, set: Set, uid: string, doseUid: string): void {
  if (refuseSi(get, set, refusDInventaire)) return;
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const etat = get();
  const cat = etat.catalogue;
  const hero = membreParId(etat, heroId)!;
  const resoudre = objetDuNarratif(etat.campaignNarratif, cat);
  const solvant = hero.items!.find((i) => i.uid === uid)!;
  if (refuseSi(get, set, () => refusDeVerser(hero, solvant, doseUid, resoudre))) return;
  const dose = hero.items!.find((i) => i.uid === doseUid)!;
  const spec = garanti(dose.trappingId, doseUid, 'poison du catalogue');
  const antidote = garanti(itemFromTrappingRef({ id: garanti(idDObjet(solvant.trappingId, cat), uid, 'solvant du catalogue'), spec }, etat.forgerUnId, resoudre, contexteDeNaissanceDObjet(hero, cat), cat), uid, 'antidote');
  mutLoadout(set, heroId, (c) => changerLesUnites(c, { [uid]: 1, [doseUid]: 1 }, { ...antidote, inside: solvant.inside }, cat));
  get().ecrireAuJournal(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'verser', objet: objetTenu(dose), dans: objetTenu(solvant) }));
}

/** Le héros qui a l'objet `uid`, à nourrir chaque matin (`entretienDeLObjet`), le nourrit ou cesse. ADE II 21 l.172 */
export function nourrirLObjet(get: Get, set: Set, uid: string, nourrir: boolean): void {
  if (refuseSi(get, set, refusDInventaire)) return;
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const objet = membreParId(get(), heroId)!.items!.find((i) => i.uid === uid)!;
  if (refuseSi(get, set, () => refusDeNourrir(objet, get().catalogue))) return;
  mutLoadout(set, heroId, (c) => {
    const it = c.items!.find((i) => i.uid === uid)!;
    if (nourrir) it.aNourrir = true;
    else delete it.aNourrir;
  });
}

/** Le héros qui a l'objet `uid` libère son occupant (`occupantDeLObjet`), en brisant celui qu'un esprit habite (`libererLesEspritsDesObjetsBrises`) : la Qualité qui le retient quitte l'objet, et sa
 *  table se tire pour lui. ADE II 21 l.177 */
export function libererLOccupant(get: Get, set: Set, uid: string): void {
  if (refuseSi(get, set, refusDInventaire)) return;
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  const cat = catalogueDu(get());
  const hero = membreParId(get(), heroId)!;
  const objet = hero.items!.find((i) => i.uid === uid)!;
  if (refuseSi(get, set, () => refusHorsDEtatDAgir(hero, cat))) return;
  const occupant = occupantDeLObjet(objet, cat);
  if (!occupant) return void refuseSi(get, set, () => ({ motif: 'objetSansOccupant', objet: dataLabel(objet.label) }));
  if ('esprit' in occupant) {
    get().ecrireAuJournal(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'liberer', objet: objetTenu(objet) }));
    mutLoadout(set, heroId, (c) => { detruireLObjetVise(c, uid, cat); });
    libererLesEspritsDesObjetsBrises(get, set);
    return;
  }
  mutLoadout(set, heroId, (c) => {
    const it = c.items!.find((i) => i.uid === uid)!;
    it.qualities = it.qualities.filter((q) => q.id !== occupant.qualite);
    delete it.emprise;
  });
  get().ecrireAuJournal(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'liberer', objet: objetTenu(objet) }));
  jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'tirageCommun', table: occupant.table, target: 'heros' }] } }, refLabel('qualities', { id: occupant.qualite }, undefined, cat), { heroId }));
}

/** Refus de nourrir `objet` : aucune de ses Qualités ne prend de Blessures. ADE II 21 l.172 */
const refusDeNourrir = (objet: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  entretienDeLObjet(objet, cat) ? null : { motif: 'objetSansEntretien', objet: dataLabel(objet.label) };

const LONGUEUR_DE_LA_DESTINEE = 300;
const normaliserLeTexteDeLaDestinee = (texte: string): string => texte.trim().normalize('NFC');

/** LDB 10 l.313 ; CRB 021 l.203 ; CRB 047 l.53 */
function refusDuHerosDeLaDestinee(heros: Combatant | undefined, cat: Catalogue): RaisonDuRefus | null {
  return heros && !heros.dead && talentDeDestinee(heros, cat) ? null : { motif: 'inapteALaDestinee' };
}

function refusDeProposerLaDestinee(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string, heros: Combatant | undefined): RaisonDuRefus | null {
  const prediction = heros?.destinee;
  return refusDuBackground(s) ?? refusDuHerosDeLaDestinee(heros, catalogueDu(s))
    ?? (seatOwns(s, decidingSeat(s), heroId) ? null : { motif: 'heroOfAnotherSeat' })
    ?? (prediction ? { motif: prediction.nature === 'proposee' ? 'predictionEnAttente' : 'destineeFixee' } : null);
}

const refusDeTirerLaDestinee = (s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string, heros: Combatant | undefined): RaisonDuRefus | null =>
  refusDuTirageDeFiche(s) ?? refusDeProposerLaDestinee(s, heroId, heros);

function refusDeFixerLaDestinee(s: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant | undefined): RaisonDuRefus | null {
  return refusDuBackground(s) ?? refusDuHerosDeLaDestinee(heros, catalogueDu(s)) ?? refusDeDecisionDeGroupe(s)
    ?? (heros?.destinee?.nature === 'proposee' ? null : { motif: 'aucunePrediction' });
}

export interface GestesDeLaDestinee {
  proposer: GesteFermable | null;
  tirer: GesteFermable | null;
  decision: { accepter: GesteFermable; refuser: GesteFermable } | null;
}

/** LDB 10 l.313 ; CRB 021 l.203 */
export function gestesDeLaDestinee(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string): GestesDeLaDestinee | null {
  const heros = placeDuHeros(s, heroId)?.heros;
  if (!heros || heros.dead || !talentDeDestinee(heros, catalogueDu(s))) return null;
  const prediction = heros.destinee;
  const refus = prediction === undefined ? refusDeProposerLaDestinee(s, heroId, heros) : null;
  const decision = (texte: string, accord: boolean): GesteFermable => ({
    geste: { verbe: 'fixerLaDestinee', args: [heroId, texte, accord] },
    refus: refusDeFixerLaDestinee(s, heros),
  });
  return {
    proposer: prediction === undefined
      ? { geste: { verbe: 'ecrireLHistorique', args: [heroId] }, refus }
      : null,
    tirer: prediction === undefined ? { geste: { verbe: 'tirerLaDestinee', args: [heroId] }, refus: refusDeTirerLaDestinee(s, heroId, heros) } : null,
    decision: prediction?.nature === 'proposee'
      ? { accepter: decision(prediction.texte, true), refuser: decision(prediction.texte, false) }
      : null,
  };
}

/** LDB 05 ; CRB 021 l.203 */
export function ecrireLHistorique(get: Get, set: Set, heroId: string, patch: Parameters<ActionsDuNoyau['ecrireLHistorique']>[1]): void {
  if (refuseSi(get, set, (s) => refusDuBackground(s))) return;
  const texte = patch.destinee === undefined ? undefined : normaliserLeTexteDeLaDestinee(patch.destinee);
  if (texte !== undefined) {
    const s = get();
    if (refuseSi(get, set, () => refusDeProposerLaDestinee(s, heroId, placeDuHeros(s, heroId)?.heros))) return;
    if (!texte || texte.length > LONGUEUR_DE_LA_DESTINEE) {
      refuserGeste(get, set, { motif: 'predictionHorsLongueur', max: LONGUEUR_DE_LA_DESTINEE });
      return;
    }
  }
  const membre = placeDuHeros(get(), heroId) && membreParId(get(), heroId);
  if (!membre) return void refuserGeste(get, set, { motif: 'horsDesPlaces' });
  const motivation = patch.motivation === undefined || !modeleDe(membre).motivation ? undefined : entreeDe('motivations', patch.motivation, catalogueDu(get()))?.id;
  if (patch.motivation !== undefined && !motivation) return void refuserGeste(get, set, { motif: 'champFerme' });
  set((s) => ecrireActeur(s, heroId, (h) => ({
    ...h,
    motivation: motivation ?? h.motivation,
    ...(texte === undefined ? {} : { destinee: { nature: 'proposee', texte } }),
  })));
  const hero = membreParId(get(), heroId);
  if (hero) persisterLeHeros(hero, catalogueDu(get()));
}

/** Tire la prédiction du héros `heroId` à la table de son Talent. LDB 10 l.313 ; CRB 021 l.203 */
export function tirerLaDestinee(get: Get, set: Set, heroId: string): void {
  const s = get();
  const heros = placeDuHeros(s, heroId)?.heros;
  if (refuseSi(get, set, () => refusDeTirerLaDestinee(s, heroId, heros))) return;
  const { talentId, table } = garanti(heros && talentDeDestinee(heros, s.catalogue), heroId, 'Talent de Destinée');
  const tire = runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'rollTable', table, memoriser: 'destinee' }] } }, refLabel('talents', { id: talentId }, undefined, s.catalogue), { heroId });
  cloturer(get, set, tire, [{ verbe: 'persisterLeHeros', heroId }]);
}

/** CRB 021 l.203 */
export function fixerLaDestinee(get: Get, set: Set, heroId: string, texteAttendu: string, accord: boolean): void {
  const s = get();
  const heros = placeDuHeros(s, heroId)?.heros;
  if (refuseSi(get, set, () => refusDeFixerLaDestinee(s, heros))) return;
  const prediction = heros?.destinee;
  if (prediction?.nature !== 'proposee' || prediction.texte !== normaliserLeTexteDeLaDestinee(texteAttendu)) {
    refuserGeste(get, set, { motif: 'jetFerme', fermeture: 'choixAReprendre' });
    return;
  }
  set((etat) => ecrireActeur(etat, heroId, (h) => ({
    ...h,
    destinee: accord ? { nature: 'convenue', texte: prediction.texte } : undefined,
  })));
  const hero = membreParId(get(), heroId);
  if (hero) persisterLeHeros(hero, catalogueDu(get()));
}

type LectureDesAmbitions = Pick<Jeu, 'objectives' | 'objectifsSoldes' | 'etapesFranchies' | 'campaignNarratif' | 'ambitionsPrises'> & Partial<CatalogueDeLaPartie>;

/** L'objectif ou l'Ambition prise (`Jeu.ambitionsPrises`) est-il du porteur `porteur` (absent : la partie), à sa clé (`memeCleDObjectif`). */
export const duPorteur = (porteur: PorteurDObjectif | undefined) => (o: Pick<Objective, 'porteur'>): boolean => memeCleDObjectif({ id: '', porteur: o.porteur }, { id: '', porteur });

/** L'Ambition `ambition` est-elle accomplie de `porteur` : chacune de ses étapes consignée (`Jeu.etapesFranchies`).
 *  MyEdO/game#7315 */
export const ambitionAccomplie = (s: Pick<Jeu, 'etapesFranchies'>, ambition: Ambition, porteur: PorteurDObjectif | undefined): boolean =>
  ambition.etapes.every((e) => s.etapesFranchies.some((f) => memeCleDObjectif(f, { id: e.id, porteur })));

/** Les Ambitions de la partie (`ambitionsDeLaPartie`) que porte `porteur` (absent : la partie), chacune à sa sorte (`sorteDe`), avec ses étapes encore à sa pile
 *  (`enPile`), ses étapes soldées atteintes depuis la dernière fin de séance (`soldees`), dans l'ordre de l'Ambition, et
 *  si elle est accomplie (`ambitionAccomplie`) ; seules celles qui ont l'une, l'autre ou les deux. Pile et archive lues à
 *  la clé du porteur (`memeCleDObjectif`). Lu aussi par le carnet (`carnetEnVue`).
 *  MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7231 ; MyEdO/game#7315 */
export function ambitionsDuPorteur(s: LectureDesAmbitions, porteur: PorteurDObjectif | undefined) {
  const sien = duPorteur(porteur);
  const pile = s.objectives.filter(sien);
  const soldes = s.objectifsSoldes.filter((o) => o.issue === undefined && sien(o));
  return [...ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).values()].map((ambition) => ({
    ambition,
    sorte: sorteDe(ambition, s, porteur),
    enPile: ambition.etapes.filter((e) => pile.some((o) => o.id === e.id)),
    soldees: ambition.etapes.filter((e) => soldes.some((o) => o.id === e.id)),
    accomplie: ambitionAccomplie(s, ambition, porteur),
  })).filter(({ enPile, soldees, accomplie }) => enPile.length > 0 || soldees.length > 0 || accomplie);
}

/** Les objectifs de `objectifs` qui ne sont l'étape d'aucune Ambition de la partie (`ambitionsDeLaPartie`). PUR. */
export function objectifsHorsEtape<O extends Objective>(s: LectureDesAmbitions, objectifs: readonly O[]): O[] {
  const etapes = new Set([...ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).values()].flatMap((a) => a.etapes.map((e) => e.id)));
  return objectifs.filter((o) => !etapes.has(o.id));
}

/** Ceux de `objectifs` que porte un héros de `heros`, hors étape d'Ambition (`objectifsHorsEtape`). PUR. MyEdO/game#5278 */
export const objectifsDesHeros = <O extends Objective>(s: LectureDesAmbitions, heros: readonly Pick<Combatant, 'id'>[], objectifs: readonly O[]): O[] =>
  objectifsHorsEtape(s, objectifs.filter(({ porteur }) => porteur && 'heros' in porteur && heros.some((h) => h.id === porteur.heros)));

/** Les objectifs en cours du porteur `porteur`, dans l'ordre de sa pile : chacun de ses objectifs, hors les étapes d'une
 *  Ambition qu'il porte (`ambitionsDuPorteur`) autres que la première encore à sa pile, chaque étape avec sa `conduite`.
 *  Lu par l'ordre de l'IA (`ordreDeLIA`). MyEdO/game#7020 ; MyEdO/game#7113 */
export function objectifsEnCours(s: LectureDesAmbitions, porteur: PorteurDObjectif | undefined) {
  const etapes = new Map(ambitionsDuPorteur(s, porteur).flatMap(({ enPile }) => enPile.map((e, i) => [e.id, i === 0 ? e : null] as const)));
  return s.objectives.filter(duPorteur(porteur)).flatMap((objectif) => {
    const etape = etapes.get(objectif.id);
    return etape === null ? [] : [{ objectif, ...(etape?.conduite ? { conduite: etape.conduite } : {}) }];
  });
}

/** La sorte de l'Ambition `ambition` pour `porteur` (absent : la partie) : celle sous laquelle il l'a prise
 *  (`Jeu.ambitionsPrises`), sinon la sienne. Lecture UNIQUE. HEPG 17 l.11 */
export const sorteDe = (ambition: Pick<Ambition, 'id' | 'sorte'>, s: Pick<Jeu, 'ambitionsPrises'> & Partial<CatalogueDeLaPartie>, porteur?: PorteurDObjectif): EntreeDuDataset<'sortesDAmbition'> => {
  const prise = s.ambitionsPrises.find((p) => p.ambition === ambition.id && p.sorte !== undefined && duPorteur(porteur)(p));
  return garanti(entreeDe('sortesDAmbition', prise?.sorte ?? ambition.sorte.id, catalogueDu(s)), ambition.id, 'sorte de l’Ambition');
};

/** L'id de la sorte dont la sorte `sorte` prend la place sous le cœur `coeur` : la sienne, ou celle qu'elle remplace. */
export const placeDe = (sorte: EntreeDuDataset<'sortesDAmbition'>, coeur: Coeur): string => sorte.coeurs[coeur]?.aLaPlaceDe?.id ?? sorte.id;

/** Une Ambition en cours de la place `p` empêche-t-elle celles de la place `q`, ou l'inverse, sous le cœur `coeur`
 *  (`exclusiveDe`) ? DPG 22 l.7 */
export const placesExclusives = (p: EntreeDuDataset<'sortesDAmbition'>, q: EntreeDuDataset<'sortesDAmbition'>, coeur: Coeur): boolean =>
  !!p.coeurs[coeur]?.exclusiveDe?.includes(q.id) || !!q.coeurs[coeur]?.exclusiveDe?.includes(p.id);

/** La sorte `sorte` est-elle ouverte, sous le cœur `coeur`, au porteur dont `cc` est le contexte de Condition : ce cœur la
 *  connaît, son `when` est vrai, et la sorte dont elle prend la place (`aLaPlaceDe`) lui est ouverte. DPG 22 l.7, l.31 */
export function sorteOuverte(sorte: EntreeDuDataset<'sortesDAmbition'>, coeur: Coeur, cc: ConditionCtx | undefined, cat: Catalogue): boolean {
  const regles = sorte.coeurs[coeur];
  if (!regles || (regles.when && !(cc && evalCondition(regles.when, cc, cat)))) return false;
  const place = entreeDe('sortesDAmbition', placeDe(sorte, coeur), cat);
  return !place || place.id === sorte.id || sorteOuverte(place, coeur, cc, cat);
}

/** Ce qu'une sorte d'Ambition vaut au héros `h` : sous le cœur de son édition, sinon sous celui de la partie ;
 *  `undefined` si aucun des deux ne la connaît. MyEdO/game#7318 */
export const sousLeCoeurDe = (sorte: EntreeDuDataset<'sortesDAmbition'>, h: Pick<Combatant, 'progression'>, cat: Catalogue) =>
  sorte.coeurs[cleDeProgression(h)] ?? sorte.coeurs[coeurDeLaPartie(cat)];

/** Rachat PX d'une prothèse (LDB 73) : les PALIERS sont DÉCLARÉS sur l'entrée de catalogue
 *  (`TrappingData.prosthesisTraining`) et joués dans l'ordre par `nextProsthesisTier` — ce flux ne nomme
 *  aucune prothèse (LDB 73 l.19, l.23). */
export function entrainerLaProthese(get: Get, set: Set, uid: string): void {
  const heroId = herosPorteur(get, set, uid);
  if (!heroId) return;
  let acquis: FaitDAcquis | null = null;
  let refus: RaisonDuRefus | null = null;
  if (!depenserPx(get, set, heroId, (h) => {
    const clone: Combatant = structuredClone(h);
    const it = (clone.items ?? []).find((i) => i.uid === uid);
    if (!it) { refus = { motif: 'prosthesisNotTrainable', qui: nomDe(clone) }; return h; }
    const tier = nextProsthesisTier(it);
    if (!tier) {
      // Prothèse non entraînable (aucun palier déclaré / non portée) vs. déjà entièrement maîtrisée.
      refus = it.equipped && (it.prosthesisTraining?.length ?? 0) > 0
        ? { motif: 'prosthesisTrained', qui: nomDe(clone), objet: dataLabel(it.label) }
        : { motif: 'prosthesisNotTrainable', qui: nomDe(clone) };
      return h;
    }
    refus = refusDePx(clone, tier.px);
    if (refus) return h;
    clone.xp = (clone.xp ?? 0) - tier.px;
    grantProsthesisTier(it, tier);
    acquis = faitDAcquis(clone, { quoi: 'palier', objet: objetTenu(it), palier: dataLabel(tier.label) }, false);
    return clone;
  }, undefined)) return;
  if (acquis) get().ecrireAuJournal(entreeDeFait(garanti(membreParId(get(), heroId), heroId, 'porteur de la prothèse'), acquis));
  if (refus) refuserGeste(get, set, refus);
}

/** Change la carrière de `heroId`, à l'entrée `alternatif` du niveau s'il est donné, à celle d'origine sinon ; dans l'interlude, par
 *  l'Activité qui porte le changement (`activiteDuChangement`). CRB 048 l.45, l.72 */
export function changerDeCarriere(get: Get, set: Set, heroId: string, newCareer: string, newLevel: number, alternatif?: string): void {
  const etat = get();
  const h = herosDeLInterlude(etat).find((x) => x.id === heroId);
  const activite = h && etat.interlude?.perHero[heroId] ? activiteDuChangement(h, newCareer, newLevel, etat.catalogue) : undefined;
  if (!h || !activite) return entrerDansLaCarriere(get, set, heroId, newCareer, newLevel, alternatif);
  pratiquerLeChangement(get, set, h, activite, { verbe: 'changerDeCarriere', args: [heroId, newCareer, newLevel, alternatif] }, { career: newCareer, level: newLevel, ...(alternatif === undefined ? {} : { alternatif }) });
}

/** Change la carrière de `heroId` pour le Niveau `newLevel` de `newCareer` par l'Activité facultative de son modèle
 *  (`activiteDuChangement`) ; refusé hors de l'interlude. LDB 23 l.106 */
export function changerDeCarriereParActivite(get: Get, set: Set, heroId: string, newCareer: string, newLevel: number): void {
  const etat = get();
  const h = herosDeLInterlude(etat).find((x) => x.id === heroId);
  const activite = h && activiteDuChangement(h, newCareer, newLevel, etat.catalogue, true);
  if (!h || !activite) return;
  pratiquerLeChangement(get, set, h, activite, { verbe: 'changerDeCarriereParActivite', args: [heroId, newCareer, newLevel] }, { career: newCareer, level: newLevel, parActivite: true });
}

/** `h` pratique l'Activité `activite`, qui le mène à `carriere` par l'achat `geste`, ou dit ce qui le lui refuse. */
function pratiquerLeChangement(get: Get, set: Set, h: Combatant, activite: ActivityDef, geste: GesteDAchatDeProgression, carriere: NonNullable<CompositionDActivite['carriere']>): void {
  const refus = refusDepensePx(get()) ?? simulerAchatsDeProgression(get(), h, [geste]).refus;
  if (refus) return void refuserGeste(get, set, refus);
  conclureLaPratique(get, set, h.id, { ...brouillonDe(undefined, activite.id), carriere });
}

/** `heroId` entre au Niveau `newLevel` de la Carrière `newCareer`, à l'entrée `alternatif` du niveau s'il est donné, à celle d'origine sinon.
 *  CRB 048 l.45, l.72 */
export function entrerDansLaCarriere(get: Get, set: Set, heroId: string, newCareer: string, newLevel: number, alternatif?: string, parActivite = false): void {
  jouerAchatDeProgression(get, set, parActivite ? { verbe: 'changerDeCarriereParActivite', args: [heroId, newCareer, newLevel] } : { verbe: 'changerDeCarriere', args: [heroId, newCareer, newLevel, alternatif] });
}

/** La première Carrière de `carrieres` propre à l'édition de la partie (`entreeDeLEdition`). */
function carriereDeLEdition(carrieres: readonly string[], cat: Catalogue): EntreeDuDataset<'careers'> | undefined {
  const careers = collectionDuCatalogue('careers', cat);
  return carrieres.flatMap((id) => entreeDe('careers', id, cat) ?? []).find((c) => entreeDeLEdition(c, careers, coeurDeLaPartie(cat), cat));
}

/** Le héros `heroId`, vivant, entre dans la Carrière de l'op `o` propre à l'édition de la partie, au premier Niveau ou, s'il
 *  en a les PX, à `plusHaut` : la dépense passe par `depenserPx`, dont le refus retient l'entrée. LSS 42 l.122-128 */
export function entrerEnCarriere(get: Get, set: Set, heroId: string, o: Extract<GameOp, { op: 'entrerEnCarriere' }>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const heros = membreParId(get(), heroId);
  if (!heros || heros.dead) return [];
  const cat = catalogueDu(get());
  const carriere = carriereDeLEdition(o.carrieres, cat);
  if (!carriere || heros.career === carriere.id || carrierePourLaVie(heros, carriere.id, cat)) return [entreeSansObjet(heros, { op: 'entrerEnCarriere' })];
  const vise = o.plusHaut ? valeurSansTirage(o.plusHaut.niveau, heros, cat) : 1;
  const cout = vise > 1 ? o.plusHaut?.px ?? 0 : 0;
  const niveau = (heros.xp ?? 0) >= cout ? vise : 1;
  const entre = (h: Combatant): Combatant => {
    const clone = structuredClone(h);
    poserLaCarriere(clone, carriere.id, niveau, cat);
    if (voieSansProtection(clone, cat)) recomputeLoadout(clone, cat);
    return clone;
  };
  if (niveau > 1) {
    if (!depenserPx(get, set, heroId, (h) => entre({ ...h, xp: (h.xp ?? 0) - cout }), source)) return [];
  } else set((s) => ecrireActeur(s, heroId, entre));
  const apres = garanti(membreParId(get(), heroId), heroId, 'héros entré en Carrière');
  return [entreeDeFait(apres, faitDAcquis(apres, { quoi: 'carriere', carriere: { id: carriere.id, nom: careerLabelFor(apres, cat) }, niveau }, false), source)];
}

/** Le Niveau que l'op `o` reconnaît au héros `heroId`, vivant, s'ouvre à lui (`Combatant.passagesOuverts`) : le premier de la
 *  Carrière nommée, sinon le suivant de la sienne, au-delà du dernier ouvert. MyEdO/game#7827 */
export function ouvrirLePassage(get: Get, set: Set, heroId: string, o: Extract<GameOp, { op: 'ouvrirLePassage' }>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const heros = membreParId(get(), heroId);
  if (!heros || heros.dead) return [];
  const cat = catalogueDu(get());
  const siennes = entreeDe('careers', heros.career, cat);
  if (o.classes && !o.classes.some((classe) => classe === siennes?.class.id)) return [];
  const carriere = o.carrieres ? carriereDeLEdition(o.carrieres, cat) : siennes;
  const niveau = carriere && (o.carrieres ? premierNiveau(carriere.id, cat)?.niveau : Math.max(heros.careerLevel ?? 1, heros.passagesOuverts?.[carriere.id] ?? 0) + 1);
  const vise = carriere && niveau !== undefined ? niveauVise(carriere.id, niveau, undefined, cat) : undefined;
  if (!carriere || niveau === undefined || !vise || carrierePourLaVie(heros, carriere.id, cat) || passageOuvert(heros, carriere.id, niveau)) return [entreeSansObjet(heros, { op: 'ouvrirLePassage' })];
  set((s) => ecrireActeur(s, heroId, (h) => ({ ...h, passagesOuverts: { ...h.passagesOuverts, [carriere.id]: niveau } })));
  return [entreeDeFait(heros, faitDAcquis(heros, { quoi: 'passage', carriere: { id: carriere.id, nom: displayLabelForSex(sexeDuPorteur(heros, cat), vise.label, vise.labelF) }, niveau }, false), source)];
}
