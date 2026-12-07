import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Better Auth tables
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// ---------------------------------------------------------------------------
// EasyCV domain tables
// ---------------------------------------------------------------------------

export const masterCv = pgTable("master_cv", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  templateId: text("template_id").notNull().default("classic-clean"),
  schemaVersion: integer("schema_version").notNull().default(1),
  document: jsonb("document").$type<Record<string, unknown>>().notNull(),
  styleConfig: jsonb("style_config").$type<Record<string, unknown>>(),
  revision: integer("revision").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const cvVersion = pgTable(
  "cv_version",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    templateId: text("template_id").notNull().default("classic-clean"),
    schemaVersion: integer("schema_version").notNull().default(1),
    document: jsonb("document").$type<Record<string, unknown>>().notNull(),
    styleConfig: jsonb("style_config").$type<Record<string, unknown>>(),
    revision: integer("revision").notNull().default(1),
    origin: text("origin").notNull().default("user"),
    policyVersion: text("policy_version"),
    validationWarnings: jsonb("validation_warnings").$type<unknown[]>(),
    scoreSnapshot: jsonb("score_snapshot").$type<Record<string, unknown>>(),
    targetJobTitle: text("target_job_title"),
    targetCompany: text("target_company"),
    clientRequestId: text("client_request_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("cv_version_user_id_idx").on(table.userId),
    uniqueIndex("cv_version_user_client_req_uidx").on(
      table.userId,
      table.clientRequestId,
    ),
  ],
);

export const coverLetter = pgTable(
  "cover_letter",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    cvVersionId: uuid("cv_version_id").references(() => cvVersion.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    templateId: text("template_id").notNull().default("classic-clean"),
    content: jsonb("content").$type<Record<string, unknown>>().notNull(),
    styleConfig: jsonb("style_config").$type<Record<string, unknown>>(),
    revision: integer("revision").notNull().default(1),
    origin: text("origin").notNull().default("user"),
    clientRequestId: text("client_request_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("cover_letter_user_id_idx").on(table.userId),
    uniqueIndex("cover_letter_user_client_req_uidx").on(
      table.userId,
      table.clientRequestId,
    ),
  ],
);

export const job = pgTable(
  "job",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    company: text("company").notNull(),
    role: text("role").notNull(),
    status: text("status").notNull().default("wishlist"),
    location: text("location"),
    url: text("url"),
    salaryRange: text("salary_range"),
    description: text("description"),
    notes: text("notes"),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("job_user_id_idx").on(table.userId),
    index("job_user_status_idx").on(table.userId, table.status),
  ],
);

export const jobDocument = pgTable(
  "job_document",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    cvVersionId: uuid("cv_version_id").references(() => cvVersion.id, {
      onDelete: "cascade",
    }),
    coverLetterId: uuid("cover_letter_id").references(() => coverLetter.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("job_document_job_id_idx").on(table.jobId)],
);

export const jobTask = pgTable(
  "job_task",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    completed: boolean("completed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("job_task_job_id_idx").on(table.jobId),
    index("job_task_user_id_idx").on(table.userId),
  ],
);

export const importJob = pgTable(
  "import_job",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sourceType: text("source_type").notNull(),
    fileName: text("file_name"),
    status: text("status").notNull().default("pending"),
    parsedDocument: jsonb("parsed_document").$type<Record<string, unknown>>(),
    warnings: jsonb("warnings").$type<unknown[]>(),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("import_job_user_id_idx").on(table.userId)],
);

export const mcpToken = pgTable(
  "mcp_token",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tokenPrefix: text("token_prefix").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    scopes: text("scopes").array().notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("mcp_token_user_id_idx").on(table.userId)],
);

export const mcpAuditLog = pgTable(
  "mcp_audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    mcpTokenId: uuid("mcp_token_id").references(() => mcpToken.id, {
      onDelete: "set null",
    }),
    toolName: text("tool_name").notNull(),
    status: text("status").notNull(),
    summary: text("summary"),
    durationMs: integer("duration_ms"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("mcp_audit_log_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const pdfRender = pgTable(
  "pdf_render",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    documentType: text("document_type").notNull(),
    sourceId: uuid("source_id"),
    cacheKey: text("cache_key").notNull().unique(),
    storagePath: text("storage_path").notNull(),
    pageCount: integer("page_count").notNull(),
    rendererVersion: text("renderer_version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("pdf_render_user_id_idx").on(table.userId)],
);

export const schema = {
  user,
  session,
  account,
  verification,
  masterCv,
  cvVersion,
  coverLetter,
  job,
  jobDocument,
  jobTask,
  importJob,
  mcpToken,
  mcpAuditLog,
  pdfRender,
};
