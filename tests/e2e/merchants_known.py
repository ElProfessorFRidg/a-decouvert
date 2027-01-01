# libellé | catégories acceptées (séparées par /) ; « ? » = l'app doit admettre qu'elle ne sait pas
C = """BOULANGER LILLE V2|tech/electromenager
BOULANGERIE ANGE|boulangerie
BOULANGERIE LOUISE|boulangerie
CARREFOUR DAC LILLE|carburant
CARREFOUR STATION LOMME|carburant
AUCHAN CARBURANT V2|carburant
STATION LECLERC WATTRELOS|carburant
INTERMARCHE STATION|carburant
DAC SUPER U|carburant
ESSO EXPRESS LILLE|carburant
TOTAL ACCESS|carburant
AVIA XPRESS|carburant
CARREFOUR MARKET LILLE|courses
CARREFOUR DRIVE|courses
E.LECLERC WASQUEHAL|courses
AUCHAN V2|courses
LIDL 1234 CROIX|courses
ALDI LILLE|courses
MATCH LILLE|courses
MONOP LILLE|courses
CASINO SHOP|courses
CASINO BARRIERE LILLE|sorties/paris/activites
CARREFOUR VOYAGES|voyage/hotel/avion
LECLERC VOYAGES|voyage/hotel/avion
SNCF INTERNET|train
SNCF-VOYAGEURS|train
RELAY 3012 LILLE|tabac
MC DONALDS LILLE|fastfood
MCDO LILLE|fastfood
MCDONALD S 1234|fastfood
BURGER KING 21|fastfood
O TACOS LILLE|fastfood
CHAMAS TACOS|fastfood
QUICK LOMME|fastfood
DOMINO S PIZZA|fastfood/livraison/resto
PIZZA HUT|fastfood/livraison/resto
UBER EATS|livraison
UBER *EATS|livraison
UBER *TRIP|vtc
UBER TRIP HELP.UBER.COM|vtc
DELIVEROO|livraison
BOLT.EU/O/2312|vtc
BASIC FIT LILLE|sport_abo
FITNESS PARK LILLE|sport_abo
DECATHLON 0123|sport_mat
CLUB MED|voyage/hotel
CLUB HIPPIQUE LILLE|sport_club
CENTRE EQUESTRE WAVRIN|sport_club
LE TUNNEL CLUB|boite
MACUMBA CLUB|boite
BOOK CLUB LILLE|?/livres
RUE SAINT PAUL PARKING|parking
SAINT PAUL COIFFURE|coiffeur
PAUL LILLE FLANDRES|boulangerie
JEAN PAUL TRAITEUR|?/resto/courses
ESCOBAR SHOP|?/shop_autre
BARBER SHOP LILLE|coiffeur
BARBIER DE LILLE|coiffeur
LE BARBU|?/resto/bar
KEBAB BARBAROS|fastfood
LE BAR A JUS|cafe/?/bar
SNACK BAR ISTANBUL|fastfood
LEROY MERLIN|maison
BUT LILLE|meubles
IKEA LOMME|meubles
ACTION 2134|hygiene/maison/shop_autre/divers
FNAC LILLE|tech/livres
FNAC SPECTACLES|concert
CULTURA|livres
CINEMA PATHE LILLE|cine
UGC CINE CITE|cine
KINEPOLIS LOMME|cine
ORANGE SA|forfait/box
ORANGE BLEUE LILLE|sport_abo
L ORANGE BLEUE|sport_abo
FREE MOBILE|forfait
FREE TELECOM|box/forfait
FREE NOW|vtc
BOUYGUES TELECOM|forfait/box
SFR|forfait/box
SPOTIFY P2A3B|abo_musique
NETFLIX.COM|abo_video
APPLE.COM/BILL|abo_store
GOOGLE *YOUTUBEPREMIUM|abo_video/abo_musique/abo_autre
GOOGLE PLAY APPS|abo_store
AMAZON PRIME|abo_video/en_ligne/abo_autre
AMZN MKTP FR|en_ligne
AMAZON PAYMENTS|en_ligne
DISNEY PLUS|abo_video
DISNEYLAND PARIS|parc
PLAYSTATION NETWORK|abo_jeux/jeux_achat
STEAM PURCHASE|jeux_achat
STEAMGAMES.COM|jeux_achat
OPENAI *CHATGPT SUBSCR|abo_cloud
CLAUDE.AI SUBSCRIPTION|abo_cloud
ANTHROPIC|abo_cloud
VERCEL INC|abo_site
GITHUB INC|abo_cloud
DISCORD NITRO|abo_createur
SHEIN.COM|vetements
ZARA LILLE|vetements
PRIMARK LILLE|vetements
H&M LILLE|vetements
H M LILLE|vetements
UNIQLO|vetements
VINTED|vetements
KIABI|vetements
NIKE.COM|vetements
SEPHORA LILLE|hygiene
MARIONNAUD|hygiene
PHARMACIE DU CENTRE|sante
PHIE DE LA GARE|sante
SELARL PHARMACIE|sante
CABINET DR MARTIN|medecin/sante
DOCTOLIB|medecin/sante
LABO BIOLOGIE|analyses
OPTIC 2000|optique
KRYS LILLE|optique
ILEVIA|tc
KEOLIS LILLE|tc
RATP|tc
V LILLE|trott
LIME*RIDE|trott
DOTT|trott
INDIGO PARK|parking
SANEF PEAGE|parking
APRR AUTOROUTE|parking
VINCI AUTOROUTES|parking
AREA PEAGE|parking
EFFIA LILLE|parking
Q-PARK|parking
PAYBYPHONE|parking
EASYPARK|parking
FLOWBIRD|parking
NORAUTO|auto
AUTO ECOLE DU CENTRE|permis
ORNIKAR|permis
CER LILLE|permis/?
AIRBNB HMXYZ|hotel
BOOKING.COM|hotel
HOTEL IBIS|hotel
EASYJET|avion
RYANAIR|avion
TICKETMASTER|concert
SHOTGUN.LIVE|concert
STADE PIERRE MAUROY|sport_event/concert/sorties
LOSC BILLETTERIE|sport_event/concert
LOSC BOUTIQUE|vetements/sport_mat/cadeaux/sport_event/shop_autre
TABAC LE MARIGNY|tabac
MAISON DE LA PRESSE|tabac
LE DUBLIN PUB|bar
BRASSERIE ANDRE|bar/resto
ESTAMINET DU COIN|bar/resto
BAR LE GAMBRINUS|bar
O SULLIVANS|bar
DELIRIUM CAFE|bar
CAFE JOYEUX|cafe
STARBUCKS|cafe
COLUMBUS CAFE|cafe
NESPRESSO|courses/cafe/maison
RESTAURANT LA PETITE COUR|resto
CREPERIE BEAUREPAIRE|resto
SUSHI SHOP|resto/livraison
HIPPOPOTAMUS|resto
BUFFALO GRILL|resto
LEON DE BRUXELLES|resto
FLUNCH V2|resto/fastfood/cantine
DEL ARTE|resto
CROUS LILLE|cantine
SELECTA|cafe/fastfood/divers/boulangerie
NAYAX*SELECTA|cafe/fastfood/divers/boulangerie
ZETTLE_*LE PHARE|bar/?/resto
SUMUP *FRITERIE MOMO|fastfood
SUMUP *COIFFURE LEA|coiffeur
SumUp  *BAR LE PERROQUET|bar
STRIPE *NOTION|abo_cloud
PAYPAL *NETFLIX|abo_video
PAYPAL *STEAM GAMES|jeux_achat
PAYPAL *SPOTIFY|abo_musique
HELLOASSO|?
LEETCHI|dons/cadeaux
SUGARGOO|business
ALIPAY HONG KONG|en_ligne/business
WEIDIAN|business
WISE|transfert/divers/frais_banque/?
LOVEDI|?
SARL ABC|?
DGFIP|impots
ANTAI AMENDE|amendes
TRESOR PUBLIC CANTINE|cantine/scolarite/impots
MGEN|mutuelle
MAIF|assurance
MACIF|assurance
EDF CLIENTS PARTICULIERS|energie
ENGIE|energie
LAVERIE SPEED QUEEN|laverie
LA POSTE|admin_autre/divers/biz_port
MONDIAL RELAY|biz_port/en_ligne/divers
CHRONOPOST|biz_port/divers
CHAUSSEA|chaussures
JD SPORTS|chaussures/vetements
COURIR|chaussures
NORMAL LILLE|hygiene/courses/maison/divers/shop_autre
FLYING TIGER|maison/cadeaux/divers/shop_autre
HEMA|maison/divers/hygiene/shop_autre
NICOLAS|alcool_mag
NICOLAS COIFFURE|coiffeur
V AND B|alcool_mag/bar
GRAND FRAIS|courses
PICARD|courses
MARIE BLACHERE|boulangerie
LA MIE CALINE|boulangerie
AUX MERVEILLEUX DE FRED|boulangerie
MEERT LILLE|boulangerie/cafe
KRISPY KREME|boulangerie/fastfood/cafe
POPEYES|fastfood
CHICKEN STREET|fastfood
FIVE LILLE FOOT|activites/sport_club
FIVE GUYS|fastfood
LASER GAME EVOLUTION|activites/sorties
BOWLING VAN GOGH|activites/sorties
FOIRE AUX MANEGES|foire
MUSEE LAM|musee
PISCINE MARX DORMOY|piscine
PATINOIRE WASQUEHAL|piscine
FRAIS PAIEMENT HORS ZONE EURO|frais_banque
COMMISSION INTERVENTION|frais_banque
COTISATION CARTE|frais_banque
RETRAIT DAB LILLE|retrait
TOTAL DIRECT ENERGIE|energie
TOTALENERGIES ELECTRICITE|energie
CASTORAMA|maison
ACTION SOCIALE|?/admin_autre/divers
MATCH POINT TENNIS|sport_club/sport_mat/?
SELF STOCKAGE|garde_meuble
BRICO DEPOT|maison
BRICOMARCHE|maison
DARTY|tech/electromenager
BACK MARKET|tech
LDLC|tech
CDISCOUNT|tech/en_ligne
TEMU.COM|en_ligne
ALIEXPRESS|en_ligne
ETSY|en_ligne/cadeaux
EBAY|en_ligne
LEBONCOIN|en_ligne
TIKTOK SHOP|en_ligne
INTERFLORA|fleurs
FLEURISTE ROSE|fleurs
CHATEAU DE FLEURS|fleurs/?
PATISSERIE PAUL|boulangerie
HAIR COIF|coiffeur
TCHIP|coiffeur
ONGLERIE|ongles
YVES ROCHER|hygiene
RITUALS|hygiene/cadeaux
MICROMANIA|jeux_achat/tech
NINTENDO|jeux_achat/abo_jeux
ROBLOX|jeux_achat/abo_jeux
SUPERCELL|jeux_achat/abo_jeux
EPIC GAMES|jeux_achat
CANAL+|abo_video
CRUNCHYROLL|abo_video
DEEZER|abo_musique
ADOBE|abo_cloud
MICROSOFT*XBOX|abo_jeux/jeux_achat
MICROSOFT 365|abo_cloud
ICLOUD|abo_cloud
BUREAU VALLEE|fournitures
TOP OFFICE|fournitures
PARCOURSUP|etudes/ecole
CVEC|etudes/ecole
BLABLACAR|covoit/train
FLIXBUS|train
EUROSTAR|train
GETAROUND|location
SIXT|location
WINAMAX|paris
BETCLIC|paris
FDJ|paris
COINBASE|crypto
TRADE REPUBLIC|epargne"""
ROWS = [(a, b.split('/')) for a, b in (l.rsplit('|', 1) for l in C.split('\n'))]
