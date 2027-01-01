/**
 * LA JUSTICE ET SES GEÔLES (MyEdO/game#7420, plan `docs/plans/2026-12-22-guet-justice-prisons-contacts.md`) : les ops de la
 * justice (`OPS_DE_LA_JUSTICE`, `engine/famillesDOps.ts`) sur le casier (`engine/justice.ts`) et la détention
 * (`EtatDeJeu.detenus`) des héros. La procédure (patrouille, arrestation, procès, peines) est écrite dans les tables que ces
 * ops enchaînent. DSLF 084 ; DSLF 085 ; DSLF 088 ; DSLF 090
 */
import { lieuxParDistance } from './mesureDesRoutes';
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Compagnie, Jeu } from './etat';
import type { Detenu, Peine } from './etatDesCompagnies';
import type { ScheduledEffect } from './pendings/echeances';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import { rangeeDeLaSource, type Combatant } from '../engine/types';
import type { OpDeFamille } from '../engine/famillesDOps';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Geole } from '../data/schemas/grammaire/justice';
import type { ContexteDuMonde } from './opsDuMonde';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { flowEffects } from '../engine/flowCore';
import { avecLeDelit, avecLeMandat, horsLaLoiAu, sansLeDelit, sansMandatDuTribunal, type Casier } from '../engine/justice';
import { entreeDeDonnee, type Designe, type EntreeDuJournal } from '../engine/journal';
import { resolveFormula, valeurSansTirage } from '../engine/formule';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { MINUTES_PER_DAY } from '../engine/clock';
import { fromBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { jouerLeDelit } from './declenchement';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  avecLaReserve,
  compagnieDeLaPlace,
  compagnieParId,
  designeLaCompagnie,
  membresDebout,
  placeDuHeros,
  reserveDuHeros,
  type PlaceDuHeros,
  detentionDe,
  estDetention,
} from './compagnies';
import type { Id } from '../data/schemas/grammaire/ref';
import { toucherLaRancon } from './captifs';
import { payeursDeLAmende, payFromGroup } from './bourseFlow';
import { ecrireActeur } from './monde/combatants';
import { designeLeLieu, placeById } from './worldMap';

/** Où se tient le héros de la place `place` : la geôle d'un détenu, le lieu de sa compagnie, ou, en marche au tour de
 *  campagne, celui d'où elle est partie ; `undefined` hors de la carte. */
function lieuDeLaPlace(s: Jeu & CatalogueDeLaPartie, place: PlaceDuHeros): RefDeLieu | undefined {
  if (place.ou === 'geole') return detentionDe(s, place.heros.id)?.lieu;
  const id = compagnieDeLaPlace(s, place);
  return compagnieParId(s, id)?.position ?? s.tourDeCampagne?.trajets[id]?.depuis;
}

/** Où se tient le héros `heroId` (`lieuDeLaPlace`). */
export function lieuDuHeros(s: Jeu & CatalogueDeLaPartie, heroId: string): RefDeLieu | undefined {
  const place = placeDuHeros(s, heroId);
  return place && lieuDeLaPlace(s, place);
}

/** Une compagnie de la justice (`factions.justice`), debout et pas vaincue, se tient-elle au lieu `lieu` : elle y patrouille.
 *  Une garnison garde ses murs, et le Guet du lieu compte à sa présence (`presenceDuGuet`). DSLF 084 l.13-33 */
export function patrouilleAuLieu(s: Jeu & CatalogueDeLaPartie, lieu: RefDeLieu['lieu']): boolean {
  const deLaJustice = (faction: Id<'faction'> | undefined) => entreeDe('factions', faction, catalogueDu(s))?.justice !== undefined;
  return s.compagnies.some((c) => c.position?.lieu === lieu && !c.vaincue && deLaJustice(c.faction) && membresDebout(s, c.id).length > 0);
}

/** L'établissement du lieu `lieu` dont la sorte est de celles qu'admet `admet`. */
export function etablissementDuLieu(s: Pick<Jeu, 'worldMap'> & Partial<CatalogueDeLaPartie>, lieu: RefDeLieu['lieu'], admet: (sorte: EntreeDuDataset<'lieuxServices'>) => boolean): Required<RefDeLieu> | undefined {
  const service = s.worldMap && placeById(s.worldMap, lieu)?.services?.find((sv) => {
    const sorte = entreeDe('lieuxServices', sv.kind.id, catalogueDu(s));
    return sorte !== undefined && admet(sorte);
  });
  return service ? { lieu, etablissement: service.id } : undefined;
}

/** L'établissement d'une sorte qu'admet `admet` le plus proche de `depuis` par les routes de la carte
 *  (`lieuxParDistance`) ; `undefined` sans lui. */
function etablissementLePlusProche(s: Jeu & CatalogueDeLaPartie, depuis: RefDeLieu, admet: Parameters<typeof etablissementDuLieu>[2]): Required<RefDeLieu> | undefined {
  return lieuxParDistance(garanti(s.worldMap, depuis.lieu, 'carte du lieu'), depuis.lieu).map((l) => etablissementDuLieu(s, l, admet)).find((ref) => ref !== undefined);
}

/** Le tableau d'annonces le plus proche de `depuis` (`etablissementLePlusProche`). DSLF 102 l.9 */
export const tableauLePlusProche = (s: Jeu & CatalogueDeLaPartie, depuis: RefDeLieu): Required<RefDeLieu> | undefined =>
  etablissementLePlusProche(s, depuis, (sorte) => sorte.affiche === true);

/** La geôle `geole` la plus proche de `depuis` (`etablissementLePlusProche`) ; à défaut de prison, un poste ; à défaut,
 *  une cellule à `depuis`. DSLF 085 l.11 */
function geoleLaPlusProche(s: Jeu & CatalogueDeLaPartie, depuis: RefDeLieu, geole: Geole): Pick<Detenu, 'lieu' | 'geole'> {
  const trouvee = (g: Geole) => {
    const lieu = etablissementLePlusProche(s, depuis, (sorte) => sorte.geole === g);
    return lieu && { lieu, geole: g };
  };
  return trouvee(geole) ?? (geole === 'prison' ? trouvee('poste') : undefined) ?? { lieu: depuis, geole: 'poste' };
}

/** La place du héros `id` dans l'effectif d'un lieu, que garde sa détention (`Detenu.homme`). */
const hommeDuHeros = (s: Jeu, id: string): Pick<Detenu, 'homme'> => {
  const homme = reserveDuHeros(s, id)?.membre.homme ?? detentionDe(s, id)?.homme;
  return homme ? { homme } : {};
};

/** L'état sans le héros `id` à aucune place, ni l'effet programmé de son terme (`ScheduledEffect.detenu`). */
export const sansSaPlace = (s: Jeu & CatalogueDeLaPartie, id: string): Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'scheduledEffects'> => ({
  party: s.party.filter((h) => h.id !== id),
  compagnies: s.compagnies.some((c) => c.reserve.some((m) => m.heros.id === id))
    ? s.compagnies.map((c) => ({ ...c, reserve: c.reserve.filter((m) => m.heros.id !== id) })) : s.compagnies,
  detenus: s.detenus.filter((d) => d.heros.id !== id),
  scheduledEffects: s.scheduledEffects.filter((e) => e.detenu !== id),
});

/** Une entrée de la justice au journal : le casier ou la détention du héros `heros`. */
const entree = (detail: Parameters<typeof entreeDeDonnee>[1]): EntreeDuJournal => entreeDeDonnee({ category: 'regles', id: 'justice' }, detail);

/** L'entrée du journal qui dit la détention de `heros` au lieu `lieu` pour la peine `peine`. */
const entreeDeLaDetention = (s: Jeu, heros: Combatant, lieu: RefDeLieu, { geole, jours, amende }: Peine): EntreeDuJournal => entree({
  nature: 'detention', nom: nomDe(heros), geole, lieu: designeLeLieu(s.worldMap, lieu.lieu).nom, ...(jours === undefined ? {} : { jours }), ...(amende === undefined ? {} : { amende }),
});

/** Le héros de la place `place`, au lieu `ici`, mis à la geôle la plus proche (`geoleLaPlusProche`) pour la peine `peine`,
 *  puis pour les peines `ensuite`, sans plus de mandat du tribunal contre lui ; ses `jours` programment ses ops `puis` (`ScheduledEffect.detenu`). */
function detenir(get: Get, set: SetFn, place: PlaceDuHeros, ici: RefDeLieu, peine: Peine, ensuite: readonly Peine[] | undefined): EntreeDuJournal[] {
  const s = get();
  const { heros } = place;
  const terme = peine.jours === undefined ? undefined : s.gameTime + peine.jours * MINUTES_PER_DAY;
  const detenu: Detenu = {
    heros: heros.casier ? { ...heros, casier: sansMandatDuTribunal(heros.casier) } : heros, compagnie: compagnieDeLaPlace(s, place), ...geoleLaPlusProche(s, ici, peine.geole), depuis: s.gameTime,
    gravite: heros.casier?.gravite ?? detentionDe(s, heros.id)?.gravite ?? 'mineur',
    ...(terme === undefined ? {} : { terme }), ...(peine.amende === undefined ? {} : { amende: peine.amende }), ...(ensuite?.length ? { ensuite } : {}), ...hommeDuHeros(s, heros.id),
  };
  const sans = sansSaPlace(s, heros.id);
  const auTerme: ScheduledEffect[] = terme === undefined ? []
    : [{ executeAt: terme, detenu: heros.id, flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: heros.id, ops: [...peine.puis ?? []] } } }];
  set({ ...sans, detenus: [...sans.detenus, detenu], scheduledEffects: [...sans.scheduledEffects, ...auTerme] });
  return [entreeDeLaDetention(s, heros, detenu.lieu, peine)];
}

/** Le héros placé `id` est pris au lieu `ici`, absent : où il se tient (`lieuDeLaPlace`), captif de guerre de la compagnie `gardien`, absente : du lieu ; faux hors de la carte. MyEdO/game#7707 */
export function capturer(get: Get, set: SetFn, id: string, gardien: IdDeCompagnie | undefined, ici?: IdDeLieu): boolean {
  const s = get();
  const place = garanti(placeDuHeros(s, id), id, 'vaincu pris');
  const lieu = ici ?? lieuDeLaPlace(s, place)?.lieu;
  if (lieu === undefined) return false;
  const sans = sansSaPlace(s, id);
  set({ ...sans, detenus: [...sans.detenus, {
    heros: place.heros, compagnie: compagnieDeLaPlace(s, place), lieu: { lieu }, geole: 'poste', gravite: place.heros.casier?.gravite ?? 'mineur', depuis: s.gameTime,
    captif: gardien === undefined ? {} : { gardien }, ...hommeDuHeros(s, id),
  }] });
  return true;
}

/** Met `detenu` à la geôle, ou hors du monde, où une affaire l'a mis, avec les effets `termes` de son terme, hors de toute autre place. MyEdO/game#7658 */
export function mettreAuxFers(get: Get, set: SetFn, detenu: Jeu['detenus'][number], termes: readonly ScheduledEffect[]): void {
  const sans = sansSaPlace(get(), detenu.heros.id);
  set({ ...sans, detenus: [...sans.detenus, detenu], scheduledEffects: [...sans.scheduledEffects, ...termes] });
}

/** Écrit le détenu `id` par `changer`. */
export const ecrireLeDetenu = (set: SetFn, id: string, changer: (d: Detenu) => Detenu): void => set((s) => ({ detenus: s.detenus.map((d) => (estDetention(d) && d.heros.id === id ? changer(d) : d)) }));

/** La détention du détenu `d` est-elle échue à l'état `s`. */
const echue = (s: Jeu, d: Detenu): boolean => d.terme !== undefined && d.terme <= s.gameTime;

/** Le terme du détenu `d` le rend-il à la liberté : aucune peine à la suite, et ses ops du terme le libèrent. MyEdO/game#7658 */
export const libreAuTerme = (s: Pick<Jeu, 'scheduledEffects'>, d: Detenu): boolean => !d.ensuite?.length
  && s.scheduledEffects.some(({ detenu, flow }) => detenu === d.heros.id && flow && flowEffects(flow).some((e) => e.type === 'ops' && e.ops.some((o) => o.op === 'liberer')));

/** Le détenu `d` l'est-il à vie. */
const aVie = (d: Detenu): boolean => d.terme === undefined && d.amende === undefined;

/** Le héros de la place `place` gardé par l'op `o` (`detenir`) ; détenu dont la détention court encore, il purge cette peine
 *  à la suite, avant toute détention à vie ; captif de guerre livré, il commence sa première peine. Rien hors de la carte, ni pour le dernier héros vivant du groupe d'une partie sans tour de campagne. DSLF 085 l.11 ; DSLF 090 */
function emprisonner(get: Get, set: SetFn, o: Extract<OpDeFamille<'justice'>, { op: 'emprisonner' }>, place: PlaceDuHeros): EntreeDuJournal[] {
  const s = get();
  const { heros } = place;
  const ici = lieuDeLaPlace(s, place);
  if (!ici || (place.ou === 'groupe' && !s.tourDeCampagne && !s.party.some((h) => h.id !== heros.id && !h.dead))) return [];
  const quantite = (f: Parameters<typeof resolveFormula>[0]) => Math.max(1, Math.round(resolveFormula(f, heros)));
  const peine: Peine = {
    geole: o.geole,
    ...(o.terme === undefined ? {} : 'jours' in o.terme
      ? { jours: quantite(o.terme.jours), puis: structuredClone(o.terme.puis) } // #2097
      : { amende: quantite(o.terme.amende.brass) }),
  };
  const detenu = detentionDe(s, heros.id);
  if (!detenu || detenu.captif || echue(s, detenu)) return detenir(get, set, place, ici, peine, detenu?.ensuite);
  if (aVie(detenu)) return detenir(get, set, place, ici, peine, [{ geole: o.geole }]);
  set({ detenus: s.detenus.map((d) => (d === detenu ? { ...d, ensuite: [...d.ensuite ?? [], peine] } : d)) });
  return [entreeDeLaDetention(s, heros, detenu.lieu, peine)];
}

/** La détention de `detenu` achevée : sa peine suivante (`Detenu.ensuite`), sinon la liberté (`liberer`). */
function acheverLaPeine(get: Get, set: SetFn, detenu: Detenu): EntreeDuJournal[] {
  const [suivante, ...reste] = detenu.heros.dead ? [] : detenu.ensuite ?? [];
  return suivante ? detenir(get, set, { ou: 'geole', heros: detenu.heros, compagnie: detenu.compagnie }, detenu.lieu, suivante, reste) : liberer(get, set, detenu);
}

/** Rend le détenu `detenu` aux siens (`rendreAuxSiens`). DSLF 095 l.15 */
export function liberer(get: Get, set: SetFn, detenu: Detenu): EntreeDuJournal[] {
  const { heros } = detenu;
  rendreAuxSiens(get, set, detenu);
  return heros.dead ? [] : [entree({ nature: 'liberation', nom: nomDe(heros), lieu: designeLeLieu(get().worldMap, detenu.lieu.lieu).nom })];
}

/** Rend le retenu à sa compagnie : au groupe engagé quand il en vient et qu'il y a place, sinon à la réserve de sa
 *  compagnie, sans logement ni place à l'interlude ouvert. DSLF 095 l.15 ; VDM 57 l.153 */
export function rendreAuxSiens(get: Get, set: SetFn, { heros, compagnie, homme }: Pick<Detenu, 'heros' | 'compagnie' | 'homme'>): void {
  const s = get();
  const sans = sansSaPlace(s, heros.id);
  const auGroupe = compagnie === s.compagnieDuGroupe && s.party.length < s.tailleDuGroupe;
  const { [heros.id]: _sien, ...perHero } = s.interlude?.perHero ?? {};
  set({ ...sans, ...(s.interlude && !auGroupe ? { interlude: { ...s.interlude, perHero } } : {}), ...(auGroupe ? { party: [...sans.party, heros] } : { compagnies: avecLaReserve(sans.compagnies, compagnie, (r) => [...r, { heros, lieu: null, ...(homme ? { homme } : {}) }]) }) });
}

/** Remet le héros `id` à la réserve de la compagnie `compagnie`, sans logement, où qu'il soit. DSLF 102 */
export function remettreALaCompagnie(get: Get, set: SetFn, id: string, compagnie: IdDeCompagnie): void {
  const { heros } = garanti(placeDuHeros(get(), id), id, 'héros remis');
  const sans = sansSaPlace(get(), id);
  set({ ...sans, compagnies: avecLaReserve(sans.compagnies, compagnie, (r) => [...r, { heros, lieu: null }]) });
}

/** L'op `mandat` `o` contre le héros de la place `place` : sous un `poseur`, ou pour le délit dont il répond, un mandat de
 *  plus à son casier (`avecLeMandat`), au tableau d'annonces le plus proche (`tableauLePlusProche`). DSLF 102 ;
 *  DSLF 104 l.67-90 ; MyEdO/game#7467 */
function rechercher(get: Get, set: SetFn, o: Extract<OpDeFamille<'justice'>, { op: 'mandat' }>, place: PlaceDuHeros): EntreeDuJournal[] {
  const s = get();
  const { heros } = place;
  const ici = lieuDeLaPlace(s, place);
  const gravite = o.poseur ? undefined : heros.casier?.gravite;
  const tableau = ici && tableauLePlusProche(s, ici);
  if (!tableau || (!o.poseur && !gravite)) return [];
  const prime = (f: typeof o.vivant) => valeurSansTirage(f.brass, heros, catalogueDu(s));
  const vivant = prime(o.vivant);
  ecrireLeCasier(get, set, heros, (c) => avecLeMandat(c, {
    lieu: tableau.lieu, vivant, ...(o.mort ? { mort: prime(o.mort) } : {}), ...(gravite ? { gravite } : {}), ...(o.poseur ? { poseur: o.poseur.id } : {}), ...(o.placarde ? { placarde: true } : {}),
  }));
  return [entree({ nature: 'mandat', nom: nomDe(heros), lieu: designeLeLieu(s.worldMap, tableau.lieu).nom, montant: vivant })];
}

/** Le casier du héros `heros` passé par `changer`. */
export const ecrireLeCasier = (get: Get, set: SetFn, heros: Combatant, changer: (c: Casier | undefined) => Casier): void =>
  set(ecrireActeur(get(), heros.id, (h) => ({ ...h, casier: changer(h.casier) })));

/** L'acte que nomme un délit : la rangée de table ou l'Activité qui le commet. */
function acteDuDelit(s: Jeu & CatalogueDeLaPartie, { source, activite }: ContexteDuMonde): Designe | undefined {
  const cat = catalogueDu(s);
  const rangee = rangeeDeLaSource(source);
  if (rangee !== undefined) return { id: rangee, nom: dataLabel(refLabel('effectTableRows', { id: rangee }, undefined, cat)) };
  return activite === undefined ? undefined : { id: activite, nom: dataLabel(refLabel('activities', { id: activite }, undefined, cat)) };
}

/** Le délit de l'op `o`, dont répond le héros de la place `place` ; sans gravité, celui qui le tient en geôle
 *  (`Detenu.gravite`), déjà commis. Au tour de campagne, un fait du tour, qui ne nomme sa
 *  compagnie que commis au grand jour ; aucun pour une compagnie cachée (`Compagnie.cachee`). DSLF 084 l.37-41 */
function commettre(get: Get, set: SetFn, o: Extract<OpDeFamille<'justice'>, { op: 'delit' }>, place: PlaceDuHeros, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const s = get();
  const gravite = o.gravite ?? detentionDe(s, place.heros.id)?.gravite;
  if (!gravite) return [];
  ecrireLeCasier(get, set, place.heros, (c) => avecLeDelit(c, { ...o, gravite }));
  if (!o.gravite) return [];
  const suites = jouerLeDelit(get, set, garanti(placeDuHeros(get(), place.heros.id), place.heros.id, 'héros du délit').heros);
  const lieu = lieuDeLaPlace(s, place);
  const compagnie = compagnieDeLaPlace(s, place);
  const acte = acteDuDelit(s, ctx);
  if (!s.tourDeCampagne || !acte || !lieu || compagnieParId(s, compagnie)?.cachee) return suites;
  return [...suites, { sorte: 'tour', fait: {
    genre: 'delit', numero: s.tourDeCampagne.numero, acte, lieu: designeLeLieu(s.worldMap, lieu.lieu),
    ...(o.flagrant ? { auteur: designeLaCompagnie(s, compagnie) } : {}),
  } }];
}

/** Joue l'op de la justice `o` sur le héros placé `heroId`, et rend ses entrées du journal ; aucune pour un mort. */
export function jouerLOpDeLaJustice(get: Get, set: SetFn, o: OpDeFamille<'justice'>, heroId: string, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const s = get();
  const place = placeDuHeros(s, heroId);
  const detenu = detentionDe(s, heroId);
  if (o.op === 'liberer') {
    if (!detenu || (o.auTerme && !echue(s, detenu))) return [];
    return o.auTerme ? acheverLaPeine(get, set, detenu) : liberer(get, set, detenu);
  }
  if (!place || place.heros.dead) return [];
  const nom = nomDe(place.heros);
  switch (o.op) {
    case 'delit': return commettre(get, set, o, place, ctx);
    case 'delitSolde':
      if (!place.heros.casier?.gravite) return [];
      ecrireLeCasier(get, set, place.heros, (c) => sansLeDelit(c, o.issue));
      if (o.issue === 'ignore' || o.issue === 'meconnu') return [];
      return [entree(o.issue === 'coupable' ? { nature: 'condamnation', nom, gravite: place.heros.casier.gravite } : { nature: 'acquittement', nom })];
    case 'horsLaLoi': {
      const lieu = lieuDeLaPlace(s, place)?.lieu;
      if (lieu === undefined) return [];
      ecrireLeCasier(get, set, place.heros, (c) => horsLaLoiAu(c, lieu));
      return [entree({ nature: 'horsLaLoi', nom, lieu: designeLeLieu(s.worldMap, lieu).nom })];
    }
    case 'emprisonner': return emprisonner(get, set, o, place);
    case 'mandat': return rechercher(get, set, o, place);
  }
}

/** Les détenus de la compagnie dissoute `dissoute` passent à la première autre compagnie de sa faction ; sans elle, ils
 *  quittent le jeu avec leurs possessions. */
export function reprendreLesDetenus(set: SetFn, dissoute: Pick<Compagnie, 'id' | 'faction'>): void {
  set((s) => {
    const siens = new Set(s.detenus.filter((d) => d.compagnie === dissoute.id).map((d) => d.heros.id));
    if (!siens.size) return {};
    const suivante = dissoute.faction === undefined ? undefined : s.compagnies.find((c) => c.id !== dissoute.id && c.faction === dissoute.faction)?.id;
    if (suivante !== undefined) return { detenus: s.detenus.map((d) => (siens.has(d.heros.id) ? { ...d, compagnie: suivante } : d)) };
    return {
      detenus: s.detenus.filter((d) => !siens.has(d.heros.id)), possessions: s.possessions.filter((p) => !siens.has(p.ownerId)),
      scheduledEffects: s.scheduledEffects.filter((e) => e.detenu === undefined || !siens.has(e.detenu)),
    };
  });
}

/** Paie l'amende du détenu `heroId` de sa bourse, puis de celles de sa compagnie (`payeursDeLAmende`), et achève sa peine
 *  (`acheverLaPeine`) ; d'un captif de guerre, c'est sa rançon, que touche qui le garde (`toucherLaRancon`) ; rien sans amende, ni quand elles ne la couvrent pas. DSLF 090 l.9, l.29 ; MyEdO/game#7707 */
export function payerLAmende(get: Get, set: SetFn, heroId: string): void {
  const detenu = garanti(detentionDe(get(), heroId), heroId, 'détenu à l’amende');
  if (detenu.amende === undefined) return;
  const source = { libelle: t(`justice.paiement.${detenu.captif ? 'captif' : detenu.geole}`) };
  const montant = fromBrass(detenu.amende);
  const paye = payFromGroup(get, set, montant, { motif: 'amende', beneficiaires: { [heroId]: montant }, source }, payeursDeLAmende(get(), detenu));
  if (!paye) return;
  if (detenu.captif) toucherLaRancon(get, set, { lieu: detenu.lieu.lieu, gardien: detenu.captif.gardien }, detenu.amende);
  get().ecrireAuJournal([...paye.faits, ...acheverLaPeine(get, set, garanti(detentionDe(get(), heroId), heroId, 'détenu à l’amende'))]);
}

/** Rend les détenus morts à leur compagnie (`liberer`), et paie les amendes (`payerLAmende`) des détenus de l'IA. */
export function solderLesPeines(get: Get, set: SetFn): void {
  for (const detenu of get().detenus.filter(estDetention)) {
    if (detenu.heros.dead) liberer(get, set, detenu);
    else if (compagnieParId(get(), detenu.compagnie)?.pilotage) payerLAmende(get, set, detenu.heros.id);
  }
}
