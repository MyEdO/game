import { villesParentesDe } from '../../data/schemas/grammaire/region';
import {
  idDeLaSceneEditee,
  projetEdite,
  sceneEditee,
  ECRITURES_DES_PORTEURS,
  FORMULAIRES,
  accesDe,
  porteurDeLaSel,
  porteurDuProjet,
  porteursDuProjet,
  idDuPorteur,
  nomDuPorteur,
  cadreDeLaSession,
  SOUS_ENTREES,
  refusDeRetrait,
  estDeNature,
  orienterRoute,
  refusDeForme,
  FORMES_D_ETAT,
  planDuLieuOuvert,
  couchagesDeLEtablissement,
  placeServices,
  typesDEtablissement,
  kmDuTrace,
} from '../../noyau/index';
import type {
  GesteDEdition,
  SessionDEdition,
  DonneeDuPorteur,
  SorteDePorteur,
  FormeDEtatKind,
  couchagesAuChoix,
  ChangementDeCouchage,
} from '../../noyau/index';
import { t } from '../../i18n';
import type { MsgKey } from '../../i18n';
import { coupeAuMot } from '../../lib/coupeAuMot.mjs';
import { auChemin } from '../../lib/objet.mjs';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne } from '../elements';
import { dessine } from '../formulaire';
import { tableTotale } from '../../lib/tableTotale';
import { boutonDEdition, formulaireDuPorteur } from './champs';
import { formulaireDuNom, identifiantsDesElements, elementsDuTirage } from './formulaires';
import { nomALEcran } from './selection';

/** La zone Logique de la session `s` : pour chaque sorte de porteur qui s'y liste (`FORMULAIRES`, `logique`) et vit dans
 *  le document ouvert (`accesDe`), le compte de ses porteurs, chacun en liste sous son nom (`nomDuPorteur`), suivi de
 *  son identifiant quand un autre le porte aussi, son identifiant sans nom, pressé s'il est sélectionné, qui le sélectionne ; quand sa sorte se crée par la table (`ECRITURES_DES_PORTEURS`, `creer`),
 *  « Ajouter », refusé avec la raison que la table dit (`refusDeCreer`), ou, de la sorte qui se crée avec l'identifiant
 *  qu'offre la sélection (`avecs`), la liste de ses identifiants offerts, d'id `logique/<sorte>/ajouter`, chacun un bouton
 *  `logique/<sorte>/ajouter/<identifiant>`, absente sans eux. #3606 décision 7 */
export function logique(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const choisi = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const projet = projetEdite(s);
  const sceneId = idDeLaSceneEditee(s), cadre = cadreDeLaSession(s);
  return (Object.keys(FORMULAIRES) as SorteDePorteur[]).filter((sorte) => FORMULAIRES[sorte].logique && accesDe(sorte).document === s.document).flatMap((sorte) => {
    const acces = accesDe(sorte);
    const porteurs = porteursDuProjet(acces, projet, sceneId).map((d) => ({ id: idDuPorteur(acces, d, sceneId), nom: nomDuPorteur(sorte, d, cadre) }));
    const homonymes = new Set(porteurs.flatMap(({ nom }, k) => (porteurs.findIndex((p) => p.nom === nom) < k ? [nom] : [])));
    const listes = porteurs.map(({ id, nom }) => ({ id, libelle: nom === undefined ? id : homonymes.has(nom) ? t('ecran.editeur.logique.homonyme', { nom, id }) : nom }));
    const texte = (suffixe: string) => `ecran.editeur.logique.${sorte}${suffixe}` as MsgKey;
    const { creer, refusDeCreer, avecs, avecsDe } = ECRITURES_DES_PORTEURS[sorte];
    const nomDe = (avec: string) => (avecsDe && nomDuPorteur(avecsDe, porteurDuProjet(accesDe(avecsDe), projet, sceneId, avec)!.donnee, cadre)) ?? avec;
    const offerts = avecs?.(projet, sceneId, s.sel, s.entreesDeFiche) ?? [];
    const ajouts = !creer ? []
      : avecs ? (offerts.length ? [choix(`logique/${sorte}/ajouter`, t(texte('.avecs')), offerts.map((avec) => boutonDEdition(`logique/${sorte}/ajouter/${avec}`, t(texte('.avec'), { avec: nomDe(avec) }), { geste: 'ajouter', sorte, avec })), 'liste')] : [])
        : [boutonDEdition(`logique/${sorte}/ajouter`, t(texte('.ajouter')), { geste: 'ajouter', sorte }, false, refusDeCreer?.(projet, sceneId, s.sel, s.catalogue) ?? null)];
    return [
      ligne(`logique/${sorte}`, t(texte(''), { n: listes.length })),
      ...(listes.length ? [choix(`logique/${sorte}/liste`, t(texte('.choisir')), listes.map(({ id, libelle }) =>
        boutonDEdition(`logique/${sorte}/${id}`, libelle, { geste: 'selectionner', porteur: { sorte, id } }, choisi?.sorte === sorte && choisi.id === id)), 'liste')] : []),
      ...ajouts,
    ];
  });
}

/** L'inspecteur du porteur de formulaire `porteur` de la session `s`, ses éléments d'id `<prefixe>/…` : le formulaire
 *  qui le nomme, de son identifiant, quand sa sorte se renomme par la table (`ECRITURES_DES_PORTEURS`, `renommer`), au
 *  choix parmi le sien et ceux qu'elle offre à la création (`avecs`) quand elle en offre ; ses
 *  éléments `propres` ; le formulaire tiré du schéma de sa sorte (`formulaireDe`) ; le supprimer, refusé avec la raison
 *  du retrait (`refusDeRetrait`) quand sa sorte se retire par la table et que le retrait du porteur est demandé. #3606 */
export function inspecteurDuPorteur(
  s: SessionDEdition,
  prefixe: string,
  porteur: { sorte: SorteDePorteur; id: string },
  propres: (Choix | Ligne | Bouton | Formulaire)[],
  avecRetrait = true,
  branches?: readonly string[],
): (Choix | Ligne | Bouton | Formulaire)[] {
  const donnee = porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)!.donnee;
  const { renommer, retirer, avecs } = ECRITURES_DES_PORTEURS[porteur.sorte];
  const retrait = avecRetrait && dessine(branches, `${prefixe}/supprimer`)
    ? [boutonDEdition(`${prefixe}/supprimer`, t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }, false, retirer ? refusDeRetrait(s) : null)]
    : [];
  const noms = avecs && [porteur.id, ...avecs(projetEdite(s), idDeLaSceneEditee(s), s.sel, s.entreesDeFiche)];
  return [
    ...(renommer ? [formulaireDuNom(porteur.id, false, noms)] : []),
    ...propres,
    ...formulaireDuPorteur(s, porteur, donnee, branches),
    ...retrait,
  ];
}

/** Le plus long extrait de la réplique d'un nœud que l'inspecteur du dialogue montre, en caractères (`coupeAuMot`). */
const LONGUEUR_DE_L_EXTRAIT = 60;

/** Les éléments propres du dialogue `dlg` : pour chacun de ses nœuds, sa ligne, le marqueur du départ, son
 *  identifiant, l'extrait de sa réplique et les nœuds où mènent ses réponses, puis le formulaire qui change son
 *  identifiant et celui de chacune de ses réponses, adressée par lui (`identifiantsDesElements`). #3606 #4234 */
function noeudsDuDialogue(_s: SessionDEdition, dlg: DonneeDuPorteur['dialogue']): (Choix | Ligne | Bouton | Formulaire)[] {
  return dlg.nodes.flatMap((n) => {
    const vers = n.choix.flatMap((c) => (c.next ? [c.next.id] : []));
    const texte = [
      `${n.id === dlg.start.id ? '▶ ' : ''}${n.id}`,
      ...(typeof n.desc === 'string' && n.desc ? [`« ${coupeAuMot(n.desc, LONGUEUR_DE_L_EXTRAIT)} »`] : []),
      ...(vers.length ? [`→ ${vers.join(', ')}`] : []),
    ].join(' — ');
    return [
      ligne(`dialogue/noeud/${n.id}`, texte),
      ...identifiantsDesElements('noeud', [n.id], (id) => t('ecran.editeur.noeud.identifier', { id })),
      ...identifiantsDesElements('choix', n.choix.map((c) => c.id), (id) => t('ecran.editeur.choix.identifier', { id }), n.id),
    ];
  });
}

/** Les éléments propres de la rencontre `enc` de la session `s` : la ligne qui compte ses membres, enrôlés à
 *  l'inspecteur du personnage (`rencontres`), puis, pour chacun, le nom de son entité (`nomALEcran`), son côté, et s'il
 *  est une monture. #3606 */
function membresDeLaRencontre(s: SessionDEdition, enc: DonneeDuPorteur['rencontre']): Ligne[] {
  const entites = sceneEditee(s).entities;
  const membres = enc.members ?? [];
  return [
    ligne('rencontre/membres', t('ecran.editeur.rencontre.membres', { n: membres.length })),
    ...membres.map((m) => {
      const ent = entites.find((e) => e.id === m.entityId.id);
      const valeurs = { nom: ent ? nomALEcran(s, ent) : m.entityId.id, cote: t(`ecran.editeur.rencontre.${m.camp ?? 'ennemis'}`) };
      return ligne(`rencontre/membre/${m.entityId.id}`, t(m.mount ? 'ecran.editeur.rencontre.membre.monture' : 'ecran.editeur.rencontre.membre', valeurs));
    }),
  ];
}

/** Le sens de la route `route` de la session `s`, dans les deux sens ou depuis l'une de ses
 *  extrémités, le courant pressé, chacun refusé quand une autre route de la paire l'offre déjà (`orienterRoute`), qui
 *  joue `{ geste: 'sens', depuis }`. #3606 */
function sensDeLaRoute(s: SessionDEdition, route: DonneeDuPorteur['route']): Choix[] {
  const carte = projetEdite(s).worldMap!;
  const nom = (id: string) => carte.places.find((p) => p.id === id)?.label ?? id;
  const sens = [null, route.a.id, route.b.id].map((depuis) => {
    const courant = (route.from?.id ?? null) === depuis;
    const refus = !courant && orienterRoute(carte, route.id, depuis) === carte ? t('ecran.editeur.route.sens.pris') : null;
    return boutonDEdition(`route/sens/${depuis ?? 'deux'}`, depuis === null ? t('ecran.editeur.route.sens.deux') : t('ecran.editeur.route.sens.depuis', { lieu: nom(depuis) }), { geste: 'sens', depuis }, courant, refus);
  });
  return [choix('route/sens', t('ecran.editeur.route.sens'), sens)];
}

/** Les éléments propres de la route `route` de la session `s` : son sens (`sensDeLaRoute`) ; ses points, posés à l'outil chemin et glissés à la
 *  sélection, qu'elle retire (son retrait déclaré, `retraitsDuPorteur`), ou dite droite ; et la distance que mesure son tracé (`kmDuTrace`). MyEdO/game#5629 */
function propresDeLaRoute(s: SessionDEdition, route: DonneeDuPorteur['route']): (Choix | Ligne | Bouton)[] {
  const km = kmDuTrace(projetEdite(s).worldMap!, route);
  return [
    ...sensDeLaRoute(s, route),
    route.points
      ? boutonDEdition('route/points/retirer', t('ecran.editeur.route.points.retirer'), { geste: 'valeur', porteur: { sorte: 'route', id: route.id }, chemin: ['points'] })
      : ligne('route/points', t('ecran.editeur.route.droite')),
    ...(km === undefined ? [] : [ligne('route/mesure', t('ecran.editeur.route.mesure', { km }))]),
  ];
}

/** Les boutons des couchages d'auberge `couchages` d'un hébergement sous l'id `prefixe` (`couchagesAuChoix`) : `<prefixe>/couchage/<couchage>/retirer`
 *  par couchage qu'il vend, puis `<prefixe>/couchage/ajouter`, en liste, `<prefixe>/couchage/ajouter/<couchage>` par couchage qu'il ne vend
 *  pas, chacun jouant `geste(changement)` : ceux d'un établissement de lieu (`propresDuLieu`) et ceux de la scène
 *  (`inspecteurDeScene`). #4277 #5149 */
export function boutonsDesCouchages(prefixe: string, couchages: ReturnType<typeof couchagesAuChoix>, geste: (c: ChangementDeCouchage) => GesteDEdition): (Choix | Bouton)[] {
  const aAjouter = couchages.filter((o) => !o.vendu);
  return [
    ...couchages.filter((o) => o.vendu).map((o) => boutonDEdition(`${prefixe}/couchage/${o.id}/retirer`, t('ecran.editeur.couchage.retirer', { couchage: o.libelle }), geste({ retirer: o.id }))),
    ...(aAjouter.length ? [choix(`${prefixe}/couchage/ajouter`, t('ecran.editeur.couchage.ajouter'), aAjouter.map((o) => boutonDEdition(`${prefixe}/couchage/ajouter/${o.id}`, o.libelle, geste({ ajouter: o.id }))), 'liste')] : []),
  ];
}

/** Les éléments propres du lieu `lieu` de la session `s` : « Plan du lieu », pressé quand son plan est ouvert, qui
 *  l'ouvre ou le ferme (`{ geste: 'planDuLieu', lieu }`) ; son plan ouvert, « Retirer le point d'intérêt » désigné,
 *  refusé sans lui (`{ geste: 'retirerPoi' }`), et la cible de ce point, chaque scène du projet et chaque service résolu
 *  du lieu (`placeServices`), la courante pressée (`{ geste: 'ciblerPoi', cible }`) ; ses établissements (`MapPlace.services`),
 *  chacun nommé avec son type, le bouton qui le retire, refusé avec sa raison (`{ geste: 'supprimer', element }`,
 *  `refusDeRetrait`), et, s'il héberge, chaque couchage qu'il vend, à retirer, et le choix de celui à ajouter
 *  (`couchagesDeLEtablissement`), son tirage (`elementsDuTirage`), et le formulaire qui change l'identifiant de chacune de ses offres, adressée par lui
 *  (`identifiantsDesElements`), chaque siège de son gouvernement, puis un bouton par type d'établissement (`typesDEtablissement`, `{ geste: 'ajouterEtablissement',
 *  kind }`). #3606 #4277 #5476 */
function propresDuLieu(s: SessionDEdition, lieu: DonneeDuPorteur['lieu']): (Choix | Ligne | Bouton | Formulaire)[] {
  const plan = planDuLieuOuvert(s);
  const ouvert = plan?.lieu.id === lieu.id;
  const services = placeServices(lieu, undefined, s.catalogue);
  const poi = ouvert && plan.poi ? lieu.poi?.find((p) => p.id === plan.poi) : undefined;
  const etablissements = lieu.services ?? [];
  const types = typesDEtablissement(s.catalogue);
  const nomDuType = (kind: string) => types.find((sv) => sv.id === kind)?.label ?? kind;
  return [
    boutonDEdition('lieu/plan', t('ecran.editeur.lieu.plan'), { geste: 'planDuLieu', lieu: ouvert ? null : lieu.id }, ouvert),
    ...(ouvert ? [boutonDEdition('lieu/poi/retirer', t('ecran.editeur.lieu.poi.retirer'), { geste: 'retirerPoi' }, false, plan.poi ? null : t('ecran.editeur.lieu.poi.aucun'))] : []),
    ...(poi ? [choix('lieu/poi/cible', t('ecran.editeur.lieu.poi.cible'), [
      ...projetEdite(s).scenes.map((sc) => boutonDEdition(`lieu/poi/cible/scene/${sc.id}`, t('ecran.editeur.lieu.poi.cible.scene', { nom: sc.label || sc.id }), { geste: 'ciblerPoi', cible: { scene: sc.id } }, poi.sceneId?.id === sc.id)),
      ...services.map((sv) => boutonDEdition(`lieu/poi/cible/service/${sv.id}`, t('ecran.editeur.lieu.poi.cible.service', { nom: sv.label }), { geste: 'ciblerPoi', cible: { service: sv.id } }, poi.service?.id === sv.id)),
    ], 'liste')] : []),
    ligne('lieu/etablissements', t('ecran.editeur.lieu.etablissements', { n: etablissements.length })),
    ...etablissements.flatMap((e) => {
      const nom = services.find((sv) => sv.id === e.id)?.label ?? e.id;
      return [
        ligne(`lieu/etablissement/${e.id}`, t('ecran.editeur.lieu.etablissement', { nom, type: nomDuType(e.kind.id) })),
        boutonDEdition(`lieu/etablissement/${e.id}/retirer`, t('ecran.editeur.lieu.etablissement.retirer', { nom }), { geste: 'supprimer', element: e.id }, false, refusDeRetrait(s, e.id)),
        ...boutonsDesCouchages(`lieu/etablissement/${e.id}`, couchagesDeLEtablissement(lieu, e.id, s.catalogue) ?? [], (c) => ('ajouter' in c ? { geste: 'ajouterCouchage', etablissement: e.id, couchage: c.ajouter } : { geste: 'retirerCouchage', etablissement: e.id, couchage: c.retirer })),
        ...elementsDuTirage(s, `lieu/etablissement/${e.id}/tirage`, e.id),
        ...identifiantsDesElements('offre', (e.offres ?? []).map((o) => o.id), (id) => t('ecran.editeur.offre.identifier', { id }), e.id),
      ];
    }),
    ...identifiantsDesElements('siege', (lieu.gouvernement?.sieges ?? []).map((x) => x.id), (id) => t('ecran.editeur.siege.identifier', { id })),
    choix('lieu/etablissement/ajouter', t('ecran.editeur.lieu.etablissement.ajouter'), types.map((sv) => boutonDEdition(`lieu/etablissement/ajouter/${sv.id}`, sv.label, { geste: 'ajouterEtablissement', kind: sv.id })), 'liste'),
  ];
}

/** Les éléments propres d'une entrée du registre `registre` du narratif à sous-entrées (`SOUS_ENTREES`), de donnée
 *  `donnee`, dans la session `s` : pour chacune de ses familles dont la sous-collection est présente, de chacune de ses
 *  sous-entrées, le formulaire qui change son identifiant (`identifiantsDesElements`, `renommerElement`) et le bouton
 *  qui la retire (`{ geste: 'supprimer', element }`), refusé avec sa raison (`refusDeRetrait`) ; la sous-entrée neuve
 *  s'ajoute au formulaire de sa sous-collection (`ajoutAuRangNeuf`). #3606 B8 */
function sousEntreesDuRegistre<R extends keyof typeof SOUS_ENTREES>(registre: R) {
  return (s: SessionDEdition, donnee: DonneeDuPorteur[R]): (Choix | Ligne | Bouton | Formulaire)[] => SOUS_ENTREES[registre]!.flatMap(({ chemin, famille }) => {
    const texte = (suffixe: string) => `ecran.editeur.sousEntree.${famille}.${suffixe}` as MsgKey;
    const elements = auChemin(donnee, chemin) as readonly { id: string }[] | undefined;
    if (!elements) return [];
    return [
      ...elements.flatMap(({ id }) => [
        ...identifiantsDesElements(famille, [id], (el) => t(texte('identifier'), { id: el })),
        boutonDEdition(`${famille}/${id}/supprimer`, t(texte('supprimer'), { id }), { geste: 'supprimer', element: id }, false, refusDeRetrait(s, id)),
      ]),
    ];
  });
}

/** Les éléments propres d'un état du narratif `etat` de la session `s` : sa forme, chacune de `FORMES_D_ETAT`, la
 *  courante pressée, chacune refusée avec la raison qui refuse de la changer (`refusDeForme`), qui joue `{ geste:
 *  'forme', kind }` ; puis ses sous-entrées (`sousEntreesDuRegistre`). #3606 */
function propresDeLEtat(s: SessionDEdition, etat: DonneeDuPorteur['etats']): (Choix | Ligne | Bouton | Formulaire)[] {
  const refus = refusDeForme(projetEdite(s), etat.id, s.catalogue) ?? null;
  const formes = (Object.keys(FORMES_D_ETAT) as FormeDEtatKind[]).map((kind) => {
    const courante = etat.forme.kind === kind;
    return boutonDEdition(`etat/forme/${kind}`, FORMES_D_ETAT[kind].label, { geste: 'forme', kind }, courante, courante ? null : refus);
  });
  return [choix('etat/forme', t('ecran.editeur.etat.forme'), formes), ...sousEntreesDuRegistre('etats')(s, etat)];
}

/** Les éléments propres d'une région `region` de la carte, dans la session `s` : à plan, « Ouvrir le plan » qui montre
 *  son cadre, ou ce cadre montré, pressé, « Revenir à » son cadre parent (`villesParentesDe`, la carte au monde), qui le montre
 *  (`{ geste: 'cadreMontre', cadre }`), et « Retirer le plan », qui dit jeter son décor (son retrait déclaré) ; sans
 *  plan, « Donner un plan » (`{ geste: 'donnerUnPlan' }`) ; son contour, tracé à l'outil region et glissé à la sélection, qu'il retire (son
 *  retrait déclaré, `retraitsDuPorteur`), ou dit absent. MyEdO/game#5490 MyEdO/game#4277 */
function propresDeLaRegion(s: SessionDEdition, region: DonneeDuPorteur['region']): (Choix | Ligne | Bouton | Formulaire)[] {
  const carte = projetEdite(s).worldMap!;
  const ouvert = s.cadreMontre === region.id;
  const [parent] = villesParentesDe(carte.regions ?? [], region);
  const plan = region.plan
    ? [ouvert
      ? boutonDEdition('region/plan', t('ecran.editeur.region.plan.revenir', { nom: parent?.label ?? (carte.label || carte.id) }), { geste: 'cadreMontre', cadre: parent?.id ?? null }, true)
      : boutonDEdition('region/plan', t('ecran.editeur.region.plan.ouvrir'), { geste: 'cadreMontre', cadre: region.id }, false),
    boutonDEdition('region/plan/retirer', t('ecran.editeur.region.plan.retirer'), { geste: 'valeur', porteur: { sorte: 'region', id: region.id }, chemin: ['plan'] })]
    : [boutonDEdition('region/plan/donner', t('ecran.editeur.region.plan.donner'), { geste: 'donnerUnPlan' })];
  if (!region.contour) return [...plan, ligne('region/contour', t('ecran.editeur.region.sansContour'))];
  return [...plan, boutonDEdition('region/contour/retirer', t('ecran.editeur.region.contour.retirer'), { geste: 'valeur', porteur: { sorte: 'region', id: region.id }, chemin: ['contour'] })];
}

/** Les éléments propres de l'inspecteur d'un porteur qui se liste à la zone Logique (`FORMULAIRES`, `logique`), par
 *  sorte : les nœuds d'un dialogue (`noeudsDuDialogue`), les membres d'une rencontre (`membresDeLaRencontre`), le sens,
 *  les points et la mesure d'une route (`propresDeLaRoute`), le plan et les établissements d'un lieu (`propresDuLieu`), les sous-entrées d'une entrée du narratif
 *  qui en déclare (`sousEntreesDuRegistre`), la forme d'un état et ses sous-entrées (`propresDeLEtat`), la graine d'une
 *  zone semée du décor, en lecture, le plan et le contour d'une région (`propresDeLaRegion`) ; sans entrée, aucun. Un déclencheur, une zone de la carte, s'inspecte comme
 *  elle (`inspecteurDeZone`). */
const PROPRES_DE_LA_LOGIQUE: { readonly [S in SorteDePorteur]?: (s: SessionDEdition, donnee: DonneeDuPorteur[S]) => (Choix | Ligne | Bouton | Formulaire)[] } = {
  etendue: (_s, zone) => (estDeNature(zone.motif, 'seme') ? [ligne('etendue/graine', t('ecran.editeur.decor.graine', { graine: zone.graine }))] : []),
  region: propresDeLaRegion,
  dialogue: noeudsDuDialogue,
  rencontre: membresDeLaRencontre,
  route: propresDeLaRoute,
  lieu: propresDuLieu,
  ...tableTotale(Object.keys(SOUS_ENTREES) as (keyof typeof SOUS_ENTREES)[], (registre) => sousEntreesDuRegistre(registre)),
  etats: propresDeLEtat,
};

/** L'inspecteur du porteur de sorte `sorte` et de donnée `donnee` de la session `s` qui se liste à la zone Logique
 *  (`inspecteurDuPorteur`, ses éléments d'id `<sorte>/…`), ses éléments propres (`PROPRES_DE_LA_LOGIQUE`). */
export function inspecteurDeLaLogique<S extends SorteDePorteur>(
  s: SessionDEdition,
  sorte: S,
  donnee: DonneeDuPorteur[S],
  avecRetrait: boolean,
  branches?: readonly string[],
): (Choix | Ligne | Bouton | Formulaire)[] {
  const propres: ((s: SessionDEdition, donnee: DonneeDuPorteur[S]) => (Choix | Ligne | Bouton | Formulaire)[]) | undefined = PROPRES_DE_LA_LOGIQUE[sorte];
  return inspecteurDuPorteur(s, sorte, { sorte, id: idDuPorteur(accesDe(sorte), donnee, idDeLaSceneEditee(s)) }, propres?.(s, donnee) ?? [], avecRetrait, branches);
}
