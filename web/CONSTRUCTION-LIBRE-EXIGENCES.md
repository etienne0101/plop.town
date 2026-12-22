# Plop Town, construction libre : exigences UX et spécification

Document de travail pour Codex. Il rassemble toutes les demandes du mainteneur (messages du 21 décembre 2026), ses choix sur le catalogue des 55 rendus et ses remarques. Il décrit le comportement attendu, pas une implémentation. Unités : 1 cube = 1 unité de terrain = 12,5 m.

Niveaux : **DOIT** est obligatoire. **DEVRAIT** est attendu sauf raison documentée. Chaque exigence a un identifiant pour les tests et la revue.

---

## 1. La vision

Plop Town vise des joueurs sur mobile et sur ordinateur qui veulent construire simplement. Le jeu leur donne une liberté créative maximale **sans** leur proposer mille options. Le mode par défaut est intelligent et libre : pas de grille imposée, mais un minimum de guidage. On peut partir dans tous les sens depuis l'existant, tracer des rues de biais, faire des bâtiments sans angle droit. Le jeu évite seulement les formes biscornues et respecte l'existant. Le résultat ressemble aux villages et centres européens, avec leurs rues tordues.

L'expérience doit être **facile, belle et fluide**. Le jeu doit paraître **magique** : il comprend ce que le joueur veut faire et le fait proprement. **Les gens dessinent mal, le jeu doit les aider.**

Ce que le mainteneur ne veut pas :

- un jeu trop sensible, où une légère courbure du trait rend une forme impossible ;
- des refus (« Too narrow », « No room here ») alors qu'une interprétation belle et valide existe juste à côté ;
- des résultats impossibles à terminer, des pièces qui ne se raccordent pas, et l'obligation de tout refaire ;
- des maisons qui se chevauchent, des rues construites sur des rues, des « paquets de rues » ;
- des angles minuscules et des toits qui ne s'accordent pas ;
- des aides en phrases, des étiquettes ou numéros incompréhensibles, des petits traits rouges sans explication ;
- construire par erreur en voulant déplacer la carte ;
- devoir double-cliquer pour finir.

## 2. Principes UX (s'appliquent à tout)

- **P1. Le geste exprime une intention, pas une géométrie.** Le jeu lit l'intention (droite, arc, angle, carré, cercle, rangée, extension, raccord, place) et construit la version propre de cette intention.
- **P2. Permissif par défaut.** Un tracé proche d'une construction valide devient cette construction. Le jeu ne refuse que s'il n'existe aucune interprétation valide raisonnable. Dans ce cas, il montre en rouge seulement la partie bloquante et propose en doré une alternative proche.
- **P3. Beau par défaut, brut sur demande.** Le premier résultat est la forme parfaite (droite, cercle, carré, angle droit). Le premier Cmd+Z donne la version brute du tracé, le second annule la construction.
- **P4. Tout s'accorde.** Les rues entre elles, les maisons entre elles, les maisons avec les rues. Les toits d'un même bâtiment sont continus.
- **P5. Moins d'un cube, c'est la même chose.** Un geste qui commence ou finit à moins d'un cube d'un élément existant s'y raccorde (même bâtiment, même rue). Au-delà, c'est un élément séparé. Ce seuil est le même partout.
- **P6. L'aperçu est le résultat.** Le fantôme translucide montre exactement ce qui sera construit au relâchement, y compris les raccords et extensions.
- **P7. Lâcher, c'est construit.** Pas de double-clic, pas de validation. Annuler reste à un geste.
- **P8. Un à trois mots.** Les messages font un à trois mots, jamais une phrase. Exemple de ce qu'il ne faut plus jamais afficher : « Clique une maison sur la rue décalée pour tenir, glisse pour border la rue ».
- **P9. Une seule grammaire de gestes pour tout le jeu.** Les mêmes gestes valent pour les maisons, commerces, grands bâtiments, monuments, temples, rues, places, jardins, cours, quais, remparts et champs.
- **P10. L'existant n'est pas sacré.** Pour réussir un raccord, le jeu peut redécouper ou modifier des bâtiments existants (remarque 17). Il ne dépense pas d'énergie à coller à l'ancienne grille.

Bonnes pratiques à appliquer :

- **Saisie tolérante (« fais ce que je veux dire »).** Aimants larges, comptés en pixels écran (au moins 24 à 32 px au doigt) et en mètres, avec hystérésis pour que l'aperçu ne clignote pas entre deux interprétations.
- **Contraintes qui guident sans bloquer.** Prévenir l'erreur dans l'aperçu plutôt qu'afficher un message après coup.
- **Manipulation directe et aperçu immédiat.** Ce que l'on voit sous le doigt est ce que l'on obtient.
- **Récupération facile.** Annuler, rétablir, repasser pour corriger.
- **Divulgation progressive.** Les options rares (cour ronde ou carrée, jardins collectifs ou individuels, coller les jardins) apparaissent après coup, sur l'objet, via une petite icône. Pas dans la barre d'outils.
- **Cohérence.** Un geste a toujours le même sens, quel que soit l'outil.

## 3. Le moteur d'intention (cœur de la demande)

Aujourd'hui, chaque cas est une suite d'heuristiques avec des seuils durs. Le moindre écart fait tomber dans une autre branche ou dans un refus. Il faut le remplacer par un résolveur unique.

- **I-1 (DOIT).** À chaque mouvement du pointeur, générer quelques **candidats** d'interprétation (par exemple : droite, arc, angle, rectangle, cercle, rangée le long d'une rue, extension d'un bâtiment, raccord de rue, place). Les noter sur trois critères : fidélité au tracé, beauté (formes régulières, angles francs ou arcs propres) et validité (terrain, chevauchements, coût). Afficher le meilleur candidat valide.
- **I-2 (DOIT).** Ne jamais refuser si un candidat valide existe dans la tolérance. Un refus doit rester l'exception mesurable.
- **I-3 (DOIT).** Les tolérances de forme sont généreuses. Un carré dessiné avec des côtés bombés jusqu'à environ 15 % de leur longueur, des coins arrondis, un départ et une arrivée qui se manquent d'un cube reste un carré. Un cercle irrégulier reste un cercle.
- **I-4 (DOIT).** En cas d'ambiguïté (carré ou rond, cour ou rangée), construire l'interprétation par défaut et proposer l'autre après coup (icône translucide au centre, voir B-12).
- **I-5 (DOIT).** Hystérésis : une fois une interprétation affichée, elle ne bascule que si le tracé s'en éloigne nettement.
- **I-6 (DOIT).** Les petits mouvements après un angle comptent. On ne doit pas avoir à faire un grand mouvement pour qu'un virage soit pris en compte.
- **I-7 (DOIT).** Un tracé de rue qui part en gribouillis impossible reste constructible : le jeu le contraint au rayon minimal du type et lisse au lieu d'accumuler des boucles. Un retour en arrière pendant le geste retire la dernière partie.
- **I-8 (DOIT).** Un trait rapide et presque droit donne une droite parfaite.
- **I-9 (DOIT).** Calcul en moins de 4 ms par mouvement sur un ordinateur moyen, sans recalcul de toute la ville. Aucun lag en traçant sur un toit existant.

## 4. Bâtiments (maisons, commerces, grands bâtiments)

### Rangées et formes

- **B-1 (DOIT).** Un trait fait un bâtiment en longueur, en travées de taille minimale et maximale (pas de maison miniature : jamais moins de 6 m de façade). Les formes de maison existantes selon la taille sont conservées, elles sont belles.
- **B-2 (DOIT, rendus 1 et 2).** Une ligne tremblée devient droite, une courbe devient un arc régulier. On peut effacer une partie et construire un seul cube, y compris un cube courbé.
- **B-3 (DOIT, rendus 18 à 23).** Le long d'une rue : maisons mitoyennes de largeurs variées, jamais deux identiques de suite. Sur une courbe, la rangée épouse la rue (trapèzes, faîtage continu). Côté intérieur d'une courbe serrée, doubler les maisons (plus larges) plutôt que de faire des pointes irréalistes. Une maison d'angle tient le carrefour. Îlot en pointe : immeuble proue avec pan coupé. Angle ouvert : la rangée plie d'un seul tenant.
- **B-4 (DOIT, rendus 24 à 27).** Un tap dans un trou entre deux maisons fait une maison à la largeur exacte du trou. Un tap juste à côté d'une maison s'y colle. Si l'écart entre la maison et la rue (ou un angle) fait moins d'un cube, la maison s'étend jusqu'au trottoir : c'est la même maison, pas une nouvelle.
- **B-5 (DOIT).** Construire près d'une rue est permis, même si le trait mord sur la chaussée. Le jeu construit du côté où se trouve l'essentiel du trait, ou de l'autre côté, et ne refuse pas. Un trait droit donne une rangée parfaitement droite.

### Extensions et raccords entre bâtiments (priorité haute)

- **B-6 (DOIT).** Un geste qui commence à moins d'un cube d'un bâtiment du même type prolonge **ce même bâtiment** :
  - depuis le bout : la rangée continue tout droit ;
  - depuis le côté d'une travée d'extrémité : une aile en L ;
  - depuis le milieu : une aile en T ;
  - le long d'un côté : double profondeur (bâtiment de deux cubes de large) ;
  - un tap juste à côté : une travée collée, même bâtiment.
- **B-7 (DOIT).** L'aperçu translucide montre l'extension avant le relâchement : la maison, l'angle droit, puis la suite.
- **B-8 (DOIT).** L'aile prend l'axe du bâtiment existant, même si la grille du terrain alentour semble orientée autrement. Le résultat est un trait droit et un bâtiment droit, avec un toit continu (noues aux angles).
- **B-9 (DOIT).** Une aile qui arrive contre un autre mur du même bâtiment s'y soude exactement : ni trou, ni chevauchement. Fermer une cour côté par côté, en quatre traits imparfaits, donne un seul bâtiment fermé.
- **B-10 (DOIT).** À plus d'un cube, c'est un bâtiment séparé.
- **B-11 (DOIT).** Un geste qui part d'un toit et reste sur les toits fait monter les maisons touchées d'un étage (rendus 38, 39, 50). Dès que le geste quitte le bâtiment pour du terrain libre, il devient une extension (B-6). L'aperçu bascule à ce moment.

### Cours et ensembles de jardins

- **B-12 (DOIT, rendus 30 à 32).** Une boucle fermée fait une cour. Un carré approximatif, même légèrement courbé, devient un vrai carré. Un cercle devient une cour ronde. Le jeu ne doit jamais présumer que le joueur veut une forme moche.
  - Carré par défaut : **jardins individuels**, sauf pour les maisons d'angle.
  - Rond par défaut : **cour collective**.
  - Après construction, une petite icône de jardin translucide au centroïde permet de choisir « Cour collective » ou « Jardins individuels », et « Cour carrée » ou « Cour ronde ». On peut fermer ce choix, puis le rouvrir en touchant l'icône.
  - Ce motif (icône au centroïde qui rouvre le choix) s'applique partout où il est utile.
- **B-13 (DOIT).** Faire le tour d'un îlot bordé de rues borde ses quatre rues d'un coup, avec maisons d'angle et le même choix de jardins.
- **B-14 (DOIT).** Cour fermée, cour collective et ensemble de jardins individuels se font avec le même geste.

### Hauteur, commerces, porches, pente

- **B-15 (DOIT, rendus 38 à 41).** Taper une maison : un étage de plus, toits raccordés. Maison sur commerce : logements au-dessus, vitrines conservées. Les hauteurs varient (rythme 3, 4, 3, 5).
- **B-16 (DOIT, rendu 42).** Le porche traverse la rangée perpendiculairement à la rue, sur une travée, jamais dans la longueur.
- **B-17 (DOIT, rendu 43 et remarque).** En pente, fondations adaptées : soubassements visibles en aval, marches. En pente forte, un palier par cube. En pente douce, un palier tous les 2 ou 3 cubes ou plus. Un bâtiment reste uni (un seul toit) tant que c'est réaliste.

### Grands bâtiments et monuments

- **B-18 (DOIT, rendu 34).** Manoirs, châteaux, universités, halles : la forme est posée d'un bloc (corps principal, ailes, cour d'honneur face à la rue).
- **B-19 (DOIT).** Monuments, temples, églises et cathédrales gardent leur architecture, avec une orientation libre qui s'aligne sur la rue ou le bâtiment voisin. Le placement actuel est jugé correct : le garder, mais appliquer les mêmes règles qu'ailleurs (aperçu exact, pas de chevauchement, placement permissif, raccord aux rues).
- **B-20 (DOIT).** Toutes les exigences de cette section valent pour tous les bâtiments du jeu, pas seulement pour l'outil Maison.

### Maisons isolées

- **B-21 (DOIT, rendus 35 à 37).** Le mode Isolées est explicite et sa règle est compréhensible. Le joueur ne doit pas obtenir des maisons isolées sans les avoir demandées, ni être privé de maisons isolées quand il les veut. Isolées le long d'une rue : jardin devant, haies, même orientation. Le long d'une courbe, chaque maison reste rectangulaire et regarde la rue. Loin des rues : ferme orientée selon la pente, chemin doré proposé.

## 5. Jardins, allées et styles régionaux

- **J-1 (DOIT, remarque 18).** Implantation par défaut selon une trame régionale :
  - Royaume-Uni, États-Unis, Canada, Australie : retrait du trottoir avec un jardin avant plus ou moins profond ;
  - nord de la France et Europe du Nord : un petit jardin arrière de la taille de la maison ou un peu plus ;
  - autres pays : variantes selon les usages locaux.
- **J-2 (DOIT).** Jardins avant structurés et fleuris, parfois avec une terrasse en bois, un chemin jusqu'à la porte, des escaliers. Les gens doivent pouvoir passer. Pas d'espace trop ouvert et vide.
- **J-3 (DOIT, rendu 28 et remarque).** Deux rangées dos à dos : une allée derrière, entre les jardins. Les jardins ne se collent pas, sauf si le joueur sélectionne l'allée et choisit « Coller les jardins ».
- **J-4 (DOIT).** Les allées entre les maisons sont rectilignes, ou au moins lisses : jamais d'épis ou de marches d'escalier entre les haies.
- **J-5 (DOIT).** Dans l'éditeur de styles, tout est éditable : jardins, arbres possibles. Le mainteneur édite les styles par défaut pour tous. Chaque joueur édite ses propres styles. Aucune adresse e-mail ne doit apparaître dans le code : utiliser le mécanisme d'administration existant.
- **J-6 (DOIT, rendu 49 refusé).** On peut construire sur les champs. Le jeu le propose, et le champ disparaît sous le bâtiment.

## 6. Rues

### Tracé

- **R-1 (DOIT, rendus 1 à 4).** Ligne tremblée : droite si l'écart reste sous 4 % de la longueur. Courbe : un seul rayon. S : deux arcs tangents. Angle franc : virage au rayon du type (4 m chemin, 8 m rue, 20 m avenue).
- **R-2 (DOIT, rendu 5 et nouvelle demande).** Taper en terrain libre ne crée pas de bout de rue. Avant de tracer, un carré au sol montre l'emprise du type de rue sous le pointeur, comme le cube des maisons.
- **R-3 (DOIT, rendu 6 et remarque).** Repasser sur une rue la corrige localement, sans doublon. Peu courbée : elle devient droite. Très courbée : un passage lisse, un deuxième ou un troisième la rend droite. Les angles se lissent aussi aux croisements.
- **R-4 (DOIT).** Tracer une rue sur une autre, même de type ou de largeur différente, la remplace et l'aligne. Jamais deux rues superposées.

### Raccords (priorité haute)

- **R-5 (DOIT).** Quand deux rues sont proches et pourraient se joindre, elles se joignent. Une extrémité qui s'arrête à moins d'un cube d'une rue, en allant vers elle, fait un T. Une extrémité qui part à moins d'un cube d'une impasse la prolonge, dans l'axe ou en tournant. Un court tracé entre deux impasses les relie.
- **R-6 (DOIT).** Un raccord ne produit jamais « Too narrow », jamais de fil ou de pointe, jamais d'angle raté, y compris depuis une rue pavée ou une voie romaine.
- **R-7 (DOIT, rendus 10 à 13).** Arrivée en T à 90° (à 20° près), bordures arrondies, trottoir continu. Deux rues qui arrivent face à face s'alignent (décalage sous 10 m) : un vrai carrefour, pas de baïonnette. Traverser fait un X propre avec passages piétons. Un angle trop aigu s'ouvre jusqu'à 60° au moins, sinon il devient une placette triangulaire.
- **R-8 (DOIT, rendu 15).** Le type le plus important continue, l'autre s'y raccorde.
- **R-9 (DOIT, rendu 16).** Une impasse finit arrondie, avec une placette de retournement au-delà de 60 m.
- **R-10 (DOIT, rendu 17 et remarque).** Raccord à une ville existante : on peut redécouper et modifier l'existant pour que le raccord soit beau.
- **R-11 (DOIT, rendu 7).** Une rue parallèle trop proche est proposée décalée en doré, pour laisser la place à deux rangées. Voir l'arbitrage A-2 pour le cas des traits très proches.

### Places (priorité haute)

- **R-12 (DOIT).** Les places doivent redevenir faciles à faire. Le mainteneur ne parvient plus à en faire.
- **R-13 (DOIT, nouvelle demande).** Taper une fois sur une rue, ou juste à côté, propose une place à cet endroit.
- **R-14 (DOIT, nouvelle demande).** Tracer deux rues côte à côte, très proches, fait une place entre elles.
- **R-15 (DOIT, rendu 14 et remarque).** Plusieurs rues qui convergent (plus de quatre branches) font une placette avec fontaine, maisons d'angle tournées vers elle. La placette est modulable : son centre est légèrement surligné. On le touche et on glisse pour agrandir le rayon, jusqu'à un rond-point.
- **R-16 (DEVRAIT).** Une boucle avec l'outil place ou jardin remplit la surface. La même boucle avec l'outil rempart construit le périmètre.

### Types, pente, eau

- **R-17 (DOIT, rendu 9).** Chaque type a son allure : chemin de terre, ruelle pavée, rue avec trottoirs, avenue plantée. La voie romaine garde ses pavés. La rue piétonne garde sa belle texture.
- **R-18 (DOIT, remarque 9).** Noms de rues réels :
  - le nom vient de la rue réelle la plus proche du fond de carte chargé en arrière-plan, fixé à la création ;
  - si le tracé complet correspond mieux à une autre rue réelle (algorithme de correspondance de tracé), ce nom l'emporte ;
  - nom et alphabet locaux par défaut, avec une option de désactivation dans les réglages ;
  - pas plus de rues portant le même nom qu'il n'y en a dans la réalité ;
  - une rue fait environ 4 blocs ;
  - une place prend le nom de la place ou du square réel le plus proche ;
  - la règle est documentée dans la documentation technique, en français et en anglais.
- **R-19 (DOIT, rendu 8 et remarque).** En pente forte, des lacets sont proposés en doré : route plate avec remblais et barrières réalistes. Quand c'est pertinent, après le tracé, le jeu demande « Tunnel ? ». Toucher la proposition dessine le tunnel. Cmd+Z revient au tracé précédent, un second Cmd+Z annule.
- **R-20 (DOIT, rendus 44 et 45).** Un pont se pose tout seul sur une rivière, la rue se redresse pour franchir à angle droit (20° au plus d'écart). Deux ponts voisins n'ont aucune étiquette ni numéro, et sont à 30 m au moins l'un de l'autre.
- **R-21 (DOIT).** Le panneau Rues se referme après le choix d'un type de rue.

## 7. Eau

- **E-1 (DOIT, rendu 46 et remarque).** Une rangée près de l'eau, ou une seule maison, crée un joli quai, peu avancé. On peut l'avancer en construisant dans l'eau s'il y a la place. Cela forme une terrasse. Sur 3 ou 4 cubes à plat, elle continue, avec un escalier en bois vers l'eau à intervalles réguliers.
- **E-2 (DOIT, rendu 48 refusé).** On peut construire dans l'eau : le jeu aménage un bord de quai. Sur une étendue d'eau assez large (4 à 5 blocs en face au minimum), un petit ponton.
- **E-3 (DOIT, rendu 47).** Glisser depuis la côte vers la mer : jetée droite perpendiculaire à la côte, phare au bout.

## 8. Gestes, navigation, aperçu

- **G-1 (DOIT, choix A).** Un outil en main dessine. Mobile : un doigt dessine, deux doigts déplacent, pincent et tournent. Le bouton Explorer remet un doigt sur déplacer. Déplacer la carte ne doit jamais construire.
- **G-2 (DOIT, rendu 51 non retenu tel quel).** Pour le mobile, suivre les meilleures pratiques actuelles du design mobile. Les rechercher et les documenter avant de trancher.
- **G-3 (DOIT, rendu 52).** Ordinateur : glisser dessine. Espace + glisser, le trackpad à deux doigts ou le bouton du milieu déplacent. La molette ou le pincement zooment.
- **G-4 (DOIT, rendu 53).** Clic droit sur une maison ou une rue : elle disparaît avec un petit nuage. Glisser la gomme en supprime plusieurs. Clic droit glissé : tourner la vue.
- **G-5 (DOIT, rendu 54).** Relâcher construit. Les maisons poussent l'une après l'autre avec un « plop ».
- **G-6 (DOIT, rendu 55).** Pendant le geste : un fantôme exact du résultat, le coût au bout du doigt, du rouge seulement là où ça coince, un à trois mots.
- **G-7 (DOIT).** Ressources de départ généreuses : bois, pierre, briques. Pas d'or ni de fer. On ne doit pas voir « Need more supplies » à chaque essai au début.

## 9. Temps

- **T-1 (DOIT).** Quatre vitesses : **Lent** (défaut) = 1 minute de jeu par seconde réelle. **Normal** = l'ancien « lent ». **Rapide** = l'ancien « rapide ». **Temps réel**. Le cycle du soleil suit exactement l'horloge.

## 10. Performance et budgets

- **P-1 (DOIT).** Aucun lag en traçant, y compris sur des toits existants. Pas de recalcul de toute la ville pour une modification locale.
- **P-2 (décision du mainteneur, 22 décembre 2026).** Les plafonds de taille sont très larges et servent seulement à repérer un accident. Ce qui compte est l'absence de lag pour le joueur : construire, se déplacer et tourner la vue, y compris dans une ville de plus de 1 000 parcelles. Mesurer avec `scripts/building.mjs`.

## 11. Invariants à tester automatiquement

1. Jamais deux bâtiments qui se chevauchent.
2. Jamais deux rues superposées. Un nouveau tracé remplace.
3. Un bâtiment prolongé partage exactement ses murs avec l'extension et garde un toit continu.
4. Un geste qui commence ou finit à moins d'un cube d'un élément du même genre s'y raccorde. À plus d'un cube, il reste séparé.
5. Une cour fermée en un trait ou en plusieurs traits imparfaits donne un seul bâtiment fermé.
6. Le premier Cmd+Z rend la version brute, le second annule.
7. Les anciennes sauvegardes restent jouables, import et export compris.

Constituer un **corpus de vrais tracés** enregistrés à la souris, au trackpad et au doigt : traits tremblés, côtés bombés, coins arrondis, dépassements, arrêts trop courts, traits rapides. Les rejouer en test sur terrain plat, en pente et près de l'eau. Mesurer le taux de refus et le viser proche de zéro sur ce corpus.

## 12. Ce qui ne marche pas aujourd'hui

Constats du mainteneur, confirmés par des essais sur la branche locale `web/construction-libre` (non commitée) :

1. **Cours carrées.** Une légère courbure suffit à rendre le carré impossible. Un carré dont les côtés bombent d'environ 6 m sur 62 m est lu comme une cour ronde. Tracé côté par côté avec des côtés légèrement courbés, il donne deux bâtiments séparés. Des maisons se chevauchent (capture du mainteneur : la cour de gauche ne se ferme pas, la cour de droite tracée parfaitement fonctionne).
2. **Raccords de bâtiments.** Il était impossible de joindre deux bâtiments, même travée par travée. Une première version d'extension (T, L, double profondeur, tap à côté) vient d'être ajoutée pour l'outil Maison seulement. Elle n'est ni éprouvée sur de vrais tracés, ni étendue aux commerces et grands bâtiments.
3. **Pente.** Les bâtiments se coupaient en pavillons séparés dès 1 m de dénivelé entre deux travées. La règle vient d'être assouplie (un bâtiment reste uni tant que le terrain sous lui ne descend pas d'un étage), sans validation visuelle complète.
4. **Rues.** Les extrémités qui s'arrêtent juste avant une rue ou une impasse restaient en impasse à côté. Un assouplissement vient d'être ajouté (raccord jusqu'à environ un cube). Le mainteneur voit encore « Too narrow » en joignant des rues.
5. **Places.** Le mainteneur ne parvient plus à faire de places. Taper sur une rue n'a aucun effet. Deux traits proches ne font pas de place.
6. **Lecture des gestes.** Le moteur enchaîne des heuristiques à seuils durs : un petit écart change complètement le résultat ou mène à un refus. Il manque le résolveur d'intention de la section 3.
7. **Lag** en traçant sur un toit existant : corrigé localement (l'aperçu n'est plus reconstruit à chaque mouvement), à confirmer sur machine réelle.

## 13. Arbitrages à confirmer par le mainteneur

Certaines demandes se contredisent. Proposition par défaut entre parenthèses.

- **A-1.** Rendu 5 (un tap ne crée pas de rue) et nouvelle demande (un tap sur une rue fait une place). (Tap en terrain libre : rien. Tap sur une rue ou à moins d'un cube : place.)
- **A-2.** Rendu 7 (rue parallèle trop proche : décalée) et nouvelle demande (deux traits côte à côte : une place). (À moins d'un cube l'un de l'autre : place. De un à trois cubes : proposition décalée pour deux rangées.)
- **A-3.** Rendus 39 et 50 (un geste depuis une maison la fait monter) et extension depuis un bâtiment. (Le geste qui reste sur les toits fait monter. Celui qui quitte le bâtiment fait une aile.)
- **A-4.** Rendu 33 (L ou U) n'a été classé dans aucune catégorie, mais les demandes suivantes exigent les L et les T. (Obligatoire.)
- **A-5.** Rendu 17 disait « jamais redécoupées ». La remarque autorise à redécouper l'existant. (La remarque l'emporte.)
