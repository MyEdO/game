import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { EtatDeJeu, Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { RevealEntry } from '../pendings/critique';
import type { ObjetEnJeu, PorteurDuFlow } from '../pendings/dialogue';
import type { Combatant, EffectSource } from '../../engine/types';
import { assiste } from '../../engine/skills';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { membresDeLaCotisation } from '../bourseFlow';
import { auContact } from '../monde/footprint';
import { ecrireActeur, inBattleId } from '../monde/combatants';
import {
  avecLaCompagnie,
  effectifDeLaCompagnie,
  estDetention,
  porteurDuFlow,
} from '../compagnies';
import { pushReveal } from './journal';
import { effectTargets, herosVise } from './cibles';

/**
 * Environnement d'exécution d'un Effet : l'état (get/set) + les helpers FACTORISÉS du switch d'origine.
 * `hero` choisit le héros d'un Effet, `mutateHero` le choisit puis l'écrit par `ecrireActeur` (#2312) ;
 * `targets` = `effectTargets` (cibles party/hero, file de combat ou groupe) ; `log`/`pushReveal` =
 * raccourcis. Aucune logique de domaine ici (chaque conséquence vit dans son handler).
 */
export interface EffectEnv {
  get: Get;
  set: SetFn;
  pushReveal(entry: RevealEntry): void;
  /** L'issue du Test résolu qui a produit ce lot d'Effets (`jetValider('test')`, symétrique de
   *  `opsCtx.issue` en combat, `applyTriggeredTestBranch`, `combat/triggeredTest.ts`) — absente hors Test (déclencheur de scène, etc.). */
  issue?: IssueDeTest;
  /** Libellé du Flow qui applique ce lot (`runFlow`) : la SOURCE d'un effet durable ou d'un état du navire
   *  qu'une feuille ne nomme pas (`EffectOp.label`). */
  label?: string;
  /** Ce qui a tiré ce lot : la source de son porteur (`PorteurDuFlow.source`), sinon son Activité ; ses faits et ses poses s'écrivent sous elle. MyEdO/game#6851 */
  source?: EffectSource;
  /** Le héros qui porte ce lot (`PorteurDuFlow.heroId`) : la cible `heros` d'un Effet qui ne désigne personne. CRB 047 l.5 ;
   *  LDB 22 l.5 */
  porteurId?: string;
  /** L'interlocuteur de la conversation que ce lot a trouvée ouverte, qu'un `endDialogue` du lot l'ait close ou non. */
  interlocuteurId?: string;
  /** L'objet en jeu de ce lot (`PorteurDuFlow.objet`). */
  objet?: ObjetEnJeu;
  /** L'ouvrage que ce lot avance (`PorteurDuFlow.ouvrage`). DPG 33 l.49 */
  ouvrage?: PorteurDuFlow['ouvrage'];
  /** La cuvée que donne ce lot (`PorteurDuFlow.cuvee`). VDM 75 l.280 */
  cuvee?: PorteurDuFlow['cuvee'];
  /** L'Activité d'interlude qui joue ce lot (`PorteurDuFlow.activite`). LDB 23 l.5 */
  activite?: PorteurDuFlow['activite'];
  /** Ce que l'Activité d'interlude de ce lot a choisi (`PorteurDuFlow.composition`). LDB 23 l.5 */
  composition?: PorteurDuFlow['composition'];
  /** Ce que vise ce lot en bataille, dont se lit la coque d'une feuille du navire (`PorteurDuFlow.coque`). HEPG 46 l.137, l.175 */
  coque?: PorteurDuFlow['coque'];
  /** Le contexte de la feuille de combat ou de Sort que ce lot joue au navire (`PorteurDuFlow.ctx`). HEPG 46 l.137, l.175 */
  ctx?: PorteurDuFlow['ctx'];
  /** Cibles d'un effet `groupe`/`heros` (héros vivants concernés, bon ensemble) — `effectTargets`. */
  targets(on: CibleDuFlow, heroId?: string): Combatant[];
  /**
   * Le héros visé (`choisirHeros`) : `heroId` désigne ; absent, `pick(heros)` rend l'index (−1 = abandon), et sans `pick` le
   * premier. `null` : aucun, ou le désigné est mort.
   */
  hero(heroId: string | undefined, pick?: (heros: Combatant[]) => number): Combatant | null;
  /**
   * Choisit le héros comme `hero`, l'écrit par `ecrireActeur` et rend l'ORIGINAL (pour le journal).
   * `mutate` s'applique à chaque copie (groupe, file de combat), au contrat d'`ecrireActeur` ;
   * renvoyer `hero` inchangé = pas de mutation.
   */
  mutateHero(
    heroId: string | undefined,
    mutate: (hero: Combatant) => Combatant,
    pick?: (heros: Combatant[]) => number,
  ): Combatant | null;
}

/** L'environnement d'un lot d'Effets, sous son `porteur` quand il en a un. */
export function makeEffectEnv(get: Get, set: SetFn, issue?: IssueDeTest, label?: string, porteur?: PorteurDuFlow): EffectEnv {
  const source = porteur?.source ?? (porteur?.activite === undefined ? undefined : { kind: 'activite' as const, id: porteur.activite });
  return {
    get,
    set,
    issue,
    label,
    interlocuteurId: get().dialogue?.speakerId,
    ...(source !== undefined ? { source } : {}),
    ...(porteur?.activite !== undefined ? { activite: porteur.activite } : {}),
    ...(porteur !== undefined ? { porteurId: porteur.heroId } : {}),
    ...(porteur?.objet !== undefined ? { objet: porteur.objet } : {}),
    ...(porteur?.composition !== undefined ? { composition: porteur.composition } : {}),
    ...(porteur?.coque !== undefined ? { coque: porteur.coque } : {}),
    ...(porteur?.ctx !== undefined ? { ctx: porteur.ctx } : {}),
    ...(porteur?.ouvrage !== undefined ? { ouvrage: porteur.ouvrage } : {}),
    ...(porteur?.cuvee !== undefined ? { cuvee: porteur.cuvee } : {}),
    pushReveal: (entry) => pushReveal(get, set, entry),
    targets: (on, heroId) => ciblesDuFlow(get(), porteur?.heroId, on, heroId),
    hero: (heroId, pick) => choisirHeros(get(), porteur?.heroId, heroId, pick),
    mutateHero: (heroId, mutate, pick) => {
      const chosen = choisirHeros(get(), porteur?.heroId, heroId, pick);
      if (chosen) set((s: Jeu) => ecrireActeur(s, chosen.id, mutate));
      return chosen;
    },
  };
}

/** Le filtre d'adjacence du Soutien autour de `meneur` sur `sujet`, lu sur les positions de la file de combat, après le
 *  report compris (#4860), que passe qui l'assiste (`assiste`) ; `undefined` hors combat. LDB 12 l.196 ; ADE3 71 l.11 */
export function adjacentAuMeneur(s: Pick<EtatDeJeu, 'battle' | 'scene'>, meneur: Combatant, sujet: SujetDuJet, cat: Catalogue): ((c: Combatant) => boolean) | undefined {
  const lui = inBattleId(s.battle, meneur.id);
  if (!lui?.pos) return undefined;
  return (c) => {
    if (assiste(meneur, c, sujet)) return true;
    const lautre = inBattleId(s.battle, c.id);
    return !!lautre?.pos && auContact(s.scene, lui, lautre, cat);
  };
}

/** L'effectif vivant de la compagnie que sert un Flow porté par le héros `porteurId` (`porteurDuFlow`), qui en est le
 *  groupe ; absent : le groupe de la partie. MyEdO/game#7105, MyEdO/game#7312 */
export function effectifDuFlow(s: Jeu, porteurId: string | undefined): Combatant[] | undefined {
  const cotisation = porteurDuFlow(s, porteurId);
  return cotisation && membresDeLaCotisation(s, cotisation).filter((h) => !h.dead);
}

/** Ceux que vise un Flow : son groupe, un héros, ou de sa compagnie les morts, ou les captifs. */
export type CibleDuFlow = 'groupe' | 'heros' | 'morts' | 'captifs';

/** Les cibles `on` d'un Effet du Flow porté par le héros `porteurId` : le groupe du Flow (`effectifDuFlow`), les morts de sa compagnie,
 *  ceux des siens que l'on retient captifs (`Detenu.captif`), ou le héros désigné, son porteur par défaut (`effectTargets`). MyEdO/game#5215 */
export function ciblesDuFlow(s: Jeu, porteurId: string | undefined, on: CibleDuFlow, heroId?: string): Combatant[] {
  if (on === 'groupe' || on === 'heros') return (on === 'groupe' ? effectifDuFlow(s, porteurId) : undefined) ?? effectTargets(s, on, heroId ?? porteurId);
  const compagnie = porteurDuFlow(s, porteurId)?.compagnie ?? s.compagnieDuGroupe;
  return on === 'morts' ? effectifDeLaCompagnie(s, compagnie).filter((h) => h.dead)
    : s.detenus.flatMap((d) => (estDetention(d) && d.captif !== undefined && d.compagnie === compagnie && !d.heros.dead ? [d.heros] : []));
}

/** Le héros visé (`herosVise`) d'un Effet du Flow porté par `porteurId`, dans le groupe de ce Flow (`effectifDuFlow`). */
export function choisirHeros(s: Jeu, porteurId: string | undefined, heroId: string | undefined, pick?: (heros: Combatant[]) => number): Combatant | null {
  return herosVise(s, heroId, effectifDuFlow(s, porteurId), pick);
}

/** Écrit le drapeau `flag` à `valeur` chez le porteur d'une donnée écrite par le héros `porteurId` (`porteurDuFlow`) :
 *  la compagnie de sa place, sinon la partie (`EtatDeJeu.flags`). Écrivain UNIQUE de l'Effet `setFlag` et des
 *  conséquences d'une prise (`resoudreLaFouille`, `sites.ts`). MyEdO/game#7012, MyEdO/game#7014 */
export function ecrireLeDrapeau(get: Get, set: SetFn, porteurId: string | undefined, flag: string, valeur: boolean): void {
  const porteur = porteurDuFlow(get(), porteurId);
  if (!porteur) return set((s: Jeu) => ({ flags: { ...s.flags, [flag]: valeur } }));
  set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, porteur.compagnie, (c) => ({ ...c, flags: { ...c.flags, [flag]: valeur } })) }));
}
