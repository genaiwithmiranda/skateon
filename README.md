# Skateön

Ett skatespel i 3D för små barn. Man åker fritt på en svensk sommarö och kan stanna hos fem djur som har små uppdrag: räkna, bokstäver, färger, rim och trafikljus.

**Spela:** https://genaiwithmiranda.github.io/skateon/

- Tryck eller håll fingret dit du vill åka. Den gula knappen hoppar.
- På dator: piltangenter och mellanslag.
- Allt sparas bara i den egna webbläsaren. Inget skickas någonstans.

## Köra lokalt

```bash
node tools/server.mjs
```

Öppna sedan http://localhost:4173. Fysiken testas med `node tests/fysik.mjs`.

Spelet använder [three.js](https://threejs.org) (MIT) och typsnitten Bowlby One och Figtree (SIL Open Font License).
