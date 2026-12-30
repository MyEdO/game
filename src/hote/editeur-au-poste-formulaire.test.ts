/** L’éditeur de carte au poste : le formulaire et le narratif. */
import { describe, expect, it } from 'vitest';
import { auPoste, refusDe, type Edition } from './auPoste.testkit';
import { type Scene } from '../noyau/index';
import { statblockDeLaCreature } from '../noyau/index';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import type { Bouton, Choix, Formulaire, Ligne } from './elements';
import { choixDeLaFeuilleDId, findCreatureById } from '../data';
import { VOCABULAIRES } from '../data/schemas/grammaire/vocabulaires';
import { sourceDeLaGraine } from '../noyau/rollSeam';
import { boutonDe, point, reluDuDepot, valeursDe, valeursDeLInspecteur } from './editeurAuPoste.testkit';
import { emptyScene } from '../noyau/monde/sceneNeuve';

describe('l’éditeur de carte au poste, le formulaire tiré du schéma (#3606)', () => {
  const servi = paquetDeTest;

  it('la condition d’entrée et le flux d’un déclencheur, le Test de traversée et les listes d’ops d’une zone d’effet s’écrivent au formulaire, variante par variante, élément par élément ; enregistrés, rouverts du dépôt, ils sont relus et la validation ne dit aucune erreur', { timeout: 120_000 }, () => {
    const { editer } = auPoste();
    let e = editer({ ouvrir: servi.id, projet: servi });
    const jouer = (edition: unknown) => (e = editer({ edition }));
    const presser = (id: string) => (e = editer(boutonDe(e, id).jeu));
    /** La valeur de libellé `libelle` du choix d'id `id` de l'inspecteur : le bouton qui la joue. */
    const option = (id: string, libelle: string) => valeursDeLInspecteur(e, id).find((b) => b.libelle === libelle) ?? (() => { throw new Error(`aucune valeur ${libelle} sous ${id}`); })();
    const choisir = (id: string, libelle: string) => (e = editer(option(id, libelle).jeu));
    const inspecteur = () => e.vue.zones['editeur.inspecteur'];
    const formulaire = (id: string) => inspecteur().find((el): el is Formulaire => el.type === 'formulaire' && el.id === id) ?? (() => { throw new Error(`aucun formulaire ${id}`); })();
    const saisir = (id: string, valeur: unknown) => {
      const [porteur, chemin] = formulaire(id).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      return (e = editer({ type: 'valeur', args: [porteur, chemin, valeur] }));
    };
    const tracer = (sorte: string, de: [number, number], a: [number, number]) => {
      presser('outil/zone'); presser(`zone/${sorte}`);
      jouer({ geste: 'appui', point: point(...de) });
      jouer({ geste: 'relache', point: point(...a) });
    };
    const porteurDe = (id: string) => ((boutonDe(e, id).jeu as { edition: { porteur: { sorte: string; id: string } } }).edition.porteur);
    const validation = () => (e.vue.zones['editeur.validation'][0] as Ligne).texte;
    const sansErreur = /^Validation : (aucun défaut|0 erreur\(s\))/;
    expect(validation()).toMatch(sansErreur);

    presser('scenes/ajouter');
    tracer('trigger', [0, 0], [1, 1]);
    const declencheur = porteurDe('valeur/when/kind/aucune');
    expect(declencheur.sorte).toBe('declencheur');
    expect(boutonDe(e, 'valeur/when/kind/aucune').presse, 'sans condition d’entrée').toBe(true);
    expect(valeursDeLInspecteur(e, 'valeur/flow/kind').map((b) => [b.libelle, b.presse]), 'le flux requis : ses cinq branches, la séquence neuve pressée, aucun retrait').toEqual([
      ['Séquence', true], ['Effet', false], ['Si', false], ['Test', false], ['Choix', false],
    ]);
    presser('valeur/flow/etapes/ajouter');
    choisir('valeur/flow/etapes/0/kind', 'Effet');
    saisir('valeur/flow/etapes/0/effet/flag', 'porte');
    expect(refusDe(() => editer({ type: 'valeur', args: [declencheur, ['once'], false] })).categorie, 'un champ qu’un geste dédié écrit, hors du formulaire').toBe('validation');
    choisir('valeur/when/kind', 'TOUS (ET)');
    expect(option('valeur/when/kind', 'TOUS (ET)').presse).toBe(true);
    expect(inspecteur().some((el) => el.id.startsWith('valeur/when/of/0')), 'TOUS de « Toujours » : une liste vide').toBe(false);
    presser('valeur/when/of/ajouter');
    choisir('valeur/when/of/0/kind', 'Drapeaux');
    saisir('valeur/when/of/0/expr', 'porte');
    presser('valeur/when/of/ajouter');
    choisir('valeur/when/of/1/kind', 'NON');
    choisir('valeur/when/of/1/of/kind', 'Ennemi en Ligne de Vue');
    expect(boutonDe(e, 'valeur/when/of/1/monter').libelle).toMatch(/^Monter/);
    expect(inspecteur().some((el) => el.id === 'valeur/when/of/0/monter'), 'le premier ne monte pas').toBe(false);

    tracer('effect', [2, 2], [3, 3]);
    const zone = porteurDe('valeur/onCross/ajouter');
    expect(zone.sorte).toBe('zone');
    expect(option('valeur/onCross/0/op', 'Blessures (ignore BE/PA)').presse, 'la zone posée porte l’op de sa graine').toBe(true);
    expect(['amount', 'onlyGroups/ajouter', 'ignoreTB', 'ignoreAP', 'apFrom', 'min'].every((champ) => inspecteur().some((el) => el.id === `valeur/onCross/0/${champ}`)), 'l’op typée offre ses champs (#3606 M2a)').toBe(true);
    expect(inspecteur().some((el) => el.id === 'valeur/onCross/0/motif'), 'sans repli JSON').toBe(false);
    saisir('valeur/onCross/0/amount', 3);
    choisir('valeur/onCross/0/ignoreTB', 'Non');
    choisir('valeur/onCross/0/apFrom', 'la Localisation la moins protégée');
    expect(formulaire('valeur/onCross/0/amount').champs[2], 'sa quantité écrite').toMatchObject({ valeur: 3 });
    expect([option('valeur/onCross/0/ignoreTB', 'Non').presse, option('valeur/onCross/0/apFrom', 'la Localisation la moins protégée').presse], 'ses choix écrits').toEqual([true, true]);
    choisir('valeur/onCross/0/op', 'Poser un État');
    expect(['id/id', 'value', 'perRound', 'onlyGroups/ajouter', 'grapple', 'carried'].every((champ) => inspecteur().some((el) => el.id === `valeur/onCross/0/${champ}`)), 'l’op `condition` offre ses champs (#3606 M2a2)').toBe(true);
    expect(inspecteur().some((el) => el.id === 'valeur/onCross/0/motif'), 'sans repli JSON').toBe(false);
    expect(['Sonné', 'Pétrifié'].map((libelle) => (valeursDeLInspecteur(e, 'valeur/onCross/0/id/id').find((b) => b.libelle === libelle)?.jeu as { args: unknown[] } | undefined)?.args[2]), 'l’État se choisit au catalogue et parmi les marqueurs narratifs, chacun à son libellé').toEqual(['sonne', 'petrifie']);
    choisir('valeur/onCross/0/id/id', 'Sonné');
    saisir('valeur/onCross/0/value', 2);
    expect([option('valeur/onCross/0/id/id', 'Sonné').presse, formulaire('valeur/onCross/0/value').champs[2]], 'son État et ses pions écrits').toMatchObject([true, { valeur: 2 }]);
    choisir('valeur/onCross/0/op', 'Modificateur de Statut');
    expect(inspecteur().some((el) => el.id === 'valeur/onCross/0/motif'), 'le modificateur de statut dispose d’une forme déclarée').toBe(false);
    saisir('valeur/onCross/0/amount', 1);
    expect(formulaire('valeur/onCross/0/amount').champs[2]).toMatchObject({ type: 'saisieNombre', valeur: 1 });
    const opInconnue = { op: 'pas-une-op' };
    expect(refusDe(() => editer({ type: 'valeur', args: [zone, ['onCross', 0], opInconnue] })).categorie,
      'le formulaire offre le choix de variante et ses champs, sans saisie de l’objet entier').toBe('validation');
    presser('valeur/onCross/0/retirer');
    expect(inspecteur().some((el) => el.id === 'valeur/onCross'), 'vidée, la liste quitte la zone').toBe(false);
    presser('valeur/crossTest/ajouter');
    choisir('valeur/crossTest/characteristic', 'Force');
    presser('valeur/crossTest/stake/ajouter');
    expect(inspecteur().filter((el) => el.id.startsWith('valeur/crossTest/stake')).map((el) => [el.id.slice('valeur/crossTest/stake'.length), el.type]), 'l’enjeu du Test de traversée est la phrase que le document écrit, sans clé de catalogue à choisir (#4056 E7)').toEqual([['', 'ligne'], ['/source/ajouter', 'bouton'], ['/authored', 'formulaire'], ['/adapteDe/ajouter', 'bouton'], ['/retirer', 'bouton']]);
    presser('valeur/crossTest/stake/retirer');
    presser('valeur/onCross/ajouter');
    choisir('valeur/onCross/0/op', 'Points de Corruption');
    saisir('valeur/onCross/0/amount', 2);
    presser('valeur/onCross/ajouter');
    choisir('valeur/onCross/1/op', 'Modif. de caractéristique');
    choisir('valeur/onCross/1/characteristic', 'Agilité');
    saisir('valeur/onCross/1/mod', -5);
    presser('valeur/onCross/1/monter');
    expect(option('valeur/onCross/0/op', 'Modif. de caractéristique').presse, 'montée, la seconde op passe première').toBe(true);
    expect(option('valeur/onCross/1/op', 'Points de Corruption').presse).toBe(true);
    expect(refusDe(() => editer({ type: 'valeur', args: [zone, ['label'], 'Fosse'] })).categorie, 'un champ que le formulaire n’offre pas').toBe('validation');
    const horsSorte = refusDe(() => editer({ type: 'valeur', args: [zone, ['onCross', 0, 'mod'], 'cinq'] }));
    expect([horsSorte.categorie, horsSorte.message], 'une valeur hors de la sorte de son champ, refusée avec sa raison').toEqual(['regle', expect.stringContaining('onCross/0/mod')]);
    expect(validation()).toMatch(sansErreur);

    const enregistree = editer(boutonDe(e, 'enregistrer').jeu);
    const { editer: rouvrir } = auPoste();
    const rouverte = rouvrir({ ouvrir: servi.id, projet: reluDuDepot(enregistree.depot!.texte) });
    const projetEnregistre = JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] };
    const neuve = projetEnregistre.scenes.find((sc) => sc.effectZones?.some((z) => z.id === zone.id))!;
    const projetInvalide = { ...projetEnregistre, scenes: projetEnregistre.scenes.map((sc) => sc.id !== neuve.id ? sc : {
      ...sc, effectZones: sc.effectZones?.map((z) => z.id !== zone.id ? z : { ...z, onCross: [opInconnue, ...z.onCross!.slice(1)] }),
    }) };
    expect(refusDe(() => editer({ ouvrir: servi.id, projet: projetInvalide })),
      'l’éditeur refuse à l’ouverture un projet dont une seule op est inconnue').toMatchObject({ categorie: 'validation', message: expect.stringContaining('Ouverture refusée') });
    expect(neuve.triggers.find((t) => t.id === declencheur.id)).toMatchObject({
      when: { kind: 'all', of: [{ kind: 'flag', expr: 'porte' }, { kind: 'not', of: { kind: 'foeInLoS' } }] },
      flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'porte' } }] },
    });
    expect(neuve.effectZones!.find((z) => z.id === zone.id)).toMatchObject({
      crossTest: { characteristic: 'force' },
      onCross: [{ op: 'charMod', characteristic: 'agilite', mod: -5 }, { op: 'corruption', amount: 2 }],
    });
    rouvrir(boutonDe(rouverte, `scenes/${neuve.id}`).jeu);
    rouvrir({ edition: { geste: 'appui', point: point(0, 0) } });
    e = rouvrir({ edition: { geste: 'relache', point: point(0, 0) } });
    expect(option('valeur/when/kind', 'TOUS (ET)').presse, 'rouverte, la condition du déclencheur').toBe(true);
    expect(option('valeur/when/of/1/of/kind', 'Ennemi en Ligne de Vue').presse).toBe(true);
    expect(formulaire('valeur/when/of/0/expr').champs[2]).toMatchObject({ valeur: 'porte' });
    expect(formulaire('valeur/flow/etapes/0/effet/flag').champs[2], 'rouvert, le flux du déclencheur').toMatchObject({ valeur: 'porte' });
    rouvrir({ edition: { geste: 'appui', point: point(3, 3) } });
    e = rouvrir({ edition: { geste: 'relache', point: point(3, 3) } });
    expect(option('valeur/onCross/0/characteristic', 'Agilité').presse, 'rouverte, les ops de la zone').toBe(true);
    expect(formulaire('valeur/onCross/1/amount').champs[2]).toMatchObject({ valeur: 2 });
    expect(validation(), 'rouverte du dépôt, la validation ne dit aucune erreur').toMatch(sansErreur);
  });

  it('un flux s’écrit branche par branche : l’action d’un décor et le flux d’une op de son Effet reçoivent une séquence, un pas « Effet » et un pas « Si » ; enregistrés, la validation ne dit aucune erreur (#3606 M2b, #5663)', { timeout: 120_000 }, () => {
    const { editer } = auPoste();
    let e = editer({ ouvrir: servi.id, projet: servi });
    const jouer = (edition: unknown) => (e = editer({ edition }));
    const presser = (id: string) => (e = editer(boutonDe(e, id).jeu));
    const option = (id: string, libelle: string) => valeursDeLInspecteur(e, id).find((b) => b.libelle === libelle) ?? (() => { throw new Error(`aucune valeur ${libelle} sous ${id}`); })();
    const choisir = (id: string, libelle: string) => (e = editer(option(id, libelle).jeu));
    const formulaire = (id: string) => e.vue.zones['editeur.inspecteur'].find((el): el is Formulaire => el.type === 'formulaire' && el.id === id) ?? (() => { throw new Error(`aucun formulaire ${id}`); })();
    const saisir = (id: string, valeur: unknown) => {
      const [porteur, chemin] = formulaire(id).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      return (e = editer({ type: 'valeur', args: [porteur, chemin, valeur] }));
    };
    /** Le flux d'id `flux` reçoit une séquence, où s'écrit un pas « Effet » par `effet`, puis un pas « Si » de condition
     *  « Drapeaux » `drapeau` ; un troisième pas ajouté se retire. */
    const ecrireLeFlux = (flux: string, effet: (pas: string) => void, drapeau: string) => {
      expect(option(`${flux}/kind`, 'Séquence').presse, 'le flux neuf est une séquence').toBe(true);
      presser(`${flux}/etapes/ajouter`);
      choisir(`${flux}/etapes/0/kind`, 'Séquence');
      presser(`${flux}/etapes/0/etapes/ajouter`);
      choisir(`${flux}/etapes/0/etapes/0/kind`, 'Effet');
      effet(`${flux}/etapes/0/etapes/0/effet`);
      presser(`${flux}/etapes/ajouter`);
      choisir(`${flux}/etapes/1/kind`, 'Si');
      choisir(`${flux}/etapes/1/condition/kind`, 'Drapeaux');
      saisir(`${flux}/etapes/1/condition/expr`, drapeau);
      presser(`${flux}/etapes/ajouter`);
      presser(`${flux}/etapes/2/retirer`);
    };
    const validation = () => (e.vue.zones['editeur.validation'][0] as Ligne).texte;

    presser('scenes/ajouter');
    presser('outil/prop');
    presser(valeursDe(e, 'decors').find((b) => b.id === 'prop/brasero')!.id);
    jouer({ geste: 'appui', point: point(5, 5) });
    jouer({ geste: 'relache', point: point(5, 5) });
    e = editer(valeursDeLInspecteur(e, 'valeur/usable/ajouter')[0].jeu);
    ecrireLeFlux('valeur/usable/actions/0/flow', (pas) => {
      choisir(`${pas}/type`, 'Effets mécaniques');
      choisir(`${pas}/on/forme`, 'Cible désignée');
      choisir(`${pas}/on`, 'Le navire');
      presser(`${pas}/ops/ajouter`);
      choisir(`${pas}/ops/0/op`, 'Infestation du navire');
      e = editer(valeursDeLInspecteur(e, `${pas}/ops/0/test/crewTestType`)[0].jeu);
      ecrireLeFlux(`${pas}/ops/0/chaqueNuit`, (nuit) => {
        presser(`${nuit}/ops/ajouter`);
        choisir(`${nuit}/ops/0/op`, 'Points de Corruption');
        saisir(`${nuit}/ops/0/amount`, 1);
      }, 'rats');
    }, 'braise');
    expect(validation()).toMatch(/^Validation : (aucun défaut|0 erreur\(s\))/);

    const enregistree = editer(boutonDe(e, 'enregistrer').jeu);
    const scene = (JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] }).scenes.find((sc) => sc.entities?.some((en) => en.usable))!;
    const si = (drapeau: string) => ({ kind: 'si', condition: { kind: 'flag', expr: drapeau }, alors: { kind: 'sequence', etapes: [] } });
    expect(scene.entities!.find((en) => en.usable)!.usable!.actions![0].flow).toMatchObject({ kind: 'sequence', etapes: [
      { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'infestation', chaqueNuit: { kind: 'sequence', etapes: [
        { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'corruption', amount: 1 }] } }] },
        si('rats'),
      ] } }] } }] },
      si('braise'),
    ] });
  });

  it('une référence d’un flux se choisit dans la liste de sa portée, exactement : nul marchand parmi les décors de SA scène, les scènes du projet pour une transition ; choisie, elle s’écrit (#3606 M2d)', { timeout: 120_000 }, () => {
    const { editer } = auPoste();
    let e = editer({ ouvrir: servi.id, projet: servi });
    const jouer = (edition: unknown) => (e = editer({ edition }));
    const presser = (id: string) => (e = editer(boutonDe(e, id).jeu));
    const choisir = (id: string, libelle: string) => (e = editer(valeursDeLInspecteur(e, id).find((b) => b.libelle === libelle)!.jeu));
    const valeurDe = (b: Bouton) => (b.jeu as { args: unknown[] }).args[2];

    presser('scenes/ajouter');
    presser('outil/prop');
    presser(valeursDe(e, 'decors').find((b) => b.id === 'prop/brasero')!.id);
    jouer({ geste: 'appui', point: point(5, 5) });
    jouer({ geste: 'relache', point: point(5, 5) });
    presser('outil/zone'); presser('zone/trigger');
    jouer({ geste: 'appui', point: point(0, 0) });
    jouer({ geste: 'relache', point: point(1, 1) });
    presser('valeur/flow/etapes/ajouter');
    choisir('valeur/flow/etapes/0/kind', 'Effet');
    choisir('valeur/flow/etapes/0/effet/type', 'Ouvrir une boutique');
    expect(valeursDeLInspecteur(e, 'valeur/flow/etapes/0/effet/entityId/id'), 'le brasero posé n’est pas un marchand de la scène').toEqual([]);
    choisir('valeur/flow/etapes/0/effet/type', 'Transition de scène');
    const offertes = valeursDeLInspecteur(e, 'valeur/flow/etapes/0/effet/scene/id');
    e = editer(offertes[0].jeu);
    expect(valeursDeLInspecteur(e, 'valeur/flow/etapes/0/effet/scene/id')[0].presse, 'la scène choisie est écrite').toBe(true);

    const enregistree = editer(boutonDe(e, 'enregistrer').jeu);
    const projet = JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] };
    expect(offertes.map(valeurDe), 'les scènes du projet, exactement').toEqual(projet.scenes.map((sc) => sc.id));
    const scene = projet.scenes.find((sc) => sc.triggers.some((t) => JSON.stringify(t.flow).includes('"transition"')))!;
    expect(scene.triggers[0].flow).toEqual({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'transition', scene: { id: valeurDe(offertes[0]) } } }] });
  });

  it('la musique, les ancres de bataille, les groupes du lieu et l’apparence d’une ouverture s’écrivent par leurs écrivains dédiés, le message de départ sur plusieurs lignes au formulaire tiré du schéma de la scène, vidé, retiré avec sa provenance ; enregistrés, rouverts du dépôt, ils sont relus et la validation ne dit aucune erreur', { timeout: 120_000 }, () => {
    const { editer } = auPoste();
    let e = editer({ ouvrir: servi.id, projet: servi });
    const jouer = (edition: unknown) => (e = editer({ edition }));
    const presser = (id: string) => (e = editer(boutonDe(e, id).jeu));
    const inspecteur = () => e.vue.zones['editeur.inspecteur'];
    const liste = (id: string) => valeursDeLInspecteur(e, id);
    const choisir = (id: string, rang = 0) => (e = editer(liste(id).filter((b) => !b.presse)[rang].jeu));
    const formulaireDuMessage = () => inspecteur().find((el): el is Formulaire => el.type === 'formulaire' && el.id === 'valeur/startMessage/texte');
    const message = () => formulaireDuMessage()?.champs[2];
    const ecrireLeMessage = (...valeur: unknown[]) => {
      const [porteur, chemin] = formulaireDuMessage()!.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      e = editer({ type: 'valeur', args: [porteur, chemin, ...valeur] });
    };
    const validation = () => (e.vue.zones['editeur.validation'][0] as Ligne).texte;
    const sansErreur = /^Validation : (aucun défaut|0 erreur\(s\))/;
    presser('scenes/ajouter');

    const piste = liste('scene/musique/ambient').find((b) => !['scene/musique/ambient/auto', 'scene/musique/ambient/silence'].includes(b.id))!;
    presser(piste.id);
    presser('scene/musique/combat/silence');
    expect([boutonDe(e, piste.id).presse, boutonDe(e, 'scene/musique/combat/silence').presse], 'ambiance choisie, combat au silence').toEqual([true, true]);
    presser('scene/musique/ambient/auto');
    presser('scene/musique/combat/auto');
    expect([boutonDe(e, 'scene/musique/ambient/auto').presse, boutonDe(e, 'scene/musique/combat/auto').presse], 'retirées, les deux suivent le contexte').toEqual([true, true]);

    expect(message(), 'sans message de départ, il s’ajoute').toBeUndefined();
    presser('valeur/startMessage/ajouter');
    expect(message(), 'le message de départ, une prose, se saisit sur plusieurs lignes ; laissé vide, il part absent').toMatchObject({ type: 'saisieMultiligne', valeur: '', optionnel: true });
    const texte = 'Le relais est désert.\n\nUne lanterne bat au vent.';
    ecrireLeMessage('Brouillon');
    presser('valeur/startMessage/adapteDe/ajouter');
    ecrireLeMessage();
    expect([message(), boutonDe(e, 'valeur/startMessage/ajouter').libelle], 'vidé, il se retire avec sa provenance').toEqual([undefined, expect.stringMatching(/^Ajouter/)]);
    presser('valeur/startMessage/ajouter');
    ecrireLeMessage(texte);
    expect(message()).toMatchObject({ valeur: texte });

    expect(inspecteur().find((el) => el.id === 'scene/stations')).toMatchObject({ texte: 'Aucune ancre de bataille : les Scènes de Round s’étalent d’office.' });
    choisir('scene/stations/ajouter');
    choisir('scene/stations/ajouter', 1);
    expect(boutonDe(e, 'scene/stations/0/pointee').refus, 'sans case pointée').toBe('Appuyez d’abord sur une case de la carte');
    jouer({ geste: 'appui', point: point(1, 2) });
    jouer({ geste: 'relache', point: point(1, 2) });
    presser('scene/stations/1/pointee');
    expect(inspecteur().find((el) => el.id === 'scene/stations/1/position')).toMatchObject({ texte: 'Ancre 2 : case (1, 2), couche 0' });
    presser('scene/stations/0/retirer');
    const ancre = liste('scene/stations/0').find((b) => b.presse)!;

    choisir('scene/groupes/ajouter');
    const groupe = (inspecteur().find((el) => el.id === 'scene/groupes/retirer') as Choix).valeurs[0].libelle;

    presser('outil/architecture');
    jouer({ geste: 'appui', point: point(2, 2) });
    jouer({ geste: 'relache', point: point(2, 2) });
    presser('batir/corps');
    presser('architecture/facade');
    jouer({ geste: 'appui', point: { case: { x: 2, y: 2 }, f: { x: 2, y: 1.55 } } });
    presser('baie/ajouter');
    const baie = inspecteur().find((el) => el.id.startsWith('baie/') && el.id.endsWith('/apparence'))!.id;
    expect(boutonDe(e, `${baie}/defaut`).presse, 'sans apparence, le défaut du rendu').toBe(true);
    choisir(baie);
    const apparence = liste(baie).find((b) => b.presse)!;
    expect(apparence.id).not.toBe(`${baie}/defaut`);
    expect(validation()).toMatch(sansErreur);

    const enregistree = editer(boutonDe(e, 'enregistrer').jeu);
    const { editer: rouvrir } = auPoste();
    const rouverte = rouvrir({ ouvrir: servi.id, projet: reluDuDepot(enregistree.depot!.texte) });
    const neuve = (JSON.parse(enregistree.depot!.texte) as { scenes: Scene[] }).scenes.find((sc) => sc.architecture?.length && sc.startMessage)!;
    expect(neuve.music, 'retirée, la musique quitte la scène').toBeUndefined();
    expect(neuve.startMessage).toEqual({ texte });
    expect(neuve.stations).toEqual([{ sceneId: ancre.id.split('/').pop(), pos: { x: 1, y: 2 } }]);
    expect(neuve.groupes).toEqual([groupe]);
    expect(neuve.architecture![0].facades[0].features![0].appearance).toBe(apparence.id.split('/').pop());
    e = rouvrir(boutonDe(rouverte, `scenes/${neuve.id}`).jeu);
    expect(message(), 'rouverte du dépôt, le message sur ses lignes').toMatchObject({ type: 'saisieMultiligne', valeur: texte });
    expect(validation(), 'rouverte du dépôt, la validation ne dit aucune erreur').toMatch(sansErreur);
  });
});

describe('le retrait d’un champ que son objet exige, au poste (#3606)', () => {
  const servi = paquetDeTest;
  const FLUX = { kind: 'si', condition: { kind: 'flag', expr: 'porte_ouverte' }, alors: { kind: 'effet', effet: { type: 'setFlag', flag: 'entre' } }, sinon: { kind: 'effet', effet: { type: 'setFlag', flag: 'refoule' } } };
  const scene = {
    ...emptyScene('retrait', 6, 6),
    dialogues: [{ id: 'dlg-flux', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Une porte close.', choix: [{ id: 'choix1', label: 'Entrer', flow: FLUX }] }] }],
    entities: [{ id: 'ombre', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: 'l-ombre-du-fleuve' }, statblock: statblockDeLaCreature(findCreatureById('l-ombre-du-fleuve')!, 'ombre', sourceDeLaGraine) }],
    effectZones: [{ id: 'z-porte', label: 'Pont-levis', area: { kind: 'rect', x: 3, y: 1, w: 1, h: 1 }, crossTest: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', when: { kind: 'flag', expr: 'pont_baisse' } } }],
  };
  const projet = { ...servi, scenes: [scene, ...servi.scenes] };

  it('vidés, le drapeau d’un flux `si` et le nom d’un profil copié sont requis, leur saisie requise et le geste refusé, dit ; celui de la porte d’un Test de traversée la retire', () => {
    const { editer } = auPoste();
    let e = editer({ ouvrir: servi.id, projet: projet });
    const jouer = (edition: unknown) => (e = editer({ edition }));
    const presser = (id: string) => (e = editer(boutonDe(e, id).jeu));
    const cliquer = (x: number, y: number) => { jouer({ geste: 'appui', point: { case: { x, y }, f: { x, y } } }); jouer({ geste: 'relache', point: { case: { x, y }, f: { x, y } } }); };
    const formulaire = (id: string) => e.vue.zones['editeur.inspecteur'].find((el): el is Formulaire => el.type === 'formulaire' && el.id === id)!;
    const vider = (id: string) => {
      const [porteur, chemin] = formulaire(id).champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
      return editer({ type: 'valeur', args: [porteur, chemin] });
    };
    const ecrite = () => (JSON.parse(editer(boutonDe(e, 'enregistrer').jeu).depot!.texte) as { scenes: Scene[] }).scenes[0];

    presser('logique/dialogue/dlg-flux');
    const expr = 'valeur/nodes/0/choix/0/flow/condition/expr';
    expect(formulaire(expr).champs[2], 'le drapeau, requis, ne se laisse pas vide').toMatchObject({ type: 'saisieTexte', optionnel: false });
    expect(refusDe(() => vider(expr))).toEqual({ categorie: 'regle', message: 'le champ « nodes/0/choix/0/flow/condition/expr » est requis' });

    cliquer(1, 1);
    const nom = 'valeur/statblock/label';
    expect(formulaire(nom).champs[2], 'le nom du profil, requis, ne se laisse pas vide').toMatchObject({ type: 'saisieTexte', optionnel: false });
    expect(refusDe(() => vider(nom))).toEqual({ categorie: 'regle', message: 'le champ « statblock/label » est requis' });

    cliquer(3, 1);
    const porte = 'valeur/crossTest/when/expr';
    expect(formulaire(porte).champs[2], 'le drapeau de la porte se laisse vide').toMatchObject({ type: 'saisieTexte', optionnel: true });
    e = vider(porte);
    const lue = ecrite();
    expect([lue.dialogues?.find((d) => d.id === 'dlg-flux')?.nodes[0].choix[0].flow, lue.entities.find((x) => x.id === 'ombre')?.statblock?.label, lue.effectZones?.find((z) => z.id === 'z-porte')?.crossTest], 'le flux et le profil entiers, la porte retirée')
      .toEqual([FLUX, findCreatureById('l-ombre-du-fleuve')!.label, { skill: { id: 'athletisme' }, difficulty: 'intermediaire' }]);
  });
});

describe('l’éditeur de carte au poste, le narratif (#3606 M6)', () => {
  type Servi = { id: string; scenes: { triggers?: unknown[] }[]; narratif: { affaires: unknown[]; indices: unknown[] } };
  const servi: Servi = paquetDeTest;
  /** Le projet servi, son narratif enrichi d'une affaire et d'un indice à deux stades, que révèle un déclencheur de sa
   *  première scène. */
  const SERVI: Servi = {
    ...servi,
    scenes: servi.scenes.map((sc, i) => (i ? sc : {
      ...sc,
      triggers: [...(sc.triggers ?? []), { id: 't-pont', rect: { x: 0, y: 0, w: 1, h: 1 }, once: true, flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'revealClue', indiceId: 'ind-pont', stade: 'lu' } }] } }],
    })),
    narratif: {
      ...servi.narratif,
      affaires: [...servi.narratif.affaires, { id: 'aff-pont', titre: 'L’affaire du pont' }],
      indices: [...servi.narratif.indices, { id: 'ind-pont', affaireId: 'aff-pont', kind: 'indice', titre: 'La lettre', stades: [{ id: 'lu', prose: 'a' }, { id: 'vu', prose: 'b' }] }],
    },
  };
  /** Une table ouverte sur ce projet, le narratif ouvert. */
  function surLeNarratif() {
    const { editer } = auPoste();
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: SERVI.id, projet: SERVI });
    return { editer, presser, ouverte, narratif: presser(boutonDe(ouverte, 'document/narratif')) };
  }
  const inspecte = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id);
  const liste = (e: Edition, sorte: string) => ((e.vue.zones['editeur.logique'].find((el) => el.id === `logique/${sorte}/liste`) as Choix | undefined)?.valeurs ?? []).map((b) => b.libelle);
  /** Le déclencheur `t-pont` du projet que rend l'enregistrement de l'édition `e`. */
  function revele(presser: (b: Bouton) => Edition, e: Edition): unknown {
    const depot = presser(boutonDe(e, 'enregistrer')).depot!;
    const projet = JSON.parse(depot.texte) as { scenes: { triggers: { id: string; flow: { etapes: { effet: unknown }[] } }[] }[] };
    return projet.scenes[0].triggers.find((tr) => tr.id === 't-pont')!.flow.etapes[0].effet;
  }

  it('le menu Fichier ouvre le narratif, sans cran : ses registres à la zone Logique, comptés, les zones de la scène vides, son inspecteur à son ouverture ; il rend la scène', () => {
    const { presser, ouverte, narratif } = surLeNarratif();
    const z = narratif.vue.zones;
    expect([boutonDe(narratif, 'document/narratif').presse, boutonDe(narratif, 'annuler').refus !== null]).toEqual([true, true]);
    expect([z['editeur.scenes'], z['editeur.outils'], z['editeur.options'], z['editeur.couches'], z['editeur.carte']]).toEqual([[], [], [], [], []]);
    expect(z['editeur.logique'].filter((el) => el.type === 'ligne').map((el) => el.id)).toEqual(['logique/affaires', 'logique/indices', 'logique/presetsPnj', 'logique/documents', 'logique/etats', 'logique/ambitions', 'logique/origines', 'logique/clotures', 'logique/objets', 'logique/ecart']);
    expect(z['editeur.logique'].filter((el): el is Ligne => el.type === 'ligne' && el.texte.startsWith('ecran.')), 'chaque registre a son texte').toEqual([]);
    expect([...new Set(z['editeur.inspecteur'].map((el) => el.id.split('/').slice(0, 2).join('/')))]).toEqual(['valeur/ouverture', 'valeur/recits']);
    const scene = presser(boutonDe(narratif, 'document/scene'));
    expect([boutonDe(scene, 'document/scene').presse, scene.vue.zones['editeur.titre']]).toEqual([true, ouverte.vue.zones['editeur.titre']]);
  });

  it('« Ajouter » crée une entrée de chaque registre créable, sélectionnée, son inspecteur à son nom et à son formulaire ; un champ s’y écrit', () => {
    const { editer, presser, narratif } = surLeNarratif();
    let e = narratif;
    for (const sorte of ['affaires', 'indices', 'presetsPnj', 'documents', 'etats', 'objets']) {
      const avant = liste(e, sorte);
      e = presser(boutonDe(e, `logique/${sorte}/ajouter`));
      const neuve = liste(e, sorte).filter((id) => !avant.includes(id));
      expect([neuve.length, boutonDe(e, `logique/${sorte}/${neuve[0]}`).presse, inspecte(e, 'nommer')], sorte).toEqual([1, true, expect.objectContaining({ champs: [expect.objectContaining({ valeur: neuve[0] })] })]);
    }
    const affaire = presser(boutonDe(e, 'logique/affaires/aff-pont'));
    const ecrite = editer({ type: 'valeur', args: [{ sorte: 'affaires', id: 'aff-pont' }, ['titre'], 'La route d’Altdorf'] });
    expect([inspecte(affaire, 'valeur/titre'), inspecte(ecrite, 'valeur/titre')]).toMatchObject([{ type: 'formulaire' }, { type: 'formulaire', champs: [{}, {}, { valeur: 'La route d’Altdorf' }] }]);
  });

  it('un indice que désigne une scène se renomme, la scène suit, une annulation défait les deux ; un identifiant pris se refuse, dit ; le supprimer se refuse, dit', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const indice = presser(boutonDe(narratif, 'logique/indices/ind-pont'));
    expect(refusDe(() => editer({ type: 'nommer', args: ['aff-pont'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « aff-pont » déjà porté par l\'affaire « L’affaire du pont »' });
    const refus = boutonDe(indice, 'indices/supprimer').refus;
    expect(refus).toMatch(/^Encore désigné par : scène/);
    expect(refusDe(() => editer(boutonDe(indice, 'indices/supprimer').jeu))).toMatchObject({ categorie: 'regle', message: refus });
    const renomme = editer({ type: 'nommer', args: ['ind-missive'] });
    expect([boutonDe(renomme, 'logique/indices/ind-missive').presse, revele(presser, renomme)]).toEqual([true, { type: 'revealClue', indiceId: 'ind-missive', stade: 'lu' }]);
    editer({ edition: { geste: 'enregistrement', reussi: false } });
    const annule = editer({ edition: { geste: 'annuler' } });
    expect([liste(annule, 'indices').includes('ind-pont'), boutonDe(annule, 'enregistrer').refus], 'le projet, scène comprise, est celui du dépôt').toEqual([true, 'Rien à enregistrer']);
  });

  it('un stade s’ajoute, se renomme, se retire ; un stade désigné, comme le dernier, ne se retire pas, dit', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const indice = presser(boutonDe(narratif, 'logique/indices/ind-pont'));
    const ajoute = presser(boutonDe(indice, 'valeur/stades/ajouter'));
    expect(inspecte(ajoute, 'identifier/stade/stade-3')).toMatchObject({ type: 'formulaire' });
    const renomme = editer({ type: 'identifier', args: ['stade-3', 'releve'] });
    expect(refusDe(() => editer({ type: 'identifier', args: ['releve', 'vu'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « vu » déjà porté par le stade 2' });
    expect(boutonDe(renomme, 'stade/lu/supprimer').refus).toMatch(/^Encore désigné par : scène/);
    const retire = presser(boutonDe(renomme, 'stade/releve/supprimer'));
    expect(retire.vue.zones['editeur.inspecteur'].some((el) => el.id === 'identifier/stade/releve')).toBe(false);
    const seul = presser(boutonDe(presser(boutonDe(retire, 'logique/indices/ajouter')), 'logique/indices/ajouter'));
    const id = liste(seul, 'indices').slice(-1)[0];
    expect(boutonDe(presser(boutonDe(seul, `logique/indices/${id}`)), 'stade/stade-1/supprimer').refus).toBe('Un indice garde au moins un stade.');
  });

  it('un écart s’ajoute par la liste des entrées libres de la zone Logique ; son entrée se change au choix parmi la sienne et les libres', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const offre = narratif.vue.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter') as Choix;
    expect([offre.type, offre.valeurs.every((b) => b.id.startsWith('logique/ecart/ajouter/'))]).toEqual(['liste', true]);
    const [premiere, seconde] = offre.valeurs.map((b) => b.id.slice('logique/ecart/ajouter/'.length));
    const ecarte = presser(offre.valeurs[0]);
    const reste = (ecarte.vue.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter') as Choix).valeurs.map((b) => b.id);
    expect([liste(ecarte, 'ecart'), boutonDe(ecarte, `logique/ecart/${premiere}`).presse, reste.includes(offre.valeurs[0].id)]).toEqual([[premiere], true, false]);
    expect(inspecte(ecarte, 'valeur/motif')).toMatchObject({ type: 'formulaire' });
    const nom = (inspecte(ecarte, 'nommer') as Formulaire).champs[0];
    expect(nom.type === 'saisieChoix' && [nom.valeurs.find((v) => v.presse)?.valeur, nom.valeurs.length, nom.valeurs.some((v) => v.valeur === seconde)]).toEqual([premiere, reste.length + 1, true]);
    const deplace = editer({ type: 'nommer', args: [seconde] });
    expect([liste(deplace, 'ecart'), boutonDe(deplace, `logique/ecart/${seconde}`).presse]).toEqual([[seconde], true]);
  });

  it('une faute du narratif se lit à la zone de validation avant l’enregistrement : « Y aller », depuis la scène, rouvre le narratif sur son porteur ; corrigée, elle s’efface', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const offre = narratif.vue.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter') as Choix;
    const entree = offre.valeurs[0].id.slice('logique/ecart/ajouter/'.length);
    const ecarte = presser(offre.valeurs[0]);
    const releves = (e: Edition) => e.vue.zones['editeur.validation'].filter((el): el is Ligne => el.type === 'ligne' && /^validation\/\d+$/.test(el.id) && el.texte.includes(entree));
    const [faute] = releves(ecarte);
    expect(faute?.texte).toMatch(/motif vide/);
    const scene = presser(boutonDe(ecarte, 'document/scene'));
    const vu = presser(boutonDe(scene, `${faute.id}/aller`));
    expect([boutonDe(vu, 'document/narratif').presse, boutonDe(vu, `logique/ecart/${entree}`).presse]).toEqual([true, true]);
    const corrige = editer({ type: 'valeur', args: [{ sorte: 'ecart', id: entree }, ['motif'], 'Hors du chapitre'] });
    expect(releves(corrige)).toEqual([]);
  });

  it('un état change de forme par les boutons de son inspecteur, la courante pressée ; avec une identité, l’autre forme se refuse, dite', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const etat = presser(boutonDe(narratif, 'logique/etats/ajouter'));
    expect([boutonDe(etat, 'etat/forme/membre').presse, boutonDe(etat, 'etat/forme/enum').refus]).toEqual([true, null]);
    const enumere = presser(boutonDe(etat, 'etat/forme/enum'));
    expect([boutonDe(enumere, 'etat/forme/enum').presse, inspecte(enumere, 'identifier/valeur/valeur-1')?.type]).toEqual([true, 'formulaire']);
    const heros = presser(boutonDe(enumere, 'etat/forme/membre'));
    const ajout = inspecte(heros, 'valeur/forme/identite/ajouter') as Choix;
    const identite = presser(ajout.valeurs[0]);
    const refus = boutonDe(identite, 'etat/forme/enum').refus;
    expect(refus).toBe('Retirez d’abord l’identité de l’état : une autre forme n’en porte pas.');
    expect(refusDe(() => editer(boutonDe(identite, 'etat/forme/enum').jeu))).toMatchObject({ categorie: 'regle', message: refus });
  });

  it('l’identité d’un état héros : ses repères s’ajoutent, s’identifient et se retirent par leurs gestes, le dernier refusé, dit', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const etat = presser(boutonDe(narratif, 'logique/etats/ajouter'));
    const identite = presser((inspecte(etat, 'valeur/forme/identite/ajouter') as Choix).valeurs[0]);
    expect(boutonDe(identite, 'repere/repere-1/supprimer').refus).toBe('Une identité garde au moins un repère.');
    const ajoute = presser(boutonDe(identite, 'valeur/forme/identite/reperes/ajouter'));
    expect(inspecte(ajoute, 'identifier/repere/repere-2')).toMatchObject({ type: 'formulaire' });
    const renomme = editer({ type: 'identifier', args: ['repere-2', 'titre'] });
    expect(refusDe(() => editer({ type: 'identifier', args: ['titre', 'repere-1'] }))).toMatchObject({ categorie: 'regle', message: 'Identifiant « repere-1 » déjà porté par le repère 1' });
    const retire = presser(boutonDe(renomme, 'repere/titre/supprimer'));
    expect([inspecte(renomme, 'identifier/repere/titre')?.type, inspecte(retire, 'identifier/repere/titre')]).toEqual(['formulaire', undefined]);
  });

  it('l’identité d’un état héros : une ligne s’ajoute par son espèce et son sexe, se retire par son bouton, l’identité aussi, et l’état change alors de forme ; ni les repères ni le repère d’une valeur ne s’écrivent au formulaire', () => {
    const { presser, narratif } = surLeNarratif();
    const etat = presser(boutonDe(narratif, 'logique/etats/ajouter'));
    const identite = presser((inspecte(etat, 'valeur/forme/identite/ajouter') as Choix).valeurs[0]);
    const deux = presser((inspecte(presser((inspecte(identite, 'valeur/forme/identite/lignes/ajouter') as Choix).valeurs[0]), 'valeur/forme/identite/lignes/ajouter') as Choix).valeurs[0]);
    const ids = deux.vue.zones['editeur.inspecteur'].map((el) => el.id);
    expect(ids.filter((id) => /^valeur\/forme\/identite\/(reperes|lignes)\/\d+\/retirer$|^valeur\/forme\/identite\/retirer$|valeurs\/\d+\/repere/.test(id)), 'les retraits déclarés, seuls')
      .toEqual(['valeur/forme/identite/lignes/0/retirer', 'valeur/forme/identite/lignes/1/retirer', 'valeur/forme/identite/retirer']);
    const une = presser(boutonDe(deux, 'valeur/forme/identite/lignes/0/retirer'));
    expect(une.vue.zones['editeur.inspecteur'].filter((el) => /^valeur\/forme\/identite\/lignes\/\d+\/retirer$/.test(el.id)).map((el) => el.id)).toEqual(['valeur/forme/identite/lignes/0/retirer']);
    const sans = presser(boutonDe(une, 'valeur/forme/identite/retirer'));
    expect([boutonDe(sans, 'etat/forme/enum').refus, inspecte(sans, 'valeur/forme/identite/ajouter')?.type]).toEqual([null, 'choix']);
    expect(boutonDe(presser(boutonDe(sans, 'etat/forme/enum')), 'etat/forme/enum').presse).toBe(true);
  });

  it('un choix parmi des entrées se rend en liste quel que soit son compte : la scène d’un lieu ; un choix parmi un ensemble fermé garde ses boutons : la catégorie d’un objet (#4171)', () => {
    const { presser, ouverte, narratif } = surLeNarratif();
    const objet = inspecte(presser(boutonDe(narratif, 'logique/objets/ajouter')), 'valeur/categorie') as Choix;
    expect([objet.type, objet.valeurs.length], 'la catégorie d’un objet, une énumération fermée').toEqual(['choix', 5]);
    const carte = presser(boutonDe(narratif, 'document/carte'));
    const [lieu] = (carte.vue.zones['editeur.logique'].find((el) => el.id === 'logique/lieu/liste') as Choix).valeurs;
    const scene = inspecte(presser(boutonDe(carte, lieu.id)), 'valeur/scene/id') as Choix;
    const scenes = (ouverte.vue.zones['editeur.scenes'].find((el) => el.id === 'scenes') as Choix).valeurs;
    expect([scene.type, scene.valeurs.map((b) => b.libelle)], 'la scène d’un lieu, parmi les scènes du projet').toEqual(['liste', scenes.map((b) => b.libelle)]);
  });

  it('un objet s’ajoute, s’écrit, se renomme ; choisi au don d’un déclencheur, il suit son renommage ; le retirer se refuse, le lieu dit ; sans référence, il se retire, une annulation le rend (#4171)', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const choisir = (e: Edition, id: string, voulue: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulue((b.jeu as { args: unknown[] }).args[2]))!);
    const nommer = (nom: string) => editer({ type: 'nommer', args: [nom] });
    const compte = (e: Edition) => (e.vue.zones['editeur.logique'].find((el) => el.id === 'logique/objets') as Ligne).texte;
    const avant = liste(narratif, 'objets');
    let e = presser(boutonDe(narratif, 'logique/objets/ajouter'));
    const [objet] = liste(e, 'objets').filter((id) => !avant.includes(id));
    expect([compte(e), boutonDe(e, `logique/objets/${objet}`).presse, inspecte(e, 'valeur/categorie')?.type]).toEqual([`Objets (${avant.length + 1})`, true, 'choix']);
    choisir(editer({ type: 'valeur', args: [{ sorte: 'objets', id: objet }, ['label'], 'Lanterne'] }), 'valeur/categorie', (v) => v === 'ammunition');
    e = nommer('lumignon');
    expect([(inspecte(e, 'valeur/label') as Formulaire).champs[2], valeursDeLInspecteur(e, 'valeur/categorie').find((b) => b.presse)?.libelle, liste(e, 'objets').includes('lumignon')]).toEqual([expect.objectContaining({ valeur: 'Lanterne' }), 'Munitions', true]);
    e = presser(boutonDe(presser(boutonDe(e, 'document/scene')), 'logique/declencheur/t-pont'));
    e = choisir(choisir(e, 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'effet'), 'valeur/flow/effet/type', (v) => (v as { type: string }).type === 'giveTrapping');
    e = choisir(presser(boutonDe(e, 'valeur/flow/effet/objet/ajouter')), 'valeur/flow/effet/objet/id', (v) => v === 'lumignon');
    const choisi = (e: Edition) => { const b = valeursDeLInspecteur(e, 'valeur/flow/effet/objet/id').find((v) => v.presse); return [b?.libelle, (b?.jeu as { args: unknown[] } | undefined)?.args[2]]; };
    expect(choisi(e), 'l’objet de campagne, offert au choix sous son libellé, choisi').toEqual(['Lanterne', 'lumignon']);
    presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/lumignon'));
    e = nommer('falot');
    const refus = boutonDe(e, 'objets/supprimer').refus;
    expect(refus).toContain(`scène « ${(presser(boutonDe(e, 'document/scene')).vue.zones['editeur.titre'][0]).texte} »`);
    expect(refusDe(() => editer(boutonDe(presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/falot')), 'objets/supprimer').jeu))).toMatchObject({ categorie: 'regle', message: refus });
    e = presser(boutonDe(presser(boutonDe(e, 'document/scene')), 'logique/declencheur/t-pont'));
    expect(choisi(e), 'le don suit le renommage').toEqual(['Lanterne', 'falot']);
    e = choisir(e, 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'sequence');
    e = presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/falot'));
    expect(boutonDe(e, 'objets/supprimer').refus, 'sans référence').toBeNull();
    e = presser(boutonDe(e, 'objets/supprimer'));
    expect([compte(e), liste(e, 'objets')]).toEqual([`Objets (${avant.length})`, avant]);
    e = presser(boutonDe(e, 'annuler'));
    expect([compte(e), liste(e, 'objets').includes('falot')], 'une annulation rend l’objet').toEqual([`Objets (${avant.length + 1})`, true]);
    /** Le narratif tel que l'auteur le voit sans sélection, comme la recette le lit : les comptes de la zone Logique et le titre de l'ouverture. */
    const vu = (x: Edition) => JSON.stringify([x.vue.zones['editeur.logique'].filter((el): el is Ligne => el.type === 'ligne').map((el) => el.texte), (inspecte(x, 'valeur/ouverture/titre') as Formulaire | undefined)?.champs.map((c) => (c as { valeur?: unknown }).valeur) ?? null]);
    for (let n = 0; vu(e) !== vu(narratif); n++) {
      expect([n < 20, boutonDe(e, 'document/narratif').presse], 'chaque annulation garde le narratif ouvert').toEqual([true, true]);
      e = presser(boutonDe(e, 'annuler'));
    }
    expect(boutonDe(e, 'enregistrer').refus, 'annulé jusqu’à l’ajout, le projet, scène comprise, est celui du dépôt').toBe('Rien à enregistrer');
  });

  it('l’objectif qu’efface l’Effet d’un déclencheur, une désignation hors de toute liste-clé, se saisit et s’écrit ; les mains d’un objet se choisissent parmi 1 et 2, écrites en nombre (#4234)', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const choisir = (e: Edition, id: string, voulue: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulue((b.jeu as { args: unknown[] }).args[2]))!);
    let e = presser(boutonDe(presser(boutonDe(narratif, 'document/scene')), 'logique/declencheur/t-pont'));
    e = choisir(choisir(e, 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'effet'), 'valeur/flow/effet/type', (v) => (v as { type: string }).type === 'clearObjective');
    const objectif = inspecte(e, 'valeur/flow/effet/id') as Formulaire;
    const [porteur, chemin] = objectif.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined));
    e = editer({ type: 'valeur', args: [porteur, chemin, 'obj-pont'] });
    const depot = JSON.parse(presser(boutonDe(e, 'enregistrer')).depot!.texte) as { scenes: { triggers: { id: string; flow: { effet?: unknown } }[] }[] };
    expect([objectif.type, depot.scenes[0].triggers.find((tr) => tr.id === 't-pont')!.flow.effet]).toEqual(['formulaire', { type: 'clearObjective', id: 'obj-pont' }]);
    const objet = presser(boutonDe(presser(boutonDe(e, 'document/narratif')), 'logique/objets/ajouter'));
    const valeurs = (x: Edition) => (inspecte(x, 'valeur/hands') as Choix).valeurs.map((b) => [(b.jeu as { args: unknown[] }).args[2], b.presse]);
    expect([inspecte(objet, 'valeur/hands')?.type, valeurs(objet)]).toEqual(['choix', [[1, false], [2, false]]]);
    expect(valeurs(choisir(objet, 'valeur/hands', (v) => v === 2)), 'le nombre écrit, jamais la chaîne').toEqual([[1, false], [2, true]]);
  });

  it('le son d’un Effet se choisit au registre des sons ; la rencontre d’une activité d’une bataille rangée se choisit parmi celles de la scène (#4234)', () => {
    const { editer, presser, narratif } = surLeNarratif();
    const choisir = (e: Edition, id: string, voulue: (v: unknown) => boolean) => presser(valeursDeLInspecteur(e, id).find((b) => voulue((b.jeu as { args: unknown[] }).args[2]))!);
    const scene = presser(boutonDe(narratif, 'document/scene'));
    const ajoutee = presser(boutonDe(scene, 'logique/rencontre/ajouter'));
    const rencontre = (ajoutee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre/liste') as Choix).valeurs.find((b) => b.presse)!.libelle;
    const effet = (type: string) => choisir(choisir(presser(boutonDe(ajoutee, 'logique/declencheur/t-pont')), 'valeur/flow/kind', (v) => (v as { kind: string }).kind === 'effet'), 'valeur/flow/effet/type', (v) => (v as { type: string }).type === type);
    const son = inspecte(effet('playSfx'), 'valeur/flow/effet/id') as Choix;
    expect([son.type, son.valeurs.map((b) => [(b.jeu as { args: unknown[] }).args[2], b.libelle])]).toEqual(['liste', Object.entries(VOCABULAIRES.sons)]);
    const RENCONTRES = 'valeur/flow/effet/battle/sceneEncounters';
    const ouvert = presser(boutonDe(effet('startMassBattle'), `${RENCONTRES}/ajouter`));
    const charge = valeursDeLInspecteur(ouvert, `${RENCONTRES}/charge/ajouter`);
    const rencontres = (ajoutee.vue.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre/liste') as Choix).valeurs.map((b) => b.libelle);
    expect(charge.map((b) => [b.libelle, (b.jeu as { args: unknown[] }).args[2]]), 'chaque rencontre de la scène, l’ajoutée comprise').toEqual(rencontres.map((id) => [id, { id }]));
    const [porteur, chemin] = (charge[0].jeu as { args: unknown[] }).args;
    expect(refusDe(() => editer({ type: 'valeur', args: [porteur, chemin, { id: 'enc-absente' }] })).categorie, 'une rencontre absente de la scène est refusée').toBe('validation');
    const depot = JSON.parse(presser(boutonDe(presser(charge.find((b) => b.libelle === rencontre)!), 'enregistrer')).depot!.texte) as { scenes: { triggers: { id: string; flow: { effet?: { battle?: unknown } } }[] }[] };
    expect(depot.scenes[0].triggers.find((tr) => tr.id === 't-pont')!.flow.effet!.battle).toEqual(expect.objectContaining({ sceneEncounters: { charge: { id: rencontre } } }));
  });

  it('la Carrière d’une Condition de clôture se choisit au catalogue des carrières (#4234)', () => {
    const { presser, narratif } = surLeNarratif();
    const ouverte = presser(boutonDe(narratif, 'logique/clotures/ajouter'));
    const variante = ouverte.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'choix' || el.type === 'liste' ? el.valeurs : el.type === 'bouton' ? [el] : []))
      .find((b) => b.id.startsWith('valeur/when') && (b.jeu as { args?: { kind?: string }[] }).args?.[2]?.kind === 'career')!;
    const carrieres = valeursDeLInspecteur(presser(variante), 'valeur/when/id').map((b) => (b.jeu as { args: unknown[] }).args[2]);
    expect(carrieres).toEqual(choixDeLaFeuilleDId({ type: 'career' }).map((e) => e.id));
  });

  it('le choix d’une spécialisation au profil d’un PNJ se choisit par variante nommée ; la liste des spécialisations parmi lesquelles choisir s’écrit élément par élément (#3606 L6)', () => {
    const { editer } = auPoste();
    const presser = (b: Bouton) => editer(b.jeu);
    const preset = { id: 'pnj-metier', base: { id: 'humain' }, profil: { skills: [{ id: 'metier', choix: true, value: 40 }] } };
    const projet = { ...SERVI, narratif: { ...SERVI.narratif, presetsPnj: [...((SERVI.narratif as { presetsPnj?: unknown[] }).presetsPnj ?? []), preset] } };
    const ouverte = editer({ ouvrir: SERVI.id, projet: projet });
    const pnj = presser(boutonDe(presser(boutonDe(ouverte, 'document/narratif')), 'logique/presetsPnj/pnj-metier'));
    const CHOIX = 'valeur/profil/skills/0/choix';
    const variantes = (inspecte(pnj, `${CHOIX}/forme`) as Choix).valeurs;
    expect(variantes.map((b) => [b.libelle, b.presse])).toEqual([['spécialisation au choix', true], ['spécialisation parmi', false], ['spécialisation d’un groupe', false], ['toutes les spécialisations', false]]);
    const parmi = presser(variantes[1]);
    const ajoutee = presser(boutonDe(parmi, `${CHOIX}/ajouter`));
    const ecrite = editer({ type: 'valeur', args: [{ sorte: 'presetsPnj', id: 'pnj-metier' }, ['profil', 'skills', 0, 'choix', 0], 'forgeron'] });
    expect([inspecte(ajoutee, `${CHOIX}/0`)?.type, (inspecte(ecrite, `${CHOIX}/0`) as Formulaire).champs[2]]).toEqual(['formulaire', expect.objectContaining({ valeur: 'forgeron' })]);
  });
});
