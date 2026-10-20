base idea: because this app should also as a k-8 education, where students actually learn about ml instead of a pure playground, lets add explanations to each block in the mission.
### Inspiration/Design specification
- the direct inspiration is the cards at the bottom right corner of: https://poloclub.github.io/transformer-explainer/ 
- card style should be minimalist
- card should flip through either through forward and back button, or should flip as the user progresses through the misson
- cards should be stationed at the left bottom corner of the playgorund display, not seeping into the blocks or stage/console/missions parts. cards should be draggable
### The 3 parts every card should contain

1. What it does — one or two sentences in language a K–8 student can understand.
    
2. Why it matters — the problem the block solves and what would happen without it.
    
3. When should I use it? — a practical rule of thumb, including a limitation or a competing approach where relevant.

card example: 

```
## Load Dataset

What it does

Brings your examples into the workspace so the model has information to learn from. Each row is usually one example, and each column describes something about that example.

Why it matters

A model learns patterns from examples. If the examples are missing important information or don't represent the real world, its predictions may be unreliable.


When should I use it?

At the beginning of a workflow, or whenever you want to experiment with a different dataset.
```

### Card content
- the cards should be intutive and easy to understand, just like the transformer explainer example is
- use these sources: 
	- [https://developers.google.com/machine-learning/crash-course](https://developers.google.com/machine-learning/crash-course),
	- https://course.fast.ai/Lessons/lesson8.html
	- https://course.fast.ai/Lessons/lesson5.html, 
	- [https://course.fast.ai/Lessons/lesson3.html](https://course.fast.ai/Lessons/lesson3.html). 
- cross check that they are a interpretable and in the exact same style as the transformer-explainer application
- for now, dont cover nlp and rl. 
### studio/playground toggle
- because there is now a clear sandbox/playground and a learning environment, create a toggle/tab switch in the navbar for 2 workspaces. workspace 1 should be linked with the missions, and teh cards should pop up. worksapce 2 should not contain anything with the missions and no explanatiosn should pop up; its straight self exploration. make sure the workspaces are saved but not synced. there should be individual
- To ensure the user immediately understands the state separation, consider a subtle visual shift when toggling—such as changing the background tint slightly or shifting the accent colors—so they always know whether they are in the guided mission workspace or the unguided playground.

### Code specifications
- Build a reusable card system. Store explanations, visuals, examples, and experiments as structured content keyed to block IDs. Avoid hardcoding individual popups into every block component.
- put the studio/playground toggle in the navbar, removing the "ready" and  "{n} block" parts in the top bar