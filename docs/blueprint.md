# **App Name**: SEO Rocket

## Core Features:

- URL Queue: Queue URLs individually or in bulk via newline or comma-separated input. Support a pending → scraping → generating → saving → completed/failed status lifecycle. Implement start, pause, resume, and retry controls. Handles batches of at least 200 URLs.
- Scraper and Cleaner: Fetch the HTML for each URL; clean it by removing script and style elements, and stripping attributes from all elements (except meta), preserving the original meta elements. Save raw and cleaned snapshots.
- Data Extraction: Extract existing SEO tags (title, meta description, h1s). Generate tag counts, and save all visible body text for context.
- AI Suggestion Engine: Send cleaned HTML snapshots and URLs to an AI endpoint that functions as a tool to return 10 SEO suggestions for the given content, following specified rules for length, style, diversity and content accuracy.
- Persistence Layer: Store a versioned content record per URL including URL, timestamps, raw/cleaned HTML, extracted tags/counts, body text and AI suggestions with a timestamp. Each re-run creates a new version linked back to the original URL.
- Results UI: Display existing tags, tag inventory, and the 10 AI suggestions. Provide one-click copy buttons for title, description, and h1 elements.
- Logs and Diagnostics: A Logs view shows chronological events with levels, job id, URL, and details. Include controls to filter by event type and clear logs. Surface common failure modes with actionable messages.

## Style Guidelines:

- Primary color: Deep Indigo (#663399), evoking depth, strategy, and SEO focus. RGB(102,51,153)
- Background color: Very light gray (#F0F0F0), offering a clean, neutral backdrop to emphasize content.  RGB(240,240,240)
- Accent color: Teal (#008080) for highlights, conveying precision. RGB(0,128,128)
- Font pairing: 'Space Grotesk' (sans-serif) for headlines, 'Inter' (sans-serif) for body text.
- Simple line icons to represent different actions and content types, with a focus on clarity.
- Clean and structured layout, prioritizing data clarity. Use clear sections for URL queue, scraping results, and AI suggestions.
- Subtle transitions and loading animations to enhance user experience during scraping and AI processing.