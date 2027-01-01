/**
 * LE LIEU À TENIR, EN VUE (MyEdO/game#7672) : ce que le groupe voit et ordonne aux hommes du lieu où il se tient, ses troupes par
 * poste et celles de ses rangs, ses travaux de défense, ses constructions, ses chefs, l'humeur de ses habitants. Les refus et les prix sont ceux des
 * verbes que ses gestes jouent. Lecteur PUR.
 */
import type { Compagnie, Jeu } from './etat';
import { constructionsEnVue } from './chantierDuLieu';
import { enceinteDuLieu } from './constructionsDuLieu';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { IdDeChef } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { MapPlace } from './worldMap';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Id } from '../data/schemas/grammaire/ref';
import { collectionDuCatalogue, regle } from '../data/schemas/catalogue/catalogue';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { testValue } from '../engine/skills';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { nombreDHommes, POSTES_DU_LIEU, troupesDe, type HommeDuLieu, type PosteDuLieu } from '../engine/effectifs';
import {
  etatDeLaJauge,
  facteurDeLaJauge,
  jaugeDuCatalogue,
  jaugesDuPorteur,
  palierDeLaJauge,
  passifsDuPalier,
  type FacteurDeJauge,
  type Jauge,
} from '../engine/jauges';
import { nomDe } from '../engine/nom';
import { estimeDuChef, loyauteDuChef } from '../engine/vieDeChef';
import { totalDuDe, totalSigne, type EffetSigne } from '../engine/dice';
import { tenueDuNoeud } from './carteEnVue';
import { compagnieParId, designeLaCompagnie, effectifDeLaCompagnie } from './compagnies';
import {
  epreuveDeParole,
  hommesDeLAppel,
  partiraientAvec,
  posteSuperieur,
  presentPour,
  prixDuChef,
  refusDeTraiter,
  seigneurDe,
  type GesteEnversUnChef,
} from './chefs';
import { posteDuHeros, refusDePrendreLePoste } from './chefsDePoste';
import { chefDuPoste, commandeLePoste, equipesDuLieu, hommesDuLieuEntier, refusDAffecter, tenantEnPersonne, type Affectation } from './garde';
import { facteursAttendus, indemniteDuLieu, refusDIndemniser } from './humeurDesLieux';
import { soldeDuJour } from './soldeDesTroupes';
import { puissanceDesTravaux } from './travauxDuLieu';
import { seFaitAuLieu, type TravailDuLieu } from './recoltes';
import { chefDeLaCompagnie, chefsLoyaux, leChef, lesChefs, type RefDeChef } from './viesDesChefs';
import { nomEnVue } from './visionDuGroupe';
import { placeById, regionDe } from './worldMap';

type Partie = Jeu & CatalogueDeLaPartie;

/** Ce que le joueur compose au lieu avant de l'ordonner : la troupe (`TroupeEnVue.id`), celles de ses rangs comprises, le nombre
 *  d'hommes, le travail, le chef qu'il regarde (`IdDeChef`). */
export interface CompositionAuLieu { troupe?: string; hommes?: number; travail?: string; chef?: string }

/** Des hommes d'un même poste et d'un même profil, au lieu, ou dans les rangs du groupe (`enRang`). */
interface TroupeEnVue { id: string; homme: HommeDuLieu; profil: string; nombre: number; enRang: boolean }

const troupes = (s: Partie, effectif: MapPlace['effectif'], enRang: boolean): TroupeEnVue[] => troupesDe(effectif).map(({ nombre, ...homme }) => ({
  id: `${enRang ? 'rangs' : 'poste'}/${homme.poste}/${homme.id}`, homme, profil: refLabel('creatures', { id: homme.id }, undefined, s.catalogue), nombre, enRang,
}));

const geste = (verbe: GesteDuNoyau['verbe'], args: unknown[], refus: RaisonDuRefus | null): GesteFermable => ({ geste: { verbe, args } as GesteDuNoyau, refus });

/** Le chef du poste `poste` : son nom (`null` : la place est vacante, depuis `jours` jours, son dernier chef `mort` ou parti), le héros qu'il est, sa créature. */
function titulaireEnVue(s: Partie, lieu: IdDeLieu, poste: PosteDuLieu) {
  const chef = chefDuPoste(s, lieu, poste);
  if (!chef) return null;
  const vacant = chef.vacantDepuis;
  return {
    heros: chef.heros?.id, profil: chef.id as string | undefined,
    nom: vacant === undefined ? (chef.heros && nomEnVue(s, chef.heros.id)) ?? chef.nom ?? refLabel('creatures', { id: chef.id }, undefined, s.catalogue) : null,
    mort: chef.mort === true, jours: vacant === undefined ? 0 : dayIndex(s.gameTime) - dayIndex(vacant),
  };
}

/** Les hommes que le groupe fait passer entre le lieu et ses rangs. */
function mouvement(s: Partie, lieu: IdDeLieu, auLieu: readonly TroupeEnVue[], enRang: readonly TroupeEnVue[], { troupe: id, hommes }: CompositionAuLieu) {
  const troupe = [...auLieu, ...enRang].find((t) => t.id === id) ?? auLieu[0] ?? enRang[0];
  if (!troupe) return null;
  const { homme } = troupe;
  const aLui = auLieu.find((t) => t.homme.poste === homme.poste && t.homme.id === homme.id);
  const deSonProfil = enRang.filter((t) => t.homme.id === homme.id);
  const auRang = troupe.enRang ? troupe : deSonProfil.find((t) => t.homme.poste === homme.poste) ?? deSonProfil[0];
  const max = Math.max(1, troupe.enRang ? troupe.nombre : Math.max(troupe.nombre, auRang?.nombre ?? 0));
  const nombre = Math.min(hommes ?? 1, max);
  const affecter = (de: Affectation['de'], vers: Affectation['vers']) => {
    const a: Affectation = { profil: homme.id, nombre, de, vers };
    return geste('affecterDesHommes', [s.compagnieDuGroupe, a], refusDAffecter(s, s.compagnieDuGroupe, a));
  };
  const cout = (n: number) => soldeDuJour({ effectif: { [homme.poste]: [{ id: homme.id, count: n }] } }, s.catalogue);
  return {
    troupe, hommes: nombre, max, restent: Math.max(0, (aLui?.nombre ?? 0) - nombre), sansRang: !auRang,
    solde: regle('cout-de-la-guerre', s.catalogue) ? { total: cout(nombre), parHomme: cout(1) } : null,
    mobiliser: affecter({ lieu, poste: homme.poste }, { poste: homme.poste }),
    laisser: affecter({ poste: auRang?.homme.poste ?? homme.poste }, { lieu, poste: homme.poste }),
  };
}

/** Ce que rend une récolte (`TravailDuLieu.recolte`) de `journees` journées : son fret, ou le ravitaillement que vaut une équipe de `bras` hommes. */
const recolteEnVue = (s: Partie, { cargo: fret, ravitaillement = 0 }: NonNullable<TravailDuLieu['recolte']>, journees: number) => (fret
  ? { sorte: 'fret' as const, enc: fret.enc, nom: refLabel('cargoes', fret.cargo, undefined, s.catalogue) }
  : { sorte: 'ravitaillement' as const, n: ravitaillement, bras: Math.ceil(journees / joursParSemaine(catalogueDu(s))) });

/** Les travaux qui se font au lieu `place` (`seFaitAuLieu`), et l'équipe `hommes` de la troupe `troupe` qui s'y compose. EERC 103 l.11-41 ; Lustria 88 l.19 */
function travaux(s: Partie, place: MapPlace, siennes: readonly TroupeEnVue[], { troupe: id, hommes, travail }: CompositionAuLieu) {
  const troupe = siennes.find((t) => t.id === id) ?? siennes[0];
  const offerts = collectionDuCatalogue('massBattleTravaux', s.catalogue).filter((x) => seFaitAuLieu(s, place, x));
  if (!offerts.length || !troupe) return null;
  const { homme } = troupe;
  const chantiers = s.postesDesLieux[place.id]?.travaux ?? {};
  const catalogue = offerts.map((x) => {
    const { journees = 0, equipe } = chantiers[x.id] ?? {};
    const auTravail = troupesDe(equipe).find((t) => t.poste === homme.poste && t.id === homme.id)?.nombre ?? 0;
    return { ...x, faites: journees, reste: x.journees - journees, equipe: nombreDHommes(equipe), auTravail };
  });
  const ouverts = catalogue.filter((x) => x.reste > 0);
  const choisi = ouverts.find((x) => x.id === travail) ?? ouverts.find((x) => x.auTravail > 0) ?? ouverts[0];
  const auPoste = troupesDe(place.effectif).find((t) => t.poste === homme.poste && t.id === homme.id)?.nombre ?? 0;
  /** D'où viennent les hommes du travail `x` : leur poste, ou, vide, l'autre travail qui en occupe le plus. */
  const releve = (x: typeof catalogue[number]) => [...catalogue].sort((a, b) => b.auTravail - a.auTravail).find((autre) => !auPoste && autre !== x && autre.auTravail > 0);
  const affecter = (x: typeof catalogue[number], cible: number): GesteFermable => {
    const ecart = cible - x.auTravail, quitte = releve(x);
    const poste = { lieu: place.id, poste: homme.poste }, auTravail = (id: string) => ({ ...poste, travail: id as Id<'travail'> }), chantier = auTravail(x.id);
    const [de, vers] = ecart < 0 ? [chantier, poste] : [quitte ? auTravail(quitte.id) : poste, chantier];
    const a: Affectation = { profil: homme.id, nombre: Math.abs(ecart), de, vers };
    return geste('affecterDesHommes', [s.compagnieDuGroupe, a], refusDAffecter(s, s.compagnieDuGroupe, a));
  };
  const max = choisi ? Math.max(choisi.auTravail, Math.min(choisi.auTravail + (releve(choisi)?.auTravail ?? auPoste), (choisi.parJour ?? Infinity) - (choisi.equipe - choisi.auTravail))) : 0;
  const cible = choisi ? Math.min(hommes ?? Math.max(1, choisi.auTravail), max) : 0;
  const ecart = choisi ? cible - choisi.auTravail : 0;
  const equipe = choisi ? Math.min(choisi.equipe + ecart, choisi.parJour ?? Infinity) : 0;
  return {
    troupe, puissance: enceinteDuLieu(s, place) === undefined ? null : puissanceDesTravaux(s, place.id), ecart,
    ouvrages: catalogue.map((x) => {
      const facteur = x.mecontente && facteurDeLaJauge(jaugeDuCatalogue(x.mecontente.jauge.id, s.catalogue), x.mecontente.facteur.id);
      return {
        id: x.id, nom: x.label, ouvrage: x.ouvrage, icone: x.icon, faites: x.faites, journees: x.journees, reste: x.reste, parJour: x.parJour ?? null, puissance: x.puissance ?? null,
        recolte: x.recolte ? recolteEnVue(s, x.recolte, x.journees) : null,
        mecontente: x.mecontente && facteur ? { jauge: refLabel('jauges', x.mecontente.jauge, undefined, s.catalogue), effet: facteur.effet } : null,
        choisi: x === choisi, affecter: affecter(x, x === choisi ? cible : x.auTravail + 1),
      };
    }),
    hommes: cible, max, equipe, jours: choisi && equipe > 0 && !choisi.recolte?.ravitaillement ? Math.ceil(choisi.reste / equipe) : null,
  };
}

/** Ce que vit le chef `ref`, que désigne `id`, et ce que le groupe peut en faire là où il se tient : seigneur du chef, le promouvoir et le relever ; sinon le débaucher, s'il est prêt à
 *  partir. Seul le chef d'un poste donne des hommes. MyEdO/game#7711 */
function vieEnVue(s: Partie, ref: RefDeChef, id: IdDeChef) {
  const { compagnieDuGroupe: groupe, catalogue } = s;
  const { nom, vie } = leChef(s, ref)!;
  const envers = (g: GesteEnversUnChef) => geste('traiterAvecLeChef', [groupe, id, g], refusDeTraiter(s, groupe, id, g));
  const parler = envers('parler');
  const epreuve = parler.refus ? undefined : epreuveDeParole(s, groupe, id, nom);
  const aLui = seigneurDe(s, compagnieParId(s, groupe)!, ref);
  const debaucher = envers('debaucher');
  const superieur = posteSuperieur(s, ref);
  return {
    caractere: vie?.caractere ?? null, loyaute: loyauteDuChef(vie, catalogue), estime: estimeDuChef(vie, groupe, catalogue),
    souvenirs: (vie?.souvenirs ?? []).map(({ jauge, facteur, effet }) => ({ nom: facteurDeLaJauge(jaugeDuCatalogue(jauge, catalogue), facteur).label, effet })),
    parler: { ...parler, chance: epreuve?.target ?? null, difficulte: epreuve?.difficulty ?? null, test: testSkillLabel(epreuve?.teste ?? {}, catalogue) ?? null },
    present: { ...envers('present'), prix: presentPour(s, ref) },
    appel: 'poste' in ref ? { ...envers('appel'), hommes: hommesDeLAppel(s, ref) } : null,
    debaucher: aLui || debaucher.refus?.motif === 'chefLoyal' || debaucher.refus?.motif === 'sonPropreCamp' ? null : { ...debaucher, prix: prixDuChef(s, ref) },
    promouvoir: aLui ? { ...envers('promouvoir'), vers: superieur ?? null } : null,
    relever: aLui ? { ...envers('relever'), partiraient: partiraientAvec(s, ref) } : null,
  };
}

/** Les chefs des postes du lieu et des compagnies qui s'y tiennent, celui que l'on regarde, sa vie, ceux qui peuvent prendre une place vacante, le meilleur au Commandement d'abord, et le héros du groupe qui peut quitter la sienne. */
function commandement(s: Partie, place: MapPlace, { chef: choisi }: CompositionAuLieu) {
  const { compagnieDuGroupe: groupe } = s;
  const tous = hommesDuLieuEntier(s, place.id);
  const vivant = (ref: RefDeChef, id: IdDeChef) => (chefsLoyaux(s) && leChef(s, ref) ? vieEnVue(s, ref, id) : null);
  const postes = POSTES_DU_LIEU.flatMap((poste) => {
    const chef = titulaireEnVue(s, place.id, poste);
    return chef ? [{ id: poste as IdDeChef, poste, compagnie: null, chef, hommes: nombreDHommes(tous, poste), vie: vivant({ lieu: place.id, poste }, poste) }] : [];
  });
  const compagnies = lesChefs(s).flatMap((ref) => {
    if ('poste' in ref || compagnieParId(s, ref.compagnie)?.position?.lieu !== place.id) return [];
    const vie = vivant(ref, ref.compagnie);
    return vie ? [{ id: ref.compagnie as IdDeChef, poste: null, compagnie: dataLabel(designeLaCompagnie(s, ref.compagnie).nom), chef: { heros: chefDeLaCompagnie(compagnieParId(s, ref.compagnie)!)?.id, profil: undefined, nom: leChef(s, ref)!.nom, mort: false, jours: 0 }, hommes: 0, vie }] : [];
  });
  const chefs = [...postes, ...compagnies];
  const vu = chefs.find((c) => c.id === choisi) ?? chefs[0];
  if (!vu) return null;
  const siens = effectifDeLaCompagnie(s, groupe).filter((h) => !h.dead);
  const libres = siens.filter((h) => !posteDuHeros(s, h.id));
  const membres = libres.length ? libres : siens;
  const auCommandement = new Map(membres.map((h) => [h, testValue(h, { skill: { id: 'commandement' } }, undefined, s.catalogue)]));
  const candidats = [...membres].sort((a, b) => auCommandement.get(b)! - auCommandement.get(a)!);
  const enPoste = postes.filter((p) => siens.some((h) => h.id === p.chef.heros));
  const sortant = (enPoste.find((p) => p === vu) ?? enPoste[0])?.chef.heros;
  return {
    chefs, vu,
    prendre: vu.poste && !vu.vie && !enPoste.some((p) => p === vu)
      ? candidats.map((h) => ({ id: h.id, nom: nomDe(h), ...geste('prendreLePoste', [groupe, h.id, vu.poste!], refusDePrendreLePoste(s, groupe, h.id, vu.poste!)) })) : [],
    quitter: sortant === undefined || vu.vie ? null : geste('quitterLeCommandement', [groupe, sortant], null),
  };
}

/** Ce qu'un effet chiffré vaut en moyenne. */
const enMoyenne = (effet: EffetSigne) => totalSigne(effet, (de) => totalDuDe(de, de.n * (de.sides + 1) / 2));

/** L'humeur des habitants du lieu sur sa jauge `jauge` : ce que la semaine lui fait, du pire au meilleur, ce que l'indemnité lui ferait, et les postes
 *  qui refusent de servir, ou le feront sous un seuil. EERC 108 l.5-39 */
function humeur(s: Partie, place: MapPlace, jauge: Jauge) {
  const { score, notes = [] } = etatDeLaJauge(s.postesDesLieux[place.id]?.jauges, jauge);
  const enVue = ({ id, label, effet: effect }: FacteurDeJauge) => ({ id, nom: label, effet: effect });
  const indemnite = jauge.circonstances?.find((c) => c.fait === 'indemnise')?.facteur.id;
  const paliers = jauge.paliers ?? [];
  const refusent = (p: typeof paliers[number]) => passifsDuPalier(p).flatMap((op) => (op.op === 'refusDeServir' ? op.postes : [])).filter((poste) => place.effectif?.[poste] !== undefined);
  const vus = new Set<PosteDuLieu>();
  const seuils = [...paliers].sort((a, b) => (b.max ?? 0) - (a.max ?? 0)).flatMap((p) => {
    const postes = refusent(p).filter((poste) => !vus.has(poste));
    postes.forEach((poste) => vus.add(poste));
    return postes.length && p.max != null ? [{ seuil: p.max + 1, postes, atteint: score <= p.max }] : [];
  });
  return {
    id: jauge.id, nom: jauge.label, score, max: Math.max(jauge.base, ...paliers.map((p) => p.max ?? 0)), palier: palierDeLaJauge(jauge, score)?.label ?? null,
    facteurs: facteursAttendus(s, place.id, jauge).map((id) => enVue(facteurDeLaJauge(jauge, id))).sort((a, b) => enMoyenne(a.effet) - enMoyenne(b.effet)),
    indemnite: indemnite !== undefined && !notes.includes(indemnite) && s.postesDesLieux[place.id]?.jauges?.[jauge.id] ? enVue(facteurDeLaJauge(jauge, indemnite)) : null,
    seuils,
  };
}

/** Ce que la compagnie `groupe` commande au lieu `place` : le lieu entier (`enPropre`), ou des postes. */
function ordresAuLieu(s: Partie, place: MapPlace, groupe: Compagnie) {
  const enPropre = tenantEnPersonne(s, place.id, groupe);
  const commandes = POSTES_DU_LIEU.filter((p) => place.effectif?.[p] !== undefined && commandeLePoste(s, place.id, p, groupe));
  return { enPropre, commandes, commande: enPropre || commandes.length > 0 };
}

/** Le groupe commande au lieu où il se tient. */
export function commandeIci(s: Jeu & Partial<CatalogueDeLaPartie>): boolean {
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  const place = groupe?.position && s.worldMap ? placeById(s.worldMap, groupe.position.lieu) : undefined;
  return !!groupe && !!place && ordresAuLieu({ ...s, catalogue: catalogueDu(s) }, place, groupe).commande;
}

/** Le lieu où se tient le groupe et ce qu'il y ordonne, ce que `compose` y prépare compris ; `null` : en route, ou un lieu qui ne
 *  compte pas ses hommes et que le groupe ne tient pas à bâtir. */
export function lieuTenuEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, compose: CompositionAuLieu = {}) {
  const partie: Partie = { ...s, catalogue: catalogueDu(s) };
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  const place = groupe?.position && s.worldMap ? placeById(s.worldMap, groupe.position.lieu) : undefined;
  const constructions = place ? constructionsEnVue(partie, place) : null;
  if (!groupe || !place || !(place.effectif || constructions?.offres)) return null;
  const { effectif = {}, guet } = place;
  const { enPropre, commandes, commande } = ordresAuLieu(partie, place, groupe);
  const { tenant } = tenueDuNoeud(s, { lieu: place.id });
  const equipes = equipesDuLieu(s, place.id);
  const auLieu = troupes(partie, effectif, false), enRang = troupes(partie, groupe.effectif, true);
  const tous = troupes(partie, hommesDuLieuEntier(s, place.id), false);
  const aSesOrdres = enPropre ? tous : tous.filter((t) => commandes.includes(t.homme.poste));
  const { [place.id]: { manquants, solde } = {} } = s.postesDesLieux;
  return {
    nom: place.label, taille: place.taille ?? null, clos: enceinteDuLieu(s, place) !== undefined, region: regionDe(s.worldMap, { lieu: place.id })?.label ?? null,
    enPropre, commandes, commande,
    tenant: tenant && (tenant.nom ?? nomEnVue(s, tenant.id)),
    postes: POSTES_DU_LIEU.flatMap((poste) => (effectif[poste] === undefined ? [] : [{
      poste, hommes: nombreDHommes(effectif, poste), auTravail: nombreDHommes(equipes, poste), morts: nombreDHommes(manquants, poste), chef: titulaireEnVue(partie, place.id, poste),
      complet: poste === 'guet' ? guet?.complet ?? null : null,
    }])),
    auLieu, enRang, mouvement: mouvement(partie, place.id, auLieu, enRang, compose),
    aSesOrdres, travaux: travaux(partie, place, aSesOrdres.length ? aSesOrdres : tous, compose),
    commandement: commandement(partie, place, compose),
    constructions, solde: solde?.impayee ? { impayee: solde.impayee.jours } : solde?.demie ? 'demie' as const : null,
    humeurs: jaugesDuPorteur('lieu', partie.catalogue).map((j) => humeur(partie, place, j)),
    indemniser: { prix: indemniteDuLieu(s, place.id), ...geste('indemniserLesHabitants', [groupe.id], refusDIndemniser(s, groupe.id)) },
  };
}
