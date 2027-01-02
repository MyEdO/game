import { herosDeLInterlude, membreParId } from '../compagnies';
import type { Jeu } from '../etat';
import type { Applique } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { pushStep } from '../cascade';
import { enjeuDuTirage, jouerLaRangee } from '../rangeesDeTable';
import type { CascadeStep } from '../pendings/cascade';
import { conditionCtxDe } from '../bourseFlow';
import { nomDuLieu } from '../worldMap';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import { tableQuiRemplace } from '../../engine/flowCore';
import { marqueDeLaSorte, marquesActives } from '../../engine/croissances';
import { biensDesHeros } from '../developpement';
import { contactsATirer, cleDuContact, ecrireLeContact, sorteDuContact } from '../contacts';
import { contactPresent, contactSuivi, memeContact } from '../../engine/contacts';
import type { Contact, RefDeContact } from '../../engine/contacts';
import { ecrireLEtablissement } from '../marques';
import { deDeLExploitation } from '../exploitations';
import { etablissementDe } from '../../engine/factions';
import { tableDIntermede, tablesOffertes, tablesDuGroupe } from '../verdictsDInterlude/tirage';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import type { Combatant } from '../../engine/types';
import { modeleDe } from '../../engine/modeleDeProgression';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { choiceStep} from '../rollSeam';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entreeDeDonnee } from '../../engine/journal';
import { INTERLUDE_PURPOSE } from './budget';
import { jouerLEvenement } from './evenement';
import { EXPLOITATION } from './tables';
import { dieStep } from '../etapesSansTest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Étape à TABLE de l'Événement d'UN héros (dé à poser), sur la table `tableId`. Le dé NATUREL est celui du lookup : c'est
 *  ce que `perHero.evenement` persiste, avec la table. */
export function eventStep(hero: Combatant, tableId: string, cat: Catalogue = catalogueDuProcessus()): CascadeStep {
  return {
    id: `interlude-event-${hero.id}`,
    kind: 'evenementDInterlude', actorId: hero.id, icon: 'navigation/des',
    label: t('step.evenement'),
    table: { tableId },
    stake: enjeuDuTirage(tableId, cat),
  };
}

/** L'étape de l'Événement de `hero` dans l'état `s`, jugée à son rang : le choix de sa table quand plus d'une s'offre
 *  (`tablesOffertes`, la sienne par défaut), sinon le tirage sur la sienne. ADE3 09 l.5 */
export function etapeDeLEvenement(hero: Combatant, s: Jeu & Partial<CatalogueDeLaPartie>): CascadeStep {
  const [sienne, ...autres] = tablesOffertes(hero, s);
  const choix = autres.length ? choiceStep({
    id: `interlude-table-${hero.id}`, kind: 'tableDEvenement', actorId: hero.id, icon: 'navigation/des',
    label: t('entreprise.tableDEvenement'),
    options: [sienne, ...autres].map((tableId) => ({ key: tableId, label: dataLabel(tableDIntermede(tableId, catalogueDu(s)).label) })),
    defaultChoice: sienne,
  }) : undefined;
  return choix ?? eventStep(hero, sienne, catalogueDu(s));
}

/** Étape à TABLE du groupe après les Événements (`tablesDuGroupe`), sans acteur. LSS 48 l.39-48 */
function etapeDuGroupe({ tableId, mod }: ReturnType<typeof tablesDuGroupe>[number], cat: Catalogue): CascadeStep {
  return {
    id: `interlude-groupe-${tableId}`,
    kind: 'tableDuGroupe', icon: 'navigation/des',
    label: dataLabel(tableDIntermede(tableId, cat).label),
    table: { tableId, mod, clamp: 'plage' },
    stake: enjeuDuTirage(tableId, cat),
  };
}

/** DÉNOUEMENT de l'étape `step` du groupe : la rangée tirée, jouée pour chacun des héros vivants, puis l'étape suivante.
 *  LSS 48 l.39-48 */
export function denouerLaTableDuGroupe(get: Get, set: Set, { tableId }: { tableId: string }, tire: { id: string; die: number }): Applique {
  const itl = get().interlude;
  if (!itl) return [];
  set({ interlude: { ...itl, tablesTirees: [...(itl.tablesTirees ?? []), tableId] } });
  const rangee = garanti(tableDIntermede(tableId, get().catalogue).entries.find((r) => r.id === tire.id), tire.id, 'rangée de la table du groupe');
  const lignes = jouerLEvenement(get, set, rangee, herosDeLInterlude(get()).filter((h) => !h.dead));
  pousserLEvenementSuivant(get, set);
  return [entreeDeDonnee({ category: 'effectTableRows', id: tire.id }, { nature: 'rangeeCommune', jet: tire.die, libelle: dataLabel(rangee.label) }), ...lignes];
}

/** L'étape de l'Événement de l'établissement `bien` que tient `hero` : la rangée que rejoue une de ses marques
 *  (`MarqueDeSorte.suite`), sinon le tirage sur la table de sa sorte (`evenementDInterlude`). DSLF 060 l.5, l.51 */
function etapeDuBien(hero: Combatant, { ref, service }: ReturnType<typeof biensATirer>[number], cat: Catalogue): CascadeStep {
  const { table } = garanti(entreeDe('lieuxServices', service.kind.id, cat)?.evenementDInterlude, service.kind.id, 'Événement de la sorte');
  const suite = marquesActives(service).map((m) => marqueDeLaSorte(service.kind.id, m.id, cat)?.suite).find((x) => x !== undefined);
  return {
    id: ['interlude-bien', cleDuNoeud(ref), ...(service.tiragesDus ? [service.tiragesDus] : [])].join('-'),
    kind: 'evenementDuBien', actorId: hero.id, icon: 'navigation/des',
    label: t('step.evenementDuBien', { sorte: refLabel('lieuxServices', service.kind, undefined, cat) }),
    ...(suite === undefined ? { table: { tableId: table.id } } : {}),
    stake: enjeuDuTirage(table.id, cat),
    meta: { bien: ref, ...(suite === undefined ? {} : { rangeeDeSuite: suite }) },
  };
}

/** Les établissements que tient le héros `heroId` et dont un Événement reste à tirer : celui de l'interlude, ou, à échéances
 *  (`evenementDInterlude.tousLes`), chacun de ceux dus. DSLF 060 l.5 ; Salzenmund 65 l.95 */
const biensATirer = (s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string) => biensDesHeros(s).filter(({ ref, service, heroId: tenant }) => {
  const evenement = tenant === heroId ? entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.evenementDInterlude : undefined;
  return !!evenement && (evenement.tousLes ? (service.tiragesDus ?? 0) > 0 : !s.interlude?.biensTires?.includes(cleDuNoeud(ref)));
});

/** L'étape de l'exploitation du bien `bien` de `hero`, au rang `rang` de la séquence : le dé d'un de ses comptes, sinon son règlement. Salzenmund 65 l.74-90 */
function etapeDeLExploitation(hero: Combatant, { ref, service }: ReturnType<typeof biensDesHeros>[number], rang: number, cat: Catalogue): CascadeStep | undefined {
  const de = deDeLExploitation(service, cat);
  const commun = { kind: EXPLOITATION, actorId: hero.id, icon: 'ressource/bourse', label: t('step.exploitationDuBien', { sorte: refLabel('lieuxServices', service.kind, undefined, cat) }) } as const;
  if (!de) return { ...commun, id: `interlude-exploitation-${cleDuNoeud(ref)}`, meta: { bien: ref } };
  return dieStep({ ...commun, id: `interlude-exploitation-${cleDuNoeud(ref)}-${de.rang}-${rang}`, spec: de.spec, worldOwner: true, meta: { bien: ref, compte: de.rang, heroId: hero.id } });
}

/** L'étape de l'évolution du Contact `c` de `hero`, tirée sur la table de sa sorte. DSLF 053 l.9 */
function etapeDuContact(hero: Combatant, c: Contact, s: Jeu & Partial<CatalogueDeLaPartie>): CascadeStep {
  const { evenementDInterlude: { table }, id } = sorteDuContact(s, c);
  return {
    id: `interlude-contact-${cleDuContact(hero.id, c)}-${c.suiviJusqua}`,
    kind: 'evolutionDuContact', actorId: hero.id, icon: 'navigation/des',
    label: t('step.evolutionDuContact', { sorte: refLabel('contacts', { id }, undefined, catalogueDu(s)), lieu: nomDuLieu(s.worldMap, c.lieu) }),
    table: { tableId: table.id },
    stake: enjeuDuTirage(table.id, catalogueDu(s)),
    meta: { contact: { sorte: c.sorte, lieu: c.lieu } },
  };
}

/** Dénoue l'évolution du Contact `ref` de `hero` : la rangée `rangee` se joue pour lui, telle que la geôle la laisse
 *  à un détenu (`rangeeEnGeole`), le Contact mis en jeu (`InterludeState.contactEnJeu`) jusqu'à la suivante ; sans effet sur
 *  un Contact que l'évolution précédente a éloigné ou perdu. DSLF 053 l.9 */
export function denouerLEvolutionDuContact(get: Get, set: Set, hero: Combatant, ref: RefDeContact, rangee: ReturnType<typeof rangeesNommees>[number]['rangee']): Applique {
  if (!get().interlude) return [];
  if (!membreParId(get(), hero.id)?.contacts?.some((c) => memeContact(c, ref) && contactPresent(c, get().gameTime))) {
    pousserLEvenementSuivant(get, set);
    return [];
  }
  const { bienEnJeu: _, ...itl } = get().interlude!;
  set({ interlude: { ...itl, contactEnJeu: ref, contactsTires: [...(itl.contactsTires ?? []), cleDuContact(hero.id, ref)] } });
  ecrireLeContact(get, set, hero.id, ref, (c) => contactSuivi(c, get().gameTime, get().catalogue));
  const lignes = jouerLEvenement(get, set, rangee, [hero]);
  pousserLEvenementSuivant(get, set);
  return [entreeDeDonnee({ category: 'effectTableRows', id: rangee.id }, { nature: 'evenementDuHeros', nom: refLabel('contacts', { id: ref.sorte }, undefined, get().catalogue) }), ...lignes];
}

/** Ce que la période laisse à `hero` après son Événement : les comptes du premier de ses établissements qui en a à régler
 *  (`etapeDeLExploitation`), sinon l'Événement du premier à qui il en reste un (`etapeDuBien`), sinon l'évolution du premier de
 *  ses Contacts qui ne l'a pas tirée (`etapeDuContact`). DSLF 053 l.9 ; DSLF 060 l.5 ; Salzenmund 65 l.74-95 */
function etapeApresSonEvenement(s: Jeu & CatalogueDeLaPartie, hero: Combatant, rang: number): CascadeStep | undefined {
  const aRegler = biensDesHeros(s).find((b) => b.heroId === hero.id && b.service.exploitation);
  if (aRegler) return etapeDeLExploitation(hero, aRegler, rang, s.catalogue);
  const [bien] = biensATirer(s, hero.id);
  if (bien) return etapeDuBien(hero, bien, s.catalogue);
  const [contact] = contactsATirer(s, hero);
  return contact && etapeDuContact(hero, contact, s);
}

/** L'étape suivante des Événements de l'interlude ouvert, au rang `rang` de sa séquence, dans l'ordre du groupe puis des détenus :
 *  ce qui reste à chaque héros qui a tiré le sien (`etapeApresSonEvenement`), puis l'Événement du premier qui ne l'a pas tiré
 *  (`etapeDeLEvenement`), jugé au lieu du groupe et non à celui du bien en jeu (`InterludeState.bienEnJeu`), puis la première
 *  table du groupe à tirer (`tablesDuGroupe`) ; `undefined` : tout est tiré. ADE3 09 l.5 ; DSLF 060 l.5 ; LSS 48 l.39 */
export function etapeSuivante(etat: Jeu & CatalogueDeLaPartie, rang: number): CascadeStep | undefined {
  if (!etat.interlude) return undefined;
  const { bienEnJeu: _, ...interlude } = etat.interlude;
  const s = { ...etat, interlude };
  const heros = herosDeLInterlude(etat).filter((h) => !h.dead && interlude.perHero[h.id]);
  for (const h of heros) {
    const reste = interlude.perHero[h.id].evenement && etapeApresSonEvenement(etat, h, rang);
    if (reste) return reste;
  }
  const suivant = heros.find((h) => !interlude.perHero[h.id].evenement);
  if (suivant) return etapeDeLEvenement(suivant, s);
  const [table] = tablesDuGroupe(s);
  return table && etapeDuGroupe(table, etat.catalogue);
}

/** Pousse l'étape suivante (`etapeSuivante`) derrière ce que le dénouement en cours a poussé. */
export const pousserLEvenementSuivant = (get: Get, set: Set): void => pushStep(set, (rang) => etapeSuivante(get(), rang), INTERLUDE_PURPOSE);

/** Dénoue l'Événement de l'établissement `bien` de `hero` : la rangée `rangee` se joue pour lui, l'établissement mis en jeu
 *  (`InterludeState.bienEnJeu`) jusqu'à l'Événement suivant. DSLF 060 l.5 */
export function denouerLEvenementDuBien(get: Get, set: Set, hero: Combatant, bien: RefDeLieu, rangee: ReturnType<typeof rangeesNommees>[number]['rangee']): Applique {
  const itl = get().interlude;
  const service = etablissementDe(get().worldMap, bien);
  if (!itl) return [];
  set({ interlude: { ...itl, bienEnJeu: bien, biensTires: [...(itl.biensTires ?? []), cleDuNoeud(bien)] } });
  if (service?.tiragesDus) ecrireLEtablissement(get, set, bien, ({ tiragesDus = 1, ...sans }) => (tiragesDus > 1 ? { ...sans, tiragesDus: tiragesDus - 1 } : sans));
  const lignes = service ? jouerLaRangee(get, set, rangee, [hero], 'chaqueHeros') : [];
  pousserLEvenementSuivant(get, set);
  return service ? [entreeDeDonnee({ category: 'effectTableRows', id: rangee.id }, { nature: 'evenementDuHeros', nom: refLabel('lieuxServices', service.kind, undefined, get().catalogue) }), ...lignes] : [];
}

/** Étape à TABLE de l'événement RÉGIONAL, sans acteur (résolue d'office, comme `purseStep`), avant celles des héros.
 *  CRB 044 l.21-22 ; CRB 046 l.5 */
export function regionalStep(tableId: string, cat: Catalogue): CascadeStep {
  return {
    id: 'interlude-regional',
    kind: 'evenementRegional', icon: 'navigation/des',
    label: t('step.evenementRegional'),
    table: { tableId },
    stake: enjeuDuTirage(tableId, cat),
  };
}

/** L'événement régional à tirer pour les héros vivants `party` dans l'état `s` : la table régionale du premier modèle qui
 *  en porte une, et les héros dont le modèle la porte ; `undefined` si aucun n'en porte, ou si une table la remplace
 *  (`tableQuiRemplace`), tirée une fois par héros, ou si le jeu n'en tire aucun (`ReglageDuTour.sansEvenements`). CRB 046 l.5 ; Lustria 86 l.5 ; Lustria 87 l.7 */
export function regionalDe(party: readonly Combatant[], s: Jeu & Partial<CatalogueDeLaPartie>): { tableId: string; heros: string[] } | undefined {
  const tableId = party.map((h) => modeleDe(h).intermede.tableRegionale).find((x) => x !== undefined);
  const cat = catalogueDu(s);
  if (!tableId || s.reglageDuTour?.sansEvenements || tableQuiRemplace(collectionDuCatalogue('effectTables', cat), tableId, conditionCtxDe(s), cat)) return undefined;
  return { tableId, heros: party.filter((h) => modeleDe(h).intermede.tableRegionale === tableId).map((h) => h.id) };
}

/** Étape à TABLE de l'expédition `o` que `hero` a financée : 1d100 + sa mise, le total au-delà de la table lu sur sa
 *  dernière rangée. Lustria 88 l.78-87 */
export function etapeDeLExpedition(hero: Combatant, o: { table: string; mise: number }): CascadeStep {
  return {
    id: `interlude-expedition-${hero.id}`,
    kind: 'expeditionFinancee', actorId: hero.id, icon: 'navigation/des',
    label: t('step.expeditionFinancee'),
    table: { tableId: o.table, mod: o.mise, clamp: 'plage' },
  };
}
