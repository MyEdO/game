/** Le dé qui menace un PA d'une pièce d'armure dont le modèle le tire, son mécanisme bloqué, et ce qui le libère. ADE3 27 l.21-28 */
import { refusDAcces } from '../engine/flowCore';
import { catalogueDu } from '../engine/catalogueDu';
import { armureUtilisableA, pieceEtendue } from '../engine/pieceDArmure';
import { avantagesDuModele, deblocageDuModele, refusDuMecanisme } from '../engine/items/mecanisme';
import { briserLaPiece, userLaPieceA } from '../engine/items/usure';
import { itemLabel } from '../engine/items/don';
import { objetTenu } from '../engine/items/gabarit';
import { entreeDeFait, faitDObjet, type Applique, type FaitDObjet } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { refusPersonneNePeutTenter } from '../engine/skills';
import type { Combatant, ItemInstance } from '../engine/types';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { hitLocationSchema, issueDUsureSchema } from '../data/schemas/grammaire/valeurs/armure';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { conditionCtxDe } from './bourseFlow';
import { pushStep } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { cloreLaReprise } from './combat/finDeCombat';
import { recompterLeCoupDevie, solderLeCoup } from './combat/critiquesDuCoup';
import { reprendreLeCritiqueSuspendu, suspendreLeCritique, type CoupDevie } from './combat/critique';
import { cloturer } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { revealPurpose } from './effets/journal';
import { diviseurDeReparation } from '../engine/repair';
import { touchActors } from './combatOrParty';
import type { IdDObjet } from './designations';
import type { CritiqueSuspendu } from './etatDeBataille';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { ecrireLesPorteurs } from './monde/carrier';
import { porteurParId } from './monde/combatants';
import { tablesTirees } from './progressionDuHeros';
import { refuserGeste } from './refusVisible';
import { objetATravailler, objetPorte } from './reparationFlow';
import { candidatsDuTest } from './jetDeGroupe';
import { openPartyTest } from './rollSeam';
import { tableStep } from './etapesATable';
import type { CascadeStep } from './pendings/cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { refusDInventaire } from './verrousDeFiche';
import { entrepris } from './gardesDuTest';
import type { GestesDe } from './classesDesActions';

type EtatDuMecanisme = Jeu & Partial<CatalogueDeLaPartie>;

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['usureDArmure', 'deblocageDuMecanisme'] as const;

/** Le dé de la pièce de `cible` que `fait` menace, dans la séquence en vol ou la sienne ; `coup` : celui qui la menace.
 *  ADE3 27 l.21 */
export function ouvrirLUsure(get: Get, set: Set, cible: Combatant, fait: FaitDObjet, coup?: Partial<CoupDevie> & Pick<CoupDevie, 'avantLeCoup'>): void {
  if (fait.issue !== 'menacee') return;
  const cat = get().catalogue;
  const { objet, lieu } = fait;
  const it = garanti(cible.items?.find((i) => i.uid === objet.uid), objet.uid, 'pièce menacée');
  const { table } = garanti(avantagesDuModele(it, cat)?.usure, objet.uid, 'usure du modèle');
  let etapeId = '';
  pushStep(set, (index) => tableStep({
    id: (etapeId = `usureDArmure-${objet.uid}-${index}`), kind: 'usureDArmure', label: t('usure.titre', { objet: itemLabel(it, cat) }), icon: 'navigation/des',
    actorId: cible.id, table: { tableId: table.id }, stake: stakeRef('flux', 'usure-d-armure', undefined, cat), meta: { itemUid: objet.uid, localisation: lieu },
  }), revealPurpose('sequence', false));
  if (coup) suspendreLeCritique(set, etapeId, cible.id, coup.avantLeCoup, coup.ctx);
}

/** Pourquoi le mécanisme de la pièce `uid` ne se répare pas maintenant : l'objet hors de portée du travail
 *  (`objetATravailler`), un mécanisme qui n'est pas bloqué, personne qui en ait le Métier, puis ses outils ; `null` : il se
 *  répare. Verdict UNIQUE du verbe et de son offre. ADE3 27 l.28 ; PUR. */
export function refusDeReparerLeMecanisme(s: EtatDuMecanisme, uid: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const porte = objetATravailler(s, uid);
  if ('refus' in porte) return porte.refus;
  if (!refusDuMecanisme(porte.item, cat)) return mecanismeLibre(porte.item, cat);
  const { metier, difficulty: difficulte, minutes: _minutes, ...acces } = deblocageDe(porte.item, cat);
  if (!candidatsDuTest({ membres: s.party }, { skill: metier }, { difficulty: difficulte, contexte: 'reparation' }, cat)) return refusPersonneNePeutTenter({ skill: metier });
  return refusDAcces(acces, conditionCtxDe(s));
}

/** Pourquoi le mécanisme de la pièce `uid` ne se force pas : l'inventaire fermé, personne qui la porte, un mécanisme qui
 *  n'est pas bloqué ; `null` : il se force. Verdict UNIQUE du verbe et de son offre. ADE3 27 l.28 ; PUR. */
export function refusDeForcerLeMecanisme(s: EtatDuMecanisme, uid: string): RaisonDuRefus | null {
  const verrou = refusDInventaire(s);
  if (verrou) return verrou;
  const item = objetPorte(s, uid)?.item;
  if (!item) return { motif: 'objetSansPorteur' };
  return refusDuMecanisme(item, catalogueDu(s)) ? null : mecanismeLibre(item, catalogueDu(s));
}

const mecanismeLibre = (item: ItemInstance, cat: Catalogue): RaisonDuRefus => ({ motif: 'mecanismeLibre', objet: dataLabel(itemLabel(item, cat)) });

const deblocageDe = (item: ItemInstance, cat: Catalogue) => garanti(deblocageDuModele(item, cat), item.uid, 'déblocage du modèle');

/** Écrit la pièce `uid` chez son porteur `porteurId` par `ecrire`, dont le rendu est rendu. */
function ecrireLaPiece<T>(get: Get, set: Set, porteurId: string, uid: string, ecrire: (it: ItemInstance) => T): T {
  const s = get();
  let rendu: T;
  set(ecrireLesPorteurs(s, { [porteurId]: (items) => {
    rendu = ecrire(garanti(items.find((i) => i.uid === uid), uid, 'pièce écrite'));
    return items;
  } }, s.catalogue));
  return rendu!;
}

/** Les actions que `creerActionsDuMecanisme` joue. */
export interface ActionsDuMecanisme {
  /** Un héros du groupe répare en une heure le mécanisme bloqué de la pièce `uid`, d'un Test de Métier. ADE3 27 l.28 */
  reparerLeMecanisme: (uid: IdDObjet) => void;
  /** La pièce `uid`, forcée, se brise et libère qui la porte. ADE3 27 l.28 */
  forcerLeMecanisme: (uid: IdDObjet) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  reparerLeMecanisme: { classe: 'invité', qui: 'porteurDeLObjet' },
  forcerLeMecanisme: { classe: 'invité', qui: 'porteurDeLObjet' },
} as const satisfies GestesDe<ActionsDuMecanisme>;

export function creerActionsDuMecanisme(get: Get, set: Set) {
  return {
    reparerLeMecanisme: (uid: IdDObjet) => {
      const s = get();
      const refus = refusDeReparerLeMecanisme(s, uid);
      if (refus) return void refuserGeste(get, set, refus);
      const cat = s.catalogue;
      const { item } = garanti(objetPorte(s, uid), uid, 'pièce bloquée');
      const { metier, difficulty: difficulte } = deblocageDe(item, cat);
      openPartyTest(get, set, {
        skill: metier, actionLabel: t('mecanisme.titre', { objet: itemLabel(item, cat) }), difficulty: difficulte, contexte: 'reparation',
        stake: stakeRef('flux', 'deblocage-du-mecanisme', undefined, cat),
      }, 'deblocageDuMecanisme', { itemUid: uid, differeLaSuite: true });
    },
    forcerLeMecanisme: (uid: IdDObjet) => {
      const s = get();
      const refus = refusDeForcerLeMecanisme(s, uid);
      if (refus) return void refuserGeste(get, set, refus);
      const { porteurId, item } = garanti(objetPorte(s, uid), uid, 'pièce bloquée');
      const porteur = garanti(porteurParId(s, porteurId), porteurId, 'porteur de la pièce');
      ecrireLaPiece(get, set, porteurId, uid, (it) => briserLaPiece(porteur.items, it, s.catalogue));
      get().ecrireAuJournal(entreeDeFait(porteur, faitDObjet(porteur, objetTenu(item), 'brisee')));
    },
  } satisfies FabriqueDuNoyau;
}

/** Une pièce que le dé d'avant a brisée n'a plus de PA à perdre ; usée, elle fait recompter le coup qu'elle dévie ; sans
 *  dé, l'étape sautée (`laisserTomberLeCoup`) n'use rien.
 *  ADE3 27 l.21-28 ; LDB 63 l.32 */
function jouerLUsure(get: Get, set: Set, step: CascadeStep, devie?: CritiqueSuspendu): { applique: Applique; dejaDites?: true } | undefined {
  const tire = step.table?.result;
  if (!tire) return;
  const uid = garanti(step.meta?.itemUid, step.id, 'objet');
  const porteur = porteurParId(get(), garanti(step.actorId, step.id, 'porteur de la pièce'));
  const it = porteur?.items?.find((i) => i.uid === uid);
  const lieu = hitLocationSchema.parse(step.meta?.localisation);
  if (!porteur || !it || !armureUtilisableA(pieceEtendue(porteur.items, it, get().catalogue), lieu, get().catalogue)) return;
  const issue = issueDUsureSchema.parse(tire.id);
  if (issue === 'intacte') return { applique: [entreeDeFait(porteur, faitDObjet(porteur, objetTenu(it), issue))] };
  const fait = ecrireLaPiece(get, set, porteur.id, uid, (piece) => {
    if (issue === 'usee') return userLaPieceA(porteur, piece, lieu, get().catalogue);
    piece.mecanismeBloque = true;
    return faitDObjet(porteur, objetTenu(piece), issue);
  });
  const applique = [entreeDeFait(porteur, fait)];
  if (issue !== 'usee' || !devie?.ctx) return { applique };
  const use = garanti(porteurParId(get(), porteur.id), porteur.id, 'porteur de la pièce');
  recompterLeCoupDevie(get, set, use, lieu, { avantLeCoup: devie.avantLeCoup, ctx: devie.ctx }, applique);
  cloreLaReprise(get, set, use, applique, garanti(devie.ctx.attackerId, step.id, 'auteur du coup dévié'));
  set(touchActors(get()));
  return { applique, dejaDites: true };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le dé de la pièce, puis les effets du coup qui l'attendaient. LDB 17 l.32 */
    usureDArmure: (get, set, step) => {
      const devie = get().critiquesSuspendus.find((c) => c.etapeId === step.id);
      if (!devie) return jouerLUsure(get, set, step);
      const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
      const joue = jouerLUsure(get, set, step, devie);
      const suites: EntreeDuJournal[] = [];
      solderLeCoup(get, set, avantLeCoup, suites);
      return suites.length ? { ...joue, applique: [...(joue?.applique ?? []), ...suites] } : joue;
    },
    /** Le temps de travail, à l'allure de l'artisan, passe quel que soit le résultat. ADE3 27 l.28 ; CRB 021 l.688 */
    deblocageDuMecanisme: entrepris((get, set, step, hero) => {
      const uid = garanti(step.meta?.itemUid, step.id, 'objet');
      const porte = objetPorte(get(), uid);
      if (hero && porte) cloturer(get, set, MAIN_RENDUE, [{ verbe: 'avancerHorloge', minutes: deblocageDe(porte.item, get().catalogue).minutes / diviseurDeReparation(hero, step.teste?.skill, get().catalogue) }]);
      if (!step.result?.success || !hero || !porte) return;
      ecrireLaPiece(get, set, porte.porteurId, uid, (it) => { delete it.mecanismeBloque; });
      return { applique: [entreeDeFait(hero, faitDObjet(hero, objetTenu(porte.item), 'debloquee'))] };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [
    (cat: Catalogue): ReadonlyMap<string, TableStepDef> =>
      tablesTirees(collectionDuCatalogue('trappings', cat).flatMap((f) => (f.avantagesDuModele?.usure ? [f.avantagesDuModele.usure.table.id] : [])), cat),
  ],
} satisfies FragmentDeTables;
