/**
 * Les RÔLES DE MARCHE en vue : les postes d'Activité de voyage offerts à un héros, celui que chaque membre du groupe tient ou tiendrait d'office
 * sur la route, et le geste qui l'y affecte. EDOC 053 l.5, l.46 ; DSLF 116 l.13 ; MyEdO/game#7024
 */
import { devisDeTrajet } from './devisDeTrajet';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { competencesAPratiquer, refusCandidatActivite, type ActivityDef } from '../engine/equipageDEtape';
import { activitiesFor, activityById } from '../engine/activities';
import { testLibre } from '../engine/resolutionDActivite';
import {
  activitesDeVoyage,
  activitesDuPoste,
  defaultTravelRole,
  posteEpingle,
  seJumellent,
  stageAssignmentFromRoles,
  viseUnGibier,
  type StagePosting,
  postingTenu,
} from '../engine/postesDEtape';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { ouEnChemin } from './milieuxDeLaCarte';
import { gibierAuxSites, sitesAUneJournee } from './recolte';
import { texteDesIssues } from '../data/schemas/catalogue/enjeux';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { aCourtDeVivres } from '../engine/provisions';
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { IdDeHeros, IdDActivite, IdDeCompetence, IdDObjetDuCatalogue } from './designations';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { refuserGesteDuSiege } from './refusVisible';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { effectifDesVoyageurs } from './compagnies';
import { voyageursDuHeros, profilDuTrajet } from './voyageursDuTrajet';
import { nomDe } from '../engine/nom';
import { ouSeTient, type OuSurLaCarte, routeEnMer } from './worldMap';
import { posteAuGibier } from './travelPostes';
import { abimesDuBateau } from './bateauDuVoyage';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { GestesDe } from './classesDesActions';

/** La clé d'option du poste `p`, par ids : l'Activité, puis la compétence libre et sa spécialisation, ou le gibier ; son jumeau, dans l'un ou l'autre ordre. */
export function cleDuPoste(p: StagePosting): string {
  return activitesDuPoste(p).map((x) => [x.activityId, x.freeSkill?.id, x.freeSkill?.spec, x.gibier].filter(Boolean).join(':')).sort().join('+');
}

/** Les paires d'Activités que `hero` peut mener de front parmi les `activites` (`seJumellent`), la chasse au petit gibier. PUR. DSLF 116 l.13 */
const postesJumeaux = (hero: Combatant, activites: readonly ActivityDef[], compagnons: readonly Combatant[], cat: Catalogue): StagePosting[] => {
  const ouvertes = activites.filter((def) => def.jumelage && !refusCandidatActivite(hero, def, cat, compagnons));
  return ouvertes.flatMap((a, i) => ouvertes.slice(i + 1).filter((b) => seJumellent(a, b)).map((b) => ({ activityId: a.id, jumeau: { activityId: b.id } })));
};

/** Le nom des Activités que tient le poste `poste`. */
const libelleDuPoste = (poste: StagePosting, cat: Catalogue): string => {
  const [seul, jumeau] = activitesDuPoste(poste).map(({ activityId }) => activityById(activityId, cat)!.label);
  return jumeau === undefined ? seul : t('tp.postesJumeaux', { une: seul, autre: jumeau });
};

/** Chaque poste d'Activité de voyage offert au héros `hero` là où vit le `gibier` : les `activites` de l'Étape, une fois par
 *  Compétence offerte à Pratiquer une Compétence, la chasse au petit gibier puis à chaque gibier, chacun fermé par
 *  son accès réservé ou par la raison qui empêche `hero` de le tenter, ses `compagnons` compris à l'accès (`refusCandidatActivite`, `competencesAPratiquer`). PUR. EDOC 053 l.5, l.46, l.50 ; DSLF 121 l.13-15 */
export function postesOfferts(hero: Combatant, gibier: readonly string[], activites: readonly ActivityDef[], compagnons: readonly Combatant[], cat: Catalogue): { poste: StagePosting; label: PlayerText; refus: RaisonDuRefus | null }[] {
  return activites.flatMap((def): ReturnType<typeof postesOfferts> => {
    if (!testLibre(def)) {
      const refus = refusCandidatActivite(hero, def, cat, compagnons) ?? null;
      return [
        { poste: { activityId: def.id }, label: dataLabel(def.label), refus },
        ...(viseUnGibier(def) ? gibier : []).map((id) => ({
          poste: { activityId: def.id, gibier: id }, label: t('tp.postePrecise', { activite: def.label, precision: refLabel('trappings', { id }, undefined, cat) }), refus,
        })),
      ];
    }
    return competencesAPratiquer(hero, def, cat).map(({ ref, refus }) => ({
      poste: { activityId: def.id, freeSkill: ref },
      label: t('tp.postePrecise', { activite: def.label, precision: refLabel('skills', ref, undefined, cat) }), refus: refus ?? null,
    }));
  });
}

/** Les familles des rôles de marche : trouver à manger, exercer une Compétence, aider le groupe à avancer. */
export type FamilleDeRole = 'marche' | 'vivres' | 'exercice';
const familleDuRole = (def: ActivityDef): FamilleDeRole => (testLibre(def) ? 'exercice' : def.fourrage ? 'vivres' : 'marche');
/** Ce que rapporte l'Activité `def` selon son enjeu : sa réussite, sinon ce qu'il dit d'abord hors de son échec, sous son titre. */
export function effetDuRole(def: ActivityDef | undefined): string | null {
  const enjeu = def?.stake;
  if (!enjeu || typeof enjeu === 'string') return enjeu ?? null;
  const dit = enjeu.find((e) => e.genre === 'reussite') ?? enjeu.find((e) => e.genre !== 'echec');
  return dit ? (dit.genre === 'reussite' ? dit.effet : texteDesIssues([dit])) : null;
}

/** Un membre du groupe et le rôle de marche qu'il tiendra sur la route (`Combatant.travelRole`) : ceux qui s'offrent à
 *  lui, chacun à sa `famille` (`null` : le premier), l'`effet` qu'il en attend, la `competence` qu'il y pratique, le sien `tenu`, le premier sans rôle épinglé, le sien au mieux
 *  (`defaultTravelRole`), et celui qu'il prend à court de vivres (`stageAssignmentFromRoles`). MyEdO/game#7024 ; MyEdO/game#7616 */
export interface MarcheurEnVue { id: IdDeHeros; nom: string; roles: (GesteFermable & { id: string; libelle: string; famille: FamilleDeRole | null; effet: string | null; competence: string | null; tenu: boolean })[] }

/** Les routes de terre et de fleuve qui partent du lieu du groupe, à tout mode : celles que son trajet peut prendre, à travers
 *  champs quand il en contournerait les postes à pied (`DevisDeTrajet.contourne`). */
function routesAuDepart(s: Jeu & Partial<CatalogueDeLaPartie>): Extract<OuSurLaCarte, { route: string }>[] {
  const ou = ouSeTient(s);
  if (!ou || !('lieu' in ou)) return [];
  return (s.worldMap?.routes ?? []).filter((r) => !routeEnMer(r, catalogueDu(s)) && (r.a.id === ou.lieu || r.b.id === ou.lieu))
    .map((r) => ({ route: r.id, ...(devisDeTrajet(s, 'groupe', r, ou.lieu, 'pied').contourne && { horsPiste: true as const }) }));
}

/** Les Activités de voyage des routes `ou` que le groupe peut prendre (`activitesDeVoyage`), dans l'ordre du catalogue ;
 *  toutes sans route ; celles qui réparent son bateau, quand il est abîmé (`abimesDuBateau`). */
function activitesEnVue(s: Jeu, ou: readonly OuSurLaCarte[], cat: Catalogue): ActivityDef[] {
  const profils = ou.flatMap((o) => ('lieu' in o ? [] : [profilDuTrajet(s.worldMap, o.route, o.horsPiste, cat)]));
  const abimes = abimesDuBateau(s, s.compagnieDuGroupe);
  return profils.length ? activitesDeVoyage(profils, cat, undefined, abimes) : activitiesFor('voyage', cat).filter(({ repare }) => !repare || abimes.includes(repare));
}

/** Le rôle de marche de chaque membre vivant du groupe (`MarcheurEnVue`), sous la règle des Étapes de voyage ; aucun sans
 *  elle. PUR. EDOC 053 l.5 ; MyEdO/game#7024 */
export function marcheursEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): MarcheurEnVue[] {
  const cat = catalogueDu(s);
  if (!regle('voyage-etapes', cat)) return [];
  const ou = [...sitesAUneJournee(s), ...routesAuDepart(s)];
  const gibier = gibierAuxSites(s, ou);
  const ici = ouEnChemin(s);
  const activites = activitesEnVue(s, ici && !('lieu' in ici) ? [ici] : ou, cat);
  const marcheurs = s.party.filter((h) => !h.dead);
  const nourris = stageAssignmentFromRoles(marcheurs, activites, cat);
  const sansVivres = stageAssignmentFromRoles(marcheurs, activites, cat, aCourtDeVivres(marcheurs, Infinity, cat).length);
  return marcheurs.map((hero) => {
    const epingle = posteEpingle(hero, activites, cat, marcheurs);
    const tenu = epingle && posteAuGibier(epingle, gibier);
    const parDefaut = defaultTravelRole(hero, activites, cat);
    const auMieux = (epingle ? undefined : nourris[hero.id]) ?? (parDefaut === null ? undefined : { activityId: parDefaut });
    const aJeun = epingle ? undefined : sansVivres[hero.id];
    const activite = auMieux ? libelleDuPoste(auMieux, cat) : t('tp.roleSans');
    const libelleAuMieux = aJeun !== undefined && (!auMieux || cleDuPoste(aJeun) !== cleDuPoste(auMieux)) ? t('tp.roleAuMieuxAJeun', { activite, fourrage: libelleDuPoste(aJeun, cat) })
      : auMieux ? t('tp.roleAuMieux', { activite }) : activite;
    const pris = (aJeun ?? auMieux)?.activityId;
    const role = (poste: StagePosting | null) => ({ geste: { verbe: 'affecterAuRoleDeMarche', args: [hero.id, poste] } satisfies GesteDuNoyau, tenu: poste ? !!tenu && cleDuPoste(tenu) === cleDuPoste(poste) : !tenu });
    return {
      id: hero.id, nom: nomDe(hero),
      roles: [
        { id: 'au-mieux', libelle: libelleAuMieux, famille: null, effet: pris ? effetDuRole(activityById(pris, cat)) : null, competence: null, refus: null, ...role(null) },
        ...postesOfferts(hero, gibier, activites, marcheurs, cat).filter(({ poste, refus }) => (!poste.freeSkill && poste.gibier === undefined) || refus === null).map(({ poste, label, refus }) => ({
          id: cleDuPoste(poste), libelle: label, famille: familleDuRole(activityById(poste.activityId, cat)!), effet: effetDuRole(activityById(poste.activityId, cat)), competence: poste.freeSkill ? refLabel('skills', poste.freeSkill, undefined, cat) : null, refus, ...role(poste),
        })),
        ...postesJumeaux(hero, activites, marcheurs, cat).map((poste) => ({
          id: cleDuPoste(poste), libelle: libelleDuPoste(poste, cat), famille: familleDuRole(activityById(poste.activityId, cat)!), effet: t('tp.postesJumeaux.effet'), competence: null, refus: null, ...role(poste),
        })),
      ],
    };
  });
}

/** Les actions que `creerActionsDesPostesDeVoyage` joue. */
export interface ActionsDesPostesDeVoyage {
  /** EDOC 053 l.5. Épingle le RÔLE de marche PERSISTANT d'un héros (`travelRole`, poste d'Activité de voyage, et le `jumeau` mené de front, DSLF 116 l.13),
   *  ou le détache (`null` ⇒ rôle inféré). Réutilisé au départ de chaque trajet (0 ré-assignation/jour). */
  affecterAuRoleDeMarche: (heroId: IdDeHeros, role: { activityId: IdDActivite; freeSkill?: RefDesignee<IdDeCompetence>; gibier?: IdDObjetDuCatalogue; jumeau?: { activityId: IdDActivite; freeSkill?: RefDesignee<IdDeCompetence>; gibier?: IdDObjetDuCatalogue } } | null) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  affecterAuRoleDeMarche: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDesPostesDeVoyage>;

export function creerActionsDesPostesDeVoyage(get: Get, set: Set) {
  return {
    affecterAuRoleDeMarche: (heroId, role) => {
      const { catalogue: cat } = get();
      const hero = porteurParId(get(), heroId);
      const refus = role && !postingTenu(role, cat) ? { motif: 'posteNonTenu', poste: { id: role.activityId } } as const
        : hero && role && activitesDuPoste(role).map(({ activityId }) => refusCandidatActivite(hero, activityById(activityId, cat)!, cat, effectifDesVoyageurs(get(), voyageursDuHeros(get(), heroId)))).find((r) => r !== undefined);
      if (refus) { refuserGesteDuSiege(get, set, refus); return; }
      set((s) => ecrireActeur(s, heroId, (h) => ({ ...h, travelRole: role ?? undefined })));
    },
  } satisfies FabriqueDuNoyau;
}
