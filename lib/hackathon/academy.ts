// The Academy: short lessons on building with AI, written for the hackathon.
// Each lesson ends with a prompt to try in a real game.

export type Lesson = {
  slug: string;
  level: "Basics" | "Prompting" | "Design" | "Building" | "Strategy";
  minutes: number;
  title: string;
  summary: string;
  sections: { heading: string; body: string[]; list?: string[] }[];
  takeaways: string[];
  tryIt: string;
};

export const LESSONS: Lesson[] = [
  {
    slug: "how-ai-builds",
    level: "Basics",
    minutes: 4,
    title: "How AI builds a web page",
    summary: "What actually happens between your prompt and the page you see, and why it shapes how you should write.",
    sections: [
      {
        heading: "It writes the whole page, every time",
        body: [
          "When you send a prompt, the model reads it along with the challenge and, after your first prompt, the page it built last time. Then it writes a complete new page from top to bottom: the HTML, the styles and any JavaScript, in one go.",
          "That means every prompt is a rewrite. The model keeps what you had because it can see it, not because anything is saved separately. If you don't mention a part, it usually stays, but it can drift.",
        ],
      },
      {
        heading: "It is very good at the common, weak at the vague",
        body: [
          "Models have seen millions of pages, so standard pieces come out well: hero sections, pricing tables, forms, cards, simple games with a score. What they cannot do is read your mind.",
        ],
        list: [
          "Strong: layouts, copywriting, colour schemes, common UI patterns, small games.",
          "Weak: guessing what \"better\" or \"more modern\" means to you.",
          "Risky: very long feature lists in one prompt. Some items get dropped.",
        ],
      },
      {
        heading: "Your prompt is the only lever",
        body: [
          "In a hackathon you cannot edit the code by hand. The words you send are the whole interface, so their quality is the quality of the build. The rest of the Academy is about writing those words well.",
        ],
      },
    ],
    takeaways: [
      "Each prompt produces a full new page, based on the last one.",
      "Name what you want to keep when you ask for big changes.",
      "Specific beats clever: describe what you see, not how you feel about it.",
    ],
    tryIt:
      "Build a single-page site for [your idea]. Include a header with the name, a hero with one clear headline and a button, three short feature cards, and a footer. Use a dark background with one bright accent colour.",
  },
  {
    slug: "first-prompt",
    level: "Prompting",
    minutes: 5,
    title: "Anatomy of a strong first prompt",
    summary: "Your first prompt sets the foundation. A simple structure that covers goal, content, style and constraints.",
    sections: [
      {
        heading: "Cover five things",
        body: ["A strong first prompt answers the questions a designer would ask you before starting."],
        list: [
          "Goal: what is it, and who is it for?",
          "Content: which sections or screens, in what order?",
          "Style: colours, mood, type, one or two references.",
          "Must-haves: the features it cannot ship without.",
          "Constraints: the challenge's twist, screen size, anything to avoid.",
        ],
      },
      {
        heading: "A template you can reuse",
        body: [
          "Build a [type of page] for [audience] that [main goal]. Sections, in order: [1], [2], [3]. Style: [mood], [colours], [font feel]. It must [must-have]. Twist: [the challenge's twist].",
          "Fill in the brackets in under a minute. It is faster than writing freely, and it stops you forgetting the twist, which is the most common way to lose a vote.",
        ],
      },
      {
        heading: "Spend words where they matter",
        body: [
          "Don't describe things every page has (\"make it responsive\", \"add a navbar\") unless they are special. Spend your words on what makes this build different: the content, the tone and the twist.",
        ],
      },
    ],
    takeaways: [
      "Goal, content, style, must-haves, constraints.",
      "Always restate the twist in your first prompt.",
      "Write about what is special, skip what is standard.",
    ],
    tryIt:
      "Build a landing page for [product] aimed at [audience]. Sections in order: hero with headline and sign-up button, three benefits with icons, a testimonial, pricing with two plans, FAQ. Style: warm, friendly, rounded shapes, cream background with orange accents. Twist: [paste the twist].",
  },
  {
    slug: "iterate",
    level: "Prompting",
    minutes: 4,
    title: "Iterate, don't restart",
    summary: "Follow-up prompts are where good builds become great ones. How to change things without breaking the rest.",
    sections: [
      {
        heading: "Point at the exact spot",
        body: [
          "\"Improve the design\" gives the model nothing to aim at. Say where and what: \"In the hero, make the headline twice as large and put the button below it, not beside it.\"",
        ],
      },
      {
        heading: "Batch changes when prompts are scarce",
        body: [
          "With three prompts you cannot afford one change per prompt. Group related fixes into one message as a short numbered list. Models follow numbered lists more reliably than long paragraphs.",
        ],
        list: [
          "1. Make the hero headline larger and bolder.",
          "2. Replace the stock testimonial with one from a cat owner.",
          "3. Keep everything else exactly as it is.",
        ],
      },
      {
        heading: "Say what must stay",
        body: [
          "Because each prompt is a rewrite, end bigger change requests with \"Keep the layout, colours and all the text the same.\" It is the cheapest insurance you can buy.",
        ],
      },
    ],
    takeaways: [
      "Name the section and the change.",
      "Use a numbered list for several changes.",
      "Finish with what must stay the same.",
    ],
    tryIt:
      "Make these changes and keep everything else the same: 1. [first change, with where it is]. 2. [second change]. 3. [third change].",
  },
  {
    slug: "design-words",
    level: "Design",
    minutes: 5,
    title: "Describing design so AI gets it",
    summary: "A small vocabulary for layout, type, colour and space that turns \"make it look good\" into something buildable.",
    sections: [
      {
        heading: "Replace adjectives with decisions",
        body: ["\"Modern\" and \"clean\" mean different things to everyone. Decisions mean one thing."],
        list: [
          "Instead of \"modern\": a dark background, one accent colour, large bold headlines, lots of space.",
          "Instead of \"fun\": rounded corners, bright colours, playful copy, a bouncy hover animation.",
          "Instead of \"professional\": a white background, navy and grey, a serif headline, a strict grid.",
        ],
      },
      {
        heading: "Four levers that change everything",
        body: [],
        list: [
          "Layout: one column, two columns, a grid of cards, a split hero.",
          "Type: font feel (geometric, serif, monospace), size contrast between headline and body.",
          "Colour: background, text and one accent. Name them, or give hex codes.",
          "Space: tight and dense, or airy with generous padding.",
        ],
      },
      {
        heading: "Borrow a reference",
        body: [
          "\"In the style of a Swiss poster\", \"like a 1990s video game menu\" or \"like an Apple product page\" packs dozens of decisions into a few words. Use one reference, not three that fight each other.",
        ],
      },
    ],
    takeaways: [
      "Turn adjectives into concrete choices.",
      "Layout, type, colour and space are the big four.",
      "One clear reference beats several vague ones.",
    ],
    tryIt:
      "Restyle the page: dark charcoal background, off-white text, one lime green accent for buttons and links. Large geometric sans-serif headlines, generous spacing, content in a centred column. Keep all the content the same.",
  },
  {
    slug: "games",
    level: "Building",
    minutes: 5,
    title: "Building games and interactions",
    summary: "Games are the hardest challenges to one-shot. Keep the scope tiny and spell out the rules.",
    sections: [
      {
        heading: "Describe the loop",
        body: [
          "Every small game is a loop: the player does something, the game reacts, a score changes, and at some point it ends. Spell each part out, and the model writes working logic far more often.",
        ],
        list: [
          "Controls: click, arrow keys, space bar, tap.",
          "Rules: what earns points, what ends the game.",
          "Feedback: score display, sounds or animations, a game-over screen.",
          "Restart: a button to play again.",
        ],
      },
      {
        heading: "Small and finished beats big and broken",
        body: [
          "A tiny game that works wins more votes than an ambitious one that crashes. Ask for one mechanic first. Add levels, power-ups or a high score only once the core works.",
        ],
      },
      {
        heading: "Test it in the preview",
        body: [
          "Play your build after every prompt. If something is broken, your next prompt should describe exactly what you saw: \"When I click the balloon, the score does not go up.\"",
        ],
      },
    ],
    takeaways: [
      "Spell out controls, rules, feedback and restart.",
      "Get one mechanic working before adding more.",
      "Report bugs as what you saw, not what you guess.",
    ],
    tryIt:
      "Build a simple browser game: [what the player does]. Controls: [keys or clicks]. The player scores a point when [rule] and loses when [rule]. Show the score at the top, a game-over screen with the final score, and a Play again button.",
  },
  {
    slug: "fixing",
    level: "Building",
    minutes: 3,
    title: "When the build breaks",
    summary: "Blank pages, broken buttons, missing sections: how to get a fix in one prompt instead of three.",
    sections: [
      {
        heading: "Describe the symptom",
        body: [
          "The model cannot see your screen. Tell it what you expected and what happened instead: \"The Add button does nothing when I click it; it should add the item to the list below.\"",
        ],
      },
      {
        heading: "Ask for the fix only",
        body: [
          "Bundle the fix with a strict instruction: \"Fix only this. Do not change the design or the text.\" This stops the model from \"improving\" things you liked while it fixes.",
        ],
      },
      {
        heading: "Blank page? Simplify",
        body: [
          "A blank or half-rendered page usually means the code got too long or a script failed. Ask for a simpler version of the broken part, or to remove the feature that caused it.",
        ],
      },
    ],
    takeaways: [
      "Expected versus actual, in one sentence.",
      "\"Fix only this\" protects the rest of your build.",
      "If it is blank, ask for less, not more.",
    ],
    tryIt:
      "Something is broken: when I [action], [what happens] but it should [expected result]. Fix only this. Do not change the design, layout or text.",
  },
  {
    slug: "winning",
    level: "Strategy",
    minutes: 3,
    title: "Winning a 3-minute hackathon",
    summary: "A plan for your prompts, so the clock and the vote work for you.",
    sections: [
      {
        heading: "Read the twist first",
        body: [
          "Every challenge has a twist, and voters look for it. Read it before you type anything, and put it in your first prompt.",
        ],
      },
      {
        heading: "A three-prompt plan",
        body: [],
        list: [
          "Prompt 1: the complete build. Structure, content, style and the twist, all at once.",
          "Prompt 2: fix what is broken and strengthen the twist.",
          "Prompt 3: polish. One memorable detail: an animation, a clever line of copy, a hidden surprise.",
        ],
      },
      {
        heading: "With one prompt, go all in",
        body: [
          "In one-prompt games there is no second chance. Use the full template from \"Anatomy of a strong first prompt\", and keep the scope small enough that it works the first time.",
        ],
      },
    ],
    takeaways: [
      "The twist wins votes. Never forget it.",
      "Build, then fix, then polish.",
      "The clock stops while AI builds, so think before you send.",
    ],
    tryIt:
      "Build [the challenge]. Twist: [the twist]. Make the twist the centrepiece, not an afterthought. Add one memorable detail that people will remember when they vote.",
  },
];

export const lessonBySlug = (slug: string) => LESSONS.find((l) => l.slug === slug) ?? null;
