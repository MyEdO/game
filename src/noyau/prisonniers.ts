/**
 * PRENDRE, GARDER ET RENDRE DES PRISONNIERS DE GUERRE (MyEdO/game#7707) : les vaincus laissés à terre pris par qui l'emporte, leur garde et
 * leur pain à la clôture du tour, ce que l'IA en fait, et leur retour chez les leurs. Règle maison `prisonniers-de-guerre`. LDB 18 l.44-46 ; ADE II 29 l.15
 */
import type { CaptifARegler, Compagnie, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import { groupeVoitLaGarde } from './renseignement';
import type { RaisonDuRefus, SortDesPrisonniers } from '../engine/journal';
import type { Combatant, EffectSource } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import { regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, minutesParSemaine } from '../engine/clock';
import { apresLesPertes, manquantsEntre, nombreDHommes, reunis, troupesDe } from '../engine/effectifs';
import { tenantDe } from '../engine/factions';
import { fromBrass } from '../engine/money';
import { actorStatus } from '../engine/social';
import { garanti } from '../lib/garanti';
import { encaisserLePaiement, faitsDuMouvement, payeursDeLAmende, payFromGroup, refusDuMontant, tresorierDeLaCompagnie } from './bourseFlow';
import { puiser, tresorDe, type Bourse } from './bourseDuLieu';
import {
  captifDAilleurs,
  captifsParGarde,
  captifsEnJeu,
  chezLesSiens,
  conduiteEnvers,
  connaitLesPrisonniers,
  gardiensDe,
  laisserAuMonde,
  nourrir,
  prixDuCaptif,
  toucherLaRancon,
  voiesDeCaptivite,
  type Captif,
  type VoieDeCaptivite,
} from './captifs';
import { posteDuHeros } from './chefsDePoste';
import { laRegie } from './constructionsDuLieu';
import {
  changerLaCompagnie,
  compagnieParId,
  estDUnJoueur,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  hommesDebout,
  auLoinEnEclaireur,
  membresDebout,
  membreParId,
  partieDUneBande,
  reserveDuHeros,
} from './compagnies';
import { commandeLeLieu, ecrireLesPrisonniers, engagerEnFiche, factionDuTenant, rejoindreUnLieu, rendreLaGarde, reprendreSonPoste } from './garde';
import { laisserPartirLeHeros } from './partyFlow';
import { attendusParLaJustice } from './justiceDuTour';
import { capturer, ecrireLeDetenu, jouerLOpDeLaJustice, liberer, payerLAmende, remettreALaCompagnie } from './justiceFlow';
import { chefDeLaCompagnie, constater, leChef, type RefDeChef } from './viesDesChefs';
import { gouvernementEnPlace, villeDe } from './villes';
import { designeLeLieu } from './worldMap';
import { constaterDeces } from '../engine/fortune';
import { chefDeBande, receveursDuButin, sansRaison } from './lieutenants';
import { repartirLeButin } from './affairesDesMorts';
import { butinDesVaincus, livrerLeButin, verserLesBourses } from './effets/butin';
import { refusDOuvrirLeFlow, runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { dataLabel } from '../data/schemas/dataLabel';
import { ecrireLePorteur } from './monde/combatants';
import { t } from '../i18n';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** La règle des prisonniers, enjeu de leurs Tests et source de leurs Tests nommés. */
export const REGLE_DES_PRISONNIERS = { kind: 'regle', id: 'prisonniers-de-guerre' } as const satisfies EffectSource;

/** Les semaines au bout desquelles l'IA règle le sort d'un captif que nul ne rachète (`captivite-semaines`). PUR. */
export const semainesDeCaptivite = (s: Partial<CatalogueDeLaPartie>): number => regle('captivite-semaines', catalogueDu(s));

/** Écrit au journal du tour le sort `sort` de `hommes` prisonniers du captif `c`. */
export function direLeSort(get: Get, sort: SortDesPrisonniers, c: Pick<Captif, 'lieu' | 'gardien' | 'nom'>, hommes: number, montant?: number, voie?: Id<'activity'>): void {
  const s = get();
  if (!s.tourDeCampagne) return;
  s.ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'prisonniers', numero: s.tourDeCampagne.numero, sort, lieu: designeLeLieu(s.worldMap, c.lieu), hommes,
    ...(c.nom === undefined ? {} : { nom: c.nom }), ...(c.gardien === undefined ? {} : { par: designeLaCompagnie(s, c.gardien) }), ...(montant === undefined ? {} : { montant }), ...(voie === undefined ? {} : { voie }),
  } });
}

/** La première compagnie du camp `camp` à garder un homme debout qui fait des prisonniers ; `undefined` : ce camp n'en fait pas. PUR. */
export const preneurDuCamp = (s: EnJeu, camp: readonly IdDeCompagnie[]): Compagnie | undefined =>
  camp.map((id) => garanti(compagnieParId(s, id), id, 'compagnie du camp')).find((c) => connaitLesPrisonniers(s, c) && hommesDebout(s, c.id) > 0);

/** Le membre `h` que les pertes d'une bataille frappent est-il pris vivant plutôt que tué : le camp `adverse` fait des prisonniers, les siens s'y rendent, et il commande
 *  un poste ou tient un Statut d'Or. PUR. Valeur maison. LDB 18 l.46 */
export function epargneAuxPertes(s: EnJeu, h: Combatant, adverse: readonly IdDeCompagnie[]): boolean {
  const place = reserveDuHeros(s, h.id);
  const c = compagnieParId(s, place?.compagnie ?? s.compagnieDuGroupe);
  return c !== undefined && connaitLesPrisonniers(s, c) && preneurDuCamp(s, adverse) !== undefined
    && (place?.membre.chef !== undefined || posteDuHeros(s, h.id) !== undefined || actorStatus(h, catalogueDu(s)).tier === 'or');
}

/** Les vaincus pris à l'issue d'une rencontre : le premier du camp `vainqueurs` qui fait des prisonniers (`preneurDuCamp`), ou son lieu si c'est sa garde, prend chaque membre
 *  vivant du camp `vaincus` resté à terre, hors de ceux qui ont fui (`enfuis`), de ceux qu'attend la justice (`attendusParLaJustice`), de qui est sans raison (`sansRaison`), et d'une garde, qui se rend avec son lieu
 *  (`rendreLaGarde`). Les captifs que tenait le camp vaincu sont délivrés. */
export function capturerLesVaincus(get: Get, set: SetFn, vainqueurs: readonly IdDeCompagnie[], vaincus: readonly IdDeCompagnie[], enfuis: ReadonlySet<string>): void {
  delivrerLesCaptifsDe(get, set, vaincus);
  const preneur = preneurDuCamp(get(), vainqueurs);
  if (!preneur) return;
  const attendus = attendusParLaJustice(get());
  for (const id of vaincus) {
    const c = garanti(compagnieParId(get(), id), id, 'compagnie vaincue');
    if (c.garde || !connaitLesPrisonniers(get(), c)) continue;
    const debout = new Set(membresDebout(get(), id).map((h) => h.id));
    for (const h of effectifDeLaCompagnie(get(), id)) {
      if (h.dead || sansRaison(h, catalogueDu(get())) || debout.has(h.id) || auLoinEnEclaireur(get(), id, h.id) || enfuis.has(h.id) || attendus.has(h.id) || !capturer(get, set, h.id, preneur.garde ? undefined : preneur.id)) continue;
      direLeSort(get, 'pris', leCaptif(get(), h.id), 1);
    }
  }
}

/** La garde `id` du lieu `lieu` quitte la partie (`rendreLaGarde`), prisonnière si `captifs`, et sa garnison chassée se dit au journal : prise (fait `prisonniers`), ou
 *  repliée (fait `garnison-repliee`). MyEdO/game#7672 */
export function chasserLaGarnison(get: Get, set: SetFn, id: IdDeCompagnie, lieu: IdDeLieu, captifs: boolean): void {
  const chassee = rendreLaGarde(get, set, id, captifs);
  for (const lot of chassee?.pris ?? []) direLeSort(get, 'pris', { lieu, ...(lot.chef ? { nom: lot.chef.nom } : {}) }, nombreDHommes(lot.hommes));
  if (!chassee?.hommes) return;
  const s = get();
  s.ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'garnison-repliee', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), ...(groupeVoitLaGarde(s, lieu, chassee.refuge) ? { hommes: chassee.hommes } : {}),
    ...(chassee.refuge === undefined ? {} : { refuge: designeLeLieu(s.worldMap, chassee.refuge) }),
  } });
}

/** Le héros placé `id`, surpris au lieu `lieu`, y est pris par ses hommes, fait `prisonniers`. ADE II 28 l.19, l.46 */
export function prendreAuLieu(get: Get, set: SetFn, id: string, lieu: IdDeLieu): void {
  capturer(get, set, id, undefined, lieu);
  direLeSort(get, 'pris', leCaptif(get(), id), 1);
}

/** Le captif `id`, présent. */
export const leCaptif = (s: Jeu, id: string): Captif => garanti(captifsEnJeu(s).find((c) => c.id === id), id, 'captif de guerre');

/** `partis` hommes du captif `c` recouvrent la liberté, tous par défaut, fait `sort` au journal : en fiche, il rentre à sa compagnie (`liberer`) ; un chef de poste reprend
 *  le sien (`reprendreSonPoste`), et se souvient d'avoir été racheté, ou laissé une semaine (`constater`) ; des hommes rejoignent un lieu de leur faction (`rejoindreUnLieu`). */
export function rendreLaLiberte(get: Get, set: SetFn, c: Captif, sort: SortDesPrisonniers, partis = c.nombre, montant?: number): void {
  direLeSort(get, sort, c, partis, montant);
  if (c.detenu) liberer(get, set, c.detenu);
  else {
    const lot = c.lot!;
    const hommes = retirerDuLot(get, set, c, partis);
    if (!lot.chef || !reprendreSonPoste(get, set, lot.faction.id, lot.chef)) rejoindreUnLieu(get, set, lot.faction.id, c.lieu, hommes);
  }
  const ref = chefRendu(get(), c);
  if (!ref) return;
  if (sort === 'rachetes') constater(get, set, ref, 'rachete');
  else if (get().gameTime - c.depuis >= minutesParSemaine(catalogueDu(get()))) constater(get, set, ref, 'laisseCaptif');
}

/** Le chef que redevient le captif `c`, rendu aux siens : à la tête de son poste, ou de sa compagnie ; `undefined` : il n'en est pas un, ou plus. PUR. */
export function chefRendu(s: EnJeu, { id, detenu, lot }: Captif): RefDeChef | undefined {
  const c = detenu && compagnieParId(s, detenu.compagnie);
  if (c) return chefDeLaCompagnie(c)?.id === id ? { compagnie: c.id } : undefined;
  return lot?.chef && leChef(s, lot.chef)?.nom === lot.chef.nom ? { lieu: lot.chef.lieu, poste: lot.chef.poste } : undefined;
}

/** Retire `nombre` hommes du lot du captif `c` (`apresLesPertes`), sa rançon ramenée au reste, et les rend. */
export function retirerDuLot(get: Get, set: SetFn, c: Captif, nombre: number) {
  const { id, hommes } = c.lot!;
  const reste = apresLesPertes(hommes, nombre);
  ecrireLesPrisonniers(get, set, c.lieu, (lots) => (nombre >= c.nombre ? lots.filter((l) => l.id !== id) : lots.map((l) => {
    if (l.id !== id) return l;
    const { rancon, ...sans } = { ...l, hommes: reste };
    return rancon === undefined ? sans : { ...sans, rancon: prixDuCaptif(get(), { ...c, lot: sans }) };
  })));
  return manquantsEntre(hommes, reste);
}

/** Les captifs que gardent les compagnies `gardiens`, battues ou dissoutes, sont délivrés. */
export function delivrerLesCaptifsDe(get: Get, set: SetFn, gardiens: readonly IdDeCompagnie[]): void {
  for (const c of captifsEnJeu(get())) if (c.gardien !== undefined && gardiens.includes(c.gardien)) rendreLaLiberte(get, set, c, 'delivres');
}

/** Demande la rançon du captif `c` (`prixDuCaptif`), fait `rancon` au journal. */
export function demanderLaRancon(get: Get, set: SetFn, c: Captif): void {
  const prix = prixDuCaptif(get(), c);
  if (c.detenu) ecrireLeDetenu(set, c.id, (d) => ({ ...d, amende: prix }));
  else ecrireLesPrisonniers(get, set, c.lieu, (lots) => lots.map((l) => (l.id === c.id ? { ...l, rancon: prix } : l)));
  direLeSort(get, 'rancon', c, c.nombre, prix);
}

/** La compagnie `compagnie` paie la rançon du captif `c`, versée à qui le garde, et il rentre chez les siens, au départ du tour s'il est d'ailleurs (`captifDAilleurs`) ; faux : elle ne le peut pas. */
export function racheterLeCaptif(get: Get, set: SetFn, c: Captif, compagnie: IdDeCompagnie): boolean {
  if (c.rancon === undefined) return false;
  if (c.detenu) {
    payerLAmende(get, set, c.id);
    return !get().detenus.some((d) => d.heros.id === c.id);
  }
  const debits = payFromGroup(get, set, fromBrass(c.rancon), { motif: 'amende' }, { compagnie });
  if (!debits) return false;
  get().ecrireAuJournal(faitsDuMouvement(get(), debits, -1, { libelle: t('bourse.source.rancon') }));
  const rachat = { captif: c.id, sort: 'rachat', montant: c.rancon } as const;
  if (captifDAilleurs(get(), c)) laisserAuMonde(set, compagnie, rachat);
  else acheverLeRachat(get, set, compagnie, rachat);
  return true;
}

/** Achève le `rachat` que la compagnie `compagnie` a payé : la somme va à qui garde les captifs, libres ; ou lui revient s'ils ne sont plus en jeu. */
export function acheverLeRachat(get: Get, set: SetFn, compagnie: IdDeCompagnie, { captif, montant }: Extract<CaptifARegler, { sort: 'rachat' }>): void {
  const c = captifsEnJeu(get()).find((x) => x.id === captif);
  if (!c) {
    const tresorier = tresorierDeLaCompagnie(get(), compagnie);
    if (tresorier) get().ecrireAuJournal(encaisserLePaiement(get, set, {}, { id: tresorier.id, montant: fromBrass(montant) }, { libelle: t('bourse.source.rancon') }), compagnie);
    return;
  }
  toucherLaRancon(get, set, c, montant);
  rendreLaLiberte(get, set, c, 'rachetes', c.nombre, montant);
}

/** Verse ce que la compagnie `c`, qui sort de la partie, a payé pour des captifs (`Compagnie.captifsARegler`). */
export function verserLesRanconsDe(get: Get, set: SetFn, c: Compagnie): void {
  for (const affaire of c.captifsARegler ?? []) {
    if ('verse' in affaire) toucherLaRancon(get, set, affaire, affaire.verse);
    else if (affaire.sort === 'rachat') acheverLeRachat(get, set, c.id, affaire);
  }
}

/** Enrôle `nombre` hommes du captif `c` dans la compagnie `compagnie`, fait `enroles` au journal : en fiche, il en est membre ; un chef de poste y entre en fiche ; des
 *  hommes grossissent ses rangs. */
export function enrolerLeCaptif(get: Get, set: SetFn, c: Captif, compagnie: IdDeCompagnie, nombre: number): void {
  direLeSort(get, 'enroles', c, nombre);
  if (c.detenu) return remettreALaCompagnie(get, set, c.id, compagnie);
  const hommes = retirerDuLot(get, set, c, nombre);
  const { nom } = c;
  if (nom !== undefined && engagerEnFiche(get, set, compagnie, troupesDe(hommes)[0].id, { nom })) return;
  changerLaCompagnie(set, compagnie, (x) => ({ ...x, effectif: reunis(x.effectif ?? {}, hommes) }));
}

/** Le captif `c` est vendu à son prix (`prixDuCaptif`), que touche qui le garde, fait `vendus` au journal : le héros d'un joueur sert un maître jusqu'à ce qu'il ait
 *  rendu ce prix (op `emprisonner`), tout autre quitte la partie avec ses biens (`laisserPartirLeHeros`). Lustria 39 l.49 ; valeur maison MyEdO/game#8019 */
function vendreLeCaptif(get: Get, set: SetFn, c: Captif, aUnJoueur: boolean): void {
  const prix = prixDuCaptif(get(), c);
  direLeSort(get, 'vendus', c, c.nombre, prix);
  toucherLaRancon(get, set, c, prix);
  if (c.lot) retirerDuLot(get, set, c, c.nombre);
  else if (!aUnJoueur) laisserPartirLeHeros(get, set, c.id);
  else get().ecrireAuJournal(jouerLOpDeLaJustice(get, set, { op: 'emprisonner', geole: 'maitre', terme: { amende: { brass: prix } } }, c.id, { referent: () => undefined, heros: () => [c.id] }));
}

/** Le captif `c` est-il aux mains de l'IA : sa compagnie gardienne est la sienne, ou nulle compagnie d'un joueur ne commande le lieu. PUR. */
export const auxMainsDeLIA = (s: EnJeu, { lieu, gardien }: Captif): boolean => (gardien !== undefined ? compagnieParId(s, gardien)?.pilotage !== undefined
  : !s.compagnies.some((x) => !x.pilotage && !x.garde && commandeLeLieu(s, lieu, x)));

/** La faction qui garde le captif `c`. PUR. */
export const factionGardienne = (s: EnJeu, { lieu, gardien }: Captif) => (gardien !== undefined ? compagnieParId(s, gardien)?.faction : factionDuTenant(s, lieu));

/** La clôture des prisonniers d'un tour parti à la minute `debut` : chacun suit sa compagnie gardienne ; ceux dont les leurs ont repris le lieu sont délivrés ; un homme n'en garde
 *  que `captifsParGarde`, ceux de trop s'évadent ; ceux que leur garde ne nourrit pas (`nourrir`) s'évadent ; puis les leurs paient, et l'IA règle le sort des siens
 *  (`reglerLesSorts`). */
export function garderLesPrisonniers(get: Get, set: SetFn, debut: number): void {
  const { trajets } = get().tourDeCampagne!;
  for (const { id, detenu, gardien } of captifsEnJeu(get())) {
    const ou = gardien === undefined ? undefined : (compagnieParId(get(), gardien)?.position ?? trajets[gardien]?.depuis)?.lieu;
    if (detenu && ou !== undefined && ou !== detenu.lieu.lieu) ecrireLeDetenu(set, id, (d) => ({ ...d, lieu: { lieu: ou } }));
  }
  for (const c of captifsEnJeu(get())) if (chezLesSiens(get(), c)) rendreLaLiberte(get, set, c, 'delivres');
  const jours = dayIndex(get().gameTime) - dayIndex(debut);
  const gardes = new Map(captifsEnJeu(get()).map(({ lieu, gardien }) => [gardien ?? lieu, { lieu, gardien }] as const));
  const sousGarde = (cle: string) => captifsEnJeu(get()).filter((c) => (c.gardien ?? c.lieu) === cle);
  for (const [cle, garde] of gardes) {
    let places = gardiensDe(get(), garde) * captifsParGarde(get());
    for (const c of sousGarde(cle)) {
      const gardes = Math.min(places, c.nombre);
      places -= gardes;
      if (gardes < c.nombre) rendreLaLiberte(get, set, c, 'evades', c.nombre - gardes);
    }
    const restent = sousGarde(cle);
    if (!nourrir(get, set, garde, restent.reduce((n, c) => n + c.nombre, 0), jours)) for (const c of restent) rendreLaLiberte(get, set, c, 'affames');
  }
  reglerLesSorts(get, set);
}

/** Ce qui refuse à la compagnie `compagnie` de payer `montant` sous pour le captif `c` : ses bourses, celle du captif d'abord s'il est en fiche (`payeursDeLAmende`), n'y suffisent
 *  pas ; `null` : elle le peut. PUR. */
export const refusDePayer = (s: EnJeu, { detenu }: Pick<Captif, 'detenu'>, montant: number, compagnie: IdDeCompagnie): RaisonDuRefus | null =>
  refusDuMontant(s, fromBrass(montant), detenu ? payeursDeLAmende(s, { heros: detenu.heros, compagnie }) : { compagnie });

/** Qui peut payer `montant` sous pour le captif `c` : sa compagnie, ou d'un lot, une que l'IA mène dans sa faction ; à défaut, et hors d'un héros de joueur, la ville que tient
 *  sa faction et dont la caisse y suffit. Une compagnie de joueur en décide elle-même, et une de l'IA dont la partie d'une bande ne porte pas les
 *  membres (`partieDeLaBande`, MyEdO/game#7875), au monde. `undefined` : personne. PUR. */
export function payeurDe(s: EnJeu, c: Captif, montant: number): { compagnie: Compagnie } | Exclude<Bourse, { compagnie: unknown }> | undefined {
  const sienne = c.detenu && compagnieParId(s, c.detenu.compagnie);
  const compagnie = (sienne ? [sienne] : s.compagnies.filter((x) => x.pilotage && x.faction === c.faction)).find((x) => !x.pilotage || (partieDUneBande(s) && !x.reserve.length) || refusDePayer(s, c, montant, x.id) === null);
  if (compagnie) return { compagnie };
  for (const place of c.faction === undefined ? [] : s.worldMap?.places ?? []) {
    const tenant = tenantDe(s, { lieu: place.id });
    const g = tenant && 'faction' in tenant && tenant.faction.id === c.faction ? gouvernementEnPlace(s, place) : undefined;
    if (g && villeDe(s, place.id).caisse >= montant) return { ville: place.id };
  }
  return c.faction !== undefined && laRegie(s) && tresorDe(s, c.faction) >= montant ? { faction: c.faction } : undefined;
}

/** Ce qui refuse à la compagnie `compagnie` l'Activité `voie` : celui de son enchaînement sous son chef (`refusDOuvrirLeFlow`) ; `null` : elle se mène. PUR. MyEdO/game#5215 */
export const refusDeLaVoie = (s: Jeu & CatalogueDeLaPartie, compagnie: IdDeCompagnie | undefined, { flow }: Pick<VoieDeCaptivite, 'flow'>): RaisonDuRefus | null =>
  (flow && compagnie !== undefined ? refusDOuvrirLeFlow(s, flow, chefDeBande(s, compagnie)?.id) : null);

/** La fin de captivité que l'IA mène d'un captif que garde `c` et que nul ne rachète ; `undefined` : aucune. PUR. MyEdO/game#5215 */
export function voieDeLIA(s: EnJeu, c: Captif): VoieDeCaptivite | undefined {
  const fins = voiesDeCaptivite(s, factionGardienne(s, c));
  return fins?.renvoie ? undefined : fins?.voies[0];
}

/** Finit la captivité de `c` par l'Activité `voie`, fait `voie` au journal : en fiche, il est perdu pour les siens, ce qu'il portait à la compagnie `compagnie` qui le gardait ; un lot
 *  s'éteint ; puis l'enchaînement de l'Activité se joue sous le chef de cette compagnie, une fois par homme. MyEdO/game#5215 */
export function finirLaCaptivite(get: Get, set: SetFn, c: Captif, compagnie: IdDeCompagnie | undefined, voie: VoieDeCaptivite): void {
  direLeSort(get, 'voie', c, c.nombre, undefined, voie.id);
  if (c.detenu) {
    liberer(get, set, c.detenu);
    set(ecrireLePorteur(get(), [c.id], (h) => {
      const perdu = structuredClone(h);
      constaterDeces(perdu, { genre: 'captivite', source: { kind: 'activite', id: voie.id } }, null, [], catalogueDu(get()));
      return perdu;
    }));
    if (compagnie !== undefined) depouillerLeCaptif(get, set, c.id, compagnie);
  } else retirerDuLot(get, set, c, c.nombre);
  const chef = compagnie === undefined ? undefined : chefDeBande(get(), compagnie);
  if (!chef || !voie.flow) return;
  jouerFlowEntier(runFlow(get, set, { kind: 'sequence', etapes: Array.from({ length: c.nombre }, () => voie.flow!) }, dataLabel(voie.label), { heroId: chef.id }));
}

/** La Bourse et les possessions du captif perdu `id` à la compagnie `compagnie`. MyEdO/game#5215 */
function depouillerLeCaptif(get: Get, set: SetFn, id: string, compagnie: IdDeCompagnie): void {
  const captif = garanti(membreParId(get(), id), id, 'captif perdu'), bande = effectifDeLaCompagnie(get(), compagnie);
  verserLesBourses(get, set, [captif], compagnie);
  const depouilles = butinDesVaincus([captif], get().forgerUnId, catalogueDu(get()));
  livrerLeButin(get, set, depouilles, repartirLeButin(get(), depouilles, receveursDuButin(get(), bande.filter((h) => !h.dead), bande)));
}

/** Ce que l'IA fait des captifs, chacun à son tour : les compagnies qu'elle mène rachètent les leurs, à défaut une ville ou le trésor de leur faction (`payeurDe`) ; deux de ses
 *  gardiens qui se tiennent chacun un des leurs les échangent ; au bout de `semainesDeCaptivite`, elle enrôle si c'est la conduite de sa faction (`conduiteEnvers`) et
 *  qu'il n'est pas à un joueur, dans sa compagnie, à défaut parmi les hommes du lieu, mène la première fin de captivité de sa faction (`voieDeLIA`) si elle l'admet, vend (`vendreLeCaptif`), ou relâche ; et elle demande rançon des nouveaux, sauf à les vendre. */
function reglerLesSorts(get: Get, set: SetFn): void {
  const delai = semainesDeCaptivite(get()) * minutesParSemaine(catalogueDu(get()));
  for (const { id } of captifsEnJeu(get())) {
    const s = get();
    const c = captifsEnJeu(s).find((x) => x.id === id);
    if (!c) continue;
    const sienne = c.detenu && compagnieParId(s, c.detenu.heros.gages?.detacheDe ?? c.detenu.compagnie);
    const payeur = c.rancon === undefined ? undefined : payeurDe(s, c, c.rancon);
    if (payeur && !('compagnie' in payeur) && puiser(get, set, payeur, c.rancon!, t('bourse.source.rancon'))) {
      toucherLaRancon(get, set, c, c.rancon!);
      rendreLaLiberte(get, set, c, 'rachetes', c.nombre, c.rancon);
      continue;
    }
    if (payeur && 'compagnie' in payeur && payeur.compagnie.pilotage && racheterLeCaptif(get, set, c, payeur.compagnie.id)) continue;
    if (!auxMainsDeLIA(s, c)) continue;
    const faction = factionGardienne(s, c);
    const conduite = conduiteEnvers(s, faction);
    const enEchange = faction === undefined || c.faction === undefined ? undefined
      : captifsEnJeu(s).find((x) => x.faction === faction && factionGardienne(s, x) === c.faction && auxMainsDeLIA(s, x));
    if (enEchange) for (const x of [c, enEchange]) rendreLaLiberte(get, set, x, 'echanges');
    else if (s.gameTime - c.depuis >= delai) {
      const aUnJoueur = sienne !== undefined && estDUnJoueur(sienne);
      const recrute = conduite === 'enrolement' && !aUnJoueur;
      const voie = voieDeLIA(s, c);
      const compagnie = c.gardien ?? s.compagnies.find((x) => x.pilotage && x.faction === faction && x.position?.lieu === c.lieu)?.id;
      if (conduite === 'vente') vendreLeCaptif(get, set, c, aUnJoueur);
      else if (recrute && compagnie !== undefined) enrolerLeCaptif(get, set, c, compagnie, c.nombre);
      else if (recrute && c.lot) {
        direLeSort(get, 'enroles', c, c.nombre);
        rejoindreUnLieu(get, set, faction, c.lieu, retirerDuLot(get, set, c, c.nombre));
      } else if (voie && refusDeLaVoie(s, compagnie, voie) === null) finirLaCaptivite(get, set, c, compagnie, voie);
      else rendreLaLiberte(get, set, c, 'relaches');
    } else if (c.rancon === undefined && conduite !== undefined && conduite !== 'vente') demanderLaRancon(get, set, c);
  }
}
