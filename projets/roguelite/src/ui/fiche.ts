/**
 * La fiche et les offres du héros. La salle d’armes et l’onglet Progression
 * utilisent la même projection. MyEdO/game#5236, #5805
 */
import { avecSigne } from '../../../../src/lib/avecSigne';
import * as J from '../jeu';
import {
  apercuDuRenvoyable,
  carac,
  ficheDuSort,
  fromBrass,
  libelleDeCarac,
  nomDeCarriere,
  PAS,
  planDuNiveau,
  prixDuSort,
  protection,
  renvoyable,
  t,
  talentsAcquis,
  toBrass,
  type Catalogue,
  type CharKey,
  type EtapeDuPlan,
  type Exigence,
  type IconId, humanizeRefus,
} from '../noyau';
import {
  achatEnPX, ficheDAventure, progressionDAventure,
  type Piece, type Augmentations, type CaracDAventure, type CompetenceDAventure, type ConditionDuNiveau,
} from '../../../../hotes/pions/compositionDAventure';
import { ecran } from './ecran';
import {
  achat, apercuDePiece, ditLePrix, busteDuHeros, carriereDe, casesDuSac, encombrementDe, essentielDe, etats, herosEnTete, portraitDeHeros,
  etiquettesDeSequelles, etiquettesDeSouillure, icone, iconeDArme, iconeDeProvision, sejourDe,
} from './pieces';

export const ONGLETS = ['progression', 'talents', 'sorts', 'equipement'] as const;
export type Onglet = typeof ONGLETS[number];
const LIBELLES: Record<Onglet, string> = { progression: 'Progression', talents: 'Talents', sorts: 'Sorts', equipement: 'Équipement' };
/** Ce que la fiche lit de l'interface : l'état du jeu, et le héros dont on confirme le renvoi. */
export interface Contexte { e: J.PartieDuRoguelite; congediement: string | null }
type Offres = ReturnType<typeof J.offresDeCarriere>;

export const CARACS_DU_PROFIL: CharKey[] = ['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'initiative', 'agilite', 'dexterite', 'intelligence', 'force-mentale', 'sociabilite'];
/** Les Caractéristiques dont le Bonus compte en combat : Dégâts, Blessures. */
const CARACS_A_BONUS: ReadonlySet<CharKey> = new Set(['force', 'endurance', 'force-mentale']);
/** Les points d'une Caractéristique ou d'une Compétence de carrière tiennent-ils l'exigence `completion` du niveau ? */
const tient = (points: number, x: Exigence | null): boolean => x?.type === 'completion' && points >= x.points;

const augmentations = (points: number, x: Exigence | null, achat?: Piece): Augmentations =>
  ({ points, objectif: x?.type === 'completion' ? x.points : undefined, pas: PAS, achat });

/** Ce qu'un avancement change en combat (`J.effetDeLAvancement`), une ligne par valeur qui bouge : chaque Test et l'écart
 *  de ses chances, le Bonus des Caractéristiques qui comptent en combat, les Blessures. */
function lignesDeLEffet(e: J.PartieDuRoguelite, h: J.Heros, a: J.Avancement): string[] | null {
  const effet = J.effetDeLAvancement(e, h, a);
  if (!effet) return null;
  const bouge = (x: { avant: number; apres: number }) => x.avant !== x.apres;
  const ecart = (x: { avant: number; apres: number }) => avecSigne(x.apres - x.avant);
  return [
    ...effet.tests.filter(bouge).map((t) => `${t.label} de ${t.avant} à ${t.apres}${bouge(t.chances) ? ` : ${ecart(t.chances)} % de chances${t.attaque ? ' de toucher' : ''}` : ''}`),
    ...effet.bonus.filter((b) => CARACS_A_BONUS.has(b.id) && bouge(b)).map((b) => `Bonus de ${libelleDeCarac(b.id).label} de ${b.avant} à ${b.apres}`),
    ...(bouge(effet.blessures) ? [`Blessures de ${effet.blessures.avant} à ${effet.blessures.apres}`] : []),
  ];
}

/** Le geste d'un pas (« +gain · prix ») : ce qu'il achète (`J.pasDe`), et en aperçu ce qu'il change en combat
 *  (`lignesDeLEffet`). */
function pasAAcheter(e: J.PartieDuRoguelite, h: J.Heros, cible: J.CibleDuPas, nom: string): Piece | undefined {
  const pas = J.pasDe(h, cible);
  const lignes = lignesDeLEffet(e, h, cible);
  if (!pas || !lignes) return undefined;
  return achatEnPX(achat, h.c.id, {
    verbe: `+${pas.points}`, prix: pas.prix, avoir: h.c.xp ?? 0,
    geste: cible.genre === 'carac' ? { action: 'pas', genre: 'carac', cle: cible.id }
      : { action: 'pas', genre: 'competence', cle: cible.ref.id, spec: cible.ref.spec },
    apercu: { nom: `${nom} +${pas.points}`, nature: `${pas.fois} Augmentation${pas.fois > 1 ? 's' : ''} · ${pas.prix} PX`, texte: lignes.join('\n') || 'Aucun Test de combat ne change.' },
  });
}

/** L'exigence du niveau selon le passage du modèle du héros (`Exigence`), une ligne cochée par condition, et où le
 *  héros en est. LDB 07 l.124-131 ; CRB 048 l.45 */
function exigencesDuNiveau(o: Offres): ConditionDuNiveau[] {
  const x = o.exigence;
  if (!x) return [];
  if (x.type === 'cases') return [{ fait: o.complet, texte: 'Cases de carrière cochées à ce niveau', compte: `${x.cases} / ${x.seuil}` }];
  const caracsFaites = o.caracs.filter((k) => tient(k.points, x)).length;
  const compsFaites = Math.min(x.competences, o.competencesDeCompletionValidees);
  return [
    { fait: caracsFaites >= o.caracs.length, texte: `${o.caracs.map((k) => libelleDeCarac(k.id).abr).join(', ')} : +${x.points} chacune`, compte: `${caracsFaites} / ${o.caracs.length}` },
    { fait: compsFaites >= x.competences, texte: `${x.competences} Compétences à +${x.points}`, compte: `${compsFaites} / ${x.competences}` },
    { fait: o.talentDuNiveauAcquis, texte: 'Un Talent de ce niveau' },
  ];
}

/** Le niveau suivant : ce qu'il exige (`exigencesDuNiveau`), où le héros en est, et son geste, ouvert par `complet` ;
 *  fermé, il renvoie à ces exigences sans les redire. */
function niveauSuivant(e: J.PartieDuRoguelite, h: J.Heros, o: Offres) {
  const suivant = o.suivant;
  if (!suivant) return 'Sommet de la carrière.';
  const refus = suivant.niveau > J.niveauMaximal(e) ? 'La salle d’armes n’enseigne pas encore ce niveau : agrandissez-la.' : o.complet ? null : 'Les exigences du niveau ne sont pas toutes remplies.';
  return {
    titre: `Niveau ${suivant.niveau} · ${suivant.titre}`, exigences: exigencesDuNiveau(o),
    achat: achatEnPX(achat, h.c.id, { verbe: `Passer ${suivant.titre}`, prix: suivant.cout, avoir: h.c.xp ?? 0, geste: { action: 'niveau' }, refus }),
  };
}

/** Le plan conseillé en un clic, dans l'ordre où `suivreLePlan` l'achète : les objets du plan que le hameau remet
 *  (`J.objetsDuPlanAuHameau`) à leur prix, puis les étapes de PX (`planDuNiveau` sous `J.selectionDuRoguelite`) ; ses
 *  totaux, et en aperçu ses lignes. Ouvert si son premier objet se paie ; sinon fermé avec sa raison, celle des PX quand
 *  ils ne paient pas sa première étape, celle du premier objet sans étape. MyEdO/game#5601 */
function planConseille(e: J.PartieDuRoguelite, h: J.Heros) {
  const objets = J.objetsDuPlanAuHameau(e, h);
  const etapes = planDuNiveau(h.c, J.selectionDuRoguelite(e, h));
  if (!objets.length && !etapes.length) return;
  const total = etapes.reduce((s, x) => s + x.cout, 0);
  const argent = fromBrass(objets.reduce((s, o) => s + toBrass(o.prix), 0));
  const xp = h.c.xp ?? 0;
  const ligne = (x: EtapeDuPlan) => `${x.genre === 'carac' ? libelleDeCarac(x.id).abr : x.label}${x.genre === 'carac' || x.genre === 'competence' ? ` +${x.points}` : ''} · ${x.cout} PX`;
  const refusDesEtapes = etapes[0] && xp < etapes[0].cout ? t('refus.pxDeLaPremiereEtape', { px: etapes[0].cout }) : '';
  const refus = !objets[0] || objets[0].refus ? (etapes[0] ? refusDesEtapes : objets[0].refus) : '';
  const nature = [
    objets.length ? t('plan.objets', { n: objets.length, s: objets.length > 1 ? 's' : '', prix: ditLePrix(argent) }) : '',
    etapes.length ? t('plan.etapes', { n: etapes.length, s: etapes.length > 1 ? 's' : '', px: total }) : '',
  ].filter(Boolean).join(' · ');
  const texte = [...objets.map((o) => `${o.label} · ${ditLePrix(o.prix)}`), ...etapes.map(ligne)].join('\n');
  return {
    apercu: { nom: t('plan.nom'), nature, texte },
    achat: achatEnPX(achat, h.c.id, { verbe: t('plan.suivre'), prix: total, avoir: xp, geste: { action: 'plan' }, refus, suite: objets.length ? ditLePrix(argent) : undefined }),
  };
}

/** Le profil entier ou les seules Caractéristiques de carrière, avec leurs Augmentations. */
function caracteristiques(e: J.PartieDuRoguelite, h: J.Heros, o: Offres, toutes: boolean, achats: boolean): CaracDAventure[] {
  const parCarac = new Map(o.caracs.map((k) => [k.id, k]));
  return (toutes ? CARACS_DU_PROFIL : o.caracs.map((k) => k.id)).map((k) => {
    const of = parCarac.get(k);
    const { abr, label } = libelleDeCarac(k);
    const livre = (augs?: string) => apercuDuRenvoyable(renvoyable('characteristics', k, label, e.etat.catalogue), e.etat.catalogue, [`Valeur ${carac(h.c, k)}`, augs].filter(Boolean).join('\n'));
    if (!of) return { abr, valeur: carac(h.c, k), apercu: livre() };
    const augs = o.exigence?.type === 'completion' ? `${label} : +${of.points} sur +${o.exigence.points} pour ce niveau` : `${label} : +${of.points}`;
    return { abr, valeur: carac(h.c, k), apercu: livre(augs), augmentations: augmentations(of.points, o.exigence, achats ? pasAAcheter(e, h, { genre: 'carac', id: k }, label) : undefined) };
  });
}

/** Les Compétences que la salle d'armes montre (`J.competencesMontrees`), une ligne chacune : la marque de ses
 *  Augmentations, la valeur de son Test et, à la progression (`achats`), le geste de son pas. */
const competences = (e: J.PartieDuRoguelite, h: J.Heros, o: Offres, achats: boolean): CompetenceDAventure[] => J.competencesMontrees(e, h).map((k) => ({
  nom: k.label,
  carac: { abr: libelleDeCarac(k.caracteristique).abr, apercu: apercuDuRenvoyable(renvoyable('characteristics', k.caracteristique, libelleDeCarac(k.caracteristique).label, e.etat.catalogue), e.etat.catalogue) },
  apercu: apercuDuRenvoyable(renvoyable('skills', k.ref.id, k.label, e.etat.catalogue), e.etat.catalogue, `Test ${k.valeur} · +${k.points}`), pourLeNiveau: k.pourLeNiveau, valeur: k.valeur,
  augmentations: augmentations(k.points, o.exigence, achats ? pasAAcheter(e, h, { genre: 'competence', ref: k.ref }, k.label) : undefined),
}));

/** Le geste d'un Talent du niveau (« Apprendre · prix »), et en aperçu ce qu'il change en combat (`lignesDeLEffet`) quand
 *  il bouge une valeur de combat. */
function achatDuTalent(e: J.PartieDuRoguelite, h: J.Heros, t: Offres['talents'][number], i: number): Piece {
  const lignes = lignesDeLEffet(e, h, { genre: 'talent', ref: t.ref });
  return achatEnPX(achat, h.c.id, {
    verbe: t.possede ? 'Renforcer' : 'Apprendre', prix: t.cout, avoir: h.c.xp ?? 0, refus: humanizeRefus(t.refus, e.etat.catalogue),
    geste: { action: 'talent', indice: i },
    apercu: lignes?.length ? { nom: t.label, nature: `Talent · ${t.cout} PX`, texte: lignes.join('\n') } : undefined,
  });
}

const talentsDuNiveau = (e: J.PartieDuRoguelite, h: J.Heros, o: Offres) => o.talents.map((t, i) => ({
  acquis: t.possede > 0, fois: t.possede, achat: t.auMaxi ? undefined : achatDuTalent(e, h, t, i),
  nom: t.label, apercu: apercuDuRenvoyable(renvoyable('talents', t.ref.id, t.label, e.etat.catalogue), e.etat.catalogue),
}));

function sort(id: string, cat: Catalogue, acheter?: Piece) {
  const f = ficheDuSort(id);
  return { acquis: !acheter, precision: acheter ? '' : f.nature, achat: acheter, nom: f.label, apercu: apercuDuRenvoyable(renvoyable('spells', id, f.label, cat), cat) };
}

/** Les sorts que la voie du héros lui ouvre, à apprendre : chacun avec son prix ; avant le Talent de la voie, ce
 *  qui les ouvrira. */
function sortsAApprendre(e: J.PartieDuRoguelite, h: J.Heros) {
  const voie = J.voieDe(h.c.career, h.c, e.etat.catalogue);
  if (!voie) return;
  const titre = voie.nom;
  const appris = h.c.talents.some((t) => t.talentId === voie.talent);
  if (!appris) return { titre, liste: `Au niveau 2, le Talent ${voie.nom} ouvre ces sorts.` };
  const liste = J.sortsProposes(e, h).map((id) => {
    const prix = prixDuSort(h.c, id)!;
    return sort(id, e.etat.catalogue, achatEnPX(achat, h.c.id, { verbe: 'Apprendre', prix, avoir: h.c.xp ?? 0, geste: { action: 'sort', cle: id } }));
  });
  return { titre, liste: liste.length ? liste : voie.sorts.every((s) => (h.c.spells ?? []).includes(s.id)) ? 'Tout est appris.' : 'Rien d’autre à ce niveau de carrière.' };
}

export function progressionDuHeros(e: J.PartieDuRoguelite, h: J.Heros): Piece {
  const o = J.offresDeCarriere(e, h);
  return progressionDAventure({
    porteur: herosEnTete(h, e.etat.catalogue), pxDisponibles: h.c.xp ?? 0, carriere: `${nomDeCarriere(h.c)} · niveau ${o.niveau} : ${o.titre}`,
    suivant: niveauSuivant(e, h, o), plan: planConseille(e, h),
    caracs: caracteristiques(e, h, o, false, true), talents: talentsDuNiveau(e, h, o), competences: competences(e, h, o, true), sorts: sortsAApprendre(e, h),
  });
}

function ongletSorts(e: J.PartieDuRoguelite, h: J.Heros) {
  const voie = J.voieDe(h.c.career, h.c, e.etat.catalogue);
  return {
    sorts: (h.c.spells ?? []).map((id) => sort(id, e.etat.catalogue)),
    voie: voie ? { titre: voie.nom, conseil: `Au hameau, la salle d’armes enseigne ${voie.nom}.` } : undefined,
  };
}

function identite(ctx: Contexte, h: J.Heros, progresse: boolean) {
  const { e } = ctx;
  const c = h.c;
  return {
    portrait: portraitDeHeros(h, e.etat.catalogue, 'fiche'), nom: c.label, lignes: [h.espece, carriereDe(h, e.etat.catalogue), `Destin ${c.fate ?? 0} · ${h.expeditions} expédition${h.expeditions > 1 ? 's' : ''}`],
    precision: J.deviseDe(h.c.career, e.etat.catalogue), blessures: { pv: Math.max(0, c.wounds.current), max: c.wounds.max },
    marques: [...(h.sejour ? [sejourDe(h.sejour)] : []), etats(c, e.etat.catalogue), etiquettesDeSequelles(c), etiquettesDeSouillure(c, e.etat.catalogue)],
    conseil: progresse || e.expedition ? undefined : 'Relevez la salle d’armes pour dépenser les PX.',
    renvoi: e.expedition ? undefined : { confirmer: ctx.congediement === c.id, refus: J.refusDeRenvoi(e, h) },
  };
}

const SAC_VIDE = 'Aucune provision : le relais en vend au départ.';

function entreDeuxSalles(e: J.PartieDuRoguelite, h: J.Heros) {
  const provisions = J.provisionsPortees(e, h).map((q) => ({
    icone: icone(iconeDeProvision(q.id)), nom: q.label, refus: q.refus, apercu: apercuDuRenvoyable(renvoyable('trappings', q.id, q.label, e.etat.catalogue), e.etat.catalogue), nombre: q.nombre, cle: q.uid,
  }));
  const priere = (h.c.spells ?? []).includes('benediction-de-guerison') ? (() => {
    const f = ficheDuSort('benediction-de-guerison');
    const blesses = J.herosDuGroupe(e).filter((x) => x.c.wounds.current < x.c.wounds.max);
    const refus = !J.peutPrier(e, h) ? 'Déjà priée pendant cette expédition.' : blesses.length ? '' : 'Personne n’est blessé.';
    return {
      nom: f.label, apercu: apercuDuRenvoyable(renvoyable('spells', 'benediction-de-guerison', f.label, e.etat.catalogue), e.etat.catalogue), refus,
      blesses: refus ? [] : blesses.map((x) => ({
        id: x.c.id, buste: busteDuHeros(x), nom: x.c.label, precision: `${Math.max(0, x.c.wounds.current)} / ${x.c.wounds.max} Blessures`,
      })),
    };
  })() : undefined;
  return { provisions, priere, vide: SAC_VIDE };
}

function activitesDuHeros(e: J.PartieDuRoguelite, h: J.Heros, o: Offres, enRoute: boolean, progresse: boolean) {
  if (enRoute) return entreDeuxSalles(e, h);
  if (!progresse) return e.expedition ? 'Ce héros attend au hameau.' : 'Relevez la salle d’armes pour augmenter les Compétences.';
  return competences(e, h, o, false);
}

function ongletTalents(e: J.PartieDuRoguelite, h: J.Heros, progresse: boolean) {
  const portes = talentsAcquis(h.c, e.etat.catalogue);
  const autres = portes.filter((t) => !t.combat).length;
  return {
    talents: portes.filter((t) => t.combat).map((t) => ({
      acquis: true, fois: t.fois, nom: t.label, apercu: apercuDuRenvoyable(renvoyable('talents', t.id, t.label, e.etat.catalogue), e.etat.catalogue),
    })),
    autres: autres ? `Et ${autres} autre${autres > 1 ? 's' : ''}, sans effet en combat.` : undefined,
    conseil: progresse ? undefined : e.expedition ? 'Les Talents s’achètent au hameau.' : 'Relevez la salle d’armes pour en apprendre d’autres.',
  };
}

/** L'équipement : quatre cases (mains, arme à distance, armure), l'encombrement, le sac. */
function ongletEquipement(e: J.PartieDuRoguelite, h: J.Heros) {
  const p = J.panoplie(h);
  const deuxMains = p.main?.mains === 2 && !p.secondaire;
  const zones = `PA · ${protection(h.c).map((z) => `${z.zone} ${z.pa}`).join(' · ')}`;
  const piece = (titre: string, x: J.PieceDecrite | undefined, id: IconId, mesures = '') => {
    const a = x && apercuDePiece(titre, x, e.etat.catalogue);
    return { icone: x ? icone(id) : undefined, nom: x ? x.label : titre, apercu: a ? { ...a, texte: [mesures, a.texte].filter(Boolean).join('\n') } : { nom: titre, texte: 'Vide.' } };
  };
  return {
    equipement: [
      piece('Main principale', p.main, iconeDArme(p.main)),
      deuxMains ? { nom: 'Prise à deux mains', apercu: { nom: 'Main secondaire', texte: 'Prise par l’arme à deux mains.' } } : piece('Main secondaire', p.secondaire, iconeDArme(p.secondaire)),
      piece('À distance', p.tir, iconeDArme(p.tir), p.tir?.munitions ? `${p.tir.munitions.label} × ${p.tir.munitions.nombre}` : ''),
      piece('Armure', p.armure, 'objet/armure', zones),
    ],
    essentiels: [...[p.main, p.tir].flatMap((x) => x ? [`${x.label} · ${essentielDe(x)}`] : []), zones],
    encombrement: encombrementDe(h.c), vide: SAC_VIDE,
    sac: casesDuSac(e, h, !!e.expedition && e.etat.party.some((c) => c.id === h.c.id)),
    atelier: e.expedition ? undefined : { titre: 'Aller à la forge', destination: 'forge' },
  };
}

export function ecranDuHeros(ctx: Contexte, id: string, onglet: Onglet | null): Piece | '' {
  const { e } = ctx;
  const h = e.roster.find((x) => x.c.id === id);
  if (!h) return '';
  const enRoute = !!e.expedition && e.etat.party.some((c) => c.id === h.c.id);
  const progresse = !e.expedition && J.niveauMaximal(e) > 0;
  const o = J.offresDeCarriere(e, h);
  const lanceur = !!J.voieDe(h.c.career, h.c, e.etat.catalogue) || (h.c.spells ?? []).length > 0;
  const noms: [Onglet, string][] = ONGLETS
    .filter((nom) => (nom !== 'progression' || progresse) && (nom !== 'sorts' || lanceur))
    .map((nom) => [nom, LIBELLES[nom]]);
  const actif: Onglet = onglet && noms.some(([k]) => k === onglet) ? onglet : progresse ? 'progression' : 'equipement';
  return ecran(e.etat.catalogue, {
    nom: h.c.label,
    cadres: ficheDAventure({
      id, noms, actif,
      vue: actif === 'progression' ? { progression: progressionDuHeros(e, h) } : {
        identite: identite(ctx, h, progresse), bande: caracteristiques(e, h, o, true, false),
        activites: { contenu: activitesDuHeros(e, h, o, enRoute, progresse), ruban: enRoute ? 'Entre deux salles' : 'Compétences' },
        carnet: actif === 'talents' ? ongletTalents(e, h, progresse) : actif === 'sorts' ? ongletSorts(e, h) : ongletEquipement(e, h),
      },
    }),
    socle: { heros: enRoute ? J.herosDuGroupe(e) : e.roster, geste: 'heros', choisi: (x) => x.c.id === h.c.id, progresse: (x) => J.peutProgresser(e, x) },
  });
}
