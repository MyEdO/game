/**
 * LA PAIE DES AMBITIONS : ce que rapporte une Ambition à la séance où elle avance et quand elle s'accomplit, la retraite
 * qu'elle peut offrir à la place, et ce qu'un héros sorti laisse au prochain de son joueur (`succession.ts`).
 * LDB 05 l.793-842 ; CRB 017 l.13-25, l.68-70 ; DPG 22 l.73 ; MyEdO/game#7318
 */
import { abattusParLeGroupe, abattusVises } from '../engine/abattus';
import { ciblePsyLue, selonCible } from '../engine/psych/ciblage';
import { refLabel } from '../data/schemas/catalogue/libelles';
import {
  EMPTY_FLOW,
  evalCondition,
  flowFromEffects,
} from '../engine/flowCore';
import { ouiOuNon } from './noeudDeChoix';
import { estOpDePx } from '../engine/faitsDOp';
import { catalogueDu } from '../engine/catalogueDu';
import { finDEffet, removeActiveEffects } from '../engine/conditions';
import { entreeDeFait, type Applique } from '../engine/faits';
import { entreeDePiste, type EntreeDuJournal } from '../engine/journal';
import { pxDuBareme } from '../engine/modeleDeProgression';
import { nomDe } from '../engine/nom';
import { estPersonnageJoueur } from '../engine/relations';
import type { GameOp } from '../engine/ops';
import { optionsContreUnDestin } from '../engine/optionsDeCreation';
import { varierLaReserve } from '../engine/talentEffects';
import type { Combatant } from '../engine/types';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import { pluriel, t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { purposeDeLaCascadeEnCours, pushStep } from './cascade';
import { applyEffects, contexteDuPorteur, jouerFlowEntier, runFlow } from './combatEffects';
import { journaliser } from './combatLog';
import { effectifDeLaCompagnie, membreParId, membresDeLaCompagnieDuGroupe, porteurDuFlow } from './compagnies';
import { memeCleDObjectif, type Jeu, type Objective, type PorteurDObjectif } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { defuntsDesJoueurs } from './instructionDeDestinee';
import { ecrireActeur } from './monde/combatants';
import { ambitionsDeLaPartie } from './monde/resolveursDuNarratif';
import { ambitionAccomplie, ambitionsDuPorteur, duPorteur, recoitEnPropre, sorteDe, sorteOuverte, sousLeCoeurDe } from './partyFlow';
import type { CascadeStep } from './pendings';
import { choiceStep } from './rollSeam';
import { joueurDe, ouvrirLeDroit } from './succession';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Un gain d'Ambition : des PX, ou des Points de Destin. */
export type GainDAmbition = { px: number } | { destin: number };

/** Le texte du gain `g`. */
export const texteDuGain = (g: GainDAmbition): PlayerText => ('px' in g ? t('carnet.gain.px', { n: g.px }) : t('carnet.gain.destin', { n: g.destin, s: pluriel(g.destin) }));

/** Ce que rapporte une Ambition de la sorte `sorte` à un héros de l'édition de `h` : à la séance où elle avance
 *  (`progres`), puis accomplie (`accomplissement`). CRB 017 l.23, l.25, l.70 ; LDB 05 l.795-799, l.837-841 */
export function recompensesDeLAmbition(h: Pick<Combatant, 'progression'>, sorte: EntreeDuDataset<'sortesDAmbition'>, cat: Catalogue) {
  const gains = (ops: readonly GameOp[] = []): GainDAmbition[] => ops.flatMap((o): GainDAmbition[] => {
    if (estOpDePx(o) && typeof o.amount === 'number') return [{ px: o.amount }];
    if (estOpDePx(o) && typeof o.amount === 'object' && 'bareme' in o.amount) return [{ px: pxDuBareme(h, o.amount) }];
    return o.op === 'gainResource' && o.resource === 'fate' ? [{ destin: o.amount }] : [];
  });
  const { auProgres, auSolde } = sousLeCoeurDe(sorte, h, cat) ?? {};
  return { progres: gains(auProgres), accomplissement: gains(auSolde) };
}

/** Les héros que paie une Ambition de `porteur` : lui, où qu'il soit placé, ou, quand la partie la porte (absent), chaque
 *  héros de la compagnie du groupe, réserve comprise ; aucun pour une autre compagnie. LDB 05 l.795-842 ; CRB 017 l.23-25,
 *  l.70 */
function herosPayes(s: Jeu, porteur: PorteurDObjectif | undefined): Combatant[] {
  const payes = porteur ? ('heros' in porteur ? [membreParId(s, porteur.heros)] : []) : membresDeLaCompagnieDuGroupe(s);
  return payes.filter((h): h is Combatant => !!h && h.kind === 'heros' && recoitEnPropre(h));
}

/** Demande au héros `heroId`, qui vient de recevoir un Point de Destin en récompense, s'il le garde ou y renonce pour une
 *  option de création (`optionsContreUnDestin`), une question par rangée offerte. DPG 19 l.105 */
function proposerLesOptions(get: Get, set: Set, heroId: string): void {
  const hero = garanti(membreParId(get(), heroId), heroId, 'héros récompensé');
  const offres = optionsContreUnDestin(hero, catalogueDu(get())).reduceRight<Flow>((sinon, { rangee }) => ({
    kind: 'choix',
    invite: t('eff.garderLeDestin', { option: dataLabel(rangee.label) }),
    options: ouiOuNon(sinon, { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId, ops: [{ op: 'gainResource', resource: 'fate', amount: -1 }, ...(rangee.ops ?? [])] } }),
  }), EMPTY_FLOW);
  jouerFlowEntier(runFlow(get, set, offres, t('eff.recompenseDeDestin'), { heroId }));
}

/** Les héros que paie, sans la porter, l'Ambition `ambition` que `porteur` est le premier à accomplir, morts et partis
 *  compris (`Jeu.etapesFranchies`), si sa sorte le dit (`commune`) : ceux de sa compagnie à qui la sorte n'est pas ouverte,
 *  quand tous les autres, vivants, l'ont à leur carnet. DPG 22 l.67 */
function payesEnCommun(s: Jeu & CatalogueDeLaPartie, ambition: Ambition, porteur: PorteurDObjectif | undefined): Combatant[] {
  const cat = catalogueDu(s);
  const coeur = coeurDeLaPartie(cat);
  const sorte = sorteDe(ambition, s, porteur);
  if (!sorte.coeurs[coeur]?.commune || !porteur || !('heros' in porteur)) return [];
  const compagnie = porteurDuFlow(s, porteur.heros)?.compagnie ?? s.compagnieDuGroupe;
  const vivants = effectifDeLaCompagnie(s, compagnie).filter((h) => h.kind === 'heros' && recoitEnPropre(h) && !h.dead);
  const siens = vivants.filter((h) => sorteOuverte(sorte, coeur, contexteDuPorteur(s, { heros: h.id }), cat));
  const autresPorteurs = siens.map((h) => ({ heros: h.id })).filter((p) => !duPorteur(porteur)({ porteur: p }));
  const premier = !s.etapesFranchies.some((f) => f.porteur && !duPorteur(porteur)(f) && ambition.etapes.some((e) => e.id === f.id) && ambitionAccomplie(s, ambition, f.porteur));
  const auCarnetDeTous = autresPorteurs.every((p) => ambitionsDuPorteur(s, p).some((a) => a.ambition.id === ambition.id));
  return premier && auCarnetDeTous ? vivants.filter((h) => !siens.includes(h)) : [];
}

/** Joue à `h` les ops que l'Ambition `ambition` lui vaut au moment `moment`, sous son édition ; ses Hommes de main ont leur
 *  part de ses PX (`crediterLesPx`), et un Point de Destin reçu peut s'échanger (`proposerLesOptions`). LDB 75 l.11 ; CRB 101 l.17 ; MyEdO/game#7318 */
function recompenserLeHeros(get: Get, set: Set, ambition: Ambition, h: Combatant, moment: 'auProgres' | 'auSolde'): void {
  const cat = catalogueDu(get());
  const ops = sousLeCoeurDe(sorteDe(ambition, get(), { heros: h.id }), h, cat)?.[moment];
  if (!ops) return;
  jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops, label: t(`ambition.${moment}`, { titre: ambition.titre }) }], undefined, undefined, { heroId: h.id }));
  if (ops.some((o) => o.op === 'gainResource' && o.resource === 'fate' && o.amount > 0)) proposerLesOptions(get, set, h.id);
}

/** `h` a-t-il un joueur, qui recevra à son prochain héros ce que `h` lui laisse. */
const peutTransmettre = (s: Jeu, h: Combatant): boolean => estPersonnageJoueur(h) && joueurDe(s.succession, h.id) !== undefined;

/** La part des PX gagnés par `h` qui revient au prochain héros de son joueur. LDB 05 l.800, l.842 ; DPG 22 l.73 */
const partDuSuccesseur = (h: Combatant): number => Math.floor((h.xpGagnes ?? 0) / 2);

export const GENRES_D_ETAPE = ['choixDeRetraite'] as const;

/** Ouvre au joueur de `h` le choix que valent les Ambitions `ambitions` accomplies ensemble : ce qu'elles rapportent, ou la
 *  retraite. LDB 05 l.797-800, l.839-842 */
function proposerLaRetraite(get: Get, set: Set, h: Combatant, ambitions: readonly Ambition[]): void {
  const cat = catalogueDu(get());
  const gains = ambitions.flatMap((a) => recompensesDeLAmbition(h, sorteDe(a, get(), { heros: h.id }), cat).accomplissement).map(texteDuGain).join(' · ');
  pushStep(set, () => choiceStep({
    id: `retraite-${h.id}-${ambitions.map((a) => a.id).join('-')}`,
    kind: GENRES_D_ETAPE[0],
    label: t('retraite.titre', { nom: nomDe(h), titres: ambitions.map((a) => t('retraite.accomplie', { titre: a.titre })).join(', ') }),
    actorId: h.id,
    options: [
      { key: 'continuer', label: t('retraite.continuer'), detail: gains },
      { key: 'retraite', label: t('retraite.partir'), detail: t('retraite.part', { px: partDuSuccesseur(h) }) },
    ],
    defaultChoice: 'continuer',
    meta: { ambitionIds: ambitions.map((a) => a.id) },
    survitAuCombat: true,
  }), purposeDeLaCascadeEnCours);
}

/** Joue le choix de `proposerLaRetraite` : les récompenses, ou le départ, sa part de PX due au prochain héros de son joueur ;
 *  rien pour un héros mort entre-temps, ou déjà à la retraite. */
function trancherLaRetraite(get: Get, set: Set, step: CascadeStep): void {
  const s = get();
  const h = membreParId(s, garanti(step.actorId, step.id, 'héros du choix de retraite'));
  if (!h || h.dead || h.retraite) return;
  if (step.chosen === 'retraite') {
    set((etat) => ecrireActeur(etat, h.id, (x) => ({ ...x, retraite: true as const })));
    transmettre(get, set, h, 'retraite', partDuSuccesseur(h));
    return;
  }
  for (const id of garanti(step.meta?.ambitionIds, step.id, 'Ambitions du choix de retraite'))
    recompenserLeHeros(get, set, garanti(ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).get(id), id, 'Ambition de la partie'), h, 'auSolde');
}

/** Ouvre au joueur de `h`, sorti par `sortie`, son droit à `px` PX pour son prochain héros, et le dit au journal. */
function transmettre(get: Get, set: Set, h: Combatant, sortie: 'retraite' | 'mort', px: number): void {
  set((s) => ({ succession: ouvrirLeDroit(s.succession, h.id, { don: 'px', px }) }));
  get().ecrireAuJournal(entreeDePiste({ genre: 'succession', sortie, heros: { id: h.id, nom: nomDe(h) }, px }));
}

/** Les achats du Talent `id` par `h`, un par spécialisation. */
const achatsDuTalent = (h: Combatant, id: string) => h.talents.filter((x) => x.talentId === id);

/** Chaque défunt (`defuntsDesJoueurs`) à qui s'offrait une sorte d'Ambition qui le dit (`retenueAuDeces`) laisse, une fois, sa
 *  part de PX au prochain héros de son joueur, moins ce que retient chacune de ses Ambitions encore en cours, de celles du
 *  groupe et de ses achats d'un Talent qui y compte (`talents`), sans descendre sous zéro ; et ses Ambitions en cours qu'un
 *  parent reprend (`repriseParUnParent`). DPG 22 l.73 ; DPG 21 l.39-49 ; MyEdO/game#7318 */
export function transmettreDesDefunts(get: Get, set: Set): void {
  const s = get();
  const cat = catalogueDu(s);
  const coeur = coeurDeLaPartie(cat);
  for (const h of defuntsDesJoueurs(s)) {
    if (joueurDe(s.succession, h.id) === undefined || s.succession.droits.some((d) => d.don === 'px' && d.sortantId === h.id)) continue;
    const deSonVivant = { ...s, ...ecrireActeur(s, h.id, (x) => ({ ...x, dead: false })) };
    const cc = contexteDuPorteur(deSonVivant, { heros: h.id });
    const siennes = collectionDuCatalogue('sortesDAmbition', cat).filter((x) => x.portee === 'heros' && x.coeurs[coeur]?.retenueAuDeces !== undefined && sorteOuverte(x, coeur, cc, cat));
    if (!siennes.length) continue;
    const enCours = [{ heros: h.id }, undefined].flatMap((p) => ambitionsDuPorteur(s, p)).filter(({ enPile }) => enPile.length > 0);
    const desTalents = siennes.flatMap(({ coeurs }) => (coeurs[coeur]?.talents ?? []).map(({ talent }) => (coeurs[coeur]?.retenueAuDeces ?? 0) * achatsDuTalent(h, talent.id).reduce((n, x) => n + x.times, 0)));
    const retenu = [...enCours.map(({ sorte }) => sorte.coeurs[coeur]?.retenueAuDeces ?? 0), ...desTalents].reduce((n, x) => n + x, 0);
    transmettre(get, set, h, 'mort', Math.max(0, partDuSuccesseur(h) - retenu));
    const reprises = ambitionsDuPorteur(s, { heros: h.id }).filter(({ sorte, enPile }) => enPile.length > 0 && sorte.coeurs[coeur]?.repriseParUnParent).map(({ ambition }) => ambition.id);
    if (reprises.length) set((etat) => ({ succession: ouvrirLeDroit(etat.succession, h.id, { don: 'ambitions', nom: nomDe(h), ambitions: reprises }) }));
  }
}

/** Offre une fois au prochain héros du joueur d'un défunt les Ambitions de ce dernier que reprend un parent
 *  (`DroitDeSuccession`), celles du moins dont la sorte lui est ouverte et qu'aucun fait n'a réglées depuis : est-il de sa famille ? DPG 22 l.73 */
export function proposerLesReprises(get: Get, set: Set): void {
  const cat = catalogueDu(get());
  const coeur = coeurDeLaPartie(cat);
  for (const droit of get().succession.droits) {
    if (droit.don !== 'ambitions' || droit.offerte || droit.successeurId === undefined) continue;
    const s = get();
    const heros = membreParId(s, droit.successeurId);
    if (!heros) continue;
    set({ succession: { ...s.succession, droits: s.succession.droits.map((d) => (d === droit ? { ...droit, offerte: true as const } : d)) } });
    const cc = contexteDuPorteur(s, { heros: heros.id });
    const ambitions = droit.ambitions.map((id) => garanti(ambitionsDeLaPartie(s.campaignNarratif, cat).get(id), id, 'Ambition de la partie')).filter((a) => sorteOuverte(sorteDe(a, s, { heros: heros.id }), coeur, cc, cat) && !!cc && !a.etapes.every((e) => e.quand && evalCondition(e.quand, cc, cat)));
    if (!ambitions.length) continue;
    const heritage = flowFromEffects(ambitions.map((a) => ({ type: 'poserAmbition' as const, ambitionId: a.id })));
    jouerFlowEntier(runFlow(get, set, {
      kind: 'choix', options: ouiOuNon(heritage),
      invite: dataLabel(t('reprise.invite', { nom: nomDe(heros), sortant: droit.nom, titres: ambitions.map((a) => t('retraite.accomplie', { titre: a.titre })).join(', ') })),
    }, t('reprise.titre'), { heroId: heros.id }));
  }
}

/** Paie à chaque héros debout du groupe la victoire notable `abattus` sur la Cible de chacun de ses achats d'un Talent qui
 *  tient lieu d'Ambition (`talents`) : au moins `victoire-notable` abattus visés par héros engagé. DPG 21 l.47-49 */
export function payerLesVictoires(get: Get, set: Set): void {
  const { battle, party } = get();
  if (!battle) return;
  const cat = catalogueDu(get());
  const abattus = abattusParLeGroupe(battle.combatants, true, cat);
  const engages = battle.combatants.filter((c) => c.kind === 'heros' && c.patron === undefined);
  const seuil = Math.max(1, Math.ceil(Number(regle('victoire-notable', cat)) * engages.length));
  for (const h of party.filter((x) => !x.dead && engages.some((c) => c.id === x.id))) {
    for (const { talent, victoire } of collectionDuCatalogue('sortesDAmbition', cat).flatMap((x) => sousLeCoeurDe(x, h, cat)?.talents ?? [])) {
      for (const { spec } of achatsDuTalent(h, talent.id)) {
        const cible = spec === undefined ? undefined : ciblePsyLue(spec, cat);
        if (!cible || abattusVises(abattus, cible, cat).length < seuil) continue;
        const surUneTribu = selonCible(cible, { groupe: (id) => !!entreeDe('groups', id, cat)?.tribu, individu: () => false });
        const px = (surUneTribu ? victoire.pxSurUneTribu : undefined) ?? victoire.px;
        jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: [{ op: 'px', amount: px }], label: refLabel('talents', { id: talent.id, spec }, undefined, cat) }], undefined, undefined, { heroId: h.id }));
      }
    }
  }
}

export const TABLES = {
  appliers: { choixDeRetraite: trancherLaRetraite } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;

/** Consigne hors interlude l'Ambition `ambition` de `porteur`, à sa sorte (`sorteDe`), accomplie ou perdue (`Jeu.ambitionsSoldees`). LSS 48 l.39 */
export function consignerLeSolde(get: Get, set: Set, ambition: Ambition, porteur: PorteurDObjectif | undefined, perdue?: true): void {
  if (!get().interlude) set((s) => ({ ambitionsSoldees: [...s.ambitionsSoldees, { ambition: ambition.id, sorte: sorteDe(ambition, s, porteur).id, ...(perdue ? { perdue } : {}) }] }));
}

/** Consigne chaque objectif atteint de `soldes` qui est l'étape d'une Ambition que son porteur n'a pas franchie
 *  (`Jeu.etapesFranchies`) ; la dernière accomplit l'Ambition (`ambitionAccomplie`), que chaque héros payé (`herosPayes`,
 *  `payesEnCommun`) reçoit aussitôt (`recompenserLeHeros`), ou qui lui ouvre, une fois pour toutes celles du passage, le choix de la retraite si
 *  sa sorte le permet (`retraite`) et s'il a un joueur (`peutTransmettre`).
 *  LDB 05 l.795-800, l.837-842 ; CRB 017 l.25, l.70 ; MyEdO/game#7315 ; MyEdO/game#7318 */
export function franchirLesEtapes(get: Get, set: Set, soldes: readonly Pick<Objective, 'id' | 'porteur'>[]): void {
  const auChoix = new Map<string, Ambition[]>();
  for (const { id, porteur } of soldes) {
    const s = get();
    const cat = catalogueDu(s);
    const ambition = [...ambitionsDeLaPartie(s.campaignNarratif, cat).values()].find((a) => a.etapes.some((e) => e.id === id));
    if (!ambition || s.etapesFranchies.some((f) => memeCleDObjectif(f, { id, porteur }))) continue;
    set({ etapesFranchies: [...s.etapesFranchies, { id, ...(porteur ? { porteur } : {}) }] });
    if (!ambitionAccomplie(get(), ambition, porteur)) continue;
    consignerLeSolde(get, set, ambition, porteur);
    for (const h of [...herosPayes(s, porteur), ...payesEnCommun(get(), ambition, porteur)]) {
      if (sousLeCoeurDe(sorteDe(ambition, s, { heros: h.id }), h, cat)?.retraite && peutTransmettre(s, h)) auChoix.set(h.id, [...(auChoix.get(h.id) ?? []), ambition]);
      else recompenserLeHeros(get, set, ambition, h, 'auSolde');
    }
  }
  for (const [id, ambitions] of auChoix) proposerLaRetraite(get, set, garanti(membreParId(get(), id), id, 'héros payé'), ambitions);
}

/** Lève chez les héros `ids` l'effet qui rend la Chance corruptrice le temps d'une séance (`ActiveEffect.fortuneCorruptrice`).
 *  CRB 070 l.203 */
function leverLaChanceCorruptrice(get: Get, set: Set, ids: readonly string[]): void {
  const leves: Applique = [];
  set((s) => ecrireActeur(s, ids, (h) => {
    if (!h.activeEffects?.some((e) => e.fortuneCorruptrice)) return h;
    const heros = structuredClone(h);
    leves.push(...removeActiveEffects(heros, (e) => !!e.fortuneCorruptrice, leves, catalogueDu(get())).map((e) => finDEffet(heros, e)));
    return heros;
  }));
  if (leves.length) journaliser(get, set, leves, 'information');
}

/** Une séance s'achève (Effet `sessionEnd`, récap de chapitre, ouverture d'un interlude) : la partie et chaque
 *  héros de la compagnie du groupe, réserve comprise, dont une Ambition a avancé depuis la dernière touchent son progrès
 *  (`auProgres`), une fois quand plusieurs ont avancé ; leurs étapes soldées se consomment, la Chance corruptrice se lève
 *  (`leverLaChanceCorruptrice`), puis la Chance de la
 *  compagnie se restaure (`restaurerLaFortune`), moins ce que coûte à chaque héros ce qu'il a pris au-delà de ses places
 *  depuis la dernière séance (`Jeu.ambitionsPrises`). Deux fins à la même minute (récap, puis interlude) closent la même
 *  séance : la seconde redoit ce que la première a clos, et rien de plus. LDB 05 l.793-841 ; LDB 17 l.41 ; CRB 017 l.23 ;
 *  CRB 076 l.73 ;
 *  DPG 22 l.45 ; MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7315 ; MyEdO/game#7318 */
export function terminerLaSeance(get: Get, set: Set): void {
  const heros = membresDeLaCompagnieDuGroupe(get()).filter((h) => h.kind === 'heros').map((h) => h.id);
  const porteurs = [undefined, ...heros.map((id) => ({ heros: id }))];
  for (const porteur of porteurs) {
    const avancees = ambitionsDuPorteur(get(), porteur).filter(({ soldees }) => soldees.length > 0);
    if (!avancees.length) continue;
    for (const h of herosPayes(get(), porteur)) recompenserLeHeros(get, set, avancees[0].ambition, h, 'auProgres');
    const soldees = avancees.flatMap((a) => a.soldees);
    set((s) => ({ objectifsSoldes: s.objectifsSoldes.filter((o) => !(o.issue === undefined && soldees.some((e) => memeCleDObjectif(o, { id: e.id, porteur })))) }));
  }
  leverLaChanceCorruptrice(get, set, heros);
  get().restaurerLaFortune();
  const { gameTime, ambitionsPrises } = get();
  const dues = porteurs.flatMap((porteur) => {
    const siennes = ambitionsPrises.filter(duPorteur(porteur));
    const deLaMinute = siennes.filter((p) => p.fin === gameTime);
    return deLaMinute.length ? deLaMinute : siennes.filter((p) => p.fin === undefined);
  });
  if (!dues.length) return;
  set({ ambitionsPrises: ambitionsPrises.map((p) => (dues.includes(p) ? { ...p, fin: gameTime } : p)) });
  const entrees = porteurs.flatMap((porteur): EntreeDuJournal[] => {
    const chance = dues.filter(duPorteur(porteur)).reduce((n, p) => n + (p.chance ?? 0), 0);
    const heros = porteur && chance ? membreParId(get(), porteur.heros) : undefined;
    if (!heros) return [];
    const paye = structuredClone(heros);
    const fait = varierLaReserve(paye, 'fortune', -chance);
    set((s) => ecrireActeur(s, heros.id, (h) => ({ ...h, fortune: paye.fortune })));
    return fait ? [entreeDeFait(paye, fait)] : [];
  });
  if (entrees.length) get().ecrireAuJournal(entrees);
}
