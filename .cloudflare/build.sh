#!/bin/bash
set -e
set -o pipefail

# 1. 実行場所をリポジトリルートに固定
cd "$(dirname "$0")/.."

# 2. ビルド番号（コミットSHA 先頭7桁）を Vite へ渡す。WORKERS_CI_* は Workers Builds、CF_PAGES_* は Pages の変数
#    サイト情報の #site-build-number は React が import.meta.env.VITE_BUILD_NUMBER で描画する（vite.config.ts の define）
BUILD_SHA="${WORKERS_CI_COMMIT_SHA:-${CF_PAGES_COMMIT_SHA:-$(git rev-parse HEAD 2>/dev/null || echo local)}}"
BUILD_NUMBER=$(printf '%.7s' "$BUILD_SHA")
export VITE_BUILD_NUMBER="${BUILD_NUMBER}"

# 3. 依存のインストールと Vite ビルド（型チェック込み）。JS/CSS の最小化は Vite が行う
npm ci
npm run build

# 4. 成果物を公開するディレクトリ（deploy/）へ配置
rm -rf deploy
mv dist deploy
# Workers は .html や末尾スラッシュの転送が 307 なので、Pages と同じ 308 にする（Pages には要らない）
if [ -n "${WORKERS_CI}" ]; then cp workers/site/_redirects deploy/_redirects; fi

# 5. JSONの最適化 (jqの代わりにNode.jsを使用)。港湾データは配信元（R2）から読むので deploy/data はない
node -e '
const fs = require("fs");
const path = require("path");

function walk(dir) {
  fs.readdirSync(dir).forEach(f => {
    let p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (p.endsWith(".json") || p.endsWith(".geojson")) {
      optimize(p);
    }
  });
}
function optimize(p) {
  let data = JSON.parse(fs.readFileSync(p, "utf8"));
  const round = (val) => typeof val === "number" ? Math.round(val * 100000) / 100000 : val;
  const processGeo = (obj) => {
    if (Array.isArray(obj)) return obj.map(processGeo);
    if (obj !== null && typeof obj === "object") {
      for (let key in obj) {
        if (key === "coordinates") obj[key] = processGeo(obj[key]);
        else obj[key] = processGeo(obj[key]);
      }
    }
    return round(obj);
  };
  fs.writeFileSync(p, JSON.stringify(p.endsWith(".geojson") ? processGeo(data) : data));
  console.log("Optimized:", p);
}
["deploy/style"].forEach(walk);
optimize("deploy/manifest.json");
'

# 6. 静的配信する CSS（public/css）の最適化
if [ -d "deploy/css" ]; then
  find deploy/css -name '*.css' | while read file; do
    npx -p esbuild esbuild "$file" --minify --outfile="$file.min" && mv "$file.min" "$file"
  done
fi

# 7. robots.txt（Production のみ）。sitemap.xml は Vite のプリレンダリングで生成済み（lastmod は航路詳細の情報確認日）で、Production 以外では公開しない
if [ "${WORKERS_CI_BRANCH:-${CF_PAGES_BRANCH}}" = "main" ]; then
  printf 'User-agent: *\nAllow: /\n\nSitemap: https://searoute.info/sitemap.xml\n' > deploy/robots.txt
else
  rm -f deploy/sitemap.xml
fi
