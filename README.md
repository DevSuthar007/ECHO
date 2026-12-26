# 🧠 ECHO — Your Personal AI Memory Hub

<p align="center">
  <strong>Save anything. Find everything. Remember effortlessly.</strong>
</p>

<p align="center">
  An AI-powered personal memory system that helps you store, organize, search, and retrieve information using semantic search and intelligent AI retrieval.
</p>

<p align="center">
  ![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
  ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
  ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
  ![Gemini](https://img.shields.io/badge/Google_Gemini-AI-8E75B2?logo=googlegemini&logoColor=white)
  ![Status](https://img.shields.io/badge/Status-Live-success)
</p>

---

## ✨ What is ECHO?

ECHO is a personal AI memory hub designed to solve a simple problem: information gets scattered across notes, documents, and saved resources.

Instead of manually searching through everything, ECHO lets users save their information and retrieve it through natural-language queries.

Powered by AI embeddings, vector search, and contextual retrieval, ECHO transforms scattered information into a searchable personal knowledge space.

## 🚀 Features

- 📝 **Smart Memory Storage** — Save notes and personal information.
- 📄 **Document Intelligence** — Upload PDFs and extract their content.
- 🔍 **Semantic Search** — Find memories based on meaning, not just keywords.
- 🤖 **Ask ECHO** — Ask natural-language questions and receive answers grounded in your saved information.
- 🧩 **Memory Connections** — Connect related memories and build relationships.
- 🌌 **Memory Universe** — Explore your stored knowledge through a visual memory interface.
- 🔐 **Authentication** — User accounts with Supabase Auth.
- ☁️ **Cloud Storage** — Store uploaded files using Supabase Storage.

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User] --> B[Next.js Frontend]
    B --> C[Next.js API Routes]
    C --> D[Supabase Auth]
    C --> E[Gemini AI]
    E --> F[Text Embeddings]
    C --> G[Supabase PostgreSQL]
    G --> H[pgvector Search]
    C --> I[Supabase Storage]
    H --> J[Relevant Memories]
    J --> E
    E --> K[AI Generated Response]
    K --> B
```

## ⚙️ Tech Stack

| Technology | Purpose |
|---|---|
| Next.js | Full-stack application framework |
| TypeScript | Type-safe development |
| React | User interface |
| Supabase | Authentication, database and storage |
| PostgreSQL | Persistent data storage |
| pgvector | Vector similarity search |
| Google Gemini | AI and embedding generation |
| Vercel | Deployment and hosting |

## 🧠 How It Works

1. **Save:** Users create notes or upload documents.
2. **Extract:** Document processing extracts readable text.
3. **Embed:** Text is converted into vector embeddings using Gemini.
4. **Store:** Memories, chunks and embeddings are stored in Supabase.
5. **Retrieve:** Semantic search finds relevant information using vector similarity.
6. **Answer:** Ask ECHO uses retrieved context to generate an answer.

## 📸 Screenshots

Add actual screenshots of your deployed application here.

| Overview | Memory Universe |
|---|---|
| Add overview screenshot here | Add universe screenshot here |

| All Memories | Ask ECHO |
|---|---|
| Add memories screenshot here | Add Ask ECHO screenshot here |

## 🌐 Live Demo

**Live Application:** [Open ECHO](YOUR_VERCEL_DEPLOYMENT_URL)

## 💻 Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/DevSuthar007/ECHO.git
cd ECHO
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
GEMINI_API_KEY=your_gemini_api_key
```

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 🔐 Security

- User authentication through Supabase Auth.
- Row Level Security (RLS) for user-scoped database access.
- Private Supabase Storage for uploaded files.
- API keys managed through environment variables.

**Never commit your `.env.local` file or expose private API keys.**

## 🎯 Project Goals

ECHO explores how AI-powered semantic retrieval, vector databases, and contextual generation can make personal information easier to organize and access.

Built as a full-stack AI/ML engineering project.

---

<p align="center">
  <strong>🧠 ECHO — Your memories, intelligently connected.</strong>
</p>

<p align="center">
  Made with ❤️ by <strong>Dev Suthar</strong>
</p>