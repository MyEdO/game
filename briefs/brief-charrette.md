# Le butin en trop reste au camp

Ticket #7875. Audit : `$S/audit-charrette.md` AVANT le code : mesure sur dix semaines d'une bande de 15 (graines 1 à 5) la charge de chacun et ce que
le butin d'une bataille ajoute ; si nul ne déborde jamais sa charge, le dire avec les chiffres et s'arrêter là : rien à construire.

Si le débordement existe : la bande possède une charrette (Possession terrestre, véhicule du catalogue, à qui : son chef), porteur ordinaire de
`src/noyau/carriers.ts` ; ce qui dépasse à la fin d'une bataille s'y range par défaut, le reste à la main depuis le comptoir (« Vendre » montre
la charrette comme un porteur de plus). AUCUN inventaire de groupe (AGENTS.md, pièges connus) : tout objet est sur un héros ou sur une Possession.
Mesure d'abord si une Possession porte des objets (`items`) ou seulement du vrac (`CargoLot`) : réemploie ce qui existe (sacoches des bêtes de bât).
Toute bande y a droit, IA comprise. Une charrette au camp ne va pas au combat et ne ralentit pas la bande dans la cité.
