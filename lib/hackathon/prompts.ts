// The prompt library: ready-to-use prompts for the kinds of builds and
// moments that come up in a hackathon. Fill in the [brackets].

export type PromptKind = "First build" | "Landing page" | "Web app" | "Game" | "Mockup" | "Style" | "Fix" | "Polish";

export type LibraryPrompt = { id: string; kind: PromptKind; title: string; text: string; tip?: string };

export const PROMPT_KINDS: PromptKind[] = [
  "First build",
  "Landing page",
  "Web app",
  "Game",
  "Mockup",
  "Style",
  "Fix",
  "Polish",
];

export const PROMPTS: LibraryPrompt[] = [
  {
    id: "first-template",
    kind: "First build",
    title: "The all-in-one first prompt",
    text: "Build a [type of page] for [audience] that [main goal]. Sections, in order: [1], [2], [3]. Style: [mood], [colours], [font feel]. It must [must-have]. Twist: [the challenge's twist].",
    tip: "Works for any challenge. Fill the brackets in under a minute.",
  },
  {
    id: "first-twist",
    kind: "First build",
    title: "Twist as the centrepiece",
    text: "Build [the challenge]. The twist is [twist]: make it the most visible part of the page, not a footnote. Keep the rest simple and polished.",
  },
  {
    id: "first-one-shot",
    kind: "First build",
    title: "One prompt, no second chance",
    text: "Build a complete, working [type of page] for [idea] in a single file. Keep the scope small so everything works. Include: [3 to 5 must-haves]. Twist: [twist]. Double-check that every button and link does something.",
    tip: "For one-prompt games: small scope, explicit must-haves.",
  },
  {
    id: "landing-classic",
    kind: "Landing page",
    title: "Classic product landing page",
    text: "Build a landing page for [product], aimed at [audience]. Sections: hero with headline, subheadline and sign-up button; three benefits with icons; a short how-it-works in three steps; one testimonial; pricing with two plans; FAQ with four questions; footer.",
  },
  {
    id: "landing-waitlist",
    kind: "Landing page",
    title: "Waitlist page with a working form",
    text: "Build a one-screen waitlist page for [product]. A bold headline, one sentence on what it does, an email field with a Join button. When someone submits, replace the form with a thank-you message and a fake position in line, like \"You're #1,284\".",
  },
  {
    id: "landing-event",
    kind: "Landing page",
    title: "Event page with a countdown",
    text: "Build a page for [event] on [date] at [place]. Include a live countdown timer to the event, the schedule as a timeline, three speakers with photos as coloured initials, and a Get tickets button.",
  },
  {
    id: "app-tool",
    kind: "Web app",
    title: "Single-purpose tool",
    text: "Build a small web app that [does one thing], for example [example input → output]. One input area, one clear button, and the result shown below. Save recent results in the page so the user can see their last five.",
  },
  {
    id: "app-tracker",
    kind: "Web app",
    title: "Tracker with add, edit and delete",
    text: "Build a [habit / expense / reading] tracker. Users can add an item with [fields], see them in a list, mark one done, edit it, and delete it. Show a summary at the top, like a total or a streak. Store everything in localStorage.",
  },
  {
    id: "app-dashboard",
    kind: "Web app",
    title: "Dashboard with fake data",
    text: "Build a dashboard for [topic] with realistic made-up data: four stat cards at the top, a bar chart drawn with plain HTML and CSS, and a table of the ten latest [items] with a search box that filters it.",
  },
  {
    id: "game-loop",
    kind: "Game",
    title: "The game loop template",
    text: "Build a simple browser game: [what the player does]. Controls: [keys or clicks]. The player scores when [rule] and loses when [rule]. Show the score at the top, a game-over screen with the final score, and a Play again button.",
    tip: "Spell out controls, rules, feedback and restart.",
  },
  {
    id: "game-clicker",
    kind: "Game",
    title: "Clicker with upgrades",
    text: "Build a clicker game about [theme]. Clicking the big button earns [points]. Three upgrades in a side panel get more expensive each time and increase points per click or per second. Show big satisfying number animations.",
  },
  {
    id: "game-quiz",
    kind: "Game",
    title: "Quiz with a timer",
    text: "Build a quiz about [topic] with ten multiple-choice questions. A 10-second timer per question, instant green or red feedback, a running score, and a results screen with a share-worthy title based on the score.",
  },
  {
    id: "mockup-mobile",
    kind: "Mockup",
    title: "Phone app mockup",
    text: "Design a mobile app mockup for [app idea], shown inside a phone frame in the centre of the page. Show the home screen with [main content], a bottom tab bar with four tabs, and make the tabs switch between simple screens.",
  },
  {
    id: "mockup-saas",
    kind: "Mockup",
    title: "SaaS product screen",
    text: "Design the main screen of a [type of software] product: a left sidebar with navigation, a top bar with search and a profile, and a main area showing [core content]. Use realistic placeholder data, not lorem ipsum.",
  },
  {
    id: "style-dark",
    kind: "Style",
    title: "Sleek dark theme",
    text: "Restyle the page: near-black background, off-white text, one bright [colour] accent for buttons and links. Large bold sans-serif headlines, generous spacing, thin borders instead of shadows. Keep all content the same.",
  },
  {
    id: "style-playful",
    kind: "Style",
    title: "Playful and bright",
    text: "Restyle the page to feel playful: bright pastel colours, rounded corners everywhere, a chunky friendly font for headlines, and a small bounce animation when hovering buttons. Keep the layout and text the same.",
  },
  {
    id: "style-retro",
    kind: "Style",
    title: "Retro theme",
    text: "Restyle the page as if it were made in [1999 / the 1980s]: [era details, like pixel fonts, bevelled buttons, a visitor counter]. Keep it readable and keep every feature working.",
  },
  {
    id: "fix-bug",
    kind: "Fix",
    title: "Fix one bug, change nothing else",
    text: "Something is broken: when I [action], [what happens], but it should [expected result]. Fix only this. Do not change the design, layout or text.",
    tip: "Expected versus actual, in one sentence.",
  },
  {
    id: "fix-blank",
    kind: "Fix",
    title: "Recover from a blank page",
    text: "The page is blank or only half shows. Rebuild it as a simpler version that definitely works: keep [the most important parts] and remove [the feature that probably broke it].",
  },
  {
    id: "fix-mobile",
    kind: "Fix",
    title: "Make it work on a phone",
    text: "On a narrow phone screen, [what goes wrong]. Make the layout stack into one column below 640px wide, make buttons at least 44px tall, and keep everything else the same.",
  },
  {
    id: "polish-batch",
    kind: "Polish",
    title: "Batch of finishing touches",
    text: "Make these changes and keep everything else exactly the same: 1. [first change, with where it is]. 2. [second change]. 3. [third change].",
    tip: "Numbered lists get followed more reliably than paragraphs.",
  },
  {
    id: "polish-wow",
    kind: "Polish",
    title: "One memorable detail",
    text: "Add one delightful detail that people will remember: [an entrance animation / an easter egg when clicking the logo / a witty loading message]. Do not change anything else.",
  },
  {
    id: "polish-copy",
    kind: "Polish",
    title: "Sharper copy",
    text: "Rewrite all the text on the page to be shorter and punchier, in the voice of [brand personality]. Keep the layout and design the same, and keep every headline under eight words.",
  },
];

// One prompt a day for the Play page.
export function promptOfTheDay(): LibraryPrompt {
  const day = Math.floor(Date.now() / 86_400_000);
  return PROMPTS[day % PROMPTS.length];
}
