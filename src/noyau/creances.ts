/**
 * LES INTÉRÊTS DUS AUX PRÊTEURS : la dette d'une Entreprise (`DetteDEntreprise`) et le prêt d'un héros (`ActiveEffect.pret`),
 * réclamés à la clôture de l'interlude (`devisDeCloture`) ou, sous un tour de campagne, à la clôture du tour, le premier du mois
 * (`reclamerAuTour`) : payés par les bourses qui les couvrent, sinon manqués, au palier de la table de leurs impayés.
 * ADE3 07 l.13-29
 */
import { dataLabel } from '../data/schemas/dataLabel';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeHeros } from './designations';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { EntreeDuJournal, SourceDuFait } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { GesteDeJustice } from './justiceDuTour';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import {
  type Creance,
  creanceApresLEcheance,
  creanceDiminuee,
  creanceMajoree,
  creanceRefusee,
  effetsAuPret,
  interetDuPret,
  pretDe,
  type Pret,
  type RefusDeLaDette,
} from '../engine/dettes';
import { entreeDeDonnee } from '../engine/journal';
import { entreeDeFait, faitDuPret } from '../engine/faits';
import { echeancesFranchies, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fromBrass, fromBrassParCle, toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { debitsDesPorteurs, payWithAllocation, porteursDeLaCotisation, soloPayer } from './bourseFlow';
import { compagnieDeLaPlace, estDetenu, herosPlaces, membreParId, placeDuHeros } from './compagnies';
import {
  avecLEntreprise, ecrireLesEntreprises, type Entreprise, entrepriseApresLInteret, entrepriseDe, entrepriseDuHeros, entrepriseQuiRefuse, etablissementsDEntreprise, interetDu,
  porteurDuPalier, sorteDeLEntreprise,
} from './entreprises';
import type { EtatDesRangs } from './lieutenants';
import { ecrireActeur } from './monde/combatants';

/** La table du créancier d'une Entreprise, par nombre d'intérêts manqués. ADE3 07 l.27-29 */
export const TABLE_DES_IMPAYES = 'impayes-d-entreprise';
/** La table du créancier d'un prêt, par nombre d'intérêts manqués. ADE3 07 l.27-29 */
export const TABLE_DES_IMPAYES_D_UN_PRET = 'impayes-d-un-pret';

/** Les intérêts manqués dont le créancier fait un Exemple : le dernier palier de la table `table`. PUR. ADE3 07 l.29 */
const impayesDeLExemple = (table: string, cat: Catalogue): number => Math.max(...findEffectTableById(table, cat).entries.map((e) => e.min));

/** L'horizon, en minutes, où tombe toujours un premier du mois. */
const HORIZON_D_UN_MOIS = 60 * MINUTES_PER_DAY;

/** Une créance : la dette de l'Entreprise de l'établissement `entreprise`, ou le prêt du héros `pret`. */
export type CreanceVisee = { entreprise: RefDeLieu } | { pret: IdDeHeros };

/** Un intérêt dû : sa créance, son montant et son créancier, et ce que paie chaque bourse, en sous de cuivre ; `null` : manqué,
 *  elles ne le couvrent pas en entier ou le débiteur le refuse. ADE3 06 l.36 ; ADE3 07 l.19, l.23 */
export type InteretDu = CreanceVisee & { montant: number; creancier: string; debits: Record<IdDeHeros, number> | null };

/** Un intérêt manqué dont se joue le palier, sur `heroId` : celui de l'Entreprise (clé de son nœud, `cleDuNoeud`), sinon de son prêt. ADE3 07 l.27-29 */
export interface Impaye { heroId: IdDeHeros; entreprise?: string }

type EtatDesCreances = EtatDesRangs & Pick<Jeu, 'entreprises' | 'worldMap' | 'detenus'>;

/** Les Entreprises endettées dont un des héros `heros` est investisseur (`entrepriseDuHeros`), une fois chacune, dans l'ordre de la carte. PUR. */
function entreprisesEndettees(s: EtatDesCreances, heros: readonly Combatant[]): RefDeLieu[] {
  const siennes = new Set(heros.flatMap((h) => { const ref = entrepriseDuHeros(s, h.id); return ref ? [cleDuNoeud(ref)] : []; }));
  return etablissementsDEntreprise(s).filter((ref) => siennes.has(cleDuNoeud(ref)) && entrepriseDe(s, ref)?.dette);
}

/** Ce que doivent les héros `heros` : les dettes de leurs Entreprises, puis leurs prêts. PUR. */
const creancesDe = (s: EtatDesCreances, heros: readonly Combatant[]): CreanceVisee[] => [
  ...entreprisesEndettees(s, heros).map((entreprise) => ({ entreprise })),
  ...heros.filter((h) => pretDe(h)).map((h) => ({ pret: h.id })),
];

/** La créance que vise `v`. PUR. */
const creanceLue = (s: EtatDesCreances, v: CreanceVisee): Creance | undefined => {
  if ('entreprise' in v) return entrepriseDe(s, v.entreprise)?.dette;
  const h = placeDuHeros(s, v.pret)?.heros;
  return h && pretDe(h);
};

/** Qui paie l'intérêt de `v`, dans l'ordre : les investisseurs vivants de l'Entreprise ; l'emprunteur, puis les autres porteurs du
 *  pot de sa compagnie. PUR. ADE3 06 l.36 ; valeur maison */
function payeursDe(s: EtatDesCreances, v: CreanceVisee): Combatant[] {
  if ('entreprise' in v) return porteursDeLaCotisation(s, { heros: Object.keys(garanti(entrepriseDe(s, v.entreprise), cleDuNoeud(v.entreprise), 'Entreprise endettée').investi) }).filter((h) => !h.dead);
  const place = garanti(placeDuHeros(s, v.pret), v.pret, 'emprunteur');
  return [place.heros, ...porteursDeLaCotisation(s, { compagnie: compagnieDeLaPlace(s, place) }).filter((h) => h.id !== v.pret && !h.dead)];
}

/** Les intérêts que doivent les héros `heros` (`creancesDe`) sur leurs créances `echue`, sans le prêt d'un mort ni d'un détenu, chacun
 *  payé par ses payeurs (`payeursDe`) sur ce que les précédents leur ont laissé, s'ils le couvrent en entier et que nul refus n'y est
 *  posé ; sinon manqué. PUR. ADE3 06 l.36 ; ADE3 07 l.19, l.23, l.29 */
export function interetsDus(s: EtatDesCreances, heros: readonly Combatant[], echue: (c: Creance) => boolean = () => true): InteretDu[] {
  const pris: Record<IdDeHeros, number> = {};
  return creancesDe(s, heros).flatMap((v): InteretDu[] => {
    const creance = garanti(creanceLue(s, v), JSON.stringify(v), 'créance');
    if (!echue(creance) || ('pret' in v && (estDetenu(s, v.pret) || placeDuHeros(s, v.pret)?.heros.dead))) return [];
    const montant = 'entreprise' in v ? interetDu(s, v.entreprise) : interetDuPret(creance as Pret);
    if (montant <= 0) return [];
    const parts = 'pret' in v ? soloPayer(v.pret, fromBrass(montant)) : undefined;
    const debits = Object.fromEntries(Object.entries(creance.refus ? {} : debitsDesPorteurs(payeursDe(s, v), montant, pris, parts)).map(([id, m]) => [id, toBrass(m)]));
    const paye = Object.values(debits).reduce((n, m) => n + m, 0) === montant;
    if (paye) for (const [id, m] of Object.entries(debits)) pris[id] = (pris[id] ?? 0) + m;
    return [{ ...v, montant, creancier: creance.creancier, debits: paye ? debits : null }];
  });
}

/** La dette de l'Entreprise ou le prêt que vise `v` réécrits, l'une par `surLEntreprise`, l'autre par `surLePret`. */
function ecrireLaCreance(get: Get, set: Set, v: CreanceVisee, surLEntreprise: (e: Entreprise) => Entreprise, surLePret: (p: Pret) => Pret): void {
  if ('entreprise' in v) ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, v.entreprise, surLEntreprise));
  else set((s: Jeu) => ecrireActeur(s, v.pret, (h) => ({ ...h, activeEffects: effetsAuPret(h, surLePret) })));
}

/** Ce qui vide les bourses à l'intérêt de `v` : la sorte de l'Entreprise endettée, ou le prêt. PUR. */
function sourceDeLInteret(s: Jeu & CatalogueDeLaPartie, v: CreanceVisee): SourceDuFait {
  if ('pret' in v) return { libelle: t('ecran.pret') };
  const sorte = sorteDeLEntreprise(s, v.entreprise);
  return { libelle: dataLabel(garanti(entreeDe('lieuxServices', sorte, catalogueDu(s)), sorte, 'sorte de l’Entreprise').label) };
}

/** Règle les intérêts `interets` (`interetsDus`) : chacun payé, sa créance libérée de sa majoration, le paiement investi dans
 *  l'Entreprise, ou manqué, un impayé de plus ; le refus levé. Rend les entrées du journal qui les disent, et les impayés dont se
 *  joue le palier, parmi `heros`. ADE3 07 l.19, l.23, l.27-29 ; ADE3 12 l.19 */
export function reglerLesInterets(get: Get, set: Set, interets: readonly InteretDu[], heros: readonly Combatant[]): { lignes: EntreeDuJournal[]; impayes: Impaye[] } {
  const lignes: EntreeDuJournal[] = [];
  const impayes: Impaye[] = [];
  const cat = catalogueDu(get());
  for (const i of interets) {
    const paye = i.debits && payWithAllocation(get, set, { debits: fromBrassParCle(i.debits), motif: 'interlude', source: sourceDeLInteret(get(), i) });
    const debits = paye ? i.debits : null;
    ecrireLaCreance(get, set, i, (e) => entrepriseApresLInteret(e, debits, impayesDeLExemple(TABLE_DES_IMPAYES, cat)), (p) => creanceApresLEcheance(p, debits !== null, impayesDeLExemple(TABLE_DES_IMPAYES_D_UN_PRET, cat)));
    const manques = creanceLue(get(), i)?.impayes ?? 0;
    const { montant, creancier } = i;
    if ('pret' in i) {
      const h = garanti(membreParId(get(), i.pret), i.pret, 'emprunteur');
      lignes.push(entreeDeFait(h, faitDuPret(h, debits ? { geste: 'interetPaye', valeur: montant, creancier } : { geste: 'interetManque', valeur: montant, creancier, impayes: manques })));
      if (paye) lignes.push(...paye);
      else impayes.push({ heroId: i.pret });
      continue;
    }
    lignes.push(entreeDeDonnee({ category: 'lieuxServices', id: sorteDeLEntreprise(get(), i.entreprise) }, debits
      ? { nature: 'interetPaye', montant, creancier } : { nature: 'interetManque', montant, creancier, impayes: manques }));
    if (paye) lignes.push(...paye);
    const heroId = debits ? undefined : porteurDuPalier(get(), i.entreprise, heros);
    if (heroId !== undefined) impayes.push({ heroId, entreprise: cleDuNoeud(i.entreprise) });
  }
  return { lignes, impayes };
}

/** La table où se joue l'impayé `i`, et le nombre d'intérêts manqués qui y désigne son palier ; `undefined` : sa créance s'est éteinte. PUR. ADE3 07 l.27-29 */
export function palierDeLImpaye(s: Pick<Jeu, 'entreprises'>, i: Impaye, h: Combatant): { table: typeof TABLE_DES_IMPAYES | typeof TABLE_DES_IMPAYES_D_UN_PRET; impayes: number } | undefined {
  const impayes = i.entreprise === undefined ? pretDe(h)?.impayes : s.entreprises[i.entreprise]?.dette?.impayes;
  return impayes === undefined ? undefined : { table: i.entreprise === undefined ? TABLE_DES_IMPAYES_D_UN_PRET : TABLE_DES_IMPAYES, impayes };
}

/** Ce que doit le héros `heroId` : la dette de son Entreprise, sinon son prêt ; `undefined` : rien. PUR. */
export function creanceDuHeros(s: EtatDesCreances, heroId: IdDeHeros): Creance | undefined {
  const entreprise = entrepriseDuHeros(s, heroId);
  return (entreprise && creanceLue(s, { entreprise })) ?? creanceLue(s, { pret: heroId });
}

/** Le héros `heroId` refuse le prochain intérêt de ce qu'il doit, dette de son Entreprise et prêt, ou les renie (`refus`), ou les paie
 *  (`undefined`). ADE3 07 l.23, l.29 */
export function refuserLaDette(get: Get, set: Set, heroId: IdDeHeros, refus: RefusDeLaDette | undefined): void {
  const entreprise = entrepriseDuHeros(get(), heroId);
  for (const v of [...(entreprise ? [{ entreprise }] : []), { pret: heroId }]) {
    if (creanceLue(get(), v)) ecrireLaCreance(get, set, v, (e) => entrepriseQuiRefuse(e, refus), (p) => creanceRefusee(p, refus));
  }
}

/** Les ops qui visent le prêt de leur héros (`ActiveEffect.pret`). */
type OpDuPret = Extract<GameOp, { op: 'refuserLePret' }> | (Extract<GameOp, { op: 'rembourser' | 'interetMajore' | 'faveurAuCreancier' }> & { pret: true });
export const estOpDuPret = (o: GameOp): o is OpDuPret => o.op === 'refuserLePret' || ('pret' in o && o.pret === true);

/** De qui l'op `o`, jouée sur le héros `heroId`, vise le prêt : le sien ; ce qui se dit ou se rend au prêteur, à défaut, celui du premier du
 *  groupe qui en doit un. PUR. MyEdO/game#8004 */
function debiteurVise(s: Jeu, o: OpDuPret, heroId: IdDeHeros): Combatant | undefined {
  const lui = placeDuHeros(s, heroId)?.heros;
  return (lui && pretDe(lui)) || !(o.op === 'rembourser' || o.op === 'refuserLePret') ? lui : s.party.find((h) => pretDe(h)) ?? lui;
}

/** L'op `o` sur le prêt que vise le héros `heroId` (`debiteurVise`) : diminué de ce qu'il rembourse, éteint soldé ; son intérêt suivant majoré, refusé, ou le
 *  prêt renié ; une Faveur due à son créancier. Rend les entrées du journal qui le disent ; rien sans prêt. ADE3 07 l.15, l.23-29 */
export function jouerSurLePret(get: Get, set: Set, o: OpDuPret, heroId: IdDeHeros): EntreeDuJournal[] {
  const h = debiteurVise(get(), o, heroId);
  const pret = h && pretDe(h);
  if (!pret) return [];
  const { creancier } = pret;
  const ecrire = (f: (p: Pret) => Pret | undefined) => set((s: Jeu) => ecrireActeur(s, h.id, (x) => ({ ...x, activeEffects: effetsAuPret(x, f) })));
  switch (o.op) {
    case 'rembourser': {
      const montant = garanti(o.montant, o.op, 'montant rendu');
      ecrire((p) => creanceDiminuee(p, montant));
      return [entreeDeFait(h, faitDuPret(h, { geste: 'rembourse', valeur: Math.min(montant, pret.montant), creancier, reste: Math.max(0, pret.montant - montant) }))];
    }
    case 'interetMajore':
      ecrire((p) => creanceMajoree(p, o.facteur));
      return [entreeDeFait(h, faitDuPret(h, { geste: 'interetMajore', valeur: o.facteur, creancier }))];
    case 'refuserLePret':
      ecrire((p) => creanceRefusee(p, o.refus));
      return [];
    case 'faveurAuCreancier':
      get().accorderLaFaveur(heroId, o.niveau, creancier, t('favor.creancier.desc', { creancier }), 'due');
      return [];
  }
}

/** La créance que vise `v` comptée depuis la minute `depuis`. */
function compterDepuis(get: Get, set: Set, v: CreanceVisee, depuis: number): void {
  ecrireLaCreance(get, set, v, (e) => (e.dette ? { ...e, dette: { ...e.dette, depuis } } : e), (p) => ({ ...p, depuis }));
}

/** Les intérêts échus à la clôture du tour de campagne : ceux de chaque créance des héros placés dont le premier d'un mois est tombé
 *  depuis la dernière clôture qui l'a vue (`Creance.depuis`), une fois au plus ; celle qu'elle voit pour la première fois commence
 *  à courir. Ils se règlent (`reglerLesInterets`), et chaque manqué rend le geste de son créancier (`palierDeLImpaye`).
 *  ADE3 07 l.19-29 ; valeur maison (MyEdO/game#8004) */
export function reclamerAuTour(get: Get, set: Set): GesteDeJustice[] {
  const s: Jeu & CatalogueDeLaPartie = get();
  const heros = herosPlaces(s);
  const { gameTime } = s;
  const dus = interetsDus(s, heros, ({ depuis }) => depuis !== undefined && echeancesFranchies(depuis, gameTime, { mois: 1 }, depuis, catalogueDu(s)).length > 0);
  for (const v of creancesDe(s, heros)) if ((creanceLue(s, v)?.depuis ?? 0) < gameTime) compterDepuis(get, set, v, gameTime);
  const { lignes, impayes } = reglerLesInterets(get, set, dus, heros);
  get().ecrireAuJournal(lignes);
  return impayes.flatMap((i): GesteDeJustice[] => {
    const h = membreParId(get(), i.heroId);
    const palier = h && !h.dead ? palierDeLImpaye(get(), i, h) : undefined;
    return palier ? [{ heros: i.heroId, op: { op: 'rangeeDeTable', table: { id: palier.table }, value: palier.impayes } }] : [];
  });
}

/** Sous un tour de campagne, les Entreprises des héros `heros` que la période dispense d'intérêt (`interetOffert`) sont tenues
 *  quittes du premier du mois suivant (`Creance.depuis`). ADE3 09 l.135 ; valeur maison (MyEdO/game#8004) */
export function offrirLeMois(get: Get, set: Set, heros: readonly Combatant[]): void {
  const { gameTime } = get();
  const [prochaine] = echeancesFranchies(gameTime, gameTime + HORIZON_D_UN_MOIS, { mois: 1 }, gameTime, catalogueDu(get()));
  for (const entreprise of entreprisesEndettees(get(), heros)) if (interetDu(get(), entreprise) === 0) compterDepuis(get, set, { entreprise }, prochaine);
}
