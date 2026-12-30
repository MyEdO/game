import { detentionDe } from '../compagnies';
import { porteurParId } from '../monde/combatants';
import { entreeDeFait, faitDAcquis } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { cloturer, jouerLesClotures } from '../effets/suites';
import { lierLaSuite } from '../effets/ops';
import { MAIN_RENDUE } from '../effets/marche';
import { runFlow } from '../effets/effets';
import { depenserDesActivites } from '../opsDIntermede';
import type { Cloture } from '../pendings/cloture';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { payerLePrix, refusDuPrix, resoudreLePrix } from '../bourseFlow';
import type { PrixResolu } from '../bourseFlow';
import { nomDuLieu } from '../worldMap';
import type { IdDeTalentAApprendre } from '../designations';
import { parseRefKey } from '../../engine/careerSlots';
import { refuseSi } from '../verrousDeFiche';
import { optionDEntrainement } from '../verdictsDInterlude/apprentissage';
import { prixDuTuteurALaPeriode } from '../verdictsDInterlude/tuteur';
import { activityById } from '../../engine/activities';
import { learnOptionOf } from '../../engine/apprentissage';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { ecrireLesGrimoires } from '../../engine/grimoire';
import { accomplirLActe, jouerLAugmentation } from '../declenchement';
import { depenserPx } from '../progressionDuHeros';
import { buyTalent as engineBuyTalent, buySkillAdvance as engineBuySkillAdvance, buyCharAdvance as engineBuyCharAdvance } from '../../engine/advancement';
import { skillCharacteristicById } from '../../engine/character';
import { applyTalentAcquisition, maximaDesReserves, reporterLaHausseDesMaxima } from '../../engine/talentEffects';
import type { Combatant } from '../../engine/types';
import { modeleDe } from '../../engine/modeleDeProgression';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { memeSpecialisation } from '../../data/schemas/grammaire/ref';
import { nomDe } from '../../engine/nom';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import { refuserGeste } from '../refusVisible';
import { heroState } from './activite';
import { openCatalogActivity } from './catalogue';

/** Paie le tuteur de l'Activité `source` : son prix `tuteur`, ou la Faveur que lui doit un détenu (`enGeole.faveur`).
 *  DSLF 094 l.9-11 */
export function payerLeTuteur(get: Get, set: Set, heroId: string, tuteur: PrixResolu, source: SourceDuFait): void {
  const detenu = detentionDe(get(), heroId);
  if (!detenu) return void payerLePrix(get, set, tuteur, source);
  const faveur = source.entite ? activityById(source.entite.id, get().catalogue)?.enGeole?.faveur : undefined;
  if (faveur) get().accorderLaFaveur(heroId, faveur, t('favor.tuteurDeGeole.owedTo', { lieu: nomDuLieu(get().worldMap, detenu.lieu.lieu) }), t('favor.tuteurDeGeole.desc'), 'due');
}

/** Acquiert le Talent de clé `cle` (`cleDuTalentAApprendre`) hors carrière pour `h` (PX du Talent, effets d'acquisition), puis paie le tuteur
 *  `tuteur` ; débité APRÈS l'écriture des PX (`depenserPx`) : la Bourse se lit sur l'acteur écrit. Rend l'entrée du
 *  Talent acquis, ou `null` sans Talent acquis (rien n'est débité). LDB 23 l.64-70 ; CRB 048 l.224-226 */
export function apprendreLeTalent(get: Get, set: Set, h: Combatant, cle: IdDeTalentAApprendre, tuteur: PrixResolu, source: SourceDuFait): EntreeDuJournal | null {
  const cat = get().catalogue;
  const talent = parseRefKey(cle);
  let r: ReturnType<typeof engineBuyTalent> | undefined;
  depenserPx(get, set, h.id, (lu) => {
    const appris = structuredClone(lu);
    const maximaAvant = maximaDesReserves(appris, cat);
    r = engineBuyTalent(appris, talent.id, talent.spec, cat); // débite les PX + acquiert le Talent
    if (!r.ok) return lu;
    applyTalentAcquisition(appris, talent.id, talent.spec, cat);
    ecrireLesGrimoires(appris, cat);
    reporterLaHausseDesMaxima(appris, maximaAvant, cat);
    return appris;
  }, source);
  if (!r?.ok) return null;
  payerLeTuteur(get, set, h.id, tuteur, source);
  return entreeDeFait(h, faitDAcquis(h, { quoi: 'talent', talent }, true), source);
}

/** Apprentissage SANS Test d'un modèle qui n'en demande pas (`ModeleDeProgression.apprentissage`) : Talent acquis, tuteur
 *  `tuteur` payé ; l'Activité est consommée. CRB 048 l.224-226 */
function apprentissageSansTest(get: Get, set: Set, heroId: string, def: ActivityDef, cle: IdDeTalentAApprendre, tuteur: PrixResolu): void {
  const h = porteurParId(get(), heroId);
  if (!h) return;
  const ligne = apprendreLeTalent(get, set, h, cle, tuteur, { entite: { kind: 'activite', id: def.id } });
  if (!ligne) return;
  depenserDesActivites(get, set, heroId, def);
  get().ecrireAuJournal(ligne);
}

/** Entraînement hors carrière, sans Test (achat direct comme Passer commande/Banque) : coût en PX hors carrière
 *  (`coutDeLAugmentation`) et tuteur `tuteur`, lié (`prixDuTuteur`). `opt` recalculée ICI depuis les données du héros
 *  (`optionDEntrainement`).
 *  Une Compétence de Base hors carrière encore inconnue est ACQUISE à 0 Augmentation puis augmentée
 *  (même geste qu'`acheterLaCompetence`, LDB 09 l.42). LDB 23 l.130-134 ; CRB 048 l.216 */
function entrainementStart(get: Get, set: Set, heroId: string, def: ActivityDef, cle: string, tuteur: PrixResolu): void {
  const st = heroState(get(), heroId);
  const h = porteurParId(get(), heroId);
  const opt = h && optionDEntrainement(h, cle, get().catalogue);
  if (!st || !h || !opt) return;
  const { kind, id, spec } = opt;
  const cat = get().catalogue;
  const source: SourceDuFait = { entite: { kind: 'activite', id: def.id } };
  let r: ReturnType<typeof engineBuyCharAdvance> | undefined;
  const accepte = depenserPx(get, set, heroId, (lu) => {
    const entraine = structuredClone(lu);
    const maximaAvant = maximaDesReserves(entraine, cat);
    if (kind === 'caracteristique') r = engineBuyCharAdvance(entraine, id, false, cat);
    else {
      if (!entraine.skills.some((k) => k.id === id && memeSpecialisation(k.spec, spec))) {
        entraine.skills.push({ id: id, spec, characteristic: skillCharacteristicById(id, cat, entraine.species), advances: 0 });
      }
      r = engineBuySkillAdvance(entraine, { id, spec }, false, undefined, cat);
    }
    if (!r.ok) return lu;
    reporterLaHausseDesMaxima(entraine, maximaAvant, cat);
    return entraine;
  }, source);
  if (!accepte) return;
  if (r?.ok === false) {
    refuserGeste(get, set, { motif: 'progressionRefusee', qui: nomDe(h), quoi: kind === 'caracteristique' ? { kind, char: id } : { kind, competence: { id, spec } }, raison: r.reason });
    return;
  }
  // Tuteur débité APRÈS les Augmentations : la Bourse se lit sur l'acteur écrit (`actorIn`).
  payerLeTuteur(get, set, h.id, tuteur, source);
  depenserDesActivites(get, set, heroId, def);
  get().ecrireAuJournal(entreeDeFait(h, faitDAcquis(h, opt.kind === 'caracteristique' ? { quoi: 'caracteristique', caracteristique: { id: opt.id } } : { quoi: 'competence', competence: { id: opt.id, ...(opt.spec === undefined ? {} : { spec: opt.spec }) } }, true), source));
  if (opt.kind === 'caracteristique') accomplirLActe(get, set, heroId, (c) => jouerLAugmentation(get, set, c, opt.id));
}

/** Ce que le tuteur d'une Activité enseigne : un Talent, ou l'option d'Entraînement (`cleDEntrainement`). */
type CibleDuTuteur = Extract<Cloture, { verbe: 'reprendreAvecLeTuteur' }>['cible'];

/** Prend l'Activité à tuteur `def` du héros `heroId` sur `cible`, que le choix `pratiquer` a jugée (`refusDApprentissage`,
 *  `refusDEntrainement`) : le prix de son tuteur à la période (`prixDuTuteurALaPeriode`) se lie à la porte, puis
 *  l'Activité reprend (`reprendreAvecLeTuteur`). LDB 23 l.64-70, l.130-134 ; CRB 048 l.214-226 */
export function prendreLeTuteur(get: Get, set: Set, heroId: string, def: ActivityDef, cible: CibleDuTuteur): void {
  const h = garanti(porteurParId(get(), heroId), heroId, 'participant de l’interlude');
  const cat = get().catalogue;
  const opt = 'talent' in cible ? learnOptionOf(h, cible.talent, cat) : optionDEntrainement(h, cible.entrainement, cat);
  const prix = prixDuTuteurALaPeriode(get(), heroId, def.id, garanti(opt, heroId, 'option du tuteur'));
  const lie = lierLaSuite(get, set, { verbe: 'reprendreAvecLeTuteur', heroId, activite: def.id, cible, prix, label: def.label });
  if (lie !== MAIN_RENDUE) jouerLesClotures(get, set, [lie]);
}

/** Reprend l'Activité de `c` sur sa cible, le prix de son tuteur lié : hors de la bourse de son héros, refusée sans être
 *  consommée ; sinon l'Apprentissage à Test ouvre son jet, qui paie à sa clôture, l'Apprentissage sans Test et
 *  l'Entraînement s'achètent et paient aussitôt. LDB 23 l.64-70, l.130-134 ; CRB 048 l.214-226 */
export function reprendreAvecLeTuteur(get: Get, set: Set, c: Extract<Cloture, { verbe: 'reprendreAvecLeTuteur' }>): void {
  const tuteur = resoudreLePrix(get(), c.prix, c.heroId);
  if (refuseSi(get, set, (s) => refusDuPrix(s, tuteur))) return;
  const def = garanti(activityById(c.activite, get().catalogue), c.activite, 'Activité du tuteur');
  const h = garanti(porteurParId(get(), c.heroId), c.heroId, 'participant de l’interlude');
  if ('entrainement' in c.cible) entrainementStart(get, set, c.heroId, def, c.cible.entrainement, tuteur);
  else if (modeleDe(h).apprentissage.test) openCatalogActivity(get, set, c.heroId, def, { talentId: c.cible.talent }, tuteur);
  else apprentissageSansTest(get, set, c.heroId, def, c.cible.talent, tuteur);
}

/** Les Revenus `def` du héros `heroId`, que le choix `pratiquer` a jugés, après ce que sa carrière place avant eux
 *  (`careers.avantLesRevenus`), joué une fois par Activité : ils reprennent (`reprendreLesRevenus`) une fois ses dés, ses
 *  Tests et ses choix clos. Salzenmund 71 l.69 */
export function prendreApresLeTirage(get: Get, set: Set, heroId: string, def: ActivityDef, avant: Flow): void {
  cloturer(get, set, runFlow(get, set, avant, def.label, { heroId, activite: def.id }), [{ verbe: 'reprendreLesRevenus', heroId, activite: def.id }]);
}
