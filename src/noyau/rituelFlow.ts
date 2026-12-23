/**
 * RITUEL hors combat — `ouvrirLeRituel` paie son début (composants, sacrifice), puis joue sa boucle en étapes de cascade :
 * focaliser (`etapeDeFocalisation`), incanter (`castSpell`), ou renoncer. L'Incantation aboutie joue les effets du Sort
 * (`applyCast`) ; toute autre fin, ses conséquences (`SpellData.ritual.echec`). VDM 02 l.361-393, l.777
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { SpellData } from '../data';
import { dataLabel } from '../data/schemas/dataLabel';
import { dureeEnJours } from '../engine/clock';
import { groupMatch } from '../engine/groups';
import { ACTIVITE_NI_MODS, arcaneDomainsOf, canCastFromGrimoire, casterTalents, rituelJouable } from '../engine/grimoire';
import { entreeDIncantation, focusDRExpectation, niRestantAFocaliser, niSansFocalisation } from '../engine/magic';
import { isOutOfAction } from '../engine/conditions';
import type { CastingNumberMod } from '../engine/castingNumber';
import { spellOps, type Flow } from '../engine/flowCore';
import type { RaisonDuRefus } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { possessionLabel, profilDeLaBete, type Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { refusDeFocalisation } from './actionRegistry';
import { payerLePrix, refusDuPrix, resoudreLePrix, type PrixResolu } from './bourseFlow';
import { cloturer, comptePorteursDeSuite, drainPendingLog, MAIN_RENDUE, refusDeLaBranche } from './combatEffects';
import { castSpell, effectiveSpellOf, etapeDeFocalisation, refusDuLancer } from './combatFlow';
import { runCombatFlow } from './combat/triggeredTest';
import { journaliser } from './combatLog';
import type { Jeu } from './etat';
import { animauxDuHeros } from './dressageDInterlude';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { actorIn, porteurParId } from './monde/combatants';
import { laBeteHorsRencontre } from './monde/spawn';
import type { Cloture, RituelEnCours, Suite } from './pendings';
import { choiceStep, idDansLaSequence, openSequence, type ChoiceSpec } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { objetASpecialiser } from './verdictsDInterlude';

type EtatDuRituel = Jeu & Partial<CatalogueDeLaPartie>;

/** Les composants du Rituel `sort`, en prix que paie son lanceur `lanceur`. VDM 02 l.385 */
const composantsDuRituel = (s: Jeu, lanceur: Combatant, sort: SpellData): PrixResolu =>
  resoudreLePrix(s, { montant: { brass: 0 }, objets: sort.ritual?.composants ?? [], payeur: 'heros' }, lanceur.id);

/** Le Trait dont le Rituel `sort` lie la bête qu'il vise (op `lierLaBete`). ADE3 70 l.23 */
const traitDuLien = (sort: SpellData): string | undefined =>
  spellOps(sort.effects, 'target').flatMap((o) => (o.op === 'lierLaBete' ? [o.trait.id] : []))[0];

/** Les bêtes de `lanceur` du Groupe que vise le Rituel `sort`, là où il se tient, chacune avec ce qui la lui refuse.
 *  ADE3 70 l.7, l.17 */
export function betesDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData): { bete: Possession & { nature: 'bete' }; refus?: RaisonDuRefus }[] {
  const cat = catalogueDu(s);
  const appris = sort.ritual?.beteEnHarmonie?.id;
  const harmonie = appris && entreeDe('traits', appris, cat)?.harmonie;
  if (!harmonie) return [];
  const lien = traitDuLien(sort);
  return animauxDuHeros(s, lanceur).filter((bete) => groupMatch(harmonie.groupe.id, laBeteHorsRencontre(bete, cat).groups ?? [], cat)).map((bete) => {
    const animal = dataLabel(possessionLabel(bete, cat));
    const portes = new Set(profilDeLaBete(bete, cat).traits.map((x) => x.id));
    if (lien && portes.has(lien)) return { bete, refus: { motif: 'rituelBeteDejaLiee', animal, trait: { id: lien } } };
    const manque = [harmonie.prerequis.id, appris].find((id) => !portes.has(id));
    if (manque) return { bete, refus: { motif: 'rituelBeteSansTrait', animal, trait: { id: manque } } };
    const enHarmonie = bete.harmonie?.avec === lanceur.id && bete.harmonie.jours >= dureeEnJours(harmonie.duree, cat);
    return enHarmonie ? { bete } : { bete, refus: { motif: 'rituelBeteSansHarmonie', animal, qui: nomDe(lanceur) } };
  });
}

/** La cible du Rituel `sort` de `lanceur` : le héros `cibleId`, ou `lanceur` ; quand il vise une bête, la bête `cibleId`, ou la
 *  seule que rien ne refuse. ADE3 70 l.17 */
export function cibleDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, cibleId?: string): { cible: Combatant } | { refus: RaisonDuRefus } {
  if (!sort.ritual?.beteEnHarmonie) {
    const cible = cibleId === undefined ? lanceur : s.party.find((c) => c.id === cibleId);
    return cible ? { cible } : { refus: { motif: 'cibleAbsente', id: cibleId! } };
  }
  const betes = betesDuRituel(s, lanceur, sort);
  if (!betes.length) return { refus: { motif: 'rituelSansBete', sort: { id: sort.id }, qui: nomDe(lanceur) } };
  const libres = betes.filter((b) => !b.refus);
  const choisie = cibleId !== undefined ? betes.find((b) => b.bete.uid === cibleId) : libres.length > 1 ? undefined : libres[0] ?? betes[0];
  if (!choisie) return { refus: cibleId === undefined ? { motif: 'choixAFaire', choix: 'animal' } : { motif: 'cibleAbsente', id: cibleId } };
  return choisie.refus ? { refus: choisie.refus } : { cible: laBeteHorsRencontre(choisie.bete, catalogueDu(s)) };
}

/** Les modificateurs du NI du Rituel `sort` de `lanceur` : entre deux aventures, celui de l'Activité ; puis, par bête vivante
 *  qui lui est liée, où qu'elle soit, celui que le Rituel déclare (`niParBeteLiee`). VDM 02 l.777 ; ADE3 70 l.23 */
export function niModsDuRituel(s: EtatDuRituel, lanceur: Pick<Combatant, 'id'>, sort: SpellData, entreDeuxAventures = false): CastingNumberMod[] {
  const parBete = sort.ritual?.niParBeteLiee;
  const lien = traitDuLien(sort);
  const liees = parBete && lien ? s.possessions.filter((p) =>
    p.nature === 'bete' && !p.destroyed && p.ownerId === lanceur.id && profilDeLaBete(p, catalogueDu(s)).traits.some((x) => x.id === lien)) : [];
  return structuredClone([...(entreDeuxAventures ? ACTIVITE_NI_MODS : []), ...liees.map(() => parBete!)]);
}

/** Refus d'accomplir le Rituel `sort` de `lanceur` sur la cible `cibleId` (`cibleDuRituel`), `null` s'il s'ouvre : verdict UNIQUE des verbes de magie hors
 *  combat et de l'Activité, lu avant toute dépense. VDM 02 l.361-393, l.777 ; combat : `4e/magie#rituels-liste-vdm` */
export function refusDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, cibleId?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const nomme = { sort: { id: sort.id } };
  if (s.battle) return { motif: 'rituelEnCombat', ...nomme };
  if (isOutOfAction(lanceur, cat)) return { motif: 'unableToAct' };
  const grimoire = canCastFromGrimoire(lanceur, sort, cat);
  if (!grimoire && !lanceur.spells?.includes(sort.id)) return { motif: 'rituelNonAppris', ...nomme };
  if (sort.cn == null) return { motif: 'rituelNoFormula', ...nomme };
  if (!rituelJouable(sort)) return { motif: 'rituelNonJouable', ...nomme };
  const visee = cibleDuRituel(s, lanceur, sort, cibleId);
  if ('refus' in visee) return visee.refus;
  return refusDuLancer({ ...s, catalogue: cat }, lanceur, visee.cible, sort, grimoire)
    ?? refusDuPrix(s, composantsDuRituel(s, lanceur, sort))
    ?? refusDeLaBranche(sort.ritual?.sacrifice, lanceur, cat);
}

/** Les Domaines de `lanceur` que le Rituel `sort` admet et auxquels se lie l'objet qu'il donne, dans l'ordre de ses Talents ;
 *  vide quand il n'en donne pas. VDM 02 l.381 ; VDM 12 l.48 */
function domainesDuRituel(lanceur: Combatant, sort: SpellData, cat: Catalogue): string[] {
  if (!sort.effects || objetASpecialiser(sort.effects, cat)?.specsSource !== 'arcaneDomains') return [];
  const admis = arcaneDomainsOf(sort, cat);
  return casterTalents(lanceur, cat).flatMap((x) => (x.kind === 'arcane' && x.spec && (!admis || admis.includes(x.spec)) ? [x.spec] : []));
}

/** Ouvre le Rituel `sort` de `lanceur`, que `refusDuRituel` a jugé : sa réserve de Focalisation vidée, ses composants puis son
 *  sacrifice payés, sa boucle. `entreDeuxAventures` : son NI d'Activité (`niModsDuRituel`). VDM 02 l.385-389, l.777 */
export function ouvrirLeRituel(get: Get, set: Set, lanceur: Combatant, sort: SpellData, opts: { entreDeuxAventures?: true; cibleId?: string } = {}): void {
  const { catalogue } = get();
  const visee = cibleDuRituel(get(), lanceur, sort, opts.cibleId);
  if ('refus' in visee) throw new Error(`Rituel « ${sort.id} » ouvert sans cible : ${visee.refus.motif}`);
  const [domaine, ...autres] = domainesDuRituel(lanceur, sort, catalogue);
  const rituel: RituelEnCours = {
    lanceurId: lanceur.id, sort: sort.id, cibleId: visee.cible.id,
    ...(canCastFromGrimoire(lanceur, sort, catalogue) ? { grimoire: true } : {}),
    niMods: niModsDuRituel(get(), lanceur, sort, opts.entreDeuxAventures),
    ...(domaine ? { domaine } : {}),
  };
  lanceur.focus = undefined;
  payerLePrix(get, set, composantsDuRituel(get(), lanceur, sort), { entite: { kind: 'sort', id: sort.id } });
  jouerPuis(get, set, garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'), sort, sort.ritual?.sacrifice, [{ verbe: 'poursuivreLeRituel', rituel, etape: autres.length ? 'domaine' : 'tour' }]);
}

/** Joue le Flow `flow` d'un temps du Rituel `sort` de `lanceur` sur `cible`, puis `suite`, du bon côté de ce qu'il a ouvert (`cloturer`). */
function jouerPuis(get: Get, set: Set, lanceur: Combatant, sort: SpellData, flow: Flow | undefined, suite: Suite, cible: Combatant = lanceur): void {
  const avant = comptePorteursDeSuite(get());
  if (flow) runCombatFlow({ get, set, target: cible, caster: lanceur, label: sort.label }, flow);
  journaliser(get, set, drainPendingLog(get, set).map((e) => e.entree), 'sort', { actorId: lanceur.id });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, suite);
}

/** Ouvre le choix `spec` du lanceur du Rituel `rituel`, dans la séquence de son Incantation. */
function ouvrirLeChoix(get: Get, set: Set, rituel: RituelEnCours, spec: Pick<ChoiceSpec, 'kind' | 'label' | 'options' | 'defaultChoice'>): void {
  const step = choiceStep({ ...spec, id: idDansLaSequence(get, spec.kind, 'combat'), actorId: rituel.lanceurId, icon: 'mecanique/invocation', meta: { rituel, differeLaSuite: true } });
  if (step) openSequence(get, set, { title: t('step.incantation'), icon: 'mecanique/invocation', purpose: 'combat', steps: [step] });
}

/** Un tour de la boucle du Rituel `sort`, `lu` à son NI : focaliser, incanter, ou renoncer. Sans joueur, focaliser tant qu'il
 *  reste un NI à focaliser que son Test approche. VDM 02 l.129-141 */
function ouvrirLeTour(get: Get, set: Set, lanceur: Combatant, cible: Combatant, sort: SpellData, lu: SpellData, rituel: RituelEnCours): void {
  const cat = get().catalogue;
  const focaliser = refusDeFocalisation(lanceur, lu, cat);
  const incanter = refusDuLancer(get(), lanceur, cible, sort, !!rituel.grimoire);
  const avance = !focaliser && niRestantAFocaliser(lanceur, lu, cat, rituel.niMods) > 0 && (focusDRExpectation(lanceur, lu, cat) ?? 0) > 0;
  ouvrirLeChoix(get, set, rituel, {
    kind: 'tourDuRituel',
    label: t('step.tourDuRituel', { sort: dataLabel(sort.label), ni: niSansFocalisation(lu, lanceur, cat, rituel.niMods), dr: lanceur.focus?.dr ?? 0 }),
    options: [
      { key: 'focaliser', label: t('opt.rituel.focaliser'), ...(focaliser ? { refus: focaliser } : {}) },
      { key: 'incanter', label: t('opt.rituel.incanter'), ...(incanter ? { refus: incanter } : {}) },
      { key: 'renoncer', label: t('opt.renoncer') },
    ],
    defaultChoice: avance ? 'focaliser' : incanter ? 'renoncer' : 'incanter',
  });
}

/** Le Rituel reprend à l'étape `c.etape` ; son lanceur hors d'état (`isOutOfAction` : valeur maison, #6925) ou sa cible
 *  perdue le fait échouer, une Focalisation refusée rouvre son tour. L'échec vide sa Focalisation et joue ses
 *  conséquences. VDM 02 l.129-141, l.391 */
function poursuivreLeRituel(get: Get, set: Set, c: Extract<Cloture, { verbe: 'poursuivreLeRituel' }>): void {
  const { rituel } = c;
  const { catalogue: cat } = get();
  const lanceur = actorIn(get(), rituel.lanceurId);
  if (!lanceur) return;
  const sort = garanti(entreeDe('spells', rituel.sort, cat), rituel.sort, 'Rituel');
  const cible = porteurParId(get(), rituel.cibleId);
  if (c.etape === 'echec' || !cible || isOutOfAction(lanceur, cat)) {
    lanceur.focus = undefined;
    journaliser(get, set, [entreeDIncantation(lanceur, sort, { id: 'rituelEchoue' })], 'sort', { actorId: lanceur.id });
    return jouerPuis(get, set, lanceur, sort, sort.ritual?.echec, [], cible);
  }
  if (c.etape === 'domaine') {
    return ouvrirLeChoix(get, set, rituel, {
      kind: 'domaineDuRituel', label: t('step.domaineDuRituel', { sort: dataLabel(sort.label) }), defaultChoice: rituel.domaine,
      options: domainesDuRituel(lanceur, sort, cat).map((id) => ({ key: id, label: dataLabel(garanti(entreeDe('domains', id, cat), id, 'Domaine').label) })),
    });
  }
  const lu = garanti(effectiveSpellOf({ spellId: sort.id, ...rituel }, cat), sort.id, 'Rituel');
  if (c.etape === 'tour' || refusDeFocalisation(lanceur, lu, cat)) return ouvrirLeTour(get, set, lanceur, cible, sort, lu, rituel);
  const step = etapeDeFocalisation(get, lanceur, lu, rituel);
  if (step) openSequence(get, set, { title: t('fenetre.focalisation'), purpose: 'combat', steps: [step] });
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['tourDuRituel', 'domaineDuRituel'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Un geste que l'état refuse depuis l'ouverture du tour le rouvre. Focaliser joue d'abord l'épreuve du Round
     *  (`ritual.chaqueRound`). VDM 02 l.391, l.418 */
    tourDuRituel: (get, set, step, lanceur) => {
      const rituel = garanti(step.meta?.rituel, step.id, 'Rituel en cours');
      if (!lanceur) return {};
      const { catalogue: cat } = get();
      const sort = garanti(entreeDe('spells', rituel.sort, cat), rituel.sort, 'Rituel');
      const cible = porteurParId(get(), rituel.cibleId);
      const reprendre = (etape: 'tour' | 'echec') => poursuivreLeRituel(get, set, { verbe: 'poursuivreLeRituel', rituel, etape });
      if (step.chosen === 'renoncer' || !cible) reprendre('echec');
      else if (isOutOfAction(lanceur, cat) || (step.chosen === 'incanter' ? refusDuLancer(get(), lanceur, cible, sort, !!rituel.grimoire) : refusDeFocalisation(lanceur, sort, cat))) reprendre('tour');
      else if (step.chosen === 'incanter') castSpell(get, set, lanceur, cible, rituel.sort, !!rituel.grimoire, rituel);
      else jouerPuis(get, set, lanceur, sort, sort.ritual?.chaqueRound, [{ verbe: 'poursuivreLeRituel', rituel, etape: 'focalisation' }]);
      return {};
    },
    domaineDuRituel: (get, set, step) => {
      const rituel = garanti(step.meta?.rituel, step.id, 'Rituel en cours');
      poursuivreLeRituel(get, set, { verbe: 'poursuivreLeRituel', rituel: { ...rituel, domaine: step.chosen }, etape: 'tour' });
      return {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { poursuivreLeRituel },
} satisfies FragmentDeTables;
