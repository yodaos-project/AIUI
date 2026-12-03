# v1.4.0 (2026-12-03)

- Improved the account sign-in logic.
- Removed the preview version of Ink from AIUI Studio.
- Removed the .aix package upload entry from the "Create Agent" entry point.
- AIUI Coding now supports uploading local images (PNG, JPG, WEBP), up to 5 images with a maximum size of 5 MB each.
- Improved the AIUI Coding process and status messages, and applied unified design guidelines.
- Improved simulator performance and upgraded Ink to v0.20.1.
- Added a .aix package upload entry to the on-device debugging page.
- Added "Widget Preview Image" to the review submission page, allowing developers to customize the widget preview image displayed in the app.
- Added display of in-agent usage permission information.
- Improved notifications for AIUI publication and removal.
- Added a usage heatmap for AIUI Studio.

# v1.3.0 (2026-10-23)

- Added widget debugging: you can now preview and debug widgets declared in AIX directly in simulator debugging, and widget preview images are generated automatically for review submission.
- Improved the Skill loading mechanism of AIUI Coding: skills are loaded on demand and reused, reducing repeated injection and improving coding efficiency and generation stability.
- Added the AIUI Studio changelog, which records feature additions, experience improvements, and bug fixes for each version.
- Upgraded the Ink runtime used by simulator debugging to 0.19.

# v1.2.1 (2026-10-15)

- Added debugging support for full-color devices.

# v1.2.0 (2026-10-13)

- Improved the AIUI Studio interface layout with separate entry points for simulator and on-device debugging.
- Improved AIUI Coding to increase coding efficiency and enhance AIUI agent design capabilities.
- Improved the on-device debugging panel's usability and information display, and added GPS simulation.
- Added an "Intent Description" field to the on-device debugging page to tell the AI assistant when to invoke an agent.
- Improved interactions in the log and network information areas, with support for selecting, filtering, and hiding logs, and manually resizing windows.
- Improved packaging to support pushing packages to glasses after packaging.
- Improved agent version and review information in the list view, and added drag-and-drop sorting.
- Added email and SMS notifications when an agent passes review.
- Added support for uploading agent videos up to 50 MB on the review submission page.
- Improved agent account linking.
- Fixed an issue where `.aixignore` files did not take effect.
- Fixed missing changelogs during review submission.
- Improved real-name verification.
