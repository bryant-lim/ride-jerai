# Ride Jerai

Ride the real 12 km road up Gunung Jerai, Kedah, on a Bluetooth smart trainer such as the Magene T200. English and Bahasa Melayu.

Based on [Lumba Jerai](https://github.com/bryant-lim/lumba-jerai), and its driving modes are still here.

## Riding with a trainer

1. Open the page in Chrome or Edge on a computer, or Chrome on Android. Safari and Firefox have no Web Bluetooth.
2. Close other apps that use the trainer (Zwift, OneLap, Magene Utility). Turn the pedals to wake it.
3. Choose **Bike**, tap **Connect trainer** and pick the trainer. Do not pair it in the system's Bluetooth settings.
4. Set your weight and your bike's, then tap **Ride**.

Your watts, weight and the slope set the speed. The trainer gets the slope of the road once a second, from -10% to 15%, which is the most a T200 can simulate. About 560 m of the road is steeper. **Slope you feel** softens the resistance without changing the speed on screen.

Without a trainer, hold W (or Go on a phone) to try a ride at 200 W. Test rides are not saved as best times.

## Running it

There is nothing to build. Start a static web server in this folder (`python3 -m http.server`) and open http://localhost:8000. Bluetooth works only on `localhost` or over HTTPS.

## Where things are

- `js/trainer.js`: Bluetooth, using the Fitness Machine Service (FTMS)
- `js/ride.js`: watts to speed
- `js/bike.js`: the bike and rider

## What needs the internet

- three.js from cdn.jsdelivr.net and the Figtree font from Google Fonts
- Live weather from api.open-meteo.com. Without it the game uses the forecast saved in `data/weather.json`, then typical weather for the month.
- Radio Klasik from RTM's public stream. The address is in `js/radio.js`.

## Credits

- Car body: ["Bezza Perodua Sedan"](https://sketchfab.com/3d-models/bezza-perodua-sedan-fa38fcdd8b9f488588e96d4347bb99ac) by sofeaaas27, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified: wheels cut out, surface smoothed and simplified, colours, glass and lamps added.
- Road and buildings: © OpenStreetMap contributors, via Overture Maps
- Elevation: Mapzen terrain tiles (SRTM)
- Weather: Open-Meteo

Unofficial fan project, not affiliated with Perodua, Tesla or RTM.
