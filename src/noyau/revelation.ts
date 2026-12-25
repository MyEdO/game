/**
 * CE QU'UN SORT RÉVÈLE — l'op `reveler` : un fait vrai de l'état, dit au seul siège du lanceur, que rien d'autre ne change. #6255
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Condition } from '../data/schemas/grammaire/mecanique';
import { lancerDe } from '../engine/dispel';
import { entreeDeFait, faitDeConnaissance } from '../engine/faits';
import { auteurDeLaCause, entiteDeLaCause } from '../engine/fortune';
import { rangDuMois } from '../engine/clock';
import { prevoirLaMeteo } from './travelFlow';
import { garanti } from '../lib/garanti';
import { opsRetenues, evalCondition } from '../engine/flowCore';
import { porteeEnCases } from '../engine/grid';
import { objetTenu, revelerLObjet } from '../engine/items';
import type { EntreeDuJournal, FaitRevele, IntentionRevelee, MortRevelee } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { GameOp, OpsCtx } from '../engine/ops';
import { effectivelyHostile } from '../engine/relations';
import type { SpellData } from '../data';
import { CATEGORY_BY_SOURCE_KIND, type Combatant } from '../engine/types';
import { facingToward, rotateDir8 } from '../geometry/dir8';
import { echelleDe } from '../geometry/grid';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { accueilDuGroupe } from './accueil';
import { combatConditionCtx } from './combat/flowEval';
import { applyEffects, nePeutPasDifferer } from './combatEffects';
import { compagnieTenante } from './compagnies';
import type { Jeu } from './etat';
import { faitsDuLieu } from './faitsDuLieu';
import { predictionDeLaFiche } from './ficheDuPorteur';
import type { Get, Set } from './flowTypes';
import { distanceDeCombat } from './monde/lineOfSight';
import { acteursEnJeu, inBattleId } from './monde/combatants';
import { indiceDuNarratif } from './monde/resolveursDuNarratif';
import { dialoguesDeLaScene } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { ownsLocal } from './netOwnership';
import { nomEnVue, pnjsEnVue } from './visionDuGroupe';
import { caseDuRegard } from './visionState';
import { nomDuLieu } from './worldMap';

type Revelation = Extract<GameOp, { op: 'reveler' }>;
type ChampDUnePersonne = NonNullable<Revelation['champs']>[number];
type EtatLu = Jeu & { readonly catalogue: Catalogue };

/** Un être que révèle l'op `reveler` : son id, son nom tel que le groupe le connaît, sa case. */
export interface PresenceRevelee { id: string; nom: PlayerText; pos: { x: number; y: number; z?: number } }

/** Le dialogue de l'entité `id` de la scène. */
function dialogueDe({ scene }: Pick<Jeu, 'scene'>, id: string) {
  const ref = scene?.entities.find((e) => e.id === id)?.dialogueId;
  return scene && ref ? dialoguesDeLaScene(scene).get(ref.id) : undefined;
}

/** L'intention de `c` pour `lanceur` : au combat, son camp ; sinon l'attaque que son dialogue peut déclencher, puis le but de la compagnie
 *  qui le tient. */
function intentionDe(s: Jeu, lanceur: Combatant, c: Combatant): IntentionRevelee {
  if (inBattleId(s.battle, c.id) && !s.battle?.over) return { nature: 'camp', hostile: effectivelyHostile(lanceur, c) };
  if (!opsRetenues(dialogueDe(s, c.id), (n) => n.type === 'startCombat').next().done) return { nature: 'attaque' };
  const motif = compagnieTenante(s, c.id)?.pilotage?.motif;
  return motif ? { nature: 'but', but: motif.but, lieu: nomDuLieu(s.worldMap, motif.cible.lieu) } : { nature: 'rien' };
}

/** Ce que `champ` dit de `c`. */
function faitDeLaPersonne(s: EtatLu, lanceur: Combatant, c: Combatant, champ: ChampDUnePersonne): FaitRevele {
  const nom = nomDe(c);
  switch (champ) {
    case 'corruption': return { quoi: champ, nom, points: c.corruption ?? 0 };
    case 'motivation': return { quoi: champ, nom, ...(c.motivation === undefined ? {} : { motivation: c.motivation }) };
    case 'destinee': {
      const texte = c.destinee && c.destinee.nature !== 'proposee' ? predictionDeLaFiche(c.destinee, s.catalogue).texte : null;
      return { quoi: champ, nom, ...(texte === null ? {} : { prediction: texte }) };
    }
    case 'intention': return { quoi: champ, nom, intention: intentionDe(s, lanceur, c) };
    default: throw new Error(`reveler : « ${champ} » ne se dit pas d'une personne.`);
  }
}

/** Ce que `champs` disent de la mort de `c`. ADE II 02 l.829 ; VDM 09 l.465 */
function mortDe(s: EtatLu, c: Combatant, champs: Revelation['champs'] = []): MortRevelee {
  const deces = garanti(c.deces, c.id, 'décès');
  const auteurId = auteurDeLaCause(deces), entite = entiteDeLaCause(deces), auteur = auteurId ? acteursEnJeu(s).find((x) => x.id === auteurId) : undefined;
  return {
    ...(champs.includes('cause') ? { cause: { genre: deces.genre, ...(auteur ? { auteur: nomDe(auteur) } : {}), ...(entite ? { source: { category: CATEGORY_BY_SOURCE_KIND[entite.kind], id: entite.id } } : {}) } } : {}),
    ...(champs.includes('date') ? { a: deces.a ?? s.gameTime } : {}),
    ...(champs.includes('espece') && (c.species || c.creatureId) ? { espece: c.species ? { category: 'species', id: c.species } : { category: 'creatures', id: c.creatureId! } } : {}),
  };
}

/** Les morts à `metres` au plus de `porteur`, tombés depuis `mois` mois au plus. VDM 09 l.465 */
function mortsAutour(s: EtatLu, porteur: Combatant, metres: number, mois: number): Combatant[] {
  const { scene, catalogue } = s, centre = caseDuRegard(s, porteur);
  if (!scene || !centre) return [];
  return acteursEnJeu(s).filter((c) => c.dead && c.deces && c.pos && rangDuMois(s.gameTime, catalogue) - rangDuMois(c.deces.a ?? s.gameTime, catalogue) <= mois
    && distanceDeCombat(scene, { ...porteur, pos: centre }, c, catalogue) <= porteeEnCases(metres, echelleDe(scene)));
}

/** Les êtres vivants à `metres` au plus de `porteur` que retient `parmi`, embusqués compris ; `lanceur` : qui les cherche. */
function presencesAutour(s: EtatLu, porteur: Combatant, lanceur: Combatant, metres: number, parmi: Condition | undefined): PresenceRevelee[] {
  const { scene, catalogue } = s;
  const centre = caseDuRegard(s, porteur);
  if (!scene || !centre) return [];
  const aLaCase = (c: Combatant): Combatant => (s.battle || !s.party.some((h) => h.id === c.id) ? c : { ...c, pos: s.partyPos });
  const acteurs = acteursEnJeu(s).map(aLaCase);
  const deLaScene = scene.entities.filter((e) => e.kind === 'personnage' && !acteurs.some((c) => c.id === e.id))
    .flatMap((e) => ficheDuPnjDeScene(s, e.id, accueilDuGroupe(s)) ?? []);
  const lieu = faitsDuLieu(() => s);
  return [...acteurs, ...deLaScene].flatMap((c) => {
    if (c.id === porteur.id || c.dead || !c.pos) return [];
    if (distanceDeCombat(scene, { ...porteur, pos: centre }, c, catalogue) > porteeEnCases(metres, echelleDe(scene))) return [];
    if (parmi && !evalCondition(parmi, combatConditionCtx(c, { label: '', caster: lanceur, now: s.gameTime, catalogue }, lieu), catalogue)) return [];
    return [{ id: c.id, nom: nomEnVue(s, c.id) ?? t('vision.horsDeVue'), pos: c.pos }];
  });
}

/** Les êtres que des sorts en cours révèlent au siège local (`ActiveEffect.passive`), un héros lanceur les disant au sien seul. */
export function presencesRevelees(s: EtatLu): PresenceRevelee[] {
  const vus = new Map<string, PresenceRevelee>();
  for (const porteur of acteursEnJeu(s)) {
    for (const effet of porteur.activeEffects ?? []) {
      const lanceurId = lancerDe(effet)?.casterId ?? porteur.id;
      const lanceur = acteursEnJeu(s).find((c) => c.id === lanceurId) ?? porteur;
      if (lanceur.kind !== 'heros' || !ownsLocal(s, lanceurId)) continue;
      for (const op of effet.passive ?? []) {
        if (op.op !== 'reveler' || op.quoi !== 'presences' || typeof op.radiusMeters !== 'number') continue;
        for (const p of presencesAutour(s, porteur, lanceur, op.radiusMeters, op.parmi)) vus.set(p.id, p);
      }
    }
  }
  return [...vus.values()];
}

/** Le cap, sur le plan de la scène, du Nord ou de `cible` vue de `lanceur`. LDB 47 l.241-247 ; RM 48 l.315 */
function directionRevelee(s: EtatLu, lanceur: Combatant, cible: Combatant, vers: Revelation['vers']): FaitRevele {
  if (vers !== 'cible') return { quoi: 'direction', cap: rotateDir8('N', Math.round((s.scene?.northDeg ?? 0) / 45)) };
  const [de, a] = [lanceur, cible].map((c) => (s.party.some((h) => h.id === c.id) ? caseDuRegard(s, c) : c.pos));
  const nom = nomEnVue(s, cible.id) ?? nomDe(cible);
  return { quoi: 'direction', nom, ...(de && a && (de.x !== a.x || de.y !== a.y) ? { cap: facingToward(de, a, s.scene ? echelleDe(s.scene) : undefined) } : {}) };
}

/** Le premier indice de la scène que le groupe ignore : au dialogue de `cible`, sinon ailleurs dans la scène. */
function indiceSuivant(s: Jeu, cible: Combatant) {
  const { clues, campaignNarratif, scene } = s;
  const connu = indiceDuNarratif(campaignNarratif);
  for (const lieu of [dialogueDe(s, cible.id), scene?.dialogues, scene?.triggers, scene?.entities]) {
    for (const n of opsRetenues(lieu, (e) => e.type === 'revealClue')) {
      const { indiceId } = n as { indiceId: string };
      if (!clues[indiceId] && connu(indiceId)) return { type: 'revealClue' as const, indiceId };
    }
  }
  return undefined;
}

/** Les PNJ de la scène, hors rencontre, que le groupe connaît (`pnjsEnVue`) et que `spell` peut viser : il révèle une personne. */
export const pnjsAReveler = (s: Jeu, spell: Pick<SpellData, 'effects'>): Combatant[] =>
  (opsRetenues(spell.effects, (n) => n.op === 'reveler' && n.quoi === 'personne').next().done ? [] : pnjsEnVue(s));

/** Le crochet d'`applyOps` qui JOUE l'op `reveler` (`OpsCtx.onRevelation`). */
export function crochetDeRevelation(get: Get, set: Set): Required<Pick<OpsCtx, 'onRevelation'>> {
  return {
    onRevelation: (cible, op, quantite, ctx) => {
      const lanceur = ctx.caster ?? cible;
      const auSiege = lanceur.kind === 'heros' ? { auSiegeDe: lanceur.id } : { auMJ: true as const };
      const dire = (revele: FaitRevele): EntreeDuJournal => ({ sorte: 'revelation', revele, ...auSiege });
      const s: EtatLu = get();
      switch (op.quoi) {
        case 'personne': return (op.champs ?? []).map((champ) => dire(faitDeLaPersonne(s, lanceur, cible, champ)));
        case 'objet': {
          const uids = [ctx.objet ?? []].flat();
          const caches = (cible.items ?? []).filter((it) => uids.includes(it.uid) && it.identified === false);
          if (!caches.length) return [dire({ quoi: 'objetSansSecret' })];
          return caches.map((it) => {
            revelerLObjet(it);
            it.magicKnown = true;
            return { ...entreeDeFait(lanceur, faitDeConnaissance(lanceur, objetTenu(it), { issue: 'identifiee', valeur: 1, magie: true })), ...auSiege };
          });
        }
        case 'indice': {
          for (let n = 0; n < quantite; n += 1) {
            const effet = indiceSuivant(get(), cible);
            if (!effet) return n ? [] : [dire({ quoi: 'aucunIndice' })];
            nePeutPasDifferer(applyEffects(get, set, [effet], undefined, undefined, { heroId: lanceur.id }), 'revelation.indice');
          }
          return [];
        }
        case 'direction': return [dire(directionRevelee(s, lanceur, cible, op.vers))];
        case 'mort': return [dire(op.radiusMeters === undefined ? { quoi: 'mort', nom: nomDe(cible), ...(cible.deces ? { mort: mortDe(s, cible, op.champs) } : {}) }
          : { quoi: 'morts', metres: quantite, morts: mortsAutour(s, cible, quantite, Number(op.nombre)).map((c) => mortDe(s, c, op.champs)) })];
        case 'meteo': return prevoirLaMeteo(get, set, quantite, lanceur) ? [] : [dire({ quoi: 'aucuneMeteo' })];
        case 'presences': {
          const noms = presencesAutour(s, cible, lanceur, quantite, op.parmi).map((p) => p.nom);
          return [dire({ quoi: 'presences', noms, metres: quantite })];
        }
      }
    },
  };
}
