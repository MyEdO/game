/** LA TABLE D'UNE PARTIE EN LIGNE (MyEdO/game#5325) : les joueurs qui la tiennent, la bande que chacun mène et où il en est,
 *  avant la partie comme en attendant la semaine. */
import type { Coeur } from '../noyau/index';
import { compteEnLettres, enTete, t } from '../i18n';
import { enListe } from '../lib/enListe';
import { garanti } from '../lib/garanti';
import type { EtatDeLaTable, PlaceDeLaTable } from './coop/protocol';
import { bouton, choix, entite, ligne, portraitDe, puce, type Bouton, type Entite, type GesteDeLaTable, type Ligne, type Portrait, type Ton } from './elements';
import { zonesDeLaFondation, type ZonesDeLaFondation } from './fondation';
import { zonesDeLaPartie, type ZonesDeLaPartie } from './groupe';

/** Les zones de la table. */
export interface ZonesDeLaTable {
  /** le nom de la table ou la semaine, et ce qu'elle attend, en ligne. */
  'table.titre': Entite[];
  /** le code qui y mène. */
  'table.code': Ligne[];
  /**
   * chaque siège en entité : le nom de son joueur, la faction de sa bande (`faction`) et son écu (`Entite.blason`), où il en
   * est (`etat`, au ton `reussite` quand il est prêt, `neutre` quand il joue, `alerte` quand il a quitté), les figures à
   * montrer, son chef en tête (`Portrait`), et la puce `vous` au sien ; un siège libre ou dont la bande n'est plus n'a ni écu ni figure, et dit en ligne
   * comment le prendre.
   */
  'table.joueurs': Entite[];
  /** ce que le joueur fait de la table. */
  'table.gestes': Bouton[];
}

/** Les places d'une table : l'hôte et ses trois invités (`server/src/roomLogic.ts`). */
const PLACES = 4;
/** Combien de figures un siège montre. */
const FIGURES = 3;

/** La partie neutre d'une table, sans joueur, que lisent ses écrans : les factions, leurs écus et leurs figures. */
type PartieNeutre = Parameters<typeof zonesDeLaPartie>[0] & Parameters<typeof zonesDeLaFondation>[0];

/** La table vue d'un siège : ce qu'elle dit à tous, le `siege` qui regarde, le `code` de la partie, sa partie est-elle
 *  ouverte chez lui (`chezLui`), a-t-il encore sa semaine 0 à jouer (`semaineZero`), les niveaux entre lesquels l'hôte choisit, les sièges qu'il peut confier à l'ordinateur (`aConfier`), et ce qui retient son lien. */
export interface TableVue extends EtatDeLaTable { siege: number; code: string; chezLui: boolean; semaineZero: boolean; niveaux: readonly { id: string; nom: string }[]; aConfier: readonly number[]; lien: string | null }

/** Où en est la place `p` au moment `moment` de la table, et son ton. */
function etatDuSiege({ etat }: PlaceDeLaTable, moment: EtatDeLaTable['moment']): Ligne {
  const [cle, ton] = ({
    absent: ['ecran.table.absent', 'alerte'], parti: ['ecran.table.absent', 'alerte'], choisit: ['ecran.table.choisit', 'neutre'], apprend: ['ecran.table.apprend', 'neutre'], fonde: ['ecran.table.fonde', 'neutre'], ensuite: ['ecran.table.ensuite', 'neutre'], joue: ['ecran.table.joue', 'neutre'],
    affaire: ['ecran.table.affaire', 'neutre'], fini: ['ecran.table.fini', 'neutre'], bataille: ['ecran.table.seBat', 'neutre'], attendu: ['ecran.table.attendu', 'alerte'],
    pret: [moment === 'factions' ? 'ecran.table.choisie' : moment === 'fondation' ? 'ecran.table.prete' : 'ecran.table.ordres', 'reussite'],
  } as const satisfies Record<PlaceDeLaTable['etat'], readonly [string, Ton]>)[etat];
  return ligne('etat', t(cle), ton);
}

/** Les joueurs que la table attend, en liste ; vide : aucun. */
const attendus = (places: readonly PlaceDeLaTable[]): string => enListe(places.filter((p) => !['pret', 'fini', 'absent', 'attendu', 'parti'].includes(p.etat)).map((p) => p.nom));

/** La bataille que des joueurs se livrent, dite à la table : ceux qu'elle attend, sinon ceux qui s'y battent ; `null` : aucune.
 *  MyEdO/game#6358 */
export function etatDeLaBataille(places: readonly PlaceDeLaTable[]): string | null {
  const noms = (etat: PlaceDeLaTable['etat']): string[] => places.filter((p) => p.etat === etat).map((p) => p.nom);
  const [partis, presents] = [noms('attendu'), noms('bataille')];
  if (partis.length) return t(partis.length > 1 ? 'ecran.table.batailleAttend.plusieurs' : 'ecran.table.batailleAttend', { noms: enListe(partis) });
  return presents.length ? t(presents.length > 1 ? 'ecran.table.seBattent' : 'ecran.table.seBat.seul', { noms: enListe(presents) }) : null;
}

/** Où en est la semaine de la table `v` : ce qui retient celle du siège qui la regarde, sinon les autres joueurs qui ont fini leur campagne, puis ceux qu'elle attend ; la
 *  campagne finie pour tous. */
function semaineEnLigne({ places, siege }: TableVue): string {
  if (places.every((p) => p.etat === 'fini')) return t('ecran.table.campagneFinie');
  if (places.some((p) => p.etat === 'ensuite' && p.siege === siege)) return t('ecran.table.ensuite.vous');
  const finis = enListe(places.filter((p) => p.etat === 'fini' && p.siege !== siege).map((p) => p.nom)), attente = attendus(places);
  return [...(finis ? [t('ecran.table.finiePour', { noms: finis })] : []), attente ? t('ecran.table.attend', { noms: attente }) : t('ecran.table.seJoue')].join(' · ');
}

/** Les gestes de la table `v` pour le siège qui la regarde. */
function gestesDeLaTable({ places, siege, moment, chezLui, semaineZero, aConfier }: TableVue): Bouton[] {
  const moi = garanti(places.find((p) => p.siege === siege), String(siege), 'place de la table');
  const geste = (table: GesteDeLaTable, libelle: string, refus: string | null = null, focus = false): Bouton => ({ ...bouton(table, libelle, { table }, false, refus), focus });
  const attente = attendus(places), indecis = places.filter((p) => p.etat !== 'pret' && p.etat !== 'apprend').map((p) => p.nom);
  const confier = places.filter((p) => aConfier.includes(p.siege))
    .map((p) => bouton(`confier/${p.siege}`, t('ecran.table.confier', { nom: p.nom }), { table: 'confier', siege: p.siege }));
  if (moi.etat === 'fini') return confier;
  if (moi.faction === undefined) return [geste('factions', t('ecran.table.choisirMaFaction'), null, true), ...confier];
  const apprendre = semaineZero ? [geste('semaineZero', t('ecran.niveau.semaineZero'), null, moment === 'factions' && siege !== 0)] : [];
  if (moment === 'factions') {
    return [geste('factions', t('ecran.groupe.factions.changer')), ...apprendre, ...(siege === 0 ? [geste('fonder', t('ecran.table.fonder'),
      places.length < 2 ? t('ecran.table.fonder.seul') : indecis.length ? t('ecran.table.attend', { noms: enListe(indecis) }) : null, true)] : []), ...confier];
  }
  if (moment === 'fondation') {
    return [
      ...(moi.etat === 'pret' ? [geste('retoucher', t('ecran.table.retoucher'))] : chezLui ? [geste('reprendre', t('ecran.table.fonderLaMienne'), null, siege !== 0), ...apprendre] : []),
      ...(siege === 0 ? [geste('entrer', t('ecran.fondation.entrer'), attente ? t('ecran.table.attend', { noms: attente }) : null, true)] : []), ...confier,
    ];
  }
  if (moi.etat !== 'pret') return [...(chezLui ? [geste('reprendre', t(moi.etat === 'affaire' ? 'ecran.table.reglerMonAffaire' : 'ecran.table.jouerMaSemaine'), null, true)] : []), ...confier];
  return [...(chezLui ? [geste('carte', t('ecran.table.voirLaCarte')), geste('bande', t('ecran.table.voirMaBande'))] : []), ...confier];
}

/** Les zones de la table `v`, ses factions lues à la partie neutre `etat` : une place libre s'y montre tant que les
 *  factions se choisissent. */
export function zonesDeLaTable(etat: PartieNeutre, v: TableVue): ZonesDeLaTable {
  const factions = zonesDeLaPartie(etat, null, [])['groupe.factions'];
  const { places, moment } = v;
  const libres = moment === 'factions' ? PLACES - places.length : 0;
  const sansJoueur = factions.length - places.filter((p) => p.faction !== undefined).length;
  const autres = enTete(t('ecran.table.autres', { n: compteEnLettres(sansJoueur, 'f'), compte: sansJoueur }));
  const sous = v.lien ?? (typeof moment !== 'number' ? [autres, ...v.niveaux.filter((n) => n.id === v.niveau).map((n) => t('ecran.table.niveau', { nom: n.nom }))].join(' · ') : etatDeLaBataille(places) ?? semaineEnLigne(v));
  return {
    'table.titre': [entite('table', typeof moment === 'number' ? t('ecran.table.semaine', { n: moment }) : t('ecran.table.titre', { monde: garanti(etat.worldMap, 'worldMap', 'carte de la table').label }), [ligne('attend', sous, v.lien ? 'alerte' : 'neutre')])],
    'table.code': [ligne('code', v.code)],
    'table.joueurs': [
      ...places.map((p): Entite => {
        const f = factions.find((x) => x.id === `faction/${p.faction}`);
        const figures = (f?.elements ?? []).filter((x): x is Portrait => x.type === 'portrait').slice(0, FIGURES).map((x) => portraitDe(x.combattant));
        return { ...entite(`siege/${p.siege}`, p.nom, [ligne('faction', f?.nom ?? (p.etat === 'fini' ? t('ecran.table.sansBande') : '')), etatDuSiege(p, moment), ...figures, ...(p.siege === v.siege ? [puce('vous', t('ecran.salon.qualite.vous'), null)] : [])]), ...(f?.blason ? { blason: f.blason } : {}) };
      }),
      ...Array.from({ length: libres }, (_, i) => entite(`libre/${i}`, t('ecran.table.libre'), [ligne('faction', t('ecran.table.libre.code'))])),
    ],
    'table.gestes': gestesDeLaTable(v),
  };
}

/** Les zones du choix de la faction pour le siège qui regarde la table `v` : chaque faction d'un autre joueur refusée de
 *  son nom, les règles et le niveau de difficulté, que l'hôte seul change, avant la fondation des bandes. */
export function factionsEnLigne(etat: PartieNeutre, { places, siege, coeur, niveau, niveaux, moment }: TableVue): Pick<ZonesDeLaPartie, 'groupe.factions' | 'groupe.coeur'> & ZonesDeLaFondation {
  const zones = zonesDeLaPartie(etat, null, []), fondation = zonesDeLaFondation(etat);
  const refusDesRegles = siege !== 0 ? t('ecran.table.regles.hote') : moment === 'factions' ? null : t('ecran.table.regles.ouverte');
  return {
    ...fondation,
    'fondation.monde': [...fondation['fondation.monde'], ligne('ligne', t(places.length > 1 ? 'ecran.table.enLigne' : 'ecran.table.enLigne.seul', { n: places.length }))],
    'groupe.coeur': [
      ...zones['groupe.coeur'].map((c) => ({ ...c, valeurs: c.valeurs.map((b) => ({ ...b, presse: (b.jeu as { coeur: Coeur }).coeur === coeur, refus: refusDesRegles })) })),
      ...(niveaux.length ? [choix('niveau', t('ecran.niveau.choix'), niveaux.map(({ id, nom }) => bouton(`niveau/${id}`, nom, { niveau: id }, id === niveau, refusDesRegles)))] : []),
    ],
    'groupe.factions': zones['groupe.factions'].map((f) => ({
      ...f, elements: f.elements.map((e) => {
        if (e.type !== 'bouton') return e;
        const tenant = places.find((p) => p.etat !== 'parti' && f.id === `faction/${p.faction}`);
        return { ...e, presse: tenant?.siege === siege, refus: tenant && tenant.siege !== siege ? tenant.nom : null };
      }),
    })),
  };
}
