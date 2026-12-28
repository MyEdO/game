import { estDetenu, positionDuGroupe } from '../compagnies';
import type { EtatDesParticipants } from '../compagnies';
import { activitesDeLaBete } from '../../engine/traits/dispatch';
import { porteurParId } from '../monde/combatants';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import { fromBrass, formatMoney } from '../../engine/money';
import { metaDuPrix } from '../bourseFlow';
import type { PrixResolu } from '../bourseFlow';
import { chantierVise } from '../verdictsDInterlude/ouvrages';
import { cibleDeLaComposition } from '../verdictsDInterlude/composition';
import { ciblesDActivite } from '../verdictsDInterlude/artefact';
import { preJetDActivite } from '../verdictsDInterlude/voiesDuTest';
import { coutDeReputation } from '../verdictsDInterlude/periode';
import { refusDeLaGeole } from '../verdictsDInterlude/accueil';
import type { CiblesChoisies } from '../verdictsDInterlude/cibles';
import type { EtatDInterlude } from '../verdictsDInterlude/etat';
import { battlePrepEntries } from '../massBattleFlow';
import { activitiesFor, learnOptionOf, activityAvailableAt } from '../../engine/activities';
import type { ActivityDef } from '../../engine/activities';
import { nomDeLOuvrage, objetDeLOuvrageEnCours, seJoueDUnTest } from '../../engine/ouvrages';
import { offertASonEdition } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { idDObjet } from '../../data/schemas/catalogue/objets';
import type { Combatant, OuvrageEnCours } from '../../engine/types';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { PlayerText } from '../../i18n/playerText';
import { derivedStake, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { idDansLaSequence, monoStep, stepDetail } from '../rollSeam';
import { pushStep } from '../cascade';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { ACTIVITE_KIND, heroState } from './activite';
import type { ActiviteEnCours } from './activite';
import { INTERLUDE_PURPOSE } from './budget';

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

/** Ouvre le Test d'une Activité du catalogue que le verdict `refusDOuvertureDActivite` ouvre : le choix `pratiquer` et le
 *  retrait de Mécénat le jugent. Une étape de l'interlude, jetée par `heroId` au pré-jet de l'Activité (`preJetDActivite`),
 *  celui qu'affiche son volet, et qui porte ce que son application lit (`ActiviteEnCours`) : l'ouvrage poursuivi, le Talent et
 *  le prix lié du tuteur `tuteur`, le coût, les cibles `opts`. LDB 23 l.5 */
export function openCatalogActivity(get: Get, set: Set, heroId: string, def: ActivityDef, opts: CiblesChoisies, tuteur?: PrixResolu): void {
  const cat = get().catalogue;
  const h = porteurParId(get(), heroId);
  if (!heroState(get(), heroId) || !h) return ouverteSansCible(def);
  const preJet = preJetDActivite(get(), heroId, def, opts) ?? ouverteSansCible(def);
  const { label, cumul, ...portee } = porteeDeLActivite(get(), h, def, opts, tuteur);
  const { itemUid, spellId, depotId, sourceId, identite, parTalent } = opts;
  const etape = monoStep({
    id: idDansLaSequence(get, ACTIVITE_KIND, INTERLUDE_PURPOSE), kind: ACTIVITE_KIND, label, ...(def.icon ? { icon: def.icon } : {}),
    actor: h, montee: preJet.ligne, teste: structuredClone(preJet.test), difficulty: preJet.difficulty,
    rollLabel: testSkillLabel(preJet.test, cat), ...(preJet.contexte ? { contexte: preJet.contexte } : {}),
    ...(cumul ? { extendedDrDone: cumul.fait, extendedDrTarget: cumul.cible } : {}),
    stake: def.stake ? stakeRef('activite', def.id, undefined, cat) : derivedStake({ kind: 'activite', id: def.id }, cat),
    meta: {
      source: { kind: 'activite', id: def.id },
      activiteEnCours: structuredClone({ heroId, activityId: def.id, label: def.label, itemUid, spellId, depotId, sourceId, identite, parTalent, ...portee }),
    },
    annulable: {},
  }, cat);
  if (etape) pushStep(set, etape, INTERLUDE_PURPOSE);
}

/** Ce que le résolveur de l'Activité `def` ajoute au Test de `h` sous les cibles `opts` : le libellé de sa fenêtre, le cumul du
 *  Test étendu de son ouvrage, et ce que lit son application. LDB 23 l.66-102, l.228-234 ; LSS 42 l.17, l.50 */
function porteeDeLActivite(
  s: EtatDInterlude, h: Combatant, def: ActivityDef, opts: CiblesChoisies, tuteur: PrixResolu | undefined,
): Partial<ActiviteEnCours> & { label: PlayerText; cumul?: Pick<OuvrageEnCours, 'fait' | 'cible'> } {
  const cat = catalogueDu(s);
  const label = dataLabel(def.label);
  const precise = (detail: string) => stepDetail(label, dataLabel(detail));
  const designee = def.designe ? { designee: cibleDeLaComposition(s, h.id, def, { cibles: opts }) ?? ouverteSansCible(def) } : {};
  if (def.ouvrage) {
    const { proprietaire, ouvrage } = chantierVise(s, h, def, opts) ?? ouverteSansCible(def);
    const concoction = ouvrage.objet?.concoction;
    return {
      ...designee, label: objetDeLOuvrageEnCours(ouvrage, cat) === undefined ? label : precise(nomDeLOuvrage(ouvrage, cat)),
      chantier: { heroId: proprietaire.id, uid: ouvrage.uid }, ...(concoction === undefined ? {} : { concoction }),
      ...(seJoueDUnTest(ouvrage) ? {} : { cumul: ouvrage }),
    };
  }
  switch (def.resolver) {
    case 'invention':
      return { ...designee, label, invention: garanti(idDObjet(s.interlude?.perHero[h.id]?.composition?.ouvrage, cat), h.id, 'invention composée') };
    case 'dressageAnimal': {
      const { animalUid, disciplineId } = opts;
      return animalUid === undefined || disciplineId === undefined ? ouverteSansCible(def) : { ...designee, label, dressage: { animalUid, disciplineId } };
    }
    case 'learnTalent': {
      // LDB 23 l.66-72
      const opt = opts.talentId === undefined ? undefined : learnOptionOf(h, opts.talentId, cat);
      return opt && tuteur ? { ...designee, label: precise(opt.label), talent: opts.talentId, xpCost: opt.xpCost, ...metaDuPrix(tuteur) } : ouverteSansCible(def);
    }
    case 'identify':
    case 'reparationDArmure': {
      const { artefacts, armures } = ciblesDActivite(s, h, def);
      const travail = armures.find((x) => x.cle === opts.itemUid);
      const item = travail?.item ?? artefacts.find((i) => i.uid === opts.itemUid) ?? ouverteSansCible(def);
      return { ...designee, label: travail?.pour ? stepDetail(label, t('ajustement.titre', { objet: item.label })) : precise(item.label) };
    }
    case 'reputation': {
      const costBrass = coutDeReputation(s, h, def.id);
      return { ...designee, label: precise(formatMoney(fromBrass(costBrass))), costBrass };
    }
    default:
      return { ...designee, label };
  }
}
