/**
 * LOUER UNE COMPAGNIE FRANCHE, ET LA MENER (MyEdO/game#7860) : la compagnie d'un joueur l'engage avec son capitaine et ses hommes ; le groupe qu'elle emploie en prend
 * la tête, son capitaine mort ou défié ; et ce que ses contrats deviennent à la clôture du tour, l'ordinateur engageant à son tour. AA 19 l.11, AA 21 l.5 ; AU2 55 l.83
 */
import { lieuxParDistance } from './mesureDesRoutes';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Id } from '../data/schemas/grammaire/ref';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { minutesParSemaine } from '../engine/clock';
import { POSTES_DU_LIEU, reunis } from '../engine/effectifs';
import { ennemies, relationsDe } from '../engine/factions';
import { nomDe } from '../engine/nom';
import { testDeRegle } from '../engine/reglesChiffrees';
import { peutTenter, testValue } from '../engine/skills';
import { getTestPolicy } from '../engine/testPolicy';
import { cibleDuTesteur } from '../engine/porteeDUnTest';
import { drDesCentDes, probabiliteDeReussite } from '../engine/probabilitesDeTest';
import type { Combatant } from '../engine/types';
import { estimeDuChef, estRival, loyauteDuChef } from '../engine/vieDeChef';
import { garanti } from '../lib/garanti';
import { accordEntre, conclure, deLaCompagnie, deLaFaction, semainesDepuis, traite } from './accords';
import { payerLesGages, refusDuMontant } from './bourseFlow';
import { issueOpposee } from './jetDeLEtape';
import { campDAccueil } from './chefs';
import { avecLaCompagnie, compagnieParId, employeurDuGroupe, herosDuGroupeEmployes, membresDebout } from './compagnies';
import { quitterLaCompagnie } from './compagnieRejointe';
import {
  changerDEmployeur,
  designeLEmployeur,
  direLaFranche,
  ecrireLaFranche,
  estLibre,
  licencePour,
  prixDeLEngagement,
  REGLE_DES_FRANCHES,
  SEMAINES_DU_CONTRAT,
  seLouent,
  type Employeur,
} from './franches';
import { refuserGeste } from './refusVisible';
import { monoStep, openSequence } from './rollSeam';
import { chefDeLaCompagnie, factionDuPoste } from './viesDesChefs';
import { t } from '../i18n';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** Ce qu'une compagnie fait d'une compagnie franche : l'engager ou prolonger son contrat ; à qui elle emploie le groupe, succéder à son capitaine ou le défier. */
export const GESTES_ENVERS_UNE_FRANCHE = ['engager', 'succeder', 'defier'] as const;
export type GesteEnversUneFranche = (typeof GESTES_ENVERS_UNE_FRANCHE)[number];

/** Les semaines avant la fin d'un contrat où il se prolonge. Valeur maison. */
const SEMAINES_POUR_PROLONGER = 2;
/** Les semaines de service au bout desquelles un héros défie son capitaine. Valeur maison. AU2 55 l.83 */
const SEMAINES_POUR_DEFIER = 4;
/** Les semaines où nul ne remplace encore un capitaine, si le groupe peut lui succéder. Valeur maison. */
const SEMAINES_POUR_SUCCEDER = 1;
/** Les semaines de liberté au bout desquelles une maison noble engage une compagnie franche. Valeur maison. */
const SEMAINES_AVANT_L_OFFRE = 2;

/** Qui emploie la compagnie franche `c` ; `undefined` : nul. PUR. */
export const employeurDe = (c: Compagnie): Employeur | undefined =>
  (c.sert !== undefined ? { compagnie: c.sert } : c.franche?.jusqua !== undefined && c.faction !== undefined ? { faction: c.faction } : undefined);

/** Le capitaine disparu de la compagnie franche `c` tenait-il la compagnie `id` pour son amie : elle lui succède sans Test. PUR. */
export const designePourSuccesseur = (s: EnJeu, c: Compagnie, id: IdDeCompagnie): boolean =>
  c.chef?.membre === c.franche?.capitaine && estimeDuChef(c.chef?.vie, id, s.catalogue).palier.conduite === 'donneDesHommes';

/** Ce qui refuse à la compagnie `id` le geste `geste` envers la compagnie franche `franche` : la règle éteinte ; en combat, sous une rencontre révélée ; l'une des deux inconnue, hors carte
 *  ou ailleurs. Engager : un groupe qu'une autre emploie, une compagnie déjà louée, ou dont le contrat ne finit pas bientôt, un capitaine qui tient l'employeur pour rival, le seigneur du lieu son
 *  ennemi, une bourse trop courte. Mener : un groupe qui n'en est pas, nul debout, un capitaine en place, ou trop peu de semaines servies ; `null` : elle le fait. PUR. AA 21 l.5, l.35-39 */
export function refusEnversUneFranche(s: EnJeu, id: IdDeCompagnie, franche: IdDeCompagnie, geste: GesteEnversUneFranche): RaisonDuRefus | null {
  if (!seLouent(s)) return { motif: 'regleEteinte', regle: { id: REGLE_DES_FRANCHES.id } };
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne?.rencontres.length) return { motif: 'tourRevele' };
  const [moi, c] = [compagnieParId(s, id), compagnieParId(s, franche)];
  if (!moi) return { motif: 'compagnieHorsDeLaPartie' };
  const compagnie = dataLabel(moi.label);
  if (!moi.position) return { motif: 'compagnieHorsCarte', compagnie };
  if (!c?.franche || c.position?.lieu !== moi.position.lieu) return { motif: 'sansInterlocuteur' };
  const capitaine = chefDeLaCompagnie(c);
  if (geste === 'engager') {
    if (id === s.compagnieDuGroupe && employeurDuGroupe(s)) return { motif: 'sertUnAutre' };
    if (!estLibre(c) && c.sert !== id) return { motif: 'dejaLouee' };
    if (!estLibre(c) && semainesDepuis(s, c.franche.jusqua!) < -SEMAINES_POUR_PROLONGER) return { motif: 'contratEnCours' };
    if (!capitaine) return { motif: 'sansInterlocuteur' };
    if (c.chef?.membre === capitaine.id && estRival(c.chef.vie, id, s.catalogue)) return { motif: 'chefRival' };
    if (estLibre(c) && licencePour(s, c, { compagnie: id }) === 'refusee') return { motif: 'licenceRefusee' };
    return refusDuMontant(s, prixDeLEngagement(s, id, c), { compagnie: id });
  }
  if (id !== s.compagnieDuGroupe || employeurDuGroupe(s)?.id !== franche) return { motif: 'pasDesSiens' };
  if (!siensDebout(s, franche).length) return { motif: 'chefAbsent', compagnie };
  if (geste === 'succeder') return capitaine ? { motif: 'capitaineEnPlace' } : null;
  if (!capitaine || !membresDebout(s, franche).includes(capitaine)) return { motif: 'sansInterlocuteur' };
  return c.franche.rejointe === undefined || semainesDepuis(s, c.franche.rejointe) < SEMAINES_POUR_DEFIER ? { motif: 'serviceTropCourt', n: SEMAINES_POUR_DEFIER } : null;
}

/** Les héros du groupe debout que la compagnie `id` emploie. PUR. */
const siensDebout = (s: EnJeu, id: IdDeCompagnie) => {
  const employes = new Set(herosDuGroupeEmployes(s, id).map((h) => h.id));
  return membresDebout(s, id).filter((h) => employes.has(h.id));
};

/** Les genres de leurs Tests, joués au tour de campagne (`noyau/tourDeCampagne/`). */
export const PRENDRE = 'prendreLaTete';
export const DEFIER = 'defierLeCapitaine';

/** Le Test qui donne la tête de la compagnie franche `id` au groupe : son meilleur commandant. PUR. AU2 55 l.17 */
export function epreuveDuCommandement(s: EnJeu, id: IdDeCompagnie) {
  const { skill, difficulty } = testDeRegle(REGLE_DES_FRANCHES.id, 'commander', s.catalogue);
  return garanti(monoStep({
    id: `tete-${id}`, kind: PRENDRE, label: dataLabel(compagnieParId(s, id)!.label), difficulty, stake: derivedStake(REGLE_DES_FRANCHES, s.catalogue),
    test: { skill }, groupe: { membres: siensDebout(s, id) }, meta: { compagnies: [id] },
  }, s.catalogue), id, 'Test qui donne la tête');
}

/** Le Test opposé du meilleur du groupe et du capitaine de la compagnie franche `id`. PUR. AU2 55 l.83 */
export function epreuveDuDefi(s: EnJeu, id: IdDeCompagnie) {
  const { skill, difficulty } = testDeRegle(REGLE_DES_FRANCHES.id, 'defier', s.catalogue);
  const capitaine = garanti(chefDeLaCompagnie(compagnieParId(s, id)!), id, 'capitaine défié');
  return [siensDebout(s, id), [capitaine]].map((membres, i) => garanti(monoStep({
    id: `defi-${id}-${i}`, kind: DEFIER, label: dataLabel(i === 0 ? compagnieParId(s, s.compagnieDuGroupe)!.label : nomDe(capitaine)), difficulty,
    stake: derivedStake(REGLE_DES_FRANCHES, s.catalogue), test: { skill }, groupe: { membres }, meta: { compagnies: [id], ...(i === 0 ? { differeLaSuite: true } : { subi: true }) },
  }, s.catalogue), id, 'Test du défi'));
}

/** Les DR que tire chacun de `membres` au Test `id` de la règle, un par face du d100, et sa valeur nue. PUR. */
function jetsDe(s: EnJeu, membres: readonly Combatant[], id: 'commander' | 'defier') {
  const { skill, difficulty } = testDeRegle(REGLE_DES_FRANCHES.id, id, s.catalogue);
  return membres.filter((h) => peutTenter(h, { skill }, s.catalogue)).map((h) => {
    const valeur = testValue(h, { skill }, undefined, s.catalogue);
    const cible = cibleDuTesteur(h, { skill }, difficulty, s.catalogue);
    return { valeur, cible, dr: drDesCentDes(cible, s.catalogue) };
  });
}

/** Les chances sur cent que le groupe prenne la tête de la compagnie franche `id` sans capitaine. PUR. */
export const chancesDuCommandement = (s: EnJeu, id: IdDeCompagnie): number =>
  Math.max(0, ...jetsDe(s, siensDebout(s, id), 'commander').map(({ cible }) => Math.round(100 * probabiliteDeReussite(cible, undefined, s.catalogue))));

/** Les chances sur cent que le groupe batte le capitaine de la compagnie franche `id`, à DR égal selon le départage de l'édition. PUR. LDB 12 l.160 */
export function chancesDuDefi(s: EnJeu, id: IdDeCompagnie): number {
  const capitaine = garanti(chefDeLaCompagnie(compagnieParId(s, id)!), id, 'capitaine défié');
  const [lui] = jetsDe(s, [capitaine], 'defier');
  const aLInitiateur = getTestPolicy(s.catalogue).departage === 'initiateur';
  return Math.max(0, ...jetsDe(s, siensDebout(s, id), 'defier').map((moi) => (lui
    ? Math.round(moi.dr.reduce((n, dr) => n + lui.dr.filter((contre) => dr > contre || (dr === contre && (aLInitiateur || moi.valeur > lui.valeur))).length, 0) / 100) : 100)));
}

/** Retire de la partie une compagnie que ses vivants ont quittée. */
type Retirer = (c: Compagnie) => void;

/** Le groupe prend la tête de la compagnie franche `id`, qui l'employait : ses membres, ses hommes et son nom passent à la compagnie du groupe, où nul n'est plus un figurant (`Combatant.important`, MyEdO/game#5979), son contrat avec une faction devient celui du
 *  groupe (`conclure`), sauf entre deux déjà liés, et l'ancienne sort de la partie. */
function prendreLaTete(get: Get, set: Set, id: IdDeCompagnie, retirer: Retirer): void {
  const { compagnieDuGroupe: groupe } = get();
  const [chef] = siensDebout(get(), id);
  direLaFranche(get, id, { suite: 'tete', capitaine: nomDe(chef) });
  quitterLaCompagnie(get, set, id);
  const c = garanti(compagnieParId(get(), id), id, 'compagnie prise');
  const vivants = c.reserve.filter((m) => !m.heros.dead);
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(avecLaCompagnie(s.compagnies, id, ({ effectif: _hommes, ...x }) => ({ ...x, reserve: x.reserve.filter((m) => m.heros.dead) })), groupe, (g) => ({
    ...g, label: c.label, reserve: [...g.reserve, ...vivants.map(({ heros }) => ({ heros: { ...heros, important: heros.important || undefined }, lieu: null }))], ...(c.effectif ? { effectif: reunis(g.effectif ?? {}, c.effectif) } : {}),
  })) }));
  const e = employeurDe(c);
  if (e && 'faction' in e && !accordEntre(get(), deLaFaction(e.faction), deLaCompagnie(groupe))) {
    conclure(get, set, { nature: { id: 'contrat' as Id<'accord'> }, entre: [deLaFaction(e.faction), deLaCompagnie(groupe)], de: 0 });
  }
  retirer(garanti(compagnieParId(get(), id), id, 'compagnie prise'));
}

/** L'issue du Test qui donne la tête : raté, les anciens nomment le leur (`nommerLeCapitaine`). */
export function jugerLeCommandement(get: Get, set: Set, step: CascadeStep, retirer: Retirer): void {
  const [id] = garanti(step.meta?.compagnies, step.id, 'compagnie sans capitaine');
  if (garanti(step.result, step.id, 'jet du commandement').success) prendreLaTete(get, set, id, retirer);
  else nommerLeCapitaine(get, set, id);
}

/** L'issue du défi, au second de ses deux Tests : gagné, le groupe prend la tête ; perdu, la compagnie le chasse. AU2 55 l.83 */
export function jugerLeDefi(get: Get, set: Set, step: CascadeStep, paire: CascadeStep | undefined, retirer: Retirer): void {
  if (paire?.kind !== DEFIER) return;
  const [id] = garanti(step.meta?.compagnies, step.id, 'compagnie du capitaine défié');
  if (issueOpposee(paire, step, get().catalogue).winner === 'attaquant') return prendreLaTete(get, set, id, retirer);
  direLaFranche(get, id, { suite: 'chasse', capitaine: nomDe(garanti(chefDeLaCompagnie(compagnieParId(get(), id)!), id, 'capitaine défié')) });
  quitterLaCompagnie(get, set, id);
}

/** Les anciens de la compagnie franche `id` nomment le plus ancien des leurs capitaine ; rien sans l'un d'eux en vie. */
function nommerLeCapitaine(get: Get, set: Set, id: IdDeCompagnie): void {
  const ancien = compagnieParId(get(), id)!.reserve.find((m) => !m.heros.dead && m.heros.gages?.detacheDe === undefined)?.heros;
  if (!ancien) return;
  ecrireLaFranche(set, id, ({ sansCapitaine: _sans, ...f }) => ({ ...f, capitaine: ancien.id }));
  direLaFranche(get, id, { suite: 'capitaine', capitaine: nomDe(ancien) });
}

/** La compagnie `id` fait le geste `geste` envers la compagnie franche `franche`, que le refus (`refusEnversUneFranche`) dit s'il l'empêche. */
export function traiterAvecUneFranche(get: Get, set: Set, id: IdDeCompagnie, franche: IdDeCompagnie, geste: GesteEnversUneFranche, retirer: Retirer): void {
  const s = get();
  const refus = refusEnversUneFranche(s, id, franche, geste);
  if (refus) return void refuserGeste(get, set, refus);
  const c = compagnieParId(s, franche)!;
  const title = dataLabel(garanti(entreeDe('regles', REGLE_DES_FRANCHES.id, s.catalogue), REGLE_DES_FRANCHES.id, 'règle des compagnies franches').label);
  switch (geste) {
    case 'engager':
      payerLesGages(get, set, prixDeLEngagement(s, id, c), { libelle: t('bourse.source.franche') }, { compagnie: id });
      if (estLibre(c)) changerDEmployeur(get, set, franche, { compagnie: id });
      else prolonger(get, set, franche);
      return direLaFranche(get, franche, { suite: 'engagee', employeur: designeLEmployeur(s, { compagnie: id }) });
    case 'succeder':
      if (designePourSuccesseur(s, c, id)) return prendreLaTete(get, set, franche, retirer);
      return void openSequence(get, set, { title, purpose: 'test', steps: [epreuveDuCommandement(s, franche)] });
    case 'defier': return void openSequence(get, set, { title, purpose: 'test', steps: epreuveDuDefi(s, franche) });
  }
}

/** Le contrat en cours de la compagnie franche `id` court un terme de plus. */
const prolonger = (get: Get, set: Set, id: IdDeCompagnie): void => {
  const { catalogue } = get();
  ecrireLaFranche(set, id, (f) => ({ ...f, jusqua: f.jusqua! + SEMAINES_DU_CONTRAT * minutesParSemaine(catalogue) }));
};

/** La faction `f` a-t-elle à qui faire la guerre : une ennemie qui traite, comme elle, et compte des hommes. PUR. */
const aUneRivale = (s: EnJeu, f: Id<'faction'>): boolean => {
  const relations = relationsDe(s);
  return collectionDuCatalogue('factions', s.catalogue).some(({ id }) => id !== f && ennemies(relations, { faction: f }, { faction: id }) && traite(s, id) !== undefined);
};

/** La faction qui engage la compagnie franche libre `c` : la maison noble la plus proche qui a une rivale (`aUneRivale`), n'en paie pas déjà une et y a licence ; `undefined` : aucune. PUR. Valeur maison. AA 21 l.5 */
function factionQuiEngage(s: EnJeu, c: Compagnie): Id<'faction'> | undefined {
  if (!c.position || !s.worldMap) return undefined;
  const proches = lieuxParDistance(s.worldMap, c.position.lieu).flatMap((lieu) => POSTES_DU_LIEU.flatMap((poste) => factionDuPoste(s, lieu, poste) ?? []));
  return [...new Set(proches)].find((f) => traite(s, f) === 'mariages' && !s.compagnies.some((x) => x.franche && x.faction === f && x.sert === undefined)
    && licencePour(s, c, { faction: f }) !== 'refusee' && aUneRivale(s, f));
}

/** Les compagnies franches à la clôture d'un tour : un employeur disparu les rend libres ; le groupe qu'elles emploient y sert depuis ce tour ; un capitaine manquant est remplacé, au bout
 *  d'une semaine quand le groupe peut lui succéder ; un contrat fini, une faction qui a encore une rivale le reprend, si le capitaine n'est pas à vendre, sinon elles sont libres ; rompu faute de solde, elles passent à l'ennemi
 *  (`campDAccueil`) ; libres deux semaines, une maison noble les engage (`factionQuiEngage`). AA 19 l.11, AA 21 l.5 */
export function suivreLesFranches(get: Get, set: Set): void {
  if (!seLouent(get())) return;
  for (const { id } of get().compagnies) {
    const s = get();
    const c = compagnieParId(s, id);
    if (!c?.franche) continue;
    const { franche: { jusqua, rejointe, sansCapitaine, depuis } } = c;
    const employes = herosDuGroupeEmployes(s, id).length > 0;
    if (employes !== (rejointe !== undefined)) ecrireLaFranche(set, id, ({ rejointe: _avant, ...f }) => (employes ? { ...f, rejointe: s.gameTime } : f));
    if (!chefDeLaCompagnie(c)) {
      if (sansCapitaine === undefined) ecrireLaFranche(set, id, (f) => ({ ...f, sansCapitaine: s.gameTime }));
      if (!employes || (sansCapitaine !== undefined && semainesDepuis(s, sansCapitaine) >= SEMAINES_POUR_SUCCEDER)) nommerLeCapitaine(get, set, id);
    }
    const maitre = c.sert === undefined ? undefined : compagnieParId(s, c.sert);
    if (maitre && maitre.faction !== c.faction) set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, ({ faction: _avant, ...y }) => (maitre.faction === undefined ? y : { ...y, faction: maitre.faction })) }));
    if (jusqua !== undefined && (jusqua <= s.gameTime || (c.sert !== undefined && !maitre))) finirLeContrat(get, set, id);
    else if (jusqua === undefined && semainesDepuis(s, depuis) >= SEMAINES_AVANT_L_OFFRE) {
      const faction = factionQuiEngage(get(), compagnieParId(get(), id)!);
      if (faction !== undefined) entrerChez(get, set, id, { faction });
    }
  }
}

/** La compagnie franche `id` entre au service de `e`, et le journal le dit. */
function entrerChez(get: Get, set: Set, id: IdDeCompagnie, e: Employeur): void {
  changerDEmployeur(get, set, id, e);
  direLaFranche(get, id, { suite: 'engagee', employeur: designeLEmployeur(get(), e) });
}

/** Le contrat de la compagnie franche `id` finit (`suivreLesFranches`). */
function finirLeContrat(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const c = compagnieParId(s, id)!;
  const e = employeurDe(c);
  const ennemi = c.solde?.impayee && campDAccueil(s, { compagnie: id })?.faction;
  if (ennemi) return entrerChez(get, set, id, { faction: ennemi });
  const fidele = !c.chef || loyauteDuChef(c.chef.vie, s.catalogue).palier.conduite !== 'seVend';
  if (e && 'faction' in e && fidele && aUneRivale(s, e.faction)) return prolonger(get, set, id);
  changerDEmployeur(get, set, id, undefined);
  direLaFranche(get, id, { suite: 'libre' });
}
