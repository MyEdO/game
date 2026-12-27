import { drDesMatieres } from '../../engine/qualities/craftEconomy';
import { estDetenu, positionDuGroupe } from '../compagnies';
import type { EtatDesParticipants } from '../compagnies';
import { activitesDeLaBete } from '../../engine/traits/dispatch';
import { porteurParId } from '../monde/combatants';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import { ISSUE_AVANT_LE_JET } from '../../engine/tests';
import { fromBrass, formatMoney } from '../../engine/money';
import { metaDuPrix } from '../bourseFlow';
import type { PrixResolu } from '../bourseFlow';
import { chantierVise } from '../verdictsDInterlude/ouvrages';
import { cibleDeLaComposition } from '../verdictsDInterlude/composition';
import { ciblesDActivite } from '../verdictsDInterlude/artefact';
import { preJetDActivite } from '../verdictsDInterlude/voiesDuTest';
import { modificateursDeLActivite, coutDeReputation } from '../verdictsDInterlude/periode';
import { refusDeLaGeole } from '../verdictsDInterlude/accueil';
import type { CiblesChoisies } from '../verdictsDInterlude/cibles';
import { battlePrepEntries } from '../massBattleFlow';
import { activitiesFor, learnOptionOf, activityAvailableAt } from '../../engine/activities';
import type { ActivityDef } from '../../engine/activities';
import { nomDeLOuvrage, objetDeLOuvrageEnCours, seJoueDUnTest } from '../../engine/ouvrages';
import { offertASonEdition } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { idDObjet } from '../../data/schemas/catalogue/objets';
import type { Combatant } from '../../engine/types';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { stepDetail } from '../rollSeam';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { heroState } from './activite';
import type { PendingActivity } from './activite';

// ── Catalogue d'Activités data-driven (`activities.json`, contexte 'interlude') ────────────────

/** Activités du catalogue proposables ICI au héros `hero` (contexte 'interlude', gate géographique `where`, livre de
 *  l'édition du héros `offertASonEdition`, geôle `refusDeLaGeole`, celles d'une bête `activitesDeLaBete`). Quand une bataille de masse est en attente de préparation
 *  (`massBattle.phase === 'prep'`), les Activités de PRÉPARATION (contexte 'bataille' + Discours) sont AJOUTÉES au
 *  catalogue : « Interlude c'est interlude », la préparation de bataille se joue DANS le menu d'Activités, pas sur un
 *  écran à part (ADE II 8 l.65 : budget d'Activités UNIQUE). Le rendu gate les prérequis (Infiltration ⇐ Planification,
 *  Sabotage ⇐ Repérage) et l'anti-répétition — cf. `battlePrepEntries`. Sans bataille pendante, catalogue inchangé.
 *  CRB 116 l.3-35 */
export function interludeCatalog(s: Pick<Jeu, 'compagnies' | 'massBattle'> & EtatDesParticipants & Partial<CatalogueDeLaPartie>, hero: Pick<Combatant, 'id' | 'progression' | 'career' | 'traits'>): ActivityDef[] {
  const cat = catalogueDu(s);
  const ouvertes = activitesDeLaBete(hero, cat);
  const place = positionDuGroupe(s)?.lieu ?? null;
  const edition = cleDeProgression(hero);
  const base = activitiesFor('interlude', cat).filter((d) => activityAvailableAt(d, place) && offertASonEdition(d, edition, cat) && refusDeLaGeole(s, hero.id, d) === null && (!ouvertes || ouvertes.includes(d.id)));
  if (s.massBattle?.phase !== 'prep' || estDetenu(s, hero.id) || ouvertes) return base;
  return [...base, ...battlePrepEntries(s.massBattle, cat).map((e) => e.def)];
}

/** Une Activité que `refusDOuvertureDActivite` a ouverte porte sa cible et sa compétence : leur absence ici
 *  est une faute du verdict, jamais un refus à taire. */
export function ouverteSansCible(def: ActivityDef): never {
  throw new Error(`Activité « ${def.id} » ouverte par refusDOuvertureDActivite sans la cible ou la compétence que son ouverture lit.`);
}

/** Ouvre la modale d'une Activité du CATALOGUE (TOUTES les Activités à jet d'interlude passent ici), que le verdict
 *  `refusDOuvertureDActivite` ouvre : le choix `pratiquer` et le retrait de Mécénat le jugent.
 *  Le Test (voie, valeur, Difficulté, modificateurs) est le PRÉ-JET de l'Activité (`preJetDActivite`),
 *  celui qu'affiche son volet ; le résolveur n'annexe que ses champs propres : Test étendu en cours
 *  (`Chantier`), Talent et prix lié du tuteur `tuteur` (`learnTalent`), coût (`reputation`), objet
 *  étudié (`identify`). Cibles éventuelles : objet (`itemUid`), sort (`spellId` — achat immédiat), dépôt
 *  (`depotId`), Talent (`talentId`). */
export function openCatalogActivity(get: Get, set: Set, heroId: string, def: ActivityDef, opts: CiblesChoisies, tuteur?: PrixResolu): void {
  const cat = get().catalogue;
  const activityId = def.id;
  const st = heroState(get(), heroId);
  const h = porteurParId(get(), heroId);
  if (!st || !h) return ouverteSansCible(def);
  // Champs de pending propres au résolveur (Test étendu, Talent, item…) — annexés à la fin.
  const extra: Partial<PendingActivity> = {};
  const chantier = def.ouvrage && chantierVise(get(), h, def, opts);
  if (def.ouvrage) {
    // LDB 23 l.74-102 ; LSS 42 l.17, l.50
    if (!chantier) return ouverteSansCible(def);
    const { proprietaire, ouvrage } = chantier;
    extra.chantier = { heroId: proprietaire.id, uid: ouvrage.uid };
    if (!seJoueDUnTest(ouvrage)) Object.assign(extra, { drBefore: ouvrage.fait, drTarget: ouvrage.cible });
    if (ouvrage.objet?.concoction !== undefined) extra.concoction = ouvrage.objet.concoction;
    if (objetDeLOuvrageEnCours(ouvrage, cat) !== undefined) extra.label = stepDetail(dataLabel(def.label), dataLabel(nomDeLOuvrage(ouvrage, cat)));
  } else if (def.resolver === 'invention') {
    extra.invention = garanti(idDObjet(st.composition?.ouvrage, cat), heroId, 'invention composée');
  } else if (def.resolver === 'dressageAnimal') {
    const { animalUid, disciplineId } = opts;
    if (animalUid === undefined || disciplineId === undefined) return ouverteSansCible(def);
    extra.dressage = { animalUid, disciplineId };
  } else if (def.resolver === 'learnTalent') {
    // LDB 23 l.66-72
    const opt = opts.talentId === undefined ? undefined : learnOptionOf(h, opts.talentId, cat);
    if (!opt || !tuteur) return ouverteSansCible(def);
    extra.talent = opts.talentId;
    extra.xpCost = opt.xpCost;
    Object.assign(extra, metaDuPrix(tuteur));
    extra.label = stepDetail(dataLabel(def.label), dataLabel(opt.label));
  } else if (def.resolver === 'identify' || def.resolver === 'reparationDArmure') {
    const { artefacts, armures } = ciblesDActivite(get(), h, def);
    const travail = armures.find((x) => x.cle === opts.itemUid);
    const item = travail?.item ?? artefacts.find((i) => i.uid === opts.itemUid);
    if (!item) return ouverteSansCible(def);
    extra.label = stepDetail(dataLabel(def.label), travail?.pour ? t('ajustement.titre', { objet: item.label }) : dataLabel(item.label));
  } else if (def.resolver === 'reputation') {
    // Réputation (LDB 23 l.228-234) : coût = « le maximum de vos revenus standards », dépensé DANS TOUS
    // LES CAS (même sur échec).
    const cost = coutDeReputation(get(), h, def.id);
    extra.costBrass = cost;
    extra.label = stepDetail(dataLabel(def.label), dataLabel(formatMoney(fromBrass(cost))));
  }
  if (def.designe) extra.designee = cibleDeLaComposition(get(), heroId, def, { cibles: opts }) ?? ouverteSansCible(def);
  const preJet = preJetDActivite(get(), heroId, def, opts) ?? ouverteSansCible(def);
  // Modificateurs NOMMÉS du pré-jet, fondus en UNE ligne de mod (`pa.mod`/`modLabel`), comme la Menace.
  const mod = preJet.mods.reduce((n, m) => n + m.value, 0);
  const ligneDeMod = mod ? { mod, modLabel: preJet.mods.map((m) => m.label).join(' + ') } : {};
  const dr = modificateursDeLActivite(get(), heroId, def.id).reduce((n, m) => n + (m.dr ?? 0), 0)
    + (chantier?.ouvrage.objet ? (chantier.ouvrage.objet.drDuPlan ?? 0) + drDesMatieres(chantier.ouvrage.objet.atouts, cat) : 0);
  set({
    pendingActivity: {
      heroId, kind: 'catalog', activityId, label: def.label,
      skillLabel: testSkillLabel(preJet.test, cat), skillValue: preJet.value, ligne: preJet.ligne,
      roll: null, target: preJet.ligne.target, ...ISSUE_AVANT_LE_JET,
      ...ligneDeMod,
      ...(dr ? { dr } : {}),
      teste: structuredClone(preJet.test), // #2097
      ...(opts.itemUid ? { itemUid: opts.itemUid } : {}),
      ...(opts.spellId ? { spellId: opts.spellId } : {}),
      ...(opts.depotId ? { depotId: opts.depotId } : {}),
      ...(opts.sourceId === undefined ? {} : { sourceId: opts.sourceId }),
      ...(opts.identite === undefined ? {} : { identite: opts.identite }),
      ...(opts.parTalent === undefined ? {} : { parTalent: opts.parTalent }),
      ...(preJet.contexte ? { contexte: preJet.contexte } : {}),
      ...extra,
      difficulty: preJet.difficulty,
    },
  });
}
