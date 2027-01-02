import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { coeurDeLaPartie, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { memeCleDObjectif } from '../etatDeBataille';
import type { Jeu } from '../etat';
import type { Objective, PorteurDObjectif } from '../etatDeBataille';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import { ambitionsDuPorteur, sousLeCoeurDe, placeDe, placesExclusives, sorteOuverte } from '../partyFlow';
import { abattusParLeGroupe } from '../../engine/abattus';
import { dropExpiredGrantedPsych, dropExpiredGrantedTraits, grantPsychTrait, grantTrait, memeTraitPsy, sameInstance } from '../../engine/grantedTraits';
import { cibleDeRef } from '../../engine/psych/ciblage';
import type { CiblePsy } from '../../engine/psych/ciblage';
import type { Ambition } from '../../data/schemas/defs-scenes/narratif';
import type { Combatant } from '../../engine/types';
import type { OpDeFamille } from '../../engine/famillesDOps';
import { valeurSansTirage } from '../../engine/formule';
import { entreeDeFait } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import { traitsPsyPossedes } from '../../engine/psych/ciblesAcquises';
import type { PsychTrait } from '../../engine/psychology';
import type { TraitInstance } from '../../engine/statEntry';
import { faitDuTraitCible } from '../cibleAcquise';
import type { IdDeCompagnie } from '../designations';
import type { TenantDAuteur } from '../../data/schemas/grammaire/faction';
import { designeLeLieu, ouSeTient } from '../worldMap';
import { cleDuContrat, contratsOuverts, lieuxDesContrats, nomDuContrat } from '../lieuFlow';
import { conditionCtxDe } from '../bourseFlow';
import type { ConditionCtx } from '../../engine/conditionsDuFlux';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { campOf } from '../../engine/relations';
import { ecrireActeur } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import {
  compagnieDeLaFactionAuLieu,
  designeLaCompagnie,
  lieuJoueAilleurs,
  placeDuHeros,
  membresDeLaCompagnieDuGroupe,
  participantDeLaCompagnie,
  porteurDuFlow,
} from '../compagnies';
import type { Designe, EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { entreeDePiste } from '../../engine/journal';
import { referentDuPorteur } from './ops';
import { ccDuHeros } from './flux';

/** La compagnie qui pose l'objectif de l'Effet `setObjective` à poseur `poseur`, porté par le héros `porteurId` : celle de
 *  la faction du poseur qui se tient au lieu où se tient la compagnie du porteur (`porteurDuFlow`, celle du groupe sinon ;
 *  `ouSeTient`, `compagnieDeLaFactionAuLieu`) ; `undefined` sans elle, ou la compagnie du porteur en route. PUR.
 *  MyEdO/game#7115 */
export function poseurDeLObjectif(s: Jeu, poseur: TenantDAuteur, porteurId: string | undefined): IdDeCompagnie | undefined {
  const ou = ouSeTient(s, porteurDuFlow(s, porteurId)?.compagnie ?? s.compagnieDuGroupe);
  return ou && 'lieu' in ou ? compagnieDeLaFactionAuLieu(s, poseur.faction.id, ou.lieu) : undefined;
}

/** Le refus de l'Effet `setObjective` à poseur `poseur`, porté par le héros `porteurId` : aucune compagnie de sa faction
 *  au lieu du porteur (`poseurDeLObjectif`) ; `null` sans poseur ou quand elle s'y tient. PUR. MyEdO/game#7115 */
export const refusDuPoseur = (s: Jeu, poseur: TenantDAuteur | undefined, porteurId: string | undefined): RaisonDuRefus | null =>
  !poseur || poseurDeLObjectif(s, poseur, porteurId) !== undefined ? null : { motif: 'poseurAbsent', faction: { id: poseur.faction.id } };

/** Le montant au solde de l'Effet `setObjective` `e` porté par le héros `porteurId`, en sous de cuivre : sa formule lue
 *  (`valeurSansTirage`, sous le catalogue de la partie) sur son référent (`referentDuPorteur`), arrondie et jamais négative ; `undefined` sans montant. Lu par l'Effet et par ce qu'une offre
 *  engage (`lieuEnVue`). PUR. MyEdO/game#7017 ; MyEdO/game#7024 */
export function montantAuSoldeDeLObjectif(s: Jeu & Partial<CatalogueDeLaPartie>, e: Pick<Extract<Effect, { type: 'setObjective' }>, 'id' | 'montantAuSolde'>, porteurId: string | undefined): number | undefined {
  if (!e.montantAuSolde) return undefined;
  const referent = garanti(referentDuPorteur(s, porteurId), e.id, 'référent du montant au solde');
  return Math.max(0, Math.round(valeurSansTirage(e.montantAuSolde.brass, referent, catalogueDu(s))));
}

/** L'id du porteur `p` d'un objectif, son héros ou sa compagnie, qui dit au journal où il se tient ; `undefined` : la partie.
 *  MyEdO/game#7574 */
export const idDuPorteur = (p: PorteurDObjectif | undefined): string | undefined => p && ('heros' in p ? p.heros : p.compagnie);

/** ÉCRIVAIN UNIQUE de la pile des objectifs : pose `objectif` à sa clé (`memeCleDObjectif`), qu'il remplace et remonte en
 *  fin de pile, son épingle gardée, et le dit au journal, son porteur désigné (`designeLePorteur`) hors de la partie, un secret jamais (`Objective.secret`). Effets `setObjective`,
 *  `poserAmbition` et `engendrer`, prime d'un mandat rempli. #238 ; MyEdO/game#7017 ; MyEdO/game#7019 ; MyEdO/game#7020 */
export function poserLObjectif(get: Get, set: SetFn, objectif: Objective): void {
  set((s: Jeu) => ({
    objectives: [...s.objectives.filter((o) => !memeCleDObjectif(o, objectif)), s.objectives.some((o) => o.epingle && memeCleDObjectif(o, objectif)) ? { ...objectif, epingle: true } : objectif],
  }));
  if (objectif.secret) return;
  const s = get();
  s.ecrireAuJournal(entreeDePiste({
    genre: 'objectif', issue: 'pose', objectif: { id: objectif.id, nom: objectif.titre ?? objectif.texte },
    ...(objectif.porteur ? { porteur: designeLePorteur(s, objectif.porteur) } : {}),
  }), idDuPorteur(objectif.porteur));
}

/** Le titre d'un objectif dit à toute la table : tu tant qu'il est secret. */
export const titrePublic = ({ secret, titre, texte }: Objective): PlayerText => (secret ? t('eff.affairePrivee') : dataLabel(titre ?? texte));

/** Lève le secret des objectifs que `vise` retient, à la pile et à l'archive (`Objective.secret`), et les dit à tous, chacun à son
 *  porteur (`designeLePorteur`) : sous un tour de campagne ouvert, en fait du tour public (`objectif-revele`) ; sinon, en
 *  piste. Sans secret, l'état ne change pas. L'Effet `revelerLesObjectifs` et la fin de la partie (`armChapterRecapIfDue`). MyEdO/game#5278 */
export function revelerLesObjectifs(get: Get, set: SetFn, vise: (o: Objective) => boolean): void {
  const s = get();
  const leve = (o: Objective): boolean => !!o.secret && vise(o);
  const reveles = [...s.objectives, ...s.objectifsSoldes].filter(leve);
  if (!reveles.length) return;
  const ouvert = <O extends Objective>(o: O): O => {
    if (!leve(o)) return o;
    const { secret: _leve, ...reste } = o;
    return reste as O;
  };
  set({ objectives: s.objectives.map(ouvert), objectifsSoldes: s.objectifsSoldes.map(ouvert) });
  const tour = s.tourDeCampagne;
  for (const o of reveles) {
    const revele = { objectif: { id: o.id, nom: o.titre }, ...(o.porteur ? { porteur: designeLePorteur(s, o.porteur) } : {}) };
    if (tour) s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'objectif-revele', numero: tour.numero, ...revele } });
    else s.ecrireAuJournal(entreeDePiste({ genre: 'objectif', issue: 'revele', ...revele }), idDuPorteur(o.porteur));
  }
}

/** Pose à `porteur` (absent : la partie) les étapes de l'Ambition `ambition` qu'il n'a pas franchies
 *  (`Jeu.etapesFranchies`), toutes d'un coup, la première au sommet de la pile : chacune se solde par son `when`, sinon à la déclaration du joueur
 *  (`declarerLEtape`) ou d'un Effet. Une
 *  étape n'a qu'une phrase, son titre et son texte. L'Effet `poserAmbition` et le geste `fixerLAmbition`.
 *  MyEdO/game#7019 ; MyEdO/game#7024 ; MyEdO/game#7315 */
export function poserLesEtapes(get: Get, set: SetFn, ambition: Ambition, porteur: PorteurDObjectif | undefined): void {
  const franchies = get().etapesFranchies;
  for (const etape of ambition.etapes.filter((e) => !franchies.some((f) => memeCleDObjectif(f, { id: e.id, porteur }))).reverse()) {
    const texte = garanti(etape.desc, etape.id, 'texte de l’étape matérialisé');
    poserLObjectif(get, set, { id: etape.id, titre: texte, texte: texte, ...(etape.when ? { when: structuredClone(etape.when) } : {}), ...(porteur ? { porteur } : {}) });
  }
}

/** Retire de la pile les étapes `etapes` de `porteur`, ni atteintes ni échouées : l'Ambition est quittée. L'Effet `poserAmbition` et le geste
 *  `fixerLAmbition`. MyEdO/game#7827 */
export function quitterLesEtapes(set: SetFn, etapes: readonly { id: string }[], porteur: PorteurDObjectif | undefined): void {
  set((s: Jeu) => ({ objectives: s.objectives.filter((o) => !etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur }))) }));
}

/** Le porteur d'une Ambition de la sorte `sorte` pour le héros `heroId` : lui, ou, pour celle d'un groupe, celui de son Flow
 *  (`porteurDuFlow`). LDB 06 l.498 ; MyEdO/game#7020 */
export const porteurDeLaSorte = (s: Jeu, sorte: EntreeDuDataset<'sortesDAmbition'>, heroId: string | undefined): PorteurDObjectif | undefined =>
  (heroId !== undefined && sorte.portee === 'heros' ? { heros: heroId } : porteurDuFlow(s, heroId));

/** La place d'Ambition que `sortes` donne au héros `heroId` : celles qui lui sont ouvertes (`sorteOuverte`), ou à son groupe, et qu'aucune
 *  Ambition en cours n'exclut (`placesExclusives`), à un même porteur ; `undefined` sans aucune. LSS 41 l.73 ; LSS 42 l.116 */
export function placeAAccorder(s: Jeu & Partial<CatalogueDeLaPartie>, sortes: readonly string[], heroId: string | undefined): Jeu['placesDAmbition'][number] | undefined {
  const cat = catalogueDu(s);
  const coeur = coeurDeLaPartie(cat);
  const placeDeLaSorte = (sorte: EntreeDuDataset<'sortesDAmbition'>) => entreeDe('sortesDAmbition', placeDe(sorte, coeur), cat) ?? sorte;
  const [premiere, ...autres] = sortes.map((id) => garanti(entreeDe('sortesDAmbition', id, cat), id, 'sorte d’Ambition'))
    .map((sorte) => ({ sorte, porteur: porteurDeLaSorte(s, sorte, heroId) }))
    .filter(({ sorte, porteur }) => sorteOuverte(sorte, coeur, contexteDuPorteur(s, porteur), cat)
      && !ambitionsDuPorteur(s, porteur).some((a) => a.enPile.length > 0 && placesExclusives(placeDeLaSorte(sorte), placeDeLaSorte(a.sorte), coeur)));
  if (!premiere) return undefined;
  const { porteur } = premiere;
  return { sortes: [premiere, ...autres.filter((x) => memeCleDObjectif({ id: '', porteur: x.porteur }, { id: '', porteur }))].map(({ sorte }) => sorte.id), ...(porteur ? { porteur } : {}) };
}

/** Le refus PUR de l'op d'Ambition `o` portée par le héros `heroId`, par le groupe sans lui : aucune place à y accorder. */
export function refusDeLOpDesAmbitions(o: OpDeFamille<'ambitions'>, s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string | undefined): RaisonDuRefus | null {
  if (o.op !== 'accorderUneAmbition') return null;
  const vises = heroId === undefined ? s.party.map((h) => h.id) : [heroId];
  return vises.some((id) => placeAAccorder(s, o.sortes, id)) ? null : { motif: 'sorteDAmbitionFermee', sorte: { id: o.sortes[0] } };
}

/** Le héros vivant qui porte l'objectif `o` porté par un héros placé (`placeDuHeros`) ; `undefined` mort, sans place ou
 *  pour un autre porteur. MyEdO/game#7019 */
export const herosVivantDuPorteur = (s: Jeu, o: Objective): Combatant | undefined => {
  const heros = o.porteur && 'heros' in o.porteur ? placeDuHeros(s, o.porteur.heros)?.heros : undefined;
  return heros && !heros.dead ? heros : undefined;
};

/** Le héros `id` désigné au journal (`{ id, nom }`), son id pour nom s'il n'a plus de place. MyEdO/game#7019 */
const designeLeHerosPorteur = (s: Pick<Jeu, 'party' | 'compagnies' | 'detenus'>, id: string): Designe => {
  const heros = placeDuHeros(s, id)?.heros;
  return { id, nom: heros ? nomDe(heros) : id };
};

/** Le porteur `p` d'un objectif désigné au journal et au carnet (`carnetEnVue`) : sa compagnie (`designeLaCompagnie`),
 *  ou son héros (`designeLeHerosPorteur`). MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7231 */
export const designeLePorteur = (s: Pick<Jeu, 'party' | 'compagnies' | 'detenus'>, p: PorteurDObjectif): Designe =>
  ('compagnie' in p ? designeLaCompagnie(s, p.compagnie) : designeLeHerosPorteur(s, p.heros));

/** Le contexte de Condition du porteur `p` d'un objectif : celui d'une compagnie est le sien (`conditionCtxDe`, celle du
 *  groupe pour la partie), celui d'un héros le sien seul (`ccDuHeros`), `undefined` sans place. MyEdO/game#7017 ; MyEdO/game#7019 */
export const contexteDuPorteur = (s: Jeu, p: PorteurDObjectif | undefined): ConditionCtx | undefined => {
  if (p === undefined || 'compagnie' in p) return conditionCtxDe(s, p?.compagnie);
  const place = placeDuHeros(s, p.heros);
  return place && ccDuHeros(s, place);
};

/** Relit les contrats ouverts au groupe à chaque lieu de la carte où un contrat peut s'ouvrir (`lieuxDesContrats`,
 *  `contratsOuverts`) contre ceux de la dernière relecture (`Jeu.contratsOffertsAuGroupe`) : sous un tour de campagne ouvert, chaque contrat qui s'ouvre se dit en fait du tour
 *  (`contrat-offert`) ; hors d'un tour, seule la mémoire le suit. Un contrat refermé sort de la mémoire, hors
 *  ceux d'un lieu joué ailleurs (`lieuJoueAilleurs`), relus au retour de sa bande. Sans
 *  changement, l'état ne change pas. MyEdO/game#7018 */
export function annoncerLesContrats(get: Get, set: SetFn): void {
  const s = get();
  const ouverts = lieuxDesContrats(s).flatMap((lieu) => contratsOuverts(s, lieu));
  const participant = participantDeLaCompagnie(s, s.compagnieDuGroupe);
  const cles = [...ouverts.map(cleDuContrat), ...s.contratsOffertsAuGroupe.filter((c) => lieuJoueAilleurs(s, c.lieu, participant))];
  const memeContrat = (a: Jeu['contratsOffertsAuGroupe'][number], b: Jeu['contratsOffertsAuGroupe'][number]) =>
    a.lieu === b.lieu && a.etablissement === b.etablissement && a.offre === b.offre;
  const neufs = ouverts.filter((_, i) => !s.contratsOffertsAuGroupe.some((m) => memeContrat(m, cles[i]!)));
  if (!neufs.length && cles.length === s.contratsOffertsAuGroupe.length) return;
  set({ contratsOffertsAuGroupe: cles });
  const tour = get().tourDeCampagne;
  if (!tour || !neufs.length) return;
  get().ecrireAuJournal(neufs.map((c) => ({ sorte: 'tour' as const, fait: {
    genre: 'contrat-offert' as const, numero: tour.numero, contrat: { id: c.offre.id, nom: nomDuContrat(c.offre) },
    etablissement: { id: c.etablissement.id, nom: c.etablissement.label }, lieu: designeLeLieu(s.worldMap, c.lieu),
  } })));
}

/** La Cible de l'Ambition `ambition` au contexte `cc` de son porteur : celle du dernier de ses `heritiers` dont le `quand` est
 *  vrai, sinon la sienne. DPG 22 l.53 */
const cibleEnCours = ({ target: cible, heritiers = [] }: Pick<Ambition, 'target' | 'heritiers'>, cc: ConditionCtx | undefined, cat: Catalogue): Ambition['target'] =>
  heritiers.reduce((c, h) => (cc && evalCondition(h.when, cc, cat) ? h.target : c), cible);

/** Ce qu'une Ambition fait tenir : un Trait psychologique envers sa Cible, ou un Trait de la fiche, sans Cible. */
type TraitDAmbition = { psy: PsychTrait & { cible: CiblePsy } } | { fiche: TraitInstance };

/** Deux Traits d'Ambition sont-ils le même : même Trait, même Cible, même provenance. */
const memeTraitDAmbition = (a: TraitDAmbition) => (b: TraitDAmbition): boolean =>
  ('psy' in a ? 'psy' in b && memeTraitPsy(a.psy)(b.psy) : 'fiche' in b && sameInstance(a.fiche, b.fiche));

/** Les Traits que tient `heros` de ses Ambitions en cours et de celles du groupe (`tantQuElleCourt`), chacun une fois, sa
 *  sorte pour provenance : le Trait psychologique envers la Cible en cours de l'Ambition (`cibleEnCours`), le Trait ordinaire sans elle.
 *  DPG 22 l.49, l.53, l.67 ; HEPG 17 l.7-21 ; MyEdO/game#7318 */
function traitsDesAmbitions(s: ReturnType<Get>, heros: Combatant): TraitDAmbition[] {
  const porteur = { heros: heros.id };
  return [porteur, undefined].flatMap((p) => ambitionsDuPorteur(s, p)).flatMap(({ ambition, sorte, enPile }): TraitDAmbition[] => {
    const tenu = enPile.length ? sousLeCoeurDe(sorte, heros, s.catalogue)?.tantQuElleCourt : undefined;
    if (!tenu) return [];
    const cc = contexteDuPorteur(s, porteur);
    if (tenu.when && !(cc && evalCondition(tenu.when, cc, s.catalogue))) return [];
    const { trait: { id } } = tenu;
    const src = { kind: 'ambition' as const, id: sorte.id };
    if (!entreeDe('psychologies', id, s.catalogue)) return [{ fiche: { id, src } }];
    const cible = cibleEnCours(ambition, cc, s.catalogue);
    return cible ? [{ psy: { type: id, cible: cibleDeRef(cible), src } }] : [];
  }).filter((t, i, tous) => tous.findIndex(memeTraitDAmbition(t)) === i);
}

/** Rapproche, pour chaque héros vivant de la compagnie du groupe, réserve comprise, les Traits qu'il tient d'une Ambition
 *  (leur `src`, suspendus compris) de ceux que lui donnent les siennes et celles du groupe (`traitsDesAmbitions`) :
 *  pose les neufs, retire ceux d'une Ambition qui ne court plus, avec leur affliction, et dit chacun au journal. Sans
 *  écart, l'état ne change pas. DPG 22 l.49, l.67 ; MyEdO/game#7318 */
export function tenirLesTraitsDesAmbitions(get: Get, set: SetFn): void {
  const s = get();
  const cat = s.catalogue;
  const entrees = membresDeLaCompagnieDuGroupe(s).flatMap((heros): EntreeDuJournal[] => {
    if (heros.camp !== 'groupe' || heros.dead) return [];
    const dus = traitsDesAmbitions(s, heros);
    const tenus: TraitDAmbition[] = [
      ...traitsPsyPossedes(heros).flatMap((pt) => (pt.src?.kind === 'ambition' && pt.cible !== undefined ? [{ psy: { ...pt, cible: pt.cible } }] : [])),
      ...(heros.traits ?? []).flatMap((fiche) => (fiche.src?.kind === 'ambition' ? [{ fiche }] : [])),
    ];
    const neufs = dus.filter((t) => !tenus.some(memeTraitDAmbition(t)));
    const echus = tenus.filter((t) => !dus.some(memeTraitDAmbition(t)));
    if (!neufs.length && !echus.length) return [];
    set((etat: Jeu) => ecrireActeur(etat, heros.id, (h) => {
      const c = structuredClone(h);
      dropExpiredGrantedPsych(c, echus.flatMap((t) => ('psy' in t ? [{ grantedPsychTrait: t.psy }] : [])));
      dropExpiredGrantedTraits(c, echus.flatMap((t) => ('fiche' in t ? [{ grantedTrait: t.fiche }] : [])), cat);
      for (const t of neufs) {
        if ('psy' in t) grantPsychTrait(c, t.psy.type, t.psy.cible, t.psy.src);
        else grantTrait(c, t.fiche, undefined, cat);
      }
      return c;
    }));
    const fait = (t: TraitDAmbition, gagne: boolean): EntreeDuJournal => ('psy' in t
      ? faitDuTraitCible(s, heros, t.psy, gagne ? 'grantPsychTrait' : 'removePsychTrait')
      : entreeDeFait(heros, { genre: 'effet', cible: heros.id, camp: campOf(heros), op: { op: 'grantTrait', trait: { id: t.fiche.id } }, ...(gagne ? { valeur: 1 } : { valeur: -1 }) }, { entite: t.fiche.src! }));
    return [...echus.map((t) => fait(t, false)), ...neufs.map((t) => fait(t, true))];
  });
  if (entrees.length) get().ecrireAuJournal(entrees);
}

/** Consigne les abattus du combat (`abattusParLeGroupe`) que `Jeu.abattus` n'a pas encore, et, dans une partie dérivée du
 *  tour, le combat entier au rapport (`Jeu.combatsRapportes`). DPG 22 l.11, l.53 */
export function consignerLesAbattus(get: Get, set: SetFn): void {
  const { battle, abattus, combatsRapportes, catalogue, tourDeCampagne } = get();
  if (!battle) return;
  const duCombat = abattusParLeGroupe(battle.combatants, battle.over?.groupe === 'victoire', catalogue);
  const ids = new Set(duCombat.map(({ id }) => id));
  const neufs = [...ids].filter((id) => !abattus.includes(id));
  if (neufs.length) set({ abattus: [...abattus, ...neufs] });
  const consigne = combatsRapportes.find((c) => c.some(({ id }) => ids.has(id)));
  if (tourDeCampagne?.rencontres.length && duCombat.length > (consigne?.length ?? 0)) set({ combatsRapportes: [...combatsRapportes.filter((c) => c !== consigne), duCombat] });
}
