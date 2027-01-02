/**
 * TRAITER AVEC UN CHEF ET LE PERDRE (MyEdO/game#7711) : à la clôture du tour, un chef à la loyauté rompue change de camp, avec tout ou part de ses
 * hommes et parfois son lieu, ou déserte ; et ce qu'une compagnie fait d'un chef là où elle se tient : lui parler, lui faire un présent, lui demander
 * des hommes, le débaucher, le promouvoir, le relever. AA 19 l.11 ; AA 09 l.11 ; ADE II 27 l.42
 */
import { entrepris } from './gardesDuTest';
import { lieuxParDistance } from './mesureDesRoutes';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeChef, IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant, EffectSource } from '../engine/types';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Attitude } from '../data/schemas/grammaire/faction';
import type { ConduiteDeChef } from '../data/schemas/grammaire/palierDeJauge';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { joursParSemaine, minutesParSemaine } from '../engine/clock';
import {
  apresLesPertes,
  auxPostes,
  avecLesHommes,
  manquantsEntre,
  nombreDHommes,
  POSTES_DU_LIEU,
  reunis,
  troupesDe,
  type PosteDuLieu,
} from '../engine/effectifs';
import { cranEntre, relationsDe, type Partie } from '../engine/factions';
import { fromBrass, statusBudgetBrass, toBrass, type Money } from '../engine/money';
import { testDeRegle } from '../engine/reglesChiffrees';
import { testValue } from '../engine/skills';
import { actorStatus } from '../engine/social';
import { estimeDuChef, estRival, loyauteDuChef, suivants } from '../engine/vieDeChef';
import { garanti } from '../lib/garanti';
import { payerLesGages, refusDuMontant } from './bourseFlow';
import { conduiteEnvers } from './captifs';
import { monterEnGrade } from './chefsDePoste';
import { aDesCaptifs, avecLaCompagnie, compagnieAuLieu, compagnieParId, designeLaCompagnie, membresDebout } from './compagnies';
import {
  chefDuPoste,
  ecrireLEffectif,
  ecrireLesManquants,
  ecrireLesPrisonniers,
  engagerEnFiche,
  hommesDuLieuEntier,
  nommerLeChef,
  postesDeLaFaction,
  postesRefuses,
  rappelerLesEquipes,
  refugeDe,
  rejoindreUnLieu,
  tenantEnPersonne,
  viderLePoste,
} from './garde';
import { changerDEmployeur, estLibre } from './franches';
import { spawnEnemy } from './monde/spawn';
import { passerAuPreneur } from './priseDuLieu';
import { refuserGeste } from './refusVisible';
import { monoStep, openSequence, sourceDeLaGraine } from './rollSeam';
import { soldeDuJour } from './soldeDesTroupes';
import { jouerLOpDeLaTenue } from './tenueFlow';
import { jetSansPorteur } from './testSansFenetre';
import {
  chefDeLaCompagnie,
  chefsLoyaux,
  chefsDuLieu,
  compterLesChefs,
  constater,
  ecrireLaVie,
  factionDuChef,
  factionDuPoste,
  juger,
  leChef,
  lesChefs,
  ouEstLeChef,
  poserLEstime,
  type ChefDuLieu,
  type RefDeChef,
} from './viesDesChefs';
import { noterLEntente, partiesDe } from './ententes';
import { designeLeLieu, placeById } from './worldMap';
import { t } from '../i18n';
import type { GestesDe } from './classesDesActions';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** La règle des chefs, enjeu de leurs Tests et source de leurs Tests nommés. */
const REGLE_DES_CHEFS = { kind: 'regle', id: 'loyaute-des-chefs' } as const satisfies EffectSource;

/** Les crans où un chef qui passe d'une faction à l'autre lui livre son lieu. */
const ENNEMIS: readonly Attitude[] = ['guerre', 'hostile', 'rival'];

/** Les conduites d'un chef qu'une compagnie débauche. */
const A_VENDRE: readonly (ConduiteDeChef | undefined)[] = ['seVend', 'changeDeCamp'];

/** Ce qu'une compagnie fait d'un chef. */
export const GESTES_ENVERS_UN_CHEF = ['parler', 'present', 'appel', 'debaucher', 'promouvoir', 'relever'] as const;
export type GesteEnversUnChef = (typeof GESTES_ENVERS_UN_CHEF)[number];

/** Où va un chef qui part : la faction `faction`, au plus proche de ses lieux, ou dans les rangs de la compagnie `compagnie`. */
interface Camp { readonly faction?: Id<'faction'>; readonly compagnie?: IdDeCompagnie }

/** Le chef `ref` en fiche : celui qui mène sa compagnie, ou un homme du profil de son poste. PUR. */
const enFiche = (s: EnJeu, ref: RefDeChef): Combatant =>
  ('compagnie' in ref ? chefDeLaCompagnie(compagnieParId(s, ref.compagnie)!)! : spawnEnemy({ ref: chefDuPoste(s, ref.lieu, ref.poste)!.id }, ref.poste, undefined, sourceDeLaGraine, undefined, s.catalogue));

/** Les hommes que commande le chef `ref` : ceux de son poste, hors de la milice, qui ne quitte pas son lieu, ou de sa compagnie, en nombre. PUR. */
function sesHommes(s: EnJeu, ref: RefDeChef): EffectifDuLieu {
  if ('compagnie' in ref) return compagnieParId(s, ref.compagnie)?.effectif ?? {};
  return ref.poste === 'milice' ? {} : auxPostes(placeById(s.worldMap!, ref.lieu)?.effectif ?? {}, [ref.poste]);
}

/** Où est le chef `ref` : son lieu, celui de sa compagnie, ou le bout de sa route. PUR. */
const lieuDuChef = (s: EnJeu, ref: RefDeChef): IdDeLieu | undefined =>
  ('lieu' in ref ? ref.lieu : compagnieParId(s, ref.compagnie)?.position?.lieu ?? s.tourDeCampagne?.trajets[ref.compagnie]?.vers.lieu);

/** Le cran entre qui sert le chef `ref`, une faction ou la compagnie d'un joueur, et la partie `p` (`cranEntre`). PUR. */
const cranDuChef = (s: EnJeu, ref: RefDeChef, p: Partie): Attitude =>
  cranEntre(relationsDe(s), 'compagnie' in ref ? compagnieParId(s, ref.compagnie)! : { faction: factionDuChef(s, ref) }, p);

/** Le camp que rejoint de lui-même le chef `ref` : la faction ennemie ou rivale de la sienne qui prend des captifs (`conduiteEnvers`) et compte des hommes au plus proche ; à défaut une
 *  neutre ; `undefined` : aucune. PUR. AA 19 l.11 */
export function campDAccueil(s: EnJeu, ref: RefDeChef): Camp | undefined {
  const depuis = lieuDuChef(s, ref);
  if (depuis === undefined) return undefined;
  const servie = factionDuChef(s, ref);
  const factions = lieuxParDistance(s.worldMap!, depuis).flatMap((lieu) => POSTES_DU_LIEU.flatMap((poste) => {
    const f = factionDuPoste(s, lieu, poste);
    return f !== undefined && f !== servie && conduiteEnvers(s, f) !== undefined && postesDeLaFaction(s, f, lieu).includes(poste) ? [f] : [];
  }));
  const faction = factions.find((f) => ENNEMIS.includes(cranDuChef(s, ref, { faction: f }))) ?? factions.find((f) => cranDuChef(s, ref, { faction: f }) === 'neutre');
  return faction === undefined ? undefined : { faction };
}

/** Le chef `ref` part au camp `camp`, absent : il déserte, avec ce qui le suit de ses hommes (`suivants`, à son Test), tous ceux d'une compagnie franche, sous un contrat neuf (`changerDEmployeur`), fait `defection` au journal. Le chef d'une garnison que suivent plus de
 *  la moitié des siens, et que `livrer` n'en empêche pas, livre son lieu à une faction ennemie ou rivale, si nulle compagnie de son ancien camp ne s'y tient. AA 19 l.11 ; ADE II 27 l.42 */
function changerDeCamp(get: Get, set: Set, ref: RefDeChef, camp: Camp | undefined, livrer: boolean): void {
  if ('poste' in ref) rappelerLesEquipes(get, set, ref.lieu, [ref.poste]);
  const s = get();
  const cat = s.catalogue;
  const { nom } = garanti(leChef(s, ref), 'chef', 'chef qui part');
  const hommes = sesHommes(s, ref);
  const nombre = nombreDHommes(hommes);
  const { skill, difficulty } = testDeRegle(REGLE_DES_CHEFS.id, 'suivre', cat);
  const franche = 'compagnie' in ref && compagnieParId(s, ref.compagnie)!.franche !== undefined;
  const suivent = nombre === 0 || franche ? nombre : suivants(nombre, cat, jetSansPorteur(get, { skill }, testValue(enFiche(s, ref), { skill }, undefined, cat), difficulty).sl);
  const fideles = apresLesPertes(hommes, suivent);
  const partis = manquantsEntre(hommes, fideles);
  const servie = factionDuChef(s, ref);
  const dire = (refuge?: IdDeLieu, livre = false) => get().ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'defection', numero: s.tourDeCampagne!.numero, chef: nom, ...ouEstLeChef(s, ref), hommes: suivent, livre,
    ...(camp?.faction === undefined ? {} : { faction: { id: camp.faction, nom: garanti(entreeDe('factions', camp.faction, cat), camp.faction, 'faction rejointe').label } }),
    ...(camp?.compagnie === undefined ? {} : { pour: designeLaCompagnie(s, camp.compagnie) }),
    ...(refuge === undefined ? {} : { refuge: designeLeLieu(s.worldMap, refuge) }),
  } });
  noterLEntente(get, set, [servie], camp?.compagnie !== undefined ? partiesDe(s, [camp.compagnie]) : camp?.faction !== undefined ? [{ faction: camp.faction }] : [], 'chefPerdu');
  if ('compagnie' in ref && franche) {
    dire();
    return changerDEmployeur(get, set, ref.compagnie, camp?.compagnie !== undefined ? { compagnie: camp.compagnie } : { faction: garanti(camp?.faction, ref.compagnie, 'faction rejointe') });
  }
  if ('compagnie' in ref) return passerAuCamp(get, set, ref.compagnie, garanti(camp?.faction, ref.compagnie, 'faction rejointe'), { fideles, partis, servie, depuis: lieuDuChef(s, ref), dire });
  const { lieu, poste } = ref;
  const chef = chefDuPoste(s, lieu, poste)!;
  const neuf = chef.vie && { caractere: chef.vie.caractere, ...(chef.vie.avis ? { avis: chef.vie.avis } : {}) };
  const partir = () => nommerLeChef(get, set, lieu, poste, { id: chef.id, vacantDepuis: s.gameTime });
  ecrireLEffectif(get, set, lieu, (e) => manquantsEntre(e, partis));
  if (livrer && camp?.faction !== undefined && ENNEMIS.includes(cranDuChef(s, ref, { faction: camp.faction })) && nombreDHommes(partis, 'garnison') * 2 > nombre
    && !s.compagnies.some((c) => c.position?.lieu === lieu && (tenantEnPersonne(s, lieu, c) || (servie !== undefined && c.faction === servie)))) {
    ecrireLEffectif(get, set, lieu, (e) => manquantsEntre(e, fideles));
    partir();
    passerAuPreneur(get, set, { lieu }, { faction: { id: camp.faction } }, camp.compagnie === undefined ? [] : [camp.compagnie]);
    ecrireLEffectif(get, set, lieu, (e) => reunis(e, partis));
    nommerLeChef(get, set, lieu, poste, { id: chef.id, nom, ...(neuf ? { vie: neuf } : {}) });
    if (nombreDHommes(fideles) === 0) return void dire(undefined, true);
    if (servie === undefined || refugeDe(get(), servie, lieu) !== undefined) rejoindreUnLieu(get, set, servie, lieu, fideles);
    else {
      ecrireLesPrisonniers(get, set, lieu, (lots) => [...lots, { id: s.forgerUnId('prisonniers'), faction: { id: servie }, depuis: s.gameTime, hommes: fideles }]);
    }
    return void dire(undefined, true);
  }
  partir();
  ecrireLesManquants(get, set, lieu, (m) => reunis(m, partis));
  if (camp?.compagnie !== undefined) {
    set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, camp.compagnie!, (c) => (suivent ? { ...c, effectif: reunis(c.effectif ?? {}, partis) } : c)) }));
    engagerEnFiche(get, set, camp.compagnie, chef.id, { nom });
    return void dire();
  }
  if (camp?.faction === undefined) return void dire();
  const f = camp.faction;
  const refuge = garanti(lieuxParDistance(s.worldMap!, lieu).find((l) => postesDeLaFaction(s, f, l).length), f, 'lieu de la faction rejointe');
  const libre = postesDeLaFaction(s, f, refuge).find((p) => chefDuPoste(s, refuge, p)?.vacantDepuis !== undefined);
  rejoindreUnLieu(get, set, f, lieu, libre ? partis : avecLesHommes(partis, { poste, id: chef.id }, 1));
  if (libre) nommerLeChef(get, set, refuge, libre, { id: chefDuPoste(s, refuge, libre)!.id, nom, ...(neuf ? { vie: neuf } : {}) });
  dire(refuge);
}

/** La compagnie `id` suit son chef à la faction `faction`, avec ses membres et ceux de ses hommes en nombre qui le suivent (`partis`) ; les autres rejoignent un lieu de l'ancienne. */
function passerAuCamp(get: Get, set: Set, id: IdDeCompagnie, faction: Id<'faction'>, { fideles, partis, servie, depuis, dire }: {
  fideles: EffectifDuLieu; partis: EffectifDuLieu; servie: Id<'faction'> | undefined; depuis: IdDeLieu | undefined; dire: () => void;
}): void {
  dire();
  if (depuis !== undefined && nombreDHommes(fideles) > 0) rejoindreUnLieu(get, set, servie, depuis, fideles);
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, ({ effectif: _hommes, solde: _solde, chef, ...c }): Compagnie => {
    const { jauges: _jauges, ...vie } = chef?.vie ?? {};
    return { ...c, ...(nombreDHommes(partis) > 0 ? { effectif: partis } : {}), ...(chef ? { chef: { membre: chef.membre, vie: { ...vie, caractere: chef.vie.caractere } } } : {}) };
  }) }));
  jouerLOpDeLaTenue(get, set, { op: 'changerDeFaction', compagnie: { id }, faction: { id: faction } });
}

/** Les chefs à la clôture d'un tour : leur semaine comptée (`compterLesChefs`), puis chacun à la loyauté rompue change de camp (`campDAccueil`), ou déserte ; une compagnie reste, faute de camp ou
 *  tant qu'elle attend un des siens captif. Une compagnie franche à vendre une semaine entière, un ennemi de qui l'emploie l'achète ; libre, elle attend qu'on l'engage.
 *  AA 19 l.11, AA 21 l.198 ; AA 09 l.11 */
export function suivreLesChefs(get: Get, set: Set): void {
  const aVendre = (s: EnJeu) => new Map(s.compagnies.flatMap((c) => {
    const vie = c.franche && leChef(s, { compagnie: c.id })?.vie;
    return vie && loyauteDuChef(vie, s.catalogue).palier.conduite === 'seVend' ? [[c.id, loyauteDuChef(vie, s.catalogue).depuis] as const] : [];
  }));
  const avant = aVendre(get());
  compterLesChefs(get, set);
  const apres = aVendre(get());
  const achetee = (id: IdDeCompagnie) => avant.has(id) && apres.has(id) && avant.get(id) !== apres.get(id);
  for (const ref of lesChefs(get())) {
    const s = get();
    if ('compagnie' in ref && estLibre(compagnieParId(s, ref.compagnie)!)) continue;
    const vendue = 'compagnie' in ref && achetee(ref.compagnie);
    if (!vendue && loyauteDuChef(leChef(s, ref)?.vie, s.catalogue).palier.conduite !== 'changeDeCamp') continue;
    const camp = campDAccueil(s, ref);
    if ('compagnie' in ref && (!camp || aDesCaptifs(s, ref.compagnie))) continue;
    changerDeCamp(get, set, ref, camp, true);
  }
}

/** Le chef `chef`, un poste du lieu où se tient la compagnie `compagnie`, ou une compagnie qui s'y tient ; `undefined` : aucun ne s'y trouve. PUR. */
export function chefEnVue(s: EnJeu, compagnie: Compagnie, chef: IdDeChef): RefDeChef | undefined {
  const lieu = compagnie.position?.lieu;
  const poste = POSTES_DU_LIEU.find((p) => p === chef);
  if (lieu === undefined || (!poste && compagnieParId(s, chef)?.position?.lieu !== lieu)) return undefined;
  const ref: RefDeChef = poste ? { lieu, poste } : { compagnie: chef };
  return leChef(s, ref) && ref;
}

/** Ce que gagne par semaine le chef `ref`, prix d'un présent. PUR. Valeur maison. LDB 08 l.115-119 */
export function presentPour(s: EnJeu, ref: RefDeChef): Money {
  const parJour = 'poste' in ref ? toBrass(soldeDuJour({ effectif: avecLesHommes({}, { poste: ref.poste, id: chefDuPoste(s, ref.lieu, ref.poste)!.id }, 1) }, s.catalogue)) : (() => {
    const { tier, standing } = actorStatus(enFiche(s, ref), s.catalogue);
    return statusBudgetBrass(tier, standing);
  })();
  return fromBrass(Math.max(1, Math.round(parJour * joursParSemaine(s.catalogue))));
}

/** Ce que coûte de débaucher le chef `ref` : des semaines (`semainesPourDebaucher`) de sa paie et de la solde de ses hommes. PUR. Donnée maison. AA 19 l.11 */
export const prixDuChef = (s: EnJeu, ref: RefDeChef): Money =>
  fromBrass(garanti(entreeDe('regles', 'loyaute-des-chefs', s.catalogue)?.semainesPourDebaucher, 'loyaute-des-chefs', 'prix d’un chef') * (toBrass(presentPour(s, ref)) + toBrass(soldeDuJour({ effectif: sesHommes(s, ref) }, s.catalogue)) * joursParSemaine(s.catalogue)));

/** Les hommes que le chef `ref` donne à qui l'appelle : une part des siens, si son poste garde ensuite assez de son complet (`appelDUnChef`) ; 0 : il ne le peut pas. PUR. Donnée maison. */
export function hommesDeLAppel(s: EnJeu, ref: RefDeChef): number {
  if ('compagnie' in ref || ref.poste === 'milice') return 0;
  const { donnesPct, gardesPct } = garanti(entreeDe('regles', 'loyaute-des-chefs', s.catalogue)?.appelDUnChef, 'loyaute-des-chefs', 'appel à un chef');
  const presents = nombreDHommes(sesHommes(s, ref));
  const donnes = Math.floor((presents * donnesPct) / 100);
  const complet = nombreDHommes(hommesDuLieuEntier(s, ref.lieu), ref.poste) + nombreDHommes(s.postesDesLieux[ref.lieu]?.manquants, ref.poste);
  return (presents - donnes) * 100 >= complet * gardesPct ? donnes : 0;
}

/** Le poste vacant au-dessus de celui du chef `ref`, au même lieu et de la même faction, le plus haut ; `undefined` : aucun. PUR. */
export function posteSuperieur(s: EnJeu, ref: RefDeChef): PosteDuLieu | undefined {
  if ('compagnie' in ref) return undefined;
  const { lieu, poste } = ref;
  return POSTES_DU_LIEU.slice(0, POSTES_DU_LIEU.indexOf(poste)).find((p) => chefDuPoste(s, lieu, p)?.vacantDepuis !== undefined && factionDuPoste(s, lieu, p) === factionDuPoste(s, lieu, poste));
}

/** La compagnie `c` est-elle le seigneur du chef `ref` : il commande un poste d'un lieu qu'elle tient en propre, et la sert. PUR. */
export const seigneurDe = (s: EnJeu, c: Compagnie, ref: RefDeChef): boolean =>
  'poste' in ref && tenantEnPersonne(s, ref.lieu, c) && factionDuPoste(s, ref.lieu, ref.poste) === c.faction;

/** Ce qui refuse à la compagnie `id` le geste `geste` envers le chef `chef` : la règle éteinte ; en combat, sous une rencontre révélée ; une compagnie inconnue ou hors carte ; nul chef de ce nom là où elle est. Puis, au
 *  geste : une fois par semaine, personne debout pour parler, une bourse trop courte ; un chef qui ne l'estime pas assez, d'une faction hostile, sans homme à donner, ou dont le poste refuse de servir ; un chef de son propre
 *  camp, encore loyal, ou rival, ou une compagnie qui n'a pas de camp à rejoindre, hors d'une franche, qui suit qui la paie ; un lieu qui n'est pas à elle, un poste supérieur tenu ; `null` : elle le fait. PUR. */
export function refusDeTraiter(s: EnJeu, id: IdDeCompagnie, chef: IdDeChef, geste: GesteEnversUnChef): RaisonDuRefus | null {
  const cat = s.catalogue;
  if (!chefsLoyaux(s)) return { motif: 'regleEteinte', regle: { id: REGLE_DES_CHEFS.id } };
  const surPlace = compagnieAuLieu(s, id);
  if (surPlace.refus) return surPlace.refus;
  const { c } = surPlace;
  const compagnie = dataLabel(c.label);
  const ref = chefEnVue(s, c, chef);
  if (!ref) return { motif: 'sansInterlocuteur' };
  const { vie } = leChef(s, ref)!;
  const recent = (quand: number | undefined) => quand !== undefined && s.gameTime - quand < minutesParSemaine(cat);
  const faction = factionDuChef(s, ref);
  const tenue = 'compagnie' in ref ? compagnieParId(s, ref.compagnie) : undefined;
  const louee = tenue?.franche && tenue;
  switch (geste) {
    case 'parler': return recent(vie?.gestes?.[id]?.parole) ? { motif: 'dejaParle' } : membresDebout(s, id).length ? null : { motif: 'chefAbsent', compagnie };
    case 'present': return recent(vie?.gestes?.[id]?.present) ? { motif: 'dejaOffert' } : refusDuMontant(s, presentPour(s, ref), { compagnie: id });
    case 'appel':
      if (estimeDuChef(vie, id, cat).palier.conduite !== 'donneDesHommes') return { motif: 'estimeTropBasse' };
      if (ENNEMIS.includes(cranDuChef(s, ref, c))) return { motif: 'campHostile' };
      if ('poste' in ref && postesRefuses(s, ref.lieu).includes(ref.poste)) return { motif: 'posteRefuseDeServir', poste: ref.poste };
      return hommesDeLAppel(s, ref) > 0 ? null : { motif: 'sansHommesADonner' };
    case 'debaucher':
      if (seigneurDe(s, c, ref) || (faction !== undefined && faction === c.faction) || (louee && (estLibre(louee) || louee.sert === id))) return { motif: 'sonPropreCamp' };
      if (!A_VENDRE.includes(loyauteDuChef(vie, cat).palier.conduite)) return { motif: 'chefLoyal' };
      if (estRival(vie, id, cat)) return { motif: 'chefRival' };
      if ('compagnie' in ref && ((c.faction === undefined && !louee) || aDesCaptifs(s, ref.compagnie))) return { motif: 'sansCamp' };
      return refusDuMontant(s, prixDuChef(s, ref), { compagnie: id });
    case 'promouvoir': return !seigneurDe(s, c, ref) ? { motif: 'lieuNonCommande', compagnie } : posteSuperieur(s, ref) ? null : { motif: 'posteSuperieurTenu' };
    case 'relever': return seigneurDe(s, c, ref) ? null : { motif: 'lieuNonCommande', compagnie };
  }
}

/** Combien d'hommes suivraient le chef `ref` relevé, à son Test réussi de justesse ; 0 : loyal, il rentre dans le rang. PUR. ADE II 27 l.42 */
export const partiraientAvec = (s: EnJeu, ref: RefDeChef): number =>
  (loyauteDuChef(leChef(s, ref)?.vie, s.catalogue).palier.conduite === 'rentreDansLeRang' ? 0 : suivants(nombreDHommes(sesHommes(s, ref)), s.catalogue));

/** Le Test de Charme des membres debout de la compagnie `compagnie` devant le chef `chef`. PUR. LDB 09 l.87 */
export function epreuveDeParole(s: EnJeu, compagnie: IdDeCompagnie, chef: IdDeChef, nom: string) {
  const { skill, difficulty } = testDeRegle(REGLE_DES_CHEFS.id, 'parler', s.catalogue);
  return garanti(monoStep({
    id: `parole-${chef}`, kind: 'paroleAuChef', label: dataLabel(nom), difficulty, stake: derivedStake(REGLE_DES_CHEFS, s.catalogue),
    test: { skill }, groupe: { membres: membresDebout(s, compagnie) }, meta: { chef, compagnies: [compagnie] },
  }, s.catalogue), chef, 'Test de la parole');
}

/** L'issue de la parole de l'étape `step` : le chef s'en souvient en bien ou en mal, et son seigneur écouté regagne de sa loyauté. */
function jugerLaParole(get: Get, set: Set, step: CascadeStep): void {
  const s = get();
  const [id] = garanti(step.meta?.compagnies, step.id, 'compagnie qui parle');
  const c = compagnieParId(s, id);
  const ref = c && chefEnVue(s, c, garanti(step.meta?.chef, step.id, 'chef à qui l’on parle'));
  if (!ref) return;
  const { success } = garanti(step.result, step.id, 'jet de la parole');
  juger(get, set, ref, id, success ? 'ecoute' : 'malEcoute');
  if (success && seigneurDe(s, c, ref)) constater(get, set, ref, 'ecoute');
}

/** Note la minute du geste `quoi` de la compagnie `id` envers le chef `ref`. */
const noterLeGeste = (get: Get, set: Set, ref: RefDeChef, id: IdDeCompagnie, quoi: 'parole' | 'present'): void =>
  ecrireLaVie(get, set, ref, (vie) => ({ ...vie, gestes: { ...vie.gestes, [id]: { ...vie.gestes?.[id], [quoi]: get().gameTime } } }));

/** Le chef `ref` donne à la compagnie `id` les hommes de l'appel, à remplacer, et ne lui doit plus rien. MyEdO/game#7711 */
function donnerDesHommes(get: Get, set: Set, ref: ChefDuLieu, id: IdDeCompagnie): void {
  const s = get();
  const hommes = sesHommes(s, ref);
  const donnes = manquantsEntre(hommes, apresLesPertes(hommes, hommesDeLAppel(s, ref)));
  ecrireLEffectif(get, set, ref.lieu, (e) => manquantsEntre(e, donnes));
  ecrireLesManquants(get, set, ref.lieu, (m) => reunis(m, donnes));
  set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, (c) => ({ ...c, effectif: reunis(c.effectif ?? {}, donnes) })) }));
  poserLEstime(get, set, ref, id);
}

/** Le chef `ref` est relevé par son seigneur : loyal, il rentre dans le rang ; entamé, il part avec ses hommes (`changerDeCamp`), sans livrer le lieu ; les autres chefs du lieu s'en souviennent. */
function relever(get: Get, set: Set, ref: ChefDuLieu): void {
  const s = get();
  const { lieu, poste } = ref;
  if (loyauteDuChef(leChef(s, ref)!.vie, s.catalogue).palier.conduite === 'rentreDansLeRang') {
    const { id } = troupesDe(auxPostes(placeById(s.worldMap!, lieu)?.effectif ?? {}, [poste]))[0] ?? chefDuPoste(s, lieu, poste)!;
    viderLePoste(get, set, lieu, poste);
    ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, { poste, id }, 1));
  } else changerDeCamp(get, set, ref, campDAccueil(s, ref), false);
  for (const autre of chefsDuLieu(get(), lieu)) constater(get, set, autre, 'camaradeReleve');
}

/** Les actions que `creerActionsDesChefs` joue. */
export interface ActionsDesChefs {
  traiterAvecLeChef: (compagnie: IdDeCompagnie, chef: IdDeChef, geste: GesteEnversUnChef) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  traiterAvecLeChef: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDesChefs>;

/** Le verbe des chefs. */
export function creerActionsDesChefs(get: Get, set: Set) {
  return {
    traiterAvecLeChef: (compagnie: IdDeCompagnie, chef: IdDeChef, geste: GesteEnversUnChef) => {
      const s = get();
      const refus = refusDeTraiter(s, compagnie, chef, geste);
      if (refus) return void refuserGeste(get, set, refus);
      const c = compagnieParId(s, compagnie)!;
      const ref = chefEnVue(s, c, chef)!;
      switch (geste) {
        case 'parler': {
          noterLeGeste(get, set, ref, compagnie, 'parole');
          const regle = garanti(entreeDe('regles', REGLE_DES_CHEFS.id, s.catalogue), REGLE_DES_CHEFS.id, 'règle des chefs');
          return void openSequence(get, set, { title: dataLabel(regle.label), purpose: 'test', steps: [epreuveDeParole(s, compagnie, chef, leChef(s, ref)!.nom)] });
        }
        case 'present':
          payerLesGages(get, set, presentPour(s, ref), { libelle: t('bourse.source.present') }, { compagnie });
          noterLeGeste(get, set, ref, compagnie, 'present');
          juger(get, set, ref, compagnie, 'present');
          if (seigneurDe(s, c, ref)) constater(get, set, ref, 'present');
          return;
        case 'appel': return donnerDesHommes(get, set, ref as ChefDuLieu, compagnie);
        case 'debaucher':
          payerLesGages(get, set, prixDuChef(s, ref), { libelle: t('bourse.source.debauchage') }, { compagnie });
          return changerDeCamp(get, set, ref, { compagnie, ...(c.faction === undefined ? {} : { faction: c.faction }) }, true);
        case 'promouvoir': {
          const { lieu, poste } = ref as ChefDuLieu;
          const vers = posteSuperieur(s, ref)!;
          monterEnGrade(get, set, lieu, poste, vers);
          return juger(get, set, { lieu, poste: vers }, compagnie, 'promu');
        }
        case 'relever': return relever(get, set, ref as ChefDuLieu);
      }
    },
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare. */
export const GENRES_D_ETAPE = ['paroleAuChef'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** La parole d'une compagnie à un chef. MyEdO/game#7711 */
    paroleAuChef: entrepris((get, set, step) => jugerLaParole(get, set, step)),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
