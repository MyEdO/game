/** La compagnie de départ, les candidats du relais et leur projet durable. MyEdO/game#5251 ; MyEdO/game#5474 */
import {
  agirAuHameau,
  brouillonDeLaRecrue,
  dotationsDeCarriere,
  HAMEAU,
  idDObjet,
  auxDesDuPlan,
  ilManqueUnDe,
  LOGEMENT_DU_RELAIS,
  lireLaRecrue,
  NOM_DE_VERBE,
  nouveauContenu,
  ouvrirLaPartieDuRoguelite,
  PartieDuRoguelite,
  remiseDuPlanALaRecrue,
  especeDeLaRecrue,
  tirerLaBourse,
  type HerosEnVue,
  type InitialisationDuRecrute,
  type Sejour, humanizeRefus,
} from '../noyau';
import type { Coeur, SaveGame } from '../noyau';
import {
  candidatsAuPalier,
  estUtile,
  identiteDuProfil,
  MUNITIONS,
  OR_INITIAL,
  PROFILS,
  SEMAINE_DE_REPOS,
  type Profil,
} from './valeurs';
import { choisir, enCouronnes, mouvoirLaBourse, noter, prendreUneGraine, tirer } from './outils';
import { armerLaRecrue } from './boutiques';
import { installerLesResidents, SCENES_DE_SEJOUR } from './sejours';
import { poserLesQuetes } from './quete';

export type { Salle } from '../../format';
export type { Sejour };
export type Heros = HerosEnVue;
export type { PartieDuRoguelite } from '../noyau';

/** La partie neuve à la graine `graine`, sous le cœur de règles `coeur` que le joueur a choisi (absent : celui du jeu) :
 *  la compagnie de départ recrutée, le hameau, ses quêtes, ses candidats et ses résidents posés. MyEdO/game#7000 */
export function nouvellePartie(graine: number, coeur?: Coeur): PartieDuRoguelite {
  const e = new PartieDuRoguelite(ouvrirLaPartieDuRoguelite({ graine, scenesDeSejour: SCENES_DE_SEJOUR, coeur }), SEMAINE_DE_REPOS);
  try {
    e.envoyer({ type: NOM_DE_VERBE.creerLaCompagnie, args: ['Candidats du relais'] });
    e.envoyer({ type: NOM_DE_VERBE.poserLeContenuDuProjet, args: [nouveauContenu(graine)] });
    for (const p of compagnieDeDepart(e)) placerUneRecrue(e, p);
    agirAuHameau(e.session, [], HAMEAU);
    poserLesQuetes(e);
    renouvelerLesCandidats(e);
    const refus = installerLesResidents(e);
    if (refus) throw new Error(refus);
    mouvoirLaBourse(e, e.roster, enCouronnes(OR_INITIAL), 1);
    noter(e, 'Quatre aventuriers descendent de la diligence à Grisefosse. Le hameau est en ruines ; tout reste à bâtir.');
    return e;
  } catch (err) {
    e.session.partie.fermer();
    throw err;
  }
}

/** La SaveGame validée par son hôte, avec le contenu de cette partie. */
export function reprendreLaPartie(save: SaveGame): PartieDuRoguelite {
  return new PartieDuRoguelite(ouvrirLaPartieDuRoguelite({ save }), SEMAINE_DE_REPOS);
}

/** La compagnie de départ : le front et le soigneur ouverts au relais 0, puis deux autres carrières sans doublon. */
function compagnieDeDepart(e: PartieDuRoguelite): Profil[] {
  const ouvertes = PROFILS.filter((p) => p.relais === 0);
  const fixes = (['front', 'soigneur'] as const).map((r) => ouvertes.find((p) => p.role === r)!);
  const rng = tirer(e);
  const autres = ouvertes.filter((p) => !fixes.includes(p));
  const premier = choisir(rng, autres);
  return [...fixes, premier, choisir(rng, autres.filter((p) => p !== premier))];
}

function identiteDeLaRecrue(e: PartieDuRoguelite, p: Profil) {
  const espece = especeDeLaRecrue(e.session.partie, prendreUneGraine(e), p.id);
  const rng = tirer(e);
  const { identite: propre } = identiteDuProfil(p, e.etat.catalogue);
  const identite = p.dieux ? { ...propre, talent: { ...propre.talent, spec: choisir(rng, p.dieux) } } : propre;
  return { espece, identite };
}

/** Le brouillon, les dés de sa bourse tombés au Statut du niveau de la recrue (`tirerLaBourse`), ceux de son plan de carrière
 *  (`auxDesDuPlan`), et les dotations choisies entrent dans la compagnie, par la même création du noyau. */
function placerUneRecrue(e: PartieDuRoguelite, p: Profil, compagnie?: string): Heros {
  const { partie } = e.session;
  const engage = partie.leverUneRecrue(() => {
    const { espece, identite } = identiteDeLaRecrue(e, p);
    const graine = prendreUneGraine(e);
    const cree = brouillonDeLaRecrue(partie, graine, p.id, espece, identite, estUtile);
    const brouillon = ilManqueUnDe(cree, p.niveau, e.etat.catalogue) ? partie.leverLeTirage(cree, tirerLaBourse(p.niveau)) : cree;
    const apercu = lireLaRecrue(brouillon, graine, p.id);
    const dotations = dotationsDeCarriere(apercu, p.possessionsDeCarriere ?? [], prendreUneGraine(e), e.etat.catalogue);
    const munitions = new Set(dotations.flatMap(({ ref }) => MUNITIONS[ref.id] ?? []));
    for (const id of munitions) if (!apercu.items?.some((i) => i.trappingId === id) && !dotations.some((d) => d.ref.id === id)) {
      const connu = idDObjet(id);
      if (!connu) throw new Error(`Munition inconnue pour la recrue ${p.id} : ${id}.`);
      dotations.push({ ref: { id: connu } });
    }
    dotations.push(...remiseDuPlanALaRecrue(apercu, dotations, graine));
    const initialisation: InitialisationDuRecrute = {
      dotations,
      designations: (identite.designations ?? []).filter(({ niveau }) => niveau > 1).map(({ niveau, ...ref }) => ({ niveau, ref })),
    };
    const id = e.etat.forgerUnId('hero');
    return auxDesDuPlan({ id, brouillon, niveau: p.niveau, initialisation, plan: p.id }, id, partie.leverLeTirage, e.etat.catalogue);
  });
  const { id } = engage;
  const retour = e.envoyer({ type: NOM_DE_VERBE.recruterLeHeros, args: [engage, compagnie] });
  if (retour.refus) throw new Error(humanizeRefus(retour.refus, e.etat.catalogue));
  const h = e.heros(id);
  if (!h) throw new Error(`La compagnie ne tient pas la recrue ${p.id}.`);
  if (!compagnie || compagnie === e.etat.compagnieDuGroupe) armerLaRecrue(e, h);
  return e.heros(id)!;
}

/** Ajoute un profil à la compagnie du banc d'équilibrage. */
export const recrue = (e: PartieDuRoguelite, p: Profil): Heros => placerUneRecrue(e, p, e.etat.compagnieDuGroupe);

/** Les candidats du relais, tirés en privilégiant les rôles encore absents des candidats. */
export function renouvelerLesCandidats(e: PartieDuRoguelite): void {
  for (const h of e.candidats) e.envoyer({ type: NOM_DE_VERBE.renvoyerLeHeros, args: [h.c.id] });
  const ouvertes = PROFILS.filter((p) => p.relais <= e.niveaux.relais);
  const rng = tirer(e);
  const tires: Profil[] = [];
  for (let i = 0; i < candidatsAuPalier(e.niveaux.relais); i++) {
    const neuves = ouvertes.filter((x) => !tires.some((t) => t.role === x.role));
    const p = choisir(rng, neuves.length ? neuves : ouvertes);
    tires.push(p);
    const candidat = placerUneRecrue(e, p, e.idDesCandidats);
    const { refus } = e.installerLeReserviste(candidat.c.id, LOGEMENT_DU_RELAIS);
    if (refus) throw new Error(humanizeRefus(refus, e.etat.catalogue));
  }
}
