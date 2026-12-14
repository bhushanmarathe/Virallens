# ViralLens --- Chat With Your Documents

ViralLens is an AI-powered document question-answering application that
allows users to upload PDF documents and ask questions about their
contents using natural language.

It uses Retrieval-Augmented Generation (RAG) to retrieve relevant
document passages before generating answers. Responses include source
references so users can trace answers back to their uploaded documents.

## Features

- User registration, login, and logout.
- Secure authentication using JWT stored in HTTP-only cookies.
- PDF uploads (up to 10 MB per file).
- PDF text extraction with page-level information.
- Text chunking with overlapping content.
- Local embedding generation using Hugging Face Transformers.
- Semantic search using PostgreSQL and pgvector.
- AI-generated answers using the Groq API.
- Source references with document names, page numbers, and excerpts.
- Conversation history and the ability to continue previous
  conversations.
- Document listing, downloading, and deletion.
- User-scoped document retrieval.

## Technology Stack

Layer Technology

---

Frontend Next.js, React, TypeScript
Styling Tailwind CSS
Backend Node.js, Express, TypeScript
Database PostgreSQL
Vector search pgvector
ORM Prisma
PDF processing pdf-parse
File uploads Multer
Embeddings Hugging Face Transformers.js
Embedding model Xenova/all-MiniLM-L6-v2
LLM provider Groq
LLM model openai/gpt-oss-20b
Authentication JWT, HTTP-only cookies, bcryptjs
Development concurrently, tsx

## Architecture

```text
                    User
                     |
                     v
              Next.js Frontend
                     |
                     v
                Express API
                     |
          +----------+----------+
          |          |          |
          v          v          v
    Authentication Documents Conversations
          |          |          |
          +----------+----------+
                     |
                     v
                 PostgreSQL
                     |
                   pgvector
```

## How RAG Works

ViralLens follows a Retrieval-Augmented Generation pipeline.

### 1. Document Upload

- An authenticated user uploads a PDF.
- Multer validates the file type and size.
- The PDF is stored in the server's local uploads directory.
- Document metadata and extracted text chunks are stored in
  PostgreSQL.

### 2. Text Extraction

The `pdf-parse` library extracts text and page information from the
uploaded PDF.

### 3. Text Chunking

Extracted text is divided into smaller chunks.

Current configuration:

- Chunk size: approximately 500 tokens.
- Chunk overlap: approximately 50 tokens.
- Token estimation: approximately 4 characters per token.
- Page numbers are retained for source attribution.

### 4. Embedding Generation

The application uses the local model `Xenova/all-MiniLM-L6-v2` through
Hugging Face Transformers.js.

Each chunk is converted into a normalized 384-dimensional embedding.

The embedding model is loaded once and reused during the server process.

### 5. Vector Storage

Document chunks and their embeddings are stored in PostgreSQL.

The pgvector extension enables vector similarity searches.

### 6. Semantic Retrieval

When a user asks a question:

1.  The question is converted into an embedding.
2.  PostgreSQL compares the question embedding with stored document
    embeddings.
3.  Relevant chunks are retrieved using vector distance.
4.  Retrieval is restricted to the authenticated user's documents and
    READY document versions.

### 7. Answer Generation

The retrieved passages are passed to the Groq API using the
`openai/gpt-oss-20b` model.

The model is instructed to answer using the supplied document context
and avoid inventing unsupported information.

### 8. Source Attribution

The generated answer and its source references are stored in the
database.

Source information includes the document, page number, and relevant text
excerpt.

## Database Design

The application uses Prisma with PostgreSQL.

Main models:

- **User:** Stores user account information.
- **Document:** Stores uploaded document metadata.
- **DocumentVersion:** Tracks document versions and processing status.
- **DocumentChunk:** Stores extracted text chunks and vector
  embeddings.
- **Conversation:** Stores user conversations.
- **Message:** Stores user questions and AI responses.
- **MessageSource:** Associates AI responses with retrieved document
  chunks.

Document processing statuses:

- `PROCESSING`
- `READY`
- `SUPERSEDED`
- `FAILED`

The schema supports document version tracking, although automatic
replacement of an existing document with a newer version is not
implemented in the current MVP.

## Project Structure

```text
virallens/
├── client/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── services/
│   │   └── types/
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
│
├── docker-compose.yml
├── package.json
├── AI_USAGE.md
└── README.md
```

## Prerequisites

Install the following before running the application:

- Node.js and npm.
- Docker Desktop.
- A Groq API key.
- Git.

Docker Desktop must be running when you start the application.

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/bhushanmarathe/Virallens
cd virallens
```

### 2. Install dependencies

Install the root, backend, and frontend dependencies from the project
root:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 3. Configure environment variables

Create the backend environment file:

**Windows PowerShell:**

```powershell
Copy-Item server/.env.example server/.env
```

**macOS/Linux:**

```bash
cp server/.env.example server/.env
```

Create the frontend environment file:

**Windows PowerShell:**

```powershell
Copy-Item client/.env.example client/.env.local
```

**macOS/Linux:**

```bash
cp client/.env.example client/.env.local
```

Update `server/.env` with your local database credentials and Groq API
key:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5433/virallens?schema=public"
PORT=5000
CLIENT_URL=http://localhost:3000
NODE_ENV=development
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
GROQ_API_KEY=your_groq_api_key_here
```

Use the database credentials configured in `docker-compose.yml`.

Update `client/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

Never commit actual environment files or API keys to Git.

### 4. Initialize the database

Make sure Docker Desktop is running.

From the project root, generate the Prisma client:

```bash
npm exec --prefix server -- prisma generate
```

Apply the existing database migrations:

```bash
npm exec --prefix server -- prisma migrate deploy
```

These commands prepare the Prisma client and create the required
database tables and extensions defined by the migrations.

### 5. Start the application

From the project root, run:

```bash
npm run dev
```

This single command starts all three services:

1.  **PostgreSQL:** Starts the database with pgvector using Docker
    Compose.
2.  **Express backend:** Starts the API server on port `5000`.
3.  **Next.js frontend:** Starts the frontend on port `3000`.

You do not need to start PostgreSQL, the backend, and frontend
separately.

### 6. Access the application

Once all services have started:

- Frontend: http://localhost:3000
- Backend: http://localhost:5000
- API health check: http://localhost:5000/api/health

Register an account, log in, upload a PDF, and start asking questions
about its contents.

## Live Deployment

ViralLens is deployed with the frontend and backend hosted separately.

---

Component Platform URL

---

Frontend Vercel https://client-amber-phi-79.vercel.app

Backend API Render https://virallens-x1bf.onrender.com

API health check Render https://virallens-x1bf.onrender.com/api/health

PostgreSQL database Render PostgreSQL Private database connection

---

### Deployment Configuration

#### Frontend --- Vercel

- GitHub repository: `bhushanmarathe/Virallens`
- Root directory: `client`
- Framework: Next.js
- Environment variable:

```env
NEXT_PUBLIC_API_URL=https://virallens-x1bf.onrender.com/api
```

#### Backend --- Render

- Service: `virallens-api`
- GitHub repository: `bhushanmarathe/Virallens`
- Root directory: `server`
- Build command:

```bash
npm ci --include=dev && npx prisma generate && npm run build
```

- Start command:

```bash
npx prisma migrate deploy && npm start
```

- Production environment variables:

```env
DATABASE_URL=<Render PostgreSQL connection URL>
GROQ_API_KEY=<Groq API key>
JWT_SECRET=<strong random secret>
JWT_EXPIRES_IN=7d
CLIENT_URL=https://client-amber-phi-79.vercel.app
NODE_ENV=production
```

Do not commit real credentials or publish database connection strings.

#### Database and Vector Configuration

The production database is Render PostgreSQL with the pgvector extension
enabled. The embedding model `Xenova/all-MiniLM-L6-v2` generates
384-dimensional vectors, so the `DocumentChunk.embedding` column is
configured as `vector(384)`.

#### Production Authentication

The frontend and backend use different hostnames. In production, the
authentication cookie is configured with:

- `httpOnly: true`
- `secure: true`
- `sameSite: "none"`
- `path: "/"`

The backend CORS configuration allows the deployed frontend origin and
credentials. The frontend sends requests with `credentials: "include"`.

### Deployment Workflow

The Render and Vercel projects are connected to the GitHub repository's
`main` branch. When automatic deployments are enabled, pushing a commit
to `main` triggers a deployment for the service whose configured source
files changed:

- Backend changes are built and deployed by Render.
- Frontend changes are built and deployed by Vercel.

Check the deployment's Events/Deployments page and logs on the relevant
platform to confirm that it completed successfully.

### Production Storage Consideration

Uploaded PDFs are currently stored in the backend's local
`server/uploads` directory. Render's local filesystem may be ephemeral
across restarts and deployments unless persistent storage is configured.
For durable production document storage, configure a Render persistent
disk (and update the upload path accordingly) or use object storage such
as an S3-compatible service. PostgreSQL stores document metadata,
extracted chunks, and embeddings; it does not make the local PDF files
persistent.

## API Overview

The backend exposes the following API groups:

---

Method Endpoint Purpose

---

GET `/api/health` Check API availability

POST `/api/auth/...` Authentication operations

POST `/api/documents` Upload a PDF

GET `/api/documents` List user documents

GET `/api/documents/:id` Retrieve document details

GET `/api/documents/:id/download` Download a document

DELETE `/api/documents/:id` Delete a document

POST `/api/conversations/messages` Send a chat message

GET `/api/conversations` List conversations

GET `/api/conversations/:id` Retrieve conversation history

---

All document and conversation endpoints require authentication.

## Security and Privacy

The application includes the following security measures:

- Passwords are hashed using bcryptjs.
- JWT authentication uses HTTP-only cookies.
- CORS is configured to allow the frontend origin with credentials.
- Helmet adds HTTP security headers.
- Document and conversation retrieval is scoped to the authenticated
  user.
- Uploaded files are restricted to PDFs.
- Upload size is limited to 10 MB.
- Environment files are excluded from Git.

Uploaded PDFs are stored locally on the backend server. Document
metadata, extracted text chunks, and embeddings are stored in
PostgreSQL. Retrieved document context is sent to Groq to generate
answers.

## Design Decisions and Trade-offs

### Local Embeddings

**Decision:** Generate embeddings locally using Transformers.js.

**Reason:** This avoids sending document text to an external embedding
provider and avoids per-request embedding API costs.

**Trade-off:** The model must be downloaded and loaded by the backend.
Initial model loading can increase startup time and local resource
usage.

### PostgreSQL with pgvector

**Decision:** Use PostgreSQL with pgvector instead of introducing a
separate vector database.

**Reason:** Document metadata, conversations, and vector embeddings can
be managed within one database system.

**Trade-off:** Vector search performance may require further tuning as
the document collection grows.

### Chunk-based Retrieval

**Decision:** Split extracted PDF text into overlapping chunks.

**Reason:** Smaller passages make semantic retrieval more focused and
preserve context across chunk boundaries.

**Trade-off:** Character-based token estimation is approximate and may
not always align with actual model tokenization.

### Groq for Answer Generation

**Decision:** Use Groq with `openai/gpt-oss-20b`.

**Reason:** It provides an external LLM for answer generation while
embeddings remain local.

**Trade-off:** Answer generation depends on API availability, network
connectivity, rate limits, and the provider's data-handling policies.

### Local File Storage

**Decision:** Store uploaded PDFs on the backend filesystem.

**Reason:** Simple to implement and suitable for an initial MVP.

**Trade-off:** Local storage is not suitable for horizontally scaled
deployments without shared or object storage.

## Limitations and Future Improvements

The current MVP focuses on the core PDF question-answering workflow.

Potential improvements include:

- Support for additional document formats.
- Automatic replacement and activation of newer document versions.
- More robust PDF table extraction and OCR for scanned documents.
- Persistent object storage for uploaded files.
- Better retrieval ranking and configurable similarity thresholds.
- Streaming AI responses.
- Automated evaluation of answer quality and retrieval accuracy.
- More comprehensive automated tests.
- Improved error handling and observability.
- Production-grade persistent object storage, monitoring, and
  operational hardening.

## Biggest Product Risks

1.  **Incorrect answers:** The model may generate inaccurate responses
    even when relevant passages are retrieved. Source references help
    users verify answers, but do not guarantee correctness.
2.  **Incomplete PDF extraction:** Complex tables, scanned pages, and
    unusual layouts may not be extracted correctly.
3.  **Data deletion:** Database records are deleted and associated local
    files are removed on a best-effort basis. File deletion failures are
    logged and require operational follow-up.
4.  **Document versioning:** The current upload workflow does not
    automatically replace an older document version.
5.  **Scalability:** Local embedding generation and filesystem-based
    document storage may become bottlenecks as usage grows.
6.  **External LLM dependency:** Groq availability and response quality
    affect the chat experience.

## AI-Assisted Development

AI coding tools were used as development assistants during
implementation.

The application architecture, backend services, frontend components,
database schema, and RAG pipeline were implemented as part of this
project.

See [AI_USAGE.md](AI_USAGE.md) for the prompts used, development
workflow, and an example of an AI-generated mistake that was identified
and corrected.

## License

This project was created as a take-home assessment.
