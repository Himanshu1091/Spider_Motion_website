# Dragline

**[Open the live site](https://spider-motion-website.vercel.app/)**

[![A black and red spider on its web under a full moon](preview.jpg)](https://spider-motion-website.vercel.app/)

An interactive 3D website where a spider does everything with its web. Click anything and it fires a thread, sticks to it and drags it over. Even the login card is hauled in on silk.

## Things to try

- Click **Login** or **Create an account**, then switch between the two
- Drag an empty part of the web: it stretches, then tears, and the spider comes to mend it
- Wait for a fly to get stuck, then click it
- Scroll to **Watch it spin** and the web builds itself around you
- Turn on the sound with the speaker icon in the menu

## Run it

Download the folder and open `index.html`. There is nothing to install or build, and it works offline.

## How it is made

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page and its look |
| `app.js` | Clicks, silk threads, login card and scrolling |
| `spider.js` | The 3D spider, web, fly and weather, using Three.js |
| `sound.js` | All sounds, generated in the browser |
| `icon.svg`, `icon-180.png`, `preview.jpg` | Tab icon, phone icon and link preview |
| `lib/` | A trimmed copy of Three.js and the Saira fonts |

The spider, its textures and the sounds are all generated in code. The site loads no 3D model, photo or audio files.

If `spider.js` starts using a Three.js class it did not use before, `lib/three.js` has to be rebuilt to include it.

## Good to know

- The login is a demo. Nothing typed is checked, sent or saved.
- With reduced motion turned on, the page keeps still.
- Tested in desktop Chrome.

## Credits

[Three.js](https://threejs.org) (MIT) and [Saira](https://github.com/Omnibus-Type/Saira) (SIL Open Font License). Licences are in `lib/`.
