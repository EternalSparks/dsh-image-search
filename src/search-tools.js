/**
 * Search-by-image and image-download tools.
 *
 * Adapted from dsh-reverse-image-search (MIT, dsh-zcode-plugins contributors)
 * and re-declared with the current DSH defineTool schema so the tools load on
 * DSH 0.4.x without a hard dependency on core packages.
 *
 * @module dsh-image-search/search-tools
 */

import { mkdir, readFile, rm } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { searchByImage } from './engine.js'
import { downloadImage, MAX_IMAGE_BYTES } from './http.js'

const renderText = (_args, value) => [{ type: 'text', text: value }]

function optionalString(args, key) {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string' || value.length === 0) throw new Error(`${key} must be a non-empty string`)
  return value
}

function optionalLimit(args, fallback, max) {
  const value = args.limit
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new Error('limit must be a positive integer')
  }
  return Math.min(value, max)
}

function extensionFor(url) {
  try {
    const name = new URL(url).pathname
    const extension = extname(name).toLowerCase()
    return /^\.(png|jpe?g|webp|gif|bmp|avif)$/.test(extension) ? extension : '.png'
  } catch {
    return '.png'
  }
}

export function createSearchTools(resolvePath) {
  return [
    defineTool({
      name: 'image_search',
      description:
        'Reverse image search: find where an image comes from and what it shows. Give it a local ' +
        'image path or an image URL, never a text query; it opens the image in Baidu 识图 and returns ' +
        'the recognition phrase plus similar images and any matching pages. Use it to identify an ' +
        'avatar, a product photo, a screenshot, or the origin of a picture the user supplied.',
      parameters: {
        image_path: {
          type: 'string',
          description: 'Workspace-relative or absolute path of the image to search with.',
        },
        image_url: {
          type: 'string',
          description: 'Absolute http(s) URL of the image to search with.',
        },
        limit: {
          type: 'integer',
          description: 'Maximum similar images and pages to return. Defaults to 8, maximum 24.',
        },
        engine: {
          type: 'string',
          description: 'Search engine to use. Defaults to baidu, the only keyless engine reachable without a proxy.',
        },
      },
      output: { schema: { type: 'string' }, render: renderText },
      execute: async (args, exec) => {
        const imagePath = optionalString(args, 'image_path')
        const imageUrl = optionalString(args, 'image_url')
        if ((imagePath ? 1 : 0) + (imageUrl ? 1 : 0) !== 1) {
          throw new Error('provide exactly one of image_path or image_url')
        }
        const limit = optionalLimit(args, 8, 24)
        const engine = optionalString(args, 'engine')

        let queryPath
        let temporary = false
        if (imagePath) {
          const resolved = await resolvePath(imagePath, exec)
          const stats = await readFile(resolved).catch(() => undefined)
          if (!stats) throw new Error(`image not found: ${imagePath}`)
          if (stats.byteLength > MAX_IMAGE_BYTES) {
            throw new Error(`image is ${stats.byteLength} bytes, above the 25 MB limit`)
          }
          queryPath = resolved
        } else {
          queryPath = join(tmpdir(), 'dsh-image-search', `query-${Date.now()}${extensionFor(imageUrl)}`)
          await downloadImage(imageUrl, queryPath)
          temporary = true
        }

        try {
          const outcome = await searchByImage({ imagePath: queryPath, engine, limit })
          return JSON.stringify({
            query: imagePath ? { source: 'path', value: imagePath } : { source: 'url', value: imageUrl },
            ...outcome,
          }, null, 2)
        } finally {
          if (temporary) await rm(queryPath, { force: true }).catch(() => undefined)
        }
      },
    }),
    defineTool({
      name: 'image_download',
      description:
        'Download one image URL (for example a similar image from image_search) into the workspace ' +
        'and return the written path.',
      parameters: {
        url: { type: 'string', description: 'Image URL to download.', required: true },
        path: {
          type: 'string',
          description: 'Output path; relative paths resolve against the workspace. Defaults to image-search/image-<timestamp>.<ext>.',
        },
      },
      output: { schema: { type: 'string' }, render: renderText },
      execute: async (args, exec) => {
        const url = optionalString(args, 'url')
        if (!url) throw new Error('url is required')
        let parsed
        try {
          parsed = new URL(url)
        } catch {
          throw new Error('url must be an absolute http(s) URL')
        }
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          throw new Error('url must use http or https')
        }
        const target = optionalString(args, 'path') ?? `image-search/image-${Date.now()}${extensionFor(url)}`
        const resolved = await resolvePath(target, exec)
        await mkdir(dirname(resolved), { recursive: true })
        const { bytes, contentType } = await downloadImage(url, resolved)
        return JSON.stringify({ path: resolved, bytes, contentType, sourceUrl: url }, null, 2)
      },
    }),
  ]
}
