/** Les préfixes de clé de chaque fichier ; un préfixe n'a qu'un fichier. */
type PrefixesDuDomaine = {
  codex: 'codex';
  ecran: 'ecran';
  refus: 'refus';
  journal: 'journal';
  step: 'step';
  verbe: 'verbe';
  op: 'op';
  tour: 'tour';
  crea: 'crea';
  jets: 'flow' | 'difficulty' | 'roll' | 'jet' | 'fenetre' | 'distance' | 'etendu' | 'valeur' | 'reglage' | 'opt' | 'seuil' | 'choix' | 'offre' | 'chance' | 'ligne' | 'instructionDestinee' | 'sansObjet' | 'absent' | 'casc' | 'cascade' | 'integrite' | 'sk' | 'consigne';
  combat: 'prevision' | 'critique' | 'effet' | 'defense' | 'touche' | 'cf' | 'attaque' | 'turn' | 'souffle' | 'manv' | 'fx' | 'cs' | 'cible' | 'declaration' | 'hitloc' | 'fall' | 'formation' | 'vision' | 'if' | 'elan' | 'suff' | 'structCrit' | 'mbf' | 'sequence' | 'deroute' | 'ammo' | 'ws' | 'acost' | 'pastille' | 'piege' | 'pursuit' | 'eperonnage' | 'piece' | 'engin';
  magie: 'contreSort' | 'sort' | 'incantation' | 'focalisation' | 'rune' | 'spellFmt' | 'summon' | 'infraction' | 'fiasco';
  voyage: 'fleuve' | 'air' | 'trm' | 'tf' | 'wm' | 'recap' | 'prov' | 'exp' | 'chasse' | 'recolte' | 'mt' | 'ecrasement' | 'carte' | 'bete' | 'attelage';
  mer: 'sv' | 'vs' | 'crew' | 'shipCrit' | 'bord' | 'wreck' | 'port' | 'pont' | 'tp' | 'grappins' | 'plongee';
  fiche: 'determination' | 'char' | 'cond' | 'eff' | 'sheet' | 'specSrc' | 'traitArg' | 'ref' | 'slot' | 'present' | 'party' | 'possession' | 'pf' | 'ambition' | 'plan' | 'retraite' | 'statut' | 'social' | 'marque' | 'cor' | 'article' | 'picker' | 'destin' | 'familier';
  soins: 'dz' | 'tra' | 'heal' | 'rest' | 'rf' | 'upkeep' | 'medic' | 'plaie' | 'drunk';
  ville: 'nouvelle' | 'metier' | 'tavern' | 'lieu' | 'justice' | 'mandat' | 'recrutement' | 'compagnie' | 'gages' | 'logement' | 'trainDeVie' | 'ville' | 'rumeur' | 'contact' | 'adhesion' | 'relache' | 'favor' | 'interlude' | 'sact' | 'entreprise' | 'etablissement' | 'exploitation' | 'engendrer' | 'pretDeTalent' | 'renseignement' | 'cv' | 'rencontre' | 'seqPot' | 'seqPanel' | 'porteParole' | 'reserve' | 'intrigue' | 'ouv' | 'chap';
  objets: 'prix' | 'mf' | 'lm' | 'cargo' | 'mefiance' | 'money' | 'reparation' | 'essayage' | 'ajustement' | 'mecanisme' | 'usure' | 'ouvrage' | 'objet' | 'out' | 'gravure' | 'chantier' | 'bourse' | 'arme' | 'copieDeSort' | 'dechiffrement';
  exploration: 'exploration' | 'arete' | 'fouille' | 'extinction' | 'site' | 'carnet' | 'dlg' | 'decor' | 'verrou';
  systeme: 'menu' | 'gameMenu' | 'saveload' | 'coop' | 'hote' | 'raccourci' | 'houseRules' | 'store' | 'campaign' | 'dev' | 'elagage' | 'etats' | 'createur' | 'reprise' | 'cc' | 'ptile' | 'nombre' | 'liste' | 'usable';
  edition: 'gabarits' | 'bati' | 'narratifEdit' | 'compo' | 'projet' | 'malepierre' | 'pnj' | 'naissance';
};

/** Les textes d'un domaine : ses préfixes, et eux seuls. */
export type TextesDe<D extends keyof PrefixesDuDomaine> = Readonly<Record<`${PrefixesDuDomaine[D]}.${string}`, string>>;
