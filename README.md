# ECHO — Your Personal Memory System

<h1 align="center">E C H O</h1>

<h3 align="center">Your Second Brain. Reimagined.</h3>

<p align="center">
  An AI-powered personal memory system that transforms scattered information into connected, searchable knowledge.
</p>

<p align="center">
  <a href="https://echo-memory-ai.vercel.app">
    <img src="https://img.shields.io/badge/🚀%20EXPLORE%20LIVE%20ECHO-Open%20App-C5F36A?style=for-the-badge&labelColor=0C100E" alt="Explore ECHO Live"/>
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" />
  <img src="https://img.shields.io/badge/TypeScript-Ready-3178C6?style=flat-square&logo=typescript" />
  <img src="https://img.shields.io/badge/Supabase-Backend-3FCF8E?style=flat-square&logo=supabase" />
  <img src="https://img.shields.io/badge/Google%20Gemini-AI-8E75B2?style=flat-square&logo=googlegemini" />
  <img src="https://img.shields.io/badge/Vercel-Deployed-black?style=flat-square&logo=vercel" />
</p>

---

## ◈ The Idea

We save everything. Notes, documents, research, ideas, links.

But finding something we saved months ago? That's another story.

**ECHO changes that.**

ECHO is a personal AI memory system designed to help people store, understand, connect, and retrieve their information through semantic search and AI-powered question answering.

Instead of searching through folders, simply ask ECHO.

Your knowledge stays connected. Your memories stay accessible.

## ✦ Core Features

| Feature | Description |
|---|---|
| 🧠 AI Memory Search | Find memories using semantic similarity rather than exact keywords. |
| ✨ Ask ECHO | Ask natural-language questions and receive answers grounded in your saved information. |
| 📄 Document Intelligence | Upload documents and retrieve information from their contents. |
| 🕸️ Memory Universe | Explore your knowledge through an interactive visual memory graph. |
| 🔗 Connected Memories | Create relationships between different memories. |
| 🔐 Authentication | Secure email/password and Google sign-in with Supabase Auth. |
| ☁️ Cloud Storage | Store uploaded files using Supabase Storage. |
| 📂 Memory Hub | Organize notes, documents, photos, and saved links. |

## ◈ How ECHO Works

```text
       YOUR INFORMATION
              │
              ▼
      ┌───────────────┐
      │  MEMORY INPUT │
      │ Notes / Files │
      └───────┬───────┘
              │
              ▼
      ┌───────────────┐
      │  PROCESSING   │
      │ Text Extract  │
      │ Chunking      │
      └───────┬───────┘
              │
              ▼
      ┌───────────────┐
      │  AI EMBEDDINGS│
      │ Gemini        │
      └───────┬───────┘
              │
              ▼
      ┌───────────────┐
      │ VECTOR MEMORY │
      │ Supabase      │
      │ PostgreSQL    │
      └───────┬───────┘
              │
       ┌──────┴──────┐
       ▼             ▼
  SEMANTIC       ASK ECHO
   SEARCH        AI ANSWERS
```

## ⚡ Technology Stack

**Frontend**
- Next.js
- React
- TypeScript
- Tailwind CSS
- Lucide Icons

**Backend & Database**
- Next.js API Routes
- Supabase
- PostgreSQL
- Supabase Vector / pgvector
- Supabase Storage
- Supabase Authentication

**AI & Intelligence**
- Google Gemini API
- Gemini Embeddings
- Semantic Vector Search
- Retrieval-Augmented Generation (RAG)

**Deployment**
- Vercel
- GitHub

## ◈ Architecture Highlights

- Semantic retrieval powered by vector embeddings.
- Document processing and text extraction.
- Retrieval-grounded AI responses.
- User-specific authentication and data access.
- Cloud-based file storage.
- Interactive graph-based memory exploration.

## 🚀 Live Application

<p align="center">
  <a href="https://echo-memory-ai.vercel.app">
    <img src="https://img.shields.io/badge/OPEN%20ECHO%20%E2%86%97-LAUNCH%20APPLICATION-C5F36A?style=for-the-badge&labelColor=0C100E" alt="Launch ECHO"/>
  </a>
</p>

**Live URL:** https://echo-memory-ai.vercel.app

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

Open http://localhost:3000 in your browser.

## 🔮 Vision

ECHO explores a simple idea:

**What if you never had to forget where you put your knowledge?**

The goal is to make personal information more than stored files — to turn it into an intelligent, connected memory system.

---

<p align="center">
  <h3 align="center">ECHO</h3>
  <p align="center">Remember everything. Find anything.</p>
  <p align="center">
    <a href="https://echo-memory-ai.vercel.app">LIVE DEMO</a> ·
    <a href="https://github.com/DevSuthar007/ECHO">SOURCE CODE</a>
  </p>
  <p align="center">Built with curiosity, engineering, and AI.</p>
</p>