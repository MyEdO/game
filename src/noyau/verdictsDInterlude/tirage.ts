import { estDetenu } from '../compagnies';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { CatalogStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { modeleDe, MODELES_DE_PROGRESSION } from '../../engine/modeleDeProgression';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regleActive } from '../../data/schemas/catalogue/catalogue';
import { effectiveTalents } from '../../engine/talentsPossedes';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { effectTableDie, findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import { facesDuDe, findTableEntry } from '../../engine/tables';
import { evalCondition, poserEnjeu, reecrireFlow, tableQuiRemplace } from '../../engine/flowCore';
import type { Flow } from '../../engine/flowCore';
import { reverseRoll } from '../../engine/tests';
import type { ModificateurDIntermede } from '../opsDIntermede';
import { entrepriseDe, entrepriseDuHeros, modificateursDeLEntreprise } from '../entreprises';
import type { EtatDesEntreprises } from '../entreprises';
import { tenantDe } from '../../engine/factions';
import { classesDeCarriere, groupesDe } from '../../engine/groups';
import { RULE_REF } from '../../engine/ruleRefs';
import type { CibleEnVue, CodexTarget } from '../../engine/ruleRefs';
import { entreeDeDonnee } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { conditionCtxDe } from '../bourseFlow';
import type { EtatDesConditions } from '../bourseFlow';
import { garanti } from '../../lib/garanti';
import { dataLabel } from '../../data/schemas/dataLabel';
import { libelleDeLEvenement } from '../codex/mots/noms';
import type { PlayerText } from '../../i18n/playerText';

/** La table d'événements d'intermède `tableId` (`tables.json`), lue à l'appel (une édition au Codex s'y voit). */
export const tableDIntermede = (tableId: string, cat: Catalogue = catalogueDuProcessus()) => findEffectTableById(tableId, cat);

/** La rangée de la table d'intermède `tableId` atteinte par le jet `jet`, borné aux faces de son dé. LDB 22 l.5 ;
 *  CRB 046 l.5 ; CRB 047 l.5 */
export function evenementDuJet(tableId: string, jet: number, cat: Catalogue = catalogueDuProcessus()) {
  const r = findTableEntry(tableDIntermede(tableId, cat).entries, Math.max(1, Math.min(facesDuDe(effectTableDie(tableId, cat)), jet)));
  return { ...r, id: garanti(r.id, tableId, 'id de rangée'), label: garanti(r.label, tableId, 'libellé de rangée') };
}

/** L'enjeu du tirage sur la table d'intermède `tableId` (`enjeu`) : son texte et la règle dont la table est l'outil.
 *  LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 */
export function enjeuDuTirage(tableId: string, cat: Catalogue = catalogueDuProcessus()): CatalogStake {
  const { key } = garanti(tableDIntermede(tableId, cat).stake, tableId, 'enjeu du tirage');
  return { key: { ...key } };
}

/** La conséquence de la rangée `ev` (`consequence`), chacun de ses Tests enjeué à SA rangée (`effectTableRows`) quand
 *  il ne porte pas déjà le sien ; `undefined` sans conséquence. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 */
export function consequenceDeLaRangee(ev: { id?: string; consequence?: Flow }, cat: Catalogue = catalogueDuProcessus()): Flow | undefined {
  if (!ev.consequence) return undefined;
  const enjeu = combatStakeRef('interlude-rangee-test', { entryId: garanti(ev.id, 'rangée à conséquence', 'id de rangée') }, cat);
  return reecrireFlow(ev.consequence, (n) => (n.kind === 'test' ? { ...n, test: poserEnjeu(n.test, enjeu) } : n));
}

type Evenement = ReturnType<typeof evenementDuJet>;
/** Une rangée d'Événement telle qu'un héros la subit, dehors ou en geôle. */
export type EvenementSubi = { ops: readonly GameOp[]; consequence?: Flow } & Partial<Pick<Evenement, 'id' | 'label' | 'enGeole'>>;

/** La rangée d'Événement `ev` telle que la subit un détenu : elle-même quand elle se joue comme dehors, sinon ses
 *  modificateurs d'Activité et ce que la geôle lui fait (`enGeole`). DSLF 093 l.5 */
export function rangeeEnGeole(ev: EvenementSubi): EvenementSubi {
  const { ops, enGeole, consequence: _, ...rangee } = ev;
  if (enGeole?.commeDehors) return ev;
  return { ...rangee, ops: [...ops.filter((o) => o.op === 'modificateurDActivite'), ...enGeole?.ops ?? []], ...(enGeole?.consequence ? { consequence: enGeole.consequence } : {}) };
}

/** L'id de la table d'événements tirée pour `h` dans l'état `s` : celle de son modèle (`ModeleDeProgression.intermede`),
 *  ou la table qui la remplace (`tableQuiRemplace`). LDB 22 l.5 ; CRB 047 l.5 ; Lustria 87 l.7 */
export function tableDuHeros(h: Pick<Combatant, 'progression'>, s: EtatDesConditions): string {
  const tableId = modeleDe(h).intermede.tableDuPersonnage;
  const cat = catalogueDu(s);
  return tableQuiRemplace(collectionDuCatalogue('effectTables', cat), tableId, conditionCtxDe(s), cat) ?? tableId;
}

/** L'accueil que réserve à d'autres Groupes que ceux de `h` (`groupesDe`) la faction qui tient le lieu du groupe
 *  (`accueil`) ; `undefined` : il y est le bienvenu, ou la geôle le retient (`refusDeLaGeole`). PUR. LSS 40 l.7-9 */
function accueilRefuseA(h: Combatant, s: EtatDesConditions) {
  if (estDetenu(s, h.id)) return undefined;
  const { monde } = conditionCtxDe(s);
  const tenant = monde?.lieuEvalue === undefined ? undefined : tenantDe(monde, { lieu: monde.lieuEvalue });
  const cat = catalogueDu(s);
  const faction = tenant && 'faction' in tenant && tenant.faction ? entreeDe('factions', tenant.faction.id, cat) : undefined;
  const accueil = faction?.accueil;
  return accueil && !groupesDe(h, cat).some((g) => accueil.groupes.some((x) => x === g)) ? { faction: faction.id, exceptions: accueil.exceptions } : undefined;
}

/** Le lieu du groupe accueille-t-il `h` (`accueilRefuseA`) ? LSS 40 l.7-11 */
export const accueilliAuLieu = (h: Combatant, s: EtatDesConditions): boolean => accueilRefuseA(h, s) === undefined;

/** La faction dont le lieu n'accueille pas `h`, et les Activités qu'il lui laisse : celles des `exceptions`, sous leur règle ;
 *  `undefined` au lieu qui l'accueille. LSS 40 l.9 */
export function activitesHorsAccueil(h: Combatant, s: EtatDesConditions) {
  const refus = accueilRefuseA(h, s);
  const exceptions = refus?.exceptions;
  return refus && { faction: refus.faction, activites: exceptions && regleActive(exceptions.rule.id, catalogueDu(s)) ? [...exceptions.activites] : [] };
}

/** Les tables d'événements entre lesquelles choisit `h` dans l'état `s` : la sienne (`tableDuHeros`), puis chaque table
 *  qui s'offre au choix contre elle ou contre celle de son modèle (`auChoix`), sa Condition vraie pour lui seul ; une
 *  table au choix ne s'offre plus quand un autre investisseur de son Entreprise en a tiré une cet interlude. Le choix est
 *  jugé au rang de son étape. ADE3 09 l.5 ; Lustria 87 l.7 */
export function tablesOffertes(h: Combatant, s: EtatDesConditions & EtatDesEntreprises & Pick<Jeu, 'interlude'>): string[] {
  const cat = catalogueDu(s);
  const modele = modeleDe(h).intermede.tableDuPersonnage;
  const sienne = tableDuHeros(h, s);
  const ctx = { ...conditionCtxDe(s), party: [h] };
  const auChoix = collectionDuCatalogue('effectTables', cat).filter((table) => table.auChoix);
  const ref = entrepriseDuHeros(s, h.id);
  const dejaTiree = ref !== undefined && Object.keys(entrepriseDe(s, ref)?.investi ?? {}).some((id) => {
    const tiree = id === h.id ? undefined : s.interlude?.perHero[id]?.evenement?.tableId;
    return tiree !== undefined && auChoix.some((table) => table.id === tiree);
  });
  const offertes = dejaTiree ? [] : auChoix.filter((table) => table.auChoix!.tables.some((id) => id === modele || id === sienne) && evalCondition(table.auChoix!.when, ctx, cat));
  return [sienne, ...offertes.map((table) => table.id)];
}

/** Le jet inversé (`reverseRoll`) que l'état `s` offre au héros `heroId` dont le jet d'intermède `roll` est tombé sur la
 *  table `tableId` : une op `inversionDuJet` de cette table le lui permet cet interlude, nul héros ne l'a pris
 *  (`InterludeState.inversion`), et l'inverser change le jet ; `undefined` sinon. Lustria 86 l.100 */
export function inversionOfferte(s: Pick<Jeu, 'interlude'>, heroId: string, tableId: string, roll: number): number | undefined {
  const inverse = reverseRoll(roll);
  const permise = modificateursDuGenre(s, heroId, 'inversionDuJet').some((m) => m.table.id === tableId);
  return permise && s.interlude?.inversion === undefined && inverse !== roll ? inverse : undefined;
}

/** Les tables que tire le groupe après les Événements de l'état `s` (`tirageDuGroupe`) et qu'il n'a pas tirées cet interlude, et
 *  ce que chacune ajoute à son dé : les Ambitions de ses sortes accomplies moins celles que nul n'a accomplies et qui sont
 *  perdues depuis le dernier interlude (`Jeu.ambitionsSoldees`), chacune comptée une fois, dans sa borne. LSS 48 l.39 */
export function tablesDuGroupe(s: Jeu & Partial<CatalogueDeLaPartie>): { tableId: string; mod: number }[] {
  const cat = catalogueDu(s);
  return collectionDuCatalogue('effectTables', cat).flatMap(({ id, tirageDuGroupe }) => {
    if (!tirageDuGroupe || s.interlude?.tablesTirees?.includes(id) || !evalCondition(tirageDuGroupe.when, conditionCtxDe(s), cat)) return [];
    const { modDesAmbitions } = tirageDuGroupe;
    if (!modDesAmbitions) return [{ tableId: id, mod: 0 }];
    const siennes = s.ambitionsSoldees.filter((x) => modDesAmbitions.sortes.some((sorte) => sorte === x.sorte));
    const accomplies = new Set(siennes.filter((x) => !x.perdue).map((x) => x.ambition));
    const perdues = new Set(siennes.filter((x) => x.perdue && !accomplies.has(x.ambition)).map((x) => x.ambition));
    return [{ tableId: id, mod: Math.max(-modDesAmbitions.borne, Math.min(modDesAmbitions.borne, accomplies.size - perdues.size)) }];
  });
}

/** Les ids des tables d'intermède du catalogue `cat`, sans doublon : celles de tous les modèles de progression, et celles
 *  qui en remplacent une (`remplace`) ou s'offrent au choix contre elle (`auChoix`), celles du groupe (`tirageDuGroupe`) et celles des établissements
 *  (`evenementDInterlude`). LDB 22 l.5 ; CRB 046 l.5 ; Lustria 87 l.7 ; ADE3 09 l.5 ; DSLF 060 l.5 ; LSS 48 l.39 */
export const tablesDIntermedeDe = (cat: Catalogue): readonly string[] => [...new Set([
  ...Object.values(MODELES_DE_PROGRESSION).flatMap((m) => [m.intermede.tableDuPersonnage, ...(m.intermede.tableRegionale ? [m.intermede.tableRegionale] : [])]),
  ...collectionDuCatalogue('effectTables', cat).filter((table) => table.remplace || table.auChoix || table.tirageDuGroupe).map((table) => table.id),
  ...collectionDuCatalogue('lieuxServices', cat).flatMap((sorte) => (sorte.evenementDInterlude ? [sorte.evenementDInterlude.table.id] : [])),
  ...collectionDuCatalogue('contacts', cat).map((sorte) => sorte.evenementDInterlude.table.id),
])];

/** La rangée d'intermède qui a posé le modificateur `m`, désignée ; `undefined` hors de toute table d'intermède. LDB 22 l.5 */
export const rangeeDuModificateur = (m: ModificateurDIntermede, cat: Catalogue = catalogueDuProcessus()): CibleEnVue | undefined =>
  m.source !== undefined && tablesDIntermedeDe(cat).some((id) => entreeDe('effectTables', id, cat)?.entries.some((r) => r.id === m.source))
    ? { category: 'effectTableRows', id: m.source } : undefined;

/** L'Événement d'un refus : la rangée qui a posé le modificateur `m`, absente hors de toute table d'intermède. LDB 22 l.5 */
export const evenementDe = (m: ModificateurDIntermede): { evenement?: CodexTarget } => {
  const evenement = rangeeDuModificateur(m);
  return evenement ? { evenement } : {};
};

/** Le libellé de la rangée qui a posé le modificateur `m`, sinon celui de son lot (`label`). LDB 22 l.5 ; MyEdO/game#7489 */
export const libelleDuModificateur = (m: ModificateurDIntermede): PlayerText => {
  const rangee = rangeeDuModificateur(m);
  return !rangee && m.label !== undefined ? dataLabel(m.label) : libelleDeLEvenement(rangee);
};

/** L'entrée du modificateur `m` de la période, `sur` les revenus ou l'argent placé : son pourcentage, ou le gain tiré deux
 *  fois. LDB 22 l.5 ; LDB 23 l.164-170, l.191 ; Salzenmund 71 l.95 */
export const entreeDuModificateur = (m: ModificateurDIntermede & ({ pct: number } | { meilleurDeDeux: true; pct?: undefined }), sur: 'revenus' | 'depots', cat: Catalogue): EntreeDuJournal => {
  const rangee = rangeeDuModificateur(m, cat);
  return entreeDeDonnee(RULE_REF['evenements-d-intermede'], { nature: 'modDeLaPeriode', sur, ...(m.pct === undefined ? { meilleurDeDeux: true } : { pct: m.pct }), ...(rangee ? { rangee } : {}) });
};

/** Les modificateurs de la période qui valent pour le héros : à l'entre-deux `s.interlude` où il est, les siens et ceux
 *  de cet entre-deux, d'un détenu ceux qui modulent une Activité seuls ; puis ceux de son Entreprise (`modificateursDeLEntreprise`), hors entre-deux compris. LECTEUR UNIQUE
 *  de l'état posé par les ops d'intermède. LDB 22 l.5 ; ADE3 09 l.15 ; ADE3 18 l.31 */
export function modificateursDe(s: { interlude: Pick<NonNullable<Jeu['interlude']>, 'perHero' | 'modificateurs'> | null } & Partial<EtatDesEntreprises & Pick<Jeu, 'detenus'>>, heroId: string): ModificateurDIntermede[] {
  const itl = s.interlude;
  const propre = itl?.perHero[heroId];
  const deLEntreprise = s.entreprises ? modificateursDeLEntreprise({ ...s, entreprises: s.entreprises, worldMap: s.worldMap ?? null }, heroId) : [];
  const communs = s.detenus && estDetenu({ detenus: s.detenus }, heroId) ? itl?.modificateurs?.filter((m) => m.op === 'modificateurDActivite') : itl?.modificateurs;
  return [...(itl && propre ? [...(propre.modificateurs ?? []), ...(communs ?? [])] : []), ...deLEntreprise];
}

/** Les modificateurs d'un genre `op` qui valent pour le héros. */
export function modificateursDuGenre<K extends ModificateurDIntermede['op']>(s: Parameters<typeof modificateursDe>[0], heroId: string, op: K): Extract<ModificateurDIntermede, { op: K }>[] {
  return modificateursDe(s, heroId).filter((m): m is Extract<ModificateurDIntermede, { op: K }> => m.op === op);
}

/** Le modificateur vise-t-il la Classe du héros (sans `classes`, toutes), ou celle du métier honnête que montre sa Carrière
 *  (`CareerData.couverture`) ? DSLF 039 l.37-39 */
export const viseLaClasse = (m: { classes?: readonly string[] }, h: Combatant, cat: Catalogue): boolean => {
  if (!m.classes) return true;
  const couverture = entreeDe('careers', h.career, cat)?.couverture;
  if (couverture && !couverture.sauf.some((t) => effectiveTalents(h, cat).some((x) => x.talentId === t.id && x.spec === t.spec))) return m.classes.includes(couverture.class.id);
  const siennes = classesDeCarriere(h, undefined, cat);
  return m.classes.some((c) => siennes.has(c));
};
