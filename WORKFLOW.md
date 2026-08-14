# AI Workflow Comparison

## Feature
Responsive navigation bar for the TriniVitae landing page.

## Round 1: Vague Prompt

For the first round, I used a short and vague prompt asking the AI to add a navigation bar to TriniVitae. I provided little context about the existing project, design, accessibility requirements, or expected behaviour. The AI generated the implementation based mainly on the information it could infer from the project.

The result provided a starting point, but it required more manual review because the prompt did not clearly define the desired structure or behaviour. I had to inspect the implementation and check whether it fitted the existing TriniVitae design.

## Round 2: Precise Prompt

For the second round, I used a more specific prompt and asked the AI to first inspect the existing HTML, CSS, and JavaScript before making changes. The prompt specified that the existing design should be preserved, the navigation should be responsive and keyboard-friendly, and the implementation should be verified in the browser.

The second round changed `index.html`, `style.css`, and `script.js`. The AI added a semantic header/navigation structure and responsive behaviour while keeping the existing branding. I tested the result at desktop and mobile widths using the browser's responsive device mode.

## Comparison

The main difference was the amount of direction given to the AI. Round 1 relied on the AI to make assumptions, while Round 2 gave it project context, constraints, expected behaviour, and a verification process.

Round 2 required more planning in the beginning, but it reduced uncertainty during review because I knew what behaviour I was expecting. The browser test also revealed whether the navigation worked correctly at smaller screen sizes instead of relying only on the generated code.

One important AI mistake I caught was that the generated implementation required additional browser compatibility checking before I could consider the feature complete. This showed me that generated code should not automatically be treated as correct just because it runs.

The biggest lesson was that precise prompting makes AI-generated code easier to review. Instead of simply asking AI to "build something," I need to describe the existing project, constraints, expected behaviour, edge cases, and how the result should be verified.