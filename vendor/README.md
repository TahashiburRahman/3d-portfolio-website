# Vendored runtime libraries

No network fetches or npm install are needed to run this website.

- `three.module.min.js`: Three.js 0.170.0, MIT; see `THREE-LICENSE.txt`.
- `OrbitControls.js`: Three.js 0.170.0 examples, MIT. Its only change is replacing the bare `three` import with the adjacent local `./three.module.min.js` path.
- `gsap.min.js`: GSAP 3.12.5; see `GSAP-LICENSE.txt` and its preserved source header.

Source packages: https://unpkg.com/three@0.170.0/ and https://unpkg.com/gsap@3.12.5/.
