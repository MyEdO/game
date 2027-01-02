/**
 * LE MÉTIER DE QUI SE TIENT DANS LA SCÈNE (MyEdO/game#7875) : ce qu'il fait pour la bande du groupe, lu à ce qu'il offre : les recrues ou les
 * soins, sinon la sorte de l'établissement qu'il tient (`lieux-services.json`), sinon sa Carrière. Lecteur PUR.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { isVehicle } from '../engine/coque';
import { fermeALaFaction, walkFlow } from '../engine/flowCore';
import { racinesDeFlow } from '../engine/marcheDuFlux';
import { estUnAnimal } from '../engine/healing';
import { entreeDeLaCollection } from '../data/schemas/catalogue/catalogue';
import { careerLabelFor, displayLabelForSex, sexeDuPorteur } from '../data/schemas/catalogue/libelles';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import { t } from '../i18n';
import { conditionCtxDe } from './bourseFlow';
import type { Jeu } from './etat';
import { servicesDuLieu } from './lieuFlow';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { dialoguesDeLaScene } from './monde/scene';
import { pnjDeSceneHorsRencontre } from './monde/sceneNpc';
import { pnjDeSceneEnVue } from './visionDuGroupe';
import type { ResolvedPlaceService } from './worldMap';

/** Le Flow `flow` porte-t-il un effet du type `type` ? PUR. */
const porteLEffet = (flow: Flow, type: Effect['type']): boolean => !walkFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === type ? 'stop' : undefined));

/** Engage-t-on à l'établissement `svc` ? PUR. */
export const recruteAuService = ({ offres }: Pick<ResolvedPlaceService, 'offres'>): boolean => offres.some((o) => porteLEffet(o.flow, 'offrirDesRecrues'));

/** L'établissement que tient l'entité `id` de la scène, s'il n'est pas fermé à la faction du groupe (`fermeALaFaction`). */
export function etablissementTenu(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): ResolvedPlaceService | null {
  const tenu = s.scene?.entities.find((e) => e.id === id)?.etablissement?.id;
  return (tenu !== undefined && servicesDuLieu(s).find((x) => x.id === tenu && !fermeALaFaction(x.acces ?? {}, conditionCtxDe(s), catalogueDu(s)))) || null;
}

/** Le métier du personnage `id` de la scène, au genre qu'il a ; `null` : rien ne le dit, sa tenue (`appearance.tenue`) n'étant qu'un habit. */
export function metierEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): string | null {
  const pnj = pnjDeSceneEnVue(s, id);
  const entite = s.scene?.entities.find((e) => e.id === id);
  if (!pnj || !entite || !s.scene) return null;
  const cat = catalogueDu(s), sexe = sexeDuPorteur(pnj, cat), tenu = etablissementTenu(s, id);
  const habit = entite.carrieres ? undefined : entite.appearance?.tenue;
  const paroles = entite.dialogueId && dialoguesDeLaScene(s.scene).get(entite.dialogueId.id);
  if (racinesDeFlow({ entities: [entite], dialogues: paroles ? [paroles] : [] }).some(({ flow }) => porteLEffet(flow as Flow, 'medicalAid'))) return displayLabelForSex(sexe, t('metier.guerisseur'), t('metier.guerisseuse'));
  const service = tenu && entreeDeLaCollection(cat['lieux-services.json'] ?? [], tenu.kind, cat);
  if (service?.metier) return displayLabelForSex(sexe, service.metier, service.metierF);
  return tenu && recruteAuService(tenu) ? displayLabelForSex(sexe, t('metier.recruteur'), t('metier.recruteuse')) : (pnj.career !== habit && careerLabelFor(pnj, cat)) || null;
}

/** Le personnage `id` de la scène, en vue ou non, est-il quelqu'un à qui l'on parle ? Une voiture et une bête s'approchent. PUR. */
export function estUnePersonneEnScene(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): boolean {
  const pnj = pnjDeSceneHorsRencontre(s, id, null);
  return s.scene?.entities.find((e) => e.id === id)?.kind === 'personnage' && !(pnj && (isVehicle(pnj) || estUnAnimal(pnj, catalogueDu(s))));
}
