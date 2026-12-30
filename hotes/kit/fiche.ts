/**
 * L'écran de fiche d'un personnage du kit (MyEdO/game#5805), à la disposition de la fiche des maquettes posée aux rôles
 * du gabarit (`./ecran`) : l'identité (portrait, nom, sous-lignes, Blessures, pied), la bande des Caractéristiques en
 * cases, deux panneaux à ruban ou à onglets. Le kit ne lit aucune donnée de jeu : il reçoit des libellés, des nombres et
 * du HTML déjà rendu par ses primitives. Chaînes HTML que dessine `fiche.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Icone, Jauge, Ligne, Puce } from '../../src/hote/elements';
import { CADRES, aLaPlace, auxPlaces, cadreA, ecran, type Rect } from './ecran';
import {
  dessinerLesElements,
  elementsDeLaPlace,
  gesteDeLaPuce,
  genreDe,
  gesteDuBouton,
  gesteOuRefus,
  jetonsDesReserves,
  mentionDe,
  TEINTE,
  type DessinsDeLHote,
} from './elements';
import { bandeauDesHeros } from './bandeau';
import { carteIllustree, cartouche } from './figures';
import type { Gabarit } from './gabarits';
import { apercuDe, coins, croix, esc, jauge, moinsPlus, onglets, picto, plaque, rond, type Apercu, type Reglage } from './kit';
import { ligneDeListe, puce as puceDeListe, separateur } from './listes';
import { reserves, sceau } from './marques';
import { defile, prose } from './pages';
import { rapidesDeLaFiche } from './tour';
import { etiquette, glose, ligne, nom as nomme, rubrique } from './textes';

/** Les Blessures `pv` sur `max`, en mesure du kit (`ligne`), et leur jauge, sous une racine sans boîte
 *  (`.mesure-des-blessures`, `lignes.css`). */
export const mesureDesBlessures = (pv: number, max: number): string =>
  `<div class="mesure-des-blessures" data-primitive="mesureDesBlessures">${ligne({ libelle: 'Blessures', valeur: `${pv} / ${max}`, variante: 'mesure', format: 'nombre', dessous: jauge(pv / Math.max(1, max), { taille: 'forte' }) })}</div>`;

/** Une case de Caractéristique : son abréviation, `sur` ce qui se lit au-dessus de la valeur, sa valeur, `sous` ce qui se
 *  lit dessous (HTML rendu), `marquee` : cernée de laiton ; `reglage` : son −/+ autour de la valeur (`moinsPlus`) ;
 *  `apercu` : son détail au survol ; `attrs` : ceux de sa racine (le geste qu'elle joue). */
export interface CaseDeCarac { abr: string; valeur: number | string; sur?: string; sous?: string; marquee?: boolean; reglage?: Reglage; apercu?: Apercu; attrs?: string }
export const caseDeCarac = ({ abr, valeur, sur = '', sous = '', marquee = false, reglage, apercu, attrs = '' }: CaseDeCarac): string => {
  const v = `<span class="v chiffres">${valeur}</span>`;
  return `<div class="carac${marquee ? ' marquee' : ''}" ${attrs}${apercuDe(apercu)} data-primitive="caseDeCarac"><span class="ab">${esc(abr)}</span>${sur}${reglage ? moinsPlus(v, reglage) : v}${sous}</div>`;
};

/** L'identité : le `portrait` rendu, le `nom`, ses `lignes` (ce qu'il est), une `precision` en note, ses Blessures, le
 *  `corps` qui suit (HTML rendu : États, séquelles) et le `pied` (ses gestes), au bas du cadre. */
export interface Identite { portrait: string; nom: string; lignes: string[]; precision?: string; blessures: { pv: number; max: number }; corps?: string; pied?: string }
/** Un panneau : son `contenu` (HTML rendu), son `ruban` de titre ou sa tête d'`onglets` (`onglets`). */
interface Panneau { contenu: string; ruban?: string; onglets?: string }

/** Les cadres de la fiche, posés aux rôles du gabarit (`identite`, `bande`, `gauche`, `droite`) : à passer à `ecran`. */
export function fiche(o: { identite: Identite; bande: CaseDeCarac[]; gauche: Panneau; droite: Panneau }): string {
  const { portrait, nom, lignes, precision, blessures, corps = '', pied = '' } = o.identite;
  const identite = `<div class="tete">${portrait}<div class="q">${nomme({ texte: esc(nom) })}
    ${lignes.map((l) => `<div class="l">${esc(l)}</div>`).join('')}</div></div>
    ${precision ? glose({ texte: esc(precision) }) : ''}${mesureDesBlessures(blessures.pv, blessures.max)}${corps}${pied ? `<div class="gestes-ident">${pied}</div>` : ''}`;
  const panneau = (rect: Rect, cote: 'gauche' | 'droite', p: Panneau) => cadreA(rect, p.contenu, { ruban: p.ruban, tete: p.onglets, classe: `fiche-${cote}` });
  return `<div class="fiche-de-personnage" data-primitive="fiche">${cadreA(CADRES.identite, identite, { classe: 'ident' })}
      ${cadreA(CADRES.profil, o.bande.map(caseDeCarac).join(''), { ruban: 'Caractéristiques', classe: 'bande' })}
      ${panneau(CADRES['progression-gauche'], 'gauche', o.gauche)}
      ${panneau(CADRES['progression-droite'], 'droite', o.droite)}</div>`;
}

/** La sanguine de la figure du héros. */
const SANG = '#8f2a1a';

/** La figure du héros dans sa niche : `pose` dit jusqu'où la sanguine est posée (0 = tout au trait, 1 = achevée). */
export const figure = (pose: number): string => {
  const bas = Math.round(40 + pose * 380);
  return `<svg viewBox="0 0 200 430" preserveAspectRatio="xMidYMid meet" data-primitive="figure">
  <defs><linearGradient id="sang" gradientUnits="userSpaceOnUse" x1="0" y1="${Math.max(30, bas - 150)}" x2="0" y2="${bas}"><stop offset="0" stop-color="#7c2416" stop-opacity=".92"/><stop offset="1" stop-color="#7c2416" stop-opacity="${pose >= 1 ? .92 : 0}"/></linearGradient></defs>
  <g fill="none" stroke="${SANG}" stroke-width=".8" stroke-dasharray="3 4" opacity="${pose >= 1 ? .35 : .8}"><path d="M100 22v386M38 122h124"/><circle cx="100" cy="76" r="29"/></g>
  <ellipse cx="100" cy="398" rx="64" ry="9" fill="none" stroke="${SANG}" stroke-width="1"/>
  <ellipse cx="100" cy="398" rx="44" ry="5.500" fill="none" stroke="${SANG}" stroke-width=".7" opacity=".7"/>
  <g fill="url(#sang)" stroke="${SANG}" stroke-width="1.400" stroke-linejoin="round">
    <path d="M74 300l-3 86-11 8h36l3-94zM126 300l3 86 11 8h-36l-3-94z"/>
    <path d="M100 100c-17 0-34 8-40 22l-10 112 12 4 5-74-4 142h74l-4-142 5 74 12-4-10-112c-6-14-23-22-40-22z"/>
    <circle cx="100" cy="76" r="21"/>
    <path d="M70 64c-3-20 22-27 40-25 17 2 26 12 21 24-19-6-41-6-61 1z"/>
  </g>
</svg>`;
};

/** Le gabarit de la fiche du héros (`fiche-du-heros`, #6916) : l'identité et ses places (`identite-du-heros/<place>`,
 *  `PLACES`), chacune les éléments du porteur qu'elle prend par leur id, les autres et la source du profil à la place
 *  des États, le profil à la sienne ; les sections, l'onglet de chacune à la place de son rang parmi celles du héros
 *  (`sections-du-heros/onglet-<k>`, sans trou pour une section absente), une place tenant l'onglet de son premier id
 *  et absorbant les autres sections qu'elle prend (l'armure portée, que la page des possessions montre), la chose
 *  ouverte (`fiche.objet`) dans le volet, à droite de toute page, et les emplacements rapides (`fiche.rapides`) à son pied ; la croix de `fiche.gestes`, le groupe au socle. */
export const FICHE = {
  cadres: [
    {
      role: 'identite-du-heros', ruban: '', places: {
        nom: { zone: 'fiche.porteur', ids: ['espece', 'carriere'] },
        reserves: { zone: 'fiche.porteur', ids: ['reserve/'] },
        mesures: { zone: 'fiche.porteur', ids: ['blessures'] },
      },
      zones: ['fiche.source', 'fiche.profil'],
    },
    {
      role: 'sections-du-heros', ruban: '', places: {
        'onglet-1': { zone: 'fiche.sections', ids: ['section/attaques'] },
        'onglet-2': { zone: 'fiche.sections', ids: ['section/competences'] },
        'onglet-3': { zone: 'fiche.sections', ids: ['section/talents'] },
        'onglet-4': { zone: 'fiche.sections', ids: ['section/sorts'] },
        'onglet-5': { zone: 'fiche.sections', ids: ['section/possessions', 'section/armure'] },
      },
      zones: ['fiche.objet', 'fiche.rapides'],
    },
  ],
  socle: ['groupe.heros'],
  geste: 'fiche.gestes',
} as const satisfies Gabarit;

/** Les mots de la fiche que les éléments ne portent pas : la rubrique du profil, la note des panoplies et ce à quoi
 *  elles servent, la main vide ou prise par l'autre, la couche d'armure sans pièce, la note des Sorts à lier, ce qu'un
 *  palier d'entraînement acquis dit, le titre des biens, le volet sans chose ouverte, les colonnes d'une table de termes. */
const MOTS = {
  profil: 'Caractéristiques', panoplies: 'celle que le héros tient est cernée de laiton', vide: 'Vide', prise: 'Prise', sans: '—', lier: 'd’Arcane ou de Domaine, connu', acquis: 'acquis', biens: 'Animaux et autres biens',
  aide: 'Une panoplie dit ce que le héros tient dans chaque main. Presser une panoplie la prend en main ; le héros change ainsi d’armes d’un seul geste.',
  raccourcis: 'Raccourcis', parcours: { carriere: 'Carrière', ambition: 'Ambition', destinee: 'Destinée' }, ecrire: 'L’écrire vous-même',
  rien: 'Presser une chose de la fiche ouvre ici son détail.', caracteristique: 'Carac.', augmentations: 'Aug.',
};

/** Le bouton `id` parmi `els`. */
const boutonDe = (els: readonly Element[], id: string) => els.find((e): e is Bouton => e.type === 'bouton' && e.id === id);
/** La puce `id` parmi `els`. */
const puceDe = (els: readonly Element[], id: string) => els.find((e): e is Puce => e.type === 'puce' && e.id === id);
/** La jauge `id` parmi `els`. */
const jaugeDe = (els: readonly Element[], id: string) => els.find((e): e is Jauge => e.type === 'jauge' && e.id === id);
/** La ligne `id` parmi `els`. */
const ligneDe = (els: readonly Element[], id: string) => els.find((e): e is Ligne => e.type === 'ligne' && e.id === id);
/** L'entité `id` parmi `els`. */
const entiteDe = (els: readonly Element[], id: string) => els.find((e): e is Entite => e.type === 'entite' && e.id === id);
/** Une jauge en mesure : son libellé, son texte, la jauge forte dessous, de cire pour les Blessures, d'or sinon. */
export const mesureDe = (j: Jauge) => ligne({
  libelle: esc(j.libelle), valeur: esc(j.texte), variante: 'mesure', format: 'nombre',
  dessous: jauge(j.courant / Math.max(1, j.max), { teinte: j.id === 'blessures' ? 'cire' : 'or', taille: 'forte' }),
});

/** Une main d'une panoplie (`main`, `secondaire`) : son nom, l'arme qu'elle tient, vide, ou prise par l'arme de l'autre
 *  main (ton `ferme`). */
const mainDu = (p: Puce | undefined, d: DessinsDeLHote) => {
  const prise = p?.ton === 'ferme';
  const arme = p?.valeur ?? null;
  return `<div class="main${arme === null ? ' vide' : ''}${prise ? ' refusee' : ''}"><i>${esc(p?.libelle ?? '')}</i>${arme === null ? `<b>${prise ? MOTS.prise : MOTS.vide}</b>`
    : `${p?.icone ? picto(d.icone(p.icone), 16, '', 1.5) : ''}<b data-texte="main ${esc(arme)}">${esc(arme)}</b>`}</div>`;
};
/** Une panoplie : ses deux mains, cernée de laiton quand le héros la tient (ton `reussite`), le geste qui la prend sur
 *  elle ; le rond qui l'ôte, fermé de sa raison. */
const setDu = (e: Entite, d: DessinsDeLHote) => {
  const prendre = boutonDe(e.elements, 'prendre');
  const oter = boutonDe(e.elements, 'oter');
  return `<div class="set${e.ton === 'reussite' ? ' en-main' : ''}"${prendre ? ` ${gesteDuBouton(prendre)}` : ''}>${mainDu(puceDe(e.elements, 'main'), d)}${mainDu(puceDe(e.elements, 'secondaire'), d)}
    <div class="oter">${oter ? rond(d.icone('interface/fermer'), esc(oter.libelle), gesteDuBouton(oter), 'menu', oter.refus ? { ferme: true } : { arme: true }) : ''}</div></div>`;
};
/** Le dessin de la page `page` (son élément `icone`). */
const iconeDe = (page: Entite | undefined) => page?.elements.find((e): e is Icone => e.type === 'icone')?.icone;
/** Une ligne d'objet : le pictogramme, le nom nu de sa page, où il est ou combien il en a ; pressée, choisie. */
const objetDu = (b: Bouton, d: DessinsDeLHote) => {
  const els = b.page?.elements ?? [];
  const icone = iconeDe(b.page);
  const fin = puceDe(els, 'ou') ?? puceDe(els, 'nombre');
  const n = esc(b.page?.nom ?? b.libelle);
  return ligneDeListe({ marque: icone ? picto(d.icone(icone), 17, '', 1.5) : '', nom: n, cle: n, choisie: b.presse, fin: `<span class="raison">${esc(fin?.libelle ?? '')}</span>`, attrs: gesteDuBouton(b) });
};
/** Une relation du porteur, son `nom` et ses `dits` derrière son sceau ; pressée, choisie. */
const relationDu = (b: Bouton, d: DessinsDeLHote, nom: string, dits: string[]) => {
  const icone = iconeDe(b.page);
  const n = esc(nom);
  return ligneDeListe({ marque: icone ? sceau(d.icone(icone), 'menu') : '', nom: n, cle: n, choisie: b.presse, attrs: gesteDuBouton(b),
    fin: `<span class="raison">${dits.map(esc).join(separateur())}</span>` });
};
/** Une Faveur due : son créancier, son niveau et son solde. */
const faveurDu = (b: Bouton, d: DessinsDeLHote) => {
  const els = b.page?.elements ?? [];
  const solde = jaugeDe(els, 'solde');
  return relationDu(b, d, b.page?.nom ?? b.libelle, [puceDe(els, 'niveau')?.libelle ?? '', ...(solde ? [`${solde.courant} / ${solde.max}`] : [])]);
};
/** Un Contact du porteur : sa sorte et son lieu, son service et sa relation, ou son absence. */
const contactDu = (b: Bouton, d: DessinsDeLHote) => {
  const els = b.page?.elements ?? [];
  const absence = puceDe(els, 'absent');
  const dits = absence ? [`${absence.libelle} ${absence.valeur ?? ''}`] : ['service', 'relation'].map((id) => puceDe(els, id)?.valeur ?? '');
  return relationDu(b, d, b.libelle, dits);
};
/** L'expert que connaît le porteur : son nom et son métier. */
const expertDu = (b: Bouton, d: DessinsDeLHote) => relationDu(b, d, b.libelle, [puceDe(b.page?.elements ?? [], 'metier')?.valeur ?? '']);
/** Un bien (`bien/`) : son nom, sa nature et son lieu sous lui, ses Blessures, ses autres faits au survol ; son premier
 *  bouton ouvre son dossier, à la presse de la ligne, les autres sont des plaques à son bout. */
const bienDu = (e: Entite) => {
  const [dossier, ...gestes] = e.elements.filter((x): x is Bouton => x.type === 'bouton');
  const puces = e.elements.filter((x): x is Puce => x.type === 'puce');
  const [nature, lieu, blessures] = [puceDe(puces, 'nature'), puceDe(puces, 'lieu'), puceDe(puces, 'blessures')];
  const faits = puces.filter((p) => p !== nature && p !== lieu && p !== blessures);
  const n = esc(e.nom);
  return ligneDeListe({
    nom: n, cle: n, precision: [nature?.libelle, lieu?.valeur].flatMap((x) => (x ? [esc(x)] : [])).join(separateur()), choisie: dossier?.presse, attrs: dossier && gesteDuBouton(dossier),
    apercu: faits.length ? { nom: e.nom, faits: faits.map((p) => (p.valeur === null ? p.libelle : `${p.libelle} ${p.valeur}`)).join(' · ') } : undefined,
    fin: `${blessures ? `<span class="raison">${esc(blessures.libelle)} ${esc(blessures.valeur ?? '')}</span>` : ''}${gestes.map((b) => plaque(esc(b.libelle), gesteOuRefus(b), { taille: 'petite', fermee: b.refus !== null })).join('')}`,
  });
};
/** Un geste de la chose ouverte en plaque : un bouton, armé quand il a le focus ; une liste, vers sa première valeur. */
const gesteDObjet = (e: Element) => {
  if (e.type === 'bouton') return plaque(esc(e.libelle), gesteOuRefus(e), { armee: e.focus || e.presse, fermee: e.refus !== null, taille: 'petite' });
  if (e.type !== 'choix' && e.type !== 'liste') return '';
  const [vers] = e.valeurs;
  return plaque(esc(e.libelle), vers ? gesteOuRefus(vers) : '', { fermee: e.refus !== null || !vers, prix: vers ? esc(vers.libelle) : '', taille: 'petite' });
};
/** Une liste de valeurs à choisir dans la chose ouverte : son intertitre, `note` à sa suite, chaque valeur en ligne,
 *  la pressée cochée, la refusée pâlie, ce qu'elle tait au bout ; les Sorts à lier, deux par rang. */
const valeursDu = (c: Choix, note: string, d: DessinsDeLHote) =>
  `${rubrique({ texte: esc(c.libelle), note })}<div${c.id === 'lier' ? ' class="deux"' : ''}>${c.valeurs.map((s) => ligneDeListe({ marque: puceDeListe(s.presse ? d.icone('interface/fait') : undefined), nom: esc(s.libelle), cle: esc(s.libelle), choisie: s.presse, refus: s.refus, attrs: gesteDuBouton(s), fin: `<span class="cout">${esc(s.detail ?? '')}</span>` })).join('')}</div>`;

/** Ce qu'un niveau de carrière demande encore (`passage`) : chaque condition en ligne, cochée une fois remplie, et où le
 *  héros en est. */
const passageDu = (e: Entite, d: DessinsDeLHote) =>
  `${rubrique({ texte: esc(e.nom) })}<div class="passage">${e.elements.filter((x): x is Puce => x.type === 'puce').map((c) =>
    ligneDeListe({ marque: puceDeListe(c.ton === 'reussite' ? d.icone('interface/fait') : undefined), nom: esc(c.libelle), cle: esc(c.libelle), fin: `<span class="val chiffres">${esc(c.valeur ?? '')}</span>` })).join('')}</div>`;
/** Une part de ce qu'un niveau de carrière ouvre et donne (`apport/<k>`) : son nom, chaque chose en mention. */
const apportDu = (e: Entite) =>
  `${rubrique({ texte: esc(e.nom) })}<div class="mentions">${e.elements.filter((x): x is Puce => x.type === 'puce').map((p) => mentionDe(p, genreDe(p.id)!)).join('')}</div>`;

/** La chose ouverte (`fiche.objet`), une seule forme pour toute chose de la fiche (possession, Talent, Compétence,
 *  Sort, Trait, Atout, État, Caractéristique, espèce, carrière, localisation) : son cartouche (le dessin, le nom et
 *  ce qu'elle est, de sa `page`), ses faits (`fait/`), ce que le groupe sait de l'objet et ce qu'il en ignore (`savoir`, ses Qualités,
 *  ses runes, le sommeil de sa magie), ce qu'un niveau de carrière demande encore et ce qu'il donne
 *  (`passage`, `apport/`), les niveaux de sa carrière (`parcours`), le texte du livre (`texte`) qui défile, sa `source` et ses
 *  listes à choisir à sa suite (les carrières où passer), ses gestes restant en vue ; sans texte, ses listes sous ses
 *  faits (les Sorts auxquels la lier, `lier` ; ce qu'une localisation peut porter) ; son entraînement
 *  (`entrainement`), la nature d'une Faveur, son solde et ce que coûte la rompre ; ses gestes, deux par rang, celui
 *  qui ouvre le Compendium sur elle (`renvoi`) le dernier. */
function ouvertDu(o: Entite, d: DessinsDeLHote): string {
  const els = o.page?.elements ?? [];
  const icone = iconeDe(o.page);
  const faits = els.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('fait/'));
  const listes = els.filter((e): e is Choix => e.type === 'choix' || e.type === 'liste');
  const entrainement = entiteDe(els, 'entrainement');
  const texte = ligneDe(els, 'texte');
  const source = ligneDe(els, 'source');
  const nature = ligneDe(els, 'nature');
  const solde = jaugeDe(els, 'solde');
  const rompre = puceDe(els, 'rompre');
  const coche = d.icone('interface/fait');
  const renvoi = boutonDe(o.elements, 'renvoi');
  const choix = (ls: readonly Choix[]) => ls.map((l) => valeursDu(l, l.id === 'lier' ? MOTS.lier : '', d)).join('');
  const choisir = choix(listes.filter((l) => l.id !== 'parcours'));
  const passage = entiteDe(els, 'passage');
  const apports = els.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('apport/'));
  const savoir = ligneDe(o.elements, 'savoir'), dort = puceDe(o.elements, 'dort');
  const sues = o.elements.filter((e): e is Puce => e.type === 'puce' && genreDe(e.id) !== undefined);
  const enTete = `${passage ? passageDu(passage, d) : ''}${apports.map(apportDu).join('')}${choix(listes.filter((l) => l.id === 'parcours'))}`;
  return `<div class="chose-ouverte">${cartouche({ icone: d.icone(icone ?? 'objet/divers'), nom: esc(o.page?.nom ?? o.nom), sous: esc(ligneDe(els, 'sous')?.texte ?? ''), cle: 'objet ouvert' })}
    ${faits.length ? `<div class="faits trois">${faits.map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'empilee', cle: esc(f.libelle) })).join('')}</div>` : ''}
    ${savoir ? glose({ texte: esc(savoir.texte) }) : ''}${sues.length ? `<div class="mentions">${sues.map((p) => mentionDe(p, genreDe(p.id)!)).join('')}</div>` : ''}${dort ? glose({ texte: [dort.libelle, dort.valeur ?? []].flat().map(esc).join(separateur()) }) : ''}
    ${texte || enTete || listes.length > 1 ? defile(`${enTete}${texte ? prose([texte.texte], 'texte du livre', { table: d.table }) : ''}${source ? glose({ texte: esc(source.texte) }) : ''}${choisir}`, { classe: 'livre', cle: 'texte du livre', liste: !texte || !!enTete }) : choisir}
    ${entrainement ? `<div class="tete-l">${rubrique({ texte: esc(entrainement.nom) })}${etiquette({ texte: esc(puceDe(entrainement.elements, 'reste')?.libelle ?? ''), variante: 'compte', teinte: 'or' })}</div>${entrainement.elements.filter((e): e is Bouton => e.type === 'bouton').map((x) => ligneDeListe({
      marque: x.presse ? rond(coche, 'Fait', '', 'menu', { arme: true, marque: true }) : '<i class="trou"></i>', nom: esc(x.libelle), cle: esc(x.libelle),
      fin: x.presse ? rubrique({ texte: `${esc(x.detail ?? '')}${separateur()}${MOTS.acquis}` }) : plaque('', gesteOuRefus(x), { prix: esc(x.detail ?? ''), taille: 'petite', fermee: x.refus !== null }) })).join('')}` : ''}
    ${nature ? `${prose([nature.texte], 'nature de la Faveur', { classe: 'nature' })}${solde ? ligneDeListe({ nom: esc(solde.libelle), fin: `<span class="val">${solde.courant} / ${solde.max}</span>` }) : ''}
      ${rompre ? glose({ texte: esc(rompre.libelle), variante: 'avertissement' }) : ''}` : ''}
    <div class="gestes-o">${[...o.elements.filter((e) => e !== renvoi), ...(renvoi ? [renvoi] : [])].map(gesteDObjet).join('')}</div></div>`;
}
/** Le volet, à droite de toute page : la chose ouverte, ou l'invite à en ouvrir une ; il tient sa place ouvert comme
 *  fermé. */
const voletDu = (objet: Entite | undefined, d: DessinsDeLHote) => (objet ? ouvertDu(objet, d) : `<div class="chose-ouverte sans">${glose({ texte: MOTS.rien, variante: 'consigne' })}</div>`);
/** Une page et son volet : la page à gauche, son `pied` dessous, à droite ce que la page pose en `tete` de colonne puis le volet. */
const feuillet = (page: string, objet: Entite | undefined, d: DessinsDeLHote, tete = '', pied = '') => `<div class="page-a-volet"><div class="page-de-fiche">${page}${pied}</div><div class="colonne-du-volet">${tete}${voletDu(objet, d)}</div></div>`;

/** Une arme de la page des Attaques en carte illustrée : son dessin, son nom, son Test, ses Dégâts (`degats`, leur
 *  total entre parenthèses), son Allonge ou sa Portée, ses Atouts et Défauts en pastilles qui ouvrent le Compendium, la
 *  note de ses Dégâts conditionnels ; son renvoi au Compendium, le geste de la carte. */
const armeDu = (a: Entite, d: DessinsDeLHote) => {
  const els = a.elements;
  const test = puceDe(els, 'test');
  const [degats, total] = [puceDe(els, 'degats'), puceDe(els, 'degats/total')];
  const mesure = (p: Puce, valeur = esc(p.valeur ?? '')) => ({ libelle: esc(p.libelle), valeur });
  const portee = puceDe(els, 'allonge') ?? puceDe(els, 'portee');
  const conditionnels = puceDe(els, 'conditionnels');
  const renvoi = boutonDe(els, 'renvoi');
  return carteIllustree({
    vignette: picto(d.icone(iconeDe(a) ?? 'objet/divers'), 100, '', 1.3), nom: esc(a.nom),
    ...(test ? { test: { libelle: esc(test.libelle), valeur: test.valeur ?? '' } } : {}),
    mesures: [...(degats ? [mesure(degats, `${esc(degats.valeur ?? '')}${total ? ` (${esc(total.valeur ?? '')})` : ''}`)] : []), ...(portee ? [mesure(portee)] : [])],
    atouts: els.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('qualite/')).map((q) => mentionDe(q, 'trait')),
    corps: conditionnels ? glose({ texte: esc(conditionnels.libelle) }) : '',
    attrs: renvoi ? gesteDuBouton(renvoi) : '',
  });
};

/** La page des Attaques ouverte : chaque arme en carte illustrée (`armeDu`), l'une sous l'autre, qui défilent. */
const pageDesAttaques = (page: Entite, d: DessinsDeLHote) =>
  ({ page: defile(page.elements.flatMap((e) => (e.type === 'entite' ? [armeDu(e, d)] : [])).join(''), { classe: 'attaques', liste: true }) });

/** L'armure portée (`armure`) en table : une rangée par localisation, la pièce de chacune de ses couches (`couche/`,
 *  son nom, vide sans valeur, cernée quand elle est la chose ouverte, ton `reussite`, son aperçu au survol) qui ouvre
 *  au volet la pièce, ou l'emplacement vide, à la presse, et
 *  ses Points d'Armure (`pa`) ; une rangée sans couche (la cape) tient sa pièce sur la largeur des couches. */
const armureDu = (e: Entite) => {
  const rangees = e.elements.filter((x): x is Entite => x.type === 'entite');
  const couches = (r: Entite) => r.elements.filter((x): x is Puce => x.type === 'puce' && x.id.startsWith('couche/'));
  const piece = (p: Puce, large = false) => `<span class="couche${large ? ' large' : ''}${p.valeur === null ? ' sans' : ''}${p.ton === 'reussite' ? ' choisie' : ''}" ${gesteDeLaPuce(p)}${p.valeur === null ? '' : ` data-texte="piece ${esc(p.valeur)}"`}>${esc(p.valeur ?? MOTS.sans)}</span>`;
  const modele = rangees.find((r) => couches(r).length);
  return `<div class="armure">${rubrique({ texte: esc(e.nom) })}<div class="table"><i></i>${modele ? `${couches(modele).map((c) => `<i>${esc(c.libelle)}</i>`).join('')}<i class="pa">${esc(puceDe(modele.elements, 'pa')?.libelle ?? '')}</i>` : ''}
    ${rangees.map((r) => `<b>${esc(r.nom)}</b>${couches(r).length ? couches(r).map((c) => piece(c)).join('') : r.elements.flatMap((x) => (x.type === 'puce' ? [piece(x, true)] : [])).join('')}<span class="val pa">${esc(puceDe(r.elements, 'pa')?.valeur ?? '')}</span>`).join('')}</div></div>`;
};

/** La page des possessions ouverte : l'armure portée par localisation (`armure`), sous elle la liste qui défile, ce
 *  qui est porté (`porte`), en vrac ou rangé (`vrac`), les biens (`bienDu`), les Faveurs dues (`faveurs`), les Contacts (`contacts`), l'expert (`experts`),
 *  puis tout autre élément de la section (`elements`), une mention sous son titre, sans que nul ne se perde ; en tête de la colonne du volet,
 *  les panoplies (`panoplies`) l'une sous l'autre, ce à quoi elles servent au survol de leur titre, et le geste qui en
 *  crée une. */
function pageDesPossessions(page: Entite, d: DessinsDeLHote, elements: readonly Element[]): { page: string; tete: string } {
  const armure = entiteDe(page.elements, 'armure');
  const panoplies = entiteDe(page.elements, 'panoplies');
  const creer = panoplies && boutonDe(panoplies.elements, 'creer');
  const groupe = (id: string, titre: string, contenu: string) => `<div class="groupe" data-groupe="${id}">${rubrique({ texte: esc(titre) })}<div class="lignes">${contenu}</div></div>`;
  const lignes = (e: Entite | undefined, piece: (b: Bouton, d: DessinsDeLHote) => string) => (e ? groupe(e.id, e.nom, e.elements.filter((x): x is Bouton => x.type === 'bouton').map((b) => piece(b, d)).join('')) : '');
  const biens = elements.filter((e): e is Entite => e.type === 'entite');
  const autres = elements.filter((e) => e.type !== 'entite' && !e.id.startsWith('possession/'));
  const sets = panoplies?.elements.filter((e): e is Entite => e.type === 'entite') ?? [];
  return {
    page: `<div class="inventaire">${armure ? armureDu(armure) : ''}
        ${defile(`${lignes(entiteDe(page.elements, 'porte'), objetDu)}
          ${lignes(entiteDe(page.elements, 'vrac'), objetDu)}
          ${biens.length ? groupe('biens', MOTS.biens, biens.map(bienDu).join('')) : ''}
          ${lignes(entiteDe(page.elements, 'faveurs'), faveurDu)}
          ${lignes(entiteDe(page.elements, 'contacts'), contactDu)}
          ${lignes(entiteDe(page.elements, 'experts'), expertDu)}
          ${autres.map((e) => (e.type === 'puce' ? groupe(e.id, e.libelle, glose({ texte: esc(e.valeur ?? '') })) : dessinerLesElements([e], d))).join('')}`, { classe: 'liste', liste: true })}</div>`,
    tete: panoplies ? `<div class="tenue"><div class="aide"${apercuDe({ nom: esc(panoplies.nom), texte: MOTS.aide })}>${rubrique({ texte: esc(panoplies.nom), note: MOTS.panoplies })}</div>
          <div class="sets">${sets.map((s) => setDu(s, d)).join('')}<div class="set neuf"${creer ? ` ${gesteDuBouton(creer)} data-bulle="${esc(creer.libelle)}"` : ''}>${picto(d.icone('interface/ajouter'), 16, '', 1.8)}</div></div></div>` : '',
  };
}

/** Un terme d'une section : une puce (Compétence, Talent, Sort, Trait), ou l'intertitre d'un groupe de termes
 *  (une ligne `groupe/`). */
const estUnTerme = (e: Element): e is Puce | Ligne => e.type === 'puce' || (e.type === 'ligne' && e.id.startsWith('groupe/'));
/** Une section de termes : chacun en ligne, l'ouvert (ton `reussite`) choisi, son aperçu au survol, le volet à la
 *  presse ; au bout de sa ligne, ce qui le compose (sa `page` : sa `caracteristique`, ses `augmentations`), sa
 *  valeur, et le geste qui l'achète (`acheter`, ce qu'il coûte, refusé en bulle) ; dès qu'un terme dit ce qui le
 *  compose, la table en titre les colonnes ; un intertitre par groupe ; la liste défile. */
const pageDesTermes = (termes: readonly (Puce | Ligne)[]) => {
  const part = (p: Puce, id: string) => p.page && puceDe(p.page.elements, id);
  const compose = termes.some((t) => t.type === 'puce' && part(t, 'augmentations'));
  const achete = termes.some((t) => t.type === 'puce' && t.page && boutonDe(t.page.elements, 'acheter'));
  const colonnes = (carac: string, aug: string, valeur: string) => `${compose ? `<span class="de">${carac}</span><span class="aug">${aug}</span>` : ''}<span class="val">${valeur}</span>`;
  return defile(`<div class="termes${compose ? ' composes' : ''}${achete ? ' achetes' : ''}">${compose ? `<div class="tete-de-table">${colonnes(MOTS.caracteristique, MOTS.augmentations, '')}</div>` : ''}${termes.map((t) => {
    if (t.type === 'ligne') return rubrique({ texte: esc(t.texte) });
    const [carac, aug, acheter] = [part(t, 'caracteristique'), part(t, 'augmentations'), t.page && boutonDe(t.page.elements, 'acheter')];
    return ligneDeListe({
      nom: esc(t.libelle), cle: esc(t.libelle), choisie: t.ton === 'reussite', attrs: gesteDeLaPuce(t),
      fin: `${colonnes(carac ? `${esc(carac.libelle)} ${esc(carac.valeur ?? '')}` : '', esc(aug?.valeur ?? ''), esc(t.valeur ?? ''))}${acheter ? plaque(esc(acheter.libelle), gesteOuRefus(acheter), { prix: esc(acheter.detail ?? ''), taille: 'petite', fermee: acheter.refus !== null }) : achete ? '<i class="sans-achat"></i>' : ''}`,
    });
  }).join('')}</div>`, { liste: true });
};

/** Une part du parcours (`carriere`, `ambition/`, `destinee`) : ce qu'elle est, son nom, son texte, ce que le niveau demande
 *  (`passageDu`), les étapes cochées une fois franchies, ses gestes, chacun la raison qui le ferme écrite dessous ; le
 *  texte à écrire, replié. */
const partDuParcours = (e: Entite, d: DessinsDeLHote) => {
  const genre = e.id.split('/')[0] as keyof typeof MOTS.parcours;
  const passage = entiteDe(e.elements, 'passage');
  const etapes = e.elements.filter((x): x is Puce => x.type === 'puce');
  const boutons = e.elements.filter((x): x is Bouton => x.type === 'bouton');
  const ecrire = e.elements.filter((x) => x.type === 'formulaire');
  return `<section class="part-du-parcours" data-part="${genre}">${rubrique({ texte: MOTS.parcours[genre] })}${nomme({ texte: esc(e.nom) })}
    ${prose(e.elements.flatMap((x) => (x.type === 'ligne' ? [x.texte] : [])), genre)}${passage ? passageDu(passage, d) : ''}
    ${etapes.map((p) => ligneDeListe({ marque: puceDeListe(p.ton === 'reussite' ? d.icone('interface/fait') : undefined), nom: esc(p.libelle), cle: esc(p.libelle) })).join('')}
    <div class="gestes-du-parcours">${boutons.map((b) => `<div>${gesteDObjet(b)}${b.refus ? glose({ texte: esc(b.refus) }) : ''}</div>`).join('')}</div>
    ${ecrire.length ? `<details><summary>${MOTS.ecrire}</summary>${dessinerLesElements(ecrire, d)}</details>` : ''}</section>`;
};
/** La page du parcours : ses parts en deux colonnes sur toute la largeur, en une quand une chose est ouverte au volet. */
const pageDuParcours = (elements: readonly Element[], d: DessinsDeLHote) =>
  defile(elements.flatMap((e) => (e.type === 'entite' ? [partDuParcours(e, d)] : [])).join(''), { classe: 'parcours', liste: true });

/** Le rendu de la page d'une section, par la place de la table `FICHE` qui la tient. */
const PAGES_PAR_PLACE: Partial<Record<keyof typeof FICHE.cadres[1]['places'], (page: Entite, d: DessinsDeLHote, elements: readonly Element[]) => { page: string; tete?: string }>> = {
  'onglet-1': pageDesAttaques,
  'onglet-5': pageDesPossessions,
};

/** La classe de la puce du porteur ouverte au volet (ton `reussite`) : choisie, comme la ligne et la couche ouvertes. */
const choisieSiOuverte = (p: Puce) => (p.ton === 'reussite' ? ' class="choisie"' : '');

/** La fiche du héros (`FICHE`) sur les zones `z` : l'identité (le portrait de son porteur par son id, `d.portrait`, ses
 *  réserves en jetons à côté de lui, son nom, qui porte le geste de la ligne qui le répéterait, ses lignes, ses mesures, sa bourse, ses PX et son renvoi au Compendium sur un rang, ses
 *  États, son profil en cases) ; en tête de la colonne du volet, ce que son propriétaire lui donne et sa place dans la bande ;
 *  les sections, l'onglet de chacune à sa place tant que la table les prend toutes (celles qu'une place absorbe sans
 *  onglet), tous se partageant la largeur du
 *  cadre dès qu'une section est hors de la table ; l'ouverte (`o.pressee`, la première sinon) en page quand elle en a
 *  une, par la place qui la tient (`PAGES_PAR_PLACE`), en termes quand elle n'a que des termes (`pageDesTermes`), le parcours en parts (`pageDuParcours`), ses
 *  éléments sinon, et le volet à sa droite (`feuillet`) ; le profil, chaque case sous sa valeur ce qui la compose
 *  (sa `page` : l'`initiale`, ses `augmentations`), l'ouverte cernée ; la croix ; `o.avis`, le refus que l'hôte dit ; `o.coin`, ce qu'il pose au coin bas-droit de l'écran
 *  (`coins`) ; le groupe au socle. */
export function ficheDuHeros(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: { pressee?: string; avis?: string; coin?: string } = {}): string {
  const [identite, sections] = FICHE.cadres;
  const porteur = z['fiche.porteur']?.[0];
  if (!porteur) return '';
  const lues = { 'fiche.porteur': porteur.elements };
  const puces = elementsDeLaPlace(identite.places.nom, lues).filter((e): e is Puce => e.type === 'puce');
  const ouvrable = (e: Puce) => `<span${choisieSiOuverte(e)} ${gesteDeLaPuce(e)}>${esc(e.libelle)}</span>`;
  const duNom = puces.find((e) => e.libelle === porteur.nom);
  const lignes = puces.filter((e) => e !== duNom).map((e) => `<div class="l">${ouvrable(e)}</div>`);
  const mesures = elementsDeLaPlace(identite.places.mesures, lues).flatMap((e) => (e.type === 'jauge' ? [mesureDe(e)] : []));
  const jetons = elementsDeLaPlace(identite.places.reserves, lues).filter((e): e is Puce => e.type === 'puce');
  const placesDuPorteur = Object.values(identite.places).flatMap((p) => elementsDeLaPlace(p, lues));
  const don = porteur.elements.filter((e) => e.id.startsWith('proprietaire') || ['donner-des-px', 'mener', 'rang'].includes(e.id));
  const restes = [...porteur.elements.filter((e) => !placesDuPorteur.includes(e) && !don.includes(e)), ...(z['fiche.source'] ?? [])];
  const reste = (e: Element) => (e.type === 'puce' && !genreDe(e.id) ? `<span${choisieSiOuverte(e)} ${gesteDeLaPuce(e)}>${etiquette({ texte: esc(e.libelle), variante: e.jeu ? 'pastille' : 'rectangle', teinte: TEINTE[e.ton], ...(e.valeur === null ? {} : { valeur: esc(e.valeur) }) })}</span>` : dessinerLesElements([e], d));
  const possede = restes.some((e) => e.id === 'experience') ? ['bourse', 'experience', 'renvoi'] : ['bourse'];
  const avoirs = restes.filter((e) => possede.includes(e.id));
  const cases = (z['fiche.profil'] ?? []).map((p) => {
    const [initiale, augmentations] = [p.page && puceDe(p.page.elements, 'initiale'), p.page && puceDe(p.page.elements, 'augmentations')];
    return caseDeCarac({
      abr: p.libelle, valeur: esc(p.valeur ?? ''), marquee: p.ton === 'reussite', attrs: gesteDeLaPuce(p),
      ...(initiale && augmentations?.valeur ? { sous: `<span class="compose chiffres">${esc(initiale.valeur ?? '')} <b>${esc(augmentations.valeur)}</b></span>` } : {}),
    });
  }).join('');
  const tete = auxPlaces('identite-du-heros', {
    portrait: d.portrait(porteur.id, 'affiche'),
    reserves: reserves(jetonsDesReserves(jetons, d), 'grand'),
    nom: `${nomme({ texte: duNom ? ouvrable(duNom) : esc(porteur.nom), taille: 'grand', cle: 'nom' })}${lignes.join('')}`,
    mesures: mesures.join(''),
    etats: `${avoirs.length ? `<div class="avoirs">${avoirs.map((e) => (e.type === 'bouton' ? gesteDObjet(e) : reste(e))).join('')}</div>` : ''}${restes.filter((e) => !avoirs.includes(e)).map(reste).join('')}`,
    profil: cases && `${rubrique({ texte: MOTS.profil })}<div class="profil-en-cases">${cases}</div>`,
  }, 'ficheDuHeros');
  const toutes = z['fiche.sections'] ?? [];
  const placees = Object.entries(sections.places).flatMap(([ou, p]) => elementsDeLaPlace({ ...p, ids: p.ids.slice(0, 1) }, z).flatMap((e) => (e.type === 'entite' ? [[ou, e] as const] : [])));
  const prises = Object.values(sections.places).flatMap((p) => elementsDeLaPlace(p, z));
  const autres = toutes.filter((e) => !prises.includes(e));
  const ouverte = toutes.find((e) => e.id === o.pressee) ?? placees[0]?.[1] ?? toutes[0];
  const ancre = (id: string) => (autres.length ? 'data-onglet="partage"' : aLaPlace('sections-du-heros', Object.keys(sections.places)[placees.findIndex(([, e]) => e.id === id)], 'ficheDuHeros'));
  const tetes: [string, string][] = [...placees.map(([, e]) => e), ...autres].map((e) => [e.id, esc(e.nom)]);
  const objet = z['fiche.objet']?.[0];
  const rendu = PAGES_PAR_PLACE[placees.find(([, e]) => e === ouverte)?.[0] as keyof typeof PAGES_PAR_PLACE];
  const elements = ouverte?.elements ?? [];
  const parcours = ouverte?.id === 'section/parcours';
  const { page, tete: enTete = '' } = parcours ? { page: pageDuParcours(elements, d) } : ouverte?.page && rendu ? rendu(ouverte.page, d, elements)
    : { page: elements.length && elements.every(estUnTerme) ? pageDesTermes(elements) : defile(dessinerLesElements(elements, d), { liste: true }) };
  const contenu = parcours && !objet && !don.length ? page : feuillet(page, objet, d, `${don.length ? `<div class="tenue">${dessinerLesElements(don, d)}</div>` : ''}${enTete}`, z['fiche.rapides']?.length ? `<div class="raccourcis">${rubrique({ texte: MOTS.raccourcis })}<div>${rapidesDeLaFiche(z['fiche.rapides'], d)}</div></div>` : '');
  const fermer = z['fiche.gestes']?.find((b) => b.id === 'fermer');
  const heros = z['groupe.heros'] ?? [];
  const cadres = [
    '<div id="mur" class="bois"></div>',
    cadreA(CADRES['identite-du-heros'], tete, { classe: 'panneau-de-pieces identite-du-heros', attrs: 'id="identite" data-piece="identite-du-heros"' }),
    cadreA(CADRES['sections-du-heros'], contenu, { tete: onglets(tetes, ouverte?.id ?? '', { place: ancre }), classe: 'panneau-de-pieces sections', attrs: 'id="sections" data-piece="sections-du-heros"' }),
    fermer ? croix(d.icone('interface/fermer'), `data-piece="fermer" ${gesteDuBouton(fermer)}`) : '',
    o.avis ?? '',
    o.coin ? coins(o.coin, 'data-piece="coins"') : '',
    heros.length ? bandeauDesHeros(heros, d) : '',
  ].join('');
  return ecran({ nom: porteur.nom, cadres });
}
