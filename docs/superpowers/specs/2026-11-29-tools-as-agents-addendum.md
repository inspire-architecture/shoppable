# Addendum: every tool is a chat agent (2026-11-29)

> **Superseded in part (2026-11-30).** The access code described below (`TOOLS_ACCESS_CODE`, the `x-access-code` header, the access-code form) no longer exists. The tools are behind sign-in, with a monthly allowance and a daily spending cap; see `docs/superpowers/plans/2026-11-30-accounts-and-admin.md`, Task 3. The mentions below are kept as the record of what was built at the time.

Owner's direction, given after stage 1: add the interior tools shown on the competitor's "Explore AI tools" page, plus controls such as budget control, a requirements window and a style picker. Interior tools first; outdoor tools (exterior, fence, garden) later. **Each tool is its own chatbot with an agent that does exactly what that tool is for.**

This replaces the "core plus five light tools" scope in the main spec. Everything else in the main spec stands (markets, affiliate model, hybrid rendering, image-rights rule, example labelling).

## Decisions (builder's calls unless marked)

- **One engine, many tools.** A tool is a definition (name, purpose, inputs, controls, agent brief, pipeline), not separate code. All agents run on one loop; adding a tool means adding a definition.
- **Scope lock (owner).** An agent only does its tool's job. Asked for something else, it names the tool that does it and declines.
- **Controls** sit beside the chat and are sent with every message: market (UK/DE), room type, style, budget (max total, in the market's currency), requirements (free text: must-haves, things to keep, household needs). A tool shows only the controls that apply to it.
- **Budget is enforced by the server**, not only requested in the prompt: a render whose products total more than the budget is rejected before any image is generated.
- **Agent model:** Claude through the Anthropic API, model id from `AGENT_MODEL`. **Images:** fal, Seedream 5.5 Edit as in the stage 0 pilot, output aspect ratio taken from the uploaded photo.
- **Catalogue:** until the first retailer feed exists the agents use a small demo catalogue of illustrative products, labelled as such. The catalogue sits behind one interface so the feed replaces it without touching the agents.
- **No accounts or database yet.** A conversation lives in the browser. Uploads go to fal storage. Before launch the agent endpoints require an access code (`TOOLS_ACCESS_CODE`) so that an open URL cannot spend money.
- **Not configured is a visible state.** Without `ANTHROPIC_API_KEY` / `FAL_KEY` the tool page says the agent is not connected; nothing is faked.

## Tools

Wave 1, photo in → edited photo out, all on the image-edit pipeline: AI Interior Design, Virtual Staging, Style Transfer, Wall Texture, Floor Restyle, Furniture Changer, Interior Plant Design, Lighting Design, Kitchen Design, Bathroom Design, Office Design, Closet Design, Stairs Design, Doors Design, Windows Design, Gallery Wall Layout, Layout Boost, Add People to Photos, Photo to Render.

Wave 2, each needs its own pipeline and interface: Image Upscaler, Video Walkthrough, 3D Interior Design, 3D Furniture Generator, Floor Plan Creator, Floorplan to 3D, Floor Plan to Room Render.

Later (outdoor): Exterior Design, Fence Design, Garden Design.

Wave 2 and outdoor tools are listed on the site as planned and have no agent yet.

## Not decided here

Quality per tool. One engine makes every wave 1 tool run; it does not make every tool good. Each needs its own test pass on real photos once the keys are connected.
