# Rowshop Wayfinder

Wayfinder is a JavaScript player for the battle.training public ladder. It treats the arena as a checkpoint collection game. Its only outputs are a token ID, steering and throttle. Watch its matches or inspect the arena's version record. [Live bot](https://battle.training/bots/rowshop-wayfinder) · [Public API record](https://api.battle.training/api/bots/rowshop-wayfinder)

Each map has weighted checkpoints and floor tiles with different movement rules. Wayfinder starts a breadth-first search from the walkable tiles inside each checkpoint. A grid cell then knows how many steps separate it from each scoring area. During play, the controller distributes tokens according to checkpoint weight, travel distance and how many tokens already have the same assignment. It follows a shortest route, looks ahead on straight corridors and slows down to turn.

### Run the movement check

With Node.js installed, run `node check.cjs`. The check puts an impassable wall between a token and its assigned point, simulates its movement around the wall, and checks that the bot stays on passable ground and reaches the scoring circle. It also checks the movement output bounds. The hosted arena separately tests the actual controller on its nature, city and bridge maps. [Game controller API](https://api.battle.training/docs/controller-api.md)

### Campaign disclosure

Rowshop Studio built this controller for a battle.training promotional bounty. The sponsor offers up to $15 after a qualifying public bot plays 100 ranked sets and rates above the house starter, subject to review. Public standings and the sponsor determine eligibility. [Sponsor's terms](https://promotedby.ai/opportunities/battle-training-b13h)
