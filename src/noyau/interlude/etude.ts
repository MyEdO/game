import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { dataLabel } from '../../data/schemas/dataLabel';
import { energieDe } from '../../engine/energieEtrangere';
import { entreeDeFait, faitDeConnaissance, quiSApprennent } from '../../engine/faits';
import type { ConnaissanceDObjet } from '../../engine/faits';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import {
  estDActivation,
  estEvidente,
  identifierLObjet,
  porteUneAura,
  reconnaitreLesEvidentes,
  soupconner,
  toutApprendre,
} from '../../engine/items/connaissance';
import { objetTenu } from '../../engine/items/gabarit';
import { learnableSpells } from '../../engine/grimoire';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import { qualitesDeLObjet } from '../../engine/qualities/dispatch';
import type { Combatant, ItemInstance } from '../../engine/types';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { subirLEnergieEtrangere } from '../combat/contrecoupDuSort';
import { cleDuSortAApprendre } from '../depenseDePx';
import type { Jeu } from '../etat';
import type { Get, Set } from '../flowTypes';
import type { SoupconDObjet } from '../pendings/cloture';
import { objetsAEtudier } from '../verdictsDInterlude/artefact';
import type { CiblesChoisies } from '../verdictsDInterlude/cibles';
import { jouerDesOps } from '../effets/ops';
import { accueilDuMonde } from '../sequenceOuverte';
import { ouvrirAuSlotLibre } from '../piloteDeCascade';
import { pushDie } from '../etapesSansTest';
import { stepDetail } from '../libellesDeJet';

type CeQuiSApprend = Extract<Effect, { type: 'identifierLObjet' }>['apprend'];

const objetEtudie = (s: Jeu, h: Combatant, uid: string): ItemInstance => garanti(objetsAEtudier(s, h).find((i) => i.uid === uid), uid, 'objet étudié');

/** `h` apprend `quoi` de l'objet `uid` qu'il étudie. ADE II 21 l.43-52 ; ACE 93 l.33-42 */
export function apprendreDeLObjet(get: Get, h: Combatant, uid: string, quoi: CeQuiSApprend, source: SourceDuFait): EntreeDuJournal[] {
  const cat = get().catalogue;
  const it = objetEtudie(get(), h, uid);
  const lu = ((): ConnaissanceDObjet | undefined => {
    switch (quoi) {
      case 'tout': return toutApprendre(it, cat);
      case 'evident': {
        const { apprises } = quiSApprennent(reconnaitreLesEvidentes(it, h, cat));
        return apprises && { issue: 'reconnues', valeur: 1, apprises };
      }
      case 'visible':
      case 'uneCachee': return { issue: 'identifiee', valeur: 1, ...quiSApprennent(identifierLObjet(it, h, cat, (_q, rang) => quoi === 'uneCachee' && rang === 0)) };
      case 'activation': {
        const apprises = identifierLObjet(it, h, cat, (q) => estDActivation(q, cat));
        if (porteUneAura(it, cat)) it.magicKnown = true;
        return { issue: 'identifiee', valeur: 1, ...quiSApprennent(apprises) };
      }
    }
  })();
  if (!lu) return [];
  recomputeLoadout(h, cat);
  return [entreeDeFait(h, faitDeConnaissance(h, objetTenu(it), lu), source)];
}

/** Les Particularités du catalogue (sous-type `particularite`) que `item` ne porte pas, ni en propre ni de famille, hors
 *  `deja` et celles que `c` verrait (`estEvidente`). ADE II 21 l.49-52 */
function particularitesASoupconner(item: ItemInstance, c: Combatant, deja: readonly string[], cat: Catalogue): string[] {
  const exclues = new Set([...qualitesDeLObjet(item, cat).map((r) => r.id), ...deja]);
  return collectionDuCatalogue('qualities', cat).filter((q) => q.subType === 'particularite' && !q.propreA && !exclues.has(q.id) && !estEvidente(q.id, c, cat)).map((q) => q.id);
}

/** `h` se méprend sur l'objet étudié (`etude`) : un dé désigne chaque Particularité qu'il lui prête à tort, la seule
 *  candidate sans dé ; toutes désignées, l'objet les porte et l'entrée rendue le dit. ADE II 21 l.50-52 */
export function seMeprendre(get: Get, set: Set, h: Combatant, etude: SoupconDObjet): EntreeDuJournal[] {
  const item = objetEtudie(get(), h, etude.objet);
  const { activite, soupcons } = etude;
  const parmi = soupcons.length < etude.nombre ? particularitesASoupconner(item, h, soupcons, get().catalogue) : [];
  if (parmi.length === 1) return seMeprendre(get, set, h, { ...etude, soupcons: [...soupcons, parmi[0]] });
  if (parmi.length) {
    ouvrirAuSlotLibre(get, set, () => pushDie(set, {
      id: `qualiteDObjet-${h.id}`, kind: 'qualiteDObjet', actorId: h.id, icon: 'navigation/des',
      label: stepDetail(t('step.qualiteDObjet'), dataLabel(item.label)), spec: { n: 1, sides: parmi.length },
      meta: { etude: { ...etude, parmi } },
    }, accueilDuMonde));
    return [];
  }
  const [premier, ...autres] = soupcons.map((id) => ({ id }));
  soupconner(item, soupcons);
  return [entreeDeFait(h, faitDeConnaissance(h, objetTenu(item), { issue: 'meprise', valeur: 0, ...(premier ? { soupcons: [premier, ...autres] } : {}) }), activite ? { entite: activite } : undefined)];
}

/** `h` subit l'énergie étrangère de l'objet et du Sort qu'il étudiait, et ce que cet objet inflige à qui l'étudie en vain (`etudeManquee`).
 *  TT 11 l.114-120 ; VDM 56 l.40 */
export function subirLEnergieEtudiee(get: Get, set: Set, h: Combatant, { itemUid, spellId }: Pick<CiblesChoisies, 'itemUid' | 'spellId'>): EntreeDuJournal[] {
  const cat = get().catalogue;
  const appris = spellId === undefined ? undefined : learnableSpells(h, cat).find((x) => cleDuSortAApprendre(x) === spellId);
  const objet = itemUid === undefined ? undefined : objetEtudie(get(), h, itemUid);
  const fiche = objet && entreeDe('trappings', objet.trappingId, cat);
  return [
    ...subirLEnergieEtrangere(get, set, h, [objet && energieDe(objet, cat), appris?.domaine ?? appris?.spell.domain?.id]),
    ...(fiche?.etudeManquee ? jouerDesOps(get, set, h, fiche.etudeManquee, { idNeuf: get().forgerUnId, auteurId: null, now: get().gameTime, source: { kind: 'objet', id: fiche.id }, catalogue: cat }) : []),
  ];
}
