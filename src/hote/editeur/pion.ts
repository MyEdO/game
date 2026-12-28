import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { libelleDAuteur, refLabel as libelleDeRefAuCatalogue } from '../../data/schemas/catalogue/libelles';
import { carriereOuverteA } from '../../data/schemas/catalogue/carrieresAleatoires';
import { levelsForCareer, premierNiveau } from '../../data/schemas/catalogue/porteurs';
import {
  capsDeLaPose,
  ficheDePersonnage,
  fichesDePersonnage,
  assoirALaPlace,
  idDuCorps,
  labelEmplacement,
  lightTones,
  lumiereAllumee,
  seatSlotsOf,
  FIRE_ARCS,
  projetEdite,
  sceneEditee,
  ficheEditee,
  seMetEnUsage,
  objetsDeLInventaire,
  objetDuNarratif,
  objetsInstanciablesDuProjet,
  candidatsDuSlot,
  interditALEspece,
  carriereActuelle,
  designationsDeCarriere,
  dotationsDuPnj,
  emplacementsDeDotation,
  estEmplacementRacine,
  ficheDuCombattant,
  libelleDeLEmplacement,
  libelleDeLaValeur,
  parcoursDe,
  parcoursRetouche,
  refusDuParcours,
  texteDeLaFaute,
  parseRefKey,
  prisParLesAutres,
  refKey,
  skillSlots,
  sousEmplacementActif,
  talentsDuParcours,
  porteurDuProfil,
  valeursDeLEmplacement,
  listesDeSorts,
  sortsImprimes,
  vueDeLaScene,
  libelleDuStatut,
} from '../../noyau/index';
import type { SeatOccupant, GesteDEdition, PatchDEntite, Scene, SessionDEdition, EmplacementDeDotation, ParcoursDeCarriere } from '../../noyau/index';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne } from '../elements';
import { boutonDEdition, formulaireDuPorteur } from './champs';
import { formulaireDuNom, identifiantsDesActions, formulaireDeLaTroupe, elementsDuTirage, couverture } from './formulaires';
import { nomALEcran } from './selection';
import type { ZonesDeLEditeur } from './zones';
import { pionsDuPlacement } from './placement';

/** Les couches de la vue de la scène éditée de `s` (`vueDeLaScene`), dans l'ordre. */
export const couchesDeLaVue = (s: SessionDEdition): number[] => vueDeLaScene(s).layers.map((l) => l.z).sort((a, b) => a - b);

/** La rangée des couches de la vue de la scène éditée de `s`, la couche `z` pressée, chacune jouant `jeu`. */
export const choixDeLaCouche = (s: SessionDEdition, id: string, z: number, jeu: (z: number) => GesteDEdition): Choix =>
  choix(id, t('ecran.editeur.entite.couche'), couchesDeLaVue(s)
    .map((c) => boutonDEdition(`${id}/${c}`, t('ecran.editeur.couche', { z: c }), jeu(c), c === z)));

/** L'inspecteur de l'entité sélectionnée de la session `s` : son nom ; le type d'un décor, la fiche d'un personnage du
 *  bestiaire ; son cap parmi ceux que son type admet (`capsDeLaPose`) ; sa couche ; la lumière, les places et l'identifiant
 *  de chaque action d'un décor ;
 *  le poste d'un emplacement de siège et l'équipage exposé d'une coque ; l'inventaire d'un personnage, son parcours de carrière, son
 *  profil porté, ses sorts, ses rencontres, le formulaire qui en pose une troupe, et son tirage ; les entrées de fiche qu'elle
 *  couvre ; le formulaire tiré du schéma de son type (`formulaireDe`) ; la supprimer. */
export function inspecteurDEntite(s: SessionDEdition, ent: Scene['entities'][number], branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const fiches = fichesDePersonnage(s.catalogue);
  const types = ent.kind === 'prop' ? collectionDuCatalogue('props', s.catalogue) : fiches.some((f) => f.id === ent.creature?.id) ? fiches : [];
  const scene = sceneEditee(s);
  const pose = capsDeLaPose(scene, ent, s.catalogue);
  const caps = pose.caps.map(({ cap: c, refus }) => boutonDEdition(
    `entite/cap/${c}`, t(`ecran.editeur.cap.${c}`), { geste: 'entite', patch: { facing: c } }, c === pose.tenu, refus,
  ));
  return [
    formulaireDuNom(ent.label, true),
    ...(types.length ? [choix('entite/type', t(ent.kind === 'prop' ? 'ecran.editeur.entite.type' : 'ecran.editeur.entite.fiche'),
      types.map((o) => boutonDEdition(`entite/type/${o.id}`, o.label, { geste: 'entite', patch: { ref: o.id } }, idDuCorps(ent) === o.id)), 'liste')] : []),
    choix('entite/cap', t('ecran.editeur.entite.cap'), caps),
    choixDeLaCouche(s, 'entite/couche', ent.z ?? 0, (z) => ({ geste: 'entite', patch: { z } })),
    ...(ent.kind === 'prop' ? [...lumiere(ent, s.catalogue), ...places(s, ent), ...identifiantsDesActions(ent)] : []),
    ...(ent.postes?.length ? poste(s, ent, ent.postes[0]) : []),
    ...(ent.postes?.length || ent.vehicule
      ? equipe(s, ent, 'equipage', ent.crewIds ?? [], (crewIds) => ({ geste: 'entite', patch: { crewIds } }))
      : []),
    ...(ent.kind === 'personnage' ? [...inventaire(s, ent), ...carrieres(s, ent), ...profilDeLEntite(s, ent), ...sorts(s, ent), ...rencontres(s, ent), formulaireDeLaTroupe(), ...elementsDuTirage(s, 'tirage')] : []),
    ...couverture(s, 'entite/couvre', ent.couvre, (couvre) => ({ geste: 'entite', patch: { couvre } })),
    ...formulaireDuPorteur(s, { sorte: 'entite', id: ent.id }, ent, branches),
    retirerLEntite(),
  ];
}

/** Le pas du rayon d'une lumière, en mètres, et son plancher (`light.radiusM`). */
const PAS_DE_RAYON = 1;

/** La lumière du décor `ent` : l'allumer ou l'éteindre ; allumée, son rayon et son ton. */
function lumiere(ent: Scene['entities'][number], cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const l = lumiereAllumee(ent, cat);
  const allumer = boutonDEdition('lumiere', t('ecran.editeur.lumiere'), { geste: 'entite', patch: { light: ent.light ? null : l } }, !!ent.light);
  if (!ent.light) return [allumer];
  const heritee = ent.light.radiusM === undefined ? null : { radiusM: ent.light.radiusM };
  const rayon = (r: number) => ({ geste: 'entite' as const, patch: { light: { ...l, radiusM: r } } });
  return [
    allumer,
    ligne('lumiere/rayon', t('ecran.editeur.lumiere.rayon', { m: l.radiusM })),
    boutonDEdition('lumiere/moins', t('ecran.editeur.lumiere.moins'), rayon(l.radiusM - PAS_DE_RAYON), false, l.radiusM - PAS_DE_RAYON < PAS_DE_RAYON ? t('ecran.editeur.lumiere.plancher') : null),
    boutonDEdition('lumiere/plus', t('ecran.editeur.lumiere.plus'), rayon(l.radiusM + PAS_DE_RAYON)),
    choix('lumiere/ton', t('ecran.editeur.lumiere.ton'), [
      boutonDEdition('lumiere/ton/herite', t('ecran.editeur.lumiere.ton.herite'), { geste: 'entite', patch: { light: heritee } }, l.tone === undefined),
      ...lightTones.map((ton) => boutonDEdition(`lumiere/ton/${ton.id}`, ton.label, { geste: 'entite', patch: { light: { ...ent.light, tone: ton.id } } }, l.tone === ton.id)),
    ], 'liste'),
  ];
}

/** Les personnages de la scène éditée de `s` hors de l'entité `ent`. */
const personnagesHors = (s: SessionDEdition, ent: Scene['entities'][number]) =>
  sceneEditee(s).entities.filter((e) => e.kind === 'personnage' && e.id !== ent.id);

/** Le libellé de chaque équipe d'une entité, et sa consigne sans personnage à y mettre. */
const EQUIPES = {
  equipage: ['ecran.editeur.equipage', 'ecran.editeur.equipage.aucun'],
  'poste/servants': ['ecran.editeur.poste.servants', 'ecran.editeur.poste.servants.aucun'],
} as const;

/** L'équipe `ids` de l'entité `ent` de la session `s` sous l'id `id` : chaque personnage de la scène hors d'elle, pressé
 *  s'il en est, qui l'y ajoute à la fin ou l'en retire (`jeu`) ; sans personnage, la consigne d'en poser. */
function equipe(s: SessionDEdition, ent: Scene['entities'][number], id: keyof typeof EQUIPES, ids: readonly string[], jeu: (ids: string[]) => GesteDEdition): (Choix | Ligne)[] {
  const candidats = personnagesHors(s, ent);
  const [libelle, aucun] = EQUIPES[id];
  if (!candidats.length) return [ligne(id, t(aucun))];
  return [choix(id, t(libelle), candidats.map((c) => {
    const a = ids.includes(c.id);
    return boutonDEdition(`${id}/${c.id}`, nomALEcran(s, c), jeu(a ? ids.filter((i) => i !== c.id) : [...ids, c.id]), a);
  }))];
}

/** Les clés d'un occupant de place, sa nature en tête. */
const cleDeLOccupant = (o: SeatOccupant): string => (o.kind === 'groupe' ? `heros-${o.rang}` : o.entityId.id);

/** Le rang le plus haut qu'assied une place de `scene`, 0 sans emplacement du groupe assis. */
const rangLePlusHaut = (scene: Scene): number =>
  Math.max(0, ...Object.values(scene.seatAssignments ?? {}).flatMap((tenues) => Object.values(tenues).map((o) => (o?.kind === 'groupe' ? o.rang : 0))));

/** L'assise du décor `ent` de la session `s` : l'ouvrir au jeu ; chacune des places que son type porte, tenue par
 *  personne, par un personnage de la scène ou par un emplacement du groupe, chaque occupant refusé avec sa raison. Les
 *  emplacements offerts vont de « Héros 1 » au rang qui suit le plus haut que la scène assied : le document ne connaît
 *  pas le jeu qui le jouera (#5250). */
function places(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Bouton)[] {
  const scene = sceneEditee(s);
  const slots = seatSlotsOf(scene, ent.id, s.catalogue);
  if (!slots.length) return [];
  const tenues = scene.seatAssignments?.[ent.id] ?? {};
  const occupants: { occupant: SeatOccupant; nom: string }[] = [
    ...scene.entities.filter((e) => e.kind === 'personnage').map((e) => ({ occupant: { kind: 'entite' as const, entityId: { id: e.id } }, nom: nomALEcran(s, e) })),
    ...Array.from({ length: rangLePlusHaut(scene) + 1 }, (_, i) => ({ occupant: { kind: 'groupe' as const, rang: i + 1 }, nom: labelEmplacement(i + 1) })),
  ];
  return [
    boutonDEdition('assise', t('ecran.editeur.assise'), { geste: 'entite', patch: { assise: !ent.usable?.assise } }, !!ent.usable?.assise),
    ...slots.map(({ slotId }) => {
      const tenant = tenues[slotId];
      const id = `place/${slotId}`;
      return choix(id, t('ecran.editeur.place', { place: slotId }), [
        boutonDEdition(`${id}/personne`, t('ecran.editeur.place.personne'), { geste: 'place', place: slotId, occupant: null }, !tenant),
        ...occupants.map(({ occupant, nom }) => {
          const tient = !!tenant && cleDeLOccupant(tenant) === cleDeLOccupant(occupant);
          const res = tient ? null : assoirALaPlace(scene, ent.id, slotId, occupant, s.catalogue);
          return boutonDEdition(`${id}/${cleDeLOccupant(occupant)}`, nom, { geste: 'place', place: slotId, occupant }, tient,
            res && !res.ok ? t(`ecran.editeur.place.refus.${res.reason}`) : null);
        }),
      ], 'liste');
    }),
  ];
}

/** Le poste de l'emplacement de siège `ent` de la session `s` : son engin, son arc (omni ou l'un des quatre), ses
 *  servants, et parmi eux le chef de pièce, en tête. */
function poste(s: SessionDEdition, ent: Scene['entities'][number], p: NonNullable<Scene['entities'][number]['postes']>[number]): (Choix | Ligne)[] {
  const servants = p.crewIds ?? [];
  const parId = new Map(sceneEditee(s).entities.map((e) => [e.id, e]));
  const nom = (id: string) => { const e = parId.get(id); return e ? nomALEcran(s, e) : id; };
  return [
    choix('poste/engin', t('ecran.editeur.poste.engin'), collectionDuCatalogue('siegeEngines', s.catalogue).map((e) => boutonDEdition(`poste/engin/${e.id}`, libelleDAuteur(e, s.catalogue), { geste: 'poste', patch: { engin: e.id } }, p.engin.id === e.id)), 'liste'),
    choix('poste/arc', t('ecran.editeur.poste.arc'), [
      boutonDEdition('poste/arc/omni', t('ecran.editeur.poste.arc.omni'), { geste: 'poste', patch: { arc: null } }, !p.side),
      ...FIRE_ARCS.map((a) => boutonDEdition(`poste/arc/${a}`, t(`ecran.editeur.poste.arc.${a}`), { geste: 'poste', patch: { arc: a } }, p.side === a)),
    ]),
    ...equipe(s, ent, 'poste/servants', servants, (ids) => ({ geste: 'poste', patch: { servants: ids } })),
    ...(servants.length ? [choix('poste/chef', t('ecran.editeur.poste.chef'), servants.map((id) =>
      boutonDEdition(`poste/chef/${id}`, nom(id), { geste: 'poste', patch: { servants: [id, ...servants.filter((i) => i !== id)] } }, servants[0] === id)))] : []),
  ];
}

/** L'inventaire du personnage `ent` : chaque objet, par son id, à retirer et, s'il se porte (`seMetEnUsage`), porté ou
 *  non ; ou la ligne qui dit qu'il n'en a aucun ; puis, en liste, chaque objet du projet (`objetsInstanciablesDuProjet`)
 *  qu'il n'a pas, à y ajouter. Chaque bouton écrit son intention sur l'objet (`inventaireApres`). */
function inventaire(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Ligne)[] {
  const { narratif } = projetEdite(s);
  const objets = ent.inventaire ?? {};
  const resolveTrapping = objetDuNarratif(narratif, s.catalogue);
  const instances = new Map(objetsDeLInventaire(objets, String, undefined, resolveTrapping, undefined, s.catalogue).map((objet) => [objet.uid, objet]));
  const ids = Object.keys(objets);
  const ecrire = (objet: NonNullable<PatchDEntite['objet']>): GesteDEdition => ({ geste: 'entite', patch: { objet } });
  return [
    ...(ids.length
      ? ids.map((trappingId) => {
        const objet = instances.get(trappingId);
        const id = `inventaire/${trappingId}`;
        return choix(id, objet?.label ?? resolveTrapping(trappingId)?.label ?? trappingId, [
          ...(objet && seMetEnUsage(objet, resolveTrapping, s.catalogue) ? [boutonDEdition(`${id}/porte`, t('ecran.editeur.inventaire.porte'), ecrire({ porter: trappingId }), objet.equipped)] : []),
          boutonDEdition(`${id}/retirer`, t('ecran.editeur.inventaire.retirer'), ecrire({ retirer: trappingId })),
        ]);
      })
      : [ligne('inventaire', t('ecran.editeur.inventaire.aucun'))]),
    choix('inventaire/ajouter', t('ecran.editeur.inventaire.ajouter'),
      objetsInstanciablesDuProjet(narratif, s.catalogue).filter((tr) => !(tr.id in objets)).map((tr) => boutonDEdition(`inventaire/ajouter/${tr.id}`, tr.label, ecrire({ ajouter: tr.id }))), 'liste'),
  ];
}

/** Le parcours de carrière du personnage `ent`, s'il part d'une fiche du catalogue de la session `s`
 *  (`ficheDePersonnage`, EDO 11 l.19), au porteur de son profil : chaque carrière, la dernière actuelle, à son Niveau
 *  ou à retirer ; les Talents choisis de chacun de ses Niveaux atteints ; la Compétence de chacun de ses emplacements à
 *  choix ; une carrière à ajouter, qui devient l'actuelle, parmi celles qu'ouvre l'espèce de naissance de la fiche quand elle
 *  en a une (`carriereOuverteA`, ADE3 68 l.5), qui n'offre ni Compétence ni Talent interdit à cette espèce (`interditALEspece`) ; chaque emplacement de dotation de l'actuelle, l'emplacement
 *  de la branche choisie dessous. Ce que l'auteur ne choisit pas se tire au spawn (« Tiré »).
 *  Chaque bouton écrit le parcours entier, retouché (`parcoursRetouche`) ; fermé, celui qui laisserait une carrière avant
 *  le rang de celle qu'elle prolonge (`refusDuParcours`, #7492). */
function carrieres(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Ligne | Bouton)[] {
  const cat = s.catalogue;
  const fiche = ficheDePersonnage(ent.creature?.id, cat);
  if (ent.statblock || ent.presetId || !fiche) return [];
  const p: ParcoursDeCarriere = parcoursDe(ent) ?? { carrieres: {} };
  const porteur = porteurDuProfil(fiche, cat);
  const espece = entreeDe('species', fiche.especeDeNaissance?.id, cat);
  const permis = (quoi: 'skill' | 'talent') => (k: string): boolean => !interditALEspece({ species: espece?.id }, quoi, parseRefKey(k), cat);
  const ecrire = (q: ParcoursDeCarriere): GesteDEdition => ({ geste: 'entite', patch: { parcours: parcoursRetouche(q, porteur, cat) } });
  const actuelle = carriereActuelle(p);
  const refusDeTenue = ent.appearance?.tenue ? t('ecran.editeur.carriere.tenue') : null;
  const tiree = (id: string, choisi: boolean, jeu: GesteDEdition) => boutonDEdition(`${id}/tiree`, t('ecran.editeur.carriere.tiree'), jeu, choisi);
  const parTalents = talentsDuParcours(p, cat).niveaux;
  const refusDuRang = (carrieres: ParcoursDeCarriere['carrieres']): string | null => {
    const faute = refusDuParcours({ carrieres }, porteur, cat);
    const nom = (id: string) => entreeDe('careers', id, cat)?.label ?? id;
    return faute?.motif === 'parcoursCarriereAProlonger' ? texteDeLaFaute({ ...faute, carriere: nom(faute.carriere), prolongee: nom(faute.prolongee) }) : null;
  };
  const etapes = Object.entries(p.carrieres).flatMap(([id, niveau]) => {
    const levels = levelsForCareer(id, cat);
    const cle = `carriere/${id}`;
    const talents = p.talentsDeCarriere?.[id] ?? [];
    const competences = p.competencesDeCarriere?.[id] ?? [];
    const slots = skillSlots(levels, niveau, cat);
    const { designations } = designationsDeCarriere(levels, niveau, competences, cat);
    const sans = <T>(table: Readonly<Record<string, T>> | undefined, cle: string) => Object.fromEntries(Object.entries(table ?? {}).filter(([c]) => c !== cle));
    return [
      choix(cle, t(id === actuelle?.id ? 'ecran.editeur.carriere.actuelle' : 'ecran.editeur.carriere', { carriere: entreeDe('careers', id, cat)!.label }), [
        ...levels.map((l) => {
          const carrieres = { ...p.carrieres, [id]: l.niveau };
          return boutonDEdition(`${cle}/niveau/${l.niveau}`, t('ecran.editeur.carriere.niveau', { n: l.niveau, niveau: l.label }), ecrire({ ...p, carrieres }), l.niveau === niveau, refusDuRang(carrieres));
        }),
        boutonDEdition(`${cle}/retirer`, t('ecran.editeur.carriere.retirer'), ecrire({ ...p, carrieres: sans(p.carrieres, id), ...(id === actuelle?.id ? { dotationsDeCarriere: undefined } : {}) }), false, refusDuRang(sans(p.carrieres, id))),
      ]),
      ...parTalents[id].map(({ niveau: n, offerts }) => choix(`${cle}/talents/${n}`, t('ecran.editeur.carriere.talents', { n }), offerts.filter(permis('talent')).map((k) => {
          const pris = talents.some((r) => refKey(r.id, r.spec) === k);
          const autres = talents.filter((r) => refKey(r.id, r.spec) !== k);
          return boutonDEdition(`${cle}/talents/${n}/${k}`, libelleDeRefAuCatalogue('talents', parseRefKey(k), undefined, cat), ecrire({ ...p, talentsDeCarriere: { ...p.talentsDeCarriere, [id]: pris ? autres : [...talents, parseRefKey(k)] } }), pris);
      }), 'liste')),
      ...slots.filter((sl) => sl.needsChoice).map((sl) => {
        const designee = designations[sl.key];
        const pris = prisParLesAutres(sl, slots, designations);
        const i = competences.findIndex((r) => refKey(r.id, r.spec) === designee);
        const autres = competences.filter((_, j) => j !== i);
        const poser = (refs: typeof competences) => ecrire({ ...p, competencesDeCarriere: { ...p.competencesDeCarriere, [id]: refs } });
        const id_ = `${cle}/competence/${sl.key}`;
        return choix(id_, sl.entry, [
          tiree(id_, !designee, poser(autres)),
          ...candidatsDuSlot(sl, cat).filter(permis('skill')).filter((k) => k === designee || !pris.has(k)).map((k) => boutonDEdition(`${id_}/${k}`, libelleDeRefAuCatalogue('skills', parseRefKey(k), undefined, cat), poser([...autres, parseRefKey(k)]), k === designee)),
        ], 'liste');
      }),
    ];
  });
  const choisis = p.dotationsDeCarriere ?? {};
  const dotation = (e: EmplacementDeDotation): Choix[] => {
    const v = choisis[e.adresse];
    const sous = sousEmplacementActif(e, choisis);
    const id = `carriere/dotation/${e.adresse}`;
    const poser = (x?: number | string) => ecrire({ ...p, dotationsDeCarriere: { ...Object.fromEntries(Object.entries(choisis).filter(([a]) => a !== e.adresse)), ...(x === undefined ? {} : { [e.adresse]: x }) } });
    return [choix(id, libelleDeLEmplacement(e, cat), [
      tiree(id, v === undefined, poser()),
      ...valeursDeLEmplacement(e, porteur, cat).map((x) => boutonDEdition(`${id}/${x}`, libelleDeLaValeur(e, x, cat), poser(x), v === x)),
    ], 'liste'), ...(sous ? dotation(sous) : [])];
  };
  return [
    ...etapes,
    choix('carriere/ajouter', t('ecran.editeur.carriere.ajouter'), collectionDuCatalogue('careers', cat).filter((c) => !(c.id in p.carrieres) && (!espece || carriereOuverteA(c, espece, cat)))
      .map((c) => {
        const carrieres = { ...p.carrieres, [c.id]: garanti(premierNiveau(c.id, cat), c.id, 'premier niveau de la carrière').niveau };
        return boutonDEdition(`carriere/ajouter/${c.id}`, c.label, ecrire({ ...p, carrieres, dotationsDeCarriere: undefined }), false, refusDeTenue ?? (c.prolonge ? refusDuRang(carrieres) : null));
      }), 'liste'),
    ...(actuelle ? emplacementsDeDotation(dotationsDuPnj(actuelle.id, actuelle.niveau, cat)).filter(estEmplacementRacine).flatMap(dotation) : []),
  ];
}

/** Le profil porté du personnage `ent` de la session `s`, s'il porte une fiche (`ficheEditee`, `ficheDuCombattant`) : d'un
 *  PNJ de carrière, ou créé façon PJ (`heros.carrieres`, #5704), le Niveau atteint de sa carrière actuelle et son Statut ; ses Caractéristiques et ses Blessures, ses
 *  Compétences à la valeur de leur Test, ses Talents, ses possessions et ses mentions, une ligne par nature. */
function profilDeLEntite(s: SessionDEdition, ent: Scene['entities'][number]): Ligne[] {
  const scene = sceneEditee(s);
  const porte = ficheEditee(ent, projetEdite(s).narratif, s.catalogue);
  const fiche = porte && ficheDuCombattant(porte, (id) => {
    const e = scene.entities.find((x) => x.id === id);
    return e && nomALEcran(s, e);
  }, s.catalogue);
  if (!fiche) return [];
  const actuelle = carriereActuelle(ent.heros ?? parcoursDe(ent) ?? { carrieres: {} });
  const niveau = actuelle && levelsForCareer(actuelle.id, s.catalogue).find((l) => l.niveau === actuelle.niveau);
  const liste = (cle: 'competences' | 'talents' | 'possessions', elements: string[]) => ligne(`profil/${cle}`, t(`ecran.editeur.profil.${cle}`, { liste: elements.join(', ') || t('ecran.editeur.profil.aucun') }));
  return [
    ...(niveau ? [ligne('profil/statut', t('ecran.editeur.profil.statut', { niveau: niveau.label, statut: libelleDuStatut(niveau.statut) }))] : []),
    ligne('profil/caracteristiques', t('ecran.editeur.profil.caracteristiques', { liste: fiche.caracteristiques.map((c) => `${c.abrege} ${c.valeur}`).join(' · '), blessures: fiche.blessures[1] })),
    liste('competences', fiche.competences.map((c) => `${c.libelle} ${c.valeur}`)),
    liste('talents', fiche.talents.map((x) => (x.fois > 1 ? `${x.libelle} ×${x.fois}` : x.libelle))),
    liste('possessions', fiche.possessions.map((x) => (x.nombre > 1 ? `${x.libelle} (${x.nombre})` : x.libelle))),
    ...fiche.mentions.map((m) => ligne(`profil/mentions/${m.nature}`, t('ecran.editeur.profil.mentions', { nature: m.titre, liste: m.mentions.map((x) => (x.nombre > 1 ? `${x.libelle} (${x.nombre})` : x.libelle)).join(', ') }))),
  ];
}

/** Les sorts du personnage `ent` de la session `s`, lus sur sa fiche (`ficheEditee`), s'il en a une : ceux que son profil
 *  imprime ; sinon, s'il a une liste de sorts (`listesDeSorts`), ses sorts au combat, choisis et tirés (`sortsDuPnj`).
 *  Les sorts choisis s'écrivent au formulaire tiré du schéma (`formulaireDe`). */
function sorts(s: SessionDEdition, ent: Scene['entities'][number]): Ligne[] {
  const fiche = ficheEditee(ent, projetEdite(s).narratif, s.catalogue);
  if (!fiche) return [];
  const liste = (ids: readonly string[]) => ids.map((id) => entreeDe('spells', id, s.catalogue)?.label ?? id).join(', ') || t('ecran.editeur.profil.aucun');
  const imprimes = sortsImprimes(fiche.porteurDeFiche, s.catalogue);
  if (imprimes) return [ligne('sorts/imprimes', t('ecran.editeur.sorts.imprimes', { liste: liste(imprimes) }))];
  return listesDeSorts(fiche, s.catalogue).length ? [ligne('sorts/connus', t('ecran.editeur.sorts.connus', { liste: liste(fiche.spells ?? []) }))] : [];
}

export const retirerLEntite = (libelle = t('ecran.editeur.inspecteur.supprimer')) =>
  boutonDEdition('entite/supprimer', libelle, { geste: 'supprimer' });

/** Le pion choisi de la rencontre `combat` : son nom, son camp, le retirer de la scène. MyEdO/game#6787, MyEdO/game#7507 */
export function inspecteurDuPion(s: SessionDEdition, combat: string | null): ZonesDeLEditeur['editeur.inspecteur'] {
  const pion = pionsDuPlacement(s, combat).find((p) => p.choisi);
  if (!pion) return [];
  const camp = (cle: 'ennemi' | 'allie', libelle: string, presse: boolean) =>
    boutonDEdition(`pion/${cle}`, libelle, { geste: 'membre', patch: { rencontre: combat, camp: cle } }, presse);
  return [
    ligne('pion', pion.nom),
    choix('pion/camp', t('ecran.editeur.placement.camp'), [
      camp('ennemi', t('ecran.editeur.placement.adversaire'), pion.camp === 'ennemi'), camp('allie', t('ecran.editeur.rencontre.allie'), pion.camp === 'heros'),
    ]),
    retirerLEntite(t('ecran.editeur.inspecteur.retirer')),
  ];
}

/** Les rencontres du personnage `ent` de la session `s` : dans chacune, enrôlé ou non, ennemi ou allié, piloté par l'IA
 *  s'il est allié ; l'enrôler dans une rencontre neuve. */
export function rencontres(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Bouton)[] {
  return [
    ...sceneEditee(s).encounters.map((enc) => {
      const m = enc.members?.find((mm) => mm.entityId.id === ent.id);
      const membre = (patch: Omit<Extract<GesteDEdition, { geste: 'membre' }>['patch'], 'rencontre'>): GesteDEdition => ({ geste: 'membre', patch: { rencontre: enc.id, ...patch } });
      const id = `rencontre/${enc.id}`;
      return choix(id, t('ecran.editeur.rencontre', { id: enc.id }), [
        boutonDEdition(`${id}/enrole`, t('ecran.editeur.rencontre.enrole'), membre({ enrole: !m }), !!m),
        ...(m ? [
          boutonDEdition(`${id}/ennemi`, t('ecran.editeur.rencontre.ennemi'), membre({ camp: 'ennemi' }), m.side !== 'allie'),
          boutonDEdition(`${id}/allie`, t('ecran.editeur.rencontre.allie'), membre({ camp: 'allie' }), m.side === 'allie'),
        ] : []),
        ...(m?.side === 'allie' ? [boutonDEdition(`${id}/ia`, t('ecran.editeur.rencontre.ia'), membre({ ia: !m.ai }), !!m.ai)] : []),
      ]);
    }),
    boutonDEdition('rencontre/neuve', t('ecran.editeur.rencontre.neuve'), { geste: 'membre', patch: { rencontre: null, enrole: true } }),
  ];
}

/** L'inspecteur de l'entrée sélectionnée de la session `s` : son nom, sa couche ; la supprimer. */
export function inspecteurDEntree(s: SessionDEdition, entree: { nom: string; z: number }): (Choix | Bouton | Formulaire)[] {
  return [
    formulaireDuNom(entree.nom, false),
    choixDeLaCouche(s, 'entree/couche', entree.z, (z) => ({ geste: 'entree', z })),
    boutonDEdition('entree/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }),
  ];
}
