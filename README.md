# Kayuh Jerai

Ride 5 km of flat road and then the real 12 km climb up Gunung Jerai, Kedah, on a Bluetooth smart trainer such as the Magene T200. English and Bahasa Melayu.

Based on [Lumba Jerai](https://github.com/bryant-lim/lumba-jerai), a driving game on the same road.

**Bike** rides a stage against the clock. **Free roam** has no finish line: start anywhere, up or down, and press R or **Turn** to turn around.

## Riding with a trainer

1. Open the page in Chrome or Edge on a computer, or Chrome on Android. Safari and Firefox have no Web Bluetooth.
2. Close other apps that use the trainer (Zwift, OneLap, Magene Utility). Turn the pedals to wake it.
3. Choose **Bike**, open the **Trainer** tab, tap **Connect** beside **Smart trainer** and pick it. Do not pair it in the system's Bluetooth settings.
4. **Sensors** are optional: heart rate, cadence and a power meter, over Bluetooth. Browsers cannot receive ANT+. A cadence sensor or power meter replaces the trainer's own reading. If it drops out, the trainer's reading is used until it is back. A power meter also works without a trainer, but then nothing changes the resistance. The riding panel always shows heart rate, with a dash until a strap is heard.
5. Set your weight, your bike's and the countdown (10, 5 or 3 seconds), then tap **Ride**. The trainer, heart rate and these settings are all in the **Trainer** tab.
6. Press **Start** when you are ready. The countdown runs, then the clock starts.

The rider waits with one foot down, gets on when you push off, and stands on the pedals when you sprint, surge or grind up a steep ramp at low cadence. That is only for show.

Your watts, weight and the slope set the speed. The trainer gets the slope of the road once a second, from -10% to 15%, which is the most a T200 can simulate. About 560 m of the road is steeper. **Slope you feel** softens the resistance without changing the speed on screen.

**Ride file:** the ride is noted once a second and kept in the browser every 10 seconds, so a closed page loses little. Save it from the result card or from **Your rides** in the menu as a `.fit` file, then upload that to Strava. It is marked as a virtual ride, with the real road's position and height, your watts, cadence and heart rate. Pauses are left out of the ride time. The last 5 rides are kept.

Without a trainer, hold W (or Go on a phone) to try a ride at 200 W. Test rides are not saved as best times and give no ride file.

**Full ride** starts 5 km north of the climb. It follows the line of Federal Route 1 from OpenStreetMap, at 6 to 12 m above sea level until the last 500 m, which rise to the foot of the climb at 21 m. The heights are smoothed elevation data. The road surface, its two-lane width, the trees and the street lamps there are made up, not surveyed. **Full climb** starts at the foot of the mountain.

## Running it

There is nothing to build. Start a static web server in this folder (`python3 -m http.server`) and open http://localhost:8000. Bluetooth works only on `localhost` or over HTTPS.

## Where things are

- `js/trainer.js`: Bluetooth, using the Fitness Machine Service (FTMS)
- `js/sensors.js`: heart rate, cadence and power meters over Bluetooth
- `js/ride.js`: watts to speed
- `js/log.js`: the ride record and the FIT file
- `js/bike.js`: the bike
- `js/rider.js`: the rider, shaped by the tools in `js/sculpt.js`
- `data/road.json`: the road. Distances count from the foot of the climb, so the flat part is negative.

## What needs the internet

- three.js from cdn.jsdelivr.net and the Figtree font from Google Fonts
- Live weather from api.open-meteo.com. Without it the game uses the forecast saved in `data/weather.json`, then typical weather for the month.
- Radio Klasik from RTM's public stream. The address is in `js/radio.js`.

## Automatic upload to Strava

The game works without this. To turn it on, set up the small server in `worker/` once. It keeps the app's secret out of the public page and stores nothing itself.

1. **Strava:** create an app at [strava.com/settings/api](https://www.strava.com/settings/api). Set *Authorization Callback Domain* to `kayuh-jerai.aidaya.my`. Strava asks for a paid subscription to use its API, and a new app may only let its owner connect at first.
2. **Cloudflare:** `kayuh-jerai.aidaya.my` must be proxied (orange cloud). Then, in the `worker` folder:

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
3. Reload the game. **Connect with Strava** appears in the **Trainer** tab, under heart rate.

Never put the client secret in a file in this repository.

## Credits

- Road and buildings: © OpenStreetMap contributors, via Overture Maps
- Elevation: Mapzen terrain tiles (SRTM)
- Weather: Open-Meteo

Unofficial fan project, not affiliated with Magene, Strava or RTM.
