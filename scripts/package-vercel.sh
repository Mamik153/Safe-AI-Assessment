#!/bin/sh
set -eu

output=.vercel/output
func="$output/functions/app.func"
mkdir -p "$output/static" "$func/dist/client" "$func/dist/server"
cp -R dist/client/assets dist/client/vite.svg "$output/static/"
cp dist/client/index.html "$func/dist/client/"
cp -R dist/ssg/. "$func/dist/ssg"

# Bundle both Node entry points so the function runs independently of node_modules.
bun build server/vercel.ts --target=node --production --outfile="$func/index.mjs"
bun build dist/server/entry-server.js --target=node --production --outfile="$func/dist/server/entry-server.js"
echo '{"type":"module"}' > "$func/package.json"
echo '{"runtime":"nodejs24.x","handler":"index.mjs","launcherType":"Nodejs"}' > "$func/.vc-config.json"
echo '{"version":3,"routes":[{"handle":"filesystem"},{"src":"/(.*)","dest":"/app"}]}' > "$output/config.json"
