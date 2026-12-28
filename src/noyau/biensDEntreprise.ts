/**
 * LES BIENS D'UNE ENTREPRISE (MyEdO/game#5481, `docs/plans/2026-12-24-regles-des-entreprises.md`) : les bêtes, véhicules et
 * objets que ses aménagements livrent, que ses Événements volent, abîment ou améliorent, et qui partent avec elle. Une
 * pièce est une Possession ou un objet de sac marqué de son établissement (`BienDEntreprise`). ADE3 06 l.40-42 ;
 * ADE3 09 l.19, l.27, l.91, l.131
 */
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { BienDeMarque } from '../data/schemas/grammaire/etablissement';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { catalogEntryOf } from '../engine/articles';
import { catalogueDu } from '../engine/catalogueDu';
import { apportsActifs, marqueDeLaSorte, marquesActives, type MarquePosee } from '../engine/croissances';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { etablissementDe } from '../engine/factions';
import { avecObjet } from '../engine/items/reception';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromGive } from '../engine/items/don';
import { prisesEntieres, retirerLesUnites } from '../engine/items/inventaire';
import { entreeDeDonnee, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { toBrass } from '../engine/money';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idDuCatalogue, possessionLabel, type BienDEntreprise, type Possession } from '../engine/possession';
import { possessionNeuve } from '../engine/possessionGrants';
import type { ItemInstance, QualityInstance } from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import type { Jeu } from './etat';
import { herosPlaces, membreParId } from './compagnies';
import { disciplinesLibres } from './dressageDInterlude';
import {
  apportsEffectifs, avecLEntreprise, coutDeReference, ecrireLesEntreprises, entrepriseAvecReleve, entrepriseDe, sourcesDeLEntreprise,
  type EtatDesEntreprises,
} from './entreprises';
import type { Get, Set } from './flowTypes';
import { ecrireLesMarques, eloignerUnHomme } from './marques';
import { ecrireActeur } from './monde/combatants';
import { ajouterLaPossession, apprendreLeTrait, desapprendreLeTrait, detruireLaPossession } from './possessionsFlow';

type EtatDesBiens = Pick<Jeu, 'possessions' | 'party' | 'compagnies' | 'detenus'>;

/** Le modèle de catalogue d'un bien. */
export type ModeleDeBien = BienDeMarque['modele'];

/** Une pièce : une possession, ou l'objet `it` du sac du héros `porteur`. */
type Piece = { possession: Possession } | { it: ItemInstance; porteur: string };

/** Les pièces qui sont un bien de l'établissement `cle` (`cleDuNoeud`), et dont le bien satisfait `garde`. PUR. */
function piecesDe(s: EtatDesBiens, cle: string, garde: (b: BienDEntreprise) => boolean = () => true): Piece[] {
  const siens = (b: BienDEntreprise | undefined) => b?.etablissement === cle && garde(b);
  return [
    ...s.possessions.filter((p) => !p.destroyed && siens(p.bien)).map((possession) => ({ possession })),
    ...herosPlaces(s).flatMap((h) => (h.items ?? []).filter((it) => siens(it.bien)).map((it) => ({ it, porteur: h.id }))),
  ];
}

/** Le modèle de la pièce `x` ; `undefined` pour une créature de scène ou un objet sans fiche. */
function modeleDe(x: Piece): ModeleDeBien | undefined {
  const [type, id] = 'it' in x ? ['trapping' as const, x.it.trappingId] : [x.possession.nature === 'bete' ? 'creature' as const : 'vehicle' as const, idDuCatalogue(x.possession)];
  return id === undefined ? undefined : { type, id } as ModeleDeBien;
}

/** Le prix du modèle `m`, en sous de cuivre ; 0 sans prix. PUR. */
function prixDuModele(m: ModeleDeBien, cat: Catalogue): number {
  const prix = (m.type === 'vehicle' ? entreeDe('vehicles', m.id, cat)?.purchase?.price : undefined) ?? catalogEntryOf(m.id, cat)?.price;
  return prix ? toBrass({ gold: prix.gold ?? 0, silver: prix.silver ?? 0, brass: prix.brass ?? 0 }) : 0;
}

/** Le nom du modèle `m`. */
export function nomDuModele(m: ModeleDeBien, cat: Catalogue): PlayerText {
  const fiche = { creature: entreeDe('creatures', m.id, cat), vehicle: entreeDe('vehicles', m.id, cat), trapping: entreeDe('trappings', m.id, cat) }[m.type];
  return dataLabel(garanti(fiche, m.id, 'modèle du bien').label);
}

/** Livre au héros `heroId` les pièces neuves `bien` de l'établissement `ref`, au `niveau` qui les emporte avec lui : une bête
 *  ou un véhicule laissé à l'établissement, un objet dans son sac. Rend les entrées du journal qui le disent. ADE3 06 l.42 */
export function livrerLeBien(get: Get, set: Set, ref: RefDeLieu, bien: BienDeMarque, heroId: string, niveau?: number): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const { type, id: modele } = bien.modele;
  const marque: BienDEntreprise = { etablissement: cleDuNoeud(ref), ...(niveau === undefined ? {} : { niveau }) };
  const qualities = bien.quality ? [bien.quality.id] : [];
  return Array.from({ length: bien.count ?? 1 }, () => {
    const hero = garanti(membreParId(get(), heroId), heroId, 'héros qui reçoit le bien');
    const naitre = (trappingId: string) => itemFromGive({ trappingId, qualities }, get().forgerUnId, undefined, undefined, contexteDeNaissanceDObjet(hero, cat), cat);
    if (type === 'trapping') {
      const it: ItemInstance = { ...naitre(modele), bien: marque };
      set((s) => ecrireActeur(s, heroId, (h) => avecObjet(h, it, cat)));
      return entreeDeFait(hero, faitDePossession(hero, objetPossede(it, cat), 1));
    }
    const neuve = possessionNeuve({ id: modele, type }, {
      ownerId: heroId, location: { kind: 'au-lieu', ref }, items: (bien.porte ?? []).map((x) => ({ ...naitre(x), equipped: true })), bien: marque,
    }, get().gameTime, cat);
    const uid = ajouterLaPossession(get, set, qualities.length && (neuve.nature === 'vehicule' || neuve.nature === 'navire') ? { ...neuve, qualities: qualities.map((id) => ({ id })) } : neuve);
    for (const id of bien.dresse ?? []) apprendreLeTrait(get, set, uid, id);
    return entreeDeFait(hero, faitDePossession(hero, { possession: { id: uid, nom: nomDuModele(bien.modele, cat) } }, 1));
  });
}

/** Retire la pièce `x`, perdue sous `source` ; rend les entrées du journal qui le disent. */
function perdreLaPiece(get: Get, set: Set, x: Piece, source: SourceDuFait): EntreeDuJournal[] {
  if ('possession' in x) return detruireLaPossession(get, set, x.possession.uid, source);
  const cat = catalogueDu(get());
  const porteur = structuredClone(garanti(membreParId(get(), x.porteur), x.porteur, 'porteur du bien'));
  const lignes: EntreeDuJournal[] = [];
  retirerLesUnites(porteur, prisesEntieres(porteur, [x.it]), lignes, source, cat);
  set((s) => ecrireActeur(s, x.porteur, () => porteur));
  return lignes;
}

/** Retire les pièces de l'établissement `cle` dont le bien satisfait `garde`, sous le nom `libelle` de son Entreprise ; rend
 *  les entrées du journal qui le disent. ADE3 06 l.42 ; ADE3 09 l.11, l.79 */
export const retirerLesBiens = (get: Get, set: Set, cle: string, libelle: PlayerText, garde?: (b: BienDEntreprise) => boolean): EntreeDuJournal[] =>
  piecesDe(get(), cle, garde).flatMap((x) => perdreLaPiece(get, set, x, { libelle }));

/** Remet les biens d'Entreprise de chacun des héros `partants` à un autre de ses investisseurs du groupe qui reste ; sans autre,
 *  ils partent avec lui. ADE3 06 l.42 */
export function remettreLesBiens(get: Get, set: Set, partants: readonly string[]): void {
  for (const heroId of partants) remettreLesSiens(get, set, heroId, partants);
}

function remettreLesSiens(get: Get, set: Set, heroId: string, partants: readonly string[]): void {
  const s = get();
  const partant = membreParId(s, heroId);
  const heritierDe = (b: BienDEntreprise | undefined) => {
    const investi = b && s.entreprises[b.etablissement]?.investi;
    return investi && s.party.find((h) => !partants.includes(h.id) && !h.dead && investi[h.id] !== undefined)?.id;
  };
  const cat = catalogueDu(s);
  for (const it of partant?.items ?? []) {
    const heritier = heritierDe(it.bien);
    if (!heritier) continue;
    set((x) => ecrireActeur(x, heroId, (h) => ({ ...h, items: (h.items ?? []).filter((i) => i.uid !== it.uid) })));
    set((x) => ecrireActeur(x, heritier, (h) => avecObjet(h, { ...it, equipped: false }, cat)));
  }
  set({ possessions: get().possessions.map((p) => {
    const heritier = p.ownerId === heroId ? heritierDe(p.bien) : undefined;
    return heritier ? { ...p, ownerId: heritier } : p;
  }) });
}

/** Les Qualités de la pièce `x` : celles que ses Événements ou sa livraison lui ont données, hors de sa fiche. */
function qualitesAcquises(x: Piece, cat: Catalogue): QualityInstance[] {
  if ('possession' in x) return ('qualities' in x.possession ? x.possession.qualities : undefined) ?? [];
  const natives = entreeDe('trappings', x.it.trappingId, cat)?.qualities ?? [];
  return x.it.qualities.filter((q) => !natives.some((n) => n.id === q.id));
}

/** Écrit les Qualités de la pièce `x` par `f`. */
function ecrireLesQualites(set: Set, x: Piece, f: (qs: QualityInstance[]) => QualityInstance[]): void {
  if ('it' in x) return void set((s) => ecrireActeur(s, x.porteur, (h) => ({ ...h, items: (h.items ?? []).map((i) => (i.uid === x.it.uid ? { ...i, qualities: f(i.qualities) } : i)) })));
  set((s) => ({ possessions: s.possessions.map((p) => {
    if (p.uid !== x.possession.uid || (p.nature !== 'vehicule' && p.nature !== 'navire')) return p;
    const { qualities, ...sans } = p;
    const ecrites = f(qualities ?? []);
    return (ecrites.length ? { ...sans, qualities: ecrites } : sans) as Possession;
  }) }));
}

const estUnDefaut = (q: QualityInstance, cat: Catalogue): boolean => entreeDe('qualities', q.id, cat)?.polarite === 'defaut';

/** Le nom de la pièce `x`. */
const nomDeLaPiece = (x: Piece, cat: Catalogue): PlayerText => ('it' in x ? dataLabel(x.it.label) : dataLabel(possessionLabel(x.possession, cat)));

/** L'entrée du journal de la pièce ou des gens `bien` de l'établissement `ref`, que leur état `par` a changés. */
const entreeDuBien = (get: Get, ref: RefDeLieu, fait: 'degrade' | 'ameliore' | 'gueri', bien: PlayerText, par?: PlayerText): EntreeDuJournal[] =>
  [entreeDeDonnee({ category: 'lieuxServices', id: garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement de l’Entreprise').kind.id }, { nature: 'bienDEntreprise', fait, bien, ...(par ? { par } : {}) })];

type BienDeLEntreprise = Extract<GameOp, { op: 'bienDeLEntreprise' }>;

/** Ce qu'abîme ou améliore un Événement : une pièce, ou un des gens d'un poste. ADE3 09 l.27, l.91 */
type Atteint = { piece: Piece } | { gens: MarquePosee };

/** Le tirage, au dé posé `des`, d'un élément de `parmi` sous la clé `role` ; `undefined` : aucun ; ou la demande de ce dé. */
function tirer<T>(parmi: readonly T[], role: string, des: ReadonlyMap<string, number> | undefined): { tire: T | undefined } | { demande: DemandeDe } {
  const cle = cleDeDe(0, role);
  const jet = parmi.length <= 1 ? 1 : des?.get(cle);
  return jet === undefined ? { demande: { cle, spec: { n: 1, sides: parmi.length }, libelle: t('op.bienDeLEntreprise.de') } } : { tire: parmi[jet - 1] };
}

/** Le bien le plus cher parmi les objets et les bêtes de l'établissement `ref`, volé ; aucun sous garde (`sousGarde`).
 *  ADE3 09 l.19 ; ADE3 10 l.25 ; ADE3 16 l.25 ; MyEdO/game#5481 (maison) */
function voler(get: Get, set: Set, ref: RefDeLieu, source: SourceDuFait): EntreeDuJournal[] {
  if (apportsEffectifs(get(), ref).some(({ apporte }) => apporte.sousGarde)) return [];
  const cat = catalogueDu(get());
  const prix = (x: Piece) => { const m = modeleDe(x); return m ? prixDuModele(m, cat) : 0; };
  const portables = piecesDe(get(), cleDuNoeud(ref)).filter((x) => 'it' in x || x.possession.nature === 'bete');
  const volee = portables.reduce<Piece | undefined>((max, x) => (max === undefined || prix(x) > prix(max) ? x : max), undefined);
  return volee ? perdreLaPiece(get, set, volee, source) : [];
}

/** Ce que peut atteindre un Événement de l'établissement `ref` : chacune de ses pièces, et chacun des gens de ses postes, les
 *  absents exceptés s'il `degrade`. */
function atteignables(get: Get, ref: RefDeLieu, degrade: boolean): Atteint[] {
  const cat = catalogueDu(get());
  const service = etablissementDe(get().worldMap, ref);
  const gens = (service ? (degrade ? marquesActives(service) : service.marques ?? []) : []).filter((m) => marqueDeLaSorte(service!.kind.id, m.id, cat)?.poste);
  return [...piecesDe(get(), cleDuNoeud(ref)).map((piece) => ({ piece })), ...gens.flatMap((m) => Array.from({ length: m.compte ?? 1 }, () => ({ gens: m })))];
}

/** Le dernier Dressage appris de la bête `p`, ou, sans aucun, sa santé jusqu'à l'intermède suivant ; déjà malade, elle est
 *  perdue. ADE3 09 l.27 */
function degraderLaBete(get: Get, set: Set, ref: RefDeLieu, p: Extract<Possession, { nature: 'bete' }>, rangee: string, source: SourceDuFait): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const appris = (p.learnedTraits ?? []).filter((id) => entreeDe('traits', id, cat)?.disciplineDeDressage).slice(-1)[0];
  const nom = nomDeLaPiece({ possession: p }, cat);
  if (appris !== undefined) {
    desapprendreLeTrait(get, set, p.uid, appris);
    return entreeDuBien(get, ref, 'degrade', nom, dataLabel(garanti(entreeDe('traits', appris, cat), appris, 'Dressage perdu').label));
  }
  if (p.convalescente) return perdreLaPiece(get, set, { possession: p }, source);
  set((s) => ({ possessions: s.possessions.map((x) => (x.uid === p.uid ? { ...p, convalescente: rangee } : x)) }));
  return entreeDuBien(get, ref, 'degrade', nom);
}

/** Abîme `x` de la première des Qualités `qualites` : une pièce qui la porte déjà est perdue, une bête perd un Dressage
 *  (`degraderLaBete`), un des gens s'absente (`eloignerUnHomme`). ADE3 09 l.27 ; MyEdO/game#5481 (maison) */
function degrader(get: Get, set: Set, ref: RefDeLieu, x: Atteint, [qualite]: readonly string[], rangee: string, source: SourceDuFait): EntreeDuJournal[] {
  if ('gens' in x) return eloignerUnHomme(get, set, ref, x.gens);
  const cat = catalogueDu(get());
  const { piece } = x;
  if ('possession' in piece && piece.possession.nature === 'bete') return degraderLaBete(get, set, ref, piece.possession, rangee, source);
  if (qualitesAcquises(piece, cat).some((q) => q.id === qualite)) return perdreLaPiece(get, set, piece, source);
  ecrireLesQualites(set, piece, (qs) => [...qs, { id: qualite }]);
  return entreeDuBien(get, ref, 'degrade', nomDeLaPiece(piece, cat), dataLabel(garanti(entreeDe('qualities', qualite, cat), qualite, 'Qualité').label));
}

/** Améliore `x` : un Défaut acquis, une convalescence ou une absence se lève ; sinon la première des Qualités `qualites` qu'il
 *  n'a pas, un Dressage tiré au dé, ou la Compétence tirée au dé d'une Source que n'assiste pas un des gens. ADE3 09 l.91 ;
 *  MyEdO/game#5481 (maison) */
function ameliorer(get: Get, set: Set, ref: RefDeLieu, x: Atteint, qualites: readonly string[], des: ReadonlyMap<string, number> | undefined): EntreeDuJournal[] | DemandeDe {
  const cat = catalogueDu(get());
  if ('gens' in x) return instruireUnHomme(get, set, ref, x.gens, des);
  const { piece } = x;
  const nom = nomDeLaPiece(piece, cat);
  if ('possession' in piece && piece.possession.nature === 'bete') {
    const { convalescente, ...saine } = piece.possession;
    if (convalescente) {
      set((s) => ({ possessions: s.possessions.map((p) => (p.uid === saine.uid ? saine : p)) }));
      return entreeDuBien(get, ref, 'gueri', nom);
    }
    const r = tirer(disciplinesLibres(piece.possession, cat).filter((d) => d.bonusDeCaracteristiqueAppris === undefined), 'dressage', des);
    if ('demande' in r) return r.demande;
    if (!r.tire) return [];
    apprendreLeTrait(get, set, piece.possession.uid, r.tire.id);
    return entreeDuBien(get, ref, 'ameliore', nom, dataLabel(r.tire.label));
  }
  const acquises = qualitesAcquises(piece, cat);
  const defaut = acquises.find((q) => estUnDefaut(q, cat));
  if (defaut) {
    ecrireLesQualites(set, piece, (qs) => qs.filter((q) => q.id !== defaut.id));
    return entreeDuBien(get, ref, 'gueri', nom);
  }
  const neuve = qualites.find((q) => !acquises.some((a) => a.id === q));
  if (!neuve) return [];
  ecrireLesQualites(set, piece, (qs) => [...qs, { id: neuve }]);
  return entreeDuBien(get, ref, 'ameliore', nom, dataLabel(garanti(entreeDe('qualities', neuve, cat), neuve, 'Qualité').label));
}

/** Un des gens `m` de l'établissement `ref` revient, s'il est absent ; sinon il apprend une Compétence de gain, tirée au dé,
 *  d'une Source que ses gens n'assistent pas. ADE3 09 l.91 ; MyEdO/game#5481 (maison) */
function instruireUnHomme(get: Get, set: Set, ref: RefDeLieu, m: MarquePosee, des: ReadonlyMap<string, number> | undefined): EntreeDuJournal[] | DemandeDe {
  const cat = catalogueDu(get());
  const service = garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement de l’Entreprise');
  const changer = (un: MarquePosee) => ecrireLesMarques(get, set, ref, (marques) => {
    const i = marques.indexOf(m);
    const { compte = 1, ...sans } = marques[i];
    return marques.flatMap((x, k) => (k === i ? [...(compte > 1 ? [{ ...sans, compte: compte - 1 }] : []), un] : [x]));
  });
  const nom = dataLabel(garanti(marqueDeLaSorte(service.kind.id, m.id, cat), m.id, 'poste de la sorte').label);
  const { attente, compte: _, ...present } = m;
  if (attente) {
    changer(present);
    return entreeDuBien(get, ref, 'gueri', nom);
  }
  const assistees = apportsActifs(entreeDe('lieuxServices', service.kind.id, cat)?.niveaux, service.niveau, service, cat).flatMap(({ apporte }) => (apporte.assistance?.poste === m.id ? apporte.assistance.tests ?? [] : []).flatMap((x) => x.skill?.id ?? []));
  const libres = sourcesDeLEntreprise(get(), ref).flatMap((x) => x.tests.flatMap((test) => (test.skill && !assistees.includes(test.skill.id) ? [test.skill] : [])));
  const r = tirer(m.competence ? [] : [...new Map(libres.map((x) => [JSON.stringify(x), x])).values()], 'competence', des);
  if ('demande' in r) return r.demande;
  if (!r.tire) return [];
  const competence = structuredClone(r.tire); // #2097
  changer({ ...present, competence });
  return entreeDuBien(get, ref, 'ameliore', nom, dataLabel(garanti(entreeDe('skills', competence.id, cat), competence.id, 'Compétence apprise').label));
}

/** Les modèles que peut acquérir l'Entreprise de l'établissement `ref` : ceux de ses pièces, et ceux que sa sorte livre
 *  (`MarqueDeSorte.biens`) à un prix au plus de son coût de référence. PUR. ADE3 09 l.131 ; MyEdO/game#5481 (maison) */
export function modelesAAcquerir(s: EtatDesEntreprises & EtatDesBiens, ref: RefDeLieu): ModeleDeBien[] {
  const cat = catalogueDu(s);
  const sorte = entreeDe('lieuxServices', etablissementDe(s.worldMap, ref)?.kind.id, cat);
  const cout = coutDeReference(s, ref);
  const parId = new Map<string, ModeleDeBien>();
  for (const x of [
    ...piecesDe(s, cleDuNoeud(ref)).flatMap((p) => modeleDe(p) ?? []),
    ...(sorte?.marques ?? []).flatMap((m) => (m.biens ?? []).map((b) => b.modele)).filter((b) => { const prix = prixDuModele(b, cat); return prix > 0 && prix <= cout; }),
  ]) parId.set(x.id, { id: x.id, type: x.type });
  return [...parId.values()];
}

/** Joue le geste `o.geste` de la rangée `rangee`, dite `source`, sur un bien de l'Entreprise de l'établissement `ref`, au sort
 *  parmi ses pièces et ses gens, le plus cher pour un vol ; ou rend la demande du premier dé manquant de `des`. ADE3 09 l.19,
 *  l.27, l.91 */
export function jouerSurUnBien(get: Get, set: Set, ref: RefDeLieu, o: Pick<BienDeLEntreprise, 'geste' | 'qualities'>, rangee: string, source: SourceDuFait, des: ReadonlyMap<string, number> | undefined): EntreeDuJournal[] | DemandeDe {
  if (o.geste === 'voler') return voler(get, set, ref, source);
  const r = tirer(atteignables(get, ref, o.geste === 'degrader'), 'bien', des);
  if ('demande' in r) return r.demande;
  if (!r.tire) return [];
  const qualites = garanti(o.qualities, o.geste, 'Qualités du geste');
  return o.geste === 'degrader' ? degrader(get, set, ref, r.tire, qualites, rangee, source) : ameliorer(get, set, ref, r.tire, qualites, des);
}

/** Compte, à la clôture de l'interlude, les biens de chaque Entreprise (`InventaireDEntreprise.pieces`). ADE3 06 l.42 */
export function compterLesBiens(get: Get, set: Set): void {
  const { entreprises } = get();
  ecrireLesEntreprises(get, set, () => Object.fromEntries(Object.entries(entreprises).map(([cle, { inventaire, ...e }]) => {
    const pieces = piecesDe(get(), cle).length;
    const perdus = inventaire?.perdus ?? 0;
    return [cle, pieces || perdus ? { ...e, inventaire: { pieces, perdus } } : e];
  })));
}

/** Compte, à l'ouverture de l'interlude, les biens que l'Entreprise de l'établissement `ref` a perdus en aventure ; au seuil
 *  de la règle `pertes-d-entreprise`, le Statut de ses Sources baisse d'un rang et le compte repart. ADE3 06 l.42 ;
 *  MyEdO/game#5481 (maison) */
export function compterLesPertes(get: Get, set: Set, ref: RefDeLieu): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const seuil = regle('pertes-d-entreprise', cat);
  const e = entrepriseDe(get(), ref);
  if (!e?.inventaire || !seuil) return [];
  const pieces = piecesDe(get(), cleDuNoeud(ref)).length;
  const perdus = e.inventaire.perdus + Math.max(0, e.inventaire.pieces - pieces);
  const baisse = perdus >= seuil;
  ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (x) => ({ ...(baisse ? entrepriseAvecReleve(x, { standing: -1, jusqua: 'durable' }) : x), inventaire: { pieces, perdus: baisse ? 0 : perdus } })));
  return baisse ? [entreeDeDonnee({ category: 'lieuxServices', id: garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement de l’Entreprise').kind.id }, { nature: 'biensPerdus', n: perdus })] : [];
}

/** Répare, à chaque interlude, ce que les Événements ont abîmé des biens de l'Entreprise de l'établissement `ref` que son
 *  niveau entretient (`entretien`). ADE3 10 l.25 */
export function entretenirLesBiens(get: Get, set: Set, ref: RefDeLieu): EntreeDuJournal[] {
  if (!apportsEffectifs(get(), ref).some(({ apporte }) => apporte.entretien)) return [];
  const cat = catalogueDu(get());
  return piecesDe(get(), cleDuNoeud(ref)).flatMap((x) => {
    if (!qualitesAcquises(x, cat).some((q) => estUnDefaut(q, cat))) return [];
    ecrireLesQualites(set, x, (qs) => qs.filter((q) => !estUnDefaut(q, cat)));
    return entreeDuBien(get, ref, 'gueri', nomDeLaPiece(x, cat));
  });
}
