# Libellés gardés à part : jamais utilisés pour régler le dictionnaire.
C = """BOULANGERIE FEUILLETTE|boulangerie
SARL LE FOURNIL DE MARIE|boulangerie
COIFFURE PAUL|coiffeur
GARAGE DU CENTRE|auto
GARAGE RENAULT|auto
RESTAURANT L HARMONIE|resto
HARMONIE COIFFURE|coiffeur
ESSOR COIFFURE|coiffeur
PHARMACIE DU PARC|sante
DISCOUNT CENTER|?/maison/shop_autre
ACCORDEON SHOP|?/hobby
KINESITHERAPEUTE DUPUIS|medecin
PIZZERIA NAPOLI|resto
LE KEBAB DU COIN|fastfood
TABAC LE CLUB|tabac
HOTEL DE LA PAIX|hotel
PARKING OPERA|parking
STATION TOTAL|carburant
SUPER U DRIVE|courses
INTERMARCHE SUPER|courses
LECLERC DRIVE|courses
CORA|courses
SPAR|courses
PROXI|courses
CARREFOUR EXPRESS|courses
CHEZ TONTON|?/resto
LE PETIT BOUCHON|?/resto/bar
MAISON DU BURGER|fastfood/resto
BURGER ADDICT|fastfood/resto
SUSHI WAN|resto/livraison
WOK SAINT GERMAIN|resto
POKAWA|fastfood/resto
BAGELSTEIN|fastfood
COLOMBUS CAFE|cafe
LE CAFE DES ARTS|cafe/bar/resto
IRISH PUB|bar
THE ENGLISH BAR|bar
DISCOTHEQUE LE MAG|boite
SEPHORA.FR|hygiene
KIKO MILANO|hygiene
MANGO LILLE|vetements
PULL AND BEAR|vetements
BERSHKA|vetements
STRADIVARIUS|vetements
CELIO|vetements
JULES|vetements
FOOT LOCKER|chaussures
ADIDAS FR|vetements
ASOS.COM|vetements
GO SPORT|sport_mat
INTERSPORT|sport_mat
CLUB DE TENNIS WASQUEHAL|sport_club
JUDO CLUB LAMBERSART|sport_club
SALLE ESCALADE WHAT S UP|escalade
CINEMA LE MAJESTIC|cine
MEGARAMA|cine
THEATRE DU NORD|theatre
OPERA DE LILLE|theatre/concert
ZENITH LILLE|concert
FESTIK|concert
SNCF CONNECT|train
TER HAUTS DE FRANCE|train
OUIGO|train
TAXI GARE|vtc
HEETCH|vtc
VELIB|trott
AUTOROUTE ASF|parking
ROSSMANN|hygiene
PRESSING 5 A SEC|laverie
CORDONNERIE|retouche
JARDINERIE|jardin
VETERINAIRE DR LEBLANC|veto
LIBRAIRIE MEURA|livres
RELAY|tabac
AMAZON.FR|en_ligne
SAMSUNG|tech
APPLE STORE LILLE|tech
SPOTIFY AB|abo_musique
YOUTUBE PREMIUM|abo_video/abo_musique/abo_autre
PRIME VIDEO|abo_video
MAX.COM|?/abo_video
TWITCH|abo_createur
PATREON|abo_createur
SOSH|forfait
LEBARA|forfait
VEOLIA EAU|energie
AXA FRANCE|assurance
COLISSIMO|biz_port/divers
VINTED PRO|vetements
TOTAL WASH|lavage
ELEPHANT BLEU|lavage
HARIBO SHOP|courses/?
JEFF DE BRUGES|cadeaux/courses/boulangerie
LEONIDAS|cadeaux/courses/boulangerie
SMOKE SHOP|?/tabac
VAPOSTORE|vape
CIGUSTO|vape
SARL MARTIN|?
XK 2231|?
DOJO LILLE|sport_club"""
ROWS = [(a, b.split('/')) for a, b in (l.rsplit('|', 1) for l in C.split('\n'))]
