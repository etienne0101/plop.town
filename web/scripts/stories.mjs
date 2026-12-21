// Each spread pairs two translations. The first scene is the article cover.
export const scenes = {
  square: ['A fountain stands between rows of slate roofs in a Breton town square.', 'En Bretagne, une fontaine occupe le centre d’une place bordée de maisons aux toits d’ardoise.'],
  cassis: ['Boats moored below the red roofs of a town built on the coast at Cassis.', 'À Cassis, les bateaux sont amarrés au pied des maisons aux toits de tuiles.'],
  sunset: ['A lighthouse and sails in the evening mist off Cassis.', 'Un phare et des voiliers dans la brume du soir à Cassis.'],
  snow: ['Snow covers the quays and rooftops of a Breton harbour at night.', 'La neige recouvre les quais et les toits d’un port breton à la tombée de la nuit.']
}

export const stories = [
  {
    paths: ['/free-city-builder/', '/fr/jeu-construction-ville/'],
    cover: 'square',
    en: {
      title: 'Free browser city builder, no sign-up | Plop Town',
      heading: 'Build your first block',
      link: 'Play for free in your browser',
      intro: 'Looking for a free alternative to SimCity? In Plop Town you can spend a whole session on a single street. Open the game in your browser and build without signing up.',
      sections: [
        ['Start with a corner', 'Try the suggested site. Place two houses side by side and look at the shared roof. Tap the corner house again to add a floor. Rotate the camera to see which side of the street gets the afternoon sun.'],
        ['Leave room for a square', 'Keep a few plots free opposite the houses. Add a square, then put a café on the edge facing it. Follow a pedestrian through the neighbourhood. Where would you put the next crossing?'],
        ['What is free?', 'Every building, the globe and the workshop are available without a purchase. The game is open source and single-player. Your town is saved in this browser. Before clearing site data or changing devices, use Export game in Settings.']
      ]
    },
    fr: {
      title: 'Jeu de construction de ville gratuit sans inscription | Plop Town',
      heading: 'Construis ton premier quartier',
      link: 'Jouer gratuitement en ligne',
      intro: 'Tu cherches une alternative gratuite à SimCity ? Dans Plop Town, tu peux consacrer toute une partie à une seule rue. Le jeu s’ouvre dans ton navigateur, sans inscription.',
      sections: [
        ['Commence par un coin de rue', 'Garde le terrain proposé. Pose deux maisons côte à côte et regarde comment leurs toits se rejoignent. Touche de nouveau la maison d’angle pour ajouter un étage. Fais pivoter la vue pour voir de quel côté de la rue tombe le soleil de l’après-midi.'],
        ['Garde une place pour les voisins', 'Laisse quelques cases libres face aux maisons. Installe une place, puis un café en bordure. Suis un passant à travers le quartier. Où ajouterais-tu un passage pour rejoindre la rue voisine ?'],
        ['Qu’est-ce qui est gratuit ?', 'Tous les bâtiments, le globe et l’atelier sont accessibles sans achat. Le jeu est open source et se joue en solo. Ton navigateur conserve ta ville. Avant d’effacer ses données ou de changer d’appareil, choisis Exporter la partie dans les réglages.']
      ]
    }
  },
  {
    paths: ['/real-maps/', '/fr/cartes-reelles/'],
    cover: 'cassis',
    en: {
      title: 'Build a city on a real map | Plop Town',
      heading: 'Where would you build a port?',
      link: 'Build on a real map',
      intro: 'Choose a coastline on the globe and build a town on real terrain. The shore and hills come from the map. You decide where the streets and houses go.',
      sections: [
        ['Try the bay at Cassis', 'Explore the globe and zoom in on the coast east of Marseille. Look for a gentle slope near the water. Compare the available building land at the head of a bay with the narrow strip below a headland.'],
        ['Read the survey', 'Green plots are ready to build on. Blue calls for raised foundations. If a hillside is too steep, look for a nearby patch marked in yellow and try it before committing to a site.'],
        ['Follow the contour', 'Draw a street parallel to the shore and place houses along it. Look uphill from sea level to see how the foundations meet the slope. Try a second row higher up, leaving a gap for a view of the harbour.'],
        ['What comes from the map?', 'The terrain sets the scene. The buildings are your own interpretation of the place, down to the shutters and roofs. For a completely imaginary landscape, start on generated terrain instead.']
      ]
    },
    fr: {
      title: 'Construire une ville sur une carte réelle | Plop Town',
      heading: 'Où installer ton port ?',
      link: 'Construire sur une carte réelle',
      intro: 'Choisis une côte sur le globe et construis ta ville sur un relief réel. La carte donne le tracé du rivage et la pente des collines. À toi de dessiner les rues.',
      sections: [
        ['Essaie la baie de Cassis', 'Explore le globe et zoome sur la côte à l’est de Marseille. Cherche un terrain en pente douce près de l’eau. Compare la place disponible au fond d’une baie avec la bande de terre au pied d’un cap.'],
        ['Lis les couleurs du terrain', 'En vert, tu peux bâtir directement. En bleu, les maisons ont besoin de soubassements. Si le versant est trop raide, cherche une zone jaune à proximité et teste le point proposé avant de créer la cité.'],
        ['Suis les courbes du rivage', 'Trace une rue parallèle à la mer et borde-la de maisons. Depuis l’eau, regarde comment les soubassements rattrapent la pente. Ajoute une seconde rangée en hauteur en laissant une percée vers le port.'],
        ['Que reprend le jeu de la réalité ?', 'La carte fournit le relief. Les bâtiments restent ton interprétation du lieu, jusqu’aux volets et aux toitures. Pour inventer aussi le paysage, pars sur un terrain généré.']
      ]
    }
  },
  {
    paths: ['/city-management/', '/fr/gestion-ville/'],
    cover: 'square',
    en: {
      title: 'City management game online | Plop Town',
      heading: 'How much food does your town need?',
      link: 'Manage a growing town',
      intro: 'Try a small experiment in this online city management game. Add a row of homes, advance a day and see how much food your new neighbours use.',
      sections: [
        ['Take a reading', 'Check your population and food stock before you build. Advance one day and note the change in the stock. This gives you a point of comparison for the next street.'],
        ['Grow one street at a time', 'Add a few houses. Once people move in, check the population again and compare the next day’s food balance. Keep the rest of the town as it is so you can see the effect of the new homes.'],
        ['Save land for food', 'Try adding vegetable gardens on open plots. Watch the balance for a few more days. Would you rather keep a patch of farmland in the centre or grow the town around a larger farm on the outskirts?']
      ]
    },
    fr: {
      title: 'Jeu de gestion de ville en ligne | Plop Town',
      heading: 'Comment nourrir ton quartier ?',
      link: 'Gérer une ville qui grandit',
      intro: 'Dans ce jeu de gestion de ville en ligne, essaie une petite expérience. Ajoute une rangée de maisons, avance d’un jour et observe les réserves de vivres.',
      sections: [
        ['Relève les réserves', 'Avant de bâtir, regarde la population et le stock de vivres. Passe au jour suivant et relève la variation du stock. Tu as maintenant un point de comparaison pour ta prochaine rue.'],
        ['Agrandis une seule rue', 'Ajoute quelques maisons. Une fois les habitants installés, regarde de nouveau la population et compare le bilan du jour suivant. Laisse le reste de la ville tel quel pour mieux voir l’effet des nouvelles maisons.'],
        ['Réserve une parcelle aux cultures', 'Essaie d’ajouter des potagers sur les parcelles libres. Suis les réserves pendant quelques jours. Préfères-tu garder un bout de terre cultivée en ville ou construire autour d’une ferme plus grande en périphérie ?']
      ]
    }
  },
  {
    paths: ['/relaxing-city-builder/', '/fr/jeu-relaxant/'],
    cover: 'snow',
    en: {
      title: 'A relaxing city builder at your own pace | Plop Town',
      heading: 'An evening by the water',
      link: 'Set the mood with light and weather',
      intro: 'Build a quiet harbour, change the light and watch snow settle on the roofs. This relaxing city builder lets you choose when the next day begins.',
      sections: [
        ['Frame the view', 'Put a small square behind the quay. Leave a narrow street between two rows of houses and lower the camera until the water is just visible at the far end.'],
        ['Wait for the windows to light up', 'In Settings, turn off the day and night cycle. Use Weather to move the light towards dusk. Try snow, then return to the same view in daylight and look for the edges of the roofs.'],
        ['Listen from the street', 'With sound on, move in close to a busy square, then pull back over the water. Leave the town whenever you like. There is no daily check-in and no penalty for time away.']
      ]
    },
    fr: {
      title: 'Jeu de construction relaxant à ton rythme | Plop Town',
      heading: 'Une soirée au bord de l’eau',
      link: 'Jouer avec la lumière et la météo',
      intro: 'Aménage un petit port, change la lumière et regarde la neige se poser sur les toits. Dans ce jeu de construction relaxant, tu choisis quand passer au jour suivant.',
      sections: [
        ['Cadre la vue', 'Aménage une placette derrière le quai. Laisse une ruelle entre deux rangées de maisons et descends la caméra jusqu’à entrevoir la mer au bout de la rue.'],
        ['Regarde les fenêtres s’allumer', 'Dans les réglages, désactive le cycle jour et nuit. Ouvre Météo et déplace la lumière vers le crépuscule. Fais tomber la neige, puis retrouve le même point de vue en plein jour pour observer les contours des toits.'],
        ['Écoute la rue', 'Avec le son activé, approche-toi d’une place animée, puis éloigne-toi au-dessus de l’eau. Tu peux quitter la ville à tout moment et la retrouver des mois plus tard sans pénalité.']
      ]
    }
  },
  {
    paths: ['/gallery/', '/fr/galerie/'],
    cover: 'sunset',
    en: {
      title: 'Brittany and Cassis in Plop Town | Video and gallery',
      heading: 'Two coastlines in ten seconds',
      link: 'Watch the film and browse the gallery',
      intro: 'Watch snow fall around a Breton lighthouse, then sail south to the warm evening light of Cassis. A short silent film and four views from Plop Town.'
    },
    fr: {
      title: 'Bretagne et Cassis dans Plop Town | Vidéo et galerie',
      heading: 'Deux côtes en dix secondes',
      link: 'Voir le film et la galerie',
      intro: 'La neige tombe autour d’un phare breton. Au large de Cassis, les voiliers se détachent dans la brume du soir. Un film muet et quatre vues de Plop Town.'
    }
  }
]
