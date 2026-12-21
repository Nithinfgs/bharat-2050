# BHARAT 2050 · Coimbatore, Tamil Nadu

Explore a 3D model of Coimbatore and compare how water, transport, energy and tree cover could change by 2050.

[![Download BHARAT 2050 for offline use](previews/download.svg)](https://github.com/Nithinfgs/bharat-2050/releases/latest/download/Bharat-2050.html)

**[Download the offline simulator](https://github.com/Nithinfgs/bharat-2050/releases/latest/download/Bharat-2050.html)** · One HTML file, about 18 MB

Open **Bharat-2050.html** in desktop Chrome. The file includes the city, maps, simulation engine and Decision Lab. After downloading, you can disconnect from the internet. No account, server, package installation or API key is needed.

![BHARAT 2050 showing Valankulam and Coimbatore Junction](previews/Coimbatore.jpg)

## Try a comparison

1. Select **Compare** to see two plans in 2050. Drag the centre divider to change the view.
2. Choose **Pin A to 2026** and change Plan B to **Sustainable Development**. The Change column shows B minus A.
3. Select **Layers** and try **Surface heat**. Hover over the resilience chart to compare the plans by year.

Choose **Expo tour** for a guided introduction. Press **C** in 3D city for cinematic views or **K** for timeline playback. Save your work through **Reports** before closing. The app resets on reload.

![Side-by-side city views and simulated 2050 outcomes](previews/Compare.jpg)

## Other downloads

- [Apple silicon Mac app](https://github.com/Nithinfgs/bharat-2050/releases/latest/download/Bharat-2050-macOS-arm64.zip) · Unzip and open **Bharat 2050.app**. This is a locally signed, unnotarized build. If macOS blocks it, use the HTML download above.
- [Source, embedded datasets and tests](https://github.com/Nithinfgs/bharat-2050/releases/latest/download/Bharat-2050-source.zip) · See the [build instructions](source/README.md#source-archive).
- [Release files and checksums](https://github.com/Nithinfgs/bharat-2050/releases/latest) · The full repository ZIP also includes a ready-to-run copy in **outputs/Bharat 2050.html**. The file in **source/index.html** is a build template.

## Requirements and limitations

Use a desktop browser with WebGL 2 and hardware acceleration. If navigation feels slow, choose **Settings → Graphics quality → Medium** or **Low**.

This educational model covers a 20 × 20 km study area. It uses mapped footprints and roads, with estimated building heights and illustrative street details. The results describe hypothetical scenarios and are unsuitable for operational planning or safety decisions.

See the [exhibit guide](source/README.md) for the equations, validation checks and known limitations. The [data inventory](source/README.md#data-inventory-and-credits) credits OpenStreetMap contributors, OpenFreeMap, Overture Maps, ESA WorldCover, Copernicus, WorldPop and DataMeet. Data and [third-party libraries](source/licenses) retain their respective licence terms.
