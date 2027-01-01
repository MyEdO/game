/** Les gestes qui dépensent sur un slot de jet, chacun sous sa fenêtre, et les relances jouées sans fenêtre. */
import { issuesDuTest } from '../../engine/porteeDUnTest';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant, LigneDeSource } from '../../engine/types';
import { RULE_REF } from '../../engine/ruleRefs';
import { libelleDeLaCible } from '../../data/schemas/catalogue/libelles';
import type { Commit, PendingBase } from './contrat';
import {
  type JetLuParLaRelance,
  actorInfluenceView,
  fermetureDeLaRelance,
  fermetureDuBonus,
  fermetureDuLancer,
  fermetureDuPacte,
  relanceDuJet,
  voyageDuJet,
} from './fermetures';
import { type JetDeTest, type TestResult, avecLaSourceDuPorteur, cibleDe, jeterLeD100, suivreLaRelanceAuDe } from '../../engine/tests';
import type { Get, Set } from '../flowTypes';
import { chanceDisponible } from '../reserveCommune';
import { acteursEnJeu, porteurParId } from '../monde/combatants';
import { consommerLaRelance, relanceVautApres } from '../../engine/activeFlags';
import { journaliser } from '../combatLog';
import { finDEffet } from '../../engine/conditions';
import { payerLaRelance } from '../combat/testsSubis';
import { corrompreParLaChance, depenserLaChance, payerLePacte } from '../corruptionFlow';
import { payeurDeLaRelance, relanceDOffice } from '../relanceImposee';
import { effectivelyHostile } from '../../engine/relations';
import { tenuParUnHumain } from '../sieges';
import { cadenceAuto } from '../../engine/cadence';
import { d100 } from '../../engine/dice';
import { battleRng } from '../battleRng';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type ReserveVariee, varierCeQueDitLaDonnee } from '../../engine/talentEffects';
import { type FaitDeReserve, entreeDeFait } from '../../engine/faits';
import { clampFixedRoll } from '../../engine/fixedDie';
import type { FaveurDuPacte } from '../../engine/corruption';


/** La source d'Avantage qu'achète la Chance, une par Test (`avecSource`), nommée sous `cat`. CRB 025 l.9 ; CRB 024 l.54 */
export const sourceDeLAvantageAchete = (cat: Catalogue): LigneDeSource => {
  const ref = RULE_REF.chance;
  return { label: libelleDeLaCible(ref, cat), famille: 'jet', ref, sens: 'avantage', cause: `${ref.category}/${ref.id}` };
};

/** Lance un slot non encore lancé (pas de dépense de point, pas de re-rendu). */
export function opRoll<P extends PendingBase>(
  rolled: boolean, resolveNormal: () => Partial<P> | null, commit: Commit<P>,
): void {
  if (fermetureDuLancer(rolled)) return;
  const { valeur: patch, relance } = suivreLaRelanceAuDe(resolveNormal);
  if (patch) commit(patch, relance ? { rerolled: true } : undefined);
}

/** Relance par la Chance ou par une relance gratuite ; sa fenêtre est `fermetureDeLaRelance`. Une relance trompeuse
 *  (`ActiveEffect.relanceTrompeuse`) jette deux fois et garde le `pire` des deux. LDB 17 l.23 ;
 *  LDB 23 l.116 ; LDB 41 ; CRB 025 l.10 ; CRB 048 l.90 ; PDTC 35 l.13 ; EDOC 104 l.90 */
export function opReroll<P extends PendingBase>(
  slot: P, actor: Combatant | undefined, rolled: boolean, failed: boolean,
  reresolve: () => Partial<P> | null, pire: (a: Partial<P>, b: Partial<P>) => Partial<P>, get: Get, set: Set, commit: Commit<P>, jetTeste?: JetLuParLaRelance | null,
): void {
  const { catalogue: cat } = get();
  const jet = { ...jetTeste, relance: slot.rerolled };
  if (!actor || fermetureDeLaRelance(actorInfluenceView(actor, { fortune: chanceDisponible(actor, acteursEnJeu(get())) }, jet, cat), { rolled, failed, rerolled: slot.rerolled, relanceTenue: slot.relanceTenue, forcee: slot.forcee })) return;
  const offerte = relanceVautApres(jet?.relanceOfferte, failed) ? jet?.relanceOfferte : undefined;
  const gratuite = offerte ? undefined : relanceDuJet(actor, jet, failed, cat);
  // VDM 25 l.28
  const rejeter = offerte || gratuite ? reresolve : () => avecLaSourceDuPorteur(actor.id, (test) => issuesDuTest(actor, test, cat, 'relanceDeChance')[0] ?? null, reresolve);
  const premier = rejeter();
  const second = premier && gratuite?.effet.relanceTrompeuse ? reresolve() : null;
  const patch = premier && second ? pire(premier, second) : premier;
  if (!patch) return;
  if (offerte) { commit(patch, { rerolled: true, ...(offerte.tenue ? { tenue: true } : {}), touch: true }); return; }
  if (gratuite) {
    const { porteur, effet } = gratuite;
    if (consommerLaRelance(porteur, effet)) journaliser(get, set, [finDEffet(porteur, effet)], 'information', { actorId: porteur.id });
    commit(patch, { rerolled: true, touch: true });
    payerLaRelance(get, set, porteur.id, effet);
    return;
  }
  depenserLaChance(actor, get, set, (depense) => commit(patch, { rerolled: true, touch: true, depense }));
}

/** Le dé de la relance qu'un lanceur sans siège humain, ou sous une cadence déférée à un automate, impose au Test réussi `jet` du
 *  porteur de son Sort, son adversaire (`effectivelyHostile`), son Point de Chance dépensé ; `undefined` : aucune. Politique maison. LDB 48 l.195 */
export function relanceDeLIA(get: Get, set: Set, jet: JetDeTest): number | undefined {
  const s = get();
  const c = payeurDeLaRelance(s, jet.porteur);
  const porteur = jet.porteur === null ? undefined : porteurParId(s, jet.porteur);
  if (!c || !porteur || !effectivelyHostile(c, porteur) || (tenuParUnHumain(s, c.id) && !cadenceAuto())) return undefined;
  depenserLaChance(c, get, set, (depense) => depense());
  return d100(battleRng());
}

/** Le dé de la relance gratuite que le porteur sans siège humain de `jet`, raté en `rendu`, joue aussitôt
 *  (`relanceDuJet`), le pire de deux si elle est trompeuse ; `undefined` : aucune, ou une qui coûte. Politique maison.
 *  LDB 41 l.64 ; LDB 23 l.116 ; PDTC 35 l.13 ; LDB 12 l.40 */
function relanceGratuiteDeLIA(get: Get, set: Set, jet: JetDeTest, rendu: TestResult): number | undefined {
  const s = get();
  const c = jet.porteur === null || rendu.forcee ? null : porteurParId(s, jet.porteur);
  if (!c || tenuParUnHumain(s, c.id)) return undefined;
  const gratuite = relanceDuJet(c, { teste: jet.teste, psych: jet.psych, domaine: jet.domaine, ...voyageDuJet(s, jet.porteur, jet), ...(jet.attaque ? { attaque: { manquee: true } } : {}) }, true, s.catalogue);
  if (!gratuite || gratuite.effet.regimeDeRelance?.cout) return undefined;
  if (consommerLaRelance(gratuite.porteur, gratuite.effet)) journaliser(get, set, [finDEffet(gratuite.porteur, gratuite.effet)], 'information', { actorId: gratuite.porteur.id });
  const de = () => jeterLeD100(jet, cibleDe(rendu), battleRng(), s.catalogue).roll;
  const premier = de();
  return gratuite.effet.relanceTrompeuse ? Math.max(premier, de()) : premier;
}

/** Le dé que le jet `jet`, rendu en `rendu`, relance aussitôt sans fenêtre : d'office (`relanceDOffice`), imposé à un succès ou
 *  gratuit sur un échec ; `undefined` : aucun. CRB 072 l.128 ; LDB 48 l.195 ; LDB 41 l.64 */
export function relanceAuDe(get: Get, set: Set, jet: JetDeTest, rendu: TestResult): number | undefined {
  if (relanceDOffice(get(), jet.porteur, rendu.deNaturel ?? rendu.roll)) return d100(battleRng());
  return rendu.success ? relanceDeLIA(get, set, jet) : relanceGratuiteDeLIA(get, set, jet, rendu);
}

/** Chance « +1 DR » (LDB 17 l.24). */
export function opBonusSL<P extends PendingBase>(
  actor: Combatant | undefined, rolled: boolean, allowed: boolean,
  derive: () => Partial<P> | null, get: Get, set: Set, commit: Commit<P>, jet: JetLuParLaRelance | null | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  if (!allowed || !actor || fermetureDuBonus(actorInfluenceView(actor, { fortune: chanceDisponible(actor, acteursEnJeu(get())) }, jet, cat), { rolled, failed: false })) return;
  const patch = derive();
  if (!patch) return;
  depenserLaChance(actor, get, set, (depense) => commit(patch, { touch: true, depense }));
}

/** « Je ne faillirai pas ! », dé par défaut ; sa fenêtre est `fermetureDuForcage`, jugée par l'appelant. Le point de
 *  la réserve `reserve` que la dépense débite (`RollActorView.forcerLaReussite`) se journalise une fois le slot forcé
 *  posé, sur le canal du moment (`journaliser`). LDB 17 l.68 ; CRB 025 l.30-32 ; CRB 116 l.35 ; #6017 */
export function opForceSuccess<P extends PendingBase>(
  actor: Combatant, reserve: ReserveVariee, resolveForced: () => Partial<P> | null, get: Get, set: Set, commit: Commit<P>,
): boolean {
  const patch = resolveForced();
  if (!patch) return false; // `null` = rien à forcer sur ce dé → pas de dépense
  let faits: FaitDeReserve[] = [];
  const commis = commit(patch, { forced: true, touch: true, depense: () => { faits = varierCeQueDitLaDonnee(actor, reserve, -1, get().catalogue); } });
  if (faits.length) journaliser(get, set, faits.map((fait) => entreeDeFait(actor, fait)), 'information', { actorId: actor.id });
  corrompreParLaChance(get, set, actor, faits[0] ?? null);
  return commis;
}

/**
 * Dé CHOISI d'un jet, trois provenances : la réussite forcée (slot `forcee`, le point déjà dépensé par
 * `forcerLaReussite`), le dé fixé de l'option de confort « Dés fixés » (`fixed`), la cible sans défense
 * (`die.auChoix`). Aucune garde de possession : l'option s'arme au siège qui clique (`netOwnership.canFixDie`), un geste
 * reçu par le réseau se juge au siège émetteur (`netOwnership.intentAllowedFor`). Renvoie `true` si un patch a été
 * commis. LDB 17 l.68 ; CRB 025 l.32 ; CRB 036 l.183
 */
export function opSetForcedRoll<P extends PendingBase>(
  roll: number, resolveChosen: (roll: number) => Partial<P> | null, commit: Commit<P>,
  fixed = false, plage?: { min: number; max: number },
): boolean {
  const chosen = fixed ? clampFixedRoll(roll, plage) : Math.floor(roll);
  if (!fixed && chosen < 1) return false;
  const patch = resolveChosen(chosen);
  if (!patch) return false;
  return commit(patch, fixed ? { fixed: true } : undefined);
}

/** Sombre Pacte ; sa fenêtre est `fermetureDuPacte`, `faveur` ce qu'une règle y ajoute (`faveurDuPacte`). LDB 19 l.17 ; HEPG 48 l.29 */
export function opDarkPact<P extends PendingBase>(
  actor: Combatant | undefined, rolled: boolean,
  reresolve: () => Partial<P> | null, get: Get, set: Set, commit: Commit<P>, cat: Catalogue, faveur: FaveurDuPacte | undefined,
): void {
  if (!actor || fermetureDuPacte(actorInfluenceView(actor, undefined, undefined, cat), { rolled, failed: false })) return;
  const patch = faveur ? avecLaSourceDuPorteur(actor.id, faveur.source, reresolve) : reresolve();
  if (!patch) return;
  const lines = payerLePacte(get, set, actor, faveur);
  for (const l of lines) get().ecrireAuJournal(l);
  commit(patch, { touch: true });
}
