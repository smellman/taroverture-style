import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"
import { generateSprite } from "@unvt/sprite-one"

// @rapideditor/temaki has no JS API: it ships data/icons.json (icon list) and icons/*.svg
const require = createRequire(import.meta.url)
const temakiDir = path.dirname(require.resolve("@rapideditor/temaki/package.json"))
const icons = JSON.parse(fs.readFileSync(path.join(temakiDir, "data/icons.json"), "utf8"))

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.join(__dirname, "_icons")
const SIZE = 15

fs.mkdirSync(outDir, { recursive: true })

// viewBoxes that keep their original size instead of being scaled to 15px
const KEEP_ORIGINAL_SIZE = ["0 0 20 48", "0 0 22 48"]

// Force width/height to 15px; the original viewBox is kept so the icon scales to fit
const resize = (svg) =>
  svg.replace(/<svg\b[^>]*>/, (tag) => {
    const viewBox = tag.match(/viewBox="([^"]*)"/)?.[1]
    let [width, height] = [SIZE, SIZE]
    if (KEEP_ORIGINAL_SIZE.includes(viewBox)) {
      ;[, , width, height] = viewBox.split(/\s+/)
    }
    return tag
      .replace(/\s(width|height)="[^"]*"/g, "")
      .replace(/^<svg/, `<svg width="${width}" height="${height}"`)
  })

Object.keys(icons).forEach((name) => {
  const src = path.join(temakiDir, "icons", `${name}.svg`)
  if (!fs.existsSync(src)) {
    console.warn(`skip: ${name}.svg not found`)
    return
  }
  const svg = fs.readFileSync(src, "utf8")
  fs.writeFileSync(path.join(outDir, `${name}.svg`), resize(svg))
})

console.log(`wrote ${Object.keys(icons).length} icons to ${outDir}`)

// Build SDF sprite (docs/sprite/sprite.{json,png} and docs/sprite/sprite@2x.{json,png}) from _icons
const spriteDir = path.join(__dirname, "docs", "sprite")
fs.mkdirSync(spriteDir, { recursive: true })
await generateSprite(path.join(spriteDir, "sprite"), [outDir], [1, 2], true)
console.log(`wrote SDF sprite to ${spriteDir}`)
