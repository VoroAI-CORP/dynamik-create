# Dynamik

Dynamik is a dark, purple-glow creative studio concept for image and video creation. It includes a responsive signup/login flow, a personalized dashboard, image and video creator interfaces, a gallery, announcements, profile settings, and a plan page.

## Run locally

Open `index.html` in a browser, or serve this directory with any static file server.

## Demo status and production setup

This repository is a front-end prototype. Signup/login is demo-only and stores account data in the browser's `localStorage`; it is not secure authentication and should not be used for real accounts or sensitive data. The creator currently presents a preview flow and sample inspiration imagery; it does not call an image/video generation model or save generated media. To make this production-ready, connect a secure authentication provider and a backend that calls a licensed image/video generation API, stores generated assets, and enforces usage limits. Never put provider secrets in browser code.

## Included screens

- Create account and log in
- Personalized dashboard with image/video mode switch
- Prompt, style, aspect/duration, and quality controls
- My creations empty state, inspiration examples, announcements, settings, and plan information
- Responsive layouts for desktop and mobile
