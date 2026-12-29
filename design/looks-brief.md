# Ten worlds for Storage Share

You're building one of ten completely different looks for the same app. The person who owns it will flip through all ten and pick. They've turned down three versions so far:

1. Mostly black and gray: boring.
2. A folder and a rainbow slider on plain boxes: "actually just so bad".
3. Dark navy page with a snowy panel, colored group cards and slider rows: "the worst UI I have ever seen in my life".

All three were the same dashboard: four boxes, rows of names, thin bars, small text. A theme painted onto that is the thing to avoid. What they asked for now: "just be creative", "go above and beyond", "cool animations". They love AnyGPU, their own app, whose best trait is one big thing first and almost no clutter. They make Roblox videos, and they like colorful, playful things that react when you touch them.

## The app

Your friends' empty disk space shows up as a drive on your computer. You drag in a file, it goes to two friends' PCs, and then you can delete your copy. You also lend your own space out. It's a desktop app window for Mac and Windows.

What has to be there. They asked for the screen split in four, and these spots are fixed:

- **Top left:** this computer, its drives, how full each one is, and **Request Storage** when one is almost full. That gives a code to send to a friend.
- **Top right:** your groups (each has a color) and the friends in them: how much of their space you've used, and whether their PC is on.
- **Bottom left:** your files. Point at one to see which two friends have it. One is still sending. One still has its original on this computer, with **Delete Original**.
- **Bottom right:** the space you give. Change how much each friend gets, and make a code.
- Somewhere small: **Enter a Code**.

Four spots means where things live, not four boxes. Your world should be one connected place with those things in those corners. Files should visibly travel from the bottom left to the friends in the top right.

## The rules

- **One idea, all the way.** Everything on screen belongs to your world. Don't mix in a second theme, and don't fall back to cards, rows and progress bars. If someone could swap your world for another one without rebuilding the layout, start over.
- **The world does the work.** How full a drive is, who's off, what's sending, how much you give: you should be able to see all of it with the words covered up.
- **It's alive.** Real motion with weight: springs, squash, gravity, follow-through. Things idle a little, look at the mouse, and react when touched. Sending a file is the star: make that moment something people would film. The five to make great: opening the app (about 2 seconds, once), sending a file, a friend's PC shutting off and coming back, asking for storage and a friend saying yes, and changing how much you give by dragging something physical.
- **Beautiful when it stands still, too.** Strong composition, a palette you chose on purpose (yours is suggested below), good light, depth. No stock looks: no purple gradients, glass cards, neon on black, floating blobs, emoji, or clip art.
- **Few words, plain ones.** Short casual labels, sentence case, 14px or bigger, always readable on what's behind them (4.5 to 1). Buttons look like buttons in your world. Sizes like "126 of 200 GB" show up near the thing, or when you point at it. Don't show everything at once.
- **It really works.** Use `core` (below) for all state, so every button does its job, and everything you can drag also has a keyboard way (real `<button>` and `<input type="range">` elements on top of the scene are the easy way). Visible focus. With reduced motion, skip the travel and shake but still show the result.
- **Fits.** Good at 1440x900, 1100x700 and 1920x1080, no scrollbars, nothing overlapping. Redraw on resize.
- **Runs smoothly.** 60 frames a second on an Apple M3. Pixel ratio capped at 2. Use instancing for lots of things, and stop drawing when the page is hidden.

## The parts you have

Make your look in `ui/looks/<name>/` as `index.html` plus whatever `.js` and `.css` files help. Plain HTML, CSS and JavaScript modules, no build step. Write only in your own folder.

```html
<script src="../../sample.js"></script>
<script src="../core.js"></script>
<script type="importmap">{ "imports": { "three": "../vendor/three.module.js", "three/addons/": "../vendor/jsm/", "rapier": "../vendor/rapier.js" } }</script>
<script type="module" src="main.js"></script>
```

- **`core`** (`ui/looks/core.js`, read all of it, it's short) holds the state and does every action. Draw from it, call it, and listen to it. Never copy its numbers. Things can also be triggered from outside your page by `core.demo.send()`, `core.demo.power()`, `core.demo.ask()` and `core.demo.yes()`, so always animate from `core.on(...)` events and not from your own clicks. The file already on its way finishes a few seconds after opening.
- **Three.js 0.187** with its addons (postprocessing, shaders, geometries, environments, controls and more), and **Rapier** physics (`import RAPIER from "rapier"; await RAPIER.init()`). Both optional. Raw WebGL, canvas, SVG and CSS are just as good if they suit your world better.
- **Fonts** in `../vendor/fonts/`: `lilita-one` (chunky, playful), `unbounded` (wide, variable 200 to 900), `space-grotesk` (variable), `schibsted-grotesk` (variable), and `../../fonts/outfit-400/500/600.woff2`. System fonts are fine too.
- Everything you see gets made in code: geometry, shaders, canvas textures. No image files, no internet, no downloads, no installs. Sound is off.
- Text a person typed (names, group names) goes in with `textContent`, never `innerHTML`.

## Looking at your work

The app is already being served at http://localhost:4790/. Take pictures with:

```
S=/private/tmp/claude-501/s/234255258357/scratchpad
node $S/shot.mjs <name>                                                   # one picture
node $S/shot.mjs <name> --do "core.demo.send()" --film 9 --every 350      # a film strip of an animation
node $S/shot.mjs <name> --drag "900,700>1200,700" --ms 1200 --film 6      # drag with a real mouse
node $S/shot.mjs <name> --size 1100x700 --out small
node $S/shot.mjs <name> --crop 0,0,720,450 --out corner                   # zoom in on part of it
```

It prints where the picture is, any errors, and how long each frame takes. Then open the picture with Read. Only three can run at once and other people are using it too, so it may wait. Use only this tool to run a browser, and don't start servers. Put scratch files in `$S/looks/<name>/`.

Work like this: get the whole world on screen early, look, and be hard on it. Would a stranger say "whoa"? Then fix the ugliest thing, look again, and repeat at least five times. Film every one of the five big moments and check that the motion reads. Look at details zoomed in. Finish by checking all three sizes, `--calm`, and that there are no errors.

## Limits

- Don't use git. Don't touch files outside your folder, except scratch files.
- Don't browse the web, and never GitHub.
- Don't start more agents.

When you're done, reply with four short lines: what it looks like, the best moment in it, how to play with it (what to drag or click), and anything that's still weak or broken. Be honest about the last one.
