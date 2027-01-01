/**
 * Les héros hors d'une partie : la recrue que la création 5e du noyau crée, ses Caractéristiques, ses libellés.
 */
import {
  apresLeGeste,
  brouillonDeLaPartie,
  carriereSousLEdition,
  coeurDeLaPartie,
  recrueDeLaCarriere,
  type Partie,
  pagesDeCreation,
  refusDeLaPage,
  rubriquesDeLaPage,
  type GesteDuBrouillon,
  type CreatorDraft,
  type PageDeCreation,
  type RubriqueDeCreation,
  careerLabelFor,
  libelleDeLaCible,
  type PorteurDeSexe,
  type RefDesignee,
  buildHero,
  designationDeCompetence,
  equiperDuPlan,
  fabriqueLocale,
  ficheDuCombattant,
  gabaritDObjet,
  raisonVerrouEtat,
  humanizeRefus,
  leDieuReprouveLePort,
  makeRNG,
  memeSpecialisation,
  planDe,
  rangDansLePlan,
  remettreEtPorter,
  type DotationResolue,
  type Combatant,
  type CharKey,
  type ConditionInstance,
  ETATS_HORS_DE_COMBAT,
} from '../../../../src/noyau';
import { pluriel } from '../../../../src/i18n';

/** La spécialisation `spec` de la Compétence `id` désignée à l'emplacement « (Au choix) » du niveau `niveau`. */
export interface Designation { niveau: number; id: string; spec: string }
/** Ce qui fait l'identité d'une recrue à sa création : le Talent de carrière choisi (et sa spécialisation : le dieu
 *  d'un Béni), les Sorts mineurs d'un lanceur, et les emplacements « (Au choix) » de Compétence désignés. */
export interface Identite { talent: { id: string; spec?: string }; sortsMineurs?: readonly string[]; designations?: readonly Designation[] }

/** Les gestes de création qu'une recrue laisse au hasard de sa graine, une fois ses choix d'identité faits : la
 *  spécialisation d'un emplacement « (Au choix) », un Talent d'espèce à choix, l'utilisation d'un Talent tiré, une
 *  dotation à choix, et le Talent de carrière quand celui de l'identité est déjà au Maxi par un Talent tiré. */
const CHOIX_AU_HASARD: ReadonlySet<GesteDuBrouillon['geste']> = new Set(['specialiteDeCarriere', 'specialiteDEspece', 'talentDEspece', 'utilisation', 'dotation', 'talentDeCarriere']);

type ChoixDeCreation = Extract<RubriqueDeCreation, { genre: 'choix' }>;
type OptionDeCreation = ChoixDeCreation['options'][number];
type OffreDeCreation = Extract<RubriqueDeCreation, { genre: 'geste' }> | OptionDeCreation;

/** Le brouillon de la recrue de la carrière `profil` sous l'édition de la partie `partie` (`carriereSousLEdition`), créée
 *  sous son catalogue, ses tirages levés dans la partie par la porte des jets (`leverLeTirage`).
 *  CRB 006 l.5 ; CRB 008 l.59 ; CRB 013 l.9-13 ; CRB 014 l.5-11 ; CRB 015 l.7, l.12 ; CRB 016 l.5 */
export function brouillonDeLaRecrue(partie: Pick<Partie, 'leverLeTirage' | 'etat'>, graine: number, profil: string, espece: string, identite: Identite, utile: (ref: RefDesignee) => boolean): CreatorDraft {
  const rng = makeRNG(graine);
  const cat = partie.etat().catalogue;
  const carriere = carriereSousLEdition(profil, cat);
  if (!carriere) throw new Error(`${profil} : aucune carrière sous l'édition ${coeurDeLaPartie(cat)}.`);
  let d = brouillonDeLaPartie(graine, 0, cat);
  /** Les pages lues du brouillon `d`, relues dès qu'un geste le remplace. */
  let lues = { d, pages: new Map<PageDeCreation, RubriqueDeCreation[]>() };
  const rubriques = (page: PageDeCreation): RubriqueDeCreation[] => {
    if (lues.d !== d) lues = { d, pages: new Map() };
    const connues = lues.pages.get(page);
    if (connues) return connues;
    const relues = rubriquesDeLaPage(d, page, { choixComplets: true });
    lues.pages.set(page, relues);
    return relues;
  };
  const choix = (page: PageDeCreation) => rubriques(page).filter((r): r is ChoixDeCreation => r.genre === 'choix');
  const options = (page: PageDeCreation, id: string) => choix(page).find((r) => r.id === id)?.options ?? [];
  const offre = (page: PageDeCreation, id: string) =>
    rubriques(page).find((r): r is Extract<OffreDeCreation, { genre: 'geste' }> => r.genre === 'geste' && r.id === id);
  const offerteJouable = (offerte: OffreDeCreation | undefined, cible: string): OffreDeCreation => {
    if (!offerte) throw new Error(`${carriere} × ${espece} · ${cible} : aucune offre de création.`);
    if (offerte.refus) throw new Error(`${carriere} × ${espece} · ${cible} : ${humanizeRefus(offerte.refus, cat)}`);
    return offerte;
  };
  const jouer = (offerte: OffreDeCreation | undefined, cible: string) => {
    d = apresLeGeste(d, offerteJouable(offerte, cible).geste);
  };
  const lever = (offerte: OffreDeCreation | undefined, cible: string) => {
    d = partie.leverLeTirage(d, offerteJouable(offerte, cible).geste);
  };
  const choisir = (page: PageDeCreation, id: string, condition: (o: OptionDeCreation) => boolean, cible: string) =>
    jouer(options(page, id).find(condition), cible);

  choisir('species', 'lignee', ({ geste }) => geste.geste === 'espece' && geste.args[0] === espece, `espèce ${espece}`);
  choisir('career', 'carriere', ({ geste }) => geste.geste === 'carriere' && geste.args[0] === carriere, `carrière ${carriere}`);
  lever(offre('chars', 'tirage'), 'tirage des Caractéristiques');
  for (const { id } of choix('chars').filter((r) => r.sujet.genre === 'augmentation')) {
    const bonus = options('chars', id).filter((o): o is Extract<OptionDeCreation, { genre: 'nombre' }> => o.genre === 'nombre' && !o.refus);
    if (bonus.length) jouer(bonus.reduce((m, o) => (o.n > m.n ? o : m)), id);
  }
  const reserves = choix('chars').filter((r) => r.sujet.genre === 'reserves');
  reserves.forEach(({ id }, i) => {
    const libres = options('chars', id).filter((o): o is Extract<OptionDeCreation, { genre: 'nombre' }> => o.genre === 'nombre' && !o.refus);
    jouer(i < reserves.length - 1 ? libres[rng.int(0, libres.length - 1)] : libres.reduce((m, o) => (o.n > m.n ? o : m)), id);
  });
  const plan = planDe({ career: carriere, planDeCarriere: profil }, cat);
  /** Les Compétences de la page `page`, les utiles d'abord, puis par rang au plan, puis au hasard de la graine. */
  const parPriorite = (page: PageDeCreation) => choix(page).flatMap(({ id, sujet }) => {
    if (sujet.genre !== 'competence') return [];
    const ref = { id: sujet.id, spec: sujet.spec };
    const rang = (plan ? rangDansLePlan(plan, { genre: 'competence', ref }) : undefined) ?? Number.MAX_SAFE_INTEGER;
    return [{ id, utile: utile(ref) ? 0 : 1, rang, tirage: rng.int(0, 999) }];
  }).sort((a, b) => a.utile - b.utile || a.rang - b.rang || a.tirage - b.tirage);
  const competences = parPriorite('skills.race');
  const paliers = [...new Set(choix('skills.race').flatMap((r) => r.options.flatMap((o) => (o.genre === 'palier' && o.n > 0 ? [o.n] : []))))].sort((a, b) => b - a);
  const tenues = new Set<string>();
  for (const n of paliers) {
    for (const { id } of competences) {
      const palier = options('skills.race', id).find((o) => o.genre === 'palier' && o.n === n);
      if (tenues.has(id) || !palier || palier.refus) continue;
      jouer(palier, id);
      tenues.add(id);
    }
  }
  const designations = identite.designations ?? [];
  for (const { id, spec } of designations.filter((x) => x.niveau === 1)) {
    const specialite = choix('skills.career').find((r) => r.sujet.genre === 'specialite' && r.sujet.competence.id === id);
    const cible = specialite?.options.find(({ geste }) => geste.geste === 'specialiteDeCarriere' && geste.args[1] === spec);
    jouer(cible, `désignation ${id} (${spec}) au niveau 1`);
  }
  jouer(offre('skills.career', 'defaut'), 'répartition des Compétences de carrière');
  const allocation = () => choix('skills.career').filter((r) => r.sujet.genre === 'competence').map(({ id, options: offertes }) => ({
    id, offertes, n: offertes.find((o): o is Extract<OptionDeCreation, { genre: 'nombre' }> => o.genre === 'nombre' && o.choisie)?.n ?? 0,
  }));
  const dotees = allocation().map(({ n }) => n).filter((n) => n > 0).sort((a, b) => b - a);
  const cible = new Map(parPriorite('skills.career').map(({ id }, i) => [id, dotees[i] ?? 0]));
  const porter = (baisser: boolean) => {
    for (const { id, offertes, n } of allocation()) {
      const voulu = cible.get(id)!;
      if (baisser ? n > voulu : n < voulu) jouer(offertes.find((o) => o.genre === 'nombre' && o.n === voulu), id);
    }
  };
  porter(true);
  porter(false);
  const talent = identite.talent;
  choisir('skills.talents', 'talentDeCarriere', ({ geste }) =>
    geste.geste === 'talentDeCarriere' && geste.args[0].id === talent.id && memeSpecialisation(geste.args[0].spec, talent.spec), `Talent ${talent.id}`);
  const tirage = offre('skills.talents', 'tirage');
  if (tirage) lever(tirage, 'tirage des Talents');
  for (const id of identite.sortsMineurs ?? []) {
    const sort = options('skills.talents', 'sorts').find(({ geste }) => geste.geste === 'sortChoisi' && geste.args[0] === id);
    if (sort?.refus) continue;
    jouer(sort, `Sort mineur ${id}`);
  }
  const sortsMineursLibres = () => options('skills.talents', 'sorts').filter((o) => !o.choisie && !o.refus);
  for (let libres = sortsMineursLibres(); libres.length && refusDeLaPage(d, 'skills.talents'); libres = sortsMineursLibres()) {
    jouer(libres[rng.int(0, libres.length - 1)], 'Sort mineur au hasard');
  }
  /** Le geste dote-t-il d'une arme que le dieu de la recrue réprouve ? LDB 40 l.25-31 */
  const reprouvee = (g: GesteDuBrouillon): boolean => {
    const arme = g.geste === 'dotation' ? gabaritDObjet(String(g.args[1]), undefined, undefined, cat) : null;
    return !!arme && leDieuReprouveLePort(buildHero(d, fabriqueLocale(`r${graine}`), undefined, cat), arme, cat);
  };
  const sexe = rng.int(0, 1) ? 'M' : 'F';
  choisir('details', 'sexe', ({ geste }) => geste.geste === 'sexe' && geste.args[0] === sexe, 'sexe');
  lever(offre('details', 'nom'), 'tirage du nom');
  for (let page = pagesDeCreation(d).find((p) => refusDeLaPage(d, p)); page; page = pagesDeCreation(d).find((p) => refusDeLaPage(d, p))) {
    const nouveauTirage = page === 'skills.talents' ? offre(page, 'tirage') : page === 'trappings' ? offre(page, 'bourse') : undefined;
    if (nouveauTirage) {
      lever(nouveauTirage, `tirage de la page ${page}`);
      continue;
    }
    const offertes = rubriquesDeLaPage(d, page).flatMap((r) => (r.genre === 'choix' && !r.options.some((o) => o.choisie && !o.refus)
      ? [r.options.filter((o) => !o.refus && CHOIX_AU_HASARD.has(o.geste.geste) && !reprouvee(o.geste))] : [])).find((l) => l.length);
    if (!offertes) throw new Error(`${carriere} × ${espece} : la page ${page} de la création refuse (${humanizeRefus(refusDeLaPage(d, page), cat)}).`);
    jouer(offertes[rng.int(0, offertes.length - 1)], page);
  }
  return d;
}

/** Le profil d'essai d'une recrue, avant son recrutement par une compagnie. */
export function nouvelleRecrue(partie: Pick<Partie, 'leverLeTirage' | 'leverUneRecrue' | 'etat'>, graine: number, carriere: string, espece: string, identite: Identite, utile: (ref: RefDesignee) => boolean): Combatant {
  const d = partie.leverUneRecrue(() => brouillonDeLaRecrue(partie, graine, carriere, espece, identite, utile));
  let c = lireLaRecrue(d, graine, carriere);
  const designations = identite.designations ?? [];
  for (const { id, spec, niveau } of designations.filter((x) => x.niveau > 1)) {
    const r = designationDeCompetence(c, niveau, { id, spec });
    if ('refus' in r) throw new Error(`Désignation ${id} (${spec}) au niveau ${niveau} de ${carriere} : ${humanizeRefus(r.refus)}`);
    c = r.heros;
  }
  return c;
}

/** Aperçu de création, sous le plan de carrière `plan`, pour résoudre les branches de dotation du profil. */
export const lireLaRecrue = (brouillon: CreatorDraft, graine: number, plan: string): Combatant => ({ ...buildHero(brouillon, fabriqueLocale(`r${graine}`)), planDeCarriere: plan });

/** Les objets que le plan de carrière de la recrue attend à son niveau de création et qui manquent à son aperçu
 *  `apercu` doté de `dotations` (`equiperDuPlan`) : elle les reçoit à l'engagement, sans prix. Valeur d'adaptation,
 *  MyEdO/game#5601 */
export function remiseDuPlanALaRecrue(apercu: Combatant, dotations: readonly DotationResolue[], graine: number): DotationResolue[] {
  const ids = fabriqueLocale(`r${graine}`);
  return equiperDuPlan(remettreEtPorter(apercu, dotations, ids), ids).remise;
}

/** L'espèce de la recrue de la carrière `profil` sous l'édition de la partie `partie` (`carriereSousLEdition`) sur la
 *  graine `graine` : levée dans la partie par la porte des jets, parmi les espèces qui offrent sa carrière
 *  (`recrueDeLaCarriere`). CRB 006 l.9-17 ; CRB 013 l.7-13 ; #6119 */
export function especeDeLaRecrue(partie: Pick<Partie, 'leverLeBrouillon' | 'etat'>, graine: number, profil: string): string {
  const cat = partie.etat().catalogue;
  const carriere = carriereSousLEdition(profil, cat);
  if (!carriere) throw new Error(`${profil} : aucune carrière sous l'édition ${coeurDeLaPartie(cat)}.`);
  const leve = partie.leverLeBrouillon(recrueDeLaCarriere(brouillonDeLaPartie(graine, 0, cat), carriere), 'species');
  if ('refus' in leve) throw new Error(`Espèce de la recrue ${profil} : ${humanizeRefus(leve.refus, cat)}`);
  return leve.speciesId;
}

/** Valeur courante d'une Caractéristique, Augmentations et effets compris ; `null` sans elle. */
export const carac = (c: Combatant, k: CharKey): number | null => ficheDuCombattant(c, () => undefined).caracteristiques.find((x) => x.cle === k)!.valeur;


/** Libellé de la carrière d'un porteur (`careers.json`), à la forme de son sexe. */
export const nomDeCarriere = (c: { career?: string } & PorteurDeSexe): string => careerLabelFor(c);

/** D'où vient l'État porté `e`, tel que le noyau le dit sur le héros : le fait qui le porte (`derivedFrom`, symptôme,
 *  mutation, trait…), le verrou qui le retient (`raisonVerrouEtat`), sa durée en Rounds, l'effet actif qui le repose
 *  à chaque Round (`opsPerRound`), et pour l'Inconscient les 0 Blessure (LDB 18 l.15). Vide quand le noyau ne dit rien
 *  de sa cause. */
export function causesDEtat(c: Combatant, e: ConditionInstance): string[] {
  const src = e.derivedFrom?.src;
  const verrou = humanizeRefus(raisonVerrouEtat(e, c) ?? null);
  const rounds = [e, ...(e.pionsLies ?? [])].flatMap((x) => (x.roundsLeft != null ? [x.roundsLeft] : []));
  return [
    ...(src ? [`Porté par : ${libelleDeLaCible(src)}.`] : []),
    ...(verrou ? [verrou] : []),
    ...[...new Set(rounds)].map((r) => {
      const n = e.roundsLeft != null ? e.value : rounds.filter((x) => x === r).length;
      return `${n === e.value ? 'Encore' : `${n} sur ${e.value} pour encore`} ${r} Round${pluriel(r)}.`;
    }),
    ...(c.activeEffects ?? []).filter((x) => x.opsPerRound?.some((o) => o.op === 'condition' && o.id.id === e.id))
      .map((x) => `Reposé à chaque fin de Round par ${x.label}${x.duration.scale === 'rounds' ? `, encore ${x.duration.left} Round${pluriel(x.duration.left)}` : ''}.`),
    ...(e.id === ETATS_HORS_DE_COMBAT.personne && c.wounds.current <= 0 ? ['À 0 Blessure.'] : []),
  ];
}
