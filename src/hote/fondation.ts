/**
 * LA COMPAGNIE QUI SE FONDE (MyEdO/game#5215) : ce que montrent les écrans où un joueur choisit sa faction, engage son chef,
 * puis lève sa bande. Le noyau juge chaque refus.
 */
import {
  bourseDeLaCompagnie,
  candidatsOfferts,
  catalogueDu,
  compagnieParId,
  entreeDe,
  formatMoney,
  gagesDuGroupe,
  intentionDeRenvoi,
  membresDeLaCompagnieDuGroupe,
  placeDuHeros,
  refusDeRenvoyer,
  semaineDeGages,
  toDate,
  type Catalogue,
  type Combatant,
  type Jeu as Partie, humanizeRefus,
} from '../noyau/index';
import { careerLabelFor } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { blasonDeLaFaction, bouton, entite, ligne, portraitDe, puce, type Bouton, type Entite, type Ligne, type Puce } from './elements';
import { boutonDeFiche } from './fiche';
import { apercuDuCandidat } from './groupe';

/** Les zones de la compagnie qui se fonde. */
export interface ZonesDeLaFondation {
  /** le monde de la partie et son année, puis ce que l'écran demande. */
  'fondation.monde': Ligne[];
  /** la compagnie du groupe : le nom de sa faction, ce que l'étape demande (`etape` : qui la mène, qui la rejoint) et son
   *  écu (`Entite.blason`) ; vide sans faction. */
  'fondation.titre': Entite[];
  /** sa bourse, sa richesse de départ avant son premier membre ; dès qu'elle a son chef, les gages de sa semaine et ses membres sur son effectif. */
  'fondation.comptes': Puce[];
  /** chaque chef à lui donner tant qu'elle n'en a aucun : son métier, son portrait et le geste qui l'engage ; puis, sans
   *  portrait, celui que le joueur crée. */
  'fondation.chefs': Entite[];
  /** ses membres, son chef en tête : ce que chacun y est, son portrait, le geste qui ouvre sa fiche et celui qui le renvoie. */
  'fondation.membres': Entite[];
  /** les recrues offertes à son chef, une entité par métier et par race : combien il en reste, ses gages de la semaine, le
   *  portrait de la première et le geste qui l'engage. */
  'fondation.recrues': Entite[];
}

type EtatDeLaFondation = Parameters<typeof candidatsOfferts>[0] & Parameters<typeof refusDeRenvoyer>[0] & Parameters<typeof placeDuHeros>[0]
  & Pick<Partie, 'worldMap' | 'gameTime' | 'compagnies' | 'compagnieDuGroupe' | 'richesseDeDepartDeCompagnie'> & { readonly catalogue?: Catalogue };

/** Le métier de `h` au catalogue `cat` : sa carrière, ou son nom de créature ; sa race à la suite quand ce n'est pas celle
 *  qui domine dans la faction (`dominante`). */
function metier(h: Combatant, dominante: string | undefined, cat: Catalogue): string {
  if (!h.career) return h.label;
  const race = entreeDe('species', h.species, cat)?.refChar;
  const autre = race && race !== dominante ? entreeDe('races', race, cat)?.individu : undefined;
  return [careerLabelFor(h, cat), autre?.toLowerCase()].filter(Boolean).join(' ');
}

const parSemaine = (h: Combatant, cat: Catalogue): string => t('ecran.fondation.parSemaine', { gages: formatMoney(semaineDeGages(h, cat)) });

/** Les recrues offertes au groupe de `etat`, celles d'un même métier ensemble, dans l'ordre de l'offre : son `nom`, celle qui
 *  s'engage d'abord (`offre`), ses gages de la semaine, et combien l'attendent (`offertes`). */
export function recruesParMetier(etat: Parameters<typeof candidatsOfferts>[0] & Parameters<typeof placeDuHeros>[0], dominante: string | undefined, cat: Catalogue) {
  const parMetier = new Map<string, { h: Combatant; offre: ReturnType<typeof candidatsOfferts>[number] }[]>();
  for (const offre of candidatsOfferts(etat)) {
    const { heros: h } = garanti(placeDuHeros(etat, offre.id), offre.id, 'place de la recrue');
    const cle = metier(h, dominante, cat);
    parMetier.set(cle, [...(parMetier.get(cle) ?? []), { h, offre }]);
  }
  return [...parMetier].map(([nom, offertes]) => {
    const { h, offre } = offertes.find((o) => o.offre.refus === null) ?? offertes[0];
    return { nom, offre, gages: parSemaine(h, cat), offertes };
  });
}

const recrues = (etat: EtatDeLaFondation, dominante: string | undefined, cat: Catalogue): Entite[] => recruesParMetier(etat, dominante, cat).map(({ nom, offre, gages, offertes }) => entite(`recrue/${offertes[0].offre.id}`, nom, [
  ligne('reste', t('ecran.fondation.aRecruter', { n: offertes.length })),
  ligne('gages', gages),
  portraitDe(offre.id),
  { ...bouton(`engager/${offre.id}`, t('ecran.groupe.engager'), offre.engagement, false, humanizeRefus(offre.refus, cat)), apercu: apercuDuCandidat(offre, etat, cat) },
]));

/** Les zones de la compagnie qui se fonde dans la partie `etat`, sans autre chef à lui donner que celui que le joueur crée. */
export function zonesDeLaFondation(etat: EtatDeLaFondation): ZonesDeLaFondation {
  const cat = catalogueDu(etat);
  const idDeFaction = compagnieParId(etat, etat.compagnieDuGroupe)?.faction;
  const faction = idDeFaction && entreeDe('factions', idDeFaction, cat);
  const dominante = faction?.especes?.[0];
  const membres = membresDeLaCompagnieDuGroupe(etat).filter((h) => !h.dead);
  const chef = membres.find((h) => h.patron === undefined);
  const creer: Bouton = { ...bouton('creation', t('ecran.fondation.creerUnChef'), { creation: { geste: 'ouvrir', args: [] } }), focus: true };
  return {
    'fondation.monde': [...(etat.worldMap ? [ligne('monde', t('ecran.fondation.monde', { monde: etat.worldMap.label, annee: toDate(etat.gameTime, cat).year }))] : []), ligne('demande', t('ecran.groupe.factions.titre'))],
    'fondation.titre': faction ? [{ ...entite('compagnie', faction.label, [ligne('etape', t(chef ? 'ecran.fondation.quiLaRejoint' : 'ecran.fondation.quiLaMene'))]), blason: blasonDeLaFaction(faction, cat) }] : [],
    'fondation.comptes': [
      puce('bourse', t('ecran.bourse'), formatMoney(chef || !etat.richesseDeDepartDeCompagnie ? bourseDeLaCompagnie(etat, etat.compagnieDuGroupe) : etat.richesseDeDepartDeCompagnie)),
      ...(chef ? [
        puce('gages', t('ecran.fondation.gages'), formatMoney(gagesDuGroupe(etat))),
        puce('membres', t('ecran.fondation.membres'), t('ecran.jauge', { courant: membres.length, max: faction?.effectifMax ?? membres.length })),
      ] : []),
    ],
    'fondation.chefs': chef ? [] : [entite('chef/creer', t('ecran.fondation.votreChef'), [ligne('metier', t('ecran.fondation.votreChef.detail')), creer])],
    'fondation.membres': [...(chef ? [chef] : []), ...membres.filter((h) => h !== chef)].map((h) => entite(`membre/${h.id}`, h.label, [
      ligne('metier', h === chef ? t('ecran.fondation.chef') : [metier(h, dominante, cat), ...(h.gages ? [parSemaine(h, cat)] : [])].join(t('ecran.separateur'))),
      portraitDe(h.id),
      boutonDeFiche(`fiche/${h.id}`, t('ecran.fiche.ouvrir'), { porteur: h.id }, false),
      bouton(`renvoyer/${h.id}`, t('ecran.groupe.renvoyer'), intentionDeRenvoi(h.id), false, humanizeRefus(refusDeRenvoyer(etat, h.id), cat)),
    ])),
    'fondation.recrues': chef ? recrues(etat, dominante, cat) : [],
  };
}

/** Le chef prêt `h` en entité, sous le geste `prendre` qui l'engage. */
export const chefPretALaTete = (h: Combatant, prendre: Bouton, cat: Catalogue): Entite =>
  entite(h.id, h.label, [ligne('metier', h.career ? careerLabelFor(h, cat) : ''), portraitDe(h.id), prendre]);
