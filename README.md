# Spil

Tre browserspil lavet af JP og børn. De spilles på https://jplubeck.github.io/spil/

Spillene er almindelige HTML- og JavaScript-filer. Der er ikke noget, der skal bygges eller installeres: Det, der ligger på grenen `main`, er det, der kommer på siden.

## Mapperne

| Mappe eller fil | Hvad er det? |
| --- | --- |
| `index.html` | Forsiden med links til spillene |
| `snetoppen/` | Snetoppen: byg et skisportssted |
| `maalstorm/` | Målstorm: styr et fodboldhold |
| `obby/` | Den sjove obby: hop gennem forhindringsbaner |

Hvert spil ligger i sin egen mappe og kan køre uden de andre.

## Filerne i `obby/`

| Fil | Hvad er det? |
| --- | --- |
| `index.html` | Knapper, menuer og tekster. Nederst står listen over spillets filer |
| `style.css` | Farver, størrelser og placering |
| `js/` | Selve spillet, delt op efter emne |
| `rum.js` | Forbindelsen mellem skærme i multiplayer |
| `app.js` | Viser "Ny udgave klar", når der er kommet en ny udgave |
| `sw.js` | Gemmer spillet i browseren, så det virker uden net |
| `three.min.js`, `peerjs.min.js` | Færdige biblioteker til 3D og multiplayer. Ret ikke i dem |

Filerne i `js/` har numre, fordi de skal indlæses i den rækkefølge. Øverst i hver fil står der, hvad den gør.

- **01-11:** verden, banerne og værkstedets dele
- **12-13:** figuren, lyd og musik
- **14-16:** spillets tilstand, fysik og styring
- **17-25:** menuer, butik, multiplayer og taster
- **26:** tegner billedet og starter spillet

## Når du ændrer noget i obby

1. Ret filen.
2. Giv `VERSION` øverst i `obby/sw.js` en ny værdi. Ellers ser spillerne stadig den gamle udgave.
3. Er der kommet en ny fil, så skriv den på listen `FILES` i `sw.js`. Er det en fil i `js/`, skal den også stå nederst i `index.html`.

## Det må ikke ændres

- **Navne på det, der gemmes i browseren.** De begynder med `himmelhop.` i obby. Ændres de, mister spillerne deres stjerner, tøj og egne baner.
- **Beskederne mellem skærmene i multiplayer.** Ændres de, kan nye og gamle udgaver ikke spille sammen.

Alt her er offentligt. Skriv derfor aldrig rigtige navne eller andre private oplysninger i filerne.
