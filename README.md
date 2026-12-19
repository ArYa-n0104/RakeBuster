# RakeBuster

A website for designing wooden export pallets and packing crates. Enter a panel's width, depth, height and load, and it works out:

- the pallet size, deck planks and runners, with a deflection check for the runner count
- the full crate, with a bill of materials and a workshop cut list
- timber in CFT and plywood in SFT, with wastage, and the total cost in rupees
- a quote PDF, a comparison with your usual crate, and the wood saved

It also prices a whole list of panels from an Excel or CSV file, saves jobs, and opens a WhatsApp enquiry with the quote filled in.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page and its styles |
| `calc.js` | The pallet, runner and costing calculations |
| `app.js` | The page behaviour: 3D view, savings, saved jobs, quote PDF, bulk pricing, enquiry |
| `standalone.js` | Stores saved jobs and rates in the visitor's browser and handles the owner sign-in |
| `rates.json` | The default rates every visitor starts from, plus WhatsApp number and contact details |

The calculation rules were rebuilt from the R2 pallet costing sheet. The sheet's worked example (1200 × 800 × 600 mm, 2,500 kg) gives 4 runners and 7.37 CFT of timber.

## Run it locally

It is a plain static site with no build step. Serve the folder with any static server, for example:

```
npx serve .
```

Then open the address it prints. Opening `index.html` straight from disk also works, except that `rates.json` may not load, so the built-in default rates are used.

## Rates and saved jobs

- Saved jobs are kept in each visitor's own browser. They don't sync between devices or people.
- The rates panel opens from "Owner sign in" at the bottom of the page. Rates saved there apply in that browser only. To change the rates every visitor starts from, press "Download rates file" in the panel and commit the new `rates.json` here.
- The owner password is checked in the browser, so it only keeps casual visitors out. Anyone who reads the code can get past it. Nothing secret is stored behind it.
- Fill in `whatsapp` in `rates.json` with the country code and number, for example 91 followed by the 10 digits, so enquiries go straight to you.

## Deploy

**Vercel:** import this repository as a new project, choose "Other" as the framework, and leave the build command and output directory empty.

**GitHub Pages:** in the repository's Settings, open Pages, choose "Deploy from a branch", and pick the default branch and the root folder.

The page loads jsPDF and SheetJS from cdnjs.cloudflare.com, so it needs an internet connection.
