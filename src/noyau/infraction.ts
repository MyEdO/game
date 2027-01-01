/**
 * LA PORTE D'INFRACTION (MyEdO/game#7680) : le geste d'un prêtre qui enfreindrait un commandement reconnu de son dieu attend
 * qu'il renonce ou persiste. Persister note son consentement et rejoue le geste ; ses Points de Péché tombent à l'acte
 * accompli (`sourceDeLaFoi`, `noyau/triggeredEffects.ts`). LDB 40 l.25-31
 */
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import {
  cleDeConscience,
  cleDuConsentement,
  gesteAccompliEnConscience,
  oublierLesGestesEnConscience,
  portDe,
  type FaitAccompli,
  type LaissezPasser,
  type SansChoix,
} from '../engine/actesReconnus';
import {
  commandementsTrahis,
  culteDe,
  gardesDesCommandements,
  gesteFerme,
  infractionsDuGeste,
  portDeLaForme,
  reprouve,
  type CommandementReconnu,
} from '../engine/magic';
import { cadenceAuto } from '../engine/cadence';
import { conjureFormOptions } from '../engine/conjuredWeapons';
import { entreeDeRefus } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { opIsDamage, opIsHostileControl } from '../engine/polariteDesOps';
import { spellOpsVisees } from '../engine/flowCore';
import { campOf } from '../engine/relations';
import { choixDuLancement, toucheApresSaPose } from '../engine/spellRange';
import { estJete } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { pluriel, t } from '../i18n';
import { garanti } from '../lib/garanti';
import { jouerPourLIA } from './piloteDeCascade';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { pushStep } from './cascade';
import { journaliser } from './combatLog';
import { denouerLeCoupRetenu } from './combat/porterLeCoup';
import { etapeDeConscience } from './combat/protection';
import { chainStep } from './enchainerEtape';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { aiDriven, withActingSeat } from './netOwnership';
import { auteurDeLActe } from './mount';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { CoupRetenu, SortDuCoup } from './pendings/gels';
import type { GesteRetenu } from './pendings/cloture';
import { refuserGeste } from './refusVisible';
import { choiceStep, idDansLaSequence, openSequence, ouvrirLEtape } from './rollSeam';
import { surfaceDeLEtape } from './surfaceDesJets';
import { siegeDe, tenuParUnHumain } from './sieges';
import { spellAffinity } from '../engine/polariteDesOps';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

// eslint-disable-next-line murs/marques -- #7680 : l'unique cast de la marque — délivrer le laissez-passer EST le corps de métier de la porte (cf. JSDoc de `LaissezPasser`).
const delivrer = (motif: 'franchie' | SansChoix): LaissezPasser => motif as LaissezPasser;

/** Le laissez-passer d'un geste qui n'est pas un choix, pour la raison `raison`. */
export const sansChoix = (raison: SansChoix): LaissezPasser => delivrer(raison);

/** Le geste rejoué est-il en train de se jouer (`rejouer`) ? */
let auRejeu = false;

/** Les commandements que `faits` enfreindraient, chacun une fois, la clé de ce que `c` y consentirait. */
function infractionsDesFaits(c: Combatant, faits: readonly FaitAccompli[], now: number, cat: Catalogue): { commandement: CommandementReconnu; consentement: string }[] {
  const dieu = culteDe(c, cat);
  return dieu === undefined ? [] : faits.flatMap((fait) => infractionsDuGeste(c, dieu, fait, now, cat)
    .map((commandement) => ({ commandement, consentement: cleDuConsentement(commandement.cle, fait.victime) })));
}

/** `faits` enfreindraient-ils un commandement reconnu du dieu de `c` ? LDB 40 l.25-31 */
export const enfreint = (c: Combatant, faits: readonly FaitAccompli[], now: number, cat: Catalogue): boolean => infractionsDesFaits(c, faits, now, cat).length > 0;

/** Le dieu que `faits` trahiraient et les Points de Péché qu'ils vaudraient, `null` sans commandement enfreint. LDB 40 l.31 */
export function avertissementDInfraction(c: Combatant, faits: readonly FaitAccompli[], now: number, cat: Catalogue): { dieu: string; peche: number } | null {
  const commandements = distincts(infractionsDesFaits(c, faits, now, cat));
  return commandements.length ? { dieu: nomDuDieu(commandements, cat), peche: pecheDe(commandements) } : null;
}

/** Ce qu'annonce l'option qui accomplit un geste enfreignant `commandements`. LDB 40 l.25-31 */
const detailDesCommandements = (commandements: readonly CommandementReconnu[], cat: Catalogue): string =>
  t('infraction.persister.detail', { dieu: nomDuDieu(commandements, cat), commandements: commandements.map((k) => k.label).join(' ; '), n: pecheDe(commandements), s: pluriel(pecheDe(commandements)) });

/** Les options d'une fenêtre où `c` choisit, dont `engageantes` accomplissent `faits` : elles annoncent le commandement
 *  enfreint et son prix, et le défaut passe à `sinon`. La prendre vaut consentement (`consentir`). LDB 40 l.25-31 */
export function choixAverti<O extends { key: string; detail?: string }>(s: Jeu, c: Combatant, choix: { options: O[]; defaultChoice?: string }, engageantes: readonly string[], faits: readonly FaitAccompli[], sinon: string | undefined, cat: Catalogue): { options: O[]; defaultChoice?: string } {
  const commandements = distincts(infractionsAConsentir(c, faits, s.gameTime, cat));
  if (!commandements.length) return choix;
  const averti = detailDesCommandements(commandements, cat);
  return {
    options: choix.options.map((o) => (engageantes.includes(o.key) ? { ...o, detail: [o.detail, averti].filter(Boolean).join(' ') } : o)),
    defaultChoice: choix.defaultChoice !== undefined && engageantes.includes(choix.defaultChoice) ? sinon : choix.defaultChoice,
  };
}

/** `c` consent à ce que `faits` enfreindraient, annoncé par la fenêtre qu'il vient de trancher (`choixAverti`). LDB 40 l.25-31 */
export function consentir(c: Combatant, faits: readonly FaitAccompli[], now: number, cat: Catalogue): void {
  const infractions = infractionsAConsentir(c, faits, now, cat);
  if (infractions.length) c.infractionsConsenties = [...c.infractionsConsenties ?? [], ...infractions.map((i) => i.consentement)];
}

/** Les infractions de `faits` auxquelles `c` n'a pas consenti. */
const infractionsAConsentir = (c: Combatant, faits: readonly FaitAccompli[], now: number, cat: Catalogue): ReturnType<typeof infractionsDesFaits> =>
  infractionsDesFaits(c, faits, now, cat).filter((i) => !c.infractionsConsenties?.includes(i.consentement));

const distincts = (infractions: readonly { commandement: CommandementReconnu }[]): CommandementReconnu[] =>
  [...new Map(infractions.map(({ commandement }) => [commandement.cle, commandement])).values()];
const pecheDe = (commandements: readonly CommandementReconnu[]): number => commandements.reduce((n, k) => n + k.peche, 0);
const nomDuDieu = ([premier]: readonly CommandementReconnu[], cat: Catalogue): string => refLabel('gods', { id: premier.dieu }, undefined, cat);

/** Retire de `acteurId` tous ses consentements. LDB 40 l.25-31 */
export const retirerLesConsentements = (get: Get, set: SetFn, acteurId: string): void => {
  let retires = false;
  const ecriture = ecrireActeur(get(), acteurId, (h) => {
    if (!h.infractionsConsenties) return h;
    retires = true;
    return { ...h, infractionsConsenties: undefined };
  });
  if (retires) set(ecriture);
};

/** Un joueur choisit-il lui-même pour `c`, quelle que soit la cadence : un siège humain le tient, et la machine ne joue pas son tour ? */
const choisitLuiMeme = (s: Jeu, c: Combatant): boolean => tenuParUnHumain(s, c.id) && !(s.battle && aiDriven(s, c));

/** Ce que retient une porte : un geste du joueur, qu'elle rejoue, ou un coup, qu'elle rend à son cours (`rendreLeCoup`). */
type Reprise = GesteRetenu | CoupRetenu;
/** Ce que rend la porte au lieu d'un laissez-passer : `null` à un geste ; à un coup, s'il attend ou s'il est perdu, ce que son
 *  site joue (`coupNonParti`). */
type Refuse<R> = R extends CoupRetenu ? SortDuCoup : null;
const refuser = <R extends Reprise | undefined>(reprise: R, sort: SortDuCoup): Refuse<R> => (reprise && 'mode' in reprise ? sort : null) as Refuse<R>;
const repriseDe = (reprise: Reprise): Pick<CascadeStepMeta, 'geste' | 'coupRetenu'> => ('verbe' in reprise ? { geste: reprise } : { coupRetenu: reprise });

/** Joue `etape`, que retient `reprise`, sur sa fenêtre : à la suite du coup que joue la séquence de combat ; devant l'étape où
 *  un geste joué au milieu d'une séquence du combat, ou un sort jeté, la trouve arrêtée ; sinon seule (`ouvrir`). */
function ouvrirLaPorte(get: Get, set: SetFn, reprise: Reprise | undefined, etape: CascadeStep, ouvrir: () => void): void {
  const { battle, pendingCascade } = get();
  if (reprise && 'mode' in reprise && reprise.mode !== 'incantation' && purposeDeLaCascadeEnCours(get()) === 'combat') pushStep(set, etape, 'combat');
  else if (battle && pendingCascade) pushStep(set, etape, pendingCascade.purpose, { avantLeCurseur: true });
  else ouvrir();
}

/** Le laissez-passer du geste de `porteur`, acte de `c` (`auteurDeLActe`), qui accomplirait `faits` ; à défaut `Refuse`, s'il attend son choix, quand ils enfreignent un
 *  commandement auquel il n'a pas consenti et qu'un joueur choisit pour lui (`choisitLuiMeme`), ou un Test de Conscience
 *  (`franchirLaConscience`). `reprise` part ou se perd au choix ; `enchaine` : la suite d'un même geste. Hors combat, un
 *  consentement ne vaut que pour le geste rejoué et sa suite. LDB 40 l.25-31 ; LDB 41 l.76 */
export function franchirLaPorte<R extends Reprise>(get: Get, set: SetFn, porteur: Combatant, faits: readonly FaitAccompli[], reprise: R, { enchaine }: { enchaine?: true } = {}): LaissezPasser | Refuse<R> {
  const s = get();
  const { catalogue: cat, battle } = s;
  const c = auteurDeLActe(battle, porteur, cat);
  if (refuseParLaConscience(get, set, c, faits)) return refuser(reprise, 'perdu');
  const vaut = battle || auRejeu || enchaine;
  if (!vaut) retirerLesConsentements(get, set, c.id);
  const infractions = (vaut ? infractionsAConsentir : infractionsDesFaits)(c, faits, s.gameTime, cat);
  if (!infractions.length || !choisitLuiMeme(s, c)) return franchirLaConscience(get, set, c, faits, { reprise, enchaine });
  const commandements = distincts(infractions);
  const step = choiceStep({
    id: idDansLaSequence(get, 'infraction'), kind: 'infraction', label: t('fenetre.infraction'), actorId: c.id,
    options: [
      { key: 'renoncer', label: t('infraction.renoncer'), detail: t('infraction.renoncer.detail') },
      { key: 'persister', label: t('infraction.persister'), detail: detailDesCommandements(commandements, cat) },
    ],
    // Le pilote de la cadence Auto prend le défaut d'un choix : sans défaut, il le laisse au joueur (`combatAuto`).
    ...(cadenceAuto() ? {} : { defaultChoice: 'renoncer' }),
    stakeRule: { category: 'gods', id: commandements[0].dieu },
    meta: { ...repriseDe(reprise), consentements: infractions.map((i) => i.consentement) },
  });
  if (step) ouvrirLaPorte(get, set, reprise, step, () => void openSequence(get, set, { title: t('fenetre.infraction'), purpose: 'test', steps: [step] }));
  return refuser(reprise, 'attend');
}

/** Le geste de `c` est-il fermé (`gesteFerme`) : le Test d'une garde qu'il porte a déjà échoué contre ce que `faits`
 *  trahirait ? Le refus se dit, sans nouveau Test : à l'écran du joueur qui a choisi (`choisitLuiMeme`), sinon au journal. LDB 41 l.76 ; CRB 066 l.77 */
function refuseParLaConscience(get: Get, set: SetFn, c: Combatant, faits: readonly FaitAccompli[]): boolean {
  const { catalogue: cat, gameTime, battle } = get();
  const auteur = porteurParId(get(), c.id) ?? c;
  const garde = gardesDesCommandements(auteur).find(({ dieu }) => gestesTrahis(auteur, dieu, faits, cat).some((cle) => gesteFerme(auteur, cle, gameTime, cat)));
  if (!garde) return false;
  const raison: RaisonDuRefus = { motif: 'gesteFerme', qui: nomDe(auteur), culte: { id: garde.dieu }, jusqua: battle ? 'tour' : 'jour' };
  if (choisitLuiMeme(get(), auteur)) refuserGeste(get, set, raison);
  else journaliser(get, set, [entreeDeRefus(raison)], 'information', { actorId: auteur.id });
  return true;
}

/** Le dieu de `c` retient-il un geste ordonné que nul joueur n'a choisi, et qui accomplirait `faits` (`enfreint`) ? Le refus se
 *  lit au journal. Qui contourne une cible de lui-même lit `enfreint`. LDB 40 l.25-31 */
export function refuseParSonDieu(get: Get, set: SetFn, c: Combatant, faits: readonly FaitAccompli[]): boolean {
  const [infraction] = infractionsDesFaits(c, faits, get().gameTime, get().catalogue);
  if (!infraction) return false;
  journaliser(get, set, [entreeDeRefus({ motif: 'gesteFerme', qui: nomDe(c), culte: { id: infraction.commandement.dieu } })], 'information', { actorId: c.id });
  return true;
}

/** Ce que `faits`, accomplis par `c`, trahiraient du dieu `dieu`, par clé (`cleDuConsentement`). */
const gestesTrahis = (c: Combatant, dieu: string, faits: readonly FaitAccompli[], cat: Catalogue): string[] =>
  faits.flatMap((fait) => commandementsTrahis(c, dieu, fait, cat).map((k) => cleDuConsentement(k.cle, fait.victime)));

/** Le laissez-passer du geste de `c` qui accomplirait `faits` ; à défaut `Refuse`, s'il attend un Test de Conscience ou l'a raté : ils
 *  trahissent un commandement d'un dieu qui le garde (`gardesDesCommandements`), prêtre ou non. Une fenêtre
 *  retient `reprise`, qui part ou se perd à l'issue du Test ; sans fenêtre, le geste suit son cours.
 *  LDB 41 l.76 ; CRB 066 l.77 */
export function franchirLaConscience<R extends Reprise | undefined = undefined>(get: Get, set: SetFn, c: Combatant, faits: readonly FaitAccompli[], { reprise, enchaine }: { reprise?: R; enchaine?: true } = {}): LaissezPasser | Refuse<R> {
  const { catalogue: cat, battle } = get();
  const auteur = auteurDeLActe(battle, porteurParId(get(), c.id) ?? c, cat);
  if (refuseParLaConscience(get, set, auteur, faits)) return refuser(reprise as R, 'perdu');
  if (!enchaine) oublierLesGestesEnConscience(auteur);
  for (const garde of gardesDesCommandements(auteur)) {
    if (enchaine && gesteAccompliEnConscience(auteur, garde.dieu)) continue;
    const dus = faits.filter((fait) => commandementsTrahis(auteur, garde.dieu, fait, cat).length && !auteur.infractionsConsenties?.includes(cleDeConscience(garde.dieu, fait.victime)));
    if (!dus.length) continue;
    const meta = { consentements: dus.map(({ victime }) => cleDeConscience(garde.dieu, victime)), gestesFermes: gestesTrahis(auteur, garde.dieu, dus, cat) };
    const etape = etapeDeConscience(get, auteur, garde, meta);
    if (!etape) continue;
    if (surfaceDeLEtape(get, etape) !== 'I') {
      const retenue = reprise ? garanti(etapeDeConscience(get, auteur, garde, { ...meta, ...repriseDe(reprise) }), etape.id, 'Test de Conscience du geste retenu') : etape;
      ouvrirLaPorte(get, set, reprise, retenue, () => void ouvrirLEtape(get, set, retenue, t('fenetre.conscience')));
      return refuser(reprise as R, 'attend');
    }
    const jouee = ouvrirLEtape(get, set, etape, t('fenetre.conscience'))?.find((s) => s.id === etape.id);
    if (!jouee || !estJete(jouee.result) || !jouee.result.success) return refuser(reprise as R, 'perdu');
  }
  return delivrer('franchie');
}

/** Le sort `spell` de `lanceur` s'en prend-il à `cible` : `spellAffinity`, et, quand il vise tout le monde, une opposition ou une
 *  op hostile à qui n'est pas de son camp. Un sort bienfaisant jamais. LDB 40 l.25-31 */
export function sortSEnPrendA(lanceur: Combatant, cible: Combatant, spell: EntreeDuDataset<'spells'>, cat: Catalogue): boolean {
  const vise = spellAffinity(spell, cat);
  if (vise !== 'tout') return vise === 'ennemi';
  return campOf(cible) !== campOf(lanceur)
    && (!!spell.opposed || spellOpsVisees(spell.effects, 'target').some((op) => opIsDamage(op) || opIsHostileControl(op, cat)));
}

/** Ce que `spell`, lancé par `lanceur` sur `cibles`, accomplirait : s'en prendre à celles qu'il attaque (`sortSEnPrendA`), sauf s'il ne touche qu'après sa pose (`toucheApresSaPose`), et
 *  prendre l'arme qu'il se donne (`grantWeapon`), à la forme `forme` ; `aChoisir`, seulement si toutes les formes, et tous
 *  les effets de son choix de lancement (`choixDuLancement`), qui lui sont offerts sont réprouvés. LDB 40 l.25-31 ; LDB 41 l.76 */
export function faitsDuSort(lanceur: Combatant, cibles: readonly Combatant[], spell: EntreeDuDataset<'spells'>, cat: Catalogue, forme: string | undefined): FaitAccompli[] {
  const auChoix = forme === 'aChoisir' ? choixDuLancement(spell.effects) : undefined;
  if (auChoix) {
    const parOption = auChoix.noeud.options.map((o) => faitsDuSort(lanceur, cibles, { ...spell, effects: auChoix.sous(o.flow) as typeof spell.effects }, cat, forme));
    return parOption.every((faits) => faits.some((f) => reprouve(lanceur, f, cat))) ? parOption[0] : [];
  }
  const ops = [...(cibles.some((c) => c.id === lanceur.id) ? spellOpsVisees(spell.effects, 'target') : []), ...spellOpsVisees(spell.effects, 'caster')];
  return [
    ...(toucheApresSaPose(spell.effects) ? [] : cibles).filter((c) => sortSEnPrendA(lanceur, c, spell, cat)).map(agressionDe),
    ...ops.flatMap((o) => {
      if (o.op !== 'grantWeapon') return [];
      if (!('chooseForm' in o && o.chooseForm)) return [portDe([{ trappingId: o.objet?.id, subType: o.subType?.id }])];
      const formes = conjureFormOptions(lanceur, cat, o.formesDe);
      if (forme !== 'aChoisir') return [portDeLaForme(garanti(formes.find((f) => f.weapon === forme), spell.id, 'forme de l’arme invoquée'))];
      const ports = formes.map(portDeLaForme);
      return ports.every((port) => reprouve(lanceur, port, cat)) ? ports.slice(0, 1) : [];
    }),
  ];
}

/** S'en prendre à `victime`. */
export const agressionDe = (victime: Combatant): FaitAccompli => ({ trigger: 'onAgression', victime });

/** Joue `geste` au siège qui tient `acteurId`, ou au nom de l'IA qui le conduit, ses consentements retenus ; hors combat, ils s'effacent avec le verbe, sauf
 *  s'il attend la fenêtre qu'il vient d'ouvrir. */
export function rejouer(get: Get, set: SetFn, acteurId: string, { verbe, args }: GesteRetenu): void {
  const jouer = (): void => (get()[verbe] as (...a: unknown[]) => void)(...args);
  const acteur = porteurParId(get(), acteurId);
  auRejeu = true;
  try {
    if (acteur && get().battle && aiDriven(get(), acteur)) jouerPourLIA(get, acteurId, jouer);
    else withActingSeat(siegeDe(get(), acteurId), jouer);
  } finally {
    auRejeu = false;
  }
  const s = get();
  if (!s.battle && !s.pendingCascade) retirerLesConsentements(get, set, acteurId);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['infraction'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LDB 40 l.25-31 */
    infraction: (get, set, step) => {
      const persiste = step.chosen === 'persister';
      const acteurId = garanti(step.actorId, step.id, 'prêtre averti');
      const { geste, coupRetenu, consentements } = step.meta ?? {};
      if (persiste) set(ecrireActeur(get(), acteurId, (c) => ({ ...c, infractionsConsenties: [...new Set([...c.infractionsConsenties ?? [], ...garanti(consentements, step.id, 'consentements de la porte')])] })));
      if (coupRetenu) return denouerLeCoupRetenu(get, set, step, garanti(porteurParId(get(), acteurId), step.id, 'prêtre averti'), persiste);
      if (persiste) chainStep(get, () => rejouer(get, set, acteurId, garanti(geste, step.id, 'geste retenu')));
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
