/**
 * Le carnet d'enquête (#4411, MyEdO/game#7160) : posé sur la salle de La Diligence, au gabarit `carnet` du kit sur les
 * zones `carnet.*` de l'hôte (`zonesDuCarnet`, `src/hote/ecran.ts`) : les affaires et leurs indices visibles, les
 * documents remis, l'indice nouveau et ses lectures, la dernière en tête (EDO 01, Document 1 ; EDO 02, Documents 3 et 4)
 * (`../../exploration-et-recit.md`, section `carnet`). États : `carnet`, l'affaire de l'héritage ; `objectifs`, sans
 * affaire, le carnet d'un groupe de Skeggi qui a pris les deux offres du tableau de la place
 * (`projets/lustrie/skeggi-projet.json`, MyEdO/game#7025) : l'objectif `chasse-au-butin` en cours, son poseur, son échéance
 * au jour et son montant (`objectif/<id>`), l'Ambition `trouver-une-carte` et son étape à franchir (`ambition/<id>`,
 * `etape/<id>`), que l'état `ambition` ouvre, aux formes de `carnetEnVue` (`src/noyau/campagne.ts`).
 */
import type { Ecran } from './maquette.ts';
import { bouton, entite, ligne, puce } from './elements.ts';

/** Un document remis, son texte en Markdown verbatim. */
const documentRemis = (id: string, titre: string, paragraphes: string[]) => entite(`document/${id}`, titre, [ligne('texte', paragraphes.join('\n\n'))]);

const recherche = documentRemis('on-recherche', 'On recherche !', ['*On recherche ! Aventuriers courageux !*',
  '*Son Excellence le Prince Héritier Hergard von Tasseninck de la Grande Principauté d’Ostland, fait savoir par la présente qu’il réside actuellement à Altdorf et souhaite s’attacher les services d’un groupe d’aventuriers chevronnés. L’engagement prendra effet dès que possible, pour une période indéterminée.*',
  '*Que les postulants soient avisés qu’il leur sera demandé d’entreprendre une mission des plus périlleuses dans les régions inexplorées des Montagnes Grises. L’objet de la mission est très délicat et la plus haute discrétion est impérative en ce qui concerne sa nature précise.*',
  '*La rémunération est négociable et dépendra de l’expérience des candidats, mais un minimum de 8 Couronnes par personne et par jour est assuré. De plus, une prime généreuse sera accordée une fois la mission accomplie. Couards, traînards et nains s’abstenir.*',
  '*Signé*', '*Scribe personnel du Prince Héritier Hergard*']);
const heritage = documentRemis('heritage', 'L’héritage', ['*Messires Lock, Stock & Barl*', '*Notaires, Commissaires aux serments, etc.*', '*Garten Weg*', '*Bögenhafen*', '*Cher Herr Lieberung,*',
  '*Après de longues recherches, nous sommes portés à croire que vous êtes le dernier parent vivant de feu le baronet Lieberung, d’Ubersreik. Si cela s’avère exact, et si aucun autre élément inconnu de nous à ce jour ne venait à se présenter, je suis chargé de vous informer que vous êtes l’unique bénéficiaire des dernières volontés et du testament de feu le Baronet (ci-après dénommé la première partie), ainsi que du titre et de toutes les terres et propriétés s’y rattachant.*',
  '*Je, soussigné, agissant en ma qualité d’exécuteur légal du document de la première partie mentionné ci-dessus, vous prie de vous rendre avec toute la célérité voulue à mes bureaux situés à l’adresse indiquée dans la présente lettre. Dès lors, et sous réserve que vous puissiez produire une déclaration sous serment signée et attestée par deux témoins confirmant votre identité de Kastor Aloysius Lieberung, nous aurons le plaisir de vous remettre le titre de propriété du manoir de Lieberung et de toutes les terres et propriétés s’y rattachant, ainsi que la somme de vingt mille couronnes d’or impériales.*',
  '*Votre humble et dévoué serviteur,*', '*Dietrich Barl. K.C., LL.B. (Alt)*', '*Signé en ce dixième jour de Nachhexen, dans la deux mille cinq cent douzième année de l’Empire.*']);
const affidavit = documentRemis('affidavit', 'L’affidavit', ['Nous, soussignés, jurons solennellement que le porteur de ce document se nomme Kastor Aloysius Lieberung.', 'Ingrid Zicherman, prêtresse', 'Temple de Sigmar, Nuln', 'Oskar Helmut, maître de guilde', 'Guilde des marchands, Nuln', 'Sous le regard de', 'Julius Schwungrad, Honorable Société des Avocats, Nuln']);

/** Le titre d'une lecture : le document que croise son stade, porté en `page`. */
const lu = (stade: string, doc: typeof heritage) => ({ ...ligne(`titre/${stade}`, doc.nom), page: doc });

export default {
  etats: [{
    nom: 'carnet', gabarit: 'gestion', kit: 'carnet', tenue: { fermer: true },
    zones: {
      'carnet.titre': [entite('carnet', 'Carnet d’enquête', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }])],
      'carnet.affaires': [entite('affaire/heritage', 'Un héritage à Bögenhafen', [
        entite('indice/heritage', 'L’héritage', [
          puce('genre', 'Indice', null), puce('nouveau', 'Nouveau', null),
          bouton('epingle', 'Épingler', { type: 'epinglerLIndice', args: ['heritage', true] }),
          lu('affidavit', affidavit), lu('lettre', heritage),
        ]),
      ])],
      'carnet.documents': [recherche, heritage, affidavit],
    },
  }, {
    nom: 'objectifs', gabarit: 'gestion', kit: 'carnet', tenue: { fermer: true },
    zones: {
      'carnet.titre': [entite('carnet', 'Carnet d’enquête', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }])],
      'carnet.affaires': [
        entite('objectif/chasse-au-butin', 'Détenir un objet pris à la cité-temple de Pahuax, repris à d’autres ou pillé soi-même : la Bande du sterk paie 5 couronnes d’or.', [
          puce('poseur', 'Poseur', 'Bande du sterk'), puce('echeance', 'Échéance', 'jour 64'), puce('montant', 'Montant', '5 CO'), puce('etat', 'En cours', null),
        ]),
        entite('ambition/trouver-une-carte', 'Trouver une carte de la cité perdue de Huatl.', [
          entite('etape/une-carte-en-main', 'Un des leurs porte une carte.', []),
        ]),
      ],
      'carnet.documents': [],
    },
  }, {
    nom: 'ambition', gabarit: 'gestion', kit: 'carnet', tenue: { fermer: true, pressee: 'ambition/trouver-une-carte' },
    zones: {
      'carnet.titre': [entite('carnet', 'Carnet d’enquête', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }])],
      'carnet.affaires': [
        entite('objectif/chasse-au-butin', 'Détenir un objet pris à la cité-temple de Pahuax, repris à d’autres ou pillé soi-même : la Bande du sterk paie 5 couronnes d’or.', [
          puce('poseur', 'Poseur', 'Bande du sterk'), puce('echeance', 'Échéance', 'jour 64'), puce('montant', 'Montant', '5 CO'), puce('etat', 'En cours', null),
        ]),
        entite('ambition/trouver-une-carte', 'Trouver une carte de la cité perdue de Huatl.', [
          entite('etape/une-carte-en-main', 'Un des leurs porte une carte.', []),
        ]),
      ],
      'carnet.documents': [],
    },
  }],
} satisfies Ecran;
