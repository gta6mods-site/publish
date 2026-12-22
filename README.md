# Publish to GTA 6 Mods

Update your mod on [gta6mods.site](https://gta6mods.site) every time you publish a release on GitHub. No key needed.

## Setup

1. Upload the first version of your mod on the site.
2. Open the mod, choose **Edit**, and link your repository under **Publish from GitHub**.
3. Add `.gta6mods/mod.yml` with the number from the link of your mod page:

   ```yaml
   mod: 123
   ```

4. Add `.github/workflows/publish.yml`:

   ```yaml
   name: Publish to GTA 6 Mods
   on:
     release:
       types: [published]
   permissions:
     id-token: write
     contents: read
   jobs:
     publish:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v7
         - uses: gta6mods-site/publish@v1
   ```

Attach your zip to the release before you publish it. The version comes from the tag, so `v1.2.0` becomes `1.2.0`.

## Set up with AI

Paste this into Claude Code, Codex, Cursor or another AI that can open your repository.

```text
Set up this repository so every GitHub release updates my mod on GTA 6 Mods (https://gta6mods.site), using the GitHub Action gta6mods-site/publish@v1.

My mod number: PUT YOUR MOD NUMBER HERE
(It is the number in the link of the mod page, like https://gta6mods.site/mod/123. If it is not filled in, ask me for it first.)

Look at the repository before you change anything: which files are the actual mod, how the zip for players is made, how versions are tagged, and whether a workflow already builds a zip or makes releases.

1. Create .gta6mods/mod.yml. Only "mod" is required. These are all the settings that exist, with example values. Any other name gives an error:

   mod: 123
   name: Better Traffic
   author: Alice
   category: Scripts
   tags: [traffic, ai]
   game-version: "1.0"
   vise: true
   dependencies:
     required:
       - 456
       - mod: https://github.com/name/repo
         note: Install this first
     optional:
       - 789
     incompatible:
       - 1011

   - category is one of: Vehicles, Scripts, Maps, Player Models, Weapons, Graphics, Tools, Misc
   - vise is true only if the mod needs the VISE mod loader
   - a dependency is a mod number, a gta6mods.site link or a GitHub repository link
   - Everything you add replaces what is on the site now, so leave out what you cannot find in the repository.

2. Create these files if the repository has enough information for them. Write for players, do not make up features, and keep each text under 15,000 characters:
   - .gta6mods/description.md: what the mod does, in GitHub markdown
   - .gta6mods/install.md: how to install it
   - .gta6mods/images/: up to 10 existing screenshots (png, jpg, webp or gif), sorted by name, the first one is the thumbnail
   Images inside a text need a full https link from GitHub, Imgur or shields.io.
   Skip .gta6mods/changelog.md, because the release notes are used without it.

3. Set up the workflow. Choose what fits this repository:
   a. I attach a finished zip to the release by hand. Create .github/workflows/publish.yml with exactly this:

   name: Publish to GTA 6 Mods
   on:
     release:
       types: [published]
   permissions:
     id-token: write
     contents: read
   jobs:
     publish:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v7
         - uses: gta6mods-site/publish@v1

   b. The zip still has to be made. Use the same workflow, add the steps that build or pack it, and pass the file to the action:

       steps:
         - uses: actions/checkout@v7
         - run: zip -r better-traffic.zip scripts
         - uses: gta6mods-site/publish@v1
           with:
             file: better-traffic.zip

   c. A workflow already builds the zip or makes the release. Add the action to that job after the zip and the release are made, with "file" set to the zip. Give the job "id-token: write" and keep the permissions it already has. Do not make a second workflow for this, because a release made by a workflow does not start other workflows.

   The zip has to be a normal .zip without a password, at most 650 MB, with only the files players need.

4. The version comes from the release tag, so v1.2.0 becomes 1.2.0. If the tags look different, set "version" on the action. A version can have letters, numbers, dots, dashes and underscores, at most 32 characters.

Rules:
- No key or secret is needed, so do not add one.
- Do not use pull_request or workflow_run as a trigger, those runs are refused.
- Do not push, tag or make a release yourself. Show me the files first, and ask if something is unclear.

When you are done, tell me in short what you made and what I still have to do:
- link this repository under "Publish from GitHub" on the edit page of my mod on https://gta6mods.site
- commit and push the files
- publish a release with a higher version than the one on the site
```

## The .gta6mods folder

Only `mod.yml` is required. Whatever you leave out stays as it is on the site. Whatever you put in replaces the site with every publish.

| File | What it does |
| --- | --- |
| `mod.yml` | Mod number and details |
| `description.md` | Description |
| `install.md` | Installation guide |
| `changelog.md` | What's new in this version. Without it, the release notes are used |
| `images/` | Up to 10 screenshots, sorted by name. The first one is the thumbnail |

Texts can be up to 15,000 characters. Use full links for images inside a text, for example from GitHub or Imgur.

Every setting in `mod.yml`:

```yaml
mod: 123
name: Better Traffic
author: Alice
category: Scripts
tags: [traffic, ai]
game-version: "1.0"
vise: true
dependencies:
  required:
    - 456
    - mod: https://github.com/name/repo
      note: Install this first
  optional:
    - 789
  incompatible:
    - 1011
```

Categories: Vehicles, Scripts, Maps, Player Models, Weapons, Graphics, Tools, Misc.

## Build the zip in the workflow

A release made by another workflow does not start this one. Put the action in that workflow instead, after the step that makes the release, so the release notes can be used:

```yaml
steps:
  - uses: actions/checkout@v7
  - run: zip -r better-traffic.zip scripts
  - uses: gta6mods-site/publish@v1
    with:
      file: better-traffic.zip
```

## Settings

| Name | Default | What it does |
| --- | --- | --- |
| `file` | zip on the release | Zip to publish. Wildcards work if they match one file |
| `version` | the tag | Version to publish |
| `folder` | `.gta6mods` | Folder with the listing. Use one folder per mod if a repository has more |
| `prerelease` | `false` | Publish prereleases too |

The step gives back `version` and `url`.

## Good to know

- Running the same version again only updates the texts and images. An older version is refused.
- A run without a release and without `file` only updates the listing.
- Pull requests can never publish.
- Anyone who can run workflows in your repository can update your mod.

## Development

`npm install`, then `npm test` and `npm run build`. Commit `dist/` together with the source, because GitHub runs that file.
