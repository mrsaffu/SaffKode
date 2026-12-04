# Safwan Ahmad Portfolio — Application Documentation

This guide describes the application as implemented in the repository. It is written for both beginners who want to understand the project and developers who need to run, maintain, or extend it.

## Contents

1. [Application overview](#application-overview)
2. [Architecture and request flow](#architecture-and-request-flow)
3. [Pages, routes, and visitor workflows](#pages-routes-and-visitor-workflows)
4. [Frontend implementation](#frontend-implementation)
5. [Component and module catalog](#component-and-module-catalog)
6. [Backend implementation](#backend-implementation)
7. [REST API reference](#rest-api-reference)
8. [Content and asset maintenance](#content-and-asset-maintenance)
9. [Technologies and dependencies](#technologies-and-dependencies)
10. [Configuration](#configuration)
11. [Local development](#local-development)
12. [Build and deployment](#build-and-deployment)
13. [Security, accessibility, and errors](#security-accessibility-and-errors)
14. [Current boundaries and maintenance notes](#current-boundaries-and-maintenance-notes)
15. [Repository map](#repository-map)

---

## Application overview

This is a personal portfolio website for Safwan Ahmad. It presents profile information, services, projects, work experience, skills, education, certifications, and articles. It is a public, read-only site; it has no visitor accounts or administration area.

The repository contains two applications:

- **Frontend:** React single-page application (SPA), developed and bundled with Vite.
- **Backend:** Node.js and Express REST API that supplies content to the frontend.

The backend currently reads content from JavaScript data modules. Mongoose connection setup is present, but feature content is not currently queried from MongoDB. Editing portfolio content therefore means changing source data and deploying the relevant app.

### Feature status

Implemented page areas include home, about, services and service details, projects and project details, experience, skills, education, certifications, and blog/article pages. The contact route currently shows a “Coming soon” placeholder. The newsletter form shows a browser-only confirmation; it does not save an email or call the backend.

---

## Architecture and request flow

The frontend and backend run as separate processes. In development, Vite forwards requests under /api to the backend on port 5000. In production, configure the frontend API URL or use a reverse proxy that sends API requests to Express.

    Browser
      -> React route and page feature
      -> useApi hook
      -> feature API module
      -> shared Fetch client
      -> Express middleware
      -> versioned API route
      -> controller
      -> service
      -> JavaScript data module
      -> JSON response

Mongoose is a separate infrastructure connection initialized by the backend. The health endpoint reports its connection state. Feature services currently read the JavaScript data modules rather than MongoDB.

### Request lifecycle

1. A visitor opens a URL such as /projects or /blog/example-article.
2. React Router selects the matching page component.
3. The page calls an API function, usually through useApi.
4. The shared client sends a Fetch request to the configured API base URL.
5. In local development, Vite proxies relative /api/v1 requests to Express.
6. Express applies security headers, CORS, compression, logging, body parsing, and API rate limiting.
7. The route invokes a controller. The controller passes parameters to a service.
8. The service reads the relevant data module, applies filtering or slug lookup, and returns content.
9. ApiResponse wraps successful results in a consistent envelope.
10. The client parses the JSON; useApi exposes unwrapped data, loading state, error, and retry to the page.

The frontend presents loading and failed-request states. It does not silently replace unavailable API content with a local copy.

---

## Pages, routes, and visitor workflows

### Route list

| URL             | Page                | Behavior                                                                    |
| --------------- | ------------------- | --------------------------------------------------------------------------- |
| /               | Home                | Portfolio overview assembled for the homepage                               |
| /about          | About               | Profile, story, values, journey, and credentials                            |
| /services       | Services            | Service cards, process, technologies, and calls to action                   |
| /services/:slug | Service details     | Full details for one service                                                |
| /projects       | Projects            | Project list with category and text search                                  |
| /projects/:slug | Project details     | Case study, stack, screenshots, challenges, and outcomes                    |
| /experience     | Experience          | Experience timeline, education, and certification highlights                |
| /skills         | Skills              | Skills, tools, soft skills, and learning approach                           |
| /education      | Education           | Education timeline and statistics                                           |
| /certifications | Certifications      | Certification cards and statistics                                          |
| /blog           | Blog                | Article filters, search, featured/recent content, topics, newsletter card   |
| /blog/:slug     | Article             | Article body, table of contents, reading progress, related content, sharing |
| /contact        | Contact placeholder | Reusable “Coming soon” page                                                 |
| Any other URL   | Not found           | Not-found page with a route back into the site                              |

The route table is in frontend/src/routes/AppRoutes.jsx. The navigation and footer provide persistent links. BrowserRouter uses history URLs; a production static host must return the frontend index page for valid nested routes.

### Visitor workflows

#### Browse and filter projects

1. Open /projects.
2. Select a category or enter a search term.
3. After typing stops for 300 ms, the page sends category and search to the project API.
4. The backend filters by project title, short description, and technology names.
5. Select a project to open its slug route and case study.

#### Read a blog article

1. Open /blog.
2. Select a category or type a search term. Category/search values may also initialize from the URL.
3. Open an article to read its content, metadata, resources, and related material.
4. Use the table of contents to jump to sections. An IntersectionObserver updates the active section during scrolling.
5. The reading progress indicator follows the article scroll position.
6. The bookmark toggle is saved in local storage for that article in the current browser.
7. Sharing links open supported social destinations; the article also includes a copy/share-link action. Code blocks provide a copy button.

#### Change the color theme

A script in the HTML shell sets the theme before React mounts to reduce a flash of incorrect colors. A saved preference takes priority; otherwise the browser’s light/dark preference is used, with dark as fallback. The Navbar theme control toggles the setting. ThemeContext stores it in local storage.

#### Contact Safwan

The /contact page is currently a placeholder. Some call-to-action and social components use mailto or external profile links, but there is no contact submission endpoint. The newsletter form only changes its message in the browser and does not subscribe the visitor.

---

## Frontend implementation

### Application shell

The entry point renders React in StrictMode, imports global CSS, and registers global browser error handlers. App wraps the site in BrowserRouter and ThemeProvider. The persistent shell contains the Navbar, route content, Footer, and ScrollToTop helper.

AppRoutes declares the route table and wraps page changes with Framer Motion’s AnimatePresence. Routes currently use regular static imports; route-level lazy loading is not configured.

The global error handlers in main.jsx create a full-screen diagnostic overlay containing a browser-side error message or stack. This is useful while developing; review whether this should be enabled in production.

### Data loading and state

Feature pages call domain API functions from frontend/src/services/api. Most use useApi, which:

- begins in a loading state;
- calls the supplied API function on mount or when its dependencies change;
- stores returned data or an error;
- exposes retry to page error states; and
- avoids setting React state after the component unmounts.

The hook does not cancel the underlying Fetch request. A request already in progress can finish after a newer filter or slug request.

Most state belongs to individual pages. Theme is the only shared React context. There is no Redux or other global state library.

The home page uses one aggregate request so its sections share one payload. Dedicated pages call their own endpoints. Project/blog filters are sent as query parameters; skill-category filtering happens in the browser after the skill list is loaded.

### API client

The shared API client uses the browser Fetch API. VITE_API_BASE_URL controls its base URL; without that value it uses the relative path /api/v1. It parses JSON, throws ApiClientError for network failures or non-success responses, and carries HTTP status and server-provided errors when available.

Domain modules expose functions such as getProjects, getProjectBySlug, getServices, and getBlogBySlug. A generic apiPost helper is available, but no backend POST feature route is currently implemented.

### Styling and motion

- styles/global.css contains reset and base styles.
- styles/tokens.css contains shared color, spacing, typography, radius, shadow, and layout variables.
- Most components and feature sections use CSS Modules for scoped styling.
- Framer Motion wrappers and shared variants provide fade, reveal, slide, stagger, parallax, and page transitions.
- useReducedMotion tracks the browser setting. Animation helpers can remove movement transforms and use shorter opacity transitions. Global CSS also reduces animation and transition durations.
- lucide-react and react-icons provide interface, brand, and technology icons.

### Static images

Vite-imported frontend images live under frontend/src/assets. Hero and service-detail artwork is organized into subfolders. Project screenshot assets are mapped to project slugs. Blog artwork is selected from a data-driven theme map.

An image also exists under backend/public/images. Express static-file serving is commented out in app.js, so that file is not currently exposed as an HTTP image directory by the backend.

---

## Component and module catalog

Most JSX components have a same-named CSS Module. Barrel index files re-export shared components for convenient imports. This catalog covers the component source files and their roles.

### Application and routing modules

| Module                     | Responsibility                                                        |
| -------------------------- | --------------------------------------------------------------------- |
| main.jsx                   | Mounts React, imports global styles, installs browser error overlays  |
| app/App.jsx                | BrowserRouter, theme provider, persistent page shell                  |
| app/ThemeContext.jsx       | Theme state, local-storage persistence, document data-theme attribute |
| routes/AppRoutes.jsx       | Public route table and animated transitions                           |
| routes/NotFoundPage.jsx    | Unknown-route page                                                    |
| routes/PlaceholderPage.jsx | Reusable “Coming soon” page used for /contact                         |

### Layout components

| Component      | Responsibility                                                |
| -------------- | ------------------------------------------------------------- |
| Navbar         | Desktop navigation and theme control; opens mobile navigation |
| MobileMenu     | Small-screen navigation panel and close/theme actions         |
| Footer         | Site footer, navigation, and contact/social links             |
| ScrollToTop    | Resets scroll position when the route changes                 |
| PageContainer  | Shared page-width wrapper with selectable HTML element        |
| Section        | Shared section spacing and optional visual treatment          |
| SectionHeading | Eyebrow, title, highlight, and description layout             |
| Breadcrumb     | Accessible breadcrumb navigation from supplied items          |

### Shared content components

| Component       | Responsibility                                           |
| --------------- | -------------------------------------------------------- |
| BrandIcons      | Brand/tool icon exports with fallbacks                   |
| CredentialCard  | Displays one credential or certification                 |
| CTABanner       | Reusable call-to-action panel; may provide an email link |
| EmptyState      | No-results or no-content message                         |
| ErrorState      | Failed-load message and optional retry                   |
| LoadingState    | Loading skeleton arrangements                            |
| ProcessSteps    | Ordered process/workflow steps                           |
| ProjectCard     | Project summary card                                     |
| ServiceCard     | Service summary card                                     |
| SkillCard       | Skill summary card                                       |
| SocialLinks     | Social profile links                                     |
| StatCard        | One icon/value/label statistic                           |
| TechBadge       | Small technology label                                   |
| TechStackStrip  | Technology strip with normalized names/icons             |
| Timeline        | Timeline layout container                                |
| TimelineItem    | Individual timeline event row                            |
| common/index.js | Barrel exports for shared content components             |

### UI primitives

These pieces establish consistent appearance and interaction. Some are available for future page work and are not necessarily used on every current route.

| Component                   | Responsibility                                           |
| --------------------------- | -------------------------------------------------------- |
| Accordion and AccordionItem | Expandable content groups                                |
| Badge                       | Status/category label                                    |
| Button                      | Button and internal navigation link variants             |
| Card                        | General content surface                                  |
| GlassCard                   | Translucent/elevated content surface                     |
| IconButton                  | Compact icon-only action                                 |
| Input                       | Styled single-line field                                 |
| Modal                       | Dialog overlay with close behavior                       |
| Select                      | Styled select control                                    |
| Skeleton                    | Basic loading placeholder                                |
| Textarea                    | Styled multi-line field                                  |
| Tooltip                     | Hover/focus label                                        |
| TechnologyIcon              | Normalizes technology names and selects an icon/fallback |
| ui/index.js                 | Barrel exports for UI primitives                         |

### Animation components and files

| Module                  | Responsibility                                            |
| ----------------------- | --------------------------------------------------------- |
| FadeIn                  | Opacity entrance wrapper                                  |
| PageTransition          | Route entrance and exit transition                        |
| Parallax                | Scroll/motion-based offset wrapper                        |
| Reveal                  | Viewport-triggered reveal wrapper                         |
| SlideUp                 | Vertical entrance wrapper                                 |
| Stagger and StaggerItem | Parent/child staggered animation                          |
| variants.js             | Shared Framer Motion states and reduced-motion conversion |
| animation/index.js      | Barrel exports for animation helpers                      |

### Feature pages and page sections

| Feature        | Components and responsibility                                                                                                                                                                                                                                                                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home           | HomePage coordinates the aggregate request. Hero presents the introduction and statistics; AboutPreview summarizes the profile; SkillsPreview, ServicesPreview, FeaturedProjects, JourneyPreview, and BlogPreview show selected content; CTA closes with a contact-oriented action.                                                                                                                |
| About          | AboutPage composes AboutHero, MyStory, ProfessionalJourney, CredentialsPreview, and CTA. MyStory can display values and interests. BeyondCode and WhatDrivesMe are in the folder but are not currently rendered by AboutPage.                                                                                                                                                                      |
| Services       | ServicesPage composes ServicesHero, ServicesGrid, process steps, technology strip, and CTA. ServiceDetailsPage uses ServiceDetailsHero, ServiceOverview, ProblemsSolved, WhatYouGet, ServiceProcess, ServiceTechStack, IdealFor, FeaturedCaseStudy, ServiceFAQ, RelatedServices, and CTA.                                                                                                          |
| Projects       | ProjectsPage combines ProjectsHero, ProjectsFilterBar, ProjectsGrid, TechStackStrip, ProcessSteps, and CTA. ProjectDetailsPage presents overview, links/stats, FeaturesCarousel, TechStackDetailGrid, ScreenshotGallery, challenge/result ChecklistBlocks, and CTA. SectionNav is an additional sticky section-navigation component in the feature folder; it is not currently imported by a page. |
| Experience     | ExperiencePage uses ExperienceHero, ExperienceTimeline, and EducationCertifications to bring work and credential information together.                                                                                                                                                                                                                                                             |
| Skills         | SkillsPage uses SkillsHero, SkillsFilterBar, SkillsGrid, ToolsGrid, and SoftSkillsAndLearning. Category filtering happens in the page after data loads.                                                                                                                                                                                                                                            |
| Education      | EducationPage uses EducationHero and EducationTimeline, then CTA.                                                                                                                                                                                                                                                                                                                                  |
| Certifications | CertificationsPage uses CertificationsHero and CertificationsGrid, then CTA.                                                                                                                                                                                                                                                                                                                       |
| Blog list      | BlogPage combines BlogHero, FeaturedArticles, BlogCard, and NewsletterCard with category/search controls and topic links.                                                                                                                                                                                                                                                                          |
| Blog article   | ArticlePage renders article sections, contents/progress controls, BlogArtwork, related BlogCards, share/resource panels, code blocks, adjacent-article links, and NewsletterCard.                                                                                                                                                                                                                  |
| Contact        | The contact feature directory contains only a placeholder file. /contact uses PlaceholderPage.                                                                                                                                                                                                                                                                                                     |

#### Feature-specific helpers

- **features/projects/data/projectImages.js** maps project slugs to imported hero and screenshot images. The key must match the project record slug.
- **features/services/sections/serviceIcons.js** maps icon keys from service records to lucide-react icons.
- **services/utils/serviceHeroImages.js** maps service slugs to local service-detail hero art.
- **features/blog/components/blogArtwork.data.js** supplies theme data used by BlogArtwork.

---

## Backend implementation

### Process startup and configuration

server.js is the process entry point. It loads the Express app and environment configuration, attempts the Mongoose connection, starts the HTTP listener, and closes the server/database on SIGINT or SIGTERM. The default port is 5000.

If MONGODB_URI is empty, the connection is skipped and the API starts. If a URI is provided but the initial connection fails, the process exits. Content services still read JavaScript data modules; adding a Mongo URI does not migrate or populate portfolio content.

### Middleware and request handling

The Express app applies middleware in this order:

1. Helmet security headers. Content Security Policy is disabled in development and uses Helmet defaults in production.
2. CORS allowlist. Configured client origins are accepted; localhost Vite origins are allowed in development.
3. Compression.
4. Pino HTTP request logging, with health checks skipped and cookie/authorization headers redacted.
5. JSON and URL-encoded body parsers, each limited to 10 KB.
6. /health routes.
7. The configured API prefix protected by the general rate limiter.
8. Not-found handler followed by the centralized error handler.

The general rate-limit defaults are 100 requests per 15 minutes. A stricter contact limiter defaults to 5 requests per hour, but no contact route currently uses it.

### Route, controller, service, and data layers

Each API domain follows a small layered pattern:

- **Route:** Maps an HTTP method/path to a controller.
- **Controller:** Reads query/path values, invokes a service, and prepares the response.
- **Service:** Applies feature behavior, such as filtering, slug lookup, or payload assembly.
- **Data module:** Holds content in JavaScript objects and arrays.
- **Utility:** Provides response, error, and async-handler helpers.

Controllers are thin. Services currently use static data modules rather than repositories or Mongoose models. The models and validators directories contain placeholders only.

### Backend module catalog

| Directory/module                         | Purpose                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| app.js                                   | Express app, middleware, health/API mounts, error-handler order           |
| server.js                                | Starts listener, manages Mongoose, handles process signals                |
| config/env.js                            | Loads dotenv values and exposes normalized configuration                  |
| config/db.js                             | Optional Mongoose connection, events, disconnect helper                   |
| config/logger.js                         | Pino logger; pretty output in development and JSON otherwise              |
| controllers/about.controller.js          | About response                                                            |
| controllers/blogs.controller.js          | Blog list/filter and article detail responses                             |
| controllers/certifications.controller.js | Certification response                                                    |
| controllers/education.controller.js      | Education response                                                        |
| controllers/experience.controller.js     | Experience response                                                       |
| controllers/portfolio.controller.js      | Aggregate homepage response                                               |
| controllers/projects.controller.js       | Project list/filter and detail responses                                  |
| controllers/services.controller.js       | Service list and detail responses                                         |
| controllers/skills.controller.js         | Skills response                                                           |
| data/about.data.js                       | Profile, story, values, interests, journey, credentials, education detail |
| data/blogs.data.js                       | Article collection and topics                                             |
| data/certifications.data.js              | Certification statistics and records                                      |
| data/education.data.js                   | Education statistics and records                                          |
| data/experience.data.js                  | Experience, education, and certification timeline data                    |
| data/portfolio.data.js                   | Homepage-specific summaries and featured content                          |
| data/projects.data.js                    | Case studies, filters, stats, process, technology list                    |
| data/services.data.js                    | Service catalogue and detailed service content                            |
| data/skills.data.js                      | Skills, categories, tools, soft skills, learning approach                 |
| middleware/errorHandler.js               | Safe API error responses and server-side logging                          |
| middleware/notFoundHandler.js            | Converts unmatched requests into API 404 errors                           |
| middleware/rateLimiter.js                | General and reserved contact limiters                                     |
| middleware/requestLogger.js              | Structured request logs and sensitive-header redaction                    |
| routes/health.routes.js                  | Uptime, DB state, timestamp response                                      |
| routes/v1/*.routes.js                    | Domain routes under the API prefix                                        |
| services/*.service.js                    | Domain payload assembly, filtering, slug lookup                           |
| utils/ApiError.js                        | Operational error class and status factories                              |
| utils/ApiResponse.js                     | Standard successful response envelope                                     |
| utils/asyncHandler.js                    | Forwards rejected async controller work to Express error handling         |

The backend has a public image directory, but Express static-file serving is not enabled. Use frontend assets for bundled public images or explicitly configure backend static serving before expecting backend files to be available over HTTP.

---

## REST API reference

The default API base is http://localhost:5000/api/v1. The API is public and read-only. There are no authentication, create/update/delete, pagination, or contact-submission endpoints in the current route table.

### Successful response

    {
      "success": true,
      "data": {},
      "message": "Success",
      "meta": {}
    }

The data property depends on the endpoint. meta defaults to an empty object.

### Error response

    {
      "success": false,
      "message": "Resource not found",
      "errors": []
    }

Unexpected errors are logged and return a generic message. In development, a stack property may also be returned. Unknown routes return 404. Missing project, service, or article slugs return a not-found response.

### Endpoints

| Method and path            | Query/path values            | Data returned                                                                                               |
| -------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| GET /health                | None                         | Uptime, Mongoose state, timestamp inside the success envelope                                               |
| GET /api/v1/               | None                         | API name and version                                                                                        |
| GET /api/v1/portfolio      | None                         | Homepage slices: about, hero stats, skills, services, projects, experience, education, certifications, blog |
| GET /api/v1/about          | None                         | Profile, story, values, interests, journey, certifications, education                                       |
| GET /api/v1/services       | None                         | Service list, development process, technology names                                                         |
| GET /api/v1/services/:slug | Service slug                 | Service record, resolved related services, detailed technologies                                            |
| GET /api/v1/projects       | Optional category and search | Matching projects, filter labels, stats, process, technologies, total                                       |
| GET /api/v1/projects/:slug | Project slug                 | Full project case study                                                                                     |
| GET /api/v1/experience     | None                         | Hero stats/quote, experience, education, certifications                                                     |
| GET /api/v1/skills         | None                         | Hero stats/quote, categories, skills, tools, soft skills, learning approach, footer stats                   |
| GET /api/v1/education      | None                         | Hero stats and education records                                                                            |
| GET /api/v1/certifications | None                         | Hero stats and certification records                                                                        |
| GET /api/v1/blogs          | Optional category and search | Sorted posts, featured article, categories, topics, summary stats, total                                    |
| GET /api/v1/blogs/:slug    | Article slug                 | Full article, related articles, adjacent previous/next records                                              |

### Filtering behavior

- Project category matching is exact. Search is trimmed and case-insensitive across title, short description, and technology names.
- Blog category matching is exact. Search is trimmed and case-insensitive across title, excerpt, category, and tags.
- Blog list results are newest first. Related posts are ranked by shared tag count; previous/next records come from that sorted list.
- Skills are returned as a complete set and filtered by the frontend.

Example request:

    curl "http://localhost:5000/api/v1/projects?category=Full%20Stack&search=react"

### Frontend response handling

The client parses JSON and throws ApiClientError if Fetch fails or the HTTP status is not successful. For successful responses, useApi unwraps the envelope’s data field. A page therefore reads values such as data.projects rather than data.data.projects.

---

## Content and asset maintenance

There is no CMS or admin interface. Edit source-controlled JavaScript data, then deploy the changed app.

### Update content

1. Find the domain file under backend/src/data.
2. Edit or add a record using the shape of nearby records.
3. Keep category names consistent with filter labels.
4. For detail pages, use unique, URL-safe slugs.
5. Restart the backend in development if Nodemon has not reloaded it; it watches JavaScript and JSON files under backend/src.
6. Deploy the backend to publish the content.

The homepage has separate curated summaries in portfolio.data.js. Changing a dedicated dataset does not automatically change its matching homepage preview, so keep both in sync.

### Add a project and images

1. Add the project record to backend/src/data/projects.data.js.
2. Add its slug entry to frontend/src/features/projects/data/projectImages.js for local hero/screenshot images.
3. Put imported images under frontend/src/assets/projects.
4. Confirm the image-map key exactly matches the API record slug. Missing mappings use the page’s preview fallback.
5. Update backend/src/data/portfolio.data.js if the project should appear on the homepage.

### Add a service

1. Add/edit the record in backend/src/data/services.data.js.
2. Use an icon key handled by frontend/src/features/services/sections/serviceIcons.js, or add a mapping.
3. Add optional images under frontend/src/assets/images/serviceDetails/hero and map the slug in frontend/src/services/utils/serviceHeroImages.js.
4. Ensure related-service slugs match real service records.

### Add a blog post

1. Add the article to backend/src/data/blogs.data.js.
2. Use a unique slug and fields consumed by the UI, such as title, excerpt, category, tags, publication date, reading time, and article sections.
3. Add a cover theme in frontend/src/features/blog/components/blogArtwork.data.js when needed.
4. Review related and adjacent article links.

### Add an API domain

Follow the existing layers: data module, service, controller, route module, registration in backend/src/routes/v1/index.js, frontend API module, then page integration. Add input validation and automated tests when adding submitted data or other state-changing behavior; the relevant folders currently contain placeholders.

---

## Technologies and dependencies

### Runtime and application stack

| Technology                            | Purpose                                    |
| ------------------------------------- | ------------------------------------------ |
| Node.js 18+                           | Backend runtime                            |
| npm workspaces                        | Root/frontend/backend package organization |
| React 18                              | Frontend component rendering               |
| React Router DOM 6                    | SPA routes and navigation                  |
| Vite 5                                | Development server and production bundler  |
| Express 4                             | HTTP API framework                         |
| Mongoose 9                            | Optional MongoDB connection infrastructure |
| CSS Modules and CSS custom properties | Scoped styles and shared design tokens     |
| Framer Motion                         | UI and route animations                    |
| Browser Fetch API                     | Frontend HTTP requests                     |

### Frontend packages

| Package                     | Version range | Purpose                              |
| --------------------------- | ------------- | ------------------------------------ |
| react, react-dom            | ^18.3.1       | React UI runtime                     |
| react-router-dom            | ^6.28.0       | Client-side routing                  |
| framer-motion               | ^13.2.0       | Animation                            |
| lucide-react                | ^1.45.0       | Interface icons                      |
| react-icons                 | ^5.7.0        | Brand and technology icons           |
| vite                        | ^5.4.11       | Development server and bundler       |
| @vitejs/plugin-react        | ^4.3.4        | React transform and Vite integration |
| eslint                      | ^8.57.1       | Linting engine                       |
| eslint-plugin-jsx-a11y      | ^6.10.2       | Accessibility lint rules for JSX     |
| eslint-plugin-react         | ^7.37.2       | React lint rules                     |
| eslint-plugin-react-hooks   | ^4.6.2        | React Hooks lint rules               |
| eslint-plugin-react-refresh | ^0.4.14       | Fast Refresh lint rules              |
| prettier                    | ^3.4.1        | Formatting                           |

### Backend packages

| Package            | Version range | Purpose                      |
| ------------------ | ------------- | ---------------------------- |
| express            | ^4.21.1       | HTTP server and middleware   |
| cors               | ^2.8.5        | Cross-origin access policy   |
| helmet             | ^8.3.0        | Security headers             |
| compression        | ^1.8.2        | Compressed responses         |
| express-rate-limit | ^8.7.0        | Request throttling           |
| dotenv             | ^16.4.7       | Environment loading          |
| mongoose           | ^9.10.0       | MongoDB connection lifecycle |
| pino               | ^10.3.1       | Structured application logs  |
| pino-http          | ^11.0.0       | Structured HTTP request logs |
| nodemon            | ^3.1.7        | Development restarts         |
| pino-pretty        | ^13.1.3       | Readable development logs    |
| eslint             | ^8.57.1       | Linting                      |
| prettier           | ^3.4.1        | Formatting                   |

The API uses native Fetch; Axios is not installed. The root package also uses concurrently (^9.1.0) to start both apps together. Technology names such as MongoDB Atlas, Docker, JWT, Redux, and others may appear in portfolio content; they are not necessarily runtime dependencies of this application.

---

## Configuration

Copy example values into the appropriate environment files. Keep secrets out of source control; .env files are ignored.

- Backend values go in backend/.env.
- VITE-prefixed values go in frontend/.env.
- Restart the relevant process after changes. Vite reads its values when it starts or builds.

| Variable                     | Application | Purpose/current behavior                                                 |
| ---------------------------- | ----------- | ------------------------------------------------------------------------ |
| NODE_ENV                     | Backend     | Mode; defaults to development                                            |
| PORT                         | Backend     | Express port; defaults to 5000                                           |
| API_PREFIX                   | Backend     | API mount prefix; defaults to /api/v1                                    |
| MONGODB_URI                  | Backend     | Optional MongoDB URI; empty skips connection                             |
| CLIENT_ORIGIN                | Backend     | Main CORS origin; defaults to localhost:5173                             |
| CLIENT_NETWORK_ORIGIN        | Backend     | Optional additional allowed origin                                       |
| RATE_LIMIT_WINDOW_MS         | Backend     | General limiter window; defaults to 900000 ms                            |
| RATE_LIMIT_MAX               | Backend     | General limiter count; defaults to 100                                   |
| CONTACT_RATE_LIMIT_WINDOW_MS | Backend     | Reserved contact limiter window; defaults to 3600000 ms                  |
| CONTACT_RATE_LIMIT_MAX       | Backend     | Reserved contact limiter count; defaults to 5                            |
| EMAIL_PROVIDER               | Backend     | Parsed setting; no current sender consumes it                            |
| SMTP_HOST                    | Backend     | Reserved; unused by current routes                                       |
| SMTP_PORT                    | Backend     | Reserved; defaults to 587                                                |
| SMTP_USER                    | Backend     | Reserved; unused by current routes                                       |
| SMTP_PASSWORD                | Backend     | Reserved; unused by current routes                                       |
| CONTACT_NOTIFICATION_EMAIL   | Backend     | Reserved; unused by current routes                                       |
| LOG_LEVEL                    | Backend     | Pino log level; defaults to info                                         |
| VITE_API_BASE_URL            | Frontend    | API base; example uses localhost:5000/api/v1, source fallback is /api/v1 |
| VITE_SITE_URL                | Frontend    | In the example file; no current source module reads it                   |

Keep API_PREFIX and VITE_API_BASE_URL consistent. For separate production hostnames, set the API base URL and CLIENT_ORIGIN to the public frontend origin.

---

## Local development

### Requirements

- Node.js 18 or newer.
- npm with workspace support.
- MongoDB is optional while content stays in static JavaScript modules. Leave MONGODB_URI empty to run without a database.

### Install dependencies

From the repository root:

    npm run install:all

The root package declares frontend and backend workspaces. The script installs root dependencies and then explicitly installs each app’s dependencies.

### Run both applications

    npm run dev

This starts Vite and Nodemon concurrently.

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health check: http://localhost:5000/health
- API root: http://localhost:5000/api/v1/

### Run one application

    npm run dev:frontend
    npm run dev:backend

These root scripts run the corresponding package script. Nodemon watches backend/src JavaScript and JSON files.

### Useful commands

    npm run build
    npm run lint
    npm run format
    npm run test
    npm run start:backend
    npm run preview --prefix frontend

- build outputs the frontend bundle under frontend/dist.
- lint runs frontend ESLint and then backend ESLint.
- format runs Prettier in write mode for the configured source globs, so it changes files.
- test delegates to the backend Node test runner. There are no test cases currently; backend/tests contains only a placeholder.
- start:backend starts the production Express process.
- frontend preview serves the built app locally, normally on port 4173.

---

## Build and deployment

### Frontend

Build with the root build command or frontend build script. Vite writes static files to frontend/dist and disables production source maps in the current configuration. Host these files on a static web host or CDN and configure history fallback to index.html for URLs such as /projects/example.

The frontend API client must reach the backend in production. Set VITE_API_BASE_URL at build time to the backend API base, or configure a reverse proxy to send same-origin /api/v1 requests to Express.

### Backend

Deploy the backend as a Node.js service using the backend package’s start script. Set NODE_ENV, PORT, API_PREFIX, CLIENT_ORIGIN, and LOG_LEVEL. If MONGODB_URI is supplied, the process waits for its initial database connection before listening.

### Deployment configuration

The repository has no Dockerfile, compose file, static-host rewrite rule, or platform-specific deployment manifest. Configure HTTPS, SPA fallback, CORS, environment values, and frontend/backend routing in the chosen hosting platform.

---

## Security, accessibility, and errors

### Security and operations

- Helmet applies common security response headers.
- CORS is limited to configured frontend origins, with localhost allowances in development.
- The general rate limiter applies to routes under the API prefix.
- JSON and URL-encoded request bodies are limited to 10 KB.
- Pino HTTP logs redact cookie and authorization headers.
- Unexpected backend errors are logged; the client receives a generic message. Stack details are returned only in development.
- Authentication is not implemented because current API content is public.
- Backend request-schema validation is not currently wired.

### Accessibility and reduced motion

- Shared styles provide a visible focus outline for keyboard users.
- Navigation and interactive controls include accessible labels/names where applicable.
- The project screenshot gallery supports arrow keys and Escape when its enlarged preview is open.
- Blog content uses structured headings and links; action messages use live status text.
- Motion components respect reduced-motion preference through CSS and animation helpers.
- Keep keyboard operation, visible focus, descriptive labels, and reduced-motion behavior when adding interactions.

### Loading and error behavior

Most data-driven pages show loading skeletons while requests run. Failed requests show ErrorState and usually a retry control. Project, service, and article pages handle unknown slugs as not-found states. Backend errors use one shared handler rather than Express’s default HTML error page.

---

## Current boundaries and maintenance notes

1. **Content is source-controlled static data.** There are no active database models, repositories, migrations, or admin tools.
2. **The homepage has separately curated preview data.** Keep it consistent with the dedicated data module when the same content appears in both places.
3. **Contact and email are not connected.** The contact route is a placeholder, SMTP settings are unused, and the contact rate limiter is not mounted.
4. **The newsletter form is visual only.** It validates that an email was entered and displays a local “coming soon” message; it does not transmit or store the address.
5. **Some comments/roadmap text describes planned phases.** Use the route table and rendered page components as the source of truth for active behavior.
6. **Some About sections are not rendered.** BeyondCode and WhatDrivesMe exist, but AboutPage does not import them.
7. **SEO is basic SPA metadata.** The HTML shell has one title/description; page-specific metadata and server rendering are not configured.
8. **Automated tests are absent.** The command exists, but the backend test directory contains only a placeholder.
9. **The Mongoose health value is infrastructure status.** It does not mean portfolio records were loaded from MongoDB.
10. **Image maps use exact slugs.** Project/service image-map keys must match the API record slug.
11. **useApi does not abort requests.** Add cancellation or stale-response protection if pages gain fast repeated filters or larger data sources.

---

## Repository map

The tree shows source organization. Most JSX components have a same-named CSS Module; paired style files are omitted here for readability.

    repository/
    ├── package.json                  Root workspace scripts
    ├── package-lock.json
    ├── .env.example                  Backend and Vite variable examples
    ├── .gitignore
    ├── README.md                     Existing project overview/roadmap; some status notes are outdated
    ├── frontend/
    │   ├── package.json
    │   ├── vite.config.js
    │   ├── eslint.config.js
    │   ├── index.html
    │   └── src/
    │       ├── main.jsx
    │       ├── app/
    │       │   ├── App.jsx
    │       │   └── ThemeContext.jsx
    │       ├── assets/
    │       │   ├── images/hero/
    │       │   ├── images/serviceDetails/hero/
    │       │   └── projects/boothmanagement/
    │       ├── components/
    │       │   ├── animation/        Motion wrappers and variants
    │       │   ├── common/           Portfolio and page components
    │       │   ├── layout/           Navbar, footer, section layout
    │       │   └── ui/               Reusable controls and surfaces
    │       ├── features/
    │       │   ├── about/
    │       │   ├── blog/
    │       │   ├── certifications/
    │       │   ├── contact/          Placeholder only
    │       │   ├── education/
    │       │   ├── experience/
    │       │   ├── home/
    │       │   ├── projects/
    │       │   ├── services/
    │       │   └── skills/
    │       ├── hooks/
    │       ├── lib/                  No active modules currently
    │       ├── routes/
    │       ├── services/
    │       │   ├── api/              Shared client and domain wrappers
    │       │   └── utils/            Service hero-image mapping
    │       ├── styles/               Global reset and design tokens
    │       └── utils/                No active modules currently
    └── backend/
        ├── package.json
        ├── nodemon.json
        ├── eslint.config.js
        ├── public/images/            Not mounted as static middleware
        ├── tests/                    Placeholder only
        └── src/
            ├── app.js
            ├── server.js
            ├── config/
            ├── controllers/
            ├── data/
            ├── middleware/
            ├── models/               Placeholder only
            ├── routes/
            │   └── v1/
            ├── services/
            ├── utils/
            └── validators/           Placeholder only
