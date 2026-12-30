# Summary

This project contains what is needed to host a website that allows you to create matches of Card-Jitsu. The matches are played entirely on the browser, detached of a Club Penguin Private Server, and can also be spectated.

# Project Overview

It is composed of "three" segments: The backend (written in typescript for node.js), the frontend (no framework with typescript) and the flash frontend (SWFs for card-jitsu). The game is run using Ruffle.

The backend does the following:
- Manages all the games in-memory (there is no database)
- Serves a REST API for the frontend
- Serves a websocket channel for the game logic: One part is responsible for handling the connection of the player and ensuring they are in the right room, and the other part is used by the SWF which sends packets to run the Card-Jitsu match

The frontend:
- Basic front page with the ability to customize penguin and find rooms
- Admin page that allows creating games, spectating, and changing the game configurations
- Page that loads the game and communicates with the game servers, loading the game via ruffle.

# Running in development

To run in development, you need first will need node.js and npm.

## Backend

First, install dependencies.
- `npm install` inside `backend` will install the backend dependencies

Then, you can run the server in development mode (live update):

- `npm run dev`

## Frontend

You need to install dependencies for this too, separate from backend.
- `npm install` inside `frontend` will install the frontend dependencies

Before running the frontend, you must build it.

- `npm run build`

You can run in development mode with

- `npm run dev`

Development has live reload for typescript, html and css files, but not for anyother files that go inside `public`, then you would need to build again

## Flash

The flash segment is composed of `.as` (ActionScript) files and their "compiled" SWFs. The `.as` files are just used to have proper documentation and should be able to be copy and pasted into the SWF. Use FFDEC to edit the SWFs and update the `.as` files accordingly.

# Deploying

## Backend

Go to `backend/src/env.ts` and update the ports for the HTTP and WebSocket server, and set the secret password that you wish

Build the server `npm run build` and then run it with `npm start`.

## Frontend

Go to `website/src/env.ts` and update the URLs for the websocket and the webserver that your client will use to reach your backend.

Build with `npm run build` and then run it with `npm run serve`.

## Proxy warning

In whichever proxy you may be using (nginx, etc) watch out and make sure that the timeout for idle connections is bigger than the amount it takes for the socket servers to ping (Most default configurations should work without any changes).