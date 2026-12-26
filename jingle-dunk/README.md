# Jingle Dunk website

A Christmas party game for phones: basketball, survival, hide and seek, and hide and seek in the dark. Players need no account: they open the link, share a four-letter code and play.
The pages and the player connection both run on Cloudflare's free Workers plan.

## Put it online (use a computer, not a phone)

You need a free account on github.com and one on cloudflare.com.

**1. Upload the game to GitHub**
1. Unzip `jingle-dunk-website.zip`.
2. On github.com, choose **New repository**, name it `jingle-dunk`, and create it.
3. Choose **uploading an existing file**. Open the unzipped folder, select everything *inside* it (`public`, `src`, `package.json`, `wrangler.jsonc`...) and drag it in.
4. Wait until all files are listed, then choose **Commit changes**.

**2. Connect it to Cloudflare**
1. On dash.cloudflare.com, go to **Workers & Pages** and choose **Create application**.
2. Choose **Get started** next to **Import a repository**, connect GitHub, and pick `jingle-dunk`.
3. Keep the project name `jingle-dunk` (it must match the name in `wrangler.jsonc`). Leave the build command empty and the deploy command as `npx wrangler deploy`.
4. Choose **Save and Deploy**. You get an address like `https://jingle-dunk.YOUR-NAME.workers.dev`.

**3. Check it**
1. Open your address with `/health` at the end. It should say **ok**.
2. Open the address on two phones, with one on mobile data. Create a room on one and join with the code on the other.

### Without GitHub
With Node.js 22.19 or later on your computer, open a terminal in this folder and run `npm install`, then `npx wrangler login`, then `npx wrangler deploy`.

## The free allowance

- Cloudflare allows 100,000 requests a day on the free plan and counts 20 game messages as one request. That is roughly 100 full 3 vs 3 matches a day with six real players, 60 full 5 vs 5 or survival matches with ten, or 50 full hide and seek games with eight. Bots do not count. It resets every day.
- If the allowance is used up, online play stops until it resets. The page and practice against bots keep working. The free plan does not bill you.
- Opening the page costs nothing from this allowance.

## Good to know

- The public list shows room codes and the names players type. Names are not moderated and there is no chat. Whoever creates a room can untick **Show in open games**. A hidden room can still be joined by anyone who has, or guesses, its code.
- Names and matches are not kept. The public list holds a room's entry only while the room is open, or for a few minutes after a crash.
- To install a new version, unzip it, open the folder that holds `wrangler.jsonc` on GitHub, choose **Add file**, **Upload files**, and drag in the new `public` and `src` folders. Files with the same name are replaced.
- When you change a file on GitHub, Cloudflare updates the site by itself. That interrupts running matches, so do it when nobody is playing.
- The preview picture for shared links uses the address `jingle-dunk.pancake1.workers.dev`. If the address changes, update it in `public/index.html`.
- You can add your own domain in Cloudflare under the project's **Settings**.

## What is where

- `public/`: the game. `js/sim.js` has the rules and all character numbers, `js/models.js` the characters, `js/arena.js` the places, `js/audio.js` the music and sounds.
- `src/room.js`: one room. `src/lobby.js`: the public list. `wrangler.jsonc`: Cloudflare settings.
- `npm start` runs everything on your computer.

Uses three.js (MIT) and the fonts Titan One and Nunito (SIL Open Font License).
