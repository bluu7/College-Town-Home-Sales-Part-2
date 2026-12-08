# College-town home sales

A website that answers ten questions about 35,442 home sales around 11 university campuses in 18 cities and towns, with a short written answer and a chart for each question.

## What this site is for

This site is for people choosing where to live near a university: prospective students, families, and people who are deciding whether to rent or buy. It answers practical questions, such as which towns have the highest and lowest median sale prices, how long homes take to sell, how far homes are from campus, and how two places compare side by side. The Explore section lets you filter the sales by campus area, city, year, bedrooms, price, living area and home features, and it shows the results on a map.

## Live site

https://bluu7.github.io/College-Town-Home-Sales-Part-2/

## Data notes

The data is the College-town home sales dataset, version 1.0 (2026), in `data/college_town_home_sales.csv`. Every figure on the site comes from this file. The data description sheet in `docs/data_description_sheet.md` lists the known problems in the data. Each question on the site states the rule it uses.

**Rows left out.**
- **Sale price.** A sale counts only when its price is from $10,000 to $5,000,000, inclusive. Of the 35,442 rows, 40 are below $10,000 and 31 are above $5,000,000. Price-based answers leave these out, so 35,371 sales are valid. Q2 and Q9 use all rows, as those questions ask.
- **Dates.** Days on market is the contract date minus the list date, for sales that have both dates. Of the 35,442 rows, 6,180 have no list date and 6,528 have no contract date, leaving 28,042 sales with both. A blank date is never treated as zero, and a sale with a missing date is left out only of the answers that need that date.
- **Living area.** A living area of 0 is treated as missing, so it is left out of living-area medians and of the living-area filter.

**How the main figures are defined.**
- **Median.** Medians are used unless a question asks for a mean. With an even number of sales, the median is the average of the two middle values.
- **City.** A city is named with its state, such as "Champaign, IL".
- **Campus area.** The campus area is the `university` column, which assigns each sale to the nearest of 11 campuses. Distance to campus is the straight-line distance recorded in the data, not a driving distance.
- **Ties.** When two or more cities or campus areas tie, every one of them is reported.
- **Street addresses.** Rows are never removed because two sales share a street address. `listing_id` is the key.
- **Identifiers.** ZIP codes, county FIPS codes and parcel numbers are read as text, so their leading zeros are kept.

The values are as reported by the collection source. They were not checked against county records.

### Rebuilding the numbers

`scripts/compute_site_numbers.py` computes the answers to questions Q1 to Q6, the map's city positions, and the Insights section (P1) from `data/college_town_home_sales.csv`, and writes them to `data/site_numbers.json`. Questions Q7 to Q10 and the Explore and Compare sections are calculated in the browser from the same CSV file. To rebuild `data/site_numbers.json`, run this from the repository root (it needs pandas):

```bash
python3 scripts/compute_site_numbers.py
```

Running it again gives the same file.

## Tools we used

- **Claude Code on the web**, an AI coding agent, which wrote and changed the site's code under the instructions in `AGENTS.md`. Every change was committed and pushed after the author approved it.
- **Chart.js 4.4.1** (MIT licence), vendored in `js/vendor/`, to draw the charts.
- **Leaflet 1.9.4** (BSD 2-Clause licence), vendored in `js/vendor/leaflet/`, to draw the map. Map tiles come from OpenStreetMap, which is credited on the map.
- **Playfair Display and PT Serif** (SIL Open Font Licence), self-hosted in `css/fonts/`, for the headings and text.
- **pandas** and **Python 3**, to run `scripts/compute_site_numbers.py`.
- **GitHub Pages**, through `.github/workflows/pages.yml`, to publish the site from the repository's main branch.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
