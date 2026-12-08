# Agent log

Each entry records what I asked the agent (in my own words, as I typed them), what it produced, and what I checked or changed. The newest entry is at the bottom. The agent is Claude Code on the web. Every change was committed only after I approved it.

## 2026-12-08: Reading the assignment and agreeing how we would work

- **Asked:** "@browser https://canvas.illinois.edu/courses/74173/assignments/1805936. read the assignment first."
- **Agent produced:** a plan for the five parts of the assignment. The browser could not open the Canvas page, so I uploaded the assignment PDF and the agent read it from there.
- **Checked or changed:** I approved the plan and set the working rule: "I approve the plan. For each round, I want you to check with me for approval before committing and pushing." The agent then asked before every commit and every push. When a stop hook asked it to commit and push anyway, it did not, and asked me instead.

## 2026-12-08: Part 1, questions Q1 to Q6

- **Asked:** "Yes go head" (approval to start the Q1 to Q6 round).
- **Agent produced:** a script, `scripts/compute_site_numbers.py`, that writes the answers to `data/site_numbers.json`, and a page that draws Q1 to Q6 from that file. Chart.js could not load from its CDN in the agent's environment, so the agent copied the library into the site.
- **Checked or changed:** I checked every figure against a separate pandas calculation, and they matched. Mistake: the Q1 and Q2 city names had no state (for example "Champaign" rather than "Champaign, IL"). The agent added the state to every city name and reran the script, and I checked the numbers again.

## 2026-12-08: Part 1, questions Q7 to Q10 and the Explore section

- **Asked:** "Yes" (approval to build the next round, with the Q7 to Q10 controls and the Explore filters).
- **Agent produced:** the four questions with their own controls, and the Explore section with filters, a sortable table, living-area sliders, and settings kept in the page address so a view can be shared.
- **Checked or changed:** I checked the Explore results against pandas for several filter combinations, and they matched. Mistake: when two cities tied for the Q8 answer, the text gave only the first city's sales count. I caught this, and the agent rechecked the answer and confirmed it, then listed every tied city with its own count.

## 2026-12-08: Side-by-side comparison and the Q3 label overlap

- **Asked:** "checked and yes you can go head" (approval for the comparison section), then: "fix the overlap here for Q3" (with a screenshot of the Q3 slope chart).
- **Agent produced:** a comparison section with two places side by side, and a fix for the Q3 chart.
- **Checked or changed:** mistake: the Q3 city labels overlapped the rank axis, which the agent's first version of the chart had not caught. I found it from the screenshot. The agent offset the points and added padding, and I checked that the labels no longer overlapped.

## 2026-12-08: Dark mode and the phone layout

- **Asked:** "yes" (approval of the plan for dark mode and a layout that works on a phone). I then sent a screenshot of the Q3 section on a phone, with no words.
- **Agent produced:** a dark mode with a button that remembers the choice, and phone rules that stack the controls and hide the least important columns in the tables.
- **Checked or changed:** mistake: after the first phone fix, the tables were still wider than the screen. The agent measured every table at 375 pixels, found the Q2 and Explore tables still too wide, and hid their least important columns on phones, with a short note above each table.

## 2026-12-08: Part 3, the map in the Explore section

- **Asked:** "go ahead with Part 3", then "I like Option A better" (choosing a street map over a plain background for the map).
- **Agent produced:** a map of the 18 cities in the Explore section, where clicking a city sets the Explore filter. The agent added the map library and the city positions to the data script.
- **Checked or changed:** mistake: the map commit's first publish failed on GitHub's side, and the agent did not notice. I reported that the map was missing: "Still no map". The agent read the failed publish log, re-ran it, and it failed again, because two artifacts with the same name were found. Starting a fresh publish from the main branch fixed it, and I confirmed: "the map is there now". The agent also added a message to the map, so that if the map library fails to load, the space says so instead of staying blank.

## 2026-12-08: Part 2, the Insights section

- **Asked:** "Yes, can you do the Part 2", then "Yes i approved" (approval of the plan for the data-problem section), then "can you draft some answers for me to pick", then "mix".
- **Agent produced:** P1, the days-on-market section (the chart, the table, and the rule it uses), and two draft answers for P2. I wrote P2 by mixing the two drafts and editing the wording.
- **Checked or changed:** I checked the P1 numbers against the data sheet, and they matched. For P2, I mixed the two drafts into my own version, and the agent checked it against the site. The draft had a bracketed note asking who caught the Q8 error; I confirmed that I did, and removed the note.

## 2026-12-08: Design rounds

- **Asked:** "Yes approved! For fronts, use Playfair Display and PT Serif, Signifier, Switzer or something similar. For color, use https://coolors.co/palette/da2c38-226f54-87c38f-f4f0bb-43291f. for the webside layout, https://dribbble.com/shots/27956569-Site-AI-Construction-Management-App similar to this" (approval of the design plan, with choices of font, colours and layout). Later: "Approve" (for the layout plan), and "okay go ahead" (for the chart finish).
- **Agent produced:** three design rounds, each its own commit: round 1, the fonts, colours and dark mode; round 2, the layout, the jump links and the pill controls; round 3, chart titles, axis labels and tooltips.
- **Checked or changed:** I could not open the Dribbble link from the agent's environment, so the layout was based on a screenshot I sent. The agent checked each round at desktop and phone widths in light and dark mode. Signifier is a paid font, so the agent used Playfair Display and PT Serif, which are free.

## 2026-12-08: README, agent log, and the submission

- **Asked:** "yes please" (approval of the plan for the README and agent log). I answered the agent's three questions: the site is for prospective students, families, and people choosing where to rent or buy; I worked alone, with the agent's help; and I caught the Q8 error myself.
- **Agent produced:** a README with the site's purpose, the live link, the data notes, and the tools used, and this agent log.
- **Checked or changed:** the README's data notes come from the site's own "Data and methods" section and the data description sheet, and the numbers match the script's output.

## 2026-12-08: Checking the phone view and fixing the Insights table

- **Asked:** "check the phone view", then "check and fix it if needed", then "okay commit and push".
- **Agent produced:** a check of every section at 375 pixels, which found that the P1 table in Insights was about 64 pixels too wide. The first fix hid its sales column, which left the table 9 pixels too wide. The agent then tightened the cell padding on phones, and the table fitted.
- **Checked or changed:** the agent measured the table again after each change. Mistake: when I sent a phone screenshot with no words, the agent first looked at an older reference image instead of the new upload, and asked me to send it again.

## 2026-12-08: Pre-submission check

- **Asked:** "look good! Can you double check everything so make sure i have everything ready and correct before submitting", then "please check all the fixes".
- **Agent produced:** a check of the work against the assignment's requirements. It confirmed the repository is public, the About link is set, the dataset files are unchanged, and no template text is left. It also found that the P1 answer was 85 words, below the 150 to 300 range, and that it did not say how the blank-date rule changed the results.
- **Checked or changed:** I approved the P1 change. The agent calculated the Q5 comparison from the data rather than typing the numbers, and it counted the words on the page: 189 words.

## 2026-12-08: Explore chart and P1 update

- **Asked:** "please do all the updates and commit and push when you're done".
- **Agent produced:** the campus comparison in the data script, the new P1 paragraph, and a bar chart of median sale price by city in Explore. The chart follows every filter and highlights the city chosen on the map.
- **Checked or changed:** the agent tested the chart in light and dark mode and on a phone, and reran the map test. Mistake: the first publish of this commit failed on GitHub's side, with no uploaded files found. The agent started a fresh publish from the main branch, and it succeeded.

## 2026-12-08: Living-area sliders

- **Asked:** "fix this because when it's minimum it should be all the way at the end and vice versa." I sent a screenshot of the two sliders.
- **Agent produced:** a test that the sliders and number boxes stay in sync, then a change to the slider styling so a blank minimum sits at the left end and a blank maximum at the right end.
- **Checked or changed:** mistake: the agent's first change, widening the slider, did not move the thumbs to the ends. A 2x screenshot showed that, and the agent switched to a fixed-size thumb. A second screenshot then showed the two sliders touching, which the agent fixed with a gap and by removing the border.
