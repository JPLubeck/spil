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

## Filerne i hvert spil

| Fil | Hvad er det? |
| --- | --- |
| `index.html` | Knapper, menuer og tekster. Nederst står listen over spillets filer |
| `style.css` | Farver, størrelser og placering |
| `js/` | Selve spillet, delt op efter emne |
| `rum.js` | Forbindelsen mellem skærme i multiplayer |
| `online.js` | Gemmer spillet på nettet, så man kan spille videre på en anden enhed |
| `synk.js` | I Målstorm og obby: holder øje med, hvad der er nyt her og på nettet. Snetoppen har sin egen i `js/44a-online-gem.js` |
| `app.js` | Viser "Ny udgave klar", når der er kommet en ny udgave |
| `sw.js` | Gemmer spillet i browseren, så det virker uden net |
| `body.js` | Kun i Målstorm: spillerfigurens form som tal. Ret ikke i den |
| `three.min.js`, `peerjs.min.js` | Færdige biblioteker til 3D og multiplayer. Ret ikke i dem |

Filerne i `js/` har numre, fordi de skal indlæses i den rækkefølge. Øverst i hver fil står der, hvad den gør.

Obby:

- **01-11:** verden, banerne og værkstedets dele
- **12-13:** figuren, lyd og musik
- **14-16:** spillets tilstand, fysik og styring
- **17-25:** menuer, butik, multiplayer, taster og Gem online
- **26:** tegner billedet og starter spillet

Målstorm:

- **01-03:** holdene, det gemte spil, trøjer og lyd
- **04-06:** kampens regler, spillernes bevægelser og straffespark
- **07-09:** stadion, kampen og figurerne i 3D
- **10-14:** karrieren og klubbens sider
- **15-16:** øvelser og kamp på hver sin skærm
- **17-20:** styring, kampskærm, menu, siden Mit hold og Gem online
- **21:** starter spillet

Snetoppen:

- **01:** lyd og musik
- **02-09:** bjerget, bygninger, løjper, figurer og lifte i 3D
- **10-19:** vejr, sæson, penge, ansatte, gæster og pistemaskiner
- **20-29:** trafik, dyr, sommer, kendte gæster, redning og ønsker
- **30-35:** tegning af billedet, byggeri og styring med fingre og mus
- **36-39:** stævner, løb og Vinter-OL
- **40-43:** panelerne og deres knapper
- **44-45:** gemte spil, Gem online og menuen
- **46:** starter spillet og styrer grafikken
- **47:** Spil sammen med andre

## Gem online

Spillene gemmes altid i browseren. Slår man "Gem online" til i menuen, ligger de også i en database hos Google (Firebase, projektet `vores-spil-dcb41`). Man skriver familiens kode og et kælenavn én gang på hver enhed.

Familiens kode må **aldrig** stå i filerne her, for alt på GitHub er offentligt. Den står kun i databasens regler. Reglerne ser sådan ud, hvor `FAMILIENSKODE` er to ord skrevet sammen med små bogstaver (æ, ø og å skrives ae, oe og aa):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /gem/{noegle}/{spil}/{plads} {
      function maa() {
        return noegle.matches('^FAMILIENSKODE-[a-z0-9]{2,16}$')
          && spil in ['snetoppen', 'maalstorm', 'obby']
          && plads.matches('^[a-z0-9_-]{1,30}$');
      }
      function rigtig() {
        return request.resource.data.keys().hasOnly(['s', 'd', 'h'])
          && request.resource.data.s is int
          && request.resource.data.d is string && request.resource.data.d.size() <= 900000
          && request.resource.data.h is string && request.resource.data.h.size() <= 1000;
      }
      allow get: if maa();
      allow create, update: if maa() && rigtig();
    }
  }
}
```

## Når du ændrer noget

1. Ret filen.
2. Giv `VERSION` øverst i `sw.js` i spillets mappe en ny værdi. Ellers ser spillerne stadig den gamle udgave.
3. Er der kommet en ny fil, så skriv den på listen `FILES` i `sw.js`. Er det en fil i `js/`, skal den også stå nederst i `index.html`.

## Det må ikke ændres

- **Navne på det, der gemmes i browseren.** Obbys navne begynder med `himmelhop.`, Målstorms hedder `maalstorm`, og Snetoppens begynder med `snetoppen-`. Koden til Gem online ligger under `spil-online`. Det samme gælder de korte navne inde i det gemte, fx `state.sq`. Ændres de, mister spillerne det, de har gemt.
- **Navnet `SAM` i Snetoppen.** Det bruges også som `window.SAM` til at se, om man er gæst i en andens spil.
- **Beskederne mellem skærmene i multiplayer.** Ændres de, kan nye og gamle udgaver ikke spille sammen.

Alt her er offentligt. Skriv derfor aldrig rigtige navne eller andre private oplysninger i filerne.
