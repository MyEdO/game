import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import { estOpDuMonde, seJoueSurLesHerosVises } from '../../engine/famillesDOps';
import { catalogueDu } from '../../engine/catalogueDu';
import { attaqueSaCible } from '../../engine/magic';
import { placeById } from '../worldMap';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { ouvrirLeReposDuLieu, refusDuRepos } from '../ouvertureDuRepos';
import { recueillirLesRumeurs, refusDesRumeurs } from '../innFlow';
import { refusDuMarche } from '../landMarketFlow';
import { refusDuPort } from '../portFlow';
import { refusDeConfier } from '../interlude/activiteConfiee';
import { refusDeLaBoutique } from '../merchantFlow';
import { membresDeLaCotisation } from '../bourseFlow';
import { exigeUnReferent, refusDOpDuMonde } from '../opsDuMonde';
import { groupePosable } from '../monde/exploreNav';
import type { EffectOp } from '../../engine/flowCore';
import { walkFlow } from '../../engine/flowCore';
import { porteursDeLaCompagnie } from '../monde/combatants';
import { batailleEnCours, membresAttendus } from '../objectifDeBataille';
import { bateauVise, navireVise, referentDeScene } from '../navireOps';
import { marinsDuRole } from '../../engine/shipCritical';
import { castingKindOf } from '../../engine/combatFeatures/dispatch';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { compagnieDeLaPlace, compagnieParId, effectifDeLaCompagnie, placeDuHeros, refusAutreLieu, refusEnRoute } from '../compagnies';
import type { CampsDeLaRencontre } from '../compagnies';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { choisirHeros, ciblesDuFlow } from './environnement';
import type { CibleDuFlow, EffectEnv } from './environnement';
import { porteeDeLOpDuMonde } from './opsDuMonde';
import type { SpellData } from './contratDesEffets';
import { isOutOfAction } from '../../engine/poseDesEtats';

/** Les écrans d'un établissement du lieu (`ouvrirLEtablissement`) : le refus de l'ouvrir pour la compagnie `compagnie` (par
 *  défaut celle du groupe ; seule l'échoppe la lit, #5477), et ce qui l'ouvre. */
export const ECRANS_D_ETABLISSEMENT: Readonly<Record<Extract<Effect, { type: 'ouvrirLEtablissement' }>['ecran'], { refus(s: Jeu, etablissement: string, compagnie?: string): RaisonDuRefus | null; ouvrir(get: Get, set: SetFn, etablissement: string, effet: Extract<Effect, { type: 'ouvrirLEtablissement' }>): void }>> = {
  repos: { refus: refusDuRepos, ouvrir: (get, set, id) => ouvrirLeReposDuLieu(get, set, id) },
  rumeurs: { refus: refusDesRumeurs, ouvrir: (get, set, id, { difficulty }) => recueillirLesRumeurs(get, set, id, difficulty) },
  boutique: { refus: (s, id, compagnie) => refusDeLaBoutique(s, id, compagnie), ouvrir: (get, _set, id, { compagnie }) => get().ouvrirLaBoutique(id, compagnie?.id) },
  marche: { refus: (s) => refusDuMarche(s), ouvrir: (get) => get().ouvrirLeMarche() },
  port: { refus: (s) => refusDuPort(s), ouvrir: (get) => get().ouvrirLePort() },
};

/** Le refus d'ouverture d'un effet qui s'ouvre toujours, ou qui n'ouvre rien. */
export function sansRefus(): null { return null; }

/** Pourquoi le Flow `flow` ne s'engage pas pour l'interlude suivant du héros `heroId` : personne à qui le garder, ou chaque
 *  Activité qu'il confie refusée à ce héros (`refusDeConfier`), la première dite. PUR. MyEdO/game#7489 */
export function refusDeDifferer(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string | undefined, flow: Flow): RaisonDuRefus | null {
  if (heroId === undefined) return { motif: 'aucuneCible' };
  const refus: (RaisonDuRefus | null)[] = [];
  walkFlow(flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'confierUneActivite') refus.push(refusDeConfier(s, heroId, n.effet)); });
  return refus.includes(null) ? null : refus[0] ?? null;
}

/** Une affliction sans cible ne fait rien : son refus. PUR. */
export const refusSansCible = (cibles: readonly Combatant[]): RaisonDuRefus | null => (cibles.length ? null : { motif: 'aucuneCible' });

/** Un effet sur le héros `heroId`, dans un Flow porté par `porteurId` (`choisirHeros`, celui que lit son `apply`), ne
 *  fait rien sans lui : son refus. PUR. */
export const refusSansHeros = (s: Jeu, porteurId: string | undefined, heroId: string | undefined): RaisonDuRefus | null => (choisirHeros(s, porteurId, heroId) ? null : { motif: 'aucuneCible' });

/** Les cibles des ops `e`, le héros `heroId` pour `heros`, sinon celles du Flow (`cibles`, `EffectEnv.targets`) ; la
 *  compagnie se choisit explicitement pour un effet hors scène ; `porteurs`, les porteurs de la compagnie de la place du
 *  héros `heroId` (`porteursDeLaCompagnie`), celle du groupe sans place. MyEdO/game#5251 ; Lustria 87 l.51 ;
 *  MyEdO/game#7105 ; MyEdO/game#7127 */
export function ciblesDesOperations(s: Jeu, on: CibleDuFlow | 'porteurs', e: EffectOp, heroId: string | undefined, cibles: EffectEnv['targets']): Combatant[] {
  if (on === 'porteurs') {
    const place = heroId === undefined ? undefined : placeDuHeros(s, heroId);
    return porteursDeLaCompagnie(s, place ? compagnieDeLaPlace(s, place) : s.compagnieDuGroupe).filter((c) => !c.dead);
  }
  if (e.portee === undefined || s.battle || on === 'morts' || on === 'captifs') return cibles(on, heroId);
  const vivants = membresDeLaCotisation(s, e.portee).filter((h) => !h.dead);
  if (on === 'groupe') return vivants;
  const id = heroId ?? vivants[0]?.id;
  return vivants.filter((h) => h.id === id);
}

/** Ceux qui se battent encore, de tout camp, en jeu sur le plateau ; aucun hors d'une bataille. PUR. */
export const combattantsDebout = (s: Jeu & Partial<CatalogueDeLaPartie>): Combatant[] =>
  (batailleEnCours(s)?.combatants ?? []).filter((c) => c.pos && !isOutOfAction(c, catalogueDu(s)));

/** Le refus des ops de scène `e` : le refus déclaré d'une de ses ops du monde (`refusDOpDuMonde`) ; puis, quand aucune
 *  ne trouve sa cible : ni op du monde hors des héros visés (`seJoueSurLesHerosVises`) jouée sans référent
 *  (`exigeUnReferent`) ou avec le sien (`resoudreLesOpsDuMonde`), ni navire visé (`bateauVise`, `navireVise`), ni titulaire du rôle
 *  (`marinsDuRole`), ni combattant (`combattantsDebout`), ni groupe ou héros visé par le Flow de `porteurId` (`ciblesDuFlow`). PUR. */
export function refusDesOps(s: Jeu & Partial<CatalogueDeLaPartie>, e: EffectOp, porteurId: string | undefined): RaisonDuRefus | null {
  const refus = e.ops.map((o) => refusDOpDuMonde(s, o, (seJoueSurLesHerosVises(o) ? e.heroId : undefined) ?? porteurId)).find((r) => r !== null);
  if (refus !== undefined) return refus;
  if (e.ops.some((o) => estOpDuMonde(o) && !seJoueSurLesHerosVises(o) && (!exigeUnReferent(o) || referentDeScene(s, porteeDeLOpDuMonde(o))))) return null;
  const on = e.on ?? 'groupe';
  if (on === 'navire') return bateauVise(s, porteurId) || navireVise(s) ? null : { motif: 'sansNavire' };
  if (typeof on === 'object' && 'role' in on) return marinsDuRole(ciblesDuFlow(s, porteurId, 'groupe'), on.role.id).length ? null : { motif: 'roleSansTitulaire', role: { id: on.role.id } };
  if (on === 'combattants' || on === 'combattantAuHasard') return refusSansCible(combattantsDebout(s));
  return on === 'groupe' || on === 'porteurs' || on === 'heros' || on === 'morts' || on === 'captifs' ? refusSansCible(ciblesDesOperations(s, on, e, e.heroId, (o, h) => ciblesDuFlow(s, porteurId, o, h))) : null;
}

/** La rencontre `encounterId` de la scène courante. */
export const rencontreDeLaScene = (s: Pick<Jeu, 'scene'>, encounterId: string) => s.scene?.encounters.find((e) => e.id === encounterId);

/** Pourquoi l'effet `startCombat` n'engage pas la rencontre `encounterId` : son combat ne se lance pas (`refusDeLancerLeCombat`), ou,
 *  une bataille en cours, elle n'a plus personne à y faire entrer (`membresAttendus`). PUR. MyEdO/game#5211 */
export const refusDEngagerLaRencontre = (s: Jeu, encounterId: string): RaisonDuRefus | null =>
  refusDeLancerLeCombat(s, encounterId) ?? (batailleEnCours(s) && !membresAttendus(s.scene, batailleEnCours(s)!, encounterId).length ? { motif: 'rencontreEnLice', id: encounterId } : null);

/** Pourquoi le combat de la rencontre `encounterId` ne se lance pas, sous les camps de compagnies `camps` : la scène n'a
 *  pas cette rencontre ; la rencontre à `adversaire` sans camps, ou l'inverse ; un camp sans compagnie ; un camp du groupe
 *  nommé avec un groupe engagé (`party`) sans la compagnie du groupe ; sans camp du groupe, un camp adverse de plus que `tailleDuGroupe` membres ; une
 *  compagnie inconnue ou nommée deux fois (sans camp du groupe, celle du groupe comprise) ; sans
 *  camp du groupe, une compagnie en route, ou qui ne se tient pas à son lieu ; avec, une compagnie qui ne se tient pas au
 *  lieu de la première nommée ; une compagnie qui n'engage aucun membre ; un membre hors de son effectif
 *  (`effectifDeLaCompagnie`, `party` compris pour la compagnie du groupe), en double ou mort.
 *  `null` sinon. Verdict de `lancerLeCombat`. PUR. #5252 ; MyEdO/game#5474 ; MyEdO/game#5753 ;
 *  MyEdO/game#5221 */
export function refusDeLancerLeCombat(
  s: Pick<Jeu, 'scene' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tailleDuGroupe' | 'travelPlan' | 'net'>,
  encounterId: string,
  camps?: CampsDeLaRencontre,
): RaisonDuRefus | null {
  const rencontre = rencontreDeLaScene(s, encounterId);
  if (!rencontre) return { motif: 'rencontreInconnue', id: encounterId };
  if (!camps) return rencontre.adversaire ? { motif: 'adversaireAttendu', id: encounterId } : null;
  if (!rencontre.adversaire) return { motif: 'adversaireSansEmplacement', id: encounterId };
  const { groupe, adverses } = camps;
  if (!adverses.length || [groupe, ...adverses].some((camp) => camp?.length === 0)) return { motif: 'campSansCompagnie' };
  if (groupe && s.party.length && !groupe.some((e) => e.compagnie === s.compagnieDuGroupe)) return { motif: 'groupeEngage' };
  const nombre = Math.max(...adverses.map((camp) => camp.reduce((n, a) => n + a.membres.length, 0)));
  if (!groupe && nombre > s.tailleDuGroupe) return { motif: 'adversaireTropNombreux', engages: nombre, max: s.tailleDuGroupe };
  const nommees = [...(groupe ?? []), ...adverses.flat()];
  const vues = new Set<string>(groupe ? [] : [s.compagnieDuGroupe]);
  const vus = new Set<string>();
  for (const engagee of nommees) {
    const compagnie = compagnieParId(s, engagee.compagnie);
    if (!compagnie) return { motif: 'compagnieInconnue', id: engagee.compagnie };
    const qui = dataLabel(compagnie.label);
    if (vues.has(compagnie.id)) return { motif: 'compagnieEnDouble', qui };
    vues.add(compagnie.id);
    const ailleurs = groupe ? refusAutreLieu(s, nommees[0].compagnie, compagnie.id) : refusEnRoute(s) ?? refusAutreLieu(s, s.compagnieDuGroupe, compagnie.id);
    if (ailleurs) return ailleurs;
    if (!engagee.membres.length) return { motif: 'compagnieSansMembre', qui };
    for (const id of engagee.membres) {
      const membre = effectifDeLaCompagnie(s, compagnie.id).find((h) => h.id === id);
      if (!membre) return { motif: 'membreHorsReserve', id, compagnie: compagnie.id };
      if (vus.has(id)) return { motif: 'membreEnDouble', qui: nomDe(membre) };
      if (membre.dead) return { motif: 'membreMort', qui: nomDe(membre) };
      vus.add(id);
    }
  }
  return null;
}

/** Un Projectile magique hors combat n'a pas de cible à viser. PUR. */
export const refusDuMissileHorsCombat = (s: Pick<Jeu, 'battle'>, spell: SpellData): RaisonDuRefus | null =>
  (!s.battle && attaqueSaCible(spell) ? { motif: 'projectileSansCible', sort: { id: spell.id } } : null);

/** Le lieu de la carte où l'effet `openPort` ouvre le port. */
export const lieuDuPort = (s: Pick<Jeu, 'worldMap'>, lieu: IdDeLieu) => (s.worldMap ? placeById(s.worldMap, lieu) : undefined);

/** L'atterrissage de la chute `e` refusé : un `to` où le groupe ne se pose pas. PUR. */
export const refusDeLaChute = (s: Pick<Jeu, 'scene'> & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'fall' }>): RaisonDuRefus | null =>
  (e.to && s.scene && !groupePosable(s.scene, e.to, catalogueDu(s)) ? { motif: 'atterrissageImpossible' } : null);

export const estBeni = (h: Combatant, cat: Catalogue) => effectiveTalents(h, cat).some((x) => castingKindOf(x.talentId, cat) === 'beni');
