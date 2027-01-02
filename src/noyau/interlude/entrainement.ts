import { detentionDe } from '../compagnies';
import { ecrireLePorteur } from '../monde/combatants';
import { entreeDeFait, faitDAcquis } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { nomDuLieu } from '../worldMap';
import type { IdDeTalentAApprendre, IdDEntrainement } from '../designations';
import { parseRefKey } from '../../engine/careerSlots';
import { optionDEntrainement } from '../verdictsDInterlude/apprentissage';
import { learnOptionOf } from '../../engine/apprentissage';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { ecrireLesGrimoires } from '../../engine/grimoire';
import { accomplirLActe, jouerLAugmentation } from '../declenchement';
import { depenserPx } from '../progressionDuHeros';
import { buyTalent as engineBuyTalent, buySkillAdvance as engineBuySkillAdvance, buyCharAdvance as engineBuyCharAdvance } from '../../engine/advancement';
import { skillCharacteristicById } from '../../engine/character';
import { applyTalentAcquisition, maximaDesReserves, reporterLaHausseDesMaxima } from '../../engine/talentEffects';
import type { Combatant } from '../../engine/types';
import { objetTenu } from '../../engine/items/gabarit';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { memeSpecialisation } from '../../data/schemas/grammaire/ref';
import { nomDe } from '../../engine/nom';
import { entreeDeCompte } from '../../engine/journal';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import { refuserGeste } from '../refusVisible';
import { bonusDesEchecs } from '../verdictsDInterlude/voiesDuTest';

/** Un détenu doit à son tuteur, au lieu de son prix, la Faveur que dit l'Activité `def` (`enGeole.faveur`) ; rend si le héros
 *  `heroId` s'en acquitte ainsi. DSLF 094 l.9-11 */
export function devoirUneFaveurAuTuteur(get: Get, heroId: string, def: ActivityDef): boolean {
  const detenu = detentionDe(get(), heroId);
  const faveur = detenu && def.enGeole?.faveur;
  if (faveur) get().accorderLaFaveur(heroId, faveur, t('favor.tuteurDeGeole.owedTo', { lieu: nomDuLieu(get().worldMap, detenu.lieu.lieu) }), t('favor.tuteurDeGeole.desc'), 'due');
  return !!faveur;
}

/** `h` acquiert le Talent de clé `cle` (`cleDuTalentAApprendre`) hors carrière, aux PX du Talent, effets d'acquisition compris ;
 *  ses échecs passés sur ce Talent s'effacent. LDB 23 l.64-70 ; CRB 048 l.224-226 */
export function apprendreLeTalent(get: Get, set: Set, h: Combatant, cle: IdDeTalentAApprendre, source: SourceDuFait): EntreeDuJournal[] {
  const cat = get().catalogue;
  const talent = parseRefKey(cle);
  let r: ReturnType<typeof engineBuyTalent> | undefined;
  const accepte = depenserPx(get, set, h.id, (lu) => {
    const appris = structuredClone(lu);
    const maximaAvant = maximaDesReserves(appris, cat);
    r = engineBuyTalent(appris, talent.id, talent.spec, cat);
    if (!r.ok) return lu;
    applyTalentAcquisition(appris, talent.id, talent.spec, cat);
    ecrireLesGrimoires(appris, cat);
    reporterLaHausseDesMaxima(appris, maximaAvant, cat);
    return appris;
  }, source);
  if (!accepte) return [];
  if (r?.ok === false) {
    refuserGeste(get, set, { motif: 'progressionRefusee', qui: nomDe(h), quoi: { talent }, raison: r.reason });
    return [];
  }
  if (h.echecsDApprentissage?.[cle]) set((s) => ecrireLePorteur(s, h.id, ({ echecsDApprentissage: { [cle]: _, ...autres } = {}, ...c }) => ({ ...c, echecsDApprentissage: autres })));
  return [entreeDeFait(h, faitDAcquis(h, { quoi: 'talent', talent }, true), source)];
}

/** `h` a cherché en vain à apprendre le Talent de clé `cle` : ses PX sont perdus, sa prochaine tentative plus facile. LDB 23 l.64-70 */
export function apprendreEnVain(get: Get, set: Set, h: Combatant, cle: IdDeTalentAApprendre, source: SourceDuFait): EntreeDuJournal[] {
  const { xpCost } = garanti(learnOptionOf(h, cle, get().catalogue), cle, 'Talent à apprendre');
  depenserPx(get, set, h.id, (lu) => ({ ...lu, xp: Math.max(0, (lu.xp ?? 0) - xpCost) }), source);
  const echecs = (h.echecsDApprentissage?.[cle] ?? 0) + 1;
  set((s) => ecrireLePorteur(s, h.id, (c) => ({ ...c, echecsDApprentissage: { ...c.echecsDApprentissage, [cle]: echecs } })));
  return [entreeDeCompte({ flux: 'interlude', quoi: 'apprentissageRate', par: { id: h.id, nom: nomDe(h) }, talent: parseRefKey(cle), bonus: bonusDesEchecs(echecs) })];
}

/** `h` s'entraîne hors carrière à `cle` (`optionDEntrainement`), aux PX hors carrière (`coutDeLAugmentation`) : une Compétence de
 *  Base inconnue s'acquiert à 0 Augmentation puis s'augmente (LDB 09 l.42). LDB 23 l.130-134 ; CRB 048 l.216 */
export function sEntrainer(get: Get, set: Set, h: Combatant, cle: IdDEntrainement, source: SourceDuFait): void {
  const cat = get().catalogue;
  const opt = garanti(optionDEntrainement(h, cle, cat), cle, 'Entraînement composé');
  const { kind, id, spec } = opt;
  let r: ReturnType<typeof engineBuyCharAdvance> | undefined;
  const accepte = depenserPx(get, set, h.id, (lu) => {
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
  get().ecrireAuJournal(entreeDeFait(h, faitDAcquis(h, opt.kind === 'caracteristique' ? { quoi: 'caracteristique', caracteristique: { id: opt.id } } : { quoi: 'competence', competence: { id: opt.id, ...(opt.spec === undefined ? {} : { spec: opt.spec }) } }, true), source));
  if (opt.kind === 'caracteristique') accomplirLActe(get, set, h.id, (c) => jouerLAugmentation(get, set, c, opt.id));
}

/** `h` maîtrise l'arme inhabituelle `itemUid`. ACE 93 l.17-21 */
export function maitriserLArme(set: Set, h: Combatant, itemUid: string, source: SourceDuFait): EntreeDuJournal[] {
  const it = garanti(h.items?.find((i) => i.uid === itemUid), itemUid, 'arme à maîtriser');
  const maitrisee = garanti(it.trappingId, itemUid, 'arme du catalogue');
  set((s) => ecrireLePorteur(s, h.id, (c) => ({ ...c, masteredWeapons: [...new Set([...(c.masteredWeapons ?? []), maitrisee])] })));
  return [entreeDeFait(h, faitDAcquis(h, { quoi: 'maitrise', objet: objetTenu(it) }, false), source)];
}
