import { testSkillLabel, jourImperial, lieuEnVue, avecLeMontant, argentEnMots, formatMoney, catalogueDu, fromBrass, humanizeRefus } from '../../noyau/index';
import type { VisiteurEnVue, GesteDuService, Catalogue, AfficheEnVue, PorteParole, Jeu } from '../../noyau/index';
import { pluriel, t } from '../../i18n';
import type { Projection } from '../formesDeLaProjection';
import { sensDeLaDate } from '../ficheDePnj';
import { ligne, puce, boutonDeGeste, boutonDuNoyau, entite } from '../elements';
import type { Element, Entite } from '../elements';
import { planDeLaCarte, trajetEnEntite, expeditionEnEntite, domaineSurPlace } from './carte';
import { typeDuChoix } from './interlude';

/** Le titre d'une affiche de recrutement, et son annonce ; dite par des Signes secrets, leur nom, et trois mots au plus.
 *  EDO 09 l.127-141 ; LDB 09 l.500 */
export const titreDeLAffiche = ({ metier, signes, proposee }: AfficheEnVue): string => (signes !== null && !proposee ? signes : t('ecran.preparatifs.onRecherche', { metier }));
export const annonceDeLAffiche = ({ metier, vers, parJour, contact, lieu, signes, proposee }: AfficheEnVue): string => {
  if (signes !== null && !proposee) return t('ecran.preparatifs.signe', { metier, lieu });
  const annonce = { montant: argentEnMots(parJour), contact, lieu };
  return vers === null ? t('ecran.preparatifs.annonceDesRangs', annonce) : t('ecran.preparatifs.annonce', { vers, ...annonce });
};

/** Le geste `g` d'un service : une offre qui engage le groupe en entité `offre/<id>`, nommée par son libellé, ce qu'elle
 *  engage (le récit, le poseur, le montant et le délai de l'objectif, ou les gages de la semaine) puis le bouton `prendre`,
 *  fermé par sa raison, la forme d'une annonce du carnet (`carnet`, `hotes/kit/carnet.ts`) ; l'affiche d'une compagnie qui
 *  recrute, sous la même forme, son annonce en récit (`annonceDeLAffiche`), et `decliner` quand elle la propose au groupe ; tout autre geste, son
 *  bouton. MyEdO/game#7024 ; MyEdO/game#7025 */
function gesteDuServiceEnElement(g: GesteDuService, cat: Catalogue): Element {
  const refus = humanizeRefus(g.refus, cat);
  if (g.affiche) return entite(`offre/${g.id}`, titreDeLAffiche(g.affiche), [ligne('recit', annonceDeLAffiche(g.affiche)), boutonDeGeste('prendre', g.libelle, g.geste, refus),
    ...(g.decliner ? [boutonDeGeste('decliner', g.decliner.libelle, g.decliner.geste, null)] : [])]);
  const e = g.engage;
  if (!e) return boutonDeGeste(g.id, g.libelle, g.geste, refus);
  const engage = [
    ...(e.recit ? [ligne('recit', e.recit)] : []),
    ...(e.poseur ? [puce('poseur', t('carnet.poseur'), e.poseur.nom)] : []),
    ...(e.montantAuSolde === undefined ? [] : [puce('montant', t('carnet.montant'), formatMoney(fromBrass(e.montantAuSolde)))]),
    ...(e.gages === undefined ? [] : [puce('gages', t('ecran.gages'), formatMoney(fromBrass(e.gages)))]),
    ...(e.delaiJours === undefined ? [] : [puce('delai', t('carnet.delai'), t('op.frag.jours', { n: e.delaiJours, s: pluriel(e.delaiJours) }))]),
  ];
  return { type: 'entite', id: `offre/${g.id}`, ton: 'neutre', nom: g.libelle, elements: [...engage, boutonDeGeste('prendre', t('lieu.prendre'), g.geste, refus)] };
}

/** Ce que dit d'abord le porte-parole de `parole` : un capitaine, s'il se rendrait et à quelle condition ; un envoyé, ce qu'il apporte ou réclame. MyEdO/game#7712 */
export const repliqueDuPorteParole = (parole: PorteParole['parole']): string => (parole.de === 'capitaine'
  ? t(parole.offre === null ? 'ecran.porteParole.capitaine' : `ecran.porteParole.capitaine.${parole.offre}`)
  : parole.pour === 'proposition' ? t('ecran.porteParole.envoye.proposition', { parole: parole.parole, faction: parole.faction })
    : t('ecran.porteParole.envoye.du', { faction: parole.faction }));

/** Le geste `g` envers qui parle au lieu : son bouton et son prix, puis son Test avec ses chances et ce qu'il engage. */
const gesteDePourparler = (g: GesteDuService, cat: Catalogue): Element[] => {
  const note = [
    g.test && [testSkillLabel(g.test), g.test.chances === undefined ? '' : t('ecran.enScene.chances', { chances: g.test.chances })].filter(Boolean).join(' '), g.note,
  ].filter(Boolean).join(' · ');
  return [boutonDeGeste(g.id, avecLeMontant(g.libelle, g.prix), g.geste, humanizeRefus(g.refus, cat)), ...(note ? [ligne(`${g.id}/note`, note)] : [])];
};

/** Ce qui vaut son accueil au héros de `v` : son écart, l'étiquette qui lui manque, et la source de la règle. GMB 33 l.23-25 */
export const detailDeLAccueil = (v: VisiteurEnVue): string => [
  t('ecran.lieu.ecart', { n: v.ecart, s: pluriel(v.ecart) }), ...(v.etiquette === null ? [] : [t('ecran.lieu.sansEtiquette', { etiquette: v.etiquette })]), ...(v.source === null ? [] : [v.source]),
].join(' · ');

/** L'écran du lieu (`lieuEnVue`), dont le nom est le titre de la fenêtre : la date impériale (`lieu/date`), puis sa
 *  description (`lieu/description`), quand il en a une ; le plan de la carte vu d'ici (`lieu/plan`, `planDeLaCarte`, rien sous ses lieux) et le bouton
 *  qui ouvre la carte (`lieu/carte`) ; sous leur titre (`lieu/services`), chacun de ses services en entité, son fond
 *  (`fond`), son icône (`icone`), le boniment de son hôte (`accueil`), chaque rangée vue de son tirage (`vue/<étape>`), son texte au détail, l'accueil réservé à chaque héros (`accueil/<héros>`, `detailDeLAccueil`), et ce qu'on y fait (`gesteDuServiceEnElement`), chacun des points d'intérêt de son plan et son
 *  entrée ; son site (`site`), ses fouilles puis l'entrée ou la sortie ; sous leur titre (`lieu/compagnies`), chaque
 *  compagnie auprès de qui le groupe joue (`compagnie/<id>`), ce qu'elle fait (`but`) et ses gestes (`gesteDePourparler`) ; chaque porte-parole (`porteParole/<id>`), pour qui il parle (`role`), ce qu'il dit (`parole`) et les siens, en `alerte` s'il attend la réponse ; puis, sous leur titre (`lieu/trajets`), chaque trajet qui en part, sa destination et son départ
 *  (`departDuTrajet`), chaque lieu lointain et ses préparatifs (`expeditionEnEntite`), et sous le leur (`lieu/marche`) les rôles de marche de chaque membre du groupe (`marche/<héros>`),
 *  le sien pressé, ceux où il pratique une Compétence à part (`pratique`). */
export function ecranDuLieu(etat: Jeu & { readonly catalogue?: Catalogue }, p: Projection): Element[] {
  const cat = catalogueDu(etat);
  const l = lieuEnVue(etat);
  if (!l) return [];
  return [
    { ...ligne('lieu/date', jourImperial(p.temps.date)), ...sensDeLaDate(p.temps.date, cat) },
    ...(l.prose ? [ligne('lieu/description', l.prose)] : []),
    planDeLaCarte('lieu/plan', l.plan),
    boutonDeGeste('lieu/carte', l.carte.libelle, l.carte.geste, humanizeRefus(l.carte.refus, cat)),
    ...(l.services.length || l.pointsDInteret.length ? [ligne('lieu/services', t('ecran.lieu.services'))] : []),
    ...l.services.map((svc): Entite => ({
      type: 'entite', id: `service/${svc.id}`, ton: 'neutre', nom: svc.nom,
      elements: [
        ...(svc.fond ? [{ type: 'fond', id: 'fond', fond: svc.fond } as const] : []),
        { type: 'icone', id: 'icone', icone: svc.icone },
        ...(svc.accueil ? [ligne('accueil', svc.accueil)] : []),
        ...svc.vues.map((v) => puce(`vue/${v.etape}`, v.libelle, v.rangee, v.texte)),
        ...svc.visiteurs.map((v) => puce(`accueil/${v.id}`, v.nom, v.traits.join(' · '), detailDeLAccueil(v))),
        ...svc.gestes.map((g) => gesteDuServiceEnElement(g, cat)),
      ],
    })),
    ...l.pointsDInteret.map(({ id, nom, geste: g }): Entite => ({
      type: 'entite', id: `poi/${id}`, ton: 'neutre', nom, elements: [boutonDeGeste(g.id, g.libelle, g.geste, humanizeRefus(g.refus, cat))],
    })),
    ...(l.site ? [entite('site', l.site.nom, l.site.gestes.map((g) => boutonDuNoyau(g.id, g, cat)))] : []),
    ...(l.compagnies.length ? [ligne('lieu/compagnies', t('ecran.lieu.compagnies'))] : []),
    ...l.compagnies.map((c) => entite(`compagnie/${c.id}`, c.nom, [...(c.but === null ? [] : [ligne('but', t(`lieu.but.${c.but}`))]), ...c.gestes.flatMap((g) => gesteDePourparler(g, cat))])),
    ...l.porteParole.map((p) => entite(`porteParole/${p.id}`, p.nom, [ligne('role', p.role), ligne('parole', repliqueDuPorteParole(p.parole)), ...p.gestes.flatMap((g) => gesteDePourparler(g, cat))], p.pressant ? 'alerte' : 'neutre')),
    ...(l.trajets.length ? [ligne('lieu/trajets', t('ecran.lieu.trajets'))] : []),
    ...l.trajets.map((tr) => trajetEnEntite(tr, cat)),
    ...l.expeditions.map((x) => expeditionEnEntite(x, cat)),
    ...(l.marcheurs.length ? [ligne('lieu/marche', t('ecran.lieu.marche'))] : []),
    ...l.marcheurs.map((m): Entite => {
      const choix = (id: string, libelle: string, roles: typeof m.roles): Element[] => (roles.length ? [{
        type: typeDuChoix(roles.length), id, ton: 'neutre', focus: false, refus: null, libelle,
        valeurs: roles.map((r) => boutonDeGeste(r.id, r.competence ?? r.libelle, r.geste, humanizeRefus(r.refus, cat), r.tenu)),
      }] : []);
      return { type: 'entite', id: `marche/${m.id}`, ton: 'neutre', nom: m.nom, elements: [
        ...choix('role', m.roles.find((r) => r.tenu)?.libelle ?? '', m.roles.filter((r) => r.competence === null)),
        ...choix('pratique', t('ecran.lieu.pratique'), m.roles.filter((r) => r.competence !== null)),
      ] };
    }),
    ...domaineSurPlace(etat),
  ];
}
