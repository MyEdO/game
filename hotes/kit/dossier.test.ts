// @vitest-environment jsdom
// MyEdO/game#4411, MyEdO/game#7160 : le dossier d'une possession tel que la maquette le dessine (`dossier-*`).
import { describe, expect, it } from 'vitest';
import type { Bouton, Choix, Element, Entite, Formulaire, Jauge, Puce } from '../../src/hote/elements';
import { dossier } from './dossier';
import { CADRES } from './ecran';
import { appelDuFormulaire, jeuDuClic, type DessinsDeLHote } from './elements';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { lancerLeScenario } from '../../src/noyau/lancementDeScenario';
import { lancementDuScenario } from '../../src/scenes/test-scenarios/_shared';
import { scenario as voyageMaritime } from '../../src/scenes/test-scenarios/14-voyage-maritime';
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import { fenetreADessiner } from '../../src/hote/gestes';
import { projeter } from '../../src/hote/projection';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  figurine: (id) => `<svg data-personnage="${id}"></svg>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const puce = (id: string, libelle: string, valeur: string | null, detail: string | null = null): Puce => ({ type: 'puce', id, ton: 'neutre', libelle, valeur, detail, jeu: null });
const jauge = (id: string, libelle: string, courant: number, max: number, texte = `${courant} / ${max}`): Jauge => ({ type: 'jauge', id, ton: 'neutre', libelle, courant, max, texte });
const ligne = (id: string, texte: string): Element => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
const bouton = (id: string, libelle: string, jeu: Bouton['jeu'], presse = false, refus: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu, presse, focus: false, detail: null, touche: null, refus });
const fiche = (objet?: string) => ({ fiche: { porteur: 'bjorn', ...(objet ? { objet } : {}) } });
const figure = (forme: string): Element => ({ type: 'icone', id: `figure/${forme}`, icone: 'voyage/en-selle' });
const visage = (combattant: string): Element => ({ type: 'portrait', id: 'portrait', combattant });
const renommer: Formulaire = { type: 'formulaire', id: 'renommer', libelle: 'Renommer', verbe: 'renommerLaPossession', focus: false, refus: null, champs: [
  { type: 'fixe', id: 'uid', nom: 'uid', optionnel: false, valeur: 'p1' },
  { type: 'saisieTexte', id: 'nom', nom: 'label', libelle: 'Nom', valeur: 'La Sterne', optionnel: false, ton: 'neutre' },
] };
const transfert = (lot: number, vers: string, place: [number, number]): Formulaire => ({
  type: 'formulaire', id: `transfert/${lot}/0`, libelle: 'Déplacer', verbe: 'transfererLeVrac', focus: false, refus: null, champs: [
    { type: 'fixe', id: 'lot', nom: 'lot', optionnel: false, valeur: lot },
    { type: 'saisieNombre', id: 'enc', nom: 'enc', libelle: 'Quantité (Enc.)', ton: 'neutre', optionnel: false, min: 1, max: 3, pas: 1, valeur: 3 },
  ], page: entite('destination', vers, [figure('vehicule'), puce('proprietaire', 'Propriétaire', 'Bjorn'), jauge('charge', 'Charge (Enc.)', ...place)]),
});

/** Le dossier de la Sterne comme `dossierDeLaFiche` l'émet : son identité, son profil, ses volets (`ouvert` pressé), ses
 *  gestes, le volet ouvert. */
const sterne = (ouvert: string, contenu: Element[], gestes: Element[] = [renommer]) => entite('dossier/p1', 'La Sterne', [
  { ...entite('identite', 'La Sterne', [figure('navire'), puce('nature', 'Navire', null), puce('modele', 'Modèle', 'Cogue'), puce('proprietaire', 'Propriétaire', 'Aldric'),
    puce('lieu', 'Lieu', 'Altdorf'), jauge('blessures', 'Coque', 40, 50), jauge('moral', 'Moral', 75, 100, '75'), jauge('charge', 'Cale', 130, 300), puce('prix', 'Prix', '300 CO'), puce('longueur', '25 mètres', null), puce('place', 'Place à bord (Enc.)', '12')]),
  compteurs: [puce('equipage', 'Équipage', '15'), puce('voiles', 'Aux voiles', '8')] },
  entite('profil', 'Profil du navire', [puce('profil/M', 'M', '5', 'Mouvement'), puce('profil/CT', 'CT', null, 'Capacité de Tir')]),
  entite('volets', 'La Sterne', [['etat', 'État'], ['charge', 'Cargaison']].map(([id, nom]) => bouton(`volet/${id}`, nom!, fiche(`bien/p1/${id}`), id === ouvert))),
  entite('gestes', 'La Sterne', gestes), entite('contenu', ouvert, contenu), bouton('retour', 'Retour à la fiche', fiche()),
]);
const poser = (bien: Entite, pressee = '') => {
  const page = document.createElement('main');
  page.innerHTML = dossier({ 'fiche.objet': [bien] }, dessins, { pressee });
  return page;
};
/** Le dossier de la charge d'une charrette que l'hôte ouvre (`zonesDeLEcran`) : la laine de la cogue passée pour moitié
 *  dans la charrette (MDG 54 l.21-37), son transfert pressé ; les zones et la page. */
const charretteChargee = () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(voyageMaritime, idsDeTest, getState().catalogue));
  const porteur = getState().party[0].id;
  const charrette = actions.ajouterLaPossession({ ownerId: porteur, location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: 'charrette' });
  setState({ vessel: { ...getState().vessel!, cargo: [{ uid: 'laine', cargoId: 'laine-mer', enc: 40, basePriceGold: 1 }] } });
  actions.deplacerLaCargaison('laine', charrette, 20);
  const s = getState();
  const z = zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), { fiche: { porteur, objet: `bien/${charrette}/charge` } }, null, []);
  const page = document.createElement('main');
  page.innerHTML = dossier(z, dessins, { pressee: 'transfert/0/0' });
  return { z, page, porteur };
};
const cadre = (page: HTMLElement, rect: keyof typeof CADRES) => page.querySelector<HTMLElement>(`[data-rect="${CADRES[rect].join(' ')}"]`)!;
const textes = (racine: ParentNode, selecteur: string) => [...racine.querySelectorAll(selecteur)].map((e) => e.textContent!.replace(/\s+/g, ' ').trim());

describe('le dossier d’une possession', () => {
  it('ne dessine rien sans entité dossier', () => {
    expect(dossier({ 'fiche.objet': [entite('objet', 'Dague', [])] }, dessins)).toBe('');
  });

  it('pose l’identité, le profil, la figure et les sections à leurs rôles, chaque volet en onglet qui rouvre la fiche à lui', () => {
    const page = poser(sterne('etat', []));
    const identite = cadre(page, 'identite');
    expect(textes(identite, '[data-place="identite/tete"] .l')).toEqual(['Cogue', 'Navire d’Aldric', '25 mètres · 300 CO', 'Renommer']);
    expect(textes(identite, '[data-place="identite/mesures"] .libelle-valeur')).toEqual(['Coque40 / 50', 'Moral75']);
    expect(textes(identite, '.reserves .reserve')).toEqual(['15Équipage', '8Aux voiles']);
    expect(cadre(page, 'profil').querySelector('.ruban')!.textContent).toBe('Profil du navire');
    expect(cadre(page, 'figure').querySelector('.niche svg path')).not.toBeNull();
    const onglet = cadre(page, 'sections').querySelector('[data-place="sections/onglet-2"]')!;
    expect(jeuDuClic(onglet.querySelector('button'))).toEqual(fiche('bien/p1/charge'));
    expect(jeuDuClic(page.querySelector('[data-piece="fermer"]'))).toEqual(fiche());
  });

  it('dessine la bête que l’hôte sait dessiner, au portrait et en pied, jamais la silhouette de sa forme (#7465)', () => {
    const portraits: DessinsDeLHote = { ...dessins, portrait: (id, taille) => `<div class="portrait" data-porteur="${id}" data-taille="${taille}"></div>` };
    const chien = (vu: Element[], d = portraits) => {
      const page = document.createElement('main');
      page.innerHTML = dossier({ 'fiche.objet': [entite('dossier/rex', 'Chien', [entite('identite', 'Chien', [figure('bete'), puce('nature', 'Bête', null), puce('modele', 'Modèle', 'Chien'), puce('proprietaire', 'Propriétaire', 'Bjorn'), ...vu])])] }, d);
      const niche = cadre(page, 'figure').querySelector('.niche')!;
      return { portrait: { ...page.querySelector<HTMLElement>('#identite [data-porteur]')?.dataset }, pion: niche.querySelector<HTMLElement>('[data-personnage]')?.dataset.personnage, silhouette: !!niche.querySelector('path') };
    };
    expect(chien([visage('rex')])).toEqual({ portrait: { porteur: 'rex', taille: 'affiche' }, pion: 'rex', silhouette: false });
    expect(chien([]), 'une bête hors de vue').toEqual({ portrait: {}, pion: undefined, silhouette: true });
    expect(chien([visage('rex')], { ...portraits, figurine: undefined }), 'un hôte sans figurine').toMatchObject({ pion: undefined, silhouette: true });
  });

  it('n’écrit pas le modèle d’une bête qui répète son nom, garde celui d’un véhicule (#7465)', () => {
    const lignes = (nom: string, forme: string, vu: Element[] = []) => textes(cadre(poser(entite('dossier/rex', nom, [entite('identite', nom, [figure(forme), puce('nature', 'Nature', null), puce('modele', 'Modèle', 'Chien'), puce('proprietaire', 'Propriétaire', 'Bjorn'), puce('prix', 'Prix', '2 CO'), ...vu])])), 'identite'), '.l');
    expect(lignes('Chien', 'bete', [visage('rex')])).toEqual(['Nature de Bjorn', '2 CO']);
    expect(lignes('Rex', 'bete', [visage('rex')])).toEqual(['Chien', 'Nature de Bjorn', '2 CO']);
    expect(lignes('Chien', 'vehicule')).toEqual(['Chien', 'Nature de Bjorn', '2 CO']);
  });

  it('écrit « – » dans la case du profil d’une Caractéristique sans valeur', () => {
    expect(textes(cadre(poser(sterne('etat', [])), 'profil'), '.c')).toEqual(['M5', 'CT–']);
  });

  it('montre les séquelles et les traits par leur pictogramme et les puces de l’état en états', () => {
    const page = poser(sterne('etat', [entite('sequelles', 'Séquelles', [entite('trait/0', 'Boiteux', [])]), entite('traits', 'Traits', [{ ...entite('trait/0', 'Robuste', [{ type: 'ligne', id: 'texte', ton: 'neutre', texte: '+2 DR.', detail: null, touche: null }]), icone: 'nautique/coque' }]),
      { ...puce('eau', 'Eau (L)', '2900'), couple: { rubrique: 'Eau douce', valeur: '2 900 L' } }, puce('avaries', 'Avaries', '2')]));
    expect(textes(page, '.arme.trait .texte')).toEqual(['Boiteux', 'Robuste+2 DR.']);
    expect(textes(page, '.etats .etat-n')).toEqual(['Eau douce2 900 L', 'Avaries2']);
  });

  it('rend en Markdown le texte d’un trait et celui du livre, un paragraphe chacun (#7465)', () => {
    const texte = '*Empoisonné :* sauf d’un sort.\n\n**La maladie**\n\nAucune <ici>.';
    const ligne = (id: string): Element => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
    const page = poser(sterne('etat', [ligne('livre'), entite('traits', 'Traits', [entite('trait/0', 'Familier créé', [ligne('texte')])])]));
    const lus = (sel: string) => [...page.querySelectorAll(sel)].map((p) => p.innerHTML);
    const rendus = ['<i>Empoisonné :</i> sauf d’un sort.', '<b>La maladie</b>', 'Aucune &lt;ici&gt;.'];
    expect(lus('.arme.trait .texte > .prose')).toEqual(rendus);
    expect(lus('.defile > .prose.livre')).toEqual(rendus);
  });

  it('montre au transfert et à bord la bête que l’hôte sait dessiner, le buste de sa forme sinon (#7465)', () => {
    const d: DessinsDeLHote = { ...dessins, portrait: (id, taille) => `<i data-porteur="${id}" data-taille="${taille}"></i>` };
    const vers = (k: number, vu: Element[]) => { const f = transfert(0, 'Rex', [0, 6]); return { ...f, id: `transfert/0/${k}`, page: { ...f.page!, elements: [figure('bete'), ...vu] } }; };
    const abord = (k: number, vu: Element[]) => entite(`bien/${k}`, 'Mule', [figure('bete'), ...vu, puce('modele', 'Modèle', 'Mule'), puce('proprietaire', 'Propriétaire', 'Bjorn'), puce('place', 'Place', '6')]);
    const page = document.createElement('main');
    page.innerHTML = dossier({ 'fiche.objet': [sterne('charge', [entite('lot/0', 'Sel', [puce('enc', 'Enc', '4'), vers(0, [visage('rex')]), vers(1, [])]), entite('abord', 'À bord', [abord(0, [visage('mule')]), abord(1, [])])])] }, d, { pressee: 'transfert/0/0' });
    const dessinDe = (sel: string) => [...page.querySelectorAll(sel)].map((e) => { const p = e.querySelector<HTMLElement>('[data-porteur]'); return p ? [p.dataset.porteur, p.dataset.taille] : !!e.querySelector('.portrait svg'); });
    expect(dessinDe('.cartes .carte:not(.courte)')).toEqual([['rex', 'petit'], true]);
    expect(dessinDe('.embarquee')).toEqual([['mule', 'petit'], true]);
    expect(textes(page, '.embarquee .sous-titre')).toEqual(['de Bjorn · 6 Enc à bord', 'Mule de Bjorn · 6 Enc à bord']);
  });

  it('ouvre le transfert pressé d’un lot : ses destinations, la quantité réglée dans ses bornes, le geste qui la déplace', () => {
    const page = poser(sterne('charge', [entite('lot/0', 'Sel', [puce('enc', 'Encombrement', '40'), transfert(0, 'Charrette', [20, 25])])]), 'transfert/0/0');
    expect(textes(page, '[data-id="lot/0"], .carte')).toContain('Sel40 Enc');
    expect(textes(page, '#f-sections .cartes .carte:not(.courte)')).toEqual(['Charrettede Bjorn · 20 / 25 Enc']);
    expect(textes(page, '.quantite > .rubrique')).toEqual(['sur 40 · 5 de place']);
    const moins = page.querySelector<HTMLButtonElement>('.quantite [data-pas="-1"]')!;
    const plus = page.querySelector<HTMLButtonElement>('.quantite [data-pas="1"]')!;
    expect(plus.disabled).toBe(true);
    expect([jeuDuClic(moins), jeuDuClic(moins), moins.disabled, plus.disabled, page.querySelector('.quantite output')!.textContent]).toEqual([null, null, true, false, '1 Enc']);
    expect(jeuDuClic(page.querySelector('.quantite [data-a="formulaire"]'))).toEqual({ type: 'transfererLeVrac', args: [0, 1] });
  });

  it('totalise au titre des biens à bord leur place sur la capacité de la cale', () => {
    const bien = (k: number, nom: string, place: string) => entite(`bien/${k}`, nom, [figure('bete'), puce('modele', 'Modèle', 'Mule'), puce('proprietaire', 'Propriétaire', 'Bjorn'),
      puce('place', 'Place à bord (Enc.)', place), bouton(`debarquement/${k}`, 'Débarquer', { type: 'debarquer', args: [k] })]);
    const page = poser(sterne('charge', [entite('abord', 'À bord', [bien(0, 'Marguerite', '15'), bien(1, 'Brunehilde', '6')])]));
    expect(textes(page, '#f-sections .defile > .rub')).toEqual(['À bord21 / 300 Enc']);
    expect(textes(page, '.embarquee .sous-titre')).toEqual(['Mule de Bjorn · 15 Enc à bord', 'Mule de Bjorn · 6 Enc à bord']);
  });

  it('dit sur l’état où se trouve le bien et ses gestes, principal le bouton pressé ; la liste d’embarquement pressée s’ouvre principale', () => {
    const navire = (nom: string) => ({ ...bouton('embarquement/0', nom, { type: 'embarquer', args: ['p1', 'n1'] }), page: entite('navire', nom, [figure('navire'), puce('modele', 'Modèle', 'Cogue'), jauge('charge', 'Charge (Enc.)', 0, 300)]) });
    const liste: Choix = { type: 'liste', id: 'embarquement', ton: 'neutre', libelle: 'Embarquer', focus: false, refus: null, valeurs: [navire('La Mouette')] };
    const gestes = [renommer, bouton('laisser', 'Laisser ici', { type: 'laisser', args: ['p1'] }), liste, bouton('volet/abandon', 'Abandonner', fiche('bien/p1/abandon'), true)];
    const page = poser(sterne('etat', [], gestes), 'embarquement');
    expect(textes(page, '.ou .l')).toEqual(['Se trouveAltdorf']);
    expect([...page.querySelectorAll('.ou .plaque')].map((p) => [p.textContent, p.classList.contains('armee')])).toEqual([['Laisser ici', false], ['Embarquer', true], ['Abandonner', true]]);
    expect(textes(page, '.carte')).toEqual(['La MouetteCogue · 0 / 300 Enc à bord']);
    expect(textes(page, '.quantite .rubrique')).toEqual(['La Sterne et sa charge · 12 Enc']);
    expect(jeuDuClic(page.querySelector('.quantite .plaque'))).toEqual({ type: 'embarquer', args: ['p1', 'n1'] });
  });

  it('la liste des postes pressée dit la pièce que l’engin remplace et le navire qui la porte', () => {
    const liste: Choix = { type: 'liste', id: 'armement', ton: 'neutre', libelle: 'Monter à bord, à la place de', focus: false, refus: null, valeurs: [
      { ...bouton('armement/0', 'Canon (proue), La Mouette', { type: 'monterLaPiece', args: ['p1', 'c1'] }), page: entite('navire', 'Canon (proue)', [figure('navire'), puce('modele', 'Modèle', 'La Mouette')]) },
      { ...bouton('armement/1', 'Canon (poupe)', { type: 'monterLaPiece', args: ['p1', 'c2'] }), refus: 'Le navire n’est pas à quai.', page: entite('navire', 'Canon (poupe)', [figure('navire')]) }] };
    const page = poser(sterne('etat', [], [liste]), 'armement');
    expect(textes(page, '.carte')).toEqual(['Canon (proue)La Mouette', 'Canon (poupe)']);
    expect([...page.querySelectorAll<HTMLElement>('.carte')].map((c) => c.dataset.bulle), 'le poste fermé dit pourquoi').toEqual([undefined, 'Le navire n’est pas à quai.']);
    expect(textes(page, '.quantite .plaque')).toEqual(['Remplacer Canon (proue)']);
    expect(jeuDuClic(page.querySelector('.quantite .plaque'))).toEqual({ type: 'monterLaPiece', args: ['p1', 'c1'] });
  });

  it('la liste d’attelage pressée dit les véhicules où la bête a sa place ; l’attelage dit chaque bête, sa charge, son palier et le geste qui la dételle', () => {
    const liste: Choix = { type: 'liste', id: 'attelage', ton: 'neutre', libelle: 'Atteler', focus: false, refus: null, valeurs: [
      { ...bouton('attelage/0', 'La Patache', { type: 'attelerLaBete', args: ['p1', 'v1'] }), page: entite('vehicule', 'La Patache', [figure('vehicule'), puce('modele', 'Modèle', 'Charrette'), jauge('charge', 'Charge (Enc.)', 4, 25)]) }] };
    const attelage = entite('attelage', 'Attelage', [entite('bete/0', 'Grisette', [figure('bete'), puce('modele', 'Modèle', 'Mule'), jauge('charge', 'Charge (Enc.)', 17, 14), puce('palier', 'Surcharge, palier', '1'),
      bouton('deteler/0', 'Dételer', { type: 'detelerLaBete', args: ['b1'] })])]);
    const page = poser(sterne('etat', [puce('vitesse/pas', 'Pas', '4,5 km/h'), attelage], [liste]), 'attelage');
    expect(textes(page, '.etat-n')).toEqual(['Pas4,5 km/h']);
    expect(textes(page, '.embarquee .sous-titre')).toEqual(['Mule · 17 / 14 Enc · Surcharge, palier 1']);
    expect(jeuDuClic(page.querySelector('.embarquee .plaque'))).toEqual({ type: 'detelerLaBete', args: ['b1'] });
    expect([textes(page, '.quantite .rubrique'), page.querySelector('.quantite .plaque')?.textContent]).toEqual([['La Sterne'], 'Atteler à La Patache']);
    expect(jeuDuClic(page.querySelector('.quantite .plaque'))).toEqual({ type: 'attelerLaBete', args: ['p1', 'v1'] });
  });

  it('dit les lots d’une charrette chargée et les porteurs de leur transfert aux mots de tout bien, sans cale ni navire', () => {
    const { page } = charretteChargee();
    expect(textes(page, '#f-sections .rub')).toEqual(['Lots au chargement', 'Déplacer vers les porteurs qui sont là où est le bien']);
    expect(page.querySelector('#f-sections')!.textContent).not.toMatch(/cale|navire/i);
  });

  it('l’abandon ouvert laisse lire l’état du bien, son onglet allumé, puis dit ce qu’il coûte ; « Annuler » rouvre l’état', () => {
    const bien = sterne('', [ligne('perte', 'L’abandon est définitif.'), bouton('confirmer', 'Confirmer l’abandon', { type: 'cederLaPossession', args: ['p1'] })]);
    const contenu = bien.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'contenu')!;
    contenu.page = entite('etat', 'État', [ligne('livre', 'Une cogue.')]);
    const page = poser(bien);
    expect(textes(page, '#f-sections p.livre')).toEqual(['Une cogue.', 'L’abandon est définitif.']);
    expect(textes(page, '.onglets .ruban')).toEqual(['État']);
    expect([...page.querySelectorAll('.plaques .plaque')].slice(-2).map((p) => jeuDuClic(p))).toEqual([{ type: 'cederLaPossession', args: ['p1'] }, fiche('bien/p1/etat')]);
  });

  it('n’allume aucune case du bandeau, le bouton de la fiche ouverte fût-il pressé', () => {
    const { z, page, porteur } = charretteChargee();
    const pressee = z['groupe.heros'].flatMap((h) => h.elements).find((e) => e.type === 'bouton' && e.id === `fiche/${porteur}`);
    expect(pressee).toMatchObject({ presse: true });
    expect([...page.querySelectorAll('#bandeau .case-du-heros')].map((c) => [c.classList.contains('choisi'), c.getAttribute('aria-pressed')]))
      .toEqual(z['groupe.heros'].map(() => [false, 'false']));
  });

  it('montre le nom en saisie quand son formulaire est pressé, qui renomme le bien à la validation', () => {
    const lu = poser(sterne('etat', []));
    expect([lu.querySelector('#identite .nom-propre')!.textContent, lu.querySelector('.renommer [data-a="presse"]')!.getAttribute('aria-pressed')]).toEqual(['La Sterne', 'false']);
    const form = poser(sterne('etat', []), 'renommer').querySelector<HTMLFormElement>('#identite .nom-propre form[data-a="ecrit"]')!;
    form.querySelector('input')!.value = 'La Mouette';
    expect(appelDuFormulaire(form)).toEqual({ type: 'renommerLaPossession', args: ['p1', 'La Mouette'] });
  });
});
