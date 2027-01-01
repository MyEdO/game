import {
  carnetEnVue,
  texteDuGain,
  formatJourImperial,
  MINUTES_PER_DAY,
  formatMoney,
  catalogueDu,
  fromBrass,
  montantAffiche,
  humanizeOp,
  humanizeRefus,
} from '../../noyau/index';
import type { IntrigueEnVue, GainDAmbition, Catalogue, Jeu } from '../../noyau/index';
import { deElide, pluriel, t } from '../../i18n';
import { ligne, puce, boutonDeGeste } from '../elements';
import type { Element, Entite } from '../elements';
import type { ZonesDeLEcran } from './zones';

/** L'intrigue `i` d'un objectif au carnet : sa cible, où elle en est, ses leviers et ses modificateurs, la réponse attendue,
 *  et ses actes, chacun avec la raison qui le ferme. MyEdO/game#7489 */
function intrigueEnElement(i: IntrigueEnVue, cat: Catalogue): Entite {
  return {
    type: 'entite', id: 'intrigue', nom: t('carnet.intrigue'), ton: 'neutre',
    elements: [
      puce('cible', t('carnet.intrigue.cible'), i.cible),
      puce('complexite', t('carnet.intrigue.complexite'), i.complexite),
      ...(i.adhesion ? [puce('adhesion', t('carnet.intrigue.adhesion'), i.adhesion)] : []),
      ...(i.rivaux ? [puce('rivaux', t('carnet.intrigue.rivaux'), String(i.rivaux))] : []),
      ...(i.reponse ? [puce('reponse', t('carnet.intrigue.reponse'), i.reponse.date)] : []),
      ...(i.reponse?.devinee ? [ligne('devinee', i.reponse.devinee)] : []),
      ...i.leviers.map((l, n): Entite => ({
        type: 'entite', id: `levier/${n}`, nom: l.nom, ton: 'neutre',
        elements: [
          puce('tactique', t('carnet.intrigue.tactique'), l.tactique),
          ...(l.dr === undefined ? [] : [puce('dr', t('carnet.intrigue.modificateur'), montantAffiche({ dr: l.dr }))]),
          ...(l.contrecoup === undefined ? [] : [puce('contrecoup', t('carnet.intrigue.contrecoup'), t('carnet.intrigue.pct', { pct: l.contrecoup }))]),
          ...(l.sourd ? [ligne('sourd', t('carnet.intrigue.sourd'))] : []),
        ],
      })),
      ...i.modificateurs.map((m, n) => puce(`modificateur/${n}`, [m.nom, m.tactique, m.heros].filter((x) => x !== undefined).join(' · '), montantAffiche(m))),
      ...i.actes.map((a): Entite => ({
        type: 'entite', id: `acte/${a.acte.id}`, nom: a.acte.nom, ton: 'neutre', elements: a.refus ? [ligne('refus', humanizeRefus(a.refus, cat))] : [],
      })),
    ],
  };
}

/** Le ton de la puce `etat` d'un objectif au carnet. MyEdO/game#7827 */
const TON_DE_L_ETAT = { 'en-cours': 'neutre', rempli: 'reussite', echoue: 'echec' } as const;

/** La dernière lecture d'abord, les indices épinglés en tête. Chaque document révélé se relit une seule fois
 * dans le volet des pièces, même quand il croise plusieurs pistes. Après les affaires, chaque objectif (`objectif/<id>`
 * ou, d'un héros, `objectif/<id>/<porteur>`, nommé par son titre : son récit, son porteur, s'il est secret, son poseur, son montant, son échéance au jour impérial et les jours qui restent avant
 * elle, son état, puis le lieu que vise sa condition de solde) et chaque Ambition (`ambition/<id>/<porteur>`, son porteur, ce
 * qu'elle rapporte, la sorte sous laquelle elle est prise, ses étapes `etape/<id>`, franchies dites, ou le geste `declarer`) du groupe ; puis le choix d'une Ambition à chaque
 * emplacement libre (`choix/<héros>/<place>`, `choix/<place>` pour le groupe, ce que toutes les offertes rapportent, ou chacune le sien s'il diffère, ce qu'une de plus coûte, chaque offerte avec son récit, ses étapes et le geste
 * `choisir`, et `choisir/<sorte>` pour chaque autre sorte), celui d'un emplacement tenu dans l'Ambition qu'il tient, ou la raison qui la garde (`refus`) ; puis chaque
 * jauge de campagne (`jauge/<id>`) : son palier (`palier`) et ce qu'il change (`effet/<n>`) ; puis chaque rumeur entendue
 * (`rumeur/<id>`) : ce qu'elle dit, où et quel jour ; le carnet a
 * un titre dès qu'il a l'un ou l'autre. MyEdO/game#4411 ; MyEdO/game#7024 ; MyEdO/game#7315 ;
 * MyEdO/game#7128 */
export function zonesDuCarnet(etat: Jeu & { readonly catalogue?: Catalogue }): Pick<ZonesDeLEcran, 'carnet.titre' | 'carnet.affaires' | 'carnet.documents'> {
  const { affaires, objectifs, choix, rumeurs, jauges } = carnetEnVue(etat);
  const cat = catalogueDu(etat);
  const gains = (id: string, libelle: string, tous: readonly GainDAmbition[]) => (tous.length ? [puce(id, libelle, tous.map(texteDuGain).join(' · '))] : []);
  const nomDuChoix = ({ heros, place, seule }: (typeof choix)[number]): string => {
    const deNom = heros && deElide(heros.nom.split(' ')[0]);
    if (seule) return deNom === undefined ? t('carnet.choix.groupe') : t('carnet.choix.heros', { deNom });
    return deNom === undefined ? place.nom : t('carnet.choix.heros.place', { place: place.nom, deNom });
  };
  /** Deux héros tiennent la même Ambition, chacun sous son id. */
  const idDAmbition = (id: string, porteur: string | undefined) => ['ambition', id, ...(porteur ? [porteur] : [])].join('/');
  const choixEnElement = (c: (typeof choix)[number]): Entite => {
    const rapports = c.offertes.map(({ recompenses }) => [...gains('progres', t('carnet.progres'), recompenses.progres), ...gains('accomplissement', t('carnet.accomplissement'), recompenses.accomplissement)]);
    const commun = rapports.every((r) => JSON.stringify(r) === JSON.stringify(rapports[0]));
    return {
      type: 'entite', id: ['choix', ...(c.heros ? [c.heros.id] : []), c.place.id].join('/'), ton: 'neutre',
      nom: nomDuChoix(c),
      elements: [
        ...(commun ? rapports[0] : []),
        ...(c.prochaine ? [puce('cout', t('carnet.cout'), t('carnet.cout.chance', { n: c.prochaine, s: pluriel(c.prochaine) }))] : []),
        ...c.offertes.map((o, k): Entite => ({
          type: 'entite', id: idDAmbition(o.ambition.id, c.heros?.id), nom: o.ambition.nom, ton: 'neutre',
          elements: [
            ...(commun ? [] : rapports[k]),
            ligne('recit', o.recit),
            boutonDeGeste('choisir', t('carnet.choisir'), o.choisir, null),
            ...o.comme.map(({ sorte, choisir }) => boutonDeGeste(`choisir/${sorte.id}`, t('carnet.choisirComme', { sorte: sorte.nom }), choisir, null)),
            ...o.etapes.map((e): Entite => ({ type: 'entite', id: `etape/${e.id}`, nom: e.nom, ton: 'neutre', elements: [] })),
          ],
        })),
      ],
    };
  };
  /** Ce que l'emplacement de l'Ambition tenue `id` par `porteur` lui ajoute : la raison qui la garde, ou de quoi changer. */
  const changer = (id: string, porteur: string | undefined): Element[] => {
    const c = choix.find((x) => x.tenue === id && x.heros?.id === porteur);
    if (!c) return [];
    return c.refus ? [ligne('refus', humanizeRefus(c.refus, cat))] : c.offertes.length ? [choixEnElement(c)] : [];
  };
  const rumeursEnElements = rumeurs.map((r): Entite => {
    const { nom, texte, precisions } = r.genre === 'prix'
      ? { nom: r.lieu.nom, texte: r.texte, precisions: [puce('biens', t('carnet.rumeur.biens'), r.biens.map((b) => b.nom).join(', '))] }
      : {
        ...('site' in r.sujet ? { nom: r.sujet.site.nom, texte: t(r.vue ? 'carnet.rumeur.siteVu' : 'carnet.rumeur.site') }
          : 'garnison' in r.sujet ? { nom: r.sujet.garnison.nom, texte: t(r.sujet.hommes ? 'carnet.rumeur.garnison' : 'carnet.rumeur.garnison.vide', { n: r.sujet.hommes }) }
          : { nom: r.sujet.objet.nom, texte: t('carnet.rumeur.detenteur', { compagnie: r.sujet.detenteur.nom, lieu: r.sujet.lieu.nom }) }),
        precisions: r.neeA && !r.vue ? [puce('neeA', t('carnet.rumeur.neeA'), r.neeA.nom)] : [],
      };
    return {
      type: 'entite', id: `rumeur/${r.id}`, nom, ton: 'neutre',
      elements: [
        puce('genre', t('carnet.rumeur'), null),
        ligne('recit', texte),
        ...precisions,
        puce('jour', t('carnet.rumeur.jour'), formatJourImperial(r.jour * MINUTES_PER_DAY, cat)),
      ],
    };
  });
  const jaugesEnElements = jauges.map(({ jauge, palier, effets }): Entite => ({
    type: 'entite', id: `jauge/${jauge.id}`, nom: jauge.nom, ton: 'neutre',
    elements: [puce('palier', palier.nom, null), ...effets.map((op, k) => ligne(`effet/${k}`, humanizeOp(op, cat)))],
  }));
  const documents = new Map<string, Entite>();
  const deBande = !affaires.length && !!etat.tourDeCampagne && etat.compagnies.some((c) => c.id === etat.compagnieDuGroupe && c.faction !== undefined);
  const titre = deBande ? t('carnet.deBande') : affaires.some((a) => a.lire) ? t('pont.carnetNouveau') : t('pont.carnet');
  const engagements = objectifs.map((o): Entite => (o.nature === 'objectif'
    ? {
      type: 'entite', id: ['objectif', o.objectif.id, ...(o.porteur ? [o.porteur.id] : [])].join('/'), nom: o.objectif.nom, ton: 'neutre',
      elements: [
        ligne('recit', o.texte),
        ...(o.porteur ? [puce('porteur', t('carnet.porteur'), o.porteur.nom)] : []),
        ...(o.secret ? [puce('secret', t('carnet.secret'), t('carnet.secret.deVousSeul'))] : []),
        ...(o.poseur ? [puce('poseur', t('carnet.poseur'), o.poseur.nom)] : []),
        ...(o.montantAuSolde === undefined ? [] : [puce('montant', t('carnet.montant'), formatMoney(fromBrass(o.montantAuSolde)))]),
        ...(o.echeance === undefined ? [] : [puce('echeance', t('carnet.echeance'), formatJourImperial(o.echeance * MINUTES_PER_DAY, catalogueDu(etat)))]),
        ...(o.restant === undefined ? [] : [puce('restant', t('carnet.restant'), t('op.frag.jours', { n: o.restant, s: pluriel(o.restant) }))]),
        puce('etat', t(`carnet.etat.${o.etat}`), null, null, TON_DE_L_ETAT[o.etat]),
        ...(o.lieu ? [puce('lieu', t('carnet.lieu'), o.lieu.nom)] : []),
        ...(o.intrigue ? [intrigueEnElement(o.intrigue, cat)] : []),
        ...(o.suivre && etat.scene ? [boutonDeGeste('suivre', t(o.suivi ? 'carnet.suivi' : 'carnet.suivre'), o.suivre, null, o.suivi)] : []),
      ],
    }
    : {
      type: 'entite', id: idDAmbition(o.ambition.id, o.porteur?.id), nom: o.ambition.nom, ton: 'neutre',
      elements: [
        ...(o.porteur ? [puce('porteur', t('carnet.porteur'), o.porteur.nom)] : []),
        ...(o.comme ? [puce('comme', t('carnet.comme'), o.comme.nom)] : []),
        ...gains('accomplissement', t(o.accomplie ? 'carnet.recompenseRecue' : 'carnet.accomplissement'), o.recompenses.accomplissement),
        ...(o.accomplie ? [puce('accomplie', t('carnet.accomplie'), null)] : []),
        ...changer(o.ambition.id, o.porteur?.id),
        ...o.etapes.map(({ etape, franchie, declarer }): Entite => ({
          type: 'entite', id: `etape/${etape.id}`, nom: etape.nom, ton: 'neutre', elements: [
            ...(franchie ? [puce('franchie', t('carnet.franchie'), null)] : []),
            ...(declarer ? [boutonDeGeste('declarer', t('carnet.declarer'), declarer, null)] : []),
          ],
        })),
      ],
    })).concat(choix.filter((c) => c.tenue === null).map(choixEnElement));
  return {
    'carnet.titre': affaires.length || engagements.length || rumeurs.length || jauges.length ? [{ type: 'entite', id: 'carnet', ton: 'neutre', nom: titre, elements: [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }, ...(deBande ? [ligne('sous', t('carnet.deBande.sous'))] : [])] }] : [],
    'carnet.affaires': [...affaires.map((a): Entite => ({
      type: 'entite', id: `affaire/${a.id}`, nom: a.titre, ton: 'neutre',
      elements: [
        ...(a.lire ? [boutonDeGeste('lecture', t('carnet.lire'), a.lire, null)] : []),
        ...a.indices.map((i): Entite => ({
          type: 'entite', id: `indice/${i.id}`, nom: i.titre, ton: i.ecarte ? 'alerte' : 'neutre',
          elements: [
            puce('genre', t(i.genre === 'indice' ? 'carnet.indice' : 'carnet.rumeur'), null),
            ...(i.ecarte ? [puce('ecarte', t('carnet.ecarte'), null, null, 'alerte')] : []),
            ...(i.nouveau ? [puce('nouveau', t('carnet.nouveau'), null)] : []),
            ...(i.mene ? [puce('lieu', t('carnet.mene'), i.mene.nom)] : []),
            boutonDeGeste('epingle', t(i.epingle ? 'carnet.detacher' : 'carnet.epingler'), i.epingler, null, i.epingle),
            ...i.lectures.flatMap(({ stade, texte, document }) => {
              const lue = texte ? [ligne(`lecture/${stade}`, texte)] : [];
              if (!document) return lue;
              const page: Entite = {
                type: 'entite', id: `document/${document.id}`, nom: document.titre, ton: 'neutre', elements: [ligne('texte', document.texte)],
              };
              documents.set(document.id, page);
              return [...lue, { ...ligne(`titre/${stade}`, document.titre), page }];
            }),
          ],
        })),
      ],
    })),
    ...engagements, ...jaugesEnElements, ...rumeursEnElements],
    'carnet.documents': [...documents.values()],
  };
}
