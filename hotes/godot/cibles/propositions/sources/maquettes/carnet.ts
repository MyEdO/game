/**
 * Le carnet d'enquête (#4411, MyEdO/game#7160) : posé sur la salle de La Diligence, au gabarit `carnet` du kit sur les
 * zones `carnet.*` de l'hôte (`zonesDuCarnet`, `src/hote/ecran.ts`) : les affaires et leurs indices visibles, les
 * documents remis, l'indice nouveau et ses lectures, la dernière en tête (EDO 01, Document 1 ; EDO 02, Documents 3 et 4)
 * (`../../exploration-et-recit.md`, section `carnet`). États : `carnet`, l'affaire de l'héritage ; `objectifs`, sans
 * affaire, le carnet d'un groupe de Skeggi qui a pris les offres de la place et la garde du Stockade
 * (`projets/lustrie/skeggi-projet.json`, MyEdO/game#7024, MyEdO/game#7025) : l'objectif `garde-du-stockade` ouvert, son
 * titre, son récit, son contrat (poseur, montant, échéance au jour impérial, jours restants, état) et son lieu
 * (`objectif/<id>`), l'objectif `chasse-au-butin`, l'Ambition `trouver-une-carte` et son étape à franchir (`ambition/<id>`,
 * `etape/<id>`), que l'état `ambition` ouvre, aux formes de `zonesDuCarnet` ; `choisir` et `choisir-groupe`, le choix
 * d'une Ambition par un héros et par le groupe (`choix/<emplacement>`), `ambition-tenue`, celle qui avance et ne se
 * change plus, `ambition-accomplie` (MyEdO/game#7315) ; `intrigue`, proposé : un objectif et l'intrigue
 * que l'on mène auprès de sa cible (`intrigueEnElement`), leviers, complications et actes de la méthode livrée
 * (`src/data/methodes-d-intrigue.json`) (MyEdO/game#7489).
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

/** Les engagements d'un groupe de Skeggi, à la forme de l'émission de l'hôte : chaque objectif à son titre, son récit, son
 *  contrat et son lieu ; l'Ambition et ses étapes. */
const engagements = [
  entite('objectif/garde-du-stockade', 'Tenir le Stockade', [
    ligne('recit', 'Tenir le Stockade sept jours aux côtés de la Dodvakt, qui renforce sa garde depuis qu’un pillage de la cité-temple de Pahuax est connu : la Dodvakt paie 2 couronnes d’or.'),
    puce('poseur', 'Poseur', 'Garnison de la Dodvakt'), puce('montant', 'Montant', '2 CO'), puce('echeance', 'Échéance', 'Festag · 23 Pflugzeit 2512 CI'),
    puce('restant', 'Reste', '24 jours'), puce('etat', 'En cours', null), puce('lieu', 'Lieu', 'Le Stockade'),
  ]),
  entite('objectif/chasse-au-butin', 'Le butin de Pahuax', [
    ligne('recit', 'Détenir un objet pris à la cité-temple de Pahuax, repris à d’autres ou pillé soi-même : la Bande du sterk paie 5 couronnes d’or.'),
    puce('poseur', 'Poseur', 'Bande du sterk'), puce('montant', 'Montant', '5 CO'), puce('echeance', 'Échéance', 'Festag · 30 Sigmarzeit 2512 CI'),
    puce('restant', 'Reste', '64 jours'), puce('etat', 'En cours', null),
  ]),
  entite('ambition/trouver-une-carte', 'Trouver une carte de la cité perdue de Huatl.', [
    entite('etape/une-carte-en-main', 'Un membre de la compagnie porte une carte de Huatl.', []),
  ]),
];

/** Une étape d'Ambition, `franchie` ou non. */
const etape = (id: string, nom: string, franchie = false) => entite(`etape/${id}`, nom, franchie ? [puce('franchie', 'Franchie', null)] : []);
/** Une Ambition offerte au choix du porteur `porteur` : son origine et ses étapes. */
const offerte = (id: string, nom: string, recit: string, etapes: ReturnType<typeof etape>[], porteur?: string) => entite(`ambition/${id}`, nom, [
  ligne('recit', recit), bouton('choisir', 'Choisir', { type: 'fixerLAmbition', args: porteur ? [id, porteur] : [id] }), ...etapes,
]);
/** Le choix de Helwig, puis celui du groupe, au carnet d'une compagnie sans Ambition. MyEdO/game#7315 */
const choix = [
  entite('choix/helwig', 'Choisir l’Ambition de Helwig', [
    puce('recompense', 'À la fin d’une quête où elle avance', '50 PX'), puce('accomplissement', 'Une fois accomplie', '250 PX'),
    offerte('faire-fortune', 'Faire fortune en Lustrie', 'Repartir plus riche que l’on n’est venu.', [etape('bourse-ronde', 'Posséder 10 couronnes d’or.'), etape('fortune-faite', 'Posséder 40 couronnes d’or.')], 'helwig'),
    offerte('tresor-de-pahuax', 'Rapporter un trésor de Pahuax', 'La cité-temple dort de l’autre côté du lac.', [etape('site-atteint', 'Atteindre Pahuax.'), etape('tresor-en-main', 'Détenir un objet pris à la cité-temple.')], 'helwig'),
    offerte('se-faire-un-nom', 'Se faire un nom à Skeggi', 'Que l’on vous salue le premier dans la rue.', [etape('rang-argent', 'Atteindre le Statut Argent 1.'), etape('rang-argent-3', 'Atteindre le Statut Argent 3.')], 'helwig'),
  ]),
  entite('choix/groupe', 'Choisir l’Ambition du groupe', [
    puce('accomplissement', 'Une fois accomplie', '1 Point de Destin par héros'),
    offerte('trouver-une-carte', 'Trouver une carte de la cité perdue de Huatl', 'Rumeur entendue au Cast Away.', [etape('une-carte-en-main', 'Un membre de la compagnie porte une carte de Huatl.')]),
  ]),
];
/** L'Ambition de Helwig : `fortune` franchie, elle est accomplie ; sinon elle avance, et ne se change qu'à la séance suivante. */
const fortune = (accomplie: boolean) => entite('ambition/faire-fortune', 'Faire fortune en Lustrie', [
  puce('porteur', 'Porteur', 'Helwig Earharts'), puce('accomplissement', accomplie ? 'Récompense reçue' : 'Une fois accomplie', '250 PX'),
  ...(accomplie ? [puce('accomplie', 'Accomplie', null)] : [ligne('refus', 'Elle a avancé : elle ne se change plus avant la fin de la quête en cours ou le prochain interlude.')]),
  etape('bourse-ronde', 'Posséder 10 couronnes d’or.', true), etape('fortune-faite', 'Posséder 40 couronnes d’or.', accomplie),
]);

/** L'objectif d'une persuasion en cours, sa réponse attendue et sondée. MyEdO/game#7489 */
const persuasion = entite('objectif/oreille-de-dame-elviel', 'L’oreille de dame Elviel', [
  ligne('recit', 'Amener dame Elviel à soutenir l’expédition devant la cour, sans qu’elle devine qui l’y pousse.'),
  puce('poseur', 'Poseur', 'Capitaine Aldarion'), puce('montant', 'Montant', '10 CO'), puce('etat', 'En cours', null), puce('lieu', 'Lieu', 'Le palais'),
  entite('intrigue', 'Intrigue', [
    puce('cible', 'Cible', 'Dame Elviel'), puce('complexite', 'Complexité', 'Modérée'), puce('adhesion', 'Adhésion', 'Sympathie'), puce('rivaux', 'Rivaux', '1'),
    puce('reponse', 'Réponse attendue', '23 Pflugzeit 2512 CI · 14:30'), ligne('devinee', 'Dame Elviel semble bien disposée.'),
    entite('levier/0', 'La cible cherche un ami', [puce('tactique', 'Tactique', 'Charme'), puce('dr', 'Modificateur', '+2 DR')]),
    entite('levier/1', 'La cible cache des secrets honteux', [puce('tactique', 'Tactique', 'Intimidation'), puce('contrecoup', 'Contrecoup', '10 %')]),
    puce('modificateur/0', 'La cible y réfléchit', '+1 DR'), puce('modificateur/1', 'La cible soupçonne l’intrigant · Helwig', '−1 DR'),
    entite('acte/persuader', 'Persuader', [ligne('refus', 'La cible n’a pas encore donné sa réponse.')]),
    entite('acte/observer', 'Observer la cible', []), entite('acte/se-renseigner', 'Se renseigner sur la cible', []), entite('acte/sonder', 'Sonder la cible', []),
  ]),
]);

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
      'carnet.affaires': engagements,
      'carnet.documents': [],
    },
  }, {
    nom: 'ambition', gabarit: 'gestion', kit: 'carnet', tenue: { fermer: true, pressee: 'ambition/trouver-une-carte' },
    zones: {
      'carnet.titre': [entite('carnet', 'Carnet d’enquête', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }])],
      'carnet.affaires': engagements,
      'carnet.documents': [],
    },
  }, ...([
    ['choisir', 'choix/helwig', [engagements[0], ...choix]],
    ['choisir-groupe', 'choix/groupe', [engagements[0], fortune(false), choix[1]]],
    ['ambition-tenue', 'ambition/faire-fortune', [engagements[0], fortune(false), engagements[2]]],
    ['ambition-accomplie', 'ambition/faire-fortune', [engagements[0], fortune(true), engagements[2], choix[0]]],
    ['intrigue', 'objectif/oreille-de-dame-elviel', [persuasion, engagements[0], engagements[2]]],
  ] as const).map(([nom, pressee, affaires]) => ({
    nom, gabarit: 'gestion' as const, kit: 'carnet' as const, tenue: { fermer: true as const, pressee },
    zones: {
      'carnet.titre': [entite('carnet', 'Carnet d’enquête', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }])],
      'carnet.affaires': affaires.map((a) => a!),
      'carnet.documents': [],
    },
  }))],
} satisfies Ecran;
