# Kayuh

Ride real roads from home on a Bluetooth smart trainer such as the Magene T200. Four routes:

- **Gunung Jerai**, Kedah: 5 km of flat road, then the real 12 km climb to 1,177 m.
- **Wang Kelian**, Perlis: from Kaki Bukit over the hill to the Thai border and back, 23.8 km and about 480 m up, or only one way.
- **Cameron Highlands**, Perak to Pahang: 59 km and about 1,600 m up from Ipoh through Simpang Pulai to the highland farms, or only the lower or upper half.
- **Lojing**, Kelantan: 77.5 km and about 2,310 m up from Gua Musang into the highlands, or only the first half, the second half or the last climb.
- **Datai - Langkawi**: from Kuala Muda past the harbour to the rainforest at Datai Bay and back the same way, 53 km and about 605 m up, or one way: Kuala Muda to Datai or Datai to Kuala Muda, 26.4 km each.
- **Batu Arang**, Selangor: 40.8 km and about 240 m up from Ijok past Fruit Valley and Monkey Valley to the old coal town, both ways round, and the 6.7 km dead-flat straight as a ride of its own.
- **Fraser's Hill**, Selangor and Pahang: 36.6 km from Kuala Kubu Bharu, past the Selangor Dam lake and The Gap, to the clock tower.
- **Hulu Langat Series**, Selangor and Negeri Sembilan: Bukit Hantu, Genting Perez, Kongkoi, Chennah and back. 11 rides on two roads:
  - **Hantu – Perez – Kongkoi**: 37 km of rolling rainforest road from Batu 14 Hulu Langat over Bukit Hantu and Genting Perez to Kampung Kongkoi, one way, the other way, or one climb.
  - **Kongkoi – Chennah – Perez**: from Kampung Kongkoi to Kampung Chennah, round through Kampung Puom to Kongkoi again (27 km), then 13 km over the hills to Genting Perez.
- **Genting Sempah**, Selangor: the old Jalan Gombak through the forest, 15.4 km and 495 m up from Hospital Orang Asli to the overhead bridge, or only the steepest last 3.6 km. The road then goes on to **Janda Baik**, Pahang: down the old Bentong road, round the villages and back over the pass, 58.5 km and 954 m up in all, or the climb, the loop or the way there as rides of their own.
- **Dragon Back**, Selangor: a 19.4 km loop round Bukit Cerakah from Puncak Alam, or only the 5.3 km of short, steep hills in the middle. Both can be ridden in reverse.
- **Putrajaya**: a 27.1 km loop on wide town roads through Cyberjaya and Putrajaya, past Putrajaya Lake and over Bukit Bangang, or an easy recovery ride on the gentle first 15 km.
- **Sekinchan**: a flat 21.6 km ride from the beach through the paddy fields and back to the sea, or only the 16 km paddy loop.

Based on [Lumba Jerai](https://github.com/bryant-lim/lumba-jerai), a driving game on the Jerai road.

**Bike** rides a stage against the clock. **Free roam** has no finish line: start anywhere, up or down, and press R or **Turn** to turn around.

## Riding with a trainer

1. Open the page in Chrome or Edge on a computer, or Chrome on Android. Safari and Firefox have no Web Bluetooth. On iPhone or iPad, use the free [Bluefy](https://apps.apple.com/app/id1492822055) browser (tested with the Magene T200 and Elite Suito).

   Trainers that have worked in real rides: Magene T200, Thinkrider X2, Garmin Tacx NEO 2 and NEO 2T, Wahoo KICKR, Elite Suito and Elite Drivo 1. Older KICKRs without the standard trainer service are controlled through Wahoo's own messages (`js/wahoo.js`), not yet tried on a real one.
2. Close other apps that use the trainer (Zwift, OneLap, Magene Utility). Turn the pedals to wake it.
3. The first screen asks for your trainer: tap **Connect** beside **Smart trainer** and pick it, or skip. Do not pair it in the system's Bluetooth settings. Then choose the route and the ride.
4. **Sensors** are optional: heart rate, cadence and a power meter, over Bluetooth. ANT+ sensors are not supported. A cadence sensor or power meter replaces the trainer's own reading. If it drops out, the trainer's reading is used until it is back. A power meter also works without a trainer, but then nothing changes the resistance. The riding panel always shows heart rate, with a dash until a strap is heard.
5. **Settings** opens on **General**: the trainer and sensors, the slope you feel, the size of the ride screen, the countdown (10, 5 or 3 seconds), coach, music, sound effects, volume, time and weather, and graphics quality. **My profile** holds your rider name, weight, FTP (your power zone then shows beside your watts, and the time in each zone after the ride), your bike's weight and colour, and Strava. **Version** shows the version number and what is in it (`VERSIONS` in `js/ui.js`), with older versions folded below. **My rides**, beside Settings, lists your past rides. **Select route** takes you back to the routes. Then tap **Ride solo**.
6. Press **Start** when you are ready. The countdown runs, then the clock starts.

The rider waits with one foot down, gets on when you push off, and shows when you push hard: on the flat they get low over the bars, uphill they stand on the pedals. They also stand now and then to grind up a steep ramp at low cadence. A message and a chime come 250 m before each climb. Stop pedalling and the bike coasts; at about 5 km/h the rider brakes at once and steps down onto one foot until you pedal again. That is only for show.

**Climbs.** From 250 m before a climb until its top, a strip shows the next 800 m in blocks of 100 m, coloured and numbered by slope: green under 3%, yellow under 6%, orange under 9%, red under 12%, dark red above, grey downhill. Over it are the totals of that climb alone: metres of climbing, length, average slope, and how far to the top. It always shows the real slope of the road, whatever **Slope** is set to. A climb counts from 12 m of climbing at 2.5% on average; it ends at a dip or after some 500 m of flat (`js/grade.js`).

**Difficulty.** Each ride has 1 to 5 stars, from its climbing, its distance and how much of it is steeper than 8%. The formula is in `js/routes.js`, beside the routes.

Your watts, weight and the slope set the speed. The trainer gets the slope of the road once a second, from -10% to 15%, which is the most a T200 can simulate. About 560 m of the road is steeper. **Slope you feel** softens the resistance without changing the speed on screen. Change it any time while riding with S or **Slope**.

**End ride** (E, or in the pause menu) stops early and shows a summary, then asks whether to send the ride to Strava. The front light comes on by itself in the dark, rain and fog, with a blinking red light at the back.

**Photo shoot:** after every ride the game takes four photos of your rider where you stopped, with your time, distance, climbing and power on them. A group ride also gets a photo of everyone with the leaderboard. Pick one, then share or save it. The photos are made in your browser and go nowhere until you share them.

**Ride file:** the ride is noted once a second and kept in the browser every 10 seconds, so a closed page loses little. Save it from the result card or from **My rides** as a `.fit` file, then upload that to Strava. It is marked as a virtual ride, with the real road's position and height, your watts, cadence, heart rate and calories (worked out from your watts). Pauses are left out of the ride time. The last 5 rides are kept.

**After a reload** browsers drop every Bluetooth connection. The page remembers your devices: tap **Connect** and only that one is listed. In Chrome and Edge, `chrome://flags/#enable-web-bluetooth-new-permissions-backend` lets it reconnect by itself. Reloading during a ride asks first.

**Other tabs:** on a computer the ride goes on when you switch to another tab or cover the window, and the tab's title shows your watts and speed. Phones may put a hidden page to sleep. Only **Pause** pauses.

**No trainer connected yet?** The start page of the ride has the connect buttons too. The ride starts only once a trainer or a power meter is connected. A group does not wait: whoever connects late sets off from the start line.

**Full ride** starts 5 km north of the climb. It follows the line of Federal Route 1 from OpenStreetMap, at 6 to 12 m above sea level until the last 500 m, which rise to the foot of the climb at 21 m. The heights are smoothed elevation data. The road surface, its two-lane width, the trees and the street lamps there are made up, not surveyed. **Full climb** starts at the foot of the mountain.

**Fraser's Hill** is the road from Kuala Kubu Bharu past the Selangor Dam lake and The Gap to the clock tower (Federal Routes 55 and 56 from OpenStreetMap), 36.6 km with 1,145 m of climbing. Heights are from a bike computer's own file of a ride up and down it; a survey puts the hilltop about 70 m higher. 5 climbs are timed on the way. The lake outline and buildings near the road are from OpenStreetMap, the hills from the AWS terrain tiles. The clock tower stands in its real place, but its look follows a photo, not measurements.

**Dragon Back** is a closed loop, ridden anticlockwise, or clockwise in reverse: Persiaran Mokhtar Dahari (B49), Jalan Bukit Cerakah (1210 and B1), Jalan Bukit Cerakah 2, Jalan Paip and back up Persiaran Mokhtar Dahari, on the line from OpenStreetMap. The full loop climbs 219 m either way, and the Dragon Back stretch 99 m, or 100 m in reverse. Heights are from a bike computer's own file of a real ride, with the drift of its altimeter over the loop taken out and its 6 s delay corrected; the height above sea level is matched to survey data and may be a few metres off. 10 climbs are timed on the way, 5 in each direction. The start and finish lines are 130 m apart. Where the real road has two carriageways the game shows one two-lane road, and most buildings of the towns are not there.

**Putrajaya** is a closed loop, ridden one way: Persiaran APEC, Persiaran Multimedia, Persiaran Tasik and Persiaran Rimba Permai in Cyberjaya, a short piece of the Damansara–Puchong Highway, then Persiaran Selatan, Persiaran Timur and Persiaran Utara round Putrajaya, on the lines from OpenStreetMap. The full loop climbs 224 m and the first 15 km 90 m; the top is Bukit Bangang at 75 m. Heights to km 17 are from a bike computer's own file of a real ride, its slow drift set right with the Copernicus survey; after that its altimeter failed, so they are from the survey alone, smoothed, and short hills there may be a little gentler than the real ones. A made-up bend joins the end of the loop to its start. The lake outline and buildings near the road are from OpenStreetMap, the hills from the AWS terrain tiles; where a building's height is not mapped it is a guess from its kind and size. The other carriageway, the flyovers and the raised railway with its station are from OpenStreetMap too. The heights of two apartment blocks near km 18.6 are judged from photos, and so is the look of the kerbs, palms, hedges, lamps and the convention centre on its hill; where no photo was at hand, Persiaran Timur and Persiaran Utara are taken to look like Bukit Bangang. 6 climbs are timed on it.

**Wang Kelian** follows roads R13 and R15 from Kaki Bukit to the border, and comes back over the same road. The line and the buildings are from OpenStreetMap. Heights are blended from the Copernicus and SRTM surveys and a course file, with slopes over 16 % shaved off. The police station, the top of the climb, the petrol station, the park entrance and the border post are drawn by the game.

**Cameron Highlands** follows the road from Ipoh to Blue Valley (roads 1 and 185). The line, the other carriageway, the buildings and the rock shed are from OpenStreetMap. Heights are blended from the Copernicus and SRTM surveys and two course files, and slopes over 11 % left by survey bumps are shaved off. The greenhouses are placed by the game.

**Lojing** follows road 185 from its junction near Kuala Betis, and the old road through Lojing town on the last climb. The line, the other carriageway and the bridges are from OpenStreetMap. Heights are blended from the Copernicus and SRTM surveys and a course file: bridges run level from bank to bank, and slopes over 12 % are shaved off. The start, the house at Pos Blau, the farms and the finish are drawn by the game.

**Datai - Langkawi** follows Routes 115, 114, 113 and 161 in Langkawi. The line, the bridges, the rock tunnel at Temurun and the map buildings are from OpenStreetMap; the ground is from open height surveys, and the road heights were checked against measured rides. The places beside the road were built after photos, without any brand, hotel or company name.

**Batu Arang** starts on Route 54 in Ijok, turns round at the traffic lights, and follows Jalan Saga, the roads through Bestari Jaya and B111 to the main road again. The reverse ride ends where the long flat ends, because the last 5 km would be against the traffic. The line, the buildings and the second carriageway are from OpenStreetMap. Heights are from two bike computers and the Copernicus survey. The shops, petrol stations, temples, the mosque fence, the roundabout and the creepers are drawn by the game, with general words on the signs.

**Genting Sempah** follows Jalan Gombak (road 68) from just before Hospital Orang Asli Gombak to the top of the pass. The line, the buildings and the two bridges over the road are from OpenStreetMap, checked against a real ride. Heights are from a bike computer's own file of a ride up and back down, averaged over the two ways with the altimeter's drift and its 6 s delay taken out; the level comes from survey data at the hospital. The hills are from the AWS terrain tiles. At the top the uphill lane is used, and the finish is at the first overhead bridge. The Karak Highway runs through its tunnel under the top, so it is not drawn. The start and the top follow photos of the place: the hospital's brick wall, the shop row, the yellow bars, the lay-by under the first bridge and the low second bridge. The forest road has the white lines, grass edges and steel rails seen there; the hairpin has its old mossy wall, and the turning to the temple its open lay-by with blank boards. The hospital wards, the canopy, the tables and the parked bikes are made up, without any names of firms or logos.

**Janda Baik** continues that road past the roundabout and R&R, down the old Bentong road and round the village loop. The line and the buildings are from OpenStreetMap and the heights from the AWS terrain tiles and the Copernicus survey, because the heights in the ride file were too noisy. On the way home the ride uses the same carriageway at the top of the pass; the real one is about 30 m beside it. The roundabout, the arch, the gate at Tanarimba, the surau, the police post, the eating place at the bend, the mosque and the river bridge follow photos, without company signs or phone numbers.

**Sekinchan** starts at the wishing tree on Pantai Redang, goes through Bagan Sekinchan and the town, round a loop in the rice fields (Jalan Tali Air 5, Ban 3, the main canal, Parit 4, Parit 5 and Tali Air 4) and home by the same road. Roads, buildings, water channels, orchards and the coast are from OpenStreetMap. The land there is almost level, so heights are set, not measured: about 2 m above the sea, with small humps where the road crosses a channel. How things look (the timber house, the temple gate, the aeroplane, the wishing tree) follows the real places but was modelled for the game, without any names or logos.

**Hantu – Perez – Kongkoi** follows the road's line from OpenStreetMap (B116, B19, B32 and N32). Heights are from a bike computer's own files of two rides, joined at km 15.5: one for the first part, and one that went over Genting Perez both ways for the rest. Its 6 s delay is corrected, and the height above sea level is set from survey data at the villages, so it may be a few metres off. 10 climbs on it, in both directions, are timed as you ride: the time runs on screen, and the summary lists them. They are Kayuh's own, found from the shape of the road and named after the places there, not Strava segments. Best times stay in this browser, or in your account if you sign in. Buildings near the road are from OpenStreetMap; trees, lamps, arches and road surface are made up. Changing route keeps the trainer connected.

**Kongkoi – Chennah – Perez** is made the same way (N25, N32 and the kampung road between them), with 10 timed climbs. Its last 13 km are the same road as Perez to Kongkoi on the route above.

Each route is one entry in `js/routes.js` with two data files: the road, and the ground around it.

## Riding with friends

Choose a route, tap **Group ride** beside **Ride solo**, create a room and send the code or the invite link. Up to 6 riders, each on their own trainer. The host picks the stage, the time and the weather, brings everyone to the start line and presses **Start**; one clock then runs for all. In **Free roam**, friends can join at any time.

- **Plan for later** makes a link for a date and time. It shows friends a countdown, and the room opens an hour before the start. The host's page opens it by itself, if it is open; friends go in by themselves too. The host can also go in earlier. At the planned time the ride starts by itself, unless the host holds it. **Invite friends** sends the time, route and distance with the link. If the host has not come by the start time, a friend can open the room. There is no server for this: the plan is in the link (`js/plan.js`).
- Nothing in a room can end your ride. If the host leaves, or your connection stays down for 5 minutes, you ride on alone and still get your time, ride file and Strava upload.
- Everyone rides in the kit from their own profile. **Change my kit** in the room opens the colours, and the others see the change straight away.
- After the ride everyone sees the same leaderboard with total times. It fills in as the others arrive. In free roam, which has no finish, the longest distance leads.
- A group ride does not pause. If your trainer drops out you roll to a stop while the others ride on.
- Riders pass through each other, and there is no drafting.
- Browsers connect straight to each other (WebRTC). The host's browser is the hub, so its page must stay open, and on a phone in front. PeerJS's free public server introduces the browsers to each other; no ride data goes through it. To use your own server, change `OPT` in `js/net.js`.
- Some networks, mostly mobile data, refuse direct connections. The PeerJS library then tries PeerJS's shared relay servers, which come with no guarantee.
- Friends see your rider name, colour, watts and cadence, and their devices can see your internet address. Your weight and heart rate are not sent.
- Each browser reports its own time and watts, so rooms are for friends, not for prizes.
- To test locally, run a PeerServer on port 9777 and open the game from `localhost` with `?peer=9777`.

## Running it

There is nothing to build. Start a static web server in this folder (`python3 -m http.server`) and open http://localhost:8000. Bluetooth works only on `localhost` or over HTTPS.

## Where things are

- `js/trainer.js`: Bluetooth, using the Fitness Machine Service (FTMS)
- `js/trace.js`: the technical log of a trainer's connection, sent by `js/live.js` unless the rider turns it off, kept for 30 days and shown on `visitors.html`
- `js/ant.js`: **beta**, a smart trainer over ANT+ (FE-C), through an ANT+ USB stick and WebUSB. Extra hardware is needed: the stick, and on Windows its WinUSB driver. The ANT+ network key is not in this repo: `worker/live` hands it out when the secret `ANT_KEY` is set, and without it the option stays hidden. Not yet tested on a real stick
- `js/fec.js`: the messages of Tacx trainers without FTMS, such as the NEO 2 and NEO 2T, or with one that takes no slopes (ANT+ FE-C over Tacx's own Bluetooth service)
- `js/elite.js`: the brake level of the first Elite Drivo, which has no FTMS. Written from how [QDomyos-Zwift](https://github.com/cagnulein/qdomyos-zwift) talks to it; the scale from slope to brake is not yet tuned on a real one
- `js/sensors.js`: heart rate, cadence and power meters over Bluetooth
- `js/ride.js`: watts to speed
- `js/clock.js`: timers that keep going in a hidden tab
- `js/net.js`: rooms
- `js/riders.js`: the other riders in a room
- `js/log.js`: the ride record and the FIT file
- `js/bike.js`: the bike
- `js/rider.js`: the rider, shaped by the tools in `js/sculpt.js`
- `js/gear.js`: the helmet, shoes and sunglasses
- `js/body.js`: the face, ears and hands
- `js/colours.js`: the parts a rider can colour, and the colours on offer
- `data/road.json`: the road. Distances count from the foot of the climb, so the flat part is negative.

## What needs the internet

- three.js from cdn.jsdelivr.net and the Figtree font from Google Fonts
- Live weather from api.open-meteo.com. Without it the game uses the forecast saved in `data/weather.json`, then typical weather for the month.
- Rooms: `0.peerjs.com` for introductions, plus Google's STUN server and PeerJS's relays. Only used after someone creates or joins a room.
- Ride coach: 20 spoken lines in Malaysian English, Malay and Cantonese, in `audio/coach`. The voice was generated with ElevenLabs. The menu music (`audio/menu.mp3`) and the three drone views behind the start page (`img/fraser.webp`, `perez.webp` and `jerai.webp`, with the `-night` ones made from them) were generated there too; they show imagined scenes in the style of each place, not photos of it. The lines and when each may be heard are in `js/coach.js`.

## Sign in with Google (optional)

Riders can sign in with the person icon in the top bar of the first screens, or carry on as a guest. Signed in, their settings, best times and last 300 rides follow them to any device. Guests keep everything in their own browser. The server is `worker/account/account.js`, a Cloudflare Worker with a D1 database. Until it is set up, the game shows no sign-in.

1. **Google:** in the OAuth client (type *Web application*), add `https://kayuh.app` under *Authorized JavaScript origins*. No redirect address and no client secret are needed.
2. **Cloudflare:** put the client ID (public) in `worker/account/wrangler.toml`. Then, in the `worker/account` folder:

   ```bash
   npx wrangler deploy
   ```

   For a new database, first run `npx wrangler d1 create kayuh`, put its ID in the same file, and run `npx wrangler d1 execute kayuh --remote --file schema.sql`. For a database from before version 1.1.4, run `schema.sql` again (it only adds what is missing) and then `early.sql`, once, before the deploy.

   The first 100 riders who sign in and save 10 km or more of riding in total become early adopters, with a number, a badge in **My profile** and a gold jersey. The numbers are in the table `early` and only the Worker writes them. In a group ride, each browser asks the Worker if a gold jersey is real before showing it.

No email address is stored. A rider can delete everything online in **Settings**, **My profile**.

## The old address

Kayuh moved from `kayuh.aidaya.my` to `kayuh.app` in version 1.4.1. `worker/move` answers at the old address: it carries the rides and settings a browser kept there to the new address and sends the rider on, invite links included. Deploy it with `npx wrangler deploy` in `worker/move`. The DNS record of the old address must stay, proxied.

## Visitor numbers (private)

`visitors.html` shows who is here and riding now, and visits, rides, riding time, routes, rooms, group rides, devices and trainer models per day. Only the account named as `OWNER` in `worker/account/wrangler.toml` can open the numbers; signed in, it also gets a link in **Settings**, **My profile**. The game (`js/live.js`) tells a small Cloudflare Worker, `worker/live/live.js`, that it is open. That Worker keeps only sums: no names, no IDs, no addresses. Deploy `worker/live` first, then `worker/account`, each with `npx wrangler deploy`.

## Automatic upload to Strava

The game works without this. To turn it on, set up the small server in `worker/` once. It keeps the app's secret out of the public page. The rider's Strava access stays in an encrypted cookie in their browser.

1. **Strava:** create an app at [strava.com/settings/api](https://www.strava.com/settings/api). Set *Authorization Callback Domain* to `kayuh.app`. Strava asks for a paid subscription to use its API, and a new app may only let its owner connect at first.
2. **Cloudflare:** `kayuh.app` must be proxied (orange cloud). Then, in the `worker` folder:

   ```bash
   npx wrangler login
   ```
   ```bash
   npx wrangler deploy
   ```
   ```bash
   npx wrangler secret put STRAVA_CLIENT_ID
   ```
   ```bash
   npx wrangler secret put STRAVA_CLIENT_SECRET
   ```
3. **Connect with Strava** appears in the **My profile** tab of Settings for everyone. Strava limits how many riders an app may connect; the **i** beside it says so and explains how to upload the ride file by hand.

**Webhook:** once a day (the cron in `worker/wrangler.toml`) the server makes sure Strava's webhook points at it, and creates it if it is missing. Strava then tells it when a rider removes Kayuh on Strava's side. It notes a scrambled rider number in the table `strava_left`, and that rider's next visit deletes the cookie. News about activities is ignored. An upload is checked on at most 7 times, further and further apart.

Never put the client secret in a file in this repository.

## Credits

- Road and buildings: © OpenStreetMap contributors, via Overture Maps
- Elevation: Mapzen terrain tiles (SRTM)
- Road heights on part of Putrajaya: Copernicus DEM GLO-30. © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved
- Weather: Open-Meteo

Unofficial fan project, not affiliated with Magene or Strava.

## Copyright

© 2026-2027 Bryant Lim. All rights reserved. This is not an open source project. See [LICENSE](LICENSE), which also lists the third-party parts that keep their own licences.
