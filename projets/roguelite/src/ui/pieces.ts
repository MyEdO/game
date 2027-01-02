/** La compagnie de Grisefosse projetée vers les pièces d'aventure. MyEdO/game#5236 */
import * as J from '../jeu';
import {
  apercuDuRenvoyable,
  encombrement,
  gabaritDObjet,
  maladies,
  nomDeCarriere,
  sequelles,
  souillure,
  type Combatant,
  type Qualite,
  type Visee,
  causesDEtat,
  formatMoney,
  humanizeRefus,
  refusDuMontant,
  refLabel,
  renvoyable,
  t,
  texteDeLEtat,
  type Catalogue,
  toBrass,
  type IconId,
  type Money,
} from '../noyau';
import { pluriel } from '../../../../src/i18n';
import {
  type Piece, type Achat, type UsageDuPortrait, sequellesDe, busteDuMembre, icone, ligneDuMembre, marquesDuMembre, signeDeVoie, listeDeMembres,
  carteDuMembre, chargeDuMembre, dureeDuSejour, enteteDuMembre, offreDAchat, portraitDuMembre,
  rangDuMembre, sacDuMembre, vieDuMembre, type ApercuDAventure as Apercu,
} from '../../../../hotes/ancien/compositionDAventure';

// ─── Le héros ───────────────────────────────────────────────────────────────────────────────────────────────

type Porteur = Pick<J.Heros, 'c'>;
export { icone };
export const busteDuHeros = (h: Porteur) => busteDuMembre(h.c);

/** La voie de lanceur d'un héros, lisible d'un coup d'œil : son `nom` court (la spécialisation, entre parenthèses
 *  dans le libellé du Talent : « Feu », « Ulric »), son `signe`, la `voie` du noyau et les `sorts` qu'il en joue. */
export function voieLisible(h: Porteur, cat: J.Catalogue): { nom: string; signe: Piece; voie: J.Voie; sorts: string } | undefined {
  const voie = J.voieDe(h.c.career, h.c, cat);
  if (!voie) return undefined;
  const nom = voie.nom.replace(/^[^(]*\(|\)$/g, '');
  const signe = signeDeVoie(J.signeDeLaVoie(voie, cat), nom);
  return { nom, signe, voie, sorts: voie.sorts.map((s) => refLabel('spells', { id: s.id })).join(' · ') };
}

/** La carrière d'un héros et, pour un lanceur, son Collège ou son dieu : « Pyromancien · Feu », « Prêtre guerrier · Ulric ». */
export function carriereDe(h: Porteur, cat: J.Catalogue): string {
  const carriere = nomDeCarriere(h.c), v = voieLisible(h, cat);
  return v && !carriere.includes(v.nom) ? `${carriere} · ${v.nom}` : carriere;
}
/** Le portrait d'un héros, le signe de sa voie à son coin. */
export function portraitDeHeros(h: Porteur, cat: J.Catalogue, usage: UsageDuPortrait): Piece {
  return portraitDuMembre(busteDuHeros(h), usage, voieLisible(h, cat));
}
export const ligneDeVie = (c: Combatant) => vieDuMembre(c.wounds);
/** Ce qui fait porter un État au héros, tel que le noyau le dit (`causesDEtat`) ; son silence est dit. */
export const causeDEtat = (c: Combatant, e: Combatant['conditions'][number]): string => causesDEtat(c, e).join(' ') || 'Cause non précisée.';
export const etats = (c: Combatant, cat: Catalogue) => marquesDuMembre('etat', c.conditions.map((e) => {
  const nom = texteDeLEtat(e.id, e.value);
  return { libelle: nom, apercu: apercuDuRenvoyable(renvoyable('etats', e.id, nom, cat), cat, causeDEtat(c, e)) };
}));

/** Le séjour d'un héros, à la place de sa vie : son bâtiment, les jours qui restent, et la jauge du séjour écoulé. */
export const sejourDe = ({ ou, reste, total }: J.Sejour) =>
  dureeDuSejour(J.LIEUX_DE_SEJOUR[ou].nom, reste, total);

/** La ligne d'état d'une carte de héros : sa visée, ses États, son retour de séjour, hors de combat, ses séquelles ou ses
 *  maladies, sinon ses PX et son Destin. */
function ligneDEtat(h: J.Heros, visee: Visee | undefined, meilleur: boolean): Piece {
  const c = h.c;
  const s = h.sejour;
  if (visee) return ligneDuMembre({ texte: `${visee.competence} ${visee.cible}`, chances: visee.chances }, meilleur);
  if (c.conditions.length) return ligneDuMembre({ texte: c.conditions.map((e) => texteDeLEtat(e.id, e.value)).join(', ') }, meilleur);
  if (s) return ligneDuMembre({ texte: `de retour dans ${s.reste} jour${pluriel(s.reste)}`, marque: 'revient' }, meilleur);
  if (!J.valide(h)) return ligneDuMembre({ texte: 'hors de combat' }, meilleur);
  const suites = sequelles(c);
  const marques = suites.length ? suites : maladies(c);
  if (marques.length) return ligneDuMembre({ texte: marques.length > 1 ? `${marques.length} ${suites.length ? 'séquelles' : 'maladies'}` : marques[0].label, marque: 'marque' }, meilleur);
  return ligneDuMembre({ texte: `${c.xp ?? 0} PX · Destin ${c.fate ?? 0}` }, meilleur);
}

/** La carte d'un héros, la carte de choix du kit (`carte`) : portrait, nom, carrière et rôle, et en corps sa vie et sa
 *  ligne d'état ; son identité et la cause de ses États au survol. `geste` : ce qu'un clic fait (ouvrir sa fiche, le
 *  servir, l'emmener) ; `refus` : pourquoi il n'est pas disponible pour ce geste, qui ferme la carte et se dit au survol ;
 *  `visee` : sa Compétence, la cible de son Test et ses chances, dites à la place de son état ; `meilleur` : ses chances
 *  sont les meilleures du socle ; `cle` : la voie du Test que la carte offre (`Socle.voies`) ; `progresse` : il peut
 *  acheter un avancement. Un héros en séjour garde sa place et ses
 *  couleurs : sa carte, en retrait, porte la marque du bâtiment sur son portrait, et son séjour (jours restants, jauge)
 *  à la place de sa vie. */
export function carteDeHeros(h: J.Heros, cat: J.Catalogue, choisi: boolean, geste = 'heros', o: { refus?: string | null; progresse?: boolean; visee?: Visee; meilleur?: boolean; cle?: string } = {}) {
  const c = h.c;
  const role = J.roleDe(h.c.career, cat);
  const r = role && J.ROLES[role];
  const voie = voieLisible(h, cat);
  const s = h.sejour;
  const identite: Apercu = {
    nom: c.label, nature: [carriereDe(h, cat), r?.nom, h.espece].filter(Boolean).join(' · '),
    texte: [J.deviseDe(h.c.career, cat), voie && [`**${voie.voie.nom}**`, voie.sorts].filter(Boolean).join(' : '), ...c.conditions.map((e) => `**${texteDeLEtat(e.id, e.value)}** : ${causeDEtat(c, e)}`)].filter(Boolean).join('\n\n'),
  };
  return carteDuMembre({
    id: c.id, identite, carriere: nomDeCarriere(c), role: r ? icone(r.icone) : undefined,
    geste, choisi, cle: o.cle, refus: o.refus, progresse: o.progresse,
    portrait: portraitDeHeros(h, cat, 'socle'), sejour: s ? icone(J.LIEUX_DE_SEJOUR[s.ou].icone) : undefined,
    mesure: s ? sejourDe(s) : ligneDeVie(c), etat: ligneDEtat(h, o.visee, !!o.meilleur), hors: !s && !J.valide(h),
  });
}

/** Le héros qu'un bâtiment sert, en tête de sa page, au rang du kit (`rang`) : portrait, nom, rôle et carrière, et sa
 *  `mesure` (sa vie, à défaut d'une autre). */
export function herosEnTete(h: J.Heros, cat: J.Catalogue, usage: 'service' | 'soins' = 'service', mesure = ligneDeVie(h.c)): Piece {
  const role = J.roleDe(h.c.career, cat);
  const r = role && J.ROLES[role];
  return enteteDuMembre({
    nom: h.c.label, portrait: portraitDeHeros(h, cat, usage), carriere: carriereDe(h, cat), mesure, hors: !J.valide(h),
    role: r ? { nom: r.nom, icone: icone(r.icone) } : undefined,
  });
}

/** Le héros en ligne, là où il est déjà choisi (ses sacs), au rang du kit : portrait, nom, vie et état hors de combat. */
export const herosEnLigne = (h: J.Heros): Piece =>
  rangDuMembre(busteDuHeros(h), h.c.label, { vie: h.c.wounds, hors: !J.valide(h) });

/** Ceux qui séjournent à l'hospice : chacun à son rang, ses jours restants et la jauge de son séjour ; un clic ouvre sa
 *  fiche. */
export const sejours = (e: J.PartieDuRoguelite): Piece => listeDeMembres(e.roster.flatMap((h) => (h.sejour ? [
  rangDuMembre(busteDuHeros(h), h.c.label, { id: h.c.id, sejour: sejourDe(h.sejour) })] : [])));

/** L'encombrement porté face à sa capacité, en mesure, et sa jauge ; au-delà de la capacité, ses pénalités. LDB 61 l.35-40 */
export function encombrementDe(c: Combatant) {
  const e = encombrement(c);
  const avertissement = e.porte > e.capacite ? (e.immobile ? 'Immobilisé' : `Mouvement −${e.mouvement}, Agilité −${Math.abs(e.agilite)}`) : undefined;
  return chargeDuMembre(e.porte, e.capacite, avertissement);
}

/** Les séquelles en étiquettes : une par nature (×N si plusieurs) et son issue (`sequellesDe`) ; le texte du livre au survol. */
export function etiquettesDeSequelles(c: Combatant) {
  return marquesDuMembre('sequelles', sequellesDe(c).map((g) => ({
    libelle: `${g.label}${g.n > 1 ? ` ×${g.n}` : ''} · ${g.issue}`,
    apercu: { nom: g.label, nature: `Séquelle · ${g.issue}`, texte: g.desc },
  })));
}

/** La phase d'une maladie, telle que la fiche la nomme. LDB 20 ; LDB 20 l.170 */
const PHASE_DE_MALADIE = { incubation: 'incubation', active: 'déclarée', sequelle: 'guérie' } as const;

/** La Corruption face à son seuil, les mutations et les maladies en étiquettes, à la manière des séquelles : la maladie
 *  dit sa phase et son reste, ses symptômes au survol. LDB 19 l.80 ; LDB 20 */
export function etiquettesDeSouillure(c: Combatant, cat: Catalogue) {
  const s = souillure(c);
  const points = `${s.points} / ${s.seuil}`;
  return marquesDuMembre('souillure', [
    { libelle: `Corruption ${points}`, depasse: s.points > s.seuil, apercu: { nom: 'Corruption', nature: points } },
    ...s.mutations.map((nom) => ({ libelle: nom, genre: 'mutation' as const, apercu: { nom, nature: 'Mutation' } })),
    ...maladies(c).map((d) => {
      const phase = d.reste == null ? PHASE_DE_MALADIE[d.phase] : `${PHASE_DE_MALADIE[d.phase]} · ${d.reste}`;
      return { libelle: `${d.label} · ${phase}`, genre: 'maladie' as const, apercu: apercuDuRenvoyable(renvoyable('maladies', d.id, d.label, cat), cat, `${phase} · ${d.symptomes.join(', ')}`) };
    }),
  ]);
}

// ─── Ce qu'on possède ou qu'on achète ───────────────────────────────────────────────────────────────────────

const PICTO_D_ARME = new Map<string, IconId>([
  ['epee', 'objet/arme'], ['rapiere', 'objet/arme'], ['sabre', 'objet/arme'], ['epee_batarde', 'objet/arme'], ['zweihander', 'objet/arme'],
  ['hache', 'objet/hache'], ['grande_hache', 'objet/hache'], ['hache_lancer', 'objet/hache'],
  ['masse', 'objet/marteau'], ['massue', 'objet/marteau'], ['marteau_guerre', 'objet/marteau'],
  ['lance', 'objet/lance'], ['demi_lance', 'objet/lance'], ['pique_armes', 'objet/lance'], ['hallebarde', 'objet/lance'],
  ['dague', 'objet/dague'], ['main_gauche', 'objet/dague'], ['couteau', 'objet/dague'],
  ['baton', 'objet/baton'], ['fleau', 'objet/fleau'], ['fleau_armes', 'objet/fleau'],
  ['arc', 'action/tirer'], ['arc_court', 'action/tirer'], ['arc_long', 'action/tirer'], ['arc_elfique', 'action/tirer'], ['fronde', 'action/tirer'],
  ['arbalete', 'objet/arbalete'], ['arbalete_poing', 'objet/arbalete'],
]);

export function iconeDArme(arme: Pick<J.PieceDecrite, 'id' | 'forme' | 'bouclier'> | undefined): IconId {
  if (arme?.bouclier) return 'action/se-defendre';
  const forme = arme?.forme ?? (arme?.id ? gabaritDObjet(arme.id)?.shape?.id : undefined);
  return PICTO_D_ARME.get(forme ?? '') ?? 'objet/arme';
}
export const iconeDeProvision = (id: string): IconId => (id.startsWith('potion') ? 'objet/consommable' : 'objet/pot');

/** L'essentiel d'une pièce portée, en une ligne de chiffres. */
export const essentielDe = (x: J.PieceDecrite) => [x.degats && `Dégâts ${x.degats}`, x.mains === 2 && 'deux mains', x.allonge && `allonge ${x.allonge.toLowerCase()}`, x.portee && `portée ${x.portee} m`].filter(Boolean).join(' · ');
/** L'aperçu d'une pièce portée sous le catalogue `cat` : celui de son entrée (`apercuDuRenvoyable`), ses chiffres et ses
 *  qualités en tête ; sans entrée (un objet d'auteur), son nom, ce qu'elle est, ses chiffres et ses qualités. */
export function apercuDePiece(titre: string, x: J.PieceDecrite, cat: Catalogue): Apercu {
  const tete = [essentielDe(x), x.qualites.map((q) => q.nom).join(' · ')].filter(Boolean).join('\n');
  return apercuDuRenvoyable(renvoyable('trappings', x.id, x.label, cat), cat, tete || null) ?? { nom: x.label, nature: titre, texte: tete };
}
/** Les qualités d'un objet en étiquettes, à leur nom du livre ; l'aperçu de leur entrée au survol. */
export const etiquettesDeQualites = (qs: readonly Qualite[], cat: Catalogue) => marquesDuMembre('qualite', qs.map((q) => ({
  libelle: q.nom, defaut: !!q.defaut, apercu: apercuDuRenvoyable(renvoyable(q.categorie, q.id, q.nom, cat), cat),
})));

/** Le sac d'un héros en cases ; `utilisable` : un clic utilise l'objet (en expédition). */
export const casesDuSac = (e: J.PartieDuRoguelite, h: J.Heros, utilisable: boolean) =>
  sacDuMembre(J.provisionsPortees(e, h).map((q) => ({
    icone: icone(iconeDeProvision(q.id)), nom: q.label, apercu: apercuDuRenvoyable(renvoyable('trappings', q.id, q.label, e.etat.catalogue), e.etat.catalogue), compte: q.nombre, cle: q.uid, refus: q.refus,
  })), utilisable ? h.c.id : undefined);

/** Un prix en PX (un nombre) ou en monnaie (`formatMoney`), vide s'il est nul. */
const dit = (prix: number | Money): string => (typeof prix === 'number' ? (prix ? `${prix} PX` : '') : toBrass(prix) ? formatMoney(prix) : '');
/** Un prix dit au joueur (`dit`), « gratuit » s'il est nul. */
export const ditLePrix = (prix: number | Money): string => dit(prix) || t('prix.gratuit');

/** Le geste d'achat : une plaque « verbe · prix », le prix en PX (un nombre, contre les PX
 *  `avoir`) ou en monnaie (contre les bourses de la compagnie de la `partie`, `refusDuMontant`, écrit par
 *  `formatMoney`). Faute de quoi payer, ou sur un `refus`,
 *  elle est fermée et dit pourquoi au survol ; un prix nul sans `suite` se dit « gratuit ». `suite` : ce qui s'ajoute au
 *  prix (des trophées, la monnaie d'un plan). */
export function achat(o: Marche & Achat) {
  return offreDAchat({ verbe: o.verbe, ...marche(o), commande: o.commande, icone: o.icone });
}
type Marche = ({ prix: number; avoir: number } | { prix: Money; partie: J.PartieDuRoguelite }) & Pick<Achat, 'suite' | 'refus'>;
/** Le prix dit et le refus d'un achat, pour sa plaque (`achat`) ou pour la ligne qui s'achète d'un clic. */
export function marche(o: Marche) {
  const refus = o.refus ?? ('avoir' in o ? J.refusDuPrix(o.avoir, o.prix) : humanizeRefus(refusDuMontant(o.partie.etat, o.prix, 'compagnie')));
  return { refus, prix: [dit(o.prix), o.suite].filter(Boolean).join(' · ') || t('prix.gratuit') };
}

