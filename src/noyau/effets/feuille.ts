import { regle, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { EtatDeJeu } from '../etat';
import { crochetDuSol } from '../objetsAuSol';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, ModificateursDuTest } from '../../engine/types';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { tablesDepliees, cleDeDe, type DemandeDe } from '../../engine/faitsDOp';
import { seJoueSurLesHerosVises } from '../../engine/famillesDOps';
import { valeurAuxDes } from '../../engine/formule';
import { nomDeSource } from '../../engine/faits';
import { modificateursDeStatut, seMesureAuStatut, augmentationsDe } from '../../engine/skills';
import { identitesDEmprunt } from '../../engine/social';
import { ouvrirLeNombreDAttaquesSubies } from '../combat/attaque';
import { ouvrirLesContagions } from '../combat/contagionsDeFin';
import { regionsDe } from '../worldMap';
import { activityById } from '../../engine/activities';
import type { Besoin } from '../../engine/provisions';
import { appliquerLEchecDePrivation } from '../echecDePrivation';
import type { FlowTest, EffectOp } from '../../engine/flowCore';
import { openSequence } from '../rollSeam';
import { touchActors } from '../combatOrParty';
import { actorIn, ecrireActeur } from '../monde/combatants';
import { appliquerAuNavire, coqueEnBataille } from '../navireOps';
import { marinsDuRole } from '../../engine/shipCritical';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { campAdvantageHooks } from '../combat/advantagePool';
import { entreeDeSansObjet } from '../../engine/journal';
import type { EffectEnv } from './environnement';
import type { EffetATirer } from './equipage';
import {
  porteurDeLEnv,
  cibleJouable,
  CLE_DU_COMBATTANT,
  CLE_DU_MEMBRE_DU_BORD,
  rapporterLesMaladies,
  equipageABord,
  estOpDeMaladie,
  jouerSurUnMembreDuBord,
} from './equipage';
import type { MembreEmbarque } from '../registresDuBord';
import { pousserUnDeDuMonde, porterOpsCtx, ctxRepris, applyLeafOps } from './ops';
import { amesDuBord, membreTire, avecSaDuree } from './opsDuMonde';
import { ciblesDesOperations, combattantsDebout } from './refus';
import { makeEffectEnv } from './environnement';
import { MAIN_RENDUE } from './marche';
import type { CibleDEffetDeScene } from './cibles';
import { genreDeCible } from './cibles';

/** Ouvre au monde le dé `demande` de l'effet de scène `effet`, qui se rejoue une fois ce dé tombé (`effetDe`), sous l'environnement `env`. */
export function ouvrirLeDeDeLEffet(env: EffectEnv, demande: DemandeDe, effet: EffetATirer, grappe?: string): void {
  const flowPorteur = porteurDeLEnv(env);
  pousserUnDeDuMonde(env.get, env.set, 'effetDe', demande, env.porteurId, {
    effetATirer: [effet], ...(flowPorteur ? { flowPorteur } : {}),
    ...(env.label !== undefined ? { flowLabel: env.label } : {}), ...(env.issue !== undefined ? { issue: env.issue } : {}),
  }, grappe);
}

/** Le total jusqu'où le d100 de la Petite Prière de `priant` l'exauce. LDB 25 l.22 */
export const seuilDeLaPetitePriere = (priant: Combatant, cat: Catalogue): number =>
  1 + Math.max(0, augmentationsDe(priant, { id: 'priere' }, cat)) * Number(regle('priere-petites-bonus-par-avance', cat));

/** Joue la feuille `e` sur ses cibles de scène, ses ops du monde jouées, aux dés tombés `des` ; le premier dé qui manque (op
 *  du navire, membre du bord, combattant tiré, table de l'équipage, durée) s'ouvre au monde dans la grappe `groupe`, et la feuille se rejoue une fois tombé
 *  (`effetDe`). MDG 79 l.65, l.69, l.84 ; #7587 */
export function jouerLaFeuille(env: EffectEnv, e: EffectOp, des: ReadonlyMap<string, number> = new Map(), groupe?: string): void {
  const on = cibleJouable(e);
  if (on === 'navire') {
    appliquerAuNavire(env.get, env.set, e, { ...baseDeLaFeuille(env), idNeuf: env.get().forgerUnId, label: e.label ?? env.label },
      { des, porteur: porteurDeLEnv(env), ouvrir: (demande, reste, suite) => ouvrirLeDeDeLEffet(env, demande, reste, suite ? groupe : undefined) },
      coqueEnBataille(env.get(), env.coque === undefined ? undefined : actorIn(env.get(), env.coque)),
    ).forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
    return;
  }
  const ouvrir = (demande: DemandeDe): void => ouvrirLeDeDeLEffet(env, demande, e, groupe);
  const issue = env.issue === undefined ? {} : { issue: env.issue };
  const catalogue = env.get().catalogue;
  let targets: Combatant[];
  if (on === 'membreAuHasard') {
    const heros = env.targets('groupe');
    const faces = amesDuBord(env.get(), heros, env.porteurId);
    if (!faces) return;
    const face = faces > 1 ? des.get(CLE_DU_MEMBRE_DU_BORD) : 1;
    if (face === undefined) { ouvrir({ cle: CLE_DU_MEMBRE_DU_BORD, spec: { n: 1, sides: faces }, libelle: t('eff.membreAuHasard.de') }); return; }
    const tire = membreTire(env.get(), face, heros, env.porteurId);
    if ('membre' in tire) {
      const depliees = tablesDepliees(e.ops, { ...issue, catalogue }, des);
      if (depliees.manque) ouvrir(depliees.manque);
      else jouerSurLeMembre(env, tire.membre, e, depliees.ops);
      return;
    }
    targets = [tire.heros];
  } else if (on === 'combattants') targets = combattantsDebout(env.get());
  else if (on === 'combattantAuHasard') {
    const debout = combattantsDebout(env.get());
    const face = debout.length > 1 ? des.get(CLE_DU_COMBATTANT) : 1;
    if (face === undefined) { ouvrir({ cle: CLE_DU_COMBATTANT, spec: { n: 1, sides: debout.length }, libelle: t('eff.combattantAuHasard.de') }); return; }
    targets = debout.slice(face - 1, face);
  } else targets = typeof on === 'object' ? marinsDuRole(env.targets('groupe'), on.role.id) : ciblesDesOperations(env.get(), on, e, e.heroId ?? env.porteurId, env.targets);
  if (!targets.length) {
    if (typeof on === 'object') env.get().ecrireAuJournal(entreeDeSansObjet(dataLabel(e.label ?? env.label, t('eff.titreDeFlux')), { motif: 'roleSansTitulaire', role: on.role.id }), env.porteurId);
    return;
  }
  let manque: DemandeDe | undefined;
  const jours = e.pendantJours === undefined ? undefined : valeurAuxDes(e.pendantJours, targets[0], (spec, rang) => {
    const cle = cleDeDe(rang, 'pendantJours');
    if (!des.has(cle)) manque ??= { cle, spec, libelle: t('op.differe.deDuree'), unite: t('jet.unite.jours') };
    return des.get(cle) ?? 0;
  }, catalogue);
  if (manque) { ouvrir(manque); return; }
  const feuille = jours === undefined ? e : avecSaDuree(env, e, jours);
  jouerSurLesCibles(env, targets, feuille, e.portee);
  const serie = feuille.ops.find((o) => o.op === 'attaquesSubies');
  if (serie) ouvrirLeNombreDAttaquesSubies(env.set, serie, { heros: targets[0] });
}

/** Les ops `ops` de la feuille `e` sur le `membre` du bord tiré : ses maladies à l'équipage collectif (`rapporterLesMaladies`), le reste
 *  à sa fiche (`jouerSurUnMembreDuBord`), puis la série d'attaques qu'il subit. MDG 79 l.65, l.69 */
function jouerSurLeMembre(env: EffectEnv, membre: MembreEmbarque, e: EffectOp, ops: readonly GameOp[]): void {
  const { get, set } = env;
  const maladies = ops.filter(estOpDeMaladie), siennes = ops.filter((o) => !estOpDeMaladie(o) && o.op !== 'attaquesSubies');
  if (maladies.length) rapporterLesMaladies(env, equipageABord(get, set), maladies);
  if (siennes.length) get().ecrireAuJournal(jouerSurUnMembreDuBord(get, set, membre, (c) => { jouerSurLesCibles(env, [c], { ...e, ops: siennes }); return []; }), env.porteurId);
  const serie = ops.find((o) => o.op === 'attaquesSubies');
  if (serie) ouvrirLeNombreDAttaquesSubies(set, serie, { membre });
}

/** Joue la feuille `e` (`on: 'navire'`) d'un Flow de combat ou de Sort, sous son contexte `ctx` et au nom de `porteurId`, comme
 *  celle d'une scène (`jouerLaFeuille`), sur la coque que vise `cible` en bataille (`coqueEnBataille`). MDG 50 l.55 ; HEPG 46 l.137, l.175 */
export function jouerSurLeNavire(get: Get, set: SetFn, e: EffectOp, ctx: OpsCtx, porteurId: string, cible: Combatant | undefined): void {
  jouerLaFeuille(makeEffectEnv(get, set, ctx.issue, nomDeSource(ctx), { heroId: porteurId, ctx: porterOpsCtx(ctx), ...(cible ? { coque: cible.id } : {}) }), e);
  set(touchActors(get()));
}

/** Le contexte d'ops d'une feuille jouée par le marcheur de scène : celui que porte son lot (`EffectEnv.ctx`), sinon le sien, sous la source du lot (`EffectEnv.source`) ; celle d'une Activité d'interlude en porte le nom. */
const baseDeLaFeuille = (env: EffectEnv): Omit<OpsCtx, 'idNeuf'> =>
  (env.ctx && ctxRepris(env.get, env.set, env.ctx)) ?? ({ issue: env.issue, auteurId: null, label: env.activite === undefined ? env.label : garanti(activityById(env.activite, env.get().catalogue), env.activite, 'Activité du Flow').label,
    ...(env.source !== undefined ? { source: env.source } : {}), ...(env.objet !== undefined ? { objet: env.objet.uid } : {}), ...(env.cuvee !== undefined ? { cuvee: env.cuvee } : {}) });

/** Les ops de `feuille` sur chaque cible de `cibles` (`applyLeafOps`), dans leur ordre ; celle dont un dé part à la porte se
 *  dit à la résolution de ce dé. #1508 */
export function jouerSurLesCibles(env: EffectEnv, cibles: readonly Combatant[], feuille: EffectOp, portee?: EffectOp['portee']): void {
  const base = baseDeLaFeuille(env);
  const lines = cibles.flatMap((c) => {
    const issue = applyLeafOps(env.get, env.set, c, feuille, { idNeuf: env.get().forgerUnId, ...base, ...campAdvantageHooks(env.get), ...crochetDuSol(env.get, env.set) });
    return issue === MAIN_RENDUE ? [] : issue;
  });
  env.set(portee === undefined || env.get().battle ? touchActors(env.get(), [...cibles, ...(base.caster ? [base.caster] : [])].map((c) => c.id))
    : ecrireActeur(env.get(), cibles.map((c) => c.id), (c) => ({ ...c })));
  lines.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
  if (!env.get().battle) ouvrirLesContagions(env.get, env.set, cibles.map((c) => c.id));
}

/** Les cibles de scène que lit `ContexteDuMonde.heros` sans les rabattre sur le groupe (les participants et les volontaires y sont cuits en héros). */
const CIBLES_DES_HEROS_VISES: readonly string[] = ['groupe', 'heros', 'morts', 'captifs', 'participants', 'volontaires'] satisfies CibleDEffetDeScene[];

/** Le refus d'une op du monde jouée sur les héros visés (`seJoueSurLesHerosVises`) posée sur une autre cible : elle se
 *  jouerait sur tout le groupe. */
function messageOpDesHerosHorsDesHeros(e: { on?: EffectOp['on']; ops: readonly GameOp[] }): string | undefined {
  const ops = e.ops.filter(seJoueSurLesHerosVises).map((o) => o.op);
  const on = genreDeCible(e.on) ?? 'groupe';
  return ops.length && !CIBLES_DES_HEROS_VISES.includes(on)
    ? t('eff.opDesHerosHorsDesHeros', { on, ops: ops.join(', ') })
    : undefined;
}

/** MyEdO/game#5251 */
function operationImmediatePourUnMembre(o: GameOp): boolean {
  switch (o.op) {
    case 'money': return typeof o.montant.brass === 'number';
    case 'giveTrapping': return (o.count === undefined || typeof o.count === 'number') && o.parDR === undefined && !o.montant;
    case 'heal': return typeof o.amount === 'number' && o.parDR === undefined;
    case 'cureCriticalWound': return o.countParDR === undefined;
    case 'removeCondition': return true;
    case 'gainResource': return o.parDR === undefined && !o.temporary && !o.finDeRencontre;
    default: return false;
  }
}

/** Le refus d'une opération posée sur une cible qu'elle ne vise pas. */
export function messageOpHorsDeSaCible(e: Omit<EffectOp, 'type' | 'ops'> & { ops: readonly GameOp[] }): string | undefined {
  if (e.portee === 'compagnie' && (e.pendantJours !== undefined || e.untilTime !== undefined || !e.ops.every(operationImmediatePourUnMembre)
    || (e.on !== undefined && e.on !== 'groupe' && e.on !== 'heros'))) return t('eff.porteeCompagnieImmediate');
  return messageOpDesHerosHorsDesHeros(e);
}

/** Le Test `spec` tire-t-il une Réaction au Statut. LDB 08 l.40-46 */
export const reactionAuStatutActive = (spec: Pick<FlowTest, 'skill' | 'vsStatus'>, cat: Catalogue): boolean =>
  seMesureAuStatut(spec, cat) && regleActive('social-reaction-au-statut', cat) === true;

/** Les lignes que l'écart des Statuts pose au Test `test` de `acteur`, qui se tient en `ou`, sous la Réaction `reaction`.
 *  LDB 08 l.57-83 ; LDB 10 l.568 ; CRB 028 l.78-82 */
export const lignesDuStatut = (s: Pick<EtatDeJeu, 'worldMap' | 'battle'>, ou: Parameters<typeof regionsDe>[1], acteur: Combatant,
  test: Omit<Parameters<typeof modificateursDeStatut>[1], 'roundDeCombat'>, cat: Catalogue): ModificateursDuTest =>
  modificateursDeStatut(acteur, { ...test, roundDeCombat: !!s.battle }, cat, identitesDEmprunt(acteur, regionsDe(s.worldMap, ou), cat));

/** Les échecs de Faim ou de Soif que l'aventure impose, un par jour, leurs dés à la porte (`appliquerLEchecDePrivation`).
 *  LDB 18 l.338-340 ; CRB 037 l.65-67 */
export function infligerLaPrivation(besoin: Besoin) {
  return (e: Extract<Effect, { type: 'inflictHunger' | 'inflictThirst' }>, env: EffectEnv): void => {
    const sorties = env.targets(e.target ?? 'groupe', e.heroId).map((c) => appliquerLEchecDePrivation(env.get, env.set, c, besoin, Math.max(1, e.jours ?? 1)));
    if (!sorties.length) return;
    env.set(touchActors(env.get()));
    for (const l of sorties.flatMap((s) => s.applique)) env.get().ecrireAuJournal(l, env.porteurId);
    const steps = sorties.flatMap((s) => s.insert);
    if (steps.length) openSequence(env.get, env.set, { title: t(besoin === 'faim' ? 'prov.faim' : 'prov.soif'), icon: 'drapeau/affame', purpose: 'test', steps });
  };
}
