/**
 * LES ACCORDS EN PARTIE (MyEdO/game#7712) : une faction que l'ordinateur mène et une autre, ou la compagnie d'un joueur, se proposent une trêve, un
 * tribut, un contrat d'épée, une alliance, un mariage ou la garde d'un lieu (`accords.json`), s'acquittent de leur dû, le dénoncent ou le trahissent ; une
 * Faveur promise décide qui avait refusé. LDB 54 l.84-86 ; LDB 23 l.137-149 ; AA 19 l.11 ; DSLF 100 l.9-11 ; MCLB 45 l.34 ; ACE 13 l.7
 */
import type { Compagnie, Jeu } from './etat';
import type { Get, Set as Ecrire } from './flowTypes';
import type { IdDAccord, IdDeCompagnie, IdDeFaction } from './designations';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { SuiteDUnAccord } from '../engine/journal';
import type { EffectSource } from '../engine/types';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { refCouvre, type Id } from '../data/schemas/grammaire/ref';
import {
  interet,
  valeursDesAccords,
  memePartie,
  rangDansLAccord,
  sontLies,
  type AccordConclu,
  type Enjeux,
  type PartieDAccord,
  type Pourparler,
} from '../engine/accords';
import { collectionDuCatalogue, entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { joursParSemaine, minutesParSemaine } from '../engine/clock';
import { apresLesPertes, auxPostes, manquantsEntre, nombreDHommes, reunis, type PosteDuLieu } from '../engine/effectifs';
import { gravite } from '../engine/entente';
import { cranEntre, relationsDe, tenantDe, type Partie } from '../engine/factions';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { testDeRegle } from '../engine/reglesChiffrees';
import { possesses } from '../engine/skills';
import { actorStatus } from '../engine/social';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { payerLesGages, refusDuMontant, toucherPourLaCompagnie } from './bourseFlow';
import {
  avecLaCompagnie,
  compagnieParId,
  compagnieQuiAgit,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  estDUnJoueur,
  membresDebout,
  placeDuHeros,
} from './compagnies';
import { aDejaNote, ententeEnvers, faireTomberLEntente, noterLEntente, type Jugee } from './ententes';
import { grantFavor } from './favorFlow';
import { capitaine, ecrireLEffectif, factionDuTenant, gardeDuLieu, hommesDuLieuEntier, postesDeLaFaction, rejoindreUnLieu, tenantEnPersonne } from './garde';
import { griefsDuMonde, reclame, type GriefDetenu } from './griefs';
import { mandatsOuverts } from './mandats';
import { lotDeLObjet, objetsDuPorteur, patchDuTransfert, resolveCarrier } from './monde/carrier';
import { changerDeSeigneur } from './priseDuLieu';
import { refuserGeste } from './refusVisible';
import { gardesSues, type SaitDeLaGarde } from './renseignement';
import { monoStep, openSequence } from './rollSeam';
import { semaineDesEpees, soldeDuJour } from './soldeDesTroupes';
import { avecLeTenant, jouerLOpDeLaTenue } from './tenueFlow';
import { designeLeLieu, placeById } from './worldMap';
import { entrepris } from './gardesDuTest';
import type { GestesDe } from './classesDesActions';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** La règle de la diplomatie, enjeu de son Test. */
const REGLE_DE_LA_DIPLOMATIE = { kind: 'regle', id: 'diplomatie' } as const satisfies EffectSource;

/** Ce qu'une compagnie fait de l'accord, de la proposition ou de l'humeur d'une faction. */
export const GESTES_ENVERS_UNE_FACTION = ['accepter', 'refuser', 'promettreUneFaveur', 'rendre', 'present', 'verserEnArgent', 'verserEnHommes', 'denoncer', 'trahir'] as const;
export type GesteEnversUneFaction = (typeof GESTES_ENVERS_UNE_FACTION)[number];

/** Ce qui se propose : la nature d'un accord, ses parties dans l'ordre de `AccordConclu.entre`, et le rang de qui propose. */
export type Proposition = Pick<Pourparler, 'nature' | 'entre' | 'de'>;

export const deLaFaction = (id: Id<'faction'>): PartieDAccord => ({ faction: { id } });
export const deLaCompagnie = (id: IdDeCompagnie): PartieDAccord => ({ compagnie: { id } });

/** La nature de l'accord `x`, au catalogue. PUR. */
const natureDe = (s: EnJeu, { nature }: Pick<AccordConclu, 'nature'>) => garanti(entreeDe('accords', nature.id, s.catalogue), nature.id, 'nature d’un accord');

/** La partie `p` telle que la jugent les factions. PUR. */
export const jugee = (s: EnJeu, p: PartieDAccord): Jugee => ('faction' in p ? { faction: p.faction.id } : { id: p.compagnie.id, faction: compagnieParId(s, p.compagnie.id)?.faction });

/** La partie `p` telle que la lisent les relations. PUR. */
const enRelation = (s: EnJeu, p: PartieDAccord): Partie => jugee(s, p);

/** La faction de la partie `p` : elle-même, ou celle de la compagnie. PUR. */
const factionDe = (s: EnJeu, p: PartieDAccord): Id<'faction'> | undefined => jugee(s, p).faction;

const nommerLaFaction = (s: EnJeu, id: Id<'faction'>) => garanti(entreeDe('factions', id, s.catalogue), id, 'faction d’un accord');

const nommer = (s: EnJeu, p: PartieDAccord) => ('faction' in p
  ? { id: p.faction.id, nom: nommerLaFaction(s, p.faction.id).label }
  : designeLaCompagnie(s, p.compagnie.id));

/** Les compagnies de la partie `p` : la sienne, ou celles que l'ordinateur mène pour la faction. PUR. */
const compagniesDe = (s: EnJeu, p: PartieDAccord): Compagnie[] =>
  s.compagnies.filter((c) => ('compagnie' in p ? c.id === p.compagnie.id : c.faction === p.faction.id && !estDUnJoueur(c) && !c.garde && c.sert === undefined));

/** Les lieux que tient la partie `p`, et ses postes à chacun. PUR. */
const sesLieux = (s: EnJeu, p: PartieDAccord): { lieu: IdDeLieu; postes: PosteDuLieu[] }[] => {
  const [elle] = compagniesDe(s, p);
  return (s.worldMap?.places ?? []).flatMap(({ id: lieu, guet }) => {
    const postes = 'faction' in p ? postesDeLaFaction(s, p.faction.id, lieu)
      : tenantEnPersonne(s, lieu, elle) ? ['garnison' as const, ...(guet && !guet.faction ? ['guet' as const] : [])] : [];
    return postes.length ? [{ lieu, postes }] : [];
  });
};

/** Les hommes en nombre de la partie `p` : ceux de ses compagnies, et des postes des lieux qu'elle tient. PUR. */
export const hommesEnNombre = (s: EnJeu, p: PartieDAccord): EffectifDuLieu => [
  ...compagniesDe(s, p).map((c) => c.effectif ?? {}), ...sesLieux(s, p).map(({ lieu, postes }) => auxPostes(hommesDuLieuEntier(s, lieu) ?? {}, postes)),
].reduce<EffectifDuLieu>(reunis, {});

/** Ce que la partie `p` sait des garnisons (`gardesSues`). PUR. */
export const ceQueSait = (s: EnJeu, p: PartieDAccord): SaitDeLaGarde => {
  const faction = factionDe(s, p);
  return gardesSues(s, { compagnies: compagniesDe(s, p), ...(faction === undefined ? {} : { faction }) });
};

/** La force de la partie `p` : ses hommes en nombre et les membres debout de ses compagnies ; ceux de ses lieux, tels que les sait `sait`, absent : au
 *  vrai. PUR. */
export const forceDe = (s: EnJeu, p: PartieDAccord, sait?: SaitDeLaGarde): number =>
  (sait ? compagniesDe(s, p).reduce((n, c) => n + nombreDHommes(c.effectif), 0) + sesLieux(s, p).reduce((n, { lieu }) => n + (sait(lieu)?.hommes ?? 0), 0) : nombreDHommes(hommesEnNombre(s, p)))
  + compagniesDe(s, p).reduce((n, c) => n + membresDebout(s, c.id).length, 0);

/** Une semaine de la solde des hommes de chaque partie de `parties`, la moindre, `soldeAuMoinsSous` au moins. PUR. Valeur maison. ADE II 27 l.42 */
const semaineDeSolde = (s: EnJeu, parties: readonly PartieDAccord[], semaines = 1): Money =>
  fromBrass(semaines * Math.max(valeursDesAccords(s.catalogue).soldeAuMoinsSous, Math.min(...parties.map((p) => toBrass(soldeDuJour({ effectif: hommesEnNombre(s, p) }, s.catalogue)) * joursParSemaine(s.catalogue)))));

/** Les semaines d'une échéance de l'accord `x` à l'autre : chacune, pour qui l'on loue. PUR. Valeur maison. */
export const semainesDuDu = (s: EnJeu, x: Pick<AccordConclu, 'nature'>): number => (natureDe(s, x).loue ? 1 : valeursDesAccords(s.catalogue).echeanceSemaines);

/** Les versements que doit l'accord `x` : celui de l'échéance, et ceux qui ont manqué. */
const versementsDus = ({ du }: Pick<AccordConclu, 'du'>): number => 1 + (du?.manques ?? 0);

/** Ce que vaut le dû de l'accord `x` : une semaine de qui l'on loue, ou une semaine de solde par versement dû. PUR. */
export const montantDuDu = (s: EnJeu, x: Pick<AccordConclu, 'nature' | 'entre' | 'du'>): Money => {
  const [, seconde] = x.entre;
  return natureDe(s, x).loue && 'compagnie' in seconde ? semaineDesEpees(s, seconde.compagnie.id) : semaineDeSolde(s, x.entre, versementsDus(x));
};

/** Ce que coûte un présent de la compagnie `id`. PUR. */
export const prixDuPresent = (s: EnJeu, id: IdDeCompagnie): Money => semaineDeSolde(s, [deLaCompagnie(id)]);

/** Les hommes que la compagnie `c` verse pour l'accord `x` : un sur `hommesUnSur` des siens par versement dû, un au moins ; 0 : elle n'en a pas assez. PUR. Valeur maison. LDB 54 l.86 */
export const hommesDuDu = (s: EnJeu, c: Compagnie, x: Pick<AccordConclu, 'du'>): number => {
  const nombre = nombreDHommes(c.effectif);
  const dus = versementsDus(x) * Math.max(1, Math.floor(nombre / valeursDesAccords(s.catalogue).hommesUnSur));
  return dus <= nombre ? dus : 0;
};

export const semainesDepuis = (s: EnJeu, quand: number): number => (s.gameTime - quand) / minutesParSemaine(s.catalogue);

/** L'accord qui lie `a` et `b` ; `undefined` : aucun. PUR. */
export const accordEntre = (s: Pick<Jeu, 'accords'>, a: PartieDAccord, b: PartieDAccord): AccordConclu | undefined => s.accords.find((x) => sontLies(x.entre, a, b));

/** La proposition que fait à la compagnie `id` la faction `faction`, et qui attend sa réponse. PUR. */
export const propositionRecue = (s: Pick<Jeu, 'pourparlers' | 'accords'>, id: IdDeCompagnie, faction: Id<'faction'>): Pourparler | undefined =>
  accordEntre(s, deLaCompagnie(id), deLaFaction(faction)) ? undefined : s.pourparlers.find((x) => !x.refuse && memePartie(x.entre[x.de], deLaFaction(faction)) && memePartie(x.entre[1 - x.de], deLaCompagnie(id)));

/** La proposition de la compagnie `id` que la faction `faction` a refusée il y a peu. PUR. */
export const propositionRefusee = (s: Pick<Jeu, 'pourparlers'>, id: IdDeCompagnie, faction: Id<'faction'>): Pourparler | undefined =>
  s.pourparlers.find((x) => x.refuse === 'refuse' && memePartie(x.entre[x.de], deLaCompagnie(id)) && memePartie(x.entre[1 - x.de], deLaFaction(faction)));

/** Le premier héros de la compagnie `id` à pouvoir se marier : vivant, de Statut Or, et pas déjà époux. PUR. MSR 80 l.73 */
const aMarier = (s: EnJeu, id: IdDeCompagnie) =>
  effectifDeLaCompagnie(s, id).find((h) => !h.dead && actorStatus(h, s.catalogue).tier === 'or' && !s.accords.some((x) => x.epoux === h.id));

/** La partie `p` fait-elle la loi, ou vit-elle hors d'elle : d'une faction à délits, ou un des siens est recherché. PUR. DSLF 091 ; DSLF 102 l.21-25 */
function devantLaLoi(s: EnJeu, p: PartieDAccord): 'justice' | 'horsLaLoi' | undefined {
  const f = entreeDe('factions', factionDe(s, p), s.catalogue);
  if ('faction' in p && f?.justice) return 'justice';
  return f?.delits || ('compagnie' in p && mandatsOuverts(s).some((m) => m.compagnie === p.compagnie.id)) ? 'horsLaLoi' : undefined;
}

/** Les accords que passe la faction `id`, tant qu'elle a des hommes ; `undefined` : aucun. PUR. */
export const traite = (s: EnJeu, id: Id<'faction'>) => (forceDe(s, deLaFaction(id)) > 0 ? entreeDe('factions', id, s.catalogue)?.traite : undefined);

/** Les objets que réclame la faction `faction` et que détient la compagnie `id`. PUR. */
const prisesARendre = (s: EnJeu, id: IdDeCompagnie, faction: Id<'faction'>): GriefDetenu[] => griefsDuMonde(s).filter((g) => g.grief.lese === faction && g.compagnie === id);

/** La compagnie `id` et la faction `faction` se comprennent-elles : une faction sans langue à elle ; un membre debout possède la sienne ; ou qui parle pour elle, au lieu où se tient la compagnie
 *  (`capitaine`), en possède une d'un membre debout. PUR. CRB 020 l.155 ; Lustria 54 l.81, l.89 ; Lustria 57 l.41 */
export function seComprennent(s: EnJeu, id: IdDeCompagnie, faction: Id<'faction'>): boolean {
  const langue = entreeDe('factions', faction, s.catalogue)?.langue;
  if (!langue) return true;
  const debout = membresDebout(s, id);
  const parle = (spec: string | undefined) => debout.some((h) => possesses(h, { id: 'langue', spec }, s.catalogue));
  if (parle(langue)) return true;
  const lieu = compagnieParId(s, id)?.position?.lieu;
  const garde = lieu === undefined || factionDuTenant(s, lieu) !== faction ? undefined : gardeDuLieu(s, lieu);
  return lieu !== undefined && garde !== undefined && capitaine(s, { lieu, garde }).heros.skills.some((k) => refCouvre({ id: 'langue' }, k) && parle(k.spec));
}

/** Les factions en guerre avec la partie `p`. PUR. */
const ennemies = (s: EnJeu, p: PartieDAccord): Id<'faction'>[] => {
  const relations = relationsDe(s);
  return collectionDuCatalogue('factions', s.catalogue).flatMap(({ id }) => (cranEntre(relations, enRelation(s, p), { faction: id }) === 'guerre' ? [id] : []));
};

/** La faction `id` ne prend ni ne verse d'argent. PUR. */
const refuseLArgent = (s: EnJeu, id: Id<'faction'>): boolean => !!entreeDe('factions', id, s.catalogue)?.sansArgent;

/** Ce qui empêche la proposition `x`, d'où qu'elle vienne : ce qui empêche l'accord (`empechementDeLAccord`), puis deux parties qui ne se comprennent pas (`seComprennent`), deux factions quand chacune a sa langue ;
 *  `null` : rien. PUR. */
function empechement(s: EnJeu, x: Proposition): RaisonDuRefus | null {
  const empeche = empechementDeLAccord(s, x);
  if (empeche) return empeche;
  const [a, b] = x.entre;
  const entendues = 'faction' in a && 'faction' in b ? entreeDe('factions', a.faction.id, s.catalogue)?.langue === entreeDe('factions', b.faction.id, s.catalogue)?.langue
    : 'faction' in a ? 'compagnie' in b && seComprennent(s, b.compagnie.id, a.faction.id) : !('faction' in b) || seComprennent(s, a.compagnie.id, b.faction.id);
  return entendues ? null : { motif: 'neSeComprennentPas' };
}

/** Ce qui empêche l'accord que propose `x`, qu'on se comprenne ou non : ce qui ne se demande pas à ce rang ; une faction qui ne traite pas, ou pas de mariage, ou pas d'argent ; la loi et qui la fuit ; deux parties déjà liées, ou du même camp ; un objet qu'elle réclame à la
 *  compagnie, qu'un accord ne ferait pas oublier (`seBattent`) ; une compagnie sans troupe, qui sert une autre maison ou tient déjà un lieu ; un créancier trop faible ; nul à marier ; un employeur sans ennemi ; un accord qui n'apporterait rien à qui le
 *  propose ; `null` : rien. PUR. LDB 54 l.84-86 ; AA 21 l.5 */
function empechementDeLAccord(s: EnJeu, { nature, entre, de }: Proposition): RaisonDuRefus | null {
  const { dit, cran, troupes, redevable, loue, mariage, fief } = natureDe(s, { nature });
  const enArgent = loue || mariage || (redevable && !redevable.verse.includes('verserEnHommes'));
  const [debiteur, creancier] = entre;
  const deFactionACompagnie = 'faction' in debiteur && 'compagnie' in creancier, deCompagnieAFaction = 'compagnie' in debiteur && 'faction' in creancier;
  if (!dit[de === 0 ? 'premiere' : 'seconde'] || (loue && !deFactionACompagnie) || (fief && !deCompagnieAFaction)) return { motif: 'neSeDemandePas' };
  if (loue && s.reglageDuTour?.rendLaMain && memePartie(creancier, deLaCompagnie(s.compagnieDuGroupe))) return { motif: 'neSeDemandePas' };
  if (entre.some((p) => 'faction' in p && !(mariage || fief ? traite(s, p.faction.id) === 'mariages' : traite(s, p.faction.id)))) return { motif: 'neTraitePas' };
  if (enArgent && entre.some((p) => 'faction' in p && refuseLArgent(s, p.faction.id))) return { motif: 'neVeutPasDArgent' };
  const compagnie = entre.flatMap((p) => ('compagnie' in p ? [p.compagnie.id] : []))[0];
  const loi = entre.map((p) => devantLaLoi(s, p));
  if (loi.includes('justice') && loi.includes('horsLaLoi')) return { motif: 'horsLaLoi' };
  if (accordEntre(s, debiteur, creancier)) return { motif: 'dejaLies' };
  const siennes = entre.map((p) => factionDe(s, p));
  if (fief && 'compagnie' in debiteur) {
    const c = compagnieParId(s, debiteur.compagnie.id);
    if (!c) return { motif: 'compagnieHorsDeLaPartie' };
    if (siennes[0] !== undefined && siennes[0] !== siennes[1]) return { motif: 'sertUnAutre' };
    if (s.worldMap?.places.some((p) => tenantEnPersonne(s, p.id, c))) return { motif: 'tientDejaUnLieu' };
    if (siennes[1] === undefined || fiefARemettre(s, siennes[1]) === undefined) return { motif: 'sansFiefARemettre' };
  } else if (siennes[0] !== undefined && siennes[0] === siennes[1]) return { motif: 'dejaDesSiens' };
  if (compagnie !== undefined && entre.some((p) => 'faction' in p && reclame(s)(p.faction.id, compagnie))) return { motif: 'butinReclame' };
  const sansTroupe = troupes && entre.find((p) => 'compagnie' in p && nombreDHommes(hommesEnNombre(s, p)) === 0);
  if (sansTroupe) return { motif: 'sansTroupe', compagnie: dataLabel(nommer(s, sansTroupe).nom) };
  const exige = de === 1 ? redevable?.exige : undefined;
  if (exige && forceDe(s, creancier, ceQueSait(s, debiteur)) < exige.rapport * forceDe(s, debiteur)) return { motif: 'tropFaible' };
  if (mariage && entre.some((p) => 'compagnie' in p && !aMarier(s, p.compagnie.id))) return { motif: 'nulAMarier' };
  if (loue) {
    const adverses = ennemies(s, debiteur);
    if (!adverses.length) return { motif: 'sansEnnemi' };
    const relations = relationsDe(s);
    const dejaLouee = s.accords.some((x) => natureDe(s, x).loue && memePartie(x.entre[1], creancier));
    return dejaLouee || adverses.some((faction) => cranEntre(relations, enRelation(s, creancier), { faction }) === 'allie') ? { motif: 'sertUnAutre' } : null;
  }
  if (!fief && !mariage && !exige && gravite(cranEntre(relationsDe(s), enRelation(s, debiteur), enRelation(s, creancier))) <= gravite(cran)) return { motif: 'dejaEnPaix' };
  return null;
}

/** Ce qui empêche la proposition `x` (`empechement`), ou celles des dernières semaines : l'une des deux a refusé ou trahi il y a peu, ou qui propose l'a déjà fait cette semaine, à qui que ce soit. PUR. */
export function refusDeLaProposition(s: EnJeu, x: Proposition): RaisonDuRefus | null {
  const qui = x.entre[x.de];
  const empeche = empechement(s, x);
  if (empeche) return empeche;
  if (s.pourparlers.some((p) => p.refuse && sontLies(p.entre, ...x.entre))) return { motif: 'refusRecent' };
  if (s.pourparlers.some((p) => memePartie(p.entre[p.de], qui) && semainesDepuis(s, p.le) < 1)) return { motif: 'dejaPropose' };
  return null;
}

/** Les parties `a` et `b` sont-elles en guerre avec la même faction. PUR. */
export function ontUnEnnemiCommun(s: EnJeu, a: PartieDAccord, b: PartieDAccord): boolean {
  const siennes = ennemies(s, a);
  return siennes.length > 0 && ennemies(s, b).some((id) => siennes.includes(id));
}

/** Ce que pèse la proposition `x` aux yeux de la faction à qui on la fait. PUR. LDB 54 l.84-86 ; DSLF 100 l.9-11 */
export function enjeuxDe(s: EnJeu, x: Proposition): Enjeux {
  const { entente, redevable } = natureDe(s, x);
  const [demande, sollicite] = [x.entre[x.de], x.entre[1 - x.de]];
  const faction = garanti('faction' in sollicite ? sollicite.faction.id : undefined, x.nature.id, 'faction sollicitée');
  return {
    entente: ententeEnvers(s, faction, jugee(s, demande)),
    attendue: (x.de === 1 ? redevable?.exige?.entente : undefined) ?? entente,
    rapport: forceDe(s, demande, ceQueSait(s, sollicite)) / Math.max(1, forceDe(s, sollicite)),
    ennemiCommun: ontUnEnnemiCommun(s, demande, sollicite),
  };
}

const direLAccord = (get: Get, { nature, entre }: Pick<AccordConclu, 'nature' | 'entre'>, par: 0 | 1, suite: Exclude<SuiteDUnAccord, { lieu: unknown }>['suite'] | { fief: IdDeLieu }): void => {
  const s = get();
  s.ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'accord', numero: garanti(s.tourDeCampagne, nature.id, 'tour d’un accord').numero, accord: { id: nature.id, nom: natureDe(s, { nature }).label }, par: nommer(s, entre[par]), envers: nommer(s, entre[1 - par]),
    ...(typeof suite === 'string' ? { suite } : { suite: 'fief', lieu: designeLeLieu(s.worldMap, suite.fief) }),
  } });
};

/** La partie `de` verse `montant` à la partie `a` : seules les compagnies des joueurs ont une bourse. Rend le refus du payeur. */
function verser(get: Get, set: Ecrire, de: PartieDAccord, a: PartieDAccord, montant: Money): RaisonDuRefus | null {
  const refus = 'compagnie' in de ? payerLesGages(get, set, montant, { libelle: t('bourse.source.accord') }, { compagnie: de.compagnie.id }) : null;
  if (!refus && 'compagnie' in a) get().ecrireAuJournal(toucherPourLaCompagnie(get, set, a.compagnie.id, montant, { libelle: t('bourse.source.accord') }), a.compagnie.id);
  return refus;
}

/** Ce que coûte la dot de la proposition `x` ; `undefined` : elle n'en demande pas. PUR. MSR 80 l.73 */
export const dotDe = (s: EnJeu, x: Proposition): Money | undefined => {
  const { mariage } = natureDe(s, x);
  return mariage && semaineDeSolde(s, x.entre, mariage.dot);
};

const memeProposition = (a: Proposition, b: Proposition): boolean => a.nature.id === b.nature.id && a.de === b.de && a.entre.every((p, i) => memePartie(p, b.entre[i]));

/** La proposition `x` est acceptée, emportée par la Faveur `faveur` s'il y en a une : qui l'a faite paie la dot, qui reçoit un lieu entre au service de qui le lui remet, et l'accord court. */
export function conclure(get: Get, set: Ecrire, x: Proposition, faveur?: string): void {
  const s = get();
  const { redevable, fief } = natureDe(s, x);
  const [debiteur, creancier] = x.entre;
  const dot = dotDe(s, x);
  const epoux = dot && x.entre.flatMap((p) => ('compagnie' in p ? aMarier(s, p.compagnie.id)?.id ?? [] : []))[0];
  if (dot) verser(get, set, x.entre[x.de], x.entre[1 - x.de], dot);
  set((e: Jeu) => ({
    pourparlers: e.pourparlers.flatMap((p) => (!sontLies(p.entre, debiteur, creancier) ? [p] : memeProposition(p, x) ? [{ nature: p.nature, entre: p.entre, de: p.de, le: p.le }] : [])),
    accords: [...e.accords, {
      nature: { id: x.nature.id }, entre: x.entre, depuis: e.gameTime, ...(epoux ? { epoux } : {}), ...(faveur === undefined ? {} : { faveur }),
      ...(redevable ? { du: { echeance: e.gameTime + semainesDuDu(s, x) * minutesParSemaine(s.catalogue), manques: 0 } } : {}),
    }],
  }));
  direLAccord(get, x, x.de, 'conclu');
  const seigneur = factionDe(s, creancier);
  if (!fief || !('compagnie' in debiteur) || seigneur === undefined) return;
  jouerLOpDeLaTenue(get, set, { op: 'changerDeFaction', compagnie: { id: debiteur.compagnie.id }, faction: { id: seigneur } });
  remettreLeFief(get, set, accordEntre(get(), debiteur, creancier)!, garanti(fiefARemettre(get(), seigneur), seigneur, 'lieu à remettre'));
}

/** Écrit la proposition `x` parmi les pourparlers, refusée ou en attente, à la place de la même. */
const noterLeRefus = (set: Ecrire, x: Proposition): void =>
  set((s: Jeu) => ({ pourparlers: s.pourparlers.map((p) => (memeProposition(p, x) ? { ...p, refuse: 'refuse' as const } : p)) }));

/** La faction sollicitée tranche la proposition `x`, faite avec `dr` DR : elle accepte (`interet`), ou refuse. */
function trancher(get: Get, set: Ecrire, x: Proposition, dr: number): void {
  if (interet(enjeuxDe(get(), x), get().catalogue, dr) >= 0) return conclure(get, set, x);
  noterLeRefus(set, x);
  if (x.entre.some((p) => 'compagnie' in p)) direLAccord(get, x, x.de, 'refuse');
}

/** La proposition `x` est faite : une faction la tranche (`trancher`) ; un joueur a la semaine pour répondre. */
export function proposer(get: Get, set: Ecrire, x: Proposition): void {
  set((s: Jeu) => ({ pourparlers: [...s.pourparlers, { nature: { id: x.nature.id }, entre: x.entre, de: x.de, le: s.gameTime }] }));
  if ('faction' in x.entre[1 - x.de]) return trancher(get, set, x, 0);
  direLAccord(get, x, x.de, 'propose');
}

const ecrireLAccord = (set: Ecrire, x: AccordConclu, f: (x: AccordConclu) => AccordConclu | null): void =>
  set((s: Jeu) => ({ accords: s.accords.flatMap((y) => (sontLies(y.entre, ...x.entre) ? f(y) ?? [] : [y])) }));

/** Qui tient un lieu par l'accord `x` quitte le service de qui le lui a remis, s'il y est encore. */
function rendreSaFoi(get: Get, set: Ecrire, x: AccordConclu): void {
  const s = get();
  const [vassal, seigneur] = x.entre;
  if (natureDe(s, x).fief && 'compagnie' in vassal && factionDe(s, vassal) !== undefined && factionDe(s, vassal) === factionDe(s, seigneur)) {
    jouerLOpDeLaTenue(get, set, { op: 'changerDeFaction', compagnie: { id: vassal.compagnie.id }, faction: null });
  }
}

/** La partie de rang `rang` trahit l'accord `x` : il finit, chacune tombe pour l'autre au cran de sa rupture, et toute faction qui traite s'en souvient ; elles ne se parlent plus quelques semaines, et un vassal garde son fief et
 *  quitte la faction. LDB 54 l.86 ; DSLF 100 l.9-11 */
export function trahir(get: Get, set: Ecrire, x: AccordConclu, rang: 0 | 1): void {
  const { rupture } = natureDe(get(), x);
  direLAccord(get, x, rang, 'trahi');
  ecrireLAccord(set, x, () => null);
  set((s: Jeu) => ({ pourparlers: [...s.pourparlers.filter((p) => !sontLies(p.entre, ...x.entre)), { nature: x.nature, entre: x.entre, de: rang, le: s.gameTime, refuse: 'trahi' as const }] }));
  rendreSaFoi(get, set, x);
  const s = get();
  for (const [p, autre] of [x.entre, [x.entre[1], x.entre[0]] as const]) {
    if ('faction' in p) faireTomberLEntente(get, set, p.faction.id, jugee(s, autre), rupture);
  }
  const siennes = x.entre.map((p) => factionDe(s, p));
  noterLEntente(get, set, collectionDuCatalogue('factions', s.catalogue).flatMap((f) => (f.traite && !siennes.includes(f.id) ? [f.id] : [])), [jugee(s, x.entre[rang])], 'parjure');
}

/** Le lieu que le seigneur `faction` remettrait en fief : le moins gardé de ceux qu'elle tient, hors d'une ville gouvernée, s'il lui en reste un autre ; `undefined` : aucun. PUR. Valeur maison. LDB 54 l.84-86 */
export function fiefARemettre(s: EnJeu, faction: Id<'faction'>): IdDeLieu | undefined {
  const siens = (s.worldMap?.places ?? []).filter((p) => {
    const tenant = tenantDe(s, { lieu: p.id });
    return tenant !== null && 'faction' in tenant && tenant.faction.id === faction;
  });
  const gardes = (l: IdDeLieu) => nombreDHommes(hommesDuLieuEntier(s, l));
  return siens.length < 2 ? undefined : siens.filter((p) => !p.gouvernement).map((p) => p.id).sort((a, b) => gardes(a) - gardes(b))[0];
}

/** Les soldats du lieu `lieu` le quittent ; rend ceux qu'il comptait. */
function retirerLaGarnison(get: Get, set: Ecrire, lieu: IdDeLieu): EffectifDuLieu {
  const soldats = auxPostes(placeById(get().worldMap!, lieu)?.effectif ?? {}, ['garnison']);
  ecrireLEffectif(get, set, lieu, (e) => manquantsEntre(e, soldats));
  return soldats;
}

/** Le seigneur de l'accord `x` remet le lieu `lieu` à son vassal : ses soldats rejoignent un autre de ses lieux, le Guet et la milice restent. LDB 54 l.84-86 */
function remettreLeFief(get: Get, set: Ecrire, x: AccordConclu, lieu: IdDeLieu): void {
  const [vassal, seigneur] = x.entre;
  const partis = retirerLaGarnison(get, set, lieu);
  set((s: Jeu) => ({ tenants: avecLeTenant(s.tenants, { lieu }, vassal) }));
  changerDeSeigneur(get, set, lieu);
  rejoindreUnLieu(get, set, factionDe(get(), seigneur), lieu, partis, lieu);
  ecrireLAccord(set, x, (y) => ({ ...y, fief: { id: lieu } }));
  direLAccord(get, x, 1, { fief: lieu });
}

/** Le vassal rend le fief de l'accord `x` à son seigneur, et en emmène sa garnison. LDB 54 l.84-86 */
function rendreLeFief(get: Get, set: Ecrire, x: AccordConclu): void {
  const s = get();
  const [vassal, seigneur] = x.entre;
  const lieu = x.fief?.id;
  const faction = factionDe(s, seigneur);
  if (lieu === undefined || faction === undefined || !('compagnie' in vassal) || !tenantEnPersonne(s, lieu, compagnieParId(s, vassal.compagnie.id)!)) return;
  const soldats = retirerLaGarnison(get, set, lieu);
  if (nombreDHommes(soldats) > 0) set((y: Jeu) => ({ compagnies: avecLaCompagnie(y.compagnies, vassal.compagnie.id, (c) => ({ ...c, effectif: reunis(c.effectif ?? {}, soldats) })) }));
  jouerLOpDeLaTenue(get, set, { op: 'changerDeTenant', lieu: { lieu: { id: lieu } }, tenant: { faction: { id: faction } } });
  changerDeSeigneur(get, set, lieu);
}

/** L'accord `x` finit sans que nul ne le trahisse. */
function finir(get: Get, set: Ecrire, x: AccordConclu, suite: 'echu' | 'denonce', par: 0 | 1): void {
  direLAccord(get, x, par, suite);
  if (suite === 'denonce') rendreLeFief(get, set, x);
  ecrireLAccord(set, x, () => null);
  rendreSaFoi(get, set, x);
}

/** Les accords de la compagnie `id`, qui sort de la partie, sont échus ; ses pourparlers tombent. */
export function finirLesAccordsDe(get: Get, set: Ecrire, id: IdDeCompagnie): void {
  const sien = ({ entre }: Pick<AccordConclu, 'entre'>): boolean => entre.some((p) => memePartie(p, deLaCompagnie(id)));
  for (const x of get().accords.filter(sien)) finir(get, set, x, 'echu', 0);
  set((s: Jeu) => ({ pourparlers: s.pourparlers.filter((p) => !sien(p)) }));
}

/** L'accord `x` est-il à son terme. PUR. */
const estATerme = (s: EnJeu, x: AccordConclu): boolean => {
  const { semaines } = natureDe(s, x);
  return semaines !== undefined && semainesDepuis(s, x.depuis) >= semaines;
};

/** L'accord `x` n'a-t-il plus de raison d'être : son époux mort, le lieu qu'il confiait perdu, une partie disparue, ou qui le tenait passé au service d'un autre. PUR. */
function estCaduc(s: EnJeu, x: AccordConclu): boolean {
  const { fief } = natureDe(s, x);
  if (x.entre.some((p) => ('compagnie' in p ? !compagnieParId(s, p.compagnie.id) : forceDe(s, p) === 0))) return true;
  const [gardien] = x.entre;
  if (x.fief && 'compagnie' in gardien && !tenantEnPersonne(s, x.fief.id, compagnieParId(s, gardien.compagnie.id)!)) return true;
  const epoux = x.epoux === undefined ? undefined : placeDuHeros(s, x.epoux)?.heros;
  return (x.epoux !== undefined && (!epoux || !!epoux.dead)) || (!!fief && 'compagnie' in x.entre[0] && factionDe(s, x.entre[0]) !== factionDe(s, x.entre[1]));
}

/** La compagnie que loue l'accord `x` se tient-elle chez son employeur, ou chez l'un de ses ennemis. PUR. Valeur maison. */
function sertSonEmployeur(s: EnJeu, x: AccordConclu): boolean {
  const [employeur, louee] = x.entre;
  const lieu = 'compagnie' in louee ? compagnieParId(s, louee.compagnie.id)?.position?.lieu : undefined;
  const chez = lieu === undefined ? undefined : factionDuTenant(s, lieu);
  return chez !== undefined && (chez === factionDe(s, employeur) || ennemies(s, employeur).includes(chez));
}

/** Ce que l'échéance de l'accord `x` fait de son dû : une faction s'acquitte toujours, sauf de qui elle loue sans qu'il ait servi ; un joueur l'a versé avant, ou y manque, et le deuxième manque de suite est une
 *  trahison. Valeurs maison. EDOC 027 l.7 */
function solderLeDu(get: Get, set: Ecrire, x: AccordConclu): void {
  const s = get();
  const du = x.du!;
  const [debiteur, creancier] = x.entre;
  const { loue } = natureDe(s, x);
  const paye = 'faction' in debiteur && (!loue || !!du.servi);
  if (paye) {
    verser(get, set, debiteur, creancier, montantDuDu(s, x));
    if ('compagnie' in creancier) direLAccord(get, x, 0, 'verse');
  }
  const regle = paye || du.regle;
  const manques = regle || loue ? 0 : du.manques + 1;
  ecrireLAccord(set, x, (y) => ({ ...y, du: { echeance: du.echeance + semainesDuDu(s, x) * minutesParSemaine(s.catalogue), manques } }));
  if (loue) return paye ? undefined : direLAccord(get, x, 1, 'sansService');
  if (regle) return paye && 'faction' in creancier ? noterLEntente(get, set, [creancier.faction.id], [jugee(s, debiteur)], 'duRegle') : undefined;
  if (manques >= valeursDesAccords(s.catalogue).manquesAdmis) return trahir(get, set, x, 0);
  direLAccord(get, x, 0, 'manque');
  if ('faction' in creancier) noterLEntente(get, set, [creancier.faction.id], [jugee(s, debiteur)], 'duManque');
}

/** Les accords et les pourparlers à la clôture d'un tour : ce qui est caduc finit, ce qui est dû se solde, une proposition restée une semaine sans réponse est refusée, un vieux refus s'oublie. */
export function suivreLesAccords(get: Get, set: Ecrire): void {
  if (!regle('diplomatie', get().catalogue)) return;
  for (const x of get().accords) {
    if (estCaduc(get(), x)) {
      finir(get, set, x, 'echu', 0);
      continue;
    }
    if (natureDe(get(), x).loue && x.du && !x.du.servi && sertSonEmployeur(get(), x)) ecrireLAccord(set, x, (y) => ({ ...y, du: { ...y.du!, servi: true } }));
    const enCours = accordEntre(get(), ...x.entre)!;
    if (enCours.du && enCours.du.echeance <= get().gameTime) solderLeDu(get, set, enCours);
    if (!estATerme(get(), x) || !accordEntre(get(), ...x.entre)) continue;
    finir(get, set, x, 'echu', 0);
    const [employeur, louee] = x.entre;
    if (enCours.du?.servi && 'faction' in employeur) noterLEntente(get, set, [employeur.faction.id], [jugee(get(), louee)], 'duRegle');
  }
  const s = get();
  const { refusSemaines } = valeursDesAccords(s.catalogue);
  set({ pourparlers: s.pourparlers.flatMap((p) => {
    const age = semainesDepuis(s, p.le);
    return age >= refusSemaines ? [] : age >= 1 && !p.refuse && !accordEntre(s, ...p.entre) ? [{ ...p, refuse: 'refuse' as const }] : [p];
  }) });
}

/** Ce qui ferme à la compagnie `id` toute diplomatie : la règle éteinte ; en combat, sous une rencontre révélée ; aucun tour ; une compagnie inconnue, ou que nul joueur ne mène. PUR. */
function refusDeNegocier(s: EnJeu, id: IdDeCompagnie): RaisonDuRefus | null {
  if (!regle('diplomatie', s.catalogue)) return { motif: 'regleEteinte', regle: { id: REGLE_DE_LA_DIPLOMATIE.id } };
  if (!s.tourDeCampagne) return { motif: 'aucunTour' };
  const agit = compagnieQuiAgit(s, id);
  return agit.refus ?? (estDUnJoueur(agit.c) ? null : { motif: 'compagnieHorsDeLaPartie' });
}

/** La proposition de l'accord `accord` que fait la compagnie `id` à la faction `faction` ; `doit` : c'est elle qui en devrait le dû. PUR. */
export const propositionDe = (id: IdDeCompagnie, faction: Id<'faction'>, accord: Id<'accord'>, doit: boolean): Proposition =>
  ({ nature: { id: accord }, entre: doit ? [deLaCompagnie(id), deLaFaction(faction)] : [deLaFaction(faction), deLaCompagnie(id)], de: doit ? 0 : 1 });

/** Ce qui refuse à la compagnie `id` de proposer `x` (`refusDeNegocier`, `refusDeLaProposition`) : personne debout pour parler, ou une dot qu'elle ne peut payer ; `null` : elle le propose. PUR. */
export function refusDeProposerUnAccord(s: EnJeu, id: IdDeCompagnie, x: Proposition): RaisonDuRefus | null {
  const refus = refusDeNegocier(s, id) ?? refusDeLaProposition(s, x);
  if (refus) return refus;
  if (!membresDebout(s, id).length) return { motif: 'chefAbsent', compagnie: dataLabel(compagnieParId(s, id)!.label) };
  const dot = dotDe(s, x);
  return dot ? refusDuMontant(s, dot, { compagnie: id }) : null;
}

/** Ce qui refuse à la compagnie `id` le geste `geste` envers la faction `faction` : ce qui lui ferme toute diplomatie (`refusDeNegocier`), puis, au geste, nulle proposition ou une qui ne tient plus ; une faction qui
 *  l'estime déjà, ou un présent déjà fait cette semaine, ou d'argent à qui n'en veut pas, ou sans se comprendre ; rien qu'elle réclame ; rien qu'elle ait refusé, une Faveur qu'on lui doit déjà, ou personne pour la promettre ; nul accord, rien à verser, ou pas de quoi ; un accord
 *  à terme, trop jeune, un dû en retard, ou un mariage, pour le dénoncer ; `null` : elle le fait. PUR. */
export function refusEnversLaFaction(s: EnJeu, id: IdDeCompagnie, faction: Id<'faction'>, geste: GesteEnversUneFaction): RaisonDuRefus | null {
  const ferme = refusDeNegocier(s, id);
  if (ferme) return ferme;
  const c = compagnieParId(s, id)!;
  const moi = deLaCompagnie(id);
  if (geste === 'accepter' || geste === 'refuser') {
    const x = propositionRecue(s, id, faction);
    return !x ? { motif: 'sansProposition' } : geste === 'refuser' ? null : empechement(s, x);
  }
  if (geste === 'promettreUneFaveur') {
    const x = propositionRefusee(s, id, faction);
    if (!x || !natureDe(s, x).faveur) return { motif: 'sansRefus' };
    if ((s.favors ?? []).some((f) => f.faction === faction && f.sens === 'due')) return { motif: 'serviceDejaDu' };
    return empechement(s, x) ?? (membresDebout(s, id).length ? null : { motif: 'chefAbsent', compagnie: dataLabel(c.label) });
  }
  if (geste === 'rendre') return prisesARendre(s, id, faction).length ? null : { motif: 'rienARendre' };
  if (geste === 'present') {
    const p = jugee(s, moi);
    if (!traite(s, faction)) return { motif: 'neTraitePas' };
    if (refuseLArgent(s, faction)) return { motif: 'neVeutPasDArgent' };
    if (!seComprennent(s, id, faction)) return { motif: 'neSeComprennentPas' };
    if (p.faction === faction) return { motif: 'dejaDesSiens' };
    if (ententeEnvers(s, faction, p) >= valeursDesAccords(s.catalogue).ententeAcquise) return { motif: 'dejaBienVu' };
    return aDejaNote(s, faction, p, 'cadeau') ? { motif: 'cadeauRecent' } : refusDuMontant(s, prixDuPresent(s, id), { compagnie: id });
  }
  const x = accordEntre(s, moi, deLaFaction(faction));
  if (!x) return { motif: 'sansAccord' };
  const { semaines, mariage, redevable } = natureDe(s, x);
  const doit = rangDansLAccord(x.entre, moi) === 0;
  switch (geste) {
    case 'verserEnArgent':
    case 'verserEnHommes':
      if (!x.du || !doit || !redevable?.verse.includes(geste)) return { motif: 'rienADevoir' };
      if (x.du.regle) return { motif: 'dejaVerse' };
      return geste === 'verserEnArgent' ? refusDuMontant(s, montantDuDu(s, x), { compagnie: id }) : hommesDuDu(s, c, x) > 0 ? null : { motif: 'sansTroupe', compagnie: dataLabel(c.label) };
    case 'denoncer':
      if (semaines !== undefined) return { motif: 'accordATerme' };
      if (mariage) return { motif: 'mariageIndissoluble' };
      if (semainesDepuis(s, x.depuis) < valeursDesAccords(s.catalogue).ruptureSemaines) return { motif: 'accordTropNeuf' };
      return doit && x.du?.manques ? { motif: 'duEnRetard' } : null;
    case 'trahir': return null;
  }
}

/** Les noms des objets que la compagnie `id` rendrait à la faction `faction` (geste `rendre`). PUR. */
export const nomsDesPrises = (s: EnJeu, id: IdDeCompagnie, faction: Id<'faction'>): string[] => prisesARendre(s, id, faction).map(({ objet }) => objet.label);

/** La compagnie `id` rend à la faction `faction` chaque objet qu'elle lui réclame : il quitte la partie, son grief éteint, et la faction qui ne l'estime pas déjà le note. Lustria 85 l.23-51 ; MyEdO/game#8116 */
function rendreLesPrises(get: Get, set: Ecrire, id: IdDeCompagnie, faction: Id<'faction'>): void {
  const s = get();
  const prises = prisesARendre(s, id, faction);
  const { patch, faits } = patchDuTransfert(s, prises.map(({ objet, porteur }) => ({ de: porteur, lot: lotDeLObjet(objetsDuPorteur(garanti(resolveCarrier(s, porteur), porteur, 'porteur d’une prise')), objet.uid) })), s.catalogue, { entite: REGLE_DE_LA_DIPLOMATIE });
  set(patch);
  const numero = garanti(s.tourDeCampagne, id, 'tour où l’on rend').numero;
  get().ecrireAuJournal([...faits, ...prises.map(({ objet }) => ({ sorte: 'tour' as const, fait: { genre: 'grief-eteint' as const, numero, objet: { id: objet.uid, nom: objet.label }, compagnie: designeLaCompagnie(s, id) } }))]);
  if (ententeEnvers(s, faction, jugee(s, deLaCompagnie(id))) < valeursDesAccords(s.catalogue).ententeAcquise) noterLEntente(get, set, [faction], [jugee(s, deLaCompagnie(id))], 'butinRendu');
}

/** Le Test de Charme des membres debout de la compagnie `id` qui propose l'accord `accord` à la faction `faction` (`propositionDe`). PUR. CRB 028 l.150-152 */
export function epreuveDeNegociation(s: EnJeu, id: IdDeCompagnie, faction: Id<'faction'>, accord: Id<'accord'>, doit: boolean) {
  const { skill, difficulty } = testDeRegle(REGLE_DE_LA_DIPLOMATIE.id, 'negocier', s.catalogue);
  return garanti(monoStep({
    id: `negociation-${id}`, kind: 'negociation', label: dataLabel(natureDe(s, { nature: { id: accord } }).label), difficulty, stake: derivedStake(REGLE_DE_LA_DIPLOMATIE, s.catalogue),
    test: { skill }, groupe: { membres: membresDebout(s, id) }, meta: { faction, accord, doit, compagnies: [id] },
  }, s.catalogue), accord, 'Test de la négociation');
}

/** L'issue de la négociation de l'étape `step` : la faction tranche, au DR de qui a parlé, si rien ne s'y oppose plus. */
function jugerLaNegociation(get: Get, set: Ecrire, step: CascadeStep): void {
  const { faction, accord, doit, compagnies } = garanti(step.meta, step.id, 'accord proposé');
  const x = propositionDe(garanti(compagnies, step.id, 'compagnie qui propose')[0], garanti(faction, step.id, 'faction de l’accord'), garanti(accord, step.id, 'accord proposé'), !!doit);
  if (empechement(get(), x)) return;
  trancher(get, set, x, garanti(step.result, step.id, 'jet de la négociation').sl);
}

/** La compagnie `id` donne les hommes de son dû au seigneur de l'accord `x`, qui les poste au plus proche de ses lieux, hors du fief. LDB 54 l.86 */
function donnerDesHommes(get: Get, set: Ecrire, x: AccordConclu, c: Compagnie): void {
  const s = get();
  const hommes = c.effectif!;
  const reste = apresLesPertes(hommes, hommesDuDu(s, c, x));
  set((y: Jeu) => ({ compagnies: avecLaCompagnie(y.compagnies, c.id, ({ effectif: _tous, ...sans }) => (nombreDHommes(reste) > 0 ? { ...sans, effectif: reste } : sans)) }));
  const depuis = c.position?.lieu ?? s.tourDeCampagne?.trajets[c.id]?.vers.lieu;
  if (depuis !== undefined) rejoindreUnLieu(get, set, factionDe(s, x.entre[1]), depuis, manquantsEntre(hommes, reste), x.fief?.id);
}

/** Les actions que `creerActionsDesAccords` joue. */
export interface ActionsDesAccords {
  /** La compagnie `compagnie` fait le geste `geste` envers le chef `chef`, un poste du lieu où elle se tient ou une compagnie qui s'y tient (noyau/chefs). Refus DIT
   *  (`refusDeTraiter`). AA 19 l.11 ; MyEdO/game#7711 */
  proposerUnAccord: (compagnie: IdDeCompagnie, faction: IdDeFaction, accord: IdDAccord, doit: boolean) => void;
  traiterAvecUneFaction: (compagnie: IdDeCompagnie, faction: IdDeFaction, geste: GesteEnversUneFaction) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  proposerUnAccord: { classe: 'invité', qui: 'compagnieArg0' },
  traiterAvecUneFaction: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDesAccords>;

/** Les verbes de la diplomatie. */
export function creerActionsDesAccords(get: Get, set: Ecrire) {
  return {
    proposerUnAccord: (compagnie: IdDeCompagnie, faction: IdDeFaction, accord: IdDAccord, doit: boolean) => {
      const s = get();
      const x = propositionDe(compagnie, faction as Id<'faction'>, accord as Id<'accord'>, doit);
      const refus = refusDeProposerUnAccord(s, compagnie, x);
      if (refus) return void refuserGeste(get, set, refus);
      set({ pourparlers: [...s.pourparlers, { ...x, le: s.gameTime }] });
      openSequence(get, set, { title: dataLabel(garanti(entreeDe('regles', REGLE_DE_LA_DIPLOMATIE.id, s.catalogue), REGLE_DE_LA_DIPLOMATIE.id, 'règle de la diplomatie').label), purpose: 'test', steps: [epreuveDeNegociation(s, compagnie, faction as Id<'faction'>, accord as Id<'accord'>, doit)] });
    },
    traiterAvecUneFaction: (compagnie: IdDeCompagnie, faction: IdDeFaction, geste: GesteEnversUneFaction) => {
      const s = get();
      const elle = faction as Id<'faction'>;
      const refus = refusEnversLaFaction(s, compagnie, elle, geste);
      if (refus) return void refuserGeste(get, set, refus);
      const moi = deLaCompagnie(compagnie);
      if (geste === 'rendre') return rendreLesPrises(get, set, compagnie, elle);
      if (geste === 'present') {
        payerLesGages(get, set, prixDuPresent(s, compagnie), { libelle: t('bourse.source.present') }, { compagnie });
        return noterLEntente(get, set, [elle], [jugee(s, moi)], 'cadeau');
      }
      if (geste === 'accepter') return conclure(get, set, propositionRecue(s, compagnie, elle)!);
      if (geste === 'refuser') {
        const x = propositionRecue(s, compagnie, elle)!;
        noterLeRefus(set, x);
        return direLAccord(get, x, x.de, 'refuse');
      }
      if (geste === 'promettreUneFaveur') {
        const x = propositionRefusee(s, compagnie, elle)!;
        const { label } = nommerLaFaction(s, elle);
        const { id } = grantFavor(get, set, membresDebout(s, compagnie)[0].id, natureDe(s, x).faveur!, label, t('favor.accord.desc', { faction: label, accord: dataLabel(natureDe(s, x).label) }), 'due', { faction: elle });
        return conclure(get, set, x, id);
      }
      const x = accordEntre(s, moi, deLaFaction(elle))!;
      const rang = rangDansLAccord(x.entre, moi)!;
      switch (geste) {
        case 'verserEnArgent':
        case 'verserEnHommes':
          if (geste === 'verserEnArgent') verser(get, set, moi, x.entre[1], montantDuDu(s, x));
          else donnerDesHommes(get, set, x, compagnieParId(s, compagnie)!);
          ecrireLAccord(set, x, (y) => ({ ...y, du: { ...y.du!, regle: true } }));
          noterLEntente(get, set, [elle], [jugee(s, moi)], 'duRegle');
          return direLAccord(get, x, rang, 'verse');
        case 'denoncer': return finir(get, set, x, 'denonce', rang);
        case 'trahir': return trahir(get, set, x, rang);
      }
    },
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare. */
export const GENRES_D_ETAPE = ['negociation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Un accord que propose une compagnie. MyEdO/game#7712 */
    negociation: entrepris((get, set, step) => jugerLaNegociation(get, set, step)),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
