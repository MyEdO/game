/**
 * LE NIVEAU D'UN ÉTABLISSEMENT (MyEdO/game#5479, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : le niveau atteint
 * que l'établissement porte dans la carte de l'état (`PlaceService.niveau`, absent au niveau 0), sa lecture `niveauDe`,
 * l'Effet `developper`, qui le monte d'un niveau sur le prérequis du niveau suivant de sa sorte, sans rien payer : le
 * coût de ce niveau se paie par l'offre qui développe (`placeServices`) ; et l'Effet `batir`, qui pose au lieu du groupe
 * un établissement neuf, payé par la composition de l'interlude (`prixDeLaComposition`). Lustria 88 l.39-41
 */
import { retirerLesBiens } from './biensDEntreprise';
import { amenager } from './amenagements';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import {
  carteAvecLeNoeud,
  ecrireLaCarte,
  lieuDuGroupe,
  niveauQuiSuit,
  nomDuLieu,
  placeById,
  refusDuNoeud,
  type MapPlace,
  type PlaceService,
} from './worldMap';
import { etablissementDe, tenantDe } from '../engine/factions';
import { etablissementAjoute, etablissementDetruit, etablissementNeuf, majLieu } from './worldMapEdit';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Tenant } from '../data/schemas/grammaire/faction';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { apportDuNiveau, etablissementsBatis } from '../engine/croissances';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Condition } from '../engine/flowCore';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { IdDeLieu } from '../lib/idDeLieu';
import { catalogueDu } from '../engine/catalogueDu';
import { dataLabel } from '../data/schemas/dataLabel';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { conditionCtxDe } from './bourseFlow';
import { ouiOuNon } from './noeudDeChoix';
import { refusDesSejoursDus } from './lieuDeLaReserve';
import { avecLaPosition, avecLaReserve, effectifDeLaCompagnie } from './compagnies';
import { carteQuittee } from './adhesions';
import { quitterLeTravail } from './travailDesCompagnies';
import type { IdDeCompagnie } from './designations';
import { ecrireAuLieu, entreeDeLEtat } from './etatsDesLieux';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { avecLEntreprise, entrepriseDe, entrepriseInvestie, entrepriseReleve, type ApportsDEntreprise, type IdDeSource } from './entreprises';
import type { NiveauDEtablissement } from '../data/schemas/grammaire/etablissement';
import { garanti } from '../lib/garanti';
import { changerDEffectif, gensDus } from './personnel';
import { t } from '../i18n';

/** Le niveau atteint de l'établissement `ref` de la carte de l'état `monde` ; 0 hors de tout établissement. */
export const niveauDe = (monde: Pick<Jeu, 'worldMap'>, ref: RefDeLieu): number => etablissementDe(monde.worldMap, ref)?.niveau ?? 0;

/** Pourquoi l'établissement `ref` ne monte pas d'un niveau : `ref` ne désigne aucun établissement de la carte de l'état, sa
 *  sorte n'a plus de niveau à lui donner, le prérequis de son niveau suivant est faux, ou ce niveau change le repos de
 *  logés dont une borne d'entretien reste due (`refusDesSejoursDus`) ; `null` : il monte. PUR. */
export function refusDeDevelopper(s: Jeu & Partial<CatalogueDeLaPartie>, ref: RefDeLieu): RaisonDuRefus | null {
  const refus = refusDuNoeud(s, ref);
  if (refus) return refus;
  const service = etablissementDe(s.worldMap, ref);
  if (!service) return { motif: 'pasUnEtablissement' };
  const sorte = garanti(entreeDe('lieuxServices', service.kind.id, catalogueDu(s)), service.kind.id, 'sorte de l’établissement');
  const suivant = niveauQuiSuit(service, sorte.niveaux);
  if (!suivant) return { motif: 'etablissementAcheve', qui: dataLabel(service.label ?? sorte.label) };
  if (suivant.prerequis && !evalCondition(suivant.prerequis, conditionCtxDe(s))) return { motif: 'prerequisNonRempli' };
  return suivant.apporte?.rest ? refusDesSejoursDus(s, ref) : null;
}

/** Les Entreprises de `s` où des héros investissent `entreprise` dans le niveau de coût `cout` de l'établissement `ref`
 *  (`entrepriseInvestie`) ; sans apports, inchangées. ADE3 06 l.24 ; ADE3 09 l.103 */
const entreprisesInvesties = (s: Jeu, ref: RefDeLieu, cout: NiveauDEtablissement['price'], entreprise: ApportsDEntreprise | undefined): Jeu['entreprises'] =>
  (entreprise ? { ...s.entreprises, [cleDuNoeud(ref)]: entrepriseInvestie(entrepriseDe(s, ref), entreprise, garanti(typeof cout.montant.brass === 'number' ? cout.montant.brass : undefined, cleDuNoeud(ref), 'coût littéral d’un niveau à crédit'), s.tourDeCampagne ? s.gameTime : undefined) } : s.entreprises);

/** Monte d'un niveau l'établissement `ref`, sauf si `refusDeDevelopper` le refuse sur l'état du moment : une étape d'un
 *  Flow joué en entier n'a pas été jugée seule à son ouverture (`refusDOuvrirLeFlow`) ; les apports `entreprise` investis
 *  dans son Entreprise, le reste du coût du niveau ajouté à sa dette, et la Source `releve` relevée au choix par le niveau
 *  atteint, ses gens engagés (`changerDEffectif`) et ses aménagements faits (`amenager`). ADE3 06 l.42, l.46 ; ADE3 08 l.5-9 ; ADE3 09 l.103 ; ADE3 11 l.21 */
export function developper(get: Get, set: Set, ref: RefDeLieu, entreprise?: ApportsDEntreprise, releve?: IdDeSource): void {
  const s = get();
  if (refusDeDevelopper(s, ref)) return;
  const service = garanti(etablissementDe(s.worldMap, ref), cleDuNoeud(ref), 'établissement à développer');
  const suivant = garanti(niveauQuiSuit(service, entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.niveaux), cleDuNoeud(ref), 'niveau suivant');
  const niveau = niveauDe(s, ref) + 1;
  const investies = entreprisesInvesties(s, ref, suivant.price, entreprise);
  const dus = gensDus(s, ref);
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => ({ ...noeud, niveau })), {
    entreprises: releve === undefined ? investies : avecLEntreprise(investies, ref, (e) => entrepriseReleve(e, niveau, releve)),
  });
  for (const l of [...changerDEffectif(get, set, ref, dus), ...amenager(get, set, ref)]) get().ecrireAuJournal(l);
}

/** Redescend d'un niveau l'établissement `ref`, au niveau 0 non bâti, son Entreprise et sa dette gardées ; la Source que
 *  relevait au choix le niveau perdu oubliée, ses gens congédiés (`changerDEffectif`) et ses aménagements retirés (`amenager`) ; rend les entrées du journal qui le
 *  disent ; au niveau 0, rien. ADE3 09 l.11, l.79 */
function perdreUnNiveau(get: Get, set: Set, ref: RefDeLieu): EntreeDuJournal[] {
  const niveau = niveauDe(get(), ref);
  if (niveau <= 0) return [];
  const dus = gensDus(get(), ref);
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => {
    const { niveau: _, ...sans } = noeud as PlaceService;
    return (niveau > 1 ? { ...sans, niveau: niveau - 1 } : sans) as typeof noeud;
  }), {
    entreprises: avecLEntreprise(get().entreprises, ref, ({ relevesChoisis, ...e }) => {
      const { [niveau]: _, ...gardes } = relevesChoisis ?? {};
      return Object.keys(gardes).length ? { ...e, relevesChoisis: gardes } : e;
    }),
  });
  return [...changerDEffectif(get, set, ref, dus), ...amenager(get, set, ref)];
}

/** Fait perdre son dernier niveau à l'établissement `ref`, ou le détruit, ses gens congédiés, au niveau 1 d'une sorte tenue par le héros qui la
 *  bâtit (`bienDeHeros`) ; rend l'entrée du journal qui le dit, aucune au niveau 0. ADE3 09 l.11, l.79 ; DSLF 058 l.7 ;
 *  DSLF 059 l.15-21, l.25 */
export function dechoir(get: Get, set: Set, ref: RefDeLieu): EntreeDuJournal[] {
  const s = get();
  const service = etablissementDe(s.worldMap, ref);
  const niveau = niveauDe(s, ref);
  if (!service || niveau <= 0) return [];
  if (niveau === 1 && entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.bienDeHeros) return [...perdreUnNiveau(get, set, ref), ...detruireLesEtablissements(get, set, ref.lieu, [service.id])];
  return [entreeDeDonnee({ category: 'lieuxServices', id: service.kind.id }, { nature: 'niveauPerdu', suspendu: false }), ...perdreUnNiveau(get, set, ref)];
}

/** Un établissement bâti et le héros qui le tient. */
interface BienDUnHeros { ref: RefDeLieu; service: PlaceService; heroId: string }

/** Les établissements bâtis que tient un héros qui n'est pas d'une autre compagnie que celle du groupe, où que soit
 *  l'établissement : ceux que concerne l'interlude du groupe. PUR. DSLF 058 l.7 ; DSLF 060 l.5 */
export function biensDesHeros(s: Pick<Jeu, 'worldMap' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & Partial<Pick<Jeu, 'tenants'>>): BienDUnHeros[] {
  const horsDuGroupe = new Set(s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe).flatMap((c) => effectifDeLaCompagnie(s, c.id).map((h) => h.id)));
  return biensTenus(s).filter(({ heroId }) => !horsDuGroupe.has(heroId));
}

/** Les établissements bâtis que tient un héros, de quelque compagnie qu'il soit. PUR. */
export function biensTenus(s: Pick<Jeu, 'worldMap'> & Partial<Pick<Jeu, 'tenants'>>): BienDUnHeros[] {
  return (s.worldMap?.places ?? []).flatMap((lieu) => (lieu.services ?? []).flatMap((service) => {
    const ref = { lieu: lieu.id, etablissement: service.id };
    const tenant = tenantDe({ worldMap: s.worldMap, tenants: s.tenants ?? {} }, ref);
    return service.niveau && tenant && 'heros' in tenant ? [{ ref, service, heroId: tenant.heros.id }] : [];
  }));
}

/** Écrit le coût `brass`, en sous de cuivre, payé pour développer l'établissement `ref`, que son développement réussisse ou
 *  non ; une sorte qui n'est pas le bien d'un héros n'en garde aucun. DSLF 059 l.13 ; DSLF 060 l.15, l.53 */
export function noterLeCout(get: Get, set: Set, ref: RefDeLieu, brass: number): void {
  const service = etablissementDe(get().worldMap, ref);
  if (!service || !entreeDe('lieuxServices', service.kind.id, get().catalogue)?.bienDeHeros) return;
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => ({ ...noeud, dernierCout: brass })));
}

/** Pourquoi la sorte `sorte` ne se bâtit pas au lieu du groupe : elle n'a pas de niveau 1 (`niveaux`), le groupe ne se tient
 *  en aucun lieu de la carte de l'état, ou le prérequis de ce niveau y est faux, jugé pour une Entreprise sur ses seuls
 *  `fondateurs` ; `null` : elle se bâtit. Son coût se juge à part (`prixDeLaComposition`). PUR. Lustria 88 l.39-41 ;
 *  ADE3 17 l.49 */
export function refusDeBatir(s: Jeu & Partial<CatalogueDeLaPartie>, sorte: string, fondateurs?: readonly string[]): RaisonDuRefus | null {
  const premier = niveauQuiSuit({}, entreeDe('lieuxServices', sorte, catalogueDu(s))?.niveaux);
  if (!premier) return { motif: 'sansNiveau', sorte: { id: sorte } };
  if (!lieuDuGroupe(s)) return { motif: 'horsDesLieux' };
  const ctx = conditionCtxDe(s);
  const juges = premier.credit && fondateurs ? { ...ctx, party: ctx.party?.filter((h) => h.id !== undefined && fondateurs.includes(h.id)) } : ctx;
  return premier.prerequis && !evalCondition(premier.prerequis, juges) ? { motif: 'prerequisNonRempli' } : null;
}

/** Bâtit au lieu du groupe un établissement neuf de la sorte `sorte` au niveau `niveau` (`etablissementNeuf`), avec la
 *  Bénédiction et la divinité `beni` que la composition a choisies, tenu par la compagnie du groupe, ou par le héros
 *  `batisseur` quand sa sorte est le bien d'un héros (`bienDeHeros`), les apports `entreprise` investis dans l'Entreprise qu'il fonde, ses gens engagés (`changerDEffectif`) et ses aménagements faits (`amenager`), sauf si `refusDeBatir` le refuse sur l'état du moment ; rend
 *  l'entrée du journal qui le dit. Lustria 86 l.13, l.82 ; Lustria 88 l.39-41 ; ADE3 06 l.20, l.24 ; ADE3 07 l.13 ;
 *  DSLF 058 l.5 ; #6733 */
export function batir(get: Get, set: Set, sorte: PlaceService['kind']['id'], niveau: number, batisseur: string | undefined, beni: Pick<PlaceService, 'benediction' | 'dieu'>, entreprise?: ApportsDEntreprise): EntreeDuJournal[] {
  const s = get();
  const lieu = lieuDuGroupe(s);
  if (refusDeBatir(s, sorte, entreprise && [...(batisseur === undefined ? [] : [batisseur]), ...Object.keys(entreprise.apports)]) || !lieu || !s.worldMap) return [];
  const neuf: PlaceService = { ...etablissementNeuf(lieu, sorte, catalogueDu(s)), niveau, ...beni };
  const ref = { lieu: lieu.id, etablissement: neuf.id };
  const entree = garanti(entreeDe('lieuxServices', sorte, catalogueDu(s)), sorte, 'sorte à bâtir');
  const { price: cout } = garanti(entree.niveaux?.[niveau - 1], `${sorte} ${niveau}`, 'niveau bâti');
  const tenant: Tenant = entree.bienDeHeros ? { heros: { id: garanti(batisseur, sorte, 'héros qui bâtit son bien') } } : { compagnie: { id: s.compagnieDuGroupe } };
  ecrireLaCarte(get, set, (carte) => ('heros' in tenant ? carteQuittee(majLieu(carte, lieu.id, etablissementAjoute(lieu, neuf)), tenant.heros.id, sorte) : majLieu(carte, lieu.id, etablissementAjoute(lieu, neuf))), {
    tenants: { ...s.tenants, [cleDuNoeud(ref)]: tenant },
    entreprises: entreprisesInvesties(s, ref, cout, entreprise),
  });
  return [entreeDeDonnee({ category: 'lieuxServices', id: sorte }, { nature: 'etablissementBati', lieu: nomDuLieu(s.worldMap, lieu.id) }), ...changerDEffectif(get, set, ref, { niveau: 0, gens: new Map() }), ...amenager(get, set, ref)];
}

/** Bâtit au lieu `lieu` un établissement neuf de la sorte `sorte`, à son premier niveau si elle en a, que tient qui tient le lieu (`noyau/chantierDuLieu.ts`). MyEdO/game#6075 */
export function batirAuLieu(get: Get, set: Set, lieu: IdDeLieu, sorte: PlaceService['kind']['id']): void {
  const cat = catalogueDu(get());
  const place = garanti(placeById(get().worldMap!, lieu), lieu, 'lieu à bâtir');
  const neuf: PlaceService = { ...etablissementNeuf(place, sorte, cat), ...(entreeDe('lieuxServices', sorte, cat)?.niveaux ? { niveau: 1 } : {}) };
  ecrireLaCarte(get, set, (carte) => majLieu(carte, lieu, etablissementAjoute(place, neuf)));
}

/** Au lieu du groupe, le premier établissement bâti des `sortes` de l'op `o`, dans l'ordre de bâtisse, dont le niveau
 *  apporte du ravitaillement (`apportDuNiveau`) et qui n'en apporte pas déjà en plus, en apporte 1 en plus ; rend
 *  l'entrée du journal qui le dit. Sans tel établissement, ou hors de la carte, rien. Lustria 87 l.127 */
export function ravitaillementEnPlus(get: Get, set: Set, o: Extract<GameOp, { op: 'ravitaillementEnPlus' }>, compagnie?: IdDeCompagnie): EntreeDuJournal[] {
  const s = get();
  const lieu = lieuDuGroupe(s, compagnie);
  const cat = catalogueDu(s);
  const cible = lieu && etablissementsBatis(lieu, o.sortes, cat).find((sv) => sv.ravitaillementEnPlus === undefined && apportDuNiveau(sv, cat) > 0);
  if (!lieu || !cible || !s.worldMap) return [];
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, { lieu: lieu.id, etablissement: cible.id }, (noeud) => ({ ...noeud, ravitaillementEnPlus: 1 })));
  return [entreeDeDonnee({ category: 'lieuxServices', id: cible.kind.id }, { nature: 'ravitaillementEnPlus', lieu: nomDuLieu(s.worldMap, lieu.id) })];
}

/** Les sortes du catalogue de `s` dont une structure se détruit à la place d'une autre (`detruiteALaPlace`). Lustria 86 l.48 */
const sortesDetruitesALaPlace = (s: Partial<CatalogueDeLaPartie>): PlaceService['kind']['id'][] =>
  collectionDuCatalogue('lieuxServices', catalogueDu(s)).filter((sorte) => sorte.detruiteALaPlace).map((sorte) => sorte.id);

/** Le Flow où le joueur détruit une structure qui se détruit à la place (`sortesDetruitesALaPlace`) au lieu de celles que
 *  l'op `o` détruit au lieu du groupe : une par structure, ou une seule pour toutes (`unique`) ; `undefined` quand rien ne
 *  s'offre (`aucune`, aucune telle structure bâtie, ou aucune structure à détruire) : l'op détruit d'office. Le choix ne
 *  s'offre que si les deux existent ; une rangée à sorte nommée est substituable. Lustria 86 l.48 ; Lustria 87 l.11, l.23, l.27 */
export function choixDesDestructions(s: Jeu & Partial<CatalogueDeLaPartie>, o: Extract<GameOp, { op: 'detruireDesStructures' }>, compagnie?: IdDeCompagnie): Flow | undefined {
  const aLaPlace = sortesDetruitesALaPlace(s);
  const lieu = lieuDuGroupe(s, compagnie);
  const cat = catalogueDu(s);
  if (o.substitution === 'aucune' || !lieu || !aLaPlace.length || !etablissementsBatis(lieu, aLaPlace, cat).length || !etablissementsBatis(lieu, o.sortes, cat).length) return undefined;
  const detruire = (n: number, sortes: PlaceService['kind']['id'][]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'detruireDesStructures', n, sortes, substitution: 'aucune' }] } });
  const invite = t(o.substitution === 'unique' ? 'eff.destructions.aLaPlaceDeToutes' : 'eff.destructions.aLaPlace', {
    aLaPlace: aLaPlace.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')),
  });
  if (o.substitution === 'unique') return { kind: 'choix', invite, options: ouiOuNon(detruire(1, aLaPlace), detruire(o.n, o.sortes)) };
  const lesDeux: Condition = { kind: 'all', of: [{ kind: 'etablissements', sortes: aLaPlace, min: 1 }, { kind: 'etablissements', sortes: o.sortes, min: 1 }] };
  const uneSeule: Flow = { kind: 'si', condition: lesDeux, alors: { kind: 'choix', invite, options: ouiOuNon(detruire(1, aLaPlace), detruire(1, o.sortes)) }, sinon: detruire(1, o.sortes) };
  return { kind: 'sequence', etapes: Array.from({ length: o.n }, () => uneSeule) };
}

/** Les structures que l'op `o` détruit au lieu `lieu`, dans l'ordre : ses `n` premières cibles (établissements bâtis des
 *  `sortes`), la dernière bâtie d'abord sous la règle `choix-des-destructions` à `derniere-batie`, sinon chacune tirée au
 *  dé parmi les cibles restantes (clé `cleDeDe(i, 'structure')`, posée dans `des`) ; la demande du premier dé manquant.
 *  Sans cible, aucune. PUR. Lustria 87 l.11, l.15-27 */
function structuresADetruire(lieu: MapPlace, o: Extract<GameOp, { op: 'detruireDesStructures' }>, des: ReadonlyMap<string, number> | undefined, cat: Catalogue): { ids: string[] } | { demande: DemandeDe } {
  const restantes = etablissementsBatis(lieu, o.sortes, cat).map((sv) => sv.id);
  const ids: string[] = [];
  const auHasard = regle('choix-des-destructions', cat) !== 'derniere-batie';
  for (let i = 0; i < o.n && restantes.length; i++) {
    if (!auHasard || restantes.length === 1) { ids.push(restantes.pop()!); continue; }
    const cle = cleDeDe(i, 'structure');
    const tiree = des?.get(cle);
    if (tiree === undefined) return { demande: { cle, spec: { n: 1, sides: restantes.length }, libelle: t('op.detruireDesStructures.de') } };
    ids.push(...restantes.splice(tiree - 1, 1));
  }
  return { ids };
}

/** Joue l'op `o` au lieu du groupe : détruit les structures que tirent les dés `des` (`structuresADetruire`), ou rend la
 *  demande du premier dé manquant ; hors de la carte, rien. Lustria 87 l.11, l.15-27 */
export function detruireDesStructures(get: Get, set: Set, o: Extract<GameOp, { op: 'detruireDesStructures' }>, des: ReadonlyMap<string, number> | undefined, compagnie?: IdDeCompagnie): EntreeDuJournal[] | DemandeDe {
  const lieu = lieuDuGroupe(get(), compagnie);
  if (!lieu) return [];
  const r = structuresADetruire(lieu, o, des, catalogueDu(get()));
  return 'demande' in r ? r.demande : detruireLesEtablissements(get, set, lieu.id, r.ids);
}

/** Détruit au lieu `lieu` de la carte de l'état ses établissements `ids` : chacun retiré, avec le point d'intérêt qui le
 *  vise (`etablissementDetruit`), le tenant posé sur lui et son Entreprise ; rend les entrées du journal qui les disent. Une ferme détruite
 *  vacue d'elle-même les structures qu'elle ne nourrit plus (`structuresVacantes`). Lustria 87 l.11, l.39 */
export function detruireLesEtablissements(get: Get, set: Set, lieu: IdDeLieu, ids: readonly string[]): EntreeDuJournal[] {
  const carte = get().worldMap;
  const place = carte && placeById(carte, lieu);
  if (!carte || !place) return [];
  const detruits = (place.services ?? []).filter((sv) => ids.includes(sv.id));
  if (!detruits.length) return [];
  const cles = new Set(detruits.map((sv) => cleDuNoeud({ lieu, etablissement: sv.id })));
  ecrireLaCarte(get, set, (c) => detruits.reduce((m, sv) => majLieu(m, lieu, etablissementDetruit(placeById(m, lieu)!, sv.id)), c), {
    tenants: Object.fromEntries(Object.entries(get().tenants).filter(([cle]) => !cles.has(cle))),
    entreprises: Object.fromEntries(Object.entries(get().entreprises).filter(([cle]) => !cles.has(cle))),
  });
  return detruits.flatMap((sv) => [
    entreeDeDonnee({ category: 'lieuxServices', id: sv.kind.id }, { nature: 'etablissementDetruit', lieu: nomDuLieu(carte, lieu) }),
    ...retirerLesBiens(get, set, cleDuNoeud({ lieu, etablissement: sv.id }), dataLabel(sv.label ?? garanti(entreeDe('lieuxServices', sv.kind.id, catalogueDu(get())), sv.kind.id, 'sorte d’établissement').label)),
  ]);
}

/** Fait tomber chaque ruine annoncée (`EtatDeJeu.ruinesAnnoncees`), où que se tienne l'interlude qui s'ouvre : tous les
 *  établissements du lieu détruits (`detruireLesEtablissements`), ses présences de factions retirées et les compagnies qui
 *  s'y tiennent, hors celle du groupe, chassées hors de la carte ; les héros n'y meurent pas. Chaque détaché d'une
 *  compagnie chassée (`Combatant.gages`) rentre, son contrat fini, à la réserve de sa compagnie, sans logement. L'état
 *  levé, rend les entrées du journal. Lustria 87 l.15 ; MyEdO/game#7018 (maison) */
export function tomberLesRuines(get: Get, set: Set): EntreeDuJournal[] {
  return (get().worldMap?.places ?? []).filter((place) => get().ruinesAnnoncees[place.id]).flatMap(({ id: lieu, services = [] }) => {
    const lignes = detruireLesEtablissements(get, set, lieu, services.map((sv) => sv.id));
    const aChasser = () => get().compagnies.filter((c) => c.id !== get().compagnieDuGroupe && c.position?.lieu === lieu);
    for (const { id } of aChasser()) quitterLeTravail(get, set, id);
    const chassees = aChasser();
    const { compagnies } = chassees.reduce((s, c) => avecLaPosition({ ...s, compagnieDuGroupe: get().compagnieDuGroupe }, null, c.id), { compagnies: get().compagnies });
    const rentres = chassees.flatMap((c) => c.reserve.flatMap(({ heros: { gages, ...heros } }) => (gages?.detacheDe === undefined ? [] : [{ de: c.id, vers: gages.detacheDe, heros }])));
    const finales = rentres.reduce((cs, { de, vers, heros }) => avecLaReserve(avecLaReserve(cs, de, (r) => r.filter((m) => m.heros.id !== heros.id)), vers, (r) => [...r, { heros, lieu: null }]), compagnies);
    ecrireLaCarte(get, set, (carte) => majLieu(carte, lieu, { presences: undefined }), { compagnies: finales });
    ecrireAuLieu(get, set, 'ruinesAnnoncees', lieu, () => undefined);
    return [...lignes, entreeDeLEtat(get(), 'ruineTombee', lieu)];
  });
}
