/* La page de rendu des maquettes (#4411) : l'état d'un écran (`maquettes/maquette.ts`), posé sur `globalThis.MAQUETTE`
   par `rendre.mjs`, dessiné dans son gabarit (`../dispositions.md` § « Par type d'écran ») avec les pièces du kit
   (`gestes.js`, `../kit.md`). L'état porte les données ; ce script seul choisit la pièce qui dessine chacune, compose
   ses mots et ses valeurs, et la place. La vue suit celle de Godot (`projet/project.godot`, `canvas_items`, `expand`) :
   `echelle = min(L / 1280, H / 720)`. Maquette hors du jeu. */
{
  const { etat } = globalThis.MAQUETTE;
  const VUE = { largeur: 1280, hauteur: 720 };
  const echelle = Math.min(innerWidth / VUE.largeur, innerHeight / VUE.hauteur);
  const ecran = document.getElementById('ecran');
  const largeur = innerWidth / echelle, hauteur = innerHeight / echelle;
  Object.assign(ecran.style, { width: `${largeur}px`, height: `${hauteur}px`, transform: `scale(${echelle})`, transformOrigin: '0 0' });

  /* ───────── les cadres : un rectangle par rôle, de la table `Kit.CADRES` (`hotes/kit/ecran.ts`) ───────── */
  /* la place d'une ligne dans une vue plus large ou plus haute que 1280 × 720 : centrée si elle l'est, sinon ancrée au
     bord le plus proche ; aucune ne grandit (`../dispositions.md`, « Vue de référence et ancrages ») */
  const placeDe = ([x, y, l, h]) => [x + l / 2 === VUE.largeur / 2 ? x + (largeur - VUE.largeur) / 2 : x + l / 2 > VUE.largeur / 2 ? x + largeur - VUE.largeur : x,
    y + h / 2 > VUE.hauteur / 2 ? y + hauteur - VUE.hauteur : y];
  const poserLesCadres = () => document.querySelectorAll('#ui [data-piece]').forEach((e) => {
    const ligne = Kit.CADRES[e.dataset.piece];
    if (!ligne || e.closest('[data-mobile]')) return;
    const [x, y] = placeDe(ligne);
    Object.assign(e.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto', width: `${ligne[2]}px`, height: `${ligne[3]}px` });
  });
  /* le rect qu'une pièce doit avoir dans la page, au relevé `bouge` de `rendre.mjs` */
  globalThis.CADRE_ATTENDU = (piece) => {
    const ligne = Kit.CADRES[piece];
    if (!ligne) return null;
    const [x, y] = placeDe(ligne);
    return { x: x * echelle, y: y * echelle, width: ligne[2] * echelle, height: ligne[3] * echelle };
  };

  /* ───────── l'intérieur des cadres : un rectangle par place ───────── */
  /* la table place → rect (x, y, largeur, hauteur) dans le fond de son cadre (`cadre/place`), la même dans tous les états
     et sur tous les écrans : ce qui manque à un état laisse sa place vide, rien ne glisse (fiche
     `user-doctrine-boites-fixes-d-un-ecran-a-l-autre`, `../dispositions.md` § « Grille intérieure »). Celles de la fenêtre,
     de l'issue et du carton sont celles du kit (`Kit.PLACES`, `hotes/kit/ecran.ts`) ; s'y ajoutent les autres cadres des
     maquettes */
  const PLACES = {
    ...Kit.PLACES,
    /* l'identité qui progresse : sa tête, ses mesures, ses réserves (`Kit.PLACES`), son pied (ses gestes, ou le niveau
       achevé) */
    'identite/pied': [19, 389, 284, 126],
    /* les onglets de la progression : cinq places, comme ceux des sections d'un dossier */
    ...Object.fromEntries(Array.from({ length: 5 }, (_, k) => [`progression-droite/onglet-${k + 1}`, Kit.PLACES[`sections/onglet-${k + 1}`]])),
  };
  /* le rect d'une place dans la page, au relevé `place` de `rendre.mjs` : sa ligne, depuis le fond que la ligne de son
     cadre lui donne (le rect de `Kit.CADRES`, moins le bois) */
  globalThis.PLACE_ATTENDUE = (e) => {
    const ligne = PLACES[e.dataset.place], piece = e.closest('[data-piece]'), cadre = piece && globalThis.CADRE_ATTENDU(piece.dataset.piece);
    if (!ligne || !cadre) return null;
    const bois = parseFloat(getComputedStyle(piece).paddingLeft) * echelle, haut = parseFloat(getComputedStyle(piece).paddingTop) * echelle;
    return { x: cadre.x + bois + ligne[0] * echelle, y: cadre.y + haut + ligne[1] * echelle, width: ligne[2] * echelle, height: ligne[3] * echelle };
  };
  /* chaque place d'une pièce de la page à sa ligne ; celles d'un écran que le kit monte hors de toute pièce (la colonne
     de l'inspecteur de `GABARITS.edition`), le kit les dispose */
  const poserLesPlaces = () => document.querySelectorAll('#ui [data-piece] [data-place]').forEach((e) => {
    const ligne = PLACES[e.dataset.place];
    if (!ligne) throw new Error(`place ${e.dataset.place} : hors table`);
    const piece = e.closest('[data-piece]'), fond = (piece.querySelector(':scope > .fond') ?? piece).getBoundingClientRect(), porteur = e.offsetParent.getBoundingClientRect();
    Object.assign(e.style, { position: 'absolute', left: `${ligne[0] + (fond.x - porteur.x) / echelle}px`, top: `${ligne[1] + (fond.y - porteur.y) / echelle}px`, width: `${ligne[2]}px`, height: `${ligne[3]}px` });
  });

  /* ───────── les mots et les valeurs ───────── */
  const echapper = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  /* ───────── le combat ───────── */
  const qui = (id) => etat.combattants[id];
  /* le camp d'un combattant : l'ennemi se passe, le héros ou le PNJ suit son buste (`CAMP`, `gestes.js`) */
  const campDe = (id) => (qui(id).ennemi ? 'ennemi' : undefined);
  const portraitDe = (id, taille = 'grand', choisi = false) => portraitDuBuste(qui(id).buste, { camp: campDe(id), taille, choisi });

  /* ───────── la nouvelle partie ───────── */
  /* la nouvelle partie, dans la salle commune : recruter (l'onglet, les voyageurs dans la salle, en créer, en importer) ;
     les voyageurs debout, chacun sous son poste, « Recruter » au pied du visé ; les campagnes clouées au panneau, la
     choisie en affiche ; le groupe au bandeau, la place libre */
  const PICTO_DE_LA_CAMPAGNE = { route: 'route', fleuve: 'ancre', arene: 'epee', enquete: 'plume' };
  /* les voyageurs se rangent entre le panneau de recrue et celui des campagnes, en quinconce s'ils sont trop serrés ;
     le centre d'un poste reste à une demi-étiquette (un nom de 160 px) des deux colonnes */
  const SALLE = { gauche: 500, droite: 860, haut: 116, quinconce: 160, serre: 170 };
  const placesDesVoyageurs = (n) => {
    const pas = n > 1 ? (SALLE.droite - SALLE.gauche) / (n - 1) : 0, serres = pas < SALLE.serre;
    return Array.from({ length: n }, (_, k) => [n > 1 ? SALLE.gauche + k * pas : (SALLE.gauche + SALLE.droite) / 2, SALLE.haut + (serres && k % 2 ? SALLE.quinconce : 0)]);
  };
  const recruter = (n) => Kit.cadre(`<div class="deux">${Kit.plaque('Pré-tirés', '', { armee: n.onglet === 'pretires' })}${Kit.plaque('Mes personnages', '', { armee: n.onglet === 'roster' })}</div>
    ${Kit.glose({ texte: `${pluriel(n.salle.voyageurs.length, n.onglet === 'roster' ? 'personnage' : 'voyageur')} dans la salle, sur ${n.salle.total}` })}
    <div class="tourne">${Kit.rond(dessin('gauche'), 'Précédent', '', 'petit')}<span class="rubrique">D’autres voyageurs</span>${Kit.rond(dessin('droite'), 'Suivant', '', 'petit')}</div>
    ${Kit.filet()}${Kit.plaque('Créer un personnage', '', { icone: dessin('plume'), gauche: true })}${Kit.plaque('Importer un personnage…', '', { icone: dessin('disque'), gauche: true })}`, { fond: 'bois', ruban: 'Recruter', attrs: pose('rail', { piece: 'colonne-gauche' }) });
  const salleDe = (n) => {
    const places = placesDesVoyageurs(n.salle.voyageurs.length);
    return `<div id="salle">${n.salle.voyageurs.map((v, k) => { const [cx, y] = places[k];
      return `${poste(cx, y, { nom: echapper(v.nom), sous: echapper(v.carriere), heros: v.id, vise: !!v.vise, piece: `voyageur ${v.id}` })}${v.vise ? `<div id="recruter" data-piece="recruter"${mobile('scene')} style="left:${cx - 75}px;top:${y + 105}px">${Kit.plaque('Recruter', '', { armee: true, icone: dessin('plus'), taille: 'petite' })}${n.onglet === 'roster' ? `<div class="du-roster">${Kit.outil(dessin('disque'), 'Exporter', '')}${Kit.outil(dessin('croix'), 'Supprimer', '')}</div>` : ''}</div>` : ''}`; }).join('')}</div>`;
  };
  const avisDe = (c) => `<div class="avis parchemin"><i class="clou"></i>${Kit.picto(dessin(PICTO_DE_LA_CAMPAGNE[c.genre]), 17, '#5a2a12')}${Kit.nom({ texte: echapper(c.nom), cle: `campagne ${echapper(c.nom)}` })}</div>`;
  const campagnesDe = (n) => Kit.cadre(`<div class="affiche parchemin"><i class="clou" style="left:14px"></i><i class="clou" style="right:14px"></i>
      <div class="sur rubrique">${echapper(n.campagne.sur)}</div>${Kit.titre({ texte: echapper(n.campagne.nom), cle: 'campagne' })}<div class="ch rubrique">${echapper(n.campagne.chapitre)}</div>
      ${Kit.filet({ losange: true })}<p data-texte="description">${echapper(n.campagne.texte)}</p>${Kit.plaque('Lancer', '', { armee: true, icone: dessin('route') })}<div class="cachet">${Kit.sceau(dessin(PICTO_DE_LA_CAMPAGNE[n.campagne.genre]), 'moyen')}</div></div>
    <div class="avis-cloues">${n.campagnes.map(avisDe).join('')}</div>`, { fond: 'bois', ruban: 'Campagnes', attrs: pose('campagnes') });
  const renvoi = (modifier) => `<div class="renvoi"><span>${Kit.picto(dessin('croix'), 11, '', 1.8)}<span class="rubrique">Renvoyer</span></span>${modifier ? `<span>${Kit.picto(dessin('plume'), 12)}<span class="rubrique">Modifier</span></span>` : ''}</div>`;
  const placeLibre = (l) => (l.siege ? { html: `<div class="siege"><span class="rubrique">Siège</span>${Kit.segments(l.siege.valeurs.map((v, k) => [String(k), echapper(v)]), String(l.siege.tenue), '')}</div>` } : { texte: echapper(l.dit) });
  const nouvellePartie = (n) => [
    Kit.cartouche({ icone: dessin('chope'), nom: echapper(n.titre.nom), sous: `${echapper(n.titre.sous)}${Kit.separateur()}${n.titre.places.n} sur ${n.titre.places.sur}`, taille: 'titre', cle: 'titre', attrs: AU_TITRE,
      fin: n.coeur ? Kit.choixDesRegles({ libelle: 'Règles', valeurs: n.coeur.valeurs.map((v, k) => ({ libelle: echapper(v), presse: k === n.coeur.tenue, refus: null })) }) : '' }), Kit.croix(dessin('croix'), 'data-piece="fermer"'),
    recruter(n), salleDe(n), campagnesDe(n),
    bandeau({ ...Object.fromEntries(n.groupe.map((h) => [h.id, { html: renvoi(n.modifier) }])), libre: placeLibre(n.libre) },
      { groupe: [...n.groupe.map((h) => ({ id: h.id, nom: echapper(h.nom), car: echapper(h.carriere) })), { nom: echapper(n.libre.nom), car: echapper(n.libre.sous) }] }),
  ];

  /* ───────── les outils ───────── */
  /* le Compendium du kit sur la table, son Index en surcouche ; sa liste n'écrit qu'un extrait de sa catégorie : le compte
     et les initiales du rail sont ceux de la catégorie entière (`extrait`) */
  const compendium = (e) => {
    const t = document.createElement('template');
    t.innerHTML = monterAuKit(e).replace('data-piece="index-du-compendium"', 'data-piece="index-du-compendium" data-surcouche');
    const liste = t.content.querySelector('[data-piece="liste-du-compendium"]');
    if (e.extrait.entrees) liste.querySelector('.tete-de-liste em').textContent = e.extrait.entrees;
    const rail = liste.querySelector('.rail');
    rail.outerHTML = Kit.railDeLettres([...e.extrait.lettres], rail.querySelector('.la')?.textContent ?? '');
    return [fondDeTable(), t.innerHTML];
  };

  /* ───────── les lieux et la route ───────── */
  /* le groupe du bandeau, ce que dit chaque héros : le poste ou l'activité qu'il tient, ou ce qui l'attend */
  /* le pictogramme d'un rôle, d'un poste ou d'une activité : sur le dit d'un héros du bandeau, sur un poste libre */
  const PICTO_DU_ROLE = {
    vigie: 'oeil', mousse: 'cordage', timonier: 'barre', navigateur: 'etoile', capitaine: 'couronne', artilleur: 'canon', cuisinier: 'marmite', chirurgien: 'soin', chansonnier: 'chant', repos: 'sommeil',
    aucune: 'sommeil', commerce: 'balance', cartographie: 'plume', entrainement: 'couronne', route: 'route',
    tenez: 'bouclier', motivation: 'couronne', quais: 'ancre', temple: 'livre', caserne: 'bouclier', marchandage: 'balance',
  };
  const ditDe = (d) => ('attend' in d ? { html: Kit.etiquette({ texte: echapper(d.attend), teinte: d.sombre ? '' : 'or' }) }
    : d.mal ? { texte: echapper(d.texte), icone: 'goutte', mal: true } : { texte: echapper(d.texte), icone: PICTO_DU_ROLE[d.id] });
  /* le groupe du bandeau */
  const bandeauDu = (groupe) => bandeau(Object.fromEntries(groupe.map((h) => { const d = h.dit ? ditDe(h.dit) : {}; return [h.id, { ...d, choisi: !!h.choisi, html: d.html ?? '' }]; })),
    { groupe: groupe.map((h) => ({ id: h.id, nom: echapper(h.nom), car: echapper(h.carriere), pv: h.blessures, max: h.max })) });

  /* ───────── le voyage ───────── */
  /* le décor de la journée : la route devant le pont effondré, le Reik et son barrage, la mer et la cogue (à vapeur, au
     loin) ; le haut assombri sous le récit, le tout sous l'arrêt */
  const peindreLeVoyage = (v) => {
    toile().innerHTML = v.decor === 'route' ? D.route({ pont: true })
      : v.decor === 'fleuve' ? D.fleuve({ barrage: !!v.barrage })
        : D.mer(v.vapeur ? { x: 1400, s: 0.42, cogue: { vapeur: true } } : { x: 690 });
    el(S, 'rect', { width: W, height: 520, fill: 'url(#haut)' });
    if (document.querySelector('.trajet[data-arret]')) el(S, 'rect', { width: W, height: H, fill: '#080504', opacity: 0.58 });
    fermer();
  };

  /* le navire du bord, vu de travers, sous l'interface */
  const peindreLeBord = () => {
    toile().innerHTML = `${D.mer({ navire: false })}${D.cogue(810, 640, 1.4, {})}`;
    el(S, 'rect', { width: W, height: H, fill: '#080504', opacity: 0.34 });
    fermer();
  };

  /* ───────── les lieux : leur titre, leurs services, leur argent ───────── */
  /* une somme en sous de cuivre : couronnes d'or, pistoles, sous (1 CO = 20/– = 240 sc) */
  const prix = (n) => {
    const a = Math.abs(n), co = Math.floor(a / 240), p = Math.floor((a % 240) / 12), sc = a % 12;
    return `${n < 0 ? '−' : ''}${[co && `${String(co).replace(/\B(?=(\d{3})+$)/g, ' ')} CO`, p && `${p}/–`, sc && `${sc} sc`].filter(Boolean).join(' ') || '0'}`;
  };
  const PICTO_DU_SERVICE = {
    auberge: 'lit', marche: 'panier', forgeron: 'enclume', temple: 'livre', port: 'ancre', taverne: 'chope', joailliers: 'balance', medecins: 'soin', guet: 'bouclier',
    nuit: 'lit', salle: 'bulle', jeux: 'des', barbier: 'soin', ecurie: 'fer_a_cheval',
    negoce: 'ballot', chantier: 'marteau', recrutement: 'equipage', avitaillement: 'tonneau', entrepot: 'ballot', marins: 'equipage', avitailleur: 'tonneau',
  };
  const railDu = (r) => rail(echapper(r.titre), r.services.map((s) => [PICTO_DU_SERVICE[s.id], echapper(s.nom), s.id === r.ouvert]), echapper(r.pied));
  /* ───────── les soins ───────── */
  /* les soins au kit ; le rail des services du quartier s'il en a un, peint entre le cartouche et le praticien */
  const soins = (s) => poserAuKit(s).map((p) => (s.rail ? p.replace(/(?=<\w+[^>]*data-piece="praticien")/, () => railDu(s.rail)) : p));

  /* ───────── le commerce ───────── */
  /* le décor du commerce (`commerce/commerce.js`) : la charrette chargée quand elle porte un lot ; la cour du relais
     (`voyage/voyage.js`), son coin haut assombri sous le cartouche et le récit */
  const CHARGE_DE_LA_CHARRETTE = 3;
  const DECORS_DU_COMMERCE = {
    halle: (c) => sceneDeLaHalle({ charge: c.zones['commerce.services'].some((s) => s.elements.some((e) => e.id === 'porteur/charrette' && e.elements.some((l) => l.id.startsWith('lot/')))) ? CHARGE_DE_LA_CHARRETTE : 0 }),
    quai: () => sceneDuQuai(),
    relais: (c) => { toile().innerHTML = D.relais(c.enceinte); fermer(); el(S, 'rect', { width: 560, height: 280, fill: 'url(#haut)', opacity: 0.55 }); },
  };
  const peindreLeCommerce = (c) => DECORS_DU_COMMERCE[c.decor](c);

  /* ───────── les dossiers ───────── */
  /* la mer sans navire sous le dossier, assombrie, voilée sur ses bords */
  const peindreLeDossier = () => { toile().innerHTML = D.mer({ navire: false }); el(S, 'rect', { width: W, height: H, fill: '#06040a', opacity: 0.5 }); voiles(); };

  /* ───────── l'exploration et le récit ───────── */
  /* ce que l'écran de l'exploration pose sur la scène (`data-sur`, `hotes/kit/scene.ts`), à son point (`pointDe`,
     `exploration-et-recit/scene.js`) : la marque sur lui ; l'aperçu du côté où l'écran a la place ; le poste gardé entre
     les marges, et à gauche de la colonne des écrans à ouvrir quand il monte à sa hauteur, ou du journal quand il passe à
     la sienne ; sa pointe, sous l'étiquette, reste sur la marque */
  const LARGEUR_DU_POSTE = 160, HAUTEUR_DU_POSTE = 92, JEU_DE_LA_POINTE = LARGEUR_DU_POSTE / 2 - 8, ECART_DES_ECRANS = 58;
  const poserSurLaScene = (e) => {
    const ecrans = document.querySelectorAll('.ouvrir').length;
    const basDesEcrans = ecrans ? (e.tenue?.regard ? 82 : 20) + ECART_DES_ECRANS * ecrans : 0, [, jy, , jh] = Kit.CADRES.journal;
    document.querySelectorAll('#ui [data-sur]').forEach((piece) => {
      const [x, y] = pointDe(piece.dataset.sur, e.decor.regard ?? 'tactique');
      if (piece.classList.contains('apercu')) {
        const aDroite = x < VUE.largeur / 2;
        piece.classList.replace('vers-gauche', aDroite ? 'vers-gauche' : 'vers-droite');
        piece.style.cssText = `left:${aDroite ? x + 30 : x - 330}px;top:${y - 60}px;--pointe:52px`;
      } else if (piece.classList.contains('poste')) {
        const haut = y + 17 - HAUTEUR_DU_POSTE;
        const bordDroit = Math.min(VUE.largeur - (haut < basDesEcrans ? 250 : 24), document.getElementById('fil') && haut < jy + jh && haut + HAUTEUR_DU_POSTE > jy ? placeDe(Kit.CADRES.journal)[0] - 12 : Infinity);
        const cx = Math.max(24 + LARGEUR_DU_POSTE / 2, Math.min(x, bordDroit - LARGEUR_DU_POSTE / 2));
        piece.style.cssText = `left:${cx}px;top:${haut}px;--pointe:${Math.max(-JEU_DE_LA_POINTE, Math.min(x - cx, JEU_DE_LA_POINTE))}px`;
      } else piece.style.cssText = `left:${x}px;top:${y}px`;
    });
  };
  /* la scène peinte sous l'écran du kit (`decor`, `exploration-et-recit/scene.js`) : la route de nuit, ou la salle sous le
     regard tenu, le groupe à sa place, la chose survolée ou celle à qui l'on parle, la dague au sol, l'avis ou la
     croisée qui luisent ; elle recule derrière une page */
  const RECULE = 0.3;
  const peindreLExploration = (e) => {
    const d = e.decor;
    if (d.lieu === 'grand-route') sceneRoute();
    else if (d.regard === 'plateau') sceneAubergeDessus({ dague: !!d.dague, croisee: !!d.croisee });
    else if (d.regard === 'immersion') sceneAubergeAuxYeux({ dague: !!d.dague });
    else sceneAuberge({ groupe: d.groupeEn ?? 'entree', survol: d.survol ?? null, trajet: !!d.trajet, avis: !!d.avis, sombre: d.recule ? RECULE : 0, colonne: !!d.colonne, dague: !!d.dague, croisee: !!d.croisee });
    poserSurLaScene(e);
  };
  /* la carte du monde : le Reikland à l'encre (`exploration-et-recit/carte.js`) sous les étiquettes du kit */
  const carteDuMonde = (c) => poserAuKit({ ...c, tenue: { ...c.tenue, feuille: () => '<svg viewBox="0 0 1225 572" preserveAspectRatio="none"></svg>' } });

  /* ───────── le héros : sa création, sa fiche, sa progression ───────── */
  /* la Caractéristique d'une ligne ; le nom d'une Compétence et sa précision */
  const car = (c) => Kit.mention({ genre: 'caracteristique', nom: c });
  const nomDe = (n, precision) => `${echapper(n)}${precision ? ` <small>(${echapper(precision)})</small>` : ''}`;
  /* un compte : `or` à tenir, `cire` à corriger, `fer` épuisé */
  const compte = (texte, teinte = '') => Kit.etiquette({ texte, variante: 'compte', teinte });
  const px = (n) => `${n} PX`;
  /* une ligne d'une liste à choisir : cochée, ou fermée et sa raison au survol */
  const optionDe = (o, fin = '') => Kit.ligneDeListe({ marque: Kit.puce(o.choisie ? dessin('coche') : ''), nom: nomDe(o.nom, o.precision), cle: `${echapper(o.nom)}${o.precision ? ` ${echapper(o.precision)}` : ''}`,
    fin: `${fin}${o.refus && o.survol ? raison(echapper(o.refus)) : ''}`, choisie: !!o.choisie, refus: o.refus ?? null });
  const pills = (noms, prise = null) => `<div class="pills">${noms.map((n) => Kit.etiquette({ texte: echapper(n), variante: 'pastille', teinte: n === prise ? 'or' : '' })).join('')}</div>`;

  /* la tête d'une liste : sa rubrique à gauche, ce qui se règle à droite */
  const teteDeListe = (gauche, droite) => `<div class="tete-l">${gauche}${droite}</div>`;
  const nomDuDetail = (nom, sous) => `${Kit.titre({ texte: echapper(nom), cle: 'titre de page' })}${Kit.sousTitre({ texte: sous })}`;


  /* la tête de l'identité d'un héros qui progresse : le portrait, le nom, ce qu'il est */
  const teteDe = (id, nomme, lignes) => `<div class="tete">${portraitDuBuste(id, { taille: 'affiche' })}<div class="q">${Kit.nom({ texte: nomme, taille: 'grand', cle: 'nom' })}${lignes.map((l) => `<div class="l">${l}</div>`).join('')}</div></div>`;
  /* le profil : une case par colonne (`caseDe`), sous le ruban des Caractéristiques */
  const bandeDu = (profil) => Kit.cadre(profil.map(caseDeProgression).join(''), { fond: 'parchemin', ruban: 'Caractéristiques', classe: 'bande', attrs: pose('bande', { piece: 'profil' }) });

  /* un état au gabarit du kit (`Kit.monterLeGabarit`) sur ses zones, l'élément survolé en bulle ouverte : la raison du
     refus d'un bouton, dans sa plaque, sa ligne ou son étiquette, ou après son rond ; le nom et la valeur d'une puce,
     dans son jeton de réserve ; les modificateurs d'un jet, une ligne chacun, dans son seuil ; le premier élément de l'id
     que l'écran dessine */
  const elementsDe = (els, id) => els.flatMap((e) => [...(e.id === id ? [e] : []), ...elementsDe([...(e.elements ?? []), ...(e.page ? [e.page] : []), ...(e.valeurs ?? []), ...(e.reserves ?? [])], id)]);
  const survole = (html, id, zones) => {
    if (!id) return html;
    const t = document.createElement('template');
    t.innerHTML = html;
    const montre = elementsDe(Object.values(zones).flat(), id).map((x) => [x, t.content.querySelector(`[data-element="${x.type}"][data-id="${id}"]`)]).find(([, n]) => n);
    if (!montre) return html;
    const [e, b] = montre;
    /* un renvoi survolé porte l'aperçu de son entrée, à sa gauche, sa pointe sur sa ligne */
    if (e.apercu && b.dataset.primitive === 'renvoi') {
      const ligne = b.closest('.ligne-de-liste');
      b.classList.add('survol');
      b.closest('.fond').insertAdjacentHTML('beforeend', apercuSurvole({ nom: echapper(e.apercu.nom), nature: echapper(e.apercu.nature), vers: 'droite', style: `--rang:${[...ligne.parentElement.children].indexOf(ligne)}`,
        corps: `<p><i>${echapper(e.apercu.texte)}</i></p><div class="source-du-renvoi rubrique">${echapper(e.apercu.pied)}${Kit.separateur()}clic : ouvrir</div>` }));
      return t.innerHTML;
    }
    /* le Test tombé d'un héros du bandeau, en aperçu au-dessus de sa case */
    if (b.matches('.case-du-heros') && b.dataset.apercu) {
      const a = JSON.parse(b.dataset.apercu), k = [...t.content.querySelectorAll('.case-du-heros')].indexOf(b);
      t.content.querySelector('.scene-fixe').insertAdjacentHTML('beforeend', `<div data-survol>${apercuSurvole({ nom: echapper(a.nom), nature: echapper(a.nature), vers: 'bas', corps: a.corps, style: `left:${160 + 240 * k + 24}px;bottom:166px;--pointe:60px` })}</div>`);
      return t.innerHTML;
    }
    /* ce que demande un poste de la scène, en aperçu au-dessus de lui */
    if (b.matches('.poste') && b.dataset.apercu) {
      const a = JSON.parse(b.dataset.apercu), [cx, y] = b.style.left ? [parseFloat(b.style.left), parseFloat(b.style.top)] : [180 + 290 * [...b.parentElement.children].indexOf(b), 280], gauche = Math.max(24, cx - 150);
      t.content.querySelector('.scene-fixe').insertAdjacentHTML('beforeend', `<div data-survol>${apercuSurvole({ nom: echapper(a.nom), nature: echapper(a.nature), vers: 'bas', corps: Kit.lignesDApercu(a.lignes), style: `left:${gauche}px;top:${y - 14}px;translate:0 -100%;--pointe:${cx - gauche - 8}px` })}</div>`);
      return t.innerHTML;
    }
    if (e.type === 'entite') {
      const refus = e.elements.find((x) => x.refus)?.refus;
      if (refus) b.insertAdjacentHTML('beforeend', raison(echapper(refus)));
      return t.innerHTML;
    }
    const refuse = e.type === 'bouton' || e.type === 'liste';
    if (refuse && !e.refus) return html;
    const bulle = raison(e.type === 'jet' ? e.modificateurs.map((m) => echapper([m.libelle, m.valeur].filter(Boolean).join(' '))).join('<br>')
      : echapper(refuse ? e.refus : b.classList.contains('consequence') ? e.detail : `${e.libelle} : ${e.valeur}`));
    if (e.type === 'jet') b.querySelector('.seuil').insertAdjacentHTML('beforeend', bulle);
    else if (b.classList.contains('plaque')) b.firstElementChild.insertAdjacentHTML('beforeend', bulle);
    else if (b.matches('.ligne-de-liste, .etiquette, .res, .consequence')) b.insertAdjacentHTML('beforeend', bulle);
    else b.insertAdjacentHTML('afterend', bulle);
    return t.innerHTML;
  };
  /* un état au gabarit `kit` du kit, monté sur ses zones aux dessins des maquettes (`dessins`, ceux qu'un décor change),
     sous sa tenue (l'élément pressé ouvert, l'avis, l'élément survolé) : la bulle ouverte de l'élément survolé (`survole`) */
  const monterAuKit = (e, dessins = {}) => survole(Kit.monterLeGabarit(e.kit, e.zones,
    { icone: (id) => Kit.ICON_DEFS[id], fond: globalThis.fondDuHeros, portrait: e.combattants ? portraitDe : (id, taille = 'affiche', choisi = false) => portraitDuBuste(id, { taille, choisi }), table: Kit.tableDuLivre, paysage: (couches) => couches.map((id) => globalThis.ARCHES_DU_CIEL?.[id]?.() ?? '').join(''), ...dessins },
    { ...e.tenue, survol: e.survol, ...(e.tenue?.avis ? { avis: raison(echapper(e.tenue.avis)) } : {}) }), e.survol, e.zones);
  /* un état du kit hors combat : la fenêtre qui tient la main, posée par-dessus ses cadres ; les coins du hors-combat,
     sauf sur un écran qui les couvre (`coins`) */
  const poserAuKit = (e, { coins = true } = {}) => [
    monterAuKit(e).replace('data-piece="fenetre"', 'data-piece="fenetre" data-surcouche'),
    ...(coins ? [coinsHorsCombat()] : []),
  ];
  /* un état du combat au kit, sur la cour ou la mer : le système, puis son gabarit aux portraits de ses combattants
     (`portraitDe`) ; la fiche ouverte au clic d'un rang, au gabarit de la fiche, posée sur le tour (`#fiche-lue`, en
     surcouche, sans le fond du héros) */
  const poserSurLaCour = (e) => [SYSTEME, monterAuKit(e, { portrait: portraitDe }),
    e.fiche ? `<div id="fiche-lue">${monterAuKit(e.fiche, { fond: () => '' }).replace(/data-piece="/g, 'data-surcouche data-piece="')}</div>` : ''];

  /* la progression : l'identité qui porte les PX et ce que le niveau exige ; ses gestes, ou le niveau achevé */
  const exigence = (e) => Kit.ligneDeListe({ marque: e.fait ? Kit.rond(dessin('coche'), 'Fait', '', 'menu', { arme: true, marque: true }) : '<i class="trou"></i>', nom: echapper(e.texte), cle: echapper(e.texte), fin: e.compte ? `<span class="cpt chiffres">${e.compte.n} / ${e.compte.sur}</span>` : '' });
  const identiteQuiProgresse = (h) => Kit.cadre(`${teteDe(h.id, echapper(h.nom), [echapper(h.espece), echapper(h.niveau), `${echapper(h.classe)}${Kit.separateur()}niveau ${h.rang}`])}
    <div class="bourse-px"><div class="px laiton"><div>${h.px}</div></div><div><b>PX à dépenser</b>${h.apres === undefined ? '' : Kit.glose({ texte: `${h.apres} après cet achat` })}</div></div>
    ${Kit.filet({ fondu: true, losange: true })}${Kit.rubrique({ texte: `Pour achever ${echapper(h.niveau)}` })}<div class="exigences">${h.exigences.map(exigence).join('')}</div>
    ${places('identite', { pied: `<div class="pied">${h.acheve ? `<div class="acheve">${compte('Niveau achevé', 'or')}${Kit.glose({ texte: echapper(h.note) })}</div>`
    : `${h.gestes.map((g) => Kit.plaque(echapper(g.libelle), '', { fermee: !!g.refus, prix: g.px ? px(g.px) : null, gauche: true })).join('')}${Kit.glose({ texte: echapper(h.note) })}`}</div>` })}`, { fond: 'parchemin', classe: 'pan ident', attrs: pose('identite') });
  const caseDeProgression = (x) => `<div class="c${x.carriere ? ' carr' : ''}"><span class="ab">${x.carac}</span><span class="v">${x.valeur}</span><span class="aug">${x.augmentations ? `+${x.augmentations}` : ''}</span>${x.px ? compte(px(x.px), x.carriere ? 'or' : 'fer') : ''}</div>`;
  const competenceAAugmenter = (c) => {
    const tete = { marque: `<span class="fait">${c.exigee ? Kit.picto(dessin('coche'), 15, '', 2.4) : ''}</span>${car(c.carac)}`, nom: nomDe(c.nom, c.precision), cle: `${echapper(c.nom)} ${echapper(c.precision ?? '')}` };
    if (c.aDesigner && !c.specialisations) return Kit.ligneDeListe({ ...tete, fin: `${Kit.glose({ texte: 'À désigner', variante: 'avertissement' })}${Kit.picto(dessin('chevron_d'), 15, '', 2)}` });
    return `${Kit.ligneDeListe({ ...tete, choisie: !!c.pressee, fin: `<span class="aug chiffres">+${c.augmentations}</span><span class="val">${c.pressee ? `${c.test} <span>→</span> ${c.test + 1}` : c.test}</span>${Kit.plaque('', '', { prix: px(c.px), armee: !!c.pressee, taille: 'petite' })}` })}${c.specialisations ? `<div class="depli">${pills(c.specialisations.noms, c.specialisations.retenue)}${Kit.plaque('Désigner', '', { prix: 'sans achat', taille: 'petite' })}</div>` : ''}`;
  };
  const talentAPrendre = (t) => `<div class="talent${t.refus ? ' clos' : ''}">${Kit.medaillon(dessin(t.icone), { taille: 'moyen', ferme: !!t.refus })}<div class="t">${Kit.nom({ texte: echapper(t.nom), cle: echapper(t.nom) })}<i>${echapper(t.sous)}</i></div>${(t.refus ? Kit.plaque(echapper(t.refus), '', { fermee: true, taille: 'petite' }) : Kit.plaque('', '', { prix: px(t.px), taille: 'petite' }))}</div>`;
  const sortAApprendre = (s) => Kit.ligneDeListe({ nom: echapper(s.nom), cle: echapper(s.nom), fin: `<span class="cout">NI ${s.ni}</span>${s.composant === undefined ? Kit.plaque('', '', { prix: px(s.px), taille: 'petite' }) : Kit.plaque('Composant', '', { prix: prix(s.composant), taille: 'petite' })}` });
  const depense = (d) => [
    '<div id="mur" class="bois"></div>', identiteQuiProgresse(d.identite), bandeDu(d.profil),
    Kit.cadre(`${teteDeListe(Kit.rubrique({ texte: 'De la carrière', note: 'une Augmentation à la fois' }), '<span class="rub colonnes"><span>Test</span><span>Coût</span></span>')}
      ${Kit.defile(`${d.competences.map(competenceAAugmenter).join('')}
      ${Kit.ligneDeListe({ marque: `<span class="fait">${Kit.picto(dessin('cadenas'), 15)}</span>`, nom: `Hors carrière <small>(${pluriel(d.horsCarriere, 'Compétence')})</small>`, fin: `${Kit.glose({ texte: 'Coût doublé', variante: 'avertissement' })}${Kit.picto(dessin('chevron_d'), 15, '', 2)}` })}`, { liste: true })}`, { fond: 'parchemin', ruban: 'Compétences', classe: 'pan', attrs: pose('competences', { piece: 'progression-gauche' }) }),
    Kit.cadre(d.talents
      ? `${Kit.rubrique({ texte: echapper(d.talents.rubrique), note: echapper(d.talents.note) })}${d.talents.talents.map(talentAPrendre).join('')}`
      : `${d.sorts.listes.map((l) => `${Kit.rubrique({ texte: echapper(l.rubrique), note: echapper(l.note) })}${l.sorts.map(sortAApprendre).join('')}`).join('')}<div class="pied-de-bourse">${Kit.bourse({ icone: dessin('bourse'), heros: echapper(d.sorts.bourse.heros), avoir: prix(d.sorts.bourse.avoir) })}</div>`, { fond: 'parchemin', tete: ongletsAuxPlaces(['Talents', 'Sorts'], d.ouvert, 'progression-droite'), classe: 'pan', attrs: pose('talents', { piece: 'progression-droite' }) }),
    bandeauDu(d.groupe), Kit.croix(dessin('croix'), 'data-piece="fermer"'), coinsHorsCombat(),
  ];
  /* le changement de carrière : le chemin et ses stations, la page du niveau visé, une autre carrière */
  const station = (s) => `<div class="station ${s.etat}"><div class="pt">${s.etat === 'faite' ? Kit.rond(dessin('coche'), 'Fait', '', 'petit', { arme: true, marque: true }) : s.etat === 'visee' ? Kit.medaillon(dessin('etoile'), { taille: 'petit', vise: true }) : '<i class="clou-fer"></i>'}${s.px ? compte(px(s.px), 'or') : ''}</div>
    <div class="et">${Kit.nom({ texte: echapper(s.nom), cle: `station ${echapper(s.nom)}` })}<i data-secondaire>Niveau ${s.niveau}${Kit.separateur()}${echapper(s.statut)}${s.tenu ? `${Kit.separateur()}tenu${s.acheve ? ', achevé' : ''}` : ''}</i></div>${s.refus && s.survol ? raison(echapper(s.refus)) : ''}</div>`;
  const changement = (c) => [
    '<div id="mur" class="bois"></div>', identiteQuiProgresse(c.identite),
    Kit.cadre(`<div class="suite"><i class="rail"></i><i class="rail fait"></i>${c.chemin.stations.map(station).join('')}</div>`, { fond: 'parchemin', ruban: `${echapper(c.chemin.carriere)}${Kit.separateur()}${echapper(c.chemin.classe)}`, classe: 'chemin', attrs: pose('chemin', { piece: 'profil' }) }),
    Kit.cadre(`<div class="page-c">${nomDuDetail(c.vise.nom, `${echapper(c.vise.carriere)}${Kit.separateur()}niveau ${c.vise.niveau}${Kit.separateur()}Statut ${echapper(c.vise.statut)}`)}${Kit.filet({ fondu: true, losange: true })}
      <div class="ouvre">${c.vise.ouvre.map((o) => `${Kit.rubrique({ texte: echapper(o.rubrique) })}<div class="pills">${o.noms.map((n) => Kit.mention({ genre: o.genre, nom: echapper(n) })).join('')}</div>`).join('')}</div>
      ${Kit.glose({ texte: echapper(c.vise.note), cle: 'note du niveau' })}${Kit.plaque(echapper(c.vise.geste), '', { armee: true, prix: px(c.vise.px) })}</div>`, { fond: 'parchemin', ruban: echapper(c.vise.ruban), classe: 'pan', attrs: pose('vise', { piece: 'progression-gauche' }) }),
    Kit.cadre(`<div class="plaques">${c.autre.arrivee ? c.autre.arrivee.valeurs.map((v, k) => Kit.plaque(echapper(v), '', { armee: k === c.autre.arrivee.tenue, taille: 'petite' })).join('') : ''}</div><div class="deux">
      <div>${Kit.rubrique({ texte: 'Classe' })}<div class="lignes">${c.autre.classes.map((x) => Kit.ligneDeListe({ marque: Kit.picto(dessin(x.id), 17, '', 1.5), nom: echapper(x.nom), cle: echapper(x.nom), choisie: !!x.choisie, refus: !x.choisie && x.fermee ? 'Fermée' : null, fin: `<span class="cout">${px(x.px)}</span>` })).join('')}</div></div>
      <div>${Kit.rubrique({ texte: 'Carrière', note: c.autre.arrivee ? '' : 'au premier niveau' })}<div class="lignes">${c.autre.carrieres.map((o) => optionDe(o)).join('')}</div></div></div>
      ${Kit.glose({ texte: echapper(c.autre.note) })}`, { fond: 'parchemin', ruban: 'Autre carrière', classe: 'pan', attrs: pose('autre', { piece: 'progression-droite' }) }),
    bandeauDu(c.groupe), Kit.croix(dessin('croix'), 'data-piece="fermer"'), coinsHorsCombat(),
  ];
  /* le rail du chemin, d'une station à l'autre, doré jusqu'au niveau tenu */
  const tracerLeChemin = () => {
    const suite = document.querySelector('#chemin .suite'), stations = [...suite.querySelectorAll('.station')];
    const centre = (e) => e.offsetLeft + e.offsetWidth / 2, debut = centre(stations[0]);
    const poser = (rail, fin) => Object.assign(rail.style, { left: `${debut}px`, width: `${fin - debut}px` });
    poser(suite.querySelector('.rail:not(.fait)'), centre(stations.at(-1)));
    poser(suite.querySelector('.rail.fait'), centre(stations.filter((s) => s.classList.contains('faite')).at(-1)));
  };
  /* le héros, au gabarit de la fiche : sa création ou sa fiche au kit, ses dépenses, son changement de carrière */
  const HEROS_EN_FICHE = (e) => ('kit' in e ? [poserAuKit, () => Kit.tracerLaFrise(document)] : 'competences' in e ? [depense] : [changement, tracerLeChemin]);

  /* ───────── les gabarits : leurs feuilles, leurs scripts, leur pose ───────── */
  /* la cour du combat (`combat/cour.js`), où se pose ce qui suit une entité du champ (`poserSurLeChamp`), ou la mer du
     combat naval (`voyage/navale.js`) */
  const NAVALE = etat.cour && 'navires' in etat.cour;
  const COUR = NAVALE
    ? { feuilles: ['combat/combat.css', 'voyage/navale.css'], scripts: ['combat/socle.js', 'voyage/navale.js'], tracer: (e) => merDuCombat(e.cour) }
    : { feuilles: ['combat/combat.css'], scripts: ['combat/socle.js', 'combat/cour.js'], tracer: () => poserSurLeChamp() };
  const GABARITS = {
    /* 6. Fenêtre de combat du kit (`GABARITS.fenetreDeCombat`), posée sur le tour qui se joue ou, hors combat, seule sur
       la cour */
    fenetreDeCombat: { ...COUR, poser: poserSurLaCour },
    /* 5. Combat : le tour de l'actif (`GABARITS.combat`) ; la fiche ouverte au clic d'un rang, aux feuilles de la fiche */
    combat: { ...COUR, ...(etat.fiche ? { feuilles: [...COUR.feuilles, 'heros/heros.css', '../../../../kit/heros.css'] } : {}), poser: poserSurLaCour },
    /* 7. Issue d'un combat : le système, puis le récit du kit (`Kit.monterLeGabarit('recit')`) : la bannière, ce que la
       victoire rend dans la fenêtre du bas, le geste qui la ferme */
    recit: { ...COUR, poser: (e) => [SYSTEME, Kit.monterLeGabarit('recit', e.zones, { icone: (id) => Kit.ICON_DEFS[id], portrait: portraitDuBuste })] },
    /* 4. Un lieu au kit (`Kit.monterLeGabarit('lieu')`) : son plan, ses enseignes, le lieu choisi, sans les coins que son
       écran plein couvre */
    lieu: { feuilles: ['page', 'ecran', 'lieu'].map((f) => `../../../../kit/${f}.css`), scripts: [], poser: (e) => poserAuKit(e).slice(0, 1) },
  };
  /* 3. Fiche : le dossier d'une possession sur la mer, ou le héros sur le mur */
  GABARITS.fiche = etat.zones?.['fiche.objet']?.some((e) => e.id.startsWith('dossier/'))
    ? { feuilles: ['lieux-et-nuit/commun.css', 'combat/combat.css', 'voyage/navale.css', 'heros/heros.css', '../../../../kit/dossier.css'], scripts: ['lieux-et-nuit/bustes.js', 'lieux-et-nuit/commun.js', 'combat/socle.js', 'voyage/voyage.js', 'voyage/navale.js'], poser: poserAuKit, tracer: peindreLeDossier }
    : { feuilles: ['lieux-et-nuit/commun.css', 'heros/heros.css', '../../../../kit/heros.css', '../../../../kit/parcours.css'], scripts: ['lieux-et-nuit/bustes.js', 'lieux-et-nuit/commun.js', 'heros/heros.js'], poser: (e) => HEROS_EN_FICHE(e)[0](e), tracer: (e) => HEROS_EN_FICHE(e)[1]?.() };
  /* 4. Lieu et voyage : un décor par lieu, ses feuilles et ses scripts */
  const LIEU = { feuilles: ['lieux-et-nuit/commun.css'], scripts: ['lieux-et-nuit/bustes.js', 'lieux-et-nuit/commun.js'] };
  const VOYAGE = { feuilles: [...LIEU.feuilles, '../../../../kit/trajet.css'], scripts: [...LIEU.scripts, 'voyage/voyage.js'], poser: (e) => poserAuKit(e), tracer: peindreLeVoyage };
  /* la poursuite : la mer sous la chasse, ou la forêt, dont le décor suit la Distance (`combat-suite/decors.js`) */
  const CHASSE = { feuilles: VOYAGE.feuilles, scripts: [...VOYAGE.scripts, 'combat-suite/decors.js'], poser: VOYAGE.poser };
  const NUIT = { feuilles: [...LIEU.feuilles, '../../../../kit/commerce.css', '../../../../kit/nuit.css'], poser: poserAuKit };
  const EXPLORER = { feuilles: [...LIEU.feuilles, 'exploration-et-recit/recit.css'], scripts: [...LIEU.scripts, 'exploration-et-recit/scene.js'], poser: poserAuKit, tracer: peindreLExploration };
  const COMMERCE = { feuilles: [...LIEU.feuilles, '../../../../kit/commerce.css'], scripts: [...LIEU.scripts, 'commerce/commerce.js'], poser: poserAuKit, tracer: peindreLeCommerce };
  /* l'escale : la carte du port, ou le trajet qui part d'ici */
  const ESCALE = { ...COMMERCE, feuilles: [...COMMERCE.feuilles, '../../../../kit/escale.css'], poser: (e) => poserAuKit({ ...e, tenue: { carte: e.trajet ? { ruban: echapper(e.trajet.titre), dessin: Kit.dessinDuTrajet({ ...e.trajet, eau: 'fleuve' }) } : { dessin: CARTE_DU_PORT } } }) };
  const DECORS = {
    auberge: { ...NUIT, scripts: [...LIEU.scripts, 'lieux-et-nuit/auberge.js'] },
    taverne: { ...NUIT, scripts: [...LIEU.scripts, 'lieux-et-nuit/taverne.js'] },
    bivouac: { ...NUIT, scripts: [...LIEU.scripts, 'lieux-et-nuit/bivouac.js'] },
    cabinet: { feuilles: [...LIEU.feuilles, '../../../../kit/soins.css'], scripts: [...LIEU.scripts, 'lieux-et-nuit/cabinet.js'], poser: soins },
    halle: COMMERCE,
    quai: etat.kit === 'escale' ? ESCALE : COMMERCE,
    relais: { ...ESCALE, scripts: [...ESCALE.scripts, 'voyage/voyage.js'] },
    route: VOYAGE,
    fleuve: VOYAGE,
    traversee: VOYAGE,
    bord: { ...VOYAGE, feuilles: [...VOYAGE.feuilles, '../../../../kit/bord.css'], tracer: peindreLeBord },
    mer: CHASSE,
    foret: CHASSE,
    champ: { feuilles: [...LIEU.feuilles, '../../../../kit/bataille.css'], scripts: CHASSE.scripts, poser: poserAuKit },
    ville: { feuilles: [...LIEU.feuilles, '../../../../kit/lieu.css'], scripts: [...LIEU.scripts, 'lieux-et-nuit/carte-de-la-ville.js'], poser: poserAuKit, tracer: () => nommerLaVille(document.querySelector('#carte svg')) },
    /* les soins entre héros, dans la salle qui recule derrière eux */
    salle: { ...EXPLORER, feuilles: [...EXPLORER.feuilles, '../../../../kit/soins.css'], poser: soins, tracer: () => sceneAuberge({ groupe: 'entree', sombre: RECULE }) },
    reikland: { feuilles: [...LIEU.feuilles, '../../../../kit/carteDuMonde.css'], scripts: [...LIEU.scripts, 'exploration-et-recit/carte.js'], poser: carteDuMonde, tracer: () => dessinerLeReikland(document.querySelector('.feuille-de-la-carte>svg'), 'diligence') },
  };
  GABARITS['lieu-et-voyage'] = etat.kit === 'exploration' ? EXPLORER : DECORS[etat.decor];
  /* le jeu en cours, flouté et assombri sous l'écran posé dessus (`accueil-et-systeme/systeme.css`) */
  const JEU = { feuilles: [...LIEU.feuilles, 'accueil-et-systeme/systeme.css'], scripts: [...LIEU.scripts, 'accueil-et-systeme/systeme.js'] };
  if (['menu', 'seance'].includes(etat.kit)) ecran.dataset.fond = 'jeu';
  /* l'interlude, sur le chêne sombre de sa feuille (`hotes/kit/lieu.css`) */
  if (etat.decor === 'ville') ecran.dataset.fond = 'chene';
  /* 1. Ouverture : l'écran titre sur le couchant, le menu de la partie sur le jeu, le chapitre sur son décor */
  const OUVERTURE = { feuilles: [...LIEU.feuilles, 'accueil-et-systeme/systeme.css', '../../../../kit/ouverture.css'], scripts: [...LIEU.scripts, 'accueil-et-systeme/systeme.js'] };
  const CHAPITRE = { ...OUVERTURE, feuilles: [...OUVERTURE.feuilles, '../../../../kit/chapitre.css', '../../../../kit/seance.css'], scripts: [...OUVERTURE.scripts, 'accueil-et-systeme/chapitre.js'], poser: (e) => poserAuKit(e, { coins: false }) };
  GABARITS.ouverture = {
    couchant: { ...OUVERTURE, scripts: [...OUVERTURE.scripts, 'accueil-et-systeme/accueil.js'], poser: (e) => poserAuKit(e, { coins: false }) },
    jeu: { ...OUVERTURE, poser: (e) => poserAuKit(e, { coins: false }), tracer: () => assombrirLeJeu({ gauche: true }) },
    relais: { ...CHAPITRE, tracer: () => peindreLOuverture() },
    altdorf: { ...CHAPITRE, tracer: () => peindreLaCloture() },
  }[{ accueil: 'couchant', menu: 'jeu' }[etat.kit] ?? etat.decor];
  /* 2. Gestion : sur la table, les options, les sauvegardes ou la coop ; le carnet posé sur la salle ; la
     nouvelle partie dans la salle commune ; la fin de séance sur le jeu */
  const SUR_LA_TABLE = { feuilles: [`../../../../kit/${etat.kit}.css`], scripts: [], poser: (e) => [fondDeTable(), ...poserAuKit(e, { coins: false })] };
  const GESTIONS = {
    table: { feuilles: [...LIEU.feuilles, 'accueil-et-systeme/systeme.css', ...SUR_LA_TABLE.feuilles], scripts: [...LIEU.scripts, 'accueil-et-systeme/systeme.js', ...SUR_LA_TABLE.scripts], poser: SUR_LA_TABLE.poser },
    salle: { feuilles: [...LIEU.feuilles, 'exploration-et-recit/recit.css', '../../../../kit/carnet.css'], scripts: [...LIEU.scripts, 'exploration-et-recit/scene.js'], poser: (e) => poserAuKit(e, { coins: false }), tracer: () => sceneAuberge({ sombre: 0.62 }) },
    compagnie: { feuilles: [...LIEU.feuilles, 'accueil-et-systeme/nouvelle-partie.css'], scripts: [...LIEU.scripts, 'accueil-et-systeme/nouvelle-partie.js'], poser: nouvellePartie,
      tracer: (n) => peindreLaSalleCommune(n.salle.voyageurs.map((v, k) => [placesDesVoyageurs(n.salle.voyageurs.length)[k][0], v.id, !!v.vise])) },
    jeu: { ...JEU, feuilles: [...JEU.feuilles, '../../../../kit/seance.css'], poser: (e) => poserAuKit(e, { coins: false }), tracer: () => assombrirLeJeu({ voile: 0.38 }) },
  };
  /* un état du kit se pose sur le décor de son gabarit : le carnet sur la salle, les sauvegardes sur la table */
  GABARITS.gestion = GESTIONS[{ carnet: 'salle', sauvegardes: 'table', options: 'table', salon: 'table', seance: 'jeu' }[etat.kit] ?? etat.decor];
  /* 9. Consultation : le Compendium, sur la table */
  GABARITS.consultation = { feuilles: [...LIEU.feuilles, 'accueil-et-systeme/systeme.css', '../../../../kit/compendium.css', 'outils/outils.css'], scripts: [...LIEU.scripts, 'accueil-et-systeme/systeme.js'], poser: compendium };
  /* 8. Outil d'édition : le plan de travail du kit (`Kit.monterLeGabarit('edition')`) sur l'illustration du document
     ouvert, ses ronds du zoom (`Kit.rondsDuZoom`) au coin du plan : l'esquisse de la scène (`planDeScene`,
     `outils/editeur.js`), ou la carte du monde comme la surface de l'éditeur web (`hotes/pions/carteDEdition.ts`), le plan
     de la zone `editeur.carte` dessiné par le kit aux symboles du projet (`Kit.DESSINS_DES_MOTIFS`) sous le titre de la
     zone `editeur.titre` et la rose, puis annoté des cartouches de ses lieux et des distances de ses routes
     (`Kit.annoterLePlan`) ; le kit s'accroche aux classes `edition edition-complete` de l'écran (`hotes/kit/ecran.css`),
     ses feuilles celles du thème `edition` (`scripts/web/construire-une-page.mjs`) */
  GABARITS.edition = {
    feuilles: ['page', 'ecran', 'barreDEdition', 'voletsDEdition', 'inspecteurDEdition', '../pions/carteDEdition'].map((f) => `../../../../kit/${f}.css`), scripts: ['outils/editeur.js'],
    poser: (e) => {
      ecran.classList.add('edition', 'edition-complete');
      const d = { icone: (id) => Kit.ICON_DEFS[id], motifs: { ...Kit.CADRE_DES_MOTIFS, dessins: Kit.DESSINS_DES_MOTIFS }, decor: { largeur: 100, hauteur: 64 } };
      const carte = e.zones['editeur.carte'];
      const zoom = Kit.rondsDuZoom({ zoomAvant: d.icone('interface/zoom-avant'), zoomArriere: d.icone('interface/zoom-arriere') });
      const plan = document.createElement('div');
      plan.innerHTML = Kit.dessinerLesElements(carte, d);
      if (carte.length) Kit.annoterLePlan(plan.querySelector('svg'), carte[0], e.tenue.plan.routes, d.decor);
      return [carte.length
        ? `<div ${pose('carte', { piece: 'plan' })} class="carte-d-edition parchemin"><div class="champ-de-la-carte"><div class="cadre-de-la-carte">${plan.innerHTML}
          <div class="titre-de-la-carte">${Kit.titre({ texte: echapper(e.zones['editeur.titre'][0].texte) })}${Kit.filet()}</div>${Kit.ROSE}</div></div>${zoom}</div>`
        : `<div ${pose('plan')}>${planDeScene(e.decor)}${zoom}</div>`,
      Kit.monterLeGabarit('edition', e.zones, d, e.tenue)];
    },
  };

  const charger = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error(`script ${src}`)); document.body.append(s); });
  const lier = (href) => new Promise((ok, ko) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = ok; l.onerror = () => ko(new Error(`feuille ${href}`)); document.head.append(l); });

  (async () => {
    const g = GABARITS[etat.gabarit];
    if (!g) throw new Error(`gabarit ${etat.gabarit} : aucune pose`);
    /* la cour, à l'état qu'elle dessine (`combat/cour.js`) et avec les marques de la suite du combat */
    if (etat.cour && !NAVALE) Object.assign(ecran.dataset, { etat: etat.cour.etat, marques: (etat.cour.marques ?? []).join(' ') });
    await Promise.all(g.feuilles.map(lier));
    await lier('rendu.css');
    for (const s of g.scripts) await charger(s);
    if (etat.cour?.videe) document.querySelector('#scene rect[fill="#06040a"]')?.remove();
    monter(g.poser(etat));
    poserLesCadres();
    poserLesPlaces();
    g.tracer?.(etat);
    await document.fonts.ready;
    /* le nom du cartouche tient sur sa ligne dans le rect du cartouche : sa police se réduit, jamais sa largeur ne croît */
    document.querySelectorAll('#titre .n').forEach((n) => { for (let t = parseFloat(getComputedStyle(n).fontSize); n.scrollWidth > n.clientWidth && t > 20; t -= 1) n.style.fontSize = `${t - 1}px`; });
    globalThis.RAPPORT_DU_RENDU = {};
  })().catch((e) => { globalThis.RAPPORT_DU_RENDU = { erreur: String(e) }; throw e; });
}
