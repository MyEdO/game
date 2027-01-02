/**
 * LES GAGES (MyEdO/game#5222) : la semaine d'un membre engagé à gages (`Combatant.gages`), que sa compagnie lui paie
 * sans qu'il cotise (`payerLesGagesDuHeros`) à chaque semaine franchie de l'entretien, son départ impayé (`laisserPartirLeSalarie`) ou,
 * détaché, son retour à sa compagnie (`transfererLeReserviste`), et le Test de Commandement du meneur à l'ouverture d'une
 * rencontre marquée dangereuse (`EncounterDef.dangereuse`), dont l'échec marque la semaine ; et la Conscience
 * professionnelle de tout employé, à gages ou d'une compagnie de l'IA : le sédentaire qui ne voyage pas, le travail bâclé
 * en rencontre. LDB 75 l.5, l.7 ;
 * CRB 101 l.13 ; AA 74 l.186-206 ; MyEdO/game#7018
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine, semainesCompletes } from '../engine/clock';
import {
  contratDe,
  francTireur,
  rationDe,
  conscienceDe,
} from '../engine/gages';
import { joursALaTable } from '../engine/provisions';
import { actorStatus } from '../engine/social';
import { coutDUnJour } from '../engine/trainDeVie';
import { entreeDeFait, faitDeGages } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { fromBrass, toBrass, type Money } from '../engine/money';
import type { Combatant } from '../engine/types';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { payerLesGagesDuHeros } from './bourseFlow';
import { porteursDuPot, type EtatDesRangs } from './lieutenants';
import {
  compagnieDeLaPlace,
  herosPlaces,
  membresDeLaCompagnieDuGroupe,
  placeDuHeros,
  sedentairesParmi,
  type VoyageursDuTrajet,
} from './compagnies';
import { applyEffects } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import type { CombatHook } from './combatHooks';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { ecrireActeur, meneurDeboutDuMonde } from './monde/combatants';
import { laisserPartirLeSalarie, transfererLeReserviste } from './compositionDuGroupe';
import { composeRollLabel } from './libellesDeJet';
import { idDansLaSequence, monoStep, openRoll, ouvrirLEtape } from './rollSeam';
import { type RollRequest } from './jetMonte';
import { conditionsTenues } from './soldeDuJet';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entrepris } from './gardesDuTest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const PAIE_DOUBLE = 'paieDouble';
const ORDRE_A_L_ENGAGE = 'ordreALEngage';

/** LDB 75 l.7 ; AA 74 l.203 */
export const COMMANDEMENT = { skill: { id: 'commandement' } } as const satisfies RollRequest['test'];

/** Les vivants à gages parmi `heros`. */
const vivantsAGages = (heros: readonly Combatant[]): Combatant[] => heros.filter((h) => h.gages && !h.dead);

/** Le contrat de `h` à son Statut (`contratDe`), et à ce qu'on lui a promis (`Combatant.gages`). PUR. LDB 75 l.5 ; CRB 101 l.13 */
export const contratDeLEngage = (h: Combatant, cat: Catalogue): ReturnType<typeof contratDe> => contratDe(h, actorStatus(h, cat), cat, h.gages?.promis);

/** La semaine de gages de `h` (`contratDeLEngage`). PUR. LDB 75 l.5 ; CRB 101 l.13 */
const semaineDeGages = (h: Combatant, cat: Catalogue): Money => contratDeLEngage(h, cat).semaine;

/** Les gages d'une semaine des vivants à gages parmi `heros`, en sous. PUR. */
const sommeDesGages = (heros: readonly Combatant[], cat: Catalogue): number => vivantsAGages(heros).reduce((somme, h) => somme + toBrass(semaineDeGages(h, cat)), 0);

/** Les gages d'une semaine que la compagnie du groupe de `s` doit à ses membres vivants à gages, réserve comprise. PUR.
 *  LDB 75 l.5 */
export function gagesDuGroupe(s: Parameters<typeof membresDeLaCompagnieDuGroupe>[0] & Partial<CatalogueDeLaPartie>): Money {
  return fromBrass(sommeDesGages(membresDeLaCompagnieDuGroupe(s), catalogueDu(s)));
}

/** Le tour de campagne paie-t-il le gîte et le couvert de chaque compagnie (`ReglageDuTour.giteEtCouvert`), les jours que ses
 *  sacs ne tiennent pas (`joursSurLesSacs`). PUR. MyEdO/game#7129 ; MyEdO/game#7875 ; MyEdO/game#5215 */
export const repasPayes = (s: Pick<Jeu, 'reglageDuTour'>): boolean => s.reglageDuTour?.giteEtCouvert !== undefined;

/** Les jours que la table des `membres` tient sur ses sacs (`joursALaTable`), et que sa bourse ne paie pas (`repasPayes`) ; 0 si nul n'y a faim. PUR. MyEdO/game#5215 */
export function joursSurLesSacs(membres: readonly Combatant[], cat: Catalogue): number {
  const jours = joursALaTable(membres, cat);
  return Number.isFinite(jours) ? jours : 0;
}

/** Ce que la bourse commune de la compagnie du groupe de `s` perd en une semaine quand le tour paie ses repas (`repasPayes`) : ceux de ses
 *  vivants (`coutDUnJour`), aux jours que leurs sacs ne tiennent pas (`joursSurLesSacs`), et les gages de qui ne porte pas cette bourse (`porteursDuPot`), ou les mange (`rationDe`) ; `null` ailleurs. PUR. LDB 58 l.36 ; LDB 75 l.5 ; MyEdO/game#7875 */
export function fraisDeLaSemaine(s: EtatDesRangs & Pick<Jeu, 'reglageDuTour'>): { repas: Money; gages: Money } | null {
  if (!repasPayes(s)) return null;
  const cat = catalogueDu(s), membres = membresDeLaCompagnieDuGroupe(s), pot = porteursDuPot(s, membres);
  const repas = membres.filter((h) => !h.dead).reduce((somme, h) => somme + coutDUnJour(h, cat), 0) * Math.max(0, joursParSemaine(cat) - joursSurLesSacs(membres, cat));
  return { repas: fromBrass(repas), gages: fromBrass(sommeDesGages(membres.filter((h) => !pot.includes(h) || rationDe(h, cat)), cat)) };
}
/** La somme de ces frais (`fraisDeLaSemaine`). PUR. */
export function coutDeLaSemaine(s: Parameters<typeof fraisDeLaSemaine>[0]): Money | null {
  const frais = fraisDeLaSemaine(s);
  return frais && fromBrass(toBrass(frais.repas) + toBrass(frais.gages));
}

/** Le franc-tireur `h` sans renouvellement (`FrancTireur`) est-il au terme de son service : sa compagnie s'est battue
 *  depuis son engagement (fait `issue`, `engages`). PUR. MyEdO/game#5215 */
const auTermeDeSonService = (s: Pick<JeuDuNoyau, 'faitsDuTour' | 'catalogue'>, h: Combatant): boolean =>
  !!francTireur(h, s.catalogue)?.sansRenouvellement && s.faitsDuTour.some(({ fait }) => fait.genre === 'issue' && !!fait.engages?.some((e) => e.id === h.id));

/** L'employeur debout du groupe engagé : son meneur parmi les membres qui ne sont pas à gages. */
const employeurDebout = ({ party, meneurChoisi }: Pick<Jeu, 'party' | 'meneurChoisi'>, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined =>
  meneurDeboutDuMonde({ party: party.filter((h) => !h.gages), meneurChoisi }, cat);

/** Les `voyageurs` prennent la route : leurs sédentaires (`sedentairesParmi`) quittent leur compagnie. AA 74 l.197 */
export function laisserLesSedentaires(get: Get, set: Set, voyageurs: VoyageursDuTrajet): void {
  const partis = sedentairesParmi(get(), voyageurs).map((h) => laisserPartirLeSalarie(get, set, h, 'voyage'));
  if (partis.length) get().ecrireAuJournal(partis, voyageurs === 'groupe' ? get().compagnieDuGroupe : voyageurs.compagnie);
}

/** Les semaines de gages dues à `h` au terme de la semaine `semaine`, sa semaine dangereuse comptée double. LDB 75 l.5, l.7 */
const semainesDues = ({ gages }: Combatant, semaine: number): number =>
  (gages && semaine > gages.payeeJusqua ? semaine - gages.payeeJusqua + (gages.dangereuse ? 1 : 0) : 0);

/** Les membres du groupe de `s` à qui des gages seront dus d'ici à `jours` jours, leur semaine à tous et ce total. PUR. LDB 75 l.5 ; MyEdO/game#7976 */
export function gagesAVenir(s: Pick<Jeu, 'party' | 'gameTime'> & Partial<CatalogueDeLaPartie>, jours: number): { noms: string[]; semaine: Money; total: Money } {
  const cat = catalogueDu(s), semaine = semainesCompletes(dayIndex(s.gameTime) + jours, cat);
  const dus = vivantsAGages(s.party).filter((h) => semainesDues(h, semaine) > 0 && toBrass(semaineDeGages(h, cat)) > 0);
  return {
    noms: dus.map(nomDe), semaine: fromBrass(sommeDesGages(dus, cat)),
    total: fromBrass(dus.reduce((somme, h) => somme + toBrass(semaineDeGages(h, cat)) * semainesDues(h, semaine), 0)),
  };
}

/** Règle les gages de chaque membre vivant à gages de chaque compagnie, pour les semaines franchies jusqu'au jour `jour`
 *  depuis la dernière payée, plus une semaine pour la semaine marquée dangereuse : sa compagnie les lui paie de la cotisation
 *  qui le paie (`payerLesGagesDuHeros`), chaque bourse débitée et la sienne créditée, sauf de qui mange les siens (`rationDe`), dites au journal, ou il part,
 *  impayé, sans succession, comme le franc-tireur au terme de son service (`auTermeDeSonService`). Le détaché impayé (`Combatant.gages`) ne part pas : il rentre à la compagnie d'où il est
 *  détaché (`transfererLeReserviste`), et si elle le refuse, il reste, ses semaines dues. Hors combat seulement : les
 *  semaines franchies en combat se règlent à l'entretien suivant. Rend les faits du journal, chacun de la compagnie qui paie,
 *  ou de celle du groupe pour un de ses détachés.
 *  LDB 75 l.5, l.7 ; CRB 101 l.13 ; MyEdO/game#7018 (maison) */
export function reglerLesGages(get: Get, set: Set, jour: number): { entree: EntreeDuJournal; compagnie: IdDeCompagnie }[] {
  if (get().battle) return [];
  const semaine = semainesCompletes(jour, get().catalogue);
  const faits: { entree: EntreeDuJournal; compagnie: IdDeCompagnie }[] = [];
  for (const { id } of herosPlaces(get())) {
    const place = placeDuHeros(get(), id);
    const gages = place?.heros.gages;
    if (!place || !gages || place.heros.dead) continue;
    const semaines = semainesDues(place.heros, semaine);
    if (!semaines) continue;
    const compagnie = compagnieDeLaPlace(get(), place), duGroupe = get().compagnieDuGroupe;
    const dire = (...entrees: EntreeDuJournal[]) => faits.push(...entrees.map((entree) => ({ entree, compagnie: gages.detacheDe === duGroupe ? duGroupe : compagnie })));
    const montant = fromBrass(toBrass(semaineDeGages(place.heros, get().catalogue)) * semaines);
    const recu = rationDe(place.heros, get().catalogue) ? fromBrass(0) : montant;
    const paye = auTermeDeSonService(get(), place.heros) ? null : payerLesGagesDuHeros(get, set, compagnie, id, montant, recu);
    if (!paye) {
      const origine = gages.detacheDe;
      if (origine === undefined) dire(laisserPartirLeSalarie(get, set, place.heros, 'impaye'));
      else if (transfererLeReserviste(get, set, id, origine, false) === null) dire(entreeDeFait(place.heros, faitDeGages(place.heros, 0, 'impaye')));
      continue;
    }
    const { dangereuse: _payee, ...contrat } = gages;
    set((s) => ecrireActeur(s, id, (h) => ({ ...h, gages: { ...contrat, payeeJusqua: semaine } })));
    dire(...paye);
  }
  return faits;
}

/** Marque la semaine dangereuse pour les membres à gages du groupe engagé. LDB 75 l.7 */
const marquerLaSemaine = (get: Get, set: Set): void => {
  const ids = vivantsAGages(get().party).map((h) => h.id);
  set((s) => ecrireActeur(s, ids, (h) => (h.gages ? { ...h, gages: { ...h.gages, dangereuse: true } } : h)));
};

/** Le Test de Commandement de l'employeur (`employeurDebout`) à l'entrée d'un membre à gages du groupe engagé dans une
 *  rencontre dangereuse ; sans employeur debout, la semaine se marque. LDB 75 l.7 */
const testDuDanger: CombatHook = {
  id: 'gages-rencontre-dangereuse',
  phase: 'onCombatStart',
  run: ({ get, set, battle, audience = [] }) => {
    if (!battle.dangereuse || !vivantsAGages(get().party).some((h) => audience.some((c) => c.id === h.id))) return;
    const meneur = employeurDebout(get(), get().catalogue);
    if (!meneur) return marquerLaSemaine(get, set);
    openRoll(get, set, { side: { actorId: meneur.id }, actionLabel: t('gages.danger'), test: COMMANDEMENT, difficulty: 'intermediaire', stake: combatStakeRef('combat-gages-danger', undefined, get().catalogue) }, PAIE_DOUBLE);
  },
};

/** L'employé `id` de la rencontre bâcle son travail jusqu'à sa fin, au modificateur de sa Conscience professionnelle.
 *  AA 74 l.203-206 */
function bacler(get: Get, set: Set, id: string): void {
  const bacle = conscienceDe(placeDuHeros(get(), id)?.heros.conscience, get().catalogue)?.bacle;
  if (bacle) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: id, ops: [{ op: 'effetDurable', effet: 'travail-bacle', finDeRencontre: true, passive: [{ op: 'testMod', amount: bacle.mod }] }] }], undefined, undefined, { heroId: id }));
}

/** L'employeur debout de la compagnie `compagnie` dans la rencontre `battle` : son meneur parmi ses membres engagés que
 *  personne n'emploie. AA 74 l.203-206 */
function employeurEnRencontre(s: Jeu, battle: BattleState, compagnie: IdDeCompagnie, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const siens = battle.combatants.filter((c) => {
    const place = c.gages || c.conscience !== undefined ? undefined : placeDuHeros(s, c.id);
    return place && compagnieDeLaPlace(s, place) === compagnie;
  });
  return meneurDeboutDuMonde({ party: siens, meneurChoisi: s.meneurChoisi }, cat);
}

/** À son entrée dans une rencontre, chaque employé d'une compagnie engagée que sa Conscience professionnelle fait bâcler
 *  (`conscienceDe`, `bacle`) : sans ordre, sous un Test de Commandement de son employeur (`employeurEnRencontre`) ; sans
 *  lui, chacun. AA 74 l.203-206 */
const travailEnRencontre: CombatHook = {
  id: 'gages-conscience-professionnelle',
  phase: 'onCombatStart',
  run: ({ get, set, battle, audience = [] }) => {
    const cat = get().catalogue;
    for (const h of audience) {
      const bacle = conscienceDe(h.conscience, cat)?.bacle;
      const place = bacle && placeDuHeros(get(), h.id);
      if (!bacle || !place) continue;
      const employeur = employeurEnRencontre(get(), battle, compagnieDeLaPlace(get(), place), cat);
      if (!employeur) bacler(get, set, h.id);
      else if (bacle.ordre) {
        const etape = monoStep({
          id: idDansLaSequence(get, ORDRE_A_L_ENGAGE, 'test'), kind: ORDRE_A_L_ENGAGE, label: composeRollLabel(undefined, t('gages.ordre', { name: nomDe(h) }), {}, cat), actor: employeur,
          difficulty: bacle.ordre, ligne: { test: COMMANDEMENT, whenHolds: conditionsTenues(get()) }, stake: combatStakeRef('travail-bacle', undefined, cat), meta: { choiceTargetId: h.id },
        }, cat);
        if (etape) ouvrirLEtape(get, set, etape, refLabel('skills', COMMANDEMENT.skill, undefined, cat));
      }
    }
  },
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [PAIE_DOUBLE, ORDRE_A_L_ENGAGE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test raté marque la semaine en cours dangereuse pour les membres à gages du groupe engagé. LDB 75 l.7 */
    [PAIE_DOUBLE]: (get, set, step) => {
      if (step.result && !step.result.success) marquerLaSemaine(get, set);
      return {};
    },
    /** Le Test raté laisse l'engagé visé bâcler son travail. AA 74 l.203 */
    [ORDRE_A_L_ENGAGE]: entrepris((get, set, step) => {
      if (step.result && !step.result.success) bacler(get, set, garanti(step.meta?.choiceTargetId, step.id, 'engagé visé'));
      return {};
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [testDuDanger, travailEnRencontre],
} satisfies FragmentDeTables;
