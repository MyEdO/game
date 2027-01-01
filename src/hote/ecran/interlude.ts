import {
  VERBE_DE_CHOIX,
  formatMoney,
  catalogueDu,
  entreeDe,
  rythmeDesActivites,
  fromBrass,
  libelleDuDepot,
  forcesAPreparer,
  lieuDeLActivite,
  banqueDInterlude,
  porteurParId,
  faitsDeLaPratique,
  renvoyable,
  humanizeRefus,
} from '../../noyau/index';
import type { Catalogue, LieuDInterlude, Jeu } from '../../noyau/index';
import { pluriel, t } from '../../i18n';
import type { Projection } from '../formesDeLaProjection';
import { apercuDuRenvoyable } from '../ficheDePnj';
import { trahison } from '../pagesDeLaFiche';
import { avecCout, CHOIX_EN_BOUTONS, jauge, ligne, puce, boutonDeGeste, boutonDuNoyau, formulaireDuNoyau, puceDeBourse, saisieDeValeurs } from '../elements';
import type { Bouton, Choix, Element, Entite, Formulaire, LieuDuGeste } from '../elements';
import { domaineSurPlace } from './carte';

/** Un choix de valeurs en boutons, en liste au-delà de `CHOIX_EN_BOUTONS`. */
export const typeDuChoix = (n: number): Choix['type'] => (n > CHOIX_EN_BOUTONS ? 'liste' : 'choix');

/** Ce que la clôture de l'interlude `itl` fera payer : les établissements qui y perdraient un niveau, les dettes et les quotas de ses membres. */
export const echeancesDeLInterlude = (itl: NonNullable<Projection['interlude']>) => [
  ...itl.entretiensManques.map((e, i) => ligne(`repit/entretien/${i}`, t('ecran.repit.entretien', e), 'alerte')),
  ...itl.dettes.map((d, i) => ligne(`repit/dette/${i}`, t(!d.payee ? 'ecran.repit.detteEntiere' : d.reste ? 'ecran.repit.detteDue' : 'ecran.repit.dettePayee', { nom: d.nom, payee: formatMoney(d.payee ?? fromBrass(0)), reste: formatMoney(d.reste ?? fromBrass(0)) }), d.reste ? 'alerte' : 'neutre')),
  ...itl.quotas.map((q, i) => ligne(`repit/quota/${i}`, t(q.paye ? 'ecran.repit.quotaPaye' : 'ecran.repit.quotaDu', { nom: q.nom, sorte: q.sorte, montant: formatMoney(q.montant) }), q.paye ? 'neutre' : 'alerte')),
];

/** L'interlude ouvert (`Projection.interlude`) : sa durée, son rythme au détail (`rythmeDesActivites`), l'événement
 *  régional, la perte de la clôture, les établissements qui y perdraient un niveau et les quotas de ses membres ; chaque héros en entité, ses Activités restantes en jauge sur celles qu'il a
 *  reçues, ses PX, sa bourse et l'Événement de sa période en puces, l'Activité qu'il compose en entité à son nom, son
 *  icône et son enjeu, puis chaque choix de cette Activité, chaque valeur dite avec son coût, la sienne pressée et
 *  chacune fermée avec sa raison, et le bouton qui la pratique ; ses Activités jouées par leur verbe, un bouton sans
 *  cible, un choix de ses cibles sinon, chacune dite avec son prix et fermée avec sa raison ; son dépôt, chaque genre
 *  nommé ; puis les dépôts en banque (`libelleDuDepot`), chacun le bouton de son retrait. */
export function herosDeLInterlude(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Element[] {
  const cat = catalogueDu(etat);
  const itl = p.interlude;
  if (!itl) return [];
  const rythme = rythmeDesActivites(cat);
  return [
    ligne('repit/semaines', t('ecran.repit.semaines', { semaines: itl.semaines, s: pluriel(itl.semaines) }), 'neutre', t('ecran.repit.rythme', {
      ...rythme, s: pluriel(rythme.parSemaine),
    })),
    ...(itl.regional ? [ligne('repit/regional', t('ecran.repit.regional', { evenement: itl.regional.nom }))] : []),
    ...(itl.gaspille ? [ligne('repit/cloture', t('ecran.repit.cloture', { montant: formatMoney(itl.gaspille) }), 'alerte')] : []),
    ...echeancesDeLInterlude(itl),
    ...(itl.achats ?? []).map((g) => boutonDuNoyau(`repit/achats/${g.id}`, g, cat)),
    ...itl.heros.map((h): Entite => ({
      type: 'entite', id: `repit/${h.id}`, ton: h.restantes ? 'neutre' : 'alerte', nom: h.nom,
      elements: [
        jauge('restantes', t('ecran.repit.restantes'), [h.restantes, h.recues]),
        puce('px', t('ecran.repit.px'), String(h.px)),
        puceDeBourse(h.bourse, t('ecran.repit.bourse')),
        ...(h.evenement ? [puce('evenement', t('ecran.repit.evenement'), h.evenement.nom)] : []),
        ...(h.composee ? [{
          type: 'entite', id: 'composee', ton: 'neutre', nom: h.composee.libelle,
          elements: [{ type: 'icone', id: 'icone', icone: h.composee.icone }, ...(h.composee.enjeu ? [ligne('enjeu', h.composee.enjeu)] : [])],
          ...lieuDUneActivite(etat, h.id, h.composee.id),
        } satisfies Entite] : []),
        ...(itl.achats === null ? gestesDActiviteDeLInterlude(etat, h) : []),
      ],
    })),
    ...domaineSurPlace(etat),
    ...(itl.achats === null && itl.depots.length ? [{ type: 'entite', id: 'repit/depots', ton: 'neutre', nom: t('ecran.repit.depots'), elements: itl.depots.map((d, i) => boutonDeGeste(String(i), libelleDuDepot(d), d.geste, humanizeRefus(d.refus, cat))), lieu: laBanque(cat) } satisfies Entite] : []),
  ];
}

/** Le lieu `l` de la ville tel que le kit le montre (`LieuDuGeste`). */
const lieuDuGeste = ({ accueil, ...l }: LieuDInterlude): LieuDuGeste => ({ ...l, ...(accueil ? { hote: { dit: accueil } } : {}) });

/** La banque (`banqueDInterlude`), sous le geste des dépôts. */
const laBanque = (cat: Catalogue): LieuDuGeste => ({ ...lieuDuGeste(banqueDInterlude(cat)), quoi: t('ecran.repit.banque') });

/** Le lieu où le héros `heroId` mène l'Activité `id` ; celui d'une Activité qui prépare la bataille (`forces`), hors les
 *  murs, sous les Puissances des deux armées. ADE II 28 l.9 */
function lieuDUneActivite(etat: Jeu & { readonly catalogue?: Catalogue }, heroId: string, id: string, forces: ReturnType<typeof forcesAPreparer> = null): { lieu?: LieuDuGeste } {
  const l = lieuDeLActivite(etat, heroId, id);
  if (!l) return {};
  return { lieu: { ...lieuDuGeste(l), ...(forces ? {
    quoi: t('ecran.repit.bataille'), quartier: t('ecran.repit.horsLesMurs'), attend: t('ecran.repit.auCamp'),
    sous: t('ecran.repit.forces', { allie: forces.allie.nom, puissance: forces.allie.puissance, ennemi: forces.ennemi.nom, adverse: forces.ennemi.puissance }),
  } : {}) } };
}

/** La catégorie du Compendium des valeurs d'un axe de l'interlude, dont chacune montre l'aperçu au survol. */
const CATEGORIE_DE_L_AXE: Readonly<Partial<Record<string, string>>> = { activite: 'activities', talent: 'talents', ouvrage: 'trappings', sort: 'spells', benediction: 'spells', dieu: 'gods' };

type HerosDInterlude = NonNullable<Projection['interlude']>['heros'][number];
type JeuDeLInterlude = Jeu & { readonly catalogue?: Catalogue };

/** L'aperçu de l'entrée `id` de la catégorie `categorie` du Compendium, sous le nom `nom`. */
const apercuDeLEntree = (cat: Catalogue, categorie: string | undefined, id: unknown, nom: string) => (categorie && typeof id === 'string' ? apercuDuRenvoyable(renvoyable(categorie, id, nom, cat), cat) : undefined);

/** Le dessin de l'Activité `id` et le lieu où le héros `heroId` la mène (`lieuDUneActivite`). */
const aSonLieu = (etat: JeuDeLInterlude, heroId: string, id: string, forces: ReturnType<typeof forcesAPreparer> = null) => ({ dessin: entreeDe('activities', id, catalogueDu(etat))?.icon, ...lieuDUneActivite(etat, heroId, id, forces) });

/** Les choix de l'Activité que compose le héros `h` de l'interlude, chaque valeur sous l'aperçu de l'entrée du catalogue qu'elle prend
 *  (`CATEGORIE_DE_L_AXE`). */
export function compositionDeLInterlude(etat: JeuDeLInterlude, h: HerosDInterlude): (Choix | Formulaire)[] {
  const cat = catalogueDu(etat);
  const heros = porteurParId(etat, h.id);
  return h.composition.map((c): Choix | Formulaire => c.quantite || c.texte ? formulaireDuNoyau(
    `${c.axe}/${h.id}`, t('verbe.valider'), { geste: { verbe: VERBE_DE_CHOIX, args: ['interlude', c.axe] }, refus: null }, [
      { id: 'valeur', ton: 'neutre', nom: 'valeur', optionnel: false, libelle: c.libelle, ...(c.quantite ? { type: 'saisieNombre', ...c.quantite } : { type: 'saisieTexte', valeur: c.texte?.valeur ?? '' }) },
      { type: 'fixe', id: 'pid', nom: 'pid', optionnel: false, valeur: h.id },
    ], cat,
  ) : ({
    type: typeDuChoix(c.valeurs.length), id: c.axe, ton: 'neutre', libelle: c.libelle, focus: false, refus: null,
    valeurs: c.valeurs.map((v, i) => ({
      ...boutonDeGeste(`${c.axe}/${i}`, avecCout(v.libelle, v.cout), v.geste, humanizeRefus(v.refus, cat), v.choisie), apercu: apercuDeLEntree(cat, CATEGORIE_DE_L_AXE[c.axe], v.geste.args[2], v.libelle),
      ...(c.axe === 'activite' && typeof v.geste.args[2] === 'string' ? { detail: trahison(etat, heros, [{ trigger: 'onActivite', activite: v.geste.args[2] }]) } : {}),
      ...(c.axe === 'activite' ? aSonLieu(etat, h.id, String(v.geste.args[2])) : {}),
    })),
  }));
}

/** Le formulaire de dépôt du héros `h` à la banque, chaque genre nommé ; aucun quand il n'y dépose pas. LDB 23 l.162-174 */
export function depotDeLInterlude(etat: JeuDeLInterlude, h: HerosDInterlude): Formulaire[] {
  const cat = catalogueDu(etat);
  return h.depot ? [{ ...formulaireDuNoyau(`depot/${h.id}`, t('ecran.repit.depot'), h.depot, h.depot.refus ? [] : [
    saisieDeValeurs('genre', t('ecran.repit.genre'), h.depot.genres.map((g) => ({ ...g, libelle: t(`interlude.genre.${g.valeur}`), refus: humanizeRefus(g.refus, cat) }))),
    { type: 'saisieNombre', id: 'montant', ton: 'neutre', nom: 'montant', optionnel: false, libelle: t('ecran.repit.montant'), valeur: h.depot.pas, min: h.depot.pas, max: h.depot.max, pas: h.depot.pas },
  ], cat), lieu: laBanque(cat) }] : [];
}

/** Les choix (`compositionDeLInterlude`), les Activités jouées par leur verbe et le dépôt (`depotDeLInterlude`) d'un héros de l'interlude,
 *  chaque geste au lieu de la ville où il se joue. */
function gestesDActiviteDeLInterlude(etat: JeuDeLInterlude, h: HerosDInterlude): Element[] {
  const cat = catalogueDu(etat);
  const heros = porteurParId(etat, h.id);
  const composition = etat.interlude?.perHero[h.id]?.composition;
  return [
    ...compositionDeLInterlude(etat, h),
    ...(h.pratiquer ? [{ ...boutonDuNoyau('pratiquer', { ...h.pratiquer, libelle: avecCout(h.pratiquer.libelle, h.pratiquer.cout) }, cat), detail: heros && composition ? trahison(etat, heros, faitsDeLaPratique(heros, composition, cat)) : null }] : []),
    ...h.activites.map((a): Bouton | Choix => {
      const fiche = { apercu: apercuDeLEntree(cat, 'activities', a.activite, a.libelle) };
      return a.cible
        ? { type: typeDuChoix(a.gestes.length), id: a.id, ton: 'neutre', libelle: a.libelle, focus: false, refus: humanizeRefus(a.refus, cat), valeurs: a.gestes.map((g, i) => ({ ...boutonDeGeste(`${a.id}/${i}`, avecCout(g.libelle, g.cout), g.geste, humanizeRefus(g.refus, cat)), ...fiche })), ...(a.activite ? lieuDUneActivite(etat, h.id, a.activite) : {}) }
        : { ...boutonDuNoyau(a.id, a.gestes[0], cat), ...fiche, ...aSonLieu(etat, h.id, a.id, forcesAPreparer(etat)) };
    }),
    ...depotDeLInterlude(etat, h),
  ];
}
