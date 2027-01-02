/**
 * LE CHANTIER D'UN LIEU (MyEdO/game#6075) : la construction (`lieux-services.json › construction`) qu'un lieu paie, bâtit et garde, sous la règle optionnelle `regie-des-lieux` : ordonnée
 * par la compagnie qui le tient, votée par son conseil (`affairesDeVille.ts`), ou décidée par l'IA au tour. Un chantier par lieu, arrêté tant qu'un siège l'enferme.
 */
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { ThemesPeses } from '../data/schemas/grammaire/gouvernement';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { etablissementsBatis } from '../engine/croissances';
import { constructionPreferee, empechementDeBatir, prixDeLaConstruction, sortesABatir, type SorteABatir } from '../engine/constructions';
import { avecLesHommes } from '../engine/effectifs';
import { fromBrass } from '../engine/money';
import { facteurDeLaJauge, jaugeDuCatalogue } from '../engine/jauges';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { bourseDuSeigneur, peutPayer, plafondDuTresor, puiser, type Bourse } from './bourseDuLieu';
import { refusDuMontant } from './bourseFlow';
import { compagnieParId } from './compagnies';
import { constructionsOffertes, laRegie, siteDuLieu } from './constructionsDuLieu';
import { batirAuLieu } from './developpement';
import { ecrireAuLieu, estEnferme } from './etatsDesLieux';
import { ecrireLesManquants, factionDuTenant, gardeDuLieu, tenantEnPersonne } from './garde';
import { noterAuLieu } from './humeurDesLieux';
import { refuserGeste } from './refusVisible';
import { chargesDeLaFaction } from './regieDesLieux';
import { agite } from './travauxDuLieu';
import { gouvernementEnPlace } from './villes';
import { designeLeLieu, ecrireLaCarte, placeById, type MapPlace } from './worldMap';
import type { GestesDe } from './classesDesActions';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce que l'ennemi en vue et des habitants agités ajoutent aux penchants d'une faction. Valeurs maison. */
const BESOINS = { menace: { defense: 4 }, agitation: { humbles: 2, foi: 1 } } as const satisfies Record<string, ThemesPeses>;

const sorteABatir = (s: EnJeu, id: string): SorteABatir | undefined => sortesABatir(catalogueDu(s)).find((x) => x.id === id);

/** Écrit au journal du tour où en est la construction `sorte` du lieu `lieu`. */
function dire(get: Get, lieu: IdDeLieu, sorte: SorteABatir, suite: 'ouverte' | 'finie'): void {
  const s = get();
  if (s.tourDeCampagne) s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'construction', numero: s.tourDeCampagne.numero, lieu: designeLeLieu(s.worldMap, lieu), construction: { id: sorte.id, nom: sorte.label }, suite } });
}

/** Ouvre au lieu `lieu` le chantier de la construction `sorte`, payé d'avance par `bourse` ; faux : elle ne le peut pas. */
export function ouvrirLeChantier(get: Get, set: Set, lieu: IdDeLieu, sorte: SorteABatir, bourse: Bourse): boolean {
  if (!puiser(get, set, bourse, prixDeLaConstruction(sorte), t('bourse.source.chantier', { lieu: garanti(placeById(get().worldMap!, lieu), lieu, 'lieu du chantier').label }))) return false;
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => ({ ...e, chantier: { sorte: sorte.id, jours: sorte.construction.jours } }));
  dire(get, lieu, sorte, 'ouverte');
  return true;
}

/** La construction `sorte` du lieu `lieu` se dresse : son établissement (`batirAuLieu`), ce qu'en pensent ses habitants, et les hommes qu'elle fait lever, à pourvoir (`remplacerLesMorts`), du métier de ceux de
 *  leur poste, s'il lui en reste. */
function acheverLeChantier(get: Get, set: Set, lieu: IdDeLieu, sorte: SorteABatir): void {
  const { humeur, hommes } = sorte.construction;
  batirAuLieu(get, set, lieu, sorte.id);
  if (humeur) noterAuLieu(get, set, lieu, jaugeDuCatalogue(humeur.jauge.id, catalogueDu(get())), humeur.facteur.id);
  if (hommes) {
    const { poste, count } = hommes;
    const { effectif } = garanti(placeById(get().worldMap!, lieu), lieu, 'lieu du chantier');
    const profil = effectif?.[poste]?.[0] ?? get().postesDesLieux[lieu]?.manquants?.[poste]?.[0];
    if (profil) ecrireLesManquants(get, set, lieu, (morts) => avecLesHommes(morts, { poste, id: profil.id }, count));
    if (poste === 'guet') ecrireLaCarte(get, set, (carte) => ({ ...carte, places: carte.places.map((p) => (p.id === lieu && p.guet ? { ...p, guet: { ...p.guet, complet: p.guet.complet + count } } : p)) }));
  }
  dire(get, lieu, sorte, 'finie');
}

/** Les chantiers des lieux avancent des jours franchis depuis la minute `debut`, à la clôture d'un tour. */
export function avancerLesChantiers(get: Get, set: Set, debut: number): void {
  const jours = dayIndex(get().gameTime) - dayIndex(debut);
  if (jours <= 0) return;
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    const { chantier } = get().postesDesLieux[lieu] ?? {};
    if (!chantier || estEnferme(get(), lieu)) continue;
    const restent = chantier.jours - jours;
    ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => {
      const { chantier: _avant, ...reste } = e!;
      return restent > 0 ? { ...reste, chantier: { ...chantier, jours: restent } } : reste;
    });
    if (restent <= 0) acheverLeChantier(get, set, lieu, garanti(sorteABatir(get(), chantier.sorte), chantier.sorte, 'construction du chantier'));
  }
}

/** Ce que la compagnie `c` bâtirait au lieu où elle se tient : le lieu qu'elle tient en propre. PUR. */
export function lieuABatir(s: EnJeu, c: Compagnie | undefined): MapPlace | undefined {
  const place = c?.position && s.worldMap ? placeById(s.worldMap, c.position.lieu) : undefined;
  return c && place && laRegie(s) && tenantEnPersonne(s, place.id, c) ? place : undefined;
}

/** Ce qui refuse à la compagnie `id` de faire bâtir la construction `sorte` au lieu où elle se tient : la règle éteinte ; un combat ; un lieu qu'elle ne tient pas ; ce qu'il y faut
 *  (`empechementDeBatir`) ; un siège qui l'enferme ; un chantier déjà ouvert ; son prix ; `null` : elle la bâtit. PUR. */
export function refusDeFaireBatir(s: EnJeu, id: IdDeCompagnie, sorte: string): RaisonDuRefus | null {
  if (!laRegie(s)) return { motif: 'regleEteinte', regle: { id: 'regie-des-lieux' } };
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne?.rencontres.length) return { motif: 'tourRevele' };
  const c = compagnieParId(s, id);
  if (!c) return { motif: 'compagnieHorsDeLaPartie' };
  const place = lieuABatir(s, c);
  if (!place) return { motif: 'lieuNonCommande', compagnie: dataLabel(c.label) };
  const voulue = sorteABatir(s, sorte);
  if (!voulue) return { motif: 'sansNiveau', sorte: { id: sorte } };
  const empechement = empechementDeBatir(place, voulue, siteDuLieu(s, place), catalogueDu(s));
  if (empechement) return { motif: empechement };
  if (estEnferme(s, place.id)) return { motif: 'enfermee', compagnie: dataLabel(c.label) };
  if (s.postesDesLieux[place.id]?.chantier) return { motif: 'chantierOuvert' };
  return refusDuMontant(s, fromBrass(prixDeLaConstruction(voulue)), { compagnie: id });
}

/** Le chantier ouvert au lieu `lieu` : ce qui s'y bâtit, ses jours faits et ceux qu'il demande ; `null` : aucun. PUR. */
export function chantierEnVue(s: EnJeu, lieu: IdDeLieu): { nom: string; faits: number; jours: number } | null {
  const { chantier } = s.postesDesLieux[lieu] ?? {};
  const sorte = chantier && sorteABatir(s, chantier.sorte);
  return sorte ? { nom: sorte.label, faits: sorte.construction.jours - chantier.jours, jours: sorte.construction.jours } : null;
}

/** Ce qui ferme à jamais une construction au lieu, que l'écran tait. */
const SANS_ESPOIR: readonly RaisonDuRefus['motif'][] = ['lieuTropPetit', 'sansCoursDEau', 'murSansPlace', 'posteSansHommes', 'sansHabitants'];

/** Ce que fait au lieu la construction `sorte`, et ce qu'elle y sert d'abord : sa défense, ses habitants, ou l'argent de qui le tient. PUR. */
function construite(s: EnJeu, { id, label, icon, construction: c }: SorteABatir) {
  const cat = catalogueDu(s);
  return {
    id, nom: label, icone: icon, jours: c.jours, sert: c.clos || c.puissance || c.hommes ? 'defense' as const : c.humeur ? 'habitants' as const : 'bourse' as const,
    revenu: (c.revenu ?? 0) * joursParSemaine(cat), vivres: c.vivres ?? 0, puissance: c.puissance ?? 0, clos: c.clos === true, hommes: c.hommes ?? null,
    produit: c.produit ? refLabel('cargoes', c.produit, undefined, cat) : null,
    humeur: c.humeur ? { jauge: refLabel('jauges', c.humeur.jauge, undefined, cat), effet: facteurDeLaJauge(jaugeDuCatalogue(c.humeur.jauge.id, cat), c.humeur.facteur.id).effet } : null,
  };
}

/** Les constructions du lieu `place`, sous la règle `regie-des-lieux` : son chantier, celles qui y sont debout, et, à qui le tient dans le groupe, celles qu'il peut y bâtir ou qu'un refus
 *  ferme pour l'heure ; `null` : la règle est éteinte. PUR. */
export function constructionsEnVue(s: EnJeu, place: MapPlace) {
  if (!laRegie(s)) return null;
  const groupe = s.compagnieDuGroupe, cat = catalogueDu(s);
  const siennes = lieuABatir(s, compagnieParId(s, groupe))?.id === place.id;
  const offre = (sorte: SorteABatir) => ({ ...construite(s, sorte), prix: prixDeLaConstruction(sorte), geste: { verbe: 'faireBatir' as const, args: [groupe, sorte.id] as [IdDeCompagnie, Id<'serviceDeLieu'>] }, refus: refusDeFaireBatir(s, groupe, sorte.id) });
  return {
    chantier: chantierEnVue(s, place.id),
    debout: sortesABatir(cat).filter((x) => etablissementsBatis(place, [x.id], cat).length).map((x) => construite(s, x)),
    offres: siennes ? sortesABatir(cat).map(offre).filter((o) => !o.refus || !SANS_ESPOIR.includes(o.refus.motif)).sort((a, b) => a.prix - b.prix) : null,
  };
}

/** Une faction ou une compagnie de l'IA bâtit aux lieux qu'elle tient et qu'aucun conseil ne gouverne, un chantier par payeur et par tour : ce qui s'accorde le mieux à ses penchants
 *  (`factions.json`), et à ses besoins, l'ennemi en vue (`menacee`) ou ses habitants agités ; elle garde ses charges d'avance (`chargesDeLaFaction`), et attend d'avoir le prix d'une construction que
 *  son trésor peut contenir. Valeur maison. EERC 102 l.9-15 */
export function deciderLesConstructions(get: Get, set: Set, menacee: (garde: Compagnie, lieu: IdDeLieu) => boolean): void {
  if (!laRegie(get())) return;
  const servies = new Set<string>();
  for (const place of get().worldMap?.places ?? []) {
    const s = get();
    const { id: lieu } = place;
    const bourse = bourseDuSeigneur(s, lieu);
    const faction = factionDuTenant(s, lieu);
    if (!bourse || faction === undefined || s.postesDesLieux[lieu]?.chantier || gouvernementEnPlace(s, place) || estEnferme(s, lieu)) continue;
    if ('compagnie' in bourse && !compagnieParId(s, bourse.compagnie)?.pilotage) continue;
    const payeur = 'compagnie' in bourse ? bourse.compagnie : faction;
    if (servies.has(payeur)) continue;
    const garde = gardeDuLieu(s, lieu);
    const penchants = [entreeDe('factions', faction, catalogueDu(s))?.penchants, garde && menacee(garde, lieu) ? BESOINS.menace : undefined, agite(s, lieu) ? BESOINS.agitation : undefined]
      .reduce<ThemesPeses>((tous, x) => Object.entries(x ?? {}).reduce((n, [theme, poids]) => ({ ...n, [theme]: (n[theme as keyof ThemesPeses] ?? 0) + poids }), tous), {});
    const charges = chargesDeLaFaction(s, faction);
    const auPlus = 'faction' in bourse ? plafondDuTresor(s, faction) - charges : Infinity;
    const offertes = constructionsOffertes(s, place, auPlus);
    const voulue = constructionPreferee('faction' in bourse ? offertes : offertes.filter((x) => peutPayer(s, bourse, prixDeLaConstruction(x) + charges)), penchants);
    if (!voulue || !peutPayer(s, bourse, prixDeLaConstruction(voulue) + charges)) continue;
    if (ouvrirLeChantier(get, set, lieu, voulue, bourse)) servies.add(payeur);
  }
}

/** Les actions que `creerActionsDuChantier` joue. */
export interface ActionsDuChantier {
  /** Ouvre au lieu que la compagnie `compagnie` tient en propre, et où elle se tient, le chantier de la construction `sorte`, payé de sa bourse (`noyau/chantierDuLieu.ts`). Refus DIT
   *  (`refusDeFaireBatir`). MyEdO/game#6075 */
  faireBatir: (compagnie: IdDeCompagnie, sorte: Id<'serviceDeLieu'>) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  faireBatir: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDuChantier>;

/** Le verbe des chantiers. */
export function creerActionsDuChantier(get: Get, set: Set) {
  return {
    faireBatir: (compagnie: IdDeCompagnie, sorte: Id<'serviceDeLieu'>) => {
      const s = get();
      const refus = refusDeFaireBatir(s, compagnie, sorte);
      if (refus) return void refuserGeste(get, set, refus);
      ouvrirLeChantier(get, set, lieuABatir(s, compagnieParId(s, compagnie))!.id, sorteABatir(s, sorte)!, { compagnie });
    },
  } satisfies FabriqueDuNoyau;
}
