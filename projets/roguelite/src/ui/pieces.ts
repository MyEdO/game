/**
 * Les pièces communes de l'interface, montées sur le kit (`hotes/kit`) : la vie, les États, les séquelles, le
 * portrait d'un héros, sa carte, son rang, les cases d'objet du sac, et le geste d'achat,
 * seule forme d'un prix : une plaque « verbe · prix », fermée avec sa raison au survol. Chaque chose porte son aperçu au
 * survol (`apercuDe`) : son nom, sa nature, le texte du livre.
 */
import * as J from '../jeu';
import {
  articleDuCatalogue,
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
  refusDuMontant,
  refLabel,
  t,
  texteDeLEtat,
  toBrass,
  type IconId,
  type Money,
} from '../noyau';
import { buste } from '../../../../hotes/pions/figures';
import { sequellesDe } from '../../../../hotes/pions/bande';
import { mesureDesBlessures } from '../../../../hotes/kit/fiche';
import { apparenceDuCombattant } from '../../../../src/hote/projection';
import { dessinDeLIcone } from '../../../../src/hote/icones';
import { ligneDuMembre, marquesDuMembre, portraitMarque, sejourDuMembre, signeDeVoie } from '../../../../hotes/pions/marquesDuMembre';
import { caseObjet, esc, jauge, picto, plaque, portrait, type Apercu, type DessinDIcone } from '../../../../hotes/kit/kit';
import { carte, rang } from '../../../../hotes/kit/figures';
import { glose, ligne } from '../../../../hotes/kit/textes';

// ─── Le héros ───────────────────────────────────────────────────────────────────────────────────────────────

type Porteur = Pick<J.Heros, 'c'>;
/** Le dessin d'une icône du catalogue (`dessinDeLIcone`), que les pièces du kit reçoivent, son id lu au registre. */
export const icone: (id: IconId) => DessinDIcone = dessinDeLIcone;
/** Le portrait d'un héros : le buste de sa figurine. */
export const busteDuHeros = (h: Porteur) => buste(apparenceDuCombattant(h.c), 'heros');

/** La voie de lanceur d'un héros, lisible d'un coup d'œil : son `nom` court (la spécialisation, entre parenthèses
 *  dans le libellé du Talent : « Feu », « Ulric »), son `signe`, et son `apercu` (les sorts que le noyau en joue). */
export function voieLisible(h: Porteur): { nom: string; signe: string; apercu: Apercu } | undefined {
  const voie = J.voieDe(h.c.career, h.c);
  if (!voie) return undefined;
  const nom = voie.nom.replace(/^[^(]*\(|\)$/g, '');
  const signe = signeDeVoie(voie.spec, nom);
  return { nom, signe, apercu: { nom: voie.nom, nature: voie.talent === 'magie-des-arcanes' ? 'Collège de magie' : 'Culte', ...(voie.sorts.length ? { texte: voie.sorts.map((s) => refLabel('spells', { id: s.id })).join(' · ') } : {}) } };
}
/** La carrière d'un héros et, pour un lanceur, son Collège ou son dieu : « Pyromancien · Feu », « Prêtre guerrier · Ulric ». */
export function carriereDe(h: Porteur): string {
  const carriere = nomDeCarriere(h.c), v = voieLisible(h);
  return v && !carriere.includes(v.nom) ? `${carriere} · ${v.nom}` : carriere;
}
/** Le portrait d'un héros, le signe de sa voie à son coin ; `nomme` : le nom de la voie à côté du signe. */
export function portraitDeHeros(h: Porteur, taille: 'petit' | 'moyen' | 'grand' | 'affiche', nomme = false): string {
  const v = voieLisible(h);
  return portrait(busteDuHeros(h), 'heros', { taille, voie: v?.signe ? { signe: v.signe, nom: nomme ? v.nom : undefined } : undefined });
}
/** Une mesure du kit (`ligne`, variante `mesure`) : son libellé, sa valeur « x / y » et, collée dessous, sa jauge. */
const mesure = (libelle: string, valeur: string, dessous: string) => ligne({ libelle, valeur, variante: 'mesure', format: 'nombre', dessous });
export const ligneDeVie = (c: Combatant) => mesureDesBlessures(Math.max(0, c.wounds.current), c.wounds.max);
/** Ce qui fait porter un État au héros, tel que le noyau le dit (`causesDEtat`) ; son silence est dit. */
export const causeDEtat = (c: Combatant, e: Combatant['conditions'][number]): string => causesDEtat(c, e).join(' ') || 'Cause non précisée.';
export const etats = (c: Combatant) => marquesDuMembre('etat', c.conditions.map((e) => {
  const nom = texteDeLEtat(e.id, e.value);
  return { libelle: nom, apercu: { nom, nature: 'État', texte: causeDEtat(c, e) } };
}));

/** Le séjour d'un héros, à la place de sa vie : son bâtiment, les jours qui restent, et la jauge du séjour écoulé. */
export const sejourDe = ({ ou, reste, total }: J.Sejour) =>
  mesure(J.LIEUX_DE_SEJOUR[ou].nom, `${reste} j`, jauge(1 - reste / Math.max(reste, total), { teinte: 'or', taille: 'forte' }));

/** La ligne d'état d'une carte de héros : sa visée, ses États, son retour de séjour, hors de combat, ses séquelles ou ses
 *  maladies, sinon ses PX et son Destin. */
function ligneDEtat(h: J.Heros, visee: Visee | undefined, meilleur: boolean): string {
  const c = h.c;
  const s = h.sejour;
  if (visee) return ligneDuMembre({ texte: `${visee.competence} ${visee.cible}`, chances: visee.chances }, meilleur);
  if (c.conditions.length) return ligneDuMembre({ texte: c.conditions.map((e) => texteDeLEtat(e.id, e.value)).join(', ') }, meilleur);
  if (s) return ligneDuMembre({ texte: `de retour dans ${s.reste} jour${s.reste > 1 ? 's' : ''}`, marque: 'revient' }, meilleur);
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
export function carteDeHeros(h: J.Heros, choisi: boolean, geste = 'heros', o: { refus?: string | null; progresse?: boolean; visee?: Visee; meilleur?: boolean; cle?: string } = {}) {
  const c = h.c;
  const role = J.roleDe(h.c.career);
  const r = role && J.ROLES[role];
  const voie = voieLisible(h);
  const s = h.sejour;
  const identite: Apercu = {
    nom: c.label, nature: [carriereDe(h), r?.nom, h.espece].filter(Boolean).join(' · '),
    texte: [J.deviseDe(h.c.career), voie && [`**${voie.apercu.nom}**`, voie.apercu.texte].filter(Boolean).join(' : '), ...c.conditions.map((e) => `**${texteDeLEtat(e.id, e.value)}** : ${causeDEtat(c, e)}`)].filter(Boolean).join('\n\n'),
  };
  return carte({
    nom: esc(c.label), sous: `${r ? picto(icone(r.icone), 12) : ''}${esc(nomDeCarriere(h.c))}`, attrs: `data-a="${geste}" data-id="${c.id}"${o.cle === undefined ? '' : ` data-k="${o.cle}"`}`,
    portrait: portraitMarque(portraitDeHeros(h, 'grand', true), s ? icone(J.LIEUX_DE_SEJOUR[s.ou].icone) : undefined, o.progresse),
    corps: `${s ? sejourDe(s) : ligneDeVie(c)}${ligneDEtat(h, o.visee, !!o.meilleur)}`,
    fermee: !!o.refus, titre: o.refus ? esc(o.refus) : '', apercu: identite, choisie: choisi, hors: !s && !J.valide(h), retrait: !!s,
  });
}

/** Le héros qu'un bâtiment sert, en tête de sa page, au rang du kit (`rang`) : portrait, nom, rôle et carrière, et sa
 *  `mesure` (sa vie, à défaut d'une autre). */
export function herosEnTete(h: J.Heros, taille: 'grand' | 'affiche' = 'grand', mesure = ligneDeVie(h.c)): string {
  const role = J.roleDe(h.c.career);
  const r = role && J.ROLES[role];
  return rang({ portrait: portraitDeHeros(h, taille), nom: esc(h.c.label), gothique: 'moyen', sous: `${r ? `${picto(icone(r.icone), 13)}${esc(r.nom)} · ` : ''}${esc(carriereDe(h))}`, corps: mesure, classe: J.valide(h) ? '' : 'hors' });
}

/** Le héros en ligne, là où il est déjà choisi (ses sacs), au rang du kit : portrait, nom, vie et état hors de combat. */
export const herosEnLigne = (h: J.Heros): string =>
  rang({ portrait: portrait(busteDuHeros(h), 'heros', { taille: 'petit' }), nom: esc(h.c.label), gothique: 'petit', corps: jauge(Math.max(0, h.c.wounds.current) / Math.max(1, h.c.wounds.max)), classe: J.valide(h) ? '' : 'hors' });

/** Ceux qui séjournent à l'hospice : chacun à son rang, ses jours restants et la jauge de son séjour ; un clic ouvre sa
 *  fiche. */
export const sejours = (e: J.PartieDuRoguelite): string => e.roster.flatMap((h) => (h.sejour ? [
  sejourDuMembre(h.c.id, rang({ portrait: portrait(busteDuHeros(h), 'heros', { taille: 'petit' }), nom: esc(h.c.label), gothique: 'petit', corps: sejourDe(h.sejour) }))] : [])).join('');

/** L'encombrement porté face à sa capacité, en mesure, et sa jauge ; au-delà de la capacité, ses pénalités. LDB 61 l.35-40 */
export function encombrementDe(c: Combatant) {
  const e = encombrement(c);
  const trop = e.porte > e.capacite;
  return mesure('Encombrement', `${e.porte} / ${e.capacite}`, `${jauge(Math.min(1, e.porte / Math.max(1, e.capacite)), { teinte: trop ? 'cire' : 'or', taille: 'forte' })}${trop ? glose({ texte: e.immobile ? 'Immobilisé' : `Mouvement −${e.mouvement}, Agilité −${Math.abs(e.agilite)}`, variante: 'avertissement' }) : ''}`);
}

/** Les séquelles en étiquettes : une par nature (×N si plusieurs) et son issue (`sequellesDe`) ; le texte du livre au survol. */
export function etiquettesDeSequelles(c: Combatant) {
  return marquesDuMembre('sequelles', sequellesDe(c).map((g) => ({
    libelle: `${g.label}${g.n > 1 ? ` ×${g.n}` : ''} · ${g.issue}`, permanente: g.permanente,
    apercu: { nom: g.label, nature: `Séquelle · ${g.issue}`, texte: g.desc },
  })));
}

/** La Corruption face à son seuil, les mutations et les maladies en étiquettes, à la manière des séquelles : la maladie
 *  dit sa phase et ses jours, ses symptômes au survol. LDB 19 l.80 ; LDB 20 */
export function etiquettesDeSouillure(c: Combatant) {
  const s = souillure(c);
  const points = `${s.points} / ${s.seuil}`;
  return marquesDuMembre('souillure', [
    { libelle: `Corruption ${points}`, permanente: s.points > s.seuil, apercu: { nom: 'Corruption', nature: points } },
    ...s.mutations.map((nom) => ({ libelle: nom, permanente: true, apercu: { nom, nature: 'Mutation' } })),
    ...maladies(c).map((d) => {
      const phase = `${d.declaree ? 'déclarée' : 'incubation'} · ${d.jours} j`;
      return { libelle: `${d.label} · ${phase}`, apercu: { nom: d.label, nature: `Maladie · ${phase}`, texte: d.symptomes.join(', ') } };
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
/** L'aperçu d'une pièce portée : son nom, ce qu'elle est, ses chiffres et ses qualités. */
export const apercuDePiece = (titre: string, x: J.PieceDecrite): Apercu => ({ nom: x.label, nature: titre, texte: [essentielDe(x), x.qualites.map((q) => q.nom).join(' · ')].filter(Boolean).join('\n') });
/** Les qualités d'un objet en étiquettes, à leur nom du livre ; son texte au survol. */
export const etiquettesDeQualites = (qs: readonly Qualite[]) => marquesDuMembre('qualite', qs.map((q) => ({
  libelle: q.nom, defaut: !!q.defaut, apercu: { nom: q.nom, nature: q.defaut ? 'Défaut' : 'Atout', texte: q.texte },
})));
/** L'aperçu d'une provision : son nom et le texte du catalogue. */
export const apercuDeProvision = (id: string): Apercu => { const a = articleDuCatalogue(id); return { nom: a.label, nature: 'Provision', texte: a.desc }; };

/** Le sac d'un héros en cases ; `utilisable` : un clic utilise l'objet (en expédition). */
export const casesDuSac = (e: J.PartieDuRoguelite, h: J.Heros, utilisable: boolean) => J.provisionsPortees(e, h).map((q) => caseObjet({
  icone: icone(iconeDeProvision(q.id)), nom: q.label, apercu: apercuDeProvision(q.id), compte: q.nombre,
  ...(utilisable ? { attrs: `data-a="utiliser" data-id="${h.c.id}" data-k="${q.uid}"`, refus: q.refus } : {}),
})).join('');

/** Un prix en PX (un nombre) ou en monnaie (`formatMoney`), vide s'il est nul. */
const dit = (prix: number | Money): string => (typeof prix === 'number' ? (prix ? `${prix} PX` : '') : toBrass(prix) ? formatMoney(prix) : '');
/** Un prix dit au joueur (`dit`), « gratuit » s'il est nul. */
export const ditLePrix = (prix: number | Money): string => dit(prix) || t('prix.gratuit');

/** Le geste d'achat, seule forme d'un prix : une plaque « verbe · prix », le prix en PX (un nombre, contre les PX
 *  `avoir`) ou en monnaie (contre les bourses de la compagnie de la `partie`, `refusDuMontant`, écrit par
 *  `formatMoney`). Faute de quoi payer, ou sur un `refus`,
 *  elle est fermée et dit pourquoi au survol ; un prix nul sans `suite` se dit « gratuit ». `suite` : ce qui s'ajoute au
 *  prix (des trophées, la monnaie d'un plan). */
export function achat(o: ({ prix: number; avoir: number } | { prix: Money; partie: J.PartieDuRoguelite }) & { verbe: string; attrs: string; refus?: string | null; suite?: string; icone?: IconId; taille?: 'petite' | 'moyenne' | 'appel' }) {
  const refus = o.refus ?? ('avoir' in o ? J.refusDuPrix(o.avoir, o.prix) : refusDuMontant(o.partie.etat, o.prix, 'compagnie'));
  const prix = [dit(o.prix), o.suite].filter(Boolean).join(' · ') || t('prix.gratuit');
  return plaque(`${esc(o.verbe)} · ${esc(prix)}`, o.attrs, { armee: !refus, fermee: !!refus, taille: o.taille ?? 'moyenne', icone: o.icone ? icone(o.icone) : undefined, titre: refus ? esc(refus) : '' });
}

