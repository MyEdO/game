/** LES PORTEURS DES CANDIDATS : qui porte chaque candidat d'une action, et les arguments de son geste (`ACTION_PORTEURS`). */
import type { IconId } from '../data/schemas/icons';
import type { SelecteurDAction } from '../data/schemas/defs/combat/actions';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { UsageVise } from '../engine/consumables';
import type { DispellableSpell } from '../engine/dispel';
import type { GesteOffertPorte } from '../engine/gesteOffert';
import { itemLabel } from '../engine/items/don';
import type { ParcheminPorte } from '../engine/lecture';
import { nomDe } from '../engine/nom';
import { SANS_TEST } from '../engine/sortsDuPnj';
import type { Combatant, ItemInstance, ShipPoste, Weapon, WeaponLoadout } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { SecoursALaCoque } from './combat/secoursALaCoque';
import { offreDeDefense } from './combat/choixDeDefense';
import type { runesDormantesDe } from './defautsDeRune';
import type { IdDeCompetence, IdDeCondition } from './designations';
import { nomDuCritique } from './reparationEnRoute';
import type { StationAPrendre } from './stationABord';
import { libelleDeLUsage } from './verdictDeConsommation';
import type { ContexteDOffre } from './gestesOfferts';
import type { AttackOption } from './effetsDeManoeuvre';

/** Une manœuvre sur soi à offrir, ou celle qui mène un engin sur le tracé `trace` (`tracesAOffrir`). */
export type ManoeuvreSurSoi = EntreeDuDataset<'maneuvers'> & { trace?: string };
/** Un geste offert à l'actif, sur la cible qu'il désigne. */
export interface GesteAuChoix { offert: GesteOffertPorte; cible: Combatant | undefined }

/** Un consommable offert, et son usage quand il en a plusieurs (`usagesAuChoix`). MSRC 09 l.7-23 ; ZI 47 l.27-30 */
export interface UsageOffert { objet: ItemInstance; usage?: UsageVise }

/** L'IDENTITÉ DÉCLARÉE d'un candidat : QUI le PORTE (`porteurId` — une entité du champ pour une
 *  pastille, l'objet paramètre d'une alvéole pour un geste secondaire), les PARAMÈTRES que son
 *  verbe attend, et le nom du candidat quand un même porteur en offre plusieurs (deux pièces
 *  d'une coque, deux objets d'un tas). */
export interface ActionPorteur {
  porteurId: string;
  args: ContexteDOffre;
  /** Nom du CANDIDAT (pas de l'action), quand ce n'est pas une entité du champ : ce qui le distingue des autres
   *  candidats de la même entrée. */
  label?: string;
  /** Son dessin, quand ce n'est pas celui de l'action. */
  icon?: IconId;
}

/** Un PORTEUR déclaré : la fonction qui traduit un candidat en identité + arguments, et les CLÉS de case que ces
 *  arguments portent (`cles`), que le registre lit sans candidat (verrou de chargement `verifierLesClesDesignables`). */
type PorteurDeclare = ((candidat: unknown, cat: Catalogue) => ActionPorteur | null) & { readonly cles: readonly (keyof ContexteDOffre)[] };

/** Déclare un porteur sur ses clés `cles` : ses arguments n'en portent pas d'autre (vérifié à la compilation). */
function declarerPorteur<K extends keyof ContexteDOffre>(
  cles: readonly K[], porter: (candidat: unknown, cat: Catalogue) => (Omit<ActionPorteur, 'args'> & { args: Pick<ContexteDOffre, K> }) | null,
): PorteurDeclare {
  return Object.assign((c: unknown, cat: Catalogue) => porter(c, cat), { cles });
}

const porteurDArme = declarerPorteur(['weaponUid'], (c) => {
  const w = c as { uid: string; label?: string };
  return { porteurId: w.uid, args: { weaponUid: w.uid }, label: w.label };
});

/** Une attaque de trait ou de zone, par son id. */
const porteurDAttaque = declarerPorteur(['attackId'], (c) => {
  const { id, label } = c as AttackOption;
  return { porteurId: id, args: { attackId: id }, label };
});

/** Le porteur d'un Sort du héros : son id. */
const porteurDeSort = declarerPorteur(['spellId'], (c) => {
  const { id, label } = c as { id: string; label: string };
  return { porteurId: id, args: { spellId: id }, label };
});

/** Le porteur d'une manœuvre sur soi : elle-même, désignée par son id et son tracé. */
const porteurDeManoeuvreSurSoi = declarerPorteur(['maneuverId', 'trace'], (c) => {
  const { id, label, trace } = c as ManoeuvreSurSoi;
  return { porteurId: trace === undefined ? id : `${id}/${trace}`, args: { maneuverId: id, ...(trace === undefined ? {} : { trace }) }, label };
});

/** Le porteur d'une pièce à servir : sa coque, la pièce désignée par son uid. */
const porteurDePiece = declarerPorteur(['posteUid'], (c) => {
  const sp = c as { hull: Combatant; poste: ShipPoste };
  return { porteurId: sp.hull.id, args: { posteUid: sp.poste.item.uid }, label: sp.poste.item.label };
});

/** Le porteur d'un geste offert (`jouerLeGesteOffert`) : la source de l'effet, et la cible au choix. */
const porteurDeGesteOffert = declarerPorteur(['gesteOffertId', 'targetId'], (c) => {
  const { offert: { id, effet, icon }, cible } = c as GesteAuChoix, dessin = icon ? { icon } : {};
  return cible
    ? { ...dessin, porteurId: `${id}@${cible.id}`, args: { gesteOffertId: id, targetId: cible.id }, label: t('offre.gesteSurCible', { geste: effet.label, cible: nomDe(cible) }) }
    : { ...dessin, porteurId: id, args: { gesteOffertId: id }, label: effet.label };
});

/** Un combattant du champ, par son id. */
const porteurDeCombattant = declarerPorteur(['targetId'], (c) => {
  const { id } = c as Combatant;
  return { porteurId: id, args: { targetId: id } };
});

/** Une Compétence de l'actif, par son id. */
const porteurDeCompetence = declarerPorteur(['skillId'], (c, cat) => {
  const { skillId } = c as { skillId: IdDeCompetence };
  return { porteurId: skillId, args: { skillId }, label: entreeDe('skills', skillId, cat)?.label };
});

/** Les PORTEURS, par id de SÉLECTEUR (`candidates`) : une enveloppe NOMMÉE par sélecteur, qui traduit
 *  SON candidat en identité + arguments de son geste. Même patron qu'`ENTREES_PAR_RUN` (une entrée = une
 *  forme, jamais un aiguillage par type de candidat écrit dans une surface). Aucune
 *  DEVINETTE d'identité (`o?.id ?? o?.uid`) : le registre la DÉCLARE, les deux surfaces qui offrent
 *  des candidats (pastilles du champ, gestes secondaires de la console) la LISENT. Toute action dont
 *  la surface offre par candidat doit avoir la sienne — garde `action-atteignabilite`. */
export const ACTION_PORTEURS: Partial<Record<SelecteurDAction, PorteurDeclare>> = {
  'montures-adjacentes': porteurDeCombattant,
  'stations-a-prendre': declarerPorteur(['shipId', 'stationId'], (c) => {
    const { vehicule, station } = c as StationAPrendre;
    return { porteurId: vehicule.id, args: { shipId: vehicule.id, stationId: station.id }, label: station.label };
  }),
  'pieces-servables': porteurDePiece,
  'pieces-a-bord': porteurDePiece,
  'piece-poussable': declarerPorteur([], (c) => {
    const sp = c as { hull: Combatant; poste: ShipPoste };
    return { porteurId: sp.hull.id, args: {}, label: sp.poste.item.label };
  }),
  'objets-au-sol': declarerPorteur(['entityId', 'pickKey'], (c) => {
    const o = c as { entityId: string; key: string; label: string };
    return { porteurId: o.entityId, args: { entityId: o.entityId, pickKey: o.key }, label: o.label };
  }),
  /** Un SORT du héros, nommé avec le Domaine où il le retient (`nomDuSort`) : c'est son id que porte
   *  l'alvéole du sort, et lui que le geste secondaire de Focalisation paramètre. */
  'sorts-du-heros': porteurDeSort,
  'sorts-en-action-gratuite': porteurDeSort,
  /** Un Sort que le porteur lance sans Test (`incanterLeSort`). EDOC 084 l.36 */
  'sorts-sans-test': declarerPorteur(['spellId', 'itemUid'], (c) => { const { id, label } = c as { id: string; label: string }; return { porteurId: id, args: { spellId: id, itemUid: SANS_TEST }, label }; }),
  /** Un parchemin du porteur et un Sort qu'il porte (`incanterLeSort`). ADE II 21 l.418 ; LRCC 21 l.334 */
  parchemins: declarerPorteur(['spellId', 'itemUid'], (c, cat) => {
    const { item, sort, recueil } = c as ParcheminPorte;
    const label = itemLabel(item, cat);
    return { porteurId: recueil ? `${item.uid}/${sort}` : item.uid, args: { spellId: sort, itemUid: item.uid }, label: recueil ? t('objet.sortDeLObjet', { objet: label, sort: refLabel('spells', { id: sort }, undefined, cat) }) : label };
  }),
  /** Une rune et l'objet posé où elle se frappe (`incanterLeSort`). DPG 34 l.441-443 */
  'runes-a-frapper': declarerPorteur(['spellId', 'itemUid'], (c, cat) => {
    const { item, sort } = c as ParcheminPorte;
    return { porteurId: `${item.uid}/${sort}`, args: { spellId: sort, itemUid: item.uid }, label: garanti(entreeDe('spells', sort, cat), sort, 'rune').label };
  }),
  /** Une ARME à distance : son `uid` porte le candidat (l'alvéole de recharge en est paramétrée). */
  'armes-a-distance': porteurDArme,
  'armes-a-recharge': porteurDArme,
  'armes-qui-entravent': porteurDArme,
  /** Une rune endormie et l'objet qui la porte (`reveillerLaRune`). DPG 33 l.60 */
  'runes-a-reveiller': declarerPorteur(['itemUid', 'qualityId'], (c, cat) => {
    const { item, rune } = c as ReturnType<typeof runesDormantesDe>[number];
    return { porteurId: `${item.uid}/${rune}`, args: { itemUid: item.uid, qualityId: rune }, label: garanti(entreeDe('qualities', rune, cat), rune, 'rune').label };
  }),
  /** Une ATTAQUE de trait : son id porte le candidat, et c'est lui que `armerLAttaque` arme. */
  'attaques-de-trait': porteurDAttaque,
  /** Une MUNITION d'une arme à distance : la paire que `approvisionnerLArme` reçoit. */
  'munitions-compatibles': declarerPorteur(['ammoUid', 'weaponUid'], (c) => {
    const { arme, munition } = c as { arme: Weapon; munition: ItemInstance };
    return { porteurId: munition.uid, args: { ammoUid: munition.uid, weaponUid: arme.uid }, label: munition.label };
  }),
  /** Un allié à asperger (`aspergerDEau`) : une entité du champ. */
  'cibles-aspersion': porteurDeCombattant,
  /** Un allié qui se noie (`secourirUnNoye`). CRB 032 l.49 */
  'cibles-noyees': porteurDeCombattant,
  /** Un Inconscient à tuer (`achever`). */
  'inconscients-a-achever': porteurDeCombattant,
  /** Un allié à qui transmettre le Momentum (`transmettreLeMomentum`), ou à encourager (`encourager`). CRB 037 l.27-29 */
  'allies-a-portee-de-voix': porteurDeCombattant,
  'allies-a-encourager': porteurDeCombattant,
  /** Un allié adjacent sans bouclier à qui prêter les PA du sien (`transmettreLaProtection`). CRB 021 l.592 */
  'allies-sans-bouclier-adjacents': porteurDeCombattant,
  /** L'adversaire que la monture attaque (`dirigerLaMonture`). AA 67 l.33-38 */
  'cibles-de-la-monture': porteurDeCombattant,
  /** Une méthode d'Avantage : sa Compétence (`gagnerLAvantage`). */
  'competences-avantage': porteurDeCompetence,
  'competences-de-defense': declarerPorteur(['competenceDeDefense'], offreDeDefense),
  /** Une manœuvre sur soi (`manoeuvrerSurSoi`). */
  'manoeuvres-sur-soi': porteurDeManoeuvreSurSoi,
  'manoeuvres-sur-soi-gratuites': porteurDeManoeuvreSurSoi,
  /** Un Sort à dissiper, par son lanceur (`dissiperLeSort`). */
  'sorts-a-dissiper': declarerPorteur(['spellId', 'casterId'], (c) => {
    const d = c as DispellableSpell;
    return { porteurId: `${d.spellId}@${d.casterId}`, args: { spellId: d.spellId, casterId: d.casterId }, label: d.label };
  }),
  /** Un consommable du porteur, dans l'un de ses usages s'il en a plusieurs (`utiliserLObjet`). */
  consommables: declarerPorteur(['itemUid', 'usage'], (c, cat) => {
    const { objet, usage } = c as UsageOffert;
    return {
      porteurId: objet.uid, args: { itemUid: objet.uid, ...(usage ? { usage } : {}) },
      label: usage ? t('offre.usage', { objet: objet.label, usage: libelleDeLUsage(usage, cat) }) : objet.label,
    };
  }),
  /** Un objet du porteur à poser au sol (`poserLObjet`). */
  'objets-portes': declarerPorteur(['itemUid'], (c, cat) => {
    const objet = c as ItemInstance;
    return { porteurId: objet.uid, args: { itemUid: objet.uid }, label: itemLabel(objet, cat) };
  }),
  /** Un set d'armes du porteur (`prendreLaPanoplie`). */
  'sets-d-armes': declarerPorteur(['loadoutId'], (c) => {
    const { set, label } = c as { set: WeaponLoadout; label: string };
    return { porteurId: set.id, args: { loadoutId: set.id }, label };
  }),
  /** Un État porté (`depenserLaDetermination(…, 'retirerUnEtat', id)`) : la pastille de l'État. */
  'etats-retirables': declarerPorteur(['conditionId'], (c, cat) => {
    const etat = c as { id: IdDeCondition };
    return { porteurId: etat.id, args: { conditionId: etat.id }, label: entreeDe('etats', etat.id, cat)?.label };
  }),
  'gestes-offerts': porteurDeGesteOffert,
  'gestes-offerts-de-mouvement': porteurDeGesteOffert,
  'gestes-offerts-gratuits': porteurDeGesteOffert,
  /** Le secours d'un marin à un État ou à un Critique de son véhicule (`seRemettre`), et les Rounds qu'il y a déjà consacrés. */
  'etats-de-la-coque': declarerPorteur(['crewId', 'afflictionId', 'shipId'], (c, cat) => {
    const { marin, coque, affliction } = c as SecoursALaCoque;
    const def = entreeDe('etats', affliction, cat);
    const rounds = def?.recover?.rounds;
    return {
      porteurId: `${affliction}@${marin.id}`, args: { crewId: marin.id, afflictionId: affliction, shipId: coque.id },
      label: t('offre.secours', { etat: def?.label ?? nomDuCritique(affliction, cat), marin: nomDe(marin), effort: rounds ? t('offre.secours.rounds', { faits: marin.tache?.etat === affliction ? marin.tache.rounds : 0, rounds }) : '' }),
    };
  }),
  /** Une attaque de ZONE : `lancerLAttaqueDeZone` la résout par son `id`. */
  'attaques-de-zone': porteurDAttaque,
};
