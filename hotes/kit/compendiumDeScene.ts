/**
 * LE COMPENDIUM EN SCÈNE (MyEdO/game#7066, MyEdO/game#7875) : la liste de la catégorie et ses filtres, l'entrée lue ou son atelier, ce qui y
 * renvoie ; l'Index prend leur place. Zones `compendium.*` de `src/hote/compendium.ts` ; feuille `compendiumDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Formulaire, Puce } from '../../src/hote/elements';
import { horsDeLaPartie } from './accueilDeScene';
import { designe, gesteDuBouton, saisieALaPlace, type DessinsDeLHote } from './elements';
import { aLaSuite, choseDe, estDuProfil, profilDeScene, saisieDeScene } from './elementsDeScene';
import { apercuDe, esc } from './kit';
import { prose, type LecteurDeTable } from './pages';
import {
  appelDeScene, chosesDeScene, chosesLuesDeScene, gesteDuBoutonDeScene, ligneDeScene, outilsDeScene, pageDeScene, panneauDeScene, pucesDeScene, rechercheDeScene, type ChoseDeScene, type GesteDeScene, type PuceDeScene, type Regardee,
} from './piecesDeScene';
import { pluriel } from './textes';

const MOTS = {
  titre: 'Compendium', index: 'Index', resultats: 'Résultats', introuvable: 'Aucune entrée à ce nom', atelier: 'Atelier', replier: 'moins',
  rien: 'Choisissez une entrée de la liste.', absents: 'Ce que l’entrée ne porte pas', designee: 'Ces entrées la désignent : « Supprimer » est fermé',
};

/** Ce que l'hôte tient du Compendium entre deux vues : l'`index` ouvert, le groupe de renvois ouvert (`onglet`, l'id de son entité), la facette dont
 *  toutes les valeurs sont montrées (`deplie`, l'id de son choix). */
export interface TenueDuCompendium { index?: boolean; onglet?: string; deplie?: string }
export interface VueDuCompendium { zones: Partial<ZonesDeLEcran>; tenue: TenueDuCompendium }

/** Combien de valeurs une facette repliée montre. */
const VALEURS_REPLIEES = 2;

/** Le renvoi vers une entrée, dans un texte ; `attrs`, ceux du geste qui le suit. */
const renvoi = (texte: string, attrs: string): string => `<span class="gs-renvoi" role="button" tabindex="0" ${attrs}>${esc(texte)}</span>`;
/** L'initiale d'un nom au rail de lettres : sa première lettre sans accent, en capitale. */
const initiale = (nom: string): string => (nom.normalize('NFD')[0] ?? '').toUpperCase();
const valeursDe = (choix: readonly Choix[]): Bouton[] => choix.flatMap((c) => c.valeurs);
const texteDe = (e: Entite | undefined, id: string): string => {
  const l = e?.elements.find((x) => x.type === 'ligne' && x.id === id);
  return l?.type === 'ligne' ? l.texte : '';
};

/** La prose `texte` d'une entrée, chaque lien de `liens`, dans l'ordre où le texte les porte, rendu en renvoi. */
export function proseARenvois(texte: string, liens: readonly { texte: string; attrs: string }[], table?: LecteurDeTable): string {
  let curseur = 0;
  const jalonne = liens.reduce((t, l, k) => {
    const ou = t.indexOf(l.texte, curseur);
    if (ou < 0) return t;
    const jalon = String.fromCharCode(0xe000 + k);
    curseur = ou + jalon.length;
    return `${t.slice(0, ou)}${jalon}${t.slice(ou + l.texte.length)}`;
  }, texte);
  return prose([jalonne], 'description', { table }).replace(/[\ue000-\uf8ff]/g, (j) => {
    const l = liens[j.charCodeAt(0) - 0xe000];
    return renvoi(l.texte, l.attrs);
  });
}

/** Un fait de la fiche à son dessin ; celui qui désigne une entrée y mène. */
const faitDe = (e: Puce | Bouton): ChoseDeScene => (e.type === 'puce' ? choseDe(e)
  : { dessin: e.icone, nom: e.couple?.rubrique ?? e.libelle, valeur: e.couple?.valeur, attrs: gesteDuBouton(e), apercu: apercuDe(e.apercu) });
/** Les entrées `bs` où la fiche mène : à leurs dessins quand toutes en ont un, sinon en liste de renvois ; leur `detail` au bout. */
const menantA = (bs: readonly Bouton[], d: DessinsDeLHote): string => (bs.every((b) => b.icone)
  ? chosesDeScene(bs.map((b) => ({ dessin: b.icone, nom: b.libelle, mot: b.detail ?? undefined, attrs: gesteDuBouton(b), apercu: apercuDe(b.apercu) })), d)
  : `<ul class="gs-renvois">${bs.map((b) => `<li>${renvoi(b.libelle, gesteDuBouton(b))}${b.detail ? ` <em>${esc(b.detail)}</em>` : ''}</li>`).join('')}</ul>`);

/** Les éléments `els` de la fiche, ceux d'une sorte ensemble : son profil en chiffres ; ses faits, un bouton à `couple` parmi eux ; ses mots, sans dessin ; une ligne en
 *  paragraphe, sous elle quand elle porte un détail ; les autres boutons, où la fiche mène. */
function corpsDeLEntree(els: readonly Element[], d: DessinsDeLHote): string {
  const sorteDe = (e: Element): 'profil' | 'fait' | 'mot' | 'lien' | 'ligne' => (e.type === 'puce' ? (estDuProfil(e) ? 'profil' : e.icone ? 'fait' : 'mot') : e.type === 'bouton' ? (e.couple ? 'fait' : 'lien') : 'ligne');
  const suites: Element[][] = [];
  for (const e of els) {
    const derniere = suites[suites.length - 1] as Element[] | undefined;
    if (derniere && sorteDe(derniere[0]) === sorteDe(e)) derniere.push(e);
    else suites.push([e]);
  }
  return suites.map((suite) => {
    switch (sorteDe(suite[0])) {
      case 'profil': return profilDeScene(suite as Puce[]);
      case 'fait': return chosesLuesDeScene((suite as (Puce | Bouton)[]).map(faitDe), d, { menent: true });
      case 'mot': return pucesDeScene((suite as Puce[]).map((p) => ({ nom: p.libelle, valeur: p.valeur })));
      case 'lien': return menantA(suite as Bouton[], d);
      case 'ligne': return suite.map((e) => (e.type === 'ligne' ? (e.detail ? `<h3>${esc(e.texte)}</h3>${prose([e.detail], esc(e.id))}` : prose([e.texte], esc(e.id))) : '')).join('');
    }
  }).join('');
}

type Atelier = NonNullable<ZonesDeLEcran['compendium.atelier']>;
/** Les gestes de l'atelier ouvert, hors de son formulaire : au pied de la fiche. */
const GESTES_DE_L_ATELIER = ['enregistrer', 'abandonner', 'supprimer'];

/** Le formulaire de l'atelier ouvert : ses champs courts côte à côte, l'identifiant après le premier ; le reste à sa largeur, l'aide d'un champ, sa
 *  `page`, dessous ; puis ce que l'entrée ne porte pas, qui l'ajoute. */
function formulaireDeLAtelier(els: Atelier, d: DessinsDeLHote): string {
  const champs = els.filter((e) => e.id !== 'titre' && !GESTES_DE_L_ATELIER.includes(e.id));
  const ajouts = champs.filter((e): e is Bouton => e.type === 'bouton' && e.id.endsWith('/ajouter'));
  const identifiant = champs.filter((e) => e.id === 'identifier');
  const corps = champs.filter((e) => !identifiant.includes(e) && !ajouts.includes(e as Bouton));
  const premier = corps.findIndex((e) => e.type === 'formulaire');
  const aide = (page: Entite) => `<small>${page.elements.map((x) => (x.type === 'bouton' ? renvoi(x.libelle, gesteDuBouton(x)) : x.type === 'ligne' ? esc(x.texte) : '')).join(' ')}</small>`;
  const champDe = (f: Formulaire) =>
    `<form class="${f.champs.some((c) => c.type === 'saisieMultiligne') ? 'long' : ''}" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit">${f.champs.map(saisieDeScene).join('')}${f.page ? aide(f.page) : ''}</form>`;
  return `<div class="gs-formulaire">${[...corps.slice(0, premier + 1), ...identifiant, ...corps.slice(premier + 1)].map((e) => (e.type === 'formulaire' ? champDe(e) : `<div class="long">${aLaSuite([e], d)}</div>`)).join('')}</div>${
    ajouts.length ? `<h3>${MOTS.absents}</h3>${pucesDeScene(ajouts.map((b) => ({ nom: b.libelle, attrs: gesteDuBouton(b) })))}` : ''}`;
}

/** Le champ où chercher que porte le formulaire `f`, écrit à mesure, à sa `touche`. */
function chercher(f: Formulaire, touche: string): string {
  const c = f.champs.find((x) => x.type === 'saisieTexte');
  return c?.type === 'saisieTexte' ? `<form ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit" data-au-fil>${saisieALaPlace(c, rechercheDeScene({ nom: f.libelle, valeur: c.valeur, attrs: `data-champ="${esc(f.id)}"`, touche }))}</form>` : '';
}

/** Ce que cherche la recherche des zones `z`, vide sans elle. */
export function termeCherche(z: Partial<ZonesDeLEcran>): string {
  const c = (z['compendium.recherche'] ?? []).flatMap((e) => (e.type === 'formulaire' ? e.champs : [])).find((x) => x.type === 'saisieTexte');
  return c?.type === 'saisieTexte' ? c.valeur.trim() : '';
}

/** Le Compendium : en tête, où l'on est, la recherche, l'historique, l'Index et l'atelier ; dessous la liste de la catégorie ou les résultats d'une
 *  recherche, l'entrée lue ou ouverte à l'atelier, ses renvois par groupe ; une entrée épinglée prend leur place à côté de l'entrée lue. Faute de catégorie consultée, de recherche et de refus à dire, l'Index s'ouvre. */
export function compendiumDeScene({ zones: z, tenue }: VueDuCompendium, d: DessinsDeLHote): string {
  const zoneFamilles = z['compendium.familles'] ?? [], groupes = z['compendium.categories'] ?? [], cherche = z['compendium.recherche'] ?? [];
  const listes = z['compendium.liste'] ?? [], entites = z['compendium.fiche'] ?? [], epinglee = z['compendium.epinglee'] ?? [], gestes = z['compendium.gestes'] ?? [], atelier: Atelier = z['compendium.atelier'] ?? [];
  const estChoix = (e: Element | Choix | Formulaire | Puce): e is Choix => e.type === 'choix' || e.type === 'liste';
  const familles = valeursDe(zoneFamilles.filter(estChoix)), famille = familles.find((b) => b.presse), categorie = valeursDe(groupes).find((b) => b.presse);
  const resultats = listes.filter((c) => c.id.startsWith('resultats/')), entrees = listes.find((c) => c.id === 'entrees');
  const ouvert = atelier.some((e) => e.id === 'titre');
  const teteDe = (es: readonly Entite[]) => es.find((e) => e.id === 'tete'), gesteDeLaPage = (id: string) => gestes.find((b) => b.id === id);
  const tete = teteDe(entites), teteEpinglee = ouvert ? undefined : teteDe(epinglee);
  const trouves = valeursDe(resultats).length;
  const refus = (z['compendium.etat'] ?? []).map((l) => l.texte).join(' ') || null;
  const gesteDeLAtelier = (id: string) => atelier.find((e): e is Bouton => e.type === 'bouton' && e.id === id);
  const cherchee = termeCherche(z), vaine = !!cherchee && !entrees && !resultats.length, auIndex = !!tenue.index || (!entrees && !cherchee && !refus);

  const fil = resultats.length ? `${pluriel(trouves, 'résultat')} dans ${pluriel(resultats.length, 'catégorie')}`
    : vaine ? '' : [entrees?.famille ?? famille?.libelle, entrees?.libelle ?? categorie?.libelle].filter((x) => x !== undefined).join(' › ');
  const geste = (b: Bouton | undefined, touche?: string): GesteDeScene[] => (b ? [{ ...gesteDuBoutonDeScene(b), ...(touche ? { touche } : {}) }] : []);
  const recherche = cherche.find((e): e is Formulaire => e.type === 'formulaire');
  const modifier = gesteDeLAtelier('modifier');
  const enTete = {
    classe: `gs-compendium${auIndex ? ' a-l-index' : cherchee ? ' en-recherche' : ''}`, titre: MOTS.titre, refus,
    sous: `<p>${esc(fil)}</p>${recherche ? chercher(recherche, 'F') : ''}`,
    outils: [
      ...(z['compendium.historique'] ?? []).flatMap((b) => geste(b)),
      { nom: MOTS.index, touche: 'I', attrs: `data-a="index" aria-pressed="${auIndex}"` },
      ...(modifier ? [{ ...geste(modifier)[0], nom: MOTS.atelier, touche: 'A' }] : []), ...geste(gesteDeLAtelier('creer')), ...geste(gesteDeLAtelier('dupliquer')),
      ...geste(gesteDeLaPage('epingler') ?? (teteEpinglee ? undefined : gesteDeLaPage('detacher'))), ...geste(gesteDeLaPage('fermer'), 'Échap'),
    ],
  };

  const auCompte = (b: Bouton) => ligneDeScene({ nom: b.libelle, ...(b.detail === null ? {} : { marques: esc(b.detail) }), tenue: b.presse, designe: designe('bouton', b.id), attrs: gesteDuBoutonDeScene(b).attrs });
  if (auIndex) {
    const filtre = zoneFamilles.find((e): e is Formulaire => e.type === 'formulaire'), total = zoneFamilles.find((e): e is Puce => e.type === 'puce');
    const resume = [pluriel(familles.reduce((n, b) => n + Number(b.detail ?? 0), 0), 'catégorie'), ...(total ? [`${Number(total.valeur).toLocaleString('fr')} ${total.libelle}`] : [])].join(' · ');
    return horsDeLaPartie(pageDeScene({
      ...enTete, corps: `${panneauDeScene({ titre: MOTS.index, sousTitre: resume, corps: familles.map(auCompte).join('') }, d)}${panneauDeScene({
        corps: groupes.map((c) => `<section>${c.id === 'categories' ? '' : `<h3>${esc(c.libelle)}</h3>`}${c.valeurs.map(auCompte).join('')}</section>`).join(''),
        titre: famille?.libelle, pied: filtre ? chercher(filtre, 'C') : '',
      }, d)}`,
    }), d);
  }

  const facette = (c: Choix): string => {
    const tenues = c.valeurs.filter((v) => v.presse), deplie = tenue.deplie === c.id;
    const montrees = deplie ? c.valeurs : [...tenues, ...c.valeurs.filter((v) => !v.presse)].slice(0, Math.max(VALEURS_REPLIEES, tenues.length));
    const plier = (nom: string): PuceDeScene => ({ nom, attrs: `data-a="facettes" data-k="${esc(c.id)}"` });
    return `<div class="gs-facette${deplie ? ' depliee' : ''}"><small>${esc(c.libelle)}</small>${pucesDeScene([
      ...montrees.map((v): PuceDeScene => ({ nom: v.libelle, valeur: v.detail, tenue: v.presse, attrs: gesteDuBouton(v) })),
      ...(montrees.length < c.valeurs.length ? [plier(`+${c.valeurs.length - montrees.length}`)] : deplie && c.valeurs.length > VALEURS_REPLIEES ? [plier(MOTS.replier)] : []),
    ])}</div>`;
  };
  const entree = (b: Bouton) => ligneDeScene({
    nom: b.libelle, ...(b.detail ? { marques: esc(b.detail) } : {}), tenue: b.presse, designe: designe('bouton', b.id), attrs: `${gesteDuBoutonDeScene(b).attrs} data-initiale="${esc(initiale(b.libelle))}"`,
  });
  // Une liste dans l'ordre alphabétique porte son rail ; des résultats par catégorie, une table au dé ou une échelle, dans l'ordre imprimé, n'en ont pas.
  const noms = (resultats.length ? valeursDe(resultats) : entrees?.valeurs ?? []).map((b) => b.libelle);
  const alphabetique = !resultats.length && noms.every((l, i) => i === 0 || noms[i - 1].localeCompare(l, 'fr') <= 0);
  const lettres = alphabetique ? [...new Set(noms.map(initiale))].sort((x, y) => x.localeCompare(y, 'fr')) : [];
  const rail = lettres.length > 1 ? `<nav class="gs-rail">${lettres.map((l) => `<button type="button" data-a="lettre" data-k="${esc(l)}"${tete && initiale(tete.nom) === l ? ' aria-current="true"' : ''}>${esc(l)}</button>`).join('')}</nav>` : '';
  const facettes = cherche.filter(estChoix);
  const liste = panneauDeScene({
    titre: resultats.length || vaine ? MOTS.resultats : entrees?.libelle ?? famille?.libelle, sousTitre: noms.length ? pluriel(noms.length, 'entrée') : vaine ? MOTS.introuvable : null,
    cle: JSON.stringify([entrees?.libelle, cherchee, facettes.flatMap((c) => c.valeurs.filter((v) => v.presse).map((v) => v.id))]),
    corps: resultats.length ? resultats.map((c) => `<h3>${esc(c.libelle)} <em>${c.valeurs.length}</em></h3>${c.valeurs.map(entree).join('')}`).join('') : (entrees?.valeurs ?? []).map(entree).join(''),
  }, d);

  const renvois = entites.filter((e) => e.id.startsWith('renvoi/')), groupe = renvois.find((e) => e.id === tenue.onglet) ?? renvois[0] as Entite | undefined;
  const nomsDe = (e: Entite) => e.elements.filter((x): x is Bouton => x.type === 'bouton');
  const regardee = (t: Entite): Regardee => ({ nom: t.nom, dessin: t.elements.find((x) => x.type === 'icone')?.icone, sous: (ouvert ? [MOTS.atelier, texteDe(t, 'source')] : [texteDe(t, 'genre'), texteDe(t, 'sub')]).filter(Boolean).join(' · ') });
  const corpsLu = (t: Entite, es: readonly Entite[]) => corpsDeLEntree(t.elements.filter((x) => x.type !== 'icone' && !['genre', 'sub', 'source'].includes(x.id)), d) + es.filter((e) => e !== t && !e.id.startsWith('renvoi/')).map((e) => (e.id === 'prose'
    ? proseARenvois(texteDe(e, 'texte'), e.elements.flatMap((x) => (x.type === 'bouton' ? [{ texte: x.libelle, attrs: gesteDuBouton(x) }] : [])), d.table)
    : `<h3>${esc(e.nom)}</h3>${corpsDeLEntree(e.elements, d)}`)).join('') + (texteDe(t, 'source') ? `<p class="gs-source">${esc(texteDe(t, 'source'))}</p>` : '');
  const pied = ouvert ? `${outilsDeScene(['abandonner', 'supprimer'].flatMap((id) => geste(gesteDeLAtelier(id))))}${geste(gesteDeLAtelier('enregistrer')).map((g) => appelDeScene(g)).join('')}` : '';
  const lue = !tete ? panneauDeScene({ corps: `<p>${MOTS.rien}</p>` }, d) : panneauDeScene({
    regardee: regardee(tete), cle: JSON.stringify([entrees?.libelle, tete.nom, texteDe(tete, 'source'), ouvert]), pied,
    corps: ouvert ? formulaireDeLAtelier(atelier, d) : corpsLu(tete, entites),
  }, d);
  const aCote = !teteEpinglee ? '' : panneauDeScene({
    regardee: regardee(teteEpinglee), cle: JSON.stringify(['epinglee', teteEpinglee.nom]), pied: outilsDeScene(geste(gesteDeLaPage('detacher'))), corps: corpsLu(teteEpinglee, epinglee),
  }, d);
  const note = ouvert && gesteDeLAtelier('supprimer')?.refus ? MOTS.designee : texteDe(groupe, 'note');
  const quiYRenvoie = !groupe || teteEpinglee ? '' : panneauDeScene({
    cle: JSON.stringify([tete?.nom, groupe.id]),
    corps: `${pucesDeScene(renvois.map((e) => ({ nom: e.nom, valeur: String(nomsDe(e).length), tenue: e === groupe, attrs: `data-a="renvois" data-k="${esc(e.id)}"` })))}${note ? `<p>${esc(note)}</p>` : ''}${
      nomsDe(groupe).map((x) => ligneDeScene({ nom: x.libelle, ...(x.detail ? { marques: esc(x.detail) } : {}), designe: designe('bouton', x.id), attrs: gesteDuBoutonDeScene(x).attrs })).join('')}`,
  }, d);
  return horsDeLaPartie(pageDeScene({
    ...enTete, corps: `<div class="gs-au-sommaire"><div class="gs-facettes">${facettes.map(facette).join('')}</div>${liste}${rail}</div><div class="gs-lue${aCote ? ' a-deux' : ''}">${aCote}${lue}</div>${quiYRenvoie ? `<aside class="gs-qui-y-renvoie">${quiYRenvoie}</aside>` : ''}`,
  }), d);
}
