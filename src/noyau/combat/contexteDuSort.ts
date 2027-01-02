import { cibleEnVue } from '../../data/schemas/catalogue/libelles';
import type { Jeu } from '../etat';
import type { Get } from '../flowTypes';
import type { RituelEnCours } from '../pendings/incantation';
import type { SortJoue } from '../pendings/coup';
import type { Combatant } from '../../engine/types';
import type { ModLine } from '../../engine/combat';
import { isMagicMissile, testAuLieu } from '../../engine/magic';
import { castInfoIsPrayer, domaineQuiRegit } from '../../engine/canauxDeMagie';
import type { SpellLike } from '../../engine/canauxDeMagie';
import { faitsDuLieu } from '../faitsDuLieu';
import { auDomaineDuLancement } from '../../engine/grimoire';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { effectRef } from '../../engine/conditions';
import { domainEnvironmentBonus } from '../../engine/domainAttributes';
import { passiveMods, passivePartLine } from '../../engine/trauma';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { t } from '../../i18n';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { echelleDe } from '../../geometry/grid';
import { distanceDeCombat } from '../monde/lineOfSight';
import { apportDeLaFoule } from '../fouleDuDomaine';
import { drDuPouvoirEnCommun } from '../pouvoirEnCommun';
import { modsDuLieu, sousLePrisme } from '../../engine/magicEnvironment';
import { magieDuLieu, sceneDuLieu } from '../magieDuLieu';
import { porteeEnCases } from '../../engine/grid';
import { degatsMoyensDuSort } from '../monde/pesees';
import { drsMedians } from '../monde/chanceDuTest';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { modsDeLaPeriode } from '../verdictsDInterlude/periode';
import { valeurDeLaZone } from '../combatManeuvers';
import { effetsAgissants } from '../../engine/suspension';
import type { SouffleDuSort } from './lancer';
import { souffleDuSort } from './crochets';
import type { JeuAvecCatalogue } from './arme';

/** Ce que vaut l'attaque de Souffle du Sort `spell` centrée sur une cible, aux Dégâts moyens de son Projectile, ou aux siens. LDB 47 l.505 ;
 *  CRB 070 l.443 */
export function valeurDuSouffleDuSort(get: Get, caster: Combatant, spell: SortJoue, souffle: SouffleDuSort): (cible: Combatant) => number {
  const { catalogue: cat } = get();
  const { def, indice } = souffleDuSort(caster, spell, souffle, drsMedians(cat), cat);
  const degats = isMagicMissile(spell) ? degatsMoyensDuSort(caster, spell, indice, cat) : indice;
  return (cible) => valeurDeLaZone(get(), caster, def, degats, cible, faitsDuLieu(get)) ?? 0;
}

/** Aura anti-Sort qui frappe la CIBLE d'un Sort (`ActiveEffect.castWard`, posé par l'op du même nom —
 *  `LDB 43 l.139-145`), rendue en ligne NOMMÉE à la valeur de son op : le libellé et le renvoi Codex
 *  sont ceux de l'ENTITÉ qui a posé l'aura, la provenance ceux de son PORTEUR. Sorts seulement (les
 *  Prières passent par Prière, pas Langue). Une SEULE ligne même sous plusieurs auras : la plus forte
 *  (plus grand écart à 0), à égalité la première dans l'ordre des combattants puis de leurs effets.
 *  Hors combat (pas de géométrie), l'aura ne s'applique pas. */
export function castWardLine(s: JeuAvecCatalogue, target: Combatant, spell: SpellLike): ModLine | null {
  if (castInfoIsPrayer(spell)) return null;
  if (!target.pos) return null;
  const cat = catalogueDu(s);
  let best: ModLine | null = null;
  for (const w of s.battle?.combatants ?? []) {
    if (isOutOfAction(w, cat) || !w.pos) continue;
    for (const e of effetsAgissants(w)) {
      if (!e.castWard || (e.castWard.sorts && !(spell.id !== undefined && e.castWard.sorts.includes(spell.id)))) continue;
      if (!combatantsWithinRadius(s.scene, w.pos, w.altitude, porteeEnCases(e.castWard.radiusM, echelleDe(s.scene)), [target], undefined, (_centre, c) => distanceDeCombat(s.scene, w, c, cat)).length) continue;
      if (!best || Math.abs(e.castWard.mod) > Math.abs(best.value))
        best = { label: e.label, value: e.castWard.mod, famille: 'jet', ref: cibleEnVue(effectRef(e)), by: [{ id: w.id }] };
    }
  }
  return best;
}
/**
 * Modificateurs de CONTEXTE d'un Test d'Incantation, NOMMÉS et chiffrés — SOURCE UNIQUE de la somme
 * que le jet applique et que l'aperçu annonce, et de celle d'un Test de Focalisation, sans l'aura : l'aura anti-Sort sur la CIBLE (`castWardLine`,
 * LDB 43 l.139-145), la foule du Domaine (`apportDeLaFoule`, LDB 48 l.201 ; TT 11 l.21-22) et le bonus d'ENVIRONNEMENT de
 * Domaine (Ghyran, LDB 48 l.686). Les Vents Tourbillonnants restent HORS de cette somme : leur
 * révélation (Seconde vue) décide de leur présence dans l'APERÇU, pas dans le jet.
 * `skipWard` : Zone non encore posée — aucune cible désignée, donc pas de protection individuelle ; `rituel` : celui du Test,
 * que module la période quand une Activité l'accomplit (`modsDeLaPeriode`), et qu'aident ses recherches, une ligne de DR. DSLF 060 l.35 ; VDM 12 l.276
 */
export function castContextMods(
  s: Jeu, caster: Combatant, target: Combatant, spell: SpellLike,
  opts: { skipWard?: boolean; kind?: 'focalisation'; rituel?: RituelEnCours } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { mods: ModLine[]; total: number; ward: number; domain: number; env: number; foule: ReturnType<typeof apportDeLaFoule> } {
  const wardLine = opts?.skipWard ? null : castWardLine(s, target, spell);
  const ward = wardLine?.value ?? 0;
  const sortDuDomaine = auDomaineDuLancement(caster, spell, cat); // LRCC 23 l.105
  const test = opts?.kind ?? 'incantation';
  const foule = apportDeLaFoule(s, caster, domaineQuiRegit(caster, spell, cat), test, cat);
  const domain = foule.mod;
  const lieu = magieDuLieu(s, caster);
  const env = domainEnvironmentBonus(sousLePrisme(sortDuDomaine, lieu), sceneDuLieu(s)?.environment, test, cat);
  // La ligne de Domaine (attribut ET environnement) porte SON Domaine en référence : c'est lui, pas une
  // règle générique, qui décrit le bonus (Aqshy/Ghyran — LDB 48 l.201/686).
  const dref = sortDuDomaine.domain ? { category: 'domains', id: sortDuDomaine.domain.id } : undefined;
  const garde = opts?.skipWard || castInfoIsPrayer(spell) || !spellIsOffensive(spell, cat) ? [] : passiveMods(target, cat).flatMap((m): ModLine[] =>
    (m.op.op === 'incomingAttackMod' && m.op.incantation ? [{ ...passivePartLine(m, m.op.amount, cat), famille: 'circonstance' }] : [])); // DPG 34 l.231
  const mods: ModLine[] = [
    ...(wardLine ? [wardLine] : []),
    ...garde,
    ...(domain ? [{ label: 'Domaine', value: domain, famille: 'jet' as const, ref: dref }] : []),
    ...(env ? [{ label: 'Environnement', value: env, famille: 'jet' as const, ref: dref }] : []),
    ...modsDuLieu(spell, testAuLieu(test), lieu, caster, cat),
    ...(opts?.rituel?.activite === undefined ? [] : modsDeLaPeriode(s, caster.id, opts.rituel.activite)),
  ];
  const rituel = opts?.rituel;
  const deRecherche = rituel?.recherches ? [{ label: t('incantation.dr.recherches'), dr: rituel.recherches, famille: 'circonstance' as const, ref: { category: 'spells', id: rituel.sort } }] : [];
  const enCommun = test === 'incantation' ? drDuPouvoirEnCommun(s, caster, spell, cat) : [];
  return { mods, total: mods.reduce((n, m) => n + m.value, 0), ward, domain, env, foule: { ...foule, dr: [...foule.dr, ...deRecherche, ...enCommun] } };
}
