#!/usr/bin/env bash

bunx concurrently 'bun --cwd webapp dev' 'bun build server/main.ts --production --target=bun --outfile dist/server/main.js --watch'
