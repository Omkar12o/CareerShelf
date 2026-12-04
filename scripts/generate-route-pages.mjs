#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Generate a real index.html for every public static route after `vite build`.
//
// GitHub Pages serves a folder's index.html for /CareerShelf/<route> and
// returns HTTP 200 for it. Without these files every deep link falls through
// to 404.html, which renders fine but reports status 404 to crawlers.
//
// Usage:
//   node scripts/generate-route-pages.mjs <outDir> [base] [siteOrigin]
//
//   outDir      build output directory (e.g. pages-dist)
//   base        deploy base path, default /CareerShelf/
//   siteOrigin  canonical origin, default https://omkar12o.github.io
//
// Dynamic routes (/products/:slug, /services/:slug, /projects/:slug, ...) keep
// using 404.html as the SPA fallback.
// ---------------------------------------------------------------------------

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const outDir = process.argv[2]
if (!outDir) {
  console.error('Usage: node scripts/generate-route-pages.mjs <outDir> [base] [siteOrigin]')
  process.exit(1)
}

const rawBase = process.argv[3] || '/CareerShelf/'
const siteOrigin = (process.argv[4] || 'https://omkar12o.github.io').replace(/\/+$/, '')
const base = `/${rawBase.replace(/^\/+|\/+$/g, '')}/`

// The absolute URL of the social preview image, as required by the task.
const OG_IMAGE = `${siteOrigin}${base}og-image.png`

const HOME_TITLE = 'CareerShelf — Projects, interview prep & careers for tech students'
const HOME_DESCRIPTION =
  'Ready-made college projects with source code, documentation, PPT and viva Q&A - plus interview preparation and career support for BCA, MCA, BSc CS and BE/BTech students.'

// Per-route metadata. `dir` is the output folder; `null` means the root
// index.html. `urlPath` is appended to the base for the canonical / og:url.
const ROUTES = [
  {
    dir: null,
    urlPath: '',
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
  {
    dir: 'products',
    urlPath: 'products',
    title: 'Digital products for job seekers · CareerShelf',
    description:
      'Shop digital ebooks, HR contact lists, interview question sets, resume guides, 1-on-1 consultancy calls, and referral connections to help you land your next job.',
  },
  {
    dir: 'projects',
    urlPath: 'projects',
    title: 'College projects with source code, docs & PPT · CareerShelf',
    description:
      'Browse ready-made mini and final-year projects for BCA, MCA, BSc CS and BE/BTech - filtered by year, domain and technology. Source code, documentation, PPT and viva Q&A included.',
  },
  {
    dir: 'interview-prep',
    urlPath: 'interview-prep',
    title: 'Interview preparation for freshers · CareerShelf',
    description:
      'Question banks, DSA practice, and HR frameworks for campus and off-campus interviews - built for BCA, MCA, BSc CS and BE/BTech freshers.',
  },
  {
    dir: 'careers',
    urlPath: 'careers',
    title: 'Careers, referrals & HR contacts for freshers · CareerShelf',
    description:
      'Referral introductions, verified HR contacts, and internship leads for final-year students and recent passouts in tech.',
  },
  {
    dir: 'services',
    urlPath: 'services',
    title: 'Projects & Services · CareerShelf',
    description:
      'Fixed-price college projects, custom builds, UI/UX design and Flutter apps - with a clear plan, timeline and quote before any work starts.',
  },
  {
    dir: 'about',
    urlPath: 'about',
    title: 'About CareerShelf · CareerShelf',
    description:
      'CareerShelf helps BCA, MCA, BSc CS and BE/BTech students ship better projects, prepare for interviews and land their first tech job.',
  },
  {
    dir: 'contact',
    urlPath: 'contact',
    title: 'Contact CareerShelf · CareerShelf',
    description:
      'Questions about a product, a refund, or a resource you wish existed? Contact the CareerShelf team on email or WhatsApp - we read every message.',
  },
]

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildHead(route) {
  const canonical = `${siteOrigin}${base}${route.urlPath}`
  const title = escapeHtml(route.title)
  const description = escapeHtml(route.description)
  const image = escapeHtml(OG_IMAGE)

  return [
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:site_name" content="CareerShelf" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="CareerShelf - projects, interview prep and careers" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ]
}

function renderHtml(template, route) {
  let html = template

  // Replace the document title.
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(route.title)}</title>`)

  // Replace the description meta (Vite keeps it across multiple lines).
  const descriptionTag = `<meta name="description" content="${escapeHtml(route.description)}" />`
  const descriptionPattern = /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i
  if (descriptionPattern.test(html)) {
    html = html.replace(descriptionPattern, descriptionTag)
  } else {
    html = html.replace(/<\/head>/i, `    ${descriptionTag}\n  </head>`)
  }

  // Drop any previously generated social tags so the script is idempotent.
  html = html.replace(/[ \t]*<meta\s+(?:property|name)="(?:og:|twitter:)[^"]*"[^>]*\/?>\s*\n?/gi, '')
  html = html.replace(/[ \t]*<link\s+rel="canonical"[^>]*\/?>\s*\n?/gi, '')

  // Insert the per-route head tags right before </head>.
  const block = buildHead(route)
    .map((line) => `    ${line}`)
    .join('\n')
  html = html.replace(/[\t ]*<\/head>/i, `${block}\n  </head>`)

  return html
}

const templatePath = path.join(outDir, 'index.html')
const template = await readFile(templatePath, 'utf8')

for (const route of ROUTES) {
  const html = renderHtml(template, route)
  const target = route.dir
    ? path.join(outDir, route.dir, 'index.html')
    : templatePath

  if (route.dir) {
    await mkdir(path.dirname(target), { recursive: true })
  }
  await writeFile(target, html, 'utf8')
  console.log(`generated ${path.relative(outDir, target) || 'index.html'}`)
}

console.log(`\nRoute pages generated in ${outDir}`)
console.log(`og:image -> ${OG_IMAGE}`)
