# Design Decisions

This document tracks architectural and design decisions made by Team BAYJ, capturing context, rationale, and tradeoffs across the project lifecycle.

---

## Do not support video uploads for implementation simplicity

- **Date:** 09/18/2026
- **Status:** Accepted
- **Context:** The project specification mentions supporting *"Photos and/or videos"* for vacation rental listings.
- **Decision:** The application will support photo uploads only and omit video upload capabilities.
- **Rationale:** Video processing and storage add unnecessary complexity and overhead, whereas photo galleries sufficiently satisfy listing showcase requirements.