# TD-04 · Bolo, the chai coaster

Manestream library site, **Teardown remix** track. A satirical launch page for a sheesham-wood
"AI" chai coaster that does not exist, "designed by" Halla Studio (TD-03), which does not exist
either. Every claim, review and name on the page is invented sample content.

**Built from:** the Oryzo teardown study (`reverse-engineered/oryzo/`). Every section, the three.js
coaster and its scroll poses, the loader rings that turn into the two Os, the wearable photo wall,
the thermal desk, the flip coin, the microscope, the model picker and the footer swirl are
unchanged. Only the dress changed: palette, type, material, copy, image slots and meta.

## What changed

| | Teardown study | TD-04 Bolo |
| --- | --- | --- |
| Palette | espresso brown, cream, orange, olive | cardamom black `#0c1612`, milk `#f8eedb`, sindoor red `#d9361f`, coral `#ff6a4d`, indigo slate `#2f4a5c` |
| Sans | Inter Tight | Sora |
| Magazine serif | Literata | Newsreader |
| Mono | DM Mono | JetBrains Mono |
| 3D coaster | cork texture | oiled sheesham texture, "BOLO" debossed |
| Hero word | five letters, two Os | BOLO, still two Os for the loader rings |
| Footer swirl | coffee beans | green cardamom pods |
| AI hand | light skin tones | warm brown skin tones |
| Jokes | coffee, bikini, Hollywood, GPUs, ancient Greece | chai, saree, Bollywood, ₹999 phone, Harappa to the Mughals |
| Copy | US product launch | Indian tea stall humour, +91 demo phone |

## Run it

```
python3 -m http.server 8080
```

`npm install && npm run build` writes `dist/` with three.js r159, GSAP (with ScrollTrigger and
SplitText), Lenis and the fonts copied from npm. The local `vendor/` and `fonts/` folders hold the
same files, so the page also runs without a build.

## Deploy

Vercel project `ms-td-04-bolo`, repo `td-04-bolo`, root `.`, build `npm run build`, output `dist`,
protection off.

## Rules it follows

- noindex, one H1, own title, meta and OG tags.
- Fonts self-hosted from Fontsource. Libraries vendored, so no CDN calls.
- Reduced-motion and no-JS paths kept from the study build. No WebGL falls back to the page without the 3D coaster.
- Demo phone: +91 98200 12345. Emails are placeholders.
- Status: **waiting-asset**. Images are labelled blocks until the scenes in IMAGES.md are made.
